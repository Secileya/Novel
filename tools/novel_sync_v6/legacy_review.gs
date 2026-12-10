/* V6 legacy review: read-only candidate evidence. No adoption, repair, public
 * grant, move, deletion, creation or placement-journal mutation. */
function v6LegacyReviewPlan(plan,placementRows,approvedJobs){
 const safe=p=>typeof p==="string"&&p.startsWith("小說/")&&p.length<=1800&&p.split("/").length>=3&&p.split("/").every(x=>x&&x!=="."&&x!==".."&&!x.startsWith(".")&&!/[\\\u0000-\u001f\u007f]/.test(x))&&!/(?:secret|credential|password|token|私密|密碼|金鑰|衍生閱讀|歷史版本|待審原件|核驗清冊|_GitHub版本_|_Drive異版_)/i.test(p);
 const id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),blob=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x);
 if(!plan||plan.authority!=="PRIVATE_SNAPSHOT_DIAGNOSTIC_ONLY"||!blob(plan.head)||!Array.isArray(plan.rows)||plan.rows.length>200000||!placementRows||!Array.isArray(approvedJobs)||approvedJobs.length>100000)throw Error("V6_LEGACY_REVIEW_SCOPE");
 const jobs=new Map(),hints=new Map(),byId=new Map(),byPath=new Map(),git=new Map();
 const add=(m,k,v)=>{if(!m.has(k))m.set(k,[]);m.get(k).push(v);};
 for(const j of approvedJobs)if(j.kind==="MIRROR"){if(jobs.has(j.path))throw Error("V6_LEGACY_REVIEW_DUP_JOB");jobs.set(j.path,j);}
 for(const r of Object.values(placementRows))if(r.kind==="LEGACY_PATH_HINT"){
  if(r.authority!=="HISTORY_ONLY"||!blob(r.legacyCommit)||!blob(r.legacyBlob)||!id(r.objectId)||typeof r.path!=="string"||hints.has(r.path))throw Error("V6_LEGACY_REVIEW_HINT");
  hints.set(r.path,r);add(byId,r.objectId,r.path);
 }
 for(const r of plan.rows){
  if(r.kind==="GIT_PATH"){if(git.has(r.path))throw Error("V6_LEGACY_REVIEW_DUP_PATH");git.set(r.path,r);}
  if(["GIT_PATH","DRIVE_MIRROR"].includes(r.kind)&&typeof r.path==="string"&&Array.isArray(r.driveIds)){
   if(!Number.isSafeInteger(r.driveCount)||r.driveCount<r.driveIds.length||r.driveIds.some(x=>!id(x)))throw Error("V6_LEGACY_REVIEW_MIRROR");
   for(const oid of r.driveIds)add(byPath,oid,{path:r.path,count:r.driveCount});
  }
 }
 const out=[];
 for(const [path,hint] of hints){
  const job=jobs.get(path),g=git.get(path);if(!job||!safe(path)||!g||!job.gitEntry||job.gitEntry.sha!==g.blob||job.gitEntry.size!==g.bytes)continue;
  const observed=byPath.get(hint.objectId)||[],unique=observed.length===1&&observed[0].count===1&&safe(observed[0].path),other=unique?observed[0].path:null;
  const reason=byId.get(hint.objectId).length!==1?"LEGACY_ID_REUSED_REVIEW":hint.legacyBlob!==g.blob?"LEGACY_GIT_VERSION_CHANGED_REVIEW":observed.length&&!unique?"LEGACY_LOCATION_AMBIGUOUS_REVIEW":other===path?"LEGACY_EXPECTED_LOCATION_CANDIDATE":other?"LEGACY_OTHER_LOCATION_CANDIDATE":"LEGACY_ID_NOT_OBSERVED_REVIEW";
  out.push({authority:"PRIVATE_LEGACY_REVIEW_ONLY",overall:"PARTIAL",path,head:plan.head,hint,job,observedPath:other,reason});
 }
 return out.sort((a,b)=>a.path<b.path?-1:a.path>b.path?1:0);
}
function verifyV6LegacyReview(env,c){
 const same=(a,b)=>env.canonical(a)===env.canonical(b),hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),valid=b=>b&&Number.isSafeInteger(b.length)&&b.length>=0&&b.length<=env.maxBytes;
 const out=(status,extra={})=>({authority:"PRIVATE_LEGACY_REVIEW_ONLY",overall:"PARTIAL",path:c.path,observedPath:c.observedPath,gitCommit:c.head,legacyCommit:c.hint.legacyCommit,legacyBlob:c.hint.legacyBlob,objectId:c.hint.objectId,status,freshByteReadback:false,adoptionApproved:false,repairApproved:false,publicationAuthority:"NOT_ASSESSED",...extra});
 const guard=()=>env.authorized()===true&&env.head()===c.head;
 if(!guard())return out("LEGACY_INPUT_CHANGED");
 if(!["LEGACY_EXPECTED_LOCATION_CANDIDATE","LEGACY_OTHER_LOCATION_CANDIDATE","LEGACY_ID_NOT_OBSERVED_REVIEW"].includes(c.reason))return out(c.reason);
 const dest=env.locateMirror(c.path);
 if(dest.status==="EXISTS"&&dest.meta.id!==c.hint.objectId)return out("LEGACY_DESTINATION_DIFFERENT_ID_REVIEW");
 if(dest.status!=="EXISTS"&&dest.status!=="ABSENT")return out("LEGACY_DESTINATION_"+dest.status+"_REVIEW");
 const actualPath=c.observedPath||c.path,loc=actualPath===c.path?dest:env.locateMirror(actualPath);
 if(loc.status!=="EXISTS"||loc.meta.id!==c.hint.objectId)return out("LEGACY_ID_OR_LOCATION_NOT_VERIFIED");
 if(actualPath!==c.path&&dest.status!=="ABSENT")return out("LEGACY_DESTINATION_OCCUPIED_REVIEW");
 const m=loc.meta,owner=m.ownedByMe===true&&m.shared===false&&m.trashed===false&&!m.driveId&&m.canDownload===true&&typeof m.version==="string"&&/^[0-9]{1,40}$/.test(m.version);
 if(!owner||!env.ownerOnly(m.id)||m.mime!==c.job.mime||!/^[0-9]+$/.test(String(m.size))||Number(m.size)>env.maxBytes)return out("LEGACY_PERMISSION_FORMAT_OR_SIZE_REVIEW");
 const e=c.job.gitEntry,p=env.locateGit(c.head,c.path);
 if(!p||p.commit!==c.head||p.path!==c.path||p.blob!==c.hint.legacyBlob||p.blob!==e.sha||p.bytes!==e.size||p.mode!==e.mode||!["100644","100755"].includes(p.mode)||p.bytes>env.maxBytes)return out("LEGACY_GIT_PIN_OR_SIZE_REVIEW");
 const g=env.readGit(p),r=env.readMirror(m.id);
 if(!valid(g)||g.length!==p.bytes||env.gitBlob(g)!==p.blob||!r||!same(r.meta,m)||!valid(r.bytes)||r.bytes.length!==Number(m.size))return out("LEGACY_READBACK_REVIEW");
 const gs=env.digestBytes(g),ds=env.digestBytes(r.bytes);
 if(!hex(gs)||!hex(ds))throw Error("V6_LEGACY_REVIEW_HASH");
 const equal=g.length===r.bytes.length&&g.every((v,i)=>(v&255)===(r.bytes[i]&255))&&gs===ds;
 if(!guard()||!env.ownerOnly(m.id)||!same(env.locateMirror(c.path),dest)||!same(env.locateMirror(actualPath),loc)||!guard())return out("LEGACY_INPUT_CHANGED");
 const status=!equal?"LEGACY_RAW_BYTES_DIFFER_REVIEW":actualPath===c.path?"LEGACY_EXACT_ADOPTION_CANDIDATE":"LEGACY_EXACT_WRONG_LOCATION_CANDIDATE";
 return out(status,{freshByteReadback:true,comparison:equal?"EXACT_RAW_BYTES":"RAW_BYTES_DIFFER",git:{blob:p.blob,sha256:gs,bytes:g.length},drive:{id:m.id,version:m.version,parentId:loc.parentId,sha256:ds,bytes:r.bytes.length},expectedParentId:dest.parentId});
}
function testV6LegacyReview(){
 const H="a".repeat(40),G="b".repeat(40),P="小說/作品/章.txt",Q="小說/錯位/章.txt",id="legacy",job={kind:"MIRROR",path:P,mime:"text/plain",gitEntry:{sha:G,size:2,mode:"100644",type:"blob"}},hint={kind:"LEGACY_PATH_HINT",authority:"HISTORY_ONLY",path:P,legacyCommit:H,legacyBlob:G,objectId:id};
 const meta={id,version:"1",mime:"text/plain",size:"2",ownedByMe:true,shared:false,trashed:false,canDownload:true,parents:["parent"]},loc={status:"EXISTS",meta,parentId:"parent"},absent={status:"ABSENT",parentId:"expected"},make=(p=P,h=hint,rows=null)=>v6LegacyReviewPlan({authority:"PRIVATE_SNAPSHOT_DIAGNOSTIC_ONLY",head:H,rows:rows||[{kind:"GIT_PATH",path:P,blob:G,bytes:2,driveCount:p===P?1:0,driveIds:p===P?[id]:[]},...(p===Q?[{kind:"DRIVE_MIRROR",path:Q,driveCount:1,driveIds:[id]}]:[])]},{h},[job])[0];
 const env=(p=P)=>({canonical:JSON.stringify,maxBytes:100,authorized:()=>true,head:()=>H,locateMirror:x=>x===p?loc:absent,ownerOnly:()=>true,locateGit:()=>({commit:H,path:P,blob:G,mode:"100644",bytes:2}),readGit:()=>[1,255],gitBlob:()=>G,readMirror:()=>({meta,bytes:[1,-1]}),digestBytes:x=>(x[1]&255)===255?"c".repeat(64):"d".repeat(64)});
 const tests=[],test=(name,f)=>{let pass=false;try{pass=f()===true;}catch(e){}tests.push({name,pass});};
 test("exact identity and signed byte equality",()=>verifyV6LegacyReview(env(),make()).status==="LEGACY_EXACT_ADOPTION_CANDIDATE");
 test("wrong location remains review candidate",()=>{const x=verifyV6LegacyReview(env(Q),make(Q));return x.status==="LEGACY_EXACT_WRONG_LOCATION_CANDIDATE"&&x.adoptionApproved===false&&x.repairApproved===false&&x.expectedParentId==="expected";});
 test("raw differences are not normalized",()=>verifyV6LegacyReview({...env(),readMirror:()=>({meta,bytes:[1,2]})},make()).status==="LEGACY_RAW_BYTES_DIFFER_REVIEW");
 test("same name different ID is not adoption",()=>verifyV6LegacyReview({...env(),locateMirror:()=>({...loc,meta:{...meta,id:"other"}})},make()).status==="LEGACY_DESTINATION_DIFFERENT_ID_REVIEW");
 test("legacy blob changed",()=>verifyV6LegacyReview(env(),make(P,{...hint,legacyBlob:H})).status==="LEGACY_GIT_VERSION_CHANGED_REVIEW");
 test("missing legacy ID is not recreation",()=>verifyV6LegacyReview({...env(),locateMirror:()=>absent},make()).status==="LEGACY_ID_OR_LOCATION_NOT_VERIFIED");
 test("missing parent blocks repair",()=>verifyV6LegacyReview({...env(Q),locateMirror:p=>p===P?{status:"PARENT_MISSING"}:loc},make(Q)).status==="LEGACY_DESTINATION_PARENT_MISSING_REVIEW");
 test("permission revoked",()=>verifyV6LegacyReview({...env(),ownerOnly:()=>false},make()).status==="LEGACY_PERMISSION_FORMAT_OR_SIZE_REVIEW");
 test("native conversion not raw adoption",()=>verifyV6LegacyReview({...env(),locateMirror:()=>({...loc,meta:{...meta,mime:"application/vnd.google-apps.document"}})},make()).status==="LEGACY_PERMISSION_FORMAT_OR_SIZE_REVIEW");
 test("size limited",()=>verifyV6LegacyReview({...env(),maxBytes:1},make()).status==="LEGACY_PERMISSION_FORMAT_OR_SIZE_REVIEW");
 test("head changed",()=>verifyV6LegacyReview({...env(),head:()=>G},make()).status==="LEGACY_INPUT_CHANGED");
 test("late authority revoked",()=>{let n=0;return verifyV6LegacyReview({...env(),authorized:()=>++n===1},make()).status==="LEGACY_INPUT_CHANGED";});
 test("late location changed",()=>{let n=0;return verifyV6LegacyReview({...env(),locateMirror:()=>++n===1?loc:absent},make()).status==="LEGACY_INPUT_CHANGED";});
 test("duplicate location is held",()=>make(P,hint,[{kind:"GIT_PATH",path:P,blob:G,bytes:2,driveCount:2,driveIds:[id,"other"]}]).reason==="LEGACY_LOCATION_AMBIGUOUS_REVIEW");
 test("wrong Git pin held",()=>verifyV6LegacyReview({...env(),locateGit:()=>({commit:H,path:Q,blob:G,mode:"100644",bytes:2})},make()).status==="LEGACY_GIT_PIN_OR_SIZE_REVIEW");
 test("no authorization from hints alone",()=>v6LegacyReviewPlan({authority:"PRIVATE_SNAPSHOT_DIAGNOSTIC_ONLY",head:H,rows:[]},{h:hint},[]).length===0);
 return {passed:tests.filter(t=>t.pass).length,total:tests.length,tests};
}
