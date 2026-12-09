/* V6 NEW: one representation per step, private durable intent and exact readback. No public write or production scheduler. */
function createV6PrivateTransfer(){
 const hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x), id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x), version=x=>typeof x==="string"&&/^[0-9]{1,40}$/.test(x);
 const statuses=["WRITE_INTENT","PRIVATE_VERIFIED"];
 function fail(s){throw Error(s);}
 function binding(b){if(!b||!id(b.writerId)||!id(b.folderId)||!id(b.rootId)||b.folderId===b.rootId||b.scope!=="PRIVATE_ISOLATED"||b.approved!==true||!Number.isSafeInteger(b.maxBytes)||b.maxBytes<1||b.maxBytes>20*1024*1024)fail("V6_PRIVATE_BINDING");return b;}
 function stable(m){if(!m||!id(m.id)||!version(m.version)||m.trashed!==false||m.canDownload!==true||typeof m.name!=="string"||!m.name||typeof m.mime!=="string"||!Array.isArray(m.parents)||m.parents.length!==1||!id(m.parents[0]))fail("V6_SOURCE_METADATA");return [m.id,m.version,m.name,m.mime,m.parents[0],m.modifiedTime||null,m.size===undefined?null:String(m.size)];}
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
   if(r.method==="DOWNLOAD"&&(!/^[0-9]+$/.test(String(before.size))||Number(before.size)>b.maxBytes))return {status:"RAW_SIZE_REVIEW",overall:"PARTIAL"};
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
