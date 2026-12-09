/* V6 adapted journal: reuses V5 immutable sharded checkpoint store, dedicated namespace and binding. io must be owner-only and exclusively locked. */
function buildV6TransferJournal(S,io,binding){
 const scope="v6_transfer_journal",sealScope="v6_transfer_binding",hex=s=>typeof s==="string"&&/^[a-f0-9]{64}$/.test(s),id=s=>typeof s==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(s);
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
  return io.lock(()=>{
   held=true;
   try{
    const h=store.loadHeader(),s=io.head(sealScope);
    if(!h&&!s&&binding.allowInitialize===true){
     store.transaction(null,()=>({schema:1,scope,revision:0,binding:sealDigest,rows:{},receipts:{}}));
     io.setHead(sealScope,{digest:sealDigest});
    }
    header();return fn();
   }finally{held=false;}
  });
 }
 function get(k){
  guard();if(!hex(k))throw Error("V6_JOURNAL_KEY");
  const h=header(),x=store.loadKeys([k]);
  if(x.state.revision!==h.state.revision)throw Error("V6_JOURNAL_CAS");
  return x.state.rows[k]||null;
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
 return {lock,get,put};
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
