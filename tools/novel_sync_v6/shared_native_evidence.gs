/* Explicit shared Docs evidence jobs. Reuses the private shared blob journal,
 * never a public stage. Provider-rendered image bytes are not original uploads.
 * Revision index completeness is API pagination only, not full history. */
function v6SharedEvidenceKind(k){return ["DOCS_STRUCTURE","DOCS_IMAGE","DOCS_REVISION_INDEX","DOCS_REVISION_DOCX"].includes(k);}
function v6SharedEvidenceItem(kind,item){
 if(!v6SharedEvidenceKind(kind))return false;
 if(kind==="DOCS_STRUCTURE"||kind==="DOCS_REVISION_INDEX")return item===undefined||item==="";
 if(kind==="DOCS_REVISION_DOCX")return v6SharedFileId(item);
 if(typeof item!=="string"||item.length>4096)return false;
 try{const p=JSON.parse(item);return Array.isArray(p)&&p.length>3&&p.length<=101&&p.every(x=>typeof x==="string"&&x.length<=1024)&&JSON.stringify(p)===item&&p.at(-1)==="contentUri"&&p.at(-2)==="imageProperties"&&p.some(x=>x==="inlineObjects"||x==="positionedObjects");}catch(e){return false;}
}
function v6SharedEvidenceMime(kind,mime){
 const map={DOCS_STRUCTURE:["application/json"],DOCS_REVISION_INDEX:["application/json"],DOCS_REVISION_DOCX:["application/vnd.openxmlformats-officedocument.wordprocessingml.document"],DOCS_IMAGE:["image/png","image/jpeg","image/gif","image/webp"]};
 return Object.prototype.hasOwnProperty.call(map,kind)&&map[kind].includes(mime);
}
function v6SharedEvidenceExt(mime){return ({"application/json":"json","application/vnd.openxmlformats-officedocument.wordprocessingml.document":"docx","image/png":"png","image/jpeg":"jpg","image/gif":"gif","image/webp":"webp"})[mime];}
function v6SharedEvidenceKey(S,digest,b,j){
 return digest(S.canonical(["V6_SHARED_DOCS_EVIDENCE",b.writerId,b.rootId,b.folderId,j.sourceId,j.sourceVersion,j.representation,j.item||""]));
}
function v6SharedEvidenceRecordValid(S,b,r){
 const hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),m=v6SharedPreservationIdentity(r?.sourceIdentity),ext=v6SharedEvidenceExt(r.mime);
 if(!r||!hex(r.key)||r.sourceId!==m.id||r.sourceVersion!==m.version||m.mime!=="application/vnd.google-apps.document"||!v6SharedPreservationScope(m,r.sourceScope)||r.sourceScope==="OWNER_ONLY"||r.authority!=="SHARED_PRIVATE_PRESERVATION_ONLY"||!["WRITE_INTENT","PRIVATE_VERIFIED"].includes(r.status)||!v6SharedEvidenceItem(r.representation,r.item)||!v6SharedEvidenceMime(r.representation,r.mime)||r.name!=="V6_SHARED_EVIDENCE_"+r.key+"."+ext||r.path!=="PRIVATE_SHARED/"+m.id+"/"+m.version+"/EVIDENCE/"+r.representation+"_"+r.key+"."+ext||!v6SharedFileId(r.objectId)||[m.id,b.rootId,b.folderId,b.journalFolderId].includes(r.objectId)||!hex(r.sha256)||!Number.isSafeInteger(r.bytes)||r.bytes<1||r.bytes>8*1024*1024||!r.summary||S.canonical(r.summary).length>131072||r.status==="PRIVATE_VERIFIED"&&!/^[0-9]{1,40}$/.test(r.destinationVersion||""))return false;
 return true;
}
function v6SharedEvidenceRead(S,io,j,m,max){
 const kind=j.representation,item=j.item||"",DOCX="application/vnd.openxmlformats-officedocument.wordprocessingml.document",out=(status,more={})=>({status,...more});
 let bytes,mime,summary;
 if(kind==="DOCS_STRUCTURE"||kind==="DOCS_IMAGE"){
  const doc=io.structure(m),proof=v6NativeCopyCandidateStructure(m,doc,io.digestText),plan=v6NativeEvidencePlan(doc,true);
  // No provider content capability URI in the persisted JSON or summary.
  summary={structureSha256:proof.sha256,docsRevision:typeof doc.revisionId==="string"&&doc.revisionId?doc.revisionId:null,apiTabs:proof.tabs,docsViewMode:["SUGGESTIONS_INLINE","PREVIEW_WITHOUT_SUGGESTIONS","PREVIEW_SUGGESTIONS_ACCEPTED"].includes(doc.suggestionsViewMode)?doc.suggestionsViewMode:"UNREPORTED",suggestionHistoryVerified:false};
  if(kind==="DOCS_STRUCTURE"){
   summary={...summary,imageLocators:plan.images.map(x=>x.locator),unresolved:plan.unresolved,representation:"SANITIZED_ALL_TABS_API_JSON_NOT_RENDER_OR_NATIVE_HISTORY"};
   mime="application/json";bytes=io.encode(S.canonical(plan.sanitized));
  }else{
   const images=plan.images.filter(x=>x.locator===item);
   if(images.length!==1||!v6NativeEvidenceImageUrl(images[0].uri))return out("SHARED_EVIDENCE_IMAGE_URI_REVIEW");
   const image=io.image(images[0].uri,max);
   if(!image||!v6SharedEvidenceMime(kind,image.mime)||!image.bytes||v6ImageSignature(image.bytes,image.mime)!==true)return out("SHARED_EVIDENCE_IMAGE_FORMAT_REVIEW");
   mime=image.mime;bytes=image.bytes;summary={...summary,locator:item,representation:"DOCS_RENDERED_IMAGE_NOT_ORIGINAL_UPLOAD",signatureVerified:true};
  }
 }else if(kind==="DOCS_REVISION_INDEX"){
  const index=v6NativeCopyCandidateRevisionIndex(io,m.id);
  if(index.apiPagesComplete!==true)return out("SHARED_EVIDENCE_REVISION_PAGES_REVIEW");
  summary={revisionIds:index.rows.map(r=>r.id),apiPagesComplete:true,providerHistoryMayBeIncomplete:true,revisionContentVerified:false};
  mime="application/json";bytes=io.encode(S.canonical({sourceId:m.id,sourceVersion:m.version,...index}));
 }else if(kind==="DOCS_REVISION_DOCX"){
  const revision=io.revision(m.id,item),url=revision?.exportLinks?.[DOCX];
  if(!revision||revision.id!==item||!v6NativeRevisionUrl(url,m.id,item))return out("SHARED_EVIDENCE_REVISION_LINK_REVIEW");
  bytes=io.revisionBytes(url,m.id,item,max);mime=DOCX;
  if(!bytes||bytes.length<4||[80,75,3,4].some((v,i)=>(bytes[i]&255)!==v))return out("SHARED_EVIDENCE_REVISION_FORMAT_REVIEW");
  summary={revisionId:item,representation:"AVAILABLE_REVISION_DOCX_EXPORT_NOT_NATIVE_HISTORY",providerHistoryMayBeIncomplete:true};
 }else throw Error("V6_SHARED_EVIDENCE_KIND");
 if(!bytes||!Number.isSafeInteger(bytes.length)||bytes.length<1||bytes.length>max||S.canonical(summary).length>131072)return out("SHARED_EVIDENCE_SIZE_REVIEW");
 const sha256=io.digestBytes(bytes);if(!/^[a-f0-9]{64}$/.test(sha256))throw Error("V6_SHARED_EVIDENCE_HASH");
 if(kind==="DOCS_IMAGE"||kind==="DOCS_REVISION_DOCX"){
  const d=io.auditBinary(bytes,mime);
  if(!d||d.authority!=="PRIVATE_DIAGNOSTIC_ONLY"||d.complete!==false||d.sha256!==sha256||d.bytes!==bytes.length||d.mime!==mime||typeof d.status!=="string"||!/^[A-Z][A-Z0-9_]{0,79}$/.test(d.status))throw Error("V6_SHARED_EVIDENCE_BINARY_DIAGNOSTIC");
  summary.binaryDiagnostic={status:d.status,sha256,bytes:bytes.length,mime,complete:false,crcVerified:d.crcVerified===true,signatureVerified:d.signatureVerified===true};
 }
 return out("SHARED_EVIDENCE_CAPTURED",{bytes,mime,summary,sha256});
}
function v6SharedNativeEvidenceStep(S,io,b,j){
 const same=(a,z)=>S.canonical(a)===S.canonical(z),m=v6SharedPreservationApprovalIdentity(j),item=j.item||"",kind=j.representation,out=(status,extra={})=>({status,overall:"PARTIAL",authority:"SHARED_PRIVATE_PRESERVATION_ONLY",publicAuthorized:false,canonSelected:false,nativeOriginalVerified:false,nativeBundleComplete:false,attachmentsVerified:false,revisionHistoryVerified:false,renderVerified:false,...extra});
 if(!b||b.approved!==true||b.scope!=="PRIVATE_ISOLATED"||![b.writerId,b.rootId,b.folderId,b.journalFolderId].every(v6SharedFileId)||new Set([b.rootId,b.folderId,b.journalFolderId,m.id]).size!==4||!Number.isSafeInteger(b.maxBytes)||b.maxBytes<1||b.maxBytes>20*1024*1024||j.privateApproved!==true||j.publicPlacementRequested!==false||m.mime!=="application/vnd.google-apps.document"||!v6SharedPreservationScope(m,j.sourceScope)||j.sourceScope==="OWNER_ONLY"||!v6SharedEvidenceItem(kind,j.item))throw Error("V6_SHARED_EVIDENCE_APPROVAL");
 const max=Math.min(b.maxBytes,8*1024*1024),key=v6SharedEvidenceKey(S,io.digestText,b,j);
 if(!/^[a-f0-9]{64}$/.test(key))throw Error("V6_SHARED_EVIDENCE_KEY");
 const access=e=>!e?.v5Deferred&&[403,404].includes(Number(e?.httpStatus||e?.statusCode||e?.code));
 function allowed(){return io.current()===true&&io.checkBinding(b)===true&&io.authorize(j)===true;}
 function observe(){
  if(!allowed())return null;const snap=io.snapshot(j);let meta;
  try{meta=io.meta(m.id);}catch(e){if(access(e))return null;throw e;}
  if(io.managed(meta)||!allowed())return null;
  return v6SharedPreservationObservation(S,j,snap,meta);
 }
 function target(r){
  if(!allowed())throw Error("V6_SHARED_EVIDENCE_CONTROL_CHANGED");
  const o=io.readPrivate(r.objectId,b);
  if(o===null)return null;const t=o?.meta;
  if(!t||t.id!==r.objectId||t.name!==r.name||t.mime!==r.mime||!/^[0-9]{1,40}$/.test(t.version||"")||t.ownedByMe!==true||t.shared!==false||t.trashed!==false||t.driveId||!same(t.parents,[b.folderId])||t.appProperties?.novelV6Writer!==b.writerId||t.appProperties?.novelV6Intent!==key||io.ownerOnly(t.id)!==true||!o.bytes||o.bytes.length!==r.bytes||io.digestBytes(o.bytes)!==r.sha256||r.status==="PRIVATE_VERIFIED"&&r.destinationVersion!==t.version)throw Error("V6_SHARED_EVIDENCE_READBACK_MISMATCH");
  return t;
 }
 function finish(r,t,first,recovered){
  if(!allowed())throw Error("V6_SHARED_EVIDENCE_CONTROL_CHANGED");
  const next={...r,status:"PRIVATE_VERIFIED",destinationVersion:t.version};io.putJournal(key,next);
  if(!same(io.getJournal(key),next))throw Error("V6_SHARED_EVIDENCE_RECEIPT_READBACK");
  const last=observe(),currentSourceVerified=!!last&&same(first,last);
  return out(currentSourceVerified?"SHARED_EVIDENCE_PRIVATE_VERIFIED":"SHARED_EVIDENCE_HISTORICAL_REVIEW",{key,objectId:next.objectId,representation:kind,privateReadbackVerified:true,currentSourceVerified,recovered,receipt:next});
 }
 return io.lock(()=>{
  const first=observe();if(!first)return out("SHARED_EVIDENCE_SOURCE_REVIEW");
  let prior=io.getJournal(key);
  if(prior){
   if(!v6SharedEvidenceRecordValid(S,b,prior)||prior.key!==key||!same(prior.sourceIdentity,m)||prior.sourceScope!==j.sourceScope||prior.representation!==kind||prior.item!==item||prior.bytes>max)throw Error("V6_SHARED_EVIDENCE_INTENT_MISMATCH");
   const t=target(prior);if(t)return finish(prior,t,first,true);
   if(prior.status==="PRIVATE_VERIFIED")throw Error("V6_SHARED_EVIDENCE_VERIFIED_MISSING");
  }
  io.reserve("SOURCE_READ");let data;
  try{data=v6SharedEvidenceRead(S,io,j,m,max);}catch(e){if(access(e))return out("SHARED_EVIDENCE_ACCESS_REVIEW");throw e;}
  if(data.status!=="SHARED_EVIDENCE_CAPTURED")return out(data.status);
  if(!same(first,observe()))return out("SHARED_EVIDENCE_SOURCE_CHANGED");
  const {bytes,mime,summary,sha256}=data,ext=v6SharedEvidenceExt(mime);
  if(prior&&(prior.mime!==mime||prior.sha256!==sha256||prior.bytes!==bytes.length||!same(prior.summary,summary)))return out("SHARED_EVIDENCE_INTENT_BYTES_CHANGED_REVIEW");
  if(!prior){
   const objectId=io.allocateId(b);
   prior={key,sourceId:m.id,sourceVersion:m.version,sourceIdentity:m,sourceScope:j.sourceScope,representation:kind,item,mime,path:"PRIVATE_SHARED/"+m.id+"/"+m.version+"/EVIDENCE/"+kind+"_"+key+"."+ext,name:"V6_SHARED_EVIDENCE_"+key+"."+ext,authority:"SHARED_PRIVATE_PRESERVATION_ONLY",objectId,sha256,bytes:bytes.length,summary,status:"WRITE_INTENT"};
   if(!v6SharedEvidenceRecordValid(S,b,prior))throw Error("V6_SHARED_EVIDENCE_INTENT");
   io.putJournal(key,prior);if(!same(io.getJournal(key),prior))throw Error("V6_SHARED_EVIDENCE_INTENT_READBACK");
  }
  if(!same(first,observe()))return out("SHARED_EVIDENCE_WRITE_RECHECK");
  io.reserve("WRITE_AND_READBACK");io.createPrivate(prior,bytes,b);
  const t=target(prior);if(!t)return out("SHARED_EVIDENCE_READBACK_PENDING");
  return finish(prior,t,first,false);
 });
}
function createV6SharedEvidenceTransport(s,budget){
 const id=x=>{if(!v6SharedFileId(x))throw Error("V6_SHARED_EVIDENCE_TRANSPORT_ID");return encodeURIComponent(x);},root="https://www.googleapis.com/drive/v3/files/";
 function get(url,auth,cap){
  let r;try{r=budget.call("fetch",()=>s.fetch(url,{method:"get",headers:auth?{Authorization:"Bearer "+s.token()}:{},followRedirects:false,muteHttpExceptions:true}));}catch(e){if(e?.v5Deferred)throw e;throw Error("V6_SHARED_EVIDENCE_TRANSPORT_FAILED");}
  const code=r.getResponseCode(),headers=r.getAllHeaders();budget.http(code,headers);
  if(code!==200){const e=Error("V6_SHARED_EVIDENCE_HTTP_"+code);e.httpStatus=code;throw e;}
  const bytes=r.getContent();if(!bytes||bytes.length>cap)throw Error("V6_SHARED_EVIDENCE_TRANSPORT_LIMIT");
  return {bytes,headers,response:r};
 }
 return {
  image:(u,max)=>{if(!v6NativeEvidenceImageUrl(u))throw Error("V6_SHARED_EVIDENCE_IMAGE_HOST");const r=get(u,false,max),k=Object.keys(r.headers).find(x=>x.toLowerCase()==="content-type");return {bytes:r.bytes,mime:String(r.headers[k]||"").split(";")[0].trim().toLowerCase()};},
  revision:(k,v)=>JSON.parse(get(root+id(k)+"/revisions/"+id(v)+"?fields=id%2CexportLinks",true,8*1024*1024).response.getContentText()),
  revisionBytes:(u,k,v,max)=>{if(!v6NativeRevisionUrl(u,k,v))throw Error("V6_SHARED_EVIDENCE_REVISION_HOST");return get(u,true,max).bytes;}
 };
}
function novelV6SharedEvidenceTransport_(budget){
 return {...novelV6NativeCopyCandidateTransport_(budget),...createV6SharedEvidenceTransport({token:()=>ScriptApp.getOAuthToken(),fetch:(u,o)=>UrlFetchApp.fetch(u,o)},budget),encode:s=>Utilities.newBlob(s,"application/json").getBytes(),auditBinary:(bytes,mime)=>auditV6BinaryPackage(bytes,mime,novelV6BinaryAuditEnvironment_(budget))};
}
function testV6SharedNativeEvidence(S){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},fail=f=>{try{f();return false;}catch(e){return true;}},clone=x=>JSON.parse(JSON.stringify(x)),digest=s=>{let a=2166136261,b=5381;for(let i=0;i<s.length;i++){a=Math.imul(a^s.charCodeAt(i),16777619);b=Math.imul(b,33)^s.charCodeAt(i);}return((a>>>0).toString(16).padStart(8,"0")+(b>>>0).toString(16).padStart(8,"0")).repeat(4);};
 const DOC="application/vnd.google-apps.document",DOCX="application/vnd.openxmlformats-officedocument.wordprocessingml.document",url="https://lh3.googleusercontent.com/private-capability",rev="https://docs.google.com/document/d/source/export?format=docx&revision=r1",b={writerId:"writer",rootId:"root",folderId:"private",journalFolderId:"journal",scope:"PRIVATE_ISOLATED",approved:true,maxBytes:1024*1024,allowInitialize:true},job={sourceId:"source",sourceVersion:"7",sourceName:"doc",sourceMime:DOC,sourceParents:[],sourceDriveId:null,sourceScope:"v6_shared_visible",representation:"DOCS_STRUCTURE",privateApproved:true,publicPlacementRequested:false};
 const doc={documentId:"source",title:"doc",tabs:[{tabProperties:{tabId:"tab1"},documentTab:{body:{content:[{paragraph:{elements:[{textRun:{content:"第一段\n"}}]}}]},inlineObjects:{a:{inlineObjectProperties:{embeddedObject:{imageProperties:{contentUri:url}}}}}},childTabs:[{tabProperties:{tabId:"tab2"},documentTab:{body:{content:[{paragraph:{elements:[{textRun:{content:"第二段\n"}}]}}]}}}]}]};
 const locator=v6NativeEvidencePlan(doc,true).images[0].locator,imageJob={...job,representation:"DOCS_IMAGE",item:locator},indexJob={...job,representation:"DOCS_REVISION_INDEX"},revJob={...job,representation:"DOCS_REVISION_DOCX",item:"r1"},encode=s=>Array.from(s).map(x=>x.charCodeAt(0)),decode=b=>String.fromCharCode(...b),hash=b=>digest(JSON.stringify(Array.from(b)));
 function fixture(){
  const f={heads:new Map(),objects:new Map(),dest:new Map(),seq:0,alloc:0,writes:0,reads:0,images:0,revisionReads:0,approved:true,current:true,complete:true,owner:true,managed:false,failWrite:false,hook:null,writeHook:null,doc:clone(doc)};
  f.storage={digest,lock:fn=>fn(),head:k=>f.heads.get(k)||null,setHead:(k,v)=>f.heads.set(k,clone(v)),put:(s,v)=>{const k="o"+(++f.seq);f.objects.set(k,v);return k;},get:k=>f.objects.get(k)};
  f.meta={...v6SharedPreservationApprovalIdentity(job),ownedByMe:false,shared:true,trashed:false,canDownload:true,appProperties:{}};
  f.row={...v6SharedPreservationApprovalIdentity(job),epoch:"e",status:"DISCOVERED_UNCLASSIFIED"};
  f.make=()=>{const j=buildV6TransferJournal(S,f.storage,b,"v6_shared_preservation");f.j=j;return {lock:j.lock,getJournal:j.get,putJournal:j.put,current:()=>f.current,checkBinding:()=>true,authorize:()=>f.approved,snapshot:j=>({scope:j.sourceScope,complete:f.complete,epoch:"e",row:f.row}),meta:()=>clone(f.meta),managed:()=>f.managed,ownerOnly:()=>f.owner,digestText:digest,digestBytes:hash,encode,reserve:()=>{},structure:()=>{f.reads++;if(f.hook)f.hook();return clone(f.doc);},image:()=>{f.images++;return {mime:"image/png",bytes:[137,80,78,71,13,10,26,10,1]};},revisions:(id,t)=>t===null?{revisions:[],nextPageToken:"p"}:{revisions:[{id:"r1",modifiedTime:"2026-01-01"}]},revision:()=>({id:"r1",exportLinks:{[DOCX]:rev}}),revisionBytes:()=>{f.revisionReads++;return [80,75,3,4,1];},auditBinary:(bytes,mime)=>({authority:"PRIVATE_DIAGNOSTIC_ONLY",complete:false,sha256:hash(bytes),bytes:bytes.length,mime,status:"OFFICE_PACKAGE_REVIEW"}),allocateId:()=> "reserved"+(++f.alloc),readPrivate:id=>f.dest.has(id)?clone(f.dest.get(id)):null,createPrivate:(r,bytes)=>{f.writes++;if(f.dest.has(r.objectId))throw Error("duplicate");f.dest.set(r.objectId,{meta:{id:r.objectId,name:r.name,mime:r.mime,version:"1",ownedByMe:true,shared:false,trashed:false,parents:[b.folderId],appProperties:{novelV6Writer:b.writerId,novelV6Intent:r.key}},bytes:bytes.slice()});if(f.writeHook)f.writeHook();if(f.failWrite)throw Error("lost response");}};};
  f.step=(j=job,override={})=>v6SharedNativeEvidenceStep(S,{...f.make(),...override},b,j);
  return f;
 }
 let f=fixture(),r=f.step(),raw=decode(f.dest.get(r.objectId).bytes);
 ok("shared viewer all tabs structure without Docs revision ID",r.status==="SHARED_EVIDENCE_PRIVATE_VERIFIED"&&r.receipt.summary.docsRevision===null&&r.receipt.summary.apiTabs===2&&raw.includes("第一段")&&raw.includes("第二段"));
 ok("capability URL removed from complete structure and manifest",!raw.includes(url)&&!JSON.stringify(r.receipt).includes(url)&&r.receipt.summary.imageLocators[0]===locator);
 ok("structure receipt is not native original or history or attachment proof",!r.nativeOriginalVerified&&!r.nativeBundleComplete&&!r.attachmentsVerified&&!r.revisionHistoryVerified&&!r.publicAuthorized);
 ok("rerun revalidates same receipt without re-read/write",f.step().recovered&&f.writes===1&&f.reads===1);
 r=f.step(imageJob);ok("exact image locator bytes and representation recorded",r.privateReadbackVerified&&r.receipt.summary.representation==="DOCS_RENDERED_IMAGE_NOT_ORIGINAL_UPLOAD"&&f.images===1&&f.writes===2&&!JSON.stringify(r.receipt).includes(url));
 r=f.step(indexJob);ok("empty nonterminal revision pages followed",r.receipt.summary.apiPagesComplete&&r.receipt.summary.revisionIds[0]==="r1"&&r.receipt.summary.providerHistoryMayBeIncomplete&&!r.receipt.summary.revisionContentVerified);
 r=f.step(revJob);ok("individual available revision bytes recorded separately",r.privateReadbackVerified&&r.receipt.summary.revisionId==="r1"&&r.receipt.summary.binaryDiagnostic.status==="OFFICE_PACKAGE_REVIEW"&&f.writes===4&&!r.revisionHistoryVerified);
 const page=[];for(let i=0;i<16;i++)page.push(...v6SharedPreservationReceiptPage(S,f.storage,b,{bucket:i,limit:200,after:null}).page);
 ok("all four evidence receipts visible privately through existing sealed review",page.length===4&&page.every(x=>x.privateReadbackPreviouslyVerified&&!x.currentSourceVerified&&!x.publicAuthorized));
 const artifact=(()=>{buildV6TransferJournal(S,f.storage,b).lock(()=>{});return readV6ArtifactBindings(S,{writerId:b.writerId,rootId:b.rootId,v6TransferBinding:b},{privateFolder:()=>true,io:()=>f.storage},true).artifactView;})();
 ok("evidence ID remains managed after moved and stripped",!!artifact.sharedReceipts[r.objectId]&&!artifact.receipts[r.objectId]&&createRuleCore().managedArtifact({id:r.objectId,name:"renamed",mime:DOCX,parents:["outside"],originMeta:{tags:{}}},artifact)?.status==="MANAGED_ARTIFACT_REVIEW");
 f=fixture();f.doc.suggestionsViewMode="PREVIEW_WITHOUT_SUGGESTIONS";r=f.step();ok("viewer-only structure explicitly marks hidden suggestions",r.receipt.summary.docsViewMode==="PREVIEW_WITHOUT_SUGGESTIONS"&&!r.receipt.summary.suggestionHistoryVerified);
 f=fixture();{const parent={...job,representation:"DOCS_EVIDENCE_BUNDLE",captureImages:true,captureRevisionExports:true},tasks=new Set();for(let cycle=0;cycle<12;cycle++){const io=f.make(),child=io.lock(()=>v6SharedEvidenceBundleSelect(S,io,b,parent,cycle)).job;const result=f.step(child,{authorize:q=>S.canonical(q)===S.canonical(child)&&f.approved});if(result.privateReadbackVerified)tasks.add(child.representation);}ok("bundle with actual sealed journals automatically captures four evidence kinds without duplicate writes",tasks.size===4&&f.writes===4&&f.dest.size===4);}
 f=fixture();f.approved=false;ok("no approval no content read",f.step().status==="SHARED_EVIDENCE_SOURCE_REVIEW"&&!f.reads&&!f.writes);
 f=fixture();f.meta.canDownload=false;ok("canDownload required independently of copy",f.step().status==="SHARED_EVIDENCE_SOURCE_REVIEW"&&!f.reads);
 f=fixture();f.meta.version="8";ok("exact source version required",f.step().status==="SHARED_EVIDENCE_SOURCE_REVIEW"&&!f.reads);
 f=fixture();f.complete=false;ok("complete census required",f.step().status==="SHARED_EVIDENCE_SOURCE_REVIEW"&&!f.reads);
 f=fixture();f.managed=true;ok("managed source rejected",f.step().status==="SHARED_EVIDENCE_SOURCE_REVIEW"&&!f.reads);
 f=fixture();f.hook=()=>{f.meta.version="8";};ok("source changes during read prevent writes",f.step().status==="SHARED_EVIDENCE_SOURCE_CHANGED"&&!f.writes&&!f.alloc);
 f=fixture();f.hook=()=>{f.approved=false;};ok("approval withdrawal before write prevents bytes persistence",f.step().status==="SHARED_EVIDENCE_SOURCE_CHANGED"&&!f.writes);
 f=fixture();f.failWrite=true;ok("lost blob write leaves reserved receipt",fail(()=>f.step())&&f.writes===1&&f.alloc===1);f.failWrite=false;ok("lost response uses reserved ID without duplicate",f.step().recovered&&f.writes===1&&f.alloc===1);
 f=fixture();r=f.step();f.dest.delete(r.objectId);ok("verified missing never recreated",fail(()=>f.step())&&f.writes===1);
 f=fixture();r=f.step();f.dest.get(r.objectId).bytes[0]=0;ok("corrupt destination blocked",fail(()=>f.step())&&f.writes===1);
 f=fixture();r=f.step();f.dest.get(r.objectId).meta.shared=true;ok("permission change blocked",fail(()=>f.step())&&f.writes===1);
 f=fixture();f.writeHook=()=>{f.meta.version="8";};r=f.step();ok("after-write source change only historical",r.status==="SHARED_EVIDENCE_HISTORICAL_REVIEW"&&r.privateReadbackVerified&&!r.currentSourceVerified);
 f=fixture();f.doc.tabs[0].documentTab.inlineObjects.a.inlineObjectProperties.embeddedObject.imageProperties.contentUri="https://evil.example/x";ok("external attachment URI not fetched",f.step(imageJob).status==="SHARED_EVIDENCE_IMAGE_URI_REVIEW"&&!f.images&&!f.writes);
 f=fixture();ok("signature mismatch rejected",f.step(imageJob,{image:()=>({mime:"image/png",bytes:[0,1]})}).status==="SHARED_EVIDENCE_IMAGE_FORMAT_REVIEW"&&!f.writes);
 f=fixture();ok("revision export URL bound to source and ID",f.step(revJob,{revision:()=>({id:"r1",exportLinks:{[DOCX]:rev.replace("source","other")}})}).status==="SHARED_EVIDENCE_REVISION_LINK_REVIEW"&&!f.revisionReads);
 f=fixture();ok("missing revision export link remains review",f.step(revJob,{revision:()=>({id:"r1"})}).status==="SHARED_EVIDENCE_REVISION_LINK_REVIEW"&&!f.writes);
 f=fixture();ok("revision export signature checked",f.step(revJob,{revisionBytes:()=>[0,1,2,3]}).status==="SHARED_EVIDENCE_REVISION_FORMAT_REVIEW"&&!f.writes);
 f=fixture();ok("provider denial distinct from absence",f.step(job,{structure:()=>{throw Object.assign(Error("denied"),{httpStatus:403});}}).status==="SHARED_EVIDENCE_ACCESS_REVIEW"&&!f.writes);
 f=fixture();ok("quota deferral propagated",fail(()=>f.step(job,{structure:()=>{throw Object.assign(Error("quota"),{httpStatus:403,v5Deferred:true});}}))&&!f.writes);
 f=fixture();ok("partial or cyclic revision index never written as complete",fail(()=>f.step(indexJob,{revisions:()=>({revisions:[],nextPageToken:"same"})}))&&!f.writes);
 f=fixture();ok("unapproved external location cannot substitute image locator",fail(()=>f.step({...imageJob,item:"https://evil.example/x"}))&&!f.writes);
 f=fixture();ok("invalid binary proof cannot declare completeness",fail(()=>f.step(imageJob,{auditBinary:(bytes,mime)=>({authority:"PRIVATE_DIAGNOSTIC_ONLY",complete:true,sha256:hash(bytes),bytes:bytes.length,mime,status:"IMAGE_SIGNATURE_VERIFIED"})}))&&!f.writes);
 const table={schema:1,ownerApproved:true,authority:"SHARED_PRIVATE_PRESERVATION_ONLY",revision:1,digest:"a".repeat(64),jobs:[job,imageJob,indexJob,revJob]};
 ok("four independent exact approved evidence jobs accepted",v6SharedPreservationJobs(S,table).length===4);
 ok("duplicate child rejected across scopes",fail(()=>v6SharedPreservationJobs(S,{...table,jobs:[imageJob,imageJob]})));
 const second={...imageJob,item:locator.replace('"a"','"b"')};ok("distinct exact child jobs independently scheduled",v6SharedPreservationJobs(S,{...table,jobs:[imageJob,second]}).length===2&&v6SharedPreservationSelect(S,[imageJob,second],table,null,digest).job.item!==v6SharedPreservationSelect(S,[imageJob,second],table,v6SharedPreservationSelect(S,[imageJob,second],table,null,digest).cursor,digest).job.item);
 ok("non Docs evidence and smuggled item denied",fail(()=>v6SharedPreservationJobs(S,{...table,jobs:[{...job,sourceMime:"text/plain"}]}))&&fail(()=>v6SharedPreservationJobs(S,{...table,jobs:[{...job,representation:"NATIVE_DOCX",item:"r1"}]})));
 const calls=[];let bytes=[1,2],code=200,payload={};
 const transport=createV6SharedEvidenceTransport({token:()=>"synthetic",fetch:(u,o)=>{calls.push({u,o});return {getResponseCode:()=>code,getAllHeaders:()=>({"Content-Type":"image/png; x=y"}),getContent:()=>bytes,getContentText:()=>JSON.stringify(payload)};}},{call:(k,f)=>f(),http:()=>{}});
 ok("capability image transport sends no OAuth or redirect",transport.image(url,10).mime==="image/png"&&!Object.keys(calls.at(-1).o.headers).length&&calls.at(-1).o.followRedirects===false);
 ok("external lookalike URI refused before fetch",fail(()=>transport.image("https://googleusercontent.com.evil.example/x",10))&&calls.length===1);
 payload={id:"r1",exportLinks:{[DOCX]:rev}};ok("revision metadata fixed official endpoint",transport.revision("source","r1").id==="r1"&&calls.at(-1).u==="https://www.googleapis.com/drive/v3/files/source/revisions/r1?fields=id%2CexportLinks");
 ok("exact revision export auth constrained",transport.revisionBytes(rev,"source","r1",10).length===2&&calls.at(-1).o.headers.Authorization==="Bearer synthetic"&&calls.at(-1).o.followRedirects===false);
 ok("oversized evidence transport refused",fail(()=>transport.image(url,1)));
 return out;
}

/* An approved exact-version bundle expands only from already sealed evidence
 * manifests. Independent flags authorize rendered images and revision exports.
 * One child per fair visit, no unbounded scan or implicit next-version grant. */
function v6SharedEvidenceBundleSelect(S,io,b,parent,cycle){
 const same=(a,z)=>S.canonical(a)===S.canonical(z),m=v6SharedPreservationApprovalIdentity(parent),baseFields=["sourceId","sourceVersion","sourceName","sourceMime","sourceParents","sourceDriveId","sourceScope","representation","privateApproved","publicPlacementRequested","captureImages","captureRevisionExports"];
 if(!parent||parent.representation!=="DOCS_EVIDENCE_BUNDLE"||Object.keys(parent).length!==baseFields.length||baseFields.some(k=>!Object.prototype.hasOwnProperty.call(parent,k))||parent.privateApproved!==true||parent.publicPlacementRequested!==false||typeof parent.captureImages!=="boolean"||typeof parent.captureRevisionExports!=="boolean"||m.mime!=="application/vnd.google-apps.document"||!v6SharedPreservationScope(m,parent.sourceScope)||parent.sourceScope==="OWNER_ONLY"||!Number.isSafeInteger(cycle)||cycle<0)throw Error("V6_SHARED_EVIDENCE_BUNDLE");
 const {captureImages,captureRevisionExports,...base}=parent,make=(representation,item)=>({...base,representation,...(item===undefined?{}:{item})}),structure=make("DOCS_STRUCTURE"),index=make("DOCS_REVISION_INDEX");
 function manifest(j){
  const key=v6SharedEvidenceKey(S,io.digestText,b,j),r=io.getJournal(key);
  if(!r)return null;
  if(r.key!==key||!v6SharedEvidenceRecordValid(S,b,r)||!same(r.sourceIdentity,m)||r.sourceScope!==parent.sourceScope||r.representation!==j.representation||r.item!=="")throw Error("V6_SHARED_EVIDENCE_BUNDLE_MANIFEST");
  return r.status==="PRIVATE_VERIFIED"?r.summary:null;
 }
 const s=manifest(structure),i=manifest(index),children=[];
 if(s&&captureImages){
  const loc=s.imageLocators;
  if(!Array.isArray(loc)||loc.length>4096||new Set(loc).size!==loc.length||loc.some(x=>!v6SharedEvidenceItem("DOCS_IMAGE",x)))throw Error("V6_SHARED_EVIDENCE_BUNDLE_IMAGE_LIST");
  for(const item of loc)children.push(make("DOCS_IMAGE",item));
 }
 if(i&&captureRevisionExports){
  const rev=i.revisionIds;
  if(i.apiPagesComplete!==true||!Array.isArray(rev)||rev.length>4096||new Set(rev).size!==rev.length||rev.some(x=>!v6SharedEvidenceItem("DOCS_REVISION_DOCX",x)))throw Error("V6_SHARED_EVIDENCE_BUNDLE_REVISION_LIST");
  for(const item of rev)children.push(make("DOCS_REVISION_DOCX",item));
 }
 // Rotate the two manifest visits and the child visits independently. Inaccessible
 // manifests cannot permanently starve the other evidence. Source version is fixed.
 const phase=cycle%4;
 const job=phase===0?structure:phase===1?index:children.length?children[(Math.floor(cycle/4)*2+phase-2)%children.length]:phase===2?structure:index;
 return {job,plannedChildren:children.length,structureManifestObserved:!!s,revisionIndexObserved:!!i,overall:"PARTIAL"};
}
function testV6SharedEvidenceBundle(S){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},fail=f=>{try{f();return false}catch(e){return true;}},digest=s=>{let a=2166136261;for(let i=0;i<s.length;i++)a=Math.imul(a^s.charCodeAt(i),16777619);return(a>>>0).toString(16).padStart(8,"0").repeat(8)};
 const b={writerId:"writer",rootId:"root",folderId:"private",journalFolderId:"journal"},parent={sourceId:"source",sourceVersion:"7",sourceName:"doc",sourceMime:"application/vnd.google-apps.document",sourceParents:[],sourceDriveId:null,sourceScope:"v6_shared_visible",representation:"DOCS_EVIDENCE_BUNDLE",privateApproved:true,publicPlacementRequested:false,captureImages:true,captureRevisionExports:true},rows=new Map(),io={digestText:digest,getJournal:k=>rows.get(k)||null},table={schema:1,revision:1,ownerApproved:true,authority:"SHARED_PRIVATE_PRESERVATION_ONLY",digest:"a".repeat(64),jobs:[parent]};
 const make=(representation,item)=>{const {captureImages,captureRevisionExports,...base}=parent;return {...base,representation,...(item===undefined?{}:{item})};};
 const loc=n=>JSON.stringify(["tabs","0","documentTab","inlineObjects",n,"imageProperties","contentUri"]),locs=[loc("a"),loc("b"),loc("c")],revs=["r1","r2","r3"],add=(kind,summary,status="PRIVATE_VERIFIED",version="7")=>{
  const j={...make(kind),sourceVersion:version},key=v6SharedEvidenceKey(S,digest,b,j);
  const r={key,sourceId:j.sourceId,sourceVersion:j.sourceVersion,sourceIdentity:v6SharedPreservationApprovalIdentity(j),sourceScope:j.sourceScope,representation:kind,item:"",mime:"application/json",path:"PRIVATE_SHARED/source/"+version+"/EVIDENCE/"+kind+"_"+key+".json",name:"V6_SHARED_EVIDENCE_"+key+".json",authority:"SHARED_PRIVATE_PRESERVATION_ONLY",objectId:"obj"+rows.size,sha256:"b".repeat(64),bytes:10,summary,status,...(status==="PRIVATE_VERIFIED"?{destinationVersion:"1"}:{})};rows.set(key,r);return r;
 };
 const pick=(n,p=parent)=>v6SharedEvidenceBundleSelect(S,io,b,p,n);
 ok("explicit bundle with independent grants accepted",v6SharedPreservationJobs(S,table).length===1&&fail(()=>v6SharedPreservationJobs(S,{...table,jobs:[{...parent,captureImages:"true"}]})));
 ok("no implicit bundle child without manifests",pick(0).job.representation==="DOCS_STRUCTURE"&&pick(1).job.representation==="DOCS_REVISION_INDEX"&&pick(2).plannedChildren===0);
 add("DOCS_STRUCTURE",{imageLocators:locs},"WRITE_INTENT");ok("unverified manifest cannot authorize child",pick(2).plannedChildren===0);
 add("DOCS_STRUCTURE",{imageLocators:locs});add("DOCS_REVISION_INDEX",{apiPagesComplete:true,revisionIds:revs});
 const visited=new Set();for(let n=0;n<20;n++){const q=pick(n);if(q.job.item)visited.add(q.job.item);}
 ok("fair bundle cycles reach every discovered image and revision",visited.size===6&&locs.concat(revs).every(x=>visited.has(x)));
 ok("image grant independent of revision grant",pick(2,{...parent,captureImages:false}).job.representation==="DOCS_REVISION_DOCX"&&pick(2,{...parent,captureRevisionExports:false}).job.representation==="DOCS_IMAGE");
 ok("both grants false keep only structure and index",pick(2,{...parent,captureImages:false,captureRevisionExports:false}).plannedChildren===0);
 ok("new version cannot inherit child approval",pick(2,{...parent,sourceVersion:"8"}).plannedChildren===0);
 ok("bundle conflicts with manually listed child of same version",fail(()=>v6SharedPreservationJobs(S,{...table,jobs:[parent,make("DOCS_IMAGE",locs[0])]})));
 add("DOCS_REVISION_INDEX",{apiPagesComplete:false,revisionIds:revs});ok("partial revision index cannot expand",fail(()=>pick(2)));
 add("DOCS_REVISION_INDEX",{apiPagesComplete:true,revisionIds:revs});add("DOCS_STRUCTURE",{imageLocators:[locs[0],locs[0]]});ok("duplicated child locator rejected",fail(()=>pick(2)));
 add("DOCS_STRUCTURE",{imageLocators:["https://example.invalid/a"]});ok("manifest cannot smuggle arbitrary URL",fail(()=>pick(2)));
 add("DOCS_STRUCTURE",{imageLocators:locs});const sourceKey=v6SharedEvidenceKey(S,digest,b,make("DOCS_STRUCTURE")),row=rows.get(sourceKey);rows.set(sourceKey,{...row,sourceScope:"OWNER_ONLY"});ok("manifest identity scope cannot be substituted",fail(()=>pick(2)));rows.set(sourceKey,row);
 let cursor=null;const cycles=[];for(let n=0;n<5;n++){const s=v6SharedPreservationSelect(S,[parent],table,cursor,digest);cycles.push(s.cursor.cycle);cursor=s.cursor;}
 ok("durable cycle advances single job and resets on control revision",cycles.join(",")==="0,1,2,3,4"&&v6SharedPreservationSelect(S,[parent],{...table,revision:2},cursor,digest).cursor.cycle===0);
 ok("bundle never authorizes owner Docs or public destination",fail(()=>v6SharedPreservationJobs(S,{...table,jobs:[{...parent,sourceScope:"OWNER_ONLY",sourceParents:["p"]}]}))&&fail(()=>v6SharedPreservationJobs(S,{...table,jobs:[{...parent,publicPlacementRequested:true}]})));
 return out;
}
