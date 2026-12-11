/* V6 native Docs private copy and conservative all-tab structural evidence. Not installed; no publication. */
function v6NativeCanonical(x){return x===null||typeof x!=="object"?JSON.stringify(x):Array.isArray(x)?"["+x.map(v6NativeCanonical).join(",")+"]":"{"+Object.keys(x).sort().map(k=>JSON.stringify(k)+":"+v6NativeCanonical(x[k])).join(",")+"}";}

// Docs tab identifiers are not Drive file identifiers. Real first tab: t.0.
function v6NativeDocsTabId(x){return typeof x==="string"&&x.length>0&&x.length<=180&&/^[A-Za-z0-9_.-]+$/.test(x);}
function inspectV6NativeDocument(doc,digest){
 if(!doc||typeof doc.documentId!=="string"||typeof doc.revisionId!=="string"||!doc.revisionId||!Array.isArray(doc.tabs)||!doc.tabs.length)throw Error("V6_NATIVE_ALL_TABS_REQUIRED");
 let tabs=0,objects=0,linked=0,textUnits=0,nodes=0;const seen=new Set();
 function tab(t,depth){
  if(depth>32||!t||!t.tabProperties||!v6NativeDocsTabId(t.tabProperties.tabId)||seen.has(t.tabProperties.tabId)||!t.documentTab||!t.documentTab.body||!Array.isArray(t.documentTab.body.content))throw Error("V6_NATIVE_TAB_STRUCTURE");
  seen.add(t.tabProperties.tabId);tabs++;
  if(t.childTabs!==undefined&&!Array.isArray(t.childTabs))throw Error("V6_NATIVE_CHILD_TABS");
  for(const x of t.childTabs||[])tab(x,depth+1);
 }
 function walk(x,depth){
  if(++nodes>500000||depth>100)throw Error("V6_NATIVE_STRUCTURE_BUDGET");
  if(x===null||typeof x!=="object")return x;
  if(Array.isArray(x))return x.map(v=>walk(v,depth+1));
  const out=Object.create(null);
  for(const k of Object.keys(x).sort()){
   const v=x[k];
   if((k==="contentUri"||k==="contentUrl")&&typeof v==="string"){out[k]="TEMPORARY_URI_OMITTED";objects++;continue;}
   if(["inlineObjects","positionedObjects"].includes(k)&&v&&typeof v==="object")objects+=Object.keys(v).length;
   if(["link","richLink","person","embeddedObject","inlineObjectElement","equation","drawingProperties","linkedContentReference"].includes(k))linked++;
   if(k==="textRun"&&v&&typeof v.content==="string")textUnits+=v.content.length;
   out[k]=walk(v,depth+1);
  }return out;
 }
 for(const t of doc.tabs)tab(t,0);
 const c={...doc};delete c.documentId;delete c.revisionId;delete c.title;
 const sha256=digest(v6NativeCanonical(walk(c,0)));
 if(!/^[a-f0-9]{64}$/.test(sha256))throw Error("V6_NATIVE_DIGEST");
 return {sha256,tabs,objects,linked,textUnits,attachmentReviewRequired:objects>0||linked>0,normalization:"EXACT_API_STRUCTURE_EXCEPT_DOCUMENT_ID_TITLE_REVISION_TEMPORARY_CONTENT_URI"};
}

function createV6NativePreservation(inspect){
 const DOC="application/vnd.google-apps.document",id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),ver=x=>typeof x==="string"&&/^[0-9]{1,40}$/.test(x),same=(x,y)=>v6NativeCanonical(x)===v6NativeCanonical(y);
 function step(io,b,job){
  if(!b||b.scope!=="PRIVATE_ISOLATED"||b.approved!==true||!id(b.writerId)||!id(b.folderId)||!id(b.rootId)||!job||!id(job.sourceId)||!ver(job.sourceVersion)||job.sourceId===b.folderId)throw Error("V6_NATIVE_BINDING");
  return io.lock(()=>{
   const out=(status,extra={})=>({status,sourceId:job.sourceId,sourceVersion:job.sourceVersion,authority:"PRIVATE_ONLY",overall:"PARTIAL",...extra});
   const key=io.digestText(JSON.stringify(["V6_NATIVE_COPY",b.writerId,b.rootId,b.folderId,job.sourceId,job.sourceVersion]));
   if(!/^[a-f0-9]{64}$/.test(key))throw Error("V6_NATIVE_KEY");
   const name="V6_NATIVE_"+key;
   function source(){
    if(!io.checkBinding(b))throw Error("V6_NATIVE_PRIVATE_BINDING");
    const g=io.control(job.sourceId,b),m=io.meta(job.sourceId);
    if(!g||g.privateApproved!==true||!Number.isSafeInteger(g.revision)||!m||m.id!==job.sourceId||m.version!==job.sourceVersion||m.mime!==DOC||m.trashed!==false||m.ownedByMe!==true||m.shared!==false||m.driveId||!Array.isArray(m.parents)||m.parents.length!==1||m.parents[0]!==g.sourceParentId||m.parents[0]===b.folderId||!io.ownerOnly(m.id)||!io.canCopy(m.id))return null;
    return {version:m.version,parent:m.parents[0],name:m.name,grantRevision:g.revision};
   }
   const initial=source();if(!initial)return out("NATIVE_SOURCE_REVIEW");
   const src=io.document(job.sourceId);if(src.documentId!==job.sourceId)throw Error("V6_NATIVE_DOC_ID");
   const evidence=inspect(src,io.digestText),prior=io.get(key);
   if(!same(initial,source()))return out("NATIVE_SOURCE_CHANGED");
   if(prior&&(prior.key!==key||prior.sourceId!==job.sourceId||prior.sourceVersion!==job.sourceVersion||prior.sha256!==evidence.sha256||prior.name!==name||!["DISPATCHED","COPY_OBSERVED"].includes(prior.phase)))return out("NATIVE_INTENT_REVIEW");
   function candidates(){const q=io.find(key,b);return q&&q.complete===true&&Array.isArray(q.items)&&q.items.length<=1?q.items:null;}
   let list=candidates();
   if(!list)return out("NATIVE_COPY_COLLISION_OR_INCOMPLETE");
   if(!prior&&list.length)return out("NATIVE_UNBOUND_COPY_REVIEW");
   if(prior&&!list.length)return out("NATIVE_DISPATCH_UNCERTAIN_NO_RETRY");
   let record=prior;
   if(!record){
    io.reserve();list=candidates();
    if(!same(initial,source())||!list||list.length)return out("NATIVE_COPY_RECHECK");
    record={key,sourceId:job.sourceId,sourceVersion:job.sourceVersion,sha256:evidence.sha256,name,phase:"DISPATCHED"};
    io.put(key,record);
    if(!same(record,io.get(key))||!same(initial,source()))return out("NATIVE_DISPATCH_UNCERTAIN_NO_RETRY");
    io.copy(job.sourceId,{name,parents:[b.folderId],appProperties:{novelV6Writer:b.writerId,novelV6Native:key}});
    list=candidates();if(!list||list.length!==1)return out("NATIVE_COPY_READBACK_PENDING");
   }
   const k=list[0].id,m=io.meta(k);
   if(!id(k)||k===job.sourceId||!m||m.id!==k||m.name!==name||m.mime!==DOC||!ver(m.version)||m.ownedByMe!==true||m.shared!==false||m.trashed!==false||m.driveId||!same(m.parents,[b.folderId])||!m.appProperties||m.appProperties.novelV6Writer!==b.writerId||m.appProperties.novelV6Native!==key||!io.ownerOnly(k))return out("NATIVE_COPY_LOCATION_REVIEW");
   if(record.phase==="COPY_OBSERVED"&&(record.objectId!==k||record.copyVersion!==m.version))return out("NATIVE_COPY_CHANGED_REVIEW");
   const copied=io.document(k);if(copied.documentId!==k)throw Error("V6_NATIVE_COPY_DOC_ID");
   const copy=inspect(copied,io.digestText);
   if(!same(m,io.meta(k))||!io.ownerOnly(k)||!same(initial,source()))return out("NATIVE_COPY_OR_SOURCE_CHANGED");
   const next={...record,phase:"COPY_OBSERVED",objectId:k,copyVersion:m.version};
   io.put(key,next);if(!same(next,io.get(key)))throw Error("V6_NATIVE_RECEIPT_READBACK");
   const match=copy.sha256===evidence.sha256,proof={verified:match,status:match?"VERIFIED":"STRUCTURE_DIFFERENCE_REVIEW",evidenceSha256:evidence.sha256};
   return out(match?"NATIVE_COPY_STRUCTURE_VERIFIED":"NATIVE_COPY_STRUCTURE_REVIEW",{objectId:k,copyVersion:m.version,nativeOriginal:proof,textStructure:proof,attachments:{verified:false,status:evidence.attachmentReviewRequired?"ATTACHMENT_BYTES_REQUIRED":"NO_OBJECTS_OBSERVED_NOT_FULL_ATTACHMENT_PROOF"},revisionCoverage:{verified:false,status:"REVISION_CONTENT_NOT_CAPTURED"},sourceStructure:evidence,copyStructure:copy});
  });
 }
 return {step};
}

function buildV6NativeJournal(S,storage,b){
 const scope="v6_native_copy",seal=storage.digest(S.canonical({writerId:b.writerId,rootId:b.rootId,folderId:b.folderId,journalFolderId:b.journalFolderId})),store=S.build({...storage,lock:fn=>fn()},scope);let held=false;
 function header(){if(!held)throw Error("V6_NATIVE_LOCK");const h=store.loadHeader(),p=storage.head(scope+"_binding");if(!h||h.state.binding!==seal||!p||p.digest!==seal)throw Error("V6_NATIVE_JOURNAL_BINDING");return h;}
 function lock(fn){if(held)throw Error("V6_NATIVE_NESTED");return storage.lock(()=>{held=true;try{if(!store.loadHeader()&&!storage.head(scope+"_binding")&&b.allowInitialize===true){store.transaction(null,()=>({schema:1,scope,revision:0,binding:seal,rows:{},receipts:{}}));storage.setHead(scope+"_binding",{digest:seal});}header();return fn();}finally{held=false;}});}
 function get(k){const h=header(),r=store.loadKeys([k]);if(!r||r.state.revision!==h.state.revision)throw Error("V6_NATIVE_JOURNAL_RACE");return r.state.rows[k]||null;}
 function put(k,v){
  if(!/^[a-f0-9]{64}$/.test(k)||!v||v.key!==k||!["DISPATCHED","COPY_OBSERVED"].includes(v.phase))throw Error("V6_NATIVE_JOURNAL_ROW");
  const h=header(),old=get(k),base=x=>{const y={...x};delete y.phase;delete y.objectId;delete y.copyVersion;return S.canonical(y);};
  if(!old&&v.phase!=="DISPATCHED"||old&&base(old)!==base(v)||old&&old.phase==="COPY_OBSERVED"&&S.canonical(old)!==S.canonical(v))throw Error("V6_NATIVE_JOURNAL_IMMUTABLE");
  if(old&&S.canonical(old)===S.canonical(v))return;
  store.transactionKeys(h.state.revision,[k],s=>{s.rows[k]=v;s.revision++;return s;});
  if(S.canonical(get(k))!==S.canonical(v))throw Error("V6_NATIVE_JOURNAL_READBACK");
 }
 return {lock,get,put};
}

function novelV6NativePreserve_(b,privateIO,journal,budget,job){
 const root="https://www.googleapis.com/drive/v3/files",id=x=>{if(!/^[A-Za-z0-9_-]{1,180}$/.test(x))throw Error("V6_NATIVE_ID");return encodeURIComponent(x);};
 function get(u){const r=budget.call("fetch",()=>UrlFetchApp.fetch(u,{method:"get",headers:{Authorization:"Bearer "+ScriptApp.getOAuthToken()},muteHttpExceptions:true,followRedirects:false}));budget.http(r.getResponseCode(),r.getAllHeaders());if(r.getResponseCode()!==200)throw Error("V6_NATIVE_HTTP_"+r.getResponseCode());if(r.getContent().length>8*1024*1024)throw Error("V6_NATIVE_RESPONSE_BUDGET");return JSON.parse(r.getContentText());}
 const ownerOnly=k=>{const p=get(root+"/"+id(k)+"/permissions?fields=nextPageToken%2Cpermissions(type%2Crole)&supportsAllDrives=true");return !p.nextPageToken&&Array.isArray(p.permissions)&&p.permissions.length===1&&p.permissions[0].type==="user"&&p.permissions[0].role==="owner";};
 const io={lock:journal.lock,get:journal.get,put:journal.put,checkBinding:privateIO.checkBinding,control:privateIO.control,meta:privateIO.meta,digestText:privateIO.digestText,ownerOnly,
 canCopy:k=>{const m=get(root+"/"+id(k)+"?fields=id%2Ccapabilities(canCopy)&supportsAllDrives=true");return m.id===k&&m.capabilities&&m.capabilities.canCopy===true;},
 document:k=>get("https://docs.googleapis.com/v1/documents/"+id(k)+"?includeTabsContent=true&suggestionsViewMode=SUGGESTIONS_INLINE"),
 find:(key,b)=>{const q="'"+b.folderId+"' in parents and trashed=false and appProperties has { key='novelV6Native' and value='"+key+"' }",r=get(root+"?q="+encodeURIComponent(q)+"&corpora=user&spaces=drive&fields=nextPageToken%2CincompleteSearch%2Cfiles(id)&pageSize=100");return {complete:r.incompleteSearch!==true&&!r.nextPageToken,items:r.files};},
 reserve:()=>budget.reserve({fetch:35,drive:1},5000),
 copy:(k,m)=>budget.call("drive",()=>Drive.Files.copy(m,k,{fields:"id",supportsAllDrives:true}))};
 return createV6NativePreservation(inspectV6NativeDocument).step(io,b,job);
}

function testV6NativePreservation(inspect,make,build,S){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},fail=f=>{try{f();return false}catch(e){return true}};
 const digest=s=>{let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);};
 const tab=(id,text)=>({tabProperties:{tabId:id,title:id},documentTab:{body:{content:[{paragraph:{elements:[{textRun:{content:text}}]}}]}}});
 const doc={documentId:"source",revisionId:"r1",title:"原件",tabs:[{...tab("a","第一分頁\n"),childTabs:[tab("b","第二分頁\n")]}]};
 const inspectDoc=d=>inspect(d,digest);
 ok("nested tabs are included",inspectDoc(doc).tabs===2&&inspectDoc(doc).textUnits===10);
 ok("missing tabs cannot pass",fail(()=>inspectDoc({...doc,tabs:undefined})));
 const changed=JSON.parse(JSON.stringify(doc));changed.tabs[0].childTabs[0].documentTab.body.content[0].paragraph.elements[0].textRun.content="不同\n";
 ok("second tab change detected",inspectDoc(doc).sha256!==inspectDoc(changed).sha256);
 const withImage=JSON.parse(JSON.stringify(doc));withImage.tabs[0].documentTab.inlineObjects={img:{contentUri:"temporary"}};
 ok("image URI never counts as attachment bytes",inspectDoc(withImage).attachmentReviewRequired);
 const b={writerId:"writer",folderId:"private",rootId:"root",journalFolderId:"journal",scope:"PRIVATE_ISOLATED",approved:true,allowInitialize:true},job={sourceId:"source",sourceVersion:"7"},DOC="application/vnd.google-apps.document";
 function fixture(){
  const f={docs:{source:doc},meta:{source:{id:"source",name:"原件",version:"7",mime:DOC,parents:["src"],ownedByMe:true,shared:false,trashed:false}},writes:0,heads:new Map(),data:new Map(),approved:true,seq:0};
  f.storage={digest,lock:fn=>fn(),head:k=>f.heads.get(k)||null,setHead:(k,v)=>f.heads.set(k,v),put:(scope,v)=>{const k="j"+(++f.seq);f.data.set(k,v);return k;},get:k=>f.data.get(k)};
  f.io=init=>{const j=build(S,f.storage,{...b,allowInitialize:init});return {lock:j.lock,get:j.get,put:j.put,checkBinding:()=>true,control:()=>({privateApproved:f.approved,revision:1,sourceParentId:"src"}),meta:k=>f.meta[k],digestText:digest,ownerOnly:()=>true,canCopy:()=>true,document:k=>f.docs[k],find:()=>({complete:true,items:f.meta.copy?[{id:"copy"}]:[]}),reserve:()=>{},copy:(k,m)=>{f.writes++;f.meta.copy={...m,id:"copy",version:"1",mime:DOC,ownedByMe:true,shared:false,trashed:false};f.docs.copy={...doc,documentId:"copy",title:m.name,revisionId:"r2"};}};};return f;
 }
 const engine=make(inspect);let f=fixture(),r=engine.step(f.io(true),b,job);
 ok("native copy all-tab structure verified but attachments and revisions incomplete: "+r.status,r.status==="NATIVE_COPY_STRUCTURE_VERIFIED"&&r.nativeOriginal.verified&&!r.attachments.verified&&!r.revisionCoverage.verified&&r.overall==="PARTIAL");
 ok("reopened journal prevents duplicate native copy",engine.step(f.io(false),b,job).status==="NATIVE_COPY_STRUCTURE_VERIFIED"&&f.writes===1);
 f.meta.copy.version="2";ok("edited native copy not adopted",engine.step(f.io(false),b,job).status==="NATIVE_COPY_CHANGED_REVIEW");
 f=fixture();let io=f.io(true),copy=io.copy;io.copy=(...x)=>{copy(...x);throw Error("lost response");};ok("lost copy response recovered without second write",fail(()=>engine.step(io,b,job))&&engine.step(f.io(false),b,job).status==="NATIVE_COPY_STRUCTURE_VERIFIED"&&f.writes===1);
 f=fixture();io=f.io(true);io.copy=()=>{throw Error("unknown");};ok("ambiguous missing native copy never retried",fail(()=>engine.step(io,b,job))&&engine.step(f.io(false),b,job).status==="NATIVE_DISPATCH_UNCERTAIN_NO_RETRY"&&f.writes===0);
 f=fixture();f.approved=false;ok("unapproved source no write",engine.step(f.io(true),b,job).status==="NATIVE_SOURCE_REVIEW"&&f.writes===0);
 f=fixture();io=f.io(true);copy=io.copy;io.copy=(...x)=>{copy(...x);f.docs.copy={...changed,documentId:"copy",revisionId:"r2"};};ok("different nested tab copy remains review",engine.step(io,b,job).status==="NATIVE_COPY_STRUCTURE_REVIEW");
 return out;
}
