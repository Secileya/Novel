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
