/* V6 adapted placement journal: immutable intents, separate scope from private raw transfer, pinned mirror ancestor binding. */
function buildV6PlacementJournal(S,io,b){
 const id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),hex=x=>typeof x==="string"&&/^[0-9a-f]{64}$/.test(x);
 if(!b||!id(b.writerId)||!id(b.rootId)||!id(b.mirrorId)||!id(b.journalFolderId)||new Set([b.rootId,b.mirrorId,b.journalFolderId]).size!==3||!Array.isArray(b.anchor)||!b.anchor.length||b.anchor[b.anchor.length-1].id!==b.mirrorId)throw Error("V6_PLACEMENT_JOURNAL_CONFIG");
 const scope="v6_placement_intents",sealScope="v6_placement_binding",seal=io.digest(S.canonical({writerId:b.writerId,rootId:b.rootId,mirrorId:b.mirrorId,journalFolderId:b.journalFolderId,anchor:b.anchor}));
 if(!hex(seal))throw Error("V6_PLACEMENT_SEAL");
 const store=S.build({...io,lock:fn=>fn()},scope);let held=false;
 function header(){if(!held)throw Error("V6_PLACEMENT_LOCK");const h=store.loadHeader(),p=io.head(sealScope);if(!h||h.state.binding!==seal||!p||p.digest!==seal)throw Error("V6_PLACEMENT_BINDING_LOST");return h;}
 function lock(fn){if(held)throw Error("V6_PLACEMENT_NESTED_LOCK");return io.lock(()=>{held=true;try{const h=store.loadHeader(),p=io.head(sealScope);if(!h&&!p&&b.allowInitialize===true){store.transaction(null,()=>({schema:1,scope,revision:0,binding:seal,rows:{},receipts:{}}));io.setHead(sealScope,{digest:seal});}header();return fn();}finally{held=false;}});}
 function get(k){if(!hex(k))throw Error("V6_PLACEMENT_KEY");const h=header(),r=store.loadKeys([k]);if(!r||r.state.revision!==h.state.revision)throw Error("V6_PLACEMENT_CAS");return r.state.rows[k]||null;}
 function put(k,j){
  if(!hex(k)||!j||j.key!==k||typeof j.path!=="string"||!j.path.startsWith("小說/")||!j.path.split("/").every(x=>x&&x!=="."&&x!==".."&&!/[\\\u0000-\u001f]/.test(x)))throw Error("V6_PLACEMENT_INTENT");
  const drive=id(j.objectId)&&id(j.parentId)&&typeof j.name==="string"&&j.name===j.path.split("/").pop()&&(j.sha256===undefined||hex(j.sha256));
  const github=id(j.sourceId)&&typeof j.sourceVersion==="string"&&/^[0-9]{1,40}$/.test(j.sourceVersion)&&["RAW","NATIVE_TEXT","NATIVE_DOCX"].includes(j.representation)&&hex(j.sha256)&&j.objectId===undefined;
  if(!drive&&!github)throw Error("V6_PLACEMENT_INTENT_TYPE");
  const h=header(),old=get(k);
  if(old){if(S.canonical(old)!==S.canonical(j))throw Error("V6_PLACEMENT_IMMUTABLE");return;}
  store.transactionKeys(h.state.revision,[k],s=>{s.rows[k]=j;s.revision++;return s;});
  if(S.canonical(get(k))!==S.canonical(j))throw Error("V6_PLACEMENT_INTENT_READBACK");
 }
 return {lock,get,put};
}

function runV6PlacementJournalTests(make,S){
 const out=[],test=(n,f)=>{if(!f())throw Error(n);out.push(n);},fail=f=>{try{f();return false;}catch(e){return true;}};
 const digest=s=>{let n=2166136261;for(let i=0;i<s.length;i++)n=Math.imul(n^s.charCodeAt(i),16777619);return(n>>>0).toString(16).padStart(8,"0").repeat(8);};
 const b={writerId:"writer",rootId:"root",mirrorId:"mirror",journalFolderId:"journal",anchor:[{id:"mirror",name:"小說"}],allowInitialize:true},key="a".repeat(64),j={key,path:"小說/作品/章節",name:"章節",parentId:"parent",objectId:"reserved"};
 function fixture(){let f={objects:new Map(),heads:new Map(),seq:0};f.io={digest,lock:fn=>fn(),head:k=>f.heads.get(k)||null,setHead:(k,v)=>f.heads.set(k,v),put:(scope,v)=>{let id="o"+(++f.seq);f.objects.set(id,v);return id;},get:id=>f.objects.get(id)};f.j=make(S,f.io,b);return f;}
 test("folder intent persisted",()=>{let f=fixture();return f.j.lock(()=>{f.j.put(key,j);return f.j.get(key).objectId==="reserved";});});
 test("blob intent persists",()=>{let f=fixture();return f.j.lock(()=>{f.j.put(key,{...j,sha256:key});return f.j.get(key).sha256===key;});});
 test("Git intent persists",()=>{let f=fixture();return f.j.lock(()=>{f.j.put(key,{key,path:"小說/作品/原稿.txt",sha256:key,sourceId:"source",sourceVersion:"2",representation:"RAW"});return f.j.get(key).sourceId==="source";});});
 test("cannot change reserved ID",()=>{let f=fixture();return f.j.lock(()=>{f.j.put(key,j);return fail(()=>f.j.put(key,{...j,objectId:"new"}));});});
 test("resume same durable intent",()=>{let f=fixture();f.j.lock(()=>f.j.put(key,j));let next=make(S,f.io,{...b,allowInitialize:false});return next.lock(()=>next.get(key).objectId==="reserved");});
 test("missing pointer stops",()=>{let f=fixture();f.j.lock(()=>f.j.put(key,j));f.heads.delete("v6_placement_intents");return fail(()=>f.j.lock(()=>{}));});
 test("changed anchor stops",()=>{let f=fixture();f.j.lock(()=>{});return fail(()=>make(S,f.io,{...b,anchor:[{id:"other",name:"x"},{id:"mirror",name:"小說"}]}).lock(()=>{}));});
 test("no writes without lock",()=>fail(()=>fixture().j.put(key,j)));
 return out;
}
if(typeof module!=='undefined'&&module.exports){module.exports={buildV6PlacementJournal,runV6PlacementJournalTests};if(require.main===module)console.log(JSON.stringify(runV6PlacementJournalTests(buildV6PlacementJournal,require('../novel_sync_v5/checkpoint_store.js'))));}
