/* GENERATED V6 isolated build, source 16b80a0556ea025c60519a677eec8daecb5d578f. Part 3 of 3. Do not edit. */
/* novel_sync_v6/legacy_repair.gs */
/* V6 legacy repair: private create-only copy, original kept. Immutable candidate,
 * one reserved intent per path, separate dispatch and verified receipt.
 * No move, delete, update, public write or automatic authority. */
function v6LegacyRepairEvidence(r,mime){
 const id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),blob=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x),safe=p=>typeof p==="string"&&p.length<=1800&&p.startsWith("小說/")&&p.split("/").length>=3&&p.split("/").every(x=>x&&x!=="."&&x!==".."&&!x.startsWith(".")&&!/[\\\u0000-\u001f\u007f]/.test(x))&&!/(?:secret|credential|password|token|私密|密碼|金鑰|衍生閱讀|歷史版本|待審原件|核驗清冊|_GitHub版本_|_Drive異版_)/i.test(p);
 if(!r||r.authority!=="PRIVATE_LEGACY_REVIEW_ONLY"||r.status!=="LEGACY_EXACT_WRONG_LOCATION_CANDIDATE"||r.freshByteReadback!==true||r.comparison!=="EXACT_RAW_BYTES"||r.adoptionApproved!==false||r.repairApproved!==false||!safe(r.path)||!safe(r.observedPath)||r.path===r.observedPath||!blob(r.gitCommit)||!blob(r.legacyCommit)||!blob(r.legacyBlob)||!id(r.objectId)||!id(r.expectedParentId)||!r.git||r.git.blob!==r.legacyBlob||!hex(r.git.sha256)||!Number.isSafeInteger(r.git.bytes)||r.git.bytes<0||r.git.bytes>8*1024*1024||!r.drive||r.drive.id!==r.objectId||!id(r.drive.parentId)||typeof r.drive.version!=="string"||!/^[0-9]{1,40}$/.test(r.drive.version)||r.drive.sha256!==r.git.sha256||r.drive.bytes!==r.git.bytes||typeof mime!=="string"||mime.startsWith("application/vnd.google-apps.")||!mime.includes("/"))throw Error("V6_LEGACY_REPAIR_EVIDENCE");
 return {path:r.path,observedPath:r.observedPath,gitCommit:r.gitCommit,legacyCommit:r.legacyCommit,blob:r.legacyBlob,originalId:r.objectId,originalVersion:r.drive.version,originalParentId:r.drive.parentId,parentId:r.expectedParentId,sha256:r.git.sha256,bytes:r.git.bytes,mime};
}
function v6LegacyRepairApproval(table,path,candidateKey){
 if(!table||table.schema!==1||table.ownerApproved!==true||!Array.isArray(table.legacyRepairs)||table.legacyRepairs.length>1000)return false;
 const seen=new Set();for(const x of table.legacyRepairs){
  if(!x||Object.keys(x).sort().join(",")!=="candidateKey,createOnlyApproved,path"||typeof x.path!=="string"||!/^[a-f0-9]{64}$/.test(x.candidateKey||"")||x.createOnlyApproved!==true||seen.has(x.path))throw Error("V6_LEGACY_REPAIR_APPROVAL");
  seen.add(x.path);
 }
 return table.legacyRepairs.some(x=>x.path===path&&x.candidateKey===candidateKey);
}
function runV6LegacyRepair(io,candidate){
 const e=candidate.evidence,hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),same=(a,b)=>io.canonical(a)===io.canonical(b),out=status=>({status,overall:"PARTIAL",authority:"PRIVATE_LEGACY_REPAIR_ONLY",originalMutationAttempted:false,canonSelected:false});
 if(candidate.kind!=="LEGACY_REPAIR_CANDIDATE"||!hex(candidate.key)||!e||io.digest(io.canonical(["V6_LEGACY_REPAIR_CANDIDATE",e]))!==candidate.key)throw Error("V6_LEGACY_REPAIR_CANDIDATE");
 if(!io.approved(e.path,candidate.key))return out("LEGACY_REPAIR_APPROVAL_REQUIRED");
 const key=io.digest(io.canonical(["V6_LEGACY_REPAIR_INTENT",e.path]));
 if(!hex(key)||key===candidate.key)throw Error("V6_LEGACY_REPAIR_INTENT_KEY");
 let j=io.get(key);
 const expected={key,operation:"G2D_LEGACY_REPAIR",candidateKey:candidate.key,path:e.path,name:e.path.split("/").pop(),parentId:e.parentId,originalId:e.originalId,originalVersion:e.originalVersion,originalPath:e.observedPath,blob:e.blob,sha256:e.sha256,bytes:e.bytes,mime:e.mime};
 if(j&&(!j.objectId||j.objectId===e.originalId||!same(j,{...expected,objectId:j.objectId})))return out("LEGACY_REPAIR_INTENT_CONFLICT_REVIEW");
 const proof=()=>{const r=io.fresh(j);try{return same(v6LegacyRepairEvidence(r,e.mime),e);}catch(err){return false;}};
 const allowed=()=>io.approved(e.path,candidate.key)&&io.guard()===true;
 if(!allowed()||!proof())return out("LEGACY_REPAIR_INPUT_CHANGED");
 const dispatchKey=io.digest(io.canonical(["V6_LEGACY_REPAIR_DISPATCH",key]));
 if(!hex(dispatchKey)||dispatchKey===key||dispatchKey===candidate.key)throw Error("V6_LEGACY_REPAIR_DISPATCH_KEY");
 const dispatch={kind:"LEGACY_REPAIR_DISPATCH",key:dispatchKey,intentKey:key,candidateKey:candidate.key};
 const dst=io.locate(e.path);
 if(dst.status==="EXISTS"){
  if(!j||dst.meta.id!==j.objectId)return out("LEGACY_REPAIR_DESTINATION_OCCUPIED_REVIEW");
  if(!same(io.get(dispatchKey),dispatch))return out("LEGACY_REPAIR_DISPATCH_MISSING_REVIEW");
  const m=dst.meta,r=io.read(j.objectId);
  if(!r||!same(m,r.meta)||m.id!==j.objectId||m.mime!==e.mime||m.appProperties?.novelV6Placement!==key||m.appProperties?.novelV6Writer!==io.writerId||dst.parentId!==e.parentId||!io.ownerOnly(m.id)||!r.bytes||r.bytes.length!==e.bytes||io.digestBytes(r.bytes)!==e.sha256||io.gitBlob(r.bytes)!==e.blob||!same(io.locate(e.path),dst)||!allowed()||!proof())return out("LEGACY_REPAIR_READBACK_REVIEW");
  const receipt={kind:"VERIFIED_LEGACY_REPAIR",intentKey:key,candidateKey:candidate.key,path:e.path,id:j.objectId,parentId:e.parentId,version:m.version,originalId:e.originalId,originalPath:e.observedPath,originalVersion:e.originalVersion,blob:e.blob,sha256:e.sha256,bytes:e.bytes,mime:e.mime,gitCommit:e.gitCommit,destinationReadbackVerified:true,destinationLocationVerified:true,originalPreserved:true,canonSelected:false};
  if(io.record(j,candidate,receipt)!==true)return out("LEGACY_REPAIR_RECEIPT_PENDING");
  return {...out("LEGACY_REPAIR_VERIFIED"),receipt};
 }
 if(dst.status!=="ABSENT"||dst.parentId!==e.parentId)return out("LEGACY_REPAIR_LOCATION_REVIEW");
 if(j&&io.meta(j.objectId))return out("LEGACY_REPAIR_RESERVED_ID_LOCATION_REVIEW");
 if(io.get(dispatchKey))return out("LEGACY_REPAIR_DISPATCH_UNCERTAIN_REVIEW");
 if(!j){const oid=io.allocate();if(typeof oid!=="string"||!/^[A-Za-z0-9_-]{1,180}$/.test(oid)||oid===e.originalId)throw Error("V6_LEGACY_REPAIR_ID");j={...expected,objectId:oid};io.put(key,j);}
 const bytes=io.gitBytes(e);
 if(!bytes||bytes.length!==e.bytes||io.digestBytes(bytes)!==e.sha256||io.gitBlob(bytes)!==e.blob)return out("LEGACY_REPAIR_GIT_READBACK_REVIEW");
 if(!allowed()||!same(io.get(key),j)||io.meta(j.objectId)||!same(io.locate(e.path),dst))return out("LEGACY_REPAIR_INPUT_CHANGED");
 // Persist dispatch before the create. Missing ID after an ambiguous dispatch
 // is held for review rather than attempting to recreate an externally deleted file.
 io.putDispatch(dispatchKey,dispatch);
 if(!same(io.get(dispatchKey),dispatch)||!allowed()||!same(io.locate(e.path),dst)||io.meta(j.objectId))return out("LEGACY_REPAIR_DISPATCH_UNCERTAIN_REVIEW");
 io.create(j,bytes,e.mime,()=>allowed()&&proof()&&same(io.get(key),j)&&same(io.get(dispatchKey),dispatch)&&!io.meta(j.objectId)&&same(io.locate(e.path),dst));
 // Refresh inventory before final verification; do not treat create response as proof.
 return out("LEGACY_REPAIR_CREATED_PENDING_READBACK");
}
function testV6LegacyRepair(){
 const H="a".repeat(40),B="b".repeat(40),D="d".repeat(64),P="小說/作品/章.txt",Q="小說/錯位/章.txt",mime="text/plain",raw=[1,2],r={authority:"PRIVATE_LEGACY_REVIEW_ONLY",status:"LEGACY_EXACT_WRONG_LOCATION_CANDIDATE",freshByteReadback:true,comparison:"EXACT_RAW_BYTES",adoptionApproved:false,repairApproved:false,path:P,observedPath:Q,gitCommit:H,legacyCommit:H,legacyBlob:B,objectId:"old",expectedParentId:"target",git:{blob:B,sha256:D,bytes:2},drive:{id:"old",parentId:"origin",version:"1",sha256:D,bytes:2}};
 const digest=s=>{let x=2166136261;for(const c of s)x=Math.imul(x^c.charCodeAt(0),16777619);return (x>>>0).toString(16).padStart(8,"0").repeat(8);},e=v6LegacyRepairEvidence(r,mime),c={kind:"LEGACY_REPAIR_CANDIDATE",evidence:e,key:digest(JSON.stringify(["V6_LEGACY_REPAIR_CANDIDATE",e]))},fixture=()=>{
  const f={rows:new Map(),dst:{status:"ABSENT",parentId:"target"},writes:0,authorized:true,approved:true,recorded:null,raw,report:r};
  f.io={canonical:JSON.stringify,digest,digestBytes:x=>x.length===2&&x[0]===1&&x[1]===2?D:"f".repeat(64),gitBlob:()=>B,writerId:"writer",approved:()=>f.approved,guard:()=>f.authorized,get:k=>f.rows.get(k)||null,put:(k,j)=>f.rows.set(k,j),putDispatch:(k,j)=>f.rows.set(k,j),fresh:()=>f.report,locate:()=>f.dst,meta:id=>f.dst.meta?.id===id?f.dst.meta:null,ownerOnly:()=>true,allocate:()=>"new",gitBytes:()=>raw,read:()=>({meta:f.dst.meta,bytes:f.raw}),record:(j,c,r)=>{f.recorded=r;return true;},create:(j,bytes,m,g)=>{if(!g())throw Error("guard");f.writes++;f.dst={status:"EXISTS",parentId:"target",meta:{id:j.objectId,version:"1",mime:m,appProperties:{novelV6Writer:"writer",novelV6Placement:j.key}}};}};return f;
 };
 const tests=[],test=(n,fn)=>{if(!fn())throw Error(n);tests.push(n);},run=f=>runV6LegacyRepair(f.io,c),fail=f=>{try{f();return false;}catch(e){return true;}};
 test("candidate exact proof contains no raw",()=>e.originalId==="old"&&e.bytes===2&&!Object.hasOwn(e,"raw"));
 test("wrong location required",()=>fail(()=>v6LegacyRepairEvidence({...r,observedPath:P},mime)));
 test("approval exact and duplicate fails",()=>v6LegacyRepairApproval({schema:1,ownerApproved:true,legacyRepairs:[{path:P,candidateKey:c.key,createOnlyApproved:true}]},P,c.key)&&fail(()=>v6LegacyRepairApproval({schema:1,ownerApproved:true,legacyRepairs:[{path:P,candidateKey:c.key,createOnlyApproved:true},{path:P,candidateKey:c.key,createOnlyApproved:true}]},P,c.key)));
 test("approval absent no intent",()=>{let f=fixture();f.approved=false;return run(f).status==="LEGACY_REPAIR_APPROVAL_REQUIRED"&&!f.rows.size;});
 test("fresh source change no intent",()=>{let f=fixture();f.report={...r,drive:{...r.drive,version:"2"}};return run(f).status==="LEGACY_REPAIR_INPUT_CHANGED"&&!f.rows.size;});
 test("create then independent readback",()=>{let f=fixture();return run(f).status==="LEGACY_REPAIR_CREATED_PENDING_READBACK"&&!f.recorded&&run(f).status==="LEGACY_REPAIR_VERIFIED"&&f.writes===1&&f.recorded.originalId==="old";});
 test("response lost after create recovers without duplicate",()=>{let f=fixture(),create=f.io.create;f.io.create=(...x)=>{create(...x);throw Error("lost");};return fail(()=>run(f))&&run(f).status==="LEGACY_REPAIR_VERIFIED"&&f.writes===1;});
 test("ambiguous dispatch missing never retries",()=>{let f=fixture();f.io.create=()=>{throw Error("lost");};return fail(()=>run(f))&&run(f).status==="LEGACY_REPAIR_DISPATCH_UNCERTAIN_REVIEW"&&f.writes===0;});
 test("copy deleted before readback never recreates",()=>{let f=fixture();run(f);f.dst={status:"ABSENT",parentId:"target"};return run(f).status==="LEGACY_REPAIR_DISPATCH_UNCERTAIN_REVIEW"&&f.writes===1;});
 test("wrong reserved object held",()=>{let f=fixture();run(f);f.dst.meta.id="stranger";return run(f).status==="LEGACY_REPAIR_DESTINATION_OCCUPIED_REVIEW"&&f.writes===1;});
 test("modified copy held",()=>{let f=fixture();run(f);f.raw=[2,2];return run(f).status==="LEGACY_REPAIR_READBACK_REVIEW"&&!f.recorded;});
 test("no marker no recovery",()=>{let f=fixture();run(f);delete f.dst.meta.appProperties;return run(f).status==="LEGACY_REPAIR_READBACK_REVIEW";});
 test("approval revoked after dispatch no create",()=>{let f=fixture(),put=f.io.putDispatch;f.io.putDispatch=(...x)=>{put(...x);f.approved=false;};return run(f).status==="LEGACY_REPAIR_DISPATCH_UNCERTAIN_REVIEW"&&f.writes===0;});
 test("new head before recovery held",()=>{let f=fixture();run(f);f.report={...r,gitCommit:B};return run(f).status==="LEGACY_REPAIR_INPUT_CHANGED"&&!f.recorded;});
 return tests;
}


/* novel_sync_v6/representation_audit.gs */
/* V3 wrapper grammar adapted from V5 mirror_readback_audit.cjs (1a285e4)
 * and mirror_raw_audit.cjs (7b55cf2). Diagnostic only; never a write grant.
 * Bytes are not normalized for wrapped RAW payload verification. */
function v6StrictUtf8(bytes){
 let out="",chunk=[];const push=n=>{chunk.push(n);if(chunk.length>=4096){out+=String.fromCharCode.apply(null,chunk);chunk=[];}};
 for(let i=0;i<bytes.length;){
  const a=bytes[i++]&255;if(a<128){push(a);continue;}
  let n,k,min;
  if(a>=194&&a<=223){n=a&31;k=1;min=128;}
  else if(a>=224&&a<=239){n=a&15;k=2;min=2048;}
  else if(a>=240&&a<=244){n=a&7;k=3;min=65536;}
  else throw Error("V6_REP_UTF8");
  if(i+k>bytes.length)throw Error("V6_REP_UTF8");
  while(k--){const b=bytes[i++]&255;if((b&192)!==128)throw Error("V6_REP_UTF8");n=n*64+(b&63);}
  if(n<min||n>0x10ffff||n>=0xd800&&n<=0xdfff)throw Error("V6_REP_UTF8");
  if(n<65536)push(n);else{n-=65536;push(0xd800+(n>>10));push(0xdc00+(n&1023));}
 }
 return out+String.fromCharCode.apply(null,chunk);
}
function v6RepresentationEvidence(env,input){
 const {kind,path,blob,git,other}=input||{},hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),valid=x=>x&&Number.isSafeInteger(x.length)&&x.length>=0&&x.length<=env.maxBytes&&x.length<=8*1024*1024,eq=(a,b)=>a.length===b.length&&a.every((v,i)=>(v&255)===(b[i]&255));
 if(!["WRAPPED_RAW","NATIVE_MIRROR_TEXT","NATIVE_ROUTE_TEXT"].includes(kind)||typeof path!=="string"||!path.startsWith("小說/")||/[\r\n\0]/.test(path)||path.split("/").some(x=>!x||x==="."||x==="..")||!/^[a-f0-9]{40}$/.test(blob||"")||!valid(git)||!valid(other)||env.gitBlob(git)!==blob)throw Error("V6_REP_INPUT");
 const measure=b=>{const sha256=env.digestBytes(b);if(!hex(sha256))throw Error("V6_REP_HASH");return {sha256,bytes:b.length};};
 const result={kind,status:"REPRESENTATION_REVIEW",git:measure(git),other:measure(other),header:null,payload:null,sourceCommitClaim:null,payloadBlob:null,sourceEligible:false,adoptionApproved:false,repairApproved:false,nativeBundleComplete:false};
 const out=(status,extra={})=>({...result,status,...extra});
 const headerStart="[GITHUB MIRROR｜AUTO-GENERATED｜DO NOT EDIT HERE]",marker="----- BEGIN EXACT UTF-8 SOURCE TEXT -----",authority="Authority: Mirrored source only; GitHub main inclusion DOES NOT imply approved novel Canon. Respect original CANDIDATE/NON-CANON labels.";
 const normalize=s=>s.replace(/^\uFEFF/,"").replace(/\r\n/g,"\n");
 function header(lines){
  if(lines[0]!==headerStart)return null;
  if(lines.length<8||lines[1]!=="Repository: Secileya/Novel"||lines[2]!=="Original path: "+path||lines[3]!=="Source Git blob SHA: "+blob||!/^Source commit SHA: [a-f0-9]{40}$/.test(lines[4])||lines[6]!==authority||lines[7]!==marker)return false;
  const commit=lines[4].slice(19),prefix="Source URL: https://github.com/Secileya/Novel/blob/"+commit+"/";
  try{if(!lines[5].startsWith(prefix)||decodeURIComponent(lines[5].slice(prefix.length))!==path)return false;}catch(e){return false;}
  return commit;
 }
 if(kind==="WRAPPED_RAW"){
  // Locate exactly eight LF-terminated header lines, not a marker found inside prose.
  let n=0,end=0;for(;end<Math.min(8192,other.length)&&n<8;end++)if((other[end]&255)===10)n++;
  if(n!==8)return out("WRAPPER_HEADER_REVIEW");
  let lines;try{lines=v6StrictUtf8(other.slice(0,end)).split("\n");}catch(e){return out("WRAPPER_HEADER_REVIEW");}
  const claim=header(lines);if(!claim)return out("WRAPPER_IDENTITY_REVIEW");
  const payload=other.slice(end),payloadBlob=env.gitBlob(payload),exact=eq(payload,git)&&payloadBlob===blob;
  return out(exact?"WRAPPED_PAYLOAD_BYTES_EXACT":"WRAPPED_PAYLOAD_BYTES_DIFFERENT",{header:measure(other.slice(0,end)),payload:measure(payload),sourceCommitClaim:claim,payloadBlob});
 }
 let a,b;try{a=normalize(v6StrictUtf8(git));b=normalize(v6StrictUtf8(other));}catch(e){return out("NATIVE_UTF8_REVIEW");}
 let claim=null;
 if(kind==="NATIVE_MIRROR_TEXT"){
  const lines=b.split("\n"),h=header(lines);
  if(h===false)return out("WRAPPER_IDENTITY_REVIEW");
  if(h){if(lines.slice(0,8).join("\n").length>8192||lines.length<9)return out("WRAPPER_HEADER_REVIEW");claim=h;b=lines.slice(8).join("\n");}
 }
 const x=a.split("\n").filter(s=>s.trim()!==""),y=b.split("\n").filter(s=>s.trim()!==""),status=a===b?"NATIVE_TEXT_EXACT":x.length===y.length&&x.every((v,i)=>v===y[i])?"NATIVE_NONBLANK_LINES_EXACT":"NATIVE_TEXT_DIFFERENT";
 return out(status,{sourceCommitClaim:claim,sourceNonblankLines:x.length,otherNonblankLines:y.length});
}
function v6ValidateRepresentationEvidence(e,git,other,kind){
 const hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),blob=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x),measure=x=>x&&Object.keys(x).sort().join(",")==="bytes,sha256"&&hex(x.sha256)&&Number.isSafeInteger(x.bytes)&&x.bytes>=0&&x.bytes<=8*1024*1024,match=(x,y)=>measure(x)&&y&&x.sha256===y.sha256&&x.bytes===y.bytes,lines=x=>Number.isSafeInteger(x)&&x>=0&&x<=8*1024*1024+1;
 if(!e||Object.keys(e).some(k=>!["kind","status","git","other","header","payload","sourceCommitClaim","payloadBlob","sourceEligible","adoptionApproved","repairApproved","nativeBundleComplete","sourceNonblankLines","otherNonblankLines"].includes(k))||e.kind!==kind||!match(e.git,git)||!match(e.other,other)||e.sourceEligible!==false||e.adoptionApproved!==false||e.repairApproved!==false||e.nativeBundleComplete!==false)throw Error("V6_REP_EVIDENCE");
 if(kind==="WRAPPED_RAW"){
  if(e.sourceNonblankLines!==undefined||e.otherNonblankLines!==undefined||!["WRAPPER_HEADER_REVIEW","WRAPPER_IDENTITY_REVIEW","WRAPPED_PAYLOAD_BYTES_EXACT","WRAPPED_PAYLOAD_BYTES_DIFFERENT"].includes(e.status))throw Error("V6_REP_RAW_STATUS");
  if(e.status.startsWith("WRAPPED_PAYLOAD_")){
   if(!measure(e.header)||e.header.bytes<1||e.header.bytes>8192||!measure(e.payload)||e.header.bytes+e.payload.bytes!==e.other.bytes||!blob(e.sourceCommitClaim)||!blob(e.payloadBlob)||e.status==="WRAPPED_PAYLOAD_BYTES_EXACT"&&(!match(e.payload,git)||e.payloadBlob!==git.blob))throw Error("V6_REP_PAYLOAD");
  }else if(e.header!==null||e.payload!==null||e.sourceCommitClaim!==null||e.payloadBlob!==null)throw Error("V6_REP_UNMEASURED");
 }else if(["NATIVE_MIRROR_TEXT","NATIVE_ROUTE_TEXT"].includes(kind)){
  if(e.header!==null||e.payload!==null||e.payloadBlob!==null||e.sourceCommitClaim!==null&&(!blob(e.sourceCommitClaim)||kind!=="NATIVE_MIRROR_TEXT"))throw Error("V6_REP_NATIVE");
  if(["NATIVE_TEXT_EXACT","NATIVE_NONBLANK_LINES_EXACT","NATIVE_TEXT_DIFFERENT"].includes(e.status)){
   if(!lines(e.sourceNonblankLines)||!lines(e.otherNonblankLines)||e.status!=="NATIVE_TEXT_DIFFERENT"&&e.sourceNonblankLines!==e.otherNonblankLines)throw Error("V6_REP_NATIVE_LINES");
  }else if(!["NATIVE_UTF8_REVIEW","WRAPPER_HEADER_REVIEW","WRAPPER_IDENTITY_REVIEW"].includes(e.status)||e.sourceNonblankLines!==undefined||e.otherNonblankLines!==undefined||e.sourceCommitClaim!==null)throw Error("V6_REP_NATIVE_STATUS");
 }else throw Error("V6_REP_KIND");
 return true;
}
function testV6RepresentationEvidence(){
 const utf=s=>{const a=[];for(const c of s){const n=c.codePointAt(0);if(n<128)a.push(n);else if(n<2048)a.push(192|n>>6,128|n&63);else if(n<65536)a.push(224|n>>12,128|n>>6&63,128|n&63);else a.push(240|n>>18,128|n>>12&63,128|n>>6&63,128|n&63);}return a;},dg=a=>{let h=2166136261;for(const x of a)h=Math.imul(h^(x&255),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);},gb=a=>dg(a).slice(0,40),path="小說/測試/章.txt",commit="b".repeat(40),source="甲 乙\n\n末行😀\n",git=utf(source),blob=gb(git),head=["[GITHUB MIRROR｜AUTO-GENERATED｜DO NOT EDIT HERE]","Repository: Secileya/Novel","Original path: "+path,"Source Git blob SHA: "+blob,"Source commit SHA: "+commit,"Source URL: https://github.com/Secileya/Novel/blob/"+commit+"/"+path.split("/").map(encodeURIComponent).join("/"),"Authority: Mirrored source only; GitHub main inclusion DOES NOT imply approved novel Canon. Respect original CANDIDATE/NON-CANON labels.","----- BEGIN EXACT UTF-8 SOURCE TEXT -----",""].join("\n"),env={maxBytes:65536,digestBytes:dg,gitBlob:gb},run=(s,kind="WRAPPED_RAW",g=git)=>v6RepresentationEvidence(env,{kind,path,blob:gb(g),git:g,other:typeof s==="string"?utf(s):s}),out=[],ok=(n,x)=>{if(!x)throw Error(n);out.push(n)},fails=f=>{try{f();return false}catch(e){return true}};
 const r=run(head+source);
 ok("strict V3 wrapper exact raw payload not whole-file equality",r.status==="WRAPPED_PAYLOAD_BYTES_EXACT"&&r.header.bytes+r.payload.bytes===r.other.bytes&&r.other.sha256!==r.git.sha256&&!r.adoptionApproved&&!r.sourceEligible);
 ok("signed input stable",run(utf(head+source).map(x=>x>127?x-256:x)).status==="WRAPPED_PAYLOAD_BYTES_EXACT");
 ok("body whitespace difference not normalized",run(head+source.replace("\n\n","\n")).status==="WRAPPED_PAYLOAD_BYTES_DIFFERENT");
 ok("trailing LF significant",run(head+source.slice(0,-1)).status==="WRAPPED_PAYLOAD_BYTES_DIFFERENT");
 ok("wrong path",run(head.replace(path,"小說/別處/章.txt")+source).status==="WRAPPER_IDENTITY_REVIEW");
 ok("wrong URL",run(head.replace("github.com","example.com")+source).status==="WRAPPER_IDENTITY_REVIEW");
 ok("wrong authority",run(head.replace("Mirrored source only","Approved")+source).status==="WRAPPER_IDENTITY_REVIEW");
 ok("wrong header SHA",run(head.replace(blob,"a".repeat(40))+source).status==="WRAPPER_IDENTITY_REVIEW");
 ok("raw BOM and CRLF not silently normalized",run("\uFEFF"+head+source).status==="WRAPPER_IDENTITY_REVIEW"&&run((head+source).replace(/\n/g,"\r\n")).status==="WRAPPER_IDENTITY_REVIEW");
 ok("bad UTF8 header held",run([255,...utf(head+source)]).status==="WRAPPER_HEADER_REVIEW");
 ok("native wrapped text normalized only for diagnostic",run("\uFEFF"+(head+source).replace(/\n/g,"\r\n"),"NATIVE_MIRROR_TEXT").status==="NATIVE_TEXT_EXACT");
 ok("native added blank lines separately classified",run(head+source.replace("甲"," \n甲"),"NATIVE_MIRROR_TEXT").status==="NATIVE_NONBLANK_LINES_EXACT");
 ok("native changed within-line whitespace differs",run(head+source.replace("甲 乙","甲乙"),"NATIVE_MIRROR_TEXT").status==="NATIVE_TEXT_DIFFERENT");
 ok("native unwrapped export separate comparison",run(source,"NATIVE_MIRROR_TEXT").status==="NATIVE_TEXT_EXACT");
 ok("native malformed wrapper never downgraded to unwrapped match",run(head.replace("Secileya/Novel","other/Novel")+source,"NATIVE_MIRROR_TEXT").status==="WRAPPER_IDENTITY_REVIEW");
 ok("route native does not strip wrapper",run(head+source,"NATIVE_ROUTE_TEXT").status==="NATIVE_TEXT_DIFFERENT");
 ok("invalid native UTF8 held",run([0xc0,0x80],"NATIVE_ROUTE_TEXT").status==="NATIVE_UTF8_REVIEW");
 ok("UTF8 rejects surrogate and overlong",fails(()=>v6StrictUtf8([0xed,0xa0,0x80]))&&fails(()=>v6StrictUtf8([0xf0,0x80,0x80,0x80])));
 ok("Git content pinned",fails(()=>v6RepresentationEvidence(env,{kind:"WRAPPED_RAW",path,blob:"a".repeat(40),git,other:utf(head+source)})));
 ok("journal validator binds measured header and payload",v6ValidateRepresentationEvidence(r,{...r.git,blob},r.other,"WRAPPED_RAW")&&fails(()=>v6ValidateRepresentationEvidence({...r,payload:{...r.payload,bytes:r.payload.bytes+1}},{...r.git,blob},r.other,"WRAPPED_RAW")));
 ok("journal rejects raw leakage and fake grant",fails(()=>v6ValidateRepresentationEvidence({...r,raw:git},{...r.git,blob},r.other,"WRAPPED_RAW"))&&fails(()=>v6ValidateRepresentationEvidence({...r,repairApproved:true},{...r.git,blob},r.other,"WRAPPED_RAW")));
 return out;
}


/* novel_sync_v6/fresh_index.gs */
/* Latest per-job diagnostic evidence, atomically published by the byte-audit
 * journal head. No original bytes, no source/write/adoption authority.
 * A matching snapshot is historical evidence, not a new readback. */
function v6FreshJobWitness(S,io,j,snap,report,head,policyPin){
 const clean=x=>JSON.parse(JSON.stringify(x)),l=snap.ledger,live=r=>r&&r.epoch===l.epoch&&!["UNAVAILABLE_KEEP_HISTORY","NOT_OBSERVED_IN_SCOPE_KEEP_HISTORY"].includes(r.status);
 const lineage=id=>{
  const a=[],seen=new Set();let p=id;
  while(p!==snap.binding.rootId){
   const r=l.rows[p];if(!live(r)||seen.has(p)||seen.size>=128||!Array.isArray(r.parents)||r.parents.length!==1)return null;
   seen.add(p);a.push(clean({id:r.id,version:r.version,name:r.name,mime:r.mime,parents:r.parents,driveId:r.driveId||null,originMeta:r.originMeta||null}));p=r.parents[0];
  }
  return a;
 };
 const source=j.kind==="ROUTE"?lineage(j.source.id):null,stage=j.stage?lineage(j.stage.objectId):null,ids=j.kind==="MIRROR"?(report?.driveIds||[]):[],mirrors=ids.map(lineage);
 const descriptor=clean({kind:j.kind,source:j.source||null,rep:j.rep||null,path:j.path||null,mime:j.mime||null,stage:j.stage||null,gitEntry:j.gitEntry||null,sourceLineage:source,stageLineage:stage,mirrorCount:j.kind==="MIRROR"?report?.driveCount??null:null,mirrorLineages:mirrors,head,policyPin});
 return io.digest(S.canonical(descriptor));
}
function v6FreshMeasuredIdentityMatches(j,snap,report,r){
 const rows=snap.ledger.rows,live=x=>x&&x.epoch===snap.ledger.epoch&&!["UNAVAILABLE_KEEP_HISTORY","NOT_OBSERVED_IN_SCOPE_KEEP_HISTORY"].includes(x.status);
 const match=(m,expectedMime,raw)=>{const x=rows[m.objectId];return live(x)&&x.id===m.objectId&&x.version===m.version&&x.mime===expectedMime&&Array.isArray(x.parents)&&x.parents.length===1&&x.parents[0]===m.parentId&&x.originMeta?.ownedByMe===true&&x.originMeta?.shared===false&&x.originMeta?.trashed===false&&!x.driveId&&(!raw||String(x.originMeta.size)===String(m.bytes));};
 if(r.kind!==j.kind)return false;
 if(r.kind==="MIRROR"){
  const m=r.nativeMirror||r.mirror;
  return !m||report?.driveCount===1&&Array.isArray(report.driveIds)&&report.driveIds.length===1&&report.driveIds[0]===m.objectId&&match(m,r.nativeMirror?"application/vnd.google-apps.document":j.mime,!r.nativeMirror);
 }
 if(r.source){
  const x=rows[j.source.id];if(!live(x)||x.version!==j.source.version||x.name!==j.source.name||x.mime!==j.source.mime||JSON.stringify(x.parents)!==JSON.stringify(j.source.parents))return false;
 }
 return !r.stage||j.stage&&r.stage.objectId===j.stage.objectId&&match({...r.stage,parentId:j.stageParentId||snap.artifactView?.folderId},j.stage.mime,true);
}
function v6FreshIndexedClass(r){
 if(!r.observed)return "REVIEW";
 if(r.kind==="ROUTE"){
  if(r.routeComparison==="ROUTE_BYTES_EQUAL")return r.representation==="RAW"?"RAW_EQUAL":"EXPORT_EQUAL";
  if(r.formatEvidence?.status==="NATIVE_TEXT_EXACT")return "NATIVE_TEXT_EQUAL";
  if(r.formatEvidence?.status==="NATIVE_NONBLANK_LINES_EXACT")return "NATIVE_NONBLANK_EQUAL";
  if(r.routeComparison)return "DIFFERENCE";
  return "REVIEW";
 }
 if(r.mirrorComparison==="MIRROR_BYTES_EQUAL")return "RAW_EQUAL";
 if(r.formatEvidence?.status==="WRAPPED_PAYLOAD_BYTES_EXACT")return "WRAPPED_PAYLOAD_EQUAL";
 if(r.formatEvidence?.status==="NATIVE_TEXT_EXACT")return "NATIVE_TEXT_EQUAL";
 if(r.formatEvidence?.status==="NATIVE_NONBLANK_LINES_EXACT")return "NATIVE_NONBLANK_EQUAL";
 if(r.mirrorComparison||r.formatEvidence?.status==="NATIVE_TEXT_DIFFERENT")return "DIFFERENCE";
 return "REVIEW";
}
function buildV6FreshIndex(S,io,binding){
 const scope="v6_byte_audit",hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),int=x=>Number.isSafeInteger(x)&&x>=0,ref=x=>x&&id(x.id)&&hex(x.sha256)&&Object.keys(x).sort().join(",")==="id,sha256",same=(a,b)=>S.canonical(a)===S.canonical(b),bucket=k=>parseInt(k.slice(0,2),16),classes=["RAW_EQUAL","EXPORT_EQUAL","WRAPPED_PAYLOAD_EQUAL","NATIVE_TEXT_EQUAL","NATIVE_NONBLANK_EQUAL","DIFFERENCE","REVIEW"];
 function get(r,max){if(!ref(r))throw Error("V6_FRESH_INDEX_REF");const raw=io.get(r.id);if(typeof raw!=="string"||raw.length>max||io.digest(raw)!==r.sha256)throw Error("V6_FRESH_INDEX_DIGEST");return JSON.parse(raw);}
 function put(value,max){const raw=S.canonical(value);if(raw.length>max)throw Error("V6_FRESH_INDEX_LIMIT");const r={id:io.put(scope,raw),sha256:io.digest(raw)};if(!same(get(r,max),value))throw Error("V6_FRESH_INDEX_READBACK");return r;}
 function manifest(r,sequence){
  if(r===null||r===undefined)return {schema:1,binding,sequence:0,shards:Array(256).fill(null)};
  const m=get(r,65536);if(m.schema!==1||m.binding!==binding||!int(m.sequence)||m.sequence!==sequence||!Array.isArray(m.shards)||m.shards.length!==256||m.shards.some(x=>x!==null&&!ref(x)))throw Error("V6_FRESH_INDEX_MANIFEST");return m;
 }
 function shard(m,i){
  if(!int(i)||i>=256)throw Error("V6_FRESH_INDEX_BUCKET");
  const r=m.shards[i];if(!r)return {};
  const s=get(r,1024*1024);
  if(s.schema!==1||s.binding!==binding||s.bucket!==i||!s.rows||typeof s.rows!=="object"||Array.isArray(s.rows)||Object.keys(s.rows).length>2048)throw Error("V6_FRESH_INDEX_SHARD");
  for(const [k,x] of Object.entries(s.rows))if(!hex(k)||bucket(k)!==i||!x||!hex(x.witness)||!hex(x.policyPin)||!int(x.sequence)||x.sequence<1||x.sequence>m.sequence||!int(x.observedAt)||!ref(x.record)||!classes.includes(x.classification)||!["ROUTE","MIRROR"].includes(x.kind)||!["STAGE_EQUAL","STAGE_DIFFERENCE","STAGE_REVIEW","NOT_APPLICABLE"].includes(x.stage)||typeof x.freshByteReadback!=="boolean"||x.readingClass!==undefined&&!v6ValidReadingClass50(x.readingClass))throw Error("V6_FRESH_INDEX_ROW");
  return s.rows;
 }
 function update(oldRef,oldSequence,record,recordRef){
  if(!hex(record.jobKey)||!hex(record.jobWitness)||!hex(record.policyPin)||record.sequence!==oldSequence+1||!ref(recordRef))throw Error("V6_FRESH_INDEX_UPDATE");
  const m=manifest(oldRef,oldSequence),i=bucket(record.jobKey),rows=shard(m,i),r=record.result;
  const stage=r.kind!=="ROUTE"?"NOT_APPLICABLE":r.stageComparison==="STAGE_SOURCE_BYTES_EQUAL"&&r.stage?.receiptMatches?"STAGE_EQUAL":r.stageComparison&&r.stageComparison!=="STAGE_SOURCE_BYTES_EQUAL"?"STAGE_DIFFERENCE":"STAGE_REVIEW";
  rows[record.jobKey]={witness:record.jobWitness,policyPin:record.policyPin,sequence:record.sequence,observedAt:record.observedAt,record:recordRef,kind:r.kind,classification:v6FreshIndexedClass(r),stage,freshByteReadback:r.freshByteReadback,...(typeof r.mime==="string"?{readingClass:v6ReadingClass50(r)}:{})};
  if(Object.keys(rows).length>2048)throw Error("V6_FRESH_INDEX_SHARD_CAPACITY");
  const next={...m,sequence:record.sequence,shards:m.shards.slice()};next.shards[i]=put({schema:1,binding,bucket:i,rows},1024*1024);
  return put(next,65536);
 }
 function lookup(indexRef,sequence,key){if(!hex(key))throw Error("V6_FRESH_INDEX_KEY");return shard(manifest(indexRef,sequence),bucket(key))[key]||null;}
 // All approved jobs are counted, even if there is no index entry.
 // A fixed immutable index snapshot can be examined in bounded bucket pages.
 function page(indexRef,sequence,jobs,pin,start,limit,witnessFor=j=>j.witness){
  if(!hex(pin)||!int(start)||start>256||!int(limit)||limit<1||limit>16||!Array.isArray(jobs)||jobs.length>100000)throw Error("V6_FRESH_INDEX_PAGE");
  const m=manifest(indexRef,sequence),end=Math.min(256,start+limit),groups=Array.from({length:end-start},()=>[]),seen=new Set();
  for(const j of jobs){if(!hex(j.key)||seen.has(j.key)||!["ROUTE","MIRROR"].includes(j.kind))throw Error("V6_FRESH_INDEX_JOB");seen.add(j.key);const i=bucket(j.key);if(i>=start&&i<end)groups[i-start].push(j);}
  const counts={},stageCounts={},readingCounts={};let processed=0;
  const add=(m,k)=>m[k]=(m[k]||0)+1;
  for(let i=start;i<end;i++){
   if(!groups[i-start].length)continue;
   const rows=shard(m,i);
   for(const j of groups[i-start]){
    const x=rows[j.key],w=x&&witnessFor(j);if(x&&!hex(w))throw Error("V6_FRESH_INDEX_JOB_WITNESS");const matched=x&&x.witness===w&&x.policyPin===pin&&x.kind===j.kind,c=!x?"NOT_INDEXED":!matched?"STALE":x.classification;
    add(counts,j.kind+"_"+c);
    if(j.kind==="ROUTE")add(stageCounts,!x?"NOT_INDEXED":!matched?"STALE":x.stage);
    const mime=j.kind==="ROUTE"?j.rep?.mime:j.mime,reading=typeof mime!=="string"?"TEXT_SCOPE_UNKNOWN":!v6ReadingMime50(mime)?"NON_TEXT":!matched||!x.readingClass||x.readingClass==="NON_TEXT"?"TEXT_UNMEASURED":x.readingClass;
    add(readingCounts,j.kind+"_"+reading);
    processed++;
   }
  }
  return {next:end,processed,counts,stageCounts,readingCounts};
 }
 return {manifest,update,lookup,page,get,put};
}
function buildV6FreshCoverage(S,io,binding,index){
 const scope="v6_byte_audit_coverage",same=(a,b)=>S.canonical(a)===S.canonical(b),hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),int=x=>Number.isSafeInteger(x)&&x>=0;
 function load(){
  const p=io.head(scope);if(!p)return null;
  const r=index.get(p,65536);
  if(r.schema!==1||r.binding!==binding||!hex(r.catalogPin)||!int(r.indexSequence)||!int(r.next)||r.next>256||!int(r.processed)||!int(r.total)||r.processed>r.total||r.complete!==(r.next===256)||r.complete&&r.processed!==r.total||!r.counts||!r.stageCounts||!r.denominators||Object.values(r.counts).some(x=>!int(x))||Object.values(r.stageCounts).some(x=>!int(x))||Object.values(r.counts).reduce((a,b)=>a+b,0)!==r.processed||r.readingCounts!==undefined&&(Object.entries(r.readingCounts).some(([k,v])=>!int(v)||!["ROUTE_","MIRROR_"].some(prefix=>k.startsWith(prefix)&&v6ValidReadingClass50(k.slice(prefix.length))))||Object.values(r.readingCounts).reduce((a,b)=>a+b,0)!==r.processed))throw Error("V6_FRESH_COVERAGE_RECORD");
  return {pointer:p,record:r};
 }
 function step(current,jobs,pin,denominators,guard,limit=8,context=null,witnessFor=j=>j.witness){
  if(!current||!int(current.sequence)||!hex(pin)||!Array.isArray(jobs)||jobs.length>100000||!denominators||Object.values(denominators).some(x=>!int(x)))throw Error("V6_FRESH_COVERAGE_INPUT");
  if(context!==null&&(!context||!hex(context.metadataSnapshotDigest)||!/^[a-f0-9]{40}$/.test(context.gitCommit||"")||typeof context.inventoryEpoch!=="string"||!context.inventoryEpoch))throw Error("V6_FRESH_COVERAGE_CONTEXT");
  const catalogPin=io.digest(S.canonical([pin,denominators,context,jobs.map(j=>context?[j.key,j.kind]:[j.key,j.kind,j.witness]).sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0)]));
  const prior=load(),old=prior?.record;
  // Keep a fixed index generation during a bounded pass. A newer index
  // does not erase in-progress counts; mark the completed result historical.
  const restart=!old||old.readingCounts===undefined||old.catalogPin!==catalogPin||old.complete&&old.indexSequence!==current.sequence;
  const r=restart?{schema:1,binding,catalogPin,indexRef:current.indexRef||null,indexSequence:current.sequence,context,next:0,processed:0,total:jobs.length,counts:{},stageCounts:{},readingCounts:{},denominators,complete:false}:old;
  const output=x=>({authority:"PRIVATE_SNAPSHOT_COVERAGE_ONLY",overall:"PARTIAL",freshReadbackNow:false,publicationAuthority:"NOT_ASSESSED",nativeBundleComplete:false,catalogPin:x.catalogPin,context:x.context||null,indexSequence:x.indexSequence,latestSequence:current.sequence,indexAdvanced:x.indexSequence!==current.sequence,next:x.next,totalBuckets:256,processed:x.processed,total:x.total,complete:x.complete,counts:x.counts,stageCounts:x.stageCounts,readingCounts:x.readingCounts,denominators:x.denominators});
  if(guard()!==true)return {status:"FRESH_COVERAGE_INPUT_CHANGED",overall:"PARTIAL"};
  if(r.complete)return {status:"FRESH_COVERAGE_SNAPSHOT_COMPLETE",coverage:output(r)};
  const page=index.page(r.indexRef,r.indexSequence,jobs,pin,r.next,limit,witnessFor),merge=(a,b)=>{const n={...a};for(const [k,v] of Object.entries(b))n[k]=(n[k]||0)+v;return n;},next={...r,next:page.next,processed:r.processed+page.processed,counts:merge(r.counts,page.counts),stageCounts:merge(r.stageCounts,page.stageCounts),readingCounts:merge(r.readingCounts,page.readingCounts),complete:page.next===256};
  if(next.processed>next.total||next.complete&&next.processed!==next.total)throw Error("V6_FRESH_COVERAGE_COUNT");
  const ref=index.put(next,65536);
  if(guard()!==true||!same(io.head(scope),prior?.pointer||null))return {status:"FRESH_COVERAGE_INPUT_CHANGED",overall:"PARTIAL"};
  io.setHead(scope,ref);
  if(!same(load()?.record,next))throw Error("V6_FRESH_COVERAGE_READBACK");
  return {status:next.complete?"FRESH_COVERAGE_SNAPSHOT_COMPLETE":"FRESH_COVERAGE_PAGE_RECORDED",overall:"PARTIAL",coverage:output(next)};
 }
 return {step,load};
}
function testV6FreshIndex(S){
 const out=[],ok=(n,x)=>{if(!x)throw Error(n);out.push(n)},fails=f=>{try{f();return false}catch(e){return true}},dg=s=>{let h=2166136261;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);},objects=new Map(),heads=new Map();let seq=0;
 const io={digest:dg,put:(s,v)=>{const k="o"+(++seq);objects.set(k,v);return k;},get:k=>objects.get(k),head:k=>heads.get(k)||null,setHead:(k,v)=>heads.set(k,v)},binding="a".repeat(64),index=buildV6FreshIndex(S,io,binding),pin="b".repeat(64),w="c".repeat(64),k="00"+"1".repeat(62),k2="ff"+"2".repeat(62),recordRef={id:"event",sha256:"d".repeat(64)},base={kind:"MIRROR",observed:true,mirrorComparison:"MIRROR_BYTES_EQUAL",freshByteReadback:true};
 const make=(key,sequence,result=base,witness=w)=>({jobKey:key,jobWitness:witness,policyPin:pin,sequence,observedAt:1000+sequence,result});
 const r1=index.update(null,0,make(k,1),recordRef),r2=index.update(r1,1,make(k2,2,{...base,mirrorComparison:"MIRROR_BYTES_DIFFER",formatEvidence:{status:"WRAPPED_PAYLOAD_BYTES_EXACT"}}),recordRef);
 ok("immutable previous generation preserved",index.lookup(r1,1,k2)===null&&index.lookup(r2,2,k).classification==="RAW_EQUAL");
 ok("only relevant shard updated",index.manifest(r1,1).shards[0].id===index.manifest(r2,2).shards[0].id);
 ok("wrapper proof separate",index.lookup(r2,2,k2).classification==="WRAPPED_PAYLOAD_EQUAL");
 const r3=index.update(r2,2,make(k,3,{...base,observed:false,freshByteReadback:false}),recordRef);
 ok("latest review supersedes earlier equality",index.lookup(r3,3,k).classification==="REVIEW"&&index.lookup(r2,2,k).classification==="RAW_EQUAL");
 const jobs=[{key:k,witness:w,kind:"MIRROR"},{key:k2,witness:"e".repeat(64),kind:"MIRROR"},{key:"00"+"3".repeat(62),witness:w,kind:"ROUTE"}];
 let p=index.page(r2,2,jobs,pin,0,1);ok("page includes unindexed approved job",p.processed===2&&p.counts.MIRROR_RAW_EQUAL===1&&p.counts.ROUTE_NOT_INDEXED===1);
 p=index.page(r2,2,jobs,pin,255,1);ok("changed witness stale",p.counts.MIRROR_STALE===1);
 ok("changed policy stale",index.page(r2,2,jobs,"f".repeat(64),0,1).counts.MIRROR_STALE===1);
 ok("no historical index is not proof",index.page(null,9,jobs,pin,0,1).counts.MIRROR_NOT_INDEXED===1);
 ok("duplicate job refused",fails(()=>index.page(r2,2,[jobs[0],jobs[0]],pin,0,1)));
 ok("native exports cannot classify raw equal",v6FreshIndexedClass({kind:"ROUTE",observed:true,representation:"NATIVE_DOCX",routeComparison:"ROUTE_BYTES_EQUAL"})==="EXPORT_EQUAL");
 ok("native text distinct",v6FreshIndexedClass({kind:"MIRROR",observed:true,formatEvidence:{status:"NATIVE_NONBLANK_LINES_EXACT"}})==="NATIVE_NONBLANK_EQUAL");
 const coverage=buildV6FreshCoverage(S,io,binding,index),d={gitPaths:3,routeRows:2,approvedMirror:2,approvedRoute:1},h={sequence:2,indexRef:r2};
 let c=coverage.step(h,jobs,pin,d,()=>true,16);ok("persistent coverage bounded first step",c.coverage.next===16&&c.coverage.processed===2&&!c.coverage.complete);
 for(let i=1;i<16;i++)c=coverage.step({sequence:3,indexRef:r3},jobs,pin,d,()=>true,16);
 ok("fixed generation finishes despite advancing index",c.coverage.complete&&c.coverage.processed===3&&c.coverage.indexAdvanced&&c.coverage.counts.MIRROR_STALE===1&&!c.coverage.freshReadbackNow);
 c=coverage.step({sequence:3,indexRef:r3},jobs,pin,d,()=>true,16);ok("completed older generation restarts",c.coverage.next===16&&c.coverage.indexSequence===3&&c.coverage.counts.MIRROR_REVIEW===1);
 const ctx={gitCommit:"a".repeat(40),inventoryEpoch:"e",metadataSnapshotDigest:"f".repeat(64)};let measured=0;const lazy=coverage.step(h,jobs.map(({witness,...j})=>j),pin,d,()=>true,16,ctx,j=>{measured++;return w;});ok("lazy witness only calculated for indexed rows in page",measured===1&&lazy.coverage.context.gitCommit===ctx.gitCommit);
 const before=coverage.load();let calls=0;c=coverage.step({sequence:3,indexRef:r3},jobs,pin,d,()=>++calls===1,16);ok("revocation before coverage publication retains old pointer",c.status==="FRESH_COVERAGE_INPUT_CHANGED"&&coverage.load().pointer.id===before.pointer.id);
 c=coverage.step({sequence:3,indexRef:r3},jobs,"f".repeat(64),d,()=>true,16);ok("policy change restarts counts",c.coverage.next===16&&c.coverage.counts.MIRROR_STALE===1);
 const m=index.manifest(r2,2),old=objects.get(m.shards[0].id);objects.set(m.shards[0].id,"tampered");ok("tampered shard rejected",fails(()=>index.lookup(r2,2,k)));objects.set(m.shards[0].id,old);
 const snap={binding:{rootId:"root"},ledger:{epoch:"e",rows:{doc:{id:"doc",epoch:"e",version:"1",name:"a",mime:"text/plain",parents:["root"],originMeta:{shared:false}}}}},j={kind:"MIRROR",path:"小說/作品/a.txt",mime:"text/plain",gitEntry:{sha:"f".repeat(40)}},report={driveIds:["doc"],driveCount:1},head="a".repeat(40),w1=v6FreshJobWitness(S,io,j,snap,report,head,pin);
 snap.ledger.rows.doc.version="2";ok("mirror version change invalidates witness",w1!==v6FreshJobWitness(S,io,j,snap,report,head,pin));
 ok("head or policy change invalidates witness",v6FreshJobWitness(S,io,j,snap,report,head,pin)!==v6FreshJobWitness(S,io,j,snap,report,"b".repeat(40),pin));
 Object.assign(snap.ledger.rows.doc.originMeta,{ownedByMe:true,shared:false,trashed:false,size:"2"});
 const rr={kind:"MIRROR",mirror:{objectId:"doc",version:"2",parentId:"root",bytes:2}};
 ok("measured mirror identity must agree with current ledger",v6FreshMeasuredIdentityMatches(j,snap,report,rr)&&!v6FreshMeasuredIdentityMatches(j,snap,report,{...rr,mirror:{...rr.mirror,version:"1"}}));
 ok("collision cannot become indexed proof",!v6FreshMeasuredIdentityMatches(j,snap,{driveCount:2,driveIds:["doc","other"]},rr));
 return out;
}

function v6ValidReadingClass50(x){
 return ["NON_TEXT","TEXT_SCOPE_UNKNOWN","TEXT_UNMEASURED","TEXT_STATIC_EXACT","TEXT_PAGED_STATIC_EXACT","TEXT_ENCODING_REVIEW","TEXT_CONTROL_REVIEW","TEXT_BLANK_REVIEW","TEXT_LONG_LINE_REVIEW","TEXT_PAGE_LIMIT_REVIEW","TEXT_STATIC_REVIEW"].includes(x);
}


/* novel_sync_v6/fresh_catalog.gs */
/* Private reusable candidate catalog. A cache is never a grant or fresh proof.
 * The caller still loads and rechecks the complete authoritative claim snapshot,
 * fixed controls and Git head, and revalidates measured identity on each readback.
 * Store in the already sealed byte-audit control namespace, not a source folder. */
function v6FreshCatalogPin(S,io,identity,policyPin,head){
 const hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),ref=x=>x&&typeof x.id==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x.id)&&hex(x.sha256);
 if(!identity||!ref(identity.inventory)||typeof identity.epoch!=="string"||!identity.epoch||!identity.artifactPins||!["transfer","placement"].every(k=>identity.artifactPins[k])||!hex(policyPin)||!/^[a-f0-9]{40}$/.test(head||""))throw Error("V6_CATALOG_IDENTITY");
 for(const [k,x] of Object.entries(identity.artifactPins))if(!["transfer","placement","native","evidence","reading","sharedPreservation","sharedNative"].includes(k)||!x||!ref(x.ptr)||!hex(x.seal)||typeof x.scope!=="string"||!x.scope||k==="sharedPreservation"&&x.scope!=="v6_shared_preservation"||k==="sharedNative"&&x.scope!=="v6_shared_native_copy")throw Error("V6_CATALOG_ARTIFACT_PIN");
 return io.digest(S.canonical(["V6_FRESH_CATALOG_V1",identity,policyPin,head]));
}
/* Reuse identity only: full current snapshot and original exact catalog pin
 * remain mandatory for freshness/coverage. Receipts keep exact pointers. */
function v6FreshCatalogReusePin(S,io,identity,policyPin,head,shards){
 // Validate exact identity even though a header-only inventory revision
 // is deliberately ignored in the separate cache identity.
 v6FreshCatalogPin(S,io,identity,policyPin,head);
 if(!Array.isArray(shards)||shards.length!==16||shards.some(x=>typeof x!=="string"||!/^[a-f0-9]{64}$/.test(x)))throw Error("V6_CATALOG_SHARD_IDENTITY");
 return io.digest(S.canonical(["V6_FRESH_CATALOG_SHARD_V1",identity.epoch,shards,identity.artifactPins,policyPin,head]));
}
function v6FreshCatalogFromPlan(plan,jobs){
 if(!plan||plan.authority!=="PRIVATE_SNAPSHOT_DIAGNOSTIC_ONLY"||!Array.isArray(plan.rows)||!Array.isArray(jobs))throw Error("V6_CATALOG_PLAN");
 let metadataRows=plan.rows.length;
 if(plan.projection!==undefined){
  const validCount=x=>Number.isSafeInteger(x)&&x>=0&&x<=200000;
  if(plan.projection!=="BYTE_CANDIDATE_ONLY"||!validCount(plan.metadataRows)||!plan.kinds||!plan.counts||![...Object.values(plan.kinds),...Object.values(plan.counts)].every(validCount)||Object.values(plan.kinds).reduce((a,b)=>a+b,0)!==plan.metadataRows||Object.values(plan.counts).reduce((a,b)=>a+b,0)!==plan.metadataRows||plan.rows.some(r=>!["DRIVE_REPRESENTATION","GIT_PATH"].includes(r.kind))||plan.rows.filter(r=>r.kind==="DRIVE_REPRESENTATION").length!==(plan.kinds.DRIVE_REPRESENTATION||0)||plan.rows.filter(r=>r.kind==="GIT_PATH").length!==(plan.kinds.GIT_PATH||0))throw Error("V6_CATALOG_PROJECTION");
  metadataRows=plan.metadataRows;
 }
 const paths=new Set(jobs.filter(j=>j.kind==="MIRROR").map(j=>j.path)),reports=new Map();
 for(const r of plan.rows)if(r.kind==="GIT_PATH"&&paths.has(r.path)){
  if(reports.has(r.path))throw Error("V6_CATALOG_REPORT_DUPLICATE");
  reports.set(r.path,{driveCount:r.driveCount,driveIds:r.driveIds});
 }
 const approvedRoute=jobs.filter(j=>j.kind==="ROUTE").length,approvedMirror=jobs.length-approvedRoute,routeRows=plan.kinds.DRIVE_REPRESENTATION||0,gitPaths=plan.kinds.GIT_PATH||0;
 if(approvedRoute>routeRows||approvedMirror>gitPaths||reports.size!==approvedMirror)throw Error("V6_CATALOG_DENOMINATOR");
 return {rows:jobs.map(j=>({job:JSON.parse(JSON.stringify(j)),report:j.kind==="MIRROR"?reports.get(j.path):null})),denominators:{routeRows,gitPaths,approvedRoute,approvedMirror,unapprovedRoute:routeRows-approvedRoute,unapprovedGitPaths:gitPaths-approvedMirror,metadataRows}};
}
function buildV6FreshCatalog(S,io,binding){
 const scope="v6_byte_audit_catalog",storage="v6_byte_audit",maxChars=768*1024,maxPages=8,hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),int=x=>Number.isSafeInteger(x)&&x>=0,sha=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x),ref=x=>x&&id(x.id)&&hex(x.sha256)&&Object.keys(x).sort().join(",")==="id,sha256",same=(a,b)=>S.canonical(a)===S.canonical(b);
 function read(r,limit){if(!ref(r))throw Error("V6_CATALOG_REF");const raw=io.get(r.id);if(typeof raw!=="string"||raw.length>limit||io.digest(raw)!==r.sha256)throw Error("V6_CATALOG_DIGEST");return JSON.parse(raw);}
 function put(value,limit){const raw=S.canonical(value);if(raw.length>limit)throw Error("V6_CATALOG_SIZE");const r={id:io.put(storage,raw),sha256:io.digest(raw)};if(!same(read(r,limit),value))throw Error("V6_CATALOG_READBACK");return r;}
 function validHeader(h){return h&&h.schema===1&&h.binding===binding&&hex(h.pin)&&sha(h.gitHead)&&int(h.createdAt)&&ref(h.ref);}
 function validate(c,head){
  const d=c.denominators,keys=["routeRows","gitPaths","approvedRoute","approvedMirror","unapprovedRoute","unapprovedGitPaths","metadataRows"];
  if(!d||Object.keys(d).sort().join(",")!==keys.sort().join(",")||Object.values(d).some(x=>!int(x)||x>200000)||d.approvedRoute+d.unapprovedRoute!==d.routeRows||d.approvedMirror+d.unapprovedGitPaths!==d.gitPaths||!Array.isArray(c.rows)||c.rows.length>100000||c.rows.length!==d.approvedRoute+d.approvedMirror)throw Error("V6_CATALOG_COUNTS");
  const seen=new Set();let routes=0;
  for(const x of c.rows){
   const j=x?.job,r=x?.report;
   if(!j||!hex(j.key)||seen.has(j.key)||!["ROUTE","MIRROR"].includes(j.kind)||![0,1].includes(j.priority)||j.gitHead!==head)throw Error("V6_CATALOG_JOB");
   seen.add(j.key);
   const p=j.kind==="ROUTE"?j.rep?.path:j.path;
   if(typeof p!=="string"||!p.startsWith("小說/")||p.length>1800||p.split("/").some(t=>!t||t==="."||t===".."||t.startsWith("."))||/[\\\u0000-\u001f\u007f]/.test(p))throw Error("V6_CATALOG_PATH");
   if(j.gitEntry&&(!sha(j.gitEntry.sha)||j.gitEntry.path!==p||j.gitEntry.type==="blob"&&!int(j.gitEntry.size)||j.gitEntry.size!==undefined&&j.gitEntry.size!==null&&!int(j.gitEntry.size)))throw Error("V6_CATALOG_GIT_ENTRY");
   if(j.kind==="ROUTE"){
    routes++;
    if(r!==null||!j.source||!id(j.source.id)||typeof j.source.version!=="string"||!["RAW","NATIVE_TEXT","NATIVE_DOCX"].includes(j.rep.key)||j.key!==io.digest(JSON.stringify(["ROUTE",j.source.id,j.rep.key])))throw Error("V6_CATALOG_ROUTE");
   }else if(!r||!int(r.driveCount)||!Array.isArray(r.driveIds)||r.driveIds.length!==Math.min(r.driveCount,20)||new Set(r.driveIds).size!==r.driveIds.length||r.driveIds.some(k=>!id(k))||j.key!==io.digest(JSON.stringify(["MIRROR",p]))||!j.gitEntry||j.gitEntry.type!=="blob"||!["100644","100755"].includes(j.gitEntry.mode))throw Error("V6_CATALOG_MIRROR");
  }
  if(routes!==d.approvedRoute)throw Error("V6_CATALOG_KIND_COUNTS");
  return c;
 }
 function load(pin,head,now,ttl){
  if(!hex(pin)||!sha(head)||!int(now)||!int(ttl)||ttl<60000||ttl>86400000)throw Error("V6_CATALOG_REQUEST");
  const h=io.head(scope);if(!h)return {status:"MISS",previous:null};
  if(!validHeader(h))throw Error("V6_CATALOG_POINTER");
  if(h.pin!==pin||h.gitHead!==head)return {status:"INPUT_CHANGED",previous:h};
  if(now<h.createdAt||now-h.createdAt>=ttl)return {status:"EXPIRED",previous:h};
  const m=read(h.ref,16384);
  if(m.schema!==1||m.binding!==binding||m.pin!==pin||m.gitHead!==head||m.createdAt!==h.createdAt||!int(m.total)||m.total>100000||!Array.isArray(m.pages)||m.pages.length>maxPages||m.pages.length<1||m.pages.some(r=>!ref(r)))throw Error("V6_CATALOG_MANIFEST");
  const rows=[];
  for(let i=0;i<m.pages.length;i++){
   const p=read(m.pages[i],maxChars);
   if(p.schema!==1||p.binding!==binding||p.pin!==pin||p.index!==i||!Array.isArray(p.rows)||rows.length+p.rows.length>m.total)throw Error("V6_CATALOG_PAGE");
   rows.push(...p.rows);
  }
  if(rows.length!==m.total)throw Error("V6_CATALOG_LENGTH");
  return {status:"HIT",previous:h,catalog:validate({rows,denominators:m.denominators},head)};
 }
 function publish(previous,pin,head,now,catalog,guard){
  validate(catalog,head);
  if(!hex(pin)||!sha(head)||!int(now)||previous!==null&&!validHeader(previous))throw Error("V6_CATALOG_PUBLISH");
  const pages=[];let current=[],chars=512;
  for(const row of catalog.rows){
   const n=S.canonical(row).length+1;
   if(n+512>maxChars)return {status:"BYPASS_CAPACITY"};
   if(chars+n>maxChars){pages.push(current);current=[];chars=512;}
   if(pages.length>=maxPages)return {status:"BYPASS_CAPACITY"};
   current.push(row);chars+=n;
  }
  pages.push(current);
  if(pages.length>maxPages)return {status:"BYPASS_CAPACITY"};
  if(guard()!==true||!same(io.head(scope),previous))return {status:"CATALOG_INPUT_CHANGED"};
  const refs=pages.map((rows,index)=>put({schema:1,binding,pin,index,rows},maxChars));
  const m={schema:1,binding,pin,gitHead:head,createdAt:now,total:catalog.rows.length,pages:refs,denominators:catalog.denominators};
  const r=put(m,16384);
  if(guard()!==true||!same(io.head(scope),previous))return {status:"CATALOG_INPUT_CHANGED"};
  const h={schema:1,binding,pin,gitHead:head,createdAt:now,ref:r};
  io.setHead(scope,h);
  if(!same(io.head(scope),h))throw Error("V6_CATALOG_POINTER_READBACK");
  return {status:"BUILT",pages:pages.length};
 }
 return {load,publish};
}
function testV6FreshCatalog(S){
 const out=[],ok=(n,x)=>{if(!x)throw Error(n);out.push(n)},fails=f=>{try{f();return false}catch(e){return true}},digest=s=>{let h=2166136261;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);},objects=new Map(),heads=new Map();let seq=0,reads=0,writes=0;
 const io={digest,head:k=>heads.get(k)||null,setHead:(k,v)=>heads.set(k,v),put:(k,v)=>{if(k!=="v6_byte_audit")throw Error("scope");writes++;const id="o"+(++seq);objects.set(id,v);return id;},get:k=>{reads++;return objects.get(k);}},binding="a".repeat(64),head="b".repeat(40),policy="c".repeat(64),ref={id:"manifest",sha256:"d".repeat(64)},identity={inventory:ref,artifactPins:{transfer:{scope:"v6_transfer_journal",seal:policy,ptr:ref},placement:{scope:"v6_placement_intents",seal:policy,ptr:ref}},epoch:"epoch"},pin=v6FreshCatalogPin(S,io,identity,policy,head),path="小說/作品/章.txt",job={kind:"MIRROR",key:digest(JSON.stringify(["MIRROR",path])),path,mime:"text/plain",priority:0,gitEntry:{path,type:"blob",mode:"100644",sha:"e".repeat(40),size:3},gitHead:head},route={kind:"ROUTE",key:digest(JSON.stringify(["ROUTE","doc","RAW"])),source:{id:"doc",version:"1"},rep:{key:"RAW",path},priority:0,gitEntry:job.gitEntry,gitHead:head},plan={authority:"PRIVATE_SNAPSHOT_DIAGNOSTIC_ONLY",rows:[{kind:"GIT_PATH",path,driveCount:1,driveIds:["copy"]},{kind:"DRIVE_REPRESENTATION"}],kinds:{GIT_PATH:1,DRIVE_REPRESENTATION:1}},c=v6FreshCatalogFromPlan(plan,[job,route]),cache=buildV6FreshCatalog(S,io,binding);
 ok("cold catalog missing",cache.load(pin,head,0,60000).status==="MISS");
 ok("publish bounded immutable catalog",cache.publish(null,pin,head,0,c,()=>true).status==="BUILT"&&writes===2);
 const warm=cache.load(pin,head,1000,60000);
 ok("warm catalog reconstructs exact approved job and mirror identity rows",S.canonical(warm.catalog)===S.canonical(c)&&warm.status==="HIT");
 let fetches=0,plans=0;const resolve=(p,t)=>{const x=cache.load(p,head,t,60000);if(x.status==="HIT")return x.catalog;fetches++;plans++;return c;};
 reads=0;for(let i=1;i<=20;i++)resolve(pin,i);ok("twenty unchanged iterations skip all tree fetches and plan recomputations",fetches===0&&plans===0&&reads===40);
 ok("head change invalidates cache",cache.load(pin,"f".repeat(40),1,60000).status==="INPUT_CHANGED");
 ok("policy change invalidates cache",cache.load(v6FreshCatalogPin(S,io,identity,"f".repeat(64),head),head,1,60000).status==="INPUT_CHANGED");
 ok("inventory pointer changes invalidate cache",cache.load(v6FreshCatalogPin(S,io,{...identity,inventory:{...ref,sha256:"f".repeat(64)}},policy,head),head,1,60000).status==="INPUT_CHANGED");
 ok("artifact receipt pointer changes invalidate cache",cache.load(v6FreshCatalogPin(S,io,{...identity,artifactPins:{...identity.artifactPins,transfer:{...identity.artifactPins.transfer,ptr:{...ref,id:"new"}}}},policy,head),head,1,60000).status==="INPUT_CHANGED");
 ok("periodic full rebuild deadline and clock rollback",cache.load(pin,head,60000,60000).status==="EXPIRED"&&cache.load(pin,head,59999,60000).status==="HIT");
 const old=warm.previous;let calls=0;ok("lost authority after cache write preserves old pointer",cache.publish(old,pin,head,60000,c,()=>++calls===1).status==="CATALOG_INPUT_CHANGED"&&heads.get("v6_byte_audit_catalog").ref.id===old.ref.id);
 ok("CAS rejects stale pointer",cache.publish(null,pin,head,60000,c,()=>true).status==="CATALOG_INPUT_CHANGED");
 ok("duplicate job refused",fails(()=>cache.publish(old,pin,head,1,{...c,rows:[c.rows[0],c.rows[0]]},()=>true)));
 ok("wrong source hash rejected",fails(()=>cache.publish(old,pin,head,1,{...c,rows:[c.rows[0],{...c.rows[1],job:{...route,key:job.key.slice(0,-1)+"0"}}]},()=>true)));
 ok("missing or malformed report refused",fails(()=>cache.publish(old,pin,head,1,{...c,rows:[{...c.rows[0],report:{driveCount:2,driveIds:["copy"]}},c.rows[1]]},()=>true)));
 ok("oversize row safely bypassed without pointer mutation",cache.publish(old,pin,head,1,{...c,rows:[{...c.rows[0],job:{...job,extra:"x".repeat(768*1024)}},c.rows[1]]},()=>true).status==="BYPASS_CAPACITY"&&heads.get("v6_byte_audit_catalog").ref.id===old.ref.id);
 ok("unsupported route Git tree remains a diagnostic rather than blocking the cache",cache.publish(old,pin,head,1,{...c,rows:[c.rows[0],{...c.rows[1],job:{...route,gitEntry:{path,type:"tree",mode:"040000",sha:"e".repeat(40)}}}]},()=>true).status==="BUILT");
 const m=JSON.parse(objects.get(heads.get("v6_byte_audit_catalog").ref.id));objects.set(m.pages[0].id,"tampered");ok("tampered cache payload fails closed",fails(()=>cache.load(pin,head,1,60000)));
 ok("missing required authoritative identity rejected",fails(()=>v6FreshCatalogPin(S,io,{...identity,artifactPins:{}},policy,head)));
 const sharedPin={scope:"v6_shared_preservation",seal:policy,ptr:ref},sharedIdentity={...identity,artifactPins:{...identity.artifactPins,sharedPreservation:sharedPin}},sp=v6FreshCatalogPin(S,io,sharedIdentity,policy,head);
 ok("shared preservation activation invalidates ordinary catalog identity",sp!==pin);
 ok("shared receipt pointer changes invalidate exact and shard-reuse catalog pins",v6FreshCatalogPin(S,io,{...sharedIdentity,artifactPins:{...sharedIdentity.artifactPins,sharedPreservation:{...sharedPin,ptr:{...ref,id:"shared_new"}}}},policy,head)!==sp&&v6FreshCatalogReusePin(S,io,sharedIdentity,policy,head,Array(16).fill(policy))!==v6FreshCatalogReusePin(S,io,identity,policy,head,Array(16).fill(policy)));
 ok("shared preservation pin cannot impersonate ordinary transfer namespace",fails(()=>v6FreshCatalogPin(S,io,{...sharedIdentity,artifactPins:{...sharedIdentity.artifactPins,sharedPreservation:{...sharedPin,scope:"v6_transfer_journal"}}},policy,head)));

 const shards=Array(16).fill("a".repeat(64)),reuse=v6FreshCatalogReusePin(S,io,identity,policy,head,shards),headerOnly={...identity,inventory:{id:"new_manifest",sha256:"f".repeat(64)}};
 ok("header-only inventory update changes exact coverage pin but not cache reuse identity",v6FreshCatalogPin(S,io,headerOnly,policy,head)!==pin&&v6FreshCatalogReusePin(S,io,headerOnly,policy,head,shards)===reuse);
 const changed=[...shards];changed[7]="b".repeat(64);
 ok("any changed inventory shard changes cache reuse identity",v6FreshCatalogReusePin(S,io,identity,policy,head,changed)!==reuse);
 ok("artifact pointer and policy and Git and epoch independently change reuse identity",v6FreshCatalogReusePin(S,io,{...identity,artifactPins:{...identity.artifactPins,transfer:{...identity.artifactPins.transfer,ptr:{...ref,id:"new"}}}},policy,head,shards)!==reuse&&v6FreshCatalogReusePin(S,io,identity,"f".repeat(64),head,shards)!==reuse&&v6FreshCatalogReusePin(S,io,identity,policy,"f".repeat(40),shards)!==reuse&&v6FreshCatalogReusePin(S,io,{...identity,epoch:"next"},policy,head,shards)!==reuse);
 ok("missing or malformed shard identity rejected",fails(()=>v6FreshCatalogReusePin(S,io,identity,policy,head,[]))&&fails(()=>v6FreshCatalogReusePin(S,io,identity,policy,head,Array(16).fill("bad"))));
 const current=heads.get("v6_byte_audit_catalog");ok("new identity can publish cache without reading invalid old generation",cache.publish(current,reuse,head,1000,c,()=>true).status==="BUILT");
 reads=0;let rebuilt=0;for(let i=0;i<20;i++){const ident={...identity,inventory:{id:"revision"+i,sha256:digest("revision"+i)}};if(cache.load(v6FreshCatalogReusePin(S,io,ident,policy,head,shards),head,1001+i,60000).status!=="HIT")rebuilt++;}
 ok("20 header-only revisions reuse fixed catalog, no new plan or tree needed",rebuilt===0&&reads===40);
 ok("header-only reuse cannot extend expiry or survive shard change",cache.load(reuse,head,61000,60000).status==="EXPIRED"&&cache.load(v6FreshCatalogReusePin(S,io,identity,policy,head,changed),head,2000,60000).status==="INPUT_CHANGED");
 const projection={...plan,projection:"BYTE_CANDIDATE_ONLY",metadataRows:7,counts:{A:2,B:5},kinds:{...plan.kinds,OTHER:5}};
 ok("projection preserves complete denominator despite omitted rows",v6FreshCatalogFromPlan(projection,[job,route]).denominators.metadataRows===7);
 ok("projection mismatched kind or status count rejected",fails(()=>v6FreshCatalogFromPlan({...projection,metadataRows:6},[job,route]))&&fails(()=>v6FreshCatalogFromPlan({...projection,counts:{A:2}},[job,route])));
 ok("projection omitted candidate row and extraneous kind rejected",fails(()=>v6FreshCatalogFromPlan({...projection,rows:[plan.rows[0]]},[job,route]))&&fails(()=>v6FreshCatalogFromPlan({...projection,rows:[...plan.rows,{kind:"OTHER"}]},[job,route])));
 return out;
}


/* novel_sync_v6/delta_catalog.gs */
/* Incremental pure route/format resolution. The complete current claim graph
 * and global collisions are always rebuilt. No cached authority or bytes. */
function v6DeltaRoutePolicyPin(S,io,snapshot,policyPin){
 if(!snapshot?.catalogIdentity||!snapshot.ledger||typeof snapshot.ledger.epoch!=="string"||!/^[a-f0-9]{64}$/.test(policyPin||""))throw Error("V6_DELTA_POLICY");
 return io.digest(S.canonical(["V6_DELTA_ROUTE_V1",policyPin,snapshot.ledger.epoch,snapshot.catalogIdentity.artifactPins,snapshot.binding]));
}
/* Conservative closure over current parent edges. Deleted/missing parents
 * are keys too; a newly present ancestor invalidates its dependent sources.
 * Affected includes every changed ID and every current descendant. */
function v6DeltaAffectedIds(rows,diff,maxIds){
 if(!diff||diff.status!=="DELTA"||!Array.isArray(diff.changedIds)||!Number.isSafeInteger(maxIds)||maxIds<1)return null;
 const affected=new Set(diff.changedIds);
 if(affected.size>maxIds)return null;
 if(!affected.size)return affected;
 const children=new Map();
 for(const [id,r] of Object.entries(rows)){
  if(!r||r.id!==id||!Array.isArray(r.parents))return null;
  for(const parent of r.parents){if(typeof parent!=="string")return null;if(!children.has(parent))children.set(parent,[]);children.get(parent).push(id);}
 }
 const queue=[...affected];
 for(let i=0;i<queue.length;i++)for(const child of children.get(queue[i])||[]){if(affected.has(child))continue;affected.add(child);if(affected.size>maxIds)return null;queue.push(child);}
 return affected;
}
function createV6DeltaRouteMemo(S,io,core,format,routes,prior={},affected=null,cacheCandidates=false){
 core.validate(routes);
 const same=(a,b)=>S.canonical(a)===S.canonical(b),clean=x=>JSON.parse(JSON.stringify(x)),hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),validId=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k),next=Object.create(null),metaMemo=new WeakMap(),folderMaps=new WeakMap(),stats={routeComputed:0,routeReused:0,formatComputed:0,formatReused:0,uncacheable:0,shardReused:0,candidateReused:0,candidateComputed:0};
 // Callers supply immutable rows from a single verified snapshot.
 function metaKey(m){
  if(!m||typeof m!=="object"||!validId(m.id))return null;
  if(!metaMemo.has(m))metaMemo.set(m,io.digest(S.canonical(clean(m))));
  return metaMemo.get(m);
 }
 function lineage(m,folders){
  if(!folders||typeof folders!=="object"||own(folders,m.id)||!Array.isArray(m.parents)||m.parents.length!==1||!validId(m.parents[0]))return null;
  let memo=folderMaps.get(folders);if(!memo){memo=new Map();folderMaps.set(folders,memo);}
  const root=m.parents[0];if(memo.has(root))return memo.get(root);
  const chain=[],seen=new Set([m.id]);let p=root;
  while(true){
   if(!validId(p)||seen.has(p)||seen.size>=128){memo.set(root,null);return null;}
   seen.add(p);
   if(!own(folders,p)){chain.push([p,null]);break;}
   const f=folders[p],k=metaKey(f);
   if(!k||f.id!==p||!Array.isArray(f.parents)||f.parents.length!==1){memo.set(root,null);return null;}
   chain.push([p,k]);p=f.parents[0];
  }
  const value=io.digest(S.canonical(chain));memo.set(root,value);return value;
 }
 function resolve(table,m,folders){
  if(table!==routes){stats.uncacheable++;return core.resolve(table,m,folders);}
  // The shard diff is bound to the exact prior inventory of this memo.
  // It covers all current descendants; never use it for an unknown prior row.
  if(affected instanceof Set&&m&&validId(m.id)&&!affected.has(m.id)&&own(prior,m.id)){
   if(next[m.id])return next[m.id].route;
   const old=prior[m.id];
   if(old&&hex(old.metaKey)&&hex(old.ancestorKey)&&hex(old.key)){
    next[m.id]=clean(old);delete next[m.id].candidates;metaMemo.set(m,old.metaKey);stats.routeReused++;stats.shardReused++;return next[m.id].route;
   }
  }
  const mk=metaKey(m),ak=mk&&lineage(m,folders);
  if(!hex(mk)||!hex(ak)){stats.uncacheable++;return core.resolve(table,m,folders);}
  const key=io.digest(S.canonical([mk,ak])),id=m.id,current=next[id];
  if(current&&current.key===key)return current.route;
  const old=own(prior,id)?prior[id]:null;
  if(old&&old.key===key&&old.metaKey===mk&&old.ancestorKey===ak){
   next[id]=clean(old);delete next[id].candidates;stats.routeReused++;return next[id].route;
  }
  const route=core.resolve(table,m,folders);stats.routeComputed++;
  next[id]={id,key,metaKey:mk,ancestorKey:ak,route:clean(route),format:null};
  return next[id].route;
 }
 const planned=new Set();
 function plan(m,route){
  const row=m&&next[m.id],mk=metaKey(m);
  if(!row||row.metaKey!==mk||!same(row.route,route)){stats.uncacheable++;return format.plan(m,route);}
  if(row.format!==null){
   if(!planned.has(row.id)){stats.formatReused++;planned.add(row.id);}return row.format;
  }
  row.format=clean(format.plan(m,route));stats.formatComputed++;planned.add(row.id);return row.format;
 }
 function rememberCandidate(g,job){
  if(!cacheCandidates)return;
  const row=next[g.sourceId];if(!row)return;
  if(!row.candidates)row.candidates=Object.create(null);
  row.candidates[g.representation]={g:clean(g),job:clean(job)};
 }
 function reuseCandidate(g,r,report,gitEntry,stage){
  if(!cacheCandidates||!(affected instanceof Set)||affected.has(r.id)||!next[r.id])return null;
  const row=next[r.id],old=prior[r.id]?.candidates?.[g.representation],j=old?.job;
  if(!old||!old.g||!j||Object.keys(j).sort().join(",")!=="gitEntry,key,kind,priority,rep,source,stage"||!same(old.g,g))return null;
  const rep=row.format?.representations?.find(x=>x.key===g.representation&&x.path===report.path&&x.mime===report.expectedMime);
  const src={id:r.id,version:r.version,name:r.name,mime:r.mime,parents:r.parents,size:r.originMeta.size??null};
  const priority=report.status==="ROUTE_RECEIPT_METADATA_MATCH"&&report.stageStatus==="STAGE_RECEIPT_METADATA_MATCH"?1:0;
  if(!rep||j.kind!=="ROUTE"||j.key!==JSON.stringify(["ROUTE",r.id,rep.key])||!same(j.rep,rep)||!same(j.source,src)||!same(j.stage,stage)||!same(j.gitEntry,gitEntry)||j.priority!==priority)return null;
  const job=clean(j);rememberCandidate(g,job);stats.candidateReused++;return job;
 }
 function computedCandidate(g,job){if(cacheCandidates){stats.candidateComputed++;rememberCandidate(g,job);}}
 return {core:{...core,resolve},format:{...format,plan},rows:()=>next,stats,reuseCandidate,computedCandidate};
}
function buildV6DeltaRouteStore(S,io,binding){
 const scope="v6_byte_audit_delta_routes",storage="v6_byte_audit",N=16,MAX=768*1024,hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),int=x=>Number.isSafeInteger(x)&&x>=0,ref=x=>x&&id(x.id)&&hex(x.sha256)&&Object.keys(x).sort().join(",")==="id,sha256",same=(a,b)=>S.canonical(a)===S.canonical(b);
 const bucket=k=>{let h=2166136261;for(const c of k)h=Math.imul(h^c.charCodeAt(0),16777619);return (h>>>0)%N;};
 function read(r,limit){if(!ref(r))throw Error("V6_DELTA_REF");const raw=io.get(r.id);if(typeof raw!=="string"||raw.length>limit||io.digest(raw)!==r.sha256)throw Error("V6_DELTA_DIGEST");return JSON.parse(raw);}
 function put(value,limit,old=null){const raw=S.canonical(value);if(raw.length>limit)throw Error("V6_DELTA_LIMIT");const sha256=io.digest(raw);if(old&&old.sha256===sha256)return old;const r={id:io.put(storage,raw),sha256};if(!same(read(r,limit),value))throw Error("V6_DELTA_READBACK");return r;}
 function validateRow(k,r,i){if(!id(k)||bucket(k)!==i||!r||r.id!==k||!hex(r.key)||!hex(r.metaKey)||!hex(r.ancestorKey)||!r.route||typeof r.route.status!=="string"||r.format!==null&&(!r.format||typeof r.format.status!=="string"))throw Error("V6_DELTA_ROW");}
 function load(pin,now,ttl){
  if(!hex(pin)||!int(now)||!int(ttl)||ttl<60000||ttl>86400000)throw Error("V6_DELTA_REQUEST");
  const h=io.head(scope),empty={rows:Object.create(null),shards:Array(N).fill(null),createdAt:now};
  if(!h)return {...empty,status:"MISS",previous:null};
  if(h.schema!==1||h.binding!==binding||!hex(h.pin)||!int(h.createdAt)||!ref(h.ref))throw Error("V6_DELTA_POINTER");
  if(h.pin!==pin)return {...empty,status:"POLICY_CHANGED",previous:h};
  if(now<h.createdAt||now-h.createdAt>=ttl)return {...empty,status:"EXPIRED",previous:h};
  const m=read(h.ref,16384);
  if(m.schema!==1||m.binding!==binding||m.pin!==pin||m.createdAt!==h.createdAt||!int(m.count)||m.count>200000||!Array.isArray(m.shards)||m.shards.length!==N||m.shards.some(x=>x!==null&&!ref(x)))throw Error("V6_DELTA_MANIFEST");
  const rows=Object.create(null);
  for(let i=0;i<N;i++){if(!m.shards[i])continue;const p=read(m.shards[i],MAX);if(p.schema!==1||p.binding!==binding||p.pin!==pin||p.bucket!==i||!p.rows||typeof p.rows!=="object"||Array.isArray(p.rows))throw Error("V6_DELTA_SHARD");for(const [k,r] of Object.entries(p.rows)){validateRow(k,r,i);if(rows[k])throw Error("V6_DELTA_DUPLICATE");rows[k]=r;}}
  if(Object.keys(rows).length!==m.count||m.inventory!==undefined&&m.inventory!==null&&!ref(m.inventory))throw Error("V6_DELTA_COUNT");
  return {status:"REUSE",previous:h,rows,shards:m.shards,createdAt:m.createdAt,inventory:m.inventory===undefined?null:m.inventory};
 }
 function publish(prior,pin,rows,guard,inventory=null){
  if(inventory!==null&&!ref(inventory))throw Error("V6_DELTA_INVENTORY_REF");
  if(!prior||!hex(pin)||!int(prior.createdAt)||!Array.isArray(prior.shards)||prior.shards.length!==N||!rows||Object.keys(rows).length>200000)throw Error("V6_DELTA_PUBLISH");
  const buckets=Array.from({length:N},()=>Object.create(null));
  for(const [k,r] of Object.entries(rows)){const i=bucket(k);validateRow(k,r,i);buckets[i][k]=r;}
  const pages=buckets.map((rows,i)=>Object.keys(rows).length?{schema:1,binding,pin,bucket:i,rows}:null);
  // The optional positive-candidate cache must never crowd out the smaller
  // pure route cache. Prune only oversize buckets, preserving other buckets.
  let candidateOmittedBuckets=0,candidateOmittedRows=0;
  for(const page of pages){
   if(!page||S.canonical(page).length<=MAX)continue;
   let removed=0;
   for(const [id,row] of Object.entries(page.rows))if(row.candidates!==undefined){
    const copy={...row};delete copy.candidates;page.rows[id]=copy;removed++;
   }
   if(removed){candidateOmittedBuckets++;candidateOmittedRows+=removed;}
   if(S.canonical(page).length>MAX)return {status:"BYPASS_CAPACITY",writtenBuckets:0,candidateOmittedBuckets,candidateOmittedRows};
  }
  if(!guard()||!same(io.head(scope),prior.previous))return {status:"INPUT_CHANGED",writtenBuckets:0};
  let changed=0;const shards=pages.map((p,i)=>{const old=prior.shards[i];if(!p){if(old)changed++;return null;}const r=put(p,MAX,old);if(!old||r.id!==old.id)changed++;return r;});
  if(prior.status==="REUSE"&&!changed&&(inventory===null||prior.inventory))return {status:candidateOmittedBuckets?"UNCHANGED_CANDIDATES_PRUNED":"UNCHANGED",writtenBuckets:0,candidateOmittedBuckets,candidateOmittedRows};
  const m={schema:1,binding,pin,createdAt:prior.createdAt,count:Object.keys(rows).length,shards,...(inventory?{inventory}:{})},r=put(m,16384);
  if(!guard()||!same(io.head(scope),prior.previous))return {status:"INPUT_CHANGED",writtenBuckets:changed};
  const h={schema:1,binding,pin,createdAt:prior.createdAt,ref:r};io.setHead(scope,h);if(!same(io.head(scope),h))throw Error("V6_DELTA_POINTER_READBACK");
  return {status:candidateOmittedBuckets?"PUBLISHED_CANDIDATES_PRUNED":"PUBLISHED",writtenBuckets:changed,candidateOmittedBuckets,candidateOmittedRows};
 }
 return {load,publish};
}
function testV6DeltaRouteMemo(S,makeCore,makeFormat){
 const out=[],ok=(n,x)=>{if(!x)throw Error(n);out.push(n)},fails=f=>{try{f();return false}catch(e){return true}},digest=s=>{let h=2166136261;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);},io={digest},core=makeCore(),format=makeFormat(),folder=(id,name,parent)=>({id,name,mime:"application/vnd.google-apps.folder",version:"1",parents:[parent],epoch:"e",originMeta:{ownedByMe:true,shared:false,trashed:false,tags:{}}}),source=(id,name,parent="src",version="1",mime="text/plain")=>({id,name,mime,version,parents:[parent],epoch:"e",originMeta:{ownedByMe:true,shared:false,trashed:false,tags:{}}});
 const rule={key:"r",kind:"folder",sourceId:"src",parentId:"root",sourceName:"Gemini",destination:"小說/Test/01_章節/GEMINI_120章起",layout:"chapter",format:"auto",reviewed:true,projectId:"p",lineId:"l",edition:"parallel",firstChapter:120};
 const table={schema:1,revision:1,rules:[rule,{...rule,key:"plain",sourceId:"plain",sourceName:"設定",destination:"小說/Other/設定",layout:"plain",projectId:"p2",lineId:"l2",descendants:"preserve"}]},binding={rootId:"root",mirrorId:"mirror",anchor:[{id:"mirror",name:"小說"}]},rows={mirror:folder("mirror","小說","root"),src:folder("src","Gemini","root"),plain:folder("plain","設定","root"),sub:folder("sub","子","plain"),a:source("a","121_甲.txt"),b:source("b","122_乙.txt"),c:source("c","原稿","sub","1","application/vnd.google-apps.document")};
 delete table.rules[1].firstChapter;
 const clone=x=>JSON.parse(JSON.stringify(x)),same=(a,b)=>S.canonical(a)===S.canonical(b),ledger=r=>({scope:"user",phase:"LIVE",complete:true,epoch:"e",revision:1,rows:r});
 const run=(r,prior={})=>{const memo=createV6DeltaRouteMemo(S,io,core,format,table,prior),index=buildV6ClaimIndex(memo.core,memo.format,ledger(r),table,binding,null),full=buildV6ClaimIndex(core,format,ledger(r),table,binding,null);for(const k of Object.keys(r)){const a=index.source(k),b=full.source(k);if(!same(a,b))throw Error("delta source differs "+k);for(const rep of a?.plan?.representations||[]){const x={path:rep.path,sourceId:k,sourceVersion:a.meta.version,representation:rep.key,mime:rep.mime};if(!same(index.claim(rep.path,x),full.claim(rep.path,x)))throw Error("delta claim differs "+k);}}if(!same(index.reviews,full.reviews))throw Error("delta reviews differ");return {memo,index};};
 let initial=run(rows);ok("cold claims match independent full build",initial.memo.stats.routeComputed===3&&initial.memo.stats.formatComputed===3);
 let warm=run(clone(rows),initial.memo.rows());ok("unchanged snapshot reuses every pure route and format",warm.memo.stats.routeComputed===0&&warm.memo.stats.routeReused===3&&warm.memo.stats.formatReused===3);
 let changed=clone(rows);changed.a.version="2";let x=run(changed,warm.memo.rows());ok("one changed file recomputes one route and one format",x.memo.stats.routeComputed===1&&x.memo.stats.formatComputed===1&&x.memo.stats.routeReused===2);
 changed=clone(rows);changed.sub.name="重新命名";x=run(changed,warm.memo.rows());ok("ancestor rename invalidates only its descendants",x.memo.stats.routeComputed===1&&x.index.source("c").plan.representations[0].path.includes("重新命名"));
 changed=clone(rows);changed.a.name="122_新名.txt";x=run(changed,warm.memo.rows());const b=x.index.source("b"),rep=b.plan.representations[0],claim={path:rep.path,sourceId:"b",sourceVersion:"1",representation:rep.key,mime:rep.mime};ok("changed chapter can invalidate reused peer claim",x.memo.stats.routeComputed===1&&x.index.claim(rep.path,claim).conflict===true);
 changed=clone(rows);changed.a.parents=["mirror"];x=run(changed,warm.memo.rows());ok("move to mirror never keeps old source claim",x.index.source("a")===null);
 changed=clone(rows);changed.a.originMeta.shared=true;x=run(changed,warm.memo.rows());ok("permission metadata invalidates pure cache entry",x.memo.stats.routeComputed===1);
 changed=clone(rows);changed.a.originMeta.tags={novelV6Writer:"writer"};x=run(changed,warm.memo.rows());ok("managed artifact change not reused as source",x.index.source("a")===null);
 changed=clone(rows);delete changed.a;x=run(changed,warm.memo.rows());ok("deleted source drops cached row",!x.memo.rows().a&&x.index.source("a")===null);
 changed=clone(rows);changed.a.status="UNAVAILABLE_KEEP_HISTORY";x=run(changed,warm.memo.rows());ok("unavailable source has no live cache entry",!x.memo.rows().a);
 changed=clone(rows);changed.sub.parents=["sub"];x=run(changed,warm.memo.rows());ok("cyclic ancestor bypasses cache",x.memo.stats.uncacheable>0&&x.index.source("c")===null);
 changed=clone(rows);changed.a.name="無章號.txt";x=run(changed,warm.memo.rows());ok("unresolved route can block previously valid reused peer",x.index.claim(rep.path,claim)===null);
 const snap={ledger:ledger(rows),binding,catalogIdentity:{artifactPins:{transfer:{ptr:"a"}}}},pin="a".repeat(64);ok("artifact state and policy changes invalidate memo generation",v6DeltaRoutePolicyPin(S,io,snap,pin)!==v6DeltaRoutePolicyPin(S,io,{...snap,catalogIdentity:{artifactPins:{transfer:{ptr:"b"}}}},pin)&&v6DeltaRoutePolicyPin(S,io,snap,pin)!==v6DeltaRoutePolicyPin(S,io,snap,"b".repeat(64)));
 const objects=new Map(),heads=new Map();let seq=0;Object.assign(io,{put:(s,v)=>{if(s!=="v6_byte_audit")throw Error("scope");const k="o"+(++seq);objects.set(k,v);return k;},get:k=>objects.get(k),head:k=>heads.get(k)||null,setHead:(k,v)=>heads.set(k,v)});
 const store=buildV6DeltaRouteStore(S,io,"f".repeat(64)),cold=store.load(pin,1000,60000);ok("cold private memo persisted",store.publish(cold,pin,warm.memo.rows(),()=>true).status==="PUBLISHED");
 let p=store.load(pin,2000,60000);ok("sealed memo round trip",same(p.rows,warm.memo.rows()));
 x=run({...rows,a:{...rows.a,version:"2"}},p.rows);const updated=store.publish(p,pin,x.memo.rows(),()=>true);ok("one file changes one immutable bucket",updated.status==="PUBLISHED"&&updated.writtenBuckets===1);
 p=store.load(pin,3000,60000);ok("unchanged memo avoids all writes",store.publish(p,pin,p.rows,()=>true).status==="UNCHANGED");
 ok("expiry not extended by incremental publication",store.load(pin,61000,60000).status==="EXPIRED"&&store.load("b".repeat(64),3000,60000).status==="POLICY_CHANGED");
 const before=heads.get("v6_byte_audit_delta_routes");let calls=0;ok("revocation preserves prior pointer",store.publish(p,pin,warm.memo.rows(),()=>++calls===1).status==="INPUT_CHANGED"&&same(heads.get("v6_byte_audit_delta_routes"),before));
 const m=JSON.parse(objects.get(before.ref.id)),first=m.shards.find(Boolean);objects.set(first.id,"tampered");ok("tampered dependency bucket rejected",fails(()=>store.load(pin,3000,60000)));
 return out;
}

function testV6ShardInventoryDelta(S){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},fails=f=>{try{f();return false}catch(e){return true}},digest=s=>{let h=2166136261;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);},objects=new Map(),heads=new Map(),reads=[];
 let seq=0;const io={digest,head:k=>heads.get(k)||null,setHead:(k,v)=>heads.set(k,v),put:(scope,raw)=>{const id="o"+(++seq);objects.set(id,raw);return id;},get:k=>{reads.push(k);return objects.get(k);},lock:f=>f()};
 const store=S.build(io,"inventory_user"),row=(id,parent="src",version="1")=>({id,parents:[parent],version,epoch:"e"}),rows={src:row("src","root"),sub:row("sub","src"),a:row("a","sub"),b:row("b","src"),other:row("other","root")};
 const state=(revision,r,epoch="e")=>({schema:1,scope:"inventory_user",revision,epoch,phase:"LIVE",complete:true,rows:r,receipts:{}});
 const same=(a,b)=>S.canonical(a)===S.canonical(b);
 store.transaction(null,()=>state(0,rows));const base=store.load();
 store.transaction(0,()=>state(1,{...rows,a:row("a","sub","2")}));let now=store.load();reads.length=0;
 let d=store.diffRows(base.ptr,now,4,100);
 ok("one changed shard reads only old manifest and changed shard",d.status==="DELTA"&&d.changedBuckets===1&&same(d.changedIds,["a"])&&reads.length===2);
 ok("same manifest requires no prior object read",(()=>{reads.length=0;const x=store.diffRows(now.ptr,now,4,100);return x.status==="DELTA"&&x.changedIds.length===0&&reads.length===0;})());
 store.transaction(1,()=>({...state(2,now.state.rows),changeCursor:"later"}));let header=store.load();reads.length=0;
 d=store.diffRows(now.ptr,header,4,100);ok("header-only cursor advancement reads no previous shards",d.status==="DELTA"&&d.changedBuckets===0&&reads.length===1);
 let next={...header.state.rows,sub:row("sub","other","2"),newdoc:row("newdoc","sub")};delete next.b;
 store.transaction(2,()=>state(3,next));let moved=store.load();
 d=store.diffRows(header.ptr,moved,16,100);ok("addition removal and folder move all identified",d.status==="DELTA"&&same(d.changedIds,["b","newdoc","sub"]));
 let affected=v6DeltaAffectedIds(moved.state.rows,d,100);ok("changed folder transitively reaches unchanged descendants only",affected.has("a")&&affected.has("newdoc")&&affected.has("b")&&!affected.has("other")&&!affected.has("src"));
 ok("closure size cap falls back",v6DeltaAffectedIds(moved.state.rows,d,2)===null);
 ok("changed ID cap falls back",store.diffRows(header.ptr,moved,16,1).status==="FULL_REQUIRED");
 ok("changed bucket cap falls back when exceeded",d.changedBuckets>1&&store.diffRows(header.ptr,moved,1,100).status==="FULL_REQUIRED");
 ok("unavailable older manifest falls back",store.diffRows({id:"missing",sha256:"a".repeat(64)},moved,16,100).status==="FULL_REQUIRED");
 ok("stale current pointer rejected",fails(()=>store.diffRows(base.ptr,now,16,100)));
 const bad=moved.manifest.shards.find((r,i)=>r.sha256!==header.manifest.shards[i].sha256);
 const old=header.manifest.shards.find((r,i)=>r.sha256!==moved.manifest.shards[i].sha256),oldRaw=objects.get(old.id);
 objects.set(old.id,"tampered");ok("corrupt older changed shard cannot support reuse",store.diffRows(header.ptr,moved,16,100).status==="FULL_REQUIRED");objects.set(old.id,oldRaw);
 const missing={a:row("a","missing"),b:row("b","a")};
 affected=v6DeltaAffectedIds(missing,{status:"DELTA",changedIds:["missing"]},100);ok("missing or restored parent reaches all dependent descendants",affected.has("a")&&affected.has("b"));
 affected=v6DeltaAffectedIds({a:row("a","b"),b:row("b","a")},{status:"DELTA",changedIds:["a"]},100);ok("cycle closure terminates without dropping members",affected.size===2);
 ok("malformed dependency graph conservatively falls back",v6DeltaAffectedIds({a:{id:"a"}},{status:"DELTA",changedIds:["x"]},100)===null);
 store.transaction(3,()=>state(4,moved.state.rows,"new_epoch"));let newer=store.load();ok("epoch change forces full fallback",store.diffRows(moved.ptr,newer,16,100).status==="FULL_REQUIRED");
 ok("stored old state immutable",same(base.state.rows,rows)&&!!bad);
 reads.length=0;const pinned=store.loadHeader(),pinnedFull=store.loadFromHeader(pinned);
 ok("pinned header full read saves exactly one manifest read and checks all sixteen shards",reads.length===17&&same(pinnedFull.state,newer.state));
 ok("a copied or cross-store header cannot be used as a trusted read token",fails(()=>store.loadFromHeader({...pinned}))&&fails(()=>S.build(io,"inventory_user").loadFromHeader(pinned)));
 const pointerBefore=heads.get("inventory_user");heads.set("inventory_user",{id:"another",sha256:"a".repeat(64)});ok("pinned read refuses changed current pointer",fails(()=>store.loadFromHeader(pinned)));heads.set("inventory_user",pointerBefore);
 const pinShard=newer.manifest.shards[0],pinRaw=objects.get(pinShard.id);objects.set(pinShard.id,"tampered");ok("pinned header still rejects current shard corruption",fails(()=>store.loadFromHeader(pinned)));objects.set(pinShard.id,pinRaw);
 pinned.manifest.shards[0]={id:"invented",sha256:"b".repeat(64)};ok("caller mutation of returned header cannot redirect trusted reads",same(store.loadFromHeader(pinned).state,newer.state));
 const racing={...io,get:id=>{const raw=io.get(id);if(id===pinShard.id)heads.set("inventory_user",{id:"another",sha256:"a".repeat(64)});return raw;}},raceStore=S.build(racing,"inventory_user"),raceHeader=raceStore.loadHeader();
 ok("pointer changed mid-shard read is rejected",fails(()=>raceStore.loadFromHeader(raceHeader)));heads.set("inventory_user",pointerBefore);
 reads.length=0;const ro=NovelV5InventoryRuntime.withStore(S,io,s=>{const l=s.load();return {l,writeRejected:fails(()=>s.transaction(l.state.revision,x=>x))};},true);
 ok("read-only inventory adapter consumes verified header once and rejects mutation",reads.length===17&&ro.l.state.scope==="user"&&ro.writeRejected);
 const routeCache=buildV6DeltaRouteStore(S,io,"a".repeat(64)),pin="b".repeat(64),hash="c".repeat(64),make=(id,extra={})=>({id,key:hash,metaKey:hash,ancestorKey:hash,route:{status:"ROUTED"},format:{status:"PLANNED"},...extra}),large=make("doc",{candidates:{RAW:{g:{},job:{padding:"x".repeat(768*1024)}}}}),small=make("peer",{candidates:{RAW:{g:{},job:{key:"small"}}}});
 let cp=routeCache.load(pin,1000,60000),rr=routeCache.publish(cp,pin,{doc:large,peer:small},()=>true,newer.ptr);
 ok("oversize optional candidate cache prunes only its bucket and still publishes route memo",rr.status==="PUBLISHED_CANDIDATES_PRUNED"&&rr.candidateOmittedBuckets===1&&rr.candidateOmittedRows===1);
 cp=routeCache.load(pin,2000,60000);
 ok("capacity fallback retains pure route and unaffected candidate bucket",!!cp.rows.doc.route&&!cp.rows.doc.candidates&&cp.rows.peer.candidates.RAW.job.key==="small");
 rr=routeCache.publish(cp,pin,{doc:large,peer:small},()=>true,newer.ptr);
 ok("repeated oversize optional candidate prunes without extra writes",rr.status==="UNCHANGED_CANDIDATES_PRUNED"&&rr.writtenBuckets===0);
 const oldPointer=heads.get("v6_byte_audit_delta_routes");
 rr=routeCache.publish(cp,pin,{doc:make("doc",{route:{status:"ROUTED",padding:"x".repeat(768*1024)}})},()=>true,newer.ptr);
 ok("oversize pure route still fails safely without changing cache pointer",rr.status==="BYPASS_CAPACITY"&&same(heads.get("v6_byte_audit_delta_routes"),oldPointer));
 return out;
}


/* novel_sync_v6/delta_git_tree.gs */
/* Content-addressed Git tree delta for the private audit catalog only.
 * Reuse same-path unchanged subtree SHAs; fetch changed directories only.
 * No blob transfer, publication or authority. Root commit is always re-read. */
function v6DeltaTreeEntries(tree,sha,recursive){
 const hash=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x),seen=new Set();
 if(!hash(sha)||!tree||tree.sha!==sha||tree.truncated!==false||!Array.isArray(tree.tree)||tree.tree.length>100000)throw Error("V6_DELTA_TREE_INCOMPLETE");
 const rows=[];
 for(const e of tree.tree){
  if(!e||typeof e.path!=="string"||!e.path||e.path.length>4096||e.path.split("/").some(p=>!p||p==="."||p==="..")||!recursive&&e.path.includes("/")||/[\u0000]/.test(e.path)||seen.has(e.path)||!hash(e.sha)||!(e.type==="tree"&&e.mode==="040000"||e.type==="blob"&&["100644","100755","120000"].includes(e.mode)||e.type==="commit"&&e.mode==="160000")||e.type==="blob"&&(!Number.isSafeInteger(e.size)||e.size<0))throw Error("V6_DELTA_TREE_ENTRY");
  seen.add(e.path);rows.push({path:e.path,type:e.type,mode:e.mode,sha:e.sha,...(e.type==="blob"?{size:e.size}:{})});
 }
 rows.sort((a,b)=>a.path<b.path?-1:a.path>b.path?1:0);
 if(recursive){
  const map=new Map(rows.map(r=>[r.path,r]));
  for(const r of rows){const i=r.path.lastIndexOf("/");if(i>=0&&map.get(r.path.slice(0,i))?.type!=="tree")throw Error("V6_DELTA_TREE_PARENT");}
 }
 return rows;
}
function v6ResolveDeltaGitTree(get,head,prior=null,maxChanged=24){
 const hash=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x);
 if(!hash(head)||!Number.isSafeInteger(maxChanged)||maxChanged<1||maxChanged>64)throw Error("V6_DELTA_TREE_REQUEST");
 const commit=get("/git/commits/"+head),root=commit?.tree?.sha;
 if(commit?.sha!==head||!hash(root))throw Error("V6_DELTA_TREE_COMMIT");
 const old=prior?v6DeltaTreeEntries(prior,prior.sha,true):[],byPath=new Map(old.map(x=>[x.path,x])),children=new Map();
 for(const r of old){const parent=r.path.includes("/")?r.path.slice(0,r.path.lastIndexOf("/")):"";if(!children.has(parent))children.set(parent,[]);children.get(parent).push(r);}
 let reads=0,reused=0,rows=[],status="DELTA";
 function emit(r){if(rows.length>=100000)throw Error("V6_DELTA_TREE_LIMIT");rows.push(r);}
 const limit=()=>{const e=Error("V6_DELTA_TREE_BUDGET");e.deltaTreeFallback=true;throw e;};
 function copy(path,depth){if(depth>128)limit();for(const r of children.get(path)||[]){emit(r);if(r.type==="tree")copy(r.path,depth+1);}}
 function walk(path,sha,depth){
  if(depth>128)limit();
  const oldSha=path?byPath.get(path)?.type==="tree"?byPath.get(path).sha:null:prior?.sha;
  if(oldSha===sha){reused++;copy(path,depth);return;}
  if(++reads>maxChanged)limit();
  const entries=v6DeltaTreeEntries(get("/git/trees/"+sha),sha,false);
  for(const e of entries){const p=path?path+"/"+e.path:e.path,r={...e,path:p};emit(r);if(r.type==="tree")walk(p,r.sha,depth+1);}
 }
 if(prior){
  try{walk("",root,0);rows=v6DeltaTreeEntries({sha:root,truncated:false,tree:rows},root,true);if(root===prior.sha)status="ROOT_REUSED";}
  catch(e){if(!e.deltaTreeFallback)throw e;status="FULL_FALLBACK";rows=v6DeltaTreeEntries(get("/git/trees/"+root+"?recursive=1"),root,true);}
 }else{status="FULL";rows=v6DeltaTreeEntries(get("/git/trees/"+root+"?recursive=1"),root,true);}
 const next=new Map(rows.map(x=>[x.path,x]));let changedPaths=0;
 for(const [p,r] of next){const x=byPath.get(p);if(!x||x.sha!==r.sha||x.type!==r.type||x.mode!==r.mode||x.size!==r.size)changedPaths++;}
 for(const p of byPath.keys())if(!next.has(p))changedPaths++;
 return {tree:{sha:root,truncated:false,tree:rows},status,changedPaths,changedTreeReads:Math.min(reads,maxChanged),reusedSubtrees:reused};
}
function buildV6DeltaGitTreeStore(S,io,binding){
 const scope="v6_byte_audit_delta_git",storage="v6_byte_audit",N=16,MAX=768*1024,hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),sha=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x),id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),int=x=>Number.isSafeInteger(x)&&x>=0,ref=x=>x&&id(x.id)&&hex(x.sha256),same=(x,y)=>S.canonical(x)===S.canonical(y);
 const bucket=k=>{let h=2166136261;for(const c of k)h=Math.imul(h^c.charCodeAt(0),16777619);return(h>>>0)%N;};
 function read(r,max){if(!ref(r))throw Error("V6_DELTA_GIT_REF");const raw=io.get(r.id);if(typeof raw!=="string"||raw.length>max||io.digest(raw)!==r.sha256)throw Error("V6_DELTA_GIT_DIGEST");return JSON.parse(raw);}
 function put(v,max,old=null){const raw=S.canonical(v),digest=io.digest(raw);if(raw.length>max)throw Error("V6_DELTA_GIT_SIZE");if(old?.sha256===digest)return old;const r={id:io.put(storage,raw),sha256:digest};if(!same(read(r,max),v))throw Error("V6_DELTA_GIT_READBACK");return r;}
 function load(pin,now,ttl){
  if(!hex(pin)||!int(now)||!int(ttl)||ttl<60000||ttl>86400000)throw Error("V6_DELTA_GIT_REQUEST");
  const h=io.head(scope),empty={tree:null,shards:Array(N).fill(null),createdAt:now,previous:h};
  if(!h)return {...empty,status:"MISS"};
  if(h.schema!==1||h.binding!==binding||!hex(h.pin)||!sha(h.root)||!int(h.createdAt)||!ref(h.ref))throw Error("V6_DELTA_GIT_POINTER");
  if(h.pin!==pin||now<h.createdAt||now-h.createdAt>=ttl)return {...empty,status:"EXPIRED_OR_POLICY_CHANGED"};
  const m=read(h.ref,16384);
  if(m.schema!==1||m.binding!==binding||m.pin!==pin||m.root!==h.root||m.createdAt!==h.createdAt||!int(m.count)||m.count>100000||!Array.isArray(m.shards)||m.shards.length!==N||m.shards.some(x=>x!==null&&!ref(x)))throw Error("V6_DELTA_GIT_MANIFEST");
  const rows=[];
  for(let i=0;i<N;i++){if(!m.shards[i])continue;const p=read(m.shards[i],MAX);if(p.schema!==1||p.binding!==binding||p.pin!==pin||p.bucket!==i||!Array.isArray(p.rows)||p.rows.some(x=>!x||typeof x.path!=="string"||bucket(x.path)!==i))throw Error("V6_DELTA_GIT_SHARD");for(const x of p.rows)rows.push(x);}
  if(rows.length!==m.count)throw Error("V6_DELTA_GIT_COUNT");
  const tree={sha:m.root,truncated:false,tree:v6DeltaTreeEntries({sha:m.root,truncated:false,tree:rows},m.root,true)};
  return {status:"REUSE",tree,shards:m.shards,createdAt:m.createdAt,previous:h};
 }
 function publish(prior,pin,tree,guard){
  if(!prior||!hex(pin)||!int(prior.createdAt)||!Array.isArray(prior.shards)||prior.shards.length!==N)throw Error("V6_DELTA_GIT_PUBLISH");
  const rows=v6DeltaTreeEntries(tree,tree.sha,true),buckets=Array.from({length:N},()=>[]);
  for(const x of rows)buckets[bucket(x.path)].push(x);
  const pages=buckets.map((rows,i)=>rows.length?{schema:1,binding,pin,bucket:i,rows}:null);
  if(pages.some(p=>p&&S.canonical(p).length>MAX))return {status:"BYPASS_CAPACITY",writtenBuckets:0};
  if(!guard()||!same(io.head(scope),prior.previous))return {status:"INPUT_CHANGED",writtenBuckets:0};
  let changed=0;const shards=pages.map((p,i)=>{const old=prior.shards[i];if(!p){if(old)changed++;return null;}const r=put(p,MAX,old);if(!old||r.id!==old.id)changed++;return r;});
  if(prior.status==="REUSE"&&!changed&&prior.tree.sha===tree.sha)return {status:"UNCHANGED",writtenBuckets:0};
  const m={schema:1,binding,pin,root:tree.sha,createdAt:prior.createdAt,count:rows.length,shards},r=put(m,16384);
  if(!guard()||!same(io.head(scope),prior.previous))return {status:"INPUT_CHANGED",writtenBuckets:changed};
  const h={schema:1,binding,pin,root:tree.sha,createdAt:prior.createdAt,ref:r};io.setHead(scope,h);if(!same(io.head(scope),h))throw Error("V6_DELTA_GIT_POINTER_READBACK");
  return {status:"PUBLISHED",writtenBuckets:changed};
 }
 return {load,publish};
}
function testV6DeltaGitTree(S){
 const out=[],ok=(n,x)=>{if(!x)throw Error(n);out.push(n)},fails=f=>{try{f();return false}catch(e){return true}},h=c=>c.repeat(40),a=h("a"),b=h("b"),c=h("c"),d=h("d"),e=h("e"),f=h("f"),g=h("1"),i=h("2"),j=h("3"),k=h("4"),path="小說",dir=(path,sha)=>({path,type:"tree",mode:"040000",sha}),file=(path,sha)=>({path,type:"blob",mode:"100644",sha,size:4}),T=(sha,tree)=>({sha,truncated:false,tree}),old=T(c,[dir(path,d),dir(path+"/甲",e),file(path+"/甲/a.txt",g),dir(path+"/乙",f),file(path+"/乙/b.txt",i)]),next=T(j,[dir(path,k),dir(path+"/甲",b),file(path+"/甲/a.txt",i),dir(path+"/乙",f),file(path+"/乙/b.txt",i)]);
 const map=new Map([["/git/commits/"+a,{sha:a,tree:{sha:c}}],["/git/commits/"+b,{sha:b,tree:{sha:j}}],["/git/trees/"+c+"?recursive=1",old],["/git/trees/"+j+"?recursive=1",next],["/git/trees/"+j,T(j,[dir(path,k)])],["/git/trees/"+k,T(k,[dir("甲",b),dir("乙",f)])],["/git/trees/"+b,T(b,[file("a.txt",i)])]]);
 const calls=[],get=p=>{calls.push(p);if(!map.has(p))throw Error("unexpected "+p);return map.get(p);},same=(x,y)=>S.canonical(x)===S.canonical(y);
 const cold=v6ResolveDeltaGitTree(get,a);ok("cold full recursive tree",cold.status==="FULL"&&calls.length===2);
 calls.length=0;const warm=v6ResolveDeltaGitTree(get,a,cold.tree);ok("same root uses only commit read",warm.status==="ROOT_REUSED"&&calls.length===1&&same(warm.tree,cold.tree));
 calls.length=0;const delta=v6ResolveDeltaGitTree(get,b,cold.tree);ok("only changed directory chain fetched",delta.status==="DELTA"&&delta.changedTreeReads===3&&delta.reusedSubtrees===1&&!calls.includes("/git/trees/"+f)&&!calls.some(x=>x.includes("recursive")));
 ok("delta result exactly matches full recursive tree",same(delta.tree,{sha:j,truncated:false,tree:v6DeltaTreeEntries(next,j,true)})&&delta.changedPaths===3);
 calls.length=0;const fall=v6ResolveDeltaGitTree(get,b,cold.tree,1);ok("bounded delta falls back to complete recursive tree",fall.status==="FULL_FALLBACK"&&same(fall.tree,delta.tree)&&calls.includes("/git/trees/"+j+"?recursive=1"));
 const original=map.get("/git/trees/"+b);map.set("/git/trees/"+b,{...original,truncated:true});ok("truncated delta never accepted",fails(()=>v6ResolveDeltaGitTree(get,b,cold.tree)));map.set("/git/trees/"+b,original);
 ok("orphaned recursive path rejected",fails(()=>v6DeltaTreeEntries(T(c,[file("missing/a.txt",g)]),c,true)));
 const moved=T(b,[file("new.txt",i)]);map.set("/git/trees/"+b,moved);const mv=v6ResolveDeltaGitTree(get,b,cold.tree);ok("removed and added path tracked without assuming rename",mv.changedPaths===4&&mv.tree.tree.some(x=>x.path.endsWith("new.txt"))&&!mv.tree.tree.some(x=>x.path.endsWith("a.txt")));
 const digest=s=>{let h=2166136261;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);},objects=new Map(),heads=new Map();let seq=0;
 const io={digest,head:s=>heads.get(s)||null,setHead:(s,v)=>heads.set(s,v),put:(s,v)=>{if(s!=="v6_byte_audit")throw Error("scope");const k="o"+(++seq);objects.set(k,v);return k;},get:k=>objects.get(k)},pin="a".repeat(64),store=buildV6DeltaGitTreeStore(S,io,"b".repeat(64));
 let prior=store.load(pin,1000,60000);ok("tree store initial publication",store.publish(prior,pin,cold.tree,()=>true).status==="PUBLISHED");
 prior=store.load(pin,2000,60000);ok("tree store roundtrip",same(prior.tree,cold.tree));
 ok("identical tree no new private objects",store.publish(prior,pin,cold.tree,()=>true).status==="UNCHANGED");
 ok("delta tree publishes changed buckets only",store.publish(prior,pin,delta.tree,()=>true).writtenBuckets<16);
 prior=store.load(pin,3000,60000);ok("full refresh expiry not renewed by delta",store.load(pin,61000,60000).tree===null);
 const before=heads.get("v6_byte_audit_delta_git");let n=0;ok("revocation preserves prior tree pointer",store.publish(prior,pin,cold.tree,()=>++n===1).status==="INPUT_CHANGED"&&same(heads.get("v6_byte_audit_delta_git"),before));
 const m=JSON.parse(objects.get(before.ref.id));objects.set(m.shards.find(Boolean).id,"tampered");ok("tampered cached tree blocked",fails(()=>store.load(pin,3000,60000)));
 return out;
}


/* novel_sync_v6/shared_inventory.gs */
/* V6 independent shared-drive metadata census. No source bytes, routes, grants or public writes. */
function v6SharedDriveId(x){return typeof x==="string"&&/^[A-Za-z0-9_-]{1,140}$/.test(x)&&!Object.prototype.hasOwnProperty.call(Object.prototype,x);}
function v6SharedFileId(x){return typeof x==="string"&&/^[A-Za-z0-9_-]{1,160}$/.test(x)&&!Object.prototype.hasOwnProperty.call(Object.prototype,x);}
function v6SharedToken(x){return typeof x==="string"&&x.length>0&&x.length<=4096;}
function v6SharedCheckpointScope(x){return x==="v6_shared_roster"||x==="v6_shared_visible"||typeof x==="string"&&x.startsWith("v6_shared_drive_")&&v6SharedDriveId(x.slice(16));}
function v6SharedProvider(api,core,b){
 // Require actual envelopes before the historical adapter normalizes omitted arrays.
 const envelope=(r,k)=>{if(!r||r.incompleteSearch===true||r[k]!==undefined&&!Array.isArray(r[k]))throw Error("V6_SHARED_PROVIDER_ENVELOPE");return r;};
 const paged=(r,k)=>{envelope(r,k);if(r.nextPageToken!==undefined&&!v6SharedToken(r.nextPageToken))throw Error("V6_SHARED_PROVIDER_TOKEN");return r;};
 const adapted={
  Drives:{list:o=>{const r=paged(api.Drives.list(o),"drives");for(const d of r.drives||[])if(!d||!v6SharedDriveId(d.id))throw Error("V6_SHARED_DRIVE_ID");return r;}},
  Files:{list:o=>{const r=paged(api.Files.list(o),"files");for(const f of r.files||[])if(!f||f.driveId!==o.driveId||typeof f.trashed!=="boolean")throw Error("V6_SHARED_SCOPE_MISMATCH");return r;}},
  Changes:{getStartPageToken:o=>api.Changes.getStartPageToken(o),list:(t,o)=>{const r=paged(api.Changes.list(t,o),"changes");if(r.newStartPageToken!==undefined&&!v6SharedToken(r.newStartPageToken))throw Error("V6_SHARED_PROVIDER_TOKEN");for(const c of r.changes||[])if(!c||c.changeType!=="drive"&&(!c.removed&&(!c.file||c.file.id!==c.fileId||c.file.driveId!==o.driveId||typeof c.file.trashed!=="boolean")))throw Error("V6_SHARED_CHANGE_SCOPE");return r;}}
 };
 return core.provider(adapted,b);
}
function v6SharedInventoryStep(S,L,D,io,provider,env){
 if(!env||typeof env.current!=="function"||typeof env.epoch!=="function"||!env.current())throw Error("V6_SHARED_METADATA_APPROVAL");
 const scope="v6_shared_roster",same=(a,b)=>S.canonical(a)===S.canonical(b),check=()=>{if(!env.current())throw Error("V6_SHARED_CONTROL_CHANGED");},guarded=fn=>{check();const r=fn();check();return r;};
 return io.lock(()=>{
  check();const local={...io,lock:fn=>fn(),setHead:(k,p)=>{check();io.setHead(k,p);}};
  const roster=S.build(local,scope);
  let load=roster.load(),s=load?.state||{schema:1,scope,revision:-1,round:1,phase:"ROSTER",cursor:null,seen:[],after:null,rows:{},receipts:{}};
  const valid=s.schema===1&&s.scope===scope&&Number.isSafeInteger(s.revision)&&Number.isSafeInteger(s.round)&&s.round>0&&["ROSTER","DISPATCH"].includes(s.phase)&&Array.isArray(s.seen)&&s.seen.length<=256&&s.seen.every(x=>/^[a-f0-9]{64}$/.test(x))&&(s.cursor===null||v6SharedToken(s.cursor))&&(s.after===null||v6SharedDriveId(s.after))&&Object.keys(s.rows).length<=2000&&Object.entries(s.rows).every(([id,r])=>v6SharedDriveId(id)&&r.id===id&&typeof r.visible==="boolean"&&Number.isSafeInteger(r.generation)&&r.generation>0&&Number.isSafeInteger(r.seenRound)&&r.seenRound<=s.round&&["NOT_SCANNED","LIST","REPLAY","CHANGE_REPLAY","LIVE","RESCAN_REQUIRED","ACCESS_REVIEW","PROVIDER_REVIEW","NOT_OBSERVED"].includes(r.status));
  if(!valid)throw Error("V6_SHARED_ROSTER_STATE");
  function commit(n){check();const result=roster.transaction(load?s.revision:null,()=>({...n,revision:s.revision+1}));s=result.state;load={state:s};return s;}
  function summary(status){const a=Object.values(s.rows),active=a.filter(r=>r.visible);return {status,overall:"PARTIAL",authority:"METADATA_ONLY_NO_PUBLICATION",sharedProgress:{round:s.round,rosterComplete:s.phase==="DISPATCH",observed:active.length,historical:a.length-active.length,live:active.filter(r=>r.status==="LIVE").length,review:active.filter(r=>["ACCESS_REVIEW","PROVIDER_REVIEW"].includes(r.status)).length},freshWholeScope:false};}
  function restartRoster(status){commit({...s,round:s.round+1,phase:"ROSTER",cursor:null,seen:[],after:null});return summary(status);}
  const denied=e=>[403,404].includes(Number(e?.httpStatus||e?.statusCode||e?.code))&&!e?.v5Deferred;
  const expired=e=>{const n=Number(e?.httpStatus||e?.statusCode||e?.code);return !e?.v5Deferred&&(n===410||e?.ruleInventoryCursorExpired===true||((n===400||!Number.isFinite(n))&&/(?:page.?token|change.?token).{0,80}(?:invalid|expired)|(?:invalid|expired).{0,80}(?:page.?token|change.?token)/i.test(String(e?.message||""))));};
  if(s.phase==="ROSTER"){
   let p;try{p=guarded(()=>provider.roster(s.cursor));}catch(e){if(s.cursor&&expired(e))return restartRoster("SHARED_ROSTER_RESTARTED");throw e;}
   if(!p||!Array.isArray(p.drives)||p.drives.length>1000||p.next!==null&&!v6SharedToken(p.next)||p.drives.some(d=>!d||!v6SharedDriveId(d.id)||d.scope!=="shared_"+d.id))throw Error("V6_SHARED_ROSTER_PAGE");
   const nextHash=p.next===null?null:io.digest(p.next),ids=p.drives.map(d=>d.id);
   if(new Set(ids).size!==ids.length||ids.some(id=>s.rows[id]?.seenRound===s.round)||nextHash!==null&&(s.seen.includes(nextHash)||s.seen.length>=256))return restartRoster("SHARED_ROSTER_REVIEW_REQUIRED");
   const rows={...s.rows};
   for(const id of ids){const old=rows[id],rejoin=old&&!old.visible;rows[id]={id,visible:true,seenRound:s.round,generation:old?old.generation+(rejoin?1:0):1,status:!old||rejoin?"NOT_SCANNED":old.status};}
   if(Object.keys(rows).length>2000)throw Error("V6_SHARED_ROSTER_CAPACITY");
   if(p.next===null)for(const id of Object.keys(rows))if(rows[id].seenRound!==s.round)rows[id]={...rows[id],visible:false,status:"NOT_OBSERVED"};
   commit({...s,rows,cursor:p.next,seen:nextHash===null?[]:[...s.seen,nextHash],phase:p.next===null?"DISPATCH":"ROSTER",after:null});
   return summary(p.next===null?"SHARED_ROSTER_OBSERVED":"SHARED_ROSTER_PAGE_COMMITTED");
  }
  const ids=Object.keys(s.rows).filter(id=>s.rows[id].visible&&(s.after===null||id>s.after)).sort();
  if(!ids.length)return restartRoster("SHARED_ROUND_RECORDED");
  const id=ids[0],entry=s.rows[id],providerScope="shared_"+id,storageScope="v6_shared_drive_"+id,store=S.build(local,storageScope);
  const old=store.loadHeader(),generation=entry.generation;
  const unwrap=o=>o&&{...o,state:{...o.state,scope:providerScope}};
  const wrap=n=>({...n,scope:storageScope,membership:generation});
  const adapted={
   loadHeader:()=>unwrap(store.loadHeader()),load:()=>unwrap(store.load()),
   transaction:(r,f)=>store.transaction(r,x=>wrap(f(x&&{...x,scope:providerScope}))),
   transactionKeys:(r,keys,f)=>store.transactionKeys(r,keys,x=>wrap(f({...x,scope:providerScope})))
  };
  function record(status,extra={}){commit({...s,after:id,rows:{...s.rows,[id]:{...entry,status,...extra}}});return summary(status==="ACCESS_REVIEW"?"SHARED_SCOPE_ACCESS_REVIEW":status==="PROVIDER_REVIEW"?"SHARED_SCOPE_PROVIDER_REVIEW":"SHARED_SCOPE_PAGE_RECORDED");}
  if(old&&old.state.membership!==generation){
   store.transactionKeys(old.state.revision,[],x=>wrap(L.invalidate(x,x.revision,"shared membership changed; preserve history")));
   return record("RESCAN_REQUIRED");
  }
  // Remember digests of list/change pagination tokens for this finite traversal;
  // provider failure never advances a cursor. A terminal change token may repeat.
  let observed=null,providerError=null;
  function call(fn){try{return guarded(fn);}catch(e){providerError=e;throw e;}}
  const checkedPage=(p,isList)=>{if(!p||!Array.isArray(p.items)||p.items.some(x=>!x||(!x.removed&&x.driveId!==id))||p.next!==null&&!v6SharedToken(p.next)||!isList&&(p.next===null?!v6SharedToken(p.final):p.final!==null))throw Error("V6_SHARED_PAGE_SCOPE");const next=p.next===null?null:io.digest(p.next),seen=old?.state.pageSeen||[];if(next!==null&&(seen.includes(next)||seen.length>=512)){const e=Error("V6_SHARED_PAGE_CYCLE");e.ruleInventoryCursorExpired=true;throw e;}observed={next,rosterChanged:!isList&&p.rosterChanged===true};return p;};
  const p={start:x=>call(()=>provider.start(x)),list:(x,c)=>call(()=>checkedPage(provider.list(x,c),true)),changes:(x,c)=>call(()=>checkedPage(provider.changes(x,c),false))};
  const decorated={...adapted,transaction:(r,f)=>adapted.transaction(r,x=>{const n=f(x);return {...n,pageSeen:observed?.next?[...(x?.pageSeen||[]),observed.next]:[]};}),transactionKeys:(r,keys,f)=>adapted.transactionKeys(r,keys,x=>{const n=f(x);return {...n,pageSeen:observed?.next?[...(x.pageSeen||[]),observed.next]:[]};})};
  try{D.tick(L,decorated,p,providerScope,env.epoch());}
  catch(e){
   if(e===providerError&&denied(e))return record("ACCESS_REVIEW",{generation:generation+1});
   if(e===providerError&&expired(e)&&old){store.transactionKeys(old.state.revision,[],x=>wrap({...L.invalidate(x,x.revision,"shared provider cursor expired"),pageSeen:[]}));return record("RESCAN_REQUIRED");}
   if(e===providerError&&!e.v5Deferred&&/^V6_SHARED_/.test(String(e.message))&&e.message!=="V6_SHARED_CONTROL_CHANGED")return record("PROVIDER_REVIEW");
   throw e;
  }
  const latest=store.loadHeader();if(!latest||latest.state.membership!==generation)throw Error("V6_SHARED_SCOPE_READBACK");
  if(latest.state.rosterRefreshRequired||observed?.rosterChanged){
   // A membership event invalidates the scope baseline. Reconfirm roster before dispatch.
   if(latest.state.phase!=="RESCAN_REQUIRED")store.transactionKeys(latest.state.revision,[],x=>{const n=L.invalidate(x,x.revision,"shared roster event");delete n.rosterRefreshRequired;return {...n,pageSeen:[]};});
   commit({...s,rows:{...s.rows,[id]:{...entry,status:"RESCAN_REQUIRED"}},round:s.round+1,phase:"ROSTER",cursor:null,seen:[],after:null});
   return summary("SHARED_ROSTER_REFRESH_REQUIRED");
  }
  return record(latest.state.phase==="LIVE"&&latest.state.complete!==true?"CHANGE_REPLAY":latest.state.phase);
 });
}
function novelV6SharedInventoryLane_(cfg){
 const props=PropertiesService.getScriptProperties(),raw=props.getProperty("NOVEL_V6_RUNTIME_CONFIG"),invRaw=props.getProperty("NOVEL_RULE_INVENTORY_CONFIG"),same=(a,b)=>NovelV5Store.canonical(a)===NovelV5Store.canonical(b);
 const c=nsRuleInventoryConfig_(),b=c.cfg,current=()=>props.getProperty("NOVEL_V6_RUNTIME_CONFIG")===raw&&props.getProperty("NOVEL_RULE_INVENTORY_CONFIG")===invRaw&&same(JSON.parse(raw||"null"),cfg)&&cfg.sharedMetadataApproved===true&&b.sharedMetadataApproved===true;
 if(!current()||cfg.isolated!==true||cfg.writerId!==ScriptApp.getScriptId()||b.rootId!==cfg.bindings.transfer.rootId||!same(b.v6TransferBinding,cfg.bindings.transfer)||!same(b.v6PlacementBinding,cfg.bindings.placement))throw Error("V6_SHARED_METADATA_APPROVAL");
 const api={Files:{list:o=>novelV5Call_("drive",()=>Drive.Files.list(o))},Changes:{getStartPageToken:o=>novelV5Call_("drive",()=>Drive.Changes.getStartPageToken(o)),list:(t,o)=>novelV5Call_("drive",()=>Drive.Changes.list(t,o))},Drives:{list:o=>novelV5Call_("drive",()=>Drive.Drives.list(o))}};
 return v6SharedInventoryStep(NovelV5Store,NovelV5Ledger,NovelV5Drive,nsRuleInventoryIO_(c),v6SharedProvider(api,c.core,b),{current,epoch:()=>Utilities.getUuid()});
}

/* Private metadata review; never a current source permission check or claim. */
function v6SharedReviewPage(roster,state,id,request){
 if(!v6SharedDriveId(id)||!roster||roster.scope!=="v6_shared_roster"||!roster.rows[id]||!request||!Number.isSafeInteger(request.limit)||request.limit<1||request.limit>200||request.after!==null&&!v6SharedFileId(request.after))throw Error("V6_SHARED_REVIEW_INPUT");
 const entry=roster.rows[id],revision=state?.revision??null;
 if(request.after!==null&&(request.rosterRevision===undefined||request.inventoryRevision===undefined)||request.rosterRevision!==undefined&&request.rosterRevision!==roster.revision||request.inventoryRevision!==undefined&&request.inventoryRevision!==revision)throw Error("V6_SHARED_REVIEW_REVISION_CHANGED");
 if(state&&state.scope!=="v6_shared_drive_"+id)throw Error("V6_SHARED_REVIEW_SCOPE");
 const rows=state?.rows||{},ids=Object.keys(rows).sort(),live=x=>x&&x.epoch===state?.epoch&&!["UNAVAILABLE_KEEP_HISTORY","NOT_OBSERVED_IN_SCOPE_KEEP_HISTORY"].includes(x.status);
 const snapshot=!!(roster.phase==="DISPATCH"&&entry.visible&&entry.status==="LIVE"&&state&&state.membership===entry.generation&&state.phase==="LIVE"&&state.complete===true&&!state.rosterRefreshRequired);
 const counts={},page=[];let remaining=0;
 function describe(x){
  if(!live(x))return {id:x.id,name:x.name||null,status:"UNAVAILABLE_KEEP_HISTORY",ancestry:"HISTORICAL",path:null};
  if(x.driveId!==id)throw Error("V6_SHARED_REVIEW_ROW_SCOPE");
  let p=x.parents||[],names=[],seen=new Set([x.id]),ancestry="ROOT_RESOLVED";
  if(x.id!==id)while(true){
   if(p.length!==1){ancestry=p.length===0?"NO_PARENT_REVIEW":"MULTIPLE_PARENTS_REVIEW";break;}
   if(p[0]===id)break;
   if(seen.has(p[0])||names.length>=256){ancestry="ANCESTRY_REVIEW";break;}
   const a=rows[p[0]];
   if(!live(a)||a.mime!=="application/vnd.google-apps.folder"||a.driveId!==id){ancestry="PARENT_NOT_OBSERVED";break;}
   seen.add(a.id);names.unshift(a.name);p=a.parents||[];
  }
  const tags=x.originMeta?.tags||{},status=x.mime==="application/vnd.google-apps.folder"?"FOLDER_OBSERVED":x.mime==="application/vnd.google-apps.shortcut"?"SHORTCUT_REVIEW":Object.keys(tags).length?"MANAGED_TAG_REVIEW":"SHARED_SOURCE_AI_REVIEW";
  return {id:x.id,name:x.name,mime:x.mime,version:x.version,parents:x.parents,ancestry,path:ancestry==="ROOT_RESOLVED"?[...names,x.name]:null,status,snapshotObserved:snapshot,publicAuthorized:false};
 }
 for(const k of ids){const x=rows[k];if(!x||x.id!==k)throw Error("V6_SHARED_REVIEW_ROW_ID");const d=describe(x);counts[d.status]=(counts[d.status]||0)+1;if(request.after===null||k>request.after){remaining++;if(page.length<request.limit)page.push(d);}}
 return {authority:"PRIVATE_METADATA_ONLY_NO_PUBLICATION",overall:"PARTIAL",rosterRevision:roster.revision,inventoryRevision:revision,scopeObserved:entry.visible,scopeStatus:entry.status,snapshotObserved:snapshot,freshWholeScope:false,counts,total:ids.length,page,nextAfter:remaining>page.length?page[page.length-1].id:null};
}
function novelV6SharedInventoryReview(driveId,request){
 const props=PropertiesService.getScriptProperties(),raw=props.getProperty("NOVEL_V6_RUNTIME_CONFIG"),ir=props.getProperty("NOVEL_RULE_INVENTORY_CONFIG"),cfg=JSON.parse(raw||"null");
 if(!cfg||cfg.sharedMetadataApproved!==true||cfg.isolated!==true||cfg.writerId!==ScriptApp.getScriptId()||!v6SharedDriveId(driveId)||novelV5ActiveBudget_)throw Error("V6_SHARED_REVIEW_APPROVAL");
 const k="NOVEL_V6_RUNTIME_RETRY_SHARED_INVENTORY",budget=NovelV5Budget.create(()=>Date.now(),()=>props.getProperty(k),t=>props.setProperty(k,String(t)),{ms:75000,fetch:0,drive:150,blob:80});
 novelV5ActiveBudget_=budget;
 try{
  const c=nsRuleInventoryConfig_(),b=c.cfg,same=(a,b)=>NovelV5Store.canonical(a)===NovelV5Store.canonical(b),current=()=>props.getProperty("NOVEL_V6_RUNTIME_CONFIG")===raw&&props.getProperty("NOVEL_RULE_INVENTORY_CONFIG")===ir&&b.sharedMetadataApproved===true&&b.rootId===cfg.bindings?.transfer?.rootId&&same(b.v6TransferBinding,cfg.bindings.transfer)&&same(b.v6PlacementBinding,cfg.bindings.placement);
  if(!current())throw Error("V6_SHARED_REVIEW_APPROVAL");
  // Read-only adapter; no seal creation, no mutation of source or checkpoint.
  const base=novelV5PrivateIO_(b.folderId,b.writerId);
  return base.lock(()=>{
   if(!current()||props.getProperty("NOVEL_RULE_INVENTORY_STORAGE_BINDING")!==c.storageSeal)throw Error("V6_SHARED_REVIEW_BINDING");
   const io={...base,head:s=>base.head("RULE_UPGRADE_"+s),lock:fn=>fn(),put:()=>{throw Error("V6_SHARED_READ_ONLY");},setHead:()=>{throw Error("V6_SHARED_READ_ONLY");}};
   const roster=NovelV5Store.build(io,"v6_shared_roster").load()?.state;
   if(!roster?.rows[driveId])throw Error("V6_SHARED_REVIEW_SCOPE");
   const state=NovelV5Store.build(io,"v6_shared_drive_"+driveId).load()?.state||null,result=v6SharedReviewPage(roster,state,driveId,request);
   if(!current())throw Error("V6_SHARED_CONTROL_CHANGED");return result;
  });
 }finally{novelV5ActiveBudget_=null;}
}
function testV6SharedInventory(S,L,D,R){
 const out=[],ok=(n,x)=>{if(!x)throw Error(n);out.push(n)},fails=f=>{try{f();return false}catch(e){return true}},digest=s=>{let a=2166136261,b=5381;for(let i=0;i<s.length;i++){a=Math.imul(a^s.charCodeAt(i),16777619);b=Math.imul(b,33)^s.charCodeAt(i);}return((a>>>0).toString(16).padStart(8,"0")+(b>>>0).toString(16).padStart(8,"0")).repeat(4);};
 const file=(id,drive,parent=drive,mime="text/plain",version="1")=>({id,name:id,mimeType:mime,parents:[parent],driveId:drive,version,trashed:false,ownedByMe:false,shared:true,size:"3",appProperties:{}});
 function fixture(){
  const f={heads:new Map(),objects:new Map(),seq:0,epoch:0,visible:["A","B"],rosterMode:"normal",listMode:"normal",changeMode:"normal",denied:null,current:true,events:[],afterProvider:null};
  f.io={digest,lock:fn=>fn(),head:k=>f.heads.get(k)||null,setHead:(k,v)=>f.heads.set(k,JSON.parse(JSON.stringify(v))),put:(k,v)=>{const id="o"+(++f.seq);f.objects.set(id,v);return id},get:k=>f.objects.get(k)};
  const check=d=>{if(f.denied===d)throw Object.assign(Error("forbidden"),{code:403});};
  const api={Drives:{list:o=>{f.events.push(["roster",o.pageToken||null]);let r;if(f.rosterMode==="pages")r=o.pageToken==="p2"?{drives:[{id:"B"}]}:o.pageToken==="p1"?{nextPageToken:"p2",drives:[]}:{nextPageToken:"p1",drives:[{id:"A"}]};else if(f.rosterMode==="cycle")r={nextPageToken:"p",drives:[]};else if(f.rosterMode==="duplicate")r={drives:[{id:"A"},{id:"A"}]};else r={drives:f.visible.map(id=>({id}))};if(f.afterProvider)f.afterProvider();return r;}},
   Files:{list:o=>{f.events.push(["list",o.driveId,o.pageToken||null,o]);check(o.driveId);let r={files:[file("doc"+o.driveId,o.driveId)]};if(f.listMode==="pages"&&o.driveId==="A")r=o.pageToken?{files:[file("deep","A","folder")]}:{files:[file("folder","A","A","application/vnd.google-apps.folder")],nextPageToken:"l2"};if(f.listMode==="wrong")r={files:[file("wrong","OTHER")]};if(f.listMode==="incomplete")r={incompleteSearch:true,files:[]};if(f.listMode==="cycle")r={nextPageToken:o.pageToken==="x"?"y":"x",files:[]};if(f.listMode==="expired"&&o.pageToken)throw Object.assign(Error("page token expired"),{code:400});if(f.afterProvider)f.afterProvider();return r;}},
   Changes:{getStartPageToken:o=>{f.events.push(["start",o.driveId]);check(o.driveId);return {startPageToken:"c0"}},list:(t,o)=>{f.events.push(["change",o.driveId,t,o]);check(o.driveId);if(f.changeMode==="expired")throw Object.assign(Error("expired"),{code:410});if(f.changeMode==="event")return {changes:[{changeType:"drive",driveId:o.driveId}],newStartPageToken:"c1"};if(f.changeMode==="pages"&&o.driveId==="A"&&t==="c1")return {changes:[{fileId:"docA",file:file("docA","A","A","text/plain","2")}],nextPageToken:"c2"};if(f.changeMode==="pages"&&t==="c2")return {changes:[{fileId:"deep",removed:true}],newStartPageToken:"c3"};return {changes:[],newStartPageToken:"c1"};} }};
  const b={folderId:"control",writerId:"writer",rootId:"root",ownerApproved:true,mode:"RULE_METADATA_ONLY",pageSize:100};
  const p=v6SharedProvider(api,R,b);
  f.step=()=>v6SharedInventoryStep(S,L,D,f.io,p,{current:()=>f.current,epoch:()=>"e"+(++f.epoch)});
  f.roster=()=>S.build(f.io,"v6_shared_roster").load()?.state;
  f.drive=id=>S.build(f.io,"v6_shared_drive_"+id).load()?.state;
  f.until=pred=>{for(let i=0;i<80;i++){if(pred())return;f.step();}throw Error("fixture did not converge")};
  return f;
 }
 let f=fixture();f.rosterMode="pages";ok("first roster page not complete",f.step().sharedProgress.rosterComplete===false&&f.events.length===1);ok("empty nonterminal roster page preserved",f.step().sharedProgress.rosterComplete===false&&f.roster().cursor==="p2");ok("terminal roster contains both drives",f.step().sharedProgress.observed===2&&f.roster().phase==="DISPATCH");f.listMode="pages";f.step();f.step();ok("independent start tokens before listing",f.events.filter(e=>e[0]==="start").map(e=>e[1]).join(",")==="A,B");f.until(()=>f.drive("A")?.complete&&f.drive("B")?.complete);ok("all pages plus replay required",f.drive("A").rows.deep&&f.drive("B").rows.docB&&f.drive("A").scope!==f.drive("B").scope);
 const calls=f.events.filter(e=>e[0]==="list");ok("explicit shared drive corpus and metadata only",calls.every(e=>e[3].corpora==="drive"&&e[3].driveId===e[1]&&e[3].includeItemsFromAllDrives===true&&e[3].supportsAllDrives===true&&e[3].fields.includes("appProperties")));ok("change requests scoped",f.events.filter(e=>e[0]==="change").every(e=>e[3].driveId===e[1]&&e[3].includeRemoved===true));
 f.changeMode="pages";f.until(()=>f.drive("A")?.changeCursor==="c2");ok("nonterminal live changes not reported live complete",f.drive("A").complete===false&&f.roster().rows.A.status==="CHANGE_REPLAY");f.until(()=>f.drive("A")?.changeCursor==="c3");ok("incremental rename/version and removal retained",f.drive("A").rows.docA.version==="2"&&f.drive("A").rows.deep.status==="UNAVAILABLE_KEEP_HISTORY");
 f.changeMode="normal";f.rosterMode="normal";f.visible=["B"];f.until(()=>f.roster().rows.A.visible===false);ok("lost membership retains old private metadata",f.roster().rows.A.status==="NOT_OBSERVED"&&f.drive("A").rows.docA.version==="2");const gen=f.roster().rows.A.generation;f.visible=["A","B"];f.until(()=>f.roster().rows.A.visible===true);ok("reappearing drive requires new generation",f.roster().rows.A.generation===gen+1&&f.roster().rows.A.status==="NOT_SCANNED");f.until(()=>f.drive("A").membership===gen+1);ok("old ledger invalidated not discarded",f.drive("A").phase==="RESCAN_REQUIRED"&&f.drive("A").rows.docA.version==="2");
 f=fixture();f.denied="A";f.step();ok("denied scope explicit review",f.step().status==="SHARED_SCOPE_ACCESS_REVIEW"&&f.roster().rows.A.status==="ACCESS_REVIEW");f.step();ok("denial does not starve other scopes",f.drive("B").phase==="LIST"&&!f.drive("A"));f.denied=null;f.until(()=>f.drive("A")?.complete);ok("access recovery restarts safely",f.drive("A").membership===f.roster().rows.A.generation);
 f=fixture();f.rosterMode="cycle";f.step();ok("roster cursor cycle restarts incomplete",f.step().status==="SHARED_ROSTER_REVIEW_REQUIRED"&&f.roster().phase==="ROSTER");f=fixture();f.rosterMode="duplicate";ok("duplicate roster page rejected",f.step().status==="SHARED_ROSTER_REVIEW_REQUIRED"&&f.roster().phase==="ROSTER");
 f=fixture();f.afterProvider=()=>{f.current=false};ok("control revoked after provider read prevents pointer",fails(f.step)&&!f.roster());
 f=fixture();f.visible=["A"];f.step();f.step();f.listMode="wrong";f.until(()=>f.roster().rows.A.status==="PROVIDER_REVIEW");ok("cross scope file never enters ledger",!f.drive("A").rows.wrong&&f.drive("A").phase==="LIST");f.listMode="incomplete";f.until(()=>f.roster().phase==="DISPATCH"&&f.roster().after===null);const rev=f.drive("A").revision;ok("incomplete search cannot advance",f.step().status==="SHARED_SCOPE_PROVIDER_REVIEW"&&f.drive("A").revision===rev);
 f=fixture();f.visible=["A"];f.listMode="cycle";f.until(()=>f.drive("A")?.phase==="RESCAN_REQUIRED");ok("multi page cycle invalidates ledger",f.drive("A").complete===false);
 f=fixture();f.visible=["A"];f.until(()=>f.drive("A")?.complete);f.changeMode="expired";f.until(()=>f.drive("A")?.phase==="RESCAN_REQUIRED");ok("410 keeps prior inventory and invalidates",f.drive("A").rows.docA&&f.drive("A").complete===false);
 f=fixture();f.visible=["A"];f.until(()=>f.drive("A")?.complete);f.changeMode="event";f.until(()=>f.drive("A")?.phase==="RESCAN_REQUIRED");ok("drive change event forces roster reconfirmation",f.roster().phase==="ROSTER"&&!f.drive("A").rosterRefreshRequired);
 f=fixture();f.visible=[];ok("empty terminal roster only observed metadata",f.step().sharedProgress.observed===0&&f.roster().phase==="DISPATCH");ok("empty roster refreshes rather than permanently complete",f.step().freshWholeScope===false&&f.roster().phase==="ROSTER");
 f=fixture();f.visible=["A"];f.listMode="pages";f.until(()=>f.drive("A")?.complete);let rr=v6SharedReviewPage(f.roster(),f.drive("A"),"A",{after:null,limit:1});ok("bounded private review preserves unknown source and ancestry",rr.page[0].status==="SHARED_SOURCE_AI_REVIEW"&&rr.page[0].path.join("/")==="folder/deep"&&rr.page[0].publicAuthorized===false&&rr.nextAfter==="deep");ok("review page continuation pinned",fails(()=>v6SharedReviewPage(f.roster(),f.drive("A"),"A",{after:"deep",limit:1}))&&v6SharedReviewPage(f.roster(),f.drive("A"),"A",{after:"deep",limit:1,rosterRevision:rr.rosterRevision,inventoryRevision:rr.inventoryRevision}).page[0].status==="FOLDER_OBSERVED");
 ok("scope checkpoint tags restricted",v6SharedCheckpointScope("v6_shared_roster")&&v6SharedCheckpointScope("v6_shared_visible")&&v6SharedCheckpointScope("v6_shared_drive_A")&&!v6SharedCheckpointScope("v6_shared_drive_constructor")&&!v6SharedCheckpointScope("v6_shared_anything"));
 return out;
}


/* novel_sync_v6/shared_visibility.gs */
/* V6 user-visible corpus (including shared-drive items) and private ID reconciliation.
 * This diagnostic never feeds the owner-only claim or write pipeline. */
function v6VisibleMetadataProvider(api,core,b){
 const envelope=(r,k)=>{if(!r||r.incompleteSearch===true||r[k]!==undefined&&!Array.isArray(r[k])||r.nextPageToken!==undefined&&!v6SharedToken(r.nextPageToken))throw Error("V6_VISIBLE_PROVIDER_PAGE");return r;};
 const file=f=>{if(!f||!v6SharedFileId(f.id)||typeof f.name!=="string"||typeof f.mimeType!=="string"||typeof f.trashed!=="boolean"||f.driveId!=null&&!v6SharedDriveId(f.driveId)||f.parents!==undefined&&(!Array.isArray(f.parents)||f.parents.some(x=>!v6SharedFileId(x))))throw Error("V6_VISIBLE_PROVIDER_FILE");};
 let removals=new Map();
 const adapted={
  Files:{list:o=>{if(o.corpora!=="user"||o.driveId)throw Error("V6_VISIBLE_USER_SCOPE");const r=envelope(api.Files.list({...o,includeItemsFromAllDrives:true,supportsAllDrives:true}),"files");for(const f of r.files||[])file(f);return r;}},
  Changes:{getStartPageToken:o=>{if(o.driveId)throw Error("V6_VISIBLE_USER_SCOPE");const r=api.Changes.getStartPageToken({...o,supportsAllDrives:true});if(!r||!v6SharedToken(r.startPageToken))throw Error("V6_VISIBLE_START_TOKEN");return r;},list:(t,o)=>{
   if(o.driveId)throw Error("V6_VISIBLE_USER_SCOPE");
   const r=envelope(api.Changes.list(t,{...o,supportsAllDrives:true,includeItemsFromAllDrives:true,restrictToMyDrive:false,includeRemoved:true,includeCorpusRemovals:true}),"changes");
   if(r.newStartPageToken!==undefined&&!v6SharedToken(r.newStartPageToken))throw Error("V6_VISIBLE_CHANGE_TOKEN");
   removals=new Map();
   for(const c of r.changes||[]){
    if(!c||c.changeType!==undefined&&!["file","drive"].includes(c.changeType))throw Error("V6_VISIBLE_CHANGE_TYPE");
    if(c.changeType==="drive"){if(!v6SharedDriveId(c.driveId))throw Error("V6_VISIBLE_DRIVE_CHANGE");continue;}
    if(!v6SharedFileId(c.fileId)||c.removed!==undefined&&typeof c.removed!=="boolean"||c.file&&c.file.id!==c.fileId)throw Error("V6_VISIBLE_CHANGE_ID");
    if(c.removed===true){removals.set(c.fileId,c.file?"CORPUS_REMOVAL_WITH_FILE_METADATA":"CORPUS_REMOVAL_REASON_UNKNOWN");continue;}
    if(!c.file)throw Error("V6_VISIBLE_CHANGE_UNRESOLVED");file(c.file);
    if(c.file.trashed)removals.set(c.fileId,"TRASHED_OBSERVED");else removals.delete(c.fileId);
   }
   return r;
  }},
  Drives:{list:o=>api.Drives.list(o)}
 };
 // Original core filters only independently bound private persistence artifacts.
 const p=core.provider(adapted,b);
 return {...p,changes:(s,c)=>{const r=p.changes(s,c);return {...r,items:r.items.map(x=>x.removed?{...x,visibilityEvent:removals.get(x.id)||"CORPUS_REMOVAL_REASON_UNKNOWN"}:x)};}};
}
function v6VisibleInventoryStep(S,L,core,io,provider,env){
 const scope="v6_shared_visible",sideKey=scope+"_empty_cursor",same=(a,b)=>S.canonical(a)===S.canonical(b),check=()=>{if(!env.current())throw Error("V6_VISIBLE_CONTROL_CHANGED");};
 check();
 return io.lock(()=>{
  check();
  const local={...io,lock:f=>f(),setHead:(k,v)=>{check();io.setHead(k,v);}};
  const store=S.build(local,scope);
  let header=store.loadHeader(),side=io.head(sideKey),observed=null;
  const seal=v=>io.digest(S.canonical([v.manifest,v.revision,v.cursor])),usable=h=>!!(h&&side&&side.manifest===h.ptr.sha256&&side.revision===h.state.revision&&h.state.phase==="LIVE"&&h.state.complete===true&&v6SharedToken(side.cursor)&&side.checksum===seal(side));
  const unwrap=(s,h)=>s&&{...s,scope:"user",...(usable(h)?{changeCursor:side.cursor}:{})};
  const read=o=>o&&{...o,state:unwrap(o.state,header)};
  const wrap=(n,prev)=>{const next={...n,scope,pageSeen:observed?.next?[...(prev?.pageSeen||[]),observed.next]:[]};if(observed?.events)for(const [id,event] of observed.events){if(next.rows[id]?.status==="UNAVAILABLE_KEEP_HISTORY")next.rows[id]={...next.rows[id],visibilityEvent:event};}if(next.phase==="LIST"&&prev?.phase==="RESCAN_REQUIRED")delete next.rosterRefreshRequired;return next;};
  const accept=r=>{header=store.loadHeader();if(!header||!same(header.ptr,r.pointer))throw Error("V6_VISIBLE_POINTER_READBACK");return read(r);};
  const mutate=(r,keys,f)=>{check();const apply=s=>wrap(f(unwrap(s,header)),s);return accept(keys===null?store.transaction(r,apply):store.transactionKeys(r,keys,apply));};
  const adapted={loadHeader:()=>read(header),load:()=>read(store.load()),transaction:(r,f)=>mutate(r,null,f),transactionKeys:(r,keys,f)=>mutate(r,keys,f),advanceEmpty:(r,previous,next)=>{
   check();if(!header||header.state.revision!==r||header.state.phase!=="LIVE"||!header.state.complete||!same(io.head(scope),header.ptr)||unwrap(header.state,header).changeCursor!==previous||!v6SharedToken(next))throw Error("V6_VISIBLE_CURSOR_CAS");
   const v={manifest:header.ptr.sha256,revision:r,cursor:next};v.checksum=seal(v);local.setHead(sideKey,v);if(!same(io.head(sideKey),v))throw Error("V6_VISIBLE_CURSOR_READBACK");side=v;return {status:"EMPTY_CURSOR_ADVANCED"};
  }};
  const summary=status=>{const s=header?.state;if(!s)throw Error("V6_VISIBLE_HEADER");return {status,overall:"PARTIAL",authority:"PRIVATE_METADATA_ONLY_NO_PUBLICATION",visibleProgress:{revision:s.revision,phase:s.phase==="LIVE"&&!s.complete?"CHANGE_REPLAY":s.phase,snapshotObserved:s.phase==="LIVE"&&s.complete===true&&!s.rosterRefreshRequired,freshWholeScope:false}};};
  // Membership events can change which individually visible files are listed.
  // Re-scan instead of silently assuming a user change cursor contains them all.
  const resetRoster=()=>{const rev=header.state.revision;mutate(rev,[],s=>{const n=L.invalidate(s,rev,"visible corpus membership changed; retain history");delete n.rosterRefreshRequired;return n;});return summary("VISIBLE_MEMBERSHIP_RESCAN_REQUIRED");};
  if(header?.state.rosterRefreshRequired)return resetRoster();
  const guarded=fn=>{check();const r=fn();check();return r;};
  const page=(p,isList)=>{
   if(!p||!Array.isArray(p.items)||p.items.some(x=>!x||!v6SharedFileId(x.id)||!x.removed&&x.driveId!=null&&!v6SharedDriveId(x.driveId))||p.next!==null&&!v6SharedToken(p.next)||!isList&&(p.next===null?!v6SharedToken(p.final):p.final!==null))throw Error("V6_VISIBLE_PAGE");
   const next=p.next===null?null:io.digest(p.next),seen=header?.state.pageSeen||[];
   if(next!==null&&(seen.includes(next)||seen.length>=2048)){const e=Error("V6_VISIBLE_PAGE_CYCLE_OR_LIMIT");e.ruleInventoryCursorExpired=true;throw e;}
   const events=new Map();if(!isList)for(const x of p.items){if(x.removed)events.set(x.id,["CORPUS_REMOVAL_WITH_FILE_METADATA","CORPUS_REMOVAL_REASON_UNKNOWN","TRASHED_OBSERVED"].includes(x.visibilityEvent)?x.visibilityEvent:"CORPUS_REMOVAL_REASON_UNKNOWN");else events.delete(x.id);}
   observed={next,events};return p;
  };
  const p={start:s=>guarded(()=>provider.start(s)),list:(s,c)=>guarded(()=>page(provider.list(s,c),true)),changes:(s,c)=>guarded(()=>page(provider.changes(s,c),false))};
  const r=core.tick(L,adapted,p,"user",env.epoch());
  if(header?.state.rosterRefreshRequired){observed=null;return resetRoster();}
  check();return summary(header.state.phase==="RESCAN_REQUIRED"?"VISIBLE_RESCAN_REQUIRED":r.status==="NO_CHANGE"||r.status==="EMPTY_CURSOR_ADVANCED"?"VISIBLE_CURSOR_OBSERVED":"VISIBLE_PAGE_RECORDED");
 });
}
/* The join is a private, fixed set of independent snapshots. No claim or
 * inference of current access. Exact IDs coalesce, separate versions survive.
 * Each selected scope contributes a verified shard; no whole-library assertion. */
function v6VisibleScopeEvidence(state,scope,roster){
 if(scope==="inventory_user"||scope==="v6_shared_visible"){
  if(state&&state.scope!==scope)throw Error("V6_VISIBLE_JOIN_SCOPE");
  return {eligible:!!state,complete:!!state&&state.phase==="LIVE"&&state.complete===true&&!state.rosterRefreshRequired};
 }
 const id=scope.slice(16),entry=roster?.rows?.[id];
 if(!v6SharedDriveId(id)||scope!=="v6_shared_drive_"+id||!entry||state&&state.scope!==scope)throw Error("V6_VISIBLE_JOIN_MEMBER");
 const eligible=!!(state&&entry.visible&&state.membership===entry.generation);
 return {eligible,complete:eligible&&roster.phase==="DISPATCH"&&entry.status==="LIVE"&&state.phase==="LIVE"&&state.complete===true&&!state.rosterRefreshRequired};
}
function v6VisibleJoinPage(S,roster,scopes,request,pin,rootId){
 if(!request||!Number.isSafeInteger(request.bucket)||request.bucket<0||request.bucket>=16||!Number.isSafeInteger(request.limit)||request.limit<1||request.limit>200||request.after!==null&&!v6SharedFileId(request.after)||request.after!==null&&request.pin!==pin||request.pin!==undefined&&request.pin!==pin||!Array.isArray(scopes)||scopes.length<2||scopes.length>18||new Set(scopes.map(x=>x.scope)).size!==scopes.length||!scopes.some(x=>x.scope==="inventory_user")||!scopes.some(x=>x.scope==="v6_shared_visible"))throw Error("V6_VISIBLE_JOIN_REQUEST");
 const found=new Map(),statuses=[],rosterKnown=!!(roster&&roster.scope==="v6_shared_roster"&&roster.phase==="DISPATCH");
 const history=r=>["UNAVAILABLE_KEEP_HISTORY","NOT_OBSERVED_IN_SCOPE_KEEP_HISTORY"].includes(r.status);
 for(const {scope,state} of scopes){
  const e=v6VisibleScopeEvidence(state,scope,roster);
  statuses.push({scope,revision:state?.revision??null,snapshotObserved:e.complete,eligible:e.eligible});
  for(const [id,row] of Object.entries(state?.rows||{})){
   if(!v6SharedFileId(id)||!row||row.id!==id)throw Error("V6_VISIBLE_JOIN_ROW_ID");
   const member=scope.startsWith("v6_shared_drive_"),observed=e.eligible&&row.epoch===state.epoch&&!history(row);
   if(observed&&member&&row.driveId!==scope.slice(16))throw Error("V6_VISIBLE_JOIN_ROW_SCOPE");
   const x={scope,observed,snapshotObserved:e.complete,status:row.status,epoch:row.epoch??null,version:row.version??null,name:row.name??null,mime:row.mime??null,parents:row.parents||[],driveId:row.driveId||null,shortcut:row.shortcut||null,originMeta:row.originMeta||null,visibilityEvent:row.visibilityEvent||null};
   if(!found.has(id))found.set(id,[]);found.get(id).push(x);
  }
 }
 const known=Object.keys(roster?.rows||{}).sort(),members=scopes.filter(x=>x.scope.startsWith("v6_shared_drive_")).map(x=>x.scope.slice(16)).sort(),allKnown=!!roster&&known.length===members.length&&known.every((k,i)=>k===members[i]);
 const metadataIdentity=x=>S.canonical([x.version,x.name,x.mime,x.parents.slice().sort(),x.driveId,x.shortcut,x.originMeta]);
 const counts=Object.create(null),dispositions=Object.create(null),page=[];let observedIds=0,remaining=0;
 for(const id of [...found.keys()].sort()){
  const observations=found.get(id),live=observations.filter(x=>x.observed),direct=live.find(x=>x.scope==="v6_shared_visible"),baseline=live.find(x=>x.scope==="inventory_user"),member=live.find(x=>x.scope.startsWith("v6_shared_drive_"));
  if(live.length)observedIds++;
  const status=live.length===0?"HISTORY_ONLY":live.length===1?"SINGLE_CORPUS_OBSERVED":new Set(live.map(metadataIdentity)).size===1?"MULTI_CORPUS_SAME_METADATA":"METADATA_CONFLICT_REVIEW";
  const x=direct||member||baseline||observations[0],drive=x.driveId,entry=drive&&roster?.rows?.[drive],visibility=!live.length?"HISTORICAL":direct&&drive?rosterKnown?(entry?.visible?"VISIBLE_IN_MEMBER_ROSTER":"VISIBLE_OUTSIDE_MEMBER_ROSTER"):"VISIBLE_ROSTER_UNCONFIRMED":direct?"VISIBLE_NON_DRIVE_CORPUS":member?"MEMBER_SCOPE_OBSERVED":"USER_BASELINE_OBSERVED";
  const tags=live.some(o=>Object.keys(o.originMeta?.tags||{}).length>0),disposition=!live.length?"HISTORY_KEEP":status==="METADATA_CONFLICT_REVIEW"?"CONFLICT_AI_REVIEW":live.some(o=>o.mime==="application/vnd.google-apps.shortcut")?"SHORTCUT_REVIEW":tags?"MANAGED_TAG_REVIEW":live.every(o=>o.mime==="application/vnd.google-apps.folder")?"FOLDER_OBSERVED":live.some(o=>o.driveId||o.originMeta?.ownedByMe!==true||o.originMeta?.shared!==false||o.originMeta?.trashed!==false)?"SHARED_OR_UNCERTAIN_AI_REVIEW":"OWNER_METADATA_ONLY_REVIEW";
  counts[status]=(counts[status]||0)+1;dispositions[disposition]=(dispositions[disposition]||0)+1;
  if(request.after===null||id>request.after){remaining++;if(page.length<request.limit)page.push({id,status,disposition,visibility,observations,publicAuthorized:false,contentReadAuthorized:false,sourceParentIsRoot:x.parents.length===1&&x.parents[0]===(drive||rootId)});}
 }
 return {status:"VISIBLE_JOIN_PAGE_OBSERVED",authority:"PRIVATE_METADATA_ONLY_NO_PUBLICATION",overall:"PARTIAL",bucket:request.bucket,pin,totalUniqueIds:found.size,observedUniqueIds:observedIds,counts,dispositions,rosterObserved:rosterKnown,allKnownMemberScopesIncluded:allKnown,unselectedMemberScopes:known.length-members.length,allSelectedSnapshotsObserved:statuses.every(x=>x.snapshotObserved),freshWholeScope:false,scopes:statuses,page,nextAfter:remaining>page.length?page[page.length-1].id:null};
}
function v6VisibleJoinRead(S,io,request,rootId,current){
 if(!request||!Number.isSafeInteger(request.bucket)||request.bucket<0||request.bucket>=16||!Number.isSafeInteger(request.limit)||request.limit<1||request.limit>200||request.after!==null&&!v6SharedFileId(request.after))throw Error("V6_VISIBLE_JOIN_INPUT");
 if(!current())throw Error("V6_VISIBLE_CONTROL_CHANGED");
 const rosterScope="v6_shared_roster",rosterStore=S.build(io,rosterScope),r=rosterStore.load(),roster=r?.state||null;
 const all=Object.keys(roster?.rows||{}).sort();
 let ids=request.driveIds===undefined?all:request.driveIds;
 if(!Array.isArray(ids)||new Set(ids).size!==ids.length||ids.some(id=>!v6SharedDriveId(id)||!all.includes(id)))throw Error("V6_VISIBLE_JOIN_DRIVES");
 if(ids.length>16){
  if(request.driveIds!==undefined)throw Error("V6_VISIBLE_JOIN_SCOPE_LIMIT");
  const after=request.scopeAfter??null;if(after!==null&&!v6SharedDriveId(after))throw Error("V6_VISIBLE_JOIN_SCOPE_CURSOR");
  const rosterPin=io.digest(S.canonical(r?.ptr||null));if(after!==null&&request.rosterPin!==rosterPin)throw Error("V6_VISIBLE_JOIN_ROSTER_CHANGED");
  const rest=all.filter(x=>after===null||x>after),page=rest.slice(0,16);
  if(!current()||S.canonical(io.head(rosterScope))!==S.canonical(r?.ptr||null))throw Error("V6_VISIBLE_JOIN_POINTER_CHANGED");
  return {status:"VISIBLE_JOIN_SCOPE_LIMIT_REVIEW",overall:"PARTIAL",authority:"PRIVATE_METADATA_ONLY_NO_PUBLICATION",scopeCount:all.length,driveIds:page,rosterPin,nextScopeAfter:rest.length>page.length?page[page.length-1]:null,freshWholeScope:false};
 }
 ids=ids.slice().sort();
 const names=["inventory_user","v6_shared_visible",...ids.map(id=>"v6_shared_drive_"+id)],same=(a,b)=>S.canonical(a)===S.canonical(b);
 const before=names.map(n=>io.head(n)),side=[io.head("inventory_user_empty_cursor"),io.head("v6_shared_visible_empty_cursor")];
 const snapshotPin=io.digest(S.canonical([rootId,r?.ptr||null,names,before,side])),pin=io.digest(S.canonical([snapshotPin,request.bucket]));
 if(request.snapshotPin!==undefined&&request.snapshotPin!==snapshotPin)throw Error("V6_VISIBLE_JOIN_SNAPSHOT_CHANGED");
 if(request.pin!==undefined&&request.pin!==pin||request.after!==null&&request.pin!==pin)throw Error("V6_VISIBLE_JOIN_PIN_CHANGED");
 const scopes=names.map((scope,i)=>{const x=S.build(io,scope).loadShard(request.bucket);if(!same(x?.ptr||null,before[i]))throw Error("V6_VISIBLE_JOIN_POINTER_CHANGED");return {scope,state:x?.state||null};});
 const result={...v6VisibleJoinPage(S,roster,scopes,request,pin,rootId),snapshotPin};
 if(!current()||!same(io.head(rosterScope),r?.ptr||null)||names.some((n,i)=>!same(io.head(n),before[i]))||!same([io.head("inventory_user_empty_cursor"),io.head("v6_shared_visible_empty_cursor")],side))throw Error("V6_VISIBLE_JOIN_POINTER_CHANGED");
 return result;
}
function v6VisibleConfigContext_(cfg){
 const props=PropertiesService.getScriptProperties(),raw=props.getProperty("NOVEL_V6_RUNTIME_CONFIG"),ir=props.getProperty("NOVEL_RULE_INVENTORY_CONFIG"),same=(a,b)=>NovelV5Store.canonical(a)===NovelV5Store.canonical(b),c=nsRuleInventoryConfig_(),b=c.cfg;
 const current=()=>props.getProperty("NOVEL_V6_RUNTIME_CONFIG")===raw&&props.getProperty("NOVEL_RULE_INVENTORY_CONFIG")===ir&&same(JSON.parse(raw||"null"),cfg)&&cfg.sharedMetadataApproved===true&&cfg.sharedVisibilityApproved===true&&b.sharedMetadataApproved===true&&b.sharedVisibilityApproved===true&&cfg.isolated===true&&cfg.writerId===ScriptApp.getScriptId()&&b.rootId===cfg.bindings?.transfer?.rootId&&same(b.v6TransferBinding,cfg.bindings.transfer)&&same(b.v6PlacementBinding,cfg.bindings.placement);
 if(!current())throw Error("V6_VISIBLE_METADATA_APPROVAL");
 return {c,b,current,props};
}
function novelV6SharedVisibilityLane_(cfg){
 const {c,b,current}=v6VisibleConfigContext_(cfg),api={Files:{list:o=>novelV5Call_("drive",()=>Drive.Files.list(o))},Changes:{getStartPageToken:o=>novelV5Call_("drive",()=>Drive.Changes.getStartPageToken(o)),list:(t,o)=>novelV5Call_("drive",()=>Drive.Changes.list(t,o))},Drives:{list:o=>novelV5Call_("drive",()=>Drive.Drives.list(o))}};
 return v6VisibleInventoryStep(NovelV5Store,NovelV5Ledger,c.core,nsRuleInventoryIO_(c),v6VisibleMetadataProvider(api,c.core,b),{current,epoch:()=>Utilities.getUuid()});
}
function novelV6SharedVisibilityReview(request){
 const props=PropertiesService.getScriptProperties(),cfg=JSON.parse(props.getProperty("NOVEL_V6_RUNTIME_CONFIG")||"null");
 if(!cfg||cfg.sharedMetadataApproved!==true||cfg.sharedVisibilityApproved!==true||cfg.isolated!==true||cfg.writerId!==ScriptApp.getScriptId()||novelV5ActiveBudget_)throw Error("V6_VISIBLE_REVIEW_APPROVAL");
 const k="NOVEL_V6_RUNTIME_RETRY_SHARED_VISIBILITY",budget=NovelV5Budget.create(()=>Date.now(),()=>props.getProperty(k),t=>props.setProperty(k,String(t)),{ms:75000,fetch:0,drive:150,blob:80});
 novelV5ActiveBudget_=budget;
 try{
  const {c,b,current}=v6VisibleConfigContext_(cfg),base=novelV5PrivateIO_(b.folderId,b.writerId);
  return base.lock(()=>{
   if(!current()||props.getProperty("NOVEL_RULE_INVENTORY_STORAGE_BINDING")!==c.storageSeal)throw Error("V6_VISIBLE_REVIEW_BINDING");
   const io={...base,head:s=>base.head("RULE_UPGRADE_"+s),lock:f=>f(),put:()=>{throw Error("V6_VISIBLE_READ_ONLY");},setHead:()=>{throw Error("V6_VISIBLE_READ_ONLY");}};
   return v6VisibleJoinRead(NovelV5Store,io,request,b.rootId,current);
  });
 }finally{novelV5ActiveBudget_=null;}
}

/* Current single-file metadata probe tied to a previously enumerated private page.
 * A removal event is not a proof of global deletion or a publication grant. */
function v6VisibleProbe(row,read,current,S){
 if(!row||!v6SharedFileId(row.id)||!Array.isArray(row.observations)||!row.observations.length||!current())throw Error("V6_VISIBLE_PROBE_INPUT");
 const base={id:row.id,authority:"PRIVATE_METADATA_ONLY_NO_PUBLICATION",overall:"PARTIAL",publicAuthorized:false,contentReadAuthorized:false};
 let f;try{f=read(row.id);}catch(e){
  if(e?.v5Deferred)throw e;
  if(!current())throw Error("V6_VISIBLE_CONTROL_CHANGED");
  if([403,404].includes(Number(e?.httpStatus||e?.statusCode||e?.code)))return {...base,status:"ITEM_ACCESS_UNVERIFIED",currentMetadataObserved:false,removalCause:"UNKNOWN"};
  throw e;
 }
 if(!current())throw Error("V6_VISIBLE_CONTROL_CHANGED");
 if(!f||f.id!==row.id||typeof f.name!=="string"||typeof f.mimeType!=="string"||typeof f.trashed!=="boolean"||!(typeof f.version==="string"&&/^[0-9]+$/.test(f.version)||Number.isSafeInteger(f.version)&&f.version>=0)||f.driveId!=null&&!v6SharedDriveId(f.driveId)||f.parents!==undefined&&(!Array.isArray(f.parents)||f.parents.some(x=>!v6SharedFileId(x))))throw Error("V6_VISIBLE_PROBE_METADATA");
 const metadata={id:f.id,name:f.name,mime:f.mimeType,version:String(f.version),parents:f.parents||[],driveId:f.driveId||null,trashed:f.trashed,ownedByMe:typeof f.ownedByMe==="boolean"?f.ownedByMe:null,shared:typeof f.shared==="boolean"?f.shared:null,shortcut:f.shortcutDetails||null,capabilities:Object.fromEntries(["canDownload","canCopy","canListChildren"].map(k=>[k,typeof f.capabilities?.[k]==="boolean"?f.capabilities[k]:null]))};
 const identity=o=>S.canonical([o.name,o.mime,String(o.version),o.parents.slice().sort(),o.driveId||null,o.shortcut||null]),matches=row.observations.filter(o=>o.observed&&identity(o)===identity(metadata)).map(o=>o.scope);
 return {...base,status:metadata.trashed?"ITEM_TRASHED_OBSERVED":matches.length?"ITEM_METADATA_MATCH_OBSERVED":"ITEM_METADATA_CHANGED_OR_NEWLY_VISIBLE",currentMetadataObserved:true,metadata,matchingObservedScopes:matches,permissionsVerified:false};
}
function novelV6SharedVisibilityProbe(request){
 const props=PropertiesService.getScriptProperties(),cfg=JSON.parse(props.getProperty("NOVEL_V6_RUNTIME_CONFIG")||"null");
 if(!cfg||cfg.sharedMetadataApproved!==true||cfg.sharedVisibilityApproved!==true||cfg.isolated!==true||cfg.writerId!==ScriptApp.getScriptId()||novelV5ActiveBudget_||!request||!v6SharedFileId(request.id)||typeof request.pin!=="string"||!/^[a-f0-9]{64}$/.test(request.pin))throw Error("V6_VISIBLE_PROBE_APPROVAL");
 const k="NOVEL_V6_RUNTIME_RETRY_SHARED_VISIBILITY",budget=NovelV5Budget.create(()=>Date.now(),()=>props.getProperty(k),t=>props.setProperty(k,String(t)),{ms:75000,fetch:0,drive:150,blob:80});
 novelV5ActiveBudget_=budget;
 try{
  const {c,b,current}=v6VisibleConfigContext_(cfg),base=novelV5PrivateIO_(b.folderId,b.writerId);
  return base.lock(()=>{
   if(!current()||props.getProperty("NOVEL_RULE_INVENTORY_STORAGE_BINDING")!==c.storageSeal)throw Error("V6_VISIBLE_REVIEW_BINDING");
   const io={...base,head:s=>base.head("RULE_UPGRADE_"+s),lock:f=>f(),put:()=>{throw Error("V6_VISIBLE_READ_ONLY");},setHead:()=>{throw Error("V6_VISIBLE_READ_ONLY");}};
   const page=v6VisibleJoinRead(NovelV5Store,io,request,b.rootId,current),row=page.page?.find(x=>x.id===request.id);
   if(!row)throw Error("V6_VISIBLE_PROBE_NOT_IN_PINNED_PAGE");
   return v6VisibleProbe(row,id=>novelV5Call_("drive",()=>Drive.Files.get(id,{supportsAllDrives:true,fields:"id,name,mimeType,version,parents,driveId,trashed,ownedByMe,shared,shortcutDetails(targetId,targetMimeType),capabilities(canDownload,canCopy,canListChildren)"})),current,NovelV5Store);
  });
 }finally{novelV5ActiveBudget_=null;}
}

function testV6SharedVisibility(S,L,D,R){
 const out=[],ok=(n,x)=>{if(!x)throw Error(n);out.push(n)},fails=f=>{try{f();return false}catch(e){return true}},digest=s=>{let a=2166136261,b=5381;for(let i=0;i<s.length;i++){a=Math.imul(a^s.charCodeAt(i),16777619);b=Math.imul(b,33)^s.charCodeAt(i);}return((a>>>0).toString(16).padStart(8,"0")+(b>>>0).toString(16).padStart(8,"0")).repeat(4);};
 const file=(id,drive=null,version="1",extra={})=>({id,name:id,mimeType:"text/plain",parents:[drive||"root"],...(drive?{driveId:drive}:{}),version,trashed:false,ownedByMe:!drive,shared:!!drive,size:"3",appProperties:{},...extra});
 function fixture(){
  const f={heads:new Map(),objects:new Map(),seq:0,epoch:0,events:[],current:true,mode:"normal",change:"normal",hook:null};
  f.io={digest,lock:fn=>fn(),head:k=>f.heads.get(k)||null,setHead:(k,v)=>f.heads.set(k,JSON.parse(JSON.stringify(v))),put:(k,v)=>{const id="o"+(++f.seq);f.objects.set(id,v);return id},get:k=>f.objects.get(k)};
  const api={Files:{list:o=>{f.events.push(["list",o]);let r;
   if(f.mode==="incomplete")r={incompleteSearch:true,files:[]};else if(f.mode==="invalid")r={files:[{id:"x",name:"x"}]};else if(f.mode==="cycle")r={files:[],nextPageToken:o.pageToken==="x"?"y":"x"};else if(f.mode==="expired"&&o.pageToken)throw Object.assign(Error("page token expired"),{code:400});
   else r=o.pageToken==="p2"?{files:[file("outside","Z"),file("individual",null,"1",{ownedByMe:false,shared:true})]}:o.pageToken==="p1"?{files:[],nextPageToken:"p2"}:{files:[file("owner"),file("member","A")],nextPageToken:"p1"};
   if(f.hook)f.hook();return r;
  }},Changes:{getStartPageToken:o=>{f.events.push(["start",o]);return {startPageToken:"c0"};},list:(t,o)=>{f.events.push(["changes",t,o]);if(f.change==="expired")throw Object.assign(Error("expired"),{code:410});if(f.change==="unresolved")return {changes:[{fileId:"outside"}],newStartPageToken:"c2"};if(f.change==="member")return {changes:[{changeType:"drive",driveId:"A"}],newStartPageToken:"c2"};
   if(f.change==="update"&&t==="c1")return {changes:[{fileId:"outside",file:file("outside","Z","2")},{fileId:"individual",removed:true}],nextPageToken:"c2"};
   if(f.change==="update"&&t==="c2")return {changes:[{fileId:"member",removed:true,file:{id:"member"}},{fileId:"owner",file:file("owner",null,"2",{trashed:true})}],newStartPageToken:"c3"};
   if(f.change==="restore")return {changes:[{fileId:"individual",file:file("individual",null,"3",{ownedByMe:false,shared:true})}],newStartPageToken:"c4"};
   if(f.change==="emptyAdvance")return {changes:[],newStartPageToken:"c9"};
   return {changes:[],newStartPageToken:"c1"};
  }},Drives:{list:()=>{throw Error("visible census must not need membership roster")}}};
  const b={folderId:"control",writerId:"writer",rootId:"root",ownerApproved:true,mode:"RULE_METADATA_ONLY",pageSize:100,sharedMetadataApproved:true,sharedVisibilityApproved:true};
  const provider=v6VisibleMetadataProvider(api,R,b);
  f.step=()=>v6VisibleInventoryStep(S,L,R,f.io,provider,{current:()=>f.current,epoch:()=>"e"+(++f.epoch)});
  f.state=()=>S.build(f.io,"v6_shared_visible").load()?.state;
  f.until=pred=>{for(let i=0;i<20;i++){if(pred())return;f.step();}throw Error("fixture convergence")};
  f.put=(scope,rows,header={})=>{const store=S.build(f.io,scope),old=store.load();return store.transaction(old?.state.revision??null,()=>({schema:1,scope,revision:old?old.state.revision+1:0,epoch:"e",phase:"LIVE",complete:true,rows,receipts:{},...header}));};
  f.bucket=id=>{const st=S.build(f.io,"v6_shared_visible"),full=st.load();if(!full)return null;for(let i=0;i<16;i++)if(st.loadShard(i).state.rows[id])return i;return null;};
  return f;
 }
 let f=fixture();ok("visibility baseline acquired before enumeration",f.step().visibleProgress.phase==="LIST"&&f.events[0][0]==="start"&&f.events[0][1].supportsAllDrives===true);
 f.step();ok("first user corpus page incomplete",f.state().phase==="LIST"&&!f.state().complete);f.step();ok("empty nonterminal user page preserved",f.state().listCursor==="p2"&&!f.state().complete);f.step();ok("terminal list requires replay",f.state().phase==="REPLAY"&&!f.state().complete);
 f.step();ok("full replay includes nonmember drive file and ordinary direct share",f.state().complete&&f.state().rows.outside.driveId==="Z"&&f.state().rows.individual.originMeta.ownedByMe===false&&f.state().rows.owner);
 ok("user corpus explicitly includes shared drives and no known-folder filter",f.events.filter(e=>e[0]==="list").every(e=>e[1].corpora==="user"&&!e[1].driveId&&e[1].includeItemsFromAllDrives===true&&e[1].supportsAllDrives===true&&e[1].q==="trashed = false"&&e[1].fields.includes("appProperties")));
 ok("user changes include direct shares outside My Drive and corpus removals",f.events.filter(e=>e[0]==="changes").every(e=>e[2].restrictToMyDrive===false&&e[2].includeItemsFromAllDrives&&e[2].includeRemoved&&e[2].includeCorpusRemovals&&!e[2].driveId));
 const before=f.seq,rev=f.state().revision;f.change="emptyAdvance";ok("empty replay advances bound sidecar without self-generated checkpoint",f.step().status==="VISIBLE_CURSOR_OBSERVED"&&f.seq===before&&f.state().revision===rev&&f.io.head("v6_shared_visible_empty_cursor").cursor==="c9");f.step();ok("next invocation reads effective cursor",f.events.at(-1)[1]==="c9"&&f.seq===before);
 f=fixture();f.until(()=>f.state()?.complete);f.change="update";ok("nonterminal live changes never marked complete",f.step().visibleProgress.phase==="CHANGE_REPLAY"&&!f.state().complete);
 ok("version and removal reason persisted",f.state().rows.outside.version==="2"&&f.state().rows.individual.visibilityEvent==="CORPUS_REMOVAL_REASON_UNKNOWN");
 f.step();ok("corpus removal with accessible metadata distinct from trash",f.state().rows.member.visibilityEvent==="CORPUS_REMOVAL_WITH_FILE_METADATA"&&f.state().rows.owner.visibilityEvent==="TRASHED_OBSERVED"&&f.state().complete);
 f.change="restore";f.step();ok("re-observed file gets new metadata without old tombstone",f.state().rows.individual.version==="3"&&f.state().rows.individual.status==="DISCOVERED_UNCLASSIFIED"&&!f.state().rows.individual.visibilityEvent);
 f.change="member";ok("membership event forces independent rescan",f.step().status==="VISIBLE_MEMBERSHIP_RESCAN_REQUIRED"&&f.state().phase==="RESCAN_REQUIRED"&&!f.state().complete&&f.state().rows.individual.version==="3");f.change="normal";f.step();ok("restart new epoch retains prior rows",f.state().phase==="LIST"&&f.state().rows.individual.version==="3"&&!f.state().rosterRefreshRequired);
 f=fixture();f.step();f.mode="incomplete";const h=f.io.head("v6_shared_visible");ok("incomplete search rejected without cursor advance",fails(f.step)&&S.canonical(h)===S.canonical(f.io.head("v6_shared_visible")));f.mode="invalid";ok("invalid live metadata rejected",fails(f.step)&&S.canonical(h)===S.canonical(f.io.head("v6_shared_visible")));
 f.mode="normal";f.hook=()=>{f.current=false};ok("late control revocation prevents commit",fails(f.step)&&S.canonical(h)===S.canonical(f.io.head("v6_shared_visible")));
 f=fixture();f.mode="cycle";f.until(()=>f.state()?.phase==="RESCAN_REQUIRED");ok("multi-page token cycle detected",!f.state().complete);
 f=fixture();f.step();f.step();f.mode="expired";ok("expired list token invalidates and retains history",f.step().visibleProgress.phase==="RESCAN_REQUIRED"&&f.state().rows.owner);
 f=fixture();f.until(()=>f.state()?.complete);f.change="expired";ok("expired change token invalidates without discarding sources",f.step().visibleProgress.phase==="RESCAN_REQUIRED"&&f.state().rows.outside);
 f=fixture();f.until(()=>f.state()?.complete);f.change="unresolved";const old=f.io.head("v6_shared_visible");ok("unresolved live change cannot advance",fails(f.step)&&S.canonical(old)===S.canonical(f.io.head("v6_shared_visible")));
 const row=(id,drive=null,v="1",extra={})=>({id,name:id,mime:"text/plain",version:v,parents:[drive||"root"],driveId:drive,shortcut:null,epoch:"e",status:"DISCOVERED_UNCLASSIFIED",originMeta:{ownedByMe:!drive,shared:!!drive,trashed:false,size:"3",tags:{}},...extra});
 const entry=(id,visible=true,generation=1)=>({id,visible,generation,seenRound:1,status:visible?"LIVE":"NOT_OBSERVED"});
 const roster={scope:"v6_shared_roster",phase:"DISPATCH",rows:{A:entry("A"),B:entry("B",false)}},visible={scope:"v6_shared_visible",phase:"LIVE",complete:true,revision:3,epoch:"e",rows:{same:row("same","A"),conflict:row("conflict","A","3"),outside:row("outside","Z"),individual:row("individual",null,"1",{originMeta:{ownedByMe:false,shared:true,trashed:false,tags:{}}}),tag:row("tag",null,"1",{originMeta:{ownedByMe:true,shared:false,trashed:false,tags:{novelV6Writer:"fake"}}}),gone:row("gone","B","1",{status:"UNAVAILABLE_KEEP_HISTORY",visibilityEvent:"CORPUS_REMOVAL_REASON_UNKNOWN"})}},user={scope:"inventory_user",phase:"LIVE",complete:true,revision:4,epoch:"e",rows:{individual:visible.rows.individual,owner:row("owner")}},member={scope:"v6_shared_drive_A",membership:1,phase:"LIVE",complete:true,revision:5,epoch:"e",rows:{same:row("same","A"),conflict:row("conflict","A","2"),memberOnly:row("memberOnly","A")}},lost={scope:"v6_shared_drive_B",membership:1,phase:"LIVE",complete:true,revision:6,epoch:"e",rows:{gone:row("gone","B")}};
 const scopes=[user,visible,member,lost].map(state=>({scope:state.scope,state})),req={bucket:0,after:null,limit:200},pin="a".repeat(64);
 const joined=v6VisibleJoinPage(S,roster,scopes,req,pin,"root"),by=id=>joined.page.find(x=>x.id===id);
 ok("union uses file ID once, with all origin observations",joined.totalUniqueIds===8&&by("same").observations.length===2&&by("same").status==="MULTI_CORPUS_SAME_METADATA"&&by("individual").observations.length===2);
 ok("version conflict remains two versions, not overwritten",by("conflict").status==="METADATA_CONFLICT_REVIEW"&&by("conflict").observations.map(x=>x.version).join(",")==="3,2");
 ok("nonmember item explicitly visible outside roster",by("outside").visibility==="VISIBLE_OUTSIDE_MEMBER_ROSTER"&&by("outside").disposition==="SHARED_OR_UNCERTAIN_AI_REVIEW");
 ok("member-only observation does not imply direct share",by("memberOnly").visibility==="MEMBER_SCOPE_OBSERVED");
 ok("lost member metadata historical even if old ledger was LIVE",by("gone").status==="HISTORY_ONLY"&&by("gone").observations.some(o=>o.visibilityEvent==="CORPUS_REMOVAL_REASON_UNKNOWN")&&by("gone").observations.every(o=>!o.observed));
 ok("managed tags and owner metadata cannot grant publication or content reads",by("tag").disposition==="MANAGED_TAG_REVIEW"&&joined.page.every(x=>!x.publicAuthorized&&!x.contentReadAuthorized)&&joined.freshWholeScope===false);
 ok("partial roster not called complete membership visibility",v6VisibleJoinPage(S,{...roster,phase:"ROSTER"},scopes,req,pin,"root").page.find(x=>x.id==="outside").visibility==="VISIBLE_ROSTER_UNCONFIRMED");
 ok("scope subset explicitly non-global",v6VisibleJoinPage(S,roster,scopes.slice(0,3),req,pin,"root").unselectedMemberScopes===1&&!v6VisibleJoinPage(S,roster,scopes.slice(0,3),req,pin,"root").allKnownMemberScopesIncluded);
 const p1=v6VisibleJoinPage(S,roster,scopes,{...req,limit:2},pin,"root");ok("pagination bound to fixed pointer pin",p1.page.length===2&&fails(()=>v6VisibleJoinPage(S,roster,scopes,{...req,after:p1.nextAfter},pin,"root"))&&v6VisibleJoinPage(S,roster,scopes,{...req,after:p1.nextAfter,pin},pin,"root").page.length===6);
 const altered={...member,rows:{bad:row("bad","Z")}};ok("corrupt cross-drive member observation rejected",fails(()=>v6VisibleJoinPage(S,roster,[...scopes.slice(0,2),{scope:member.scope,state:altered}],req,pin,"root")));
 f=fixture();f.put("v6_shared_roster",roster.rows,{phase:"DISPATCH",round:1});f.put(user.scope,user.rows);f.put(visible.scope,visible.rows);f.put(member.scope,member.rows,{membership:1});f.put(lost.scope,lost.rows,{membership:1});
 const q={bucket:f.bucket("same"),limit:1,after:null},result=v6VisibleJoinRead(S,f.io,q,"root",()=>true);
 ok("actual sharded union read retains matching ID",result.totalUniqueIds>=1&&result.scopes.length===4&&result.allKnownMemberScopesIncluded);
 f.put(visible.scope,{...visible.rows,same:row("same","A","8")});
 ok("readback pointer change invalidates prior pin",fails(()=>v6VisibleJoinRead(S,f.io,{...q,pin:result.pin},"root",()=>true)));
 ok("private report control revocation rejected",fails(()=>v6VisibleJoinRead(S,f.io,q,"root",()=>false)));
 f=fixture();const big=Object.fromEntries(Array.from({length:17},(_,i)=>["D"+i,entry("D"+i)]));f.put("v6_shared_roster",big,{phase:"DISPATCH",round:1});
 const list=v6VisibleJoinRead(S,f.io,{bucket:0,limit:10,after:null},"root",()=>true);
 ok("too many scopes explicit review and bounded private scope list",list.status==="VISIBLE_JOIN_SCOPE_LIMIT_REVIEW"&&list.driveIds.length===16&&list.scopeCount===17&&list.nextScopeAfter);
 const tail=v6VisibleJoinRead(S,f.io,{bucket:0,limit:10,after:null,scopeAfter:list.nextScopeAfter,rosterPin:list.rosterPin},"root",()=>true);
 ok("scope list continuation fixed roster",tail.driveIds.length===1&&tail.nextScopeAfter===null);
 ok("explicit subset never claims complete union",v6VisibleJoinRead(S,f.io,{bucket:0,limit:10,after:null,driveIds:list.driveIds},"root",()=>true).unselectedMemberScopes===1);
 // Cross-bucket pages must be aggregatable only under the same exact metadata snapshot.
 f=fixture();f.put("v6_shared_roster",roster.rows,{phase:"DISPATCH",round:1});f.put(user.scope,user.rows);f.put(visible.scope,visible.rows);f.put(member.scope,member.rows,{membership:1});f.put(lost.scope,lost.rows,{membership:1});
 let total=0,seen=new Set(),fixed=null;
 for(let i=0;i<16;i++){const x=v6VisibleJoinRead(S,f.io,{bucket:i,limit:200,after:null,...(fixed?{snapshotPin:fixed}:{})},"root",()=>true);fixed=x.snapshotPin;total+=x.totalUniqueIds;for(const r of x.page){if(seen.has(r.id))throw Error("duplicate across buckets");seen.add(r.id);}}
 ok("all sixteen buckets same snapshot deduplicate exact file IDs",total===8&&seen.size===8&&typeof fixed==="string");
 f.put(user.scope,{...user.rows,added:row("added")});
 ok("cross-bucket snapshot pin rejects later ledger changes",fails(()=>v6VisibleJoinRead(S,f.io,{bucket:15,limit:200,after:null,snapshotPin:fixed},"root",()=>true)));
 const ctl={folderId:"control",writerId:"writer",rootId:"root",ownerApproved:true,mode:"RULE_METADATA_ONLY",pageSize:100,sharedMetadataApproved:true,sharedVisibilityApproved:true};
 const own=file("self",null,"1",{name:"NOVEL_V5_PRIVATE_CHECKPOINT",mimeType:"application/json",parents:["control"],ownedByMe:true,shared:false,appProperties:{novelV5Writer:"writer",novelV5Scope:"v6_shared_visible"}});
 const other={...own,id:"foreign",appProperties:{...own.appProperties,novelV5Writer:"other"}},shared={...own,id:"shared",shared:true},spoof={...own,id:"spoof",parents:["elsewhere"]};
 const checkpointApi={Files:{list:()=>({files:[own,other,shared,spoof]})},Changes:{getStartPageToken:()=>({startPageToken:"c"}),list:()=>({changes:[{fileId:"self",file:own},{fileId:"foreign",file:other}],newStartPageToken:"d"})},Drives:{list:()=>({drives:[]})}};
 const cp=v6VisibleMetadataProvider(checkpointApi,R,ctl);
 ok("own sealed visibility checkpoint excluded; foreign shared and spoof tags retained",cp.list("user",null).items.map(x=>x.id).join(",")==="foreign,shared,spoof"&&cp.changes("user","c").items.map(x=>x.id).join(",")==="foreign");
 ok("visibility opt-out cannot silently filter unapproved checkpoint scope",v6VisibleMetadataProvider(checkpointApi,R,{...ctl,sharedMetadataApproved:false}).list("user",null).items.some(x=>x.id==="self"));
 const probeRow=by("outside"),liveFile=file("outside","Z");
 const probe=v6VisibleProbe(probeRow,()=>({...liveFile,capabilities:{canDownload:false}}),()=>true,S);
 ok("pinned item probe matches current metadata without granting download or publication",probe.status==="ITEM_METADATA_MATCH_OBSERVED"&&probe.metadata.capabilities.canDownload===false&&probe.metadata.capabilities.canCopy===null&&!probe.contentReadAuthorized&&!probe.publicAuthorized&&!probe.permissionsVerified);
 ok("item move or version change explicitly reviewable",v6VisibleProbe(probeRow,()=>file("outside","Y","9"),()=>true,S).status==="ITEM_METADATA_CHANGED_OR_NEWLY_VISIBLE");
 ok("403 and 404 never asserted global deletion", [403,404].every(code=>{const r=v6VisibleProbe(probeRow,()=>{throw Object.assign(Error("denied"),{code});},()=>true,S);return r.status==="ITEM_ACCESS_UNVERIFIED"&&r.removalCause==="UNKNOWN"&&!r.currentMetadataObserved;}));
 ok("provider deferral preserved",fails(()=>v6VisibleProbe(probeRow,()=>{throw Object.assign(Error("quota"),{code:403,v5Deferred:true});},()=>true,S)));
 ok("wrong returned file and unsafe version rejected",fails(()=>v6VisibleProbe(probeRow,()=>file("other","Z"),()=>true,S))&&fails(()=>v6VisibleProbe(probeRow,()=>({...liveFile,version:9007199254740992}),()=>true,S)));
 ok("trash observation explicit",v6VisibleProbe(probeRow,()=>({...liveFile,trashed:true}),()=>true,S).status==="ITEM_TRASHED_OBSERVED");
 let valid=true;ok("late control change during item probe rejected",fails(()=>v6VisibleProbe(probeRow,()=>{valid=false;return liveFile;},()=>valid,S)));
 return out;
}


/* novel_sync_v6/shared_preservation.gs */
/* Exact-version, explicitly approved shared-source private preservation.
 * Reuses existing private storage, writer lock and preallocated blob IDs.
 * Never supplies a public claim, a canonical placement or a native-original proof. */
function v6SharedPreservationPlan(m){
 const doc="application/vnd.google-apps.document",sheet="application/vnd.google-apps.spreadsheet",slide="application/vnd.google-apps.presentation",draw="application/vnd.google-apps.drawing",office="application/vnd.openxmlformats-officedocument.",pdf="application/pdf";
 const hold=reason=>({status:"SHARED_FORMAT_REVIEW",reason,representations:[],nativeOriginalRequired:false,authority:"SHARED_PRIVATE_PRESERVATION_ONLY"});
 if(!m||typeof m.mime!=="string"||typeof m.name!=="string")return hold("SOURCE_METADATA");
 const rep=(key,mime,ext)=>({key,mime,ext,method:"EXPORT"}),copy=mime=>({key:"NATIVE_COPY",mime,ext:"native",method:"COPY"});
 const maps={
  [doc]:[rep("NATIVE_TEXT","text/plain","txt"),rep("NATIVE_DOCX",office+"wordprocessingml.document","docx"),rep("NATIVE_PDF",pdf,"pdf"),copy(doc)],
  [sheet]:[rep("NATIVE_XLSX",office+"spreadsheetml.sheet","xlsx"),rep("NATIVE_PDF",pdf,"pdf"),copy(sheet)],
  [slide]:[rep("NATIVE_PPTX",office+"presentationml.presentation","pptx"),rep("NATIVE_PDF",pdf,"pdf"),copy(slide)],
  [draw]:[rep("NATIVE_PDF",pdf,"pdf"),rep("NATIVE_SVG","image/svg+xml","svg")]
 };
 if(Object.prototype.hasOwnProperty.call(maps,m.mime))return {status:"PLANNED",representations:maps[m.mime],nativeOriginalRequired:true,authority:"SHARED_PRIVATE_PRESERVATION_ONLY"};
 if(m.mime.startsWith("application/vnd.google-apps.")||!/^[a-zA-Z0-9!#$&^_.+*-]+\/[a-zA-Z0-9!#$&^_.+*-]+$/.test(m.mime))return hold("NATIVE_OR_MIME_UNSUPPORTED");
 const ext=(m.name.match(/\.([a-z0-9]{1,12})$/i)||[])[1]?.toLowerCase()||"bin";
 return {status:"PLANNED",representations:[{key:"RAW",mime:m.mime,ext,method:"DOWNLOAD"}],nativeOriginalRequired:false,authority:"SHARED_PRIVATE_PRESERVATION_ONLY"};
}
function v6SharedPreservationIdentity(m){
 const id=v6SharedFileId,ver=x=>typeof x==="string"&&/^[0-9]{1,40}$/.test(x);
 if(!m||!id(m.id)||!ver(m.version)||typeof m.name!=="string"||!m.name||m.name.length>1024||typeof m.mime!=="string"||!m.mime||m.mime.length>256||!Array.isArray(m.parents)||m.parents.length>1||m.parents.some(x=>!id(x))||m.driveId!=null&&!v6SharedDriveId(m.driveId))throw Error("V6_SHARED_PRESERVATION_IDENTITY");
 return {id:m.id,version:m.version,name:m.name,mime:m.mime,parents:m.parents.slice(),driveId:m.driveId||null};
}
function v6SharedPreservationApprovalIdentity(j){
 return v6SharedPreservationIdentity({id:j.sourceId,version:j.sourceVersion,name:j.sourceName,mime:j.sourceMime,parents:j.sourceParents,driveId:j.sourceDriveId});
}
function v6SharedOwnerNativeOptIn(cfg,inv,j){return j.sourceScope!=="OWNER_ONLY"||cfg.ownerNativePreservationApproved===true&&inv.ownerNativePreservationApproved===true;}
function v6SharedPreservationScope(m,scope){
 if(scope==="OWNER_ONLY")return !m.driveId&&m.parents.length===1&&["application/vnd.google-apps.spreadsheet","application/vnd.google-apps.presentation","application/vnd.google-apps.drawing"].includes(m.mime);
 return scope==="v6_shared_visible"||!!m.driveId&&scope==="v6_shared_drive_"+m.driveId;
}
function v6SharedPreservationJobs(S,t){
 const hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),keys=["sourceId","sourceVersion","sourceName","sourceMime","sourceParents","sourceDriveId","sourceScope","representation","privateApproved","publicPlacementRequested"];
 if(!t||t.schema!==1||t.ownerApproved!==true||t.authority!=="SHARED_PRIVATE_PRESERVATION_ONLY"||!Number.isSafeInteger(t.revision)||t.revision<1||!hex(t.digest)||!Array.isArray(t.jobs)||t.jobs.length>512||Object.keys(t).some(k=>!["schema","ownerApproved","authority","revision","digest","jobs"].includes(k)))throw Error("V6_SHARED_PRESERVATION_CONTROL");
 const seen=new Set(),identities=new Map(),bundleModes=new Map();
 return t.jobs.map(j=>{
  const evidence=v6SharedEvidenceKind(j?.representation),bundle=j?.representation==="DOCS_EVIDENCE_BUNDLE",child=evidence&&["DOCS_IMAGE","DOCS_REVISION_DOCX"].includes(j.representation);
  if(!j||Object.keys(j).length!==keys.length+(child?1:bundle?2:0)||keys.some(k=>!Object.prototype.hasOwnProperty.call(j,k))||child&&!Object.prototype.hasOwnProperty.call(j,"item")||bundle&&(typeof j.captureImages!=="boolean"||typeof j.captureRevisionExports!=="boolean")||j.privateApproved!==true||j.publicPlacementRequested!==false||j.sourceDriveId!==null&&!v6SharedDriveId(j.sourceDriveId))throw Error("V6_SHARED_PRESERVATION_APPROVAL");
  const m=v6SharedPreservationApprovalIdentity(j),scope=j.sourceScope;
  if(!v6SharedPreservationScope(m,scope))throw Error("V6_SHARED_PRESERVATION_SCOPE");
  const r=v6SharedPreservationPlan(m).representations.find(r=>r.key===j.representation);
  if(evidence||bundle?(scope==="OWNER_ONLY"||m.mime!=="application/vnd.google-apps.document"||evidence&&!v6SharedEvidenceItem(j.representation,j.item)):!r||scope==="OWNER_ONLY"&&r.method==="DOWNLOAD")throw Error("V6_SHARED_PRESERVATION_REPRESENTATION");
  const source=S.canonical([m.id,m.version]),key=S.canonical([m.id,m.version,j.representation,j.item||""]),identity=S.canonical(m);
  if(seen.has(key)||identities.has(source)&&identities.get(source)!==identity)throw Error("V6_SHARED_PRESERVATION_DUPLICATE_OR_CONFLICT");
  if(evidence||bundle){const mode=bundle?"BUNDLE":"EXACT";if(bundleModes.has(source)&&bundleModes.get(source)!==mode)throw Error("V6_SHARED_EVIDENCE_BUNDLE_CONFLICT");bundleModes.set(source,mode);}
  seen.add(key);identities.set(source,identity);return {...j,sourceParents:j.sourceParents.slice()};
 });
}
function v6SharedPreservationSelect(S,jobs,table,old,digest){
 const hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
 const map=new Map();for(const j of jobs){const k=digest(S.canonical(v6SharedEvidenceKind(j.representation)?[j.sourceId,j.sourceVersion,j.representation,j.item||""]:[j.sourceId,j.sourceVersion,j.representation]));if(!hex(k)||map.has(k))throw Error("V6_SHARED_PRESERVATION_CURSOR");map.set(k,j);}
 if(!map.size)return null;
 const keys=[...map.keys()].sort(),last=old&&old.digest===table.digest&&old.revision===table.revision&&hex(old.lastKey)?old.lastKey:null,next=keys.find(x=>last===null||x>last),k=next||keys[0],prev=last!==null&&Number.isSafeInteger(old.cycle)&&old.cycle>=0?old.cycle:0,cycle=last===null?0:next?prev:prev>=Number.MAX_SAFE_INTEGER-1?0:prev+1;
 return {job:map.get(k),cursor:{digest:table.digest,revision:table.revision,lastKey:k,cycle}};
}
function v6SharedPreservationObservation(S,j,snapshot,meta,ownerOnly=false){
 const exact=v6SharedPreservationApprovalIdentity(j),same=(a,b)=>S.canonical(a)===S.canonical(b);
 if(!snapshot||snapshot.scope!==j.sourceScope||snapshot.complete!==true||!snapshot.row||snapshot.row.epoch!==snapshot.epoch||["UNAVAILABLE_KEEP_HISTORY","NOT_OBSERVED_IN_SCOPE_KEEP_HISTORY"].includes(snapshot.row.status))return null;
 const m=meta&&{...meta,parents:meta.parents||[]};
 if(!m||m.trashed!==false||m.canDownload!==true||!v6SharedPreservationScope(exact,j.sourceScope))return null;
 if(j.sourceScope==="OWNER_ONLY"){if(m.ownedByMe!==true||m.shared!==false||m.driveId||ownerOnly!==true)return null;}else if(!(m.driveId||m.ownedByMe===false||m.shared===true))return null;
 if(!same(exact,v6SharedPreservationIdentity(snapshot.row))||!same(exact,v6SharedPreservationIdentity(m)))return null;
 // Actual provider capabilities, not a permission inferred from the census.
 const size=m.size===undefined||m.size===null?null:String(m.size);
 if(size!==null&&(!/^[0-9]{1,40}$/.test(size)||typeof m.size==="number"&&!Number.isSafeInteger(m.size)))return null;
 return {identity:exact,size,modifiedTime:m.modifiedTime||null,ownedByMe:typeof m.ownedByMe==="boolean"?m.ownedByMe:null,shared:typeof m.shared==="boolean"?m.shared:null,canDownload:true};
}
function v6SharedPreservationStep(S,io,b,j){
 const hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),same=(a,b)=>S.canonical(a)===S.canonical(b),out=(status,extra={})=>({status,overall:"PARTIAL",authority:"SHARED_PRIVATE_PRESERVATION_ONLY",publicAuthorized:false,canonSelected:false,nativeOriginalVerified:false,nativeBundleComplete:false,...extra});
 if(!b||b.approved!==true||b.scope!=="PRIVATE_ISOLATED"||![b.writerId,b.rootId,b.folderId,b.journalFolderId].every(v6SharedFileId)||new Set([b.rootId,b.folderId,b.journalFolderId]).size!==3||!Number.isSafeInteger(b.maxBytes)||b.maxBytes<1||b.maxBytes>20*1024*1024||!j||j.privateApproved!==true||j.publicPlacementRequested!==false)throw Error("V6_SHARED_PRESERVATION_BINDING");
 const identity=v6SharedPreservationApprovalIdentity(j);
 if(j.sourceDriveId!==null&&!v6SharedDriveId(j.sourceDriveId)||!v6SharedPreservationScope(identity,j.sourceScope))throw Error("V6_SHARED_PRESERVATION_SCOPE");
 if([b.rootId,b.folderId,b.journalFolderId].includes(j.sourceId))throw Error("V6_SHARED_PRESERVATION_SOURCE_COLLISION");
 const p=v6SharedPreservationPlan(identity),r=p.representations.find(x=>x.key===j.representation);
 if(!r||j.sourceScope==="OWNER_ONLY"&&r.method==="DOWNLOAD")return out("SHARED_FORMAT_REVIEW");
 if(r.method==="COPY")return out("SHARED_NATIVE_COPY_REQUIRES_NATIVE_STEP");
 const key=io.digestText(S.canonical(["V6_SHARED_PRIVATE",b.writerId,b.rootId,b.folderId,j.sourceId,j.sourceVersion,r.key])),path="PRIVATE_SHARED/"+j.sourceId+"/"+j.sourceVersion+"/"+r.key+"."+r.ext,name="V6_SHARED_RAW_"+key+"."+r.ext,max=r.method==="EXPORT"?Math.min(b.maxBytes,8*1024*1024):b.maxBytes;
 if(!hex(key))throw Error("V6_SHARED_PRESERVATION_KEY");
 const expected={key,sourceId:j.sourceId,sourceVersion:j.sourceVersion,sourceIdentity:identity,representation:r.key,mime:r.mime,path,name,authority:"SHARED_PRIVATE_PRESERVATION_ONLY"};
 const accessFailure=e=>!e?.v5Deferred&&[403,404].includes(Number(e?.httpStatus||e?.statusCode||e?.code));
 function observe(){
  if(!io.current()||!io.checkBinding(b)||!io.authorize(j))return null;
  const snap=io.snapshot(j);
  let meta;try{meta=io.meta(j.sourceId);}catch(e){if(accessFailure(e))return null;throw e;}
  if(io.managed(meta)||!io.current())return null;
  return v6SharedPreservationObservation(S,j,snap,meta,j.sourceScope==="OWNER_ONLY"?io.ownerOnly(j.sourceId):false);
 }
 function assertBinding(){if(!io.current()||!io.checkBinding(b))throw Error("V6_SHARED_PRESERVATION_CONTROL_CHANGED");}
 function validRecord(x){
  return x&&["WRITE_INTENT","PRIVATE_VERIFIED"].includes(x.status)&&Object.keys(expected).every(k=>same(x[k],expected[k]))&&v6SharedFileId(x.objectId)&&![b.rootId,b.folderId,b.journalFolderId,j.sourceId].includes(x.objectId)&&hex(x.sha256)&&Number.isSafeInteger(x.bytes)&&x.bytes>=0&&x.bytes<=max&&typeof x.sourceScope==="string"&&v6SharedPreservationScope(identity,x.sourceScope)&&(x.sourceScope==="OWNER_ONLY")===(j.sourceScope==="OWNER_ONLY")&&
   (x.status==="WRITE_INTENT"||typeof x.destinationVersion==="string"&&/^[0-9]{1,40}$/.test(x.destinationVersion));
 }
 function verifiedTarget(x){
  assertBinding();const object=io.readPrivate(x.objectId,b);
  if(object===null)return null;
  const m=object?.meta;
  if(!m||m.id!==x.objectId||m.name!==x.name||m.mime!==x.mime||typeof m.version!=="string"||!/^[0-9]{1,40}$/.test(m.version)||m.trashed!==false||m.ownedByMe!==true||m.shared!==false||m.driveId||!same(m.parents,[b.folderId])||m.appProperties?.novelV6Writer!==b.writerId||m.appProperties?.novelV6Intent!==key||!io.ownerOnly(m.id)||!object.bytes||object.bytes.length!==x.bytes||io.digestBytes(object.bytes)!==x.sha256||x.status==="PRIVATE_VERIFIED"&&x.destinationVersion!==m.version)throw Error("V6_SHARED_PRESERVATION_READBACK_MISMATCH");
  return {meta:m,bytes:object.bytes};
 }
 function finish(record,object,initial,recovered){
  assertBinding();
  const next={...record,status:"PRIVATE_VERIFIED",destinationVersion:object.meta.version};
  io.putJournal(key,next);
  if(!same(io.getJournal(key),next))throw Error("V6_SHARED_PRESERVATION_RECEIPT_READBACK");
  const final=observe(),currentSourceVerified=!!final&&same(initial,final);
  return out(!currentSourceVerified?"SHARED_PRIVATE_HISTORICAL_VERIFIED_REVIEW":r.method==="DOWNLOAD"?"SHARED_RAW_PRIVATE_VERIFIED":"SHARED_EXPORT_PRIVATE_VERIFIED",{key,sourceId:j.sourceId,sourceVersion:j.sourceVersion,sourceScope:record.sourceScope,representation:r.key,mime:r.mime,objectId:next.objectId,destinationVersion:next.destinationVersion,sha256:next.sha256,bytes:next.bytes,privateLocationVerified:true,privateReadbackVerified:true,currentSourceVerified,recovered,nativeOriginalRequired:p.nativeOriginalRequired,sourceRetained:true,exportOnly:r.method==="EXPORT"});
 }
 return io.lock(()=>{
  const initial=observe();if(!initial)return out("SHARED_SOURCE_APPROVAL_OR_ACCESS_REVIEW");
  let prior=io.getJournal(key);
  if(prior){
   if(!validRecord(prior))throw Error("V6_SHARED_PRESERVATION_INTENT_MISMATCH");
   const object=verifiedTarget(prior);
   if(object)return finish(prior,object,initial,true);
   if(prior.status==="PRIVATE_VERIFIED")throw Error("V6_SHARED_PRESERVATION_VERIFIED_OBJECT_MISSING");
  }
  if(r.method==="DOWNLOAD"&&(initial.size===null||!Number.isSafeInteger(Number(initial.size))||Number(initial.size)>max))return out("SHARED_RAW_SIZE_REVIEW");
  io.reserve("SOURCE_READ");
  let bytes;try{bytes=io.readSource(initial.identity,r,max);}catch(e){if(accessFailure(e))return out("SHARED_SOURCE_ACCESS_REVIEW");throw e;}
  if(!bytes||!Number.isSafeInteger(bytes.length)||bytes.length<0||bytes.length>max||r.method==="EXPORT"&&r.mime!=="text/plain"&&bytes.length===0)return out("SHARED_REPRESENTATION_SIZE_REVIEW");
  if(r.method==="DOWNLOAD"&&bytes.length!==Number(initial.size))return out("SHARED_RAW_SIZE_MISMATCH_REVIEW");
  const after=observe();if(!after||!same(initial,after))return out("SHARED_SOURCE_CHANGED_DURING_READ");
  const sha256=io.digestBytes(bytes);if(!hex(sha256))throw Error("V6_SHARED_PRESERVATION_HASH");
  if(prior&&(prior.sha256!==sha256||prior.bytes!==bytes.length))return out("SHARED_INTENT_BYTES_CHANGED_REVIEW");
  if(!prior){
   const objectId=io.allocateId(b);
   if(!v6SharedFileId(objectId)||[b.rootId,b.folderId,b.journalFolderId,j.sourceId].includes(objectId))throw Error("V6_SHARED_PRESERVATION_RESERVED_ID");
   prior={...expected,status:"WRITE_INTENT",sourceScope:j.sourceScope,objectId,sha256,bytes:bytes.length};
   io.putJournal(key,prior);
   if(!same(io.getJournal(key),prior))throw Error("V6_SHARED_PRESERVATION_INTENT_READBACK");
  }
  const fresh=observe();if(!fresh||!same(initial,fresh))return out("SHARED_WRITE_RECHECK_REQUIRED");
  assertBinding();io.reserve("WRITE_AND_READBACK");
  // A lost response leaves the same preallocated blob ID in WRITE_INTENT.
  io.createPrivate(prior,bytes,b);
  const object=verifiedTarget(prior);
  if(!object)return out("SHARED_PRIVATE_READBACK_PENDING");
  return finish(prior,object,initial,false);
 });
}
function v6SharedPreservationSnapshot(S,io,j){
 const scope=j.sourceScope==="OWNER_ONLY"?"v6_shared_visible":j.sourceScope,store=S.build(io,scope),h=store.loadKeys([j.sourceId]);
 if(!h)return null;
 const state=h.state,drive=scope.startsWith("v6_shared_drive_")?scope.slice(16):null;
 let roster=null,rosterPtr=null;
 if(drive){const r=S.build(io,"v6_shared_roster").loadKeys([drive]);if(!r)return null;roster=r.state;rosterPtr=r.ptr;}
 const evidence=v6VisibleScopeEvidence(state,scope,roster),same=(a,b)=>S.canonical(a)===S.canonical(b);
 if(!same(io.head(scope),h.ptr)||drive&&!same(io.head("v6_shared_roster"),rosterPtr))throw Error("V6_SHARED_PRESERVATION_SNAPSHOT_CHANGED");
 return {scope:j.sourceScope,complete:evidence.complete,epoch:state.epoch,row:state.rows[j.sourceId]||null};
}
function v6SharedPreservationRequest(m,r,max){
 const planned=v6SharedPreservationPlan(m).representations.find(x=>x.key===r.key&&x.mime===r.mime&&x.method===r.method&&x.ext===r.ext);
 if(!v6SharedFileId(m.id)||!planned||planned.method==="COPY"||!Number.isSafeInteger(max)||max<1||max>20*1024*1024)throw Error("V6_SHARED_PRESERVATION_DOWNLOAD_MAPPING");
 const root="https://www.googleapis.com/drive/v3/files/"+encodeURIComponent(m.id);
 if(planned.method==="EXPORT"){if(max>8*1024*1024)throw Error("V6_SHARED_PRESERVATION_EXPORT_LIMIT");return root+"/export?mimeType="+encodeURIComponent(planned.mime);}
 return root+"?alt=media&supportsAllDrives=true";
}
function novelV6SharedPreservationLane_(cfg,budget){
 const S=NovelV5Store,{c,b:inv,current:visibleCurrent,props}=v6VisibleConfigContext_(cfg),b=cfg.bindings.transfer,k="NOVEL_V6_SHARED_PRESERVATION_CONTROL_BINDING",raw=props.getProperty(k),fixed=JSON.parse(raw||"null"),cursorKey="NOVEL_V6_SHARED_PRESERVATION_CURSOR";
 const same=(x,y)=>S.canonical(x)===S.canonical(y),current=()=>visibleCurrent()&&cfg.sharedPreservationApproved===true&&inv.sharedPreservationApproved===true&&props.getProperty(k)===raw&&props.getProperty("NOVEL_RULE_INVENTORY_STORAGE_BINDING")===c.storageSeal;
 if(!current()||!fixed||fixed.writerId!==b.writerId||fixed.ownerApproved!==true||!v6SharedFileId(fixed.fileId)||!v6SharedFileId(fixed.folderId)||![b.rootId,b.folderId,b.journalFolderId,inv.folderId,cfg.bindings.placement.mirrorId,cfg.bindings.placement.journalFolderId].every(v6SharedFileId)||[b.rootId,b.folderId,b.journalFolderId,inv.folderId,cfg.bindings.placement.mirrorId,cfg.bindings.placement.journalFolderId].includes(fixed.fileId)||[b.rootId,b.folderId,b.journalFolderId,inv.folderId,cfg.bindings.placement.mirrorId,cfg.bindings.placement.journalFolderId].includes(fixed.folderId))throw Error("V6_SHARED_PRESERVATION_CONFIG");
 const ownerOnly=id=>{const p=novelV5Call_("drive",()=>Drive.Permissions.list(id,{fields:"nextPageToken,permissions(type,role)",supportsAllDrives:true}));return !!(p&&!p.nextPageToken&&p.permissions?.length===1&&p.permissions[0].type==="user"&&p.permissions[0].role==="owner");};
 const storage=novelV5PrivateIO_(b.journalFolderId,b.writerId),journal=buildV6TransferJournal(S,storage,{...b,allowInitialize:true},"v6_shared_preservation");
 let held=false;
 return journal.lock(()=>{
  held=true;try{
   if(!current())throw Error("V6_SHARED_PRESERVATION_CONFIG_CHANGED");
   const table=novelV6FixedControl_(k,budget,()=>held),jobs=v6SharedPreservationJobs(S,table),old=JSON.parse(props.getProperty(cursorKey)||"null"),base=novelV6GasPrivateIO_({read:()=>null},journal,budget),selection=v6SharedPreservationSelect(S,jobs,table,old,base.digestText);
   if(!selection)return {status:"SHARED_PRESERVATION_NO_APPROVED_JOBS",overall:"PARTIAL"};
   if(!base.checkBinding(b))throw Error("V6_SHARED_PRESERVATION_TARGET_BINDING");
   const q=novelV5Call_("drive",()=>Drive.Files.get(inv.folderId,{fields:"id,mimeType,ownedByMe,shared,trashed,driveId",supportsAllDrives:true}));
   if(!q||q.id!==inv.folderId||q.mimeType!=="application/vnd.google-apps.folder"||q.ownedByMe!==true||q.shared!==false||q.trashed!==false||q.driveId||!ownerOnly(inv.folderId))throw Error("V6_SHARED_PRESERVATION_INVENTORY_BINDING");
   const ai=novelV5PrivateIO_(inv.folderId,b.writerId),inventory={...ai,head:s=>ai.head("RULE_UPGRADE_"+s),lock:f=>f(),put:()=>{throw Error("V6_SHARED_PRESERVATION_READ_ONLY");},setHead:()=>{throw Error("V6_SHARED_PRESERVATION_READ_ONLY");}};
   const artifacts=nsV6InventoryArtifactView_(inv,true).artifactView,exclusions=new Set([...v6RuntimeExcludedIds(cfg.bindings,inv,props),fixed.fileId,fixed.folderId,b.rootId]);
   const job=selection.job;
   const managed=m=>!m||exclusions.has(m.id)||(m.parents||[]).some(id=>exclusions.has(id))||!!createRuleCore().managedArtifact({...m,originMeta:{tags:m.appProperties||{}}},artifacts);
   const authorize=j=>{if(!current()||!v6SharedOwnerNativeOptIn(cfg,inv,j))return false;const next=novelV6FixedControl_(k,budget,()=>held);return !!next&&next.digest===table.digest&&next.revision===table.revision&&v6SharedPreservationJobs(S,next).some(x=>same(x,j));};
   const io={...base,lock:f=>f(),current,authorize,managed,snapshot:j=>v6SharedPreservationSnapshot(S,inventory,j),ownerOnly,
    readPrivate:(id,b)=>{const m=base.meta(id,true);if(!m)return null;if(m.id!==id||m.ownedByMe!==true||m.shared!==false||m.trashed!==false||m.driveId||!same(m.parents,[b.folderId])||!ownerOnly(id))throw Error("V6_SHARED_PRESERVATION_PRIVATE_READ_GUARD");return base.readPrivate(id,b);},
    readSource:(m,r,max)=>{const url=v6SharedPreservationRequest(m,r,max),res=budget.call("fetch",()=>UrlFetchApp.fetch(url,{method:"get",headers:{Authorization:"Bearer "+ScriptApp.getOAuthToken()},muteHttpExceptions:true,followRedirects:false})),code=res.getResponseCode();budget.http(code,res.getAllHeaders());if(code!==200){const e=Error("V6_SHARED_SOURCE_HTTP_"+code);e.httpStatus=code;throw e;}return res.getContent();}
   };
   if(!current())throw Error("V6_SHARED_PRESERVATION_CONFIG_CHANGED");
   // Fair rotation even if a single job remains in an uncertain write state.
   const cursor=JSON.stringify(selection.cursor);props.setProperty(cursorKey,cursor);if(props.getProperty(cursorKey)!==cursor)throw Error("V6_SHARED_PRESERVATION_CURSOR_READBACK");
   let r;
   if(job.representation==="NATIVE_COPY"){
    const native=buildV6NativeCopyCandidateJournal(S,{...storage,lock:f=>f()},{...b,allowInitialize:true}),transport=novelV6NativeCopyCandidateTransport_(budget);
    r=v6NativeCopyCandidateStep(S,{...io,...transport,lock:native.lock,get:native.get,put:native.put,reserve:()=>budget.reserve({fetch:55,drive:3,blob:15},8000)},b,job);
   }else if(job.representation==="DOCS_EVIDENCE_BUNDLE"){
    if(!authorize(job))return {status:"SHARED_EVIDENCE_BUNDLE_APPROVAL_REVIEW",overall:"PARTIAL"};
    const pick=v6SharedEvidenceBundleSelect(S,io,b,job,selection.cursor.cycle),child=pick.job;
    r=v6SharedNativeEvidenceStep(S,{...io,...novelV6SharedEvidenceTransport_(budget),authorize:q=>same(q,child)&&authorize(job)},b,child);
   }else if(v6SharedEvidenceKind(job.representation))r=v6SharedNativeEvidenceStep(S,{...io,...novelV6SharedEvidenceTransport_(budget)},b,job);
   else r=v6SharedPreservationStep(S,io,b,job);
   // Return only bounded, non-identifying status to the ordinary runtime.
   return {status:r.status,overall:"PARTIAL",sharedPreservationProgress:{representation:r.representation||job.representation,privateReadbackVerified:r.privateReadbackVerified===true||r.privateStructureReadbackVerified===true&&r.nativeCopyLocationVerified===true,currentSourceVerified:r.currentSourceVerified===true,nativeOriginalVerified:false}};
  }finally{held=false;}
 });
}

function testV6SharedPreservation(S){
 const out=[],ok=(n,x)=>{if(!x)throw Error(n);out.push(n)},fails=f=>{try{f();return false}catch(e){return true}},same=(a,b)=>S.canonical(a)===S.canonical(b),clone=x=>JSON.parse(JSON.stringify(x)),digest=s=>{let a=2166136261,b=5381;for(let i=0;i<s.length;i++){a=Math.imul(a^s.charCodeAt(i),16777619);b=Math.imul(b,33)^s.charCodeAt(i);}return((a>>>0).toString(16).padStart(8,"0")+(b>>>0).toString(16).padStart(8,"0")).repeat(4);};
 const b={writerId:"writer",rootId:"root",folderId:"raw",journalFolderId:"journal",scope:"PRIVATE_ISOLATED",approved:true,maxBytes:1024,allowInitialize:true},doc="application/vnd.google-apps.document",sheet="application/vnd.google-apps.spreadsheet",slide="application/vnd.google-apps.presentation",draw="application/vnd.google-apps.drawing",xlsx="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",pptx="application/vnd.openxmlformats-officedocument.presentationml.presentation",docx="application/vnd.openxmlformats-officedocument.wordprocessingml.document";
 const job={sourceId:"sharedFile",sourceVersion:"7",sourceName:"chapter.txt",sourceMime:"text/plain",sourceParents:[],sourceDriveId:null,sourceScope:"v6_shared_visible",representation:"RAW",privateApproved:true,publicPlacementRequested:false},table={schema:1,revision:1,digest:"a".repeat(64),ownerApproved:true,authority:"SHARED_PRIVATE_PRESERVATION_ONLY",jobs:[job]};
 const asJob=(mime,representation,extra={})=>({...job,sourceMime:mime,representation,...extra});
 const baseBytes=[0,255,13,10,228,184,173],error=code=>Object.assign(Error("provider denied"),{httpStatus:code});
 function fixture(j=job){
  const x={heads:new Map(),objects:new Map(),dest:new Map(),seq:0,alloc:0,reads:0,writes:0,targetReads:0,lock:false,approved:true,current:true,bound:true,managed:false,owner:true,complete:true,sourceAccess:true,raw:baseBytes.slice(),hook:null,writeHook:null,failWrite:false};
  x.storage={digest,lock:fn=>{if(x.lock)throw Error("nested");x.lock=true;try{return fn();}finally{x.lock=false;}},head:k=>x.heads.get(k)||null,setHead:(k,v)=>x.heads.set(k,clone(v)),put:(s,v)=>{const id="o"+(++x.seq);x.objects.set(id,v);return id;},get:k=>x.objects.get(k)};
  x.meta={...v6SharedPreservationApprovalIdentity(j),ownedByMe:j.sourceScope==="OWNER_ONLY",shared:j.sourceScope!=="OWNER_ONLY",trashed:false,canDownload:true,size:String(x.raw.length),modifiedTime:"2026-01-01T00:00:00Z",appProperties:{}};
  if(j.sourceMime.startsWith("application/vnd.google-apps."))delete x.meta.size;
  x.row={...v6SharedPreservationApprovalIdentity(j),epoch:"e",status:"DISCOVERED_UNCLASSIFIED"};
  x.make=()=>{const journal=buildV6TransferJournal(S,x.storage,b,"v6_shared_preservation");x.journal=journal;
   x.io={lock:journal.lock,getJournal:journal.get,putJournal:journal.put,digestText:digest,digestBytes:bytes=>digest(JSON.stringify(Array.from(bytes))),current:()=>x.current,checkBinding:()=>x.bound,authorize:()=>x.approved,managed:()=>x.managed,snapshot:j=>({scope:j.sourceScope,complete:x.complete,epoch:"e",row:x.row}),meta:id=>{if(!x.sourceAccess)throw error(403);return clone(x.meta)},ownerOnly:()=>x.owner,reserve:()=>{},allocateId:()=> "reserved"+(++x.alloc),readSource:(m,r,max)=>{x.reads++;if(x.hook)x.hook();return x.raw.slice();},readPrivate:id=>{x.targetReads++;return x.dest.has(id)?clone(x.dest.get(id)):null;},createPrivate:(j,bytes)=>{x.writes++;if(x.dest.has(j.objectId))throw Error("duplicate write");x.dest.set(j.objectId,{meta:{id:j.objectId,name:j.name,mime:j.mime,version:"1",ownedByMe:true,shared:false,trashed:false,parents:[b.folderId],appProperties:{novelV6Writer:b.writerId,novelV6Intent:j.key}},bytes:bytes.slice()});if(x.writeHook)x.writeHook();if(x.failWrite)throw Error("lost response");}};
   return x.io;
  };
  x.step=(q=j)=>v6SharedPreservationStep(S,x.make(),b,q);
  return x;
 }
 ok("Docs approved exports are distinct from native originals",v6SharedPreservationPlan({mime:doc,name:"chapter"}).representations.map(r=>r.key).join(",")==="NATIVE_TEXT,NATIVE_DOCX,NATIVE_PDF,NATIVE_COPY"&&v6SharedPreservationPlan({mime:doc,name:"chapter"}).nativeOriginalRequired);
 ok("Sheets XLSX and PDF, no first-sheet CSV substitute",v6SharedPreservationPlan({mime:sheet,name:"table"}).representations.some(r=>r.mime===xlsx)&&!v6SharedPreservationPlan({mime:sheet,name:"table"}).representations.some(r=>r.mime==="text/csv"));
 ok("Slides PPTX and drawing SVG supported",v6SharedPreservationPlan({mime:slide,name:"slides"}).representations.some(r=>r.mime===pptx)&&v6SharedPreservationPlan({mime:draw,name:"image"}).representations.some(r=>r.mime==="image/svg+xml"));
 ok("unsupported Google-native and shortcut are held",["application/vnd.google-apps.shortcut","application/vnd.google-apps.script","application/vnd.google-apps.folder","constructor"].every(m=>v6SharedPreservationPlan({mime:m,name:"x"}).status==="SHARED_FORMAT_REVIEW"));
 ok("binary original MIME and unknown extension are retained",v6SharedPreservationPlan({mime:"application/octet-stream",name:"raw"}).representations[0].ext==="bin"&&v6SharedPreservationPlan({mime:docx,name:"original.docx"}).representations[0].key==="RAW");
 ok("exact shared table requires private approval and no public path",v6SharedPreservationJobs(S,table).length===1&&fails(()=>v6SharedPreservationJobs(S,{...table,jobs:[{...job,publicPlacementRequested:true}]}))&&fails(()=>v6SharedPreservationJobs(S,{...table,jobs:[{...job,route:"小說/X"}]})));
 ok("cross-corpus duplicate representation rejected",fails(()=>v6SharedPreservationJobs(S,{...table,jobs:[job,job]})));
 ok("unreviewed version and nonmember scope cannot be substituted",fails(()=>v6SharedPreservationJobs(S,{...table,jobs:[{...job,sourceVersion:null}]}))&&fails(()=>v6SharedPreservationJobs(S,{...table,jobs:[{...job,sourceScope:"v6_shared_drive_A"}]})));
 const d=asJob(doc,"NATIVE_DOCX",{sourceName:"doc"}),d2={...d,representation:"NATIVE_TEXT"};
 const nc=asJob(doc,"NATIVE_COPY",{sourceName:"doc"}),copyFixture=fixture(nc);
 ok("native copy has exact approval but cannot enter byte transfer",v6SharedPreservationJobs(S,{...table,jobs:[nc]}).length===1&&copyFixture.step().status==="SHARED_NATIVE_COPY_REQUIRES_NATIVE_STEP"&&copyFixture.writes===0&&copyFixture.reads===0&&copyFixture.alloc===0);
 ok("native copy cannot become a media or export URL",fails(()=>v6SharedPreservationRequest({id:"source",mime:doc,name:"x"},v6SharedPreservationPlan({mime:doc,name:"x"}).representations.find(r=>r.key==="NATIVE_COPY"),1024)));
 ok("same version representations have one identity",v6SharedPreservationJobs(S,{...table,jobs:[d,d2]}).length===2&&fails(()=>v6SharedPreservationJobs(S,{...table,jobs:[d,{...d2,sourceName:"renamed"}]})));
 const jobs=[job,{...job,sourceId:"second"}],selection=v6SharedPreservationSelect(S,jobs,table,null,digest),next=v6SharedPreservationSelect(S,jobs,table,selection.cursor,digest);
 ok("fair cursor rotates exact jobs and resets on control revision",selection.job.sourceId!==next.job.sourceId&&v6SharedPreservationSelect(S,jobs,table,next.cursor,digest).job.sourceId===selection.job.sourceId&&v6SharedPreservationSelect(S,jobs,{...table,revision:2},next.cursor,digest).job.sourceId===selection.job.sourceId);
 let f=fixture(),r=f.step();
 ok("parentless direct shared raw bytes preserved exactly",r.status==="SHARED_RAW_PRIVATE_VERIFIED"&&r.bytes===baseBytes.length&&r.privateReadbackVerified&&r.currentSourceVerified&&f.writes===1&&f.alloc===1&&same(f.dest.get(r.objectId).bytes,baseBytes));
 ok("private-only receipt cannot become public or native completeness",r.authority==="SHARED_PRIVATE_PRESERVATION_ONLY"&&!r.publicAuthorized&&!r.canonSelected&&!r.nativeBundleComplete&&!r.nativeOriginalVerified);
 ok("rerun recovers same immutable object without re-download",f.step().recovered&&f.writes===1&&f.reads===1&&f.alloc===1);
 ok("shared namespace cannot enter ordinary transfer stage lookup",!f.heads.has("v6_transfer_journal")&&f.heads.has("v6_shared_preservation"));
 f=fixture();f.approved=false;ok("no content read without exact approval",f.step().status==="SHARED_SOURCE_APPROVAL_OR_ACCESS_REVIEW"&&f.reads===0&&f.writes===0);
 f=fixture();f.meta.canDownload=false;ok("canDownload false denies content",f.step().status==="SHARED_SOURCE_APPROVAL_OR_ACCESS_REVIEW"&&f.reads===0);
 f=fixture();f.sourceAccess=false;ok("provider access loss is explicit review",f.step().status==="SHARED_SOURCE_APPROVAL_OR_ACCESS_REVIEW"&&f.reads===0);
 f=fixture();f.complete=false;ok("partial census cannot authorize content",f.step().status==="SHARED_SOURCE_APPROVAL_OR_ACCESS_REVIEW"&&f.reads===0);
 f=fixture();f.row.status="UNAVAILABLE_KEEP_HISTORY";ok("historical row cannot authorize content",f.step().status==="SHARED_SOURCE_APPROVAL_OR_ACCESS_REVIEW"&&f.reads===0);
 f=fixture();f.meta.parents=["different"];ok("parent change refuses stale approval",f.step().status==="SHARED_SOURCE_APPROVAL_OR_ACCESS_REVIEW"&&f.reads===0);
 f=fixture();f.meta.version="8";ok("version change refuses stale approval",f.step().status==="SHARED_SOURCE_APPROVAL_OR_ACCESS_REVIEW"&&f.reads===0);
 f=fixture();f.managed=true;ok("managed artifacts cannot become sources",f.step().status==="SHARED_SOURCE_APPROVAL_OR_ACCESS_REVIEW"&&f.reads===0);
 f=fixture();f.meta.ownedByMe=true;f.meta.shared=false;ok("owner-only source cannot misuse shared lane",f.step().status==="SHARED_SOURCE_APPROVAL_OR_ACCESS_REVIEW"&&f.reads===0);
 f=fixture();f.meta.size="999999";ok("raw byte budget checked before download",f.step().status==="SHARED_RAW_SIZE_REVIEW"&&f.reads===0);
 f=fixture();f.meta.size="3";ok("raw read length mismatch prevents intent",f.step().status==="SHARED_RAW_SIZE_MISMATCH_REVIEW"&&f.alloc===0&&f.writes===0);
 f=fixture();f.hook=()=>{f.meta.version="8";};ok("source version mutation during download prevents write",f.step().status==="SHARED_SOURCE_CHANGED_DURING_READ"&&f.writes===0);
 f=fixture();f.hook=()=>{f.approved=false;};ok("late approval revocation after download prevents write",f.step().status==="SHARED_SOURCE_CHANGED_DURING_READ"&&f.writes===0);
 f=fixture();f.failWrite=true;ok("lost write response leaves durable reservation",fails(f.step)&&f.alloc===1&&f.writes===1&&f.dest.size===1);f.failWrite=false;r=f.step();ok("lost response recovers exact reserved blob without duplicate",r.recovered&&f.alloc===1&&f.writes===1&&f.reads===1);
 f=fixture();r=f.step();f.dest.get(r.objectId).bytes[0]=99;ok("destination corruption fails closed",fails(f.step)&&f.writes===1);
 f=fixture();r=f.step();f.dest.get(r.objectId).meta.parents=["else"];ok("moved private stage cannot verify",fails(f.step)&&f.writes===1);
 f=fixture();r=f.step();f.owner=false;ok("permission change on target cannot verify",fails(f.step)&&f.writes===1);
 f=fixture();r=f.step();f.dest.delete(r.objectId);ok("missing verified object never silently recreated",fails(f.step)&&f.alloc===1&&f.writes===1);
 f=fixture();f.writeHook=()=>{f.meta.version="8";};r=f.step();ok("source change after create leaves historical verified private copy",r.status==="SHARED_PRIVATE_HISTORICAL_VERIFIED_REVIEW"&&r.privateReadbackVerified&&!r.currentSourceVerified&&f.writes===1);
 f=fixture();f.hook=()=>{throw error(403);};ok("download denial is distinct from successful preservation",f.step().status==="SHARED_SOURCE_ACCESS_REVIEW"&&f.writes===0);
 f=fixture();f.hook=()=>{throw Object.assign(error(403),{v5Deferred:true});};ok("quota deferral remains deferred, not access review",fails(f.step)&&f.writes===0);
 f=fixture(d);r=f.step();ok("native DOCX is verified exported representation only",r.status==="SHARED_EXPORT_PRIVATE_VERIFIED"&&r.mime===docx&&r.exportOnly&&r.nativeOriginalRequired&&!r.nativeOriginalVerified&&!r.nativeBundleComplete);
 f=fixture(asJob(sheet,"NATIVE_XLSX",{sourceName:"sheet"}));r=f.step();ok("native XLSX representation gets exact private readback",r.status==="SHARED_EXPORT_PRIVATE_VERIFIED"&&r.mime===xlsx);
 f=fixture(asJob(slide,"NATIVE_PPTX",{sourceName:"slides"}));r=f.step();ok("native PPTX representation gets exact private readback",r.status==="SHARED_EXPORT_PRIVATE_VERIFIED"&&r.mime===pptx);
 f=fixture(d);f.raw=[];ok("empty binary export not counted as preserved",f.step().status==="SHARED_REPRESENTATION_SIZE_REVIEW"&&f.writes===0);
 f=fixture({...job,sourceDriveId:"A",sourceParents:["A"],sourceScope:"v6_shared_drive_A"});delete f.meta.ownedByMe;delete f.meta.shared;ok("member-drive source with omitted owner flags allowed only on exact drive",f.step().status==="SHARED_RAW_PRIVATE_VERIFIED");
 const rq=v6SharedPreservationPlan({mime:doc,name:"x"}).representations[1],rawRep=v6SharedPreservationPlan({mime:"text/plain",name:"x.txt"}).representations[0];
 const ownJob=asJob(sheet,"NATIVE_XLSX",{sourceName:"sheet",sourceScope:"OWNER_ONLY",sourceParents:["parent"]});
 f=fixture(ownJob);ok("explicit owner native sheet export independently authorized",v6SharedPreservationJobs(S,{...table,jobs:[ownJob]}).length===1&&f.step().status==="SHARED_EXPORT_PRIVATE_VERIFIED");
 f=fixture(ownJob);f.owner=false;ok("owner native export requires actual owner-only permissions",f.step().status==="SHARED_SOURCE_APPROVAL_OR_ACCESS_REVIEW"&&!f.reads&&!f.writes);
 ok("owner native extra runtime and inventory opt-ins both required",v6SharedOwnerNativeOptIn({ownerNativePreservationApproved:true},{ownerNativePreservationApproved:true},ownJob)&&!v6SharedOwnerNativeOptIn({ownerNativePreservationApproved:true},{},ownJob)&&!v6SharedOwnerNativeOptIn({},{ownerNativePreservationApproved:true},ownJob)&&v6SharedOwnerNativeOptIn({}, {},job));
 ok("owner-only extension excludes ordinary raw and Docs",fails(()=>v6SharedPreservationJobs(S,{...table,jobs:[{...job,sourceScope:"OWNER_ONLY",sourceParents:["parent"]}]}))&&fails(()=>v6SharedPreservationJobs(S,{...table,jobs:[{...d,sourceScope:"OWNER_ONLY",sourceParents:["parent"]}]})));
 ok("provider endpoint fixed by exact format mapping",v6SharedPreservationRequest({id:"source",mime:doc,name:"x"},rq,1024)==="https://www.googleapis.com/drive/v3/files/source/export?mimeType="+encodeURIComponent(docx)&&v6SharedPreservationRequest({id:"source",mime:"text/plain",name:"x.txt"},rawRep,1024).endsWith("?alt=media&supportsAllDrives=true"));
 ok("export MIME injection and oversized bound rejected",fails(()=>v6SharedPreservationRequest({id:"source",mime:doc,name:"x"},{...rq,mime:"text/html"},1024))&&fails(()=>v6SharedPreservationRequest({id:"source",mime:doc,name:"x"},rq,9*1024*1024)));
 f=fixture();const original=buildV6TransferJournal(S,f.storage,b),oldKey="b".repeat(64);original.lock(()=>original.put(oldKey,{key:oldKey,status:"WRITE_INTENT",objectId:"ordinary",sha256:"c".repeat(64)}));r=f.step();
 const cfg={writerId:b.writerId,rootId:b.rootId,v6TransferBinding:b},env={privateFolder:()=>true,io:()=>f.storage},view=readV6ArtifactBindings(S,cfg,env,true);
 ok("sealed shared receipts isolated from owner-only stage receipts",view.verified.sharedPreservation.verifiedBinding&&view.artifactView.sharedReceipts[r.objectId].authority==="SHARED_PRIVATE_PRESERVATION_ONLY"&&view.artifactView.receipts.ordinary.objectId==="ordinary"&&!view.artifactView.receipts[r.objectId]);
 const moved={id:r.objectId,name:"renamed.txt",mime:"text/plain",version:"9",parents:["other"],originMeta:{tags:{},ownedByMe:true,shared:false,trashed:false}};
 ok("stripped and moved shared replica remains managed review",createRuleCore().managedArtifact(moved,view.artifactView)?.status==="MANAGED_ARTIFACT_REVIEW");
 const core=createRuleInventory(NovelV5Drive,NovelRuleUpgrade),own={id:"checkpoint",name:"NOVEL_V5_PRIVATE_CHECKPOINT",mimeType:"application/json",ownedByMe:true,shared:false,trashed:false,parents:[b.journalFolderId],appProperties:{novelV5Writer:b.writerId,novelV5Scope:"v6_shared_preservation"}},bound={folderId:"inventory",writerId:b.writerId,rootId:b.rootId,ownerApproved:true,mode:"RULE_METADATA_ONLY",pageSize:100,verifiedArtifactBindings:view.verified};
 ok("checkpoint exclusion requires exact private binding",core.checkpoint(own,bound)&&!core.checkpoint({...own,shared:true},bound)&&!core.checkpoint({...own,parents:["outside"]},bound)&&!core.checkpoint(own,{...bound,verifiedArtifactBindings:{}}));
 f.heads.delete("v6_shared_preservation_binding");ok("lost shared seal fails artifact lookup and snapshot recheck",fails(()=>readV6ArtifactBindings(S,cfg,env,true))&&fails(view.recheck));
 f=fixture();const scope="v6_shared_visible";S.build(f.storage,scope).transaction(null,()=>({schema:1,scope,revision:0,epoch:"e",phase:"LIVE",complete:true,rows:{[job.sourceId]:f.row},receipts:{}}));
 ok("actual inclusive ledger shard exact source observation",v6SharedPreservationSnapshot(S,f.storage,job).complete&&v6SharedPreservationSnapshot(S,f.storage,job).row.id===job.sourceId);
 const mj={...job,sourceScope:"v6_shared_drive_A",sourceDriveId:"A",sourceParents:["A"]},ms=mj.sourceScope,rs="v6_shared_roster";
 S.build(f.storage,ms).transaction(null,()=>({schema:1,scope:ms,revision:0,epoch:"e",phase:"LIVE",complete:true,membership:1,rows:{[mj.sourceId]:{...v6SharedPreservationApprovalIdentity(mj),epoch:"e",status:"DISCOVERED_UNCLASSIFIED"}},receipts:{}}));
 S.build(f.storage,rs).transaction(null,()=>({schema:1,scope:rs,revision:0,phase:"DISPATCH",rows:{A:{id:"A",visible:true,generation:1,status:"LIVE"}},receipts:{}}));
 ok("actual member snapshot bound to current membership generation",v6SharedPreservationSnapshot(S,f.storage,mj).complete);
 S.build(f.storage,rs).transaction(0,s=>({...s,revision:1,rows:{A:{...s.rows.A,generation:2}}}));
 ok("stale membership generation cannot authorize shared backup",!v6SharedPreservationSnapshot(S,f.storage,mj).complete);
 return out;
}
function testV6SharedPreservationRuntime(make){
 const out=[],ok=(n,x)=>{if(!x)throw Error(n);out.push(n)};
 let state=null,seq=0,calls=[],cfg={enabled:true,isolated:true,writerId:"writer",revision:1,initializeHealth:true,sharedMetadataApproved:true,sharedVisibilityApproved:true,lanes:["SHARED_PRESERVATION","SHARED_VISIBILITY","INVENTORY"]};
 const env={writerId:()=>"writer",now:()=>1000,day:()=>"1",uuid:()=>String(++seq),atomic:fn=>fn(),read:()=>state,write:v=>state=JSON.parse(JSON.stringify(v)),run:k=>{calls.push(k);return {status:"SHARED_EXPORT_PRIVATE_VERIFIED",sharedPreservationProgress:{representation:"NATIVE_XLSX",privateReadbackVerified:true,currentSourceVerified:true,nativeOriginalVerified:true,secret:"PRIVATE"}};}};
 ok("shared preservation lane needs explicit additional opt in",make(env).tick(cfg).status==="RUNTIME_CONFIG_REQUIRED"&&calls.length===0);
 cfg.sharedPreservationApproved=true;cfg.sharedVisibilityApproved=false;
 ok("shared preservation cannot bypass inclusive metadata approval",make(env).tick(cfg).status==="RUNTIME_CONFIG_REQUIRED"&&calls.length===0);
 cfg.sharedVisibilityApproved=true;const x=make(env).tick(cfg);
 ok("runtime health redacts identities and never claims native original",x.lane==="SHARED_PRESERVATION"&&x.health.sharedPreservationProgress.representation==="NATIVE_XLSX"&&!x.health.sharedPreservationProgress.nativeOriginalVerified&&!JSON.stringify(state).includes('"secret"'));
 ok("shared preservation lane does not starve metadata or ordinary inventory",make(env).tick(cfg).lane==="SHARED_VISIBILITY"&&make(env).tick(cfg).lane==="INVENTORY"&&make(env).tick(cfg).lane==="SHARED_PRESERVATION");
 ok("health sanitizer rejects arbitrary representation or unverified source proof",v6SafeSharedPreservationProgress({representation:"SECRET",privateReadbackVerified:true,currentSourceVerified:true})===null&&v6SafeSharedPreservationProgress({representation:"RAW",privateReadbackVerified:false,currentSourceVerified:true}).currentSourceVerified===false);
 return out;
}

/* Historical receipts and optional Office/image package diagnostics. Both read
 * only the exact owner-only private archive, never the original shared source. */
function v6SharedPreservationReceiptPage(S,io,b,request){
 const scope="v6_shared_preservation",hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),same=(a,b)=>S.canonical(a)===S.canonical(b);
 if(!request||!Number.isSafeInteger(request.bucket)||request.bucket<0||request.bucket>=16||!Number.isSafeInteger(request.limit)||request.limit<1||request.limit>200||request.after!==null&&!hex(request.after))throw Error("V6_SHARED_RECEIPT_PAGE");
 const ptr=io.head(scope),seal=io.head(scope+"_binding"),expected=io.digest(S.canonical({writerId:b.writerId,folderId:b.folderId,rootId:b.rootId,journalFolderId:b.journalFolderId}));
 if(!ptr&&!seal)return {status:"SHARED_RECEIPTS_NOT_INITIALIZED",authority:"SHARED_PRIVATE_PRESERVATION_ONLY",overall:"PARTIAL",freshWholeScope:false,page:[],nextAfter:null};
 if(!ptr||!seal||seal.digest!==expected)throw Error("V6_SHARED_RECEIPT_SEAL");
 const pin=io.digest(S.canonical([scope,expected,ptr]));
 if(request.pin!==undefined&&request.pin!==pin||request.after!==null&&request.pin!==pin)throw Error("V6_SHARED_RECEIPT_PIN_CHANGED");
 const h=S.build(io,scope).loadShard(request.bucket);
 if(!h||!same(h.ptr,ptr)||h.state.binding!==expected)throw Error("V6_SHARED_RECEIPT_POINTER_CHANGED");
 const ids=Object.keys(h.state.rows).sort(),remaining=ids.filter(k=>request.after===null||k>request.after),selected=remaining.slice(0,request.limit),page=[];
 for(const k of selected){
  const r=h.state.rows[k],m=v6SharedPreservationIdentity(r?.sourceIdentity);
  const rep=v6SharedPreservationPlan(m).representations.find(x=>x.key===r.representation);
  if(v6SharedEvidenceKind(r.representation)){
   if(r.key!==k||!v6SharedEvidenceRecordValid(S,b,r)||v6SharedEvidenceKey(S,io.digest,b,{sourceId:r.sourceId,sourceVersion:r.sourceVersion,representation:r.representation,item:r.item})!==k)throw Error("V6_SHARED_EVIDENCE_RECEIPT_ROW");
   page.push({...r,privateReadbackPreviouslyVerified:r.status==="PRIVATE_VERIFIED",currentSourceVerified:false,publicAuthorized:false,nativeOriginalVerified:false,nativeBundleComplete:false,attachmentsVerified:false,revisionHistoryVerified:false,renderVerified:false});continue;
  }
  if(!hex(k)||r.key!==k||r.sourceId!==m.id||r.sourceVersion!==m.version||r.authority!=="SHARED_PRIVATE_PRESERVATION_ONLY"||!["WRITE_INTENT","PRIVATE_VERIFIED"].includes(r.status)||!rep||rep.method==="COPY"||rep.mime!==r.mime||r.name!=="V6_SHARED_RAW_"+k+"."+rep.ext||r.path!=="PRIVATE_SHARED/"+m.id+"/"+m.version+"/"+rep.key+"."+rep.ext||!hex(r.sha256)||!v6SharedFileId(r.objectId)||r.objectId===r.sourceId||!Number.isSafeInteger(r.bytes)||r.bytes<0||r.bytes>20*1024*1024||r.status==="PRIVATE_VERIFIED"&&(typeof r.destinationVersion!=="string"||!/^[0-9]{1,40}$/.test(r.destinationVersion)))throw Error("V6_SHARED_RECEIPT_ROW");
  page.push({...r,privateReadbackPreviouslyVerified:r.status==="PRIVATE_VERIFIED",currentSourceVerified:false,publicAuthorized:false,nativeOriginalVerified:false,nativeBundleComplete:false});
 }
 if(!same(io.head(scope),ptr)||!same(io.head(scope+"_binding"),seal))throw Error("V6_SHARED_RECEIPT_POINTER_CHANGED");
 return {status:"SHARED_RECEIPT_PAGE_OBSERVED",authority:"SHARED_PRIVATE_PRESERVATION_ONLY",overall:"PARTIAL",pin,bucket:request.bucket,revision:h.state.revision,totalInBucket:ids.length,page,nextAfter:remaining.length>page.length?page[page.length-1].key:null,freshWholeScope:false};
}
function v6SharedPreservationPackageAudit(S,io,b,receipt,auditEnv){
 const out=(status,extra={})=>({status,authority:"SHARED_PRIVATE_DIAGNOSTIC_ONLY",overall:"PARTIAL",currentSourceVerified:false,publicAuthorized:false,nativeOriginalVerified:false,nativeBundleComplete:false,renderVerified:false,...extra});
 if(!receipt||receipt.authority!=="SHARED_PRIVATE_PRESERVATION_ONLY"||receipt.status!=="PRIVATE_VERIFIED"||receipt.privateReadbackPreviouslyVerified!==true||!v6BinaryAuditEligible(receipt.mime))return out("SHARED_PACKAGE_NOT_APPLICABLE");
 if(!io.current()||!io.checkBinding(b)||!io.ownerOnly(receipt.objectId))return out("SHARED_PACKAGE_PRIVATE_BINDING_REVIEW");
 const r=io.readPrivate(receipt.objectId,b),m=r?.meta;
 if(!m||m.id!==receipt.objectId||m.version!==receipt.destinationVersion||m.name!==receipt.name||m.mime!==receipt.mime||m.ownedByMe!==true||m.shared!==false||m.trashed!==false||m.driveId||S.canonical(m.parents)!==S.canonical([b.folderId])||m.appProperties?.novelV6Writer!==b.writerId||m.appProperties?.novelV6Intent!==receipt.key||!io.ownerOnly(m.id)||!r.bytes||r.bytes.length!==receipt.bytes||auditEnv.digestBytes(r.bytes)!==receipt.sha256)return out("SHARED_PACKAGE_PRIVATE_READBACK_REVIEW");
 if(!io.current()||!io.checkBinding(b))return out("SHARED_PACKAGE_PRIVATE_BINDING_REVIEW");
 const report=auditV6BinaryPackage(r.bytes,receipt.mime,auditEnv);
 if(!io.current()||!io.checkBinding(b)||!io.ownerOnly(m.id))return out("SHARED_PACKAGE_PRIVATE_BINDING_REVIEW");
 return out(report.status,{privateReadbackVerified:true,report});
}
function novelV6SharedPreservationReview(request){
 const props=PropertiesService.getScriptProperties(),cfg=JSON.parse(props.getProperty("NOVEL_V6_RUNTIME_CONFIG")||"null");
 if(!cfg||cfg.sharedPreservationApproved!==true||cfg.isolated!==true||cfg.writerId!==ScriptApp.getScriptId()||novelV5ActiveBudget_||!request)throw Error("V6_SHARED_RECEIPT_APPROVAL");
 if(request.auditKey!==undefined&&(typeof request.auditKey!=="string"||!/^[a-f0-9]{64}$/.test(request.auditKey)||typeof request.pin!=="string"||!/^[a-f0-9]{64}$/.test(request.pin)))throw Error("V6_SHARED_PACKAGE_PIN");
 const k="NOVEL_V6_RUNTIME_RETRY_SHARED_PRESERVATION",budget=NovelV5Budget.create(()=>Date.now(),()=>props.getProperty(k),t=>props.setProperty(k,String(t)),{ms:75000,fetch:180,drive:150,blob:80});
 novelV5ActiveBudget_=budget;
 try{
  const S=NovelV5Store,{c,b:inv,current:visibleCurrent}=v6VisibleConfigContext_(cfg),b=cfg.bindings.transfer,current=()=>visibleCurrent()&&cfg.sharedPreservationApproved===true&&inv.sharedPreservationApproved===true&&props.getProperty("NOVEL_RULE_INVENTORY_STORAGE_BINDING")===c.storageSeal,storage=novelV5PrivateIO_(b.journalFolderId,b.writerId);
  if(!current())throw Error("V6_SHARED_RECEIPT_APPROVAL");
  return storage.lock(()=>{
   if(!current())throw Error("V6_SHARED_RECEIPT_CONTROL_CHANGED");
   const journal={lock:()=>{throw Error("V6_SHARED_RECEIPT_NESTED");},get:()=>null,put:()=>{throw Error("V6_SHARED_RECEIPT_READ_ONLY");}},io=novelV6GasPrivateIO_({read:()=>null},journal,budget);
   if(!io.checkBinding(b))throw Error("V6_SHARED_RECEIPT_TARGET_BINDING");
   if(request.bundleCoverage===true||request.nativeReadingPreview===true){
    if(request.nativeCopy!==undefined||request.auditKey!==undefined||!v6SharedFileId(request.sourceId)||typeof request.sourceVersion!=="string"||!/^[0-9]{1,40}$/.test(request.sourceVersion))throw Error("V6_SHARED_COVERAGE_REQUEST");
    const control="NOVEL_V6_SHARED_PRESERVATION_CONTROL_BINDING",raw=props.getProperty(control),table=novelV6FixedControl_(control,budget,()=>true),matches=v6SharedPreservationJobs(S,table).filter(j=>j.representation==="DOCS_EVIDENCE_BUNDLE"&&j.sourceId===request.sourceId&&j.sourceVersion===request.sourceVersion);
    if(matches.length!==1)throw Error("V6_SHARED_COVERAGE_APPROVAL");
    const fixed=()=>{if(!current()||props.getProperty(control)!==raw)return false;const t=novelV6FixedControl_(control,budget,()=>true);return !!t&&t.digest===table.digest&&t.revision===table.revision;};
    const ownerOnly=id=>{const p=novelV5Call_("drive",()=>Drive.Permissions.list(id,{fields:"nextPageToken,permissions(type,role)",supportsAllDrives:true}));return !!(p&&!p.nextPageToken&&p.permissions?.length===1&&p.permissions[0].type==="user"&&p.permissions[0].role==="owner");};
    if(request.nativeReadingPreview===true){if(request.bundleCoverage!==undefined)throw Error("V6_NATIVE_READING_REQUEST");return v6SharedNativeReadingPreview(S,{...storage,...io,current:fixed,ownerOnly},b,table,matches[0]);}
    return v6SharedEvidenceCoveragePage(S,{...storage,...io,current:fixed,ownerOnly},b,table,matches[0],request);
   }
   const page=request.nativeCopy===true?v6NativeCopyCandidateReceiptPage(S,storage,b,request):v6SharedPreservationReceiptPage(S,storage,b,request);
   if(!current())throw Error("V6_SHARED_RECEIPT_CONTROL_CHANGED");
   if(request.auditKey===undefined)return page;
   const receipt=page.page.find(x=>x.key===request.auditKey);
   if(!receipt)throw Error("V6_SHARED_PACKAGE_NOT_IN_PAGE");
   const ownerOnly=id=>{const p=novelV5Call_("drive",()=>Drive.Permissions.list(id,{fields:"nextPageToken,permissions(type,role)",supportsAllDrives:true}));return !!(p&&!p.nextPageToken&&p.permissions?.length===1&&p.permissions[0].type==="user"&&p.permissions[0].role==="owner");};
   return v6SharedPreservationPackageAudit(S,{...io,current,ownerOnly},b,receipt,novelV6BinaryAuditEnvironment_(budget));
  });
 }finally{novelV5ActiveBudget_=null;}
}
function testV6SharedReceiptReview(S){
 const out=[],ok=(n,x)=>{if(!x)throw Error(n);out.push(n)},fails=f=>{try{f();return false}catch(e){return true}},digest=s=>{let a=2166136261,b=5381;for(let i=0;i<s.length;i++){a=Math.imul(a^s.charCodeAt(i),16777619);b=Math.imul(b,33)^s.charCodeAt(i);}return((a>>>0).toString(16).padStart(8,"0")+(b>>>0).toString(16).padStart(8,"0")).repeat(4);};
 const b={writerId:"writer",rootId:"root",folderId:"raw",journalFolderId:"journal",allowInitialize:true},heads=new Map(),objects=new Map();let seq=0;
 const storage={digest,lock:f=>f(),head:k=>heads.get(k)||null,setHead:(k,v)=>heads.set(k,JSON.parse(JSON.stringify(v))),put:(s,v)=>{const id="o"+(++seq);objects.set(id,v);return id;},get:id=>objects.get(id)};
 const mime="image/png",bytes=[137,80,78,71,13,10,26,10],hash=x=>digest(JSON.stringify(Array.from(x))),key="a".repeat(64),identity={id:"source",version:"7",name:"img.png",mime,parents:[],driveId:null},row={key,sourceId:"source",sourceVersion:"7",sourceIdentity:identity,sourceScope:"v6_shared_visible",representation:"RAW",mime,path:"PRIVATE_SHARED/source/7/RAW.png",name:"V6_SHARED_RAW_"+key+".png",authority:"SHARED_PRIVATE_PRESERVATION_ONLY",objectId:"reserved",sha256:hash(bytes),bytes:bytes.length,status:"WRITE_INTENT"};
 ok("absent historical journal explicitly reported",v6SharedPreservationReceiptPage(S,storage,b,{bucket:0,limit:10,after:null}).status==="SHARED_RECEIPTS_NOT_INITIALIZED");
 const j=buildV6TransferJournal(S,storage,b,"v6_shared_preservation");j.lock(()=>j.put(key,row));
 let page=null;for(let i=0;i<16;i++){const p=v6SharedPreservationReceiptPage(S,storage,b,{bucket:i,limit:1,after:null});if(p.page.length)page=p;}
 ok("intent metadata exposed privately but not counted as verified",page?.page[0].status==="WRITE_INTENT"&&!page.page[0].privateReadbackPreviouslyVerified&&!page.page[0].publicAuthorized);
 const prev=page.pin;j.lock(()=>j.put(key,{...row,status:"PRIVATE_VERIFIED",destinationVersion:"1"}));
 ok("stale receipt snapshot pin rejected",fails(()=>v6SharedPreservationReceiptPage(S,storage,b,{bucket:page.bucket,limit:1,after:null,pin:prev})));
 page=v6SharedPreservationReceiptPage(S,storage,b,{bucket:page.bucket,limit:1,after:null});
 ok("verified receipt distinguishes historical from live source proof",page.page[0].privateReadbackPreviouslyVerified&&!page.page[0].currentSourceVerified&&!page.page[0].nativeOriginalVerified&&!page.freshWholeScope);
 ok("continuation requires exact current pin",fails(()=>v6SharedPreservationReceiptPage(S,storage,b,{bucket:page.bucket,limit:1,after:key})));
 const rec=page.page[0],meta={id:rec.objectId,version:"1",name:rec.name,mime:rec.mime,ownedByMe:true,shared:false,trashed:false,parents:[b.folderId],appProperties:{novelV6Writer:b.writerId,novelV6Intent:key}},env={digestBytes:hash,check:()=>{}},io={current:()=>true,checkBinding:()=>true,ownerOnly:()=>true,readPrivate:()=>({meta,bytes})};
 const audit=v6SharedPreservationPackageAudit(S,io,b,rec,env);
 ok("readback archive image signature diagnostic has no source or native proof",audit.privateReadbackVerified&&audit.report?.signatureVerified===true&&!audit.publicAuthorized&&!audit.currentSourceVerified&&!audit.renderVerified);
 ok("changed target bytes block diagnostic",v6SharedPreservationPackageAudit(S,{...io,readPrivate:()=>({meta,bytes:[0]})},b,rec,env).status==="SHARED_PACKAGE_PRIVATE_READBACK_REVIEW");
 ok("shared target permissions prevent diagnostic",v6SharedPreservationPackageAudit(S,{...io,ownerOnly:()=>false},b,rec,env).status==="SHARED_PACKAGE_PRIVATE_BINDING_REVIEW");
 ok("unverified intent cannot trigger archive byte read",v6SharedPreservationPackageAudit(S,{...io,readPrivate:()=>{throw Error("unexpected read");}},b,{...rec,status:"WRITE_INTENT"},env).status==="SHARED_PACKAGE_NOT_APPLICABLE");
 heads.delete("v6_shared_preservation_binding");ok("lost seal blocks all receipt pages",fails(()=>v6SharedPreservationReceiptPage(S,storage,b,{bucket:page.bucket,limit:1,after:null})));
 return out;
}


/* novel_sync_v6/shared_native_candidate.gs */
/* V6 batch 37-2 candidate: provider-native copy, strict private scope, no runtime registration.
 * Shared and owned source authorities deliberately distinct. Native copy has no reserved blob ID.
 * API structure evidence is conservative; never claims attachments, revision history or render completeness.
 */
function v6NativeCopyKind(mime){
 const kinds={"application/vnd.google-apps.document":"DOCS","application/vnd.google-apps.spreadsheet":"SHEETS","application/vnd.google-apps.presentation":"SLIDES"};
 return Object.prototype.hasOwnProperty.call(kinds,mime)?kinds[mime]:null;
}
function v6NativeCopyCandidateApproval(S,j){
 const fields=["sourceId","sourceVersion","sourceName","sourceMime","sourceParents","sourceDriveId","sourceScope","representation","privateApproved","publicPlacementRequested"];
 if(!j||Object.keys(j).length!==fields.length||fields.some(k=>!Object.prototype.hasOwnProperty.call(j,k))||j.representation!=="NATIVE_COPY"||j.privateApproved!==true||j.publicPlacementRequested!==false||!v6NativeCopyKind(j.sourceMime))throw Error("V6_NATIVE_CANDIDATE_APPROVAL");
 const m=v6SharedPreservationApprovalIdentity(j);
 if(j.sourceDriveId!==null&&!v6SharedDriveId(j.sourceDriveId)||j.sourceScope!=="v6_shared_visible"&&(!m.driveId||j.sourceScope!=="v6_shared_drive_"+m.driveId)&&j.sourceScope!=="OWNER_ONLY")throw Error("V6_NATIVE_CANDIDATE_SCOPE");
 if(j.sourceScope==="OWNER_ONLY"&&(m.driveId||m.parents.length!==1))throw Error("V6_NATIVE_CANDIDATE_OWNER_SCOPE");
 return m;
}
function v6NativeCopyCandidateObservation(S,j,snapshot,meta,ownerOnly){
 const exact=v6NativeCopyCandidateApproval(S,j),same=(a,b)=>S.canonical(a)===S.canonical(b);
 if(!snapshot||snapshot.scope!==j.sourceScope||snapshot.complete!==true||!snapshot.row||snapshot.row.epoch!==snapshot.epoch||["UNAVAILABLE_KEEP_HISTORY","NOT_OBSERVED_IN_SCOPE_KEEP_HISTORY"].includes(snapshot.row.status))return null;
 if(!meta||meta.trashed!==false||meta.canCopy!==true)return null;
 if(j.sourceScope==="OWNER_ONLY"){
  if(meta.ownedByMe!==true||meta.shared!==false||meta.driveId||ownerOnly!==true)return null;
 }else if(!(meta.driveId||meta.ownedByMe===false||meta.shared===true))return null;
 if(!same(exact,v6SharedPreservationIdentity(snapshot.row))||!same(exact,v6SharedPreservationIdentity({...meta,parents:meta.parents||[]})))return null;
 return {identity:exact,canCopy:true,canDownload:meta.canDownload===true,modifiedTime:meta.modifiedTime||null,ownedByMe:typeof meta.ownedByMe==="boolean"?meta.ownedByMe:null,shared:typeof meta.shared==="boolean"?meta.shared:null};
}
function v6NativeCopyCandidateStructure(m,doc,digest){
 const kind=v6NativeCopyKind(m.mime),id=v6SharedFileId,hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
 if(!kind||!id(m.id)||!doc||typeof doc!=="object"||Array.isArray(doc))throw Error("V6_NATIVE_CANDIDATE_STRUCTURE");
 let tabs=0,objects=0,linked=0,nodes=0,textUnits=0,temporaryUris=0;
 const seen=new Set();
 function tab(t,depth){
  if(depth>32||!t||!t.tabProperties||!v6NativeDocsTabId(t.tabProperties.tabId)||seen.has(t.tabProperties.tabId)||!t.documentTab||!Array.isArray(t.documentTab.body?.content))throw Error("V6_NATIVE_CANDIDATE_TABS");
  seen.add(t.tabProperties.tabId);tabs++;
  if(t.childTabs!==undefined&&!Array.isArray(t.childTabs))throw Error("V6_NATIVE_CANDIDATE_CHILD_TABS");
  for(const q of t.childTabs||[])tab(q,depth+1);
 }
 function walk(v,depth){
  if(++nodes>500000||depth>100)throw Error("V6_NATIVE_CANDIDATE_STRUCTURE_BUDGET");
  if(v===null||typeof v!=="object")return v;
  if(Array.isArray(v))return v.map(x=>walk(x,depth+1));
  const out=Object.create(null);
  for(const k of Object.keys(v).sort()){
   const x=v[k];
   if((k==="contentUri"||k==="contentUrl")&&typeof x==="string"){temporaryUris++;out[k]="TEMPORARY_URI_OMITTED";continue;}
   if(["inlineObjects","positionedObjects"].includes(k)&&x&&typeof x==="object")objects+=Object.keys(x).length;
   if(["image","embeddedObject","embeddedChart","chart","charts","sheetsChart","video","drawingProperties","embeddedDrawingProperties","dataSource","dataSources","dataSourceTable","linkedContentReference","link","richLink","person","equation"].includes(k))linked++;
   if(k==="textRun"&&x&&typeof x.content==="string")textUnits+=x.content.length;
   out[k]=walk(x,depth+1);
  }
  return out;
 }
 let input={...doc},units=0;
 if(kind==="DOCS"){
  if(doc.documentId!==m.id||!Array.isArray(doc.tabs)||!doc.tabs.length)throw Error("V6_NATIVE_CANDIDATE_DOC_ID_OR_TABS");
  for(const t of doc.tabs)tab(t,0);
  delete input.documentId;delete input.revisionId;delete input.title;units=tabs;
 }else if(kind==="SHEETS"){
  if(doc.spreadsheetId!==m.id||!doc.properties||!Array.isArray(doc.sheets)||!doc.sheets.length)throw Error("V6_NATIVE_CANDIDATE_SHEET_ID_OR_SHEETS");
  for(const s of doc.sheets){
   const k=s?.properties?.sheetId;
   if(!Number.isSafeInteger(k)||k<0||seen.has(k))throw Error("V6_NATIVE_CANDIDATE_SHEET_ID");
   seen.add(k);
   if(s.properties.sheetType==="GRID"&&(!Array.isArray(s.data)||!s.data.length))throw Error("V6_NATIVE_CANDIDATE_GRID_DATA_REQUIRED");
  }
  delete input.spreadsheetId;delete input.spreadsheetUrl;input.properties={...input.properties};delete input.properties.title;units=doc.sheets.length;
 }else{
  if(doc.presentationId!==m.id||!Array.isArray(doc.slides)||!doc.pageSize)throw Error("V6_NATIVE_CANDIDATE_SLIDE_ID_OR_PAGES");
  for(const s of doc.slides){if(!id(s?.objectId)||seen.has(s.objectId))throw Error("V6_NATIVE_CANDIDATE_SLIDE_ID");seen.add(s.objectId);}
  delete input.presentationId;delete input.revisionId;delete input.title;units=doc.slides.length;
 }
 const normalized=v6NativeCanonical(walk(input,0));
 if(normalized.length>8*1024*1024)throw Error("V6_NATIVE_CANDIDATE_STRUCTURE_BUDGET");
 const sha256=digest(normalized);if(!hex(sha256))throw Error("V6_NATIVE_CANDIDATE_STRUCTURE_DIGEST");
 return {kind,sha256,units,tabs,textUnits,objects,linked,temporaryUris,...(kind==="DOCS"&&doc.suggestionsViewMode==="PREVIEW_WITHOUT_SUGGESTIONS"?{docsViewMode:"PREVIEW_WITHOUT_SUGGESTIONS"}:{}),attachmentReviewRequired:objects>0||linked>0||temporaryUris>0,normalization:"EXACT_API_STRUCTURE_EXCEPT_TOP_LEVEL_FILE_ID_TITLE_REVISION_URL_AND_TEMPORARY_CONTENT_URI",completeAttachmentProof:false,completeRevisionProof:false,renderProof:false};
}
function v6NativeCopyCandidateRevisionIndex(io,id,maxPages=16){
 if(!v6SharedFileId(id)||!Number.isSafeInteger(maxPages)||maxPages<1||maxPages>32)throw Error("V6_NATIVE_CANDIDATE_REVISION_INPUT");
 const rows=[],seen=new Set(),tokens=new Set();let token=null;
 for(let n=0;n<maxPages;n++){
  const page=io.revisions(id,token);
  if(!page||!Array.isArray(page.revisions))throw Error("V6_NATIVE_CANDIDATE_REVISION_PAGE");
  for(const r of page.revisions){
   if(!v6SharedFileId(r?.id)||seen.has(r.id)||rows.length>=4096)throw Error("V6_NATIVE_CANDIDATE_REVISION_ROW");
   seen.add(r.id);rows.push({id:r.id,modifiedTime:typeof r.modifiedTime==="string"?r.modifiedTime:null,mimeType:typeof r.mimeType==="string"?r.mimeType:null});
  }
  if(page.nextPageToken===undefined||page.nextPageToken===null||page.nextPageToken==="")return {rows,apiPagesComplete:true,providerHistoryMayBeIncomplete:true,revisionContentVerified:false};
  token=page.nextPageToken;
  if(typeof token!=="string"||token.length>8192||tokens.has(token))throw Error("V6_NATIVE_CANDIDATE_REVISION_CURSOR");
  tokens.add(token);
 }
 return {rows,apiPagesComplete:false,providerHistoryMayBeIncomplete:true,revisionContentVerified:false};
}
function buildV6NativeCopyCandidateJournal(S,storage,b){
 const scope="v6_shared_native_copy",hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),id=v6SharedFileId,same=(a,z)=>S.canonical(a)===S.canonical(z),ver=x=>typeof x==="string"&&/^[0-9]{1,40}$/.test(x);
 if(!b||![b.writerId,b.rootId,b.folderId,b.journalFolderId].every(id)||new Set([b.rootId,b.folderId,b.journalFolderId]).size!==3)throw Error("V6_NATIVE_CANDIDATE_JOURNAL_BINDING");
 const seal=storage.digest(S.canonical({writerId:b.writerId,rootId:b.rootId,folderId:b.folderId,journalFolderId:b.journalFolderId}));
 if(!hex(seal))throw Error("V6_NATIVE_CANDIDATE_JOURNAL_DIGEST");
 const store=S.build({...storage,lock:f=>f()},scope);let held=false;
 function header(){if(!held)throw Error("V6_NATIVE_CANDIDATE_JOURNAL_LOCK");const h=store.loadHeader();if(!h||h.state.binding!==seal||!same(storage.head(scope+"_binding"),{digest:seal}))throw Error("V6_NATIVE_CANDIDATE_JOURNAL_SEAL");return h;}
 function lock(f){if(held)throw Error("V6_NATIVE_CANDIDATE_JOURNAL_NESTED");return storage.lock(()=>store.withPinnedManifest(()=>{held=true;try{if(!store.loadHeader()&&!storage.head(scope+"_binding")&&b.allowInitialize===true){store.transaction(null,()=>({schema:1,scope,revision:0,binding:seal,rows:{},receipts:{}}));storage.setHead(scope+"_binding",{digest:seal});}header();return f();}finally{held=false;}}));}
 function get(key){if(!hex(key))throw Error("V6_NATIVE_CANDIDATE_JOURNAL_KEY");const h=header(),v=store.loadKeys([key]);if(!v||v.state.revision!==h.state.revision)throw Error("V6_NATIVE_CANDIDATE_JOURNAL_RACE");return v.state.rows[key]||null;}
 function put(key,row){
  const phases=["DISPATCHED","ID_OBSERVED","COPY_READBACK","NOT_SENT"];
  if(!hex(key)||!row||row.key!==key||!phases.includes(row.phase)||!hex(row.sourceStructure?.sha256)||!id(row.sourceIdentity?.id)||!ver(row.sourceIdentity?.version)||row.authority!=="PRIVATE_NATIVE_CANDIDATE_ONLY"||row.name!=="V6_SHARED_NATIVE_"+key)throw Error("V6_NATIVE_CANDIDATE_JOURNAL_ROW");
  const n=phases.indexOf(row.phase);
  if((n===0||n===3)&&("objectId" in row||"destinationVersion" in row||"copyStructure" in row)||[1,2].includes(n)&&(!id(row.objectId)||[row.sourceIdentity.id,b.rootId,b.folderId,b.journalFolderId].includes(row.objectId))||n===1&&("destinationVersion" in row||"copyStructure" in row)||n===2&&(!ver(row.destinationVersion)||!hex(row.copyStructure?.sha256)||typeof row.sourceCurrentAtReadback!=="boolean")||n===3&&row.notSentReason!=="PRE_CALL_RECHECK_FAILED"||n!==3&&"notSentReason" in row)throw Error("V6_NATIVE_CANDIDATE_JOURNAL_PHASE");
  const h=header(),old=get(key),base=r=>{const x={...r};for(const k of ["phase","objectId","destinationVersion","copyStructure","sourceCurrentAtReadback","notSentReason"])delete x[k];return x;};
  if(!old&&n!==0||old&&(!same(base(old),base(row))||!(old.phase===row.phase||old.phase==="DISPATCHED"&&["ID_OBSERVED","NOT_SENT"].includes(row.phase)||old.phase==="ID_OBSERVED"&&row.phase==="COPY_READBACK")||old.objectId&&old.objectId!==row.objectId||["COPY_READBACK","NOT_SENT"].includes(old.phase)&&!same(old,row)))throw Error("V6_NATIVE_CANDIDATE_JOURNAL_IMMUTABLE");
  if(old&&same(old,row))return;
  store.transactionKeys(h.state.revision,[key],s=>{s.rows[key]=row;s.revision++;return s;});
  if(!same(get(key),row))throw Error("V6_NATIVE_CANDIDATE_JOURNAL_READBACK");
 }
 return {lock,get,put};
}
function v6NativeCopyCandidateStep(S,io,b,j){
 const id=v6SharedFileId,hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),ver=x=>typeof x==="string"&&/^[0-9]{1,40}$/.test(x),same=(a,z)=>S.canonical(a)===S.canonical(z),m=v6NativeCopyCandidateApproval(S,j);
 if(!b||b.scope!=="PRIVATE_ISOLATED"||b.approved!==true||![b.writerId,b.rootId,b.folderId,b.journalFolderId].every(id)||new Set([b.rootId,b.folderId,b.journalFolderId,m.id]).size!==4)throw Error("V6_NATIVE_CANDIDATE_BINDING");
 const key=io.digestText(S.canonical(["V6_NATIVE_CANDIDATE",b.writerId,b.rootId,b.folderId,m.id,m.version])),name="V6_SHARED_NATIVE_"+key,authority="PRIVATE_NATIVE_CANDIDATE_ONLY";
 if(!hex(key))throw Error("V6_NATIVE_CANDIDATE_KEY");
 const out=(status,x={})=>({status,overall:"PARTIAL",authority,publicAuthorized:false,canonSelected:false,nativeBundleComplete:false,attachmentsVerified:false,revisionHistoryVerified:false,renderVerified:false,sourceRetained:true,...x});
 function allowed(){return io.current()===true&&io.checkBinding(b)===true&&io.authorize(j)===true;}
 const access=e=>!e?.v5Deferred&&[403,404].includes(Number(e?.httpStatus||e?.statusCode||e?.code));
 function observe(){
  if(!allowed())return null;
  const snap=io.snapshot(j);let meta;
  try{meta=io.meta(m.id);}catch(e){if(access(e))return null;throw e;}
  if(io.managed(meta)||!allowed())return null;
  return v6NativeCopyCandidateObservation(S,j,snap,meta,j.sourceScope==="OWNER_ONLY"?io.ownerOnly(m.id):false);
 }
 function candidates(){
  const r=io.find(key,b);
  if(!r||r.complete!==true||!Array.isArray(r.items)||r.items.length>1)return null;
  if(r.items.some(x=>!id(x?.id)||[b.rootId,b.folderId,b.journalFolderId,m.id].includes(x.id)))throw Error("V6_NATIVE_CANDIDATE_FOUND_ID");
  return r.items;
 }
 function getStructure(meta){
  const data=io.structure(meta);
  return v6NativeCopyCandidateStructure(meta,data,io.digestText);
 }
 function target(k){
  if(!allowed())return null;
  let t;try{t=io.meta(k);}catch(e){if(access(e))return null;throw e;}
  if(!t||t.id!==k||t.name!==name||t.mime!==m.mime||!ver(t.version)||t.ownedByMe!==true||t.shared!==false||t.trashed!==false||t.driveId||!same(t.parents,[b.folderId])||t.appProperties?.novelV6Writer!==b.writerId||t.appProperties?.novelV6NativeCandidate!==key||io.ownerOnly(k)!==true)return null;
  return t;
 }
 return io.lock(()=>{
  if(!allowed())return out("NATIVE_CANDIDATE_APPROVAL_REVIEW");
  let prior=io.get(key);
  if(prior&&(prior.key!==key||prior.name!==name||prior.authority!==authority||!same(prior.sourceIdentity,m)||prior.sourceScope!==j.sourceScope||!["DISPATCHED","ID_OBSERVED","COPY_READBACK","NOT_SENT"].includes(prior.phase)||!hex(prior.sourceStructure?.sha256)))throw Error("V6_NATIVE_CANDIDATE_INTENT_MISMATCH");
  if(prior?.phase==="NOT_SENT")return out("NATIVE_CANDIDATE_NOT_SENT_REVIEW");
  let initial=observe();
  if(!prior){
   if(!initial)return out("NATIVE_CANDIDATE_SOURCE_REVIEW");
   let proof;try{proof=getStructure(m);}catch(e){if(access(e))return out("NATIVE_CANDIDATE_STRUCTURE_ACCESS_REVIEW");throw e;}
   if(!same(initial,observe()))return out("NATIVE_CANDIDATE_SOURCE_CHANGED");
   const list=candidates();if(!list||list.length)return out("NATIVE_CANDIDATE_UNBOUND_OR_COLLISION_REVIEW");
   io.reserve();
   if(!same(initial,observe()))return out("NATIVE_CANDIDATE_SOURCE_CHANGED");
   const again=candidates();if(!again||again.length)return out("NATIVE_CANDIDATE_UNBOUND_OR_COLLISION_REVIEW");
   prior={key,name,authority,sourceIdentity:m,sourceScope:j.sourceScope,sourceStructure:proof,sourceObservation:initial,phase:"DISPATCHED"};
   io.put(key,prior);if(!same(io.get(key),prior))throw Error("V6_NATIVE_CANDIDATE_INTENT_READBACK");
   if(!same(initial,observe())){
    const stopped={...prior,phase:"NOT_SENT",notSentReason:"PRE_CALL_RECHECK_FAILED"};
    io.put(key,stopped);if(!same(io.get(key),stopped))throw Error("V6_NATIVE_CANDIDATE_NOT_SENT_READBACK");
    return out("NATIVE_CANDIDATE_NOT_SENT_REVIEW");
   }
   // The provider allocates the copy ID. Never call copy again after DISPATCHED.
   const copied=io.copy(m.id,{name,parents:[b.folderId],appProperties:{novelV6Writer:b.writerId,novelV6NativeCandidate:key}});
   if(!copied||!id(copied.id)||[m.id,b.rootId,b.folderId,b.journalFolderId].includes(copied.id))return out("NATIVE_CANDIDATE_COPY_RESPONSE_UNCERTAIN");
   prior={...prior,phase:"ID_OBSERVED",objectId:copied.id};io.put(key,prior);
   if(!same(io.get(key),prior))throw Error("V6_NATIVE_CANDIDATE_ID_READBACK");
  }else if(prior.phase==="DISPATCHED"){
   const list=candidates();
   if(!list||list.length!==1)return out("NATIVE_CANDIDATE_DISPATCH_UNCERTAIN_NO_RETRY");
   prior={...prior,phase:"ID_OBSERVED",objectId:list[0].id};io.put(key,prior);
   if(!same(io.get(key),prior))throw Error("V6_NATIVE_CANDIDATE_ID_READBACK");
  }
  if(!id(prior.objectId)||[m.id,b.rootId,b.folderId,b.journalFolderId].includes(prior.objectId))throw Error("V6_NATIVE_CANDIDATE_INTENT_ID");
  const t=target(prior.objectId);
  if(!t||prior.phase==="COPY_READBACK"&&prior.destinationVersion!==t.version)return out("NATIVE_CANDIDATE_PRIVATE_LOCATION_OR_VERSION_REVIEW",{objectId:prior.objectId});
  let proof;try{proof=getStructure({id:t.id,mime:t.mime,...(prior.sourceStructure.docsViewMode?{docsViewMode:prior.sourceStructure.docsViewMode}:{})});}catch(e){if(access(e))return out("NATIVE_CANDIDATE_COPY_STRUCTURE_ACCESS_REVIEW",{objectId:t.id});throw e;}
  if(!same(t,target(t.id)))return out("NATIVE_CANDIDATE_COPY_CHANGED",{objectId:t.id});
  const now=observe(),current=!!now&&same(prior.sourceObservation,now)&&(!initial||same(initial,now));
  if(prior.phase==="COPY_READBACK"&&!same(prior.copyStructure,proof))return out("NATIVE_CANDIDATE_COPY_STRUCTURE_CHANGED",{objectId:t.id});
  if(prior.phase!=="COPY_READBACK"){
   prior={...prior,phase:"COPY_READBACK",destinationVersion:t.version,copyStructure:proof,sourceCurrentAtReadback:current};
   io.put(key,prior);if(!same(io.get(key),prior))throw Error("V6_NATIVE_CANDIDATE_RECEIPT_READBACK");
  }
  if(!same(t,target(t.id)))return out("NATIVE_CANDIDATE_COPY_CHANGED",{objectId:t.id});
  const last=observe(),stable=current&&!!last&&same(now,last)&&prior.sourceCurrentAtReadback===true,match=proof.sha256===prior.sourceStructure.sha256;
  return out(!stable?"NATIVE_CANDIDATE_SOURCE_VERSION_UNVERIFIED":!match?"NATIVE_CANDIDATE_STRUCTURE_DIFFERENCE_REVIEW":"NATIVE_CANDIDATE_STRUCTURE_MATCH",{objectId:t.id,destinationVersion:t.version,nativeCopyLocationVerified:true,privateStructureReadbackVerified:true,apiStructureMatch:match,currentSourceVerified:stable&&match,nativeOriginalVerified:false,sourceStructure:prior.sourceStructure,copyStructure:proof});
 });
}
function testV6NativeCopyCandidate(S){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},fail=f=>{try{f();return false;}catch(e){return true;}},clone=x=>JSON.parse(JSON.stringify(x)),digest=s=>{let a=2166136261,b=5381;for(let i=0;i<s.length;i++){a=Math.imul(a^s.charCodeAt(i),16777619);b=Math.imul(b,33)^s.charCodeAt(i);}return((a>>>0).toString(16).padStart(8,"0")+(b>>>0).toString(16).padStart(8,"0")).repeat(4);};
 const DOC="application/vnd.google-apps.document",SHEET="application/vnd.google-apps.spreadsheet",SLIDE="application/vnd.google-apps.presentation",b={writerId:"writer",rootId:"root",folderId:"private",journalFolderId:"journal",approved:true,scope:"PRIVATE_ISOLATED",allowInitialize:true};
 const job={sourceId:"source",sourceVersion:"7",sourceName:"chapter",sourceMime:DOC,sourceParents:[],sourceDriveId:null,sourceScope:"v6_shared_visible",representation:"NATIVE_COPY",privateApproved:true,publicPlacementRequested:false};
 const tab=(id,text)=>({tabProperties:{tabId:id,title:id},documentTab:{body:{content:[{paragraph:{elements:[{textRun:{content:text}}]}}]}}});
 const structure=(id,mime)=>mime===DOC?{documentId:id,title:id,tabs:[{...tab("tabA","第一分頁\n"),childTabs:[tab("tabB","第二分頁\n")]}]}:mime===SHEET?{spreadsheetId:id,spreadsheetUrl:"https://example.invalid/"+id,properties:{title:id,locale:"en_US"},sheets:[{properties:{sheetId:0,sheetType:"GRID",title:"A"},data:[{rowData:[{values:[{userEnteredValue:{formulaValue:"=1+1"},effectiveValue:{numberValue:2}}]}]}]}]}:{presentationId:id,title:id,pageSize:{width:{magnitude:720,unit:"PT"}},slides:[{objectId:"page",pageElements:[{objectId:"element",shape:{text:{textElements:[{textRun:{content:"slide"}}]}}}]}]};
 function fixture(j=job){
  const f={heads:new Map(),objects:new Map(),dest:new Map(),seq:0,copies:0,reads:0,locked:false,approved:true,current:true,bound:true,managed:false,complete:true,owner:true,sourceAccess:true,findComplete:true,failCopy:false,hook:null,copyHook:null,targetHook:null};
  f.storage={digest,lock:fn=>{if(f.locked)throw Error("nested");f.locked=true;try{return fn();}finally{f.locked=false;}},head:k=>f.heads.get(k)||null,setHead:(k,v)=>f.heads.set(k,clone(v)),put:(s,v)=>{const id="o"+(++f.seq);f.objects.set(id,v);return id;},get:k=>f.objects.get(k)};
  f.meta={...v6SharedPreservationApprovalIdentity(j),ownedByMe:j.sourceScope==="OWNER_ONLY",shared:j.sourceScope!=="OWNER_ONLY",trashed:false,canCopy:true,canDownload:false,appProperties:{}};
  f.row={...v6SharedPreservationApprovalIdentity(j),epoch:"e",status:"DISCOVERED_UNCLASSIFIED"};
  f.doc=structure(j.sourceId,j.sourceMime);
  f.make=()=>{
   const journal=buildV6NativeCopyCandidateJournal(S,f.storage,b);
   f.io={lock:journal.lock,get:journal.get,put:journal.put,current:()=>f.current,checkBinding:()=>f.bound,authorize:()=>f.approved,managed:()=>f.managed,snapshot:()=>({scope:j.sourceScope,complete:f.complete,epoch:"e",row:f.row}),ownerOnly:()=>f.owner,digestText:digest,reserve:()=>{},meta:k=>{if(k===j.sourceId){if(!f.sourceAccess)throw Object.assign(Error("denied"),{httpStatus:403});return clone(f.meta);}return f.dest.has(k)?clone(f.dest.get(k).meta):null;},structure:m=>{f.reads++;if(m.id===j.sourceId){if(f.hook)f.hook();return clone(f.doc);}if(f.targetHook)f.targetHook();return clone(f.dest.get(m.id).doc);},find:(key)=>({complete:f.findComplete,items:[...f.dest.values()].filter(x=>x.meta.appProperties.novelV6NativeCandidate===key).map(x=>({id:x.meta.id}))}),copy:(id,p)=>{f.copies++;const k="copied"+f.copies;f.dest.set(k,{meta:{...p,id:k,mime:j.sourceMime,version:"1",ownedByMe:true,shared:false,trashed:false},doc:structure(k,j.sourceMime)});if(f.copyHook)f.copyHook(k);if(f.failCopy)throw Error("lost response");return {id:k};}};
   return f.io;
  };
  f.step=()=>v6NativeCopyCandidateStep(S,f.make(),b,j);
  f.records=()=>S.build(f.storage,"v6_shared_native_copy").load()?.state.rows||{};
  return f;
 }
 let f=fixture(),r=f.step();
 ok("direct shared reader with canCopy and no canDownload",r.status==="NATIVE_CANDIDATE_STRUCTURE_MATCH"&&r.currentSourceVerified&&r.nativeCopyLocationVerified&&f.copies===1&&!r.nativeOriginalVerified);
 ok("no claim for attachments revisions render or public",!r.attachmentsVerified&&!r.revisionHistoryVerified&&!r.renderVerified&&!r.publicAuthorized&&!r.nativeBundleComplete);
 ok("native copy uses provider ID and exact receipt",Object.values(f.records())[0].objectId==="copied1"&&Object.values(f.records())[0].phase==="COPY_READBACK");
 ok("repeat reads same native copy",f.step().currentSourceVerified&&f.copies===1);
 for(const mime of [SHEET,SLIDE]){f=fixture({...job,sourceMime:mime});r=f.step();ok("native format "+mime+" structure matched",r.apiStructureMatch&&r.currentSourceVerified&&f.copies===1);}
 f=fixture({...job,sourceScope:"OWNER_ONLY",sourceParents:["parent"]});ok("owner only independent proof",f.step().currentSourceVerified);
 f=fixture({...job,sourceScope:"OWNER_ONLY",sourceParents:["parent"]});f.owner=false;ok("owner only permission proof required",f.step().status==="NATIVE_CANDIDATE_SOURCE_REVIEW"&&!f.copies);
 f=fixture();f.meta.canCopy=false;ok("provider canCopy required",f.step().status==="NATIVE_CANDIDATE_SOURCE_REVIEW"&&!f.copies&&!f.reads);
 f=fixture();f.approved=false;ok("explicit approval required",f.step().status==="NATIVE_CANDIDATE_APPROVAL_REVIEW"&&!f.copies&&!f.reads);
 f=fixture();f.bound=false;ok("private binding required",f.step().status==="NATIVE_CANDIDATE_APPROVAL_REVIEW"&&!f.copies);
 f=fixture();f.complete=false;ok("complete live inventory required",f.step().status==="NATIVE_CANDIDATE_SOURCE_REVIEW"&&!f.copies);
 f=fixture();f.managed=true;ok("managed artifact rejected",f.step().status==="NATIVE_CANDIDATE_SOURCE_REVIEW"&&!f.copies);
 f=fixture();f.meta.version="8";ok("stale version rejected",f.step().status==="NATIVE_CANDIDATE_SOURCE_REVIEW"&&!f.copies);
 f=fixture();f.meta.parents=["other"];ok("moved source rejected",f.step().status==="NATIVE_CANDIDATE_SOURCE_REVIEW"&&!f.copies);
 f=fixture();f.sourceAccess=false;ok("access loss review",f.step().status==="NATIVE_CANDIDATE_SOURCE_REVIEW"&&!f.copies);
 f=fixture();f.hook=()=>{f.meta.version="8";};ok("source race before dispatch rejected",f.step().status==="NATIVE_CANDIDATE_SOURCE_CHANGED"&&!f.copies);
 f=fixture();f.hook=()=>{f.approved=false;};ok("approval race before dispatch rejected",f.step().status==="NATIVE_CANDIDATE_SOURCE_CHANGED"&&!f.copies);
 f=fixture();f.findComplete=false;ok("incomplete search prevents copy",f.step().status==="NATIVE_CANDIDATE_UNBOUND_OR_COLLISION_REVIEW"&&!f.copies);
 f=fixture();{const original=f.make();const put=original.put;original.put=(k,v)=>{put(k,v);if(v.phase==="DISPATCHED")f.meta.version="8";};r=v6NativeCopyCandidateStep(S,original,b,job);ok("live pre-call rejection durably records known not sent",r.status==="NATIVE_CANDIDATE_NOT_SENT_REVIEW"&&f.copies===0&&Object.values(f.records())[0].phase==="NOT_SENT");f.meta.version="7";ok("known not sent terminal record never auto retries",f.step().status==="NATIVE_CANDIDATE_NOT_SENT_REVIEW"&&f.copies===0);}
 f=fixture();f.failCopy=true;ok("lost response keeps dispatched journal",fail(f.step)&&Object.values(f.records())[0].phase==="DISPATCHED"&&f.copies===1);
 f.failCopy=false;r=f.step();ok("lost response recovered only existing copy",r.currentSourceVerified&&f.copies===1);
 f=fixture();f.failCopy=true;fail(f.step);f.dest.clear();ok("uncertain absent never retries",f.step().status==="NATIVE_CANDIDATE_DISPATCH_UNCERTAIN_NO_RETRY"&&f.copies===1);
 f=fixture();f.failCopy=true;fail(f.step);f.findComplete=false;ok("uncertain incomplete search never retries",f.step().status==="NATIVE_CANDIDATE_DISPATCH_UNCERTAIN_NO_RETRY"&&f.copies===1);
 f=fixture();f.failCopy=true;fail(f.step);const z=clone(f.dest.get("copied1"));z.meta.id="another";f.dest.set("another",z);ok("duplicate candidates held",f.step().status==="NATIVE_CANDIDATE_DISPATCH_UNCERTAIN_NO_RETRY"&&f.copies===1);
 f=fixture();f.copyHook=()=>{f.meta.version="8";};r=f.step();ok("source changes after copy do not claim exact version",r.status==="NATIVE_CANDIDATE_SOURCE_VERSION_UNVERIFIED"&&r.nativeCopyLocationVerified&&!r.currentSourceVerified&&f.copies===1);
 f=fixture();f.failCopy=true;fail(f.step);f.meta.version="8";r=f.step();ok("lost response can recover private ID after source edit without exact-version claim",r.nativeCopyLocationVerified&&!r.currentSourceVerified&&f.copies===1);
 f=fixture();f.copyHook=k=>{f.dest.get(k).meta.shared=true;};ok("unexpected sharing fails private guard but retains ID",f.step().status==="NATIVE_CANDIDATE_PRIVATE_LOCATION_OR_VERSION_REVIEW"&&Object.values(f.records())[0].objectId==="copied1");
 f=fixture();r=f.step();f.dest.get(r.objectId).meta.parents=["other"];ok("moved known copy not recreated",f.step().status==="NATIVE_CANDIDATE_PRIVATE_LOCATION_OR_VERSION_REVIEW"&&f.copies===1);
 f=fixture();r=f.step();f.dest.get(r.objectId).meta.version="2";ok("modified known copy not recreated",f.step().status==="NATIVE_CANDIDATE_PRIVATE_LOCATION_OR_VERSION_REVIEW"&&f.copies===1);
 f=fixture();r=f.step();f.dest.clear();ok("missing known copy not recreated",f.step().status==="NATIVE_CANDIDATE_PRIVATE_LOCATION_OR_VERSION_REVIEW"&&f.copies===1);
 f=fixture();f.copyHook=k=>{f.dest.get(k).doc.tabs[0].childTabs[0].documentTab.body.content[0].paragraph.elements[0].textRun.content="wrong";};r=f.step();ok("nested tab difference detected",r.status==="NATIVE_CANDIDATE_STRUCTURE_DIFFERENCE_REVIEW"&&!r.currentSourceVerified&&f.copies===1);
 f=fixture();f.targetHook=()=>{f.dest.get("copied1").meta.version="2";};ok("destination race prevents readback",f.step().status==="NATIVE_CANDIDATE_COPY_CHANGED");
 f=fixture();r=f.step();f.dest.get(r.objectId).doc.tabs[0].tabProperties.title="altered";ok("same metadata but structure corruption detected on retry",f.step().status==="NATIVE_CANDIDATE_COPY_STRUCTURE_CHANGED");
 const m={id:"source",mime:DOC},d=structure("source",DOC);d.tabs[0].documentTab.inlineObjects={img:{imageProperties:{contentUri:"https://example.invalid/token"}}};
 const evidence=v6NativeCopyCandidateStructure(m,d,digest);ok("attachment presence distinct from byte proof",evidence.attachmentReviewRequired&&!evidence.completeAttachmentProof&&evidence.temporaryUris===1);
 const d2=clone(d);d2.tabs[0].documentTab.inlineObjects.img.imageProperties.contentUri="https://example.invalid/other";ok("temporary URLs do not enter exact structure digest",v6NativeCopyCandidateStructure(m,d2,digest).sha256===evidence.sha256);
 ok("Docs shared viewer missing revisionId may still compare observed structure",v6NativeCopyCandidateStructure(m,structure("source",DOC),digest).tabs===2);
 const sh=structure("source",SHEET),shm={id:"source",mime:SHEET};const changed=clone(sh);changed.sheets[0].data[0].rowData[0].values[0].userEnteredValue.formulaValue="=2";ok("formula mutation detected",v6NativeCopyCandidateStructure(shm,sh,digest).sha256!==v6NativeCopyCandidateStructure(shm,changed,digest).sha256);
 delete changed.sheets[0].data;ok("metadata-only sheet cannot pass grid evidence",fail(()=>v6NativeCopyCandidateStructure(shm,changed,digest)));
 const sl=structure("source",SLIDE),slm={id:"source",mime:SLIDE},sl2=clone(sl);sl2.slides[0].pageElements[0].shape.text.textElements[0].textRun.content="changed";ok("slide text mutation detected",v6NativeCopyCandidateStructure(slm,sl,digest).sha256!==v6NativeCopyCandidateStructure(slm,sl2,digest).sha256);
 ok("incorrect provider file ID refused",fail(()=>v6NativeCopyCandidateStructure(m,structure("wrong",DOC),digest)));
 ok("invalid native MIME or extra route refused",fail(()=>v6NativeCopyCandidateApproval(S,{...job,sourceMime:"text/plain"}))&&fail(()=>v6NativeCopyCandidateApproval(S,{...job,route:"fiction"}))&&v6NativeCopyKind("constructor")===null);
 f=fixture({...job,sourceDriveId:"A",sourceParents:["A"]});r=f.step();ok("cross-corpus same ID and version cannot dispatch a second copy",fail(()=>v6NativeCopyCandidateStep(S,f.make(),b,{...job,sourceDriveId:"A",sourceParents:["A"],sourceScope:"v6_shared_drive_A"}))&&f.copies===1);
 ok("public placement impossible through private job",fail(()=>v6NativeCopyCandidateApproval(S,{...job,publicPlacementRequested:true})));
 const ri=v6NativeCopyCandidateRevisionIndex({revisions:(id,t)=>t===null?{revisions:[],nextPageToken:"p"}:{revisions:[{id:"r1",modifiedTime:"2026-01-01"}]}},"source");
 ok("empty nonterminal revision page followed",ri.apiPagesComplete&&ri.rows.length===1&&ri.providerHistoryMayBeIncomplete&&!ri.revisionContentVerified);
 ok("revision page cap remains incomplete",!v6NativeCopyCandidateRevisionIndex({revisions:()=>({revisions:[],nextPageToken:"p"})},"source",1).apiPagesComplete);
 ok("revision token cycles rejected",fail(()=>v6NativeCopyCandidateRevisionIndex({revisions:()=>({revisions:[],nextPageToken:"p"})},"source")));
 ok("duplicate revision IDs rejected",fail(()=>v6NativeCopyCandidateRevisionIndex({revisions:()=>({revisions:[{id:"r"},{id:"r"}]})},"source")));
 f=fixture();r=f.step();const jr=buildV6NativeCopyCandidateJournal(S,f.storage,b),rec=Object.values(f.records())[0];
 ok("known ID immutable",jr.lock(()=>fail(()=>jr.put(rec.key,{...rec,objectId:"other"}))));
 ok("native journal cannot regress",jr.lock(()=>fail(()=>jr.put(rec.key,{...rec,phase:"DISPATCHED"}))));
 f.heads.delete("v6_shared_native_copy_binding");ok("missing seal cannot bootstrap over journal",fail(f.step));
 return out;
}

/* Fixed API transport. No generated IDs, arbitrary endpoints, external links or redirects. */
function createV6NativeCopyCandidateTransport(s,budget){
 const id=x=>{if(!v6SharedFileId(x))throw Error("V6_NATIVE_TRANSPORT_ID");return encodeURIComponent(x);},root="https://www.googleapis.com/drive/v3/files";
 function get(url){
  const r=budget.call("fetch",()=>s.fetch(url,{method:"get",headers:{Authorization:"Bearer "+s.token()},muteHttpExceptions:true,followRedirects:false})),code=r.getResponseCode();
  budget.http(code,r.getAllHeaders());
  if(code!==200){const e=Error("V6_NATIVE_TRANSPORT_HTTP_"+code);e.httpStatus=code;throw e;}
  if(r.getContent().length>8*1024*1024)throw Error("V6_NATIVE_TRANSPORT_RESPONSE_LIMIT");
  return JSON.parse(r.getContentText());
 }
 function structure(m){
  const k=id(m.id),kind=v6NativeCopyKind(m.mime);
  if(kind==="DOCS"){
   const base="https://docs.googleapis.com/v1/documents/"+k+"?includeTabsContent=true&suggestionsViewMode=",preview="PREVIEW_WITHOUT_SUGGESTIONS";
   if(m.docsViewMode!==undefined&&m.docsViewMode!==preview)throw Error("V6_NATIVE_TRANSPORT_DOCS_VIEW_MODE");
   const readPreview=()=>{const d=get(base+preview);if(d?.suggestionsViewMode!==preview)throw Error("V6_NATIVE_TRANSPORT_DOCS_VIEW_MODE_UNVERIFIED");return d;};
   if(m.docsViewMode===preview)return readPreview();
   try{return get(base+"SUGGESTIONS_INLINE");}
   catch(e){if(e?.v5Deferred||e?.httpStatus!==403)throw e;return readPreview();}
  }
  if(kind==="SHEETS")return get("https://sheets.googleapis.com/v4/spreadsheets/"+k+"?includeGridData=true");
  if(kind==="SLIDES")return get("https://slides.googleapis.com/v1/presentations/"+k);
  throw Error("V6_NATIVE_TRANSPORT_FORMAT");
 }
 function find(key){
  if(typeof key!=="string"||!/^[a-f0-9]{64}$/.test(key))throw Error("V6_NATIVE_TRANSPORT_KEY");
  const q="trashed=false and appProperties has { key='novelV6NativeCandidate' and value='"+key+"' }";
  const x=get(root+"?q="+encodeURIComponent(q)+"&corpora=user&spaces=drive&includeItemsFromAllDrives=true&supportsAllDrives=true&pageSize=2&fields="+encodeURIComponent("nextPageToken,incompleteSearch,files(id)"));
  return {complete:!!x&&(x.incompleteSearch===undefined||x.incompleteSearch===false)&&!x.nextPageToken&&Array.isArray(x.files),items:x?.files};
 }
 function copy(k,p){
  id(k);
  if(!p||Object.keys(p).sort().join(",")!=="appProperties,name,parents"||!/^V6_SHARED_NATIVE_[a-f0-9]{64}$/.test(p.name)||!Array.isArray(p.parents)||p.parents.length!==1||!v6SharedFileId(p.parents[0])||p.parents[0]===k||!p.appProperties||Object.keys(p.appProperties).sort().join(",")!=="novelV6NativeCandidate,novelV6Writer"||!v6SharedFileId(p.appProperties.novelV6Writer)||p.appProperties.novelV6NativeCandidate!==p.name.slice(17))throw Error("V6_NATIVE_TRANSPORT_COPY_GUARD");
  return budget.call("drive",()=>s.copy(p,k,{fields:"id",supportsAllDrives:true}));
 }
 function revisions(k,token){
  if(token!==null&&(typeof token!=="string"||!token||token.length>8192))throw Error("V6_NATIVE_TRANSPORT_REVISION_TOKEN");
  return get(root+"/"+id(k)+"/revisions?pageSize=100&fields="+encodeURIComponent("nextPageToken,revisions(id,modifiedTime,mimeType)")+(token===null?"":"&pageToken="+encodeURIComponent(token)));
 }
 return {structure,find,copy,revisions};
}
function novelV6NativeCopyCandidateTransport_(budget){
 return createV6NativeCopyCandidateTransport({token:()=>ScriptApp.getOAuthToken(),fetch:(url,opts)=>UrlFetchApp.fetch(url,opts),copy:(p,k,o)=>Drive.Files.copy(p,k,o)},budget);
}
function v6NativeCopyCandidateReceiptPage(S,io,b,request){
 const scope="v6_shared_native_copy",hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),same=(a,z)=>S.canonical(a)===S.canonical(z);
 if(!request||!Number.isSafeInteger(request.bucket)||request.bucket<0||request.bucket>15||!Number.isSafeInteger(request.limit)||request.limit<1||request.limit>200||request.after!==null&&!hex(request.after)||request.auditKey!==undefined)throw Error("V6_NATIVE_CANDIDATE_PAGE");
 const ptr=io.head(scope),seal=io.head(scope+"_binding"),expected=io.digest(S.canonical({writerId:b.writerId,rootId:b.rootId,folderId:b.folderId,journalFolderId:b.journalFolderId}));
 if(!ptr&&!seal)return {status:"NATIVE_CANDIDATE_RECEIPTS_NOT_INITIALIZED",overall:"PARTIAL",page:[],nextAfter:null};
 if(!ptr||!seal||seal.digest!==expected)throw Error("V6_NATIVE_CANDIDATE_PAGE_SEAL");
 const pin=io.digest(S.canonical([scope,expected,ptr]));
 if(request.pin!==undefined&&request.pin!==pin||request.after!==null&&request.pin!==pin)throw Error("V6_NATIVE_CANDIDATE_PAGE_PIN");
 const h=S.build(io,scope).loadShard(request.bucket);
 if(!h||!same(h.ptr,ptr)||h.state.binding!==expected)throw Error("V6_NATIVE_CANDIDATE_PAGE_POINTER");
 const keys=Object.keys(h.state.rows).sort().filter(k=>request.after===null||k>request.after),selected=keys.slice(0,request.limit),page=selected.map(k=>{
  const r=h.state.rows[k];
  if(!hex(k)||r?.key!==k||r.authority!=="PRIVATE_NATIVE_CANDIDATE_ONLY"||!["DISPATCHED","ID_OBSERVED","COPY_READBACK","NOT_SENT"].includes(r.phase)||!v6SharedFileId(r.sourceIdentity?.id)||!hex(r.sourceStructure?.sha256)||["ID_OBSERVED","COPY_READBACK"].includes(r.phase)&&!v6SharedFileId(r.objectId)||r.phase==="NOT_SENT"&&(r.notSentReason!=="PRE_CALL_RECHECK_FAILED"||r.objectId!==undefined))throw Error("V6_NATIVE_CANDIDATE_PAGE_ROW");
  return {...r,currentSourceVerified:false,privateStructurePreviouslyRead:r.phase==="COPY_READBACK",publicAuthorized:false,attachmentsVerified:false,revisionHistoryVerified:false,renderVerified:false,nativeBundleComplete:false};
 });
 if(!same(io.head(scope),ptr)||!same(io.head(scope+"_binding"),seal))throw Error("V6_NATIVE_CANDIDATE_PAGE_POINTER");
 return {status:"NATIVE_CANDIDATE_RECEIPT_PAGE",overall:"PARTIAL",pin,revision:h.state.revision,bucket:request.bucket,page,nextAfter:keys.length>selected.length?selected.at(-1):null,freshWholeScope:false};
}
function testV6NativeCandidateTransport(){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},fail=f=>{try{f();return false;}catch(e){return true;}},calls=[],key="a".repeat(64);
 let payload={},code=200,size=2,copy=null;
 const io=createV6NativeCopyCandidateTransport({token:()=>"synthetic",fetch:(u,o)=>{calls.push({u,o});return {getResponseCode:()=>code,getAllHeaders:()=>({}),getContent:()=>({length:size}),getContentText:()=>JSON.stringify(payload)};},copy:(p,k,o)=>{copy={p,k,o};return {id:"copy"};}},{call:(k,f)=>f(),http:()=>{}});
 for(const [mime,expected] of [["document","https://docs.googleapis.com/v1/documents/source?includeTabsContent=true&suggestionsViewMode=SUGGESTIONS_INLINE"],["spreadsheet","https://sheets.googleapis.com/v4/spreadsheets/source?includeGridData=true"],["presentation","https://slides.googleapis.com/v1/presentations/source"]]){
  io.structure({id:"source",mime:"application/vnd.google-apps."+mime});
  ok("fixed "+mime+" API route",calls.at(-1).u===expected&&calls.at(-1).o.followRedirects===false&&calls.at(-1).o.headers.Authorization==="Bearer synthetic");
 }
 payload={files:[],incompleteSearch:false};ok("complete user corpus discovery",io.find(key).complete&&calls.at(-1).u.includes("includeItemsFromAllDrives=true")&&decodeURIComponent(calls.at(-1).u).includes("novelV6NativeCandidate"));
 payload={files:[],nextPageToken:"next"};ok("partial copy search held",!io.find(key).complete);
 payload={files:[],incompleteSearch:true};ok("incomplete provider search held",!io.find(key).complete);
 const req={name:"V6_SHARED_NATIVE_"+key,parents:["private"],appProperties:{novelV6NativeCandidate:key,novelV6Writer:"writer"}};
 ok("provider generates native copy ID",io.copy("source",req).id==="copy"&&copy.o.supportsAllDrives===true&&!Object.prototype.hasOwnProperty.call(copy.p,"id"));
 ok("preallocated ID injection refused",fail(()=>io.copy("source",{...req,id:"reserved"})));
 ok("copy key mismatch refused",fail(()=>io.copy("source",{...req,appProperties:{...req.appProperties,novelV6NativeCandidate:"b".repeat(64)}})));
 payload={revisions:[]};io.revisions("source","a+b/");ok("revision cursor encoded",calls.at(-1).u.endsWith("pageToken=a%2Bb%2F"));
 ok("arbitrary endpoint or id refused",fail(()=>io.structure({id:"../../x",mime:"application/vnd.google-apps.document"}))&&fail(()=>io.structure({id:"source",mime:"text/plain"})));
 code=403;let denied=false;try{io.structure({id:"source",mime:"application/vnd.google-apps.document"});}catch(e){denied=e.httpStatus===403;}ok("provider denial stays error",denied);code=200;
 const fallbackCalls=[],preview="PREVIEW_WITHOUT_SUGGESTIONS",DOC="application/vnd.google-apps.document";let fallbackCode=403,previewMode=preview,quota=false;
 const fallback=createV6NativeCopyCandidateTransport({token:()=>"synthetic",fetch:(u,o)=>{fallbackCalls.push(u);if(quota)throw Object.assign(Error("quota"),{v5Deferred:true});return {getResponseCode:()=>u.endsWith(preview)?200:fallbackCode,getAllHeaders:()=>({}),getContent:()=>({length:2}),getContentText:()=>JSON.stringify({documentId:"source",suggestionsViewMode:previewMode,tabs:[{tabProperties:{tabId:"tab"},documentTab:{body:{content:[]}}}]})};}},{call:(k,f)=>f(),http:()=>{}});
 const doc=fallback.structure({id:"source",mime:DOC});ok("403 inline reader falls back only to verified base preview",doc.suggestionsViewMode===preview&&fallbackCalls.length===2&&fallbackCalls[0].endsWith("SUGGESTIONS_INLINE")&&fallbackCalls[1].endsWith(preview));
 const proof=v6NativeCopyCandidateStructure({id:"source",mime:DOC},doc,s=>"a".repeat(64));ok("preview proof records actual visibility mode",proof.docsViewMode===preview&&!proof.completeAttachmentProof);
 fallbackCalls.length=0;fallback.structure({id:"source",mime:DOC,docsViewMode:preview});ok("matching copy read uses exact source preview mode",fallbackCalls.length===1&&fallbackCalls[0].endsWith(preview));
 fallbackCode=404;fallbackCalls.length=0;ok("404 does not trigger fallback",fail(()=>fallback.structure({id:"source",mime:DOC}))&&fallbackCalls.length===1);
 quota=true;fallbackCalls.length=0;ok("quota deferral does not trigger fallback",fail(()=>fallback.structure({id:"source",mime:DOC}))&&fallbackCalls.length===1);quota=false;fallbackCode=403;previewMode="UNREPORTED";
 ok("unverified preview mode not accepted",fail(()=>fallback.structure({id:"source",mime:DOC})));
 ok("arbitrary suggestions view mode rejected",fail(()=>fallback.structure({id:"source",mime:DOC,docsViewMode:"PREVIEW_SUGGESTIONS_ACCEPTED"})));
 size=9*1024*1024;
 ok("bounded response before parse",fail(()=>io.structure({id:"source",mime:"application/vnd.google-apps.document"})));
 return out;
}

function testV6NativeCandidateArtifact(S){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},fail=f=>{try{f();return false;}catch(e){return true;}},clone=x=>JSON.parse(JSON.stringify(x)),digest=s=>{let a=2166136261,b=5381;for(let i=0;i<s.length;i++){a=Math.imul(a^s.charCodeAt(i),16777619);b=Math.imul(b,33)^s.charCodeAt(i);}return((a>>>0).toString(16).padStart(8,"0")+(b>>>0).toString(16).padStart(8,"0")).repeat(4);};
 const heads=new Map(),objects=new Map();let seq=0;
 const storage={digest,lock:f=>f(),head:k=>heads.get(k)||null,setHead:(k,v)=>heads.set(k,clone(v)),put:(s,v)=>{const id="o"+(++seq);objects.set(id,v);return id;},get:k=>objects.get(k)};
 const b={writerId:"writer",rootId:"root",folderId:"private",journalFolderId:"journal",allowInitialize:true},cfg={writerId:b.writerId,rootId:b.rootId,v6TransferBinding:b},env={privateFolder:()=>true,io:()=>storage},key="a".repeat(64),m={id:"source",version:"7",name:"chapter",mime:"application/vnd.google-apps.document",parents:[],driveId:null},row={key,name:"V6_SHARED_NATIVE_"+key,authority:"PRIVATE_NATIVE_CANDIDATE_ONLY",sourceIdentity:m,sourceScope:"v6_shared_visible",sourceStructure:{sha256:"b".repeat(64)},sourceObservation:{identity:m},phase:"DISPATCHED"};
 buildV6TransferJournal(S,storage,b).lock(()=>{});
 const before=readV6ArtifactBindings(S,cfg,env,true),j=buildV6NativeCopyCandidateJournal(S,storage,b);
 j.lock(()=>j.put(key,row));
 ok("journal appearance invalidates prior absence snapshot",fail(before.recheck));
 const a=readV6ArtifactBindings(S,cfg,env,true);
 ok("unknown native copy blocks claim freshness and index",a.artifactView.sharedNativePending===1&&fail(()=>verifyV6ClaimFreshness({},null,null,a.artifactView))&&fail(()=>buildV6ClaimIndex(null,null,null,null,null,a.artifactView)));
 ok("separate sealed shared native pin",a.catalogPins.sharedNative.scope==="v6_shared_native_copy"&&a.verified.sharedNative.verifiedBinding);
 const policy="c".repeat(64),head="d".repeat(40),ip={inventory:{id:"inv",sha256:"e".repeat(64)},epoch:"epoch",artifactPins:{transfer:a.catalogPins.transfer,placement:{scope:"v6_placement_intents",seal:"f".repeat(64),ptr:{id:"placement",sha256:"1".repeat(64)}}}},id2={...ip,artifactPins:{...ip.artifactPins,sharedNative:a.catalogPins.sharedNative}};
 ok("new native journal invalidates exact and reusable catalog pins",v6FreshCatalogPin(S,storage,ip,policy,head)!==v6FreshCatalogPin(S,storage,id2,policy,head)&&v6FreshCatalogReusePin(S,storage,ip,policy,head,Array(16).fill("a".repeat(64)))!==v6FreshCatalogReusePin(S,storage,id2,policy,head,Array(16).fill("a".repeat(64))));
 ok("new native journal invalidates delta route pin",v6DeltaRoutePolicyPin(S,storage,{ledger:{epoch:"epoch"},catalogIdentity:ip,binding:b},policy)!==v6DeltaRoutePolicyPin(S,storage,{ledger:{epoch:"epoch"},catalogIdentity:id2,binding:b},policy));
 j.lock(()=>j.put(key,{...row,phase:"ID_OBSERVED",objectId:"copy"}));
 ok("ID observation invalidates pending snapshot",fail(a.recheck));
 const v=readV6ArtifactBindings(S,cfg,env,true),core=createRuleCore(),moved={id:"copy",name:"renamed",mime:m.mime,version:"9",parents:["outside"],originMeta:{tags:{}}};
 ok("known native copy excluded even when moved and tags stripped",v.artifactView.sharedNativePending===0&&core.managedArtifact(moved,v.artifactView)?.status==="MANAGED_ARTIFACT_REVIEW"&&!v.artifactView.receipts.copy);
 ok("unrecorded tagged native copy is managed",core.managedArtifact({...moved,id:"other",originMeta:{tags:{novelV6NativeCandidate:key}}},null)?.status==="MANAGED_ARTIFACT_REVIEW");
 const census=createRuleInventory(NovelV5Drive,NovelRuleUpgrade),conf={folderId:"inventory",writerId:b.writerId,rootId:b.rootId,ownerApproved:true,mode:"RULE_METADATA_ONLY",pageSize:100,verifiedArtifactBindings:v.verified},checkpoint={id:"ck",name:"NOVEL_V5_PRIVATE_CHECKPOINT",mimeType:"application/json",ownedByMe:true,shared:false,trashed:false,parents:[b.journalFolderId],appProperties:{novelV5Writer:b.writerId,novelV5Scope:"v6_shared_native_copy"}};
 ok("checkpoint exclusion requires exact bound private identity",census.checkpoint(checkpoint,conf)&&!census.checkpoint({...checkpoint,shared:true},conf)&&!census.checkpoint({...checkpoint,parents:["outside"]},conf));
 const page=v6NativeCopyCandidateReceiptPage(S,storage,b,{bucket:10,limit:200,after:null});
 let found=null;for(let i=0;i<16;i++){const r=v6NativeCopyCandidateReceiptPage(S,storage,b,{bucket:i,limit:200,after:null});if(r.page.length)found=r;}
 ok("private receipt shows historical ID without live or complete proof",!!found&&found.page[0].objectId==="copy"&&!found.page[0].currentSourceVerified&&!found.page[0].nativeBundleComplete);
 j.lock(()=>j.put(key,{...row,phase:"COPY_READBACK",objectId:"copy",destinationVersion:"1",copyStructure:{sha256:"b".repeat(64)},sourceCurrentAtReadback:true}));
 ok("private review pin invalidated by readback transition",fail(()=>v6NativeCopyCandidateReceiptPage(S,storage,b,{bucket:found.bucket,limit:200,after:null,pin:found.pin})));
 const stoppedKey="2".repeat(64),stopped={...row,key:stoppedKey,name:"V6_SHARED_NATIVE_"+stoppedKey,sourceIdentity:{...m,id:"source2"},phase:"DISPATCHED"};
 j.lock(()=>{j.put(stoppedKey,stopped);j.put(stoppedKey,{...stopped,phase:"NOT_SENT",notSentReason:"PRE_CALL_RECHECK_FAILED"});});
 const stoppedView=readV6ArtifactBindings(S,cfg,env,true);ok("proven not-sent row does not block claim and has no artifact ID",stoppedView.artifactView.sharedNativePending===0&&Object.keys(stoppedView.artifactView.sharedNativeReceipts).length===1);
 ok("not-sent row cannot be altered to observed ID",j.lock(()=>fail(()=>j.put(stoppedKey,{...stopped,phase:"ID_OBSERVED",objectId:"madeUp"}))));
 heads.delete("v6_shared_native_copy_binding");ok("missing seal refuses artifact view",fail(()=>readV6ArtifactBindings(S,cfg,env,true)));
 return out;
}


/* novel_sync_v6/shared_native_evidence.gs */
/* Explicit shared Docs evidence jobs. Reuses the private shared blob journal,
 * never a public stage. Provider-rendered image bytes are not original uploads.
 * Revision index completeness is API pagination only, not full history. */
function v6SharedEvidenceKind(k){return ["DOCS_STRUCTURE","DOCS_IMAGE","DOCS_REVISION_INDEX","DOCS_REVISION_DOCX"].includes(k);}
function v6SharedEvidenceItem(kind,item){
 if(!v6SharedEvidenceKind(kind))return false;
 if(kind==="DOCS_STRUCTURE"||kind==="DOCS_REVISION_INDEX")return item===undefined||item==="";
 if(kind==="DOCS_REVISION_DOCX")return v6SharedFileId(item);
 if(typeof item!=="string"||item.length>4096)return false;
 try{const p=JSON.parse(item);return Array.isArray(p)&&p.length>3&&p.length<=101&&p.every(x=>typeof x==="string"&&x.length<=1024)&&JSON.stringify(p)===item&&p.at(-1)==="contentUri"&&p.at(-2)==="imageProperties"&&p.some(x=>x==="inlineObjects"||x==="positionedObjects");}catch(e){return false;}
}
function v6SharedEvidenceMime(kind,mime){
 const map={DOCS_STRUCTURE:["application/json"],DOCS_REVISION_INDEX:["application/json"],DOCS_REVISION_DOCX:["application/vnd.openxmlformats-officedocument.wordprocessingml.document"],DOCS_IMAGE:["image/png","image/jpeg","image/gif","image/webp"]};
 return Object.prototype.hasOwnProperty.call(map,kind)&&map[kind].includes(mime);
}
function v6SharedEvidenceExt(mime){return ({"application/json":"json","application/vnd.openxmlformats-officedocument.wordprocessingml.document":"docx","image/png":"png","image/jpeg":"jpg","image/gif":"gif","image/webp":"webp"})[mime];}
function v6SharedEvidenceKey(S,digest,b,j){
 return digest(S.canonical(["V6_SHARED_DOCS_EVIDENCE",b.writerId,b.rootId,b.folderId,j.sourceId,j.sourceVersion,j.representation,j.item||""]));
}
function v6SharedEvidenceRecordValid(S,b,r){
 const hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),m=v6SharedPreservationIdentity(r?.sourceIdentity),ext=v6SharedEvidenceExt(r.mime);
 if(!r||!hex(r.key)||r.sourceId!==m.id||r.sourceVersion!==m.version||m.mime!=="application/vnd.google-apps.document"||!v6SharedPreservationScope(m,r.sourceScope)||r.sourceScope==="OWNER_ONLY"||r.authority!=="SHARED_PRIVATE_PRESERVATION_ONLY"||!["WRITE_INTENT","PRIVATE_VERIFIED"].includes(r.status)||!v6SharedEvidenceItem(r.representation,r.item)||!v6SharedEvidenceMime(r.representation,r.mime)||r.name!=="V6_SHARED_EVIDENCE_"+r.key+"."+ext||r.path!=="PRIVATE_SHARED/"+m.id+"/"+m.version+"/EVIDENCE/"+r.representation+"_"+r.key+"."+ext||!v6SharedFileId(r.objectId)||[m.id,b.rootId,b.folderId,b.journalFolderId].includes(r.objectId)||!hex(r.sha256)||!Number.isSafeInteger(r.bytes)||r.bytes<1||r.bytes>8*1024*1024||!r.summary||S.canonical(r.summary).length>131072||r.status==="PRIVATE_VERIFIED"&&!/^[0-9]{1,40}$/.test(r.destinationVersion||""))return false;
 return true;
}
function v6SharedEvidenceRead(S,io,j,m,max){
 const kind=j.representation,item=j.item||"",DOCX="application/vnd.openxmlformats-officedocument.wordprocessingml.document",out=(status,more={})=>({status,...more});
 let bytes,mime,summary;
 if(kind==="DOCS_STRUCTURE"||kind==="DOCS_IMAGE"){
  const doc=io.structure(m),proof=v6NativeCopyCandidateStructure(m,doc,io.digestText),plan=v6NativeEvidencePlan(doc,true);
  // No provider content capability URI in the persisted JSON or summary.
  summary={structureSha256:proof.sha256,docsRevision:typeof doc.revisionId==="string"&&doc.revisionId?doc.revisionId:null,apiTabs:proof.tabs,docsViewMode:["SUGGESTIONS_INLINE","PREVIEW_WITHOUT_SUGGESTIONS","PREVIEW_SUGGESTIONS_ACCEPTED"].includes(doc.suggestionsViewMode)?doc.suggestionsViewMode:"UNREPORTED",suggestionHistoryVerified:false};
  if(kind==="DOCS_STRUCTURE"){
   summary={...summary,imageLocators:plan.images.map(x=>x.locator),unresolved:plan.unresolved,representation:"SANITIZED_ALL_TABS_API_JSON_NOT_RENDER_OR_NATIVE_HISTORY"};
   mime="application/json";bytes=io.encode(S.canonical(plan.sanitized));
  }else{
   const images=plan.images.filter(x=>x.locator===item);
   if(images.length!==1||!v6NativeEvidenceImageUrl(images[0].uri))return out("SHARED_EVIDENCE_IMAGE_URI_REVIEW");
   const image=io.image(images[0].uri,max);
   if(!image||!v6SharedEvidenceMime(kind,image.mime)||!image.bytes||v6ImageSignature(image.bytes,image.mime)!==true)return out("SHARED_EVIDENCE_IMAGE_FORMAT_REVIEW");
   mime=image.mime;bytes=image.bytes;summary={...summary,locator:item,representation:"DOCS_RENDERED_IMAGE_NOT_ORIGINAL_UPLOAD",signatureVerified:true};
  }
 }else if(kind==="DOCS_REVISION_INDEX"){
  const index=v6NativeCopyCandidateRevisionIndex(io,m.id);
  if(index.apiPagesComplete!==true)return out("SHARED_EVIDENCE_REVISION_PAGES_REVIEW");
  summary={revisionIds:index.rows.map(r=>r.id),apiPagesComplete:true,providerHistoryMayBeIncomplete:true,revisionContentVerified:false};
  mime="application/json";bytes=io.encode(S.canonical({sourceId:m.id,sourceVersion:m.version,...index}));
 }else if(kind==="DOCS_REVISION_DOCX"){
  const revision=io.revision(m.id,item),url=revision?.exportLinks?.[DOCX];
  if(!revision||revision.id!==item||!v6NativeRevisionUrl(url,m.id,item))return out("SHARED_EVIDENCE_REVISION_LINK_REVIEW");
  bytes=io.revisionBytes(url,m.id,item,max);mime=DOCX;
  if(!bytes||bytes.length<4||[80,75,3,4].some((v,i)=>(bytes[i]&255)!==v))return out("SHARED_EVIDENCE_REVISION_FORMAT_REVIEW");
  summary={revisionId:item,representation:"AVAILABLE_REVISION_DOCX_EXPORT_NOT_NATIVE_HISTORY",providerHistoryMayBeIncomplete:true};
 }else throw Error("V6_SHARED_EVIDENCE_KIND");
 if(!bytes||!Number.isSafeInteger(bytes.length)||bytes.length<1||bytes.length>max||S.canonical(summary).length>131072)return out("SHARED_EVIDENCE_SIZE_REVIEW");
 const sha256=io.digestBytes(bytes);if(!/^[a-f0-9]{64}$/.test(sha256))throw Error("V6_SHARED_EVIDENCE_HASH");
 if(kind==="DOCS_IMAGE"||kind==="DOCS_REVISION_DOCX"){
  const d=io.auditBinary(bytes,mime);
  if(!d||d.authority!=="PRIVATE_DIAGNOSTIC_ONLY"||d.complete!==false||d.sha256!==sha256||d.bytes!==bytes.length||d.mime!==mime||typeof d.status!=="string"||!/^[A-Z][A-Z0-9_]{0,79}$/.test(d.status))throw Error("V6_SHARED_EVIDENCE_BINARY_DIAGNOSTIC");
  summary.binaryDiagnostic={status:d.status,sha256,bytes:bytes.length,mime,complete:false,crcVerified:d.crcVerified===true,signatureVerified:d.signatureVerified===true};
 }
 return out("SHARED_EVIDENCE_CAPTURED",{bytes,mime,summary,sha256});
}
function v6SharedNativeEvidenceStep(S,io,b,j){
 const same=(a,z)=>S.canonical(a)===S.canonical(z),m=v6SharedPreservationApprovalIdentity(j),item=j.item||"",kind=j.representation,out=(status,extra={})=>({status,overall:"PARTIAL",authority:"SHARED_PRIVATE_PRESERVATION_ONLY",publicAuthorized:false,canonSelected:false,nativeOriginalVerified:false,nativeBundleComplete:false,attachmentsVerified:false,revisionHistoryVerified:false,renderVerified:false,...extra});
 if(!b||b.approved!==true||b.scope!=="PRIVATE_ISOLATED"||![b.writerId,b.rootId,b.folderId,b.journalFolderId].every(v6SharedFileId)||new Set([b.rootId,b.folderId,b.journalFolderId,m.id]).size!==4||!Number.isSafeInteger(b.maxBytes)||b.maxBytes<1||b.maxBytes>20*1024*1024||j.privateApproved!==true||j.publicPlacementRequested!==false||m.mime!=="application/vnd.google-apps.document"||!v6SharedPreservationScope(m,j.sourceScope)||j.sourceScope==="OWNER_ONLY"||!v6SharedEvidenceItem(kind,j.item))throw Error("V6_SHARED_EVIDENCE_APPROVAL");
 const max=Math.min(b.maxBytes,8*1024*1024),key=v6SharedEvidenceKey(S,io.digestText,b,j);
 if(!/^[a-f0-9]{64}$/.test(key))throw Error("V6_SHARED_EVIDENCE_KEY");
 const access=e=>!e?.v5Deferred&&[403,404].includes(Number(e?.httpStatus||e?.statusCode||e?.code));
 function allowed(){return io.current()===true&&io.checkBinding(b)===true&&io.authorize(j)===true;}
 function observe(){
  if(!allowed())return null;const snap=io.snapshot(j);let meta;
  try{meta=io.meta(m.id);}catch(e){if(access(e))return null;throw e;}
  if(io.managed(meta)||!allowed())return null;
  return v6SharedPreservationObservation(S,j,snap,meta);
 }
 function target(r){
  if(!allowed())throw Error("V6_SHARED_EVIDENCE_CONTROL_CHANGED");
  const o=io.readPrivate(r.objectId,b);
  if(o===null)return null;const t=o?.meta;
  if(!t||t.id!==r.objectId||t.name!==r.name||t.mime!==r.mime||!/^[0-9]{1,40}$/.test(t.version||"")||t.ownedByMe!==true||t.shared!==false||t.trashed!==false||t.driveId||!same(t.parents,[b.folderId])||t.appProperties?.novelV6Writer!==b.writerId||t.appProperties?.novelV6Intent!==key||io.ownerOnly(t.id)!==true||!o.bytes||o.bytes.length!==r.bytes||io.digestBytes(o.bytes)!==r.sha256||r.status==="PRIVATE_VERIFIED"&&r.destinationVersion!==t.version)throw Error("V6_SHARED_EVIDENCE_READBACK_MISMATCH");
  return t;
 }
 function finish(r,t,first,recovered){
  if(!allowed())throw Error("V6_SHARED_EVIDENCE_CONTROL_CHANGED");
  const next={...r,status:"PRIVATE_VERIFIED",destinationVersion:t.version};io.putJournal(key,next);
  if(!same(io.getJournal(key),next))throw Error("V6_SHARED_EVIDENCE_RECEIPT_READBACK");
  const last=observe(),currentSourceVerified=!!last&&same(first,last);
  return out(currentSourceVerified?"SHARED_EVIDENCE_PRIVATE_VERIFIED":"SHARED_EVIDENCE_HISTORICAL_REVIEW",{key,objectId:next.objectId,representation:kind,privateReadbackVerified:true,currentSourceVerified,recovered,receipt:next});
 }
 return io.lock(()=>{
  const first=observe();if(!first)return out("SHARED_EVIDENCE_SOURCE_REVIEW");
  let prior=io.getJournal(key);
  if(prior){
   if(!v6SharedEvidenceRecordValid(S,b,prior)||prior.key!==key||!same(prior.sourceIdentity,m)||prior.sourceScope!==j.sourceScope||prior.representation!==kind||prior.item!==item||prior.bytes>max)throw Error("V6_SHARED_EVIDENCE_INTENT_MISMATCH");
   const t=target(prior);if(t)return finish(prior,t,first,true);
   if(prior.status==="PRIVATE_VERIFIED")throw Error("V6_SHARED_EVIDENCE_VERIFIED_MISSING");
  }
  io.reserve("SOURCE_READ");let data;
  try{data=v6SharedEvidenceRead(S,io,j,m,max);}catch(e){if(access(e))return out("SHARED_EVIDENCE_ACCESS_REVIEW");throw e;}
  if(data.status!=="SHARED_EVIDENCE_CAPTURED")return out(data.status);
  if(!same(first,observe()))return out("SHARED_EVIDENCE_SOURCE_CHANGED");
  const {bytes,mime,summary,sha256}=data,ext=v6SharedEvidenceExt(mime);
  if(prior&&(prior.mime!==mime||prior.sha256!==sha256||prior.bytes!==bytes.length||!same(prior.summary,summary)))return out("SHARED_EVIDENCE_INTENT_BYTES_CHANGED_REVIEW");
  if(!prior){
   const objectId=io.allocateId(b);
   prior={key,sourceId:m.id,sourceVersion:m.version,sourceIdentity:m,sourceScope:j.sourceScope,representation:kind,item,mime,path:"PRIVATE_SHARED/"+m.id+"/"+m.version+"/EVIDENCE/"+kind+"_"+key+"."+ext,name:"V6_SHARED_EVIDENCE_"+key+"."+ext,authority:"SHARED_PRIVATE_PRESERVATION_ONLY",objectId,sha256,bytes:bytes.length,summary,status:"WRITE_INTENT"};
   if(!v6SharedEvidenceRecordValid(S,b,prior))throw Error("V6_SHARED_EVIDENCE_INTENT");
   io.putJournal(key,prior);if(!same(io.getJournal(key),prior))throw Error("V6_SHARED_EVIDENCE_INTENT_READBACK");
  }
  if(!same(first,observe()))return out("SHARED_EVIDENCE_WRITE_RECHECK");
  io.reserve("WRITE_AND_READBACK");io.createPrivate(prior,bytes,b);
  const t=target(prior);if(!t)return out("SHARED_EVIDENCE_READBACK_PENDING");
  return finish(prior,t,first,false);
 });
}
function createV6SharedEvidenceTransport(s,budget){
 const id=x=>{if(!v6SharedFileId(x))throw Error("V6_SHARED_EVIDENCE_TRANSPORT_ID");return encodeURIComponent(x);},root="https://www.googleapis.com/drive/v3/files/";
 function get(url,auth,cap){
  let r;try{r=budget.call("fetch",()=>s.fetch(url,{method:"get",headers:auth?{Authorization:"Bearer "+s.token()}:{},followRedirects:false,muteHttpExceptions:true}));}catch(e){if(e?.v5Deferred)throw e;throw Error("V6_SHARED_EVIDENCE_TRANSPORT_FAILED");}
  const code=r.getResponseCode(),headers=r.getAllHeaders();budget.http(code,headers);
  if(code!==200){const e=Error("V6_SHARED_EVIDENCE_HTTP_"+code);e.httpStatus=code;throw e;}
  const bytes=r.getContent();if(!bytes||bytes.length>cap)throw Error("V6_SHARED_EVIDENCE_TRANSPORT_LIMIT");
  return {bytes,headers,response:r};
 }
 return {
  image:(u,max)=>{if(!v6NativeEvidenceImageUrl(u))throw Error("V6_SHARED_EVIDENCE_IMAGE_HOST");const r=get(u,false,max),k=Object.keys(r.headers).find(x=>x.toLowerCase()==="content-type");return {bytes:r.bytes,mime:String(r.headers[k]||"").split(";")[0].trim().toLowerCase()};},
  revision:(k,v)=>JSON.parse(get(root+id(k)+"/revisions/"+id(v)+"?fields=id%2CexportLinks",true,8*1024*1024).response.getContentText()),
  revisionBytes:(u,k,v,max)=>{if(!v6NativeRevisionUrl(u,k,v))throw Error("V6_SHARED_EVIDENCE_REVISION_HOST");return get(u,true,max).bytes;}
 };
}
function novelV6SharedEvidenceTransport_(budget){
 return {...novelV6NativeCopyCandidateTransport_(budget),...createV6SharedEvidenceTransport({token:()=>ScriptApp.getOAuthToken(),fetch:(u,o)=>UrlFetchApp.fetch(u,o)},budget),encode:s=>Utilities.newBlob(s,"application/json").getBytes(),auditBinary:(bytes,mime)=>auditV6BinaryPackage(bytes,mime,novelV6BinaryAuditEnvironment_(budget))};
}
function testV6SharedNativeEvidence(S){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},fail=f=>{try{f();return false;}catch(e){return true;}},clone=x=>JSON.parse(JSON.stringify(x)),digest=s=>{let a=2166136261,b=5381;for(let i=0;i<s.length;i++){a=Math.imul(a^s.charCodeAt(i),16777619);b=Math.imul(b,33)^s.charCodeAt(i);}return((a>>>0).toString(16).padStart(8,"0")+(b>>>0).toString(16).padStart(8,"0")).repeat(4);};
 const DOC="application/vnd.google-apps.document",DOCX="application/vnd.openxmlformats-officedocument.wordprocessingml.document",url="https://lh3.googleusercontent.com/private-capability",rev="https://docs.google.com/document/d/source/export?format=docx&revision=r1",b={writerId:"writer",rootId:"root",folderId:"private",journalFolderId:"journal",scope:"PRIVATE_ISOLATED",approved:true,maxBytes:1024*1024,allowInitialize:true},job={sourceId:"source",sourceVersion:"7",sourceName:"doc",sourceMime:DOC,sourceParents:[],sourceDriveId:null,sourceScope:"v6_shared_visible",representation:"DOCS_STRUCTURE",privateApproved:true,publicPlacementRequested:false};
 const doc={documentId:"source",title:"doc",tabs:[{tabProperties:{tabId:"tab1"},documentTab:{body:{content:[{paragraph:{elements:[{textRun:{content:"第一段\n"}}]}}]},inlineObjects:{a:{inlineObjectProperties:{embeddedObject:{imageProperties:{contentUri:url}}}}}},childTabs:[{tabProperties:{tabId:"tab2"},documentTab:{body:{content:[{paragraph:{elements:[{textRun:{content:"第二段\n"}}]}}]}}}]}]};
 const locator=v6NativeEvidencePlan(doc,true).images[0].locator,imageJob={...job,representation:"DOCS_IMAGE",item:locator},indexJob={...job,representation:"DOCS_REVISION_INDEX"},revJob={...job,representation:"DOCS_REVISION_DOCX",item:"r1"},encode=s=>Array.from(s).map(x=>x.charCodeAt(0)),decode=b=>String.fromCharCode(...b),hash=b=>digest(JSON.stringify(Array.from(b)));
 function fixture(){
  const f={heads:new Map(),objects:new Map(),dest:new Map(),seq:0,alloc:0,writes:0,reads:0,images:0,revisionReads:0,approved:true,current:true,complete:true,owner:true,managed:false,failWrite:false,hook:null,writeHook:null,doc:clone(doc)};
  f.storage={digest,lock:fn=>fn(),head:k=>f.heads.get(k)||null,setHead:(k,v)=>f.heads.set(k,clone(v)),put:(s,v)=>{const k="o"+(++f.seq);f.objects.set(k,v);return k;},get:k=>f.objects.get(k)};
  f.meta={...v6SharedPreservationApprovalIdentity(job),ownedByMe:false,shared:true,trashed:false,canDownload:true,appProperties:{}};
  f.row={...v6SharedPreservationApprovalIdentity(job),epoch:"e",status:"DISCOVERED_UNCLASSIFIED"};
  f.make=()=>{const j=buildV6TransferJournal(S,f.storage,b,"v6_shared_preservation");f.j=j;return {lock:j.lock,getJournal:j.get,putJournal:j.put,current:()=>f.current,checkBinding:()=>true,authorize:()=>f.approved,snapshot:j=>({scope:j.sourceScope,complete:f.complete,epoch:"e",row:f.row}),meta:()=>clone(f.meta),managed:()=>f.managed,ownerOnly:()=>f.owner,digestText:digest,digestBytes:hash,encode,reserve:()=>{},structure:()=>{f.reads++;if(f.hook)f.hook();return clone(f.doc);},image:()=>{f.images++;return {mime:"image/png",bytes:[137,80,78,71,13,10,26,10,1]};},revisions:(id,t)=>t===null?{revisions:[],nextPageToken:"p"}:{revisions:[{id:"r1",modifiedTime:"2026-01-01"}]},revision:()=>({id:"r1",exportLinks:{[DOCX]:rev}}),revisionBytes:()=>{f.revisionReads++;return [80,75,3,4,1];},auditBinary:(bytes,mime)=>({authority:"PRIVATE_DIAGNOSTIC_ONLY",complete:false,sha256:hash(bytes),bytes:bytes.length,mime,status:"OFFICE_PACKAGE_REVIEW"}),allocateId:()=> "reserved"+(++f.alloc),readPrivate:id=>f.dest.has(id)?clone(f.dest.get(id)):null,createPrivate:(r,bytes)=>{f.writes++;if(f.dest.has(r.objectId))throw Error("duplicate");f.dest.set(r.objectId,{meta:{id:r.objectId,name:r.name,mime:r.mime,version:"1",ownedByMe:true,shared:false,trashed:false,parents:[b.folderId],appProperties:{novelV6Writer:b.writerId,novelV6Intent:r.key}},bytes:bytes.slice()});if(f.writeHook)f.writeHook();if(f.failWrite)throw Error("lost response");}};};
  f.step=(j=job,override={})=>v6SharedNativeEvidenceStep(S,{...f.make(),...override},b,j);
  return f;
 }
 let f=fixture(),r=f.step(),raw=decode(f.dest.get(r.objectId).bytes);
 ok("shared viewer all tabs structure without Docs revision ID",r.status==="SHARED_EVIDENCE_PRIVATE_VERIFIED"&&r.receipt.summary.docsRevision===null&&r.receipt.summary.apiTabs===2&&raw.includes("第一段")&&raw.includes("第二段"));
 ok("capability URL removed from complete structure and manifest",!raw.includes(url)&&!JSON.stringify(r.receipt).includes(url)&&r.receipt.summary.imageLocators[0]===locator);
 ok("structure receipt is not native original or history or attachment proof",!r.nativeOriginalVerified&&!r.nativeBundleComplete&&!r.attachmentsVerified&&!r.revisionHistoryVerified&&!r.publicAuthorized);
 ok("rerun revalidates same receipt without re-read/write",f.step().recovered&&f.writes===1&&f.reads===1);
 r=f.step(imageJob);ok("exact image locator bytes and representation recorded",r.privateReadbackVerified&&r.receipt.summary.representation==="DOCS_RENDERED_IMAGE_NOT_ORIGINAL_UPLOAD"&&f.images===1&&f.writes===2&&!JSON.stringify(r.receipt).includes(url));
 r=f.step(indexJob);ok("empty nonterminal revision pages followed",r.receipt.summary.apiPagesComplete&&r.receipt.summary.revisionIds[0]==="r1"&&r.receipt.summary.providerHistoryMayBeIncomplete&&!r.receipt.summary.revisionContentVerified);
 r=f.step(revJob);ok("individual available revision bytes recorded separately",r.privateReadbackVerified&&r.receipt.summary.revisionId==="r1"&&r.receipt.summary.binaryDiagnostic.status==="OFFICE_PACKAGE_REVIEW"&&f.writes===4&&!r.revisionHistoryVerified);
 const page=[];for(let i=0;i<16;i++)page.push(...v6SharedPreservationReceiptPage(S,f.storage,b,{bucket:i,limit:200,after:null}).page);
 ok("all four evidence receipts visible privately through existing sealed review",page.length===4&&page.every(x=>x.privateReadbackPreviouslyVerified&&!x.currentSourceVerified&&!x.publicAuthorized));
 const artifact=(()=>{buildV6TransferJournal(S,f.storage,b).lock(()=>{});return readV6ArtifactBindings(S,{writerId:b.writerId,rootId:b.rootId,v6TransferBinding:b},{privateFolder:()=>true,io:()=>f.storage},true).artifactView;})();
 ok("evidence ID remains managed after moved and stripped",!!artifact.sharedReceipts[r.objectId]&&!artifact.receipts[r.objectId]&&createRuleCore().managedArtifact({id:r.objectId,name:"renamed",mime:DOCX,parents:["outside"],originMeta:{tags:{}}},artifact)?.status==="MANAGED_ARTIFACT_REVIEW");
 f=fixture();f.doc.suggestionsViewMode="PREVIEW_WITHOUT_SUGGESTIONS";r=f.step();ok("viewer-only structure explicitly marks hidden suggestions",r.receipt.summary.docsViewMode==="PREVIEW_WITHOUT_SUGGESTIONS"&&!r.receipt.summary.suggestionHistoryVerified);
 f=fixture();{const parent={...job,representation:"DOCS_EVIDENCE_BUNDLE",captureImages:true,captureRevisionExports:true},tasks=new Set();for(let cycle=0;cycle<12;cycle++){const io=f.make(),child=io.lock(()=>v6SharedEvidenceBundleSelect(S,io,b,parent,cycle)).job;const result=f.step(child,{authorize:q=>S.canonical(q)===S.canonical(child)&&f.approved});if(result.privateReadbackVerified)tasks.add(child.representation);}ok("bundle with actual sealed journals automatically captures four evidence kinds without duplicate writes",tasks.size===4&&f.writes===4&&f.dest.size===4);}
 f=fixture();f.approved=false;ok("no approval no content read",f.step().status==="SHARED_EVIDENCE_SOURCE_REVIEW"&&!f.reads&&!f.writes);
 f=fixture();f.meta.canDownload=false;ok("canDownload required independently of copy",f.step().status==="SHARED_EVIDENCE_SOURCE_REVIEW"&&!f.reads);
 f=fixture();f.meta.version="8";ok("exact source version required",f.step().status==="SHARED_EVIDENCE_SOURCE_REVIEW"&&!f.reads);
 f=fixture();f.complete=false;ok("complete census required",f.step().status==="SHARED_EVIDENCE_SOURCE_REVIEW"&&!f.reads);
 f=fixture();f.managed=true;ok("managed source rejected",f.step().status==="SHARED_EVIDENCE_SOURCE_REVIEW"&&!f.reads);
 f=fixture();f.hook=()=>{f.meta.version="8";};ok("source changes during read prevent writes",f.step().status==="SHARED_EVIDENCE_SOURCE_CHANGED"&&!f.writes&&!f.alloc);
 f=fixture();f.hook=()=>{f.approved=false;};ok("approval withdrawal before write prevents bytes persistence",f.step().status==="SHARED_EVIDENCE_SOURCE_CHANGED"&&!f.writes);
 f=fixture();f.failWrite=true;ok("lost blob write leaves reserved receipt",fail(()=>f.step())&&f.writes===1&&f.alloc===1);f.failWrite=false;ok("lost response uses reserved ID without duplicate",f.step().recovered&&f.writes===1&&f.alloc===1);
 f=fixture();r=f.step();f.dest.delete(r.objectId);ok("verified missing never recreated",fail(()=>f.step())&&f.writes===1);
 f=fixture();r=f.step();f.dest.get(r.objectId).bytes[0]=0;ok("corrupt destination blocked",fail(()=>f.step())&&f.writes===1);
 f=fixture();r=f.step();f.dest.get(r.objectId).meta.shared=true;ok("permission change blocked",fail(()=>f.step())&&f.writes===1);
 f=fixture();f.writeHook=()=>{f.meta.version="8";};r=f.step();ok("after-write source change only historical",r.status==="SHARED_EVIDENCE_HISTORICAL_REVIEW"&&r.privateReadbackVerified&&!r.currentSourceVerified);
 f=fixture();f.doc.tabs[0].documentTab.inlineObjects.a.inlineObjectProperties.embeddedObject.imageProperties.contentUri="https://evil.example/x";ok("external attachment URI not fetched",f.step(imageJob).status==="SHARED_EVIDENCE_IMAGE_URI_REVIEW"&&!f.images&&!f.writes);
 f=fixture();ok("signature mismatch rejected",f.step(imageJob,{image:()=>({mime:"image/png",bytes:[0,1]})}).status==="SHARED_EVIDENCE_IMAGE_FORMAT_REVIEW"&&!f.writes);
 f=fixture();ok("revision export URL bound to source and ID",f.step(revJob,{revision:()=>({id:"r1",exportLinks:{[DOCX]:rev.replace("source","other")}})}).status==="SHARED_EVIDENCE_REVISION_LINK_REVIEW"&&!f.revisionReads);
 f=fixture();ok("missing revision export link remains review",f.step(revJob,{revision:()=>({id:"r1"})}).status==="SHARED_EVIDENCE_REVISION_LINK_REVIEW"&&!f.writes);
 f=fixture();ok("revision export signature checked",f.step(revJob,{revisionBytes:()=>[0,1,2,3]}).status==="SHARED_EVIDENCE_REVISION_FORMAT_REVIEW"&&!f.writes);
 f=fixture();ok("provider denial distinct from absence",f.step(job,{structure:()=>{throw Object.assign(Error("denied"),{httpStatus:403});}}).status==="SHARED_EVIDENCE_ACCESS_REVIEW"&&!f.writes);
 f=fixture();ok("quota deferral propagated",fail(()=>f.step(job,{structure:()=>{throw Object.assign(Error("quota"),{httpStatus:403,v5Deferred:true});}}))&&!f.writes);
 f=fixture();ok("partial or cyclic revision index never written as complete",fail(()=>f.step(indexJob,{revisions:()=>({revisions:[],nextPageToken:"same"})}))&&!f.writes);
 f=fixture();ok("unapproved external location cannot substitute image locator",fail(()=>f.step({...imageJob,item:"https://evil.example/x"}))&&!f.writes);
 f=fixture();ok("invalid binary proof cannot declare completeness",fail(()=>f.step(imageJob,{auditBinary:(bytes,mime)=>({authority:"PRIVATE_DIAGNOSTIC_ONLY",complete:true,sha256:hash(bytes),bytes:bytes.length,mime,status:"IMAGE_SIGNATURE_VERIFIED"})}))&&!f.writes);
 const table={schema:1,ownerApproved:true,authority:"SHARED_PRIVATE_PRESERVATION_ONLY",revision:1,digest:"a".repeat(64),jobs:[job,imageJob,indexJob,revJob]};
 ok("four independent exact approved evidence jobs accepted",v6SharedPreservationJobs(S,table).length===4);
 ok("duplicate child rejected across scopes",fail(()=>v6SharedPreservationJobs(S,{...table,jobs:[imageJob,imageJob]})));
 const second={...imageJob,item:locator.replace('"a"','"b"')};ok("distinct exact child jobs independently scheduled",v6SharedPreservationJobs(S,{...table,jobs:[imageJob,second]}).length===2&&v6SharedPreservationSelect(S,[imageJob,second],table,null,digest).job.item!==v6SharedPreservationSelect(S,[imageJob,second],table,v6SharedPreservationSelect(S,[imageJob,second],table,null,digest).cursor,digest).job.item);
 ok("non Docs evidence and smuggled item denied",fail(()=>v6SharedPreservationJobs(S,{...table,jobs:[{...job,sourceMime:"text/plain"}]}))&&fail(()=>v6SharedPreservationJobs(S,{...table,jobs:[{...job,representation:"NATIVE_DOCX",item:"r1"}]})));
 const calls=[];let bytes=[1,2],code=200,payload={};
 const transport=createV6SharedEvidenceTransport({token:()=>"synthetic",fetch:(u,o)=>{calls.push({u,o});return {getResponseCode:()=>code,getAllHeaders:()=>({"Content-Type":"image/png; x=y"}),getContent:()=>bytes,getContentText:()=>JSON.stringify(payload)};}},{call:(k,f)=>f(),http:()=>{}});
 ok("capability image transport sends no OAuth or redirect",transport.image(url,10).mime==="image/png"&&!Object.keys(calls.at(-1).o.headers).length&&calls.at(-1).o.followRedirects===false);
 ok("external lookalike URI refused before fetch",fail(()=>transport.image("https://googleusercontent.com.evil.example/x",10))&&calls.length===1);
 payload={id:"r1",exportLinks:{[DOCX]:rev}};ok("revision metadata fixed official endpoint",transport.revision("source","r1").id==="r1"&&calls.at(-1).u==="https://www.googleapis.com/drive/v3/files/source/revisions/r1?fields=id%2CexportLinks");
 ok("exact revision export auth constrained",transport.revisionBytes(rev,"source","r1",10).length===2&&calls.at(-1).o.headers.Authorization==="Bearer synthetic"&&calls.at(-1).o.followRedirects===false);
 ok("oversized evidence transport refused",fail(()=>transport.image(url,1)));
 return out;
}

/* An approved exact-version bundle expands only from already sealed evidence
 * manifests. Independent flags authorize rendered images and revision exports.
 * One child per fair visit, no unbounded scan or implicit next-version grant. */
function v6SharedEvidenceBundleSelect(S,io,b,parent,cycle){
 const same=(a,z)=>S.canonical(a)===S.canonical(z),m=v6SharedPreservationApprovalIdentity(parent),baseFields=["sourceId","sourceVersion","sourceName","sourceMime","sourceParents","sourceDriveId","sourceScope","representation","privateApproved","publicPlacementRequested","captureImages","captureRevisionExports"];
 if(!parent||parent.representation!=="DOCS_EVIDENCE_BUNDLE"||Object.keys(parent).length!==baseFields.length||baseFields.some(k=>!Object.prototype.hasOwnProperty.call(parent,k))||parent.privateApproved!==true||parent.publicPlacementRequested!==false||typeof parent.captureImages!=="boolean"||typeof parent.captureRevisionExports!=="boolean"||m.mime!=="application/vnd.google-apps.document"||!v6SharedPreservationScope(m,parent.sourceScope)||parent.sourceScope==="OWNER_ONLY"||!Number.isSafeInteger(cycle)||cycle<0)throw Error("V6_SHARED_EVIDENCE_BUNDLE");
 const {captureImages,captureRevisionExports,...base}=parent,make=(representation,item)=>({...base,representation,...(item===undefined?{}:{item})}),structure=make("DOCS_STRUCTURE"),index=make("DOCS_REVISION_INDEX");
 function manifest(j){
  const key=v6SharedEvidenceKey(S,io.digestText,b,j),r=io.getJournal(key);
  if(!r)return null;
  if(r.key!==key||!v6SharedEvidenceRecordValid(S,b,r)||!same(r.sourceIdentity,m)||r.sourceScope!==parent.sourceScope||r.representation!==j.representation||r.item!=="")throw Error("V6_SHARED_EVIDENCE_BUNDLE_MANIFEST");
  return r.status==="PRIVATE_VERIFIED"?r.summary:null;
 }
 const s=manifest(structure),i=manifest(index),children=[];
 if(s&&captureImages){
  const loc=s.imageLocators;
  if(!Array.isArray(loc)||loc.length>4096||new Set(loc).size!==loc.length||loc.some(x=>!v6SharedEvidenceItem("DOCS_IMAGE",x)))throw Error("V6_SHARED_EVIDENCE_BUNDLE_IMAGE_LIST");
  for(const item of loc)children.push(make("DOCS_IMAGE",item));
 }
 if(i&&captureRevisionExports){
  const rev=i.revisionIds;
  if(i.apiPagesComplete!==true||!Array.isArray(rev)||rev.length>4096||new Set(rev).size!==rev.length||rev.some(x=>!v6SharedEvidenceItem("DOCS_REVISION_DOCX",x)))throw Error("V6_SHARED_EVIDENCE_BUNDLE_REVISION_LIST");
  for(const item of rev)children.push(make("DOCS_REVISION_DOCX",item));
 }
 // Rotate the two manifest visits and the child visits independently. Inaccessible
 // manifests cannot permanently starve the other evidence. Source version is fixed.
 const phase=cycle%4;
 const job=phase===0?structure:phase===1?index:children.length?children[(Math.floor(cycle/4)*2+phase-2)%children.length]:phase===2?structure:index;
 return {job,plannedChildren:children.length,structureManifestObserved:!!s,revisionIndexObserved:!!i,overall:"PARTIAL"};
}
function testV6SharedEvidenceBundle(S){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},fail=f=>{try{f();return false}catch(e){return true;}},digest=s=>{let a=2166136261;for(let i=0;i<s.length;i++)a=Math.imul(a^s.charCodeAt(i),16777619);return(a>>>0).toString(16).padStart(8,"0").repeat(8)};
 const b={writerId:"writer",rootId:"root",folderId:"private",journalFolderId:"journal"},parent={sourceId:"source",sourceVersion:"7",sourceName:"doc",sourceMime:"application/vnd.google-apps.document",sourceParents:[],sourceDriveId:null,sourceScope:"v6_shared_visible",representation:"DOCS_EVIDENCE_BUNDLE",privateApproved:true,publicPlacementRequested:false,captureImages:true,captureRevisionExports:true},rows=new Map(),io={digestText:digest,getJournal:k=>rows.get(k)||null},table={schema:1,revision:1,ownerApproved:true,authority:"SHARED_PRIVATE_PRESERVATION_ONLY",digest:"a".repeat(64),jobs:[parent]};
 const make=(representation,item)=>{const {captureImages,captureRevisionExports,...base}=parent;return {...base,representation,...(item===undefined?{}:{item})};};
 const loc=n=>JSON.stringify(["tabs","0","documentTab","inlineObjects",n,"imageProperties","contentUri"]),locs=[loc("a"),loc("b"),loc("c")],revs=["r1","r2","r3"],add=(kind,summary,status="PRIVATE_VERIFIED",version="7")=>{
  const j={...make(kind),sourceVersion:version},key=v6SharedEvidenceKey(S,digest,b,j);
  const r={key,sourceId:j.sourceId,sourceVersion:j.sourceVersion,sourceIdentity:v6SharedPreservationApprovalIdentity(j),sourceScope:j.sourceScope,representation:kind,item:"",mime:"application/json",path:"PRIVATE_SHARED/source/"+version+"/EVIDENCE/"+kind+"_"+key+".json",name:"V6_SHARED_EVIDENCE_"+key+".json",authority:"SHARED_PRIVATE_PRESERVATION_ONLY",objectId:"obj"+rows.size,sha256:"b".repeat(64),bytes:10,summary,status,...(status==="PRIVATE_VERIFIED"?{destinationVersion:"1"}:{})};rows.set(key,r);return r;
 };
 const pick=(n,p=parent)=>v6SharedEvidenceBundleSelect(S,io,b,p,n);
 ok("explicit bundle with independent grants accepted",v6SharedPreservationJobs(S,table).length===1&&fail(()=>v6SharedPreservationJobs(S,{...table,jobs:[{...parent,captureImages:"true"}]})));
 ok("no implicit bundle child without manifests",pick(0).job.representation==="DOCS_STRUCTURE"&&pick(1).job.representation==="DOCS_REVISION_INDEX"&&pick(2).plannedChildren===0);
 add("DOCS_STRUCTURE",{imageLocators:locs},"WRITE_INTENT");ok("unverified manifest cannot authorize child",pick(2).plannedChildren===0);
 add("DOCS_STRUCTURE",{imageLocators:locs});add("DOCS_REVISION_INDEX",{apiPagesComplete:true,revisionIds:revs});
 const visited=new Set();for(let n=0;n<20;n++){const q=pick(n);if(q.job.item)visited.add(q.job.item);}
 ok("fair bundle cycles reach every discovered image and revision",visited.size===6&&locs.concat(revs).every(x=>visited.has(x)));
 ok("image grant independent of revision grant",pick(2,{...parent,captureImages:false}).job.representation==="DOCS_REVISION_DOCX"&&pick(2,{...parent,captureRevisionExports:false}).job.representation==="DOCS_IMAGE");
 ok("both grants false keep only structure and index",pick(2,{...parent,captureImages:false,captureRevisionExports:false}).plannedChildren===0);
 ok("new version cannot inherit child approval",pick(2,{...parent,sourceVersion:"8"}).plannedChildren===0);
 ok("bundle conflicts with manually listed child of same version",fail(()=>v6SharedPreservationJobs(S,{...table,jobs:[parent,make("DOCS_IMAGE",locs[0])]})));
 add("DOCS_REVISION_INDEX",{apiPagesComplete:false,revisionIds:revs});ok("partial revision index cannot expand",fail(()=>pick(2)));
 add("DOCS_REVISION_INDEX",{apiPagesComplete:true,revisionIds:revs});add("DOCS_STRUCTURE",{imageLocators:[locs[0],locs[0]]});ok("duplicated child locator rejected",fail(()=>pick(2)));
 add("DOCS_STRUCTURE",{imageLocators:["https://example.invalid/a"]});ok("manifest cannot smuggle arbitrary URL",fail(()=>pick(2)));
 add("DOCS_STRUCTURE",{imageLocators:locs});const sourceKey=v6SharedEvidenceKey(S,digest,b,make("DOCS_STRUCTURE")),row=rows.get(sourceKey);rows.set(sourceKey,{...row,sourceScope:"OWNER_ONLY"});ok("manifest identity scope cannot be substituted",fail(()=>pick(2)));rows.set(sourceKey,row);
 let cursor=null;const cycles=[];for(let n=0;n<5;n++){const s=v6SharedPreservationSelect(S,[parent],table,cursor,digest);cycles.push(s.cursor.cycle);cursor=s.cursor;}
 ok("durable cycle advances single job and resets on control revision",cycles.join(",")==="0,1,2,3,4"&&v6SharedPreservationSelect(S,[parent],{...table,revision:2},cursor,digest).cursor.cycle===0);
 ok("bundle never authorizes owner Docs or public destination",fail(()=>v6SharedPreservationJobs(S,{...table,jobs:[{...parent,sourceScope:"OWNER_ONLY",sourceParents:["p"]}]}))&&fail(()=>v6SharedPreservationJobs(S,{...table,jobs:[{...parent,publicPlacementRequested:true}]})));
 return out;
}


/* novel_sync_v6/shared_evidence_coverage.gs */
/* Private, read-only, fixed-pin bundle coverage. This is a page of actual
 * preserved object readbacks, not a live source or complete history claim. */
function v6SharedEvidenceCoveragePage(S,io,b,table,parent,request){
 const same=(x,y)=>S.canonical(x)===S.canonical(y),hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),scope="v6_shared_preservation",out=(status,extra={})=>({status,overall:"PARTIAL",authority:"SHARED_PRIVATE_DIAGNOSTIC_ONLY",currentSourceVerified:false,publicAuthorized:false,nativeBundleComplete:false,attachmentsVerified:false,revisionHistoryVerified:false,renderVerified:false,...extra});
 if(!request||!Number.isSafeInteger(request.offset)||request.offset<0||!Number.isSafeInteger(request.limit)||request.limit<1||request.limit>8||request.offset>8194||request.offset>0&&!hex(request.pin)||request.pin!==undefined&&!hex(request.pin)||!v6SharedPreservationJobs(S,table).some(j=>same(j,parent))||parent.representation!=="DOCS_EVIDENCE_BUNDLE")throw Error("V6_SHARED_COVERAGE_REQUEST");
 if(!io.current()||!io.checkBinding(b))throw Error("V6_SHARED_COVERAGE_BINDING");
 const m=v6SharedPreservationApprovalIdentity(parent),ptr=io.head(scope),seal=io.head(scope+"_binding"),expected=io.digestText(S.canonical({writerId:b.writerId,rootId:b.rootId,folderId:b.folderId,journalFolderId:b.journalFolderId}));
 if(!ptr&&!seal)return out("SHARED_COVERAGE_NO_JOURNAL",{rows:[],nextOffset:null});
 if(!ptr||!seal||seal.digest!==expected)throw Error("V6_SHARED_COVERAGE_SEAL");
 const store=S.build(io,scope);
 return store.withPinnedManifest(()=>{
 const header=store.loadHeader();
 if(!header||!same(header.ptr,ptr)||header.state.binding!==expected)throw Error("V6_SHARED_COVERAGE_POINTER");
 const pin=io.digestText(S.canonical(["V6_SHARED_EVIDENCE_COVERAGE",table.digest,table.revision,parent,ptr,expected]));
 if(!hex(pin)||request.pin!==undefined&&request.pin!==pin)throw Error("V6_SHARED_COVERAGE_PIN");
 const stable=()=>io.current()&&io.checkBinding(b)&&same(io.head(scope),ptr)&&same(io.head(scope+"_binding"),seal);
 const {captureImages,captureRevisionExports,...base}=parent,make=(representation,item)=>({...base,representation,...(item===undefined?{}:{item})}),sj=make("DOCS_STRUCTURE"),ij=make("DOCS_REVISION_INDEX");
 const key=j=>v6SharedEvidenceKey(S,io.digestText,b,j);
 function read(j){
  if(!stable())throw Error("V6_SHARED_COVERAGE_CHANGED");
  const k=key(j),load=store.loadKeys([k]);
  if(!load||!same(load.ptr,ptr)||load.state.revision!==header.state.revision)throw Error("V6_SHARED_COVERAGE_POINTER");
  const r=load.state.rows[k],base={key:k,representation:j.representation,item:j.item||""};
  if(!r)return {row:{...base,status:"MISSING_RECEIPT"},receipt:null,bytes:null};
  if(!v6SharedEvidenceRecordValid(S,b,r)||r.key!==k||!same(r.sourceIdentity,m)||r.sourceScope!==j.sourceScope||r.representation!==j.representation||r.item!==(j.item||""))throw Error("V6_SHARED_COVERAGE_ROW");
  if(r.status!=="PRIVATE_VERIFIED")return {row:{...base,status:"WRITE_INTENT_ONLY"},receipt:r,bytes:null};
  const exact=t=>t&&t.id===r.objectId&&t.name===r.name&&t.mime===r.mime&&t.version===r.destinationVersion&&t.ownedByMe===true&&t.shared===false&&t.trashed===false&&!t.driveId&&same(t.parents,[b.folderId])&&t.appProperties?.novelV6Writer===b.writerId&&t.appProperties?.novelV6Intent===k;
  try{
   const t=io.meta(r.objectId,true);
   if(!t)return {row:{...base,status:"VERIFIED_OBJECT_MISSING"},receipt:r,bytes:null};
   if(!exact(t)||io.ownerOnly(r.objectId)!==true)return {row:{...base,status:"PRIVATE_LOCATION_OR_PERMISSION_REVIEW"},receipt:r,bytes:null};
   const x=io.readPrivate(r.objectId,b);
   if(!x)return {row:{...base,status:"VERIFIED_OBJECT_MISSING"},receipt:r,bytes:null};
   if(!exact(x.meta)||!x.bytes||x.bytes.length!==r.bytes||io.digestBytes(x.bytes)!==r.sha256||!exact(io.meta(r.objectId,true))||io.ownerOnly(r.objectId)!==true)return {row:{...base,status:"PRIVATE_BYTES_OR_VERSION_REVIEW"},receipt:r,bytes:null};
   if(!stable())throw Error("V6_SHARED_COVERAGE_CHANGED");
   return {row:{...base,status:"PRIVATE_BYTES_RECHECKED",sha256:r.sha256,bytes:r.bytes},receipt:r,bytes:x.bytes};
  }catch(e){if(!e?.v5Deferred&&[403,404].includes(Number(e?.httpStatus||e?.statusCode||e?.code)))return {row:{...base,status:"PRIVATE_ACCESS_REVIEW"},receipt:r,bytes:null};throw e;}
 }
 const s=read(sj),i=read(ij),children=[];
 let structureManifestVerified=false,revisionManifestVerified=false,unresolvedCount=null;
 if(s.bytes){
  const doc=JSON.parse(v6StrictUtf8(s.bytes)),plan=v6NativeEvidencePlan(doc,true),proof=v6NativeCopyCandidateStructure(m,doc,io.digestText),summary=s.receipt.summary,loc=plan.images.map(x=>x.locator);
  if(proof.sha256!==summary.structureSha256||!same(loc,summary.imageLocators)||!same(plan.unresolved,summary.unresolved)||doc.documentId!==m.id||proof.tabs!==summary.apiTabs||plan.images.some(x=>x.uri!=="TEMPORARY_URI_OMITTED"))throw Error("V6_SHARED_COVERAGE_STRUCTURE_MANIFEST");
  if(loc.length>4096||new Set(loc).size!==loc.length||loc.some(x=>!v6SharedEvidenceItem("DOCS_IMAGE",x)))throw Error("V6_SHARED_COVERAGE_IMAGE_LIST");
  structureManifestVerified=true;unresolvedCount=plan.unresolved.length;if(captureImages)for(const x of loc)children.push(make("DOCS_IMAGE",x));
 }
 if(i.bytes){
  const z=JSON.parse(v6StrictUtf8(i.bytes)),summary=i.receipt.summary;
  if(z.sourceId!==m.id||z.sourceVersion!==m.version||z.apiPagesComplete!==true||z.providerHistoryMayBeIncomplete!==true||z.revisionContentVerified!==false||!Array.isArray(z.rows)||z.rows.length>4096)throw Error("V6_SHARED_COVERAGE_REVISION_MANIFEST");
  const ids=z.rows.map(r=>r.id);
  if(new Set(ids).size!==ids.length||ids.some(x=>!v6SharedEvidenceItem("DOCS_REVISION_DOCX",x))||!same(ids,summary.revisionIds)||summary.apiPagesComplete!==true)throw Error("V6_SHARED_COVERAGE_REVISION_LIST");
  revisionManifestVerified=true;if(captureRevisionExports)for(const x of ids)children.push(make("DOCS_REVISION_DOCX",x));
 }
 // An unreadable manifest means the denominator is unknown, so cannot page a
 // changing partial child list as if it were complete.
 const manifests=[s.row,i.row],known=structureManifestVerified&&revisionManifestVerified;
 if(!known){if(request.offset!==0)throw Error("V6_SHARED_COVERAGE_DENOMINATOR");if(!stable())throw Error("V6_SHARED_COVERAGE_CHANGED");return out("SHARED_COVERAGE_MANIFEST_REVIEW",{pin,manifests,denominatorKnown:false,rows:[],nextOffset:null,unresolvedCount});}
 if(request.offset>children.length)throw Error("V6_SHARED_COVERAGE_OFFSET");
 const selected=children.slice(request.offset,request.offset+request.limit),rows=selected.map(j=>{const x=read(j);if(!x.bytes)return x.row;const q=x.receipt.summary;if(j.representation==="DOCS_IMAGE"&&(q.structureSha256!==s.receipt.summary.structureSha256||q.locator!==j.item||v6ImageSignature(x.bytes,x.receipt.mime)!==true))return {...x.row,status:"IMAGE_STRUCTURE_OR_SIGNATURE_REVIEW"};if(j.representation==="DOCS_REVISION_DOCX"&&(q.revisionId!==j.item||q.providerHistoryMayBeIncomplete!==true||x.bytes.length<4||[80,75,3,4].some((v,i)=>(x.bytes[i]&255)!==v)))return {...x.row,status:"REVISION_ID_OR_SIGNATURE_REVIEW"};return x.row;}),counts={};
 for(const r of rows)counts[r.status]=(counts[r.status]||0)+1;
 if(!stable())throw Error("V6_SHARED_COVERAGE_CHANGED");
 return out("SHARED_COVERAGE_PAGE_RECHECKED",{pin,manifests,denominatorKnown:true,approvedChildren:children.length,imagesApproved:captureImages,revisionsApproved:captureRevisionExports,unresolvedCount,offset:request.offset,rows,counts,nextOffset:request.offset+rows.length<children.length?request.offset+rows.length:null,wholeBundleVerified:false,providerHistoryMayBeIncomplete:true});
 });
}
function testV6SharedEvidenceCoverage(S){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},fail=f=>{try{f();return false;}catch(e){return true;}},clone=x=>JSON.parse(JSON.stringify(x)),digest=s=>{let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);},encode=s=>{const a=[];for(const c of s){const n=c.codePointAt(0);if(n<128)a.push(n);else if(n<2048)a.push(192|n>>6,128|n&63);else if(n<65536)a.push(224|n>>12,128|n>>6&63,128|n&63);else a.push(240|n>>18,128|n>>12&63,128|n>>6&63,128|n&63);}return a;},hash=b=>digest(JSON.stringify(Array.from(b)));
 const b={writerId:"writer",rootId:"root",folderId:"private",journalFolderId:"journal",approved:true,scope:"PRIVATE_ISOLATED",maxBytes:1024*1024,allowInitialize:true},parent={sourceId:"source",sourceVersion:"7",sourceName:"doc",sourceMime:"application/vnd.google-apps.document",sourceParents:[],sourceDriveId:null,sourceScope:"v6_shared_visible",representation:"DOCS_EVIDENCE_BUNDLE",privateApproved:true,publicPlacementRequested:false,captureImages:true,captureRevisionExports:true},table={schema:1,ownerApproved:true,authority:"SHARED_PRIVATE_PRESERVATION_ONLY",revision:1,digest:"a".repeat(64),jobs:[parent]},m=v6SharedPreservationApprovalIdentity(parent),{captureImages,captureRevisionExports,...base}=parent,make=(representation,item)=>({...base,representation,...(item===undefined?{}:{item})});
 function fixture(){
  const heads=new Map(),objects=new Map(),dest=new Map();let seq=0;const f={dest,reads:0,current:true,owner:true};
  const storage={digest,lock:fn=>fn(),head:k=>heads.get(k)||null,setHead:(k,v)=>heads.set(k,clone(v)),put:(s,v)=>{const k="o"+(++seq);objects.set(k,v);return k;},get:k=>objects.get(k)};
  f.io={...storage,digestText:digest,digestBytes:hash,current:()=>f.current,checkBinding:()=>true,meta:k=>dest.has(k)?clone(dest.get(k).meta):null,ownerOnly:()=>f.owner,readPrivate:k=>{f.reads++;return dest.has(k)?clone(dest.get(k)):null;}};
  const j=buildV6TransferJournal(S,storage,b,"v6_shared_preservation");
  f.add=(job,mime,bytes,summary,verified=true)=>{
   const key=v6SharedEvidenceKey(S,digest,b,job),ext=v6SharedEvidenceExt(mime),objectId="object"+(++seq),row={key,sourceId:m.id,sourceVersion:m.version,sourceIdentity:m,sourceScope:parent.sourceScope,representation:job.representation,item:job.item||"",mime,path:"PRIVATE_SHARED/source/7/EVIDENCE/"+job.representation+"_"+key+"."+ext,name:"V6_SHARED_EVIDENCE_"+key+"."+ext,authority:"SHARED_PRIVATE_PRESERVATION_ONLY",objectId,sha256:hash(bytes),bytes:bytes.length,summary,status:"WRITE_INTENT"};
   j.lock(()=>{j.put(key,row);if(verified)j.put(key,{...row,status:"PRIVATE_VERIFIED",destinationVersion:"1"});});
   dest.set(objectId,{meta:{id:objectId,name:row.name,mime,version:"1",ownedByMe:true,shared:false,trashed:false,parents:[b.folderId],appProperties:{novelV6Writer:b.writerId,novelV6Intent:key}},bytes});return objectId;
  };
  f.manifests=(revisionIds=["r1","r2"])=>{
   const doc={documentId:"source",tabs:[{tabProperties:{tabId:"tab"},documentTab:{body:{content:[{paragraph:{elements:[{textRun:{content:"甲\n"}}]}}]},inlineObjects:{a:{inlineObjectProperties:{embeddedObject:{imageProperties:{contentUri:"https://lh3.googleusercontent.com/private"}}}}}}}]};
   const plan=v6NativeEvidencePlan(doc,true),proof=v6NativeCopyCandidateStructure(m,doc,digest);f.loc=plan.images[0].locator;f.structureHash=proof.sha256;
   f.structure=f.add(make("DOCS_STRUCTURE"),"application/json",encode(S.canonical(plan.sanitized)),{structureSha256:proof.sha256,apiTabs:proof.tabs,imageLocators:[f.loc],unresolved:plan.unresolved});
   const index={sourceId:m.id,sourceVersion:m.version,rows:revisionIds.map(id=>({id})),apiPagesComplete:true,providerHistoryMayBeIncomplete:true,revisionContentVerified:false};
   f.index=f.add(make("DOCS_REVISION_INDEX"),"application/json",encode(S.canonical(index)),{apiPagesComplete:true,revisionIds});
  };
  f.page=(request={offset:0,limit:8},p=parent,t=table)=>v6SharedEvidenceCoveragePage(S,f.io,b,t,p,request);return f;
 }
 let f=fixture();ok("absent journal explicit no denominator",f.page().status==="SHARED_COVERAGE_NO_JOURNAL");
 f.manifests();let r=f.page();ok("verified manifests measure three approved children, missing are counted",r.denominatorKnown&&r.approvedChildren===3&&r.counts.MISSING_RECEIPT===3&&!r.wholeBundleVerified);
 ok("manifest bytes re-read rather than trusting summary",f.reads===2);
 const pin=r.pin;f.image=f.add(make("DOCS_IMAGE",f.loc),"image/png",[137,80,78,71,13,10,26,10],{structureSha256:f.structureHash,locator:f.loc});
 ok("changed journal invalidates previous page pin",fail(()=>f.page({offset:0,limit:1,pin})));
 f.rev=f.add(make("DOCS_REVISION_DOCX","r1"),"application/vnd.openxmlformats-officedocument.wordprocessingml.document",[80,75,3,4],{},false);
 r=f.page({offset:0,limit:1});ok("page reports exact bytes and continuation",r.rows[0].status==="PRIVATE_BYTES_RECHECKED"&&r.nextOffset===1);
 const next=f.page({offset:r.nextOffset,limit:2,pin:r.pin});ok("intent and missing distinguished",next.counts.WRITE_INTENT_ONLY===1&&next.counts.MISSING_RECEIPT===1&&next.nextOffset===null);
 ok("no global proof even with measured page",!next.currentSourceVerified&&!next.attachmentsVerified&&!next.revisionHistoryVerified&&!next.publicAuthorized);
 ok("continuation requires pin",fail(()=>f.page({offset:1,limit:2})));
 f.dest.get(f.image).meta.shared=true;const reads=f.reads;r=f.page();ok("changed permission prevents object byte read",r.rows[0].status==="PRIVATE_LOCATION_OR_PERMISSION_REVIEW"&&f.reads===reads+2);
 f.dest.get(f.image).meta.shared=false;f.dest.get(f.image).bytes[0]=0;r=f.page();ok("changed bytes detected",r.rows[0].status==="PRIVATE_BYTES_OR_VERSION_REVIEW");
 f.dest.delete(f.image);r=f.page();ok("verified object missing separate from missing receipt",r.rows[0].status==="VERIFIED_OBJECT_MISSING");
 f.dest.delete(f.structure);r=f.page();ok("unreadable manifest denominator unknown",r.status==="SHARED_COVERAGE_MANIFEST_REVIEW"&&!r.denominatorKnown&&!r.rows.length);
 ok("unknown denominator cannot continue",fail(()=>f.page({offset:1,limit:2,pin:r.pin})));
 f=fixture();f.manifests();const restricted={...parent,captureImages:false,captureRevisionExports:false};r=f.page({offset:0,limit:8},restricted,{...table,jobs:[restricted]});ok("withheld child classes are not implicitly approved",r.approvedChildren===0&&!r.imagesApproved&&!r.revisionsApproved&&!r.wholeBundleVerified);
 ok("arbitrary unapproved parent denied",fail(()=>f.page({offset:0,limit:8},{...parent,sourceVersion:"8"})));
 f.current=false;ok("control change blocks reads",fail(()=>f.page()));
 const clock={now:1000},opts=()=>({now:clock.now,limit:1,recheckMs:3600000,initializeApproved:true}),run=(f,t=table,o=opts())=>v6SharedCoverageStep(S,f.io,b,t,o),check=(f)=>S.build(f.io,"v6_shared_coverage").load(),record=f=>Object.values(check(f).state.rows)[0];
 f=fixture();ok("aggregate absent evidence does not initialize",run(f).status==="SHARED_COVERAGE_NO_JOURNAL"&&!f.io.head("v6_shared_coverage"));
 f.manifests();ok("aggregate explicit initialization approval required",run(f,table,{...opts(),initializeApproved:false}).status==="SHARED_COVERAGE_SETUP_REQUIRED");
 let a=run(f);ok("first real page committed with exact denominator",a.sharedCoverageProgress.processed===1&&a.sharedCoverageProgress.total===3&&record(f).counts.MISSING_RECEIPT===1);
 const oldPtr=record(f).pointer,oldChain=record(f).chain;
 f.image=f.add(make("DOCS_IMAGE",f.loc),"image/png",[137,80,78,71,13,10,26,10],{structureSha256:f.structureHash,locator:f.loc});
 a=run(f);ok("immutable old snapshot resumes despite append elsewhere",a.sharedCoverageProgress.processed===2&&a.sharedCoverageProgress.snapshotAdvanced&&S.canonical(record(f).pointer)===S.canonical(oldPtr)&&record(f).chain!==oldChain);
 a=run(f);ok("pass records three distinct offsets without claiming live proof",a.sharedCoverageProgress.passRecorded&&record(f).counts.MISSING_RECEIPT===3&&!a.currentSourceVerified&&!a.sharedCoverageProgress.attachmentsVerified);
 a=run(f);ok("advanced snapshot cache explicitly historical and rate-limited",a.status==="SHARED_COVERAGE_CACHED_HISTORY"&&a.sharedCoverageProgress.snapshotAdvanced);clock.now+=3600000;
 a=run(f);ok("advanced evidence starts a new pass, not mixed counts",a.sharedCoverageProgress.processed===1&&a.sharedCoverageProgress.verified===1&&!a.sharedCoverageProgress.snapshotAdvanced);
 a=run(f);a=run(f);const reads2=f.reads;a=run(f);ok("complete unchanged snapshot cached without object rescans",a.status==="SHARED_COVERAGE_CACHED_HISTORY"&&f.reads===reads2&&a.sharedCoverageProgress.processed===3&&!a.sharedCoverageProgress.attempted);
 clock.now+=3600000;f.dest.get(f.image).meta.shared=true;a=run(f);ok("periodic scan detects changed permissions",record(f).counts.PRIVATE_LOCATION_OR_PERMISSION_REVIEW===1&&a.sharedCoverageProgress.verified===0);
 const snap=record(f);f.current=false;ok("revoked control denies aggregate reads",fail(()=>run(f)));f.current=true;
 const t2={...table,revision:2,digest:"b".repeat(64),jobs:[{...parent,captureImages:false,captureRevisionExports:false}]};a=run(f,t2);ok("new approval revision discards partial counters and withheld children",a.sharedCoverageProgress.total===0&&a.sharedCoverageProgress.passRecorded&&record(f).approvalRevision===2&&record(f).next===0);
 ok("old control table rejected after newer table observed",fail(()=>run(f,table)));
 f=fixture();f.manifests();f.dest.delete(f.structure);a=run(f);ok("missing manifest never converts unknown denominator to zero",record(f).phase==="MANIFEST_REVIEW"&&a.sharedCoverageProgress.total===null&&!a.sharedCoverageProgress.passRecorded);
 f=fixture();f.manifests();a=run(f);const before=record(f),headsBefore=f.io.head("v6_shared_coverage");const oldRead=f.io.readPrivate;f.io.readPrivate=()=>{const e=Error("quota");e.v5Deferred=true;e.retryAt=5000;throw e;};ok("interrupted quota page does not advance committed checkpoint",fail(()=>run(f))&&S.canonical(f.io.head("v6_shared_coverage"))===S.canonical(headsBefore));f.io.readPrivate=oldRead;a=run(f);ok("next invocation resumes exactly next page",a.sharedCoverageProgress.processed===before.next+1);
 f.io.setHead("v6_shared_coverage_binding",{digest:"f".repeat(64)});ok("lost aggregate binding never reinitializes",fail(()=>run(f)));
 f=fixture();f.manifests();f.add(make("DOCS_IMAGE",f.loc),"image/png",[137,80,78,71,13,10,26,10],{structureSha256:"0".repeat(64),locator:f.loc});a=run(f);ok("byte-valid image with incorrect structure lineage is not counted",record(f).counts.IMAGE_STRUCTURE_OR_SIGNATURE_REVIEW===1&&a.sharedCoverageProgress.verified===0);
 ok("malformed aggregate counts and phase rejected",!v6SharedCoverageRecordValid({...record(f),next:2})&&!v6SharedCoverageRecordValid({...record(f),phase:"PASS_RECORDED"}));
 ok("unknown status rejected from aggregate",!v6SharedCoverageRecordValid({...record(f),counts:{FAKE:1}}));
 f=fixture();f.manifests();f.add(make("DOCS_REVISION_DOCX","r1"),"application/vnd.openxmlformats-officedocument.wordprocessingml.document",[80,75,3,4],{revisionId:"r2",providerHistoryMayBeIncomplete:true});
 a=run(f);a=run(f);ok("revision bytes with wrong revision lineage rejected",record(f).counts.REVISION_ID_OR_SIGNATURE_REVIEW===1);
 f=fixture();f.manifests();a=run(f);f.dest.delete(f.structure);a=run(f);ok("lost manifest mid-pass discards partial counter, not a fake completion",a.status==="SHARED_COVERAGE_JOB_REVIEW"&&!record(f));a=run(f);ok("next pass records unknown denominator after lost manifest",a.sharedCoverageProgress.total===null&&record(f).phase==="MANIFEST_REVIEW");
 const report=(f,t=table,request={offset:0,limit:1})=>v6SharedCoverageReport(S,f.io,b,t,request,clock.now,3600000);
 f=fixture();f.manifests();ok("private report before checkpoint explicit uninitialized",report(f).status==="SHARED_COVERAGE_REPORT_NOT_INITIALIZED");
 a=run(f);let rep=report(f);ok("private report partial evidence and no current-source claim",rep.rows[0].status==="PARTIAL_PASS_HISTORY"&&rep.rows[0].progress.processed===1&&!rep.currentSourceVerified);
 const rr=rep.pin;a=run(f);ok("report pagination pin changes with durable progress",fail(()=>report(f,table,{offset:0,limit:1,pin:rr})));
 a=run(f);rep=report(f);ok("report completed pass distinguishes missing and byte verified",rep.rows[0].status==="PASS_RECORDED_HISTORY"&&rep.rows[0].counts.MISSING_RECEIPT===3&&!rep.attachmentsVerified);
 clock.now+=3600000;ok("report expiry shown independently of new scan",report(f).rows[0].status==="RECHECK_DUE_HISTORY");
 f.add(make("DOCS_IMAGE",f.loc),"image/png",[137,80,78,71,13,10,26,10],{structureSha256:f.structureHash,locator:f.loc});ok("report old pass marked evidence advanced",report(f).rows[0].status==="EVIDENCE_ADVANCED_HISTORY");
 const nextTable={...table,revision:2,digest:"b".repeat(64),jobs:[{...parent,captureImages:false}]};rep=report(f,nextTable);ok("changed approval never exposes old counters",rep.rows[0].status==="APPROVAL_CHANGED_RESCAN_REQUIRED"&&rep.rows[0].progress===null);
 ok("revoked bundle excluded from private report",report(f,{...nextTable,jobs:[]}).rows.length===0);
 const p2={...parent,sourceId:"other"},multi={...table,jobs:[parent,p2]};f=fixture();f.manifests();run(f,multi);run(f,multi);const rows=check(f).state.rows;ok("two independent bundles receive slots even if one has missing manifests",Object.keys(rows).length===2&&Object.values(rows).some(r=>r.phase==="MANIFEST_REVIEW")&&Object.values(rows).some(r=>r.phase==="SCANNING"));
 rep=report(f,multi);const rr2=report(f,multi,{offset:rep.nextOffset,limit:1,pin:rep.pin});ok("report pages approved bundles without duplicates",rep.approvedBundles===2&&rep.rows[0].sourceId!==rr2.rows[0].sourceId&&rr2.nextOffset===null);
 ok("no unsigned report continuation",fail(()=>report(f,multi,{offset:1,limit:1})));
 const approvedCfg={enabled:true,isolated:true,sharedMetadataApproved:true,sharedVisibilityApproved:true,sharedPreservationApproved:true,sharedCoverageApproved:true,lanes:["SHARED_COVERAGE"]};ok("both runtime and inventory must approve persistent diagnostics",v6SharedCoverageScheduleApproved(approvedCfg,approvedCfg)&&!v6SharedCoverageScheduleApproved(approvedCfg,{...approvedCfg,sharedCoverageApproved:false}));
 const jm={id:b.journalFolderId,mime:"application/vnd.google-apps.folder",parents:[b.rootId],ownedByMe:true,shared:false,trashed:false};
 ok("journal direct private child check",v6SharedCoverageJournalLocation(b,jm,()=>true)&&!v6SharedCoverageJournalLocation(b,{...jm,parents:["other"]},()=>true)&&!v6SharedCoverageJournalLocation(b,jm,()=>false));
 f=fixture();const revisionIds=Array.from({length:137},(_,i)=>"r"+(i+1));f.manifests(revisionIds);
 f.add(make("DOCS_IMAGE",f.loc),"image/png",[137,80,78,71,13,10,26,10],{structureSha256:f.structureHash,locator:f.loc});f.add(make("DOCS_REVISION_DOCX","r137"),"application/vnd.openxmlformats-officedocument.wordprocessingml.document",[80,75,3,4],{revisionId:"r137",providerHistoryMayBeIncomplete:true});
 const large=()=>run(f,table,{...opts(),limit:8}),startReads=f.reads;let pages=0;
 a=large();pages++;const firstPass=record(f).pin;
 clock.now+=9*86400000;a=large();pages++;
 ok("large pass resumes beyond seven days, no time-based starvation",record(f).pin===firstPass&&a.sharedCoverageProgress.processed===16);
 while(!a.sharedCoverageProgress.passRecorded&&pages<30){a=large();pages++;}
 ok("138 children scanned through 18 real journal pages",pages===18&&a.sharedCoverageProgress.processed===138&&a.sharedCoverageProgress.verified===2&&record(f).counts.MISSING_RECEIPT===136&&record(f).phase==="PASS_RECORDED");
 ok("bounded readback count for large manifest and complete cache",f.reads-startReads===pages*2+2&&large().status==="SHARED_COVERAGE_CACHED_HISTORY"&&f.reads-startReads===pages*2+2);
 // The retained latest index is compacted only in the selected shard; old
 // immutable manifests are still available via their previous pointers.
 f=fixture();f.manifests();run(f);const beforePrune=check(f),key0=Object.keys(beforePrune.state.rows)[0],oldPointer=f.io.head("v6_shared_coverage");const store0=S.build(f.io,"v6_shared_coverage");let staleKey=null;
 for(let i=0;i<1000&&!staleKey;i++){const k=digest("obsolete"+i);if(k!==key0&&store0.loadKeys([k]).state.rows[key0])staleKey=k;}
 if(!staleKey)throw Error("fixture shard");store0.transactionKeys(beforePrune.state.revision,[key0],x=>{x.rows[staleKey]={...x.rows[key0],key:staleKey};x.revision++;return x;});const prior=f.io.head("v6_shared_coverage");
 run(f);ok("obsolete version rows pruned from selected active shard without deleting immutable history",!check(f).state.rows[staleKey]&&!!f.io.get(prior.id)&&!!f.io.get(oldPointer.id));
 // Multi-bundle summary reads the durable rows, not the attachment objects.
 f=fixture();f.manifests();run(f,multi);run(f,multi);const summaryReads=f.reads;
 const all=report(f,multi,{offset:0,limit:1,summary:true});
 ok("aggregate summary distinguishes unknown denominators across approved bundles",all.summary.approvedBundles===2&&all.summary.knownDenominators===1&&all.summary.unknownDenominators===1&&all.summary.historicalApprovedChildrenTotal===null&&all.summary.processedChildren===1&&!all.summary.freshWholeScope&&f.reads===summaryReads&&!JSON.stringify(all).includes('"sourceId"'));
 f=fixture();f.manifests();run(f);run(f);run(f);const completed=report(f,table,{offset:0,limit:1,summary:true});
 ok("global historical totals retain missing receipts rather than declaring all verified",completed.summary.allDenominatorsKnown&&completed.summary.historicalApprovedChildrenTotal===3&&completed.summary.completedPasses===1&&completed.summary.allChildrenByteRecheckedPasses===0&&completed.summary.counts.MISSING_RECEIPT===3);
 const emptyTable={...table,revision:2,digest:"c".repeat(64),jobs:[]};
 ok("empty revoked approval advances durable control high-water",run(f,emptyTable).status==="SHARED_COVERAGE_NO_APPROVED_BUNDLES"&&check(f).state.controlRevision===2&&check(f).state.lastKey===null);
 ok("empty approval revocation cannot roll back to old approved jobs",fail(()=>run(f,table))&&fail(()=>report(f,table)));
 const empty=report(f,emptyTable,{offset:0,limit:1,summary:true});ok("revoked scope summary no longer exposes old counts",empty.summary.approvedBundles===0&&empty.summary.verifiedChildReadbacks===0&&empty.summary.historicalApprovedChildrenTotal===null);
 // Real GAS private transport factory and logical budget, synthetic provider
 // responses. Exercises the maximal page (all 8 child receipts verified).
 f=fixture();const rs=Array.from({length:7},(_,i)=>"r"+(i+1));f.manifests(rs);f.add(make("DOCS_IMAGE",f.loc),"image/png",[137,80,78,71,13,10,26,10],{structureSha256:f.structureHash,locator:f.loc});
 for(const id of rs)f.add(make("DOCS_REVISION_DOCX",id),"application/vnd.openxmlformats-officedocument.wordprocessingml.document",[80,75,3,4],{revisionId:id,providerHistoryMayBeIncomplete:true});
 const budget=NovelV5Budget.create(()=>0,()=>0,()=>{}, {ms:75000,fetch:180,drive:300,blob:180}),charge=(lane,n)=>{for(let i=0;i<n;i++)budget.call(lane,()=>null);},real=f.io;
 const folder=(id,parents)=>({id,name:id,mimeType:"application/vnd.google-apps.folder",version:"1",parents,ownedByMe:true,shared:false,trashed:false,capabilities:{canDownload:true}});
 const response=(code,meta,bytes=[])=>({getResponseCode:()=>code,getAllHeaders:()=>({}),getContentText:()=>JSON.stringify(meta),getContent:()=>bytes});
 let sourceRequests=0;const svc={scriptId:()=>b.writerId,token:()=>"mock-token",digestText:digest,digestBytes:real.digestBytes,fetch:(url,options)=>{
  if(options.followRedirects!==false||options.headers.Authorization!=="Bearer mock-token")throw Error("provider auth");
  const k=decodeURIComponent(url.split("/files/")[1].split(/[/?]/)[0]);if(k===parent.sourceId){sourceRequests++;throw Error("source access forbidden");}
  if(url.includes("/permissions?"))return response(200,{permissions:[{type:"user",role:"owner"}]});
  const obj=f.dest.get(k);if(url.includes("alt=media"))return obj?response(200,{},obj.bytes):response(404,{});
  if(k==="root"||k===b.rootId)return response(200,folder(b.rootId,[]));if(k===b.folderId||k===b.journalFolderId)return response(200,folder(k,[b.rootId]));
  if(!obj)return response(404,{});const m=obj.meta;return response(200,{...m,mimeType:m.mime,size:String(obj.bytes.length),capabilities:{canDownload:true}});
 },create:()=>{throw Error("no content writes");},generate:()=>{throw Error("no allocation");},blob:()=>{throw Error("no content blob");}};
 const deny={lock:()=>{throw Error("nested lock");},get:()=>null,put:()=>{throw Error("no evidence writes");}},gas=createV6GasPrivateIO(svc,{read:()=>null},deny,budget);
 const measured={...real,...gas,put:(...x)=>budget.call("drive",()=>real.put(...x)),get:id=>{charge("drive",1);return budget.call("blob",()=>real.get(id));},current:()=>{charge("drive",5);charge("blob",1);return true;},ownerOnly:()=>{charge("drive",1);return true;}};
 charge("drive",8);charge("blob",1);
 a=v6SharedCoverageStep(S,measured,b,table,{...opts(),limit:8,reserve:(stage,n)=>v6SharedCoverageReserve_(budget,stage,n)});
 const used=budget.counts();
 ok("maximum page through real private transport and logical budget",a.sharedCoverageProgress.passRecorded&&a.sharedCoverageProgress.verified===8&&sourceRequests===0&&used.fetch<=180&&used.drive<=300&&used.blob<=180);
 return out;
}

/* 39-D: one compact, sharded, owner-only coverage record per approved
 * bundle/version. A pass pins immutable journal receipts while rechecking
 * actual destination objects on each page. No source freshness claim. */
function v6SharedCoveragePin(S,io,b,table,parent,ptr){
 const seal=io.digestText(S.canonical({writerId:b.writerId,rootId:b.rootId,folderId:b.folderId,journalFolderId:b.journalFolderId}));
 return io.digestText(S.canonical(["V6_SHARED_EVIDENCE_COVERAGE",table.digest,table.revision,parent,ptr,seal]));
}
function v6SharedCoverageBinding(b){return !!(b&&b.scope==="PRIVATE_ISOLATED"&&b.approved===true&&[b.writerId,b.rootId,b.folderId,b.journalFolderId].every(v6SharedFileId)&&new Set([b.rootId,b.folderId,b.journalFolderId]).size===3&&Number.isSafeInteger(b.maxBytes)&&b.maxBytes>=1&&b.maxBytes<=20*1024*1024);}
function v6SharedCoverageRef(x){return !!(x&&v6SharedFileId(x.id)&&/^[a-f0-9]{64}$/.test(x.sha256||"")&&Object.keys(x).sort().join(",")==="id,sha256");}
function v6SharedCoverageHead(S,io,b){
 const scope="v6_shared_preservation",p=io.head(scope),seal=io.head(scope+"_binding"),d=io.digestText(S.canonical({writerId:b.writerId,rootId:b.rootId,folderId:b.folderId,journalFolderId:b.journalFolderId}));
 if(!p&&!seal)return null;
 if(!v6SharedCoverageRef(p)||!seal||S.canonical(seal)!==S.canonical({digest:d}))throw Error("V6_SHARED_COVERAGE_BASE_SEAL");
 const h=S.build(io,scope).loadHeader();if(!h||S.canonical(h.ptr)!==S.canonical(p)||h.state.binding!==d||!Number.isSafeInteger(h.state.revision)||h.state.revision<0)throw Error("V6_SHARED_COVERAGE_BASE_HEADER");
 return {pointer:p,revision:h.state.revision,seal:d};
}
function v6SharedCoverageStatuses(){return ["PRIVATE_BYTES_RECHECKED","MISSING_RECEIPT","WRITE_INTENT_ONLY","VERIFIED_OBJECT_MISSING","PRIVATE_LOCATION_OR_PERMISSION_REVIEW","PRIVATE_BYTES_OR_VERSION_REVIEW","PRIVATE_ACCESS_REVIEW","IMAGE_STRUCTURE_OR_SIGNATURE_REVIEW","REVISION_ID_OR_SIGNATURE_REVIEW"];}
function v6SharedCoverageRecordValid(r){
 const hex=x=>/^[a-f0-9]{64}$/.test(x||""),num=(x,n=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(x)&&x>=0&&x<=n,keys=["schema","key","approvalDigest","approvalRevision","pin","pointer","evidenceRevision","startedAt","updatedAt","total","next","counts","phase","unresolvedCount","imagesApproved","revisionsApproved","chain","manifests"];
 if(!r||Object.keys(r).sort().join(",")!==keys.sort().join(",")||r.schema!==1||![r.key,r.approvalDigest,r.pin,r.chain].every(hex)||!v6SharedCoverageRef(r.pointer)||!num(r.approvalRevision)||r.approvalRevision<1||!num(r.evidenceRevision)||!num(r.startedAt)||!num(r.updatedAt)||r.updatedAt<r.startedAt||!num(r.next,8192)||!r.counts||typeof r.counts!=="object"||Array.isArray(r.counts)||Object.entries(r.counts).some(([k,v])=>!v6SharedCoverageStatuses().includes(k)||!num(v,8192)||v===0)||Object.values(r.counts).reduce((a,b)=>a+b,0)!==r.next||!Array.isArray(r.manifests)||r.manifests.length!==2||r.manifests.some(x=>!v6SharedCoverageStatuses().includes(x))||typeof r.imagesApproved!=="boolean"||typeof r.revisionsApproved!=="boolean")return false;
 if(r.phase==="MANIFEST_REVIEW")return r.total===null&&r.next===0&&(r.unresolvedCount===null||num(r.unresolvedCount,500000))&&r.manifests.some(x=>x!=="PRIVATE_BYTES_RECHECKED");
 if(!["SCANNING","PASS_RECORDED"].includes(r.phase)||!num(r.total,8192)||r.next>r.total||!num(r.unresolvedCount,500000)||r.manifests.some(x=>x!=="PRIVATE_BYTES_RECHECKED"))return false;
 return r.phase==="PASS_RECORDED"?r.next===r.total:r.next<r.total;
}
function v6SharedCoverageFold(S,digest,base,page,now,limit){
 const same=(a,b)=>S.canonical(a)===S.canonical(b),validStatus=x=>v6SharedCoverageStatuses().includes(x),hex=x=>/^[a-f0-9]{64}$/.test(x||"");
 if(!base||!page||page.pin!==base.pin||!Number.isSafeInteger(now)||now<base.startedAt||!Number.isSafeInteger(limit)||limit<1||limit>8||!Array.isArray(page.manifests)||page.manifests.length!==2||page.manifests.map(x=>x.representation).join(",")!=="DOCS_STRUCTURE,DOCS_REVISION_INDEX"||page.manifests.some(x=>!validStatus(x.status)||!hex(x.key)||x.item!=="")||!Array.isArray(page.rows)||page.rows.length>limit)throw Error("V6_SHARED_COVERAGE_PAGE_INVALID");
 const m=page.manifests.map(x=>x.status),stamp={...base,updatedAt:now,manifests:m};
 if(page.status==="SHARED_COVERAGE_MANIFEST_REVIEW"){
  if(page.denominatorKnown!==false||page.rows.length||page.nextOffset!==null||base.next!==0)throw Error("V6_SHARED_COVERAGE_UNKNOWN_DENOMINATOR");
  const row={...stamp,total:null,next:0,counts:{},phase:"MANIFEST_REVIEW",unresolvedCount:page.unresolvedCount??null,chain:digest(S.canonical([base.chain,page.manifests]))};
  if(!v6SharedCoverageRecordValid(row))throw Error("V6_SHARED_COVERAGE_RECORD");return row;
 }
 if(page.status!=="SHARED_COVERAGE_PAGE_RECHECKED"||page.denominatorKnown!==true||page.offset!==base.next||!Number.isSafeInteger(page.approvedChildren)||page.approvedChildren<0||page.approvedChildren>8192||page.imagesApproved!==base.imagesApproved||page.revisionsApproved!==base.revisionsApproved||base.total!==null&&(base.total!==page.approvedChildren||base.unresolvedCount!==page.unresolvedCount||!same(base.manifests,m))||page.rows.length!==Math.min(limit,page.approvedChildren-base.next)||page.nextOffset!==(base.next+page.rows.length<page.approvedChildren?base.next+page.rows.length:null))throw Error("V6_SHARED_COVERAGE_PAGE_SEQUENCE");
 const counts={...base.counts},local={},keys=new Set();
 for(const x of page.rows){
  if(!x||!hex(x.key)||keys.has(x.key)||!validStatus(x.status)||!["DOCS_IMAGE","DOCS_REVISION_DOCX"].includes(x.representation)||!v6SharedEvidenceItem(x.representation,x.item)||x.representation==="DOCS_IMAGE"&&!base.imagesApproved||x.representation==="DOCS_REVISION_DOCX"&&!base.revisionsApproved||x.status==="PRIVATE_BYTES_RECHECKED"&&(!hex(x.sha256)||!Number.isSafeInteger(x.bytes)||x.bytes<1||x.bytes>8*1024*1024))throw Error("V6_SHARED_COVERAGE_PAGE_ROW");
  keys.add(x.key);counts[x.status]=(counts[x.status]||0)+1;local[x.status]=(local[x.status]||0)+1;
 }
 if(!same(local,page.counts))throw Error("V6_SHARED_COVERAGE_PAGE_COUNTS");
 const next=base.next+page.rows.length,row={...stamp,total:page.approvedChildren,next,counts,phase:page.nextOffset===null?"PASS_RECORDED":"SCANNING",unresolvedCount:page.unresolvedCount,chain:digest(S.canonical([base.chain,page.offset,page.manifests,page.rows]))};
 if(!v6SharedCoverageRecordValid(row))throw Error("V6_SHARED_COVERAGE_RECORD");return row;
}
function v6SharedCoverageSafeProgress(row,currentRevision,attempted=true){
 if(!v6SharedCoverageRecordValid(row)||!Number.isSafeInteger(currentRevision)||currentRevision<row.evidenceRevision)throw Error("V6_SHARED_COVERAGE_PROGRESS");
 return {attempted,processed:row.next,total:row.total,verified:row.counts.PRIVATE_BYTES_RECHECKED||0,unresolved:row.unresolvedCount,passRecorded:row.phase==="PASS_RECORDED",snapshotAdvanced:currentRevision>row.evidenceRevision,historyOnly:true,currentSourceVerified:false,attachmentsVerified:false,revisionHistoryVerified:false};
}
/* Called under the existing exclusive private storage lock. Separate
 * namespace/seal; no new Drive folder, no source writes, no publication. */
function v6SharedCoverageStep(S,io,b,table,options){
 const scope="v6_shared_coverage",same=(a,b)=>S.canonical(a)===S.canonical(b),out=(status,extra={})=>({status,overall:"PARTIAL",authority:"SHARED_PRIVATE_DIAGNOSTIC_ONLY",currentSourceVerified:false,publicAuthorized:false,...extra});
 if(!v6SharedCoverageBinding(b)||!options||!Number.isSafeInteger(options.now)||options.now<0||!Number.isSafeInteger(options.limit)||options.limit<1||options.limit>8||!Number.isSafeInteger(options.recheckMs)||options.recheckMs<3600000||options.recheckMs>7*86400000||!io.current()||!io.checkBinding(b))throw Error("V6_SHARED_COVERAGE_CONFIG");
 const jobs=v6SharedPreservationJobs(S,table).filter(j=>j.representation==="DOCS_EVIDENCE_BUNDLE");
 const active=new Set(jobs.map(j=>io.digestText(S.canonical([j.sourceId,j.sourceVersion,j.representation]))));
 if(active.size!==jobs.length)throw Error("V6_SHARED_COVERAGE_DUPLICATE_KEY");
 if(!jobs.length&&!io.head(scope)&&!io.head(scope+"_binding"))return out("SHARED_COVERAGE_NO_APPROVED_BUNDLES");
 const live=v6SharedCoverageHead(S,io,b);if(!live)return out("SHARED_COVERAGE_NO_JOURNAL");
 const seal={digest:io.digestText(S.canonical(["V6_SHARED_COVERAGE_BINDING",b.writerId,b.rootId,b.folderId,b.journalFolderId]))},store=S.build({...io,lock:f=>f()},scope);
 return store.withPinnedManifest(()=>{
  let h=store.loadHeader(),s=io.head(scope+"_binding");
  if(!h&&!s){if(options.initializeApproved!==true)return out("SHARED_COVERAGE_SETUP_REQUIRED");if(typeof options.reserve==="function")options.reserve("INIT",0);if(!io.current()||!io.checkBinding(b))throw Error("V6_SHARED_COVERAGE_CHANGED");store.transaction(null,()=>({schema:1,scope,revision:0,binding:seal.digest,controlRevision:table.revision,controlDigest:table.digest,lastKey:null,rows:{},receipts:{}}));io.setHead(scope+"_binding",seal);h=store.loadHeader();s=io.head(scope+"_binding");}
  if(!h||!same(s,seal)||h.state.binding!==seal.digest||!Number.isSafeInteger(h.state.controlRevision)||h.state.controlRevision<1||!/^[a-f0-9]{64}$/.test(h.state.controlDigest||"")||h.state.lastKey!==null&&!/^[a-f0-9]{64}$/.test(h.state.lastKey||""))throw Error("V6_SHARED_COVERAGE_CHECKPOINT_SEAL");
  if(h.state.controlRevision>table.revision||h.state.controlRevision===table.revision&&h.state.controlDigest!==table.digest)throw Error("V6_SHARED_COVERAGE_CONTROL_ROLLBACK");
  if(!jobs.length){
   if(h.state.controlRevision!==table.revision||h.state.controlDigest!==table.digest||h.state.lastKey!==null){
    if(!io.current()||!io.checkBinding(b)||!same(io.head(scope+"_binding"),seal))throw Error("V6_SHARED_COVERAGE_CHANGED");
    if(typeof options.reserve==="function")options.reserve("COMMIT",0);
    store.transactionKeys(h.state.revision,[],x=>{x.controlRevision=table.revision;x.controlDigest=table.digest;x.lastKey=null;x.revision++;return x;});
    const check=store.loadHeader();if(check.state.controlRevision!==table.revision||check.state.controlDigest!==table.digest||check.state.lastKey!==null)throw Error("V6_SHARED_COVERAGE_REVOKE_READBACK");
   }
   return out("SHARED_COVERAGE_NO_APPROVED_BUNDLES");
  }
  const select=v6SharedPreservationSelect(S,jobs,table,{revision:h.state.controlRevision,digest:h.state.controlDigest,lastKey:h.state.lastKey,cycle:0},io.digestText),parent=select.job,key=select.cursor.lastKey;
  const selectedRows=store.loadKeys([key]).state.rows,old=selectedRows[key]||null,obsolete=Object.keys(selectedRows).filter(k=>!active.has(k));
  if(old&&(!v6SharedCoverageRecordValid(old)||old.key!==key||old.approvalRevision>table.revision||old.approvalRevision===table.revision&&old.approvalDigest!==table.digest||old.evidenceRevision>live.revision||old.evidenceRevision===live.revision&&!same(old.pointer,live.pointer)))throw Error("V6_SHARED_COVERAGE_CHECKPOINT_ROW");
  const now=options.now,approved=old&&old.approvalDigest===table.digest&&old.approvalRevision===table.revision;
  if(old&&old.updatedAt>now)throw Error("V6_SHARED_COVERAGE_CLOCK");
  if(approved&&old.pin!==v6SharedCoveragePin(S,io,b,table,parent,old.pointer))throw Error("V6_SHARED_COVERAGE_CHECKPOINT_PIN");
  function commit(row){
   if(!io.current()||!io.checkBinding(b)||!same(io.head(scope+"_binding"),seal))throw Error("V6_SHARED_COVERAGE_CHANGED");
   const l=v6SharedCoverageHead(S,io,b);if(!l||l.revision<live.revision||l.revision===live.revision&&!same(l.pointer,live.pointer))throw Error("V6_SHARED_COVERAGE_BASE_ROLLBACK");
   if(h.state.lastKey!==key||h.state.controlDigest!==table.digest||h.state.controlRevision!==table.revision||!same(old,row)||obsolete.length){
    if(typeof options.reserve==="function")options.reserve("COMMIT",0);
    store.transactionKeys(h.state.revision,[key],x=>{for(const k of obsolete)delete x.rows[k];if(row)x.rows[key]=row;else delete x.rows[key];x.controlRevision=table.revision;x.controlDigest=table.digest;x.lastKey=key;x.revision++;return x;});
    const checked=store.loadKeys([key]);if(checked.state.lastKey!==key||checked.state.controlDigest!==table.digest||!same(checked.state.rows[key]||null,row)||obsolete.some(k=>Object.prototype.hasOwnProperty.call(checked.state.rows,k)))throw Error("V6_SHARED_COVERAGE_CHECKPOINT_READBACK");
   }
   return l.revision;
  }
  if(approved&&old.phase!=="SCANNING"&&now-old.updatedAt<(same(old.pointer,live.pointer)?options.recheckMs:Math.min(options.recheckMs,3600000))){const rev=commit(old);return out("SHARED_COVERAGE_CACHED_HISTORY",{sharedCoverageProgress:v6SharedCoverageSafeProgress(old,rev,false)});}
  // Large manifests may require many weeks under the daily runtime allowance.
  // Time alone does not invalidate a pinned historical pass; approval change does.
  const resume=approved&&old.phase==="SCANNING";
  const pin=resume?old.pin:v6SharedCoveragePin(S,io,b,table,parent,live.pointer),pointer=resume?old.pointer:live.pointer,evidenceRevision=resume?old.evidenceRevision:live.revision;
  if(pin!==v6SharedCoveragePin(S,io,b,table,parent,pointer))throw Error("V6_SHARED_COVERAGE_CHECKPOINT_PIN");
  const base=resume?old:{schema:1,key,approvalDigest:table.digest,approvalRevision:table.revision,pin,pointer,evidenceRevision,startedAt:now,updatedAt:now,total:null,next:0,counts:{},phase:"SCANNING",unresolvedCount:null,imagesApproved:parent.captureImages,revisionsApproved:parent.captureRevisionExports,chain:io.digestText(S.canonical(["V6_COVERAGE_PASS",key,pin,now])),manifests:[]};
  // Only this internal adapter can reopen the previously committed immutable
  // evidence pointer. Public review still requires the current journal pin.
  const snapIO={...io,head:k=>k==="v6_shared_preservation"?pointer:io.head(k),current:()=>io.current()&&same(io.head("v6_shared_preservation_binding"),{digest:live.seal})&&!!io.head("v6_shared_preservation")};
  let row;
  try{
   if(typeof options.reserve==="function")options.reserve("PAGE",options.limit);
   const page=v6SharedEvidenceCoveragePage(S,snapIO,b,table,parent,{offset:base.next,limit:options.limit,pin});
   row=v6SharedCoverageFold(S,io.digestText,base,page,now,options.limit);
  }catch(e){
   if(e?.v5Deferred)throw e;
   // A manifest that disappears mid-pass invalidates the denominator. Restart
   // from the live snapshot on the next turn, not the stale partial offset.
   // Preserve the previous checkpoint in the immutable manifest chain.
   commit(e?.message==="V6_SHARED_COVERAGE_DENOMINATOR"?null:old);return out("SHARED_COVERAGE_JOB_REVIEW",{sharedCoverageProgress:{attempted:true,processed:0,total:null,verified:0,unresolved:null,passRecorded:false,snapshotAdvanced:false,historyOnly:true,currentSourceVerified:false}});
  }
  const rev=commit(row);
  return out(row.phase==="MANIFEST_REVIEW"?"SHARED_COVERAGE_MANIFEST_REVIEW":row.phase==="PASS_RECORDED"?"SHARED_COVERAGE_PASS_RECORDED":"SHARED_COVERAGE_PAGE_RECORDED",{sharedCoverageProgress:v6SharedCoverageSafeProgress(row,rev)});
 });
}
function v6SharedCoverageScheduleApproved(cfg,inv){
 return !!(cfg&&cfg.enabled===true&&cfg.isolated===true&&cfg.sharedMetadataApproved===true&&cfg.sharedVisibilityApproved===true&&cfg.sharedPreservationApproved===true&&cfg.sharedCoverageApproved===true&&inv?.sharedMetadataApproved===true&&inv?.sharedVisibilityApproved===true&&inv?.sharedPreservationApproved===true&&inv?.sharedCoverageApproved===true&&cfg.lanes?.includes("SHARED_COVERAGE"));
}
function v6SharedCoverageJournalLocation(b,meta,ownerOnly){return v6SharedCoverageBinding(b)&&!!meta&&meta.id===b.journalFolderId&&meta.mime==="application/vnd.google-apps.folder"&&meta.ownedByMe===true&&meta.shared===false&&meta.trashed===false&&!meta.driveId&&Array.isArray(meta.parents)&&meta.parents.length===1&&meta.parents[0]===b.rootId&&ownerOnly(b.journalFolderId)===true;}
function v6SharedCoverageReserve_(budget,stage,n){budget.reserve(stage==="INIT"?{fetch:6,drive:45,blob:25}:stage==="COMMIT"?{fetch:6,drive:18,blob:12}:{fetch:32+12*n,drive:35+12*n,blob:18+4*n},stage==="INIT"?15000:stage==="COMMIT"?5000:10000);}
function novelV6SharedCoverageLane_(cfg,budget){
 const S=NovelV5Store,{c,b:inv,current:visibleCurrent,props}=v6VisibleConfigContext_(cfg),b=cfg.bindings.transfer,k="NOVEL_V6_SHARED_PRESERVATION_CONTROL_BINDING",raw=props.getProperty(k),storage=novelV5PrivateIO_(b.journalFolderId,b.writerId),same=(a,b)=>S.canonical(a)===S.canonical(b);
 if(!v6SharedCoverageScheduleApproved(cfg,inv))return {status:"SHARED_COVERAGE_APPROVAL_REQUIRED",overall:"PARTIAL"};
 const current=()=>visibleCurrent()&&v6SharedCoverageScheduleApproved(cfg,inv)&&props.getProperty(k)===raw&&props.getProperty("NOVEL_RULE_INVENTORY_STORAGE_BINDING")===c.storageSeal;
 const limit=cfg.sharedCoveragePageSize??2,recheckMs=(cfg.sharedCoverageRecheckHours??24)*3600000;
 return storage.lock(()=>{
  if(!current())throw Error("V6_SHARED_COVERAGE_CONTROL_CHANGED");
  const table=novelV6FixedControl_(k,budget,()=>true);
  const deny={lock:()=>{throw Error("V6_SHARED_COVERAGE_NESTED");},get:()=>null,put:()=>{throw Error("V6_SHARED_COVERAGE_READ_ONLY");}},io=novelV6GasPrivateIO_({read:()=>null},deny,budget);
  const ownerOnly=id=>{const p=novelV5Call_("drive",()=>Drive.Permissions.list(id,{fields:"nextPageToken,permissions(type,role)",supportsAllDrives:true}));return !!(p&&!p.nextPageToken&&p.permissions?.length===1&&p.permissions[0].type==="user"&&p.permissions[0].role==="owner");};
  const fixed=()=>{if(!current()||!table)return false;const t=novelV6FixedControl_(k,budget,()=>true);return !!t&&t.digest===table.digest&&t.revision===table.revision;};
  if(!v6SharedCoverageJournalLocation(b,io.meta(b.journalFolderId),ownerOnly))throw Error("V6_SHARED_COVERAGE_JOURNAL_LOCATION");
  return v6SharedCoverageStep(S,{...storage,...io,current:fixed,ownerOnly},b,table,{now:Date.now(),limit,recheckMs,initializeApproved:cfg.sharedCoverageInitializeApproved===true&&inv.sharedCoverageInitializeApproved===true,reserve:(stage,n)=>v6SharedCoverageReserve_(budget,stage,n)});
 });
}

/* Read-only private report. Pin both the aggregate checkpoint and the live
 * evidence journal; source identities are available only on this review path.
 * Never expose identities or counts from revoked grants. */
function v6SharedCoverageReport(S,io,b,table,request,now,recheckMs){
 const scope="v6_shared_coverage",same=(a,b)=>S.canonical(a)===S.canonical(b),hex=x=>/^[a-f0-9]{64}$/.test(x||""),out=(status,x={})=>({status,overall:"PARTIAL",authority:"SHARED_PRIVATE_DIAGNOSTIC_ONLY",historyOnly:true,currentSourceVerified:false,publicAuthorized:false,attachmentsVerified:false,revisionHistoryVerified:false,...x});
 if(!v6SharedCoverageBinding(b)||!request||!Number.isSafeInteger(request.offset)||request.offset<0||!Number.isSafeInteger(request.limit)||request.limit<1||request.limit>16||request.offset>0&&!hex(request.pin)||request.pin!==undefined&&!hex(request.pin)||request.summary!==undefined&&typeof request.summary!=="boolean"||request.summary===true&&request.offset!==0||!Number.isSafeInteger(now)||now<0||!Number.isSafeInteger(recheckMs)||recheckMs<3600000||recheckMs>7*86400000||!io.current()||!io.checkBinding(b))throw Error("V6_SHARED_COVERAGE_REPORT_REQUEST");
 const jobs=v6SharedPreservationJobs(S,table).filter(j=>j.representation==="DOCS_EVIDENCE_BUNDLE"),key=j=>io.digestText(S.canonical([j.sourceId,j.sourceVersion,j.representation])),items=jobs.map(j=>({job:j,key:key(j)})).sort((a,b)=>a.key.localeCompare(b.key));
 if(request.offset>items.length||new Set(items.map(x=>x.key)).size!==items.length)throw Error("V6_SHARED_COVERAGE_REPORT_OFFSET");
 const live=v6SharedCoverageHead(S,io,b),ptr=io.head(scope),seal=io.head(scope+"_binding"),expected={digest:io.digestText(S.canonical(["V6_SHARED_COVERAGE_BINDING",b.writerId,b.rootId,b.folderId,b.journalFolderId]))};
 if(!ptr&&!seal)return out("SHARED_COVERAGE_REPORT_NOT_INITIALIZED",{approvedBundles:items.length,rows:[],nextOffset:null});
 if(!live||!v6SharedCoverageRef(ptr)||!same(seal,expected))throw Error("V6_SHARED_COVERAGE_REPORT_SEAL");
 const store=S.build(io,scope),h=store.loadHeader();if(!h||!same(h.ptr,ptr)||h.state.binding!==expected.digest||!Number.isSafeInteger(h.state.controlRevision)||h.state.controlRevision<1||!hex(h.state.controlDigest)||h.state.controlRevision>table.revision||h.state.controlRevision===table.revision&&h.state.controlDigest!==table.digest)throw Error("V6_SHARED_COVERAGE_REPORT_HEADER");
 const pin=io.digestText(S.canonical(["V6_COVERAGE_REPORT",table.digest,table.revision,ptr,live.pointer]));
 if(!hex(pin)||request.pin!==undefined&&request.pin!==pin)throw Error("V6_SHARED_COVERAGE_REPORT_PIN");
 const selected=request.summary===true?items:items.slice(request.offset,request.offset+request.limit),load=store.loadKeys(selected.map(x=>x.key));
 if(!load||!same(load.ptr,ptr)||load.state.revision!==h.state.revision)throw Error("V6_SHARED_COVERAGE_REPORT_CHANGED");
 const rows=selected.map(({job,key})=>{
  const row=load.state.rows[key],base={sourceId:job.sourceId,sourceVersion:job.sourceVersion,imagesApproved:job.captureImages,revisionsApproved:job.captureRevisionExports};
  if(!row)return {...base,status:"NOT_SCANNED",progress:null};
  if(!v6SharedCoverageRecordValid(row)||row.key!==key||row.updatedAt>now||row.approvalRevision>table.revision||row.evidenceRevision>live.revision||row.evidenceRevision===live.revision&&!same(row.pointer,live.pointer))throw Error("V6_SHARED_COVERAGE_REPORT_ROW");
  if(row.approvalDigest!==table.digest||row.approvalRevision!==table.revision)return {...base,status:"APPROVAL_CHANGED_RESCAN_REQUIRED",progress:null};
  if(row.pin!==v6SharedCoveragePin(S,io,b,table,job,row.pointer))throw Error("V6_SHARED_COVERAGE_REPORT_ROW_PIN");
  const status=row.evidenceRevision!==live.revision?"EVIDENCE_ADVANCED_HISTORY":row.phase==="SCANNING"?"PARTIAL_PASS_HISTORY":now-row.updatedAt>=recheckMs?"RECHECK_DUE_HISTORY":row.phase==="MANIFEST_REVIEW"?"MANIFEST_REVIEW_HISTORY":"PASS_RECORDED_HISTORY";
  return {...base,status,progress:v6SharedCoverageSafeProgress(row,live.revision,false),counts:row.counts,manifests:row.manifests,observedFrom:row.startedAt,observedThrough:row.updatedAt,chain:row.chain};
 });
 if(!io.current()||!io.checkBinding(b)||!same(io.head(scope),ptr)||!same(io.head(scope+"_binding"),seal)||!same(io.head("v6_shared_preservation"),live.pointer)||!same(io.head("v6_shared_preservation_binding"),{digest:live.seal}))throw Error("V6_SHARED_COVERAGE_REPORT_CHANGED");
 if(request.summary===true)return out("SHARED_COVERAGE_REPORT_SUMMARY",{pin,summary:v6SharedCoverageReportTotals(rows)});
 return out("SHARED_COVERAGE_REPORT_PAGE",{pin,approvedBundles:items.length,offset:request.offset,rows,nextOffset:request.offset+rows.length<items.length?request.offset+rows.length:null});
}
function novelV6SharedCoverageReview(request){
 const props=PropertiesService.getScriptProperties(),cfg=JSON.parse(props.getProperty("NOVEL_V6_RUNTIME_CONFIG")||"null"),inv=JSON.parse(props.getProperty("NOVEL_RULE_INVENTORY_CONFIG")||"null");
 if(!v6SharedCoverageScheduleApproved(cfg,inv)||cfg.writerId!==ScriptApp.getScriptId()||novelV5ActiveBudget_)throw Error("V6_SHARED_COVERAGE_REPORT_APPROVAL");
 const retry="NOVEL_V6_RUNTIME_RETRY_SHARED_COVERAGE",budget=NovelV5Budget.create(()=>Date.now(),()=>props.getProperty(retry),t=>props.setProperty(retry,String(t)),{ms:75000,fetch:100,drive:150,blob:80});
 novelV5ActiveBudget_=budget;
 try{
  const S=NovelV5Store,{c,b:i,current:visibleCurrent}=v6VisibleConfigContext_(cfg),b=cfg.bindings.transfer,k="NOVEL_V6_SHARED_PRESERVATION_CONTROL_BINDING",raw=props.getProperty(k),storage=novelV5PrivateIO_(b.journalFolderId,b.writerId);
  return storage.lock(()=>{
   const current=()=>visibleCurrent()&&v6SharedCoverageScheduleApproved(cfg,i)&&props.getProperty(k)===raw&&props.getProperty("NOVEL_RULE_INVENTORY_STORAGE_BINDING")===c.storageSeal;
   if(!current())throw Error("V6_SHARED_COVERAGE_REPORT_CHANGED");
   const table=novelV6FixedControl_(k,budget,()=>true),fixed=()=>{if(!current()||!table)return false;const t=novelV6FixedControl_(k,budget,()=>true);return !!t&&t.digest===table.digest&&t.revision===table.revision;};
   const deny={lock:()=>{throw Error("V6_SHARED_COVERAGE_NESTED");},get:()=>null,put:()=>{throw Error("V6_SHARED_COVERAGE_READ_ONLY");}},io=novelV6GasPrivateIO_({read:()=>null},deny,budget);
   const ownerOnly=id=>{const p=novelV5Call_("drive",()=>Drive.Permissions.list(id,{fields:"nextPageToken,permissions(type,role)",supportsAllDrives:true}));return !!(p&&!p.nextPageToken&&p.permissions?.length===1&&p.permissions[0].type==="user"&&p.permissions[0].role==="owner");};
   if(!v6SharedCoverageJournalLocation(b,io.meta(b.journalFolderId),ownerOnly))throw Error("V6_SHARED_COVERAGE_JOURNAL_LOCATION");
   return v6SharedCoverageReport(S,{...storage,...io,current:fixed},b,table,request,Date.now(),(cfg.sharedCoverageRecheckHours??24)*3600000);
  });
 }finally{novelV5ActiveBudget_=null;}
}

/* Counts describe recorded observation windows, never concurrent proof of
 * every live source or an all-history denominator. */
function v6SharedCoverageReportTotals(rows){
 const t={approvedBundles:rows.length,notScanned:0,approvalChanged:0,recordedBundles:0,unknownDenominators:0,knownDenominators:0,knownApprovedChildren:0,processedChildren:0,verifiedChildReadbacks:0,completedPasses:0,allChildrenByteRecheckedPasses:0,advancedSnapshots:0,recheckDue:0,imagesNotApproved:0,revisionsNotApproved:0,unresolvedStructureElements:0,counts:{}};
 for(const r of rows){
  if(!r.imagesApproved)t.imagesNotApproved++;if(!r.revisionsApproved)t.revisionsNotApproved++;
  if(r.status==="NOT_SCANNED"){t.notScanned++;t.unknownDenominators++;continue;}
  if(r.status==="APPROVAL_CHANGED_RESCAN_REQUIRED"){t.approvalChanged++;t.unknownDenominators++;continue;}
  const p=r.progress;t.recordedBundles++;if(p.total===null)t.unknownDenominators++;else{t.knownDenominators++;t.knownApprovedChildren+=p.total;}
  t.processedChildren+=p.processed;t.verifiedChildReadbacks+=p.verified;t.unresolvedStructureElements+=p.unresolved||0;
  if(p.passRecorded){t.completedPasses++;if(p.verified===p.total)t.allChildrenByteRecheckedPasses++;}
  if(p.snapshotAdvanced)t.advancedSnapshots++;if(r.status==="RECHECK_DUE_HISTORY")t.recheckDue++;
  for(const [k,v] of Object.entries(r.counts))t.counts[k]=(t.counts[k]||0)+v;
 }
 return {...t,allDenominatorsKnown:t.approvedBundles>0&&t.unknownDenominators===0,historicalApprovedChildrenTotal:t.approvedBundles>0&&t.unknownDenominators===0?t.knownApprovedChildren:null,historyOnly:true,currentSourceVerified:false,freshWholeScope:false};
}


/* novel_sync_v6/native_reading.gs */
/* Docs NestingLevel glyphFormat: %0..%8, per-list level counter.
 * Only explicit, known numbering rules are projected, never guessed values. */
function v6NativeReadingListLabel(levels,level,state){
 if(!Array.isArray(levels)||!Array.isArray(state)||!Number.isSafeInteger(level)||level<0||level>8||!levels[level])return null;
 const l=levels[level],start=x=>Number.isSafeInteger(x?.startNumber)&&x.startNumber>=0&&x.startNumber<=1000000?x.startNumber:null;
 const letter=n=>{if(n===0)n=1;if(n<1||n>1000000)return null;let s="";for(;n;n=Math.floor((n-1)/26))s=String.fromCharCode(65+(n-1)%26)+s;return s;};
 const roman=n=>{if(n===0)n=1;if(n<1||n>3999)return null;let s="";for(const [v,k] of [[1000,"M"],[900,"CM"],[500,"D"],[400,"CD"],[100,"C"],[90,"XC"],[50,"L"],[40,"XL"],[10,"X"],[9,"IX"],[5,"V"],[4,"IV"],[1,"I"]])while(n>=v){s+=k;n-=v;}return s;};
 const normalStart=x=>{const n=start(x);return n===0&&["ALPHA","UPPER_ALPHA","ROMAN","UPPER_ROMAN"].includes(x.glyphType)?1:n;};
 const glyph=(x,n)=>{
  if(!x)return null;if(typeof x.glyphSymbol==="string"&&x.glyphSymbol.length<=16)return x.glyphSymbol;if(x.glyphType==="NONE")return "";
  if(!Number.isSafeInteger(n)||n<0||n>1000000)return null;
  if(x.glyphType==="DECIMAL")return String(n);if(x.glyphType==="ZERO_DECIMAL")return String(n).padStart(2,"0");
  if(x.glyphType==="UPPER_ALPHA"||x.glyphType==="ALPHA"){const s=letter(n);return s===null?null:x.glyphType==="ALPHA"?s.toLowerCase():s;}
  if(x.glyphType==="UPPER_ROMAN"||x.glyphType==="ROMAN"){const s=roman(n);return s===null?null:x.glyphType==="ROMAN"?s.toLowerCase():s;}return null;
 };
 const unordered=typeof l.glyphSymbol==="string"||l.glyphType==="NONE",first=normalStart(l);
 if(!unordered&&first===null)return null;
 state[level]=unordered?0:state[level]===undefined?first:state[level]+1;state.length=level+1;
 if(typeof l.glyphFormat!=="string")return unordered?glyph(l,state[level]):null;
 if(l.glyphFormat.length>80||!/%[0-8]/.test(l.glyphFormat)||/%(?:[^0-8]|[0-8][0-9])/.test(l.glyphFormat))return null;
 let valid=true;const label=l.glyphFormat.replace(/%([0-8])/g,(_,i)=>{i=Number(i);if(i>level||state[i]===undefined){valid=false;return "";}const g=glyph(levels[i],state[i]);if(g===null){valid=false;return "";}return g;});
 return valid?label:null;
}
function testV6NativeReadingList(){
 const out=[],ok=(n,x)=>{if(!x)throw Error(n);out.push(n)},L=(glyphType,startNumber,glyphFormat)=>({glyphType,startNumber,glyphFormat}),ls=[L("DECIMAL",1,"%0."),L("DECIMAL",1,"%0.%1.")],s=[];
 ok("known parent nested format follows source sequence",[[0,"1."],[0,"2."],[1,"2.1."],[1,"2.2."],[0,"3."],[1,"3.1."]].every(([l,w])=>v6NativeReadingListLabel(ls,l,s)===w));
 ok("missing parent numbering not invented",v6NativeReadingListLabel(ls,1,[])===null);
 ok("zero-decimal explicit start",v6NativeReadingListLabel([L("ZERO_DECIMAL",3,"(%0)")],0,[])==="(03)");
 ok("letter starts zero treated one and next advances",(()=>{const s=[],l=[L("ALPHA",0,"%0)")];return v6NativeReadingListLabel(l,0,s)==="a)"&&v6NativeReadingListLabel(l,0,s)==="b)";})());
 ok("Roman numbering supported",v6NativeReadingListLabel([L("UPPER_ROMAN",9,"%0.")],0,[])==="IX.");
 ok("unsupported or malformed formats explicit pending",v6NativeReadingListLabel([L("UNSUPPORTED",1,"%0.")],0,[])===null&&v6NativeReadingListLabel([L("DECIMAL",1,"%10")],0,[])===null&&v6NativeReadingListLabel([L("DECIMAL",undefined,"%0.")],0,[])===null);
 ok("bullet symbol preserves explicit glyph",v6NativeReadingListLabel([{glyphSymbol:"○",glyphFormat:"%0"}],0,[])==="○");
 return out;
}
/* Private native Docs projection. Only the preserved, sanitized all-tabs API
 * response is used. No live source mutation, executable source markup, remote
 * images, or claim of page-layout/original native fidelity. */
function createV6NativeReading(){
 const REV="native-reading-html-v4",id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),obj=x=>x&&typeof x==="object"&&!Array.isArray(x),own=(x,k)=>Object.prototype.hasOwnProperty.call(x,k),esc=s=>String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;").replace(/\r/g,"&#13;"),loc=p=>JSON.stringify(p),link=k=>"https://drive.google.com/open?id="+k;
 function render(doc,r,images={},profile={kind:"mixed",roles:[]}){
  if(!doc||!id(doc.documentId)||!r||doc.documentId!==r.sourceId||!id(r.objectId)||!hex(r.sha256)||!/^[0-9]{1,40}$/.test(r.sourceVersion||"")||typeof r.sourceName!=="string"||!Array.isArray(doc.tabs)||!doc.tabs.length||doc.body||!obj(images))throw Error("V6_NATIVE_READING_INPUT");
  if(!profile||!["chapter","conversation","setting","research","character","planning","mixed"].includes(profile.kind)||!Array.isArray(profile.roles)||profile.roles.length>32||profile.roles.some(x=>!x||typeof x.label!=="string"||!x.label.trim()||x.label.length>80||/[\r\n]/.test(x.label)||!["user","assistant","character","other"].includes(x.kind))||new Set(profile.roles.map(x=>x.label)).size!==profile.roles.length)throw Error("V6_NATIVE_READING_PROFILE");
  const roles=new Map(profile.roles.map(x=>[x.label,x.kind])),headings=[],listCounters=new Map();
  const evidence=v6NativeEvidencePlan(doc,true);
  if(evidence.images.some(x=>x.uri!=="TEMPORARY_URI_OMITTED"))throw Error("V6_NATIVE_READING_UNSANITIZED");
  const imageSet=new Set(evidence.images.map(x=>x.locator));
  if(imageSet.size!==evidence.images.length||Object.keys(images).some(x=>!imageSet.has(x)))throw Error("V6_NATIVE_READING_IMAGE_BINDING");
  const runs=[],seen=new Set(),notes=[],imageDetails=[],used=new Set(),tabs=[],counts={paragraphs:0,tables:0,cells:0,listItems:0,headings:0,breaks:0,images:0,verifiedImageLinks:0,unresolvedImages:0,footnoteRefs:0},limit=15000;let units=0,blocks=0;
  const step=()=>{if(++blocks>limit)throw Error("V6_NATIVE_READING_BLOCK_LIMIT");};
  function recordNote(kind,p){step();const n=notes.length+1;notes.push({kind,locator:loc(p)});return n;}
  function reviewLink(n){return '<a href="#review-'+n+'">核對 #'+n+'</a>';}
  function note(kind,p){const n=recordNote(kind,p);return '<span class="notice">〔'+esc(kind)+'；'+reviewLink(n)+'〕</span>';}
  function run(v,p,style={},suggestion={}){
   step();if(typeof v!=="string"||v.length>2*1024*1024||/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(v)||seen.has(loc(p)))throw Error("V6_NATIVE_READING_TEXT");
   units+=v.length;if(units>2*1024*1024)throw Error("V6_NATIVE_READING_TEXT_LIMIT");seen.add(loc(p));runs.push({locator:loc(p),text:v});
   const cls=["native-run"];if(style.bold===true)cls.push("bold");if(style.italic===true)cls.push("italic");if(style.underline===true)cls.push("underline");if(style.strikethrough===true)cls.push("strike");if(style.baselineOffset==="SUPERSCRIPT")cls.push("sup");if(style.baselineOffset==="SUBSCRIPT")cls.push("sub");if(Array.isArray(suggestion.suggestedInsertionIds)&&suggestion.suggestedInsertionIds.length)cls.push("suggestedinsertion");if(Array.isArray(suggestion.suggestedDeletionIds)&&suggestion.suggestedDeletionIds.length)cls.push("suggesteddeletion");
   return '<span class="'+cls.join(" ")+'" data-run="'+runs.length+'">'+esc(v)+'</span>';
  }
  function image(t,path,kind){
   counts.images++;const key=loc(path.concat("imageProperties","contentUri")),img=images[key];used.add(key);
   if(!t||!obj(t.imageProperties)){counts.unresolvedImages++;return note("未支援嵌入物件",path);}
   const alt=[t.title,t.description].filter(x=>typeof x==="string"&&x).join("／");imageDetails.push({locator:key,status:img?.status||"NO_VERIFIED_IMAGE_RECEIPT"});
   if(img&&img.status==="PRIVATE_BYTES_RECHECKED"&&id(img.objectId)&&hex(img.sha256)&&v6SharedEvidenceMime("DOCS_IMAGE",img.mime)&&img.signatureVerified===true){
    counts.verifiedImageLinks++;return '<span class="image-ref">〔'+kind+'：'+esc(alt||"未提供替代文字")+'｜<a href="'+link(img.objectId)+'">已核驗私人圖片</a>〕</span>';
   }
   counts.unresolvedImages++;const issue=recordNote("圖片待核："+(img?.status||"NO_VERIFIED_IMAGE_RECEIPT"),path.concat("imageProperties","contentUri"));return '<span class="image-ref">〔'+kind+'：'+esc(alt||"未提供替代文字")+'｜圖片待核；'+reviewLink(issue)+'〕</span>';
  }
  function embedded(d,dp,idv,type,p){
   const map=type==="inline"?"inlineObjects":"positionedObjects",property=type==="inline"?"inlineObjectProperties":"positionedObjectProperties";
   if(typeof idv!=="string"||!obj(d[map])||!own(d[map],idv))return note("缺少"+map+"定義",p);
   const ep=dp.concat(map,idv,property,"embeddedObject"),t=d[map][idv]?.[property]?.embeddedObject;
   return image(t,ep,type==="inline"?"行內圖片":"定位圖片");
  }
  function content(arr,p,d,dp,depth){
   if(!Array.isArray(arr)||depth>40)throw Error("V6_NATIVE_READING_CONTENT");
   let out="";
   for(let i=0;i<arr.length;i++){
    step();const x=arr[i],q=p.concat(String(i));if(!obj(x))throw Error("V6_NATIVE_READING_ELEMENT");
    const keys=Object.keys(x).filter(k=>!["startIndex","endIndex"].includes(k));
    if(keys.length!==1){out+=note("未解析結構元素",q);continue;}
    if(x.paragraph){
     counts.paragraphs++;const t=x.paragraph,pp=q.concat("paragraph"),st=t.paragraphStyle||{},named=st.namedStyleType||"NORMAL_TEXT",h=/^HEADING_([1-6])$/.exec(named),classes=["paragraph"];
     if(!Array.isArray(t.elements))throw Error("V6_NATIVE_READING_PARAGRAPH");
     const plain=t.elements.every(e=>e&&e.textRun&&typeof e.textRun.content==="string")?t.elements.map(e=>e.textRun.content).join("").trim():"",prefix=t.elements.reduce((a,e)=>a.closed?a:e?.textRun&&typeof e.textRun.content==="string"?{text:a.text+e.textRun.content,closed:false}:{text:a.text,closed:true},{text:"",closed:false}).text.trim(),speakerPrefix=plain||(/^[^：:\r\n]{1,80}[：:]/.test(prefix)?prefix:""),explicit=plain&&!/[\r\n]/.test(plain)&&v6ReadingHeading(plain,profile.kind),literalHeader=plain.length<=300&&plain.length>0&&!/[\r\n]/.test(plain)&&/^(?:#{1,6}\s+|【[^】]{1,80}】$)/.test(plain),heading=h||named==="TITLE"||named==="SUBTITLE"||explicit||literalHeader,tag=h?"h"+h[1]:named==="TITLE"?"h1":heading?"h3":"div",speaker=profile.kind==="conversation"&&speakerPrefix?v6ReadingSpeaker(speakerPrefix,roles):null;
     let headingId="";
     if(heading){headingId="heading-"+(headings.length+1);headings.push({id:headingId,label:plain.slice(0,300)||"原生標題",tab:tabs[tabs.length-1].anchor});}
     if(speaker&&!heading)classes.push("speaker","speaker-"+speaker.kind);
     if(heading){counts.headings++;classes.push("heading");}
     if(st.alignment==="CENTER")classes.push("center");else if(st.alignment==="END")classes.push("end");
     if(!Array.isArray(t.elements))throw Error("V6_NATIVE_READING_PARAGRAPH");
     let inner="";
     for(let j=0;j<t.elements.length;j++){
      const e=t.elements[j],ep=pp.concat("elements",String(j));if(!obj(e))throw Error("V6_NATIVE_READING_PARAGRAPH_ELEMENT");
      const k=Object.keys(e).filter(k=>!["startIndex","endIndex","suggestedInsertionIds","suggestedDeletionIds"].includes(k));
      if(k.length!==1){inner+=note("未解析段落元素",ep);continue;}
      if(e.textRun)inner+=run(e.textRun.content,ep.concat("textRun","content"),e.textRun.textStyle||{},{suggestedInsertionIds:[...(e.textRun.suggestedInsertionIds||[]),...(e.suggestedInsertionIds||[])],suggestedDeletionIds:[...(e.textRun.suggestedDeletionIds||[]),...(e.suggestedDeletionIds||[])]});
      else if(e.inlineObjectElement)inner+=embedded(d,dp,e.inlineObjectElement.inlineObjectId,"inline",ep);
      else if(e.horizontalRule){counts.breaks++;inner+='<span class="rule" role="separator"></span>';}
      else if(e.pageBreak||e.columnBreak){counts.breaks++;inner+='<span class="break">'+(e.pageBreak?"〔換頁〕":"〔換欄〕")+'</span>';}
      else if(e.footnoteReference){counts.footnoteRefs++;inner+='<sup>〔註腳 '+esc(e.footnoteReference.footnoteNumber||e.footnoteReference.footnoteId||"未識別")+'〕</sup>';}
      else if(e.richLink||e.person){
       const props=e.richLink?e.richLink.richLinkProperties:e.person.personProperties,label=e.richLink?props?.title:props?.name;
       inner+='<span class="image-ref">〔'+(e.richLink?"連結卡片":"人物標籤")+(typeof label==="string"&&label?"："+esc(label):"")+'〕</span>'+note("原生卡片互動待核",ep.concat(k[0]));
      }else if(e.autoText)inner+=note("原生自動文字："+String(e.autoText.type||"UNKNOWN"),ep.concat("autoText"));
      else inner+=note("未支援："+k[0],ep.concat(k[0]));
     }
     const bullet=t.bullet||st.bullet;
     if(bullet){
      counts.listItems++;classes.push("list-item");
      const level=Number.isSafeInteger(bullet.nestingLevel)&&bullet.nestingLevel>=0&&bullet.nestingLevel<=8?bullet.nestingLevel:0;
      const counterKey=loc([dp,bullet.listId]),state=listCounters.get(counterKey)||[];listCounters.set(counterKey,state);
      const label=v6NativeReadingListLabel(d.lists?.[bullet.listId]?.listProperties?.nestingLevels,level,state);
      inner='<span class="list-label">'+esc(label===null?"〔清單項〕":label)+'</span>'+inner;
      classes.push("indent-"+level);
      if(label===null)inner+=note("清單原生編號／樣式待核",pp.concat(t.bullet?["bullet"]:["paragraphStyle","bullet"]));
      if(t.bullet&&st.bullet&&(t.bullet.listId!==st.bullet.listId||(t.bullet.nestingLevel||0)!==(st.bullet.nestingLevel||0)))inner+=note("清單標記互相矛盾",pp.concat("bullet"));
     }
     out+="<"+tag+' class="'+classes.join(" ")+'"'+(headingId?' id="'+headingId+'"':"")+">"+inner+"</"+tag+">";
     if(t.positionedObjectIds!==undefined){if(!Array.isArray(t.positionedObjectIds))throw Error("V6_NATIVE_READING_POSITIONED");for(const k of t.positionedObjectIds)out+=embedded(d,dp,k,"positioned",pp.concat("positionedObjectIds"));}
    }else if(x.table){
     counts.tables++;const rows=x.table.tableRows;if(!Array.isArray(rows))throw Error("V6_NATIVE_READING_TABLE");
     out+='<div class="table-wrap"><table><tbody>';
     for(let j=0;j<rows.length;j++){
      const cells=rows[j]?.tableCells;if(!Array.isArray(cells))throw Error("V6_NATIVE_READING_CELLS");out+="<tr>";
      for(let k=0;k<cells.length;k++){counts.cells++;const c=cells[k],cs=c.tableCellStyle||{},span=(v,n)=>Number.isSafeInteger(v)&&v>1&&v<=1000?' '+n+'="'+v+'"':"",cp=q.concat("table","tableRows",String(j),"tableCells",String(k),"content");out+="<td"+span(cs.rowSpan,"rowspan")+span(cs.columnSpan,"colspan")+">"+content(c.content,cp,d,dp,depth+1)+"</td>";}
      out+="</tr>";
     }out+="</tbody></table></div>";
    }else if(x.tableOfContents)out+='<section class="toc"><h3>〔原生目錄〕</h3>'+content(x.tableOfContents.content,q.concat("tableOfContents","content"),d,dp,depth+1)+"</section>";
    else if(x.sectionBreak){counts.breaks++;out+='<div class="break">〔區段分隔〕</div>';}
    else out+=note("未支援："+keys[0],q.concat(keys[0]));
   }return out;
  }
  function tab(t,p,depth){
   if(depth>32||tabs.length>=128||!obj(t)||!obj(t.documentTab)||!obj(t.tabProperties)||!v6NativeDocsTabId(t.tabProperties.tabId)||tabs.some(x=>x.tabId===t.tabProperties.tabId))throw Error("V6_NATIVE_READING_TAB");
   const title=typeof t.tabProperties.title==="string"?t.tabProperties.title:"未命名分頁",anchor="tab-"+(tabs.length+1),d=t.documentTab,dp=p.concat("documentTab");
   tabs.push({tabId:t.tabProperties.tabId,title,anchor,depth});let out='<section class="tab" id="'+anchor+'"><h2>'+esc(title)+'</h2>';
   if(!d.body||!Array.isArray(d.body.content))throw Error("V6_NATIVE_READING_TAB_BODY");
   for(const kind of ["headers","body","footers","footnotes"]){
    if(kind==="body"){out+=content(d.body.content,dp.concat("body","content"),d,dp,0);continue;}
    if(d[kind]===undefined)continue;if(!obj(d[kind]))throw Error("V6_NATIVE_READING_SEGMENTS");
    for(const k of Object.keys(d[kind]).sort()){out+='<section class="segment"><h3>'+({headers:"頁首",footers:"頁尾",footnotes:"註腳"})[kind]+" "+esc(k)+'</h3>'+content(d[kind][k].content,dp.concat(kind,k,"content"),d,dp,0)+"</section>";}
   }
   for(const k of Object.keys(d.inlineObjects||{}).sort()){const ep=dp.concat("inlineObjects",k,"inlineObjectProperties","embeddedObject");if(!used.has(loc(ep.concat("imageProperties","contentUri"))))out+='<div class="segment">'+embedded(d,dp,k,"inline",ep)+'</div>';}
   for(const k of Object.keys(d.positionedObjects||{}).sort()){const ep=dp.concat("positionedObjects",k,"positionedObjectProperties","embeddedObject");if(!used.has(loc(ep.concat("imageProperties","contentUri"))))out+='<div class="segment">'+embedded(d,dp,k,"positioned",ep)+'</div>';}
   out+="</section>";if(t.childTabs!==undefined){if(!Array.isArray(t.childTabs))throw Error("V6_NATIVE_READING_CHILD_TABS");for(let i=0;i<t.childTabs.length;i++)out+=tab(t.childTabs[i],p.concat("childTabs",String(i)),depth+1);}return out;
  }
  let body="";for(let i=0;i<doc.tabs.length;i++)body+=tab(doc.tabs[i],["tabs",String(i)],0);
  // Independent walk: every API textRun.content, even in a future/unknown
  // structural field, must be projected exactly or explicitly retained here.
  // Do not drop text in unsupported elements. Canonical object order is stable.
  const all=new Map();let scanned=0;
  function scan(x,p,depth){if(++scanned>500000||depth>100)throw Error("V6_NATIVE_READING_SCAN");if(!x||typeof x!=="object")return;if(Array.isArray(x)){x.forEach((z,i)=>scan(z,p.concat(String(i)),depth+1));return;}for(const k of Object.keys(x).sort()){const z=x[k],q=p.concat(k);if(k==="textRun"&&obj(z)&&typeof z.content==="string")all.set(loc(q.concat("content")),z.content);scan(z,q,depth+1);}}
  scan(doc,[],0);
  let fallback=0;for(const [k,v] of all)if(!seen.has(k)){fallback++;body+='<section class="segment">'+note("未支援結構中的原文",JSON.parse(k))+run(v,JSON.parse(k))+'</section>';}
  if(all.size!==runs.length||runs.some(x=>all.get(x.locator)!==x.text))throw Error("V6_NATIVE_READING_RUN_COVERAGE");
  // Any image in the sanitized manifest not mapped to a known object must
  // still be explicitly listed; never fetch a source URI.
  for(const k of imageSet)if(!used.has(k))body+='<section class="segment">'+note("未定位圖片",JSON.parse(k))+'</section>';
  const allNotes=[...notes],noteKeys=new Set(notes.map(x=>JSON.stringify([x.kind,x.locator])));for(const x of evidence.unresolved){const k=JSON.stringify([x.kind,x.locator]);if(!noteKeys.has(k)){noteKeys.add(k);allNotes.push(x);}}
  const nav=tabs.map(t=>'<a href="#'+t.anchor+'">'+esc("　".repeat(Math.min(8,t.depth))+t.title)+'</a>'+headings.filter(h=>h.tab===t.anchor).map(h=>'<a class="heading-link" href="#'+h.id+'">'+esc(h.label)+'</a>').join("")).join(""),style=':root{color-scheme:light dark}body{font:17px/1.8 "Noto Sans CJK TC","Microsoft JhengHei",sans-serif;max-width:52rem;margin:2rem auto;padding:0 1rem;overflow-wrap:anywhere}header,nav,.segment{border-bottom:1px solid #8886;padding:.6rem 0}header p{margin:.45em 0}details{font-size:.86em;line-height:1.65;padding:.3em 0}summary{cursor:pointer;font-weight:650}details code{overflow-wrap:anywhere}h1{font-size:1.65em}@media(max-width:480px){body{margin:1rem auto;padding:0 .9rem}h1{font-size:1.4em}}nav a{display:block}h1,h2,h3,h4,h5,h6{line-height:1.4}.tab{margin:1.5rem 0}.paragraph{white-space:pre-wrap;min-height:1.2em;margin:.35em 0}.native-run{white-space:pre-wrap}.heading-link{margin-inline-start:1em;font-size:.92em}.speaker{border-inline-start:3px solid #8792a7;padding-inline-start:.6em}.speaker-user{border-color:#708dc6}.speaker-assistant,.speaker-character{border-color:#8c9e79}.bold{font-weight:700}.italic{font-style:italic}.underline{text-decoration:underline}.strike{text-decoration:line-through}.suggestedinsertion{border-bottom:2px dotted #349967}.suggesteddeletion{text-decoration:line-through;background:#b84b4b24}.sup{vertical-align:super;font-size:.8em}.sub{vertical-align:sub;font-size:.8em}.center{text-align:center}.end{text-align:end}.table-wrap{overflow:auto;margin:1em 0}table{border-collapse:collapse;width:100%}td{border:1px solid #8889;padding:.5em;vertical-align:top;min-width:4em}.notice,.image-ref,.break{display:inline-block;font-size:.85em;color:inherit;border:1px dashed #8888;padding:.15em .35em}.rule{display:block;border-top:1px solid #888;margin:.65em 0}.list-label{margin-right:.45em}.segment{margin:1em 0}'+Array.from({length:9},(_,i)=>'.indent-'+i+'{padding-inline-start:'+(i*1.3+1)+'em}').join("");
  const html='<!doctype html><html lang="zh-Hant"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src &#39;none&#39;; style-src &#39;unsafe-inline&#39;; base-uri &#39;none&#39;; form-action &#39;none&#39;"><title>'+esc(r.sourceName)+'</title><style>'+style+'</style></head><body><header><h1>'+esc(r.sourceName)+'</h1><p>私人衍生閱讀版（保存版本 '+esc(r.sourceVersion)+'）｜<a href="'+link(r.objectId)+'">原生結構證據</a></p><p>保留可見原文；圖片及特殊元素另核。</p><details id="technical-info"><summary>來源版本與技術核對</summary><p>SHA256 <code>'+r.sha256+'</code></p><p>非原生逐頁複製；原生編號、特殊元素與實際排版待核。建議模式：'+esc(doc.suggestionsViewMode||"UNREPORTED")+'，可見建議插入／刪除另作標記，不自動接受。</p></details></header><nav>'+nav+'</nav><main>'+body+'</main><section><details id="review-details"><summary>未完整呈現的結構／原生元素：'+allNotes.length+' 項</summary><p>保留於原生結構證據，以下為核對位置。</p><ol>'+allNotes.map((x,i)=>'<li id="review-'+(i+1)+'">'+esc(x.kind)+'：<code>'+esc(x.locator)+'</code></li>').join("")+'</ol></details>'+(imageDetails.length?'<details><summary>圖片證據定位：'+imageDetails.length+' 項</summary><ol>'+imageDetails.map(x=>'<li>'+esc(x.status)+'：<code>'+esc(x.locator)+'</code></li>').join("")+'</ol></details>':"")+'</section></body></html>';
  if(html.length>8*1024*1024)throw Error("V6_NATIVE_READING_HTML_LIMIT");
  const audit=verify(html,runs);return {revision:REV,html,outline:headings.map((x,i)=>({number:i+1,id:x.id})),tabs:tabs.map(({tabId,anchor,depth})=>({tabId,anchor,depth})),counts,sourceTextRuns:runs.length,sourceUnits:units,unsupportedTextRuns:fallback,unresolvedElements:allNotes.length,manifestImages:imageSet.size,staticAudit:audit,authority:"DERIVED_ONLY",renderVerified:false,nativeLayoutVerified:false,attachmentsVerified:false};
 }
 function verify(html,runs){
  const decode=s=>s.replace(/&(amp|lt|gt|quot|#39|#13);/g,(_,k)=>({amp:"&",lt:"<",gt:">",quot:'"', "#39":"'", "#13":"\r"})[k]),matches=[...html.matchAll(/<span class="native-run(?: [a-z]+)*" data-run="([0-9]+)">([^<]*)<\/span>/g)];
  if(matches.length!==runs.length||matches.some((m,i)=>Number(m[1])!==i+1||decode(m[2])!==runs[i].text))throw Error("V6_NATIVE_READING_TEXT_READBACK");
  return {exactApiTextRuns:true,textRuns:runs.length,sourceUnits:runs.reduce((n,x)=>n+x.text.length,0),renderVerified:false};
 }
 return {REV,render,verify};
}

/* Read the exact sealed preservation receipt and bytes; the adapter does not
 * trust caller-supplied HTML, JSON, URLs, object IDs or hashes. */
function v6NativeReadingEvidenceView(S,io,b,job,kind){
 const same=(x,y)=>S.canonical(x)===S.canonical(y),hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),shared=kind==="SHARED",owner=kind==="OWNER";
 if(!shared&&!owner||!b||b.scope!=="PRIVATE_ISOLATED"||b.approved!==true||!job||!v6SharedFileId(job.sourceId)||!/^[0-9]{1,40}$/.test(job.sourceVersion)||!io.current()||!io.checkBinding(b))throw Error("V6_NATIVE_READING_EVIDENCE_BINDING");
 const scope=shared?"v6_shared_preservation":"v6_native_evidence",ptr=io.head(scope),seal=io.head(scope+"_binding"),expected=io.digestText(S.canonical({writerId:b.writerId,rootId:b.rootId,folderId:b.folderId,journalFolderId:b.journalFolderId}));
 if(!ptr&&!seal)return null;if(!ptr||!seal||seal.digest!==expected)throw Error("V6_NATIVE_READING_EVIDENCE_SEAL");
 const store=S.build(io,scope),h=store.loadHeader();if(!h||!same(h.ptr,ptr)||h.state.binding!==expected)throw Error("V6_NATIVE_READING_EVIDENCE_POINTER");
 const stable=()=>io.current()&&io.checkBinding(b)&&same(io.head(scope),ptr)&&same(io.head(scope+"_binding"),seal),m=shared?v6SharedPreservationApprovalIdentity(job):null,observed=[];
 function read(type,item="",max=b.maxBytes){
  if(!stable())throw Error("V6_NATIVE_READING_EVIDENCE_CHANGED");
  const rep="DOCS_"+type,k=shared?v6SharedEvidenceKey(S,io.digestText,b,{...job,representation:rep,item}):v6NativeEvidenceKey(io.digestText,b,job.sourceId,job.sourceVersion,type,item),load=store.loadKeys([k]);
  if(!load||!same(load.ptr,ptr)||load.state.revision!==h.state.revision)throw Error("V6_NATIVE_READING_EVIDENCE_POINTER");
  const r=load.state.rows[k];if(!r)return {status:"MISSING_RECEIPT"};
  if(r.key!==k||r.sourceId!==job.sourceId||r.sourceVersion!==job.sourceVersion||r.item!==item||!v6SharedFileId(r.objectId)||[job.sourceId,b.rootId,b.folderId,b.journalFolderId].includes(r.objectId)||!hex(r.sha256)||!Number.isSafeInteger(r.bytes)||r.bytes<1||r.bytes>8*1024*1024||!r.summary)throw Error("V6_NATIVE_READING_EVIDENCE_ROW");
  if(shared?(!v6SharedEvidenceRecordValid(S,b,r)||!same(r.sourceIdentity,m)||r.sourceScope!==job.sourceScope||r.representation!==rep):(r.kind!==type||r.name!=="V6_EVIDENCE_"+k||!["WRITE_INTENT","VERIFIED"].includes(r.phase)||!v6SharedEvidenceMime(rep,r.mime)))throw Error("V6_NATIVE_READING_EVIDENCE_ROW");
  if(shared?r.status!=="PRIVATE_VERIFIED":r.phase!=="VERIFIED")return {status:"WRITE_INTENT_ONLY"};
  if(r.bytes>Math.min(b.maxBytes,max))return {status:"EVIDENCE_OBJECT_SIZE_LIMIT"};
  const version=shared?r.destinationVersion:r.copyVersion;
  if(!/^[0-9]{1,40}$/.test(version))throw Error("V6_NATIVE_READING_EVIDENCE_VERSION");
  const exact=t=>t&&t.id===r.objectId&&t.name===r.name&&t.mime===r.mime&&t.version===version&&t.ownedByMe===true&&t.shared===false&&t.trashed===false&&!t.driveId&&same(t.parents,[b.folderId])&&t.appProperties?.novelV6Writer===b.writerId&&t.appProperties?.novelV6Intent===k;
  try{
  if(!exact(io.meta(r.objectId,true))||io.ownerOnly(r.objectId)!==true)return {status:"LOCATION_OR_PERMISSION_REVIEW"};
  const x=io.readPrivate(r.objectId,b);
  if(!x||!exact(x.meta)||!x.bytes||x.bytes.length!==r.bytes||io.digestBytes(x.bytes)!==r.sha256||!exact(io.meta(r.objectId,true))||io.ownerOnly(r.objectId)!==true)return {status:"BYTES_OR_VERSION_REVIEW"};
  if(!stable())throw Error("V6_NATIVE_READING_EVIDENCE_CHANGED");
  observed.push(()=>exact(io.meta(r.objectId,true))&&io.ownerOnly(r.objectId)===true);
  return {status:"PRIVATE_BYTES_RECHECKED",receipt:r,version,bytes:x.bytes};
  }catch(e){if(!e?.v5Deferred&&[403,404].includes(Number(e?.httpStatus||e?.statusCode||e?.code)))return {status:"PRIVATE_ACCESS_REVIEW"};throw e;}
 }
 const x=read("STRUCTURE");if(x.status!=="PRIVATE_BYTES_RECHECKED")return {status:x.status};
 const doc=JSON.parse(v6StrictUtf8(x.bytes)),plan=v6NativeEvidencePlan(doc,true),proof=shared?v6NativeCopyCandidateStructure(m,doc,io.digestText):inspectV6NativeDocument(doc,io.digestText),s=x.receipt.summary;
 if(doc.documentId!==job.sourceId||proof.sha256!==s.structureSha256||!same(plan.images.map(z=>z.locator),s.imageLocators)||!same(plan.unresolved,s.unresolved)||plan.images.some(z=>z.uri!=="TEMPORARY_URI_OMITTED")||shared&&proof.tabs!==s.apiTabs)throw Error("V6_NATIVE_READING_MANIFEST");
 const images=Object.create(null),refs=[];let checked=0,total=0;
 for(const z of plan.images){
  if(job.captureImages!==true){images[z.locator]={status:"IMAGE_CAPTURE_NOT_APPROVED"};continue;}
  if(checked>=8||total>=4*1024*1024){images[z.locator]={status:"IMAGE_READBACK_BUDGET_PENDING"};continue;}
  checked++;const q=read("IMAGE",z.locator,4*1024*1024-total);if(q.status!=="PRIVATE_BYTES_RECHECKED"){images[z.locator]={status:q.status};continue;}
  total+=q.bytes.length;const r=q.receipt;
  if(r.summary.structureSha256!==s.structureSha256||r.summary.locator!==z.locator||v6ImageSignature(q.bytes,r.mime)!==true){images[z.locator]={status:"IMAGE_STRUCTURE_OR_SIGNATURE_REVIEW"};continue;}
  images[z.locator]={status:q.status,objectId:r.objectId,sha256:r.sha256,mime:r.mime,signatureVerified:true};refs.push({key:r.key,objectId:r.objectId,version:q.version,sha256:r.sha256});
 }
 if(!stable())throw Error("V6_NATIVE_READING_EVIDENCE_CHANGED");
 const receipt=x.receipt,sourceName=shared?m.name:typeof doc.title==="string"?doc.title:job.sourceId;
 return {status:"NATIVE_READING_EVIDENCE_RECHECKED",doc,images,source:{sourceId:job.sourceId,sourceVersion:job.sourceVersion,sourceName,objectId:receipt.objectId,sha256:receipt.sha256,key:receipt.key,version:x.version},refs,stable,fresh:()=>stable()&&observed.every(fn=>fn())&&stable(),kind,sourceCurrentVerified:false};
}

/* Explicit historical review, not a publication grant or a live source claim.
 * The caller must supply the existing fixed private control, never raw JSON. */
function v6SharedNativeReadingPreview(S,io,b,table,job){
 if(!v6SharedPreservationJobs(S,table).some(j=>S.canonical(j)===S.canonical(job))||job.representation!=="DOCS_EVIDENCE_BUNDLE")throw Error("V6_NATIVE_READING_APPROVAL");
 const v=v6NativeReadingEvidenceView(S,io,b,job,"SHARED");
 if(!v||v.status!=="NATIVE_READING_EVIDENCE_RECHECKED")return {status:v?.status||"EVIDENCE_NOT_INITIALIZED",overall:"PARTIAL",authority:"DERIVED_ONLY",persisted:false,renderVerified:false};
 const r=createV6NativeReading().render(v.doc,v.source,v.images);
 if(!v.fresh())throw Error("V6_NATIVE_READING_EVIDENCE_CHANGED");
 return {status:"NATIVE_READING_PRIVATE_CANDIDATE",overall:"PARTIAL",authority:"DERIVED_ONLY",source:v.source,evidenceRefs:v.refs,rendered:r,persisted:false,publicAuthorized:false,currentSourceVerified:false,renderVerified:false};
}

function testV6NativeReading(){
 const R=createV6NativeReading(),out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},fail=f=>{try{f();return false}catch(e){return true}},p=t=>({paragraph:{elements:[{textRun:{content:t}}]}}),source={sourceId:"src",sourceVersion:"7",objectId:"proof",sha256:"a".repeat(64),sourceName:"<測試>"},image={inlineObjectProperties:{embeddedObject:{title:"圖<script>",imageProperties:{contentUri:"TEMPORARY_URI_OMITTED"}}}},doc={documentId:"src",tabs:[{tabProperties:{tabId:"t.0",title:"主頁"},documentTab:{body:{content:[{paragraph:{paragraphStyle:{namedStyleType:"HEADING_2"},elements:[{textRun:{content:"章節\n",textStyle:{bold:true}}}]}},p("原文 & <script> 😀\r\n"),{paragraph:{paragraphStyle:{bullet:{listId:"l",nestingLevel:1}},elements:[{textRun:{content:"清單\n",textStyle:{italic:true}}}]}},{table:{tableRows:[{tableCells:[{tableCellStyle:{columnSpan:2},content:[p("表格內文\n")]}]}]}},{paragraph:{elements:[{inlineObjectElement:{inlineObjectId:"i"}},{footnoteReference:{footnoteId:"f",footnoteNumber:"1"}},{pageBreak:{}},{equation:{}},{textRun:{content:"末句\n"}}]}},{tableOfContents:{content:[p("目錄文字\n")]}},{future:{content:[p("未知結構也有原文\n")]}}]},headers:{h:{content:[p("頁首\n")]}},footers:{f:{content:[p("頁尾\n")]}},footnotes:{f:{content:[p("註腳全文\n")]}},lists:{l:{listProperties:{nestingLevels:[{}, {glyphSymbol:"•"}]}}},inlineObjects:{i:image}},childTabs:[{tabProperties:{tabId:"t.abc123",title:"子頁"},documentTab:{body:{content:[p("子頁內容\n")]}}}]}]};
 const locator=v6NativeEvidencePlan(doc,true).images[0].locator,img={[locator]:{status:"PRIVATE_BYTES_RECHECKED",objectId:"img",sha256:"b".repeat(64),mime:"image/png",signatureVerified:true}},x=R.render(doc,source,img);
 ok("all nested tabs plus navigation",x.tabs.length===2&&x.html.includes('href="#tab-2"')&&x.html.includes("子頁內容"));
 ok("headings bold and escaped exact text runs",x.counts.headings===1&&x.html.includes('<h2 class="paragraph heading" id="heading-1">')&&x.html.includes("native-run bold")&&x.html.includes("&lt;script&gt;")&&!x.html.includes("<script>"));
 ok("actual table semantic markup and merged cell",x.counts.tables===1&&x.counts.cells===1&&x.html.includes('<td colspan="2">')&&x.html.includes("表格內文"));
 ok("list nesting with real bullet, no guessed numbering",x.counts.listItems===1&&x.html.includes("indent-1")&&x.html.includes("•"));
 ok("headers footers footnotes and original toc preserved",["頁首","頁尾","註腳全文","目錄文字"].every(t=>x.html.includes(t))&&x.counts.footnoteRefs===1);
 ok("unsupported future text run kept once",x.unsupportedTextRuns===1&&x.html.split("未知結構也有原文").length===2&&x.unresolvedElements>=2);
 ok("all original API text runs verified",x.sourceTextRuns===11&&x.staticAudit.exactApiTextRuns&&x.staticAudit.sourceUnits===x.sourceUnits&&!x.renderVerified);
 ok("private verified image reference only",x.counts.verifiedImageLinks===1&&x.html.includes("https://drive.google.com/open?id=img")&&!x.html.includes("TEMPORARY_URI_OMITTED")&&!x.html.includes("<img"));
 const missing=R.render(doc,source);ok("missing image explicit, no link or claimed attachment proof",missing.counts.unresolvedImages===1&&missing.html.includes("NO_VERIFIED_IMAGE_RECEIPT")&&!missing.attachmentsVerified);
 ok("missing image counted in review and short body reference",missing.unresolvedElements===x.unresolvedElements+1&&missing.html.includes('id="review-details"')&&missing.html.includes('圖片待核；<a href="#review-')&&!missing.html.slice(missing.html.indexOf("<main>"),missing.html.indexOf("</main>")).includes("NO_VERIFIED_IMAGE_RECEIPT"));
 ok("technical SHA in collapsed details",x.html.includes('<details id="technical-info">')&&x.html.indexOf(source.sha256)>x.html.indexOf('<details id="technical-info">'));
 ok("unrelated image locator rejected",fail(()=>R.render(doc,source,{"unrelated":img[locator]})));
 ok("unsanitized capability URL rejected",fail(()=>R.render(JSON.parse(JSON.stringify(doc).replace("TEMPORARY_URI_OMITTED","https://lh3.googleusercontent.com/private")),source)));
 ok("source ID mismatch rejected",fail(()=>R.render(doc,{...source,sourceId:"other"})));
 ok("text corruption detected by static run verifier",fail(()=>R.verify('<span class="native-run" data-run="1">改寫</span>',[{text:"原文"}])));
 ok("duplicate or reordered text run markers rejected",fail(()=>R.verify('<span class="native-run" data-run="2">甲</span>',[{text:"甲"}])));
 ok("legacy body only rejected instead of claiming all tabs",fail(()=>R.render({documentId:"src",body:{content:[p("原文")]}},source)));
 ok("known unsupported special elements visible",x.html.includes("未支援：equation")&&x.html.includes("〔換頁〕"));
 ok("unsafe target identifier cannot become link",R.render(doc,source,{[locator]:{...img[locator],objectId:'img" onclick="x'}}).counts.verifiedImageLinks===0);
 ok("duplicate tab IDs denied",fail(()=>R.render({...doc,tabs:[doc.tabs[0],doc.tabs[0]]},source)));
 const plain={documentId:"src",tabs:[{tabProperties:{tabId:"t.0",title:"對話"},documentTab:{body:{content:[p("第三十六輪｜續寫\n"),p("使用者：原文\n"),p("莉雅／回覆：回答\n"),p("## 明示標題\n")]}}}]};
 const y=R.render(plain,source,{}, {kind:"conversation",roles:[{label:"使用者",kind:"user"},{label:"莉雅／回覆",kind:"assistant"}]});
 ok("normal native paragraphs with explicit turn/Markdown heading get navigable outline",y.outline.length===2&&y.html.includes('href="#heading-1"')&&y.html.includes('href="#heading-2"')&&y.counts.headings===2);
 ok("configured inline native speaker roles without altering text runs",y.html.includes("speaker speaker-user")&&y.html.includes("speaker speaker-assistant")&&y.staticAudit.exactApiTextRuns);
 ok("unconfigured native speaker is not guessed",!R.render(plain,source).html.includes('class="paragraph speaker'));
 ok("duplicate heading anchors are independent",R.render({...plain,tabs:[{...plain.tabs[0],documentTab:{body:{content:[p("## A\n"),p("## A\n")]}}}]},source).outline.map(x=>x.id).join(",")==="heading-1,heading-2");
 return out;
}

function testV6NativeReadingEvidence(S){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},fail=f=>{try{f();return false}catch(e){return true}},clone=x=>JSON.parse(JSON.stringify(x)),digest=s=>{let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);},hash=b=>digest(JSON.stringify(Array.from(b))),encode=s=>{const a=[];for(const c of s){const n=c.codePointAt(0);if(n<128)a.push(n);else if(n<2048)a.push(192|n>>6,128|n&63);else if(n<65536)a.push(224|n>>12,128|n>>6&63,128|n&63);else a.push(240|n>>18,128|n>>12&63,128|n>>6&63,128|n&63);}return a;};
 const b={writerId:"writer",rootId:"root",folderId:"private",journalFolderId:"journal",scope:"PRIVATE_ISOLATED",approved:true,maxBytes:8*1024*1024,allowInitialize:true},job={sourceId:"source",sourceVersion:"7",sourceName:"測試",sourceMime:"application/vnd.google-apps.document",sourceParents:[],sourceDriveId:null,sourceScope:"v6_shared_visible",representation:"DOCS_EVIDENCE_BUNDLE",privateApproved:true,publicPlacementRequested:false,captureImages:true,captureRevisionExports:false},table={schema:1,ownerApproved:true,authority:"SHARED_PRIVATE_PRESERVATION_ONLY",revision:1,digest:"a".repeat(64),jobs:[job]},m=v6SharedPreservationApprovalIdentity(job);
 const doc={documentId:"source",revisionId:"r1",title:"測試",tabs:[{tabProperties:{tabId:"t.0",title:"主頁"},documentTab:{body:{content:[{paragraph:{elements:[{textRun:{content:"完整原文\n"}},{inlineObjectElement:{inlineObjectId:"i"}}]}}]},inlineObjects:{i:{inlineObjectProperties:{embeddedObject:{imageProperties:{contentUri:"https://lh3.googleusercontent.com/capability"}}}}}}}]};
 const plan=v6NativeEvidencePlan(doc,true),locator=plan.images[0].locator;
 function fixture(kind){
  const heads=new Map(),objects=new Map(),dest=new Map();let seq=0;const f={dest,current:true,owner:true,reads:0};
  const storage={digest,lock:fn=>fn(),head:k=>heads.get(k)||null,setHead:(k,v)=>heads.set(k,clone(v)),put:(s,v)=>{const k="j"+(++seq);objects.set(k,clone(v));return k;},get:k=>objects.get(k)};
  f.io={...storage,digestText:digest,digestBytes:hash,current:()=>f.current,checkBinding:()=>true,meta:k=>dest.has(k)?clone(dest.get(k).meta):null,ownerOnly:()=>f.owner,readPrivate:k=>{f.reads++;return dest.has(k)?clone(dest.get(k)):null;}};
  const shared=kind==="SHARED",journal=shared?buildV6TransferJournal(S,storage,b,"v6_shared_preservation"):buildV6NativeEvidenceJournal(S,storage,b),proof=shared?v6NativeCopyCandidateStructure(m,doc,digest):inspectV6NativeDocument(doc,digest);
  f.add=(type,item,bytes,mime,summary,verified=true)=>{
   const rep="DOCS_"+type,key=shared?v6SharedEvidenceKey(S,digest,b,{...job,representation:rep,item}):v6NativeEvidenceKey(digest,b,job.sourceId,job.sourceVersion,type,item),objectId="obj"+(++seq),ext=v6SharedEvidenceExt(mime),base={key,sourceId:job.sourceId,sourceVersion:job.sourceVersion,item,objectId,mime,bytes:bytes.length,sha256:hash(bytes),summary},row=shared?{...base,sourceIdentity:m,sourceScope:job.sourceScope,representation:rep,authority:"SHARED_PRIVATE_PRESERVATION_ONLY",path:"PRIVATE_SHARED/source/7/EVIDENCE/"+rep+"_"+key+"."+ext,name:"V6_SHARED_EVIDENCE_"+key+"."+ext,status:"WRITE_INTENT"}:{...base,kind:type,name:"V6_EVIDENCE_"+key,phase:"WRITE_INTENT"};
   journal.lock(()=>{journal.put(key,row);if(verified)journal.put(key,shared?{...row,status:"PRIVATE_VERIFIED",destinationVersion:"1"}:{...row,phase:"VERIFIED",copyVersion:"1"});});
   dest.set(objectId,{meta:{id:objectId,name:row.name,mime,version:"1",ownedByMe:true,shared:false,trashed:false,parents:[b.folderId],appProperties:{novelV6Writer:b.writerId,novelV6Intent:key}},bytes});return objectId;
  };
  f.structure=()=>f.add("STRUCTURE","",encode(S.canonical(plan.sanitized)),"application/json",{structureSha256:proof.sha256,docsRevision:"r1",apiTabs:proof.tabs,imageLocators:[locator],unresolved:plan.unresolved});
  f.image=(summary={},verified=true)=>f.add("IMAGE",locator,[137,80,78,71,13,10,26,10],"image/png",{structureSha256:proof.sha256,locator,...summary},verified);
  f.view=(j=job)=>v6NativeReadingEvidenceView(S,f.io,b,j,kind);
  f.preview=(j=job,t=table)=>v6SharedNativeReadingPreview(S,f.io,b,t,j);
  return f;
 }
 ok("real Google Docs tab identifier accepted by both original and shared evidence paths",v6NativeDocsTabId("t.0")&&v6NativeCopyCandidateStructure(m,doc,digest).tabs===1&&inspectV6NativeDocument(doc,digest).tabs===1);
 ok("tab identifier remains a separate constrained domain",!v6NativeDocsTabId("bad/identifier")&&!v6SharedFileId("t.0"));
 let f=fixture("SHARED");ok("missing journal no native reading",f.preview().status==="EVIDENCE_NOT_INITIALIZED");
 f.structureId=f.structure();let r=f.preview();ok("real sealed structure bytes feed reader; absent image visibly pending",r.status==="NATIVE_READING_PRIVATE_CANDIDATE"&&r.rendered.counts.unresolvedImages===1&&r.rendered.staticAudit.exactApiTextRuns&&r.source.version==="1"&&!r.persisted&&!r.currentSourceVerified);
 f.imageId=f.image();r=f.preview();ok("same version verified attachment produces private evidence link",r.rendered.counts.verifiedImageLinks===1&&r.evidenceRefs[0].objectId===f.imageId&&r.rendered.html.includes("完整原文"));
 ok("link comes only from verified child object; no source URL",!r.rendered.html.includes("googleusercontent.com")&&r.rendered.html.includes("id="+f.imageId));
 ok("unapproved bundle version rejected before reading",fail(()=>f.preview({...job,sourceVersion:"8"})));
 const old=f.view();f.current=false;ok("approval revocation invalidates captured pin",!old.stable()&&fail(()=>f.preview()));f.current=true;
 f.dest.get(f.imageId).meta.version="2";r=f.preview();ok("human modification to image removes usable link",r.rendered.counts.verifiedImageLinks===0&&r.rendered.html.includes("LOCATION_OR_PERMISSION_REVIEW"));
 f.dest.get(f.imageId).meta.version="1";f.dest.get(f.imageId).bytes[0]=0;r=f.preview();ok("child byte mismatch explicit",r.rendered.html.includes("BYTES_OR_VERSION_REVIEW")&&r.evidenceRefs.length===0);
 f.dest.get(f.structureId).meta.shared=true;const n=f.reads;r=f.preview();ok("shared structure copy not read",r.status==="LOCATION_OR_PERMISSION_REVIEW"&&f.reads===n);
 f=fixture("SHARED");f.structure();f.image({structureSha256:"0".repeat(64)});ok("same source ID/version insufficient if structure hash differs",f.preview().rendered.html.includes("IMAGE_STRUCTURE_OR_SIGNATURE_REVIEW"));
 f=fixture("SHARED");f.structure();f.image({},false);ok("pending intent cannot produce image link",f.preview().rendered.html.includes("WRITE_INTENT_ONLY"));
 f=fixture("SHARED");f.structure();f.image();const deny={...job,captureImages:false};ok("no image authorization means no child object read",f.preview(deny,{...table,jobs:[deny]}).rendered.html.includes("IMAGE_CAPTURE_NOT_APPROVED")&&f.reads===1);
 f=fixture("OWNER");f.structure();f.image();const v=f.view();ok("owner evidence journal uses independent keys and copyVersion",v.status==="NATIVE_READING_EVIDENCE_RECHECKED"&&v.source.version==="1"&&v.refs.length===1&&createV6NativeReading().render(v.doc,v.source,v.images).counts.verifiedImageLinks===1);
 ok("sanitized contentUrl and contentUri hash normalize consistently for owner",(()=>{const x=clone(doc);x.tabs[0].documentTab.body.content[0].paragraph.elements.push({future:{contentUrl:"https://example.test/x"}});return inspectV6NativeDocument(x,digest).sha256===inspectV6NativeDocument(v6NativeEvidencePlan(x,true).sanitized,digest).sha256;})());
 return out;
}

function v6NativeReadingGrantValid(p){
 const id=v6SharedFileId,keys=["sourceId","sourceVersion","sourceKind","projectId","lineId","editionId","path","chapter","category","roles","privateApproved","publicPlacementRequested"];
 if(!p||Object.keys(p).length!==keys.length||keys.some(k=>!Object.prototype.hasOwnProperty.call(p,k))||![p.sourceId,p.projectId,p.lineId,p.editionId].every(id)||!/^[0-9]{1,40}$/.test(p.sourceVersion||"")||!["OWNER","SHARED"].includes(p.sourceKind)||typeof p.path!=="string"||!p.path.startsWith("小說/")||p.path.length>1600||p.path.split("/").length<3||p.path.split("/").some(x=>!x||x==="."||x===".."||x.startsWith(".")||/[\\\u0000-\u001f\u007f]/.test(x))||!["chapter","conversation","research","setting","character","planning","mixed"].includes(p.category)||p.category==="chapter"&&(!Number.isSafeInteger(p.chapter)||p.chapter<1)||p.category!=="chapter"&&p.chapter!==null||!Array.isArray(p.roles)||p.roles.length>32||p.roles.some(x=>!x||Object.keys(x).length!==2||typeof x.label!=="string"||!x.label.trim()||x.label.length>80||/[\r\n]/.test(x.label)||!["user","assistant","character","other"].includes(x.kind))||new Set(p.roles.map(x=>x.label)).size!==p.roles.length||p.privateApproved!==true||p.publicPlacementRequested!==false)return false;
 return true;
}
function v6NativeReadingGrants(S,table,optional=false){
 if(!table||table.schema!==1||table.ownerApproved!==true||!Number.isSafeInteger(table.revision)||table.revision<1||!/^[a-f0-9]{64}$/.test(table.digest||""))throw Error("V6_NATIVE_READING_CONTROL");
 const grants=optional&&table.nativeReadingSources===undefined?[]:table.nativeReadingSources;
 if(!Array.isArray(grants)||grants.length>10000)throw Error("V6_NATIVE_READING_CONTROL");
 const seen=new Set();for(const p of grants){if(!v6NativeReadingGrantValid(p))throw Error("V6_NATIVE_READING_GRANT");const k=S.canonical([p.sourceId,p.sourceVersion,p.sourceKind]);if(seen.has(k))throw Error("V6_NATIVE_READING_DUPLICATE");seen.add(k);}
 return grants;
}
function v6NativeReadingGrant(S,table,request){
 if(!request||Object.keys(request).sort().join(",")!=="sourceId,sourceKind,sourceVersion"||!v6SharedFileId(request.sourceId)||!/^[0-9]{1,40}$/.test(request.sourceVersion||"")||!["OWNER","SHARED"].includes(request.sourceKind))throw Error("V6_NATIVE_READING_CONTROL");
 return v6NativeReadingGrants(S,table).find(p=>p.sourceId===request.sourceId&&p.sourceVersion===request.sourceVersion&&p.sourceKind===request.sourceKind)||null;
}
/* A continuing OWNER grant is separate from an exact historical grant.
 * The explicit native-source policy still fixes source identity and parent.
 * No SHARED follow grant, route-wide discovery, publication or source write. */
function v6NativeReadingFollowOwners(S,table){
 const exact=v6NativeReadingGrants(S,table,true),rules=table.nativeReadingFollowOwners===undefined?[]:table.nativeReadingFollowOwners;
 if(!Array.isArray(rules)||exact.length+rules.length>10000)throw Error("V6_NATIVE_READING_FOLLOW_CONTROL");
 if(!rules.length)return [];
 const native=v6NativeSourcePolicy({...table,autoNative:[]},null).exact,seen=new Set(exact.filter(x=>x.sourceKind==="OWNER").map(x=>x.sourceId));
 for(const p of rules){
  if(!p||p.sourceVersion!=="CURRENT"||p.sourceKind!=="OWNER"||!v6NativeReadingGrantValid({...p,sourceVersion:"1"})||seen.has(p.sourceId)||!native.some(x=>x.sourceId===p.sourceId&&x.privateApproved===true))throw Error("V6_NATIVE_READING_FOLLOW_RULE");
  seen.add(p.sourceId);
 }
 return rules;
}
function v6NativeReadingResolve(S,table,request,metadata,ownerOnly,excluded,excludedParent=excluded){
 if(request?.sourceVersion!=="CURRENT")return v6NativeReadingGrant(S,table,request);
 if(Object.keys(request).sort().join(",")!=="sourceId,sourceKind,sourceVersion"||request.sourceKind!=="OWNER"||!v6SharedFileId(request.sourceId))throw Error("V6_NATIVE_READING_FOLLOW_REQUEST");
 const p=v6NativeReadingFollowOwners(S,table).find(x=>x.sourceId===request.sourceId);
 if(!p||excluded(request.sourceId))return null;
 const rule=v6NativeSourcePolicy({...table,autoNative:[]},null).exact.find(x=>x.sourceId===p.sourceId);
 const m=metadata(p.sourceId);
 if(!m||m.id!==p.sourceId||m.mime!=="application/vnd.google-apps.document"||m.name!==rule.sourceName||m.ownedByMe!==true||m.shared!==false||m.trashed!==false||m.driveId||m.canDownload!==true||!Array.isArray(m.parents)||m.parents.length!==1||m.parents[0]!==rule.sourceParentId||excludedParent(m.parents[0])||m.appProperties?.novelV6Writer||m.appProperties?.novelV6Derived||m.appProperties?.novelV6Intent||!/^[0-9]{1,40}$/.test(m.version||"")||ownerOnly(p.sourceId)!==true)return null;
 return {...p,sourceVersion:m.version};
}
function v6NativeReadingBinding(S,cfg,inv,writer,controlIds){
 const b=cfg?.bindings?.reading,eq=(x,y)=>S.canonical(x)===S.canonical(y),t=cfg?.bindings?.transfer,p=cfg?.bindings?.placement;
 if(!b||!t||!p||!inv||cfg.nativeReadingApproved!==true||inv.nativeReadingApproved!==true||cfg.isolated!==true||cfg.writerId!==writer||inv.writerId!==writer||b.writerId!==writer||b.rootId!==t.rootId||inv.rootId!==b.rootId||!eq(inv.v6TransferBinding,t)||!eq(inv.v6PlacementBinding,p)||!eq(inv.v6ReadingBinding,b)||!eq(inv.v6NativeEvidenceBinding||null,cfg.bindings.nativeEvidence||null)||!eq(inv.v6NativeBinding||null,cfg.bindings.native||null)||b.scope!=="PRIVATE_ISOLATED"||b.approved!==true||b.allowInitialize!==false||![b.folderId,b.journalFolderId,b.rootId].every(v6SharedFileId)||!Number.isSafeInteger(b.maxBytes)||b.maxBytes<1||b.maxBytes>8*1024*1024)throw Error("V6_NATIVE_READING_BINDING");
 const forbidden=[b.rootId,t.folderId,t.journalFolderId,p.mirrorId,p.journalFolderId,inv.folderId,...(p.anchor||[]).map(x=>x.id),...controlIds,...[inv.v6NativeBinding,inv.v6NativeEvidenceBinding].filter(Boolean).flatMap(x=>[x.folderId,x.journalFolderId])];
 if(b.folderId===b.journalFolderId||forbidden.includes(b.folderId)||forbidden.includes(b.journalFolderId))throw Error("V6_NATIVE_READING_BINDING_COLLISION");
 return b;
}
/* Explicit one-edition isolated GAS operation. Requires existing registered,
 * sealed v6_reading folder/journal plus exact approved nativeReadingSources
 * entry in the already-fixed runtime job table. Never self-initializes. */
function novelV6NativeReadingEdition(request){
 if(novelV5ActiveBudget_)throw Error("V6_NATIVE_READING_BUSY");
 const props=PropertiesService.getScriptProperties(),retry="NOVEL_V6_RUNTIME_RETRY_NATIVE_READING",budget=NovelV5Budget.create(()=>Date.now(),()=>props.getProperty(retry),t=>props.setProperty(retry,String(t)),{ms:110000,fetch:260,drive:190,blob:100});
 novelV5ActiveBudget_=budget;
 try{return novelV6NativeReadingEdition_(request,budget,null);}
 finally{novelV5ActiveBudget_=null;}
}
function novelV6NativeReadingEdition_(request,budget,selection){
 const props=PropertiesService.getScriptProperties(),cfgRaw=props.getProperty("NOVEL_V6_RUNTIME_CONFIG"),invRaw=props.getProperty("NOVEL_RULE_INVENTORY_CONFIG"),setupRaw=props.getProperty("NOVEL_V6_READING_SETUP_PROGRESS"),cfg=JSON.parse(cfgRaw||"null"),inv=JSON.parse(invRaw||"null"),writer=ScriptApp.getScriptId(),S=NovelV5Store;
 if(!budget||novelV5ActiveBudget_!==budget)throw Error("V6_NATIVE_READING_BUDGET");
 if(!v6ReadingSetupReady(cfg,inv,JSON.parse(setupRaw||"null")))throw Error("V6_NATIVE_READING_SETUP_REQUIRED");
 if(selection&&(!v6NativeReadingScheduleEnabled(cfg,inv)||!selection.current()))return {status:"NATIVE_READING_SELECTION_CHANGED",overall:"PARTIAL"};
 const controls=["NOVEL_V6_RUNTIME_JOBS_BINDING","NOVEL_V6_GITHUB_READING_BINDING","NOVEL_V6_SCOPE_POLICY_BINDING","NOVEL_V6_ROUTE_TABLE_BINDING","NOVEL_V6_LEGACY_INDEX_BINDING","NOVEL_V6_SHARED_PRESERVATION_CONTROL_BINDING","NOVEL_V6_SYNTHETIC_FIXTURE_BINDING"],raw=Object.fromEntries(controls.map(k=>[k,props.getProperty(k)])),controlIds=Object.values(raw).filter(Boolean).map(s=>JSON.parse(s)).filter(Boolean).flatMap(x=>[x.fileId,x.folderId,x.controlFolderId].filter(Boolean)),b=v6NativeReadingBinding(S,cfg,inv,writer,controlIds);
 const storage=novelV5PrivateIO_(b.journalFolderId,writer),same=(x,y)=>S.canonical(x)===S.canonical(y);
  return storage.lock(()=>{
   if(selection&&!selection.current())return {status:"NATIVE_READING_SELECTION_CHANGED",overall:"PARTIAL"};
   const name="NOVEL_V6_RUNTIME_JOBS_BINDING",table=novelV6FixedControl_(name,budget,()=>true);
   if(selection&&(!table||table.digest!==selection.digest||table.revision!==selection.revision))return {status:"NATIVE_READING_SELECTION_CHANGED",overall:"PARTIAL"};
   const follow=request?.sourceVersion==="CURRENT";
   // Follow rules are only used by the separately approved scheduler.
   if(follow&&(!selection||!v6NativeReadingScheduleEnabled(cfg,inv)))throw Error("V6_NATIVE_READING_FOLLOW_SCHEDULE_REQUIRED");
   const noWrites={lock:()=>{throw Error("V6_NATIVE_READING_NESTED");},get:()=>null,put:()=>{throw Error("V6_NATIVE_READING_READ_ONLY");}},io=novelV6GasPrivateIO_({read:()=>null},noWrites,budget),ownerOnly=id=>{const p=novelV5Call_("drive",()=>Drive.Permissions.list(id,{fields:"nextPageToken,permissions(type,role)",supportsAllDrives:true}));return !!(p&&!p.nextPageToken&&p.permissions?.length===1&&p.permissions[0].type==="user"&&p.permissions[0].role==="owner");};
   const denied=follow?new Set([...v6RuntimeExcludedIds(cfg.bindings,inv,props),...controlIds,b.rootId,b.folderId,b.journalFolderId]):null;
   // The root is forbidden as a source object, but is a legitimate
   // parent of an explicitly approved native document.
   const resolve=t=>v6NativeReadingResolve(S,t,request,id=>io.meta(id,true),ownerOnly,id=>denied?.has(id)===true,id=>id!==b.rootId&&denied?.has(id)===true);
   const grant=resolve(table);
   if(!grant)throw Error("V6_NATIVE_READING_GRANT_REQUIRED");
   const bindingsCurrent=()=>props.getProperty("NOVEL_V6_RUNTIME_CONFIG")===cfgRaw&&props.getProperty("NOVEL_RULE_INVENTORY_CONFIG")===invRaw&&props.getProperty("NOVEL_V6_READING_SETUP_PROGRESS")===setupRaw&&controls.every(k=>props.getProperty(k)===raw[k])&&(!selection||selection.current());
   if(!bindingsCurrent())throw Error("V6_NATIVE_READING_CONTROL_CHANGED");
   // Check the existing sealed artifact binding, not an arbitrary new folder.
   const artifact=nsV6InventoryArtifactView_(inv,false);if(artifact.verified?.reading?.verifiedBinding!==true)throw Error("V6_NATIVE_READING_JOURNAL_REQUIRED");
   const shared=grant.sourceKind==="SHARED",sourceBinding=shared?cfg.bindings.transfer:cfg.bindings.nativeEvidence;
   let job=null,sharedTable=null,visible=null;
   if(shared){
    visible=v6VisibleConfigContext_(cfg);
    if(cfg.sharedPreservationApproved!==true||inv.sharedPreservationApproved!==true||props.getProperty("NOVEL_RULE_INVENTORY_STORAGE_BINDING")!==visible.c.storageSeal)throw Error("V6_NATIVE_READING_SHARED_APPROVAL");
    sharedTable=novelV6FixedControl_("NOVEL_V6_SHARED_PRESERVATION_CONTROL_BINDING",budget,()=>true);
    const list=v6SharedPreservationJobs(S,sharedTable).filter(j=>j.sourceId===grant.sourceId&&j.sourceVersion===grant.sourceVersion&&j.representation==="DOCS_EVIDENCE_BUNDLE");
    if(list.length!==1)throw Error("V6_NATIVE_READING_SHARED_BUNDLE");job=list[0];
   }else{
    if(!sourceBinding||sourceBinding.scope!=="PRIVATE_ISOLATED"||sourceBinding.approved!==true||sourceBinding.writerId!==writer||sourceBinding.rootId!==b.rootId||artifact.verified?.evidence?.verifiedBinding!==true)throw Error("V6_NATIVE_READING_OWNER_BINDING");
    const rules=v6NativeSourcePolicy({...table,autoNative:[]},null).exact.filter(x=>x.sourceId===grant.sourceId&&x.privateApproved===true);
    if(rules.length!==1)throw Error("V6_NATIVE_READING_OWNER_APPROVAL");
    job={sourceId:grant.sourceId,sourceVersion:grant.sourceVersion,captureImages:rules[0].captureImages};
   }
   const current=()=>{
    if(!bindingsCurrent()||visible&&(!visible.current()||props.getProperty("NOVEL_RULE_INVENTORY_STORAGE_BINDING")!==visible.c.storageSeal))return false;
    const t=novelV6FixedControl_(name,budget,()=>true);if(!t||t.digest!==table.digest||!same(resolve(t),grant))return false;
    if(shared){const x=novelV6FixedControl_("NOVEL_V6_SHARED_PRESERVATION_CONTROL_BINDING",budget,()=>true);if(!x||x.digest!==sharedTable.digest||!v6SharedPreservationJobs(S,x).some(j=>same(j,job)))return false;}
    return true;
   };
   const sourceStorage=novelV5PrivateIO_(sourceBinding.journalFolderId,writer);
   const journal=buildV6ReadingJournal(S,storage,b,()=>true),codec={encode:s=>Utilities.newBlob(s,"text/html").getBytes(),decode:a=>v6StrictUtf8(a)};
   const env={evidenceBinding:sourceBinding,targetIO:io,targetOwnerOnly:ownerOnly,journal,authorize:p=>same(p,grant)&&current(),evidence:p=>v6NativeReadingEvidenceView(S,{...sourceStorage,...io,current,ownerOnly},sourceBinding,job,p.sourceKind),reserve:()=>budget.reserve({fetch:24,drive:1},5000)};
   const result=createV6ReadingStore(createV6Reading()).nativeEdition(env,b,grant,codec);
   return follow?{...result,resolvedVersion:grant.sourceVersion}:result;
  });
}

function testV6NativeReadingPersistence(S){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},fail=f=>{try{f();return false}catch(e){return true}},clone=x=>JSON.parse(JSON.stringify(x)),digest=s=>{let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);},enc=s=>{const a=[];for(const c of s){const n=c.codePointAt(0);if(n<128)a.push(n);else if(n<2048)a.push(192|n>>6,128|n&63);else if(n<65536)a.push(224|n>>12,128|n>>6&63,128|n&63);else a.push(240|n>>18,128|n>>12&63,128|n>>6&63,128|n&63);}return a;},hash=b=>digest(JSON.stringify(Array.from(b)));
 const grant={sourceId:"src",sourceVersion:"7",sourceKind:"SHARED",projectId:"project",lineId:"line",editionId:"edition",path:"小說/作品/原稿.txt",chapter:null,category:"conversation",roles:[{label:"使用者",kind:"user"}],privateApproved:true,publicPlacementRequested:false},request={sourceId:"src",sourceVersion:"7",sourceKind:"SHARED"},table={schema:1,ownerApproved:true,revision:1,digest:"a".repeat(64),nativeReadingSources:[grant]},b={rootId:"root",writerId:"writer",folderId:"reading",journalFolderId:"rj",scope:"PRIVATE_ISOLATED",approved:true,maxBytes:8*1024*1024,allowInitialize:true},e={...b,folderId:"evidence",journalFolderId:"ej"};
 ok("exact approved native reading grant, no public rights",v6NativeReadingGrant(S,table,request).publicPlacementRequested===false);
 ok("unapproved version not automatically promoted",v6NativeReadingGrant(S,table,{...request,sourceVersion:"8"})===null);
 ok("arbitrary source grant and public or traversal refused",fail(()=>v6NativeReadingGrant(S,{...table,nativeReadingSources:[{...grant,publicPlacementRequested:true}]},request))&&fail(()=>v6NativeReadingGrant(S,{...table,nativeReadingSources:[{...grant,path:"小說/../外部/a.txt"}]},request)));
 ok("duplicate grant refused",fail(()=>v6NativeReadingGrant(S,{...table,nativeReadingSources:[grant,grant]},request)));
 const realB={...b,allowInitialize:false},t={writerId:"writer",rootId:"root",folderId:"transfer",journalFolderId:"tj"},p={writerId:"writer",rootId:"root",mirrorId:"mirror",journalFolderId:"pj",anchor:[]},cfg={writerId:"writer",isolated:true,nativeReadingApproved:true,bindings:{transfer:t,placement:p,reading:realB,nativeEvidence:e}},inv={writerId:"writer",rootId:"root",folderId:"inv",nativeReadingApproved:true,v6TransferBinding:t,v6PlacementBinding:p,v6ReadingBinding:realB,v6NativeEvidenceBinding:e};
 ok("registered isolated binding only",v6NativeReadingBinding(S,cfg,inv,"writer",[])===realB);
 ok("no self-initialization or target collision",fail(()=>v6NativeReadingBinding(S,{...cfg,bindings:{...cfg.bindings,reading:b}},{...inv,v6ReadingBinding:b},"writer",[]))&&fail(()=>v6NativeReadingBinding(S,cfg,inv,"writer",["reading"])));
 const R=createV6ReadingStore(createV6Reading()),doc={documentId:"src",tabs:[{tabProperties:{tabId:"t.0",title:"主頁"},documentTab:{body:{content:[{paragraph:{elements:[{textRun:{content:"使用者：原文\n"}},{inlineObjectElement:{inlineObjectId:"i"}}]}}]},inlineObjects:{i:{inlineObjectProperties:{embeddedObject:{imageProperties:{contentUri:"TEMPORARY_URI_OMITTED"}}}}}}}]},locator=v6NativeEvidencePlan(doc,true).images[0].locator;
 function fixture(){
  const heads=new Map(),objects=new Map(),dest=new Map();let seq=0;const f={dest,allowed:true,fresh:true,owner:true,writes:0,image:false,version:"7",loss:false};
  const storage={digest,lock:fn=>fn(),head:k=>heads.get(k)||null,setHead:(k,v)=>heads.set(k,clone(v)),put:(s,v)=>{const k="j"+(++seq);objects.set(k,clone(v));return k;},get:k=>objects.get(k)};
  const targetIO={checkBinding:()=>true,digestText:digest,digestBytes:hash,allocateId:()=>"reading"+(++seq),readPrivate:k=>dest.has(k)?clone(dest.get(k)):null,createPrivate:(j,bytes)=>{f.writes++;dest.set(j.objectId,{meta:{id:j.objectId,name:j.name,mime:j.mime,version:"1",ownedByMe:true,shared:false,trashed:false,parents:[b.folderId],appProperties:{novelV6Writer:b.writerId,novelV6Intent:j.key}},bytes});if(f.loss){f.loss=false;throw Error("lost response");}}};
  const source=()=>({sourceId:"src",sourceVersion:f.version,sourceName:"測試",objectId:"proof"+f.version,sha256:digest("source"+f.version),key:digest("key"+f.version),version:"1"});
  const evidence=()=>({status:"NATIVE_READING_EVIDENCE_RECHECKED",kind:"SHARED",doc,source:source(),refs:f.image?[{key:digest("img"),objectId:"img",version:"1",sha256:digest("image")}]:[],images:f.image?{[locator]:{status:"PRIVATE_BYTES_RECHECKED",objectId:"img",sha256:digest("image"),mime:"image/png",signatureVerified:true}}:{},fresh:()=>f.fresh});
  f.journal=()=>buildV6ReadingJournal(S,storage,b,()=>true);
  f.run=(p=grant)=>R.nativeEdition({evidenceBinding:e,targetIO,targetOwnerOnly:()=>f.owner,journal:f.journal(),authorize:()=>f.allowed,evidence,reserve:()=>{}},b,p,{encode:enc});return f;
 }
 let f=fixture(),r=f.run(),first=r.receipt;ok("immutable reading file stored and read back with exact evidence identity",r.status==="READING_EDITION_BYTES_VERIFIED"&&first.sourceStageId==="proof7"&&first.sourceEvidenceKind==="SHARED"&&!first.sourceCurrentVerified&&first.staticAudit.exactApiTextRuns&&f.writes===1);
 ok("repeated same generation returns same actual object",f.run().receipt.objectId===first.objectId&&f.writes===1);
 f.image=true;r=f.run();ok("new verified image generates new immutable edition, previous preserved",r.receipt.objectId!==first.objectId&&r.receipt.evidenceRefs.length===1&&f.dest.has(first.objectId)&&f.writes===2);
 let index=v6ReadingIndexPlan(f.journal().snapshot().rows,"project","line","edition");ok("same version distinct derivations explicitly marked",index.entries.length===2&&index.entries.every(x=>x.alternateDerivations));
 f.version="8";r=f.run({...grant,sourceVersion:"8"});ok("new version distinct key, old editions stay historical",r.receipt.sourceVersion==="8"&&f.writes===3&&v6ReadingIndexPlan(f.journal().snapshot().rows,"project","line","edition").entries.filter(x=>x.latestKnown).every(x=>x.sourceVersion==="8"));
 ok("new generation cannot be reused by older version grant",f.run().status==="NATIVE_READING_LINEAGE_REVIEW"&&f.writes===3);
 f=fixture();f.loss=true;ok("lost write recovered by durable reserved ID without duplicate",fail(()=>f.run())&&f.run().status==="READING_EDITION_BYTES_VERIFIED"&&f.writes===1);
 f.owner=false;ok("target owner permission checked on readback",f.run().status==="READING_HUMAN_EDIT_OR_LOCATION_REVIEW"&&f.writes===1);
 f=fixture();f.fresh=false;ok("changed evidence before write blocked",f.run().status==="NATIVE_READING_LINEAGE_REVIEW"&&f.writes===0);
 f=fixture();f.allowed=false;ok("revoked grant blocks before evidence or write",f.run().status==="NATIVE_READING_GRANT_REVIEW"&&f.writes===0);
 // End-to-end offline composition: real reading journal/store + scheduled grants.
 f=fixture();let cursor=null,scheduledTable=table,last=null;
 const step=()=>v6NativeReadingScheduleStep(S,{current:()=>true,select:fn=>fn(),table:()=>scheduledTable,read:()=>cursor,write:v=>cursor=clone(v),edition:x=>{const p=v6NativeReadingGrant(S,scheduledTable,x.request);if(!p)throw Error("revoked");last=f.run(p);return last;}});
 let result=step(),original=last.receipt.objectId;
 ok("scheduled engine persists actual mock journal and bytes",result.nativeReadingProgress.bytesVerified&&f.writes===1);
 ok("scheduled repeat reuses same immutable edition",step().nativeReadingProgress.bytesVerified&&last.receipt.objectId===original&&f.writes===1);
 f.image=true;ok("scheduled attachment completion preserves old edition",step().nativeReadingProgress.bytesVerified&&last.receipt.objectId!==original&&f.dest.has(original)&&f.writes===2);
 f.version="8";ok("unapproved source version never gets synthesized",!step().nativeReadingProgress.bytesVerified&&f.writes===2);
 scheduledTable={...table,revision:2,digest:"b".repeat(64),nativeReadingSources:[{...grant,sourceVersion:"8"}]};
 ok("new explicitly approved version scheduled and old data retained",step().nativeReadingProgress.bytesVerified&&last.receipt.sourceVersion==="8"&&f.dest.has(original)&&f.writes===3);
 scheduledTable={...scheduledTable,revision:3,digest:"c".repeat(64),nativeReadingSources:[]};ok("revoked scheduled grant no more writes",step().status==="NO_REVIEWED_NATIVE_READING_SOURCES"&&f.writes===3);
 return out;
}

/* 39-B: exact-version, private-only, fair bounded native reading work.
 * A successful historical edition is not a statement about the live source. */
function v6NativeReadingScheduleEnabled(cfg,inv){
 return !!(cfg&&cfg.enabled===true&&cfg.isolated===true&&cfg.bootstrapApproved!==true&&cfg.readingSetupApproved!==true&&cfg.nativeReadingApproved===true&&cfg.nativeReadingScheduleApproved===true&&cfg.lanes?.includes("NATIVE_READING")&&inv?.nativeReadingApproved===true&&inv?.nativeReadingScheduleApproved===true);
}
function v6NativeReadingSchedulePick(S,table,cursor){
 const jobs=[...v6NativeReadingGrants(S,table,true),...v6NativeReadingFollowOwners(S,table)];
 if(cursor!==null&&cursor!==undefined){
  if(cursor.schema!==1||!Number.isSafeInteger(cursor.revision)||cursor.revision<1||!/^[a-f0-9]{64}$/.test(cursor.digest||"")||!Number.isSafeInteger(cursor.next)||cursor.next<0||!Number.isSafeInteger(cursor.round)||cursor.round<0||!Number.isSafeInteger(cursor.total)||cursor.total<0||cursor.total>10000||cursor.total===0&&cursor.next!==0||cursor.total>0&&cursor.next>=cursor.total)throw Error("V6_NATIVE_READING_CURSOR");
  if(cursor.revision>table.revision||cursor.revision===table.revision&&cursor.digest!==table.digest)throw Error("V6_NATIVE_READING_CONTROL_ROLLBACK_OR_CHANGE");
  if(cursor.digest===table.digest&&(cursor.revision!==table.revision||cursor.total!==jobs.length))throw Error("V6_NATIVE_READING_CURSOR_MISMATCH");
 }
 const same=cursor?.digest===table.digest,next=same?cursor.next:0,round=same?cursor.round:0;
 if(!jobs.length)return {request:null,cursor:{schema:1,revision:table.revision,digest:table.digest,next:0,round:0,total:0}};
 if(round>=Number.MAX_SAFE_INTEGER-1)throw Error("V6_NATIVE_READING_ROUND");
 const p=jobs[next],after=(next+1)%jobs.length;
 return {request:{sourceId:p.sourceId,sourceVersion:p.sourceVersion,sourceKind:p.sourceKind},cursor:{schema:1,revision:table.revision,digest:table.digest,next:after,round:round+(after===0?1:0),total:jobs.length}};
}
function v6NativeReadingScheduleStep(S,env){
 const out=(status,attempted=false,bytesVerified=false,retryAt=0)=>({status,overall:"PARTIAL",nativeReadingProgress:{attempted,bytesVerified,historyOnly:true,currentSourceVerified:false},...(retryAt>0?{retryAt}:{})});
 if(!env.current())return out("NATIVE_READING_SELECTION_CHANGED");
 const selected=env.select(()=>{
  if(!env.current())return null;
  const table=env.table(),pick=v6NativeReadingSchedulePick(S,table,env.read());
  if(!env.current())return null;
  env.write(pick.cursor);
  return {request:pick.request,digest:table.digest,revision:table.revision};
 });
 if(!selected||!env.current())return out("NATIVE_READING_SELECTION_CHANGED");
 if(!selected.request)return out("NO_REVIEWED_NATIVE_READING_SOURCES");
 // Advance before the worker so a failed source cannot starve the next one.
 // The immutable edition receipt, not the cursor, is the write/retry authority.
 try{
  const result=env.edition(selected);
  const status=typeof result?.status==="string"&&/^[A-Z][A-Z0-9_]{0,79}$/.test(result.status)?result.status:"NATIVE_READING_RESULT_REVIEW";
  const verified=status==="READING_EDITION_BYTES_VERIFIED"&&result?.receipt?.phase==="VERIFIED"&&result.receipt.authority==="DERIVED_ONLY"&&result.receipt.representation==="NATIVE_STRUCTURE_READING"&&result.receipt.sourceId===selected.request.sourceId&&(selected.request.sourceVersion==="CURRENT"?/^[0-9]{1,40}$/.test(result.resolvedVersion||"")&&result.receipt.sourceVersion===result.resolvedVersion:result.receipt.sourceVersion===selected.request.sourceVersion)&&result.receipt.sourceEvidenceKind===selected.request.sourceKind;
  if(status==="READING_EDITION_BYTES_VERIFIED"&&!verified)return out("NATIVE_READING_RESULT_REVIEW",true);
  return out(status,true,verified,Number(result?.retryAt)||0);
 }catch(e){return out(e?.v5Deferred?"PROVIDER_DEFERRED":"NATIVE_READING_JOB_REVIEW",true,false,Number(e?.retryAt)||0);}
}
function novelV6NativeReadingLane_(cfg,budget,atomic){
 const props=PropertiesService.getScriptProperties(),S=NovelV5Store,key="NOVEL_V6_NATIVE_READING_CURSOR";
 const names=["NOVEL_V6_RUNTIME_CONFIG","NOVEL_RULE_INVENTORY_CONFIG","NOVEL_V6_READING_SETUP_PROGRESS","NOVEL_V6_RUNTIME_JOBS_BINDING","NOVEL_V6_SHARED_PRESERVATION_CONTROL_BINDING","NOVEL_RULE_INVENTORY_STORAGE_BINDING","NOVEL_V6_NATIVE_SETUP_PROGRESS","NOVEL_V6_BOOTSTRAP_PROGRESS","NOVEL_V6_GITHUB_READING_BINDING","NOVEL_V6_SCOPE_POLICY_BINDING","NOVEL_V6_ROUTE_TABLE_BINDING","NOVEL_V6_LEGACY_INDEX_BINDING","NOVEL_V6_SYNTHETIC_FIXTURE_BINDING"],raw=Object.fromEntries(names.map(k=>[k,props.getProperty(k)])),inv=JSON.parse(raw.NOVEL_RULE_INVENTORY_CONFIG||"null"),setup=JSON.parse(raw.NOVEL_V6_READING_SETUP_PROGRESS||"null");
 const current=()=>novelV5ActiveBudget_===budget&&S.canonical(JSON.parse(raw.NOVEL_V6_RUNTIME_CONFIG||"null"))===S.canonical(cfg)&&names.every(k=>props.getProperty(k)===raw[k]);
 if(!v6NativeReadingScheduleEnabled(cfg,inv)||!cfg.bindings?.reading||!setup||!v6ReadingSetupReady(cfg,inv,setup)||!current())return {status:"NATIVE_READING_SCHEDULE_APPROVAL_REQUIRED",overall:"PARTIAL"};
 let held=false;
 return v6NativeReadingScheduleStep(S,{current,select:fn=>atomic(()=>{held=true;try{return fn();}finally{held=false;}}),table:()=>novelV6FixedControl_("NOVEL_V6_RUNTIME_JOBS_BINDING",budget,()=>held),read:()=>JSON.parse(props.getProperty(key)||"null"),write:v=>{if(!held||!current())throw Error("V6_NATIVE_READING_CURSOR_RACE");const s=JSON.stringify(v);props.setProperty(key,s);if(props.getProperty(key)!==s)throw Error("V6_NATIVE_READING_CURSOR_READBACK");},edition:selected=>novelV6NativeReadingEdition_(selected.request,budget,{digest:selected.digest,revision:selected.revision,current})});
}
function testV6NativeReadingSchedule(S){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},fails=f=>{try{f();return false}catch(e){return true}},clone=x=>JSON.parse(JSON.stringify(x)),p={sourceId:"a",sourceVersion:"7",sourceKind:"OWNER",projectId:"project",lineId:"line",editionId:"edition",path:"小說/作品/原稿.txt",chapter:null,category:"conversation",roles:[],privateApproved:true,publicPlacementRequested:false},q={...p,sourceVersion:"8"},z={...p,sourceId:"b",sourceKind:"SHARED"},table={schema:1,ownerApproved:true,revision:1,digest:"a".repeat(64),nativeReadingSources:[p,q,z]},cfg={enabled:true,isolated:true,nativeReadingApproved:true,nativeReadingScheduleApproved:true,lanes:["NATIVE_READING"]},inv={nativeReadingApproved:true,nativeReadingScheduleApproved:true};
 ok("explicit dual schedule opt in",v6NativeReadingScheduleEnabled(cfg,inv)&&!v6NativeReadingScheduleEnabled({...cfg,nativeReadingScheduleApproved:false},inv)&&!v6NativeReadingScheduleEnabled(cfg,{...inv,nativeReadingScheduleApproved:false}));
 ok("disabled setup cannot schedule",!v6NativeReadingScheduleEnabled({...cfg,enabled:false},inv)&&!v6NativeReadingScheduleEnabled({...cfg,readingSetupApproved:true},inv));
 let a=v6NativeReadingSchedulePick(S,table,null),b=v6NativeReadingSchedulePick(S,table,a.cursor),c=v6NativeReadingSchedulePick(S,table,b.cursor),d=v6NativeReadingSchedulePick(S,table,c.cursor);
 ok("one exact grant per turn in fair repeatable order",a.request.sourceVersion==="7"&&b.request.sourceVersion==="8"&&c.request.sourceKind==="SHARED"&&d.request.sourceVersion==="7"&&c.cursor.round===1);
 ok("no version synthesis",Object.keys(a.request).sort().join(",")==="sourceId,sourceKind,sourceVersion"&&v6NativeReadingGrant(S,table,{...a.request,sourceVersion:"9"})===null);
 ok("duplicate and public grants fail before selecting",fails(()=>v6NativeReadingSchedulePick(S,{...table,nativeReadingSources:[p,p]},null))&&fails(()=>v6NativeReadingSchedulePick(S,{...table,nativeReadingSources:[{...p,publicPlacementRequested:true}]},null)));
 ok("same revision different digest rejected",fails(()=>v6NativeReadingSchedulePick(S,{...table,digest:"b".repeat(64)},a.cursor)));
 const newer={...table,revision:2,digest:"b".repeat(64),nativeReadingSources:[z,q]};
 const n=v6NativeReadingSchedulePick(S,newer,a.cursor);
 ok("new control revision restarts at newly reviewed grants",n.request.sourceId==="b"&&n.cursor.total===2&&n.cursor.round===0);
 ok("control rollback rejected",fails(()=>v6NativeReadingSchedulePick(S,table,n.cursor)));
 ok("invalid cursor rejected",fails(()=>v6NativeReadingSchedulePick(S,table,{...a.cursor,next:3})));
 const empty=v6NativeReadingSchedulePick(S,{...table,nativeReadingSources:[]},null);
 ok("empty list has explicit zero cursor and no job",empty.request===null&&empty.cursor.total===0);
 function fixture(){
  const f={state:null,table,live:true,held:false,calls:[],writes:0};
  f.env={current:()=>f.live,select:fn=>{f.held=true;try{return fn();}finally{f.held=false;}},table:()=>{if(!f.held)throw Error("not held");return f.table;},read:()=>clone(f.state),write:v=>{if(!f.held)throw Error("not held");f.writes++;f.state=clone(v);},edition:s=>{if(f.held)throw Error("nested lock");f.calls.push(s.request);return {status:"READING_EDITION_BYTES_VERIFIED",receipt:{phase:"VERIFIED",authority:"DERIVED_ONLY",representation:"NATIVE_STRUCTURE_READING",sourceId:s.request.sourceId,sourceVersion:s.request.sourceVersion,sourceEvidenceKind:s.request.sourceKind,objectId:"SECRET",html:"SECRET"}};}};
  f.step=()=>v6NativeReadingScheduleStep(S,f.env);return f;
 }
 let f=fixture(),x=f.step();ok("one private edition outside selection lock and sanitized result",f.calls.length===1&&f.writes===1&&x.nativeReadingProgress.bytesVerified===true&&!JSON.stringify(x).includes("SECRET")&&!x.nativeReadingProgress.currentSourceVerified);
 f=fixture();f.env.edition=()=>{throw Error("SECRET")};x=f.step();ok("failed job advances cursor for fairness without leaking error",x.status==="NATIVE_READING_JOB_REVIEW"&&f.state.next===1&&!JSON.stringify(x).includes("SECRET"));
 f=fixture();f.env.edition=()=>{const e=Error("quota");e.v5Deferred=true;e.retryAt=5000;throw e;};x=f.step();ok("provider cooldown retained",x.status==="PROVIDER_DEFERRED"&&x.retryAt===5000);
 f=fixture();f.env.edition=()=>({status:"READING_EDITION_BYTES_VERIFIED",receipt:{phase:"VERIFIED"}});ok("unsubstantiated success rejected",f.step().status==="NATIVE_READING_RESULT_REVIEW");
 f=fixture();f.env.edition=()=>({status:"MISSING_RECEIPT",privatePath:"SECRET"});x=f.step();ok("missing evidence not counted as success",!x.nativeReadingProgress.bytesVerified&&!JSON.stringify(x).includes("SECRET"));
 f=fixture();f.env.write=()=>{f.live=false;};ok("control change after selection prevents edition",f.step().status==="NATIVE_READING_SELECTION_CHANGED"&&f.calls.length===0);
 f=fixture();f.table={...table,nativeReadingSources:[]};ok("empty approval list never invokes edition",f.step().status==="NO_REVIEWED_NATIVE_READING_SOURCES"&&f.calls.length===0);
 f=fixture();f.env.edition=()=>({status:"READING_HISTORICAL_ONLY",receipt:{phase:"VERIFIED"}});ok("historical-only not counted as verified current job",!f.step().nativeReadingProgress.bytesVerified);
 return out;
}

function testV6NativeReadingFollowOwners(S){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n);},fails=f=>{try{f();return false;}catch(e){return true;}};
 const p={sourceId:"doc",sourceVersion:"CURRENT",sourceKind:"OWNER",projectId:"project",lineId:"line",editionId:"edition",path:"小說/作品/原稿.txt",chapter:null,category:"conversation",roles:[],privateApproved:true,publicPlacementRequested:false},
 n={sourceId:"doc",sourceParentId:"parent",sourceName:"原稿",privateApproved:true,captureImages:false,captureRevisionExports:false},
 t={schema:1,ownerApproved:true,revision:1,digest:"a".repeat(64),nativeReadingSources:[],nativeReadingFollowOwners:[p],nativeSources:[n]},
 req={sourceId:"doc",sourceVersion:"CURRENT",sourceKind:"OWNER"},m={id:"doc",mime:"application/vnd.google-apps.document",name:"原稿",version:"7",ownedByMe:true,shared:false,trashed:false,parents:["parent"],canDownload:true};
 let meta=m,allowed=true,denied=false,reads=0;
 const resolve=(table=t,request=req)=>v6NativeReadingResolve(S,table,request,()=>{reads++;return meta;},()=>allowed,()=>denied);
 ok("explicit continuing owner yields exact current grant",resolve().sourceVersion==="7");
 const rootTable={...t,nativeSources:[{...n,sourceParentId:"root"}]},rootDoc={...m,parents:["root"]},rootDeny=id=>["root","managed"].includes(id),rootParentDeny=id=>id!=="root"&&rootDeny(id);
 ok("approved My Drive root document can follow current version",v6NativeReadingResolve(S,rootTable,req,()=>rootDoc,()=>true,rootDeny,rootParentDeny)?.sourceVersion==="7");
 ok("root exception does not authorize the root object itself",v6NativeReadingResolve(S,{...rootTable,nativeReadingFollowOwners:[{...p,sourceId:"root"}],nativeSources:[{...n,sourceId:"root",sourceParentId:"root"}]},{...req,sourceId:"root"},()=>{throw Error("root must not be read");},()=>true,rootDeny,rootParentDeny)===null);
 ok("root exception does not admit a moved source",v6NativeReadingResolve(S,rootTable,req,()=>({...rootDoc,parents:["other"]}),()=>true,rootDeny,rootParentDeny)===null);
 ok("root exception does not admit managed folder children",v6NativeReadingResolve(S,{...rootTable,nativeSources:[{...n,sourceParentId:"managed"}]},req,()=>({...rootDoc,parents:["managed"]}),()=>true,rootDeny,rootParentDeny)===null);
 ok("root exception still requires private permission",v6NativeReadingResolve(S,rootTable,req,()=>rootDoc,()=>false,rootDeny,rootParentDeny)===null);
 meta={...m,version:"8"};ok("new version resolves without modifying grant",resolve().sourceVersion==="8"&&p.sourceVersion==="CURRENT");
 for(const [k,v] of Object.entries({shared:true,ownedByMe:false,trashed:true,driveId:"shared-drive",name:"renamed",mime:"text/plain",parents:["other"],canDownload:false,version:"CURRENT",id:"other"})){meta={...m,[k]:v};ok("reject changed "+k,resolve()===null);}
 meta=m;allowed=false;ok("permission list must remain owner only",resolve()===null);allowed=true;denied=true;const count=reads;ok("excluded ID never read",resolve()===null&&reads===count);denied=false;
 ok("removed grant does not read source",resolve({...t,nativeReadingFollowOwners:[]})===null&&reads===count);
 ok("private source authorization required",fails(()=>resolve({...t,nativeSources:[{...n,privateApproved:false}]})));
 ok("no shared automatic authorization",fails(()=>resolve({...t,nativeReadingFollowOwners:[{...p,sourceKind:"SHARED"}]})));
 ok("no publication or duplicate ambiguity",fails(()=>resolve({...t,nativeReadingFollowOwners:[{...p,publicPlacementRequested:true}]}))&&fails(()=>resolve({...t,nativeReadingSources:[{...p,sourceVersion:"7"}]})));
 ok("exact shared grant remains exact",v6NativeReadingResolve(S,{...t,nativeReadingSources:[{...p,sourceId:"shared",sourceKind:"SHARED",sourceVersion:"9"}]},{sourceId:"shared",sourceKind:"SHARED",sourceVersion:"9"},()=>{throw Error("unexpected source read");},()=>false,()=>true).sourceVersion==="9");
 let state=null, calls=0;
 const env={current:()=>true,select:f=>f(),table:()=>t,read:()=>state,write:v=>{state=v;},edition:selected=>{calls++;const g=resolve(t,selected.request);return {status:"READING_EDITION_BYTES_VERIFIED",resolvedVersion:g.sourceVersion,receipt:{phase:"VERIFIED",authority:"DERIVED_ONLY",representation:"NATIVE_STRUCTURE_READING",sourceId:g.sourceId,sourceVersion:g.sourceVersion,sourceEvidenceKind:"OWNER"}};}};
 ok("scheduler selects follow marker and verifies resolved version",v6NativeReadingScheduleStep(S,env).nativeReadingProgress.bytesVerified&&calls===1);
 env.edition=()=>({status:"READING_EDITION_BYTES_VERIFIED",resolvedVersion:"8",receipt:{phase:"VERIFIED",authority:"DERIVED_ONLY",representation:"NATIVE_STRUCTURE_READING",sourceId:"doc",sourceVersion:"7",sourceEvidenceKind:"OWNER"}});
 ok("unmatched resolved receipt rejected",v6NativeReadingScheduleStep(S,env).status==="NATIVE_READING_RESULT_REVIEW");
 return out;
}

/* Provider-observed paragraph.bullet regression; no real document data. */
function testV6NativeReadingRealShape(){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},R=createV6NativeReading(),p=(elements,extra={})=>({paragraph:{elements,...extra}}),run=content=>({textRun:{content}}),b={listId:"list"},levels=[{glyphType:"DECIMAL",startNumber:1,glyphFormat:"%0."}],doc={documentId:"synthetic",tabs:[{tabProperties:{tabId:"t.0",title:"主頁"},documentTab:{body:{content:[p([run("甲\n")],{bullet:b}),p([run("乙\n")],{bullet:b}),p([run("使用者：原文"),{footnoteReference:{footnoteId:"note",footnoteNumber:"1"}},run("\n")]),p([{...run("建議文字\n"),suggestedInsertionIds:["s"]}]),p([run("回覆"),{footnoteReference:{footnoteId:"note"}},run("：不能拼接角色\n")])]},lists:{list:{listProperties:{nestingLevels:levels}}},footnotes:{note:{content:[p([run("註腳原文\n")])]}}}}]},r={sourceId:"synthetic",sourceName:"測試",sourceVersion:"1",objectId:"proof",sha256:"a".repeat(64)},profile={kind:"conversation",roles:[{label:"使用者",kind:"user"},{label:"回覆",kind:"assistant"}]};
 const v=R.render(doc,r,{},profile);
 ok("provider paragraph bullet recognized",v.counts.listItems===2&&v.html.includes('class="list-label">1.</span>')&&v.html.includes('class="list-label">2.</span>'));
 ok("speaker prefix before inline footnote recognized",v.html.includes('speaker speaker-user')&&v.counts.footnoteRefs===2);
 ok("speaker across special element is not guessed",!v.html.includes('speaker speaker-assistant'));
 ok("element-level suggestion text retained in original location",v.html.includes('native-run suggestedinsertion')&&v.unsupportedTextRuns===0&&v.staticAudit.exactApiTextRuns);
 ok("footnote content not dropped",v.html.includes("註腳原文"));
 const other=JSON.parse(JSON.stringify(doc));other.tabs[0].documentTab.body.content[0].paragraph.paragraphStyle={bullet:{listId:"other"}};
 ok("conflicting list representations explicitly noted",R.render(other,r,{},profile).html.includes("清單標記互相矛盾"));
 return out;
}

/* Private stable Google Docs entry -> verified immutable HTML index.
 * No public publishing, source edits or old edition overwrites. */
function v6ReadingEntryName(scope,key){
 return "閱讀入口_"+[scope.projectId,scope.lineId,scope.editionId].join("_").slice(0,100)+"_"+key.slice(0,12);
}

/* Route-derived metadata is private, independent of publication and Canon. */
function v6RouteNativeGrant61(cfg,job,version,g,routes){
 const q=g?.route;
 if(cfg?.privateRouteReadingApproved!==true||cfg.isolated!==true||job?.privateApproved!==true||typeof job.autoRouteKey!=="string"||job.sourceVersion!==version||g?.privateApproved!==true||q?.status!=="ROUTED"||q.routeKey!==job.autoRouteKey||q.revision!==job.autoRouteRevision||routes?.revision!==q.revision||!Array.isArray(routes.rules))return null;
 const found=routes.rules.filter(r=>r.key===q.routeKey);if(found.length!==1)return null;const r=found[0];
 if(r.reviewed!==true||r.projectId!==q.projectId||r.lineId!==q.lineId||!["parallel","unselected"].includes(r.edition)||!["chapter","plain"].includes(r.layout))return null;
 const p={sourceId:job.sourceId,sourceVersion:version,sourceKind:"OWNER",projectId:r.projectId,lineId:r.lineId,editionId:r.edition,path:q.path,chapter:r.layout==="chapter"?q.chapter:null,category:r.layout==="chapter"?"chapter":"mixed",roles:[],privateApproved:true,publicPlacementRequested:false};
 return v6NativeReadingGrantValid(p)?p:null;
}
function v6RunRouteNativeReading61(worker,job,version){
 const out=(status,verified=false,retryAt=0)=>({status,overall:"PARTIAL",nativeReadingProgress:{attempted:true,bytesVerified:verified,historyOnly:true,currentSourceVerified:false},...(retryAt>0?{retryAt}:{})});
 try{const r=worker(),p=r?.grant,q=r?.receipt,verified=r?.status==="READING_EDITION_BYTES_VERIFIED"&&p&&q?.phase==="VERIFIED"&&q.authority==="DERIVED_ONLY"&&q.representation==="NATIVE_STRUCTURE_READING"&&q.sourceEvidenceKind==="OWNER"&&q.sourceId===job.sourceId&&q.sourceVersion===version&&["projectId","lineId","editionId","path","chapter","category"].every(k=>q[k]===p[k]);
 return out(verified?"READING_EDITION_BYTES_VERIFIED":r?.status==="READING_EDITION_BYTES_VERIFIED"?"NATIVE_ROUTE_READING_RECEIPT_REVIEW":typeof r?.status==="string"&&/^[A-Z][A-Z0-9_]{0,79}$/.test(r.status)?r.status:"NATIVE_ROUTE_READING_REVIEW",!!verified,Number(r?.retryAt)||0);
 }catch(e){return out(e?.v5Deferred?"PROVIDER_DEFERRED":"NATIVE_ROUTE_READING_REVIEW",false,Number(e?.retryAt)||0);}
}
/* Project the currently observed approved route claims; never invent a
 * transfer receipt. Historical reading versions remain separate. */
function v6RouteReadingIndexPlan61(S,core,format,table,routes,snapshot,excluded){
 const routeBy=new Map(routes.rules.map(r=>[r.key,r])),raw=table.autoDrive||[],native=v6NativeSourcePolicy(table,routes),scopeMap=new Map(),profiles=new Map();
 const addScope=p=>{const r=routeBy.get(p.routeKey),s={projectId:r.projectId,lineId:r.lineId,editionId:r.edition};scopeMap.set(S.canonical(s),s);};
 const exactDrive=new Set((table.jobs||[]).filter(j=>j?.lane==="DRIVE").map(j=>S.canonical([j.sourceId,j.representation])));
 const d=v6AutomaticDriveJobs(core,format,snapshot,routes,raw,excluded).jobs.filter(j=>!exactDrive.has(S.canonical([j.sourceId,j.representation]))),n=v6NativeDiscover(core,format,table,snapshot,routes,excluded).filter(j=>typeof j.autoRouteKey==="string");
 for(const p of raw)if(p.representations.includes("RAW"))addScope(p);
 for(const p of native.auto)addScope(p);
 const rows=snapshot.ledger.rows,folders=Object.create(null);for(const [k,r] of Object.entries(rows))if(r.mime==="application/vnd.google-apps.folder")folders[k]=r;
 const cfg={isolated:true,privateRouteReadingApproved:true};
 function add(j,rep){
  const q=core.resolve(routes,rows[j.sourceId],folders),r=routeBy.get(j.autoRouteKey),p=rep==="RAW"?(q.status==="ROUTED"&&q.routeKey===j.autoRouteKey&&q.revision===j.autoRouteRevision&&q.path===j.autoPath&&r?.reviewed===true?{projectId:r.projectId,lineId:r.lineId,editionId:r.edition,path:q.path,chapter:r.layout==="chapter"?q.chapter:null,category:r.layout==="chapter"?"chapter":"mixed"}:null):v6RouteNativeGrant61(cfg,j,j.sourceVersion,{privateApproved:true,route:q},routes);
  if(!p)return;
  const k=S.canonical([j.sourceId,rep]);if(profiles.has(k))throw Error("V6_ROUTE_READING_INDEX_AMBIGUOUS");
  profiles.set(k,{projectId:p.projectId,lineId:p.lineId,editionId:p.editionId,path:p.path,chapter:p.chapter,category:p.category,representation:rep,version:j.sourceVersion});
 }
 for(const j of d)if(j.representation==="RAW"&&["text/plain","text/markdown","application/json"].includes(rows[j.sourceId]?.mime))add(j,"RAW");
 for(const j of n)add(j,"NATIVE_STRUCTURE_READING");
 return {scopes:[...scopeMap.values()],profiles};
}
function v6RouteReadingIndexRows61(S,plan,scope,rows){
 const keys=["projectId","lineId","editionId"],cmp=(a,b)=>{a=a.replace(/^0+(?=\d)/,"");b=b.replace(/^0+(?=\d)/,"");return a.length-b.length||(a<b?-1:a>b?1:0);};
 if(!plan.scopes.some(s=>S.canonical(s)===S.canonical(scope)))return [];
 return rows.filter(r=>{
  if(r.kind!=="EDITION"||r.authority!=="DERIVED_ONLY"||!["RAW","NATIVE_STRUCTURE_READING"].includes(r.representation)||r.representation==="NATIVE_STRUCTURE_READING"&&r.sourceEvidenceKind!=="OWNER"||!keys.every(k=>r[k]===scope[k])||!/^[0-9]{1,40}$/.test(r.sourceVersion||""))return false;
  const p=plan.profiles.get(S.canonical([r.sourceId,r.representation]));
  return !!p&&/^[0-9]{1,40}$/.test(p.version||"")&&cmp(r.sourceVersion,p.version)<=0&&[...keys,"path","chapter","category"].every(k=>r[k]===p[k]);
 });
}
function testV6RouteReading61(S){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},fails=f=>{try{f();return false}catch(e){return true}},cfg={isolated:true,privateRouteReadingApproved:true},prefix="小說/P/01_章節/GEMINI_120章起",rule={key:"r",kind:"folder",sourceId:"src",parentId:"root",sourceName:"Gemini",destination:prefix,layout:"chapter",format:"auto",reviewed:true,projectId:"p",lineId:"l",edition:"parallel",firstChapter:120},routes={schema:1,revision:2,rules:[rule]},policy={routeKey:"r",routeRevision:2,privateApproved:true,captureImages:true,captureRevisionExports:true},table={autoNative:[policy],autoDrive:[{routeKey:"r",routeRevision:2,privateApproved:true,publicPlacementRequested:false,representations:["RAW","NATIVE_TEXT","NATIVE_DOCX"]}]},folder=(id,name,parent)=>({id,name,mime:"application/vnd.google-apps.folder",version:"1",parents:[parent],epoch:"e"}),file=(id,name,mime,parent="src")=>({id,name,mime,version:"7",parents:[parent],epoch:"e",originMeta:{ownedByMe:true,shared:false,trashed:false,tags:{}}}),rows={src:folder("src","Gemini","root"),mirror:folder("mirror","小說","root"),doc:file("doc","121_章","application/vnd.google-apps.document"),raw:file("raw","122_章.txt","text/plain"),img:file("img","picture.png","image/png","root")},snapshot={ledger:{scope:"user",phase:"LIVE",complete:true,rows,epoch:"e",revision:1},binding:{rootId:"root",mirrorId:"mirror",anchor:[{id:"mirror",name:"小說"}]},observed:{inventoryRevision:1,epoch:"e",sharedRosterEmpty:true},artifactView:null};
 const discover=(t=table,r=routes,s=snapshot,e=[])=>v6RouteReadingIndexPlan61(S,createRuleCore(),createV6FormatPolicy(),t,r,s,e),p=discover(),scope={projectId:"p",lineId:"l",editionId:"parallel"},native=p.profiles.get(S.canonical(["doc","NATIVE_STRUCTURE_READING"])),raw=p.profiles.get(S.canonical(["raw","RAW"]));
 ok("real route planner projects RAW and native structure, not image",p.scopes.length===1&&p.profiles.size===2&&native?.chapter===121&&raw?.chapter===122);
 const exact=discover({...table,jobs:[{lane:"DRIVE",sourceId:"raw",representation:"RAW",privateApproved:false}]});
 ok("explicit transfer override suppresses automatic RAW reading link without suppressing native",!exact.profiles.has(S.canonical(["raw","RAW"]))&&exact.profiles.has(S.canonical(["doc","NATIVE_STRUCTURE_READING"])));
 const j=v6NativeDiscover(createRuleCore(),createV6FormatPolicy(),table,snapshot,routes,[])[0],q=createRuleCore().resolve(routes,rows.doc,rows),g={privateApproved:true,route:q},grant=(c=cfg,job=j,v="7",x=g,r=routes)=>v6RouteNativeGrant61(c,job,v,x,r),a=grant();
 ok("current native grant has private route identity and no publication",a.sourceId==="doc"&&a.sourceVersion==="7"&&a.path===native.path&&a.publicPlacementRequested===false);
 ok("unapproved or explicit nonroute native source denied",!grant({...cfg,privateRouteReadingApproved:false})&&!grant(cfg,{...j,autoRouteKey:undefined}));
 ok("version, route revision and project mismatch blocked",!grant(cfg,j,"8")&&!grant(cfg,j,"7",g,{...routes,revision:3})&&!grant(cfg,j,"7",{...g,route:{...q,projectId:"other"}}));
 const result={status:"READING_EDITION_BYTES_VERIFIED",grant:a,receipt:{...a,phase:"VERIFIED",authority:"DERIVED_ONLY",representation:"NATIVE_STRUCTURE_READING",sourceEvidenceKind:"OWNER"}};
 ok("native receipt checked and health redacted",v6RunRouteNativeReading61(()=>result,j,"7").nativeReadingProgress.bytesVerified&&!JSON.stringify(v6RunRouteNativeReading61(()=>result,j,"7")).includes(native.path));
 ok("wrong receipt rejected",!v6RunRouteNativeReading61(()=>({...result,receipt:{...result.receipt,sourceVersion:"6"}}),j,"7").nativeReadingProgress.bytesVerified);
 ok("missing evidence not success",!v6RunRouteNativeReading61(()=>({status:"MISSING_RECEIPT"}),j,"7").nativeReadingProgress.bytesVerified);
 ok("provider cooldown survives",v6RunRouteNativeReading61(()=>{const e=Error("wait");e.v5Deferred=true;e.retryAt=22;throw e},j,"7").retryAt===22);
 const edition=(id,v,profile,extra={})=>({kind:"EDITION",authority:"DERIVED_ONLY",sourceId:id,sourceVersion:v,...scope,path:profile.path,chapter:profile.chapter,category:profile.category,representation:profile.representation,sourceEvidenceKind:id==="doc"?"OWNER":null,...extra}),history=[edition("doc","6",native),edition("doc","7",native),edition("raw","7",raw),edition("doc","8",native),edition("raw","7",raw,{path:"小說/Other/x.txt"}),edition("doc","7",native,{sourceEvidenceKind:"SHARED"}),edition("raw","7",raw,{editionId:"other"})];
 const filter=(plan=p,s=scope,items=history)=>v6RouteReadingIndexRows61(S,plan,s,items);
 ok("index retains history and excludes future/moved/shared/other branch",filter().length===3);
 ok("explicit native deny wins",filter(discover({...table,nativeSources:[{sourceId:"doc",privateApproved:false}]})).length===1);
 ok("revoked RAW rule removes index link",filter(discover({...table,autoDrive:[]})).length===2);
 ok("excluded sources not indexed",filter(discover(table,routes,snapshot,["raw","doc"])).length===0);
 ok("revoked policy removes scope",discover({autoDrive:[],autoNative:[]}).scopes.length===0&&filter(discover({autoDrive:[],autoNative:[]})).length===0);
 ok("unresolved in same route still blocks claims",discover(table,routes,{...snapshot,ledger:{...snapshot.ledger,rows:{...rows,img:file("img","picture.png","image/png")}}}).profiles.size===0);
 ok("stale rule, incomplete inventory, shared roster fail closed",fails(()=>discover({...table,autoNative:[{...policy,routeRevision:1}]}))&&fails(()=>discover(table,routes,{...snapshot,ledger:{...snapshot.ledger,complete:false}}))&&fails(()=>discover(table,routes,{...snapshot,observed:{...snapshot.observed,sharedRosterEmpty:false}})));
 const start=v6PrivateStartConfig49({revision:1,enabled:false,publicWritesEnabled:false,scheduleApproved:false,isolated:true,bindings:{git:{enabled:false,ownerApproved:false},reading:{},native:{},nativeEvidence:{}}});
 ok("prepared startup rotates private native and entry without public writes",start.lanes.includes("ROUTE_NATIVE_READING")&&start.lanes.includes("READING_ENTRY")&&start.publicWritesEnabled===false);
 ok("legacy approval path remains separate",v6ReadingEntryEnabled(start,{v6ReadingBinding:{}})&&!v6ReadingEntryEnabled({...start,privateRouteReadingApproved:false},{v6ReadingBinding:{}}));
 return out;
}

function v6ReadingEntryExplicitEnabled61(cfg,inv){
 return !!(cfg?.enabled===true&&cfg.isolated===true&&cfg.nativeReadingApproved===true&&cfg.nativeReadingEntryApproved===true&&cfg.lanes?.includes("READING_ENTRY")&&inv?.nativeReadingApproved===true&&inv.nativeReadingEntryApproved===true);
}
function v6ReadingEntryEnabled(cfg,inv){
 return v6ReadingEntryExplicitEnabled61(cfg,inv)||!!(cfg?.enabled===true&&cfg.isolated===true&&cfg.privateRouteReadingApproved===true&&cfg.lanes?.includes("READING_ENTRY")&&cfg.bindings?.reading&&inv?.v6ReadingBinding);
}
function v6ReadingEntryScopes(S,table){
 v6NativeReadingFollowOwners(S,table);
 const scopes=table.nativeReadingEntryScopes===undefined?[]:table.nativeReadingEntryScopes,seen=new Set();
 if(!Array.isArray(scopes)||scopes.length>512)throw Error("V6_READING_ENTRY_SCOPE");
 for(const s of scopes){
  if(!s||Object.keys(s).sort().join(",")!=="editionId,lineId,projectId"||![s.projectId,s.lineId,s.editionId].every(v6SharedFileId))throw Error("V6_READING_ENTRY_SCOPE");
  const k=S.canonical(s);if(seen.has(k))throw Error("V6_READING_ENTRY_DUPLICATE");seen.add(k);
 }
 return scopes.slice().sort((a,b)=>{const x=S.canonical(a),y=S.canonical(b);return x<y?-1:x>y?1:0;});
}
function v6ReadingEntryRows(S,table,sharedTable,scope,rows){
 const scopes=v6ReadingEntryScopes(S,table),same=(a,b)=>S.canonical(a)===S.canonical(b);
 if(!scopes.some(x=>same(x,scope)))throw Error("V6_READING_ENTRY_REVOKED");
 const own=v6NativeSourcePolicy({...table,autoNative:[]},null).exact.filter(x=>x.privateApproved===true),owned=new Set(own.map(x=>x.sourceId));
 const shared=sharedTable?v6SharedPreservationJobs(S,sharedTable).filter(x=>x.representation==="DOCS_EVIDENCE_BUNDLE"):[],sharedKeys=new Set(shared.map(x=>S.canonical([x.sourceId,x.sourceVersion])));
 const grants=[...v6NativeReadingGrants(S,table,true),...v6NativeReadingFollowOwners(S,table)].filter(g=>["projectId","lineId","editionId"].every(k=>g[k]===scope[k]));
 const by=new Map();
 for(const g of grants){
  if(g.sourceKind==="OWNER"&&!owned.has(g.sourceId)||g.sourceKind==="SHARED"&&!sharedKeys.has(S.canonical([g.sourceId,g.sourceVersion])))continue;
  by.set(S.canonical([g.sourceId,g.sourceKind,g.sourceVersion]),g);
 }
 return rows.filter(r=>{
  if(r.kind!=="EDITION"||r.representation!=="NATIVE_STRUCTURE_READING"||r.authority!=="DERIVED_ONLY"||!["projectId","lineId","editionId"].every(k=>r[k]===scope[k]))return false;
  const g=by.get(S.canonical([r.sourceId,r.sourceEvidenceKind,r.sourceVersion]))||by.get(S.canonical([r.sourceId,r.sourceEvidenceKind,"CURRENT"]));
  return !!g&&r.path===g.path&&r.chapter===g.chapter&&r.category===g.category;
 });
}
function v6ReadingEntryDocument(doc){
 if(!doc||typeof doc.revisionId!=="string"||!doc.revisionId||!Array.isArray(doc.tabs)||doc.tabs.length!==1)throw Error("V6_READING_ENTRY_DOC_SHAPE");
 const tab=doc.tabs[0],t=tab.documentTab,tabId=tab.tabProperties?.tabId;
 if(!tabId||tab.childTabs?.length||!t||["headers","footers","footnotes","inlineObjects","positionedObjects","lists","namedRanges"].some(k=>Object.keys(t[k]||{}).length)||!Array.isArray(t.body?.content))throw Error("V6_READING_ENTRY_DOC_SHAPE");
 let text="",links=[];
 for(const p of t.body.content){
  if(p.sectionBreak&&(p.startIndex===undefined||p.startIndex===0)&&p.endIndex===1&&!text)continue;
  if(!p.paragraph||p.paragraph.bullet||p.paragraph.paragraphStyle?.bullet||!Array.isArray(p.paragraph.elements))throw Error("V6_READING_ENTRY_DOC_SHAPE");
  for(const el of p.paragraph.elements){
   const r=el.textRun;
   if(!r||typeof r.content!=="string"||[el,r].some(x=>Object.keys(x).some(k=>k.startsWith("suggested")&&Object.keys(x[k]||{}).length)))throw Error("V6_READING_ENTRY_DOC_SHAPE");
   if(el.startIndex!==undefined&&el.startIndex!==text.length+1||el.endIndex!==undefined&&el.endIndex!==text.length+r.content.length+1)throw Error("V6_READING_ENTRY_DOC_OFFSET");
   const link=r.textStyle?.link;
   if(link){if(typeof link.url!=="string"||Object.keys(link).some(k=>k!=="url"))throw Error("V6_READING_ENTRY_DOC_LINK");const last=links[links.length-1];if(last&&last.url===link.url&&last.end===text.length)last.end+=r.content.length;else links.push({start:text.length,end:text.length+r.content.length,url:link.url});}
   text+=r.content;
  }
 }
 if(!text.endsWith("\n")||text.length>12000)throw Error("V6_READING_ENTRY_DOC_LIMIT");
 return {revisionId:doc.revisionId,tabId,text,links};
}
function v6ReadingEntryTarget(scope,index){
 if(!index||index.phase!=="VERIFIED"||index.kind!=="INDEX"||index.authority!=="DERIVED_ONLY"||!v6SharedFileId(index.objectId)||!/^[a-f0-9]{64}$/.test(index.key||"")||!["projectId","lineId","editionId"].every(k=>index[k]===scope[k])||!Number.isSafeInteger(index.entryCount)||index.entryCount<0)throw Error("V6_READING_ENTRY_INDEX");
 const label="開啟最新已保存閱讀索引",text="作品閱讀入口\n"+scope.projectId+" / "+scope.lineId+" / "+scope.editionId+"\n\n"+label+"\n\n已保存索引項目："+index.entryCount+"\n此入口指向上次成功核驗的私人衍生索引；來源可能已有更新，不代表完整作品、即時同步或正式Canon。舊閱讀版仍保存。\n",start=text.indexOf(label);
 return {text,links:[{start,end:start+label.length,url:"https://drive.google.com/open?id="+index.objectId}]};
}
function v6ReadingEntryBatch(doc,target){
 const range=(startIndex,endIndex)=>({startIndex,endIndex,tabId:doc.tabId}),requests=[];
 if(doc.text.length>1)requests.push({deleteContentRange:{range:range(1,doc.text.length)}});
 if(target.text.length>1)requests.push({insertText:{location:{index:1,tabId:doc.tabId},text:target.text.slice(0,-1)}});
 for(const l of target.links)requests.push({updateTextStyle:{range:range(l.start+1,l.end+1),textStyle:{link:{url:l.url}},fields:"link"}});
 return {writeControl:{requiredRevisionId:doc.revisionId},requests};
}
function v6ReadingEntryStep(S,env,scope){
 const out=(status,extra={})=>({status,overall:"PARTIAL",...extra}),j=env.journal,b=env.binding,
 key=env.digest(S.canonical(["V6_READING_ENTRY",b.writerId,b.folderId,scope])),name=v6ReadingEntryName(scope,key),hash=d=>env.digest(S.canonical({text:d.text,links:d.links})),identity={key,kind:"ENTRY",authority:"DERIVED_ONLY",phase:"VERIFIED",name,mime:"application/vnd.google-apps.document",...scope};
 if(!env.current()||!env.targetBinding())return out("READING_ENTRY_SELECTION_CHANGED");
 let row=j.get(key),observed;
 if(!row){
  const found=env.obtain(key,name);if(!found?.objectId)return out(found?.status||"READING_ENTRY_CREATE_REVIEW");
  observed=env.read(found.objectId,key,name);
  if(!observed||observed.doc.text!=="\n"||observed.doc.links.length||!env.current())return out("READING_ENTRY_INIT_REVIEW");
  row={...identity,objectId:found.objectId,destinationVersion:observed.version,sha256:hash(observed.doc),indexKey:null,pending:null};
  j.putEntry(key,row);env.finishCreation(key);
 }else{
  if(Object.keys(identity).some(k=>row[k]!==identity[k])||!v6SharedFileId(row.objectId))throw Error("V6_READING_ENTRY_IDENTITY");
  env.finishCreation(key);observed=env.read(row.objectId,key,name);
 }
 if(!observed)return out("READING_ENTRY_LOCATION_REVIEW");
 const actual=hash(observed.doc);
 if(row.pending&&actual===row.pending.sha256&&observed.version!==row.destinationVersion){
  row={...row,sha256:actual,destinationVersion:observed.version,indexKey:row.pending.indexKey,pending:null};j.putEntry(key,row);
  return out("READING_ENTRY_RECOVERED_HISTORICAL",{entryVerified:true});
 }
 if(actual!==row.sha256||observed.version!==row.destinationVersion)return out("READING_ENTRY_HUMAN_EDIT_REVIEW");
 // If the old index has become stale before a pending CAS was applied, discard
 // only the unexecuted intent, after verifying the unchanged anchor again.
 let index=row.pending?env.indexByKey(row.pending.indexKey):env.index(scope);
 if(row.pending&&(!index||!env.indexStillAuthorized(index))){
  if(!env.current()||!env.targetBinding())return out("READING_ENTRY_SELECTION_CHANGED");
  const before=env.read(row.objectId,key,name);
  if(!before||before.version!==row.destinationVersion||hash(before.doc)!==row.sha256)return out("READING_ENTRY_PREWRITE_REVIEW");
  j.putEntry(key,{...row,pending:null});
  return out("READING_ENTRY_STALE_INTENT_RETIRED");
 }
 if(!index||index.phase!=="VERIFIED")return out("READING_ENTRY_INDEX_PENDING");
 const target=v6ReadingEntryTarget(scope,index),nextHash=hash(target);
 if(row.pending&&nextHash!==row.pending.sha256)return out("READING_ENTRY_PENDING_TARGET_REVIEW");
 if(!row.pending&&nextHash===actual&&row.indexKey===index.key)return out("READING_ENTRY_UNCHANGED",{entryVerified:true});
 if(!env.current()||!env.targetBinding()||!env.indexStillAuthorized(index))return out("READING_ENTRY_SELECTION_CHANGED");
 if(!row.pending){row={...row,pending:{sha256:nextHash,indexKey:index.key}};j.putEntry(key,row);}
 const before=env.read(row.objectId,key,name);
 if(!before||before.version!==row.destinationVersion||hash(before.doc)!==row.sha256||!env.current()||!env.targetBinding()||!env.indexStillAuthorized(index))return out("READING_ENTRY_PREWRITE_REVIEW");
 env.cas(row.objectId,v6ReadingEntryBatch(before.doc,target));
 const after=env.read(row.objectId,key,name);
 if(!after||after.version===row.destinationVersion||hash(after.doc)!==nextHash)return out("READING_ENTRY_READBACK_REVIEW");
 j.putEntry(key,{...row,sha256:nextHash,indexKey:index.key,destinationVersion:after.version,pending:null});
 return out(env.current()?"READING_ENTRY_UPDATED":"READING_ENTRY_UPDATED_HISTORICAL",{entryVerified:true});
}

/* An ambiguous non-idempotent Docs create is held per anchor, not globally. */
function v6ReadingEntryPending62(props,S,writer,folder){
 const legacy="NOVEL_V6_READING_ENTRY_CREATE",prefix=legacy+"_";
 const key=k=>{if(!/^[a-f0-9]{64}$/.test(k||""))throw Error("V6_READING_ENTRY_PENDING_KEY");return prefix+k;};
 const parse=(raw,k=null)=>{if(raw===null||raw===undefined)return null;const v=JSON.parse(raw);if(!v||Object.keys(v).sort().join(",")!=="folderId,key,writerId"||!/^[a-f0-9]{64}$/.test(v.key||"")||v.writerId!==writer||v.folderId!==folder||k&&v.key!==k)throw Error("V6_READING_ENTRY_PENDING_INVALID");return v;};
 function read(k){const a=parse(props.getProperty(key(k)),k),b=parse(props.getProperty(legacy));if(a&&b?.key===k&&S.canonical(a)!==S.canonical(b))throw Error("V6_READING_ENTRY_PENDING_CONFLICT");return a||(b?.key===k?b:null);}
 return {read,begin:k=>{if(read(k))return false;if(Object.keys(props.getProperties()).filter(x=>x.startsWith(prefix)).length>=128)throw Error("V6_READING_ENTRY_PENDING_CAPACITY");const p=key(k),s=JSON.stringify({key:k,writerId:writer,folderId:folder});props.setProperty(p,s);if(props.getProperty(p)!==s)throw Error("V6_READING_ENTRY_PENDING_READBACK");return true;},
 finish:k=>{if(!read(k))return;const p=key(k),b=parse(props.getProperty(legacy));if(props.getProperty(p)!==null)props.deleteProperty(p);if(b?.key===k)props.deleteProperty(legacy);if(read(k))throw Error("V6_READING_ENTRY_PENDING_CLEAR");}};
}
function testV6ReadingEntryPending62(S){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},fail=f=>{try{f();return false}catch(e){return true}},A="a".repeat(64),B="b".repeat(64),C="c".repeat(64),k="NOVEL_V6_READING_ENTRY_CREATE",raw=key=>JSON.stringify({key,writerId:"w",folderId:"f"}),m=new Map([[k,raw(A)]]),p={getProperty:key=>m.get(key)??null,getProperties:()=>Object.fromEntries(m),setProperty:(key,v)=>m.set(key,v),deleteProperty:key=>m.delete(key)},q=v6ReadingEntryPending62(p,S,"w","f");
 ok("legacy uncertain scope held, another can start",q.read(A)?.key===A&&!q.begin(A)&&q.begin(B)&&q.read(B)?.key===B);
 q.finish(B);ok("finish independent marker leaves legacy",q.read(B)===null&&q.read(A)?.key===A);
 ok("reopen retains pending",v6ReadingEntryPending62(p,S,"w","f").read(A)?.key===A);
 q.finish(A);ok("matching recovery clears only own marker",!m.has(k)&&q.read(A)===null&&q.begin(C));
 m.set(k+"_"+B,raw(A));ok("wrong marker rejected",fail(()=>q.read(B)));
 m.delete(k+"_"+B);m.set(k,JSON.stringify({key:A,writerId:"foreign",folderId:"f"}));ok("foreign marker blocked",fail(()=>q.begin(B)));
 return out;
}

function novelV6ReadingEntryLane_(cfg,budget,atomic){
 const props=PropertiesService.getScriptProperties(),S=NovelV5Store,read=k=>JSON.parse(props.getProperty(k)||"null"),writer=ScriptApp.getScriptId(),same=(a,b)=>S.canonical(a)===S.canonical(b),out=status=>({status,overall:"PARTIAL"});
 const names=["NOVEL_V6_RUNTIME_CONFIG","NOVEL_RULE_INVENTORY_CONFIG","NOVEL_V6_READING_SETUP_PROGRESS","NOVEL_V6_RUNTIME_JOBS_BINDING","NOVEL_V6_SHARED_PRESERVATION_CONTROL_BINDING","NOVEL_V6_SCOPE_POLICY_BINDING","NOVEL_V6_ROUTE_TABLE_BINDING","NOVEL_V6_GITHUB_READING_BINDING","NOVEL_V6_LEGACY_INDEX_BINDING","NOVEL_V6_SYNTHETIC_FIXTURE_BINDING","NOVEL_RULE_INVENTORY_STORAGE_BINDING"],pin=names.map(k=>props.getProperty(k)),inv=JSON.parse(pin[1]||"null"),setup=JSON.parse(pin[2]||"null");
 if(!v6ReadingEntryEnabled(cfg,inv)||!cfg.bindings?.reading||!setup||!v6ReadingSetupReady(cfg,inv,setup))return out("READING_ENTRY_APPROVAL_REQUIRED");
 const pinned=()=>novelV5ActiveBudget_===budget&&same(JSON.parse(pin[0]||"null"),cfg)&&names.every((k,i)=>props.getProperty(k)===pin[i]);
 return atomic(()=>{
  if(!pinned())return out("READING_ENTRY_SELECTION_CHANGED");
  const table=novelV6FixedControl_(names[3],budget,()=>true),explicit=v6ReadingEntryExplicitEnabled61(cfg,inv),explicitScopes=explicit?v6ReadingEntryScopes(S,table):[],routeOn=cfg.privateRouteReadingApproved===true;
  let routePlan=null,routeSeal=null;
  if(routeOn){
   const r=novelV6ReadRouteTable_(()=>true,false);routeSeal=r.seal;
   routePlan=v6RouteReadingIndexPlan61(S,createRuleCore(),createV6FormatPolicy(),table,r.table,novelV6ReadClaimSnapshotUnderLock_(()=>true,cfg.bindings.placement,false,"PRIVATE_USER"),v6RuntimeExcludedIds(cfg.bindings,inv,props));
  }
  const scopeMap=new Map([...explicitScopes,...(routePlan?.scopes||[])].map(s=>[S.canonical(s),s])),scopes=[...scopeMap.values()].sort((a,b)=>S.canonical(a)<S.canonical(b)?-1:S.canonical(a)>S.canonical(b)?1:0),cursorKey=routeOn?"NOVEL_V6_ROUTE_READING_ENTRY_CURSOR":"NOVEL_V6_READING_ENTRY_CURSOR",old=read(cursorKey);
  if(scopes.length>1512)throw Error("V6_ROUTE_READING_ENTRY_SCOPE_LIMIT");
  if(old&&(!Number.isSafeInteger(old.revision)||old.revision>table.revision||old.revision===table.revision&&old.digest!==table.digest||!Number.isSafeInteger(old.next)||old.next<0))throw Error("V6_READING_ENTRY_CURSOR");
  if(old?.digest===table.digest&&old.next>=Math.max(1,scopes.length))throw Error("V6_READING_ENTRY_CURSOR");
  const n=old?.digest===table.digest?old.next:0,write=(k,v)=>{const x=JSON.stringify(v);props.setProperty(k,x);if(props.getProperty(k)!==x)throw Error("V6_READING_ENTRY_STATE_READBACK");};
  write(cursorKey,{revision:table.revision,digest:table.digest,next:scopes.length?(n+1)%scopes.length:0});
  if(!scopes.length)return out("NO_REVIEWED_READING_ENTRY_SCOPES");
  const scope=scopes[n],ids=pin.slice(3,10).filter(Boolean).map(JSON.parse).flatMap(x=>[x.fileId,x.folderId,x.controlFolderId].filter(Boolean)),b=v6NativeReadingBinding(S,routeOn?{...cfg,nativeReadingApproved:true}:cfg,routeOn?{...inv,nativeReadingApproved:true}:inv,writer,ids);
  if(nsV6InventoryArtifactView_(inv,false).verified?.reading?.verifiedBinding!==true)throw Error("V6_READING_ENTRY_JOURNAL_REQUIRED");
  const sharedAllowed=cfg.sharedPreservationApproved===true&&inv.sharedPreservationApproved===true&&cfg.sharedVisibilityApproved===true&&inv.sharedVisibilityApproved===true;
  const visible=sharedAllowed&&pin[4]?v6VisibleConfigContext_(cfg):null;
  if(visible&&pin[10]!==visible.c.storageSeal)throw Error("V6_READING_ENTRY_SHARED_BINDING");
  const shared=visible?novelV6FixedControl_(names[4],budget,()=>true):null;
  const current=()=>{
   if(!pinned()||visible&&!visible.current())return false;
   const t=novelV6FixedControl_(names[3],budget,()=>true);
   if(!t||t.digest!==table.digest||t.revision!==table.revision)return false;
   if(routeOn&&!same(novelV6ReadRouteTable_(()=>true,false).seal,routeSeal))return false;
   if(shared){const x=novelV6FixedControl_(names[4],budget,()=>true);if(!x||x.digest!==shared.digest)return false;}
   return pinned();
  };
  const journal=buildV6ReadingJournal(S,novelV5PrivateIO_(b.journalFolderId,writer),b,()=>true),dummy={lock:f=>f(),get:()=>null,put:()=>{throw Error("V6_READING_ENTRY_READONLY");}},io=novelV6GasPrivateIO_({read:()=>null},dummy,budget),
  ownerOnly=id=>{const p=novelV5Call_("drive",()=>Drive.Permissions.list(id,{fields:"nextPageToken,permissions(type,role)",supportsAllDrives:true}));return !!(!p.nextPageToken&&p.permissions?.length===1&&p.permissions[0].type==="user"&&p.permissions[0].role==="owner");},
  targetBinding=()=>io.checkBinding(b),indexRows=(rows,s)=>{
   const a=explicitScopes.some(x=>same(x,s))?v6ReadingEntryRows(S,table,shared,s,rows):[],r=routePlan?v6RouteReadingIndexRows61(S,routePlan,s,rows):[];
   return [...new Map([...a,...r].map(x=>[x.key,x])).values()];
  },codec={encode:s=>Utilities.newBlob(s,"text/html").getBytes()};
  const indexEnv={stageIO:dummy,targetIO:io,targetOwnerOnly:ownerOnly,journal,indexRows,indexApproved:s=>same(s,scope)&&current(),reserve:()=>budget.reserve({fetch:24,drive:4,blob:8},10000)};
  const engine=createV6ReadingStore(createV6Reading()),indexByKey=k=>{
   const r=journal.get(k);
   if(!r||r.kind!=="INDEX"||r.phase!=="VERIFIED"||!["projectId","lineId","editionId"].every(x=>r[x]===scope[x]))return null;
   const x=io.readPrivate(r.objectId,b);
   if(!x||!x.meta||x.meta.version!==r.destinationVersion||x.meta.name!==r.name||x.meta.mime!==r.mime||x.meta.appProperties?.novelV6Intent!==r.key||x.meta.appProperties?.novelV6Writer!==writer||!x.bytes||x.bytes.length!==r.bytes||io.digestBytes(x.bytes)!==r.sha256||!ownerOnly(r.objectId))return null;
   return r;
  };
  // The writer lock excludes changes to edition rows for this tick.
  let signature=null;
  const currentSignature=()=>signature||(signature=io.digestText(S.canonical(v6ReadingIndexPlan(indexRows(journal.snapshot().rows,scope),scope.projectId,scope.lineId,scope.editionId))));
  const indexStillAuthorized=r=>current()&&r.signature===currentSignature()&&!!indexByKey(r.key);
  const pending=v6ReadingEntryPending62(props,S,writer,b.folderId);
  function obtain(k,name){
   if(!current()||!targetBinding())return {status:"READING_ENTRY_SELECTION_CHANGED"};
   const prior=pending.read(k),query="'"+b.folderId+"' in parents and trashed = false and appProperties has { key='novelV6Intent' and value='"+k+"' }";
   const list=novelV5Call_("drive",()=>Drive.Files.list({q:query,fields:"nextPageToken,incompleteSearch,files(id)",pageSize:3,spaces:"drive"}));
   if(list.nextPageToken||list.incompleteSearch||!Array.isArray(list.files)||list.files.length>1)return {status:"READING_ENTRY_CREATE_REVIEW"};
   if(list.files.length)return prior?.key===k?{objectId:list.files[0].id}:{status:"READING_ENTRY_ORPHAN_REVIEW"};
   if(prior)return {status:"READING_ENTRY_CREATE_REVIEW"};
   budget.reserve({drive:4,fetch:12},10000);
   if(!current()||!targetBinding()||!pending.begin(k))return {status:"READING_ENTRY_SELECTION_CHANGED"};
   if(!current()||!targetBinding())return {status:"READING_ENTRY_SELECTION_CHANGED"};
   const f=novelV5Call_("drive",()=>Drive.Files.create({name,mimeType:"application/vnd.google-apps.document",parents:[b.folderId],appProperties:{novelV6Writer:writer,novelV6Intent:k,novelV6Derived:"READING_ENTRY"}},null,{fields:"id"}));
   if(!f||!v6SharedFileId(f.id))return {status:"READING_ENTRY_CREATE_REVIEW"};return {objectId:f.id};
  }
  function docs(id,payload){
   if(!v6SharedFileId(id))throw Error("V6_READING_ENTRY_ID");
   const url="https://docs.googleapis.com/v1/documents/"+encodeURIComponent(id)+(payload?":batchUpdate":"?includeTabsContent=true&suggestionsViewMode=SUGGESTIONS_INLINE");
   const options={method:payload?"post":"get",headers:{Authorization:"Bearer "+ScriptApp.getOAuthToken()},followRedirects:false,muteHttpExceptions:true,...(payload?{contentType:"application/json",payload:JSON.stringify(payload)}:{})};
   const r=budget.call("fetch",()=>UrlFetchApp.fetch(url,options));budget.http(r.getResponseCode(),r.getAllHeaders());if(r.getResponseCode()!==200)throw Error("V6_READING_ENTRY_HTTP_"+r.getResponseCode());if(r.getContent().length>2*1024*1024)throw Error("V6_READING_ENTRY_RESPONSE_LIMIT");return JSON.parse(r.getContentText());
  }
  function readAnchor(id,k,name){
   const valid=m=>m&&m.id===id&&m.name===name&&m.mime==="application/vnd.google-apps.document"&&m.ownedByMe===true&&m.shared===false&&m.trashed===false&&!m.driveId&&same(m.parents,[b.folderId])&&m.appProperties?.novelV6Writer===writer&&m.appProperties?.novelV6Intent===k&&m.appProperties?.novelV6Derived==="READING_ENTRY"&&/^[0-9]{1,40}$/.test(m.version||"");
   const m=io.meta(id,true);if(!valid(m)||!ownerOnly(id))return null;
   const d=docs(id);if(d.documentId!==id)return null;const v=v6ReadingEntryDocument(d),after=io.meta(id,true);
   return valid(after)&&after.version===m.version&&ownerOnly(id)?{version:m.version,doc:v}:null;
  }
  return v6ReadingEntryStep(S,{binding:b,journal,digest:io.digestText,current,targetBinding,obtain,finishCreation:k=>pending.finish(k),read:readAnchor,cas:(id,payload)=>{if(!current()||!targetBinding()||!ownerOnly(id))throw Error("V6_READING_ENTRY_CHANGED");budget.reserve({fetch:8,drive:2},8000);docs(id,payload);},index:s=>{const r=engine.index(indexEnv,b,s,codec);return r.status==="READING_INDEX_BYTES_VERIFIED"?r.receipt:null;},indexByKey,indexStillAuthorized},scope);
 });
}
function testV6ReadingEntry(S){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n);},fails=f=>{try{f();return false;}catch(e){return true;}},digest=x=>{let h=2166136261;for(const c of x)h=Math.imul(h^c.charCodeAt(0),16777619);return (h>>>0).toString(16).padStart(8,"0").repeat(8);};
 const scope={projectId:"p",lineId:"l",editionId:"e"},grant={...scope,sourceId:"src",sourceVersion:"CURRENT",sourceKind:"OWNER",path:"小說/作品/原稿.txt",chapter:null,category:"conversation",roles:[],privateApproved:true,publicPlacementRequested:false},source={sourceId:"src",privateApproved:true,sourceName:"原稿",sourceParentId:"folder",captureImages:false,captureRevisionExports:false},table={schema:1,ownerApproved:true,revision:1,digest:"a".repeat(64),nativeReadingSources:[],nativeReadingFollowOwners:[grant],nativeSources:[source],nativeReadingEntryScopes:[scope]},row={...scope,kind:"EDITION",authority:"DERIVED_ONLY",representation:"NATIVE_STRUCTURE_READING",sourceEvidenceKind:"OWNER",sourceId:"src",sourceVersion:"2",path:grant.path,chapter:null,category:grant.category};
 ok("only reviewed scope",v6ReadingEntryScopes(S,table).length===1&&fails(()=>v6ReadingEntryScopes(S,{...table,nativeReadingEntryScopes:[scope,scope]})));
 ok("approved continuing source versions allowed, other route denied",v6ReadingEntryRows(S,table,null,scope,[row,{...row,sourceVersion:"3"},{...row,path:"小說/其他/原稿.txt"},{...row,sourceId:"other"},{...row,sourceEvidenceKind:"SHARED"}]).length===2);
 ok("removed grant removes historical index link",v6ReadingEntryRows(S,{...table,nativeReadingFollowOwners:[]},null,scope,[row]).length===0);
 ok("private exact source revocation stops follow scope",fails(()=>v6ReadingEntryRows(S,{...table,nativeSources:[{...source,privateApproved:false}]},null,scope,[row])));
 ok("scope revoke prevents index",fails(()=>v6ReadingEntryRows(S,{...table,nativeReadingEntryScopes:[]},null,scope,[row])));
 const index={...scope,key:"b".repeat(64),objectId:"index",kind:"INDEX",authority:"DERIVED_ONLY",phase:"VERIFIED",entryCount:3},target=v6ReadingEntryTarget(scope,index),p={text:"\n",links:[],tabId:"tab",revisionId:"r1"},batch=v6ReadingEntryBatch(p,target);
 ok("real Docs CAS and clickable private link",batch.writeControl.requiredRevisionId==="r1"&&batch.requests.length===2&&batch.requests[1].updateTextStyle.range.tabId==="tab"&&batch.requests[1].updateTextStyle.textStyle.link.url==="https://drive.google.com/open?id=index");
 const doc={revisionId:"r1",tabs:[{tabProperties:{tabId:"tab"},documentTab:{body:{content:[{endIndex:1,sectionBreak:{}},{paragraph:{elements:[{startIndex:1,endIndex:2,textRun:{content:"\n"}}]}}]}}}]};
 ok("empty native anchor shape",v6ReadingEntryDocument(doc).text==="\n");
 ok("multiple tabs and inline elements fail closed",fails(()=>v6ReadingEntryDocument({...doc,tabs:[...doc.tabs,...doc.tabs]}))&&fails(()=>v6ReadingEntryDocument({revisionId:"r1",tabs:[{tabProperties:{tabId:"tab"},documentTab:{body:{content:[{paragraph:{elements:[{inlineObjectElement:{}}]}}]}}}]})));
 function fixture(){
  const b={writerId:"writer",folderId:"reading",rootId:"root",journalFolderId:"journal"},heads=new Map(),objects=new Map();let seq=0;const storage={digest,head:k=>heads.get(k)||null,setHead:(k,v)=>heads.set(k,v),put:(s,v)=>{const k="j"+(++seq);objects.set(k,v);return k;},get:k=>objects.get(k)};
  const journal=buildV6ReadingJournal(S,storage,{...b,allowInitialize:true},()=>true),f={live:true,location:true,version:"1",doc:p,index,created:0,writes:0,loss:false,valid:true};
  const e={binding:b,journal,digest,current:()=>f.live,targetBinding:()=>true,obtain:()=>{f.created++;return {objectId:"anchor"};},finishCreation:()=>{},read:()=>f.location?{version:f.version,doc:f.doc}:null,index:()=>f.index,indexByKey:k=>f.index.key===k?f.index:indexStill(k),indexStillAuthorized:i=>f.valid&&i.key===f.index.key,cas:(id,v)=>{if(v.writeControl.requiredRevisionId!==f.doc.revisionId)throw Error("revision");f.writes++;f.version=String(Number(f.version)+1);f.doc={...v6ReadingEntryTarget(scope,f.index),tabId:"tab",revisionId:"r"+f.version};if(f.loss)throw Error("response lost");}};
  function indexStill(k){return k===index.key?index:null;}
  f.step=()=>v6ReadingEntryStep(S,e,scope);f.e=e;f.journal=journal;return f;
 }
 let f=fixture();ok("automatic first entry and verified index link",f.step().status==="READING_ENTRY_UPDATED"&&f.created===1&&f.writes===1);
 ok("same anchor and index rerun without writes",f.step().status==="READING_ENTRY_UNCHANGED"&&f.created===1&&f.writes===1);
 f.index={...index,key:"c".repeat(64),objectId:"index2",entryCount:4};ok("new index uses same anchor ID",f.step().status==="READING_ENTRY_UPDATED"&&f.created===1&&f.writes===2&&f.doc.links[0].url.endsWith("index2"));
 f.version="99";ok("human revision never overwritten",f.step().status==="READING_ENTRY_HUMAN_EDIT_REVIEW"&&f.writes===2);
 f=fixture();f.loss=true;ok("lost response leaves pending intent",fails(()=>f.step())&&f.writes===1);f.loss=false;ok("recover exact committed new state",f.step().status==="READING_ENTRY_RECOVERED_HISTORICAL"&&f.writes===1);
 ok("recovered entry idempotent",f.step().status==="READING_ENTRY_UNCHANGED"&&f.created===1);
 f.location=false;ok("missing or moved entry not recreated",f.step().status==="READING_ENTRY_LOCATION_REVIEW"&&f.created===1);
 f=fixture();f.valid=false;ok("unauthorized target no write",f.step().status==="READING_ENTRY_SELECTION_CHANGED"&&f.writes===0);
 f=fixture();f.e.cas=()=>{throw Error("CAS rejected");};ok("CAS conflict leaves receipt pending",fails(()=>f.step())&&f.writes===0);f.version="2";ok("human edit after failed CAS held",f.step().status==="READING_ENTRY_HUMAN_EDIT_REVIEW");
 f=fixture();const cas=f.e.cas;f.e.cas=()=>{throw Error("CAS rejected");};fails(()=>f.step());f.e.cas=cas;f.index={...index,key:"c".repeat(64),objectId:"index2",entryCount:4};ok("stale unwritten intent retired after original recheck",f.step().status==="READING_ENTRY_STALE_INTENT_RETIRED"&&f.writes===0);ok("new index subsequently committed",f.step().status==="READING_ENTRY_UPDATED"&&f.writes===1);
 f=fixture();f.live=false;ok("disabled control no creation",f.step().status==="READING_ENTRY_SELECTION_CHANGED"&&f.created===0);
 ok("dual isolated approval",v6ReadingEntryEnabled({enabled:true,isolated:true,nativeReadingApproved:true,nativeReadingEntryApproved:true,lanes:["READING_ENTRY"]},{nativeReadingApproved:true,nativeReadingEntryApproved:true})&&!v6ReadingEntryEnabled({enabled:true,isolated:true,nativeReadingApproved:true,nativeReadingEntryApproved:true,lanes:["READING_ENTRY"]},{nativeReadingApproved:true}));
 return out;
}


/* novel_sync_v6/install.gs */
/* Owner-run NEW isolated project preparation. No existing project adoption,
 * production trigger, source access, public grants, or GitHub token handling.
 * All folders and JSON controls are create-only with reserved IDs. */
function v6InstallSpecs(writer,digest){
 const suffix=digest(writer).slice(0,12),folder="application/vnd.google-apps.folder",json="application/json",prefix="NOVEL_V6_"+suffix+"_";
 const rows=[["parent","ROOT","ISOLATED"],["mirror","parent","小說"],["raw","ROOT","RAW"],["transferJournal","ROOT","TRANSFER_JOURNAL"],["placementJournal","ROOT","PLACEMENT_JOURNAL"],["inventory","ROOT","INVENTORY"],["control","ROOT","CONTROL"],["native","ROOT","NATIVE_COPY"],["nativeJournal","ROOT","NATIVE_JOURNAL"],["evidence","ROOT","EVIDENCE"],["evidenceJournal","ROOT","EVIDENCE_JOURNAL"],["reading","ROOT","READING"],["readingJournal","ROOT","READING_JOURNAL"]].map(([key,parent,name])=>({key,parent,name:key==="mirror"?name:prefix+name,mime:folder,body:null}));
 const controls=[["jobs","NOVEL_V6_RUNTIME_JOBS.json",'{"schema":1,"ownerApproved":true,"revision":1,"jobs":[]}'],["route","NOVEL_RULE_ROUTES.json",'{"schema":1,"revision":1,"rules":[]}'],["scope","NOVEL_V6_PUBLIC_SCOPE.json",'{"schema":1,"repository":"Secileya/Novel","branch":"main","revision":1,"rules":[]}']];
 for(const [key,name,body] of controls)rows.push({key,parent:"control",name,mime:json,body});
 return rows;
}
function v6InstallValidateState(S,state,writer,root,digest){
 const specs=v6InstallSpecs(writer,digest),id=v6SharedFileId;
 if(!id(writer)||!id(root)||!state||state.schema!==1||state.writer!==writer||state.root!==root||state.pin!==digest(S.canonical(specs))||!Array.isArray(state.ids)||state.ids.length!==specs.length||!state.ids.every(id)||new Set([root,...state.ids]).size!==specs.length+1||!Number.isSafeInteger(state.next)||state.next<0||state.next>specs.length||!["LAYOUT","BASE","NATIVE","READING","READY"].includes(state.phase)||state.phase!=="LAYOUT"&&state.next!==specs.length)throw Error("V6_INSTALL_STATE");
 return specs;
}
function v6InstallObject(S,state,specs,i,digest){
 const s=specs[i],j=specs.findIndex(x=>x.key===s.parent);
 if(s.parent!=="ROOT"&&(j<0||j>=i))throw Error("V6_INSTALL_PARENT");
 return {...s,id:state.ids[i],parentId:s.parent==="ROOT"?state.root:state.ids[j],intent:digest(S.canonical(["V6_INSTALL_LAYOUT",state.writer,state.root,s.key,state.ids[i]])),writer:state.writer};
}
function v6InstallPlan(S,state,digest){
 const specs=v6InstallValidateState(S,state,state.writer,state.root,digest);
 if(state.next!==specs.length)throw Error("V6_INSTALL_LAYOUT_INCOMPLETE");
 const at=k=>state.ids[specs.findIndex(x=>x.key===k)],spec=k=>specs.find(x=>x.key===k),writer=state.writer,root=state.root,baseBinding=(f,j,max)=>({writerId:writer,rootId:root,folderId:at(f),journalFolderId:at(j),scope:"PRIVATE_ISOLATED",approved:true,maxBytes:max,allowInitialize:false}),
 t=baseBinding("raw","transferJournal",20*1024*1024),p={writerId:writer,rootId:root,mirrorId:at("mirror"),journalFolderId:at("placementJournal"),anchor:[{id:at("parent"),name:spec("parent").name},{id:at("mirror"),name:"小說"}],isolated:true,maxBytes:20*1024*1024,allowInitialize:false},
 g={repository:"Secileya/Novel",branch:"main",enabled:false,ownerApproved:false,maxBytes:20*1024*1024},n=baseBinding("native","nativeJournal",8*1024*1024),e=baseBinding("evidence","evidenceJournal",8*1024*1024),r=baseBinding("reading","readingJournal",8*1024*1024),
 config={writerId:writer,revision:1,bootstrapApproved:true,isolated:true,enabled:false,publicWritesEnabled:false,scheduleApproved:false,initializeHealth:false,workIndexEnabled:false,initializeWorkIndex:false,sharedMetadataApproved:true,sharedVisibilityApproved:true,lanes:["INVENTORY"],bindings:{transfer:t,placement:p,git:g}},
 inventory={writerId:writer,rootId:root,folderId:at("inventory"),ownerApproved:true,separateStorageConfirmed:true,mode:"RULE_METADATA_ONLY",pageSize:100,sharedMetadataApproved:true,sharedVisibilityApproved:true,v6TransferBinding:t,v6PlacementBinding:p},controls={};
 for(const k of ["jobs","route","scope"]){const body=spec(k).body;controls[k]={writerId:writer,folderId:at("control"),fileId:at(k),bytes:body.length,digest:digest(body),ownerApproved:true,...(k==="route"?{controlFolderId:at("control")}:{})};}
 const base={config,inventory,controls},native={config:{...config,nativeSetupApproved:true,bindings:{...config.bindings,native:n,nativeEvidence:e}},inventory:{...inventory,v6NativeBinding:n,v6NativeEvidenceBinding:e},controls},
 reading={config:{...native.config,readingSetupApproved:true,bindings:{...native.config.bindings,reading:r}},inventory:{...native.inventory,v6ReadingBinding:r},controls},ready={config:{...reading.config},inventory:reading.inventory,controls};
 delete ready.config.bootstrapApproved;delete ready.config.nativeSetupApproved;delete ready.config.readingSetupApproved;
 const pin=x=>digest(S.canonical(x)),bp={schema:1,pin:pin(base),next:8},np={schema:1,pin:pin(native),next:4,bindings:validateV6NativeSetup(native,bp,pin,writer)},rp={schema:1,pin:pin(reading),next:3,binding:validateV6ReadingSetup(reading,bp,np,pin,writer)};
 validateV6BootstrapConfig(config,inventory,controls,writer);
 if(!v6ReadingSetupReady(ready.config,ready.inventory,rp))throw Error("V6_INSTALL_READY_PLAN");
 return {base,native,reading,ready,bp,np,rp};
}
function v6InstallLayoutStep(S,env){
 const out=(status,state)=>({status,completed:state.next,total:state.ids.length,overall:"PARTIAL",activated:false});
 if(!env.idle())throw Error("V6_INSTALL_NOT_IDLE");
 let state=env.read();const writer=env.writer(),root=env.root(),digest=env.digest,specs=v6InstallSpecs(writer,digest);
 if(!state){
  if(!env.fresh())throw Error("V6_INSTALL_NEW_PROJECT_ONLY");
  const ids=env.allocate(specs.length);
  state={schema:1,writer,root,pin:digest(S.canonical(specs)),ids,next:0,phase:"LAYOUT"};
  v6InstallValidateState(S,state,writer,root,digest);env.write(state);
 }
 v6InstallValidateState(S,state,writer,root,digest);
 if(state.phase!=="LAYOUT")return out("INSTALL_LAYOUT_ALREADY_CONFIGURED",state);
 if(state.next===specs.length)return out("INSTALL_LAYOUT_COMPLETE",state);
 const obj=v6InstallObject(S,state,specs,state.next,digest),parentIndex=specs.findIndex(x=>x.key===obj.parent);
 const stable=()=>env.idle()&&env.root()===root&&S.canonical(env.read())===S.canonical(state);
 if(!stable()||parentIndex>=0&&!env.verify(v6InstallObject(S,state,specs,parentIndex,digest)))throw Error("V6_INSTALL_PARENT_OR_STATE");
 const prior=env.meta(obj.id);
 if(!prior){if(!stable())throw Error("V6_INSTALL_STATE_CHANGED");env.create(obj);}
 if(!env.verify(obj)||!stable())throw Error("V6_INSTALL_OBJECT_REVIEW");
 state={...state,next:state.next+1};env.write(state);
 return out(state.next===specs.length?"INSTALL_LAYOUT_COMPLETE":"INSTALL_LAYOUT_PROGRESS",state);
}
function v6InstallPhasePlan(S,plan,state,progress){
 const equal=(a,b)=>S.canonical(a)===S.canonical(b),checks=[["base",plan.bp],["native",plan.np],["reading",plan.rp]];
 for(const [k,expected] of checks){const p=progress[k];if(!p)continue;const v={...p,next:expected.next};if(!Number.isSafeInteger(p.next)||p.next<0||p.next>expected.next||!equal(v,expected))throw Error("V6_INSTALL_PROGRESS_PIN");}
 const done=(k,e)=>progress[k]?.next===e.next,phase=state.phase;
 if(phase==="LAYOUT"){if(progress.base||progress.native||progress.reading)throw Error("V6_INSTALL_UNEXPECTED_PROGRESS");return {transition:"BASE",previous:null,next:plan.base};}
 if(phase==="BASE"){
  if(progress.native||progress.reading)throw Error("V6_INSTALL_UNEXPECTED_PROGRESS");
  return done("base",plan.bp)?{transition:"NATIVE",previous:plan.base,next:plan.native}:{run:"BASE",expected:plan.base};
 }
 if(phase==="NATIVE"){
  if(!done("base",plan.bp)||progress.reading)throw Error("V6_INSTALL_UNEXPECTED_PROGRESS");
  return done("native",plan.np)?{transition:"READING",previous:plan.native,next:plan.reading}:{run:"NATIVE",expected:plan.native};
 }
 if(phase==="READING"){
  if(!done("base",plan.bp)||!done("native",plan.np))throw Error("V6_INSTALL_UNEXPECTED_PROGRESS");
  return done("reading",plan.rp)?{transition:"READY",previous:plan.reading,next:plan.ready}:{run:"READING",expected:plan.reading};
 }
 if(phase==="READY")return {ready:true};
 throw Error("V6_INSTALL_PHASE");
}
// A read-only GitHub token is documented pre-install input, not runtime state.
function v6InstallFreshPropertyNames(keys,retry){
 return Array.isArray(keys)&&typeof retry==="string"&&keys.every(k=>k===retry||k==="NOVEL_V6_GITHUB_TOKEN");
}
function novelV6InstallPrivateStep(){
 const props=PropertiesService.getScriptProperties(),S=NovelV5Store,key="NOVEL_V6_INSTALL_STATE",retry="NOVEL_V6_INSTALL_RETRY",writer=ScriptApp.getScriptId(),read=k=>JSON.parse(props.getProperty(k)||"null"),idle=()=>!ScriptApp.getProjectTriggers().length&&!props.getProperty("NOVEL_V6_RUNTIME_HEALTH");
 if(!idle()||novelV5ActiveBudget_)throw Error("V6_INSTALL_NOT_IDLE");
 const lock=LockService.getScriptLock();if(!lock.tryLock(5000))throw Error("V6_INSTALL_BUSY");
 let action=null,result=null;
 const budget=NovelV5Budget.create(()=>Date.now(),()=>props.getProperty(retry),t=>props.setProperty(retry,String(t)),{ms:75000,fetch:100,drive:160,blob:40});
 novelV5ActiveBudget_=budget;
 try{
  const digest=s=>Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,s,Utilities.Charset.UTF_8).map(b=>((b+256)%256).toString(16).padStart(2,"0")).join(""),root=()=>novelV5Call_("drive",()=>Drive.Files.get("root",{fields:"id"})).id,write=x=>{const raw=JSON.stringify(x);props.setProperty(key,raw);if(props.getProperty(key)!==raw)throw Error("V6_INSTALL_STATE_READBACK");},state=read(key);
  if(state?.phase==="READY"){v6InstallValidateState(S,state,writer,root(),digest);return {status:"INSTALL_PRIVATE_READY_DISABLED",overall:"PARTIAL",activated:false};}
  const dummy={lock:f=>f(),get:()=>null,put:()=>{throw Error("V6_INSTALL_READ_ONLY");}},io=novelV6GasPrivateIO_({read:()=>null},dummy,budget),same=(a,b)=>S.canonical(a)===S.canonical(b),
  ownerOnly=id=>{const p=novelV5Call_("drive",()=>Drive.Permissions.list(id,{fields:"nextPageToken,permissions(type,role)",supportsAllDrives:true}));return !p.nextPageToken&&p.permissions?.length===1&&p.permissions[0].type==="user"&&p.permissions[0].role==="owner";};
  function verify(obj){
   const m=io.meta(obj.id,true);
   if(!m||m.id!==obj.id||m.name!==obj.name||m.mime!==obj.mime||!same(m.parents,[obj.parentId])||m.ownedByMe!==true||m.shared!==false||m.trashed!==false||m.driveId||m.appProperties?.novelV6Writer!==writer||m.appProperties?.novelV6Intent!==obj.intent||m.appProperties?.novelV6Derived!=="INSTALL_LAYOUT"||!ownerOnly(obj.id))return false;
   if(obj.body!==null){
    if(String(m.size)!==String(obj.body.length))return false;
    const raw=novelV5Call_("blob",()=>DriveApp.getFileById(obj.id).getBlob()),after=io.meta(obj.id,true);
    if(!after||!same(m,after)||raw.getBytes().length!==obj.body.length||raw.getDataAsString("UTF-8")!==obj.body)return false;
   }
   return true;
  }
  function create(obj){
   const m={id:obj.id,name:obj.name,mimeType:obj.mime,parents:[obj.parentId],appProperties:{novelV6Writer:writer,novelV6Intent:obj.intent,novelV6Derived:"INSTALL_LAYOUT"}};
   const v=novelV5Call_("drive",()=>Drive.Files.create(m,obj.body===null?null:Utilities.newBlob(obj.body,obj.mime),{fields:"id"}));
   if(!v||v.id!==obj.id)throw Error("V6_INSTALL_CREATE_ID");
  }
  const env={writer:()=>writer,root,digest,idle,read:()=>read(key),write,fresh:()=>v6InstallFreshPropertyNames(Object.keys(props.getProperties()),retry),allocate:count=>novelV5Call_("drive",()=>Drive.Files.generateIds({count,space:"drive",type:"files"})).ids,meta:id=>io.meta(id,true),create,verify};
  if(!state||state.phase==="LAYOUT"&&state.next<state.ids.length)return v6InstallLayoutStep(S,env);
  const specs=v6InstallValidateState(S,state,writer,root(),digest),plan=v6InstallPlan(S,state,digest),progress={base:read("NOVEL_V6_BOOTSTRAP_PROGRESS"),native:read("NOVEL_V6_NATIVE_SETUP_PROGRESS"),reading:read("NOVEL_V6_READING_SETUP_PROGRESS")},step=v6InstallPhasePlan(S,plan,state,progress),controlNames={jobs:"NOVEL_V6_RUNTIME_JOBS_BINDING",route:"NOVEL_V6_ROUTE_TABLE_BINDING",scope:"NOVEL_V6_SCOPE_POLICY_BINDING"},
  propsFor=x=>({NOVEL_V6_RUNTIME_CONFIG:JSON.stringify(x.config),NOVEL_RULE_INVENTORY_CONFIG:JSON.stringify(x.inventory),...Object.fromEntries(Object.keys(controlNames).map(k=>[controlNames[k],JSON.stringify(x.controls[k])]))});
  if(step.transition){
   const next=propsFor(step.next),prior=step.previous?propsFor(step.previous):{};
   if(state.phase==="LAYOUT")for(let i=0;i<specs.length;i++)if(!verify(v6InstallObject(S,state,specs,i,digest)))throw Error("V6_INSTALL_LAYOUT_RECHECK");
   for(const [k,v] of Object.entries(next)){const x=props.getProperty(k);if(x!==v&&x!==(prior[k]??null))throw Error("V6_INSTALL_CONFIG_CONFLICT");}
   if(!idle()||!same(read(key),state))throw Error("V6_INSTALL_STATE_CHANGED");
   props.setProperties(next,false);for(const [k,v] of Object.entries(next))if(props.getProperty(k)!==v)throw Error("V6_INSTALL_CONFIG_READBACK");
   write({...state,phase:step.transition});
   result={status:step.transition==="READY"?"INSTALL_PRIVATE_READY_DISABLED":"INSTALL_CONFIGURED_"+step.transition,overall:"PARTIAL",activated:false};
  }else if(step.run){
   const expected=propsFor(step.expected);
   if(Object.entries(expected).some(([k,v])=>props.getProperty(k)!==v))throw Error("V6_INSTALL_CONFIG_CONFLICT");action=step.run;
  }else throw Error("V6_INSTALL_STEP");
 }catch(e){return {status:e?.v5Deferred?"INSTALL_PROVIDER_DEFERRED":"INSTALL_REVIEW_REQUIRED",reason:/^V6_INSTALL_[A-Z_]+$/.test(e?.message||"")?e.message:"PRIVATE_SETUP_REVIEW",overall:"PARTIAL",activated:false,retryAt:Number(e?.retryAt)||null};}
 finally{novelV5ActiveBudget_=null;lock.releaseLock();}
 if(result)return result;
 // The pre-existing setup functions acquire their own script lock.
 if(action==="BASE")return novelV6BootstrapStep();
 if(action==="NATIVE")return novelV6NativeSetupStep();
 if(action==="READING")return novelV6ReadingSetupStep();
 throw Error("V6_INSTALL_STEP");
}
function novelV6InstallPrivate(){
 const start=Date.now();let result=null,steps=0;
 do{
  result=novelV6InstallPrivateStep();steps++;
  if(!["INSTALL_LAYOUT_PROGRESS","INSTALL_LAYOUT_COMPLETE","INSTALL_CONFIGURED_BASE","INSTALL_CONFIGURED_NATIVE","INSTALL_CONFIGURED_READING","BOOTSTRAP_PROGRESS","BOOTSTRAP_PRIVATE_READY","NATIVE_SETUP_PROGRESS","NATIVE_SETUP_PRIVATE_READY","READING_SETUP_PROGRESS","READING_SETUP_PRIVATE_READY"].includes(result.status))break;
 }while(steps<12&&Date.now()-start<90000);
 const out={...result,stepsThisRun:steps,activated:false,overall:"PARTIAL"};
 console.log(JSON.stringify(out));return out;
}
function testV6InstallPrivate(S){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n);},fails=f=>{try{f();return false;}catch(e){return true;}},digest=x=>{let h=2166136261;for(const c of x)h=Math.imul(h^c.charCodeAt(0),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);};
 function fixture(){
  const f={state:null,live:true,fresh:true,root:"root",files:new Map(),writes:0,allocations:0,lost:false,valid:true};
  const e={writer:()=>"writer",root:()=>f.root,digest,idle:()=>f.live,fresh:()=>f.fresh,read:()=>f.state,write:v=>{f.state=JSON.parse(JSON.stringify(v));},allocate:n=>{f.allocations++;return Array.from({length:n},(_,i)=>"obj"+i);},meta:id=>f.files.get(id)||null,create:o=>{f.writes++;f.files.set(o.id,{...o});if(f.lost)throw Error("lost");},verify:o=>f.valid&&S.canonical(f.files.get(o.id))===S.canonical(o)};
  f.step=()=>v6InstallLayoutStep(S,e);f.complete=()=>{while(!f.state||f.state.next<f.state.ids.length)f.step();return v6InstallPlan(S,f.state,digest);};return f;
 }
 let f=fixture(),p=f.complete();ok("16 isolated create-only objects and one allocation",f.files.size===16&&f.writes===16&&f.allocations===1&&f.state.next===16);
 ok("layout rerun no duplicates",f.step().status==="INSTALL_LAYOUT_COMPLETE"&&f.writes===16);
 ok("control bodies exact and remain empty",p.base.controls.jobs.bytes===56&&p.base.controls.route.bytes===36&&p.base.controls.scope.bytes===82);
 ok("plan validates exact bootstrap/native/reading pins",p.bp.next===8&&p.np.next===4&&p.rp.next===3&&v6ReadingSetupReady(p.ready.config,p.ready.inventory,p.rp));
 ok("ready remains disabled, no token or public scope",p.ready.config.enabled===false&&p.ready.config.publicWritesEnabled===false&&p.ready.config.scheduleApproved===false&&p.ready.config.bindings.git.enabled===false&&!p.ready.config.bootstrapApproved&&!p.ready.config.nativeSetupApproved&&!p.ready.config.readingSetupApproved);
 const state=x=>({...f.state,phase:x}),phase=(x,progress)=>v6InstallPhasePlan(S,p,state(x),progress);
 ok("initialize base",phase("LAYOUT",{}).transition==="BASE");
 ok("resume base and advance only after verified pin",phase("BASE",{base:{...p.bp,next:4}}).run==="BASE"&&phase("BASE",{base:p.bp}).transition==="NATIVE");
 ok("native and reading exact pins",phase("NATIVE",{base:p.bp,native:p.np}).transition==="READING"&&phase("READING",{base:p.bp,native:p.np,reading:p.rp}).transition==="READY");
 ok("early or changed progress cannot advance",fails(()=>phase("NATIVE",{base:{...p.bp,next:7}}))&&fails(()=>phase("BASE",{base:{...p.bp,pin:"a".repeat(64)}})));
 f=fixture();f.lost=true;ok("lost create response persists reserved ID",fails(()=>f.step())&&f.state.next===0&&f.writes===1);f.lost=false;ok("recovery uses same file ID without duplicate",f.step().status==="INSTALL_LAYOUT_PROGRESS"&&f.writes===1);
 f=fixture();f.step();f.root="other";ok("changed account root stops",fails(()=>f.step())&&f.writes===1);
 f=fixture();f.fresh=false;ok("existing project refuses creation",fails(()=>f.step())&&f.writes===0);
 const retry="NOVEL_V6_INSTALL_RETRY",token="NOVEL_V6_GITHUB_TOKEN";
 for(const keys of [[],[retry],[token],[token,retry]]){
  f=fixture();f.fresh=v6InstallFreshPropertyNames(keys,retry);
  ok("fresh installer accepts documented preconfigured keys "+keys.join(","),f.step().status==="INSTALL_LAYOUT_PROGRESS"&&f.writes===1&&f.allocations===1);
 }
 for(const key of ["NOVEL_V6_RUNTIME_CONFIG","NOVEL_V6_INSTALL_STATE","NOVEL_V5_HEAD_v6_reading","UNRELATED_STATE"]){
  f=fixture();f.fresh=v6InstallFreshPropertyNames([token,key],retry);
  ok("token never permits adoption of existing state "+key,fails(()=>f.step())&&f.writes===0&&f.allocations===0);
 }
 f=fixture();f.live=false;ok("active trigger/health refuses creation",fails(()=>f.step())&&f.writes===0);
 f=fixture();f.step();f.files.get(f.state.ids[0]).name="changed";ok("changed parent prevents child creation",fails(()=>f.step())&&f.writes===1);
 f=fixture();f.valid=false;ok("failed object readback never advances",fails(()=>f.step())&&f.state.next===0&&f.writes===1);
 f=fixture();f.step();f.state.ids[1]=f.state.ids[0];ok("duplicate reserved ID rejected",fails(()=>f.step())&&f.writes===1);
 return out;
}

/* Final owner deployment: verify the sealed initialized candidate without
 * temporarily restoring bootstrap configuration or enabling any writer. */
function v6SyntheticSetupContext(S,input,baseProgress,install,progress,digest,writer){
 const same=(a,b)=>S.canonical(a)===S.canonical(b),pin=x=>digest(S.canonical(x));
 if(!install){
  const v=validateV6BootstrapConfig(input.config,input.inventory,input.controls,writer);
  if(!baseProgress||baseProgress.schema!==1||baseProgress.next!==8||baseProgress.pin!==pin(input))throw Error("V6_SYNTHETIC_BASE_PIN");
  return v;
 }
 if(install.phase!=="READY"||install.writer!==writer)throw Error("V6_SYNTHETIC_INSTALL_NOT_READY");
 const plan=v6InstallPlan(S,install,digest);
 if(!same(input,plan.ready)||!same(baseProgress,plan.bp)||!same(progress.native,plan.np)||!same(progress.reading,plan.rp))throw Error("V6_SYNTHETIC_READY_PIN");
 return validateV6BootstrapConfig(plan.base.config,plan.base.inventory,plan.base.controls,writer);
}
function v6InstallAcceptancePlan(S,input,state,progress,digest,writer,root){
 const same=(a,b)=>S.canonical(a)===S.canonical(b);
 if(!state||state.phase!=="READY"||state.writer!==writer||state.root!==root)throw Error("V6_ACCEPTANCE_INSTALL_READY");
 const pin=x=>digest(S.canonical(x));
 const v=v6SyntheticSetupContext(S,input,progress.base,state,progress,digest,writer);
 return {writer,root,folderId:v.controlFolder,pin:pin(input),controlIds:v.controlFiles};
}
function v6InstallAcceptanceFixtureStep(S,env,plan){
 const name="NOVEL_V6_SYNTHETIC_PRIVATE_FIXTURE.txt",text=V6_PRIVATE_FIXTURE_TEXT,expected={bytes:text.length,sha256:env.digest(text)},same=(a,b)=>S.canonical(a)===S.canonical(b);
 let state=env.read();
 const current=()=>env.idle()&&env.current()===true;
 if(!current())throw Error("V6_ACCEPTANCE_NOT_IDLE");
 if(!state){
  if(env.binding()||env.evidence())throw Error("V6_ACCEPTANCE_EXISTING_FIXTURE");
  const fileId=env.allocate();
  if(!v6SharedFileId(fileId)||[plan.root,plan.folderId,...plan.controlIds].includes(fileId))throw Error("V6_ACCEPTANCE_ID");
  state={schema:1,writer:plan.writer,pin:plan.pin,folderId:plan.folderId,fileId,phase:"RESERVED"};
  env.write(state);
 }
 if(state.schema!==1||state.writer!==plan.writer||state.pin!==plan.pin||state.folderId!==plan.folderId||!v6SharedFileId(state.fileId)||[plan.root,plan.folderId,...plan.controlIds].includes(state.fileId)||!["RESERVED","BOUND"].includes(state.phase))throw Error("V6_ACCEPTANCE_STATE");
 const b={writerId:plan.writer,folderId:plan.folderId,fileId:state.fileId,ownerApproved:true},stable=()=>current()&&same(env.read(),state);
 const prior=env.binding();if(prior&&!same(prior,b))throw Error("V6_ACCEPTANCE_BINDING_CONFLICT");
 if(!stable()||!env.folder(plan.folderId,plan.root))throw Error("V6_ACCEPTANCE_FOLDER");
 const m=env.meta(state.fileId);
 if(!m){
  if(state.phase!=="RESERVED"||prior||env.evidence()||!stable())throw Error("V6_ACCEPTANCE_FIXTURE_MISSING");
  env.create({id:state.fileId,name,mimeType:"text/plain",parents:[plan.folderId],appProperties:{novelV6Writer:plan.writer,novelV6Derived:"SYNTHETIC_ACCEPTANCE"}},text);
 }
 const observed=env.meta(state.fileId),version=verifyV6SyntheticFixture(observed,b,expected,env.ownerOnly(state.fileId)),body=env.readText(state.fileId);
 if(observed.appProperties?.novelV6Writer!==plan.writer||observed.appProperties?.novelV6Derived!=="SYNTHETIC_ACCEPTANCE"||body!==text||!stable()||env.meta(state.fileId)?.version!==version)throw Error("V6_ACCEPTANCE_FIXTURE_READBACK");
 if(!prior){env.bind(b);if(!same(env.binding(),b))throw Error("V6_ACCEPTANCE_BIND_READBACK");}
 if(state.phase==="RESERVED"){state={...state,phase:"BOUND"};env.write(state);}
 return {status:"INSTALL_FIXTURE_READY",overall:"PARTIAL",activated:false,privateFixtureVerified:true};
}
function novelV6PrepareInstallAcceptance(){
 const p=PropertiesService.getScriptProperties(),S=NovelV5Store,read=k=>JSON.parse(p.getProperty(k)||"null"),writer=ScriptApp.getScriptId(),key="NOVEL_V6_INSTALL_ACCEPTANCE_STATE",bindingKey="NOVEL_V6_SYNTHETIC_FIXTURE_BINDING",evidenceKey="NOVEL_V6_SYNTHETIC_PRIVATE_EVIDENCE",retry="NOVEL_V6_INSTALL_ACCEPTANCE_RETRY";
 const idle=()=>!ScriptApp.getProjectTriggers().length&&!p.getProperty("NOVEL_V6_RUNTIME_HEALTH");
 if(!idle()||novelV5ActiveBudget_)throw Error("V6_ACCEPTANCE_NOT_IDLE");
 const lock=LockService.getScriptLock();if(!lock.tryLock(5000))throw Error("V6_ACCEPTANCE_BUSY");
 const budget=NovelV5Budget.create(()=>Date.now(),()=>p.getProperty(retry),t=>p.setProperty(retry,String(t)),{ms:75000,fetch:30,drive:80,blob:30});novelV5ActiveBudget_=budget;
 try{
  const digest=x=>Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,x,Utilities.Charset.UTF_8).map(b=>((b+256)%256).toString(16).padStart(2,"0")).join("");
  const names=["NOVEL_V6_RUNTIME_CONFIG","NOVEL_RULE_INVENTORY_CONFIG","NOVEL_V6_RUNTIME_JOBS_BINDING","NOVEL_V6_ROUTE_TABLE_BINDING","NOVEL_V6_SCOPE_POLICY_BINDING","NOVEL_V6_INSTALL_STATE","NOVEL_V6_BOOTSTRAP_PROGRESS","NOVEL_V6_NATIVE_SETUP_PROGRESS","NOVEL_V6_READING_SETUP_PROGRESS"],raw=names.map(k=>p.getProperty(k)),x=raw.map(v=>JSON.parse(v||"null")),input={config:x[0],inventory:x[1],controls:{jobs:x[2],route:x[3],scope:x[4]}},root=()=>novelV5Call_("drive",()=>Drive.Files.get("root",{fields:"id"})).id;
  const plan=v6InstallAcceptancePlan(S,input,x[5],{base:x[6],native:x[7],reading:x[8]},digest,writer,root());
  const same=(a,b)=>S.canonical(a)===S.canonical(b),current=()=>idle()&&names.every((k,i)=>p.getProperty(k)===raw[i]),write=(k,v)=>{const t=JSON.stringify(v);p.setProperty(k,t);if(p.getProperty(k)!==t)throw Error("V6_ACCEPTANCE_STATE_READBACK");};
  const verified=nsV6InventoryArtifactView_(input.inventory,false);if(!["transfer","placement","native","evidence","reading"].every(k=>verified.verified?.[k]?.verifiedBinding===true))throw Error("V6_ACCEPTANCE_JOURNAL_SEALS");verified.recheck();
  const meta=id=>{try{return novelV5Call_("drive",()=>Drive.Files.get(id,{fields:"id,name,mimeType,parents,version,size,sha256Checksum,ownedByMe,shared,trashed,driveId,appProperties,capabilities(canDownload)",supportsAllDrives:true}));}catch(e){if(e?.v5Deferred)throw e;if(/\b404\b|File not found/i.test(String(e?.message)))return null;throw e;}};
  const ownerOnly=id=>{const z=novelV5Call_("drive",()=>Drive.Permissions.list(id,{fields:"nextPageToken,permissions(type,role)",supportsAllDrives:true}));return !!(!z.nextPageToken&&z.permissions?.length===1&&z.permissions[0].type==="user"&&z.permissions[0].role==="owner");};
  const env={digest,idle,current,read:()=>read(key),write:v=>write(key,v),binding:()=>read(bindingKey),evidence:()=>read(evidenceKey),bind:v=>write(bindingKey,v),allocate:()=>novelV5Call_("drive",()=>Drive.Files.generateIds({count:1,space:"drive",type:"files"})).ids[0],meta,ownerOnly,folder:(id,parent)=>{const m=meta(id);return !!(m&&m.id===id&&m.mimeType==="application/vnd.google-apps.folder"&&m.ownedByMe===true&&m.shared===false&&m.trashed===false&&!m.driveId&&same(m.parents,[parent])&&ownerOnly(id));},create:(m,t)=>{const r=novelV5Call_("drive",()=>Drive.Files.create(m,Utilities.newBlob(t,"text/plain"),{fields:"id"}));if(r.id!==m.id)throw Error("V6_ACCEPTANCE_CREATE_ID");},readText:id=>novelV5Call_("blob",()=>DriveApp.getFileById(id).getBlob()).getDataAsString("UTF-8")};
  return v6InstallAcceptanceFixtureStep(S,env,plan);
 }catch(e){return {status:e?.v5Deferred?"INSTALL_ACCEPTANCE_DEFERRED":"INSTALL_ACCEPTANCE_REVIEW",reason:/^V6_(ACCEPTANCE|SYNTHETIC)_[A-Z_]+$/.test(e?.message||"")?e.message:"PRIVATE_ACCEPTANCE_REVIEW",overall:"PARTIAL",activated:false,retryAt:Number(e?.retryAt)||null};}
 finally{novelV5ActiveBudget_=null;lock.releaseLock();}
}
function novelV6InstallAcceptance(){
 const ready=novelV6PrepareInstallAcceptance();if(ready.status!=="INSTALL_FIXTURE_READY"){console.log(JSON.stringify(ready));return ready;}
 const first=novelV6SyntheticPrivateAcceptance(),ok=["SYNTHETIC_PRIVATE_FIRST_VERIFIED","SYNTHETIC_PRIVATE_REPEAT_VERIFIED"].includes(first.status)&&first.privateReadbackVerified===true;
 // Independent second pass checks the persisted receipt/object. If provider
 // defers, rerunning this same owner function resumes from durable evidence.
 const second=ok&&!first.sameRecordedObject?novelV6SyntheticPrivateAcceptance():first,repeat=ok&&second.status==="SYNTHETIC_PRIVATE_REPEAT_VERIFIED"&&second.privateReadbackVerified===true&&second.sameRecordedObject===true;
 if(repeat){
  const p=PropertiesService.getScriptProperties(),l=LockService.getScriptLock(),key="NOVEL_V6_SYNTHETIC_REPEAT_49";
  if(!l.tryLock(5000))throw Error("V6_ACCEPTANCE_BUSY");
  try{
   const raw=p.getProperty("NOVEL_V6_RUNTIME_CONFIG"),e=p.getProperty("NOVEL_V6_SYNTHETIC_PRIVATE_EVIDENCE"),cfg=JSON.parse(raw||"null"),dg=s=>Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,s,Utilities.Charset.UTF_8).map(n=>((n+256)%256).toString(16).padStart(2,"0")).join("");
   if(!e||cfg?.enabled!==false||cfg.publicWritesEnabled!==false||ScriptApp.getProjectTriggers().length||p.getProperty("NOVEL_V6_RUNTIME_HEALTH"))throw Error("V6_ACCEPTANCE_CHANGED");
   const next=JSON.stringify({schema:1,evidenceDigest:dg(e),configDigest:dg(NovelV5Store.canonical(cfg))}),old=p.getProperty(key);
   if(old&&old!==next)throw Error("V6_ACCEPTANCE_REPEAT_CHANGED");
   if(!old)p.setProperty(key,next);
   if(p.getProperty(key)!==next||p.getProperty("NOVEL_V6_SYNTHETIC_PRIVATE_EVIDENCE")!==e||p.getProperty("NOVEL_V6_RUNTIME_CONFIG")!==raw)throw Error("V6_ACCEPTANCE_REPEAT_READBACK");
  }finally{l.releaseLock();}
 }
 const out={status:repeat?"INSTALL_PRIVATE_REPEAT_VERIFIED":ok?"INSTALL_PRIVATE_FIRST_VERIFIED_REPEAT_PENDING":first.status,overall:"PARTIAL",activated:false,privateReadbackVerified:ok,sameRecordedObject:repeat,repeatStatus:second.status,remainingCloudChecks:["GIT_TO_DRIVE","EXTERNAL_SOURCE_DISCOVERY","SOURCE_VERSION_CHANGE","NEW_PROJECT_ROUTING","NATIVE_ATTACHMENTS","BOTH_SIDE_CONFLICT","READING_INDEX","FULL_LIBRARY"]};
 console.log(JSON.stringify(out));return out;
}
function testV6InstallAcceptance(S){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n);},fails=f=>{try{f();return false;}catch(e){return true;}},dg=x=>{let h=2166136261;for(const c of x)h=Math.imul(h^c.charCodeAt(0),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);};
 const writer="writer",root="root",specs=v6InstallSpecs(writer,dg),state={schema:1,writer,root,phase:"READY",next:specs.length,ids:specs.map((x,i)=>"object"+i),pin:dg(S.canonical(specs))},p=v6InstallPlan(S,state,dg),progress={base:p.bp,native:p.np,reading:p.rp},plan=v6InstallAcceptancePlan(S,p.ready,state,progress,dg,writer,root);
 ok("ready config validated against exact three sealed phase pins",plan.writer===writer&&plan.controlIds.length===3);
 ok("wrong root rejected",fails(()=>v6InstallAcceptancePlan(S,p.ready,state,progress,dg,writer,"other")));
 ok("runtime approval cannot use fixture path",fails(()=>v6InstallAcceptancePlan(S,{...p.ready,config:{...p.ready.config,enabled:true}},state,progress,dg,writer,root)));
 ok("missing native or reading setup rejected",fails(()=>v6InstallAcceptancePlan(S,p.ready,state,{...progress,reading:null},dg,writer,root)));
 function fixture(){
  let f={state:null,b:null,body:null,m:null,live:true,writes:0,lost:false,owner:true,alloc:0};
  const env={digest:dg,idle:()=>f.live,current:()=>f.live,read:()=>f.state,write:v=>{f.state=JSON.parse(JSON.stringify(v));},binding:()=>f.b,evidence:()=>null,bind:v=>{f.b=v;},allocate:()=>{f.alloc++;return "fixture";},meta:()=>f.m,ownerOnly:()=>f.owner,folder:()=>true,create:(m,t)=>{f.writes++;f.body=t;f.m={...m,version:"1",size:String(t.length),sha256Checksum:dg(t),ownedByMe:true,shared:false,trashed:false,capabilities:{canDownload:true}};if(f.lost)throw Error("lost response");},readText:()=>f.body};
  f.step=()=>v6InstallAcceptanceFixtureStep(S,env,plan);return f;
 }
 let f=fixture();ok("fixed private fixture created and bound",f.step().status==="INSTALL_FIXTURE_READY"&&f.writes===1&&f.b.fileId==="fixture");
 ok("repeat verifies same fixture no duplicates",f.step().status==="INSTALL_FIXTURE_READY"&&f.writes===1&&f.alloc===1);
 f=fixture();f.lost=true;ok("lost creation response reserves durable ID",fails(()=>f.step())&&f.state.phase==="RESERVED"&&f.writes===1);f.lost=false;ok("lost response recovers without recreation",f.step().status==="INSTALL_FIXTURE_READY"&&f.writes===1);
 f.body="human edit";ok("changed fixture bytes held",fails(()=>f.step())&&f.writes===1);
 f=fixture();f.step();f.m=null;ok("deleted fixture not silently recreated",fails(()=>f.step())&&f.writes===1);
 f=fixture();f.step();f.owner=false;ok("shared fixture denied",fails(()=>f.step())&&f.writes===1);
 f=fixture();f.live=false;ok("no fixture writes while active",fails(()=>f.step())&&f.writes===0);
 f=fixture();f.b={fileId:"foreign"};ok("foreign fixture binding rejected",fails(()=>f.step())&&f.writes===0);
 return out;
}

/* Owner-run fresh target only. Fixed snapshot is a private history source,
 * never the mirror. Keep V3 and all original IDs unchanged. No triggers. */
function v6FreshLegacyInput(input,b){
 const id=v6SharedFileId,hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),sha=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x);
 if(!input||input.ownerApproved!==true||input.mode!=="FRESH_MIRROR_REBUILD"||!id(input.fileId)||!id(input.folderId)||!hex(input.digest)||!sha(input.sourceCommit)||!Number.isSafeInteger(input.total)||input.total<1||input.total>50000||!Number.isSafeInteger(input.bytes)||input.bytes<2||input.bytes>8*1024*1024||!b||b.isolated!==true||new Set([input.fileId,input.folderId,b.rootId,b.mirrorId,b.journalFolderId]).size!==5)throw Error("V6_FRESH_LEGACY_INPUT");
 return {mode:input.mode,ownerApproved:true,writerId:b.writerId,rootId:b.rootId,mirrorId:b.mirrorId,journalFolderId:b.journalFolderId,fileId:input.fileId,folderId:input.folderId,digest:input.digest,bytes:input.bytes,sourceCommit:input.sourceCommit,total:input.total};
}
function v6BindFreshLegacyStep(S,env,b,input){
 const binding=v6FreshLegacyInput(input,b),same=(a,z)=>S.canonical(a)===S.canonical(z);
 if(!env.current()||!env.emptyTarget())throw Error("V6_FRESH_LEGACY_TARGET");
 const prior=env.binding();
 if(prior&&!same(prior,binding))throw Error("V6_FRESH_LEGACY_BINDING_CONFLICT");
 const snap=env.snapshot(binding),ix=JSON.parse(snap.text);
 if(snap.digest!==binding.digest||ix.schema!==1||ix.repository!=="Secileya/Novel"||ix.source_commit!==binding.sourceCommit||!Array.isArray(ix.entries)||ix.entries.length!==binding.total)throw Error("V6_FRESH_LEGACY_SNAPSHOT_PIN");
 if(!env.current()||!env.emptyTarget()||!same(env.binding(),prior))throw Error("V6_FRESH_LEGACY_CHANGED");
 if(env.authorize(binding)!==true)throw Error("V6_FRESH_LEGACY_AUTH");
 if(!env.current()||!env.emptyTarget()||!same(env.binding(),prior))throw Error("V6_FRESH_LEGACY_CHANGED");
 if(!prior)env.bind(binding);
 if(!same(env.binding(),binding))throw Error("V6_FRESH_LEGACY_BIND_READBACK");
 return {status:"FRESH_LEGACY_BOUND_DISABLED",overall:"PARTIAL",activated:false,historyOnly:true,activeLocationHints:0,total:binding.total};
}
function novelV6BindFreshLegacySnapshot(requireDiscoveredPin=false){
 const p=PropertiesService.getScriptProperties(),S=NovelV5Store,writer=ScriptApp.getScriptId(),retry="NOVEL_V6_FRESH_LEGACY_RETRY",inputKey="NOVEL_V6_FRESH_LEGACY_INPUT",bindingKey="NOVEL_V6_LEGACY_INDEX_BINDING";
 if(novelV5ActiveBudget_)throw Error("V6_FRESH_LEGACY_BUSY");
 const budget=NovelV5Budget.create(()=>Date.now(),()=>p.getProperty(retry),t=>p.setProperty(retry,String(t)),{ms:75000,fetch:45,drive:100,blob:20});novelV5ActiveBudget_=budget;
 try{
  const names=["NOVEL_V6_RUNTIME_CONFIG","NOVEL_RULE_INVENTORY_CONFIG","NOVEL_V6_RUNTIME_JOBS_BINDING","NOVEL_V6_ROUTE_TABLE_BINDING","NOVEL_V6_SCOPE_POLICY_BINDING","NOVEL_V6_INSTALL_STATE","NOVEL_V6_BOOTSTRAP_PROGRESS","NOVEL_V6_NATIVE_SETUP_PROGRESS","NOVEL_V6_READING_SETUP_PROGRESS",inputKey],raw=names.map(k=>p.getProperty(k)),x=raw.map(v=>JSON.parse(v||"null")),setup={config:x[0],inventory:x[1],controls:{jobs:x[2],route:x[3],scope:x[4]}},root=()=>novelV5Call_("drive",()=>Drive.Files.get("root",{fields:"id"})).id,digestBytes=bytes=>Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,bytes).map(n=>((n+256)%256).toString(16).padStart(2,"0")).join(""),digest=s=>digestBytes(Utilities.newBlob(s,"text/plain").getBytes()),b=setup.config?.bindings?.placement;
  const current=()=>!ScriptApp.getProjectTriggers().length&&!p.getProperty("NOVEL_V6_RUNTIME_HEALTH")&&names.every((k,i)=>p.getProperty(k)===raw[i])&&root()===b.rootId;
  v6InstallAcceptancePlan(S,setup,x[5],{base:x[6],native:x[7],reading:x[8]},digest,writer,root());
  const journal=buildV6PlacementJournal(S,novelV5PrivateIO_(b.journalFolderId,writer),b);
  return journal.lock(()=>{
   if(!current())throw Error("V6_FRESH_LEGACY_CHANGED");
   const meta=id=>novelV5Call_("drive",()=>Drive.Files.get(id,{fields:"id,name,mimeType,parents,version,size,sha256Checksum,ownedByMe,shared,trashed,driveId,appProperties",supportsAllDrives:true})),ownerOnly=id=>{const r=novelV5Call_("drive",()=>Drive.Permissions.list(id,{fields:"nextPageToken,permissions(type,role)",supportsAllDrives:true}));return !!(!r.nextPageToken&&r.permissions?.length===1&&r.permissions[0].type==="user"&&r.permissions[0].role==="owner");};
   if(requireDiscoveredPin===true){
    const discovered=v6DiscoverFreshInput(S,{current,meta,ownerOnly,children:(id,name)=>novelV5Call_("drive",()=>Drive.Files.list({q:"'"+id+"' in parents and trashed = false"+(name===null?"":" and name = '"+name.replace(/\\/g,"\\\\").replace(/'/g,"\\'")+"'"),pageSize:2,fields:"nextPageToken,incompleteSearch,files(id,name)",spaces:"drive"}))},b,V6_FRESH_DISCOVERY_PIN,true);
    if(S.canonical(discovered)!==S.canonical(x[9]))throw Error("V6_FRESH_LEGACY_DISCOVERY_CHANGED");
   }
   const emptyTarget=()=>{let parent=b.rootId;for(const a of b.anchor){const m=meta(a.id);if(m.id!==a.id||m.name!==a.name||m.mimeType!=="application/vnd.google-apps.folder"||m.ownedByMe!==true||m.shared!==false||m.trashed!==false||m.driveId||m.parents?.length!==1||m.parents[0]!==parent||m.appProperties?.novelV6Writer!==writer||m.appProperties?.novelV6Derived!=="INSTALL_LAYOUT"||!ownerOnly(a.id))return false;parent=a.id;}const r=novelV5Call_("drive",()=>Drive.Files.list({q:"'"+b.mirrorId+"' in parents",pageSize:1,fields:"nextPageToken,incompleteSearch,files(id)",spaces:"drive"}));return !r.nextPageToken&&r.incompleteSearch!==true&&Array.isArray(r.files)&&r.files.length===0;};
   return v6BindFreshLegacyStep(S,{current,emptyTarget,binding:()=>JSON.parse(p.getProperty(bindingKey)||"null"),snapshot:binding=>readV6LegacySnapshot({held:journal.isHeld,writerId:()=>writer,meta,ownerOnly,read:id=>{const raw=novelV5Call_("blob",()=>DriveApp.getFileById(id).getBlob()),bytes=raw.getBytes();return {text:raw.getDataAsString("UTF-8"),bytes:bytes.length,digest:digestBytes(bytes)};},digestText:digest},binding),authorize:x=>journal.authorizeFreshLegacy(x),bind:x=>p.setProperty(bindingKey,JSON.stringify(x))},b,x[9]);
  });
 }catch(e){return {status:e?.v5Deferred?"FRESH_LEGACY_DEFERRED":"FRESH_LEGACY_REVIEW",reason:/^V6_FRESH_LEGACY_[A-Z_]+$/.test(e?.message||"")?e.message:"PRIVATE_MIGRATION_REVIEW",overall:"PARTIAL",activated:false};}
 finally{novelV5ActiveBudget_=null;}
}
function testV6FreshLegacyBinding(S){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n);},fails=f=>{try{f();return false;}catch(e){return true;}},b={writerId:"writer",rootId:"root",mirrorId:"mirror",journalFolderId:"journal",isolated:true},input={ownerApproved:true,mode:"FRESH_MIRROR_REBUILD",fileId:"file",folderId:"folder",digest:"a".repeat(64),sourceCommit:"b".repeat(40),total:1,bytes:150},snap={digest:input.digest,text:JSON.stringify({schema:1,repository:"Secileya/Novel",source_commit:input.sourceCommit,entries:[{}]})};
 function fixture(){const f={live:true,empty:true,bound:null,auth:null,snap,binds:0};const e={current:()=>f.live,emptyTarget:()=>f.empty,binding:()=>f.bound,snapshot:()=>f.snap,authorize:x=>{f.auth=x;return true;},bind:x=>{f.binds++;f.bound=x;}};f.step=(i=input)=>v6BindFreshLegacyStep(S,e,b,i);return f;}
 let f=fixture();ok("exact private snapshot binding only",f.step().status==="FRESH_LEGACY_BOUND_DISABLED"&&f.bound.mirrorId===b.mirrorId&&f.binds===1);
 ok("same binding reruns without rewriting property",f.step().status==="FRESH_LEGACY_BOUND_DISABLED"&&f.binds===1);
 f=fixture();f.empty=false;ok("nonempty target rejected",fails(()=>f.step())&&!f.auth);
 f=fixture();f.live=false;ok("changed setup rejected",fails(()=>f.step())&&!f.auth);
 f=fixture();ok("no approval or cross-target snapshot",fails(()=>f.step({...input,ownerApproved:false}))&&fails(()=>f.step({...input,folderId:"mirror"})));
 f=fixture();f.snap={...snap,digest:"c".repeat(64)};ok("snapshot digest mismatch rejected",fails(()=>f.step())&&!f.auth);
 f=fixture();f.step();ok("binding cannot be replaced",fails(()=>f.step({...input,fileId:"new"}))&&f.binds===1);
 return out;
}

/* Owner-run fixed history discovery: exact direct-child chain, no global
 * name guessing, no public IDs, no automatic scope or token grants. */
const V6_FRESH_DISCOVERY_PIN=Object.freeze({
 chain:["GitHub_MAIN_Novel_Gemini全文閱讀資料庫","04_自動同步維護與AI操作指南","V6_固定舊索引保全_專用私人區"],
 name:"NOVEL_V6_LEGACY_SNAPSHOT_b2d706e_42b59578db8b648d.json",digest:"42b59578db8b648dd06cb2e3db8e92f507f2961f58c909b23867e1c92ef0b5fa",bytes:1903132,sourceCommit:"b2d706e9d40eab6794f994cfedf9a0b4be7b7a85",total:5381
});
function v6MatchesFreshDiscoveryPin(input,pin){return !!(input&&input.mode==="FRESH_MIRROR_REBUILD"&&input.ownerApproved===true&&input.digest===pin.digest&&input.bytes===pin.bytes&&input.sourceCommit===pin.sourceCommit&&input.total===pin.total);}
function v6DiscoverFreshInput(S,io,b,pin,approved){
 const id=v6SharedFileId,F="application/vnd.google-apps.folder",same=(a,z)=>S.canonical(a)===S.canonical(z),stable=(m,k,parent,name,mime)=>m&&m.id===k&&m.name===name&&m.mimeType===mime&&same(m.parents,[parent])&&m.ownedByMe===true&&m.shared===false&&m.trashed===false&&!m.driveId&&typeof m.version==="string"&&/^[0-9]{1,40}$/.test(m.version)&&io.ownerOnly(k)===true;
 if(approved!==true||!io.current()||!b||b.isolated!==true||!id(b.rootId)||!Array.isArray(pin?.chain)||pin.chain.length!==3)throw Error("V6_DISCOVERY_APPROVAL");
 const blocked=new Set([b.rootId,b.mirrorId,b.journalFolderId,...(b.anchor||[]).map(x=>x.id)]),witness=[];
 let parent=b.rootId;
 function unique(parent,name,all){
  const page=io.children(parent,all?null:name);
  if(!page||page.incompleteSearch===true||page.nextPageToken||!Array.isArray(page.files)||page.files.length!==1||page.files[0].name!==name||!id(page.files[0].id)||blocked.has(page.files[0].id))throw Error("V6_DISCOVERY_AMBIGUOUS");
  return page.files[0].id;
 }
 for(const name of pin.chain){const k=unique(parent,name,false),m=io.meta(k);if(!stable(m,k,parent,name,F))throw Error("V6_DISCOVERY_PRIVATE_CHAIN");witness.push({m,k,parent,name,mime:F});blocked.add(k);parent=k;}
 const folderId=parent,fileId=unique(parent,pin.name,true),m=io.meta(fileId);
 if(!stable(m,fileId,parent,pin.name,"application/json")||m.sha256Checksum!==pin.digest||String(m.size)!==String(pin.bytes))throw Error("V6_DISCOVERY_SNAPSHOT");
 witness.push({m,k:fileId,parent,name:pin.name,mime:"application/json"});
 // Re-read each exact edge and provider version, including final singleton.
 for(let n=0;n<witness.length;n++){const w=witness[n],p=io.children(w.parent,n===witness.length-1?null:w.name);if(!p||p.incompleteSearch===true||p.nextPageToken||p.files?.length!==1||p.files[0].id!==w.k||p.files[0].name!==w.name||!same(w.m,io.meta(w.k))||!io.ownerOnly(w.k))throw Error("V6_DISCOVERY_CHANGED");}
 if(!io.current())throw Error("V6_DISCOVERY_CHANGED");
 const input={mode:"FRESH_MIRROR_REBUILD",ownerApproved:true,fileId,folderId,digest:pin.digest,bytes:pin.bytes,sourceCommit:pin.sourceCommit,total:pin.total};
 v6FreshLegacyInput(input,b);return input;
}
function v6InstallDiscoveredInput(S,io,b,pin,approved){
 const same=(a,z)=>S.canonical(a)===S.canonical(z),prior=io.input(),input=v6DiscoverFreshInput(S,io,b,pin,approved);
 if(prior&&!same(prior,input))throw Error("V6_DISCOVERY_INPUT_CONFLICT");
 if(!io.current()||!same(io.input(),prior))throw Error("V6_DISCOVERY_CHANGED");
 if(!prior)io.save(input);
 if(!same(io.input(),input))throw Error("V6_DISCOVERY_READBACK");
 return {status:"FRESH_LEGACY_INPUT_READY",overall:"PARTIAL",activated:false,total:input.total};
}
function novelV6DiscoverFreshLegacyInput(){
 const p=PropertiesService.getScriptProperties(),S=NovelV5Store,writer=ScriptApp.getScriptId(),key="NOVEL_V6_FRESH_LEGACY_INPUT",retry="NOVEL_V6_DISCOVERY_RETRY",idle=()=>!ScriptApp.getProjectTriggers().length&&!p.getProperty("NOVEL_V6_RUNTIME_HEALTH");
 if(!idle()||novelV5ActiveBudget_)throw Error("V6_DISCOVERY_NOT_IDLE");
 const lock=LockService.getScriptLock();if(!lock.tryLock(5000))throw Error("V6_DISCOVERY_BUSY");
 const budget=NovelV5Budget.create(()=>Date.now(),()=>p.getProperty(retry),t=>p.setProperty(retry,String(t)),{ms:75000,fetch:20,drive:100,blob:10});novelV5ActiveBudget_=budget;
 try{
  const names=["NOVEL_V6_RUNTIME_CONFIG","NOVEL_RULE_INVENTORY_CONFIG","NOVEL_V6_RUNTIME_JOBS_BINDING","NOVEL_V6_ROUTE_TABLE_BINDING","NOVEL_V6_SCOPE_POLICY_BINDING","NOVEL_V6_INSTALL_STATE","NOVEL_V6_BOOTSTRAP_PROGRESS","NOVEL_V6_NATIVE_SETUP_PROGRESS","NOVEL_V6_READING_SETUP_PROGRESS"],raw=names.map(k=>p.getProperty(k)),x=raw.map(v=>JSON.parse(v||"null")),setup={config:x[0],inventory:x[1],controls:{jobs:x[2],route:x[3],scope:x[4]}},root=()=>novelV5Call_("drive",()=>Drive.Files.get("root",{fields:"id"})).id,digest=s=>Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,s,Utilities.Charset.UTF_8).map(n=>((n+256)%256).toString(16).padStart(2,"0")).join(""),b=setup.config?.bindings?.placement;
  v6InstallAcceptancePlan(S,setup,x[5],{base:x[6],native:x[7],reading:x[8]},digest,writer,root());
  const current=()=>idle()&&names.every((k,i)=>p.getProperty(k)===raw[i])&&root()===b.rootId;
  const io={current,input:()=>JSON.parse(p.getProperty(key)||"null"),save:v=>p.setProperty(key,JSON.stringify(v)),meta:id=>novelV5Call_("drive",()=>Drive.Files.get(id,{fields:"id,name,mimeType,parents,version,size,sha256Checksum,ownedByMe,shared,trashed,driveId",supportsAllDrives:true})),ownerOnly:id=>{const r=novelV5Call_("drive",()=>Drive.Permissions.list(id,{fields:"nextPageToken,permissions(type,role)",supportsAllDrives:true}));return !r.nextPageToken&&r.permissions?.length===1&&r.permissions[0].type==="user"&&r.permissions[0].role==="owner";},children:(id,name)=>novelV5Call_("drive",()=>Drive.Files.list({q:"'"+id+"' in parents and trashed = false"+(name===null?"":" and name = '"+name.replace(/\\/g,"\\\\").replace(/'/g,"\\'")+"'"),pageSize:2,fields:"nextPageToken,incompleteSearch,files(id,name)",spaces:"drive"}))};
  // Calling this owner-only setup entry is the deliberate private migration
  // choice; the pin and exact owner-private chain still constrain it.
  return v6InstallDiscoveredInput(S,io,b,V6_FRESH_DISCOVERY_PIN,true);
 }catch(e){return {status:e?.v5Deferred?"FRESH_DISCOVERY_DEFERRED":"FRESH_DISCOVERY_REVIEW",reason:/^V6_DISCOVERY_[A-Z_]+$/.test(e?.message||"")?e.message:"PRIVATE_DISCOVERY_REVIEW",overall:"PARTIAL",activated:false};}
 finally{novelV5ActiveBudget_=null;lock.releaseLock();}
}
function novelV6ImportInstalledFreshHistory(){
 const p=PropertiesService.getScriptProperties(),S=NovelV5Store,writer=ScriptApp.getScriptId(),retry="NOVEL_V6_INSTALL_HISTORY_RETRY";
 if(novelV5ActiveBudget_||ScriptApp.getProjectTriggers().length||p.getProperty("NOVEL_V6_RUNTIME_HEALTH"))throw Error("V6_DISCOVERY_NOT_IDLE");
 const budget=NovelV5Budget.create(()=>Date.now(),()=>p.getProperty(retry),t=>p.setProperty(retry,String(t)),{ms:75000,fetch:20,drive:100,blob:20});novelV5ActiveBudget_=budget;
 try{
  const names=["NOVEL_V6_RUNTIME_CONFIG","NOVEL_RULE_INVENTORY_CONFIG","NOVEL_V6_RUNTIME_JOBS_BINDING","NOVEL_V6_ROUTE_TABLE_BINDING","NOVEL_V6_SCOPE_POLICY_BINDING","NOVEL_V6_INSTALL_STATE","NOVEL_V6_BOOTSTRAP_PROGRESS","NOVEL_V6_NATIVE_SETUP_PROGRESS","NOVEL_V6_READING_SETUP_PROGRESS","NOVEL_V6_FRESH_LEGACY_INPUT","NOVEL_V6_LEGACY_INDEX_BINDING"],raw=names.map(k=>p.getProperty(k)),x=raw.map(v=>JSON.parse(v||"null")),setup={config:x[0],inventory:x[1],controls:{jobs:x[2],route:x[3],scope:x[4]}},root=()=>novelV5Call_("drive",()=>Drive.Files.get("root",{fields:"id"})).id,digest=s=>Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,s,Utilities.Charset.UTF_8).map(n=>((n+256)%256).toString(16).padStart(2,"0")).join(""),b=setup.config?.bindings?.placement;
  v6InstallAcceptancePlan(S,setup,x[5],{base:x[6],native:x[7],reading:x[8]},digest,writer,root());
  const same=(a,z)=>S.canonical(a)===S.canonical(z);
  if(!v6MatchesFreshDiscoveryPin(x[9],V6_FRESH_DISCOVERY_PIN)||!same(v6FreshLegacyInput(x[9],b),x[10]))throw Error("V6_DISCOVERY_BINDING");
  const current=()=>!ScriptApp.getProjectTriggers().length&&!p.getProperty("NOVEL_V6_RUNTIME_HEALTH")&&names.every((k,i)=>p.getProperty(k)===raw[i]);
  // Hold the same journal lock used by ordinary import. The wrapper checks
  // idle and the exact installer pins inside the lock before any transaction.
  const journal=buildV6PlacementJournal(S,novelV5PrivateIO_(b.journalFolderId,writer),b),guard={...journal,lock:fn=>journal.lock(()=>{if(!current())throw Error("V6_DISCOVERY_CHANGED");return fn();}),importLegacyBatch:(...args)=>{if(!current())throw Error("V6_DISCOVERY_CHANGED");return journal.importLegacyBatch(...args);}};
  const r=novelV6ImportLegacyBatch_(guard,128);
  if(!current()||!r.complete||r.activeLocationHints!==0)throw Error("V6_DISCOVERY_HISTORY");
  return {status:"INSTALL_FRESH_HISTORY_READY_DISABLED",overall:"PARTIAL",activated:false,total:r.total,historyRecords:r.imported,activeLocationHints:0};
 }catch(e){return {status:e?.v5Deferred?"FRESH_HISTORY_DEFERRED":"FRESH_HISTORY_REVIEW",reason:/^V6_DISCOVERY_[A-Z_]+$/.test(e?.message||"")?e.message:"PRIVATE_HISTORY_REVIEW",overall:"PARTIAL",activated:false};}
 finally{novelV5ActiveBudget_=null;}
}
// Single resumable owner entry; one bounded phase per call; no triggers.
function v6FreshInstallDispatch(env){
 const p=env.phase();
 if(p==="LAYOUT")return env.install();
 if(p==="DISCOVER")return env.discover();
 if(p==="BIND")return env.bind();
 if(p==="IMPORT")return env.importHistory();
 throw Error("V6_DISCOVERY_PHASE");
}
function novelV6InstallFreshMigration(){
 const p=PropertiesService.getScriptProperties(),r=v6FreshInstallDispatch({phase:()=>JSON.parse(p.getProperty("NOVEL_V6_INSTALL_STATE")||"null")?.phase!=="READY"?"LAYOUT":!p.getProperty("NOVEL_V6_FRESH_LEGACY_INPUT")?"DISCOVER":!p.getProperty("NOVEL_V6_LEGACY_INDEX_BINDING")?"BIND":"IMPORT",install:novelV6InstallPrivate,discover:novelV6DiscoverFreshLegacyInput,bind:()=>novelV6BindFreshLegacySnapshot(true),importHistory:novelV6ImportInstalledFreshHistory});
 console.log(JSON.stringify(r));return r;
}
/* Capacity witness for a pinned full Git tree, not permission to copy. */
function v6FreshCapacityPlan(tree,head,quota){
 const hex=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x),num=x=>typeof x==="string"&&/^[0-9]+$/.test(x)&&Number.isSafeInteger(Number(x))?Number(x):null;
 if(!hex(head)||!tree||!hex(tree.sha)||tree.truncated!==false||!Array.isArray(tree.tree)||tree.tree.length>100000)throw Error("V6_CAPACITY_TREE");
 let bytes=0,count=0,oversize=0,max=0;const seen=new Set();
 for(const e of tree.tree){if(!e||typeof e.path!=="string"||!e.path||seen.has(e.path))throw Error("V6_CAPACITY_PATH");seen.add(e.path);if(e.type!=="blob"||!e.path.startsWith("小說/"))continue;if(!hex(e.sha)||!Number.isSafeInteger(e.size)||e.size<0||!Number.isSafeInteger(bytes+e.size))throw Error("V6_CAPACITY_BLOB");bytes+=e.size;count++;max=Math.max(max,e.size);if(e.size>20*1024*1024)oversize++;}
 const limit=num(quota?.limit),usage=num(quota?.usage),free=limit!==null&&usage!==null&&limit>=usage?limit-usage:null,reserve=Math.max(100*1024*1024,Math.ceil(bytes*0.25)),target=bytes+reserve;
 return {status:free===null?"CAPACITY_UNKNOWN":free<target?"CAPACITY_REVIEW":"CAPACITY_BASELINE_SUFFICIENT",head,tree:tree.sha,paths:count,rawBytes:bytes,largestBytes:max,oversize,reserveBytes:reserve,plannedBytes:target,freeBytes:free,fullLibraryVerified:false,activated:false,excludesFutureGrowthAndOtherPreservation:true};
}
function novelV6FreshCapacityPreview(){
 const p=PropertiesService.getScriptProperties(),retry="NOVEL_V6_CAPACITY_RETRY";if(novelV5ActiveBudget_)throw Error("V6_CAPACITY_BUSY");
 const budget=NovelV5Budget.create(()=>Date.now(),()=>p.getProperty(retry),t=>p.setProperty(retry,String(t)),{ms:75000,fetch:15,drive:15,blob:5});novelV5ActiveBudget_=budget;
 try{const head=nsGh_("/git/ref/heads/main").object.sha,c=nsGh_("/git/commits/"+head),tree=nsGh_("/git/trees/"+c.tree.sha+"?recursive=1"),quota=novelV5Call_("drive",()=>Drive.About.get({fields:"storageQuota"})).storageQuota;if(tree.sha!==c.tree.sha||nsGh_("/git/ref/heads/main").object.sha!==head)throw Error("V6_CAPACITY_HEAD_CHANGED");return v6FreshCapacityPlan(tree,head,quota);}
 catch(e){return {status:e?.v5Deferred?"CAPACITY_DEFERRED":"CAPACITY_REVIEW",activated:false};}
 finally{novelV5ActiveBudget_=null;}
}
function testV6FreshDiscovery(S){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n);},fails=f=>{try{f();return false;}catch(e){return true;}},p=V6_FRESH_DISCOVERY_PIN,b={writerId:"writer",rootId:"root",mirrorId:"mirror",journalFolderId:"journal",anchor:[{id:"parent",name:"p"},{id:"mirror",name:"小說"}],isolated:true},F="application/vnd.google-apps.folder";
 function fixture(){const f={live:true,approved:true,input:null,saves:0,rows:[],changed:false};let parent="root";[...p.chain,p.name].forEach((name,i)=>{const id="a"+i;f.rows.push({id,name,parents:[parent],mimeType:i===3?"application/json":F,version:"1",ownedByMe:true,shared:false,trashed:false,...(i===3?{size:String(p.bytes),sha256Checksum:p.digest}:{})});parent=id;});const io={current:()=>f.live,input:()=>f.input,save:v=>{f.saves++;f.input=v;},meta:k=>({...f.rows.find(x=>x.id===k)}),ownerOnly:k=>f.approved,children:(id,name)=>({files:f.rows.filter(x=>x.parents[0]===id&&(name===null||x.name===name)).map(x=>({id:x.id,name:x.name}))})};f.io=io;f.run=()=>v6InstallDiscoveredInput(S,io,b,p,true);return f;}
 let f=fixture();ok("exact chain installed only privately",f.run().status==="FRESH_LEGACY_INPUT_READY"&&f.input.fileId==="a3"&&f.saves===1);
 ok("rerun no duplicate write",f.run().status==="FRESH_LEGACY_INPUT_READY"&&f.saves===1);
 ok("owner installer refuses a different fixed snapshot pin",v6MatchesFreshDiscoveryPin(f.input,p)&&!v6MatchesFreshDiscoveryPin({...f.input,digest:"f".repeat(64)},p)&&!v6MatchesFreshDiscoveryPin({...f.input,total:1},p));
 f=fixture();f.rows.push({...f.rows[0],id:"duplicate"});ok("duplicate named folder rejected",fails(f.run)&&f.saves===0);
 f=fixture();f.rows.push({...f.rows[3],id:"extra",name:"other"});ok("snapshot folder must be singleton",fails(f.run)&&!f.input);
 f=fixture();f.rows[1].shared=true;ok("shared ancestor rejected",fails(f.run)&&!f.input);
 f=fixture();f.approved=false;ok("owner permission required",fails(f.run)&&!f.input);
 f=fixture();f.rows[3].sha256Checksum="f".repeat(64);ok("wrong digest rejected",fails(f.run)&&!f.input);
 f=fixture();const children=f.io.children;f.io.children=(id,n)=>({...children(id,n),nextPageToken:"more"});ok("partial results rejected",fails(f.run));
 f=fixture();const meta=f.io.meta;let hits=0;f.io.meta=k=>({...meta(k),version:String(++hits)});ok("changed witness blocked",fails(f.run)&&!f.input);
 f=fixture();f.run();f.input={...f.input,fileId:"foreign"};ok("existing binding input cannot be replaced",fails(f.run)&&f.saves===1);
 f=fixture();ok("no explicit owner choice rejected",fails(()=>v6InstallDiscoveredInput(S,f.io,b,p,false))&&!f.input);
 const e={phase:()=> "LAYOUT",install:()=>1,discover:()=>2,bind:()=>3,importHistory:()=>4};ok("bounded dispatch covers all phases",["LAYOUT","DISCOVER","BIND","IMPORT"].every((phase,i)=>v6FreshInstallDispatch({...e,phase:()=>phase})===i+1));
 const head="a".repeat(40),tree={sha:"b".repeat(40),truncated:false,tree:[{type:"blob",path:"小說/P/a.txt",sha:head,size:100},{type:"blob",path:"tools/a",sha:head,size:1000}]};
 ok("capacity counts novel paths only",v6FreshCapacityPlan(tree,head,{limit:"200000000",usage:"0"}).status==="CAPACITY_BASELINE_SUFFICIENT"&&v6FreshCapacityPlan(tree,head,{}).rawBytes===100);
 ok("missing quota or insufficient headroom never green",v6FreshCapacityPlan(tree,head,{}).status==="CAPACITY_UNKNOWN"&&v6FreshCapacityPlan(tree,head,{limit:"1000",usage:"900"}).status==="CAPACITY_REVIEW");
 ok("truncated tree or duplicate path rejected",fails(()=>v6FreshCapacityPlan({...tree,truncated:true},head,{}))&&fails(()=>v6FreshCapacityPlan({...tree,tree:[...tree.tree,tree.tree[0]]},head,{})));
 return out;
}

/* One-time, pre-runtime private controls. Original READY bindings and seals
 * remain untouched. The active pair is one script property, committed only
 * after both immutable files and all live source witnesses verify. */
const V6_PRIVATE_CONTROL_ACTIVE="NOVEL_V6_PRIVATE_CONTROL_ACTIVE";
const V6_PRIVATE_CONTROL_PENDING="NOVEL_V6_PRIVATE_CONTROL_PENDING";
function v6CompileInstalledPrivateDraft(core,format,input){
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

function v6PrivateControlObjects(S,plan,draft,ids,digest,byteLength){
 const route=JSON.stringify(draft.routeTableCandidate),jobs=JSON.stringify(draft.jobsTableCandidate),F="application/vnd.google-apps.folder";
 if(!Array.isArray(ids)||ids.length!==3||!ids.every(v6SharedFileId)||new Set([plan.root,plan.folderId,...plan.controlIds,...ids]).size!==5+plan.controlIds.length)throw Error("V6_CONTROL_IDS");
 const specs=[{id:ids[0],parent:plan.folderId,name:"NOVEL_V6_PRIVATE_CONTROLS_R2",mime:F,body:null},{id:ids[1],parent:ids[0],name:"NOVEL_RULE_ROUTES.json",mime:"application/json",body:route},{id:ids[2],parent:ids[0],name:"NOVEL_V6_RUNTIME_JOBS.json",mime:"application/json",body:jobs}].map(o=>({...o,intent:digest(S.canonical(["V6_PRIVATE_CONTROL",plan.pin,o.id,o.parent,o.name,o.body===null?null:digest(o.body)]))}));
 const bind=o=>({writerId:plan.writer,folderId:ids[0],fileId:o.id,bytes:byteLength(o.body),digest:digest(o.body),ownerApproved:true});
 const rb={...bind(specs[1]),controlFolderId:ids[0]},jb=bind(specs[2]);
 if([rb,jb].some(b=>b.bytes<2||b.bytes>1048576))throw Error("V6_CONTROL_SIZE");
 return {specs,active:{schema:1,writerId:plan.writer,rootId:plan.root,setupPin:plan.pin,parentFolderId:plan.folderId,route:rb,jobs:jb,routeSeal:{writerId:plan.writer,fileId:rb.fileId,controlFolderId:rb.folderId,revision:draft.routeTableCandidate.revision,digest:rb.digest},publicWritesAuthorized:false,...(draft.reviewCarrier?{reviewCarrier:draft.reviewCarrier}:{})}};
}
function v6ValidatePrivateActive(S,a,baseRoute,baseJobs,writer){
 const id=v6SharedFileId,h=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),r=a?.route,j=a?.jobs,s=a?.routeSeal;
 if(!a||a.schema!==1||a.writerId!==writer||!id(a.rootId)||!h(a.setupPin)||a.publicWritesAuthorized!==false||!baseRoute||!baseJobs||a.parentFolderId!==baseRoute.folderId||a.parentFolderId!==baseJobs.folderId||!r||!j||r.folderId!==j.folderId||r.controlFolderId!==r.folderId||new Set([a.rootId,a.parentFolderId,baseRoute.fileId,baseJobs.fileId,r.folderId,r.fileId,j.fileId]).size!==7||[r,j].some(b=>b.writerId!==writer||b.ownerApproved!==true||!id(b.folderId)||!id(b.fileId)||!h(b.digest)||!Number.isSafeInteger(b.bytes)||b.bytes<2||b.bytes>1048576)||!s||s.writerId!==writer||s.fileId!==r.fileId||s.controlFolderId!==r.folderId||s.digest!==r.digest||!Number.isSafeInteger(s.revision)||s.revision<2)throw Error("V6_CONTROL_ACTIVE_INVALID");
 if(s.revision===2){if(a.refresh!==undefined)throw Error("V6_CONTROL_REFRESH_RECEIPT");}
 else {const u=a.refresh;if(!u||u.previousRevision!==s.revision-1||!h(u.previousRouteDigest)||!h(u.previousJobsDigest)||!h(u.carrierDigest)||!id(u.carrierId)||!Array.isArray(u.initialIds)||u.initialIds.length!==3||!u.initialIds.every(id)||u.initialIds[0]!==r.folderId||new Set([a.rootId,a.parentFolderId,baseRoute.fileId,baseJobs.fileId,...u.initialIds,r.fileId,j.fileId,u.carrierId]).size!==10)throw Error("V6_CONTROL_REFRESH_RECEIPT");}
 return a;
}
function v6CheckPrivateControlFolder(w,m){if(w.active&&m?.id===w.binding.folderId&&(!Array.isArray(m.parents)||m.parents.length!==1||m.parents[0]!==w.active.parentFolderId))throw Error("V6_CONTROL_PARENT_CHANGED");return m;}
function v6EffectivePrivateControl(props,name,writer){
 const activeRaw=props.getProperty(V6_PRIVATE_CONTROL_ACTIVE),baseRaw=props.getProperty(name),isRoute=name==="NOVEL_V6_ROUTE_TABLE_BINDING",isJobs=name==="NOVEL_V6_RUNTIME_JOBS_BINDING";
 const base=JSON.parse(baseRaw||"null");
 const pending=props.getProperty(V6_PRIVATE_CONTROL_PENDING);
 if(!activeRaw&&pending&&(isRoute||isJobs))throw Error("V6_CONTROL_PENDING_REVIEW");
 if(!activeRaw||!isRoute&&!isJobs)return {binding:base,active:null,current:()=>props.getProperty(name)===baseRaw&&props.getProperty(V6_PRIVATE_CONTROL_ACTIVE)===activeRaw};
 const routeRaw=props.getProperty("NOVEL_V6_ROUTE_TABLE_BINDING"),jobsRaw=props.getProperty("NOVEL_V6_RUNTIME_JOBS_BINDING"),a=v6ValidatePrivateActive(NovelV5Store,JSON.parse(activeRaw),JSON.parse(routeRaw||"null"),JSON.parse(jobsRaw||"null"),writer),state=JSON.parse(pending||"null");
 if(!state||state.schema!==1||state.next!==3||state.setupPin!==a.setupPin||NovelV5Store.canonical(state.ids)!==NovelV5Store.canonical(a.refresh?.initialIds||[a.route.folderId,a.route.fileId,a.jobs.fileId]))throw Error("V6_CONTROL_ACTIVE_RECEIPT");
 return {binding:isRoute?a.route:a.jobs,active:a,current:()=>props.getProperty(name)===baseRaw&&props.getProperty(V6_PRIVATE_CONTROL_ACTIVE)===activeRaw&&props.getProperty(V6_PRIVATE_CONTROL_PENDING)===pending&&props.getProperty("NOVEL_V6_ROUTE_TABLE_BINDING")===routeRaw&&props.getProperty("NOVEL_V6_RUNTIME_JOBS_BINDING")===jobsRaw};
}
function v6PrivateControlStep(S,env,plan,input){
 const same=(a,b)=>S.canonical(a)===S.canonical(b),current=()=>env.current()===true;
 if(!current()||!input||input.ownerApproved!==true||input.rootId!==plan.root||input.sources?.length<1||input.sources?.length>20||!same(input.routes,{schema:1,revision:1,rules:[]})||!same(input.jobs,{schema:1,ownerApproved:true,revision:1,jobs:[]}))throw Error("V6_CONTROL_REVIEW_INPUT");
 const draft=v6CompileInstalledPrivateDraft(createRuleCore(),createV6FormatPolicy(),input),pin=env.digest(S.canonical(input));
 if(input.mirrorReview!==undefined){draft.jobsTableCandidate.autoMirror=v6PreparedMirrorPolicy(input);}
 if(input.carrier!==undefined){if(!v6SharedFileId(input.carrier.fileId)||!v6SharedFileId(input.carrier.folderId)||input.carrier.fileId===input.carrier.folderId||input.carrier.digest!==V6_REVIEW46_PIN.digest||input.carrier.bytes!==V6_REVIEW46_PIN.bytes)throw Error("V6_CONTROL_CARRIER_PIN");draft.reviewCarrier=input.carrier;}
 let state=env.pending();
 if(!state){
  if(env.active())throw Error("V6_CONTROL_ALREADY_ACTIVE");
  if(!env.sources(input.sources))throw Error("V6_CONTROL_SOURCE_CHANGED");
  state={schema:1,setupPin:plan.pin,inputPin:pin,ids:env.allocate(),next:0};
  v6PrivateControlObjects(S,plan,draft,state.ids,env.digest,env.byteLength);env.save(state);
 }
 if(state.schema!==1||state.setupPin!==plan.pin||state.inputPin!==pin||!Number.isSafeInteger(state.next)||state.next<0||state.next>3)throw Error("V6_CONTROL_PENDING_CHANGED");
 const objects=v6PrivateControlObjects(S,plan,draft,state.ids,env.digest,env.byteLength),stable=()=>current()&&same(env.pending(),state);
 const active=env.active();
 if(active){
  if(state.next!==3||!same(active,objects.active)||!objects.specs.every(env.verify)||!stable())throw Error("V6_CONTROL_ACTIVE_CONFLICT");
  return {status:"PRIVATE_CONTROLS_READY_DISABLED",overall:"PARTIAL",activated:false,routeCount:draft.routeProofs.length};
 }
 if(!stable()||!env.sources(input.sources)||!stable())throw Error("V6_CONTROL_SOURCE_CHANGED");
 if(state.next<3){
  const o=objects.specs[state.next];
  if(state.next>0&&!env.verify(objects.specs[0]))throw Error("V6_CONTROL_PARENT_CHANGED");
  if(!env.exists(o.id)){if(!stable()||env.active())throw Error("V6_CONTROL_STATE_CHANGED");env.create(o);}
  if(!env.verify(o)||!stable()||env.active())throw Error("V6_CONTROL_OBJECT_READBACK");
  env.save({...state,next:state.next+1});
  return {status:"PRIVATE_CONTROLS_PROGRESS",completed:state.next+1,total:3,overall:"PARTIAL",activated:false};
 }
 if(!objects.specs.every(env.verify)||!stable()||env.active())throw Error("V6_CONTROL_FINAL_REVIEW");
 env.commit(objects.active);
 if(!same(env.active(),objects.active)||!stable())throw Error("V6_CONTROL_COMMIT_READBACK");
 return {status:"PRIVATE_CONTROLS_READY_DISABLED",overall:"PARTIAL",activated:false,routeCount:draft.routeProofs.length};
}
function novelV6InstallReviewedPrivateControls(){
 const p=PropertiesService.getScriptProperties(),S=NovelV5Store,writer=ScriptApp.getScriptId(),retry="NOVEL_V6_PRIVATE_CONTROL_RETRY",inputKey="NOVEL_V6_PRIVATE_REVIEW_INPUT";
 const idle=()=>!ScriptApp.getProjectTriggers().length&&!p.getProperty("NOVEL_V6_RUNTIME_HEALTH");
 if(!idle()||novelV5ActiveBudget_)throw Error("V6_CONTROL_NOT_IDLE");
 const history=novelV6ImportInstalledFreshHistory();
 if(history.status!=="INSTALL_FRESH_HISTORY_READY_DISABLED")return {status:"PRIVATE_CONTROLS_HISTORY_REQUIRED",overall:"PARTIAL",activated:false};
 const lock=LockService.getScriptLock();if(!lock.tryLock(5000))throw Error("V6_CONTROL_BUSY");
 const budget=NovelV5Budget.create(()=>Date.now(),()=>p.getProperty(retry),t=>p.setProperty(retry,String(t)),{ms:75000,fetch:100,drive:160,blob:40});novelV5ActiveBudget_=budget;
 try{
  const names=["NOVEL_V6_RUNTIME_CONFIG","NOVEL_RULE_INVENTORY_CONFIG","NOVEL_V6_RUNTIME_JOBS_BINDING","NOVEL_V6_ROUTE_TABLE_BINDING","NOVEL_V6_SCOPE_POLICY_BINDING","NOVEL_V6_INSTALL_STATE","NOVEL_V6_BOOTSTRAP_PROGRESS","NOVEL_V6_NATIVE_SETUP_PROGRESS","NOVEL_V6_READING_SETUP_PROGRESS","NOVEL_V6_LEGACY_INDEX_BINDING",inputKey],raw=names.map(k=>p.getProperty(k)),x=raw.map(v=>JSON.parse(v||"null")),setup={config:x[0],inventory:x[1],controls:{jobs:x[2],route:x[3],scope:x[4]}},root=()=>novelV5Call_("drive",()=>Drive.Files.get("root",{fields:"id"})).id,digest=s=>Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,s,Utilities.Charset.UTF_8).map(n=>((n+256)%256).toString(16).padStart(2,"0")).join(""),byteLength=s=>Utilities.newBlob(s,"application/json").getBytes().length;
  const plan=v6InstallAcceptancePlan(S,setup,x[5],{base:x[6],native:x[7],reading:x[8]},digest,writer,root()),same=(a,b)=>S.canonical(a)===S.canonical(b);
  if(!x[9]||x[9].mode!=="FRESH_MIRROR_REBUILD"||x[9].writerId!==writer||x[9].rootId!==plan.root||!v6MatchesFreshDiscoveryPin(x[9],V6_FRESH_DISCOVERY_PIN))throw Error("V6_CONTROL_HISTORY_BINDING");
  const current=()=>idle()&&names.every((k,i)=>p.getProperty(k)===raw[i])&&root()===plan.root;
  const dummy={lock:f=>f(),get:()=>null,put:()=>{throw Error("V6_CONTROL_READ_ONLY");}},io=novelV6GasPrivateIO_({read:()=>null},dummy,budget),meta=id=>io.meta(id,true),ownerOnly=id=>{const r=novelV5Call_("drive",()=>Drive.Permissions.list(id,{fields:"nextPageToken,permissions(type,role)",supportsAllDrives:true}));return !r.nextPageToken&&r.permissions?.length===1&&r.permissions[0].type==="user"&&r.permissions[0].role==="owner";};
  const priv=(m,id,parent,mime)=>m&&m.id===id&&m.mime===mime&&same(m.parents,[parent])&&m.ownedByMe===true&&m.shared===false&&m.trashed===false&&!m.driveId&&ownerOnly(id);
  if(x[10]?.carrier){const fresh=v6ReadReviewCarrier(S,novelV6ReviewCarrierIO_(current,p,inputKey),plan.root,V6_REVIEW46_PIN,true);if(!same(fresh,x[10]))throw Error("V6_CONTROL_CARRIER_CHANGED");}
 const control=meta(plan.folderId);
  if(!priv(control,plan.folderId,plan.root,"application/vnd.google-apps.folder")||control.appProperties?.novelV6Writer!==writer||control.appProperties?.novelV6Derived!=="INSTALL_LAYOUT")throw Error("V6_CONTROL_PARENT");
  const verify=o=>{const m=meta(o.id);if(!priv(m,o.id,o.parent,o.mime)||m.name!==o.name||m.appProperties?.novelV6Writer!==writer||m.appProperties?.novelV6Intent!==o.intent||m.appProperties?.novelV6Derived!=="PRIVATE_CONTROL_INSTALL")return false;if(o.body===null)return true;const b=novelV5Call_("blob",()=>DriveApp.getFileById(o.id).getBlob());return b.getBytes().length===byteLength(o.body)&&b.getDataAsString("UTF-8")===o.body&&same(m,meta(o.id));};
  const sources=rows=>rows.every(s=>{const m=meta(s.id);if(!priv(m,s.id,plan.root,"application/vnd.google-apps.document")||m.name!==s.name||m.canDownload!==true||Date.parse(m.modifiedTime)!==Date.parse(s.modifiedAt)||!m.version||m.appProperties?.novelV6Writer)return false;const bytes=io.readSource(m,{key:"NATIVE_TEXT",method:"EXPORT",mime:"text/plain"},{maxBytes:8*1024*1024});return bytes.length===s.exportBytes&&nsSha_(bytes)===s.exportGitBlob&&same(m,meta(s.id))&&ownerOnly(s.id);});
  const read=k=>JSON.parse(p.getProperty(k)||"null"),write=(k,v)=>{const t=JSON.stringify(v);p.setProperty(k,t);if(p.getProperty(k)!==t)throw Error("V6_CONTROL_PROPERTY_READBACK");};
  return v6PrivateControlStep(S,{current,pending:()=>read(V6_PRIVATE_CONTROL_PENDING),save:v=>write(V6_PRIVATE_CONTROL_PENDING,v),active:()=>read(V6_PRIVATE_CONTROL_ACTIVE),commit:v=>write(V6_PRIVATE_CONTROL_ACTIVE,v),digest,byteLength,sources,allocate:()=>novelV5Call_("drive",()=>Drive.Files.generateIds({count:3,space:"drive",type:"files"})).ids,exists:id=>!!meta(id),verify,create:o=>{const r=novelV5Call_("drive",()=>Drive.Files.create({id:o.id,name:o.name,mimeType:o.mime,parents:[o.parent],appProperties:{novelV6Writer:writer,novelV6Intent:o.intent,novelV6Derived:"PRIVATE_CONTROL_INSTALL"}},o.body===null?null:Utilities.newBlob(o.body,o.mime),{fields:"id"}));if(r?.id!==o.id)throw Error("V6_CONTROL_CREATE_ID");}},plan,x[10]);
 }catch(e){return {status:e?.v5Deferred?"PRIVATE_CONTROLS_DEFERRED":"PRIVATE_CONTROLS_REVIEW",reason:/^V6_CONTROL_[A-Z_]+$/.test(e?.message||"")?e.message:"PRIVATE_CONTROL_REVIEW",overall:"PARTIAL",activated:false};}
 finally{novelV5ActiveBudget_=null;lock.releaseLock();}
}
function testV6PrivateControlInstall(S){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n);},fail=f=>{try{f();return false;}catch(e){return true;}},h="a".repeat(40),plan={writer:"writer",root:"root",folderId:"control",controlIds:["oldj","oldr","olds"],pin:"a".repeat(64)},digest=x=>{let h=2166136261;for(const c of x)h=Math.imul(h^c.charCodeAt(0),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);},input={schema:1,authority:"PRIVATE_REVIEW_DRAFT",ownerApproved:true,rootId:"root",gitCommit:h,routes:{schema:1,revision:1,rules:[]},jobs:{schema:1,ownerApproved:true,revision:1,jobs:[]},sources:[{id:"doc1",key:"r1",parentId:"root",name:"未定稿",mime:"application/vnd.google-apps.document",privateOwnerVerified:true,shared:false,reviewed:true,project:"作品",projectId:"p1",lineId:"noncanon",relativeFolder:["03_互動文案","Drive來源保全_非正史"],leaf:"未定稿.txt",exportGitBlob:h,exportBytes:25,modifiedAt:"2026-12-12T00:00:00Z"}]};
 function fixture(){const f={pending:null,active:null,live:true,source:true,files:new Map(),creates:0,alloc:0,commits:0,lost:false};const e={current:()=>f.live,pending:()=>f.pending,save:v=>f.pending=JSON.parse(JSON.stringify(v)),active:()=>f.active,commit:v=>{f.commits++;f.active=v;},digest,byteLength:s=>unescape(encodeURIComponent(s)).length,sources:()=>f.source,allocate:()=>{f.alloc++;return ["newfolder","newroute","newjobs"];},exists:id=>f.files.has(id),verify:o=>S.canonical(f.files.get(o.id)||null)===S.canonical(o),create:o=>{f.creates++;f.files.set(o.id,o);if(f.lost)throw Error("lost");}};f.run=(x=input)=>v6PrivateControlStep(S,e,plan,x);f.finish=()=>{for(let i=0;i<4;i++)f.run();};return f;}
 let f=fixture();f.run();f.run();f.run();ok("no effective control before both files verified",!f.active&&f.creates===3);f.run();ok("single pointer pair commit",f.active?.route.fileId==="newroute"&&f.active?.jobs.fileId==="newjobs"&&f.commits===1&&f.active.publicWritesAuthorized===false);ok("repeat uses existing immutable pair",f.run().status==="PRIVATE_CONTROLS_READY_DISABLED"&&f.creates===3&&f.commits===1);
 f=fixture();f.lost=true;ok("lost create retains reserved IDs",fail(f.run)&&f.pending.next===0&&f.creates===1);f.lost=false;f.finish();ok("resume avoids duplicate create",f.creates===3&&f.alloc===1);
 f=fixture();f.run();f.source=false;ok("changed live source blocks installation",fail(f.run)&&!f.active);
 f=fixture();f.run();ok("changed reviewed input blocked",fail(()=>f.run({...input,gitCommit:"b".repeat(40)}))&&!f.active);
 f=fixture();f.run();f.run();f.run();f.files.get("newroute").body="changed";ok("tampered file blocks commit",fail(f.run)&&!f.active);
 f=fixture();ok("owner and empty baseline required",fail(()=>f.run({...input,ownerApproved:false}))&&fail(()=>f.run({...input,jobs:{...input.jobs,autoReading:true}}))&&!f.pending);
 f=fixture();ok("public or canon paths not compiled",fail(()=>f.run({...input,sources:[{...input.sources[0],relativeFolder:["01_章節"]}]}))&&!f.pending);
 f=fixture();f.live=false;ok("active runtime rejects setup",fail(f.run)&&!f.pending);
 f=fixture();f.finish();const baseR={folderId:"control",fileId:"oldr"},baseJ={folderId:"control",fileId:"oldj"};ok("validate active pair and reject mixed seal",v6ValidatePrivateActive(S,f.active,baseR,baseJ,"writer")===f.active&&fail(()=>v6ValidatePrivateActive(S,{...f.active,routeSeal:{...f.active.routeSeal,fileId:"oldr"}},baseR,baseJ,"writer")));
 const m=new Map([["NOVEL_V6_ROUTE_TABLE_BINDING",JSON.stringify(baseR)],["NOVEL_V6_RUNTIME_JOBS_BINDING",JSON.stringify(baseJ)],[V6_PRIVATE_CONTROL_ACTIVE,JSON.stringify(f.active)],[V6_PRIVATE_CONTROL_PENDING,JSON.stringify(f.pending)]]),props={getProperty:k=>m.get(k)||null};const pair=v6EffectivePrivateControl(props,"NOVEL_V6_ROUTE_TABLE_BINDING","writer");ok("same pointer provides both bindings and detects race",pair.binding.fileId==="newroute"&&v6EffectivePrivateControl(props,"NOVEL_V6_RUNTIME_JOBS_BINDING","writer").binding.fileId==="newjobs"&&pair.current());ok("active folder must stay inside sealed parent",v6CheckPrivateControlFolder(pair,{id:"newfolder",parents:["control"]}).id==="newfolder"&&fail(()=>v6CheckPrivateControlFolder(pair,{id:"newfolder",parents:["foreign"]})));m.delete(V6_PRIVATE_CONTROL_ACTIVE);ok("missing pointer after reservation fails closed",!pair.current()&&fail(()=>v6EffectivePrivateControl(props,"NOVEL_V6_ROUTE_TABLE_BINDING","writer")));m.delete(V6_PRIVATE_CONTROL_PENDING);ok("pristine baseline still works",v6EffectivePrivateControl(props,"NOVEL_V6_ROUTE_TABLE_BINDING","writer").binding.fileId==="oldr");
 return out;
}

/* Private, fixed review carrier. No private source IDs/names in code.
 * The owner-run entry explicitly chooses the pinned draft; no automatic
 * authorization from the mere presence of a Drive file. */
const V6_REVIEW46_PIN=Object.freeze({
 chain:["GitHub_MAIN_Novel_Gemini全文閱讀資料庫","04_自動同步維護與AI操作指南","V6_私人配置供應_專用區"],name:"NOVEL_V6_PRIVATE_REVIEW_46.txt",bytes:5781,digest:"fa9d861e5c252cb1461226ba8256f01230949642791937f1ae78268a994c6c5c",head:"885676cce2d880dbe4858975bedebf879fadcbf6",tree:"a2070feb3f866e46372335f3f1342cf8382a1c26",sources:3
});
function v6ValidateMirrorReview(input){
 const r=input?.mirrorReview,hex=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x);
 if(!r||r.schema!==1||r.authority!=="PRIVATE_MIRROR_REVIEW_DRAFT"||!hex(r.head)||r.head!==input.gitCommit||!hex(r.tree)||!Number.isSafeInteger(r.eligible)||r.eligible<1||!Number.isSafeInteger(r.held)||r.held<0||!Number.isSafeInteger(r.eligibleBytes)||r.eligibleBytes<0||!Array.isArray(r.policy)||!r.policy.length||r.policy.length>1000||r.policy.some(p=>!p||p.prefix?.split("/").length!==2||p.privateMirrorApproved!==true||p.versionArchiveApproved!==true||Object.keys(p).sort().join(",")!=="extensions,prefix,privateMirrorApproved,versionArchiveApproved"))throw Error("V6_REVIEW_MIRROR_POLICY");
 v6MirrorScopeResolver(r.policy,20*1024*1024);
 return r;
}
// Exact public Git paths from the fixed 20:20 V3 index that the base
// format/prefix resolver would otherwise admit. These remain held, not deleted.
// This list contains no Drive IDs or private review-source data.
const V6_REVIEW46_EXCLUDED_PATHS=Object.freeze([
 "小說/00_總索引與交接/Drive回補與圖像核驗/圖像/圖鑑V3機器索引.json",
 "小說/Backrooms：無盡層級（沈耀重寫版）/09_新版正文試寫/Gemini重修線_原文封存/第024章_拆掉吊帶、跨過酷熱與問號的長路，與夕陽棧橋上的魚類圖鑑.txt",
 "小說/Backrooms：無盡層級（沈耀重寫版）/10_獨立設定總包_2026-11-03/00_完整文字下載分冊/Backrooms_沈耀_完整設定五冊_2026-11-03.zip",
 "小說/Grave-Digger（地下戰爭同人世界線）/006_全武器及Mod改裝圖鑑.md",
 "小說/家庭總檔/05_Gemini_最新版閱讀分卷/00_最新版閱讀導航.md",
 "小說/家庭總檔/05_Gemini_最新版閱讀分卷/01_最新版閱讀分卷_001.md",
 "小說/家庭總檔/05_Gemini_最新版閱讀分卷/01_最新版閱讀分卷_002.md",
 "小說/家庭總檔/05_Gemini_最新版閱讀分卷/01_最新版閱讀分卷_003.md",
 "小說/家庭總檔/05_Gemini_最新版閱讀分卷/01_最新版閱讀分卷_004.md",
 "小說/家庭總檔/05_Gemini_最新版閱讀分卷/01_最新版閱讀分卷_005.md",
 "小說/家庭總檔/05_Gemini_最新版閱讀分卷/01_最新版閱讀分卷_006.md",
 "小說/家庭總檔/05_Gemini_最新版閱讀分卷/01_最新版閱讀分卷_007.md",
 "小說/家庭總檔/05_Gemini_最新版閱讀分卷/01_最新版閱讀分卷_008.md",
 "小說/家庭總檔/05_Gemini_最新版閱讀分卷/01_最新版閱讀分卷_009.md",
 "小說/家庭總檔/05_Gemini_最新版閱讀分卷/01_最新版閱讀分卷_010.md",
 "小說/家庭總檔/05_Gemini_最新版閱讀分卷/01_最新版閱讀分卷_011.md",
 "小說/家庭總檔/05_Gemini_最新版閱讀分卷/01_最新版閱讀分卷_012.md",
 "小說/家庭總檔/05_Gemini_最新版閱讀分卷/01_最新版閱讀分卷_013.md",
 "小說/家庭總檔/05_Gemini_最新版閱讀分卷/01_最新版閱讀分卷_014.md",
 "小說/家庭總檔/05_Gemini_最新版閱讀分卷/01_最新版閱讀分卷_015.md",
 "小說/家庭總檔/05_Gemini_最新版閱讀分卷/01_最新版閱讀分卷_016.md",
 "小說/家庭總檔/05_Gemini_最新版閱讀分卷/01_最新版閱讀分卷_017.md",
 "小說/家庭總檔/05_Gemini_最新版閱讀分卷/01_最新版閱讀分卷_018.md",
 "小說/家庭總檔/05_Gemini_最新版閱讀分卷/01_最新版閱讀分卷_019.md",
 "小說/家庭總檔/05_Gemini_最新版閱讀分卷/01_最新版閱讀分卷_020.md",
 "小說/家庭總檔/05_Gemini_最新版閱讀分卷/01_最新版閱讀分卷_021.md",
 "小說/家庭總檔/05_Gemini_最新版閱讀分卷/01_最新版閱讀分卷_022.md",
 "小說/家庭總檔/05_Gemini_最新版閱讀分卷/01_最新版閱讀分卷_023.md",
 "小說/家庭總檔/05_Gemini_最新版閱讀分卷/01_最新版閱讀分卷_024.md",
 "小說/家庭總檔/05_Gemini_最新版閱讀分卷/01_最新版閱讀分卷_025.md",
 "小說/家庭總檔/05_Gemini_最新版閱讀分卷/01_最新版閱讀分卷_026.md",
 "小說/家庭總檔/05_Gemini_最新版閱讀分卷/01_最新版閱讀分卷_027.md",
 "小說/家庭總檔/05_Gemini_最新版閱讀分卷/01_最新版閱讀分卷_028.md",
 "小說/家庭總檔/05_Gemini_最新版閱讀分卷/01_最新版閱讀分卷_029.md",
 "小說/家庭總檔/05_Gemini_最新版閱讀分卷/README.md",
 "小說/巨構世界（法月懷造物）/00_分類導航/設定關聯引擎/20261110_第三十五批12份_交接勘誤與版本QA_候選暫存_未登記.json",
 "小說/巨構世界（法月懷造物）/00_分類導航/設定關聯引擎/20261111_第三十五批12份_交接勘誤與版本QA_暫存續接複核_全文語義v2.json",
 "小說/巨構世界（法月懷造物）/00_分類導航/設定關聯引擎/全庫待原子化缺口清冊.json",
 "小說/巨構世界（法月懷造物）/00_分類導航/設定關聯引擎/全庫物理清冊.json",
 "小說/巨構世界（法月懷造物）/06_敘事規劃與工作流/異常大舞台_全書研究交接_20261124/70卷完整研究文庫/00_來源與版本清冊.json",
 "小說/巨構世界（法月懷造物）/07_候選故事與場景/20261113_懸索渡口的夜半音叉_千絲懸庭外圍中轉港獨立試演_非正史.md",
 "小說/巨構世界（法月懷造物）/08_交接勘誤與決議/20261113_Gemini第九輪中轉港試演_獨立QA與第八輪P0P1修正核驗_非正史.md",
 "小說/巨構世界（法月懷造物）/09_跨AI原始來源/20261113_Gemini第九輪千絲懸庭外圍中轉港篇_因果修正與小說試演全錄_非正史.md",
 "小說/方九×莉雅（改寫線）/原始對話/逐輪原文/2026-10-28/automation-day-6ae077d0126481918551dc56188c8e3b.json",
 "小說/方九×莉雅（改寫線）/原始對話/逐輪原文/2026-10-29/automation-day-6ae077d0126481918551dc56188c8e3b.json",
 "小說/方九×莉雅（改寫線）/原始對話/逐輪原文/2026-10-29/automation-manual-6ae077d0126481918551dc56188c8e3b.json",
 "小說/方九×莉雅（改寫線）/原始對話/逐輪原文/2026-10-30/automation-6ae068b025108191b1816798fe06559d.json",
 "小說/方九×莉雅（改寫線）/原始對話/逐輪原文/2026-10-30/automation-bedtime-6ae077ef7de48191adb87a13fe6d6614.json",
 "小說/方九×莉雅（改寫線）/原始對話/逐輪原文/2026-10-30/automation-day-6ae077d0126481918551dc56188c8e3b.json",
 "小說/方九×莉雅（改寫線）/原始對話/逐輪原文/2026-11-02/automation-day-6ae077d0126481918551dc56188c8e3b.json",
 "小說/方九×莉雅（改寫線）/原始對話/逐輪原文/2026-11-05/automation-day-6ae077d0126481918551dc56188c8e3b.json",
 "小說/方九×莉雅（改寫線）/原始對話/逐輪原文/2026-11-07/automation-day-6ae077d0126481918551dc56188c8e3b.json",
 "小說/方九×莉雅（改寫線）/原始對話/逐輪原文/2026-11-08/automation-day-6ae077d0126481918551dc56188c8e3b.json",
 "小說/方九×莉雅（改寫線）/原始對話/逐輪原文/2026-11-09/automation-day-6ae077d0126481918551dc56188c8e3b.json",
 "小說/方九×莉雅（改寫線）/原始對話/逐輪原文/2026-11-10/automation-day-6ae077d0126481918551dc56188c8e3b.json",
 "小說/方九×莉雅（改寫線）/原始對話/逐輪原文/2026-11-11/automation-day-6ae077d0126481918551dc56188c8e3b.json",
 "小說/方九×莉雅（改寫線）/原始對話/逐輪原文/2026-11-12/automation-day-6ae077d0126481918551dc56188c8e3b.json",
 "小說/方九×莉雅（改寫線）/原始對話/逐輪原文/2026-11-13/automation-day-6ae077d0126481918551dc56188c8e3b.json",
 "小說/方九×莉雅（改寫線）/原始對話/逐輪原文/2026-11-14/automation-day-6ae077d0126481918551dc56188c8e3b.json",
 "小說/方九×莉雅（改寫線）/原始對話/逐輪原文/2026-11-15/automation-day-6ae077d0126481918551dc56188c8e3b.json",
 "小說/方九×莉雅（改寫線）/原始對話/逐輪原文/2026-11-16/automation-day-6ae077d0126481918551dc56188c8e3b.json",
 "小說/方九×莉雅（改寫線）/原始對話/逐輪原文/2026-11-17/automation-day-6ae077d0126481918551dc56188c8e3b.json",
 "小說/方九×莉雅（改寫線）/原始對話/逐輪原文/2026-11-18/automation-day-6ae077d0126481918551dc56188c8e3b.json",
 "小說/方九×莉雅（改寫線）/原始對話/逐輪原文/2026-11-20/automation-day-6ae077d0126481918551dc56188c8e3b.json",
 "小說/方九×莉雅（改寫線）/原始對話/逐輪原文/2026-11-21/automation-day-6ae077d0126481918551dc56188c8e3b.json",
 "小說/方九×莉雅（改寫線）/原始對話/逐輪原文/2026-11-22/automation-day-6ae077d0126481918551dc56188c8e3b.json",
 "小說/方九×莉雅（改寫線）/原始對話/逐輪原文/2026-11-23/automation-day-6ae077d0126481918551dc56188c8e3b.json"
]);
/* Exact reviewed historical raw bytes only; no future extension-wide grant.
 * Active formats are stored as inert octet-stream, never executed or converted.
 * These entries originate from the public fixed Git tree / 47a review.
 * No hidden paths or control/history guard bypass. */
const V6_REVIEW47_RAW_HEAD="885676cce2d880dbe4858975bedebf879fadcbf6";
const V6_REVIEW47_RAW_TREE="a2070feb3f866e46372335f3f1342cf8382a1c26";
const V6_REVIEW47_EXACT_RAW=Object.freeze([
 {
  "path": "小說/00_總索引與交接/Drive回補與圖像核驗/同步維護原件/test_novel_full_delta.js",
  "blob": "e4f62d370b1c76fd038e05a458c8b64dee7c6878",
  "bytes": 7280
 },
 {
  "path": "小說/劍與魔法酒館（暫名）/03_世界觀設定/35A_晴眠蜜庭一樓方位_現行示意.svg",
  "blob": "58da69e7191ea25a47e009976ef3cb57e95d7293",
  "bytes": 15633
 },
 {
  "path": "小說/劍與魔法酒館（暫名）/03_世界觀設定/35D_晴眠蜜庭二樓客房方位.svg",
  "blob": "36eba14a61e74f38ffc489ef27b130bae777c278",
  "bytes": 6131
 },
 {
  "path": "小說/劍與魔法酒館（暫名）/03_世界觀設定/35E_晴眠蜜庭三樓私人方位.svg",
  "blob": "d6cd3ebbfae38dcd4a482ee37aefdd59a9bea80c",
  "bytes": 5252
 },
 {
  "path": "小說/劍與魔法酒館（暫名）/03_世界觀設定/35F_晴眠蜜庭地下室方位.svg",
  "blob": "145ee172fc121575655048d4e58db70f36e1e5de",
  "bytes": 3280
 },
 {
  "path": "小說/劍與魔法酒館（暫名）/03_世界觀設定/35G_晴眠蜜庭垂直動線示意.svg",
  "blob": "9003b7f2f099f27b8c26e9e0e159616c7086f33f",
  "bytes": 3347
 },
 {
  "path": "小說/劍與魔法酒館（暫名）/03_世界觀設定/35H_歷史_一樓直梯20261204.svg",
  "blob": "69c1860f0024a5f27288f1494848fb651e53e2fd",
  "bytes": 14838
 },
 {
  "path": "小說/劍與魔法酒館（暫名）/04_連續性與索引/26A_Drive原生來源全文/歷史建築圖/35A_晴眠蜜庭一樓方位_現行示意.svg",
  "blob": "728aacaf3574c2b2c48f0b39f29f85f29b1c44b4",
  "bytes": 15079
 },
 {
  "path": "小說/劍與魔法酒館（暫名）/04_連續性與索引/26A_Drive原生來源全文/歷史建築圖/35D_晴眠蜜庭二樓客房方位.svg",
  "blob": "4f3ca4c0e4540a8d97a7467cdc8f0e18bf852d1b",
  "bytes": 5894
 },
 {
  "path": "小說/劍與魔法酒館（暫名）/04_連續性與索引/26A_Drive原生來源全文/歷史建築圖/35E_晴眠蜜庭三樓私人方位.svg",
  "blob": "dcea1416d31955bdb3331808131ea97129094b30",
  "bytes": 4874
 },
 {
  "path": "小說/巨構世界（法月懷造物）/00_分類導航/設定關聯引擎/213份來源自動提綱回收.mjs",
  "blob": "b1913042b9b58eb68f69d796b9bcfe4e7a8e2f46",
  "bytes": 7071
 },
 {
  "path": "小說/巨構世界（法月懷造物）/00_分類導航/設定關聯引擎/AI接手_分片讀取.mjs",
  "blob": "13c76d00a7912e434ff8d522419839d3e49fbd82",
  "bytes": 4691
 },
 {
  "path": "小說/巨構世界（法月懷造物）/00_分類導航/設定關聯引擎/AI接手_排批防重預檢.mjs",
  "blob": "38cea835d7a526b350255a446222695efa178283",
  "bytes": 7881
 },
 {
  "path": "小說/巨構世界（法月懷造物）/00_分類導航/設定關聯引擎/AI接手_整檔語義驗收.mjs",
  "blob": "319bbc1a9d38319a510668d96ef31e0ffeaf9e6f",
  "bytes": 6048
 },
 {
  "path": "小說/巨構世界（法月懷造物）/00_分類導航/設定關聯引擎/AI接手_最新交接產生器.mjs",
  "blob": "abf192c56f44d891f299043914736a86fdb6d113",
  "bytes": 6624
 },
 {
  "path": "小說/巨構世界（法月懷造物）/00_分類導航/設定關聯引擎/AI接手_狀態檢查.mjs",
  "blob": "e8157abbbd9f0980c30cbcfa284843e81e6cb274",
  "bytes": 13912
 },
 {
  "path": "小說/巨構世界（法月懷造物）/00_分類導航/設定關聯引擎/AI接手_經驗回寫驗證.mjs",
  "blob": "27f7f371ad2129865818fdc045f35791c0c8400a",
  "bytes": 2789
 },
 {
  "path": "小說/巨構世界（法月懷造物）/00_分類導航/設定關聯引擎/AI接手_經驗更新日誌.jsonl",
  "blob": "d019f2fbeb4130d0bc6b2fd60484b090cfc80f3a",
  "bytes": 286820
 },
 {
  "path": "小說/巨構世界（法月懷造物）/00_分類導航/設定關聯引擎/來源後修_證據覆核.mjs",
  "blob": "c6178dfc484476ba7e956d1c04ccbdb7d831a860",
  "bytes": 10400
 },
 {
  "path": "小說/巨構世界（法月懷造物）/00_分類導航/設定關聯引擎/候選版本37組_差異生成.mjs",
  "blob": "469246e9f41c9455890f39cb3b7533afbd8f89df",
  "bytes": 4508
 },
 {
  "path": "小說/巨構世界（法月懷造物）/00_分類導航/設定關聯引擎/全庫段落回收.mjs",
  "blob": "99239291a760525482c28a4e5c9581b725f7f1d3",
  "bytes": 3779
 },
 {
  "path": "小說/巨構世界（法月懷造物）/00_分類導航/設定關聯引擎/全量來源_動態納管與驗收.mjs",
  "blob": "c4d390320848f4e34ecd667222c372670f8f4674",
  "bytes": 17073
 },
 {
  "path": "小說/巨構世界（法月懷造物）/00_分類導航/設定關聯引擎/批次_分片建檔.mjs",
  "blob": "31c349e212647c01f5ba4a53cd55ce29146cd9aa",
  "bytes": 8071
 },
 {
  "path": "小說/巨構世界（法月懷造物）/00_分類導航/設定關聯引擎/批量審核_語義缺口與跨批影響.mjs",
  "blob": "992b6d2c30dccc37c33e8d94d39b6dedaa8abe1c",
  "bytes": 8076
 },
 {
  "path": "小說/巨構世界（法月懷造物）/00_分類導航/設定關聯引擎/查詢.mjs",
  "blob": "12c7f5d2cf3c801ad65e212229cb2708cba7e405",
  "bytes": 90074
 },
 {
  "path": "小說/巨構世界（法月懷造物）/00_分類導航/設定關聯引擎/檢查候選正文語氣庫參考.mjs",
  "blob": "b2f122e44da4c338addc2439fe8940225d03a26b",
  "bytes": 2670
 },
 {
  "path": "小說/巨構世界（法月懷造物）/00_分類導航/設定關聯引擎/正文待修_問題證據與補丁驗證.mjs",
  "blob": "6afb8022c46ea4aeb0dcbdbeac05a23dc115cdb9",
  "bytes": 7819
 },
 {
  "path": "小說/巨構世界（法月懷造物）/00_分類導航/設定關聯引擎/驗證Gemini語庫執行接線.mjs",
  "blob": "d3773a24f3bb00df89b02c98566115f8e9c9aac9",
  "bytes": 2250
 },
 {
  "path": "小說/巨構世界（法月懷造物）/00_分類導航/設定關聯引擎/驗證來源後修覆核.mjs",
  "blob": "5676cfa8cc3624ca61c244673e3238ec965e2ff8",
  "bytes": 4488
 },
 {
  "path": "小說/巨構世界（法月懷造物）/00_分類導航/設定關聯引擎/驗證審核至既有關係圖_證據橋.mjs",
  "blob": "bb6fe02bd856280f80f9238ef4e14ec6a3b8b670",
  "bytes": 5398
 },
 {
  "path": "小說/巨構世界（法月懷造物）/00_分類導航/設定關聯引擎/驗證第七批原文錨點.mjs",
  "blob": "552524081371ec6442ebdac84218346896f8f2de",
  "bytes": 2661
 },
 {
  "path": "小說/巨構世界（法月懷造物）/00_分類導航/設定關聯引擎/驗證第九批原文實讀錨點.mjs",
  "blob": "6909aeba2a7f700341367905ff8059388ae3042a",
  "bytes": 1631
 },
 {
  "path": "小說/巨構世界（法月懷造物）/00_分類導航/設定關聯引擎/驗證第九批整檔來源錨點.mjs",
  "blob": "74c3691d79851f37a789daada2f5644c31269c0e",
  "bytes": 1971
 },
 {
  "path": "小說/巨構世界（法月懷造物）/00_分類導航/設定關聯引擎/驗證第九章封存五檔遷移.mjs",
  "blob": "0aa2e29d2a5af2e216991e682f0cbafa99319f66",
  "bytes": 4412
 },
 {
  "path": "小說/巨構世界（法月懷造物）/00_分類導航/設定關聯引擎/驗證第五批原文錨點.mjs",
  "blob": "c15b38b1698483c6003f7ebf60b431ac4eddb35f",
  "bytes": 3611
 },
 {
  "path": "小說/巨構世界（法月懷造物）/00_分類導航/設定關聯引擎/驗證第八批原文錨點.mjs",
  "blob": "d38849481caad2b1a83fcd4372674b99a905b273",
  "bytes": 2666
 },
 {
  "path": "小說/巨構世界（法月懷造物）/00_分類導航/設定關聯引擎/驗證第六批原文錨點.mjs",
  "blob": "ae2e300b0fb0e3f7fe868634856c6acbf2de828d",
  "bytes": 2568
 },
 {
  "path": "小說/巨構世界（法月懷造物）/00_分類導航/設定關聯引擎/驗證第十一批原文錨點.mjs",
  "blob": "f42812a762ceb3629a9d8c6603de997c878c0421",
  "bytes": 2286
 },
 {
  "path": "小說/巨構世界（法月懷造物）/00_分類導航/設定關聯引擎/驗證第十三批來源錨點.mjs",
  "blob": "b6dc2fb1cb2720d90d00f45b665a31ec45e56148",
  "bytes": 2032
 },
 {
  "path": "小說/巨構世界（法月懷造物）/00_分類導航/設定關聯引擎/驗證第十二批原文與匿名記憶.mjs",
  "blob": "0dcaadbf8042e6a6a8f547489e744de1c36236fe",
  "bytes": 2445
 },
 {
  "path": "小說/巨構世界（法月懷造物）/00_分類導航/設定關聯引擎/驗證第十批整檔來源錨點.mjs",
  "blob": "bcec97f7f3169b0ee6ee934dc2075fe6f0250ca8",
  "bytes": 1947
 },
 {
  "path": "小說/巨構世界（法月懷造物）/00_分類導航/設定關聯引擎/驗證第四批原文錨點.mjs",
  "blob": "1845bcaac2623889358dba6cd8b09a36a19f0c15",
  "bytes": 3785
 },
 {
  "path": "小說/巨構世界（法月懷造物）/06_敘事規劃與工作流/異常大舞台_全書研究交接_20261124/70卷完整研究文庫/00_章節分卷結構/依SHA256無損拆分70卷.py",
  "blob": "595c8b5754f80bdd735cdf6b8bbb62e910d3bd1c",
  "bytes": 4689
 },
 {
  "path": "小說/巨構世界（法月懷造物）/06_敘事規劃與工作流/異常大舞台_全書研究交接_20261124/素材檢索_離線版.html",
  "blob": "b5bf9cf9841978f5bc49031750b0883318131afb",
  "bytes": 319279
 },
 {
  "path": "小說/巨構世界（法月懷造物）/地圖/K01折返厚殼帶_局部放大剖面V0.3.svg",
  "blob": "887ce134cecd93bebb114405d9597375487c628f",
  "bytes": 4137
 },
 {
  "path": "小說/巨構世界（法月懷造物）/地圖/R04高懸械林_內部構造圖V0.2重建.svg",
  "blob": "9723ae83606a4c5cb85257db6920c55cd0c460e6",
  "bytes": 2554
 },
 {
  "path": "小說/巨構世界（法月懷造物）/地圖/T交通可達證據分層_三套候選路線V0.1.svg",
  "blob": "c11c635c319a046f289e98653d547e35c5cf64c7",
  "bytes": 6293
 },
 {
  "path": "小說/巨構世界（法月懷造物）/地圖/W01肋海廣域_R01至R09大區圖V0.2重建.svg",
  "blob": "c462c2335408b64659d7dec61d56ac9b11eecf95",
  "bytes": 5660
 },
 {
  "path": "小說/巨構世界（法月懷造物）/地圖/巨構世界層與厚重隔界_總圖V0.3.svg",
  "blob": "23e51bfb4c26d3a2b76e9635de003acd65a43e46",
  "bytes": 13783
 },
 {
  "path": "小說/巨構世界（法月懷造物）/地圖/巨構主升程地圖V0.5_頂端目標與下方深構_非正史.svg",
  "blob": "0b5a8eb9c1675923f3428cdfe025eb4566f40ddf",
  "bytes": 50229
 },
 {
  "path": "小說/巨構世界（法月懷造物）/地圖/巨構主升程骨架修正版V0.5.1_非對稱多代交錯_非正史.svg",
  "blob": "62a133a3d22d5b72a6a9093a4008cd1f062f0fa2",
  "bytes": 57459
 },
 {
  "path": "小說/巨構世界（法月懷造物）/地圖/巨構宏觀立體空域剖視V0.4_候選.svg",
  "blob": "6d33f7c720b8f4e7a9e14b0a9ad046ce1eafcc02",
  "bytes": 35723
 },
 {
  "path": "小說/方九×莉雅（改寫線）/維護工具/組裝莉雅_Project完整原文.py",
  "blob": "e53cfd358a4e8ff612d8c1f72a466dc891512bf2",
  "bytes": 4046
 },
 {
  "path": "小說/方九×莉雅（改寫線）/維護工具/組裝莉雅_Project完整原文16份.py",
  "blob": "df82b2beaacd9d9b98f97268fadb17d8d7b2f2c0",
  "bytes": 4147
 },
 {
  "path": "小說/方九×莉雅（改寫線）/維護工具/逐輪存檔合併器.mjs",
  "blob": "257f5c8e189d6a21aefe1e0c7a21b6a309fcd442",
  "bytes": 3014
 },
 {
  "path": "小說/方九×莉雅（改寫線）/維護工具/驗證逐輪存檔.mjs",
  "blob": "35eb11ba1a2db01862845339c1f927ea110abe01",
  "bytes": 2200
 },
 {
  "path": "小說/灰幕城/原著精讀/十日終焉/依SHA256無損拆分.py",
  "blob": "15c9e51da1ad631163425aa7d1857e05a1b95c2e",
  "bytes": 5174
 },
 {
  "path": "小說/灰幕城/原著精讀/十日終焉/驗證完整性.py",
  "blob": "b3bd17ac95be7872c1640cdee7b9247df6959c2f",
  "bytes": 502
 },
 {
  "path": "小說/理惠/來源與校對/檔案校驗碼.sha256",
  "blob": "5dc49533c6fdae0a4881672a593fa1b0cdc3949a",
  "bytes": 73328
 },
 {
  "path": "小說/理惠/圖庫/檔案校驗碼.sha256",
  "blob": "f7f745961c4cb8a1a94f59b34fd30fb3bfdc90fa",
  "bytes": 18775
 },
 {
  "path": "小說/理惠/維護工具/同步成人圖像細節.mjs",
  "blob": "bbd6095d560ca7a3ec808d616410a04cfd0ae406",
  "bytes": 9046
 },
 {
  "path": "小說/理惠/維護工具/更新檔案校驗碼.ps1",
  "blob": "e101dc64c31677026cc5e535f23d8f9467be0bb1",
  "bytes": 649
 },
 {
  "path": "小說/理惠/維護工具/檢查中文檔名與連結.py",
  "blob": "7d030129b7076062431298ba874c4eec4161ed9f",
  "bytes": 2661
 },
 {
  "path": "小說/理惠/維護工具/檢查原圖可讀取.py",
  "blob": "a722bff6ee7328453a2f99720a2a78c343024dc1",
  "bytes": 945
 },
 {
  "path": "小說/理惠/維護工具/檢查圖片與解讀.ps1",
  "blob": "9a066a996413f35193bd8b9fdb30fc552db2a46b",
  "bytes": 4781
 },
 {
  "path": "小說/理惠/維護工具/檢查完整正文與狀態.mjs",
  "blob": "c449bd6b8927cd05498bfd44fe63f61e28dc89cb",
  "bytes": 6614
 },
 {
  "path": "小說/理惠/維護工具/檢查對話與圖庫.ps1",
  "blob": "c8039e06996c32c2491ed4436bda8354ea6d2fb0",
  "bytes": 3003
 },
 {
  "path": "小說/理惠/維護工具/檢查成人圖像細節.mjs",
  "blob": "fed37e5befe77f94df7b495510dbb10a522595c2",
  "bytes": 5910
 },
 {
  "path": "小說/理惠/維護工具/檢查正式篇章唯一性.mjs",
  "blob": "889d7f4a4a1cec3b8332a912c7ea4f1137940234",
  "bytes": 3228
 },
 {
  "path": "小說/理惠/維護工具/檢查正文嵌圖.py",
  "blob": "a0afb6f305b4cb3ef04806c6b21754783e765fbc",
  "bytes": 3493
 },
 {
  "path": "小說/理惠/維護工具/測試正式篇章唯一性.mjs",
  "blob": "d3740b7e0f5708d5123c88bb31d5e0b0c28ba359",
  "bytes": 2404
 },
 {
  "path": "小說/理惠/維護工具/重建圖片索引.ps1",
  "blob": "df65f76a65c82a75a8c246565458fe4ce00c6b9b",
  "bytes": 15469
 }
]);
function v6PreparedMirrorPolicy(input){
 const r=v6ValidateMirrorReview(input);
 return r.policy.map(p=>({...p,preparedReview:true,excludePaths:V6_REVIEW46_EXCLUDED_PATHS.filter(x=>x.startsWith(p.prefix+"/")),...(r.head===V6_REVIEW47_RAW_HEAD&&r.tree===V6_REVIEW47_RAW_TREE?{exactRaw:V6_REVIEW47_EXACT_RAW.filter(x=>x.path.startsWith(p.prefix+"/"))}:{})}));
}
function v6ReviewTreeCheck(input,tree){
 const r=v6ValidateMirrorReview(input);
 if(tree?.sha!==r.tree)throw Error("V6_REVIEW_TREE_PIN");
 const plan=v6AutomaticMirrorJobs(tree,r.policy,20*1024*1024);
 if(plan.jobs.length!==r.eligible||plan.held!==r.held||plan.jobs.reduce((s,j)=>s+j.autoMirrorSize,0)!==r.eligibleBytes)throw Error("V6_REVIEW_TREE_COUNTS");
 if(r.head===V6_REVIEW47_RAW_HEAD&&r.tree===V6_REVIEW47_RAW_TREE){
  const rows=new Map(tree.tree.map(e=>[e.path,e])),policy=v6PreparedMirrorPolicy(input),expanded=v6AutomaticMirrorJobs(tree,policy,20*1024*1024),by=new Map(expanded.jobs.map(j=>[j.path,j]));
  for(const x of V6_REVIEW47_EXACT_RAW){const e=rows.get(x.path),j=by.get(x.path);if(!e||e.sha!==x.blob||e.size!==x.bytes||!j||j.mime!=="application/octet-stream"||j.autoMirrorBlob!==x.blob)throw Error("V6_REVIEW47_RAW_PIN");}
 }
 return plan;
}
function v6ReviewedMirrorCapacity(input,reviewedTree,currentTree,head,quota){
 v6ReviewTreeCheck(input,reviewedTree);
 const review=v6ValidateMirrorReview(input),policy=v6PreparedMirrorPolicy(input),p=v6AutomaticMirrorJobs(currentTree,policy,20*1024*1024),cap=v6FreshCapacityPlan(currentTree,head,quota);
 return {...cap,eligible:p.jobs.length,held:p.held,eligibleBytes:p.jobs.reduce((s,j)=>s+j.autoMirrorSize,0),policy,reviewedHead:review.head,reviewedTree:review.tree};
}
function v6ReadReviewCarrier(S,io,root,pin,approved){
 const same=(a,b)=>S.canonical(a)===S.canonical(b),F="application/vnd.google-apps.folder";
 if(approved!==true||!v6SharedFileId(root)||!io.current())throw Error("V6_REVIEW_CARRIER_APPROVAL");
 const seen=new Set([root]),witness=[];let parent=root;
 for(const [n,name] of [...pin.chain,pin.name].entries()){
  const last=n===pin.chain.length,page=io.children(parent,last?null:name);
  if(!page||page.incompleteSearch===true||page.nextPageToken||!Array.isArray(page.files)||page.files.length!==1||page.files[0].name!==name||!v6SharedFileId(page.files[0].id)||seen.has(page.files[0].id))throw Error("V6_REVIEW_CARRIER_AMBIGUOUS");
  const id=page.files[0].id,m=io.meta(id);
  if(!m||m.id!==id||m.name!==name||m.mimeType!==(last?"text/plain":F)||!same(m.parents,[parent])||m.ownedByMe!==true||m.shared!==false||m.trashed!==false||m.driveId||typeof m.version!=="string"||!/^[0-9]{1,40}$/.test(m.version)||!io.ownerOnly(id))throw Error("V6_REVIEW_CARRIER_PRIVATE");
  if(last&&(String(m.size)!==String(pin.bytes)||m.sha256Checksum!==pin.digest))throw Error("V6_REVIEW_CARRIER_PIN");
  witness.push({m,id,parent,name,last});seen.add(id);parent=id;
 }
 const last=witness.at(-1),raw=io.read(last.id);
 if(!raw||typeof raw.text!=="string"||raw.bytes!==pin.bytes||raw.digest!==pin.digest||io.digest(raw.text)!==pin.digest)throw Error("V6_REVIEW_CARRIER_BYTES");
 const x=JSON.parse(raw.text);
 if(!x||x.ownerApproved!==false||x.rootId!==root||x.gitCommit!==pin.head||x.sources?.length!==pin.sources||x.mirrorReview?.tree!==pin.tree||x.carrier!==undefined)throw Error("V6_REVIEW_CARRIER_INPUT");
 v6ValidateMirrorReview(x);v6CompileInstalledPrivateDraft(createRuleCore(),createV6FormatPolicy(),x);
 for(const w of witness){const page=io.children(w.parent,w.last?null:w.name);if(!page||page.incompleteSearch===true||page.nextPageToken||page.files?.length!==1||page.files[0].id!==w.id||page.files[0].name!==w.name||!same(io.meta(w.id),w.m)||!io.ownerOnly(w.id))throw Error("V6_REVIEW_CARRIER_CHANGED");}
 if(!io.current())throw Error("V6_REVIEW_CARRIER_CHANGED");
 return {...x,ownerApproved:true,carrier:{fileId:last.id,folderId:last.parent,bytes:pin.bytes,digest:pin.digest}};
}
function v6SupplyReviewCarrier(S,io,root,pin){
 const same=(a,b)=>S.canonical(a)===S.canonical(b),before=io.input(),next=v6ReadReviewCarrier(S,io,root,pin,true);
 if(before&&!same(before,next))throw Error("V6_REVIEW_CARRIER_CONFLICT");
 if(!io.current()||!same(io.input(),before))throw Error("V6_REVIEW_CARRIER_CHANGED");
 if(!before)io.save(next);
 if(!same(io.input(),next))throw Error("V6_REVIEW_CARRIER_READBACK");
 return {status:"PRIVATE_REVIEW_INPUT_READY_DISABLED",overall:"PARTIAL",activated:false,sourceCount:next.sources.length,scopeCount:next.mirrorReview.policy.length};
}
function novelV6ReviewCarrierIO_(current,p,inputKey){
 const digest=bytes=>Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,bytes).map(n=>((n+256)%256).toString(16).padStart(2,"0")).join("");
 return {current,input:()=>JSON.parse(p.getProperty(inputKey)||"null"),save:x=>{const s=JSON.stringify(x);if(Utilities.newBlob(s).getBytes().length>8500)throw Error("V6_REVIEW_PROPERTY_SIZE");p.setProperty(inputKey,s);},digest:s=>digest(Utilities.newBlob(s,"text/plain").getBytes()),meta:id=>novelV5Call_("drive",()=>Drive.Files.get(id,{fields:"id,name,mimeType,parents,version,size,sha256Checksum,ownedByMe,shared,trashed,driveId",supportsAllDrives:true})),ownerOnly:id=>{const r=novelV5Call_("drive",()=>Drive.Permissions.list(id,{fields:"nextPageToken,permissions(type,role)",supportsAllDrives:true}));return !r.nextPageToken&&r.permissions?.length===1&&r.permissions[0].type==="user"&&r.permissions[0].role==="owner";},children:(id,name)=>novelV5Call_("drive",()=>Drive.Files.list({q:"'"+id+"' in parents and trashed = false"+(name===null?"":" and name = '"+name.replace(/\\/g,"\\\\").replace(/'/g,"\\'")+"'"),pageSize:2,fields:"nextPageToken,incompleteSearch,files(id,name)",spaces:"drive"})),read:id=>{const b=novelV5Call_("blob",()=>DriveApp.getFileById(id).getBlob()),bytes=b.getBytes();return {text:b.getDataAsString("UTF-8"),bytes:bytes.length,digest:digest(bytes)};}};
}
function novelV6LoadReviewedPrivateInput(){
 const p=PropertiesService.getScriptProperties(),S=NovelV5Store,writer=ScriptApp.getScriptId(),key="NOVEL_V6_PRIVATE_REVIEW_INPUT",retry="NOVEL_V6_REVIEW_CARRIER_RETRY",idle=()=>!ScriptApp.getProjectTriggers().length&&!p.getProperty("NOVEL_V6_RUNTIME_HEALTH");
 if(!idle()||novelV5ActiveBudget_)throw Error("V6_REVIEW_NOT_IDLE");
 const h=novelV6ImportInstalledFreshHistory();if(h.status!=="INSTALL_FRESH_HISTORY_READY_DISABLED")return {status:"PRIVATE_REVIEW_HISTORY_REQUIRED",activated:false,overall:"PARTIAL"};
 const lock=LockService.getScriptLock();if(!lock.tryLock(5000))throw Error("V6_REVIEW_BUSY");
 const budget=NovelV5Budget.create(()=>Date.now(),()=>p.getProperty(retry),t=>p.setProperty(retry,String(t)),{ms:75000,fetch:20,drive:100,blob:10});novelV5ActiveBudget_=budget;
 try{
  const names=["NOVEL_V6_RUNTIME_CONFIG","NOVEL_RULE_INVENTORY_CONFIG","NOVEL_V6_RUNTIME_JOBS_BINDING","NOVEL_V6_ROUTE_TABLE_BINDING","NOVEL_V6_SCOPE_POLICY_BINDING","NOVEL_V6_INSTALL_STATE","NOVEL_V6_BOOTSTRAP_PROGRESS","NOVEL_V6_NATIVE_SETUP_PROGRESS","NOVEL_V6_READING_SETUP_PROGRESS","NOVEL_V6_LEGACY_INDEX_BINDING"],raw=names.map(k=>p.getProperty(k)),x=raw.map(v=>JSON.parse(v||"null")),setup={config:x[0],inventory:x[1],controls:{jobs:x[2],route:x[3],scope:x[4]}},root=()=>novelV5Call_("drive",()=>Drive.Files.get("root",{fields:"id"})).id,digest=s=>Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,s,Utilities.Charset.UTF_8).map(n=>((n+256)%256).toString(16).padStart(2,"0")).join(""),plan=v6InstallAcceptancePlan(S,setup,x[5],{base:x[6],native:x[7],reading:x[8]},digest,writer,root());
  const current=()=>idle()&&names.every((k,i)=>p.getProperty(k)===raw[i])&&root()===plan.root;
  return v6SupplyReviewCarrier(S,novelV6ReviewCarrierIO_(current,p,key),plan.root,V6_REVIEW46_PIN);
 }catch(e){return {status:e?.v5Deferred?"PRIVATE_REVIEW_DEFERRED":"PRIVATE_REVIEW_CARRIER_REVIEW",reason:/^V6_REVIEW_[A-Z_]+$/.test(e?.message||"")?e.message:"PRIVATE_REVIEW_REQUIRED",activated:false,overall:"PARTIAL"};}
 finally{novelV5ActiveBudget_=null;lock.releaseLock();}
}
function novelV6InstallPreparedPrivateMigration(){
 const p=PropertiesService.getScriptProperties();
 let r=novelV6InstallFreshMigration();
 if(r.status==="INSTALL_FRESH_HISTORY_READY_DISABLED"){
  if(!p.getProperty("NOVEL_V6_PRIVATE_REVIEW_INPUT"))r=novelV6LoadReviewedPrivateInput();
  else r=novelV6InstallReviewedPrivateControls();
 }
 console.log(JSON.stringify(r));return r;
}
/* Capacity credit is a quota diagnostic, not completion evidence.
 * Use the already byte-readback-verified immutable receipt plus current
 * provider checksum, size, quota usage, version, owner and parent chain.
 * Unknown or stale items get zero credit. The full raw reserve is retained. */
function v6CapacityCredit(jobs,receipts,live,b){
 const add=(a,z)=>{if(!Number.isSafeInteger(a)||a<0||!Number.isSafeInteger(z)||z<0||!Number.isSafeInteger(a+z))throw Error("V6_CAPACITY_SUM");return a+z;};
 const hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),num=x=>typeof x==="string"&&/^[0-9]+$/.test(x)&&Number.isSafeInteger(Number(x))?Number(x):null,F="application/vnd.google-apps.folder";
 if(!Array.isArray(jobs)||!Array.isArray(receipts)||!Array.isArray(live)||!b||!Array.isArray(b.anchor)||!b.anchor.length||b.anchor.at(-1).id!==b.mirrorId)throw Error("V6_CAPACITY_CREDIT_INPUT");
 const candidates=new Map(),rows=new Map(),names=new Map(),seenPath=new Set(),seenId=new Set(),badPath=new Set(),badId=new Set();
 for(const j of jobs){if(candidates.has(j.path))throw Error("V6_CAPACITY_DUPLICATE_JOB");candidates.set(j.path,j);}
 for(const m of live){if(!m||typeof m.id!=="string"||rows.has(m.id))throw Error("V6_CAPACITY_DUPLICATE_METADATA");rows.set(m.id,m);if(m.parents?.length===1){const k=JSON.stringify([m.parents[0],m.name]);names.set(k,(names.get(k)||0)+1);}}
 for(const r of receipts){if(seenPath.has(r.path))badPath.add(r.path);if(seenId.has(r.id))badId.add(r.id);seenPath.add(r.path);seenId.add(r.id);}
 const owner=m=>m&&m.ownedByMe===true&&m.shared===false&&m.trashed===false&&!m.driveId&&Array.isArray(m.parents)&&m.parents.length===1&&Array.isArray(m.permissions)&&m.permissions.length===1&&m.permissions[0].type==="user"&&m.permissions[0].role==="owner";
 let anchorParent=b.rootId;
 for(const x of b.anchor){const m=rows.get(x.id);if(!owner(m)||m.mimeType!==F||m.name!==x.name||m.parents[0]!==anchorParent||names.get(JSON.stringify([anchorParent,x.name]))!==1)return {verifiedBytes:0,verifiedPaths:0};anchorParent=x.id;}
 const belongs=(m,path)=>{
  const parts=path.split("/"),seen=new Set();if(parts.shift()!=="小說"||parts.length<2)return false;
  for(let i=parts.length-1;i>=0;i--){
   if(!owner(m)||seen.has(m.id)||m.name!==parts[i]||m.appProperties?.novelV6Writer!==b.writerId||!hex(m.appProperties?.novelV6Placement)||names.get(JSON.stringify([m.parents[0],m.name]))!==1||i<parts.length-1&&m.mimeType!==F)return false;
   seen.add(m.id);const parent=m.parents[0];
   if(i===0)return parent===b.mirrorId;
   m=rows.get(parent);
  }return false;
 };
 let bytes=0,count=0;
 for(const r of receipts){
  const j=candidates.get(r.path),m=rows.get(r.id);
  if(!j||badPath.has(r.path)||badId.has(r.id)||r.kind!=="MIRROR_PATH_OBSERVED"||r.blob!==j.autoMirrorBlob||r.bytes!==j.autoMirrorSize||!hex(r.sha256)||!owner(m)||m.mimeType!==j.mime||m.version!==r.version||m.parents[0]!==r.parentId||m.sha256Checksum!==r.sha256||num(m.size)!==r.bytes||num(m.quotaBytesUsed)===null||num(m.quotaBytesUsed)<r.bytes||!belongs(m,r.path))continue;
  bytes=add(bytes,r.bytes);count++;
 }
 return {verifiedBytes:bytes,verifiedPaths:count};
}
function v6CapacityAfterCredit(cap,credit){
 if(!Number.isSafeInteger(credit?.verifiedBytes)||credit.verifiedBytes<0||credit.verifiedBytes>cap.eligibleBytes||!Number.isSafeInteger(credit.verifiedPaths)||credit.verifiedPaths<0||credit.verifiedPaths>cap.eligible)throw Error("V6_CAPACITY_CREDIT_RANGE");
 const remainingBytes=cap.rawBytes-credit.verifiedBytes,plannedBytes=remainingBytes+cap.reserveBytes;
 return {...cap,...credit,remainingBytes,plannedBytes,status:cap.freeBytes===null?"CAPACITY_UNKNOWN":cap.freeBytes<plannedBytes?"CAPACITY_REVIEW":"CAPACITY_BASELINE_SUFFICIENT",otherPreservationBytes:null,capacityCreditAuthority:"CURRENT_PROVIDER_METADATA_AND_PRIOR_RAW_RECEIPT_ONLY"};
}
function novelV6CapacityCredit_(cfg,policy,tree,current){
 const b=cfg.bindings.placement,writer=ScriptApp.getScriptId(),S=NovelV5Store;
 if(b.writerId!==writer||b.isolated!==true||b.rootId!==cfg.bindings.transfer.rootId||!current())throw Error("V6_CAPACITY_CREDIT_BINDING");
 const j=buildV6PlacementJournal(S,novelV5PrivateIO_(b.journalFolderId,writer),b),fields="id,name,mimeType,parents,version,size,sha256Checksum,quotaBytesUsed,ownedByMe,shared,trashed,driveId,permissions(type,role),appProperties";
 return j.lock(()=>{
  const receipts=j.mirrorCapacityReceipts(),jobs=v6AutomaticMirrorJobs(tree,policy,cfg.bindings.git.maxBytes).jobs;
  if(!receipts.length)return {verifiedBytes:0,verifiedPaths:0};
  const q="'me' in owners and trashed = false and appProperties has { key='novelV6Writer' and value='"+writer+"' }",rows=[],tokens=new Set();
  if(!/^[A-Za-z0-9_-]{1,180}$/.test(writer))throw Error("V6_CAPACITY_WRITER");
  let token=null,complete=false;
  for(let i=0;i<100;i++){
   const page=novelV5Call_("drive",()=>Drive.Files.list({q,corpora:"user",spaces:"drive",includeItemsFromAllDrives:false,pageSize:1000,fields:"nextPageToken,incompleteSearch,files("+fields+")",...(token?{pageToken:token}:{})}));
   if(!page||page.incompleteSearch===true||!Array.isArray(page.files))throw Error("V6_CAPACITY_LIST_INCOMPLETE");
   rows.push(...page.files);if(rows.length>100000)throw Error("V6_CAPACITY_LIST_LIMIT");
   if(!page.nextPageToken){complete=true;break;}
   if(typeof page.nextPageToken!=="string"||tokens.has(page.nextPageToken))throw Error("V6_CAPACITY_LIST_CURSOR");
   token=page.nextPageToken;tokens.add(token);
  }
  if(!complete||!current())throw Error("V6_CAPACITY_LIST_INCOMPLETE");
  // The installation anchor is tagged too; independently read it and require
  // the exact same metadata as the complete list before issuing any credit.
  for(const x of b.anchor){
   const m=novelV5Call_("drive",()=>Drive.Files.get(x.id,{fields,supportsAllDrives:true})),old=rows.find(v=>v.id===x.id);
   if(!old||S.canonical(old)!==S.canonical(m))return {verifiedBytes:0,verifiedPaths:0};
  }
  const result=v6CapacityCredit(jobs,receipts,rows,b);
  if(!current())throw Error("V6_CAPACITY_CREDIT_CHANGED");
  return result;
 });
}
function testV6CapacityCredit(){
 const t=[],ok=(n,v)=>{if(!v)throw Error(n);t.push(n);},fail=f=>{try{f();return false;}catch(e){return true;}},H="a".repeat(64),G="b".repeat(40),F="application/vnd.google-apps.folder",b={writerId:"writer",rootId:"root",mirrorId:"mirror",anchor:[{id:"isolated",name:"isolated"},{id:"mirror",name:"小說"}]},owner={ownedByMe:true,shared:false,trashed:false,permissions:[{type:"user",role:"owner"}]},folder=(id,name,p)=>({id,name,mimeType:F,parents:[p],...owner,appProperties:{novelV6Writer:"writer",novelV6Placement:H}}),path="小說/P/a.txt",jobs=[{path,mime:"text/plain",autoMirrorBlob:G,autoMirrorSize:100}],r={kind:"MIRROR_PATH_OBSERVED",path,id:"file",parentId:"p",version:"1",blob:G,sha256:H,bytes:100},f={id:"file",name:"a.txt",mimeType:"text/plain",parents:["p"],version:"1",size:"100",quotaBytesUsed:"100",sha256Checksum:H,...owner,appProperties:{novelV6Writer:"writer",novelV6Placement:H}},rows=[folder("isolated","isolated","root"),folder("mirror","小說","isolated"),folder("p","P","mirror"),f],run=(rs=[r],ls=rows,js=jobs)=>v6CapacityCredit(js,rs,ls,b),change=(x)=>[...rows.slice(0,3),{...f,...x}];
 ok("current exact quota witness credited",run().verifiedBytes===100&&run().verifiedPaths===1);
 ok("historical without live file not credited",run([r],rows.slice(0,3)).verifiedBytes===0);
 ok("wrong SHA256 not credited",run([r],change({sha256Checksum:"c".repeat(64)})).verifiedBytes===0);
 ok("wrong size not credited",run([r],change({size:"99"})).verifiedBytes===0);
 ok("changed version not credited",run([r],change({version:"2"})).verifiedBytes===0);
 ok("changed parent not credited",run([r],change({parents:["other"]})).verifiedBytes===0);
 ok("changed MIME not credited",run([r],change({mimeType:"application/octet-stream"})).verifiedBytes===0);
 ok("unknown quota allocation not credited",run([r],change({quotaBytesUsed:undefined})).verifiedBytes===0);
 ok("insufficient quota allocation not credited",run([r],change({quotaBytesUsed:"99"})).verifiedBytes===0);
 ok("shared file not credited",run([r],change({shared:true})).verifiedBytes===0);
 ok("incomplete ACL not credited",run([r],change({permissions:undefined})).verifiedBytes===0);
 ok("wrong writer not credited",run([r],change({appProperties:{novelV6Writer:"other",novelV6Placement:H}})).verifiedBytes===0);
 ok("duplicate tagged sibling not credited",run([r],[...rows,{...f,id:"duplicate"}]).verifiedBytes===0);
 ok("duplicate file metadata rejected",fail(()=>run([r],[...rows,f])));
 ok("duplicate historical path not credited",run([r,{...r,id:"other"}]).verifiedBytes===0);
 ok("same object across two paths not credited",run([r,{...r,path:"小說/P/b.txt"}]).verifiedBytes===0);
 ok("wrong source blob not credited",run([{...r,blob:"c".repeat(40)}]).verifiedBytes===0);
 ok("bad ancestor permission not credited",run([r],[rows[0],rows[1],{...rows[2],shared:true},f]).verifiedBytes===0);
 ok("different root path anchor not credited",run([r],[{...rows[0],parents:["other"]},...rows.slice(1)]).verifiedBytes===0);
 const cap={eligible:1,eligibleBytes:100,rawBytes:120,reserveBytes:1000,freeBytes:1050};
 ok("credit reduces raw remainder but not held bytes or reserve",v6CapacityAfterCredit(cap,run()).remainingBytes===20&&v6CapacityAfterCredit(cap,run()).plannedBytes===1020);
 ok("known quota may recover baseline",v6CapacityAfterCredit(cap,run()).status==="CAPACITY_BASELINE_SUFFICIENT");
 ok("unknown quota stays held",v6CapacityAfterCredit({...cap,freeBytes:null},run()).status==="CAPACITY_UNKNOWN");
 ok("no credit remains held",v6CapacityAfterCredit(cap,{verifiedBytes:0,verifiedPaths:0}).status==="CAPACITY_REVIEW");
 ok("overcredit rejected",fail(()=>v6CapacityAfterCredit(cap,{verifiedBytes:101,verifiedPaths:1})));
 return t;
}
function testV6ExactRawScope(){
 const t=[],ok=(n,v)=>{if(!v)throw Error(n);t.push(n);},fail=f=>{try{f();return false;}catch(e){return true;}},g="a".repeat(40),p="小說/P/a.svg",r={path:p,blob:g,bytes:10},scope={prefix:"小說/P",privateMirrorApproved:true,versionArchiveApproved:true,extensions:["txt"],preparedReview:true,exactRaw:[r]},entry={path:p,type:"blob",mode:"100644",sha:g,size:10},resolve=(e=entry,policy=[scope])=>v6MirrorScopeJob(e.path,policy,1024,e);
 ok("fixed SVG bytes are inert raw",resolve().mime==="application/octet-stream");
 ok("future special revision held",resolve({...entry,sha:"b".repeat(40)})===null);
 ok("future special path held",resolve({...entry,path:"小說/P/new.svg"})===null);
 ok("wrong size held",resolve({...entry,size:11})===null);
 ok("symlink held",resolve({...entry,mode:"120000"})===null);
 ok("ordinary approved text unaffected",resolve({...entry,path:"小說/P/new.txt"}).mime==="text/plain");
 ok("unreviewed exact grant rejected",fail(()=>resolve(entry,[{...scope,preparedReview:undefined}])));
 ok("cross-project grant rejected",fail(()=>resolve(entry,[{...scope,exactRaw:[{...r,path:"小說/Q/a.svg"}]}])));
 ok("hidden path grant rejected",fail(()=>resolve(entry,[{...scope,exactRaw:[{...r,path:"小說/P/.hidden.svg"}]}])));
 ok("history guard remains intact",fail(()=>resolve(entry,[{...scope,exactRaw:[{...r,path:"小說/P/99_歷史版本/a.svg"}]}])));
 ok("exclusion collision rejected",fail(()=>resolve(entry,[{...scope,excludePaths:[p]}])));
 ok("duplicate exact grant rejected",fail(()=>resolve(entry,[{...scope,exactRaw:[r,r]}])));
 ok("unsupported exact type rejected",fail(()=>resolve(entry,[{...scope,exactRaw:[{...r,path:"小說/P/a.exe"}]}])));
 return t;
}

function novelV6ReviewedMirrorPreflight_(props){
 const input=JSON.parse(props.getProperty("NOVEL_V6_PRIVATE_REVIEW_INPUT")||"null"),w=v6EffectivePrivateControl(props,"NOVEL_V6_RUNTIME_JOBS_BINDING",ScriptApp.getScriptId());
 if(!input||input.ownerApproved!==true||!input.carrier||input.carrier.digest!==V6_REVIEW46_PIN.digest||!w.active||!w.current()||!w.active.reviewCarrier||NovelV5Store.canonical(w.active.reviewCarrier)!==NovelV5Store.canonical(input.carrier))throw Error("V6_REVIEW_ACTIVE_REQUIRED");
 const r=v6ValidateMirrorReview(input),head=nsGh_("/git/ref/heads/main").object.sha,c=nsGh_("/git/commits/"+head),rc=head===r.head?c:nsGh_("/git/commits/"+r.head);
 if(c.sha!==head||rc.sha!==r.head||rc.tree?.sha!==r.tree)throw Error("V6_REVIEW_GIT_PIN");
 const tree=nsGh_("/git/trees/"+c.tree.sha+"?recursive=1"),reviewed=head===r.head?tree:nsGh_("/git/trees/"+r.tree+"?recursive=1"),quota=novelV5Call_("drive",()=>Drive.About.get({fields:"storageQuota"})).storageQuota;
 if(tree.sha!==c.tree.sha||nsGh_("/git/ref/heads/main").object.sha!==head||!w.current())throw Error("V6_REVIEW_HEAD_CHANGED");
 let cap=v6ReviewedMirrorCapacity(input,reviewed,tree,head,quota);
 const raw=props.getProperty("NOVEL_V6_RUNTIME_CONFIG"),current=()=>w.current()&&props.getProperty("NOVEL_V6_RUNTIME_CONFIG")===raw,margin=raw?JSON.parse(raw).privatePreservationMarginBytes:undefined;
 // Only pay for the complete credit scan when the old conservative gate
 // would stop. A failed scan cannot lower the original capacity requirement.
 let credit={verifiedBytes:0,verifiedPaths:0};
 if(v6ApplyPreservationMargin49(cap,margin).status==="CAPACITY_REVIEW"&&raw){
  const cfg=JSON.parse(raw);
  credit=novelV6CapacityCredit_(cfg,cap.policy,tree,current);
  const latest=novelV5Call_("drive",()=>Drive.About.get({fields:"storageQuota"})).storageQuota;
  cap=v6ReviewedMirrorCapacity(input,reviewed,tree,head,latest);
 }
 if(!current()||nsGh_("/git/ref/heads/main").object.sha!==head)throw Error("V6_REVIEW_HEAD_CHANGED");
 cap=v6CapacityAfterCredit(cap,credit);
 return {...v6ApplyPreservationMargin49(cap,margin),controlDigest:w.binding.digest};
}
function novelV6PreviewReviewedMirror(){
 const p=PropertiesService.getScriptProperties(),retry="NOVEL_V6_REVIEW_CAPACITY_RETRY";if(novelV5ActiveBudget_)throw Error("V6_REVIEW_BUSY");
 const budget=NovelV5Budget.create(()=>Date.now(),()=>p.getProperty(retry),t=>p.setProperty(retry,String(t)),{ms:75000,fetch:30,drive:150,blob:60});novelV5ActiveBudget_=budget;
 try{const {policy,controlDigest,...out}=novelV6ReviewedMirrorPreflight_(p);return out;}
 catch(e){return {status:e?.v5Deferred?"CAPACITY_DEFERRED":"CAPACITY_REVIEW",activated:false,overall:"PARTIAL"};}
 finally{novelV5ActiveBudget_=null;}
}
function testV6ReviewCarrier(S){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n);},fail=f=>{try{f();return false;}catch(e){return true;}},h="a".repeat(40),tree={sha:"b".repeat(40),truncated:false,tree:[{type:"blob",mode:"100644",path:"小說/P/a.txt",sha:h,size:10},{type:"blob",mode:"100644",path:"小說/Q/b.txt",sha:h,size:20}]},policy=[{prefix:"小說/P",privateMirrorApproved:true,versionArchiveApproved:true,extensions:["txt"]}],r={schema:1,authority:"PRIVATE_MIRROR_REVIEW_DRAFT",head:h,tree:tree.sha,eligible:1,held:1,eligibleBytes:10,policy},input={schema:1,authority:"PRIVATE_REVIEW_DRAFT",ownerApproved:false,rootId:"root",gitCommit:h,routes:{schema:1,revision:1,rules:[]},jobs:{schema:1,ownerApproved:true,revision:1,jobs:[]},sources:[{id:"doc1",key:"r1",parentId:"root",name:"未定稿",mime:"application/vnd.google-apps.document",privateOwnerVerified:true,shared:false,reviewed:true,project:"P",projectId:"p",lineId:"noncanon",relativeFolder:["Drive來源保全_非正史"],leaf:"draft.txt",exportGitBlob:h,exportBytes:25,modifiedAt:"2026-12-12T00:00:00Z"}],mirrorReview:r},str=JSON.stringify(input),pin={chain:["db","maintenance","review"],name:"review.txt",bytes:1000,digest:"c".repeat(64),head:h,tree:tree.sha,sources:1};
 function fixture(){const f={live:true,input:null,saves:0,rows:[],raw:{text:str,bytes:pin.bytes,digest:pin.digest}};let parent="root";[...pin.chain,pin.name].forEach((name,i)=>{const id="id"+i;f.rows.push({id,name,parents:[parent],mimeType:i===3?"text/plain":"application/vnd.google-apps.folder",version:"1",ownedByMe:true,shared:false,trashed:false,...(i===3?{size:String(pin.bytes),sha256Checksum:pin.digest}:{})});parent=id;});const io={current:()=>f.live,input:()=>f.input,save:v=>{f.input=v;f.saves++;},digest:()=>pin.digest,read:()=>f.raw,meta:k=>({...f.rows.find(x=>x.id===k)}),ownerOnly:()=>true,children:(id,name)=>({files:f.rows.filter(x=>x.parents[0]===id&&(name===null||x.name===name)).map(x=>({id:x.id,name:x.name}))})};f.io=io;f.run=()=>v6SupplyReviewCarrier(S,io,"root",pin);return f;}
 let f=fixture();ok("explicit owner entry installs pinned private input only",f.run().status==="PRIVATE_REVIEW_INPUT_READY_DISABLED"&&f.input.ownerApproved===true&&f.input.carrier.folderId==="id2"&&f.saves===1);ok("rerun no rewrite",f.run().status==="PRIVATE_REVIEW_INPUT_READY_DISABLED"&&f.saves===1);
 f=fixture();ok("no approval rejected",fail(()=>v6ReadReviewCarrier(S,f.io,"root",pin,false))&&!f.input);
 f=fixture();f.rows[2].shared=true;ok("shared review ancestor rejected",fail(f.run)&&!f.input);
 f=fixture();f.rows.push({...f.rows[3],id:"extra",name:"extra"});ok("non-singleton rejected",fail(f.run));
 f=fixture();f.raw={...f.raw,digest:"d".repeat(64)};ok("changed raw pin blocked",fail(f.run)&&!f.input);
 f=fixture();f.raw={...f.raw,text:JSON.stringify({...input,ownerApproved:true})};ok("carrier cannot preapprove itself",fail(f.run));
 f=fixture();f.run();f.input={...f.input,gitCommit:"d".repeat(40)};ok("different installed input held",fail(f.run)&&f.saves===1);
 ok("fixed reviewed tree reproduces exact plan",v6ReviewTreeCheck(input,tree).jobs.length===1);
 ok("mismatched tree counts or wrong commit refused",fail(()=>v6ReviewTreeCheck({...input,mirrorReview:{...r,eligible:2}},tree))&&fail(()=>v6ValidateMirrorReview({...input,gitCommit:"f".repeat(40)})));
 ok("non-project or ambiguous scope refused",fail(()=>v6ValidateMirrorReview({...input,mirrorReview:{...r,policy:[{...policy[0],prefix:"小說/P/child"}]}}))&&fail(()=>v6ValidateMirrorReview({...input,mirrorReview:{...r,policy:[...policy,...policy]}})));
 const next={...tree,sha:"d".repeat(40),tree:[...tree.tree,{type:"blob",mode:"100644",path:"小說/P/new.txt",sha:h,size:30},{type:"blob",mode:"100644",path:"小說/New/new.txt",sha:h,size:10}]};let cap=v6ReviewedMirrorCapacity(input,tree,next,"e".repeat(40),{limit:"500000000",usage:"1"});
 ok("approved project additions included unknown project held",cap.eligible===2&&cap.held===2&&cap.eligibleBytes===40&&cap.status==="CAPACITY_BASELINE_SUFFICIENT");
 ok("unknown capacity not authorized",v6ReviewedMirrorCapacity(input,tree,next,h,{}).status==="CAPACITY_UNKNOWN");
 const derived={type:"blob",mode:"100644",path:"小說/P/05_Gemini_最新版閱讀分卷/new.txt",sha:h,size:30};ok("new derived reading is held in prepared policy",v6AutomaticMirrorJobs({...next,tree:[...next.tree,derived]},v6PreparedMirrorPolicy(input),1024).held===3);
 const original={type:"blob",mode:"100644",path:"小說/P/00_完整文字下載分冊/原典.txt",sha:h,size:30};ok("original text volumes are not excluded as derived archives",v6AutomaticMirrorJobs({...next,tree:[...next.tree,original]},v6PreparedMirrorPolicy(input),1024).jobs.length===3);
 const denied=[{...policy[0],excludePaths:["小說/P/a.txt"]}];ok("exact reviewed exclusion and cross-project rejection",v6AutomaticMirrorJobs(tree,denied,1024).jobs.length===0&&fail(()=>v6AutomaticMirrorJobs(tree,[{...policy[0],excludePaths:["小說/Q/b.txt"]}],1024)));
 return out;
}


/* 48: exact fixed Git history/control preservation, outside live mirror.
 * These nine reviewed entries are never routed to Canon or executed.
 * All physical work is owner-run, create-only and independently read back. */
const V6_FIXED_ARCHIVE_48=Object.freeze([
 {
  "path": "小說/00_總索引與交接/Drive回補與圖像核驗/核驗清冊/20261208_自動分類硬閘門與根目錄調查.md",
  "blob": "648322dccaab087001e9404cf58f349401c3df99",
  "bytes": 1682
 },
 {
  "path": "小說/README.md",
  "blob": "e798303441e8238f3f67251dee63fb5027ef892f",
  "bytes": 4306
 },
 {
  "path": "小說/全球劇變末世（芙蘭妮雅線）/重啟新版_Drive原文封存/歷史版本_20261202/004_第四章_地下獵場與第一個進化種.txt",
  "blob": "879689edff0d6d1c240174b53f4e4d70e177c448",
  "bytes": 25531
 },
 {
  "path": "小說/全球劇變末世（芙蘭妮雅線）/重啟新版_Drive原文封存/歷史版本_20261202/00_重啟設定總綱與章節規劃_v1.0.txt",
  "blob": "082ccfec3d4fd1350985e4b8e0324472e30fab9b",
  "bytes": 30942
 },
 {
  "path": "小說/全球劇變末世（芙蘭妮雅線）/重啟新版_Drive原文封存/歷史版本_20261202/01_暗線與狀態台帳__1qm_nKsxnpr5YhpOErFMqD1MZeowxAFnrEOmZYspD2gU.txt",
  "blob": "962bff2795f032e5eb67dadef23da980b5b86793",
  "bytes": 10075
 },
 {
  "path": "小說/巨構世界（法月懷造物）/AGENTS.md",
  "blob": "ce527cf2b3a34d3593bd686be9671e90ff0ddef5",
  "bytes": 29702
 },
 {
  "path": "小說/方九×莉雅（改寫線）/AGENTS.md",
  "blob": "94ea40229ccce02d7bc1ecde8d6ea5be9019431e",
  "bytes": 16229
 },
 {
  "path": "小說/理惠/.gitattributes",
  "blob": "5777336ea6c2b4027dcd5c4f567595f1dfa620e3",
  "bytes": 86
 },
 {
  "path": "小說/理惠/AGENTS.md",
  "blob": "9a8889d6e114ffb751eeba971394a5c0d95e110f",
  "bytes": 27306
 }
]);
const V6_FIXED_ARCHIVE_HEAD_48="885676cce2d880dbe4858975bedebf879fadcbf6";
const V6_FIXED_ARCHIVE_TREE_48="a2070feb3f866e46372335f3f1342cf8382a1c26";
function v6FixedArchive48Step(S,env,entries){
 const same=(a,b)=>S.canonical(a)===S.canonical(b),hex=x=>/^[a-f0-9]{64}$/.test(x||""),blob=x=>/^[a-f0-9]{40}$/.test(x||""),id=v6SharedFileId;
 if(!Array.isArray(entries)||entries.length!==9||new Set(entries.map(x=>x.path)).size!==entries.length||entries.some(x=>!x.path.startsWith("小說/")||!blob(x.blob)||!Number.isSafeInteger(x.bytes)||x.bytes<0||x.bytes>1024*1024)||!env.current())throw Error("V6_FIXED_ARCHIVE_INPUT");
 const pin=env.digest(S.canonical([env.writer,env.root,env.folder,entries])),name=(i)=>"NOVEL_V6_FIXED_ARCHIVE_48_"+String(i+1).padStart(2,"0")+"_"+entries[i].blob+".bin";
 let state=env.read();
 if(!state){state={schema:1,pin,next:0,rows:[]};env.write(state);}
 const validate=s=>s&&s.schema===1&&s.pin===pin&&Number.isSafeInteger(s.next)&&s.next>=0&&s.next<=entries.length&&Array.isArray(s.rows)&&(s.rows.length===s.next||s.next<entries.length&&s.rows.length===s.next+1)&&new Set(s.rows.map(r=>r.id)).size===s.rows.length&&s.rows.every((r,i)=>id(r.id)&&![env.root,env.folder].includes(r.id)&&r.name===name(i)&&r.blob===entries[i].blob&&r.bytes===entries[i].bytes&&hex(r.sha256)&&typeof r.version==="string"&&(i<s.next?/^[0-9]{1,40}$/.test(r.version):r.version===""));
 if(!validate(state)||state.finalSeal!==undefined&&(state.next!==entries.length||state.finalSeal!==env.digest(S.canonical([state.pin,state.rows])))||!env.current())throw Error("V6_FIXED_ARCHIVE_STATE");
 const stable=()=>env.current()&&same(env.read(),state);
 if(state.next===entries.length){
  for(let i=0;i<entries.length;i++)if(!stable()||env.verify(state.rows[i],entries[i])!==state.rows[i].version)throw Error("V6_FIXED_ARCHIVE_FINAL_READBACK");
  if(!stable())throw Error("V6_FIXED_ARCHIVE_CHANGED");
  if(state.finalSeal===undefined){const next={...state,finalSeal:env.digest(S.canonical([state.pin,state.rows]))};env.write(next);if(!same(env.read(),next))throw Error("V6_FIXED_ARCHIVE_FINAL_SEAL");}
  return {status:"FIXED_ARCHIVE_PRIVATE_VERIFIED",completed:state.next,total:entries.length,overall:"PARTIAL",activated:false};
 }
 const i=state.next,e=entries[i],bytes=env.source(e),sha=env.digestBytes(bytes);
 if(bytes.length!==e.bytes||env.gitBlob(bytes)!==e.blob||!hex(sha)||!stable())throw Error("V6_FIXED_ARCHIVE_SOURCE");
 let r=state.rows[i];
 if(!r){
  r={id:env.allocate(),name:name(i),blob:e.blob,bytes:e.bytes,sha256:sha,version:""};
  const next={...state,rows:[...state.rows,r]};if(!validate(next)||!stable())throw Error("V6_FIXED_ARCHIVE_ID");env.write(next);state=next;
 }
 if(r.sha256!==sha||!stable())throw Error("V6_FIXED_ARCHIVE_PIN");
 const found=env.lookup(r.name);
 if(!Array.isArray(found)||found.length>1||found.length===1&&found[0]!==r.id)throw Error("V6_FIXED_ARCHIVE_COLLISION");
 if(!found.length){if(env.exists(r.id)||!stable())throw Error("V6_FIXED_ARCHIVE_IDENTITY");env.create(r,bytes);}
 const version=env.verify(r,e);
 if(!/^[0-9]{1,40}$/.test(version||"")||!stable())throw Error("V6_FIXED_ARCHIVE_READBACK");
 const next={...state,next:i+1,rows:state.rows.map((x,k)=>k===i?{...x,version}:x)};
 if(!validate(next))throw Error("V6_FIXED_ARCHIVE_STATE");env.write(next);
 return {status:"FIXED_ARCHIVE_PRIVATE_PROGRESS",completed:next.next,total:entries.length,overall:"PARTIAL",activated:false};
}
function novelV6PreserveFixedGitArchive48(){
 const p=PropertiesService.getScriptProperties(),S=NovelV5Store,writer=ScriptApp.getScriptId(),key="NOVEL_V6_FIXED_ARCHIVE_48",cfgRaw=p.getProperty("NOVEL_V6_RUNTIME_CONFIG"),cfg=JSON.parse(cfgRaw||"null"),b=cfg?.bindings?.transfer;
 const idle=()=>!ScriptApp.getProjectTriggers().length&&!p.getProperty("NOVEL_V6_RUNTIME_HEALTH")&&p.getProperty("NOVEL_V6_RUNTIME_CONFIG")===cfgRaw;
 if(!b||b.writerId!==writer||cfg.enabled!==false||cfg.publicWritesEnabled!==false||!idle()||novelV5ActiveBudget_||!p.getProperty(V6_PRIVATE_CONTROL_ACTIVE))throw Error("V6_FIXED_ARCHIVE_NOT_IDLE");
 const l=LockService.getScriptLock();if(!l.tryLock(5000))throw Error("V6_FIXED_ARCHIVE_BUSY");
 const retry="NOVEL_V6_FIXED_ARCHIVE_RETRY",budget=NovelV5Budget.create(()=>Date.now(),()=>p.getProperty(retry),t=>p.setProperty(retry,String(t)),{ms:75000,fetch:40,drive:125,blob:30});novelV5ActiveBudget_=budget;
 try{
  const fields="id,name,mimeType,parents,version,size,sha256Checksum,ownedByMe,shared,trashed,driveId,appProperties,capabilities(canDownload)",dig=bytes=>Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,bytes).map(n=>((n+256)%256).toString(16).padStart(2,"0")).join(""),digest=s=>dig(Utilities.newBlob(s).getBytes()),same=(a,z)=>S.canonical(a)===S.canonical(z);
  const meta=id=>{try{return novelV5Call_("drive",()=>Drive.Files.get(id,{fields,supportsAllDrives:true}));}catch(e){if(e?.v5Deferred)throw e;if(/\b404\b|File not found/i.test(String(e?.message)))return null;throw e;}},ownerOnly=id=>{const a=novelV5Call_("drive",()=>Drive.Permissions.list(id,{fields:"nextPageToken,permissions(type,role)",supportsAllDrives:true}));return !a.nextPageToken&&a.permissions?.length===1&&a.permissions[0].type==="user"&&a.permissions[0].role==="owner";},priv=(m,id,parent,mime)=>m&&m.id===id&&m.mimeType===mime&&same(m.parents,[parent])&&m.ownedByMe===true&&m.shared===false&&m.trashed===false&&!m.driveId&&ownerOnly(id);
  const installation=JSON.parse(p.getProperty("NOVEL_V6_INSTALL_STATE")||"null"),plan=v6InstallPlan(S,installation,digest),rawSpec=v6InstallSpecs(writer,digest).findIndex(x=>x.key==="raw"),obj=v6InstallObject(S,installation,v6InstallSpecs(writer,digest),rawSpec,digest);
  if(!same(plan.ready.config,cfg)||obj.id!==b.folderId||obj.parentId!==b.rootId||novelV5Call_("drive",()=>Drive.Files.get("root",{fields:"id"})).id!==b.rootId)throw Error("V6_FIXED_ARCHIVE_BINDING");
  const folder=()=>{const m=meta(b.folderId);return priv(m,b.folderId,b.rootId,"application/vnd.google-apps.folder")&&m.name===obj.name&&m.appProperties?.novelV6Writer===writer&&m.appProperties?.novelV6Intent===obj.intent;};
  const cap=novelV5Call_("drive",()=>Drive.About.get({fields:"storageQuota"})).storageQuota,num=x=>typeof x==="string"&&/^[0-9]+$/.test(x)&&Number.isSafeInteger(Number(x))?Number(x):null,lim=num(cap?.limit),use=num(cap?.usage);
  if(lim===null||use===null||lim-use<100*1024*1024+V6_FIXED_ARCHIVE_48.reduce((s,x)=>s+x.bytes,0))return {status:"FIXED_ARCHIVE_CAPACITY_REVIEW",overall:"PARTIAL",activated:false};
  const c=nsGh_("/git/commits/"+V6_FIXED_ARCHIVE_HEAD_48),tree=nsGh_("/git/trees/"+V6_FIXED_ARCHIVE_TREE_48+"?recursive=1");
  if(c.sha!==V6_FIXED_ARCHIVE_HEAD_48||c.tree?.sha!==V6_FIXED_ARCHIVE_TREE_48||tree.sha!==V6_FIXED_ARCHIVE_TREE_48||tree.truncated!==false||!Array.isArray(tree.tree))throw Error("V6_FIXED_ARCHIVE_TREE");
  const by=new Map(tree.tree.map(x=>[x.path,x]));if(by.size!==tree.tree.length||V6_FIXED_ARCHIVE_48.some(x=>{const y=by.get(x.path);return !y||y.type!=="blob"||!["100644","100755"].includes(y.mode)||y.sha!==x.blob||y.size!==x.bytes;}))throw Error("V6_FIXED_ARCHIVE_PIN");
  const lookup=name=>{const q="'"+b.folderId+"' in parents and trashed = false and name = '"+name+"'",z=novelV5Call_("drive",()=>Drive.Files.list({q,corpora:"user",spaces:"drive",pageSize:100,fields:"nextPageToken,incompleteSearch,files(id,name,parents)"}));if(z.nextPageToken||z.incompleteSearch||!Array.isArray(z.files)||z.files.some(m=>m.name!==name||!same(m.parents,[b.folderId])))throw Error("V6_FIXED_ARCHIVE_LIST");return z.files.map(m=>m.id);};
  const verify=(r,e)=>{const m=meta(r.id);if(!priv(m,r.id,b.folderId,"application/octet-stream")||m.name!==r.name||m.appProperties?.novelV6Writer!==writer||m.appProperties?.novelV6Derived!=="FIXED_ARCHIVE_48"||m.appProperties?.novelV6GitBlob!==e.blob||m.canDownload===false||m.capabilities?.canDownload!==true||String(m.size)!==String(e.bytes)||m.sha256Checksum&&m.sha256Checksum!==r.sha256||r.version&&m.version!==r.version||lookup(r.name).join(",")!==r.id)return null;const bytes=novelV5Call_("blob",()=>DriveApp.getFileById(r.id).getBlob().getBytes());return bytes.length===e.bytes&&dig(bytes)===r.sha256&&nsSha_(bytes)===e.blob&&same(m,meta(r.id))&&ownerOnly(r.id)&&folder()?m.version:null;};
  const env={writer,root:b.rootId,folder:b.folderId,current:()=>idle()&&folder(),digest,digestBytes:dig,gitBlob:nsSha_,source:e=>nsGitBytes_(e.blob),read:()=>JSON.parse(p.getProperty(key)||"null"),write:s=>{const t=JSON.stringify(s);if(Utilities.newBlob(t).getBytes().length>8500)throw Error("V6_FIXED_ARCHIVE_PROPERTY_SIZE");p.setProperty(key,t);if(p.getProperty(key)!==t)throw Error("V6_FIXED_ARCHIVE_STATE_READBACK");},lookup,exists:id=>!!meta(id),allocate:()=>novelV5Call_("drive",()=>Drive.Files.generateIds({count:1,space:"drive",type:"files"})).ids[0],create:(r,bytes)=>{if(!idle()||!folder())throw Error("V6_FIXED_ARCHIVE_CHANGED");const m=novelV5Call_("drive",()=>Drive.Files.create({id:r.id,name:r.name,mimeType:"application/octet-stream",parents:[b.folderId],appProperties:{novelV6Writer:writer,novelV6Derived:"FIXED_ARCHIVE_48",novelV6GitBlob:r.blob}},Utilities.newBlob(bytes,"application/octet-stream",r.name),{fields:"id"}));if(m.id!==r.id)throw Error("V6_FIXED_ARCHIVE_CREATE");},verify};
  return v6FixedArchive48Step(S,env,V6_FIXED_ARCHIVE_48);
 }catch(e){return {status:e?.v5Deferred?"FIXED_ARCHIVE_DEFERRED":"FIXED_ARCHIVE_REVIEW",overall:"PARTIAL",activated:false};}finally{novelV5ActiveBudget_=null;l.releaseLock();}
}
function testV6FixedArchive48(S){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n);},fail=f=>{try{f();return false;}catch(e){return true;}},H="a".repeat(64),G="b".repeat(40),entries=Array.from({length:9},(_,i)=>({path:"小說/P/"+i+".txt",blob:G,bytes:2}));
 function fixture(){const x={live:true,state:null,files:new Map(),n:0,creates:0,lost:false,valid:true},env={writer:"writer",root:"root",folder:"raw",current:()=>x.live,digest:()=>H,digestBytes:()=>H,gitBlob:()=>G,source:()=>[1,2],read:()=>x.state,write:v=>{x.state=JSON.parse(JSON.stringify(v));},lookup:n=>[...x.files.values()].filter(r=>r.name===n).map(r=>r.id),exists:id=>x.files.has(id),allocate:()=>"obj"+(++x.n),create:r=>{x.creates++;x.files.set(r.id,r);if(x.lost)throw Error("lost");},verify:r=>x.valid&&x.files.has(r.id)?"1":null};x.env=env;x.step=()=>v6FixedArchive48Step(S,env,entries);return x;}
 let x=fixture();for(let i=0;i<9;i++)x.step();ok("nine private create only archives",x.creates===9&&x.state.next===9&&x.step().status==="FIXED_ARCHIVE_PRIVATE_VERIFIED");
 ok("repeat verifies no duplicate",x.step().status==="FIXED_ARCHIVE_PRIVATE_VERIFIED"&&x.creates===9);ok("all nine readback seals state",x.state.finalSeal===H);x.env.verify=()=>"2";ok("changed archive version blocks final seal",fail(x.step));x.env.verify=r=>x.valid&&x.files.has(r.id)?"1":null;
 x.valid=false;ok("final readback failure blocks",fail(x.step));
 x=fixture();x.lost=true;ok("lost create response reserves identity",fail(x.step)&&x.state.next===0&&x.state.rows.length===1&&x.creates===1);x.lost=false;ok("resume exact id",x.step().completed===1&&x.creates===1);
 x=fixture();x.env.source=()=>[1];ok("wrong source bytes no create",fail(x.step)&&x.creates===0);
 x=fixture();x.env.lookup=()=>["foreign"];ok("foreign collision no write",fail(x.step)&&x.creates===0);
 x=fixture();x.valid=false;ok("failed readback never advances",fail(x.step)&&x.state.next===0);
 x=fixture();x.live=false;ok("changed input no write",fail(x.step)&&x.creates===0);
 x=fixture();x.step();x.state.rows[0].version="";ok("invalid settled receipt blocked",fail(x.step));
 x=fixture();x.step();x.state.pin="changed";ok("stale archive pin blocked",fail(x.step));
 return out;
}


/* 49: explicit owner private start. No V3 edit, public writes, or hidden
 * configuration edits. The intent and base seals are pinned before enable.
 * A lost response is resumable; a later pause is never silently undone. */
const V6_PRIVATE_START_KEY_49="NOVEL_V6_PRIVATE_START_49";
const V6_PRESERVATION_MARGIN_49=128*1024*1024;
function v6ApplyPreservationMargin49(cap,margin){
 if(margin===undefined)return cap;
 if(margin!==V6_PRESERVATION_MARGIN_49)throw Error("V6_CAPACITY_MARGIN");
 const plannedBytes=cap.plannedBytes+margin;if(!Number.isSafeInteger(plannedBytes))throw Error("V6_CAPACITY_SUM");
 return {...cap,plannedBytes,otherPreservationBytes:margin,status:cap.freeBytes===null?"CAPACITY_UNKNOWN":cap.freeBytes<plannedBytes?"CAPACITY_REVIEW":"CAPACITY_BASELINE_SUFFICIENT"};
}
function v6PrivateStartConfig49(base){
 if(!base||base.enabled!==false||base.publicWritesEnabled!==false||base.scheduleApproved!==false||base.revision!==1||base.bootstrapApproved||base.nativeSetupApproved||base.readingSetupApproved||base.isolated!==true||!base.bindings?.git||base.bindings.git.enabled!==false||base.bindings.git.ownerApproved!==false)throw Error("V6_PRIVATE_START_BASE");
 return {...base,revision:2,enabled:true,publicWritesEnabled:false,scheduleApproved:true,intervalMinutes:5,initializeHealth:true,workIndexEnabled:true,initializeWorkIndex:true,inventoryBatchSize:4,mirrorBatchSize:4,driveBatchSize:4,catchUpMirror:true,binaryAuditEnabled:true,auditApproved:true,auditInitialize:true,auditPageSize:256,byteAuditApproved:true,byteAuditInitialize:true,byteAuditMaxBytes:8*1024*1024,byteAuditBatchSize:4,freshCoverageApproved:true,freshCoverageBucketsPerStep:16,freshCatalogEnabled:true,freshCatalogShardIdentityEnabled:true,freshDeltaCatalogEnabled:true,freshDeltaShardEnabled:true,freshDeltaCandidateReuseEnabled:true,freshCandidateProjectionEnabled:true,privatePreservationMarginBytes:V6_PRESERVATION_MARGIN_49,reverseMatchApproved:true,privateRouteReadingApproved:!!base.bindings.reading,lanes:["INVENTORY","MIRROR","DRIVE","NATIVE",...(base.bindings.reading&&base.bindings.native&&base.bindings.nativeEvidence?["ROUTE_NATIVE_READING","READING_ENTRY"]:[]),...(base.sharedMetadataApproved===true?["SHARED_INVENTORY"]:[]),...(base.sharedMetadataApproved===true&&base.sharedVisibilityApproved===true?["SHARED_VISIBILITY"]:[]),"AUDIT","BYTE_AUDIT","FRESH_COVERAGE","REVERSE_MATCH"],bindings:base.bindings};
}
function v6PrivateStart49(S,env,base,prerequisites){
 const same=(a,b)=>S.canonical(a)===S.canonical(b),target=v6PrivateStartConfig49(base);
 if(!prerequisites||prerequisites.ready!==true||!/^([a-f0-9]{64})$/.test(prerequisites.pin||"")||!env.current())throw Error("V6_PRIVATE_START_PREREQUISITES");
 const intent={schema:1,pin:prerequisites.pin,baseDigest:env.digest(S.canonical(base)),targetDigest:env.digest(S.canonical(target))};
 let r=env.intent(),c=env.config(),handlers=env.handlers();
 if(!Array.isArray(handlers)||handlers.some(x=>x!=="novelV6RuntimeTick")||handlers.length>1)throw Error("V6_PRIVATE_START_TRIGGER_REVIEW");
 if(r&&!same(r,intent))throw Error("V6_PRIVATE_START_INTENT_CHANGED");
 if(same(c,target)){
  if(!r||!env.current())throw Error("V6_PRIVATE_START_UNSEALED");
  return {status:"PRIVATE_RUNTIME_CONFIG_READY",overall:"PARTIAL",activated:true,schedulePresent:handlers.length===1,publicWrites:false};
 }
 if(!same(c,base)||handlers.length||env.health())throw Error("V6_PRIVATE_START_CONFIG_CHANGED");
 if(!r){if(!env.current())throw Error("V6_PRIVATE_START_CHANGED");env.saveIntent(intent);r=env.intent();}
 if(!same(r,intent)||!env.current()||!same(env.config(),base)||env.handlers().length||env.health())throw Error("V6_PRIVATE_START_CHANGED");
 env.saveConfig(target);
 if(!same(env.config(),target)||!same(env.intent(),intent)||!env.current())throw Error("V6_PRIVATE_START_READBACK");
 return {status:"PRIVATE_RUNTIME_CONFIG_READY",overall:"PARTIAL",activated:true,schedulePresent:false,publicWrites:false};
}
function novelV6EnablePreparedPrivateRuntime49(){
 const p=PropertiesService.getScriptProperties(),S=NovelV5Store,writer=ScriptApp.getScriptId(),key="NOVEL_V6_RUNTIME_CONFIG",read=k=>JSON.parse(p.getProperty(k)||"null"),digest=s=>Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,s,Utilities.Charset.UTF_8).map(n=>((n+256)%256).toString(16).padStart(2,"0")).join("");
 if(novelV5ActiveBudget_)throw Error("V6_PRIVATE_START_BUSY");
 const cfg=read(key),installation=read("NOVEL_V6_INSTALL_STATE"),plan=v6InstallPlan(S,installation,digest),base=plan.ready.config,same=(a,b)=>S.canonical(a)===S.canonical(b);
 if(installation.phase!=="READY"||base.writerId!==writer||!same(cfg,base)&&!same(cfg,v6PrivateStartConfig49(base)))throw Error("V6_PRIVATE_START_CONFIG_CHANGED");
 const names=["NOVEL_RULE_INVENTORY_CONFIG","NOVEL_V6_RUNTIME_JOBS_BINDING","NOVEL_V6_ROUTE_TABLE_BINDING","NOVEL_V6_SCOPE_POLICY_BINDING","NOVEL_V6_INSTALL_STATE","NOVEL_V6_BOOTSTRAP_PROGRESS","NOVEL_V6_NATIVE_SETUP_PROGRESS","NOVEL_V6_READING_SETUP_PROGRESS","NOVEL_V6_LEGACY_INDEX_BINDING","NOVEL_V6_PRIVATE_REVIEW_INPUT",V6_PRIVATE_CONTROL_ACTIVE,V6_PRIVATE_CONTROL_PENDING,"NOVEL_V6_SYNTHETIC_FIXTURE_BINDING","NOVEL_V6_SYNTHETIC_PRIVATE_EVIDENCE","NOVEL_V6_FIXED_ARCHIVE_48","NOVEL_V6_SYNTHETIC_REPEAT_49"],raw=names.map(k=>p.getProperty(k)),v=raw.map(x=>JSON.parse(x||"null"));
 const acceptance=v[13],fixed=v[14],repeat=v[15],active=v[10],input=v[9],setupPin=digest(S.canonical(plan.ready)),archivePin=digest(S.canonical([writer,base.bindings.transfer.rootId,base.bindings.transfer.folderId,V6_FIXED_ARCHIVE_48]));
 if(!same(v[0],plan.ready.inventory)||!same(v[1],plan.ready.controls.jobs)||!same(v[2],plan.ready.controls.route)||!same(v[3],plan.ready.controls.scope)||!same(v[5],plan.bp)||!same(v[6],plan.np)||!same(v[7],plan.rp)||!v6MatchesFreshDiscoveryPin(v[8],V6_FRESH_DISCOVERY_PIN)||!input?.carrier||input.ownerApproved!==true||!active||!same(active.reviewCarrier,input.carrier)||!acceptance||acceptance.pin!==setupPin||acceptance.sourceId!==v[12]?.fileId||acceptance.bytes!==V6_PRIVATE_FIXTURE_TEXT.length||acceptance.sha256!==digest(V6_PRIVATE_FIXTURE_TEXT)||!fixed||fixed.pin!==archivePin||fixed.next!==V6_FIXED_ARCHIVE_48.length||fixed.rows?.length!==V6_FIXED_ARCHIVE_48.length||fixed.finalSeal!==digest(S.canonical([fixed.pin,fixed.rows]))||repeat?.schema!==1||repeat.evidenceDigest!==digest(raw[13])||repeat.configDigest!==digest(S.canonical(base)))throw Error("V6_PRIVATE_START_PREREQUISITES");
 const w=v6EffectivePrivateControl(p,"NOVEL_V6_RUNTIME_JOBS_BINDING",writer);
 if(!w.active||!w.current())throw Error("V6_PRIVATE_START_CONTROL");
 // Recheck current quota and Git access before first activation only. The
 // running config may already have committed if trigger creation lost a reply.
 const first=same(cfg,base),cap=first?novelV6PreviewReviewedMirror():null;
 if(first&&(cap.status!=="CAPACITY_BASELINE_SUFFICIENT"||cap.freeBytes<cap.plannedBytes+V6_PRESERVATION_MARGIN_49))return {status:"PRIVATE_START_CAPACITY_REVIEW",overall:"PARTIAL",activated:false};
 const l=LockService.getScriptLock();if(!l.tryLock(5000))throw Error("V6_PRIVATE_START_BUSY");
 try{
  const current=()=>names.every((k,i)=>p.getProperty(k)===raw[i])&&w.current()&&!!p.getProperty("NOVEL_V6_GITHUB_TOKEN");
  const write=(k,x)=>{const s=JSON.stringify(x);p.setProperty(k,s);if(p.getProperty(k)!==s)throw Error("V6_PRIVATE_START_READBACK");};
  return v6PrivateStart49(S,{current,digest,intent:()=>read(V6_PRIVATE_START_KEY_49),config:()=>read(key),health:()=>read("NOVEL_V6_RUNTIME_HEALTH"),handlers:()=>ScriptApp.getProjectTriggers().map(t=>t.getHandlerFunction()),saveIntent:x=>write(V6_PRIVATE_START_KEY_49,x),saveConfig:x=>write(key,x)},base,{ready:true,pin:digest(S.canonical(raw))});
 }finally{l.releaseLock();}
}
/* Keep initial install activation and trigger readback separate. A caller
 * can retry the sealed prepared start; it never calls the explicit resume. */
function v6PrivateScheduleHandoff66(configResult,scheduleResult){
 if(configResult?.status!=="PRIVATE_RUNTIME_CONFIG_READY"||configResult.activated!==true||configResult.publicWrites!==false)return configResult;
 const status=typeof scheduleResult?.status==="string"&&/^SCHEDULE_[A-Z_]+$/.test(scheduleResult.status)?scheduleResult.status:"SCHEDULE_REVIEW",scheduled=["SCHEDULE_ALREADY_PRESENT","SCHEDULE_CREATED","SCHEDULE_RECOVERED"].includes(status)&&scheduleResult?.schedulePresent===true;
 return {status:scheduled?"PRIVATE_MIGRATION_SCHEDULED":status,overall:"PARTIAL",activated:scheduled,configEnabled:scheduled?true:null,schedulePresent:scheduled?true:null,publicWrites:false,fullLibraryVerified:false,v3Untouched:true,cutoverAuthorized:false};
}
function novelV6StartPreparedPrivateMigration(){
 const p=PropertiesService.getScriptProperties(),cfg=JSON.parse(p.getProperty("NOVEL_V6_RUNTIME_CONFIG")||"null");
 // A recorded start or paused configuration must never rerun installation.
 if(!p.getProperty(V6_PRIVATE_START_KEY_49)){
  const r=novelV6InstallPreparedPrivateMigration();if(r.status!=="PRIVATE_CONTROLS_READY_DISABLED")return r;
  const h=novelV6PreserveFixedGitArchive48();if(h.status!=="FIXED_ARCHIVE_PRIVATE_VERIFIED")return h;
  const a=novelV6InstallAcceptance();if(a.status!=="INSTALL_PRIVATE_REPEAT_VERIFIED")return a;
 }
 const r=novelV6EnablePreparedPrivateRuntime49();if(r.status!=="PRIVATE_RUNTIME_CONFIG_READY")return r;
 let s;try{s=novelV6RuntimeInstallSchedule();}catch(e){s={status:"SCHEDULE_REVIEW"};}
 return v6PrivateScheduleHandoff66(r,s);
}
function testV6PrivateStart49(S){
 const t=[],ok=(n,v)=>{if(!v)throw Error(n);t.push(n);},fail=f=>{try{f();return false;}catch(e){return true;}},base={revision:1,enabled:false,publicWritesEnabled:false,scheduleApproved:false,isolated:true,bindings:{git:{enabled:false,ownerApproved:false}}},H="a".repeat(64);
 function fixture(){const x={c:base,i:null,h:null,handlers:[],live:true,saves:0,changes:0};x.env={current:()=>x.live,digest:()=>H,intent:()=>x.i,config:()=>x.c,health:()=>x.h,handlers:()=>x.handlers,saveIntent:v=>{x.i=v;x.saves++;},saveConfig:v=>{x.c=v;x.changes++;}};x.run=(p={ready:true,pin:H})=>v6PrivateStart49(S,x.env,base,p);return x;}
 let x=fixture();ok("private only config enables bounded lanes",x.run().activated&&x.c.enabled&&x.c.publicWritesEnabled===false&&x.c.mirrorBatchSize===4&&x.c.driveBatchSize===4&&x.c.lanes.includes("FRESH_COVERAGE")&&x.c.bindings.git.enabled===false);
 ok("retry no property rewrite",x.run().activated&&x.saves===1&&x.changes===1);
 x.handlers=["novelV6RuntimeTick"];ok("existing private trigger reported",x.run().schedulePresent);
 x=fixture();x.env.saveConfig=()=>{throw Error("lost");};ok("intent persists on failed commit",fail(x.run)&&x.i&&x.c===base);x.env.saveConfig=v=>x.c=v;ok("resume sealed commit",x.run().activated&&x.saves===1);
 x=fixture();x.run();x.c={...x.c,revision:3,enabled:false,scheduleApproved:false};ok("pause never auto reenables",fail(x.run));
 x=fixture();x.handlers=["unrelated"];ok("foreign trigger blocked",fail(x.run)&&x.saves===0);
 x=fixture();x.h={lease:null};ok("preexisting runtime health blocked",fail(x.run)&&x.saves===0);
 x=fixture();ok("missing prerequisite denied",fail(()=>x.run({ready:false,pin:H}))&&x.saves===0);
 x=fixture();x.live=false;ok("changed controls denied",fail(x.run)&&x.saves===0);
 x=fixture();x.c=v6PrivateStartConfig49(base);ok("unsealed active config denied",fail(x.run));
 x=fixture();x.run();ok("changed prerequisite pin denied",fail(()=>x.run({ready:true,pin:"b".repeat(64)})));
 const ready={status:"PRIVATE_RUNTIME_CONFIG_READY",activated:true,publicWrites:false},handoff=s=>v6PrivateScheduleHandoff66(ready,s);
 for(const status of ["SCHEDULE_CREATED","SCHEDULE_ALREADY_PRESENT","SCHEDULE_RECOVERED"]){const r=handoff({status,schedulePresent:true});ok("prepared start accepts verified "+status,r.status==="PRIVATE_MIGRATION_SCHEDULED"&&r.activated&&r.configEnabled&&r.schedulePresent&&!r.cutoverAuthorized&&!r.fullLibraryVerified);}
 for(const status of ["SCHEDULE_CREATE_UNCERTAIN","SCHEDULE_CONFIG_CHANGED","SCHEDULE_TRIGGER_REVIEW","SCHEDULE_REVIEW"]){const r=handoff({status,schedulePresent:false});ok("prepared start holds "+status,r.status===status&&!r.activated&&r.configEnabled===null&&r.schedulePresent===null);}
 ok("schedule success label without readback not activation",!handoff({status:"SCHEDULE_CREATED"}).activated);
 ok("unready config never upgraded by trigger",v6PrivateScheduleHandoff66({status:"PRIVATE_START_CAPACITY_REVIEW",activated:false},{status:"SCHEDULE_CREATED",schedulePresent:true}).status==="PRIVATE_START_CAPACITY_REVIEW");
 return t;
}

function testV6PreservationMargin49(){
 const t=[],ok=(n,v)=>{if(!v)throw Error(n);t.push(n);},M=V6_PRESERVATION_MARGIN_49,cap={plannedBytes:1000,freeBytes:M+999,status:"CAPACITY_BASELINE_SUFFICIENT"};
 ok("extra margin may block otherwise sufficient quota",v6ApplyPreservationMargin49(cap,M).status==="CAPACITY_REVIEW");
 ok("known allocated credit can recover margin gate",v6ApplyPreservationMargin49({...cap,plannedBytes:999},M).status==="CAPACITY_BASELINE_SUFFICIENT");
 ok("unknown quota remains held",v6ApplyPreservationMargin49({...cap,freeBytes:null},M).status==="CAPACITY_UNKNOWN");
 ok("fixed margin is added once",v6ApplyPreservationMargin49(cap,M).plannedBytes===M+1000);
 let bad=false;try{v6ApplyPreservationMargin49(cap,1);}catch(e){bad=true;}ok("cannot reduce fixed margin",bad);
 return t;
}


/* 51: distinguish exact private snapshot evidence, static text quality and
 * the two release hard gates. Neither a counter nor a static render grants
 * publication, changes V3, or claims full-library coverage. */
function v6ReleaseAssessment51(c,live){
 const out={authority:"PRIVATE_RELEASE_DIAGNOSTIC_ONLY",overall:"PARTIAL",status:"RELEASE_BLOCKED",goalGate:"BLOCKED",qualityGate:"BLOCKED",privateMirrorSnapshot:"REVIEW",privateRouteStageSnapshot:"REVIEW",staticTextSnapshot:"REVIEW",fullLibraryVerified:false,renderVerified:false,publicWritesAuthorized:false,v3SwitchAllowed:false,blockers:[]};
 const n=x=>Number.isSafeInteger(x)&&x>=0,hash=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x),sum=o=>o&&Object.values(o).every(n)?Object.values(o).reduce((a,b)=>a+b,0):null;
 if(!c||!live||live.currentCatalogRechecked!==true||!hash(live.head)||c.context?.gitCommit!==live.head||c.complete!==true||c.indexAdvanced!==false||c.indexSequence!==c.latestSequence||!n(c.indexSequence)||c.next!==256||c.totalBuckets!==256||!n(c.total)||c.processed!==c.total||sum(c.counts)!==c.total||sum(c.readingCounts)!==c.total){out.blockers.push("CURRENT_COMPLETE_COVERAGE_REQUIRED");return out;}
 const d=c.denominators;
 if(!d||!["approvedMirror","approvedRoute","gitPaths","routeRows","unapprovedGitPaths","unapprovedRoute"].every(k=>n(d[k]))||d.approvedMirror+d.approvedRoute!==c.total||d.approvedMirror+d.unapprovedGitPaths!==d.gitPaths||d.approvedRoute+d.unapprovedRoute!==d.routeRows||sum(c.stageCounts)!==d.approvedRoute||Object.entries(c.counts).filter(([k])=>k.startsWith("MIRROR_")).reduce((a,[,v])=>a+v,0)!==d.approvedMirror||Object.entries(c.counts).filter(([k])=>k.startsWith("ROUTE_")).reduce((a,[,v])=>a+v,0)!==d.approvedRoute||Object.entries(c.readingCounts).filter(([k])=>k.startsWith("MIRROR_")).reduce((a,[,v])=>a+v,0)!==d.approvedMirror||Object.entries(c.readingCounts).filter(([k])=>k.startsWith("ROUTE_")).reduce((a,[,v])=>a+v,0)!==d.approvedRoute){out.blockers.push("DENOMINATOR_REVIEW");return out;}
 const raw=c.counts.MIRROR_RAW_EQUAL||0,stage=c.stageCounts.STAGE_EQUAL||0,qualityGood=Object.entries(c.readingCounts).filter(([k])=>/_(?:TEXT_STATIC_EXACT|TEXT_PAGED_STATIC_EXACT)$/.test(k)).reduce((a,[,v])=>a+v,0),nonText=(c.readingCounts.MIRROR_NON_TEXT||0)+(c.readingCounts.ROUTE_NON_TEXT||0);
 out.counts={mirrorExpected:d.approvedMirror,mirrorRawEqual:raw,routeStageExpected:d.approvedRoute,routeStageEqual:stage,staticTextExact:qualityGood,nonText,readingReview:c.total-qualityGood-nonText,unapprovedGitPaths:d.unapprovedGitPaths,unapprovedRoute:d.unapprovedRoute};
 if(d.approvedMirror>0&&raw===d.approvedMirror)out.privateMirrorSnapshot="EXACT_APPROVED_SCOPE_SNAPSHOT";else out.blockers.push("MIRROR_RAW_READBACK_PENDING");
 if(d.approvedRoute>0&&stage===d.approvedRoute)out.privateRouteStageSnapshot="EXACT_APPROVED_STAGE_SNAPSHOT";else out.blockers.push("ROUTE_STAGE_READBACK_PENDING");
 if(qualityGood>0&&qualityGood+nonText===c.total)out.staticTextSnapshot="EXACT_APPROVED_TEXT_STATIC_SNAPSHOT";else out.blockers.push("TEXT_STATIC_QUALITY_PENDING");
 if(d.unapprovedGitPaths||d.unapprovedRoute)out.blockers.push("HELD_SCOPE_DISPOSITION_REQUIRED");
 if(nonText)out.blockers.push("NON_TEXT_RENDER_OR_FORMAT_ACCEPTANCE_REQUIRED");
 // The following require independent live evidence not supplied by this
 // journal. In particular no guessed approval, native bundle or reverse state.
 out.blockers.push("REVERSE_DISCOVERY_AND_DISPOSITION_REQUIRED","NATIVE_BUNDLE_AND_SHARED_SOURCE_ACCEPTANCE_REQUIRED","BROWSER_AND_READING_ENTRY_ACCEPTANCE_REQUIRED","LIVE_BIDIRECTIONAL_CONFLICT_AND_SWITCH_ACCEPTANCE_REQUIRED");
 if(out.privateMirrorSnapshot.startsWith("EXACT")&&out.privateRouteStageSnapshot.startsWith("EXACT")&&out.staticTextSnapshot.startsWith("EXACT"))out.status="APPROVED_PRIVATE_SNAPSHOT_READY_RELEASE_BLOCKED";
 return out;
}
function novelV6ReleaseCheckStep51(){
 const r=novelV6FreshCoverageStep(),c=r.coverage||null;
 // Only this fresh guarded coverage invocation can supply the current
 // catalog flag. The result remains snapshot evidence, not a new byte read.
 const result=v6ReleaseAssessment51(c,{currentCatalogRechecked:!!c&&r.status==="FRESH_COVERAGE_SNAPSHOT_COMPLETE",head:c?.context?.gitCommit||null});
 return {...result,coverageStatus:r.status,coverageProgress:c?{processed:c.processed,total:c.total,next:c.next,indexAdvanced:c.indexAdvanced}:null};
}
function novelV6ReleaseStatus51(){
 const c=novelV6FreshCoverageLatest();
 return {authority:"PRIVATE_HISTORICAL_STATUS_ONLY",overall:"PARTIAL",status:"RELEASE_BLOCKED",goalGate:"BLOCKED",qualityGate:"BLOCKED",fullLibraryVerified:false,publicWritesAuthorized:false,v3SwitchAllowed:false,coverage:c?{complete:c.record.complete,processed:c.record.processed,total:c.record.total,indexAdvanced:c.indexAdvanced,counts:c.record.counts,stageCounts:c.record.stageCounts,readingCounts:c.record.readingCounts||null}:null,blockers:["RUN_CURRENT_RELEASE_CHECK","REVERSE_DISCOVERY_AND_DISPOSITION_REQUIRED","LIVE_BIDIRECTIONAL_CONFLICT_AND_SWITCH_ACCEPTANCE_REQUIRED"]};
}
function testV6ReleaseAssessment51(){
 const t=[],ok=(n,v)=>{if(!v)throw Error(n);t.push(n);},H="a".repeat(40),live={currentCatalogRechecked:true,head:H},c={context:{gitCommit:H},complete:true,indexAdvanced:false,indexSequence:8,latestSequence:8,next:256,totalBuckets:256,total:3,processed:3,counts:{MIRROR_RAW_EQUAL:2,ROUTE_REVIEW:1},stageCounts:{STAGE_EQUAL:1},readingCounts:{MIRROR_TEXT_STATIC_EXACT:1,MIRROR_NON_TEXT:1,ROUTE_TEXT_PAGED_STATIC_EXACT:1},denominators:{approvedMirror:2,approvedRoute:1,gitPaths:3,routeRows:1,unapprovedGitPaths:1,unapprovedRoute:0}},run=(x=c,y=live)=>v6ReleaseAssessment51(x,y);
 let r=run();ok("approved exact private snapshots distinguish stage and public route",r.status==="APPROVED_PRIVATE_SNAPSHOT_READY_RELEASE_BLOCKED"&&r.privateRouteStageSnapshot.startsWith("EXACT"));
 ok("even complete approved scope does not authorize switch",r.goalGate==="BLOCKED"&&r.qualityGate==="BLOCKED"&&!r.publicWritesAuthorized&&!r.v3SwitchAllowed&&!r.fullLibraryVerified);
 ok("held and binary counts stay visible",r.counts.unapprovedGitPaths===1&&r.counts.nonText===1);
 ok("stale catalog blocks",run(c,{...live,currentCatalogRechecked:false}).blockers[0]==="CURRENT_COMPLETE_COVERAGE_REQUIRED");
 ok("changed Git head blocks",run(c,{...live,head:"b".repeat(40)}).blockers[0]==="CURRENT_COMPLETE_COVERAGE_REQUIRED");
 ok("advanced index blocks",run({...c,indexAdvanced:true}).blockers[0]==="CURRENT_COMPLETE_COVERAGE_REQUIRED");
 ok("incomplete coverage blocks",run({...c,complete:false}).blockers[0]==="CURRENT_COMPLETE_COVERAGE_REQUIRED");
 ok("wrong reading denominator blocks",run({...c,readingCounts:{MIRROR_TEXT_STATIC_EXACT:1,ROUTE_TEXT_PAGED_STATIC_EXACT:1}}).blockers[0]==="CURRENT_COMPLETE_COVERAGE_REQUIRED");
 ok("missing route stage does not pass",run({...c,stageCounts:{STAGE_REVIEW:1}}).privateRouteStageSnapshot==="REVIEW");
 ok("wrapper not raw mirror",run({...c,counts:{MIRROR_WRAPPED_PAYLOAD_EQUAL:2,ROUTE_REVIEW:1}}).privateMirrorSnapshot==="REVIEW");
 ok("historical text unmeasured stays held",run({...c,readingCounts:{MIRROR_TEXT_UNMEASURED:1,MIRROR_NON_TEXT:1,ROUTE_TEXT_PAGED_STATIC_EXACT:1}}).staticTextSnapshot==="REVIEW");
 ok("misclassified route versus mirror total blocks",run({...c,counts:{MIRROR_RAW_EQUAL:1,ROUTE_REVIEW:2}}).blockers[0]==="DENOMINATOR_REVIEW");
 return t;
}


/* 57: append-only reviewed PRIVATE route updates, using the existing
 * inventory lane and immutable paired controls. Never grants publication.
 * The initial install receipt and all old objects are retained. */
const V6_PRIVATE_REFRESH_57="NOVEL_V6_PRIVATE_CONTROL_REFRESH_PENDING",V6_PRIVATE_REFRESH_NAME_57="NOVEL_V6_PRIVATE_ROUTE_UPDATE.json";
function v6PrivateRefreshPlan57(S,core,routes,jobs,request,active){
 const same=(a,b)=>S.canonical(a)===S.canonical(b),h=x=>/^[a-f0-9]{64}$/.test(x||""),keys=["schema","ownerApproved","expectedRouteRevision","expectedRouteDigest","expectedJobsDigest","additions"];
 core.validate(routes);
 if(!request||Object.keys(request).sort().join(",")!==keys.sort().join(",")||request.schema!==1||request.ownerApproved!==true||request.expectedRouteRevision!==routes.revision||request.expectedRouteDigest!==active.route.digest||request.expectedJobsDigest!==active.jobs.digest||!h(jobs.digest)||jobs.digest!==active.jobs.digest||active.routeSeal.revision!==routes.revision||!Array.isArray(request.additions)||!request.additions.length||request.additions.length>20||jobs.schema!==1||jobs.ownerApproved!==true||!Number.isSafeInteger(jobs.revision)||jobs.revision<1||!Array.isArray(jobs.jobs)||jobs.jobs.some(j=>j.publicPlacementRequested===true)||routes.revision>=Number.MAX_SAFE_INTEGER||jobs.revision>=Number.MAX_SAFE_INTEGER)throw Error("V6_REFRESH_REQUEST");
 const nextRoutes=JSON.parse(JSON.stringify(routes)),nextJobs=JSON.parse(JSON.stringify(jobs));delete nextJobs.digest;
 const allowed=new Set(["key","kind","sourceId","parentId","sourceName","destination","layout","format","reviewed","projectId","lineId","edition","descendants","firstChapter","allowZip"]),priorKeys=new Set(routes.rules.map(x=>x.key)),priorIds=new Set(routes.rules.map(x=>x.sourceId));
 const overlap=(x,y)=>x===y||x.startsWith(y+"/")||y.startsWith(x+"/");
 for(const x of request.additions){
  if(!x||Object.keys(x).some(k=>!allowed.has(k))||priorKeys.has(x.key)||priorIds.has(x.sourceId)||x.sourceId===active.rootId||nextRoutes.rules.some(y=>overlap(x.destination,y.destination)))throw Error("V6_REFRESH_OVERLAP");
  priorKeys.add(x.key);priorIds.add(x.sourceId);nextRoutes.rules.push(x);
 }
 nextRoutes.revision++;nextJobs.revision++;core.validate(nextRoutes);
 const drive=nextJobs.autoDrive===undefined?[]:nextJobs.autoDrive,native=nextJobs.autoNative===undefined?[]:nextJobs.autoNative;
 if(!Array.isArray(drive)||!Array.isArray(native)||drive.some(x=>x.privateApproved!==true||x.publicPlacementRequested!==false||x.routeRevision!==routes.revision||!routes.rules.some(y=>y.key===x.routeKey))||native.some(x=>x.privateApproved!==true||x.routeRevision!==routes.revision||!routes.rules.some(y=>y.key===x.routeKey)))throw Error("V6_REFRESH_EXISTING_POLICY");
 nextJobs.autoDrive=drive.map(x=>({...x,routeRevision:nextRoutes.revision}));nextJobs.autoNative=native.map(x=>({...x,routeRevision:nextRoutes.revision}));
 for(const x of request.additions){
  nextJobs.autoDrive.push({routeKey:x.key,routeRevision:nextRoutes.revision,privateApproved:true,publicPlacementRequested:false,representations:x.format==="native_text"?["NATIVE_TEXT","NATIVE_DOCX"]:x.format==="raw"?["RAW"]:["RAW","NATIVE_TEXT","NATIVE_DOCX"]});
  if(x.format!=="raw")nextJobs.autoNative.push({routeKey:x.key,routeRevision:nextRoutes.revision,privateApproved:true,captureImages:true,captureRevisionExports:true});
 }
 // Reuse real native policy validation. Existing mirror and reading policies
 // are copied byte-for-byte at the object level and never widened here.
 v6NativeSourcePolicy(nextJobs,nextRoutes);
 if(nextJobs.autoDrive.length>1000||!same(nextJobs.autoMirror??null,jobs.autoMirror??null))throw Error("V6_REFRESH_POLICY");
 return {routes:nextRoutes,jobs:nextJobs};
}
// A new folder must not swallow an existing source, and a new source
// must not enter an existing folder scope. Check actual ancestry, not names.
function v6PrivateRefreshDisjoint57(prior,additions,root,meta){
 const cache=new Map(),get=id=>{if(!cache.has(id))cache.set(id,meta(id));return cache.get(id);};
 const ancestors=id=>{const seen=new Set([id]);let m=get(id);if(!m||m.id!==id||m.trashed!==false)return null;
  while(id!==root){if(!m||m.id!==id||m.trashed!==false||m.parents?.length!==1||seen.size>32)return null;id=m.parents[0];if(seen.has(id))return null;seen.add(id);if(id!==root){m=get(id);if(m?.mimeType!=="application/vnd.google-apps.folder")return null;}}
  return seen;};
 const seen=prior.slice();
 for(const x of additions){
  const a=ancestors(x.sourceId);if(!a)return false;
  for(const y of seen){
   if(x.sourceId===y.sourceId||y.kind==="folder"&&a.has(y.sourceId))return false;
   if(x.kind==="folder"){const b=ancestors(y.sourceId);if(!b||b.has(x.sourceId))return false;}
  }
  seen.push(x);
 }
 return true;
}
function v6PrivateRefreshObjects57(S,env,active,carrier,plan,state){
 const names=["NOVEL_RULE_ROUTES.json","NOVEL_V6_RUNTIME_JOBS.json"],initialIds=active.refresh?.initialIds||[active.route.folderId,active.route.fileId,active.jobs.fileId],folder=active.route.folderId;
 if(!Array.isArray(state.ids)||state.ids.length!==2||!state.ids.every(v6SharedFileId)||new Set([active.rootId,active.parentFolderId,...initialIds,active.route.fileId,active.jobs.fileId,carrier.id,...state.ids]).size!==(active.refresh?10:8))throw Error("V6_REFRESH_IDS");
 const specs=[plan.routes,plan.jobs].map((x,n)=>{const body=JSON.stringify(x);return {id:state.ids[n],parent:folder,name:names[n],mime:"application/json",body,intent:env.digest(S.canonical(["V6_CONTROL_REFRESH",active.setupPin,state.pin,state.ids[n],env.digest(body)]))};});
 const binding=o=>({writerId:active.writerId,folderId:folder,fileId:o.id,bytes:env.byteLength(o.body),digest:env.digest(o.body),ownerApproved:true});
 const route={...binding(specs[0]),controlFolderId:folder},jobs=binding(specs[1]);
 if([route,jobs].some(x=>x.bytes<2||x.bytes>1048576))throw Error("V6_REFRESH_SIZE");
 return {specs,active:{...active,route,jobs,routeSeal:{writerId:active.writerId,fileId:route.fileId,controlFolderId:folder,revision:plan.routes.revision,digest:route.digest},refresh:{initialIds,previousRevision:active.routeSeal.revision,previousRouteDigest:active.route.digest,previousJobsDigest:active.jobs.digest,carrierId:carrier.id,carrierDigest:carrier.digest}}};
}
function v6PrivateRefreshStep57(S,env,active,carrier,routes,jobs){
 const same=(a,b)=>S.canonical(a)===S.canonical(b),out=status=>({status,overall:"PARTIAL",publicWritesAuthorized:false});
 if(!env.current()||!same(env.active(),active))throw Error("V6_REFRESH_CHANGED");
 if(!carrier)return out("NO_PRIVATE_ROUTE_UPDATE");
 if(active.refresh?.carrierId===carrier.id&&active.refresh.carrierDigest===carrier.digest)return out("PRIVATE_ROUTE_UPDATE_ALREADY_APPLIED");
 if(active.refresh&&active.refresh.carrierId!==carrier.id)throw Error("V6_REFRESH_CARRIER_ID");
 const plan=v6PrivateRefreshPlan57(S,createRuleCore(),routes,jobs,carrier.request,active),pin=env.digest(S.canonical([active.route.digest,active.jobs.digest,carrier.id,carrier.version,carrier.digest,plan]));
 let state=env.pending();
 const previousCommitted=state&&state.targetRevision===active.routeSeal.revision&&state.carrierDigest===active.refresh?.carrierDigest;
 const sourceOk=()=>env.current()&&same(env.active(),active)&&env.sources(carrier.request.additions);
 if(!sourceOk())throw Error("V6_REFRESH_SOURCE_CHANGED");
 if(!state||previousCommitted){
  state={schema:1,pin,carrierDigest:carrier.digest,targetRevision:plan.routes.revision,ids:env.allocate(),next:0};
  v6PrivateRefreshObjects57(S,env,active,carrier,plan,state);env.save(state);
 }
 if(state.schema!==1||state.pin!==pin||state.carrierDigest!==carrier.digest||state.targetRevision!==plan.routes.revision||!Number.isSafeInteger(state.next)||state.next<0||state.next>2)throw Error("V6_REFRESH_PENDING_CHANGED");
 const o=v6PrivateRefreshObjects57(S,env,active,carrier,plan,state),stable=()=>env.current()&&same(env.active(),active)&&same(env.pending(),state);
 if(!stable())throw Error("V6_REFRESH_CHANGED");
 if(state.next<2){
  const spec=o.specs[state.next];if(!env.exists(spec.id)){if(!stable())throw Error("V6_REFRESH_CHANGED");env.create(spec);}
  if(!env.verify(spec)||!stable())throw Error("V6_REFRESH_READBACK");
  env.save({...state,next:state.next+1});return out("PRIVATE_ROUTE_UPDATE_PROGRESS");
 }
 if(!o.specs.every(env.verify)||!sourceOk()||!stable())throw Error("V6_REFRESH_FINAL_REVIEW");
 env.commit(o.active);
 if(!same(env.active(),o.active)||!same(env.pending(),state))throw Error("V6_REFRESH_COMMIT_READBACK");
 return out("PRIVATE_ROUTE_UPDATE_APPLIED");
}
function novelV6PrivateControlRefresh57_(cfg,budget,atomic){
 const p=PropertiesService.getScriptProperties(),S=NovelV5Store,writer=ScriptApp.getScriptId(),out=status=>({status,overall:"PARTIAL",publicWritesAuthorized:false});
 if(cfg.enabled!==true||cfg.isolated!==true||(cfg.publicWritesEnabled!==false&&cfg.scopedPublication58!==true)||cfg.writerId!==writer||!p.getProperty(V6_PRIVATE_CONTROL_ACTIVE))return out("PRIVATE_ROUTE_UPDATE_NOT_ENABLED");
 return atomic(()=>{
  const w=v6EffectivePrivateControl(p,"NOVEL_V6_RUNTIME_JOBS_BINDING",writer),active=w.active,b=cfg.bindings,inv=JSON.parse(p.getProperty("NOVEL_RULE_INVENTORY_CONFIG")||"null"),configRaw=p.getProperty("NOVEL_V6_RUNTIME_CONFIG");
  if(!active||active.rootId!==b.transfer.rootId||S.canonical(JSON.parse(configRaw||"null"))!==S.canonical(cfg))throw Error("V6_REFRESH_CONFIG");
  const same=(x,y)=>S.canonical(x)===S.canonical(y),digest=s=>Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,s,Utilities.Charset.UTF_8).map(n=>((n+256)%256).toString(16).padStart(2,"0")).join(""),byteLength=s=>Utilities.newBlob(s,"application/json").getBytes().length,fields="id,name,mimeType,parents,version,size,sha256Checksum,ownedByMe,shared,trashed,driveId,appProperties";
  const meta=id=>{try{return novelV5Call_("drive",()=>Drive.Files.get(id,{fields,supportsAllDrives:true}));}catch(e){if(e?.v5Deferred)throw e;if(/\\b404\\b|File not found/i.test(String(e?.message)))return null;throw e;}},ownerOnly=id=>{const x=novelV5Call_("drive",()=>Drive.Permissions.list(id,{fields:"nextPageToken,permissions(type,role)",supportsAllDrives:true}));return !!(!x.nextPageToken&&x.permissions?.length===1&&x.permissions[0].type==="user"&&x.permissions[0].role==="owner");},priv=(m,id,parent,mime)=>m&&m.id===id&&m.mimeType===mime&&same(m.parents,[parent])&&m.ownedByMe===true&&m.shared===false&&m.trashed===false&&!m.driveId&&ownerOnly(id);
  const folder=active.route.folderId,F="application/vnd.google-apps.folder";
  if(!priv(meta(folder),folder,active.parentFolderId,F))throw Error("V6_REFRESH_FOLDER");
  const list=()=>{const x=novelV5Call_("drive",()=>Drive.Files.list({q:"'"+folder+"' in parents and trashed=false and name='"+V6_PRIVATE_REFRESH_NAME_57+"'",fields:"nextPageToken,incompleteSearch,files(id,name)",pageSize:2,spaces:"drive"}));if(x.nextPageToken||x.incompleteSearch||!Array.isArray(x.files)||x.files.length>1)throw Error("V6_REFRESH_CARRIER_AMBIGUOUS");return x.files[0]||null;};
  const hit=list();if(!hit)return out("NO_PRIVATE_ROUTE_UPDATE");
  const m=meta(hit.id);if(!priv(m,hit.id,folder,"application/json")||m.name!==V6_PRIVATE_REFRESH_NAME_57||!/^[0-9]{1,40}$/.test(m.version||"")||!Number.isSafeInteger(Number(m.size))||Number(m.size)<2||Number(m.size)>65536)throw Error("V6_REFRESH_CARRIER");
  const readBody=id=>{const q=novelV5Call_("blob",()=>DriveApp.getFileById(id).getBlob());return {text:q.getDataAsString("UTF-8"),bytes:q.getBytes().length};},body=readBody(hit.id),hash=digest(body.text);
  if(body.bytes!==Number(m.size)||byteLength(body.text)!==body.bytes||m.sha256Checksum!==hash||!same(meta(hit.id),m))throw Error("V6_REFRESH_CARRIER_BYTES");
  if(active.refresh?.carrierId===hit.id&&active.refresh.carrierDigest===hash)return out("PRIVATE_ROUTE_UPDATE_ALREADY_APPLIED");
  const carrier={id:hit.id,version:m.version,digest:hash,request:JSON.parse(body.text)},routes=novelV6ReadRouteTable_(()=>true,false).table,jobs=novelV6FixedControl_("NOVEL_V6_RUNTIME_JOBS_BINDING",budget,()=>true),denied=new Set([...v6RuntimeExcludedIds(b,inv,p),hit.id]);
  const current=()=>w.current()&&p.getProperty("NOVEL_V6_RUNTIME_CONFIG")===configRaw&&same(meta(hit.id),m)&&ownerOnly(hit.id)&&priv(meta(folder),folder,active.parentFolderId,F)&&list()?.id===hit.id;
  const sources=rs=>v6PrivateRefreshDisjoint57(routes.rules,rs,active.rootId,meta)&&rs.every(r=>{
   if(denied.has(r.sourceId)||r.sourceId===active.rootId)return false;
   const x=meta(r.sourceId),mime=r.kind==="folder"?F:x?.mimeType;
   if(!mime||r.kind==="file"&&mime===F||!priv(x,r.sourceId,r.parentId,mime)||x.name!==r.sourceName||Object.keys(x.appProperties||{}).some(k=>/^novelV[56]/.test(k)))return false;
   if(r.kind==="file"&&(r.format==="native_text"?mime!=="application/vnd.google-apps.document":mime.startsWith("application/vnd.google-apps.")))return false;
   let id=r.parentId,seen=new Set([r.sourceId]);while(id!==active.rootId){if(denied.has(id)||seen.has(id)||seen.size>32)return false;seen.add(id);const q=meta(id);if(!q||q.mimeType!==F||q.ownedByMe!==true||q.shared!==false||q.trashed!==false||q.driveId||q.parents?.length!==1||Object.keys(q.appProperties||{}).some(k=>/^novelV[56]/.test(k))||!ownerOnly(id))return false;id=q.parents[0];}
   return same(meta(r.sourceId),x);
  });
  const read=k=>JSON.parse(p.getProperty(k)||"null"),write=(k,v)=>{const raw=JSON.stringify(v);p.setProperty(k,raw);if(p.getProperty(k)!==raw)throw Error("V6_REFRESH_PROPERTY_READBACK");};
  const verify=o=>{const x=meta(o.id);if(!priv(x,o.id,o.parent,o.mime)||x.name!==o.name||x.appProperties?.novelV6Writer!==writer||x.appProperties?.novelV6Derived!=="PRIVATE_CONTROL_REFRESH"||x.appProperties?.novelV6Intent!==o.intent||Number(x.size)!==byteLength(o.body))return false;const q=readBody(o.id);return q.text===o.body&&q.bytes===byteLength(o.body)&&same(meta(o.id),x);};
  return v6PrivateRefreshStep57(S,{current,active:()=>read(V6_PRIVATE_CONTROL_ACTIVE),pending:()=>read(V6_PRIVATE_REFRESH_57),save:v=>write(V6_PRIVATE_REFRESH_57,v),commit:v=>write(V6_PRIVATE_CONTROL_ACTIVE,v),digest,byteLength,sources,allocate:()=>novelV5Call_("drive",()=>Drive.Files.generateIds({count:2,space:"drive",type:"files"})).ids,exists:id=>!!meta(id),verify,create:o=>{const x=novelV5Call_("drive",()=>Drive.Files.create({id:o.id,name:o.name,mimeType:o.mime,parents:[o.parent],appProperties:{novelV6Writer:writer,novelV6Derived:"PRIVATE_CONTROL_REFRESH",novelV6Intent:o.intent}},Utilities.newBlob(o.body,o.mime),{fields:"id"}));if(x.id!==o.id)throw Error("V6_REFRESH_CREATE_ID");}},active,carrier,routes,jobs);
 });
}
function testV6PrivateRefresh57(S){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n);},fail=f=>{try{f();return false;}catch(e){return true;}},digest=s=>{let h=2166136261;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);},same=(a,b)=>S.canonical(a)===S.canonical(b),D="a".repeat(64),J="b".repeat(64),baseRoute={folderId:"control",fileId:"oldr"},baseJobs={folderId:"control",fileId:"oldj"};
 const br={writerId:"writer",folderId:"activefolder",controlFolderId:"activefolder",fileId:"route2",bytes:30,digest:D,ownerApproved:true},bj={...br,fileId:"jobs2",digest:J};delete bj.controlFolderId;
 const initial={schema:1,writerId:"writer",rootId:"root",setupPin:D,parentFolderId:"control",route:br,jobs:bj,routeSeal:{writerId:"writer",fileId:"route2",controlFolderId:"activefolder",revision:2,digest:D},publicWritesAuthorized:false};
 const old={key:"old",kind:"file",sourceId:"oldsrc",parentId:"root",sourceName:"old.txt",destination:"小說/Old/old.txt",layout:"plain",format:"raw",reviewed:true,projectId:"old",lineId:"line",edition:"parallel"},rule={key:"new",kind:"folder",sourceId:"newfolder",parentId:"root",sourceName:"Gemini",destination:"小說/New/01_章節/GEMINI_120章起",layout:"chapter",format:"auto",reviewed:true,projectId:"new",lineId:"line",edition:"parallel",firstChapter:120};
 const routes={schema:1,revision:2,rules:[old]},jobs={schema:1,ownerApproved:true,revision:2,digest:J,jobs:[],autoDrive:[{routeKey:"old",routeRevision:2,privateApproved:true,publicPlacementRequested:false,representations:["RAW"]}],autoNative:[],autoMirror:[{prefix:"小說/Old",privateMirrorApproved:true,versionArchiveApproved:true,extensions:["txt"]}]},request={schema:1,ownerApproved:true,expectedRouteRevision:2,expectedRouteDigest:D,expectedJobsDigest:J,additions:[rule]},carrier={id:"carrier",version:"1",digest:"c".repeat(64),request};
 const plan=(q=request,j=jobs)=>v6PrivateRefreshPlan57(S,createRuleCore(),routes,j,q,initial);
 const n=plan();ok("new folder route appended, prior rule and mirror unchanged",same(n.routes.rules[0],old)&&same(n.jobs.autoMirror,jobs.autoMirror)&&n.routes.revision===3&&n.jobs.revision===3&&n.jobs.autoDrive.every(x=>x.routeRevision===3&&!x.publicPlacementRequested));
 ok("native and raw jobs attached for newly approved folder",n.jobs.autoDrive[1].representations.length===3&&n.jobs.autoNative[0].routeKey==="new");
 ok("stale digest, unapproved input, unknown fields rejected",fail(()=>plan({...request,expectedJobsDigest:D}))&&fail(()=>plan({...request,ownerApproved:false}))&&fail(()=>plan({...request,publicWritesEnabled:true})));
 ok("existing public rule cannot be repinned by private update",fail(()=>plan(request,{...jobs,autoDrive:[{...jobs.autoDrive[0],publicPlacementRequested:true}]})));
 ok("duplicate identity and overlapping destination rejected",fail(()=>plan({...request,additions:[{...rule,sourceId:old.sourceId}]}))&&fail(()=>plan({...request,additions:[{...rule,destination:old.destination}]})));
 const meta=(id,parent,mime="application/vnd.google-apps.folder")=>({id,parents:[parent],mimeType:mime,trashed:false}),m={oldsrc:meta("oldsrc","root","text/plain"),newfolder:meta("newfolder","root"),sub:meta("sub","newfolder"),nested:meta("nested","sub","text/plain")},lookup=id=>m[id];
 ok("independent source trees allowed",v6PrivateRefreshDisjoint57([old],[rule],"root",lookup));
 ok("new folder cannot absorb old file under a deep descendant",!v6PrivateRefreshDisjoint57([{...old,sourceId:"nested"}],[rule],"root",lookup));
 ok("new exact file cannot enter existing folder scope",!v6PrivateRefreshDisjoint57([rule],[{...old,sourceId:"nested"}],"root",lookup));
 ok("overlap between new additions rejected",!v6PrivateRefreshDisjoint57([],[rule,{...old,sourceId:"nested"}],"root",lookup));
 ok("unknown old ancestry holds a new folder instead of blocking prior routes",!v6PrivateRefreshDisjoint57([{...old,sourceId:"unknown"}],[rule],"root",lookup));
 const src={id:"chapter",name:"121_章.txt",mime:"text/plain",version:"1",parents:["newfolder"],epoch:"e",originMeta:{ownedByMe:true,shared:false,trashed:false,tags:{}}},folder={id:"newfolder",name:"Gemini",mime:"application/vnd.google-apps.folder",version:"1",parents:["root"],epoch:"e"},mirror={id:"mirror",name:"小說",mime:"application/vnd.google-apps.folder",version:"1",parents:["root"],epoch:"e"},snapshot={ledger:{scope:"user",phase:"LIVE",complete:true,epoch:"e",revision:1,rows:{chapter:src,newfolder:folder,mirror}},binding:{rootId:"root",mirrorId:"mirror",anchor:[{id:"mirror",name:"小說"}]},observed:{inventoryRevision:1,epoch:"e",sharedRosterEmpty:true},artifactView:null};
 const auto=v6AutomaticDriveJobs(createRuleCore(),createV6FormatPolicy(),snapshot,n.routes,n.jobs.autoDrive,[]);
 ok("existing automatic dispatcher discovers a new chapter without reinstall",auto.jobs.length===1&&auto.jobs[0].autoPath==="小說/New/01_章節/GEMINI_120章起/121_章_Gemini版.txt"&&!auto.jobs[0].publicPlacementRequested);
 function fixture(){
  const f={active:initial,pending:null,files:new Map(),live:true,source:true,alloc:0,creates:0,commits:0,lost:false};
  const e={current:()=>f.live,active:()=>f.active,pending:()=>f.pending,save:x=>{f.pending=JSON.parse(JSON.stringify(x));},commit:x=>{f.commits++;f.active=JSON.parse(JSON.stringify(x));},digest,byteLength:s=>unescape(encodeURIComponent(s)).length,sources:()=>f.source,allocate:()=>{f.alloc++;return ["r"+(f.alloc+2),"j"+(f.alloc+2)];},exists:id=>f.files.has(id),verify:o=>same(o,f.files.get(o.id)),create:o=>{f.files.set(o.id,o);f.creates++;if(f.lost)throw Error("lost");}};
  f.step=(c=carrier,r=routes,j=jobs)=>v6PrivateRefreshStep57(S,e,f.active,c,r,j);f.env=e;return f;
 }
 let f=fixture();ok("no request leaves active pair intact",f.step(null).status==="NO_PRIVATE_ROUTE_UPDATE"&&f.creates===0);
 f.step();f.step();ok("both files created before switching active pair",f.active===initial&&f.creates===2&&f.commits===0);
 ok("single pointer changes both bindings together",f.step().status==="PRIVATE_ROUTE_UPDATE_APPLIED"&&f.active.routeSeal.revision===3&&f.commits===1&&f.active.publicWritesAuthorized===false);
 ok("replayed carrier is idempotent",f.step().status==="PRIVATE_ROUTE_UPDATE_ALREADY_APPLIED"&&f.creates===2);
 const props=new Map([["NOVEL_V6_ROUTE_TABLE_BINDING",JSON.stringify(baseRoute)],["NOVEL_V6_RUNTIME_JOBS_BINDING",JSON.stringify(baseJobs)],[V6_PRIVATE_CONTROL_ACTIVE,JSON.stringify(f.active)],[V6_PRIVATE_CONTROL_PENDING,JSON.stringify({schema:1,next:3,setupPin:D,ids:["activefolder","route2","jobs2"]})]]),pp={getProperty:k=>props.get(k)||null};
 ok("existing effective reader accepts new pair, original receipt retained",v6EffectivePrivateControl(pp,"NOVEL_V6_ROUTE_TABLE_BINDING","writer").binding.fileId==="r3"&&v6EffectivePrivateControl(pp,"NOVEL_V6_RUNTIME_JOBS_BINDING","writer").binding.fileId==="j3");
 const prev=f.active,nt={...n.jobs,digest:prev.jobs.digest},q2={...request,expectedRouteRevision:3,expectedRouteDigest:prev.route.digest,expectedJobsDigest:prev.jobs.digest,additions:[{...rule,key:"third",sourceId:"third",destination:"小說/Third/01_章節/GEMINI_120章起"}]},c2={...carrier,version:"2",digest:"d".repeat(64),request:q2};
 f.step(c2,n.routes,nt);f.step(c2,n.routes,nt);ok("second revision reuses same update channel without reinstall",f.step(c2,n.routes,nt).status==="PRIVATE_ROUTE_UPDATE_APPLIED"&&f.active.routeSeal.revision===4&&f.creates===4&&same(f.active.refresh.initialIds,prev.refresh.initialIds));
 f=fixture();f.lost=true;ok("lost create response retains reserved IDs",fail(f.step)&&f.pending.next===0&&f.creates===1);f.lost=false;f.step();f.step();f.step();ok("resume after interruption creates no duplicate",f.creates===2&&f.alloc===1&&f.commits===1);
 f=fixture();f.step();f.source=false;ok("changed source prevents pointer update",fail(f.step)&&f.commits===0);
 f=fixture();f.step();f.step();f.files.get("r3").body="tampered";ok("tampered control never becomes active",fail(f.step)&&f.commits===0);
 f=fixture();f.step();ok("changed pending request stops without dropping previous controls",fail(()=>f.step({...carrier,digest:"e".repeat(64)}))&&f.active===initial&&f.commits===0);
 f=fixture();f.live=false;ok("runtime change blocks all writes",fail(f.step)&&f.creates===0);
 return out;
}


/* Explicit owner operation for a scoped publication pilot. It is not
 * production cutover, does not edit scope policy or touch V3 triggers. */
function v6ScopedPublicationConfig58(base,writer,enable){
 if(base?.githubReading62)throw Error("V6_SCOPED_PUBLIC_READING_PILOT_ACTIVE");
 const git=base?.bindings?.git;
 if(!base||base.writerId!==writer||base.isolated!==true||base.enabled!==true||base.scheduleApproved!==true||base.bootstrapApproved===true||base.nativeSetupApproved===true||base.readingSetupApproved===true||!Number.isSafeInteger(base.revision)||base.revision<1||base.revision>=Number.MAX_SAFE_INTEGER||!Array.isArray(base.lanes)||!base.lanes.includes("DRIVE")||!git||git.repository!=="Secileya/Novel"||git.branch!=="main"||!Number.isSafeInteger(git.maxBytes)||git.maxBytes<1||git.maxBytes>20*1024*1024)throw Error("V6_SCOPED_PUBLIC_CONFIG");
 if(enable){
  if(base.scopedPublication58===true&&base.publicWritesEnabled===true&&git.enabled===true&&git.ownerApproved===true&&!base.lanes.includes("REVERSE_MATCH"))return base;
  if(base.publicWritesEnabled!==false||git.enabled!==false||git.ownerApproved!==false)throw Error("V6_SCOPED_PUBLIC_BASE");
  return {...base,revision:base.revision+1,scopedPublication58:true,publicWritesEnabled:true,scopedPublication58RestoreReverse:base.lanes.includes("REVERSE_MATCH"),lanes:base.lanes.filter(x=>x!=="REVERSE_MATCH"),bindings:{...base.bindings,git:{...git,enabled:true,ownerApproved:true}}};
 }
 if(base.scopedPublication58!==true)throw Error("V6_SCOPED_PUBLIC_NOT_OURS");
 if(base.publicWritesEnabled===false&&git.enabled===false&&git.ownerApproved===false)return base;
 const lanes=base.scopedPublication58RestoreReverse===true&&!base.lanes.includes("REVERSE_MATCH")?[...base.lanes,"REVERSE_MATCH"]:base.lanes;
 return {...base,revision:base.revision+1,publicWritesEnabled:false,lanes,bindings:{...base.bindings,git:{...git,enabled:false,ownerApproved:false}}};
}
function novelV6ScopedPublication58_(enable){
 const p=PropertiesService.getScriptProperties(),S=NovelV5Store,writer=ScriptApp.getScriptId(),key="NOVEL_V6_RUNTIME_CONFIG",retry="NOVEL_V6_SCOPED_PUBLIC_RETRY",out=status=>({status,overall:"PARTIAL",cutoverAuthorized:false});
 if(novelV5ActiveBudget_)throw Error("V6_SCOPED_PUBLIC_BUSY");
 const l=LockService.getScriptLock();if(!l.tryLock(5000))return out("SCOPED_PUBLIC_BUSY");
 const budget=NovelV5Budget.create(()=>Date.now(),()=>p.getProperty(retry),t=>p.setProperty(retry,String(t)),{ms:75000,fetch:120,drive:180,blob:90});novelV5ActiveBudget_=budget;
 try{
  const raw=p.getProperty(key),base=JSON.parse(raw||"null"),target=v6ScopedPublicationConfig58(base,writer,enable);
  if(enable){
   // An owner must explicitly run this operation after separate approval.
   // Existing V3 is untouched; this is only an opt-in scoped writer pilot.
   if(JSON.parse(p.getProperty("NOVEL_V6_RUNTIME_HEALTH")||"null")?.lease)return out("SCOPED_PUBLIC_LEASE_REVIEW");
   const triggers=ScriptApp.getProjectTriggers();if(triggers.length!==1||triggers[0].getHandlerFunction()!=="novelV6RuntimeTick")return out("SCOPED_PUBLIC_TRIGGER_REVIEW");
   if(!p.getProperty("NOVEL_V6_GITHUB_TOKEN"))return out("SCOPED_PUBLIC_TOKEN_REQUIRED");
   const b=base.bindings,w=v6EffectivePrivateControl(p,"NOVEL_V6_RUNTIME_JOBS_BINDING",writer),table=novelV6FixedControl_("NOVEL_V6_RUNTIME_JOBS_BINDING",budget,()=>true),route=novelV6ReadRouteTable_(()=>true,false),scope=novelV6ReadScopePolicy_(()=>true,false),inv=nsRuleInventoryConfig_().cfg;
   if(!w.active||!w.current()||scope.policy.scopedRuntimeApproved!==true||!Array.isArray(table.autoDrive)||table.autoDrive.some(x=>x.publicPlacementRequested!==false)||!Array.isArray(table.jobs)||table.jobs.some(x=>x.publicPlacementRequested===true))return out("SCOPED_PUBLIC_POLICY_REVIEW");
   const snapshot=novelV6ReadClaimSnapshotUnderLock_(()=>true,b.placement),plan=v6AutomaticDriveJobs(createRuleCore(),createV6FormatPolicy(),snapshot,route.table,table.autoDrive,v6RuntimeExcludedIds(b,inv,p));
   const candidates=v6ScopedPublicationJobs58(route.table,scope,snapshot,plan.jobs).filter(x=>x.publicPlacementRequested);
   if(!candidates.length)return out("SCOPED_PUBLIC_NO_ELIGIBLE_SOURCE");
   const again=novelV6ReadScopePolicy_(()=>true,false);if(again.seal.digest!==scope.seal.digest||!w.current()||p.getProperty(key)!==raw)return out("SCOPED_PUBLIC_INPUT_CHANGED");
   // Read access verified; a write-capable owner token must be provided for
   // actual provider commit. No mutation probe, no claim about write rights.
   const head=nsGh_("/git/ref/heads/main").object.sha;if(!/^[a-f0-9]{40}$/.test(head||""))return out("SCOPED_PUBLIC_GIT_REVIEW");
  }
  if(p.getProperty(key)!==raw)return out("SCOPED_PUBLIC_INPUT_CHANGED");
  const next=JSON.stringify(target);if(next!==raw){p.setProperty(key,next);if(p.getProperty(key)!==next)throw Error("V6_SCOPED_PUBLIC_READBACK");}
  return {...out(enable?"SCOPED_PUBLIC_PILOT_ENABLED":"SCOPED_PUBLIC_DISABLED"),publicWritesEnabled:target.publicWritesEnabled,providerWriteVerified:false,v3Changed:false};
 }catch(e){return {...out(e?.v5Deferred?"SCOPED_PUBLIC_DEFERRED":"SCOPED_PUBLIC_REVIEW"),reason:/^V6_SCOPED_PUBLIC_[A-Z_]+$/.test(e?.message||"")?e.message:"SCOPED_PUBLIC_REVIEW"};}
 finally{novelV5ActiveBudget_=null;l.releaseLock();}
}
function novelV6EnableScopedPublication58(){return novelV6ScopedPublication58_(true);}
function novelV6DisableScopedPublication58(){return novelV6ScopedPublication58_(false);}
function testV6ScopedPublication58(S){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n);},fail=f=>{try{f();return false;}catch(e){return true;}},H="a".repeat(64),prefix="小說/P/01_章節/GEMINI_120章起";
 const rule={key:"r",kind:"folder",sourceId:"src",parentId:"root",sourceName:"Gemini",destination:prefix,layout:"chapter",format:"auto",reviewed:true,projectId:"p",lineId:"l",edition:"parallel",firstChapter:120},routes={schema:1,revision:2,rules:[rule]};
 const grant={id:"g",effect:"allow",kind:"folder",sourceId:"src",parentId:"root",sourceName:"Gemini",descendants:false,ownerApproved:true,futureAuthorContentApproved:true,publicMetadataApproved:true,authorRightsScopeApproved:true,automaticTextScreeningApproved:true,privateDataScopeApproved:true,projectId:"p",lineId:"l",routeKey:"r",destinationPrefix:prefix,representations:["RAW","NATIVE_TEXT","NATIVE_DOCX"],mimes:["text/plain","application/vnd.openxmlformats-officedocument.wordprocessingml.document"],maxBytes:1024};
 const scope={policy:{schema:1,repository:"Secileya/Novel",branch:"main",revision:2,scopedRuntimeApproved:true,rules:[grant]},seal:{revision:2,digest:H}};
 const folder=(id,name,parent)=>({id,name,mime:"application/vnd.google-apps.folder",version:"1",parents:[parent],epoch:"e"}),doc=(id,name,mime,parent="src")=>({id,name,mime,version:"1",parents:[parent],epoch:"e",originMeta:{ownedByMe:true,shared:false,trashed:false,tags:{},size:"5"}});
 const rows={mirror:folder("mirror","小說","root"),src:folder("src","Gemini","root"),a:doc("a","121_章.txt","text/plain"),b:doc("b","122_章","application/vnd.google-apps.document"),c:doc("c","123_章.docx","application/vnd.openxmlformats-officedocument.wordprocessingml.document")};
 const snapshot={ledger:{scope:"user",phase:"LIVE",complete:true,epoch:"e",revision:1,rows},binding:{rootId:"root",mirrorId:"mirror",anchor:[{id:"mirror",name:"小說"}]},observed:{inventoryRevision:1,epoch:"e",sharedRosterEmpty:true},artifactView:null},policy=[{routeKey:"r",routeRevision:2,privateApproved:true,publicPlacementRequested:false,representations:["RAW","NATIVE_TEXT","NATIVE_DOCX"]}];
 const plan=v6AutomaticDriveJobs(createRuleCore(),createV6FormatPolicy(),snapshot,routes,policy,[]).jobs,project=(s=scope)=>v6ScopedPublicationJobs58(routes,s,snapshot,plan),publicJobs=x=>x.filter(j=>j.publicPlacementRequested);
 ok("existing dispatcher schedules only approved text; native companion remains private",plan.length===4&&publicJobs(project()).length===2&&publicJobs(project()).every(x=>x.publicScopeDigest===H&&x.publicScopeRevision===2)&&project().find(x=>x.representation==="NATIVE_DOCX").publicPlacementRequested===false);
 ok("route alone or missing scope opt-in never requests publication",publicJobs(project(null)).length===0&&publicJobs(project({...scope,policy:{...scope.policy,scopedRuntimeApproved:false}})).length===0);
 const change=(rules,extra={})=>({...scope,policy:{...scope.policy,rules,...extra}});
 ok("revoked scope reverts to private without losing jobs",project(change([])).length===plan.length&&publicJobs(project(change([]))).length===0);
 ok("explicit deny blocks child and entire folder",publicJobs(project(change([grant,{id:"deny",effect:"deny",kind:"file",sourceId:"a",descendants:false}]))).length===1&&publicJobs(project(change([grant,{id:"deny",effect:"deny",kind:"folder",sourceId:"src",descendants:true}]))).length===0);
 ok("broader, moved or ambiguous rule not selected",publicJobs(project(change([{...grant,destinationPrefix:"小說/P"}]))).length===0&&publicJobs(project(change([{...grant,sourceName:"other"}]))).length===0&&publicJobs(project(change([grant,{...grant,id:"second"}]))).length===0);
 ok("separate screening/rights opt-in is required",publicJobs(project(change([{...grant,automaticTextScreeningApproved:false}]))).length===0&&publicJobs(project(change([{...grant,privateDataScopeApproved:false}]))).length===0);
 const changed={...scope,policy:{...scope.policy,revision:3},seal:{revision:3,digest:"b".repeat(64)}};
 ok("new policy revision changes queue job identity even with same path",publicJobs(project(changed))[0].publicScopeDigest!==publicJobs(project())[0].publicScopeDigest&&S.canonical(publicJobs(project(changed))[0])!==S.canonical(publicJobs(project())[0]));
 const rootRule={...rule,kind:"file",sourceId:"rootdoc",sourceName:"稿.txt",destination:"小說/P/稿.txt",layout:"plain",format:"raw"};delete rootRule.firstChapter;
 const rootRoutes={schema:1,revision:2,rules:[rootRule]},rootRows={...rows,rootdoc:doc("rootdoc","稿.txt","text/plain","root")},rootSnapshot={...snapshot,ledger:{...snapshot.ledger,rows:rootRows}},rootPlan=v6AutomaticDriveJobs(createRuleCore(),createV6FormatPolicy(),rootSnapshot,rootRoutes,policy,[]).jobs,rootGrant={...grant,kind:"file",sourceId:"rootdoc",sourceName:"稿.txt",destinationPrefix:"小說/P"};
 ok("root exact file may schedule without broad folder authorization",publicJobs(v6ScopedPublicationJobs58(rootRoutes,change([rootGrant]),rootSnapshot,rootPlan)).length===1&&publicJobs(v6ScopedPublicationJobs58(rootRoutes,scope,rootSnapshot,rootPlan)).length===0);
 const base={writerId:"writer",isolated:true,revision:2,enabled:true,scheduleApproved:true,publicWritesEnabled:false,lanes:["INVENTORY","MIRROR","DRIVE","NATIVE","REVERSE_MATCH"],bindings:{git:{repository:"Secileya/Novel",branch:"main",maxBytes:1024,enabled:false,ownerApproved:false}}},config=v6ScopedPublicationConfig58(base,"writer",true);
 ok("owner pilot transition changes only public binding and incompatible private diagnostic",config.publicWritesEnabled===true&&config.bindings.git.enabled===true&&config.revision===3&&config.lanes.join(",")==="INVENTORY,MIRROR,DRIVE,NATIVE"&&base.lanes.includes("REVERSE_MATCH"));
 ok("idempotent enable and foreign/disabled config rejected",v6ScopedPublicationConfig58(config,"writer",true)===config&&fail(()=>v6ScopedPublicationConfig58(base,"foreign",true))&&fail(()=>v6ScopedPublicationConfig58({...base,enabled:false},"writer",true)));
 const stopped=v6ScopedPublicationConfig58(config,"writer",false);
 ok("disable restores private sync and reverse diagnostic without stopping triggers",stopped.enabled&&stopped.scheduleApproved&&!stopped.publicWritesEnabled&&!stopped.bindings.git.enabled&&stopped.lanes.join(",")===base.lanes.join(",")&&stopped.revision===4&&v6ScopedPublicationConfig58(stopped,"writer",false)===stopped);
 ok("existing scheduler accepts pilot configuration and still dispatches ordinary lanes",(()=>{let s=null,ran=[];const e={writerId:()=>"writer",now:()=>1,day:()=>"day",uuid:()=>"x",atomic:f=>f(),read:()=>s,write:v=>s=v,run:k=>{ran.push(k);return {status:"DONE"};}};const R=createV6Runtime(e);return R.tick({...config,initializeHealth:true}).lane==="INVENTORY"&&R.tick({...config,initializeHealth:true}).lane==="MIRROR"&&ran.length===2;})());
 return out;
}

/* Owner places the single reviewed JSON in the installed private control
 * folder. Discover and seal it without manual file IDs. No source write
 * authority, and never activated by default private startup. */
function novelV6GithubReadingPilot62_(enable){
 const p=PropertiesService.getScriptProperties(),S=NovelV5Store,key="NOVEL_V6_RUNTIME_CONFIG",bk="NOVEL_V6_GITHUB_READING_BINDING",writer=ScriptApp.getScriptId(),out=status=>({status,overall:"PARTIAL",providerWriteVerified:false,cutoverAuthorized:false,v3Changed:false});
 if(novelV5ActiveBudget_)throw Error("V6_GIT_READING_PILOT_BUSY");
 const l=LockService.getScriptLock();if(!l.tryLock(5000))return out("GIT_READING_PILOT_BUSY");
 const retry="NOVEL_V6_GIT_READING_PILOT_RETRY",budget=NovelV5Budget.create(()=>Date.now(),()=>p.getProperty(retry),t=>p.setProperty(retry,String(t)),{ms:75000,fetch:100,drive:100,blob:60});novelV5ActiveBudget_=budget;
 try{
  const raw=p.getProperty(key),base=JSON.parse(raw||"null"),oldBinding=p.getProperty(bk);let pin=null,binding=oldBinding;
  if(enable){
   if(JSON.parse(p.getProperty("NOVEL_V6_RUNTIME_HEALTH")||"null")?.lease)return out("GIT_READING_PILOT_LEASE_REVIEW");
   const ts=ScriptApp.getProjectTriggers();if(ts.length!==1||ts[0].getHandlerFunction()!=="novelV6RuntimeTick")return out("GIT_READING_PILOT_TRIGGER_REVIEW");
   if(!p.getProperty("NOVEL_V6_GITHUB_TOKEN"))return out("GIT_READING_PILOT_TOKEN_REQUIRED");
   const control=JSON.parse(p.getProperty("NOVEL_V6_SCOPE_POLICY_BINDING")||"null"),folder=control?.folderId;
   if(!v6SharedFileId(folder)||control.writerId!==writer)return out("GIT_READING_PILOT_CONTROL_REVIEW");
   const list=novelV5Call_("drive",()=>Drive.Files.list({q:"'"+folder+"' in parents and trashed=false and name='NOVEL_V6_GITHUB_READING.json'",fields:"nextPageToken,incompleteSearch,files(id)",pageSize:3,spaces:"drive"}));
   if(list.nextPageToken||list.incompleteSearch||list.files?.length!==1||!v6SharedFileId(list.files[0].id))return out("GIT_READING_PILOT_POLICY_REQUIRED");
   const id=list.files[0].id,digest=a=>Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,a).map(x=>((x+256)%256).toString(16).padStart(2,"0")).join(""),encode=s=>Utilities.newBlob(s,"application/json").getBytes(),read=k=>{const x=novelV5Call_("blob",()=>DriveApp.getFileById(k).getBlob()),bytes=x.getBytes();if(bytes.length>1024*1024)throw Error("V6_GIT_READING_POLICY_SIZE");return {text:x.getDataAsString("UTF-8"),bytes:bytes.length,digest:digest(bytes)};},m=k=>novelV5Call_("drive",()=>Drive.Files.get(k,{fields:"id,name,mimeType,parents,version,size,ownedByMe,shared,trashed,driveId",supportsAllDrives:true})),ownerOnly=k=>{const x=novelV5Call_("drive",()=>Drive.Permissions.list(k,{fields:"nextPageToken,permissions(type,role)",supportsAllDrives:true}));return !x.nextPageToken&&x.permissions?.length===1&&x.permissions[0].type==="user"&&x.permissions[0].role==="owner";};
   // Verify ownership before downloading candidate policy bytes.
   if(!ownerOnly(folder)||!ownerOnly(id)||m(id)?.name!=="NOVEL_V6_GITHUB_READING.json")return out("GIT_READING_PILOT_CONTROL_REVIEW");
   const a=read(id),b={writerId:writer,fileId:id,folderId:folder,bytes:a.bytes,digest:a.digest,ownerApproved:true},snap=()=>readV6LegacySnapshot({held:()=>true,writerId:()=>writer,meta:k=>{const x=m(k);if(k===id&&x.name!=="NOVEL_V6_GITHUB_READING.json")throw Error("V6_GIT_READING_POLICY_NAME");return x;},ownerOnly,read,digestText:s=>digest(encode(s))},b);
   const R=createV6GithubReading(),s=snap(),policy=v6GithubReadingPilotPolicy62(R,s);pin={digest:policy.digest,revision:policy.revision};binding=JSON.stringify(b);
   if(!v6GithubReadingRepoPublic62())return out("GIT_READING_PILOT_REPO_REVIEW");
   const head=nsGh_("/git/ref/heads/main").object.sha,tree=novelV6ReadingTreeAt_(head);
   if(!v6GithubReadingPilotJobs62(R,s,pin,tree,base.bindings.git.maxBytes).some(j=>j.sourcePath))return out("GIT_READING_PILOT_NO_ELIGIBLE_SOURCE");
   v6GithubReadingPilotPolicy62(R,snap(),pin);
   if(nsGh_("/git/ref/heads/main").object.sha!==head||p.getProperty(bk)!==oldBinding)return out("GIT_READING_PILOT_INPUT_CHANGED");
  }
  const target=v6GithubReadingConfig62(base,writer,pin);
  if(p.getProperty(key)!==raw)return out("GIT_READING_PILOT_INPUT_CHANGED");
  // Pin high water mark across disable/re-enable; a half completed binding
  // update stops old runtime through digest mismatch, never widens scope.
  const hk="NOVEL_V6_GITHUB_READING_HIGH_WATER62",water=JSON.parse(p.getProperty(hk)||"null");
  if(enable){
   if(water&&(!v6GithubReadingPin62(water)||water.revision>pin.revision||water.revision===pin.revision&&water.digest!==pin.digest))return out("GIT_READING_PILOT_POLICY_ROLLBACK");
   p.setProperty(hk,JSON.stringify(pin));if(p.getProperty(hk)!==JSON.stringify(pin))throw Error("V6_GIT_READING_PILOT_READBACK");
   if(binding!==oldBinding){p.setProperty(bk,binding);if(p.getProperty(bk)!==binding)throw Error("V6_GIT_READING_PILOT_READBACK");}
  }
  if(target!==base){const s=JSON.stringify(target);p.setProperty(key,s);if(p.getProperty(key)!==s)throw Error("V6_GIT_READING_PILOT_READBACK");}
  return {...out(enable?"GIT_READING_PILOT_ENABLED":"GIT_READING_PILOT_DISABLED"),publicSourceWritesEnabled:false,derivativePilotEnabled:v6GithubReadingEnabled62(target)};
 }catch(e){return out(e?.v5Deferred?"GIT_READING_PILOT_DEFERRED":"GIT_READING_PILOT_REVIEW");}
 finally{novelV5ActiveBudget_=null;l.releaseLock();}
}
function novelV6EnableGithubReading62(){return novelV6GithubReadingPilot62_(true);}
function novelV6DisableGithubReading62(){return novelV6GithubReadingPilot62_(false);}
