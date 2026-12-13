/* V6 private immutable reading editions, shared writer lock. */
function buildV6ReadingJournal(S,storage,b,held){
 const scope="v6_reading",id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
 if(!b||![b.writerId,b.rootId,b.folderId,b.journalFolderId].every(id)||new Set([b.rootId,b.folderId,b.journalFolderId]).size!==3)throw Error("V6_READING_BINDING");
 const seal=storage.digest(S.canonical({writerId:b.writerId,rootId:b.rootId,folderId:b.folderId,journalFolderId:b.journalFolderId})),store=S.build({...storage,lock:fn=>fn()},scope);
 function header(){if(!held())throw Error("V6_READING_LOCK");let h=store.loadHeader(),p=storage.head(scope+"_binding");if(!h&&!p&&b.allowInitialize===true){store.transaction(null,()=>({schema:1,scope,revision:0,binding:seal,rows:{},receipts:{}}));storage.setHead(scope+"_binding",{digest:seal});h=store.loadHeader();p=storage.head(scope+"_binding");}if(!h||h.state.binding!==seal||!p||p.digest!==seal)throw Error("V6_READING_SEAL");return h;}
 function get(k){if(!hex(k))throw Error("V6_READING_KEY");const h=header(),r=store.loadKeys([k]);if(!r||r.state.revision!==h.state.revision)throw Error("V6_READING_RACE");return r.state.rows[k]||null;}
 function put(k,v){if(!v||v.key!==k||!hex(k)||!id(v.objectId)||!hex(v.sha256)||!["WRITE_INTENT","VERIFIED"].includes(v.phase)||v.authority!=="DERIVED_ONLY"||!["EDITION","INDEX","PAGE"].includes(v.kind)||v.name!=="V6_READING_"+k+".html"||v.mime!=="text/html"||!Number.isSafeInteger(v.bytes)||v.bytes<1||v.bytes>8*1024*1024||v.phase==="VERIFIED"&&!/^\d+$/.test(v.destinationVersion||"")||S.canonical(v).length>131072)throw Error("V6_READING_ROW");
 const h=header(),old=get(k),base=r=>{const x={...r};delete x.phase;delete x.destinationVersion;return S.canonical(x);};
 if(!old&&v.phase!=="WRITE_INTENT"||old&&base(old)!==base(v)||old&&old.phase==="VERIFIED"&&S.canonical(old)!==S.canonical(v))throw Error("V6_READING_IMMUTABLE");
 if(old&&S.canonical(old)===S.canonical(v))return;store.transactionKeys(h.state.revision,[k],s=>{s.rows[k]=v;s.revision++;return s;});if(S.canonical(get(k))!==S.canonical(v))throw Error("V6_READING_READBACK");}
 function getMany(keys){if(!Array.isArray(keys)||keys.length<1||keys.length>512||keys.some(k=>!hex(k))||new Set(keys).size!==keys.length)throw Error("V6_READING_PAGE_KEYS");const h=header(),r=store.loadKeys(keys);if(!r||r.state.revision!==h.state.revision)throw Error("V6_READING_RACE");return keys.map(k=>r.state.rows[k]||null);}
 function snapshot(){const h=header(),r=store.load();if(!r||r.state.revision!==h.state.revision)throw Error("V6_READING_SNAPSHOT_RACE");return {revision:r.state.revision,rows:Object.values(r.state.rows)};}
 function putEntry(k,v){
  const version=x=>typeof x==="string"&&/^[0-9]{1,40}$/.test(x),scopeFields=["projectId","lineId","editionId"];
  if(!hex(k)||!v||v.key!==k||v.kind!=="ENTRY"||v.authority!=="DERIVED_ONLY"||v.phase!=="VERIFIED"||!id(v.objectId)||v.mime!=="application/vnd.google-apps.document"||v.name!==v6ReadingEntryName(v,k)||!scopeFields.every(x=>id(v[x]))||!hex(v.sha256)||!version(v.destinationVersion)||v.indexKey!==null&&!hex(v.indexKey)||v.pending!==null&&(!v.pending||!hex(v.pending.sha256)||!hex(v.pending.indexKey)||v.pending.sha256===v.sha256)||S.canonical(v).length>8192)throw Error("V6_READING_ENTRY_ROW");
  const h=header(),old=get(k),same=(a,b)=>S.canonical(a)===S.canonical(b);
  if(old&&same(old,v))return;
  const identity=x=>[x.key,x.kind,x.authority,x.phase,x.objectId,x.name,x.mime,...scopeFields.map(k=>x[k])];
  if(!old){if(v.pending!==null||v.indexKey!==null)throw Error("V6_READING_ENTRY_INIT");}
  else if(!same(identity(old),identity(v)))throw Error("V6_READING_ENTRY_IMMUTABLE_IDENTITY");
  else if(old.pending===null){if(!v.pending||old.sha256!==v.sha256||old.destinationVersion!==v.destinationVersion||old.indexKey!==v.indexKey)throw Error("V6_READING_ENTRY_INTENT");}
  else if(v.pending!==null||!((v.sha256===old.pending.sha256&&v.indexKey===old.pending.indexKey&&v.destinationVersion!==old.destinationVersion)||(v.sha256===old.sha256&&v.indexKey===old.indexKey&&v.destinationVersion===old.destinationVersion)))throw Error("V6_READING_ENTRY_COMMIT");
  store.transactionKeys(h.state.revision,[k],s=>{s.rows[k]=v;s.revision++;return s;});
  if(!same(get(k),v))throw Error("V6_READING_ENTRY_READBACK");
 }
 return {get,getMany,put,putEntry,snapshot,canonical:S.canonical};
}

function createV6ReadingStore(reader){
 const hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),out=(status,extra={})=>({status,authority:"DERIVED_ONLY",overall:"PARTIAL",...extra});
 function save(env,b,key,template,bytes,current){
  const io=env.targetIO,journal=env.journal,same=(a,b)=>journal.canonical(a)===journal.canonical(b);
  if(!hex(key)||!hex(template.sha256)||!bytes||bytes.length<1||bytes.length>b.maxBytes)return out("READING_SIZE_OR_DIGEST_REVIEW");
  function read(j){const r=io.readPrivate(j.objectId,b),m=r&&r.meta;if(!r)return null;if(env.targetOwnerOnly&&env.targetOwnerOnly(j.objectId)!==true)return false;if(!m||m.id!==j.objectId||m.name!==j.name||m.mime!==j.mime||m.ownedByMe!==true||m.shared!==false||m.trashed!==false||m.driveId||!same(m.parents,[b.folderId])||!m.appProperties||m.appProperties.novelV6Writer!==b.writerId||m.appProperties.novelV6Intent!==key||!r.bytes||r.bytes.length!==j.bytes||io.digestBytes(r.bytes)!==j.sha256||!/^\d+$/.test(m.version||"")||j.phase==="VERIFIED"&&j.destinationVersion!==m.version)return false;return {...j,phase:"VERIFIED",destinationVersion:m.version};}
  const old=journal.get(key);
  if(old){if(Object.keys(template).some(k=>!same(old[k],template[k]))||!id(old.objectId))return out("READING_INTENT_CHANGED_REVIEW");let r=read(old);
   // Recover a durable create intent that lost the response BEFORE creation.
   // Only a pending intent may retry its preallocated ID; a verified missing
   // file or a conflicting object is never recreated or overwritten.
   if(r===null&&old.phase==="WRITE_INTENT"){
    if(!current())return out("READING_SOURCE_CHANGED");
    env.reserve();if(!current())return out("READING_SOURCE_CHANGED");
    io.createPrivate(old,bytes,b);r=read(old);
   }
   if(!r)return out(r===null?"READING_MISSING_NO_OVERWRITE":"READING_HUMAN_EDIT_OR_LOCATION_REVIEW",{objectId:old.objectId});if(!current())return out("READING_SOURCE_CHANGED");journal.put(key,r);return out("READING_"+template.kind+"_BYTES_VERIFIED",{receipt:r,renderVerified:false});}
  const j={...template,objectId:io.allocateId(b),phase:"WRITE_INTENT"};if(!id(j.objectId)||[b.rootId,b.folderId,template.sourceStageId,template.sourceId].includes(j.objectId))throw Error("V6_READING_ID");
  if(!current())return out("READING_SOURCE_CHANGED");journal.put(key,j);if(!current())return out("READING_SOURCE_CHANGED");env.reserve();if(!current())return out("READING_SOURCE_CHANGED");io.createPrivate(j,bytes,b);const r=read(j);if(!r)return out("READING_READBACK_REVIEW");journal.put(key,r);return out(current()?"READING_"+template.kind+"_BYTES_VERIFIED":"READING_HISTORICAL_ONLY",{receipt:r,renderVerified:false});
 }
 function edition(env,b,stage,codec){
  if(!b||b.scope!=="PRIVATE_ISOLATED"||b.approved!==true||b.folderId===env.stageBinding.folderId||b.rootId!==env.stageBinding.rootId||b.writerId!==env.stageBinding.writerId||!Number.isSafeInteger(b.maxBytes)||b.maxBytes<1||b.maxBytes>8*1024*1024)return out("READING_BINDING_REVIEW");
  return env.stageIO.lock(()=>{
   const p=env.profile(stage.sourceId),same=(a,b)=>env.journal.canonical(a)===env.journal.canonical(b);
   if(!p||p.readingApproved!==true||!Number.isSafeInteger(p.revision)||p.revision<1||![p.projectId,p.lineId,p.editionId].every(id)||p.path!==stage.proposedPath||!["chapter","conversation","research","setting","character","planning","mixed"].includes(p.kind)||p.kind==="chapter"&&(!Number.isSafeInteger(p.chapter)||p.chapter<1)||!Array.isArray(p.roles||[])||!env.targetIO.checkBinding(b))return out("READING_PROFILE_OR_TARGET_REVIEW");
   const candidate=reader.fromStage({...env.stageIO,lock:fn=>fn()},env.stageBinding,stage,p,codec);
   if(candidate.status==="READING_PAGED_CANDIDATE")return pagedEdition(env,b,stage,p,codec,candidate);
   if(candidate.status!=="READING_CANDIDATE_FROM_VERIFIED_STAGE")return out(candidate.status);
   const io=env.targetIO,bytes=codec.encode(candidate.rendered.html),sha256=io.digestBytes(bytes),key=io.digestText(env.journal.canonical(["V6_READING",b.writerId,b.folderId,stage.sourceId,stage.sourceVersion,stage.objectId,stage.sha256,p.projectId,p.lineId,p.editionId,p.path,p.kind,p.chapter||null,p.roles||[],reader.REV]));
   const template={key,authority:"DERIVED_ONLY",kind:"EDITION",projectId:p.projectId,lineId:p.lineId,editionId:p.editionId,path:p.path,chapter:p.chapter||null,category:p.kind,sourceId:stage.sourceId,sourceVersion:stage.sourceVersion,sourceStageId:stage.objectId,sourceSha256:stage.sha256,sourceStageVersion:stage.destinationVersion,representation:stage.representation,renderRevision:reader.REV,staticAudit:candidate.rendered.staticAudit||null,outline:candidate.rendered.outline.map(x=>({number:x.number,id:x.id})),name:"V6_READING_"+key+".html",mime:"text/html",sha256,bytes:bytes.length};
   function current(){const m=env.stageIO.meta(stage.sourceId),g=env.stageIO.control(stage.sourceId,env.stageBinding),raw=env.stageIO.meta(stage.objectId);return raw&&raw.id===stage.objectId&&raw.version===stage.destinationVersion&&same(p,env.profile(stage.sourceId))&&g&&g.privateApproved===true&&m&&m.id===stage.sourceId&&m.version===stage.sourceVersion&&m.trashed===false&&io.checkBinding(b)&&env.stageIO.checkBinding(env.stageBinding);}
   return save(env,b,key,template,bytes,current);
  });
 }
 function pagedEdition(env,b,stage,p,codec,candidate){
  const io=env.targetIO,j=env.journal,same=(a,b)=>j.canonical(a)===j.canonical(b);
  const raw=candidate.text,d=candidate.descriptor;
  if(!d||candidate.sourceSha256!==stage.sha256||io.digestBytes(codec.encode(raw))!==stage.sha256)return out("READING_PAGED_SOURCE_REVIEW");
  const plan=v6ReadingPagePlan10(raw),generation=io.digestText(j.canonical(["V6_READING_PAGED_10",b.writerId,b.folderId,stage.sourceId,stage.sourceVersion,stage.objectId,stage.destinationVersion,stage.sha256,p,reader.REV]));
  const keys=plan.map(x=>io.digestText(j.canonical([generation,x.index,x.start,x.end]))),rows=j.getMany(keys),common={authority:"DERIVED_ONLY",projectId:p.projectId,lineId:p.lineId,editionId:p.editionId,path:p.path,chapter:p.chapter||null,category:p.kind,sourceId:stage.sourceId,sourceVersion:stage.sourceVersion,sourceStageId:stage.objectId,sourceSha256:stage.sha256,sourceStageVersion:stage.destinationVersion,representation:stage.representation,renderRevision:reader.REV,pagedGeneration:generation,pageCount:plan.length};
  const current=()=>{const m=env.stageIO.meta(stage.sourceId),g=env.stageIO.control(stage.sourceId,env.stageBinding),o=env.stageIO.meta(stage.objectId);return o?.id===stage.objectId&&o.version===stage.destinationVersion&&same(p,env.profile(stage.sourceId))&&g?.privateApproved===true&&m?.id===stage.sourceId&&m.version===stage.sourceVersion&&m.trashed===false&&io.checkBinding(b)&&env.stageIO.checkBinding(env.stageBinding);};
  if(!hex(generation)||!current())return out("READING_SOURCE_CHANGED");
  let pending=-1;const verified=[];
  for(let i=0;i<plan.length;i++){
   const x=plan[i],row=rows[i];if(!row){if(pending<0)pending=i;continue;}
   if(!Object.keys(common).every(k=>same(common[k],row[k]))||row.key!==keys[i]||row.kind!=="PAGE"||row.pageIndex!==i||row.sourceStart!==x.start||row.sourceEnd!==x.end||!hex(row.sha256)||!id(row.objectId)||!Array.isArray(row.outline)||row.outline.length>2000||row.staticAudit?.exactSourceText!==true||row.staticAudit?.sourceUnits!==x.end-x.start)return out("READING_PAGE_RECEIPT_REVIEW");
   if(row.phase!=="VERIFIED"){if(pending<0)pending=i;continue;}
   if(pending>=0||verified.some(q=>q.objectId===row.objectId))return out("READING_PAGE_ORDER_REVIEW");verified.push(row);
  }
  if(pending>=0){
   const limit=env.pageBatchSize===undefined?1:env.pageBatchSize;if(!Number.isSafeInteger(limit)||limit<1||limit>4)throw Error("V6_READING_PAGE_BATCH");
   const done=pending;
   try{for(;pending<Math.min(plan.length,done+limit);pending++){
   const x=plan[pending],key=keys[pending],rendered=reader.render(raw.slice(x.start,x.end),{...d,sourceName:d.sourceName+"｜第 "+(pending+1)+" / "+plan.length+" 頁"}),bytes=codec.encode(rendered.html);
   if(!rendered.staticAudit?.exactSourceText||rendered.staticAudit.sourceUnits!==x.end-x.start)return out("READING_PAGE_STATIC_REVIEW");
   const template={...common,key,kind:"PAGE",pageIndex:pending,sourceStart:x.start,sourceEnd:x.end,staticAudit:rendered.staticAudit,outline:rendered.outline.map(q=>({number:q.number,id:q.id,label:q.label})),name:"V6_READING_"+key+".html",mime:"text/html",bytes:bytes.length,sha256:io.digestBytes(bytes)};
   if(j.canonical(template).length>120000)return out("READING_PAGE_RECEIPT_SIZE_REVIEW");
   const result=save(env,b,key,template,bytes,current);
   if(result.status!=="READING_PAGE_BYTES_VERIFIED")return result;
   }}catch(e){if(e?.v5Deferred&&pending>done)return out("READING_PAGED_PROGRESS",{completed:pending,total:plan.length,retryAt:Number(e.retryAt)||0,renderVerified:false});throw e;}
   return out("READING_PAGED_PROGRESS",{completed:pending,total:plan.length,renderVerified:false});
  }
  // The entry is committed only after all pages have durable readback receipts.
  // They are historical receipts, not a claim of simultaneous fresh cloud reads.
  const esc=x=>String(x).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;"),link=(x,anchor="")=>"https://drive.google.com/open?id="+x.objectId+anchor;
  const list=verified.map((x,i)=>'<li><a href="'+link(x)+'">第 '+(i+1)+' 頁</a>｜原文位置 '+x.sourceStart+'–'+x.sourceEnd+(x.outline.length?'<ul>'+x.outline.map(q=>'<li>'+esc(q.label)+'</li>').join("")+'</ul>':"")+'</li>').join("");
  const html='<!doctype html><html lang="zh-Hant"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src &#39;none&#39;; style-src &#39;unsafe-inline&#39;"><title>'+esc(d.sourceName)+'</title><style>body{max-width:49rem;margin:2rem auto;padding:1rem;font:17px/1.8 sans-serif;overflow-wrap:anywhere}</style></head><body><h1>'+esc(d.sourceName)+'</h1><p>私人衍生分頁閱讀版。各頁曾獨立讀回核驗；目前頁面完整性仍須重核。原文不刪減、不改寫。</p><p><a href="https://drive.google.com/open?id='+stage.objectId+'">原件</a>｜來源版本 '+esc(stage.sourceVersion)+'｜SHA256 '+stage.sha256+'</p><ol>'+list+'</ol></body></html>';
  const bytes=codec.encode(html),key=io.digestText(j.canonical([generation,"ENTRY",verified.map(x=>[x.key,x.objectId,x.destinationVersion,x.sha256])])),template={...common,key,kind:"EDITION",paged:true,allPagesInitiallyReadback:true,allPagesFreshReadback:false,sourceUnits:raw.length,outline:[],name:"V6_READING_"+key+".html",mime:"text/html",bytes:bytes.length,sha256:io.digestBytes(bytes)};
  return save(env,b,key,template,bytes,current);
 }
 function index(env,b,scope,codec){
  if(!b||b.scope!=="PRIVATE_ISOLATED"||b.approved!==true||!Number.isSafeInteger(b.maxBytes)||b.maxBytes<1||b.maxBytes>8*1024*1024||!env.indexApproved)return out("READING_INDEX_POLICY_REQUIRED");
  return env.stageIO.lock(()=>{
   if(!env.indexApproved(scope)||!env.targetIO.checkBinding(b))return out("READING_INDEX_POLICY_REQUIRED");
   const j=env.journal,planAt=()=>v6ReadingIndexPlan(env.indexRows?env.indexRows(j.snapshot().rows,scope):j.snapshot().rows,scope.projectId,scope.lineId,scope.editionId),plan=planAt();
   if(plan.entries.length>(env.indexRows?10000:500))return out("READING_INDEX_REQUIRES_PAGING",{entries:plan.entries.length});
   const signature=env.targetIO.digestText(j.canonical(plan)),key=env.targetIO.digestText(j.canonical(["V6_READING_INDEX",b.writerId,b.folderId,signature])),bytes=codec.encode(v6RenderReadingIndex(plan)),sha256=env.targetIO.digestBytes(bytes);
   const template={key,kind:"INDEX",authority:"DERIVED_ONLY",projectId:scope.projectId,lineId:scope.lineId,editionId:scope.editionId,signature,entryCount:plan.entries.length,highestKnownChapter:plan.highestKnownChapter,name:"V6_READING_"+key+".html",mime:"text/html",sha256,bytes:bytes.length};
   return save(env,b,key,template,bytes,()=>env.indexApproved(scope)&&env.targetIO.checkBinding(b)&&env.targetIO.digestText(j.canonical(planAt()))===signature);
  });
 }
 function nativeEdition(env,b,grant,codec){
  if(!b||b.scope!=="PRIVATE_ISOLATED"||b.approved!==true||!Number.isSafeInteger(b.maxBytes)||b.maxBytes<1||b.maxBytes>8*1024*1024||!env.evidenceBinding||b.rootId!==env.evidenceBinding.rootId||b.writerId!==env.evidenceBinding.writerId||new Set([b.rootId,b.folderId,b.journalFolderId,env.evidenceBinding.folderId,env.evidenceBinding.journalFolderId]).size!==5||!env.targetOwnerOnly)return out("NATIVE_READING_TARGET_BINDING_REVIEW");
  if(!v6NativeReadingGrantValid(grant)||!env.authorize(grant)||!env.targetIO.checkBinding(b))return out("NATIVE_READING_GRANT_REVIEW");
  const v=env.evidence(grant);
  if(!v||v.status!=="NATIVE_READING_EVIDENCE_RECHECKED")return out(v?.status||"NATIVE_READING_EVIDENCE_REQUIRED");
  const s=v.source,p=grant,io=env.targetIO,j=env.journal;
  if(v.kind!==p.sourceKind||s.sourceId!==p.sourceId||s.sourceVersion!==p.sourceVersion||!id(s.objectId)||!hex(s.sha256)||!hex(s.key)||!/^\d+$/.test(s.version)||!Array.isArray(v.refs)||v.refs.length>8||!v.fresh())return out("NATIVE_READING_LINEAGE_REVIEW");
  const R=createV6NativeReading(),r=R.render(v.doc,s,v.images,{kind:p.category,roles:p.roles}),bytes=codec.encode(r.html),sha256=io.digestBytes(bytes);
  const key=io.digestText(j.canonical(["V6_NATIVE_READING",b.writerId,b.folderId,p,s.key,s.objectId,s.version,s.sha256,v.refs,R.REV,sha256]));
  const template={key,authority:"DERIVED_ONLY",kind:"EDITION",projectId:p.projectId,lineId:p.lineId,editionId:p.editionId,path:p.path,chapter:p.chapter,category:p.category,sourceId:p.sourceId,sourceVersion:p.sourceVersion,sourceStageId:s.objectId,sourceSha256:s.sha256,sourceStageVersion:s.version,representation:"NATIVE_STRUCTURE_READING",sourceEvidenceKind:v.kind,sourceEvidenceKey:s.key,sourceCurrentVerified:false,evidenceRefs:v.refs,renderRevision:R.REV,staticAudit:r.staticAudit,nativeLayoutVerified:false,attachmentsVerified:false,outline:r.outline,name:"V6_READING_"+key+".html",mime:"text/html",sha256,bytes:bytes.length};
  if(j.canonical(template).length>120000)return out("NATIVE_READING_RECEIPT_SIZE_REVIEW");
  const current=()=>env.authorize(grant)&&v.fresh()&&io.checkBinding(b);
  return save(env,b,key,template,bytes,current);
 }
 return {edition,index,nativeEdition};
}

function testV6ReadingStore(make,build,S){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},fail=f=>{try{f();return false}catch(e){return true}},digest=x=>{let h=2166136261;for(const c of JSON.stringify(x))h=Math.imul(h^c.charCodeAt(0),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);};
 function fixture(){
  const b={writerId:"writer",rootId:"root",folderId:"reading",journalFolderId:"journal",scope:"PRIVATE_ISOLATED",approved:true,maxBytes:10000,allowInitialize:true},stage={sourceId:"source",sourceVersion:"1",objectId:"raw",destinationVersion:"1",sha256:"a".repeat(64),representation:"RAW",proposedPath:"小說/作品/01_章節/001.txt"},p={readingApproved:true,revision:1,projectId:"project",lineId:"line",editionId:"parallel",path:stage.proposedPath,kind:"chapter",chapter:1,roles:[]};
  let held=false,seq=0;const heads=new Map(),objects=new Map(),files=new Map(),f={b,stage,p,writes:0,version:"1",allowed:true,files};
  const storage={digest,head:k=>heads.get(k)||null,setHead:(k,v)=>heads.set(k,v),put:(scope,v)=>{const k="j"+(++seq);objects.set(k,v);return k;},get:k=>objects.get(k)};
  const journal=build(S,storage,b,()=>held),reader={REV:"v3",fromStage:()=>({status:"READING_CANDIDATE_FROM_VERIFIED_STAGE",rendered:{html:"<html>測試</html>",outline:[{number:1,id:"chapter-1"}]}})};
  const stageIO={lock:fn=>{if(held)throw Error("nested");held=true;try{return fn()}finally{held=false}},meta:k=>k==="raw"?{id:"raw",version:"1",trashed:false}:{id:"source",version:f.version,trashed:false},control:()=>({privateApproved:f.allowed}),checkBinding:()=>true};
  const targetIO={checkBinding:()=>true,digestText:digest,digestBytes:digest,allocateId:()=>"file"+(++seq),readPrivate:k=>files.get(k)||null,createPrivate:(j,bytes)=>{f.writes++;files.set(j.objectId,{meta:{id:j.objectId,name:j.name,mime:j.mime,ownedByMe:true,shared:false,trashed:false,parents:["reading"],appProperties:{novelV6Writer:"writer",novelV6Intent:j.key},version:"1"},bytes});}};
  f.env={stageIO,stageBinding:{...b,folderId:"rawfolder"},targetIO,journal,profile:()=>f.p,reserve:()=>{}};f.step=()=>make(reader).edition(f.env,b,f.stage,{encode:s=>Array.from(s).map(c=>c.charCodeAt(0))});return f;
 }
 let f=fixture(),r=f.step();ok("durable edition readback",r.status==="READING_EDITION_BYTES_VERIFIED"&&r.receipt.phase==="VERIFIED"&&f.writes===1);
 ok("rerun reuses exact edition after canonical reload",f.step().receipt?.objectId===r.receipt.objectId&&f.writes===1);
 f.files.get(r.receipt.objectId).meta.version="2";ok("human edit never overwritten",f.step().status==="READING_HUMAN_EDIT_OR_LOCATION_REVIEW"&&f.writes===1);
 f=fixture();r=f.step();f.files.delete(r.receipt.objectId);ok("deleted edition not recreated silently",f.step().status==="READING_MISSING_NO_OVERWRITE"&&f.writes===1);
 f=fixture();const write=f.env.targetIO.createPrivate;f.env.targetIO.createPrivate=(...a)=>{write(...a);throw Error("lost response")};ok("lost write recovered from reserved ID",fail(()=>f.step())&&f.step().status==="READING_EDITION_BYTES_VERIFIED"&&f.writes===1);
 f=fixture();const create=f.env.targetIO.createPrivate;let reserved=null;f.env.targetIO.createPrivate=(j,a)=>{reserved=j.objectId;throw Error("interrupted before upload");};ok("pending intent recorded before upload",fail(()=>f.step())&&f.writes===0&&!!reserved);
 f.env.targetIO.createPrivate=create;ok("pending absent object resumes same reserved ID",f.step().receipt?.objectId===reserved&&f.writes===1);
 f=fixture();const writeAgain=f.env.targetIO.createPrivate;f.env.targetIO.createPrivate=()=>{throw Error("before upload");};ok("interruption retained for authority recheck",fail(()=>f.step()));
 f.env.targetIO.createPrivate=writeAgain;f.version="2";ok("pending absent object with changed source never created",f.step().status==="READING_SOURCE_CHANGED"&&f.writes===0);
 f=fixture();r=f.step();f.env.targetOwnerOnly=()=>false;ok("derived object with changed ACL not accepted",f.step().status==="READING_HUMAN_EDIT_OR_LOCATION_REVIEW"&&f.writes===1);
 f=fixture();f.p={...f.p,readingApproved:false};ok("unapproved profile no writes",f.step().status==="READING_PROFILE_OR_TARGET_REVIEW"&&f.writes===0);
 f=fixture();f.version="2";ok("changed source held",f.step().status==="READING_SOURCE_CHANGED"&&f.writes===0);
 f=fixture();f.step();f.env.indexApproved=()=>true;const engine=make({REV:"v3"}),codec={encode:s=>Array.from(s).map(c=>c.charCodeAt(0))},scope={projectId:"project",lineId:"line",editionId:"parallel"};const ix=engine.index(f.env,f.b,scope,codec);ok("index saved from fixed edition receipts",ix.status==="READING_INDEX_BYTES_VERIFIED"&&ix.receipt.entryCount===1&&f.writes===2);ok("index rerun stable despite its own journal row",engine.index(f.env,f.b,scope,codec).receipt?.objectId===ix.receipt.objectId&&f.writes===2);
 return out;
}

function v6ReadingIndexPlan(rows,projectId,lineId,editionId){
 const id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
 if(![projectId,lineId,editionId].every(id)||!Array.isArray(rows)||rows.length>50000)throw Error("V6_INDEX_SCOPE");
 const entries=rows.filter(r=>r.kind==="EDITION"&&r.projectId===projectId&&r.lineId===lineId&&r.editionId===editionId),keys=new Set(),objects=new Set();
 for(const r of entries){if(!hex(r.key)||keys.has(r.key)||!id(r.objectId)||objects.has(r.objectId)||!id(r.sourceId)||!id(r.sourceStageId)||!hex(r.sourceSha256)||!hex(r.sha256)||!["WRITE_INTENT","VERIFIED"].includes(r.phase)||r.authority!=="DERIVED_ONLY"||!/^[0-9]{1,40}$/.test(r.sourceVersion)||r.sourceObservedVersion!==undefined&&!/^[0-9]{1,40}$/.test(r.sourceObservedVersion)||!r.path.startsWith("小說/")||r.chapter!==null&&(!Number.isSafeInteger(r.chapter)||r.chapter<1))throw Error("V6_INDEX_ENTRY");keys.add(r.key);objects.add(r.objectId);}
 const cmp=(a,b)=>a===b?0:a<b?-1:1,versionCmp=(a,b)=>{a=a.replace(/^0+(?=\d)/,"");b=b.replace(/^0+(?=\d)/,"");return a.length-b.length||cmp(a,b);};
 const observed=new Map();for(const r of entries)if(r.sourceObservedVersion!==undefined){const k=JSON.stringify([r.sourceId,r.representation||null]),prior=observed.get(k);if(prior!==undefined&&versionCmp(prior,r.sourceObservedVersion)!==0||versionCmp(r.sourceVersion,r.sourceObservedVersion)>0)throw Error("V6_INDEX_OBSERVED_VERSION");observed.set(k,r.sourceObservedVersion);}
 const max=new Map();for(const r of entries){const v=max.get(r.sourceId);if(!v||versionCmp(v,r.sourceVersion)<0)max.set(r.sourceId,r.sourceVersion);}
 const distinct=new Map();for(const r of entries){if(r.chapter===null||versionCmp(r.sourceVersion,max.get(r.sourceId))!==0)continue;const s=distinct.get(r.chapter)||new Set();s.add(r.sourceId);distinct.set(r.chapter,s);}
 const generations=new Map();for(const r of entries){const k=JSON.stringify([r.sourceId,r.sourceVersion]);generations.set(k,(generations.get(k)||0)+1);}
 const sorted=entries.sort((a,b)=>(a.chapter??Number.MAX_SAFE_INTEGER)-(b.chapter??Number.MAX_SAFE_INTEGER)||cmp(a.path,b.path)||cmp(a.sourceId,b.sourceId)||versionCmp(b.sourceVersion,a.sourceVersion)||cmp(a.key,b.key)).map(r=>({key:r.key,path:r.path,chapter:r.chapter,category:r.category,sourceId:r.sourceId,sourceVersion:r.sourceVersion,sourceStageId:r.sourceStageId,sourceSha256:r.sourceSha256,objectId:r.objectId,phase:r.phase,sha256:r.sha256,destinationVersion:r.destinationVersion||null,latestKnown:versionCmp(r.sourceVersion,max.get(r.sourceId))===0,sourceObservedVersion:observed.get(JSON.stringify([r.sourceId,r.representation||null]))||null,sourceVersionState:r.sourceObservedVersion===undefined?"UNKNOWN":versionCmp(r.sourceVersion,r.sourceObservedVersion)===0?"OBSERVED_VERSION_MATCH":"OLDER_THAN_OBSERVED",representation:r.representation||null,sourceCurrentVerified:r.sourceCurrentVerified===true,paged:r.paged===true,alternateDerivations:generations.get(JSON.stringify([r.sourceId,r.sourceVersion]))>1,chapterConflict:r.chapter!==null&&distinct.get(r.chapter)?.size>1}));
 const chapters=sorted.filter(r=>r.latestKnown&&r.phase==="VERIFIED"&&r.chapter!==null).map(r=>r.chapter),currentChapters=sorted.filter(r=>r.sourceVersionState==="OBSERVED_VERSION_MATCH"&&r.phase==="VERIFIED"&&!r.chapterConflict&&r.chapter!==null).map(r=>r.chapter);
 return {projectId,lineId,editionId,entries:sorted,highestKnownChapter:chapters.length?Math.max(...chapters):null,highestObservedVersionChapter:currentChapters.length?Math.max(...currentChapters):null,authority:"DERIVED_ONLY",coverage:"READING_JOURNAL_ONLY_NOT_FULL_LIBRARY"};
}

function v6RenderReadingIndex(plan){
 const e=x=>String(x).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;"),link=(id,label)=>'<a href="https://drive.google.com/open?id='+e(id)+'">'+label+'</a>';
 return '<!doctype html><html lang="zh-Hant"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src &#39;none&#39;; style-src &#39;unsafe-inline&#39;; base-uri &#39;none&#39;"><title>作品閱讀索引</title><style>body{max-width:52rem;margin:2rem auto;padding:0 1rem;font:16px/1.8 sans-serif;overflow-wrap:anywhere}li{margin:1rem 0}small{opacity:.8}</style></head><body><h1>'+e(plan.projectId)+' / '+e(plan.lineId)+' / '+e(plan.editionId)+'</h1><p>私人衍生索引。最高已保存章號：'+e(plan.highestKnownChapter??"無")+'。來源盤點版本相符且無同章衝突的最高已保存章號：'+e(plan.highestObservedVersionChapter??"無")+'。此索引只涵蓋閱讀日誌，不代表完整作品或即時來源版本，不具Canon權限。人工修改與當前可讀性需重核。</p><ol>'+plan.entries.map(r=>'<li>'+e(r.path)+'<br><small>版本 '+e(r.sourceVersion)+'｜'+(r.latestKnown?"日誌最新":"歷史")+(r.sourceVersionState==="OLDER_THAN_OBSERVED"?"｜來源已改版，等待新閱讀版":r.sourceVersionState==="OBSERVED_VERSION_MATCH"?"｜與最近來源盤點版本相符（非即時讀回）":"｜當前來源版本未核")+(r.chapterConflict?"｜同章多來源，待核":"")+(r.alternateDerivations?"｜同來源版本多份衍生閱讀":"")+(r.representation==="NATIVE_STRUCTURE_READING"?"｜原生結構歷史投影":"")+'｜'+e(r.phase)+'</small><br>'+link(r.sourceStageId,"保存原件")+(r.phase==="VERIFIED"?" · "+link(r.objectId,r.sourceVersionState==="OLDER_THAN_OBSERVED"?"歷史閱讀版":r.paged?"曾核驗分頁入口":"曾核驗閱讀版"):" · 閱讀版尚未驗證")+'</li>').join("")+'</ol></body></html>';
}

function testV6ReadingIndex(){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},r={kind:"EDITION",projectId:"p",lineId:"l",editionId:"e",authority:"DERIVED_ONLY",key:"a".repeat(64),objectId:"one",sourceId:"src",sourceStageId:"raw",sourceSha256:"b".repeat(64),sha256:"c".repeat(64),phase:"VERIFIED",destinationVersion:"1",sourceVersion:"9",path:"小說/作品/第2章.txt",chapter:2,category:"chapter"};
 const rows=[r,{...r,key:"d".repeat(64),objectId:"two",sourceVersion:"10"},{...r,key:"e".repeat(64),objectId:"three",sourceId:"other",chapter:2,sourceVersion:"1"},{...r,key:"f".repeat(64),objectId:"four",chapter:10,sourceId:"new",phase:"WRITE_INTENT",path:"小說/作品/第10章.txt"},{...r,key:"1".repeat(64),objectId:"five",editionId:"other",chapter:99}];
 const p=v6ReadingIndexPlan(rows,"p","l","e"),html=v6RenderReadingIndex(p);
 ok("separate branch and edition",p.entries.length===4&&p.highestKnownChapter===2);
 ok("numeric revision, not lexical",p.entries.find(x=>x.objectId==="two").latestKnown&&!p.entries.find(x=>x.objectId==="one").latestKnown);
 ok("same chapter different sources retained",p.entries.filter(x=>x.chapterConflict).length===3);
 ok("pending edition no reading link",!html.includes("id=four")&&html.includes("尚未驗證"));
 ok("stable numerical chapter order",p.entries[3].chapter===10);
 const stale=v6ReadingIndexPlan([{...r,sourceObservedVersion:"10"}],"p","l","e");ok("latest journal edition cannot pretend to be current after source edit",stale.entries[0].latestKnown&&stale.entries[0].sourceVersionState==="OLDER_THAN_OBSERVED"&&stale.highestObservedVersionChapter===null&&v6RenderReadingIndex(stale).includes("來源已改版，等待新閱讀版"));
 const current=v6ReadingIndexPlan([{...r,sourceObservedVersion:"9"}],"p","l","e");ok("observed version match not fresh cloud claim",current.highestObservedVersionChapter===2&&v6RenderReadingIndex(current).includes("非即時讀回"));
 let rejected=false;try{v6ReadingIndexPlan([{...r,sourceObservedVersion:"8"}],"p","l","e");}catch(_){rejected=true;}ok("impossible future edition rejected",rejected);
 return out;
}

function novelV6ReadingStore_(stageBinding,b,stageControl,profileControl,indexControl,budget,job,existingStageIO=null){
 if(!b||!stageBinding||b.writerId!==ScriptApp.getScriptId()||b.writerId!==stageBinding.writerId||b.rootId!==stageBinding.rootId||new Set([b.rootId,b.folderId,b.journalFolderId,stageBinding.folderId,stageBinding.journalFolderId]).size!==5)throw Error("V6_READING_FACTORY_BINDING");
 const sourceJournal=buildV6TransferJournal(NovelV5Store,novelV5PrivateIO_(stageBinding.journalFolderId,b.writerId),stageBinding);
 const sourceIO=existingStageIO||novelV6GasPrivateIO_(stageControl,sourceJournal,budget),targetIO=novelV6GasPrivateIO_({read:()=>null},{lock:()=>{throw Error("V6_READING_TARGET_LOCK");}},budget);
 let held=false;
 const stageIO={...sourceIO,lock:fn=>sourceIO.lock(()=>{
  // The stage writer holds the actual ScriptLock. Explicitly verify the other
  // private checkpoint folder, whose storage lock is not reacquired.
  const m=novelV5Call_("drive",()=>Drive.Files.get(b.journalFolderId,{fields:"id,mimeType,ownedByMe,shared,trashed,driveId",supportsAllDrives:true}));
  const p=novelV5Call_("drive",()=>Drive.Permissions.list(b.journalFolderId,{fields:"nextPageToken,permissions(type,role)",supportsAllDrives:true}));
  if(!m||m.id!==b.journalFolderId||m.mimeType!=="application/vnd.google-apps.folder"||m.ownedByMe!==true||m.shared!==false||m.trashed!==false||m.driveId||p.nextPageToken||!Array.isArray(p.permissions)||p.permissions.length!==1||p.permissions[0].type!=="user"||p.permissions[0].role!=="owner")throw Error("V6_READING_JOURNAL_PRIVATE");
  held=true;try{return fn();}finally{held=false;}
 })};
 const journal=buildV6ReadingJournal(NovelV5Store,novelV5PrivateIO_(b.journalFolderId,b.writerId),b,()=>held),codec={encode:s=>Utilities.newBlob(s,"text/plain").getBytes(),decode:bytes=>Utilities.newBlob(bytes).getDataAsString("UTF-8")};
 const ownerOnly=id=>{const p=novelV5Call_("drive",()=>Drive.Permissions.list(id,{fields:"nextPageToken,permissions(type,role)",supportsAllDrives:true}));return !!(p&&!p.nextPageToken&&p.permissions?.length===1&&p.permissions[0].type==="user"&&p.permissions[0].role==="owner");};
 const env={pageBatchSize:3,stageIO:{...stageIO,readPrivate:(id,b)=>ownerOnly(id)?sourceIO.readPrivate(id,b):null},stageBinding,targetIO,targetOwnerOnly:ownerOnly,journal,profile:sourceId=>{
  const g=sourceIO.control(sourceId,stageBinding),p=profileControl.read(sourceId,g),r=g&&g.route;
  if(!p||!g||g.privateApproved!==true||!r||r.status!=="ROUTED"||r.path!==p.path||r.projectId!==p.projectId||r.lineId!==p.lineId||r.chapter!==p.chapter&&p.kind==="chapter")return null;
  return p;
 },indexApproved:scope=>indexControl.read(scope)===true,reserve:()=>budget.reserve({fetch:24,drive:1},5000)};
 const engine=createV6ReadingStore(createV6Reading());
 if(job.kind==="EDITION")return engine.edition(env,b,job.stage,codec);
 if(job.kind==="INDEX")return engine.index(env,b,job.scope,codec);
 throw Error("V6_READING_JOB");
}

function testV6PrivatePagedReading10(S){
 const t=[],ok=(n,v)=>{if(!v)throw Error(n);t.push(n)},fails=f=>{try{f();return false}catch(_){return true}};
 const hash=bytes=>{let h=2166136261;for(const x of bytes)h=Math.imul(h^(x&255),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);},encode=s=>Array.from(unescape(encodeURIComponent(s)),c=>c.charCodeAt(0)),decode=a=>{let s="";for(let i=0;i<a.length;i+=8192)s+=String.fromCharCode.apply(null,a.slice(i,i+8192));return decodeURIComponent(escape(s));},digest=s=>hash(encode(typeof s==="string"?s:S.canonical(s))),codec={encode,decode};
 function fixture(){
  const raw="第一章\r\n"+"字😀".repeat(60000)+"\r\n第二章\n末尾",bytes=encode(raw),H=hash(bytes),k=digest("stage"),b={writerId:"writer",rootId:"root",folderId:"reading",journalFolderId:"journal",scope:"PRIVATE_ISOLATED",approved:true,maxBytes:8*1024*1024,allowInitialize:true},sb={...b,folderId:"rawfolder",journalFolderId:"stagejournal",maxBytes:20*1024*1024};
  const stage={status:"PRIVATE_VERIFIED",authority:"PRIVATE_STAGE_ONLY",privateParent:sb.folderId,key:k,sourceId:"source",sourceVersion:"1",objectId:"raw",destinationVersion:"1",sha256:H,bytes:bytes.length,representation:"RAW",mime:"text/plain",proposedPath:"小說/P/原稿.txt"},row={...stage,path:stage.proposedPath,name:"source.txt"},profile={readingApproved:true,revision:1,projectId:"p",lineId:"l",editionId:"e",path:stage.proposedPath,kind:"chapter",chapter:1,roles:[]};
  const f={raw,bytes,stage,b,sb,profile,held:false,version:"1",allowed:true,writes:0,seq:0,objects:new Map(),heads:new Map(),files:new Map()};
  const storage={digest,head:k=>f.heads.get(k)||null,setHead:(k,v)=>f.heads.set(k,v),put:(s,v)=>{const k="j"+(++f.seq);f.objects.set(k,v);return k;},get:k=>f.objects.get(k)};
  const journal=()=>buildV6ReadingJournal(S,storage,b,()=>f.held);
  const stageMeta={id:"raw",name:row.name,mime:stage.mime,version:"1",trashed:false,ownedByMe:true,shared:false,parents:[sb.folderId],appProperties:{novelV6Writer:b.writerId,novelV6Intent:k}};
  const stageIO={lock:fn=>{if(f.held)throw Error("nested");f.held=true;try{return fn();}finally{f.held=false;}},checkBinding:()=>true,control:()=>({privateApproved:f.allowed,revision:1}),meta:id=>id==="raw"?stageMeta:{id:"source",name:"原稿",version:f.version,trashed:false},getJournal:()=>row,readPrivate:()=>({meta:stageMeta,bytes}),digestBytes:hash};
  const io={checkBinding:()=>true,digestText:digest,digestBytes:hash,allocateId:()=>"file"+(++f.seq),readPrivate:id=>f.files.get(id)||null,createPrivate:(j,x)=>{f.writes++;f.files.set(j.objectId,{meta:{id:j.objectId,name:j.name,mime:j.mime,version:"1",ownedByMe:true,shared:false,trashed:false,parents:[b.folderId],appProperties:{novelV6Writer:b.writerId,novelV6Intent:j.key}},bytes:x.slice()});}};
  f.io=io;f.snapshot=()=>stageIO.lock(()=>journal().snapshot().rows);
  f.run=()=>createV6ReadingStore(createV6Reading()).edition({pageBatchSize:f.pageBatchSize,stageIO,stageBinding:sb,targetIO:io,journal:journal(),profile:()=>f.profile,targetOwnerOnly:()=>true,reserve:()=>{}},b,stage,codec);
  return f;
 }
 let f=fixture(),r=f.run();ok("actual verified large source enters durable private paging",r.status==="READING_PAGED_PROGRESS"&&r.completed===1&&f.writes===1&&f.snapshot().every(x=>x.kind==="PAGE"));
 const total=r.total;ok("partial pages not exposed as complete edition",v6ReadingIndexPlan(f.snapshot(),"p","l","e").entries.length===0);
 for(let i=1;i<total;i++){r=f.run();if(r.status!=="READING_PAGED_PROGRESS")throw Error(r.status);}
 r=f.run();ok("edition entry written only after every page receipt",r.status==="READING_EDITION_BYTES_VERIFIED"&&r.receipt.paged&&r.receipt.allPagesInitiallyReadback&&!r.receipt.allPagesFreshReadback&&f.writes===total+1);
 const rows=f.snapshot().filter(x=>x.kind==="PAGE").sort((a,b)=>a.pageIndex-b.pageIndex);
 ok("persisted pages reproduce every original unit",rows.every(x=>v6ReadingExactHTML(decode(f.files.get(x.objectId).bytes),f.raw.slice(x.sourceStart,x.sourceEnd)).exactSourceText)&&rows.map(x=>f.raw.slice(x.sourceStart,x.sourceEnd)).join("")===f.raw);
 ok("index links a single paged entry not individual pages",v6ReadingIndexPlan(f.snapshot(),"p","l","e").entries.length===1&&v6RenderReadingIndex(v6ReadingIndexPlan(f.snapshot(),"p","l","e")).includes("曾核驗分頁入口"));
 ok("rerun reuses existing entry after canonical reload",f.run().receipt.objectId===r.receipt.objectId&&f.writes===total+1);
 f=fixture();const write=f.io.createPrivate;f.io.createPrivate=(...a)=>{write(...a);throw Error("lost response")};ok("lost page create response retained",fails(f.run)&&f.writes===1);f.io.createPrivate=write;ok("restart recovers reserved page without duplication",f.run().status==="READING_PAGED_PROGRESS"&&f.writes===1);
 f=fixture();f.run();f.version="2";ok("source edit stops old generation before new page",f.run().status==="READING_CURRENT_SOURCE_OR_RECEIPT_REVIEW"&&f.writes===1);
 f=fixture();f.run();f.allowed=false;ok("revoked source stops old generation",f.run().status==="READING_CURRENT_SOURCE_OR_RECEIPT_REVIEW"&&f.writes===1);
 f=fixture();f.pageBatchSize=3;r=f.run();ok("bounded batch commits up to three independent pages",r.status==="READING_PAGED_PROGRESS"&&r.total>=3&&r.completed===Math.min(3,r.total)&&f.writes===r.completed&&f.snapshot().every(x=>x.kind==="PAGE"));
 f=fixture();f.pageBatchSize=3;const w=f.io.createPrivate;f.io.createPrivate=(...a)=>{if(f.writes===1){const e=Error("cooldown");e.v5Deferred=true;e.retryAt=5000;throw e;}w(...a);};r=f.run();ok("budget stop retains settled page and retry deadline",r.status==="READING_PAGED_PROGRESS"&&r.completed===1&&r.retryAt===5000&&f.writes===1);f.io.createPrivate=w;r=f.run();ok("batch restart reuses pending intent",r.completed===r.total&&f.writes===r.total);
 return t;
}
