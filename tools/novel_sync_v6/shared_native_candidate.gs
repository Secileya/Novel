/* V6 batch 37-2 candidate: provider-native copy, strict private scope, no runtime registration.
 * Shared and owned source authorities deliberately distinct. Native copy has no reserved blob ID.
 * API structure evidence is conservative; never claims attachments, revision history or render completeness.
 */
function v6NativeCopyKind(mime){
 return ({"application/vnd.google-apps.document":"DOCS","application/vnd.google-apps.spreadsheet":"SHEETS","application/vnd.google-apps.presentation":"SLIDES"})[mime]||null;
}
function v6NativeCopyCandidateApproval(S,j){
 const fields=["sourceId","sourceVersion","sourceName","sourceMime","sourceParents","sourceDriveId","sourceScope","representation","privateApproved","publicPlacementRequested"];
 if(!j||Object.keys(j).length!==fields.length||fields.some(k=>!Object.prototype.hasOwnProperty.call(j,k))||j.representation!=="NATIVE_COPY"||j.privateApproved!==true||j.publicPlacementRequested!==false||!v6NativeCopyKind(j.sourceMime))throw Error("V6_NATIVE_CANDIDATE_APPROVAL");
 const m=v6SharedPreservationApprovalIdentity(j);
 if(j.sourceDriveId!==null&&!v6SharedDriveId(j.sourceDriveId)||j.sourceScope!=="v6_shared_visible"&&(!m.driveId||j.sourceScope!=="v6_shared_drive_"+m.driveId)&&j.sourceScope!=="OWNER_ONLY")throw Error("V6_NATIVE_CANDIDATE_SCOPE");
 if(j.sourceScope==="OWNER_ONLY"&&(m.driveId||m.parents.length!==1))throw Error("V6_NATIVE_CANDIDATE_OWNER_SCOPE");
 return m;
}
function v6NativeCopyCandidateObservation(S,j,snapshot,meta,ownerOnly){
 const exact=v6NativeCopyCandidateApproval(S,j),same=(a,b)=>S.canonical(a)===S.canonical(b);
 if(!snapshot||snapshot.scope!==j.sourceScope||snapshot.complete!==true||!snapshot.row||snapshot.row.epoch!==snapshot.epoch||["UNAVAILABLE_KEEP_HISTORY","NOT_OBSERVED_IN_SCOPE_KEEP_HISTORY"].includes(snapshot.row.status))return null;
 if(!meta||meta.trashed!==false||meta.canCopy!==true)return null;
 if(j.sourceScope==="OWNER_ONLY"){
  if(meta.ownedByMe!==true||meta.shared!==false||meta.driveId||ownerOnly!==true)return null;
 }else if(!(meta.driveId||meta.ownedByMe===false||meta.shared===true))return null;
 if(!same(exact,v6SharedPreservationIdentity(snapshot.row))||!same(exact,v6SharedPreservationIdentity({...meta,parents:meta.parents||[]})))return null;
 return {identity:exact,canCopy:true,canDownload:meta.canDownload===true,modifiedTime:meta.modifiedTime||null,ownedByMe:typeof meta.ownedByMe==="boolean"?meta.ownedByMe:null,shared:typeof meta.shared==="boolean"?meta.shared:null};
}
function v6NativeCopyCandidateStructure(m,doc,digest){
 const kind=v6NativeCopyKind(m.mime),id=v6SharedFileId,hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
 if(!kind||!id(m.id)||!doc||typeof doc!=="object"||Array.isArray(doc))throw Error("V6_NATIVE_CANDIDATE_STRUCTURE");
 let tabs=0,objects=0,linked=0,nodes=0,textUnits=0,temporaryUris=0;
 const seen=new Set();
 function tab(t,depth){
  if(depth>32||!t||!t.tabProperties||!id(t.tabProperties.tabId)||seen.has(t.tabProperties.tabId)||!t.documentTab||!Array.isArray(t.documentTab.body?.content))throw Error("V6_NATIVE_CANDIDATE_TABS");
  seen.add(t.tabProperties.tabId);tabs++;
  if(t.childTabs!==undefined&&!Array.isArray(t.childTabs))throw Error("V6_NATIVE_CANDIDATE_CHILD_TABS");
  for(const q of t.childTabs||[])tab(q,depth+1);
 }
 function walk(v,depth){
  if(++nodes>500000||depth>100)throw Error("V6_NATIVE_CANDIDATE_STRUCTURE_BUDGET");
  if(v===null||typeof v!=="object")return v;
  if(Array.isArray(v))return v.map(x=>walk(x,depth+1));
  const out=Object.create(null);
  for(const k of Object.keys(v).sort()){
   const x=v[k];
   if(k==="contentUri"&&typeof x==="string"){temporaryUris++;out[k]="TEMPORARY_URI_OMITTED";continue;}
   if(["inlineObjects","positionedObjects"].includes(k)&&x&&typeof x==="object")objects+=Object.keys(x).length;
   if(["image","embeddedObject","embeddedChart","chart","charts","sheetsChart","video","drawingProperties","embeddedDrawingProperties","dataSource","dataSources","dataSourceTable","linkedContentReference","link","richLink","person","equation"].includes(k))linked++;
   if(k==="textRun"&&x&&typeof x.content==="string")textUnits+=x.content.length;
   out[k]=walk(x,depth+1);
  }
  return out;
 }
 let input={...doc},units=0;
 if(kind==="DOCS"){
  if(doc.documentId!==m.id||!Array.isArray(doc.tabs)||!doc.tabs.length)throw Error("V6_NATIVE_CANDIDATE_DOC_ID_OR_TABS");
  for(const t of doc.tabs)tab(t,0);
  delete input.documentId;delete input.revisionId;delete input.title;units=tabs;
 }else if(kind==="SHEETS"){
  if(doc.spreadsheetId!==m.id||!doc.properties||!Array.isArray(doc.sheets)||!doc.sheets.length)throw Error("V6_NATIVE_CANDIDATE_SHEET_ID_OR_SHEETS");
  for(const s of doc.sheets){
   const k=s?.properties?.sheetId;
   if(!Number.isSafeInteger(k)||k<0||seen.has(k))throw Error("V6_NATIVE_CANDIDATE_SHEET_ID");
   seen.add(k);
   if(s.properties.sheetType==="GRID"&&(!Array.isArray(s.data)||!s.data.length))throw Error("V6_NATIVE_CANDIDATE_GRID_DATA_REQUIRED");
  }
  delete input.spreadsheetId;delete input.spreadsheetUrl;input.properties={...input.properties};delete input.properties.title;units=doc.sheets.length;
 }else{
  if(doc.presentationId!==m.id||!Array.isArray(doc.slides)||!doc.pageSize)throw Error("V6_NATIVE_CANDIDATE_SLIDE_ID_OR_PAGES");
  for(const s of doc.slides){if(!id(s?.objectId)||seen.has(s.objectId))throw Error("V6_NATIVE_CANDIDATE_SLIDE_ID");seen.add(s.objectId);}
  delete input.presentationId;delete input.revisionId;delete input.title;units=doc.slides.length;
 }
 const normalized=v6NativeCanonical(walk(input,0));
 if(normalized.length>8*1024*1024)throw Error("V6_NATIVE_CANDIDATE_STRUCTURE_BUDGET");
 const sha256=digest(normalized);if(!hex(sha256))throw Error("V6_NATIVE_CANDIDATE_STRUCTURE_DIGEST");
 return {kind,sha256,units,tabs,textUnits,objects,linked,temporaryUris,attachmentReviewRequired:objects>0||linked>0||temporaryUris>0,normalization:"EXACT_API_STRUCTURE_EXCEPT_TOP_LEVEL_FILE_ID_TITLE_REVISION_URL_AND_TEMPORARY_CONTENT_URI",completeAttachmentProof:false,completeRevisionProof:false,renderProof:false};
}
function v6NativeCopyCandidateRevisionIndex(io,id,maxPages=16){
 if(!v6SharedFileId(id)||!Number.isSafeInteger(maxPages)||maxPages<1||maxPages>32)throw Error("V6_NATIVE_CANDIDATE_REVISION_INPUT");
 const rows=[],seen=new Set(),tokens=new Set();let token=null;
 for(let n=0;n<maxPages;n++){
  const page=io.revisions(id,token);
  if(!page||!Array.isArray(page.revisions))throw Error("V6_NATIVE_CANDIDATE_REVISION_PAGE");
  for(const r of page.revisions){
   if(!v6SharedFileId(r?.id)||seen.has(r.id)||rows.length>=4096)throw Error("V6_NATIVE_CANDIDATE_REVISION_ROW");
   seen.add(r.id);rows.push({id:r.id,modifiedTime:typeof r.modifiedTime==="string"?r.modifiedTime:null,mimeType:typeof r.mimeType==="string"?r.mimeType:null});
  }
  if(page.nextPageToken===undefined||page.nextPageToken===null||page.nextPageToken==="")return {rows,apiPagesComplete:true,providerHistoryMayBeIncomplete:true,revisionContentVerified:false};
  token=page.nextPageToken;
  if(typeof token!=="string"||token.length>8192||tokens.has(token))throw Error("V6_NATIVE_CANDIDATE_REVISION_CURSOR");
  tokens.add(token);
 }
 return {rows,apiPagesComplete:false,providerHistoryMayBeIncomplete:true,revisionContentVerified:false};
}
function buildV6NativeCopyCandidateJournal(S,storage,b){
 const scope="v6_shared_native_copy",hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),id=v6SharedFileId,same=(a,z)=>S.canonical(a)===S.canonical(z),ver=x=>typeof x==="string"&&/^[0-9]{1,40}$/.test(x);
 if(!b||![b.writerId,b.rootId,b.folderId,b.journalFolderId].every(id)||new Set([b.rootId,b.folderId,b.journalFolderId]).size!==3)throw Error("V6_NATIVE_CANDIDATE_JOURNAL_BINDING");
 const seal=storage.digest(S.canonical({writerId:b.writerId,rootId:b.rootId,folderId:b.folderId,journalFolderId:b.journalFolderId}));
 if(!hex(seal))throw Error("V6_NATIVE_CANDIDATE_JOURNAL_DIGEST");
 const store=S.build({...storage,lock:f=>f()},scope);let held=false;
 function header(){if(!held)throw Error("V6_NATIVE_CANDIDATE_JOURNAL_LOCK");const h=store.loadHeader();if(!h||h.state.binding!==seal||!same(storage.head(scope+"_binding"),{digest:seal}))throw Error("V6_NATIVE_CANDIDATE_JOURNAL_SEAL");return h;}
 function lock(f){if(held)throw Error("V6_NATIVE_CANDIDATE_JOURNAL_NESTED");return storage.lock(()=>store.withPinnedManifest(()=>{held=true;try{if(!store.loadHeader()&&!storage.head(scope+"_binding")&&b.allowInitialize===true){store.transaction(null,()=>({schema:1,scope,revision:0,binding:seal,rows:{},receipts:{}}));storage.setHead(scope+"_binding",{digest:seal});}header();return f();}finally{held=false;}}));}
 function get(key){if(!hex(key))throw Error("V6_NATIVE_CANDIDATE_JOURNAL_KEY");const h=header(),v=store.loadKeys([key]);if(!v||v.state.revision!==h.state.revision)throw Error("V6_NATIVE_CANDIDATE_JOURNAL_RACE");return v.state.rows[key]||null;}
 function put(key,row){
  const phases=["DISPATCHED","ID_OBSERVED","COPY_READBACK"];
  if(!hex(key)||!row||row.key!==key||!phases.includes(row.phase)||!hex(row.sourceStructure?.sha256)||!id(row.sourceIdentity?.id)||!ver(row.sourceIdentity?.version)||row.authority!=="PRIVATE_NATIVE_CANDIDATE_ONLY"||row.name!=="V6_SHARED_NATIVE_"+key)throw Error("V6_NATIVE_CANDIDATE_JOURNAL_ROW");
  const n=phases.indexOf(row.phase);
  if(n===0&&("objectId" in row||"destinationVersion" in row||"copyStructure" in row)||n>=1&&(!id(row.objectId)||[row.sourceIdentity.id,b.rootId,b.folderId,b.journalFolderId].includes(row.objectId))||n===1&&("destinationVersion" in row||"copyStructure" in row)||n===2&&(!ver(row.destinationVersion)||!hex(row.copyStructure?.sha256)||typeof row.sourceCurrentAtReadback!=="boolean"))throw Error("V6_NATIVE_CANDIDATE_JOURNAL_PHASE");
  const h=header(),old=get(key),base=r=>{const x={...r};for(const k of ["phase","objectId","destinationVersion","copyStructure","sourceCurrentAtReadback"])delete x[k];return x;};
  if(!old&&n!==0||old&&(!same(base(old),base(row))||n<phases.indexOf(old.phase)||n>phases.indexOf(old.phase)+1||old.objectId&&old.objectId!==row.objectId||old.phase==="COPY_READBACK"&&!same(old,row)))throw Error("V6_NATIVE_CANDIDATE_JOURNAL_IMMUTABLE");
  if(old&&same(old,row))return;
  store.transactionKeys(h.state.revision,[key],s=>{s.rows[key]=row;s.revision++;return s;});
  if(!same(get(key),row))throw Error("V6_NATIVE_CANDIDATE_JOURNAL_READBACK");
 }
 return {lock,get,put};
}
function v6NativeCopyCandidateStep(S,io,b,j){
 const id=v6SharedFileId,hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),ver=x=>typeof x==="string"&&/^[0-9]{1,40}$/.test(x),same=(a,z)=>S.canonical(a)===S.canonical(z),m=v6NativeCopyCandidateApproval(S,j);
 if(!b||b.scope!=="PRIVATE_ISOLATED"||b.approved!==true||![b.writerId,b.rootId,b.folderId,b.journalFolderId].every(id)||new Set([b.rootId,b.folderId,b.journalFolderId,m.id]).size!==4)throw Error("V6_NATIVE_CANDIDATE_BINDING");
 const key=io.digestText(S.canonical(["V6_NATIVE_CANDIDATE",b.writerId,b.rootId,b.folderId,m,j.sourceScope])),name="V6_SHARED_NATIVE_"+key,authority="PRIVATE_NATIVE_CANDIDATE_ONLY";
 if(!hex(key))throw Error("V6_NATIVE_CANDIDATE_KEY");
 const out=(status,x={})=>({status,overall:"PARTIAL",authority,publicAuthorized:false,canonSelected:false,nativeBundleComplete:false,attachmentsVerified:false,revisionHistoryVerified:false,renderVerified:false,sourceRetained:true,...x});
 function allowed(){return io.current()===true&&io.checkBinding(b)===true&&io.authorize(j)===true;}
 const access=e=>!e?.v5Deferred&&[403,404].includes(Number(e?.httpStatus||e?.statusCode||e?.code));
 function observe(){
  if(!allowed())return null;
  const snap=io.snapshot(j);let meta;
  try{meta=io.meta(m.id);}catch(e){if(access(e))return null;throw e;}
  if(io.managed(meta)||!allowed())return null;
  return v6NativeCopyCandidateObservation(S,j,snap,meta,j.sourceScope==="OWNER_ONLY"?io.ownerOnly(m.id):false);
 }
 function candidates(){
  const r=io.find(key,b);
  if(!r||r.complete!==true||!Array.isArray(r.items)||r.items.length>1)return null;
  if(r.items.some(x=>!id(x?.id)||[b.rootId,b.folderId,b.journalFolderId,m.id].includes(x.id)))throw Error("V6_NATIVE_CANDIDATE_FOUND_ID");
  return r.items;
 }
 function getStructure(meta){
  const data=io.structure(meta);
  return v6NativeCopyCandidateStructure(meta,data,io.digestText);
 }
 function target(k){
  if(!allowed())return null;
  let t;try{t=io.meta(k);}catch(e){if(access(e))return null;throw e;}
  if(!t||t.id!==k||t.name!==name||t.mime!==m.mime||!ver(t.version)||t.ownedByMe!==true||t.shared!==false||t.trashed!==false||t.driveId||!same(t.parents,[b.folderId])||t.appProperties?.novelV6Writer!==b.writerId||t.appProperties?.novelV6NativeCandidate!==key||io.ownerOnly(k)!==true)return null;
  return t;
 }
 return io.lock(()=>{
  if(!allowed())return out("NATIVE_CANDIDATE_APPROVAL_REVIEW");
  let prior=io.get(key);
  if(prior&&(prior.key!==key||prior.name!==name||prior.authority!==authority||!same(prior.sourceIdentity,m)||prior.sourceScope!==j.sourceScope||!["DISPATCHED","ID_OBSERVED","COPY_READBACK"].includes(prior.phase)||!hex(prior.sourceStructure?.sha256)))throw Error("V6_NATIVE_CANDIDATE_INTENT_MISMATCH");
  let initial=observe();
  if(!prior){
   if(!initial)return out("NATIVE_CANDIDATE_SOURCE_REVIEW");
   let proof;try{proof=getStructure(m);}catch(e){if(access(e))return out("NATIVE_CANDIDATE_STRUCTURE_ACCESS_REVIEW");throw e;}
   if(!same(initial,observe()))return out("NATIVE_CANDIDATE_SOURCE_CHANGED");
   const list=candidates();if(!list||list.length)return out("NATIVE_CANDIDATE_UNBOUND_OR_COLLISION_REVIEW");
   io.reserve();
   if(!same(initial,observe()))return out("NATIVE_CANDIDATE_SOURCE_CHANGED");
   const again=candidates();if(!again||again.length)return out("NATIVE_CANDIDATE_UNBOUND_OR_COLLISION_REVIEW");
   prior={key,name,authority,sourceIdentity:m,sourceScope:j.sourceScope,sourceStructure:proof,sourceObservation:initial,phase:"DISPATCHED"};
   io.put(key,prior);if(!same(io.get(key),prior))throw Error("V6_NATIVE_CANDIDATE_INTENT_READBACK");
   if(!same(initial,observe()))return out("NATIVE_CANDIDATE_DISPATCH_NOT_RETRIED");
   // The provider allocates the copy ID. Never call copy again after DISPATCHED.
   const copied=io.copy(m.id,{name,parents:[b.folderId],appProperties:{novelV6Writer:b.writerId,novelV6NativeCandidate:key}});
   if(!copied||!id(copied.id)||[m.id,b.rootId,b.folderId,b.journalFolderId].includes(copied.id))return out("NATIVE_CANDIDATE_COPY_RESPONSE_UNCERTAIN");
   prior={...prior,phase:"ID_OBSERVED",objectId:copied.id};io.put(key,prior);
   if(!same(io.get(key),prior))throw Error("V6_NATIVE_CANDIDATE_ID_READBACK");
  }else if(prior.phase==="DISPATCHED"){
   const list=candidates();
   if(!list||list.length!==1)return out("NATIVE_CANDIDATE_DISPATCH_UNCERTAIN_NO_RETRY");
   prior={...prior,phase:"ID_OBSERVED",objectId:list[0].id};io.put(key,prior);
   if(!same(io.get(key),prior))throw Error("V6_NATIVE_CANDIDATE_ID_READBACK");
  }
  if(!id(prior.objectId)||[m.id,b.rootId,b.folderId,b.journalFolderId].includes(prior.objectId))throw Error("V6_NATIVE_CANDIDATE_INTENT_ID");
  const t=target(prior.objectId);
  if(!t||prior.phase==="COPY_READBACK"&&prior.destinationVersion!==t.version)return out("NATIVE_CANDIDATE_PRIVATE_LOCATION_OR_VERSION_REVIEW",{objectId:prior.objectId});
  let proof;try{proof=getStructure({id:t.id,mime:t.mime});}catch(e){if(access(e))return out("NATIVE_CANDIDATE_COPY_STRUCTURE_ACCESS_REVIEW",{objectId:t.id});throw e;}
  if(!same(t,target(t.id)))return out("NATIVE_CANDIDATE_COPY_CHANGED",{objectId:t.id});
  const now=observe(),current=!!now&&same(prior.sourceObservation,now)&&(!initial||same(initial,now));
  if(prior.phase==="COPY_READBACK"&&!same(prior.copyStructure,proof))return out("NATIVE_CANDIDATE_COPY_STRUCTURE_CHANGED",{objectId:t.id});
  if(prior.phase!=="COPY_READBACK"){
   prior={...prior,phase:"COPY_READBACK",destinationVersion:t.version,copyStructure:proof,sourceCurrentAtReadback:current};
   io.put(key,prior);if(!same(io.get(key),prior))throw Error("V6_NATIVE_CANDIDATE_RECEIPT_READBACK");
  }
  if(!same(t,target(t.id)))return out("NATIVE_CANDIDATE_COPY_CHANGED",{objectId:t.id});
  const last=observe(),stable=current&&!!last&&same(now,last)&&prior.sourceCurrentAtReadback===true,match=proof.sha256===prior.sourceStructure.sha256;
  return out(!stable?"NATIVE_CANDIDATE_SOURCE_VERSION_UNVERIFIED":!match?"NATIVE_CANDIDATE_STRUCTURE_DIFFERENCE_REVIEW":"NATIVE_CANDIDATE_STRUCTURE_MATCH",{objectId:t.id,destinationVersion:t.version,nativeCopyLocationVerified:true,privateStructureReadbackVerified:true,apiStructureMatch:match,currentSourceVerified:stable&&match,nativeOriginalVerified:false,sourceStructure:prior.sourceStructure,copyStructure:proof});
 });
}
function testV6NativeCopyCandidate(S){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},fail=f=>{try{f();return false;}catch(e){return true;}},clone=x=>JSON.parse(JSON.stringify(x)),digest=s=>{let a=2166136261,b=5381;for(let i=0;i<s.length;i++){a=Math.imul(a^s.charCodeAt(i),16777619);b=Math.imul(b,33)^s.charCodeAt(i);}return((a>>>0).toString(16).padStart(8,"0")+(b>>>0).toString(16).padStart(8,"0")).repeat(4);};
 const DOC="application/vnd.google-apps.document",SHEET="application/vnd.google-apps.spreadsheet",SLIDE="application/vnd.google-apps.presentation",b={writerId:"writer",rootId:"root",folderId:"private",journalFolderId:"journal",approved:true,scope:"PRIVATE_ISOLATED",allowInitialize:true};
 const job={sourceId:"source",sourceVersion:"7",sourceName:"chapter",sourceMime:DOC,sourceParents:[],sourceDriveId:null,sourceScope:"v6_shared_visible",representation:"NATIVE_COPY",privateApproved:true,publicPlacementRequested:false};
 const tab=(id,text)=>({tabProperties:{tabId:id,title:id},documentTab:{body:{content:[{paragraph:{elements:[{textRun:{content:text}}]}}]}}});
 const structure=(id,mime)=>mime===DOC?{documentId:id,title:id,tabs:[{...tab("tabA","第一分頁\n"),childTabs:[tab("tabB","第二分頁\n")]}]}:mime===SHEET?{spreadsheetId:id,spreadsheetUrl:"https://example.invalid/"+id,properties:{title:id,locale:"en_US"},sheets:[{properties:{sheetId:0,sheetType:"GRID",title:"A"},data:[{rowData:[{values:[{userEnteredValue:{formulaValue:"=1+1"},effectiveValue:{numberValue:2}}]}]}]}]}:{presentationId:id,title:id,pageSize:{width:{magnitude:720,unit:"PT"}},slides:[{objectId:"page",pageElements:[{objectId:"element",shape:{text:{textElements:[{textRun:{content:"slide"}}]}}}]}]};
 function fixture(j=job){
  const f={heads:new Map(),objects:new Map(),dest:new Map(),seq:0,copies:0,reads:0,locked:false,approved:true,current:true,bound:true,managed:false,complete:true,owner:true,sourceAccess:true,findComplete:true,failCopy:false,hook:null,copyHook:null,targetHook:null};
  f.storage={digest,lock:fn=>{if(f.locked)throw Error("nested");f.locked=true;try{return fn();}finally{f.locked=false;}},head:k=>f.heads.get(k)||null,setHead:(k,v)=>f.heads.set(k,clone(v)),put:(s,v)=>{const id="o"+(++f.seq);f.objects.set(id,v);return id;},get:k=>f.objects.get(k)};
  f.meta={...v6SharedPreservationApprovalIdentity(j),ownedByMe:j.sourceScope==="OWNER_ONLY",shared:j.sourceScope!=="OWNER_ONLY",trashed:false,canCopy:true,canDownload:false,appProperties:{}};
  f.row={...v6SharedPreservationApprovalIdentity(j),epoch:"e",status:"DISCOVERED_UNCLASSIFIED"};
  f.doc=structure(j.sourceId,j.sourceMime);
  f.make=()=>{
   const journal=buildV6NativeCopyCandidateJournal(S,f.storage,b);
   f.io={lock:journal.lock,get:journal.get,put:journal.put,current:()=>f.current,checkBinding:()=>f.bound,authorize:()=>f.approved,managed:()=>f.managed,snapshot:()=>({scope:j.sourceScope,complete:f.complete,epoch:"e",row:f.row}),ownerOnly:()=>f.owner,digestText:digest,reserve:()=>{},meta:k=>{if(k===j.sourceId){if(!f.sourceAccess)throw Object.assign(Error("denied"),{httpStatus:403});return clone(f.meta);}return f.dest.has(k)?clone(f.dest.get(k).meta):null;},structure:m=>{f.reads++;if(m.id===j.sourceId){if(f.hook)f.hook();return clone(f.doc);}if(f.targetHook)f.targetHook();return clone(f.dest.get(m.id).doc);},find:(key)=>({complete:f.findComplete,items:[...f.dest.values()].filter(x=>x.meta.appProperties.novelV6NativeCandidate===key).map(x=>({id:x.meta.id}))}),copy:(id,p)=>{f.copies++;const k="copied"+f.copies;f.dest.set(k,{meta:{...p,id:k,mime:j.sourceMime,version:"1",ownedByMe:true,shared:false,trashed:false},doc:structure(k,j.sourceMime)});if(f.copyHook)f.copyHook(k);if(f.failCopy)throw Error("lost response");return {id:k};}};
   return f.io;
  };
  f.step=()=>v6NativeCopyCandidateStep(S,f.make(),b,j);
  f.records=()=>S.build(f.storage,"v6_shared_native_copy").load()?.state.rows||{};
  return f;
 }
 let f=fixture(),r=f.step();
 ok("direct shared reader with canCopy and no canDownload",r.status==="NATIVE_CANDIDATE_STRUCTURE_MATCH"&&r.currentSourceVerified&&r.nativeCopyLocationVerified&&f.copies===1&&!r.nativeOriginalVerified);
 ok("no claim for attachments revisions render or public",!r.attachmentsVerified&&!r.revisionHistoryVerified&&!r.renderVerified&&!r.publicAuthorized&&!r.nativeBundleComplete);
 ok("native copy uses provider ID and exact receipt",Object.values(f.records())[0].objectId==="copied1"&&Object.values(f.records())[0].phase==="COPY_READBACK");
 ok("repeat reads same native copy",f.step().currentSourceVerified&&f.copies===1);
 for(const mime of [SHEET,SLIDE]){f=fixture({...job,sourceMime:mime});r=f.step();ok("native format "+mime+" structure matched",r.apiStructureMatch&&r.currentSourceVerified&&f.copies===1);}
 f=fixture({...job,sourceScope:"OWNER_ONLY",sourceParents:["parent"]});ok("owner only independent proof",f.step().currentSourceVerified);
 f=fixture({...job,sourceScope:"OWNER_ONLY",sourceParents:["parent"]});f.owner=false;ok("owner only permission proof required",f.step().status==="NATIVE_CANDIDATE_SOURCE_REVIEW"&&!f.copies);
 f=fixture();f.meta.canCopy=false;ok("provider canCopy required",f.step().status==="NATIVE_CANDIDATE_SOURCE_REVIEW"&&!f.copies&&!f.reads);
 f=fixture();f.approved=false;ok("explicit approval required",f.step().status==="NATIVE_CANDIDATE_APPROVAL_REVIEW"&&!f.copies&&!f.reads);
 f=fixture();f.bound=false;ok("private binding required",f.step().status==="NATIVE_CANDIDATE_APPROVAL_REVIEW"&&!f.copies);
 f=fixture();f.complete=false;ok("complete live inventory required",f.step().status==="NATIVE_CANDIDATE_SOURCE_REVIEW"&&!f.copies);
 f=fixture();f.managed=true;ok("managed artifact rejected",f.step().status==="NATIVE_CANDIDATE_SOURCE_REVIEW"&&!f.copies);
 f=fixture();f.meta.version="8";ok("stale version rejected",f.step().status==="NATIVE_CANDIDATE_SOURCE_REVIEW"&&!f.copies);
 f=fixture();f.meta.parents=["other"];ok("moved source rejected",f.step().status==="NATIVE_CANDIDATE_SOURCE_REVIEW"&&!f.copies);
 f=fixture();f.sourceAccess=false;ok("access loss review",f.step().status==="NATIVE_CANDIDATE_SOURCE_REVIEW"&&!f.copies);
 f=fixture();f.hook=()=>{f.meta.version="8";};ok("source race before dispatch rejected",f.step().status==="NATIVE_CANDIDATE_SOURCE_CHANGED"&&!f.copies);
 f=fixture();f.hook=()=>{f.approved=false;};ok("approval race before dispatch rejected",f.step().status==="NATIVE_CANDIDATE_SOURCE_CHANGED"&&!f.copies);
 f=fixture();f.findComplete=false;ok("incomplete search prevents copy",f.step().status==="NATIVE_CANDIDATE_UNBOUND_OR_COLLISION_REVIEW"&&!f.copies);
 f=fixture();f.failCopy=true;ok("lost response keeps dispatched journal",fail(f.step)&&Object.values(f.records())[0].phase==="DISPATCHED"&&f.copies===1);
 f.failCopy=false;r=f.step();ok("lost response recovered only existing copy",r.currentSourceVerified&&f.copies===1);
 f=fixture();f.failCopy=true;fail(f.step);f.dest.clear();ok("uncertain absent never retries",f.step().status==="NATIVE_CANDIDATE_DISPATCH_UNCERTAIN_NO_RETRY"&&f.copies===1);
 f=fixture();f.failCopy=true;fail(f.step);f.findComplete=false;ok("uncertain incomplete search never retries",f.step().status==="NATIVE_CANDIDATE_DISPATCH_UNCERTAIN_NO_RETRY"&&f.copies===1);
 f=fixture();f.failCopy=true;fail(f.step);const z=clone(f.dest.get("copied1"));z.meta.id="another";f.dest.set("another",z);ok("duplicate candidates held",f.step().status==="NATIVE_CANDIDATE_DISPATCH_UNCERTAIN_NO_RETRY"&&f.copies===1);
 f=fixture();f.copyHook=()=>{f.meta.version="8";};r=f.step();ok("source changes after copy do not claim exact version",r.status==="NATIVE_CANDIDATE_SOURCE_VERSION_UNVERIFIED"&&r.nativeCopyLocationVerified&&!r.currentSourceVerified&&f.copies===1);
 f=fixture();f.failCopy=true;fail(f.step);f.meta.version="8";r=f.step();ok("lost response can recover private ID after source edit without exact-version claim",r.nativeCopyLocationVerified&&!r.currentSourceVerified&&f.copies===1);
 f=fixture();f.copyHook=k=>{f.dest.get(k).meta.shared=true;};ok("unexpected sharing fails private guard but retains ID",f.step().status==="NATIVE_CANDIDATE_PRIVATE_LOCATION_OR_VERSION_REVIEW"&&Object.values(f.records())[0].objectId==="copied1");
 f=fixture();r=f.step();f.dest.get(r.objectId).meta.parents=["other"];ok("moved known copy not recreated",f.step().status==="NATIVE_CANDIDATE_PRIVATE_LOCATION_OR_VERSION_REVIEW"&&f.copies===1);
 f=fixture();r=f.step();f.dest.get(r.objectId).meta.version="2";ok("modified known copy not recreated",f.step().status==="NATIVE_CANDIDATE_PRIVATE_LOCATION_OR_VERSION_REVIEW"&&f.copies===1);
 f=fixture();r=f.step();f.dest.clear();ok("missing known copy not recreated",f.step().status==="NATIVE_CANDIDATE_PRIVATE_LOCATION_OR_VERSION_REVIEW"&&f.copies===1);
 f=fixture();f.copyHook=k=>{f.dest.get(k).doc.tabs[0].childTabs[0].documentTab.body.content[0].paragraph.elements[0].textRun.content="wrong";};r=f.step();ok("nested tab difference detected",r.status==="NATIVE_CANDIDATE_STRUCTURE_DIFFERENCE_REVIEW"&&!r.currentSourceVerified&&f.copies===1);
 f=fixture();f.targetHook=()=>{f.dest.get("copied1").meta.version="2";};ok("destination race prevents readback",f.step().status==="NATIVE_CANDIDATE_COPY_CHANGED");
 f=fixture();r=f.step();f.dest.get(r.objectId).doc.tabs[0].tabProperties.title="altered";ok("same metadata but structure corruption detected on retry",f.step().status==="NATIVE_CANDIDATE_COPY_STRUCTURE_CHANGED");
 const m={id:"source",mime:DOC},d=structure("source",DOC);d.tabs[0].documentTab.inlineObjects={img:{imageProperties:{contentUri:"https://example.invalid/token"}}};
 const evidence=v6NativeCopyCandidateStructure(m,d,digest);ok("attachment presence distinct from byte proof",evidence.attachmentReviewRequired&&!evidence.completeAttachmentProof&&evidence.temporaryUris===1);
 const d2=clone(d);d2.tabs[0].documentTab.inlineObjects.img.imageProperties.contentUri="https://example.invalid/other";ok("temporary URLs do not enter exact structure digest",v6NativeCopyCandidateStructure(m,d2,digest).sha256===evidence.sha256);
 ok("Docs shared viewer missing revisionId may still compare observed structure",v6NativeCopyCandidateStructure(m,structure("source",DOC),digest).tabs===2);
 const sh=structure("source",SHEET),shm={id:"source",mime:SHEET};const changed=clone(sh);changed.sheets[0].data[0].rowData[0].values[0].userEnteredValue.formulaValue="=2";ok("formula mutation detected",v6NativeCopyCandidateStructure(shm,sh,digest).sha256!==v6NativeCopyCandidateStructure(shm,changed,digest).sha256);
 delete changed.sheets[0].data;ok("metadata-only sheet cannot pass grid evidence",fail(()=>v6NativeCopyCandidateStructure(shm,changed,digest)));
 const sl=structure("source",SLIDE),slm={id:"source",mime:SLIDE},sl2=clone(sl);sl2.slides[0].pageElements[0].shape.text.textElements[0].textRun.content="changed";ok("slide text mutation detected",v6NativeCopyCandidateStructure(slm,sl,digest).sha256!==v6NativeCopyCandidateStructure(slm,sl2,digest).sha256);
 ok("incorrect provider file ID refused",fail(()=>v6NativeCopyCandidateStructure(m,structure("wrong",DOC),digest)));
 ok("invalid native MIME or extra route refused",fail(()=>v6NativeCopyCandidateApproval(S,{...job,sourceMime:"text/plain"}))&&fail(()=>v6NativeCopyCandidateApproval(S,{...job,route:"fiction"})));
 ok("public placement impossible through private job",fail(()=>v6NativeCopyCandidateApproval(S,{...job,publicPlacementRequested:true})));
 const ri=v6NativeCopyCandidateRevisionIndex({revisions:(id,t)=>t===null?{revisions:[],nextPageToken:"p"}:{revisions:[{id:"r1",modifiedTime:"2026-01-01"}]}},"source");
 ok("empty nonterminal revision page followed",ri.apiPagesComplete&&ri.rows.length===1&&ri.providerHistoryMayBeIncomplete&&!ri.revisionContentVerified);
 ok("revision page cap remains incomplete",!v6NativeCopyCandidateRevisionIndex({revisions:()=>({revisions:[],nextPageToken:"p"})},"source",1).apiPagesComplete);
 ok("revision token cycles rejected",fail(()=>v6NativeCopyCandidateRevisionIndex({revisions:()=>({revisions:[],nextPageToken:"p"})},"source")));
 ok("duplicate revision IDs rejected",fail(()=>v6NativeCopyCandidateRevisionIndex({revisions:()=>({revisions:[{id:"r"},{id:"r"}]})},"source")));
 f=fixture();r=f.step();const jr=buildV6NativeCopyCandidateJournal(S,f.storage,b),rec=Object.values(f.records())[0];
 ok("known ID immutable",jr.lock(()=>fail(()=>jr.put(rec.key,{...rec,objectId:"other"}))));
 ok("native journal cannot regress",jr.lock(()=>fail(()=>jr.put(rec.key,{...rec,phase:"DISPATCHED"}))));
 f.heads.delete("v6_shared_native_copy_binding");ok("missing seal cannot bootstrap over journal",fail(f.step));
 return out;
}
