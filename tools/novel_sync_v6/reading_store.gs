/* V6 private immutable reading editions, shared writer lock. */
function buildV6ReadingJournal(S,storage,b,held){
 const scope="v6_reading",id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
 if(!b||![b.writerId,b.rootId,b.folderId,b.journalFolderId].every(id)||new Set([b.rootId,b.folderId,b.journalFolderId]).size!==3)throw Error("V6_READING_BINDING");
 const seal=storage.digest(S.canonical({writerId:b.writerId,rootId:b.rootId,folderId:b.folderId,journalFolderId:b.journalFolderId})),store=S.build({...storage,lock:fn=>fn()},scope);
 function header(){if(!held())throw Error("V6_READING_LOCK");let h=store.loadHeader(),p=storage.head(scope+"_binding");if(!h&&!p&&b.allowInitialize===true){store.transaction(null,()=>({schema:1,scope,revision:0,binding:seal,rows:{},receipts:{}}));storage.setHead(scope+"_binding",{digest:seal});h=store.loadHeader();p=storage.head(scope+"_binding");}if(!h||h.state.binding!==seal||!p||p.digest!==seal)throw Error("V6_READING_SEAL");return h;}
 function get(k){if(!hex(k))throw Error("V6_READING_KEY");const h=header(),r=store.loadKeys([k]);if(!r||r.state.revision!==h.state.revision)throw Error("V6_READING_RACE");return r.state.rows[k]||null;}
 function put(k,v){if(!v||v.key!==k||!hex(k)||!id(v.objectId)||!hex(v.sha256)||!["WRITE_INTENT","VERIFIED"].includes(v.phase)||v.authority!=="DERIVED_ONLY"||!["EDITION","INDEX"].includes(v.kind)||v.name!=="V6_READING_"+k+".html"||v.mime!=="text/html"||!Number.isSafeInteger(v.bytes)||v.bytes<1||v.bytes>8*1024*1024||v.phase==="VERIFIED"&&!/^\d+$/.test(v.destinationVersion||"")||S.canonical(v).length>131072)throw Error("V6_READING_ROW");
 const h=header(),old=get(k),base=r=>{const x={...r};delete x.phase;delete x.destinationVersion;return S.canonical(x);};
 if(!old&&v.phase!=="WRITE_INTENT"||old&&base(old)!==base(v)||old&&old.phase==="VERIFIED"&&S.canonical(old)!==S.canonical(v))throw Error("V6_READING_IMMUTABLE");
 if(old&&S.canonical(old)===S.canonical(v))return;store.transactionKeys(h.state.revision,[k],s=>{s.rows[k]=v;s.revision++;return s;});if(S.canonical(get(k))!==S.canonical(v))throw Error("V6_READING_READBACK");}
 function snapshot(){const h=header(),r=store.load();if(!r||r.state.revision!==h.state.revision)throw Error("V6_READING_SNAPSHOT_RACE");return {revision:r.state.revision,rows:Object.values(r.state.rows)};}
 return {get,put,snapshot,canonical:S.canonical};
}

function createV6ReadingStore(reader){
 const hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),out=(status,extra={})=>({status,authority:"DERIVED_ONLY",overall:"PARTIAL",...extra});
 function save(env,b,key,template,bytes,current){
  const io=env.targetIO,journal=env.journal,same=(a,b)=>journal.canonical(a)===journal.canonical(b);
  if(!hex(key)||!hex(template.sha256)||!bytes||bytes.length<1||bytes.length>b.maxBytes)return out("READING_SIZE_OR_DIGEST_REVIEW");
  function read(j){const r=io.readPrivate(j.objectId,b),m=r&&r.meta;if(!r)return null;if(!m||m.id!==j.objectId||m.name!==j.name||m.mime!==j.mime||m.ownedByMe!==true||m.shared!==false||m.trashed!==false||m.driveId||!same(m.parents,[b.folderId])||!m.appProperties||m.appProperties.novelV6Writer!==b.writerId||m.appProperties.novelV6Intent!==key||!r.bytes||r.bytes.length!==j.bytes||io.digestBytes(r.bytes)!==j.sha256||!/^\d+$/.test(m.version||"")||j.phase==="VERIFIED"&&j.destinationVersion!==m.version)return false;return {...j,phase:"VERIFIED",destinationVersion:m.version};}
  const old=journal.get(key);
  if(old){if(Object.keys(template).some(k=>!same(old[k],template[k]))||!id(old.objectId))return out("READING_INTENT_CHANGED_REVIEW");const r=read(old);if(!r)return out(r===null?"READING_MISSING_NO_OVERWRITE":"READING_HUMAN_EDIT_OR_LOCATION_REVIEW",{objectId:old.objectId});if(!current())return out("READING_SOURCE_CHANGED");journal.put(key,r);return out("READING_"+template.kind+"_BYTES_VERIFIED",{receipt:r,renderVerified:false});}
  const j={...template,objectId:io.allocateId(b),phase:"WRITE_INTENT"};if(!id(j.objectId)||[b.rootId,b.folderId,template.sourceStageId,template.sourceId].includes(j.objectId))throw Error("V6_READING_ID");
  if(!current())return out("READING_SOURCE_CHANGED");journal.put(key,j);if(!current())return out("READING_SOURCE_CHANGED");env.reserve();io.createPrivate(j,bytes,b);const r=read(j);if(!r)return out("READING_READBACK_REVIEW");journal.put(key,r);return out(current()?"READING_"+template.kind+"_BYTES_VERIFIED":"READING_HISTORICAL_ONLY",{receipt:r,renderVerified:false});
 }
 function edition(env,b,stage,codec){
  if(!b||b.scope!=="PRIVATE_ISOLATED"||b.approved!==true||b.folderId===env.stageBinding.folderId||b.rootId!==env.stageBinding.rootId||b.writerId!==env.stageBinding.writerId||!Number.isSafeInteger(b.maxBytes)||b.maxBytes<1||b.maxBytes>8*1024*1024)return out("READING_BINDING_REVIEW");
  return env.stageIO.lock(()=>{
   const p=env.profile(stage.sourceId),same=(a,b)=>env.journal.canonical(a)===env.journal.canonical(b);
   if(!p||p.readingApproved!==true||!Number.isSafeInteger(p.revision)||p.revision<1||![p.projectId,p.lineId,p.editionId].every(id)||p.path!==stage.proposedPath||!["chapter","conversation","research","setting","character","planning","mixed"].includes(p.kind)||p.kind==="chapter"&&(!Number.isSafeInteger(p.chapter)||p.chapter<1)||!Array.isArray(p.roles||[])||!env.targetIO.checkBinding(b))return out("READING_PROFILE_OR_TARGET_REVIEW");
   const candidate=reader.fromStage({...env.stageIO,lock:fn=>fn()},env.stageBinding,stage,p,codec);if(candidate.status!=="READING_CANDIDATE_FROM_VERIFIED_STAGE")return out(candidate.status);
   const io=env.targetIO,bytes=codec.encode(candidate.rendered.html),sha256=io.digestBytes(bytes),key=io.digestText(env.journal.canonical(["V6_READING",b.writerId,b.folderId,stage.sourceId,stage.sourceVersion,stage.objectId,stage.sha256,p.projectId,p.lineId,p.editionId,p.path,p.kind,p.chapter||null,p.roles||[],reader.REV]));
   const template={key,authority:"DERIVED_ONLY",kind:"EDITION",projectId:p.projectId,lineId:p.lineId,editionId:p.editionId,path:p.path,chapter:p.chapter||null,category:p.kind,sourceId:stage.sourceId,sourceVersion:stage.sourceVersion,sourceStageId:stage.objectId,sourceSha256:stage.sha256,sourceStageVersion:stage.destinationVersion,representation:stage.representation,renderRevision:reader.REV,outline:candidate.rendered.outline.map(x=>({number:x.number,id:x.id})),name:"V6_READING_"+key+".html",mime:"text/html",sha256,bytes:bytes.length};
   function current(){const m=env.stageIO.meta(stage.sourceId),g=env.stageIO.control(stage.sourceId,env.stageBinding);return same(p,env.profile(stage.sourceId))&&g&&g.privateApproved===true&&m&&m.id===stage.sourceId&&m.version===stage.sourceVersion&&m.trashed===false&&io.checkBinding(b)&&env.stageIO.checkBinding(env.stageBinding);}
   return save(env,b,key,template,bytes,current);
  });
 }
 return {edition};
}

function testV6ReadingStore(make,build,S){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},fail=f=>{try{f();return false}catch(e){return true}},digest=x=>{let h=2166136261;for(const c of JSON.stringify(x))h=Math.imul(h^c.charCodeAt(0),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);};
 function fixture(){
  const b={writerId:"writer",rootId:"root",folderId:"reading",journalFolderId:"journal",scope:"PRIVATE_ISOLATED",approved:true,maxBytes:10000,allowInitialize:true},stage={sourceId:"source",sourceVersion:"1",objectId:"raw",destinationVersion:"1",sha256:"a".repeat(64),representation:"RAW",proposedPath:"小說/作品/01_章節/001.txt"},p={readingApproved:true,revision:1,projectId:"project",lineId:"line",editionId:"parallel",path:stage.proposedPath,kind:"chapter",chapter:1,roles:[]};
  let held=false,seq=0;const heads=new Map(),objects=new Map(),files=new Map(),f={b,stage,p,writes:0,version:"1",allowed:true,files};
  const storage={digest,head:k=>heads.get(k)||null,setHead:(k,v)=>heads.set(k,v),put:(scope,v)=>{const k="j"+(++seq);objects.set(k,v);return k;},get:k=>objects.get(k)};
  const journal=build(S,storage,b,()=>held),reader={REV:"v3",fromStage:()=>({status:"READING_CANDIDATE_FROM_VERIFIED_STAGE",rendered:{html:"<html>測試</html>",outline:[{number:1,id:"chapter-1"}]}})};
  const stageIO={lock:fn=>{if(held)throw Error("nested");held=true;try{return fn()}finally{held=false}},meta:()=>({id:"source",version:f.version,trashed:false}),control:()=>({privateApproved:f.allowed}),checkBinding:()=>true};
  const targetIO={checkBinding:()=>true,digestText:digest,digestBytes:digest,allocateId:()=>"file"+(++seq),readPrivate:k=>files.get(k)||null,createPrivate:(j,bytes)=>{f.writes++;files.set(j.objectId,{meta:{id:j.objectId,name:j.name,mime:j.mime,ownedByMe:true,shared:false,trashed:false,parents:["reading"],appProperties:{novelV6Writer:"writer",novelV6Intent:j.key},version:"1"},bytes});}};
  f.env={stageIO,stageBinding:{...b,folderId:"rawfolder"},targetIO,journal,profile:()=>f.p,reserve:()=>{}};f.step=()=>make(reader).edition(f.env,b,f.stage,{encode:s=>Array.from(s).map(c=>c.charCodeAt(0))});return f;
 }
 let f=fixture(),r=f.step();ok("durable edition readback",r.status==="READING_EDITION_BYTES_VERIFIED"&&r.receipt.phase==="VERIFIED"&&f.writes===1);
 ok("rerun reuses exact edition after canonical reload",f.step().receipt?.objectId===r.receipt.objectId&&f.writes===1);
 f.files.get(r.receipt.objectId).meta.version="2";ok("human edit never overwritten",f.step().status==="READING_HUMAN_EDIT_OR_LOCATION_REVIEW"&&f.writes===1);
 f=fixture();r=f.step();f.files.delete(r.receipt.objectId);ok("deleted edition not recreated silently",f.step().status==="READING_MISSING_NO_OVERWRITE"&&f.writes===1);
 f=fixture();const write=f.env.targetIO.createPrivate;f.env.targetIO.createPrivate=(...a)=>{write(...a);throw Error("lost response")};ok("lost write recovered from reserved ID",fail(()=>f.step())&&f.step().status==="READING_EDITION_BYTES_VERIFIED"&&f.writes===1);
 f=fixture();f.p={...f.p,readingApproved:false};ok("unapproved profile no writes",f.step().status==="READING_PROFILE_OR_TARGET_REVIEW"&&f.writes===0);
 f=fixture();f.version="2";ok("changed source held",f.step().status==="READING_SOURCE_CHANGED"&&f.writes===0);
 return out;
}
