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
