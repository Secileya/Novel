/* GENERATED V6 isolated build, source 053509639d169c73dc79eef42a4b02a30106d2cc. Part 2 of 3. Do not edit. */
/* novel_sync_v6/native_evidence.gs */
/* V6 bounded native evidence capture. Private only. One artifact per step. No full history claim. */
function v6NativeEvidencePlan(doc,allowMissingRevision=false){
 if(!doc||!Array.isArray(doc.tabs)||!doc.tabs.length||typeof doc.documentId!=="string"||(!allowMissingRevision&&(typeof doc.revisionId!=="string"||!doc.revisionId)))throw Error("V6_EVIDENCE_TABS");
 const images=[],unresolved=[];let nodes=0;
 function walk(v,path,depth){
  if(++nodes>500000||depth>100)throw Error("V6_EVIDENCE_STRUCTURE_LIMIT");
  if(v===null||typeof v!=="object")return v;
  if(Array.isArray(v))return v.map((x,i)=>walk(x,path.concat(String(i)),depth+1));
  const o=Object.create(null);
  for(const k of Object.keys(v).sort()){
   const x=v[k],p=path.concat(k);
   if(k==="contentUri"&&typeof x==="string"){
    if(path[path.length-1]==="imageProperties"&&path.some(y=>y==="inlineObjects"||y==="positionedObjects"))images.push({locator:JSON.stringify(p),uri:x});
    else unresolved.push({locator:JSON.stringify(p),kind:"UNKNOWN_CONTENT_URI"});
    o[k]="TEMPORARY_URI_OMITTED";continue;
   }
   if(k==="contentUrl"&&typeof x==="string"){unresolved.push({locator:JSON.stringify(p),kind:"UNKNOWN_CONTENT_URL"});o[k]="TEMPORARY_URI_OMITTED";continue;}
   if(k==="imageProperties"&&x&&typeof x==="object"&&typeof x.contentUri!=="string")unresolved.push({locator:JSON.stringify(p),kind:"IMAGE_URI_UNAVAILABLE"});
   if(["linkedContentReference","richLink","person","embeddedDrawingProperties","drawingProperties","equation","link"].includes(k))unresolved.push({locator:JSON.stringify(p),kind:k});
   o[k]=walk(x,p,depth+1);
  }return o;
 }
 const sanitized=walk(doc,[],0);return {sanitized,images,unresolved};
}

function v6NativeEvidenceImageUrl(uri){
 // The Docs response supplies a temporary capability URL. Never forward OAuth
 // credentials to that URL, follow redirects, or read sourceUri/user hyperlinks.
 return typeof uri==="string"&&uri.length<=8192&&/^https:\/\/(?:[a-z0-9-]+\.)*googleusercontent\.com\/[^\s\\#]*$/i.test(uri);
}

function v6NativeRevisionUrl(uri,sourceId,revisionId){
 // Conservative supported browser-export shape. Unexpected provider shapes
 // remain pending, not followed with credentials.
 if(typeof uri!=="string"||uri.length>8192||!/^[A-Za-z0-9_-]+$/.test(sourceId)||!/^[A-Za-z0-9_-]+$/.test(revisionId))return false;
 const prefix="https://docs.google.com/document/d/"+sourceId+"/export?";
 if(!uri.startsWith(prefix)||/[\s\\#]/.test(uri))return false;
 const q=uri.slice(prefix.length).split("&"),m=Object.create(null);
 for(const p of q){const i=p.indexOf("=");if(i<1)return false;const k=decodeURIComponent(p.slice(0,i)),v=decodeURIComponent(p.slice(i+1));if(Object.prototype.hasOwnProperty.call(m,k)||!["format","revision","id"].includes(k))return false;m[k]=v;}
 return m.format==="docx"&&m.revision===revisionId&&(!m.id||m.id===sourceId);
}

function createV6NativeEvidence(inspect,plan){
 const id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),ver=x=>typeof x==="string"&&/^[0-9]{1,40}$/.test(x),hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),same=(x,y)=>v6NativeCanonical(x)===v6NativeCanonical(y),DOC="application/vnd.google-apps.document",DOCX="application/vnd.openxmlformats-officedocument.wordprocessingml.document";
 function step(io,b,job){
  if(!b||b.scope!=="PRIVATE_ISOLATED"||b.approved!==true||!id(b.writerId)||!id(b.rootId)||!id(b.folderId)||!Number.isSafeInteger(b.maxBytes)||b.maxBytes<1||b.maxBytes>8*1024*1024||!job||!id(job.sourceId)||!ver(job.sourceVersion)||!["STRUCTURE","IMAGE","REVISION_INDEX","REVISION_DOCX"].includes(job.kind))throw Error("V6_EVIDENCE_BINDING");
  if(job.kind==="IMAGE"&&(typeof job.locator!=="string"||job.locator.length>4096)||job.kind==="REVISION_DOCX"&&!id(job.revisionId))throw Error("V6_EVIDENCE_ITEM");
  return io.lock(()=>{
   const out=(status,extra={})=>({status,overall:"PARTIAL",authority:"PRIVATE_EVIDENCE_ONLY",sourceId:job.sourceId,sourceVersion:job.sourceVersion,kind:job.kind,...extra});
   function source(){
    if(!io.checkBinding(b))throw Error("V6_EVIDENCE_PRIVATE_BINDING");
    const g=io.control(job.sourceId,b),m=io.meta(job.sourceId);
    if(!g||g.privateApproved!==true||!Number.isSafeInteger(g.revision)||!m||m.id!==job.sourceId||m.version!==job.sourceVersion||m.mime!==DOC||m.ownedByMe!==true||m.shared!==false||m.trashed!==false||m.driveId||!same(m.parents,[g.sourceParentId])||!id(g.sourceParentId)||g.sourceParentId===b.folderId||!io.ownerOnly(m.id)||m.canDownload!==true)return null;
    return {parent:g.sourceParentId,version:m.version,revision:g.revision,name:m.name};
   }
   const first=source();if(!first)return out("EVIDENCE_SOURCE_REVIEW");
   const item=job.kind==="IMAGE"?job.locator:job.kind==="REVISION_DOCX"?job.revisionId:"";
   const key=io.digestText(v6NativeCanonical(["V6_NATIVE_EVIDENCE",b.writerId,b.rootId,b.folderId,job.sourceId,job.sourceVersion,job.kind,item]));
   if(!hex(key))throw Error("V6_EVIDENCE_KEY");
   const prior=io.get(key);
   function verified(j){
    const r=io.readPrivate(j.objectId,b);if(!r)return null;
    const m=r.meta;
    if(!m||m.id!==j.objectId||m.name!==j.name||m.mime!==j.mime||!ver(m.version)||m.ownedByMe!==true||m.shared!==false||m.trashed!==false||m.driveId||!same(m.parents,[b.folderId])||!m.appProperties||m.appProperties.novelV6Writer!==b.writerId||m.appProperties.novelV6Intent!==key||!io.ownerOnly(m.id)||r.bytes.length!==j.bytes||io.digestBytes(r.bytes)!==j.sha256||j.phase==="VERIFIED"&&j.copyVersion!==m.version)return null;
    return {...j,phase:"VERIFIED",copyVersion:m.version};
   }
   if(prior){
    if(prior.key!==key||prior.sourceId!==job.sourceId||prior.sourceVersion!==job.sourceVersion||prior.kind!==job.kind||prior.item!==item||!id(prior.objectId)||!hex(prior.sha256))throw Error("V6_EVIDENCE_INTENT");
    const r=verified(prior);
    if(!r)return out("EVIDENCE_PRIOR_MISSING_OR_CHANGED_NO_RETRY");
    if(!same(first,source()))return out("EVIDENCE_SOURCE_CHANGED");
    io.put(key,r);if(!same(io.get(key),r))throw Error("V6_EVIDENCE_RECEIPT");
    return out("EVIDENCE_VERIFIED",{receipt:r});
   }
   let bytes,mime,summary={};
   if(job.kind==="STRUCTURE"||job.kind==="IMAGE"){
    const d=io.document(job.sourceId);if(d.documentId!==job.sourceId)throw Error("V6_EVIDENCE_DOCUMENT_ID");
    const structure=inspect(d,io.digestText),p=plan(d);summary={structureSha256:structure.sha256,docsRevision:d.revisionId,imageLocators:p.images.map(x=>x.locator),unresolved:p.unresolved};
    if(v6NativeCanonical(summary).length>131072)return out("EVIDENCE_MANIFEST_TOO_LARGE");
    if(job.kind==="STRUCTURE"){mime="application/json";bytes=io.encode(v6NativeCanonical(p.sanitized));}
    else {
     const list=p.images.filter(x=>x.locator===item);
     if(list.length!==1||!v6NativeEvidenceImageUrl(list[0].uri))return out("IMAGE_URI_REVIEW");
     const r=io.image(list[0].uri);if(!r||!["image/png","image/jpeg","image/gif","image/webp"].includes(r.mime))return out("IMAGE_FORMAT_REVIEW");
     mime=r.mime;bytes=r.bytes;summary={structureSha256:structure.sha256,docsRevision:d.revisionId,locator:item,representation:"DOCS_RENDERED_IMAGE_NOT_ORIGINAL_UPLOAD"};
    }
   }else if(job.kind==="REVISION_INDEX"){
    let token=null;const seen=new Set(),ids=new Set(),rows=[];
    for(let n=0;;n++){
     if(n>=32)return out("REVISION_PAGES_DEFERRED");
     const r=io.revisions(job.sourceId,token);
     if(!r||!Array.isArray(r.revisions))throw Error("V6_REVISION_LIST");
     for(const x of r.revisions){if(!id(x.id)||ids.has(x.id))throw Error("V6_REVISION_ID");ids.add(x.id);rows.push({id:x.id,modifiedTime:typeof x.modifiedTime==="string"?x.modifiedTime:null,mimeType:typeof x.mimeType==="string"?x.mimeType:null});}
     token=r.nextPageToken||null;if(!token)break;
     if(typeof token!=="string"||seen.has(token))throw Error("V6_REVISION_CURSOR");seen.add(token);
    }
    summary={revisionIds:rows.map(x=>x.id),apiPagesComplete:true,providerHistoryMayBeIncomplete:true};
    if(v6NativeCanonical(summary).length>131072)return out("REVISION_MANIFEST_TOO_LARGE");
    mime="application/json";bytes=io.encode(v6NativeCanonical({sourceId:job.sourceId,sourceVersion:job.sourceVersion,revisions:rows,providerHistoryMayBeIncomplete:true}));
   }else{
    const r=io.revision(job.sourceId,job.revisionId),url=r&&r.exportLinks&&r.exportLinks[DOCX];
    if(!r||r.id!==job.revisionId||!v6NativeRevisionUrl(url,job.sourceId,job.revisionId))return out("REVISION_EXPORT_LINK_REVIEW");
    bytes=io.revisionBytes(url);mime=DOCX;
    if(!bytes||bytes.length<4||[80,75,3,4].some((v,i)=>(bytes[i]&255)!==v))return out("REVISION_EXPORT_FORMAT_REVIEW");
    summary={revisionId:job.revisionId,representation:"REVISION_DOCX_EXPORT_NOT_NATIVE_HISTORY"};
   }
   if(!bytes||!Number.isSafeInteger(bytes.length)||bytes.length<1||bytes.length>b.maxBytes)return out("EVIDENCE_SIZE_REVIEW");
   const sha256=io.digestBytes(bytes);if(!hex(sha256))throw Error("V6_EVIDENCE_DIGEST");
   if((job.kind==="IMAGE"||job.kind==="REVISION_DOCX")&&typeof io.auditBinary==="function"){
    const d=io.auditBinary(bytes,mime);
    if(!d||d.authority!=="PRIVATE_DIAGNOSTIC_ONLY"||d.complete!==false||d.sha256!==sha256||d.bytes!==bytes.length||d.mime!==mime)throw Error("V6_EVIDENCE_BINARY_DIAGNOSTIC");
    summary.binaryDiagnostic={status:d.status,sha256,bytes:bytes.length,mime,complete:false,crcVerified:d.crcVerified===true,signatureVerified:d.signatureVerified===true,mediaCount:Array.isArray(d.media)?d.media.length:d.mediaCount||0,externalRelationshipsUnverified:d.externalRelationshipsUnverified||0};
   }
   const j={key,sourceId:job.sourceId,sourceVersion:job.sourceVersion,kind:job.kind,item,objectId:io.allocateId(),name:"V6_EVIDENCE_"+key,mime,bytes:bytes.length,sha256,summary,phase:"WRITE_INTENT"};
   if(!id(j.objectId))throw Error("V6_EVIDENCE_OBJECT_ID");
   io.reserve();if(!same(first,source())||io.get(key))return out("EVIDENCE_SOURCE_CHANGED");
   io.put(key,j);if(!same(io.get(key),j)||!same(first,source()))return out("EVIDENCE_WRITE_RECHECK");
   io.createPrivate(j,bytes,b);
   const r=verified(j);if(!r)return out("EVIDENCE_READBACK_PENDING");
   io.put(key,r);if(!same(io.get(key),r))throw Error("V6_EVIDENCE_RECEIPT");
   return out(same(first,source())?"EVIDENCE_VERIFIED":"EVIDENCE_HISTORICAL_ONLY",{receipt:r});
  });
 }
 return {step};
}

function testV6NativeEvidence(make,inspect,plan){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},fail=f=>{try{f();return false}catch(e){return true}};
 const digest=s=>{s=typeof s==="string"?s:JSON.stringify(s);let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);};
 const url="https://lh3.googleusercontent.com/private-capability",doc={documentId:"source",revisionId:"r1",tabs:[{tabProperties:{tabId:"tab"},documentTab:{body:{content:[]},inlineObjects:{a:{inlineObjectProperties:{embeddedObject:{imageProperties:{contentUri:url}}}}}}}]};
 const p=plan(doc),loc=p.images[0].locator;
 ok("temporary image capability absent from structure bytes",!JSON.stringify(p.sanitized).includes(url)&&p.images.length===1);
 ok("external, lookalike, redirect-prone URL blocked",!v6NativeEvidenceImageUrl("https://googleusercontent.com.evil.test/x")&&!v6NativeEvidenceImageUrl("https://evil.test/x")&&v6NativeEvidenceImageUrl(url));
 const rev="https://docs.google.com/document/d/source/export?format=docx&revision=rev1";
 ok("revision URL is bound to exact source and revision",v6NativeRevisionUrl(rev,"source","rev1")&&!v6NativeRevisionUrl(rev,"other","rev1")&&!v6NativeRevisionUrl(rev+"&revision=rev2","source","rev1"));
 const b={writerId:"writer",rootId:"root",folderId:"private",scope:"PRIVATE_ISOLATED",approved:true,maxBytes:10000},job={sourceId:"source",sourceVersion:"7",kind:"STRUCTURE"};
 const engine=make(inspect,plan);
 function fixture(){
  const f={journal:new Map(),objects:new Map(),writes:0,version:"7",allowed:true,seq:0};
  f.io={lock:fn=>fn(),checkBinding:()=>true,control:()=>({privateApproved:f.allowed,revision:1,sourceParentId:"src"}),meta:k=>({id:k,version:f.version,name:"原件",mime:"application/vnd.google-apps.document",ownedByMe:true,shared:false,trashed:false,parents:["src"],canDownload:true}),ownerOnly:()=>true,document:()=>doc,digestText:digest,digestBytes:digest,encode:s=>Array.from(s).map(c=>c.charCodeAt(0)),get:k=>f.journal.get(k)||null,put:(k,v)=>f.journal.set(k,v),allocateId:()=> "object"+(++f.seq),reserve:()=>{},createPrivate:(j,bytes)=>{f.writes++;f.objects.set(j.objectId,{meta:{id:j.objectId,name:j.name,mime:j.mime,version:"1",ownedByMe:true,shared:false,trashed:false,parents:["private"],appProperties:{novelV6Writer:"writer",novelV6Intent:j.key}},bytes});},readPrivate:k=>f.objects.get(k)||null,image:()=>({mime:"image/png",bytes:[137,80,78,71]}),revisions:(k,t)=>t?{revisions:[{id:"rev2"}]}:{revisions:[{id:"rev1"}],nextPageToken:"next"},revision:()=>({id:"rev1",exportLinks:{"application/vnd.openxmlformats-officedocument.wordprocessingml.document":rev}}),revisionBytes:()=>[80,75,3,4,1]};
  return f;
 }
 let f=fixture(),r=engine.step(f.io,b,job);ok("private structure bytes verified separately",r.status==="EVIDENCE_VERIFIED"&&r.receipt.summary.imageLocators[0]===loc&&f.writes===1);
 ok("rerun reads preserved bytes without another write",engine.step(f.io,b,job).status==="EVIDENCE_VERIFIED"&&f.writes===1);
 r=engine.step(f.io,b,{...job,kind:"IMAGE",locator:loc});ok("image bytes recorded as rendered representation",r.receipt.summary.representation==="DOCS_RENDERED_IMAGE_NOT_ORIGINAL_UPLOAD"&&f.writes===2);
 f.io.auditBinary=(bytes,mime)=>({authority:"PRIVATE_DIAGNOSTIC_ONLY",complete:false,sha256:digest(bytes),bytes:bytes.length,mime,status:"OFFICE_PACKAGE_REVIEW"});
 const g=fixture();g.io.auditBinary=f.io.auditBinary;const revAudit=engine.step(g.io,b,{...job,kind:"REVISION_DOCX",revisionId:"rev1"});
 ok("revision export bytes preserved while package review remains explicit",revAudit.status==="EVIDENCE_VERIFIED"&&revAudit.receipt.summary.binaryDiagnostic.status==="OFFICE_PACKAGE_REVIEW"&&revAudit.receipt.summary.binaryDiagnostic.complete===false&&g.writes===1);
 g.io.auditBinary=(bytes,mime)=>({authority:"PRIVATE_DIAGNOSTIC_ONLY",complete:true,sha256:digest(bytes),bytes:bytes.length,mime,status:"OFFICE_PACKAGE_CHECKS_PASSED"});
 ok("binary diagnostic cannot assert complete native preservation",fail(()=>engine.step(g.io,b,{...job,kind:"IMAGE",locator:loc}))&&g.writes===1);
 r=engine.step(f.io,b,{...job,kind:"REVISION_INDEX"});ok("all API pages captured without claiming all history",r.receipt.summary.revisionIds.length===2&&r.receipt.summary.providerHistoryMayBeIncomplete);
 r=engine.step(f.io,b,{...job,kind:"REVISION_DOCX",revisionId:"rev1"});ok("revision export separately verified",r.status==="EVIDENCE_VERIFIED"&&r.receipt.summary.revisionId==="rev1");
 f=fixture();f.allowed=false;ok("no private approval no read/write",engine.step(f.io,b,job).status==="EVIDENCE_SOURCE_REVIEW"&&f.writes===0);
 f=fixture();let save=f.io.createPrivate;f.io.createPrivate=(...x)=>{save(...x);throw Error("lost response")};ok("lost binary write response recovered from reserved identity",fail(()=>engine.step(f.io,b,job))&&engine.step(f.io,b,job).status==="EVIDENCE_VERIFIED"&&f.writes===1);
 f=fixture();r=engine.step(f.io,b,job);f.objects.delete(r.receipt.objectId);ok("missing historical evidence not silently recreated",engine.step(f.io,b,job).status==="EVIDENCE_PRIOR_MISSING_OR_CHANGED_NO_RETRY");
 f=fixture();f.io.revisions=()=>({revisions:[],nextPageToken:"same"});ok("repeated revision cursor fails",fail(()=>engine.step(f.io,b,{...job,kind:"REVISION_INDEX"}))&&f.writes===0);
 return out;
}

function buildV6NativeEvidenceJournal(S,storage,b){
 const id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
 if(!b||![b.writerId,b.rootId,b.folderId,b.journalFolderId].every(id)||new Set([b.rootId,b.folderId,b.journalFolderId]).size!==3)throw Error("V6_EVIDENCE_JOURNAL_CONFIG");
 const scope="v6_native_evidence",seal=storage.digest(S.canonical({writerId:b.writerId,rootId:b.rootId,folderId:b.folderId,journalFolderId:b.journalFolderId})),store=S.build({...storage,lock:fn=>fn()},scope);let held=false;
 function header(){if(!held)throw Error("V6_EVIDENCE_LOCK");const h=store.loadHeader(),p=storage.head(scope+"_binding");if(!h||h.state.binding!==seal||!p||p.digest!==seal)throw Error("V6_EVIDENCE_JOURNAL_BINDING");return h;}
 function lock(fn){if(held)throw Error("V6_EVIDENCE_NESTED");return storage.lock(()=>{held=true;try{if(!store.loadHeader()&&!storage.head(scope+"_binding")&&b.allowInitialize===true){store.transaction(null,()=>({schema:1,scope,revision:0,binding:seal,rows:{},receipts:{}}));storage.setHead(scope+"_binding",{digest:seal});}header();return fn();}finally{held=false;}});}
 function getMany(keys){
  if(!Array.isArray(keys)||keys.length>1024||new Set(keys).size!==keys.length||keys.some(k=>!hex(k)))throw Error("V6_EVIDENCE_JOURNAL_KEYS");
  const h=header(),r=store.loadKeys(keys);if(!r||r.state.revision!==h.state.revision)throw Error("V6_EVIDENCE_JOURNAL_RACE");
  return keys.map(k=>r.state.rows[k]||null);
 }
 function get(k){return getMany([k])[0];}
 function put(k,v){
  if(!hex(k)||!v||v.key!==k||!id(v.objectId)||!id(v.sourceId)||v.objectId===v.sourceId||!hex(v.sha256)||!Number.isSafeInteger(v.bytes)||v.bytes<1||v.bytes>8*1024*1024||v.name!=="V6_EVIDENCE_"+k||!["STRUCTURE","IMAGE","REVISION_INDEX","REVISION_DOCX"].includes(v.kind)||!["WRITE_INTENT","VERIFIED"].includes(v.phase)||v.phase==="VERIFIED"&&!/^[0-9]{1,40}$/.test(v.copyVersion||"")||S.canonical(v.summary).length>131072)throw Error("V6_EVIDENCE_JOURNAL_ROW");
  const h=header(),old=get(k),base=x=>{const y={...x};delete y.phase;delete y.copyVersion;return S.canonical(y);};
  if(!old&&v.phase!=="WRITE_INTENT"||old&&base(old)!==base(v)||old&&old.phase==="VERIFIED"&&S.canonical(old)!==S.canonical(v))throw Error("V6_EVIDENCE_JOURNAL_IMMUTABLE");
  if(old&&S.canonical(old)===S.canonical(v))return;
  store.transactionKeys(h.state.revision,[k],s=>{s.rows[k]=v;s.revision++;return s;});
  if(S.canonical(get(k))!==S.canonical(v))throw Error("V6_EVIDENCE_JOURNAL_READBACK");
 }
 return {lock,get,getMany,put};
}

function novelV6NativeEvidence_(b,privateIO,journal,budget,job){
 const root="https://www.googleapis.com/drive/v3/files/",id=x=>{if(!/^[A-Za-z0-9_-]{1,180}$/.test(x))throw Error("V6_EVIDENCE_ID");return encodeURIComponent(x);};
 function get(url,auth,cap){
  let r;try{r=budget.call("fetch",()=>UrlFetchApp.fetch(url,{method:"get",headers:auth?{Authorization:"Bearer "+ScriptApp.getOAuthToken()}:{},followRedirects:false,muteHttpExceptions:true}));}catch(e){if(e&&e.v5Deferred)throw e;throw Error("V6_EVIDENCE_FETCH_FAILED");}
  budget.http(r.getResponseCode(),r.getAllHeaders());if(r.getResponseCode()!==200)throw Error("V6_EVIDENCE_HTTP_"+r.getResponseCode());const bytes=r.getContent();if(bytes.length>cap)throw Error("V6_EVIDENCE_RESPONSE_LIMIT");return {bytes,response:r};
 }
 const json=u=>JSON.parse(get(u,true,8*1024*1024).response.getContentText());
 const io={lock:journal.lock,get:journal.get,put:journal.put,checkBinding:privateIO.checkBinding,control:privateIO.control,meta:privateIO.meta,digestText:privateIO.digestText,digestBytes:privateIO.digestBytes,allocateId:privateIO.allocateId,readPrivate:privateIO.readPrivate,createPrivate:privateIO.createPrivate,
  encode:s=>Utilities.newBlob(s,"application/json").getBytes(),
  ownerOnly:k=>{const p=json(root+id(k)+"/permissions?fields=nextPageToken%2Cpermissions(type%2Crole)&supportsAllDrives=true");return !p.nextPageToken&&Array.isArray(p.permissions)&&p.permissions.length===1&&p.permissions[0].type==="user"&&p.permissions[0].role==="owner";},
  document:k=>json("https://docs.googleapis.com/v1/documents/"+id(k)+"?includeTabsContent=true&suggestionsViewMode=SUGGESTIONS_INLINE"),
  image:u=>{if(!v6NativeEvidenceImageUrl(u))throw Error("V6_IMAGE_HOST");const r=get(u,false,b.maxBytes),h=r.response.getAllHeaders(),k=Object.keys(h).find(k=>k.toLowerCase()==="content-type");return {bytes:r.bytes,mime:String(h[k]||"").split(";")[0].trim().toLowerCase()};},
  revisions:(k,t)=>json(root+id(k)+"/revisions?pageSize=100&fields=nextPageToken%2Crevisions(id%2CmodifiedTime%2CmimeType)"+(t?"&pageToken="+encodeURIComponent(t):"")),
  revision:(k,v)=>json(root+id(k)+"/revisions/"+id(v)+"?fields=id%2CexportLinks"),
  revisionBytes:u=>{if(!v6NativeRevisionUrl(u,job.sourceId,job.revisionId))throw Error("V6_REVISION_HOST");return get(u,true,b.maxBytes).bytes;},
  auditBinary:(bytes,mime)=>auditV6BinaryPackage(bytes,mime,novelV6BinaryAuditEnvironment_(budget)),
  reserve:()=>budget.reserve({fetch:24,drive:1},5000)};
 return createV6NativeEvidence(inspectV6NativeDocument,v6NativeEvidencePlan).step(io,b,job);
}

function testV6EvidenceJournal(build,S){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},fail=f=>{try{f();return false}catch(e){return true}};
 const digest=s=>{let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);},heads=new Map(),objects=new Map();let seq=0;
 const storage={digest,lock:f=>f(),head:k=>heads.get(k)||null,setHead:(k,v)=>heads.set(k,v),put:(scope,v)=>{const k="j"+(++seq);objects.set(k,v);return k;},get:k=>objects.get(k)},b={writerId:"writer",rootId:"root",folderId:"private",journalFolderId:"journal",allowInitialize:true},k="a".repeat(64),r={key:k,objectId:"object",sourceId:"source",sourceVersion:"7",sha256:"b".repeat(64),bytes:7,name:"V6_EVIDENCE_"+k,kind:"STRUCTURE",summary:{},phase:"WRITE_INTENT"};
 let j=build(S,storage,b);j.lock(()=>j.put(k,r));j=build(S,storage,{...b,allowInitialize:false});
 ok("durable intent survives new invocation",j.lock(()=>j.get(k).phase==="WRITE_INTENT"));
 ok("bounded batch lookup distinguishes absent receipts",j.lock(()=>j.getMany([k,"c".repeat(64)])[0].phase==="WRITE_INTENT"&&j.getMany(["c".repeat(64)])[0]===null));
 j.lock(()=>j.put(k,{...r,phase:"VERIFIED",copyVersion:"1"}));
 ok("verified receipt immutable",j.lock(()=>fail(()=>j.put(k,{...r,phase:"VERIFIED",copyVersion:"2"}))));
 ok("bound writer/folder cannot change",fail(()=>build(S,storage,{...b,folderId:"other",allowInitialize:false}).lock(()=>true)));
 return out;
}


/* novel_sync_v6/office_audit.gs */
/* Private diagnostics of verified binary stages. Bounded ZIP/DEFLATE only.
 * Never execute macros, fetch linked objects, extract paths, or rewrite files. */
function v6OfficeInflate(input,expected,check){
 if(!Number.isSafeInteger(expected)||expected<0||expected>16*1024*1024)throw Error("ZIP_EXPANDED_LIMIT");
 const out=new Uint8Array(expected);let bit=0,pos=0,steps=0;
 function pulse(){if((++steps&16383)===0)check();}
 function read(n){if(bit+n>input.length*8)throw Error("ZIP_DEFLATE_TRUNCATED");let v=0;for(let i=0;i<n;i++,bit++)v|=((input[bit>>>3]>>>(bit&7))&1)<<i;return v;}
 function tree(lengths){
  const counts=Array(16).fill(0),next=Array(16).fill(0),tables=Array.from({length:16},()=>new Map());
  for(const n of lengths){if(!Number.isInteger(n)||n<0||n>15)throw Error("ZIP_HUFFMAN_LENGTH");if(n)counts[n]++;}
  let code=0,left=1;for(let i=1;i<=15;i++){left=left*2-counts[i];if(left<0)throw Error("ZIP_HUFFMAN_OVERSUBSCRIBED");code=(code+counts[i-1])<<1;next[i]=code;}
  for(let i=0;i<lengths.length;i++)if(lengths[i])tables[lengths[i]].set(next[lengths[i]]++,i);
  return tables;
 }
 function symbol(t){let c=0;for(let n=1;n<=15;n++){c=(c<<1)|read(1);if(t[n].has(c))return t[n].get(c);}throw Error("ZIP_HUFFMAN_CODE");}
 const lenBase=[3,4,5,6,7,8,9,10,11,13,15,17,19,23,27,31,35,43,51,59,67,83,99,115,131,163,195,227,258],lenExtra=[0,0,0,0,0,0,0,0,1,1,1,1,2,2,2,2,3,3,3,3,4,4,4,4,5,5,5,5,0],distBase=[1,2,3,4,5,7,9,13,17,25,33,49,65,97,129,193,257,385,513,769,1025,1537,2049,3073,4097,6145,8193,12289,16385,24577],distExtra=[0,0,0,0,1,1,2,2,3,3,4,4,5,5,6,6,7,7,8,8,9,9,10,10,11,11,12,12,13,13],order=[16,17,18,0,8,7,9,6,10,5,11,4,12,3,13,2,14,1,15];
 const fixed=()=>[tree(Array.from({length:288},(_,i)=>i<144?8:i<256?9:i<280?7:8)),tree(Array(32).fill(5))];
 function dynamic(){
  const nl=read(5)+257,nd=read(5)+1,nc=read(4)+4;if(nl>286||nd>32)throw Error("ZIP_HUFFMAN_HEADER");
  const cl=Array(19).fill(0);for(let i=0;i<nc;i++)cl[order[i]]=read(3);
  const t=tree(cl),all=[];
  while(all.length<nl+nd){const x=symbol(t);if(x<16)all.push(x);else{if(x===16&&!all.length)throw Error("ZIP_HUFFMAN_REPEAT");const n=x===16?read(2)+3:x===17?read(3)+3:read(7)+11,v=x===16?all[all.length-1]:0;if(all.length+n>nl+nd)throw Error("ZIP_HUFFMAN_REPEAT");for(let i=0;i<n;i++)all.push(v);}}
  if(!all[256])throw Error("ZIP_DEFLATE_END_CODE");return [tree(all.slice(0,nl)),tree(all.slice(nl))];
 }
 let last=false;while(!last){
  pulse();last=read(1)===1;const type=read(2);
  if(type===0){bit=(bit+7)&~7;const n=read(16),inv=read(16);if((n^inv)!==65535||pos+n>expected||bit+n*8>input.length*8)throw Error("ZIP_DEFLATE_STORED");out.set(input.subarray(bit>>>3,(bit>>>3)+n),pos);pos+=n;bit+=n*8;continue;}
  if(type===3)throw Error("ZIP_DEFLATE_TYPE");
  const [lit,dist]=type===1?fixed():dynamic();
  while(true){pulse();const x=symbol(lit);if(x===256)break;if(x<256){if(pos>=expected)throw Error("ZIP_EXPANSION_MISMATCH");out[pos++]=x;continue;}
   if(x>285)throw Error("ZIP_DEFLATE_LENGTH");const n=lenBase[x-257]+read(lenExtra[x-257]),d=symbol(dist);if(d>29)throw Error("ZIP_DEFLATE_DISTANCE");const back=distBase[d]+read(distExtra[d]);if(back>pos||pos+n>expected)throw Error("ZIP_EXPANSION_MISMATCH");for(let i=0;i<n;i++){out[pos]=out[pos-back];pos++;}
  }
 }
 if(pos!==expected||Math.ceil(bit/8)!==input.length)throw Error("ZIP_EXPANSION_MISMATCH");check();return out;
}
function v6OfficeCrc(bytes,check=()=>{}){
 const table=Array.from({length:256},(_,i)=>{let c=i;for(let j=0;j<8;j++)c=(c&1)?0xedb88320^(c>>>1):c>>>1;return c>>>0;});let crc=0xffffffff;
 for(let i=0;i<bytes.length;i++){if((i&65535)===0)check();crc=table[(crc^bytes[i])&255]^(crc>>>8);}return (crc^0xffffffff)>>>0;
}
function v6OfficeZip(raw,check=()=>{}){
 if(!raw||!Number.isSafeInteger(raw.length)||raw.length<22||raw.length>8*1024*1024)throw Error("ZIP_RAW_LIMIT");
 const b=Uint8Array.from(raw),u16=i=>{if(i<0||i+2>b.length)throw Error("ZIP_BOUNDS");return b[i]|b[i+1]<<8;},u32=i=>(u16(i)|u16(i+2)<<16)>>>0;
 let e=-1;for(let i=b.length-22;i>=Math.max(0,b.length-65557);i--)if(u32(i)===0x06054b50&&i+22+u16(i+20)===b.length){e=i;break;}
 if(e<0||u16(e+4)||u16(e+6)||u16(e+8)!==u16(e+10))throw Error("ZIP_SINGLE_DISK_REQUIRED");
 const n=u16(e+10),size=u32(e+12),start=u32(e+16);
 if(!n||n>2048||start+size!==e)throw Error("ZIP_CENTRAL_LIMIT");
 const rows=[],seen=new Set();let at=start,total=0;
 const str=(p,n)=>{if(p<0||p+n>b.length||!n||n>1024)throw Error("ZIP_NAME");let s="";for(let i=p;i<p+n;i++){if(b[i]<32||b[i]>126)throw Error("ZIP_NONASCII_PART_REVIEW");s+=String.fromCharCode(b[i]);}return s;};
 function extras(p,n){const end=p+n;if(end>b.length)throw Error("ZIP_EXTRA");while(p<end){if(p+4>end||u16(p)===1)throw Error("ZIP64_OR_EXTRA_REVIEW");const k=u16(p+2);p+=4+k;}if(p!==end)throw Error("ZIP_EXTRA");}
 for(let i=0;i<n;i++){
  check();if(at+46>e||u32(at)!==0x02014b50)throw Error("ZIP_CENTRAL_HEADER");
  const flags=u16(at+8),method=u16(at+10),crc=u32(at+16),compressed=u32(at+20),expanded=u32(at+24),nl=u16(at+28),xl=u16(at+30),cl=u16(at+32),disk=u16(at+34),offset=u32(at+42),end=at+46+nl+xl+cl;
  if(end>e||disk||(flags&~0x080e)!==0||![0,8].includes(method)||method===0&&compressed!==expanded||expanded>16*1024*1024||compressed>8*1024*1024)throw Error("ZIP_UNSUPPORTED_ENTRY");
  const name=str(at+46,nl),directory=name.endsWith("/"),parts=(directory?name.slice(0,-1):name).split("/");
  if(parts.some(x=>!x||x==="."||x===".."||x.includes("\\")||x.includes(":"))||seen.has(name)||directory&&expanded!==0)throw Error("ZIP_UNSAFE_PART");
  seen.add(name);extras(at+46+nl,xl);total+=expanded;if(total>16*1024*1024)throw Error("ZIP_EXPANDED_LIMIT");
  if(offset+30>start||u32(offset)!==0x04034b50||u16(offset+6)!==flags||u16(offset+8)!==method)throw Error("ZIP_LOCAL_HEADER");
  const lnl=u16(offset+26),lxl=u16(offset+28),p=offset+30+lnl+lxl;
  if(p+compressed>start||str(offset+30,lnl)!==name)throw Error("ZIP_LOCAL_NAME_OR_SIZE");
  extras(offset+30+lnl,lxl);
  const lc=u32(offset+14),ls=u32(offset+18),lu=u32(offset+22),descriptor=(flags&8)!==0;
  if(descriptor?((lc!==0&&lc!==crc)||(ls!==0&&ls!==compressed)||(lu!==0&&lu!==expanded)):(lc!==crc||ls!==compressed||lu!==expanded))throw Error("ZIP_LOCAL_MISMATCH");
  let tail=p+compressed;
  if(descriptor){if(u32(tail)===0x08074b50)tail+=4;if(tail+12>start||u32(tail)!==crc||u32(tail+4)!==compressed||u32(tail+8)!==expanded)throw Error("ZIP_DESCRIPTOR");tail+=12;}
  rows.push({name,directory,offset,tail,p,compressed,expanded,crc,method});at=end;
 }
 if(at!==e)throw Error("ZIP_CENTRAL_SIZE");
 let end=0;for(const row of rows.slice().sort((a,z)=>a.offset-z.offset)){if(row.offset!==end)throw Error("ZIP_OVERLAP_OR_GAP");end=row.tail;}if(end!==start)throw Error("ZIP_LOCAL_SIZE");
 const members=new Map();
 for(const row of rows){check();const chunk=b.subarray(row.p,row.p+row.compressed),data=row.method===0?chunk:v6OfficeInflate(chunk,row.expanded,check);if(data.length!==row.expanded||v6OfficeCrc(data,check)!==row.crc)throw Error("ZIP_CRC_MISMATCH");if(!row.directory)members.set(row.name,data);}
 return {members,expandedBytes:total};
}
function v6OfficeMimeKind(mime){
 return ({"application/vnd.openxmlformats-officedocument.wordprocessingml.document":"DOCX","application/vnd.openxmlformats-officedocument.spreadsheetml.sheet":"XLSX","application/vnd.openxmlformats-officedocument.presentationml.presentation":"PPTX"})[mime]||null;
}
function v6ImageSignature(bytes,mime){
 const a=Array.from(bytes.slice(0,16),x=>x&255),prefix=x=>x.every((v,i)=>a[i]===v);
 if(mime==="image/png")return prefix([137,80,78,71,13,10,26,10]);
 if(mime==="image/jpeg")return prefix([255,216,255]);
 if(mime==="image/gif")return prefix([71,73,70,56,55,97])||prefix([71,73,70,56,57,97]);
 if(mime==="image/webp")return prefix([82,73,70,70])&&[87,69,66,80].every((v,i)=>a[i+8]===v);
 return null;
}
function auditV6BinaryPackage(bytes,mime,env){
 const authority="PRIVATE_DIAGNOSTIC_ONLY",sha256=env.digestBytes(bytes),base={schema:1,authority,sha256,bytes:bytes.length,mime,complete:false};
 if(!/^[a-f0-9]{64}$/.test(sha256))throw Error("V6_BINARY_HASH");
 const kind=v6OfficeMimeKind(mime);
 if(!kind){const valid=v6ImageSignature(bytes,mime);return {...base,status:valid===null?"BINARY_FORMAT_REVIEW":valid?"IMAGE_SIGNATURE_VERIFIED":"IMAGE_SIGNATURE_REVIEW",signatureVerified:valid===true};}
 try{
  const z=v6OfficeZip(bytes,env.check),m=z.members,types=m.get("[Content_Types].xml"),rels=m.get("_rels/.rels");
  if(!types||!rels)throw Error("OFFICE_ROOTS");
  const CT="http://schemas.openxmlformats.org/package/2006/content-types",REL="http://schemas.openxmlformats.org/package/2006/relationships",xml=new Map(),defaults=new Map(),overrides=new Map(),main=[],unresolved=[],missing=[];
  for(const [name,data] of m){
   if(!/\.(xml|rels)$/i.test(name))continue;
   env.check();if(data.length>2*1024*1024)throw Error("OFFICE_XML_LIMIT");
   const text=env.decode(data);if(typeof text!=="string"||text.includes("\u0000")||/<!\s*(?:DOCTYPE|ENTITY)/i.test(text))throw Error("OFFICE_XML_REVIEW");
   const node=env.parseXml(text);if(!node||typeof node.name!=="string"||typeof node.ns!=="string")throw Error("OFFICE_XML_PARSE");xml.set(name,node);
  }
  const type=xml.get("[Content_Types].xml");if(type.name!=="Types"||type.ns!==CT||!Array.isArray(type.children))throw Error("OFFICE_CONTENT_TYPES");
  for(const t of type.children){const a=t.attrs||{};
   if(t.ns!==CT||!a.ContentType)throw Error("OFFICE_CONTENT_TYPE");
   if(t.name==="Default"){const k=(a.Extension||"").toLowerCase();if(!k||defaults.has(k))throw Error("OFFICE_CONTENT_TYPE");defaults.set(k,a.ContentType);}
   else if(t.name==="Override"){const k=decodeURIComponent(a.PartName||"").replace(/^\//,"");if(!m.has(k)||overrides.has(k))throw Error("OFFICE_CONTENT_TYPE");overrides.set(k,a.ContentType);}
   else throw Error("OFFICE_CONTENT_TYPE");
  }
  for(const name of m.keys())if(name!=="[Content_Types].xml"&&!overrides.has(name)&&!defaults.has(name.split(".").pop().toLowerCase()))missing.push(name);
  function resolve(owner,target){
   if(typeof target!=="string"||!target||/[\\?#]/.test(target)||/^[a-z][a-z0-9+.-]*:/i.test(target)||target.startsWith("//"))return null;
   const t=decodeURIComponent(target);if(/[\\?#:\u0000-\u001f]/.test(t))return null;
   const a=t.startsWith("/")?[]:owner.slice(),parts=t.replace(/^\//,"").split("/");
   for(const p of parts){if(p===".."){if(!a.length)return null;a.pop();}else if(p!=="."){if(!p)return null;a.push(p);}}
   return a.join("/");
  }
  let external=0,internal=0;
  for(const [name,node] of xml){
   if(!name.endsWith(".rels"))continue;
   if(node.name!=="Relationships"||node.ns!==REL||!Array.isArray(node.children))throw Error("OFFICE_RELATIONSHIPS");
   const parts=name.split("/"),leaf=parts.pop();if(parts.pop()!=="_rels"||name!=="_rels/.rels"&&!m.has([...parts,leaf.slice(0,-5)].join("/")))throw Error("OFFICE_RELATIONSHIP_OWNER");
   const ids=new Set();
   for(const t of node.children){const a=t.attrs||{};if(t.name!=="Relationship"||t.ns!==REL||!a.Id||ids.has(a.Id)||!a.Type||!a.Target)throw Error("OFFICE_RELATIONSHIP");ids.add(a.Id);
    if(a.TargetMode==="External"){external++;continue;}if(a.TargetMode&&a.TargetMode!=="Internal")throw Error("OFFICE_RELATIONSHIP_MODE");
    internal++;const dest=resolve(parts,a.Target);if(!dest||!m.has(dest))unresolved.push({part:name,id:a.Id});
    if(name==="_rels/.rels"&&a.Type.endsWith("/officeDocument"))main.push(dest);
   }
  }
  const expected={DOCX:["word/document.xml","document","http://schemas.openxmlformats.org/wordprocessingml/2006/main"],XLSX:["xl/workbook.xml","workbook","http://schemas.openxmlformats.org/spreadsheetml/2006/main"],PPTX:["ppt/presentation.xml","presentation","http://schemas.openxmlformats.org/presentationml/2006/main"]}[kind],root=xml.get(expected[0]);
  const mainType={DOCX:"application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml",XLSX:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml",PPTX:"application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"}[kind];
  if(main.length!==1||main[0]!==expected[0]||!root||root.name!==expected[1]||root.ns!==expected[2]||(overrides.get(expected[0])||defaults.get("xml"))!==mainType)throw Error("OFFICE_MAIN_PART");
  const media=[];for(const [part,data] of m)if(/\/(?:media|embeddings)\//.test(part)){env.check();media.push({part,bytes:data.length,sha256:env.digestBytes(data)});}
  const result={...base,kind,status:missing.length||unresolved.length?"OFFICE_PACKAGE_REVIEW":external?"OFFICE_PACKAGE_EXTERNAL_REVIEW":"OFFICE_PACKAGE_CHECKS_PASSED",crcVerified:true,members:m.size,expandedBytes:z.expandedBytes,xmlParts:xml.size,internalRelationships:internal,externalRelationshipsUnverified:external,unresolvedInternalRelationships:unresolved,missingContentTypes:missing,media,renderVerified:false};
  if(JSON.stringify(result).length>120000)return {...base,kind,status:"OFFICE_PACKAGE_SUMMARY_LIMIT",crcVerified:true,members:m.size,mediaCount:media.length,externalRelationshipsUnverified:external};
  return result;
 }catch(e){if(e?.v5Deferred)throw e;return {...base,kind,status:"OFFICE_PACKAGE_REVIEW",reason:/^(ZIP|OFFICE)_[A-Z0-9_]+$/.test(e?.message||"")?e.message:"OFFICE_XML_OR_PACKAGE_REVIEW"};}
}
function novelV6BinaryAuditEnvironment_(budget){
 const signed=bytes=>Array.from(bytes,x=>(x&255)>127?(x&255)-256:(x&255)),digestBytes=bytes=>Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,signed(bytes)).map(x=>((x+256)%256).toString(16).padStart(2,"0")).join("");
 return {check:()=>budget.check(),digestBytes,decode:bytes=>{
  const b=signed(bytes),text=Utilities.newBlob(b).getDataAsString("UTF-8"),round=Utilities.newBlob(text,"text/plain").getBytes();
  if(round.length!==b.length||round.some((x,i)=>x!==b[i]))throw Error("OFFICE_XML_ENCODING");return text;
 },parseXml:text=>{
  const root=XmlService.parse(text).getRootElement(),name=root.getName(),ns=root.getNamespace().getURI(),out={name,ns};
  if(name==="Types"||name==="Relationships"){const children=root.getChildren();if(children.length>10000)throw Error("OFFICE_XML_CHILD_LIMIT");out.children=children.map(c=>({name:c.getName(),ns:c.getNamespace().getURI(),attrs:Object.fromEntries(c.getAttributes().map(x=>[x.getName(),x.getValue()]))}));}
  return out;
 }};
}
function testV6OfficePackage(){
 const out=[],ok=(n,x)=>{if(!x)throw Error(n);out.push(n)},fails=f=>{try{f();return false}catch(e){return true}},ascii=s=>Array.from(s,c=>c.charCodeAt(0)),crc=v6OfficeCrc;
 function zip(entries){
  const local=[],central=[],push=(a,v,n)=>{for(let i=0;i<n;i++)a.push((v>>>(i*8))&255);};
  for(const [name,raw,compressed=null] of entries){
   const data=compressed||raw,method=compressed?8:0,c=crc(raw),nm=ascii(name),off=local.length;
   push(local,0x04034b50,4);push(local,20,2);push(local,0,2);push(local,method,2);push(local,0,4);push(local,c,4);push(local,data.length,4);push(local,raw.length,4);push(local,nm.length,2);push(local,0,2);local.push(...nm,...data);
   push(central,0x02014b50,4);push(central,20,2);push(central,20,2);push(central,0,2);push(central,method,2);push(central,0,4);push(central,c,4);push(central,data.length,4);push(central,raw.length,4);push(central,nm.length,2);push(central,0,2);push(central,0,2);push(central,0,2);push(central,0,2);push(central,0,4);push(central,off,4);central.push(...nm);
  }
  const a=[...local,...central];push(a,0x06054b50,4);push(a,0,4);push(a,entries.length,2);push(a,entries.length,2);push(a,central.length,4);push(a,local.length,4);push(a,0,2);return a;
 }
 ok("CRC32 standard reference vector",crc(ascii("123456789"))===0xcbf43926);
 const fixed=[203,72,205,201,201,7,0],hello=ascii("hello");
 ok("bounded fixed Huffman DEFLATE",Array.from(v6OfficeInflate(Uint8Array.from(fixed),5,()=>{})).join()===hello.join());
 const dyn=[237,203,177,17,128,48,12,4,193,86,190,15,234,121,99,37,210,140,109,12,229,51,148,64,126,249,110,165,181,238,210,234,195,86,171,107,168,197,182,102,60,154,222,78,57,206,190,148,241,65,231,161,98,48,24,12,6,131,193,96,48,24,12,6,131,193,96,48,24,63,199,11];
 ok("Python zlib dynamic Huffman reference vector",Array.from(v6OfficeInflate(Uint8Array.from(dyn),5000,()=>{})).join()===ascii("one two three four five six seven eight nine ten; ".repeat(100)).join());
 ok("Python zlib stored block reference vector",Array.from(v6OfficeInflate(Uint8Array.from([1,3,0,252,255,97,98,99]),3,()=>{})).join()===ascii("abc").join());
 ok("reject truncated dynamic stream and trailing data",fails(()=>v6OfficeInflate(Uint8Array.from(dyn.slice(0,-1)),5000,()=>{}))&&fails(()=>v6OfficeInflate(Uint8Array.from([...dyn,0]),5000,()=>{})));
 ok("declared expansion cap enforced before output",fails(()=>v6OfficeInflate(Uint8Array.from(fixed),4,()=>{})));
 const z=zip([["word/document.xml",hello,fixed],["word/media/a.png",[1,2,3]]]);
 ok("stored and deflated ZIP parts verified",v6OfficeZip(z).members.size===2&&v6OfficeZip(z).expandedBytes===8);
 const descriptorZip="504b030414000800080020148a5d00000000000000000000000010000000776f72642f6d656469612f612e62696e4b4c4a4e494d1c254689516294182546895162281300504b0708625df30e16000000d0070000504b0102140314000800080020148a5d625df30e16000000d0070000100000000000000000000000800100000000776f72642f6d656469612f612e62696e504b050600000000010001003e000000540000000000";
 const dbytes=descriptorZip.match(/../g).map(x=>parseInt(x,16));
 ok("Python zipfile nonseekable data descriptor archive verified",Array.from(v6OfficeZip(dbytes).members.get("word/media/a.bin")).join()===ascii("abcde".repeat(400)).join());
 dbytes[72]^=1;ok("corrupted descriptor rejected",fails(()=>v6OfficeZip(dbytes)));
 let corrupt=z.slice();corrupt[30+"word/document.xml".length]^=1;
 ok("corrupt compressed bytes rejected",fails(()=>v6OfficeZip(corrupt)));
 ok("unsafe member path rejected",fails(()=>v6OfficeZip(zip([["../evil",[1]]]))));
 ok("duplicate ZIP member rejected",fails(()=>v6OfficeZip(zip([["a",[1]],["a",[2]]]))));
 const CT="http://schemas.openxmlformats.org/package/2006/content-types",REL="http://schemas.openxmlformats.org/package/2006/relationships",W="http://schemas.openxmlformats.org/wordprocessingml/2006/main",type={name:"Types",ns:CT,children:["xml","rels","png"].map(x=>({name:"Default",ns:CT,attrs:{Extension:x,ContentType:"test/"+x}}))},rel={name:"Relationships",ns:REL,children:[{name:"Relationship",ns:REL,attrs:{Id:"r1",Type:"http://example/officeDocument",Target:"word/document.xml"}}]},root={name:"document",ns:W};
 const env={digestBytes:()=>"a".repeat(64),check:()=>{},decode:x=>String.fromCharCode(...x),parseXml:x=>({types:type,rels:rel,main:root})[x]},mime="application/vnd.openxmlformats-officedocument.wordprocessingml.document",packageBytes=zip([["[Content_Types].xml",ascii("types")],["_rels/.rels",ascii("rels")],["word/document.xml",ascii("main")],["word/media/a.png",[1,2,3]]]);
 type.children.push({name:"Override",ns:CT,attrs:{PartName:"/word/document.xml",ContentType:"application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"}});
 let r=auditV6BinaryPackage(packageBytes,mime,env);ok("package roots relationships CRC and media evidence",r.status==="OFFICE_PACKAGE_CHECKS_PASSED"&&r.crcVerified&&r.media.length===1&&!r.complete&&!r.renderVerified);
 rel.children.push({name:"Relationship",ns:REL,attrs:{Id:"r2",Type:"http://example/link",Target:"https://example.invalid",TargetMode:"External"}});
 ok("external link retained as unresolved coverage",auditV6BinaryPackage(packageBytes,mime,env).status==="OFFICE_PACKAGE_EXTERNAL_REVIEW");
 rel.children.push({name:"Relationship",ns:REL,attrs:{Id:"r3",Type:"http://example/part",Target:"missing.xml"}});
 ok("missing internal part stays review",auditV6BinaryPackage(packageBytes,mime,env).status==="OFFICE_PACKAGE_REVIEW");
 ok("XML DTD rejected before parser",auditV6BinaryPackage(zip([["[Content_Types].xml",ascii("<!DOCTYPE x>")],["_rels/.rels",ascii("rels")]]),mime,env).status==="OFFICE_PACKAGE_REVIEW");
 ok("PNG signature verification limited to signature",auditV6BinaryPackage([137,80,78,71,13,10,26,10],"image/png",env).status==="IMAGE_SIGNATURE_VERIFIED");
 ok("wrong image signature remains review",auditV6BinaryPackage([1,2,3],"image/jpeg",env).status==="IMAGE_SIGNATURE_REVIEW");
 return out;
}

function v6BinaryAuditEligible(mime){return !!v6OfficeMimeKind(mime)||["image/png","image/jpeg","image/gif","image/webp"].includes(mime);}
function auditV6PrivateStage(env,stage){
 const out=(status,extra={})=>({status,authority:"PRIVATE_DIAGNOSTIC_ONLY",overall:"PARTIAL",...extra});
 if(!stage||stage.status!=="PRIVATE_VERIFIED"||stage.currentSourceVerified!==true||!v6BinaryAuditEligible(stage.mime))return out("BINARY_AUDIT_NOT_APPLICABLE");
 const old=env.journal.lock(()=>env.journal.getBinaryAudit(stage));
 const observed=env.privateIO.lock(()=>{
  const io=env.privateIO,b=env.binding,j=io.getJournal(stage.key);
  if(!env.authorized()||!io.checkBinding(b)||io.control(stage.sourceId,b)?.privateApproved!==true||!j||j.status!=="PRIVATE_VERIFIED"||j.key!==stage.key||j.sourceId!==stage.sourceId||j.sourceVersion!==stage.sourceVersion||j.objectId!==stage.objectId||j.destinationVersion!==stage.destinationVersion||j.representation!==stage.representation||j.sha256!==stage.sha256||j.bytes!==stage.bytes||j.mime!==stage.mime||j.path!==stage.proposedPath)return null;
  const source=io.meta(stage.sourceId);if(!source||source.version!==stage.sourceVersion||source.trashed!==false)return null;
  const r=io.readPrivate(stage.objectId,b),m=r?.meta;
  if(!m||m.id!==stage.objectId||m.version!==stage.destinationVersion||m.name!==j.name||m.mime!==stage.mime||m.ownedByMe!==true||m.shared!==false||m.trashed!==false||m.driveId||JSON.stringify(m.parents)!==JSON.stringify([b.folderId])||m.appProperties?.novelV6Intent!==stage.key||m.appProperties?.novelV6Writer!==b.writerId||!env.ownerOnly(m.id)||!r.bytes||r.bytes.length!==stage.bytes||env.auditEnv.digestBytes(r.bytes)!==stage.sha256)return null;
  if(old)return old.report;
  return auditV6BinaryPackage(r.bytes,stage.mime,env.auditEnv);
 });
 if(!observed)return out("BINARY_AUDIT_STAGE_REVIEW");
 if(!env.authorized())return out("BINARY_AUDIT_AUTHORITY_CHANGED");
 const record=env.journal.lock(()=>env.authorized()?env.journal.saveBinaryAudit(stage,observed):null);
 if(!record)return out("BINARY_AUDIT_AUTHORITY_CHANGED");
 return out(record.report.status,{persisted:true,readbackVerified:true,previousDiagnostic:!!old,complete:false});
}
function novelV6BinaryAuditStage_(stage,privateIO,binding,journal,budget,authorized){
 return auditV6PrivateStage({privateIO,binding,journal,authorized,auditEnv:novelV6BinaryAuditEnvironment_(budget),ownerOnly:id=>{
  const p=novelV5Call_("drive",()=>Drive.Permissions.list(id,{fields:"nextPageToken,permissions(type,role)",supportsAllDrives:true}));return !p.nextPageToken&&p.permissions?.length===1&&p.permissions[0].type==="user"&&p.permissions[0].role==="owner";
 }},stage);
}
function testV6BinaryStageAudit(){
 const out=[],ok=(n,x)=>{if(!x)throw Error(n);out.push(n)},sha="a".repeat(64),raw=[137,80,78,71,13,10,26,10],stage={status:"PRIVATE_VERIFIED",authority:"PRIVATE_STAGE_ONLY",sourceId:"source",sourceVersion:"7",objectId:"obj",destinationVersion:"1",representation:"RAW",key:sha,sha256:sha,bytes:8,mime:"image/png",proposedPath:"小說/Test/a.png",currentSourceVerified:true},binding={writerId:"writer",folderId:"private"};
 function fixture(){const f={record:null,allowed:true,owner:true,version:"1",sourceVersion:"7",reads:0,bytes:raw,receipt:{...stage,path:stage.proposedPath,name:"raw.png"}};
  const privateIO={lock:fn=>fn(),getJournal:()=>f.receipt,checkBinding:()=>true,control:()=>({privateApproved:true}),meta:()=>({version:f.sourceVersion,trashed:false}),readPrivate:()=>{f.reads++;return {meta:{id:"obj",version:f.version,name:"raw.png",mime:stage.mime,ownedByMe:true,shared:false,trashed:false,parents:["private"],appProperties:{novelV6Intent:sha,novelV6Writer:"writer"}},bytes:f.bytes};}};
  const env={privateIO,binding,authorized:()=>f.allowed,ownerOnly:()=>f.owner,auditEnv:{digestBytes:b=>b===raw?sha:"b".repeat(64),check:()=>{}},journal:{lock:fn=>fn(),getBinaryAudit:()=>f.record,saveBinaryAudit:(s,report)=>f.record={report}}};
  f.run=()=>auditV6PrivateStage(env,stage);return f;
 }
 let f=fixture();ok("verified private stage audited and persisted",f.run().status==="IMAGE_SIGNATURE_VERIFIED"&&f.record.report.complete===false);
 ok("repeat diagnostic still reads current stage bytes",f.run().previousDiagnostic===true&&f.reads===2);
 f.version="2";ok("modified stage never reuses old proof",f.run().status==="BINARY_AUDIT_STAGE_REVIEW");
 f=fixture();f.bytes=[1,2,3,4,5,6,7,8];ok("stage hash mismatch no diagnostic saved",f.run().status==="BINARY_AUDIT_STAGE_REVIEW"&&!f.record);
 f=fixture();f.owner=false;ok("owner-only permission necessary",f.run().status==="BINARY_AUDIT_STAGE_REVIEW");
 f=fixture();f.allowed=false;ok("revoked configuration no binary read",f.run().status==="BINARY_AUDIT_STAGE_REVIEW"&&f.reads===0);
 f=fixture();f.sourceVersion="8";ok("changed original does not produce current diagnostic",f.run().status==="BINARY_AUDIT_STAGE_REVIEW");
 return out;
}


/* novel_sync_v6/reading.js */
/* Exact text presentation helpers. Only configured speaker labels are recognized.
 * No inferred speaker, content rewrite, HTML execution or semantic classification. */
function v6ReadingOrdinal(s){
 if(/^[0-9]{1,7}$/.test(s))return Number(s)||null;
 const digit="零一二三四五六七八九",u={千:1000,百:100,十:10};
 if(typeof s!=="string"||!s||s.length>12||!/^[零一二三四五六七八九十百千]+$/.test(s))return null;
 if(!/[十百千]/.test(s)){if(s.length>1&&s[0]==="零")return null;return Number([...s].map(x=>digit.indexOf(x)).join(""))||null;}
 let value=0,last=10000,pending=null,zero=false;
 for(const c of s){
  if(c==="零"){if(pending!==null||zero||value===0)return null;zero=true;continue;}
  if(digit.includes(c)){if(pending!==null)return null;pending=digit.indexOf(c);zero=false;continue;}
  const n=u[c];if(!n||n>=last||zero||pending===null&&!(value===0&&n===10))return null;
  value+=(pending===null?1:pending)*n;last=n;pending=null;
 }
 return zero?null:(value+(pending||0))||null;
}
function v6ReadingHeading(line,kind){
 const v=line.trim(),m=(kind==="conversation"?/^第\s*([0-9]{1,7}|[零一二三四五六七八九十百千]{1,12})\s*輪(?:[：: ｜|].*)?$/:kind==="chapter"?/^第\s*([0-9]{1,7}|[零一二三四五六七八九十百千]{1,12})\s*[章節卷].*$/:/$^/).exec(v);
 const n=m&&v6ReadingOrdinal(m[1]);return n&&v.length<=300?{number:n,label:v,base:(kind==="conversation"?"turn-":"chapter-")+n}:null;
}
function v6ReadingSpeaker(line,roles){
 const v=line.trim();
 if(roles.has(v))return {label:v,kind:roles.get(v),inline:false};
 // Longest exact prefix wins. The colon is required; ordinary prose is untouched.
 const labels=[...roles.keys()].sort((a,b)=>b.length-a.length||(a<b?-1:1));
 for(const label of labels){const rest=v.slice(label.length);if(v.startsWith(label)&&/^[：:]/.test(rest))return {label,kind:roles.get(label),inline:true};}
 return null;
}
function v6ReadingExactHTML(html,raw){
 if(typeof html!=="string"||typeof raw!=="string"||html.length>16*1024*1024)throw Error("V6_READING_STATIC_INPUT");
 const start='<main id="original-text">',end='</main>',at=html.indexOf(start),stop=html.indexOf(end,at+start.length);
 if(at<0||stop<0||html.indexOf(start,at+start.length)>=0||html.indexOf(end,stop+end.length)>=0)throw Error("V6_READING_STATIC_MAIN");
 const body=html.slice(at+start.length,stop),pattern=/<span class="(source-line(?: [a-z-]+)*|source-eol)"(?: id="((?:turn|chapter)-[0-9]+(?:-[0-9]+)?)")?(?: aria-hidden="true")?>([^<]*)<\/span>/g;
 let offset=0,expectedLine=true,text="",lines=0,eols=0;const ids=new Set(),counts={};
 const decode=s=>s.replace(/&(amp|lt|gt|quot|#39|#13);/g,(_,k)=>({amp:"&",lt:"<",gt:">",quot:'"', "#39":"'", "#13":"\r"})[k]);
 for(const m of body.matchAll(pattern)){
  if(m.index!==offset||expectedLine!==m[1].startsWith("source-line"))throw Error("V6_READING_STATIC_SPAN");
  offset=m.index+m[0].length;const value=decode(m[3]);
  if(expectedLine){
   if(/[\r\n]/.test(value))throw Error("V6_READING_STATIC_LINE");
   if(m[2]){if(ids.has(m[2])||!m[1].includes(" line-heading"))throw Error("V6_READING_STATIC_ANCHOR");ids.add(m[2]);}
   for(const cls of m[1].split(" ").slice(1))counts[cls]=(counts[cls]||0)+1;
   lines++;
  }else{if(m[2]||!["\r","\n","\r\n"].includes(value))throw Error("V6_READING_STATIC_EOL");eols++;}
  text+=value;expectedLine=!expectedLine;
 }
 if(offset!==body.length||expectedLine||text!==raw||lines!==eols+1)throw Error("V6_READING_STATIC_TEXT_DIFFERENCE");
 const nav=html.slice(0,at),links=[...nav.matchAll(/href="#((?:turn|chapter)-[0-9]+(?:-[0-9]+)?)"/g)].map(m=>m[1]);
 if(links.length!==ids.size||new Set(links).size!==links.length||links.some(x=>!ids.has(x)))throw Error("V6_READING_STATIC_NAV");
 return {sourceUnits:raw.length,lines,eols,anchors:ids.size,classes:counts,exactSourceText:true,staticStructureVerified:true,renderVerified:false};
}
/* V6 exact-source private reading renderer. Visual whitespace only; source and derivative remain distinct. */
function createV6Reading(){
 const REV="reading-html-v4",esc=s=>String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;").replace(/\r/g,"&#13;");
 const id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),hash=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
 function render(raw,r){
  if(typeof raw!=="string"||raw.length>2*1024*1024||/[\u0000\u0001-\u0008\u000b\u000c\u000e-\u001f]/.test(raw)||!r||!id(r.objectId)||typeof r.sourceName!=="string"||typeof r.sourceVersion!=="string"||!hash(r.sha256)||!["chapter","conversation","research","setting","character","planning","mixed"].includes(r.kind))throw Error("V6_READING_INPUT");
  const roles=r.roles||[];
  if(!Array.isArray(roles)||roles.length>32||roles.some(x=>!x||typeof x.label!=="string"||!x.label||x.label.length>40||/[\r\n]/.test(x.label)||!["user","assistant","character","other"].includes(x.kind))||new Set(roles.map(x=>x.label)).size!==roles.length)throw Error("V6_READING_ROLES");
  const roleMap=new Map(roles.map(x=>[x.label,x.kind])),pieces=raw.split(/(\r\n|\r|\n)/),outline=[],seen=new Map();let lines="",role=null;
  for(let i=0;i<pieces.length;i+=2){
   const line=pieces[i],eol=pieces[i+1]||"",v=line.trim(),heading=v6ReadingHeading(line,r.kind),speaker=r.kind==="conversation"?v6ReadingSpeaker(line,roleMap):null;
   let cls="source-line",anchor="";
   if(!v)cls+=" empty-line";
   else if(heading){
    const n=(seen.get(heading.base)||0)+1;seen.set(heading.base,n);
    const key=heading.base+(n>1?"-"+n:"");cls+=" line-heading"+(n>1?" repeated-heading":"");role=null;
    anchor=' id="'+key+'"';outline.push({number:heading.number,id:key,label:heading.label,duplicate:n>1});
   }else if(speaker){role=speaker.kind;cls+=" speaker speaker-"+role+(speaker.inline?" speaker-inline":"");}
   else if(/^\s*(?:_{3,}|[-—─]{3,}|\*{3,})\s*$/.test(line))cls+=" divider";
   else if(/^\s*#{1,6}\s+/.test(line)||/^\s*【[^】]{1,80}】\s*$/.test(line))cls+=" subsection";
   else if(r.kind==="conversation"&&role)cls+=" voice-"+role;
   lines+='<span class="'+cls+'"'+anchor+'>'+esc(line)+'</span>'+(eol?'<span class="source-eol" aria-hidden="true">'+esc(eol)+'</span>':"");
  }
  const style=':root{color-scheme:light dark}body{max-width:49rem;margin:2rem auto;padding:0 1.15rem;font:17px/1.8 "Noto Sans CJK TC","Microsoft JhengHei","PingFang TC",sans-serif;overflow-wrap:anywhere}h1{font-size:1.45rem;line-height:1.4}a{color:inherit}small{opacity:.8}nav{margin:1rem 0 1.5rem}nav a{display:inline-block;margin:.15rem .45rem .15rem 0}main{tab-size:4;white-space:pre-wrap}.source-line{display:block;min-height:1.8em;overflow-wrap:anywhere}.chapter .source-line:not(.empty-line):not(.line-heading){margin-bottom:.25em}.conversation .source-line:not(.empty-line){line-height:1.8}.research .source-line,.setting .source-line{line-height:1.7}.source-eol{display:none}.empty-line{min-height:.35em;line-height:.35em}.line-heading{font-size:1.18em;font-weight:700;margin-top:1.25em;border-bottom:1px solid #8886;padding-bottom:.22em}.subsection{font-weight:650;margin-top:.45em}.speaker{font-weight:700;margin-top:.55em;padding-left:.55em;border-inline-start:3px solid #8792a7}.speaker-inline{font-weight:400;padding-block:.15em}.speaker-user{border-color:#708dc6}.speaker-assistant,.speaker-character{border-color:#8c9e79}.voice-user{padding-inline-start:.65em}.divider{opacity:.55}.setting,.research{line-height:1.7}@media(max-width:480px){body{margin:1rem auto;font-size:16px;padding:0 .85rem}h1{font-size:1.25rem}}';
  const nav=outline.length?'<nav aria-label="章節或輪次">'+outline.map(x=>'<a href="#'+x.id+'">'+esc(x.label)+(x.duplicate?"（重複標號）":"")+'</a>').join("")+'</nav>':"";
  const html='<!doctype html><html lang="zh-Hant"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src &#39;none&#39;; style-src &#39;unsafe-inline&#39;; base-uri &#39;none&#39;; form-action &#39;none&#39;"><title>'+esc(r.sourceName)+'</title><style>'+style+'</style></head><body class="'+r.kind+'"><header><h1>'+esc(r.sourceName)+'</h1><p>私人衍生閱讀版｜<a href="https://drive.google.com/open?id='+r.objectId+'">原件</a><br><small>來源版本：'+esc(r.sourceVersion)+'｜SHA256：'+r.sha256+'。視覺空白已調整；精確複製請使用原件。</small></p></header>'+nav+'<main id="original-text">'+lines+'</main></body></html>';
  return {revision:REV,html,outline,sourceUnits:raw.length,authority:"DERIVED_ONLY",staticAudit:v6ReadingExactHTML(html,raw),renderVerified:false};
 }
 function existing(expected,actual){
  if(!expected||!actual||!hash(expected.sha256)||!id(expected.objectId)||typeof expected.destinationVersion!=="string")return "READING_RECEIPT_REVIEW";
  if(actual.objectId!==expected.objectId||actual.version!==expected.destinationVersion||actual.sha256!==expected.sha256||actual.parentId!==expected.folderId||actual.ownerOnly!==true)return "READING_HUMAN_EDIT_OR_LOCATION_REVIEW";
  return "READING_BYTES_AT_VERIFIED_OBJECT";
 }
 function fromStage(io,b,s,profile,codec){
  const out=(status,extra={})=>({status,overall:"PARTIAL",authority:"DERIVED_ONLY",...extra});
  if(!b||b.scope!=="PRIVATE_ISOLATED"||b.approved!==true||!id(b.folderId)||!id(b.writerId)||!s||s.status!=="PRIVATE_VERIFIED"||s.authority!=="PRIVATE_STAGE_ONLY"||s.privateParent!==b.folderId||!hash(s.key)||!hash(s.sha256)||!id(s.objectId)||!id(s.sourceId)||!/^\d+$/.test(s.sourceVersion||"")||!/^\d+$/.test(s.destinationVersion||"")||!Number.isSafeInteger(s.bytes)||s.bytes<0||s.bytes>2*1024*1024||!["RAW","NATIVE_TEXT"].includes(s.representation)||!["text/plain","text/markdown","application/json"].includes(s.mime))return out("READING_STAGE_REVIEW");
  if(!profile||typeof profile.kind!=="string"||!codec||typeof codec.decode!=="function"||typeof codec.encode!=="function")return out("READING_PROFILE_REQUIRED");
  return io.lock(()=>{
   if(!io.checkBinding(b))return out("READING_PRIVATE_BINDING_REVIEW");
   const ctl=io.control(s.sourceId,b),m=io.meta(s.sourceId),j=io.getJournal(s.key);
   if(!ctl||ctl.privateApproved!==true||!m||m.id!==s.sourceId||m.version!==s.sourceVersion||m.trashed!==false||!j||j.status!=="PRIVATE_VERIFIED"||j.key!==s.key||j.sourceId!==s.sourceId||j.sourceVersion!==s.sourceVersion||j.representation!==s.representation||j.objectId!==s.objectId||j.destinationVersion!==s.destinationVersion||j.sha256!==s.sha256||j.bytes!==s.bytes||j.path!==s.proposedPath||j.mime!==s.mime)return out("READING_CURRENT_SOURCE_OR_RECEIPT_REVIEW");
   const raw=io.readPrivate(s.objectId,b),d=raw&&raw.meta;
   if(!d||d.id!==s.objectId||d.version!==s.destinationVersion||d.name!==j.name||d.mime!==s.mime||d.trashed!==false||d.ownedByMe!==true||d.shared!==false||d.driveId||!Array.isArray(d.parents)||d.parents.length!==1||d.parents[0]!==b.folderId||!d.appProperties||d.appProperties.novelV6Writer!==b.writerId||d.appProperties.novelV6Intent!==s.key||!raw.bytes||raw.bytes.length!==s.bytes||io.digestBytes(raw.bytes)!==s.sha256)return out("READING_PRIVATE_OBJECT_REVIEW");
   const text=codec.decode(raw.bytes);
   if(typeof text!=="string"||io.digestBytes(codec.encode(text))!==s.sha256)return out("READING_ENCODING_REVIEW");
   const latest=io.meta(s.sourceId),fresh=io.control(s.sourceId,b);
   if(!latest||latest.id!==m.id||latest.version!==m.version||latest.name!==m.name||latest.trashed!==false||!fresh||fresh.privateApproved!==true||fresh.revision!==ctl.revision||!io.checkBinding(b))return out("READING_SOURCE_CHANGED");
   const rendered=render(text,{objectId:s.objectId,sourceName:m.name,sourceVersion:s.sourceVersion,sha256:s.sha256,kind:profile.kind,roles:profile.roles||[]});
   return out("READING_CANDIDATE_FROM_VERIFIED_STAGE",{sourceId:s.sourceId,sourceVersion:s.sourceVersion,sourceStageId:s.objectId,sourceStageVersion:s.destinationVersion,sourceSha256:s.sha256,representation:s.representation,rendered,persisted:false});
  });
 }
 return {render,existing,fromStage,REV};
}

function testV6Reading(make){
 const R=make(),tests=[],ok=(n,v)=>{if(!v)throw Error(n);tests.push(n)},r={objectId:"raw",sourceName:"測試",sourceVersion:"7",sha256:"a".repeat(64),kind:"conversation",roles:[{label:"你",kind:"user"},{label:"莉雅",kind:"character"}]};
 const raw="\ufeff第 1 輪\r\n你\r\n<script>假文字</script>\r\n\r\n莉雅\r\n【內心】\r\n第 2 輪\n你\n  原文\t♡";
 const x=R.render(raw,r);
 ok("numbered turns and exact explicit speaker labels",x.outline.length===2&&x.html.includes('id="turn-2"')&&x.html.includes("speaker-user")&&x.html.includes("speaker-character"));
 ok("untrusted text escaped, CR references preserved",!x.html.includes("<script>")&&x.html.includes("&lt;script&gt;")&&x.html.includes("&#13;")&&x.sourceUnits===raw.length);
 ok("derivative not yet visually verified",x.authority==="DERIVED_ONLY"&&x.renderVerified===false);
 ok("duplicate turn gets distinct anchors rather than losing navigation",R.render("第 1 輪\n第 1 輪",r).outline.map(x=>x.id).join(",")==="turn-1,turn-1-2");
 ok("human edit never treated as reusable exact edition",R.existing({objectId:"view",destinationVersion:"1",sha256:r.sha256,folderId:"folder"},{objectId:"view",version:"2",sha256:r.sha256,parentId:"folder",ownerOnly:true})==="READING_HUMAN_EDIT_OR_LOCATION_REVIEW");
 ok("same stored bytes and location reusable",R.existing({objectId:"view",destinationVersion:"1",sha256:r.sha256,folderId:"folder"},{objectId:"view",version:"1",sha256:r.sha256,parentId:"folder",ownerOnly:true})==="READING_BYTES_AT_VERIFIED_OBJECT");
 const b={folderId:"private",writerId:"writer",scope:"PRIVATE_ISOLATED",approved:true},s={status:"PRIVATE_VERIFIED",authority:"PRIVATE_STAGE_ONLY",privateParent:"private",key:"b".repeat(64),sha256:r.sha256,objectId:"view",sourceId:"raw",sourceVersion:"7",destinationVersion:"1",bytes:1,representation:"RAW",mime:"text/plain",proposedPath:"小說/作品/原稿.txt"};
 const j={...s,path:s.proposedPath,name:"raw-stage"},m={id:"raw",name:"原稿",version:"7",trashed:false},d={id:"view",version:"1",name:j.name,mime:s.mime,trashed:false,ownedByMe:true,shared:false,parents:["private"],appProperties:{novelV6Writer:"writer",novelV6Intent:s.key}};
 const io={lock:fn=>fn(),checkBinding:()=>true,control:()=>({privateApproved:true,revision:1}),meta:()=>m,getJournal:()=>j,readPrivate:()=>({meta:d,bytes:[65]}),digestBytes:bytes=>bytes[0]===65&&bytes.length===1?s.sha256:"c".repeat(64)},codec={decode:()=> "A",encode:()=>[65]},profile={kind:"conversation",roles:[]};
 const z=R.fromStage(io,b,s,profile,codec);
 ok("reading from exact current stage remains an unpersisted derivative",z.status==="READING_CANDIDATE_FROM_VERIFIED_STAGE"&&z.sourceStageId==="view"&&z.persisted===false&&z.rendered.sourceUnits===1);
 ok("human edit of source stage blocks derivative",R.fromStage({...io,readPrivate:()=>({meta:{...d,version:"2"},bytes:[65]})},b,s,profile,codec).status==="READING_PRIVATE_OBJECT_REVIEW");
 ok("UTF8 round trip required",R.fromStage(io,b,s,profile,{...codec,encode:()=>[66]}).status==="READING_ENCODING_REVIEW");
 ok("unclassified private source cannot become a routed reading candidate",R.fromStage(io,b,{...s,authority:"PRIVATE_UNCLASSIFIED_ONLY"},profile,codec).status==="READING_STAGE_REVIEW");
 return tests;
}

/* GitHub repository-native Markdown reading, separate from private HTML. */
function createV6GithubReading(){
 const REV="github-reading-md-v2",MAX=400*1024,PAGE=300*1024,MAX_PAGES=48;
 const pathOk=p=>typeof p==="string"&&p.length<=1600&&p.startsWith("小說/")&&p.split("/").length>=3&&p.split("/").every(x=>x&&x!=="."&&x!==".."&&!x.startsWith(".")&&!/[\\\u0000-\u001f\u007f]/.test(x))&&!/(?:^|\/)(?:AGENTS\.md|tools|99_歷史版本|歷史版本[^/]*|待審原件|核驗清冊|[^/]*衍生閱讀[^/]*)(?:\/|$)/i.test(p);
 function targetPath(p){if(!pathOk(p)||!/\.(txt|md|markdown)$/i.test(p))return null;const i=p.lastIndexOf("/");return /\.(md|markdown)$/i.test(p)?p:p.slice(0,i)+"/衍生閱讀/"+p.slice(i+1)+".md";}
 // ASCII punctuation is escaped by entities, preventing source text from
 // becoming raw HTML, headings, task lists, links or image embeds.
 const literal=s=>String(s).replace(/[!-/:-@[-`{-~]/g,c=>"&#"+c.charCodeAt(0)+";");
 const rel=p=>p.split("/").map(encodeURIComponent).join("/");
 function number(s){
  if(/^[0-9]{1,7}$/.test(s))return Number(s)||null;
  const digits="零一二三四五六七八九",m=/^(?:(一|二|三|四|五|六|七|八|九)?千)?(?:(一|二|三|四|五|六|七|八|九)?百)?(?:(一|二|三|四|五|六|七|八|九)?十)?([一二三四五六七八九])?$/.exec(s.replace(/零/g,""));
  if(!m||!s||!/[一二三四五六七八九十百千]/.test(s))return null;
  let n=0;for(const [i,u] of [[1,1000],[2,100],[3,10]])if(s.includes(u===1000?"千":u===100?"百":"十"))n+=(m[i]?digits.indexOf(m[i]):1)*u;
  return (n+(m[4]?digits.indexOf(m[4]):0))||null;
 }
 function chapterNumber(name){
  const m=/^(?:第\s*([0-9]{1,7}|[零一二三四五六七八九十百千]{1,12})\s*章|([0-9]{1,7})[_ -])/.exec(name);
  return m?number(m[1]||m[2]):null;
 }
 function render(raw,p){
  const target=targetPath(p&&p.sourcePath);
  if(!target||target===p.sourcePath||typeof raw!=="string"||raw.length>2*1024*1024||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(raw)||!["chapter","conversation","setting","character","research","planning","mixed"].includes(p.kind)||!/^[a-f0-9]{40}$/.test(p.sourceBlob||"")||!/^[a-f0-9]{64}$/.test(p.sourceSha256||""))throw Error("V6_GITHUB_READING_INPUT");
  const roles=p.roles||[];
  if(!Array.isArray(roles)||roles.length>32||roles.some(x=>typeof x!=="string"||!x.trim()||x.length>80||/[\r\n]/.test(x))||new Set(roles).size!==roles.length)throw Error("V6_GITHUB_READING_ROLES");
  const role=new Map(roles.map(x=>[x,"other"])),lines=raw.replace(/^\ufeff/,"").split(/\r\n|\r|\n/),body=[],outline=[],seen=new Map();let gap=false;
  const block=s=>{if(body.length&&body[body.length-1]!=="")body.push("");body.push(s,"");gap=false;};
  for(const l of lines){
   const v=l.trim();if(!v){gap=true;continue;}
   const heading=v6ReadingHeading(l,p.kind),n=heading?.number,speaker=p.kind==="conversation"?v6ReadingSpeaker(l,role):null;
   if(n&&v.length<=300){const base=(p.kind==="conversation"?"turn-":"chapter-")+n,count=(seen.get(base)||0)+1;seen.set(base,count);const id="v6-"+base+(count>1?"-"+count:"");outline.push({number:n,id,label:v,duplicate:count>1});block('<a name="'+id+'"></a>\n\n## '+literal(v));}
   else if(speaker){if(!speaker.inline)block("**"+literal(v)+"**");else{const at=l.indexOf(speaker.label),end=at+speaker.label.length+1;if(l.length>16000)block(literal(l));else block(literal(l.slice(0,at))+"**"+literal(l.slice(at,end))+"**"+literal(l.slice(end)));}}
   else if(/^【[^】]{1,80}】$/.test(v))block("**"+literal(v)+"**");
   else if(/^(?:_{3,}|[-—─]{3,}|\*{3,})$/.test(v))block(literal(v));
   else {if(gap&&body.length&&body[body.length-1]!=="")body.push("");body.push(literal(l.replace(/^[ \t]+/,s=>s.replace(/ /g,"\u00a0").replace(/\t/g,"\u00a0\u00a0\u00a0\u00a0")))+"  ");gap=false;}
  }
  const nav=outline.length?"## 目錄\n\n"+outline.map(x=>"- ["+literal(x.label)+(x.duplicate?"（重複標號）":"")+"](#"+x.id+")").join("\n")+"\n\n---\n\n":"";
  const name=p.sourcePath.split("/").pop(),markdown="# "+literal(name.replace(/\.txt$/i,""))+"\n\n> 衍生閱讀版｜[原始 TXT](../"+rel(name)+")｜來源 Git blob："+p.sourceBlob+"\n> 原稿保留；本版只調整閱讀呈現，並非正式版本選擇。\n\n"+nav+body.join("\n")+"\n";
  return {revision:REV,sourcePath:p.sourcePath,path:target,sourceBlob:p.sourceBlob,sourceSha256:p.sourceSha256,markdown,outline,body,sourceUnits:raw.length,authority:"DERIVED_ONLY",renderVerified:false,maxBytes:MAX};
 }
 function index(entries,scope){
  if(!Array.isArray(entries)||entries.length>500||!scope||!pathOk(scope.folder+"/index.txt"))throw Error("V6_GITHUB_READING_INDEX");
  const keys=new Set(),items=entries.map(x=>{
   if(!x||x.verified!==true||!pathOk(x.sourcePath)||x.sourcePath.slice(0,x.sourcePath.lastIndexOf("/"))!==scope.folder||x.path!==targetPath(x.sourcePath)||!["chapter","conversation","setting","character","research","planning","mixed"].includes(x.kind)||typeof x.label!=="string"||/[\r\n]/.test(x.label)||keys.has(x.path)||x.chapter!==null&&(!Number.isSafeInteger(x.chapter)||x.chapter<1))throw Error("V6_GITHUB_READING_INDEX_ENTRY");
   keys.add(x.path);return x;
  }).sort((a,b)=>(a.chapter??Number.MAX_SAFE_INTEGER)-(b.chapter??Number.MAX_SAFE_INTEGER)||(a.path<b.path?-1:a.path>b.path?1:0));
  const counts=new Map();for(const x of items)if(x.chapter!==null)counts.set(x.chapter,(counts.get(x.chapter)||0)+1);
  return {path:scope.folder+"/衍生閱讀/00_閱讀目錄.md",markdown:"# 閱讀目錄\n\n> 已核驗的閱讀入口，非 Canon 選擇；範圍僅限此目錄。\n\n"+items.map(x=>"- ["+literal(x.label)+"]("+rel("../"+x.path.slice(scope.folder.length+1))+")"+(counts.get(x.chapter)>1?"（同章異版）":"")).join("\n")+"\n",entries:items.length,authority:"DERIVED_ONLY",renderVerified:false};
 }
 function volumePath(sourcePath,generation,n){
  const target=targetPath(sourcePath);
  if(!target||target===sourcePath||!/^[a-f0-9]{64}$/.test(generation||"")||!Number.isSafeInteger(n)||n<1||n>MAX_PAGES)return null;
  return target.slice(0,-3)+".vol-"+generation+"-"+String(n).padStart(3,"0")+".md";
 }
 function folderIndexPath(folder){return typeof folder==="string"&&pathOk(folder+"/index.txt")?folder+"/衍生閱讀/00_閱讀目錄.md":null;}
 function paginate(r,generation,encode){
  if(!r||r.path!==targetPath(r.sourcePath)||!Array.isArray(r.body)||typeof encode!=="function"||!volumePath(r.sourcePath,generation,1))throw Error("V6_READING_PAGE_INPUT");
  const bytes=s=>{let n=0;for(const c of s){const v=c.codePointAt(0);n+=v<128?1:v<2048?2:v<65536?3:4;}return n;},basename=p=>p.split("/").pop(),link=p=>rel(basename(p)),name=basename(r.sourcePath),heading="# "+literal(name.replace(/\.txt$/i,"")),entry=r.path;
  if(bytes(r.markdown)<=MAX)return {entry:{path:entry,markdown:r.markdown},parts:[],outline:r.outline};
  const chunks=[];let current=[],used=0;
  const limit=PAGE-8192;
  function flush(){if(current.length){chunks.push(current.join("\n"));current=[];used=0;if(chunks.length>MAX_PAGES)throw Error("V6_READING_PAGE_LIMIT");}}
  function append(line){const n=bytes(line)+1;if(n>limit)throw Error("V6_READING_PAGE_LINE");if(used+n>limit)flush();current.push(line);used+=n;}
  for(const line of r.body){
   if(bytes(line)+1<=limit){append(line);continue;}
   // Only ordinary escaped prose may be split inside a line. Never cut an
   // HTML entity, surrogate pair, generated heading or link.
   if(line.startsWith("<a ")||line.startsWith("**"))throw Error("V6_READING_PAGE_MARKUP_LIMIT");
   let piece="",count=0;
   for(const token of line.match(/&#[0-9]+;|[\s\S]/gu)||[]){
    const n=bytes(token);
    if(count+n>limit-64){append(piece+"  ");piece="";count=0;}
    piece+=token;count+=n;
   }
   if(piece)append(piece);
  }
  flush();
  if(!chunks.length||chunks.length>MAX_PAGES)throw Error("V6_READING_PAGE_LIMIT");
  const parts=chunks.map((body,i)=>{
   const n=i+1,path=volumePath(r.sourcePath,generation,n),nav=[n>1?"[上一卷]("+link(volumePath(r.sourcePath,generation,n-1))+")":null,"[固定閱讀入口]("+link(entry)+")",n<chunks.length?"[下一卷]("+link(volumePath(r.sourcePath,generation,n+1))+")":null].filter(Boolean).join(" ｜ ");
   const markdown=heading+"｜第 "+n+" / "+chunks.length+" 卷\n\n> 衍生閱讀版｜[原始 TXT](../"+rel(name)+")｜來源 Git blob："+r.sourceBlob+"\n\n"+nav+"\n\n---\n\n"+body+"\n\n---\n\n"+nav+"\n";
   if(bytes(markdown)>PAGE||encode(markdown).length>PAGE)throw Error("V6_READING_PAGE_SIZE");
   return {path,markdown};
  });
  const locations=new Map();
  for(let i=0;i<chunks.length;i++)for(const m of chunks[i].matchAll(/<a name="(v6-(?:turn|chapter)-[0-9]+(?:-[0-9]+)?)"><\/a>/g))locations.set(m[1],i);
  const volumeList=parts.map((p,i)=>"- [第 "+(i+1)+" 卷]("+link(p.path)+")").join("\n");
  const outline=r.outline.map(x=>{const i=locations.get(x.id);if(i===undefined)throw Error("V6_READING_PAGE_ANCHOR");return {...x,part:i+1,path:parts[i].path};});
  const base=heading+"\n\n> 衍生閱讀版｜[原始 TXT](../"+rel(name)+")｜來源 Git blob："+r.sourceBlob+"\n> 此為固定閱讀入口；原稿保留，分卷不代表正式版本選擇。\n\n## 分卷\n\n"+volumeList+"\n";
  const nav=outline.length?"\n## 章節／對話目錄\n\n"+outline.map(x=>"- ["+literal(x.label)+(x.duplicate?"（重複標號）":"")+"]("+link(x.path)+"#"+x.id+")").join("\n")+"\n":"";
  const markdown=bytes(base+nav)<=MAX?base+nav:base+"\n章節標題保留於各分卷內。\n";
  if(bytes(markdown)>MAX)throw Error("V6_READING_ENTRY_SIZE");
  return {entry:{path:entry,markdown},parts,outline};
 }
 return {REV,MAX,PAGE,MAX_PAGES,targetPath,render,index,volumePath,folderIndexPath,paginate,chapterNumber};
}

function testV6GithubReading(make){
 const R=make(),out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},p={sourcePath:"小說/測試/對話.txt",sourceBlob:"a".repeat(40),sourceSha256:"b".repeat(64),kind:"conversation",roles:["你","莉雅","系統／AI 回覆"]};
 const raw="\ufeff第 36 輪\r\n你\r\n第一句。\r\n\r\n\r\n莉雅\r\n<script>假文字</script>\r\n第 三十七 輪\n系統／AI 回覆\n![圖](https://invalid.test/pixel)\n第 37 輪\n  原稿 *星號*";
 const x=R.render(raw,p);
 ok("stable sibling derivative without source collision",x.path==="小說/測試/衍生閱讀/對話.txt.md"&&R.targetPath("小說/測試/對話.md")==="小說/測試/對話.md");
 ok("37 Arabic and Chinese turns, duplicate anchors separate",x.outline.map(v=>v.id).join(",")==="v6-turn-36,v6-turn-37,v6-turn-37-2");
 ok("explicit speakers and stable links",x.markdown.includes("**莉雅**")&&x.markdown.includes("**系統／AI 回覆**")&&x.markdown.includes("(#v6-turn-37)"));
 ok("source raw HTML or Markdown image never becomes markup",!x.markdown.includes("<script>")&&!x.markdown.includes("![圖](")&&x.markdown.includes("&#60;script&#62;"));
 ok("no private Drive metadata, no raw edit",!x.markdown.includes("drive.google.com")&&x.sourceUnits===raw.length&&x.authority==="DERIVED_ONLY");
 ok("same path after new turn",R.render(raw+"\n第38輪\n新內容", {...p,sourceBlob:"c".repeat(40)}).path===x.path);
 ok("existing Markdown read directly; derivative namespace not source",R.targetPath(x.path)===null&&R.targetPath("小說/測試/資料.markdown")==="小說/測試/資料.markdown");
 const q={sourcePath:"小說/測試/002.txt",path:"小說/測試/衍生閱讀/002.txt.md",verified:true,chapter:2,kind:"chapter",label:"第2章"};
 const ix=R.index([{...q,sourcePath:"小說/測試/010.txt",path:"小說/測試/衍生閱讀/010.txt.md",chapter:10,label:"第10章"},q],{folder:"小說/測試"});
 ok("relative index sorted numerically",ix.markdown.indexOf("第2章")<ix.markdown.indexOf("第10章")&&ix.entries===2);
 return out;
}

function createV6GithubReadingPublisher(R){
 const out=(status,extra={})=>({status,authority:"DERIVED_ONLY",overall:"PARTIAL",renderVerified:false,...extra}),h40=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x),h64=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
 function descriptor(env,part){const bytes=env.encode(part.markdown),sha256=env.digestBytes(bytes),blob=env.writer.gitBlob(bytes);if(!h64(sha256)||!h40(blob)||bytes.length<1||bytes.length>R.MAX)throw Error("V6_GIT_READING_DIGEST");return {path:part.path,bytes,sha256,blob};}
 function matches(actual,d){return !!(actual&&actual.path===d.path&&actual.blob===d.blob&&(typeof actual.bytes==="number"?actual.bytes===d.bytes.length:actual.bytes.length===d.bytes.length)&&(!actual.sha256||actual.sha256===d.sha256));}
 function publish(env,head,d,meta,old,current,allowUpdate){
  const j=env.journal,w=env.writer,same=(x,y)=>env.canonical(x)===env.canonical(y),path=d.path,prior=w.readAt(head,path);
  function verified(actual,intent){return matches(actual,d)&&actual.sha256===d.sha256&&h40(actual.commit)&&j.saveGitReading({...intent,phase:"VERIFIED",commit:actual.commit},intent)===true;}
  if(old&&old.phase==="PENDING"){
   if(old.sourcePath!==meta.sourcePath||old.sourceBlob!==meta.sourceBlob||old.desiredBlob!==d.blob||old.sha256!==d.sha256||old.bytes!==d.bytes.length)return out("GIT_READING_PENDING_OTHER_VERSION",{path});
   if(matches(prior,d)&&current())return verified(prior,old)?out("GIT_READING_RECOVERED",{path,blob:d.blob}):out("GIT_READING_READBACK_REVIEW",{path});
   // Only the original unchanged CAS head and exact prior state permit
   // retrying an intent whose write never took effect. Never rebase it.
   if(head!==old.expectedHead||!current()||(old.previousBlob===null?prior!==null||w.pathHasHistory(path):!prior||prior.blob!==old.previousBlob||!allowUpdate||meta.volume))return out("GIT_READING_PENDING_REVIEW",{path});
   const guard=()=>same(j.getGitReading(path),old)&&w.head()===head&&current();
   if(!guard())return out("GIT_READING_PENDING_REVIEW",{path});
   const req={path,expectedHead:head,sha256:d.sha256,bytes:d.bytes,mime:"text/markdown"},actual=prior?w.updateOnly({...req,expectedBlob:prior.blob},guard):w.createOnly({...req,expectedAbsent:true},guard);
   if(!verified(actual,old))return out("GIT_READING_READBACK_REVIEW",{path});
   return out(current()?"GIT_READING_BYTES_VERIFIED":"GIT_READING_HISTORICAL_ONLY",{path,blob:d.blob});
  }
  if(old&&(old.phase!=="VERIFIED"||old.kind!==meta.kind||old.sourcePath!==meta.sourcePath||!prior||prior.blob!==old.desiredBlob||prior.sha256!==old.sha256))return out("GIT_READING_HUMAN_EDIT_OR_MISSING",{path});
  if(old&&prior.blob===d.blob)return current()?out("GIT_READING_CURRENT",{path,blob:d.blob}):out("GIT_READING_SOURCE_CHANGED",{path});
  if(!old&&(prior||w.pathHasHistory(path)))return out("GIT_READING_UNMANAGED_PATH",{path});
  if(old&&(!allowUpdate||meta.volume))return out("GIT_READING_UPDATE_REVIEW",{path});
  const intent={kind:meta.kind,authority:"DERIVED_ONLY",phase:"PENDING",sourcePath:meta.sourcePath,path,sourceBlob:meta.sourceBlob,desiredBlob:d.blob,sha256:d.sha256,bytes:d.bytes.length,expectedHead:head,previousBlob:prior?prior.blob:null,...(meta.volume?{volume:meta.volume}:{}),...(meta.volumeRefs?.length?{volumeRefs:meta.volumeRefs}:{})};
  if(w.head()!==head||!current())return out("GIT_READING_SOURCE_CHANGED",{path});
  j.saveGitReading(intent,old);
  const guard=()=>same(j.getGitReading(path),intent)&&w.head()===head&&current();
  if(!guard())return out("GIT_READING_PENDING_REVIEW",{path});
  const req={path,expectedHead:head,sha256:d.sha256,bytes:d.bytes,mime:"text/markdown"},actual=prior?w.updateOnly({...req,expectedBlob:prior.blob},guard):w.createOnly({...req,expectedAbsent:true},guard);
  if(!verified(actual,intent))return out("GIT_READING_READBACK_REVIEW",{path});
  return out(current()?"GIT_READING_BYTES_VERIFIED":"GIT_READING_HISTORICAL_ONLY",{path,blob:d.blob});
 }
 function step(env,sourcePath){
  const path=R.targetPath(sourcePath);if(!path)return out("GIT_READING_PATH_REVIEW");if(path===sourcePath)return out("GIT_READING_NATIVE_MARKDOWN",{path});
  return env.journal.lock(()=>{
   const j=env.journal,w=env.writer,head=w.head(),source=w.readAt(head,sourcePath),same=(x,y)=>env.canonical(x)===env.canonical(y);
   if(!source||source.path!==sourcePath||source.commit!==head||!h40(source.blob)||!h64(source.sha256)||!source.bytes)return out("GIT_READING_SOURCE_MISSING");
   const p=env.profile(sourcePath);
   if(!p||p.repository!=="Secileya/Novel"||p.branch!=="main"||p.sourcePath!==sourcePath||p.path!==path||p.publicDerivativeApproved!==true||p.ownerApproved!==true||!Number.isSafeInteger(p.revision)||p.revision<1||p.sourceAlreadyPublic!==true||p.claimReserved!==true)return out("GIT_READING_POLICY_REQUIRED");
   const raw=env.decode(source.bytes);if(typeof raw!=="string"||env.digestBytes(env.encode(raw))!==source.sha256)return out("GIT_READING_ENCODING_REVIEW");
   const r=R.render(raw,{sourcePath,sourceBlob:source.blob,sourceSha256:source.sha256,kind:p.kind,roles:p.roles||[]}),generation=env.digestBytes(env.encode(env.canonical(["github-reading-pages-v1",R.REV,source.blob,p.kind,p.roles||[]]))),plan=R.paginate(r,generation,env.encode);
   const parts=plan.parts.map(q=>descriptor(env,q)),entry=descriptor(env,plan.entry),meta={kind:"GITHUB_READING_STATE",sourcePath,sourceBlob:source.blob};
   const inspect=(h,p)=>typeof w.inspectAt==="function"?w.inspectAt(h,p):w.readAt(h,p);
   const current=()=>{if(!same(p,env.profile(sourcePath)))return false;const h=w.head(),s=inspect(h,sourcePath);return !!(s&&s.blob===source.blob&&s.path===sourcePath&&w.head()===h);};
   const paths=[...parts.map(q=>q.path),path],states=typeof j.getGitReadingMany==="function"?j.getGitReadingMany(paths):paths.map(q=>j.getGitReading(q));
   const old=states[states.length-1],prior=inspect(head,path);
   // Refuse volume publication if stable entry is unmanaged or manually edited.
   if(old&&old.phase==="VERIFIED"&&(!prior||prior.blob!==old.desiredBlob))return out("GIT_READING_HUMAN_EDIT_OR_MISSING",{path});
   if(!old&&(prior||w.pathHasHistory(path)))return out("GIT_READING_UNMANAGED_PATH",{path});
   if(old&&old.phase==="VERIFIED"&&old.desiredBlob!==entry.blob&&p.managedUpdateApproved!==true)return out("GIT_READING_UPDATE_REVIEW",{path});
   if(old&&old.phase==="PENDING"&&(old.sourceBlob!==source.blob||old.desiredBlob!==entry.blob))return out("GIT_READING_PENDING_OTHER_VERSION",{path});
   for(let i=0;i<parts.length;i++){
    const d=parts[i],st=states[i],actual=inspect(head,d.path);
    if(st?.phase==="VERIFIED"){
     if(st.sourcePath!==sourcePath||st.sourceBlob!==source.blob||st.desiredBlob!==d.blob||st.sha256!==d.sha256||st.bytes!==d.bytes.length||!matches(actual,d))return out("GIT_READING_VOLUME_REVIEW",{path,part:i+1});
     continue;
    }
    const v=publish(env,head,d,{...meta,volume:{generation,number:i+1}},st,current,false);
    return ["GIT_READING_BYTES_VERIFIED","GIT_READING_RECOVERED","GIT_READING_CURRENT"].includes(v.status)?out("GIT_READING_VOLUME_PROGRESS",{path,part:i+1,total:parts.length}):v;
   }
   const refs=parts.map(d=>({path:d.path,generation,blob:d.blob,sha256:d.sha256,bytes:d.bytes.length}));
   // Recheck every immutable part at the same current head before switching
   // the stable entry. No incomplete generation is linked.
   const ready=()=>{if(!current())return false;const h=w.head();return parts.every(d=>matches(inspect(h,d.path),d))&&w.head()===h;};
   const result=publish(env,head,entry,{...meta,volumeRefs:refs},old,ready,p.managedUpdateApproved===true);
   return {...result,outline:plan.outline,volumes:parts.length};
  });
 }
 function indexStep(env,folder){
  const path=R.folderIndexPath(folder);if(!path)return out("GIT_READING_INDEX_PATH_REVIEW");
  return env.journal.lock(()=>{
   const j=env.journal,w=env.writer,p=env.indexProfile(folder);
   if(!p||p.folder!==folder||p.path!==path||p.ownerApproved!==true||p.publicDerivativeApproved!==true||!Array.isArray(p.rules)||p.rules.length>500)return out("GIT_READING_INDEX_POLICY_REQUIRED");
   const head=w.head(),tree=env.treeAt(head),by=new Map();
   if(!tree||tree.truncated!==false||!Array.isArray(tree.tree)||tree.tree.length>100000)throw Error("V6_READING_INDEX_TREE");
   for(const x of tree.tree){if(!x||typeof x.path!=="string"||by.has(x.path))throw Error("V6_READING_INDEX_TREE_ENTRY");by.set(x.path,x);}
   const rules=p.rules.filter(x=>x.publicDerivativeApproved===true),paths=rules.map(x=>x.path),states=j.getGitReadingMany([...paths,path]),old=states.at(-1),entries=[];
   const regular=(e,b)=>e&&e.type==="blob"&&e.mode==="100644"&&e.sha===b;
   for(let i=0;i<rules.length;i++){
    const x=rules[i],st=states[i],src=by.get(x.sourcePath),dst=by.get(x.path);
    if(!st||st.kind!=="GITHUB_READING_STATE"||st.phase!=="VERIFIED"||st.sourcePath!==x.sourcePath||!regular(src,st.sourceBlob)||!regular(dst,st.desiredBlob)||dst.size!==st.bytes)continue;
    if(st.volumeRefs&&!st.volumeRefs.every(v=>regular(by.get(v.path),v.blob)&&by.get(v.path).size===v.bytes))continue;
    const label=x.sourcePath.split("/").pop().replace(/\.txt$/i,"");
    entries.push({sourcePath:x.sourcePath,path:x.path,verified:true,chapter:x.kind==="chapter"?R.chapterNumber(label):null,kind:x.kind,label});
   }
   const plan=R.index(entries,{folder}),d=descriptor(env,plan),meta={kind:"GITHUB_READING_INDEX_STATE",sourcePath:folder,sourceBlob:d.blob};
   const current=()=>env.canonical(p)===env.canonical(env.indexProfile(folder))&&w.head()===head;
   // publish() needs a post-commit current check too; on our own write the
   // source tree is unchanged, so distinguish the exact catalog output.
   const stable=()=>{if(env.canonical(p)!==env.canonical(env.indexProfile(folder)))return false;const h=w.head();if(h===head)return true;const t=env.treeAt(h);if(!t||t.truncated!==false)return false;const m=new Map(t.tree.map(x=>[x.path,x]));return rules.every(x=>env.canonical(by.get(x.sourcePath)||null)===env.canonical(m.get(x.sourcePath)||null)&&env.canonical(by.get(x.path)||null)===env.canonical(m.get(x.path)||null))&&rules.every((x,i)=>!states[i]?.volumeRefs||states[i].volumeRefs.every(v=>env.canonical(by.get(v.path)||null)===env.canonical(m.get(v.path)||null)))&&w.head()===h;};
   if(!current())return out("GIT_READING_INDEX_SOURCE_CHANGED",{path});
   const result=publish(env,head,d,meta,old,stable,p.managedUpdateApproved===true);
   return {...result,index:true,entries:entries.length,approved:rules.length};
  });
 }
 return {step,indexStep};
}

function testV6GithubReadingPublisher(make,reader){
 const R=reader(),E=make(R),out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},hash=(s,n)=>{let h=2166136261;for(const x of JSON.stringify(s))h=Math.imul(h^x.charCodeAt(0),16777619);return (h>>>0).toString(16).padStart(8,"0").repeat(n/8);},sourcePath="小說/測試/對話.txt",path=R.targetPath(sourcePath);
 function fixture(){
  const f={raw:"第36輪\n你\n正文",head:"a".repeat(40),target:null,state:null,writes:0,allowed:true,history:false},encode=s=>Array.from(s).map(c=>c.codePointAt(0)),digestBytes=x=>hash(x,64),blob=x=>hash(x,40),canonical=x=>JSON.stringify(x),profile=()=>({repository:"Secileya/Novel",branch:"main",sourcePath,path,sourceAlreadyPublic:true,claimReserved:true,publicDerivativeApproved:f.allowed,ownerApproved:true,managedUpdateApproved:true,revision:1,kind:"conversation",roles:["你"]});
  const w={head:()=>f.head,readAt:(head,p)=>p===sourcePath?{path:p,commit:head,bytes:encode(f.raw),sha256:digestBytes(encode(f.raw)),blob:blob(encode(f.raw))}:f.target&&{...f.target,commit:head},pathHasHistory:()=>f.history,gitBlob:blob};
  function write(x,g){if(!g())throw Error("guard");f.writes++;f.head=hash(f.writes,40);f.target={path,bytes:x.bytes,sha256:x.sha256,blob:blob(x.bytes)};return {...f.target,commit:f.head};}w.createOnly=write;w.updateOnly=write;
  const journal={lock:fn=>fn(),getGitReading:()=>f.state,saveGitReading:(n,o)=>{if(canonical(o)!==canonical(f.state))throw Error("cas");f.state=n;return true;}};
  f.env={writer:w,journal,profile,canonical,encode,decode:b=>String.fromCodePoint(...b),digestBytes};f.step=()=>E.step(f.env,sourcePath);return f;
 }
 let f=fixture();ok("first published original yields fixed derived path",f.step().status==="GIT_READING_BYTES_VERIFIED"&&f.writes===1);
 ok("unchanged original no repeat write",f.step().status==="GIT_READING_CURRENT"&&f.writes===1);
 f.raw+="\n第37輪\n你\n新增內容";const r=f.step();ok("37th round updates same path and navigation",r.status==="GIT_READING_BYTES_VERIFIED"&&r.path===path&&r.outline.some(x=>x.number===37)&&f.writes===2);
 f.target.blob="b".repeat(40);ok("human edit never overwritten",f.step().status==="GIT_READING_HUMAN_EDIT_OR_MISSING"&&f.writes===2);
 f=fixture();f.history=true;ok("historical path not recreated",f.step().status==="GIT_READING_UNMANAGED_PATH"&&f.writes===0);
 f=fixture();f.allowed=false;ok("no explicit derivative approval no write",f.step().status==="GIT_READING_POLICY_REQUIRED"&&f.writes===0);
 f=fixture();const w=f.env.writer.createOnly;f.env.writer.createOnly=(...a)=>{w(...a);throw Error("lost")};let lost=false;try{f.step()}catch(e){lost=true}ok("lost response recovered from exact pending receipt",lost&&f.step().status==="GIT_READING_RECOVERED"&&f.writes===1);
 return out;
}

function readV6GithubReadingPolicy(R,snapshot){
 if(!snapshot||typeof snapshot.text!=="string"||!/^[a-f0-9]{64}$/.test(snapshot.digest||""))return null;
 const p=JSON.parse(snapshot.text);
 if(!p||p.schema!==1||p.repository!=="Secileya/Novel"||p.branch!=="main"||p.ownerApproved!==true||!Number.isSafeInteger(p.revision)||p.revision<1||!Array.isArray(p.rules)||p.rules.length>10000)throw Error("V6_GIT_READING_POLICY");
 const seen=new Set();
 for(const r of p.rules){
  if(!r||!R.targetPath(r.sourcePath)||R.targetPath(r.sourcePath)===r.sourcePath||r.path!==R.targetPath(r.sourcePath)||seen.has(r.sourcePath)||!["chapter","conversation","setting","character","research","planning","mixed"].includes(r.kind)||typeof r.publicDerivativeApproved!=="boolean"||typeof r.managedUpdateApproved!=="boolean"||!Array.isArray(r.roles)||r.roles.length>32||new Set(r.roles).size!==r.roles.length||r.roles.some(x=>typeof x!=="string"||!x.trim()||x.length>80||/[\r\n]/.test(x)))throw Error("V6_GIT_READING_POLICY_RULE");
  seen.add(r.sourcePath);
 }
 const indexes=p.indexes===undefined?[]:p.indexes,folders=new Set();
 if(!Array.isArray(indexes)||indexes.length>500)throw Error("V6_GIT_READING_INDEX_POLICY");
 for(const x of indexes){
  if(!x||!R.folderIndexPath(x.folder)||x.path!==R.folderIndexPath(x.folder)||folders.has(x.folder)||typeof x.publicDerivativeApproved!=="boolean"||typeof x.managedUpdateApproved!=="boolean"||p.rules.filter(r=>r.sourcePath.slice(0,r.sourcePath.lastIndexOf("/"))===x.folder).length>500)throw Error("V6_GIT_READING_INDEX_POLICY_RULE");
  folders.add(x.folder);
 }
 const chapterFolders=p.chapterFolders===undefined?[]:p.chapterFolders,chapterSeen=new Set();
 if(!Array.isArray(chapterFolders)||chapterFolders.length>500)throw Error("V6_GIT_READING_CHAPTER_SCOPE");
 for(const x of chapterFolders){
  if(!x||!R.folderIndexPath(x.folder)||chapterSeen.has(x.folder)||x.futureChapterApproved!==true||x.publicDerivativeApproved!==true||typeof x.managedUpdateApproved!=="boolean"||v6ReadingSensitivePath(x.folder))throw Error("V6_GIT_READING_CHAPTER_SCOPE_RULE");
  chapterSeen.add(x.folder);
 }
 return {...p,indexes,chapterFolders,digest:snapshot.digest};
}
function v6ReadingSensitivePath(path){return /(?:secret|credential|token|password|私密|密碼|金鑰|待審|_GitHub版本_[a-f0-9]{40})/i.test(path);}
function v6ReadingRuleForPath(R,p,sourcePath){
 const explicit=p.rules.find(x=>x.sourcePath===sourcePath);
 if(explicit)return explicit; // an explicit deny overrides a folder approval
 const target=R.targetPath(sourcePath),parent=sourcePath.slice(0,sourcePath.lastIndexOf("/")),name=sourcePath.split("/").pop(),scope=p.chapterFolders.find(x=>x.folder===parent);
 if(!scope||!target||target===sourcePath||v6ReadingSensitivePath(sourcePath)||!/^([0-9]{1,7}[_ -].+|第[0-9一二三四五六七八九十百千零]{1,12}章.*)\.txt$/i.test(name))return null;
 return {sourcePath,path:target,kind:"chapter",roles:[],publicDerivativeApproved:true,managedUpdateApproved:scope.managedUpdateApproved};
}
function v6ReadingDiscoveredRules(R,p,tree,folder=null){
 const rules=p.rules.filter(x=>folder===null||x.sourcePath.slice(0,x.sourcePath.lastIndexOf("/"))===folder),scopes=p.chapterFolders.filter(x=>folder===null||x.folder===folder);
 if(!scopes.length)return rules;
 if(!tree||tree.truncated!==false||!Array.isArray(tree.tree)||tree.tree.length>100000)throw Error("V6_READING_DISCOVERY_TREE");
 const seen=new Set(),known=new Set(rules.map(x=>x.sourcePath)),parents=new Set(scopes.map(x=>x.folder));
 for(const x of tree.tree){
  if(!x||typeof x.path!=="string"||seen.has(x.path))throw Error("V6_READING_DISCOVERY_TREE_ENTRY");seen.add(x.path);
  if(x.type!=="blob"||x.mode!=="100644"||!/^[a-f0-9]{40}$/.test(x.sha||"")||!Number.isSafeInteger(x.size)||x.size<0||x.size>20*1024*1024||known.has(x.path)||!parents.has(x.path.slice(0,x.path.lastIndexOf("/"))))continue;
  const r=v6ReadingRuleForPath(R,p,x.path);if(r){rules.push(r);known.add(x.path);}
  if(rules.length>(folder===null?10000:500))throw Error("V6_READING_DISCOVERY_LIMIT");
 }
 return rules.sort((a,b)=>a.sourcePath<b.sourcePath?-1:a.sourcePath>b.sourcePath?1:0);
}
function readV6GithubReadingProfile(R,snapshot,sourcePath){
 const p=readV6GithubReadingPolicy(R,snapshot),dest=R.targetPath(sourcePath);
 if(!p)return null;
 if(!dest||dest===sourcePath)throw Error("V6_GIT_READING_POLICY");
 const r=v6ReadingRuleForPath(R,p,sourcePath);
 if(!r||r.publicDerivativeApproved!==true)return null;
 return {repository:p.repository,branch:p.branch,sourcePath,path:dest,kind:r.kind,roles:r.roles,revision:p.revision,policyDigest:p.digest,ownerApproved:true,sourceAlreadyPublic:true,claimReserved:true,publicDerivativeApproved:true,managedUpdateApproved:r.managedUpdateApproved};
}
function readV6GithubReadingIndexProfile(R,snapshot,folder,tree=null){
 const p=readV6GithubReadingPolicy(R,snapshot);if(!p)return null;
 const r=p.indexes.find(x=>x.folder===folder);
 if(!r||r.publicDerivativeApproved!==true)return null;
 return {folder,path:r.path,repository:p.repository,branch:p.branch,ownerApproved:true,publicDerivativeApproved:true,managedUpdateApproved:r.managedUpdateApproved,revision:p.revision,policyDigest:p.digest,rules:v6ReadingDiscoveredRules(R,p,tree,folder)};
}
function v6AutomaticReadingJobs(R,snapshot,tree=null){
 const p=readV6GithubReadingPolicy(R,snapshot);if(!p)throw Error("V6_GIT_READING_POLICY_REQUIRED");
 return [...v6ReadingDiscoveredRules(R,p,tree).filter(x=>x.publicDerivativeApproved===true).map(x=>({lane:"GITHUB_READING",sourcePath:x.sourcePath})),...p.indexes.filter(x=>x.publicDerivativeApproved===true).map(x=>({lane:"GITHUB_READING",indexFolder:x.folder}))];
}

function novelV6ReadingSnapshot_(held){
 const props=PropertiesService.getScriptProperties();
 const digest=bytes=>Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,bytes).map(x=>((x+256)%256).toString(16).padStart(2,"0")).join("");
 const encode=s=>Utilities.newBlob(s,"text/plain").getBytes(),decode=bytes=>Utilities.newBlob(bytes).getDataAsString("UTF-8");
 
  const key="NOVEL_V6_GITHUB_READING_BINDING",raw=props.getProperty(key),b=JSON.parse(raw||"null");
  if(!b||b.writerId!==ScriptApp.getScriptId()||b.bytes>1024*1024||!held())return null;
  const snap=readV6LegacySnapshot({held,writerId:()=>ScriptApp.getScriptId(),
   meta:k=>{const m=novelV5Call_("drive",()=>Drive.Files.get(k,{fields:"id,name,mimeType,parents,version,size,ownedByMe,shared,trashed,driveId",supportsAllDrives:true}));if(k===b.fileId&&m.name!=="NOVEL_V6_GITHUB_READING.json")throw Error("V6_GIT_READING_POLICY_NAME");return m;},
   ownerOnly:k=>{const p=novelV5Call_("drive",()=>Drive.Permissions.list(k,{fields:"nextPageToken,permissions(type,role)",supportsAllDrives:true}));return !p.nextPageToken&&Array.isArray(p.permissions)&&p.permissions.length===1&&p.permissions[0].type==="user"&&p.permissions[0].role==="owner";},
   read:k=>{const blob=novelV5Call_("blob",()=>DriveApp.getFileById(k).getBlob()),bytes=blob.getBytes();return {text:blob.getDataAsString("UTF-8"),bytes:bytes.length,digest:digest(bytes)};},
   digestText:s=>digest(encode(s))
  },b);
  if(raw!==props.getProperty(key)||!held())return null;
  return snap;
}
function novelV6ReadingTreeAt_(head){
 if(!/^[a-f0-9]{40}$/.test(head||""))throw Error("V6_READING_TREE_HEAD");
 const c=nsGh_("/git/commits/"+head);if(c.sha!==head||!/^[a-f0-9]{40}$/.test(c.tree?.sha||""))throw Error("V6_READING_INDEX_COMMIT");
 const tree=nsGh_("/git/trees/"+c.tree.sha+"?recursive=1");if(tree.sha!==c.tree.sha||tree.truncated!==false||!Array.isArray(tree.tree))throw Error("V6_READING_INDEX_TREE");
 return tree;
}

/* V6 62: independent opt-in, limited to already public Git sources. */
function v6GithubReadingPin62(p){return !!(p&&Object.keys(p).sort().join(",")==="digest,revision"&&/^[a-f0-9]{64}$/.test(p.digest||"")&&Number.isSafeInteger(p.revision)&&p.revision>=1);}
function v6GithubReadingEnabled62(c){
 const g=c?.bindings?.git;
 return !!(c?.enabled===true&&c.isolated===true&&c.scheduleApproved===true&&c.publicWritesEnabled===false&&g?.enabled===false&&g.ownerApproved===false&&g.repository==="Secileya/Novel"&&g.branch==="main"&&Number.isSafeInteger(g.maxBytes)&&g.maxBytes>=1&&g.maxBytes<=20*1024*1024&&c.lanes?.includes("GITHUB_READING")&&v6GithubReadingPin62(c.githubReading62));
}
function v6GithubReadingConfig62(c,writer,pin){
 const g=c?.bindings?.git;
 if(!c||c.writerId!==writer||c.enabled!==true||c.isolated!==true||c.scheduleApproved!==true||c.publicWritesEnabled!==false||c.bootstrapApproved===true||c.nativeSetupApproved===true||c.readingSetupApproved===true||!Number.isSafeInteger(c.revision)||c.revision<1||c.revision>=Number.MAX_SAFE_INTEGER||!Array.isArray(c.lanes)||new Set(c.lanes).size!==c.lanes.length||!c.lanes.includes("DRIVE")||g?.enabled!==false||g.ownerApproved!==false||g.repository!=="Secileya/Novel"||g.branch!=="main"||!Number.isSafeInteger(g.maxBytes)||g.maxBytes<1||g.maxBytes>20*1024*1024)throw Error("V6_GIT_READING_PILOT_CONFIG");
 if((c.lanes.includes("GITHUB_READING")||c.githubReading62)&&!v6GithubReadingEnabled62(c))throw Error("V6_GIT_READING_PILOT_FOREIGN");
 if(pin===null){if(!c.githubReading62)return c;const n={...c,revision:c.revision+1,lanes:c.lanes.filter(x=>x!=="GITHUB_READING")};delete n.githubReading62;return n;}
 if(!v6GithubReadingPin62(pin))throw Error("V6_GIT_READING_PILOT_PIN");
 const old=c.githubReading62;
 if(old&&(old.revision>pin.revision||old.revision===pin.revision&&old.digest!==pin.digest))throw Error("V6_GIT_READING_PILOT_ROLLBACK");
 if(old?.digest===pin.digest&&old.revision===pin.revision)return c;
 return {...c,revision:c.revision+1,githubReading62:{...pin},lanes:old?c.lanes:[...c.lanes,"GITHUB_READING"]};
}
function v6GithubReadingPilotPolicy62(R,snap,pin=null){
 const p=readV6GithubReadingPolicy(R,snap);
 if(!p||p.rules.some(r=>r.publicDerivativeApproved&&v6ReadingSensitivePath(r.sourcePath))||p.indexes.some(r=>r.publicDerivativeApproved&&v6ReadingSensitivePath(r.folder)))throw Error("V6_GIT_READING_PILOT_POLICY");
 if(pin&&(!v6GithubReadingPin62(pin)||p.revision!==pin.revision||p.digest!==pin.digest))throw Error("V6_GIT_READING_PILOT_POLICY_CHANGED");
 return p;
}
function v6GithubReadingPilotJobs62(R,snap,pin,tree,maxBytes){
 v6GithubReadingPilotPolicy62(R,snap,pin);
 if(!tree||tree.truncated!==false||!Array.isArray(tree.tree)||tree.tree.length>100000||!Number.isSafeInteger(maxBytes)||maxBytes<1||maxBytes>20*1024*1024)throw Error("V6_GIT_READING_PILOT_TREE");
 const by=new Map();for(const e of tree.tree){if(!e||typeof e.path!=="string"||by.has(e.path))throw Error("V6_GIT_READING_PILOT_TREE");by.set(e.path,e);}
 return v6AutomaticReadingJobs(R,snap,tree).filter(j=>{
  if(j.indexFolder!==undefined)return by.get(j.indexFolder)?.type==="tree";
  const e=by.get(j.sourcePath);return e?.type==="blob"&&e.mode==="100644"&&/^[a-f0-9]{40}$/.test(e.sha||"")&&Number.isSafeInteger(e.size)&&e.size>=0&&e.size<=maxBytes;
 });
}
function v6GithubReadingScopedWriter62(R,w,job){
 const target=job.sourcePath?R.targetPath(job.sourcePath):R.folderIndexPath(job.indexFolder);
 if(!target||target===job.sourcePath)throw Error("V6_GIT_READING_PILOT_TARGET");
 const allowed=(p,method)=>{
  if(p===target)return true;
  if(!job.sourcePath||typeof p!=="string"||method!=="createOnly")return false;
  const m=/\.vol-([a-f0-9]{64})-([0-9]{3})\.md$/.exec(p);
  return !!m&&R.volumePath(job.sourcePath,m[1],Number(m[2]))===p;
 };
 const wrap=(method,x,g)=>{if(!x||x.mime!=="text/markdown"||!allowed(x.path,method))throw Error("V6_GIT_READING_PILOT_WRITE_PATH");return w[method](x,g);};
 return {...w,createOnly:(x,g)=>wrap("createOnly",x,g),updateOnly:(x,g)=>wrap("updateOnly",x,g)};
}
function v6GithubReadingRepoPublic62(){const r=nsGh_("");return r?.full_name==="Secileya/Novel"&&r.private===false&&r.visibility==="public";}
function novelV6GithubReadingLane62_(cfg,budget,atomic,journal){
 const props=PropertiesService.getScriptProperties(),S=NovelV5Store,R=createV6GithubReading(),key="NOVEL_V6_RUNTIME_CONFIG",bk="NOVEL_V6_GITHUB_READING_BINDING",pin=cfg.githubReading62,raw=props.getProperty(key),binding=props.getProperty(bk);
 const current=()=>v6GithubReadingEnabled62(cfg)&&props.getProperty(key)===raw&&S.canonical(JSON.parse(raw||"null"))===S.canonical(cfg)&&props.getProperty(bk)===binding;
 const job=atomic(()=>{
  if(!current()||!v6GithubReadingRepoPublic62())return null;
  const snap=novelV6ReadingSnapshot_(()=>true),h=nsGh_("/git/ref/heads/main").object.sha,t=novelV6ReadingTreeAt_(h),jobs=v6GithubReadingPilotJobs62(R,snap,pin,t,cfg.bindings.git.maxBytes);
  if(nsGh_("/git/ref/heads/main").object.sha!==h||!current())return null;
  const ck="NOVEL_V6_GITHUB_READING_CURSOR62",p=v6RuntimeSelectJob(jobs,JSON.parse(props.getProperty(ck)||"null"),pin.digest);
  if(!p)return null;
  const s=JSON.stringify({digest:pin.digest,lastKey:p.lastKey});props.setProperty(ck,s);if(props.getProperty(ck)!==s)throw Error("V6_GIT_READING_CURSOR");return p.job;
 });
 if(!job)return {status:"NO_REVIEWED_GIT_READING_JOBS",overall:"PARTIAL"};
 const b=cfg.bindings,git={...b.git,enabled:true,ownerApproved:true};
 const r=novelV6GithubReadingFromGas_({...b,git},journal,budget,()=>props.getProperty("NOVEL_V6_GITHUB_TOKEN"),job,held=>held()&&current(),pin);
 return {status:r.status,overall:"PARTIAL",renderVerified:false};
}
function testV6GithubReadingPilot62(S){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},fail=f=>{try{f();return false}catch(e){return true}},R=createV6GithubReading(),H="a".repeat(64),pin={revision:1,digest:H},base={writerId:"writer",revision:2,enabled:true,isolated:true,scheduleApproved:true,publicWritesEnabled:false,lanes:["INVENTORY","DRIVE","REVERSE_MATCH"],reverseMatchApproved:true,bindings:{git:{repository:"Secileya/Novel",branch:"main",enabled:false,ownerApproved:false,maxBytes:1024}}},cfg=v6GithubReadingConfig62(base,"writer",pin);
 ok("derivative pilot keeps source writer disabled and reverse diagnostic",v6GithubReadingEnabled62(cfg)&&cfg.bindings===base.bindings&&!cfg.publicWritesEnabled&&cfg.lanes.includes("REVERSE_MATCH"));
 ok("repeat exact pin idempotent",v6GithubReadingConfig62(cfg,"writer",pin)===cfg);
 ok("disable only own lane",S.canonical(v6GithubReadingConfig62(cfg,"writer",null).lanes)===S.canonical(base.lanes));
 ok("foreign lane, mixed writer, wrong account and invalid pin rejected",fail(()=>v6GithubReadingConfig62({...base,publicWritesEnabled:true},"writer",pin))&&fail(()=>v6GithubReadingConfig62({...base,lanes:[...base.lanes,"GITHUB_READING"]},"writer",pin))&&fail(()=>v6GithubReadingConfig62(base,"other",pin))&&fail(()=>v6GithubReadingConfig62(base,"writer",{})));
 ok("policy rollback and same revision mutation blocked",fail(()=>v6GithubReadingConfig62(cfg,"writer",{revision:1,digest:"b".repeat(64)}))&&fail(()=>v6GithubReadingConfig62(v6GithubReadingConfig62(cfg,"writer",{revision:2,digest:"b".repeat(64)}),"writer",pin)));
 ok("source pilot cannot turn on concurrently",fail(()=>v6ScopedPublicationConfig58(cfg,"writer",true)));
 const folder="小說/作品",a=folder+"/121_章.txt",b=folder+"/122_章.txt",fresh=folder+"/123_章.txt",secret=folder+"/私密.txt",rule=(sourcePath,approved=true)=>({sourcePath,path:R.targetPath(sourcePath),kind:"chapter",roles:[],publicDerivativeApproved:approved,managedUpdateApproved:true}),policy={schema:1,repository:"Secileya/Novel",branch:"main",ownerApproved:true,revision:1,rules:[rule(a),rule(folder+"/缺.txt"),rule(b,false)],chapterFolders:[{folder,futureChapterApproved:true,publicDerivativeApproved:true,managedUpdateApproved:true}],indexes:[{folder,path:R.folderIndexPath(folder),publicDerivativeApproved:true,managedUpdateApproved:true}]},snap=(p=policy)=>({text:JSON.stringify(p),digest:H}),entry=(path,mode="100644")=>({path,type:"blob",mode,sha:"a".repeat(40),size:10}),tree={truncated:false,tree:[{path:folder,type:"tree"},entry(a),entry(b),entry(fresh),entry(folder+"/124_連結.txt","120000"),entry(secret)]};
 const jobs=v6GithubReadingPilotJobs62(R,snap(),pin,tree,1024);
 ok("approved existing and future public files only, index independent",jobs.length===3&&jobs.some(j=>j.sourcePath===a)&&jobs.some(j=>j.sourcePath===fresh)&&jobs.some(j=>j.indexFolder===folder));
 ok("size bound",v6GithubReadingPilotJobs62(R,snap(),pin,tree,9).length===1);
 ok("changed sealed policy rejected",fail(()=>v6GithubReadingPilotJobs62(R,snap(),{...pin,digest:"b".repeat(64)},tree,1024)));
 ok("sensitive explicit allow denied",fail(()=>v6GithubReadingPilotPolicy62(R,snap({...policy,rules:[rule(secret)]}))));
 ok("truncated and duplicate tree denied",fail(()=>v6GithubReadingPilotJobs62(R,snap(),pin,{...tree,truncated:true},1024))&&fail(()=>v6GithubReadingPilotJobs62(R,snap(),pin,{...tree,tree:[...tree.tree,tree.tree[0]]},1024)));
 let writes=0;const w={createOnly:()=>++writes,updateOnly:()=>++writes},sw=v6GithubReadingScopedWriter62(R,w,{sourcePath:a}),v=R.volumePath(a,H,1),req=path=>({path,mime:"text/markdown"});
 ok("stable derivative and own volume accepted",sw.createOnly(req(R.targetPath(a)))===1&&sw.createOnly(req(v))===2);
 ok("original, other derivative, index, wrong MIME, volume update denied",[a,R.targetPath(b),R.folderIndexPath(folder)].every(path=>fail(()=>sw.createOnly(req(path))))&&fail(()=>sw.updateOnly(req(v)))&&fail(()=>sw.updateOnly({path:R.targetPath(a),mime:"text/plain"}))&&writes===2);
 ok("index writer exact destination only",v6GithubReadingScopedWriter62(R,w,{indexFolder:folder}).updateOnly(req(R.folderIndexPath(folder)))===3&&fail(()=>v6GithubReadingScopedWriter62(R,w,{indexFolder:folder}).createOnly(req(v))));
 ok("existing runtime scheduler rotates derivative lane without disabling reverse",(()=>{let h=null,seen=[];const c=createV6Runtime({writerId:()=>"writer",now:()=>1,day:()=>"d",uuid:()=>"l",atomic:f=>f(),read:()=>h,write:v=>h=v,run:k=>{seen.push(k);return {status:"DONE"};}});for(let i=0;i<4;i++)c.tick({...cfg,initializeHealth:true});return seen.join(",")==="INVENTORY,DRIVE,REVERSE_MATCH,GITHUB_READING";})());
 return out;
}

function novelV6GithubReadingFromGas_(cfg,journal,budget,token,job,authorized,pilotPin=null){
 if(!cfg||!cfg.git||!journal||!job||((typeof job.sourcePath==="string")===(typeof job.indexFolder==="string")))throw Error("V6_GIT_READING_CONFIG");
 const held=journal.isHeld,R=createV6GithubReading(),digest=bytes=>Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,bytes).map(x=>((x+256)%256).toString(16).padStart(2,"0")).join(""),encode=s=>Utilities.newBlob(s,"text/plain").getBytes(),decode=bytes=>Utilities.newBlob(bytes).getDataAsString("UTF-8");
 const snapshot=()=>{
  if(typeof authorized==="function"&&authorized(held)!==true)return null;
  const s=novelV6ReadingSnapshot_(held);
  if(pilotPin){v6GithubReadingPilotPolicy62(R,s,pilotPin);if(!v6GithubReadingRepoPublic62())return null;}
  return s;
 };
 const profile=sourcePath=>readV6GithubReadingProfile(R,snapshot(),sourcePath);
 const baseWriter=novelV6GitWriterFromGas_(cfg.git,held,budget,token,novelV6PinnedGitFromV3_(cfg.git.maxBytes,budget)),writer=pilotPin?v6GithubReadingScopedWriter62(R,baseWriter,job):baseWriter;
 const trees=new Map(),treeAt=head=>{if(trees.has(head))return trees.get(head);const t=novelV6ReadingTreeAt_(head);if(trees.size<4)trees.set(head,t);return t;};
 const indexProfile=folder=>{
  const snap=snapshot(),p=readV6GithubReadingPolicy(R,snap);if(!p)return null;
  if(!p.chapterFolders.some(x=>x.folder===folder))return readV6GithubReadingIndexProfile(R,snap,folder);
  const h=writer.head(),t=treeAt(h),r=readV6GithubReadingIndexProfile(R,snap,folder,t);
  return writer.head()===h?r:null;
 };
 const env={journal,writer,profile,indexProfile,treeAt,canonical:NovelV5Store.canonical,encode,decode,digestBytes:digest},publisher=createV6GithubReadingPublisher(R);
 return job.indexFolder!==undefined?publisher.indexStep(env,job.indexFolder):publisher.step(env,job.sourcePath);
}

function testV6GithubReadingPolicy(read,R){
 const path="小說/作品/原稿.txt",r={sourcePath:path,path:R.targetPath(path),kind:"conversation",roles:["你"],publicDerivativeApproved:true,managedUpdateApproved:true},p={schema:1,repository:"Secileya/Novel",branch:"main",ownerApproved:true,revision:1,rules:[r]},snap=x=>({text:JSON.stringify(x),digest:"a".repeat(64)}),out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},fail=f=>{try{f();return false}catch(e){return true}};
 ok("approved exact reserved path profile",read(R,snap(p),path).path===r.path);
 ok("revoked profile holds",read(R,snap({...p,rules:[{...r,publicDerivativeApproved:false}]}),path)===null);
 ok("cannot redirect to Canon or other path",fail(()=>read(R,snap({...p,rules:[{...r,path:"小說/作品/正式.md"}]}),path)));
 ok("duplicate scope rejected",fail(()=>read(R,snap({...p,rules:[r,r]}),path)));
 const folder="小說/作品",ix={folder,path:R.folderIndexPath(folder),publicDerivativeApproved:true,managedUpdateApproved:true},v={...p,indexes:[ix]};
 ok("index approval separate from source derivative",readV6GithubReadingIndexProfile(R,snap(p),folder)===null&&readV6GithubReadingIndexProfile(R,snap(v),folder).rules.length===1);
 ok("index cannot redirect outside reserved derivative path",fail(()=>readV6GithubReadingIndexProfile(R,snap({...p,indexes:[{...ix,path:folder+"/README.md"}]}),folder)));
 ok("automatic jobs exactly reflect reviewed source and folder index",v6AutomaticReadingJobs(R,snap(v)).length===2&&v6AutomaticReadingJobs(R,snap({...v,rules:[{...r,publicDerivativeApproved:false}]})).length===1);
 ok("duplicate index scope rejected",fail(()=>readV6GithubReadingIndexProfile(R,snap({...p,indexes:[ix,ix]}),folder)));
 const approved={...v,chapterFolders:[{folder,futureChapterApproved:true,publicDerivativeApproved:true,managedUpdateApproved:true}]},chapter=folder+"/122_新章.txt",entry=(path,mode="100644")=>({path,type:"blob",mode,sha:"a".repeat(40),size:9}),tree={truncated:false,tree:[entry(chapter),entry(folder+"/123_secret.txt"),entry(folder+"/124_連結.txt","120000"),entry(folder+"/子/125_章.txt"),entry(folder+"/雜記.txt"),entry(folder+"/衍生閱讀/126_章.txt")]};
 ok("reviewed folder discovers new ordinary numbered TXT without per-file approval",v6AutomaticReadingJobs(R,snap(approved),tree).some(j=>j.sourcePath===chapter)&&v6AutomaticReadingJobs(R,snap(approved),tree).length===3);
 ok("new chapter profile derives only from approved direct folder",read(R,snap(approved),chapter).kind==="chapter"&&read(R,snap(approved),folder+"/子/125_章.txt")===null);
 ok("explicit per-file deny takes precedence over continuing chapter approval",read(R,snap({...approved,rules:[...approved.rules,{...r,sourcePath:chapter,path:R.targetPath(chapter),publicDerivativeApproved:false}]}),chapter)===null);
 ok("folder index sees newly discovered chapter and excludes unrelated files",readV6GithubReadingIndexProfile(R,snap(approved),folder,tree).rules.length===2);
 ok("chapter discovery rejects incomplete tree",fail(()=>v6AutomaticReadingJobs(R,snap(approved),{...tree,truncated:true})));
 ok("future chapter approval must be explicit",fail(()=>v6AutomaticReadingJobs(R,snap({...approved,chapterFolders:[{...approved.chapterFolders[0],futureChapterApproved:false}]}),tree)));
 return out;
}

function testV6ReadingPaging(make){
 const R=make(),out=[],ok=(n,x)=>{if(!x)throw Error(n);out.push(n)},encode=s=>({length:Array.from(s).reduce((n,c)=>{const v=c.codePointAt(0);return n+(v<128?1:v<2048?2:v<65536?3:4);},0)}),p={sourcePath:"小說/測試/長篇 #1.txt",sourceBlob:"a".repeat(40),sourceSha256:"b".repeat(64),kind:"chapter",roles:[]},g="c".repeat(64);
 const small=R.paginate(R.render("第一章\n短文。",p),g,encode);ok("small source retains original reading layout",small.parts.length===0&&small.entry.path===R.targetPath(p.sourcePath));
 const raw=Array.from({length:8},(_,i)=>"第"+(i+1)+"章\n"+("小說😀 <script> & * 原稿文字。\n".repeat(6000))).join("\n"),r=R.render(raw,p),page=R.paginate(r,g,encode);
 ok("long Unicode source split by actual UTF8 size",page.parts.length>1&&page.parts.every(x=>encode(x.markdown).length<=R.PAGE)&&encode(page.entry.markdown).length<=R.MAX);
 ok("stable entry and immutable generation paths",page.entry.path===small.entry.path&&page.parts.every((x,i)=>x.path===R.volumePath(p.sourcePath,g,i+1)));
 ok("all chapter anchors appear exactly once",page.outline.length===8&&page.outline.every(x=>page.parts.filter(z=>z.markdown.includes('<a name="'+x.id+'"></a>')).length===1&&page.entry.markdown.includes("#"+x.id)));
 ok("links encode spaces and hashes",page.entry.markdown.includes("%20%231.txt.vol-")&&page.parts[0].markdown.includes("%20%231.txt"));
 ok("navigation and source escaping maintained",page.parts[0].markdown.includes("下一卷")&&page.parts.at(-1).markdown.includes("上一卷")&&!page.parts.some(x=>x.markdown.includes("<script>")));
 const giant=R.paginate(R.render("😀&".repeat(65000),p),g,encode);
 ok("oversized single prose line splits without cutting entities or codepoints",giant.parts.length>1&&giant.parts.every(x=>!/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/.test(x.markdown)&&!x.markdown.includes("&#38  ")));
 ok("different generation leaves old volume paths untouched",R.volumePath(p.sourcePath,"d".repeat(64),1)!==page.parts[0].path);
 ok("derived files cannot become volume sources",R.volumePath(page.parts[0].path,g,1)===null);
 ok("catalog recognizes Chinese and Arabic chapter numbers",R.chapterNumber("第十二章")===12&&R.chapterNumber("002_標題")===2&&R.chapterNumber("資料")===null);
 return out;
}

function testV6PagedReadingPublisher(make,reader,journalFactory,S){
 const R=reader(),E=make(R),out=[],ok=(n,x)=>{if(!x)throw Error(n);out.push(n)},fails=f=>{try{f();return false}catch(e){return true}},folder="小說/測試",sourcePath=folder+"/001_長篇.txt",path=R.targetPath(sourcePath),indexPath=R.folderIndexPath(folder);
 // Test-only hash, not provider/cryptographic evidence.
 const hash=(v,n)=>{let a=2166136261,b=5381;for(const x of v){const c=typeof x==="number"?x:x.charCodeAt(0);a=Math.imul(a^c,16777619);b=Math.imul(b,33)^c;}return ((a>>>0).toString(16).padStart(8,"0")+(b>>>0).toString(16).padStart(8,"0")).repeat(4).slice(0,n);};
 const encode=s=>{const a=[];for(const c of s){const v=c.codePointAt(0);if(v<128)a.push(v);else if(v<2048)a.push(192|(v>>6),128|(v&63));else if(v<65536)a.push(224|(v>>12),128|((v>>6)&63),128|(v&63));else a.push(240|(v>>18),128|((v>>12)&63),128|((v>>6)&63),128|(v&63));}return a;};
 const decode=a=>{let s="";for(let i=0;i<a.length;){const x=a[i++];let v=x;if(x>=240)v=((x&7)<<18)|((a[i++]&63)<<12)|((a[i++]&63)<<6)|(a[i++]&63);else if(x>=224)v=((x&15)<<12)|((a[i++]&63)<<6)|(a[i++]&63);else if(x>=192)v=((x&31)<<6)|(a[i++]&63);s+=String.fromCodePoint(v);}return s;};
 const digestBytes=a=>hash(a,64),blob=a=>hash(a,40),digestText=s=>digestBytes(encode(s)),canonical=S.canonical;
 const large="第1章\n"+"小說正文😀。\n".repeat(29000)+"第2章\n"+"後續正文。\n".repeat(4000);
 function fixture(){
  const f={head:"a".repeat(40),seq:0,files:new Map(),history:new Set(),states:new Map(),heads:new Map(),ids:0,writes:0,approved:true,indexApproved:true,update:true,lose:false,stopBeforeWrite:false,treeTruncated:false};
  const binding={writerId:"writer",rootId:"root",mirrorId:"mirror",journalFolderId:"journal",anchor:[{id:"mirror",name:"小說"}],allowInitialize:true};
  const io={digest:digestText,lock:fn=>fn(),head:k=>f.heads.get(k)||null,setHead:(k,v)=>f.heads.set(k,v),put:(scope,v)=>{const k="o"+(++f.ids);f.states.set(k,v);return k;},get:k=>f.states.get(k)};
  const open=()=>journalFactory(S,io,binding);
  const file=(path,raw)=>{const bytes=encode(raw);return {path,bytes,blob:blob(bytes),sha256:digestBytes(bytes)};};
  const advance=()=>{f.head=hash(encode(String(++f.seq)),40);};
  f.edit=(p,raw)=>{f.files.set(p,file(p,raw));f.history.add(p);advance();};f.edit(sourcePath,large);
  const profile=()=>f.approved?{repository:"Secileya/Novel",branch:"main",sourcePath,path,sourceAlreadyPublic:true,claimReserved:true,publicDerivativeApproved:true,ownerApproved:true,managedUpdateApproved:f.update,revision:1,kind:"chapter",roles:[]}:null;
  const readAt=(h,p)=>{if(h!==f.head)throw Error("un-pinned test read");const x=f.files.get(p);return x?{...x,commit:h}:null;};
  const w={head:()=>f.head,readAt,inspectAt:(h,p)=>{const x=readAt(h,p);return x?{path:x.path,blob:x.blob,commit:h,mode:"100644",bytes:x.bytes.length}:null;},pathHasHistory:p=>f.history.has(p),gitBlob:blob};
  function write(x,g,update){
   if(x.expectedHead!==f.head||!g()||(update?f.files.get(x.path)?.blob!==x.expectedBlob:f.files.has(x.path)))throw Error("CAS");
   if(f.stopBeforeWrite){f.stopBeforeWrite=false;throw Error("budget before dispatch");}
   f.writes++;f.files.set(x.path,{path:x.path,bytes:x.bytes,sha256:x.sha256,blob:blob(x.bytes)});f.history.add(x.path);advance();
   if(f.lose){f.lose=false;throw Error("lost response");}
   return readAt(f.head,x.path);
  }
  w.createOnly=(x,g)=>write(x,g,false);w.updateOnly=(x,g)=>write(x,g,true);
  const treeAt=h=>{if(h!==f.head)throw Error("tree race");return {truncated:f.treeTruncated,tree:[...f.files.values()].map(x=>({path:x.path,type:"blob",mode:"100644",sha:x.blob,size:x.bytes.length}))};};
  const indexProfile=()=>f.indexApproved?{folder,path:indexPath,ownerApproved:true,publicDerivativeApproved:true,managedUpdateApproved:true,rules:[{sourcePath,path,kind:"chapter",publicDerivativeApproved:f.approved}]}:null;
  const env=()=>({journal:open(),writer:w,profile,indexProfile,treeAt,canonical,encode,decode,digestBytes});
  f.step=()=>E.step(env(),sourcePath);f.index=()=>E.indexStep(env(),folder);f.read=p=>decode(f.files.get(p).bytes);f.volumes=()=>[...f.files.keys()].filter(x=>x.includes(".vol-"));
  f.complete=()=>{let r;for(let i=0;i<20;i++){r=f.step();if(r.status!=="GIT_READING_VOLUME_PROGRESS")return r;}throw Error("too many mock invocations");};
  return f;
 }
 let f=fixture(),first=f.step();ok("one verified volume per invocation; stable entry not yet published",first.status==="GIT_READING_VOLUME_PROGRESS"&&f.writes===1&&!f.files.has(path));
 ok("stable entry only published after all volumes verified",f.complete().status==="GIT_READING_BYTES_VERIFIED"&&f.files.has(path)&&f.volumes().length>=2);
 const old=f.files.get(path).blob,oldVolumes=f.volumes(),oldContents=oldVolumes.map(p=>f.files.get(p).blob),writes=f.writes;
 ok("unchanged generation no repeated write",f.step().status==="GIT_READING_CURRENT"&&f.writes===writes);
 f.edit(sourcePath,large+"\n新增內容。");ok("old stable entry preserved during new generation",f.step().status==="GIT_READING_VOLUME_PROGRESS"&&f.files.get(path).blob===old);
 ok("new generation switches stable entry; older volumes unchanged",f.complete().status==="GIT_READING_BYTES_VERIFIED"&&f.files.get(path).blob!==old&&oldVolumes.every((p,i)=>f.files.get(p).blob===oldContents[i]));
 ok("fixed catalog lists verified current entry",f.index().entries===1&&f.read(indexPath).includes("001"));
 const count=f.writes;ok("unchanged catalog no repeated write",f.index().status==="GIT_READING_CURRENT"&&f.writes===count);
 f.edit(sourcePath,"第1章\n短篇新版");ok("stale source excluded from catalog",f.index().entries===0);
 ok("short replacement updates same stable entry; old volumes preserved",f.complete().status==="GIT_READING_BYTES_VERIFIED"&&f.volumes().length>oldVolumes.length&&!f.read(path).includes("## 分卷"));
 ok("catalog automatically re-adds current verified reading",f.index().entries===1);
 f=fixture();f.lose=true;ok("lost volume response leaves recoverable intent",fails(()=>f.step())&&f.volumes().length===1&&!f.files.has(path));
 ok("recovered volume reuses object without repeat commit",f.step().status==="GIT_READING_VOLUME_PROGRESS"&&f.writes===1);
 f=fixture();f.stopBeforeWrite=true;ok("intent persisted before budget interruption",fails(()=>f.step())&&f.writes===0);
 ok("unchanged CAS head safely resumes undispatched intent",f.step().status==="GIT_READING_VOLUME_PROGRESS"&&f.writes===1);
 f=fixture();f.stopBeforeWrite=true;fails(()=>f.step());f.edit(folder+"/別檔.txt","其他提交");ok("intervening head change never blindly rebases pending write",f.step().status==="GIT_READING_PENDING_REVIEW"&&f.writes===0);
 f=fixture();f.step();const v=f.volumes()[0];f.edit(v,"人工改動");ok("edited immutable volume stops stable switch",f.step().status==="GIT_READING_VOLUME_REVIEW"&&!f.files.has(path));
 f=fixture();f.edit(path,"人工入口");ok("unmanaged stable path blocks all volume writes",f.step().status==="GIT_READING_UNMANAGED_PATH"&&f.writes===0);
 f=fixture();f.step();f.approved=false;ok("revocation stops further volume writes",f.step().status==="GIT_READING_POLICY_REQUIRED"&&f.writes===1);
 f=fixture();f.complete();f.edit(f.volumes()[0],"人工修改");ok("catalog excludes damaged volume generation",f.index().entries===0);
 f=fixture();f.indexApproved=false;ok("catalog independent opt-in",f.index().status==="GIT_READING_INDEX_POLICY_REQUIRED"&&f.writes===0);
 f=fixture();f.treeTruncated=true;ok("truncated tree never used as complete catalog",fails(()=>f.index())&&f.writes===0);
 return out;
}

function testV6ReadingStaticQuality(){
 const R=createV6Reading(),G=createV6GithubReading(),out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},fail=f=>{try{f();return false;}catch(e){return true;}},p={objectId:"raw",sourceName:"對話",sourceVersion:"7",sha256:"a".repeat(64),kind:"conversation",roles:[{label:"你",kind:"user"},{label:"系統／AI 回覆",kind:"assistant"},{label:"莉雅",kind:"character"}]},g={sourcePath:"小說/測試/對話.txt",sourceBlob:"a".repeat(40),sourceSha256:"b".repeat(64),kind:p.kind,roles:p.roles.map(x=>x.label)};
 const raw="\ufeff第三十六輪｜開始\r\n你：　你好。\r\n\r\n系統／AI 回覆:\t<script> &amp; &#13; 😀\r\n莉雅\r\n【內心】\r\n───\r\n第 三十七 輪\n你不是標籤\n你：第二句\n第37輪\n  結尾  \r";
 const x=R.render(raw,p),a=x.staticAudit;
 ok("Chinese and Arabic turn headers retain duplicate anchors",x.outline.map(z=>z.id).join(",")==="turn-36,turn-37,turn-37-2"&&a.anchors===3);
 ok("inline exact configured speaker recognized, prefix prose not speaker",a.classes["speaker-inline"]===3&&a.classes["speaker-user"]===2&&a.classes["speaker-assistant"]===1&&a.classes["speaker-character"]===1);
 ok("literal HTML entities, CRLF LF CR BOM whitespace emoji reconstruct exactly",a.exactSourceText&&a.staticStructureVerified&&a.sourceUnits===raw.length&&!a.renderVerified);
 ok("dividers, subsection, empty rows preserved",a.classes.divider===1&&a.classes.subsection===1&&a.classes["empty-line"]===2);
 ok("source content edit detected by reconstruction",fail(()=>v6ReadingExactHTML(x.html.replace("第二句","改寫"),raw)));
 ok("hidden or inserted markup fails exact span grammar",fail(()=>v6ReadingExactHTML(x.html.replace("第二句","<b>第二句</b>"),raw)));
 ok("line order or CR removal detected",fail(()=>v6ReadingExactHTML(x.html.replace("&#13;\n",""),raw)));
 ok("outline link corruption detected",fail(()=>v6ReadingExactHTML(x.html.replace('href="#turn-37"','href="#turn-99"'),raw)));
 ok("no source content executes markup",!x.html.includes("<script>")&&x.html.includes("&lt;script&gt;"));
 const c=R.render("第一百零七章｜歸途\n正文\n第二百零二章\n末句",{...p,kind:"chapter"});ok("Chinese chapter ordinals and separate chapter profile",c.outline.map(z=>z.number).join(",")==="107,202"&&c.staticAudit.classes["speaker-inline"]===undefined);
 ok("ordinal malformed forms rejected rather than invented",v6ReadingOrdinal("十十")===null&&v6ReadingOrdinal("百百")===null&&v6ReadingOrdinal("一百零")===null&&v6ReadingOrdinal("一〇二")===null);
 const y=G.render(raw,g);ok("Git conversation gets same three headings and inline emphasis without source HTML",y.outline.length===3&&y.markdown.includes("**你&#65306;**")===false&&y.markdown.includes("**你：**")&&!y.markdown.includes("<script>"));
 ok("derivative cannot recursively become source",G.targetPath(y.path)===null);
 ok("source change retains stable Git target and changes content",G.render(raw+"新句",{...g,sourceBlob:"c".repeat(40)}).path===y.path&&G.render(raw+"新句",{...g,sourceBlob:"c".repeat(40)}).markdown!==y.markdown);
 return out;
}


/* novel_sync_v6/reading_store.gs */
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
 return {get,put,putEntry,snapshot,canonical:S.canonical};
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
   const candidate=reader.fromStage({...env.stageIO,lock:fn=>fn()},env.stageBinding,stage,p,codec);if(candidate.status!=="READING_CANDIDATE_FROM_VERIFIED_STAGE")return out(candidate.status);
   const io=env.targetIO,bytes=codec.encode(candidate.rendered.html),sha256=io.digestBytes(bytes),key=io.digestText(env.journal.canonical(["V6_READING",b.writerId,b.folderId,stage.sourceId,stage.sourceVersion,stage.objectId,stage.sha256,p.projectId,p.lineId,p.editionId,p.path,p.kind,p.chapter||null,p.roles||[],reader.REV]));
   const template={key,authority:"DERIVED_ONLY",kind:"EDITION",projectId:p.projectId,lineId:p.lineId,editionId:p.editionId,path:p.path,chapter:p.chapter||null,category:p.kind,sourceId:stage.sourceId,sourceVersion:stage.sourceVersion,sourceStageId:stage.objectId,sourceSha256:stage.sha256,sourceStageVersion:stage.destinationVersion,representation:stage.representation,renderRevision:reader.REV,staticAudit:candidate.rendered.staticAudit||null,outline:candidate.rendered.outline.map(x=>({number:x.number,id:x.id})),name:"V6_READING_"+key+".html",mime:"text/html",sha256,bytes:bytes.length};
   function current(){const m=env.stageIO.meta(stage.sourceId),g=env.stageIO.control(stage.sourceId,env.stageBinding),raw=env.stageIO.meta(stage.objectId);return raw&&raw.id===stage.objectId&&raw.version===stage.destinationVersion&&same(p,env.profile(stage.sourceId))&&g&&g.privateApproved===true&&m&&m.id===stage.sourceId&&m.version===stage.sourceVersion&&m.trashed===false&&io.checkBinding(b)&&env.stageIO.checkBinding(env.stageBinding);}
   return save(env,b,key,template,bytes,current);
  });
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
 for(const r of entries){if(!hex(r.key)||keys.has(r.key)||!id(r.objectId)||objects.has(r.objectId)||!id(r.sourceId)||!id(r.sourceStageId)||!hex(r.sourceSha256)||!hex(r.sha256)||!["WRITE_INTENT","VERIFIED"].includes(r.phase)||r.authority!=="DERIVED_ONLY"||!/^[0-9]{1,40}$/.test(r.sourceVersion)||!r.path.startsWith("小說/")||r.chapter!==null&&(!Number.isSafeInteger(r.chapter)||r.chapter<1))throw Error("V6_INDEX_ENTRY");keys.add(r.key);objects.add(r.objectId);}
 const cmp=(a,b)=>a===b?0:a<b?-1:1,versionCmp=(a,b)=>{a=a.replace(/^0+(?=\d)/,"");b=b.replace(/^0+(?=\d)/,"");return a.length-b.length||cmp(a,b);};
 const max=new Map();for(const r of entries){const v=max.get(r.sourceId);if(!v||versionCmp(v,r.sourceVersion)<0)max.set(r.sourceId,r.sourceVersion);}
 const distinct=new Map();for(const r of entries){if(r.chapter===null||versionCmp(r.sourceVersion,max.get(r.sourceId))!==0)continue;const s=distinct.get(r.chapter)||new Set();s.add(r.sourceId);distinct.set(r.chapter,s);}
 const generations=new Map();for(const r of entries){const k=JSON.stringify([r.sourceId,r.sourceVersion]);generations.set(k,(generations.get(k)||0)+1);}
 const sorted=entries.sort((a,b)=>(a.chapter??Number.MAX_SAFE_INTEGER)-(b.chapter??Number.MAX_SAFE_INTEGER)||cmp(a.path,b.path)||cmp(a.sourceId,b.sourceId)||versionCmp(b.sourceVersion,a.sourceVersion)||cmp(a.key,b.key)).map(r=>({key:r.key,path:r.path,chapter:r.chapter,category:r.category,sourceId:r.sourceId,sourceVersion:r.sourceVersion,sourceStageId:r.sourceStageId,sourceSha256:r.sourceSha256,objectId:r.objectId,phase:r.phase,sha256:r.sha256,destinationVersion:r.destinationVersion||null,latestKnown:versionCmp(r.sourceVersion,max.get(r.sourceId))===0,representation:r.representation||null,sourceCurrentVerified:r.sourceCurrentVerified===true,alternateDerivations:generations.get(JSON.stringify([r.sourceId,r.sourceVersion]))>1,chapterConflict:r.chapter!==null&&distinct.get(r.chapter)?.size>1}));
 const chapters=sorted.filter(r=>r.latestKnown&&r.phase==="VERIFIED"&&r.chapter!==null).map(r=>r.chapter);
 return {projectId,lineId,editionId,entries:sorted,highestKnownChapter:chapters.length?Math.max(...chapters):null,authority:"DERIVED_ONLY",coverage:"READING_JOURNAL_ONLY_NOT_FULL_LIBRARY"};
}

function v6RenderReadingIndex(plan){
 const e=x=>String(x).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;"),link=(id,label)=>'<a href="https://drive.google.com/open?id='+e(id)+'">'+label+'</a>';
 return '<!doctype html><html lang="zh-Hant"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src &#39;none&#39;; style-src &#39;unsafe-inline&#39;; base-uri &#39;none&#39;"><title>作品閱讀索引</title><style>body{max-width:52rem;margin:2rem auto;padding:0 1rem;font:16px/1.8 sans-serif;overflow-wrap:anywhere}li{margin:1rem 0}small{opacity:.8}</style></head><body><h1>'+e(plan.projectId)+' / '+e(plan.lineId)+' / '+e(plan.editionId)+'</h1><p>私人衍生索引。最高已保存章號：'+e(plan.highestKnownChapter??"無")+'。此索引只涵蓋閱讀日誌，不代表完整作品或目前來源版本，不具Canon權限。人工修改與當前可讀性需重核。</p><ol>'+plan.entries.map(r=>'<li>'+e(r.path)+'<br><small>版本 '+e(r.sourceVersion)+'｜'+(r.latestKnown?"日誌最新":"歷史")+(r.chapterConflict?"｜同章多來源，待核":"")+(r.alternateDerivations?"｜同來源版本多份衍生閱讀":"")+(r.representation==="NATIVE_STRUCTURE_READING"?"｜原生結構歷史投影":"")+'｜'+e(r.phase)+'</small><br>'+link(r.sourceStageId,"保存原件")+(r.phase==="VERIFIED"?" · "+link(r.objectId,"曾核驗閱讀版"):" · 閱讀版尚未驗證")+'</li>').join("")+'</ol></body></html>';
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
 const env={stageIO:{...stageIO,readPrivate:(id,b)=>ownerOnly(id)?sourceIO.readPrivate(id,b):null},stageBinding,targetIO,targetOwnerOnly:ownerOnly,journal,profile:sourceId=>{
  const g=sourceIO.control(sourceId,stageBinding),p=profileControl.read(sourceId,g),r=g&&g.route;
  if(!p||!g||g.privateApproved!==true||!r||r.status!=="ROUTED"||r.path!==p.path||r.projectId!==p.projectId||r.lineId!==p.lineId||r.chapter!==p.chapter&&p.kind==="chapter")return null;
  return p;
 },indexApproved:scope=>indexControl.read(scope)===true,reserve:()=>budget.reserve({fetch:24,drive:1},5000)};
 const engine=createV6ReadingStore(createV6Reading());
 if(job.kind==="EDITION")return engine.edition(env,b,job.stage,codec);
 if(job.kind==="INDEX")return engine.index(env,b,job.scope,codec);
 throw Error("V6_READING_JOB");
}


/* novel_sync_v6/library_audit.gs */
/* Snapshot audit only. No source, Git, mirror, Canon or permission mutation.
 * Historical receipts are never promoted to fresh byte readback. */
function createV6LibraryAudit(core,format){
 const hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),blob=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x),id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),ver=x=>typeof x==="string"&&/^[0-9]{1,40}$/.test(x),int=x=>Number.isSafeInteger(x)&&x>=0;
 const same=(a,b)=>NovelV5Store.canonical(a)===NovelV5Store.canonical(b),regular=x=>x&&x.type==="blob"&&["100644","100755"].includes(x.mode)&&blob(x.sha)&&int(x.size);
 function plan(input,context=null,projected=false){
  const {snapshot,table,tree,head,placementRows,bindings,excluded}=input||{},l=snapshot?.ledger,v=snapshot?.artifactView||{},b=snapshot?.binding,o=snapshot?.observed;
  if(!l||l.scope!=="user"||l.phase!=="LIVE"||l.complete!==true||l.rosterRefreshRequired||!o||o.inventoryRevision!==l.revision||o.epoch!==l.epoch||o.sharedRosterEmpty!==true||!b||!blob(head)||!tree||tree.truncated!==false||!Array.isArray(tree.tree)||tree.tree.length>100000||!placementRows||!bindings?.transfer||!Array.isArray(excluded))throw Error("V6_AUDIT_SCOPE_REQUIRED");
  core.validate(table);
  const rows=[],folders=Object.create(null),live=r=>r&&r.epoch===l.epoch&&!["UNAVAILABLE_KEEP_HISTORY","NOT_OBSERVED_IN_SCOPE_KEEP_HISTORY"].includes(r.status),deny=new Set(excluded),git=new Map(),byBlob=new Map(),mirrors=new Map(),mirrorArtifacts=new Map(),stages=new Map(),baselines=new Map(),conflicts=new Map(),mirrorHistory=new Map(),archives=new Map(),reading=new Map(),claimed=new Set(),counts=Object.create(null),kinds=Object.create(null);
  const add=(m,k,x)=>{if(!m.has(k))m.set(k,[]);m.get(k).push(x);},key=(...x)=>JSON.stringify(x);
  let metadataRows=0;
  function emit(kind,status,x){
   if(metadataRows>=200000)throw Error("V6_AUDIT_ROW_LIMIT");
   metadataRows++;counts[status]=(counts[status]||0)+1;kinds[kind]=(kinds[kind]||0)+1;
   if(!projected||kind==="DRIVE_REPRESENTATION"||kind==="GIT_PATH")rows.push({kind,status,...x});
  }
  for(const [k,r] of Object.entries(l.rows)){if(!r||!id(k)||r.id!==k)throw Error("V6_AUDIT_LEDGER_ID");if(live(r)&&r.mime==="application/vnd.google-apps.folder")folders[k]=r;}
  const claim=buildV6ClaimIndex(core,format,l,table,b,v);
  // Ephemeral same-invocation graph only; never serialized or reused cross-snapshot.
  if(context)Object.assign(context,{claim,ledger:l,table,binding:b,artifactView:snapshot.artifactView,core,format});
  for(const e of tree.tree){
   if(!e||typeof e.path!=="string"||!e.path||git.has(e.path))throw Error("V6_AUDIT_TREE_ENTRY");git.set(e.path,e);
   if(e.path.startsWith("小說/")&&regular(e))add(byBlob,key(e.sha,e.size),e.path);
  }
  for(const [oid,j] of Object.entries(v.receipts||{})){
   if(!j||j.objectId!==oid||!id(j.sourceId)||!ver(j.sourceVersion)||!hex(j.key)||!hex(j.sha256)||!int(j.bytes)||typeof j.path!=="string"||typeof j.mime!=="string"||!["RAW","NATIVE_TEXT","NATIVE_DOCX"].includes(j.representation))throw Error("V6_AUDIT_STAGE_RECEIPT");
   add(stages,key(j.sourceId,j.sourceVersion,j.representation,j.path),j);
  }
  for(const j of Object.values(placementRows)){
   if(!j||typeof j!=="object")throw Error("V6_AUDIT_PLACEMENT_ROW");
   if(j.kind==="VERIFIED_D2G_BASELINE")add(baselines,key(j.sourceId,j.representation,j.path),j);
   if(j.kind==="VERIFIED_CONFLICT_EDITION")add(conflicts,key(j.sourceId,j.sourceVersion,j.representation,j.originalPath),j);
   if(["MIRROR_PATH_OBSERVED","LEGACY_PATH_HINT"].includes(j.kind))add(mirrorHistory,j.path,j);
   if(j.kind==="VERIFIED_MIRROR_VERSION")add(archives,j.originalPath,j);
   if(["GITHUB_READING_STATE","GITHUB_READING_INDEX_STATE"].includes(j.kind))add(reading,j.path,j);
  }
  function ancestry(r){
   if(!Array.isArray(r.parents)||r.parents.length!==1)return null;
   const chain=[],seen=new Set([r.id]);let p=r.parents[0];
   while(p!==b.rootId){if(seen.has(p)||seen.size>128||!folders[p])return null;seen.add(p);const f=folders[p];if(f.driveId||!Array.isArray(f.parents)||f.parents.length!==1)return null;chain.push(f);p=f.parents[0];}
   return chain;
  }
  function owner(r){return !!(r&&r.originMeta?.ownedByMe===true&&r.originMeta?.shared===false&&r.originMeta?.trashed===false&&!r.driveId);}
  function stageStatus(j){
   if(j.status!=="PRIVATE_VERIFIED")return "STAGE_INTENT_PENDING";
   const r=l.rows[j.objectId];if(!live(r))return "STAGE_NOT_OBSERVED_IN_LEDGER";
   return r.version===j.destinationVersion&&r.name===j.name&&r.mime===j.mime&&owner(r)&&same(r.parents,[bindings.transfer.folderId])&&r.originMeta.size===String(j.bytes)&&r.originMeta.tags?.novelV6Writer===bindings.transfer.writerId&&r.originMeta.tags?.novelV6Intent===j.key?"STAGE_RECEIPT_METADATA_MATCH":"STAGE_METADATA_DIFFERENCE";
  }
  function receiptObject(j,bind,tag){
   const r=l.rows[j.objectId];if(!live(r))return "ARTIFACT_NOT_OBSERVED_IN_LEDGER";
   if(!bind||!owner(r)||r.version!==j.copyVersion||r.name!==j.name||!same(r.parents,[bind.folderId])||r.originMeta.tags?.novelV6Writer!==bind.writerId||r.originMeta.tags?.[tag]!==j.key)return "ARTIFACT_METADATA_DIFFERENCE";
   if(tag==="novelV6Intent"&&(r.mime!==j.mime||r.originMeta.size!==String(j.bytes)))return "ARTIFACT_METADATA_DIFFERENCE";
   if(tag==="novelV6Native"&&r.mime!=="application/vnd.google-apps.document")return "ARTIFACT_METADATA_DIFFERENCE";
   return "ARTIFACT_RECEIPT_METADATA_MATCH";
  }
  const nativeBySource=new Map(),evidenceBySource=new Map();
  for(const [oid,j] of Object.entries(v.nativeReceipts||{})){if(j.objectId!==oid)throw Error("V6_AUDIT_NATIVE_ID");add(nativeBySource,key(j.sourceId,j.sourceVersion),j);}
  for(const [oid,j] of Object.entries(v.evidenceReceipts||{})){if(j.objectId!==oid)throw Error("V6_AUDIT_EVIDENCE_ID");add(evidenceBySource,key(j.sourceId,j.sourceVersion),j);}
  for(const r of Object.values(l.rows)){
   if(!live(r)){emit("DRIVE_HISTORY","SOURCE_HISTORY_ONLY",{sourceId:r.id,version:r.version||null,name:r.name||null});continue;}
   if(r.mime==="application/vnd.google-apps.folder")continue;
   const a=ancestry(r),base={sourceId:r.id,version:r.version||null,name:r.name||null,mime:r.mime||null};
   if(deny.has(r.id)||a?.some(f=>deny.has(f.id)&&f.id!==b.mirrorId)){
    emit("DRIVE_CONTROL","CONTROL_OR_ISOLATED_STORAGE",{...base});continue;
   }
   const managed=core.managedArtifact(r,v);
   if(a?.some(f=>f.id===b.mirrorId)){
    const parts=[];for(const f of a){if(f.id===b.mirrorId)break;parts.unshift(f.name);}
    const names=[...parts,r.name],safe=names.every(x=>typeof x==="string"&&x&&x!=="."&&x!==".."&&!/[\\/\u0000-\u001f]/.test(x));
    if(!safe){emit("DRIVE_MIRROR","MIRROR_PATH_REVIEW",base);continue;}
    const path="小說/"+names.join("/");
    if(managed){add(mirrorArtifacts,path,r);emit("DRIVE_ARTIFACT",managed.status,{...base,path});}
    else add(mirrors,path,r);
    continue;
   }
   if(managed){emit("DRIVE_ARTIFACT",managed.status,{...base});continue;}
   if(!a||!owner(r)){emit("DRIVE_SOURCE","SOURCE_SCOPE_OR_ANCESTRY_REVIEW",base);continue;}
   const route=core.resolve(table,r,folders);
   if(route.status!=="ROUTED"){emit("DRIVE_SOURCE",route.status,base);continue;}
   const p=format.plan(r,route);
   if(p.status!=="PLANNED"){emit("DRIVE_SOURCE","FORMAT_REVIEW",{...base,routePath:route.path});continue;}
   for(const rep of p.representations){
    claimed.add(rep.path);
    const identity={path:rep.path,sourceId:r.id,sourceVersion:r.version,representation:rep.key,mime:rep.mime},c=claim.claim(rep.path,identity),g=git.get(rep.path),st=stages.get(key(r.id,r.version,rep.key,rep.path))||[],bs=baselines.get(key(r.id,rep.key,rep.path))||[],cf=conflicts.get(key(r.id,r.version,rep.key,rep.path))||[],s=st.length===1?st[0]:null,h=bs.length===1?bs[0]:null,ss=s?stageStatus(s):st.length?"STAGE_RECEIPT_COLLISION":"STAGE_RECEIPT_REQUIRED";
    const match=h&&s&&h.verified===true&&h.sourceVersion===r.version&&h.sourceId===r.id&&h.path===rep.path&&h.representation===rep.key&&h.mime===rep.mime&&s.mime===rep.mime&&h.key===s.key&&h.objectId===s.objectId&&h.destinationVersion===s.destinationVersion&&h.sha256===s.sha256&&h.bytes===s.bytes&&blob(h.blob)&&blob(h.commit)&&s.status==="PRIVATE_VERIFIED";
    const alternatives=match?(byBlob.get(key(h.blob,h.bytes))||[]):[],alternate=projected?null:alternatives.filter(x=>x!==rep.path);
    // On the candidate projection we only need existence of another
    // destination. With no current Git entry, every alternate is distinct.
    const elsewhere=projected?alternatives.some(x=>x!==rep.path):alternate.length>0;
    const confirmedConflicts=projected?[]:cf.filter(x=>s&&x.sourceStageKey===s.key&&x.sourceStageObjectId===s.objectId&&x.sourceStageVersion===s.destinationVersion&&x.sha256===s.sha256&&x.bytes===s.bytes&&x.authority==="PARALLEL_CONFLICT_ONLY"&&x.canonSelected===false&&regular(git.get(x.path))&&git.get(x.path).sha===x.blob&&git.get(x.path).size===x.bytes);
    let status;
    if(!c||c.conflict)status="ROUTE_CLAIM_REVIEW";
    else if(!g)status=match&&elsewhere?"CONTENT_ELSEWHERE_RECEIPT_MATCH":"ROUTE_DESTINATION_ABSENT";
    else if(!regular(g))status="GIT_DESTINATION_TYPE_REVIEW";
    else if(!match)status=h&&h.sourceVersion!==r.version?"BASELINE_SOURCE_VERSION_CHANGED":"CURRENT_REPRESENTATION_RECEIPT_REQUIRED";
    else if(g.sha!==h.blob||g.size!==h.bytes)status="GIT_VERSION_DIFFERENCE";
    else status=ss==="STAGE_RECEIPT_METADATA_MATCH"?"ROUTE_RECEIPT_METADATA_MATCH":"ROUTE_GIT_MATCH_PRIVATE_STAGE_REVIEW";
    emit("DRIVE_REPRESENTATION",status,projected?{sourceId:r.id,version:r.version,representation:rep.key,path:rep.path,expectedMime:rep.mime,stageStatus:ss}:{...base,representation:rep.key,path:rep.path,expectedMime:rep.mime,stageStatus:ss,gitBlob:regular(g)?g.sha:null,receiptBlob:match?h.blob:null,receiptVersion:h?.sourceVersion||null,alternateCount:alternate.length,alternatePaths:alternate.slice(0,20),conflictEditionCount:confirmedConflicts.length,conflictEditionPaths:confirmedConflicts.slice(0,20).map(x=>x.path),publicationAuthority:"NOT_ASSESSED",freshByteReadback:false});
   }
   if(p.requiredNativeEvidence.length){
    const copies=nativeBySource.get(key(r.id,r.version))||[],ev=evidenceBySource.get(key(r.id,r.version))||[],unique=k=>{const a=ev.filter(x=>x.kind===k&&x.phase==="VERIFIED");return a.length===1?a[0]:null;},str=unique("STRUCTURE"),ix=unique("REVISION_INDEX"),imageIds=str?.summary?.imageLocators,revisionIds=ix?.summary?.revisionIds;
    const itemStatus=j=>j.phase==="VERIFIED"?receiptObject(j,bindings.nativeEvidence,"novelV6Intent"):"ARTIFACT_INTENT_PENDING";
    function covered(items,kind,coherent){
     if(!Array.isArray(items)||new Set(items).size!==items.length||items.length>1024)return null;
     return items.filter(item=>ev.filter(j=>j.kind===kind&&j.item===item&&coherent(j,item)&&itemStatus(j)==="ARTIFACT_RECEIPT_METADATA_MATCH").length!==1).length;
    }
    emit("NATIVE_COVERAGE","NATIVE_BUNDLE_REVIEW",{...base,copies:copies.length,copyStatus:copies.length===1?receiptObject(copies[0],bindings.native,"novelV6Native"):"NATIVE_COPY_RECEIPT_REQUIRED",structureStatus:str?itemStatus(str):"STRUCTURE_RECEIPT_REQUIRED",revisionIndexStatus:ix?itemStatus(ix):"REVISION_INDEX_REQUIRED",imagesExpected:Array.isArray(imageIds)?imageIds.length:null,imagesPending:covered(imageIds,"IMAGE",(j,item)=>j.summary?.locator===item&&j.summary?.structureSha256===str.summary.structureSha256&&j.summary?.docsRevision===str.summary.docsRevision),unresolvedObjects:Array.isArray(str?.summary?.unresolved)?str.summary.unresolved.length:null,revisionsExposed:Array.isArray(revisionIds)?revisionIds.length:null,revisionsPending:covered(revisionIds,"REVISION_DOCX",(j,item)=>j.summary?.revisionId===item),providerHistoryMayBeIncomplete:true,complete:false});
   }
  }
  for(const j of Object.values(v.receipts||{})){
   const source=l.rows[j.sourceId],current=live(source)&&source.version===j.sourceVersion;
   emit("PRIVATE_STAGE",stageStatus(j),{sourceId:j.sourceId,version:j.sourceVersion,objectId:j.objectId,representation:j.representation,path:j.path,sha256:j.sha256,bytes:j.bytes,currentSourceVersion:!!current,freshByteReadback:false});
  }
  for(const [group,bind,tag] of [[v.nativeReceipts||{},bindings.native,"novelV6Native"],[v.evidenceReceipts||{},bindings.nativeEvidence,"novelV6Intent"]])for(const j of Object.values(group)){
   const current=live(l.rows[j.sourceId])&&l.rows[j.sourceId].version===j.sourceVersion;
   emit("NATIVE_ARTIFACT",j.phase==="WRITE_INTENT"?"ARTIFACT_INTENT_PENDING":receiptObject(j,bind,tag),{sourceId:j.sourceId,version:j.sourceVersion,objectId:j.objectId,artifactKind:j.kind||"COPY",currentSourceVersion:!!current,binaryDiagnostic:j.summary?.binaryDiagnostic?.status||null,freshByteReadback:false});
  }
  for(const j of Object.values(placementRows))if(j.kind==="BINARY_PRIVATE_DIAGNOSTIC")emit("BINARY_DIAGNOSTIC","HISTORICAL_BINARY_DIAGNOSTIC",{sourceId:j.sourceId,version:j.sourceVersion,objectId:j.objectId,diagnosticStatus:j.report?.status||null,sha256:j.report?.sha256||null,freshByteReadback:false});
  for(const e of git.values()){
   if(!e.path.startsWith("小說/")||e.type==="tree")continue;
   const m=[...(mirrors.get(e.path)||[]),...(mirrorArtifacts.get(e.path)||[])],h=mirrorHistory.get(e.path)||[],r=m.length===1?m[0]:null,w=h.length===1?h[0]:null,read=reading.get(e.path)||[],a=archives.get(e.path)||[];
   const mirrorMatch=regular(e)&&r&&w?.kind==="MIRROR_PATH_OBSERVED"&&w.path===e.path&&w.id===r.id&&w.parentId===r.parents[0]&&w.version===r.version&&w.blob===e.sha&&w.bytes===e.size&&owner(r)&&r.originMeta.size===String(e.size)&&hex(w.sha256);
   const archiveMatches=projected?[]:a.filter(x=>{const q=[...(mirrors.get(x.path)||[]),...(mirrorArtifacts.get(x.path)||[])],d=q.length===1?q[0]:null;return d&&d.id===x.id&&d.version===x.version&&d.parents[0]===x.parentId&&owner(d)&&d.originMeta.size===String(x.bytes)&&x.blob===e.sha&&x.bytes===e.size&&hex(x.sha256)&&x.destinationReadbackVerified===true&&x.destinationLocationVerified===true;});
   let status;
   if(!regular(e))status="GIT_ENTRY_TYPE_REVIEW";
   else if(read.length){
    const x=read.length===1?read[0]:null,src=x?.kind==="GITHUB_READING_STATE"?git.get(x.sourcePath):null,parts=x?.volumeRefs||[];
    status=x?.phase==="VERIFIED"&&x.desiredBlob===e.sha&&x.bytes===e.size&&(x.kind==="GITHUB_READING_INDEX_STATE"||regular(src)&&src.sha===x.sourceBlob)&&Array.isArray(parts)&&parts.every(p=>regular(git.get(p.path))&&git.get(p.path).sha===p.blob&&git.get(p.path).size===p.bytes)?"READING_RECEIPT_TREE_MATCH":"READING_RECEIPT_REVIEW";
   }else if(e.path.split("/").some(x=>/衍生閱讀|歷史版本/.test(x))||/_GitHub版本_[a-f0-9]{40}/.test(e.path))status="DERIVED_OR_HISTORY_PATH_REVIEW";
   else if(m.length>1)status="MIRROR_PATH_COLLISION";
   else if(!m.length)status="MIRROR_PATH_NOT_OBSERVED";
   else if(mirrorMatch&&(!mirrorArtifacts.has(e.path)||core.managedArtifact(r,v)?.status==="PRIVATE_MIRROR_REPAIR_VERIFIED"))status="MIRROR_RECEIPT_METADATA_MATCH";
   else if(w?.kind==="LEGACY_PATH_HINT")status="LEGACY_HINT_REQUIRES_ADOPTION";
   else status="MIRROR_RECEIPT_OR_VERSION_REVIEW";
   emit("GIT_PATH",status,projected?{path:e.path,driveCount:m.length,driveIds:m.slice(0,20).map(x=>x.id)}:{path:e.path,blob:regular(e)?e.sha:null,bytes:regular(e)?e.size:null,driveCount:m.length,driveIds:m.slice(0,20).map(x=>x.id),claimedBySource:claimed.has(e.path),archiveMatches:archiveMatches.length,freshByteReadback:false});
  }
  for(const [path,items] of mirrors)if(!git.has(path))emit("DRIVE_MIRROR",items.length>1?"MIRROR_PATH_COLLISION":"MIRROR_ONLY_PATH_REVIEW",{path,driveCount:items.length,driveIds:items.slice(0,20).map(x=>x.id),freshByteReadback:false});
  for(const [path,items] of mirrorHistory)if(!git.has(path))emit("MIRROR_HISTORY","GIT_PATH_HISTORY_ONLY",{path,receiptCount:items.length,freshByteReadback:false});
  for(const [path,items] of reading)if(!git.has(path))emit("READING_HISTORY","READING_PATH_NOT_OBSERVED",{path,receiptCount:items.length,freshByteReadback:false});
  const order=r=>key(r.kind,r.sourceId||"",r.version||"",r.path||"",r.representation||"",r.objectId||"");
  // Full report keeps its exact ordering. Projection retains identical
  // relative order of the two candidate kinds; no sort of discarded rows.
  const ordered=rows.map(r=>({r,k:order(r)})).sort((a,z)=>a.k<z.k?-1:a.k>z.k?1:0).map(x=>x.r);
  if(context)Object.assign(context,{snapshot,tree,folders,git,stages});
  const result={authority:"PRIVATE_SNAPSHOT_DIAGNOSTIC_ONLY",overall:"PARTIAL",coverage:{drive:"USER_CORPUS_METADATA",git:"PINNED_MAIN_NOVEL_TREE",sharedDrives:"EMPTY_ROSTER_OBSERVED",publicationAuthority:"NOT_ASSESSED",freshByteReadback:false},head,routeRevision:table.revision,epoch:l.epoch,rows:ordered,counts,kinds,...(projected?{projection:"BYTE_CANDIDATE_ONLY",metadataRows}:{})};
  if(context)context.plan=result;
  return result;
 }
 return {plan:(input,context=null)=>plan(input,context,false),candidatePlan:(input,context=null)=>plan(input,context,true)};
}

/* Immutable private page chain. Small head and binding in script properties.
 * Snapshot identity depends on report content, not empty replay revisions. */
function v6LibraryAuditSeal(S,io,b){
 if(!b||![b.writerId,b.rootId,b.journalFolderId].every(x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x))||b.rootId===b.journalFolderId)throw Error("V6_AUDIT_BINDING");
 const k=io.digest(S.canonical(["V6_LIBRARY_AUDIT_V1",b.writerId,b.rootId,b.journalFolderId]));if(!/^[a-f0-9]{64}$/.test(k))throw Error("V6_AUDIT_DIGEST");return k;
}
function v6LibraryAuditHead(S,io,b){
 const scope="v6_library_audit",h=io.head(scope),s=io.head(scope+"_binding"),binding=v6LibraryAuditSeal(S,io,b),hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),ref=x=>x&&typeof x.id==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x.id)&&hex(x.sha256);
 if(!h&&!s)return null;
 if(!s||S.canonical(s)!==S.canonical({digest:binding})||!h||h.schema!==1||h.binding!==binding)throw Error("V6_AUDIT_POINTER_OR_SEAL");
 if(h.generation===null){if(S.canonical(h)!==S.canonical({schema:1,binding,generation:null,next:0,total:0,complete:false,ref:null,lastComplete:null}))throw Error("V6_AUDIT_EMPTY_POINTER");return h;}
 if(!hex(h.generation)||!Number.isSafeInteger(h.next)||h.next<0||!Number.isSafeInteger(h.total)||h.total<0||h.total>200000||h.next>h.total||h.complete!==(h.next===h.total)||!ref(h.ref)||h.lastComplete!==null&&!ref(h.lastComplete)||h.complete&&S.canonical(h.lastComplete)!==S.canonical(h.ref))throw Error("V6_AUDIT_POINTER_OR_SEAL");
 return h;
}
function buildV6LibraryAuditPages(S,io,b){
 const scope="v6_library_audit",binding=v6LibraryAuditSeal(S,io,b),canonical=S.canonical,digest=x=>{const v=io.digest(canonical(x));if(!/^[a-f0-9]{64}$/.test(v))throw Error("V6_AUDIT_DIGEST");return v;},same=(x,y)=>canonical(x)===canonical(y);
 function load(ref){
  if(!ref||typeof ref.id!=="string"||!/^[A-Za-z0-9_-]{1,180}$/.test(ref.id)||!/^[a-f0-9]{64}$/.test(ref.sha256||""))throw Error("V6_AUDIT_PAGE_REF");
  const raw=io.get(ref.id);if(typeof raw!=="string"||raw.length>400000||io.digest(raw)!==ref.sha256)throw Error("V6_AUDIT_PAGE_DIGEST");
  const p=JSON.parse(raw);
  if(p.schema!==1||p.binding!==binding||p.authority!=="PRIVATE_SNAPSHOT_DIAGNOSTIC_ONLY"||p.overall!=="PARTIAL"||!Array.isArray(p.rows)||p.rows.length>256||!Number.isSafeInteger(p.start)||p.start<0||p.end!==p.start+p.rows.length||!Number.isSafeInteger(p.total)||p.end>p.total||p.snapshotComplete!==(p.end===p.total)||!/^[a-f0-9]{64}$/.test(p.generation||"")||p.coverage?.freshByteReadback!==false)throw Error("V6_AUDIT_PAGE_IDENTITY");
  return p;
 }
 function head(){const h=v6LibraryAuditHead(S,io,b);if(h&&h.ref){const p=load(h.ref);if(p.generation!==h.generation||p.end!==h.next||p.total!==h.total)throw Error("V6_AUDIT_HEAD_PAGE");}return h;}
 function step(plan,options,guard){
  if(!plan||plan.projection!==undefined||plan.authority!=="PRIVATE_SNAPSHOT_DIAGNOSTIC_ONLY"||plan.overall!=="PARTIAL"||plan.coverage?.freshByteReadback!==false||!Array.isArray(plan.rows)||plan.rows.length>200000||!options||!Number.isSafeInteger(options.pageSize)||options.pageSize<1||options.pageSize>256||typeof options.inputPin!=="string"||!/^[a-f0-9]{64}$/.test(options.inputPin)||typeof guard!=="function")throw Error("V6_AUDIT_PAGE_INPUT");
  const generation=digest([options.inputPin,plan]),h=head();
  if(!h&&options.allowInitialize!==true)throw Error("V6_AUDIT_INITIALIZATION_REQUIRED");
  if(!guard())return {status:"AUDIT_INPUT_CHANGED",overall:"PARTIAL"};
  if(!h){
   const initial={schema:1,binding,generation:null,next:0,total:0,complete:false,ref:null,lastComplete:null};
   // Seal before creating any Drive report page, so the next inventory
   // freshness check can recognize this exact private namespace.
   io.setHead(scope+"_binding",{digest:binding});if(!same(io.head(scope+"_binding"),{digest:binding}))throw Error("V6_AUDIT_SEAL_READBACK");
   io.setHead(scope,initial);if(!same(head(),initial))throw Error("V6_AUDIT_POINTER_READBACK");
   return {status:"AUDIT_STORE_INITIALIZED",overall:"PARTIAL",progress:{next:0,total:plan.rows.length,snapshotComplete:false}};
  }
  if(h&&h.generation===generation&&h.complete)return {status:"AUDIT_SNAPSHOT_ALREADY_RECORDED",overall:"PARTIAL",progress:{next:h.next,total:h.total,snapshotComplete:true}};
  const resume=h&&h.generation===generation,start=resume?h.next:0,total=plan.rows.length;
  if(resume&&h.total!==total)throw Error("V6_AUDIT_GENERATION_SIZE");
  let end=Math.min(start+options.pageSize,total),page;
  do{
   page={schema:1,binding,generation,authority:plan.authority,overall:"PARTIAL",coverage:plan.coverage,head:plan.head,routeRevision:plan.routeRevision,epoch:plan.epoch,start,end,total,rows:plan.rows.slice(start,end),counts:plan.counts,kinds:plan.kinds,snapshotComplete:end===total,previousPage:resume?h.ref:null,previousGeneration:!resume&&h?h.ref:null};
   if(canonical(page).length<=400000)break;
   if(end<=start+1)throw Error("V6_AUDIT_PAGE_SIZE");end=Math.max(start+1,start+Math.floor((end-start)/2));
  }while(true);
  const raw=canonical(page),sha256=io.digest(raw),ref={id:io.put(scope,raw),sha256};
  if(!same(load(ref),page))throw Error("V6_AUDIT_PAGE_READBACK");
  if(!guard()||!same(v6LibraryAuditHead(S,io,b),h))return {status:"AUDIT_INPUT_CHANGED",overall:"PARTIAL"};
  const next={schema:1,binding,generation,next:end,total,complete:end===total,ref,lastComplete:end===total?ref:h?.lastComplete||null};
  io.setHead(scope,next);if(!same(head(),next))throw Error("V6_AUDIT_POINTER_READBACK");
  return {status:next.complete?"AUDIT_SNAPSHOT_RECORDED":"AUDIT_SNAPSHOT_PROGRESS",overall:"PARTIAL",progress:{next:end,total,snapshotComplete:next.complete}};
 }
 function latest(completeOnly=false){
  const h=head();if(!h||!h.ref)return null;
  const ref=completeOnly?h.lastComplete:h.ref;if(!ref)return null;const page=load(ref);
  if(completeOnly&&!page.snapshotComplete)throw Error("V6_AUDIT_COMPLETE_POINTER");
  return {ref,page};
 }
 function previous(ref){const p=load(ref);return {ref,page:p};}
 function preceding(ref){
  const current=load(ref);if(!current.previousPage){if(current.start!==0)throw Error("V6_AUDIT_PAGE_CHAIN");return null;}
  const p=load(current.previousPage);
  if(p.generation!==current.generation||p.end!==current.start||p.start>=current.start||p.total!==current.total||p.head!==current.head||p.routeRevision!==current.routeRevision||p.epoch!==current.epoch||!same(p.counts,current.counts)||!same(p.kinds,current.kinds)||!same(p.coverage,current.coverage))throw Error("V6_AUDIT_PAGE_CHAIN");
  return {ref:current.previousPage,page:p};
 }
 return {step,latest,previous,preceding};
}

function novelV6LibraryAuditLane_(cfg,budget){
 const props=PropertiesService.getScriptProperties(),S=NovelV5Store,b=cfg.bindings.placement,io=novelV5PrivateIO_(b.journalFolderId,cfg.writerId),read=k=>JSON.parse(props.getProperty(k)||"null"),same=(a,z)=>S.canonical(a)===S.canonical(z),inv=read("NOVEL_RULE_INVENTORY_CONFIG"),pageSize=cfg.auditPageSize===undefined?128:cfg.auditPageSize;
 if(cfg.auditApproved!==true||!Number.isSafeInteger(pageSize)||pageSize<1||pageSize>256)return {status:"AUDIT_APPROVAL_REQUIRED",overall:"PARTIAL"};
 if(!inv||inv.writerId!==cfg.writerId||inv.rootId!==b.rootId||!same(inv.v6TransferBinding,cfg.bindings.transfer)||!same(inv.v6PlacementBinding,b)||!same(inv.v6NativeBinding||null,cfg.bindings.native||null)||!same(inv.v6NativeEvidenceBinding||null,cfg.bindings.nativeEvidence||null))throw Error("V6_AUDIT_INVENTORY_BINDING");
 let held=false;
 return io.lock(()=>{held=true;try{
  if(!same(read("NOVEL_V6_RUNTIME_CONFIG"),cfg))throw Error("V6_AUDIT_CONFIG_CHANGED");
  const route=novelV6ReadRouteTable_(()=>held,false),snap=novelV6ReadClaimSnapshotUnderLock_(()=>held,b,true),head=nsGh_("/git/ref/heads/main").object.sha,tree=novelV6ReadingTreeAt_(head);
  if(nsGh_("/git/ref/heads/main").object.sha!==head)throw Error("V6_AUDIT_GIT_HEAD_CHANGED");
  budget.check();
  const plan=createV6LibraryAudit(createRuleCore(),createV6FormatPolicy()).plan({snapshot:snap,table:route.table,tree,head,placementRows:snap.placementRows,bindings:cfg.bindings,excluded:v6RuntimeExcludedIds(cfg.bindings,inv,props)}),pin=io.digest(S.canonical([cfg.revision,route.seal,b.writerId,b.rootId,b.journalFolderId]));
  const guard=()=>{
   budget.check();
   if(!held||!same(read("NOVEL_V6_RUNTIME_CONFIG"),cfg)||!same(read("NOVEL_RULE_INVENTORY_CONFIG"),inv)||!same(novelV6ReadRouteTable_(()=>held,false).seal,route.seal))return false;
   snap.recheck();return nsGh_("/git/ref/heads/main").object.sha===head;
  };
  budget.reserve({drive:28,blob:9,fetch:3},10000);
  return buildV6LibraryAuditPages(S,io,b).step(plan,{inputPin:pin,pageSize,allowInitialize:cfg.auditInitialize===true},guard);
 }finally{held=false;}});
}
// Explicit owner-only read. No execution log, no publication, no mutation.
// Without an argument returns latest complete historical snapshot page.
function novelV6LibraryAuditLatest(completeOnly=true){return novelV6LibraryAuditRead_(pages=>pages.latest(completeOnly!==false));}
function novelV6LibraryAuditPrevious(ref){return novelV6LibraryAuditRead_(pages=>pages.preceding(ref));}
function novelV6LibraryAuditRead_(read){
 const props=PropertiesService.getScriptProperties(),cfg=JSON.parse(props.getProperty("NOVEL_V6_RUNTIME_CONFIG")||"null"),inv=JSON.parse(props.getProperty("NOVEL_RULE_INVENTORY_CONFIG")||"null"),b=cfg?.bindings?.placement;
 if(!cfg||cfg.writerId!==ScriptApp.getScriptId()||cfg.isolated!==true||cfg.auditApproved!==true||!b||b.writerId!==cfg.writerId||!inv||NovelV5Store.canonical(inv.v6PlacementBinding)!==NovelV5Store.canonical(b)||novelV5ActiveBudget_)throw Error("V6_AUDIT_READ_AUTHORITY");
 const retry="NOVEL_V6_AUDIT_READ_RETRY",budget=NovelV5Budget.create(()=>Date.now(),()=>props.getProperty(retry),t=>props.setProperty(retry,String(t)),{ms:30000,fetch:0,drive:24,blob:12});
 novelV5ActiveBudget_=budget;
 try{const io=novelV5PrivateIO_(b.journalFolderId,b.writerId);return io.lock(()=>read(buildV6LibraryAuditPages(NovelV5Store,io,b)));}
 finally{novelV5ActiveBudget_=null;}
}

function testV6LibraryAudit(S,core,format){
 const out=[],ok=(n,x)=>{if(!x)throw Error(n);out.push(n)},fails=f=>{try{f();return false}catch(e){return true}},sha="a".repeat(64),blob="b".repeat(40),head="c".repeat(40),folder="小說/Test/01_章節/GEMINI_120章起",path=folder+"/121_章_Gemini版.txt",b={writerId:"writer",rootId:"root",mirrorId:"mirror",journalFolderId:"pj",anchor:[{id:"mirror",name:"小說"}]},transfer={writerId:"writer",rootId:"root",folderId:"raw",journalFolderId:"tj"},table={schema:1,revision:1,rules:[{key:"r",kind:"folder",sourceId:"src",parentId:"root",sourceName:"Gemini",destination:folder,layout:"chapter",format:"auto",reviewed:true,projectId:"p",lineId:"l",edition:"parallel",firstChapter:120}]};
 const owner=(size,tags={})=>({ownedByMe:true,shared:false,trashed:false,size:String(size),tags}),f=(id,name,parent)=>({id,name,mime:"application/vnd.google-apps.folder",version:"1",parents:[parent],epoch:"e",originMeta:owner(0)}),source=(id,name,parent,mime="text/plain",version="7",size=3,tags={})=>({id,name,parents:[parent],mime,version,epoch:"e",originMeta:owner(size,tags)}),g=(path,sha=blob,size=3)=>({path,type:"blob",mode:"100644",sha,size});
 function fixture(){
  const stage={key:sha,status:"PRIVATE_VERIFIED",sourceId:"doc",sourceVersion:"7",representation:"RAW",mime:"text/plain",path,objectId:"stage",destinationVersion:"1",sha256:sha,bytes:3,name:"raw.txt"};
  const rows={src:f("src","Gemini","root"),mirror:f("mirror","小說","root"),test:f("test","Test","mirror"),chapters:f("chapters","01_章節","test"),chapter:f("chapter","GEMINI_120章起","chapters"),raw:f("raw","原件","root"),doc:source("doc","121_章.txt","src"),stage:source("stage","raw.txt","raw","text/plain","1",3,{novelV6Writer:"writer",novelV6Intent:sha}),copy:source("copy","121_章_Gemini版.txt","chapter","text/plain","1")};
  const ledger={scope:"user",phase:"LIVE",complete:true,epoch:"e",revision:1,rows},artifactView={verifiedBinding:true,writerId:"writer",folderId:"raw",receipts:{stage}};
  return {snapshot:{ledger,binding:b,observed:{inventoryRevision:1,epoch:"e",sharedRosterEmpty:true},artifactView},table,head,tree:{truncated:false,tree:[g(path)]},placementRows:{base:{...stage,kind:"VERIFIED_D2G_BASELINE",verified:true,blob,commit:head},mirror:{kind:"MIRROR_PATH_OBSERVED",path,id:"copy",parentId:"chapter",version:"1",blob,sha256:sha,bytes:3,sourceCommit:head}},bindings:{transfer,placement:b},excluded:["raw","pj","tj","mirror"]};
 }
 const verifyProjection=x=>{
  const planner=createV6LibraryAudit(core,format),full=planner.plan(x),projection=planner.candidatePlan(x);
  const expected=full.rows.filter(r=>["DRIVE_REPRESENTATION","GIT_PATH"].includes(r.kind)).map(r=>r.kind==="DRIVE_REPRESENTATION"?{kind:r.kind,status:r.status,sourceId:r.sourceId,version:r.version,representation:r.representation,path:r.path,expectedMime:r.expectedMime,stageStatus:r.stageStatus}:{kind:r.kind,status:r.status,path:r.path,driveCount:r.driveCount,driveIds:r.driveIds});
  if(S.canonical(projection.rows)!==S.canonical(expected)||S.canonical(projection.kinds)!==S.canonical(full.kinds)||S.canonical(projection.counts)!==S.canonical(full.counts)||projection.metadataRows!==full.rows.length||projection.coverage.freshByteReadback!==false)throw Error("candidate projection differs from complete report");
  return {full,projection};
 };
 const run=x=>verifyProjection(x).full,find=(p,k)=>p.rows.find(x=>x.kind===k),change=fn=>{const x=fixture();fn(x);return run(x);};
 let p=run(fixture());ok("route receipt metadata match is not fresh byte proof",find(p,"DRIVE_REPRESENTATION").status==="ROUTE_RECEIPT_METADATA_MATCH"&&p.overall==="PARTIAL"&&p.coverage.freshByteReadback===false);
 ok("mirror path receipt independently matched",find(p,"GIT_PATH").status==="MIRROR_RECEIPT_METADATA_MATCH");
 function repaired(x,strip=false){
  const key="e".repeat(64),candidateKey="f".repeat(64),originalId="old",j={operation:"G2D_LEGACY_REPAIR",key,objectId:"copy",candidateKey,originalId,path,parentId:"chapter",name:x.snapshot.ledger.rows.copy.name,sha256:sha},r={kind:"VERIFIED_LEGACY_REPAIR",intentKey:key,candidateKey,originalId,originalPreserved:true,canonSelected:false,path,id:"copy",parentId:"chapter",version:"1",blob,sha256:sha,bytes:3,mime:"text/plain",destinationReadbackVerified:true,destinationLocationVerified:true};
  Object.assign(x.snapshot.artifactView,{mirrorVerifiedBinding:true,mirrorWriterId:"writer",mirrorReceipts:{copy:{intent:j,receipt:r}}});
  x.snapshot.ledger.rows.copy.originMeta.tags=strip?{}:{novelV6Writer:"writer",novelV6Placement:key};
 }
 ok("verified legacy repair matches ordinary mirror path without claiming fresh proof",find(change(x=>repaired(x)),"GIT_PATH").status==="MIRROR_RECEIPT_METADATA_MATCH");
 ok("stripped repair markers cannot assert mirror metadata match",find(change(x=>repaired(x,true)),"GIT_PATH").status==="MIRROR_RECEIPT_OR_VERSION_REVIEW");
 ok("private stage excluded from source routing",p.rows.filter(r=>r.kind==="DRIVE_REPRESENTATION").length===1&&find(p,"PRIVATE_STAGE").status==="STAGE_RECEIPT_METADATA_MATCH");
 p=change(x=>x.snapshot.ledger.rows.doc.version="8");ok("stale source version",find(p,"DRIVE_REPRESENTATION").status==="BASELINE_SOURCE_VERSION_CHANGED"&&find(p,"PRIVATE_STAGE").currentSourceVersion===false);
 p=change(x=>x.tree.tree=[g(folder+"/移動.txt")]);ok("wrong location distinct from correct route",find(p,"DRIVE_REPRESENTATION").status==="CONTENT_ELSEWHERE_RECEIPT_MATCH");
 ok("different Git blob",find(change(x=>x.tree.tree=[g(path,"d".repeat(40))]),"DRIVE_REPRESENTATION").status==="GIT_VERSION_DIFFERENCE");
 ok("missing stage ledger row does not assert actual deletion",find(change(x=>delete x.snapshot.ledger.rows.stage),"DRIVE_REPRESENTATION").stageStatus==="STAGE_NOT_OBSERVED_IN_LEDGER");
 ok("stage metadata mismatch",find(change(x=>x.snapshot.ledger.rows.stage.version="2"),"DRIVE_REPRESENTATION").status==="ROUTE_GIT_MATCH_PRIVATE_STAGE_REVIEW");
 ok("chapter collision",change(x=>x.snapshot.ledger.rows.other=source("other","121_另一章.txt","src")).rows.filter(r=>r.status==="ROUTE_CLAIM_REVIEW").length===2);
 ok("duplicate mirror path",find(change(x=>x.snapshot.ledger.rows.extra=source("extra","121_章_Gemini版.txt","chapter","text/plain","1")),"GIT_PATH").status==="MIRROR_PATH_COLLISION");
 ok("legacy hint not proof",find(change(x=>x.placementRows.mirror={kind:"LEGACY_PATH_HINT",path,objectId:"copy"}),"GIT_PATH").status==="LEGACY_HINT_REQUIRES_ADOPTION");
 p=change(x=>x.tree.tree=[]);ok("missing route and mirror-only path",find(p,"DRIVE_REPRESENTATION").status==="ROUTE_DESTINATION_ABSENT"&&find(p,"DRIVE_MIRROR").status==="MIRROR_ONLY_PATH_REVIEW");
 ok("unclassified files visible",change(x=>x.snapshot.ledger.rows.unknown=source("unknown","備忘.txt","root")).rows.some(r=>r.sourceId==="unknown"&&r.status==="UNCLASSIFIED"));
 ok("removed source history",change(x=>x.snapshot.ledger.rows.old={id:"old",status:"UNAVAILABLE_KEEP_HISTORY",epoch:"e"}).rows.some(r=>r.sourceId==="old"&&r.kind==="DRIVE_HISTORY"));
 ok("symlink review",change(x=>x.tree.tree.push({...g("小說/Test/link"),mode:"120000"})).rows.some(r=>r.status==="GIT_ENTRY_TYPE_REVIEW"));
 ok("unmanaged derivative-looking path review",change(x=>x.tree.tree.push(g("小說/Test/衍生閱讀/手寫.md"))).rows.some(r=>r.status==="DERIVED_OR_HISTORY_PATH_REVIEW"));
 p=change(x=>{x.snapshot.ledger.rows.doc.mime="application/vnd.google-apps.document";x.snapshot.ledger.rows.doc.name="121_章";});ok("Docs TXT DOCX and native gaps separate",p.rows.filter(r=>r.kind==="DRIVE_REPRESENTATION").length===2&&find(p,"NATIVE_COVERAGE").status==="NATIVE_BUNDLE_REVIEW");
 ok("shared scope rejected",fails(()=>change(x=>x.snapshot.observed.sharedRosterEmpty=false)));
 ok("truncated tree rejected",fails(()=>change(x=>x.tree.truncated=true)));
 ok("duplicate tree rejected",fails(()=>change(x=>x.tree.tree.push(g(path)))));
 ok("empty replay does not reset report",S.canonical(run(fixture()))===S.canonical(change(x=>{x.snapshot.ledger.revision=2;x.snapshot.observed.inventoryRevision=2;})));
 let pair=verifyProjection(fixture());ok("projection retains exact two candidate kinds and all denominator counts",pair.projection.rows.length===2&&pair.projection.metadataRows>pair.projection.rows.length);
 const bulk=fixture();for(let i=0;i<1000;i++){let id="history"+i;bulk.snapshot.ledger.rows[id]={id,status:"UNAVAILABLE_KEEP_HISTORY",epoch:"e"};}
 pair=verifyProjection(bulk);ok("1000 history rows counted but not retained or sorted by candidate projection",pair.projection.rows.length===2&&pair.projection.metadataRows===pair.full.rows.length&&pair.projection.kinds.DRIVE_HISTORY===1000);
 const repeated=fixture();repeated.tree.tree=[];for(let i=0;i<1000;i++)repeated.tree.tree.push(g("小說/Test/other/"+i+".txt"));
 pair=verifyProjection(repeated);ok("many equal-content alternate paths preserve exact route status and denominator",pair.projection.rows.find(r=>r.kind==="DRIVE_REPRESENTATION").status==="CONTENT_ELSEWHERE_RECEIPT_MATCH"&&pair.full.rows.find(r=>r.kind==="DRIVE_REPRESENTATION").alternateCount===1000);
 const native=fixture();native.snapshot.ledger.rows.doc.mime="application/vnd.google-apps.document";native.snapshot.ledger.rows.doc.name="121_章";pair=verifyProjection(native);ok("native coverage remains counted without retaining its diagnostic detail",pair.projection.kinds.NATIVE_COVERAGE===1&&pair.projection.rows.every(r=>r.kind!=="NATIVE_COVERAGE"));
 return out;
}
function testV6LibraryAuditPages(S){
 const out=[],ok=(n,x)=>{if(!x)throw Error(n);out.push(n)},fails=f=>{try{f();return false}catch(e){return true}},digest=s=>{let h=2166136261;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);},b={writerId:"writer",rootId:"root",journalFolderId:"pj"},options={inputPin:"a".repeat(64),pageSize:2,allowInitialize:true},plan={authority:"PRIVATE_SNAPSHOT_DIAGNOSTIC_ONLY",overall:"PARTIAL",coverage:{freshByteReadback:false},head:"b".repeat(40),routeRevision:1,epoch:"e",rows:[{kind:"x",status:"a"},{kind:"x",status:"b"},{kind:"x",status:"c"}],counts:{a:1,b:1,c:1},kinds:{x:3}};
 function fixture(){const f={heads:new Map(),objects:new Map(),seq:0,allowed:true};f.io={digest,head:k=>f.heads.get(k)||null,setHead:(k,v)=>f.heads.set(k,v),put:(k,v)=>{const id="obj"+(++f.seq);f.objects.set(id,v);return id;},get:k=>f.objects.get(k)};f.open=()=>buildV6LibraryAuditPages(S,f.io,b);f.step=(p=plan,o=options,guard=()=>f.allowed)=>f.open().step(p,o,guard);return f;}
 let f=fixture();ok("initialization explicit",fails(()=>f.step(plan,{...options,allowInitialize:false})));
 ok("candidate projection cannot be published as a full library report",fails(()=>f.step({...plan,projection:"BYTE_CANDIDATE_ONLY",metadataRows:100})));
 ok("seal precedes report writes",f.step().status==="AUDIT_STORE_INITIALIZED"&&f.seq===0&&f.open().latest()===null);
 ok("bounded first page not complete",f.step().status==="AUDIT_SNAPSHOT_PROGRESS"&&f.open().latest().page.end===2&&f.open().latest(true)===null);
 const first=f.open().latest();ok("next invocation resumes",f.step().status==="AUDIT_SNAPSHOT_RECORDED"&&f.open().latest(true).page.previousPage.id===first.ref.id);
 ok("same snapshot no repeated write",f.step().status==="AUDIT_SNAPSHOT_ALREADY_RECORDED"&&f.seq===2);
 const old=f.open().latest(true),changed={...plan,head:"c".repeat(40)};ok("new generation preserves previous complete report",f.step(changed).status==="AUDIT_SNAPSHOT_PROGRESS"&&f.open().latest().page.start===0&&f.open().latest(true).ref.id===old.ref.id);
 ok("history accessible by exact reference",f.open().previous(first.ref).page.end===2);
 ok("verified contiguous previous-page traversal",f.open().preceding(old.ref).ref.id===first.ref.id&&f.open().preceding(first.ref)===null);
 const raw=f.objects.get(first.ref.id);f.objects.set(first.ref.id,"bad");ok("historical page tampering detected on traversal",fails(()=>f.open().preceding(old.ref)));f.objects.set(first.ref.id,raw);
 const current=f.open().latest();f.objects.set(current.ref.id,"corrupted");ok("tampered page blocks continuation",fails(()=>f.step(changed)));
 f=fixture();f.step();let calls=0;ok("changed guard after write does not advance",f.step(plan,options,()=>++calls===1).status==="AUDIT_INPUT_CHANGED"&&f.open().latest()===null&&f.seq===1);
 f=fixture();f.step();f.heads.delete("v6_library_audit_binding");ok("partial seal refused",fails(()=>f.step()));
 f=fixture();f.step();f.allowed=false;ok("revocation blocks write",f.step().status==="AUDIT_INPUT_CHANGED"&&f.seq===0);
 f=fixture();f.step();f.step();ok("changed binding cannot read page",fails(()=>buildV6LibraryAuditPages(S,f.io,{...b,rootId:"another"}).latest()));
 return out;
}


/* 54: independently discover exact text already present in Git for the
 * explicitly reviewed Franiya restart project. Private receipts only.
 * No guess from title, no source modification, no route or Canon grant. */
const V6_REVERSE_MATCH_SCOPE_54=Object.freeze({rootName:"全球劇變末世（芙蘭妮雅線）｜重啟新版（設定與正文）",subfolder:"01_正文",project:"小說/全球劇變末世（芙蘭妮雅線）",archive:"小說/全球劇變末世（芙蘭妮雅線）/重啟新版_Drive原文封存/"});
function v6ReverseMatchTree54(tree,head,scope){
 const hash=x=>/^[a-f0-9]{40}$/.test(x||""),m=new Map(),paths=new Set();
 if(!hash(head)||!hash(tree?.sha)||tree.truncated!==false||!Array.isArray(tree.tree)||tree.tree.length>100000)throw Error("V6_REVERSE_TREE");
 for(const r of tree.tree){
  if(!r||typeof r.path!=="string"||!r.path||paths.has(r.path))throw Error("V6_REVERSE_TREE_PATH");
  paths.add(r.path);
  if(r.type!=="blob")continue;
  if(!hash(r.sha)||!Number.isSafeInteger(r.size)||r.size<0)throw Error("V6_REVERSE_TREE_BLOB");
  if(!["100644","100755"].includes(r.mode))continue;
  const k=r.sha+":"+r.size;if(!m.has(k))m.set(k,[]);m.get(k).push(r.path);
 }
 if(!paths.has(scope.project))throw Error("V6_REVERSE_PROJECT");
 return m;
}
function v6ReverseMatch54(env,scope,source,treeIndex){
 const before=env.meta(source.id),same=(a,b)=>env.canonical(a)===env.canonical(b);
 if(!same(before,source)||!env.authorized(source))throw Error("V6_REVERSE_SOURCE_CHANGED");
 const bytes=env.exportText(source);
 if(!bytes||!Number.isSafeInteger(bytes.length)||bytes.length>env.maxBytes)throw Error("V6_REVERSE_EXPORT_LIMIT");
 const blob=env.gitBlob(bytes),sha256=env.digestBytes(bytes);
 if(!/^[a-f0-9]{40}$/.test(blob)||!/^[a-f0-9]{64}$/.test(sha256))throw Error("V6_REVERSE_DIGEST");
 const all=treeIndex.get(blob+":"+bytes.length)||[],inProject=all.filter(p=>p.startsWith(scope.project+"/")),archived=inProject.filter(p=>p.startsWith(scope.archive)&&p.endsWith(".txt"));
 let status="REVERSE_TEXT_NOT_IN_PINNED_GIT",path=null;
 if(all.length){
  // Full equality of the actual Git blob and the native export, not just
  // matching titles or hash metadata. A unique reviewed archive is a
  // candidate only; multiple versions/paths remain explicit review.
  const git=env.gitBytes(blob);
  if(git.length!==bytes.length||env.digestBytes(git)!==sha256||Array.from(git).some((x,i)=>(x&255)!==(bytes[i]&255)))throw Error("V6_REVERSE_GIT_BYTES");
  if(archived.length===1&&inProject.length===1&&all.length===1){status="REVERSE_EXACT_ARCHIVE_CANDIDATE";path=archived[0];}
  else status=inProject.length?"REVERSE_EXACT_MULTIPLE_OR_NONARCHIVE_REVIEW":"REVERSE_EXACT_OTHER_SCOPE_REVIEW";
 }
 if(!same(env.meta(source.id),before)||!env.authorized(source)||!env.current())throw Error("V6_REVERSE_SOURCE_CHANGED");
 return {sourceId:source.id,sourceVersion:source.version,sourceName:source.name,bytes:bytes.length,blob,sha256,status,path,matchCount:all.length,projectMatchCount:inProject.length,archiveMatchCount:archived.length,sourceTextVerified:true,publicWritesAuthorized:false,routeApproved:false,nativeOriginalVerified:false};
}
function v6ReverseMatchStep54(S,env,scope){
 const same=(a,b)=>S.canonical(a)===S.canonical(b),roster=env.roster(),head=env.head(),tree=env.tree(head),idx=v6ReverseMatchTree54(tree,head,scope);
 if(!Array.isArray(roster)||roster.length>128||new Set(roster.map(x=>x.id)).size!==roster.length||roster.some(x=>!v6SharedFileId(x.id)||!/^\d{1,40}$/.test(x.version||""))||!env.current())throw Error("V6_REVERSE_ROSTER");
 const pin=env.digest(S.canonical([scope,head,tree.sha,roster])),old=env.read();
 const check=()=>env.current()&&env.head()===head&&same(env.roster(),roster);
 if(old&&old.schema!==1)throw Error("V6_REVERSE_STATE");
 const r=old?.pin===pin?old:{schema:1,pin,head,tree:tree.sha,next:0,total:roster.length,rows:[]};
 if(r.head!==head||r.tree!==tree.sha||r.total!==roster.length||!Number.isSafeInteger(r.next)||r.next<0||r.next>r.total||!Array.isArray(r.rows)||r.rows.length!==r.next||r.rows.some((x,i)=>x.sourceId!==roster[i].id||x.sourceVersion!==roster[i].version||x.sourceName!==roster[i].name||!["REVERSE_EXACT_ARCHIVE_CANDIDATE","REVERSE_EXACT_MULTIPLE_OR_NONARCHIVE_REVIEW","REVERSE_EXACT_OTHER_SCOPE_REVIEW","REVERSE_TEXT_NOT_IN_PINNED_GIT"].includes(x.status)||x.sourceTextVerified!==true||x.routeApproved!==false||x.publicWritesAuthorized!==false||x.nativeOriginalVerified!==false||!Number.isSafeInteger(x.bytes)||x.bytes<0||x.bytes>env.maxBytes||!/^[a-f0-9]{40}$/.test(x.blob||"")||!/^[a-f0-9]{64}$/.test(x.sha256||"")||![x.matchCount,x.projectMatchCount,x.archiveMatchCount].every(n=>Number.isSafeInteger(n)&&n>=0)||x.archiveMatchCount>x.projectMatchCount||x.projectMatchCount>x.matchCount||x.status==="REVERSE_EXACT_ARCHIVE_CANDIDATE"&&(x.matchCount!==1||x.projectMatchCount!==1||x.archiveMatchCount!==1||typeof x.path!=="string"||!x.path.startsWith(scope.archive)||!x.path.endsWith(".txt")||!(idx.get(x.blob+":"+x.bytes)||[]).includes(x.path))||x.status!=="REVERSE_EXACT_ARCHIVE_CANDIDATE"&&x.path!==null))throw Error("V6_REVERSE_STATE_IDENTITY");
 const summary=(status,n)=>{
  const claims=new Map();for(const x of n.rows)if(x.status==="REVERSE_EXACT_ARCHIVE_CANDIDATE")claims.set(x.path,(claims.get(x.path)||0)+1);
  const exactArchiveCandidates=n.rows.filter(x=>x.status==="REVERSE_EXACT_ARCHIVE_CANDIDATE"&&claims.get(x.path)===1).length;
  return {status,overall:"PARTIAL",scope:"ONE_REVIEWED_PROJECT",processed:n.next,total:n.total,exactArchiveCandidates,review:n.next-exactArchiveCandidates,head,wholeDriveVerified:false,routeApproved:false,publicWritesAuthorized:false,nativeOriginalVerified:false};
 };
 if(r.next===r.total){if(!check())throw Error("V6_REVERSE_ROSTER_CHANGED");if(!same(old,r))env.write(r);return summary("REVERSE_MATCH_SNAPSHOT_RECORDED",r);}
 const row=v6ReverseMatch54(env,scope,roster[r.next],idx);
 if(!check()||!same(env.read(),old))throw Error("V6_REVERSE_ROSTER_CHANGED");
 const next={...r,next:r.next+1,rows:[...r.rows,row]};
 env.write(next);if(!same(env.read(),next))throw Error("V6_REVERSE_STATE_READBACK");
 return summary(next.next===next.total?"REVERSE_MATCH_SNAPSHOT_RECORDED":"REVERSE_MATCH_PROGRESS",next);
}
function novelV6ReverseMatchLane54_(cfg,budget){
 const p=PropertiesService.getScriptProperties(),S=NovelV5Store,b=cfg.bindings.placement,writer=ScriptApp.getScriptId(),scope=V6_REVERSE_MATCH_SCOPE_54,raw=p.getProperty("NOVEL_V6_RUNTIME_CONFIG"),same=(a,z)=>S.canonical(a)===S.canonical(z);
 if(cfg.reverseMatchApproved!==true||cfg.writerId!==writer||cfg.isolated!==true||cfg.publicWritesEnabled!==false||!same(JSON.parse(raw||"null"),cfg)||!cfg.bindings.transfer||b.writerId!==writer||b.rootId!==cfg.bindings.transfer.rootId)return {status:"REVERSE_MATCH_APPROVAL_REQUIRED",overall:"PARTIAL"};
 const io=novelV5PrivateIO_(b.journalFolderId,writer),ns="v6_reverse_match_54",F="application/vnd.google-apps.folder",D="application/vnd.google-apps.document",fields="id,name,mimeType,parents,version,ownedByMe,shared,trashed,driveId,appProperties,capabilities(canDownload)";
 const meta=id=>novelV5Call_("drive",()=>Drive.Files.get(id,{fields,supportsAllDrives:true})),owner=id=>{const x=novelV5Call_("drive",()=>Drive.Permissions.list(id,{fields:"nextPageToken,permissions(type,role)",supportsAllDrives:true}));return !x.nextPageToken&&x.permissions?.length===1&&x.permissions[0].type==="user"&&x.permissions[0].role==="owner";};
 const priv=(m,parent,mime)=>m&&v6SharedFileId(m.id)&&m.mimeType===mime&&m.ownedByMe===true&&m.shared===false&&m.trashed===false&&!m.driveId&&same(m.parents,[parent])&&!Object.keys(m.appProperties||{}).some(k=>/^novelV[56]/.test(k));
 const list=parent=>{const rows=[],tokens=new Set();let t=null;for(let i=0;i<10;i++){const x=novelV5Call_("drive",()=>Drive.Files.list({q:"'"+parent+"' in parents and trashed = false",corpora:"user",spaces:"drive",pageSize:1000,fields:"nextPageToken,incompleteSearch,files("+fields+")",...(t?{pageToken:t}:{})}));if(!x||x.incompleteSearch||!Array.isArray(x.files))throw Error("V6_REVERSE_LIST");rows.push(...x.files);if(rows.length>10000)throw Error("V6_REVERSE_LIST_LIMIT");if(!x.nextPageToken)return rows;if(tokens.has(x.nextPageToken))throw Error("V6_REVERSE_CURSOR");t=x.nextPageToken;tokens.add(t);}throw Error("V6_REVERSE_LIST_LIMIT");};
 const current=()=>p.getProperty("NOVEL_V6_RUNTIME_CONFIG")===raw,root=novelV5Call_("drive",()=>Drive.Files.get("root",{fields:"id"})).id;
 if(root!==b.rootId||!v6SharedFileId(root))throw Error("V6_REVERSE_ROOT");
 let allowed=null;
 const roster=()=>{
  budget.check();const found=list(root).filter(x=>x.name===scope.rootName);
  if(found.length!==1||!priv(found[0],root,F)||!owner(found[0].id))throw Error("V6_REVERSE_PROJECT_FOLDER");
  const a=found[0],children=list(a.id),subs=children.filter(x=>x.name===scope.subfolder);
  if(subs.length!==1||!priv(subs[0],a.id,F)||!owner(subs[0].id))throw Error("V6_REVERSE_CHAPTER_FOLDER");
  const z=subs[0],nested=list(z.id),rows=[...children.filter(x=>x.mimeType===D),...nested.filter(x=>x.mimeType===D)];
  // Other folders or file types are not read or silently treated as covered.
  allowed={a,z};return rows.map(x=>{if(!priv(x,x.parents?.[0],D)||![a.id,z.id].includes(x.parents[0])||x.capabilities?.canDownload!==true||!/^\d{1,40}$/.test(x.version||""))throw Error("V6_REVERSE_SOURCE_SCOPE");return x;}).sort((x,y)=>x.id<y.id?-1:x.id>y.id?1:0);
 };
 const authorized=m=>{if(!allowed||!current()||!priv(m,m.parents?.[0],D)||![allowed.a.id,allowed.z.id].includes(m.parents[0])||m.capabilities?.canDownload!==true)return false;return same(meta(allowed.a.id),allowed.a)&&same(meta(allowed.z.id),allowed.z)&&owner(allowed.a.id)&&owner(allowed.z.id)&&owner(m.id);};
 const digestBytes=bytes=>Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,bytes).map(n=>((n+256)%256).toString(16).padStart(2,"0")).join("");
 const exportText=m=>{const r=novelV5Call_("fetch",()=>UrlFetchApp.fetch("https://www.googleapis.com/drive/v3/files/"+encodeURIComponent(m.id)+"/export?mimeType=text%2Fplain",{headers:{Authorization:"Bearer "+ScriptApp.getOAuthToken()},muteHttpExceptions:true,followRedirects:false}));const status=r.getResponseCode();budget.http(status,r.getAllHeaders());if(status!==200)throw Error("V6_REVERSE_EXPORT_HTTP");return r.getContent();};
 const read=()=>{const h=io.head(ns);if(!h)return null;if(h.schema!==1||!v6SharedFileId(h.id)||!/^[a-f0-9]{64}$/.test(h.sha256||""))throw Error("V6_REVERSE_POINTER");const t=io.get(h.id);if(io.digest(t)!==h.sha256)throw Error("V6_REVERSE_POINTER");return JSON.parse(t);};
 const write=r=>{if(!current())throw Error("V6_REVERSE_CONFIG_CHANGED");const t=S.canonical(r);if(t.length>350000)throw Error("V6_REVERSE_STATE_LIMIT");const h={schema:1,id:io.put(ns,t),sha256:io.digest(t)};if(io.get(h.id)!==t||!current())throw Error("V6_REVERSE_READBACK");io.setHead(ns,h);if(!same(io.head(ns),h))throw Error("V6_REVERSE_POINTER_READBACK");};
 return io.lock(()=>v6ReverseMatchStep54(S,{canonical:S.canonical,digest:io.digest,digestBytes,gitBlob:nsSha_,gitBytes:nsGitBytes_,maxBytes:8*1024*1024,meta,authorized,exportText,current,roster,head:()=>nsGh_("/git/ref/heads/main").object.sha,tree:h=>{const c=nsGh_("/git/commits/"+h),t=nsGh_("/git/trees/"+c.tree.sha+"?recursive=1");if(c.sha!==h||t.sha!==c.tree.sha)throw Error("V6_REVERSE_TREE_PIN");return t;},read,write},scope));
}
function novelV6ReverseMatchStatus54(){
 const p=PropertiesService.getScriptProperties(),c=JSON.parse(p.getProperty("NOVEL_V6_RUNTIME_CONFIG")||"null");
 if(!c||c.writerId!==ScriptApp.getScriptId()||c.isolated!==true)return {status:"REVERSE_MATCH_APPROVAL_REQUIRED",overall:"PARTIAL"};
 const h=JSON.parse(p.getProperty("NOVEL_V6_RUNTIME_HEALTH")||"null"),r=h?.lanes?.REVERSE_MATCH;
 return {status:r?.lastStatus||"REVERSE_MATCH_NOT_RUN",overall:"PARTIAL",historyOnly:true,scope:"ONE_REVIEWED_PROJECT",progress:r?.reverseMatchProgress||null,wholeDriveVerified:false,publicWritesAuthorized:false};
}
function testV6ReverseMatch54(S){
 const t=[],ok=(n,v)=>{if(!v)throw Error(n);t.push(n);},fail=f=>{try{f();return false;}catch(e){return true;}},H="a".repeat(40),G="b".repeat(40),D="c".repeat(64),scope={project:"小說/P",archive:"小說/P/archive/"};
 function fixture(){const x={head:H,rows:[{id:"a",version:"1",name:"same"},{id:"b",version:"2",name:"same"}],state:null,live:true,reads:0,writes:0,entries:[{path:"小說/P",type:"tree"},{path:"小說/P/archive/a.txt",type:"blob",mode:"100644",sha:G,size:2}]},env={canonical:S.canonical,digest:s=>D+":"+s,digestBytes:()=>D,gitBlob:()=>G,gitBytes:()=>[1,2],maxBytes:8,meta:id=>x.rows.find(r=>r.id===id),authorized:()=>x.live,exportText:()=>{x.reads++;return [1,2];},current:()=>x.live,roster:()=>x.rows.map(r=>({...r})),head:()=>x.head,tree:()=>({sha:H,truncated:false,tree:x.entries}),read:()=>x.state,write:r=>{x.writes++;x.state=JSON.parse(JSON.stringify(r));}};x.env=env;x.run=()=>v6ReverseMatchStep54(S,env,scope);return x;}
 let x=fixture();ok("unique exact archive candidate",x.run().exactArchiveCandidates===1&&x.state.rows[0].routeApproved===false);
 const dup=x.run();ok("same name distinct sources preserved",dup.processed===2&&x.state.rows[0].sourceId!==x.state.rows[1].sourceId);ok("two sources claiming same path stay review",dup.exactArchiveCandidates===0&&dup.review===2);
 ok("complete rerun no repeated export",x.run().status==="REVERSE_MATCH_SNAPSHOT_RECORDED"&&x.reads===2);
 x.rows[0].version="3";ok("source version restarts evidence",x.run().processed===1&&x.state.rows[0].sourceVersion==="3");
 x=fixture();x.entries.push({...x.entries[1],path:"小說/P/archive/b.txt"});ok("duplicate Git blob ambiguous",x.run().review===1&&x.state.rows[0].path===null);
 x=fixture();x.entries[1].path="小說/Other/a.txt";ok("other project never becomes route",x.run().review===1&&x.state.rows[0].status==="REVERSE_EXACT_OTHER_SCOPE_REVIEW");
 x=fixture();x.entries[1].sha=H;ok("unmatched is explicit",x.run().review===1&&x.state.rows[0].status==="REVERSE_TEXT_NOT_IN_PINNED_GIT");
 x=fixture();x.env.gitBytes=()=>[1,3];ok("hash collision or unequal bytes refused",fail(x.run)&&!x.state);
 x=fixture();x.env.authorized=()=>false;ok("unapproved source never exported",fail(x.run)&&x.reads===0);
 x=fixture();x.env.exportText=()=>{x.rows[0].version="9";return [1,2];};ok("concurrent source change blocks evidence",fail(x.run)&&!x.state);
 x=fixture();x.env.exportText=()=>{x.head="d".repeat(40);return [1,2];};ok("Git head race blocks evidence",fail(x.run)&&!x.state);
 x=fixture();x.env.exportText=()=>new Array(9).fill(1);ok("export size cap",fail(x.run)&&!x.state);
 x=fixture();x.env.write=()=>{};ok("checkpoint readback required",fail(x.run)&&!x.state);
 x=fixture();x.entries.push(x.entries[1]);ok("duplicate tree path rejected",fail(x.run)&&x.reads===0);
 x=fixture();x.run();x.state.rows[0].path="小說/P/archive/foreign.txt";ok("invalid stored candidate rejected",fail(x.run)&&x.reads===1);
 return t;
}


/* novel_sync_v6/byte_audit.gs */
/* Fresh byte verification. A separate diagnostic, never a write/adoption grant.
 * No original bytes in the report; no transfer or placement mutations. */
function v6ByteAuditCandidates(core,format,snap,routes,tree,plan,table,bindings,excluded,context=null){
 const l=snap.ledger,live=r=>r&&r.epoch===l.epoch&&!["UNAVAILABLE_KEEP_HISTORY","NOT_OBSERVED_IN_SCOPE_KEEP_HISTORY"].includes(r.status),id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),key=(...x)=>JSON.stringify(x),safe=p=>typeof p==="string"&&p.length<=1800&&p.startsWith("小說/")&&p.split("/").length>=3&&p.split("/").every(x=>x&&x!=="."&&x!==".."&&!x.startsWith(".")&&!/[\\\u0000-\u001f\u007f]/.test(x))&&!/(?:^|\/)(?:AGENTS\.md|tools|99_歷史版本|歷史版本[^/]*|待審原件|核驗清冊|[^/]*衍生閱讀[^/]*)(?:\/|$)/i.test(p)&&!/(?:secret|credential|token|password|私密|密碼|金鑰|_GitHub版本_[a-f0-9]{40})/i.test(p);
 if(!table||table.schema!==1||table.ownerApproved!==true||!Number.isSafeInteger(table.revision)||table.revision<1||!Array.isArray(table.jobs)||table.jobs.length>10000||!plan||plan.authority!=="PRIVATE_SNAPSHOT_DIAGNOSTIC_ONLY")throw Error("V6_BYTE_AUDIT_POLICY");
 const shared=context?.plan===plan&&context.snapshot===snap&&context.tree===tree&&context.core===core&&context.format===format&&context.table===routes;
 const rows=new Map(),git=shared?context.git:new Map(tree.tree.map(e=>[e.path,e])),exact=new Map(),mirror=new Map(),jobs=[],seen=new Set(),deny=new Set(excluded),folders=shared?context.folders:Object.create(null),stageMap=shared?context.stages:new Map();
 if(!shared)for(const [k,r] of Object.entries(l.rows))if(live(r)&&r.mime==="application/vnd.google-apps.folder")folders[k]=r;
 for(const r of plan.rows)if(r.kind==="DRIVE_REPRESENTATION")rows.set(key(r.sourceId,r.representation),r);
 const gitRows=new Map(plan.rows.filter(r=>r.kind==="GIT_PATH").map(r=>[r.path,r]));
 for(const j of table.jobs){
  if(!j||!["DRIVE","MIRROR"].includes(j.lane))continue;
  const m=j.lane==="DRIVE"?exact:mirror,k=j.lane==="DRIVE"?key(j.sourceId,j.representation):j.path;
  if(m.has(k)||j.autoRouteKey!==undefined||j.autoMirrorPrefix!==undefined||j.autoMirrorBlob!==undefined)throw Error("V6_BYTE_AUDIT_EXPLICIT_COLLISION");
  m.set(k,j);
 }
 if(!shared)for(const j of Object.values(snap.artifactView?.receipts||{})){
  const k=key(j.sourceId,j.sourceVersion,j.representation,j.path);
  if(!stageMap.has(k))stageMap.set(k,[]);stageMap.get(k).push(j);
 }
 function add(j){if(seen.has(j.key))throw Error("V6_BYTE_AUDIT_JOB_COLLISION");seen.add(j.key);jobs.push(j);}
 function routeJob(g){
  const k=key(g.sourceId,g.representation),r=l.rows[g.sourceId],report=rows.get(k);
  if(g.privateApproved!==true||g.privateOnly===true||!id(g.sourceId)||!live(r)||!report||report.status==="ROUTE_CLAIM_REVIEW"||!safe(report.path)||deny.has(r.id)||r.originMeta?.ownedByMe!==true||r.originMeta?.shared!==false||r.originMeta?.trashed!==false||r.driveId||r.name!==g.sourceName||r.parents.length!==1||r.parents[0]!==g.sourceParentId)return;
  const candidateStage=stageMap.get(key(r.id,r.version,g.representation,report.path))||[],stage=candidateStage.length===1&&candidateStage[0].status==="PRIVATE_VERIFIED"?candidateStage[0]:null,entry=git.get(report.path)||null;
  // Current full report already rejected global conflicts. Only a previous
  // positive candidate with unchanged shard closure, policy, artifact pins,
  // exact current descriptor, stage, Git entry and priority may be reused.
  const reused=context?.memo?.reuseCandidate(g,r,report,entry,stage);
  if(reused){add(reused);return;}
  let parent=r.parents[0],visited=new Set([r.id]);
  while(parent!==snap.binding.rootId){const f=folders[parent];if(deny.has(parent)||visited.has(parent)||visited.size>32||!f||f.originMeta?.ownedByMe!==true||f.originMeta?.shared!==false||f.originMeta?.trashed!==false||f.driveId||f.parents.length!==1)return;visited.add(parent);parent=f.parents[0];}
  if(core.managedArtifact(r,snap.artifactView))return;
  const route=core.resolve(routes,r,folders),p=format.plan(r,route),rep=p.status==="PLANNED"&&p.representations.find(x=>x.key===g.representation&&x.path===report.path&&x.mime===report.expectedMime);
  if(!rep||g.autoRouteKey!==undefined&&(g.sourceVersion!==r.version||g.autoPath!==rep.path||g.autoRouteKey!==route.routeKey||g.autoRouteRevision!==routes.revision))return;
  const job={kind:"ROUTE",key:key("ROUTE",r.id,rep.key),source:{id:r.id,version:r.version,name:r.name,mime:r.mime,parents:r.parents,size:r.originMeta.size??null},rep,stage,gitEntry:entry,priority:report.status==="ROUTE_RECEIPT_METADATA_MATCH"&&report.stageStatus==="STAGE_RECEIPT_METADATA_MATCH"?1:0};
  context?.memo?.computedCandidate(g,job);add(job);
 }
 for(const g of exact.values())routeJob(g);
 if(table.autoDrive!==undefined)for(const g of v6AutomaticDriveJobs(core,format,snap,routes,table.autoDrive,excluded,context).jobs)if(!exact.has(key(g.sourceId,g.representation)))routeJob(g);
 function mirrorJob(g){
  const e=git.get(g.path),report=gitRows.get(g.path);
  if(g.privateMirrorApproved!==true||!safe(g.path)||typeof g.mime!=="string"||g.mime.startsWith("application/vnd.google-apps.")||!e||e.type!=="blob"||!["100644","100755"].includes(e.mode)||!report)return;
  add({kind:"MIRROR",key:key("MIRROR",g.path),path:g.path,mime:g.mime,gitEntry:e,priority:report.status==="MIRROR_RECEIPT_METADATA_MATCH"?1:0});
 }
 for(const g of mirror.values())mirrorJob(g);
 if(table.autoMirror!==undefined)for(const g of v6AutomaticMirrorJobs(tree,table.autoMirror,bindings.git.maxBytes).jobs)if(!mirror.has(g.path))mirrorJob(g);
 if(jobs.length>100000)throw Error("V6_BYTE_AUDIT_JOB_LIMIT");
 return jobs;
}
/* One validated/sorted current catalog per invocation. A successful commit
 * advances the durable cursor; the invocation-local exclusion set avoids
 * measuring one job twice in the same batch. */
function v6PrepareByteAuditSelection(jobs,pin){
 if(!Array.isArray(jobs)||jobs.length>100000||typeof pin!=="string"||!/^[a-f0-9]{64}$/.test(pin))throw Error("V6_BYTE_AUDIT_SELECTION");
 const by=new Map();for(const j of jobs){if(!j||typeof j.key!=="string"||by.has(j.key)||![0,1].includes(j.priority))throw Error("V6_BYTE_AUDIT_JOB");by.set(j.key,j);}
 const keys=[...by.keys()].sort(),review=keys.filter(k=>by.get(k).priority===0);
 function after(pool,last,seen){
  if(!pool.length)return null;
  let lo=0,hi=pool.length;
  if(last!==null)while(lo<hi){const mid=(lo+hi)>>>1;if(pool[mid]<=last)lo=mid+1;else hi=mid;}
  for(let i=0;i<pool.length;i++){const k=pool[(lo+i)%pool.length];if(!seen.has(k))return k;}
  return null;
 }
 return {size:keys.length,choose(prior,seen=new Set()){
  if(!(seen instanceof Set))throw Error("V6_BYTE_AUDIT_BATCH_SEEN");
  if(!keys.length)return null;
  const state=prior?.pin===pin?prior:{pin,dispatches:0,all:null,review:null};
  if(!Number.isSafeInteger(state.dispatches)||state.dispatches<0||![state.all,state.review].every(x=>x===null||typeof x==="string"))throw Error("V6_BYTE_AUDIT_CURSOR");
  let lane=state.dispatches%4===3?"all":"review",k=lane==="review"?after(review,state.review,seen):null;
  if(k===null){lane="all";k=after(keys,state.all,seen);}
  if(k===null)return null;
  if(!Number.isSafeInteger(state.dispatches+1))throw Error("V6_BYTE_AUDIT_CURSOR");
  return {job:by.get(k),cursor:{...state,[lane]:k,dispatches:state.dispatches+1}};
 }};
}
function v6ByteAuditSelect(jobs,prior,pin){return v6PrepareByteAuditSelection(jobs,pin).choose(prior);}
function v6ByteAuditBatchLimit(cfg){
 const n=cfg.byteAuditBatchSize===undefined?1:cfg.byteAuditBatchSize;
 if(!Number.isSafeInteger(n)||n<1||n>8)throw Error("V6_BYTE_AUDIT_BATCH_CONFIG");
 return n;
}
/* No second journal or batch commit. Each successful record uses the existing
 * journal/index joint publication. Stop at the first uncertain outcome;
 * an interrupted job is never claimed complete by this invocation. */
function v6RunByteAuditBatch(journal,jobs,pin,limit,env){
 if(!Number.isSafeInteger(limit)||limit<1||limit>8||!env||["reserve","measure","now","witnessFor","guard"].some(k=>typeof env[k]!=="function"))throw Error("V6_BYTE_AUDIT_BATCH_CONFIG");
 const next=journal.prepare(jobs,pin),seen=new Set();let last=null,attempted=0,measured=0,reviewed=0,firstSequence=null;
 const summary=(status,stop,retryAt=0)=>({status,overall:"PARTIAL",...(last?{byteAudit:last.byteAudit}:{}),...(retryAt>0?{retryAt}:{}),byteBatch:{limit,candidates:jobs.length,attempted,committed:seen.size,measured,reviewed,firstSequence,lastSequence:last?.byteAudit?.sequence??null,stop}});
 if(!jobs.length)return summary("NO_APPROVED_BYTE_AUDIT_JOBS","NO_JOBS");
 while(seen.size<limit&&seen.size<jobs.length){
  try{
   // Fresh journal head (and previous event integrity) for every dispatch.
   const chosen=next(seen);if(!chosen)break;
   env.reserve();
   const job={...chosen.job};job.witness=env.witnessFor(job);
   attempted++;
   const result=env.measure(job);
   if(!result||/CHANGED$/.test(result.status))return summary("BYTE_AUDIT_INPUT_CHANGED","INPUT_CHANGED");
   const committed=journal.record({...chosen,job},result,env.now(),env.guard);
   if(committed.status!=="BYTE_AUDIT_RECORDED")return summary("BYTE_AUDIT_INPUT_CHANGED","INPUT_CHANGED");
   const seq=committed.byteAudit?.sequence;
   if(!Number.isSafeInteger(seq)||seq<1||last&&seq!==last.byteAudit.sequence+1)throw Error("V6_BYTE_AUDIT_BATCH_SEQUENCE");
   if(firstSequence===null)firstSequence=seq;
   last=committed;seen.add(job.key);
   if(result.freshByteReadback===true)measured++;else reviewed++;
  }catch(e){
   if(!seen.size)throw e;
   // Prior records are durable; never retry an ambiguous current publication.
   if(e?.v5Deferred)return summary("BYTE_AUDIT_BATCH_DEFERRED","BUDGET_OR_PROVIDER",Number(e.retryAt)||0);
   return summary("BYTE_AUDIT_BATCH_REVIEW_REQUIRED","EXECUTION_REVIEW");
  }
 }
 return summary(seen.size?"BYTE_AUDIT_RECORDED":"NO_APPROVED_BYTE_AUDIT_JOBS",seen.size===jobs.length?"ALL_CANDIDATES_VISITED":"BATCH_LIMIT");
}
function verifyV6FreshBytes(env,job,head){
 const hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),blob=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x),ver=x=>typeof x==="string"&&/^[0-9]{1,40}$/.test(x),same=(x,y)=>env.canonical(JSON.parse(JSON.stringify(x)))===env.canonical(JSON.parse(JSON.stringify(y))),path=job.kind==="ROUTE"?job.rep.path:job.path;
 if(!blob(head)||!["ROUTE","MIRROR"].includes(job.kind)||typeof path!=="string")throw Error("V6_BYTE_AUDIT_INPUT");
 const base={authority:"PRIVATE_BYTE_DIAGNOSTIC_ONLY",overall:"PARTIAL",kind:job.kind,path,gitCommit:head,sourceId:job.source?.id||null,sourceVersion:job.source?.version||null,representation:job.rep?.key||"DIRECT",mime:job.rep?.mime||job.mime,source:null,git:null,stage:null,mirror:null,routeComparison:null,stageComparison:null,mirrorComparison:null,freshByteReadback:false,publicationAuthority:"NOT_ASSESSED",nativeBundleComplete:false},out=(status,extra={})=>({...base,status,...extra}),invalid=status=>out(status,{source:null,git:null,stage:null,mirror:null,routeComparison:null,stageComparison:null,mirrorComparison:null,freshByteReadback:false,observed:false});
 const validBytes=x=>x&&Number.isSafeInteger(x.length)&&x.length>=0&&x.length<=env.maxBytes;
 const measure=bytes=>{if(!validBytes(bytes))throw Error("V6_BYTE_AUDIT_LIMIT");const sha256=env.digestBytes(bytes);if(!hex(sha256))throw Error("V6_BYTE_AUDIT_HASH");return {sha256,bytes:bytes.length};};
 const equal=(a,b)=>a.length===b.length&&a.every((x,i)=>(x&255)===(b[i]&255));
 const owner=m=>m&&m.ownedByMe===true&&m.shared===false&&m.trashed===false&&!m.driveId&&m.canDownload===true&&ver(m.version);
 const sourceMatches=m=>owner(m)&&m.id===job.source.id&&m.version===job.source.version&&m.name===job.source.name&&m.mime===job.source.mime&&same(m.parents,job.source.parents)&&(job.rep.method!=="DOWNLOAD"||job.source.size===null||String(m.size)===job.source.size);
 if(env.authorized()!==true||env.head()!==head)return invalid("BYTE_AUDIT_AUTHORITY_OR_HEAD_CHANGED");
 let raw=null,gitBytes=null,stageBytes=null,mirrorBytes=null,nativeMirrorBytes=null,sourceBefore=null,stageBefore=null,mirrorBefore=null,stageStatus="STAGE_RECEIPT_REQUIRED",gitStatus="GIT_DESTINATION_NOT_OBSERVED",mirrorStatus=null;
 if(job.kind==="ROUTE"){
  sourceBefore=env.sourceMeta(job.source.id);
  if(!sourceMatches(sourceBefore))return invalid("BYTE_AUDIT_SOURCE_CHANGED");
  if(!env.ownerOnly(sourceBefore.id))return invalid("BYTE_AUDIT_SOURCE_PERMISSION_REVIEW");
  if(job.rep.method==="DOWNLOAD"&&(!/^[0-9]+$/.test(String(sourceBefore.size))||Number(sourceBefore.size)>env.maxBytes))return invalid("BYTE_AUDIT_SIZE_REVIEW");
  raw=env.readSource(sourceBefore,job.rep);
  if(!validBytes(raw))return invalid("BYTE_AUDIT_SIZE_REVIEW");
  if(job.rep.method==="DOWNLOAD"&&raw.length!==Number(sourceBefore.size))throw Error("V6_BYTE_AUDIT_SOURCE_SIZE");
  if(!same(sourceBefore,env.sourceMeta(job.source.id)))return invalid("BYTE_AUDIT_SOURCE_CHANGED");
  base.source=measure(raw);
  const st=job.stage;
  if(st){
   if(st.bytes>env.maxBytes)stageStatus="STAGE_SIZE_REVIEW";
   else if(!env.privateBindingValid())stageStatus="STAGE_BINDING_REVIEW";
   else {
    const m=env.sourceMeta(st.objectId),eligible=m&&owner(m)&&m.id===st.objectId&&m.version===st.destinationVersion&&m.name===st.name&&m.mime===st.mime&&same(m.parents,[env.privateFolderId])&&m.appProperties?.novelV6Intent===st.key&&m.appProperties?.novelV6Writer===env.writerId&&/^[0-9]+$/.test(String(m.size))&&Number(m.size)<=env.maxBytes&&env.ownerOnly(m.id);
    const r=eligible?env.readStage(st.objectId):null;
    if(!r)stageStatus=m?"STAGE_IDENTITY_REVIEW":"STAGE_NOT_OBSERVED";
    else if(!same(m,r.meta)||!owner(r.meta)||!env.ownerOnly(r.meta.id)||r.meta.id!==st.objectId||r.meta.version!==st.destinationVersion||r.meta.name!==st.name||r.meta.mime!==st.mime||!same(r.meta.parents,[env.privateFolderId])||r.meta.appProperties?.novelV6Intent!==st.key||r.meta.appProperties?.novelV6Writer!==env.writerId||!validBytes(r.bytes))stageStatus="STAGE_IDENTITY_REVIEW";
    else{stageBytes=r.bytes;stageBefore=r.meta;base.stage={objectId:st.objectId,version:r.meta.version,...measure(stageBytes),receiptSha256:st.sha256,receiptMatches:stageBytes.length===st.bytes&&env.digestBytes(stageBytes)===st.sha256};stageStatus=base.stage.receiptMatches?"STAGE_RECEIPT_BYTES_MATCH":"STAGE_RECEIPT_BYTES_DIFFER";}
   }
  }
 }
 const e=job.gitEntry;
 if(e&&e.type==="blob"&&["100644","100755"].includes(e.mode)&&blob(e.sha)&&Number.isSafeInteger(e.size)&&e.size>=0){
  if(e.size>env.maxBytes)gitStatus="GIT_SIZE_REVIEW";
  else {
   const p=env.locateGit(head,path);
   if(!p||p.commit!==head||p.path!==path||p.blob!==e.sha||p.mode!==e.mode||p.bytes!==e.size)return invalid("BYTE_AUDIT_GIT_TREE_CHANGED");
   gitBytes=env.readGit(p);
   if(!validBytes(gitBytes)||gitBytes.length!==p.bytes||env.gitBlob(gitBytes)!==p.blob)throw Error("V6_BYTE_AUDIT_GIT_READBACK");
   base.git={blob:p.blob,mode:p.mode,...measure(gitBytes)};gitStatus="GIT_BYTES_READ";
  }
 }else if(e)gitStatus="GIT_TYPE_REVIEW";
 else if(env.locateGit(head,path)!==null)return invalid("BYTE_AUDIT_GIT_TREE_CHANGED");
 if(job.kind==="MIRROR"){
  const loc=env.locateMirror(path);mirrorStatus=loc.status;
  if(loc.status==="EXISTS"){
   const m=loc.meta;
   if(owner(m)&&m.mime==="application/vnd.google-apps.document"&&["text/plain","text/markdown"].includes(job.mime)&&typeof env.readNativeMirror==="function"){
    if(!env.ownerOnly(m.id))mirrorStatus="NATIVE_MIRROR_PERMISSION_REVIEW";
    else{
     const bytes=env.readNativeMirror(m);
     if(!validBytes(bytes))mirrorStatus="NATIVE_MIRROR_SIZE_REVIEW";
     else{nativeMirrorBytes=bytes;mirrorBefore=loc;mirrorStatus="NATIVE_MIRROR_EXPORT_READ";}
    }
   }else if(!owner(m)||m.mime!==job.mime||!/^[0-9]+$/.test(String(m.size))||Number(m.size)>env.maxBytes)mirrorStatus="MIRROR_IDENTITY_OR_SIZE_REVIEW";
   else{
    const r=env.readMirror(m.id);
    if(!r||!same(m,r.meta)||!validBytes(r.bytes)||r.bytes.length!==Number(m.size))return invalid("BYTE_AUDIT_MIRROR_CHANGED");
    mirrorBefore=loc;mirrorBytes=r.bytes;base.mirror={objectId:m.id,version:m.version,parentId:loc.parentId,...measure(mirrorBytes)};mirrorStatus="MIRROR_BYTES_READ";
   }
  }
 }
 if(env.authorized()!==true||env.head()!==head)return invalid("BYTE_AUDIT_AUTHORITY_OR_HEAD_CHANGED");
 if(sourceBefore&&(!same(sourceBefore,env.sourceMeta(job.source.id))||!env.ownerOnly(job.source.id)))return invalid("BYTE_AUDIT_SOURCE_CHANGED");
 if(stageBefore&&(!same(stageBefore,env.sourceMeta(stageBefore.id))||!env.ownerOnly(stageBefore.id)||!env.privateBindingValid()))return invalid("BYTE_AUDIT_STAGE_CHANGED");
 if(mirrorBefore){const now=env.locateMirror(path);if(!same(now,mirrorBefore)||!env.ownerOnly(mirrorBefore.meta.id))return invalid("BYTE_AUDIT_MIRROR_CHANGED");}
 else if(job.kind==="MIRROR"&&env.locateMirror(path).status!==mirrorStatus&&!["MIRROR_IDENTITY_OR_SIZE_REVIEW","NATIVE_MIRROR_PERMISSION_REVIEW","NATIVE_MIRROR_SIZE_REVIEW"].includes(mirrorStatus))return invalid("BYTE_AUDIT_MIRROR_CHANGED");
 if(env.head()!==head)return invalid("BYTE_AUDIT_AUTHORITY_OR_HEAD_CHANGED");
 const native=job.rep?.method==="EXPORT",cmp=(a,b,match,diff)=>a&&b?(equal(a,b)?match:diff):null;
 base.routeComparison=cmp(raw,gitBytes,"ROUTE_BYTES_EQUAL",native?"NATIVE_EXPORT_BYTES_DIFFER":"ROUTE_BYTES_DIFFER");
 base.stageComparison=cmp(raw,stageBytes,"STAGE_SOURCE_BYTES_EQUAL",native?"NATIVE_STAGE_EXPORT_BYTES_DIFFER":"STAGE_SOURCE_BYTES_DIFFER");
 base.mirrorComparison=cmp(gitBytes,mirrorBytes,"MIRROR_BYTES_EQUAL","MIRROR_BYTES_DIFFER");
 // Keep export measurements separate from the raw mirror measurement.
 if(nativeMirrorBytes&&gitBytes){
  base.nativeMirror={objectId:mirrorBefore.meta.id,version:mirrorBefore.meta.version,parentId:mirrorBefore.parentId,mime:"application/vnd.google-apps.document",exportMime:"text/plain",...measure(nativeMirrorBytes)};
  base.formatEvidence=v6RepresentationEvidence(env,{kind:"NATIVE_MIRROR_TEXT",path,blob:base.git.blob,git:gitBytes,other:nativeMirrorBytes});
 }else if(job.kind==="MIRROR"&&base.mirrorComparison==="MIRROR_BYTES_DIFFER"&&["text/plain","text/markdown"].includes(job.mime)){
  base.formatEvidence=v6RepresentationEvidence(env,{kind:"WRAPPED_RAW",path,blob:base.git.blob,git:gitBytes,other:mirrorBytes});
 }else if(job.kind==="ROUTE"&&job.rep.key==="NATIVE_TEXT"&&job.rep.method==="EXPORT"&&raw&&gitBytes){
  base.formatEvidence=v6RepresentationEvidence(env,{kind:"NATIVE_ROUTE_TEXT",path,blob:base.git.blob,git:gitBytes,other:raw});
 }
 base.freshByteReadback=!!(base.routeComparison||base.stageComparison||base.mirrorComparison);
 const readingBytes=job.kind==="MIRROR"&&base.mirrorComparison==="MIRROR_BYTES_EQUAL"?mirrorBytes:job.kind==="ROUTE"&&base.stageComparison==="STAGE_SOURCE_BYTES_EQUAL"&&base.stage?.receiptMatches===true?stageBytes:null;
 const readingIdentity=job.kind==="MIRROR"?base.mirror:base.stage;
 if(readingBytes&&v6ReadingMime50(base.mime))base.reading=v6ReadingProbe50(env,readingBytes,base.mime,readingIdentity);
 if(env.authorized()!==true||env.head()!==head){delete base.reading;delete base.nativeMirror;delete base.formatEvidence;return invalid("BYTE_AUDIT_AUTHORITY_OR_HEAD_CHANGED");}
 return out(base.routeComparison||base.mirrorComparison||(job.kind==="ROUTE"?gitStatus:mirrorStatus)||"BYTE_AUDIT_REVIEW",{gitStatus,stageStatus:job.kind==="ROUTE"?stageStatus:null,mirrorStatus,observed:true});
}

function v6ByteAuditSeal(S,io,b){
 if(!b||![b.writerId,b.rootId,b.journalFolderId].every(x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x))||b.rootId===b.journalFolderId)throw Error("V6_BYTE_AUDIT_BINDING");
 const h=io.digest(S.canonical(["V6_BYTE_AUDIT_V1",b.writerId,b.rootId,b.journalFolderId]));if(!/^[a-f0-9]{64}$/.test(h||""))throw Error("V6_BYTE_AUDIT_SEAL");return h;
}
function v6ByteAuditHead(S,io,b){
 const scope="v6_byte_audit",h=io.head(scope),s=io.head(scope+"_binding"),binding=v6ByteAuditSeal(S,io,b),hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),ref=x=>x&&typeof x.id==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x.id)&&hex(x.sha256);
 if(!h&&!s)return null;
 if(!h||!s||S.canonical(s)!==S.canonical({digest:binding})||h.schema!==1||h.binding!==binding||!Number.isSafeInteger(h.sequence)||h.sequence<0)throw Error("V6_BYTE_AUDIT_POINTER");
 if(h.sequence===0){if(S.canonical(h)!==S.canonical({schema:1,binding,sequence:0,cursor:null,ref:null}))throw Error("V6_BYTE_AUDIT_EMPTY");return h;}
 if(h.indexRef!==undefined&&!ref(h.indexRef))throw Error("V6_BYTE_AUDIT_INDEX_POINTER");
 if(!ref(h.ref)||!h.cursor||!hex(h.cursor.pin)||!Number.isSafeInteger(h.cursor.dispatches)||h.cursor.dispatches<1||![h.cursor.all,h.cursor.review].every(x=>x===null||hex(x)))throw Error("V6_BYTE_AUDIT_CURSOR_POINTER");
 return h;
}
function v6ValidateByteAuditResult(r,job=null,head=null){
 const hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),blob=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x),id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),ver=x=>typeof x==="string"&&/^[0-9]{1,40}$/.test(x),token=x=>typeof x==="string"&&/^[A-Z][A-Z0-9_]{0,79}$/.test(x),keys=(x,allowed)=>x&&typeof x==="object"&&!Array.isArray(x)&&Object.keys(x).every(k=>allowed.includes(k)),measure=(x,extras=[])=>keys(x,["sha256","bytes",...extras])&&hex(x.sha256)&&Number.isSafeInteger(x.bytes)&&x.bytes>=0&&x.bytes<=8*1024*1024;
 if(!keys(r,["authority","overall","kind","path","gitCommit","sourceId","sourceVersion","representation","mime","source","git","stage","mirror","routeComparison","stageComparison","mirrorComparison","freshByteReadback","publicationAuthority","nativeBundleComplete","status","gitStatus","stageStatus","mirrorStatus","observed","nativeMirror","formatEvidence","reading"])||r.authority!=="PRIVATE_BYTE_DIAGNOSTIC_ONLY"||r.overall!=="PARTIAL"||r.publicationAuthority!=="NOT_ASSESSED"||r.nativeBundleComplete!==false||!["ROUTE","MIRROR"].includes(r.kind)||typeof r.path!=="string"||!r.path.startsWith("小說/")||r.path.length>1800||!blob(r.gitCommit)||!token(r.status)||typeof r.mime!=="string"||typeof r.freshByteReadback!=="boolean"||typeof r.observed!=="boolean")throw Error("V6_BYTE_AUDIT_RESULT");
 if(r.kind==="ROUTE"?(!id(r.sourceId)||!ver(r.sourceVersion)||!["RAW","NATIVE_TEXT","NATIVE_DOCX"].includes(r.representation)||r.mirror!==null||r.mirrorComparison!==null):(r.sourceId!==null||r.sourceVersion!==null||r.representation!=="DIRECT"||r.source!==null||r.stage!==null||r.routeComparison!==null||r.stageComparison!==null))throw Error("V6_BYTE_AUDIT_RESULT_KIND");
 if(r.source!==null&&!measure(r.source)||r.git!==null&&(!measure(r.git,["blob","mode"])||!blob(r.git.blob)||!["100644","100755"].includes(r.git.mode))||r.stage!==null&&(!measure(r.stage,["objectId","version","receiptSha256","receiptMatches"])||!id(r.stage.objectId)||!ver(r.stage.version)||!hex(r.stage.receiptSha256)||typeof r.stage.receiptMatches!=="boolean")||r.mirror!==null&&(!measure(r.mirror,["objectId","version","parentId"])||!id(r.mirror.objectId)||!ver(r.mirror.version)||!id(r.mirror.parentId)))throw Error("V6_BYTE_AUDIT_RESULT_MEASUREMENT");
 function pair(c,a,b,equal,diffs){if(c===null)return true;return !!(a&&b&&[equal,...diffs].includes(c)&&(c!==equal||a.sha256===b.sha256&&a.bytes===b.bytes));}
 if(!pair(r.routeComparison,r.source,r.git,"ROUTE_BYTES_EQUAL",["ROUTE_BYTES_DIFFER","NATIVE_EXPORT_BYTES_DIFFER"])||!pair(r.stageComparison,r.source,r.stage,"STAGE_SOURCE_BYTES_EQUAL",["STAGE_SOURCE_BYTES_DIFFER","NATIVE_STAGE_EXPORT_BYTES_DIFFER"])||!pair(r.mirrorComparison,r.git,r.mirror,"MIRROR_BYTES_EQUAL",["MIRROR_BYTES_DIFFER"])||r.freshByteReadback!==!!(r.routeComparison||r.stageComparison||r.mirrorComparison)||r.freshByteReadback&&!r.observed)throw Error("V6_BYTE_AUDIT_RESULT_COMPARISON");
 if(r.nativeMirror!==undefined){
  const n=r.nativeMirror;
  if(r.kind!=="MIRROR"||r.mirror!==null||r.mirrorComparison!==null||!r.git||!r.observed||r.mirrorStatus!=="NATIVE_MIRROR_EXPORT_READ"||!["text/plain","text/markdown"].includes(r.mime)||!measure(n,["objectId","version","parentId","mime","exportMime"])||!id(n.objectId)||!ver(n.version)||!id(n.parentId)||n.mime!=="application/vnd.google-apps.document"||n.exportMime!=="text/plain"||!r.formatEvidence)throw Error("V6_BYTE_AUDIT_NATIVE_MIRROR");
 }
 if(r.formatEvidence!==undefined){
  const k=r.nativeMirror?"NATIVE_MIRROR_TEXT":r.kind==="MIRROR"&&r.mirrorComparison==="MIRROR_BYTES_DIFFER"&&["text/plain","text/markdown"].includes(r.mime)?"WRAPPED_RAW":r.kind==="ROUTE"&&r.representation==="NATIVE_TEXT"&&r.mime==="text/plain"?"NATIVE_ROUTE_TEXT":null;
  if(!k||!r.observed||!r.git)throw Error("V6_BYTE_AUDIT_FORMAT_EVIDENCE");
  v6ValidateRepresentationEvidence(r.formatEvidence,r.git,r.nativeMirror||r.mirror||r.source,k);
 }
 v6ValidateReadingProbe50(r);
 if(job&&(r.kind!==job.kind||r.path!==(job.rep?.path||job.path)||r.sourceId!==(job.source?.id||null)||r.sourceVersion!==(job.source?.version||null)||r.representation!==(job.rep?.key||"DIRECT")||r.mime!==(job.rep?.mime||job.mime)||head&&r.gitCommit!==head||r.git&&r.git.blob!==job.gitEntry?.sha||r.stage&&r.stage.objectId!==job.stage?.objectId))throw Error("V6_BYTE_AUDIT_RESULT_JOB");
 return true;
}
function buildV6ByteAuditJournal(S,io,b){
 const scope="v6_byte_audit",binding=v6ByteAuditSeal(S,io,b),same=(x,y)=>S.canonical(x)===S.canonical(y),hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),index=buildV6FreshIndex(S,io,binding);
 function load(ref){
  if(!ref||typeof ref.id!=="string"||!/^[A-Za-z0-9_-]{1,180}$/.test(ref.id)||!hex(ref.sha256))throw Error("V6_BYTE_AUDIT_REF");
  const raw=io.get(ref.id);if(typeof raw!=="string"||raw.length>24000||io.digest(raw)!==ref.sha256)throw Error("V6_BYTE_AUDIT_RECORD_DIGEST");
  const r=JSON.parse(raw);
  if(r.schema!==1||r.binding!==binding||!Number.isSafeInteger(r.sequence)||r.sequence<1||!hex(r.jobKey)||!hex(r.policyPin)||!Number.isSafeInteger(r.observedAt)||r.observedAt<0||r.result?.authority!=="PRIVATE_BYTE_DIAGNOSTIC_ONLY"||r.result.overall!=="PARTIAL"||r.result.publicationAuthority!=="NOT_ASSESSED"||r.result.nativeBundleComplete!==false||typeof r.result.freshByteReadback!=="boolean")throw Error("V6_BYTE_AUDIT_RECORD");
  if(r.jobWitness!==undefined&&!hex(r.jobWitness))throw Error("V6_BYTE_AUDIT_WITNESS");
  v6ValidateByteAuditResult(r.result);return r;
 }
 function head(){const h=v6ByteAuditHead(S,io,b);if(h?.ref){const r=load(h.ref);if(r.sequence!==h.sequence||r.policyPin!==h.cursor.pin||![h.cursor.all,h.cursor.review].includes(r.jobKey))throw Error("V6_BYTE_AUDIT_HEAD_RECORD");}return h;}
 function init(allow,guard){
  const h=head();if(h)return false;
  if(allow!==true||guard()!==true)throw Error("V6_BYTE_AUDIT_INITIALIZATION_REQUIRED");
  const n={schema:1,binding,sequence:0,cursor:null,ref:null};io.setHead(scope+"_binding",{digest:binding});io.setHead(scope,n);
  if(!same(head(),n))throw Error("V6_BYTE_AUDIT_INIT_READBACK");return true;
 }
 function prepare(jobs,pin){const prepared=v6PrepareByteAuditSelection(jobs,pin);return (seen=new Set())=>{const h=head();if(!h)throw Error("V6_BYTE_AUDIT_INITIALIZATION_REQUIRED");const chosen=prepared.choose(h.cursor,seen);return chosen?{...chosen,previous:h}:null;};}
 function select(jobs,pin){return prepare(jobs,pin)();}
 function record(selected,result,observedAt,guard){
  const h=head();
  if(!selected||!same(h,selected.previous)||!h||!hex(selected.job.key)||!hex(selected.cursor.pin)||![selected.cursor.all,selected.cursor.review].includes(selected.job.key)||result?.authority!=="PRIVATE_BYTE_DIAGNOSTIC_ONLY"||result.overall!=="PARTIAL"||result.publicationAuthority!=="NOT_ASSESSED"||result.nativeBundleComplete!==false||!Number.isSafeInteger(observedAt)||observedAt<0)throw Error("V6_BYTE_AUDIT_COMMIT_INPUT");
  v6ValidateByteAuditResult(result,selected.job,selected.job.gitHead||null);
  if(!hex(selected.job.witness))throw Error("V6_BYTE_AUDIT_JOB_WITNESS");
  if(!Number.isSafeInteger(h.sequence+1))throw Error("V6_BYTE_AUDIT_SEQUENCE");
  if(guard()!==true)return {status:"BYTE_AUDIT_INPUT_CHANGED",overall:"PARTIAL"};
  const r={schema:1,binding,sequence:h.sequence+1,jobKey:selected.job.key,jobWitness:selected.job.witness,policyPin:selected.cursor.pin,observedAt,result,previous:h.ref};
  const raw=S.canonical(r);if(raw.length>24000)throw Error("V6_BYTE_AUDIT_RECORD_LIMIT");
  const ref={id:io.put(scope,raw),sha256:io.digest(raw)};
  if(!same(load(ref),r))throw Error("V6_BYTE_AUDIT_RECORD_READBACK");
  if(guard()!==true||!same(v6ByteAuditHead(S,io,b),h))return {status:"BYTE_AUDIT_INPUT_CHANGED",overall:"PARTIAL"};
  const indexRef=index.update(h.indexRef||null,h.sequence,r,ref);
  if(guard()!==true||!same(v6ByteAuditHead(S,io,b),h))return {status:"BYTE_AUDIT_INPUT_CHANGED",overall:"PARTIAL"};
  const n={schema:1,binding,sequence:r.sequence,cursor:selected.cursor,ref,indexRef};io.setHead(scope,n);if(!same(head(),n))throw Error("V6_BYTE_AUDIT_COMMIT_READBACK");
  return {status:"BYTE_AUDIT_RECORDED",overall:"PARTIAL",byteAudit:{sequence:n.sequence,kind:result.kind,resultStatus:result.status,freshByteReadback:result.freshByteReadback,routeComparison:result.routeComparison,stageComparison:result.stageComparison,mirrorComparison:result.mirrorComparison,stageStatus:result.stageStatus||null,gitStatus:result.gitStatus||null,mirrorStatus:result.mirrorStatus||null,formatStatus:result.formatEvidence?.status||null,nativeExportMeasured:!!result.nativeMirror}};
 }
 function latest(){const h=head();return h?.ref?{ref:h.ref,record:load(h.ref)}:null;}
 function previous(ref){const r=load(ref);if(!r.previous){if(r.sequence!==1)throw Error("V6_BYTE_AUDIT_CHAIN");return null;}const p=load(r.previous);if(p.sequence!==r.sequence-1)throw Error("V6_BYTE_AUDIT_CHAIN");return {ref:r.previous,record:p};}
 function latestFor(key){const h=head(),entry=h&&index.lookup(h.indexRef||null,h.sequence,key);if(!entry)return null;const r=load(entry.record);if(r.jobKey!==key||r.jobWitness!==entry.witness||r.policyPin!==entry.policyPin||r.sequence!==entry.sequence||r.observedAt!==entry.observedAt||r.result.kind!==entry.kind||r.result.freshByteReadback!==entry.freshByteReadback||v6FreshIndexedClass(r.result)!==entry.classification||entry.readingClass!==undefined&&entry.readingClass!==v6ReadingClass50(r.result))throw Error("V6_FRESH_INDEX_EVENT_MISMATCH");return {entry,record:r,authority:"PRIVATE_HISTORICAL_EVIDENCE_ONLY",freshReadbackNow:false};}
 function coverage(jobs,pin,denominators,guard,limit,context,witnessFor){const h=head();if(!h)throw Error("V6_BYTE_AUDIT_INITIALIZATION_REQUIRED");return buildV6FreshCoverage(S,io,binding,index).step(h,jobs,pin,denominators,guard,limit,context,witnessFor);}
 function coverageLatest(){const h=head(),r=buildV6FreshCoverage(S,io,binding,index).load()?.record;if(!r)return null;return {authority:"PRIVATE_HISTORICAL_COVERAGE_ONLY",overall:"PARTIAL",freshReadbackNow:false,currentCatalogRechecked:false,indexAdvanced:h?.sequence!==r.indexSequence,record:r};}
 return {init,select,prepare,record,latest,previous,latestFor,coverage,coverageLatest,head};
}

function novelV6ByteAuditLane_(cfg,budget,coverageOnly=false){
 const props=PropertiesService.getScriptProperties(),S=NovelV5Store,b=cfg.bindings,read=k=>JSON.parse(props.getProperty(k)||"null"),same=(x,y)=>S.canonical(x)===S.canonical(y),inv=read("NOVEL_RULE_INVENTORY_CONFIG"),out=status=>({status,overall:"PARTIAL"});
 if(cfg.byteAuditApproved!==true||cfg.auditApproved!==true)return out("BYTE_AUDIT_APPROVAL_REQUIRED");
 if(coverageOnly&&cfg.freshCoverageApproved!==true)return out("FRESH_COVERAGE_APPROVAL_REQUIRED");
 const batchLimit=coverageOnly?1:v6ByteAuditBatchLimit(cfg);
 if(!b.git||b.git.repository!=="Secileya/Novel"||b.git.branch!=="main"||!inv||inv.writerId!==cfg.writerId||inv.rootId!==b.transfer.rootId||!same(inv.v6TransferBinding,b.transfer)||!same(inv.v6PlacementBinding,b.placement)||!same(inv.v6NativeBinding||null,b.native||null)||!same(inv.v6NativeEvidenceBinding||null,b.nativeEvidence||null))throw Error("V6_BYTE_AUDIT_BINDINGS");
 const limit=Math.min(8*1024*1024,b.transfer.maxBytes,b.placement.maxBytes,b.git.maxBytes),maxBytes=cfg.byteAuditMaxBytes===undefined?Math.min(4*1024*1024,limit):cfg.byteAuditMaxBytes;
 if(!Number.isSafeInteger(limit)||limit<1||!Number.isSafeInteger(maxBytes)||maxBytes<1||maxBytes>limit)throw Error("V6_BYTE_AUDIT_BUDGET");
 const store=novelV5PrivateIO_(b.placement.journalFolderId,cfg.writerId),journal=buildV6ByteAuditJournal(S,store,b.placement),name="NOVEL_V6_RUNTIME_JOBS_BINDING";
 let held=false;
 return store.lock(()=>{held=true;try{
  const configCurrent=()=>held&&same(read("NOVEL_V6_RUNTIME_CONFIG"),cfg)&&same(read("NOVEL_RULE_INVENTORY_CONFIG"),inv);
  if(!configCurrent())return out("BYTE_AUDIT_INPUT_CHANGED");
  if(journal.init(cfg.byteAuditInitialize===true,configCurrent))return out("BYTE_AUDIT_STORE_INITIALIZED");
  const table=novelV6FixedControl_(name,budget,()=>held),route=novelV6ReadRouteTable_(()=>held,false),snap=novelV6ReadClaimSnapshotUnderLock_(()=>held,b.placement,true),git=novelV6PinnedGitFromV3_(maxBytes,budget),head=git.head(),excluded=v6RuntimeExcludedIds(b,inv,props);
  if(git.head()!==head)return out("BYTE_AUDIT_INPUT_CHANGED");
  const pin=store.digest(S.canonical(["V6_FRESH_POLICY_V1",cfg,inv,table.digest,route.seal,maxBytes,[...excluded].sort()])),catalogPin=v6FreshCatalogPin(S,store,snap.catalogIdentity,pin,head),reusePin=cfg.freshCatalogEnabled===true&&cfg.freshCatalogShardIdentityEnabled===true?v6FreshCatalogReusePin(S,store,snap.catalogIdentity,pin,head,snap.inventoryShards):catalogPin;
  const guard=()=>{
   budget.check();if(!configCurrent())return false;
   const t=novelV6FixedControl_(name,budget,()=>held);if(!t||t.digest!==table.digest||!same(novelV6ReadRouteTable_(()=>held,false).seal,route.seal))return false;
   snap.recheck();return git.head()===head;
  };
  let deltaMetrics=null;
  const buildCatalog=()=>{
   let tree,core=createRuleCore(),format=createV6FormatPolicy(),memo=null,routeStore=null,routePrior=null,routePin=null,treeStore=null,treePrior=null,treePin=null,delta=null,shardDiff=null,affected=null;
   if(cfg.freshDeltaCatalogEnabled===true){
    const ttl=cfg.freshDeltaCatalogMaxAgeMs===undefined?21600000:cfg.freshDeltaCatalogMaxAgeMs,now=Date.now(),binding=v6ByteAuditSeal(S,store,b.placement);
    const maxChanged=cfg.freshDeltaGitMaxChangedTrees===undefined?24:cfg.freshDeltaGitMaxChangedTrees;
    treePin=store.digest(S.canonical(["V6_DELTA_GIT_V1",pin]));
    treeStore=buildV6DeltaGitTreeStore(S,store,binding);treePrior=treeStore.load(treePin,now,ttl);
    delta=v6ResolveDeltaGitTree(nsGh_,head,treePrior.tree,maxChanged);tree=delta.tree;
    routePin=v6DeltaRoutePolicyPin(S,store,snap,pin);
    routeStore=buildV6DeltaRouteStore(S,store,binding);routePrior=routeStore.load(routePin,now,ttl);
    if(cfg.freshDeltaShardEnabled===true&&routePrior.inventory){
     const maxBuckets=cfg.freshDeltaMaxChangedBuckets===undefined?4:cfg.freshDeltaMaxChangedBuckets,maxIds=cfg.freshDeltaMaxAffectedIds===undefined?2048:cfg.freshDeltaMaxAffectedIds;
     if(!Number.isSafeInteger(maxBuckets)||maxBuckets<1||maxBuckets>16||!Number.isSafeInteger(maxIds)||maxIds<1||maxIds>200000)throw Error("V6_DELTA_SHARD_LIMIT");
     shardDiff=snap.diffInventory(routePrior.inventory,maxBuckets,maxIds);
     affected=v6DeltaAffectedIds(snap.ledger.rows,shardDiff,maxIds);
    }
    memo=createV6DeltaRouteMemo(S,store,core,format,route.table,routePrior.rows,affected,cfg.freshDeltaShardEnabled===true&&cfg.freshDeltaCandidateReuseEnabled===true);core=memo.core;format=memo.format;
   }else tree=novelV6ReadingTreeAt_(head);
   const context={memo};
   const planner=createV6LibraryAudit(core,format),input={snapshot:snap,table:route.table,tree,head,placementRows:snap.placementRows,bindings:b,excluded};
   const plan=cfg.freshCandidateProjectionEnabled===true?planner.candidatePlan(input,context):planner.plan(input,context);
   const jobs=v6ByteAuditCandidates(core,format,snap,route.table,tree,plan,table,b,excluded,context).map(j=>({...j,key:store.digest(j.key),gitHead:head}));
   const catalog=v6FreshCatalogFromPlan(plan,jobs);
   if(memo){
    const a=routeStore.publish(routePrior,routePin,memo.rows(),guard,cfg.freshDeltaShardEnabled===true?snap.catalogIdentity.inventory:null);if(a.status==="INPUT_CHANGED")return null;
    const t=treeStore.publish(treePrior,treePin,tree,guard);if(t.status==="INPUT_CHANGED")return null;
    deltaMetrics={...memo.stats,routeCache:a.status,routeBuckets:a.writtenBuckets,candidateOmittedBuckets:a.candidateOmittedBuckets||0,candidateOmittedRows:a.candidateOmittedRows||0,gitCache:t.status,gitBuckets:t.writtenBuckets,gitStatus:delta.status,changedPaths:delta.changedPaths,changedTreeReads:delta.changedTreeReads,reusedSubtrees:delta.reusedSubtrees,shardStatus:shardDiff?(affected?"DELTA":"FULL_FALLBACK"):"NOT_USED",changedBuckets:shardDiff?.changedBuckets||0,affectedIds:affected?.size||0};
   }
   deltaMetrics={...(deltaMetrics||{}),reportRows:plan.rows.length,metadataRows:plan.metadataRows??plan.rows.length,reportMode:plan.projection||"FULL"};
   return catalog;
  };
  const cache=cfg.freshCatalogEnabled===true?buildV6FreshCatalog(S,store,v6ByteAuditSeal(S,store,b.placement)):null;
  let catalog,catalogStatus="DISABLED";
  if(cache){
   const ttl=cfg.freshCatalogMaxAgeMs===undefined?21600000:cfg.freshCatalogMaxAgeMs,now=Date.now(),prior=cache.load(reusePin,head,now,ttl);
   if(prior.status==="HIT"){catalog=prior.catalog;catalogStatus="HIT";}
   else{
    catalog=buildCatalog();if(!catalog)return out("BYTE_AUDIT_INPUT_CHANGED");
    const published=cache.publish(prior.previous,reusePin,head,now,catalog,guard);
    if(published.status==="CATALOG_INPUT_CHANGED")return out("BYTE_AUDIT_INPUT_CHANGED");
    catalogStatus=published.status;
   }
  }else catalog=buildCatalog();
  if(!catalog)return out("BYTE_AUDIT_INPUT_CHANGED");
  const jobs=catalog.rows.map(x=>x.job),byPath=new Map(catalog.rows.filter(x=>x.job.kind==="MIRROR").map(x=>[x.job.path,x.report])),witnessFor=j=>v6FreshJobWitness(S,store,j,snap,byPath.get(j.path),head,pin);
  if(coverageOnly){
   const context={gitCommit:head,inventoryEpoch:snap.ledger.epoch,metadataSnapshotDigest:catalogPin};
   const buckets=cfg.freshCoverageBucketsPerStep===undefined?16:cfg.freshCoverageBucketsPerStep;
   if(!Number.isSafeInteger(buckets)||buckets<1||buckets>16)throw Error("V6_FRESH_COVERAGE_BATCH");
   return {...journal.coverage(jobs,pin,catalog.denominators,guard,buckets,context,witnessFor),catalogStatus,...(deltaMetrics?{deltaMetrics}:{})};
  }
  if(!jobs.length)return {...out("NO_APPROVED_BYTE_AUDIT_JOBS"),catalogStatus,...(deltaMetrics?{deltaMetrics}:{})};
  // Mutation methods exist on reused adapters but the verifier receives only
  // explicitly selected read methods and a journal that rejects writes.
  const readOnly={lock:()=>{throw Error("V6_BYTE_AUDIT_NESTED_LOCK");},get:()=>{throw Error("V6_BYTE_AUDIT_NO_JOURNAL");},put:()=>{throw Error("V6_BYTE_AUDIT_READ_ONLY");}},privateIO=novelV6GasPrivateIO_({read:()=>null},readOnly,budget),mirrorIO=novelV6DrivePlacementIO_(b.placement,{read:()=>null},readOnly,budget,git);
  const ownerOnly=id=>{const p=novelV5Call_("drive",()=>Drive.Permissions.list(id,{fields:"nextPageToken,permissions(type,role)",supportsAllDrives:true}));return !p.nextPageToken&&Array.isArray(p.permissions)&&p.permissions.length===1&&p.permissions[0].type==="user"&&p.permissions[0].role==="owner";};
  const locateMirror=path=>{
   // Check all traversed mirror folders, not just the leaf; no write-capability requirement.
   for(const x of b.placement.anchor)if(!ownerOnly(x.id))return {status:"MIRROR_ANCESTOR_PERMISSION_REVIEW"};
   const io={rootMatches:mirrorIO.rootMatches,meta:mirrorIO.meta,children:(parent,name)=>{
    const q=mirrorIO.children(parent,name);
    if(q.complete&&q.items.some(m=>m.mime==="application/vnd.google-apps.folder"&&!ownerOnly(m.id)))return {complete:false,items:[]};
    return q;
   }};
   return createV6Placement().locate(io,b.placement,path);
  };
  const env={canonical:S.canonical,maxBytes,check:()=>budget.check(),writerId:cfg.writerId,privateFolderId:b.transfer.folderId,digestBytes:privateIO.digestBytes,head:git.head,authorized:guard,sourceMeta:id=>privateIO.meta(id,true),ownerOnly,readSource:(m,rep)=>privateIO.readSource(m,rep,{...b.transfer,maxBytes}),privateBindingValid:()=>privateIO.checkBinding(b.transfer),readStage:id=>privateIO.readPrivate(id,{...b.transfer,maxBytes}),locateGit:git.locate,readGit:p=>nsGitBytes_(p.blob),gitBlob:git.gitBlob,locateMirror,readMirror:mirrorIO.readDestination,...(cfg.nativeMirrorTextAuditApproved===true?{readNativeMirror:m=>privateIO.readSource(m,{method:"EXPORT",key:"NATIVE_TEXT",mime:"text/plain"},{...b.transfer,maxBytes})}:{})};
  const measure=job=>{
  let result;
  try{result=verifyV6FreshBytes(env,job,head);}
  catch(e){if(e?.v5Deferred)throw e;if(!guard())return null;result={authority:"PRIVATE_BYTE_DIAGNOSTIC_ONLY",overall:"PARTIAL",kind:job.kind,path:job.rep?.path||job.path,gitCommit:head,sourceId:job.source?.id||null,sourceVersion:job.source?.version||null,representation:job.rep?.key||"DIRECT",mime:job.rep?.mime||job.mime,source:null,git:null,stage:null,mirror:null,routeComparison:null,stageComparison:null,mirrorComparison:null,freshByteReadback:false,publicationAuthority:"NOT_ASSESSED",nativeBundleComplete:false,status:"BYTE_AUDIT_READ_REVIEW",observed:false};}
  if(/CHANGED$/.test(result.status)||!v6FreshMeasuredIdentityMatches(job,snap,byPath.get(job.path),result))return null;
  return result;
  };
  return {...v6RunByteAuditBatch(journal,jobs,pin,batchLimit,{reserve:()=>budget.reserve({fetch:30,drive:30,blob:9},12000),measure,witnessFor,now:()=>Date.now(),guard}),catalogStatus,...(deltaMetrics?{deltaMetrics}:{})};
 }finally{held=false;}});
}
function novelV6FreshEvidenceLatest(jobKey){return novelV6ByteAuditRead_(j=>j.latestFor(jobKey));}
function novelV6FreshCoverageLatest(){return novelV6ByteAuditRead_((j,cfg)=>{if(cfg.freshCoverageApproved!==true)throw Error("V6_FRESH_COVERAGE_AUTHORITY");return j.coverageLatest();});}
function novelV6FreshCoverageStep(){
 const p=PropertiesService.getScriptProperties(),cfg=JSON.parse(p.getProperty("NOVEL_V6_RUNTIME_CONFIG")||"null");
 if(!cfg||cfg.bootstrapApproved===true||cfg.writerId!==ScriptApp.getScriptId()||cfg.isolated!==true||cfg.byteAuditApproved!==true||cfg.auditApproved!==true||cfg.freshCoverageApproved!==true||novelV5ActiveBudget_)throw Error("V6_FRESH_COVERAGE_AUTHORITY");
 const retry="NOVEL_V6_FRESH_COVERAGE_RETRY",budget=NovelV5Budget.create(()=>Date.now(),()=>p.getProperty(retry),t=>p.setProperty(retry,String(t)),{ms:75000,fetch:220,drive:300,blob:180});
 novelV5ActiveBudget_=budget;try{return novelV6ByteAuditLane_(cfg,budget,true);}finally{novelV5ActiveBudget_=null;}
}
function novelV6ByteAuditLatest(){return novelV6ByteAuditRead_(j=>j.latest());}
function novelV6ByteAuditPrevious(ref){return novelV6ByteAuditRead_(j=>j.previous(ref));}
function novelV6ByteAuditRead_(read){
 const p=PropertiesService.getScriptProperties(),cfg=JSON.parse(p.getProperty("NOVEL_V6_RUNTIME_CONFIG")||"null"),inv=JSON.parse(p.getProperty("NOVEL_RULE_INVENTORY_CONFIG")||"null"),b=cfg?.bindings?.placement;
 if(!cfg||cfg.writerId!==ScriptApp.getScriptId()||cfg.isolated!==true||cfg.byteAuditApproved!==true||cfg.auditApproved!==true||!b||b.writerId!==cfg.writerId||!inv||NovelV5Store.canonical(inv.v6PlacementBinding)!==NovelV5Store.canonical(b)||novelV5ActiveBudget_)throw Error("V6_BYTE_AUDIT_READ_AUTHORITY");
 const retry="NOVEL_V6_BYTE_AUDIT_READ_RETRY",budget=NovelV5Budget.create(()=>Date.now(),()=>p.getProperty(retry),t=>p.setProperty(retry,String(t)),{ms:30000,fetch:0,drive:24,blob:12});
 novelV5ActiveBudget_=budget;try{const io=novelV5PrivateIO_(b.journalFolderId,cfg.writerId);return io.lock(()=>read(buildV6ByteAuditJournal(NovelV5Store,io,b),cfg));}
 finally{novelV5ActiveBudget_=null;}
}

function testV6FreshByteAudit(S){
 const out=[],ok=(n,x)=>{if(!x)throw Error(n);out.push(n)},fails=f=>{try{f();return false}catch(e){return true}},head="a".repeat(40),blob="b".repeat(40),sha="c".repeat(64),path="小說/Test/章節/原稿.txt",raw=[0,255,13,10],dg=bytes=>{let h=2166136261;for(const x of bytes)h=Math.imul(h^(x&255),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);};
 const meta=(id,name,parent,version="1",mime="text/plain",tags={})=>({id,name,parents:[parent],version,mime,size:"4",ownedByMe:true,shared:false,trashed:false,canDownload:true,appProperties:tags,driveId:undefined});
 const src=meta("doc","原稿.txt","src","7"),stage=meta("stage","raw.txt","private","1","text/plain",{novelV6Intent:sha,novelV6Writer:"writer"}),dest=meta("mirror","原稿.txt","folder"),rep={key:"RAW",path,mime:"text/plain",method:"DOWNLOAD"},entry={path,type:"blob",mode:"100644",sha:blob,size:4},receipt={objectId:"stage",destinationVersion:"1",name:"raw.txt",mime:"text/plain",key:sha,bytes:4,sha256:dg(raw)};
 function fixture(){
  const f={head,approved:true,src:{...src},stage:{...stage},dest:{...dest},raw:raw.slice(),stageBytes:raw.slice(),gitBytes:raw.slice(),mirrorBytes:raw.slice(),sourceReads:0,stageReads:0,gitReads:0,mirrorReads:0,permission:true,stagePermission:true,locStatus:"EXISTS",binding:true,gitPresent:true};
  f.route={kind:"ROUTE",source:{id:"doc",version:"7",name:src.name,mime:src.mime,parents:["src"],size:"4"},rep,stage:receipt,gitEntry:entry};
  f.mirror={kind:"MIRROR",path,mime:"text/plain",gitEntry:entry};
  f.env={canonical:S.canonical,maxBytes:1024,writerId:"writer",privateFolderId:"private",digestBytes:dg,head:()=>f.head,authorized:()=>f.approved,sourceMeta:k=>k==="doc"?f.src:f.stage,ownerOnly:k=>f.permission&&(k!=="stage"||f.stagePermission),readSource:()=>{f.sourceReads++;return f.raw;},privateBindingValid:()=>f.binding,readStage:()=>{f.stageReads++;return {meta:f.stage,bytes:f.stageBytes};},locateGit:(c,p)=>f.gitPresent?{commit:c,path:p,blob,mode:"100644",bytes:4}:null,readGit:()=>{f.gitReads++;return f.gitBytes;},gitBlob:()=>blob,locateMirror:()=>f.locStatus==="EXISTS"?{status:"EXISTS",parentId:"folder",meta:f.dest}:{status:f.locStatus},readMirror:()=>{f.mirrorReads++;return {meta:f.dest,bytes:f.mirrorBytes};}};
  f.run=(j=f.route)=>verifyV6FreshBytes(f.env,j,head);return f;
 }
 let f=fixture(),r=f.run();
 ok("fresh route bytes and private stage bytes equal independently",r.routeComparison==="ROUTE_BYTES_EQUAL"&&r.stageComparison==="STAGE_SOURCE_BYTES_EQUAL"&&r.stage.receiptMatches&&r.freshByteReadback&&r.nativeBundleComplete===false&&r.overall==="PARTIAL"&&f.sourceReads===1&&f.gitReads===1&&f.stageReads===1);
 f=fixture();f.gitBytes=[0,254,13,10];r=f.run();ok("equal length different raw bytes detected",r.routeComparison==="ROUTE_BYTES_DIFFER"&&r.source.sha256!==r.git.sha256&&r.stageComparison==="STAGE_SOURCE_BYTES_EQUAL");
 f=fixture();f.stageBytes=[0,253,13,10];r=f.run();ok("tampered stage differs despite matching metadata",r.stageStatus==="STAGE_RECEIPT_BYTES_DIFFER"&&r.stageComparison==="STAGE_SOURCE_BYTES_DIFFER"&&r.routeComparison==="ROUTE_BYTES_EQUAL");
 f=fixture();f.stage.version="2";r=f.run();ok("modified stage version never downloaded as original receipt",r.stageStatus==="STAGE_IDENTITY_REVIEW"&&f.stageReads===0&&r.routeComparison==="ROUTE_BYTES_EQUAL");
 f=fixture();f.stagePermission=false;r=f.run();ok("stage permission checked before any stage download",r.stageStatus==="STAGE_IDENTITY_REVIEW"&&f.stageReads===0);
 f=fixture();f.permission=false;r=f.run();ok("source permission checked before download",r.status==="BYTE_AUDIT_SOURCE_PERMISSION_REVIEW"&&f.sourceReads===0&&!r.freshByteReadback);
 f=fixture();f.src.version="8";ok("source version mismatch no download",f.run().status==="BYTE_AUDIT_SOURCE_CHANGED"&&f.sourceReads===0);
 f=fixture();f.approved=false;ok("revocation blocks all reads",f.run().status==="BYTE_AUDIT_AUTHORITY_OR_HEAD_CHANGED"&&f.sourceReads===0&&f.gitReads===0);
 f=fixture();f.env.readSource=()=>{f.src={...f.src,version:"8"};return raw;};ok("source changes during read discard all measurements",f.run().status==="BYTE_AUDIT_SOURCE_CHANGED"&&f.gitReads===0);
 f=fixture();f.env.readGit=()=>{f.head="d".repeat(40);return raw;};r=f.run();ok("branch advances during read discard comparisons and hashes",r.status==="BYTE_AUDIT_AUTHORITY_OR_HEAD_CHANGED"&&r.source===null&&r.git===null&&!r.freshByteReadback);
 f=fixture();f.env.gitBlob=()=>"d".repeat(40);ok("invalid Git blob content rejected",fails(()=>f.run()));
 f=fixture();f.gitPresent=false;r=f.run({...f.route,gitEntry:null});ok("missing destination has measured source not fabricated equality",r.gitStatus==="GIT_DESTINATION_NOT_OBSERVED"&&r.routeComparison===null&&r.git===null);
 f=fixture();f.env.maxBytes=3;r=f.run();ok("oversized raw source rejected before download",r.status==="BYTE_AUDIT_SIZE_REVIEW"&&f.sourceReads===0);
 f=fixture();f.src.mime="application/vnd.google-apps.document";f.gitBytes=[0,253,13,10];r=f.run({...f.route,source:{...f.route.source,mime:f.src.mime},rep:{...rep,key:"NATIVE_TEXT",method:"EXPORT"},stage:null});ok("native re-export mismatch separate from raw corruption",r.routeComparison==="NATIVE_EXPORT_BYTES_DIFFER"&&r.nativeBundleComplete===false);
 f=fixture();r=f.run(f.mirror);ok("fresh Git and unique mirror exact bytes equal",r.mirrorComparison==="MIRROR_BYTES_EQUAL"&&f.mirrorReads===1&&r.mirror.objectId==="mirror");
 f=fixture();f.mirrorBytes=[0,253,13,10];ok("mirror difference independent from source route",f.run(f.mirror).mirrorComparison==="MIRROR_BYTES_DIFFER");
 f=fixture();f.locStatus="DESTINATION_COLLISION";r=f.run(f.mirror);ok("duplicate mirror path no ambiguous download",r.mirrorStatus==="DESTINATION_COLLISION"&&f.mirrorReads===0&&!r.freshByteReadback);
 f=fixture();f.env.readMirror=()=>{const before=f.dest;f.dest={...before,version:"2"};return {meta:before,bytes:raw};};r=f.run(f.mirror);ok("mirror version changes during read no proof",r.status==="BYTE_AUDIT_MIRROR_CHANGED"&&!r.freshByteReadback&&r.git===null);
 f=fixture();f.raw=[0,-1,13,10];ok("signed Apps Script bytes and unsigned Git bytes compare identically",f.run().routeComparison==="ROUTE_BYTES_EQUAL");
 f=fixture();f.dest.mime="application/vnd.google-apps.document";f.env.readNativeMirror=()=>raw; r=f.run(f.mirror);ok("native mirror export kept separate from raw receipt",r.nativeMirror?.objectId==="mirror"&&r.mirror===null&&r.mirrorComparison===null&&!r.freshByteReadback&&r.formatEvidence.status==="NATIVE_UTF8_REVIEW"&&v6ValidateByteAuditResult(r));
 f=fixture();f.dest.mime="application/vnd.google-apps.document";r=f.run(f.mirror);ok("native mirror without explicit export scope remains review",r.nativeMirror===undefined&&f.mirrorReads===0);
 f=fixture();f.dest.mime="application/vnd.google-apps.document";f.permission=false;let nr=0;f.env.readNativeMirror=()=>{nr++;return raw;};r=f.run(f.mirror);ok("native mirror permission before export",nr===0&&r.mirrorStatus==="NATIVE_MIRROR_PERMISSION_REVIEW");
 f=fixture();f.dest.mime="application/vnd.google-apps.document";f.env.readNativeMirror=()=>{f.dest={...f.dest,version:"2"};return raw;};r=f.run(f.mirror);ok("native export race discards measurements",r.status==="BYTE_AUDIT_MIRROR_CHANGED"&&r.nativeMirror===undefined&&r.formatEvidence===undefined);
 f=fixture();f.mirrorBytes=[1,2,3,4];r=f.run(f.mirror);ok("raw mismatch has independent wrapper diagnostic",r.mirrorComparison==="MIRROR_BYTES_DIFFER"&&r.formatEvidence.status==="WRAPPER_HEADER_REVIEW"&&v6ValidateByteAuditResult(r));
 f=fixture();f.src.mime="application/vnd.google-apps.document";r=f.run({...f.route,source:{...f.route.source,mime:f.src.mime},rep:{...rep,key:"NATIVE_TEXT",method:"EXPORT"},stage:null});ok("native route text result remains export diagnostic",r.formatEvidence.kind==="NATIVE_ROUTE_TEXT"&&r.nativeBundleComplete===false&&v6ValidateByteAuditResult(r));
 ok("format evidence cannot fabricate raw equality or authority",fails(()=>v6ValidateByteAuditResult({...r,formatEvidence:{...r.formatEvidence,repairApproved:true}})));
  const v=fixture().run();ok("actual readback result satisfies persisted witness schema",v6ValidateByteAuditResult(v));
 ok("receipt validation rejects fabricated equality or raw payload",fails(()=>v6ValidateByteAuditResult({...v,source:{...v.source,raw}}))&&fails(()=>v6ValidateByteAuditResult({...v,source:null}))&&fails(()=>v6ValidateByteAuditResult({...v,git:{...v.git,sha256:"f".repeat(64)}})));
 return out;
}
function testV6ByteAuditJournal(S){
 const out=[],ok=(n,x)=>{if(!x)throw Error(n);out.push(n)},fails=f=>{try{f();return false}catch(e){return true}},digest=s=>{let h=2166136261;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);},b={writerId:"writer",rootId:"root",journalFolderId:"pj"},pin="a".repeat(64),path="小說/Test/原稿.txt",gitHead="f".repeat(40),body={sha256:"c".repeat(64),bytes:4},job={kind:"ROUTE",source:{id:"doc",version:"1"},rep:{key:"RAW",path,mime:"text/plain"},gitEntry:{sha:"d".repeat(40)},gitHead,witness:"9".repeat(64)},jobs=[{...job,key:"b".repeat(64),priority:0},{...job,key:"c".repeat(64),priority:0},{...job,key:"d".repeat(64),priority:1}],result={authority:"PRIVATE_BYTE_DIAGNOSTIC_ONLY",overall:"PARTIAL",publicationAuthority:"NOT_ASSESSED",nativeBundleComplete:false,kind:"ROUTE",path,gitCommit:gitHead,sourceId:"doc",sourceVersion:"1",representation:"RAW",mime:"text/plain",source:body,git:{...body,blob:"d".repeat(40),mode:"100644"},stage:null,mirror:null,status:"ROUTE_BYTES_EQUAL",freshByteReadback:true,routeComparison:"ROUTE_BYTES_EQUAL",stageComparison:null,mirrorComparison:null,observed:true};
 function fixture(){const f={h:new Map(),o:new Map(),seq:0};f.io={digest,head:k=>f.h.get(k)||null,setHead:(k,v)=>f.h.set(k,v),put:(k,v)=>{const id="obj"+(++f.seq);f.o.set(id,v);return id;},get:k=>f.o.get(k)};f.open=()=>buildV6ByteAuditJournal(S,f.io,b);f.step=()=>{const j=f.open();return j.record(j.select(jobs,pin),result,1000,()=>true);};return f;}
 let f=fixture(),j=f.open();ok("explicit initialization required",fails(()=>j.init(false,()=>true)));
 ok("seal before first private record",j.init(true,()=>true)&&f.seq===0&&j.latest()===null);
 let selected=j.select(jobs,pin);ok("review priority first",selected.job.key===jobs[0].key);
 ok("journal refuses evidence for a different source or Git head",fails(()=>j.record(selected,{...result,sourceId:"other"},1000,()=>true))&&fails(()=>j.record(selected,{...result,gitCommit:"e".repeat(40)},1000,()=>true))&&f.seq===0);
 ok("observation committed with cursor",j.record(selected,result,1000,()=>true).byteAudit.sequence===1&&j.latest().record.result.freshByteReadback===true);
 ok("latest by job reads durable witness",f.open().latestFor(jobs[0].key).record.jobWitness===job.witness&&f.open().latestFor(jobs[1].key)===null);
 ok("cursor resumes after new invocation",f.open().select(jobs,pin).job.key===jobs[1].key);
 let first=j.latest();f.step();ok("historical chain readback",j.previous(j.latest().ref).ref.id===first.ref.id&&j.previous(first.ref)===null);
 ok("stale selection cannot advance",fails(()=>j.record(selected,result,1000,()=>true)));
 let cursor=null,seen=new Set();for(let i=0;i<12;i++){const x=v6ByteAuditSelect(jobs,cursor,pin);cursor=x.cursor;seen.add(x.job.key);}ok("regular fairness reaches matching candidates despite review backlog",seen.size===3);
 ok("changed policy resets scheduling cursor",v6ByteAuditSelect(jobs,cursor,"e".repeat(64)).cursor.dispatches===1);
 f=fixture();j=f.open();j.init(true,()=>true);selected=j.select(jobs,pin);let calls=0;ok("lost authority after evidence write leaves cursor unchanged",j.record(selected,result,1000,()=>++calls===1).status==="BYTE_AUDIT_INPUT_CHANGED"&&j.latest()===null&&f.seq===1);
 f.step();const h=j.latest();f.o.set(h.ref.id,"changed");ok("tampered evidence blocks subsequent selection",fails(()=>j.select(jobs,pin)));
 f=fixture();j=f.open();j.init(true,()=>true);selected=j.select(jobs,pin);let n=0;ok("index objects orphaned if authority changes before joint publication",j.record(selected,result,1000,()=>++n<3).status==="BYTE_AUDIT_INPUT_CHANGED"&&j.latest()===null&&j.latestFor(jobs[0].key)===null&&f.seq===3);
 f=fixture();j=f.open();j.init(true,()=>true);f.step();const oldHead=f.h.get("v6_byte_audit");delete oldHead.indexRef;ok("old schema head remains readable without asserting indexed history",j.latest().record.sequence===1&&j.latestFor(jobs[0].key)===null);
 f.step();ok("new index starts after legacy history without inventing previous proof",j.latest().record.sequence===2&&j.latestFor(jobs[0].key)===null&&j.latestFor(jobs[1].key).record.sequence===2);
 f=fixture();j=f.open();j.init(true,()=>true);f.h.delete("v6_byte_audit_binding");ok("partial seal rejected",fails(()=>j.select(jobs,pin)));
 return out;
}

function testV6ByteAuditBatch(S){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},fails=f=>{try{f();return false}catch(e){return true}},same=(a,b)=>S.canonical(a)===S.canonical(b),digest=s=>{let h=2166136261;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);},pin="a".repeat(64),head="f".repeat(40),b={writerId:"writer",rootId:"root",journalFolderId:"pj"},body={sha256:"c".repeat(64),bytes:4};
 const jobs=Array.from({length:6},(_,i)=>({kind:"ROUTE",key:(i+1).toString(16).repeat(64),priority:i<2?0:1,source:{id:"doc"+i,version:"1"},rep:{key:"RAW",path:"小說/Test/原稿"+i+".txt",mime:"text/plain"},gitEntry:{sha:"d".repeat(40)},gitHead:head}));
 const measure=job=>({authority:"PRIVATE_BYTE_DIAGNOSTIC_ONLY",overall:"PARTIAL",publicationAuthority:"NOT_ASSESSED",nativeBundleComplete:false,kind:"ROUTE",path:job.rep.path,gitCommit:job.gitHead,sourceId:job.source.id,sourceVersion:job.source.version,representation:"RAW",mime:"text/plain",source:body,git:{...body,blob:"d".repeat(40),mode:"100644"},stage:null,mirror:null,status:"ROUTE_BYTES_EQUAL",freshByteReadback:true,routeComparison:"ROUTE_BYTES_EQUAL",stageComparison:null,mirrorComparison:null,observed:true});
 function fixture(){
  const f={h:new Map(),o:new Map(),seq:0,measures:[],reserves:0,guardCalls:0,prepared:0,now:1000};
  f.io={digest,head:k=>f.h.get(k)||null,setHead:(k,v)=>f.h.set(k,v),put:(k,v)=>{const id="obj"+(++f.seq);f.o.set(id,v);return id;},get:k=>f.o.get(k)};
  f.open=()=>{const j=buildV6ByteAuditJournal(S,f.io,b);return {...j,prepare:(...args)=>{f.prepared++;return j.prepare(...args)}}};
  f.open().init(true,()=>true);
  f.env={reserve:()=>{f.reserves++},measure:j=>{f.measures.push(j.key);return measure(j)},now:()=>++f.now,witnessFor:j=>digest(j.key+j.source.version),guard:()=>{f.guardCalls++;return true}};
  f.run=(n=4,list=jobs,p=pin)=>v6RunByteAuditBatch(f.open(),list,p,n,f.env);return f;
 }
 function oldChoose(jobs,prior,pin){
  const by=new Map(jobs.map(j=>[j.key,j])),keys=[...by.keys()].sort(),review=keys.filter(k=>by.get(k).priority===0);
  if(!keys.length)return null;
  const state=prior?.pin===pin?prior:{pin,dispatches:0,all:null,review:null},lane=state.dispatches%4===3||!review.length?"all":"review",pool=lane==="all"?keys:review,k=pool.find(k=>state[lane]===null||k>state[lane])||pool[0];
  return {job:by.get(k),cursor:{...state,[lane]:k,dispatches:state.dispatches+1}};
 }
 let cursor=null;for(let i=0;i<100;i++){const a=oldChoose(jobs,cursor,pin),b=v6ByteAuditSelect(jobs,cursor,pin);if(!same(a,b))throw Error("single selector regression");cursor=b.cursor;}
 ok("single-job selector equals old fairness over 100 dispatches",true);
 ok("single-job default and bounded explicit batch limit",v6ByteAuditBatchLimit({})===1&&v6ByteAuditBatchLimit({byteAuditBatchSize:8})===8&&[0,9,1.5,"4",null].every(n=>fails(()=>v6ByteAuditBatchLimit({byteAuditBatchSize:n}))));
 let f=fixture(),r=f.run(4);ok("four unique jobs selected from one prepared catalog",r.byteBatch.committed===4&&r.byteBatch.attempted===4&&r.byteBatch.measured===4&&new Set(f.measures).size===4&&f.prepared===1&&f.reserves===4);
 ok("batch preserves per-record sequence and durable cursor",r.byteBatch.firstSequence===1&&r.byteBatch.lastSequence===4&&f.open().head().sequence===4&&f.open().head().cursor.dispatches===4&&f.guardCalls===12);
 const index=f.open();ok("all four records independently indexed",f.measures.every(k=>index.latestFor(k)?.record.jobKey===k));
 let chain=[],entry=index.latest();while(entry){chain.push(entry.record.sequence);entry=index.previous(entry.ref)}
 ok("history chain preserved across entire batch",same(chain,[4,3,2,1]));
 f=fixture();r=f.run(8,jobs.slice(0,2));ok("small pool stops without repeated measurement",r.byteBatch.committed===2&&r.byteBatch.stop==="ALL_CANDIDATES_VISITED"&&new Set(f.measures).size===2);
 f=fixture();r=f.run(4,[]);ok("empty pool no reservation or measurement",r.status==="NO_APPROVED_BYTE_AUDIT_JOBS"&&r.byteBatch.committed===0&&f.reserves===0&&f.measures.length===0);
 f=fixture();const initial=f.env.measure;f.env.measure=j=>f.measures.length===2?null:initial(j);r=f.run();ok("input change on third work preserves first two only",r.status==="BYTE_AUDIT_INPUT_CHANGED"&&r.byteBatch.committed===2&&r.byteBatch.attempted===3&&f.open().head().sequence===2);
 const pending=f.open().select(jobs,pin).job.key;f.env.measure=initial;r=f.run(1);ok("restart resumes persistent cursor without losing interrupted job",r.byteBatch.firstSequence===3&&f.measures[2]===pending&&f.open().head().sequence===3);
 f=fixture();let n=0;f.env.reserve=()=>{if(++n===3){const e=Error("budget");e.v5Deferred=true;throw e;}};r=f.run();ok("reserve exhaustion stops before third measurement",r.status==="BYTE_AUDIT_BATCH_DEFERRED"&&r.byteBatch.attempted===2&&r.byteBatch.committed===2&&f.measures.length===2);
 f=fixture();f.env.measure=j=>{if(f.measures.length===1){const e=Error("rate");e.v5Deferred=true;e.retryAt=9000;throw e;}f.measures.push(j.key);return measure(j);};r=f.run();ok("provider cooldown after first record preserved",r.status==="BYTE_AUDIT_BATCH_DEFERRED"&&r.retryAt===9000&&r.byteBatch.committed===1&&r.byteBatch.attempted===2);
 f=fixture();f.env.reserve=()=>{const e=Error("budget");e.v5Deferred=true;throw e;};ok("first job budget deferral retains old scheduler exception semantics",fails(()=>f.run())&&f.open().head().sequence===0);
 f=fixture();f.env.guard=()=>++f.guardCalls<6;r=f.run();ok("revocation after second index object write cannot publish second head",r.status==="BYTE_AUDIT_INPUT_CHANGED"&&r.byteBatch.committed===1&&f.open().head().sequence===1&&f.seq===6);
 f=fixture();const put=f.io.put;f.io.put=(scope,raw)=>{if(f.seq===3)throw Error("uncertain storage");return put(scope,raw);};r=f.run();ok("unexpected publication error halts rather than retries",r.status==="BYTE_AUDIT_BATCH_REVIEW_REQUIRED"&&r.byteBatch.committed===1&&r.byteBatch.attempted===2&&f.open().head().sequence===1);
 f=fixture();f.env.measure=j=>({...measure(j),source:null,git:null,routeComparison:null,freshByteReadback:false,observed:false,status:"BYTE_AUDIT_READ_REVIEW"});r=f.run(2);ok("review outcomes indexed separately from measured ones",r.byteBatch.committed===2&&r.byteBatch.reviewed===2&&r.byteBatch.measured===0);
 f=fixture();r=f.run(1);const previous=f.open().head();r=f.run(1,jobs,"e".repeat(64));ok("changed policy restarts scheduling but preserves historical sequence",f.open().head().cursor.dispatches===1&&f.open().head().sequence===previous.sequence+1&&r.byteBatch.firstSequence===2);
 f=fixture();ok("duplicate catalog rejected before any measurement",fails(()=>f.run(4,[jobs[0],jobs[0]]))&&f.measures.length===0);
 f=fixture();r=f.run(4);ok("summary contains no source path ID or witness",!JSON.stringify(r).includes("小說/")&&!JSON.stringify(r).includes("doc0")&&!JSON.stringify(r).includes("witness"));
 return out;
}

function testV6ByteAuditCandidates(S,core,format){
 const out=[],ok=(n,x)=>{if(!x)throw Error(n);out.push(n)},fails=f=>{try{f();return false}catch(e){return true}},head="a".repeat(40),blob="b".repeat(40),folder="小說/Test/01_章節/GEMINI_120章起",path=folder+"/121_章_Gemini版.txt",route={key:"r",kind:"folder",sourceId:"src",parentId:"root",sourceName:"Gemini",destination:folder,layout:"chapter",format:"auto",reviewed:true,projectId:"p",lineId:"l",edition:"parallel",firstChapter:120},routes={schema:1,revision:1,rules:[route]},b={writerId:"writer",rootId:"root",mirrorId:"mirror",journalFolderId:"pj",anchor:[{id:"mirror",name:"小說"}]},bindings={placement:b,transfer:{writerId:"writer",rootId:"root",folderId:"raw"},git:{maxBytes:1024}},owner={ownedByMe:true,shared:false,trashed:false,size:"4",tags:{}},f=(id,name,parent)=>({id,name,parents:[parent],mime:"application/vnd.google-apps.folder",version:"1",epoch:"e",originMeta:owner}),source={id:"doc",name:"121_章.txt",parents:["src"],mime:"text/plain",version:"7",epoch:"e",originMeta:owner},explicit={lane:"DRIVE",sourceId:"doc",sourceName:source.name,sourceParentId:"src",representation:"RAW",privateApproved:true,publicPlacementRequested:false},m={lane:"MIRROR",path,mime:"text/plain",privateMirrorApproved:true},autoDrive=[{routeKey:"r",routeRevision:1,privateApproved:true,publicPlacementRequested:false,representations:["RAW"]}],autoMirror=[{prefix:folder,privateMirrorApproved:true,versionArchiveApproved:false,extensions:["txt"]}];
 function fixture(){
  const rows={src:f("src","Gemini","root"),mirror:f("mirror","小說","root"),doc:{...source}},ledger={scope:"user",phase:"LIVE",complete:true,epoch:"e",revision:1,rows},snapshot={ledger,binding:b,observed:{inventoryRevision:1,epoch:"e",sharedRosterEmpty:true},artifactView:null},tree={truncated:false,tree:[{path,type:"blob",mode:"100644",sha:blob,size:4}]},table={schema:1,revision:1,ownerApproved:true,jobs:[]};
  return {snapshot,tree,table,excluded:["raw","mirror","pj"]};
 }
 function run(x){const plan=createV6LibraryAudit(core,format).plan({snapshot:x.snapshot,table:routes,tree:x.tree,head,placementRows:{},bindings,excluded:x.excluded});return v6ByteAuditCandidates(core,format,x.snapshot,routes,x.tree,plan,x.table,bindings,x.excluded);}
 let x=fixture();ok("routing and audit report do not grant content read",run(x).length===0);
 x.table.jobs=[explicit,m];let p=run(x);ok("approved exact source and mirror independently scheduled",p.length===2&&p.some(j=>j.kind==="ROUTE"&&j.rep.path===path&&j.source.version==="7")&&p.some(j=>j.kind==="MIRROR"));
 x=fixture();x.table.autoDrive=autoDrive;x.table.autoMirror=autoMirror;ok("approved automatic scopes discover eligible source and mirror",run(x).length===2);
 x.table.jobs=[{...explicit,privateApproved:false},{...m,privateMirrorApproved:false}];ok("explicit denial overrides automatic grants",run(x).length===0);
 x.table.jobs=[{...explicit,privateOnly:true}];ok("private-only grant never becomes public route comparison",run(x).every(j=>j.kind!=="ROUTE"));
 x=fixture();x.table.jobs=[{...explicit,sourceName:"舊名.txt"}];ok("stale source name prevents read",run(x).length===0);
 x=fixture();x.table.jobs=[explicit];x.snapshot.ledger.rows.src.originMeta={...owner,shared:true};ok("shared ancestor excluded",run(x).length===0);
 x=fixture();x.table.jobs=[explicit];x.excluded.push("src");ok("control ancestry excluded",run(x).length===0);
 x=fixture();x.table.jobs=[explicit];x.snapshot.ledger.rows.other={...source,id:"other",name:"121_另一章.txt"};ok("ambiguous chapter claim excluded",run(x).length===0);
 x=fixture();x.table.jobs=[explicit,explicit];ok("duplicate approvals fail closed",fails(()=>run(x)));
 x=fixture();x.table.jobs=[explicit];x.tree.tree=[];ok("approved source with missing Git still eligible for measurement",run(x)[0].gitEntry===null);
 x=fixture();x.table.jobs=[{...m,path:"小說/Test/衍生閱讀/原件.txt.md"}];x.tree.tree=[{path:x.table.jobs[0].path,type:"blob",mode:"100644",sha:blob,size:4}];ok("derived reading path not used as source mirror target",run(x).length===0);
 // Run the production plan and candidate generation through the delta wrappers,
 // and independently compare every report row and job against the base functions.
 const digest=s=>{let h=2166136261;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);},io={digest},full=(x,cc=core,ff=format)=>{const plan=createV6LibraryAudit(cc,ff).plan({snapshot:x.snapshot,table:routes,tree:x.tree,head,placementRows:{},bindings,excluded:x.excluded});return {plan,jobs:v6ByteAuditCandidates(cc,ff,x.snapshot,routes,x.tree,plan,x.table,bindings,x.excluded)};};
 const compare=(x,prior)=>{const memo=createV6DeltaRouteMemo(S,io,core,format,routes,prior),delta=full(x,memo.core,memo.format),base=full(x);if(S.canonical(delta)!==S.canonical(base))throw Error("delta catalog diverged from full");return {memo,...delta};};
 x=fixture();x.table.autoDrive=autoDrive;x.table.autoMirror=autoMirror;
 let cold=compare(x,{});ok("delta full-plan and candidate cold equivalence",cold.jobs.length===2&&cold.memo.stats.routeComputed===1);
 x=JSON.parse(JSON.stringify(x));x.snapshot.ledger.rows.doc.version="8";let warm=compare(x,cold.memo.rows());ok("changed Drive source version survives exact catalog comparison",warm.jobs.some(j=>j.kind==="ROUTE"&&j.source.version==="8")&&warm.memo.stats.routeComputed===1);
 x=JSON.parse(JSON.stringify(x));x.tree.tree[0].sha="c".repeat(40);let gitDelta=compare(x,warm.memo.rows());ok("Git blob change recomputes current candidate while reusing Drive resolution",gitDelta.jobs.every(j=>j.gitEntry.sha==="c".repeat(40))&&gitDelta.memo.stats.routeComputed===0);
 x=JSON.parse(JSON.stringify(x));x.snapshot.ledger.rows.other={...source,id:"other",name:"121_另一章.txt"};let collision=compare(x,gitDelta.memo.rows());ok("new conflicting chapter invalidates unchanged candidate globally",collision.jobs.every(j=>j.kind!=="ROUTE")&&collision.memo.stats.routeReused>=1);
 delete x.snapshot.ledger.rows.other;x.snapshot.ledger.rows.doc.originMeta={...owner,shared:true};let permission=compare(x,collision.memo.rows());ok("permission change excludes source in complete candidate generation",permission.jobs.every(j=>j.kind!=="ROUTE"));
 x=fixture();x.table.autoDrive=autoDrive;const many=x.snapshot.ledger.rows;delete many.doc;
 for(let i=0;i<1000;i++){const id="doc"+i;many[id]={...source,id,name:String(120+i)+"_章.txt"};}
 cold=compare(x,{});x=JSON.parse(JSON.stringify(x));x.snapshot.ledger.rows.doc500.version="8";warm=compare(x,cold.memo.rows());
 ok("1000-file catalog recomputes one route and one format, full result equal",cold.jobs.length===1000&&warm.jobs.length===1000&&warm.memo.stats.routeComputed===1&&warm.memo.stats.routeReused===999&&warm.memo.stats.formatComputed===1&&warm.memo.stats.formatReused===999);
 const shard=(x,prior,affected)=>{const memo=createV6DeltaRouteMemo(S,io,core,format,routes,prior,affected,true),context={memo},plan=createV6LibraryAudit(memo.core,memo.format).plan({snapshot:x.snapshot,table:routes,tree:x.tree,head,placementRows:{},bindings,excluded:x.excluded},context),jobs=v6ByteAuditCandidates(memo.core,memo.format,x.snapshot,routes,x.tree,plan,x.table,bindings,x.excluded,context);if(S.canonical({plan,jobs})!==S.canonical(full(x)))throw Error("shard candidate differs from independent full");return {memo,plan,jobs};};
 cold=shard(x,{},null);ok("cold shard candidate cache seeded from complete independent plan",cold.memo.stats.candidateComputed===1000);
 x=JSON.parse(JSON.stringify(x));x.snapshot.ledger.rows.doc500.version="9";
 let affected=v6DeltaAffectedIds(x.snapshot.ledger.rows,{status:"DELTA",changedIds:["doc500"]},2048);
 warm=shard(x,cold.memo.rows(),affected);
 ok("single changed source reuses 999 route and candidate computations",warm.memo.stats.shardReused===999&&warm.memo.stats.routeComputed===1&&warm.memo.stats.candidateReused===999&&warm.memo.stats.candidateComputed===1);
 x=JSON.parse(JSON.stringify(x));x.tree.tree[0].sha="d".repeat(40);
 let g=shard(x,warm.memo.rows(),new Set());ok("changed Git entry invalidates one otherwise unchanged positive candidate",g.memo.stats.candidateReused===999&&g.memo.stats.candidateComputed===1&&g.jobs.find(j=>j.source?.id==="doc1").gitEntry.sha==="d".repeat(40));
 x=JSON.parse(JSON.stringify(x));x.snapshot.ledger.rows.duplicate={...source,id:"duplicate",name:"121_重複.txt"};
 let c=shard(x,g.memo.rows(),new Set(["duplicate"]));
 ok("new chapter collision drops previous untouched candidate and never persists stale positive",c.jobs.length===999&&!c.jobs.some(j=>j.source?.id==="doc1")&&!c.memo.rows().doc1.candidates);
 delete x.snapshot.ledger.rows.duplicate;let resolved=shard(x,c.memo.rows(),new Set(["duplicate"]));
 ok("removed competing source recomputes restored candidate",resolved.jobs.length===1000&&resolved.memo.stats.candidateComputed===1);
 x=JSON.parse(JSON.stringify(x));x.snapshot.ledger.rows.src.originMeta={...owner,shared:true};
 affected=v6DeltaAffectedIds(x.snapshot.ledger.rows,{status:"DELTA",changedIds:["src"]},2048);
 let revoked=shard(x,resolved.memo.rows(),affected);ok("ancestor sharing invalidates all descendants without positive reuse",revoked.jobs.length===0&&revoked.memo.stats.candidateReused===0);
 x=fixture();x.table.autoDrive=autoDrive;x.table.autoMirror=autoMirror;
 cold=shard(x,{},null);warm=shard(x,cold.memo.rows(),null);ok("uncertain shard fallback recomputes candidate, preserves full equivalence",warm.memo.stats.candidateReused===0&&warm.memo.stats.candidateComputed===1);
 x=JSON.parse(JSON.stringify(x));x.table.jobs=[{...explicit,privateApproved:false}];warm=shard(x,cold.memo.rows(),new Set());ok("current explicit denial cannot be bypassed by positive cache",warm.jobs.every(j=>j.kind!=="ROUTE"));
 let calls=0;const cc={...core,resolve:(...a)=>{calls++;return core.resolve(...a);}},ctx={};x=fixture();x.table.autoDrive=autoDrive;
 const pp=createV6LibraryAudit(cc,format).plan({snapshot:x.snapshot,table:routes,tree:x.tree,head,placementRows:{},bindings,excluded:x.excluded},ctx);
 calls=0;const shared=v6ByteAuditCandidates(cc,format,x.snapshot,routes,x.tree,pp,x.table,bindings,x.excluded,ctx),sharedCalls=calls;
 calls=0;const separate=v6ByteAuditCandidates(cc,format,x.snapshot,routes,x.tree,pp,x.table,bindings,x.excluded);
 ok("same invocation claim graph reused instead of rebuilding and output equal",sharedCalls<calls&&S.canonical(shared)===S.canonical(separate));
 // Exercise the actual immutable inventory store and the actual route memo store
 // across simulated invocations; the full planner is still the independent oracle.
 const objects=new Map(),heads=new Map();let seq=0;
 const privateIO={digest,head:k=>heads.get(k)||null,setHead:(k,v)=>heads.set(k,v),get:k=>objects.get(k),put:(scope,v)=>{const id="p"+(++seq);objects.set(id,v);return id;},lock:f=>f()};
 const inventory=S.build(privateIO,"inventory_user"),binding="a".repeat(64),pin="e".repeat(64),cache=buildV6DeltaRouteStore(S,privateIO,binding);
 x=fixture();x.table.autoDrive=autoDrive;
 const saveInventory=(expected,next)=>inventory.transaction(expected,()=>({schema:1,scope:"inventory_user",revision:expected===null?0:expected+1,epoch:"e",phase:"LIVE",complete:true,rows:next,receipts:{}}));
 saveInventory(null,x.snapshot.ledger.rows);let inv=inventory.load();
 const useInventory=inv=>{x.snapshot.ledger={...inv.state,scope:"user"};x.snapshot.observed={...x.snapshot.observed,inventoryRevision:inv.state.revision};};
 useInventory(inv);cold=shard(x,{},null);let cacheBase=cache.load(pin,1000,60000);
 ok("cold persistent cache publishes with exact inventory base",cache.publish(cacheBase,pin,cold.memo.rows(),()=>true,inv.ptr).status==="PUBLISHED");
 cacheBase=cache.load(pin,2000,60000);
 ok("persisted cache readback retains exact inventory pointer and positive job",S.canonical(cacheBase.inventory)===S.canonical(inv.ptr)&&!!cacheBase.rows.doc.candidates.RAW.job);
 saveInventory(0,{...inv.state.rows,doc:{...inv.state.rows.doc,version:"10"}});inv=inventory.load();useInventory(inv);
 let dd=inventory.diffRows(cacheBase.inventory,inv,4,2048);warm=shard(x,cacheBase.rows,v6DeltaAffectedIds(inv.state.rows,dd,2048));
 ok("persistent shard change recomputes current version",dd.changedIds.length===1&&warm.memo.stats.candidateComputed===1&&warm.jobs[0].source.version==="10");
 ok("updated candidate cache commits new exact base",cache.publish(cacheBase,pin,warm.memo.rows(),()=>true,inv.ptr).status==="PUBLISHED");
 cacheBase=cache.load(pin,3000,60000);dd=inventory.diffRows(cacheBase.inventory,inv,4,2048);warm=shard(x,cacheBase.rows,v6DeltaAffectedIds(inv.state.rows,dd,2048));
 ok("next invocation reads immutable cache and reuses unchanged candidate",dd.changedIds.length===0&&warm.memo.stats.candidateReused===1&&cache.publish(cacheBase,pin,warm.memo.rows(),()=>true,inv.ptr).status==="UNCHANGED");
 const newer=inventory.transaction(1,()=>({...inv.state,revision:2,changeCursor:"new-cursor"}));inv=inventory.load();useInventory(inv);
 dd=inventory.diffRows(cacheBase.inventory,inv,4,2048);warm=shard(x,cacheBase.rows,v6DeltaAffectedIds(inv.state.rows,dd,2048));
 ok("header-only manifest change safely retains prior immutable base without new cache writes",!!newer.pointer&&dd.changedBuckets===0&&warm.memo.stats.candidateReused===1&&cache.publish(cacheBase,pin,warm.memo.rows(),()=>true,inv.ptr).status==="UNCHANGED"&&S.canonical(cache.load(pin,4000,60000).inventory)===S.canonical(cacheBase.inventory));
 ok("changed policy cannot load prior positive candidate",cache.load("f".repeat(64),4000,60000).status==="POLICY_CHANGED");
 const projectionCompare=x=>{
  const base=full(x),context={},input={snapshot:x.snapshot,table:routes,tree:x.tree,head,placementRows:{},bindings,excluded:x.excluded},projection=createV6LibraryAudit(core,format).candidatePlan(input,context);
  const jobs=v6ByteAuditCandidates(core,format,x.snapshot,routes,x.tree,projection,x.table,bindings,x.excluded,context);
  const baseCatalog=v6FreshCatalogFromPlan(base.plan,base.jobs),nextCatalog=v6FreshCatalogFromPlan(projection,jobs);
  if(S.canonical(baseCatalog)!==S.canonical(nextCatalog)||S.canonical(jobs)!==S.canonical(base.jobs))throw Error("projection candidate/catalog divergence");
  return {base,projection,jobs,catalog:nextCatalog};
 };
 x=fixture();x.table.autoDrive=autoDrive;x.table.autoMirror=autoMirror;let q=projectionCompare(x);
 ok("projection and independent full planner produce identical candidate catalog",q.jobs.length===2);
 x.snapshot.ledger.rows.other={...source,id:"other",name:"121_另一章.txt"};q=projectionCompare(x);ok("projected collision still invalidates prior candidate",q.jobs.every(j=>j.kind!=="ROUTE"));
 delete x.snapshot.ledger.rows.other;x.snapshot.ledger.rows.src.originMeta={...owner,shared:true};q=projectionCompare(x);ok("projected ancestor revocation still blocks source",q.jobs.every(j=>j.kind!=="ROUTE"));
 x=fixture();x.table.autoDrive=autoDrive;x.table.autoMirror=autoMirror;x.table.jobs=[{...explicit,privateApproved:false}];q=projectionCompare(x);ok("explicit deny preserved under projection",q.jobs.length===1&&q.jobs[0].kind==="MIRROR");
 x=fixture();x.table.autoDrive=autoDrive;x.table.autoMirror=autoMirror;for(let i=0;i<1000;i++){const id="history"+i;x.snapshot.ledger.rows[id]={id,status:"UNAVAILABLE_KEEP_HISTORY",epoch:"e"};}
 q=projectionCompare(x);ok("1000 discarded history details preserve complete catalog metadata denominator",q.projection.rows.length===2&&q.catalog.denominators.metadataRows===q.base.plan.rows.length&&q.catalog.denominators.metadataRows>=1002);
 return out;
}


/* 50: independently checked static reading projection, bound to the exact
 * measured private bytes. Never publish or execute content. No browser claim.
 * Larger text is paged at line boundaries; overlong lines stay review. */
function v6ReadingMime50(mime){
 return ["text/plain","text/markdown","text/csv","text/tab-separated-values","application/json"].includes(mime);
}
function v6ReadingProbe50(env,bytes,mime,identity){
 if(!v6ReadingMime50(mime))return null;
 if(!bytes||!identity||!Number.isSafeInteger(bytes.length)||bytes.length<0||bytes.length>env.maxBytes||bytes.length!==identity.bytes||env.digestBytes(bytes)!==identity.sha256)throw Error("V6_READING_PROBE_IDENTITY");
 const base={schema:1,sha256:identity.sha256,bytes:identity.bytes,units:0,pages:0,authority:"PRIVATE_STATIC_PROJECTION_ONLY",renderVerified:false},out=(status,extra={})=>({...base,status,...extra});
 let raw;
 try{raw=v6StrictUtf8(bytes);}catch(e){return out("TEXT_ENCODING_REVIEW");}
 const units=raw.length;
 if(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(raw))return out("TEXT_CONTROL_REVIEW",{units});
 if(!raw.replace(/^\uFEFF/,"").trim())return out("TEXT_BLANK_REVIEW",{units});
 const limit=128*1024,renderer=createV6Reading(),parts=[];let pos=0;
 while(pos<units){
  let stop=Math.min(units,pos+limit);
  if(stop<units){
   // Prefer complete physical lines; never split CRLF or a surrogate pair.
   let line=Math.max(raw.lastIndexOf("\n",stop-1),raw.lastIndexOf("\r",stop-1));
   if(line<pos)return out("TEXT_LONG_LINE_REVIEW",{units});
   stop=line+1;if(raw.charAt(line)==="\r"&&raw.charAt(stop)==="\n")stop++;
  }
  parts.push(raw.slice(pos,stop));pos=stop;
  if(parts.length>128)return out("TEXT_PAGE_LIMIT_REVIEW",{units});
 }
 if(parts.join("")!==raw)throw Error("V6_READING_PROBE_PAGES");
 for(const part of parts){
  if(env.check)env.check();
  let rendered;
  try{rendered=renderer.render(part,{objectId:"static_audit_only",sourceName:"Private static verification",sourceVersion:"1",sha256:identity.sha256,kind:"mixed",roles:[]});}
  catch(e){if(e?.v5Deferred)throw e;return out("TEXT_STATIC_REVIEW",{units});}
  if(!rendered.staticAudit?.exactSourceText||!rendered.staticAudit.staticStructureVerified||rendered.staticAudit.sourceUnits!==part.length||rendered.renderVerified!==false)return out("TEXT_STATIC_REVIEW",{units});
 }
 return out(parts.length===1?"TEXT_STATIC_EXACT":"TEXT_PAGED_STATIC_EXACT",{units,pages:parts.length});
}
function v6ReadingClass50(r){
 if(!v6ReadingMime50(r.mime))return "NON_TEXT";
 if(!r.reading)return "TEXT_UNMEASURED";
 return r.reading.status;
}
function v6ValidateReadingProbe50(r){
 const p=r.reading;if(p===undefined)return true;
 const m=r.kind==="MIRROR"&&r.mirrorComparison==="MIRROR_BYTES_EQUAL"?r.mirror:r.kind==="ROUTE"&&r.stageComparison==="STAGE_SOURCE_BYTES_EQUAL"&&r.stage?.receiptMatches===true?r.stage:null;
 const statuses=["TEXT_STATIC_EXACT","TEXT_PAGED_STATIC_EXACT","TEXT_ENCODING_REVIEW","TEXT_CONTROL_REVIEW","TEXT_BLANK_REVIEW","TEXT_LONG_LINE_REVIEW","TEXT_PAGE_LIMIT_REVIEW","TEXT_STATIC_REVIEW"],good=["TEXT_STATIC_EXACT","TEXT_PAGED_STATIC_EXACT"].includes(p?.status);
 if(!m||!r.observed||!r.freshByteReadback||!v6ReadingMime50(r.mime)||!p||Object.keys(p).sort().join(",")!=="authority,bytes,pages,renderVerified,schema,sha256,status,units"||p.schema!==1||p.authority!=="PRIVATE_STATIC_PROJECTION_ONLY"||p.renderVerified!==false||p.sha256!==m.sha256||p.bytes!==m.bytes||!Number.isSafeInteger(p.units)||p.units<0||p.units>p.bytes||!Number.isSafeInteger(p.pages)||p.pages<0||p.pages>128||!statuses.includes(p.status)||good&&(p.units===0||p.pages===0||p.status==="TEXT_STATIC_EXACT"&&p.pages!==1||p.status==="TEXT_PAGED_STATIC_EXACT"&&p.pages<2)||!good&&p.pages!==0)throw Error("V6_READING_PROBE_RESULT");
 return true;
}
function testV6ReadingProbe50(){
 const t=[],ok=(n,v)=>{if(!v)throw Error(n);t.push(n);},fail=f=>{try{f();return false;}catch(e){return true;}},H="a".repeat(64),env={maxBytes:8*1024*1024,digestBytes:()=>H},run=(a,m="text/plain")=>v6ReadingProbe50(env,a,m,{sha256:H,bytes:a.length});
 ok("traditional Chinese, emoji and CRLF static exact",run([0xef,0xbb,0xbf,0xe7,0xb9,0x81,13,10,0xf0,0x9f,0x98,0x80]).status==="TEXT_STATIC_EXACT");
 ok("invalid UTF8 never promoted",run([0xc0,0xaf]).status==="TEXT_ENCODING_REVIEW");
 ok("NUL control held",run([65,0,66]).status==="TEXT_CONTROL_REVIEW");
 ok("blank text flagged",run([32,13,10]).status==="TEXT_BLANK_REVIEW");
 ok("HTML-like source escaped in static projection",run([...'<script>&</script>'].map(x=>x.charCodeAt(0))).status==="TEXT_STATIC_EXACT");
 const long=new Uint8Array(150000);long.fill(65);ok("long single line safely held",run(long).status==="TEXT_LONG_LINE_REVIEW");
 for(let i=79;i<long.length;i+=80)long[i]=10;
 ok("large text exact paged projection",run(long).status==="TEXT_PAGED_STATIC_EXACT"&&run(long).pages===2);
 ok("binary separated from text",run([1,2],"application/octet-stream")===null);
 ok("wrong source hash rejected",fail(()=>v6ReadingProbe50(env,[65],"text/plain",{sha256:"b".repeat(64),bytes:1})));
 const p=run([65]),r={kind:"MIRROR",mime:"text/plain",observed:true,freshByteReadback:true,mirrorComparison:"MIRROR_BYTES_EQUAL",mirror:{sha256:H,bytes:1},reading:p};
 ok("quality proof bound to measured raw bytes",v6ValidateReadingProbe50(r));
 ok("cannot claim browser rendering",fail(()=>v6ValidateReadingProbe50({...r,reading:{...p,renderVerified:true}})));
 ok("cannot attach quality proof to unequal mirror",fail(()=>v6ValidateReadingProbe50({...r,mirrorComparison:"MIRROR_BYTES_DIFFER"})));
 ok("historical missing reading remains unmeasured",v6ReadingClass50({...r,reading:undefined})==="TEXT_UNMEASURED");
 return t;
}


/* novel_sync_v6/runtime.gs */
/* V6 isolated runtime: one fair bounded lane per invocation; explicit installation only. */
// Only numeric progress and known stop reasons leave the private byte journal.
function v6SafeWorkBatch(m,safe){
 if(!m||!["limit","attempted","settled","verified"].every(k=>Number.isSafeInteger(m[k])&&m[k]>=0)||m.limit<2||m.limit>4||m.verified>m.settled||m.settled>m.attempted||m.attempted>m.limit||!["BATCH_LIMIT","NO_DUE_WORK","INDEX_REFRESHED","WORK_REVIEW","INPUT_CHANGED","UNSETTLED_ATTEMPT","BUDGET_OR_PROVIDER","EXECUTION_REVIEW"].includes(m.stop))return null;
 return {limit:m.limit,attempted:m.attempted,settled:m.settled,verified:m.verified,lastStatus:m.lastStatus===null?null:safe(m.lastStatus),stop:m.stop};
}
function v6SafeByteBatch(m,safe){
 if(!m)return null;
 const int=x=>Number.isSafeInteger(x)&&x>=0,seq=x=>Number.isSafeInteger(x)&&x>0;
 if(!["limit","candidates","attempted","committed","measured","reviewed"].every(k=>int(m[k]))||m.limit<1||m.limit>8||m.attempted>Math.min(m.limit,m.candidates)||m.committed>m.attempted||m.measured+m.reviewed!==m.committed||!(m.committed===0?m.firstSequence===null&&m.lastSequence===null:seq(m.firstSequence)&&seq(m.lastSequence)&&m.lastSequence-m.firstSequence+1===m.committed)||!["NO_JOBS","ALL_CANDIDATES_VISITED","BATCH_LIMIT","INPUT_CHANGED","BUDGET_OR_PROVIDER","EXECUTION_REVIEW"].includes(m.stop))return null;
 return {limit:m.limit,candidates:m.candidates,attempted:m.attempted,committed:m.committed,measured:m.measured,reviewed:m.reviewed,firstSequence:m.firstSequence,lastSequence:m.lastSequence,stop:safe(m.stop)};
}
function v6SafeDeltaMetrics(m,safe){
 const out={};for(const k of ["routeComputed","routeReused","formatComputed","formatReused","uncacheable","routeBuckets","gitBuckets","changedPaths","changedTreeReads","reusedSubtrees","shardReused","candidateReused","candidateComputed","candidateOmittedBuckets","candidateOmittedRows","changedBuckets","affectedIds","reportRows","metadataRows"])if(Number.isSafeInteger(m[k])&&m[k]>=0)out[k]=m[k];for(const k of ["routeCache","gitCache","gitStatus","shardStatus","reportMode"])if(typeof m[k]==="string")out[k]=safe(m[k]);return out;
}
function v6SafeSharedProgress(m){
 if(!m||!["round","observed","historical","live","review"].every(k=>Number.isSafeInteger(m[k])&&m[k]>=0)||m.round<1||m.observed+m.historical>2000||m.live+m.review>m.observed||typeof m.rosterComplete!=="boolean")return null;
 return {round:m.round,rosterComplete:m.rosterComplete,observed:m.observed,historical:m.historical,live:m.live,review:m.review,freshWholeScope:false};
}
function v6SafeVisibleProgress(m){
 if(!m||!Number.isSafeInteger(m.revision)||m.revision<0||!["LIST","REPLAY","LIVE","CHANGE_REPLAY","RESCAN_REQUIRED"].includes(m.phase)||typeof m.snapshotObserved!=="boolean")return null;
 return {revision:m.revision,phase:m.phase,snapshotObserved:m.phase==="LIVE"&&m.snapshotObserved===true,freshWholeScope:false};
}
function v6SafeSharedPreservationProgress(m){
 if(!m||!["RAW","NATIVE_TEXT","NATIVE_DOCX","NATIVE_PDF","NATIVE_XLSX","NATIVE_PPTX","NATIVE_SVG","NATIVE_COPY","DOCS_STRUCTURE","DOCS_IMAGE","DOCS_REVISION_INDEX","DOCS_REVISION_DOCX","DOCS_EVIDENCE_BUNDLE"].includes(m.representation)||typeof m.privateReadbackVerified!=="boolean"||typeof m.currentSourceVerified!=="boolean")return null;
 return {representation:m.representation,privateReadbackVerified:m.privateReadbackVerified===true,currentSourceVerified:m.privateReadbackVerified===true&&m.currentSourceVerified===true,nativeOriginalVerified:false};
}
function v6SafeRouteReading60(m,safe){
 if(m?.attempted===false&&m.bytesVerified===false&&["READING_CONFLICT_ROUTE_REVIEW","READING_STAGE_IDENTITY_REVIEW"].includes(m.status))return {attempted:0,bytesVerified:0,renderVerified:false,status:m.status};
 if(m?.attempted===true&&typeof m.bytesVerified==="boolean")return {attempted:1,bytesVerified:m.bytesVerified?1:0,renderVerified:false,status:safe(m.status)};
 if(Number.isSafeInteger(m?.attempted)&&m.attempted>=1&&m.attempted<=4&&Number.isSafeInteger(m.bytesVerified)&&m.bytesVerified>=0&&m.bytesVerified<=m.attempted)return {attempted:m.attempted,bytesVerified:m.bytesVerified,renderVerified:false};
 return null;
}
function v6SafeNativeReadingProgress(m){
 if(!m||typeof m.attempted!=="boolean"||typeof m.bytesVerified!=="boolean"||m.bytesVerified&&!m.attempted)return null;
 return {attempted:m.attempted,bytesVerified:m.bytesVerified,historyOnly:true,currentSourceVerified:false};
}
function v6SafeSharedCoverageProgress(m){
 if(!m||typeof m.attempted!=="boolean"||typeof m.passRecorded!=="boolean"||typeof m.snapshotAdvanced!=="boolean"||![m.processed,m.verified].every(n=>Number.isSafeInteger(n)&&n>=0&&n<=8192)||m.verified>m.processed||m.total!==null&&(!Number.isSafeInteger(m.total)||m.total<0||m.total>8192||m.processed>m.total)||m.total===null&&m.processed!==0||m.passRecorded&&(m.total===null||m.processed!==m.total)||m.unresolved!==null&&(!Number.isSafeInteger(m.unresolved)||m.unresolved<0||m.unresolved>500000))return null;
 return {attempted:m.attempted,processed:m.processed,total:m.total,verified:m.verified,unresolved:m.unresolved,passRecorded:m.passRecorded,snapshotAdvanced:m.snapshotAdvanced,historyOnly:true,currentSourceVerified:false,attachmentsVerified:false,revisionHistoryVerified:false};
}

/* Cross-lane cooldown: logical request groups, NOT provider quota counters.
 * A fetch limit may be GitHub or Google; conservatively defer fetch work,
 * while metadata-only lanes can still progress. Drive/Blob share a group. */
function v6SharedBudget64(props){
 const key=lane=>{if(!["drive","blob","fetch"].includes(lane))throw Error("V6_BUDGET_SERVICE");return "NOVEL_V6_RUNTIME_PROVIDER_RETRY_"+(lane==="fetch"?"FETCH":"GOOGLE");};
 const read=lane=>{const n=Number(props.getProperty(key(lane))||0);if(!Number.isSafeInteger(n)||n<0)throw Error("V6_BUDGET_RETRY_STATE");return n;};
 return {read,write:(lane,until)=>{if(!Number.isSafeInteger(until)||until<0)throw Error("V6_BUDGET_RETRY_DEADLINE");const k=key(lane),v=String(Math.max(read(lane),until));props.setProperty(k,v);if(props.getProperty(k)!==v)throw Error("V6_BUDGET_RETRY_READBACK");}};
}
function v6RuntimeProviderWait64(shared,lane,cfg=null){
 const google=shared.read("drive");
 return (cfg?.privatePreservationMarginBytes!==undefined&&["DRIVE","NATIVE"].includes(lane)||["MIRROR","GITHUB_READING","AUDIT","BYTE_AUDIT","FRESH_COVERAGE","REVERSE_MATCH","ROUTE_NATIVE_READING","NATIVE_READING","READING_ENTRY","SHARED_COVERAGE","SHARED_PRESERVATION"].includes(lane))?Math.max(google,shared.read("fetch")):google;
}
function v6InventoryBatchLimit64(cfg){
 const n=cfg.inventoryBatchSize===undefined?1:cfg.inventoryBatchSize;
 if(!Number.isSafeInteger(n)||n<1||n>4)throw Error("V6_INVENTORY_BATCH_CONFIG");return n;
}
/* Per-page durable transaction, bounded by same invocation budget. No
 * accumulated in-memory page is reported committed before readback. */
function v6InventoryBatch64(env,limit){
 if(!Number.isSafeInteger(limit)||limit<1||limit>4)throw Error("V6_INVENTORY_BATCH_CONFIG");
 let last=null,steps=0;
 const result=(status,retryAt=0)=>({...last,status,overall:"PARTIAL",...(retryAt?{retryAt}:{}),inventoryBatch:{limit,committedSteps:steps,historyOnly:true}});
 for(let i=0;i<limit;i++){
  try{
   if(!env.current())return result("INVENTORY_BATCH_INPUT_CHANGED");
   env.reserve();
   const r=env.step();
   if(!r||typeof r.status!=="string"||!Number.isSafeInteger(r.revision)||r.revision<0||!["LIST","REPLAY","LIVE","RESCAN_REQUIRED"].includes(r.phase))throw Error("V6_INVENTORY_BATCH_RESULT");
   if(last&&r.revision<last.revision)throw Error("V6_INVENTORY_BATCH_ROLLBACK");
   last=r;steps++;
   if(!env.current())return result("INVENTORY_BATCH_INPUT_CHANGED");
   if(["NO_CHANGE","EMPTY_CURSOR_ADVANCED"].includes(r.status)||r.metadataCoverage==="USER_SCOPE_LIST_AND_REPLAY_COMPLETE"||r.phase==="RESCAN_REQUIRED")return result(r.status);
  }catch(e){if(e?.v5Deferred)return result("INVENTORY_BATCH_DEFERRED",Number(e.retryAt)||0);if(steps)return result("INVENTORY_BATCH_REVIEW_REQUIRED");throw e;}
 }
 return result(last.status);
}
function v6SafeInventoryBatch64(m){
 return m&&Number.isSafeInteger(m.limit)&&m.limit>=1&&m.limit<=4&&Number.isSafeInteger(m.committedSteps)&&m.committedSteps>=0&&m.committedSteps<=m.limit?{limit:m.limit,committedSteps:m.committedSteps,historyOnly:true}:null;
}
/* Cache verified control bytes only within this budget invocation. Live
 * location, version, checksum, owner-only ACL, and binding checks remain
 * mandatory. Missing provider SHA-256 falls back to full byte read. */
const v6ControlCaches64=new WeakMap();
function v6FixedControlCachedRead64(io,b,cache){
 const key=JSON.stringify([b.writerId,b.folderId,b.fileId,b.bytes,b.digest]),old=cache.get(key);let observed=null,used=false,loaded=null;
 const meta=k=>{const m=io.meta(k);if(k===b.fileId){
  if(used&&(!m||m.sha256Checksum!==b.digest||m.version!==observed?.version||m.name!==observed?.name))throw Error("V6_RUNTIME_CONTROL_CACHE_CHANGED");
  observed=m;
 }return m;};
 const read=k=>{
  if(k===b.fileId&&old&&observed?.sha256Checksum===b.digest&&observed.version===old.version&&observed.name===old.name){used=true;return {...old.raw};}
  const r=io.read(k);loaded={raw:r,version:observed?.version,name:observed?.name};return r;
 };
 const r=readV6LegacySnapshot({...io,meta,read},b);
 if(!used&&loaded&&observed?.sha256Checksum===b.digest&&loaded.version===observed.version&&loaded.name===observed.name){
  if(cache.size>=8&&!cache.has(key))cache.delete(cache.keys().next().value);
  cache.set(key,{...loaded,raw:{...loaded.raw}});
 }
 return r;
}
function testV6RuntimeEfficiency64(){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},fails=f=>{try{f();return false}catch(e){return true}},p=new Map(),props={getProperty:k=>p.get(k)??null,setProperty:(k,v)=>p.set(k,v)},shared=v6SharedBudget64(props),limits={ms:75000,fetch:10,drive:10,blob:10};let now=1000,local=0,fetches=0;
 const mk=()=>NovelV5Budget.create(()=>now,()=>local,t=>local=t,limits,shared),a=mk();
 try{a.call("fetch",()=>++fetches);a.http(429,{"Retry-After":"120"});}catch(e){ok("observed HTTP cooldown propagated",e.v5Deferred&&e.retryAt===121000&&shared.read("fetch")===121000);}
 local=0;const b=mk();ok("another lane cannot hit blocked fetch but metadata can proceed",fails(()=>b.call("fetch",()=>++fetches))&&b.call("drive",()=>true)&&fetches===1);
 ok("scheduler skips only fetch-dependent work during fetch cooldown",v6RuntimeProviderWait64(shared,"MIRROR")===121000&&v6RuntimeProviderWait64(shared,"INVENTORY")===0&&v6RuntimeProviderWait64(shared,"DRIVE",{privatePreservationMarginBytes:1})===121000);
 ok("reserve blocks before mutation when required fetch unavailable",fails(()=>b.reserve({fetch:1,drive:2},1000)));
 now=121001;local=0;ok("cooldown expiry permits fetch again",mk().call("fetch",()=>++fetches)===2);
 const d=mk();try{d.call("drive",()=>{throw Error("daily quota exceeded")});}catch(e){ok("Drive quota protects all Google lanes",e.v5Deferred&&shared.read("blob")===now+3600000&&v6RuntimeProviderWait64(shared,"INVENTORY")===now+3600000);}
 shared.write("drive",now+1);ok("shorter cooldown cannot erase existing provider deadline",shared.read("drive")===now+3600000);
 local=0;ok("local invocation exhaustion never fabricates global cooldown",(()=>{const x=NovelV5Budget.create(()=>now,()=>0,()=>{}, {...limits,fetch:0},shared);const before=shared.read("fetch");return fails(()=>x.call("fetch",()=>true))&&shared.read("fetch")===before;})());
 ok("invalid reserve cannot bypass accounting",fails(()=>mk().reserve({unknown:1},10))&&fails(()=>mk().reserve({fetch:-1},10)));
 function inv(){const f={i:0,live:true,res:0,failAt:0,changeAt:0};f.env={current:()=>f.live,reserve:()=>{if(++f.res===f.failAt){const e=Error("limit");e.v5Deferred=true;e.retryAt=123;throw e;}},step:()=>{const i=++f.i;if(i===f.changeAt)f.live=false;return {status:"INVENTORY_PAGE_COMMITTED",revision:i,phase:i===4?"LIVE":i===3?"REPLAY":"LIST",metadataCoverage:i===4?"USER_SCOPE_LIST_AND_REPLAY_COMPLETE":"INCOMPLETE"};}};return f;}
 let f=inv(),r=v6InventoryBatch64(f.env,4);ok("four durable pages per tick until complete",r.inventoryBatch.committedSteps===4&&r.phase==="LIVE"&&f.i===4);
 f=inv();f.failAt=3;r=v6InventoryBatch64(f.env,4);ok("budget interruption preserves last two page outcomes",r.status==="INVENTORY_BATCH_DEFERRED"&&r.inventoryBatch.committedSteps===2&&r.revision===2&&r.retryAt===123);
 f=inv();f.changeAt=2;r=v6InventoryBatch64(f.env,4);ok("revocation stops remaining pages",r.status==="INVENTORY_BATCH_INPUT_CHANGED"&&r.inventoryBatch.committedSteps===2&&f.i===2);
 f=inv();f.env.step=()=>({status:"NO_CHANGE",phase:"LIVE",revision:8,metadataCoverage:"USER_SCOPE_LIST_AND_REPLAY_COMPLETE"});r=v6InventoryBatch64(f.env,4);ok("idle inventory never polls four times",r.inventoryBatch.committedSteps===1&&f.res===1);
 ok("batch limit bounded, health metrics redacted",fails(()=>v6InventoryBatchLimit64({inventoryBatchSize:5}))&&v6SafeInventoryBatch64({limit:4,committedSteps:5})===null&&v6SafeInventoryBatch64({limit:4,committedSteps:3,secret:"x"}).secret===undefined);
 const H="a".repeat(64),binding={writerId:"w",folderId:"folder",fileId:"file",ownerApproved:true,digest:H,bytes:2},folder={id:"folder",mimeType:"application/vnd.google-apps.folder",ownedByMe:true,shared:false,trashed:false,version:"1"},file={id:"file",name:"policy",mimeType:"application/json",parents:["folder"],ownedByMe:true,shared:false,trashed:false,version:"2",size:"2",sha256Checksum:H},cache=new Map();let reads=0,acl=0,allowed=true,after=false,metas=0;
 const io={held:()=>true,writerId:()=>"w",meta:k=>k==="file"?{...file,...(after&&++metas===2?{sha256Checksum:"b".repeat(64)}:{})}:{...folder},ownerOnly:()=>{acl++;return allowed;},read:()=>{reads++;return {text:"{}",bytes:2,digest:H};},digestText:()=>H};
 v6FixedControlCachedRead64(io,binding,cache);v6FixedControlCachedRead64(io,binding,cache);ok("same sealed control uses one byte read and checks ACL every observation",reads===1&&acl===8);
 file.version="3";v6FixedControlCachedRead64(io,binding,cache);ok("new version requires fresh bytes even when hash unchanged",reads===2);
 delete file.sha256Checksum;v6FixedControlCachedRead64(io,binding,cache);v6FixedControlCachedRead64(io,binding,cache);ok("missing provider checksum always reads bytes",reads===4);
 allowed=false;ok("revoked ACL cannot use cache",fails(()=>v6FixedControlCachedRead64(io,binding,cache))&&reads===4);
 allowed=true;file.sha256Checksum=H;v6FixedControlCachedRead64(io,binding,cache);const oldReads=reads;after=true;metas=0;
 ok("checksum changing during cached observation is rejected",fails(()=>v6FixedControlCachedRead64(io,binding,cache))&&reads===oldReads);
 // Exercise the real inventory store, adapter and ledger across a deferred
 // multi-page pass; the next invocation must recover the persisted cursor.
 const S=NovelV5Store,L=NovelV5Ledger,R=createRuleInventory(NovelV5Drive,createRuleCore()),heads=new Map(),objects=new Map();let seq=0,locked=false;
 const digest=s=>{let h=2166136261;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619);return (h>>>0).toString(16).padStart(8,"0").repeat(8);};
 const storage={digest,lock:fn=>{if(locked)throw Error("nested");locked=true;try{return fn();}finally{locked=false;}},head:k=>heads.get(k)||null,setHead:(k,v)=>heads.set(k,JSON.parse(JSON.stringify(v))),put:(scope,v)=>{const id="o"+(++seq);objects.set(id,v);return id;},get:k=>objects.get(k)};
 const item=(id,parent)=>({id,version:"1",name:id+".txt",mime:"text/plain",parents:[parent]}),seen=[];
 const provider={start:()=>"c0",list:(scope,c)=>{seen.push(c);return c===null?{items:[item("rootFile","root")],next:"p2"}:{items:[item("deepFile","deep")],next:null};},changes:(scope,c)=>({items:[item("newFile","root")],next:null,final:"c1"})};
 const run=stop=>NovelV5InventoryRuntime.withStore(S,storage,store=>{let calls=0;return v6InventoryBatch64({current:()=>true,reserve:()=>{if(++calls===stop){const e=Error("budget");e.v5Deferred=true;throw e;}},step:()=>{const x=R.tick(L,store,provider,"user","epoch"),h=store.loadHeader().state;return {status:x.status||"INVENTORY_PAGE_COMMITTED",phase:h.phase,revision:h.revision,metadataCoverage:h.phase==="LIVE"&&h.complete?"USER_SCOPE_LIST_AND_REPLAY_COMPLETE":"INCOMPLETE"};}},4);});
 const first=run(3);ok("real store persists first list page before interruption",first.status==="INVENTORY_BATCH_DEFERRED"&&first.inventoryBatch.committedSteps===2&&first.phase==="LIST"&&seen.length===1);
 const second=run(0),state=NovelV5InventoryRuntime.withStore(S,storage,store=>store.load().state,true);
 ok("real store resumes second list page and replay without missing root/deep/new files",second.phase==="LIVE"&&second.inventoryBatch.committedSteps===2&&state.complete===true&&["rootFile","deepFile","newFile"].every(k=>state.rows[k]?.id===k)&&seen.length===2&&seen[1]==="p2");
 return out;
}

/* 67: scheduling, explicit private resume, and actual tick share the same lane guard. */
function v6RuntimeConfigValid67(cfg,writer){
 const lanes=["INVENTORY","LEGACY","DRIVE","MIRROR","GITHUB_READING","NATIVE","NATIVE_READING","ROUTE_NATIVE_READING","READING_ENTRY","AUDIT","BYTE_AUDIT","FRESH_COVERAGE","REVERSE_MATCH","SHARED_INVENTORY","SHARED_VISIBILITY","SHARED_PRESERVATION","SHARED_COVERAGE"];
 return !(!cfg||cfg.bootstrapApproved===true||cfg.nativeSetupApproved===true||cfg.readingSetupApproved===true||cfg.enabled!==true||cfg.isolated!==true||cfg.writerId!==writer||!Number.isSafeInteger(cfg.revision)||cfg.revision<1||!Array.isArray(cfg.lanes)||!cfg.lanes.length||new Set(cfg.lanes).size!==cfg.lanes.length||cfg.lanes.some(x=>!lanes.includes(x))||cfg.lanes.includes("REVERSE_MATCH")&&(cfg.reverseMatchApproved!==true||cfg.publicWritesEnabled!==false)||cfg.lanes.includes("NATIVE_READING")&&(cfg.nativeReadingApproved!==true||cfg.nativeReadingScheduleApproved!==true)||cfg.githubReading62&&!v6GithubReadingEnabled62(cfg)||cfg.lanes.includes("ROUTE_NATIVE_READING")&&cfg.privateRouteReadingApproved!==true||cfg.lanes.includes("READING_ENTRY")&&cfg.privateRouteReadingApproved!==true&&(cfg.nativeReadingApproved!==true||cfg.nativeReadingEntryApproved!==true)||cfg.lanes.includes("SHARED_INVENTORY")&&cfg.sharedMetadataApproved!==true||cfg.lanes.includes("SHARED_VISIBILITY")&&(cfg.sharedMetadataApproved!==true||cfg.sharedVisibilityApproved!==true)||cfg.lanes.includes("SHARED_PRESERVATION")&&(cfg.sharedMetadataApproved!==true||cfg.sharedVisibilityApproved!==true||cfg.sharedPreservationApproved!==true)||cfg.lanes.includes("SHARED_COVERAGE")&&(cfg.sharedMetadataApproved!==true||cfg.sharedVisibilityApproved!==true||cfg.sharedPreservationApproved!==true||cfg.sharedCoverageApproved!==true));
}
function createV6Runtime(env){
 const out=(status,extra={})=>({status,overall:"PARTIAL",...extra}),safe=s=>typeof s==="string"&&/^[A-Z][A-Z0-9_]{0,79}$/.test(s)?s:"REVIEW_REQUIRED";
 function tick(cfg){
  if(!v6RuntimeConfigValid67(cfg,env.writerId()))return out("RUNTIME_CONFIG_REQUIRED");
  const now=env.now(),day=env.day(now),lease=env.uuid();
  const selected=env.atomic(()=>{
   if(typeof env.current==="function"&&!env.current())return out("RUNTIME_CONFIG_CHANGED");
   let s=env.read();
   if(!s){if(cfg.initializeHealth!==true)return out("RUNTIME_HEALTH_INITIALIZATION_REQUIRED");s={schema:1,revision:cfg.revision,day,chargedMs:0,next:0,lanes:{},lease:null};}
   if(s.schema!==1||s.revision>cfg.revision||!Number.isSafeInteger(s.next)||s.next<0||!Number.isSafeInteger(s.chargedMs)||s.chargedMs<0||!s.lanes||typeof s.lanes!=="object")throw Error("V6_RUNTIME_HEALTH_INVALID");
   if(s.lease&&s.lease.until>now)return out("RUNTIME_BUSY");
   if(s.lease){const x=s.lanes[s.lease.lane]||{};s.lanes[s.lease.lane]={...x,lastStatus:"INTERRUPTED_REVIEW",lastEnd:now,failures:(x.failures||0)+1};s.lease=null;}
   if(s.day!==day){s.day=day;s.chargedMs=0;}
   // Reserve elapsed allowance even for crashes; never report this as Google quota.
   if(s.chargedMs+120000>3600000){env.write(s);return out("RUNTIME_DAILY_ALLOWANCE");}
   // Catch-up adds slots, never removes the ordinary lanes. Completion is only
   // a scheduling hint; the actual legacy lane revalidates the bound snapshot.
   const wheel=cfg.lanes.flatMap(k=>k==="LEGACY"&&cfg.catchUpLegacy===true&&s.lanes.LEGACY?.lastStatus!=="LEGACY_IMPORT_COMPLETE"||k==="MIRROR"&&cfg.catchUpMirror===true&&!["NO_DUE_WORK","NO_REVIEWED_JOBS"].includes(s.lanes.MIRROR?.lastStatus)?[k,k,k]:[k]);
   let lane=null;
   for(let n=0;n<wheel.length;n++){
    const i=(s.next+n)%wheel.length,k=wheel[i],x=s.lanes[k]||{};
    if(Math.max(x.retryAt||0,typeof env.providerWait==="function"?env.providerWait(k):0)<=now){lane=k;s.next=(i+1)%wheel.length;break;}
   }
   if(!lane){env.write(s);return out("RUNTIME_ALL_LANES_COOLDOWN");}
   s.revision=cfg.revision;s.chargedMs+=120000;s.lease={id:lease,lane,until:now+10*60*1000};
   const x=s.lanes[lane]||{};s.lanes[lane]={...x,lastStart:now,attempts:(x.attempts||0)+1};env.write(s);
   return {lane};
  });
  if(!selected.lane)return selected;
  const lane=selected.lane;let result,status,failed=false,retryAt=0;
  try{result=env.run(lane);status=safe(result&&result.status);retryAt=Number(result&&result.retryAt)||0;}
  catch(e){failed=true;status=e&&e.v5Deferred?"PROVIDER_DEFERRED":"EXECUTION_REVIEW_REQUIRED";retryAt=Number(e&&e.retryAt)||0;}
  const ended=env.now();
  return env.atomic(()=>{
   const s=env.read();if(!s||!s.lease||s.lease.id!==lease)throw Error("V6_RUNTIME_LEASE_LOST");
   const x=s.lanes[lane],review=failed||/REVIEW|REQUIRED|DEFERRED|PENDING|CHANGED|COOLDOWN|MISSING|BLOCKED|ERROR|UNCERTAIN|COLLISION|INCOMPLETE/.test(status);
   const nativeReadingProgress=["NATIVE_READING","ROUTE_NATIVE_READING"].includes(lane)?v6SafeNativeReadingProgress(result?.nativeReadingProgress):null;
   const sharedCoverageProgress=lane==="SHARED_COVERAGE"?v6SafeSharedCoverageProgress(result?.sharedCoverageProgress):null;
   const individual=(!!result?.workIndex||nativeReadingProgress?.attempted===true||sharedCoverageProgress?.attempted===true)&&!failed&&!/DEFERRED|COOLDOWN/.test(status);
   const byteBatch=lane==="BYTE_AUDIT"?v6SafeByteBatch(result?.byteBatch,safe):null;
   const workBatch=["DRIVE","MIRROR"].includes(lane)?v6SafeWorkBatch(result?.workBatch,safe):null;
   const count=review?(x.failures||0)+1:0;
   s.lanes[lane]={...x,lastEnd:ended,lastStatus:status,lastDurationMs:Math.max(0,ended-now),failures:count,retryAt:Math.max(retryAt,review&&!individual?ended+Math.min(3600000,60000*2**Math.min(count,5)):0),lastNonReview:review?x.lastNonReview||null:ended,...(lane==="INVENTORY"?{privateControlRefreshStatus:safe(result?.privateControlRefreshStatus||(/PRIVATE_ROUTE_UPDATE/.test(status)?status:"NO_PRIVATE_ROUTE_UPDATE")),inventoryBatch:v6SafeInventoryBatch64(result?.inventoryBatch)}:{}),...(lane==="LEGACY"&&result?.progress&&["next","total","imported","skipped"].every(k=>Number.isSafeInteger(result.progress[k])&&result.progress[k]>=0)?{progress:result.progress}:{}),...(["DRIVE","MIRROR"].includes(lane)&&result?.discovery?{discovery:result.discovery}:{}),...(lane==="NATIVE"&&result?.nativeProgress?{nativeProgress:{task:safe(result.nativeProgress.task),plannedItems:Number(result.nativeProgress.plannedItems)||0,historyOnly:true}}:{}),...(["NATIVE_READING","ROUTE_NATIVE_READING"].includes(lane)?{nativeReadingProgress}:{}),...(lane==="DRIVE"&&result?.binaryAudit?{binaryDiagnosticStatus:safe(result.binaryAudit.status)}:{}),...(lane==="DRIVE"&&result?.routeReading?{routeReadingProgress:v6SafeRouteReading60(result.routeReading,safe)}:{}),...(lane==="AUDIT"&&result?.progress&&["next","total"].every(k=>Number.isSafeInteger(result.progress[k])&&result.progress[k]>=0)&&result.progress.next<=result.progress.total?{auditProgress:{next:result.progress.next,total:result.progress.total,snapshotComplete:result.progress.snapshotComplete===true&&result.progress.next===result.progress.total,freshByteReadback:false}}:{}),...(["DRIVE","MIRROR"].includes(lane)?{workBatch}:{}),...(lane==="BYTE_AUDIT"?{byteBatch}:{}),...(lane==="REVERSE_MATCH"&&result&&["processed","total","exactArchiveCandidates","review"].every(k=>Number.isSafeInteger(result[k])&&result[k]>=0)&&result.processed<=result.total&&result.total<=128&&result.exactArchiveCandidates+result.review===result.processed?{reverseMatchProgress:{processed:result.processed,total:result.total,exactArchiveCandidates:result.exactArchiveCandidates,review:result.review,historyOnly:true}}:{}),...(lane==="SHARED_INVENTORY"?{sharedProgress:v6SafeSharedProgress(result?.sharedProgress)}:{}),...(lane==="SHARED_VISIBILITY"?{visibleProgress:v6SafeVisibleProgress(result?.visibleProgress)}:{}),...(lane==="SHARED_PRESERVATION"?{sharedPreservationProgress:v6SafeSharedPreservationProgress(result?.sharedPreservationProgress)}:{}),...(lane==="SHARED_COVERAGE"?{sharedCoverageProgress}:{}),...(lane==="BYTE_AUDIT"&&result?.byteAudit&&Number.isSafeInteger(result.byteAudit.sequence)&&result.byteAudit.sequence>0?{byteAudit:{sequence:result.byteAudit.sequence,kind:safe(result.byteAudit.kind),resultStatus:safe(result.byteAudit.resultStatus),freshByteReadback:result.byteAudit.freshByteReadback===true,routeComparison:result.byteAudit.routeComparison?safe(result.byteAudit.routeComparison):null,stageComparison:result.byteAudit.stageComparison?safe(result.byteAudit.stageComparison):null,mirrorComparison:result.byteAudit.mirrorComparison?safe(result.byteAudit.mirrorComparison):null,formatStatus:result.byteAudit.formatStatus?safe(result.byteAudit.formatStatus):null,nativeExportMeasured:result.byteAudit.nativeExportMeasured===true}}:{}),...(lane==="FRESH_COVERAGE"&&result?.coverage&&["next","totalBuckets","processed","total","indexSequence","latestSequence"].every(k=>Number.isSafeInteger(result.coverage[k])&&result.coverage[k]>=0)&&result.coverage.next<=result.coverage.totalBuckets&&result.coverage.processed<=result.coverage.total?{freshCoverage:{next:result.coverage.next,totalBuckets:result.coverage.totalBuckets,processed:result.coverage.processed,total:result.coverage.total,indexSequence:result.coverage.indexSequence,latestSequence:result.coverage.latestSequence,snapshotComplete:result.coverage.complete===true&&result.coverage.next===result.coverage.totalBuckets&&result.coverage.processed===result.coverage.total,indexAdvanced:result.coverage.indexAdvanced===true,freshReadbackNow:false}}:{}),...(["BYTE_AUDIT","FRESH_COVERAGE"].includes(lane)&&typeof result?.catalogStatus==="string"?{catalogStatus:safe(result.catalogStatus)}:{}),...(["BYTE_AUDIT","FRESH_COVERAGE"].includes(lane)&&result?.deltaMetrics?{deltaMetrics:v6SafeDeltaMetrics(result.deltaMetrics,safe)}:{})};
   // On a completed invocation replace reservation with measured elapsed time
   // plus conservative overhead. Interrupted runs retain their full reserve.
   const elapsed=Math.max(0,ended-now),charged=Math.max(10000,elapsed+5000);
   if(s.day===day)s.chargedMs=Math.max(0,s.chargedMs-120000)+charged;
   s.lease=null;env.write(s);
   return out(status,{lane,health:s.lanes[lane],chargedMs:s.chargedMs,allowanceMs:3600000});
  });
 }
 return {tick};
}

function novelV6FixedControl_(name,budget,held){
 const props=PropertiesService.getScriptProperties(),w=v6EffectivePrivateControl(props,name,ScriptApp.getScriptId()),b=w.binding;
 if(!b||b.writerId!==ScriptApp.getScriptId()||!held()||b.bytes>1024*1024)return null;
 const digest=bytes=>Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,bytes).map(x=>((x+256)%256).toString(16).padStart(2,"0")).join("");
 const io={held,writerId:()=>ScriptApp.getScriptId(),meta:k=>v6CheckPrivateControlFolder(w,novelV5Call_("drive",()=>Drive.Files.get(k,{fields:"id,name,mimeType,parents,version,size,sha256Checksum,ownedByMe,shared,trashed,driveId",supportsAllDrives:true}))),ownerOnly:k=>{const p=novelV5Call_("drive",()=>Drive.Permissions.list(k,{fields:"nextPageToken,permissions(type,role)",supportsAllDrives:true}));return !p.nextPageToken&&p.permissions?.length===1&&p.permissions[0].type==="user"&&p.permissions[0].role==="owner";},read:k=>{const x=novelV5Call_("blob",()=>DriveApp.getFileById(k).getBlob()),bytes=x.getBytes();return {text:x.getDataAsString("UTF-8"),bytes:bytes.length,digest:digest(bytes)};},digestText:s=>digest(Utilities.newBlob(s,"application/json").getBytes())};
 let cache=v6ControlCaches64.get(budget);if(!cache){cache=new Map();v6ControlCaches64.set(budget,cache);}
 const r=v6FixedControlCachedRead64(io,b,cache);
 if(!w.current()||!held())throw Error("V6_RUNTIME_CONTROL_CHANGED");
 return {...JSON.parse(r.text),digest:r.digest};
}

function novelV6RuntimeTick(){
 const props=PropertiesService.getScriptProperties(),raw=props.getProperty("NOVEL_V6_RUNTIME_CONFIG"),cfg=JSON.parse(raw||"null");
 const atomic=fn=>{const l=LockService.getScriptLock();if(!l.tryLock(5000))throw Error("V6_RUNTIME_BUSY");try{return fn();}finally{l.releaseLock();}};
 if(props.getProperty(V6_PRIVATE_CONTROL_PENDING)&&!props.getProperty(V6_PRIVATE_CONTROL_ACTIVE))return {status:"PRIVATE_CONTROL_INSTALL_PENDING",overall:"PARTIAL"};
 const healthKey="NOVEL_V6_RUNTIME_HEALTH",setup=JSON.parse(props.getProperty("NOVEL_V6_BOOTSTRAP_PROGRESS")||"null");
 if(setup&&(setup.schema!==1||setup.next!==8))return {status:"BOOTSTRAP_REVIEW_REQUIRED",overall:"PARTIAL"};
 const nativeSetup=JSON.parse(props.getProperty("NOVEL_V6_NATIVE_SETUP_PROGRESS")||"null");
 if(nativeSetup&&(nativeSetup.schema!==1||nativeSetup.next!==4))return {status:"NATIVE_SETUP_REQUIRED",overall:"PARTIAL"};
 if(!v6ReadingSetupReady(cfg,JSON.parse(props.getProperty("NOVEL_RULE_INVENTORY_CONFIG")||"null"),JSON.parse(props.getProperty("NOVEL_V6_READING_SETUP_PROGRESS")||"null")))return {status:"READING_SETUP_REQUIRED",overall:"PARTIAL"};
 const shared=v6SharedBudget64(props);
 const env={now:()=>Date.now(),day:t=>Utilities.formatDate(new Date(t),"Asia/Taipei","yyyy-MM-dd"),uuid:()=>Utilities.getUuid(),writerId:()=>ScriptApp.getScriptId(),atomic,providerWait:k=>v6RuntimeProviderWait64(shared,k,cfg),current:()=>props.getProperty("NOVEL_V6_RUNTIME_CONFIG")===raw,read:()=>JSON.parse(props.getProperty(healthKey)||"null"),write:s=>{const v=JSON.stringify(s);props.setProperty(healthKey,v);if(props.getProperty(healthKey)!==v)throw Error("V6_RUNTIME_HEALTH_READBACK");},run:lane=>{
  if(props.getProperty("NOVEL_V6_RUNTIME_CONFIG")!==raw)throw Error("V6_RUNTIME_CONFIG_CHANGED");
  const key="NOVEL_V6_RUNTIME_RETRY_"+lane,budget=NovelV5Budget.create(()=>Date.now(),()=>props.getProperty(key),t=>props.setProperty(key,String(t)),["BYTE_AUDIT","FRESH_COVERAGE"].includes(lane)?{ms:75000,fetch:220,drive:300,blob:180}:lane==="AUDIT"?{ms:75000,fetch:20,drive:240,blob:160}:["NATIVE_READING","ROUTE_NATIVE_READING","READING_ENTRY","GITHUB_READING"].includes(lane)?{ms:75000,fetch:260,drive:190,blob:100}:lane==="SHARED_COVERAGE"?{ms:75000,fetch:180,drive:300,blob:180}:{ms:75000,fetch:180,drive:150,blob:80},shared);
  if(novelV5ActiveBudget_)throw Error("V6_RUNTIME_NESTED_BUDGET");
  novelV5ActiveBudget_=budget;
  try{return novelV6RunLane_(cfg,lane,budget,atomic);}finally{novelV5ActiveBudget_=null;}
 }};
 return createV6Runtime(env).tick(cfg);
}

function novelV6RuntimeHealth(){
 const p=PropertiesService.getScriptProperties(),s=JSON.parse(p.getProperty("NOVEL_V6_RUNTIME_HEALTH")||"null"),c=JSON.parse(p.getProperty("NOVEL_V6_RUNTIME_CONFIG")||"null");
 if(!c||c.writerId!==ScriptApp.getScriptId())return {status:"RUNTIME_CONFIG_REQUIRED",overall:"PARTIAL"};
 return {status:s?"HEALTH_OBSERVED":"HEALTH_NOT_INITIALIZED",overall:"PARTIAL",health:s,enabled:c.enabled===true,matchingTriggers:ScriptApp.getProjectTriggers().filter(t=>t.getHandlerFunction()==="novelV6RuntimeTick").length,coverage:c.sharedMetadataApproved===true&&c.sharedVisibilityApproved===true&&c.lanes?.includes("SHARED_VISIBILITY")?"REVIEWED_SCOPES_AND_OPTIONAL_VISIBLE_METADATA_ONLY":c.sharedMetadataApproved===true&&c.lanes?.includes("SHARED_INVENTORY")?"REVIEWED_SCOPES_USER_AND_OPTIONAL_SHARED_METADATA_ONLY":"REVIEWED_SCOPES_AND_USER_INVENTORY_ONLY"};
}

/* Shared validation for first scheduling and explicit private resume.
 * Neither grants publication nor touches any other Apps Script project. */
function v6RuntimeSchedulePrerequisites66(c,writer,setup,nativeSetup,readingInv,readingProgress){
 if(!v6RuntimeConfigValid67(c,writer)||c.scheduleApproved!==true||![5,10,15,30].includes(c.intervalMinutes))throw Error("V6_SCHEDULE_EXPLICIT_APPROVAL_REQUIRED");
 if(setup&&(setup.schema!==1||setup.next!==8))throw Error("V6_BOOTSTRAP_INCOMPLETE");
 if(nativeSetup&&(nativeSetup.schema!==1||nativeSetup.next!==4)||c.lanes?.includes("NATIVE")&&!nativeSetup)throw Error("V6_NATIVE_SETUP_INCOMPLETE");
 if(!v6ReadingSetupReady(c,readingInv,readingProgress))throw Error("V6_READING_SETUP_INCOMPLETE");
 if(c.lanes?.includes("NATIVE_READING")&&(!v6NativeReadingScheduleEnabled(c,readingInv)||!c.bindings?.reading||!readingProgress))throw Error("V6_NATIVE_READING_SCHEDULE_APPROVAL_REQUIRED");
 if(c.lanes?.includes("ROUTE_NATIVE_READING")&&(c.privateRouteReadingApproved!==true||!c.bindings?.reading||!readingProgress||!nativeSetup))throw Error("V6_ROUTE_NATIVE_READING_SETUP_REQUIRED");
 if(c.lanes?.includes("READING_ENTRY")&&(!v6ReadingEntryEnabled(c,readingInv)||!c.bindings?.reading||!readingProgress))throw Error("V6_READING_ENTRY_SCHEDULE_APPROVAL_REQUIRED");
 if(c.lanes?.includes("SHARED_COVERAGE")&&!v6SharedCoverageScheduleApproved(c,readingInv))throw Error("V6_SHARED_COVERAGE_SCHEDULE_APPROVAL_REQUIRED");
 return true;
}
function v6RuntimeClockTriggers66(){
 return ScriptApp.getProjectTriggers().map(t=>({handler:t.getHandlerFunction(),id:t.getUniqueId(),clock:t.getEventType()===ScriptApp.EventType.CLOCK&&t.getTriggerSource()===ScriptApp.TriggerSource.CLOCK}));
}
function v6ClockRoster66(t){
 return Array.isArray(t)&&t.length<=1&&t.every(x=>x?.handler==="novelV6RuntimeTick"&&x.clock===true&&typeof x.id==="string"&&x.id.length>0);
}
function v6InstallScheduleClock66(env,c){
 const out=(status,present=false)=>({status,overall:"PARTIAL",schedulePresent:present});
 if(!env.current())return out("SCHEDULE_CONFIG_CHANGED");
 let t=env.triggers();if(!v6ClockRoster66(t))return out("SCHEDULE_TRIGGER_REVIEW");
 if(t.length===1)return env.current()?out("SCHEDULE_ALREADY_PRESENT",true):out("SCHEDULE_CONFIG_CHANGED");
 let lost=false;
 if(!env.current())return out("SCHEDULE_CONFIG_CHANGED");
 try{env.create(c.intervalMinutes);}catch(e){lost=true;}
 t=env.triggers();
 if(!env.current())return out("SCHEDULE_CONFIG_CHANGED");
 if(!v6ClockRoster66(t))return out("SCHEDULE_TRIGGER_REVIEW");
 return t.length===1?out(lost?"SCHEDULE_RECOVERED":"SCHEDULE_CREATED",true):out("SCHEDULE_CREATE_UNCERTAIN");
}
function novelV6RuntimeInstallSchedule(){
 const p=PropertiesService.getScriptProperties(),keys=["NOVEL_V6_RUNTIME_CONFIG","NOVEL_V6_BOOTSTRAP_PROGRESS","NOVEL_V6_NATIVE_SETUP_PROGRESS","NOVEL_RULE_INVENTORY_CONFIG","NOVEL_V6_READING_SETUP_PROGRESS"],raw=keys.map(k=>p.getProperty(k)),v=raw.map(x=>JSON.parse(x||"null")),c=v[0];
 v6RuntimeSchedulePrerequisites66(c,ScriptApp.getScriptId(),...v.slice(1));
 const l=LockService.getScriptLock();if(!l.tryLock(5000))throw Error("V6_RUNTIME_BUSY");
 try{
  if(!keys.every((k,i)=>p.getProperty(k)===raw[i]))throw Error("V6_SCHEDULE_CONFIG_CHANGED");
  if(p.getProperty(V6_PRIVATE_CONTROL_PENDING)&&!p.getProperty(V6_PRIVATE_CONTROL_ACTIVE))throw Error("V6_CONTROL_PENDING_REVIEW");
  const current=()=>keys.every((k,i)=>p.getProperty(k)===raw[i])&&(!p.getProperty(V6_PRIVATE_CONTROL_PENDING)||!!p.getProperty(V6_PRIVATE_CONTROL_ACTIVE));
  return v6InstallScheduleClock66({current,triggers:v6RuntimeClockTriggers66,create:n=>ScriptApp.newTrigger("novelV6RuntimeTick").timeBased().everyMinutes(n).create()},c);
 }finally{l.releaseLock();}
}

function testV6Runtime(make){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)};
 function fixture(){const f={now:1000,s:null,ran:[],calls:0};const cfg={enabled:true,isolated:true,writerId:"writer",revision:1,initializeHealth:true,lanes:["INVENTORY","DRIVE","GITHUB_READING"]},env={writerId:()=>"writer",now:()=>f.now,day:t=>String(Math.floor(t/86400000)),uuid:()=>String(++f.calls),atomic:fn=>fn(),read:()=>f.s,write:s=>{f.s=JSON.parse(JSON.stringify(s));},run:k=>{f.ran.push(k);return {status:"STEP_OK"}}};f.cfg=cfg;f.env=env;f.tick=()=>make(env).tick(cfg);return f;}
 let f=fixture();ok("round robin executes all enabled lanes",f.tick().lane==="INVENTORY"&&f.tick().lane==="DRIVE"&&f.tick().lane==="GITHUB_READING");
 f=fixture();f.env.run=k=>{if(k==="INVENTORY")throw Error("secret data");return {status:"STEP_OK"}};ok("failure isolated and no private exception text",f.tick().status==="EXECUTION_REVIEW_REQUIRED"&&f.tick().lane==="DRIVE"&&!JSON.stringify(f.s).includes("secret data"));
 f=fixture();f.tick();f.s.lease={id:"previous",lane:"DRIVE",until:2000};ok("active lease prevents overlap",f.tick().status==="RUNTIME_BUSY");f.now=3000;ok("expired lease records interruption",f.tick().lane==="DRIVE"&&f.s.lanes.DRIVE.attempts===1);
 f=fixture();f.tick();f.s.chargedMs=3600000;ok("daily allowance blocks new work",f.tick().status==="RUNTIME_DAILY_ALLOWANCE");f.now=86400001;ok("day rollover resumes",f.tick().lane==="DRIVE");
 f=fixture();f.cfg.initializeHealth=false;ok("missing health requires explicit init",f.tick().status==="RUNTIME_HEALTH_INITIALIZATION_REQUIRED");
 f=fixture();f.cfg.bootstrapApproved=true;ok("bootstrap configuration cannot activate ordinary runtime",f.tick().status==="RUNTIME_CONFIG_REQUIRED"&&f.ran.length===0);
 f=fixture();f.cfg.readingSetupApproved=true;ok("reading setup configuration cannot activate ordinary runtime",f.tick().status==="RUNTIME_CONFIG_REQUIRED"&&f.ran.length===0);
 f=fixture();f.cfg.nativeSetupApproved=true;ok("native setup config cannot activate ordinary runtime",f.tick().status==="RUNTIME_CONFIG_REQUIRED"&&!f.ran.length);
 const base={enabled:true,isolated:true,writerId:"writer",revision:1,scheduleApproved:true,intervalMinutes:5,lanes:["INVENTORY"]};
 const allowed=c=>v6RuntimeConfigValid67(c,"writer"),schedule=c=>{try{return v6RuntimeSchedulePrerequisites66(c,"writer",null,null,null,null)===true}catch(e){return false}};
 ok("same config accepted for tick and scheduling",allowed(base)&&schedule(base));
 for(const patch of [{lanes:[]},{lanes:["INVENTORY","INVENTORY"]},{lanes:["UNKNOWN"]},{lanes:["REVERSE_MATCH"],reverseMatchApproved:true,publicWritesEnabled:true},{lanes:["NATIVE_READING"]},{lanes:["ROUTE_NATIVE_READING"]},{lanes:["READING_ENTRY"]},{lanes:["SHARED_INVENTORY"]},{lanes:["SHARED_VISIBILITY"],sharedMetadataApproved:true},{lanes:["SHARED_PRESERVATION"],sharedMetadataApproved:true,sharedVisibilityApproved:true},{lanes:["SHARED_COVERAGE"],sharedMetadataApproved:true,sharedVisibilityApproved:true,sharedPreservationApproved:true},{nativeSetupApproved:true},{writerId:"foreign"}]){
  const c={...base,...patch};ok("schedule and tick reject same invalid lane or setup "+JSON.stringify(patch),!allowed(c)&&!schedule(c));
 }
 const safe=x=>x;for(const status of ["READING_CONFLICT_ROUTE_REVIEW","READING_STAGE_IDENTITY_REVIEW"]){const r=v6SafeRouteReading60({attempted:false,bytesVerified:false,status},safe);ok("health retains no-write reading hold "+status,r?.status===status&&r.attempted===0&&r.bytesVerified===0&&!r.renderVerified);}
 ok("health rejects arbitrary unattempted reading status",v6SafeRouteReading60({attempted:false,bytesVerified:false,status:"UNKNOWN"},safe)===null);
 f=fixture();f.env.run=()=>{f.now+=2000;return {status:"STEP_OK"}};ok("successful execution settles reserve conservatively",f.tick().chargedMs===10000);
 f=fixture();f.cfg.lanes=["INVENTORY","LEGACY","DRIVE","MIRROR","GITHUB_READING"];f.cfg.catchUpLegacy=true;for(let i=0;i<7;i++)f.tick();ok("catch-up grants extra legacy slots without starving other lanes",f.ran.join(",")==="INVENTORY,LEGACY,LEGACY,LEGACY,DRIVE,MIRROR,GITHUB_READING");
 f=fixture();f.cfg.lanes=["LEGACY","DRIVE"];f.cfg.catchUpLegacy=true;f.env.run=k=>({status:k==="LEGACY"?"LEGACY_IMPORT_COMPLETE":"STEP_OK",progress:{next:10,total:10,imported:9,skipped:1}});f.tick();ok("completed import records progress and ordinary wheel resumes",f.s.lanes.LEGACY.progress.next===10&&f.tick().lane==="DRIVE");
 f=fixture();f.cfg.lanes=["DRIVE"];f.env.run=()=>({status:"SOURCE_REVIEW_REQUIRED",workIndex:{status:"REVIEW"}});f.tick();ok("individual review does not cool whole indexed lane",f.tick().lane==="DRIVE");
 f=fixture();f.cfg.lanes=["DRIVE"];f.env.run=()=>({status:"PROVIDER_DEFERRED",retryAt:4000,workIndex:{status:"REVIEW"}});f.tick();ok("provider cooldown remains lane-wide",f.tick().status==="RUNTIME_ALL_LANES_COOLDOWN");
 f=fixture();f.cfg.lanes=["NATIVE"];f.env.run=()=>({status:"EVIDENCE_VERIFIED",nativeProgress:{task:"IMAGE",plannedItems:5,historyOnly:true}});let n=f.tick();ok("native lane independent with bounded health metrics",n.lane==="NATIVE"&&n.health.nativeProgress.plannedItems===5);
 f=fixture();f.cfg.lanes=["NATIVE_READING"];ok("native reading lane requires explicit runtime approval",f.tick().status==="RUNTIME_CONFIG_REQUIRED"&&f.ran.length===0);
 f.cfg.nativeReadingApproved=true;ok("native reading schedule is separate from private edition approval",f.tick().status==="RUNTIME_CONFIG_REQUIRED");
 f.cfg.nativeReadingScheduleApproved=true;f.cfg.lanes=["NATIVE_READING","INVENTORY"];f.env.run=k=>k==="NATIVE_READING"?{status:"READING_EDITION_BYTES_VERIFIED",nativeReadingProgress:{attempted:true,bytesVerified:true,sourceId:"secret",currentSourceVerified:true}}:{status:"STEP_OK"};
 const nr=f.tick();ok("scheduled native reading redacted and historical only",nr.lane==="NATIVE_READING"&&nr.health.nativeReadingProgress.bytesVerified===true&&nr.health.nativeReadingProgress.currentSourceVerified===false&&!JSON.stringify(f.s).includes("secret"));
 ok("reading does not starve inventory",f.tick().lane==="INVENTORY"&&f.tick().lane==="NATIVE_READING");
 f=fixture();Object.assign(f.cfg,{lanes:["NATIVE_READING"],nativeReadingApproved:true,nativeReadingScheduleApproved:true});f.env.run=()=>({status:"NATIVE_READING_JOB_REVIEW",nativeReadingProgress:{attempted:true,bytesVerified:false}});f.tick();ok("individual reading failure does not block next reviewed source",f.tick().lane==="NATIVE_READING");
 f=fixture();Object.assign(f.cfg,{lanes:["NATIVE_READING"],nativeReadingApproved:true,nativeReadingScheduleApproved:true});f.env.run=()=>({status:"PROVIDER_DEFERRED",retryAt:4000,nativeReadingProgress:{attempted:true,bytesVerified:false}});f.tick();ok("native reading provider deferral remains lane-wide",f.tick().status==="RUNTIME_ALL_LANES_COOLDOWN");
 ok("invalid reading progress cannot assert byte verification",v6SafeNativeReadingProgress({attempted:false,bytesVerified:true})===null);
 {
 f=fixture();f.cfg.lanes=["SHARED_COVERAGE"];ok("coverage requires separate runtime approval",f.tick().status==="RUNTIME_CONFIG_REQUIRED");
 Object.assign(f.cfg,{sharedMetadataApproved:true,sharedVisibilityApproved:true,sharedPreservationApproved:true,sharedCoverageApproved:true,lanes:["SHARED_COVERAGE","INVENTORY"]});
 const coverage={attempted:true,processed:2,total:4,verified:1,unresolved:0,passRecorded:false,snapshotAdvanced:true,currentSourceVerified:true,sourceId:"secret",attachmentsVerified:true};
 f.env.run=()=>({status:"SHARED_COVERAGE_PAGE_RECORDED",sharedCoverageProgress:coverage});const cv=f.tick();ok("coverage health records only bounded historical counters",cv.lane==="SHARED_COVERAGE"&&cv.health.sharedCoverageProgress.verified===1&&cv.health.sharedCoverageProgress.snapshotAdvanced&&!cv.health.sharedCoverageProgress.currentSourceVerified&&!cv.health.sharedCoverageProgress.attachmentsVerified&&!JSON.stringify(f.s).includes("secret"));
 ok("coverage yields to ordinary inventory",f.tick().lane==="INVENTORY");
 f=fixture();Object.assign(f.cfg,{lanes:["SHARED_COVERAGE"],sharedMetadataApproved:true,sharedVisibilityApproved:true,sharedPreservationApproved:true,sharedCoverageApproved:true});f.env.run=()=>({status:"SHARED_COVERAGE_JOB_REVIEW",sharedCoverageProgress:{...coverage,processed:0,total:null,verified:0}});f.tick();ok("individual coverage review does not starve next bundle",f.tick().lane==="SHARED_COVERAGE");
 f.env.run=()=>({status:"PROVIDER_DEFERRED",retryAt:5000});f.tick();ok("coverage deferral cooldown remains lane-wide",f.tick().status==="RUNTIME_ALL_LANES_COOLDOWN");
 ok("coverage health refuses impossible counts",v6SafeSharedCoverageProgress({...coverage,verified:3})===null&&v6SafeSharedCoverageProgress({...coverage,passRecorded:true})===null&&v6SafeSharedCoverageProgress({...coverage,total:null})===null);
 }
 f=fixture();f.cfg.lanes=["DRIVE"];f.env.run=()=>({status:"PRIVATE_VERIFIED_PLACEMENT_PENDING",binaryAudit:{status:"OFFICE_PACKAGE_REVIEW"}});ok("binary diagnostic is separate from transfer result",f.tick().health.binaryDiagnosticStatus==="OFFICE_PACKAGE_REVIEW");
 f=fixture();f.cfg.lanes=["AUDIT"];f.env.run=()=>({status:"AUDIT_SNAPSHOT_RECORDED",progress:{next:10,total:10,snapshotComplete:true,privatePath:"secret"}});const a=f.tick();ok("audit health tracks snapshot coverage only, no private rows",a.lane==="AUDIT"&&a.health.auditProgress.snapshotComplete===true&&a.health.auditProgress.freshByteReadback===false&&!JSON.stringify(f.s).includes("secret"));
 f=fixture();f.cfg.lanes=["BYTE_AUDIT"];f.env.run=()=>({status:"BYTE_AUDIT_RECORDED",byteAudit:{sequence:1,kind:"ROUTE",resultStatus:"ROUTE_BYTES_DIFFER",freshByteReadback:true,routeComparison:"ROUTE_BYTES_DIFFER",sourceId:"secret",formatStatus:"NATIVE_TEXT_EXACT",nativeExportMeasured:true}});const q=f.tick();ok("fresh byte diagnostic health independent and redacted",q.lane==="BYTE_AUDIT"&&q.health.byteAudit.routeComparison==="ROUTE_BYTES_DIFFER"&&q.health.byteAudit.formatStatus==="NATIVE_TEXT_EXACT"&&q.health.byteAudit.nativeExportMeasured&&!JSON.stringify(f.s).includes("secret"));
 f=fixture();f.cfg.lanes=["BYTE_AUDIT","INVENTORY"];f.env.run=k=>k==="BYTE_AUDIT"?{status:"BYTE_AUDIT_BATCH_DEFERRED",retryAt:9000,byteBatch:{limit:4,candidates:10,attempted:3,committed:2,measured:1,reviewed:1,firstSequence:10,lastSequence:11,stop:"BUDGET_OR_PROVIDER",secret:"private"},byteAudit:{sequence:11,kind:"ROUTE",resultStatus:"BYTE_AUDIT_READ_REVIEW",freshByteReadback:false}}:{status:"STEP_OK"};
 let batch=f.tick();ok("partial byte batch preserves committed count and provider cooldown with redacted health",batch.health.byteBatch.committed===2&&batch.health.byteBatch.reviewed===1&&batch.health.byteAudit.sequence===11&&batch.health.retryAt>=9000&&!JSON.stringify(f.s).includes("private"));
 ok("batch yields to next ordinary lane",f.tick().lane==="INVENTORY");
 f.now=1000000;f.env.run=()=>({status:"STEP_OK",byteBatch:{limit:4,candidates:1,attempted:9,committed:9,measured:9,reviewed:0,firstSequence:1,lastSequence:9,stop:"BATCH_LIMIT"}});batch=f.tick();ok("invalid batch counts not retained as health",batch.lane==="BYTE_AUDIT"&&batch.health.byteBatch===null);
 f=fixture();f.cfg.lanes=["DRIVE","INVENTORY"];f.env.run=k=>k==="DRIVE"?{status:"WORK_BATCH_DEFERRED",retryAt:9000,workBatch:{limit:4,attempted:3,settled:2,verified:1,lastStatus:"PRIVATE_VERIFIED_PLACEMENT_PENDING",stop:"BUDGET_OR_PROVIDER",secret:"private"}}:{status:"STEP_OK"};
 let work=f.tick();ok("write batch health preserves settled counts and redacts identities",work.health.workBatch.settled===2&&work.health.workBatch.verified===1&&work.health.retryAt>=9000&&!JSON.stringify(f.s).includes("private"));
 ok("write batch yields to inventory lane",f.tick().lane==="INVENTORY");
 f.now=1000000;f.env.run=()=>({status:"STEP_OK",workBatch:{limit:4,attempted:1,settled:2,verified:2,lastStatus:"BAD",stop:"BATCH_LIMIT"}});work=f.tick();ok("invalid batch counts rejected in runtime health",work.lane==="DRIVE"&&work.health.workBatch===null);
 f=fixture();f.cfg.lanes=["BYTE_AUDIT","FRESH_COVERAGE","INVENTORY"];f.env.run=k=>k==="FRESH_COVERAGE"?{status:"FRESH_COVERAGE_PAGE_RECORDED",coverage:{next:8,totalBuckets:256,processed:3,total:20,indexSequence:5,latestSequence:7,complete:false,indexAdvanced:true,privatePath:"secret"},catalogStatus:"HIT",deltaMetrics:{routeComputed:1,routeReused:999,shardReused:999,candidateReused:999,candidateOmittedBuckets:1,candidateOmittedRows:4,changedBuckets:1,affectedIds:1,reportRows:2,metadataRows:1002,reportMode:"BYTE_CANDIDATE_ONLY",shardStatus:"DELTA",gitStatus:"ROOT_REUSED",privatePath:"secret"}}:{status:"STEP_OK"};f.tick();const cv=f.tick();ok("fresh coverage has independent fair slot and redacted historical progress",cv.lane==="FRESH_COVERAGE"&&cv.health.freshCoverage.processed===3&&cv.health.freshCoverage.indexAdvanced===true&&cv.health.catalogStatus==="HIT"&&cv.health.deltaMetrics.routeReused===999&&cv.health.deltaMetrics.candidateReused===999&&cv.health.deltaMetrics.candidateOmittedBuckets===1&&cv.health.deltaMetrics.candidateOmittedRows===4&&cv.health.deltaMetrics.changedBuckets===1&&cv.health.deltaMetrics.reportRows===2&&cv.health.deltaMetrics.metadataRows===1002&&cv.health.deltaMetrics.reportMode==="BYTE_CANDIDATE_ONLY"&&cv.health.deltaMetrics.shardStatus==="DELTA"&&cv.health.deltaMetrics.gitStatus==="ROOT_REUSED"&&!cv.health.freshCoverage.freshReadbackNow&&!JSON.stringify(f.s).includes("secret")&&f.tick().lane==="INVENTORY");
 return out;
}

function v6WorkBatchLimit(cfg,lane){
 if(!["DRIVE","MIRROR"].includes(lane))return 1;
 const value=cfg[lane==="DRIVE"?"driveBatchSize":"mirrorBatchSize"],n=value===undefined?1:value;
 if(!Number.isSafeInteger(n)||n<1||n>4||n>1&&cfg.workIndexEnabled!==true)throw Error("V6_WORK_BATCH_CONFIG");
 // Never carry a public placement grant into a multi-work invocation.
 return lane==="DRIVE"&&cfg.publicWritesEnabled===true?1:n;
}
function v6WorkBatchVerified(lane,r){
 if(lane==="DRIVE")return ["PRIVATE_VERIFIED_PLACEMENT_PENDING","UNCLASSIFIED_PRIVATE_PRESERVED"].includes(r.status)&&r.stage?.status==="PRIVATE_VERIFIED"&&r.stage.currentSourceVerified===true&&["PRIVATE_STAGE_ONLY","PRIVATE_UNCLASSIFIED_ONLY"].includes(r.stage.authority)&&!r.auditProof&&!r.placement;
 return r.status==="REPRESENTATION_AT_ROUTE"&&r.auditProof?.readbackVerified===true&&r.auditProof.representation==="DIRECT"&&r.placement?.receipt?.destinationReadbackVerified===true&&r.placement.receipt.destinationLocationVerified===true;
}
/* No batch write transaction: each existing worker owns its own intent,
 * reservation, live authority checks, and queue completion. */
function v6RunWorkBatch(lane,limit,env){
 if(!["DRIVE","MIRROR"].includes(lane)||!Number.isSafeInteger(limit)||limit<2||limit>4||["step","reserve","current"].some(k=>typeof env[k]!=="function"))throw Error("V6_WORK_BATCH_INPUT");
 const seen=new Set();let attempted=0,settled=0,verified=0,readingAttempted=0,readingVerified=0,last=null,lastStatus=null,picked=null;
 const context={...env.context,seen,selected:key=>{if(picked!==null||typeof key!=="string"||!/^[a-f0-9]{64}$/.test(key)||seen.has(key))throw Error("V6_WORK_BATCH_DUPLICATE");picked=key;seen.add(key);attempted++;}};
 const summary=(status,stop,retryAt=0,individual=false)=>({status,overall:"PARTIAL",...(last?.discovery?{discovery:last.discovery}:{}),...(individual&&last?.workIndex?{workIndex:last.workIndex}:{}),...(retryAt>0?{retryAt}:{}),workBatch:{limit,attempted,settled,verified,lastStatus,stop},...(readingAttempted?{routeReading:{attempted:readingAttempted,bytesVerified:readingVerified,renderVerified:false}}:{})});
 while(attempted<limit){
  picked=null;
  try{
   if(env.current()!==true)return summary("WORK_BATCH_INPUT_CHANGED","INPUT_CHANGED");
   env.reserve();
   const result=env.step(context);if(!result||typeof result.status!=="string")throw Error("V6_WORK_BATCH_RESULT");
   lastStatus=result.status;last=result;if(result.routeReading?.attempted===true){readingAttempted++;if(result.routeReading.bytesVerified===true)readingVerified++;}
   if(picked!==null&&result.workIndex&&["LAST_VERIFIED","EXPLICIT_RECHECK","REVIEW"].includes(result.workIndex.status)){
    settled++;
    if(v6WorkBatchVerified(lane,result))verified++;
    if(Number(result.retryAt)>0||/DEFERRED|COOLDOWN/.test(result.binaryAudit?.status||""))return summary("WORK_BATCH_DEFERRED","BUDGET_OR_PROVIDER",Number(result.retryAt)||0);
    if(!v6WorkBatchVerified(lane,result))return summary(result.status,"WORK_REVIEW",0,true);
    continue;
   }
   if(picked!==null)return summary("WORK_BATCH_INPUT_CHANGED","UNSETTLED_ATTEMPT");
   if(result.status==="WORK_INDEX_REFRESHED")return summary(result.status,"INDEX_REFRESHED");
   if(["NO_DUE_WORK","NO_REVIEWED_JOBS"].includes(result.status))return summary(settled?"WORK_BATCH_RECORDED":result.status,"NO_DUE_WORK");
   return summary(result.status,"INPUT_CHANGED");
  }catch(e){
   if(e?.v5Deferred)return summary("WORK_BATCH_DEFERRED","BUDGET_OR_PROVIDER",Number(e.retryAt)||0);
   if(e?.v6WorkBatchChanged===true)return summary("WORK_BATCH_INPUT_CHANGED","INPUT_CHANGED");
   return summary("WORK_BATCH_REVIEW_REQUIRED","EXECUTION_REVIEW");
  }
 }
 return summary("WORK_BATCH_RECORDED","BATCH_LIMIT",0,true);
}
function novelV6RunLane_(cfg,lane,budget,atomic){
 const limit=v6WorkBatchLimit(cfg,lane),p=PropertiesService.getScriptProperties(),legacy=lane==="MIRROR"?JSON.parse(p.getProperty("NOVEL_V6_LEGACY_INDEX_BINDING")||"null"):null,capacity=legacy?.mode==="FRESH_MIRROR_REBUILD"?novelV6ReviewedMirrorPreflight_(p):null;
 if(capacity&&capacity.status!=="CAPACITY_BASELINE_SUFFICIENT")return {status:capacity.status,overall:"PARTIAL",activated:false};
 if(["DRIVE","NATIVE","ROUTE_NATIVE_READING","READING_ENTRY"].includes(lane)&&cfg.privatePreservationMarginBytes!==undefined){const c=novelV6ReviewedMirrorPreflight_(p);if(c.status!=="CAPACITY_BASELINE_SUFFICIENT")return {status:c.status,overall:"PARTIAL",activated:false};}
 if(limit===1)return novelV6RunLaneOnce_(cfg,lane,budget,atomic,null,capacity);
 const props=PropertiesService.getScriptProperties(),same=(a,b)=>NovelV5Store.canonical(a)===NovelV5Store.canonical(b);
 const keys=["NOVEL_V6_RUNTIME_CONFIG","NOVEL_RULE_INVENTORY_CONFIG","NOVEL_V6_RUNTIME_JOBS_BINDING","NOVEL_V6_ROUTE_TABLE_BINDING","NOVEL_V6_SCOPE_POLICY_BINDING","NOVEL_V6_LEGACY_INDEX_BINDING",V6_PRIVATE_CONTROL_ACTIVE];
 const pinned=keys.map(k=>props.getProperty(k)),current=()=>same(JSON.parse(pinned[0]||"null"),cfg)&&keys.every((k,i)=>props.getProperty(k)===pinned[i]);
 let tablePin=null,gitPin=null;
 const pin=(value,old,valid,set)=>{if(!valid(value)||old!==null&&value!==old){const e=Error("V6_WORK_BATCH_INPUT_CHANGED");e.v6WorkBatchChanged=true;throw e;}set(value);return value;};
 const context={current,table:d=>pin(d,tablePin,x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),x=>tablePin=x),head:h=>pin(h,gitPin,x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x),x=>gitPin=x)};
 return v6RunWorkBatch(lane,limit,{context,current,reserve:()=>budget.reserve({fetch:12,drive:10,blob:6},8000),step:c=>novelV6RunLaneOnce_(cfg,lane,budget,atomic,c,capacity)});
}

/* A private reading profile comes only from an already routed and verified
 * RAW text stage. Native Docs remain on the structured-evidence path. No
 * title-based semantic guessing, public authorization, or Canon selection. */
function v6PrivateRouteReadingProfile60(cfg,job,stage,grant,routes){
 const route=grant?.route;
 if(cfg?.privateRouteReadingApproved!==true||cfg.isolated!==true||!job||job.privateApproved!==true||job.privateOnly===true||typeof job.autoRouteKey!=="string"||!stage||stage.status!=="PRIVATE_VERIFIED"||stage.currentSourceVerified!==true||stage.authority!=="PRIVATE_STAGE_ONLY"||stage.representation!=="RAW"||job.representation!=="RAW"||!["text/plain","text/markdown","application/json"].includes(stage.mime)||job.sourceId!==stage.sourceId||job.sourceVersion!==stage.sourceVersion||job.autoPath!==stage.proposedPath||grant?.privateApproved!==true||route?.status!=="ROUTED"||route.routeKey!==job.autoRouteKey||route.path!==stage.proposedPath||route.revision!==job.autoRouteRevision||routes?.revision!==route.revision)return null;
 const rules=routes.rules.filter(r=>r.key===route.routeKey);
 if(rules.length!==1)return null;
 const r=rules[0],chapter=r.layout==="chapter"?route.chapter:null;
 if(r.reviewed!==true||r.projectId!==route.projectId||r.lineId!==route.lineId||!["parallel","unselected"].includes(r.edition)||!["chapter","plain"].includes(r.layout)||r.layout==="chapter"&&(!Number.isSafeInteger(chapter)||chapter<1))return null;
 return {readingApproved:true,revision:route.revision,projectId:r.projectId,lineId:r.lineId,editionId:r.edition,path:route.path,kind:r.layout==="chapter"?"chapter":"mixed",chapter,roles:[]};
}
function v6PrivateRouteReadingEligible60(cfg,job,stage){
 return !!(cfg?.privateRouteReadingApproved===true&&cfg.isolated===true&&job?.privateApproved===true&&job.privateOnly!==true&&typeof job.autoRouteKey==="string"&&job.representation==="RAW"&&stage?.status==="PRIVATE_VERIFIED"&&stage.currentSourceVerified===true&&stage.authority==="PRIVATE_STAGE_ONLY"&&stage.representation==="RAW"&&["text/plain","text/markdown","application/json"].includes(stage.mime));
}
function v6PrivateRouteReadingResult60(cfg,job,result,worker){
 if(!v6PrivateRouteReadingEligible60(cfg,job,result?.stage))return result;
 // A conflicting original route is not authority for automatic derived placement.
 // Preserve the private stage; an explicitly reviewed alternate edition can be read separately.
 if(/CONFLICT/.test(result.status||""))return {...result,routeReading:{attempted:false,bytesVerified:false,renderVerified:false,status:"READING_CONFLICT_ROUTE_REVIEW"}};
 const stage=result.stage;
 if(stage.sourceId!==job.sourceId||stage.sourceVersion!==job.sourceVersion||stage.proposedPath!==job.autoPath||typeof stage.objectId!=="string"||!stage.objectId||!/^\d+$/.test(stage.destinationVersion||"")||!/^[a-f0-9]{64}$/.test(stage.sha256||""))return {...result,routeReading:{attempted:false,bytesVerified:false,renderVerified:false,status:"READING_STAGE_IDENTITY_REVIEW"}};
 try{
  const r=worker(result.stage),verified=r?.status==="READING_EDITION_BYTES_VERIFIED"&&r.receipt?.phase==="VERIFIED"&&r.receipt.authority==="DERIVED_ONLY"&&r.receipt.sourceId===result.stage.sourceId&&r.receipt.sourceVersion===result.stage.sourceVersion&&r.receipt.sourceSha256===stage.sha256&&r.receipt.sourceStageId===stage.objectId&&r.receipt.sourceStageVersion===stage.destinationVersion&&r.receipt.path===stage.proposedPath&&r.receipt.representation==="RAW";
  return {...result,routeReading:{attempted:true,bytesVerified:verified,renderVerified:false,status:verified?"READING_EDITION_BYTES_VERIFIED":r?.status==="READING_EDITION_BYTES_VERIFIED"?"READING_RECEIPT_REVIEW":typeof r?.status==="string"&&/^[A-Z][A-Z0-9_]{0,79}$/.test(r.status)?r.status:"READING_ROUTE_REVIEW"},retryAt:Math.max(Number(result.retryAt)||0,Number(r?.retryAt)||0)};
 }catch(e){return {...result,routeReading:{attempted:true,bytesVerified:false,renderVerified:false,status:e?.v5Deferred?"READING_ROUTE_DEFERRED":"READING_ROUTE_REVIEW"},retryAt:Math.max(Number(result.retryAt)||0,Number(e?.retryAt)||0)};}
}
function testV6PrivateRouteReading60(S){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n);},same=(a,b)=>S.canonical(a)===S.canonical(b),cfg={isolated:true,privateRouteReadingApproved:true},path="小說/P/01_章節/GEMINI_120章起/121_章.txt",rule={key:"r",kind:"folder",sourceId:"folder",parentId:"root",sourceName:"Gemini",destination:"小說/P/01_章節/GEMINI_120章起",layout:"chapter",format:"auto",reviewed:true,projectId:"p",lineId:"l",edition:"parallel",firstChapter:120},routes={schema:1,revision:2,rules:[rule]},job={privateApproved:true,autoRouteKey:"r",autoRouteRevision:2,autoPath:path,sourceId:"src",sourceVersion:"4",representation:"RAW"},stage={status:"PRIVATE_VERIFIED",currentSourceVerified:true,authority:"PRIVATE_STAGE_ONLY",representation:"RAW",mime:"text/plain",sourceId:"src",sourceVersion:"4",proposedPath:path,sha256:"a".repeat(64),objectId:"raw",destinationVersion:"3"},grant={privateApproved:true,route:{status:"ROUTED",routeKey:"r",revision:2,path,projectId:"p",lineId:"l",chapter:121}},base={status:"PRIVATE_VERIFIED_PLACEMENT_PENDING",stage};
 const p=(c=cfg,j=job,s=stage,g=grant,r=routes)=>v6PrivateRouteReadingProfile60(c,j,s,g,r);
 ok("approved current chapter keeps route edition and chapter",same(p(),{readingApproved:true,revision:2,projectId:"p",lineId:"l",editionId:"parallel",path,kind:"chapter",chapter:121,roles:[]}));
 ok("plain route no invented conversation or chapter classification",p(cfg,job,stage,grant,{...routes,rules:[{...rule,layout:"plain",edition:"unselected"}]})?.kind==="mixed");
 ok("disabled and nonisolated configurations denied",!p({...cfg,privateRouteReadingApproved:false})&&!p({...cfg,isolated:false}));
 ok("unclassified, explicit or nonverified source denied",!p(cfg,{...job,privateOnly:true})&&!p(cfg,{...job,autoRouteKey:undefined})&&!p(cfg,job,{...stage,currentSourceVerified:false}));
 ok("native exports and binary never passed to raw reader",!p(cfg,job,{...stage,representation:"NATIVE_TEXT"})&&!p(cfg,job,{...stage,mime:"image/png"}));
 ok("version, path, route revision and project mismatch denied",!p(cfg,{...job,sourceVersion:"5"})&&!p(cfg,{...job,autoPath:path+"x"})&&!p(cfg,job,stage,grant,{...routes,revision:3})&&!p(cfg,job,stage,grant,{...routes,rules:[{...rule,projectId:"other"}]}));
 ok("revoked route, duplicate route and missing authority denied",!p(cfg,job,stage,grant,{...routes,rules:[]})&&!p(cfg,job,stage,grant,{...routes,rules:[rule,rule]})&&!p(cfg,job,stage,{...grant,privateApproved:false}));
 let calls=0;const run=(c=cfg,j=job,r=base,w=()=>({status:"READING_EDITION_BYTES_VERIFIED",receipt:{phase:"VERIFIED",authority:"DERIVED_ONLY",sourceId:stage.sourceId,sourceVersion:stage.sourceVersion,sourceSha256:stage.sha256,sourceStageId:stage.objectId,sourceStageVersion:stage.destinationVersion,path,representation:"RAW"}}))=>v6PrivateRouteReadingResult60(c,j,r,s=>{calls++;return w(s);});
 const x=run();ok("post-transfer private derived receipt separately verified",x.status===base.status&&x.stage===stage&&x.routeReading.bytesVerified===true&&x.routeReading.renderVerified===false&&calls===1);
 ok("missing or wrong receipt cannot claim reading success",!run(cfg,job,base,()=>({status:"READING_EDITION_BYTES_VERIFIED"})).routeReading.bytesVerified);
 const proof={phase:"VERIFIED",authority:"DERIVED_ONLY",sourceId:stage.sourceId,sourceVersion:stage.sourceVersion,sourceSha256:stage.sha256,sourceStageId:stage.objectId,sourceStageVersion:stage.destinationVersion,path,representation:"RAW"};
 for(const [field,value] of [["sourceStageId","other"],["sourceStageVersion","4"],["sourceId","other"],["sourceVersion","5"],["path",path+"x"],["sourceSha256","b".repeat(64)]])ok("route reading rejects mismatched "+field,!run(cfg,job,base,()=>({status:"READING_EDITION_BYTES_VERIFIED",receipt:{...proof,[field]:value}})).routeReading.bytesVerified);
 const callsBeforeReview=calls;
 for(const status of ["CONFLICT_KEEP_BOTH","CONFLICT_EDITION_AT_ADJACENT_PATH","CONFLICT_ARCHIVE_APPROVAL_REQUIRED","CONFLICT_CONTENT_PRESENT_AT_ORIGINAL"]) {const x=run(cfg,job,{...base,status});ok("route reading holds "+status,x.status===status&&x.stage===stage&&x.routeReading.status==="READING_CONFLICT_ROUTE_REVIEW"&&!x.routeReading.bytesVerified);}
 for(const [field,value] of [["objectId",""],["destinationVersion","bad"],["sourceVersion","9"],["proposedPath",path+"x"]])ok("route reading rejects stage "+field,run(cfg,job,{...base,stage:{...stage,[field]:value}}).routeReading.status==="READING_STAGE_IDENTITY_REVIEW");
 ok("no derived writes for conflict or invalid stage",calls===callsBeforeReview);
 ok("reading failure leaves transfer result untouched",run(cfg,job,base,()=>{throw Error("private");}).status===base.status&&!run(cfg,job,base,()=>{throw Error("private");}).routeReading.bytesVerified);
 ok("provider cooldown retained",run(cfg,job,{...base,retryAt:5},()=>{const e=Error("wait");e.v5Deferred=true;e.retryAt=10;throw e;}).retryAt===10);
 const before=calls;ok("no eligible stage no worker invocation",run({...cfg,privateRouteReadingApproved:false})===base&&run(cfg,job,{...base,stage:{...stage,mime:"image/png"}}).routeReading===undefined&&calls===before);
 return out;
}

function novelV6RunLaneOnce_(cfg,lane,budget,atomic,batch=null,capacity=null){
 const props=PropertiesService.getScriptProperties(),same=(a,b)=>NovelV5Store.canonical(a)===NovelV5Store.canonical(b),out=status=>({status,overall:"PARTIAL"});
 if(!cfg.bindings||!cfg.bindings.placement||!cfg.bindings.transfer)throw Error("V6_RUNTIME_BINDINGS");
 const b=cfg.bindings,writer=ScriptApp.getScriptId();
 const current=()=>same(JSON.parse(props.getProperty('NOVEL_V6_RUNTIME_CONFIG')||'null'),cfg)&&(!batch||batch.current());
 if([b.placement,b.transfer].some(x=>x.writerId!==writer)||b.placement.rootId!==b.transfer.rootId||new Set([b.placement.journalFolderId,b.transfer.journalFolderId,b.transfer.folderId,b.placement.mirrorId,b.transfer.rootId]).size!==5)throw Error("V6_RUNTIME_BINDING_COLLISION");
 const pj=()=>buildV6PlacementJournal(NovelV5Store,novelV5PrivateIO_(b.placement.journalFolderId,writer),b.placement);
 if(lane==="INVENTORY"){
  let refresh;
  try{refresh=novelV6PrivateControlRefresh57_(cfg,budget,atomic);}
  catch(e){if(e?.v5Deferred)throw e;refresh={status:"PRIVATE_ROUTE_UPDATE_REVIEW"};}
  if(["PRIVATE_ROUTE_UPDATE_PROGRESS","PRIVATE_ROUTE_UPDATE_APPLIED"].includes(refresh.status))return refresh;
  const c=nsRuleInventoryConfig_(),config=c.cfg;
  if(config.rootId!==b.transfer.rootId||!same(config.v6TransferBinding,b.transfer)||!same(config.v6PlacementBinding,b.placement))throw Error("V6_RUNTIME_INVENTORY_BINDING");
  const api={Files:{list:o=>novelV5Call_("drive",()=>Drive.Files.list(o))},Changes:{getStartPageToken:o=>novelV5Call_("drive",()=>Drive.Changes.getStartPageToken(o)),list:(t,o)=>novelV5Call_("drive",()=>Drive.Changes.list(t,o))},Drives:{list:o=>novelV5Call_("drive",()=>Drive.Drives.list(o))}};
  const invRaw=props.getProperty("NOVEL_RULE_INVENTORY_CONFIG"),active=props.getProperty(V6_PRIVATE_CONTROL_ACTIVE),live=()=>current()&&props.getProperty("NOVEL_RULE_INVENTORY_CONFIG")===invRaw&&props.getProperty(V6_PRIVATE_CONTROL_ACTIVE)===active,base=nsRuleInventoryIO_(c),guarded={...base,setHead:(k,v)=>{if(!live())throw Error("V6_INVENTORY_BATCH_CHANGED");return base.setHead(k,v);}},provider=c.core.provider(api,config);
  return NovelV5InventoryRuntime.withStore(NovelV5Store,guarded,store=>{
   const r=v6InventoryBatch64({current:live,reserve:()=>budget.reserve({drive:12,blob:8},8000),step:()=>{const x=c.core.tick(NovelV5Ledger,store,provider,"user",Utilities.getUuid()),h=store.loadHeader().state;return {status:x.status||"INVENTORY_PAGE_COMMITTED",phase:h.phase,revision:h.revision,metadataCoverage:h.phase==="LIVE"&&h.complete===true&&!h.rosterRefreshRequired?"USER_SCOPE_LIST_AND_REPLAY_COMPLETE":"INCOMPLETE"};}},v6InventoryBatchLimit64(cfg));
   return {...r,privateControlRefreshStatus:refresh.status};
  });
 }
 if(lane==="SHARED_INVENTORY")return novelV6SharedInventoryLane_(cfg);
 if(lane==="SHARED_VISIBILITY")return novelV6SharedVisibilityLane_(cfg);
 if(lane==="SHARED_PRESERVATION")return novelV6SharedPreservationLane_(cfg,budget);
 if(lane==="SHARED_COVERAGE")return novelV6SharedCoverageLane_(cfg,budget);
 if(lane==="LEGACY"){const limit=cfg.legacyBatchSize===undefined?(cfg.catchUpLegacy===true?128:64):cfg.legacyBatchSize;if(!Number.isSafeInteger(limit)||limit<1||limit>128)throw Error("V6_LEGACY_BATCH_CONFIG");const r=novelV6ImportLegacyBatch_(pj(),limit);return {...r,status:r.complete?"LEGACY_IMPORT_COMPLETE":"LEGACY_IMPORT_PROGRESS",progress:{next:r.next,total:r.total,imported:r.imported,skipped:r.skipped}};}
 if(lane==="GITHUB_READING"&&cfg.githubReading62)return novelV6GithubReadingLane62_(cfg,budget,atomic,pj());
 if(lane==="NATIVE")return novelV6NativeLane_(cfg,budget,atomic);
 if(lane==="ROUTE_NATIVE_READING")return novelV6NativeLane_(cfg,budget,atomic,true);
 if(lane==="NATIVE_READING")return novelV6NativeReadingLane_(cfg,budget,atomic);
 if(lane==="READING_ENTRY")return novelV6ReadingEntryLane_(cfg,budget,atomic);
 if(lane==="AUDIT")return novelV6LibraryAuditLane_(cfg,budget);
 if(lane==="REVERSE_MATCH")return novelV6ReverseMatchLane54_(cfg,budget);
 if(lane==="BYTE_AUDIT")return novelV6ByteAuditLane_(cfg,budget);
 if(lane==="FRESH_COVERAGE")return novelV6ByteAuditLane_(cfg,budget,true);
 // Job lists are fixed approved private control files, not public source grants.
 // Select by persisted cursor; don't advance it until a job is selected.
 let held=false;
 const indexed=cfg.workIndexEnabled===true&&["DRIVE","MIRROR"].includes(lane),queueIO=indexed?novelV5PrivateIO_(b.placement.journalFolderId,writer):null;
 const attemptKey="NOVEL_V6_WORK_ATTEMPT_"+lane;
 const reservation=indexed&&lane==="DRIVE"?{read:()=>JSON.parse(props.getProperty(attemptKey)||"null"),write:v=>{const raw=JSON.stringify(v);props.setProperty(attemptKey,raw);if(props.getProperty(attemptKey)!==raw)throw Error("V6_WORK_RESERVATION_READBACK");},clear:()=>{props.deleteProperty(attemptKey);if(props.getProperty(attemptKey)!==null)throw Error("V6_WORK_RESERVATION_CLEAR");}}:null;
 const queue=indexed?buildV6WorkIndex(NovelV5Store,queueIO,b.placement,lane,reservation):null;
 function controlLock(fn){return (indexed?queueIO.lock:atomic)(()=>{held=true;try{return fn()}finally{held=false;}});}
 const name="NOVEL_V6_RUNTIME_JOBS_BINDING";
 const selection=controlLock(()=>{
  if(batch&&!current()){const e=Error("V6_WORK_BATCH_INPUT_CHANGED");e.v6WorkBatchChanged=true;throw e;}
  const table=novelV6FixedControl_(name,budget,()=>held);
  if(!table||table.schema!==1||table.ownerApproved!==true||!Number.isSafeInteger(table.revision)||table.revision<1||!Array.isArray(table.jobs)||table.jobs.length>10000)throw Error("V6_RUNTIME_JOBS");
  if(batch)batch.table(table.digest);
  if(capacity&&(table.digest!==capacity.controlDigest||!same(table.autoMirror,capacity.policy)||table.jobs.some(j=>j?.lane==="MIRROR")||nsGh_("/git/ref/heads/main").object.sha!==capacity.head))throw Error("V6_REVIEW_CAPACITY_CHANGED");
  const batchHead=batch&&lane==="MIRROR"?batch.head(nsGh_("/git/ref/heads/main").object.sha):capacity?.head||null;
  const jobs=table.jobs.filter(j=>j&&j.lane===lane).map(j=>lane==="DRIVE"&&cfg.scopedPublication58===true?{...j,publicPlacementRequested:false}:j);
  if(jobs.some(j=>j.autoRouteKey!==undefined||j.autoMirrorPrefix!==undefined||j.autoMirrorBlob!==undefined||j.publicScopeDigest!==undefined||j.publicScopeRevision!==undefined))throw Error("V6_RUNTIME_RESERVED_JOB_FIELDS");
  let discovery=null;
  if(lane==="GITHUB_READING"&&cfg.publicWritesEnabled===true&&table.autoReading===true){
   const R=createV6GithubReading(),snap=novelV6ReadingSnapshot_(()=>held),p=readV6GithubReadingPolicy(R,snap);if(!p)throw Error("V6_READING_POLICY_REQUIRED");
   let tree=null;
   if(p.chapterFolders.length){const head=nsGh_("/git/ref/heads/main").object.sha;tree=novelV6ReadingTreeAt_(head);if(nsGh_("/git/ref/heads/main").object.sha!==head)throw Error("V6_READING_DISCOVERY_HEAD_CHANGED");}
   const automatic=v6AutomaticReadingJobs(R,snap,tree),key=j=>j.indexFolder!==undefined?"INDEX:"+j.indexFolder:"SOURCE:"+j.sourcePath,explicit=new Set(jobs.map(key));
   jobs.push(...automatic.filter(j=>!explicit.has(key(j))));
  }
  if(lane==="DRIVE"&&table.autoDrive!==undefined){
   const routes=novelV6ReadRouteTable_(()=>held,false).table,inv=nsRuleInventoryConfig_().cfg;
   const snapshot=novelV6ReadClaimSnapshotUnderLock_(()=>held,b.placement,false,cfg.publicWritesEnabled===false||cfg.scopedPublication58===true?"PRIVATE_USER":"GLOBAL");
   discovery=v6AutomaticDriveJobs(createRuleCore(),createV6FormatPolicy(),snapshot,routes,table.autoDrive,v6RuntimeExcludedIds(b,inv,props));
   if(cfg.scopedPublication58===true){
    let scope=null;
    if(cfg.publicWritesEnabled===true){try{scope=novelV6ReadScopePolicy_(()=>held,false);}catch(e){if(e?.v5Deferred)throw e;}}
    discovery.jobs=v6ScopedPublicationJobs58(routes,scope,snapshot,discovery.jobs);
   }
   const explicit=new Set(jobs.map(j=>JSON.stringify([j.sourceId,j.representation])));
   jobs.push(...discovery.jobs.filter(j=>!explicit.has(JSON.stringify([j.sourceId,j.representation]))));
  }
  let cachedDiscovery=null;
  if(lane==="MIRROR"&&table.autoMirror!==undefined){
   const head=batchHead||nsGh_("/git/ref/heads/main").object.sha;
   if(!/^[a-f0-9]{40}$/.test(head||""))throw Error("V6_AUTO_MIRROR_HEAD");
   const discover=()=>{
    const commit=nsGh_("/git/commits/"+head);
    if(commit.sha!==head||!/^[a-f0-9]{40}$/.test(commit.tree?.sha||""))throw Error("V6_AUTO_MIRROR_COMMIT");
    const tree=nsGh_("/git/trees/"+commit.tree.sha+"?recursive=1");
    if(tree.sha!==commit.tree.sha||nsGh_("/git/ref/heads/main").object.sha!==head)throw Error("V6_AUTO_MIRROR_HEAD_CHANGED");
    const plan=v6AutomaticMirrorJobs(tree,table.autoMirror,b.git.maxBytes),explicit=new Set(jobs.map(j=>j.path));
    return {jobs:[...jobs,...plan.jobs.filter(j=>!explicit.has(j.path))],reviews:{MIRROR_SCOPE_OR_FORMAT_REVIEW:plan.held}};
   };
   if(indexed)cachedDiscovery={head,maxBytes:b.git.maxBytes,discover};
   else{const d=discover();jobs.splice(0,jobs.length,...d.jobs);discovery={reviews:d.reviews,inventoryRevision:null};}
  }
  if(indexed){
   const picked=queue.select(jobs,table.digest,cfg.revision,cfg.publicWritesEnabled===true,Date.now(),Utilities.getUuid(),cfg.initializeWorkIndex===true,cachedDiscovery,batch?.seen||null);
   if(batch&&picked.job)batch.selected(picked.key);
   return {job:picked.job,digest:table.digest,revision:table.revision,work:picked,discovery:{candidates:picked.stats.candidates,reviews:picked.reviews||discovery?.reviews||{},inventoryRevision:discovery?.inventoryRevision??null,workIndex:picked.stats}};
  }
  const k="NOVEL_V6_RUNTIME_CURSOR_"+lane,old=JSON.parse(props.getProperty(k)||"null"),picked=v6RuntimeSelectJob(jobs,old,table.digest);
  if(!picked)return null;
  props.setProperty(k,JSON.stringify({digest:table.digest,lastKey:picked.lastKey}));
  return {job:picked.job,digest:table.digest,revision:table.revision,discovery:discovery?{candidates:jobs.length,reviews:discovery.reviews,inventoryRevision:discovery.inventoryRevision}:null};
 });
 if(!selection)return out("NO_REVIEWED_JOBS");
 if(!selection.job)return {...out(selection.work?.refreshed?"WORK_INDEX_REFRESHED":"NO_DUE_WORK"),discovery:selection.discovery};
 function finishWork(result){
  if(!indexed)return result;
  const workIndex=queueIO.lock(()=>{
   if(batch){
    held=true;
    try{
     if(!current())return null;
     const t=novelV6FixedControl_(name,budget,()=>held);if(!t||t.digest!==selection.digest)return null;
     batch.table(t.digest);if(lane==="MIRROR")batch.head(nsGh_("/git/ref/heads/main").object.sha);
    }finally{held=false;}
   }
   return queue.finish(selection.work,result,cfg.publicWritesEnabled===true,Date.now());
  });
  if(!workIndex)return out("WORK_BATCH_INPUT_CHANGED");
  return {...result,discovery:selection.discovery,workIndex};
 }
 const job=selection.job,token=()=>props.getProperty("NOVEL_V6_GITHUB_TOKEN"),pipe=createV6Pipeline(createV6FormatPolicy(),createV6PrivateTransfer(),createV6Placement());
 if(lane==="GITHUB_READING"&&cfg.publicWritesEnabled!==true)return out("PUBLIC_WRITES_DISABLED");
 if(lane==="GITHUB_READING")return pipe.githubReadingStep({githubReading:j=>novelV6GithubReadingFromGas_(b,pj(),budget,token,j,isHeld=>{
  const live=JSON.parse(props.getProperty("NOVEL_V6_RUNTIME_CONFIG")||"null");
  if(!same(live,cfg)||live.publicWritesEnabled!==true)return false;
  const t=novelV6FixedControl_(name,budget,isHeld);
  return !!(t&&t.digest===selection.digest&&(t.autoReading===true||t.jobs.some(x=>same(x,j))));
 })},job);
 const j=pj(),tj=buildV6TransferJournal(NovelV5Store,novelV5PrivateIO_(b.transfer.journalFolderId,writer),b.transfer);
 let io,transferHeld=false;
 const transferJournal={...tj,lock:fn=>tj.lock(()=>{transferHeld=true;try{return fn();}finally{transferHeld=false;}})};
 function privateRead(sourceId,bind){
  // Called under transfer/placement writer lock. Require exact source opt-in,
  // and resolve destination from a separate sealed route table, never the job.
  const isHeld=()=>transferHeld||j.isHeld();
  if(!current())return null;
  const t=novelV6FixedControl_(name,budget,isHeld);
  if(!t||t.digest!==selection.digest||!Array.isArray(t.jobs))return null;
  const list=t.jobs.filter(x=>x.lane==="DRIVE"&&x.sourceId===sourceId&&x.privateApproved===true);
  if(!list.length&&job.autoRouteKey===undefined)return null;
  if(job.autoRouteKey!==undefined&&sourceId!==job.sourceId)return null;
  const g=job.autoRouteKey!==undefined?job:list[0];if(list.some(x=>x.sourceParentId!==g.sourceParentId||x.sourceName!==g.sourceName||x.privateOnly!==g.privateOnly))return null;
  const m=io.meta(sourceId);if(!m||m.name!==g.sourceName||!same(m.parents,[g.sourceParentId])||m.trashed!==false)return null;
  const tags=m.appProperties||{},meta={...m,originMeta:{tags}};
  const inv=JSON.parse(props.getProperty("NOVEL_RULE_INVENTORY_CONFIG")||"null");
  if(!inv||inv.writerId!==writer||inv.rootId!==b.transfer.rootId||!same(inv.v6TransferBinding,b.transfer)||!same(inv.v6PlacementBinding,b.placement))throw Error("V6_RUNTIME_ARTIFACT_BINDING");
  const av=nsV6InventoryArtifactView_(inv,true).artifactView;
  if(createRuleCore().managedArtifact(meta,av)||[b.transfer.folderId,b.transfer.journalFolderId,b.placement.mirrorId,b.placement.journalFolderId,inv.folderId].includes(g.sourceParentId))return null;
  const exclusions=new Set(v6RuntimeExcludedIds(b,inv,props));
  if(exclusions.has(sourceId))return null;
  const folders=Object.create(null),seen=new Set([sourceId]);let k=g.sourceParentId;
  for(let i=0;k!==bind.rootId;i++){
   if(i>=32||seen.has(k)||exclusions.has(k))return null;seen.add(k);const f=io.meta(k);if(!f||f.id!==k||f.trashed!==false||f.ownedByMe!==true||f.shared!==false||f.driveId||!Array.isArray(f.parents)||f.parents.length!==1||f.mime!=="application/vnd.google-apps.folder")return null;folders[k]=f;k=f.parents[0];
  }
  if(g.privateOnly===true)return {privateApproved:true,unclassifiedPrivateApproved:true,revision:t.revision,sourceParentId:g.sourceParentId};
  const table=novelV6ReadRouteTable_(isHeld,false).table,route=createRuleCore().resolve(table,meta,folders);
  if(route.status!=="ROUTED")return null;
  if(g.autoRouteKey!==undefined){const p=Array.isArray(t.autoDrive)&&t.autoDrive.find(x=>x.routeKey===g.autoRouteKey);const plan=createV6FormatPolicy().plan(meta,route);if(!p||p.privateApproved!==true||p.routeRevision!==route.revision||route.routeKey!==g.autoRouteKey||route.revision!==g.autoRouteRevision||m.version!==g.sourceVersion||(cfg.scopedPublication58===true?p.publicPlacementRequested!==false:cfg.publicWritesEnabled===true?p.publicPlacementRequested!==g.publicPlacementRequested:typeof p.publicPlacementRequested!=="boolean")||!p.representations.includes(g.representation)||plan.status!=="PLANNED"||!plan.representations.some(x=>x.key===g.representation&&x.path===g.autoPath))return null;}
  if(cfg.scopedPublication58===true&&g.publicPlacementRequested===true){
   if(cfg.publicWritesEnabled!==true||g.autoRouteKey===undefined)return null;
   const scope=novelV6ReadScopePolicy_(isHeld,false);
   if(scope.policy.scopedRuntimeApproved!==true||scope.seal.digest!==g.publicScopeDigest||scope.seal.revision!==g.publicScopeRevision)return null;
  }
  return {privateApproved:true,revision:t.revision,sourceParentId:g.sourceParentId,route};
 }
 io=novelV6GasPrivateIO_({read:privateRead},transferJournal,budget);
 if(lane==="DRIVE"){
  if(job.privateApproved!==true)return finishWork(out("PRIVATE_APPROVAL_REQUIRED"));
  const m=io.meta(job.sourceId);if(!m||m.trashed!==false)return finishWork(out("SOURCE_REVIEW_REQUIRED"));
  const transferJob={sourceId:job.sourceId,sourceVersion:m.version,representation:job.representation,privateOnly:job.privateOnly===true};
  const env={privateIO:io,privateBinding:b.transfer};
  if(job.publicPlacementRequested===true&&cfg.publicWritesEnabled===true)env.placementIO=novelV6BuildGitPlacementIO_(b,j,io,budget,token);
  let result=pipe.driveStep(env,transferJob);
  result=v6PrivateRouteReadingResult60(cfg,job,result,stage=>{
   const inv=JSON.parse(props.getProperty("NOVEL_RULE_INVENTORY_CONFIG")||"null"),setup=JSON.parse(props.getProperty("NOVEL_V6_READING_SETUP_PROGRESS")||"null");
   if(!current()||!b.reading||!v6ReadingSetupReady(cfg,inv,setup)||nsV6InventoryArtifactView_(inv,false).verified?.reading?.verifiedBinding!==true)return out("READING_ROUTE_SETUP_REVIEW");
   const rb=v6NativeReadingBinding(NovelV5Store,{...cfg,nativeReadingApproved:true},{...inv,nativeReadingApproved:true},writer,[]);
   return novelV6ReadingStore_(b.transfer,rb,null,{read:(sourceId,g)=>{
    if(!transferHeld||!current()||sourceId!==stage.sourceId)return null;
    const routes=novelV6ReadRouteTable_(()=>transferHeld,false).table;
    return v6PrivateRouteReadingProfile60(cfg,job,stage,g,routes);
   }},{read:()=>false},budget,{kind:"EDITION",stage},io);
  });
  if(cfg.binaryAuditEnabled===true&&result.stage?.status==="PRIVATE_VERIFIED"&&v6BinaryAuditEligible(result.stage.mime)){
   try{result.binaryAudit=novelV6BinaryAuditStage_(result.stage,io,b.transfer,j,budget,()=>same(JSON.parse(props.getProperty("NOVEL_V6_RUNTIME_CONFIG")||"null"),cfg));}
   catch(e){result.binaryAudit={status:e?.v5Deferred?"BINARY_AUDIT_DEFERRED":"BINARY_AUDIT_REVIEW_REQUIRED",overall:"PARTIAL",authority:"PRIVATE_DIAGNOSTIC_ONLY"};if(e?.v5Deferred&&Number(e.retryAt)>0)result.retryAt=Math.max(Number(result.retryAt)||0,Number(e.retryAt));}
  }
  return finishWork({...result,discovery:selection.discovery});
 }
 if(lane==="MIRROR"){
  if(job.privateMirrorApproved!==true||!job.path||job.path.includes("/衍生閱讀/"))return finishWork(out("MIRROR_APPROVAL_REQUIRED"));
  const git=novelV6PinnedGitFromV3_(b.git.maxBytes,budget);
  const s=j.lock(()=>{
   if(!current())return null;
   const c=git.head();if(capacity&&c!==capacity.head)return null;if(batch)batch.head(c);const e=git.locate(c,job.path);if(!e||e.bytes>b.git.maxBytes||job.autoMirrorPrefix!==undefined&&(e.blob!==job.autoMirrorBlob||e.bytes!==job.autoMirrorSize))return null;
   const bytes=nsGitBytes_(e.blob);if(bytes.length!==e.bytes||git.gitBlob(bytes)!==e.blob||git.head()!==c)return null;
   return {provider:"github",repository:"Secileya/Novel",branch:"main",commit:c,blob:e.blob,mode:e.mode,path:e.path,sha256:io.digestBytes(bytes),bytes:e.bytes,mime:job.mime};
  });
  if(!s)return finishWork(out("MIRROR_SOURCE_REVIEW"));
  const control={read:path=>{
   if(!current())return null;
   if(capacity&&git.head()!==capacity.head)return null;
   if(batch)batch.head(git.head());
   const t=novelV6FixedControl_(name,budget,j.isHeld);
   if(!t||t.digest!==selection.digest||git.currentGitBlob(s.path)!==s.blob)return null;
   if(job.autoMirrorPrefix!==undefined){
    const h=git.head(),e=git.locate(h,s.path),candidate=e&&v6MirrorScopeJob(s.path,t.autoMirror,b.git.maxBytes,{path:e.path,type:"blob",mode:e.mode,sha:e.blob,size:e.bytes});
    if(!candidate||!same(candidate,job))return null;
   }else if(!t.jobs.some(x=>same(x,job)))return null;
   return path===s.path?{privateMirrorApproved:true,path,commit:s.commit,blob:s.blob,sha256:s.sha256,mime:s.mime,bytes:s.bytes,versionArchiveApproved:job.versionArchiveApproved===true,legacyAdoption:v6LegacyAliasGrant(t,s.path)}:null;
  }};
  const mirrorIO=novelV6DrivePlacementIO_(b.placement,control,j,budget,git);
  const placed=pipe.githubStep({placementIO:mirrorIO,mirrorBinding:b.placement},s);
  if(placed.status==="PARENT_MISSING"){
   const grant=j.lock(()=>control.read(s.path));
   if(grant){const folder=mirrorIO.ensureOneFolder(s.path,grant,()=>current()&&(!capacity||git.head()===capacity.head)&&(!batch||batch.head(git.head())===s.commit)&&git.currentGitBlob(s.path)===s.blob);return finishWork({...folder,overall:"PARTIAL",discovery:selection.discovery});}
  }
  return finishWork({...placed,discovery:selection.discovery});
 }
 throw Error("V6_RUNTIME_LANE");
}
var NS={repo:"Secileya/Novel"};
function nsGh_(path){
 if(typeof path!=="string"||path!==""&&!/^\/git\/(?:ref\/heads\/main|commits\/[a-f0-9]{40}|trees\/[a-f0-9]{40}(?:\?recursive=1)?|blobs\/[a-f0-9]{40})$/.test(path))throw Error("V6_GIT_READ_PATH");
 const token=PropertiesService.getScriptProperties().getProperty("NOVEL_V6_GITHUB_TOKEN");
 if(!token||!novelV5ActiveBudget_)throw Error("V6_GIT_READ_AUTH");
 const r=novelV5Call_("fetch",()=>UrlFetchApp.fetch("https://api.github.com/repos/Secileya/Novel"+path,{method:"get",headers:{Authorization:"Bearer "+token,Accept:"application/vnd.github+json","X-GitHub-Api-Version":"2022-11-28"},muteHttpExceptions:true,followRedirects:false}));
 novelV5ActiveBudget_.http(r.getResponseCode(),r.getAllHeaders());
 if(r.getResponseCode()!==200)throw Error("V6_GIT_READ_HTTP_"+r.getResponseCode());
 return JSON.parse(r.getContentText());
}

function nsSha_(bytes){return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_1,Utilities.newBlob("blob "+bytes.length+"\u0000").getBytes().concat(Array.from(bytes))).map(x=>((x+256)%256).toString(16).padStart(2,"0")).join("");}

function nsGitBytes_(sha){const r=nsGh_("/git/blobs/"+sha);if(!r||r.sha!==sha||r.encoding!=="base64"||typeof r.content!=="string")throw Error("V6_GIT_BLOB_RESPONSE");const bytes=Utilities.base64Decode(r.content.replace(/\s/g,""));if(bytes.length!==r.size||nsSha_(bytes)!==sha)throw Error("V6_GIT_BLOB_READBACK");return bytes;}

/* The private projection is not a global destination claim. Shared and
 * non-owner rows remain in their original inventories and review lanes. */
function v6PrivateUserClaimLedger63(ledger){
 const rows=Object.create(null);
 for(const [k,r] of Object.entries(ledger.rows)){
  if(!r||k!==r.id)throw Error("V6_AUTO_LEDGER_ID");
  if(r.driveId||r.originMeta?.ownedByMe===false||r.originMeta?.shared===true||r.originMeta?.trashed===true)continue;
  rows[k]=r;
 }
 return {...ledger,rows};
}
function v6PrivateUserObservation63(o){
 return o?.privateUserScopeOnly===true&&o.sharedRosterEmpty===false&&Number.isSafeInteger(o.sharedRosterCount)&&o.sharedRosterCount>0&&o.sharedRosterCount<=2000;
}
function v6AutomaticDriveJobs(core,format,snapshot,routes,policy,excluded,context=null){
 const original=snapshot&&snapshot.ledger,root=snapshot?.binding?.rootId,mirror=snapshot?.binding?.mirrorId,privateScope=v6PrivateUserObservation63(snapshot?.observed);
 if(!original||original.phase!=="LIVE"||original.complete!==true||original.rosterRefreshRequired||original.scope!=="user"||!snapshot.observed||snapshot.observed.inventoryRevision!==original.revision||snapshot.observed.epoch!==original.epoch||snapshot.observed.sharedRosterEmpty!==true&&!privateScope||!root||!mirror||!Array.isArray(policy)||policy.length>1000)throw Error("V6_AUTO_DRIVE_SNAPSHOT");
 const ledger=privateScope?v6PrivateUserClaimLedger63(original):original;
 core.validate(routes);
 const active=new Map(),denied=new Set(excluded||[]);denied.add(mirror);
 for(const p of policy){
  if(!p||typeof p.routeKey!=="string"||active.has(p.routeKey)||p.routeRevision!==routes.revision||p.privateApproved!==true||typeof p.publicPlacementRequested!=="boolean"||!Array.isArray(p.representations)||!p.representations.length||new Set(p.representations).size!==p.representations.length||p.representations.some(x=>!["RAW","NATIVE_TEXT","NATIVE_DOCX"].includes(x))||!routes.rules.some(r=>r.key===p.routeKey))throw Error("V6_AUTO_DRIVE_POLICY");
  active.set(p.routeKey,p);
 }
 const folders=Object.create(null),jobs=[],reviews=Object.create(null),live=r=>r&&r.epoch===ledger.epoch&&!["UNAVAILABLE_KEEP_HISTORY","NOT_OBSERVED_IN_SCOPE_KEEP_HISTORY"].includes(r.status);
 const hold=s=>{reviews[s]=(reviews[s]||0)+1;};
 for(const [k,r] of Object.entries(ledger.rows)){
  if(k!==r.id)throw Error("V6_AUTO_LEDGER_ID");
  if(live(r)&&r.mime==="application/vnd.google-apps.folder")folders[k]=r;
 }
 const claims=!privateScope&&context&&context.ledger===ledger&&context.table===routes&&context.binding===snapshot.binding&&context.artifactView===snapshot.artifactView&&context.core===core&&context.format===format?context.claim:buildV6ClaimIndex(core,format,ledger,routes,snapshot.binding,snapshot.artifactView);
 for(const r of Object.values(ledger.rows)){
  if(!live(r)||r.mime==="application/vnd.google-apps.folder")continue;
  if(denied.has(r.id)||core.managedArtifact(r,snapshot.artifactView)){hold("MANAGED_OR_EXCLUDED");continue;}
  if(r.driveId||r.originMeta?.ownedByMe!==true||r.originMeta?.shared!==false||r.originMeta?.trashed!==false||!Array.isArray(r.parents)||r.parents.length!==1){hold("SOURCE_SCOPE_REVIEW");continue;}
  let k=r.parents[0],seen=new Set([r.id]),ok=true;
  while(k!==root){const a=folders[k];if(denied.has(k)||seen.has(k)||seen.size>32||!a||!Array.isArray(a.parents)||a.parents.length!==1||privateScope&&(a.driveId||a.originMeta?.ownedByMe!==true||a.originMeta?.shared!==false||a.originMeta?.trashed!==false)){ok=false;break;}seen.add(k);k=a.parents[0];}
  if(!ok){hold("ANCESTRY_REVIEW");continue;}
  const route=core.resolve(routes,r,folders),p=active.get(route.routeKey);
  if(route.status!=="ROUTED"){hold(route.status);continue;}
  if(!p){hold("ROUTE_NOT_PRIVATE_APPROVED");continue;}
  const plan=format.plan(r,route);
  if(plan.status!=="PLANNED"){hold("FORMAT_REVIEW");continue;}
  for(const rep of plan.representations){
   if(!p.representations.includes(rep.key)){hold("REPRESENTATION_NOT_APPROVED");continue;}
   const claim=claims.claim(rep.path,{path:rep.path,sourceId:r.id,sourceVersion:r.version,representation:rep.key,mime:rep.mime});
   if(!claim||claim.conflict){hold("DESTINATION_CLAIM_REVIEW");continue;}
   jobs.push({lane:"DRIVE",sourceId:r.id,sourceName:r.name,sourceParentId:r.parents[0],sourceVersion:r.version,privateApproved:true,privateOnly:false,representation:rep.key,publicPlacementRequested:privateScope?false:p.publicPlacementRequested,autoRouteKey:route.routeKey,autoRouteRevision:route.revision,autoPath:rep.path});
  }
 }
 if(jobs.length>100000)throw Error("V6_AUTO_JOB_LIMIT");
 if(privateScope)reviews.SHARED_SCOPE_SEPARATE_REVIEW=(Object.keys(original.rows).length-Object.keys(ledger.rows).length);
 return {jobs,reviews,inventoryRevision:ledger.revision,coverage:privateScope?"PRIVATE_USER_ONLY_SHARED_NOT_ASSESSED":"USER_INVENTORY_ONLY"};
}


/* 58: independent sealed publication scope selects already-routed text work.
 * This produces scheduling intent only. Existing live stage/claim/screening
 * and atomic Git writer remain the only publication authority. */
function v6ScopedPublicationJobs58(routes,scope,snapshot,jobs){
 const S=NovelV5Store,core=createRuleCore(),policy=scope?.policy,seal=scope?.seal;
 core.validate(routes);
 const privateJob=j=>{const x={...j,publicPlacementRequested:false};delete x.publicScopeDigest;delete x.publicScopeRevision;return x;};
 if(snapshot?.observed?.sharedRosterEmpty!==true||snapshot?.observed?.privateUserScopeOnly===true||!policy||policy.scopedRuntimeApproved!==true||!seal||seal.revision!==policy.revision||!/^[a-f0-9]{64}$/.test(seal.digest||""))return jobs.map(privateJob);
 createV6ScopeAuthority().validate(policy);
 const ledger=snapshot?.ledger,root=snapshot?.binding?.rootId,rows=ledger?.rows;
 if(!ledger||ledger.phase!=="LIVE"||ledger.complete!==true||!rows||!root)throw Error("V6_SCOPED_PUBLIC_SNAPSHOT");
 const byRoute=new Map(routes.rules.map(r=>[r.key,r])),textMimes=new Set(["text/plain","text/markdown","text/csv","text/tab-separated-values","application/json"]),byScope=new Map(),denies=policy.rules.filter(x=>x.effect==="deny");
 for(const x of policy.rules){if(x.effect!=="allow")continue;const r=byRoute.get(x.routeKey);if(!r||x.kind!==r.kind||x.sourceId!==r.sourceId||x.parentId!==r.parentId||x.sourceName!==r.sourceName||x.projectId!==r.projectId||x.lineId!==r.lineId||x.descendants!==(r.kind==="folder"&&r.descendants==="preserve")||x.destinationPrefix!==(r.kind==="file"?r.destination.slice(0,r.destination.lastIndexOf("/")):r.destination)||x.privateDataScopeApproved!==true)continue;
  if(!byScope.has(r.key))byScope.set(r.key,[]);byScope.get(r.key).push(x);
 }
 return jobs.map(j=>{
  const out=privateJob(j),r=byRoute.get(j.autoRouteKey),m=rows[j.sourceId],mime=j.representation==="NATIVE_TEXT"?"text/plain":j.representation==="NATIVE_DOCX"?"application/vnd.openxmlformats-officedocument.wordprocessingml.document":m?.mime,binary=v6ExactBinaryType59(j.representation,mime);
  if(!r||!m||j.autoRouteRevision!==routes.revision||m.version!==j.sourceVersion||m.name!==j.sourceName||!(binary||["RAW","NATIVE_TEXT"].includes(j.representation)&&textMimes.has(mime))||typeof j.autoPath!=="string")return out;
  const ancestors=[],seen=new Set([m.id]);let id=m.parents?.[0];while(id!==root){if(!id||seen.has(id)||seen.size>32)return out;seen.add(id);const a=rows[id];if(!a||a.mime!=="application/vnd.google-apps.folder"||a.parents?.length!==1)return out;ancestors.push(a);id=a.parents[0];}
  const matchesSource=x=>x.kind==="file"?x.sourceId===m.id:ancestors.some((a,n)=>a.id===x.sourceId&&(x.descendants||n===0));
  if(denies.some(matchesSource))return out;
  const candidate={sourceId:j.sourceId,sourceVersion:j.sourceVersion,path:j.autoPath,representation:j.representation,mime,...(j.representation==="RAW"&&m.originMeta?.size!==undefined?{bytes:Number(m.originMeta.size)}:{})};
  const matches=(byScope.get(r.key)||[]).filter(x=>matchesSource(x)&&x.representations.includes(j.representation)&&x.mimes.includes(mime)&&j.autoPath.startsWith(x.destinationPrefix+"/")&&(j.representation!=="RAW"||m.originMeta?.size===undefined||Number(m.originMeta.size)<=x.maxBytes)&&(binary?!!v6ExactBinaryReview59(x,candidate,true):x.automaticTextScreeningApproved===true));
  if(matches.length!==1)return out;
  // More broadly overlapping legacy scope grants must not accidentally
  // select a competing authority; final grant also independently rejects it.
  const possible=policy.rules.filter(x=>x.effect==="allow"&&matchesSource(x)&&x.projectId===r.projectId&&x.lineId===r.lineId&&x.routeKey===r.key&&x.representations.includes(j.representation)&&x.mimes.includes(mime)&&j.autoPath.startsWith(x.destinationPrefix+"/"));
  if(possible.length!==1)return out;
  return {...out,publicPlacementRequested:true,publicScopeRevision:seal.revision,publicScopeDigest:seal.digest};
 });
}

function v6RuntimeSelectJob(jobs,old,digest){
 const key=j=>JSON.stringify(j.lane==="DRIVE"?[j.sourceId,j.representation]:j.lane==="GITHUB_READING"?j.indexFolder!==undefined?["INDEX",j.indexFolder]:["SOURCE",j.sourcePath]:[j.path]),byKey=new Map();
 for(const j of jobs){const k=key(j);if(byKey.has(k))throw Error("V6_RUNTIME_JOB_DUPLICATE");byKey.set(k,j);}
 const keys=[...byKey.keys()].sort();if(!keys.length)return null;
 const previous=old&&old.digest===digest&&typeof old.lastKey==="string"?old.lastKey:null;
 const k=keys.find(x=>previous===null||x>previous)||keys[0];
 return {job:byKey.get(k),lastKey:k};
}

function v6RuntimeExcludedIds(b,inv,props){
 const e=new Set([b.transfer.folderId,b.transfer.journalFolderId,b.placement.mirrorId,b.placement.journalFolderId,inv.folderId]);
 for(const prop of ["NOVEL_V6_RUNTIME_JOBS_BINDING","NOVEL_V6_GITHUB_READING_BINDING","NOVEL_V6_SCOPE_POLICY_BINDING","NOVEL_V6_ROUTE_TABLE_BINDING","NOVEL_V6_LEGACY_INDEX_BINDING","NOVEL_V6_SHARED_PRESERVATION_CONTROL_BINDING","NOVEL_V6_SYNTHETIC_FIXTURE_BINDING"]){const v=JSON.parse(props.getProperty(prop)||"null");if(v)for(const k of [v.fileId,v.folderId,v.controlFolderId])if(k)e.add(k);}
 // The base control properties stay pinned to the installer. Active controls
 // live at different immutable IDs, which must also be excluded by identity
 // even if a control is moved outside its original managed folder.
 const active=props.getProperty(V6_PRIVATE_CONTROL_ACTIVE);
 if(active){
  for(const name of ["NOVEL_V6_ROUTE_TABLE_BINDING","NOVEL_V6_RUNTIME_JOBS_BINDING"]){
   const w=v6EffectivePrivateControl(props,name,b.placement.writerId);
   if(!w.active||!w.current())throw Error("V6_RUNTIME_ACTIVE_CONTROL_CHANGED");
   for(const k of [w.binding.fileId,w.binding.folderId,w.binding.controlFolderId,...(w.active.refresh?.initialIds||[]),w.active.refresh?.carrierId])if(k)e.add(k);
  }
 }
 const carrier=JSON.parse(active||"null")?.reviewCarrier;if(carrier){if(carrier.digest!==V6_REVIEW46_PIN.digest||carrier.bytes!==V6_REVIEW46_PIN.bytes||!v6SharedFileId(carrier.folderId)||!v6SharedFileId(carrier.fileId))throw Error("V6_REVIEW_CARRIER_EXCLUSION");e.add(carrier.folderId);e.add(carrier.fileId);}
 for(const v of [inv.v6NativeBinding,inv.v6NativeEvidenceBinding,inv.v6ReadingBinding])if(v)for(const k of [v.folderId,v.journalFolderId])if(k)e.add(k);
 return [...e];
}

function v6MirrorScopeResolver(policy,maxBytes){
 const safe=p=>typeof p==="string"&&p.length<=1800&&p.startsWith("小說/")&&p.split("/").length>=3&&p.split("/").every(s=>s&&s!=="."&&s!==".."&&!s.startsWith(".")&&!/[\\\u0000-\u001f\u007f]/.test(s))&&!/(?:^|\/)(?:AGENTS\.md|tools|99_歷史版本|歷史版本[^/]*|待審原件|核驗清冊|[^/]*衍生閱讀[^/]*)(?:\/|$)/i.test(p)&&!/(?:secret|credential|token|password|私密|密碼|金鑰|_GitHub版本_[a-f0-9]{40})/i.test(p);
 const mimes={txt:"text/plain",md:"text/markdown",markdown:"text/markdown",json:"application/json",csv:"text/csv",tsv:"text/tab-separated-values",pdf:"application/pdf",png:"image/png",jpg:"image/jpeg",jpeg:"image/jpeg",webp:"image/webp",gif:"image/gif",docx:"application/vnd.openxmlformats-officedocument.wordprocessingml.document",xlsx:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",pptx:"application/vnd.openxmlformats-officedocument.presentationml.presentation",zip:"application/zip"};
 if(!Array.isArray(policy)||policy.length>1000||!Number.isSafeInteger(maxBytes)||maxBytes<1||maxBytes>20*1024*1024)throw Error("V6_AUTO_MIRROR_POLICY");
 const seen=new Set(),exactRaw=new Map();
 for(const p of policy){
  if(!p||typeof p.prefix!=="string"||!safe(p.prefix+"/x.txt")||p.prefix.endsWith("/")||seen.has(p.prefix)||p.privateMirrorApproved!==true||typeof p.versionArchiveApproved!=="boolean"||!Array.isArray(p.extensions)||!p.extensions.length||new Set(p.extensions).size!==p.extensions.length||p.extensions.some(e=>!Object.prototype.hasOwnProperty.call(mimes,e)))throw Error("V6_AUTO_MIRROR_SCOPE");
  if(p.preparedReview!==undefined&&p.preparedReview!==true||p.excludePaths!==undefined&&(!Array.isArray(p.excludePaths)||p.excludePaths.length>1000||new Set(p.excludePaths).size!==p.excludePaths.length||p.excludePaths.some(x=>!safe(x)||!x.startsWith(p.prefix+"/"))))throw Error("V6_AUTO_MIRROR_EXCLUSIONS");
  if(p.exactRaw!==undefined){
   if(p.preparedReview!==true||!Array.isArray(p.exactRaw)||p.exactRaw.length>1000)throw Error("V6_AUTO_MIRROR_EXACT_RAW");
   for(const r of p.exactRaw){
    if(!r||Object.keys(r).sort().join(",")!=="blob,bytes,path"||!safe(r.path)||!r.path.startsWith(p.prefix+"/")||!/[.](?:svg|mjs|js|py|ps1|sha256|jsonl|html)$/i.test(r.path)||!/[a-f0-9]{40}/.test(r.blob||"")||!(/^[a-f0-9]{40}$/).test(r.blob)||!Number.isSafeInteger(r.bytes)||r.bytes<0||r.bytes>maxBytes||exactRaw.has(r.path)||p.excludePaths?.includes(r.path))throw Error("V6_AUTO_MIRROR_EXACT_RAW");
    exactRaw.set(r.path,{scope:p,row:r});
   }
  }
  seen.add(p.prefix);
 }
 return function(path,entry){
 if(!safe(path)||!entry||entry.path!==path||entry.type!=="blob"||!["100644","100755"].includes(entry.mode)||!/^[a-f0-9]{40}$/.test(entry.sha||"")||!Number.isSafeInteger(entry.size)||entry.size<0||entry.size>maxBytes)return null;
 const ext=path.split(".").pop().toLowerCase(),special=exactRaw.get(path),matches=policy.filter(p=>path.startsWith(p.prefix+"/")&&(p.extensions.includes(ext)||special?.scope===p));
 if(matches.length!==1)return null;
 if(special&&(special.row.blob!==entry.sha||special.row.bytes!==entry.size))return null;
 const scope=matches[0];if(scope.excludePaths?.includes(path)||scope.preparedReview===true&&/(?:^|\/)05_Gemini_最新版閱讀分卷(?:\/|$)|(?:^|\/)00_完整文字下載分冊\/[^/]+\.zip$|(?:^|\/)逐輪原文\/.*\/automation[^/]*\.json$|(?:^|\/)圖鑑V3機器索引\.json$/i.test(path))return null;
 return {lane:"MIRROR",path,mime:special?"application/octet-stream":mimes[ext],privateMirrorApproved:true,versionArchiveApproved:matches[0].versionArchiveApproved,autoMirrorPrefix:matches[0].prefix,autoMirrorBlob:entry.sha,autoMirrorSize:entry.size};
 };
}
function v6MirrorScopeJob(path,policy,maxBytes,entry){return v6MirrorScopeResolver(policy,maxBytes)(path,entry);}

function v6AutomaticMirrorJobs(tree,policy,maxBytes){
 if(!tree||tree.truncated!==false||!Array.isArray(tree.tree)||tree.tree.length>100000)throw Error("V6_AUTO_MIRROR_TREE_INCOMPLETE");
 const jobs=[],paths=new Set(),resolve=v6MirrorScopeResolver(policy,maxBytes);let held=0;
 for(const e of tree.tree){
  if(!e||typeof e.path!=="string"||paths.has(e.path))throw Error("V6_AUTO_MIRROR_TREE_ENTRY");
  paths.add(e.path);if(e.type==="tree")continue;
  if(!e.path.startsWith("小說/"))continue;
  const j=resolve(e.path,e);
  if(j)jobs.push(j);else held++;
 }
 return {jobs,held,coverage:"PINNED_GIT_TREE"};
}

function testV6AutomaticJobs(){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},fail=f=>{try{f();return false}catch(e){return true}},folder=(id,name,parent)=>({id,name,mime:"application/vnd.google-apps.folder",version:"1",parents:[parent],epoch:"e"}),source=(id,name,parent="src",version="1")=>({id,name,mime:"text/plain",version,parents:[parent],epoch:"e",originMeta:{ownedByMe:true,shared:false,trashed:false,tags:{}}});
 const routes={schema:1,revision:1,rules:[{key:"r",kind:"folder",sourceId:"src",parentId:"root",sourceName:"Gemini",destination:"小說/Test/01_章節/GEMINI_120章起",layout:"chapter",format:"auto",reviewed:true,projectId:"p",lineId:"l",edition:"parallel",firstChapter:120}]},rows={mirror:folder("mirror","小說","root"),src:folder("src","Gemini","root"),doc:source("doc","121_章.txt")},ledger={scope:"user",phase:"LIVE",complete:true,rows,epoch:"e",revision:1},snapshot={ledger,binding:{rootId:"root",mirrorId:"mirror",anchor:[{id:"mirror",name:"小說"}]},observed:{inventoryRevision:1,epoch:"e",sharedRosterEmpty:true},artifactView:null},policy=[{routeKey:"r",routeRevision:1,privateApproved:true,publicPlacementRequested:false,representations:["RAW"]}];
 const plan=(s=snapshot,p=policy,ex=[])=>v6AutomaticDriveJobs(createRuleCore(),createV6FormatPolicy(),s,routes,p,ex);
 let p=plan();ok("reviewed folder yields automatic work without per-file jobs",p.jobs.length===1&&p.jobs[0].autoPath.endsWith("121_章_Gemini版.txt")&&!p.jobs[0].publicPlacementRequested);
 let newer={...snapshot,ledger:{...ledger,rows:{...rows,doc:source("doc","121_章.txt","src","2"),next:source("next","122_次章.txt")}}};
 p=plan(newer);ok("new source and new version discovered",p.jobs.length===2&&p.jobs.find(x=>x.sourceId==="doc").sourceVersion==="2");
 ok("no scope no transfer",plan(snapshot,[]).jobs.length===0);
 ok("route revision changes require renewed scope",fail(()=>plan(snapshot,[{...policy[0],routeRevision:2}])));
 ok("incomplete inventory not treated as full",fail(()=>plan({...snapshot,ledger:{...ledger,complete:false}})));
 ok("new shared drive holds automatic source authority",fail(()=>plan({...snapshot,observed:{...snapshot.observed,sharedRosterEmpty:false}})));
 ok("private control ancestor excluded",plan(snapshot,policy,["src"]).jobs.length===0);
 const bind={transfer:{folderId:"raw",journalFolderId:"tj"},placement:{writerId:"writer",mirrorId:"mirror",journalFolderId:"pj"}},inv={folderId:"inventory"};
 const baseR={folderId:"control",fileId:"oldroute"},baseJ={folderId:"control",fileId:"oldjobs"};
 const activeRoute={writerId:"writer",folderId:"newfolder",controlFolderId:"newfolder",fileId:"newroute",bytes:20,digest:"a".repeat(64),ownerApproved:true};
 const activeJobs={...activeRoute,fileId:"newjobs"};delete activeJobs.controlFolderId;
 const active={schema:1,writerId:"writer",rootId:"root",setupPin:"b".repeat(64),parentFolderId:"control",route:activeRoute,jobs:activeJobs,routeSeal:{writerId:"writer",fileId:"newroute",controlFolderId:"newfolder",revision:2,digest:activeRoute.digest},publicWritesAuthorized:false};
 const pending={schema:1,next:3,setupPin:active.setupPin,ids:["newfolder","newroute","newjobs"]},propsMap=new Map([["NOVEL_V6_ROUTE_TABLE_BINDING",JSON.stringify(baseR)],["NOVEL_V6_RUNTIME_JOBS_BINDING",JSON.stringify(baseJ)],[V6_PRIVATE_CONTROL_ACTIVE,JSON.stringify(active)],[V6_PRIVATE_CONTROL_PENDING,JSON.stringify(pending)]]),props={getProperty:k=>propsMap.get(k)||null};
 const denied=v6RuntimeExcludedIds(bind,inv,props);
 ok("both base and current immutable control IDs are excluded",["control","oldroute","oldjobs","newfolder","newroute","newjobs"].every(k=>denied.includes(k))&&!denied.includes("root"));
 const moved={...snapshot,ledger:{...ledger,rows:{...rows,doc:source("newroute","121_章.txt")}}};delete moved.ledger.rows.doc;moved.ledger.rows.newroute=source("newroute","121_章.txt");
 ok("even a moved active control cannot enter automatic transfer",plan(moved,policy,denied).jobs.length===0);
 propsMap.set(V6_PRIVATE_CONTROL_PENDING,JSON.stringify({...pending,next:2}));
 ok("unverified active control receipt fails closed",fail(()=>v6RuntimeExcludedIds(bind,inv,props)));
 propsMap.delete(V6_PRIVATE_CONTROL_ACTIVE);propsMap.delete(V6_PRIVATE_CONTROL_PENDING);
 ok("baseline-only control exclusion still supported",v6RuntimeExcludedIds(bind,inv,props).includes("oldroute")&&!v6RuntimeExcludedIds(bind,inv,props).includes("newroute"));
 ok("managed artifact cannot enter work",plan({...snapshot,ledger:{...ledger,rows:{...rows,doc:{...rows.doc,originMeta:{...rows.doc.originMeta,tags:{novelV6Writer:"writer"}}}}}}).jobs.length===0);
 ok("same chapter collision held",plan({...snapshot,ledger:{...ledger,rows:{...rows,other:source("other","121_另一章.txt")}}}).jobs.length===0);
 const d="a".repeat(64),first=v6RuntimeSelectJob(p.jobs,null,d),second=v6RuntimeSelectJob([...p.jobs,sourceJob("aaa")],{digest:d,lastKey:first.lastKey},d);
 function sourceJob(id){return {lane:"DRIVE",sourceId:id,representation:"RAW"};}
 ok("stable cursor not shifted by insertion before current key",second.job.sourceId==="next");
 ok("duplicate jobs rejected",fail(()=>v6RuntimeSelectJob([sourceJob("a"),sourceJob("a")],null,d)));
 const readingJobs=[{lane:"GITHUB_READING",indexFolder:"小說/Test"},{lane:"GITHUB_READING",indexFolder:"小說/Other"},{lane:"GITHUB_READING",sourcePath:"小說/Test/a.txt"}],readFirst=v6RuntimeSelectJob(readingJobs,null,d),readSecond=v6RuntimeSelectJob(readingJobs,{digest:d,lastKey:readFirst.lastKey},d);
 ok("separate catalog jobs have distinct stable cursor keys",readFirst.job.indexFolder!==readSecond.job.indexFolder&&readFirst.job.indexFolder&&readSecond.job.indexFolder);
 const m=[{prefix:"小說/Test",privateMirrorApproved:true,versionArchiveApproved:true,extensions:["txt","png"]}],blob=(path)=>({path,type:"blob",mode:"100644",sha:"a".repeat(40),size:3}),tree={truncated:false,tree:[blob("小說/Test/原稿.txt"),blob("小說/Test/圖.png"),blob("小說/Test/衍生閱讀/原稿.txt.md"),blob("小說/Test/99_歷史版本/舊.txt"),blob("小說/Test/secret.txt"),blob("小說/Other/原稿.txt")]};
 const mp=v6AutomaticMirrorJobs(tree,m,1024);
 ok("independent Git tree includes only approved ordinary source types",mp.jobs.length===2&&mp.held===4&&mp.jobs.find(x=>x.path.endsWith(".png")).mime==="image/png");
 ok("truncated tree never treated as complete",fail(()=>v6AutomaticMirrorJobs({...tree,truncated:true},m,1024)));
 ok("overlapping scope held",v6MirrorScopeJob("小說/Test/子/原稿.txt",[...m,{...m[0],prefix:"小說/Test/子"}],1024,blob("小說/Test/子/原稿.txt"))===null);
 ok("symlinks and oversized blobs held",v6MirrorScopeJob("小說/Test/原稿.txt",m,2,tree.tree[0])===null&&v6MirrorScopeJob("小說/Test/原稿.txt",m,1024,{...tree.tree[0],mode:"120000"})===null);
 return out;
}

/* Persistent scheduling hints, not authority or live audit evidence.
 * Caller holds the owner-only private-store lock throughout each operation.
 * Drive is independently discovered on each pass. Mirror may reuse a
 * sealed, complete pinned-tree plan; each transfer still revalidates live Git.
 */
function buildV6WorkIndex(S,io,b,lane,reservation=null){
 if(!["DRIVE","MIRROR"].includes(lane)||!b||!b.writerId||!b.rootId||!b.journalFolderId)throw Error("V6_WORK_INDEX_BINDING");
 const scope="v6_work_index_"+lane.toLowerCase(),sealScope=scope+"_binding",hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),blob=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x),version=x=>typeof x==="string"&&/^[0-9]{1,40}$/.test(x);
 const hash=x=>{const h=io.digest(S.canonical(x));if(!hex(h))throw Error("V6_WORK_INDEX_DIGEST");return h;};
 const seal=hash([b.writerId,b.rootId,b.journalFolderId,lane]),store=S.build({...io,lock:fn=>fn()},scope);
 if(reservation&&(lane!=="DRIVE"||["read","write","clear"].some(k=>typeof reservation[k]!=="function")))throw Error("V6_WORK_RESERVATION_CONFIG");
 const key=j=>hash(lane==="DRIVE"?[j.sourceId,j.representation]:[j.path]);
 const fp=(j,d,revision,pub)=>hash([d,revision,pub,j]);
 const order=(a,z)=>a.due-z.due||(a.key<z.key?-1:a.key>z.key?1:0);
 function checked(h){
  if(!h||h.state.binding!==seal||io.head(sealScope)?.digest!==seal||!Number.isSafeInteger(h.state.dispatches)||h.state.dispatches<0)throw Error("V6_WORK_INDEX_POINTER_OR_SEAL");
  return h;
 }
 function select(jobs,digest,revision,pub,now,attempt,initialize,cacheRequest=null,excludedAttempts=null){
  if(!Array.isArray(jobs)||jobs.length>100000||!hex(digest)||!Number.isSafeInteger(revision)||revision<1||typeof pub!=="boolean"||!Number.isSafeInteger(now)||now<0||typeof attempt!=="string"||!attempt)throw Error("V6_WORK_INDEX_INPUT");
  if(excludedAttempts!==null&&(!(excludedAttempts instanceof Set)||excludedAttempts.size>4||[...excludedAttempts].some(k=>!hex(k))))throw Error('V6_WORK_BATCH_EXCLUSIONS');
  const h=store.load(),prior=io.head(sealScope);
  if(reservation){
   const pending=reservation.read();
   if(pending){
    if(pending.seal!==seal||!hex(pending.key)||!hex(pending.fingerprint)||typeof pending.attempt!=="string"||!Number.isSafeInteger(pending.until))throw Error("V6_WORK_RESERVATION_INVALID");
    if(pending.until>now)throw Error("V6_WORK_RESERVATION_ACTIVE");
    reservation.clear();
   }
  }
  if(h||prior)checked(h);
  else if(initialize!==true)throw Error("V6_WORK_INDEX_INITIALIZATION_REQUIRED");
  let cache=null,cacheHit=false;
  if(cacheRequest){
   if(lane!=="MIRROR"||!blob(cacheRequest.head)||!Number.isSafeInteger(cacheRequest.maxBytes)||cacheRequest.maxBytes<1||typeof cacheRequest.discover!=="function")throw Error("V6_WORK_INDEX_CACHE_INPUT");
   const pin=hash(["MIRROR_DISCOVERY_V1",cacheRequest.head,cacheRequest.maxBytes,digest,revision,pub]);
   const previous=h?.state.cache;
   if(previous?.pin===pin&&Number.isSafeInteger(previous.checkedAt)&&now>=previous.checkedAt&&now-previous.checkedAt<6*60*60*1000){
    const saved=Object.values(h.state.rows);
    if(saved.length!==previous.count||saved.some(r=>!r.job||key(r.job)!==r.key||fp(r.job,digest,revision,pub)!==r.fingerprint))throw Error("V6_WORK_INDEX_CACHE_INTEGRITY");
    jobs=saved.map(r=>r.job);cache=previous;cacheHit=true;
   }else{
    const plan=cacheRequest.discover();
    if(!plan||!Array.isArray(plan.jobs)||!plan.reviews||!Number.isSafeInteger(plan.reviews.MIRROR_SCOPE_OR_FORMAT_REVIEW)||plan.reviews.MIRROR_SCOPE_OR_FORMAT_REVIEW<0)throw Error("V6_WORK_INDEX_DISCOVERY");
    jobs=plan.jobs;cache={pin,checkedAt:now,count:jobs.length,reviews:{MIRROR_SCOPE_OR_FORMAT_REVIEW:plan.reviews.MIRROR_SCOPE_OR_FORMAT_REVIEW}};
   }
  }
  if(jobs.length>100000)throw Error("V6_AUTO_JOB_LIMIT");
  const by=new Map();
  for(const j of jobs){
   if(!j||j.lane!==lane||lane==="DRIVE"&&(!j.sourceId||!j.representation)||lane==="MIRROR"&&!j.path)throw Error("V6_WORK_INDEX_JOB");
   const k=key(j);if(by.has(k))throw Error("V6_RUNTIME_JOB_DUPLICATE");by.set(k,{job:j,fingerprint:fp(j,digest,revision,pub)});
  }
  const old=h?h.state.rows:Object.create(null),rows=Object.create(null),changed=new Set(),dispatches=h?h.state.dispatches:0;
  for(const [k,v] of by){
   const p=old[k];
   if(p&&p.fingerprint===v.fingerprint){
    if(p.key!==k||!Number.isSafeInteger(p.due)||!Number.isSafeInteger(p.priority)||p.priority<0||p.priority>3||!Number.isSafeInteger(p.attempts)||p.attempts<0||!["NEW","BACKLOG","ATTEMPT_PENDING","REVIEW","LAST_VERIFIED","EXPLICIT_RECHECK"].includes(p.status))throw Error("V6_WORK_INDEX_ROW");
    rows[k]=p;
   }else{rows[k]={key:k,fingerprint:v.fingerprint,priority:h?0:1,due:now,attempts:0,status:h?"NEW":"BACKLOG",attempt:null,evidence:null};changed.add(k);}
   if(cache&&!rows[k].job){rows[k]={...rows[k],job:v.job};changed.add(k);}
   else if(!cache&&rows[k].job){rows[k]={...rows[k]};delete rows[k].job;changed.add(k);}
  }
  for(const k of Object.keys(old))if(!by.has(k))changed.add(k);
  const due=Object.values(rows).filter(r=>r.due<=now);
  // Every fourth dispatch services the oldest eligible non-new item if any.
  const eligible=excludedAttempts?due.filter(r=>!excludedAttempts.has(r.key)):due;
  const fair=dispatches%4===3&&eligible.some(r=>r.priority!==0);
  const picked=(fair?eligible.filter(r=>r.priority!==0).sort(order):eligible.sort((a,z)=>a.priority-z.priority||order(a,z)))[0]||null;
  // A Drive checkpoint written before placement would itself appear in
  // the user changes feed. Reconcile separately; dispatch on the next fresh
  // inventory. Reserve the actual attempt only in small Script Properties.
  const refreshed=!!reservation&&(!h||changed.size>0);
  const selected=refreshed?null:picked;
  if(selected&&!reservation){rows[selected.key]={...selected,priority:2,due:now+10*60*1000,attempts:selected.attempts+1,status:"ATTEMPT_PENDING",attempt};changed.add(selected.key);}
  if(!h){
   store.transaction(null,()=>({schema:1,scope,revision:0,binding:seal,dispatches:selected?1:0,cache,rows,receipts:{}}));
   io.setHead(sealScope,{digest:seal});checked(store.loadHeader());
  }else if(changed.size||S.canonical(h.state.cache||null)!==S.canonical(cache)){
   store.transactionKeys(h.state.revision,[...changed],state=>{
    for(const k of changed){if(rows[k])state.rows[k]=rows[k];else delete state.rows[k];}
    state.dispatches+=selected&&!reservation?1:0;state.cache=cache;state.revision++;return state;
   });
  }
  if(selected&&reservation)reservation.write({seal,key:selected.key,fingerprint:selected.fingerprint,attempt,until:now+10*60*1000});
  const stats={candidates:by.size,due:due.length,newOrChanged:Object.values(rows).filter(x=>x.priority===0).length,lastVerified:Object.values(rows).filter(x=>x.status==="LAST_VERIFIED").length,cacheHit};
  return selected?{job:by.get(selected.key).job,key:selected.key,fingerprint:selected.fingerprint,attempt,stats,reviews:cache?.reviews}: {job:null,stats,reviews:cache?.reviews,refreshed};
 }
 function outcome(job,result,pub){
  const status=result?.status,s=result?.stage,p=result?.auditProof;
  if(lane==="DRIVE"&&job.autoRouteKey!==undefined&&s?.status==="PRIVATE_VERIFIED"&&s.currentSourceVerified===true&&s.authority==="PRIVATE_STAGE_ONLY"&&s.sourceId===job.sourceId&&s.sourceVersion===job.sourceVersion&&s.representation===job.representation&&s.proposedPath===job.autoPath&&hex(s.sha256)&&version(s.destinationVersion)&&typeof s.objectId==="string"&&s.objectId&&Number.isSafeInteger(s.bytes)&&s.bytes>=0){
   const base={sourceVersion:s.sourceVersion,sha256:s.sha256,bytes:s.bytes,objectId:s.objectId,destinationVersion:s.destinationVersion};
   if(job.publicPlacementRequested===false&&status==="PRIVATE_VERIFIED_PLACEMENT_PENDING")return {kind:"PRIVATE_STAGE_LAST_VERIFIED",...base};
   if(pub&&job.publicPlacementRequested===true&&status==="REPRESENTATION_AT_ROUTE"&&p?.readbackVerified===true&&p.sourceId===job.sourceId&&p.version===job.sourceVersion&&p.representation===job.representation&&p.path===job.autoPath&&p.sha256===s.sha256&&p.bytes===s.bytes&&blob(p.blob)&&blob(p.gitCommit))return {kind:"PUBLIC_ROUTE_LAST_VERIFIED",...base,blob:p.blob,commit:p.gitCommit};
  }
  if(lane==="MIRROR"&&job.autoMirrorBlob!==undefined&&status==="REPRESENTATION_AT_ROUTE"&&p?.readbackVerified===true&&p.representation==="DIRECT"&&p.path===job.path&&p.blob===job.autoMirrorBlob&&p.bytes===job.autoMirrorSize&&version(p.version)&&typeof p.sourceId==="string"&&p.sourceId){
   const r=result.placement?.receipt;
   if(r?.destinationReadbackVerified===true&&r.destinationLocationVerified===true&&r.id===p.sourceId&&r.version===p.version&&r.path===p.path&&r.blob===p.blob&&r.bytes===p.bytes&&hex(r.sha256))return {kind:"MIRROR_ROUTE_LAST_VERIFIED",blob:p.blob,bytes:p.bytes,sha256:r.sha256,objectId:p.sourceId,destinationVersion:p.version};
  }
  return null;
 }
 function finish(selection,result,pub,now){
  if(!selection?.job||!hex(selection.key)||!Number.isSafeInteger(now)||now<0)throw Error("V6_WORK_INDEX_FINISH");
  const h=checked(store.loadHeader()),x=store.loadKeys([selection.key]),row=x.state.rows[selection.key];
  const pending=reservation?reservation.read():row;
  if(x.state.revision!==h.state.revision||!row||row.fingerprint!==selection.fingerprint||!pending||pending.attempt!==selection.attempt||reservation&&(pending.seal!==seal||pending.key!==selection.key||pending.fingerprint!==selection.fingerprint)||!reservation&&row.status!=="ATTEMPT_PENDING"||key(selection.job)!==selection.key)throw Error("V6_WORK_INDEX_STALE_ATTEMPT");
  const attempts=row.attempts+(reservation?1:0),evidence=outcome(selection.job,result,pub),explicit=selection.job.autoRouteKey===undefined&&selection.job.autoMirrorBlob===undefined;
  const readingRetry=lane==="DRIVE"&&result?.routeReading?.attempted===true&&result.routeReading.bytesVerified!==true;
  const next={...row,status:evidence?"LAST_VERIFIED":explicit?"EXPLICIT_RECHECK":"REVIEW",priority:evidence?3:2,due:now+(evidence?(readingRetry?60*60*1000:24*60*60*1000):explicit?15*60*1000:Math.min(60*60*1000,5*60*1000*2**Math.min(attempts,4))),attempt:null,attempts:evidence?0:attempts,evidence:evidence||null};
  // A provider cooldown remains a lane-wide concern; never bypass a supplied deadline.
  if(Number.isSafeInteger(result?.retryAt)&&result.retryAt>next.due)next.due=result.retryAt;
  store.transactionKeys(h.state.revision,[selection.key],state=>{state.rows[selection.key]=next;if(reservation)state.dispatches++;state.revision++;return state;});
  if(reservation)reservation.clear();
  return {status:next.status,nextDue:next.due};
 }
 return {select:(...args)=>store.withPinnedManifest(()=>select(...args)),finish:(...args)=>store.withPinnedManifest(()=>finish(...args))};
}

function testV6WorkIndex(S){
 const out=[],ok=(n,x)=>{if(!x)throw Error(n);out.push(n)},fails=fn=>{try{fn();return false}catch(e){return true}};
 // Deterministic mock digest, not cryptographic evidence.
 const digest=s=>{let a=2166136261,b=5381;for(let i=0;i<s.length;i++){a=Math.imul(a^s.charCodeAt(i),16777619);b=Math.imul(b,33)^s.charCodeAt(i);}return ((a>>>0).toString(16).padStart(8,"0")+(b>>>0).toString(16).padStart(8,"0")).repeat(4);};
 const D="a".repeat(64),B="b".repeat(40),bind={writerId:"writer",rootId:"root",journalFolderId:"journal"};
 function fixture(lane="DRIVE",twoPhase=false){
  const heads=new Map(),objects=new Map();let seq=0,attempt=0,pending=null;
  const reservation=twoPhase?{read:()=>pending,write:v=>{pending=JSON.parse(JSON.stringify(v));},clear:()=>{pending=null;}}:null;
  const io={digest,lock:f=>f(),head:k=>heads.get(k)||null,setHead:(k,v)=>heads.set(k,v),put:(k,v)=>{const id="o"+(++seq);objects.set(id,v);return id;},get:k=>objects.get(k)};
  const open=()=>buildV6WorkIndex(S,io,bind,lane,reservation);
  return {heads,objects,open,select:(jobs,now=1000,d=D,rev=1,pub=false,init=true,cache=null)=>open().select(jobs,d,rev,pub,now,"attempt"+(++attempt),init,cache),finish:(s,r,pub=false,now=1001)=>open().finish(s,r,pub,now)};
 }
 const job=(id,v="1",pub=false)=>({lane:"DRIVE",sourceId:id,sourceVersion:v,representation:"RAW",autoRouteKey:"r",autoPath:"小說/Test/"+id+".txt",publicPlacementRequested:pub});
 const receipt=j=>({status:"PRIVATE_VERIFIED_PLACEMENT_PENDING",stage:{status:"PRIVATE_VERIFIED",currentSourceVerified:true,authority:"PRIVATE_STAGE_ONLY",sourceId:j.sourceId,sourceVersion:j.sourceVersion,representation:j.representation,proposedPath:j.autoPath,sha256:D,bytes:3,objectId:"obj",destinationVersion:"1"}});
 let f=fixture(),jobs=Array.from({length:5276},(_,i)=>job("old"+i)),p=f.select(jobs);
 ok("5276 initial jobs recorded as backlog",p.stats.candidates===5276&&p.stats.newOrChanged===0);
 f.finish(p,receipt(p.job));
 let n=f.select([...jobs,job("newchapter")],1002);ok("new chapter ahead of thousands of old jobs",n.job.sourceId==="newchapter");
 f.finish(n,receipt(n.job),false,1003);
 let changed=jobs.map(j=>j.sourceId===p.job.sourceId?job(j.sourceId,"2"):j),q=f.select([...changed,job("newchapter")],1004);
 ok("changed source version preempts backlog",q.job.sourceId===p.job.sourceId&&q.job.sourceVersion==="2");
 f.finish(q,receipt(q.job),false,1005);
 let fair=f.select([...changed,job("newchapter"),job("latest")],1006);ok("fourth dispatch prevents backlog starvation",fair.job.sourceId!=="latest");
 f=fixture();let j=job("a");p=f.select([j]);ok("private exact stage recorded",f.finish(p,receipt(j)).status==="LAST_VERIFIED");
 ok("verified work not immediately repeated",f.select([j],1002).job===null);
 ok("verified work periodically rechecked",f.select([j],86401002).job.sourceId==="a");
 f=fixture();p=f.select([j]);ok("crashed dispatch retained across invocation",f.select([j],1001).job===null&&f.select([j],601001).job.sourceId==="a");
 ok("stale attempt cannot finish newer claim",fails(()=>f.finish(p,receipt(j))));
 f=fixture();p=f.select([j]);ok("wrong version never considered completed",f.finish(p,receipt(job("a","2"))).status==="REVIEW");
 f=fixture();j=job("a","1",true);p=f.select([j]);ok("disabled publication not complete",f.finish(p,receipt(j)).status==="REVIEW");
 f=fixture();p=f.select([j],1000,D,1,true);let rr=receipt(j);rr.status="REPRESENTATION_AT_ROUTE";rr.auditProof={sourceId:"a",version:"1",representation:"RAW",path:j.autoPath,sha256:D,bytes:3,blob:B,gitCommit:B,readbackVerified:true};
 ok("public route needs matching proof",f.finish(p,rr,true).status==="LAST_VERIFIED");
 ok("policy change invalidates scheduling hint",f.select([j],1002,"c".repeat(64),2,true).job.sourceId==="a");
 f=fixture();p=f.select([job("a")]);f.finish(p,receipt(p.job));ok("removed scope stops queued dispatch",f.select([],1002).job===null);
 f=fixture();ok("initialization explicit",fails(()=>f.select([job("a")],1000,D,1,false,false)));
 f=fixture();p=f.select([job("a")]);f.heads.delete("v6_work_index_drive");ok("lost pointer fails closed",fails(()=>f.select([job("a")])));
 f=fixture();ok("duplicate keys rejected",fails(()=>f.select([job("a"),job("a","2")])));
 f=fixture("MIRROR");const m={lane:"MIRROR",path:"小說/Test/a.txt",autoMirrorBlob:B,autoMirrorSize:3};p=f.select([m]);
 const mr={status:"REPRESENTATION_AT_ROUTE",auditProof:{sourceId:"obj",version:"1",representation:"DIRECT",path:m.path,blob:B,bytes:3,readbackVerified:true},placement:{receipt:{id:"obj",version:"1",path:m.path,blob:B,bytes:3,sha256:D,destinationReadbackVerified:true,destinationLocationVerified:true}}};
 ok("mirror exact readback recorded",f.finish(p,mr).status==="LAST_VERIFIED");
 ok("new Git blob invalidates previous version",f.select([{...m,autoMirrorBlob:"c".repeat(40)}],1002).job.autoMirrorBlob!==B);
 f=fixture("MIRROR");p=f.select([m]);ok("adjacent version not route success",f.finish(p,{status:"GIT_VERSION_AT_ADJACENT_DRIVE_PATH"}).status==="REVIEW");
 f=fixture();const explicit={lane:"DRIVE",sourceId:"a",representation:"RAW"};p=f.select([explicit]);ok("unversioned explicit job not marked verified",f.finish(p,receipt(job("a"))).status==="EXPLICIT_RECHECK");
 f=fixture("MIRROR");let scans=0;const request={head:B,maxBytes:1024,discover:()=>{scans++;return {jobs:[m],reviews:{MIRROR_SCOPE_OR_FORMAT_REVIEW:2}};}};
 p=f.select([],1000,D,1,false,true,request);f.finish(p,mr);
 let cached=f.select([],1002,D,1,false,true,request);ok("unchanged pinned head and policy reuse persistent plan",scans===1&&cached.stats.cacheHit&&cached.job===null&&cached.reviews.MIRROR_SCOPE_OR_FORMAT_REVIEW===2);
 cached=f.select([],1003,D,1,false,true,{...request,head:"c".repeat(40)});ok("head change requires new complete discovery",scans===2&&!cached.stats.cacheHit);
 cached=f.select([],1004,"d".repeat(64),2,false,true,{...request,head:"c".repeat(40)});ok("policy change invalidates pinned plan",scans===3&&!cached.stats.cacheHit&&cached.job!==null);
 cached=f.select([],21601005,"d".repeat(64),2,false,true,{...request,head:"c".repeat(40)});ok("periodic discovery refresh even with unchanged head",scans===4&&!cached.stats.cacheHit);
 ok("discovery failure not replaced with stale plan",fails(()=>f.select([],21601006,D,1,false,true,{...request,discover:()=>{throw Error("truncated");}})));
 f=fixture("DRIVE",true);j=job("a");p=f.select([j]);ok("Drive reconciliation creates only index not transfer",p.refreshed===true&&p.job===null);
 const count=f.objects.size;p=f.select([j],1002);ok("Drive dispatch writes no new Drive checkpoint",p.job.sourceId==="a"&&f.objects.size===count);
 ok("active property reservation blocks duplicate dispatch",fails(()=>f.select([j],1003)));
 ok("Drive completion persisted after transfer",f.finish(p,receipt(j),false,1004).status==="LAST_VERIFIED"&&f.objects.size>count);
 p=f.select([job("a","2")],1005);ok("Drive version change reconciled before new attempt",p.refreshed&&p.job===null);
 p=f.select([job("a","2")],1006);const oldAttempt=p;ok("Drive interruption keeps retryable reservation",fails(()=>f.select([job("a","2")],1007)));
 p=f.select([job("a","2")],601007);ok("Drive expired reservation can retry, old completion rejected",p.job.sourceVersion==="2"&&fails(()=>f.finish(oldAttempt,receipt(oldAttempt.job),false,601008)));
 f=fixture("DRIVE",true);f.select([job("a")]);p=f.select([job("a")],1001);f.finish(p,receipt(p.job),false,1002);ok("Drive removed scope never dispatched",f.select([],1003).refreshed&&f.select([],1004).job===null);
 return out;
}

function testV6PinnedManifestSession(S){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},fails=f=>{try{f();return false}catch(e){return true}},digest=s=>{let h=2166136261;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8)},heads=new Map(),objects=new Map();let seq=0,reads=[];
 const io={digest,lock:f=>f(),head:k=>heads.get(k)||null,setHead:(k,v)=>heads.set(k,v),put:(k,v)=>{const id="o"+(++seq);objects.set(id,v);return id},get:k=>{reads.push(k);return objects.get(k)}};
 const scope="session",store=S.build(io,scope);store.transaction(null,()=>({schema:1,scope,revision:0,rows:{doc:{version:1}},receipts:{}}));const original=store.loadHeader(),manifest=original.ptr.id;
 reads=[];store.withPinnedManifest(()=>{store.loadHeader();store.loadKeys(["doc"]);store.loadKeys(["doc"]);store.loadHeader()});
 ok("one manifest read per lock session but selected shard reads are never cached",reads.filter(k=>k===manifest).length===1&&reads.length===3);
 reads=[];store.withPinnedManifest(()=>store.loadHeader());ok("next lock session rereads immutable manifest",reads.length===1&&reads[0]===manifest);
 store.withPinnedManifest(()=>{const x=store.loadHeader();x.manifest.shards[0]={id:"fake",sha256:"a".repeat(64)};ok("external header mutation cannot alter internal pinned manifest",S.canonical(store.loadHeader().manifest)===S.canonical(original.manifest));});
 const pointer=io.head(scope);ok("changed pointer during session fails closed",fails(()=>store.withPinnedManifest(()=>{store.loadHeader();io.setHead(scope,{id:"other",sha256:"a".repeat(64)});store.loadKeys(["doc"])})));io.setHead(scope,pointer);
 let ref=original.manifest.shards.find(r=>JSON.parse(objects.get(r.id)).rows.doc),raw=objects.get(ref.id);
 ok("tampered selected shard after earlier successful read is still rejected",fails(()=>store.withPinnedManifest(()=>{store.loadKeys(["doc"]);objects.set(ref.id,"bad");store.loadKeys(["doc"])})));objects.set(ref.id,raw);
 ok("nested sessions refused",fails(()=>store.withPinnedManifest(()=>store.withPinnedManifest(()=>{}))));
 store.withPinnedManifest(()=>{store.loadHeader();const r=store.transactionKeys(0,["doc"],state=>{state.rows.doc.version=2;state.revision++;return state;});reads=[];ok("own verified commit advances trusted session head",store.loadHeader().state.revision===1&&store.loadKeys(["doc"]).state.rows.doc.version===2&&reads.length===1&&io.head(scope).id===r.pointer.id);});
 const now=io.head(scope),nowRaw=objects.get(now.id);objects.set(now.id,"corrupt");ok("manifest corruption across locks cannot use old cached header",fails(()=>store.withPinnedManifest(()=>store.loadHeader())));objects.set(now.id,nowRaw);
 ok("session exception does not poison next invocation",store.withPinnedManifest(()=>store.loadKeys(["doc"]).state.rows.doc.version)===2);
 const raceIO={...io,get:id=>{const v=io.get(id);if(id!==now.id)io.setHead(scope,pointer);return v;}},race=S.build(raceIO,scope);
 ok("mid-shard external pointer replacement rejected at read completion",fails(()=>race.withPinnedManifest(()=>race.loadKeys(["doc"]))));io.setHead(scope,now);
 return out;
}
function testV6WorkBatch(S){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},fails=f=>{try{f();return false}catch(e){return true}},digest=s=>{let a=2166136261,b=5381;for(let i=0;i<s.length;i++){a=Math.imul(a^s.charCodeAt(i),16777619);b=Math.imul(b,33)^s.charCodeAt(i);}return((a>>>0).toString(16).padStart(8,"0")+(b>>>0).toString(16).padStart(8,"0")).repeat(4);},raw=[0,255,13,10,228,184,173],H=digest(JSON.stringify(raw)),D="a".repeat(64),G="b".repeat(40),C="c".repeat(40),mime="text/plain",b={writerId:"writer",rootId:"root",mirrorId:"mirror",journalFolderId:"placement",anchor:[{id:"mirror",name:"小說"}],allowInitialize:true},t={writerId:"writer",rootId:"root",folderId:"raw",journalFolderId:"transfer",scope:"PRIVATE_ISOLATED",approved:true,maxBytes:1024,allowInitialize:true};
 const path=id=>"小說/Test/"+id+".txt",folder=(id,name,parent)=>({id,name,parents:[parent],mime:"application/vnd.google-apps.folder",trashed:false,ownedByMe:true,shared:false,version:"1"});
 const makeJobs=lane=>Array.from({length:4},(_,i)=>lane==="DRIVE"?{lane,sourceId:"doc"+i,sourceVersion:"1",representation:"RAW",autoRouteKey:"r",autoPath:path("doc"+i),publicPlacementRequested:false,privateApproved:true}:{lane,path:path("doc"+i),mime,autoMirrorBlob:G,autoMirrorSize:raw.length,privateMirrorApproved:true});
 function fixture(lane){
  const f={now:1000,heads:new Map(),objects:new Map(),raws:new Map(),items:{mirror:folder("mirror","小說","root"),p:folder("p","Test","mirror")},data:{},seq:0,alloc:0,attempt:0,pending:null,locked:false,jobs:makeJobs(lane),active:true,approved:true,head:C,policy:D,privateWrites:0,mirrorWrites:0,publicWrites:0,discoveries:0,reserves:0,steps:0,selected:[],settled:[],controls:0,breakAfter:null,failWriteAt:null,failReserveAt:null,sourceChangeAt:null,revokedAt:null,staleHeadAt:null,finishBlockedAt:null,forceDue:false};
  f.sources=Object.fromEntries(makeJobs("DRIVE").map(j=>[j.sourceId,{id:j.sourceId,version:"1",name:j.sourceId+".txt",mime,parents:["src"],trashed:false,ownedByMe:true,shared:false,canDownload:true,size:String(raw.length)}]));
  const storage={digest,lock:fn=>{if(f.locked)throw Error("nested lock");f.locked=true;try{return fn();}finally{f.locked=false;}},head:k=>f.heads.get(k)||null,setHead:(k,v)=>f.heads.set(k,JSON.parse(JSON.stringify(v))),put:(scope,v)=>{const id="obj"+(++f.seq);f.objects.set(id,v);return id;},get:k=>f.objects.get(k)};
  const reservation=lane==="DRIVE"?{read:()=>f.pending,write:v=>{f.pending=JSON.parse(JSON.stringify(v))},clear:()=>{f.pending=null}}:null;
  const queue=()=>buildV6WorkIndex(S,storage,b,lane,reservation);
  const cache=()=>lane==="MIRROR"?{head:f.head,maxBytes:1024,discover:()=>{f.discoveries++;return {jobs:f.jobs,reviews:{MIRROR_SCOPE_OR_FORMAT_REVIEW:0}}}}:null;
  const select=ctx=>storage.lock(()=>queue().select(lane==="DRIVE"?f.jobs:[],f.policy,1,false,f.now,"attempt"+(++f.attempt),true,cache(),ctx?.seen||null));
  f.select=select;
  const pipe=createV6Pipeline(createV6FormatPolicy(),createV6PrivateTransfer(),createV6Placement());
  if(lane==="DRIVE"){const first=select();if(!first.refreshed||first.job)throw Error("DRIVE_INDEX_REFRESH");}
  f.step=ctx=>{
   f.steps++;const picked=select(ctx);if(!picked.job)return {status:picked.refreshed?"WORK_INDEX_REFRESHED":"NO_DUE_WORK",overall:"PARTIAL"};
   const j=picked.job;ctx.selected(picked.key);f.selected.push(j.sourceId||j.path);
   let result;
   if(lane==="DRIVE"){
    const journal=buildV6TransferJournal(S,storage,t),io={lock:journal.lock,getJournal:journal.get,putJournal:journal.put,checkBinding:()=>true,control:id=>{f.controls++;return f.approved&&f.active?{privateApproved:true,revision:1,route:{status:"ROUTED",authority:"ROUTING_ONLY",path:path(id),representation:"RAW"}}:null;},meta:id=>({...f.sources[id]}),digestBytes:x=>digest(JSON.stringify(x)),digestText:digest,reserve:()=>{},readSource:m=>{if(f.selected.length===f.sourceChangeAt)f.sources[m.id].version="2";if(f.selected.length===f.revokedAt)f.approved=false;return raw.slice();},allocateId:()=>"raw"+(++f.alloc),readPrivate:id=>f.raws.get(id)||null,createPrivate:(j,bytes)=>{if(f.raws.has(j.objectId))throw Error("duplicate private write");f.privateWrites++;f.raws.set(j.objectId,{meta:{id:j.objectId,version:"1",name:j.name,mime:j.mime,trashed:false,ownedByMe:true,shared:false,parents:[t.folderId],appProperties:{novelV6Intent:j.key,novelV6Writer:t.writerId}},bytes:bytes.slice()});if(f.privateWrites===f.failWriteAt)throw Error("lost private response");}};
    result=pipe.driveStep({privateIO:io,privateBinding:t},{sourceId:j.sourceId,sourceVersion:j.sourceVersion,representation:j.representation});
   }else{
    const journal=buildV6PlacementJournal(S,storage,b),source={provider:"github",repository:"Secileya/Novel",branch:"main",commit:f.head,blob:G,mode:"100644",path:j.path,sha256:H,bytes:raw.length,mime};
    const io={lock:journal.lock,rootMatches:id=>id==="root",meta:id=>f.items[id]||null,children:(p,n)=>({complete:true,items:Object.values(f.items).filter(x=>x.parents[0]===p&&x.name===n)}),control:()=>{f.controls++;return f.approved&&f.active?{...source,privateMirrorApproved:true}:null;},readPinnedGit:()=>{if(f.selected.length===f.revokedAt)f.approved=false;if(f.selected.length===f.staleHeadAt)f.head="e".repeat(40);return {bytes:raw.slice()};},currentGitBlob:()=>f.head===source.commit?G:"f".repeat(40),digestBytes:x=>digest(JSON.stringify(x)),gitBlob:x=>digest(JSON.stringify(x))===H?G:"f".repeat(40),digestText:digest,readDestination:id=>({meta:f.items[id],bytes:f.data[id]}),getIntent:journal.get,putIntent:journal.put,allocateId:()=>"mirrorfile"+(++f.alloc),reserve:()=>{},createOnly:(j,bytes,m)=>{if(f.items[j.objectId])throw Error("duplicate mirror write");f.mirrorWrites++;f.items[j.objectId]={id:j.objectId,name:j.name,parents:[j.parentId],mime:m,trashed:false,ownedByMe:true,shared:false,version:"1"};f.data[j.objectId]=bytes.slice();if(f.mirrorWrites===f.failWriteAt)throw Error("lost mirror response");},rememberMirrorPath:journal.rememberMirrorPath,mirrorPathKnown:journal.mirrorPathKnown,mirrorPathHistory:journal.mirrorPathHistory};
    result=pipe.githubStep({placementIO:io,mirrorBinding:b},source);
   }
   if(f.selected.length===f.finishBlockedAt)return {status:"WORK_BATCH_INPUT_CHANGED",overall:"PARTIAL"};
   const workIndex=storage.lock(()=>queue().finish(picked,result,false,++f.now));
   f.settled.push(j.sourceId||j.path);
   if(f.breakAfter===f.settled.length)f.active=false;
   return {...result,workIndex,discovery:{candidates:picked.stats.candidates}};
  };
  f.run=(limit=4)=>v6RunWorkBatch(lane,limit,{current:()=>f.active,reserve:()=>{if(++f.reserves===f.failReserveAt){const e=Error("quota");e.v5Deferred=true;e.retryAt=9000;throw e;}},step:f.step});
  f.queueRows=()=>S.build(storage,"v6_work_index_"+lane.toLowerCase()).load().state.rows;
  return f;
 }
 ok("batch opt-in is bounded and requires durable work index",v6WorkBatchLimit({},"DRIVE")===1&&v6WorkBatchLimit({workIndexEnabled:true,driveBatchSize:4},"DRIVE")===4&&v6WorkBatchLimit({workIndexEnabled:true,mirrorBatchSize:3},"MIRROR")===3&&v6WorkBatchLimit({workIndexEnabled:true,driveBatchSize:4,publicWritesEnabled:true},"DRIVE")===1&&[null,0,5,"2",2.5].every(n=>fails(()=>v6WorkBatchLimit({workIndexEnabled:true,driveBatchSize:n},"DRIVE")))&&fails(()=>v6WorkBatchLimit({driveBatchSize:2},"DRIVE")));
 let f=fixture("DRIVE"),r=f.run();
 ok("actual private transfer pipeline and durable queue settle four unique jobs",r.status==="WORK_BATCH_RECORDED"&&r.workBatch.verified===4&&r.workBatch.settled===4&&f.privateWrites===4&&f.raws.size===4&&new Set(f.selected).size===4&&f.pending===null);
 ok("private stage results persisted as current version evidence",Object.values(f.queueRows()).every(x=>x.status==="LAST_VERIFIED"&&x.evidence.kind==="PRIVATE_STAGE_LAST_VERIFIED"));
 r=f.run();ok("already verified due work not reissued immediately",r.workBatch.attempted===0&&r.workBatch.stop==="NO_DUE_WORK"&&f.privateWrites===4);
 f.now+=86400001;r=f.run();ok("private scheduled recheck reuses original durable IDs without creating again",r.workBatch.verified===4&&f.privateWrites===4&&f.alloc===4);
 f=fixture("DRIVE");f.failWriteAt=2;r=f.run();
 ok("lost second private create response stops batch and retains reservation",r.status==="WORK_BATCH_REVIEW_REQUIRED"&&r.workBatch.settled===1&&r.workBatch.attempted===2&&f.privateWrites===2&&f.pending!==null);
 const before=f.privateWrites;f.failWriteAt=null;f.now+=600001;r=f.run(4);ok("expired reservation recovers existing private object without duplicate publication",r.workBatch.verified===3&&f.privateWrites===before+2&&f.raws.size===4&&f.alloc===4&&f.pending===null);
 f=fixture("DRIVE");f.revokedAt=2;r=f.run();ok("revocation during second source read blocks create and later dispatch",r.status==="WRITE_RECHECK_REQUIRED"&&r.workBatch.attempted===2&&r.workBatch.settled===2&&r.workBatch.verified===1&&f.privateWrites===1);
 f=fixture("DRIVE");f.sourceChangeAt=2;r=f.run();ok("source version changes during second read stop private batch",r.status==="SOURCE_CHANGED_DURING_READ"&&r.workBatch.verified===1&&f.privateWrites===1&&f.selected.length===2);
 f=fixture("DRIVE");f.breakAfter=1;r=f.run();ok("live config revoked between jobs stops before new reserve or selection",r.status==="WORK_BATCH_INPUT_CHANGED"&&r.workBatch.settled===1&&f.steps===1&&f.reserves===1);
 f=fixture("DRIVE");f.failReserveAt=3;r=f.run();ok("budget exhausted before third job retains two settled receipts and cooldown",r.status==="WORK_BATCH_DEFERRED"&&r.retryAt===9000&&r.workBatch.settled===2&&f.privateWrites===2&&f.pending===null);
 f=fixture("DRIVE");f.finishBlockedAt=2;r=f.run();ok("verified bytes with unsettled queue attempt not counted as committed batch work",r.workBatch.stop==="UNSETTLED_ATTEMPT"&&r.workBatch.verified===1&&f.privateWrites===2&&f.pending!==null);
 f=fixture("DRIVE");f.jobs=[...f.jobs,{...f.jobs[0],sourceId:"newdoc",autoPath:path("newdoc")}];r=f.run();ok("Drive changed catalog reconciles separately without dispatch",r.status==="WORK_INDEX_REFRESHED"&&r.workBatch.attempted===0&&f.privateWrites===0);
 f=fixture("MIRROR");r=f.run();ok("actual mirror placement pipeline and durable queue settle four unique paths",r.workBatch.verified===4&&f.mirrorWrites===4&&f.alloc===4&&f.discoveries===1&&new Set(f.selected).size===4);
 ok("persistent mirror tree discovery reused through all four work steps",f.steps===4&&f.discoveries===1&&Object.values(f.queueRows()).every(x=>x.status==="LAST_VERIFIED"&&x.evidence.kind==="MIRROR_ROUTE_LAST_VERIFIED"));
 f.now+=86400001;r=f.run();ok("mirror recheck after expiry keeps exact objects and no duplicate writes",r.workBatch.verified===4&&f.mirrorWrites===4&&f.discoveries===2);
 f=fixture("MIRROR");f.failWriteAt=2;r=f.run();ok("ambiguous second mirror write stops and leaves durable pending row",r.status==="WORK_BATCH_REVIEW_REQUIRED"&&r.workBatch.verified===1&&f.mirrorWrites===2&&Object.values(f.queueRows()).some(x=>x.status==="ATTEMPT_PENDING"));
 f.failWriteAt=null;f.now+=600001;r=f.run();ok("mirror restart reads existing exact object, never duplicates lost response",r.workBatch.verified===3&&f.mirrorWrites===4&&f.alloc===4);
 f=fixture("MIRROR");f.staleHeadAt=2;r=f.run();ok("Git source advance during second mirror job stops before write",r.status==="SOURCE_ADVANCED"&&r.workBatch.verified===1&&f.mirrorWrites===1);
 f=fixture("MIRROR");f.revokedAt=2;r=f.run();ok("mirror approval revoked during read prevents second create",r.status==="WRITE_RECHECK_REQUIRED"&&r.workBatch.verified===1&&f.mirrorWrites===1);
 f=fixture("MIRROR");f.jobs=f.jobs.slice(0,1);r=f.run();ok("small due pool terminates instead of looping",r.workBatch.stop==="NO_DUE_WORK"&&r.workBatch.verified===1&&f.steps===2&&f.mirrorWrites===1);
 // Force a mock clock advance past the ordinary recheck interval. The
 // per-invocation exclusion must not remove the durable candidate row.
 f=fixture("MIRROR");f.jobs=f.jobs.slice(0,1);const step=f.step;f.step=ctx=>{const r=step(ctx);f.now+=86400001;return r;};r=f.run();ok("batch excludes already attempted key even if it becomes due again",r.workBatch.verified===1&&r.workBatch.attempted===1&&Object.keys(f.queueRows()).length===1&&f.mirrorWrites===1);
 ok("batch progress redacts private job identity and paths",!JSON.stringify(r.workBatch).includes("小說/")&&!JSON.stringify(r.workBatch).includes("doc0"));
 return out;
}

/* Explicit, disabled-project bootstrap. No source reads, Git writes, trigger
 * creation, folder creation, migration or production activation. */
function validateV6BootstrapConfig(c,inv,controls,writer){
 const id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),max=x=>Number.isSafeInteger(x)&&x>=1&&x<=20*1024*1024,eq=(a,b)=>NovelV5Store.canonical(a)===NovelV5Store.canonical(b);
 if(!c||c.bootstrapApproved!==true||c.isolated!==true||c.enabled!==false||c.publicWritesEnabled!==false||c.scheduleApproved!==false||c.writerId!==writer||!Number.isSafeInteger(c.revision)||c.revision<1||!Array.isArray(c.lanes)||c.lanes.length!==1||c.lanes[0]!=="INVENTORY")throw Error("V6_BOOTSTRAP_DISABLED_CONFIG");
 const t=c.bindings?.transfer,p=c.bindings?.placement,g=c.bindings?.git;
 if(!id(writer)||!t||!p||!g||t.writerId!==writer||p.writerId!==writer||!id(t.rootId)||p.rootId!==t.rootId||t.scope!=="PRIVATE_ISOLATED"||t.approved!==true||p.isolated!==true||!max(t.maxBytes)||!max(p.maxBytes)||!max(g.maxBytes)||g.repository!=="Secileya/Novel"||g.branch!=="main"||g.enabled!==false||g.ownerApproved!==false||t.allowInitialize!==false||p.allowInitialize!==false)throw Error("V6_BOOTSTRAP_BINDINGS");
 if(!inv||inv.writerId!==writer||inv.rootId!==t.rootId||inv.ownerApproved!==true||inv.separateStorageConfirmed!==true||inv.mode!=="RULE_METADATA_ONLY"||!Number.isSafeInteger(inv.pageSize)||inv.pageSize<1||inv.pageSize>1000||!eq(inv.v6TransferBinding,t)||!eq(inv.v6PlacementBinding,p)||inv.v6NativeBinding||inv.v6NativeEvidenceBinding||inv.v6ReadingBinding||inv.verifiedArtifactBindings||inv.publishPrivateReportApproved===true)throw Error("V6_BOOTSTRAP_INVENTORY");
 const anchor=p.anchor;
 if(!Array.isArray(anchor)||!anchor.length||anchor.length>24||anchor.some(x=>!x||!id(x.id)||typeof x.name!=="string"||!x.name||x.name==="."||x.name===".."||x.name.includes(String.fromCharCode(92))||x.name.includes("/"))||anchor[anchor.length-1].id!==p.mirrorId||anchor[anchor.length-1].name!=="小說")throw Error("V6_BOOTSTRAP_ANCHOR");
 const folders=[t.folderId,t.journalFolderId,p.journalFolderId,inv.folderId],fixed=["jobs","route","scope"];
 if(!controls||fixed.some(k=>!controls[k]||controls[k].writerId!==writer||!id(controls[k].fileId)))throw Error("V6_BOOTSTRAP_CONTROLS");
 const controlFolders=fixed.map(k=>k==="route"?controls[k].controlFolderId:controls[k].folderId),controlFiles=fixed.map(k=>controls[k].fileId);
 if(!id(controlFolders[0])||controlFolders.some(k=>k!==controlFolders[0]))throw Error("V6_BOOTSTRAP_CONTROL_FOLDER");
 const all=[t.rootId,...anchor.map(x=>x.id),...folders,controlFolders[0],...controlFiles];
 if(all.some(x=>!id(x))||new Set(all).size!==all.length)throw Error("V6_BOOTSTRAP_ID_COLLISION");
 for(const k of fixed){const j=controls[k];if(j.folderId!==controlFolders[0]||j.ownerApproved!==true||!Number.isSafeInteger(j.bytes)||j.bytes<2||j.bytes>1024*1024||!/^[a-f0-9]{64}$/.test(j.digest||""))throw Error("V6_BOOTSTRAP_FIXED_CONTROL_BINDING");}
 return {t,p,g,inv,controlFolder:controlFolders[0],controlFiles,folders,anchor};
}
function createV6Bootstrap(env){
 const phases=["LAYOUT","TRANSFER","PLACEMENT","ROUTE","SCOPE","JOBS","INVENTORY_BINDING","VERIFY"];
 function step(input){
  const v=env.validate(input),pin=env.digest(input);
  if(!/^[a-f0-9]{64}$/.test(pin||""))throw Error("V6_BOOTSTRAP_DIGEST");
  let state=env.read();
  if(!state){
   if(!env.fresh())throw Error("V6_BOOTSTRAP_EXISTING_STATE");
   state={schema:1,pin,next:0};env.write(state);
  }
  if(state.schema!==1||state.pin!==pin||!Number.isSafeInteger(state.next)||state.next<0||state.next>phases.length)throw Error("V6_BOOTSTRAP_STATE_CHANGED");
  if(state.next===phases.length){
   env.run("VERIFY",v);
   return {status:"BOOTSTRAP_PRIVATE_READY",overall:"PARTIAL",completed:state.next,total:phases.length,activated:false};
  }
  const phase=phases[state.next];env.run(phase,v);
  if(env.digest(env.current())!==pin||env.read()?.next!==state.next||env.read()?.pin!==pin)throw Error("V6_BOOTSTRAP_RACE");
  state={...state,next:state.next+1};env.write(state);
  return {status:state.next===phases.length?"BOOTSTRAP_PRIVATE_READY":"BOOTSTRAP_PROGRESS",overall:"PARTIAL",phase,completed:state.next,total:phases.length,activated:false};
 }
 return {step};
}
function novelV6BootstrapStep(){
 const props=PropertiesService.getScriptProperties(),writer=ScriptApp.getScriptId(),key="NOVEL_V6_BOOTSTRAP_PROGRESS";
 const names={jobs:"NOVEL_V6_RUNTIME_JOBS_BINDING",route:"NOVEL_V6_ROUTE_TABLE_BINDING",scope:"NOVEL_V6_SCOPE_POLICY_BINDING"};
 const readJSON=k=>JSON.parse(props.getProperty(k)||"null");
 const current=()=>({config:readJSON("NOVEL_V6_RUNTIME_CONFIG"),inventory:readJSON("NOVEL_RULE_INVENTORY_CONFIG"),controls:Object.fromEntries(Object.entries(names).map(([k,n])=>[k,readJSON(n)]))});
 const input=current(),digest=x=>Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,NovelV5Store.canonical(x),Utilities.Charset.UTF_8).map(b=>((b+256)%256).toString(16).padStart(2,"0")).join("");
 const validate=x=>validateV6BootstrapConfig(x.config,x.inventory,x.controls,writer);
 const v=validate(input);
 if(novelV5ActiveBudget_||ScriptApp.getProjectTriggers().length)throw Error("V6_BOOTSTRAP_PROJECT_NOT_IDLE");
 const retry="NOVEL_V6_BOOTSTRAP_RETRY",budget=NovelV5Budget.create(()=>Date.now(),()=>props.getProperty(retry),t=>props.setProperty(retry,String(t)),{ms:75000,fetch:0,drive:100,blob:40});
 const lock=LockService.getScriptLock();if(!lock.tryLock(5000))throw Error("V6_BOOTSTRAP_BUSY");
 let held=true;
 function meta(id){return novelV5Call_("drive",()=>Drive.Files.get(id,{fields:"id,name,mimeType,parents,ownedByMe,shared,trashed,driveId",supportsAllDrives:true}));}
 function folder(id,parent,name,empty){
  const m=meta(id),p=novelV5Call_("drive",()=>Drive.Permissions.list(id,{fields:"nextPageToken,permissions(type,role)",supportsAllDrives:true}));
  if(!m||m.id!==id||m.mimeType!=="application/vnd.google-apps.folder"||m.ownedByMe!==true||m.shared!==false||m.trashed!==false||m.driveId||parent&&JSON.stringify(m.parents)!==JSON.stringify([parent])||name&&m.name!==name||p.nextPageToken||p.permissions?.length!==1||p.permissions[0].type!=="user"||p.permissions[0].role!=="owner")throw Error("V6_BOOTSTRAP_PRIVATE_FOLDER");
  if(empty){const r=novelV5Call_("drive",()=>Drive.Files.list({q:"'"+id+"' in parents and trashed = false",fields:"nextPageToken,incompleteSearch,files(id)",pageSize:2,spaces:"drive"}));if(r.incompleteSearch||r.nextPageToken||!Array.isArray(r.files)||r.files.length)throw Error("V6_BOOTSTRAP_FOLDER_NOT_EMPTY");}
 }
 const io=f=>novelV5PrivateIO_(f,writer);
 const scopes={TRANSFER:["v6_transfer_journal","v6_transfer_binding"],PLACEMENT:["v6_placement_intents","v6_placement_binding"]};
 function journal(phase){
  const b=phase==="TRANSFER"?v.t:v.p,f=b.journalFolderId,base=io(f),[scope,seal]=scopes[phase];
  folder(f,b.rootId,null,false);
  const head=base.head(scope),binding=base.head(seal);
  if(!head&&!binding)folder(f,b.rootId,null,true);
  else if(!head||!binding)throw Error("V6_BOOTSTRAP_JOURNAL_PARTIAL");
  // The outer script lock already guards all state; avoid nested ScriptLock.
  const local={...base,lock:fn=>{if(!held)throw Error("V6_BOOTSTRAP_LOCK");return fn();}};
  const j=phase==="TRANSFER"?buildV6TransferJournal(NovelV5Store,local,{...b,allowInitialize:!head}):buildV6PlacementJournal(NovelV5Store,local,{...b,allowInitialize:!head});
  j.lock(()=>{});
 }
 function run(phase){
  if(!held||digest(current())!==digest(input)||ScriptApp.getProjectTriggers().length)throw Error("V6_BOOTSTRAP_RACE");
  if(phase==="LAYOUT"){
   if(meta("root").id!==v.t.rootId)throw Error("V6_BOOTSTRAP_ROOT");
   for(const f of v.folders)folder(f,v.t.rootId,null,true);
   folder(v.controlFolder,v.t.rootId,null,false);
   let parent=v.t.rootId;for(const a of v.anchor){folder(a.id,parent,a.name,a.id===v.p.mirrorId);parent=a.id;}
  }else if(phase==="TRANSFER"||phase==="PLACEMENT")journal(phase);
  else if(phase==="ROUTE"){
   const fixed=novelV6FixedControl_(names.route,budget,()=>held);if(!fixed||!Array.isArray(fixed.rules)||fixed.rules.length)throw Error("V6_BOOTSTRAP_EMPTY_ROUTE_REQUIRED");
   createRuleCore().validate(fixed);
   const r=novelV6ReadRouteTable_(()=>held,!props.getProperty("NOVEL_V6_ROUTE_TABLE_SEAL"));if(r.table.rules.length||r.seal.digest!==fixed.digest)throw Error("V6_BOOTSTRAP_ROUTE_CHANGED");
  }
  else if(phase==="SCOPE"){
   const fixed=novelV6FixedControl_(names.scope,budget,()=>held);if(!fixed||!Array.isArray(fixed.rules)||fixed.rules.length)throw Error("V6_BOOTSTRAP_EMPTY_SCOPE_REQUIRED");
   createV6ScopeAuthority().validate(fixed);
   const r=novelV6ReadScopePolicy_(()=>held,!props.getProperty("NOVEL_V6_PUBLIC_SCOPE_SEAL"));if(r.policy.rules.length||r.seal.digest!==fixed.digest)throw Error("V6_BOOTSTRAP_SCOPE_CHANGED");
  }
  else if(phase==="JOBS"){
   const j=novelV6FixedControl_(names.jobs,budget,()=>held);if(!j||j.schema!==1||j.ownerApproved!==true||!Number.isSafeInteger(j.revision)||j.revision<1||!Array.isArray(j.jobs)||j.jobs.length||j.autoDrive!==undefined||j.autoMirror!==undefined)throw Error("V6_BOOTSTRAP_EMPTY_JOBS_REQUIRED");
  }else if(phase==="INVENTORY_BINDING"){
   folder(v.inv.folderId,v.t.rootId,null,true);
   const c=nsRuleInventoryConfig_(),k="NOVEL_RULE_INVENTORY_STORAGE_BINDING",prior=props.getProperty(k);
   if(prior&&prior!==c.storageSeal||props.getProperty("NOVEL_V5_HEAD_RULE_UPGRADE_inventory_user"))throw Error("V6_BOOTSTRAP_INVENTORY_EXISTING");
   nsV6InventoryArtifactView_(c.cfg,false);props.setProperty(k,c.storageSeal);if(props.getProperty(k)!==c.storageSeal)throw Error("V6_BOOTSTRAP_INVENTORY_SEAL");
  }else if(phase==="VERIFY"){
   if(meta("root").id!==v.t.rootId)throw Error("V6_BOOTSTRAP_ROOT");
   const c=nsRuleInventoryConfig_();if(props.getProperty("NOVEL_RULE_INVENTORY_STORAGE_BINDING")!==c.storageSeal)throw Error("V6_BOOTSTRAP_INVENTORY_SEAL");
   const artifact=nsV6InventoryArtifactView_(c.cfg,false);if(!artifact.verified.transfer||!artifact.verified.placement)throw Error("V6_BOOTSTRAP_JOURNAL_VERIFY");
   const route=novelV6ReadRouteTable_(()=>held,false),scope=novelV6ReadScopePolicy_(()=>held,false);
   if(route.table.rules.length||scope.policy.rules.length||route.seal.digest!==input.controls.route.digest||scope.seal.digest!==input.controls.scope.digest)throw Error("V6_BOOTSTRAP_POLICY_NOT_EMPTY_OR_CHANGED");
   const jobs=novelV6FixedControl_(names.jobs,budget,()=>held);if(!jobs||!Array.isArray(jobs.jobs)||jobs.jobs.length||jobs.autoDrive!==undefined||jobs.autoMirror!==undefined)throw Error("V6_BOOTSTRAP_JOBS_NOT_EMPTY");
   if(props.getProperty("NOVEL_V6_RUNTIME_HEALTH")||props.getProperty("NOVEL_V5_HEAD_RULE_UPGRADE_inventory_user"))throw Error("V6_BOOTSTRAP_RUNTIME_ALREADY_STARTED");
  }else throw Error("V6_BOOTSTRAP_PHASE");
 }
 novelV5ActiveBudget_=budget;
 try{
  const env={validate,digest,current,read:()=>readJSON(key),write:x=>{const raw=JSON.stringify(x);props.setProperty(key,raw);if(props.getProperty(key)!==raw)throw Error("V6_BOOTSTRAP_PROGRESS_READBACK");},fresh:()=>!props.getProperty("NOVEL_V6_RUNTIME_HEALTH")&&!props.getProperty("NOVEL_RULE_INVENTORY_STORAGE_BINDING")&&!props.getProperty("NOVEL_V6_ROUTE_TABLE_SEAL")&&!props.getProperty("NOVEL_V6_PUBLIC_SCOPE_SEAL")&&!Object.values(scopes).flat().some(k=>props.getProperty("NOVEL_V5_HEAD_"+k))&&!props.getProperty("NOVEL_V5_HEAD_RULE_UPGRADE_inventory_user"),run};
  return createV6Bootstrap(env).step(input);
 }catch(e){return {status:e?.v5Deferred?"BOOTSTRAP_DEFERRED":"BOOTSTRAP_REVIEW_REQUIRED",reason:e?.v5Deferred?"PROVIDER_BUDGET_OR_COOLDOWN":/^V6_BOOTSTRAP_[A-Z_]+$/.test(e?.message||"")?e.message:"PRIVATE_SETUP_REVIEW",retryAt:Number(e?.retryAt)||null,overall:"PARTIAL",activated:false};}
 finally{held=false;novelV5ActiveBudget_=null;lock.releaseLock();}
}
function testV6Bootstrap(){
 const out=[],ok=(n,x)=>{if(!x)throw Error(n);out.push(n)},fails=f=>{try{f();return false}catch(e){return true}},writer="writer";
 const t={writerId:writer,rootId:"root",folderId:"raw",journalFolderId:"transfer",scope:"PRIVATE_ISOLATED",approved:true,maxBytes:1024,allowInitialize:false},p={writerId:writer,rootId:"root",mirrorId:"mirror",journalFolderId:"placement",anchor:[{id:"mirror",name:"小說"}],isolated:true,maxBytes:1024,allowInitialize:false},g={repository:"Secileya/Novel",branch:"main",enabled:false,ownerApproved:false,maxBytes:1024};
 const config={writerId:writer,revision:1,bootstrapApproved:true,isolated:true,enabled:false,publicWritesEnabled:false,scheduleApproved:false,lanes:["INVENTORY"],bindings:{transfer:t,placement:p,git:g}},inventory={writerId:writer,rootId:"root",folderId:"inventory",ownerApproved:true,separateStorageConfirmed:true,mode:"RULE_METADATA_ONLY",pageSize:100,v6TransferBinding:t,v6PlacementBinding:p},controls={jobs:{writerId:writer,fileId:"jobs",folderId:"control",bytes:2,digest:"a".repeat(64),ownerApproved:true},route:{writerId:writer,fileId:"route",controlFolderId:"control",folderId:"control",bytes:2,digest:"b".repeat(64),ownerApproved:true},scope:{writerId:writer,fileId:"scope",folderId:"control",bytes:2,digest:"c".repeat(64),ownerApproved:true}},input={config,inventory,controls};
 const validate=x=>validateV6BootstrapConfig(x.config,x.inventory,x.controls,writer);
 ok("disabled isolated bootstrap configuration accepted",validate(input).folders.length===4);
 ok("enabled runtime rejected",fails(()=>validate({...input,config:{...config,enabled:true}})));
 ok("public writes rejected",fails(()=>validate({...input,config:{...config,publicWritesEnabled:true}})));
 ok("trigger installation approval rejected",fails(()=>validate({...input,config:{...config,scheduleApproved:true}})));
 ok("wrong writer rejected",fails(()=>validateV6BootstrapConfig(config,inventory,controls,"wrong")));
 ok("storage collision rejected",fails(()=>validate({...input,inventory:{...inventory,folderId:"raw"}})));
 ok("inventory binding must be identical",fails(()=>validate({...input,inventory:{...inventory,v6TransferBinding:{...t,maxBytes:99}}})));
 ok("distinct control files required",fails(()=>validate({...input,controls:{...controls,scope:{...controls.scope,fileId:"jobs"}}})));
 ok("all initial control files pinned to exact bytes",fails(()=>validate({...input,controls:{...controls,route:{...controls.route,digest:null}}})));
 ok("route control parent aliases must agree",fails(()=>validate({...input,controls:{...controls,route:{...controls.route,folderId:"else"}}})));
 ok("native lane bootstrap cannot assume existing seals",fails(()=>validate({...input,inventory:{...inventory,v6NativeBinding:{}}})));
 ok("bootstrap cannot authorize Git writes",fails(()=>validate({...input,config:{...config,bindings:{...config.bindings,git:{...g,enabled:true}}}})));
 ok("journal normal runtime cannot auto initialize",fails(()=>validate({...input,config:{...config,bindings:{...config.bindings,transfer:{...t,allowInitialize:true}}}})));
 const hash=x=>NovelV5Store.canonical(x)===NovelV5Store.canonical(input)?"a".repeat(64):"b".repeat(64);
 function fixture(){let f={state:null,fresh:true,input,ran:[],failure:null};f.env={validate,digest:hash,current:()=>f.input,read:()=>f.state,write:s=>{f.state=JSON.parse(JSON.stringify(s));},fresh:()=>f.fresh,run:k=>{f.ran.push(k);if(k===f.failure)throw Error("simulated");}};f.step=()=>createV6Bootstrap(f.env).step(f.input);return f;}
 let f=fixture();let first=f.step();ok("one phase per invocation no activation",first.phase==="LAYOUT"&&first.completed===1&&!first.activated);
 for(let i=1;i<8;i++)f.step();ok("ordered journal before inventory bootstrap",f.ran.join(",")==="LAYOUT,TRANSFER,PLACEMENT,ROUTE,SCOPE,JOBS,INVENTORY_BINDING,VERIFY");
 ok("completed setup rechecks without reinitializing",f.step().status==="BOOTSTRAP_PRIVATE_READY"&&f.ran.filter(k=>k==="TRANSFER").length===1);
 f=fixture();f.fresh=false;ok("existing state requires recovery not new bootstrap",fails(()=>f.step())&&f.ran.length===0);
 f=fixture();f.step();f.failure="TRANSFER";ok("failed phase leaves progress unchanged",fails(()=>f.step())&&f.state.next===1);f.failure=null;ok("same phase can resume after interruption",f.step().phase==="TRANSFER");
 f=fixture();f.step();f.input={...input,config:{...config,revision:2}};ok("configuration mutation stops pinned bootstrap",fails(()=>f.step())&&f.state.next===1);
 f=fixture();f.env.run=()=>{f.input={...input,config:{...config,revision:2}};};ok("midphase config mutation does not advance progress",fails(()=>f.step())&&f.state.next===0);
 return out;
}

/* Actual provider acceptance entry. The owner supplies only the fixed synthetic
 * fixture inside the already excluded control folder. Never publishes. */
var V6_PRIVATE_FIXTURE_TEXT="NOVEL_V6_SYNTHETIC_PRIVATE_FIXTURE_V1\n";
function verifyV6SyntheticFixture(m,b,expected,ownerOnly){
 if(!b||b.ownerApproved!==true||typeof b.fileId!=="string"||!/^[A-Za-z0-9_-]{1,180}$/.test(b.fileId)||!m||m.id!==b.fileId||m.name!=="NOVEL_V6_SYNTHETIC_PRIVATE_FIXTURE.txt"||m.mimeType!=="text/plain"||m.ownedByMe!==true||m.shared!==false||m.trashed!==false||m.driveId||!Array.isArray(m.parents)||m.parents.length!==1||m.parents[0]!==b.folderId||!Number.isSafeInteger(expected.bytes)||String(m.size)!==String(expected.bytes)||!/^[a-f0-9]{64}$/.test(expected.sha256||"")||m.sha256Checksum!==expected.sha256||typeof m.version!=="string"||!/^[0-9]{1,40}$/.test(m.version)||m.capabilities?.canDownload!==true||ownerOnly!==true)throw Error("V6_SYNTHETIC_FIXTURE_REVIEW");
 return m.version;
}
function verifyV6SyntheticResult(r,sourceId,version,expected){
 const s=r?.stage;
 if(r?.status!=="UNCLASSIFIED_PRIVATE_PRESERVED"||r.auditProof||r.placement||!s||s.status!=="PRIVATE_VERIFIED"||s.authority!=="PRIVATE_UNCLASSIFIED_ONLY"||s.currentSourceVerified!==true||s.sourceId!==sourceId||s.sourceVersion!==version||s.representation!=="RAW"||s.sha256!==expected.sha256||s.bytes!==expected.bytes||s.destinationLocationVerified!==false||!s.objectId||s.objectId===sourceId||!/^[0-9]{1,40}$/.test(s.destinationVersion||"")||!/^[a-f0-9]{64}$/.test(s.key||""))throw Error("V6_SYNTHETIC_RESULT_REVIEW");
 return s;
}
function novelV6SyntheticPrivateAcceptance(){
 const props=PropertiesService.getScriptProperties(),read=k=>JSON.parse(props.getProperty(k)||"null"),writer=ScriptApp.getScriptId();
 const cfg=read("NOVEL_V6_RUNTIME_CONFIG"),inv=read("NOVEL_RULE_INVENTORY_CONFIG"),controls={jobs:read("NOVEL_V6_RUNTIME_JOBS_BINDING"),route:read("NOVEL_V6_ROUTE_TABLE_BINDING"),scope:read("NOVEL_V6_SCOPE_POLICY_BINDING")};
 const key="NOVEL_V6_SYNTHETIC_FIXTURE_BINDING",raw=props.getProperty(key),b=JSON.parse(raw||"null"),state=read("NOVEL_V6_BOOTSTRAP_PROGRESS"),setupInput={config:cfg,inventory:inv,controls};
 const dg=bytes=>Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,bytes).map(x=>((x+256)%256).toString(16).padStart(2,"0")).join(""),encode=x=>Utilities.newBlob(x,"text/plain").getBytes(),pin=dg(encode(NovelV5Store.canonical({config:cfg,inventory:inv,controls})));
 const v=v6SyntheticSetupContext(NovelV5Store,setupInput,state,read("NOVEL_V6_INSTALL_STATE"),{native:read("NOVEL_V6_NATIVE_SETUP_PROGRESS"),reading:read("NOVEL_V6_READING_SETUP_PROGRESS")},x=>dg(encode(x)),writer);
 if(!b||b.writerId!==writer||b.folderId!==v.controlFolder||v.controlFiles.includes(b.fileId)||b.ownerApproved!==true||ScriptApp.getProjectTriggers().length||novelV5ActiveBudget_)throw Error("V6_SYNTHETIC_SETUP_REQUIRED");
 const expectedBytes=encode(V6_PRIVATE_FIXTURE_TEXT),expected={bytes:expectedBytes.length,sha256:dg(expectedBytes)},retry="NOVEL_V6_SYNTHETIC_RETRY",budget=NovelV5Budget.create(()=>Date.now(),()=>props.getProperty(retry),x=>props.setProperty(retry,String(x)),{ms:75000,fetch:100,drive:100,blob:40});
 const exact=bytes=>bytes.length===expectedBytes.length&&Array.from(bytes).every((x,i)=>(x&255)===(expectedBytes[i]&255));
 function guard(){
  if(props.getProperty(key)!==raw||ScriptApp.getProjectTriggers().length||dg(encode(NovelV5Store.canonical({config:read("NOVEL_V6_RUNTIME_CONFIG"),inventory:read("NOVEL_RULE_INVENTORY_CONFIG"),controls:{jobs:read("NOVEL_V6_RUNTIME_JOBS_BINDING"),route:read("NOVEL_V6_ROUTE_TABLE_BINDING"),scope:read("NOVEL_V6_SCOPE_POLICY_BINDING")}})))!==pin)throw Error("V6_SYNTHETIC_CONFIG_CHANGED");
  v6SyntheticSetupContext(NovelV5Store,setupInput,read("NOVEL_V6_BOOTSTRAP_PROGRESS"),read("NOVEL_V6_INSTALL_STATE"),{native:read("NOVEL_V6_NATIVE_SETUP_PROGRESS"),reading:read("NOVEL_V6_READING_SETUP_PROGRESS")},x=>dg(encode(x)),writer);
  const fields="id,name,mimeType,parents,version,size,sha256Checksum,ownedByMe,shared,trashed,driveId,capabilities(canDownload)";
  const folder=novelV5Call_("drive",()=>Drive.Files.get(b.folderId,{fields,supportsAllDrives:true})),ownerOnly=id=>{const p=novelV5Call_("drive",()=>Drive.Permissions.list(id,{fields:"nextPageToken,permissions(type,role)",supportsAllDrives:true}));return !p.nextPageToken&&p.permissions?.length===1&&p.permissions[0].type==="user"&&p.permissions[0].role==="owner";};
  if(!folder||folder.id!==b.folderId||folder.mimeType!=="application/vnd.google-apps.folder"||folder.ownedByMe!==true||folder.shared!==false||folder.trashed!==false||folder.driveId||JSON.stringify(folder.parents)!==JSON.stringify([v.t.rootId])||!ownerOnly(b.folderId))throw Error("V6_SYNTHETIC_CONTROL_FOLDER");
  const m=novelV5Call_("drive",()=>Drive.Files.get(b.fileId,{fields,supportsAllDrives:true}));return verifyV6SyntheticFixture(m,b,expected,ownerOnly(b.fileId));
 }
 novelV5ActiveBudget_=budget;
 try{
  const version=guard(),j=buildV6TransferJournal(NovelV5Store,novelV5PrivateIO_(v.t.journalFolderId,writer),v.t);
  const base=novelV6GasPrivateIO_({read:id=>id===b.fileId&&guard()===version?{privateApproved:true,unclassifiedPrivateApproved:true,revision:1,sourceParentId:b.folderId}:null},j,budget);
  const io={...base,readSource:(m,r,bind)=>{if(m.id!==b.fileId||m.version!==version||guard()!==version)throw Error("V6_SYNTHETIC_SOURCE_CHANGED");const bytes=base.readSource(m,r,bind);if(!exact(bytes)||guard()!==version)throw Error("V6_SYNTHETIC_BYTES_CHANGED");return bytes;}};
  const pipe=createV6Pipeline(createV6FormatPolicy(),createV6PrivateTransfer(),createV6Placement());
  const result=pipe.driveStep({privateIO:io,privateBinding:v.t},{sourceId:b.fileId,sourceVersion:version,representation:"RAW",privateOnly:true}),receipt=verifyV6SyntheticResult(result,b.fileId,version,expected);
  return j.lock(()=>{
   const saved=j.get(receipt.key),obj=base.readPrivate(receipt.objectId,v.t);
   if(!saved||saved.status!=="PRIVATE_VERIFIED"||saved.objectId!==receipt.objectId||saved.destinationVersion!==receipt.destinationVersion||saved.sha256!==expected.sha256||!obj||obj.meta.version!==receipt.destinationVersion||obj.meta.id!==receipt.objectId||obj.meta.appProperties?.novelV6Intent!==receipt.key||obj.meta.appProperties?.novelV6Writer!==writer||!exact(obj.bytes)||guard()!==version)throw Error("V6_SYNTHETIC_INDEPENDENT_READBACK");
   const evidenceKey="NOVEL_V6_SYNTHETIC_PRIVATE_EVIDENCE",old=read(evidenceKey),next={pin,sourceId:b.fileId,version,key:receipt.key,objectId:receipt.objectId,destinationVersion:receipt.destinationVersion,sha256:expected.sha256,bytes:expected.bytes};
   if(old&&NovelV5Store.canonical(old)!==NovelV5Store.canonical(next))throw Error("V6_SYNTHETIC_EVIDENCE_CHANGED");
   props.setProperty(evidenceKey,JSON.stringify(next));if(NovelV5Store.canonical(read(evidenceKey))!==NovelV5Store.canonical(next))throw Error("V6_SYNTHETIC_EVIDENCE_READBACK");
   return {status:old?"SYNTHETIC_PRIVATE_REPEAT_VERIFIED":"SYNTHETIC_PRIVATE_FIRST_VERIFIED",overall:"PARTIAL",bytes:expected.bytes,sourceUnchanged:true,privateReadbackVerified:true,sameRecordedObject:!!old,publicWrites:false,activated:false};
  });
 }catch(e){return {status:e?.v5Deferred?"SYNTHETIC_PRIVATE_DEFERRED":"SYNTHETIC_PRIVATE_REVIEW_REQUIRED",retryAt:Number(e?.retryAt)||null,overall:"PARTIAL",activated:false};}
 finally{novelV5ActiveBudget_=null;}
}
function testV6SyntheticAcceptanceGuards(){
 const out=[],ok=(n,x)=>{if(!x)throw Error(n);out.push(n)},fails=f=>{try{f();return false}catch(e){return true}},sha="a".repeat(64),expected={sha256:sha,bytes:V6_PRIVATE_FIXTURE_TEXT.length},b={fileId:"fixture",folderId:"control",ownerApproved:true},m={id:"fixture",name:"NOVEL_V6_SYNTHETIC_PRIVATE_FIXTURE.txt",mimeType:"text/plain",ownedByMe:true,shared:false,trashed:false,parents:["control"],version:"1",size:String(expected.bytes),sha256Checksum:sha,capabilities:{canDownload:true}};
 ok("exact synthetic fixture metadata accepted",verifyV6SyntheticFixture(m,b,expected,true)==="1");
 ok("unapproved fixture rejected",fails(()=>verifyV6SyntheticFixture(m,{...b,ownerApproved:false},expected,true)));
 ok("different source id or name rejected",fails(()=>verifyV6SyntheticFixture({...m,id:"other"},b,expected,true))&&fails(()=>verifyV6SyntheticFixture({...m,name:"小說.txt"},b,expected,true)));
 ok("changed bytes or missing provider checksum rejected",fails(()=>verifyV6SyntheticFixture({...m,sha256Checksum:"b".repeat(64)},b,expected,true))&&fails(()=>verifyV6SyntheticFixture({...m,sha256Checksum:undefined},b,expected,true)));
 ok("shared or moved fixture rejected",fails(()=>verifyV6SyntheticFixture({...m,shared:true},b,expected,true))&&fails(()=>verifyV6SyntheticFixture({...m,parents:["other"]},b,expected,true)));
 ok("owner-only permissions required",fails(()=>verifyV6SyntheticFixture(m,b,expected,false)));
 const stage={status:"PRIVATE_VERIFIED",authority:"PRIVATE_UNCLASSIFIED_ONLY",currentSourceVerified:true,sourceId:"fixture",sourceVersion:"1",representation:"RAW",sha256:sha,bytes:expected.bytes,destinationLocationVerified:false,objectId:"copy",destinationVersion:"1",key:sha},r={status:"UNCLASSIFIED_PRIVATE_PRESERVED",stage};
 ok("exact private preservation receipt accepted",verifyV6SyntheticResult(r,"fixture","1",expected).objectId==="copy");
 ok("public or ordinary placement proof rejected",fails(()=>verifyV6SyntheticResult({...r,auditProof:{}}, "fixture","1",expected)));
 ok("source changed during transfer rejected",fails(()=>verifyV6SyntheticResult({...r,stage:{...stage,currentSourceVerified:false}},"fixture","1",expected)));
 ok("wrong saved hash rejected",fails(()=>verifyV6SyntheticResult({...r,stage:{...stage,sha256:"b".repeat(64)}},"fixture","1",expected)));
 return out;
}

/* Native scheduling is private-only, independent of the public Drive lane.
 * Journal records are historical hints for work selection, never proof of
 * present completeness. Each selected engine independently rechecks source.
 */
function validateV6NativeBindings(cfg,inv,excluded,writer){
 const b=cfg?.bindings,n=b?.native,e=b?.nativeEvidence,id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),eq=(x,y)=>NovelV5Store.canonical(x)===NovelV5Store.canonical(y);
 if(!b||!b.transfer||!b.placement||!inv||cfg.writerId!==writer||cfg.isolated!==true||inv.writerId!==writer||inv.rootId!==b.transfer.rootId||!eq(inv.v6TransferBinding,b.transfer)||!eq(inv.v6PlacementBinding,b.placement)||!eq(inv.v6NativeBinding,n)||!eq(inv.v6NativeEvidenceBinding,e))throw Error("V6_NATIVE_RUNTIME_BINDINGS");
 const root=inv.rootId;
 for(const x of [n,e])if(!x||x.writerId!==writer||x.rootId!==root||x.scope!=="PRIVATE_ISOLATED"||x.approved!==true||x.allowInitialize!==false||!id(x.folderId)||!id(x.journalFolderId)||!Number.isSafeInteger(x.maxBytes)||x.maxBytes<1||x.maxBytes>8*1024*1024)throw Error("V6_NATIVE_RUNTIME_PRIVATE_BINDING");
 const ids=[n.folderId,n.journalFolderId,e.folderId,e.journalFolderId],base=[root,b.transfer.folderId,b.transfer.journalFolderId,b.placement.mirrorId,b.placement.journalFolderId,inv.folderId,...(b.placement.anchor||[]).map(x=>x.id),...excluded];
 if(new Set(ids).size!==4||ids.some(x=>base.includes(x)))throw Error("V6_NATIVE_RUNTIME_COLLISION");
 return {native:n,evidence:e};
}
function v6NativeSourcePolicy(table,routes){
 const id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),flags=x=>typeof x.captureImages==="boolean"&&typeof x.captureRevisionExports==="boolean",exact=table.nativeSources===undefined?[]:table.nativeSources,auto=table.autoNative===undefined?[]:table.autoNative,seen=new Set(),keys=new Set();
 if(!Array.isArray(exact)||exact.length>10000||!Array.isArray(auto)||auto.length>1000)throw Error("V6_NATIVE_SOURCE_POLICY");
 for(const x of exact){
  if(!x||!id(x.sourceId)||seen.has(x.sourceId)||typeof x.privateApproved!=="boolean"||x.privateApproved===true&&(!id(x.sourceParentId)||typeof x.sourceName!=="string"||!x.sourceName||!flags(x)))throw Error("V6_NATIVE_SOURCE_RULE");
  seen.add(x.sourceId);
 }
 for(const x of auto){
  if(!x||typeof x.routeKey!=="string"||keys.has(x.routeKey)||x.privateApproved!==true||!flags(x)||!routes||x.routeRevision!==routes.revision||!routes.rules.some(r=>r.key===x.routeKey))throw Error("V6_NATIVE_AUTO_RULE");
  keys.add(x.routeKey);
 }
 return {exact,auto};
}
function v6NativeDiscover(core,format,table,snapshot,routes,excluded){
 const p=v6NativeSourcePolicy(table,routes),jobs=p.exact.filter(x=>x.privateApproved===true).map(x=>({...x,lane:"NATIVE"})),explicit=new Set(p.exact.map(x=>x.sourceId));
 if(p.auto.length){
  const policies=p.auto.map(x=>({routeKey:x.routeKey,routeRevision:x.routeRevision,privateApproved:true,publicPlacementRequested:false,representations:["NATIVE_TEXT"]}));
  const d=v6AutomaticDriveJobs(core,format,snapshot,routes,policies,excluded);
  for(const x of d.jobs){if(explicit.has(x.sourceId))continue;const grant=p.auto.find(g=>g.routeKey===x.autoRouteKey);jobs.push({lane:"NATIVE",sourceId:x.sourceId,sourceVersion:x.sourceVersion,sourceName:x.sourceName,sourceParentId:x.sourceParentId,privateApproved:true,autoRouteKey:x.autoRouteKey,autoRouteRevision:x.autoRouteRevision,captureImages:grant.captureImages,captureRevisionExports:grant.captureRevisionExports});}
 }
 if(jobs.length>100000)throw Error("V6_NATIVE_JOB_LIMIT");
 return jobs;
}
function v6NativeSourceCursor(jobs,prior,digest){
 const by=new Map();for(const j of jobs){if(by.has(j.sourceId))throw Error("V6_NATIVE_DUPLICATE_SOURCE");by.set(j.sourceId,j);}
 const keys=[...by.keys()].sort();if(!keys.length)return null;
 const valid=prior&&prior.digest===digest&&Number.isSafeInteger(prior.round)&&prior.round>=0&&typeof prior.last==="string",next=valid?keys.find(k=>k>prior.last):keys[0],key=next||keys[0],round=valid?prior.round+(next?0:1):0;
 if(!Number.isSafeInteger(round))throw Error("V6_NATIVE_CURSOR");
 return {job:by.get(key),cursor:{digest,last:key,round}};
}
function v6NativeEvidenceKey(digest,b,sourceId,sourceVersion,kind,item=""){
 const k=digest(v6NativeCanonical(["V6_NATIVE_EVIDENCE",b.writerId,b.rootId,b.folderId,sourceId,sourceVersion,kind,item]));
 if(!/^[a-f0-9]{64}$/.test(k))throw Error("V6_NATIVE_TASK_KEY");return k;
}
function v6NativeTaskPlan(digest,b,job,version,structure,index){
 const key=(kind,item="")=>v6NativeEvidenceKey(digest,b,job.sourceId,version,kind,item),tasks=[{kind:"COPY"},{kind:"STRUCTURE",key:key("STRUCTURE")},{kind:"REVISION_INDEX",key:key("REVISION_INDEX")}],valid=(r,kind)=>r&&r.phase==="VERIFIED"&&r.sourceId===job.sourceId&&r.sourceVersion===version&&r.kind===kind&&r.key===key(kind);
 const str=valid(structure,"STRUCTURE")?structure.summary:null,ri=valid(index,"REVISION_INDEX")?index.summary:null;
 function add(items,kind,check){
  if(!Array.isArray(items)||new Set(items).size!==items.length||items.some(x=>!check(x)))throw Error("V6_NATIVE_TASK_MANIFEST");
  if(tasks.length+items.length>1024)throw Error("V6_NATIVE_TASK_LIMIT");
  for(const x of items.slice().sort())tasks.push({kind,key:key(kind,x),...(kind==="IMAGE"?{locator:x}:{revisionId:x})});
 }
 if(job.captureImages===true&&str)add(str.imageLocators,"IMAGE",x=>typeof x==="string"&&x.length>0&&x.length<=4096);
 if(job.captureRevisionExports===true&&ri&&ri.apiPagesComplete===true&&ri.providerHistoryMayBeIncomplete===true)add(ri.revisionIds,"REVISION_DOCX",x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x));
 return tasks;
}
function v6NativeChooseTask(tasks,receipts,copy,round){
 if(!Array.isArray(tasks)||!tasks.length||!Array.isArray(receipts)||receipts.length!==tasks.length-1||!Number.isSafeInteger(round)||round<0)throw Error("V6_NATIVE_TASK_SELECTION");
 const pending=tasks.filter((t,i)=>i===0?copy?.phase!=="COPY_OBSERVED":receipts[i-1]?.phase!=="VERIFIED");
 // Keep visiting observed copies and evidence as well; no completion flag.
 if(!pending.length)return tasks[round%tasks.length];
 const fair=round%4===3,pool=fair?tasks:pending,ordinal=fair?Math.floor(round/4):round-Math.floor(round/4);
 return pool[ordinal%pool.length];
}
function novelV6NativeLane_(cfg,budget,atomic,readingOnly=false){
 const props=PropertiesService.getScriptProperties(),read=k=>JSON.parse(props.getProperty(k)||"null"),same=(x,y)=>NovelV5Store.canonical(x)===NovelV5Store.canonical(y),writer=ScriptApp.getScriptId(),b=cfg.bindings,name="NOVEL_V6_RUNTIME_JOBS_BINDING",inv=read("NOVEL_RULE_INVENTORY_CONFIG"),out=status=>({status,overall:"PARTIAL"});
 const otherIds=[];
 for(const k of ["NOVEL_V6_RUNTIME_JOBS_BINDING","NOVEL_V6_ROUTE_TABLE_BINDING","NOVEL_V6_SCOPE_POLICY_BINDING","NOVEL_V6_LEGACY_INDEX_BINDING","NOVEL_V6_GITHUB_READING_BINDING","NOVEL_V6_SYNTHETIC_FIXTURE_BINDING"]){const x=read(k);if(x)otherIds.push(...[x.fileId,x.folderId,x.controlFolderId].filter(Boolean));}
 if(inv?.v6ReadingBinding)otherIds.push(inv.v6ReadingBinding.folderId,inv.v6ReadingBinding.journalFolderId);
 const bind=validateV6NativeBindings(cfg,inv,otherIds,writer),setup=read("NOVEL_V6_NATIVE_SETUP_PROGRESS");
 if(!setup||setup.schema!==1||setup.next!==4||!same(setup.bindings,bind))return out("NATIVE_SETUP_REQUIRED");
 let held=false,view=null;
 if(readingOnly&&(cfg.privateRouteReadingApproved!==true||!b.reading||!v6ReadingSetupReady(cfg,inv,read("NOVEL_V6_READING_SETUP_PROGRESS"))))return out("NATIVE_ROUTE_READING_SETUP_REVIEW");
 const excluded=v6RuntimeExcludedIds(b,inv,props),cursorKey=readingOnly?"NOVEL_V6_ROUTE_NATIVE_READING_CURSOR":"NOVEL_V6_NATIVE_CURSOR";
 const selected=atomic(()=>{held=true;try{
  const table=novelV6FixedControl_(name,budget,()=>held);
  if(!table||table.schema!==1||table.ownerApproved!==true||!Number.isSafeInteger(table.revision)||table.revision<1||!Array.isArray(table.jobs))throw Error("V6_NATIVE_CONTROL");
  let routes=null,snapshot=null;
  if(Array.isArray(table.autoNative)&&table.autoNative.length){
   routes=novelV6ReadRouteTable_(()=>held,false).table;snapshot=novelV6ReadClaimSnapshotUnderLock_(()=>held,b.placement,false,"PRIVATE_USER");view=snapshot.artifactView;
  }else view=nsV6InventoryArtifactView_(inv,true).artifactView;
  const jobs=v6NativeDiscover(createRuleCore(),createV6FormatPolicy(),table,snapshot,routes,excluded).filter(j=>!readingOnly||typeof j.autoRouteKey==="string"),p=v6NativeSourceCursor(jobs,read(cursorKey),table.digest);
  if(!p)return null;
  const raw=JSON.stringify(p.cursor);props.setProperty(cursorKey,raw);if(props.getProperty(cursorKey)!==raw)throw Error("V6_NATIVE_CURSOR_READBACK");
  return {job:p.job,round:p.cursor.round,digest:table.digest};
 }finally{held=false;}});
 if(!selected)return out("NO_REVIEWED_NATIVE_SOURCES");
 const job=selected.job,core=createRuleCore(),deny=new Set([...excluded,...otherIds]);
 const nc=buildV6NativeJournal(NovelV5Store,novelV5PrivateIO_(bind.native.journalFolderId,writer),bind.native),ec=buildV6NativeEvidenceJournal(NovelV5Store,novelV5PrivateIO_(bind.evidence.journalFolderId,writer),bind.evidence);
 const wrap=j=>({...j,lock:fn=>j.lock(()=>{held=true;try{return fn();}finally{held=false;}})}),nj=wrap(nc),ej=wrap(ec);
 let io,version=null;
 function control(id,target){
  if(!held||id!==job.sourceId||deny.has(id)||!same(read("NOVEL_V6_RUNTIME_CONFIG"),cfg)||!same(read("NOVEL_RULE_INVENTORY_CONFIG"),inv)||!same(read("NOVEL_V6_NATIVE_SETUP_PROGRESS"),setup))return null;
  if(!same(target,bind.native)&&!same(target,bind.evidence))return null;
  const table=novelV6FixedControl_(name,budget,()=>held);if(!table||table.digest!==selected.digest)return null;
  const routes=job.autoRouteKey!==undefined?novelV6ReadRouteTable_(()=>held,false).table:null;
  // Validate all automatic policies only when their route table is present.
  const p=v6NativeSourcePolicy(routes?table:{...table,autoNative:[]},routes),explicit=p.exact.find(x=>x.sourceId===id);
  if(job.autoRouteKey===undefined){if(!explicit||explicit.privateApproved!==true||!same({...explicit,lane:"NATIVE"},job))return null;}
  else if(explicit)return null;
  const m=io.meta(id);
  if(!m||m.id!==id||m.mime!=="application/vnd.google-apps.document"||m.name!==job.sourceName||!same(m.parents,[job.sourceParentId])||m.trashed!==false||m.ownedByMe!==true||m.shared!==false||m.driveId||version&&m.version!==version||job.autoRouteKey!==undefined&&m.version!==job.sourceVersion||core.managedArtifact({...m,originMeta:{tags:m.appProperties||{}}},view))return null;
  let k=job.sourceParentId;const folders=Object.create(null),seen=new Set([id]);
  while(k!==target.rootId){
   if(seen.size>32||seen.has(k)||deny.has(k))return null;seen.add(k);
   const f=io.meta(k);if(!f||f.id!==k||f.mime!=="application/vnd.google-apps.folder"||f.trashed!==false||f.ownedByMe!==true||f.shared!==false||f.driveId||!Array.isArray(f.parents)||f.parents.length!==1)return null;
   folders[k]=f;k=f.parents[0];
  }
  let route=null;
  if(job.autoRouteKey!==undefined){
   const g=p.auto.find(x=>x.routeKey===job.autoRouteKey);route=core.resolve(routes,m,folders);
   if(!g||g.routeRevision!==job.autoRouteRevision||route.status!=="ROUTED"||route.routeKey!==g.routeKey||route.revision!==g.routeRevision||g.captureImages!==job.captureImages||g.captureRevisionExports!==job.captureRevisionExports)return null;
  }
  return {privateApproved:true,revision:table.revision,sourceParentId:job.sourceParentId,...(readingOnly&&route?{route,routes}: {})};
 }
 io=novelV6GasPrivateIO_({read:control},nj,budget);
 const m=io.meta(job.sourceId);if(!m||m.trashed!==false||m.mime!=="application/vnd.google-apps.document"||!/^[0-9]{1,40}$/.test(m.version||""))return out("NATIVE_SOURCE_REVIEW");
 version=m.version;
 if(readingOnly)return v6RunRouteNativeReading61(()=>ej.lock(()=>{
  const S=NovelV5Store,rsetup=read("NOVEL_V6_READING_SETUP_PROGRESS"),artifact=nsV6InventoryArtifactView_(inv,false);
  if(!v6ReadingSetupReady(cfg,inv,rsetup)||artifact.verified?.reading?.verifiedBinding!==true||artifact.verified?.evidence?.verifiedBinding!==true)return out("NATIVE_ROUTE_READING_SETUP_REVIEW");
  const rb=v6NativeReadingBinding(S,{...cfg,nativeReadingApproved:true},{...inv,nativeReadingApproved:true},writer,excluded.filter(x=>![b.reading.folderId,b.reading.journalFolderId].includes(x)));
  const ownerOnly=id=>{const p=novelV5Call_("drive",()=>Drive.Permissions.list(id,{fields:"nextPageToken,permissions(type,role)",supportsAllDrives:true}));return !!(p&&!p.nextPageToken&&p.permissions?.length===1&&p.permissions[0].type==="user"&&p.permissions[0].role==="owner");};
  const resolve=()=>{const g=io.control(job.sourceId,bind.evidence),live=io.meta(job.sourceId,true);return same(read("NOVEL_V6_READING_SETUP_PROGRESS"),rsetup)&&live?.version===version&&live.canDownload===true&&ownerOnly(job.sourceId)?v6RouteNativeGrant61(cfg,job,version,g,g?.routes):null;};
  const grant=resolve();if(!grant)return out("NATIVE_ROUTE_READING_GRANT_REVIEW");
  const current=()=>held&&same(grant,resolve()),journal=buildV6ReadingJournal(S,novelV5PrivateIO_(rb.journalFolderId,writer),rb,()=>held),codec={encode:s=>Utilities.newBlob(s,"text/html").getBytes(),decode:v6StrictUtf8};
  const evidence=p=>v6NativeReadingEvidenceView(S,{...novelV5PrivateIO_(bind.evidence.journalFolderId,writer),...io,current,ownerOnly},bind.evidence,{sourceId:p.sourceId,sourceVersion:p.sourceVersion,captureImages:job.captureImages},"OWNER");
  const result=createV6ReadingStore(createV6Reading()).nativeEdition({evidenceBinding:bind.evidence,targetIO:io,targetOwnerOnly:ownerOnly,journal,authorize:p=>same(p,grant)&&current(),evidence,reserve:()=>budget.reserve({fetch:24,drive:1},5000)},rb,grant,codec);
  return {...result,grant};
 }),job,version);
 const copyKey=io.digestText(JSON.stringify(["V6_NATIVE_COPY",bind.native.writerId,bind.native.rootId,bind.native.folderId,job.sourceId,version]));
 const cp=nj.lock(()=>{if(!io.control(job.sourceId,bind.native))return null;return {receipt:nj.get(copyKey)};});
 if(!cp)return out("NATIVE_SOURCE_REVIEW");
 const plan=ej.lock(()=>{
  const base=ej.getMany(["STRUCTURE","REVISION_INDEX"].map(k=>v6NativeEvidenceKey(io.digestText,bind.evidence,job.sourceId,version,k)));
  const tasks=v6NativeTaskPlan(io.digestText,bind.evidence,job,version,base[0],base[1]),records=ej.getMany(tasks.slice(1).map(x=>x.key));
  return {tasks,task:v6NativeChooseTask(tasks,records,cp.receipt,selected.round)};
 });
 const task=plan.task,work={sourceId:job.sourceId,sourceVersion:version,...(task.kind==="COPY"?{}:{kind:task.kind,...(task.locator!==undefined?{locator:task.locator}:{}),...(task.revisionId!==undefined?{revisionId:task.revisionId}:{})})},pipe=createV6Pipeline(createV6FormatPolicy(),createV6PrivateTransfer(),createV6Placement());
 const result=task.kind==="COPY"?pipe.nativeStep({nativePreserve:j=>novelV6NativePreserve_(bind.native,io,nj,budget,j)},work):pipe.nativeEvidenceStep({nativeEvidence:j=>novelV6NativeEvidence_(bind.evidence,io,ej,budget,j)},work);
 return {...result,nativeProgress:{task:task.kind,plannedItems:plan.tasks.length,historyOnly:true}};
}
function testV6NativeScheduling(){
 const out=[],ok=(n,x)=>{if(!x)throw Error(n);out.push(n)},fails=f=>{try{f();return false}catch(e){return true}},dg=s=>{let h=2166136261;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);},b={writerId:"writer",rootId:"root",folderId:"evidence",journalFolderId:"ej",scope:"PRIVATE_ISOLATED",approved:true,maxBytes:1024,allowInitialize:false},source={sourceId:"doc",sourceName:"章",sourceParentId:"src",privateApproved:true,captureImages:true,captureRevisionExports:true},version="7",key=k=>v6NativeEvidenceKey(dg,b,"doc",version,k);
 const table={nativeSources:[source,{sourceId:"deny",privateApproved:false}]};
 ok("explicit native approvals only",v6NativeDiscover(null,null,table,null,null,[]).length===1);
 ok("duplicate source approvals refused",fails(()=>v6NativeSourcePolicy({nativeSources:[source,source]},null)));
 ok("capture policy requires explicit booleans",fails(()=>v6NativeSourcePolicy({nativeSources:[{...source,captureImages:undefined}]},null)));
 const sources=[{...source,sourceId:"a"},{...source,sourceId:"b"}],p=v6NativeSourceCursor(sources,null,"digest"),q=v6NativeSourceCursor(sources,p.cursor,"digest"),z=v6NativeSourceCursor(sources,q.cursor,"digest");
 ok("source cursor completes one pass before next round",p.job.sourceId==="a"&&q.job.sourceId==="b"&&z.job.sourceId==="a"&&z.cursor.round===1);
 let tasks=v6NativeTaskPlan(dg,b,source,version,null,null);
 ok("first pass selects native copy",tasks.length===3&&v6NativeChooseTask(tasks,[null,null],null,0).kind==="COPY");
 const manifest={key:key("STRUCTURE"),kind:"STRUCTURE",phase:"VERIFIED",sourceId:"doc",sourceVersion:version,summary:{imageLocators:["a","b"],unresolved:[]}},index={key:key("REVISION_INDEX"),kind:"REVISION_INDEX",phase:"VERIFIED",sourceId:"doc",sourceVersion:version,summary:{revisionIds:["rev1"],apiPagesComplete:true,providerHistoryMayBeIncomplete:true}};
 tasks=v6NativeTaskPlan(dg,b,source,version,manifest,index);
 ok("verified manifests expand image and revision jobs",tasks.length===6&&tasks.filter(x=>x.kind==="IMAGE").length===2&&tasks.at(-1).revisionId==="rev1");
 ok("old source version does not authorize child work",v6NativeTaskPlan(dg,b,source,"8",manifest,index).length===3);
 ok("unverified manifest does not authorize child work",v6NativeTaskPlan(dg,b,source,version,{...manifest,phase:"WRITE_INTENT"},index).length===4);
 ok("image and revision export permission independent",v6NativeTaskPlan(dg,b,{...source,captureImages:false,captureRevisionExports:false},version,manifest,index).length===3);
 ok("duplicate manifest locators fail closed",fails(()=>v6NativeTaskPlan(dg,b,source,version,{...manifest,summary:{imageLocators:["a","a"]}},index)));
 const records=[manifest,index,null,null,null];
 ok("pending task takes priority over historical receipt",["IMAGE","REVISION_DOCX"].includes(v6NativeChooseTask(tasks,records,{phase:"COPY_OBSERVED"},2).kind));
 ok("rechecks include previously observed items",tasks.includes(v6NativeChooseTask(tasks,records,{phase:"COPY_OBSERVED"},3)));
 const four=tasks.slice(0,4),observed=[manifest,index,null],visited=new Set();
 for(let i=3;i<16;i+=4)visited.add(v6NativeChooseTask(four,observed,{phase:"COPY_OBSERVED"},i).kind);
 ok("fair slots rotate rather than repeating same item on multiple-of-four task count",visited.size===4);
 const t={writerId:"writer",rootId:"root",folderId:"raw",journalFolderId:"tj"},pbind={writerId:"writer",rootId:"root",mirrorId:"mirror",journalFolderId:"pj",anchor:[{id:"mirror"}]},n={...b,folderId:"native",journalFolderId:"nj"},cfg={writerId:"writer",isolated:true,bindings:{transfer:t,placement:pbind,native:n,nativeEvidence:b}},inv={writerId:"writer",rootId:"root",folderId:"inventory",v6TransferBinding:t,v6PlacementBinding:pbind,v6NativeBinding:n,v6NativeEvidenceBinding:b};
 ok("native storage distinct and exactly bound",validateV6NativeBindings(cfg,inv,[],"writer").native.folderId==="native");
 ok("private storage collision denied",fails(()=>validateV6NativeBindings(cfg,inv,["native"],"writer")));
 ok("inventory binding disagreement denied",fails(()=>validateV6NativeBindings(cfg,{...inv,v6NativeBinding:{...n,maxBytes:2}},[],"writer")));
 const routes={schema:1,revision:1,rules:[{key:"r",kind:"folder",sourceId:"src",parentId:"root",sourceName:"Gemini",destination:"小說/Test/01_章節/GEMINI_120章起",layout:"chapter",format:"auto",reviewed:true,projectId:"p",lineId:"l",edition:"parallel",firstChapter:120}]},folder=(id,name,parent)=>({id,name,mime:"application/vnd.google-apps.folder",version:"1",parents:[parent],epoch:"e"}),rows={src:folder("src","Gemini","root"),mirror:folder("mirror","小說","root"),doc:{id:"doc",name:"121_章",version:"7",mime:"application/vnd.google-apps.document",parents:["src"],epoch:"e",originMeta:{ownedByMe:true,shared:false,trashed:false,tags:{}}}},ledger={scope:"user",phase:"LIVE",complete:true,rows,epoch:"e",revision:1},snapshot={ledger,binding:{rootId:"root",mirrorId:"mirror",anchor:[{id:"mirror",name:"小說"}]},observed:{inventoryRevision:1,epoch:"e",sharedRosterEmpty:true},artifactView:null},auto={autoNative:[{routeKey:"r",routeRevision:1,privateApproved:true,captureImages:true,captureRevisionExports:false}]};
 const discover=t=>v6NativeDiscover(createRuleCore(),createV6FormatPolicy(),t,snapshot,routes,[]);
 ok("approved native route discovers Docs without per-file task",discover(auto).length===1&&discover(auto)[0].sourceVersion==="7"&&discover(auto)[0].captureImages===true);
 ok("explicit deny wins over approved route",discover({...auto,nativeSources:[{sourceId:"doc",privateApproved:false}]}).length===0);
 ok("stale route revision denied",fails(()=>discover({autoNative:[{...auto.autoNative[0],routeRevision:2}]})));
 return out;
}

/* A separate setup extension, pinned to the already completed base bootstrap.
 * It may create only empty journal checkpoints, never source copies or triggers.
 */
function validateV6NativeSetup(input,base,digest,writer,otherIds=[]){
 const {config,inventory,controls}=input||{};
 if(!config||config.nativeSetupApproved!==true)throw Error("V6_NATIVE_SETUP_APPROVAL");
 const b=validateV6NativeBindings(config,inventory,otherIds,writer),c={...config,bindings:{...config.bindings}},inv={...inventory};
 delete c.nativeSetupApproved;delete c.bindings.native;delete c.bindings.nativeEvidence;delete inv.v6NativeBinding;delete inv.v6NativeEvidenceBinding;
 const old={config:c,inventory:inv,controls},v=validateV6BootstrapConfig(c,inv,controls,writer);
 if(!base||base.schema!==1||base.next!==8||base.pin!==digest(old))throw Error("V6_NATIVE_SETUP_BASE_PIN");
 validateV6NativeBindings(config,inventory,[v.controlFolder,...v.controlFiles],writer);
 return b;
}
function createV6NativeSetup(env){
 const phases=["LAYOUT","NATIVE_JOURNAL","EVIDENCE_JOURNAL","VERIFY"];
 return {step(input){
  const bindings=env.validate(input),pin=env.digest(input);
  if(!/^[a-f0-9]{64}$/.test(pin||""))throw Error("V6_NATIVE_SETUP_PIN");
  let state=env.read();
  if(!state){if(!env.fresh())throw Error("V6_NATIVE_SETUP_EXISTING");state={schema:1,pin,bindings,next:0};env.write(state);}
  if(state.schema!==1||state.pin!==pin||env.canonical(state.bindings)!==env.canonical(bindings)||!Number.isSafeInteger(state.next)||state.next<0||state.next>4)throw Error("V6_NATIVE_SETUP_CHANGED");
  const phase=state.next===4?"VERIFY":phases[state.next];env.run(phase,bindings);
  if(env.digest(env.current())!==pin||env.canonical(env.read())!==env.canonical(state))throw Error("V6_NATIVE_SETUP_RACE");
  if(state.next<4){state={...state,next:state.next+1};env.write(state);}
  return {status:state.next===4?"NATIVE_SETUP_PRIVATE_READY":"NATIVE_SETUP_PROGRESS",phase,completed:state.next,total:4,activated:false,overall:"PARTIAL"};
 }};
}
function novelV6NativeSetupStep(){
 const props=PropertiesService.getScriptProperties(),read=k=>JSON.parse(props.getProperty(k)||"null"),writer=ScriptApp.getScriptId(),key="NOVEL_V6_NATIVE_SETUP_PROGRESS",base=read("NOVEL_V6_BOOTSTRAP_PROGRESS");
 const current=()=>({config:read("NOVEL_V6_RUNTIME_CONFIG"),inventory:read("NOVEL_RULE_INVENTORY_CONFIG"),controls:{jobs:read("NOVEL_V6_RUNTIME_JOBS_BINDING"),route:read("NOVEL_V6_ROUTE_TABLE_BINDING"),scope:read("NOVEL_V6_SCOPE_POLICY_BINDING")}});
 const input=current(),canonical=NovelV5Store.canonical,digest=x=>Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,canonical(x),Utilities.Charset.UTF_8).map(b=>((b+256)%256).toString(16).padStart(2,"0")).join(""),otherIds=[];
 for(const k of ["NOVEL_V6_LEGACY_INDEX_BINDING","NOVEL_V6_GITHUB_READING_BINDING","NOVEL_V6_SYNTHETIC_FIXTURE_BINDING"]){const b=read(k);if(b)otherIds.push(...[b.fileId,b.folderId,b.controlFolderId].filter(Boolean));}
 const validate=x=>validateV6NativeSetup(x,base,digest,writer,otherIds),bindings=validate(input);
 if(novelV5ActiveBudget_||ScriptApp.getProjectTriggers().length||props.getProperty("NOVEL_V6_RUNTIME_HEALTH"))throw Error("V6_NATIVE_SETUP_NOT_IDLE");
 const retry="NOVEL_V6_NATIVE_SETUP_RETRY",budget=NovelV5Budget.create(()=>Date.now(),()=>props.getProperty(retry),x=>props.setProperty(retry,String(x)),{ms:75000,fetch:0,drive:120,blob:50}),lock=LockService.getScriptLock();
 if(!lock.tryLock(5000))throw Error("V6_NATIVE_SETUP_BUSY");
 const scopes={NATIVE_JOURNAL:["v6_native_copy","v6_native_copy_binding"],EVIDENCE_JOURNAL:["v6_native_evidence","v6_native_evidence_binding"]};
 let held=true;
 function folder(id,empty){
  const m=novelV5Call_("drive",()=>Drive.Files.get(id,{fields:"id,mimeType,parents,ownedByMe,shared,trashed,driveId",supportsAllDrives:true})),p=novelV5Call_("drive",()=>Drive.Permissions.list(id,{fields:"nextPageToken,permissions(type,role)",supportsAllDrives:true}));
  if(!m||m.id!==id||m.mimeType!=="application/vnd.google-apps.folder"||m.ownedByMe!==true||m.shared!==false||m.trashed!==false||m.driveId||canonical(m.parents)!==canonical([bindings.native.rootId])||p.nextPageToken||p.permissions?.length!==1||p.permissions[0].type!=="user"||p.permissions[0].role!=="owner")throw Error("V6_NATIVE_SETUP_PRIVATE_FOLDER");
  if(empty){const r=novelV5Call_("drive",()=>Drive.Files.list({q:"'"+id+"' in parents and trashed=false",fields:"nextPageToken,incompleteSearch,files(id)",pageSize:2,spaces:"drive"}));if(r.incompleteSearch||r.nextPageToken||!Array.isArray(r.files)||r.files.length)throw Error("V6_NATIVE_SETUP_NONEMPTY");}
 }
 function run(phase){
  if(!held||digest(current())!==digest(input)||canonical(read("NOVEL_V6_BOOTSTRAP_PROGRESS"))!==canonical(base)||ScriptApp.getProjectTriggers().length||props.getProperty("NOVEL_V6_RUNTIME_HEALTH"))throw Error("V6_NATIVE_SETUP_RACE");
  if(novelV5Call_("drive",()=>Drive.Files.get("root",{fields:"id"})).id!==bindings.native.rootId)throw Error("V6_NATIVE_SETUP_ROOT");
  if(phase==="LAYOUT"){for(const x of Object.values(bindings)){folder(x.folderId,true);folder(x.journalFolderId,true);}return;}
  if(phase==="VERIFY"){
   for(const x of Object.values(bindings)){folder(x.folderId,true);folder(x.journalFolderId,false);}
   const v=nsV6InventoryArtifactView_(input.inventory,false).verified;
   if(!v.native||!v.evidence||!v.transfer||!v.placement)throw Error("V6_NATIVE_SETUP_VERIFY");
   return;
  }
  const b=phase==="NATIVE_JOURNAL"?bindings.native:bindings.evidence,[scope,seal]=scopes[phase],io=novelV5PrivateIO_(b.journalFolderId,writer),head=io.head(scope),prior=io.head(seal);
  folder(b.folderId,true);folder(b.journalFolderId,!head&&!prior);
  if(!!head!==!!prior)throw Error("V6_NATIVE_SETUP_PARTIAL_SEAL");
  const local={...io,lock:fn=>{if(!held)throw Error("V6_NATIVE_SETUP_LOCK");return fn();}},factory=phase==="NATIVE_JOURNAL"?buildV6NativeJournal:buildV6NativeEvidenceJournal;
  factory(NovelV5Store,local,{...b,allowInitialize:!head}).lock(()=>{});
 }
 novelV5ActiveBudget_=budget;
 try{return createV6NativeSetup({validate,digest,canonical,current,read:()=>read(key),write:x=>{const raw=JSON.stringify(x);props.setProperty(key,raw);if(props.getProperty(key)!==raw)throw Error("V6_NATIVE_SETUP_READBACK");},fresh:()=>!Object.values(scopes).flat().some(x=>props.getProperty("NOVEL_V5_HEAD_"+x)),run}).step(input);}
 catch(e){return {status:e?.v5Deferred?"NATIVE_SETUP_DEFERRED":"NATIVE_SETUP_REVIEW_REQUIRED",retryAt:Number(e?.retryAt)||null,overall:"PARTIAL",activated:false};}
 finally{held=false;novelV5ActiveBudget_=null;lock.releaseLock();}
}
function testV6NativeSetup(){
 const out=[],ok=(n,x)=>{if(!x)throw Error(n);out.push(n)},fails=f=>{try{f();return false}catch(e){return true}},canonical=NovelV5Store.canonical,dg=x=>{let h=2166136261;for(const c of canonical(x))h=Math.imul(h^c.charCodeAt(0),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);};
 const writer="writer",rootId="root",t={writerId:writer,rootId,folderId:"raw",journalFolderId:"tj",scope:"PRIVATE_ISOLATED",approved:true,maxBytes:1024,allowInitialize:false},p={writerId:writer,rootId,mirrorId:"mirror",journalFolderId:"pj",anchor:[{id:"mirror",name:"小說"}],isolated:true,maxBytes:1024,allowInitialize:false},g={repository:"Secileya/Novel",branch:"main",enabled:false,ownerApproved:false,maxBytes:1024},n={...t,folderId:"native",journalFolderId:"nj"},e={...t,folderId:"evidence",journalFolderId:"ej"};
 const config={writerId:writer,revision:1,bootstrapApproved:true,isolated:true,enabled:false,publicWritesEnabled:false,scheduleApproved:false,lanes:["INVENTORY"],bindings:{transfer:t,placement:p,git:g}},inventory={writerId:writer,rootId,folderId:"inventory",ownerApproved:true,separateStorageConfirmed:true,mode:"RULE_METADATA_ONLY",pageSize:100,v6TransferBinding:t,v6PlacementBinding:p},fixed=id=>({writerId:writer,fileId:id,folderId:"control",ownerApproved:true,bytes:2,digest:"a".repeat(64)}),controls={jobs:fixed("jobs"),route:{...fixed("route"),controlFolderId:"control"},scope:fixed("scope")},base={schema:1,next:8,pin:dg({config,inventory,controls})};
 const input={config:{...config,nativeSetupApproved:true,bindings:{...config.bindings,native:n,nativeEvidence:e}},inventory:{...inventory,v6NativeBinding:n,v6NativeEvidenceBinding:e},controls},validate=x=>validateV6NativeSetup(x,base,dg,writer);
 ok("extension pinned to completed disabled base bootstrap",validate(input).native.folderId==="native");
 ok("incomplete base never extends",fails(()=>validateV6NativeSetup(input,{...base,next:7},dg,writer)));
 ok("changed original base configuration refused",fails(()=>validate({...input,config:{...input.config,revision:2}})));
 ok("native layout cannot alias existing control folders",fails(()=>validateV6NativeSetup(input,base,dg,writer,["evidence"])));
 function fixture(){let f={state:null,input,ran:[],failure:null};f.env={validate,digest:dg,canonical,current:()=>f.input,read:()=>f.state,write:x=>{f.state=JSON.parse(JSON.stringify(x));},fresh:()=>true,run:k=>{f.ran.push(k);if(k===f.failure)throw Error("failure");}};f.step=()=>createV6NativeSetup(f.env).step(f.input);return f;}
 let f=fixture();ok("one setup stage per invocation",f.step().phase==="LAYOUT"&&f.state.next===1);
 f.failure="NATIVE_JOURNAL";ok("failed journal setup not advanced",fails(()=>f.step())&&f.state.next===1);
 f.failure=null;f.step();f.step();ok("both journals precede verification and no activation",f.step().status==="NATIVE_SETUP_PRIVATE_READY"&&f.state.next===4&&f.ran.at(-1)==="VERIFY");
 ok("completed extension verifies without reinitializing journals",f.step().phase==="VERIFY");
 return out;
}

function testV6SharedRuntime(make){
 const out=[],ok=(n,x)=>{if(!x)throw Error(n);out.push(n)};
 let s=null,seq=0,calls=[],cfg={enabled:true,isolated:true,writerId:"writer",revision:1,initializeHealth:true,lanes:["SHARED_INVENTORY","INVENTORY"]};
 const env={writerId:()=>"writer",now:()=>1000,day:()=>"1",uuid:()=>String(++seq),atomic:fn=>fn(),read:()=>s,write:v=>s=JSON.parse(JSON.stringify(v)),run:k=>{calls.push(k);return {status:"SHARED_SCOPE_PAGE_RECORDED",sharedProgress:{round:2,rosterComplete:true,observed:3,historical:1,live:1,review:1,privateId:"SECRET",freshWholeScope:true}};}};
 ok("shared lane explicit opt in",make(env).tick(cfg).status==="RUNTIME_CONFIG_REQUIRED"&&calls.length===0);
 cfg.sharedMetadataApproved=true;
 const x=make(env).tick(cfg);
 ok("shared lane health redacts private metadata and refuses global freshness",x.lane==="SHARED_INVENTORY"&&x.health.sharedProgress.live===1&&x.health.sharedProgress.freshWholeScope===false&&!JSON.stringify(s).includes("SECRET"));
 ok("shared census preserves ordinary lane fairness",make(env).tick(cfg).lane==="INVENTORY");
 ok("invalid census counts rejected",v6SafeSharedProgress({round:1,observed:1,historical:0,live:1,review:1,rosterComplete:true})===null);
 return out;
}

function testV6VisibleRuntime(make){
 const out=[],ok=(n,x)=>{if(!x)throw Error(n);out.push(n)};
 let s=null,seq=0,calls=[],cfg={enabled:true,isolated:true,writerId:"writer",revision:1,initializeHealth:true,sharedMetadataApproved:true,lanes:["SHARED_VISIBILITY","SHARED_INVENTORY","INVENTORY"]};
 const env={writerId:()=>"writer",now:()=>1000,day:()=>"1",uuid:()=>String(++seq),atomic:fn=>fn(),read:()=>s,write:v=>s=JSON.parse(JSON.stringify(v)),run:k=>{calls.push(k);return {status:"VISIBLE_PAGE_RECORDED",visibleProgress:{revision:2,phase:"CHANGE_REPLAY",snapshotObserved:true,freshWholeScope:true,privateId:"SECRET"}};}};
 ok("inclusive visibility lane needs additional explicit opt in",make(env).tick(cfg).status==="RUNTIME_CONFIG_REQUIRED"&&calls.length===0);
 cfg.sharedVisibilityApproved=true;cfg.sharedMetadataApproved=false;
 ok("inclusive visibility cannot bypass shared metadata opt in",make(env).tick(cfg).status==="RUNTIME_CONFIG_REQUIRED"&&calls.length===0);
 cfg.sharedMetadataApproved=true;const x=make(env).tick(cfg);
 ok("visible health redacts private metadata and refuses nonterminal/global completeness",x.lane==="SHARED_VISIBILITY"&&x.health.visibleProgress.phase==="CHANGE_REPLAY"&&!x.health.visibleProgress.snapshotObserved&&!x.health.visibleProgress.freshWholeScope&&!JSON.stringify(s).includes("SECRET"));
 ok("independent scope wheels retain fairness",make(env).tick(cfg).lane==="SHARED_INVENTORY"&&make(env).tick(cfg).lane==="INVENTORY"&&make(env).tick(cfg).lane==="SHARED_VISIBILITY");
 ok("invalid visible health input rejected",v6SafeVisibleProgress({revision:-1,phase:"LIVE",snapshotObserved:true})===null&&v6SafeVisibleProgress({revision:1,phase:"SECRET",snapshotObserved:true})===null);
 return out;
}

/* 39-A: disabled private reading journal registration, after native setup.
 * No source read, public placement, schedule, folder creation or activation. */
function validateV6ReadingSetup(input,base,nativeProgress,digest,writer,extraIds=[]){
 const {config,inventory,controls}=input||{},S=NovelV5Store;
 if(!config||!inventory||config.readingSetupApproved!==true||config.nativeReadingApproved===true||inventory.nativeReadingApproved===true)throw Error("V6_READING_SETUP_APPROVAL");
 const c={...config,bindings:{...config.bindings}},inv={...inventory};
 delete c.readingSetupApproved;delete c.bindings.reading;delete inv.v6ReadingBinding;
 const prior={config:c,inventory:inv,controls},n=validateV6NativeSetup(prior,base,digest,writer,extraIds);
 if(!nativeProgress||nativeProgress.schema!==1||nativeProgress.next!==4||nativeProgress.pin!==digest(prior)||S.canonical(nativeProgress.bindings)!==S.canonical(n))throw Error("V6_READING_SETUP_NATIVE_PIN");
 const ids=[...extraIds,...Object.values(controls).flatMap(x=>[x.fileId,x.folderId,x.controlFolderId].filter(Boolean))];
 // Reuse edition binding validation; temporary flags are never persisted.
 return v6NativeReadingBinding(S,{...config,nativeReadingApproved:true},{...inventory,nativeReadingApproved:true},writer,ids);
}
function v6ReadingSetupReady(cfg,inv,state){
 const b=cfg?.bindings?.reading,i=inv?.v6ReadingBinding,S=NovelV5Store;
 if(cfg?.readingSetupApproved===true)return false;
 if(!b&&!i&&!state)return true;
 return !!(b&&i&&state?.schema===1&&state.next===3&&/^[a-f0-9]{64}$/.test(state.pin||"")&&b.allowInitialize===false&&S.canonical(b)===S.canonical(i)&&S.canonical(b)===S.canonical(state.binding||null));
}
function createV6ReadingSetup(env){
 const phases=["LAYOUT","JOURNAL","VERIFY"];
 return {step(input){
  const b=env.validate(input),pin=env.digest(input);
  if(!/^[a-f0-9]{64}$/.test(pin||""))throw Error("V6_READING_SETUP_PIN");
  let state=env.read();
  if(!state){if(!env.fresh())throw Error("V6_READING_SETUP_EXISTING");state={schema:1,pin,binding:b,next:0};env.write(state);}
  const check=()=>{if(env.digest(env.current())!==pin||env.canonical(env.read())!==env.canonical(state))throw Error("V6_READING_SETUP_RACE");};
  if(state.schema!==1||state.pin!==pin||env.canonical(state.binding)!==env.canonical(b)||!Number.isSafeInteger(state.next)||state.next<0||state.next>3)throw Error("V6_READING_SETUP_CHANGED");
  const phase=state.next===3?"VERIFY":phases[state.next];check();env.run(phase,b);check();
  if(state.next<3){state={...state,next:state.next+1};env.write(state);}
  return {status:state.next===3?"READING_SETUP_PRIVATE_READY":"READING_SETUP_PROGRESS",phase,completed:state.next,total:3,activated:false,sourceAccessApproved:false,overall:"PARTIAL"};
 }};
}
function novelV6ReadingSetupStep(){
 const props=PropertiesService.getScriptProperties(),read=k=>JSON.parse(props.getProperty(k)||"null"),writer=ScriptApp.getScriptId(),key="NOVEL_V6_READING_SETUP_PROGRESS",baseKey="NOVEL_V6_BOOTSTRAP_PROGRESS",nativeKey="NOVEL_V6_NATIVE_SETUP_PROGRESS";
 const S=NovelV5Store,canonical=S.canonical,digest=x=>Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,canonical(x),Utilities.Charset.UTF_8).map(b=>((b+256)%256).toString(16).padStart(2,"0")).join("");
 const names=["NOVEL_V6_LEGACY_INDEX_BINDING","NOVEL_V6_GITHUB_READING_BINDING","NOVEL_V6_SYNTHETIC_FIXTURE_BINDING","NOVEL_V6_SHARED_PRESERVATION_CONTROL_BINDING"],raw=Object.fromEntries(names.map(k=>[k,props.getProperty(k)])),extraIds=Object.values(raw).filter(Boolean).map(s=>JSON.parse(s)).filter(Boolean).flatMap(x=>[x.fileId,x.folderId,x.controlFolderId].filter(Boolean));
 const current=()=>({config:read("NOVEL_V6_RUNTIME_CONFIG"),inventory:read("NOVEL_RULE_INVENTORY_CONFIG"),controls:{jobs:read("NOVEL_V6_RUNTIME_JOBS_BINDING"),route:read("NOVEL_V6_ROUTE_TABLE_BINDING"),scope:read("NOVEL_V6_SCOPE_POLICY_BINDING")}});
 const base=read(baseKey),native=read(nativeKey),input=current(),validate=x=>validateV6ReadingSetup(x,base,native,digest,writer,extraIds),b=validate(input);
 const idle=()=>!ScriptApp.getProjectTriggers().length&&!props.getProperty("NOVEL_V6_RUNTIME_HEALTH");
 if(novelV5ActiveBudget_||!idle())throw Error("V6_READING_SETUP_NOT_IDLE");
 const retry="NOVEL_V6_READING_SETUP_RETRY",budget=NovelV5Budget.create(()=>Date.now(),()=>props.getProperty(retry),x=>props.setProperty(retry,String(x)),{ms:75000,fetch:0,drive:120,blob:50}),lock=LockService.getScriptLock();
 if(!lock.tryLock(5000))throw Error("V6_READING_SETUP_BUSY");
 let held=true;
 const guard=()=>{if(!held||!idle()||digest(current())!==digest(input)||canonical(read(baseKey))!==canonical(base)||canonical(read(nativeKey))!==canonical(native)||!names.every(k=>props.getProperty(k)===raw[k]))throw Error("V6_READING_SETUP_RACE");};
 function folder(id,empty){
  const m=novelV5Call_("drive",()=>Drive.Files.get(id,{fields:"id,mimeType,parents,ownedByMe,shared,trashed,driveId",supportsAllDrives:true})),p=novelV5Call_("drive",()=>Drive.Permissions.list(id,{fields:"nextPageToken,permissions(type,role)",supportsAllDrives:true}));
  if(!m||m.id!==id||m.mimeType!=="application/vnd.google-apps.folder"||m.ownedByMe!==true||m.shared!==false||m.trashed!==false||m.driveId||canonical(m.parents)!==canonical([b.rootId])||p.nextPageToken||p.permissions?.length!==1||p.permissions[0].type!=="user"||p.permissions[0].role!=="owner")throw Error("V6_READING_SETUP_PRIVATE_FOLDER");
  if(empty){const r=novelV5Call_("drive",()=>Drive.Files.list({q:"'"+id+"' in parents and trashed=false",fields:"nextPageToken,incompleteSearch,files(id)",pageSize:2,spaces:"drive"}));if(r.incompleteSearch||r.nextPageToken||!Array.isArray(r.files)||r.files.length)throw Error("V6_READING_SETUP_NONEMPTY");}
 }
 function run(phase){
  guard();
  if(novelV5Call_("drive",()=>Drive.Files.get("root",{fields:"id"})).id!==b.rootId)throw Error("V6_READING_SETUP_ROOT");
  const priorInv={...input.inventory};delete priorInv.v6ReadingBinding;
  const prior=nsV6InventoryArtifactView_(priorInv,false);
  if(!["transfer","placement","native","evidence"].every(k=>prior.verified?.[k]?.verifiedBinding===true))throw Error("V6_READING_SETUP_BASE_ARTIFACT");
  folder(b.folderId,true);
  const io=novelV5PrivateIO_(b.journalFolderId,writer),head=io.head("v6_reading"),seal=io.head("v6_reading_binding");
  if(phase==="LAYOUT"){if(head||seal)throw Error("V6_READING_SETUP_EXISTING");folder(b.journalFolderId,true);guard();prior.recheck();return;}
  if(!!head!==!!seal)throw Error("V6_READING_SETUP_PARTIAL_SEAL");
  if(phase==="VERIFY"&&!head)throw Error("V6_READING_SETUP_MISSING_SEAL");
  folder(b.journalFolderId,!head);guard();prior.recheck();
  const local={...io,lock:fn=>{guard();return fn();}},snapshot=buildV6ReadingJournal(S,local,{...b,allowInitialize:phase==="JOURNAL"&&!head},()=>held).snapshot();
  if(snapshot.revision!==0||snapshot.rows.length)throw Error("V6_READING_SETUP_NOT_EMPTY_JOURNAL");
  if(phase==="VERIFY"){const checked=nsV6InventoryArtifactView_(input.inventory,false);if(checked.verified?.reading?.verifiedBinding!==true)throw Error("V6_READING_SETUP_VERIFY");checked.recheck();}
  folder(b.folderId,true);folder(b.journalFolderId,false);guard();prior.recheck();
 }
 novelV5ActiveBudget_=budget;
 try{return createV6ReadingSetup({validate,digest,canonical,current,read:()=>read(key),write:x=>{guard();const s=JSON.stringify(x);props.setProperty(key,s);if(props.getProperty(key)!==s)throw Error("V6_READING_SETUP_READBACK");},fresh:()=>!["v6_reading","v6_reading_binding"].some(k=>props.getProperty("NOVEL_V5_HEAD_"+k)),run}).step(input);}
 catch(e){return {status:e?.v5Deferred?"READING_SETUP_DEFERRED":"READING_SETUP_REVIEW_REQUIRED",retryAt:Number(e?.retryAt)||null,overall:"PARTIAL",activated:false,sourceAccessApproved:false};}
 finally{held=false;novelV5ActiveBudget_=null;lock.releaseLock();}
}
function testV6ReadingSetup(){
 const out=[],ok=(n,x)=>{if(!x)throw Error(n);out.push(n)},fails=f=>{try{f();return false}catch(e){return true}},canonical=NovelV5Store.canonical,dg=x=>{let h=2166136261;for(const c of canonical(x))h=Math.imul(h^c.charCodeAt(0),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);};
 const writer="writer",rootId="root",t={writerId:writer,rootId,folderId:"raw",journalFolderId:"tj",scope:"PRIVATE_ISOLATED",approved:true,maxBytes:1024,allowInitialize:false},p={writerId:writer,rootId,mirrorId:"mirror",journalFolderId:"pj",anchor:[{id:"mirror",name:"小說"}],isolated:true,maxBytes:1024,allowInitialize:false},g={repository:"Secileya/Novel",branch:"main",enabled:false,ownerApproved:false,maxBytes:1024},n={...t,folderId:"native",journalFolderId:"nj"},e={...t,folderId:"evidence",journalFolderId:"ej"},b={...t,folderId:"reading",journalFolderId:"rj"};
 const config={writerId:writer,revision:1,bootstrapApproved:true,isolated:true,enabled:false,publicWritesEnabled:false,scheduleApproved:false,lanes:["INVENTORY"],bindings:{transfer:t,placement:p,git:g}},inventory={writerId:writer,rootId,folderId:"inventory",ownerApproved:true,separateStorageConfirmed:true,mode:"RULE_METADATA_ONLY",pageSize:100,v6TransferBinding:t,v6PlacementBinding:p},fixed=id=>({writerId:writer,fileId:id,folderId:"control",ownerApproved:true,bytes:2,digest:"a".repeat(64)}),controls={jobs:fixed("jobs"),route:{...fixed("route"),controlFolderId:"control"},scope:fixed("scope")},base={schema:1,next:8,pin:dg({config,inventory,controls})};
 const prior={config:{...config,nativeSetupApproved:true,bindings:{...config.bindings,native:n,nativeEvidence:e}},inventory:{...inventory,v6NativeBinding:n,v6NativeEvidenceBinding:e},controls},native={schema:1,next:4,pin:dg(prior),bindings:{native:n,evidence:e}};
 const input={config:{...prior.config,readingSetupApproved:true,bindings:{...prior.config.bindings,reading:b}},inventory:{...prior.inventory,v6ReadingBinding:b},controls},validate=x=>validateV6ReadingSetup(x,base,native,dg,writer);
 ok("exact disabled base and native pins",validate(input).folderId==="reading");
 ok("native incomplete rejected",fails(()=>validateV6ReadingSetup(input,base,{...native,next:3},dg,writer)));
 ok("native binding changed rejected",fails(()=>validateV6ReadingSetup(input,base,{...native,bindings:{native:e,evidence:n}},dg,writer)));
 ok("no source access while registering",fails(()=>validate({...input,config:{...input.config,nativeReadingApproved:true}}))&&fails(()=>validate({...input,inventory:{...input.inventory,nativeReadingApproved:true}})));
 ok("no enablement or scheduling",fails(()=>validate({...input,config:{...input.config,enabled:true}}))&&fails(()=>validate({...input,config:{...input.config,scheduleApproved:true}})));
 ok("explicit setup approval",fails(()=>validate({...input,config:{...input.config,readingSetupApproved:false}})));
 ok("extra control collision",fails(()=>validateV6ReadingSetup(input,base,native,dg,writer,["rj"])));
 const active={...input.config,readingSetupApproved:false},done={schema:1,next:3,pin:dg(input),binding:b};
 ok("legacy no reading binding remains eligible",v6ReadingSetupReady(config,inventory,null));
 ok("configured reading requires completed setup",!v6ReadingSetupReady(active,input.inventory,null)&&!v6ReadingSetupReady(active,input.inventory,{...done,next:2}));
 ok("setup flag must be retired before use",!v6ReadingSetupReady(input.config,input.inventory,done));
 ok("completed matching binding eligible",v6ReadingSetupReady(active,input.inventory,done));
 ok("changed or orphaned binding blocked",!v6ReadingSetupReady(active,{...input.inventory,v6ReadingBinding:e},done)&&!v6ReadingSetupReady(config,inventory,done));
 function fixture(){let f={state:null,input,ran:[],failure:null,fresh:true};f.env={validate,digest:dg,canonical,current:()=>f.input,read:()=>f.state,write:x=>{f.state=JSON.parse(JSON.stringify(x));},fresh:()=>f.fresh,run:k=>{f.ran.push(k);if(k===f.failure)throw Error("failure");}};f.step=()=>createV6ReadingSetup(f.env).step(f.input);return f;}
 let f=fixture();f.fresh=false;ok("unregistered pre-existing journal refused",fails(()=>f.step())&&f.state===null);
 f=fixture();ok("one phase at a time",f.step().phase==="LAYOUT"&&f.state.next===1);
 f.failure="JOURNAL";ok("failed write never advances",fails(()=>f.step())&&f.state.next===1);
 f.failure=null;ok("journal before verify",f.step().phase==="JOURNAL"&&f.state.next===2);
 const v=f.step();ok("verified without activation or source grant",v.status==="READING_SETUP_PRIVATE_READY"&&v.activated===false&&v.sourceAccessApproved===false);
 ok("rerun only verifies",f.step().phase==="VERIFY"&&f.state.next===3);
 f=fixture();f.step();f.input={...input,inventory:{...input.inventory,v6ReadingBinding:{...b,folderId:"changed"}}};ok("changed binding rejected",fails(()=>f.step())&&f.state.next===1);
 f=fixture();f.env.run=()=>{f.state={...f.state,next:2};};ok("concurrent progress change rejected",fails(()=>f.step()));
 return out;
}

/* Owner-run emergency stop for this isolated candidate only. Never restore
 * older data, remove another handler, reset journals, or touch V3. */
function v6PauseRuntime(env){
 return env.atomic(()=>{
  const c=env.config(),h=env.health(),writer=env.writerId(),same=(a,b)=>env.canonical(a)===env.canonical(b);
  if(!c||c.writerId!==writer||c.isolated!==true||!Number.isSafeInteger(c.revision)||c.revision<1||c.revision>=Number.MAX_SAFE_INTEGER||c.bootstrapApproved===true||c.nativeSetupApproved===true||c.readingSetupApproved===true)throw Error("V6_PAUSE_CONFIG");
  const active=h?.lease||null;
  if(active&&(!Number.isSafeInteger(active.until)||typeof active.id!=="string"))throw Error("V6_PAUSE_LEASE");
  const disabled=c.enabled===false&&c.publicWritesEnabled===false&&c.scheduleApproved===false, next=disabled?c:{...c,revision:c.revision+1,enabled:false,publicWritesEnabled:false,scheduleApproved:false};
  if(!disabled){
   // Save a private fingerprint and disabled revision for diagnostics. Never
   // duplicate credential-bearing configuration or automatically re-enable.
   env.record({schema:1,writer,priorRevision:c.revision,disabledRevision:next.revision,priorDigest:env.digest(env.canonical(c)),disabledDigest:env.digest(env.canonical(next)),at:env.now()});
   if(!same(env.config(),c))throw Error("V6_PAUSE_CONFIG_CHANGED");
   env.write(next);
  }
  if(!same(env.config(),next))throw Error("V6_PAUSE_READBACK");
  const targets=()=>env.triggers().filter(x=>x.handler==="novelV6RuntimeTick");
  // Disabling first prevents a stale pre-lock scheduler from starting work.
  // An active or interrupted lease is never cleared by this operation.
  if(active&&active.until>env.now())return {status:"PAUSED_DRAINING",overall:"PARTIAL",enabled:false,remainingTriggers:targets().length,leaseRetained:true,dataChanged:false};
  for(const t of targets())env.remove(t);
  const remaining=targets().length;
  return {status:remaining?"PAUSED_TRIGGER_REVIEW":active?"PAUSED_INTERRUPTED_LEASE_REVIEW":"PAUSED",overall:"PARTIAL",enabled:false,remainingTriggers:remaining,leaseRetained:!!active,dataChanged:false};
 });
}
function novelV6RuntimePause(){
 const p=PropertiesService.getScriptProperties(),k="NOVEL_V6_RUNTIME_CONFIG",read=x=>JSON.parse(p.getProperty(x)||"null"),write=(x,v)=>{const raw=JSON.stringify(v);p.setProperty(x,raw);if(p.getProperty(x)!==raw)throw Error("V6_PAUSE_READBACK");};
 const env={atomic:f=>{const l=LockService.getScriptLock();if(!l.tryLock(5000))throw Error("V6_RUNTIME_BUSY");try{return f();}finally{l.releaseLock();}},config:()=>read(k),health:()=>read("NOVEL_V6_RUNTIME_HEALTH"),writerId:()=>ScriptApp.getScriptId(),canonical:NovelV5Store.canonical,digest:s=>Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,s,Utilities.Charset.UTF_8).map(b=>((b+256)%256).toString(16).padStart(2,"0")).join(""),now:()=>Date.now(),record:v=>write("NOVEL_V6_LAST_PAUSE",v),write:v=>write(k,v),triggers:()=>ScriptApp.getProjectTriggers().map(t=>({handler:t.getHandlerFunction(),trigger:t})),remove:x=>{if(x.handler!=="novelV6RuntimeTick"||x.trigger.getHandlerFunction()!==x.handler)throw Error("V6_PAUSE_TRIGGER");ScriptApp.deleteTrigger(x.trigger);}};
 const out=v6PauseRuntime(env);console.log(JSON.stringify(out));return out;
}
/* 66: owner-invoked PRIVATE resume of a previously sealed pause.
 * The journal holds fingerprints only; never restores a credential, policy,
 * public writer, or V3 trigger. A clock trigger is established while disabled
 * so a lost reply cannot activate an untracked worker. */
function v6ResumePrivateRuntime66(env){
 const out=(status,extra={})=>({status,overall:"PARTIAL",publicWritesAuthorized:false,v3Changed:false,cutoverAuthorized:false,...extra}),hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),same=(a,b)=>env.canonical(a)===env.canonical(b),hash=x=>env.digest(env.canonical(x));
 return env.atomic(()=>{
  const c=env.config(),p=env.pause(),writer=env.writerId(),git=c?.bindings?.git;
  if(!c||c.writerId!==writer||c.isolated!==true||!Number.isSafeInteger(c.revision)||c.revision<2||c.revision>=Number.MAX_SAFE_INTEGER||c.bootstrapApproved===true||c.nativeSetupApproved===true||c.readingSetupApproved===true||c.publicWritesEnabled!==false||!git||git.enabled!==false||git.ownerApproved!==false||c.githubReading62||c.scopedPublication58===true||!Array.isArray(c.lanes)||!c.lanes.length||new Set(c.lanes).size!==c.lanes.length||c.lanes.includes("GITHUB_READING")||![5,10,15,30].includes(c.intervalMinutes))return out("PRIVATE_RESUME_CONFIG_REVIEW");
  if(!p||p.schema!==1||p.writer!==writer||!Number.isSafeInteger(p.priorRevision)||p.priorRevision<1||p.disabledRevision!==p.priorRevision+1||!hex(p.priorDigest)||!hex(p.disabledDigest)||!Number.isSafeInteger(p.at)||p.at<0)return out("PRIVATE_RESUME_PAUSE_REQUIRED");
  const disabled=c.enabled===false&&c.scheduleApproved===false,active=c.enabled===true&&c.scheduleApproved===true;
  if(!disabled&&!active)return out("PRIVATE_RESUME_CONFIG_REVIEW");
  const base=disabled?c:{...c,revision:c.revision-1,enabled:false,scheduleApproved:false},target={...base,revision:base.revision+1,enabled:true,scheduleApproved:true};
  if(base.revision!==p.disabledRevision||hash(base)!==p.disabledDigest||!hex(hash(target)))return out("PRIVATE_RESUME_PAUSE_CHANGED");
  if(!v6RuntimeConfigValid67(target,writer))return out("PRIVATE_RESUME_CONFIG_REVIEW");
  const intent={schema:1,writer,pauseDigest:hash(p),baseDigest:p.disabledDigest,targetDigest:hash(target),disabledRevision:base.revision,targetRevision:target.revision};
  let prior=env.intent();
  const older=prior&&prior.schema===1&&prior.writer===writer&&Number.isSafeInteger(prior.targetRevision)&&prior.targetRevision<base.revision;
  if(prior&&!same(prior,intent)&&!older)return out("PRIVATE_RESUME_INTENT_REVIEW");
  const triggers=()=>env.triggers(),valid=v6ClockRoster66;
  let t=triggers();if(!valid(t))return out("PRIVATE_RESUME_TRIGGER_REVIEW");
  if(active){
   if(!same(prior,intent)||t.length!==1||!env.current())return out("PRIVATE_RESUME_ACTIVE_REVIEW");
   return out("PRIVATE_RUNTIME_ALREADY_RESUMED",{activated:true,schedulePresent:true});
  }
  if(env.health()?.lease)return out("PRIVATE_RESUME_LEASE_REVIEW",{leaseRetained:true});
  if(!env.current()||env.ready(target)!==true)return out("PRIVATE_RESUME_PREREQUISITES_REVIEW");
  if(!prior||older){
   if(t.length)return out("PRIVATE_RESUME_TRIGGER_REVIEW");
   env.saveIntent(intent);prior=env.intent();
  }
  const guard=()=>same(env.intent(),intent)&&same(env.config(),base)&&same(env.pause(),p)&&!env.health()?.lease&&env.current();
  if(!guard())return out("PRIVATE_RESUME_INPUT_CHANGED");
  t=triggers();if(!valid(t))return out("PRIVATE_RESUME_TRIGGER_REVIEW");
  if(!t.length)env.create(target.intervalMinutes);
  t=triggers();if(!valid(t)||t.length!==1)return out("PRIVATE_RESUME_TRIGGER_REVIEW");
  if(!guard()||env.ready(target)!==true)return out("PRIVATE_RESUME_INPUT_CHANGED",{schedulePresent:true,activated:false});
  // Trigger creation is complete; if config save fails, the existing trigger
  // sees a disabled configuration. Retry uses the same sealed intent.
  env.saveConfig(target);
  if(!same(env.config(),target)||!same(env.intent(),intent)||!env.current())throw Error("V6_PRIVATE_RESUME_READBACK");
  return out("PRIVATE_RUNTIME_RESUMED",{activated:true,schedulePresent:true});
 });
}
function novelV6ResumePrivateRuntime66(){
 const p=PropertiesService.getScriptProperties(),S=NovelV5Store,writer=ScriptApp.getScriptId(),key="NOVEL_V6_RUNTIME_CONFIG",pauseKey="NOVEL_V6_LAST_PAUSE",intentKey="NOVEL_V6_PRIVATE_RESUME_66",read=k=>JSON.parse(p.getProperty(k)||"null"),digest=s=>Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,s,Utilities.Charset.UTF_8).map(n=>((n+256)%256).toString(16).padStart(2,"0")).join("");
 const out=status=>({status,overall:"PARTIAL",publicWritesAuthorized:false,v3Changed:false,cutoverAuthorized:false});
 if(novelV5ActiveBudget_)return out("PRIVATE_RESUME_BUSY");
 const cfgRaw=p.getProperty(key),cfg=JSON.parse(cfgRaw||"null"),names=[pauseKey,"NOVEL_V6_BOOTSTRAP_PROGRESS","NOVEL_V6_NATIVE_SETUP_PROGRESS","NOVEL_RULE_INVENTORY_CONFIG","NOVEL_V6_READING_SETUP_PROGRESS",V6_PRIVATE_START_KEY_49,V6_PRIVATE_CONTROL_ACTIVE,V6_PRIVATE_CONTROL_PENDING,"NOVEL_V6_RUNTIME_JOBS_BINDING","NOVEL_V6_ROUTE_TABLE_BINDING","NOVEL_V6_SCOPE_POLICY_BINDING","NOVEL_V6_PRIVATE_REVIEW_INPUT","NOVEL_V6_LEGACY_INDEX_BINDING"],raw=names.map(k=>p.getProperty(k)),v=raw.map(x=>JSON.parse(x||"null"));
 if(!cfg||cfg.writerId!==writer||!v[5]||!v[6]||!v[0]||!p.getProperty("NOVEL_V6_GITHUB_TOKEN"))return out("PRIVATE_RESUME_PREREQUISITES_REVIEW");
 let cap=null;if(cfg.enabled===false){cap=novelV6PreviewReviewedMirror();if(cap.status!=="CAPACITY_BASELINE_SUFFICIENT")return out("PRIVATE_RESUME_CAPACITY_REVIEW");}
 const w=v6EffectivePrivateControl(p,"NOVEL_V6_RUNTIME_JOBS_BINDING",writer);
 const current=()=>names.every((k,i)=>p.getProperty(k)===raw[i])&&!!w.active&&w.current()&&!!p.getProperty("NOVEL_V6_GITHUB_TOKEN");
 const l=LockService.getScriptLock();if(!l.tryLock(5000))return out("PRIVATE_RESUME_BUSY");
 try{
  if(p.getProperty(key)!==cfgRaw||!current())return out("PRIVATE_RESUME_INPUT_CHANGED");
  const write=(k,x)=>{const text=JSON.stringify(x);p.setProperty(k,text);if(p.getProperty(k)!==text)throw Error("V6_PRIVATE_RESUME_READBACK");};
  return v6ResumePrivateRuntime66({atomic:f=>f(),writerId:()=>writer,canonical:S.canonical,digest,config:()=>read(key),pause:()=>read(pauseKey),intent:()=>read(intentKey),health:()=>read("NOVEL_V6_RUNTIME_HEALTH"),current,ready:c=>!!cap&&cap.status==="CAPACITY_BASELINE_SUFFICIENT"&&v[1]?.schema===1&&v[1].next===8&&v[2]?.schema===1&&v[2].next===4&&v[4]?.schema===1&&v[4].next===3&&v6RuntimeSchedulePrerequisites66(c,writer,...v.slice(1,5)),saveIntent:x=>write(intentKey,x),saveConfig:x=>write(key,x),triggers:v6RuntimeClockTriggers66,create:n=>ScriptApp.newTrigger("novelV6RuntimeTick").timeBased().everyMinutes(n).create()});
 }finally{l.releaseLock();}
}
/* Cutover is an external handoff. Local V6 state is observable; no
 * synthetic flag or historical coverage may certify the separate V3 project. */
function v6CutoverPreflight66(c,h,triggers,release,setupReady,writer){
 const blockers=[],out={status:"CUTOVER_BLOCKED",overall:"PARTIAL",authority:"LOCAL_V6_PREFLIGHT_ONLY",localState:"CONFIG_REVIEW",rollback:"REVIEW",goalGate:"BLOCKED",qualityGate:"BLOCKED",fullLibraryVerified:false,v3SwitchAllowed:false,publicWritesAuthorized:false,v3Observed:false,triggerIntervalVerified:false,dataChanged:false,blockers};
 const add=x=>{if(!blockers.includes(x))blockers.push(x);};
 if(!c||c.writerId!==writer||c.isolated!==true||!Number.isSafeInteger(c.revision)||c.revision<1){add("LOCAL_WRITER_CONFIG_REQUIRED");}
 else{
  const enabled=c.enabled===true,disabled=c.enabled===false,lease=h?.lease,valid=v6ClockRoster66(triggers),count=Array.isArray(triggers)?triggers.length:null;
  out.configRevision=c.revision;out.scheduleCount=count;out.leaseRetained=!!lease;
  out.localPublicWritesEnabled=c.publicWritesEnabled===true;
  if(!valid){add("LOCAL_TRIGGER_ROSTER_REVIEW");out.rollback="DISABLE_V6_THEN_REVIEW_TRIGGERS";}
  else if(!setupReady){add("LOCAL_SETUP_REVIEW");out.rollback="DISABLE_V6_THEN_REVIEW_SETUP";}
  else if(enabled&&c.scheduleApproved===true&&count===1){
   out.localState=c.publicWritesEnabled===false&&c.bindings?.git?.enabled===false&&c.bindings.git.ownerApproved===false?"PRIVATE_RUNNING":"PUBLIC_OR_UNKNOWN_RUNNING";
   out.rollback=lease?"PAUSE_V6_AND_DRAIN":"PAUSE_V6";
   if(out.localState!=="PRIVATE_RUNNING")add("LOCAL_PUBLIC_WRITER_REVIEW");
  }else if(disabled&&c.scheduleApproved===false&&c.publicWritesEnabled===false&&count===0){
   out.localState=lease?"PAUSED_LEASE_REVIEW":"PRIVATE_PAUSED";out.rollback=lease?"REVIEW_RETAINED_LEASE":"LOCAL_V6_STOPPED";
   add("PRIVATE_RUNTIME_NOT_RUNNING");
  }else{
   out.localState="TRANSITION_REVIEW";out.rollback="PAUSE_V6_THEN_RECHECK";add("LOCAL_CONFIG_SCHEDULE_MISMATCH");
  }
  if(lease)add("LOCAL_LEASE_REVIEW");
 }
 // Only copy an allowlisted status, not raw provider identities or evidence.
 out.releaseSnapshot=["RELEASE_BLOCKED","APPROVED_PRIVATE_SNAPSHOT_READY_RELEASE_BLOCKED"].includes(release?.status)?release.status:"RELEASE_EVIDENCE_UNAVAILABLE";
 add("CURRENT_RELEASE_CHECK_REQUIRED");
 if(out.releaseSnapshot!=="APPROVED_PRIVATE_SNAPSHOT_READY_RELEASE_BLOCKED")add("PRIVATE_SNAPSHOT_ACCEPTANCE_REQUIRED");
 add("LIVE_BIDIRECTIONAL_CONFLICT_ACCEPTANCE_REQUIRED");
 add("INDEPENDENT_V3_WRITER_AND_TRIGGER_VERIFICATION_REQUIRED");
 add("EXPLICIT_PRODUCTION_CUTOVER_APPROVAL_REQUIRED");
 return out;
}
function novelV6CutoverPreflight66(){
 const p=PropertiesService.getScriptProperties(),writer=ScriptApp.getScriptId(),read=k=>JSON.parse(p.getProperty(k)||"null"),keys=["NOVEL_V6_RUNTIME_CONFIG","NOVEL_V6_RUNTIME_HEALTH","NOVEL_V6_BOOTSTRAP_PROGRESS","NOVEL_V6_NATIVE_SETUP_PROGRESS","NOVEL_RULE_INVENTORY_CONFIG","NOVEL_V6_READING_SETUP_PROGRESS"];
 const before=keys.map(k=>p.getProperty(k)),v=before.map(x=>JSON.parse(x||"null")),c=v[0];
 let release=null;try{release=novelV6ReleaseStatus51();}catch(e){}
 const l=LockService.getScriptLock();if(!l.tryLock(5000))return {status:"CUTOVER_PREFLIGHT_BUSY",overall:"PARTIAL",v3SwitchAllowed:false};
 try{
  if(!keys.every((k,i)=>p.getProperty(k)===before[i]))return {status:"CUTOVER_PREFLIGHT_INPUT_CHANGED",overall:"PARTIAL",v3SwitchAllowed:false};
  let ready=false;try{ready=!!c&&v[2]?.schema===1&&v[2].next===8&&v[3]?.schema===1&&v[3].next===4&&v[5]?.schema===1&&v[5].next===3&&v6RuntimeSchedulePrerequisites66({...c,enabled:true,scheduleApproved:true},writer,...v.slice(2));}catch(e){}
  return v6CutoverPreflight66(c,v[1],v6RuntimeClockTriggers66(),release,ready,writer);
 }finally{l.releaseLock();}
}
function testV6CutoverSchedule66(){
 const t=[],ok=(n,v)=>{if(!v)throw Error(n);t.push(n)},clock={handler:"novelV6RuntimeTick",id:"t1",clock:true},cfg={writerId:"w",isolated:true,revision:2,enabled:true,scheduleApproved:true,publicWritesEnabled:false,intervalMinutes:5,lanes:["INVENTORY"],bindings:{git:{enabled:false,ownerApproved:false}}};
 function fixture(){const f={live:true,roster:[],calls:0};f.env={current:()=>f.live,triggers:()=>f.roster,create:n=>{if(n!==5)throw Error("interval");f.calls++;f.roster.push(clock);}};f.run=()=>v6InstallScheduleClock66(f.env,cfg);return f;}
 let f=fixture();ok("initial schedule checks readback",f.run().status==="SCHEDULE_CREATED"&&f.calls===1);
 ok("exact existing clock idempotent",f.run().status==="SCHEDULE_ALREADY_PRESENT"&&f.calls===1);
 f=fixture();let create=f.env.create;f.env.create=n=>{create(n);throw Error("lost")};ok("lost response verified by clock readback",f.run().status==="SCHEDULE_RECOVERED"&&f.calls===1);
 f=fixture();f.env.create=()=>{f.calls++;throw Error("lost")};ok("absent clock after failed creation not marked scheduled",f.run().status==="SCHEDULE_CREATE_UNCERTAIN"&&f.calls===1);
 f=fixture();f.roster=[{...clock,clock:false}];ok("same handler nonclock not adopted",f.run().status==="SCHEDULE_TRIGGER_REVIEW"&&!f.calls);
 f=fixture();f.roster=[{...clock,handler:"v3"}];ok("foreign trigger never mutated",f.run().status==="SCHEDULE_TRIGGER_REVIEW"&&!f.calls);
 f=fixture();f.roster=[clock,{...clock,id:"t2"}];ok("duplicate clock review",f.run().status==="SCHEDULE_TRIGGER_REVIEW"&&!f.calls);
 f=fixture();create=f.env.create;f.env.create=n=>{create(n);f.live=false};ok("post-create config change not marked scheduled",f.run().status==="SCHEDULE_CONFIG_CHANGED"&&f.calls===1);
 f=fixture();f.live=false;ok("stale configuration no create",f.run().status==="SCHEDULE_CONFIG_CHANGED"&&!f.calls);
 const released={status:"APPROVED_PRIVATE_SNAPSHOT_READY_RELEASE_BLOCKED",v3SwitchAllowed:true},run=(c=cfg,h={lease:null},tr=[clock],r=released,ready=true)=>v6CutoverPreflight66(c,h,tr,r,ready,"w");
 let r=run();ok("local running does not authorize cutover even with fabricated approval",r.localState==="PRIVATE_RUNNING"&&r.status==="CUTOVER_BLOCKED"&&!r.v3SwitchAllowed&&!r.v3Observed&&r.rollback==="PAUSE_V6"&&r.blockers.includes("INDEPENDENT_V3_WRITER_AND_TRIGGER_VERIFICATION_REQUIRED"));
 r=run(cfg,{lease:{id:"lease"}},[clock]);ok("live lease requires draining",r.rollback==="PAUSE_V6_AND_DRAIN"&&r.leaseRetained);
 const paused={...cfg,enabled:false,scheduleApproved:false};r=run(paused,{lease:null},[]);ok("paused private writer local stop only",r.localState==="PRIVATE_PAUSED"&&r.rollback==="LOCAL_V6_STOPPED"&&!r.v3Observed);
 r=run(paused,{lease:{id:"old"}},[]);ok("paused lease not declared stopped",r.localState==="PAUSED_LEASE_REVIEW"&&r.rollback==="REVIEW_RETAINED_LEASE");
 ok("active without trigger is transition review",run(cfg,{lease:null},[]).localState==="TRANSITION_REVIEW");
 ok("unrelated trigger never approved",run(cfg,{lease:null},[{...clock,handler:"other"}]).blockers.includes("LOCAL_TRIGGER_ROSTER_REVIEW"));
 ok("public pilot not mistaken for private readiness",run({...cfg,publicWritesEnabled:true}).localState==="PUBLIC_OR_UNKNOWN_RUNNING");
 ok("unknown writer denied",run({...cfg,writerId:"foreign"}).blockers.includes("LOCAL_WRITER_CONFIG_REQUIRED"));
 ok("setup review stays visible",run(cfg,{lease:null},[clock],released,false).blockers.includes("LOCAL_SETUP_REVIEW"));
 ok("historical missing evidence gate retained",run(cfg,{lease:null},[clock],null).blockers.includes("PRIVATE_SNAPSHOT_ACCEPTANCE_REQUIRED"));
 return t;
}
function testV6ResumePrivateRuntime66(){
 const tests=[],ok=(n,v)=>{if(!v)throw Error(n);tests.push(n);},fail=f=>{try{f();return false}catch(e){return true}},canonical=JSON.stringify,digest=s=>{let a=2166136261;for(let i=0;i<s.length;i++)a=Math.imul(a^s.charCodeAt(i),16777619);return (a>>>0).toString(16).padStart(8,"0").repeat(8);};
 function fixture(){
  const x={c:{writerId:"w",isolated:true,revision:4,enabled:false,scheduleApproved:false,publicWritesEnabled:false,intervalMinutes:5,lanes:["INVENTORY","MIRROR","DRIVE"],bindings:{git:{enabled:false,ownerApproved:false}}},p:null,i:null,h:{lease:null,chargedMs:40000},triggers:[],live:true,ready:true,creates:0,writes:0,intents:0};
  x.seal=()=>x.p={schema:1,writer:"w",priorRevision:x.c.revision-1,disabledRevision:x.c.revision,priorDigest:"a".repeat(64),disabledDigest:digest(canonical(x.c)),at:1};x.seal();
  x.env={atomic:f=>f(),writerId:()=>"w",canonical,digest,config:()=>x.c,pause:()=>x.p,intent:()=>x.i,health:()=>x.h,current:()=>x.live,ready:()=>x.ready,saveIntent:v=>{x.i=v;x.intents++},saveConfig:v=>{x.c=v;x.writes++},triggers:()=>x.triggers,create:n=>{if(x.c.enabled||n!==5)throw Error("premature");x.creates++;x.triggers.push({handler:"novelV6RuntimeTick",id:"trigger"+x.creates,clock:true})}};x.run=()=>v6ResumePrivateRuntime66(x.env);return x;
 }
 let f=fixture();ok("private resume seals intent and creates clock before enabling",f.run().status==="PRIVATE_RUNTIME_RESUMED"&&f.c.enabled&&f.c.revision===5&&f.creates===1&&f.writes===1&&f.intents===1);
 ok("resume preserves health and private authority",f.h.chargedMs===40000&&f.c.publicWritesEnabled===false&&f.c.bindings.git.enabled===false);
 ok("already resumed idempotent",f.run().status==="PRIVATE_RUNTIME_ALREADY_RESUMED"&&f.creates===1&&f.writes===1);
 f=fixture();const create=f.env.create;f.env.create=n=>{create(n);throw Error("lost trigger reply")};ok("lost trigger reply leaves disabled config and durable intent",fail(f.run)&&!f.c.enabled&&f.i&&f.creates===1);f.env.create=create;ok("retry adopts one sealed clock without duplicate",f.run().activated&&f.creates===1);
 f=fixture();const save=f.env.saveConfig;f.env.saveConfig=()=>{throw Error("lost config")};ok("failed config commit leaves harmless scheduled disabled worker",fail(f.run)&&!f.c.enabled&&f.triggers.length===1);f.env.saveConfig=save;ok("config commit retry reuses trigger",f.run().activated&&f.creates===1);
 f=fixture();const saved=f.env.saveConfig;f.env.saveConfig=v=>{saved(v);throw Error("lost config reply")};ok("lost committed config response recovers without rewrite",fail(f.run)&&f.c.enabled&&f.run().status==="PRIVATE_RUNTIME_ALREADY_RESUMED"&&f.writes===1);
 f=fixture();f.p=null;ok("unsealed disabled config cannot resume",f.run().status==="PRIVATE_RESUME_PAUSE_REQUIRED"&&!f.creates);
 f=fixture();f.c.intervalMinutes=10;ok("changed paused config rejected by digest",f.run().status==="PRIVATE_RESUME_PAUSE_CHANGED"&&!f.intents);
 for(const patch of [{publicWritesEnabled:true},{githubReading62:{}},{scopedPublication58:true},{bindings:{git:{enabled:true,ownerApproved:true}}},{lanes:["GITHUB_READING"]},{writerId:"foreign"}]){f=fixture();Object.assign(f.c,patch);f.seal();ok("public or foreign state held "+Object.keys(patch)[0],f.run().status==="PRIVATE_RESUME_CONFIG_REVIEW"&&!f.creates);}
 f=fixture();f.h.lease={id:"retained",until:1};ok("interrupted lease never cleared",f.run().status==="PRIVATE_RESUME_LEASE_REVIEW"&&f.h.lease.id==="retained"&&!f.intents);
 f=fixture();f.ready=false;ok("failed setup or capacity cannot create",f.run().status==="PRIVATE_RESUME_PREREQUISITES_REVIEW"&&!f.intents);
 f=fixture();f.c.lanes=["UNKNOWN"];f.seal();ok("sealed but invalid paused lane cannot resume",f.run().status==="PRIVATE_RESUME_CONFIG_REVIEW"&&!f.intents&&!f.creates);
 f=fixture();f.live=false;ok("changed controls cannot create",f.run().status==="PRIVATE_RESUME_PREREQUISITES_REVIEW"&&!f.intents);
 f=fixture();f.triggers=[{handler:"other",id:"1",clock:true}];ok("foreign trigger untouched",f.run().status==="PRIVATE_RESUME_TRIGGER_REVIEW"&&f.triggers.length===1);
 f=fixture();f.triggers=[{handler:"novelV6RuntimeTick",id:"1",clock:true}];ok("unsealed clock not adopted",f.run().status==="PRIVATE_RESUME_TRIGGER_REVIEW"&&!f.intents);
 f=fixture();const create2=f.env.create;f.env.create=n=>{create2(n);f.live=false};ok("late authority change leaves scheduler disabled",f.run().status==="PRIVATE_RESUME_INPUT_CHANGED"&&!f.c.enabled&&f.triggers.length===1);
 f=fixture();f.i={schema:1,writer:"w",targetRevision:5};ok("mismatched intent cannot be overwritten",f.run().status==="PRIVATE_RESUME_INTENT_REVIEW"&&!f.creates);
 f=fixture();f.run();f.c={...f.c,revision:6,enabled:false,scheduleApproved:false};f.seal();f.triggers=[];ok("new sealed pause can resume without old intent reuse",f.run().activated&&f.c.revision===7&&f.intents===2&&f.creates===2);
 f=fixture();f.run();f.triggers=[];ok("active config missing schedule needs review, no automatic restart",f.run().status==="PRIVATE_RESUME_ACTIVE_REVIEW"&&f.creates===1);
 f=fixture();f.run();f.triggers.push({...f.triggers[0],id:"duplicate"});ok("duplicate active trigger needs review",f.run().status==="PRIVATE_RESUME_TRIGGER_REVIEW"&&f.creates===1);
 return tests;
}

function testV6PauseRuntime(){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},fail=f=>{try{f();return false}catch(e){return true}};
 function fixture(){let x={c:{isolated:true,writerId:"writer",revision:3,enabled:true,publicWritesEnabled:true,scheduleApproved:true},h:{lease:null},t:[{handler:"novelV6RuntimeTick"},{handler:"unrelated"}],records:0,writes:0,now:10};x.env={atomic:f=>f(),config:()=>x.c,health:()=>x.h,writerId:()=>"writer",canonical:JSON.stringify,digest:()=>"a".repeat(64),now:()=>x.now,record:()=>x.records++,write:v=>{x.writes++;x.c=v;},triggers:()=>x.t,remove:t=>{if(x.c.enabled)throw Error("enabled");x.t=x.t.filter(y=>y!==t);}};x.run=()=>v6PauseRuntime(x.env);return x;}
 let f=fixture();ok("disable before deleting only own handler",f.run().status==="PAUSED"&&f.t.length===1&&f.t[0].handler==="unrelated"&&f.c.revision===4&&!f.c.publicWritesEnabled&&!f.c.scheduleApproved);
 ok("idempotent stop no extra revision",f.run().status==="PAUSED"&&f.writes===1&&f.records===1);
 f=fixture();f.h.lease={id:"active",until:100};ok("active lease drains without removal or state reset",f.run().status==="PAUSED_DRAINING"&&f.t.length===2&&f.h.lease.id==="active"&&!f.c.enabled);f.h.lease=null;ok("repeat removes after drain",f.run().status==="PAUSED"&&f.t.length===1);
 f=fixture();f.h.lease={id:"interrupted",until:1};ok("expired lease preserved for review",f.run().status==="PAUSED_INTERRUPTED_LEASE_REVIEW"&&f.h.lease.id==="interrupted"&&f.t.length===1);
 f=fixture();f.c.writerId="foreign";ok("foreign configuration never stopped",fail(f.run)&&f.writes===0&&f.t.length===2);
 f=fixture();f.env.write=()=>{};ok("readback failure prevents deletion",fail(f.run)&&f.t.length===2);
 f=fixture();f.env.remove=()=>{throw Error("provider")};ok("provider delete failure leaves disabled",fail(f.run)&&!f.c.enabled&&f.t.length===2);
 let writes=0;const cfg={isolated:true,writerId:"writer",revision:1,enabled:true,initializeHealth:true,lanes:["INVENTORY"]},r=createV6Runtime({writerId:()=>"writer",now:()=>0,day:()=>"day",uuid:()=>"id",atomic:f=>f(),current:()=>false,read:()=>null,write:()=>writes++,run:()=>{throw Error("stale tick");}}).tick(cfg);
 ok("stale pre-lock tick cannot reserve lease after pause",r.status==="RUNTIME_CONFIG_CHANGED"&&writes===0);
 return out.concat(testV6ResumePrivateRuntime66(),testV6CutoverSchedule66());
}

function testV6PrivateSharedIsolation63(S){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},fail=f=>{try{f();return false}catch(e){return true}},core=createRuleCore(),format=createV6FormatPolicy(),O={ownedByMe:true,shared:false,trashed:false,tags:{}},folder=(id,name,parent,o=O)=>({id,name,version:"1",mime:"application/vnd.google-apps.folder",parents:[parent],epoch:"e",originMeta:o}),file=(id,name,parent,o=O,mime="text/plain")=>({id,name,version:"1",mime,parents:[parent],epoch:"e",originMeta:o});
 const r={key:"r",kind:"folder",sourceId:"src",parentId:"root",sourceName:"Gemini",destination:"小說/P/資料",layout:"plain",descendants:"preserve",format:"auto",reviewed:true,projectId:"p",lineId:"l",edition:"parallel"},routes={schema:1,revision:1,rules:[r]},rows={mirror:folder("mirror","小說","root"),src:folder("src","Gemini","root"),sub:folder("sub","深層","src"),raw:file("raw","原稿.txt","sub"),doc:file("doc","原生","sub",O,"application/vnd.google-apps.document"),foreign:file("foreign","無關.txt","external",{...O,ownedByMe:false,shared:true}),sharedFolder:{...folder("sharedFolder","共同","src"),driveId:"shared"},shared:{...file("shared","共享.txt","sharedFolder"),driveId:"shared"},foreignFolder:folder("foreignFolder","別人","src",{...O,ownedByMe:false,shared:true}),child:file("child","不可轉入.txt","foreignFolder")};
 const ledger={schema:1,scope:"user",phase:"LIVE",complete:true,epoch:"e",revision:1,changeCursor:"c",rows,receipts:{}},provider={roster:c=>c===null?{drives:[{id:"d1"}],next:"p2"}:{drives:[{id:"d2"}],next:null},changes:()=>({items:[],next:null,final:"end"})},observe=(p=provider,m="PRIVATE_USER",l=ledger,v=null)=>verifyV6ClaimFreshness(l,p,core,v,4,m),o=observe(),binding={rootId:"root",mirrorId:"mirror",anchor:[{id:"mirror",name:"小說"}]},snapshot={ledger,binding,observed:o,artifactView:null},policy=[{routeKey:"r",routeRevision:1,privateApproved:true,publicPlacementRequested:true,representations:["RAW","NATIVE_TEXT","NATIVE_DOCX"]}];
 ok("two-page nonempty roster yields private-only observation",o.privateUserScopeOnly===true&&!o.sharedRosterEmpty&&o.sharedRosterCount===2&&o.observedTerminal==="end");
 ok("same actual shared roster still blocks global publication and audit",fail(()=>observe(provider,"GLOBAL")));
 ok("missing membership or malformed paginated roster cannot authorize private scope",fail(()=>observe({...provider,roster:()=>({drives:[{id:"x"},{id:"x"}],next:null})}))&&fail(()=>observe({...provider,roster:()=>({drives:[],next:"p"})})));
 ok("source changes and membership changes invalidate private observation",fail(()=>observe({...provider,changes:()=>({items:[{...rows.raw,version:"2"}],final:"end"})}))&&fail(()=>observe({...provider,changes:()=>({items:[],rosterChanged:true,final:"end"})})));
 ok("unresolved shared native copy still blocks all claim observations",fail(()=>observe(provider,"PRIVATE_USER",ledger,{sharedNativePending:1})));
 ok("incomplete user ledger and pending roster refresh still blocked",fail(()=>observe(provider,"PRIVATE_USER",{...ledger,complete:false}))&&fail(()=>observe(provider,"PRIVATE_USER",{...ledger,rosterRefreshRequired:true})));
 const before=S.canonical(ledger),plan=(snap=snapshot,p=policy)=>v6AutomaticDriveJobs(core,format,snap,routes,p,[]),j=plan();
 ok("owned root/deep route survives unrelated shared roster; no shared descendants",j.jobs.length===3&&j.jobs.every(x=>["raw","doc"].includes(x.sourceId))&&j.coverage==="PRIVATE_USER_ONLY_SHARED_NOT_ASSESSED");
 ok("even explicit public flag becomes private preservation only",j.jobs.every(x=>x.publicPlacementRequested===false)&&v6ScopedPublicationJobs58(routes,null,snapshot,j.jobs).every(x=>x.publicPlacementRequested===false));
 ok("nonempty roster without explicit private observation remains denied",fail(()=>plan({...snapshot,observed:{...o,privateUserScopeOnly:false}})));
 ok("known private duplicate still conflicts",plan({...snapshot,ledger:{...ledger,rows:{...rows,dupe:file("dupe","原稿.txt","sub")}}}).jobs.every(x=>x.sourceId!=="raw"&&x.sourceId!=="dupe"));
 ok("uncertain parent privacy cannot become a private route",plan({...snapshot,ledger:{...ledger,rows:{...rows,sub:{...rows.sub,originMeta:null}}}}).jobs.length===0);
 const table={autoDrive:policy,autoNative:[{routeKey:"r",routeRevision:1,privateApproved:true,captureImages:true,captureRevisionExports:false}]};
 ok("native preservation and private reading index follow same projection",v6NativeDiscover(core,format,table,snapshot,routes,[]).length===1&&v6RouteReadingIndexPlan61(S,core,format,table,routes,snapshot,[]).profiles.size===2);
 ok("original ledger not mutated or classified as complete shared coverage",Object.keys(ledger.rows).length===10&&ledger.rows.shared.driveId==="shared"&&S.canonical(ledger)===before);
 const L=NovelV5Ledger,R=createRuleInventory(NovelV5Drive,core),initial={...L.init("user","c0","old"),phase:"LIVE",complete:true,rosterRefreshRequired:true,rows:{raw:{...rows.raw,epoch:"old"}}};let state=initial,mutations=0,polls=0;
 const store={loadHeader:()=>({state}),transactionKeys:(rev,keys,fn)=>{if(rev!==state.revision)throw Error("cas");state=fn(state);mutations++;return {state};}},P={start:()=>{polls++;return "new"},changes:()=>{throw Error("no stale replay");}};
 R.tick(L,store,P,"user","newEpoch");ok("membership latch forces rescan rather than permanently blocking",state.phase==="RESCAN_REQUIRED"&&!state.complete&&!state.rosterRefreshRequired&&state.rows.raw.id==="raw"&&polls===0);
 R.tick(L,store,P,"user","newEpoch");ok("next tick starts new list/replay epoch retaining history",state.phase==="LIST"&&state.epoch==="newEpoch"&&state.rows.raw.epoch==="old"&&mutations===2&&polls===1);
 const base={revision:1,enabled:false,publicWritesEnabled:false,scheduleApproved:false,isolated:true,sharedMetadataApproved:true,sharedVisibilityApproved:true,bindings:{git:{enabled:false,ownerApproved:false}}},cfg=v6PrivateStartConfig49(base);
 ok("prepared metadata lanes scheduled automatically but no shared content/public writes",cfg.lanes.includes("SHARED_INVENTORY")&&cfg.lanes.includes("SHARED_VISIBILITY")&&!cfg.lanes.includes("SHARED_PRESERVATION")&&!cfg.publicWritesEnabled);
 ok("metadata scan requires both existing flags for visibility",!v6PrivateStartConfig49({...base,sharedVisibilityApproved:false}).lanes.includes("SHARED_VISIBILITY")&&!v6PrivateStartConfig49({...base,sharedMetadataApproved:false}).lanes.includes("SHARED_INVENTORY"));
 return out;
}


/* novel_sync_v6/legacy_review.gs */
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
function verifyV6LegacyReview(env,c,repairIntent=null){
 const same=(a,b)=>env.canonical(a)===env.canonical(b),hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),valid=b=>b&&Number.isSafeInteger(b.length)&&b.length>=0&&b.length<=env.maxBytes;
 const out=(status,extra={})=>({authority:"PRIVATE_LEGACY_REVIEW_ONLY",overall:"PARTIAL",path:c.path,observedPath:c.observedPath,gitCommit:c.head,legacyCommit:c.hint.legacyCommit,legacyBlob:c.hint.legacyBlob,objectId:c.hint.objectId,status,freshByteReadback:false,adoptionApproved:false,repairApproved:false,publicationAuthority:"NOT_ASSESSED",...extra});
 const guard=()=>env.authorized()===true&&env.head()===c.head;
 if(!guard())return out("LEGACY_INPUT_CHANGED");
 if(!["LEGACY_EXPECTED_LOCATION_CANDIDATE","LEGACY_OTHER_LOCATION_CANDIDATE","LEGACY_ID_NOT_OBSERVED_REVIEW"].includes(c.reason))return out(c.reason);
 const dest=env.locateMirror(c.path),reserved=repairIntent&&repairIntent.operation==="G2D_LEGACY_REPAIR"&&repairIntent.path===c.path&&repairIntent.originalId===c.hint.objectId&&repairIntent.originalPath===c.observedPath&&dest.status==="EXISTS"&&dest.meta.id===repairIntent.objectId&&dest.parentId===repairIntent.parentId&&dest.meta.appProperties?.novelV6Placement===repairIntent.key&&dest.meta.appProperties?.novelV6Writer===env.writerId;
 if(dest.status==="EXISTS"&&dest.meta.id!==c.hint.objectId&&!reserved)return out("LEGACY_DESTINATION_DIFFERENT_ID_REVIEW");
 if(dest.status!=="EXISTS"&&dest.status!=="ABSENT")return out("LEGACY_DESTINATION_"+dest.status+"_REVIEW");
 const actualPath=c.observedPath||c.path,loc=actualPath===c.path?dest:env.locateMirror(actualPath);
 if(loc.status!=="EXISTS"||loc.meta.id!==c.hint.objectId)return out("LEGACY_ID_OR_LOCATION_NOT_VERIFIED");
 if(actualPath!==c.path&&dest.status!=="ABSENT"&&!reserved)return out("LEGACY_DESTINATION_OCCUPIED_REVIEW");
 const m=loc.meta,owner=m.ownedByMe===true&&m.shared===false&&m.trashed===false&&!m.driveId&&m.canDownload===true&&typeof m.version==="string"&&/^[0-9]{1,40}$/.test(m.version);
 const native=m.mime==="application/vnd.google-apps.document"&&["text/plain","text/markdown"].includes(c.job.mime)&&typeof env.readNativeMirror==="function"&&!repairIntent;
 if(!owner||!env.ownerOnly(m.id)||!native&&(m.mime!==c.job.mime||!/^[0-9]+$/.test(String(m.size))||Number(m.size)>env.maxBytes))return out("LEGACY_PERMISSION_FORMAT_OR_SIZE_REVIEW");
 const e=c.job.gitEntry,p=env.locateGit(c.head,c.path);
 if(!p||p.commit!==c.head||p.path!==c.path||p.blob!==c.hint.legacyBlob||p.blob!==e.sha||p.bytes!==e.size||p.mode!==e.mode||!["100644","100755"].includes(p.mode)||p.bytes>env.maxBytes)return out("LEGACY_GIT_PIN_OR_SIZE_REVIEW");
 const g=env.readGit(p);
 if(native){
  const bytes=env.readNativeMirror(m);
  if(!valid(g)||g.length!==p.bytes||env.gitBlob(g)!==p.blob||!valid(bytes))return out("LEGACY_NATIVE_EXPORT_READBACK_REVIEW");
  if(!guard()||!env.ownerOnly(m.id)||!same(env.locateMirror(c.path),dest)||!same(env.locateMirror(actualPath),loc)||!guard())return out("LEGACY_INPUT_CHANGED");
  const formatEvidence=v6RepresentationEvidence(env,{kind:"NATIVE_MIRROR_TEXT",path:c.path,blob:p.blob,git:g,other:bytes});
  return out("LEGACY_NATIVE_REPRESENTATION_REVIEW",{formatEvidence,nativeExport:{objectId:m.id,version:m.version,parentId:loc.parentId,mime:m.mime,exportMime:"text/plain",...formatEvidence.other},nativeBundleComplete:false});
 }
 const r=env.readMirror(m.id);
 if(!valid(g)||g.length!==p.bytes||env.gitBlob(g)!==p.blob||!r||!same(r.meta,m)||!valid(r.bytes)||r.bytes.length!==Number(m.size))return out("LEGACY_READBACK_REVIEW");
 const gs=env.digestBytes(g),ds=env.digestBytes(r.bytes);
 if(!hex(gs)||!hex(ds))throw Error("V6_LEGACY_REVIEW_HASH");
 const equal=g.length===r.bytes.length&&g.every((v,i)=>(v&255)===(r.bytes[i]&255))&&gs===ds;
 if(!guard()||!env.ownerOnly(m.id)||!same(env.locateMirror(c.path),dest)||!same(env.locateMirror(actualPath),loc)||!guard())return out("LEGACY_INPUT_CHANGED");
 const status=!equal?"LEGACY_RAW_BYTES_DIFFER_REVIEW":actualPath===c.path?"LEGACY_EXACT_ADOPTION_CANDIDATE":"LEGACY_EXACT_WRONG_LOCATION_CANDIDATE";
 return out(status,{freshByteReadback:true,comparison:equal?"EXACT_RAW_BYTES":"RAW_BYTES_DIFFER",git:{blob:p.blob,sha256:gs,bytes:g.length},drive:{id:m.id,version:m.version,parentId:loc.parentId,sha256:ds,bytes:r.bytes.length},expectedParentId:dest.parentId,...(!equal&&["text/plain","text/markdown"].includes(c.job.mime)?{formatEvidence:v6RepresentationEvidence(env,{kind:"WRAPPED_RAW",path:c.path,blob:p.blob,git:g,other:r.bytes})}:{})});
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
 test("only reserved tagged repair copy allows reverify original",()=>{const j={operation:"G2D_LEGACY_REPAIR",path:P,originalPath:Q,originalId:id,objectId:"new",parentId:"expected",key:"e".repeat(64)},dst={status:"EXISTS",parentId:"expected",meta:{id:"new",appProperties:{novelV6Placement:j.key,novelV6Writer:"writer"}}},io={...env(Q),writerId:"writer",locateMirror:p=>p===P?dst:loc};return verifyV6LegacyReview(io,make(Q),j).status==="LEGACY_EXACT_WRONG_LOCATION_CANDIDATE"&&verifyV6LegacyReview(io,make(Q)).status==="LEGACY_DESTINATION_DIFFERENT_ID_REVIEW";});
 test("wrapped evidence cannot become legacy raw repair candidate",()=>{const x=verifyV6LegacyReview({...env(Q),readMirror:()=>({meta,bytes:[1,2]})},make(Q));return x.status==="LEGACY_RAW_BYTES_DIFFER_REVIEW"&&x.formatEvidence.kind==="WRAPPED_RAW"&&x.repairApproved===false;});
 test("native legacy preview explicit export not raw adoption",()=>{const m={...meta,mime:"application/vnd.google-apps.document"},io={...env(),locateMirror:()=>({...loc,meta:m}),readNativeMirror:()=>[65,66],readGit:()=>[65,66]},x=verifyV6LegacyReview(io,make());return x.status==="LEGACY_NATIVE_REPRESENTATION_REVIEW"&&x.formatEvidence.status==="NATIVE_TEXT_EXACT"&&x.nativeExport.objectId===id&&!x.freshByteReadback&&!x.repairApproved&&x.drive===undefined;});
 test("native export permission denied before read",()=>{let n=0;const m={...meta,mime:"application/vnd.google-apps.document"},x=verifyV6LegacyReview({...env(),locateMirror:()=>({...loc,meta:m}),ownerOnly:()=>false,readNativeMirror:()=>{n++;return [65,66];}},make());return n===0&&x.status==="LEGACY_PERMISSION_FORMAT_OR_SIZE_REVIEW";});
 test("no authorization from hints alone",()=>v6LegacyReviewPlan({authority:"PRIVATE_SNAPSHOT_DIAGNOSTIC_ONLY",head:H,rows:[]},{h:hint},[]).length===0);
 return {passed:tests.filter(t=>t.pass).length,total:tests.length,tests};
}

/* Explicit private owner entry; no trigger, no journal mutation.
 * legacyReviewApproved extends read scope only to the exact imported legacy
 * ID at its independently observed private mirror path, never ordinary sources. */
function novelV6LegacyReviewPreview(path){return novelV6LegacyReviewRun_(path,"PREVIEW",null);}
function novelV6LegacyRepairCandidate(path){return novelV6LegacyReviewRun_(path,"CANDIDATE",null);}
function novelV6LegacyRepairStep(path,candidateKey){return novelV6LegacyReviewRun_(path,"REPAIR",candidateKey);}
function novelV6LegacyReviewRun_(path,mode,candidateKey){
 const props=PropertiesService.getScriptProperties(),S=NovelV5Store,read=k=>JSON.parse(props.getProperty(k)||"null"),same=(x,y)=>S.canonical(x)===S.canonical(y),cfg=read("NOVEL_V6_RUNTIME_CONFIG"),inv=read("NOVEL_RULE_INVENTORY_CONFIG"),b=cfg?.bindings;
 if(typeof path!=="string"||path.length>1800||!cfg||cfg.writerId!==ScriptApp.getScriptId()||cfg.isolated!==true||cfg.auditApproved!==true||cfg.byteAuditApproved!==true||cfg.legacyReviewApproved!==true||novelV5ActiveBudget_||!b?.git||b.git.repository!=="Secileya/Novel"||b.git.branch!=="main"||!inv||inv.writerId!==cfg.writerId||inv.rootId!==b.transfer.rootId||!same(inv.v6TransferBinding,b.transfer)||!same(inv.v6PlacementBinding,b.placement)||!same(inv.v6NativeBinding||null,b.native||null)||!same(inv.v6NativeEvidenceBinding||null,b.nativeEvidence||null))throw Error("V6_LEGACY_REVIEW_AUTHORITY");
 if(!["PREVIEW","CANDIDATE","REPAIR"].includes(mode)||mode!=="PREVIEW"&&cfg.legacyRepairApproved!==true||mode==="REPAIR"&&!/^[a-f0-9]{64}$/.test(candidateKey||""))throw Error("V6_LEGACY_REPAIR_AUTHORITY");
 const limit=Math.min(8*1024*1024,b.transfer.maxBytes,b.placement.maxBytes,b.git.maxBytes),maxBytes=cfg.byteAuditMaxBytes===undefined?Math.min(4*1024*1024,limit):cfg.byteAuditMaxBytes;
 if(!Number.isSafeInteger(maxBytes)||maxBytes<1||maxBytes>limit)throw Error("V6_LEGACY_REVIEW_LIMIT");
 const retry="NOVEL_V6_LEGACY_REVIEW_RETRY",budget=NovelV5Budget.create(()=>Date.now(),()=>props.getProperty(retry),t=>props.setProperty(retry,String(t)),{ms:75000,fetch:220,drive:300,blob:180});
 const out=status=>({authority:"PRIVATE_LEGACY_REVIEW_ONLY",overall:"PARTIAL",status,freshByteReadback:false,adoptionApproved:false,repairApproved:false});
 novelV5ActiveBudget_=budget;
 try{
  const store=novelV5PrivateIO_(b.placement.journalFolderId,cfg.writerId),journal=mode==="PREVIEW"?null:buildV6PlacementJournal(S,store,{...b.placement,allowInitialize:false}),lock=journal||store;let held=false;
  return lock.lock(()=>{held=true;try{
   const name="NOVEL_V6_RUNTIME_JOBS_BINDING",current=()=>held&&same(read("NOVEL_V6_RUNTIME_CONFIG"),cfg)&&same(read("NOVEL_RULE_INVENTORY_CONFIG"),inv);
   if(!current())return out("LEGACY_INPUT_CHANGED");
   const table=novelV6FixedControl_(name,budget,()=>held);
   let saved=null;
   if(mode!=="PREVIEW"&&!journal.legacyImportComplete(read("NOVEL_V6_LEGACY_INDEX_BINDING")))return out("LEGACY_IMPORT_INCOMPLETE");
   if(mode==="REPAIR"){
    if(!v6LegacyRepairApproval(table,path,candidateKey))return out("LEGACY_REPAIR_APPROVAL_REQUIRED");
    saved=journal.get(candidateKey);
    if(!saved||saved.kind!=="LEGACY_REPAIR_CANDIDATE"||saved.key!==candidateKey||saved.evidence?.path!==path||store.digest(S.canonical(["V6_LEGACY_REPAIR_CANDIDATE",saved.evidence]))!==candidateKey)return out("LEGACY_REPAIR_CANDIDATE_REQUIRED");
    const prior=journal.getLegacyRepairReceipt(path);
    if(prior)return out(prior.candidateKey===candidateKey?"LEGACY_REPAIR_HISTORICAL_RECEIPT_EXISTS":"LEGACY_REPAIR_OTHER_RECEIPT_REVIEW");
   }
   const route=novelV6ReadRouteTable_(()=>held,false),snap=novelV6ReadClaimSnapshotUnderLock_(()=>held,b.placement,true),git=novelV6PinnedGitFromV3_(maxBytes,budget),head=git.head(),tree=novelV6ReadingTreeAt_(head),excluded=v6RuntimeExcludedIds(b,inv,props);
   const core=createRuleCore(),format=createV6FormatPolicy(),plan=createV6LibraryAudit(core,format).plan({snapshot:snap,table:route.table,tree,head,placementRows:snap.placementRows,bindings:b,excluded}),jobs=v6ByteAuditCandidates(core,format,snap,route.table,tree,plan,table,b,excluded),candidate=v6LegacyReviewPlan(plan,snap.placementRows,jobs).find(c=>c.path===path);
   if(!candidate)return out("NO_APPROVED_LEGACY_REVIEW_CANDIDATE");
   const denied=new Set(excluded),r=snap.ledger.rows[candidate.hint.objectId];
   // Independently reject control/managed objects, not merely sensitive names.
   if(!r||denied.has(r.id)||core.managedArtifact(r,snap.artifactView))return out("LEGACY_OBJECT_SCOPE_REVIEW");
   const seen=new Set([r.id]);let q=r;
   while(q.id!==b.placement.mirrorId){
    if(seen.size>32||!Array.isArray(q.parents)||q.parents.length!==1||q.originMeta?.ownedByMe!==true||q.originMeta?.shared!==false||q.originMeta?.trashed!==false||q.driveId)return out("LEGACY_OBJECT_SCOPE_REVIEW");
    const parent=q.parents[0];if(seen.has(parent)||denied.has(parent)&&parent!==b.placement.mirrorId)return out("LEGACY_OBJECT_SCOPE_REVIEW");seen.add(parent);q=snap.ledger.rows[parent];if(!q)return out("LEGACY_OBJECT_SCOPE_REVIEW");
   }
   const guard=()=>{budget.check();if(!current())return false;const t=novelV6FixedControl_(name,budget,()=>held);if(!t||t.digest!==table.digest||!same(novelV6ReadRouteTable_(()=>held,false).seal,route.seal))return false;snap.recheck();return git.head()===head;};
   const ro={lock:()=>{throw Error("V6_LEGACY_REVIEW_NESTED_LOCK");},get:()=>{throw Error("V6_LEGACY_REVIEW_NO_JOURNAL");},put:()=>{throw Error("V6_LEGACY_REVIEW_READ_ONLY");}},privateIO=novelV6GasPrivateIO_({read:()=>null},ro,budget),approved=(p,k)=>p===path&&k===candidateKey&&current()&&v6LegacyRepairApproval(table,p,k),control={read:p=>mode==="REPAIR"&&approved(p,candidateKey)&&git.head()===head&&saved.evidence.gitCommit===head?{privateMirrorApproved:true,path:p,blob:saved.evidence.blob,sha256:saved.evidence.sha256,bytes:saved.evidence.bytes,mime:saved.evidence.mime,commit:head}:null},mirrorIO=novelV6DrivePlacementIO_(b.placement,control,journal||ro,budget,git);
   const ownerOnly=id=>{const p=novelV5Call_("drive",()=>Drive.Permissions.list(id,{fields:"nextPageToken,permissions(type,role)",supportsAllDrives:true}));return !p.nextPageToken&&Array.isArray(p.permissions)&&p.permissions.length===1&&p.permissions[0].type==="user"&&p.permissions[0].role==="owner";};
   const locateMirror=p=>{for(const x of b.placement.anchor)if(!ownerOnly(x.id))return {status:"MIRROR_ANCESTOR_PERMISSION_REVIEW"};return createV6Placement().locate({rootMatches:mirrorIO.rootMatches,meta:mirrorIO.meta,children:(parent,name)=>{const q=mirrorIO.children(parent,name);return q.complete&&q.items.some(m=>m.mime==="application/vnd.google-apps.folder"&&!ownerOnly(m.id))?{complete:false,items:[]}:q;}},b.placement,p);};
   const env={canonical:S.canonical,maxBytes,writerId:cfg.writerId,authorized:guard,head:git.head,locateMirror,ownerOnly,locateGit:git.locate,readGit:p=>nsGitBytes_(p.blob),gitBlob:git.gitBlob,readMirror:mirrorIO.readDestination,digestBytes:privateIO.digestBytes,...(mode==="PREVIEW"&&cfg.nativeMirrorTextAuditApproved===true?{readNativeMirror:m=>privateIO.readSource(m,{method:"EXPORT",key:"NATIVE_TEXT",mime:"text/plain"},{...b.transfer,maxBytes})}:{})};
   budget.reserve({fetch:30,drive:30,blob:9},12000);
   if(mode==="PREVIEW")return verifyV6LegacyReview(env,candidate);
   if(mode==="CANDIDATE"){
    const report=verifyV6LegacyReview(env,candidate);
    if(report.status!=="LEGACY_EXACT_WRONG_LOCATION_CANDIDATE"||!guard())return report;
    const persisted=journal.saveLegacyCandidate(report,candidate.job.mime);
    return {...report,candidateKey:persisted.key,candidatePersisted:true};
   }
   const io={canonical:S.canonical,digest:store.digest,digestBytes:privateIO.digestBytes,gitBlob:git.gitBlob,writerId:cfg.writerId,approved,guard,get:journal.get,put:journal.put,putDispatch:journal.putLegacyDispatch,record:journal.recordLegacyRepair,fresh:j=>verifyV6LegacyReview(env,candidate,j),locate:locateMirror,meta:mirrorIO.meta,ownerOnly,allocate:mirrorIO.allocateId,gitBytes:e=>nsGitBytes_(e.blob),read:mirrorIO.readDestination,create:mirrorIO.createOnly};
   return runV6LegacyRepair(io,saved);
  }finally{held=false;}});
 }finally{novelV5ActiveBudget_=null;}
}
