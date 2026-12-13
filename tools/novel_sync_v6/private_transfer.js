/* V6 NEW: one representation per step, private durable intent and exact readback. No public write or production scheduler. */
function createV6PrivateTransfer(){
 const hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x), id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x), version=x=>typeof x==="string"&&/^[0-9]{1,40}$/.test(x);
 const statuses=["WRITE_INTENT","PRIVATE_VERIFIED"];
 function fail(s){throw Error(s);}
 function binding(b){if(!b||!id(b.writerId)||!id(b.folderId)||!id(b.rootId)||b.folderId===b.rootId||b.scope!=="PRIVATE_ISOLATED"||b.approved!==true||!Number.isSafeInteger(b.maxBytes)||b.maxBytes<1||b.maxBytes>20*1024*1024)fail("V6_PRIVATE_BINDING");return b;}
 function stable(m){if(!m||!id(m.id)||!version(m.version)||m.trashed!==false||m.canDownload!==true||typeof m.name!=="string"||!m.name||typeof m.mime!=="string"||!Array.isArray(m.parents)||m.parents.length!==1||!id(m.parents[0]))fail("V6_SOURCE_METADATA");return [m.id,m.version,m.name,m.mime,m.parents[0],m.modifiedTime||null,m.size===undefined?null:String(m.size),m.sha256Checksum||null];}
 function same(a,b){return JSON.stringify(stable(a))===JSON.stringify(stable(b));}
 function assertScope(io,b){if(!io.checkBinding(b))fail("V6_PRIVATE_SCOPE_CHANGED");}
 function readReceipt(io,b,j){
  assertScope(io,b);
  const object=io.readPrivate(j.objectId,b);
  if(object===null)return null;
  const m=object.meta;
  if(!m||m.id!==j.objectId||!version(m.version)||m.trashed!==false||m.ownedByMe!==true||m.shared!==false||m.driveId||m.name!==j.name||m.mime!==j.mime||!Array.isArray(m.parents)||m.parents.length!==1||m.parents[0]!==b.folderId||!m.appProperties||m.appProperties.novelV6Intent!==j.key||m.appProperties.novelV6Writer!==b.writerId||!object.bytes||object.bytes.length!==j.bytes||io.digestBytes(object.bytes)!==j.sha256)fail("V6_PRIVATE_OBJECT_MISMATCH");
  if(j.destinationVersion&&j.destinationVersion!==m.version)fail("V6_PRIVATE_OBJECT_VERSION_CHANGED");
  return {status:"PRIVATE_VERIFIED",key:j.key,sourceId:j.sourceId,sourceVersion:j.sourceVersion,representation:j.representation,mime:j.mime,proposedPath:j.path,objectId:j.objectId,destinationVersion:m.version,sha256:j.sha256,bytes:j.bytes,privateParent:b.folderId,authority:j.path.startsWith("PRIVATE/")?"PRIVATE_UNCLASSIFIED_ONLY":"PRIVATE_STAGE_ONLY",destinationLocationVerified:false,overall:"PARTIAL"};
 }
 function step(policy,io,b,job){
  binding(b);if(!job||!id(job.sourceId)||!version(job.sourceVersion)||typeof job.representation!=="string")fail("V6_JOB");
  return io.lock(()=>{
   assertScope(io,b);
   // Private scope/route is re-evaluated from the owner-controlled adapter, not from the job.
   const ctl=io.control(job.sourceId,b);
   if(!ctl||ctl.privateApproved!==true||!Number.isSafeInteger(ctl.revision)||ctl.revision<1)return {status:"PRIVATE_APPROVAL_REQUIRED",overall:"PARTIAL"};
   const privateOnly=job.privateOnly===true;
   if(privateOnly?ctl.unclassifiedPrivateApproved!==true:!ctl.route)return {status:"PRIVATE_APPROVAL_REQUIRED",overall:"PARTIAL"};
   const before=io.meta(job.sourceId);stable(before);
   if(before.id!==job.sourceId||before.version!==job.sourceVersion||before.id===b.folderId)return {status:"SOURCE_CHANGED",overall:"PARTIAL"};
   const p=privateOnly?policy.planPrivate(before):policy.plan(before,ctl.route);
   if(p.status!=="PLANNED")return {...p,overall:"PARTIAL"};
   const r=p.representations.find(x=>x.key===job.representation);
   if(!r)fail("V6_REPRESENTATION_NOT_PLANNED");
   const key=io.digestText(JSON.stringify([b.writerId,b.folderId,b.rootId,p.sourceId,p.sourceVersion,r.key,r.mime,r.path]));
   if(!hex(key))fail("V6_INTENT_KEY");
   const existing=io.getJournal(key);
   if(existing){
    if(!statuses.includes(existing.status)||existing.key!==key||existing.sourceId!==p.sourceId||existing.sourceVersion!==p.sourceVersion||existing.representation!==r.key||existing.mime!==r.mime||existing.path!==r.path||!id(existing.objectId)||existing.objectId===before.id||!hex(existing.sha256)||!Number.isSafeInteger(existing.bytes)||existing.bytes<0||existing.bytes>b.maxBytes||existing.name!=="V6_RAW_"+key+(r.key==="NATIVE_DOCX"?".docx":r.key==="NATIVE_TEXT"?".txt":"."+r.path.split(".").pop().toLowerCase())||(existing.status==="PRIVATE_VERIFIED"&&!version(existing.destinationVersion)))fail("V6_JOURNAL_MISMATCH");
    const recovered=readReceipt(io,b,existing);
    if(recovered){
     io.putJournal(key,{...existing,status:"PRIVATE_VERIFIED",destinationVersion:recovered.destinationVersion});
     return {...recovered,currentSourceVerified:same(before,io.meta(job.sourceId)),recovered:true};
    }
    if(existing.status==="PRIVATE_VERIFIED")fail("V6_VERIFIED_OBJECT_MISSING");
   }
   if(r.method==="DOWNLOAD"&&(!/^[0-9]+$/.test(String(before.size))||Number(before.size)>b.maxBytes)){
    if(!existing&&typeof io.readRange==="function"&&/^[0-9]+$/.test(String(before.size))&&Number.isSafeInteger(Number(before.size))&&Number(before.size)>b.maxBytes)return v6RawRangeStep05(io,b,job,ctl,before,r,key,same);
    return {status:"RAW_SIZE_REVIEW",overall:"PARTIAL"};
   }
   io.reserve("SOURCE_READ");
   const bytes=io.readSource(before,r,b);
   if(!bytes||!Number.isSafeInteger(bytes.length)||bytes.length>b.maxBytes)return {status:"REPRESENTATION_SIZE_REVIEW",overall:"PARTIAL"};
   if(r.method==="DOWNLOAD"&&bytes.length!==Number(before.size))fail("V6_RAW_SIZE_MISMATCH");
   const after=io.meta(job.sourceId);
   if(!same(before,after))return {status:"SOURCE_CHANGED_DURING_READ",overall:"PARTIAL"};
   const sha256=io.digestBytes(bytes);if(!hex(sha256))fail("V6_HASH");
   if(existing&&(existing.sha256!==sha256||existing.bytes!==bytes.length))return {status:"INTENT_BYTES_CHANGED_REVIEW",overall:"PARTIAL"};
   let j=existing;
   if(!j){
    const objectId=io.allocateId(b);
    if(!id(objectId)||[before.id,b.folderId,b.rootId].includes(objectId))fail("V6_RESERVED_ID");
    j={status:"WRITE_INTENT",key,sourceId:p.sourceId,sourceVersion:p.sourceVersion,representation:r.key,mime:r.mime,path:r.path,objectId,sha256,bytes:bytes.length,name:"V6_RAW_"+key+(r.key==="NATIVE_DOCX"?".docx":r.key==="NATIVE_TEXT"?".txt":"."+r.path.split(".").pop().toLowerCase())};
    io.putJournal(key,j);
   }
   const fresh=io.control(job.sourceId,b);
   if(!fresh||fresh.privateApproved!==true||fresh.revision!==ctl.revision||privateOnly&&fresh.unclassifiedPrivateApproved!==true||JSON.stringify(fresh.route)!==JSON.stringify(ctl.route)||!same(before,io.meta(job.sourceId)))return {status:"WRITE_RECHECK_REQUIRED",overall:"PARTIAL"};
   assertScope(io,b);io.reserve("WRITE_AND_READBACK");
   // Only the durable preallocated ID is ever used. Uncertain responses throw; no second ID is allocated.
   io.createPrivate(j,bytes,b);
   const receipt=readReceipt(io,b,j);
   if(!receipt)return {status:"PRIVATE_READBACK_PENDING",overall:"PARTIAL"};
   io.putJournal(key,{...j,status:"PRIVATE_VERIFIED",destinationVersion:receipt.destinationVersion});
   return {...receipt,currentSourceVerified:same(before,io.meta(job.sourceId)),recovered:false};
  });
 }
 return {step};
}

function runV6PrivateTransferTests(make,policy){
 const results=[],test=(n,fn)=>{if(!fn())throw Error(n);results.push(n);},fail=fn=>{try{fn();return false;}catch(e){return true;}};
 // Deterministic mock digest tests the protocol, not the cryptographic implementation.
 const digest=a=>{let x=2166136261;for(const c of a)x=Math.imul(x^c,16777619);return (x>>>0).toString(16).padStart(8,"0").repeat(8);};
 const raw=[0,255,13,10,228,184,173,240,159,152,128], base={id:"source",version:"7",name:"原件.txt",mime:"text/plain",parents:["sourceParent"],trashed:false,canDownload:true,size:String(raw.length)};
 const b={writerId:"writer",folderId:"private",rootId:"root",scope:"PRIVATE_ISOLATED",approved:true,maxBytes:1024};
 const job={sourceId:"source",sourceVersion:"7",representation:"RAW"};
 function fixture(){
  let f={m:{...base},bytes:raw.slice(),approved:true,scope:true,alloc:0,writes:0,reads:0,journal:new Map(),objects:new Map(),route:{status:"ROUTED",authority:"ROUTING_ONLY",path:"小說/作品/原件.txt",representation:"RAW"},rev:1};
  f.io={lock:fn=>fn(),checkBinding:()=>f.scope,control:()=>({privateApproved:f.approved,revision:f.rev,route:f.route}),meta:()=>({...f.m}),digestBytes:digest,digestText:s=>digest(Array.from(s).map(c=>c.codePointAt(0))),getJournal:k=>f.journal.get(k),putJournal:(k,v)=>f.journal.set(k,JSON.parse(JSON.stringify(v))),reserve:()=>{},readSource:()=>{f.reads++;return f.bytes.slice();},allocateId:()=>"reserved"+(++f.alloc),readPrivate:k=>f.objects.get(k)||null,createPrivate:(j,bytes)=>{f.writes++;if(f.objects.has(j.objectId))throw Error("409");f.objects.set(j.objectId,{meta:{id:j.objectId,version:"1",name:j.name,mime:j.mime,trashed:false,ownedByMe:true,shared:false,parents:[b.folderId],appProperties:{novelV6Intent:j.key,novelV6Writer:b.writerId}},bytes:bytes.slice()});}};
  f.step=(j=job)=>make().step(policy,f.io,b,j);return f;
 }
 test("raw exact bytes private stage only",()=>{let f=fixture(),r=f.step();return r.status==="PRIVATE_VERIFIED"&&r.destinationLocationVerified===false&&r.authority==="PRIVATE_STAGE_ONLY"&&r.sha256===digest(raw)&&r.overall==="PARTIAL";});
 test("same job no duplicate or reread source bytes",()=>{let f=fixture();f.step();let r=f.step();return r.recovered&&f.writes===1&&f.alloc===1&&f.reads===1;});
 test("lost response after create recovers reserved ID",()=>{let f=fixture(),c=f.io.createPrivate;f.io.createPrivate=(...a)=>{c(...a);throw Error("timeout");};let ok=fail(()=>f.step());f.io.createPrivate=c;return ok&&f.step().recovered&&f.writes===1&&f.alloc===1;});
 test("crash before create reuses same intent",()=>{let f=fixture(),c=f.io.createPrivate;f.io.createPrivate=()=>{throw Error("interrupted");};let ok=fail(()=>f.step());f.io.createPrivate=c;return ok&&f.step().status==="PRIVATE_VERIFIED"&&f.alloc===1;});
 test("different bytes on retry not overwritten",()=>{let f=fixture(),c=f.io.createPrivate;f.io.createPrivate=()=>{throw Error("interrupted");};fail(()=>f.step());f.bytes[0]=2;f.io.createPrivate=c;return f.step().status==="INTENT_BYTES_CHANGED_REVIEW"&&f.writes===0&&f.alloc===1;});
 test("source changes during read",()=>{let f=fixture();f.io.readSource=()=>{f.m.version="8";return raw;};return f.step().status==="SOURCE_CHANGED_DURING_READ"&&f.writes===0;});
 test("route revoked before create",()=>{let f=fixture();f.io.readSource=()=>{f.approved=false;return raw;};return f.step().status==="WRITE_RECHECK_REQUIRED"&&f.writes===0;});
 test("source version missing rejected",()=>{let f=fixture();delete f.m.version;return fail(()=>f.step())&&f.writes===0;});
 test("private scope changed rejected",()=>{let f=fixture();f.scope=false;return fail(()=>f.step())&&f.writes===0;});
 test("size precheck",()=>{let f=fixture();f.m.size="999999";return f.step().status==="RAW_SIZE_REVIEW"&&f.reads===0;});
 test("partial raw read rejected",()=>{let f=fixture();f.bytes.pop();return fail(()=>f.step())&&f.writes===0;});
 test("modified private bytes rejected",()=>{let f=fixture(),r=f.step();f.objects.get(r.objectId).bytes[0]=9;return fail(()=>f.step())&&f.writes===1;});
 test("moved private object rejected",()=>{let f=fixture(),r=f.step();f.objects.get(r.objectId).meta.parents=["elsewhere"];return fail(()=>f.step())&&f.writes===1;});
 test("private object changed version rejected",()=>{let f=fixture(),r=f.step();f.objects.get(r.objectId).meta.version="2";return fail(()=>f.step())&&f.writes===1;});
 test("missing verified object not recreated",()=>{let f=fixture(),r=f.step();f.objects.delete(r.objectId);return fail(()=>f.step())&&f.writes===1;});
 test("shared private object rejected",()=>{let f=fixture(),r=f.step();f.objects.get(r.objectId).meta.shared=true;return fail(()=>f.step());});
 test("native text and DOCX separate stage",()=>{let f=fixture();f.m={...f.m,mime:"application/vnd.google-apps.document",name:"原件",size:undefined};f.route={...f.route,representation:"NATIVE_TEXT"};let a=f.step({...job,representation:"NATIVE_TEXT"});f.bytes=[80,75,3,4];let d=f.step({...job,representation:"NATIVE_DOCX"});return a.objectId!==d.objectId&&a.mime==="text/plain"&&d.proposedPath.endsWith(".docx")&&f.writes===2;});
 test("no source approval no write",()=>{let f=fixture();f.approved=false;return f.step().status==="PRIVATE_APPROVAL_REQUIRED"&&f.reads===0;});
 test("budget before write leaves durable intent",()=>{let f=fixture();f.io.reserve=lane=>{if(lane==="WRITE_AND_READBACK")throw Error("budget");};return fail(()=>f.step())&&f.journal.size===1&&f.writes===0;});
 test("failed journal persistence no write",()=>{let f=fixture();f.io.putJournal=()=>{throw Error("storage");};return fail(()=>f.step())&&f.writes===0;});
 test("approved unclassified raw is privately saved and recoverable",()=>{let f=fixture();f.io.control=()=>({privateApproved:true,unclassifiedPrivateApproved:true,revision:1});let x=f.step({...job,privateOnly:true}),y=f.step({...job,privateOnly:true});return x.authority==="PRIVATE_UNCLASSIFIED_ONLY"&&x.proposedPath.startsWith("PRIVATE/")&&y.recovered&&f.writes===1;});
 test("unclassified mode needs explicit private scope approval",()=>{let f=fixture();f.io.control=()=>({privateApproved:true,revision:1});return f.step({...job,privateOnly:true}).status==="PRIVATE_APPROVAL_REQUIRED"&&f.writes===0;});
 test("unclassified approval withdrawn before write",()=>{let f=fixture(),approved=true;f.io.control=()=>({privateApproved:true,unclassifiedPrivateApproved:approved,revision:1});f.io.readSource=()=>{approved=false;return raw;};return f.step({...job,privateOnly:true}).status==="WRITE_RECHECK_REQUIRED"&&f.writes===0;});
 test("20 MiB raw fixture passes configured boundary and exact readback",()=>{let f=fixture(),n=20*1024*1024;f.bytes=new Uint8Array(n);f.bytes[0]=23;f.bytes[n-1]=255;f.m.size=String(n);let x=make().step(policy,f.io,{...b,maxBytes:n},job);return x.status==="PRIVATE_VERIFIED"&&x.bytes===n&&f.objects.get(x.objectId).bytes[n-1]===255&&f.writes===1;});
 test("20 MiB plus one defers before reading",()=>{let f=fixture(),n=20*1024*1024;f.m.size=String(n+1);return make().step(policy,f.io,{...b,maxBytes:n},job).status==="RAW_SIZE_REVIEW"&&f.reads===0;});
 return results;
}
if(typeof module!=='undefined'&&module.exports){module.exports={createV6PrivateTransfer,runV6PrivateTransferTests};if(require.main===module)console.log(JSON.stringify(runV6PrivateTransferTests(createV6PrivateTransfer,require('./format_policy.js').createV6FormatPolicy())));}

/* B05: lossless binary range preservation, separate from ordinary full-file
 * receipts. Each range has a durable reserved ID and immediate byte readback.
 * Immutable contiguous prefix; no full-file placement or publication claim.
 * Fixed 4 MiB maximum per range, bounded 4096 ranges per source version. */
function v6RawRangeStep05(io,b,job,ctl,before,rep,baseKey,same){
 const n=Number(before.size),step=Math.min(b.maxBytes,4*1024*1024),count=Math.ceil(n/step),hex=x=>/^[a-f0-9]{64}$/.test(x||""),id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),ver=x=>typeof x==="string"&&/^[0-9]{1,40}$/.test(x);
 const out=(status,x={})=>({status,overall:"PARTIAL",authority:"PRIVATE_RANGE_ARCHIVE_ONLY",destinationLocationVerified:false,fullFileReadbackVerified:false,...x});
 if(!Number.isSafeInteger(n)||n<=b.maxBytes||!Number.isSafeInteger(step)||step<1||count>4096||rep.key!=="RAW"||rep.method!=="DOWNLOAD"||before.mime.startsWith("application/vnd.google-apps."))return out("RAW_RANGE_SIZE_REVIEW");
 const key=i=>io.digestText(JSON.stringify(["V6_RAW_RANGE_05",baseKey,n,step,i])),spec=i=>({index:i,start:i*step,end:Math.min(n,(i+1)*step),key:key(i)});
 const check=(j,i)=>{const q=spec(i);if(!j||!["WRITE_INTENT","PRIVATE_VERIFIED"].includes(j.status)||j.key!==q.key||j.rangeBaseKey!==baseKey||j.sourceId!==job.sourceId||j.sourceVersion!==job.sourceVersion||j.representation!=="RAW_RANGE"||j.originalMime!==rep.mime||j.path!==rep.path||j.mime!=="application/octet-stream"||j.name!=="V6_RANGE_"+q.key+".bin"||j.rangeIndex!==i||j.rangeStart!==q.start||j.rangeEnd!==q.end||j.rangeTotal!==n||j.rangeStep!==step||j.bytes!==q.end-q.start||!hex(j.sha256)||!hex(j.prefixSha256)||!id(j.objectId)||[before.id,b.folderId,b.rootId].includes(j.objectId)||j.status==="PRIVATE_VERIFIED"&&!ver(j.destinationVersion))throw Error("V6_RANGE_JOURNAL");return j;};
 const get=i=>{const j=io.getJournal(key(i));return j?check(j,i):null;};
 // Only a verified prefix can advance. Binary search keeps large jobs bounded.
 let lo=0,hi=count;while(lo<hi){const m=Math.floor((lo+hi)/2),j=get(m);if(j?.status==="PRIVATE_VERIFIED")lo=m+1;else hi=m;}
 const i=lo,prior=i?get(i-1):null;
 if(i&&prior?.status!=="PRIVATE_VERIFIED")throw Error("V6_RANGE_PREFIX");
 const current=()=>{const c=io.control(job.sourceId,b);return c?.privateApproved===true&&c.revision===ctl.revision&&c.unclassifiedPrivateApproved===ctl.unclassifiedPrivateApproved&&JSON.stringify(c.route)===JSON.stringify(ctl.route)&&io.checkBinding(b)&&same(before,io.meta(job.sourceId));};
 const readback=j=>{const o=io.readPrivate(j.objectId,b);if(!o)return null;if(typeof io.privateOwnerOnly==="function"&&!io.privateOwnerOnly(j.objectId))throw Error("V6_RANGE_ACL");const m=o.meta;
  if(m.id!==j.objectId||m.ownedByMe!==true||m.shared!==false||m.trashed!==false||m.driveId||m.name!==j.name||m.mime!==j.mime||JSON.stringify(m.parents)!==JSON.stringify([b.folderId])||m.appProperties?.novelV6Intent!==j.key||m.appProperties?.novelV6Writer!==b.writerId||!ver(m.version)||j.destinationVersion&&j.destinationVersion!==m.version||o.bytes.length!==j.bytes||io.digestBytes(o.bytes)!==j.sha256)throw Error("V6_RANGE_READBACK");return m.version;};
 const progress=(done,chain)=>out(done===count?"RAW_RANGE_ARCHIVE_RECORDED_RECHECK_PENDING":"RAW_RANGE_PROGRESS",{rangeProgress:{completed:done,total:count,sourceBytes:n,rangeBytes:step,chainSha256:chain,firstReceiptKey:key(0),allRangesInitiallyReadback:done===count},currentSourceVerified:current()});
 if(!current())return out("RAW_RANGE_SOURCE_CHANGED");
 if(i===count){
  if(!readback(prior))return out("RAW_RANGE_OBJECT_MISSING_REVIEW");
  if(typeof io.getJournalMany!=="function"||typeof io.encodeText!=="function")return progress(i,prior.prefixSha256);
  const manifestKey=io.digestText(JSON.stringify(["V6_RANGE_MANIFEST_05",baseKey,n,step])),name="V6_RANGE_MANIFEST_"+manifestKey+".json";
  if(!hex(manifestKey))throw Error("V6_RANGE_MANIFEST_KEY");
  let manifest=io.getJournal(manifestKey);
  const expected={key:manifestKey,sourceId:job.sourceId,sourceVersion:job.sourceVersion,representation:"RAW_RANGE_MANIFEST",originalMime:rep.mime,mime:"application/json",path:rep.path,name,rangeBaseKey:baseKey,rangeTotal:n,rangeStep:step,rangeCount:count,prefixSha256:prior.prefixSha256,sourceSha256:hex(before.sha256Checksum)?before.sha256Checksum:null};
  if(manifest){
   if(!["WRITE_INTENT","PRIVATE_VERIFIED"].includes(manifest.status)||Object.keys(expected).some(k=>manifest[k]!==expected[k])||!hex(manifest.sha256)||!id(manifest.objectId)||!Number.isSafeInteger(manifest.bytes)||manifest.bytes<1||manifest.bytes>b.maxBytes||[before.id,b.folderId,b.rootId].includes(manifest.objectId))throw Error("V6_RANGE_MANIFEST_INTENT");
   const version=readback(manifest);
   if(version){
    const verified={...manifest,status:"PRIVATE_VERIFIED",destinationVersion:version};io.putJournal(manifestKey,verified);
    const result={...progress(i,prior.prefixSha256),status:"RAW_RANGE_MANIFEST_VERIFIED_RECHECK_PENDING",rangeManifest:{key:manifestKey,objectId:manifest.objectId,sha256:manifest.sha256,bytes:manifest.bytes,destinationVersion:version,allRangesInitiallyReadback:true,fullFileReadbackVerified:false}};
    if(typeof io.getRangeRecheck!=="function"||typeof io.putRangeRecheck!=="function"||typeof io.now!=="function")return result;
    // Independent sequential byte-for-byte recheck of source ranges and
    // stored ranges; never assemble the entire file in GAS memory.
    const now=io.now(),old=io.getRangeRecheck(manifestKey);
    if(!Number.isSafeInteger(now)||now<0||old&&(old.manifestKey!==manifestKey||old.manifestSha256!==verified.sha256||old.manifestVersion!==version||old.sourceVersion!==job.sourceVersion||old.total!==count||!Number.isSafeInteger(old.completed)||old.completed<1||old.completed>count||old.complete!==(old.completed===count)||!hex(old.chainSha256)||!Number.isSafeInteger(old.startedAt)||!Number.isSafeInteger(old.checkedAt)||old.startedAt<0||old.checkedAt<old.startedAt||old.checkedAt>now))return out("RAW_RANGE_RECHECK_STATE_REVIEW");
    const expired=old&&now-old.startedAt>=24*60*60*1000;
    if(old?.complete&&!expired)return {...result,status:"RAW_RANGE_RECHECK_PASS_RECORDED",rangeRecheck:{completed:count,total:count,startedAt:old.startedAt,checkedAt:old.checkedAt,allRangesCompared:true,fullFileReadbackVerified:false}};
    const k=old&&!expired?old.completed:0,row=get(k),previous=k?old.chainSha256:baseKey;
    if(!row||row.status!=="PRIVATE_VERIFIED"||row.prefixSha256!==io.digestText(JSON.stringify([previous,row.rangeStart,row.rangeEnd,row.sha256]))||!current())return out("RAW_RANGE_RECHECK_CHAIN_REVIEW");
    io.reserve("SOURCE_READ");const source=io.readRange(before,row.rangeStart,row.rangeEnd,n),destination=io.readPrivate(row.objectId,b);
    if(!source||!destination||!destination.bytes||source.length!==row.bytes||destination.bytes.length!==row.bytes||typeof io.privateOwnerOnly!=="function"||!io.privateOwnerOnly(row.objectId))return out("RAW_RANGE_RECHECK_OBJECT_REVIEW");
    const m=destination.meta;
    if(!m||m.id!==row.objectId||m.version!==row.destinationVersion||m.name!==row.name||m.mime!==row.mime||m.ownedByMe!==true||m.shared!==false||m.trashed!==false||m.driveId||JSON.stringify(m.parents)!==JSON.stringify([b.folderId])||m.appProperties?.novelV6Writer!==b.writerId||m.appProperties?.novelV6Intent!==row.key||io.digestBytes(source)!==row.sha256||io.digestBytes(destination.bytes)!==row.sha256)return out("RAW_RANGE_RECHECK_BYTES_REVIEW");
    for(let z=0;z<source.length;z++)if((source[z]&255)!==(destination.bytes[z]&255))return out("RAW_RANGE_RECHECK_BYTES_REVIEW");
    if(!current()||k+1===count&&row.prefixSha256!==verified.prefixSha256)return out("RAW_RANGE_RECHECK_SOURCE_REVIEW");
    const end=io.now();if(!Number.isSafeInteger(end)||end<now)return out("RAW_RANGE_RECHECK_CLOCK_REVIEW");
    const next={manifestKey,manifestSha256:verified.sha256,manifestVersion:version,sourceVersion:job.sourceVersion,total:count,completed:k+1,chainSha256:row.prefixSha256,startedAt:k?old.startedAt:now,checkedAt:end,complete:k+1===count};
    io.putRangeRecheck(manifestKey,next);
    return {...result,status:next.complete?"RAW_RANGE_RECHECK_PASS_RECORDED":"RAW_RANGE_RECHECK_PROGRESS",rangeRecheck:{completed:next.completed,total:count,startedAt:next.startedAt,checkedAt:end,allRangesCompared:next.complete,fullFileReadbackVerified:false}};
   }
   if(manifest.status==="PRIVATE_VERIFIED")return out("RAW_RANGE_MANIFEST_MISSING_REVIEW");
  }
  // One sealed journal snapshot; compact receipt index contains no source bytes.
  // Reject gaps, swapped parts, inconsistent chain or duplicate physical IDs.
  const rows=io.getJournalMany(Array.from({length:count},(_,k)=>key(k))),parts=[],seen=new Set();let chain=baseKey;
  if(!Array.isArray(rows)||rows.length!==count)throw Error("V6_RANGE_MANIFEST_ROWS");
  for(let k=0;k<count;k++){
   const row=check(rows[k],k);
   if(row.status!=="PRIVATE_VERIFIED"||seen.has(row.objectId))throw Error("V6_RANGE_MANIFEST_GAP");
   seen.add(row.objectId);chain=io.digestText(JSON.stringify([chain,row.rangeStart,row.rangeEnd,row.sha256]));
   if(chain!==row.prefixSha256)throw Error("V6_RANGE_MANIFEST_CHAIN");
   parts.push({index:k,start:row.rangeStart,end:row.rangeEnd,key:row.key,id:row.objectId,version:row.destinationVersion,name:row.name,sha256:row.sha256,bytes:row.bytes});
  }
  if(chain!==prior.prefixSha256)throw Error("V6_RANGE_MANIFEST_CHAIN");
  const doc={schema:1,authority:"PRIVATE_RANGE_ARCHIVE_ONLY",baseKey,sourceId:job.sourceId,sourceVersion:job.sourceVersion,sourceName:before.name,sourcePath:rep.path,sourceMime:rep.mime,sourceBytes:n,sourceSha256:expected.sourceSha256,rangeBytes:step,chainSha256:chain,allRangesInitiallyReadback:true,fullFileReadbackVerified:false,parts};
  const bytes=io.encodeText(JSON.stringify(doc)),sha256=io.digestBytes(bytes);
  if(!bytes||bytes.length<1||bytes.length>b.maxBytes||!hex(sha256)||!current())return out("RAW_RANGE_MANIFEST_SIZE_OR_SOURCE_REVIEW");
  if(manifest&&(manifest.sha256!==sha256||manifest.bytes!==bytes.length))return out("RAW_RANGE_MANIFEST_BYTES_CHANGED_REVIEW");
  if(!manifest){
   const objectId=io.allocateId(b);if(!id(objectId)||seen.has(objectId)||[before.id,b.folderId,b.rootId].includes(objectId))throw Error("V6_RANGE_MANIFEST_ID");
   manifest={...expected,status:"WRITE_INTENT",objectId,sha256,bytes:bytes.length};io.putJournal(manifestKey,manifest);
  }
  if(!current())return out("RAW_RANGE_SOURCE_CHANGED");
  io.reserve("WRITE_AND_READBACK");io.createPrivate(manifest,bytes,b);
  const version=readback(manifest);if(!version)return out("RAW_RANGE_MANIFEST_READBACK_PENDING");
  io.putJournal(manifestKey,{...manifest,status:"PRIVATE_VERIFIED",destinationVersion:version});
  return {...progress(i,chain),status:"RAW_RANGE_MANIFEST_VERIFIED_RECHECK_PENDING",rangeManifest:{key:manifestKey,objectId:manifest.objectId,sha256,bytes:bytes.length,destinationVersion:version,allRangesInitiallyReadback:true,fullFileReadbackVerified:false}};
 }
 const q=spec(i);if(!hex(q.key))throw Error("V6_RANGE_KEY");
 let j=get(i);const previous=prior?.prefixSha256||baseKey;
 const prefix=sha=>io.digestText(JSON.stringify([previous,q.start,q.end,sha]));
 if(j){if(j.prefixSha256!==prefix(j.sha256))throw Error("V6_RANGE_CHAIN");const rev=readback(j);if(rev){io.putJournal(q.key,{...j,status:"PRIVATE_VERIFIED",destinationVersion:rev});return progress(i+1,j.prefixSha256);}}
 io.reserve("SOURCE_READ");const bytes=io.readRange(before,q.start,q.end,n);
 if(!bytes||bytes.length!==q.end-q.start||!current())return out("RAW_RANGE_SOURCE_CHANGED");
 const sha=io.digestBytes(bytes);if(!hex(sha))throw Error("V6_RANGE_HASH");
 if(j&&j.sha256!==sha)return out("RAW_RANGE_INTENT_BYTES_CHANGED_REVIEW");
 if(!j){
  const objectId=io.allocateId(b);if(!id(objectId)||[before.id,b.folderId,b.rootId].includes(objectId))throw Error("V6_RANGE_RESERVED_ID");
  j={status:"WRITE_INTENT",key:q.key,sourceId:job.sourceId,sourceVersion:job.sourceVersion,representation:"RAW_RANGE",originalMime:rep.mime,mime:"application/octet-stream",path:rep.path,name:"V6_RANGE_"+q.key+".bin",objectId,sha256:sha,bytes:bytes.length,rangeBaseKey:baseKey,rangeIndex:i,rangeStart:q.start,rangeEnd:q.end,rangeTotal:n,rangeStep:step,prefixSha256:prefix(sha)};
  io.putJournal(q.key,j);
 }
 if(!current())return out("RAW_RANGE_SOURCE_CHANGED");
 io.reserve("WRITE_AND_READBACK");io.createPrivate(j,bytes,b);const rev=readback(j);
 if(!rev)return out("RAW_RANGE_READBACK_PENDING");
 io.putJournal(q.key,{...j,status:"PRIVATE_VERIFIED",destinationVersion:rev});return progress(i+1,j.prefixSha256);
}
function testV6RawRange05(){
 const tests=[],ok=(n,v)=>{if(!v)throw Error(n);tests.push(n)},fail=f=>{try{f();return false}catch(_){return true}},digest=b=>{let h=2166136261;for(const x of b)h=Math.imul(h^x,16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);},H=s=>digest(Array.from(s,c=>c.charCodeAt(0)));
 function fixture(){
  const b={writerId:"writer",rootId:"root",folderId:"private",scope:"PRIVATE_ISOLATED",approved:true,maxBytes:4},job={sourceId:"source",sourceVersion:"1",representation:"RAW"},m={id:"source",name:"large.txt",version:"1",mime:"text/plain",size:"11",parents:["parent"],trashed:false,canDownload:true},route={status:"ROUTED",authority:"ROUTING_ONLY",path:"小說/作品/large.txt",representation:"RAW"},f={m,b,job,approved:true,raw:[0,1,2,3,4,5,6,7,8,9,255],rows:new Map(),objects:new Map(),writes:0,alloc:0,reads:0};
  f.io={lock:fn=>fn(),checkBinding:()=>true,control:()=>({privateApproved:f.approved,revision:1,route}),meta:()=>({...m}),digestText:H,digestBytes:digest,getJournal:k=>f.rows.get(k),putJournal:(k,j)=>f.rows.set(k,JSON.parse(JSON.stringify(j))),allocateId:()=>"chunk"+(++f.alloc),reserve:()=>{},readRange:(m,a,z)=>{f.reads++;return f.raw.slice(a,z)},readSource:()=>{throw Error("unbounded read");},readPrivate:id=>f.objects.get(id)||null,createPrivate:(j,bytes)=>{f.writes++;f.objects.set(j.objectId,{meta:{id:j.objectId,version:"1",name:j.name,mime:j.mime,parents:["private"],ownedByMe:true,shared:false,trashed:false,appProperties:{novelV6Intent:j.key,novelV6Writer:"writer"}},bytes:bytes.slice()})}};
  f.run=()=>createV6PrivateTransfer().step(createV6FormatPolicy(),f.io,b,job);return f;
 }
 let f=fixture(),x=f.run();ok("large source reaches bounded range preservation",x.status==="RAW_RANGE_PROGRESS"&&x.rangeProgress.completed===1&&f.writes===1&&f.reads===1);
 f.run();x=f.run();ok("all exact ranges reconstruct original bytes",x.status==="RAW_RANGE_ARCHIVE_RECORDED_RECHECK_PENDING"&&x.rangeProgress.completed===3&&JSON.stringify([...f.objects.values()].flatMap(o=>o.bytes))===JSON.stringify(f.raw)&&!x.fullFileReadbackVerified&&!x.destinationLocationVerified);
 x=f.run();ok("restart no duplicate ranges",x.rangeProgress.completed===3&&f.alloc===3&&f.writes===3);
 f=fixture();let c=f.io.createPrivate;f.io.createPrivate=(...a)=>{c(...a);throw Error("lost");};ok("lost response leaves reserved chunk",fail(f.run)&&f.writes===1);f.io.createPrivate=c;x=f.run();ok("recover reserved bytes without another write",x.rangeProgress.completed===1&&f.writes===1&&f.alloc===1);
 f=fixture();f.io.readRange=(...a)=>{f.m.version="2";return f.raw.slice(0,4)};ok("source version race blocks write",f.run().status==="RAW_RANGE_SOURCE_CHANGED"&&f.writes===0);
 f=fixture();f.io.readRange=()=>{f.approved=false;return [0,1,2,3]};ok("revoked control blocks write",f.run().status==="RAW_RANGE_SOURCE_CHANGED"&&f.writes===0);
 f=fixture();f.io.readRange=()=>[1,2];ok("partial range never recorded",f.run().status==="RAW_RANGE_SOURCE_CHANGED"&&f.rows.size===0);
 f=fixture();f.run();f.run();f.run();f.objects.get("chunk3").bytes[0]=99;ok("last destination changed rejected",fail(f.run));
 f=fixture();f.m.size="99999999";ok("unbounded range count remains explicit review",f.run().status==="RAW_RANGE_SIZE_REVIEW"&&f.reads===0);
 function mf(){
  const f=fixture();f.b.maxBytes=4096;f.m.size="4101";f.raw=Array.from({length:4101},(_,i)=>i&255);
  f.io.getJournalMany=ks=>ks.map(k=>f.rows.get(k)||null);f.io.encodeText=s=>Array.from(unescape(encodeURIComponent(s)),c=>c.charCodeAt(0));f.io.privateOwnerOnly=()=>true;return f;
 }
 f=mf();f.run();f.run();x=f.run();
 const readManifest=()=>JSON.parse(decodeURIComponent(escape(String.fromCharCode(...f.objects.get(x.rangeManifest.objectId).bytes))));
 ok("durable manifest includes all exact range identities and source metadata",x.status==="RAW_RANGE_MANIFEST_VERIFIED_RECHECK_PENDING"&&f.writes===3&&readManifest().parts.length===2&&readManifest().sourceBytes===4101&&readManifest().parts[1].end===4101&&!x.fullFileReadbackVerified);
 const id=x.rangeManifest.objectId;x=f.run();ok("manifest recovery does not recreate any object",x.rangeManifest.objectId===id&&f.writes===3);
 f=mf();f.run();f.run();c=f.io.createPrivate;f.io.createPrivate=(...a)=>{c(...a);throw Error("lost manifest response")};ok("lost manifest response remains recoverable",fail(f.run)&&f.writes===3);f.io.createPrivate=c;ok("lost manifest response recovers exact identity",f.run().status==="RAW_RANGE_MANIFEST_VERIFIED_RECHECK_PENDING"&&f.writes===3);
 f=mf();f.run();f.run();const many=f.io.getJournalMany;f.io.getJournalMany=ks=>{const x=many(ks);x[0]={...x[0],prefixSha256:"f".repeat(64)};return x};ok("invalid earlier receipt chain prevents manifest",fail(f.run)&&f.writes===2);
 f=mf();f.run();f.io.privateOwnerOnly=()=>false;ok("non-owner-only range cannot be certified",fail(f.run)&&f.writes===2);
 function rf(){const f=mf();let tick=100;const state=new Map();f.io.now=()=>tick;f.advance=n=>{tick+=n};f.io.getRangeRecheck=k=>state.get(k)||null;f.io.putRangeRecheck=(k,v)=>state.set(k,JSON.parse(JSON.stringify(v)));f.run();f.run();f.run();return f;}
 f=rf();x=f.run();ok("fresh recheck compares first actual source and destination range",x.status==="RAW_RANGE_RECHECK_PROGRESS"&&x.rangeRecheck.completed===1&&f.reads===3&&f.writes===3);
 x=f.run();ok("complete range pass is historical not whole destination placement",x.status==="RAW_RANGE_RECHECK_PASS_RECORDED"&&x.rangeRecheck.allRangesCompared&&!x.fullFileReadbackVerified&&!x.destinationLocationVerified&&f.reads===4);
 ok("settled pass does not re-read ranges on every tick",f.run().status==="RAW_RANGE_RECHECK_PASS_RECORDED"&&f.reads===4);
 f.advance(24*60*60*1000);ok("new day restarts comparison from first range",f.run().status==="RAW_RANGE_RECHECK_PROGRESS"&&f.reads===5);
 f=rf();f.objects.get("chunk1").bytes[0]=77;ok("earlier changed destination caught by fresh pass",f.run().status==="RAW_RANGE_RECHECK_BYTES_REVIEW");
 f=rf();f.raw[0]=77;ok("source changed without version increment cannot pass bytes",f.run().status==="RAW_RANGE_RECHECK_BYTES_REVIEW");
 f=rf();f.io.privateOwnerOnly=k=>k!=="chunk1";ok("earlier range permission change blocks fresh pass",f.run().status==="RAW_RANGE_RECHECK_OBJECT_REVIEW");
 return tests;
}
