/* V6 adapted journal: reuses V5 immutable sharded checkpoint store, dedicated namespace and binding. io must be owner-only and exclusively locked. */
function buildV6TransferJournal(S,io,binding,scope="v6_transfer_journal"){
 if(!["v6_transfer_journal","v6_shared_preservation"].includes(scope))throw Error("V6_JOURNAL_NAMESPACE");
 const sealScope=scope==="v6_transfer_journal"?"v6_transfer_binding":"v6_shared_preservation_binding",hex=s=>typeof s==="string"&&/^[a-f0-9]{64}$/.test(s),id=s=>typeof s==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(s);
 if(!binding||!id(binding.writerId)||!id(binding.folderId)||!id(binding.rootId)||!id(binding.journalFolderId)||new Set([binding.folderId,binding.rootId,binding.journalFolderId]).size!==3)throw Error("V6_JOURNAL_BINDING");
 const seal={writerId:binding.writerId,folderId:binding.folderId,rootId:binding.rootId,journalFolderId:binding.journalFolderId};
 const sealDigest=io.digest(S.canonical(seal));
 if(!hex(sealDigest))throw Error("V6_JOURNAL_DIGEST");
 const store=S.build({...io,lock:fn=>fn()},scope);
 let held=false;
 function guard(){if(!held)throw Error("V6_JOURNAL_LOCK_REQUIRED");}
 function header(){
  guard();
  const h=store.loadHeader();
  if(!h||h.state.binding!==sealDigest||S.canonical(io.head(sealScope))!==S.canonical({digest:sealDigest}))throw Error("V6_JOURNAL_POINTER_OR_BINDING_LOST");
  return h;
 }
 function lock(fn){
  if(held)throw Error("V6_JOURNAL_NESTED_LOCK");
  return io.lock(()=>store.withPinnedManifest(()=>{
   held=true;
   try{
    const h=store.loadHeader(),s=io.head(sealScope);
    if(!h&&!s&&binding.allowInitialize===true){
     store.transaction(null,()=>({schema:1,scope,revision:0,binding:sealDigest,rows:{},receipts:{}}));
     io.setHead(sealScope,{digest:sealDigest});
    }
    header();return fn();
   }finally{held=false;}
  }));
 }
 function get(k){
  guard();if(!hex(k))throw Error("V6_JOURNAL_KEY");
  const h=header(),x=store.loadKeys([k]);
  if(x.state.revision!==h.state.revision)throw Error("V6_JOURNAL_CAS");
  return x.state.rows[k]||null;
 }
 function getMany(keys){
  guard();if(!Array.isArray(keys)||keys.length<1||keys.length>4096||keys.some(k=>!hex(k))||new Set(keys).size!==keys.length)throw Error("V6_JOURNAL_KEYS");
  const h=header(),x=store.loadKeys(keys);if(x.state.revision!==h.state.revision)throw Error("V6_JOURNAL_CAS");
  return keys.map(k=>x.state.rows[k]||null);
 }
 function put(k,row){
  guard();if(!hex(k)||!row||row.key!==k||!["WRITE_INTENT","PRIVATE_VERIFIED"].includes(row.status)||!id(row.objectId)||!hex(row.sha256))throw Error("V6_JOURNAL_ROW");
  const h=header(),x=store.loadKeys([k]);
  if(x.state.revision!==h.state.revision)throw Error("V6_JOURNAL_CAS");
  const old=x.state.rows[k];
  const immutable=r=>{const v={...r};delete v.status;delete v.destinationVersion;return S.canonical(v);};
  if(!old&&row.status!=="WRITE_INTENT")throw Error("V6_JOURNAL_INTENT_REQUIRED");
  if(old&&(immutable(old)!==immutable(row)||old.status==="PRIVATE_VERIFIED"&&(row.status!=="PRIVATE_VERIFIED"||row.destinationVersion!==old.destinationVersion)))throw Error("V6_JOURNAL_IMMUTABLE");
  if(row.status==="PRIVATE_VERIFIED"&&(typeof row.destinationVersion!=="string"||!/^[0-9]{1,40}$/.test(row.destinationVersion)))throw Error("V6_JOURNAL_VERSION");
  if(old&&S.canonical(old)===S.canonical(row))return;
  store.transactionKeys(h.state.revision,[k],s=>{s.rows[k]=row;s.revision++;return s;});
  const checked=get(k);if(S.canonical(checked)!==S.canonical(row))throw Error("V6_JOURNAL_READBACK");
 }
 function getRangeRecheck(k){
  if(!hex(k))throw Error("V6_RANGE_RECHECK_KEY");const h=header(),x=store.loadKeys([k]);if(x.state.revision!==h.state.revision)throw Error("V6_JOURNAL_CAS");return x.state.receipts[k]||null;
 }
 function putRangeRecheck(k,row){
  const h=header(),old=getRangeRecheck(k),m=get(k);
  if(!m||m.representation!=="RAW_RANGE_MANIFEST"||m.status!=="PRIVATE_VERIFIED"||!row||row.manifestKey!==k||row.manifestSha256!==m.sha256||row.manifestVersion!==m.destinationVersion||row.sourceVersion!==m.sourceVersion||row.total!==m.rangeCount||!Number.isSafeInteger(row.completed)||row.completed<1||row.completed>row.total||!hex(row.chainSha256)||row.complete!==(row.completed===row.total)||!Number.isSafeInteger(row.startedAt)||!Number.isSafeInteger(row.checkedAt)||row.startedAt<0||row.checkedAt<row.startedAt||(!old?row.completed!==1:row.startedAt===old.startedAt?(row.completed!==old.completed+1||row.checkedAt<old.checkedAt):row.completed!==1||row.startedAt<=old.checkedAt))throw Error("V6_RANGE_RECHECK_TRANSITION");
  store.transactionKeys(h.state.revision,[k],s=>{s.receipts[k]=row;s.revision++;return s;});if(S.canonical(getRangeRecheck(k))!==S.canonical(row))throw Error("V6_RANGE_RECHECK_READBACK");
 }
 return {lock,get,getMany,put,getRangeRecheck,putRangeRecheck};
}

function runV6JournalTests(make,S){
 const results=[],test=(n,f)=>{if(!f())throw Error(n);results.push(n);},fails=f=>{try{f();return false;}catch(e){return true;}};
 function digest(s){let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return (h>>>0).toString(16).padStart(8,"0").repeat(8);}
 const binding={writerId:"writer",rootId:"root",folderId:"raw",journalFolderId:"control",allowInitialize:true},key="a".repeat(64),row={status:"WRITE_INTENT",key,objectId:"reserved",sha256:"b".repeat(64),path:"小說/作品/原件.txt"};
 function fixture(){
  let f={objects:new Map(),heads:new Map(),seq:0,locked:false};
  f.io={digest,lock:fn=>{if(f.locked)throw Error("nested");f.locked=true;try{return fn();}finally{f.locked=false;}},head:k=>f.heads.get(k)||null,setHead:(k,v)=>f.heads.set(k,v),put:(scope,s)=>{const id="o"+(++f.seq);f.objects.set(id,s);return id;},get:id=>f.objects.get(id)};
  f.j=make(S,f.io,binding);return f;
 }
 test("bootstrap intent readback",()=>{let f=fixture();return f.j.lock(()=>{f.j.put(key,row);return f.j.get(key).objectId==="reserved";});});
 test("resume across invocation",()=>{let f=fixture();f.j.lock(()=>f.j.put(key,row));let j=make(S,f.io,{...binding,allowInitialize:false});return j.lock(()=>j.get(key).status==="WRITE_INTENT");});
 test("verification transition",()=>{let f=fixture();return f.j.lock(()=>{f.j.put(key,row);f.j.put(key,{...row,status:"PRIVATE_VERIFIED",destinationVersion:"1"});return f.j.get(key).status==="PRIVATE_VERIFIED";});});
 test("immutable id",()=>{let f=fixture();return f.j.lock(()=>{f.j.put(key,row);return fails(()=>f.j.put(key,{...row,objectId:"other"}));});});
 test("no verified without intent",()=>{let f=fixture();return f.j.lock(()=>fails(()=>f.j.put(key,{...row,status:"PRIVATE_VERIFIED",destinationVersion:"1"})));});
 test("no regression",()=>{let f=fixture();return f.j.lock(()=>{f.j.put(key,row);f.j.put(key,{...row,status:"PRIVATE_VERIFIED",destinationVersion:"1"});return fails(()=>f.j.put(key,row));});});
 test("lost pointer not initialized",()=>{let f=fixture();f.j.lock(()=>f.j.put(key,row));f.heads.delete("v6_transfer_journal");return fails(()=>f.j.lock(()=>{}));});
 test("lost binding not initialized",()=>{let f=fixture();f.j.lock(()=>{});f.heads.delete("v6_transfer_binding");return fails(()=>f.j.lock(()=>{}));});
 test("different folder not silently reused",()=>{let f=fixture();f.j.lock(()=>{});return fails(()=>make(S,f.io,{...binding,folderId:"other"}).lock(()=>{}));});
 test("no implicit initialization",()=>{let f=fixture();return fails(()=>make(S,f.io,{...binding,allowInitialize:false}).lock(()=>{}));});
 test("lock required",()=>{let f=fixture();return fails(()=>f.j.get(key));});
 return results;
}
if(typeof module!=='undefined'&&module.exports){module.exports={buildV6TransferJournal,runV6JournalTests};if(require.main===module)console.log(JSON.stringify(runV6JournalTests(buildV6TransferJournal,require('../novel_sync_v5/checkpoint_store.js'))));}

/* V6 selective read-only receipt reader for an already-held placement lock. */
function readV6TransferReceiptUnderLock(S,io,b,key,held,verifyPrivateFolders){
 const hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x);
 if(typeof held!=="function"||held()!==true||typeof verifyPrivateFolders!=="function"||!hex(key)||!b||!id(b.writerId)||!id(b.rootId)||!id(b.folderId)||!id(b.journalFolderId)||new Set([b.rootId,b.folderId,b.journalFolderId]).size!==3||verifyPrivateFolders(b)!==true)throw Error("V6_TRANSFER_RECEIPT_BINDING");
 const identity={writerId:b.writerId,folderId:b.folderId,rootId:b.rootId,journalFolderId:b.journalFolderId},seal=io.digest(S.canonical(identity));
 const store=S.build(io,"v6_transfer_journal"),h=store.loadHeader(),p=io.head("v6_transfer_binding");
 if(!hex(seal)||!h||h.state.binding!==seal||!p||p.digest!==seal)throw Error("V6_TRANSFER_RECEIPT_SEAL");
 const selected=store.loadKeys([key]);
 if(!selected||selected.state.revision!==h.state.revision||S.canonical(selected.ptr)!==S.canonical(h.ptr)||held()!==true)throw Error("V6_TRANSFER_RECEIPT_RACE");
 const r=selected.state.rows[key];
 if(!r)return null;
 if(r.key!==key||r.status!=="PRIVATE_VERIFIED"||!id(r.objectId)||!hex(r.sha256)||typeof r.destinationVersion!=="string"||!/^[0-9]{1,40}$/.test(r.destinationVersion))throw Error("V6_TRANSFER_RECEIPT_UNVERIFIED");
 return r;
}

function novelV6ReadTransferReceiptUnderLock_(b,key,held){
 if(typeof held!=="function"||held()!==true||!b||b.writerId!==ScriptApp.getScriptId())throw Error("V6_TRANSFER_RECEIPT_WRITER");
 const verify=x=>{
  function privateFolder(id,parent){
   const m=novelV5Call_("drive",()=>Drive.Files.get(id,{fields:"id,mimeType,parents,ownedByMe,shared,trashed,driveId",supportsAllDrives:true}));
   if(!m||m.id!==id||m.mimeType!=="application/vnd.google-apps.folder"||m.ownedByMe!==true||m.shared!==false||m.trashed!==false||m.driveId||parent&&(!m.parents||m.parents.length!==1||m.parents[0]!==parent))return false;
   const p=novelV5Call_("drive",()=>Drive.Permissions.list(id,{fields:"nextPageToken,permissions(type,role)",supportsAllDrives:true}));
   return !p.nextPageToken&&Array.isArray(p.permissions)&&p.permissions.length===1&&p.permissions[0].type==="user"&&p.permissions[0].role==="owner";
  }
  const root=novelV5Call_("drive",()=>Drive.Files.get("root",{fields:"id"}));
  return !!(root&&root.id===x.rootId&&privateFolder(x.folderId,x.rootId)&&privateFolder(x.journalFolderId));
 };
 return readV6TransferReceiptUnderLock(NovelV5Store,novelV5PrivateIO_(b.journalFolderId,b.writerId),b,key,held,verify);
}

function testV6TransferReceiptReader(read,make,S){
 const tests=[],ok=(n,x)=>{if(!x)throw Error(n);tests.push(n)},fails=f=>{try{f();return false}catch(e){return true}};
 const digest=s=>{let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);};
 const b={writerId:"writer",rootId:"root",folderId:"raw",journalFolderId:"control",allowInitialize:true},key="a".repeat(64),row={status:"WRITE_INTENT",key,objectId:"stage",sourceId:"source",sourceVersion:"1",sha256:"b".repeat(64),path:"小說/作品/章節.txt"};
 let f={objects:new Map(),heads:new Map(),seq:0,held:false,gets:0};
 const io={digest,lock:fn=>{if(f.held)throw Error("nested lock");f.held=true;try{return fn();}finally{f.held=false;}},head:k=>f.heads.get(k)||null,setHead:(k,v)=>f.heads.set(k,v),put:(scope,v)=>{let id="o"+(++f.seq);f.objects.set(id,v);return id;},get:id=>{f.gets++;return f.objects.get(id);}};
 const j=make(S,io,b);j.lock(()=>j.put(key,row));
 const readIt=(k=key,verify=()=>true)=>read(S,io,b,k,()=>f.held,verify);
 ok("unverified intent not usable",io.lock(()=>fails(()=>readIt())));
 j.lock(()=>j.put(key,{...row,status:"PRIVATE_VERIFIED",destinationVersion:"1"}));
 f.gets=0;ok("verified receipt selective read under existing lock",io.lock(()=>readIt().objectId==="stage")&&f.gets<6);
 ok("unknown receipt is absent",io.lock(()=>readIt("c".repeat(64))===null));
 ok("private binding must remain verified",io.lock(()=>fails(()=>readIt(key,()=>false))));
 ok("no unlocked read",fails(()=>readIt()));
 f.heads.delete("v6_transfer_binding");ok("lost seal blocks receipt",io.lock(()=>fails(()=>readIt())));
 return tests;
}
if(typeof module!=='undefined'&&module.exports){module.exports.readV6TransferReceiptUnderLock=readV6TransferReceiptUnderLock;module.exports.testV6TransferReceiptReader=testV6TransferReceiptReader;if(require.main===module)console.log(JSON.stringify(testV6TransferReceiptReader(readV6TransferReceiptUnderLock,buildV6TransferJournal,require('../novel_sync_v5/checkpoint_store.js'))));}
