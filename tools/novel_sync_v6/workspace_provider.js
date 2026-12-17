function v6WorkspaceExactTreeDelta(get,before,after,path,blob,mode){
 const H=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x),C=v6NativeCanonical;
 if(!H(before)||!H(after)||!H(blob)||!["100644","100755"].includes(mode)||typeof path!=="string"||!path.startsWith("小說/"))return false;
 const parts=path.split("/");if(parts.length<3||parts.length>8||parts.some(x=>!x||x==="."||x===".."||/[\\\x00-\x1f\x7f]/.test(x)))return false;
 function rows(sha){
  if(sha===null)return new Map();
  const r=get("/git/trees/"+sha);if(!r||r.sha!==sha||r.truncated!==false||!Array.isArray(r.tree))throw Error("WORKSPACE_GIT_DELTA_TREE");
  const m=new Map();for(const x of r.tree){if(typeof x.path!=="string"||!x.path||x.path.includes("/")||!H(x.sha)||typeof x.type!=="string"||typeof x.mode!=="string"||m.has(x.path))throw Error("WORKSPACE_GIT_DELTA_ENTRY");m.set(x.path,{path:x.path,sha:x.sha,type:x.type,mode:x.mode});}return m;
 }
 function walk(a,z,i){
  if(a===z)return false;const x=rows(a),y=rows(z),n=parts[i],old=x.get(n),now=y.get(n);x.delete(n);y.delete(n);
  if(x.size!==y.size||[...x].some(([k,v])=>C(v)!==C(y.get(k)))||!now)return false;
  if(i===parts.length-1)return now.type==="blob"&&now.mode===mode&&now.sha===blob&&(!old||old.type==="blob"&&old.mode===mode&&old.sha!==blob);
  if(now.type!=="tree"||now.mode!=="040000"||old&&(old.type!=="tree"||old.mode!=="040000"))return false;
  return walk(old?.sha||null,now.sha,i+1);
 }
 return walk(before,after,0);
}
/* Unified workspace isolated provider adapters. No owner grant, deployment or
 * scheduled entrypoint. Use only inside the existing exclusive writer lock.
 * A non-force Git ref update is a fast-forward guard, not a general CAS against
 * arbitrary external forced rewinds. A Docs requiredRevisionId is server-side.
 */
function createV6WorkspaceGitWriter(io,b){
 const H=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x),D=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
 if(!b||b.repository!=="Secileya/Novel"||b.mode!=="ISOLATED_VALIDATION_ONLY"||b.productionTarget!==false||!/^validation\/novel-v6-workspace-[a-z0-9-]+$/.test(b.ref)||!io.git||!io.checkIsolation(b))throw Error("WORKSPACE_GIT_WRITER_SCOPE");
 const ref="refs/heads/"+b.ref,endpoint="/git/refs/heads/"+b.ref;
 function allowed(i){return io.checkIsolation(b)&&i&&i.direction==="D2G"&&/^D2G_(CREATE|UPDATE)_CANDIDATE$/.test(i.action)&&D(i.key)&&i.path===i.source?.path&&i.path===i.destination?.path&&(typeof io.allowedPath==="function"?io.allowedPath(i.path)===true:i.path.startsWith("小說/測試/"))&&i.path.startsWith("小說/")&&i.path.split("/").every(x=>x&&x!=="."&&x!==".."&&!/[\\\x00-\x1f\x7f]/.test(x))&&H(i.destination.commit)&&i.source.state==="PRESENT"&&D(i.source.contentSha256);}
 function current(i){
  if(!allowed(i)||io.git.head()!==i.destination.commit)return false;
  const e=io.git.locate(i.destination.commit,i.path);
  return i.destination.state==="ABSENT"?e===null&&i.action==="D2G_CREATE_CANDIDATE":i.destination.state==="PRESENT"&&i.action==="D2G_UPDATE_CANDIDATE"&&e?.blob===i.destination.blob&&e.mode===i.destination.mode&&["100644","100755"].includes(e.mode);
 }
 const message=i=>"V6 isolated exchange "+i.key;
 function verifyDispatch(i,to){
  if(!allowed(i)||!to||to.path!==i.path||to.state!=="PRESENT"||to.contentSha256!==i.source.contentSha256||!H(to.commit)||io.git.head()!==to.commit)return null;
  const c=io.get("/git/commits/"+to.commit),e=io.git.locate(to.commit,i.path);
  if(c?.sha!==to.commit||typeof c.message!=="string"||c.message.trim()!==message(i)||c.parents?.length!==1||c.parents[0].sha!==i.destination.commit||e?.blob!==to.blob||e.mode!==(i.destination.mode||"100644"))return null;
  const parent=io.get("/git/commits/"+i.destination.commit);if(parent?.sha!==i.destination.commit||!v6WorkspaceExactTreeDelta(io.get,parent.tree?.sha,c.tree?.sha,i.path,to.blob,e.mode))return null;
  return {verified:true,operationKey:i.key,commit:to.commit};
 }
 function prepareDispatch(i,bytes){
  if(!current(i)||!bytes||bytes.length>io.maxBytes||io.digestBytes(bytes)!==i.source.contentSha256)throw Error("WORKSPACE_GIT_PRECONDITION");
  const parent=io.get("/git/commits/"+i.destination.commit);
  if(parent?.sha!==i.destination.commit||!H(parent.tree?.sha))throw Error("WORKSPACE_GIT_PARENT");
  const blob=io.post("/git/blobs",{content:io.base64(bytes),encoding:"base64"});
  if(blob?.sha!==io.git.gitBlob(bytes)||!H(blob.sha))throw Error("WORKSPACE_GIT_BLOB");
  const tree=io.post("/git/trees",{base_tree:parent.tree.sha,tree:[{path:i.path,mode:i.destination.mode||"100644",type:"blob",sha:blob.sha}]});
  if(!H(tree?.sha))throw Error("WORKSPACE_GIT_TREE");
  const c=io.post("/git/commits",{message:message(i),tree:tree.sha,parents:[i.destination.commit]});
  if(!H(c?.sha)||c.parents?.length!==1||c.parents[0].sha!==i.destination.commit||c.tree?.sha!==tree.sha)throw Error("WORKSPACE_GIT_COMMIT");
  const e=io.git.locate(c.sha,i.path);
  if(e?.blob!==blob.sha||e.mode!==(i.destination.mode||"100644")||e.bytes!==bytes.length||!v6WorkspaceExactTreeDelta(io.get,parent.tree.sha,c.tree.sha,i.path,blob.sha,e.mode)||!current(i))throw Error("WORKSPACE_GIT_PRE_DISPATCH_CHANGED");
  // Unattached synthetic Git objects are safe before the durable pending
  // marker. The returned closure is the only ref mutation.
  return ()=>{if(!current(i))throw Error("WORKSPACE_GIT_PRE_DISPATCH_CHANGED");const r=io.patch(endpoint,{sha:c.sha,force:false});
   if(r?.ref!==ref||r.object?.sha!==c.sha||io.git.head()!==c.sha)throw Error("WORKSPACE_GIT_REF_READBACK");
   return {commit:c.sha,blob:blob.sha};};
 }
 function dispatch(i,bytes){return prepareDispatch(i,bytes)();}
 return {supportsAtomicCAS:current,prepareDispatch,dispatch,verifyDispatch};
}

// Reads only existing sealed journal records. The owner-only private I/O and
// all source/receipt access must be live, under the same exclusive script lock.
function createV6WorkspaceNativeWitness(S,io,b){
 const C=S.canonical,H=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),ver=x=>typeof x==="string"&&/^[0-9]{1,40}$/.test(x),DOC="application/vnd.google-apps.document";
 const hold=reason=>({verified:false,reason});
 function readJournal(binding,storage,scope,key){
  const seal=io.digestText(C({writerId:binding.writerId,rootId:binding.rootId,folderId:binding.folderId,journalFolderId:binding.journalFolderId})),p=storage.head(scope+"_binding"),ptr=storage.head(scope);
  if(!ptr||p?.digest!==seal)return null;
  const store=S.build(storage,scope),header=store.loadHeader(),r=store.loadKeys([key]);
  if(!header||header.state.binding!==seal||!r||r.state.revision!==header.state.revision||C(r.ptr)!==C(ptr)||C(storage.head(scope))!==C(ptr))return null;
  return {row:r.state.rows[key]||null,stable:()=>C(storage.head(scope))===C(ptr)&&C(storage.head(scope+"_binding"))===C(p)};
 }
 function verify(spec,source,expectedArchiveSha256=null,literal=null){
  const archived=expectedArchiveSha256!==null,authorized=()=>io.held()&&(archived?H(expectedArchiveSha256)&&io.archiveCurrent?.(source,spec)===true:io.current(source,spec)===true);
  if(!authorized()||!b?.native||!b?.evidence||!b?.transfer||!id(source?.id)||!ver(source.version)||source.state!=="PRESENT"||!H(source.contentSha256)||source.path!==spec.path||!["DOC_TEXT_V1","DOC_MARKDOWN_V1"].includes(spec.profile)||source.profile!==spec.profile)return hold("NATIVE_SOURCE_NOT_CURRENT");
  const n=b.native,e=b.evidence,t=b.transfer;
  if(![n,e,t].every(x=>x.scope==="PRIVATE_ISOLATED"&&x.approved===true&&x.writerId===n.writerId&&x.rootId===n.rootId&&io.checkBinding(x))||new Set([n.folderId,e.folderId,t.folderId,n.journalFolderId,e.journalFolderId,t.journalFolderId,n.rootId]).size!==7)return hold("NATIVE_BINDINGS");
  const m=archived?null:io.meta(source.id);
  if(!archived&&(m?.id!==source.id||m.version!==source.version||m.mime!==DOC||m.ownedByMe!==true||m.shared!==false||m.trashed!==false||m.driveId||C(m.parents)!==C([source.parentId])||!io.ownerOnly(m.id)))return hold("NATIVE_SOURCE_IDENTITY");
  // Historical proof uses sealed old structure, never a new source export.
  let view=archived?v6NativeReadingEvidenceView(S,{...io.evidenceStorage,...io,current:authorized},e,{sourceId:source.id,sourceVersion:source.version,captureImages:true},"OWNER"):null;
  const doc=archived?view?.doc:io.document(source.id);
  if(doc?.documentId!==source.id)return hold(archived?"NATIVE_ARCHIVE_STRUCTURE_REQUIRED":"NATIVE_SOURCE_IDENTITY");
  // Optional historical literal projection: prove the archived native body
  // itself corresponds to the exact prewrite export, not just a stored hash.
  let literalPatchSha256=null;
  if(literal!==null){
   if(!archived||spec.profile!=="DOC_TEXT_V1"||!literal.before||!literal.target||io.digestBytes(literal.before)!==source.contentSha256)return hold("NATIVE_ARCHIVE_LITERAL_PROJECTION");
   const patch=v6WorkspacePlainDocPlan(doc,literal.before,literal.target,spec.profile);
   if(patch.status!=="DOC_LITERAL_PATCH")return hold("NATIVE_ARCHIVE_LITERAL_PROJECTION");
   literalPatchSha256=io.digestText(C(patch.body));
   if(!H(literalPatchSha256))return hold("NATIVE_ARCHIVE_LITERAL_PROJECTION");
  }
  const structure=inspectV6NativeDocument(doc,io.digestText),manifest=v6NativeEvidencePlan(doc,archived),key=io.digestText(JSON.stringify(["V6_NATIVE_COPY",n.writerId,n.rootId,n.folderId,source.id,source.version]));
  const q=readJournal(n,io.nativeStorage,"v6_native_copy",key),copy=q?.row;
  if(!copy||copy.key!==key||copy.phase!=="COPY_OBSERVED"||copy.sourceId!==source.id||copy.sourceVersion!==source.version||copy.sha256!==structure.sha256||!id(copy.objectId)||copy.objectId===source.id||copy.name!=="V6_NATIVE_"+key)return hold("NATIVE_COPY_RECEIPT_REQUIRED");
  const cm=io.meta(copy.objectId),exactCopy=x=>x?.id===copy.objectId&&x.name===copy.name&&x.version===copy.copyVersion&&x.mime===DOC&&x.ownedByMe===true&&x.shared===false&&x.trashed===false&&!x.driveId&&C(x.parents)===C([n.folderId])&&x.appProperties?.novelV6Writer===n.writerId&&x.appProperties?.novelV6Native===key;
  if(!exactCopy(cm)||!io.ownerOnly(copy.objectId))return hold("NATIVE_COPY_LOCATION");
  const cd=io.privateDocument?io.privateDocument(copy.objectId,{sourceId:source.id,sourceVersion:source.version,copyVersion:copy.copyVersion,folderId:n.folderId,writerId:n.writerId,key:copy.key}):io.document(copy.objectId);if(cd.documentId!==copy.objectId||inspectV6NativeDocument(cd,io.digestText).sha256!==structure.sha256)return hold("NATIVE_COPY_STRUCTURE");
  // Reuse the existing native reading evidence reader's sealed structure and
  // per-image bytes, signature and private object checks. No rendered-image
  // evidence is mislabelled as the original uploaded attachment bytes.
  if(!archived)view=v6NativeReadingEvidenceView(S,{...io.evidenceStorage,...io,current:authorized},e,{sourceId:source.id,sourceVersion:source.version,captureImages:true},"OWNER");
  if(view?.status!=="NATIVE_READING_EVIDENCE_RECHECKED"||inspectV6NativeDocument(view.doc,io.digestText).sha256!==structure.sha256||view.doc.revisionId!==doc.revisionId||manifest.unresolved.some(x=>!v6WorkspaceNativeLinkEvidence(doc,x))||manifest.images.some(x=>view.images[x.locator]?.status!=="PRIVATE_BYTES_RECHECKED")||structure.objects>0&&!manifest.images.length)return hold("NATIVE_STRUCTURE_OR_ATTACHMENT_REVIEW");
  // Revision index is evidence of the available API pages, not complete history.
  // Re-read every listed export; provider inaccessible revisions remain holds.
  const refs=[],checks=[];
  function evidence(kind,item=""){
   const k=v6NativeEvidenceKey(io.digestText,e,source.id,source.version,kind,item),v=readJournal(e,io.evidenceStorage,"v6_native_evidence",k),r=v?.row;
   if(!r||r.key!==k||r.phase!=="VERIFIED"||r.kind!==kind||r.item!==item||r.sourceId!==source.id||r.sourceVersion!==source.version||!id(r.objectId)||!H(r.sha256)||!ver(r.copyVersion))return null;
   const x=io.readPrivate(r.objectId,e),match=m=>m?.id===r.objectId&&m.name==="V6_EVIDENCE_"+k&&m.version===r.copyVersion&&m.mime===r.mime&&m.ownedByMe===true&&m.shared===false&&m.trashed===false&&!m.driveId&&C(m.parents)===C([e.folderId])&&m.appProperties?.novelV6Writer===e.writerId&&m.appProperties?.novelV6Intent===k;
   if(!x||!match(x.meta)||!io.ownerOnly(r.objectId)||x.bytes.length!==r.bytes||io.digestBytes(x.bytes)!==r.sha256)return null;
   refs.push({key:k,sha256:r.sha256,version:r.copyVersion});checks.push(()=>v.stable()&&match(io.meta(r.objectId))&&io.ownerOnly(r.objectId));
   return {r,bytes:x.bytes};
  }
  const rev=evidence("REVISION_INDEX");if(!rev||rev.r.mime!=="application/json"||rev.r.summary?.apiPagesComplete!==true||rev.r.summary?.providerHistoryMayBeIncomplete!==true)return hold("NATIVE_REVISION_INDEX_REQUIRED");
  const ri=JSON.parse(v6StrictUtf8(rev.bytes)),ids=rev.r.summary.revisionIds;
  if(!Array.isArray(ids)||ids.length>32||new Set(ids).size!==ids.length||!ids.every(id)||ri.sourceId!==source.id||ri.sourceVersion!==source.version||ri.providerHistoryMayBeIncomplete!==true||!Array.isArray(ri.revisions)||C(ri.revisions.map(x=>x.id))!==C(ids))return hold("NATIVE_REVISION_COVERAGE_REVIEW");
  for(const revision of ids){const x=evidence("REVISION_DOCX",revision);if(!x||x.r.summary?.revisionId!==revision||x.r.mime!=="application/vnd.openxmlformats-officedocument.wordprocessingml.document"||x.r.summary?.binaryDiagnostic?.crcVerified!==true)return hold("NATIVE_REVISION_EXPORT_REQUIRED");}
  // Current DOCX export is separately staged by existing private transfer.
  const docxRep=createV6FormatPolicy().planPrivate(archived?{id:source.id,name:"archive",version:source.version,mime:DOC,trashed:false}:{...m,trashed:false}).representations?.find(r=>r.key==="NATIVE_DOCX");
  if(!docxRep)return hold("NATIVE_DOCX_PLAN");
  const transferKey=io.digestText(JSON.stringify([t.writerId,t.folderId,t.rootId,source.id,source.version,docxRep.key,docxRep.mime,docxRep.path]));
  if(!io.transferStorage.head("v6_transfer_journal")||!io.transferStorage.head("v6_transfer_binding"))return hold("NATIVE_DOCX_TRANSFER_REQUIRED");
  const trPtr=io.transferStorage.head("v6_transfer_journal"),trSeal=io.transferStorage.head("v6_transfer_binding"),trStable=()=>C(io.transferStorage.head("v6_transfer_journal"))===C(trPtr)&&C(io.transferStorage.head("v6_transfer_binding"))===C(trSeal);
  const tr=readV6TransferReceiptUnderLock(S,io.transferStorage,t,transferKey,io.held,io.checkBinding),obj=tr&&io.readPrivate(tr.objectId,t);
  if(!trStable()||!tr||tr.key!==transferKey||tr.path!==docxRep.path||!id(tr.objectId)||!H(tr.sha256)||!ver(tr.destinationVersion)||tr.status!=="PRIVATE_VERIFIED"||tr.sourceId!==source.id||tr.sourceVersion!==source.version||tr.representation!=="NATIVE_DOCX"||tr.mime!=="application/vnd.openxmlformats-officedocument.wordprocessingml.document"||!obj||obj.meta?.id!==tr.objectId||obj.meta.version!==tr.destinationVersion||obj.meta.name!==tr.name||obj.meta.mime!==tr.mime||obj.meta.ownedByMe!==true||obj.meta.shared!==false||obj.meta.trashed!==false||obj.meta.driveId||C(obj.meta.parents)!==C([t.folderId])||obj.meta.appProperties?.novelV6Intent!==tr.key||obj.meta.appProperties?.novelV6Writer!==t.writerId||!io.ownerOnly(tr.objectId)||obj.bytes.length!==tr.bytes||io.digestBytes(obj.bytes)!==tr.sha256)return hold("NATIVE_DOCX_TRANSFER_REQUIRED");
  if(!archived){const live=io.readDrive(spec);
   if(live.id!==source.id||live.version!==source.version||live.contentSha256!==source.contentSha256||io.digestBytes(live.bytes)!==source.contentSha256||C(io.meta(source.id))!==C(m))return hold("NATIVE_WITNESS_STALE");}
  if(!q.stable()||!exactCopy(io.meta(copy.objectId))||!io.ownerOnly(copy.objectId)||!view.fresh()||!checks.every(f=>f())||!authorized())return hold("NATIVE_WITNESS_STALE");
  const coverage={nativeCopy:"EXACT_API_STRUCTURE_RECHECKED",renderedImages:manifest.images.length,renderedImageBytesVerified:true,originalUploadBytesVerified:false,originalUploadDisposition:manifest.images.length?"UNAVAILABLE_FROM_RENDERED_IMAGE_RECEIPTS_KEEP_ORIGINAL_REVIEW":"NO_IMAGE_LOCATORS_OBSERVED",listedRevisionExports:ids.length,revisionIndexApiPagesComplete:true,fullProviderHistoryVerified:false,revisionDisposition:"AVAILABLE_API_REVISIONS_ONLY"};
  const evidenceSha256=io.digestText(C({sourceId:source.id,sourceVersion:source.version,profile:spec.profile,exportSha256:source.contentSha256,coverage,copy:{key,sha256:copy.sha256,version:copy.copyVersion},structure:view.source.sha256,images:view.refs,revisions:refs,docx:{key:tr.key,sha256:tr.sha256,version:tr.destinationVersion}}));
  if(!H(evidenceSha256))throw Error("NATIVE_WITNESS_DIGEST");
  if(archived&&evidenceSha256!==expectedArchiveSha256)return hold("NATIVE_ARCHIVE_RECEIPT_MISMATCH");
  const fresh=()=>authorized()&&q.stable()&&trStable()&&exactCopy(io.meta(copy.objectId))&&io.ownerOnly(copy.objectId)&&view.fresh()&&checks.every(f=>f())&&(()=>{const x=io.meta(tr.objectId);return x?.id===tr.objectId&&x.version===tr.destinationVersion&&x.name===tr.name&&x.mime===tr.mime&&x.ownedByMe===true&&x.shared===false&&x.trashed===false&&!x.driveId&&C(x.parents)===C([t.folderId])&&x.appProperties?.novelV6Writer===t.writerId&&x.appProperties?.novelV6Intent===tr.key&&io.ownerOnly(tr.objectId);})();
  return {verified:true,sourceId:source.id,sourceVersion:source.version,profile:spec.profile,exportSha256:source.contentSha256,evidenceSha256,nativeOriginalVerified:true,structureVerified:true,attachmentsVerified:true,revisionCoverageDocumented:true,providerHistoryMayBeIncomplete:true,attachmentEvidence:"NATIVE_COPY_PLUS_RENDERED_IMAGE_BYTES_NOT_ORIGINAL_UPLOAD",coverage,originalUploadBytesVerified:false,fullProviderHistoryVerified:false,archived,liveSourceVerified:!archived,...(literal!==null?{literalProjectionVerified:true,sourceRevisionId:doc.revisionId,literalPatchSha256}:{}),fresh};
 }
 return {verify:(spec,source)=>verify(spec,source),verifyArchived:(spec,source,expected)=>H(expected)?verify(spec,source,expected):hold("NATIVE_ARCHIVE_RECEIPT_REQUIRED"),verifyArchivedLiteral:(spec,source,expected,before,target)=>H(expected)?verify(spec,source,expected,{before,target}):hold("NATIVE_ARCHIVE_RECEIPT_REQUIRED")};
}

// Bounded same-ID text update. Supports exact literal plain-text projections;
// formatting, tables, links, images, multiple tabs, tracked suggestions and
// ambiguous Markdown projection are held, not flattened. Existing native
// copy/structure/history witness is required before use.
function v6WorkspacePlainDocPlan(doc,beforeBytes,afterBytes,profile){
 const hold=reason=>({status:"HOLD",reason});
 if(!doc||typeof doc.revisionId!=="string"||!doc.revisionId||doc.tabs?.length!==1||doc.tabs[0].childTabs?.length||!["DOC_TEXT_V1","DOC_MARKDOWN_V1"].includes(profile))return hold("DOC_TAB_OR_REVISION_REVIEW");
 const t=doc.tabs[0],dt=t.documentTab,tabId=t.tabProperties?.tabId;
 if(!v6NativeDocsTabId(tabId)||!Array.isArray(dt?.body?.content))return hold("DOC_BODY_REVIEW");
 for(const k of ["inlineObjects","positionedObjects","headers","footers","footnotes","lists","namedRanges","suggestedDocumentStyleChanges","suggestedNamedStylesChanges"])if(dt[k]&&Object.keys(dt[k]).length)return hold("DOC_COMPLEX_STRUCTURE");
 let text="",pos=1;
 // Only default/unformatted text: nonempty explicit formatting is held to
 // avoid replacing a style-bearing run with a default one.
 for(const item of dt.body.content){
  if(item.sectionBreak&&item.endIndex===1&&pos===1&&!text)continue;
  const p=item.paragraph;if(!p||item.startIndex!==pos||!Array.isArray(p.elements)||p.bullet||p.positionedObjectIds?.length||Object.keys(p).some(k=>k.startsWith("suggested"))||Object.keys(p.paragraphStyle||{}).some(k=>k!=="namedStyleType"&&k!=="direction")||p.paragraphStyle?.direction!==undefined&&p.paragraphStyle.direction!=="LEFT_TO_RIGHT"||p.paragraphStyle?.namedStyleType&&p.paragraphStyle.namedStyleType!=="NORMAL_TEXT")return hold("DOC_PARAGRAPH_STYLE_REVIEW");
  let part="";
  for(const el of p.elements){
   const r=el.textRun;
   if(!r||typeof r.content!=="string"||el.startIndex!==pos||el.endIndex!==pos+r.content.length||Object.keys(r.textStyle||{}).length||Object.keys(r).some(k=>k!=="content"&&k!=="textStyle")||Object.keys(el).some(k=>!["startIndex","endIndex","textRun"].includes(k)))return hold("DOC_RUN_STYLE_REVIEW");
   part+=r.content;pos+=r.content.length;
  }
  if(!part.endsWith("\n")||part.slice(0,-1).includes("\n")||item.endIndex!==pos)return hold("DOC_PARAGRAPH_INDEX");
  text+=part;
 }
 if(!text.endsWith("\n"))return hold("DOC_TERMINAL_NEWLINE");
 let before,after;try{before=v6StrictUtf8(beforeBytes);after=v6StrictUtf8(afterBytes);}catch(_){return hold("DOC_UTF8");}
 // Google text/plain exports can carry a UTF-8 BOM and CRLF, while the
 // Docs API body uses LF and has no transport BOM. Decode only for index
 // planning: the exchange still compares and preserves exact export bytes.
 // A different target envelope is not a same-representation update.
 if(profile==="DOC_TEXT_V1"){
  const envelope=s=>{
   const bom=s.startsWith("\uFEFF"),body=bom?s.slice(1):s,withoutPairs=body.replace(/\r\n/g,"");
   if(withoutPairs.includes("\r")||body.includes("\r\n")&&withoutPairs.includes("\n"))return null;
   return {bom,separator:body.includes("\r\n")?"CRLF":body.includes("\n")?"LF":null,text:body.replace(/\r\n/g,"\n")};
  };
  const a=envelope(before),z=envelope(after);
  if(!a||!z||a.bom!==z.bom||z.separator!==null&&z.separator!==(a.separator||(a.bom?"CRLF":"LF")))return hold("DOC_EXPORT_ENVELOPE_REVIEW");
  before=a.text;after=z.text;
 }
 const valid=s=>!/[^\S \n\t]|\t|[\x00-\x1f\x7f\uFEFF]/.test(s.replace(/\n/g,""))&&!/[\uD800-\uDFFF]/u.test(s); // /u accepts valid surrogate pairs
 if(!valid(before)||!valid(after))return hold("DOC_CONTROL_OR_ENCODING");
 const hasTerminal=before===text;if(!hasTerminal&&before!==text.slice(0,-1))return hold("DOC_EXPORT_NOT_LITERAL");
 if(hasTerminal&&!after.endsWith("\n"))return hold("DOC_TERMINAL_POLICY");
 const target=hasTerminal?after:after+"\n";
 if(profile==="DOC_MARKDOWN_V1"&&(/[\\#*_~\x60<>\[\]{}|!&]/.test(text+target)||text.slice(0,-1).includes("\n")||target.slice(0,-1).includes("\n")||/^(?:[-+ ]|\d+[.)])/.test(text)||/^(?:[-+ ]|\d+[.)])/.test(target)))return hold("DOC_MARKDOWN_NONLITERAL");
 if(target===text)return hold("DOC_NO_CHANGE");
 const x=Array.from(text.slice(0,-1)),y=Array.from(target.slice(0,-1));let start=0,end=0;
 while(start<x.length&&start<y.length&&x[start]===y[start])start++;
 while(end<x.length-start&&end<y.length-start&&x[x.length-1-end]===y[y.length-1-end])end++;
 const index=1+x.slice(0,start).join("").length,oldEnd=1+x.slice(0,x.length-end).join("").length,insert=y.slice(start,y.length-end).join(""),requests=[];
 if(oldEnd>index)requests.push({deleteContentRange:{range:{startIndex:index,endIndex:oldEnd,tabId}}});
 if(insert)requests.push({insertText:{location:{index,tabId},text:insert}});
 if(!requests.length)return hold("DOC_NO_CHANGE");
 return {status:"DOC_LITERAL_PATCH",documentId:doc.documentId,revisionId:doc.revisionId,tabId,targetText:target,body:{writeControl:{requiredRevisionId:doc.revisionId},requests}};
}

function createV6WorkspaceDocsWriter(io,b){
 const C=v6NativeCanonical,H=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
 function prepare(i,spec,bytes){
  if(!io.checkIsolation(b,spec)||i.direction!=="G2D"||i.action!=="G2D_UPDATE_CANDIDATE"||i.destination.state!=="PRESENT"||!i.destination.id||!H(i.key)||io.digestBytes(bytes)!==i.source.contentSha256)return null;
  const d=io.readDrive(spec),w=io.nativePreservationWitness(spec,i.destination);
  if(d.id!==i.destination.id||d.version!==i.destination.version||d.contentSha256!==i.destination.contentSha256||!w?.verified||w.sourceId!==d.id||w.sourceVersion!==d.version||w.exportSha256!==d.contentSha256||w.profile!==spec.profile||!H(w.evidenceSha256)||w.nativeOriginalVerified!==true||w.structureVerified!==true||w.attachmentsVerified!==true||w.revisionCoverageDocumented!==true)return null;
  const doc=io.document(d.id);if(doc.documentId!==d.id)return null;
  const p=v6WorkspaceDocPatchPlan(doc,d.bytes,bytes,spec.profile,io.digestText);
  if(!v6WorkspaceDocPatchAdmitted(p)||!io.currentDrive(i.destination,spec))return null;
  return {documentId:d.id,revisionId:p.revisionId,patchSha256:io.digestText(C(p.body)),evidenceSha256:w.evidenceSha256,...(p.targetStructureSha256?{targetStructureSha256:p.targetStructureSha256}:{})};
 }
 function review(i,spec,bytes){
  if(!io.checkIsolation(b,spec)||i.direction!=="G2D"||i.destination.state!=="PRESENT")return null;
  const d=io.readDrive(spec);if(d.id!==i.destination.id||d.version!==i.destination.version||d.contentSha256!==i.destination.contentSha256||io.digestBytes(bytes)!==i.source.contentSha256||!io.currentDrive(d,spec))return null;
  const doc=io.document(d.id),plan=v6WorkspaceDocPatchPlan(doc,d.bytes,bytes,spec.profile,io.digestText);if(v6WorkspaceDocPatchAdmitted(plan))return null;
  return {reason:v6WorkspaceNativeHoldReason(doc)};
 }
 function prepareDispatch(i,spec,bytes){
  const p=prepare(i,spec,bytes);
  if(!p||C(p)!==C(i.nativePatch))throw Error("WORKSPACE_DOCS_PRECONDITION");
  const d=io.readDrive(spec),doc=io.document(d.id),plan=v6WorkspaceDocPatchPlan(doc,d.bytes,bytes,spec.profile,io.digestText);
  if(!v6WorkspaceDocPatchAdmitted(plan)||doc.documentId!==p.documentId||doc.revisionId!==p.revisionId||io.digestText(C(plan.body))!==p.patchSha256||!io.currentDrive(i.destination,spec)||!io.checkIsolation(b,spec))throw Error("WORKSPACE_DOCS_REVISION_CHANGED");
  // All expensive preservation and patch planning precedes the pending
  // marker. The closure keeps the exact requiredRevisionId and scope.
  const send=typeof io.prepareBatchUpdate==="function"?io.prepareBatchUpdate(p.documentId,plan.body):()=>io.batchUpdate(p.documentId,plan.body);
  if(typeof send!=="function")throw Error("WORKSPACE_DOCS_PREFLIGHT");
  return ()=>{
  const response=send();
  if(response?.documentId!==p.documentId||typeof response.writeControl?.requiredRevisionId!=="string"||!response.writeControl.requiredRevisionId||response.writeControl.requiredRevisionId===p.revisionId)throw Error("WORKSPACE_DOCS_RESPONSE_UNCERTAIN");
  if(io.staged===true){
   // Persist the server response before any expensive source/export reads.
   // Recovery still needs the exact ID, revision and exported bytes.
   io.recordResponse({key:i.key,documentId:p.documentId,previousRevisionId:p.revisionId,revisionId:response.writeControl.requiredRevisionId,sha256:i.source.contentSha256,patchSha256:p.patchSha256});
   return;
  }
  const post=io.readDrive(spec),live=io.document(p.documentId);
  if(post.id!==p.documentId||post.version===i.destination.version||post.contentSha256!==i.source.contentSha256||io.digestBytes(post.bytes)!==i.source.contentSha256||live.documentId!==p.documentId||live.revisionId!==response.writeControl.requiredRevisionId||!v6WorkspaceRichPatchReadback(live,post.bytes,i.nativePatch.targetStructureSha256,io.digestText)||!io.currentDrive(post,spec))throw Error("WORKSPACE_DOCS_READBACK");
  // The durable operation receipt is required; an equal export after a lost
  // response is not evidence that our request produced the edit.
  io.recordDispatch({key:i.key,documentId:p.documentId,revisionId:live.revisionId,version:post.version,sha256:post.contentSha256,patchSha256:p.patchSha256});
  };
 }
 function dispatch(i,spec,bytes){return prepareDispatch(i,spec,bytes)();}
 function verifyDispatch(i,to){
  let r=io.readDispatch(i.key);
  if(!r&&io.staged===true){
   const a=io.readResponse(i.key),p=i.nativePatch;
   if(!a||!p||a.key!==i.key||a.documentId!==i.destination.id||a.documentId!==to.id||a.previousRevisionId!==p.revisionId||a.revisionId===p.revisionId||a.sha256!==i.source.contentSha256||a.sha256!==to.contentSha256||a.patchSha256!==p.patchSha256||to.version===i.destination.version||!/^[0-9]{1,40}$/.test(to.version||"")||io.document(to.id).revisionId!==a.revisionId||!io.currentDrive(to,{path:i.path,profile:i.destination.profile,mime:i.destination.profile==="DOC_TEXT_V1"?"text/plain":"text/markdown"}))return null;
   r={key:i.key,documentId:to.id,revisionId:a.revisionId,version:to.version,sha256:to.contentSha256,patchSha256:a.patchSha256};
   io.recordDispatch(r);
  }
  if(!r||r.key!==i.key||r.documentId!==i.destination.id||r.documentId!==to.id||r.version!==to.version||r.sha256!==to.contentSha256||r.sha256!==i.source.contentSha256||r.patchSha256!==i.nativePatch?.patchSha256||io.document(to.id).revisionId!==r.revisionId)return null;
  if(i.nativePatch?.targetStructureSha256){const spec={path:i.path,profile:i.destination.profile,mime:"text/markdown"},live=io.readDrive(spec),doc=io.document(to.id);if(live.id!==to.id||live.version!==to.version||live.contentSha256!==to.contentSha256||doc.revisionId!==r.revisionId||!v6WorkspaceRichPatchReadback(doc,live.bytes,i.nativePatch.targetStructureSha256,io.digestText)||!io.currentDrive(live,spec))return null;}
  return {verified:true,operationKey:i.key};
 }
 return {prepare,review,prepareDispatch,dispatch,verifyDispatch};
}

// Composes real provider protocol implementations into the existing exchange
// engine. Caller still supplies a verified isolated owner scope, preservation
// storage and live Drive reader. No fallback to unconditional blob updates.
function createV6WorkspaceProviderExchange(S,io,b){
 const writer=createV6WorkspaceGitWriter(io.gitWriter,b),journal=io.journal;
 const nativeWitness=io.staged===true?v6WorkspaceInvocationWitness(io.nativePreservationWitness):io.nativePreservationWitness;
 const creation=io.driveCreate?createV6WorkspaceDriveCreate({...io.driveCreate,readDrive:io.readDrive,readGit:io.readGit,recordCreateResponse:journal.recordCreateResponse,readCreateResponse:journal.readCreateResponse},b):null;
 const docs=createV6WorkspaceDocsWriter({...io.docsWriter,readDrive:io.readDrive,nativePreservationWitness:nativeWitness,staged:io.staged===true,recordDispatch:journal.recordDispatch,readDispatch:journal.readDispatch,recordResponse:journal.recordResponse,readResponse:journal.readResponse},b);
 return createV6WorkspaceExchange(createV6WorkspaceCore(),{
  ...io,nativePreservationWitness:nativeWitness,
  ...(creation?{prepareDriveCreate:(i,sp,bytes)=>creation.prepare(i,sp,bytes),supportsNewCreate:(i,bind,sp)=>io.checkIsolation(bind,sp)&&!!i.driveCreate}:{}),
  prepareNativeUpdate:(i,sp,bytes)=>docs.prepare(i,sp,bytes),
  reviewNativeUpdate:(i,sp,bytes)=>docs.review(i,sp,bytes),
  supportsAtomicCAS:(i,bind,sp)=>i.direction==="D2G"?writer.supportsAtomicCAS(i):!!i.nativePatch&&io.checkIsolation(bind,sp),
  prepareDispatch:(i,bytes,bind,sp)=>{if(!io.checkIsolation(bind,sp))throw Error("WORKSPACE_ISOLATION_CHANGED");return i.direction==="D2G"?writer.prepareDispatch(i,bytes):i.driveCreate?creation.preflight(i,sp,bytes):docs.prepareDispatch(i,sp,bytes);},
  dispatchCAS:(i,bytes,bind,sp)=>{if(!io.checkIsolation(bind,sp))throw Error("WORKSPACE_ISOLATION_CHANGED");return i.direction==="D2G"?writer.dispatch(i,bytes):i.driveCreate?creation.preflight(i,sp,bytes)():docs.dispatch(i,sp,bytes);},
  verifyDispatch:(i,to,sp)=>i.direction==="D2G"?writer.verifyDispatch(i,to):i.driveCreate?creation.verifyDispatch(i,to,sp):docs.verifyDispatch(i,to)
 });
}

// GAS REST plumbing: fixed service hosts, no redirect, no credentials in
// receipts or logs. An owner-sealed isolated provider grant is required in
// addition to the higher-level path/ancestry/preservation checks.
function novelV6WorkspaceProviderTransport_(binding,budget,recovery=false){
 const props=PropertiesService.getScriptProperties(),writer=ScriptApp.getScriptId(),digest=s=>Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,s,Utilities.Charset.UTF_8).map(x=>(x&255).toString(16).padStart(2,"0")).join(""),ctx=v6WorkspaceFixtureContext(k=>props.getProperty(k),digest,writer,recovery),raw=props.getProperty(ctx.keys.grant),runtime=ctx.cfgRaw,tokenRaw=props.getProperty("NOVEL_V6_GITHUB_TOKEN");
 let grant,cfg;try{grant=JSON.parse(raw||"null");cfg=JSON.parse(runtime||"null");}catch(_){throw Error("WORKSPACE_PROVIDER_CONFIG");}
 const C=v6NativeCanonical,valid=()=>!!tokenRaw&&tokenRaw===props.getProperty("NOVEL_V6_GITHUB_TOKEN")&&ctx.current()&&raw===props.getProperty(ctx.keys.grant)&&runtime===props.getProperty("NOVEL_V6_RUNTIME_CONFIG")&&grant?.schema===2&&grant.ownerApproved===true&&grant.writerId===writer&&grant.mode==="ISOLATED_VALIDATION_ONLY"&&grant.productionTarget===false&&C(grant.binding)===C(binding)&&binding.writerId===writer&&binding.repository==="Secileya/Novel"&&/^validation\/novel-v6-workspace-[a-z0-9-]+$/.test(binding.ref)&&cfg?.writerId===writer&&cfg.isolated===true&&cfg.enabled===false&&cfg.publicWritesEnabled===false&&Array.isArray(grant.fixtureDocumentIds)&&grant.fixtureDocumentIds.every(x=>/^[A-Za-z0-9_-]{1,180}$/.test(x));
 if(!valid())throw Error("WORKSPACE_PROVIDER_SCOPE");
 const hex=bs=>bs.map(x=>(x&255).toString(16).padStart(2,"0")).join(""),digestBytes=bs=>hex(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,bs)),digestText=s=>digestBytes(Utilities.newBlob(s,"text/plain").getBytes()),gitBlob=bs=>hex(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_1,Utilities.newBlob("blob "+bs.length+"\0").getBytes().concat(Array.from(bs))));
 const fixtureDrive=novelV6WorkspaceFixtureDriveIO_(budget,props,raw,runtime,binding,recovery),fixtureScope=createV6WorkspaceFixtureFence(fixtureDrive,binding,grant,cfg);
 function call(host,path,method,payload,token){
  if(!valid()||!fixtureDrive.current()||!fixtureDrive.noTriggers()||typeof token!=="string"||!token)throw Error("WORKSPACE_PROVIDER_AUTH");
  const options={method,headers:{Authorization:"Bearer "+token,Accept:"application/json"},muteHttpExceptions:true,followRedirects:false};
  if(host==="https://api.github.com/repos/Secileya/Novel"){options.headers.Accept="application/vnd.github+json";options.headers["X-GitHub-Api-Version"]="2022-11-28";}
  if(payload!==undefined){options.contentType="application/json";options.payload=JSON.stringify(payload);}
  const r=budget.call("fetch",()=>UrlFetchApp.fetch(host+path,options)),status=r.getResponseCode();budget.http(status,r.getAllHeaders());
  if(status!==200&&status!==201)throw Error("WORKSPACE_PROVIDER_HTTP_"+status);
  if(r.getContent().length>16*1024*1024)throw Error("WORKSPACE_PROVIDER_RESPONSE_LIMIT");
  return JSON.parse(r.getContentText());
 }
 const gitHost="https://api.github.com/repos/Secileya/Novel",docsHost="https://docs.googleapis.com/v1/documents/",gitToken=()=>tokenRaw;
 function ghGet(p){if(p!=="/git/ref/heads/"+binding.ref&&!/^\/git\/(?:commits|trees|blobs)\/[a-f0-9]{40}$/.test(p))throw Error("WORKSPACE_GIT_GET_SCOPE");return call(gitHost,p,"get",undefined,gitToken());}
 function ghPost(p,v){
  if(!["/git/blobs","/git/trees","/git/commits"].includes(p))throw Error("WORKSPACE_GIT_POST_SCOPE");
  if(p==="/git/blobs"&&(v.encoding!=="base64"||typeof v.content!=="string"||v.content.length>4096||!fixtureScope.allowedDigest(digestBytes(Utilities.base64Decode(v.content)))))throw Error("WORKSPACE_GIT_FIXTURE_BYTES");
  if(p==="/git/trees"){if(!Array.isArray(v.tree)||v.tree.length!==1||v.tree[0].type!=="blob"||!["100644","100755"].includes(v.tree[0].mode))throw Error("WORKSPACE_GIT_FIXTURE_PATH");fixtureScope.verify(fixtureScope.spec(v.tree[0].path));}
  if(p==="/git/commits"&&(!/^V6 isolated exchange [a-f0-9]{64}$/.test(v.message)||v.parents?.length!==1))throw Error("WORKSPACE_GIT_COMMIT_SCOPE");
  return call(gitHost,p,"post",v,gitToken());
 }
 function ghPatch(p,v){if(p!=="/git/refs/heads/"+binding.ref||v.force!==false||!/^[a-f0-9]{40}$/.test(v.sha))throw Error("WORKSPACE_GIT_PATCH_SCOPE");fixtureScope.layoutNow();return call(gitHost,p,"patch",v,gitToken());}
 const docId=id=>{if(!grant.fixtureDocumentIds.includes(id))throw Error("WORKSPACE_DOC_FIXTURE_SCOPE");return encodeURIComponent(id);};
 function getDocument(id){return call(docsHost,encodeURIComponent(id)+"?includeTabsContent=true&suggestionsViewMode=SUGGESTIONS_INLINE","get",undefined,ScriptApp.getOAuthToken());}
 function document(id){docId(id);const sp=fixtureScope.byId(id),before=fixtureScope.verify(sp),d=getDocument(id),after=fixtureScope.verify(sp);if(d.documentId!==id||C(before)!==C(after))throw Error("WORKSPACE_FIXTURE_DOC_READBACK");return d;}
 function privateDocument(id,proof){const before=fixtureScope.copy(id,proof),d=getDocument(id),after=fixtureScope.copy(id,proof);if(d.documentId!==id||C(before)!==C(after))throw Error("WORKSPACE_FIXTURE_COPY_READBACK");return d;}
 function prepareBatchUpdate(id,p){
  if(typeof p?.writeControl?.requiredRevisionId!=="string"||!p.writeControl.requiredRevisionId||Object.keys(p.writeControl).length!==1||!Array.isArray(p.requests)||p.requests.length<1||p.requests.length>2||p.requests.some(r=>Object.keys(r).length!==1||!r.insertText&&!r.deleteContentRange))throw Error("WORKSPACE_DOC_PATCH_SCOPE");
  const sp=fixtureScope.byId(id),before=fixtureScope.verifySource(sp),doc=document(id),allowed=fixtureScope.texts.some(a=>fixtureScope.texts.some(z=>{const plan=v6WorkspacePlainDocPlan(doc,fixtureDrive.encode(a),fixtureDrive.encode(z),sp.profile);return plan.status==="DOC_LITERAL_PATCH"&&C(plan.body)===C(p);}));
  if(!allowed||!fixtureDrive.current()||C(before)!==C(fixtureScope.verifySource(sp)))throw Error("WORKSPACE_FIXTURE_DOC_SYNTHETIC_PATCH");
  return ()=>{if(C(before)!==C(fixtureScope.verify(sp)))throw Error("WORKSPACE_FIXTURE_DOC_REVISION_CHANGED");return call(docsHost,docId(id)+":batchUpdate","post",p,ScriptApp.getOAuthToken());};
 }
 function batchUpdate(id,p){return prepareBatchUpdate(id,p)();}
 const cachedGet=v6ImmutableGitReadCache(ghGet);
 const git=createV6PinnedGit({repository:binding.repository,branch:binding.ref,maxBytes:1024*1024,get:cachedGet,gitBytes:sha=>{const r=ghGet("/git/blobs/"+sha);if(r.sha!==sha||r.encoding!=="base64"||typeof r.content!=="string")throw Error("WORKSPACE_GIT_BLOB_RESPONSE");return Utilities.base64Decode(r.content.replace(/\s/g,""));},gitBlob,digestBytes,reserve:()=>budget.reserve({fetch:1},1000)});
 return {valid:()=>valid()&&fixtureDrive.current()&&fixtureDrive.noTriggers(),git,gitWriter:{git,get:cachedGet,post:ghPost,patch:ghPatch,base64:bs=>Utilities.base64Encode(bs),digestBytes,maxBytes:1024*1024,checkIsolation:()=>valid()&&fixtureDrive.current()&&fixtureDrive.noTriggers()},document,privateDocument,batchUpdate,prepareBatchUpdate,digestBytes,digestText,fixtureScope,fixtureDrive};
}

function testV6WorkspaceProvider(){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},fails=f=>{try{f();return false;}catch(_){return true;}};
 const digest=s=>{s=typeof s==="string"?s:JSON.stringify(s);let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return (h>>>0).toString(16).padStart(8,"0").repeat(8);},bytes=s=>Array.from(s).map(x=>x.charCodeAt(0)),C=v6NativeCanonical;
 const doc=(text="abc\n",rev="r1")=>({documentId:"doc",revisionId:rev,tabs:[{tabProperties:{tabId:"t.0"},documentTab:{body:{content:[{startIndex:1,endIndex:1+text.length,paragraph:{paragraphStyle:{namedStyleType:"NORMAL_TEXT"},elements:[{startIndex:1,endIndex:1+text.length,textRun:{content:text,textStyle:{}}}]}}]}}}]});
 const p=v6WorkspacePlainDocPlan(doc(),bytes("abc\n"),bytes("axc\n"),"DOC_TEXT_V1");
 ok("plain same-ID patch uses revision and precise range",p.status==="DOC_LITERAL_PATCH"&&p.body.writeControl.requiredRevisionId==="r1"&&p.body.requests[0].deleteContentRange.range.startIndex===2&&p.body.requests[1].insertText.text==="x");
 ok("final newline not deleted",v6WorkspacePlainDocPlan(doc(),bytes("abc\n"),bytes("a\n"),"DOC_TEXT_V1").body.requests[0].deleteContentRange.range.endIndex===4);
 ok("markdown exact literal permitted",v6WorkspacePlainDocPlan(doc(),bytes("abc"),bytes("xyz"),"DOC_MARKDOWN_V1").status==="DOC_LITERAL_PATCH");
 ok("markdown syntax is not guessed",v6WorkspacePlainDocPlan(doc(),bytes("abc"),bytes("# xyz"),"DOC_MARKDOWN_V1").status==="HOLD");
 const normalDirection=doc();normalDirection.tabs[0].documentTab.body.content[0].paragraph.paragraphStyle.direction="LEFT_TO_RIGHT";ok("Google Docs default explicit paragraph direction allowed",v6WorkspacePlainDocPlan(normalDirection,bytes("abc\n"),bytes("axc\n"),"DOC_TEXT_V1").status==="DOC_LITERAL_PATCH");
 const rtl=doc();rtl.tabs[0].documentTab.body.content[0].paragraph.paragraphStyle.direction="RIGHT_TO_LEFT";ok("nondefault paragraph direction held",v6WorkspacePlainDocPlan(rtl,bytes("abc\n"),bytes("axc\n"),"DOC_TEXT_V1").status==="HOLD");
 const rich=doc();rich.tabs[0].documentTab.body.content[0].paragraph.elements[0].textRun.textStyle.bold=true;
 ok("rich styles not flattened",v6WorkspacePlainDocPlan(rich,bytes("abc"),bytes("xyz"),"DOC_TEXT_V1").status==="HOLD");
 const multi=doc();multi.tabs.push(multi.tabs[0]);ok("multiple tabs held",v6WorkspacePlainDocPlan(multi,bytes("abc"),bytes("xyz"),"DOC_TEXT_V1").status==="HOLD");
 ok("mismatched export held",v6WorkspacePlainDocPlan(doc(),bytes("other"),bytes("xyz"),"DOC_TEXT_V1").status==="HOLD");
 ok("invalid UTF8 held",v6WorkspacePlainDocPlan(doc(),[255],bytes("xyz"),"DOC_TEXT_V1").status==="HOLD");
 const utf8=s=>Array.from(unescape(encodeURIComponent(s)),ch=>ch.charCodeAt(0)),multiDoc=doc();
 multiDoc.tabs[0].documentTab.body.content=["第二版\n","第一章：測試。\n"].reduce((rows,t)=>{const a=rows.length?rows[rows.length-1].endIndex:1;rows.push({startIndex:a,endIndex:a+t.length,paragraph:{paragraphStyle:{namedStyleType:"NORMAL_TEXT",direction:"LEFT_TO_RIGHT"},elements:[{startIndex:a,endIndex:a+t.length,textRun:{content:t,textStyle:{}}}]}});return rows;},[]);
 const remoteBefore="\uFEFF第二版\r\n第一章：測試。",remoteAfter="\uFEFF第二版\r\n第一章：同步成功 🐋。",remotePatch=v6WorkspacePlainDocPlan(multiDoc,utf8(remoteBefore),utf8(remoteAfter),"DOC_TEXT_V1");
 ok("real Google text export BOM CRLF maps to native LF without changing export bytes",remotePatch.status==="DOC_LITERAL_PATCH"&&remotePatch.targetText==="第二版\n第一章：同步成功 🐋。\n"&&remotePatch.body.requests[1].insertText.text==="同步成功 🐋"&&remotePatch.body.requests[0].deleteContentRange.range.startIndex===9);
 ok("changed BOM envelope held",v6WorkspacePlainDocPlan(multiDoc,utf8(remoteBefore),utf8(remoteAfter.slice(1)),"DOC_TEXT_V1").reason==="DOC_EXPORT_ENVELOPE_REVIEW");
 ok("changed line separator envelope held",v6WorkspacePlainDocPlan(multiDoc,utf8(remoteBefore),utf8(remoteAfter.replace(/\r\n/g,"\n")),"DOC_TEXT_V1").reason==="DOC_EXPORT_ENVELOPE_REVIEW");
 ok("mixed or lone CR held",v6WorkspacePlainDocPlan(multiDoc,utf8(remoteBefore),utf8(remoteAfter+"\r"),"DOC_TEXT_V1").reason==="DOC_EXPORT_ENVELOPE_REVIEW"&&v6WorkspacePlainDocPlan(multiDoc,utf8(remoteBefore),utf8(remoteAfter+"\nline"),"DOC_TEXT_V1").reason==="DOC_EXPORT_ENVELOPE_REVIEW");
 ok("BOM single line can add CRLF paragraph using observed Google envelope",v6WorkspacePlainDocPlan(doc(),utf8("\uFEFFabc"),utf8("\uFEFFabc\r\nxyz"),"DOC_TEXT_V1").status==="DOC_LITERAL_PATCH");
 ok("embedded BOM never accepted as literal control",v6WorkspacePlainDocPlan(doc(),utf8("\uFEFFabc"),utf8("\uFEFFa\uFEFFbc"),"DOC_TEXT_V1").status==="HOLD");

 const b={repository:"Secileya/Novel",mode:"ISOLATED_VALIDATION_ONLY",productionTarget:false,ref:"validation/novel-v6-workspace-test"},path="小說/測試/正文.txt",old="a".repeat(40),tree="b".repeat(40),blob="c".repeat(40),commit="d".repeat(40),newTree="e".repeat(40),payload=[1,2],key="f".repeat(64);
 const i={key,path,direction:"D2G",action:"D2G_CREATE_CANDIDATE",source:{path,state:"PRESENT",contentSha256:digest(payload)},destination:{path,state:"ABSENT",commit:old}};
 function fixture(){
  const f={head:old,writes:0,posts:[],allowed:true,race:false,extra:false};const nt="1".repeat(40),tt="2".repeat(40),other="3".repeat(40),trees={[tree]:[],[newTree]:[{path:"小說",mode:"040000",type:"tree",sha:nt}],[nt]:[{path:"測試",mode:"040000",type:"tree",sha:tt}],[tt]:[{path:"正文.txt",mode:"100644",type:"blob",sha:blob}]};const env={maxBytes:100,digestBytes:digest,base64:()=>"AQI=",checkIsolation:()=>f.allowed,git:{head:()=>f.head,locate:(c,p)=>c===commit?{blob,mode:"100644",bytes:2}:null,gitBlob:()=>blob},get:p=>{const k=p.split("/").pop();if(p.startsWith("/git/trees/"))return {sha:k,truncated:false,tree:[...trees[k],...(f.extra&&k===newTree?[{path:"unrelated.txt",mode:"100644",type:"blob",sha:other}]:[])]};return p.endsWith(old)?{sha:old,tree:{sha:tree}}:{sha:commit,tree:{sha:newTree},message:"V6 isolated exchange "+key,parents:[{sha:old}]};},post:(p,x)=>{f.posts.push({p,x});if(p.endsWith("blobs"))return {sha:blob};if(p.endsWith("trees"))return {sha:newTree};if(f.race)f.head="9".repeat(40);return {sha:commit,tree:{sha:newTree},parents:[{sha:old}]};},patch:(p,x)=>{if(p!=="/git/refs/heads/"+b.ref||x.force!==false)throw Error("ref");f.writes++;f.head=x.sha;return {ref:"refs/heads/"+b.ref,object:{sha:x.sha}};}};
  f.w=createV6WorkspaceGitWriter(env,b);f.env=env;return f;
 }
 let f=fixture();const send=f.w.prepareDispatch(i,payload);ok("Git object preflight does not move ref",f.writes===0&&f.posts.length===3);send();ok("Git prepared ref closure moves only exact ref",f.writes===1);
 f=fixture();ok("fixed parent tree and non-force isolated ref",f.w.dispatch(i,payload).commit===commit&&f.writes===1&&f.posts[1].x.base_tree===tree&&f.posts[2].x.parents[0]===old);
 ok("independent Git commit identity readback",f.w.verifyDispatch(i,{path,state:"PRESENT",commit,blob,contentSha256:digest(payload)})?.verified===true);
 f=fixture();f.race=true;ok("head race before ref write",fails(()=>f.w.dispatch(i,payload))&&f.writes===0);
 f=fixture();f.extra=true;ok("extra tree path cannot be published",fails(()=>f.w.dispatch(i,payload))&&f.writes===0);
 f=fixture();f.w.dispatch(i,payload);f.extra=true;ok("forged extra tree change cannot be recovered",f.w.verifyDispatch(i,{path,state:"PRESENT",commit,blob,contentSha256:digest(payload)})===null);
 f=fixture();ok("main blocked",fails(()=>createV6WorkspaceGitWriter(f.env,{...b,ref:"main"})));
 ok("nonfixture path blocked",fails(()=>f.w.dispatch({...i,path:"小說/正式/正文.txt"},payload))&&f.writes===0);
 const spec={path,profile:"DOC_TEXT_V1",mime:"text/plain"};
 function docsFixture(){
  const f={d:doc(),text:"abc\n",version:"1",writes:0,receipt:null,race:false};
  const read=()=>({state:"PRESENT",id:"doc",version:f.version,path,profile:spec.profile,contentSha256:digest(bytes(f.text)),bytes:bytes(f.text)});
  const io={checkIsolation:()=>true,readDrive:read,document:()=>f.d,digestBytes:digest,digestText:digest,nativePreservationWitness:(sp,o)=>({verified:true,sourceId:o.id,sourceVersion:o.version,profile:sp.profile,exportSha256:o.contentSha256,evidenceSha256:key,nativeOriginalVerified:true,structureVerified:true,attachmentsVerified:true,revisionCoverageDocumented:true}),currentDrive:o=>o.id==="doc"&&o.version===f.version&&o.contentSha256===read().contentSha256,batchUpdate:(id,p)=>{if(f.race||p.writeControl.requiredRevisionId!==f.d.revisionId)throw Error("stale revision");f.writes++;f.text="axc\n";f.version="2";f.d=doc(f.text,"r2");return {documentId:id,writeControl:{requiredRevisionId:"r2"}};},recordDispatch:r=>{f.receipt=r;},readDispatch:()=>f.receipt};
  const w=createV6WorkspaceDocsWriter(io,b),d=read();delete d.bytes;
  const intent={key,path,direction:"G2D",action:"G2D_UPDATE_CANDIDATE",destination:d,source:{contentSha256:digest(bytes("axc\n"))}};intent.nativePatch=w.prepare(intent,spec,bytes("axc\n"));
  return Object.assign(f,{w,io,intent,read});
 }
 let z=docsFixture();z.w.dispatch(z.intent,spec,bytes("axc\n"));ok("same document ID revision readback",z.writes===1&&z.w.verifyDispatch(z.intent,z.read())?.verified===true);
 z.receipt=null;ok("equal export without operation receipt not adopted",z.w.verifyDispatch(z.intent,z.read())===null);
 z=docsFixture();z.race=true;ok("server revision race no overwrite",fails(()=>z.w.dispatch(z.intent,spec,bytes("axc\n")))&&z.writes===0);
 z=docsFixture();z.io.nativePreservationWitness=()=>null;ok("native preservation required",fails(()=>z.w.dispatch(z.intent,spec,bytes("axc\n")))&&z.writes===0);
 z=docsFixture();let response=null;z.io.staged=true;z.io.recordResponse=r=>{response=r;};z.io.readResponse=()=>response;let w=createV6WorkspaceDocsWriter(z.io,b);
 w.dispatch(z.intent,spec,bytes("axc\n"));ok("server response persisted before readback",z.writes===1&&response?.revisionId==="r2"&&z.receipt===null);
 w=createV6WorkspaceDocsWriter(z.io,b);ok("restart independently verifies response and same ID",w.verifyDispatch(z.intent,z.read())?.verified===true&&z.receipt?.revisionId==="r2"&&z.writes===1);
 z.receipt=null;response=null;ok("missing response still held",w.verifyDispatch(z.intent,z.read())===null);
 z=docsFixture();response=null;z.io.staged=true;z.io.recordResponse=r=>{response=r;};z.io.readResponse=()=>response;w=createV6WorkspaceDocsWriter(z.io,b);w.dispatch(z.intent,spec,bytes("axc\n"));z.d=doc("axc\n","r3");ok("same bytes but changed revision cannot adopt",w.verifyDispatch(z.intent,z.read())===null);
 out.push(...testV6WorkspaceMainGitProvider({canonical:v6NativeCanonical}));
 out.push(...testV6WorkspaceAuthorProviders(NovelV5Store));
 out.push(...testV6WorkspaceAuthorTransport(NovelV5Store));
 out.push(...testV6WorkspaceAuthorBacking(NovelV5Store));
 out.push(...testV6WorkspaceAuthorNativeArchive(NovelV5Store));
 out.push(...testV6WorkspaceAuthorWorkStep(NovelV5Store));
 out.push(...testV6WorkspaceReleaseEvidenceReader(NovelV5Store));
 out.push(...testV6WorkspacePhaseAuthority(NovelV5Store));
 out.push(...testV6WorkspaceW5GitStep(NovelV5Store));
 out.push(...testV6WorkspaceW5GitProviderInspector(NovelV5Store));
 out.push(...testV6WorkspaceLiveReleaseVerifier(NovelV5Store));
 out.push(...testV6WorkspaceProjectObservation(NovelV5Store));
 out.push(...testV6WorkspaceOwnerObserver(NovelV5Store));
 out.push(...testV6WorkspaceRuntimeObserverTransport(NovelV5Store));
 out.push(...testV6WorkspaceLegacyStateCensus(NovelV5Store));
 out.push(...testV6WorkspaceLegacyStateAdapter(NovelV5Store));
 out.push(...testV6WorkspaceLegacyPreservationBatch(NovelV5Store));
 out.push(...testV6WorkspaceLegacyCaptureStep(NovelV5Store));
 out.push(...testV6WorkspaceLegacyNativeStep(NovelV5Store));
 out.push(...testV6WorkspaceLegacyNativeProvider(NovelV5Store));
 out.push(...testV6WorkspaceLegacyNativeIntegration(NovelV5Store));
 out.push(...testV6WorkspaceLegacyBatch(NovelV5Store));
 out.push(...testV6WorkspaceLegacyCoverage(NovelV5Store));
 out.push(...testV6WorkspaceNativeRelocation(NovelV5Store));
 out.push(...testV6WorkspaceNativeRelocationReader(NovelV5Store));
 out.push(...testV6WorkspaceRuntimeMetadataFence(NovelV5Store));
 out.push(...testV6WorkspaceGithubReadingGrant(NovelV5Store));
 out.push(...testV6WorkspaceReadingTreeBaseline(NovelV5Store));
 out.push(...testV6UnifiedWorkspaceWheel(NovelV5Store));
 out.push(...testV6WorkspaceAuthorFolderAdapter(NovelV5Store));
 return out;
}


/* Main-only candidate. Injected transport; deliberately no production GAS
 * entrypoint, token acquisition or automatic release grant. GraphQL performs
 * expectedHeadOid comparison and commit in one server operation. */
function createV6WorkspaceMainGitProvider(S,io){
 const repository="Secileya/Novel",ref="main",capability="GIT_EXPECTED_HEAD_CAS",C=S.canonical,H=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x),D=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
 const eq=(a,b)=>C(a)===C(b),clean=x=>{const {bytes,...o}=x;return o;},message=i=>"V6 author exchange "+i.key;
 const live=i=>i?.repository===repository&&i.ref===ref&&i.route==="MAIN_GIT_WRITE_CANDIDATE"&&D(i.key)&&typeof i.path==="string"&&i.path.startsWith("小說/")&&i.path.split("/").length>=3&&i.path.split("/").length<=8&&i.path.split("/").every(x=>x&&x!=="."&&x!==".."&&!/[\\\x00-\x1f\x7f]/.test(x))&&i.drive?.path===i.path&&i.git?.path===i.path&&i.drive.profile===i.profile&&i.git.profile===i.profile&&i.drive.state==="PRESENT"&&i.drive.verified===true&&i.git.verified===true&&D(i.drive.contentSha256)&&H(i.git.commit)&&((i.action==="D2G_CREATE_CANDIDATE"&&i.git.state==="ABSENT")||(i.action==="D2G_UPDATE_CANDIDATE"&&i.git.state==="PRESENT"&&i.git.mode==="100644"&&H(i.git.blob)))&&io.scopeCurrent(i)===true&&io.releaseCurrent(i)===true;
 function prepare(i){
  if(!live(i)||io.git.head()!==i.git.commit)return null;
  const d=io.readDrive(i),g=io.readGit(i);
  if(!d||!g||!eq(clean(d),i.drive)||!eq(clean(g),i.git)||!Array.isArray(d.bytes)||!d.bytes.every(x=>Number.isInteger(x)&&x>=-128&&x<=255)||d.bytes.length>io.maxBytes||io.hash(d.bytes)!==i.drive.contentSha256||!live(i)||io.git.head()!==i.git.commit)return null;
  const blob=io.git.gitBlob(d.bytes);
  if(!H(blob)||blob===i.git.blob)return null;
  const body={operationKey:i.key,capability,expectedDestination:i.git,expectedBlob:blob,byteLength:d.bytes.length,sourceSha256:i.drive.contentSha256};
  const sha256=io.digest(C(body));return D(sha256)?{plan:{...body,sha256},bytes:d.bytes}:null;
 }
 function preflight(i){return prepare(i)?.plan||null;}
 function dispatch(i,p){
  const x=prepare(i);if(!x||!eq(x.plan,p)||io.pendingCurrent(i,p)!==true)throw Error("WORKSPACE_MAIN_GIT_PENDING_OR_PRECONDITION");
  const contents=io.base64(x.bytes);
  if(typeof contents!=="string"||!eq(io.decodeBase64(contents).map(v=>v&255),x.bytes.map(v=>v&255))||!live(i)||io.pendingCurrent(i,p)!==true||io.git.head()!==i.git.commit)throw Error("WORKSPACE_MAIN_GIT_DISPATCH_PIN");
  const query="mutation V6MainAuthorCommit($input:CreateCommitOnBranchInput!){createCommitOnBranch(input:$input){clientMutationId commit{oid}}}";
  const variables={input:{branch:{repositoryNameWithOwner:repository,branchName:ref},expectedHeadOid:i.git.commit,clientMutationId:i.key,message:{headline:message(i)},fileChanges:{additions:[{path:i.path,contents}]}}};
  const r=io.mutate(query,variables),v=r?.data?.createCommitOnBranch;
  if(r?.errors?.length||v?.clientMutationId!==i.key||!H(v?.commit?.oid))throw Error("WORKSPACE_MAIN_GIT_RESPONSE_UNCERTAIN");
  return {operationKey:i.key,commit:v.commit.oid};
 }
 function verify(i,p){
  if(!live(i)||!p||p.operationKey!==i.key||p.capability!==capability||!H(p.expectedBlob)||!eq(p.expectedDestination,i.git))return null;
  const {sha256,...body}=p;if(!D(sha256)||io.digest(C(body))!==sha256)return null;
  const g=io.readGit(i);if(!g||g.state!=="PRESENT"||g.verified!==true||g.path!==i.path||g.profile!==i.profile||g.mode!=="100644"||!H(g.blob)||!D(g.contentSha256)||!Array.isArray(g.bytes)||io.hash(g.bytes)!==g.contentSha256||io.git.gitBlob(g.bytes)!==g.blob||!H(g.commit)||io.git.head()!==g.commit)return null;
  const exactBytes=x=>x.blob===p.expectedBlob&&x.contentSha256===i.drive.contentSha256&&x.bytes.length===p.byteLength&&io.hash(x.bytes)===p.sourceSha256&&io.git.gitBlob(x.bytes)===p.expectedBlob;
  const old=io.get("/git/commits/"+i.git.commit);
  if(old?.sha!==i.git.commit)return null;
  const exactCommit=c=>c&&H(c.sha)&&typeof c.message==="string"&&c.message.trim()===message(i)&&c.parents?.length===1&&c.parents[0]?.sha===i.git.commit&&v6WorkspaceExactTreeDelta(io.get,old.tree?.sha,c.tree?.sha,i.path,p.expectedBlob,"100644");
  const current=io.get("/git/commits/"+g.commit);
  if(current?.sha!==g.commit)return null;
  let destination,history=null;
  if(exactBytes(g)&&exactCommit(current)){destination=clean(g);}
  else{
   // Bounded first-parent history only. Merge or rewritten history holds.
   // Verify the immutable operation commit's exact parent, tree delta and bytes.
   if(typeof io.git.capturePinnedSource!=="function"||typeof io.git.readPinnedGit!=="function")return null;
   let c=current,found=null;
   for(let n=0;n<32;n++){
    if(!c||!H(c.sha)||!Array.isArray(c.parents)||c.parents.length!==1||!H(c.parents[0]?.sha))break;
    if(exactCommit(c)){found=c;break;}
    if(c.parents[0].sha===i.git.commit||c.parents[0].sha===c.sha)break;
    const next=c.parents[0].sha;c=io.get("/git/commits/"+next);if(c?.sha!==next)return null;
   }
   if(!found||found.sha===g.commit)return null;
   const pin=io.git.capturePinnedSource(found.sha,i.path,i.mime);
   if(!pin||pin.commit!==found.sha||pin.path!==i.path||pin.blob!==p.expectedBlob||pin.mode!=="100644"||pin.bytes!==p.byteLength||pin.sha256!==p.sourceSha256)return null;
   const r=io.git.readPinnedGit(pin),bits=r?.bytes;
   if(!Array.isArray(bits)||r.entry?.commit!==found.sha||r.entry.path!==i.path||r.entry.blob!==p.expectedBlob||r.entry.mode!=="100644"||!exactBytes({blob:pin.blob,contentSha256:pin.sha256,bytes:bits}))return null;
   destination={...clean(g),commit:found.sha,blob:pin.blob,contentSha256:pin.sha256};history={kind:"EXACT_FIRST_PARENT_OPERATION",observedGit:clean(g)};
  }
  if(!live(i)||io.git.head()!==g.commit)return null;
  const proof={verified:true,operationKey:i.key,capability,destination,...(history?{history}:{})};
  return {...proof,receiptSha256:io.digest(C(proof))};
 }
 return {repository,ref,capability,preflight,dispatch,verify};
}
function testV6WorkspaceMainGitProvider(S){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},fails=f=>{try{f();return false;}catch(_){return true;}},C=S.canonical;
 const digest=s=>{let h=2166136261;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8)},hash=b=>digest(C(b)),sha=x=>x.repeat(40),key=digest("operation"),path="小說/測試/a.txt",bytes=[0,255,10],oldBytes=[1],head0=sha("1"),head1=sha("2"),blob0=sha("3"),blob1=sha("4");
 const drive={path,profile:"RAW_BYTES",state:"PRESENT",verified:true,id:"private",version:"1",contentSha256:hash(bytes)},git={path,profile:"RAW_BYTES",state:"PRESENT",verified:true,commit:head0,blob:blob0,mode:"100644",contentSha256:hash(oldBytes)};
 const i={repository:"Secileya/Novel",ref:"main",route:"MAIN_GIT_WRITE_CANDIDATE",action:"D2G_UPDATE_CANDIDATE",key,path,profile:"RAW_BYTES",drive,git};
 let head=head0,scope=true,release=true,pending=false,calls=0,race=false,lost=false,wrongTree=false,wrongMessage=false;
 const tree=(id,rows)=>({sha:sha(id),truncated:false,tree:rows}),entry=(path,sha_,type="tree",mode="040000")=>({path,sha:sha(sha_),type,mode});
 const io={scopeCurrent:()=>scope,releaseCurrent:()=>release,pendingCurrent:()=>pending,maxBytes:100,hash,digest,base64:b=>C(b),decodeBase64:s=>JSON.parse(s),readDrive:()=>({...drive,bytes}),readGit:()=>head===head0?{...git,bytes:oldBytes}:{...git,commit:head1,blob:blob1,contentSha256:hash(bytes),bytes},git:{head:()=>head,gitBlob:b=>eq(b,bytes)?blob1:blob0},get:p=>{
 const id=p.slice(-1);if(p.includes("/commits/"))return id==="1"?{sha:head0,tree:{sha:sha("5")}}:{sha:head1,message:wrongMessage?"other":"V6 author exchange "+key,parents:[{sha:head0}],tree:{sha:sha("6")}};
 return ({5:tree("5",[entry("小說","7")]),6:tree("6",[entry("小說","8"),...(wrongTree?[entry("extra","3","blob","100644")]:[])]),7:tree("7",[entry("測試","9")]),8:tree("8",[entry("測試","a")]),9:tree("9",[entry("a.txt","3","blob","100644")]),a:tree("a",[entry("a.txt","4","blob","100644")])})[id];
 },mutate:(q,v)=>{calls++;const a=v.input;ok("main exact CAS payload",q.includes("createCommitOnBranch")&&a.branch.repositoryNameWithOwner==="Secileya/Novel"&&a.branch.branchName==="main"&&a.expectedHeadOid===head0&&a.fileChanges.additions.length===1&&a.fileChanges.additions[0].path===path&&eq(JSON.parse(a.fileChanges.additions[0].contents),bytes));if(race)return {errors:[{message:"head changed"}]};head=head1;if(lost)throw Error("lost");return {data:{createCommitOnBranch:{clientMutationId:key,commit:{oid:head1}}}};}};
 function eq(a,b){return C(a)===C(b);}
 const p=createV6WorkspaceMainGitProvider(S,io),plan=p.preflight(i);
 ok("metadata-only preflight",plan?.expectedBlob===blob1&&!C(plan).includes('"bytes"')&&calls===0);
 ok("reject validation ref",p.preflight({...i,ref:"validation/x"})===null);
 ok("reject executable replacement",p.preflight({...i,git:{...git,mode:"100755"}})===null);
 release=false;ok("independent release required",p.preflight(i)===null);release=true;
 ok("pending required before public call",fails(()=>p.dispatch(i,plan))&&calls===0);pending=true;
 scope=false;ok("revoked scope prevents call",fails(()=>p.dispatch(i,plan))&&calls===0);scope=true;
 head=head1;ok("stale head prevents call",fails(()=>p.dispatch(i,plan))&&calls===0);head=head0;
 race=true;ok("server race held",fails(()=>p.dispatch(i,plan))&&head===head0&&calls===1);race=false;
 lost=true;ok("lost response does not imply no write",fails(()=>p.dispatch(i,plan))&&head===head1&&calls===2);
 ok("exact readback recovers operation",p.verify(i,plan)?.verified===true&&calls===2);
 wrongMessage=true;ok("matching bytes alone not proof",p.verify(i,plan)===null);wrongMessage=false;
 wrongTree=true;ok("unrelated delta rejected",p.verify(i,plan)===null);wrongTree=false;
 ok("readback does not resend",p.verify(i,plan)?.destination.blob===blob1&&calls===2);
 const head2=sha("b"),head3=sha("c"),blob2=sha("d"),newBytes=[7,8],read=io.readGit,get=io.get;
 let merge=false,rewritten=false,badPin=false,badBytes=false,raced=false;
 io.get=k=>k.endsWith(head2)?{sha:head2,message:"unrelated",parents:merge?[{sha:head1},{sha:head0}]:[{sha:rewritten?head0:head1}],tree:{sha:sha("6")}}:get(k);
 io.readGit=()=>head===head2?{...git,commit:head2,blob:blob2,contentSha256:hash(newBytes),bytes:newBytes}:read();
 io.git.gitBlob=b=>eq(b,bytes)?blob1:eq(b,newBytes)?blob2:blob0;
 io.git.capturePinnedSource=(commit,path,mime)=>({commit,path,blob:badPin?blob0:blob1,mode:"100644",bytes:bytes.length,sha256:hash(bytes)});
 io.git.readPinnedGit=pin=>{if(raced)head=head3;return {entry:{commit:pin.commit,path,blob:pin.blob,mode:pin.mode},bytes:badBytes?oldBytes:bytes};};
 head=head2;i.mime="text/plain";
 let h=p.verify(i,plan);ok("historical operation recovers after later main edit",h?.destination.commit===head1&&h.history?.observedGit.commit===head2&&h.history.observedGit.blob===blob2&&calls===2);
 merge=true;ok("merge history held rather than guessing ancestry",p.verify(i,plan)===null);merge=false;
 rewritten=true;ok("rewritten history cannot adopt unreachable operation",p.verify(i,plan)===null);rewritten=false;
 badPin=true;ok("historical source pin mismatch held",p.verify(i,plan)===null);badPin=false;
 badBytes=true;ok("historical exact bytes required",p.verify(i,plan)===null);badBytes=false;
 raced=true;ok("head race during historical proof rejected",p.verify(i,plan)===null&&calls===2);
 return out;
}

function testV6WorkspaceNativeWitness(S){
 function scenario(literal=false){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},clone=x=>JSON.parse(JSON.stringify(x)),digest=s=>{let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8)},hash=b=>digest(JSON.stringify(Array.from(b))),encode=s=>Array.from(s).map(x=>x.charCodeAt(0));
 const binding=k=>({writerId:"writer",rootId:"root",folderId:k,journalFolderId:k+"Journal",scope:"PRIVATE_ISOLATED",approved:true,maxBytes:1000000,allowInitialize:true}),b={native:binding("native"),evidence:binding("evidence"),transfer:binding("transfer")},DOC="application/vnd.google-apps.document",DOCX="application/vnd.openxmlformats-officedocument.wordprocessingml.document";
 const spec=literal?{path:"小說/測試/正文.txt",profile:"DOC_TEXT_V1",mime:"text/plain"}:{path:"小說/測試/正文.md",profile:"DOC_MARKDOWN_V1",mime:"text/markdown"},raw=encode("original\n"),source={id:"source",version:"7",state:"PRESENT",parentId:"sourceParent",path:spec.path,profile:spec.profile,contentSha256:hash(raw)};
 const f={held:true,allowed:true,seq:0,meta:new Map(),docs:new Map(),objects:new Map()};
 const storage=()=>{const heads=new Map(),objects=new Map();return {digest,lock:fn=>fn(),head:k=>heads.has(k)?clone(heads.get(k)):null,setHead:(k,v)=>heads.set(k,clone(v)),put:(scope,v)=>{const k="j"+(++f.seq);objects.set(k,v);return k;},get:k=>objects.get(k)};};
 const ns=storage(),es=storage(),ts=storage(),nj=buildV6NativeJournal(S,ns,b.native),ej=buildV6NativeEvidenceJournal(S,es,b.evidence),tj=buildV6TransferJournal(S,ts,b.transfer);
 const meta=(k,name,mime,version,parent,appProperties={})=>({id:k,name,mime,version,parents:[parent],ownedByMe:true,shared:false,trashed:false,canCopy:true,canDownload:true,appProperties});
 const doc=literal?{documentId:"source",revisionId:"r1",title:"original",tabs:[{tabProperties:{tabId:"t.0"},documentTab:{body:{content:[{startIndex:1,endIndex:10,paragraph:{elements:[{startIndex:1,endIndex:10,textRun:{content:"original\n",textStyle:{}}}],paragraphStyle:{namedStyleType:"NORMAL_TEXT"}}}]}}}]}:{documentId:"source",revisionId:"r1",title:"original",tabs:[{tabProperties:{tabId:"t.0"},documentTab:{body:{content:[{paragraph:{elements:[{textRun:{content:"original",textStyle:{link:{url:"https://example.invalid/chapter"}}}},{inlineObjectElement:{inlineObjectId:"i"}},{textRun:{content:"\n"}}]}}]},inlineObjects:{i:{inlineObjectProperties:{embeddedObject:{imageProperties:{contentUri:"https://lh3.googleusercontent.com/synthetic"}}}}}}}]};
 f.meta.set("source",meta("source","original",DOC,"7","sourceParent"));f.docs.set("source",doc);
 const io={held:()=>f.held,current:()=>f.allowed,archiveCurrent:()=>f.allowed,checkBinding:()=>f.allowed,meta:k=>f.meta.has(k)?clone(f.meta.get(k)):null,document:k=>clone(f.docs.get(k)),ownerOnly:()=>true,digestText:digest,digestBytes:hash,readDrive:()=>({...source,version:f.meta.get("source").version,bytes:raw}),nativeStorage:ns,evidenceStorage:es,transferStorage:ts,readPrivate:k=>f.objects.has(k)?clone(f.objects.get(k)):null};
 const common={...io,control:()=>({privateApproved:true,unclassifiedPrivateApproved:true,sourceParentId:"sourceParent",revision:1}),reserve:()=>{},allocateId:()=>"obj"+(++f.seq),createPrivate:(j,bytes,target)=>{const m=meta(j.objectId,j.name,j.mime,"1",target.folderId,{novelV6Writer:"writer",novelV6Intent:j.key});f.meta.set(j.objectId,m);f.objects.set(j.objectId,{meta:m,bytes:bytes.slice()});}};
 const nIO={...common,lock:nj.lock,get:nj.get,put:nj.put,canCopy:()=>true,find:()=>({complete:true,items:f.meta.has("copy")?[{id:"copy"}]:[]}),copy:(id,m)=>{f.meta.set("copy",meta("copy",m.name,DOC,"1",b.native.folderId,m.appProperties));f.docs.set("copy",{...clone(doc),documentId:"copy",revisionId:"copyRev"});}};
 let imageReads=0;const imageBytes=[137,80,78,71,13,10,26,10,0,0,0,0];
 const eIO={...common,lock:ej.lock,get:ej.get,put:ej.put,encode,image:uri=>{if(uri!=="https://lh3.googleusercontent.com/synthetic")throw Error("unexpected URI");imageReads++;return {mime:"image/png",bytes:imageBytes.slice()};},revisions:()=>({revisions:[{id:"rev1"}]}),revision:()=>({id:"rev1",exportLinks:{[DOCX]:"https://docs.google.com/document/d/source/export?format=docx&revision=rev1"}}),revisionBytes:()=>[80,75,3,4,1,2],auditBinary:(bytes,mime)=>({authority:"PRIVATE_DIAGNOSTIC_ONLY",complete:false,status:"DIAGNOSTIC",sha256:hash(bytes),bytes:bytes.length,mime,crcVerified:true})};
 const ev=(kind,more={})=>createV6NativeEvidence(inspectV6NativeDocument,v6NativeEvidencePlan).step(eIO,b.evidence,{sourceId:"source",sourceVersion:"7",kind,...more});
 const verify=()=>createV6WorkspaceNativeWitness(S,io,b).verify(spec,source);
 if(literal){
  ok("literal archive begins with genuine private native copy receipt",createV6NativePreservation(inspectV6NativeDocument).step(nIO,b.native,{sourceId:"source",sourceVersion:"7"}).status==="NATIVE_COPY_STRUCTURE_VERIFIED");
  ev("STRUCTURE");ev("REVISION_INDEX");ev("REVISION_DOCX",{revisionId:"rev1"});
  const tr=createV6PrivateTransfer().step(createV6FormatPolicy(),{...common,lock:tj.lock,getJournal:tj.get,putJournal:tj.put,readSource:()=>[80,75,3,4,3,4]},b.transfer,{sourceId:"source",sourceVersion:"7",privateOnly:true,representation:"NATIVE_DOCX"});
  const witness=verify();ok("literal prewrite archive witness includes listed history and export",tr.status==="PRIVATE_VERIFIED"&&witness.verified&&witness.coverage.renderedImages===0);
  f.meta.get("source").version="8";
  const historical=createV6WorkspaceNativeWitness(S,{...io,document:k=>{if(k==="source")throw Error("no live document");return io.document(k);},readDrive:()=>{throw Error("no live export");},meta:k=>{if(k==="source")throw Error("no live metadata");return io.meta(k);}},b),target=encode("changed\n"),patch=v6WorkspacePlainDocPlan(doc,raw,target,spec.profile);
  const result=historical.verifyArchivedLiteral(spec,source,witness.evidenceSha256,raw,target);
  ok("literal historical structure is independently projected and exact revision/patch commitment preserved",result.verified&&result.literalProjectionVerified&&result.sourceRevisionId==="r1"&&result.literalPatchSha256===digest(S.canonical(patch.body))&&result.evidenceSha256===witness.evidenceSha256&&result.fullProviderHistoryVerified===false&&result.fresh());
  ok("same archive cannot authenticate another export or a non-edit",!historical.verifyArchivedLiteral(spec,source,witness.evidenceSha256,encode("foreign\n"),target).verified&&!historical.verifyArchivedLiteral(spec,source,witness.evidenceSha256,raw,raw).verified);
  f.meta.get("copy").version="2";ok("literal archive drift blocks historical projection witness",!historical.verifyArchivedLiteral(spec,source,witness.evidenceSha256,raw,target).verified);
  return out;
 }

 ok("no witness without original journal",!verify().verified);
 ok("existing native copy engine produces receipt",createV6NativePreservation(inspectV6NativeDocument).step(nIO,b.native,{sourceId:"source",sourceVersion:"7"}).status==="NATIVE_COPY_STRUCTURE_VERIFIED");
 ok("copy alone insufficient",!verify().verified);
 ev("STRUCTURE");ev("REVISION_INDEX");ok("missing rendered image evidence held",verify().reason==="NATIVE_STRUCTURE_OR_ATTACHMENT_REVIEW");
 const locator=v6NativeEvidencePlan(doc).images[0].locator;ev("IMAGE",{locator});ok("only provider image URI fetched, never user link",imageReads===1);ok("missing listed revision held",verify().reason==="NATIVE_REVISION_EXPORT_REQUIRED");
 ev("REVISION_DOCX",{revisionId:"rev1"});ok("current DOCX transfer required",!verify().verified);
 const tr=createV6PrivateTransfer().step(createV6FormatPolicy(),{...common,lock:tj.lock,getJournal:tj.get,putJournal:tj.put,readSource:()=>[80,75,3,4,3,4]},b.transfer,{sourceId:"source",sourceVersion:"7",privateOnly:true,representation:"NATIVE_DOCX"});
 ok("existing copy evidence and transfer engines compose into witness",tr.status==="PRIVATE_VERIFIED"&&verify().verified===true);
 const witness=verify();ok("witness exact version and export digest, provider limit declared",witness.sourceVersion==="7"&&witness.exportSha256===hash(raw)&&witness.providerHistoryMayBeIncomplete===true);
 ok("native copy plus image bytes verified without claiming original upload bytes",witness.attachmentEvidence==="NATIVE_COPY_PLUS_RENDERED_IMAGE_BYTES_NOT_ORIGINAL_UPLOAD");
 ok("attachment and revision coverage kept distinct from original upload and full history",witness.coverage.renderedImages===1&&witness.coverage.listedRevisionExports===1&&witness.coverage.revisionIndexApiPagesComplete===true&&!witness.originalUploadBytesVerified&&!witness.fullProviderHistoryVerified&&witness.coverage.originalUploadDisposition==="UNAVAILABLE_FROM_RENDERED_IMAGE_RECEIPTS_KEEP_ORIGINAL_REVIEW");
 const image=[...f.objects.values()].find(x=>x.meta.mime==="image/png");image.bytes[0]=0;ok("tampered image evidence blocks witness",!verify().verified);image.bytes[0]=137;
 f.objects.get(tr.objectId).bytes.push(0);ok("changed staged bytes rejected",!verify().verified);f.objects.get(tr.objectId).bytes.pop();
 f.meta.get("copy").version="2";ok("changed original copy rejected",!verify().verified);f.meta.get("copy").version="1";
 f.meta.get("source").version="8";ok("stale source rejected",!verify().verified);
 const archive=()=>createV6WorkspaceNativeWitness(S,{...io,document:k=>{if(k==="source")throw Error("live document forbidden");return io.document(k);},readDrive:()=>{throw Error("live export forbidden");},meta:k=>{if(k==="source")throw Error("live metadata forbidden");return io.meta(k);}},b).verifyArchived(spec,source,witness.evidenceSha256);
 const archived=archive();ok("archive uses exact old sealed copy and evidence without touching newer live source",archived.verified&&archived.archived&&!archived.liveSourceVerified&&archived.evidenceSha256===witness.evidenceSha256);
 image.bytes[0]=0;ok("archived image bytes still verified after source change",!archive().verified);image.bytes[0]=137;
 f.meta.get("copy").version="2";ok("archived native copy modification held",!archive().verified);f.meta.get("copy").version="1";
 ok("archive requires actual previous evidence digest",!createV6WorkspaceNativeWitness(S,io,b).verifyArchived(spec,source,digest("unrelated")).verified);
 f.allowed=false;ok("archive scope revocation stops readback",!archive().verified);f.allowed=true;
 f.meta.get("source").version="7";
 f.allowed=false;ok("scope revoked",!verify().verified);
 return out;
 }
 return scenario().concat(scenario(true));
}


// Exact pre-write byte snapshots in an existing sealed private transfer folder.
// One journal intent and preallocated Drive ID per operation/side. A missing
// response never allocates a new ID; an already verified object is immutable.
// These snapshots are projections/raw bytes, not the native original copy.
function createV6WorkspacePrivateVersions(S,io,b,journal){
 const C=S.canonical,H=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),ver=x=>typeof x==="string"&&/^[0-9]{1,40}$/.test(x);
 if(!b||b.scope!=="PRIVATE_ISOLATED"||b.approved!==true||!id(b.writerId)||!id(b.folderId)||!id(b.rootId)||b.folderId===b.rootId||!Number.isSafeInteger(b.maxBytes)||b.maxBytes<1)throw Error("WORKSPACE_VERSION_BINDING");
 function preserve(key,d,g,verifyOnly=false){
  if(!H(key)||!io.held()||!io.checkBinding(b))throw Error("WORKSPACE_VERSION_SCOPE");
  const refs=[];
  for(const [side,o] of [["DRIVE",d],["GIT",g]]){
   if(!o||o.verified!==true||!["PRESENT","ABSENT"].includes(o.state))throw Error("WORKSPACE_VERSION_OBSERVATION");
   if(o.state==="ABSENT")continue;
   if(!H(o.contentSha256)||(!verifyOnly||o.bytes!==undefined)&&(!o.bytes||o.bytes.length>b.maxBytes||io.digestBytes(o.bytes)!==o.contentSha256))throw Error("WORKSPACE_VERSION_BYTES");
   const k=io.digestText(C(["WORKSPACE_PREWRITE_VERSION",key,side,o.path,o.profile,o.contentSha256])),name="V6_WORKSPACE_VERSION_"+k;
   if(!H(k))throw Error("WORKSPACE_VERSION_KEY");
   let row=journal.get(k);
   const count=o.bytes?.length??row?.bytes;
   if(!Number.isSafeInteger(count)||count<0||count>b.maxBytes)return {verified:false,reason:"WORKSPACE_VERSION_RECEIPT_MISSING"};
   const base={key:k,operationKey:key,side,path:o.path,profile:o.profile,name,mime:"application/octet-stream",sha256:o.contentSha256,bytes:count};
   if(!row&&verifyOnly)return {verified:false,reason:"WORKSPACE_VERSION_RECEIPT_MISSING"};
   if(!row){const objectId=io.allocateId(b);if(!id(objectId))throw Error("WORKSPACE_VERSION_ID");row={...base,objectId,status:"WRITE_INTENT"};journal.put(k,null,row);}
   if(!id(row.objectId)||C({...base,objectId:row.objectId,status:row.status,...(row.status==="PRIVATE_VERIFIED"?{version:row.version}:{})})!==C(row)||!["WRITE_INTENT","PRIVATE_VERIFIED"].includes(row.status))throw Error("WORKSPACE_VERSION_INTENT");
   function read(){
    const r=io.readPrivate(row.objectId,b);if(!r)return null;
    const m=r.meta;
    if(m?.id!==row.objectId||m.name!==name||m.mime!==row.mime||!ver(m.version)||m.ownedByMe!==true||m.shared!==false||m.trashed!==false||m.driveId||C(m.parents)!==C([b.folderId])||m.appProperties?.novelV6Writer!==b.writerId||m.appProperties?.novelV6Intent!==k||!io.privateOwnerOnly(row.objectId)||r.bytes.length!==row.bytes||io.digestBytes(r.bytes)!==row.sha256||row.status==="PRIVATE_VERIFIED"&&row.version!==m.version)throw Error("WORKSPACE_VERSION_READBACK");
    return m.version;
   }
   if(verifyOnly&&row.status!=="PRIVATE_VERIFIED")return {verified:false,reason:"WORKSPACE_VERSION_NOT_VERIFIED"};
   let version=read();
   if(verifyOnly&&!version)return {verified:false,reason:"WORKSPACE_VERSION_MISSING"};
   if(!version){if(row.status==="PRIVATE_VERIFIED")throw Error("WORKSPACE_VERSION_MISSING");if(!io.held()||!io.checkBinding(b))throw Error("WORKSPACE_VERSION_SCOPE");io.createPrivate(row,o.bytes,b);version=read();}
   if(!version)throw Error("WORKSPACE_VERSION_UNCERTAIN");
   if(row.status!=="PRIVATE_VERIFIED"){const next={...row,status:"PRIVATE_VERIFIED",version};journal.put(k,row,next);row=next;}
   refs.push({side,key:k,sha256:row.sha256,version:row.version});
  }
  if(!io.held()||!io.checkBinding(b))throw Error("WORKSPACE_VERSION_SCOPE");
  return {verified:true,key,driveSha256:d.contentSha256||null,gitSha256:g.contentSha256||null,refs};
 }
 return {preserve,verify:(key,d,g)=>preserve(key,d,g,true)};
}

function testV6WorkspaceProviderComposition(S){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},C=S.canonical,clone=x=>JSON.parse(JSON.stringify(x)),digest=s=>{let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8)},hash=b=>digest(JSON.stringify(Array.from(b))),bytes=s=>Array.from(s).map(x=>x.charCodeAt(0));
 const b={mode:"ISOLATED_VALIDATION_ONLY",productionTarget:false,repository:"Secileya/Novel",writerId:"writer",rootId:"testRoot",ref:"validation/novel-v6-workspace-test"},privateB={scope:"PRIVATE_ISOLATED",approved:true,writerId:"writer",folderId:"private",rootId:"root",maxBytes:10000},spec={path:"小說/測試/正文.txt",profile:"DOC_TEXT_V1",mime:"text/plain"},key="f".repeat(64);
 const f={text:"abc\n",revision:"r1",version:"1",gitText:"abc\n",gitCommit:"a".repeat(40),writes:0,held:false,seq:0,objects:new Map,heads:new Map,raw:new Map};
 const storage={digest,lock:fn=>{if(f.held)throw Error("nested");f.held=true;try{return fn();}finally{f.held=false;}},head:k=>f.heads.get(k)||null,setHead:(k,v)=>f.heads.set(k,v),put:(scope,v)=>{const id="j"+(++f.seq);f.objects.set(id,v);return id;},get:k=>f.objects.get(k)};
 let journal=buildV6WorkspaceExchangeJournal(S,storage,b);
 const doc=()=>({documentId:"doc",revisionId:f.revision,tabs:[{tabProperties:{tabId:"t.0"},documentTab:{body:{content:[{startIndex:1,endIndex:1+f.text.length,paragraph:{paragraphStyle:{namedStyleType:"NORMAL_TEXT"},elements:[{startIndex:1,endIndex:1+f.text.length,textRun:{content:f.text,textStyle:{}}}]}}]}}}]});
 const readDrive=()=>({state:"PRESENT",verified:true,path:spec.path,profile:spec.profile,id:"doc",parentId:"p",version:f.version,contentSha256:hash(bytes(f.text)),bytes:bytes(f.text)});
 const readGit=()=>({state:"PRESENT",verified:true,path:spec.path,profile:spec.profile,commit:f.gitCommit,blob:hash(bytes(f.gitText)).slice(0,40),mode:"100644",contentSha256:hash(bytes(f.gitText)),bytes:bytes(f.gitText)});
 const priv={held:()=>f.held,checkBinding:()=>true,digestText:digest,digestBytes:hash,allocateId:()=>"raw"+(++f.seq),privateOwnerOnly:()=>true,readPrivate:k=>f.raw.get(k)||null,createPrivate:(j,bits,b)=>{if(f.raw.has(j.objectId))throw Error("duplicate");f.raw.set(j.objectId,{meta:{id:j.objectId,name:j.name,mime:j.mime,version:"1",ownedByMe:true,shared:false,trashed:false,parents:[b.folderId],appProperties:{novelV6Writer:b.writerId,novelV6Intent:j.key}},bytes:bits.slice()});}};
 const io={checkIsolation:()=>true,readDrive,readGit,digestText:digest,digestBytes:hash,nativePreservationWitness:(sp,o)=>({verified:true,sourceId:o.id,sourceVersion:o.version,profile:sp.profile,exportSha256:o.contentSha256,evidenceSha256:key,nativeOriginalVerified:true,structureVerified:true,attachmentsVerified:true,revisionCoverageDocumented:true}),
  gitWriter:{git:{head:()=>f.gitCommit},checkIsolation:()=>true},docsWriter:{document:doc,digestBytes:hash,digestText:digest,currentDrive:o=>o.id==="doc"&&o.version===f.version&&o.contentSha256===readDrive().contentSha256,checkIsolation:()=>true,batchUpdate:(id,p)=>{if(p.writeControl.requiredRevisionId!==f.revision||id!=="doc")throw Error("stale");f.writes++;f.text=f.gitText;f.version=String(Number(f.version)+1);f.revision="r"+f.version;return {documentId:id,writeControl:{requiredRevisionId:f.revision}};}}};
 function run(){const versions=createV6WorkspacePrivateVersions(S,priv,privateB,journal);return createV6WorkspaceProviderExchange(S,{...io,journal,preserveBoth:versions.preserve},b).run(spec,b);}
 ok("native composition baseline",run().status==="ESTABLISH_BASELINE");
 f.gitText="axc\n";f.gitCommit="b".repeat(40);
 ok("revision patch and durable receipt through actual exchange",run().status==="ISOLATED_EXCHANGE_VERIFIED"&&f.text===f.gitText&&f.writes===1&&f.raw.size===2);
 journal=buildV6WorkspaceExchangeJournal(S,storage,b);ok("restart no echo after native update",run().status==="NOOP"&&f.writes===1&&f.raw.size===2);
 f.gitText="ayc\n";f.gitCommit="c".repeat(40);f.text="azc\n";f.revision="r3";f.version="3";
 ok("native concurrent conflict preserves both projections",run().status==="CONFLICT_PRESERVED"&&f.writes===1&&f.raw.size===4);
 ok("conflict no duplicate snapshots",run().status==="CONFLICT_ALREADY_PRESERVED"&&f.raw.size===4);
 const versions=createV6WorkspacePrivateVersions(S,priv,privateB,journal);
 journal.lock(()=>{const d=readDrive(),g=readGit(),r=versions.preserve(key,d,g);ok("prewrite version stable across replay",r.verified&&versions.preserve(key,d,g).verified&&f.raw.size===6);const obj=Array.from(f.raw.values()).at(-1);obj.bytes.push(0);let rejected=false;try{versions.preserve(key,d,g)}catch(_){rejected=true;}ok("modified private snapshot cannot be adopted",rejected);});
 return out;
}

if(typeof module!=="undefined"&&module.exports)module.exports={createV6WorkspaceProviderExchange,createV6WorkspaceGitWriter,createV6WorkspaceNativeWitness,v6WorkspacePlainDocPlan,createV6WorkspaceDocsWriter,testV6WorkspaceProvider};


// Invocation-local proof reuse only. Every reuse must recheck current source,
// private object versions, ACLs and journal pointers. Never serialized.
function v6WorkspaceInvocationWitness(verify){
 let cached=null;
 return (sp,source)=>{
  const k=v6NativeCanonical([sp,source.id,source.version,source.contentSha256]);
  if(cached?.key===k&&typeof cached.proof.fresh==="function"&&cached.proof.fresh()===true)return cached.proof;
  const p=verify(sp,source);cached=p?.verified===true&&typeof p.fresh==="function"?{key:k,proof:p}:null;return p;
 };
}
function testV6WorkspaceInvocationWitness(){
 const a=[],ok=(n,v)=>{if(!v)throw Error(n);a.push(n)},sp={path:"小說/測試/a.txt"},source={id:"doc",version:"1",contentSha256:"a".repeat(64)};let reads=0,fresh=true,checks=0;
 const w=v6WorkspaceInvocationWitness(()=>({verified:true,seq:++reads,fresh:()=>{checks++;return fresh;}}));
 ok("first full witness",w(sp,source).seq===1);
 ok("reuse requires live fresh guard",w(sp,source).seq===1&&reads===1&&checks===1);
 fresh=false;ok("stale evidence triggers full recheck",w(sp,source).seq===2);
 fresh=true;ok("new version never uses prior witness",w(sp,{...source,version:"2"}).seq===3);
 return a;
}

/* Main-bound Drive candidate, reusing the audited native revision and create
 * protocols. No GAS mutation transport is supplied by the workspace runtime.
 * The caller must supply independently checked author scope, release, pending
 * identity, live readbacks and immutable provider response journal.
 */
function createV6WorkspaceAuthorDriveProvider(S,io,i,b){
 const C=S.canonical,H=x=>/^[a-f0-9]{64}$/.test(x||""),eq=(a,z)=>C(a)===C(z),clean=v6WorkspaceCleanObservation;
 const capabilities={RAW_CREATE_CANDIDATE:"DRIVE_RESERVED_ID_CREATE",NATIVE_CREATE_CANDIDATE:"DRIVE_NATIVE_IMPORT_READBACK",NATIVE_UPDATE_CANDIDATE:"DOC_REQUIRED_REVISION_CAS"},capability=capabilities[i?.route],sp={path:i?.path,profile:i?.profile,mime:i?.mime};
 const n=v6WorkspaceNewFileName(sp),update=i?.route==="NATIVE_UPDATE_CANDIDATE";
 const live=()=>!!capability&&i.repository==="Secileya/Novel"&&i.ref==="main"&&b?.mode==="AUTHOR_MAIN_CANDIDATE"&&b.productionTarget===true&&b.repository===i.repository&&b.ref===i.ref&&b.writerId===i.writerId&&!!n&&i.git.state==="PRESENT"&&i.git.verified===true&&i.drive.verified===true&&i.git.path===i.path&&i.drive.path===i.path&&i.git.profile===i.profile&&i.drive.profile===i.profile&&H(i.key)&&H(i.git.contentSha256)&&((update&&n.native&&i.action==="G2D_UPDATE_CANDIDATE"&&i.drive.state==="PRESENT")||(!update&&n.native===(i.route==="NATIVE_CREATE_CANDIDATE")&&i.action==="G2D_CREATE_CANDIDATE"&&i.drive.state==="ABSENT"))&&io.scopeCurrent(i)===true&&io.releaseCurrent(i)===true;
 const sameSpec=s=>eq(s,sp),current=(bind,s)=>eq(bind,b)&&sameSpec(s)&&live();
 const base={key:i.key,path:i.path,direction:"G2D",action:i.action,source:i.git,destination:i.drive};
 const readDrive=s=>{if(!sameSpec(s)||!live())throw Error("WORKSPACE_AUTHOR_DRIVE_SCOPE");return io.readDrive(i);},readGit=s=>{if(!sameSpec(s)||!live())throw Error("WORKSPACE_AUTHOR_DRIVE_SCOPE");return io.readGit(i);};
 const adapter={...(update?io.docsWriter:io.driveCreate),...io.receipts,readDrive,readGit,digestBytes:io.digestBytes,digestText:io.digest,checkIsolation:current,checkAuthorScope:current,allowedBytes:(s,h)=>sameSpec(s)&&h===i.git.contentSha256&&live(),staged:true,nativePreservationWitness:(s,d)=>sameSpec(s)&&live()?io.nativePreservationWitness(s,d):null};
 if(!live())throw Error("WORKSPACE_AUTHOR_DRIVE_BINDING");
 const writer=update?createV6WorkspaceDocsWriter(adapter,b):createV6WorkspaceDriveCreate(adapter,b);
 function source(){
  if(!live())return null;
  const d=readDrive(sp),g=readGit(sp);
  if(!d||!g||!eq(clean(d),i.drive)||!eq(clean(g),i.git)||!g.bytes||io.digestBytes(g.bytes)!==i.git.contentSha256||!live())return null;
  return g.bytes;
 }
 function seal(plan){const {sha256,...body}=plan||{};return H(sha256)&&sha256===io.digest(C(body))&&body.operationKey===i.key&&body.capability===capability&&eq(body.expectedDestination,i.drive);}
 function preflight(j,prior){
  if(!eq(i,j))return null;const bytes=source();if(!bytes)return null;
  let body={operationKey:i.key,capability,expectedDestination:i.drive};
  if(update){const patch=writer.prepare(base,sp,bytes);if(!patch)return null;body.nativePatch=patch;}
  else {
   const creation=prior?prior.driveCreate:writer.prepare(base,sp,bytes);
   if(!creation)return null;
   // Validate reserved ID or native conversion preflight without invoking
   // the returned mutation closure. A prior plan never allocates again.
   writer.preflight({...base,driveCreate:creation},sp,bytes);
   body.driveCreate=creation;
  }
  const plan={...body,sha256:io.digest(C(body))};
  return !live()||prior&&(!seal(prior)||!eq(plan,prior))?null:plan;
 }
 function dispatch(j,p){
  if(!eq(i,j)||!seal(p)||io.pendingCurrent(i,p)!==true)throw Error("WORKSPACE_AUTHOR_DRIVE_PENDING_REQUIRED");
  const bytes=source();if(!bytes||!eq(preflight(i,p),p))throw Error("WORKSPACE_AUTHOR_DRIVE_PRECONDITION");
  const send=update?writer.prepareDispatch({...base,nativePatch:p.nativePatch},sp,bytes):writer.preflight({...base,driveCreate:p.driveCreate},sp,bytes);
  if(!live()||io.pendingCurrent(i,p)!==true)throw Error("WORKSPACE_AUTHOR_DRIVE_PENDING_CHANGED");
  send();
 }
 function verify(j,p){
  if(!eq(i,j)||!seal(p)||!live()||io.pendingCurrent(i,p)!==true)return null;
  const d=readDrive(sp),g=readGit(sp);
  if(!d||!g||!eq(clean(g),i.git)||d.state!=="PRESENT"||d.verified!==true||d.path!==i.path||d.profile!==i.profile||!d.bytes||io.digestBytes(d.bytes)!==i.git.contentSha256)return null;
  const to=clean(d),e=update?writer.verifyDispatch({...base,nativePatch:p.nativePatch},to):writer.verifyDispatch({...base,driveCreate:p.driveCreate},to,sp);
  if(!e?.verified||e.operationKey!==i.key||!eq(clean(readDrive(sp)),to)||!eq(clean(readGit(sp)),i.git)||!live())return null;
  const proof={verified:true,operationKey:i.key,capability,destination:to,providerEvidence:e};
  return {...proof,receiptSha256:io.digest(C(proof))};
 }
 return {repository:"Secileya/Novel",ref:"main",capability,preflight,dispatch,verify};
}
// Bridge the existing immutable version store to the author state machine.
// Verification after dispatch uses saved objects, not the mutated source.
function createV6WorkspaceAuthorPreservation(S,io,versions){
 const C=S.canonical,H=x=>/^[a-f0-9]{64}$/.test(x||""),eq=(a,b)=>C(a)===C(b),clean=v6WorkspaceCleanObservation;
 function result(i,r,nativeEvidenceSha256){
  if(!r?.verified||r.key!==i.key||r.driveSha256!==(i.drive.contentSha256||null)||r.gitSha256!==(i.git.contentSha256||null)||!Array.isArray(r.refs))return null;
  const body={verified:true,operationKey:i.key,driveSha256:r.driveSha256,gitSha256:r.gitSha256,nativeEvidenceSha256,refs:r.refs};
  return {...body,receiptSha256:io.digest(C(body))};
 }
 function native(i,create){
  if(i.profile==="RAW_BYTES"||i.drive.state==="ABSENT")return null;
  const w=create?io.nativePreservationWitness?.({path:i.path,profile:i.profile,mime:i.mime},i.drive):io.verifyArchivedNative?.(i);
  if(w?.verified!==true||w.sourceId!==i.drive.id||w.sourceVersion!==i.drive.version||w.profile!==i.profile||w.exportSha256!==i.drive.contentSha256||w.nativeOriginalVerified!==true||w.structureVerified!==true||w.attachmentsVerified!==true||w.revisionCoverageDocumented!==true||!H(w.evidenceSha256))return false;
  // Rendered images cannot substitute for original-upload provenance.
  // No actual original-upload adapter is installed: any image locator holds.
  if(w.coverage?.renderedImages!==0||w.coverage?.originalUploadDisposition!=="NO_IMAGE_LOCATORS_OBSERVED")return false;
  return w.evidenceSha256;
 }
 function preserve(i){
  if(!io.current(i))return null;const d=io.readDrive(i),g=io.readGit(i);
  if(!d||!g||!eq(clean(d),i.drive)||!eq(clean(g),i.git))return null;
  const w=native(i,true);if(w===false)return null;
  const r=versions.preserve(i.key,d,g);if(!io.current(i))return null;
  return result(i,r,w);
 }
 function verifyPreserved(i){
  if(!io.current(i))return null;const w=native(i,false);if(w===false)return null;
  const r=versions.verify(i.key,i.drive,i.git);if(!io.current(i))return null;
  return result(i,r,w);
 }
 return {preserve,verifyPreserved};
}

function testV6WorkspaceAuthorProviders(S){
 const C=S.canonical,eq=(a,b)=>C(a)===C(b),out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},fails=f=>{try{f();return false}catch(_){return true}},digest=s=>{let h=2166136261;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8)},db=x=>digest(C(Array.from(x).map(v=>v&255))),bytes=s=>Array.from(s).map(c=>c.charCodeAt(0)),sha=x=>x.repeat(40),clean=v6WorkspaceCleanObservation;
 function fixture(route){
  const raw=route==="RAW_CREATE_CANDIDATE",update=route==="NATIVE_UPDATE_CANDIDATE",profile=raw?"RAW_BYTES":"DOC_TEXT_V1",mime=raw?"application/octet-stream":"text/plain",path="小說/P/"+(raw?"a.bin":"a.txt"),data=raw?[0,-1,13,10]:bytes("axc\n"),old=bytes("abc\n"),rowKey=digest(path);
  const f={scope:true,release:true,held:false,seq:0,alloc:0,writes:0,lost:false,normalized:false,heads:new Map(),objects:new Map(),raw:new Map(),docRevision:"r1",meta:update?{id:"doc",name:"a",mime:"application/vnd.google-apps.document",parents:["parent"],ownedByMe:true,shared:false,trashed:false,version:"1"}:null,data:update?old:null};
  const readDrive=()=>f.meta?{state:"PRESENT",verified:true,path,profile,id:f.meta.id,name:f.meta.name,version:f.meta.version,parentId:"parent",contentSha256:db(f.data),bytes:f.data.slice()}:{state:"ABSENT",verified:true,path,profile,parentId:"parent"};
  const readGit=()=>({state:"PRESENT",verified:true,path,profile,commit:sha("a"),blob:sha("b"),mode:"100644",contentSha256:db(data),bytes:data.slice()});
  const body={schema:1,repository:"Secileya/Novel",ref:"main",binding:digest("binding"),policyPin:digest("policy"),writerId:"writer",scopeSeal:digest("grant"),rowKey,path,profile,mime,route,action:update?"G2D_UPDATE_CANDIDATE":"G2D_CREATE_CANDIDATE",drive:clean(readDrive()),git:clean(readGit()),baseline:null};
  const i={...body,key:digest(C(body))},storage={digest,lock:fn=>{if(f.held)throw Error("nested lock");f.held=true;try{return fn();}finally{f.held=false;}},current:()=>f.scope,head:k=>f.heads.get(k)||null,setHead:(k,v)=>f.heads.set(k,v),put:(scope,v)=>{const k="j"+(++f.seq);f.objects.set(k,v);return k;},get:k=>f.objects.get(k)};
  const store=S.build(storage,"v6_workspace_author_writer");store.transaction(null,()=>({schema:1,scope:"v6_workspace_author_writer",binding:i.binding,policyPin:i.policyPin,revision:0,rows:{[rowKey]:{phase:"ADMITTED",intent:i,productionWritesAuthorized:false,publicationAuthorized:false}},receipts:{}}));
  const journal=buildV6WorkspaceAuthorTransactionJournal(S,storage,i.binding,i.policyPin);
  const doc=()=>{const text=v6StrictUtf8(f.data);return {documentId:f.meta.id,revisionId:f.docRevision,tabs:[{tabProperties:{tabId:"t.0"},documentTab:{body:{content:[{startIndex:1,endIndex:1+text.length,paragraph:{elements:[{startIndex:1,endIndex:1+text.length,textRun:{content:text}}]}}]}}}]};};
  const w=()=>({verified:true,sourceId:i.drive.id,sourceVersion:i.drive.version,profile,exportSha256:i.drive.contentSha256,evidenceSha256:digest("native"),nativeOriginalVerified:true,structureVerified:true,attachmentsVerified:true,revisionCoverageDocumented:true,coverage:{renderedImages:0,originalUploadDisposition:"NO_IMAGE_LOCATORS_OBSERVED"}});
  const receipts=journal.operationReceipts(i),scopeCurrent=()=>f.scope,releaseCurrent=()=>f.release,pendingCurrent=(i,p)=>{const row=journal.read(i.rowKey);return row.phase==="PENDING"&&eq(row.preflight,p);};
  const priv={held:()=>f.held,checkBinding:()=>f.scope,digestText:digest,digestBytes:db,allocateId:()=>"saved"+(++f.seq),privateOwnerOnly:()=>true,readPrivate:k=>f.raw.get(k)||null,createPrivate:(j,bits,b)=>{if(f.raw.has(j.objectId))throw Error("duplicate");f.raw.set(j.objectId,{meta:{id:j.objectId,name:j.name,mime:j.mime,version:"1",ownedByMe:true,shared:false,trashed:false,parents:[b.folderId],appProperties:{novelV6Writer:b.writerId,novelV6Intent:j.key}},bytes:bits.slice()});}};
  // Immutable version receipts are stored in the author journal;
  // external private object storage itself is mocked.
  
  const io={digest,digestBytes:db,scopeCurrent,releaseCurrent,pendingCurrent,readDrive,readGit,receipts,nativePreservationWitness:w,verifyArchivedNative:w,current:()=>f.scope,
   driveCreate:{maxBytes:100,supportsImport:()=>true,allocateId:()=>{f.alloc++;return "reserved";},findId:k=>f.meta?.id===k?f.meta:null,meta:()=>f.meta,ownerOnly:()=>true,document:doc,create:(m,x)=>{f.writes++;f.meta={...m,id:m.id||"native",mime:m.mimeType,ownedByMe:true,shared:false,trashed:false,version:"1"};f.data=f.normalized?bytes("normalized\n"):x.slice();if(f.lost)throw Error("lost");return {id:f.meta.id};}},
   docsWriter:{document:doc,currentDrive:o=>eq(clean(readDrive()),clean(o)),batchUpdate:(id,p)=>{if(id!==f.meta.id||p.writeControl.requiredRevisionId!==f.docRevision)throw Error("revision mismatch");f.writes++;f.data=data.slice();f.meta.version="2";f.docRevision="r2";if(f.lost)throw Error("lost");return {documentId:id,writeControl:{requiredRevisionId:f.docRevision}};}}};
  const provider=createV6WorkspaceAuthorDriveProvider(S,io,i,{mode:"AUTHOR_MAIN_CANDIDATE",productionTarget:true,repository:i.repository,ref:i.ref,writerId:i.writerId,rootId:"workspace"});
  // Build a fixed synthetic activation receipt and independently verified
  // release fixture. The composed runner, not a direct transaction bypass,
  // must check the release gate before any provider or private object call.
  const H=digest("release proof"),G=sha("a"),workspace={rootId:"workspace",identityVerified:true,ancestryVerified:true},legacy={mirrorRootId:"legacy",allWritersEnumerated:true,actualProjectReadback:true,paused:true,inflight:0,stateReadbackVerified:true,sourceBackupVerified:true,triggerStateReadback:true,canResumeAutomatically:false,pendingUnpreserved:0},baseline={gitHead:G,legacyStateSha256:H,manifestSha256:H,rollbackVerified:true},observed={gitHead:G,legacyStateSha256:H,manifestSha256:H,legacyStillStopped:true,fresh:true,migrationReadbackVerified:true,fullAcceptanceVerified:true,activeWriters:0};
  const e={activation:{phase:"PRODUCTION_ACTIVATE",legacy,workspace,baseline,observed,authorization:{ownerApproved:true,phase:"PRODUCTION_ACTIVATE",rootId:"workspace"}},receipts:Object.fromEntries(["W4_ISOLATED_CLOUD","W5_MIGRATION_READBACK","W6_AI_READING","W7_MAIN_SOURCE_AND_DEPLOYMENT","SYNC_FULL_GOAL_GATE","SYNC_READING_QUALITY_GATE","FAMILY_FULL_MERGE_GATE"].map(k=>[k,H]))};
  const rb={schema:1,mode:"WORKSPACE_AUTHOR_RELEASE_V1",ownerApproved:true,repository:i.repository,ref:i.ref,writerId:i.writerId,binding:i.binding,policyPin:i.policyPin,scopeSeal:i.scopeSeal,sourceSha256:H,workspaceRootId:"workspace",evidenceSha256:digest(C(e))},grant={...rb,seal:digest(C(rb))};
  const live={releaseSeal:grant.seal,writerId:i.writerId,sourceSha256:H,workspaceRootId:"workspace",activeWorkspaceWriters:1,legacyStillStopped:true,legacyAllWritersEnumerated:true,legacyInflight:0,legacyPendingUnpreserved:0,legacyAutoResume:false,triggerStateReadbackVerified:true,fresh:true};
  const candidateIO={...io,storage,authorBinding:{mode:"AUTHOR_MAIN_CANDIDATE",productionTarget:true,repository:i.repository,ref:i.ref,writerId:i.writerId,rootId:"workspace"},privateVersions:{io:priv,binding:{scope:"PRIVATE_ISOLATED",approved:true,writerId:"writer",rootId:"root",folderId:"snapshots",maxBytes:100}},releaseGrant:()=>grant,releaseEvidence:()=>e,releaseGrantCurrent:()=>f.release,verifyReleaseReceipt:k=>k!==f.denyGate,liveReleaseState:()=>live};
  f.step=()=>runV6WorkspaceAuthorCandidate(S,candidateIO,rowKey,i.binding,i.policyPin);
  f.row=()=>store.load().state.rows[rowKey];f.i=i;f.provider=provider;f.journal=journal;f.receipts=receipts;return f;
 }
 let f=fixture("RAW_CREATE_CANDIDATE");f.denyGate="W4_ISOLATED_CLOUD";ok("composed candidate cannot save or dispatch without W4 evidence",f.step().status==="AUTHOR_CANDIDATE_RELEASE_REQUIRED"&&!f.writes&&!f.raw.size);f.denyGate="";
 ok("author RAW uses real private transaction and reserved ID",f.step().status==="AUTHOR_TRANSACTION_PREPARED"&&f.alloc===1&&f.raw.size===1&&!f.writes);
 f.release=false;ok("release revoked after preparation prevents Drive call",f.step().status==="AUTHOR_CANDIDATE_RELEASE_REQUIRED"&&!f.writes);f.release=true;
 f.lost=true;ok("RAW lost response persists pending",fails(f.step)&&f.row().phase==="PENDING"&&f.writes===1&&f.alloc===1);
 ok("author create tags are editable rather than synthetic",f.meta.appProperties.workspaceV6Create===f.i.key&&!Object.keys(f.meta.appProperties).some(k=>/^novelV[56]/.test(k)));
 ok("reserved RAW readback verifies without replay or original source bytes",f.step().status==="AUTHOR_TRANSACTION_READBACK_RECORDED"&&f.row().baselineCandidate.driveId==="reserved"&&f.writes===1);
 f=fixture("NATIVE_CREATE_CANDIDATE");ok("native import prepares without allocating ID",f.step().status==="AUTHOR_TRANSACTION_PREPARED"&&f.alloc===0);ok("native create records pending and response",f.step().status==="AUTHOR_TRANSACTION_PENDING_RECORDED"&&f.writes===1);
 ok("native import exact structure and export readback",f.step().status==="AUTHOR_TRANSACTION_READBACK_RECORDED"&&f.row().proof.providerEvidence.structure.kind==="LITERAL");
 f=fixture("NATIVE_CREATE_CANDIDATE");f.step();f.normalized=true;f.step();ok("normalized native import holds without a new baseline",f.step().status==="AUTHOR_TRANSACTION_PENDING_REVIEW"&&!f.row().baselineCandidate&&f.writes===1);
 f=fixture("NATIVE_UPDATE_CANDIDATE");ok("native revision patch prepared with original witness and two saved versions",f.step().status==="AUTHOR_TRANSACTION_PREPARED"&&f.row().preflight.nativePatch.revisionId==="r1"&&f.raw.size===2);
 ok("native update dispatch response precedes readback",f.step().status==="AUTHOR_TRANSACTION_PENDING_RECORDED"&&f.writes===1);
 f.journal.lock(()=>ok("durable response uses author operation receipt",f.receipts.readResponse(f.i.key).revisionId==="r2"));
 ok("native update reads back same document and archived prewrite representations",f.step().status==="AUTHOR_TRANSACTION_READBACK_RECORDED"&&f.row().baselineCandidate.driveId==="doc"&&f.row().baselineCandidate.driveVersion==="2");
 f=fixture("NATIVE_UPDATE_CANDIDATE");f.step();f.lost=true;ok("native lost server revision receipt cannot adopt matching bytes",fails(f.step)&&f.step().status==="AUTHOR_TRANSACTION_PENDING_REVIEW"&&f.writes===1);
 f=fixture("NATIVE_UPDATE_CANDIDATE");f.step();f.step();Array.from(f.raw.values())[0].bytes.push(0);ok("tampered saved prewrite bytes cannot settle transaction",fails(f.step)&&f.row().phase==="PENDING"&&f.writes===1);
 return out;
}

/* Shared composition for one author operation; no installed GAS/trigger
 * callsite. It cannot mint release or scope evidence. All readers must be
 * live and main-bound, independent of the old census pin after a write.
 */
// Invocation-local read fence. Full independent release verification is
// mandatory again at the actual mutation boundary; never persisted as proof.
function createV6WorkspaceOperationReleaseSession(S,io,i,rootId){
 const C=S.canonical,now=typeof io.now==="function"?()=>io.now():()=>Date.now(),intent=C(i);
 let pin=null,checkedAt=0,borrowed=false;
 function snapshot(){const g=io.releaseGrant?.(),e=io.releaseEvidence?.();return g&&e&&g.workspaceRootId===rootId&&io.releaseGrantCurrent?.(g)===true?C([g,e]):null;}
 // Only the installed wheel's already verified, still-current claim may
 // lend its initial read fence. Age is measured from proof START, never
 // renewed by selecting another row. The mutation path always calls verify.
 function claimStart(j){
  const g=io.releaseGrant?.(),e=io.releaseEvidence?.();
  if(!g||!e||g.writerId!==j?.writerId||g.binding!==j.binding||g.policyPin!==j.policyPin||g.scopeSeal!==j.scopeSeal||g.workspaceRootId!==rootId||io.selectionReleaseCurrent?.(j,g)!==true)return null;
  const t=io.claimReleaseStartedAt?.(j,g,e);
  return Number.isSafeInteger(t)&&t>=0?t:null;
 }
 function current(j){const t=now();return !!pin&&C(j)===intent&&Number.isFinite(t)&&t>=checkedAt&&t-checkedAt<=60000&&snapshot()===pin&&(!borrowed||claimStart(j)===checkedAt)&&snapshot()===pin;}
 function verify(j){
  const before=snapshot(),start=now();pin=null;borrowed=false;
  if(C(j)!==intent||!before||!Number.isFinite(start)||v6WorkspaceAuthorReleaseCurrent(S,io,j)!==true)return false;
  const end=now();if(!Number.isFinite(end)||end<start||end-start>60000||snapshot()!==before)return false;
  pin=before;checkedAt=start;return current(j);
 }
 function begin(j){
  const before=snapshot(),t=now();pin=null;borrowed=false;
  if(C(j)!==intent||!before)return false;
  const start=claimStart(j);
  if(start!==null&&Number.isFinite(t)&&t>=start&&t-start<=60000&&snapshot()===before){
   pin=before;checkedAt=start;borrowed=true;
   if(current(j))return true;
  }
  return verify(j);
 }
 return {current,verify,begin};
}
function runV6WorkspaceAuthorCandidate(S,io,rowKey,binding,policyPin,expectedOperationKey=null){
 const C=S.canonical,eq=(a,b)=>C(a)===C(b),out=status=>({status,productionWritesAuthorized:false,publicationAuthorized:false});
 if(!io.storage||!io.privateVersions||!io.authorBinding||typeof io.scopeCurrent!=="function")return out("AUTHOR_CANDIDATE_ADAPTER_REQUIRED");
 const journal=buildV6WorkspaceAuthorTransactionJournal(S,io.storage,binding,policyPin);
 return journal.lock(()=>{
  const row=journal.read(rowKey),i=row?.intent,b=io.authorBinding;
  if(expectedOperationKey!==null&&i?.key!==expectedOperationKey)return out("AUTHOR_CANDIDATE_OPERATION_CHANGED");
  if(!i||i.binding!==binding||i.policyPin!==policyPin||i.rowKey!==rowKey||i.repository!=="Secileya/Novel"||i.ref!=="main"||b.mode!=="AUTHOR_MAIN_CANDIDATE"||b.productionTarget!==true||b.repository!==i.repository||b.ref!==i.ref||b.writerId!==i.writerId||io.privateVersions.binding?.writerId!==i.writerId||io.privateVersions.binding?.folderId===b.rootId)return out("AUTHOR_CANDIDATE_BINDING_REQUIRED");
  const scopeCurrent=j=>eq(j,i)&&io.scopeCurrent(j)===true,fullRelease=j=>eq(j,i)&&v6WorkspaceAuthorReleaseCurrent(S,io,j)===true&&io.releaseGrant()?.workspaceRootId===b.rootId;
  const session=typeof io.authorTransport==="function"?createV6WorkspaceOperationReleaseSession(S,io,i,b.rootId):null;
  if(session&&(!scopeCurrent(i)||!session.begin(i)))return out("AUTHOR_CANDIDATE_RELEASE_REQUIRED");
  const releaseCurrent=j=>session?session.current(j):fullRelease(j),mutationReleaseCurrent=j=>scopeCurrent(j)&&(session?session.verify(j):fullRelease(j));
  const current=j=>scopeCurrent(j)&&releaseCurrent(j);
  if(!current(i))return out("AUTHOR_CANDIDATE_RELEASE_REQUIRED");
  const pendingCurrent=(j,p)=>{const x=journal.read(rowKey);return current(j)&&x?.phase==="PENDING"&&eq(x.intent,j)&&eq(x.preflight,p);};
  const pendingPlan=j=>eq(j,i)&&journal.read(rowKey)?.phase==="PENDING"?journal.read(rowKey).preflight:null;
  const shared={...io,scopeCurrent,releaseCurrent,mutationReleaseCurrent,pendingCurrent,pendingPlan,current,receipts:journal.operationReceipts(i)};
  // Service construction occurs only under the same locked journal and
  // independent release checks. Injected fixtures retain the old adapter.
  if(typeof io.authorTransport==="function")Object.assign(shared,io.authorTransport(S,shared,i,b));
  if(i.profile!=="RAW_BYTES"&&i.drive.state==="PRESENT"&&typeof io.authorNativeArchive==="function"){
   Object.assign(shared,io.authorNativeArchive(S,shared,i,b,()=>journal.read(rowKey)));
   if(row.phase==="ADMITTED"){
    const preparation=shared.prepareNative();
    if(preparation.status!=="AUTHOR_NATIVE_ARCHIVE_READY")return {...preparation,productionWritesAuthorized:false,publicationAuthorized:false};
   }
  }
  const versions=createV6WorkspacePrivateVersions(S,io.privateVersions.io,io.privateVersions.binding,journal.versionReceipts(i));
  const preservation=createV6WorkspaceAuthorPreservation(S,shared,versions);
  const provider=i.route==="MAIN_GIT_WRITE_CANDIDATE"?createV6WorkspaceMainGitProvider(S,{...shared.gitWriter,readDrive:shared.readDrive,readGit:shared.readGit,scopeCurrent,releaseCurrent,pendingCurrent,digest:io.digest,hash:io.digestBytes}):createV6WorkspaceAuthorDriveProvider(S,shared,i,b);
  return advanceV6WorkspaceAuthorTransaction(S,{...journal,lock:fn=>fn(),...preservation,digest:io.digest,scopeCurrent,releaseCurrent,observe:j=>({drive:v6WorkspaceCleanObservation(shared.readDrive(j)),git:v6WorkspaceCleanObservation(shared.readGit(j))}),logicalOriginalCurrent:io.logicalOriginalCurrent,provider},rowKey);
 });
}

/* Operation-bound network boundary. No general-purpose POST/PATCH or
 * validation ref is exposed. The composed author runner supplies its own
 * journal-backed pending check and independently verified release fence.
 * Constructing this adapter does not activate a runtime or create a grant.
 */
function createV6WorkspaceAuthorTransport(S,s,io,i,b){
 const C=S.canonical,eq=(a,z)=>C(a)===C(z),H=x=>/^[a-f0-9]{64}$/.test(x||""),oid=x=>/^[a-f0-9]{40}$/.test(x||""),id=x=>/^[A-Za-z0-9_-]{1,180}$/.test(x||""),clean=v6WorkspaceCleanObservation;
 const live=()=>i?.repository==="Secileya/Novel"&&i.ref==="main"&&b?.mode==="AUTHOR_MAIN_CANDIDATE"&&b.productionTarget===true&&b.repository===i.repository&&b.ref===i.ref&&b.writerId===i.writerId&&H(i.key)&&s.current()===true&&io.scopeCurrent(i)===true&&io.releaseCurrent(i)===true;
 function gate(){if(!live())throw Error("AUTHOR_TRANSPORT_FENCE");}
 function pending(cap){
  gate();const p=io.pendingPlan(i),{sha256,...body}=p||{};
  if(!p||p.operationKey!==i.key||p.capability!==cap||!H(sha256)||sha256!==io.digest(C(body))||io.pendingCurrent(i,p)!==true)throw Error("AUTHOR_TRANSPORT_PENDING");
  return p;
 }
 let sent=false;
 function sendOnce(cap,fn){if(sent)throw Error("AUTHOR_TRANSPORT_ALREADY_SENT");pending(cap);if(io.mutationReleaseCurrent?.(i)!==true)throw Error("AUTHOR_TRANSPORT_MUTATION_RELEASE");unchanged();if(i.drive.logicalOriginal&&io.readerIO.logicalMutationGuard?.(i)!==true)throw Error("AUTHOR_TRANSPORT_LOGICAL_MUTATION_PROOF");pending(cap);sent=true;return fn();}
 function call(url,method,payload,github,cap=null){
  gate();const token=github?s.githubToken():s.googleToken();
  if(typeof token!=="string"||!token)throw Error("AUTHOR_TRANSPORT_TOKEN");
  const o={method,headers:{Authorization:"Bearer "+token,Accept:github?"application/vnd.github+json":"application/json"},muteHttpExceptions:true,followRedirects:false};
  if(github)o.headers["X-GitHub-Api-Version"]="2022-11-28";
  if(payload!==undefined){o.contentType="application/json";o.payload=JSON.stringify(payload);}
  const r=s.call("fetch",()=>{gate();if(cap)pending(cap);return s.fetch(url,o);}),status=r.getResponseCode();s.http(status,r.getAllHeaders());
  if(status!==200&&status!==201){const e=Error("AUTHOR_TRANSPORT_HTTP_"+status);e.httpStatus=status;throw e;}
  if(r.getContent().length>16*1024*1024)throw Error("AUTHOR_TRANSPORT_RESPONSE_LIMIT");
  return JSON.parse(r.getContentText());
 }
 const gh="https://api.github.com/repos/Secileya/Novel",docs="https://docs.googleapis.com/v1/documents/";
 function ghGet(path){
  if(path!=="/git/ref/heads/main"&&!/^\/git\/(?:commits|trees|blobs)\/[a-f0-9]{40}$/.test(path))throw Error("AUTHOR_TRANSPORT_GIT_READ_SCOPE");
  return call(gh+path,"get",undefined,true);
 }
 const get=v6ImmutableGitReadCache(ghGet),maxBytes=s.maxBytes;
 const git=createV6PinnedGit({repository:"Secileya/Novel",branch:"main",maxBytes,get,gitBytes:k=>{const r=get("/git/blobs/"+k);if(r.sha!==k||r.encoding!=="base64"||typeof r.content!=="string")throw Error("AUTHOR_TRANSPORT_GIT_BLOB");return s.decodeBase64(r.content.replace(/\s/g,""));},gitBlob:s.gitBlob,digestBytes:io.digestBytes,reserve:()=>s.reserve({fetch:1},1000)});
 const reader=createV6WorkspaceAuthorLiveReader(S,{...io.readerIO,git,maxBytes,digestBytes:io.digestBytes,scopeCurrent:j=>eq(i,j)&&live(),mainRefCurrent:live,readApproved:io.readApproved},b.workspaceRoot,i);
 function unchanged(){
  gate();const d=reader.readDrive(i);if(!eq(clean(d),i.drive))throw Error("AUTHOR_TRANSPORT_SOURCE_CHANGED");
  const g=reader.readGit(i);if(!eq(clean(g),i.git))throw Error("AUTHOR_TRANSPORT_SOURCE_CHANGED");
  return {d,g};
 }
 const query="mutation V6MainAuthorCommit($input:CreateCommitOnBranchInput!){createCommitOnBranch(input:$input){clientMutationId commit{oid}}}";
 function mutate(q,v){
  const p=pending("GIT_EXPECTED_HEAD_CAS");if(i.route!=="MAIN_GIT_WRITE_CANDIDATE"||q!==query)throw Error("AUTHOR_TRANSPORT_GRAPHQL_SCOPE");
  const {d,g}=unchanged(),bits=d.bytes;
  if(io.digestBytes(bits)!==p.sourceSha256||p.sourceSha256!==i.drive.contentSha256||s.gitBlob(bits)!==p.expectedBlob||bits.length!==p.byteLength||g.commit!==i.git.commit)throw Error("AUTHOR_TRANSPORT_GRAPHQL_BYTES");
  const expected={input:{branch:{repositoryNameWithOwner:"Secileya/Novel",branchName:"main"},expectedHeadOid:i.git.commit,clientMutationId:i.key,message:{headline:"V6 author exchange "+i.key},fileChanges:{additions:[{path:i.path,contents:s.base64(bits)}]}}};
  if(!eq(v,expected))throw Error("AUTHOR_TRANSPORT_GRAPHQL_PAYLOAD");
  return sendOnce(p.capability,()=>call("https://api.github.com/graphql","post",{query,variables:expected},true,p.capability));
 }
 // The private helper may reuse only a fresh observation from this call's
 // own unchanged() check. Public document reads still acquire a new one.
 function documentAfterRead(k,before){
  gate();if(!id(k))throw Error("AUTHOR_TRANSPORT_DOC_ID");
  if(before.state!=="PRESENT"||before.id!==k||i.profile==="RAW_BYTES")throw Error("AUTHOR_TRANSPORT_DOC_SCOPE");
  const d=call(docs+encodeURIComponent(k)+"?includeTabsContent=true&suggestionsViewMode=SUGGESTIONS_INLINE","get",undefined,false);
  if(d.documentId!==k||!eq(clean(reader.readDrive(i)),clean(before)))throw Error("AUTHOR_TRANSPORT_DOC_RACE");return d;
 }
 function document(k){gate();if(!id(k))throw Error("AUTHOR_TRANSPORT_DOC_ID");return documentAfterRead(k,reader.readDrive(i));}
 function prepareBatchUpdate(k,body){
  const p=pending("DOC_REQUIRED_REVISION_CAS");
  if(i.route!=="NATIVE_UPDATE_CANDIDATE"||k!==i.drive.id||p.nativePatch?.documentId!==k||body?.writeControl?.requiredRevisionId!==p.nativePatch.revisionId||io.digest(C(body))!==p.nativePatch.patchSha256)throw Error("AUTHOR_TRANSPORT_DOC_PATCH");
  const {d,g}=unchanged(),doc=documentAfterRead(k,d),plan=v6WorkspaceDocPatchPlan(doc,d.bytes,g.bytes,i.profile,io.digest);
  if(!v6WorkspaceDocPatchAdmitted(plan)||!eq(plan.body,body)||doc.revisionId!==p.nativePatch.revisionId)throw Error("AUTHOR_TRANSPORT_DOC_REPLAN");
  // sendOnce performs a fresh full release check and exact observation
  // immediately before the one CAS request. Do not read both twice here.
  return ()=>sendOnce(p.capability,()=>call(docs+encodeURIComponent(k)+":batchUpdate","post",body,false,p.capability));
 }
 function supportsImport(from,to){
  gate();const n=v6WorkspaceNewFileName(i);if(!n?.native||from!==n.sourceMime||to!==n.mime)return false;
  const formats=call("https://www.googleapis.com/drive/v3/about?fields=importFormats","get",undefined,false).importFormats;
  return Array.isArray(formats?.[from])&&formats[from].includes(to);
 }
 function allocateId(){
  gate();if(i.route!=="RAW_CREATE_CANDIDATE")throw Error("AUTHOR_TRANSPORT_ALLOCATE_SCOPE");
  const r=s.call("drive",()=>{gate();return s.generate({count:1,space:"drive",type:"files"});});
  if(r?.ids?.length!==1||!id(r.ids[0]))throw Error("AUTHOR_TRANSPORT_ALLOCATE");return r.ids[0];
 }
 function findId(k){
  gate();if(i.route!=="RAW_CREATE_CANDIDATE"||!id(k))throw Error("AUTHOR_TRANSPORT_RESERVED_ID");return io.readerIO.meta(k,true);
 }
 function create(meta,bits,mime,name){
  const cap=i.route==="RAW_CREATE_CANDIDATE"?"DRIVE_RESERVED_ID_CREATE":"DRIVE_NATIVE_IMPORT_READBACK",p=pending(cap),a=p.driveCreate,n=v6WorkspaceNewFileName(i);
  if(!a||!n||!["RAW_CREATE_CANDIDATE","NATIVE_CREATE_CANDIDATE"].includes(i.route)||a.key!==i.key||a.parentId!==i.drive.parentId||a.path!==i.path||a.profile!==i.profile||a.sha256!==i.git.contentSha256||a.native!==n.native||a.native!==(i.route==="NATIVE_CREATE_CANDIDATE")||!eq({name:a.name,sourceName:a.sourceName,mime:a.mime,sourceMime:a.sourceMime,native:a.native},n)||a.native&&a.objectId!==null||!a.native&&!id(a.objectId)||mime!==a.sourceMime||name!==a.sourceName||bits.length!==a.bytes||bits.length>maxBytes||io.digestBytes(bits)!==a.sha256)throw Error("AUTHOR_TRANSPORT_CREATE_PLAN");
  const expected={...(a.objectId?{id:a.objectId}:{}),name:a.name,mimeType:a.mime,parents:[a.parentId],appProperties:{workspaceV6Writer:i.writerId,workspaceV6Create:i.key,workspaceV6SourceSha:a.sha256}};
  if(!eq(meta,expected)||a.objectId&&findId(a.objectId)!==null||a.native&&!supportsImport(mime,a.mime))throw Error("AUTHOR_TRANSPORT_CREATE_METADATA");
  return sendOnce(cap,()=>s.call("drive",()=>{pending(cap);return s.create(expected,s.blob(bits,mime,name),{fields:"id"});}));
 }
 gate();
 return {...reader,gitWriter:{git,get,mutate,base64:s.base64,decodeBase64:s.decodeBase64,maxBytes},
  docsWriter:{document,currentDrive:o=>eq(clean(reader.readDrive(i)),clean(o)),prepareBatchUpdate},
  driveCreate:{maxBytes,supportsImport,allocateId,findId,meta:k=>{const d=reader.readDrive(i);if(d.id!==k)throw Error("AUTHOR_TRANSPORT_META_SCOPE");return io.readerIO.meta(k);},ownerOnly:k=>{const d=reader.readDrive(i);return d.id===k&&io.readerIO.ownerOnly(k);},document,create}};
}
// Actual GAS service binding; only reachable from the candidate composition
// when its external scope/release verifiers and durable journal are present.
// No trigger, grant installer, or callable production entrypoint is added.
function novelV6WorkspaceAuthorTransport_(S,io,i,b,budget){
 const props=PropertiesService.getScriptProperties(),token=props.getProperty("NOVEL_V6_GITHUB_TOKEN"),writer=ScriptApp.getScriptId();
 const maxBytes=Math.min(4*1024*1024,io.maxBytes||0);
 if(!token||maxBytes<1||writer!==i.writerId)throw Error("AUTHOR_TRANSPORT_CONFIG");
 const hex=bs=>bs.map(x=>(x&255).toString(16).padStart(2,"0")).join(""),signed=bs=>Array.from(bs,x=>(x&255)>127?(x&255)-256:x&255);
 return createV6WorkspaceAuthorTransport(S,{maxBytes,current:()=>props.getProperty("NOVEL_V6_GITHUB_TOKEN")===token&&ScriptApp.getScriptId()===writer&&io.runtimeCurrent()===true,githubToken:()=>token,googleToken:()=>ScriptApp.getOAuthToken(),fetch:(u,o)=>UrlFetchApp.fetch(u,o),call:(lane,fn)=>budget.call(lane,fn),http:(n,h)=>budget.http(n,h),reserve:(v,ms)=>budget.reserve(v,ms),base64:bs=>Utilities.base64Encode(signed(bs)),decodeBase64:s=>Utilities.base64Decode(s),gitBlob:bs=>hex(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_1,Utilities.newBlob("blob "+bs.length+"\0").getBytes().concat(signed(bs)))),generate:o=>Drive.Files.generateIds(o),blob:(bs,m,n)=>Utilities.newBlob(signed(bs),m,n),create:(m,blob,o)=>Drive.Files.create(m,blob,o)},io,i,b);
}

function testV6WorkspaceAuthorTransport(S){
 const C=S.canonical,eq=(a,b)=>C(a)===C(b),out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},fails=f=>{try{f();return false}catch(_){return true}},digest=s=>{let h=2166136261;for(const x of s)h=Math.imul(h^x.charCodeAt(0),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8)},db=x=>digest(C(Array.from(x).map(v=>v&255))),sha=x=>x.repeat(40),bytes=s=>Array.from(s).map(x=>x.charCodeAt(0)),blob=x=>db(x).slice(0,40),clean=v6WorkspaceCleanObservation;
 function fixture(route,logical=false){
  const raw=!logical&&(route==="RAW_CREATE_CANDIDATE"||route==="MAIN_GIT_WRITE_CANDIDATE"),update=route==="NATIVE_UPDATE_CANDIDATE",publish=route==="MAIN_GIT_WRITE_CANDIDATE",profile=raw?"RAW_BYTES":"DOC_TEXT_V1",mime=raw?"application/octet-stream":"text/plain",name=raw?"a.bin":"a.txt",path="小說/P/"+name,root={myDriveId:"root",workspaceId:"ws",writeRootId:"novels"},F="application/vnd.google-apps.folder",DOC="application/vnd.google-apps.document",data=raw?[0,-1,10]:bytes("axc\n"),old=raw?[9]:bytes("abc\n"),H=sha("a");
  const mk=(id,name,parent,mime)=>({id,name,mime,parents:parent?[parent]:[],version:"1",ownedByMe:true,shared:false,trashed:false,canDownload:true}),f={active:true,release:true,approved:true,head:H,posts:[],creates:[],gets:[],plan:null,deny:"",code:200,sendRace:false,objects:{root:mk("root","My Drive",null,F),ws:mk("ws","Novel_小說工作區","root",F),novels:mk("novels","小說","ws",F),p:mk("p","P","novels",F)}};
  if(update||publish){f.objects.doc={...mk("doc",raw?name:"a","p",raw?mime:DOC),...(raw?{size:String(data.length)}:{})};f.driveData=publish?data:old;}
  const gitData=publish?old:data,gitBlob=blob(gitData),doc=()=>{const t=v6StrictUtf8(f.driveData);return {documentId:"doc",revisionId:"r1",tabs:[{tabProperties:{tabId:"t.0"},documentTab:{body:{content:[{startIndex:1,endIndex:1+t.length,paragraph:{elements:[{startIndex:1,endIndex:1+t.length,textRun:{content:t}}]}}]}}}]};};
  const g={state:"PRESENT",verified:true,path,profile,commit:H,blob:gitBlob,mode:"100644",contentSha256:db(gitData)},d=f.objects.doc?{state:"PRESENT",verified:true,path,profile,id:"doc",version:"1",parentId:"p",name:f.objects.doc.name,contentSha256:db(f.driveData),nativePreservationRequired:!raw}:{state:"ABSENT",verified:true,path,profile,parentId:"p"};
  const i={repository:"Secileya/Novel",ref:"main",writerId:"writer",key:digest("op"),path,profile,mime,route,action:publish?"D2G_UPDATE_CANDIDATE":update?"G2D_UPDATE_CANDIDATE":"G2D_CREATE_CANDIDATE",drive:d,git:g};
  const b={mode:"AUTHOR_MAIN_CANDIDATE",productionTarget:true,repository:i.repository,ref:i.ref,writerId:i.writerId,workspaceRoot:root,rootId:"novels"};
  const resp=(v,status=200)=>({getResponseCode:()=>status,getContent:()=>[1],getContentText:()=>JSON.stringify(v),getAllHeaders:()=>({})});
  const s={maxBytes:100,current:()=>f.active,githubToken:()=>"synthetic-gh",googleToken:()=>"synthetic-google",call:(lane,fn)=>fn(),http:()=>{},reserve:()=>{},base64:x=>C(Array.from(x).map(v=>v&255)),decodeBase64:JSON.parse,gitBlob:blob,generate:()=>({ids:["reserved"]}),blob:(x,m,n)=>({x,m,n}),create:(m,x,o)=>{f.creates.push({m,x,o});return {id:m.id||"native"};},
   fetch:(url,o)=>{
    if(o.followRedirects!==false||!o.muteHttpExceptions||o.headers.Authorization!=="Bearer "+(url.startsWith("https://api.github.com")?"synthetic-gh":"synthetic-google"))throw Error("transport headers");
    if(o.method==="post"){f.posts.push({url,body:JSON.parse(o.payload)});return resp({},f.code);}
    f.gets.push(url);
    if(url.endsWith("/git/ref/heads/main"))return resp({ref:"refs/heads/main",object:{type:"commit",sha:f.head}});
    if(url.includes("/git/commits/"))return resp({sha:url.split("/").pop(),tree:{sha:sha("b")}});
    if(url.includes("/git/trees/")){const k=url.split("/").pop();return resp({sha:k,truncated:false,tree:k===sha("b")?[{path:"小說",type:"tree",mode:"040000",sha:sha("c")}]:k===sha("c")?[{path:"P",type:"tree",mode:"040000",sha:sha("d")}]:[{path:name,type:"blob",mode:"100644",sha:gitBlob,size:gitData.length}]});}
    if(url.endsWith("/git/blobs/"+gitBlob))return resp({sha:gitBlob,encoding:"base64",content:s.base64(gitData)});
    if(url.includes("/about?"))return resp({importFormats:{"text/plain":[DOC]}});
    if(url.includes("/documents/doc?"))return resp(doc());
    throw Error("unexpected request");
   }};
  const io={digest,digestBytes:db,scopeCurrent:()=>f.active,releaseCurrent:()=>f.release,mutationReleaseCurrent:()=>{if(f.onMutationRelease)f.onMutationRelease();return f.release&&f.mutationRelease!==false;},readApproved:()=>f.approved,pendingPlan:()=>f.plan,pendingCurrent:(j,p)=>eq(j,i)&&eq(p,f.plan),readerIO:{meta:k=>f.objects[k]||null,list:k=>({complete:true,items:Object.values(f.objects).filter(m=>m.parents[0]===k)}),ownerOnly:k=>k!==f.deny,derived:(k,m)=>!!m?.appProperties?.novelV6Writer,readSource:()=>{f.sourceReads=(f.sourceReads||0)+1;return f.driveData;}}};
  if(logical){
   f.objects.legacy=mk("legacy","Legacy","root",F);f.objects.doc.parents=["legacy"];d.parentId="legacy";
   const pin=digest("logical-index"),proofPin=digest("preview-row"),base={sourceId:"doc",sourceParentId:"legacy",destinationParentId:"p",relativePath:path,eligible:true,previewRowSha256:proofPin};
   const logicalIO={...io.readerIO,now:()=>1000,current:()=>f.active,digest,acl:k=>({complete:true,ownerOnly:k!==f.deny,sha256:digest("acl"+k)})};
   const reader=createV6WorkspaceNativeRelocationReader(S,logicalIO,{...root,defaultNativeExtension:"txt"});
   const c={...base,before:{name:"a",aclSha256:digest("acldoc"),ancestrySha256:reader.folder("legacy").ancestrySha256},destinationAncestrySha256:reader.folder("p").ancestrySha256,routeSha256:reader.route(base,"novels").sha256};
   d.logicalOriginal={indexPin:pin,previewRowSha256:proofPin,destinationParentId:"p",originalIdMustRemain:true,privateReadOnly:true};i.logicalWriteIndexPin=pin;
   const fence=createV6WorkspaceLogicalAuthorFence({status:"LOGICAL_INDEX_PRIVATE_ONLY",current:()=>f.active,index:{pin,claims:[c]}},null,pin);
   io.scopeCurrent=j=>f.active&&fence(j);
   const probe=createV6WorkspaceLogicalAuthorProbe(S,logicalIO,reader,k=>k==="doc"?c:null,"novels",io.scopeCurrent);
   io.readerIO.logicalAuthorOriginal=j=>probe(j);
   io.readerIO.logicalMutationGuard=j=>{f.fullMutationProofs=(f.fullMutationProofs||0)+1;const m=probe(j,true);return !!m&&m.version===j.drive.version;};
  }
  const t=createV6WorkspaceAuthorTransport(S,s,io,i,b);
  f.setPlan=body=>{f.plan={operationKey:i.key,expectedDestination:publish?g:d,...body};f.plan.sha256=digest(C(f.plan));return f.plan;};
  f.gitArgs=()=>["mutation V6MainAuthorCommit($input:CreateCommitOnBranchInput!){createCommitOnBranch(input:$input){clientMutationId commit{oid}}}",{input:{branch:{repositoryNameWithOwner:i.repository,branchName:"main"},expectedHeadOid:H,clientMutationId:i.key,message:{headline:"V6 author exchange "+i.key},fileChanges:{additions:[{path,contents:s.base64(data)}]}}}];
  f.gitPlan=()=>f.setPlan({capability:"GIT_EXPECTED_HEAD_CAS",sourceSha256:d.contentSha256,expectedBlob:blob(data),byteLength:data.length});
  f.createPlan=()=>{const n=v6WorkspaceNewFileName(i);return f.setPlan({capability:raw?"DRIVE_RESERVED_ID_CREATE":"DRIVE_NATIVE_IMPORT_READBACK",driveCreate:{...n,key:i.key,path,profile,parentId:"p",sha256:g.contentSha256,bytes:data.length,objectId:raw?"reserved":null}});};
  f.createArgs=()=>{const a=f.plan.driveCreate;return [{...(a.objectId?{id:a.objectId}:{}),name:a.name,mimeType:a.mime,parents:["p"],appProperties:{workspaceV6Writer:"writer",workspaceV6Create:i.key,workspaceV6SourceSha:g.contentSha256}},data,a.sourceMime,a.sourceName];};
  f.docPlan=()=>{const z=v6WorkspaceDocPatchPlan(doc(),old,data,profile,digest);f.setPlan({capability:"DOC_REQUIRED_REVISION_CAS",nativePatch:{documentId:"doc",revisionId:"r1",patchSha256:digest(C(z.body))}});return z.body;};
  return {...f,f,t,i,s,io};
 }
 let x=fixture("MAIN_GIT_WRITE_CANDIDATE"),f=x.f,t=x.t;
 ok("main-bound live transport pins exact bytes",eq(clean(t.readDrive(x.i)),x.i.drive)&&eq(clean(t.readGit(x.i)),x.i.git));
 ok("no pending no GraphQL POST",fails(()=>t.gitWriter.mutate(...x.gitArgs()))&&!f.posts.length);
 x.gitPlan();let args=x.gitArgs();args[1].input.branch.branchName="validation/test";ok("alternate ref cannot receive author data",fails(()=>t.gitWriter.mutate(...args))&&!f.posts.length);
 args=x.gitArgs();args[1].input.fileChanges.additions.push({path:"小說/P/extra",contents:"x"});ok("extra public path refused",fails(()=>t.gitWriter.mutate(...args))&&!f.posts.length);
 f.release=false;ok("revoked release stops provider",fails(()=>t.gitWriter.mutate(...x.gitArgs()))&&!f.posts.length);f.release=true;
 f.head=sha("e");ok("head drift stops before POST",fails(()=>t.gitWriter.mutate(...x.gitArgs()))&&!f.posts.length);f.head=sha("a");
 f.mutationRelease=false;ok("cached read release cannot authorize GraphQL POST",fails(()=>t.gitWriter.mutate(...x.gitArgs()))&&!f.posts.length);f.mutationRelease=true;
 t.gitWriter.mutate(...x.gitArgs());ok("fixed GraphQL CAS request sent once",f.posts.length===1&&f.posts[0].url==="https://api.github.com/graphql"&&eq(f.posts[0].body.variables,x.gitArgs()[1]));
 ok("same invocation cannot resend",fails(()=>t.gitWriter.mutate(...x.gitArgs()))&&f.posts.length===1);
 ok("arbitrary REST Git write/read endpoint absent",fails(()=>t.gitWriter.get("/git/refs/heads/main"))&&!t.gitWriter.post);
 x=fixture("NATIVE_UPDATE_CANDIDATE");f=x.f;t=x.t;let p=x.docPlan();ok("tampered patch refused before Docs request",fails(()=>t.docsWriter.prepareBatchUpdate("doc",{...p,requests:[]}))&&!f.posts.length);
 const send=t.docsWriter.prepareBatchUpdate("doc",p);f.deny="p";ok("ACL drift after Docs preparation blocks call",fails(send)&&!f.posts.length);f.deny="";
 f.mutationRelease=false;ok("Docs requires fresh mutation release",fails(()=>t.docsWriter.prepareBatchUpdate("doc",p)())&&!f.posts.length);f.mutationRelease=true;
 t.docsWriter.prepareBatchUpdate("doc",p)();ok("Docs only exact revision body on same document",f.posts.length===1&&f.posts[0].url==="https://docs.googleapis.com/v1/documents/doc:batchUpdate"&&eq(f.posts[0].body,p));
 x=fixture("RAW_CREATE_CANDIDATE");f=x.f;t=x.t;ok("reserved raw ID allocated before pending without media",t.driveCreate.allocateId()==="reserved"&&!f.creates.length);x.createPlan();
 args=x.createArgs();args[0].parents=["other"];ok("create parent substitution rejected",fails(()=>t.driveCreate.create(...args))&&!f.creates.length);
 f.objects.reserved={id:"reserved"};ok("reserved ID collision blocked",fails(()=>t.driveCreate.create(...x.createArgs()))&&!f.creates.length);delete f.objects.reserved;
 f.mutationRelease=false;ok("Drive create requires fresh mutation release",fails(()=>t.driveCreate.create(...x.createArgs()))&&!f.creates.length);f.mutationRelease=true;
 t.driveCreate.create(...x.createArgs());ok("raw creation uses signed bytes and exact reserved ID",f.creates.length===1&&f.creates[0].m.id==="reserved"&&eq(f.creates[0].x.x,[0,-1,10]));
 x=fixture("NATIVE_CREATE_CANDIDATE");f=x.f;t=x.t;x.createPlan();ok("native import cannot allocate raw ID",fails(()=>t.driveCreate.allocateId()));t.driveCreate.create(...x.createArgs());ok("native import advertised and no reserved ID",f.creates.length===1&&!f.creates[0].m.id&&f.creates[0].m.mimeType==="application/vnd.google-apps.document");
 for(const route of ["MAIN_GIT_WRITE_CANDIDATE","NATIVE_UPDATE_CANDIDATE"]){
  x=fixture(route,true);f=x.f;t=x.t;
  ok("composed logical transport uses actual old parent "+route,eq(clean(t.readDrive(x.i)),x.i.drive)&&eq(clean(t.readGit(x.i)),x.i.git));
  const send=route==="MAIN_GIT_WRITE_CANDIDATE"?(x.gitPlan(),()=>t.gitWriter.mutate(...x.gitArgs())):(p=x.docPlan(),()=>t.docsWriter.prepareBatchUpdate("doc",p)());
  f.objects.doc.version="2";ok("changed logical source version prevents send "+route,fails(send)&&!f.posts.length);f.objects.doc.version="1";
  f.objects.legacy.name="Renamed";ok("force mutation proof rejects changed cached ancestry "+route,fails(send)&&!f.posts.length&&f.fullMutationProofs===1);f.objects.legacy.name="Legacy";
  f.objects.duplicate={...f.objects.doc,id:"duplicate",parents:["p"]};ok("logical destination alias collision prevents send "+route,fails(send)&&!f.posts.length);delete f.objects.duplicate;
  f.deny="doc";ok("logical source owner ACL revoked "+route,fails(send)&&!f.posts.length);f.deny="";
  send();ok("composed logical transport sends only exact existing original operation "+route,f.posts.length===1&&f.fullMutationProofs===2&&f.creates.length===0);
  ok("logical transport never sends twice "+route,fails(send)&&f.posts.length===1);
 }
 const limits={MAIN_GIT_WRITE_CANDIDATE:[2,10],NATIVE_UPDATE_CANDIDATE:[3,11],RAW_CREATE_CANDIDATE:[0,7],NATIVE_CREATE_CANDIDATE:[0,8]};
 for(const route of Object.keys(limits)){
  const q=fixture(route),f=q.f,start={source:f.sourceReads||0,gets:f.gets.length};
  if(route==="MAIN_GIT_WRITE_CANDIDATE"){q.gitPlan();q.t.gitWriter.mutate(...q.gitArgs());}
  else if(route==="NATIVE_UPDATE_CANDIDATE"){const p=q.docPlan();q.t.docsWriter.prepareBatchUpdate("doc",p)();}
  else {q.createPlan();q.t.driveCreate.create(...q.createArgs());}
  const [source,gets]=limits[route];
  ok("bounded fresh observations and one write "+route,(f.sourceReads||0)-start.source<=source&&f.gets.length-start.gets<=gets&&f.posts.length+f.creates.length===1);
 }
 // Final fresh observation must reject drift DURING the full release check,
 // not just before initial preparation. Covers source and Git head.
 for(const route of Object.keys(limits)){
  const q=fixture(route),f=q.f;
  const run=route==="MAIN_GIT_WRITE_CANDIDATE"?(q.gitPlan(),()=>q.t.gitWriter.mutate(...q.gitArgs())):route==="NATIVE_UPDATE_CANDIDATE"?q.t.docsWriter.prepareBatchUpdate("doc",q.docPlan()):(q.createPlan(),()=>q.t.driveCreate.create(...q.createArgs()));
  f.onMutationRelease=()=>{f.head=sha("e");};
  ok("head changes during mutation release stop "+route,fails(run)&&f.posts.length+f.creates.length===0);
 }
 for(const route of ["MAIN_GIT_WRITE_CANDIDATE","NATIVE_UPDATE_CANDIDATE"]){
  const q=fixture(route),f=q.f;
  const run=route==="MAIN_GIT_WRITE_CANDIDATE"?(q.gitPlan(),()=>q.t.gitWriter.mutate(...q.gitArgs())):q.t.docsWriter.prepareBatchUpdate("doc",q.docPlan());
  f.onMutationRelease=()=>{f.objects.doc.version="2";};
  ok("Drive revision changes during mutation release stop "+route,fails(run)&&!f.posts.length);
 }
 return out;
}

/* Private backing and live Drive reader for author operations. The private
 * transfer API already verifies owner-only root children and immutable bytes.
 * Never use a production source folder or the old mirror as the archive.
 */
function createV6WorkspaceAuthorBacking(S,io,b){
 const C=S.canonical,eq=(a,z)=>C(a)===C(z),id=x=>/^[A-Za-z0-9_-]{1,180}$/.test(x||""),root=b?.workspaceRoot,v=b?.versions,j=b?.journalFolderId;
 const live=()=>io.current()===true&&b?.mode==="AUTHOR_MAIN_CANDIDATE"&&b.repository==="Secileya/Novel"&&b.ref==="main"&&b.productionTarget===true&&id(b.writerId)&&root?.writeRootId===b.rootId&&[root.myDriveId,root.workspaceId,root.writeRootId,v?.folderId,j].every(id)&&new Set([root.myDriveId,root.workspaceId,root.writeRootId,v.folderId,j]).size===5&&v.scope==="PRIVATE_ISOLATED"&&v.approved===true&&v.writerId===b.writerId&&v.rootId===root.myDriveId&&Number.isSafeInteger(v.maxBytes)&&v.maxBytes>0&&v.maxBytes<=4*1024*1024&&Array.isArray(b.excludedIds)&&b.excludedIds.includes(v.folderId)&&b.excludedIds.includes(j);
 const privateCurrent=()=>live()&&io.privateIO.checkBinding(v)===true&&io.privateIO.checkBinding({...v,folderId:j})===true;
 if(!privateCurrent())throw Error("AUTHOR_BACKING_BINDING");
 const gate=()=>{if(!live())throw Error("AUTHOR_BACKING_FENCE");};
 const excluded=new Set(b.excludedIds);
 if([root.myDriveId,root.workspaceId,root.writeRootId].some(x=>excluded.has(x)))throw Error("AUTHOR_BACKING_ROOT_EXCLUDED");
 const derived=(k,m)=>excluded.has(k)||io.derived(k,m)!==false||Object.keys(m?.appProperties||{}).some(x=>/^novelV[56]/.test(x));
 const readerIO={meta:(k,missing=false)=>{gate();return io.privateIO.meta(k,missing);},list:k=>{gate();return io.list(k);},ownerOnly:k=>{gate();return io.privateIO.privateOwnerOnly(k);},derived,readSource:(m,rep,cap)=>{gate();if(derived(m.id,m)||!io.privateIO.privateOwnerOnly(m.id))throw Error("AUTHOR_BACKING_SOURCE");return io.privateIO.readSource(m,rep,{maxBytes:Math.min(v.maxBytes,cap.maxBytes)});}};
 const storage={...io.storage,lock:fn=>io.storage.lock(()=>{if(!privateCurrent())throw Error("AUTHOR_BACKING_PRIVATE_FENCE");return fn();}),setHead:(k,x)=>{if(!privateCurrent())throw Error("AUTHOR_BACKING_PRIVATE_FENCE");io.storage.setHead(k,x);},put:(k,x)=>{if(!privateCurrent()||io.held()!==true)throw Error("AUTHOR_BACKING_PRIVATE_FENCE");return io.storage.put(k,x);},get:k=>{gate();if(!io.privateIO.privateOwnerOnly(k))throw Error("AUTHOR_BACKING_CHECKPOINT_ACL");return io.storage.get(k);}};
 const privateVersions={binding:v,io:{held:()=>io.held()===true,checkBinding:x=>eq(x,v)&&privateCurrent(),digestText:io.digest,digestBytes:io.digestBytes,privateOwnerOnly:k=>{gate();return io.privateIO.privateOwnerOnly(k);},allocateId:x=>{gate();if(!eq(x,v)||!privateCurrent())throw Error("AUTHOR_BACKING_PRIVATE_SCOPE");return io.privateIO.allocateId(v);},readPrivate:(k,x)=>{gate();if(!eq(x,v)||!privateCurrent())throw Error("AUTHOR_BACKING_PRIVATE_SCOPE");return io.privateIO.readPrivate(k,v);},createPrivate:(row,bytes,x)=>{gate();if(!eq(x,v)||io.held()!==true||row.status!=="WRITE_INTENT"||!privateCurrent())throw Error("AUTHOR_BACKING_PRIVATE_SCOPE");return io.privateIO.createPrivate(row,bytes,v);}}};
 return {storage,privateVersions,readerIO,maxBytes:v.maxBytes,runtimeCurrent:live};
}
// No installed trigger or public entry point. A future runtime must supply
// separately verified release receipts, current owner scope, native archive
// evidence and a held outer ScriptLock. This function never mints any of them.
function v6WorkspaceAuthorGasBindingValid(S,digest,b,cfg,writer,policy,excluded){
 const C=S.canonical,t=cfg?.bindings?.transfer,z=cfg?.bindings?.placement,g=cfg?.bindings?.git,r=b?.workspaceRoot,v=b?.versions,H=x=>/^[a-f0-9]{64}$/.test(x||"");
 if(!t||!z||!g||!r||!v||!H(b.binding)||!H(b.policyPin)||cfg.writerId!==writer||b.writerId!==writer||v.writerId!==writer||t.writerId!==writer||z.writerId!==writer||r.myDriveId!==t.rootId||r.myDriveId!==z.rootId||r.writeRootId===z.mirrorId||v.folderId!==t.folderId||b.journalFolderId!==t.journalFolderId||v.folderId===z.mirrorId||v.rootId!==t.rootId||![v.maxBytes,t.maxBytes,z.maxBytes,g.maxBytes].every(x=>Number.isSafeInteger(x)&&x>0)||v.maxBytes>Math.min(4*1024*1024,t.maxBytes,z.maxBytes,g.maxBytes)||!Array.isArray(excluded)||!Array.isArray(b.excludedIds)||!excluded.every(x=>b.excludedIds.includes(x)))return false;
 if(policy&&(policy.writerId!==writer||policy.routingOnly!==true||policy.workspaceId&&policy.workspaceId!==r.workspaceId||policy.writeRootId&&policy.writeRootId!==r.writeRootId))return false;
 return b.binding===digest(C(["WORKSPACE_PAIR_SCOPE_V1",r.myDriveId,r.workspaceId,r.writeRootId]))&&b.policyPin===digest(C(["WORKSPACE_PAIR_POLICY_V1",b.binding,policy?.defaultNativeExtension||"md",policy?.nativeBindings||{},[...new Set(excluded)].sort()]));
}
// An operation prepared BEFORE the logical index existed must not bypass
// the current reservation. In particular an old G2D create could otherwise
// produce a second copy. Hold even PENDING recovery if identity is ambiguous;
// never erase or resend its existing journal.
function createV6WorkspaceLogicalAuthorFence(logical,reservations=null,writeIndexPin=null){
 const norm=p=>p.normalize("NFC").toLowerCase(),aliases=p=>[...new Set([p,p.replace(/\.(md|txt)$/i,""),p.replace(/\.(md|txt)$/i,/\.md$/i.test(p)?".txt":".md")].map(norm))];
 const claims=logical?.index?.claims||[],reserved=reservations?.index?.claims||[],byId=new Map(),byAlias=new Map(),reservedId=new Map(),reservedAlias=new Map();
 // Construct the lookup once per invocation, rather than scanning the
 // entire migrated library on each provider fence / HTTP request.
 const add=(map,k,v)=>{let rows=map.get(k);if(!rows)map.set(k,rows=new Set());rows.add(v);};
 for(const c of claims){add(byId,c.sourceId,c);for(const p of aliases(c.relativePath))add(byAlias,p,c);}
 for(const c of reserved){add(reservedId,c.sourceId,c);for(const p of c.paths)for(const a of aliases(p))add(reservedAlias,a,c);}
 const collect=(map,keys)=>{const out=new Set();for(const k of keys)for(const c of map.get(k)||[])out.add(c);return out;};
 return i=>{
  if(!i||typeof i.path!=="string"||logical?.current()!==true||!["NO_LOGICAL_INDEX","LOGICAL_INDEX_PRIVATE_ONLY"].includes(logical.status)||reservations&&(reservations.current()!==true||!["NO_LEGACY_RESERVATIONS","LEGACY_RESERVATIONS_PRIVATE_ONLY"].includes(reservations.status)))return false;
  const l=i.drive?.logicalOriginal,names=aliases(i.path),sourceId=i.drive?.id;
  if(!l)return !byId.has(sourceId)&&!reservedId.has(sourceId)&&!names.some(k=>byAlias.has(k)||reservedAlias.has(k));
  if(!writeIndexPin||writeIndexPin!==logical.index?.pin||i.logicalWriteIndexPin!==writeIndexPin||l.indexPin!==writeIndexPin||l.originalIdMustRemain!==true||l.privateReadOnly!==true||!["D2G_UPDATE_CANDIDATE","G2D_UPDATE_CANDIDATE"].includes(i.action))return false;
  const matches=collect(byAlias,names);for(const c of byId.get(sourceId)||[])matches.add(c);
  if(matches.size!==1)return false;
  const c=matches.values().next().value,related=collect(reservedAlias,names);for(const r of reservedId.get(sourceId)||[])related.add(r);
  return c.eligible===true&&c.sourceId===sourceId&&c.relativePath===i.path&&c.sourceParentId===i.drive.parentId&&c.destinationParentId===l.destinationParentId&&c.previewRowSha256===l.previewRowSha256&&c.before?.name===i.drive.name&&[...related].every(r=>r.sourceId===c.sourceId&&r.paths.length===1&&r.paths[0]===i.path);
 };
}
// A logical route has two different costs: live source metadata/ACL and
// the full source/destination ancestor walks. Reuse only the latter within
// this single locked invocation, for at most 15s. Never cache bytes or a
// source version. The transport forces a full proof immediately before a
// mutation; PENDING recovery gets a new invocation and a fresh full proof.
function createV6WorkspaceLogicalAuthorProbe(S,io,reader,claimFor,root,scopeCurrent){
 const C=S.canonical,eq=(a,b)=>C(a)===C(b);let cached=null;
 return (i,force=false)=>{
  if(!scopeCurrent(i)||!i?.drive?.logicalOriginal||io.current()!==true)return null;
  const c=claimFor(i.drive.id),m=io.meta(i.drive.id,true),now=io.now();
  if(!c||!m||!Number.isSafeInteger(now)||!/^[a-f0-9]{64}$/.test(i.key||"")||!/^[a-f0-9]{64}$/.test(c.previewRowSha256||"")){cached=null;return null;}
  const pin=C([i.key,i.path,i.drive.id,i.drive.logicalOriginal,c.previewRowSha256,root]);
  if(force||!cached||cached.pin!==pin||now<cached.at||now-cached.at>15000){
   const full=v6WorkspaceLogicalOriginalCurrent(S,io,reader,c,m.version,root);
   if(!full||!scopeCurrent(i)||io.current()!==true){cached=null;return null;}
   cached={pin,at:now};return full;
  }
  // The short-lived cached proof never replaces the live source identity,
  // owner-only ACL, version, current claim, or destination absence checks.
  const a=io.acl(c.sourceId);
  if(c.eligible!==true||m.id!==c.sourceId||m.name!==c.before?.name||m.mime!=="application/vnd.google-apps.document"||!/^([0-9]{1,40})$/.test(m.version||"")||m.trashed!==false||m.ownedByMe!==true||m.shared!==false||m.driveId||m.canDownload!==true||!eq(m.parents,[c.sourceParentId])||io.derived(m.id,m)!==false||a?.complete!==true||a.ownerOnly!==true||a.sha256!==c.before?.aclSha256||reader.destinationAbsent(c,m.name)!==true||!eq(io.meta(c.sourceId,true),m)||!scopeCurrent(i)||io.current()!==true){cached=null;return null;}
  return m;
 };
}
function novelV6WorkspaceAuthorGasCandidate_(b,budget,authority){
 const S=NovelV5Store,p=PropertiesService.getScriptProperties(),writer=ScriptApp.getScriptId(),raw=p.getProperty("NOVEL_V6_RUNTIME_CONFIG"),scopeRaw=p.getProperty("NOVEL_V6_WORKSPACE_SOURCE_WRITE_SCOPE"),readRaw=p.getProperty("NOVEL_V6_WORKSPACE_PRIVATE_READ_GRANT"),cfg=JSON.parse(raw||"null"),scope=JSON.parse(scopeRaw||"null"),readGrant=JSON.parse(readRaw||"null"),C=S.canonical;
 if(!authority||typeof authority.held!=="function"||authority.held()!==true||typeof authority.runtimeCurrent!=="function"||typeof authority.verifyReleaseReceipt!=="function"||typeof authority.liveReleaseState!=="function"||!cfg||cfg.writerId!==writer||b.writerId!==writer||!scope||!readGrant||!b.versions||!b.journalFolderId)throw Error("AUTHOR_GAS_BINDING_REQUIRED");
 const inventoryRaw=p.getProperty("NOVEL_RULE_INVENTORY_CONFIG"),policyRaw=p.getProperty("NOVEL_V6_WORKSPACE_PREVIEW_POLICY"),inventory=JSON.parse(inventoryRaw||"null"),policy=JSON.parse(policyRaw||"null");
 if(!inventory)throw Error("AUTHOR_GAS_INVENTORY_REQUIRED");
 const same=(a,z)=>C(a)===C(z),current=()=>authority.held()===true&&authority.runtimeCurrent()===true&&p.getProperty("NOVEL_V6_RUNTIME_CONFIG")===raw&&p.getProperty("NOVEL_V6_WORKSPACE_SOURCE_WRITE_SCOPE")===scopeRaw&&p.getProperty("NOVEL_V6_WORKSPACE_PRIVATE_READ_GRANT")===readRaw&&p.getProperty("NOVEL_RULE_INVENTORY_CONFIG")===inventoryRaw&&p.getProperty("NOVEL_V6_WORKSPACE_PREVIEW_POLICY")===policyRaw;
 const digestBytes=bs=>Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,Array.from(bs,x=>(x&255)>127?(x&255)-256:x&255)).map(x=>(x&255).toString(16).padStart(2,"0")).join(""),digest=s=>digestBytes(Utilities.newBlob(s,"text/plain").getBytes());
 const excluded=v6RuntimeExcludedIds(cfg.bindings,inventory,p);
 if(!v6WorkspaceAuthorGasBindingValid(S,digest,b,cfg,writer,policy,excluded))throw Error("AUTHOR_GAS_BACKING_OR_POLICY_CHANGED");
 const catalog={binding:b.binding,policyPin:b.policyPin,workspaceRoot:b.workspaceRoot};
 const readApproved=i=>current()&&i.binding===b.binding&&i.policyPin===b.policyPin&&v6WorkspaceQueueReadGrant(S,digest,writer,catalog,readGrant);
 const scopeCurrent=i=>logicalAuthorCurrent(i)&&readApproved(i)&&i.writerId===writer&&i.scopeSeal===scope.seal&&v6WorkspaceDispatchScopeGrant(S,{digest,scopeCurrent:g=>current()&&same(g,scope)},catalog,scope)&&(()=>{const z=v6WorkspaceDispatchRoute(S,{digest,scopeCurrent:g=>current()&&same(g,scope)},catalog,{path:i.path,candidate:{profile:i.profile,...(i.drive.logicalOriginal?{logicalOriginal:i.drive.logicalOriginal}:{})},lastObservation:{action:i.action,drive:i.drive,git:i.git},baseline:i.baseline},scope);return z.scopeMatched&&z.route===i.route;})();
 const storage={...novelV5PrivateIO_(b.journalFolderId,writer),lock:fn=>{if(!current())throw Error("AUTHOR_GAS_LOCK");return fn();},current};
 const pairHeader=S.build(storage,"v6_workspace_pair_plan").loadHeader()?.state,logical=v6WorkspaceLogicalIndexContext(S,storage,p,policy,writer,current,pairHeader?.logicalIndexPin||null),reservations=v6WorkspaceLegacyReservationContext(S,storage,current,b.workspaceRoot.writeRootId,pairHeader?.legacyReservationPin||null),logicalAuthorCurrent=createV6WorkspaceLogicalAuthorFence(logical,reservations,scope.logicalWriteIndexPin);
 catalog.logicalIndexPin=pairHeader?.logicalIndexPin;
 const privateIO=novelV6GasPrivateIO_({read:()=>null},{lock:fn=>fn()},budget),fields="id,name,mimeType,version,size,sha256Checksum,modifiedTime,parents,trashed,ownedByMe,shared,driveId,appProperties,capabilities(canDownload,canCopy)";
 function list(parent){
  if(!current()||!/^[A-Za-z0-9_-]{1,180}$/.test(parent))throw Error("AUTHOR_GAS_LIST_SCOPE");
  let token=null,items=[],seen=new Set();
  for(let k=0;k<20;k++){
   const z=budget.call("drive",()=>Drive.Files.list({q:"'"+parent+"' in parents and trashed=false",corpora:"user",spaces:"drive",includeItemsFromAllDrives:false,supportsAllDrives:true,pageSize:1000,fields:"nextPageToken,incompleteSearch,files("+fields+")",...(token?{pageToken:token}:{})}));
   if(!current()||z.incompleteSearch||!Array.isArray(z.files))return {complete:false,items};
   items.push(...z.files.map(m=>({id:m.id,name:m.name,mime:m.mimeType,version:typeof m.version==="string"?m.version:Number.isSafeInteger(m.version)?String(m.version):null,size:m.size,parents:m.parents,trashed:m.trashed,ownedByMe:m.ownedByMe,shared:m.shared,driveId:m.driveId,appProperties:m.appProperties,canDownload:m.capabilities?.canDownload===true})));
   if(!z.nextPageToken)return {complete:true,items};if(seen.has(z.nextPageToken))return {complete:false,items};token=z.nextPageToken;seen.add(token);
  }
  return {complete:false,items};
 }
 const backing=createV6WorkspaceAuthorBacking(S,{current,held:authority.held,privateIO,storage,digest,digestBytes,list,derived:(k,m)=>typeof authority.derived==="function"?authority.derived(k,m):true},b);
 // Reuse the same complete ACL / ancestry / destination-absence proof as
 // the paused original reader. Nothing is created or moved by this probe.
 const logicalAcl=k=>{
  if(!current()||!logical.current()||!/^[A-Za-z0-9_-]{1,180}$/.test(k))throw Error("AUTHOR_LOGICAL_ACL_SCOPE");
  let token=null,items=[],seen=new Set(),ids=new Set();
  for(let n=0;n<10;n++){
   const q=budget.call("drive",()=>Drive.Permissions.list(k,{supportsAllDrives:true,pageSize:100,fields:"nextPageToken,permissions(id,type,role,deleted)",...(token?{pageToken:token}:{})}));
   if(!Array.isArray(q.permissions))break;
   for(const x of q.permissions){if(typeof x.id!=="string"||ids.has(x.id))return {complete:false,ownerOnly:false};ids.add(x.id);items.push(x);}
   token=q.nextPageToken;
   if(!token)return {complete:current()&&logical.current(),ownerOnly:items.length===1&&items[0].type==="user"&&items[0].role==="owner"&&items[0].deleted!==true,sha256:digest(C(items))};
   if(typeof token!=="string"||seen.has(token))break;seen.add(token);
  }
  return {complete:false,ownerOnly:false};
 };
 const logicalIO={...backing.readerIO,current:()=>current()&&logical.current()&&reservations.current(),digest,acl:logicalAcl};
 const logicalReader=logical.index?createV6WorkspaceNativeRelocationReader(S,logicalIO,{...b.workspaceRoot,nativeBindings:policy?.nativeBindings||{},defaultNativeExtension:policy?.defaultNativeExtension||"md",excludedIds:b.excludedIds}):null;
 const logicalClaims=new Map((logical.index?.claims||[]).map(c=>[c.sourceId,c]));
 const probe=logicalReader?createV6WorkspaceLogicalAuthorProbe(S,{...logicalIO,now:()=>Date.now()},logicalReader,k=>logicalClaims.get(k),b.rootId,scopeCurrent):null;
 const logicalAuthorOriginal=i=>probe?probe(i):null;
 const logicalMutationGuard=i=>{if(!i.drive.logicalOriginal)return true;const m=probe?.(i,true);return !!m&&m.id===i.drive.id&&m.name===i.drive.name&&m.version===i.drive.version&&same(m.parents,[i.drive.parentId]);};
 backing.readerIO.logicalAuthorOriginal=logicalAuthorOriginal;
 backing.readerIO.logicalMutationGuard=logicalMutationGuard;
 return {...authority,...backing,digest,digestBytes,readApproved,scopeCurrent,logicalOriginalCurrent:i=>scopeCurrent(i)&&logicalAuthorCurrent(i),authorBinding:b,authorTransport:(S,x,i,b)=>novelV6WorkspaceAuthorTransport_(S,x,i,b,budget),
  authorNativeArchive:(S,x,i,b,row)=>novelV6WorkspaceAuthorNativeArchive_(S,x,i,b,row,cfg,inventory,budget,current)};
}
function testV6WorkspaceAuthorBacking(S){
 const C=S.canonical,out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},fails=f=>{try{f();return false}catch(_){return true}};
 const b={mode:"AUTHOR_MAIN_CANDIDATE",productionTarget:true,repository:"Secileya/Novel",ref:"main",writerId:"writer",rootId:"novels",workspaceRoot:{myDriveId:"root",workspaceId:"ws",writeRootId:"novels"},versions:{scope:"PRIVATE_ISOLATED",approved:true,writerId:"writer",rootId:"root",folderId:"versions",maxBytes:100},journalFolderId:"journal",excludedIds:["versions","journal","mirror"]};
 let active=true,held=true,acl=true,writes=0,reads=0;
 const io={current:()=>active,held:()=>held,derived:()=>false,digest:()=>"",digestBytes:()=>"",list:()=>({complete:true,items:[]}),storage:{lock:f=>f(),setHead:()=>{writes++;}},privateIO:{checkBinding:()=>acl,meta:k=>({id:k}),privateOwnerOnly:()=>true,allocateId:()=>"reserved",readPrivate:()=>({}),readSource:()=>{reads++;return [1];},createPrivate:()=>{writes++;}}};
 const x=createV6WorkspaceAuthorBacking(S,io,b);
 ok("private backing uses exact distinct owner folders",x.maxBytes===100&&x.privateVersions.binding.folderId==="versions"&&x.readerIO.derived("mirror",{}));
 ok("author source tags remain readable",!x.readerIO.derived("source",{appProperties:{workspaceV6Writer:"writer"}})&&x.readerIO.derived("source",{appProperties:{novelV6Writer:"fixture"}}));
 ok("private object scope cannot be substituted",fails(()=>x.privateVersions.io.allocateId({...b.versions,folderId:"novels"})));
 ok("private read rejects technical source",fails(()=>x.readerIO.readSource({id:"mirror"},{},{maxBytes:100}))&&!reads);
 x.readerIO.readSource({id:"source"},{},{maxBytes:100});ok("owner source read passes",reads===1);
 held=false;ok("private create requires held lock",fails(()=>x.privateVersions.io.createPrivate({status:"WRITE_INTENT"},[1],b.versions))&&!writes);held=true;
 x.privateVersions.io.createPrivate({status:"WRITE_INTENT"},[1],b.versions);ok("private create uses approved backing",writes===1);
 acl=false;ok("private folder ACL drift blocks storage and private snapshot read",fails(()=>x.storage.setHead("x",{}))&&fails(()=>x.privateVersions.io.readPrivate("reserved",b.versions))&&writes===1);acl=true;
 active=false;ok("revoked runtime stops backing",fails(()=>x.privateVersions.io.readPrivate("reserved",b.versions)));active=true;
 ok("workspace cannot double as private archive",fails(()=>createV6WorkspaceAuthorBacking(S,io,{...b,versions:{...b.versions,folderId:"novels"}})));
 const digest=x=>{let h=2166136261;for(const v of x)h=Math.imul(h^v.charCodeAt(0),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8)},cfg={writerId:"writer",bindings:{transfer:{writerId:"writer",rootId:"root",folderId:"versions",journalFolderId:"journal",maxBytes:100},placement:{writerId:"writer",rootId:"root",mirrorId:"mirror",maxBytes:100},git:{maxBytes:100}}},policy={writerId:"writer",routingOnly:true,workspaceId:"ws",writeRootId:"novels",defaultNativeExtension:"md"},excluded=b.excludedIds;
 b.binding=digest(C(["WORKSPACE_PAIR_SCOPE_V1","root","ws","novels"]));b.policyPin=digest(C(["WORKSPACE_PAIR_POLICY_V1",b.binding,"md",{},excluded.slice().sort()]));
 ok("GAS binding uses current transfer and policy pin",v6WorkspaceAuthorGasBindingValid(S,digest,b,cfg,"writer",policy,excluded));
 ok("old mirror cannot substitute actual archive",!v6WorkspaceAuthorGasBindingValid(S,digest,{...b,versions:{...b.versions,folderId:"mirror"}},cfg,"writer",policy,excluded));
 ok("new private policy or exclusion cannot inherit scope",!v6WorkspaceAuthorGasBindingValid(S,digest,b,cfg,"writer",{...policy,defaultNativeExtension:"txt"},excluded)&&!v6WorkspaceAuthorGasBindingValid(S,digest,b,cfg,"writer",policy,[...excluded,"new-control"]));
 const logical={status:"LOGICAL_INDEX_PRIVATE_ONLY",index:{claims:[{sourceId:"original",relativePath:"小說/P/a.md"}]},current:()=>active},fence=createV6WorkspaceLogicalAuthorFence(logical);
 ok("new logical reservation fences pre-existing create or update at path and native aliases",!fence({path:"小說/P/a.md",drive:{state:"ABSENT"}})&&!fence({path:"小說/P/a.txt",drive:{id:"other"}}));
 ok("same original at another path cannot dispatch old prepared intent",!fence({path:"小說/P/renamed.md",drive:{id:"original"}}));
 ok("unrelated direct author operation remains eligible at logical fence",fence({path:"小說/P/b.md",drive:{id:"other"}}));
 const pin=digest("logical index"),claim={sourceId:"original",relativePath:"小說/P/a.md",sourceParentId:"legacy",destinationParentId:"dest",previewRowSha256:digest("preview"),eligible:true,before:{name:"a"}};
 logical.index={pin,claims:[claim]};
 const authorized=createV6WorkspaceLogicalAuthorFence(logical,null,pin),intent={path:claim.relativePath,action:"G2D_UPDATE_CANDIDATE",logicalWriteIndexPin:pin,drive:{id:"original",parentId:"legacy",name:"a",logicalOriginal:{indexPin:pin,previewRowSha256:claim.previewRowSha256,destinationParentId:"dest",privateReadOnly:true,originalIdMustRemain:true}}};
 ok("explicit index permission admits exact same-ID original",authorized(intent));
 ok("ordinary scope and changed parent cannot inherit original update",!createV6WorkspaceLogicalAuthorFence(logical)(intent)&&!authorized({...intent,drive:{...intent.drive,parentId:"other"}}));
 ok("no create or alias retarget",!authorized({...intent,action:"G2D_CREATE_CANDIDATE"})&&!authorized({...intent,path:"小說/P/a.txt"}));
 ok("conflicting reservation blocks logical author operation",!createV6WorkspaceLogicalAuthorFence(logical,{status:"LEGACY_RESERVATIONS_PRIVATE_ONLY",current:()=>true,index:{claims:[{sourceId:"other",paths:["小說/P/a.txt"]}]}},pin)(intent));
 // Large synthetic library: all unrelated path getters must stay untouched
 // after the index is built, even under repeated provider fence checks.
 let unrelatedReads=0;
 const unrelated=Array.from({length:5000},(_,n)=>({sourceId:"other"+n,get relativePath(){unrelatedReads++;return "小說/Other/"+n+".md";}}));
 const large={...logical,index:{pin,claims:[claim,...unrelated]}},largeFence=createV6WorkspaceLogicalAuthorFence(large,null,pin);
 const buildReads=unrelatedReads;
 ok("5000 unrelated originals indexed once",buildReads===5000&&Array.from({length:100},()=>largeFence(intent)).every(Boolean)&&unrelatedReads===buildReads);
 ok("indexed collision and alternate extension still refuse",!createV6WorkspaceLogicalAuthorFence({...large,index:{pin,claims:[claim,{...claim,sourceId:"other",relativePath:"小說/P/a.TXT"},...unrelated]}},null,pin)(intent));
 ok("indexed same-source reservation must be unique exact path",!createV6WorkspaceLogicalAuthorFence(large,{status:"LEGACY_RESERVATIONS_PRIVATE_ONLY",current:()=>true,index:{claims:[{sourceId:"original",paths:[claim.relativePath,"小說/P/old.md"]}]}},pin)(intent));

 active=false;ok("withdrawn index controls fail closed even on old pending intent",!fence({path:"小說/P/b.md",drive:{id:"other"}}));active=true;
 // Exact same-ID source probe with live metadata, short topology cache, and
 // an independent forced topology proof at mutation time.
 let now=1000,fullReads=0,aclNow=true,absent=true,ancestry=true,version="1";
 const A=digest("acl"),F=digest("source"),D=digest("destination"),R=digest("route"),c={...claim,before:{name:"a",aclSha256:A,ancestrySha256:F},destinationAncestrySha256:D,routeSha256:R};
 const m=()=>({id:"original",name:"a",version,mime:"application/vnd.google-apps.document",parents:["legacy"],ownedByMe:true,shared:false,trashed:false,canDownload:true});
 const pi={now:()=>now,current:()=>active,meta:()=>m(),acl:()=>({complete:true,ownerOnly:aclNow,sha256:A}),derived:()=>false};
 const pr={folder:k=>{fullReads++;return {ancestrySha256:ancestry?(k==="legacy"?F:D):digest("changed")};},route:()=>({verified:true,sha256:R}),destinationAbsent:()=>absent};
 const probe=createV6WorkspaceLogicalAuthorProbe(S,pi,pr,()=>c,"novels",()=>active),probeIntent={...intent,key:digest("operation")};
 ok("missing operation key safely rejected",probe(intent)===null&&fullReads===0);
 ok("first logical source probe performs full ancestor walk",probe(probeIntent)?.version==="1"&&fullReads===2);
 version="2";ok("cached topology never caches native version",probe(probeIntent)?.version==="2"&&fullReads===2);
 aclNow=false;ok("live ACL change blocks even during topology cache",probe(probeIntent)===null);aclNow=true;
 ok("cleared cache repeats full proof",probe(probeIntent)?.version==="2"&&fullReads===4);
 ancestry=false;ok("forced mutation proof rejects ancestor drift",probe(probeIntent,true)===null&&fullReads===6);ancestry=true;
 probe(probeIntent);now+=15001;ok("expired topology proof independently walks again",probe(probeIntent)?.version==="2"&&fullReads===10);
 absent=false;ok("destination collision always blocks cached read",probe(probeIntent)===null);
 return out;
}

/* One existing native preservation task per invocation. Historical readback
 * requires the old digest in the same author journal, not live source bytes. */
function createV6WorkspaceAuthorNativeArchive(S,io,i,row){
 const C=S.canonical,eq=(a,b)=>C(a)===C(b),H=x=>/^[a-f0-9]{64}$/.test(x||""),spec={path:i.path,profile:i.profile,mime:i.mime},clean=v6WorkspaceCleanObservation;
 const hold=status=>({status,sourceWrites:0,productionWritesAuthorized:false,publicationAuthorized:false});
 const live=()=>io.current(i)===true&&row()?.intent?.key===i.key&&eq(row().intent,i)&&i.drive.state==="PRESENT"&&["DOC_TEXT_V1","DOC_MARKDOWN_V1"].includes(i.profile);
 function currentSource(){
  if(!live())return false;const d=io.readDrive(i),g=io.readGit(i);
  return eq(clean(d),i.drive)&&eq(clean(g),i.git)&&io.digestBytes(d.bytes)===i.drive.contentSha256&&(g.state==="ABSENT"||io.digestBytes(g.bytes)===i.git.contentSha256)&&live();
 }
 const uploadSafe=w=>w?.verified===true&&w.coverage?.renderedImages===0&&w.coverage?.originalUploadDisposition==="NO_IMAGE_LOCATORS_OBSERVED";
 function witness(sp,d){
  if(!eq(sp,spec)||!eq(d,i.drive)||!live()||!["ADMITTED","PREPARED","PENDING"].includes(row().phase)||!currentSource())return null;
  const w=io.witness.verify(spec,i.drive);
  return uploadSafe(w)&&w.fresh?.()===true&&live()?w:null;
 }
 function prepareNative(){
  if(!live()||row().phase!=="ADMITTED"||!currentSource())return hold("AUTHOR_NATIVE_SOURCE_REVIEW");
  const z=io.prepareOne(i.drive);
  if(z?.status!=="WORKSPACE_FIXTURE_READY_TO_EXCHANGE")return hold(z?.status==="WORKSPACE_FIXTURE_PREPARATION_STEP"?"AUTHOR_NATIVE_PREPARATION_STEP":"AUTHOR_NATIVE_PREPARATION_REVIEW");
  return witness(spec,i.drive)?hold("AUTHOR_NATIVE_ARCHIVE_READY"):hold("AUTHOR_NATIVE_ARCHIVE_OR_UPLOAD_REVIEW");
 }
 function verifyArchivedNative(j){
  if(!eq(j,i)||!live()||!["PREPARED","PENDING","READBACK"].includes(row().phase))return null;
  const expected=row().preservation?.nativeEvidenceSha256;
  if(!H(expected))return null;
  const w=io.witness.verifyArchived(spec,i.drive,expected);
  return uploadSafe(w)&&w.archived===true&&w.liveSourceVerified===false&&w.evidenceSha256===expected&&w.fresh?.()===true&&live()?w:null;
 }
 return {prepareNative,nativePreservationWitness:witness,verifyArchivedNative};
}
function novelV6WorkspaceAuthorNativeArchive_(S,io,i,b,row,cfg,inventory,budget,current){
 const C=S.canonical,eq=(a,z)=>C(a)===C(z),p=PropertiesService.getScriptProperties(),writer=ScriptApp.getScriptId(),setupRaw=p.getProperty("NOVEL_V6_NATIVE_SETUP_PROGRESS"),setup=JSON.parse(setupRaw||"null");
 const bindings=validateV6NativeBindings(cfg,inventory,[],writer),n=bindings.native,e=bindings.evidence,t=cfg.bindings.transfer;
 const live=()=>current()===true&&io.current(i)===true&&p.getProperty("NOVEL_V6_NATIVE_SETUP_PROGRESS")===setupRaw&&setup?.schema===1&&setup.next===4&&eq(setup.bindings,bindings)&&row()?.intent?.key===i.key;
 const ids=[n.folderId,n.journalFolderId,e.folderId,e.journalFolderId,t.folderId,t.journalFolderId];
 if(!live()||!ids.every(k=>b.excludedIds.includes(k))||new Set(ids).size!==6||ids.some(k=>[b.workspaceRoot.myDriveId,b.workspaceRoot.workspaceId,b.rootId].includes(k)))throw Error("AUTHOR_NATIVE_BINDINGS");
 const plain=novelV6GasPrivateIO_({read:()=>null},{lock:fn=>fn()},budget);
 const checkBinding=x=>live()&&[n,e,t].some(y=>eq(x,y))&&plain.checkBinding(x)&&plain.checkBinding({...x,folderId:x.journalFolderId});
 const store=x=>{
  if(!checkBinding(x))throw Error("AUTHOR_NATIVE_PRIVATE_BINDING");
  const st=novelV5PrivateIO_(x.journalFolderId,writer);
  return {...st,lock:fn=>{if(!checkBinding(x))throw Error("AUTHOR_NATIVE_PRIVATE_FENCE");return fn();},put:(k,v)=>{if(!checkBinding(x)||row()?.phase!=="ADMITTED")throw Error("AUTHOR_NATIVE_PREPARATION_PHASE");return st.put(k,v);},setHead:(k,v)=>{if(!checkBinding(x)||row()?.phase!=="ADMITTED")throw Error("AUTHOR_NATIVE_PREPARATION_PHASE");st.setHead(k,v);},get:k=>{if(!live()||!plain.privateOwnerOnly(k))throw Error("AUTHOR_NATIVE_CHECKPOINT_ACL");return st.get(k);}};
 };
 const ns=store(n),es=store(e),ts=store(t),nj=buildV6NativeJournal(S,ns,n),ej=buildV6NativeEvidenceJournal(S,es,e),tj=buildV6TransferJournal(S,ts,t);
 const sourceCurrent=(source,spec)=>live()&&eq(source,i.drive)&&spec.path===i.path&&spec.profile===i.profile&&eq(v6WorkspaceCleanObservation(io.readDrive(i)),i.drive);
 const control={read:(k,target)=>k===i.drive.id&&row()?.phase==="ADMITTED"&&checkBinding(target)&&sourceCurrent(i.drive,{path:i.path,profile:i.profile})?{privateApproved:true,unclassifiedPrivateApproved:true,revision:1,sourceParentId:i.drive.parentId}:null};
 const privateIO=novelV6GasPrivateIO_(control,nj,budget),transferIO=novelV6GasPrivateIO_(control,tj,budget);
 function privateDocument(k,proof){
  if(!live()||!checkBinding(n)||proof.sourceId!==i.drive.id||proof.sourceVersion!==i.drive.version||proof.folderId!==n.folderId||proof.writerId!==writer||!/^[A-Za-z0-9_-]{1,180}$/.test(k)||k===i.drive.id)throw Error("AUTHOR_NATIVE_COPY_SCOPE");
  const exact=m=>m?.id===k&&m.version===proof.copyVersion&&m.mime==="application/vnd.google-apps.document"&&m.name==="V6_NATIVE_"+proof.key&&m.ownedByMe===true&&m.shared===false&&m.trashed===false&&!m.driveId&&eq(m.parents,[n.folderId])&&m.appProperties?.novelV6Writer===writer&&m.appProperties?.novelV6Native===proof.key&&plain.privateOwnerOnly(k);
  if(!exact(plain.meta(k)))throw Error("AUTHOR_NATIVE_COPY_IDENTITY");
  const r=budget.call("fetch",()=>{if(!live())throw Error("AUTHOR_NATIVE_COPY_SCOPE");return UrlFetchApp.fetch("https://docs.googleapis.com/v1/documents/"+encodeURIComponent(k)+"?includeTabsContent=true&suggestionsViewMode=SUGGESTIONS_INLINE",{method:"get",headers:{Authorization:"Bearer "+ScriptApp.getOAuthToken()},followRedirects:false,muteHttpExceptions:true});});
  budget.http(r.getResponseCode(),r.getAllHeaders());if(r.getResponseCode()!==200||r.getContent().length>8*1024*1024||!exact(plain.meta(k))||!live())throw Error("AUTHOR_NATIVE_COPY_READBACK");
  const doc=JSON.parse(r.getContentText());if(doc.documentId!==k)throw Error("AUTHOR_NATIVE_COPY_IDENTITY");return doc;
 }
 const witness=createV6WorkspaceNativeWitness(S,{...plain,held:live,ownerOnly:plain.privateOwnerOnly,checkBinding,document:k=>{if(k!==i.drive.id||!sourceCurrent(i.drive,{path:i.path,profile:i.profile}))throw Error("AUTHOR_NATIVE_SOURCE_SCOPE");return io.docsWriter.document(k);},privateDocument,current:sourceCurrent,archiveCurrent:(source,spec)=>live()&&eq(source,i.drive)&&spec.path===i.path&&spec.profile===i.profile&&["PREPARED","PENDING","READBACK"].includes(row().phase),readDrive:()=>io.readDrive(i),nativeStorage:ns,evidenceStorage:es,transferStorage:ts}, {native:n,evidence:e,transfer:t});
 return createV6WorkspaceAuthorNativeArchive(S,{current:io.current,readDrive:io.readDrive,readGit:io.readGit,digestBytes:io.digestBytes,witness,prepareOne:d=>v6WorkspaceNativePreparationStep({digestText:io.digest,privateIO,transferIO,n,e,t,nj,ej,tj,budget,out:status=>({status}),captureImages:true},d)},i,row);
}
function testV6WorkspaceAuthorNativeArchive(S){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},H="a".repeat(64),K="b".repeat(64),path="小說/P/a.md",profile="DOC_MARKDOWN_V1",spec={path,profile,mime:"text/markdown"},d={id:"doc",state:"PRESENT",path,profile,contentSha256:H,version:"1"},g={state:"PRESENT",path,profile,contentSha256:H},i={...spec,key:K,drive:d,git:g};
 let active=true,phase="ADMITTED",version="1",tasks=0,ready=false,images=0,liveReads=0,archiveReads=0,expected=H;
 const w=()=>({verified:true,evidenceSha256:H,coverage:{renderedImages:images,originalUploadDisposition:images?"UNAVAILABLE_FROM_RENDERED_IMAGE_RECEIPTS_KEEP_ORIGINAL_REVIEW":"NO_IMAGE_LOCATORS_OBSERVED"},fresh:()=>active});
 const io={current:()=>active,readDrive:()=>{liveReads++;return {...d,version,bytes:[1]};},readGit:()=>({...g,bytes:[1]}),digestBytes:()=>H,prepareOne:()=>{tasks++;return {status:ready?"WORKSPACE_FIXTURE_READY_TO_EXCHANGE":"WORKSPACE_FIXTURE_PREPARATION_STEP"};},witness:{verify:w,verifyArchived:()=>{archiveReads++;return {...w(),archived:true,liveSourceVerified:false,evidenceSha256:H};}}};
 const x=createV6WorkspaceAuthorNativeArchive(S,io,i,()=>({phase,intent:i,preservation:{nativeEvidenceSha256:expected}}));
 ok("one bounded preparation task per invocation",x.prepareNative().status==="AUTHOR_NATIVE_PREPARATION_STEP"&&tasks===1);
 ready=true;ok("ready requires actual witness",x.prepareNative().status==="AUTHOR_NATIVE_ARCHIVE_READY");
 images=1;ok("rendered images alone cannot authorize author mutation",x.prepareNative().status==="AUTHOR_NATIVE_ARCHIVE_OR_UPLOAD_REVIEW"&&!x.nativePreservationWitness(spec,d));images=0;
 version="2";ok("new source before preparation held",x.prepareNative().status==="AUTHOR_NATIVE_SOURCE_REVIEW"&&tasks===3);
 phase="PENDING";const before=liveReads;ok("historical readback uses old evidence even after source changes",x.verifyArchivedNative(i)?.evidenceSha256===H&&liveReads===before&&archiveReads===1);
 ok("pending never prepares or recaptures native source",x.prepareNative().status==="AUTHOR_NATIVE_SOURCE_REVIEW"&&!x.nativePreservationWitness(spec,d)&&tasks===3);
 expected=K;ok("wrong historical receipt rejected",!x.verifyArchivedNative(i));
 active=false;ok("revoked scope blocks archive reads",!x.verifyArchivedNative(i));
 return out;
}

/* Bounded, durable author work selection. No trigger installer, no release
 * issuer. Persist the round-robin cursor before attempting a child so a
 * crash, unresolved pending row or native preparation cannot starve others.
 * The child must use the same journal and independently recheck release.
 */
function runV6WorkspaceAuthorWorkStep(S,io,binding,policyPin){
 const C=S.canonical,H=x=>/^[a-f0-9]{64}$/.test(x||""),A="v6_workspace_author_writer",W="v6_workspace_author_scheduler",out=(status,x={})=>({status,overall:"PARTIAL",productionWritesAuthorized:false,publicationAuthorized:false,...x});
 if(!io.storage||!H(binding)||!H(policyPin)||typeof io.now!=="function"||typeof io.reserveWork!=="function")return out("AUTHOR_WORK_ADAPTER_REQUIRED");
 const s=io.storage;
 let selected;
 try{selected=s.lock(()=>{
  if(s.current()!==true)return out("AUTHOR_WORK_SCOPE_REQUIRED");
  const authors=S.build(s,A),ah=authors.loadHeader();
  if(!ah)return out("AUTHOR_WORK_IDLE");
  if(ah.state.binding!==binding||ah.state.policyPin!==policyPin)return out("AUTHOR_WORK_JOURNAL_SCOPE_REVIEW");
  const hints=authors.rowHints(ah),a=hints?authors.loadBucketsFromHeader(ah,hints.flatMap((h,j)=>h.active?[j]:[])):authors.loadFromHeader(ah);
  const rows=Object.entries(a.state.rows).filter(([k,r])=>["ADMITTED","PREPARED","PENDING"].includes(r.phase));
  if(!rows.length)return out("AUTHOR_WORK_IDLE");
  const store=S.build({...s,lock:fn=>fn()},W),old=store.loadKeys(["cursor"])?.state;
  if(old&&(old.binding!==binding||old.policyPin!==policyPin))return out("AUTHOR_WORK_CURSOR_SCOPE_REVIEW");
  const state=old?.rows?.cursor||{last:null,turn:0},now=io.now();
  if(state.last!==null&&!H(state.last)||!Number.isSafeInteger(state.turn)||state.turn<0||!Number.isSafeInteger(now)||now<0||state.turn===Number.MAX_SAFE_INTEGER)return out("AUTHOR_WORK_CURSOR_REVIEW");
  // Every other turn starts with outstanding pending operations. The
  // remaining turns cover all actionable phases, including those pending.
  const pending=rows.filter(([,r])=>r.phase==="PENDING"),pool=state.turn%2===0&&pending.length?pending:rows;
  const ordered=pool.filter(([k,r])=>H(k)&&r.intent?.rowKey===k&&H(r.intent?.key)&&r.intent.binding===binding&&r.intent.policyPin===policyPin).sort((a,b)=>a[0].localeCompare(b[0]));
  if(ordered.length!==pool.length)return out("AUTHOR_WORK_ROW_REVIEW");
  const last=state.turn%2===0&&pending.length?state.lastPending||null:state.last;
  if(last!==null&&!H(last))return out("AUTHOR_WORK_CURSOR_REVIEW");
  const [k,r]=ordered.find(([k])=>!last||k>last)||ordered[0],i=r.intent;
  const grant=io.releaseGrant?.();if(!grant||io.releaseGrantCurrent?.(grant)!==true)return out("AUTHOR_WORK_RELEASE_REQUIRED");
  const staleScope=io.scopeCurrent(i)!==true||i.scopeSeal!==grant.scopeSeal;
  // A live unified wheel may reuse its already independently verified
  // release to select a private journal row. The actual candidate may use
  // the same bounded claim's initial read fence; the provider mutation
  // always has its own fresh full verification.
  const selectionRelease=()=>typeof io.selectionReleaseCurrent==="function"?
   i.writerId===grant.writerId&&i.binding===grant.binding&&i.policyPin===grant.policyPin&&i.scopeSeal===grant.scopeSeal&&io.selectionReleaseCurrent(i,grant)===true:
   v6WorkspaceAuthorReleaseCurrent(S,io,i)===true;
  if(!staleScope&&!selectionRelease())return out("AUTHOR_WORK_RELEASE_REQUIRED");
  if(!staleScope&&io.reserveWork(r.phase)!==true)return out("AUTHOR_WORK_BUDGET_DEFERRED");
  const next={last:state.last,turn:state.turn+1,lastPending:state.lastPending||null};
  if(state.turn%2===0&&pending.length)next.lastPending=k;else next.last=k;
  if(s.current()!==true||C(s.head(A))!==C(a.ptr)||!staleScope&&typeof io.selectionReleaseCurrent==="function"&&!selectionRelease())return out("AUTHOR_WORK_PIN_CHANGED");
  const body={schema:1,scope:W,binding,policyPin,revision:old?old.revision+1:0,rows:{cursor:next},receipts:{}};
  if(old)store.transactionKeys(old.revision,["cursor"],z=>({...z,revision:body.revision,rows:{...z.rows,cursor:next}}));
  else store.transaction(null,()=>body);
  const confirmed=store.loadKeys(["cursor"]).state;
  if(confirmed.binding!==binding||confirmed.policyPin!==policyPin||confirmed.revision!==body.revision||C(confirmed.rows.cursor)!==C(next))throw Error("AUTHOR_WORK_CURSOR_READBACK");
  return staleScope?out("AUTHOR_WORK_ROW_SCOPE_REVIEW",{phase:r.phase}):{rowKey:k,operationKey:i.key,phase:r.phase};
 });}catch(e){if(e?.v5Deferred)return out("AUTHOR_WORK_BUDGET_DEFERRED");throw e;}
 if(!selected.rowKey)return selected;
 if(s.current()!==true)return out("AUTHOR_WORK_SCOPE_CHANGED");
 try{
  // The operation itself reads the durable row again under its lock.
  // Do not return paths, IDs, content, or provider response bodies.
  const result=runV6WorkspaceAuthorCandidate(S,io,selected.rowKey,binding,policyPin,selected.operationKey);
  const child=typeof result?.status==="string"&&/^[A-Z0-9_]{1,100}$/.test(result.status)?result.status:"AUTHOR_WORK_CHILD_REVIEW";
  return out("AUTHOR_WORK_STEP_RECORDED",{phase:selected.phase,childStatus:child});
 }catch(e){return out(e?.v5Deferred?"AUTHOR_WORK_BUDGET_DEFERRED":"AUTHOR_WORK_CHILD_REVIEW",{phase:selected.phase});}
}
// Internal composition point only: caller must hold the single writer lock,
// own the actual independent release verifiers and supply a real budget.
// No installed trigger calls this candidate.
function novelV6WorkspaceAuthorWorkStep_(b,budget,authority,selectionReleaseCurrent=null,claimReleaseStartedAt=null){
 const io=novelV6WorkspaceAuthorGasCandidate_(b,budget,authority);
 return runV6WorkspaceAuthorWorkStep(NovelV5Store,{...io,...(typeof selectionReleaseCurrent==="function"?{selectionReleaseCurrent}:{}),...(typeof claimReleaseStartedAt==="function"?{claimReleaseStartedAt}:{}),now:()=>Date.now(),reserveWork:phase=>{budget.reserve({fetch:phase==="PENDING"?50:80,drive:24,blob:12},12000);return true;}},b.binding,b.policyPin);
}
function testV6WorkspaceAuthorWorkStep(S){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},C=S.canonical,H="a".repeat(64),P="b".repeat(64),K=["1","2","3"].map(x=>x.repeat(64)),digest=s=>{let h=2166136261;for(const x of s)h=Math.imul(h^x.charCodeAt(0),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8)};
 let active=true,locked=false,seq=0,allowed=true,capacity=true;
 const heads=new Map(),objects=new Map(),storage={digest,current:()=>active,lock:fn=>{if(locked)throw Error("nested");locked=true;try{return fn();}finally{locked=false;}},head:k=>heads.get(k)||null,setHead:(k,v)=>heads.set(k,v),put:(k,v)=>{const id="o"+(++seq);objects.set(id,v);return id;},get:k=>objects.get(k)};
 const i=k=>({rowKey:k,key:digest(k),binding:H,policyPin:P,writerId:"writer",scopeSeal:H,repository:"Secileya/Novel",ref:"main"});
 const rows=Object.fromEntries(K.map((k,j)=>[k,{phase:j===0?"PENDING":"ADMITTED",intent:i(k)}]));
 const st=S.build(storage,"v6_workspace_author_writer");st.transaction(null,()=>({schema:1,scope:"v6_workspace_author_writer",binding:H,policyPin:P,revision:0,rows,receipts:{}}));
 const w={rootId:"new",identityVerified:true,ancestryVerified:true},legacy={mirrorRootId:"old",allWritersEnumerated:true,actualProjectReadback:true,paused:true,inflight:0,stateReadbackVerified:true,sourceBackupVerified:true,triggerStateReadback:true,canResumeAutomatically:false,pendingUnpreserved:0},baseline={gitHead:"a".repeat(40),legacyStateSha256:H,manifestSha256:H,rollbackVerified:true},observed={gitHead:baseline.gitHead,legacyStateSha256:H,manifestSha256:H,legacyStillStopped:true,fresh:true,migrationReadbackVerified:true,fullAcceptanceVerified:true,activeWriters:0};
 const e={activation:{phase:"PRODUCTION_ACTIVATE",legacy,workspace:w,baseline,observed,authorization:{ownerApproved:true,phase:"PRODUCTION_ACTIVATE",rootId:"new"}},receipts:Object.fromEntries(["W4_ISOLATED_CLOUD","W5_MIGRATION_READBACK","W6_AI_READING","W7_MAIN_SOURCE_AND_DEPLOYMENT","SYNC_FULL_GOAL_GATE","SYNC_READING_QUALITY_GATE","FAMILY_FULL_MERGE_GATE"].map(k=>[k,H]))},body={schema:1,mode:"WORKSPACE_AUTHOR_RELEASE_V1",ownerApproved:true,repository:"Secileya/Novel",ref:"main",writerId:"writer",binding:H,policyPin:P,scopeSeal:H,sourceSha256:H,workspaceRootId:"new",evidenceSha256:digest(C(e))},g={...body,seal:digest(C(body))};
 const io={storage,now:()=>100,reserveWork:()=>capacity,scopeCurrent:()=>allowed,digest,releaseGrant:()=>g,releaseEvidence:()=>e,releaseGrantCurrent:()=>allowed,verifyReleaseReceipt:()=>allowed,liveReleaseState:()=>({releaseSeal:g.seal,writerId:"writer",sourceSha256:H,workspaceRootId:"new",activeWorkspaceWriters:1,legacyStillStopped:true,legacyAllWritersEnumerated:true,legacyInflight:0,legacyPendingUnpreserved:0,legacyAutoResume:false,triggerStateReadbackVerified:true,fresh:true})};
 const step=()=>runV6WorkspaceAuthorWorkStep(S,io,H,P),cursor=()=>S.build(storage,"v6_workspace_author_scheduler").load()?.state.rows.cursor;
 allowed=false;ok("no release cannot schedule",step().status==="AUTHOR_WORK_RELEASE_REQUIRED"&&!cursor());allowed=true;
 capacity=false;ok("budget hold does not consume cursor",step().status==="AUTHOR_WORK_BUDGET_DEFERRED"&&!cursor());capacity=true;
 let r=step();ok("first work prioritizes pending without source write",r.phase==="PENDING"&&cursor().lastPending===K[0]&&r.childStatus==="AUTHOR_CANDIDATE_ADAPTER_REQUIRED");
 r=step();ok("other turn traverses full queue",r.phase==="PENDING"&&cursor().last===K[0]);
 step();r=step();ok("unresolved pending cannot starve admitted rows",r.phase==="ADMITTED"&&cursor().last===K[1]);
 step();r=step();ok("round robin covers later admitted work",r.phase==="ADMITTED"&&cursor().last===K[2]);
 step();step();ok("cursor wraps durably",cursor().last===K[0]);
 active=false;ok("revoked storage fence blocks work",step().status==="AUTHOR_WORK_SCOPE_REQUIRED");active=true;
 ok("different policy cannot adopt prior cursor",runV6WorkspaceAuthorWorkStep(S,io,H,H).status==="AUTHOR_WORK_JOURNAL_SCOPE_REVIEW");
 const turn=cursor().turn;io.scopeCurrent=j=>j.rowKey!==K[0];ok("old per-row scope is skipped without provider or starvation",step().status==="AUTHOR_WORK_ROW_SCOPE_REVIEW"&&cursor().turn===turn+1);
 ok("valid next row still gets its turn",step().phase==="ADMITTED"&&cursor().last===K[1]);
 io.scopeCurrent=()=>true;io.reserveWork=()=>{const e=Error("quota");e.v5Deferred=true;throw e;};const t=cursor().turn;ok("real budget exception defers without cursor consumption",step().status==="AUTHOR_WORK_BUDGET_DEFERRED"&&cursor().turn===t);
 io.reserveWork=()=>true;let probes=0,selection=true;
 io.verifyReleaseReceipt=()=>{probes++;return true;};io.selectionReleaseCurrent=(j,g)=>selection&&j.scopeSeal===g.scopeSeal;
 const t0=cursor().turn;ok("claim-local release reuse selects private row without duplicate seven-gate probe",step().status==="AUTHOR_WORK_STEP_RECORDED"&&probes===0&&cursor().turn===t0+1);
 selection=false;const t1=cursor().turn;
 ok("expired claim-local release cannot advance selector",step().status==="AUTHOR_WORK_RELEASE_REQUIRED"&&cursor().turn===t1&&probes===0);
 delete io.selectionReleaseCurrent;
 ok("standalone selector retains independent seven-gate verification",step().status==="AUTHOR_WORK_STEP_RECORDED"&&probes===7);
 // Current hints belong to the same verified manifest; legacy without
 // hints still reads all shards and upgrades on the next actual write.
 const hist=st.load();st.transaction(hist.state.revision,x=>{for(let n=0;n<4096;n++)x.rows[digest("history"+n)]={phase:"PROMOTED"};x.revision++;return x;});
 const indexed=st.load(),refs=new Set(indexed.manifest.shards.map(x=>x.id)),get=storage.get,seen=new Set();
 storage.get=k=>{if(refs.has(k))seen.add(k);return get(k);};
 const expected=st.rowHints(st.loadHeader()).filter(x=>x.active>0).length;
 ok("4096 terminal history rows: scheduler reads only active shards",step().status==="AUTHOR_WORK_STEP_RECORDED"&&seen.size===expected&&expected<16);
 storage.get=get;
 const legacyManifest={...indexed.manifest};delete legacyManifest.rowHints;const raw=C(legacyManifest),legacyId=storage.put("v6_workspace_author_writer",raw);storage.setHead("v6_workspace_author_writer",{id:legacyId,sha256:digest(raw)});
 seen.clear();storage.get=k=>{if(refs.has(k))seen.add(k);return get(k);};
 ok("legacy author manifest without hints retains full selection",step().status==="AUTHOR_WORK_STEP_RECORDED"&&seen.size===16);
 storage.get=get;st.transactionKeys(indexed.state.revision,[K[0]],x=>({...x,revision:x.revision+1}));
 ok("first legacy selected write reconstructs all missing hints",st.rowHints(st.loadHeader()).reduce((n,h)=>n+h.active,0)===3);
 const z=st.load(),activeRef=z.manifest.shards[st.rowHints(st.loadHeader()).findIndex(x=>x.active>0)],saved=objects.get(activeRef.id);objects.set(activeRef.id,"corrupted");
 let corrupt=false;try{step();}catch(_){corrupt=true;}objects.set(activeRef.id,saved);
 ok("corrupt relevant active shard cannot select work",corrupt);
 return out;
}

/* Immutable owner-private release evidence. A receipt hash is not permission.
 * Independent gate inspectors must actually re-observe the evidence; no
 * issuer, automatic approval, or acceptance by a stored PASS flag. */
function v6WorkspaceReleaseGates(){return ["W4_ISOLATED_CLOUD","W5_MIGRATION_READBACK","W6_AI_READING","W7_MAIN_SOURCE_AND_DEPLOYMENT","SYNC_FULL_GOAL_GATE","SYNC_READING_QUALITY_GATE","FAMILY_FULL_MERGE_GATE"];}
// Only fixed predecessor sets are legal. Final release still requires all seven.
function v6WorkspacePreactivationGates(phase){
 if(phase==="PRODUCTION_MIGRATION")return ["W4_ISOLATED_CLOUD"];
 if(phase==="PRODUCTION_READING")return ["W4_ISOLATED_CLOUD","W5_MIGRATION_READBACK"];
 return null;
}
// Shared pure checks for the installed GAS reader and the owner-side
// independent REST reader. Receipt identity is NOT gate evidence.
function v6WorkspaceReleaseReceiptIndexValid(S,digest,index,g,folderId,phase=null){
 const C=S.canonical,H=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),ver=x=>typeof x==="string"&&/^[0-9]{1,40}$/.test(x),gates=v6WorkspaceReleaseGates(),{seal,...body}=index||{};
 if(!g||!id(g.writerId)||!id(g.workspaceRootId)||!id(folderId)||![g.binding,g.policyPin,g.scopeSeal,g.sourceSha256].every(H)||!index||index.schema!==1||index.mode!=="WORKSPACE_RELEASE_RECEIPT_INDEX_V1"||index.ownerApproved!==true||index.writerId!==g.writerId||index.folderId!==folderId||index.binding!==g.binding||index.policyPin!==g.policyPin||index.scopeSeal!==g.scopeSeal||index.sourceSha256!==g.sourceSha256||index.workspaceRootId!==g.workspaceRootId||!H(seal)||seal!==digest(C(body))||!index.entries||typeof index.entries!=="object"||Array.isArray(index.entries))return false;
 const required=phase===null?gates:v6WorkspacePreactivationGates(phase),indexed=Object.keys(index.entries),entries=Object.values(index.entries);
 return !!required&&!indexed.some(k=>!gates.includes(k))&&!required.some(k=>!indexed.includes(k))&&(phase!==null||C(indexed.slice().sort())===C(gates.slice().sort()))&&!entries.some(x=>!id(x?.objectId)||!ver(x.version)||!H(x.sha256)||!Number.isSafeInteger(x.bytes)||x.bytes<1||x.bytes>1024*1024)&&new Set(entries.map(x=>x.objectId)).size===indexed.length&&new Set(entries.map(x=>x.sha256)).size===indexed.length;
}
function v6WorkspaceReleaseReceiptMetaValid(S,m,p,gate,writerId,folderId){
 return !!p&&m?.id===p.objectId&&m.version===p.version&&m.name==="V6_RELEASE_"+gate+"_"+p.sha256&&m.mime==="application/json"&&m.ownedByMe===true&&m.shared===false&&m.trashed===false&&!m.driveId&&S.canonical(m.parents)===S.canonical([folderId])&&m.appProperties?.novelV6Writer===writerId&&m.appProperties?.novelV6ReleaseReceipt===p.sha256;
}
function v6WorkspaceReleaseReceiptShapeValid(receipt,gate,g){
 const H=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
 return !!g&&!!receipt&&receipt.schema===1&&receipt.kind==="WORKSPACE_RELEASE_GATE_RECEIPT_V1"&&receipt.gate===gate&&receipt.writerId===g.writerId&&receipt.sourceSha256===g.sourceSha256&&receipt.binding===g.binding&&receipt.policyPin===g.policyPin&&receipt.scopeSeal===g.scopeSeal&&receipt.workspaceRootId===g.workspaceRootId&&H(receipt.observationSha256)&&Array.isArray(receipt.artifacts)&&receipt.artifacts.length>0&&receipt.artifacts.length<=128&&!receipt.artifacts.some(z=>!z||!H(z.sha256)||typeof z.kind!=="string"||!/^[A-Z][A-Z0-9_]{0,79}$/.test(z.kind))&&new Set(receipt.artifacts.map(z=>z.kind)).size===receipt.artifacts.length;
}
// Stable W4 evidence commitment. Replaying a historical acceptance run
// must not depend on the nonce, timestamps, or transient closing seals.
// This checks identity and coverage only; independent artifact inspection
// is still required before any phase or release is authorized.
function v6WorkspaceW4ReceiptKinds(){
 return ["LITERAL","NEW_PROJECT","STRUCTURED","LISTS","TABLE","IMAGE","FOLDER_DAG","GENERAL_FOLDER","UNIFIED_LITERAL_QUEUE","UNIFIED_LITERAL_PREVIEW","UNIFIED_LITERAL_PAIR","WHEEL_METADATA","WHEEL_DISCOVERY","WHEEL_READING","WHEEL_EXCEPTION","WHEEL_FOLDER","AUTHOR_HISTORY_CREATE","AUTHOR_HISTORY_D2G","AUTHOR_HISTORY_G2D","WHEEL_ADMISSION"].map(k=>"W4_TERMINAL_"+k).concat(["W4_TERMINAL_SET","W4_QUEUE_PROVIDER_JOURNAL","W4_PREVIEW_PROVIDER_JOURNAL","W4_AUTHOR_ADMISSION_JOURNAL","W4_AUTHOR_GIT_HISTORY","W4_AUTHOR_PREWRITE_HISTORY","W4_AUTHOR_NATIVE_ARCHIVE_HISTORY"]).sort();
}
function v6WorkspaceW4ReceiptObservation(S,digest,g,artifacts){
 const C=S.canonical,H=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),kinds=v6WorkspaceW4ReceiptKinds();
 if(!g||![g.writerId,g.workspaceRootId].every(id)||![g.sourceSha256,g.binding,g.policyPin,g.scopeSeal].every(H)||!Array.isArray(artifacts)||artifacts.length!==kinds.length||artifacts.some(x=>!x||Object.keys(x).sort().join(",")!=="kind,sha256"||typeof x.kind!=="string"||!H(x.sha256)))return null;
 const a=artifacts.slice().sort((x,y)=>x.kind<y.kind?-1:x.kind>y.kind?1:0);
 if(C(a.map(x=>x.kind))!==C(kinds))return null;
 const observation={schema:1,kind:"WORKSPACE_W4_STABLE_ARTIFACT_OBSERVATION_V1",gate:"W4_ISOLATED_CLOUD",writerId:g.writerId,sourceSha256:g.sourceSha256,binding:g.binding,policyPin:g.policyPin,scopeSeal:g.scopeSeal,workspaceRootId:g.workspaceRootId,artifacts:a};
 return {observation,observationSha256:digest(C(observation)),artifacts:a};
}
function v6WorkspaceW4ReceiptCommitmentValid(S,digest,receipt,g){
 if(!v6WorkspaceReleaseReceiptShapeValid(receipt,"W4_ISOLATED_CLOUD",g))return false;
 const observed=v6WorkspaceW4ReceiptObservation(S,digest,g,receipt.artifacts);
 return !!observed&&receipt.observationSha256===observed.observationSha256&&S.canonical(receipt.artifacts)===S.canonical(observed.artifacts);
}
function createV6WorkspaceReleaseEvidenceReader(S,io,b){
 const C=S.canonical,eq=(a,z)=>C(a)===C(z),H=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),ver=x=>typeof x==="string"&&/^[0-9]{1,40}$/.test(x),gates=v6WorkspaceReleaseGates();
 const guard=()=>io.held()===true&&io.current()===true&&b?.scope==="PRIVATE_ISOLATED"&&b.approved===true&&id(b.writerId)&&id(b.folderId)&&id(b.rootId)&&id(b.journalFolderId)&&new Set([b.rootId,b.folderId,b.journalFolderId]).size===3;
 const current=()=>guard()&&io.checkBinding(b)===true&&io.checkBinding({...b,folderId:b.journalFolderId})===true;
 function read(gate,digest,g,batchIndex=null,phase=null){
  if(!(batchIndex?guard():current())||!gates.includes(gate)||!H(digest)||g?.writerId!==b.writerId||!H(g.sourceSha256)||!H(g.binding)||!H(g.policyPin)||!H(g.scopeSeal))return false;
  const index=io.index();
  if(batchIndex&&C(index)!==batchIndex||!v6WorkspaceReleaseReceiptIndexValid(S,io.digest,index,g,b.folderId,phase))return false;
  const p=index.entries[gate];if(p?.sha256!==digest)return false;
  // Preserve the approved receipt identity across provider calls without
  // repeating the expensive folder binding reads for every receipt.
  const pin=C(index),grantPin=C(g),stillCurrent=()=>guard()&&C(io.index())===pin&&C(g)===grantPin;
  const exact=m=>v6WorkspaceReleaseReceiptMetaValid(S,m,p,gate,b.writerId,b.folderId);
  if(!stillCurrent()||!exact(io.meta(p.objectId))||!stillCurrent()||io.ownerOnly(p.objectId)!==true||!stillCurrent())return false;
  const x=io.readPrivate(p.objectId,b);
  if(!stillCurrent()||!x||!exact(x.meta)||!Array.isArray(x.bytes)||x.bytes.length!==p.bytes||io.digestBytes(x.bytes)!==digest)return false;
  const receipt=JSON.parse(v6StrictUtf8(x.bytes));
  if(!v6WorkspaceReleaseReceiptShapeValid(receipt,gate,g)||gate==="W4_ISOLATED_CLOUD"&&!v6WorkspaceW4ReceiptCommitmentValid(S,io.digest,receipt,g)||!stillCurrent())return false;
  // Independent history replay is an owner activation operation. Daily
  // verification is allowed only for the exact activated acceptance pin.
  // Preserve current receipt bytes/version/ACL and binding checks.
  const daily=phase===null&&typeof io.historicalAcceptanceCurrent==="function";
  const inspected=()=>{
   if(daily)return io.historicalAcceptanceCurrent(g)===true;
   const v=io.inspectGate?.(gate,receipt,g);
   return v?.verified===true&&v.gate===gate&&v.observationSha256===receipt.observationSha256&&eq(v.artifacts,receipt.artifacts);
  };
  return inspected()&&(batchIndex?guard():current())&&stillCurrent()&&exact(io.meta(p.objectId))&&stillCurrent()&&io.ownerOnly(p.objectId)===true&&stillCurrent()&&(!daily||io.historicalAcceptanceCurrent(g)===true);
 }
 const safe=fn=>{try{return fn()===true;}catch(e){if(e?.v5Deferred)throw e;return false;}};
 return {verifyReleaseReceipt:(gate,digest,g)=>safe(()=>read(gate,digest,g)),verifyReleaseReceipts:(receipts,g)=>safe(()=>{
  if(!current()||!receipts||!eq(Object.keys(receipts).sort(),gates.slice().sort()))return false;
  const index=C(io.index());
  return gates.every(k=>read(k,receipts[k],g,index))&&current()&&C(io.index())===index;
 }),verifyPreactivationReceipts:(phase,receipts,g)=>safe(()=>{
  const required=v6WorkspacePreactivationGates(phase);
  if(!required||!current()||!receipts||!eq(Object.keys(receipts).sort(),required.slice().sort()))return false;
  const index=C(io.index());
  return required.every(k=>read(k,receipts[k],g,index,phase))&&current()&&C(io.index())===index;
 })};
}
/* Exact read-only deployed script inspection. No OAuth expansion. */
function v6WorkspaceReadbackScriptSource(S,io,writer,expected){
 const H=x=>/^[a-f0-9]{64}$/.test(x||""),G=x=>/^[a-f0-9]{40}$/.test(x||""),C=S.canonical,names=["appsscript","Code1","Code2","Code3"];
 if(!/^[A-Za-z0-9_-]{1,180}$/.test(writer||"")||!expected||!H(expected.codeSha256)||!H(expected.manifestSha256)||!H(expected.fileSetSha256)||!G(expected.sourceCommit)||io.current()!==true)return null;
 const x=io.getContent(writer);
 if(x?.scriptId!==writer||!Array.isArray(x.files)||x.files.length!==names.length)return null;
 const by=new Map();
 for(const f of x.files){
  if(!f||!names.includes(f.name)||by.has(f.name)||typeof f.source!=="string"||!f.source.length)return null;
  const type=f.name==="appsscript"?"json":"server_js";
  // REST enum is uppercase; Drive import/export JSON uses lowercase.
  if(f.type!==type&&f.type!==type.toUpperCase())return null;
  if(f.source.length>(f.name==="appsscript"?65536:8*1024*1024))return null;
  by.set(f.name,{name:f.name,type,source:f.source});
 }
 const files=names.map(n=>by.get(n)),bodies=[];
 for(let i=1;i<=3;i++){
  const p=files[i].source.indexOf("\n"),header=p<0?"":files[i].source.slice(0,p);
  const m=/^\/\* GENERATED V6 isolated build, source ([a-f0-9]{40})\. Part ([1-3]) of 3\. Do not edit\. \*\/$/.exec(header);
  if(!m||m[1]!==expected.sourceCommit||Number(m[2])!==i)return null;
  bodies.push(files[i].source.slice(p+1));
 }
 const code="/* V6 isolated candidate. No credentials or installed trigger. */\n"+bodies.join("\n\n");
 if(code.length>8*1024*1024)return null;
 let manifest;try{manifest=JSON.parse(files[0].source);}catch(_){return null;}
 if(manifest?.runtimeVersion!=="V8")return null;
 const codeSha256=io.digest(code),manifestSha256=io.digest(C(manifest)),fileSetSha256=io.digest(JSON.stringify(files));
 if(codeSha256!==expected.codeSha256||manifestSha256!==expected.manifestSha256||fileSetSha256!==expected.fileSetSha256||io.current()!==true)return null;
 return {writerId:writer,codeSha256,manifestSha256,fileSetSha256,sourceCommit:expected.sourceCommit,verified:true};
}
function novelV6WorkspaceReadbackScriptSource_(writer,expected,budget,observer){
 if(!observer||typeof observer.current!=="function"||typeof observer.token!=="function")return null;
 const S=NovelV5Store,digest=s=>Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,s,Utilities.Charset.UTF_8).map(x=>(x&255).toString(16).padStart(2,"0")).join("");
 return v6WorkspaceReadbackScriptSource(S,{current:observer.current,digest,getContent:k=>{
  if(observer.current()!==true||!observer.projectApproved?.(k))throw Error("WORKSPACE_SCRIPT_READ_SCOPE");
  const token=observer.token(k);if(typeof token!=="string"||!token||/[\r\n]/.test(token))throw Error("WORKSPACE_SCRIPT_READ_AUTH");
  const r=budget.call("fetch",()=>{if(observer.current()!==true)throw Error("WORKSPACE_SCRIPT_READ_SCOPE");return UrlFetchApp.fetch("https://script.googleapis.com/v1/projects/"+encodeURIComponent(k)+"/content",{method:"get",headers:{Authorization:"Bearer "+token},muteHttpExceptions:true,followRedirects:false});});
  budget.http(r.getResponseCode(),r.getAllHeaders());if(r.getResponseCode()!==200||r.getContent().length>12*1024*1024)throw Error("WORKSPACE_SCRIPT_READBACK");
  return JSON.parse(r.getContentText());
 }},writer,expected);
}
function novelV6WorkspaceReleaseEvidenceReader_(b,budget,authority){
 const S=NovelV5Store,p=PropertiesService.getScriptProperties(),key="NOVEL_V6_WORKSPACE_RELEASE_RECEIPT_INDEX",raw=p.getProperty(key),index=JSON.parse(raw||"null"),writer=ScriptApp.getScriptId(),privateIO=novelV6GasPrivateIO_({read:()=>null},{lock:fn=>fn()},budget);
 const current=()=>authority.held()===true&&authority.runtimeCurrent()===true&&p.getProperty(key)===raw&&b.writerId===writer;
 return createV6WorkspaceReleaseEvidenceReader(S,{...privateIO,held:authority.held,current,index:()=>index,digest:privateIO.digestText,ownerOnly:privateIO.privateOwnerOnly,inspectGate:authority.inspectGate,...(typeof authority.historicalAcceptanceCurrent==="function"?{historicalAcceptanceCurrent:authority.historicalAcceptanceCurrent}:{})},b);
}
// A read-only commitment to the actually configured private receipt index.
// Do not return the property, IDs, tokens or any receipt contents. It does
// not inspect a gate, approve an index or issue a phase grant.
function v6WorkspaceReleaseIndexObservation(S,io,challenge){
 const C=S.canonical,H=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),start=io.now(),writer=io.writer();
 if(!H(challenge)||typeof writer!=="string"||!/^[A-Za-z0-9_-]{1,180}$/.test(writer)||!Number.isSafeInteger(start)||start<0||io.current()!==true)return null;
 function snap(){
  if(io.current()!==true||io.writer()!==writer)return null;
  const principal=io.principal(),raw=io.indexRaw();
  if(!H(principal)||raw!==null&&(typeof raw!=="string"||!raw||raw.length>65536))return null;
  if(raw===null)return {principalSha256:principal,indexPresent:false,indexSha256:null,indexRawSha256:null};
  const index=JSON.parse(raw),{seal,...b}=index||{};
  if(!index||index.schema!==1||index.mode!=="WORKSPACE_RELEASE_RECEIPT_INDEX_V1"||index.writerId!==writer||!H(seal)||seal!==io.digest(C(b)))return null;
  return {principalSha256:principal,indexPresent:true,indexSha256:io.digest(C(index)),indexRawSha256:io.digest(C(["NOVEL_V6_WORKSPACE_RELEASE_RECEIPT_INDEX",raw]))};
 }
 const a=snap(),b=snap(),end=io.now();
 if(!a||!b||C(a)!==C(b)||io.current()!==true||!Number.isSafeInteger(end)||end<start||end-start>120000)return null;
 const body={schema:1,kind:"WORKSPACE_LOCAL_RELEASE_INDEX_OBSERVATION_V1",writerId:writer,challenge,startedAt:start,observedAt:end,...a,gatePassed:false,releaseAuthorized:false};
 return {...body,seal:io.digest(C(body))};
}
function novelV6WorkspaceOwnerReleaseIndexProbe(challenge){
 const S=NovelV5Store,p=PropertiesService.getScriptProperties(),digest=s=>Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,s,Utilities.Charset.UTF_8).map(x=>(x&255).toString(16).padStart(2,"0")).join(""),out=(status,observation=null)=>({status,observation,gatePassed:false,releaseAuthorized:false});
 if(typeof challenge!=="string"||!/^[a-f0-9]{64}$/.test(challenge))return out("WORKSPACE_OWNER_RELEASE_INDEX_REVIEW_REQUIRED");
 const lock=LockService.getScriptLock();if(!lock.tryLock(5000))return out("WORKSPACE_OWNER_RELEASE_INDEX_REVIEW_REQUIRED");
 try{
  const x=v6WorkspaceReleaseIndexObservation(S,{now:()=>Date.now(),writer:()=>ScriptApp.getScriptId(),current:()=>!novelV5ActiveBudget_&&novelV6WorkspaceLocalPauseCurrent_(p,true),principal:()=>{const email=Session.getEffectiveUser().getEmail();return typeof email==="string"&&email.includes("@")?digest(S.canonical(["WORKSPACE_EFFECTIVE_PRINCIPAL_V1",email.trim().toLowerCase()])):null;},indexRaw:()=>p.getProperty("NOVEL_V6_WORKSPACE_RELEASE_RECEIPT_INDEX"),digest},challenge);
  return x?out("WORKSPACE_OWNER_RELEASE_INDEX_COMPONENT",x):out("WORKSPACE_OWNER_RELEASE_INDEX_REVIEW_REQUIRED");
 }catch(_){return out("WORKSPACE_OWNER_RELEASE_INDEX_REVIEW_REQUIRED");}finally{lock.releaseLock();}
}

function testV6WorkspaceReleaseEvidenceReader(S){
 const C=S.canonical,out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},digest=s=>{let h=2166136261;for(const x of s)h=Math.imul(h^x.charCodeAt(0),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8)},encode=s=>Array.from(s).map(x=>x.charCodeAt(0)),db=x=>digest(JSON.stringify(x)),H="a".repeat(64),b={scope:"PRIVATE_ISOLATED",approved:true,writerId:"writer",rootId:"root",folderId:"private",journalFolderId:"journal"},g={writerId:b.writerId,sourceSha256:H,binding:H,policyPin:H,scopeSeal:H,workspaceRootId:"workspace"};
 let live=true,acl=true,inspection=true,stale=false,bindingChecks=0,objects=new Map(),entries={};
 for(const gate of v6WorkspaceReleaseGates()){
  const stable=gate==="W4_ISOLATED_CLOUD"?v6WorkspaceW4ReceiptObservation(S,digest,g,v6WorkspaceW4ReceiptKinds().map(kind=>({kind,sha256:digest(kind)}))):null;
  const receipt={schema:1,kind:"WORKSPACE_RELEASE_GATE_RECEIPT_V1",gate,...g,observationSha256:stable?.observationSha256??digest(gate),artifacts:stable?.artifacts??[{kind:"PROVIDER_RECEIPT",sha256:digest(gate+"artifact")}]},bytes=encode(JSON.stringify(receipt)),sha256=db(bytes),objectId="obj"+objects.size,meta={id:objectId,version:"1",name:"V6_RELEASE_"+gate+"_"+sha256,mime:"application/json",ownedByMe:true,shared:false,trashed:false,parents:[b.folderId],appProperties:{novelV6Writer:b.writerId,novelV6ReleaseReceipt:sha256}};
  objects.set(objectId,{meta,bytes});entries[gate]={objectId,version:"1",sha256,bytes:bytes.length};
 }
 const body={schema:1,mode:"WORKSPACE_RELEASE_RECEIPT_INDEX_V1",ownerApproved:true,folderId:b.folderId,...g,entries},idx={...body,seal:digest(C(body))};
 const io={held:()=>live,current:()=>live,index:()=>idx,checkBinding:()=>{bindingChecks++;return acl;},ownerOnly:()=>acl,digest,digestBytes:db,meta:k=>objects.get(k)?.meta,readPrivate:k=>objects.get(k),inspectGate:(gate,r)=>inspection?{verified:true,gate,observationSha256:stale?H:r.observationSha256,artifacts:r.artifacts}:null};
 const v=createV6WorkspaceReleaseEvidenceReader(S,io,b),gate=v6WorkspaceReleaseGates()[0],p=entries[gate],verify=()=>v.verifyReleaseReceipt(gate,p.sha256,g);
 ok("seven distinct gate receipts independently read and inspected",v6WorkspaceReleaseGates().every(k=>v.verifyReleaseReceipt(k,entries[k].sha256,g)));
 const wa=v6WorkspaceW4ReceiptKinds().map(kind=>({kind,sha256:digest(kind)})),wobs=v6WorkspaceW4ReceiptObservation(S,digest,g,wa),wreceipt={schema:1,kind:"WORKSPACE_RELEASE_GATE_RECEIPT_V1",gate:"W4_ISOLATED_CLOUD",...g,artifacts:wa,observationSha256:wobs.observationSha256};
 ok("W4 stable commitment reproducible across independently reordered artifact observations",v6WorkspaceW4ReceiptCommitmentValid(S,digest,wreceipt,g)&&v6WorkspaceW4ReceiptObservation(S,digest,g,wa.slice().reverse()).observationSha256===wobs.observationSha256);
 ok("W4 exact set refuses missing duplicate or uninspected artifacts",!v6WorkspaceW4ReceiptObservation(S,digest,g,wa.slice(1))&&!v6WorkspaceW4ReceiptObservation(S,digest,g,wa.slice(1).concat(wa[1]))&&!v6WorkspaceW4ReceiptObservation(S,digest,g,wa.slice(1).concat({kind:"UNINSPECTED",sha256:digest("other")})));
 ok("W4 stable commitment refuses changed artifact bytes or foreign owner scope",!v6WorkspaceW4ReceiptCommitmentValid(S,digest,{...wreceipt,artifacts:wa.map((a,i)=>i?a:{...a,sha256:digest("changed")})},g)&&!v6WorkspaceW4ReceiptCommitmentValid(S,digest,wreceipt,{...g,scopeSeal:digest("changed")}));
 ok("W4 receipt refuses a noncanonical artifact order or arbitrary observation hash",!v6WorkspaceW4ReceiptCommitmentValid(S,digest,{...wreceipt,artifacts:wa.slice().reverse()},g)&&!v6WorkspaceW4ReceiptCommitmentValid(S,digest,{...wreceipt,observationSha256:digest("arbitrary")},g));
 // The current installed index is only a private-property commitment.
 let indexRaw=JSON.stringify(idx),indexReads=0,indexMode="",clock=1000;
 const indexIO={now:()=>clock,current:()=>live,writer:()=>g.writerId,principal:()=>H,digest,indexRaw:()=>{indexReads++;return indexMode==="drift"&&indexReads%2===0?null:indexRaw;}};
 const observeIndex=()=>{indexReads=0;return v6WorkspaceReleaseIndexObservation(S,indexIO,H);};
 let indexObserved=observeIndex();
 ok("actual property digest twice, no raw receipt index or authorization",indexReads===2&&indexObserved.indexSha256===digest(C(idx))&&indexObserved.indexRawSha256===digest(C(["NOVEL_V6_WORKSPACE_RELEASE_RECEIPT_INDEX",indexRaw]))&&indexObserved.gatePassed===false&&!C(indexObserved).includes("objectId"));
 indexRaw=null;indexObserved=observeIndex();ok("missing index is explicit and cannot be treated as empty pass",indexObserved.indexPresent===false&&indexObserved.indexSha256===null&&indexObserved.releaseAuthorized===false);
 indexRaw=JSON.stringify(idx);indexMode="drift";ok("index property drift refused",!observeIndex());indexMode="";
 indexRaw=JSON.stringify({...idx,writerId:"foreign"});ok("wrong installed index identity refused",!observeIndex());indexRaw=JSON.stringify(idx);
 live=false;ok("unpaused or revoked local index observation refused",!observeIndex());live=true;

 const receipts=Object.fromEntries(Object.entries(entries).map(([k,v])=>[k,v.sha256]));
 bindingChecks=0;ok("batch verifies all receipts with one opening and closing binding check",v.verifyReleaseReceipts(receipts,g)&&bindingChecks===4);
 let accepted=true,dailyInspections=0,dailyDownloads=0;
 const dailyReader=createV6WorkspaceReleaseEvidenceReader(S,{...io,historicalAcceptanceCurrent:()=>accepted,inspectGate:()=>{dailyInspections++;return null;},readPrivate:k=>{dailyDownloads++;return objects.get(k);}},b);
 ok("activated daily receipt revalidation avoids seven historical replays",dailyReader.verifyReleaseReceipts(receipts,g)&&dailyDownloads===7&&dailyInspections===0);
 accepted=false;ok("missing or revoked activation cannot use daily receipts",!dailyReader.verifyReleaseReceipts(receipts,g));accepted=true;
 acl=false;ok("activated daily path still denies changed ACL",!dailyReader.verifyReleaseReceipts(receipts,g));acl=true;
 objects.get(p.objectId).bytes.push(0);ok("activated daily path still denies changed bytes",!dailyReader.verifyReleaseReceipts(receipts,g));objects.get(p.objectId).bytes.pop();
 ok("daily reader cannot substitute for independent phase verification",!dailyReader.verifyPreactivationReceipts("PRODUCTION_MIGRATION",{W4_ISOLATED_CLOUD:receipts.W4_ISOLATED_CLOUD},g)&&dailyInspections===1);
 const {W4_ISOLATED_CLOUD:omit,...incomplete}=receipts;ok("incomplete batch cannot authorize",!v.verifyReleaseReceipts(incomplete,g));
 const w4={W4_ISOLATED_CLOUD:receipts.W4_ISOLATED_CLOUD},w5={...w4,W5_MIGRATION_READBACK:receipts.W5_MIGRATION_READBACK};
 ok("migration needs only independent W4 predecessor",v.verifyPreactivationReceipts("PRODUCTION_MIGRATION",w4,g));
 ok("reading needs W4 and W5, not its own evidence",v.verifyPreactivationReceipts("PRODUCTION_READING",w5,g));
 ok("phase selection cannot weaken final release",!v.verifyPreactivationReceipts("PRODUCTION_ACTIVATE",w4,g)&&!v.verifyReleaseReceipts(w4,g));
 ok("wrong predecessor set denied",!v.verifyPreactivationReceipts("PRODUCTION_READING",w4,g)&&!v.verifyPreactivationReceipts("PRODUCTION_MIGRATION",w5,g));
 const limited={...body,entries:{W4_ISOLATED_CLOUD:entries.W4_ISOLATED_CLOUD}},limitedIndex={...limited,seal:digest(C(limited))};
 io.index=()=>limitedIndex;
 ok("real partial receipt index works before downstream receipts exist",v.verifyPreactivationReceipts("PRODUCTION_MIGRATION",w4,g)&&!v.verifyReleaseReceipt(gate,p.sha256,g)&&!v.verifyReleaseReceipts(w4,g));
 inspection=false;ok("partial receipt index still requires independent readback",!v.verifyPreactivationReceipts("PRODUCTION_MIGRATION",w4,g));inspection=true;io.index=()=>idx;
 objects.get(p.objectId).bytes.push(0);ok("batch detects changed receipt bytes",!v.verifyReleaseReceipts(receipts,g));objects.get(p.objectId).bytes.pop();
 inspection=false;ok("sealed receipt without independent inspection cannot authorize",!verify());inspection=true;
 stale=true;ok("independently observed digest must match",!verify());stale=false;
 acl=false;ok("private receipt ACL mandatory",!verify());acl=true;
 const x=objects.get(p.objectId);x.bytes.push(0);ok("actual receipt bytes verified",!verify());x.bytes.pop();
 x.meta.version="2";ok("receipt version drift blocked",!verify());x.meta.version="1";
 ok("another gate digest cannot be substituted",!v.verifyReleaseReceipt(gate,entries.W5_MIGRATION_READBACK.sha256,g));
 ok("release source drift blocked",!v.verifyReleaseReceipt(gate,p.sha256,{...g,sourceSha256:digest("other")}));
 live=false;ok("revoked release evidence read blocked",!verify());live=true;
 const originalMeta=io.meta,originalRead=io.readPrivate,originalInspect=io.inspectGate;
 let downloads=0,inspections=0,metadataReads=0;
 io.readPrivate=k=>{downloads++;return originalRead(k);};
 io.inspectGate=(...args)=>{inspections++;return originalInspect(...args);};
 io.meta=k=>{metadataReads++;const m=originalMeta(k);live=false;return m;};
 ok("revocation during metadata stops before private download",!verify()&&downloads===0&&inspections===0);
 live=true;io.meta=originalMeta;
 io.readPrivate=k=>{downloads++;const row=originalRead(k);live=false;return row;};
 ok("revocation during download stops before independent inspector",!verify()&&downloads===1&&inspections===0);
 live=true;io.readPrivate=originalRead;
 io.meta=k=>{metadataReads++;return originalMeta(k);};metadataReads=0;
 io.inspectGate=(...args)=>{inspections++;const result=originalInspect(...args);live=false;return result;};
 ok("revocation during inspector stops before closing provider reads",!verify()&&metadataReads===1);
 live=true;io.meta=originalMeta;io.inspectGate=originalInspect;
 downloads=0;io.readPrivate=k=>{downloads++;return originalRead(k);};
 io.ownerOnly=()=>{p.version="2";return true;};
 ok("in-place index drift during ACL check stops before download",!verify()&&downloads===0);
 p.version="1";io.ownerOnly=()=>acl;io.readPrivate=originalRead;

 const manifest={runtimeVersion:"V8",oauthScopes:["private"]},sourceCommit="a".repeat(40),bodies=["function fixture(){}","// part two","// part three"],code="/* V6 isolated candidate. No credentials or installed trigger. */\n"+bodies.join("\n\n"),packed=[{name:"appsscript",type:"json",source:JSON.stringify(manifest)},...bodies.map((s,i)=>({name:"Code"+(i+1),type:"server_js",source:"/* GENERATED V6 isolated build, source "+sourceCommit+". Part "+(i+1)+" of 3. Do not edit. */\n"+s}))],expected={codeSha256:digest(code),manifestSha256:digest(C(manifest)),fileSetSha256:digest(JSON.stringify(packed)),sourceCommit};
 let files=packed.map(f=>({...f,type:f.type.toUpperCase()})).reverse(),scriptId="writer";
 const source=()=>v6WorkspaceReadbackScriptSource(S,{current:()=>live,digest,getContent:()=>({scriptId,files})},"writer",expected);
 ok("actual split Code1/2/3 plus normalized manifest readback",source()?.verified===true);
 const saved=files[0].source;files[0].source+=" ";ok("source byte drift blocked",!source());files[0].source=saved;
 files[0].source=saved.replace(sourceCommit,"b".repeat(40));ok("generated source commit header bound",!source());files[0].source=saved;
 files.push({name:"extra",type:"SERVER_JS",source:""});ok("extra executable rejected",!source());files.pop();
 const originalName=files[0].name;files[0].name=files[1].name;ok("duplicate part rejected",!source());files[0].name=originalName;
 scriptId="other";ok("different script cannot pass",!source());scriptId="writer";
 files=packed.map(f=>({...f}));ok("lowercase import representation normalizes identically",source()?.verified===true);
 files[0].source=JSON.stringify({...manifest,oauthScopes:["expanded"]});ok("manifest scope drift blocked",!source());
 files=packed.map(f=>({...f}));files[0].source=JSON.stringify(manifest,null,2);ok("manifest exact file set must match even when canonical manifest matches",!source());
 files=[{name:"Code",type:"SERVER_JS",source:code},{name:"appsscript",type:"JSON",source:JSON.stringify(manifest)}];ok("monolithic legacy layout cannot pass current split package verification",!source());
 return out;
}

/* Current release verification is separate from historical acceptance.
 * Local project triggers prove only the current user/project roster.
 * Require a complete independent observer roster for all legacy writers,
 * with fresh stop/drain observations. Never infer it from local absence.
 */

// Independent read-only REST observation. The generator is shared by GAS
// and owner-side Node, so both use exactly the same bounded request set.
// It does NOT claim trigger enumeration, principal identity or pending
// preservation: Google exposes no cross-project ScriptProperties/trigger API.
// Same complete file-set digest for actual Script REST content and a
// private source-backup readback. Only the explicitly declared backup
// encoding may normalize the lower-case import representation.
function v6WorkspaceProjectSourceDigest(S,io,writer,q,backup=false){
 const C=S.canonical,H=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
 if(typeof writer!=="string"||!/^[A-Za-z0-9_-]{1,180}$/.test(writer)||!q||q.scriptId!==writer||!Array.isArray(q.files)||!q.files.length||q.files.length>128)throw Error("WORKSPACE_OBSERVER_CONTENT");
 const names=new Set(),files=[];
 for(const f of q.files){
  const type=backup&&typeof f?.type==="string"?f.type.toUpperCase():f?.type;
  if(!f||typeof f.name!=="string"||!f.name||f.name.length>180||names.has(f.name)||typeof f.source!=="string"||f.source.length>8*1024*1024||!["JSON","SERVER_JS","HTML"].includes(type))throw Error("WORKSPACE_OBSERVER_FILE");
  names.add(f.name);files.push({name:f.name,type,source:f.source});
 }
 files.sort((a,b)=>a.name<b.name?-1:a.name>b.name?1:0);
 if(files.reduce((n,f)=>n+f.source.length,0)>12*1024*1024||files.filter(f=>f.name==="appsscript"&&f.type==="JSON").length!==1)throw Error("WORKSPACE_OBSERVER_MANIFEST");
 const sha256=io.digest(C(files));if(!H(sha256))throw Error("WORKSPACE_OBSERVER_DIGEST");
 return {sha256,fileCount:files.length};
}

function* v6WorkspaceProjectObservation(S,io,writer){
 const C=S.canonical,id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),H=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),started=io.now();
 if(!id(writer)||!Number.isSafeInteger(started)||started<0||io.current()!==true)throw Error("WORKSPACE_OBSERVER_SCOPE");
 const root="/v1/projects/"+encodeURIComponent(writer),active=["PROCESS_STATUS_UNSPECIFIED","RUNNING","PAUSED","UNKNOWN","DELAYED"],terminal=["COMPLETED","CANCELED","FAILED","TIMED_OUT"];
 const check=()=>{const now=io.now();if(io.current()!==true||!Number.isSafeInteger(now)||now<started||now-started>120000)throw Error("WORKSPACE_OBSERVER_EXPIRED");return now;};
 function* get(path,query={}){
  check();const q=yield {method:"GET",path,query};
  check();if(!q||typeof q!=="object"||Array.isArray(q))throw Error("WORKSPACE_OBSERVER_RESPONSE");return q;
 }
 function* pages(path,query,key){
  let token=null,seen=new Set(),rows=[];
  for(let i=0;i<20;i++){
   const q=yield* get(path,{...query,pageSize:50,...(token?{pageToken:token}:{})});
   // protobuf JSON may omit an empty repeated field; an error envelope is
   // never an empty list. An omitted list with a next token is also invalid.
   if(q.error||Object.keys(q).some(k=>k!==key&&k!=="nextPageToken")||q[key]!==undefined&&!Array.isArray(q[key])||q[key]===undefined&&q.nextPageToken)throw Error("WORKSPACE_OBSERVER_PAGE");
   rows.push(...(q[key]||[]));if(rows.length>1000)throw Error("WORKSPACE_OBSERVER_PAGE_LIMIT");
   token=q.nextPageToken;
   if(token===undefined||token==="")return rows;
   if(typeof token!=="string"||token.length>4096||seen.has(token))throw Error("WORKSPACE_OBSERVER_PAGE_TOKEN");seen.add(token);
  }
  throw Error("WORKSPACE_OBSERVER_PAGE_LIMIT");
 }
 function* source(){
  const q=yield* get(root+"/content");
  return v6WorkspaceProjectSourceDigest(S,io,writer,q).sha256;
 }
 function* deployments(){
  const rows=yield* pages(root+"/deployments",{},"deployments"),seen=new Set(),out=[];
  for(const d of rows){
   if(!id(d?.deploymentId)||seen.has(d.deploymentId)||d.deploymentConfig?.scriptId!==writer||!Array.isArray(d.entryPoints||[])||!Number.isSafeInteger(d.deploymentConfig.versionNumber??0)|| (d.deploymentConfig.versionNumber??0)<0)throw Error("WORKSPACE_OBSERVER_DEPLOYMENT");
   seen.add(d.deploymentId);out.push({deploymentId:d.deploymentId,versionNumber:d.deploymentConfig.versionNumber??0,entryPoints:d.entryPoints||[]});
  }
  return out.sort((a,b)=>a.deploymentId<b.deploymentId?-1:a.deploymentId>b.deploymentId?1:0);
 }
 function* processes(){
  // No start/end time or function-name filter: delayed or paused invocations
  // may be old or use a handler not anticipated by the owner.
  const rows=yield* pages("/v1/processes:listScriptProcesses",{scriptId:writer,"scriptProcessFilter.statuses":active},"processes");
  for(const p of rows)if(!p||typeof p!=="object"||(!active.includes(p.processStatus)&&!terminal.includes(p.processStatus))||typeof p.functionName!=="string"||!p.functionName)throw Error("WORKSPACE_OBSERVER_PROCESS");
  // Even an unexpected terminal result is a filter/observation anomaly; hold.
  if(rows.some(p=>terminal.includes(p.processStatus)))throw Error("WORKSPACE_OBSERVER_PROCESS_FILTER");
  return rows.length;
 }
 const p=yield* get(root);
 if(p.scriptId!==writer||typeof p.title!=="string"||!p.title)throw Error("WORKSPACE_OBSERVER_PROJECT");
 const s1=yield* source(),d1=yield* deployments(),n1=yield* processes(),s2=yield* source(),d2=yield* deployments(),n2=yield* processes(),observedAt=check();
 if(s1!==s2||C(d1)!==C(d2))throw Error("WORKSPACE_OBSERVER_PROJECT_CHANGED");
 const versioned=d2.filter(x=>x.versionNumber>0).length,entryPoints=d2.reduce((n,x)=>n+x.entryPoints.length,0);
 const body={schema:1,kind:"WORKSPACE_REST_PROJECT_OBSERVATION_V1",writerId:writer,startedAt:started,observedAt,sourceSha256:s2,deploymentSha256:io.digest(C(d2)),versionedDeployments:versioned,entryPoints,nonterminalProcesses:Math.max(n1,n2),processReadPasses:2};
 return {...body,seal:io.digest(C(body)),triggerCoverage:"NOT_OBSERVED",principalCoverage:"NOT_OBSERVED",pendingPreservation:"NOT_OBSERVED",releaseAuthorized:false};
}
function v6WorkspaceRunProjectObservation(S,io,writer){
 const gen=v6WorkspaceProjectObservation(S,io,writer);let r=gen.next();
 while(!r.done)r=gen.next(io.get(r.value));return r.value;
}
// Only existing independently authorized observer token; no new runtime OAuth,
// no mutation, redirect, or URL supplied by an external response.
function novelV6WorkspaceObserveProject_(writer,budget,observer){
 if(!observer||typeof observer.current!=="function"||typeof observer.projectApproved!=="function"||typeof observer.token!=="function")return null;
 const S=NovelV5Store,digest=s=>Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,s,Utilities.Charset.UTF_8).map(x=>(x&255).toString(16).padStart(2,"0")).join(""),current=()=>observer.current()===true&&observer.projectApproved(writer)===true;
 try{return v6WorkspaceRunProjectObservation(S,{now:()=>Date.now(),digest,current,get:req=>{
  if(!current()||req.method!=="GET")throw Error("WORKSPACE_OBSERVER_SCOPE");
  const token=observer.token(writer);if(typeof token!=="string"||!token||/[\r\n]/.test(token))throw Error("WORKSPACE_OBSERVER_AUTH");
  const q=Object.entries(req.query).flatMap(([k,v])=>(Array.isArray(v)?v:[v]).map(x=>encodeURIComponent(k)+"="+encodeURIComponent(String(x)))).join("&");
  const r=budget.call("fetch",()=>{if(!current())throw Error("WORKSPACE_OBSERVER_SCOPE");return UrlFetchApp.fetch("https://script.googleapis.com"+req.path+(q?"?"+q:""),{method:"get",headers:{Authorization:"Bearer "+token},muteHttpExceptions:true,followRedirects:false});});
  budget.http(r.getResponseCode(),r.getAllHeaders());
  if(r.getResponseCode()!==200||r.getContent().length>20*1024*1024)throw Error("WORKSPACE_OBSERVER_HTTP");
  return JSON.parse(r.getContentText());
 }},writer);}catch(e){if(e?.v5Deferred)throw e;return null;}
}
// One shared canonical retirement source for owner preparation and the
// runtime read-only drift component. A source hash from an arbitrary roster
// is insufficient: it must equal the complete fixed inert file set.
function v6WorkspaceLegacyRetirementFiles(){
 const handlers=["fullNovelSyncNow","syncQuick","syncHourly","syncNovelBothWays"];
 // This is literal source data for a separately approved old project, not
 // a V6 runtime handler. Keep the emitted bytes identical to the candidate.
 const source=["// Novel Sync retired: no service calls, no resume function.",...handlers.map(h=>"function "+h+'(){return "NOVEL_LEGACY_RETIRED";}'),""].join("\n");
 return [
  {name:"appsscript",type:"JSON",source:JSON.stringify({timeZone:"Asia/Taipei",runtimeVersion:"V8",exceptionLogging:"STACKDRIVER"})},
  {name:"Retired",type:"SERVER_JS",source}
 ];
}

function v6WorkspaceRetiredSourceComponent(S,io,writer,remote){
 const C=S.canonical,H=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),now=io.now(),fresh=t=>Number.isSafeInteger(t)&&t>=0&&t<=now&&now-t<=120000;
 if(io.current()!==true||!Number.isSafeInteger(now)||now<0||!remote||typeof writer!=="string"||!/^[A-Za-z0-9_-]{1,180}$/.test(writer))return null;
 const {seal,triggerCoverage,principalCoverage,pendingPreservation,releaseAuthorized,...body}=remote;
 if(!H(seal)||seal!==io.digest(C(body))||body.schema!==1||body.kind!=="WORKSPACE_REST_PROJECT_OBSERVATION_V1"||body.writerId!==writer||!fresh(body.startedAt)||!fresh(body.observedAt)||body.observedAt<body.startedAt||!H(body.deploymentSha256)||body.processReadPasses!==2||body.nonterminalProcesses!==0||body.versionedDeployments!==0||body.entryPoints!==0||triggerCoverage!=="NOT_OBSERVED"||principalCoverage!=="NOT_OBSERVED"||pendingPreservation!=="NOT_OBSERVED"||releaseAuthorized!==false)return null;
 const expected=v6WorkspaceProjectSourceDigest(S,io,writer,{scriptId:writer,files:v6WorkspaceLegacyRetirementFiles()}).sha256;
 if(body.sourceSha256!==expected||io.current()!==true)return null;
 return {schema:1,kind:"WORKSPACE_RETIRED_SOURCE_DRIFT_COMPONENT_V1",writerId:writer,retiredSourceSha256:expected,projectObservationSeal:seal,observedAt:body.observedAt,retiredSourceVerified:true,versionedDeployments:0,entryPoints:0,nonterminalProcesses:0,triggerCoverage:"NOT_OBSERVED",principalCoverage:"NOT_OBSERVED",statePreservationVerified:false,gatePassed:false,releaseAuthorized:false};
}
// Uses only the already approved independent GET transport, no scripts.run
// in a retired project. This component never grants writer/phase authority.
function novelV6WorkspaceRetiredSourceDrift_(writer,budget,observer){
 if(!observer||typeof observer.current!=="function"||observer.current()!==true||observer.projectApproved?.(writer)!==true)return null;
 const S=NovelV5Store,digest=s=>Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,s,Utilities.Charset.UTF_8).map(x=>(x&255).toString(16).padStart(2,"0")).join(""),current=()=>observer.current()===true&&observer.projectApproved(writer)===true;
 const remote=novelV6WorkspaceObserveProject_(writer,budget,observer);
 return v6WorkspaceRetiredSourceComponent(S,{digest,now:()=>Date.now(),current},writer,remote);
}

function testV6WorkspaceProjectObservation(S){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},digest=s=>{let h=2166136261;for(const x of s)h=Math.imul(h^x.charCodeAt(0),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8)},fails=f=>{try{f();return false;}catch(_){return true;}};
 let now=1000,enabled=true,mode="",reads=[],count=0;
 const io={now:()=>now,current:()=>enabled,digest,get:r=>{
  reads.push(r);if(mode==="revoke")enabled=false;if(mode==="expire")now+=120001;
  if(r.path==="/v1/projects/old")return {scriptId:mode==="foreign"?"other":"old",title:"fixture"};
  if(r.path.endsWith("/content"))return {scriptId:"old",files:["retired","retired-active","retired-deployed"].includes(mode)?v6WorkspaceLegacyRetirementFiles():[{name:"appsscript",type:"JSON",source:"{}"},{name:"Code",type:"SERVER_JS",source:mode==="source"&&++count>1?"changed":"old"}]};
  if(r.path.endsWith("/deployments"))return ["deployed","retired-deployed"].includes(mode)?{deployments:[{deploymentId:"dep",deploymentConfig:{scriptId:"old",versionNumber:1},entryPoints:[{entryPointType:"WEB_APP"}]}]}:{};
  if(mode==="error")return {error:{code:403}};
  if(mode==="loop")return {processes:[],nextPageToken:"repeat"};
  if(mode==="malformed")return {nextPageToken:"x"};
  if(mode==="terminal")return {processes:[{functionName:"f",processStatus:"COMPLETED"}]};
  if(mode==="missing")return {processes:[{functionName:"f"}]};
  if(mode==="retired-active")return {processes:[{functionName:"syncQuick",processStatus:"RUNNING"}]};
  if(mode==="active"&&!r.query.pageToken)return {processes:[],nextPageToken:"page2"};
  if(mode==="active")return {processes:[{functionName:"unlisted",processStatus:"DELAYED"}]};
  return {};
 }},run=()=>{reads=[];count=0;return v6WorkspaceRunProjectObservation(S,io,"old");};
 let v=run();ok("two complete REST reads but no fabricated trigger/principal or preservation proof",v.nonterminalProcesses===0&&v.processReadPasses===2&&v.releaseAuthorized===false&&v.triggerCoverage==="NOT_OBSERVED"&&v.principalCoverage==="NOT_OBSERVED"&&v.pendingPreservation==="NOT_OBSERVED");
 ok("only bounded GET and all nonterminal statuses without time or function filter",reads.every(x=>x.method==="GET")&&reads.filter(x=>x.path.includes("processes:")).every(x=>Object.keys(x.query).sort().join(",")==="pageSize,scriptId,scriptProcessFilter.statuses"&&x.query["scriptProcessFilter.statuses"].join(",")==="PROCESS_STATUS_UNSPECIFIED,RUNNING,PAUSED,UNKNOWN,DELAYED"));
 mode="active";v=run();ok("active delayed unlisted handler on second page is counted",v.nonterminalProcesses===1&&reads.filter(x=>x.query.pageToken==="page2").length===2);
 mode="deployed";v=run();ok("versioned deployment and exposed entrypoint cannot disappear into HEAD",v.versionedDeployments===1&&v.entryPoints===1);
 for(const m of ["foreign","source","loop","malformed","terminal","missing","error"]){mode=m;ok("reject "+m,fails(run));}
 mode="revoke";ok("mid-request revocation holds",fails(run));enabled=true;
 mode="expire";ok("overall 120 second bound",fails(run));
 const raw={scriptId:"old",files:[{name:"appsscript",type:"JSON",source:"{}"},{name:"Code",type:"SERVER_JS",source:"old"}]},backup={scriptId:"old",files:raw.files.slice().reverse().map(f=>({...f,type:f.type.toLowerCase()}))};
 const source=v6WorkspaceProjectSourceDigest(S,{digest},"old",raw);
 ok("backup uses same complete source hash despite imported type casing and order",v6WorkspaceProjectSourceDigest(S,{digest},"old",backup,true).sha256===source.sha256&&source.fileCount===2);
 ok("strict live REST still rejects lower-case file type",fails(()=>v6WorkspaceProjectSourceDigest(S,{digest},"old",backup)));
 ok("missing or added helper changes backup source commitment",v6WorkspaceProjectSourceDigest(S,{digest},"old",{...raw,files:raw.files.slice(0,1)},true).sha256!==source.sha256&&v6WorkspaceProjectSourceDigest(S,{digest},"old",{...raw,files:raw.files.concat({name:"Helper",type:"SERVER_JS",source:"// helper"})},true).sha256!==source.sha256);
 ok("duplicate backup files and wrong project rejected",fails(()=>v6WorkspaceProjectSourceDigest(S,{digest},"old",{...raw,files:[...raw.files,raw.files[1]]},true))&&fails(()=>v6WorkspaceProjectSourceDigest(S,{digest},"foreign",raw,true)));
 const component=(r,w="old")=>v6WorkspaceRetiredSourceComponent(S,io,w,r);
 now=1000;mode="";ok("old active code cannot satisfy fixed retired source digest",!component(run()));
 mode="retired";const retired=run(),z=component(retired);
 ok("actual two-pass GET proves exact inert source without cross-project execution or preservation claim",z?.retiredSourceVerified===true&&z.triggerCoverage==="NOT_OBSERVED"&&z.principalCoverage==="NOT_OBSERVED"&&!z.statePreservationVerified&&!z.gatePassed&&!z.releaseAuthorized&&reads.every(x=>x.method==="GET"));
 ok("canonical retired source has only two files and four inert handlers",v6WorkspaceLegacyRetirementFiles().length===2&&new Function(v6WorkspaceLegacyRetirementFiles()[1].source+";return [fullNovelSyncNow(),syncQuick(),syncHourly(),syncNovelBothWays()];")().every(x=>x==="NOVEL_LEGACY_RETIRED"));
 for(const m of ["retired-active","retired-deployed"]){mode=m;ok("retired code still holds "+m,!component(run()));}
 ok("foreign writer and tampered observation rejected",!component(retired,"foreign")&&!component({...retired,sourceSha256:"c".repeat(64)}));
 const {seal:rs,triggerCoverage:tc,principalCoverage:pc,pendingPreservation:pp,releaseAuthorized:ra,...rb}=retired;
 const altered={...rb,sourceSha256:source.sha256};ok("resealed non-retired source not accepted",!component({...altered,seal:digest(S.canonical(altered)),triggerCoverage:tc,principalCoverage:pc,pendingPreservation:pp,releaseAuthorized:ra}));
 enabled=false;ok("revoked observer denies cached proof",!component(retired));enabled=true;now+=120001;ok("expired observation cannot act as current drift proof",!component(retired));
 return out;
}


// The principal probe must execute in the actual project and principal.
// It never exposes property values or asserts that a pending queue is safe.
function v6WorkspacePrincipalObservation(S,io,writer,challenge){
 const C=S.canonical,H=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),started=io.now();
 if(!id(writer)||!H(challenge)||io.writerId()!==writer||io.current()!==true||!Number.isSafeInteger(started)||started<0)return null;
 return io.lock(()=>{
  if(io.current()!==true||io.writerId()!==writer)return null;
  const email=io.principal();if(typeof email!=="string"||!email.trim()||!email.includes("@"))return null;
  const principalSha256=io.digest(C(["WORKSPACE_EFFECTIVE_PRINCIPAL_V1",email.trim().toLowerCase()]));
  function snapshot(){
   const triggers=io.triggers();
   if(!Array.isArray(triggers)||triggers.length>128||triggers.some(t=>!id(t?.id)||typeof t.handler!=="string"||!t.handler||typeof t.clock!=="boolean")||new Set(triggers.map(t=>t.id)).size!==triggers.length)throw Error("WORKSPACE_PRINCIPAL_TRIGGERS");
   const script=io.scriptProperties(),user=io.userProperties();
   if(!script||!user||Array.isArray(script)||Array.isArray(user)||[script,user].some(x=>typeof x!=="object"||Object.values(x).some(v=>typeof v!=="string")))throw Error("WORKSPACE_PRINCIPAL_STATE");
   const valueHash=k=>Object.prototype.hasOwnProperty.call(script,k)?io.digest(C([k,script[k]])):null;
   const legacyControls={v3StatePointerSha256:valueHash("NOVEL_SYNC_STATE_ID"),v3Runtime:valueHash("NOVEL_V3_RUNTIME_ENABLED"),v3ReverseMappingsSha256:valueHash("NOVEL_REVERSE_MAPPINGS"),v3ReverseRootsSha256:valueHash("NOVEL_REVERSE_ROOTS"),fullDeltaPointerSha256:valueHash("NOVEL_FULL_DELTA_V1")};
   return {triggers:triggers.map(t=>({id:t.id,handler:t.handler,clock:t.clock})).sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0),scriptPropertiesSha256:io.digest(C(script)),userPropertiesSha256:io.digest(C(user)),legacyControls};
  }
  const a=snapshot(),b=snapshot(),observedAt=io.now();
  if(C(a)!==C(b)||io.principal()!==email||io.writerId()!==writer||io.current()!==true||!Number.isSafeInteger(observedAt)||observedAt<started||observedAt-started>120000)return null;
  const body={schema:1,kind:"WORKSPACE_LOCAL_PRINCIPAL_OBSERVATION_V1",writerId:writer,principalSha256,challenge,startedAt:started,observedAt,...a};
  return {...body,seal:io.digest(C(body)),coverage:"CURRENT_PROJECT_AND_PRINCIPAL_ONLY",pendingPreservation:"NOT_OBSERVED",releaseAuthorized:false};
 });
}
// No installation, no trigger mutation and no OAuth scope expansion. If
// identity is unavailable under the granted account scopes this returns null.
function novelV6WorkspacePrincipalObservation_(challenge,authorityHeld=null){
 const S=NovelV5Store,writer=ScriptApp.getScriptId(),p=PropertiesService.getScriptProperties(),u=PropertiesService.getUserProperties(),digest=s=>Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,s,Utilities.Charset.UTF_8).map(x=>(x&255).toString(16).padStart(2,"0")).join("");
 try{return v6WorkspacePrincipalObservation(S,{writerId:()=>ScriptApp.getScriptId(),now:()=>Date.now(),current:()=>authorityHeld===null||typeof authorityHeld==="function"&&authorityHeld()===true,digest,principal:()=>Session.getEffectiveUser().getEmail(),triggers:()=>v6RuntimeClockTriggers66(),scriptProperties:()=>p.getProperties(),userProperties:()=>u.getProperties(),lock:fn=>{if(authorityHeld!==null)return typeof authorityHeld==="function"&&authorityHeld()===true?fn():null;const l=LockService.getScriptLock();if(!l.tryLock(5000))return null;try{return fn();}finally{l.releaseLock();}}},writer,challenge);}catch(_){return null;}
}
// Read-only entrypoint for an explicitly scoped owner executable.
// It cannot observe another project or another effective principal.
// No setup, property writes, trigger mutation, or permission issuance.
function novelV6WorkspaceOwnerPrincipalProbe(challenge){
 if(typeof challenge!=="string"||!/^[a-f0-9]{64}$/.test(challenge))return {status:"WORKSPACE_OWNER_PRINCIPAL_REVIEW",releaseAuthorized:false,gatePassed:false};
 const observation=novelV6WorkspacePrincipalObservation_(challenge);
 return observation?{status:"WORKSPACE_OWNER_PRINCIPAL_COMPONENT",observation,releaseAuthorized:false,gatePassed:false}:{status:"WORKSPACE_OWNER_PRINCIPAL_REVIEW",releaseAuthorized:false,gatePassed:false};
}
// Compose independent raw observations for a finite, owner-approved roster.
// readPrincipal must be a trusted live provider, not an arbitrary uploaded
// assertion; inspectPreservation must independently read the actual legacy
// queue, original versions and backup. No generic fallback to flags.

// Source-specific legacy preservation census. It is deliberately conservative:
// checkpointed/held/staged markers are not proof that the live original is
// preserved. All tracked IDs are included; unresolved discovery is explicit.
// These are private components, never a W4/W5 gate receipt.
function v6WorkspaceLegacyStateCensus(S,io,kind,state){
 const C=S.canonical,id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),G=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x),H=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),record=x=>!!x&&typeof x==="object"&&!Array.isArray(x),rows=new Map(),holds=new Set();
 const add=(key,reason,version=null)=>{if(!id(key))throw Error("LEGACY_STATE_ID");if(version!==null&&(typeof version!=="string"||!/^[0-9]{1,40}$/.test(version)))throw Error("LEGACY_STATE_VERSION");let x=rows.get(key);if(!x){x={id:key,reasons:[],recordedVersions:[]};rows.set(key,x);}if(!x.reasons.includes(reason))x.reasons.push(reason);if(version!==null&&!x.recordedVersions.includes(version))x.recordedVersions.push(version);};
 const map=(s,k)=>{if(!record(s[k])||Object.keys(s[k]).length>100000)throw Error("LEGACY_STATE_MAP_"+k);return Object.entries(s[k]);};
 if(!record(state))throw Error("LEGACY_STATE_SCHEMA");
 if(kind==="V3"){
  if(state.schema!==1||state.repo!=="Secileya/Novel")throw Error("LEGACY_V3_SCHEMA");
  for(const [p,x] of map(state,"files")){if(!p||!record(x)||!G(x.gitSha))throw Error("LEGACY_V3_MAPPING");add(x.id,"MAPPED_ORIGINAL");}
  for(const [k,x] of map(state,"watch")){if(!record(x))throw Error("LEGACY_V3_WATCH");add(k,"WATCH",x.version==null?null:String(x.version));if(x.seeded||x.dirty||x.heldSha||x.lastStagedSha&&!(x.lastReview?.main===true))add(k,"WATCH_PENDING");if(x.missing)add(k,"MISSING_REVIEW");}
  for(const [k,x] of map(state,"reversePending")){if(x!==true)throw Error("LEGACY_V3_PENDING");add(k,"REVERSE_PENDING");}
  for(const [k,x] of map(state,"candidates")){if(!record(x)||x.id!==undefined&&x.id!==k)throw Error("LEGACY_V3_CANDIDATE");add(k,"CANDIDATE",x.version==null?null:String(x.version));if(x.awaitingReadback)add(k,"AWAITING_READBACK");}
  for(const [k,x] of map(state,"routes")){if(!record(x))throw Error("LEGACY_V3_ROUTE");add(k,"REVERSE_ROUTE");}
  const pathIds=new Map(),link=(p,k)=>{if(typeof p!=="string"||!p||!id(k))return;if(!pathIds.has(p))pathIds.set(p,new Set());pathIds.get(p).add(k);};
  for(const [p,x] of Object.entries(state.files))link(p,x.id);
  for(const [k,x] of Object.entries(state.watch))link(x.path,k);
  for(const [k,x] of Object.entries(state.candidates))link(x.path,k);
  for(const [k,x] of map(state,"errors")){
   if(k.startsWith("git:")&&record(x)&&typeof x.path==="string"&&k==="git:"+x.path){
    const matches=pathIds.get(x.path);
    if(!matches?.size){holds.add("UNRESOLVED_ERROR");continue;}
    for(const k of matches)add(k,"GIT_PATH_ERROR");
    holds.add("GIT_PATH_READBACK_REQUIRED");
    if(matches.size>1)holds.add("GIT_PATH_MULTIPLE_ORIGINALS_REVIEW");
   }else if(k.startsWith("drive:")&&id(k.slice(6))&&(!record(x)||x.id===undefined||x.id===k.slice(6)))add(k.slice(6),"DRIVE_ERROR");
   else if(record(x)&&id(x.id))add(x.id,"DISCOVERY_ERROR");else holds.add("UNRESOLVED_ERROR");
  }
  if(!record(state.discovery)||!Array.isArray(state.discovery.queue))throw Error("LEGACY_V3_DISCOVERY");
  if(state.discovery.complete!==true||state.discovery.queue.length||state.discovery.items?.length)holds.add("DISCOVERY_INCOMPLETE");
  if(state.lastRun?.status==="RUNNING")holds.add("CHECKPOINT_RUNNING");
 }else if(kind==="ONE_WAY_MIRROR"){
  if(state.schema!==1)throw Error("LEGACY_MIRROR_SCHEMA");
  for(const [p,x] of map(state,"files")){
   if(!p||!record(x)||!["CURRENT","ARCHIVED","SYNC_FAILED"].includes(x.status))throw Error("LEGACY_MIRROR_MAPPING");
   if(x.driveId)add(x.driveId,"MIRROR_OBJECT");else holds.add("MIRROR_OBJECT_UNRESOLVED");
   if(x.status!=="CURRENT"){if(x.driveId)add(x.driveId,"MIRROR_PENDING");holds.add("MIRROR_HISTORY_OR_PENDING_REVIEW");}
  }
  for(const k of ["quickLanePendingPaths","quickLaneDeferredLargePaths"]){if(state[k]!==undefined&&!Array.isArray(state[k]))throw Error("LEGACY_MIRROR_QUEUE");if(state[k]?.length)holds.add("MIRROR_QUEUE_PENDING");}
  if(state.pending!==undefined&&(!Number.isSafeInteger(state.pending)||state.pending<0))throw Error("LEGACY_MIRROR_PENDING");if(state.pending>0)holds.add("MIRROR_QUEUE_PENDING");
 }else if(kind==="FULL_DELTA"){
  if(!G(state.complete)||!Object.prototype.hasOwnProperty.call(state,"pending"))throw Error("LEGACY_DELTA_POINTER");
  if(state.pending!==null){const p=state.pending;if(!record(p)||!G(p.head)||!id(p.folder)||!id(p.plan)||!H(p.planHash)||!Number.isSafeInteger(p.cursor)||p.cursor<0)throw Error("LEGACY_DELTA_PENDING");add(p.plan,"DELTA_IMMUTABLE_PLAN");holds.add("DELTA_RECEIPTS_AND_RAW_TREE_REVIEW");}
  // Even a completed cursor does not independently verify the historical chain.
  holds.add("DELTA_HISTORY_CHAIN_REVIEW");
 }else throw Error("LEGACY_STATE_KIND");
 const objects=[...rows.values()].sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0).map(x=>({...x,reasons:x.reasons.sort(),recordedVersions:x.recordedVersions.sort()}));
 return {schema:1,kind,stateSha256:io.digest(C(state)),objects,holds:[...holds].sort(),pendingUnpreserved:null,gatePassed:false};
}
// Stable actual bytes and metadata. Scope is explicit; file discovery by name
// is never authority. Hash the bytes (not a JSON reserialization) as well as
// the parsed checkpoint. Source and backup must be independently read.
function v6WorkspaceLegacyStateReadback(S,io,spec){
 const C=S.canonical,id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),H=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),start=io.now();
 if(!spec||!["V3","ONE_WAY_MIRROR"].includes(spec.kind)||!id(spec.id)||!id(spec.parentId)||!H(spec.bytesSha256)||spec.id===spec.parentId||!io.current()||!Number.isSafeInteger(start)||start<0)return null;
 const pin=C(spec),current=()=>io.current()===true&&C(spec)===pin&&io.now()>=start&&io.now()-start<=120000;
 const exact=m=>m?.id===spec.id&&m.trashed===false&&m.ownedByMe===true&&m.shared===false&&!m.driveId&&Array.isArray(m.parents)&&C(m.parents)===C([spec.parentId])&&["application/json","text/plain"].includes(m.mime)&&typeof m.version==="string"&&/^[0-9]{1,40}$/.test(m.version)&&Number.isSafeInteger(m.size)&&m.size>0&&m.size<=20*1024*1024;
 const a=io.meta(spec.id);if(!exact(a)||io.ownerOnly(spec.id)!==true||!current())return null;
 const bytes=io.bytes(spec.id),b=io.meta(spec.id);
 if(!Array.isArray(bytes)||bytes.length!==a.size||io.digestBytes(bytes)!==spec.bytesSha256||!exact(b)||C(a)!==C(b)||io.ownerOnly(spec.id)!==true||!current())return null;
 const state=JSON.parse(io.utf8(bytes)),census=v6WorkspaceLegacyStateCensus(S,io,spec.kind,state);
 if(spec.kind==="V3"&&state.controlFolder!==spec.parentId)return null;
 if(typeof io.acceptState==="function"){if(!current())return null;io.acceptState(state,census);if(!current())return null;}
 const body={schema:1,kind:"WORKSPACE_LEGACY_STATE_READBACK_COMPONENT_V1",stateKind:spec.kind,stateId:spec.id,stateVersion:a.version,bytesSha256:spec.bytesSha256,censusSha256:io.digest(C(census)),observedAt:io.now()};
 return current()?{...body,seal:io.digest(C(body)),census,gatePassed:false,releaseAuthorized:false}:null;
}
// Match every known source with a fresh independent private preservation
// witness. Never convert a recorded old version or a receipt alone into
// current source preservation; unknown/native history remains a hold.

// Existing Drive private read transport, with explicit owner-approved,
// immutable observation scope. Never search by basename, create files,
// modify the old project, or consume a state pointer as write authority.
function novelV6WorkspaceLegacyStateReadback_(spec,scope,principal,budget,current,acceptState=null){
 const S=NovelV5Store,C=S.canonical,plain=novelV6GasPrivateIO_({read:()=>null},{lock:fn=>fn()},budget),digest=plain.digestText;
 return v6WorkspaceLegacyStateComponentFromIO(S,{...plain,digest,now:()=>Date.now(),current,utf8:v6StrictUtf8,...(acceptState?{acceptState}:{})},spec,scope,principal);
}
function v6WorkspaceLegacyStateScopeValid(S,io,spec,scope,principal){
 const C=S.canonical,H=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),start=io.now();
 const {seal,...body}=scope||{};
 if(!scope||C(Object.keys(body).sort())!==C(["schema","kind","ownerApproved","writerId","stateSpecSha256","principalSha256"].sort())||scope.schema!==1||scope.kind!=="WORKSPACE_LEGACY_STATE_READ_SCOPE_V1"||scope.ownerApproved!==true||!id(scope.writerId)||!H(seal)||seal!==io.digest(C(body))||!spec||scope.stateSpecSha256!==io.digest(C(spec))||!principal||!H(scope.principalSha256)||scope.principalSha256!==principal.principalSha256||principal.writerId!==scope.writerId||principal.kind!=="WORKSPACE_LOCAL_PRINCIPAL_OBSERVATION_V1"||!Number.isSafeInteger(principal.observedAt)||principal.observedAt>start||start-principal.observedAt>120000||!io.current())return false;
 const pb={...principal};for(const k of ["seal","coverage","pendingPreservation","releaseAuthorized"])delete pb[k];
 if(!H(principal.seal)||principal.seal!==io.digest(C(pb))||principal.coverage!=="CURRENT_PROJECT_AND_PRINCIPAL_ONLY")return false;
 if(!Number.isSafeInteger(start)||start<0||principal.releaseAuthorized!==false||principal.pendingPreservation!=="NOT_OBSERVED"||!Number.isSafeInteger(principal.startedAt)||principal.startedAt<0||principal.startedAt>principal.observedAt||principal.observedAt-principal.startedAt>120000||!H(principal.scriptPropertiesSha256)||!H(principal.userPropertiesSha256)||!H(principal.challenge))return false;
 if(spec.kind==="FULL_DELTA")return typeof spec.propertyText==="string"&&spec.propertyText.length<=10000&&principal.legacyControls?.fullDeltaPointerSha256===io.digest(C(["NOVEL_FULL_DELTA_V1",spec.propertyText]));
 if(!["V3","ONE_WAY_MIRROR"].includes(spec.kind)||!id(spec.id)||!id(spec.parentId)||spec.id===spec.parentId||!H(spec.bytesSha256))return false;
 return spec.kind!=="V3"||principal.legacyControls?.v3StatePointerSha256===io.digest(C(["NOVEL_SYNC_STATE_ID",spec.id]));
}
function v6WorkspaceLegacyStateComponentFromIO(S,io,spec,scope,principal){
 const C=S.canonical,start=io.now();
 if(!v6WorkspaceLegacyStateScopeValid(S,io,spec,scope,principal))return null;
 const pin=C(scope),sp=C(spec),pp=C(principal),current=()=>io.current()===true&&C(scope)===pin&&C(spec)===sp&&C(principal)===pp&&io.now()>=start&&io.now()-start<=120000;
 if(spec.kind==="FULL_DELTA"){
  if(typeof spec.propertyText!=="string"||spec.propertyText.length>10000||principal.legacyControls?.fullDeltaPointerSha256!==io.digest(C(["NOVEL_FULL_DELTA_V1",spec.propertyText])))return null;
  const census=v6WorkspaceLegacyStateCensus(S,io,"FULL_DELTA",JSON.parse(spec.propertyText));
  const component={schema:1,kind:"WORKSPACE_LEGACY_PROPERTY_READBACK_COMPONENT_V1",stateKind:"FULL_DELTA",principalSeal:principal.seal,censusSha256:io.digest(C(census)),observedAt:io.now()};
  return current()?{...component,seal:io.digest(C(component)),census,gatePassed:false,releaseAuthorized:false}:null;
 }
 if(!["V3","ONE_WAY_MIRROR"].includes(spec.kind))return null;
 let rawMeta=null;
 const read=v6WorkspaceLegacyStateReadback(S,{...io,current,meta:k=>{
  if(k!==spec.id||!current())throw Error("LEGACY_STATE_SCOPE");const m=io.meta(k);rawMeta=m;
  if(!m||!/^[0-9]+$/.test(String(m.size)))return null;
  return {...m,size:Number(m.size)};
 },ownerOnly:k=>k===spec.id&&current()&&io.privateOwnerOnly(k)===true,bytes:k=>{
  if(k!==spec.id||!current()||!rawMeta||rawMeta.id!==k)throw Error("LEGACY_STATE_SCOPE");
  return io.readSource(rawMeta,{key:"RAW",method:"DOWNLOAD",mime:rawMeta.mime},{maxBytes:20*1024*1024});
 }},spec);
 return current()&&read?{...read,principalSeal:principal.seal,scopeSeal:scope.seal}:null;
}
function testV6WorkspaceLegacyStateAdapter(S){
 const C=S.canonical,out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},digest=s=>{let h=2166136261;for(const x of s)h=Math.imul(h^x.charCodeAt(0),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8)},H="a".repeat(64),G="b".repeat(40);
 const state={schema:1,repo:"Secileya/Novel",controlFolder:"folder",files:{},watch:{},reversePending:{},candidates:{},routes:{},errors:{},discovery:{complete:true,queue:[]}},raw=JSON.stringify(state),bytes=Array.from(raw).map(x=>x.charCodeAt(0)),delta=JSON.stringify({complete:G,pending:null});
 let time=1000,current=true,reads=0,pointer="state",version="1",acl=true;
 const principal=()=>v6WorkspacePrincipalObservation(S,{digest,now:()=>time,current:()=>current,writerId:()=>"old",principal:()=>"fixture@example.invalid",triggers:()=>[],scriptProperties:()=>({NOVEL_SYNC_STATE_ID:pointer,NOVEL_FULL_DELTA_V1:delta}),userProperties:()=>({}),lock:f=>f()},"old",H);
 const spec={kind:"V3",id:"state",parentId:"folder",bytesSha256:digest(raw)},scope=(s,p)=>{const b={schema:1,kind:"WORKSPACE_LEGACY_STATE_READ_SCOPE_V1",ownerApproved:true,writerId:"old",stateSpecSha256:digest(C(s)),principalSha256:p.principalSha256};return {...b,seal:digest(C(b))};};
 const io={digest,digestBytes:b=>digest(String.fromCharCode(...b)),utf8:b=>String.fromCharCode(...b),now:()=>time,current:()=>current,privateOwnerOnly:()=>acl,meta:k=>({id:k,version,size:String(bytes.length),mime:"application/json",parents:["folder"],ownedByMe:true,shared:false,trashed:false,canDownload:true}),readSource:(m,r,b)=>{if(r.method!=="DOWNLOAD"||m.id!=="state"||b.maxBytes!==20*1024*1024)throw Error("transport");reads++;return bytes;}};
 const check=(s=spec,p=principal())=>v6WorkspaceLegacyStateComponentFromIO(S,io,s,scope(s,p),p);
 ok("actual Drive adapter contracts normalize provider size and read exact state ID",check()?.census.kind==="V3"&&reads===1);
 pointer="wrong";ok("local property commitment denies plausible but foreign state",!check()&&reads===1);pointer="state";
 const bad={...spec,bytesSha256:H};ok("exact checkpoint digest required",!check(bad));
 acl=false;ok("private ACL required",!check());acl=true;
 const p=principal(),fixed=scope(spec,p);time=121001;ok("stale local probe denied",!check(spec,p));const refreshed=principal();ok("one approved stable principal scope accepts fresh observation without manual reapproval",v6WorkspaceLegacyStateComponentFromIO(S,io,spec,fixed,refreshed)?.census.kind==="V3"&&refreshed.seal!==p.seal);time=1000;
 const ds={kind:"FULL_DELTA",propertyText:delta};ok("Full Delta pointer verified against actual property without Drive reads",check(ds)?.census.kind==="FULL_DELTA");
 ok("changed pointer rejected even if syntactically valid",!check({...ds,propertyText:JSON.stringify({complete:"c".repeat(40),pending:null})}));
 const p2=principal(),badP={...p2,releaseAuthorized:true};ok("principal report cannot carry release authorization",!check(spec,badP));
 const stale={...p2,startedAt:p2.observedAt+1},pb={...stale};for(const k of ["seal","coverage","pendingPreservation","releaseAuthorized"])delete pb[k];stale.seal=digest(C(pb));ok("invalid observation chronology rejected even with valid seal",!check(spec,stale));
 ok("state scope preflight independent of Drive reads",v6WorkspaceLegacyStateScopeValid(S,io,spec,scope(spec,p2),p2)&&!v6WorkspaceLegacyStateScopeValid(S,io,{...spec,id:"foreign"},scope({...spec,id:"foreign"},p2),p2));
 return out;
}

function v6WorkspaceLegacyPreservationCoverage(S,io,census,witnesses){
 const C=S.canonical,H=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),version=x=>typeof x==="string"&&/^[0-9]{1,40}$/.test(x);
 if(!census||!Array.isArray(census.objects)||!Array.isArray(census.holds)||!Array.isArray(witnesses)||!io.current()||new Set(witnesses.map(x=>x?.sourceId)).size!==witnesses.length)return null;
 const by=new Map(witnesses.map(x=>[x.sourceId,x])),pending=[],verified=[];
 if(witnesses.some(x=>!census.objects.some(o=>o.id===x.sourceId)))return null;
 for(const o of census.objects){
  const w=by.get(o.id);
  // All actual readbacks come from the independent provider. A stored
  // witness contains expected identity, not a self-issued "verified" bit.
  if(!w||!version(w.sourceVersion)||!H(w.sourceSha256)||!H(w.backupSha256)||w.sourceSha256!==w.backupSha256||typeof w.backupId!=="string"||w.sourceId===w.backupId||!version(w.backupVersion)){pending.push(o.id);continue;}
  const actual=io.inspect(w,o);
  if(actual?.verified!==true||actual.sourceId!==o.id||actual.sourceVersion!==w.sourceVersion||actual.sourceSha256!==w.sourceSha256||actual.backupId!==w.backupId||actual.backupVersion!==w.backupVersion||actual.backupSha256!==w.backupSha256||actual.ownerOnly!==true||actual.originalVersionHistoryVerified!==true||o.recordedVersions.some(v=>!actual.preservedVersions?.includes(v))){pending.push(o.id);continue;}
  verified.push(o.id);
  if(io.current()!==true)return null;
 }
 return io.current()===true?{schema:1,kind:"WORKSPACE_LEGACY_PRESERVATION_COVERAGE_COMPONENT_V1",censusSha256:io.digest(C(census)),known:census.objects.length,verified:verified.length,pendingUnpreserved:pending.length,unresolvedCoverage:census.holds.slice(),pendingIds:pending,gatePassed:false,releaseAuthorized:false}:null;
}
function testV6WorkspaceLegacyStateCensus(S){
 const C=S.canonical,out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},digest=s=>{let h=2166136261;for(const x of s)h=Math.imul(h^x.charCodeAt(0),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8)},G="a".repeat(40),H="b".repeat(64),io={digest},v3={schema:1,repo:"Secileya/Novel",controlFolder:"folder",files:{"小說/A":{id:"a",gitSha:G}},watch:{a:{version:"3",dirty:true},b:{version:"4",lastStagedSha:G}},reversePending:{b:true},candidates:{c:{id:"c",version:"2",awaitingReadback:true}},routes:{d:{path:"小說/D"}},errors:{"drive:e":"error"},discovery:{complete:false,queue:[{}]}},census=v6WorkspaceLegacyStateCensus(S,io,"V3",v3),fails=f=>{try{f();return false}catch(_){return true}};
 ok("V3 includes clean mappings, staged, queued, candidate, route and error IDs",census.objects.map(x=>x.id).join(",")==="a,b,c,d,e"&&census.objects.find(x=>x.id==="b").reasons.includes("WATCH_PENDING"));
 ok("incomplete discovery not hidden by checkpoint",census.holds.includes("DISCOVERY_INCOMPLETE")&&census.pendingUnpreserved===null&&!census.gatePassed);
 const errs=v6WorkspaceLegacyStateCensus(S,io,"V3",{...v3,watch:{...v3.watch,b:{...v3.watch.b,path:"小說/A"}},errors:{"git:小說/A":{path:"小說/A",reason:"race"},"git:missing":{path:"missing",reason:"race"}}});
 ok("exact path errors retain all matching originals and unresolved hold",errs.objects.filter(x=>x.reasons.includes("GIT_PATH_ERROR")).length===2&&errs.holds.includes("GIT_PATH_MULTIPLE_ORIGINALS_REVIEW")&&errs.holds.includes("UNRESOLVED_ERROR")&&errs.holds.includes("GIT_PATH_READBACK_REQUIRED"));
 ok("V3 malformed pending or missing map held",fails(()=>v6WorkspaceLegacyStateCensus(S,io,"V3",{...v3,reversePending:{b:false}}))&&fails(()=>v6WorkspaceLegacyStateCensus(S,io,"V3",{...v3,candidates:null})));
 const mirror=v6WorkspaceLegacyStateCensus(S,io,"ONE_WAY_MIRROR",{schema:1,files:{a:{driveId:"a",status:"CURRENT"},b:{driveId:"b",status:"SYNC_FAILED"}},quickLanePendingPaths:["a"],pending:1});
 ok("one-way schema tracks mirror objects and queue separately",mirror.objects.length===2&&mirror.holds.includes("MIRROR_QUEUE_PENDING")&&!mirror.objects.some(x=>x.reasons.includes("WATCH")));
 const delta=v6WorkspaceLegacyStateCensus(S,io,"FULL_DELTA",{complete:G,pending:{head:"c".repeat(40),folder:"batch",plan:"plan",planHash:H,cursor:37}});
 ok("Full Delta cursor is not preservation evidence",delta.objects.length===1&&delta.holds.includes("DELTA_RECEIPTS_AND_RAW_TREE_REVIEW")&&!delta.gatePassed);
 ok("wrong legacy kind or malformed delta rejected",fails(()=>v6WorkspaceLegacyStateCensus(S,io,"V3",{schema:1,files:{}}))&&fails(()=>v6WorkspaceLegacyStateCensus(S,io,"FULL_DELTA",{complete:G,pending:{cursor:37}})));
 const raw=JSON.stringify(v3),bytes=Array.from(raw).map(x=>x.charCodeAt(0)),spec={kind:"V3",id:"state",parentId:"folder",bytesSha256:digest(raw)};let active=true,acl=true,drift=false,n=0;
 const readIO={digest,digestBytes:b=>digest(String.fromCharCode(...b)),utf8:b=>String.fromCharCode(...b),current:()=>active,now:()=>1000,ownerOnly:()=>acl,bytes:()=>bytes,meta:()=>({id:"state",parents:["folder"],mime:"application/json",version:drift?String(++n):"1",size:bytes.length,trashed:false,ownedByMe:true,shared:false})};
 const read=()=>v6WorkspaceLegacyStateReadback(S,readIO,spec);
 ok("stable actual checkpoint bytes and private identity readback",read()?.census.objects.length===5);
 drift=true;ok("state version race held",!read());drift=false;acl=false;ok("nonprivate state held",!read());acl=true;
 const witness={sourceId:"a",sourceVersion:"3",sourceSha256:H,backupId:"backup",backupVersion:"1",backupSha256:H};
 const complete={...witness,verified:true,ownerOnly:true,originalVersionHistoryVerified:true,preservedVersions:["3"]};
 const cover=(w,actual)=>v6WorkspaceLegacyPreservationCoverage(S,{digest,current:()=>active,inspect:()=>actual},census,w);
 ok("no witness never clears pending",cover([],null).pendingUnpreserved===5);
 ok("verified private bytes and recorded version only clear exact known item",cover([witness],complete).verified===1&&cover([witness],complete).pendingUnpreserved===4&&cover([witness],complete).unresolvedCoverage.includes("DISCOVERY_INCOMPLETE"));
 ok("unverified original history or different source version held",cover([witness],{...complete,originalVersionHistoryVerified:false}).verified===0&&cover([witness],{...complete,sourceVersion:"4"}).verified===0);
 ok("historical version evidence required",cover([witness],{...complete,preservedVersions:[]}).verified===0);
 active=false;ok("revoked read or coverage blocked",!read()&&!cover([witness],complete));
 return out;
}


// Current RAW bytes component only. Old Drive version numbers are not
// revision IDs. An equal current copy never certifies historical lineage.
function v6WorkspaceLegacyRawPair(S,io,item,w,metadataOnly=false){
 const C=S.canonical,H=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),version=x=>typeof x==="string"&&/^[0-9]{1,40}$/.test(x);
 const hold=reason=>({status:"HOLD",reason});
 if(!w||w.sourceId!==item.id||![w.sourceId,w.backupId,w.sourceParentId,w.backupParentId].every(id)||new Set([w.sourceId,w.backupId,w.sourceParentId,w.backupParentId]).size!==4||!version(w.sourceVersion)||!version(w.backupVersion)||!H(w.sha256)||!Number.isSafeInteger(w.bytes)||w.bytes<0||w.bytes>20*1024*1024||typeof w.mime!=="string"||!w.mime||w.mime.startsWith("application/vnd.google-apps."))return hold("RAW_WITNESS_REQUIRED");
 if(item.recordedVersions.some(v=>v!==w.sourceVersion))return hold("HISTORICAL_VERSION_REQUIRED");
 const current=()=>io.current()===true;
 if(!current())return hold("SCOPE_CHANGED");
 const exact=(m,k,p,v)=>m?.id===k&&m.version===v&&m.mime===w.mime&&String(m.size)===String(w.bytes)&&m.trashed===false&&m.ownedByMe===true&&m.shared===false&&!m.driveId&&m.canDownload===true&&C(m.parents)===C([p])&&(!m.sha256Checksum||m.sha256Checksum===w.sha256);
 const folder=io.meta(w.backupParentId);
 if(!folder||folder.id!==w.backupParentId||folder.mime!=="application/vnd.google-apps.folder"||folder.trashed!==false||folder.ownedByMe!==true||folder.shared!==false||folder.driveId||io.privateOwnerOnly(w.backupParentId)!==true)return hold("BACKUP_FOLDER_REVIEW");
 const a=io.meta(w.sourceId),b=io.meta(w.backupId);
 if(!exact(a,w.sourceId,w.sourceParentId,w.sourceVersion)||!exact(b,w.backupId,w.backupParentId,w.backupVersion)||io.privateOwnerOnly(w.sourceId)!==true||io.privateOwnerOnly(w.backupId)!==true||!current())return hold("RAW_IDENTITY_OR_ACL_CHANGED");
 if(metadataOnly){
  // No checksum means no cheap independently confirmed recheck.
  if(a.sha256Checksum!==w.sha256||b.sha256Checksum!==w.sha256)return hold("RAW_CHECKSUM_RECHECK_REQUIRED");
 }else{
  for(const m of [a,b]){
   if(!current())return hold("SCOPE_CHANGED");
   const bytes=io.readSource(m,{key:"RAW",method:"DOWNLOAD",mime:w.mime},{maxBytes:20*1024*1024});
   if(!bytes||bytes.length!==w.bytes||io.digestBytes(bytes)!==w.sha256)return hold("RAW_BYTES_MISMATCH");
  }
 }
 if(!current()||C(io.meta(w.sourceId))!==C(a)||C(io.meta(w.backupId))!==C(b)||C(io.meta(w.backupParentId))!==C(folder)||io.privateOwnerOnly(w.sourceId)!==true||io.privateOwnerOnly(w.backupId)!==true||io.privateOwnerOnly(w.backupParentId)!==true||!current())return hold("RAW_READBACK_RACE");
 return {status:"RAW_CURRENT_PAIR_VERIFIED",metadataOnly,sourceVersion:w.sourceVersion,backupVersion:w.backupVersion,sha256:w.sha256,bytes:w.bytes,originalVersionHistoryVerified:false};
}
// Bounded durable per-plan sweep, and then a second metadata sweep.
// It writes only a private checkpoint. Counts are snapshot observations,
// never a current release receipt; historical coverage remains unresolved.
function runV6WorkspaceLegacyPreservationBatch(S,io,census,plan,limit=8){
 const C=S.canonical,H=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),out=(status,x={})=>({status,...x,gatePassed:false,releaseAuthorized:false,originalHistoryVerified:false});
 if(!census||!Array.isArray(census.objects)||!Array.isArray(census.holds)||!plan||!io.storage||typeof io.lock!=="function"||!Number.isSafeInteger(limit)||limit<1||limit>32)return out("LEGACY_BATCH_SCOPE_REQUIRED");
 const {seal,...body}=plan;
 if(C(Object.keys(body).sort())!==C(["schema","kind","ownerApproved","writerId","censusSha256","backupFolderId","journalFolderId","witnesses"].sort())||plan.schema!==1||plan.kind!=="WORKSPACE_LEGACY_PRIVATE_BATCH_V1"||plan.ownerApproved!==true||!id(plan.writerId)||!id(plan.backupFolderId)||!id(plan.journalFolderId)||plan.backupFolderId===plan.journalFolderId||!H(seal)||seal!==io.digest(C(body))||plan.censusSha256!==io.digest(C(census))||!Array.isArray(plan.witnesses)||census.objects.length>100000)return out("LEGACY_BATCH_SCOPE_REQUIRED");
 let items=census.objects,ids=new Set(items.map(x=>x?.id)),by=new Map(plan.witnesses.map(x=>[x?.sourceId,x]));
 if(ids.size!==items.length||items.some(x=>!id(x?.id)||!Array.isArray(x.recordedVersions))||by.size!==plan.witnesses.length||new Set(plan.witnesses.map(x=>x?.backupId)).size!==plan.witnesses.length||plan.witnesses.some(x=>!ids.has(x?.sourceId)||ids.has(x.backupId)||x.backupParentId!==plan.backupFolderId||[x.sourceId,x.backupId,x.sourceParentId].includes(plan.journalFolderId)))return out("LEGACY_BATCH_SCOPE_REQUIRED");
 const freeze=x=>{if(x&&typeof x==="object"){Object.values(x).forEach(freeze);Object.freeze(x);}return x;};
 const approved=freeze(JSON.parse(C(plan))),snapshot=freeze(JSON.parse(C(census)));
 // Immutable snapshot of inputs; external grant/current checks remain live.
 const current=()=>io.current()===true&&io.scopeCurrent(approved)===true;
 plan=approved;census=snapshot;items=census.objects;by=new Map(plan.witnesses.map(x=>[x.sourceId,x]));
 if(!current())return out("LEGACY_BATCH_SCOPE_REQUIRED");
 return io.lock(()=>{
  const scope="v6_legacy_preserve_"+seal,store=S.build({...io.storage,lock:f=>f(),setHead:(k,v)=>{if(!current())throw Error("LEGACY_BATCH_REVOKED");io.storage.setHead(k,v);}},scope);
  let h=store.loadHeader();
  if(!h){
   if(!current())return out("LEGACY_BATCH_SCOPE_REQUIRED");
   store.transaction(null,()=>({schema:1,scope,revision:0,planSeal:seal,censusSha256:plan.censusSha256,total:items.length,phase:"BYTES",cursor:0,rawVerified:0,metadataVerified:0,rows:{},receipts:{}}));h=store.loadHeader();
  }
  const state=h.state;
  if(state.planSeal!==seal||state.censusSha256!==plan.censusSha256||state.total!==items.length||!["BYTES","RECHECK","COMPLETE"].includes(state.phase)||!Number.isSafeInteger(state.cursor)||state.cursor<0||state.cursor>items.length)throw Error("LEGACY_BATCH_CHECKPOINT");
  const summary=s=>out(s.phase==="COMPLETE"?"LEGACY_BATCH_SNAPSHOT_COMPLETE":"LEGACY_BATCH_PROGRESS",{phase:s.phase,cursor:s.cursor,total:s.total,rawVerified:s.rawVerified,metadataVerified:s.metadataVerified,pendingUnpreserved:s.total,unresolvedCoverage:census.holds.slice(),snapshotOnly:true});
  if(state.phase==="COMPLETE")return summary(state);
  const end=Math.min(items.length,state.cursor+limit),keys=items.slice(state.cursor,end).map((x,i)=>io.digest(C([seal,state.cursor+i,x.id])));
  const old=store.loadKeys(keys);
  if(old.state.revision!==state.revision)throw Error("LEGACY_BATCH_CAS");
  const changes={},phase=state.phase;let raw=state.rawVerified,meta=state.metadataVerified;
  for(let i=state.cursor;i<end;i++){
   if(!current())return out("LEGACY_BATCH_REVOKED");
   const k=keys[i-state.cursor],item=items[i],prev=old.state.rows[k]||null,w=by.get(item.id),itemPin=io.digest(C(item)),witnessPin=w?io.digest(C(w)):null;
   if(phase==="BYTES"&&prev||phase==="RECHECK"&&(!prev||prev.itemPin!==itemPin||prev.witnessPin!==witnessPin||prev.recheck!==null))throw Error("LEGACY_BATCH_ROW");
   if(phase==="BYTES"){
    const q=v6WorkspaceLegacyRawPair(S,{...io,current},item,w);
    if(q.status==="RAW_CURRENT_PAIR_VERIFIED")raw++;
    changes[k]={index:i,itemPin,witnessPin,bytes:q,recheck:null};
   }else{
    const q=prev.bytes.status==="RAW_CURRENT_PAIR_VERIFIED"?v6WorkspaceLegacyRawPair(S,{...io,current},item,w,true):{status:"HOLD",reason:"INITIAL_BYTES_UNVERIFIED"};
    if(q.status==="RAW_CURRENT_PAIR_VERIFIED")meta++;
    changes[k]={...prev,recheck:q};
   }
  }
  if(!current())return out("LEGACY_BATCH_REVOKED");
  const nextPhase=end===items.length?(phase==="BYTES"?"RECHECK":"COMPLETE"):phase,nextCursor=end===items.length&&phase==="BYTES"?0:end;
  const result=store.transactionKeys(state.revision,keys,s=>{
   if(!current()||s.phase!==phase||s.cursor!==state.cursor||s.planSeal!==seal)throw Error("LEGACY_BATCH_CAS");
   for(const k of keys){if(C(s.rows[k]||null)!==C(old.state.rows[k]||null))throw Error("LEGACY_BATCH_ROW_CHANGED");s.rows[k]=changes[k];}
   return {...s,revision:s.revision+1,phase:nextPhase,cursor:nextCursor,rawVerified:raw,metadataVerified:meta};
  });
  const after=store.loadKeys(keys).state;
  if(after.revision!==result.state.revision||keys.some(k=>C(after.rows[k])!==C(changes[k])))throw Error("LEGACY_BATCH_READBACK");
  return summary(after);
 });
}

// Existing owner-only transfer and journal folders, paused candidate only.
// A separately approved plan seal must already be configured; never mint it.
// The approved scope covers readback of existing backups, not creation of
// backups, author mutations, historical completion or deployment.
function novelV6WorkspaceLegacyPreservationBatch_(census,plan,limit=4){
 const p=PropertiesService.getScriptProperties(),writer=ScriptApp.getScriptId(),keys=["NOVEL_V6_RUNTIME_CONFIG","NOVEL_V6_LEGACY_PRESERVATION_BATCH_GRANT"],raw=v6WorkspaceControlValues(p,keys),out=status=>({status,gatePassed:false,releaseAuthorized:false});
 if(novelV5ActiveBudget_||!raw.every(Boolean)||!plan)return out("LEGACY_BATCH_SETUP_REQUIRED");
 try{
  const cfg=JSON.parse(raw[0]),g=JSON.parse(raw[1]),t=cfg?.bindings?.transfer,S=NovelV5Store,C=S.canonical;
  const digest=s=>Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,s,Utilities.Charset.UTF_8).map(x=>(x&255).toString(16).padStart(2,"0")).join("");
  const {seal,...b}=g;
  if(cfg.writerId!==writer||cfg.enabled!==false||cfg.scheduleApproved!==false||cfg.publicWritesEnabled!==false||!t||t.writerId!==writer||ScriptApp.getProjectTriggers().length||C(Object.keys(b).sort())!==C(["schema","kind","ownerApproved","writerId","rootId","planSeal","backupFolderId","journalFolderId"].sort())||g.schema!==1||g.kind!=="WORKSPACE_LEGACY_BATCH_READBACK_GRANT_V1"||g.ownerApproved!==true||g.writerId!==writer||g.rootId!==t.rootId||g.planSeal!==plan.seal||seal!==digest(C(b))||plan.writerId!==writer||g.backupFolderId!==t.folderId||g.journalFolderId!==t.journalFolderId||plan.backupFolderId!==g.backupFolderId||plan.journalFolderId!==g.journalFolderId||new Set([g.rootId,g.backupFolderId,g.journalFolderId]).size!==3)return out("LEGACY_BATCH_SCOPE_REQUIRED");
  const budget=NovelV5Budget.create(()=>Date.now(),()=>p.getProperty("NOVEL_V6_LEGACY_PRESERVATION_RETRY"),v=>p.setProperty("NOVEL_V6_LEGACY_PRESERVATION_RETRY",String(v)),{ms:100000,fetch:180,drive:160,blob:90},v6SharedBudget64(p));
  let held=false;
  const current=()=>held&&v6WorkspaceControlsCurrent(p,keys,raw)&&!ScriptApp.getProjectTriggers().length;
  const plain=novelV6GasPrivateIO_({read:()=>null},{lock:f=>f()},budget),storage=novelV5PrivateIO_(g.journalFolderId,writer),bind=folderId=>({writerId:writer,rootId:g.rootId,folderId,maxBytes:20*1024*1024});
  const check=()=>current()&&plain.checkBinding(bind(g.backupFolderId))&&plain.checkBinding(bind(g.journalFolderId))&&current();
  const io={...plain,digest,current,scopeCurrent:x=>x.seal===g.planSeal&&x.writerId===writer,storage:{...storage,setHead:(k,v)=>{if(!check())throw Error("LEGACY_BATCH_REVOKED");storage.setHead(k,v);}},lock:fn=>{const l=LockService.getScriptLock();if(!l.tryLock(5000))throw Error("LEGACY_BATCH_BUSY");held=true;try{if(!check())return out("LEGACY_BATCH_SCOPE_REQUIRED");return fn();}finally{held=false;l.releaseLock();}}};
  // The common runner tests current before locking. Only this preflight
  // check is unlocked; all provider and checkpoint operations are locked.
  io.current=()=>v6WorkspaceControlsCurrent(p,keys,raw)&&!ScriptApp.getProjectTriggers().length;
  novelV5ActiveBudget_=budget;
  try{return runV6WorkspaceLegacyPreservationBatch(S,io,census,plan,limit);}finally{novelV5ActiveBudget_=null;}
 }catch(e){return out(e?.v5Deferred?"LEGACY_BATCH_DEFERRED":"LEGACY_BATCH_REVIEW");}
}

function testV6WorkspaceLegacyPreservationBatch(S){
 const C=S.canonical,out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},fails=f=>{try{f();return false}catch(_){return true}},digest=s=>{let h=2166136261;for(const x of s)h=Math.imul(h^x.charCodeAt(0),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8)},D=b=>digest(b.join(",")),sha=D([1,2]);
 const item=id=>({id,reasons:["WATCH"],recordedVersions:["3"]}),census={objects:[item("a"),item("b"),item("c")],holds:["DISCOVERY_INCOMPLETE"]};
 const w=k=>({sourceId:k,backupId:"copy"+k,sourceParentId:"src",backupParentId:"backup",sourceVersion:"3",backupVersion:"1",mime:"text/plain",bytes:2,sha256:sha});
 const body={schema:1,kind:"WORKSPACE_LEGACY_PRIVATE_BATCH_V1",ownerApproved:true,writerId:"writer",censusSha256:digest(C(census)),backupFolderId:"backup",journalFolderId:"journal",witnesses:[w("a"),w("b")]},plan={...body,seal:digest(C(body))};
 function fixture(){
  const objects=new Map(),heads=new Map(),f={live:true,acl:true,reads:0,seq:0,fail:false,changed:false,checksum:true,body:[1,2]};
  const io={digest,digestBytes:D,current:()=>f.live,scopeCurrent:()=>f.live,lock:fn=>fn(),privateOwnerOnly:()=>f.acl,meta:k=>k==="backup"?{id:k,mime:"application/vnd.google-apps.folder",trashed:false,ownedByMe:true,shared:false}:{id:k,mime:"text/plain",size:"2",version:k.startsWith("copy")?"1":f.changed?"4":"3",parents:[k.startsWith("copy")?"backup":"src"],trashed:false,ownedByMe:true,shared:false,canDownload:true,...(f.checksum?{sha256Checksum:sha}:{})},readSource:()=>{f.reads++;if(f.fail)throw Error("budget");return f.body;},storage:{digest,head:k=>heads.get(k)||null,setHead:(k,v)=>heads.set(k,v),put:(k,v)=>{let id="o"+(++f.seq);objects.set(id,v);return id;},get:k=>objects.get(k)}};
  f.io=io;f.step=(p=plan,n=1)=>runV6WorkspaceLegacyPreservationBatch(S,io,census,p,n);return f;
 }
 let f=fixture();ok("first bounded sweep only reads one exact raw pair",f.step().cursor===1&&f.reads===2);
 f.fail=true;ok("budget interruption cannot advance persisted cursor",fails(()=>f.step()));f.fail=false;ok("restart resumes next exact item",f.step().cursor===2&&f.reads===5);
 ok("missing witness remains held, transition to recheck",f.step().phase==="RECHECK");
 const reads=f.reads;ok("recheck uses exact provider checksum and version, not raw bytes",f.step().metadataVerified===1&&f.reads===reads);
 f.changed=true;ok("changed source version not counted on later sweep",f.step().metadataVerified===1);
 const q=f.step();ok("completed snapshot retains all historical obligations",q.phase==="COMPLETE"&&q.rawVerified===2&&q.metadataVerified===1&&q.pendingUnpreserved===3&&q.gatePassed===false&&q.unresolvedCoverage.length===1);
 ok("completed restart performs no provider download",f.step().phase==="COMPLETE"&&f.reads===reads);
 f=fixture();f.acl=false;ok("shared or unapproved original and backup denied",f.step().rawVerified===0&&f.reads===0);
 f=fixture();f.body=[9,9];ok("byte mismatch held",f.step().rawVerified===0);
 f=fixture();f.step();f.live=false;ok("scope revocation blocks next invocation",f.step().status==="LEGACY_BATCH_SCOPE_REQUIRED");
 f=fixture();ok("witness for different source not admitted",f.step({...plan,witnesses:[w("foreign")]}).status==="LEGACY_BATCH_SCOPE_REQUIRED");
 ok("historical version never equated with current raw copy",v6WorkspaceLegacyRawPair(S,f.io,{...item("a"),recordedVersions:["2","3"]},w("a")).reason==="HISTORICAL_VERSION_REQUIRED");
 f=fixture();f.checksum=false;ok("no provider checksum prevents metadata-only recheck",v6WorkspaceLegacyRawPair(S,f.io,item("a"),w("a"),true).reason==="RAW_CHECKSUM_RECHECK_REQUIRED");
 return out;
}


// Exact approved census + parent roster. Capture only current RAW bytes;
// use the existing durable preallocated-ID transfer, not a second uploader.
// Per-item intent persists before invoking that transfer; a source change
// after interruption never selects a new version under the old intent.
function runV6WorkspaceLegacyCaptureStep(S,io,census,plan){
 const C=S.canonical,id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),H=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),ver=x=>typeof x==="string"&&/^[0-9]{1,40}$/.test(x),out=(status,x={})=>({status,...x,authorWrites:0,gatePassed:false,releaseAuthorized:false,originalHistoryVerified:false});
 if(!plan||!census||!Array.isArray(census.objects)||!Array.isArray(census.holds)||!io.storage||typeof io.lock!=="function"||typeof io.transfer!=="function")return out("LEGACY_CAPTURE_SCOPE_REQUIRED");
 const {seal,...body}=plan,b=plan.binding;
 if(C(Object.keys(body).sort())!==C(["schema","kind","ownerApproved","binding","censusSha256","sourceParentIds"].sort())||plan.schema!==1||plan.kind!=="WORKSPACE_LEGACY_CAPTURE_V1"||plan.ownerApproved!==true||!H(seal)||seal!==io.digest(C(body))||plan.censusSha256!==io.digest(C(census))||!b||b.scope!=="PRIVATE_ISOLATED"||b.approved!==true||![b.writerId,b.rootId,b.folderId,b.journalFolderId].every(id)||new Set([b.rootId,b.folderId,b.journalFolderId]).size!==3||!Number.isSafeInteger(b.maxBytes)||b.maxBytes<1||b.maxBytes>20*1024*1024||!Array.isArray(plan.sourceParentIds)||plan.sourceParentIds.length>100000||new Set(plan.sourceParentIds).size!==plan.sourceParentIds.length||plan.sourceParentIds.some(k=>!id(k)||[b.folderId,b.journalFolderId].includes(k))||census.objects.length>100000)return out("LEGACY_CAPTURE_SCOPE_REQUIRED");
 const freeze=x=>{if(x&&typeof x==="object"){Object.values(x).forEach(freeze);Object.freeze(x);}return x;},approved=freeze(JSON.parse(C(plan))),items=freeze(JSON.parse(C(census.objects))),binding=approved.binding,parents=new Set(approved.sourceParentIds),ids=new Set(items.map(x=>x.id));
 if(ids.size!==items.length||items.some(x=>!id(x.id)||!Array.isArray(x.recordedVersions)||x.recordedVersions.some(v=>!ver(v))||[binding.rootId,binding.folderId,binding.journalFolderId].includes(x.id)))return out("LEGACY_CAPTURE_SCOPE_REQUIRED");
 const current=()=>io.current()===true&&io.scopeCurrent(approved)===true;
 if(!current())return out("LEGACY_CAPTURE_SCOPE_REQUIRED");
 return io.lock(()=>{
  if(!current()||io.checkBinding(binding)!==true)return out("LEGACY_CAPTURE_SCOPE_REQUIRED");
  const scope="v6_legacy_capture_"+seal,store=S.build({...io.storage,lock:f=>f(),setHead:(k,v)=>{if(!current())throw Error("LEGACY_CAPTURE_REVOKED");io.storage.setHead(k,v);}},scope);
  let h=store.loadHeader();
  if(!h){store.transaction(null,()=>({schema:1,scope,revision:0,planSeal:seal,total:items.length,cursor:0,captured:0,held:0,rows:{},receipts:{}}));h=store.loadHeader();}
  const q=h.state;
  if(q.planSeal!==seal||q.total!==items.length||!Number.isSafeInteger(q.cursor)||q.cursor<0||q.cursor>items.length)throw Error("LEGACY_CAPTURE_CHECKPOINT");
  const result=(status,s)=>out(status,{cursor:s.cursor,total:s.total,captured:s.captured,held:s.held,snapshotOnly:true});
  if(q.cursor===items.length)return result("LEGACY_CAPTURE_SWEEP_COMPLETE",q);
  const item=items[q.cursor],key=io.digest(C([seal,q.cursor,item.id])),itemPin=io.digest(C(item)),selected=store.loadKeys([key]);
  if(selected.state.revision!==q.revision)throw Error("LEGACY_CAPTURE_CAS");
  let row=selected.state.rows[key]||null;
  function save(next,advance){
   const h=store.loadHeader(),prior=store.loadKeys([key]);
   if(!current()||h.state.cursor!==q.cursor||h.state.revision!==prior.state.revision||C(prior.state.rows[key]||null)!==C(row))throw Error("LEGACY_CAPTURE_CAS");
   const z=store.transactionKeys(h.state.revision,[key],s=>{s.rows[key]=next;s.revision++;if(advance){s.cursor++;if(next.phase==="CAPTURED")s.captured++;else s.held++;}return s;}).state;
   if(C(store.loadKeys([key]).state.rows[key])!==C(next))throw Error("LEGACY_CAPTURE_READBACK");
   row=next;return z;
  }
  function hold(reason){const next={...(row||{index:q.cursor,itemPin}),phase:"HOLD",reason};return result("LEGACY_CAPTURE_ITEM_HELD",save(next,true));}
  const meta=io.meta(item.id,true);
  const eligible=m=>m?.id===item.id&&m.trashed===false&&m.ownedByMe===true&&m.shared===false&&!m.driveId&&m.canDownload===true&&ver(m.version)&&Array.isArray(m.parents)&&m.parents.length===1&&parents.has(m.parents[0])&&typeof m.mime==="string"&&!m.mime.startsWith("application/vnd.google-apps.")&&/^[0-9]+$/.test(String(m.size))&&Number(m.size)<=binding.maxBytes;
  if(row&& (row.index!==q.cursor||row.itemPin!==itemPin||row.phase!=="INTENT"))throw Error("LEGACY_CAPTURE_ROW");
  if(!eligible(meta)||io.privateOwnerOnly(item.id)!==true)return hold(row?"PENDING_SOURCE_REVIEW":meta?.id===item.id&&meta.mime==="application/vnd.google-apps.document"?"NATIVE_DOC_SEPARATE_LANE":meta?.id===item.id&&typeof meta.mime==="string"&&meta.mime.startsWith("application/vnd.google-apps.")?"OTHER_NATIVE_FORMAT_REVIEW":"RAW_SOURCE_SCOPE_OR_FORMAT_REVIEW");
  const pin={sourceId:item.id,sourceVersion:meta.version,sourceParentId:meta.parents[0],mime:meta.mime,size:String(meta.size),metadataSha256:io.digest(C(meta))};
  if(row&&C(row.pin)!==C(pin))return hold("PENDING_SOURCE_CHANGED_RETAIN_OLD_INTENT");
  if(!row)save({index:q.cursor,itemPin,phase:"INTENT",pin},false);
  const same=()=>current()&&C(io.meta(item.id,true))===C(meta)&&io.privateOwnerOnly(item.id)===true;
  if(!same())return hold("PENDING_SOURCE_CHANGED_RETAIN_OLD_INTENT");
  // If transfer raises or defers, retain the exact current intent. Existing
  // transfer journal recovers the reserved ID after a lost create response.
  const receipt=io.transfer(binding,pin,same);
  if(!receipt||receipt.status!=="PRIVATE_VERIFIED")return result("LEGACY_CAPTURE_PENDING_REVIEW",store.loadHeader().state);
  if(receipt.sourceId!==pin.sourceId||receipt.sourceVersion!==pin.sourceVersion||receipt.representation!=="RAW"||receipt.authority!=="PRIVATE_UNCLASSIFIED_ONLY"||receipt.privateParent!==binding.folderId||receipt.mime!==pin.mime||receipt.bytes!==Number(pin.size)||receipt.currentSourceVerified!==true||!id(receipt.objectId)||ids.has(receipt.objectId)||!ver(receipt.destinationVersion)||!H(receipt.sha256)||!H(receipt.key))return hold("PRIVATE_CAPTURE_RECEIPT_REVIEW");
  const witness={sourceId:pin.sourceId,sourceVersion:pin.sourceVersion,sourceParentId:pin.sourceParentId,backupId:receipt.objectId,backupVersion:receipt.destinationVersion,backupParentId:binding.folderId,mime:pin.mime,bytes:receipt.bytes,sha256:receipt.sha256};
  // The transfer is current-version evidence only. Even if older versions
  // were recorded, preserve this version and keep the history obligation.
  const raw=v6WorkspaceLegacyRawPair(S,{...io,current:same},{...item,recordedVersions:[pin.sourceVersion]},witness);
  if(raw.status!=="RAW_CURRENT_PAIR_VERIFIED")return hold("PRIVATE_CAPTURE_INDEPENDENT_READBACK_REVIEW");
  return result("LEGACY_CAPTURE_ITEM_VERIFIED",save({...row,phase:"CAPTURED",witness,transferKey:receipt.key,historicalVersionsUnverified:item.recordedVersions.filter(v=>v!==pin.sourceVersion),originalHistoryVerified:false},true));
 });
}
// Actual private transfer adapter under the already-held capture lock.
function v6WorkspaceLegacyCaptureTransfer(io,journal,policy,transfer,b,pin,current){
 const ctl=k=>k===pin.sourceId&&current()===true?{privateApproved:true,unclassifiedPrivateApproved:true,revision:1,sourceParentId:pin.sourceParentId}:null;
 const checked=()=>current()===true&&io.checkBinding(b)===true;
 const stage={...io,lock:f=>f(),checkBinding:x=>x===b&&checked(),control:ctl,getJournal:k=>journal.get(k),putJournal:(k,v)=>{if(!checked())throw Error("LEGACY_CAPTURE_REVOKED");journal.put(k,v);},allocateId:x=>{if(x!==b||!checked())throw Error("LEGACY_CAPTURE_SCOPE");return io.allocateId(b);},createPrivate:(j,bytes,x)=>{if(x!==b||!checked())throw Error("LEGACY_CAPTURE_SCOPE");io.createPrivate(j,bytes,b);}};
 return transfer.step(policy,stage,b,{sourceId:pin.sourceId,sourceVersion:pin.sourceVersion,representation:"RAW",privateOnly:true});
}

// Paused GAS candidate using the existing private transfer journal.
// All writes are immutable private copies/checkpoints; no old-project,
// author source, schedule, GitHub, or release-grant mutations.
function novelV6WorkspaceLegacyCaptureStep_(census,plan,recheck=false){
 const p=PropertiesService.getScriptProperties(),writer=ScriptApp.getScriptId(),keys=["NOVEL_V6_RUNTIME_CONFIG","NOVEL_V6_LEGACY_CAPTURE_GRANT"],raw=v6WorkspaceControlValues(p,keys),out=status=>({status,authorWrites:0,gatePassed:false,releaseAuthorized:false});
 if(novelV5ActiveBudget_||!raw.every(Boolean)||!plan)return out("LEGACY_CAPTURE_SETUP_REQUIRED");
 try{
  const S=NovelV5Store,C=S.canonical,cfg=JSON.parse(raw[0]),g=JSON.parse(raw[1]),t=cfg?.bindings?.transfer,b=plan.binding;
  const digest=s=>Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,s,Utilities.Charset.UTF_8).map(x=>(x&255).toString(16).padStart(2,"0")).join("");
  const {seal,...body}=g;
  if(cfg.writerId!==writer||cfg.enabled!==false||cfg.scheduleApproved!==false||cfg.publicWritesEnabled!==false||!t||t.writerId!==writer||!b||b.writerId!==writer||b.rootId!==t.rootId||b.folderId!==t.folderId||b.journalFolderId!==t.journalFolderId||!Number.isSafeInteger(t.maxBytes)||b.maxBytes>t.maxBytes||ScriptApp.getProjectTriggers().length||C(Object.keys(body).sort())!==C(["schema","kind","ownerApproved","writerId","planSeal","bindingSha256"].sort())||g.schema!==1||g.kind!=="WORKSPACE_LEGACY_PRIVATE_CAPTURE_GRANT_V1"||g.ownerApproved!==true||g.writerId!==writer||g.planSeal!==plan.seal||g.bindingSha256!==digest(C(b))||seal!==digest(C(body)))return out("LEGACY_CAPTURE_SCOPE_REQUIRED");
  const retry="NOVEL_V6_LEGACY_CAPTURE_RETRY",budget=NovelV5Budget.create(()=>Date.now(),()=>p.getProperty(retry),v=>p.setProperty(retry,String(v)),{ms:100000,fetch:180,drive:160,blob:90},v6SharedBudget64(p));
  const plain=novelV6GasPrivateIO_({read:()=>null},{lock:f=>f()},budget),storage=novelV5PrivateIO_(b.journalFolderId,writer),journal=buildV6TransferJournal(S,storage,{writerId:writer,rootId:b.rootId,folderId:b.folderId,journalFolderId:b.journalFolderId,allowInitialize:false});
  let held=false;const configCurrent=()=>v6WorkspaceControlsCurrent(p,keys,raw)&&!ScriptApp.getProjectTriggers().length;
  const folderCurrent=()=>held&&configCurrent()&&plain.checkBinding(b)&&plain.checkBinding({...b,folderId:b.journalFolderId})&&configCurrent();
  const io={...plain,digest,current:configCurrent,scopeCurrent:x=>x.seal===g.planSeal&&digest(C(x.binding))===g.bindingSha256,checkBinding:x=>C(x)===C(b)&&folderCurrent(),storage:{...storage,setHead:(k,v)=>{if(!folderCurrent())throw Error("LEGACY_CAPTURE_REVOKED");storage.setHead(k,v);}},lock:fn=>journal.lock(()=>{held=true;try{return folderCurrent()?fn():out("LEGACY_CAPTURE_SCOPE_REQUIRED");}finally{held=false;}})};
  io.transfer=(x,pin,current)=>{if(!held||!folderCurrent())throw Error("LEGACY_CAPTURE_SCOPE");return v6WorkspaceLegacyCaptureTransfer(io,journal,createV6FormatPolicy(),createV6PrivateTransfer(),x,pin,()=>held&&current());};
  novelV5ActiveBudget_=budget;
  try{return recheck===true?runV6WorkspaceLegacyCapturedRecheck(S,io,census,plan):runV6WorkspaceLegacyCaptureStep(S,io,census,plan);}finally{novelV5ActiveBudget_=null;}
 }catch(e){return out(e?.v5Deferred?"LEGACY_CAPTURE_DEFERRED":"LEGACY_CAPTURE_REVIEW");}
}
// Read-only private witness page from a completed capture sweep. These
// records are candidate inputs for the independently approved second
// sweep, not newly minted authorization or original history receipts.

// Direct private capture -> independent verification. The existing capture
// grant already authorizes readback of its own exact source/backup pairs.
// Never synthesize a second grant or accept a caller-provided witness list.
// Pin the completed immutable capture manifest and maintain a separate
// bounded checkpoint. Current-version coverage and history remain distinct.
function runV6WorkspaceLegacyCapturedRecheck(S,io,census,plan,limit=4){
 const C=S.canonical,H=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),out=(status,x={})=>({status,...x,authorWrites:0,gatePassed:false,releaseAuthorized:false,originalHistoryVerified:false});
 if(!plan||!census||!Array.isArray(census.objects)||!Array.isArray(census.holds)||!io.storage||typeof io.lock!=="function"||!Number.isSafeInteger(limit)||limit<1||limit>32)return out("LEGACY_CAPTURE_RECHECK_SCOPE_REQUIRED");
 const {seal,...body}=plan,b=plan.binding;
 if(!H(seal)||seal!==io.digest(C(body))||plan.kind!=="WORKSPACE_LEGACY_CAPTURE_V1"||plan.schema!==1||plan.ownerApproved!==true||plan.censusSha256!==io.digest(C(census))||!b||b.scope!=="PRIVATE_ISOLATED"||b.approved!==true||![b.writerId,b.rootId,b.folderId,b.journalFolderId].every(id)||new Set([b.rootId,b.folderId,b.journalFolderId]).size!==3||!Array.isArray(plan.sourceParentIds)||census.objects.length>100000)return out("LEGACY_CAPTURE_RECHECK_SCOPE_REQUIRED");
 const approved=JSON.parse(C(plan)),items=JSON.parse(C(census.objects)),holds=JSON.parse(C(census.holds)),binding=approved.binding,parents=new Set(approved.sourceParentIds),ids=new Set(items.map(x=>x.id)),total=items.length;
 if(ids.size!==total||items.some(x=>!id(x.id)||!Array.isArray(x.recordedVersions))||parents.size!==approved.sourceParentIds.length)return out("LEGACY_CAPTURE_RECHECK_SCOPE_REQUIRED");
 const live=()=>io.current()===true&&io.scopeCurrent(approved)===true;
 if(!live())return out("LEGACY_CAPTURE_RECHECK_SCOPE_REQUIRED");
 return io.lock(()=>{
  if(!live()||io.checkBinding(binding)!==true)return out("LEGACY_CAPTURE_RECHECK_SCOPE_REQUIRED");
  const cap=S.build({...io.storage,lock:f=>f()},"v6_legacy_capture_"+seal),h=cap.loadHeader();
  if(!h||h.state.planSeal!==seal||h.state.total!==total||h.state.cursor!==total||h.state.captured+h.state.held!==total)return out("LEGACY_CAPTURE_RECHECK_CAPTURE_INCOMPLETE");
  const capPin=io.digest(C(h.ptr)),current=()=>live()&&C(io.storage.head("v6_legacy_capture_"+seal))===C(h.ptr);
  const scope="v6_legacy_recheck_"+seal,store=S.build({...io.storage,lock:f=>f(),setHead:(k,v)=>{if(!current())throw Error("LEGACY_CAPTURE_RECHECK_REVOKED");io.storage.setHead(k,v);}},scope);
  let prev=store.loadHeader();
  if(!prev){store.transaction(null,()=>({schema:1,scope,revision:0,planSeal:seal,capturePin:capPin,total,cursor:0,verified:0,held:0,checksumOnly:0,bytesRead:0,rows:{},receipts:{}}));prev=store.loadHeader();}
  const q=prev.state;
  if(q.planSeal!==seal||q.capturePin!==capPin||q.total!==total||!Number.isSafeInteger(q.cursor)||q.cursor<0||q.cursor>total||q.verified+q.held!==q.cursor)throw Error("LEGACY_CAPTURE_RECHECK_CHECKPOINT");
  const summary=s=>out(s.cursor===total?"LEGACY_CAPTURE_RECHECK_SNAPSHOT_COMPLETE":"LEGACY_CAPTURE_RECHECK_PROGRESS",{cursor:s.cursor,total,verified:s.verified,held:s.held,checksumOnly:s.checksumOnly,bytesRead:s.bytesRead,unresolvedCoverage:holds,pendingUnpreserved:total,snapshotOnly:true});
  if(!current())return out("LEGACY_CAPTURE_RECHECK_REVOKED");
  if(q.cursor===total)return summary(q);
  const end=Math.min(total,q.cursor+limit),keys=items.slice(q.cursor,end).map((x,i)=>io.digest(C([seal,q.cursor+i,x.id]))),capture=cap.loadKeys(keys),old=store.loadKeys(keys);
  if(C(capture.ptr)!==C(h.ptr)||old.state.revision!==q.revision)throw Error("LEGACY_CAPTURE_RECHECK_CAS");
  const changes={};let verified=q.verified,held=q.held,checksumOnly=q.checksumOnly,bytesRead=q.bytesRead;
  for(let i=q.cursor;i<end;i++){
   if(!current())return out("LEGACY_CAPTURE_RECHECK_REVOKED");
   const k=keys[i-q.cursor],x=capture.state.rows[k],item=items[i];
   if(old.state.rows[k]||!x||x.index!==i||x.itemPin!==io.digest(C(item))||!["CAPTURED","HOLD"].includes(x.phase))throw Error("LEGACY_CAPTURE_RECHECK_ROW");
   let proof={status:"HOLD",reason:x.reason==="NATIVE_DOC_SEPARATE_LANE"?"NATIVE_DOC_SEPARATE_LANE":x.reason==="OTHER_NATIVE_FORMAT_REVIEW"?"OTHER_NATIVE_FORMAT_REVIEW":"CAPTURE_HELD"};
   if(x.phase==="CAPTURED"){
    const w=x.witness,p=x.pin;
    if(!w||!p||w.sourceId!==item.id||w.sourceVersion!==p.sourceVersion||w.sourceParentId!==p.sourceParentId||!parents.has(p.sourceParentId)||w.backupParentId!==binding.folderId||ids.has(w.backupId)||[binding.rootId,binding.folderId,binding.journalFolderId].includes(w.backupId)||w.mime!==p.mime||String(w.bytes)!==p.size||!H(w.sha256)||!H(x.transferKey)||x.originalHistoryVerified!==false)throw Error("LEGACY_CAPTURE_RECHECK_WITNESS");
    // Capture independently verified full bytes. Re-observe provider
    // checksums/version/ACL first; fallback to full bytes only if unavailable.
    const currentItem={...item,recordedVersions:[w.sourceVersion]};
    proof=v6WorkspaceLegacyRawPair(S,{...io,current},currentItem,w,true);
    if(proof.reason==="RAW_CHECKSUM_RECHECK_REQUIRED")proof=v6WorkspaceLegacyRawPair(S,{...io,current},currentItem,w,false);
    if(proof.status==="RAW_CURRENT_PAIR_VERIFIED"){verified++;if(proof.metadataOnly)checksumOnly++;else bytesRead++;}
   }
   if(proof.status!=="RAW_CURRENT_PAIR_VERIFIED")held++;
   changes[k]={index:i,itemPin:x.itemPin,captureRowSha256:io.digest(C(x)),proof,historyUnverified:true};
  }
  if(!current())return out("LEGACY_CAPTURE_RECHECK_REVOKED");
  const z=store.transactionKeys(q.revision,keys,s=>{if(!current()||s.cursor!==q.cursor||s.capturePin!==capPin)throw Error("LEGACY_CAPTURE_RECHECK_CAS");for(const k of keys){if(s.rows[k])throw Error("LEGACY_CAPTURE_RECHECK_DUPLICATE");s.rows[k]=changes[k];}return {...s,revision:s.revision+1,cursor:end,verified,held,checksumOnly,bytesRead};}).state;
  const after=store.loadKeys(keys).state;if(after.revision!==z.revision||keys.some(k=>C(after.rows[k])!==C(changes[k])))throw Error("LEGACY_CAPTURE_RECHECK_READBACK");
  return summary(after);
 });
}

function v6WorkspaceLegacyCaptureWitnessPage(S,io,census,plan,offset,limit=128){
 const C=S.canonical,H=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
 if(!plan||!H(plan.seal)||!census||!Array.isArray(census.objects)||!Number.isSafeInteger(offset)||offset<0||offset>census.objects.length||!Number.isSafeInteger(limit)||limit<1||limit>256||!io.storage||io.current()!==true||io.scopeCurrent(plan)!==true)return null;
 const {seal,...b}=plan;
 if(seal!==io.digest(C(b))||plan.kind!=="WORKSPACE_LEGACY_CAPTURE_V1"||plan.ownerApproved!==true||plan.censusSha256!==io.digest(C(census)))return null;
 const current=()=>io.current()===true&&io.scopeCurrent(plan)===true;
 return io.lock(()=>{
  if(!current())return null;
  const store=S.build({...io.storage,lock:f=>f()},"v6_legacy_capture_"+seal),h=store.loadHeader(),total=census.objects.length;
  if(!h||h.state.planSeal!==seal||h.state.total!==total||h.state.cursor!==total||h.state.captured+h.state.held!==total)return null;
  const end=Math.min(total,offset+limit),items=census.objects.slice(offset,end),keys=items.map((x,i)=>io.digest(C([seal,offset+i,x.id]))),page=store.loadKeys(keys);
  if(page.state.revision!==h.state.revision)return null;
  const witnesses=[];let held=0;
  for(let i=0;i<items.length;i++){
   const x=page.state.rows[keys[i]],item=items[i];
   if(!x||x.index!==offset+i||x.itemPin!==io.digest(C(item))||!["CAPTURED","HOLD"].includes(x.phase))return null;
   if(x.phase==="HOLD"){held++;continue;}
   const w=x.witness;
   if(w?.sourceId!==item.id||w.backupParentId!==plan.binding.folderId||w.sourceVersion!==x.pin?.sourceVersion||w.sourceParentId!==x.pin.sourceParentId||w.mime!==x.pin.mime||!H(w.sha256)||!H(x.transferKey)||x.originalHistoryVerified!==false)return null;
   witnesses.push(w);
  }
  if(!current()||store.loadHeader().state.revision!==h.state.revision)return null;
  return {kind:"WORKSPACE_LEGACY_CAPTURE_WITNESS_PAGE_V1",planSeal:seal,offset,nextOffset:end,total,witnesses,held,complete:end===total,ownerApproved:false,gatePassed:false,releaseAuthorized:false};
 });
}

function testV6WorkspaceLegacyCaptureStep(S){
 const C=S.canonical,out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},fails=f=>{try{f();return false}catch(_){return true}},digest=s=>{let h=2166136261;for(const x of s)h=Math.imul(h^x.charCodeAt(0),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8)},D=b=>digest(b.join(",")),bytes=[1,2],sha=D(bytes);
 const census={objects:[{id:"a",recordedVersions:["2","3"]},{id:"b",recordedVersions:[]}],holds:["DISCOVERY_INCOMPLETE"]},binding={writerId:"writer",rootId:"root",folderId:"backup",journalFolderId:"journal",scope:"PRIVATE_ISOLATED",approved:true,maxBytes:100},body={schema:1,kind:"WORKSPACE_LEGACY_CAPTURE_V1",ownerApproved:true,binding,censusSha256:digest(C(census)),sourceParentIds:["src"]},plan={...body,seal:digest(C(body))};
 function fixture(){
  const objects=new Map(),heads=new Map(),stage=new Map(),journalRows=new Map(),f={live:true,seq:0,alloc:0,writes:0,version:"3",lose:false,fail:false,parent:"src",native:false,checksum:true,reads:0};
  const journal={get:k=>journalRows.get(k)||null,put:(k,v)=>journalRows.set(k,v)};
  const meta=k=>k==="backup"?{id:k,mime:"application/vnd.google-apps.folder",ownedByMe:true,shared:false,trashed:false}:stage.has(k)?stage.get(k).meta:{id:k,name:"source.txt",mime:f.native?"application/vnd.google-apps.document":"text/plain",version:f.version,size:"2",parents:[f.parent],trashed:false,ownedByMe:true,shared:false,canDownload:true,...(f.checksum?{sha256Checksum:sha}:{})};
  const io={digest,digestText:digest,digestBytes:D,current:()=>f.live,scopeCurrent:()=>f.live,lock:fn=>fn(),checkBinding:()=>f.live,meta,privateOwnerOnly:()=>true,readSource:()=>{f.reads++;return bytes.slice();},reserve:()=>{},allocateId:()=>"copy"+(++f.alloc),readPrivate:k=>stage.get(k)||null,createPrivate:(j,bs,b)=>{if(f.fail)throw Error("before send");f.writes++;stage.set(j.objectId,{meta:{id:j.objectId,name:j.name,mime:j.mime,version:"1",size:String(bs.length),parents:[b.folderId],ownedByMe:true,shared:false,trashed:false,canDownload:true,sha256Checksum:sha,appProperties:{novelV6Intent:j.key,novelV6Writer:b.writerId}},bytes:bs});if(f.lose){f.lose=false;throw Error("lost response");}},storage:{digest,head:k=>heads.get(k)||null,setHead:(k,v)=>heads.set(k,v),put:(k,v)=>{let id="o"+(++f.seq);objects.set(id,v);return id;},get:k=>objects.get(k)}};
  io.transfer=(b,p,current)=>v6WorkspaceLegacyCaptureTransfer(io,journal,createV6FormatPolicy(),createV6PrivateTransfer(),b,p,current);
  f.step=()=>runV6WorkspaceLegacyCaptureStep(S,io,census,plan);f.page=(offset=0,limit=1)=>v6WorkspaceLegacyCaptureWitnessPage(S,io,census,plan,offset,limit);f.recheck=(n=1)=>runV6WorkspaceLegacyCapturedRecheck(S,io,census,plan,n);f.stage=stage;return f;
 }
 let f=fixture();ok("approved current RAW capture reuses existing private transfer and separate history hold",f.step().captured===1&&f.writes===1);
 ok("no witness export before complete sweep",!f.page());
 ok("automatic recheck refuses unfinished capture",f.recheck().status==="LEGACY_CAPTURE_RECHECK_CAPTURE_INCOMPLETE");
 ok("next item automatic and no manual backup map",f.step().captured===2&&f.writes===2&&f.step().status==="LEGACY_CAPTURE_SWEEP_COMPLETE");
 const p0=f.page(),p1=f.page(1);ok("completed capture witness pages generated without manual mappings or approval",p0.witnesses.length===1&&p0.witnesses[0].sourceId==="a"&&p1.witnesses[0].sourceId==="b"&&p1.complete===true&&p0.ownerApproved===false&&p0.gatePassed===false);
 const reads=f.reads;ok("automatic recheck uses capture rows without caller witness map or extra grant",f.recheck().verified===1&&f.reads===reads);
 ok("recheck resumes second item with exact checksums",f.recheck().checksumOnly===2&&f.reads===reads);
 ok("completed snapshot never clears original history",f.recheck().pendingUnpreserved===2&&f.recheck().gatePassed===false);
 f=fixture();f.step();f.step();f.checksum=false;const before=f.reads;ok("missing provider checksum falls back to independently read bytes",f.recheck().bytesRead===1&&f.reads===before+2);
 f=fixture();f.step();f.step();f.version="4";ok("changed source version remains held",f.recheck().held===1&&f.recheck().verified===0);
 f=fixture();f.step();f.step();f.live=false;ok("revoked capture grant blocks recheck",f.recheck().status==="LEGACY_CAPTURE_RECHECK_SCOPE_REQUIRED");
 f=fixture();f.lose=true;ok("lost response retains capture intent",fails(()=>f.step())&&f.writes===1);ok("reserved backup recovered without duplicate",f.step().captured===1&&f.alloc===1&&f.writes===1);
 f=fixture();f.lose=true;fails(()=>f.step());f.version="4";ok("changed original after lost response held, prior backup retained",f.step().held===1&&f.writes===1&&f.stage.size===1);
 f=fixture();f.fail=true;ok("pre-send failure preserves intent",fails(()=>f.step())&&f.alloc===1&&f.writes===0);f.fail=false;ok("restart uses same reserved ID",f.step().captured===1&&f.alloc===1&&f.writes===1);
 f=fixture();f.native=true;ok("native export cannot masquerade as original RAW",f.step().held===1&&f.alloc===0);
 f=fixture();f.parent="outside";ok("unapproved parent no transfer",f.step().held===1&&f.alloc===0);
 f=fixture();f.live=false;ok("revoked plan no transfer",f.step().status==="LEGACY_CAPTURE_SCOPE_REQUIRED"&&f.alloc===0);
 return out;
}


// Native relocation never transfers or replaces the original. The same
// Drive file ID is retained even if history listings are incomplete.
// This core is transport-independent; an actual atomic parent CAS must
// be independently proven before any production move is permitted.
function v6WorkspaceNativeRelocationObservation(S,io,entry,parentId){
 const C=S.canonical,H=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),version=x=>typeof x==="string"&&/^[0-9]{1,40}$/.test(x);
 if(!entry||!id(entry.sourceId)||!id(parentId)||io.current()!==true)return null;
 const m=io.meta(entry.sourceId,true),folder=io.folder(parentId),acl=io.acl(entry.sourceId);
 if(!m||m.id!==entry.sourceId||m.mime!=="application/vnd.google-apps.document"||!version(m.version)||m.trashed!==false||m.ownedByMe!==true||m.shared!==false||m.driveId||C(m.parents)!==C([parentId])||!folder||folder.id!==parentId||folder.ownerOnly!==true||folder.ancestryVerified!==true||!H(folder.ancestrySha256)||!acl||acl.ownerOnly!==true||!H(acl.sha256)||acl.complete!==true||typeof m.name!=="string"||!m.name)return null;
 const doc=io.document(entry.sourceId);
 if(doc?.documentId!==entry.sourceId)return null;
 const structure=inspectV6NativeDocument(doc,io.digestText),revisions=io.visibleRevisions(entry.sourceId);
 if(!H(structure.sha256)||!revisions||revisions.complete!==true||!Array.isArray(revisions.ids)||revisions.ids.length>10000||new Set(revisions.ids).size!==revisions.ids.length||!revisions.ids.every(id)||!revisions.ids.length||io.current()!==true)return null;
 // Both reads bracket the structure and visible revision observation.
 const after=io.meta(entry.sourceId,true),endFolder=io.folder(parentId),endAcl=io.acl(entry.sourceId);
 if(C(after)!==C(m)||C(endFolder)!==C(folder)||C(endAcl)!==C(acl)||io.current()!==true)return null;
 return {sourceId:m.id,parentId,version:m.version,name:m.name,metadataSha256:io.digest(C(m)),aclSha256:acl.sha256,ancestrySha256:folder.ancestrySha256,structureSha256:structure.sha256,visibleRevisionIds:revisions.ids.slice().sort(),providerHistoryMayBeIncomplete:true,originalHistoryVerified:false};
}

// A bounded, immutable PRIVATE plan, based on previously captured original
// coverage AND a separately verified current source and destination route.
// A logical fallback is only an index candidate, never a completed migration.
// Read immutable historical preview evidence without resurrecting its grant.
function v6WorkspaceCompletedPreview(S,storage,anchor){
 const C=S.canonical,H=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x);
 if(!anchor||!H(anchor.planSeal)||!H(anchor.coveragePin)||!id(anchor.workspaceRootId))return null;
 const scope="v6_native_relocation_plan_"+anchor.planSeal,z=S.build({...storage,lock:f=>f()},scope).load(),h=z?.state;
 if(!h||h.planSeal!==anchor.planSeal||h.coveragePin!==anchor.coveragePin||!Number.isSafeInteger(h.total)||h.total<0||h.total>100000||h.cursor!==h.total||Object.keys(h.rows||{}).length!==h.total)return null;
 const entries=[],ids=new Set(),paths=new Set();
 for(const [k,r] of Object.entries(h.rows)){
  if(!r||!Number.isSafeInteger(r.index)||r.index<0||r.index>=h.total||entries[r.index]||![r.sourceId,r.sourceParentId,r.destinationParentId].every(id)||!H(r.coverageRowSha256)||!v6WorkspaceLegacyAssociationPath(r.relativePath)||!/\.(md|txt)$/.test(r.relativePath)||ids.has(r.sourceId)||paths.has(r.relativePath.normalize("NFC").toLowerCase())||r.originalIdMustRemain!==true||r.originalHistoryVerified!==false)return null;
  const e={sourceId:r.sourceId,sourceParentId:r.sourceParentId,destinationParentId:r.destinationParentId,relativePath:r.relativePath,coverageRowSha256:r.coverageRowSha256};
  if(k!==storage.digest(C([anchor.planSeal,r.index,r.sourceId]))||r.entryPin!==storage.digest(C(e)))return null;
  entries[r.index]=e;ids.add(e.sourceId);paths.add(e.relativePath.normalize("NFC").toLowerCase());
 }
 const body={schema:1,kind:"WORKSPACE_NATIVE_RELOCATION_PREVIEW_V1",ownerApproved:true,workspaceRootId:anchor.workspaceRootId,coveragePin:anchor.coveragePin,entries};
 if(storage.digest(C(body))!==anchor.planSeal||C(storage.head(scope))!==C(z.ptr))return null;
 return {scope,ptr:z.ptr,pin:storage.digest(C(z.ptr)),entries};
}
// Separately approved monotonic extension only: every original identity,
// exact route and actual parent survives, including previously held rows.
function v6WorkspaceLogicalExtensionCheck(S,io,anchor,plan,grant){
 const C=S.canonical,H=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
 if(!grant||!anchor||!plan||io.current()!==true||io.extensionScopeCurrent?.(grant)!==true)return null;
 const {seal,...b}=grant;
 if(C(Object.keys(b).sort())!==C(["schema","kind","ownerApproved","writerId","previousIndexPin","previousPlanSeal","nextPlanSeal","nextCoveragePin","workspaceRootId","policySha256"].sort())||grant.schema!==1||grant.kind!=="WORKSPACE_LOGICAL_INDEX_EXTENSION_GRANT_V1"||grant.ownerApproved!==true||typeof grant.writerId!=="string"||!H(seal)||seal!==io.digest(C(b))||!H(grant.policySha256)||grant.previousPlanSeal!==anchor.planSeal||grant.nextPlanSeal!==plan.seal||grant.nextCoveragePin!==plan.coveragePin||grant.workspaceRootId!==anchor.workspaceRootId||plan.workspaceRootId!==anchor.workspaceRootId)return null;
 const old=v6WorkspaceCompletedPreview(S,io.storage,anchor);
 if(!old||old.pin!==grant.previousIndexPin)return null;
 const next=new Map(plan.entries.map(e=>[e.sourceId,e])),aliases=p=>[p,p.replace(/\.(md|txt)$/i,""),p.replace(/\.(md|txt)$/i,p.endsWith(".md")?".txt":".md")].map(x=>x.normalize("NFC").toLowerCase()),owners=new Map();
 for(const e of plan.entries){
  if(!v6WorkspaceLegacyAssociationPath(e.relativePath)||!/\.(md|txt)$/.test(e.relativePath))return null;
  for(const k of aliases(e.relativePath)){if(owners.has(k)&&owners.get(k)!==e.sourceId)return null;owners.set(k,e.sourceId);}
 }
 if(next.size!==plan.entries.length||old.entries.some(e=>{const n=next.get(e.sourceId);return !n||n.relativePath!==e.relativePath||n.sourceParentId!==e.sourceParentId||n.destinationParentId!==e.destinationParentId;}))return null;
 const pending={previousIndexPin:old.pin,previousPlanSeal:anchor.planSeal,nextPlanSeal:plan.seal,nextCoveragePin:plan.coveragePin,grantSeal:seal};
 if(anchor.pendingExtension&&C(anchor.pendingExtension)!==C(pending))return null;
 return {pending,old,current:()=>io.current()===true&&io.extensionScopeCurrent(grant)===true&&C(io.storage.head(old.scope))===C(old.ptr)};
}

function runV6WorkspaceNativeRelocationPlan(S,io,plan,limit=2){
 const C=S.canonical,H=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),out=(status,x={})=>({status,...x,sourceWrites:0,gatePassed:false,releaseAuthorized:false,originalHistoryVerified:false});
 if(!plan||!io.storage||typeof io.lock!=="function"||!Number.isSafeInteger(limit)||limit<1||limit>8)return out("NATIVE_RELOCATION_PLAN_REQUIRED");
 const {seal,...body}=plan;
 if(C(Object.keys(body).sort())!==C(["schema","kind","ownerApproved","workspaceRootId","coveragePin","entries"].sort())||plan.schema!==1||plan.kind!=="WORKSPACE_NATIVE_RELOCATION_PREVIEW_V1"||plan.ownerApproved!==true||!id(plan.workspaceRootId)||!H(plan.coveragePin)||!H(seal)||seal!==io.digest(C(body))||!Array.isArray(plan.entries)||plan.entries.length>100000)return out("NATIVE_RELOCATION_PLAN_REQUIRED");
 const approved=JSON.parse(C(plan)),items=approved.entries,total=items.length,paths=new Set(),sources=new Set(),validPath=p=>typeof p==="string"&&p.startsWith("小說/")&&!p.includes("\\")&&!p.split("/").some(x=>!x||x==="."||x===".."||["00_操作入口","衍生閱讀","99_待分類","Drive原生來源封存","核驗清冊","同步維護原件"].includes(x))&&p.length<=2048&&!/[\x00-\x1f\x7f]/.test(p);
 for(const x of items){if(!x||C(Object.keys(x).sort())!==C(["sourceId","sourceParentId","destinationParentId","relativePath","coverageRowSha256"].sort())||![x.sourceId,x.sourceParentId,x.destinationParentId].every(id)||[x.sourceParentId,x.destinationParentId,approved.workspaceRootId].includes(x.sourceId)||!validPath(x.relativePath)||!H(x.coverageRowSha256)||sources.has(x.sourceId)||paths.has(x.relativePath.normalize("NFC").toLowerCase()))return out("NATIVE_RELOCATION_PLAN_REQUIRED");sources.add(x.sourceId);paths.add(x.relativePath.normalize("NFC").toLowerCase());}
 const current=()=>io.current()===true&&io.scopeCurrent(approved)===true&&io.coverageCurrent(approved.coveragePin)===true;
 if(!current())return out("NATIVE_RELOCATION_SCOPE_REQUIRED");
 return io.lock(()=>{
  if(!current())return out("NATIVE_RELOCATION_SCOPE_REQUIRED");
  // Reservation latch precedes the preview. Revoking its property or
  // interrupting an incomplete preview must never turn known originals
  // into "missing" physical targets. Replacement needs audited lineage.
  const anchorScope="v6_workspace_logical_index_anchor",anchorStore=S.build({...io.storage,lock:f=>f(),setHead:(k,v)=>{if(!current())throw Error("NATIVE_RELOCATION_REVOKED");io.storage.setHead(k,v);}},anchorScope);
  const anchorBody={schema:1,scope:anchorScope,planSeal:seal,coveragePin:approved.coveragePin,workspaceRootId:approved.workspaceRootId,revision:0,rows:{},receipts:{}};
  let anchor=anchorStore.loadHeader();
  if(!anchor){anchorStore.transaction(null,()=>anchorBody);anchor=anchorStore.loadHeader();}
  if(!anchor||anchor.state.workspaceRootId!==approved.workspaceRootId)return out("NATIVE_RELOCATION_INDEX_REPLACEMENT_REVIEW");
  let extension=null;
  if(anchor.state.planSeal!==seal||anchor.state.coveragePin!==approved.coveragePin){
   extension=v6WorkspaceLogicalExtensionCheck(S,{...io,current},anchor.state,approved,io.extensionGrant?.());
   if(!extension)return out("NATIVE_RELOCATION_INDEX_REPLACEMENT_REVIEW");
   if(!anchor.state.pendingExtension){
    anchorStore.transaction(anchor.state.revision,t=>({...t,revision:t.revision+1,pendingExtension:extension.pending}));
    anchor=anchorStore.loadHeader();
   }
   if(!anchor||C(anchor.state.pendingExtension)!==C(extension.pending)||!extension.current())return out("NATIVE_RELOCATION_EXTENSION_REVIEW");
  }else if(anchor.state.pendingExtension)return out("NATIVE_RELOCATION_EXTENSION_PENDING");
  const extensionCurrent=()=>!extension||extension.current()&&C(io.storage.head(anchorScope))===C(anchor.ptr);
  const scope="v6_native_relocation_plan_"+seal,store=S.build({...io.storage,lock:f=>f(),setHead:(k,v)=>{if(!current())throw Error("NATIVE_RELOCATION_REVOKED");io.storage.setHead(k,v);}},scope);
  let h=store.loadHeader();
  if(!h){store.transaction(null,()=>({schema:1,scope,revision:0,planSeal:seal,coveragePin:approved.coveragePin,total,cursor:0,counts:{},rows:{},receipts:{}}));h=store.loadHeader();}
  const q=h.state;
  if(q.planSeal!==seal||q.coveragePin!==approved.coveragePin||q.total!==total||!Number.isSafeInteger(q.cursor)||q.cursor<0||q.cursor>total||Object.values(q.counts).some(x=>!Number.isSafeInteger(x)||x<0)||Object.values(q.counts).reduce((a,b)=>a+b,0)!==q.cursor)throw Error("NATIVE_RELOCATION_CHECKPOINT");
  const summary=z=>{
   if(z.cursor===total&&extension){
    if(!current()||!extensionCurrent())return out("NATIVE_RELOCATION_EXTENSION_REVIEW");
    const next=v6WorkspaceCompletedPreview(S,io.storage,{planSeal:seal,coveragePin:approved.coveragePin,workspaceRootId:approved.workspaceRootId});
    if(!next)return out("NATIVE_RELOCATION_EXTENSION_REVIEW");
    const ancestors=[...(anchor.state.ancestors||[]),{indexPin:extension.old.pin,planSeal:anchor.state.planSeal,coveragePin:anchor.state.coveragePin,entryCount:extension.old.entries.length,grantSeal:extension.pending.grantSeal,nextPlanSeal:seal,nextIndexPin:next.pin}];
    if(ancestors.length>10000||new Set(ancestors.map(x=>x.indexPin)).size!==ancestors.length)return out("NATIVE_RELOCATION_EXTENSION_REVIEW");
    anchorStore.transaction(anchor.state.revision,t=>{if(!extensionCurrent()||!current())throw Error("NATIVE_RELOCATION_EXTENSION_CAS");const {pendingExtension,...rest}=t;return {...rest,revision:t.revision+1,planSeal:seal,coveragePin:approved.coveragePin,ancestors};});
    const back=anchorStore.loadHeader();
    if(!back||back.state.planSeal!==seal||back.state.coveragePin!==approved.coveragePin||C(back.state.ancestors)!==C(ancestors)||back.state.pendingExtension||!current())throw Error("NATIVE_RELOCATION_EXTENSION_READBACK");
   }
   return out(z.cursor===total?"NATIVE_RELOCATION_PREVIEW_COMPLETE":"NATIVE_RELOCATION_PREVIEW_PROGRESS",{cursor:z.cursor,total,counts:z.counts,snapshotOnly:true,requiresSeparateW5Authority:true});
  };
  if(q.cursor===total)return summary(q);
  const end=Math.min(total,q.cursor+limit),batch=items.slice(q.cursor,end),keys=batch.map((x,i)=>io.digest(C([seal,q.cursor+i,x.sourceId]))),prior=store.loadKeys(keys),changes={},counts={...q.counts};
  if(prior.state.revision!==q.revision)throw Error("NATIVE_RELOCATION_CAS");
  for(let i=0;i<batch.length;i++){
   if(!current()||!extensionCurrent())return out("NATIVE_RELOCATION_REVOKED");
   const e=batch[i],k=keys[i],coverage=io.coverageRow(e.sourceId,approved.coveragePin),route=io.route(e,approved.workspaceRootId);
   if(prior.state.rows[k])throw Error("NATIVE_RELOCATION_DUPLICATE");
   let classification="COVERAGE_OR_ROUTE_REVIEW",before=null,destination=null;
   // The reader must return an actual sealed coverage row from the fixed
   // private checkpoint, not a caller assertion of preservation.
   if(coverage?.sourceId===e.sourceId&&coverage.originalIdMustRemain===true&&coverage.originalHistoryVerified===false&&coverage.classification==="NATIVE_ARCHIVE_SNAPSHOT_KEEP_ORIGINAL_ID"&&io.digest(C(coverage.row))===e.coverageRowSha256&&coverage.row?.classification===coverage.classification&&coverage.row?.sourceVersion===coverage.sourceVersion&&route?.verified===true&&route.sourceId===e.sourceId&&route.destinationParentId===e.destinationParentId&&route.relativePath===e.relativePath&&route.rootId===approved.workspaceRootId&&H(route.sha256)){
    before=v6WorkspaceNativeRelocationObservation(S,{...io,current},e,e.sourceParentId);
    destination=io.folder(e.destinationParentId);
    if(!before||before.version!==coverage.sourceVersion)classification="ORIGINAL_CHANGED_OR_ACCESS_REVIEW";
    else if(!destination||destination.id!==e.destinationParentId||destination.ownerOnly!==true||destination.ancestryVerified!==true||destination.rootId!==approved.workspaceRootId||!H(destination.ancestrySha256))classification="DESTINATION_ACL_OR_ANCESTRY_REVIEW";
    else if(e.sourceParentId===e.destinationParentId)classification="ALREADY_LOCATED_KEEP_ORIGINAL";
    else if(io.destinationAbsent(e,before.name)!==true)classification="DESTINATION_COLLISION_REVIEW";
    else if(io.atomicParentCASVerified(e)!==true)classification="KEEP_IN_PLACE_ATOMIC_MOVE_UNPROVEN";
    else classification="SAME_ID_MOVE_CANDIDATE";
   }
   counts[classification]=(counts[classification]||0)+1;
   // IDs and evidence live ONLY in the private checkpoint. No public
   // source mapping, no actual shortcut, no change to synchronization routes.
   changes[k]={index:q.cursor+i,entryPin:io.digest(C(e)),sourceId:e.sourceId,relativePath:e.relativePath,sourceParentId:e.sourceParentId,destinationParentId:e.destinationParentId,classification,before,destinationAncestrySha256:destination?.ancestrySha256||null,routeSha256:route?.sha256||null,coverageRowSha256:e.coverageRowSha256,originalIdMustRemain:true,originalHistoryVerified:false,logicalIndexOnly:classification==="KEEP_IN_PLACE_ATOMIC_MOVE_UNPROVEN"};
  }
  if(!current())return out("NATIVE_RELOCATION_REVOKED");
  const z=store.transactionKeys(q.revision,keys,t=>{if(!current()||!extensionCurrent()||t.cursor!==q.cursor)throw Error("NATIVE_RELOCATION_CAS");for(const k of keys){if(t.rows[k])throw Error("NATIVE_RELOCATION_DUPLICATE");t.rows[k]=changes[k];}return {...t,revision:t.revision+1,cursor:end,counts};}).state;
  const back=store.loadKeys(keys).state;if(back.revision!==z.revision||keys.some(k=>C(back.rows[k])!==C(changes[k])))throw Error("NATIVE_RELOCATION_READBACK");
  return summary(back);
 });
}

// Private logical-route readback: one completed preview manifest, bounded
// rows, metadata-only freshness when the captured exact version survives.
// A returned route is an index candidate, not a writer/publishing authority.
function v6WorkspaceNativeRelocationIndexPage(S,io,plan,offset=0,limit=4){
 const C=S.canonical,H=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),out=(status,x={})=>({status,...x,sourceWrites:0,publicationAuthorized:false,gatePassed:false,releaseAuthorized:false,originalHistoryVerified:false});
 if(!plan||!H(plan.seal)||!H(plan.coveragePin)||!Array.isArray(plan.entries)||plan.entries.length>100000||!Number.isSafeInteger(offset)||offset<0||offset>plan.entries.length||!Number.isSafeInteger(limit)||limit<1||limit>8||!io.storage||typeof io.lock!=="function")return out("NATIVE_RELOCATION_INDEX_SCOPE_REQUIRED");
 const {seal,...body}=plan;
 if(plan.schema!==1||plan.kind!=="WORKSPACE_NATIVE_RELOCATION_PREVIEW_V1"||plan.ownerApproved!==true||seal!==io.digest(C(body)))return out("NATIVE_RELOCATION_INDEX_SCOPE_REQUIRED");
 const approved=JSON.parse(C(plan)),current=()=>io.current()===true&&io.scopeCurrent(approved)===true&&io.coverageCurrent(approved.coveragePin)===true;
 if(!current())return out("NATIVE_RELOCATION_INDEX_SCOPE_REQUIRED");
 return io.lock(()=>{
  if(!current())return out("NATIVE_RELOCATION_INDEX_SCOPE_REQUIRED");
  const scope="v6_native_relocation_plan_"+seal,store=S.build({...io.storage,lock:f=>f()},scope),h=store.loadHeader(),total=approved.entries.length;
  if(!h||h.state.planSeal!==seal||h.state.coveragePin!==approved.coveragePin||h.state.total!==total||h.state.cursor!==total)return out("NATIVE_RELOCATION_INDEX_PREVIEW_INCOMPLETE");
  const stable=()=>current()&&C(io.storage.head(scope))===C(h.ptr),end=Math.min(total,offset+limit),entries=approved.entries.slice(offset,end),keys=entries.map((e,i)=>io.digest(C([seal,offset+i,e.sourceId]))),page=store.loadKeys(keys),routes=[],holds={};
  if(C(page.ptr)!==C(h.ptr))return out("NATIVE_RELOCATION_INDEX_REVIEW");
  const hold=k=>{holds[k]=(holds[k]||0)+1;};
  for(let i=0;i<entries.length;i++){
   const e=entries[i],r=page.state.rows[keys[i]];
   if(!stable())return out("NATIVE_RELOCATION_INDEX_REVOKED");
   if(!r||r.index!==offset+i||r.entryPin!==io.digest(C(e))||r.sourceId!==e.sourceId||r.relativePath!==e.relativePath||r.sourceParentId!==e.sourceParentId||r.destinationParentId!==e.destinationParentId||r.originalIdMustRemain!==true||r.originalHistoryVerified!==false)throw Error("NATIVE_RELOCATION_INDEX_ROW");
   if(r.classification!=="KEEP_IN_PLACE_ATOMIC_MOVE_UNPROVEN"||r.logicalIndexOnly!==true){hold("NOT_IN_PLACE_INDEX_CANDIDATE");continue;}
   const m=io.meta(e.sourceId,true),a=io.acl(e.sourceId),f=io.folder(e.sourceParentId),d=io.folder(e.destinationParentId),route=io.route(e,approved.workspaceRootId),b=r.before;
   if(!b||m?.id!==e.sourceId||m.version!==b.version||io.digest(C(m))!==b.metadataSha256||a?.complete!==true||a.ownerOnly!==true||a.sha256!==b.aclSha256||f?.ancestrySha256!==b.ancestrySha256||d?.ancestrySha256!==r.destinationAncestrySha256||route?.verified!==true||route.sha256!==r.routeSha256||io.destinationAbsent(e,b.name)!==true||C(io.meta(e.sourceId,true))!==C(m)||!stable()){hold("IN_PLACE_INDEX_STALE_OR_COLLISION");continue;}
   routes.push({sourceId:e.sourceId,sourceVersion:m.version,actualParentId:e.sourceParentId,relativePath:e.relativePath,previewRowSha256:io.digest(C(r)),originalIdMustRemain:true,providerHistoryMayBeIncomplete:true,logicalIndexOnly:true,publicationAuthorized:false,writes:[]});
  }
  if(!stable())return out("NATIVE_RELOCATION_INDEX_REVOKED");
  return out("NATIVE_RELOCATION_PRIVATE_INDEX_PAGE",{privateOnly:true,previewPin:io.digest(C(h.ptr)),offset,nextOffset:end,total,routes,holds,complete:end===total});
 });
}

// Read-only provider route proof. Folder identity and private ancestry are
// checked all the way to My Drive; the intended destination path must match
// the existing workspace naming policy. No metadata PATCH is exposed.
function createV6WorkspaceNativeRelocationReader(S,io,policy){
 const C=S.canonical,id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),norm=x=>String(x).normalize("NFC").toLowerCase(),name=x=>typeof x==="string"&&x.length>0&&x!=="."&&x!==".."&&!/[\/\\\x00-\x1f\x7f]/.test(x),deny=new Set(policy.excludedIds||[]),reserved=new Set(["00_操作入口","99_待分類","Drive原生來源封存","Drive來源保全_非正史","05_Gemini_最新版閱讀分卷","04_Gemini_01總檔五冊_2026-11-07","99_原文匯出","衍生閱讀","核驗清冊","同步維護原件"]);
 const current=()=>io.current()===true;
 const owner=m=>m&&m.ownedByMe===true&&m.shared===false&&m.trashed===false&&!m.driveId;
 function folder(k){
  if(!id(k)||!current()||![policy.myDriveId,policy.workspaceId,policy.writeRootId].every(id)||new Set([policy.myDriveId,policy.workspaceId,policy.writeRootId]).size!==3)return null;
  const chain=[],seen=new Set();
  for(let at=k;chain.length<64;){
   if(!current()||!id(at)||seen.has(at)||deny.has(at)&&at!==policy.myDriveId)return null;seen.add(at);
   const m=io.meta(at,true),acl=io.acl(at);
   if(!owner(m)||m.id!==at||m.mime!=="application/vnd.google-apps.folder"||!name(m.name)||acl?.complete!==true||acl.ownerOnly!==true||!/^([a-f0-9]{64})$/.test(acl.sha256||""))return null;
   const parents=m.parents||[];
   if(at===policy.myDriveId&&parents.length!==0||at!==policy.myDriveId&&(parents.length!==1||!id(parents[0])))return null;
   chain.push({id:at,name:m.name,parents,aclSha256:acl.sha256});
   if(at===policy.myDriveId)break;
   at=parents[0];
  }
  if(chain[chain.length-1]?.id!==policy.myDriveId)return null;
  const path=chain.slice().reverse(),pos=path.findIndex(x=>x.id===policy.writeRootId),workspace=pos===2&&path[1].id===policy.workspaceId&&path[1].name==="Novel_小說工作區"&&path[2].name==="小說";
  const parts=workspace?path.slice(3).map(x=>x.name):null;
  if(workspace&&(parts.some(x=>reserved.has(x))||path.slice(1).some(x=>deny.has(x.id))))return null;
  // On destination paths, prove normalized sibling uniqueness at each hop.
  if(workspace)for(let i=1;i<path.length;i++){
   const page=io.list(path[i-1].id);
   if(page?.complete!==true||!Array.isArray(page.items)||page.items.some(x=>!id(x.id)||!name(x.name)))return null;
   const matches=page.items.filter(x=>norm(x.name)===norm(path[i].name));
   if(matches.length!==1||matches[0].id!==path[i].id)return null;
  }
  if(!current())return null;
  return {id:k,ownerOnly:true,ancestryVerified:true,rootId:workspace?policy.writeRootId:policy.myDriveId,parts,ancestrySha256:io.digest(C(path))};
 }
 function leaf(m,approvedExt=null){
  if(!m||!name(m.name))return null;
  if(m.mime!=="application/vnd.google-apps.document")return m.name;
  const explicit=policy.nativeBindings?.[m.id]?.extension,ext=explicit||approvedExt||policy.defaultNativeExtension;
  if(explicit&&approvedExt&&explicit!==approvedExt)return null;
  if(!["md","txt"].includes(ext)||/\.(md|txt)$/i.test(m.name)&&!m.name.endsWith("."+ext))return null;
  return m.name.endsWith("."+ext)?m.name:m.name+"."+ext;
 }
 function route(entry,root){
  if(!current()||root!==policy.writeRootId||deny.has(entry.sourceId)||!id(entry.sourceId)||!id(entry.destinationParentId))return null;
  const m=io.meta(entry.sourceId,true),d=folder(entry.destinationParentId),ext=/\.(md|txt)$/.exec(entry.relativePath||"")?.[1],n=ext&&leaf(m,ext);
  if(!owner(m)||m.id!==entry.sourceId||m.mime!=="application/vnd.google-apps.document"||!n||!d||d.rootId!==root||!d.parts?.length||["小說",...d.parts,n].join("/")!==entry.relativePath)return null;
  const body={sourceId:m.id,destinationParentId:d.id,relativePath:entry.relativePath,rootId:root,ancestrySha256:d.ancestrySha256};
  return {...body,verified:true,sha256:io.digest(C(body))};
 }
 function destinationAbsent(entry,sourceName){
  if(!current()||!name(sourceName)||!id(entry.destinationParentId))return false;
  const r=io.list(entry.destinationParentId),target=entry.relativePath.split("/").pop();
  if(r?.complete!==true||!Array.isArray(r.items)||r.items.some(x=>!id(x.id)||!name(x.name)))return false;
  const stem=target.replace(/\.(md|txt)$/i,""),names=new Set([sourceName,target,stem,stem+".md",stem+".txt"].map(norm));
  return r.items.every(x=>x.id===entry.sourceId||!names.has(norm(x.name))&&!names.has(norm(leaf(x)||x.name)))&&current();
 }
 // No provider-proven atomic parent CAS is available here. Retain the
 // original and produce the exact private index candidate instead.
 return {folder,route,destinationAbsent,atomicParentCASVerified:()=>false};
}

// Private bulk proposal output. Store rows, not a giant Script Property.
// The draft is reconstructed and independently digested from those rows;
// only the separately approved relocation preview grant can activate it.
// Cumulative reservations are intentionally monotonic. A later snapshot
// may add new original IDs or paths but cannot release earlier uncertainty.
// The separately audited retirement/rebinding flow must prove any removal.
function v6WorkspaceLegacyAssociationReservations(S,io,rootId,proposalPin,reservations){
 const C=S.canonical,H=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,160}$/.test(x)&&!Object.prototype.hasOwnProperty.call(Object.prototype,x),scope="v6_workspace_legacy_association_reservations",out=status=>({status,sourceWrites:0,publicationAuthorized:false});
 if(!id(rootId)||!H(proposalPin)||!Array.isArray(reservations)||reservations.length>100000||!io.current())return out("LEGACY_RESERVATION_INPUT_REQUIRED");
 const store=S.build({...io,lock:f=>f(),setHead:(k,v)=>{if(!io.current())throw Error("LEGACY_RESERVATION_REVOKED");io.setHead(k,v);}},scope),old=store.load(),previous=old?.state;
 if(previous&&(previous.workspaceRootId!==rootId||previous.publicationAuthorized!==false||!Array.isArray(previous.ancestors)||previous.ancestors.some(x=>!H(x))))return out("LEGACY_RESERVATION_ROOT_REVIEW");
 const rows=Object.assign(Object.create(null),previous?.rows||{}),seen=new Set();let changed=0;
 for(const r of reservations){
  if(!r||!id(r.sourceId)||seen.has(r.sourceId)||!Array.isArray(r.paths)||!r.paths.length||r.paths.some(p=>!v6WorkspaceLegacyAssociationPath(p)||!/\.(md|txt)$/.test(p)))return out("LEGACY_RESERVATION_ROW_REVIEW");
  seen.add(r.sourceId);const key=io.digest(C(["LEGACY_RESERVATION_SOURCE",r.sourceId])),p=rows[key];
  if(p&&(p.sourceId!==r.sourceId||!Array.isArray(p.paths)))return out("LEGACY_RESERVATION_ROW_REVIEW");
  const paths=[...new Set([...(p?.paths||[]),...r.paths])].sort(),n={sourceId:r.sourceId,paths};
  if(!p||C(p)!==C(n)){rows[key]=n;changed++;}
 }
 if(previous&&!changed)return {...out("LEGACY_RESERVATIONS_CURRENT"),pin:io.digest(C(old.ptr)),total:Object.keys(rows).length};
 const ancestors=previous?[...new Set([...previous.ancestors,io.digest(C(old.ptr))])]:[];
 if(ancestors.length>10000||Object.keys(rows).length>100000)return out("LEGACY_RESERVATION_CAPACITY_REVIEW");
 const next={schema:1,scope,revision:previous?previous.revision+1:0,workspaceRootId:rootId,ancestors,proposalPin,publicationAuthorized:false,rows,receipts:{}};
 if(!io.current())return out("LEGACY_RESERVATION_REVOKED");
 store.transaction(previous?.revision??null,()=>next);
 const z=store.load();if(C(z.state)!==C(next)||!io.current())throw Error("LEGACY_RESERVATION_READBACK");
 return {...out("LEGACY_RESERVATIONS_SAVED"),pin:io.digest(C(z.ptr)),total:Object.keys(rows).length,changed};
}
function v6WorkspaceLegacyReservationContext(S,storage,valid,rootId,previousPin=null){
 const C=S.canonical,H=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),scope="v6_workspace_legacy_association_reservations",loaded=S.build({...storage,lock:f=>f()},scope).load(),h=loaded?.state,hold=reason=>({status:"HOLD",reason,current:()=>false,index:null});
 if(!valid())return hold("LEGACY_RESERVATION_SCOPE_CHANGED");
 const current=()=>valid()&&C(storage.head(scope))===C(loaded?.ptr||null);
 if(!h)return previousPin?hold("LEGACY_RESERVATION_WITHDRAWN"):{status:"NO_LEGACY_RESERVATIONS",current,index:null};
 const pin=storage.digest(C(loaded.ptr));
 if(h.schema!==1||h.workspaceRootId!==rootId||h.publicationAuthorized!==false||!H(h.proposalPin)||!Array.isArray(h.ancestors)||h.ancestors.some(x=>!H(x))||new Set(h.ancestors).size!==h.ancestors.length||previousPin&&previousPin!==pin&&!h.ancestors.includes(previousPin))return hold("LEGACY_RESERVATION_LINEAGE_REVIEW");
 const claims=[];
 for(const [k,r] of Object.entries(h.rows||{})){
  if(!r||typeof r.sourceId!=="string"||!/^[A-Za-z0-9_-]{1,160}$/.test(r.sourceId)||Object.prototype.hasOwnProperty.call(Object.prototype,r.sourceId)||k!==storage.digest(C(["LEGACY_RESERVATION_SOURCE",r.sourceId]))||!Array.isArray(r.paths)||!r.paths.length||new Set(r.paths).size!==r.paths.length||r.paths.some(p=>!v6WorkspaceLegacyAssociationPath(p)||!/\.(md|txt)$/.test(p)))return hold("LEGACY_RESERVATION_ROW_REVIEW");
  claims.push(r);
 }
 return current()?{status:"LEGACY_RESERVATIONS_PRIVATE_ONLY",current,index:{status:"LEGACY_RESERVATIONS_PRIVATE_ONLY",workspaceRootId:rootId,pin,ancestors:h.ancestors,claims}}:hold("LEGACY_RESERVATION_SCOPE_CHANGED");
}

function v6WorkspacePersistLegacyAssociation(S,io,proposal,input){
 const C=S.canonical,H=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),out=(status,x={})=>({status,...x,sourceWrites:0,publicationAuthorized:false,releaseAuthorized:false,originalHistoryVerified:false});
 if(!proposal||proposal.status!=="LEGACY_ASSOCIATION_PRIVATE_PROPOSAL"||proposal.draft?.ownerApproved!==false||!H(proposal.approvalBodySha256)||!H(input?.stateSha256)||!H(input?.stateBytesSha256)||!H(input?.stateComponentSeal)||!H(input?.policySha256)||!io.current())return out("LEGACY_ASSOCIATION_PROPOSAL_REQUIRED");
 const scope="v6_legacy_association_"+io.digest(C([input.stateSha256,input.stateBytesSha256,proposal.propertiesSha256,proposal.coveragePin,proposal.inventoryRevision,proposal.inventoryEpoch,input.policySha256])),rows=Object.create(null);
 for(const r of proposal.rows){const k=io.digest(C(["LEGACY_ASSOCIATION_ROW",r.sourceId]));if(rows[k])throw Error("LEGACY_ASSOCIATION_DUPLICATE");rows[k]=r;}
 const header={schema:1,scope,binding:io.digest(C([proposal.draft.workspaceRootId,proposal.coveragePin])),input,inventoryRevision:proposal.inventoryRevision,inventoryEpoch:proposal.inventoryEpoch,coveragePin:proposal.coveragePin,workspaceRootId:proposal.draft.workspaceRootId,propertiesSha256:proposal.propertiesSha256,counts:proposal.counts,total:proposal.rows.length,entryCount:proposal.draft.entries.length,approvalBodySha256:proposal.approvalBodySha256,publicationAuthorized:false};
 const store=S.build({...io,lock:f=>f(),setHead:(k,v)=>{if(!io.current())throw Error("LEGACY_ASSOCIATION_REVOKED");io.setHead(k,v);}},scope),old=store.load();
 const comparable=h=>{const {revision,rows,receipts,input,...rest}=h;const {stateComponentSeal,...stableInput}=input;return {...rest,input:stableInput};};
 if(old&&(C(comparable(old.state))!==C(comparable(header))||C(old.state.rows)!==C(rows)))return out("LEGACY_ASSOCIATION_IMMUTABLE_REVIEW");
 if(!old){if(!io.current())return out("LEGACY_ASSOCIATION_REVOKED");store.transaction(null,()=>({...header,revision:0,rows,receipts:{}}));}
 const back=store.load(),pin=io.digest(C(back.ptr)),draft=v6WorkspaceLegacyAssociationDraftReadback(S,io,scope,pin);
 if(!draft||C(draft.draft)!==C(proposal.draft)||!io.current())throw Error("LEGACY_ASSOCIATION_READBACK");
 const latch=v6WorkspaceLegacyAssociationReservations(S,io,header.workspaceRootId,pin,draft.reservations);
 if(!["LEGACY_RESERVATIONS_SAVED","LEGACY_RESERVATIONS_CURRENT"].includes(latch.status))return out(latch.status);
 return out("LEGACY_ASSOCIATION_PRIVATE_PROPOSAL_SAVED",{scope,proposalPin:pin,reservationPin:latch.pin,reservedOriginals:latch.total,counts:header.counts,total:header.total,entryCount:header.entryCount,approvalBodySha256:header.approvalBodySha256,ownerApprovalRequired:true});
}
function v6WorkspaceLegacyAssociationDraftReadback(S,io,scope,pin){
 const C=S.canonical,H=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
 if(typeof scope!=="string"||!/^v6_legacy_association_[a-f0-9]{64}$/.test(scope)||!H(pin)||io.current()!==true)return null;
 const a=S.build({...io,lock:f=>f()},scope).load(),h=a?.state;
 if(!h||io.digest(C(a.ptr))!==pin||h.publicationAuthorized!==false||!H(h.coveragePin)||!Number.isSafeInteger(h.total)||!Number.isSafeInteger(h.entryCount)||Object.keys(h.rows||{}).length!==h.total)return null;
 const rows=Object.values(h.rows).sort((a,b)=>a.sourceId<b.sourceId?-1:a.sourceId>b.sourceId?1:0),entries=[],reservations=[];
 for(const r of rows){
  const k=io.digest(C(["LEGACY_ASSOCIATION_ROW",r.sourceId]));
  if(C(h.rows[k])!==C(r)||!Array.isArray(r.paths)||typeof r.reservationRequired!=="boolean")return null;
  if(r.entry){if(r.status!=="ASSOCIATION_READY_PRIVATE_PREVIEW"||r.entry.sourceId!==r.sourceId||!r.paths.includes(r.entry.relativePath)||!r.reservationRequired)return null;entries.push(r.entry);}
  if(r.reservationRequired)reservations.push({sourceId:r.sourceId,paths:r.paths,status:r.status});
 }
 const draft={schema:1,kind:"WORKSPACE_NATIVE_RELOCATION_PREVIEW_V1",ownerApproved:false,workspaceRootId:h.workspaceRootId,coveragePin:h.coveragePin,entries};
 if(entries.length!==h.entryCount||io.digest(C({...draft,ownerApproved:true}))!==h.approvalBodySha256||C(io.head(scope))!==C(a.ptr)||io.current()!==true)return null;
 return {draft,reservations,approvalBodySha256:h.approvalBodySha256,proposalPin:pin,publicationAuthorized:false};
}

// Paused, owner-scoped GAS candidate. Reuse the existing verified V3 state
// readback and complete private inventory/coverage journal. No legacy source
// write, grant issuance, file move, trigger installation or public data.
function novelV6WorkspaceLegacyAssociationProposal_(spec,scope,principal,properties,census,rawPlan,nativePlan){
 const p=PropertiesService.getScriptProperties(),keys=["NOVEL_V6_RUNTIME_CONFIG","NOVEL_RULE_INVENTORY_CONFIG","NOVEL_V6_NATIVE_SETUP_PROGRESS","NOVEL_V6_LEGACY_CAPTURE_GRANT","NOVEL_V6_LEGACY_NATIVE_CAPTURE_GRANT","NOVEL_V6_WORKSPACE_PREVIEW_POLICY"],values=v6WorkspaceControlValues(p,keys),out=status=>({status,sourceWrites:0,publicationAuthorized:false,releaseAuthorized:false,originalHistoryVerified:false});
 if(novelV5ActiveBudget_||!values.every(Boolean)||spec?.kind!=="V3"||!scope||!principal||!properties||!census||!rawPlan||!nativePlan||ScriptApp.getProjectTriggers().length)return out("LEGACY_ASSOCIATION_SETUP_REQUIRED");
 const lock=LockService.getScriptLock();if(!lock.tryLock(5000))return out("LEGACY_ASSOCIATION_BUSY");
 let held=true;
 try{
  const S=NovelV5Store,C=S.canonical,[cfg,inv,setup,rg,ng,policy]=values.map(x=>JSON.parse(x)),writer=ScriptApp.getScriptId(),b=rawPlan.binding,t=cfg.bindings?.transfer,placement=cfg.bindings?.placement,n=validateV6NativeBindings(cfg,inv,[],writer),digest=x=>Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,x,Utilities.Charset.UTF_8).map(v=>(v&255).toString(16).padStart(2,"0")).join(""),H=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
  const sealed=(pl,kind)=>{const {seal,...body}=pl;return H(seal)&&seal===digest(C(body))&&pl.schema===1&&pl.kind===kind&&pl.ownerApproved===true&&pl.censusSha256===digest(C(census));},grant=(g,kind,pl,key,bind)=>{const {seal,...body}=g;return H(seal)&&seal===digest(C(body))&&g.schema===1&&g.kind===kind&&g.ownerApproved===true&&g.writerId===writer&&g.planSeal===pl.seal&&g[key]===digest(C(bind));};
  if(cfg.writerId!==writer||cfg.enabled!==false||cfg.scheduleApproved!==false||cfg.publicWritesEnabled!==false||!b||!t||!placement||b.writerId!==writer||t.writerId!==writer||b.rootId!==t.rootId||b.rootId!==placement.rootId||b.folderId!==t.folderId||b.journalFolderId!==t.journalFolderId||b.maxBytes>t.maxBytes||C(n)!==C(nativePlan.bindings)||setup.schema!==1||setup.next!==4||C(setup.bindings)!==C(n)||!sealed(rawPlan,"WORKSPACE_LEGACY_CAPTURE_V1")||!sealed(nativePlan,"WORKSPACE_LEGACY_NATIVE_CAPTURE_V1")||!grant(rg,"WORKSPACE_LEGACY_PRIVATE_CAPTURE_GRANT_V1",rawPlan,"bindingSha256",b)||!grant(ng,"WORKSPACE_LEGACY_NATIVE_CAPTURE_GRANT_V1",nativePlan,"bindingsSha256",n)||policy.routingOnly!==true||policy.writerId!==writer||!Array.isArray(rawPlan.sourceParentIds)||C(rawPlan.sourceParentIds.slice().sort())!==C(nativePlan.sourceParentIds.slice().sort())||!Array.isArray(census.objects)||census.objects.length>100000)return out("LEGACY_ASSOCIATION_SCOPE_REQUIRED");
  const retry="NOVEL_V6_LEGACY_ASSOCIATION_RETRY",budget=NovelV5Budget.create(()=>Date.now(),()=>p.getProperty(retry),v=>p.setProperty(retry,String(v)),{ms:180000,fetch:100,drive:260,blob:220},v6SharedBudget64(p)),plain=novelV6GasPrivateIO_({read:()=>null},{lock:f=>f()},budget),bindings=[b,n.native,n.evidence];
  novelV5ActiveBudget_=budget;
  const configCurrent=()=>held&&keys.every((k,i)=>p.getProperty(k)===values[i])&&!ScriptApp.getProjectTriggers().length,folderCurrent=()=>configCurrent()&&bindings.every(x=>plain.checkBinding(x)&&plain.checkBinding({...x,folderId:x.journalFolderId}))&&configCurrent();
  if(!folderCurrent())return out("LEGACY_ASSOCIATION_PRIVATE_BINDING_REQUIRED");
  const controls=v6WorkspaceLegacyAssociationControls(S,{digest,now:()=>Date.now(),current:configCurrent},principal,properties);
  if(!controls)return out("LEGACY_ASSOCIATION_LIVE_PROPERTIES_REQUIRED");
  let state=null,stateCensus=null;
  const component=novelV6WorkspaceLegacyStateReadback_(spec,scope,principal,budget,configCurrent,(a,c)=>{state=a;stateCensus=c;});
  if(!component||!state||!stateCensus||component.censusSha256!==digest(C(stateCensus)))return out("LEGACY_ASSOCIATION_STATE_READBACK_REQUIRED");
  const snap=novelV6ReadClaimSnapshotUnderLock_(()=>held,placement,false,"PRIVATE_USER"),base=novelV5PrivateIO_(b.journalFolderId,writer),storage={...base,lock:f=>f()},coverageScope="v6_legacy_coverage_"+digest(C([rawPlan.seal,nativePlan.seal])),loaded=S.build(storage,coverageScope).load();
  if(!loaded||loaded.state.total!==census.objects.length||loaded.state.cursor!==loaded.state.total||Object.keys(loaded.state.rows||{}).length!==census.objects.length)return out("LEGACY_ASSOCIATION_COVERAGE_INCOMPLETE");
  const coverageRows=Object.create(null),ids=new Set();
  for(let i=0;i<census.objects.length;i++){
   const item=census.objects[i],key=digest(C([coverageScope,i,item.id])),r=loaded.state.rows[key];
   if(ids.has(item.id)||!r||r.index!==i||r.itemPin!==digest(C(item)))return out("LEGACY_ASSOCIATION_COVERAGE_LINEAGE_REVIEW");ids.add(item.id);coverageRows[item.id]=r;
  }
  const coverage={pin:digest(C(loaded.ptr)),censusSha256:digest(C(census)),rows:coverageRows},core=createRuleCore(),excluded=v6WorkspacePairExcludedIds(v6RuntimeExcludedIds(cfg.bindings,inv,p),snap.ledger.rows,m=>core.managedArtifact(m,snap.artifactView)),current=()=>configCurrent()&&C(storage.head(coverageScope))===C(loaded.ptr);
  const proposal=v6WorkspaceBuildLegacyAssociationProposal(S,{digest,current},state,controls,snap,census,coverage,{...policy,sourceParentIds:rawPlan.sourceParentIds,excludedIds:[...excluded]});
  if(proposal.status!=="LEGACY_ASSOCIATION_PRIVATE_PROPOSAL")return out(proposal.reason||"LEGACY_ASSOCIATION_REVIEW");
  const guard=()=>{budget.check();if(!current()||!folderCurrent())return false;snap.recheck();return current();};
  return v6WorkspacePersistLegacyAssociation(S,{...storage,current:guard},proposal,{stateSha256:stateCensus.stateSha256,stateBytesSha256:component.bytesSha256,stateComponentSeal:component.seal,policySha256:digest(C(policy))});
 }catch(e){return out(e?.v5Deferred?"LEGACY_ASSOCIATION_DEFERRED":"LEGACY_ASSOCIATION_REVIEW");}
 finally{held=false;novelV5ActiveBudget_=null;lock.releaseLock();}
}

function novelV6WorkspaceNativeRelocationPlan_(census,rawPlan,nativePlan,plan,indexOffset=null){
 const p=PropertiesService.getScriptProperties(),keys=["NOVEL_V6_RUNTIME_CONFIG","NOVEL_RULE_INVENTORY_CONFIG","NOVEL_V6_NATIVE_SETUP_PROGRESS","NOVEL_V6_LEGACY_CAPTURE_GRANT","NOVEL_V6_LEGACY_NATIVE_CAPTURE_GRANT","NOVEL_V6_WORKSPACE_PREVIEW_POLICY","NOVEL_V6_NATIVE_RELOCATION_PREVIEW_GRANT"],values=v6WorkspaceControlValues(p,keys),out=status=>({status,sourceWrites:0,gatePassed:false,releaseAuthorized:false,originalHistoryVerified:false});
 if(novelV5ActiveBudget_||!values.every(Boolean)||!census||!rawPlan||!nativePlan||!plan)return out("NATIVE_RELOCATION_SETUP_REQUIRED");
 try{
  const S=NovelV5Store,C=S.canonical,[cfg,inv,setup,rg,ng,policy,g]=values.map(x=>JSON.parse(x)),writer=ScriptApp.getScriptId(),digest=s=>Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,s,Utilities.Charset.UTF_8).map(x=>(x&255).toString(16).padStart(2,"0")).join(""),b=rawPlan.binding,t=cfg?.bindings?.transfer,n=validateV6NativeBindings(cfg,inv,[],writer),H=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x);
  const grant=(x,kind,pl,field,bind)=>{const {seal,...body}=x;return x.schema===1&&x.kind===kind&&x.ownerApproved===true&&x.writerId===writer&&x.planSeal===pl.seal&&x[field]===digest(C(bind))&&seal===digest(C(body));};
  const sealed=(pl,kind)=>{const {seal,...body}=pl;return H(seal)&&seal===digest(C(body))&&pl.schema===1&&pl.kind===kind&&pl.ownerApproved===true&&pl.censusSha256===digest(C(census));};
  const {seal,...body}=g;
  if(cfg.writerId!==writer||cfg.enabled!==false||cfg.scheduleApproved!==false||cfg.publicWritesEnabled!==false||!b||!t||b.writerId!==writer||t.writerId!==writer||b.rootId!==t.rootId||b.folderId!==t.folderId||b.journalFolderId!==t.journalFolderId||b.maxBytes>t.maxBytes||C(n)!==C(nativePlan.bindings)||setup.schema!==1||setup.next!==4||C(setup.bindings)!==C(n)||!sealed(rawPlan,"WORKSPACE_LEGACY_CAPTURE_V1")||!sealed(nativePlan,"WORKSPACE_LEGACY_NATIVE_CAPTURE_V1")||!grant(rg,"WORKSPACE_LEGACY_PRIVATE_CAPTURE_GRANT_V1",rawPlan,"bindingSha256",b)||!grant(ng,"WORKSPACE_LEGACY_NATIVE_CAPTURE_GRANT_V1",nativePlan,"bindingsSha256",n)||policy.routingOnly!==true||policy.writerId!==writer||plan.workspaceRootId!==policy.writeRootId||!id(policy.workspaceId)||!id(policy.writeRootId)||C(Object.keys(body).sort())!==C(["schema","kind","ownerApproved","writerId","planSeal","coveragePin","policySha256"].sort())||g.schema!==1||g.kind!=="WORKSPACE_NATIVE_RELOCATION_PREVIEW_GRANT_V1"||g.ownerApproved!==true||g.writerId!==writer||g.planSeal!==plan.seal||g.coveragePin!==plan.coveragePin||g.policySha256!==digest(C(policy))||seal!==digest(C(body))||ScriptApp.getProjectTriggers().length)return out("NATIVE_RELOCATION_SCOPE_REQUIRED");
  const extensionRaw=p.getProperty("NOVEL_V6_LOGICAL_INDEX_EXTENSION_GRANT"),extensionGrant=extensionRaw?JSON.parse(extensionRaw):null;
  const censusIds=new Map();if(!Array.isArray(census.objects)||census.objects.length>100000)return out("NATIVE_RELOCATION_SCOPE_REQUIRED");
  census.objects.forEach((x,i)=>censusIds.set(x.id,i));if(censusIds.size!==census.objects.length)return out("NATIVE_RELOCATION_SCOPE_REQUIRED");
  const excluded=v6RuntimeExcludedIds(cfg.bindings,inv,p),deny=new Set(excluded),parents=new Set(rawPlan.sourceParentIds);
  if(C(rawPlan.sourceParentIds.slice().sort())!==C(nativePlan.sourceParentIds.slice().sort())||!Array.isArray(plan.entries)||plan.entries.some(x=>!censusIds.has(x.sourceId)||!parents.has(x.sourceParentId)||deny.has(x.sourceId)||deny.has(x.sourceParentId)||deny.has(x.destinationParentId)))return out("NATIVE_RELOCATION_SCOPE_REQUIRED");
  const retry="NOVEL_V6_NATIVE_RELOCATION_PREVIEW_RETRY",budget=NovelV5Budget.create(()=>Date.now(),()=>p.getProperty(retry),v=>p.setProperty(retry,String(v)),{ms:100000,fetch:180,drive:160,blob:90},v6SharedBudget64(p)),plain=novelV6GasPrivateIO_({read:()=>null},{lock:f=>f()},budget),bindings=[b,n.native,n.evidence];
  let held=false;const configCurrent=()=>keys.every((k,i)=>p.getProperty(k)===values[i])&&p.getProperty("NOVEL_V6_LOGICAL_INDEX_EXTENSION_GRANT")===extensionRaw&&!ScriptApp.getProjectTriggers().length,folderCurrent=()=>held&&configCurrent()&&bindings.every(x=>plain.checkBinding(x)&&plain.checkBinding({...x,folderId:x.journalFolderId}))&&configCurrent();
  const base=novelV5PrivateIO_(b.journalFolderId,writer),storage={...base,lock:f=>{if(!held)throw Error("NATIVE_RELOCATION_LOCK");return f();},setHead:(k,v)=>{if(!folderCurrent())throw Error("NATIVE_RELOCATION_REVOKED");base.setHead(k,v);}};
  const scope="v6_legacy_coverage_"+digest(C([rawPlan.seal,nativePlan.seal])),store=S.build(storage,scope);
  const coverageCurrent=pin=>{const ptr=storage.head(scope);return configCurrent()&&ptr&&pin===digest(C(ptr));};
  const coverageRow=(k,pin)=>{
   if(!held||!coverageCurrent(pin)||!censusIds.has(k))return null;
   const h=store.loadHeader(),i=censusIds.get(k),key=digest(C([scope,i,k])),r=store.loadKeys([key]),row=r.state.rows[key];
   if(!h||h.state.total!==census.objects.length||h.state.cursor!==h.state.total||C(h.ptr)!==C(r.ptr)||digest(C(h.ptr))!==pin||!row||row.index!==i||row.itemPin!==digest(C(census.objects[i]))||!coverageCurrent(pin))return null;
   return {...row,sourceId:k,row};
  };
  const get=url=>{if(!held||!configCurrent())throw Error("NATIVE_RELOCATION_SCOPE");const r=budget.call("fetch",()=>UrlFetchApp.fetch(url,{method:"get",headers:{Authorization:"Bearer "+ScriptApp.getOAuthToken()},muteHttpExceptions:true,followRedirects:false}));budget.http(r.getResponseCode(),r.getAllHeaders());if(r.getResponseCode()!==200||r.getContent().length>8*1024*1024)throw Error("NATIVE_RELOCATION_READ");return JSON.parse(r.getContentText());};
  function pages(url,field,cap){
   let token=null,items=[],seen=new Set(),ids=new Set();for(let i=0;i<cap;i++){
    const q=get(url+(token?"&pageToken="+encodeURIComponent(token):""));if(q.incompleteSearch===true||!Array.isArray(q[field]))return {complete:false,items:[]};
    for(const x of q[field]){if(!id(x.id)||ids.has(x.id))return {complete:false,items:[]};ids.add(x.id);items.push(x);}
    token=q.nextPageToken;if(!token)return {complete:true,items};if(typeof token!=="string"||seen.has(token))return {complete:false,items:[]};seen.add(token);
   }return {complete:false,items:[]};
  }
  const api="https://www.googleapis.com/drive/v3/files/",file=k=>{if(!id(k))throw Error("NATIVE_RELOCATION_ID");return api+encodeURIComponent(k);};
  const acl=k=>{const q=pages(file(k)+"/permissions?supportsAllDrives=true&pageSize=100&fields="+encodeURIComponent("nextPageToken,permissions(id,type,role,deleted)"),"permissions",10);return {complete:q.complete,ownerOnly:q.complete&&q.items.length===1&&q.items[0].type==="user"&&q.items[0].role==="owner"&&q.items[0].deleted!==true,sha256:digest(C(q.items))};};
  const io={digest,digestText:digest,current:configCurrent,scopeCurrent:x=>C(x)===C(plan)&&g.planSeal===x.seal,extensionGrant:()=>extensionGrant,extensionScopeCurrent:x=>held&&configCurrent()&&!!extensionGrant&&C(x)===C(extensionGrant)&&x.writerId===writer&&x.policySha256===digest(C(policy)),coverageCurrent,coverageRow,storage,meta:(k,m)=>{if(!held||!configCurrent())throw Error("NATIVE_RELOCATION_SCOPE");return plain.meta(k,m);},acl,
   document:k=>{if(!censusIds.has(k)||deny.has(k))throw Error("NATIVE_RELOCATION_SOURCE");return get("https://docs.googleapis.com/v1/documents/"+encodeURIComponent(k)+"?includeTabsContent=true&suggestionsViewMode=SUGGESTIONS_INLINE");},
   visibleRevisions:k=>{if(!censusIds.has(k)||deny.has(k))throw Error("NATIVE_RELOCATION_SOURCE");const q=pages(file(k)+"/revisions?pageSize=100&fields="+encodeURIComponent("nextPageToken,revisions(id)"),"revisions",100);return {complete:q.complete,ids:q.items.map(x=>x.id)};},
   list:k=>{if(!id(k))throw Error("NATIVE_RELOCATION_FOLDER");const q=pages(api.slice(0,-1)+"?q="+encodeURIComponent("'"+k+"' in parents and trashed=false")+"&corpora=user&spaces=drive&pageSize=1000&fields="+encodeURIComponent("nextPageToken,incompleteSearch,files(id,name,mimeType)"),"files",20);return {complete:q.complete,items:q.items.map(x=>({id:x.id,name:x.name,mime:x.mimeType}))};},
   lock:fn=>{const l=LockService.getScriptLock();if(!l.tryLock(5000))throw Error("NATIVE_RELOCATION_BUSY");held=true;try{return folderCurrent()?fn():out("NATIVE_RELOCATION_SCOPE_REQUIRED");}finally{held=false;l.releaseLock();}}};
  Object.assign(io,createV6WorkspaceNativeRelocationReader(S,io,{myDriveId:b.rootId,workspaceId:policy.workspaceId,writeRootId:policy.writeRootId,nativeBindings:policy.nativeBindings||{},defaultNativeExtension:policy.defaultNativeExtension||"md",excludedIds:excluded}));
  novelV5ActiveBudget_=budget;try{return indexOffset===null?runV6WorkspaceNativeRelocationPlan(S,io,plan,1):v6WorkspaceNativeRelocationIndexPage(S,io,plan,indexOffset,1);}finally{novelV5ActiveBudget_=null;}
 }catch(e){return out(e?.v5Deferred?"NATIVE_RELOCATION_DEFERRED":"NATIVE_RELOCATION_REVIEW");}
}

function testV6WorkspaceNativeRelocationReader(S){
 const C=S.canonical,out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},digest=s=>{let h=2166136261;for(const x of s)h=Math.imul(h^x.charCodeAt(0),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8)},F="application/vnd.google-apps.folder",D="application/vnd.google-apps.document";
 const rows=[["root","My Drive",null,F],["ws","Novel_小說工作區","root",F],["novel","小說","ws",F],["p","作品","novel",F],["old","舊","root",F],["doc","章節","old",D]].map(([id,name,parent,mime])=>({id,name,mime,parents:parent?[parent]:[],ownedByMe:true,shared:false,trashed:false})),policy={myDriveId:"root",workspaceId:"ws",writeRootId:"novel",defaultNativeExtension:"md",excludedIds:[]},entry={sourceId:"doc",sourceParentId:"old",destinationParentId:"p",relativePath:"小說/作品/章節.md"};
 let live=true,acl=true,incomplete=false;
 const io={current:()=>live,digest,meta:k=>rows.find(x=>x.id===k),acl:k=>({complete:true,ownerOnly:acl||k!=="p",sha256:digest(k)}),list:k=>({complete:!incomplete,items:rows.filter(x=>x.parents.includes(k))})},reader=createV6WorkspaceNativeRelocationReader(S,io,policy);
 ok("actual ancestry and native extension route verified, move capability absent by design",reader.route(entry,"novel")?.verified===true&&reader.destinationAbsent(entry,"章節")&&reader.atomicParentCASVerified(entry)===false);
 ok("incorrect destination path rejected",!reader.route({...entry,relativePath:"小說/錯誤/章節.md"},"novel"));
 ok("approved text export path can select exact legacy profile without per-file config",reader.route({...entry,relativePath:"小說/作品/章節.txt"},"novel")?.verified===true);
 rows.push({id:"alternate",name:"章節.txt",mime:"text/plain",parents:["p"]});ok("alternate native export path occupied blocks destination",!reader.destinationAbsent(entry,"章節"));rows.pop();
 rows.push({id:"dupe",name:"章節.md",mime:"text/markdown",parents:["p"]});ok("logical raw and native name collision rejected",!reader.destinationAbsent(entry,"章節"));rows.pop();
 rows.push({id:"folderDup",name:"作品",mime:F,parents:["novel"]});ok("ambiguous ancestor path rejected",!reader.route(entry,"novel"));rows.pop();
 acl=false;ok("destination ACL change fails closed",!reader.route(entry,"novel"));acl=true;
 incomplete=true;ok("incomplete child listing never proves absence",!reader.route(entry,"novel")&&!reader.destinationAbsent(entry,"章節"));incomplete=false;
 live=false;ok("revoked scope cannot resolve location",!reader.route(entry,"novel"));
 return out;
}

// Rollback preview deliberately observes the current original; it must not
// compare current content to the historic forward version. Former parent
// must be re-approved and independently observed, including its ancestry.
function v6WorkspaceNativeRollbackPreview(S,io,prior,expectedRoot,relativePath){
 const C=S.canonical,H=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),p=prior?.plan;
 if(!p||prior.phase!=="VERIFIED"||p.kind!=="W5_NATIVE_SAME_ID_RELOCATION_V1"||p.direction!=="FORWARD"||p.workspaceRootId!==expectedRoot||prior.after?.sourceId!==p.sourceId||prior.after.parentId!==p.toParentId||io.current()!==true)return null;
 const priorMoveSha256=io.digest(C(prior)),e={sourceId:p.sourceId,sourceParentId:p.toParentId,destinationParentId:p.fromParentId,relativePath},route=io.route(e,expectedRoot);
 if(route?.verified!==true||route.direction!=="ROLLBACK"||route.priorMoveSha256!==priorMoveSha256||route.rootId!==expectedRoot||route.sourceId!==p.sourceId||route.destinationParentId!==p.fromParentId||route.relativePath!==relativePath||!H(route.sha256))return null;
 const before=v6WorkspaceNativeRelocationObservation(S,io,e,e.sourceParentId),dest=io.folder(e.destinationParentId);
 if(!before||!dest||dest.id!==p.fromParentId||dest.ownerOnly!==true||dest.ancestryVerified!==true||!H(dest.ancestrySha256)||io.destinationAbsent(e,before.name)!==true||io.current()!==true)return null;
 return {...e,classification:io.atomicParentCASVerified(e)===true?"SAME_ID_MOVE_CANDIDATE":"KEEP_IN_PLACE_ATOMIC_MOVE_UNPROVEN",before,destinationAncestrySha256:dest.ancestrySha256,routeSha256:route.sha256,priorMoveSha256,originalIdMustRemain:true,originalHistoryVerified:false};
}

// The only proposed mutation is a conditional parent change. Rollback is
// a new separately authorized transaction over the CURRENT original, not
// restoring stale document bytes or old history. Never retry a sent intent.
function runV6WorkspaceNativeRelocationStep(S,io,plan,expected,batch){
 const C=S.canonical,H=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),out=(status,x={})=>({status,...x,gatePassed:false,releaseAuthorized:false,originalHistoryVerified:false,originalIdMustRemain:true});
 if(!plan||!expected||!io.storage||typeof io.lock!=="function"||C(Object.keys(plan).sort())!==C(["schema","kind","direction","previewPin","rowSha256","sourceId","fromParentId","toParentId","workspaceRootId","priorMoveSha256"].sort())||plan.schema!==1||plan.kind!=="W5_NATIVE_SAME_ID_RELOCATION_V1"||!["FORWARD","ROLLBACK"].includes(plan.direction)||![plan.previewPin,plan.rowSha256].every(H)||![plan.sourceId,plan.fromParentId,plan.toParentId,plan.workspaceRootId].every(id)||new Set([plan.sourceId,plan.fromParentId,plan.toParentId]).size!==3||expected.workspaceRootId!==plan.workspaceRootId||(plan.direction==="FORWARD"?plan.priorMoveSha256!==null:!H(plan.priorMoveSha256)))return out("NATIVE_MOVE_PLAN_REQUIRED");
 const p=JSON.parse(C(plan)),key=io.digest(C(p));
 // The owner grants one immutable operation batch, not thousands of grants.
 if(!batch||C(Object.keys(batch).sort())!==C(["schema","kind","workspaceRootId","direction","operations"].sort())||batch.schema!==1||batch.kind!=="W5_NATIVE_RELOCATION_BATCH_V1"||batch.workspaceRootId!==p.workspaceRootId||batch.direction!==p.direction||!Array.isArray(batch.operations)||batch.operations.length>100000||!H(key)||expected.operationSeal!==io.digest(C(batch))||new Set(batch.operations).size!==batch.operations.length||!batch.operations.every(H)||!batch.operations.includes(key))return out("NATIVE_MOVE_BATCH_SCOPE_REQUIRED");
 const approvedBatch=JSON.parse(C(batch));
 return io.lock(()=>{
  // The exact phase grant and independent W4/stop/drain/rollback checks
  // remain mandatory. Production transport is deliberately not enabled.
  const grant=io.phaseGrant?.(),evidence=io.phaseEvidence?.(),current=()=>!!grant&&!!evidence&&io.current()===true&&io.batchCurrent(approvedBatch)===true&&io.previewCurrent(p.previewPin)===true&&io.phaseGrantCurrent(grant)===true&&io.held()===true&&io.runtimeCurrent()===true&&C(io.phaseGrant())===C(grant)&&C(io.phaseEvidence())===C(evidence)&&io.now()<grant.expiresAt,phase=()=>current()&&v6WorkspacePhaseCurrent(S,io,"PRODUCTION_MIGRATION",expected)===true;
  if(!phase())return out("NATIVE_MOVE_PHASE_REQUIRED");
  const row=io.previewRow(p);
  if(!row||io.digest(C(row))!==p.rowSha256||row.classification!=="SAME_ID_MOVE_CANDIDATE"||row.sourceId!==p.sourceId||row.sourceParentId!==p.fromParentId||row.destinationParentId!==p.toParentId||row.before?.sourceId!==p.sourceId||row.before.parentId!==p.fromParentId||row.originalIdMustRemain!==true||row.originalHistoryVerified!==false||!H(row.destinationAncestrySha256)||!H(row.routeSha256))return out("NATIVE_MOVE_PREVIEW_REQUIRED");
  if(p.direction==="ROLLBACK"){
   if(row.priorMoveSha256!==p.priorMoveSha256)return out("NATIVE_MOVE_ROLLBACK_LINEAGE_REQUIRED");
   const prior=io.priorMove(p.priorMoveSha256);
   if(io.rollbackCurrent(prior,p)!==true||!prior||io.digest(C(prior))!==p.priorMoveSha256||prior.phase!=="VERIFIED"||prior.plan?.direction!=="FORWARD"||prior.plan.sourceId!==p.sourceId||prior.plan.workspaceRootId!==p.workspaceRootId||prior.plan.fromParentId!==p.toParentId||prior.plan.toParentId!==p.fromParentId)return out("NATIVE_MOVE_ROLLBACK_LINEAGE_REQUIRED");
  }
  const scope="v6_native_relocation_"+key,store=S.build({...io.storage,lock:f=>f(),setHead:(k,v)=>{if(!current())throw Error("NATIVE_MOVE_REVOKED");io.storage.setHead(k,v);}},scope);
  let h=store.loadHeader(),record=h?store.loadKeys([key]).state.rows[key]:null;
  const save=(next)=>{
   if(!current())throw Error("NATIVE_MOVE_REVOKED");
   const prev=store.loadHeader();
   if(!prev){if(record)throw Error("NATIVE_MOVE_CAS");store.transaction(null,()=>({schema:1,scope,revision:0,rows:{[key]:next},receipts:{}}));}
   else{store.transactionKeys(prev.state.revision,[key],t=>{if(C(t.rows[key]||null)!==C(record||null))throw Error("NATIVE_MOVE_CAS");t.rows[key]=next;t.revision++;return t;});}
   if(C(store.loadKeys([key]).state.rows[key])!==C(next))throw Error("NATIVE_MOVE_READBACK");record=next;
  };
  if(record&&(C(record.plan)!==C(p)||record.rowSha256!==p.rowSha256||!["PENDING","VERIFIED"].includes(record.phase)))throw Error("NATIVE_MOVE_JOURNAL");
  const observe=parent=>v6WorkspaceNativeRelocationObservation(S,{...io,current},row,parent);
  const equivalent=(a,b)=>a&&b&&a.sourceId===b.sourceId&&a.name===b.name&&a.aclSha256===b.aclSha256&&a.structureSha256===b.structureSha256&&a.visibleRevisionIds.every(x=>b.visibleRevisionIds.includes(x));
  function readback(){
   const after=observe(p.toParentId);
   if(!after||after.ancestrySha256!==row.destinationAncestrySha256||!equivalent(row.before,after)||io.routeCurrent(row,p)!==true||!phase()||p.direction==="ROLLBACK"&&io.rollbackCurrent(io.priorMove(p.priorMoveSha256),p)!==true)return out("NATIVE_MOVE_PENDING_REVIEW");
   if(record.phase==="VERIFIED")return C(after)===C(record.after)?out("NATIVE_MOVE_ALREADY_VERIFIED",{sameId:true,visibleHistoryRetained:true}):out("NATIVE_MOVE_LATER_VERSION_REVIEW",{sameId:true});
   // Provider response is not proof. A lost response can be recovered
   // from the same ID, expected destination and independently read evidence.
   save({...record,phase:"VERIFIED",after});
   return out("NATIVE_MOVE_READBACK_VERIFIED",{sameId:true,visibleHistoryRetained:true});
  }
  if(record)return readback();
  if(typeof io.moveParentCAS!=="function"||io.atomicParentCASVerified(row,p)!==true)return out("NATIVE_MOVE_ATOMIC_CONDITION_REQUIRED");
  const before=observe(p.fromParentId),dest=io.folder(p.toParentId);
  if(!before||C(before)!==C(row.before)||!dest||dest.ownerOnly!==true||dest.ancestryVerified!==true||dest.ancestrySha256!==row.destinationAncestrySha256||io.destinationAbsent(row,before.name)!==true||io.routeCurrent(row,p)!==true)return out("NATIVE_MOVE_PRECONDITION_REVIEW");
  save({phase:"PENDING",plan:p,rowSha256:p.rowSha256,before});
  // The provider must enforce the exact source version/parent and
  // destination authority atomically, not just preflight reads.
  try{
   if(!phase()||io.atomicParentCASVerified(row,p)!==true||io.routeCurrent(row,p)!==true||p.direction==="ROLLBACK"&&io.rollbackCurrent(io.priorMove(p.priorMoveSha256),p)!==true)return out("NATIVE_MOVE_PENDING_REVIEW");
   io.moveParentCAS({sourceId:p.sourceId,fromParentId:p.fromParentId,toParentId:p.toParentId,expectedVersion:before.version,expectedMetadataSha256:before.metadataSha256,expectedDestinationAncestrySha256:row.destinationAncestrySha256},phase);
  }catch(_){return out("NATIVE_MOVE_PENDING_REVIEW");}
  return readback();
 });
}

function testV6WorkspaceNativeRelocation(S){
 const C=S.canonical,out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},digest=s=>{let h=2166136261;for(const x of s)h=Math.imul(h^x.charCodeAt(0),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8)},H="a".repeat(64),A="a".repeat(40),root="root",id="original",source="old",dest="new",path="小說/P/章節.md";
 function fixture(){
  const f={active:true,held:false,parent:source,version:"7",text:"old\n",revisions:["r1","r2"],acl:true,destAcl:true,atomic:true,collision:false,route:true,proof:true,lose:false,race:false,writes:0,heads:new Map(),objects:new Map(),seq:0,previewPin:H,prior:null};
  const storage={digest,head:k=>f.heads.get(k)||null,setHead:(k,v)=>f.heads.set(k,v),put:(k,v)=>{const key="o"+(++f.seq);f.objects.set(key,v);return key;},get:k=>f.objects.get(k)};
  const meta=k=>k===id?{id,name:"章節",mime:"application/vnd.google-apps.document",version:f.version,parents:[f.parent],trashed:false,ownedByMe:true,shared:!f.acl}:null;
  const folder=k=>({id:k,ownerOnly:k!==dest||f.destAcl,ancestryVerified:true,rootId:k===dest?root:"myDrive",ancestrySha256:digest(k)});
  const document=k=>({documentId:k,revisionId:"current",title:"章節",tabs:[{tabProperties:{tabId:"t.0",title:"first"},documentTab:{body:{content:[{paragraph:{elements:[{textRun:{content:f.text}}]}}]}}}]});
  const cov={classification:"NATIVE_ARCHIVE_SNAPSHOT_KEEP_ORIGINAL_ID",sourceVersion:"7",originalIdMustRemain:true,originalHistoryVerified:false};
  const entry={sourceId:id,sourceParentId:source,destinationParentId:dest,relativePath:path,coverageRowSha256:digest(C(cov))},body={schema:1,kind:"WORKSPACE_NATIVE_RELOCATION_PREVIEW_V1",ownerApproved:true,workspaceRootId:root,coveragePin:H,entries:[entry]},preview={...body,seal:digest(C(body))};
  const io={storage,digest,digestText:digest,current:()=>f.active,scopeCurrent:()=>f.active,coverageCurrent:()=>f.active,coverageRow:()=>({sourceId:id,...cov,row:cov}),folder,meta,document,acl:()=>({ownerOnly:f.acl,complete:true,sha256:H}),visibleRevisions:()=>({complete:true,ids:f.revisions.slice()}),route:e=>({verified:f.route,sourceId:e.sourceId,destinationParentId:e.destinationParentId,relativePath:e.relativePath,rootId:root,sha256:H,...(f.prior?{direction:"ROLLBACK",priorMoveSha256:digest(C(f.prior))}:{})}),destinationAbsent:()=>!f.collision,atomicParentCASVerified:()=>f.atomic,
   lock:fn=>{if(f.held)throw Error("nested");f.held=true;try{return fn();}finally{f.held=false;}},held:()=>f.held,runtimeCurrent:()=>f.active,now:()=>1000,head:()=>A,phaseGrant:()=>f.g,phaseEvidence:()=>f.e,phaseGrantCurrent:()=>f.active,verifyPreactivationReceipts:()=>f.proof,inspectPhase:()=>({verified:true,phase:"PRODUCTION_MIGRATION",currentGitHead:A,workspaceRootId:root,baselineManifestSha256:H,legacyStateSha256:H,rollbackVerified:true,sourceBaselineVerified:true,workspace:f.e.transition.workspace,legacy:f.e.transition.legacy,observed:f.e.transition.observed}),preactivationState:()=>({releaseSeal:f.g.seal,writerId:"writer",sourceSha256:H,workspaceRootId:root,activeWorkspaceWriters:0,legacyStillStopped:true,legacyAllWritersEnumerated:true,legacyInflight:0,legacyPendingUnpreserved:0,legacyAutoResume:false,triggerStateReadbackVerified:true,fresh:true}),
   previewCurrent:()=>f.active,previewRow:()=>f.row,priorMove:()=>f.prior,routeCurrent:()=>f.route,batchCurrent:()=>f.active,rollbackCurrent:()=>f.proof,
   moveParentCAS:(p,guard)=>{if(f.race){f.version="8";throw Error("stale");}if(!guard()||p.sourceId!==id||p.fromParentId!==f.parent||p.expectedVersion!==f.version||p.expectedMetadataSha256!==digest(C(meta(id))))throw Error("CAS");f.writes++;f.parent=p.toParentId;f.version=String(Number(f.version)+1);if(f.lose)throw Error("lost");}};
  f.preview=()=>runV6WorkspaceNativeRelocationPlan(S,io,preview,1);f.index=()=>v6WorkspaceNativeRelocationIndexPage(S,io,preview,0,1);
  f.rowRead=()=>{const scope="v6_native_relocation_plan_"+preview.seal,st=S.build(storage,scope);return st.loadKeys([digest(C([preview.seal,0,id]))]).state.rows[digest(C([preview.seal,0,id]))];};
  f.authorize=(row,direction="FORWARD",prior=null)=>{
   f.row=row;f.prior=prior;
   f.p={schema:1,kind:"W5_NATIVE_SAME_ID_RELOCATION_V1",direction,previewPin:H,rowSha256:digest(C(row)),sourceId:id,fromParentId:row.sourceParentId,toParentId:row.destinationParentId,workspaceRootId:root,priorMoveSha256:prior?digest(C(prior)):null};
   const key=digest(C(f.p));f.batch={schema:1,kind:"W5_NATIVE_RELOCATION_BATCH_V1",workspaceRootId:root,direction,operations:[key]};const batchSeal=digest(C(f.batch));f.expected={writerId:"writer",binding:H,policyPin:H,scopeSeal:H,operationSeal:batchSeal,workspaceRootId:root,head:A};
   const workspace={rootId:root,identityVerified:true,ancestryVerified:true},legacy={mirrorRootId:source,allWritersEnumerated:true,actualProjectReadback:true,paused:true,inflight:0,stateReadbackVerified:true,sourceBackupVerified:true,triggerStateReadback:true,canResumeAutomatically:false,pendingUnpreserved:0},baseline={gitHead:A,legacyStateSha256:H,manifestSha256:H,rollbackVerified:true},observed={gitHead:A,legacyStateSha256:H,manifestSha256:H,legacyStillStopped:true,fresh:true,activeWriters:0};
   f.e={transition:{phase:"PRODUCTION_MIGRATION",workspace,legacy,baseline,observed,authorization:{ownerApproved:true,phase:"PRODUCTION_MIGRATION",rootId:root}},receipts:{W4_ISOLATED_CLOUD:H}};
   const g={schema:1,mode:"WORKSPACE_PREACTIVATION_PHASE_V1",phase:"PRODUCTION_MIGRATION",ownerApproved:true,repository:"Secileya/Novel",ref:"main",writerId:"writer",binding:H,policyPin:H,scopeSeal:H,operationSeal:batchSeal,workspaceRootId:root,sourceSha256:H,evidenceSha256:digest(C(f.e)),expiresAt:100000};f.g={...g,seal:digest(C(g))};
  };
  f.run=()=>runV6WorkspaceNativeRelocationStep(S,io,f.p,f.expected,f.batch);
  f.prepare=()=>{f.preview();f.authorize(f.rowRead());};
  f.record=()=>{const key=digest(C(f.p));return S.build(storage,"v6_native_relocation_"+key).loadKeys([key]).state.rows[key];};
  f.rollback=()=>v6WorkspaceNativeRollbackPreview(S,io,f.prior,root,path);f.io=io;return f;
 }
 let f=fixture();f.atomic=false;ok("unproven atomic parent move retains original with private logical index candidate",f.preview().counts.KEEP_IN_PLACE_ATOMIC_MOVE_UNPROVEN===1&&f.rowRead().logicalIndexOnly===true&&f.writes===0);
 ok("private index readback references original ID and exact virtual path without document downloads",(()=>{f.io.document=()=>{throw Error("no body download")};const x=f.index();return x.routes?.length===1&&x.routes[0].sourceId===id&&x.routes[0].relativePath===path&&x.routes[0].actualParentId===source&&x.publicationAuthorized===false&&f.writes===0;})());
 f.version="8";ok("stale logical index does not redirect newer original",f.index().routes?.length===0&&f.index().holds.IN_PLACE_INDEX_STALE_OR_COLLISION===1);
 f=fixture();ok("logical index requires completed preview",f.index().status==="NATIVE_RELOCATION_INDEX_PREVIEW_INCOMPLETE");
 f=fixture();f.preview();ok("preview records a durable logical index reservation before source work",!!f.io.storage.head("v6_workspace_logical_index_anchor")&&f.writes===0);
 // Full checkpoint extension, including held new sources and immutable
 // prior preview. A separately approved extension never touches a file.
 function extensionFixture(){
  const f=fixture();f.atomic=false;f.preview();const st=S.build(f.io.storage,"v6_workspace_logical_index_anchor"),a=st.loadHeader().state,old=v6WorkspaceCompletedPreview(S,f.io.storage,a),entry=old.entries[0],second={...entry,sourceId:"added",relativePath:"小說/P/新章.md"};
  const make=entries=>{const b={schema:1,kind:"WORKSPACE_NATIVE_RELOCATION_PREVIEW_V1",ownerApproved:true,workspaceRootId:root,coveragePin:H,entries};return {...b,seal:digest(C(b))};};
  const grantFor=plan=>{const b={schema:1,kind:"WORKSPACE_LOGICAL_INDEX_EXTENSION_GRANT_V1",ownerApproved:true,writerId:"writer",previousIndexPin:old.pin,previousPlanSeal:a.planSeal,nextPlanSeal:plan.seal,nextCoveragePin:plan.coveragePin,workspaceRootId:root,policySha256:H};return {...b,seal:digest(C(b))};};
  const plan=make([entry,second]);let grant=grantFor(plan),allowed=true;
  f.io.extensionGrant=()=>grant;f.io.extensionScopeCurrent=g=>allowed&&C(g)===C(grant);
  return {f,st,old,entry,second,make,grantFor,plan,setGrant:g=>grant=g,revoke:()=>allowed=false,restore:()=>allowed=true,run:(p=plan)=>runV6WorkspaceNativeRelocationPlan(S,f.io,p,1)};
 }
 let ex=extensionFixture();ex.setGrant(null);ok("new preview grant alone cannot replace approved original index",ex.run().status==="NATIVE_RELOCATION_INDEX_REPLACEMENT_REVIEW"&&!ex.st.loadHeader().state.pendingExtension);
 ex=extensionFixture();const removal=ex.make([ex.second]);ex.setGrant(ex.grantFor(removal));ok("even approved extension cannot drop an original",ex.run(removal).status==="NATIVE_RELOCATION_INDEX_REPLACEMENT_REVIEW");
 ex=extensionFixture();const rename=ex.make([{...ex.entry,relativePath:"小說/P/改名.md"},ex.second]);ex.setGrant(ex.grantFor(rename));ok("extension cannot silently rebind previous path",ex.run(rename).status==="NATIVE_RELOCATION_INDEX_REPLACEMENT_REVIEW");
 ex=extensionFixture();const alias=ex.make([ex.entry,{...ex.second,relativePath:"小說/P/章節.txt"}]);ex.setGrant(ex.grantFor(alias));ok("extension rejects native extension alias collisions",ex.run(alias).status==="NATIVE_RELOCATION_INDEX_REPLACEMENT_REVIEW");
 ex=extensionFixture();ok("extension durably records pending transition before new preview is complete",ex.run().status==="NATIVE_RELOCATION_PREVIEW_PROGRESS"&&ex.st.loadHeader().state.pendingExtension.previousIndexPin===ex.old.pin&&ex.f.writes===0);
 ok("old grant cannot silently resume while extension is pending",ex.f.preview().status==="NATIVE_RELOCATION_EXTENSION_PENDING");
 ex.revoke();ok("revoked extension cannot finalize or discard pending reservations",ex.run().status==="NATIVE_RELOCATION_INDEX_REPLACEMENT_REVIEW"&&!!ex.st.loadHeader().state.pendingExtension);
 ex.restore();const complete=ex.run(),after=ex.st.loadHeader().state;
 ok("completed extended preview advances anchor only after exact readback",complete.status==="NATIVE_RELOCATION_PREVIEW_COMPLETE"&&after.planSeal===ex.plan.seal&&!after.pendingExtension&&after.ancestors[0].indexPin===ex.old.pin&&after.ancestors[0].nextIndexPin===v6WorkspaceCompletedPreview(S,ex.f.io.storage,after).pin&&ex.f.writes===0);
 ok("prior preview remains intact and held new row remains in completed manifest",C(ex.f.io.storage.head(ex.old.scope))===C(ex.old.ptr)&&complete.counts.COVERAGE_OR_ROUTE_REVIEW===1);
 ok("completed extension rerun does not append duplicate lineage",ex.run().status==="NATIVE_RELOCATION_PREVIEW_COMPLETE"&&ex.st.loadHeader().state.ancestors.length===1);
 f=fixture();f.collision=true;ok("destination collision holds original",f.preview().counts.DESTINATION_COLLISION_REVIEW===1);
 f=fixture();f.destAcl=false;ok("shared destination forbidden",f.preview().counts.DESTINATION_ACL_OR_ANCESTRY_REVIEW===1);
 f=fixture();f.version="8";ok("stale coverage cannot be reused for changed original",f.preview().counts.ORIGINAL_CHANGED_OR_ACCESS_REVIEW===1);
 f=fixture();f.prepare();ok("same ID parent-only transaction with independent readback",f.run().status==="NATIVE_MOVE_READBACK_VERIFIED"&&f.parent===dest&&f.writes===1&&f.record().after.visibleRevisionIds.length===2);
 ok("same transaction idempotent",f.run().status==="NATIVE_MOVE_ALREADY_VERIFIED"&&f.writes===1);
 const prior=f.record();f.prior=prior;f.text="new draft\n";f.version="9";f.revisions.push("r3");const rollback=f.rollback();ok("rollback preview observes new draft rather than old source version",rollback?.before.version==="9"&&rollback.before.visibleRevisionIds.includes("r3"));f.authorize(rollback,"ROLLBACK",prior);
 ok("separately authorized rollback moves same ID without overwriting later draft",f.run().status==="NATIVE_MOVE_READBACK_VERIFIED"&&f.parent===source&&f.text==="new draft\n"&&f.revisions.length===3&&f.writes===2);
 f=fixture();f.prepare();f.lose=true;ok("lost move response is durable pending",f.run().status==="NATIVE_MOVE_PENDING_REVIEW"&&f.record().phase==="PENDING");ok("lost response recovers exact parent and original evidence without resend",f.run().status==="NATIVE_MOVE_READBACK_VERIFIED"&&f.writes===1);
 f=fixture();f.prepare();f.race=true;ok("conditional conflict does not overwrite or resend",f.run().status==="NATIVE_MOVE_PENDING_REVIEW"&&f.run().status==="NATIVE_MOVE_PENDING_REVIEW"&&f.parent===source&&f.writes===0);
 f=fixture();f.prepare();f.atomic=false;ok("no production parent CAS evidence no move",f.run().status==="NATIVE_MOVE_ATOMIC_CONDITION_REQUIRED"&&f.writes===0);
 f=fixture();f.prepare();f.proof=false;ok("W4 and stop/drain proof still required",f.run().status==="NATIVE_MOVE_PHASE_REQUIRED"&&f.writes===0);
 f=fixture();f.prepare();f.lose=true;f.run();f.revisions=["r2"];ok("lost historical visible revision holds readback",f.run().status==="NATIVE_MOVE_PENDING_REVIEW"&&f.writes===1);
 f=fixture();f.prepare();f.lose=true;f.run();f.text="other\n";ok("changed content after uncertain move retained but no false receipt",f.run().status==="NATIVE_MOVE_PENDING_REVIEW"&&f.writes===1);
 f=fixture();f.prepare();f.active=false;ok("revoked phase prevents mutation",f.run().status==="NATIVE_MOVE_PHASE_REQUIRED"&&f.writes===0);
 f=fixture();f.prepare();f.batch.operations.push(H);ok("changed batch membership cannot inherit W5 grant",f.run().status==="NATIVE_MOVE_BATCH_SCOPE_REQUIRED"&&f.writes===0);
 return out;
}

// Join the two capture lanes and their independent audits by exact census
// identity. A native delegation is not a missing RAW backup. Every original
// remains a separately retained asset; none of these categories permits
// replacing it with a copy, deleting it, or granting release authority.
function v6WorkspaceLegacyCoverageClass(S,io,item,raw,rawAudit,native,nativeAudit){
 const C=S.canonical,D=io.digest,out=(classification,version=null)=>({classification,sourceVersion:version,originalIdMustRemain:true,originalHistoryVerified:false});
 if(!raw||!rawAudit||!native||!nativeAudit||rawAudit.captureRowSha256!==D(C(raw))||nativeAudit.captureRowSha256!==D(C(native)))return out("RECEIPT_LINEAGE_REVIEW");
 if(raw.phase==="CAPTURED"&&native.phase==="CAPTURED")return out("CROSS_LANE_IDENTITY_CONFLICT");
 const m=io.meta(item.id,true);
 if(!m||m.id!==item.id||m.trashed!==false||m.ownedByMe!==true||m.shared!==false||m.driveId||io.privateOwnerOnly(item.id)!==true)return out("ORIGINAL_ACCESS_OR_ACL_REVIEW");
 const pinCurrent=p=>p?.sourceId===item.id&&p.sourceVersion===m.version&&Array.isArray(m.parents)&&C(m.parents)===C([p.sourceParentId])&&p.metadataSha256===D(C(m))&&io.current()===true;
 if(raw.phase==="CAPTURED"){
  const w=raw.witness,p=rawAudit.proof;
  if(native.phase!=="NON_NATIVE"||!w||p?.status!=="RAW_CURRENT_PAIR_VERIFIED"||p.sourceVersion!==w.sourceVersion||p.backupVersion!==w.backupVersion||p.sha256!==w.sha256||p.bytes!==w.bytes||w.sourceId!==item.id||w.sourceVersion!==raw.pin?.sourceVersion||p.originalVersionHistoryVerified!==false)return out("RAW_ARCHIVE_REVIEW");
  if(!pinCurrent(raw.pin))return out("ORIGINAL_CHANGED_RETAIN_ALL_VERSIONS");
  return out("RAW_CURRENT_SNAPSHOT_KEEP_ORIGINAL",m.version);
 }
 if(native.phase==="CAPTURED"){
  if(raw.phase!=="HOLD"||raw.pin||nativeAudit.phase!=="VERIFIED"||nativeAudit.sourceDrift!==false||nativeAudit.nextTask!==native.nextTask||nativeAudit.chainSha256!==native.chainSha256||nativeAudit.historyUnverified!==true||native.originalHistoryVerified!==false)return out("NATIVE_ARCHIVE_OR_PENDING_REVIEW");
  if(!pinCurrent(native.pin))return out("ORIGINAL_CHANGED_RETAIN_ALL_VERSIONS");
  return out("NATIVE_ARCHIVE_SNAPSHOT_KEEP_ORIGINAL_ID",m.version);
 }
 if(m.mime==="application/vnd.google-apps.document")return out("NATIVE_ARCHIVE_OR_PENDING_REVIEW");
 if(typeof m.mime==="string"&&m.mime.startsWith("application/vnd.google-apps."))return out("OTHER_NATIVE_FORMAT_REVIEW");
 return out("RAW_ARCHIVE_REVIEW");
}

function runV6WorkspaceLegacyCoverageStep(S,io,census,rawPlan,nativePlan,limit=4){
 const C=S.canonical,H=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),out=(status,x={})=>({status,...x,authorWrites:0,gatePassed:false,releaseAuthorized:false,originalHistoryVerified:false});
 if(!census||!Array.isArray(census.objects)||!Array.isArray(census.holds)||census.objects.length>100000||!rawPlan||!nativePlan||!io.rawStorage||!io.nativeStorage||!Number.isSafeInteger(limit)||limit<1||limit>16)return out("LEGACY_COVERAGE_SCOPE_REQUIRED");
 const valid=(p,kind)=>{const {seal,...b}=p;return H(seal)&&seal===io.digest(C(b))&&p.schema===1&&p.kind===kind&&p.ownerApproved===true&&p.censusSha256===io.digest(C(census))&&Array.isArray(p.sourceParentIds)&&new Set(p.sourceParentIds).size===p.sourceParentIds.length;};
 if(!valid(rawPlan,"WORKSPACE_LEGACY_CAPTURE_V1")||!valid(nativePlan,"WORKSPACE_LEGACY_NATIVE_CAPTURE_V1")||C(rawPlan.sourceParentIds.slice().sort())!==C(nativePlan.sourceParentIds.slice().sort()))return out("LEGACY_COVERAGE_SCOPE_REQUIRED");
 const total=census.objects.length,scope="v6_legacy_coverage_"+io.digest(C([rawPlan.seal,nativePlan.seal])),live=()=>io.current()===true;
 if(!live())return out("LEGACY_COVERAGE_SCOPE_REQUIRED");
 return io.lock(()=>{
  if(!live()||![rawPlan.binding,nativePlan.bindings.native,nativePlan.bindings.evidence].every(b=>io.checkBinding(b)===true))return out("LEGACY_COVERAGE_SCOPE_REQUIRED");
  const raw=io.rawStorage,native=io.nativeStorage,specs=[[raw,"v6_legacy_capture_"+rawPlan.seal,rawPlan.seal],[raw,"v6_legacy_recheck_"+rawPlan.seal,rawPlan.seal],[native,"v6_legacy_native_"+nativePlan.seal,nativePlan.seal],[native,"v6_legacy_native_recheck_"+nativePlan.seal,nativePlan.seal]],stores=specs.map(([storage,k])=>S.build({...storage,lock:f=>f()},k)),headers=stores.map(x=>x.loadHeader());
  if(headers.some((h,i)=>!h||h.state.planSeal!==specs[i][2]||h.state.total!==total||h.state.cursor!==total)||headers[1].state.capturePin!==io.digest(C(headers[0].ptr))||headers[3].state.capturePin!==io.digest(C(headers[2].ptr)))return out("LEGACY_COVERAGE_SWEEPS_INCOMPLETE");
  const pins=headers.map(h=>io.digest(C(h.ptr))),current=()=>live()&&specs.every(([storage,k],i)=>C(storage.head(k))===C(headers[i].ptr)),store=S.build({...raw,lock:f=>f(),setHead:(k,v)=>{if(!current())throw Error("LEGACY_COVERAGE_REVOKED");raw.setHead(k,v);}},scope);
  let h=store.loadHeader();
  if(!h){store.transaction(null,()=>({schema:1,scope,revision:0,pins,total,cursor:0,counts:{},rows:{},receipts:{}}));h=store.loadHeader();}
  const q=h.state;
  if(C(q.pins)!==C(pins)||q.total!==total||!Number.isSafeInteger(q.cursor)||q.cursor<0||q.cursor>total||Object.values(q.counts).some(v=>!Number.isSafeInteger(v)||v<0)||Object.values(q.counts).reduce((a,b)=>a+b,0)!==q.cursor)throw Error("LEGACY_COVERAGE_CHECKPOINT");
  const summary=z=>out(z.cursor===total?"LEGACY_COVERAGE_SNAPSHOT_COMPLETE":"LEGACY_COVERAGE_PROGRESS",{total,cursor:z.cursor,counts:z.counts,pendingUnpreserved:total,snapshotOnly:true,unresolvedCensusHolds:census.holds.length});
  if(q.cursor===total)return summary(q);
  const end=Math.min(total,q.cursor+limit),items=census.objects.slice(q.cursor,end),keys=specs.map(([, ,seal])=>items.map((x,i)=>io.digest(C([seal,q.cursor+i,x.id])))),pages=stores.map((st,i)=>st.loadKeys(keys[i])),outKeys=items.map((x,i)=>io.digest(C([scope,q.cursor+i,x.id]))),prior=store.loadKeys(outKeys);
  if(pages.some((x,i)=>C(x.ptr)!==C(headers[i].ptr))||prior.state.revision!==q.revision)throw Error("LEGACY_COVERAGE_CAS");
  const changes={},counts={...q.counts};
  for(let i=0;i<items.length;i++){
   if(!current())return out("LEGACY_COVERAGE_REVOKED");
   const item=items[i],itemPin=io.digest(C(item)),rows=pages.map((p,j)=>p.state.rows[keys[j][i]]);
   if(prior.state.rows[outKeys[i]]||rows.some(x=>!x||x.index!==q.cursor+i||x.itemPin!==itemPin))throw Error("LEGACY_COVERAGE_ROW");
   const result=v6WorkspaceLegacyCoverageClass(S,{...io,current},item,...rows);
   counts[result.classification]=(counts[result.classification]||0)+1;
   changes[outKeys[i]]={index:q.cursor+i,itemPin,receiptPins:rows.map(x=>io.digest(C(x))),...result};
  }
  if(!current())return out("LEGACY_COVERAGE_REVOKED");
  const z=store.transactionKeys(q.revision,outKeys,t=>{if(!current()||t.cursor!==q.cursor||C(t.pins)!==C(pins))throw Error("LEGACY_COVERAGE_CAS");for(const k of outKeys){if(t.rows[k])throw Error("LEGACY_COVERAGE_DUPLICATE");t.rows[k]=changes[k];}return {...t,revision:t.revision+1,cursor:end,counts};}).state;
  const after=store.loadKeys(outKeys).state;if(after.revision!==z.revision||outKeys.some(k=>C(after.rows[k])!==C(changes[k])))throw Error("LEGACY_COVERAGE_READBACK");
  return summary(after);
 });
}

function novelV6WorkspaceLegacyCoverageStep_(census,rawPlan,nativePlan){
 const p=PropertiesService.getScriptProperties(),keys=["NOVEL_V6_RUNTIME_CONFIG","NOVEL_RULE_INVENTORY_CONFIG","NOVEL_V6_NATIVE_SETUP_PROGRESS","NOVEL_V6_LEGACY_CAPTURE_GRANT","NOVEL_V6_LEGACY_NATIVE_CAPTURE_GRANT"],values=v6WorkspaceControlValues(p,keys),out=status=>({status,authorWrites:0,gatePassed:false,releaseAuthorized:false,originalHistoryVerified:false});
 if(novelV5ActiveBudget_||!values.every(Boolean)||!rawPlan||!nativePlan)return out("LEGACY_COVERAGE_SETUP_REQUIRED");
 try{
  const S=NovelV5Store,C=S.canonical,[cfg,inv,setup,rg,ng]=values.map(x=>JSON.parse(x)),writer=ScriptApp.getScriptId(),digest=s=>Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,s,Utilities.Charset.UTF_8).map(x=>(x&255).toString(16).padStart(2,"0")).join(""),n=validateV6NativeBindings(cfg,inv,[],writer),b=rawPlan.binding,t=cfg?.bindings?.transfer;
  const grant=(g,kind,plan,field,binding)=>{const {seal,...body}=g;return g.schema===1&&g.kind===kind&&g.ownerApproved===true&&g.writerId===writer&&g.planSeal===plan.seal&&g[field]===digest(C(binding))&&seal===digest(C(body));};
  if(cfg.writerId!==writer||cfg.enabled!==false||cfg.scheduleApproved!==false||cfg.publicWritesEnabled!==false||!b||!t||t.writerId!==writer||b.writerId!==writer||b.rootId!==t.rootId||b.folderId!==t.folderId||b.journalFolderId!==t.journalFolderId||b.maxBytes>t.maxBytes||C(n)!==C(nativePlan.bindings)||setup.schema!==1||setup.next!==4||C(setup.bindings)!==C(n)||!grant(rg,"WORKSPACE_LEGACY_PRIVATE_CAPTURE_GRANT_V1",rawPlan,"bindingSha256",b)||!grant(ng,"WORKSPACE_LEGACY_NATIVE_CAPTURE_GRANT_V1",nativePlan,"bindingsSha256",n)||ScriptApp.getProjectTriggers().length)return out("LEGACY_COVERAGE_SCOPE_REQUIRED");
  const retry="NOVEL_V6_LEGACY_COVERAGE_RETRY",budget=NovelV5Budget.create(()=>Date.now(),()=>p.getProperty(retry),v=>p.setProperty(retry,String(v)),{ms:100000,fetch:180,drive:160,blob:90},v6SharedBudget64(p)),plain=novelV6GasPrivateIO_({read:()=>null},{lock:f=>f()},budget),bindings=[b,n.native,n.evidence];
  let held=false;const configCurrent=()=>keys.every((k,i)=>p.getProperty(k)===values[i])&&!ScriptApp.getProjectTriggers().length,folderCurrent=()=>held&&configCurrent()&&bindings.every(x=>plain.checkBinding(x)&&plain.checkBinding({...x,folderId:x.journalFolderId}))&&configCurrent();
  const storage=x=>{const base=novelV5PrivateIO_(x.journalFolderId,writer);return {...base,lock:f=>{if(!held)throw Error("LEGACY_COVERAGE_LOCK");return f();},setHead:(k,v)=>{if(!folderCurrent())throw Error("LEGACY_COVERAGE_REVOKED");base.setHead(k,v);}};};
  const io={...plain,digest,current:()=>held&&configCurrent(),rawStorage:storage(b),nativeStorage:storage(n.evidence),checkBinding:x=>held&&configCurrent()&&bindings.some(z=>C(z)===C(x))&&plain.checkBinding(x),lock:fn=>{const l=LockService.getScriptLock();if(!l.tryLock(5000))throw Error("LEGACY_COVERAGE_BUSY");held=true;try{return folderCurrent()?fn():out("LEGACY_COVERAGE_SCOPE_REQUIRED");}finally{held=false;l.releaseLock();}}};
  novelV5ActiveBudget_=budget;
  // The pure coordinator checks current before acquiring its lock.
  try{return runV6WorkspaceLegacyCoverageStep(S,{...io,current:configCurrent},census,rawPlan,nativePlan);}finally{novelV5ActiveBudget_=null;}
 }catch(e){return out(e?.v5Deferred?"LEGACY_COVERAGE_DEFERRED":"LEGACY_COVERAGE_REVIEW");}
}

function testV6WorkspaceLegacyCoverage(S){
 const C=S.canonical,out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},digest=s=>{let h=2166136261;for(const x of s)h=Math.imul(h^x.charCodeAt(0),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8)},items=[{id:"raw",recordedVersions:["1","2"]},{id:"doc",recordedVersions:["3"]},{id:"sheet",recordedVersions:[]}],census={objects:items,holds:["DISCOVERY_INCOMPLETE"]},mk=(kind,b)=>{const x={schema:1,kind,ownerApproved:true,censusSha256:digest(C(census)),sourceParentIds:["src"],...b};return {...x,seal:digest(C(x))};},rp=mk("WORKSPACE_LEGACY_CAPTURE_V1",{binding:{}}),np=mk("WORKSPACE_LEGACY_NATIVE_CAPTURE_V1",{bindings:{native:{},evidence:{}}});
 function fixture(){
  const f={live:true,changed:false,reads:0},meta=k=>({id:k,version:k==="raw"?"2":k==="doc"?"3":"4",mime:k==="raw"?"text/plain":k==="doc"?"application/vnd.google-apps.document":"application/vnd.google-apps.spreadsheet",parents:["src"],trashed:false,ownedByMe:true,shared:false,...(f.changed&&k==="doc"?{version:"5"}:{})});
  const storage=()=>{const objects=new Map(),heads=new Map();let seq=0;return {digest,lock:fn=>fn(),head:k=>heads.get(k)||null,setHead:(k,v)=>heads.set(k,v),put:(k,v)=>{let id="o"+(++seq);objects.set(id,v);return id;},get:k=>objects.get(k)};},rs=storage(),ns=storage(),pin=k=>({sourceId:k,sourceVersion:meta(k).version,sourceParentId:"src",metadataSha256:digest(C(meta(k)))}),base=i=>({index:i,itemPin:digest(C(items[i]))}),raw=[{...base(0),phase:"CAPTURED",pin:pin("raw"),witness:{sourceId:"raw",sourceVersion:"2",backupVersion:"1",bytes:2,sha256:digest("raw")}}, {...base(1),phase:"HOLD",reason:"NATIVE_DOC_SEPARATE_LANE"},{...base(2),phase:"HOLD",reason:"OTHER_NATIVE_FORMAT_REVIEW"}],native=[{...base(0),phase:"NON_NATIVE"},{...base(1),phase:"CAPTURED",pin:pin("doc"),nextTask:3,chainSha256:digest("native"),originalHistoryVerified:false},{...base(2),phase:"NON_NATIVE"}],ra=raw.map((x,i)=>({...base(i),captureRowSha256:digest(C(x)),proof:i===0?{status:"RAW_CURRENT_PAIR_VERIFIED",sourceVersion:"2",backupVersion:"1",sha256:x.witness.sha256,bytes:2,originalVersionHistoryVerified:false}:{status:"HOLD"}})),na=native.map((x,i)=>({...base(i),captureRowSha256:digest(C(x)),phase:i===1?"VERIFIED":"NON_NATIVE",...(i===1?{sourceDrift:false,nextTask:3,chainSha256:x.chainSha256,historyUnverified:true}:{})}));
  function make(storage,name,plan,rows,capturePin){const scope=name+plan.seal,st=S.build(storage,scope);st.transaction(null,()=>({schema:1,scope,revision:0,planSeal:plan.seal,total:3,cursor:3,...(capturePin?{capturePin}:{}),rows:Object.fromEntries(rows.map((x,i)=>[digest(C([plan.seal,i,items[i].id])),x])),receipts:{}}));return digest(C(st.loadHeader().ptr));}
  const rawPin=make(rs,"v6_legacy_capture_",rp,raw),nativePin=make(ns,"v6_legacy_native_",np,native);make(rs,"v6_legacy_recheck_",rp,ra,rawPin);make(ns,"v6_legacy_native_recheck_",np,na,nativePin);
  const io={digest,current:()=>f.live,lock:fn=>fn(),checkBinding:()=>true,rawStorage:rs,nativeStorage:ns,meta:k=>{f.reads++;return meta(k);},privateOwnerOnly:()=>true};
  f.step=()=>runV6WorkspaceLegacyCoverageStep(S,io,census,rp,np,1);f.direct=(i,r=raw[i],a=ra[i],n=native[i],b=na[i])=>v6WorkspaceLegacyCoverageClass(S,io,items[i],r,a,n,b);f.raw=raw;f.ra=ra;f.native=native;f.na=na;return f;
 }
 let f=fixture();ok("joint coverage one original per turn",f.step().cursor===1&&f.reads===1);
 ok("native delegation is counted once as native archive rather than missing RAW",f.step().counts.NATIVE_ARCHIVE_SNAPSHOT_KEEP_ORIGINAL_ID===1);
 const q=f.step();ok("other native format remains explicit hold and history stays unresolved",q.status==="LEGACY_COVERAGE_SNAPSHOT_COMPLETE"&&q.counts.RAW_CURRENT_SNAPSHOT_KEEP_ORIGINAL===1&&q.counts.OTHER_NATIVE_FORMAT_REVIEW===1&&q.pendingUnpreserved===3&&!q.originalHistoryVerified&&q.unresolvedCensusHolds===1);
 ok("completed coverage reuses durable cursor",f.step().cursor===3&&f.reads===3);
 f=fixture();f.changed=true;f.step();ok("source version drift after archive recheck remains a hold",f.step().counts.ORIGINAL_CHANGED_RETAIN_ALL_VERSIONS===1);
 f=fixture();ok("altered receipt chain held",f.direct(0,f.raw[0],{...f.ra[0],captureRowSha256:digest("bad")}).classification==="RECEIPT_LINEAGE_REVIEW");
 f=fixture();const raw={...f.raw[1],pin:{sourceId:"doc"}};ok("uncertain RAW intent cannot be silently cleared by native archive",f.direct(1,raw,{...f.ra[1],captureRowSha256:digest(C(raw))}).classification==="NATIVE_ARCHIVE_OR_PENDING_REVIEW");
 f=fixture();f.live=false;ok("revoked joint census refuses read",f.step().status==="LEGACY_COVERAGE_SCOPE_REQUIRED"&&f.reads===0);
 return out;
}

// One durable, bounded turn across the five existing private legacy lanes.
// Each child retains its own grant, exact journal, lock and recovery rules.
// The coordinator never claims a history gate or creates a grant.
function runV6WorkspaceLegacyBatch(S,io,census,rawPlan,nativePlan){
 const C=S.canonical,H=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),lanes=["RAW_CAPTURE","NATIVE_CAPTURE","RAW_RECHECK","NATIVE_RECHECK","COVERAGE"],terminal=["LEGACY_CAPTURE_SWEEP_COMPLETE","LEGACY_NATIVE_SNAPSHOT_COMPLETE","LEGACY_CAPTURE_RECHECK_SNAPSHOT_COMPLETE","LEGACY_NATIVE_RECHECK_SNAPSHOT_COMPLETE","LEGACY_COVERAGE_SNAPSHOT_COMPLETE"],out=(status,x={})=>({status,...x,authorWrites:0,gatePassed:false,releaseAuthorized:false,originalHistoryVerified:false});
 if(!census||!Array.isArray(census.objects)||!Array.isArray(census.holds)||census.objects.length>100000||!rawPlan||!nativePlan||typeof io.lock!=="function"||typeof io.step!=="function")return out("LEGACY_BATCH_SCOPE_REQUIRED");
 const validPlan=(p,kind)=>{const {seal,...b}=p;return H(seal)&&seal===io.digest(C(b))&&p.schema===1&&p.kind===kind&&p.ownerApproved===true&&p.censusSha256===io.digest(C(census))&&Array.isArray(p.sourceParentIds)&&new Set(p.sourceParentIds).size===p.sourceParentIds.length;};
 if(!validPlan(rawPlan,"WORKSPACE_LEGACY_CAPTURE_V1")||!validPlan(nativePlan,"WORKSPACE_LEGACY_NATIVE_CAPTURE_V1")||C(rawPlan.sourceParentIds.slice().sort())!==C(nativePlan.sourceParentIds.slice().sort()))return out("LEGACY_BATCH_SCOPE_REQUIRED");
 const raw=rawPlan.binding,n=nativePlan.bindings?.native,e=nativePlan.bindings?.evidence;
 if(!raw||!n||!e||raw.writerId!==n.writerId||n.writerId!==e.writerId||[raw,n,e].some(x=>x.scope!=="PRIVATE_ISOLATED"||x.approved!==true)||new Set([raw.folderId,raw.journalFolderId,n.folderId,n.journalFolderId,e.folderId,e.journalFolderId]).size!==6)return out("LEGACY_BATCH_SCOPE_REQUIRED");
 const total=census.objects.length,scope=io.digest(C(["COVERAGE_V1",rawPlan.seal,nativePlan.seal,total])),scopeCurrent=()=>io.current(scope,rawPlan,nativePlan)===true;
 const validState=s=>s?.schema===1&&s.scope===scope&&Number.isSafeInteger(s.revision)&&s.revision>=0&&Number.isSafeInteger(s.next)&&s.next>=0&&s.next<lanes.length&&Array.isArray(s.done)&&s.done.length===5&&s.done.every(x=>typeof x==="boolean")&&(!s.done[2]||s.done[0])&&(!s.done[3]||s.done[1])&&(!s.done[4]||s.done.slice(0,4).every(Boolean))&&(!s.claim||(H(s.claim.token)&&Number.isSafeInteger(s.claim.expires)&&lanes.includes(s.claim.lane)));
 const initial=()=>({schema:1,scope,revision:0,next:0,done:[false,false,false,false,false],claim:null});
 const save=s=>{if(!scopeCurrent())throw Error("LEGACY_BATCH_REVOKED");io.write(s);if(C(io.read())!==C(s))throw Error("LEGACY_BATCH_READBACK");};
 const claim=io.lock(()=>{
  if(!scopeCurrent())return out("LEGACY_BATCH_SCOPE_REQUIRED");
  const s=io.read()||initial(),now=io.now();
  if(!validState(s)||!Number.isSafeInteger(now)||now<0)return out("LEGACY_BATCH_STATE_REVIEW");
  if(s.claim&&now<s.claim.expires)return out("LEGACY_BATCH_BUSY");
  if(s.done.every(Boolean))return out("LEGACY_BATCH_SNAPSHOTS_COMPLETE",{completed:5,total,pendingUnpreserved:total});
  // A GAS invocation has a shorter maximum runtime than this lease.
  // A lost response leaves the child journal to recover; advance the wheel
  // before dispatch so an unknown pending item cannot starve another lane.
  for(let k=0;k<5;k++){
   const i=(s.next+k)%5;
   if(s.done[i]||i===2&&!s.done[0]||i===3&&!s.done[1]||i===4&&!s.done.slice(0,4).every(Boolean))continue;
   const revision=s.revision+1,token=io.digest(C([scope,revision,now,lanes[i]])),p={lane:lanes[i],token,expires:now+420000};
   save({...s,revision,next:(i+1)%5,claim:p});return {claim:p,index:i};
  }
  return out("LEGACY_BATCH_STATE_REVIEW");
 });
 if(!claim?.claim)return claim;
 const {index}=claim,p=claim.claim;let result=null;
 try{if(scopeCurrent())result=io.step(p.lane);}catch(_){/* No unsafe retry; the child owns its intent. */}
 return io.lock(()=>{
  const s=io.read();
  if(!scopeCurrent()||!validState(s)||C(s.claim)!==C(p))return out("LEGACY_BATCH_CLAIM_CHANGED");
  const done=s.done.slice(),status=typeof result?.status==="string"&&/^LEGACY_[A-Z0-9_]{1,100}$/.test(result.status)?result.status:"LEGACY_BATCH_CHILD_REVIEW";
  // A terminal name alone is not a complete sweep. Each lane must report
  // its complete cursor, exact cardinality and explicitly closed gates.
  const counts=index===0?[result?.captured,result?.held]:index===1?[result?.verifiedCurrent,result?.held,result?.nonNative]:index===2?[result?.verified,result?.held]:index===3?[result?.verified,result?.held,result?.nonNative]:Object.values(result?.counts||{});
  if(status===terminal[index]&&result.snapshotOnly===true&&result.cursor===total&&result.total===total&&result.gatePassed===false&&result.releaseAuthorized===false&&result.originalHistoryVerified===false&&counts.every(x=>Number.isSafeInteger(x)&&x>=0)&&counts.reduce((a,b)=>a+b,0)===total)done[index]=true;
  save({...s,revision:s.revision+1,done,claim:null});
  return out(done.every(Boolean)?"LEGACY_BATCH_SNAPSHOTS_COMPLETE":"LEGACY_BATCH_PROGRESS",{lane:p.lane,childStatus:status,completed:done.filter(Boolean).length,total,pendingUnpreserved:total});
 });
}

// Internal GAS coordinator: both existing grants are mandatory. The short
// coordinator lock is released before a child takes the real script lock.
// The durable wheel contains only seals, lane names, booleans and counters.
function novelV6WorkspaceLegacyBatchStep_(census,rawPlan,nativePlan){
 const p=PropertiesService.getScriptProperties(),keys=["NOVEL_V6_RUNTIME_CONFIG","NOVEL_V6_LEGACY_CAPTURE_GRANT","NOVEL_V6_LEGACY_NATIVE_CAPTURE_GRANT"],raw=v6WorkspaceControlValues(p,keys),out=status=>({status,authorWrites:0,gatePassed:false,releaseAuthorized:false,originalHistoryVerified:false});
 if(novelV5ActiveBudget_||!raw.every(Boolean)||!rawPlan||!nativePlan)return out("LEGACY_BATCH_SETUP_REQUIRED");
 try{
  const S=NovelV5Store,C=S.canonical,[cfg,g,n]=raw.map(x=>JSON.parse(x)),writer=ScriptApp.getScriptId(),digest=s=>Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,s,Utilities.Charset.UTF_8).map(x=>(x&255).toString(16).padStart(2,"0")).join(""),grant=(x,kind,plan,field,bind)=>{const {seal,...body}=x;return x.schema===1&&x.kind===kind&&x.ownerApproved===true&&x.writerId===writer&&x.planSeal===plan.seal&&x[field]===digest(C(bind))&&seal===digest(C(body));};
  if(cfg.writerId!==writer||cfg.enabled!==false||cfg.scheduleApproved!==false||cfg.publicWritesEnabled!==false||!grant(g,"WORKSPACE_LEGACY_PRIVATE_CAPTURE_GRANT_V1",rawPlan,"bindingSha256",rawPlan.binding)||!grant(n,"WORKSPACE_LEGACY_NATIVE_CAPTURE_GRANT_V1",nativePlan,"bindingsSha256",nativePlan.bindings)||ScriptApp.getProjectTriggers().length)return out("LEGACY_BATCH_SCOPE_REQUIRED");
  const key="NOVEL_V6_LEGACY_BATCH_"+digest(C(["COVERAGE_V1",rawPlan.seal,nativePlan.seal,census?.objects?.length]));
  const current=()=>v6WorkspaceControlsCurrent(p,keys,raw)&&!ScriptApp.getProjectTriggers().length;
  return runV6WorkspaceLegacyBatch(S,{digest,current,now:()=>Date.now(),read:()=>{const x=p.getProperty(key);return x?JSON.parse(x):null;},write:x=>{if(!current())throw Error("LEGACY_BATCH_REVOKED");p.setProperty(key,C(x));},lock:f=>{const l=LockService.getScriptLock();if(!l.tryLock(5000))throw Error("LEGACY_BATCH_BUSY");try{return f();}finally{l.releaseLock();}},step:lane=>{
   if(!current())throw Error("LEGACY_BATCH_REVOKED");
   return lane==="COVERAGE"?novelV6WorkspaceLegacyCoverageStep_(census,rawPlan,nativePlan):lane==="RAW_CAPTURE"?novelV6WorkspaceLegacyCaptureStep_(census,rawPlan):lane==="RAW_RECHECK"?novelV6WorkspaceLegacyCaptureStep_(census,rawPlan,true):lane==="NATIVE_CAPTURE"?novelV6WorkspaceLegacyNativeStep_(census,nativePlan):novelV6WorkspaceLegacyNativeStep_(census,nativePlan,true);
  }},census,rawPlan,nativePlan);
 }catch(_){return out("LEGACY_BATCH_REVIEW");}
}

function testV6WorkspaceLegacyBatch(S){
 const C=S.canonical,out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},digest=s=>{let h=2166136261;for(const x of s)h=Math.imul(h^x.charCodeAt(0),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8)},census={objects:[{id:"source",recordedVersions:[]}],holds:[]},bind=(folderId,journalFolderId)=>({writerId:"writer",rootId:"root",folderId,journalFolderId,scope:"PRIVATE_ISOLATED",approved:true,maxBytes:100}),plan=(kind,b)=>{const x={schema:1,kind,ownerApproved:true,censusSha256:digest(C(census)),sourceParentIds:["src"],...b};return {...x,seal:digest(C(x))};},r=plan("WORKSPACE_LEGACY_CAPTURE_V1",{binding:bind("raw","rj")}),n=plan("WORKSPACE_LEGACY_NATIVE_CAPTURE_V1",{bindings:{native:bind("native","nj"),evidence:bind("evidence","ej")}});
 function fixture(){
  const f={state:null,now:100,live:true,locked:false,calls:[],fail:false,malformed:false,loseAck:false};
  const done={RAW_CAPTURE:["LEGACY_CAPTURE_SWEEP_COMPLETE",{captured:1,held:0}],NATIVE_CAPTURE:["LEGACY_NATIVE_SNAPSHOT_COMPLETE",{verifiedCurrent:1,held:0,nonNative:0}],RAW_RECHECK:["LEGACY_CAPTURE_RECHECK_SNAPSHOT_COMPLETE",{verified:1,held:0}],NATIVE_RECHECK:["LEGACY_NATIVE_RECHECK_SNAPSHOT_COMPLETE",{verified:1,held:0,nonNative:0}],COVERAGE:["LEGACY_COVERAGE_SNAPSHOT_COMPLETE",{counts:{NATIVE_ARCHIVE_SNAPSHOT_KEEP_ORIGINAL_ID:1}}]};
  const io={digest,current:()=>f.live,now:()=>f.now,read:()=>f.state&&JSON.parse(C(f.state)),write:x=>{if(!f.locked)throw Error("unlocked write");if(f.loseAck&&!x.claim)throw Error("lost ack");f.state=JSON.parse(C(x));},lock:fn=>{if(f.locked)throw Error("nested lock");f.locked=true;try{return fn();}finally{f.locked=false;}},step:lane=>{if(f.locked)throw Error("child under scheduler lock");f.calls.push(lane);if(f.fail&&lane==="RAW_CAPTURE")throw Error("unknown");const [status,counts]=done[lane];return {status,...counts,total:1,cursor:f.malformed?0:1,snapshotOnly:true,gatePassed:false,releaseAuthorized:false,originalHistoryVerified:false};}};
  f.step=(rp=r,np=n)=>runV6WorkspaceLegacyBatch(S,io,census,rp,np);return f;
 }
 let f=fixture();for(let i=0;i<5;i++)f.step();ok("one bounded turn per lane and capture dependencies",f.calls.join(",")==="RAW_CAPTURE,NATIVE_CAPTURE,RAW_RECHECK,NATIVE_RECHECK,COVERAGE"&&f.step().status==="LEGACY_BATCH_SNAPSHOTS_COMPLETE");
 ok("finished snapshots do not imply original history or release",f.step().originalHistoryVerified===false&&f.step().pendingUnpreserved===1&&f.calls.length===5);
 f=fixture();f.fail=true;f.step();f.step();f.step();ok("unknown RAW pending does not starve native capture and recheck",f.calls.join(",")==="RAW_CAPTURE,NATIVE_CAPTURE,NATIVE_RECHECK");
 f=fixture();f.malformed=true;f.step();ok("terminal name with incomplete cursor cannot mark lane done",!f.state.done[0]);
 f=fixture();f.loseAck=true;try{f.step();}catch(_){}ok("lost acknowledgement leaves persisted claim",f.state.claim?.lane==="RAW_CAPTURE"&&f.step().status==="LEGACY_BATCH_BUSY");
 f.now+=420001;f.loseAck=false;ok("expired claim rotates rather than blind resend",f.step().lane==="NATIVE_CAPTURE"&&f.calls.join(",")==="RAW_CAPTURE,NATIVE_CAPTURE");
 f=fixture();f.live=false;ok("revoked scope prevents dispatch",f.step().status==="LEGACY_BATCH_SCOPE_REQUIRED"&&f.calls.length===0);
 f=fixture();const bad=plan("WORKSPACE_LEGACY_NATIVE_CAPTURE_V1",{sourceParentIds:["other"],bindings:n.bindings});ok("mismatched parent scope never runs",f.step(r,bad).status==="LEGACY_BATCH_SCOPE_REQUIRED");
 return out;
}

// Legacy native sources reuse the current native copy and evidence engines.
// One external native task per step; the original ID is never modified.
// The file version is a concurrency pin, NOT a Drive revision ID.
function runV6WorkspaceLegacyNativeStep(S,io,census,plan){
 const C=S.canonical,H=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),ver=x=>typeof x==="string"&&/^[0-9]{1,40}$/.test(x),DOC="application/vnd.google-apps.document",out=(status,x={})=>({status,...x,sourceWrites:0,gatePassed:false,releaseAuthorized:false,originalHistoryVerified:false});
 if(!plan||!census||!Array.isArray(census.objects)||!Array.isArray(census.holds)||!io.storage||typeof io.lock!=="function"||typeof io.nativeTask!=="function"||typeof io.baseReceipts!=="function")return out("LEGACY_NATIVE_SCOPE_REQUIRED");
 const {seal,...body}=plan,b=plan.bindings;
 if(C(Object.keys(body).sort())!==C(["schema","kind","ownerApproved","bindings","censusSha256","sourceParentIds"].sort())||plan.schema!==1||plan.kind!=="WORKSPACE_LEGACY_NATIVE_CAPTURE_V1"||plan.ownerApproved!==true||!H(seal)||seal!==io.digest(C(body))||plan.censusSha256!==io.digest(C(census))||!b||!Array.isArray(plan.sourceParentIds)||census.objects.length>100000)return out("LEGACY_NATIVE_SCOPE_REQUIRED");
 const n=b.native,e=b.evidence,valid=x=>x&&x.scope==="PRIVATE_ISOLATED"&&x.approved===true&&x.allowInitialize===false&&[x.writerId,x.rootId,x.folderId,x.journalFolderId].every(id)&&Number.isSafeInteger(x.maxBytes)&&x.maxBytes>0&&x.maxBytes<=8*1024*1024;
 if(!valid(n)||!valid(e)||n.writerId!==e.writerId||n.rootId!==e.rootId||new Set([n.rootId,n.folderId,n.journalFolderId,e.folderId,e.journalFolderId]).size!==5||new Set(plan.sourceParentIds).size!==plan.sourceParentIds.length||plan.sourceParentIds.some(k=>!id(k)||[n.folderId,n.journalFolderId,e.folderId,e.journalFolderId].includes(k)))return out("LEGACY_NATIVE_SCOPE_REQUIRED");
 const freeze=x=>{if(x&&typeof x==="object"){Object.values(x).forEach(freeze);Object.freeze(x);}return x;},approved=freeze(JSON.parse(C(plan))),items=freeze(JSON.parse(C(census.objects))),parents=new Set(approved.sourceParentIds),deny=new Set([n.rootId,n.folderId,n.journalFolderId,e.folderId,e.journalFolderId]),total=items.length;
 if(new Set(items.map(x=>x.id)).size!==total||items.some(x=>!id(x.id)||deny.has(x.id)||!Array.isArray(x.recordedVersions)))return out("LEGACY_NATIVE_SCOPE_REQUIRED");
 const current=()=>io.current()===true&&io.scopeCurrent(approved)===true;
 if(!current())return out("LEGACY_NATIVE_SCOPE_REQUIRED");
 return io.lock(()=>{
  if(!current()||io.checkBinding(approved.bindings.native)!==true||io.checkBinding(approved.bindings.evidence)!==true)return out("LEGACY_NATIVE_SCOPE_REQUIRED");
  const scope="v6_legacy_native_"+seal,store=S.build({...io.storage,lock:f=>f(),setHead:(k,v)=>{if(!current())throw Error("LEGACY_NATIVE_REVOKED");io.storage.setHead(k,v);}},scope);
  let h=store.loadHeader();
  if(!h){store.transaction(null,()=>({schema:1,scope,revision:0,planSeal:seal,total,cursor:0,verifiedCurrent:0,held:0,nonNative:0,rows:{},receipts:{}}));h=store.loadHeader();}
  const q=h.state;
  if(q.planSeal!==seal||q.total!==total||!Number.isSafeInteger(q.cursor)||q.cursor<0||q.cursor>total||q.verifiedCurrent+q.held+q.nonNative!==q.cursor)throw Error("LEGACY_NATIVE_CHECKPOINT");
  const summary=(status,z)=>out(status,{cursor:z.cursor,total,verifiedCurrent:z.verifiedCurrent,held:z.held,nonNative:z.nonNative,pendingUnpreserved:total,snapshotOnly:true});
  if(q.cursor===total)return summary("LEGACY_NATIVE_SNAPSHOT_COMPLETE",q);
  const item=items[q.cursor],itemPin=io.digest(C(item)),key=io.digest(C([seal,q.cursor,item.id])),old=store.loadKeys([key]);
  if(old.state.revision!==q.revision)throw Error("LEGACY_NATIVE_CAS");
  let row=old.state.rows[key]||null;
  function save(next,advance=false){
   const p=store.loadKeys([key]);
   if(!current()||p.state.cursor!==q.cursor||C(p.state.rows[key]||null)!==C(row))throw Error("LEGACY_NATIVE_CAS");
   const z=store.transactionKeys(p.state.revision,[key],s=>{s.rows[key]=next;s.revision++;if(advance){s.cursor++;if(next.phase==="CAPTURED")s.verifiedCurrent++;else if(next.phase==="NON_NATIVE")s.nonNative++;else s.held++;}return s;}).state;
   if(C(store.loadKeys([key]).state.rows[key])!==C(next))throw Error("LEGACY_NATIVE_READBACK");
   row=next;return z;
  }
  const hold=reason=>summary("LEGACY_NATIVE_ITEM_HELD",save({...(row||{index:q.cursor,itemPin}),phase:"HOLD",reason},true));
  const m=io.meta(item.id,true);
  if(row&&(row.index!==q.cursor||row.itemPin!==itemPin||row.phase!=="INTENT"))throw Error("LEGACY_NATIVE_ROW");
  if(!row&&m?.id===item.id&&m.trashed===false&&typeof m.mime==="string"&&m.mime!==DOC)return summary("LEGACY_NATIVE_NON_DOC",save({index:q.cursor,itemPin,phase:"NON_NATIVE"},true));
  if(!m||m.id!==item.id||m.mime!==DOC||m.trashed!==false||m.ownedByMe!==true||m.shared!==false||m.driveId||!ver(m.version)||m.canDownload!==true||m.canCopy!==true||!Array.isArray(m.parents)||m.parents.length!==1||!parents.has(m.parents[0])||io.privateOwnerOnly(item.id)!==true)return hold("NATIVE_SOURCE_SCOPE_REVIEW");
  const pin={sourceId:item.id,sourceVersion:m.version,sourceParentId:m.parents[0],metadataSha256:io.digest(C(m))};
  if(row&&C(row.pin)!==C(pin))return hold("NATIVE_SOURCE_CHANGED_RETAIN_PRIOR_EVIDENCE");
  if(!row)save({index:q.cursor,itemPin,phase:"INTENT",pin,nextTask:0,copy:null,structurePin:null,indexPin:null,taskPin:null,chainSha256:io.digest(C([])),renderedImages:0,revisionExports:0},false);
  const same=()=>current()&&C(io.meta(item.id,true))===C(m)&&io.privateOwnerOnly(item.id)===true;
  if(!same())return hold("NATIVE_SOURCE_CHANGED_RETAIN_PRIOR_EVIDENCE");
  // Base receipts come only from the bound private evidence journal, not
  // caller manifests. Freeze the expanded job plan after the first 3 tasks.
  const base=io.baseReceipts(approved.bindings.evidence,pin,same);
  if(!base||!same())return hold("NATIVE_EVIDENCE_JOURNAL_REVIEW");
  const job={sourceId:pin.sourceId,sourceVersion:pin.sourceVersion,captureImages:true,captureRevisionExports:true};
  const tasks= v6NativeTaskPlan(io.digest,approved.bindings.evidence,job,pin.sourceVersion,base.structure,base.index);
  if(row.nextTask>=1&&!row.copy||row.nextTask>=2&&(!base.structure||io.digest(C(base.structure))!==row.structurePin)||row.nextTask>=3&&(!base.index||io.digest(C(base.index))!==row.indexPin))return hold("NATIVE_PRIOR_RECEIPT_CHANGED");
  const taskPin=io.digest(C(tasks));
  if(row.nextTask>=3&&row.taskPin&&row.taskPin!==taskPin)return hold("NATIVE_TASK_SET_CHANGED");
  if(row.nextTask>=tasks.length){
   if(!row.copy||!row.structurePin||!row.indexPin||!row.taskPin||row.taskPin!==taskPin)return hold("NATIVE_TASK_PROOF_REQUIRED");
   return summary("LEGACY_NATIVE_CURRENT_CAPTURED",save({...row,phase:"CAPTURED",providerHistoryMayBeIncomplete:true,originalUploadsUnverified:true,originalHistoryVerified:false,recordedVersionsUnmapped:item.recordedVersions.slice()},true));
  }
  const task=tasks[row.nextTask],result=io.nativeTask(approved.bindings,pin,task,same);
  if(!same())return hold("NATIVE_SOURCE_CHANGED_RETAIN_PRIOR_EVIDENCE");
  if(!result||result.sourceId!==pin.sourceId||result.sourceVersion!==pin.sourceVersion)return hold("NATIVE_RESULT_IDENTITY_REVIEW");
  let next={...row,nextTask:row.nextTask+1};
  if(task.kind==="COPY"){
   if(result.status!=="NATIVE_COPY_STRUCTURE_VERIFIED"||result.nativeOriginal?.verified!==true||result.textStructure?.verified!==true||!H(result.nativeOriginal.evidenceSha256)||!id(result.objectId)||result.objectId===item.id||deny.has(result.objectId)||!ver(result.copyVersion))return hold("NATIVE_COPY_REVIEW");
   next.copy={objectId:result.objectId,version:result.copyVersion,structureSha256:result.nativeOriginal.evidenceSha256};
  }else{
   const r=result.receipt,expectedItem=task.locator||task.revisionId||"";
   if(result.status!=="EVIDENCE_VERIFIED"||!r||r.phase!=="VERIFIED"||r.key!==task.key||r.sourceId!==item.id||r.sourceVersion!==pin.sourceVersion||r.kind!==task.kind||r.item!==expectedItem||!id(r.objectId)||r.objectId===item.id||deny.has(r.objectId)||!ver(r.copyVersion)||!H(r.sha256))return hold("NATIVE_EVIDENCE_REVIEW");
   if(task.kind==="STRUCTURE"){
    if(r.summary?.structureSha256!==row.copy.structureSha256)return hold("NATIVE_STRUCTURE_DRIFT");
    next.structurePin=io.digest(C(r));
   }else if(task.kind==="REVISION_INDEX"){
    if(r.summary?.apiPagesComplete!==true||r.summary?.providerHistoryMayBeIncomplete!==true||!Array.isArray(r.summary.revisionIds))return hold("NATIVE_REVISION_INDEX_REVIEW");
    next.indexPin=io.digest(C(r));
    const expanded=v6NativeTaskPlan(io.digest,approved.bindings.evidence,job,pin.sourceVersion,base.structure,r);
    next.taskPin=io.digest(C(expanded));
   }else if(task.kind==="IMAGE"){
    if(r.summary?.representation!=="DOCS_RENDERED_IMAGE_NOT_ORIGINAL_UPLOAD")return hold("NATIVE_IMAGE_REPRESENTATION_REVIEW");
    next.renderedImages++;
   }else if(task.kind==="REVISION_DOCX"){
    if(r.summary?.revisionId!==task.revisionId||r.summary?.representation!=="REVISION_DOCX_EXPORT_NOT_NATIVE_HISTORY")return hold("NATIVE_REVISION_REPRESENTATION_REVIEW");
    next.revisionExports++;
   }
  }
  next.chainSha256=io.digest(C([row.chainSha256,task.kind,task.kind==="COPY"?next.copy:io.digest(C(result.receipt))]));
  return summary("LEGACY_NATIVE_TASK_CAPTURED",save(next,false));
 });
}


// A separate, bounded archive audit. This consumes only the completed
// capture journal and the same owner-approved scope. No capture retry,
// source mutation, or claim of complete native revision history.
function runV6WorkspaceLegacyNativeRecheck(S,io,census,plan){
 const C=S.canonical,H=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),out=(status,x={})=>({status,...x,sourceWrites:0,gatePassed:false,releaseAuthorized:false,originalHistoryVerified:false});
 if(!plan||!census||!Array.isArray(census.objects)||!Array.isArray(census.holds)||census.objects.length>100000||!io.storage||typeof io.lock!=="function"||typeof io.recheckTask!=="function")return out("LEGACY_NATIVE_RECHECK_SCOPE_REQUIRED");
 const {seal,...body}=plan,b=plan.bindings;
 if(!H(seal)||seal!==io.digest(C(body))||plan.schema!==1||plan.kind!=="WORKSPACE_LEGACY_NATIVE_CAPTURE_V1"||plan.ownerApproved!==true||plan.censusSha256!==io.digest(C(census))||!b?.native||!b?.evidence)return out("LEGACY_NATIVE_RECHECK_SCOPE_REQUIRED");
 const approved=JSON.parse(C(plan)),items=JSON.parse(C(census.objects)),total=items.length,live=()=>io.current()===true&&io.scopeCurrent(approved)===true;
 if(!live())return out("LEGACY_NATIVE_RECHECK_SCOPE_REQUIRED");
 return io.lock(()=>{
  if(!live()||io.checkBinding(approved.bindings.native)!==true||io.checkBinding(approved.bindings.evidence)!==true)return out("LEGACY_NATIVE_RECHECK_SCOPE_REQUIRED");
  const captureScope="v6_legacy_native_"+seal,cap=S.build({...io.storage,lock:f=>f()},captureScope),h=cap.loadHeader();
  if(!h||h.state.planSeal!==seal||h.state.total!==total||h.state.cursor!==total||h.state.verifiedCurrent+h.state.held+h.state.nonNative!==total)return out("LEGACY_NATIVE_RECHECK_CAPTURE_INCOMPLETE");
  const capturePin=io.digest(C(h.ptr)),current=()=>live()&&C(io.storage.head(captureScope))===C(h.ptr),scope="v6_legacy_native_recheck_"+seal,store=S.build({...io.storage,lock:f=>f(),setHead:(k,v)=>{if(!current())throw Error("LEGACY_NATIVE_RECHECK_REVOKED");io.storage.setHead(k,v);}},scope);
  let head=store.loadHeader();
  if(!head){store.transaction(null,()=>({schema:1,scope,revision:0,planSeal:seal,capturePin,total,cursor:0,verified:0,held:0,nonNative:0,metadataOnly:0,bytesRead:0,rows:{},receipts:{}}));head=store.loadHeader();}
  const q=head.state;
  if(q.planSeal!==seal||q.capturePin!==capturePin||q.total!==total||!Number.isSafeInteger(q.cursor)||q.cursor<0||q.cursor>total||q.verified+q.held+q.nonNative!==q.cursor)throw Error("LEGACY_NATIVE_RECHECK_CHECKPOINT");
  const summary=z=>out(z.cursor===total?"LEGACY_NATIVE_RECHECK_SNAPSHOT_COMPLETE":"LEGACY_NATIVE_RECHECK_PROGRESS",{cursor:z.cursor,total,verified:z.verified,held:z.held,nonNative:z.nonNative,metadataOnly:z.metadataOnly,bytesRead:z.bytesRead,pendingUnpreserved:total,snapshotOnly:true});
  if(q.cursor===total)return summary(q);
  const item=items[q.cursor],itemPin=io.digest(C(item)),key=io.digest(C([seal,q.cursor,item.id])),selected=cap.loadKeys([key]),old=store.loadKeys([key]),x=selected.state.rows[key];
  if(C(selected.ptr)!==C(h.ptr)||old.state.revision!==q.revision||!x||x.index!==q.cursor||x.itemPin!==itemPin||!["CAPTURED","HOLD","NON_NATIVE"].includes(x.phase))throw Error("LEGACY_NATIVE_RECHECK_ROW");
  const captureRowSha256=io.digest(C(x)),row=old.state.rows[key]||{index:q.cursor,itemPin,captureRowSha256,nextTask:0,chainSha256:io.digest(C([])),sourceDrift:false};
  if(row.captureRowSha256!==captureRowSha256||row.itemPin!==itemPin||row.index!==q.cursor||!Number.isSafeInteger(row.nextTask)||row.nextTask<0||row.phase)throw Error("LEGACY_NATIVE_RECHECK_ROW");
  function save(next,phase=null,mode=null){
   if(!current())throw Error("LEGACY_NATIVE_RECHECK_REVOKED");
   const value=phase?{...next,phase}:next;
   const z=store.transactionKeys(q.revision,[key],t=>{if(!current()||t.cursor!==q.cursor||t.capturePin!==capturePin||C(t.rows[key]||null)!==C(old.state.rows[key]||null))throw Error("LEGACY_NATIVE_RECHECK_CAS");t.rows[key]=value;t.revision++;if(phase){t.cursor++;if(phase==="VERIFIED")t.verified++;else if(phase==="NON_NATIVE")t.nonNative++;else t.held++;}if(mode==="CHECKSUM")t.metadataOnly++;if(mode==="BYTES")t.bytesRead++;return t;}).state;
   if(C(store.loadKeys([key]).state.rows[key])!==C(value))throw Error("LEGACY_NATIVE_RECHECK_READBACK");
   return summary(z);
  }
  const hold=reason=>save({...row,reason},"HOLD");
  if(x.phase==="NON_NATIVE")return save(row,"NON_NATIVE");
  if(x.phase==="HOLD")return hold("CAPTURE_HELD");
  if(x.pin?.sourceId!==item.id||!H(x.chainSha256)||!H(x.taskPin)||!x.copy||x.originalHistoryVerified!==false)return hold("CAPTURE_RECEIPT_REVIEW");
  const base=io.baseReceipts(approved.bindings.evidence,x.pin,current);
  if(!base?.structure||!base?.index||io.digest(C(base.structure))!==x.structurePin||io.digest(C(base.index))!==x.indexPin)return hold("ARCHIVE_BASE_RECEIPT_CHANGED");
  const tasks=v6NativeTaskPlan(io.digest,approved.bindings.evidence,{sourceId:item.id,sourceVersion:x.pin.sourceVersion,captureImages:true,captureRevisionExports:true},x.pin.sourceVersion,base.structure,base.index);
  if(io.digest(C(tasks))!==x.taskPin||tasks.length!==x.nextTask||row.nextTask>tasks.length)return hold("ARCHIVE_TASK_SET_CHANGED");
  // A changed/missing original does not redirect an archive read to its
  // new version. Verify old objects, but keep original identity/history held.
  const sourceStable=()=>{const m=io.meta(item.id,true);return !!m&&io.digest(C(m))===x.pin.metadataSha256&&io.privateOwnerOnly(item.id)===true;};
  const drift=row.sourceDrift||!sourceStable();
  if(row.nextTask===tasks.length)return row.chainSha256!==x.chainSha256?hold("ARCHIVE_RECEIPT_CHAIN_MISMATCH"):save({...row,sourceDrift:drift,historyUnverified:true,...(drift?{reason:"ORIGINAL_CHANGED_RETAIN_ALL_VERSIONS"}:{})},drift?"HOLD":"VERIFIED");
  const task=tasks[row.nextTask],proof=io.recheckTask(approved.bindings,x.pin,task,current);
  if(!proof||proof.verified!==true||!["STRUCTURE","CHECKSUM","BYTES"].includes(proof.mode))return hold("ARCHIVE_OBJECT_RECHECK_REQUIRED");
  const part=task.kind==="COPY"?proof.copy:proof.receiptSha256;
  if(task.kind==="COPY"?C(part)!==C(x.copy):!H(part))return hold("ARCHIVE_RECEIPT_IDENTITY_MISMATCH");
  return save({...row,nextTask:row.nextTask+1,chainSha256:io.digest(C([row.chainSha256,task.kind,part])),sourceDrift:drift||!sourceStable()},null,proof.mode);
 });
}

// Adapter for the existing actual native engines. All nested journals use
// the already-held outer lock. Exact source pin is enforced again at every
// dispatch, and engine writes can target only its bound private destination.
function v6WorkspaceLegacyNativeProvider(S,io,b,copyJournal,evidenceJournal,engines){
 const C=S.canonical;
 function baseReceipts(target,pin,current){
  if(C(target)!==C(b.evidence)||!current())return null;
  return evidenceJournal.lock(()=>{
   const keys=["STRUCTURE","REVISION_INDEX"].map(k=>v6NativeEvidenceKey(io.digestText,target,pin.sourceId,pin.sourceVersion,k)),r=evidenceJournal.getMany(keys);
   return current()?{structure:r[0],index:r[1]}:null;
  });
 }
 function nativeTask(bind,pin,task,current){
  if(C(bind)!==C(b)||!current())throw Error("LEGACY_NATIVE_PROVIDER_SCOPE");
  const target=task.kind==="COPY"?b.native:b.evidence,allowed=x=>C(x)===C(target)&&current()===true&&io.checkBinding(target)===true;
  const source=k=>k===pin.sourceId&&current()===true?{privateApproved:true,revision:1,sourceParentId:pin.sourceParentId}:null;
  const scoped={...io,checkBinding:allowed,control:source,allocateId:x=>{if(!allowed(x===undefined?target:x))throw Error("LEGACY_NATIVE_PROVIDER_SCOPE");return io.allocateId(target);},createPrivate:(j,bytes,x)=>{if(!allowed(x)||j.sourceId!==pin.sourceId||j.sourceVersion!==pin.sourceVersion)throw Error("LEGACY_NATIVE_PROVIDER_SCOPE");return io.createPrivate(j,bytes,target);}};
  const job={sourceId:pin.sourceId,sourceVersion:pin.sourceVersion,...(task.kind==="COPY"?{}:{kind:task.kind,...(task.locator?{locator:task.locator}:{}),...(task.revisionId?{revisionId:task.revisionId}:{})})};
  const wrap=j=>({...j,put:(k,v)=>{if(!allowed(target)||v.sourceId!==pin.sourceId||v.sourceVersion!==pin.sourceVersion)throw Error("LEGACY_NATIVE_PROVIDER_SCOPE");j.put(k,v);}});
  if(!allowed(target))throw Error("LEGACY_NATIVE_PROVIDER_SCOPE");
  return task.kind==="COPY"?engines.copy(target,scoped,wrap(copyJournal),job):engines.evidence(target,scoped,wrap(evidenceJournal),job);
 }
 function recheckTask(bind,pin,task,current){
  if(C(bind)!==C(b)||!current())return null;
  const target=task.kind==="COPY"?b.native:b.evidence,valid=()=>current()&&io.checkBinding(target)===true;
  if(!valid())return null;
  const copy=task.kind==="COPY",key=copy?io.digestText(JSON.stringify(["V6_NATIVE_COPY",target.writerId,target.rootId,target.folderId,pin.sourceId,pin.sourceVersion])):task.key,j=copy?copyJournal:evidenceJournal;
  return j.lock(()=>{
   const r=j.get(key),id=k=>typeof k==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(k);
   if(!r||r.key!==key||r.sourceId!==pin.sourceId||r.sourceVersion!==pin.sourceVersion||!id(r.objectId)||r.objectId===pin.sourceId||![r.copyVersion,r.sha256].every(x=>typeof x==="string")||!/^[0-9]{1,40}$/.test(r.copyVersion)||!/^[a-f0-9]{64}$/.test(r.sha256)||r.phase!==(copy?"COPY_OBSERVED":"VERIFIED"))return null;
   if(!copy&&(r.kind!==task.kind||r.item!==(task.locator||task.revisionId||"")||!Number.isSafeInteger(r.bytes)||r.bytes<1||r.bytes>target.maxBytes))return null;
   const match=m=>m?.id===r.objectId&&m.name===(copy?"V6_NATIVE_":"V6_EVIDENCE_")+key&&m.version===r.copyVersion&&m.mime===(copy?"application/vnd.google-apps.document":r.mime)&&m.ownedByMe===true&&m.shared===false&&m.trashed===false&&!m.driveId&&C(m.parents)===C([target.folderId])&&m.appProperties?.novelV6Writer===target.writerId&&m.appProperties?.[copy?"novelV6Native":"novelV6Intent"]===key&&io.privateOwnerOnly(r.objectId)===true;
   const before=io.meta(r.objectId,true);
   if(!match(before)||!valid())return null;
   let mode;
   if(copy){
    if(typeof io.archiveDocument!=="function")return null;
    const d=io.archiveDocument(r.objectId);
    if(d?.documentId!==r.objectId||inspectV6NativeDocument(d,io.digestText).sha256!==r.sha256)return null;
    mode="STRUCTURE";
   }else if(before.sha256Checksum){
    if(before.sha256Checksum!==r.sha256||String(before.size)!==String(r.bytes))return null;
    mode="CHECKSUM";
   }else{
    const data=io.readPrivate(r.objectId,target);
    if(!data||!match(data.meta)||data.bytes.length!==r.bytes||io.digestBytes(data.bytes)!==r.sha256)return null;
    mode="BYTES";
   }
   if(!valid()||!match(io.meta(r.objectId,true))||C(io.meta(r.objectId,true))!==C(before)||C(j.get(key))!==C(r))return null;
   return copy?{verified:true,mode,copy:{objectId:r.objectId,version:r.copyVersion,structureSha256:r.sha256}}:{verified:true,mode,receiptSha256:io.digestText(C(r))};
  });
 }
 return {baseReceipts,nativeTask,recheckTask};
}
// GAS internal paused candidate; no public entry point or new OAuth scopes.
// An existing separately sealed bulk approval and initialized journals are
// required. No automatic grant creation, legacy source mutation or schedule.
function novelV6WorkspaceLegacyNativeStep_(census,plan,recheck=false){
 const p=PropertiesService.getScriptProperties(),writer=ScriptApp.getScriptId(),keys=["NOVEL_V6_RUNTIME_CONFIG","NOVEL_RULE_INVENTORY_CONFIG","NOVEL_V6_NATIVE_SETUP_PROGRESS","NOVEL_V6_LEGACY_NATIVE_CAPTURE_GRANT"],raw=v6WorkspaceControlValues(p,keys),out=status=>({status,sourceWrites:0,gatePassed:false,releaseAuthorized:false});
 if(novelV5ActiveBudget_||!raw.every(Boolean)||!plan)return out("LEGACY_NATIVE_SETUP_REQUIRED");
 try{
  const S=NovelV5Store,C=S.canonical,[cfg,inv,setup,g]=raw.map(x=>JSON.parse(x)),digest=s=>Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,s,Utilities.Charset.UTF_8).map(x=>(x&255).toString(16).padStart(2,"0")).join(""),b=validateV6NativeBindings(cfg,inv,[],writer);
  const {seal,...body}=g;
  if(cfg.enabled!==false||cfg.scheduleApproved!==false||cfg.publicWritesEnabled!==false||ScriptApp.getProjectTriggers().length||setup.schema!==1||setup.next!==4||C(setup.bindings)!==C(b)||C(plan.bindings)!==C(b)||C(Object.keys(body).sort())!==C(["schema","kind","ownerApproved","writerId","planSeal","bindingsSha256"].sort())||g.schema!==1||g.kind!=="WORKSPACE_LEGACY_NATIVE_CAPTURE_GRANT_V1"||g.ownerApproved!==true||g.writerId!==writer||g.planSeal!==plan.seal||g.bindingsSha256!==digest(C(b))||seal!==digest(C(body)))return out("LEGACY_NATIVE_SCOPE_REQUIRED");
  const deny=new Set(v6RuntimeExcludedIds(cfg.bindings,inv,p));
  if(!Array.isArray(census?.objects)||!Array.isArray(plan.sourceParentIds)||census.objects.some(x=>deny.has(x.id))||plan.sourceParentIds.some(x=>deny.has(x)))return out("LEGACY_NATIVE_SCOPE_REQUIRED");
  const retry="NOVEL_V6_LEGACY_NATIVE_RETRY",budget=NovelV5Budget.create(()=>Date.now(),()=>p.getProperty(retry),v=>p.setProperty(retry,String(v)),{ms:100000,fetch:180,drive:160,blob:90},v6SharedBudget64(p));
  const plain=novelV6GasPrivateIO_({read:()=>null},{lock:f=>f()},budget);
  let held=false;
  const configCurrent=()=>v6WorkspaceControlsCurrent(p,keys,raw)&&!ScriptApp.getProjectTriggers().length;
  const folderCurrent=()=>held&&configCurrent()&&[b.native,b.evidence].every(x=>plain.checkBinding(x)&&plain.checkBinding({...x,folderId:x.journalFolderId}))&&configCurrent();
  const storage=x=>{const base=novelV5PrivateIO_(x.journalFolderId,writer);return {...base,lock:f=>{if(!held)throw Error("LEGACY_NATIVE_LOCK");return f();},setHead:(k,v)=>{if(!folderCurrent())throw Error("LEGACY_NATIVE_REVOKED");base.setHead(k,v);}};};
  const nstore=storage(b.native),estore=storage(b.evidence),nj=buildV6NativeJournal(S,nstore,b.native),ej=buildV6NativeEvidenceJournal(S,estore,b.evidence);
  const io={...plain,digest,current:configCurrent,scopeCurrent:x=>x.seal===g.planSeal&&digest(C(x.bindings))===g.bindingsSha256,storage:estore,checkBinding:x=>held&&configCurrent()&&[b.native,b.evidence].some(z=>C(z)===C(x))&&plain.checkBinding(x),lock:fn=>{const l=LockService.getScriptLock();if(!l.tryLock(5000))throw Error("LEGACY_NATIVE_BUSY");held=true;try{return folderCurrent()?fn():out("LEGACY_NATIVE_SCOPE_REQUIRED");}finally{held=false;l.releaseLock();}}};
  io.archiveDocument=k=>{
   if(!held||!folderCurrent()||!/^[A-Za-z0-9_-]{1,180}$/.test(k))throw Error("LEGACY_NATIVE_ARCHIVE_SCOPE");
   const m=plain.meta(k,true);
   if(m?.mime!=="application/vnd.google-apps.document"||C(m.parents)!==C([b.native.folderId])||plain.privateOwnerOnly(k)!==true)throw Error("LEGACY_NATIVE_ARCHIVE_SCOPE");
   const url="https://docs.googleapis.com/v1/documents/"+encodeURIComponent(k)+"?includeTabsContent=true&suggestionsViewMode=SUGGESTIONS_INLINE",r=budget.call("fetch",()=>UrlFetchApp.fetch(url,{method:"get",headers:{Authorization:"Bearer "+ScriptApp.getOAuthToken()},muteHttpExceptions:true,followRedirects:false}));
   budget.http(r.getResponseCode(),r.getAllHeaders());if(r.getResponseCode()!==200||r.getContent().length>8*1024*1024)throw Error("LEGACY_NATIVE_ARCHIVE_READ");
   return JSON.parse(r.getContentText());
  };
  Object.assign(io,v6WorkspaceLegacyNativeProvider(S,io,b,nj,ej,{copy:(x,z,j,job)=>novelV6NativePreserve_(x,z,j,budget,job),evidence:(x,z,j,job)=>novelV6NativeEvidence_(x,z,j,budget,job)}));
  novelV5ActiveBudget_=budget;
  try{return recheck===true?runV6WorkspaceLegacyNativeRecheck(S,io,census,plan):runV6WorkspaceLegacyNativeStep(S,io,census,plan);}finally{novelV5ActiveBudget_=null;}
 }catch(e){return out(e?.v5Deferred?"LEGACY_NATIVE_DEFERRED":"LEGACY_NATIVE_REVIEW");}
}

// Integrated synthetic provider: run actual native copy/evidence engines,
// actual immutable journals, and the same orchestration adapter used by GAS.
function testV6WorkspaceLegacyNativeIntegration(S){
 const C=S.canonical,out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},fails=f=>{try{f();return false}catch(_){return true}},digest=x=>{const s=typeof x==="string"?x:JSON.stringify(x);let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8)},DOC="application/vnd.google-apps.document",DOCX="application/vnd.openxmlformats-officedocument.wordprocessingml.document";
 const census={objects:[{id:"source",recordedVersions:["7"]}],holds:["DISCOVERY_INCOMPLETE"]},bind=(folderId,journalFolderId)=>({writerId:"writer",rootId:"root",folderId,journalFolderId,scope:"PRIVATE_ISOLATED",approved:true,allowInitialize:false,maxBytes:10000}),bindings={native:bind("copyFolder","copyJournal"),evidence:bind("evidenceFolder","evidenceJournal")},body={schema:1,kind:"WORKSPACE_LEGACY_NATIVE_CAPTURE_V1",ownerApproved:true,bindings,censusSha256:digest(C(census)),sourceParentIds:["src"]},plan={...body,seal:digest(C(body))};
 const doc={documentId:"source",revisionId:"docsRev",title:"原件",tabs:[{tabProperties:{tabId:"tab",title:"一"},documentTab:{body:{content:[{paragraph:{elements:[{textRun:{content:"內容\n"}}]}}]},inlineObjects:{a:{inlineObjectProperties:{embeddedObject:{imageProperties:{contentUri:"https://lh3.googleusercontent.com/private-capability"}}}}}}}]};
 function fixture(){
  const data=new Map(),heads=new Map(),copies=new Map(),docs=new Map([["source",doc]]),objects=new Map(),f={seq:0,copyWrites:0,evidenceWrites:0,loseCopy:false,loseEvidence:false,revRequests:[],live:true};
  const storage={digest,lock:fn=>fn(),head:k=>heads.get(k)||null,setHead:(k,v)=>heads.set(k,v),put:(k,v)=>{let id="j"+(++f.seq);data.set(id,v);return id;},get:k=>data.get(k)};
  buildV6NativeJournal(S,storage,{...bindings.native,allowInitialize:true}).lock(()=>{});
  buildV6NativeEvidenceJournal(S,storage,{...bindings.evidence,allowInitialize:true}).lock(()=>{});
  const nj=buildV6NativeJournal(S,storage,bindings.native),ej=buildV6NativeEvidenceJournal(S,storage,bindings.evidence);
  const src={id:"source",name:"原件",mime:DOC,version:"7",parents:["src"],ownedByMe:true,shared:false,trashed:false,canCopy:true,canDownload:true};
  const io={storage,digest,digestText:digest,digestBytes:digest,lock:fn=>fn(),current:()=>f.live,scopeCurrent:()=>f.live,checkBinding:x=>f.live&&[bindings.native,bindings.evidence].some(z=>C(z)===C(x)),meta:k=>k==="source"?{...src}:copies.get(k)||objects.get(k)?.meta||null,privateOwnerOnly:()=>true,allocateId:()=>"e"+(++f.seq),readPrivate:k=>objects.get(k)||null,createPrivate:(j,bytes,b)=>{f.evidenceWrites++;objects.set(j.objectId,{meta:{id:j.objectId,name:j.name,mime:j.mime,version:"1",ownedByMe:true,shared:false,trashed:false,parents:[b.folderId],appProperties:{novelV6Writer:b.writerId,novelV6Intent:j.key}},bytes});if(f.loseEvidence){f.loseEvidence=false;throw Error("lost evidence response");}}};
  Object.assign(io,v6WorkspaceLegacyNativeProvider(S,io,bindings,nj,ej,{
   copy:(b,z,j,job)=>createV6NativePreservation(inspectV6NativeDocument).step({...z,...j,ownerOnly:z.privateOwnerOnly,canCopy:()=>true,document:k=>docs.get(k),find:()=>({complete:true,items:[...copies.keys()].map(id=>({id}))}),reserve:()=>{},copy:(k,m)=>{f.copyWrites++;copies.set("nativeCopy",{...m,id:"nativeCopy",version:"1",mime:DOC,ownedByMe:true,shared:false,trashed:false});docs.set("nativeCopy",{...doc,documentId:"nativeCopy",title:m.name,revisionId:"copyRev"});if(f.loseCopy){f.loseCopy=false;throw Error("lost native copy response");}}},b,job),
   evidence:(b,z,j,job)=>createV6NativeEvidence(inspectV6NativeDocument,v6NativeEvidencePlan).step({...z,...j,ownerOnly:z.privateOwnerOnly,encode:x=>Array.from(x).map(c=>c.charCodeAt(0)),document:k=>docs.get(k),reserve:()=>{},image:()=>({mime:"image/png",bytes:[137,80,78,71]}),revisions:(k,t)=>t?{revisions:[{id:"revB"}]}:{revisions:[{id:"revA"}],nextPageToken:"page2"},revision:(k,v)=>{f.revRequests.push(v);return {id:v,exportLinks:{[DOCX]:"https://docs.google.com/document/d/source/export?format=docx&revision="+v}};},revisionBytes:()=>[80,75,3,4,1]},b,job)
  }));
  io.archiveDocument=k=>docs.get(k);f.step=()=>runV6WorkspaceLegacyNativeStep(S,io,census,plan);f.recheck=()=>runV6WorkspaceLegacyNativeRecheck(S,io,census,plan);f.objects=objects;f.copies=copies;f.source=src;return f;
 }
 let f=fixture();f.loseCopy=true;ok("real native engine persists dispatch on lost response",fails(()=>f.step())&&f.copyWrites===1);
 ok("real journal recovers existing native copy, no duplicate",f.step().status==="LEGACY_NATIVE_TASK_CAPTURED"&&f.copyWrites===1);
 f.loseEvidence=true;ok("real evidence engine persists reserved object on lost response",fails(()=>f.step())&&f.evidenceWrites===1);
 ok("real evidence journal recovers exact object",f.step().status==="LEGACY_NATIVE_TASK_CAPTURED"&&f.evidenceWrites===1);
 let q;for(let i=0;i<8;i++){q=f.step();if(q.status==="LEGACY_NATIVE_SNAPSHOT_COMPLETE")break;}
 ok("complete actual engines and orchestration capture copy, structure, rendered image and both API revision exports",q.status==="LEGACY_NATIVE_SNAPSHOT_COMPLETE"&&q.verifiedCurrent===1&&f.copyWrites===1&&f.evidenceWrites===5&&f.revRequests.join(",")==="revA,revB");
 ok("complete snapshot keeps original revision history unresolved and no new writes on restart",q.originalHistoryVerified===false&&q.pendingUnpreserved===1&&q.gatePassed===false&&f.step().status==="LEGACY_NATIVE_SNAPSHOT_COMPLETE"&&f.evidenceWrites===5);
 const sweep=()=>{let z;for(let i=0;i<10;i++){z=f.recheck();if(z.status==="LEGACY_NATIVE_RECHECK_SNAPSHOT_COMPLETE")break;}return z;};
 q=sweep();ok("independent bounded archive sweep verifies all five evidence objects and native structure",q.status==="LEGACY_NATIVE_RECHECK_SNAPSHOT_COMPLETE"&&q.verified===1&&q.bytesRead===5&&q.originalHistoryVerified===false&&f.copyWrites===1&&f.evidenceWrites===5);
 ok("completed archive sweep is read only and idempotent",f.recheck().verified===1&&f.evidenceWrites===5);
 f=fixture();for(let i=0;i<8;i++)f.step();const archived=[...f.objects.values()][0];archived.bytes=[0];q=sweep();
 ok("archive byte tamper is held rather than recovered by writing new backup",q.held===1&&q.verified===0&&f.evidenceWrites===5);
 f=fixture();for(let i=0;i<8;i++)f.step();f.copies.get("nativeCopy").version="2";q=sweep();ok("native copy version drift holds archive",q.held===1&&q.verified===0&&f.copyWrites===1);
 f=fixture();ok("native archive sweep cannot start before capture",f.recheck().status==="LEGACY_NATIVE_RECHECK_CAPTURE_INCOMPLETE");
 f=fixture();for(let i=0;i<8;i++)f.step();for(const x of f.objects.values()){x.meta.sha256Checksum=digest(x.bytes);x.meta.size=String(x.bytes.length);}q=sweep();ok("provider SHA256 and version allow large archived object metadata-only readback",q.verified===1&&q.metadataOnly===5&&q.bytesRead===0);
 f=fixture();for(let i=0;i<8;i++)f.step();f.source.version="8";q=sweep();ok("source drift retains and audits older archive without claiming current proof",q.held===1&&q.verified===0&&q.bytesRead===5&&f.evidenceWrites===5);
 return out;
}

function testV6WorkspaceLegacyNativeProvider(S){
 const C=S.canonical,out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},fails=f=>{try{f();return false}catch(_){return true}},digest=s=>{let h=2166136261;for(const x of s)h=Math.imul(h^x.charCodeAt(0),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8)};
 const bind=(folderId,journalFolderId)=>({writerId:"writer",rootId:"root",folderId,journalFolderId,scope:"PRIVATE_ISOLATED",approved:true,allowInitialize:false,maxBytes:1024}),b={native:bind("copyFolder","copyJournal"),evidence:bind("evidenceFolder","evidenceJournal")},pin={sourceId:"doc",sourceVersion:"9",sourceParentId:"src"};
 let live=true,puts=0,writes=0,reads=0;
 const journal={lock:f=>f(),getMany:k=>{reads++;return k.map(x=>null);},put:()=>{puts++;}};
 const io={digestText:digest,checkBinding:x=>live&&[b.native,b.evidence].some(z=>C(z)===C(x)),allocateId:()=>"new",createPrivate:()=>{writes++;}};
 const p=v6WorkspaceLegacyNativeProvider(S,io,b,journal,journal,{copy:(target,scoped,j,job)=>{
  if(C(target)!==C(b.native)||!scoped.checkBinding(target)||scoped.checkBinding(b.evidence)||scoped.control("foreign",target)!==null||scoped.control("doc",target)?.sourceParentId!=="src"||job.sourceVersion!=="9")throw Error("adapter scope");
  j.put("key",job);return {kind:"COPY"};
 },evidence:(target,scoped,j,job)=>{
  if(C(target)!==C(b.evidence)||job.revisionId!=="revisionABC"||!scoped.checkBinding(target))throw Error("adapter evidence");
  if(!fails(()=>scoped.createPrivate({...job,sourceId:"foreign"},[],target))||!fails(()=>scoped.createPrivate(job,[],b.native)))throw Error("adapter destination");
  scoped.createPrivate(job,[1],target);j.put("key",job);return {kind:"REVISION_DOCX"};
 }});
 ok("native adapter pins source and exact copy destination",p.nativeTask(b,pin,{kind:"COPY"},()=>live).kind==="COPY"&&puts===1);
 ok("evidence adapter confines revision and backup writes",p.nativeTask(b,pin,{kind:"REVISION_DOCX",revisionId:"revisionABC"},()=>live).kind==="REVISION_DOCX"&&writes===1&&puts===2);
 ok("base receipt reader only uses bound evidence journal",p.baseReceipts(b.native,pin,()=>live)===null&&p.baseReceipts(b.evidence,pin,()=>live).structure===null&&reads===1);
 live=false;ok("revocation prevents native dispatch and receipt reads",fails(()=>p.nativeTask(b,pin,{kind:"COPY"},()=>live))&&p.baseReceipts(b.evidence,pin,()=>live)===null&&puts===2);
 return out;
}

function testV6WorkspaceLegacyNativeStep(S){
 const C=S.canonical,out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},fails=f=>{try{f();return false}catch(_){return true}},digest=s=>{let h=2166136261;for(const x of s)h=Math.imul(h^x.charCodeAt(0),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8)},H=digest("structure");
 const census={objects:[{id:"doc",recordedVersions:["9"]},{id:"raw",recordedVersions:[]}],holds:["DISCOVERY_INCOMPLETE"]};
 const bind=(folderId,journalFolderId)=>({writerId:"writer",rootId:"root",folderId,journalFolderId,scope:"PRIVATE_ISOLATED",approved:true,allowInitialize:false,maxBytes:1024}),bindings={native:bind("copyFolder","copyJournal"),evidence:bind("evidenceFolder","evidenceJournal")},body={schema:1,kind:"WORKSPACE_LEGACY_NATIVE_CAPTURE_V1",ownerApproved:true,bindings,censusSha256:digest(C(census)),sourceParentIds:["src"]},plan={...body,seal:digest(C(body))};
 function fixture(){
  const objects=new Map(),heads=new Map(),receipts=new Map(),f={live:true,version:"9",seq:0,tasks:[],fail:false,drift:false,revChanged:false};
  const io={digest,current:()=>f.live,scopeCurrent:()=>f.live,checkBinding:()=>true,lock:fn=>fn(),privateOwnerOnly:()=>true,meta:k=>({id:k,mime:k==="doc"?"application/vnd.google-apps.document":"text/plain",version:f.version,parents:["src"],ownedByMe:true,shared:false,trashed:false,canDownload:true,canCopy:true}),storage:{digest,head:k=>heads.get(k)||null,setHead:(k,v)=>heads.set(k,v),put:(k,v)=>{let id="o"+(++f.seq);objects.set(id,v);return id;},get:k=>objects.get(k)}};
  io.baseReceipts=()=>({structure:receipts.get("STRUCTURE")||null,index:receipts.get("REVISION_INDEX")||null});
  io.nativeTask=(b,p,t,cur)=>{if(!cur())throw Error("scope");f.tasks.push(t.kind);if(f.fail)throw Error("budget");if(t.kind==="COPY")return {status:"NATIVE_COPY_STRUCTURE_VERIFIED",sourceId:p.sourceId,sourceVersion:p.sourceVersion,nativeOriginal:{verified:true,evidenceSha256:H},textStructure:{verified:true},objectId:"nativeCopy",copyVersion:"1"};
   const summary=t.kind==="STRUCTURE"?{structureSha256:f.drift?digest("wrong"):H,imageLocators:["img.0"]}:t.kind==="REVISION_INDEX"?{apiPagesComplete:true,providerHistoryMayBeIncomplete:true,revisionIds:["revisionABC","revisionDEF"]}:t.kind==="IMAGE"?{representation:"DOCS_RENDERED_IMAGE_NOT_ORIGINAL_UPLOAD"}:{revisionId:t.revisionId,representation:"REVISION_DOCX_EXPORT_NOT_NATIVE_HISTORY"};
   const r={key:t.key,phase:"VERIFIED",sourceId:p.sourceId,sourceVersion:p.sourceVersion,kind:t.kind,item:t.locator||t.revisionId||"",objectId:"archive"+f.tasks.length,copyVersion:"1",sha256:digest(t.kind),summary};receipts.set(t.kind,r);return {status:"EVIDENCE_VERIFIED",sourceId:p.sourceId,sourceVersion:p.sourceVersion,receipt:r};
  };
  f.step=()=>runV6WorkspaceLegacyNativeStep(S,io,census,plan);f.receipts=receipts;return f;
 }
 let f=fixture();ok("copy then structure and API revision index in distinct durable steps",f.step().cursor===0&&f.step().cursor===0&&f.step().cursor===0&&f.tasks.join(",")==="COPY,STRUCTURE,REVISION_INDEX");
 ok("actual revision IDs selected from journal not Drive version",f.step().status==="LEGACY_NATIVE_TASK_CAPTURED"&&f.step().status==="LEGACY_NATIVE_TASK_CAPTURED"&&f.step().status==="LEGACY_NATIVE_TASK_CAPTURED"&&f.tasks.join(",")==="COPY,STRUCTURE,REVISION_INDEX,IMAGE,REVISION_DOCX,REVISION_DOCX"&&f.receipts.get("REVISION_DOCX").item==="revisionDEF");
 const q=f.step();ok("current native evidence complete is not original revision history",q.verifiedCurrent===1&&q.pendingUnpreserved===2&&q.originalHistoryVerified===false&&q.gatePassed===false);
 ok("RAW skipped by native lane without copying",f.step().nonNative===1&&f.step().status==="LEGACY_NATIVE_SNAPSHOT_COMPLETE");
 f=fixture();f.step();f.fail=true;ok("interrupted native task does not advance journal",fails(()=>f.step()));f.fail=false;ok("resume same structure job",f.step().status==="LEGACY_NATIVE_TASK_CAPTURED"&&f.tasks.slice(-2).join(",")==="STRUCTURE,STRUCTURE");
 f=fixture();f.step();f.version="10";ok("source version drift retains prior copy and holds item",f.step().held===1&&f.tasks.length===1);
 f=fixture();f.step();f.drift=true;ok("structure mismatch held",f.step().held===1);
 f=fixture();f.step();f.step();f.step();f.receipts.get("REVISION_INDEX").summary.revisionIds=["substituted"];ok("changed revision index cannot redirect capture",f.step().held===1&&f.tasks.length===3);
 f=fixture();f.live=false;ok("revoked native plan cannot copy",f.step().status==="LEGACY_NATIVE_SCOPE_REQUIRED"&&f.tasks.length===0);
 return out;
}

function createV6WorkspaceWriterObserver(S,io,scope){
 const C=S.canonical,H=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),eq=(a,b)=>C(a)===C(b),fresh=(x,now)=>Number.isSafeInteger(x)&&x>=0&&x<=now&&now-x<=120000;
 const scopePin=C(scope),copy=x=>JSON.parse(C(x)),sign=x=>({...x,seal:io.digest(C(x))});
 function proofSeal(r,extra=[]){
  if(!r||!H(r.seal))return false;const b={...r};delete b.seal;for(const k of extra)delete b[k];return r.seal===io.digest(C(b));
 }
 const principalValid=(x,w,p,ch,start,now)=>!!x&&proofSeal(x,["coverage","pendingPreservation","releaseAuthorized"])&&x.schema===1&&x.kind==="WORKSPACE_LOCAL_PRINCIPAL_OBSERVATION_V1"&&x.coverage==="CURRENT_PROJECT_AND_PRINCIPAL_ONLY"&&x.writerId===w&&x.principalSha256===p&&x.challenge===ch&&fresh(x.startedAt,now)&&fresh(x.observedAt,now)&&x.startedAt>=start&&x.observedAt>=x.startedAt&&H(x.scriptPropertiesSha256)&&H(x.userPropertiesSha256)&&Array.isArray(x.triggers)&&!x.triggers.some(t=>!id(t.id)||typeof t.handler!=="string"||typeof t.clock!=="boolean")&&new Set(x.triggers.map(t=>t.id)).size===x.triggers.length;
 function projectValid(remote,writer,source,now,after){
  return !!remote&&proofSeal(remote,["triggerCoverage","principalCoverage","pendingPreservation","releaseAuthorized"])&&remote.kind==="WORKSPACE_REST_PROJECT_OBSERVATION_V1"&&remote.writerId===writer&&remote.sourceSha256===source&&remote.processReadPasses===2&&remote.versionedDeployments===0&&remote.entryPoints===0&&remote.nonterminalProcesses===0&&fresh(remote.startedAt,now)&&fresh(remote.observedAt,now)&&remote.startedAt>=after&&remote.observedAt>=remote.startedAt;
 }
 function stateValid(state,writer,source,stateSha,local,remote,end){
  return !!state&&state.verified===true&&state.writerId===writer&&state.sourceSha256===source&&state.stateSha256===stateSha&&state.scriptPropertiesSha256===local[0].scriptPropertiesSha256&&eq(state.principalSeals,local.map(x=>x.seal))&&state.sourceBackupVerified===true&&state.paused===true&&state.autoResume===false&&state.pendingUnpreserved===0&&H(state.preservationSha256)&&fresh(state.observedAt,end)&&state.observedAt>=remote.observedAt;
 }
 const stateFields=["verified","writerId","sourceSha256","stateSha256","scriptPropertiesSha256","principalSeals","sourceBackupVerified","paused","autoResume","pendingUnpreserved","preservationSha256","observedAt"];
 const context=r=>({writerId:r.writerId,binding:r.binding??null,workspaceRootId:r.workspaceRootId??null,sourceSha256:r.sourceSha256??null});
 const stoppedRow=(old,observedAt,source,extra={})=>({writerId:old.writerId,observationSource:source,observedAt,sourceSha256:old.stoppedSourceSha256,stateSha256:old.stoppedStateSha256,reviewedHandlers:old.handlers.slice(),allPrincipalsEnumerated:true,activeTriggers:[],inflight:0,pendingUnpreserved:0,paused:true,autoResume:false,...extra});
 // Before retirement, all declared principals, drain and preservation are
 // actually observed. The resulting cutover record is pinned in the
 // owner-approved retired roster only AFTER source replacement. A later
 // tick cannot run a principal probe in deliberately inert old code.
 function cutoverValid(record,registry,p,old,now){
  if(!proofSeal(record)||record.seal!==old.retirementSeal||record.schema!==1||record.kind!=="WORKSPACE_LEGACY_VERIFIED_CUTOVER_V1"||!eq(record.context,context(registry))||record.writerId!==old.writerId||record.stateSha256!==old.stoppedStateSha256||!H(record.originalSourceSha256)||record.originalSourceSha256===old.stoppedSourceSha256||!eq(record.handlers,old.handlers)||!eq(record.principals,p.principals)||!Array.isArray(record.local)||record.local.length!==p.principals.length||!H(record.challenge)||!Number.isSafeInteger(record.startedAt)||!Number.isSafeInteger(record.observedAt)||record.observedAt>now||!fresh(record.startedAt,record.observedAt))return false;
  const local=record.local,at=record.observedAt;
  if(!local.every((x,i)=>principalValid(x,p.writerId,p.principals[i],record.challenge,record.startedAt,at)&&x.triggers.length===0)||new Set(local.map(x=>x.scriptPropertiesSha256)).size!==1)return false;
  return projectValid(record.remote,p.writerId,record.originalSourceSha256,at,Math.max(...local.map(x=>x.observedAt)))&&stateValid(record.state,p.writerId,record.originalSourceSha256,old.stoppedStateSha256,local,record.remote,at);
 }
 function observe(registry){
  const start=io.now(),{seal,...body}=scope||{},current=()=>io.current()===true&&C(scope)===scopePin&&io.scopeCurrent(scope)===true;
  if(!current()||!H(seal)||seal!==io.digest(C(body))||scope.schema!==1||scope.kind!=="WORKSPACE_CLOSED_PRINCIPAL_ROSTER_V1"||scope.ownerApproved!==true||scope.registrySeal!==registry?.seal||scope.writerId!==registry.writerId||!Array.isArray(scope.projects)||!Array.isArray(registry.legacy)||scope.projects.length!==registry.legacy.length+1)return null;
  const ids=[registry.writerId,...registry.legacy.map(x=>x.writerId)],sorted=a=>a.slice().sort();
  if(!eq(sorted(ids),sorted(scope.projects.map(x=>x.writerId)))||new Set(ids).size!==ids.length||scope.projects.some(x=>!id(x.writerId)||!Array.isArray(x.principals)||!x.principals.length||x.principals.length>32||x.principals.some(p=>!H(p))||new Set(x.principals).size!==x.principals.length))return null;
  const challenge=io.challenge();if(!H(challenge)||!Number.isSafeInteger(start)||start<0)return null;
  const legacy=[],seen=[];
  let activeWorkspaceWriters=0;
  for(const p of scope.projects){
   if(!current())return null;
   const old=registry.legacy.find(x=>x.writerId===p.writerId),local=[];
   if(old&&Object.hasOwn(old,"retirementSeal")){
    if(!H(old.retirementSeal))return null;
    const remote=io.readProject(p.writerId),now=io.now(),inert=v6WorkspaceRetiredSourceComponent(S,{digest:io.digest,now:io.now,current},p.writerId,remote);
    if(!inert||inert.retiredSourceSha256!==old.stoppedSourceSha256||!projectValid(remote,p.writerId,old.stoppedSourceSha256,now,start))return null;
    // Same independent preservation inspector, not a new RPC or gate.
    // It must read the private cutover record and reverify the actual
    // original source backup/state/history artifacts. Receipt flags alone
    // are not a preservation provider. Old trigger absence is historical,
    // while the exact inert code and zero deployments/processes are live.
    const state=io.inspectPreservation(p.writerId,old,remote,[]),end=io.now(),record=state?.cutoverProof;
    if(!cutoverValid(record,registry,p,old,now)||state.originalSourceSha256!==record.originalSourceSha256||state.preservationSha256!==record.state.preservationSha256||!stateValid(state,p.writerId,remote.sourceSha256,old.stoppedStateSha256,record.local,remote,end)||!current())return null;
    seen.push(remote.observedAt,state.observedAt);
    legacy.push(stoppedRow(old,Math.min(remote.observedAt,state.observedAt),"INDEPENDENT_RETIRED_SOURCE_AND_CUTOVER_READBACK",{retiredSourceVerified:true,cutoverSeal:record.seal,cutoverObservedAt:record.observedAt,triggerCoverage:"CUTOVER_STOPPED_INERT_SOURCE"}));
    continue;
   }
   for(const principal of p.principals){
    const x=io.readPrincipal(p.writerId,principal,challenge),now=io.now();
    if(!principalValid(x,p.writerId,principal,challenge,start,now))return null;
    local.push(x);seen.push(x.observedAt);
   }
   if(new Set(local.map(x=>x.scriptPropertiesSha256)).size!==1)return null;
   const triggers=local.flatMap(x=>x.triggers);
   if(new Set(triggers.map(x=>x.id)).size!==triggers.length)return null;
   if(!old){
    if(registry.triggerId===null?triggers.length!==0:triggers.length!==1||triggers[0].id!==registry.triggerId||triggers[0].handler!=="novelV6RuntimeTick"||triggers[0].clock!==true)return null;
    activeWorkspaceWriters=triggers.length;continue;
   }
   if(triggers.length)return null;
   const remote=io.readProject(p.writerId),now=io.now();
   if(!projectValid(remote,p.writerId,old.stoppedSourceSha256,now,Math.max(...local.map(x=>x.observedAt))))return null;
   const state=io.inspectPreservation(p.writerId,old,remote,local),end=io.now();
   if(!stateValid(state,p.writerId,remote.sourceSha256,old.stoppedStateSha256,local,remote,end)||!fresh(start,end)||!current())return null;
   seen.push(remote.observedAt,state.observedAt);
   const cutoverProof=sign({schema:1,kind:"WORKSPACE_LEGACY_VERIFIED_CUTOVER_V1",context:context(registry),writerId:p.writerId,originalSourceSha256:remote.sourceSha256,stateSha256:state.stateSha256,handlers:old.handlers.slice(),principals:p.principals.slice(),challenge,startedAt:start,observedAt:end,local:copy(local),remote:copy(remote),state:copy(Object.fromEntries(stateFields.map(k=>[k,state[k]])))});
   legacy.push(stoppedRow(old,Math.min(remote.observedAt,state.observedAt,...local.map(x=>x.observedAt)),"INDEPENDENT_PROJECT_AND_EXECUTION_READBACK",{cutoverProof}));
  }
  const end=io.now();
  if(!current()||!fresh(start,end)||seen.some(t=>!fresh(t,end)))return null;
  return {registrySeal:registry.seal,allPrincipalsEnumerated:true,allProjectsEnumerated:true,activeWorkspaceWriters,observedAt:end,legacy};
 }
 return {observeWriters:registry=>{try{return observe(registry);}catch(e){if(e?.v5Deferred)throw e;return null;}}};
}

// Concrete bridge for the installed runtime's observer contract. Current
// project/principal is freshly observed under its already-held ScriptLock;
// other principals cannot be substituted with a local trigger listing.
// Source/process reads use the existing independent read-only token.
// Gate and legacy preservation evidence still require actual inspectors.
function createV6WorkspaceRuntimeObserverTransport(S,io){
 const C=S.canonical,H=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),sealed=x=>{if(!x||!H(x.seal))return false;const {seal,...b}=x;return io.digest(C(b))===seal;};
 const ready=()=>io.current()===true,required=["readScope","registry","readToken","readLocalPrincipal","readProject","inspectPreservation","inspectGate","challenge","now","digest","writerId","current"];
 if(!required.every(k=>typeof io[k]==="function")||!id(io.writerId()))return null;
 const projectSet=(registry,scope)=>{
  if(!sealed(registry)||registry.schema!==1||registry.mode!=="WORKSPACE_WRITER_ROSTER_V1"||registry.ownerApproved!==true||registry.writerId!==io.writerId()||!Array.isArray(registry.legacy)||!registry.legacy.length||registry.legacy.length>32||!sealed(scope)||scope.schema!==1||scope.kind!=="WORKSPACE_CLOSED_PRINCIPAL_ROSTER_V1"||scope.ownerApproved!==true||scope.registrySeal!==registry.seal||scope.writerId!==registry.writerId||!Array.isArray(scope.projects))return null;
  const ids=[registry.writerId,...registry.legacy.map(x=>x?.writerId)],actual=scope.projects.map(x=>x?.writerId);
  if(ids.some(k=>!id(k))||new Set(ids).size!==ids.length||C(ids.slice().sort())!==C(actual.slice().sort())||scope.projects.some(x=>!Array.isArray(x.principals)||!x.principals.length||x.principals.length>32||x.principals.some(k=>!H(k))||new Set(x.principals).size!==x.principals.length))return null;
  return new Set(ids);
 };
 let validated=null;
 function snapshot(){
  if(!ready())return null;
  const registry=io.registry(),scope=io.readScope(),input=C([registry,scope]);
  if(validated?.input===input)return validated;
  const ids=projectSet(registry,scope);
  if(!ids){validated=null;return null;}
  validated={registry,scope,ids,input};return validated;
 }
 function pin(){
  const s=snapshot();if(!s)return null;const {registry,scope,ids,input}=s;
  const current=()=>ready()&&C([io.registry(),io.readScope()])===input,tokens=new Map();
  const token=k=>{
   if(!current()||!ids.has(k))return null;
   const t=io.readToken(k);if(typeof t!=="string"||!t||/[\r\n]/.test(t))return null;
   if(tokens.has(k)&&tokens.get(k)!==t)return null;
   tokens.set(k,t);return t;
  };
  const scriptObserver={current:()=>current()&&[...tokens].every(([k,t])=>io.readToken(k)===t),projectApproved:k=>current()&&ids.has(k),token};
  return {registry,scope,ids,current:scriptObserver.current,scriptObserver};
 }
 // A single authority construction pins the project and scope roster for
 // all its source/receipt/live reads. Never mix two different registries.
 function forAuthority(held,budget){
  const p=pin();if(!p||typeof held!=="function"||held()!==true||!budget)return null;
  const current=()=>held()===true&&p.current(),scriptObserver={...p.scriptObserver,current};
  let local=null,challenge=null;
  const observeWriters=registry=>{
   if(!current()||C(registry)!==C(p.registry))return null;
   local=null;challenge=null;
   return createV6WorkspaceWriterObserver(S,{digest:io.digest,now:io.now,current,scopeCurrent:x=>current()&&C(x)===C(p.scope),challenge:()=>{
    challenge=io.challenge();if(!H(challenge))throw Error("WORKSPACE_RUNTIME_OBSERVER_CHALLENGE");
    local=io.readLocalPrincipal(challenge,held);
    if(!local||local.writerId!==p.registry.writerId||local.challenge!==challenge||!p.scope.projects.find(x=>x.writerId===p.registry.writerId).principals.includes(local.principalSha256))throw Error("WORKSPACE_RUNTIME_LOCAL_PRINCIPAL_REQUIRED");return challenge;
   },readPrincipal:(w,principal,ch)=>{
    if(!current()||ch!==challenge||!p.ids.has(w))return null;
    if(w===p.registry.writerId&&local.principalSha256===principal)return local;
    return typeof io.readOtherPrincipal==="function"?io.readOtherPrincipal(w,principal,ch,{current,budget,scriptObserver}):null;
   },readProject:w=>current()&&p.ids.has(w)?io.readProject(w,budget,scriptObserver):null,inspectPreservation:(w,old,remote,principals)=>current()?io.inspectPreservation(w,old,remote,principals,{current,budget,scriptObserver}):null},p.scope).observeWriters(registry);
  };
  return {scriptObserver,observeWriters,inspectGate:(k,r,g)=>current()?io.inspectGate(k,r,g,{current,budget,scriptObserver}):null,runtimeCurrent:current,...(typeof io.inspectPhase==="function"?{inspectPhase:(...args)=>current()?io.inspectPhase(...args,{current,budget,scriptObserver}):null}:{})};
 }
 return {forAuthority,runtimeCurrent:()=>!!snapshot()};
}
// This adapter uses the actual GAS local principal observation and existing
// fixed REST source/process reader. No token is written to properties by
// this code, no scope expansion, no cross-project execution deployment.
// Independent other-principal and gate/preservation adapters are mandatory.

// An already approved principal list can be rebound to the exact staged
// clock identity, but never to a changed writer, source, or project set.
// This is a mechanical identity derivation, not new owner approval.
function v6WorkspacePrincipalScopeForStagedClock(S,digest,scope,registry,stage,cfg){
 const C=S.canonical,H=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),valid=x=>{if(!x||!H(x.seal))return false;const {seal,...b}=x;return digest(C(b))===seal;},sign=b=>({...b,seal:digest(C(b))});
 if(!valid(scope)||!valid(registry)||scope.schema!==1||scope.kind!=="WORKSPACE_CLOSED_PRINCIPAL_ROSTER_V1"||scope.ownerApproved!==true||scope.writerId!==registry.writerId)return null;
 if(scope.registrySeal===registry.seal)return scope;
 if(!valid(stage)||Object.keys(stage).sort().join(",")!=="configSha256,intervalMinutes,kind,pausedRosterSeal,phase,releaseSeal,schema,seal,triggerId,writerId"||!H(stage.releaseSeal)||stage.intervalMinutes!==cfg?.intervalMinutes||stage.kind!=="WORKSPACE_UNIFIED_CLOCK_STAGE_V1"||stage.schema!==1||stage.phase!=="CLOCK_OBSERVED"||stage.writerId!==registry.writerId||stage.triggerId!==registry.triggerId||typeof registry.triggerId!=="string"||!registry.triggerId||stage.pausedRosterSeal!==scope.registrySeal||!cfg||cfg.writerId!==registry.writerId||!v6UnifiedActivationPausedConfig(S,digest,cfg,stage))return null;
 const {seal,...rb}=registry,paused=sign({...rb,triggerId:null});if(paused.seal!==stage.pausedRosterSeal)return null;
 const {seal:ss,...sb}=scope;return sign({...sb,registrySeal:registry.seal});
}
function v6WorkspaceObserverContractPresent(observer,phase=false){
 return !!observer&&typeof observer.runtimeCurrent==="function"&&(typeof observer.forAuthority==="function"||typeof observer.inspectGate==="function"&&typeof observer.observeWriters==="function"&&!!observer.scriptObserver&&(!phase||typeof observer.inspectPhase==="function"));
}

function novelV6WorkspaceRuntimeObserverTransport_(approved){
 if(!approved||typeof approved.current!=="function"||typeof approved.readScope!=="function"||typeof approved.readToken!=="function"||typeof approved.inspectPreservation!=="function"||typeof approved.inspectGate!=="function")return null;
 const p=PropertiesService.getScriptProperties(),S=NovelV5Store,digest=x=>Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,x,Utilities.Charset.UTF_8).map(v=>(v&255).toString(16).padStart(2,"0")).join("");
 const read=k=>JSON.parse(p.getProperty(k)||"null"),registry=()=>read("NOVEL_V6_WORKSPACE_WRITER_ROSTER");
 return createV6WorkspaceRuntimeObserverTransport(S,{...approved,digest,now:()=>Date.now(),writerId:()=>ScriptApp.getScriptId(),registry,readScope:()=>v6WorkspacePrincipalScopeForStagedClock(S,digest,approved.readScope(),registry(),read("NOVEL_V6_UNIFIED_CLOCK_STAGE_V1"),read("NOVEL_V6_RUNTIME_CONFIG")),challenge:()=>digest(Utilities.getUuid()+":"+Utilities.getUuid()+":"+String(Date.now())),readLocalPrincipal:(ch,held)=>novelV6WorkspacePrincipalObservation_(ch,held),readProject:(w,budget,observer)=>novelV6WorkspaceObserveProject_(w,budget,observer)});
}
// Actual scheduled entry: no external executable/RPC or owner CLI must
// stay online. The owner activation pins the prior independent acceptance;
// every daily execution checks its actual current owner and clock identity.
// Old projects must be safely retired by the approved cutover, not merely
// assumed stopped. OAuth token is read from GAS, never persisted here.
function novelV6WorkspaceScheduledObserver_(event){
 try{
  const S=NovelV5Store,p=PropertiesService.getScriptProperties(),writer=ScriptApp.getScriptId(),C=S.canonical,digest=x=>Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,x,Utilities.Charset.UTF_8).map(v=>(v&255).toString(16).padStart(2,"0")).join("");
  const keys=["NOVEL_V6_RUNTIME_CONFIG","NOVEL_V6_UNIFIED_CLOCK_STAGE_V1","NOVEL_V6_WORKSPACE_WRITER_ROSTER","NOVEL_V6_WORKSPACE_RELEASE_GRANT","NOVEL_V6_WORKSPACE_RELEASE_EVIDENCE","NOVEL_V6_WORKSPACE_RELEASE_RECEIPT_INDEX"],raw=v6WorkspaceControlValues(p,keys),[cfg,stage,registry,grant,evidence,index]=raw.map(x=>JSON.parse(x||"null"));
  const mail=Session.getEffectiveUser().getEmail(),principal=typeof mail==="string"&&mail.includes("@")?digest(C(["WORKSPACE_EFFECTIVE_PRINCIPAL_V1",mail.trim().toLowerCase()])):null;
  if(!v6WorkspaceActivatedHistoryCurrent(S,digest,cfg,stage,registry,grant,evidence,index)||writer!==cfg.writerId||!principal||principal!==cfg.unifiedAcceptance.ownerPrincipalSha256||cfg.unifiedAcceptance.acceptedAt>Date.now()||
   event!==undefined&&event!==null&&String(event.triggerUid||"")!==stage.triggerId||
   !Array.isArray(registry.legacy)||!registry.legacy.length||registry.legacy.length>32||registry.legacy.some(x=>!x||typeof x.retirementSeal!=="string"||!/^[a-f0-9]{64}$/.test(x.retirementSeal))||
   new Set([writer,...registry.legacy.map(x=>x.writerId)]).size!==registry.legacy.length+1)return null;
  const ids=new Set([writer,...registry.legacy.map(x=>x.writerId)]),clockCurrent=()=>{const t=v6RuntimeClockTriggers66();return t.length===1&&t[0].id===stage.triggerId&&t[0].handler==="novelV6RuntimeTick"&&t[0].clock===true;},current=()=>v6WorkspaceControlsCurrent(p,keys,raw);
  if(!current()||!clockCurrent())return null;
  return {dailyActivated:true,runtimeCurrent:current,forAuthority:(held,budget)=>{
   if(typeof held!=="function"||held()!==true||!budget||!current()||!clockCurrent())return null;
   const token=ScriptApp.getOAuthToken(),active=()=>held()===true&&current();
   if(typeof token!=="string"||!token||/[\r\n]/.test(token))return null;
   const scriptObserver={current:active,projectApproved:k=>active()&&ids.has(k),token:k=>active()&&ids.has(k)?token:null};
   const observeWriters=r=>{
    const start=Date.now();if(!active()||C(r)!==C(registry)||!clockCurrent())return null;
    const legacy=[];
    for(const old of registry.legacy){
     const z=novelV6WorkspaceRetiredSourceDrift_(old.writerId,budget,scriptObserver);
     if(!z||z.retiredSourceVerified!==true||z.retiredSourceSha256!==old.stoppedSourceSha256||!active())return null;
     legacy.push({writerId:old.writerId,observationSource:"ACTIVATED_CUTOVER_AND_LIVE_INERT_SOURCE",observedAt:z.observedAt,sourceSha256:z.retiredSourceSha256,stateSha256:old.stoppedStateSha256,retiredSourceVerified:true,cutoverSeal:old.retirementSeal,activationVerifiedAt:cfg.unifiedAcceptance.acceptedAt,versionedDeployments:z.versionedDeployments,entryPoints:z.entryPoints,nonterminalProcesses:z.nonterminalProcesses});
    }
    const end=Date.now();return active()&&clockCurrent()&&end>=start&&end-start<=120000?{registrySeal:registry.seal,allPrincipalsEnumerated:false,historicalPrincipalCoverage:true,allProjectsEnumerated:true,activeWorkspaceWriters:1,observedAt:end,legacy}:null;
   };
   return {runtimeCurrent:active,scriptObserver,observeWriters};
  }};
 }catch(e){if(e?.v5Deferred)throw e;return null;}
}
// Actual public entry with simulated GAS and REST services. The engine
// is a routing spy only; this is not an end-to-end synchronization pass.
function testV6WorkspaceScheduledEntry(S){
 const C=S.canonical,out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},digest=x=>{let h=2166136261;for(const c of x)h=Math.imul(h^c.charCodeAt(0),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8)},seal=b=>({...b,seal:digest(C(b))}),H="a".repeat(64),writer="writer",old="old",clock="clock",owner="owner@example.invalid";
 const base={writerId:writer,workspaceUnifiedMode:"UNIFIED_WORKSPACE_V1",isolated:true,enabled:false,scheduleApproved:false,publicWritesEnabled:false,revision:4,intervalMinutes:5,bindings:{git:{enabled:false,ownerApproved:false}}},e={receipts:{}},g=seal({schema:1,mode:"WORKSPACE_AUTHOR_RELEASE_V1",ownerApproved:true,repository:"Secileya/Novel",ref:"main",writerId:writer,binding:H,policyPin:H,scopeSeal:H,sourceSha256:H,workspaceRootId:"root",evidenceSha256:digest(C(e))});
 const oldSource=v6WorkspaceProjectSourceDigest(S,{digest},old,{scriptId:old,files:v6WorkspaceLegacyRetirementFiles()}).sha256,rb={schema:1,mode:"WORKSPACE_WRITER_ROSTER_V1",ownerApproved:true,writerId:writer,sourceSha256:H,binding:H,workspaceRootId:"root",triggerId:null,legacy:[{writerId:old,retirementSeal:H,stoppedSourceSha256:oldSource,stoppedStateSha256:H,handlers:["syncQuick"]}]},r=seal({...rb,triggerId:clock}),stage=seal({schema:1,kind:"WORKSPACE_UNIFIED_CLOCK_STAGE_V1",writerId:writer,configSha256:digest(C(base)),pausedRosterSeal:seal(rb).seal,releaseSeal:g.seal,intervalMinutes:5,phase:"CLOCK_OBSERVED",triggerId:clock}),index=seal({schema:1,entries:{}}),cfg={...base,enabled:true,scheduleApproved:true,revision:5,unifiedAcceptance:{acceptedAt:Date.now()-1,ownerPrincipalSha256:digest(C(["WORKSPACE_EFFECTIVE_PRINCIPAL_V1",owner])),receiptIndexSha256:digest(C(index)),releaseSeal:g.seal,rosterSeal:r.seal,stageSeal:stage.seal}};
 const data={NOVEL_V6_RUNTIME_CONFIG:JSON.stringify(cfg),NOVEL_V6_UNIFIED_CLOCK_STAGE_V1:JSON.stringify(stage),NOVEL_V6_WORKSPACE_WRITER_ROSTER:JSON.stringify(r),NOVEL_V6_WORKSPACE_RELEASE_GRANT:JSON.stringify(g),NOVEL_V6_WORKSPACE_RELEASE_EVIDENCE:JSON.stringify(e),NOVEL_V6_WORKSPACE_RELEASE_RECEIPT_INDEX:JSON.stringify(index)};
 const properties={getProperty:k=>data[k]??null,getProperties:()=>({...data})};
 let email=owner,trigger=clock,drift=false,calls=0,reads=0,held=true,captured=null,token="mock-read-token";
 const script={getScriptId:()=>writer,getOAuthToken:()=>token,EventType:{CLOCK:"clock"},TriggerSource:{CLOCK:"clock"},getProjectTriggers:()=>trigger?[{getHandlerFunction:()=>"novelV6RuntimeTick",getUniqueId:()=>trigger,getEventType:()=>"clock",getTriggerSource:()=>"clock"}]:[]};
 const utils={DigestAlgorithm:{SHA_256:"sha"},Charset:{UTF_8:"utf8"},computeDigest:(_,x)=>digest(x).match(/../g).map(h=>parseInt(h,16))};
 const http={fetch:(url,options)=>{
  if(options.method!=="get"||options.headers.Authorization!=="Bearer mock-read-token")throw Error("unapproved HTTP");
  reads++;const path=url.split("?")[0];let v;
  if(path.endsWith("/projects/"+old))v={scriptId:old,title:"fixture"};
  else if(path.endsWith("/content"))v={scriptId:old,files:drift?[{name:"Code",type:"SERVER_JS",source:"// changed"}]:v6WorkspaceLegacyRetirementFiles()};
  else if(path.endsWith("/deployments"))v={deployments:[]};
  else if(path.endsWith("/processes:listScriptProcesses"))v={processes:[]};
  else throw Error("unexpected read");
  const raw=JSON.stringify(v);return {getResponseCode:()=>200,getAllHeaders:()=>({}),getContent:()=>Array.from(raw),getContentText:()=>raw};
 }};
 const args={NovelV5Store:S,PropertiesService:{getScriptProperties:()=>properties},ScriptApp:script,Session:{getEffectiveUser:()=>({getEmail:()=>email})},Utilities:utils,UrlFetchApp:http,v6WorkspaceControlValues,v6WorkspaceControlsCurrent,v6WorkspaceActivatedHistoryCurrent,v6WorkspaceRunProjectObservation,v6WorkspaceRetiredSourceComponent,novelV6UnifiedWorkspaceRuntimeStep_:observer=>{captured=observer;calls++;return {status:"ENTRY_ROUTED_TO_ENGINE_SPY"};}};
 const sources=[novelV6WorkspaceObserveProject_,novelV6WorkspaceRetiredSourceDrift_,v6RuntimeClockTriggers66,novelV6WorkspaceScheduledObserver_,novelV6RuntimeTick].map(f=>f.toString()).join("\n");
 const tick=new Function(...Object.keys(args),sources+"\nreturn novelV6RuntimeTick;")(...Object.values(args));
 const denied=()=>tick({triggerUid:clock}).status==="UNIFIED_RUNTIME_OBSERVER_REQUIRED",set=c=>{data.NOVEL_V6_RUNTIME_CONFIG=JSON.stringify(c);};
 set(base);ok("paused public entry never calls the engine",denied()&&calls===0);
 set({...cfg,unifiedAcceptance:undefined});ok("enabled without actual acceptance is denied",denied()&&calls===0);
 set(cfg);ok("foreign clock event denied",tick({triggerUid:"foreign"}).status==="UNIFIED_RUNTIME_OBSERVER_REQUIRED"&&calls===0);
 email="foreign@example.invalid";ok("foreign principal denied",denied()&&calls===0);email=owner;
 trigger="wrong";ok("actual local trigger drift denied",denied()&&calls===0);trigger=clock;
 ok("exact activated public entry calls existing engine",tick({triggerUid:clock}).status==="ENTRY_ROUTED_TO_ENGINE_SPY"&&calls===1&&captured.dailyActivated===true);
 const budget={call:(_,f)=>f(),http:()=>{}};
 token="bad\nvalue";ok("real newline in token denied",!captured.forAuthority(()=>held,budget));token="mock-read-token";
 const a=captured.forAuthority(()=>held,budget),live=a?.observeWriters(r);
 ok("actual scheduled adapter GETs retired source and process state",reads>0&&live?.legacy.length===1&&live.legacy[0].retiredSourceVerified===true&&live.historicalPrincipalCoverage===true&&live.allPrincipalsEnumerated===false);
 ok("daily token cannot be used for an unknown project",a.scriptObserver.token("foreign")===null);
 drift=true;ok("actual retired source drift stops scheduled live observation",!a.observeWriters(r));drift=false;
 held=false;ok("operation without lock cannot observe or use token",!a.observeWriters(r)&&a.scriptObserver.token(old)===null);held=true;
 data.NOVEL_V6_WORKSPACE_RELEASE_EVIDENCE="null";ok("revoked control stops existing and subsequent invocation",!captured.runtimeCurrent()&&!a.observeWriters(r)&&denied());
 return out;
}
function testV6WorkspaceRuntimeObserverTransport(S){
 const C=S.canonical,out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},digest=s=>{let h=2166136261;for(const x of s)h=Math.imul(h^x.charCodeAt(0),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8)},seal=b=>({...b,seal:digest(C(b))}),H="a".repeat(64),principal=digest(C(["WORKSPACE_EFFECTIVE_PRINCIPAL_V1","owner@example.invalid"]));
 let current=true,held=true,now=1000,mode="",localCalls=0,otherCalls=0,projectCalls=0,gateCalls=0,token="read",localWriter="new",localEmail="owner@example.invalid";
 const oldFiles=[{name:"appsscript",type:"JSON",source:"{}"},{name:"Code",type:"SERVER_JS",source:"// stopped"}],oldSha=v6WorkspaceProjectSourceDigest(S,{digest},"old",{scriptId:"old",files:oldFiles}).sha256;
 const r=seal({schema:1,mode:"WORKSPACE_WRITER_ROSTER_V1",ownerApproved:true,writerId:"new",binding:H,workspaceRootId:"root",sourceSha256:H,manifestSha256:H,fileSetSha256:H,sourceCommit:"b".repeat(40),triggerId:null,legacy:[{writerId:"old",stoppedSourceSha256:oldSha,stoppedStateSha256:H,handlers:["syncQuick"]}]}),scope=seal({schema:1,kind:"WORKSPACE_CLOSED_PRINCIPAL_ROSTER_V1",ownerApproved:true,registrySeal:r.seal,writerId:"new",projects:[{writerId:"new",principals:[principal]},{writerId:"old",principals:[principal]}]});
 let actual=r,actualScope=scope;
 const local=(w,email,ch)=>v6WorkspacePrincipalObservation(S,{digest,now:()=>now,writerId:()=>w,current:()=>current,principal:()=>email,triggers:()=>mode==="old-trigger"&&w==="old"?[{id:"unexpected",handler:"syncQuick",clock:true}]:[],scriptProperties:()=>({fixture:"private"}),userProperties:()=>({}),lock:f=>f()},w,ch);
 const io={digest,now:()=>now,writerId:()=>"new",current:()=>current,registry:()=>actual,readScope:()=>actualScope,readToken:k=>k==="new"||k==="old"?token:null,challenge:()=>H,readLocalPrincipal:(ch,h)=>{localCalls++;return h()?local(localWriter,localEmail,ch):null;},readOtherPrincipal:(w,p,ch)=>{otherCalls++;return mode==="missing-principal"?null:local(w,"owner@example.invalid",ch);},readProject:(w,budget,observer)=>{projectCalls++;if(!observer.projectApproved(w)||!observer.token(w))return null;return v6WorkspaceRunProjectObservation(S,{digest,now:()=>now,current:observer.current,get:req=>{
  if(req.method!=="GET")throw Error("GET only");
  if(req.path==="/v1/projects/old")return {scriptId:"old",title:"fixture"};
  if(req.path.endsWith("/content"))return {scriptId:"old",files:oldFiles};
  if(req.path.endsWith("/deployments"))return {};
  if(req.path==="/v1/processes:listScriptProcesses")return mode==="process"?{processes:[{functionName:"syncQuick",processStatus:"RUNNING"}]}:{};
  throw Error("foreign REST path");
 }},w);},inspectPreservation:(w,o,remote,ls)=>mode==="missing-preservation"?null:{verified:true,writerId:w,sourceSha256:remote.sourceSha256,stateSha256:H,scriptPropertiesSha256:ls[0].scriptPropertiesSha256,principalSeals:ls.map(x=>x.seal),sourceBackupVerified:true,paused:true,autoResume:false,pendingUnpreserved:0,preservationSha256:H,observedAt:now},inspectGate:()=>{gateCalls++;return null;}};
 const b=createV6WorkspaceRuntimeObserverTransport(S,io),make=()=>b.forAuthority(()=>held,{});let a=make(),z=a.observeWriters(r);
 ok("actual local probe plus independent REST project observation and other-principal inspector compose",z?.activeWorkspaceWriters===0&&z.legacy.length===1&&localCalls===1&&otherCalls===1&&projectCalls===1);
 ok("foreign script is never approved or given a token",!a.scriptObserver.projectApproved("foreign")&&a.scriptObserver.token("foreign")===null);
 ok("actual local owner read is not sent through cross-project execution",localCalls===1&&otherCalls===1);
 for(const m of ["missing-principal","old-trigger","process","missing-preservation"]){mode=m;ok("live bridge holds "+m,!make().observeWriters(r));}mode="";
 ok("missing independent gate result never manufactures success",make().inspectGate("W4_ISOLATED_CLOUD",{},r)===null&&gateCalls===1);
 a=make();ok("read token pinned per approved project",a.scriptObserver.token("old")==="read");token="changed";ok("token drift invalidates existing authority",!a.runtimeCurrent()&&!a.observeWriters(r));token="read";
 a=make();actualScope=seal({...Object.fromEntries(Object.entries(scope).filter(([k])=>k!=="seal")),projects:[scope.projects[0]]});ok("scope drift and incomplete project set deny",!a.runtimeCurrent()&&make()===null);actualScope=scope;
 a=make();actual=seal({...Object.fromEntries(Object.entries(r).filter(([k])=>k!=="seal")),triggerId:"changed"});ok("changed writer roster cannot borrow previous authority",!a.observeWriters(r)&&make()===null);actual=r;
 held=false;ok("local principal read requires already-held authority lock",make()===null);held=true;
 current=false;ok("revocation denies new observer",!b.runtimeCurrent()&&make()===null);current=true;
 ok("incomplete inspector adapter not accepted",createV6WorkspaceRuntimeObserverTransport(S,{...io,inspectPreservation:null})===null);
 localEmail="foreign@example.invalid";const priorOther=otherCalls;ok("actual local principal must belong to approved scope, no fallback substitution",!make().observeWriters(r)&&otherCalls===priorOther);localEmail="owner@example.invalid";
 localWriter="foreign";ok("foreign local project cannot be substituted",!make().observeWriters(r));localWriter="new";
 const cfg={writerId:"new",workspaceUnifiedMode:"UNIFIED_WORKSPACE_V1",isolated:true,publicWritesEnabled:false,enabled:false,scheduleApproved:false,revision:4,intervalMinutes:5,bindings:{git:{enabled:false,ownerApproved:false}}},rb=Object.fromEntries(Object.entries(r).filter(([k])=>k!=="seal")),bound=seal({...rb,triggerId:"clock"}),stage=seal({schema:1,kind:"WORKSPACE_UNIFIED_CLOCK_STAGE_V1",phase:"CLOCK_OBSERVED",writerId:"new",pausedRosterSeal:r.seal,configSha256:digest(C(cfg)),intervalMinutes:5,releaseSeal:H,triggerId:"clock"}),rebind=(reg=bound,st=stage,c=cfg)=>v6WorkspacePrincipalScopeForStagedClock(S,digest,scope,reg,st,c);
 let bscope=rebind();ok("exact staged clock rebind preserves all approved principals",bscope.registrySeal===bound.seal&&C(bscope.projects)===C(scope.projects)&&bscope.seal!==scope.seal);
 ok("changed legacy source cannot borrow staged principal approval",!rebind(seal({...rb,triggerId:"clock",legacy:[{...r.legacy[0],stoppedSourceSha256:H}]})));
 ok("wrong clock or unversioned enabled config cannot borrow paused principal approval",!rebind(seal({...rb,triggerId:"other"}))&&!rebind(bound,stage,{...cfg,enabled:true,scheduleApproved:true}));
 ok("exact activated revision retains the approved bound principal roster",C(rebind(bound,stage,{...cfg,revision:5,enabled:true,scheduleApproved:true}))===C(bscope));
 ok("later config edits or pause cannot borrow old staged principal approval",!rebind(bound,stage,{...cfg,revision:6,enabled:true,scheduleApproved:true})&&!rebind(bound,stage,{...cfg,revision:6})&&!rebind(bound,stage,{...cfg,revision:5,enabled:true,scheduleApproved:true,publicWritesEnabled:true}));
 ok("bridge contract recognized before acquiring authority lock, empty observer rejected",v6WorkspaceObserverContractPresent(b)&&!v6WorkspaceObserverContractPresent({runtimeCurrent:()=>true}));
 const noRPC=createV6WorkspaceRuntimeObserverTransport(S,{...io,readOtherPrincipal:null});
 ok("missing old principal provider still blocks an unretired project",!noRPC.forAuthority(()=>held,{}).observeWriters(r));
 const proof=z.legacy[0].cutoverProof,inert=v6WorkspaceProjectSourceDigest(S,{digest},"old",{scriptId:"old",files:v6WorkspaceLegacyRetirementFiles()}).sha256,retired=seal({...rb,legacy:[{...r.legacy[0],stoppedSourceSha256:inert,retirementSeal:proof.seal}]});
 actual=retired;actualScope=seal({...Object.fromEntries(Object.entries(scope).filter(([k])=>k!=="seal")),registrySeal:retired.seal});now+=86400000;
 const ready=createV6WorkspaceRuntimeObserverTransport(S,{...io,readOtherPrincipal:null,readProject:(w,budget,observer)=>v6WorkspaceRunProjectObservation(S,{digest,now:()=>now,current:observer.current,get:req=>{if(req.method!=="GET"||!observer.projectApproved(w)||!observer.token(w))throw Error("scope");if(req.path.endsWith("/content"))return {scriptId:w,files:v6WorkspaceLegacyRetirementFiles()};if(req.path.endsWith("/deployments")||req.path.includes("processes:"))return {};return {scriptId:w,title:"fixture"};}},w),inspectPreservation:(w,o,remote,locals)=>locals.length?null:{...proof.state,sourceSha256:remote.sourceSha256,originalSourceSha256:proof.originalSourceSha256,cutoverProof:proof,observedAt:now}}),result=ready.forAuthority(()=>held,{}).observeWriters(retired);
 ok("shared runtime transport works after retirement without any old execution callback",result?.legacy[0].retiredSourceVerified===true&&result.legacy[0].cutoverSeal===proof.seal);
 return out;
}

function testV6WorkspaceOwnerObserver(S){
 const C=S.canonical,out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},digest=s=>{let h=2166136261;for(const x of s)h=Math.imul(h^x.charCodeAt(0),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8)},H="a".repeat(64),principal=digest(C(["WORKSPACE_EFFECTIVE_PRINCIPAL_V1","owner@example.invalid"]));
 let now=1000,active=true,email="owner@example.invalid",triggers=[],secret="private fixture token",drift=false,calls=0,writer="old";
 const localIO={now:()=>now,current:()=>active,writerId:()=>writer,digest,principal:()=>email,triggers:()=>triggers,scriptProperties:()=>({secret:drift?String(++calls):secret}),userProperties:()=>({private:"fixture"}),lock:fn=>fn()};
 const probe=()=>v6WorkspacePrincipalObservation(S,localIO,writer,H);
 let v=probe();ok("actual local property hashes, principal and trigger snapshot no raw secret",v.principalSha256===principal&&v.coverage==="CURRENT_PROJECT_AND_PRINCIPAL_ONLY"&&!C(v).includes(secret)&&v.pendingPreservation==="NOT_OBSERVED"&&v.releaseAuthorized===false);
 drift=true;ok("concurrent property drift rejected",!probe());drift=false;email="";ok("unavailable effective identity cannot be substituted",!probe());email="owner@example.invalid";
 triggers=[{id:"t",handler:"unknownHandler",clock:true}];ok("unlisted local trigger captured",probe().triggers.length===1);triggers=[];
 const registry={writerId:"new",seal:H,triggerId:null,legacy:[{writerId:"old",stoppedSourceSha256:H,stoppedStateSha256:H,handlers:["syncQuick"]}]},sb={schema:1,kind:"WORKSPACE_CLOSED_PRINCIPAL_ROSTER_V1",ownerApproved:true,registrySeal:H,writerId:"new",projects:[{writerId:"new",principals:[principal]},{writerId:"old",principals:[principal]}]},scope={...sb,seal:digest(C(sb))};
 let mode="";
 const io={digest,now:()=>now,current:()=>active,scopeCurrent:()=>active,challenge:()=>H,readPrincipal:(w,p,ch)=>{writer=w;if(mode==="missing"&&w==="old")return null;triggers=mode==="trigger"&&w==="old"?[{id:"t",handler:"other",clock:true}]:[];return v6WorkspacePrincipalObservation(S,localIO,w,ch);},readProject:w=>{const body={schema:1,kind:"WORKSPACE_REST_PROJECT_OBSERVATION_V1",writerId:w,startedAt:now,observedAt:now,sourceSha256:mode==="source"?"b".repeat(64):H,deploymentSha256:H,versionedDeployments:mode==="deployment"?1:0,entryPoints:0,nonterminalProcesses:mode==="process"?1:0,processReadPasses:2};return {...body,seal:digest(C(body)),triggerCoverage:"NOT_OBSERVED",principalCoverage:"NOT_OBSERVED",pendingPreservation:"NOT_OBSERVED",releaseAuthorized:false};},inspectPreservation:(w,p,r,l)=>mode==="preservation"?null:{verified:true,writerId:w,sourceSha256:r.sourceSha256,stateSha256:H,scriptPropertiesSha256:l[0].scriptPropertiesSha256,principalSeals:l.map(x=>x.seal),sourceBackupVerified:true,paused:true,autoResume:false,pendingUnpreserved:mode==="pending"?1:0,preservationSha256:H,observedAt:now}};
 const obs=createV6WorkspaceWriterObserver(S,io,scope),check=()=>obs.observeWriters(registry);
 ok("complete independently provided fixture inputs compose exact stopped roster",check()?.legacy.length===1&&check()?.activeWorkspaceWriters===0);
 for(const m of ["missing","trigger","source","deployment","process","preservation","pending"]){mode=m;ok("missing or unsafe "+m+" fails closed",!check());}mode="";
 ok("local-only evidence cannot substitute REST",!createV6WorkspaceWriterObserver(S,{...io,readProject:()=>null},scope).observeWriters(registry));
 const wrong={...sb,projects:[sb.projects[0]]};ok("approved roster must cover every known project",!createV6WorkspaceWriterObserver(S,io,{...wrong,seal:digest(C(wrong))}).observeWriters(registry));
 // Capture the genuine stopped observation once, then the old project
 // becomes inert. No old execution endpoint is needed after cutover.
 mode="";const observed=check(),proof=observed.legacy[0].cutoverProof,inert=v6WorkspaceProjectSourceDigest(S,{digest},"old",{scriptId:"old",files:v6WorkspaceLegacyRetirementFiles()}).sha256,retired={...registry,legacy:[{...registry.legacy[0],stoppedSourceSha256:inert,retirementSeal:proof.seal}]};
 const rs={...sb,registrySeal:retired.seal},rscope={...rs,seal:digest(C(rs))};let oldProbes=0;
 const ri={...io,readPrincipal:(w,p,ch)=>{if(w==="old"){oldProbes++;throw Error("retired project cannot execute");}return io.readPrincipal(w,p,ch);},readProject:w=>{const x=io.readProject(w),{seal,triggerCoverage,principalCoverage,pendingPreservation,releaseAuthorized,...body}=x;body.sourceSha256=mode==="source"?H:inert;return {...body,seal:digest(C(body)),triggerCoverage,principalCoverage,pendingPreservation,releaseAuthorized};},inspectPreservation:(w,o,remote,l)=>{if(l.length)throw Error("old execution unexpectedly required");return mode==="preservation"?null:{...proof.state,sourceSha256:remote.sourceSha256,originalSourceSha256:proof.originalSourceSha256,cutoverProof:mode==="tampered"?{...proof,stateSha256:"b".repeat(64)}:proof,observedAt:now,pendingUnpreserved:mode==="pending"?1:0};}};
 now+=86400000;const rc=()=>createV6WorkspaceWriterObserver(S,ri,rscope).observeWriters(retired);
 const rr=rc();ok("retired writer uses actual inert source and preserved cutover without executing old project",rr?.legacy[0].retiredSourceVerified===true&&rr.legacy[0].triggerCoverage==="CUTOVER_STOPPED_INERT_SOURCE"&&rr.legacy[0].cutoverSeal===proof.seal&&oldProbes===0);
 for(const m of ["source","deployment","process","preservation","pending","tampered"]){mode=m;ok("retired source branch fails closed "+m,!rc()&&oldProbes===0);}mode="";
 const changed={...rs,projects:[rs.projects[0],{...rs.projects[1],principals:["c".repeat(64)]}]};
 ok("different principal roster cannot borrow historical cutover",!createV6WorkspaceWriterObserver(S,ri,{...changed,seal:digest(C(changed))}).observeWriters(retired));
 active=false;ok("revoked scope holds",!check()&&!rc());
 return out;
}

// Stable identity of the independently observed stopped state set.
function v6WorkspaceStoppedStateSet(S,digest,rows){
 const H=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
 if(!Array.isArray(rows)||!rows.length||rows.length>32||rows.some(x=>!x||typeof x.writerId!=="string"||!/^[A-Za-z0-9_-]{1,180}$/.test(x.writerId)||!H(x.stateSha256))||new Set(rows.map(x=>x.writerId)).size!==rows.length)return null;
 return digest(S.canonical(["WORKSPACE_STOPPED_STATE_SET_V1",rows.map(x=>[x.writerId,x.stateSha256]).sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0)]));
}
function createV6WorkspaceLiveReleaseVerifier(S,io){
 const C=S.canonical,eq=(a,z)=>C(a)===C(z),H=x=>/^[a-f0-9]{64}$/.test(x||""),id=x=>/^[A-Za-z0-9_-]{1,180}$/.test(x||""),fresh=(x,now)=>Number.isSafeInteger(x)&&x<=now&&now-x<=120000;
 function verify(g,preactivation=false){
  if(io.current()!==true||!g||!H(g.seal)||!H(g.sourceSha256))return null;
  const daily=!preactivation&&typeof io.historicalAcceptanceCurrent==="function";
  if(daily&&io.historicalAcceptanceCurrent(g)!==true)return null;
  const started=io.now(),registry=io.writerRegistry(),{seal,...body}=registry||{};
  if(!Number.isSafeInteger(started)||started<0||!registry||registry.schema!==1||registry.mode!=="WORKSPACE_WRITER_ROSTER_V1"||registry.ownerApproved!==true||registry.writerId!==g.writerId||registry.binding!==g.binding||registry.workspaceRootId!==g.workspaceRootId||registry.sourceSha256!==g.sourceSha256||!H(registry.manifestSha256)||!H(registry.fileSetSha256)||!/^[a-f0-9]{40}$/.test(registry.sourceCommit||"")||!H(seal)||seal!==io.digest(C(body))||!Array.isArray(registry.legacy)||!registry.legacy.length||registry.legacy.length>32||registry.legacy.some(x=>!id(x.writerId)||x.writerId===g.writerId||!H(x.stoppedSourceSha256)||!H(x.stoppedStateSha256)||Object.hasOwn(x,"retirementSeal")&&!H(x.retirementSeal)||!Array.isArray(x.handlers)||!x.handlers.length||x.handlers.some(h=>typeof h!=="string"||!/^[A-Za-z_][A-Za-z0-9_]{0,79}$/.test(h))||new Set(x.handlers).size!==x.handlers.length)||new Set(registry.legacy.map(x=>x.writerId)).size!==registry.legacy.length||(preactivation?registry.triggerId!==null:!id(registry.triggerId)))return null;
  // Source and manifest are read from the actual installed project, not
  // reconstructed from a candidate build or owner release document.
  const source=io.readSource(g.writerId,{codeSha256:g.sourceSha256,manifestSha256:registry.manifestSha256,fileSetSha256:registry.fileSetSha256,sourceCommit:registry.sourceCommit});
  if(source?.verified!==true||source.writerId!==g.writerId||source.codeSha256!==g.sourceSha256||source.manifestSha256!==registry.manifestSha256||source.fileSetSha256!==registry.fileSetSha256||source.sourceCommit!==registry.sourceCommit)return null;
  const roster=io.localTriggers();
  if(!Array.isArray(roster)||(preactivation?roster.length!==0:roster.length!==1||roster[0].id!==registry.triggerId||roster[0].handler!=="novelV6RuntimeTick"||roster[0].clock!==true))return null;
  const observed=io.observeWriters(registry),now=io.now();
  // Observation timestamps belong to completed provider reads, not request start.
  // Bound the entire verification and reject clock regression or future evidence.
  if(!fresh(started,now)||!observed||observed.registrySeal!==seal||(daily?observed.historicalPrincipalCoverage!==true||observed.allPrincipalsEnumerated!==false:observed.allPrincipalsEnumerated!==true)||observed.allProjectsEnumerated!==true||observed.activeWorkspaceWriters!==(preactivation?0:1)||!fresh(observed.observedAt,now)||!Array.isArray(observed.legacy)||observed.legacy.length!==registry.legacy.length||new Set(observed.legacy.map(x=>x.writerId)).size!==registry.legacy.length)return null;
  for(const p of registry.legacy){
   const x=observed.legacy.find(x=>x.writerId===p.writerId);
   if(Object.hasOwn(p,"retirementSeal")&&p.stoppedSourceSha256!==v6WorkspaceProjectSourceDigest(S,{digest:io.digest},p.writerId,{scriptId:p.writerId,files:v6WorkspaceLegacyRetirementFiles()}).sha256)return null;
   if(daily){
    // The actual activation already verified the exact roster/cutover and
    // original preservation. Daily reads verify each retired project is
    // still the fixed inert executable, without inventing a fresh census.
    if(!x||!Object.hasOwn(p,"retirementSeal")||x.observationSource!=="ACTIVATED_CUTOVER_AND_LIVE_INERT_SOURCE"||
     x.cutoverSeal!==p.retirementSeal||x.retiredSourceVerified!==true||x.sourceSha256!==p.stoppedSourceSha256||
     x.stateSha256!==p.stoppedStateSha256||!fresh(x.observedAt,now)||!Number.isSafeInteger(x.activationVerifiedAt)||
     x.activationVerifiedAt<0||x.activationVerifiedAt>x.observedAt||x.versionedDeployments!==0||x.entryPoints!==0||x.nonterminalProcesses!==0)return null;
    continue;
   }
   if(!x||(Object.hasOwn(p,"retirementSeal")?(x.observationSource!=="INDEPENDENT_RETIRED_SOURCE_AND_CUTOVER_READBACK"||x.retiredSourceVerified!==true||x.cutoverSeal!==p.retirementSeal||x.triggerCoverage!=="CUTOVER_STOPPED_INERT_SOURCE"||!Number.isSafeInteger(x.cutoverObservedAt)||x.cutoverObservedAt<0||x.cutoverObservedAt>x.observedAt):x.observationSource!=="INDEPENDENT_PROJECT_AND_EXECUTION_READBACK")||!fresh(x.observedAt,now)||x.sourceSha256!==p.stoppedSourceSha256||x.stateSha256!==p.stoppedStateSha256||!eq(x.reviewedHandlers,p.handlers)||x.allPrincipalsEnumerated!==true||!Array.isArray(x.activeTriggers)||x.activeTriggers.length!==0||x.inflight!==0||x.pendingUnpreserved!==0||x.paused!==true||x.autoResume!==false)return null;
  }
  if(io.current()!==true||daily&&io.historicalAcceptanceCurrent(g)!==true||!eq(io.writerRegistry(),registry)||!eq(io.localTriggers(),roster))return null;
  const finished=io.now();
  if(finished<now||!fresh(started,finished)||!fresh(observed.observedAt,finished)||observed.legacy.some(x=>!fresh(x.observedAt,finished)))return null;
  return {releaseSeal:g.seal,writerId:g.writerId,sourceSha256:g.sourceSha256,workspaceRootId:g.workspaceRootId,legacyStateSha256:v6WorkspaceStoppedStateSet(S,io.digest,observed.legacy),activeWorkspaceWriters:preactivation?0:1,legacyStillStopped:true,legacyAllWritersEnumerated:true,legacyInflight:0,legacyPendingUnpreserved:0,legacyAutoResume:false,triggerStateReadbackVerified:true,...(registry.legacy.some(x=>Object.hasOwn(x,"retirementSeal"))?{legacyTriggerCoverage:daily?"ACTIVATED_HISTORICAL_CUTOVER_AND_LIVE_INERT_SOURCE":"CUTOVER_STOPPED_AND_LIVE_INERT_SOURCE",legacyLiveTriggerEnumerationVerified:!daily&&registry.legacy.every(x=>!Object.hasOwn(x,"retirementSeal"))}:{}),fresh:true};
 }
 const safe=(g,pre)=>{try{return verify(g,pre);}catch(e){if(e?.v5Deferred)throw e;return null;}};
 return {liveReleaseState:g=>safe(g,false),preactivationState:g=>safe(g,true)};
}

// A phase grant is deliberately incompatible with an author-release grant.
// Sealed evidence binds the baseline; the independent inspector must observe
// the current operation's head and recheck the actual migration/rollback
// artifacts. No final W6/W7 receipts are required to execute W5 or W6.
function v6WorkspacePhaseCurrent(S,io,phase,expected){
 const C=S.canonical,H=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),G=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x),eq=(a,b)=>C(a)===C(b);
 const g=io.phaseGrant?.(),e=io.phaseEvidence?.(),required=v6WorkspacePreactivationGates(phase),now=io.now();
 if(!required||!g||!e||!expected||!Number.isSafeInteger(now)||now<0||io.held?.()!==true||io.runtimeCurrent?.()!==true)return false;
 const {seal,...body}=g;
 if(Object.keys(body).sort().join(",")!=="binding,evidenceSha256,expiresAt,mode,operationSeal,ownerApproved,phase,policyPin,ref,repository,schema,scopeSeal,sourceSha256,workspaceRootId,writerId"||
 g.schema!==1||g.mode!=="WORKSPACE_PREACTIVATION_PHASE_V1"||g.phase!==phase||g.ownerApproved!==true||g.repository!=="Secileya/Novel"||g.ref!=="main"||
 ![g.binding,g.policyPin,g.scopeSeal,g.operationSeal,g.sourceSha256,g.evidenceSha256,seal].every(H)||
 !["writerId","binding","policyPin","scopeSeal","operationSeal","workspaceRootId"].every(k=>g[k]===expected[k])||
 !G(expected.head)||!Number.isSafeInteger(g.expiresAt)||g.expiresAt<=now||g.expiresAt-now>7*86400000||
 seal!==io.digest(C(body))||g.evidenceSha256!==io.digest(C(e))||io.phaseGrantCurrent?.(g)!==true)return false;
 if(Object.keys(e).sort().join(",")!=="receipts,transition"||!e.receipts||!eq(Object.keys(e.receipts).sort(),required.slice().sort())||required.some(k=>!H(e.receipts[k])))return false;
 const t=e.transition;
 if(t?.phase!==phase||t.workspace?.rootId!==g.workspaceRootId||t.authorization?.ownerApproved!==true||t.authorization?.phase!==phase||t.authorization?.rootId!==g.workspaceRootId||
 !G(t.baseline?.gitHead)||!H(t.baseline?.manifestSha256)||!H(t.baseline?.legacyStateSha256)||t.baseline.rollbackVerified!==true)return false;
 if(phase==="PRODUCTION_MIGRATION"&&expected.head!==t.baseline.gitHead)return false;
 if(io.verifyPreactivationReceipts?.(phase,e.receipts,g)!==true)return false;
 // A W6 derivative may advance main without invalidating the migration
 // baseline. The independently inspected current head must prove the same
 // preserved author tree and rollback manifest, not just be a descendant.
 const migrationInspector=phase==="PRODUCTION_MIGRATION"&&typeof io.inspectMigrationPhase==="function";
 const migrationLive=migrationInspector?io.preactivationState?.(g):null;
 const inspected=migrationInspector?io.inspectMigrationPhase(t,g,expected.head,migrationLive):io.inspectPhase?.(phase,t,g,expected.head);
 if(inspected?.verified!==true||inspected.phase!==phase||inspected.currentGitHead!==expected.head||
 inspected.workspaceRootId!==g.workspaceRootId||inspected.workspace?.rootId!==g.workspaceRootId||inspected.baselineManifestSha256!==t.baseline.manifestSha256||
 inspected.legacyStateSha256!==t.baseline.legacyStateSha256||inspected.rollbackVerified!==true||
 inspected.sourceBaselineVerified!==true||inspected.observed?.gitHead!==t.baseline.gitHead||
 inspected.observed?.activeWriters!==0||
 createV6WorkspaceTransition().inspect({...t,workspace:inspected.workspace,legacy:inspected.legacy,observed:inspected.observed}).status!=="ELIGIBLE_FOR_SEPARATE_EXECUTION_AUTHORITY")return false;
 const live=migrationInspector?migrationLive:io.preactivationState?.(g),currentHead=io.head?.(),end=io.now();
 return !!live&&live.releaseSeal===seal&&live.writerId===g.writerId&&live.sourceSha256===g.sourceSha256&&live.workspaceRootId===g.workspaceRootId&&live.activeWorkspaceWriters===0&&live.legacyStillStopped===true&&live.legacyAllWritersEnumerated===true&&live.legacyInflight===0&&live.legacyPendingUnpreserved===0&&live.legacyAutoResume===false&&live.triggerStateReadbackVerified===true&&live.fresh===true&&
 Number.isSafeInteger(end)&&end>=now&&end-now<=120000&&end<g.expiresAt&&currentHead===expected.head&&io.phaseGrantCurrent(g)===true&&io.runtimeCurrent()===true&&io.held()===true;
}

/* W5 complete-tree transaction: independent candidate proof, durable intent,
 * phase-specific authority, one exact ref CAS, then independent readback.
 * No public GAS entrypoint or production transport is installed here. */
function runV6WorkspaceW5GitStep(S,io,plan,expected){
 const C=S.canonical,H=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),G=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x),scope="v6_workspace_w5_git_transaction",out=(status,x={})=>({status,overall:"PARTIAL",productionWritesAuthorized:false,driveVerified:false,...x});
 const fields=["baselineHead","candidateHead","candidateTree","kind","manifestSha256","moves","originalTree","referenceEdits","ref","repository","rollbackTree","schema"];
 if(!plan||C(Object.keys(plan).sort())!==C(fields.sort())||plan.schema!==1||plan.kind!=="W5_EXACT_GIT_MIGRATION_V1"||plan.repository!=="Secileya/Novel"||plan.ref!=="main"||
 ![plan.baselineHead,plan.candidateHead,plan.originalTree,plan.candidateTree,plan.rollbackTree].every(G)||plan.baselineHead===plan.candidateHead||plan.originalTree===plan.candidateTree||plan.originalTree!==plan.rollbackTree||
 !H(plan.manifestSha256)||!Number.isSafeInteger(plan.moves)||plan.moves<1||!Number.isSafeInteger(plan.referenceEdits)||plan.referenceEdits<0||!expected||typeof io.lock!=="function"||!io.storage)return out("WORKSPACE_W5_PLAN_REQUIRED");
 const key=io.digest(C(plan));
 if(!H(key)||expected.operationSeal!==key||expected.head!==plan.baselineHead||io.phaseEvidence?.()?.transition?.baseline?.manifestSha256!==plan.manifestSha256)return out("WORKSPACE_W5_PLAN_SCOPE_REQUIRED");
 return io.lock(()=>{
  const g=io.phaseGrant?.(),e=io.phaseEvidence?.(),grantPin=C(g||null),evidencePin=C(e||null);
  const guard=()=>{if(!g||!e||C(io.phaseGrant?.()||null)!==grantPin||C(io.phaseEvidence?.()||null)!==evidencePin||!Number.isSafeInteger(io.now())||!Number.isSafeInteger(g.expiresAt)||io.now()>=g.expiresAt||g.phase!=="PRODUCTION_MIGRATION"||g.mode!=="WORKSPACE_PREACTIVATION_PHASE_V1"||g.ownerApproved!==true||g.repository!==plan.repository||g.ref!==plan.ref||g.operationSeal!==key||!["writerId","binding","policyPin","scopeSeal","workspaceRootId"].every(k=>g[k]===expected[k])||g.evidenceSha256!==io.digest(C(e)))return false;const {seal,...body}=g;return H(seal)&&seal===io.digest(C(body))&&io.phaseGrantCurrent?.(g)===true&&io.held?.()===true&&io.runtimeCurrent?.()===true;};
  if(!guard())return out("WORKSPACE_W5_CONTROL_REQUIRED");
  const store=S.build({...io.storage,lock:fn=>fn(),setHead:(k,v)=>{if(!guard())throw Error("WORKSPACE_W5_CONTROL_CHANGED");io.storage.setHead(k,v);}},scope),loaded=store.load(),s=loaded?.state||{schema:1,scope,revision:-1,rows:{},receipts:{}},row=s.rows[key];
  if(Object.entries(s.rows).some(([k,v])=>k!==key&&v.phase==="PENDING"))return out("WORKSPACE_W5_OTHER_PENDING_REVIEW");
  const settlement=io.settlementHead!=null,readbackHead=settlement?io.settlementHead:plan.candidateHead;
  // This mode may only settle an existing durable transaction, never send.
  if(settlement&&(!G(readbackHead)||!row||io.head()!==readbackHead))return out("WORKSPACE_W5_PENDING_REVIEW");
  const historicalProof=q=>!settlement||q?.observedMainHead===readbackHead&&q.historical===(readbackHead!==plan.candidateHead);
  const proof=io.verifyCandidate?.(plan);
  if(!historicalProof(proof)||proof?.verified!==true||!fields.every(k=>C(proof[k])===C(plan[k]))||proof.parent!==plan.baselineHead||proof.parentCount!==1||proof.immutableMovesVerified!==true||proof.exactScopeVerified!==true||proof.manifestExactVerified!==true||!guard())return out("WORKSPACE_W5_CANDIDATE_REVIEW");
  function save(old,next,receipt=null){
   const state=store.load(),prior=state?.state;
   if(!guard()||C(prior?.rows[key]||null)!==C(old))throw Error("WORKSPACE_W5_JOURNAL_CHANGED");
   store.transaction(prior?.revision??null,p=>({schema:1,scope,revision:(p?.revision??-1)+1,rows:{...(p?.rows||{}),[key]:next},receipts:{...(p?.receipts||{}),...(receipt?{[key]:receipt}:{})}}));
   if(C(store.load()?.state.rows[key])!==C(next))throw Error("WORKSPACE_W5_JOURNAL_READBACK");
  }
  function readback(pending){
   if(!guard()||io.head()!==readbackHead)return out("WORKSPACE_W5_PENDING_REVIEW");
   const q=io.verifyPublished?.(plan);
   if(q?.verified!==true||q.manifestExactVerified!==true||q.commit!==plan.candidateHead||q.tree!==plan.candidateTree||q.parent!==plan.baselineHead||q.parentCount!==1||!historicalProof(q)||io.head()!==readbackHead||!guard())return out("WORKSPACE_W5_PENDING_REVIEW");
   const receipt={kind:"W5_GIT_CAS_READBACK_V1",operationSeal:key,manifestSha256:plan.manifestSha256,commit:q.commit,tree:q.tree,parent:q.parent,rollbackTree:plan.rollbackTree};
   save(pending,{...pending,phase:"VERIFIED",receipt},receipt);
   return out("WORKSPACE_W5_GIT_READBACK_VERIFIED",{gitVerified:true});
  }
  if(row){
   if(C(row.plan)!==C(plan)||row.grantSeal!==g.seal||!["PENDING","VERIFIED"].includes(row.phase))return out("WORKSPACE_W5_PREVIOUS_INTENT_REVIEW");
   if(row.phase==="PENDING")return readback(row); // no blind resend
   if(io.head()!==readbackHead)return out("WORKSPACE_W5_GIT_HISTORICAL_REVIEW");
   const q=io.verifyPublished?.(plan);
   return out(q?.verified===true&&q.manifestExactVerified===true&&q.commit===plan.candidateHead&&q.tree===plan.candidateTree&&q.parent===plan.baselineHead&&q.parentCount===1&&historicalProof(q)&&guard()&&io.head()===readbackHead?"WORKSPACE_W5_GIT_ALREADY_VERIFIED":"WORKSPACE_W5_GIT_READBACK_REVIEW");
  }
  const phaseCurrent=()=>guard()&&v6WorkspacePhaseCurrent(S,io,"PRODUCTION_MIGRATION",expected);
  if(io.head()!==plan.baselineHead||!phaseCurrent())return out("WORKSPACE_W5_PHASE_REQUIRED");
  const pending={schema:1,phase:"PENDING",operationSeal:key,grantSeal:g.seal,plan};
  save(null,pending);
  if(!phaseCurrent()||io.head()!==plan.baselineHead||C(store.load()?.state.rows[key])!==C(pending))return out("WORKSPACE_W5_PENDING_REVIEW");
  try{io.publishExactCAS(plan.baselineHead,plan.candidateHead,key,()=>phaseCurrent()&&C(store.load()?.state.rows[key])===C(pending));}catch(err){if(err?.v5Deferred)throw err;return out("WORKSPACE_W5_PENDING_REVIEW");}
  return readback(pending);
 });
}
// Bridge the verified private staging transaction to the real W5
// exact-tree proof and journal. It does not choose or create a remote
// publisher. That must provide actual expected-head CAS, never a REST
// non-force ref update presented as an exact compare-and-swap.
function runV6WorkspaceW5ManifestBoundGitStep(S,io,b,plan,expected){
 const C=S.canonical,H=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),out=status=>({status,overall:"PARTIAL",productionWritesAuthorized:false,driveVerified:false}),key=io.digest(C(plan||null));
 if(!b||b.scope!=="PRIVATE_ISOLATED"||b.approved!==true||![b.writerId,b.rootId,b.folderId].every(id)||b.rootId===b.folderId||!Number.isSafeInteger(b.maxBytes)||b.maxBytes<1||!plan||!expected||!H(key)||key!==expected.operationSeal||typeof io.manifestState!=="function"||typeof io.readManifest!=="function"||typeof io.proveExactManifest!=="function"||typeof io.publishExactCAS!=="function")return out("WORKSPACE_W5_BOUND_MANIFEST_REQUIRED");
 const bPin=C(b),planPin=C(plan),expectedPin=C(expected);let pin=null;
 function state(){
  if(io.held()!==true||io.runtimeCurrent()!==true||C(b)!==bPin||C(plan)!==planPin||C(expected)!==expectedPin)return null;
  const g=io.phaseGrant?.(),e=io.phaseEvidence?.(),x=io.manifestState(),row=x?.intent,d=x?.descriptor,now=io.now();
  if(!g||!e||!row||!d||!Number.isSafeInteger(now)||!Number.isSafeInteger(g.expiresAt)||g.expiresAt<=now||io.phaseGrantCurrent(g)!==true||g.writerId!==b.writerId||g.operationSeal!==key||g.phase!=="PRODUCTION_MIGRATION"||g.evidenceSha256!==io.digest(C(e))||!id(d.objectId)||[b.rootId,b.folderId,g.workspaceRootId].includes(d.objectId)||typeof d.version!=="string"||!/^\d{1,40}$/.test(d.version)||!Number.isSafeInteger(d.bytes)||d.bytes<1||d.bytes>Math.min(4*1024*1024,b.maxBytes))return null;
  const descriptor={schema:1,kind:"WORKSPACE_W5_PRIVATE_MANIFEST_V1",ownerApproved:true,writerId:b.writerId,folderId:b.folderId,binding:g.binding,grantSeal:g.seal,operationSeal:key,objectId:d.objectId,version:d.version,bytes:d.bytes,sha256:plan.manifestSha256};
  if(C(d)!==C({...descriptor,seal:io.digest(C(descriptor))}))return null;
  const intent={schema:1,kind:"WORKSPACE_W5_PRIVATE_MANIFEST_STAGE_V1",writerId:b.writerId,rootId:b.rootId,folderId:b.folderId,binding:g.binding,grantSeal:g.seal,operationSeal:key,sha256:d.sha256,bytes:d.bytes,objectId:d.objectId,phase:"VERIFIED",descriptor:d};
  if(C(row)!==C({...intent,seal:io.digest(C(intent))}))return null;
  return {fingerprint:C([g,e,row,d]),descriptor:d};
 }
 function current(){const x=state();return !!x&&pin!==null&&x.fingerprint===pin;}
 function report(){
  const x=state();if(!x||pin!==null&&pin!==x.fingerprint)return null;pin=x.fingerprint;
  const r=io.readManifest(plan,key,x.descriptor,current);
  return r&&io.digest(JSON.stringify(r))===plan.manifestSha256&&current()?r:null;
 }
 function prove(p,published){
  if(C(p)!==planPin)return null;
  const head=io.head();
  const settlement=io.settlementHead!=null;
  if(settlement?head!==io.settlementHead:published?head!==plan.candidateHead:head!==plan.baselineHead&&head!==plan.candidateHead)return null;
  const r=report();
  return r?io.proveExactManifest(plan,key,r,settlement||head===plan.candidateHead,current):null;
 }
 return runV6WorkspaceW5GitStep(S,{...io,
  runtimeCurrent:()=>io.runtimeCurrent()===true&&(pin===null||current()),
  verifyCandidate:p=>prove(p,false),verifyPublished:p=>prove(p,true),
  publishExactCAS:(old,next,k,guard)=>{
   if(old!==plan.baselineHead||next!==plan.candidateHead||k!==key||!guard()||!report()||!current())throw Error("WORKSPACE_W5_BOUND_MANIFEST_CHANGED");
   // The publisher must perform the last check at dispatch, and must
   // independently enforce the expected ref at the provider.
   return io.publishExactCAS(old,next,k,()=>guard()&&!!report()&&current());
  }},plan,expected);
}
// Internal GAS bridge. No public entrypoint and no transport fallback.
// The caller must hold the ScriptLock and already have independently
// constructed phase authority plus an actual expected-head CAS publisher.
function novelV6WorkspaceW5ManifestBoundGitStep_(b,budget,authority,publisher,plan,expected,candidateCommitBytes=null){
 const S=NovelV5Store,p=PropertiesService.getScriptProperties(),J="NOVEL_V6_WORKSPACE_W5_MANIFEST_STAGE",K="NOVEL_V6_WORKSPACE_W5_MANIFEST",read=k=>JSON.parse(p.getProperty(k)||"null"),priv=novelV6GasPrivateIO_({read:()=>null},{lock:f=>f()},budget),cfgRaw=p.getProperty("NOVEL_V6_RUNTIME_CONFIG"),cfg=JSON.parse(cfgRaw||"null"),writer=ScriptApp.getScriptId(),runtimeCurrent=()=>authority.held()===true&&authority.runtimeCurrent()===true&&p.getProperty("NOVEL_V6_RUNTIME_CONFIG")===cfgRaw&&v6WorkspaceW5PrivateBindingCurrent(cfg,writer,b)&&novelV6WorkspaceLocalPauseCurrent_(p);
 if(!publisher||typeof publisher.publishExactCAS!=="function"||typeof authority.head!=="function"||!runtimeCurrent()||!b||b.journalFolderId===b.folderId||!priv.checkBinding(b)||!priv.checkBinding({...b,folderId:b.journalFolderId}))return {status:"WORKSPACE_W5_BOUND_TRANSPORT_REQUIRED",overall:"PARTIAL",productionWritesAuthorized:false,driveVerified:false};
 const storage=novelV5PrivateIO_(b.journalFolderId,b.writerId);
 return runV6WorkspaceW5ManifestBoundGitStep(S,{...authority,runtimeCurrent,digest:priv.digestText,lock:fn=>{if(!runtimeCurrent())throw Error("WORKSPACE_W5_BOUND_LOCK");return fn();},storage,manifestState:()=>({intent:read(J),descriptor:read(K)}),
  readManifest:(p,k,d,current)=>v6WorkspaceReadW5PrivateManifest(S,{...priv,digest:priv.digestText,decode:v6StrictUtf8,held:authority.held,current:()=>runtimeCurrent()&&current(),phaseGrant:authority.phaseGrant,phaseEvidence:authority.phaseEvidence,phaseGrantCurrent:authority.phaseGrantCurrent,descriptorCurrent:x=>S.canonical(x)===S.canonical(d)&&S.canonical(read(K))===S.canonical(d)&&current(),ownerOnly:priv.privateOwnerOnly},b,d,p,k),
  proveExactManifest:(p,k,r,published,current)=>novelV6WorkspaceW5ExactManifestProof_(p,k,r,()=>runtimeCurrent()&&current(),published,published?null:candidateCommitBytes,authority.settlementHead??null),
  publishExactCAS:(old,next,k,guard)=>publisher.publishExactCAS(old,next,k,()=>runtimeCurrent()&&guard())},b,plan,expected);
}
// Cross-runtime handoff. The script owns the single durable dispatch.
// No ticket or check is a migration receipt. No automated reset or renewal.
function createV6WorkspaceW5Dispatch(S,io,plan,expected){
 const C=S.canonical,D=io.digest,H=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),G=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x),id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),time=x=>Number.isSafeInteger(x)&&x>=0,eq=(a,b)=>C(a)===C(b),pinPlan=C(plan),pinExpected=C(expected),key=D(pinPlan),out=(status,extra={})=>({status,releaseAuthorized:false,gatePassed:false,driveVerified:false,...extra});
 if(!plan||plan.schema!==1||plan.kind!=="W5_EXACT_GIT_MIGRATION_V1"||plan.repository!=="Secileya/Novel"||plan.ref!=="main"||![plan.baselineHead,plan.candidateHead,plan.originalTree,plan.candidateTree,plan.rollbackTree].every(G)||plan.baselineHead===plan.candidateHead||plan.originalTree!==plan.rollbackTree||plan.originalTree===plan.candidateTree||!H(plan.manifestSha256)||!expected||expected.operationSeal!==key||expected.head!==plan.baselineHead)throw Error("WORKSPACE_W5_DISPATCH_SCOPE");
 function snapshot(){
  if(io.held()!==true||io.runtimeCurrent()!==true||C(plan)!==pinPlan||C(expected)!==pinExpected)return null;
  const g=io.phaseGrant(),e=io.phaseEvidence(),p=io.pending(),d=io.manifestDescriptor(),now=io.now();
  if(!g||!e||!p||!d||!time(now)||!time(g.expiresAt)||now>=g.expiresAt||g.phase!=="PRODUCTION_MIGRATION"||g.mode!=="WORKSPACE_PREACTIVATION_PHASE_V1"||g.ownerApproved!==true||g.repository!==plan.repository||g.ref!==plan.ref||g.operationSeal!==key||!["writerId","binding","policyPin","scopeSeal","workspaceRootId"].every(k=>g[k]===expected[k])||!H(g.sourceSha256)||!H(g.seal)||g.evidenceSha256!==D(C(e))||io.phaseGrantCurrent(g)!==true)return null;
  const {seal,...body}=g;if(seal!==D(C(body)))return null;
  const pending={schema:1,phase:"PENDING",operationSeal:key,grantSeal:seal,plan};
  if(!eq(p,pending))return null;
  const {seal:ds,...db}=d;
  if(d.schema!==1||d.kind!=="WORKSPACE_W5_PRIVATE_MANIFEST_V1"||d.ownerApproved!==true||d.writerId!==g.writerId||d.binding!==g.binding||d.grantSeal!==seal||d.operationSeal!==key||d.sha256!==plan.manifestSha256||!id(d.objectId)||!id(d.folderId)||!time(d.bytes)||d.bytes<1||d.bytes>4194304||typeof d.version!=="string"||!/^\d{1,40}$/.test(d.version)||!H(ds)||D(C(db))!==ds)return null;
  return {writerId:g.writerId,sourceSha256:g.sourceSha256,grantSeal:seal,evidenceSha256:g.evidenceSha256,descriptorSeal:ds,pendingSha256:D(C(pending)),scopeSeal:g.scopeSeal,operationSeal:key,baselineHead:plan.baselineHead,candidateHead:plan.candidateHead,manifestSha256:plan.manifestSha256,grantExpiresAt:g.expiresAt};
 }
 const sealed=b=>({...b,seal:D(C(b))});
 function valid(r,p){
  if(!r||!p||!H(r.challengeHash)||!time(r.issuedAt)||!time(r.expiresAt)||r.expiresAt<=r.issuedAt||r.expiresAt>Math.min(r.issuedAt+600000,p.grantExpiresAt))return false;
  const b={schema:1,kind:"WORKSPACE_W5_NATIVE_DISPATCH_V1",...p,challengeHash:r.challengeHash,issuedAt:r.issuedAt,expiresAt:r.expiresAt};
  if(r.state==="ISSUED")return eq(r,sealed({...b,state:"ISSUED",claimId:null,claimedAt:null,claimExpiresAt:null}));
  return r.state==="CLAIMED"&&H(r.claimId)&&time(r.claimedAt)&&time(r.claimExpiresAt)&&r.claimedAt>=r.issuedAt&&r.claimedAt<r.expiresAt&&r.claimExpiresAt>r.claimedAt&&r.claimExpiresAt<=Math.min(r.claimedAt+120000,r.expiresAt)&&eq(r,sealed({...b,state:"CLAIMED",claimId:r.claimId,claimedAt:r.claimedAt,claimExpiresAt:r.claimExpiresAt}));
 }
 const read=()=>JSON.parse(C(io.record()));
 const stable=(p,r)=>{const a=snapshot();return !!a&&eq(a,p)&&eq(io.record(),r);};
 const fresh=(p,r,guard)=>stable(p,r)&&io.head()===plan.baselineHead&&guard()===true&&v6WorkspacePhaseCurrent(S,io,"PRODUCTION_MIGRATION",expected)&&io.verifyManifest()===true&&stable(p,r)&&io.head()===plan.baselineHead&&stable(p,r);
 function save(p,old,next){if(!stable(p,old))throw Error("WORKSPACE_W5_DISPATCH_CHANGED");io.save(next);if(!stable(p,next))throw Error("WORKSPACE_W5_DISPATCH_READBACK");}
 function issue(challengeHash,guard,deadline=null){
  const p=snapshot(),r=read(),now=io.now();
  if(deadline!==null&&(!time(deadline)||deadline<=now||!p||deadline>p.grantExpiresAt))return out("WORKSPACE_W5_DISPATCH_CONTROL_REQUIRED");
  if(!p||!H(challengeHash)||!time(now)||r!==null)return out("WORKSPACE_W5_DISPATCH_PREVIOUS_REVIEW");
  if(typeof guard!=="function"||!fresh(p,null,guard))return out("WORKSPACE_W5_DISPATCH_CONTROL_REQUIRED");
  const at=io.now(),expiresAt=Math.min(at+600000,p.grantExpiresAt,deadline??p.grantExpiresAt);if(!time(at)||at<now||at>=expiresAt)return out("WORKSPACE_W5_DISPATCH_CONTROL_REQUIRED");
  const next=sealed({schema:1,kind:"WORKSPACE_W5_NATIVE_DISPATCH_V1",...p,challengeHash,issuedAt:at,expiresAt,state:"ISSUED",claimId:null,claimedAt:null,claimExpiresAt:null});
  save(p,null,next);return out("WORKSPACE_W5_DISPATCH_ISSUED",{ticket:next});
 }
 function claim(ticketSeal,challenge,claimId){
  const p=snapshot(),r=read(),now=io.now();
  if(!valid(r,p)||r.state!=="ISSUED"||r.seal!==ticketSeal||!H(challenge)||D(challenge)!==r.challengeHash||!H(claimId)||!time(now)||now<r.issuedAt||now>=r.expiresAt)return out("WORKSPACE_W5_DISPATCH_CLAIM_REVIEW");
  if(!fresh(p,r,()=>true))return out("WORKSPACE_W5_DISPATCH_CONTROL_REQUIRED");
  const at=io.now();if(!time(at)||at<now||at>=r.expiresAt)return out("WORKSPACE_W5_DISPATCH_CLAIM_REVIEW");
  const {seal,...body}=r,next=sealed({...body,state:"CLAIMED",claimId,claimedAt:at,claimExpiresAt:Math.min(at+120000,r.expiresAt)});
  save(p,r,next);return out("WORKSPACE_W5_DISPATCH_CLAIMED",{claim:next});
 }
 function authorize(claimSeal,challenge,claimId){
  const p=snapshot(),r=read(),now=io.now();
  if(!valid(r,p)||r.state!=="CLAIMED"||r.seal!==claimSeal||!H(challenge)||D(challenge)!==r.challengeHash||claimId!==r.claimId||!time(now)||now<r.claimedAt||now>=r.claimExpiresAt)return out("WORKSPACE_W5_DISPATCH_CLAIM_REVIEW");
  if(!fresh(p,r,()=>true))return out("WORKSPACE_W5_DISPATCH_CONTROL_REQUIRED");
  const at=io.now();if(!time(at)||at<now||at>=r.claimExpiresAt)return out("WORKSPACE_W5_DISPATCH_CLAIM_REVIEW");
  const body={schema:1,kind:"WORKSPACE_W5_NATIVE_DISPATCH_CHECK_V1",claimSeal:r.seal,claimId,operationSeal:key,writerId:p.writerId,sourceSha256:p.sourceSha256,grantSeal:p.grantSeal,descriptorSeal:p.descriptorSeal,baselineHead:p.baselineHead,candidateHead:p.candidateHead,observedAt:at,expiresAt:Math.min(at+15000,r.claimExpiresAt),releaseAuthorized:false,gatePassed:false};
  const check=sealed(body),{seal,...prior}=r;
  // Burn the permit BEFORE returning it. Loss of this response requires
  // independent readback/review, not another send or new claim.
  save(p,r,sealed({...prior,state:"SEND_RESERVED",claimSeal:r.seal,check}));
  return out("WORKSPACE_W5_DISPATCH_CURRENT",{check});
 }
 return {issue,claim,authorize};
}
// Internal only; the caller holds the script lock and supplies the real
// independent phase authority. No public execution route is introduced.
function novelV6WorkspaceW5NativeDispatch_(b,budget,authority,plan,expected){
 const S=NovelV5Store,p=PropertiesService.getScriptProperties(),K="NOVEL_V6_WORKSPACE_W5_NATIVE_DISPATCH",J="NOVEL_V6_WORKSPACE_W5_MANIFEST_STAGE",M="NOVEL_V6_WORKSPACE_W5_MANIFEST",read=k=>JSON.parse(p.getProperty(k)||"null"),cfgRaw=p.getProperty("NOVEL_V6_RUNTIME_CONFIG"),cfg=JSON.parse(cfgRaw||"null"),writer=ScriptApp.getScriptId(),priv=novelV6GasPrivateIO_({read:()=>null},{lock:f=>f()},budget),runtimeCurrent=()=>authority.held()===true&&authority.runtimeCurrent()===true&&p.getProperty("NOVEL_V6_RUNTIME_CONFIG")===cfgRaw&&v6WorkspaceW5PrivateBindingCurrent(cfg,writer,b)&&novelV6WorkspaceLocalPauseCurrent_(p);
 if(!runtimeCurrent()||!priv.checkBinding(b)||!priv.checkBinding({...b,folderId:b.journalFolderId}))throw Error("WORKSPACE_W5_DISPATCH_PRIVATE_REQUIRED");
 const storage=novelV5PrivateIO_(b.journalFolderId,b.writerId),store=S.build({...storage,lock:fn=>fn()},"v6_workspace_w5_git_transaction"),digest=priv.digestText,key=digest(S.canonical(plan));
 function verifyManifest(){
  const row=read(J),d=read(M),g=authority.phaseGrant();
  if(!row||!d||!g)return false;
  const body={schema:1,kind:"WORKSPACE_W5_PRIVATE_MANIFEST_STAGE_V1",writerId:b.writerId,rootId:b.rootId,folderId:b.folderId,binding:g.binding,grantSeal:g.seal,operationSeal:key,sha256:d.sha256,bytes:d.bytes,objectId:d.objectId,phase:"VERIFIED",descriptor:d};
  if(S.canonical(row)!==S.canonical({...body,seal:digest(S.canonical(body))}))return false;
  const pin=S.canonical([row,d]),current=()=>runtimeCurrent()&&S.canonical([read(J),read(M)])===pin;
  return !!v6WorkspaceReadW5PrivateManifest(S,{...priv,digest,decode:v6StrictUtf8,held:authority.held,current,phaseGrant:authority.phaseGrant,phaseEvidence:authority.phaseEvidence,phaseGrantCurrent:authority.phaseGrantCurrent,descriptorCurrent:x=>current()&&S.canonical(x)===S.canonical(d),ownerOnly:priv.privateOwnerOnly},b,d,plan,key);
 }
 return createV6WorkspaceW5Dispatch(S,{...authority,digest,runtimeCurrent,pending:()=>store.load()?.state.rows[key]||null,manifestDescriptor:()=>read(M),verifyManifest,record:()=>read(K),save:x=>{if(!runtimeCurrent())throw Error("WORKSPACE_W5_DISPATCH_CONTROL");const raw=JSON.stringify(x);p.setProperty(K,raw);if(p.getProperty(K)!==raw)throw Error("WORKSPACE_W5_DISPATCH_PROPERTY_READBACK");}},plan,expected);
}
// Separate exact owner-executable dispatch boundary. The scope is installed
// independently in the private writer, never supplied as an authorization
// by the caller. No public GAS entrypoint until a real phase observer exists.
function v6WorkspaceW5DispatchScopeValid(S,D,scope){
 const C=S.canonical,H=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x);
 const {seal,...b}=scope||{};
 return !!scope&&Object.keys(b).sort().join(",")==="expiresAt,grantSeal,kind,operationSeal,ownerApproved,principalSha256,ref,repository,schema,sourceSha256,ticketSeal,writerId"&&scope.schema===1&&scope.kind==="WORKSPACE_W5_OWNER_DISPATCH_SCOPE_V1"&&scope.ownerApproved===true&&scope.repository==="Secileya/Novel"&&scope.ref==="main"&&id(scope.writerId)&&[seal,scope.grantSeal,scope.operationSeal,scope.principalSha256,scope.sourceSha256,scope.ticketSeal].every(H)&&Number.isSafeInteger(scope.expiresAt)&&scope.expiresAt>0&&D(C(b))===seal;
}
function v6WorkspaceW5DispatchRequest(S,io,request){
 const C=S.canonical,H=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),out=status=>({status,releaseAuthorized:false,gatePassed:false,driveVerified:false});
 const scope=io.scope(),grant=io.phaseGrant(),now=io.now();
 if(!v6WorkspaceW5DispatchScopeValid(S,io.digest,scope)||!request||Object.keys(request).sort().join(",")!=="challenge,claimId,operation,proofSeal,schema,scopeSeal"||request.schema!==1||!["CLAIM","AUTHORIZE"].includes(request.operation)||![request.challenge,request.claimId,request.proofSeal].every(H)||request.scopeSeal!==scope.seal||!Number.isSafeInteger(now)||now<0||now>=scope.expiresAt||!grant||grant.seal!==scope.grantSeal||grant.operationSeal!==scope.operationSeal||grant.sourceSha256!==scope.sourceSha256||grant.writerId!==scope.writerId||grant.repository!==scope.repository||grant.ref!==scope.ref||grant.phase!=="PRODUCTION_MIGRATION"||!Number.isSafeInteger(grant.expiresAt)||scope.expiresAt>grant.expiresAt)return out("WORKSPACE_W5_OWNER_DISPATCH_SCOPE_REVIEW");
 const pin=C([scope,grant]),rq=C(request),current=()=>io.held()===true&&io.runtimeCurrent()===true&&io.writerId()===scope.writerId&&io.phaseGrantCurrent(grant)===true&&C([io.scope(),io.phaseGrant()])===pin&&C(request)===rq&&Number.isSafeInteger(io.now())&&io.now()>=now&&io.now()<scope.expiresAt&&io.principalSha256()===scope.principalSha256;
 if(!current()||request.operation==="CLAIM"&&request.proofSeal!==scope.ticketSeal)return out("WORKSPACE_W5_OWNER_DISPATCH_SCOPE_REVIEW");
 // Reuse the existing persisted dispatch state machine. No arbitrary
 // function, plan, receipt, authority, issue or Git mutation in this API.
 const dispatch=io.dispatch(current);
 if(!dispatch||!current())return out("WORKSPACE_W5_OWNER_DISPATCH_SCOPE_REVIEW");
 const r=request.operation==="CLAIM"?dispatch.claim(request.proofSeal,request.challenge,request.claimId):dispatch.authorize(request.proofSeal,request.challenge,request.claimId);
 if(!current()||!r||r.releaseAuthorized!==false||r.gatePassed!==false||r.driveVerified!==false)return out("WORKSPACE_W5_OWNER_DISPATCH_RESPONSE_REVIEW");
 const successful=request.operation==="CLAIM"?"WORKSPACE_W5_DISPATCH_CLAIMED":"WORKSPACE_W5_DISPATCH_CURRENT",field=request.operation==="CLAIM"?"claim":"check";
 if(r.status!==successful)return /^WORKSPACE_W5_DISPATCH_(?:CLAIM_REVIEW|CONTROL_REQUIRED)$/.test(r.status||"")?out(r.status):out("WORKSPACE_W5_OWNER_DISPATCH_RESPONSE_REVIEW");
 const p=r[field];
 if(!p||p.operationSeal!==scope.operationSeal||p.writerId!==scope.writerId||p.sourceSha256!==scope.sourceSha256||p.grantSeal!==scope.grantSeal||p.claimId!==request.claimId||!H(p.seal))return out("WORKSPACE_W5_OWNER_DISPATCH_RESPONSE_REVIEW");
 const {seal,...body}=p;
 if(io.digest(C(body))!==seal||request.operation==="AUTHORIZE"&&(p.claimSeal!==request.proofSeal||p.expiresAt>scope.expiresAt)||request.operation==="CLAIM"&&p.claimExpiresAt>scope.expiresAt)return out("WORKSPACE_W5_OWNER_DISPATCH_RESPONSE_REVIEW");
 return {...out(successful),[field]:p};
}
// Internal adapter only: the caller supplies the already-held script lock
// and independent phase authority. The extra scope/principal fence is also
// composed into the actual dispatch guard, before any durable claim/permit.
function novelV6WorkspaceW5DispatchRequest_(b,budget,authority,plan,expected,request){
 const S=NovelV5Store,p=PropertiesService.getScriptProperties(),K="NOVEL_V6_WORKSPACE_W5_OWNER_DISPATCH_SCOPE",raw=p.getProperty(K),scope=JSON.parse(raw||"null"),digest=s=>Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,s,Utilities.Charset.UTF_8).map(x=>(x&255).toString(16).padStart(2,"0")).join("");
 const principalSha256=()=>{const e=Session.getEffectiveUser().getEmail();return typeof e==="string"&&e.trim()&&e.includes("@")?digest(S.canonical(["WORKSPACE_EFFECTIVE_PRINCIPAL_V1",e.trim().toLowerCase()])):null;};
 const current=()=>p.getProperty(K)===raw&&authority.held()===true&&authority.runtimeCurrent()===true&&novelV6WorkspaceLocalPauseCurrent_(p);
 return v6WorkspaceW5DispatchRequest(S,{digest,scope:()=>scope,now:()=>Date.now(),held:authority.held,runtimeCurrent:current,writerId:()=>ScriptApp.getScriptId(),principalSha256,phaseGrant:authority.phaseGrant,phaseGrantCurrent:authority.phaseGrantCurrent,dispatch:fence=>novelV6WorkspaceW5NativeDispatch_(b,budget,{...authority,runtimeCurrent:()=>current()&&fence()},plan,expected)},request);
}

// Prepare only a dispatch ticket via the existing exact proof transaction.
// No native send in Apps Script. Candidate raw commit bytes are verified
// against the approved Git OID and independently reconstructed full tree.
// Private owner-side capsule handoff. The envelope transports only exact
// manifest and raw commit bytes; the independently approved plan hash is
// mandatory. Decoding is not staging, permission, or a proof of the tree.
function v6WorkspaceW5PrivateStageInput(S,io,raw,plan,key){
 const C=S.canonical,H=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),max=6*1024*1024;
 if(typeof raw!=="string"||!raw.length||raw.length>max||!plan||!H(key)||io.digest(C(plan))!==key||io.current()!==true)return null;
 try{
  const x=JSON.parse(raw);
  if(JSON.stringify(x)!==raw||Object.keys(x).sort().join(",")!=="candidateCommitBase64,candidateCommitBytes,candidateCommitSha256,kind,manifestBase64,manifestBytes,operationSeal,plan,releaseAuthorized,schema"||x.schema!==1||x.kind!=="W5_PRIVATE_STAGE_INPUT_V1"||x.releaseAuthorized!==false||x.operationSeal!==key||C(x.plan)!==C(plan)||!H(x.candidateCommitSha256)||!Number.isSafeInteger(x.manifestBytes)||x.manifestBytes<1||x.manifestBytes>4194304||!Number.isSafeInteger(x.candidateCommitBytes)||x.candidateCommitBytes<1||x.candidateCommitBytes>65536)return null;
  function decode(s,n){
   if(typeof s!=="string"||s.length!==4*Math.ceil(n/3)||!/^[A-Za-z0-9+/]+={0,2}$/.test(s))return null;
   const b=io.base64Decode(s);
   return Array.isArray(b)&&b.length===n&&io.base64Encode(b)===s?b:null;
  }
  const manifest=decode(x.manifestBase64,x.manifestBytes),commit=decode(x.candidateCommitBase64,x.candidateCommitBytes);
  if(!manifest||!commit||io.digestBytes(manifest)!==plan.manifestSha256||io.digestBytes(commit)!==x.candidateCommitSha256||!v6WorkspaceW5UnpublishedCommit(io,plan,commit)||io.current()!==true)return null;
  return {manifestBytes:manifest,candidateCommitBytes:commit,operationSeal:key};
 }catch(_){return null;}
}
// Private input transport contract shared by owner-side REST and GAS.
function v6WorkspaceW5InputScope(S,D,x){
 const C=S.canonical,H=v=>typeof v==="string"&&/^[a-f0-9]{64}$/.test(v),id=v=>typeof v==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(v);
 if(!x||x.schema!==1||x.kind!=="W5_PRIVATE_INPUT_UPLOAD_SCOPE_V1"||x.ownerApproved!==true||![x.writerId,x.rootId,x.folderId].every(id)||x.rootId===x.folderId||![x.operationSeal,x.inputSha256,x.seal].every(H)||!Number.isSafeInteger(x.inputBytes)||x.inputBytes<1||x.inputBytes>6*1024*1024)return false;
 const {seal,...body}=x;
 return Object.keys(body).sort().join(",")==="folderId,inputBytes,inputSha256,kind,operationSeal,ownerApproved,rootId,schema,writerId"&&D(C(body))===seal;
}
function v6WorkspaceW5InputDescriptor(S,D,scope,objectId,version){
 if(!v6WorkspaceW5InputScope(S,D,scope)||typeof objectId!=="string"||!/^[A-Za-z0-9_-]{1,180}$/.test(objectId)||[scope.rootId,scope.folderId].includes(objectId)||typeof version!=="string"||!/^\d{1,40}$/.test(version))return null;
 const body={schema:1,kind:"W5_PRIVATE_INPUT_DESCRIPTOR_V1",scopeSeal:scope.seal,operationSeal:scope.operationSeal,objectId,version,inputSha256:scope.inputSha256,inputBytes:scope.inputBytes,releaseAuthorized:false};
 return {...body,seal:D(S.canonical(body))};
}
function v6WorkspaceReadW5PrivateInput(S,io,scope,descriptor,b,plan,key){
 const C=S.canonical,D=io.digest;
 if(!v6WorkspaceW5InputScope(S,D,scope)||!descriptor||!b||b.scope!=="PRIVATE_ISOLATED"||b.approved!==true||scope.writerId!==b.writerId||scope.rootId!==b.rootId||scope.folderId!==b.folderId||!Number.isSafeInteger(b.maxBytes)||scope.inputBytes>b.maxBytes||scope.operationSeal!==key||plan!==null&&D(C(plan))!==key||C(v6WorkspaceW5InputDescriptor(S,D,scope,descriptor.objectId,descriptor.version))!==C(descriptor))return null;
 const pin=C([scope,descriptor,b,plan]),current=()=>io.current()===true&&io.descriptorCurrent(scope,descriptor)===true&&C([scope,descriptor,b,plan])===pin;
 const name="V6_W5_INPUT_"+scope.inputSha256+".json",exact=m=>m?.id===descriptor.objectId&&m.name===name&&m.mime==="application/json"&&m.version===descriptor.version&&m.ownedByMe===true&&m.shared===false&&m.trashed===false&&!m.driveId&&m.canDownload===true&&C(m.parents)===C([b.folderId])&&String(m.size)===String(scope.inputBytes);
 if(!current()||io.checkBinding(b)!==true||!exact(io.meta(descriptor.objectId))||io.privateOwnerOnly(descriptor.objectId)!==true||!current())return null;
 const r=io.readPrivate(descriptor.objectId,b);
 if(!r||!exact(r.meta)||!Array.isArray(r.bytes)||r.bytes.length!==scope.inputBytes||io.digestBytes(r.bytes)!==scope.inputSha256||!current()||!exact(io.meta(descriptor.objectId))||io.privateOwnerOnly(descriptor.objectId)!==true||io.checkBinding(b)!==true||!current())return null;
 const raw=io.decode(r.bytes),encoded=io.encode(raw);
 if(!Array.isArray(encoded)||encoded.length!==r.bytes.length||encoded.some((v,i)=>(v&255)!==(r.bytes[i]&255)))return null;
 // Discovery is only from the already byte-verified, owner-pinned
 // capsule. The operation seal, not an RPC argument, selects the plan.
 if(plan===null){
  let selected;try{selected=JSON.parse(raw).plan;}catch(_){return null;}
  if(!selected||D(C(selected))!==key||!current())return null;
  const input=v6WorkspaceW5PrivateStageInput(S,{...io,current},raw,selected,key);
  return input?{...input,plan:selected}:null;
 }
 return v6WorkspaceW5PrivateStageInput(S,{...io,current},raw,plan,key);
}
// Internal, property-pinned reader. The descriptor is transport evidence,
// not phase authority. No untrusted caller may select the Drive object.
function novelV6WorkspaceReadW5PrivateInput_(b,budget,authority,plan,key){
 const S=NovelV5Store,p=PropertiesService.getScriptProperties(),K="NOVEL_V6_WORKSPACE_W5_INPUT_SCOPE",J="NOVEL_V6_WORKSPACE_W5_INPUT_DESCRIPTOR",cfgRaw=p.getProperty("NOVEL_V6_RUNTIME_CONFIG"),cfg=JSON.parse(cfgRaw||"null"),scopeRaw=p.getProperty(K),descriptorRaw=p.getProperty(J),scope=JSON.parse(scopeRaw||"null"),d=JSON.parse(descriptorRaw||"null"),priv=novelV6GasPrivateIO_({read:()=>null},{lock:f=>f()},budget),g=authority.phaseGrant(),e=authority.phaseEvidence(),pin=S.canonical([g,e]),writer=ScriptApp.getScriptId(),hex=x=>x.map(v=>(v&255).toString(16).padStart(2,"0")).join(""),encode=s=>Utilities.newBlob(s,"text/plain").getBytes();
 const current=()=>!!g&&!!e&&g.phase==="PRODUCTION_MIGRATION"&&g.operationSeal===key&&g.writerId===writer&&authority.held()===true&&authority.runtimeCurrent()===true&&authority.phaseGrantCurrent(g)===true&&S.canonical([authority.phaseGrant(),authority.phaseEvidence()])===pin&&Date.now()<g.expiresAt&&p.getProperty(K)===scopeRaw&&p.getProperty(J)===descriptorRaw&&p.getProperty("NOVEL_V6_RUNTIME_CONFIG")===cfgRaw&&v6WorkspaceW5PrivateBindingCurrent(cfg,writer,b)&&novelV6WorkspaceLocalPauseCurrent_(p);
 return v6WorkspaceReadW5PrivateInput(S,{...priv,digest:priv.digestText,decode:v6StrictUtf8,encode,base64Decode:x=>Utilities.base64Decode(x),base64Encode:x=>Utilities.base64Encode(x),gitObject:(t,x)=>hex(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_1,encode(t+" "+x.length+"\0").concat(x))),current,descriptorCurrent:(x,y)=>current()&&S.canonical([x,y])===S.canonical([scope,d])},scope,d,b,plan,key);
}
function novelV6WorkspaceStageW5FromPrivateInput_(b,budget,authority,plan,key){
 const input=novelV6WorkspaceReadW5PrivateInput_(b,budget,authority,plan,key);
 if(!input)return {status:"WORKSPACE_W5_PRIVATE_INPUT_REVIEW",releaseAuthorized:false,gatePassed:false};
 return novelV6WorkspaceStageW5PrivateManifest_(b,budget,authority,plan,key,input.manifestBytes);
}
function novelV6WorkspacePrepareW5FromPrivateInput_(b,budget,authority,plan,expected,challengeHash){
 const input=novelV6WorkspaceReadW5PrivateInput_(b,budget,authority,plan,expected.operationSeal);
 if(!input)return {status:"WORKSPACE_W5_PRIVATE_INPUT_REVIEW",releaseAuthorized:false,gatePassed:false};
 return novelV6WorkspacePrepareW5NativeDispatch_(b,budget,authority,plan,expected,challengeHash,input.candidateCommitBytes);
}
function novelV6WorkspaceDecodeW5PrivateStageInput_(raw,plan,key,current){
 const hex=x=>x.map(v=>(v&255).toString(16).padStart(2,"0")).join(""),encode=s=>Utilities.newBlob(s,"text/plain").getBytes(),digestBytes=b=>hex(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,b));
 return v6WorkspaceW5PrivateStageInput(NovelV5Store,{current,digest:s=>digestBytes(encode(s)),digestBytes,decode:v6StrictUtf8,encode,base64Decode:s=>Utilities.base64Decode(s),base64Encode:b=>Utilities.base64Encode(b),gitObject:(t,b)=>hex(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_1,encode(t+" "+b.length+"\0").concat(b)))},raw,plan,key);
}
function novelV6WorkspacePrepareW5NativeDispatch_(b,budget,authority,plan,expected,challengeHash,candidateCommitBytes,deadline=null){
 const dispatch=novelV6WorkspaceW5NativeDispatch_(b,budget,authority,plan,expected);let result=null;
 const tx=novelV6WorkspaceW5ManifestBoundGitStep_(b,budget,authority,{publishExactCAS:(old,next,key,guard)=>{
  if(old!==plan.baselineHead||next!==plan.candidateHead||key!==expected.operationSeal)throw Error("WORKSPACE_W5_DISPATCH_SCOPE");
  result=dispatch.issue(challengeHash,guard,deadline);
  if(result.status!=="WORKSPACE_W5_DISPATCH_ISSUED")throw Error("WORKSPACE_W5_DISPATCH_REVIEW");
 }},plan,expected,candidateCommitBytes);
 return {status:result?.status||tx.status,transactionStatus:tx.status,ticket:result?.ticket||null,releaseAuthorized:false,gatePassed:false,driveVerified:false};
}
// Settlement is not another send. Read only the original consumed permit
// and actual private journal; a short permit expiry never authorizes replay.
function v6WorkspaceW5SettlementScope(S,D,scope,g,e,row,d,now,writer,principal){
 const C=S.canonical,H=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),valid=x=>{if(!x||!H(x.seal))return false;const {seal,...b}=x;return D(C(b))===seal;};
 if(!v6WorkspaceW5DispatchScopeValid(S,D,scope)||!valid(g)||!valid(d)||!e||!row||!Number.isSafeInteger(now)||now<0||writer!==scope.writerId||principal!==scope.principalSha256||g.schema!==1||g.mode!=="WORKSPACE_PREACTIVATION_PHASE_V1"||g.ownerApproved!==true||g.phase!=="PRODUCTION_MIGRATION"||g.repository!==scope.repository||g.ref!==scope.ref||g.writerId!==writer||g.sourceSha256!==scope.sourceSha256||g.seal!==scope.grantSeal||g.operationSeal!==scope.operationSeal||g.evidenceSha256!==D(C(e))||!Number.isSafeInteger(g.expiresAt)||now>=g.expiresAt||scope.expiresAt>g.expiresAt||!["PENDING","VERIFIED"].includes(row.phase)||row.schema!==1||row.operationSeal!==g.operationSeal||row.grantSeal!==g.seal||D(C(row.plan))!==g.operationSeal)return null;
 const p=row.plan,q=d.check,{seal,...body}=d;
 if(d.schema!==1||d.kind!=="WORKSPACE_W5_NATIVE_DISPATCH_V1"||d.state!=="SEND_RESERVED"||!valid(q)||d.writerId!==writer||d.sourceSha256!==g.sourceSha256||d.grantSeal!==g.seal||d.evidenceSha256!==g.evidenceSha256||d.scopeSeal!==g.scopeSeal||d.operationSeal!==g.operationSeal||d.baselineHead!==p.baselineHead||d.candidateHead!==p.candidateHead||d.manifestSha256!==p.manifestSha256||d.grantExpiresAt!==g.expiresAt||d.pendingSha256!==D(C({schema:1,phase:"PENDING",operationSeal:g.operationSeal,grantSeal:g.seal,plan:p})))return null;
 const {state,claimId,claimedAt,claimExpiresAt,claimSeal,check,...base}=body;
 if(D(C({...base,state:"ISSUED",claimId:null,claimedAt:null,claimExpiresAt:null}))!==scope.ticketSeal||D(C({...base,state:"CLAIMED",claimId,claimedAt,claimExpiresAt}))!==claimSeal||!H(claimId)||!H(d.descriptorSeal)||q.schema!==1||q.kind!=="WORKSPACE_W5_NATIVE_DISPATCH_CHECK_V1"||q.claimSeal!==claimSeal||q.claimId!==claimId||q.operationSeal!==g.operationSeal||q.writerId!==writer||q.sourceSha256!==g.sourceSha256||q.grantSeal!==g.seal||q.descriptorSeal!==d.descriptorSeal||q.baselineHead!==p.baselineHead||q.candidateHead!==p.candidateHead||q.releaseAuthorized!==false||q.gatePassed!==false||![q.observedAt,q.expiresAt,claimedAt,claimExpiresAt,d.issuedAt,d.expiresAt].every(Number.isSafeInteger)||q.observedAt<claimedAt||q.expiresAt<=q.observedAt||q.expiresAt>Math.min(q.observedAt+15000,claimExpiresAt,scope.expiresAt)||now<q.expiresAt)return null;
 return {plan:p,expected:{writerId:writer,binding:g.binding,policyPin:g.policyPin,scopeSeal:g.scopeSeal,operationSeal:g.operationSeal,workspaceRootId:g.workspaceRootId,head:p.baselineHead},pendingSha256:d.pendingSha256,dispatchSeal:d.seal};
}
// Public MYSELF readback uses the already installed owner scope and
// existing exact provider proof. No caller-selected plan or publisher.
function novelV6WorkspaceOwnerW5Readback(request){
 const S=NovelV5Store,p=PropertiesService.getScriptProperties(),keys=["NOVEL_V6_RUNTIME_CONFIG","NOVEL_V6_WORKSPACE_W5_GRANT","NOVEL_V6_WORKSPACE_W5_EVIDENCE","NOVEL_V6_WORKSPACE_W5_OWNER_DISPATCH_SCOPE","NOVEL_V6_WORKSPACE_W5_NATIVE_DISPATCH","NOVEL_V6_WORKSPACE_W5_MANIFEST_STAGE","NOVEL_V6_WORKSPACE_W5_MANIFEST","NOVEL_V6_GITHUB_TOKEN"],raw=v6WorkspaceControlValues(p,keys),out=status=>({status,gitVerified:false,driveVerified:false,gatePassed:false,releaseAuthorized:false}),H=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),C=S.canonical,D=x=>Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,x,Utilities.Charset.UTF_8).map(v=>(v&255).toString(16).padStart(2,"0")).join("");
 if(!request||Object.keys(request).sort().join(",")!=="challenge,operationSeal,schema"||request.schema!==1||![request.challenge,request.operationSeal].every(H)||raw.some(x=>!x)||novelV5ActiveBudget_)return out("WORKSPACE_W5_SETTLEMENT_SCOPE_REQUIRED");
 const [cfg,g,e,scope,dispatch,stage,descriptor]=raw.slice(0,7).map(x=>JSON.parse(x)),writer=ScriptApp.getScriptId(),t=cfg?.bindings?.transfer,mail=Session.getEffectiveUser().getEmail(),principal=typeof mail==="string"&&mail.includes("@")?D(C(["WORKSPACE_EFFECTIVE_PRINCIPAL_V1",mail.trim().toLowerCase()])):null;
 const b={scope:"PRIVATE_ISOLATED",approved:true,writerId:writer,rootId:t?.rootId,folderId:t?.folderId,journalFolderId:t?.journalFolderId,maxBytes:t?.maxBytes},current=()=>v6WorkspaceControlsCurrent(p,keys,raw)&&Date.now()<g?.expiresAt&&novelV6WorkspaceLocalPauseCurrent_(p);
 if(!v6WorkspaceW5PrivateBindingCurrent(cfg,writer,b)||!v6WorkspaceW5DispatchScopeValid(S,D,scope)||request.operationSeal!==scope.operationSeal||principal!==scope.principalSha256||!current())return out("WORKSPACE_W5_SETTLEMENT_SCOPE_REQUIRED");
 const lock=LockService.getScriptLock();if(!lock.tryLock(5000))return out("WORKSPACE_W5_SETTLEMENT_BUSY");let held=true;
 try{
  if(!current())return out("WORKSPACE_W5_SETTLEMENT_SCOPE_REQUIRED");
  const budget=NovelV5Budget.create(()=>Date.now(),()=>p.getProperty("NOVEL_V6_WORKSPACE_W5_SETTLEMENT_RETRY"),v=>p.setProperty("NOVEL_V6_WORKSPACE_W5_SETTLEMENT_RETRY",String(v)),{ms:180000,fetch:280,drive:180,blob:140},v6SharedBudget64(p));novelV5ActiveBudget_=budget;
  const priv=novelV6GasPrivateIO_({read:()=>null},{lock:f=>f()},budget);
  if(!priv.checkBinding(b)||!priv.checkBinding({...b,folderId:b.journalFolderId}))return out("WORKSPACE_W5_SETTLEMENT_SCOPE_REQUIRED");
  const storage=novelV5PrivateIO_(b.journalFolderId,writer),store=S.build({...storage,lock:fn=>fn()},"v6_workspace_w5_git_transaction"),read=()=>store.load()?.state.rows[scope.operationSeal]||null,row=read(),auth=v6WorkspaceW5SettlementScope(S,D,scope,g,e,row,dispatch,Date.now(),writer,principal);
  if(!auth||descriptor?.seal!==dispatch.descriptorSeal||stage?.descriptor?.seal!==descriptor.seal||!current())return out("WORKSPACE_W5_SETTLEMENT_PENDING_REVIEW");
  const head=()=>{const x=nsGh_("/git/ref/heads/main");return x?.ref==="refs/heads/main"&&x.object?.type==="commit"?x.object.sha:null;},authority={held:()=>held,runtimeCurrent:current,phaseGrant:()=>g,phaseEvidence:()=>e,phaseGrantCurrent:x=>current()&&C(x)===C(g),now:()=>Date.now(),head};
  const observedMainHead=head();
  if(!/^[a-f0-9]{40}$/.test(observedMainHead||""))return out("WORKSPACE_W5_SETTLEMENT_PENDING_REVIEW");
  const tx=novelV6WorkspaceW5ManifestBoundGitStep_(b,budget,{...authority,settlementHead:observedMainHead},{publishExactCAS:()=>{throw Error("WORKSPACE_W5_SETTLEMENT_NO_SEND");}},auth.plan,auth.expected);
  if(!["WORKSPACE_W5_GIT_READBACK_VERIFIED","WORKSPACE_W5_GIT_ALREADY_VERIFIED"].includes(tx.status)||!current())return out("WORKSPACE_W5_SETTLEMENT_PENDING_REVIEW");
  const final=read(),receipt={kind:"W5_GIT_CAS_READBACK_V1",operationSeal:scope.operationSeal,manifestSha256:auth.plan.manifestSha256,commit:auth.plan.candidateHead,tree:auth.plan.candidateTree,parent:auth.plan.baselineHead,rollbackTree:auth.plan.rollbackTree};
  if(!v6WorkspaceW5SettlementScope(S,D,scope,g,e,final,dispatch,Date.now(),writer,principal)||final.phase!=="VERIFIED"||C(final.receipt)!==C(receipt)||head()!==observedMainHead||!current())return out("WORKSPACE_W5_SETTLEMENT_PENDING_REVIEW");
  const proof={schema:1,kind:"WORKSPACE_W5_OWNER_SETTLEMENT_V1",challenge:request.challenge,operationSeal:scope.operationSeal,scopeSeal:scope.seal,ticketSeal:scope.ticketSeal,writerId:writer,principalSha256:principal,sourceSha256:g.sourceSha256,dispatchSeal:auth.dispatchSeal,pendingSha256:auth.pendingSha256,journalRowSha256:D(C(final)),receipt,observedMainHead,historical:observedMainHead!==receipt.commit,observedAt:Date.now(),gitVerified:true,driveVerified:false,gatePassed:false,releaseAuthorized:false};
  return {...out("WORKSPACE_W5_OWNER_SETTLEMENT_VERIFIED"),gitVerified:true,proof:{...proof,seal:D(C(proof))}};
 }catch(e){return out(e?.v5Deferred?"WORKSPACE_W5_SETTLEMENT_DEFERRED":"WORKSPACE_W5_SETTLEMENT_PENDING_REVIEW");}
 finally{held=false;novelV5ActiveBudget_=null;lock.releaseLock();}
}
// Exact owner-control operation selector. Preparation is separately scoped
// from CLAIM/AUTHORIZE and cannot consume an existing dispatch.
function v6WorkspaceW5PreparationScope(S,D,scope,g,principal,request,now){
 const C=S.canonical,H=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),{seal,...body}=scope||{};
 if(!scope||!["challengeHash,expiresAt,grantSeal,inputScopeSeal,kind,operationSeal,ownerApproved,principalSha256,schema,writerId","challengeHash,dispatchApproved,expiresAt,grantSeal,inputScopeSeal,kind,operationSeal,ownerApproved,principalSha256,schema,writerId"].includes(Object.keys(body).sort().join(","))||Object.hasOwn(body,"dispatchApproved")&&body.dispatchApproved!==true||scope.schema!==1||scope.kind!=="WORKSPACE_W5_OWNER_PREPARATION_SCOPE_V1"||scope.ownerApproved!==true||![seal,scope.challengeHash,scope.grantSeal,scope.inputScopeSeal,scope.operationSeal,scope.principalSha256].every(H)||D(C(body))!==seal||!g||g.phase!=="PRODUCTION_MIGRATION"||g.mode!=="WORKSPACE_PREACTIVATION_PHASE_V1"||g.ownerApproved!==true||g.writerId!==scope.writerId||g.seal!==scope.grantSeal||g.operationSeal!==scope.operationSeal||principal!==scope.principalSha256||!Number.isSafeInteger(now)||!Number.isSafeInteger(scope.expiresAt)||!Number.isSafeInteger(g.expiresAt)||now>=scope.expiresAt||scope.expiresAt>g.expiresAt)return false;
 return !!request&&Object.keys(request).sort().join(",")==="operation,schema,scopeSeal"&&request.schema===1&&request.scopeSeal===seal&&["STAGE","PREPARE"].includes(request.operation);
}
// The owner may explicitly include dispatch approval in the existing
// preparation scope. Derive the exact final scope only after independently
// reading the durable ISSUED ticket; neither approval nor expiry is widened.
function v6WorkspaceW5BindPreparedDispatch(S,D,io,prep,g,principal,inputScope,request){
 const C=S.canonical,H=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),now=io.now(),pin=C([prep,g,inputScope,request]),current=()=>io.current()===true&&C([prep,g,inputScope,request])===pin&&io.now()>=now&&v6WorkspaceW5PreparationScope(S,D,prep,g,principal,request,io.now())&&prep.dispatchApproved===true&&prep.inputScopeSeal===inputScope?.seal&&v6WorkspaceW5InputScope(S,D,inputScope)&&inputScope.writerId===g.writerId&&inputScope.operationSeal===g.operationSeal;
 if(request?.operation!=="PREPARE"||!current())return null;
 const ticket=io.ticket(),prior=io.scope();
 if(!ticket||ticket.state!=="ISSUED"||ticket.kind!=="WORKSPACE_W5_NATIVE_DISPATCH_V1"||ticket.schema!==1||ticket.writerId!==g.writerId||ticket.sourceSha256!==g.sourceSha256||ticket.grantSeal!==g.seal||ticket.evidenceSha256!==g.evidenceSha256||ticket.scopeSeal!==g.scopeSeal||ticket.operationSeal!==g.operationSeal||ticket.challengeHash!==prep.challengeHash||ticket.grantExpiresAt!==g.expiresAt||ticket.claimId!==null||ticket.claimedAt!==null||ticket.claimExpiresAt!==null||![ticket.seal,ticket.descriptorSeal,ticket.pendingSha256,ticket.manifestSha256].every(H)||!Number.isSafeInteger(ticket.issuedAt)||ticket.issuedAt>now||!Number.isSafeInteger(ticket.expiresAt)||ticket.expiresAt<=now||ticket.expiresAt>Math.min(ticket.issuedAt+600000,prep.expiresAt,g.expiresAt))return null;
 const {seal,...tb}=ticket;if(D(C(tb))!==seal)return null;
 const body={schema:1,kind:"WORKSPACE_W5_OWNER_DISPATCH_SCOPE_V1",ownerApproved:true,repository:g.repository,ref:g.ref,writerId:g.writerId,operationSeal:g.operationSeal,grantSeal:g.seal,sourceSha256:g.sourceSha256,principalSha256:principal,ticketSeal:seal,expiresAt:ticket.expiresAt},scope={...body,seal:D(C(body))};
 if(!v6WorkspaceW5DispatchScopeValid(S,D,scope)||!io.validateTicket(ticket,scope)||!current()||C(io.ticket())!==C(ticket)||C(io.scope())!==C(prior)||prior!==null&&C(prior)!==C(scope))return null;
 if(prior===null){io.save(scope);if(!current()||C(io.scope())!==C(scope)||C(io.ticket())!==C(ticket))return null;}
 return {scope,ticket};
}
function v6WorkspaceW5PendingControlPlan(S,D,g,scope,row){
 const C=S.canonical,H=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),G=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x),p=row?.plan;
 if(!g||!scope||!row||!p||!H(g.operationSeal)||g.operationSeal!==scope.operationSeal||g.seal!==scope.grantSeal||g.writerId!==scope.writerId||g.sourceSha256!==scope.sourceSha256||p.repository!==g.repository||p.ref!==g.ref||D(C(p))!==g.operationSeal||row.schema!==1||row.phase!=="PENDING"||row.operationSeal!==g.operationSeal||row.grantSeal!==g.seal||C(Object.keys(row).sort())!==C(["schema","phase","operationSeal","grantSeal","plan"].sort())||p.kind!=="W5_EXACT_GIT_MIGRATION_V1"||p.schema!==1||![p.baselineHead,p.candidateHead,p.originalTree,p.candidateTree,p.rollbackTree].every(G)||p.baselineHead===p.candidateHead||p.originalTree!==p.rollbackTree||p.originalTree===p.candidateTree||!H(p.manifestSha256))return null;
 return {plan:p,expected:{writerId:g.writerId,binding:g.binding,policyPin:g.policyPin,scopeSeal:g.scopeSeal,operationSeal:g.operationSeal,workspaceRootId:g.workspaceRootId,head:p.baselineHead}};
}
// Connect the existing exact private capsule, manifest staging, transaction
// and dispatch to one lock/budget/phase authority. The observer MUST be the
// independently provisioned transport; no caller supplies a plan, Drive ID,
// publisher or grant. This remains internal until the installed observer
// provider can prove every required predecessor and preservation component.
function novelV6WorkspaceOwnerW5Operation_(observer,request){
 const S=NovelV5Store,p=PropertiesService.getScriptProperties(),C=S.canonical,D=s=>Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,s,Utilities.Charset.UTF_8).map(x=>(x&255).toString(16).padStart(2,"0")).join(""),out=status=>({status,overall:"PARTIAL",sourceWrites:0,driveVerified:false,gatePassed:false,releaseAuthorized:false}),writer=ScriptApp.getScriptId(),prepare=["STAGE","PREPARE"].includes(request?.operation);
 if(!v6WorkspaceObserverContractPresent(observer,true)||novelV5ActiveBudget_||!request||!["STAGE","PREPARE","CLAIM","AUTHORIZE"].includes(request.operation))return out("WORKSPACE_W5_OWNER_OBSERVER_REQUIRED");
 const keys=["NOVEL_V6_RUNTIME_CONFIG","NOVEL_V6_WORKSPACE_W5_GRANT","NOVEL_V6_WORKSPACE_W5_EVIDENCE","NOVEL_V6_WORKSPACE_W5_INPUT_SCOPE","NOVEL_V6_WORKSPACE_W5_INPUT_DESCRIPTOR","NOVEL_V6_WORKSPACE_PREACTIVATION_PHASE","NOVEL_V6_GITHUB_TOKEN",prepare?"NOVEL_V6_WORKSPACE_W5_PREPARATION_SCOPE":"NOVEL_V6_WORKSPACE_W5_OWNER_DISPATCH_SCOPE"],raw=v6WorkspaceControlValues(p,keys);
 if(raw.some(x=>!x)||raw[5]!=="PRODUCTION_MIGRATION")return out("WORKSPACE_W5_OWNER_CONTROL_REQUIRED");
 const lock=LockService.getScriptLock();if(!lock.tryLock(5000))return out("WORKSPACE_W5_OWNER_BUSY");let held=true;
 try{
  const [cfg,g,e,inputScope,inputDescriptor]=raw.slice(0,5).map(JSON.parse),scope=JSON.parse(raw[7]),t=cfg?.bindings?.transfer,mail=Session.getEffectiveUser().getEmail(),principal=typeof mail==="string"&&mail.includes("@")?D(C(["WORKSPACE_EFFECTIVE_PRINCIPAL_V1",mail.trim().toLowerCase()])):null;
  const b={scope:"PRIVATE_ISOLATED",approved:true,writerId:writer,rootId:t?.rootId,folderId:t?.folderId,journalFolderId:t?.journalFolderId,maxBytes:t?.maxBytes},current=()=>held&&observer.runtimeCurrent()===true&&v6WorkspaceControlsCurrent(p,keys,raw)&&novelV6WorkspaceLocalPauseCurrent_(p)&&Date.now()<g?.expiresAt&&Date.now()<scope?.expiresAt;
  if(!v6WorkspaceW5PrivateBindingCurrent(cfg,writer,b)||!g||!e||g.writerId!==writer||g.evidenceSha256!==D(C(e))||!current())return out("WORKSPACE_W5_OWNER_CONTROL_REQUIRED");
  if(prepare?!v6WorkspaceW5PreparationScope(S,D,scope,g,principal,request,Date.now())||scope.inputScopeSeal!==inputScope.seal:!v6WorkspaceW5DispatchScopeValid(S,D,scope)||scope.principalSha256!==principal||scope.operationSeal!==g.operationSeal||scope.grantSeal!==g.seal||scope.writerId!==writer||scope.sourceSha256!==g.sourceSha256)return out("WORKSPACE_W5_OWNER_CONTROL_REQUIRED");
  const budget=NovelV5Budget.create(()=>Date.now(),()=>p.getProperty("NOVEL_V6_WORKSPACE_W5_CONTROL_RETRY"),v=>p.setProperty("NOVEL_V6_WORKSPACE_W5_CONTROL_RETRY",String(v)),{ms:180000,fetch:280,drive:180,blob:140},v6SharedBudget64(p));novelV5ActiveBudget_=budget;
  const head=()=>{const r=nsGh_("/git/ref/heads/main");return r?.ref==="refs/heads/main"&&r.object?.type==="commit"&&/^[a-f0-9]{40}$/.test(r.object.sha||"")?r.object.sha:null;},authority=novelV6WorkspacePhaseAuthority_(b,budget,{...observer,held:()=>held,runtimeCurrent:current,head},"PRODUCTION_MIGRATION");
  const priv=novelV6GasPrivateIO_({read:()=>null},{lock:f=>f()},budget);
  if(!priv.checkBinding(b)||!priv.checkBinding({...b,folderId:b.journalFolderId})||!authority.runtimeCurrent())return out("WORKSPACE_W5_OWNER_CONTROL_REQUIRED");
  if(!prepare){
   const store=S.build({...novelV5PrivateIO_(b.journalFolderId,writer),lock:f=>f()},"v6_workspace_w5_git_transaction"),auth=v6WorkspaceW5PendingControlPlan(S,D,g,scope,store.load()?.state.rows[g.operationSeal]);
   if(!auth||!current())return out("WORKSPACE_W5_OWNER_CONTROL_REQUIRED");
   return novelV6WorkspaceW5DispatchRequest_(b,budget,authority,auth.plan,auth.expected,request);
  }
  const input=novelV6WorkspaceReadW5PrivateInput_(b,budget,authority,null,g.operationSeal);
  if(!input||!current())return out("WORKSPACE_W5_PRIVATE_INPUT_REVIEW");
  const plan=input.plan,expected={writerId:writer,binding:g.binding,policyPin:g.policyPin,scopeSeal:g.scopeSeal,operationSeal:g.operationSeal,workspaceRootId:g.workspaceRootId,head:plan.baselineHead};
  if(head()!==plan.baselineHead||e.transition?.baseline?.manifestSha256!==plan.manifestSha256||!v6WorkspacePhaseCurrent(S,authority,"PRODUCTION_MIGRATION",expected)||!current())return out("WORKSPACE_W5_PHASE_REQUIRED");
  if(request.operation==="STAGE")return novelV6WorkspaceStageW5PrivateManifest_(b,budget,authority,plan,g.operationSeal,input.manifestBytes);
  if(scope.dispatchApproved!==true)return novelV6WorkspacePrepareW5NativeDispatch_(b,budget,authority,plan,expected,scope.challengeHash,input.candidateCommitBytes);
  const K="NOVEL_V6_WORKSPACE_W5_NATIVE_DISPATCH",J="NOVEL_V6_WORKSPACE_W5_OWNER_DISPATCH_SCOPE",read=k=>JSON.parse(p.getProperty(k)||"null"),store=S.build({...novelV5PrivateIO_(b.journalFolderId,writer),lock:f=>f()},"v6_workspace_w5_git_transaction");
  // A lost reply may recover the still-ISSUED ticket, never reissue or
  // recreate an already consumed one. Existing different scope is a hold.
  let result=null;
  if(read(K)===null&&read(J)===null)result=novelV6WorkspacePrepareW5NativeDispatch_(b,budget,authority,plan,expected,scope.challengeHash,input.candidateCommitBytes,scope.expiresAt);
  const bound=v6WorkspaceW5BindPreparedDispatch(S,D,{now:()=>Date.now(),current:()=>current()&&authority.runtimeCurrent(),ticket:()=>read(K),scope:()=>read(J),save:v=>{if(!current()||p.getProperty(J)!==null)throw Error("WORKSPACE_W5_DISPATCH_SCOPE_CHANGED");const raw=JSON.stringify(v);p.setProperty(J,raw);if(p.getProperty(J)!==raw)throw Error("WORKSPACE_W5_DISPATCH_SCOPE_READBACK");},validateTicket:(ticket,ds)=>{
   const row=store.load()?.state.rows[g.operationSeal],d=read("NOVEL_V6_WORKSPACE_W5_MANIFEST"),stage=read("NOVEL_V6_WORKSPACE_W5_MANIFEST_STAGE"),auth=v6WorkspaceW5PendingControlPlan(S,D,g,ds,row);
   if(!auth||C(auth.plan)!==C(plan)||ticket.baselineHead!==plan.baselineHead||ticket.candidateHead!==plan.candidateHead||ticket.manifestSha256!==plan.manifestSha256||ticket.pendingSha256!==D(C(row))||!d||ticket.descriptorSeal!==d.seal||!stage||stage.phase!=="VERIFIED"||C(stage.descriptor)!==C(d))return false;
   const report=novelV6WorkspaceReadW5PrivateManifest_(b,budget,authority,plan,g.operationSeal);
   return !!report&&current()&&head()===plan.baselineHead;
  }},scope,g,principal,inputScope,request);
  return bound?{status:"WORKSPACE_W5_DISPATCH_ISSUED",transactionStatus:result?.transactionStatus||"WORKSPACE_W5_PENDING_REVIEW",ticket:bound.ticket,dispatchScope:bound.scope,releaseAuthorized:false,gatePassed:false,driveVerified:false}:result?.ticket?out("WORKSPACE_W5_OWNER_DISPATCH_SCOPE_REVIEW"):result||out("WORKSPACE_W5_OWNER_DISPATCH_SCOPE_REVIEW");
 }catch(err){return out(err?.v5Deferred?"WORKSPACE_W5_OWNER_DEFERRED":"WORKSPACE_W5_OWNER_REVIEW");}
 finally{held=false;novelV5ActiveBudget_=null;lock.releaseLock();}
}
function testV6WorkspaceW5Dispatch(S){
 const C=S.canonical,out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},digest=s=>{let h=2166136261;for(const x of s)h=Math.imul(h^x.charCodeAt(0),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8)},H="a".repeat(64),A="a".repeat(40),B="b".repeat(40),T="c".repeat(40),U="d".repeat(40),secret="b".repeat(64),claimId="c".repeat(64),plan={schema:1,kind:"W5_EXACT_GIT_MIGRATION_V1",repository:"Secileya/Novel",ref:"main",baselineHead:A,candidateHead:B,originalTree:T,candidateTree:U,rollbackTree:T,manifestSha256:H,moves:1,referenceEdits:1},key=digest(C(plan)),expected={writerId:"writer",binding:H,policyPin:H,scopeSeal:H,operationSeal:key,workspaceRootId:"root",head:A};
 function fixture(){
  const workspace={rootId:"root",identityVerified:true,ancestryVerified:true},legacy={mirrorRootId:"old",allWritersEnumerated:true,actualProjectReadback:true,paused:true,inflight:0,stateReadbackVerified:true,sourceBackupVerified:true,triggerStateReadback:true,canResumeAutomatically:false,pendingUnpreserved:0},baseline={gitHead:A,legacyStateSha256:H,manifestSha256:H,rollbackVerified:true},observed={gitHead:A,legacyStateSha256:H,manifestSha256:H,legacyStillStopped:true,fresh:true,activeWriters:0},e={transition:{phase:"PRODUCTION_MIGRATION",workspace,legacy,baseline,observed,authorization:{ownerApproved:true,phase:"PRODUCTION_MIGRATION",rootId:"root"}},receipts:{W4_ISOLATED_CLOUD:H}},body={schema:1,mode:"WORKSPACE_PREACTIVATION_PHASE_V1",phase:"PRODUCTION_MIGRATION",ownerApproved:true,repository:plan.repository,ref:plan.ref,writerId:expected.writerId,binding:H,policyPin:H,scopeSeal:H,operationSeal:key,workspaceRootId:"root",sourceSha256:H,evidenceSha256:digest(C(e)),expiresAt:1000000},g={...body,seal:digest(C(body))},db={schema:1,kind:"WORKSPACE_W5_PRIVATE_MANIFEST_V1",ownerApproved:true,writerId:"writer",folderId:"private",binding:H,grantSeal:g.seal,operationSeal:key,objectId:"manifest",version:"1",bytes:100,sha256:H},d={...db,seal:digest(C(db))},pending={schema:1,phase:"PENDING",operationSeal:key,grantSeal:g.seal,plan};
  const f={g,e,d,pending,now:1000,head:A,live:true,manifest:true,receipt:true,row:null,writes:0};
  const io={digest,now:()=>f.now,head:()=>f.head,held:()=>f.live,runtimeCurrent:()=>f.live,phaseGrant:()=>f.g,phaseEvidence:()=>f.e,phaseGrantCurrent:()=>f.live,pending:()=>f.pending,manifestDescriptor:()=>f.d,verifyManifest:()=>f.manifest,record:()=>f.row,save:x=>{f.writes++;f.row=JSON.parse(JSON.stringify(x));},verifyPreactivationReceipts:()=>f.receipt,inspectPhase:()=>({verified:true,phase:"PRODUCTION_MIGRATION",currentGitHead:A,workspaceRootId:"root",baselineManifestSha256:H,legacyStateSha256:H,rollbackVerified:true,sourceBaselineVerified:true,workspace,legacy,observed}),preactivationState:()=>({releaseSeal:g.seal,writerId:"writer",sourceSha256:H,workspaceRootId:"root",activeWorkspaceWriters:0,legacyStillStopped:true,legacyAllWritersEnumerated:true,legacyInflight:0,legacyPendingUnpreserved:0,legacyAutoResume:false,triggerStateReadbackVerified:true,fresh:true})};
  f.io=io;f.client=()=>createV6WorkspaceW5Dispatch(S,io,plan,expected);f.issue=()=>f.client().issue(digest(secret),()=>true);f.claim=()=>f.client().claim(f.row.seal,secret,claimId);f.auth=()=>f.client().authorize(f.row.seal,secret,claimId);return f;
 }
 const P="WORKSPACE_W5_DISPATCH_";let f=fixture();f.pending=null;ok("no durable W5 pending no ticket",f.issue().status===P+"PREVIOUS_REVIEW"&&f.writes===0);
 f=fixture();ok("issued only after current independent phase and manifest",f.issue().status===P+"ISSUED"&&f.writes===1&&f.row.state==="ISSUED");
 const ticket=f.row.seal;ok("existing ticket cannot be replaced",f.issue().status===P+"PREVIOUS_REVIEW"&&f.writes===1);
 ok("wrong secret or ticket cannot claim",f.client().claim(ticket,"d".repeat(64),claimId).status===P+"CLAIM_REVIEW"&&f.client().claim(H,secret,claimId).status===P+"CLAIM_REVIEW");
 ok("claim persisted before response",f.claim().status===P+"CLAIMED"&&f.row.state==="CLAIMED"&&f.writes===2);
 ok("lost claim response does not permit repeat claim",f.client().claim(ticket,secret,claimId).status===P+"CLAIM_REVIEW"&&f.claim().status===P+"CLAIM_REVIEW"&&f.writes===2);
 const check=f.auth();ok("current claim check bounded and not a release receipt",check.check?.expiresAt===16000&&check.releaseAuthorized===false&&f.writes===3&&f.row.state==="SEND_RESERVED");
 ok("last send permit consumed before response; duplicate permit never issued",f.auth().status===P+"CLAIM_REVIEW"&&f.client().authorize(check.check.claimSeal,secret,claimId).status===P+"CLAIM_REVIEW"&&f.writes===3);
 f=fixture();f.issue();f.claim();f.now=f.row.claimExpiresAt;ok("expired claim never reissued or renewed",f.auth().status===P+"CLAIM_REVIEW"&&f.issue().status===P+"PREVIOUS_REVIEW");
 f=fixture();f.issue();f.receipt=false;ok("W4 receipt revoked after issue blocks claim",f.claim().status===P+"CONTROL_REQUIRED"&&f.writes===1);
 f=fixture();f.issue();f.claim();f.manifest=false;ok("private manifest revocation blocks send check",f.auth().status===P+"CONTROL_REQUIRED");
 f=fixture();f.issue();f.claim();f.head=B;ok("candidate or advanced main forbids send check",f.auth().status===P+"CONTROL_REQUIRED");
 f=fixture();f.issue();f.claim();f.pending={...f.pending,phase:"VERIFIED"};ok("only actual pending permits dispatch",f.auth().status===P+"CLAIM_REVIEW");
 f=fixture();f.issue();f.claim();f.row.claimId=H;ok("tampered durable claim rejected",f.auth().status===P+"CLAIM_REVIEW");
 f=fixture();f.issue();f.now=f.row.expiresAt;ok("expired ticket is held",f.claim().status===P+"CLAIM_REVIEW");
 f=fixture();f.issue();f.claim();f.live=false;ok("runtime revocation fences claim",f.auth().status===P+"CLAIM_REVIEW");
 f=fixture();f.issue();f.claim();const read=f.io.verifyManifest;f.io.verifyManifest=()=>{f.d.version="2";return read();};ok("descriptor changed during verification cannot authorize",f.auth().status===P+"CONTROL_REQUIRED");
 f=fixture();f.issue();const principal=digest("owner"),scopeBody={schema:1,kind:"WORKSPACE_W5_OWNER_DISPATCH_SCOPE_V1",ownerApproved:true,repository:"Secileya/Novel",ref:"main",writerId:"writer",operationSeal:key,grantSeal:f.g.seal,sourceSha256:f.g.sourceSha256,principalSha256:principal,ticketSeal:f.row.seal,expiresAt:f.row.expiresAt},scope={...scopeBody,seal:digest(C(scopeBody))};
 let who=principal,outerCurrent=true,scopeNow=scope;
 const endpoint={digest,scope:()=>scopeNow,now:()=>f.now,held:()=>f.live,runtimeCurrent:()=>outerCurrent&&f.live,writerId:()=>"writer",principalSha256:()=>who,phaseGrant:()=>f.g,phaseGrantCurrent:()=>f.live,dispatch:fence=>createV6WorkspaceW5Dispatch(S,{...f.io,runtimeCurrent:()=>f.live&&fence()},plan,expected)};
 const request={schema:1,scopeSeal:scope.seal,operation:"CLAIM",proofSeal:scope.ticketSeal,challenge:secret,claimId},remote=x=>v6WorkspaceW5DispatchRequest(S,endpoint,x);
 who=digest("foreign");ok("owner request rejects wrong effective principal without mutation",remote(request).status==="WORKSPACE_W5_OWNER_DISPATCH_SCOPE_REVIEW"&&f.writes===1);who=principal;
 ok("owner request forbids extra plan or arbitrary method",remote({...request,plan}).status==="WORKSPACE_W5_OWNER_DISPATCH_SCOPE_REVIEW"&&remote({...request,operation:"ISSUE"}).status==="WORKSPACE_W5_OWNER_DISPATCH_SCOPE_REVIEW"&&f.writes===1);
 const claimed=remote(request);ok("authenticated boundary consumes exact real core claim only once",claimed.status===P+"CLAIMED"&&f.row.state==="CLAIMED"&&f.writes===2&&remote(request).status===P+"CLAIM_REVIEW"&&f.writes===2);
 const ar={...request,operation:"AUTHORIZE",proofSeal:claimed.claim.seal};
 outerCurrent=false;ok("revoked private scope stops authorize",remote(ar).status==="WORKSPACE_W5_OWNER_DISPATCH_SCOPE_REVIEW"&&f.writes===2);outerCurrent=true;
 scopeNow={...scope,ownerApproved:false};ok("tampered installed scope cannot consume permit",remote(ar).status==="WORKSPACE_W5_OWNER_DISPATCH_SCOPE_REVIEW"&&f.writes===2);scopeNow=scope;
 const permit=remote(ar);ok("authenticated boundary uses actual final single-use permit",permit.status===P+"CURRENT"&&f.row.state==="SEND_RESERVED"&&f.writes===3&&permit.gatePassed===false&&remote(ar).status===P+"CLAIM_REVIEW"&&f.writes===3);
 const prepBody={schema:1,kind:"WORKSPACE_W5_OWNER_PREPARATION_SCOPE_V1",ownerApproved:true,writerId:"writer",principalSha256:principal,grantSeal:f.g.seal,operationSeal:key,inputScopeSeal:H,challengeHash:digest(secret),expiresAt:scope.expiresAt},prep={...prepBody,seal:digest(C(prepBody))},pr={schema:1,operation:"STAGE",scopeSeal:prep.seal};
 ok("owner preparation scope pins exact input, principal and existing grant",v6WorkspaceW5PreparationScope(S,digest,prep,f.g,principal,pr,f.now)&&v6WorkspaceW5PreparationScope(S,digest,prep,f.g,principal,{...pr,operation:"PREPARE"},f.now));
 ok("preparation cannot accept arbitrary plan, caller-selected challenge or dispatch operation",!v6WorkspaceW5PreparationScope(S,digest,prep,f.g,principal,{...pr,plan},f.now)&&!v6WorkspaceW5PreparationScope(S,digest,prep,f.g,principal,{...pr,challengeHash:H},f.now)&&!v6WorkspaceW5PreparationScope(S,digest,prep,f.g,principal,{...pr,operation:"CLAIM"},f.now));
 ok("preparation rejects foreign effective principal, changed grant and expiry",!v6WorkspaceW5PreparationScope(S,digest,prep,f.g,H,pr,f.now)&&!v6WorkspaceW5PreparationScope(S,digest,prep,{...f.g,seal:H},principal,pr,f.now)&&!v6WorkspaceW5PreparationScope(S,digest,prep,f.g,principal,pr,prep.expiresAt));
 // Use fresh original fixtures: the preceding RPC test consumed its permit.
 const q=fixture(),ub={schema:1,kind:"W5_PRIVATE_INPUT_UPLOAD_SCOPE_V1",ownerApproved:true,writerId:"writer",rootId:"root",folderId:"private",operationSeal:key,inputSha256:H,inputBytes:100},u={...ub,seal:digest(C(ub))},pb={...prepBody,grantSeal:q.g.seal,inputScopeSeal:u.seal,dispatchApproved:true,expiresAt:5000},pp={...pb,seal:digest(C(pb))},req={schema:1,operation:"PREPARE",scopeSeal:pp.seal};
 let saved=null,saves=0,allow=true;
 const bindIO={now:()=>q.now,current:()=>q.live,ticket:()=>q.row,scope:()=>saved,save:x=>{saved=x;saves++;},validateTicket:()=>allow},bind=(p=pp,r=req)=>v6WorkspaceW5BindPreparedDispatch(S,digest,bindIO,p,q.g,principal,u,r);
 ok("explicit preparation deadline bounds original dispatch ticket",q.client().issue(digest(secret),()=>true,pp.expiresAt).ticket?.expiresAt===pp.expiresAt);
 const bound=bind();ok("approved preparation binds exactly one durable issued ticket without manual scope installation",bound?.scope.ticketSeal===q.row.seal&&bound.scope.expiresAt===pp.expiresAt&&v6WorkspaceW5DispatchScopeValid(S,digest,bound.scope)&&saves===1);
 ok("lost reply recovers existing scope without another dispatch or write",C(bind())===C(bound)&&saves===1&&q.writes===1);
 const {dispatchApproved:unused,...no}=pb,oldPrep={...no,seal:digest(C(no))};ok("old staging approval cannot become dispatch approval",!bind(oldPrep,{...req,scopeSeal:oldPrep.seal})&&saves===1);
 allow=false;ok("actual private ticket validation mandatory",!bind()&&saves===1);allow=true;
 const oldSaved=saved;saved={...saved,expiresAt:4000};ok("foreign prior scope cannot be replaced",!bind()&&saves===1);saved=oldSaved;
 q.claim();ok("claimed ticket cannot be re-exposed as issued",!bind()&&saves===1);
 const pendingAuth=v6WorkspaceW5PendingControlPlan(S,digest,f.g,scope,f.pending);
 ok("dispatch derives plan and expected head from actual matching PENDING journal",C(pendingAuth?.plan)===C(plan)&&C(pendingAuth?.expected)===C(expected));
 ok("dispatch cannot use verified, foreign or modified journal plan",!v6WorkspaceW5PendingControlPlan(S,digest,f.g,scope,{...f.pending,phase:"VERIFIED"})&&!v6WorkspaceW5PendingControlPlan(S,digest,f.g,{...scope,grantSeal:H},f.pending)&&!v6WorkspaceW5PendingControlPlan(S,digest,f.g,scope,{...f.pending,plan:{...plan,candidateHead:T}}));
 const settle=(row=f.pending,d=f.row,who=principal,at=f.now)=>v6WorkspaceW5SettlementScope(S,digest,{...scopeBody,seal:digest(C(scopeBody))},f.g,f.e,row,d,at,"writer",who);
 ok("settlement waits until consumed permit expires",!settle());
 f.now=permit.check.expiresAt;
 ok("exact consumed ticket and durable pending permit private readback",settle()?.plan.candidateHead===B);
 ok("foreign owner or changed pending cannot settle",!settle(f.pending,f.row,H)&&!settle({...f.pending,grantSeal:H}));
 ok("tampered dispatch cannot settle",!settle(f.pending,{...f.row,state:"CLAIMED"}));
 ok("settlement after ticket expiry still requires original phase grant",!!settle(f.pending,f.row,principal,scopeBody.expiresAt+1)&&!settle(f.pending,f.row,principal,f.g.expiresAt));


 return out;
}
function testV6WorkspaceW5GitStep(S){
 const C=S.canonical,out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},digest=s=>{let h=2166136261;for(const x of s)h=Math.imul(h^x.charCodeAt(0),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8)},H="a".repeat(64),A="a".repeat(40),B="b".repeat(40),T="c".repeat(40),U="d".repeat(40);
 const plan={schema:1,kind:"W5_EXACT_GIT_MIGRATION_V1",repository:"Secileya/Novel",ref:"main",baselineHead:A,candidateHead:B,originalTree:T,candidateTree:U,rollbackTree:T,manifestSha256:H,moves:275,referenceEdits:138},key=digest(C(plan)),expected={writerId:"writer",binding:H,policyPin:H,scopeSeal:H,operationSeal:key,workspaceRootId:"root",head:A};
 function fixture(){
  const workspace={rootId:"root",identityVerified:true,ancestryVerified:true},legacy={mirrorRootId:"old",allWritersEnumerated:true,actualProjectReadback:true,paused:true,inflight:0,stateReadbackVerified:true,sourceBackupVerified:true,triggerStateReadback:true,canResumeAutomatically:false,pendingUnpreserved:0},baseline={gitHead:A,legacyStateSha256:H,manifestSha256:H,rollbackVerified:true},observed={gitHead:A,legacyStateSha256:H,manifestSha256:H,legacyStillStopped:true,fresh:true,activeWriters:0};
  const e={transition:{phase:"PRODUCTION_MIGRATION",workspace,legacy,baseline,observed,authorization:{ownerApproved:true,phase:"PRODUCTION_MIGRATION",rootId:"root"}},receipts:{W4_ISOLATED_CLOUD:H}},body={schema:1,mode:"WORKSPACE_PREACTIVATION_PHASE_V1",phase:"PRODUCTION_MIGRATION",ownerApproved:true,repository:"Secileya/Novel",ref:"main",writerId:"writer",binding:H,policyPin:H,scopeSeal:H,operationSeal:key,workspaceRootId:"root",sourceSha256:H,evidenceSha256:digest(C(e)),expiresAt:100000},g={...body,seal:digest(C(body))};
  const f={active:true,held:false,head:A,proof:true,readback:true,pushes:0,lose:false,race:false,heads:new Map(),objects:new Map(),seq:0},storage={digest,head:k=>f.heads.get(k)||null,setHead:(k,v)=>f.heads.set(k,v),put:(k,v)=>{const id="w5obj"+(++f.seq);f.objects.set(id,v);return id;},get:k=>f.objects.get(k)};
  const io={storage,digest,lock:fn=>{if(f.held)throw Error("nested");f.held=true;try{return fn();}finally{f.held=false;}},held:()=>f.held,runtimeCurrent:()=>f.active,now:()=>1000,head:()=>f.head,phaseGrant:()=>g,phaseEvidence:()=>e,phaseGrantCurrent:()=>f.active,verifyPreactivationReceipts:()=>true,inspectPhase:()=>({verified:true,phase:"PRODUCTION_MIGRATION",currentGitHead:A,workspaceRootId:"root",baselineManifestSha256:H,legacyStateSha256:H,rollbackVerified:true,sourceBaselineVerified:true,workspace,legacy,observed}),preactivationState:()=>({releaseSeal:g.seal,writerId:"writer",sourceSha256:H,workspaceRootId:"root",activeWorkspaceWriters:0,legacyStillStopped:true,legacyAllWritersEnumerated:true,legacyInflight:0,legacyPendingUnpreserved:0,legacyAutoResume:false,triggerStateReadbackVerified:true,fresh:true}),verifyCandidate:()=>({...plan,verified:f.proof,parent:A,parentCount:1,immutableMovesVerified:true,exactScopeVerified:true,manifestExactVerified:true}),verifyPublished:()=>({verified:f.readback,manifestExactVerified:true,commit:B,tree:U,parent:A,parentCount:1}),publishExactCAS:(old,next,k,guard)=>{if(!guard()||old!==A||next!==B||k!==key)throw Error("guard");f.pushes++;if(f.race){f.head="e".repeat(40);throw Error("CAS");}f.head=next;if(f.lose)throw Error("lost");}};
  f.run=(p=plan,x=expected)=>runV6WorkspaceW5GitStep(S,io,p,x);f.io=io;return f;
 }
 let f=fixture(),first=f.run(),second=f.run();ok("sealed full migration transaction records actual readback",first.status==="WORKSPACE_W5_GIT_READBACK_VERIFIED"&&second.status==="WORKSPACE_W5_GIT_ALREADY_VERIFIED"&&f.pushes===1);
 f=fixture();f.lose=true;ok("lost send remains durable pending",f.run().status==="WORKSPACE_W5_PENDING_REVIEW"&&f.pushes===1);ok("exact candidate recovered without resending",f.run().status==="WORKSPACE_W5_GIT_READBACK_VERIFIED"&&f.pushes===1);
 f=fixture();f.race=true;ok("CAS conflict keeps other head and pending",f.run().status==="WORKSPACE_W5_PENDING_REVIEW"&&f.head==="e".repeat(40)&&f.run().status==="WORKSPACE_W5_PENDING_REVIEW"&&f.pushes===1);
 f=fixture();f.lose=true;f.run();f.head="e".repeat(40);f.io.settlementHead=f.head;
 const candidateProof=f.io.verifyCandidate,publishedProof=f.io.verifyPublished;
 f.io.verifyCandidate=()=>({...candidateProof(),observedMainHead:f.head,historical:true});
 f.io.verifyPublished=()=>({...publishedProof(),observedMainHead:f.head,historical:true});
 ok("existing consumed transaction may settle at independently proven later head without resending",f.run().status==="WORKSPACE_W5_GIT_READBACK_VERIFIED"&&f.run().status==="WORKSPACE_W5_GIT_ALREADY_VERIFIED"&&f.pushes===1);
 f=fixture();f.io.settlementHead=B;f.head=B;ok("settlement cannot create a fresh transaction",f.run().status==="WORKSPACE_W5_PENDING_REVIEW"&&f.pushes===0&&!f.heads.size);
 f=fixture();f.readback=false;ok("provider response alone not a receipt",f.run().status==="WORKSPACE_W5_PENDING_REVIEW"&&f.pushes===1&&f.run().status==="WORKSPACE_W5_PENDING_REVIEW");
 f=fixture();f.active=false;ok("no phase authority no intent or send",f.run().status==="WORKSPACE_W5_CONTROL_REQUIRED"&&f.pushes===0&&!f.heads.size);
 f=fixture();f.proof=false;ok("unverified candidate tree never sent",f.run().status==="WORKSPACE_W5_CANDIDATE_REVIEW"&&f.pushes===0);
 f=fixture();ok("changed migration scope cannot inherit grant",f.run({...plan,moves:274}).status==="WORKSPACE_W5_PLAN_SCOPE_REQUIRED"&&f.pushes===0);
 f=fixture();f.io.verifyPreactivationReceipts=()=>false;ok("W4 predecessor evidence required before mutation",f.run().status==="WORKSPACE_W5_PHASE_REQUIRED"&&f.pushes===0&&!f.heads.size);
 return out.concat(testV6WorkspaceW5ManifestInput(S));
}


// Independently verify the immutable Git half of the W5 migration receipt.
// A Git proof alone is NOT W5_MIGRATION_READBACK: Drive identity, original
// preservation and the full two-sided receipt still need their own inspector.
// Settlement is historical proof of the exact consumed migration, not
// proof that the current author tree still equals the migration tree.
// Only the explicitly pinned read-only owner settlement may use this path.
// Ref movement, merge ancestry, a missing commit or a deep chain holds.
function v6WorkspaceW5SettlementAncestry(io,observed,candidate){
 const G=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x);
 if(!G(observed)||!G(candidate)||io.current()!==true)return false;
 let sha=observed;const seen=new Set();
 for(let depth=0;depth<=32;depth++){
  if(io.current()!==true||seen.has(sha))return false;
  if(sha===candidate)return true;
  if(depth===32)return false;
  seen.add(sha);
  const row=io.get("/git/commits/"+sha);
  if(row?.sha!==sha||!Array.isArray(row.parents)||row.parents.length!==1||!G(row.parents[0]?.sha))return false;
  sha=row.parents[0].sha;
 }
 return false;
}
function v6WorkspaceInspectW5GitReadback(S,io,plan,operationSeal){
 const C=S.canonical,H=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),G=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x),fields=["baselineHead","candidateHead","candidateTree","kind","manifestSha256","moves","originalTree","referenceEdits","ref","repository","rollbackTree","schema"];
 if(!plan||C(Object.keys(plan).sort())!==C(fields.slice().sort())||plan.schema!==1||plan.kind!=="W5_EXACT_GIT_MIGRATION_V1"||plan.repository!=="Secileya/Novel"||plan.ref!=="main"||
 ![plan.baselineHead,plan.candidateHead,plan.originalTree,plan.candidateTree,plan.rollbackTree].every(G)||plan.baselineHead===plan.candidateHead||plan.originalTree===plan.candidateTree||plan.originalTree!==plan.rollbackTree||!H(plan.manifestSha256)||!Number.isSafeInteger(plan.moves)||plan.moves<1||!Number.isSafeInteger(plan.referenceEdits)||plan.referenceEdits<0||!H(operationSeal)||io.digest(C(plan))!==operationSeal||io.current()!==true)return null;
 const head=()=>{const r=io.get("/git/ref/heads/main");return r?.ref==="refs/heads/main"&&r.object?.type==="commit"&&G(r.object.sha)?r.object.sha:null;};
 function commit(sha,tree){const r=io.get("/git/commits/"+sha);return r?.sha===sha&&r.tree?.sha===tree&&Array.isArray(r.parents)&&r.parents.every(p=>G(p?.sha))?r:null;}
 // Exact tree identity is provider-addressed; also demand the entire
 // recursive tree (not a truncated response or missing path metadata).
 function readTree(sha){
  const r=io.get("/git/trees/"+sha+"?recursive=1");
  if(r?.sha!==sha||r.truncated!==false||!Array.isArray(r.tree)||r.tree.length>100000)return null;
  const m=new Map(),paths=new Set();
  for(const e of r.tree){
   if(!e||typeof e.path!=="string"||!e.path||e.path.split("/").some(p=>!p||p==="."||p===".."||/[\\\x00-\x1f\x7f]/.test(p))||paths.has(e.path)||!G(e.sha))return null;
   paths.add(e.path);
   if(e.type==="tree"){if(e.mode!=="040000")return null;continue;}
   if(e.type!=="blob"||!["100644","100755","120000"].includes(e.mode)||!Number.isSafeInteger(e.size)||e.size<0)return null;
   m.set(e.path,[e.mode,e.sha,e.size]);
  }return m;
 }
 const observed=io.settlementHead??plan.candidateHead;
 if(head()!==observed||!v6WorkspaceW5SettlementAncestry(io,observed,plan.candidateHead))return null;
 const base=commit(plan.baselineHead,plan.originalTree),candidate=commit(plan.candidateHead,plan.candidateTree);
 if(!base||!candidate||candidate.parents.length!==1||candidate.parents[0].sha!==plan.baselineHead)return null;
 const before=readTree(plan.originalTree),after=readTree(plan.candidateTree);
 if(!before||!after||before.size!==after.size)return null;
 // Recompute the exact two archive namespaces rather than trusting a count.
 const changed=[],moved=[];
 for(const [p,v] of before){
  const q=after.get(p);
  if(q&&C(q)===C(v))continue;
  if(q){if(v[0]!=="100644"||q[0]!=="100644"||p.startsWith("archive/")||p.includes("/Drive原生來源封存/")||p.includes("/核驗清冊/")||p.includes("/同步維護原件/")||p.includes("/99_原文匯出/")||p.includes("/04_Gemini_01總檔五冊_2026-11-07/")||p.includes("/衍生閱讀/")||p.includes("/05_Gemini_最新版閱讀分卷/"))return null;changed.push(p);continue;}
  if(!p.startsWith("小說/")||!["100644","100755"].includes(v[0]))return null;
  const dest=p.includes("/Drive原生來源封存/")?"archive/novel-source-preservation/"+p.slice("小說/".length):p.startsWith("小說/00_總索引與交接/Drive回補與圖像核驗/")&&/\/(?:同步維護原件|核驗清冊)\//.test(p)?"archive/novel-sync-evidence/"+p.slice("小說/".length):null;
  if(!dest||before.has(dest)||!after.has(dest)||C(after.get(dest))!==C(v))return null;
  moved.push(dest);
 }
 const additions=[...after.keys()].filter(p=>!before.has(p));
 if(moved.length!==plan.moves||C(additions.sort())!==C(moved.sort())||changed.length>plan.referenceEdits||head()!==observed||io.current()!==true)return null;
 const body={kind:"W5_GIT_PROVIDER_READBACK_COMPONENT_V1",...(io.settlementHead!=null?{observedMainHead:observed,historical:observed!==plan.candidateHead}:{}),operationSeal,manifestSha256:plan.manifestSha256,commit:plan.candidateHead,tree:plan.candidateTree,parent:plan.baselineHead,rollbackTree:plan.originalTree,files:after.size,moves:moved.length,changedDocuments:changed.length};
 return {...body,sha256:io.digest(C(body)),verified:true,parentCount:1,driveVerified:false,gatePassed:false,releaseAuthorized:false};
}
// Independently prove the *exact* approved dry-run manifest against both
// provider-addressed trees. A count of changed navigation files is not
// proof of the approved edits. This is read-only; it cannot grant W5.
// Reconstruct Git's raw binary tree objects from a complete flattened
// blob map. Sort by UTF-8 bytes, with a virtual slash for directory names,
// not JS locale or UTF-16 order. Verify the original root too: omitted
// empty trees, unsupported modes or lossy names must hold the proof.
function v6WorkspaceW5GitTreeOid(io,rows){
 const H=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x),root=new Map(),byte=x=>Number.isInteger(x)&&x>=-128&&x<=255,signed=x=>(x&255)>127?(x&255)-256:x&255;
 if(!(rows instanceof Map)||rows.size>100000||typeof io.gitObject!=="function"||typeof io.encode!=="function"||typeof io.decode!=="function")return null;
 for(const [p,r] of rows){
  if(typeof p!=="string"||!r||!H(r.sha)||!["100644","100755","120000"].includes(r.mode))return null;
  const names=p.split("/");if(names.length>256||names.some(n=>!n||n==="."||n===".."||/[\\\x00-\x1f\x7f]/.test(n)))return null;
  let node=root;
  for(let i=0;i<names.length;i++){const n=names[i],last=i===names.length-1,old=node.get(n);
   if(last){if(old!==undefined)return null;node.set(n,{sha:r.sha,mode:r.mode});}
   else{if(old===undefined)node.set(n,new Map());else if(!(old instanceof Map))return null;node=node.get(n);}
  }
 }
 function hash(node){
  if(io.current()!==true)return null;
  const entries=[];
  for(const [name,value] of node){
   const dir=value instanceof Map,sha=dir?hash(value):value.sha,mode=dir?"40000":value.mode,nb=io.encode(name);
   if(!H(sha)||!Array.isArray(nb)||!nb.length||nb.some(x=>!byte(x)||(x&255)===0)||io.decode(nb)!==name)return null;
   const sort=nb.map(x=>x&255);if(dir)sort.push(47);
   entries.push({mode,nb,sha,sort});
  }
  entries.sort((a,b)=>{for(let i=0;i<Math.min(a.sort.length,b.sort.length);i++)if(a.sort[i]!==b.sort[i])return a.sort[i]-b.sort[i];return a.sort.length-b.sort.length;});
  const raw=[];for(const e of entries){for(const b of io.encode(e.mode+" "))raw.push(signed(b));for(const b of e.nb)raw.push(signed(b));raw.push(0);for(let i=0;i<40;i+=2)raw.push(signed(parseInt(e.sha.slice(i,i+2),16)));}
  const sha=io.gitObject("tree",raw);return H(sha)?sha:null;
 }
 return hash(root);
}
function v6WorkspaceW5UnpublishedCommit(io,plan,bytes){
 if(!Array.isArray(bytes)||!bytes.length||bytes.length>65536||bytes.some(x=>!Number.isInteger(x)||x< -128||x>255)||typeof io.gitObject!=="function"||io.gitObject("commit",bytes)!==plan.candidateHead)return false;
 const text=io.decode(bytes),encoded=io.encode(text);
 if(typeof text!=="string"||!Array.isArray(encoded)||encoded.length!==bytes.length||encoded.some((x,i)=>(x&255)!==(bytes[i]&255)))return false;
 const end=text.indexOf("\n\n");if(end<0)return false;
 const headers=text.slice(0,end).split("\n");
 // The capsule generator uses unsigned, single-parent commit-tree.
 // Unsupported headers are held, not silently interpreted.
 return headers.length===4&&headers[0]==="tree "+plan.candidateTree&&headers[1]==="parent "+plan.baselineHead&&/^author [^\n]+ <[^\n]+> \d+ [+-]\d{4}$/.test(headers[2])&&/^committer [^\n]+ <[^\n]+> \d+ [+-]\d{4}$/.test(headers[3]);
}
function v6WorkspaceW5ExactManifestProof(S,io,plan,operationSeal,report,published){
 const C=S.canonical,H=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),G=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x),eq=(a,b)=>C(a)===C(b),pathOK=x=>typeof x==="string"&&x.length>0&&x.split("/").every(k=>k&&k!=="."&&k!==".."&&!/[\\\x00-\x1f\x7f]/.test(k));
 if(!plan||!report||report.schema!==2||report.ref!==plan.baselineHead||report.plan?.applyAllowed!==false||report.manifest?.applyAllowed!==false||report.scan?.mode!=="FULL"||!Array.isArray(report.scan.skipped)||report.scan.skipped.length||report.scan.documentsAudited!==report.scan.textCandidates||!Array.isArray(report.plan.holds)||report.plan.holds.length||!Array.isArray(report.plan.collisions)||report.plan.collisions.length||!Array.isArray(report.plan.moves)||!Array.isArray(report.manifest.moves)||!Array.isArray(report.review?.patches)||!H(plan.manifestSha256)||io.digest(JSON.stringify(report))!==plan.manifestSha256||io.digest(C(plan))!==operationSeal||io.current()!==true)return null;
 if(plan.repository!=="Secileya/Novel"||plan.ref!=="main"||plan.kind!=="W5_EXACT_GIT_MIGRATION_V1"||plan.schema!==1||![plan.baselineHead,plan.candidateHead,plan.originalTree,plan.candidateTree,plan.rollbackTree].every(G)||plan.rollbackTree!==plan.originalTree||plan.candidateTree===plan.originalTree||!Number.isSafeInteger(plan.moves)||plan.moves<1||!Number.isSafeInteger(plan.referenceEdits)||plan.referenceEdits<0)return null;
 const head=()=>{const r=io.get("/git/ref/heads/main");return r?.ref==="refs/heads/main"&&r.object?.type==="commit"?r.object.sha:null;},want=published===true?(io.settlementHead??plan.candidateHead):plan.baselineHead;
 if(head()!==want||published===true&&!v6WorkspaceW5SettlementAncestry(io,want,plan.candidateHead))return null;
 const unpublished=published!==true&&io.candidateCommitBytes!==undefined&&io.candidateCommitBytes!==null;
 const base=io.get("/git/commits/"+plan.baselineHead);
 if(base?.sha!==plan.baselineHead||base.tree?.sha!==plan.originalTree)return null;
 if(unpublished){if(!v6WorkspaceW5UnpublishedCommit(io,plan,io.candidateCommitBytes))return null;}
 else{const next=io.get("/git/commits/"+plan.candidateHead);if(next?.sha!==plan.candidateHead||next.tree?.sha!==plan.candidateTree||!Array.isArray(next.parents)||next.parents.length!==1||next.parents[0].sha!==plan.baselineHead)return null;}
 function tree(sha){
  const r=io.get("/git/trees/"+sha+"?recursive=1");if(r?.sha!==sha||r.truncated!==false||!Array.isArray(r.tree)||r.tree.length>100000)return null;
  const m=new Map(),seen=new Set();for(const e of r.tree){if(!pathOK(e.path)||seen.has(e.path)||!G(e.sha))return null;seen.add(e.path);
   if(e.type==="tree"){if(e.mode!=="040000")return null;continue;}
   if(e.type!=="blob"||!["100644","100755","120000"].includes(e.mode)||!Number.isSafeInteger(e.size)||e.size<0)return null;
   m.set(e.path,{mode:e.mode,sha:e.sha,size:e.size});
  }return m;
 }
 const before=tree(plan.originalTree),after=unpublished?null:tree(plan.candidateTree);
 if(!before||before.size!==report.files||!unpublished&&(!after||after.size!==before.size)||unpublished&&v6WorkspaceW5GitTreeOid(io,before)!==plan.originalTree)return null;
 const expected=new Map(before),moves=[],archive=p=>p.startsWith("小說/")&&p.includes("/Drive原生來源封存/")?["SOURCE_ARCHIVE","archive/novel-source-preservation/"]:p.startsWith("小說/00_總索引與交接/Drive回補與圖像核驗/")&&/\/(?:同步維護原件|核驗清冊)\//.test(p)?["SYNC_EVIDENCE","archive/novel-sync-evidence/"]:null;
 for(const [from,r] of before){const a=archive(from);if(!a)continue;if(!["100644","100755"].includes(r.mode))return null;
  const to=a[1]+from.slice("小說/".length);if(before.has(to)||expected.has(to))return null;
  const m={from,to,sha:r.sha,size:r.size,kind:a[0],action:"PROPOSE_MOVE_PRESERVE_BYTES"};moves.push(m);expected.delete(from);expected.set(to,r);
 }
 const sort=a=>a.slice().sort((x,y)=>x.from<y.from?-1:x.from>y.from?1:0);
 const manifest=moves.map(m=>({...m,mode:before.get(m.from).mode,rollback:{from:m.to,to:m.from,expectedOriginalBlob:m.sha,mode:before.get(m.from).mode},requiresTargetAbsent:true,immutableBytes:true}));
 if(moves.length!==plan.moves||!eq(sort(moves),sort(report.plan.moves))||!eq(sort(manifest),sort(report.manifest.moves)))return null;
 let edits=0,documents=0;const patched=new Set(),originalLineCounts=new Map();
 for(const p of report.review.patches){
  if(!p||!Array.isArray(p.edits))return null;if(!p.edits.length)continue;
  const r=before.get(p.path),prefix="小說/00_總索引與交接/Drive回補與圖像核驗/";
  if(!r||r.mode!=="100644"||r.sha!==p.sha||p.applyAllowed!==false||p.sourceAfter!==p.path||patched.has(p.path)||!eq(expected.get(p.path),r)||p.path.startsWith("archive/")||p.path.startsWith(prefix)&&![prefix+"README.md",prefix+"TODO.md"].includes(p.path)||/\/(?:04_Gemini_01總檔五冊_2026-11-07|99_原文匯出|05_Gemini_最新版閱讀分卷|衍生閱讀|Drive原生來源封存|核驗清冊|同步維護原件)\//.test(p.path)||/\.(?:js|cjs|mjs|gs|py|ya?ml|toml|jsonl?|sh|ps1|xml)$/i.test(p.path)||!io.current())return null;
  const bytes=io.readBlob(r.sha);
  if(!Array.isArray(bytes)||bytes.length!==r.size||io.gitBlob(bytes)!==r.sha||io.digestBytes(bytes)!==p.beforeDigest)return null;
  const original=io.decode(bytes);if(typeof original!=="string"||!eq(io.encode(original).map(x=>x&255),bytes.map(x=>x&255)))return null;
  let last=0;
  for(const e of p.edits){
   if(!Number.isSafeInteger(e.start)||!Number.isSafeInteger(e.end)||e.start<last||e.end<=e.start||e.end>original.length||typeof e.before!=="string"||typeof e.after!=="string"||original.slice(e.start,e.end)!==e.before||!["REWRITE_PROPOSED","EXACT_ROOT_REPAIR_PROPOSED","HISTORICAL_TARGET_PIN_PROPOSED","ORIGINAL_LINE_PIN_PROPOSED"].includes(e.reason))return null;last=e.end;
   // The planner may pin only the early-family original index's existing
   // relative line links. Prove independently against the immutable baseline
   // blob and exact original link span; never accept a caller's line count.
   if(e.reason==="ORIGINAL_LINE_PIN_PROPOSED"){
    const root="小說/家庭總檔/03_互動文案/99_絲蒂莉雅與薇絲莉雅早期文案回收_2026-08/",h=e.originalLineTarget;
    if(p.path!==root+"00_原件及版本索引.md"||!h||!eq(Object.keys(h).sort(),["blob","first","last","lines","path","pin"])||h.pin!==plan.baselineHead||!pathOK(h.path)||!h.path.startsWith(root)||h.path.slice(root.length).includes("/")||!h.path.endsWith(".txt")||!G(h.blob)||!Number.isSafeInteger(h.first)||!Number.isSafeInteger(h.last)||!Number.isSafeInteger(h.lines)||h.first<1||h.last<h.first||h.lines<h.last||original.slice(e.start-2,e.start)!=="]("||original[e.end]!==")")return null;
    const src=e.before,angle=src.startsWith("<")&&src.endsWith(">"),bare=angle?src.slice(1,-1):src,m=/^((?:\.\/)?[^\/#?]+)#L([1-9]\d*)-L([1-9]\d*)$/.exec(bare);
    if(!m||/%2f|%5c|%00/i.test(m[1])||Number(m[2])!==h.first||Number(m[3])!==h.last)return null;
    let name;try{name=decodeURIComponent(m[1].replace(/^\.\//,""));}catch(_){return null;}
    if(root+name!==h.path)return null;
    const prior=original.slice(0,e.start),lineEnd=original.indexOf("\n",e.end),line=original.slice(prior.lastIndexOf("\n")+1,lineEnd<0?original.length:lineEnd);
    if(/^\s{4}|^\t/.test(line)||line.includes("\x60")||line.includes("<!--")||prior.lastIndexOf("<!--")>prior.lastIndexOf("-->")||!io.current())return null;
    const target=before.get(h.path);if(!target||target.mode!=="100644"||target.sha!==h.blob||!eq(expected.get(h.path),target))return null;
    if(!originalLineCounts.has(h.blob)){
     const raw=io.readBlob(h.blob);if(!Array.isArray(raw)||raw.length!==target.size||io.gitBlob(raw)!==h.blob)return null;
     const plain=io.decode(raw);if(typeof plain!=="string"||!eq(io.encode(plain).map(x=>x&255),raw.map(x=>x&255)))return null;
     originalLineCounts.set(h.blob,plain.split(/\r?\n/).length-(plain.endsWith("\n")?1:0));
    }
    if(originalLineCounts.get(h.blob)!==h.lines)return null;
    const url="https://github.com/Secileya/Novel/blob/"+h.pin+"/"+h.path.split("/").map(x=>encodeURIComponent(x).replace(/[!\x27()*]/g,c=>"%"+c.charCodeAt(0).toString(16).toUpperCase())).join("/")+"#L"+h.first+"-L"+h.last;
    if(e.after!==(angle?"<"+url+">":url))return null;
   }
   // Historical links are pinned to the exact approved report. The
   // independent local planner additionally verifies the removal ancestry.
   if(e.reason==="HISTORICAL_TARGET_PIN_PROPOSED"){
    const h=e.historicalTarget;if(!h||!G(h.pin)||!G(h.removalCommit)||!G(h.blob)||!pathOK(h.path)||before.has(h.path))return null;
    const url="https://github.com/Secileya/Novel/blob/"+h.pin+"/"+h.path.split("/").map(x=>encodeURIComponent(x).replace(/[!\x27()*]/g,c=>"%"+c.charCodeAt(0).toString(16).toUpperCase())).join("/");
    if(e.after!==url&&e.after!=="<"+url+">")return null;
   }
  }
  let revised=original;for(const e of p.edits.slice().reverse())revised=revised.slice(0,e.start)+e.after+revised.slice(e.end);
  const b=io.encode(revised),sha=io.gitBlob(b);if(!Array.isArray(b)||!G(sha)||io.digestBytes(b)!==p.afterDigest)return null;
  expected.set(p.path,{mode:r.mode,sha,size:b.length});patched.add(p.path);documents++;edits+=p.edits.length;
 }
 if(edits!==plan.referenceEdits||expected.size!==before.size||(!unpublished&&(expected.size!==after.size||[...expected].some(([k,r])=>!eq(after.get(k),r))))||(unpublished&&v6WorkspaceW5GitTreeOid(io,expected)!==plan.candidateTree)||head()!==want||io.current()!==true)return null;
 return {...plan,...(published===true&&io.settlementHead!=null?{observedMainHead:want,historical:want!==plan.candidateHead}:{}),verified:true,parent:plan.baselineHead,parentCount:1,immutableMovesVerified:true,exactScopeVerified:true,manifestExactVerified:true,commit:plan.candidateHead,tree:plan.candidateTree,files:expected.size,changedDocuments:documents,driveVerified:false,gatePassed:false,releaseAuthorized:false};
}
function novelV6WorkspaceW5ExactManifestProof_(plan,operationSeal,report,current,published,candidateCommitBytes=null,settlementHead=null){
 const digest=s=>Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,s,Utilities.Charset.UTF_8).map(x=>(x&255).toString(16).padStart(2,"0")).join(""),hex=x=>x.map(v=>(v&255).toString(16).padStart(2,"0")).join(""),encode=s=>Utilities.newBlob(s,"text/plain").getBytes();
 try{return v6WorkspaceW5ExactManifestProof(NovelV5Store,{digest,current,get:nsGh_,readBlob:k=>{const r=nsGh_("/git/blobs/"+k);if(r.sha!==k||r.encoding!=="base64"||typeof r.content!=="string")throw Error("WORKSPACE_W5_BLOB");return Utilities.base64Decode(r.content.replace(/\s/g,""));},decode:v6StrictUtf8,encode,candidateCommitBytes,settlementHead,digestBytes:b=>hex(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,b)),gitBlob:b=>hex(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_1,encode("blob "+b.length+"\0").concat(b))),gitObject:(type,b)=>hex(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_1,encode(type+" "+b.length+"\0").concat(b)))},plan,operationSeal,report,published);}catch(e){if(e?.v5Deferred)throw e;return null;}
}

// Read the exact approved execution manifest from the existing owner-only
// private storage. Do not accept a document title, arbitrary URL, stale
// revision, mutable upload or a caller's unverified manifest.
function v6WorkspaceReadW5PrivateManifest(S,io,b,descriptor,plan,operationSeal){
 const C=S.canonical,H=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),g=io.phaseGrant?.(),e=io.phaseEvidence?.();
 if(!g||!e||!descriptor||!plan||!H(operationSeal)||io.digest(C(plan))!==operationSeal||g.phase!=="PRODUCTION_MIGRATION"||g.mode!=="WORKSPACE_PREACTIVATION_PHASE_V1"||g.ownerApproved!==true||g.repository!==plan.repository||g.ref!==plan.ref||g.writerId!==b.writerId||g.operationSeal!==operationSeal||e.transition?.baseline?.manifestSha256!==plan.manifestSha256||g.evidenceSha256!==io.digest(C(e))||!Number.isSafeInteger(g.expiresAt)||g.expiresAt<=io.now())return null;
 const {seal,...body}=g;if(!H(seal)||io.digest(C(body))!==seal)return null;
 const d=descriptor,{seal:ds,...db}=d;
 if(Object.keys(db).sort().join(",")!=="binding,bytes,folderId,grantSeal,kind,objectId,operationSeal,ownerApproved,schema,sha256,version,writerId"||d.schema!==1||d.kind!=="WORKSPACE_W5_PRIVATE_MANIFEST_V1"||d.ownerApproved!==true||d.writerId!==b.writerId||d.folderId!==b.folderId||d.binding!==g.binding||d.grantSeal!==seal||d.operationSeal!==operationSeal||!id(d.objectId)||![b.writerId,b.rootId,b.folderId].every(id)||new Set([b.rootId,b.folderId,d.objectId]).size!==3||b.scope!=="PRIVATE_ISOLATED"||b.approved!==true||!H(ds)||io.digest(C(db))!==ds||d.sha256!==plan.manifestSha256||!H(d.sha256)||typeof d.version!=="string"||!/^\d{1,40}$/.test(d.version)||!Number.isSafeInteger(d.bytes)||d.bytes<1||d.bytes>Math.min(4*1024*1024,b.maxBytes))return null;
 const grantPin=C(g),evidencePin=C(e),descriptorPin=C(d),bindingPin=C(b),planPin=C(plan),started=io.now();
 const current=()=>{const now=io.now();return io.held()===true&&io.current()===true&&io.phaseGrantCurrent(g)===true&&C(io.phaseGrant())===grantPin&&C(io.phaseEvidence())===evidencePin&&C(d)===descriptorPin&&C(b)===bindingPin&&C(plan)===planPin&&io.descriptorCurrent(d)===true&&Number.isSafeInteger(started)&&Number.isSafeInteger(now)&&now>=started&&now<g.expiresAt;};
 const exact=m=>m?.id===d.objectId&&m.version===d.version&&m.name==="V6_W5_MANIFEST_"+d.sha256+".json"&&m.mime==="application/json"&&m.ownedByMe===true&&m.shared===false&&m.trashed===false&&!m.driveId&&m.canDownload===true&&C(m.parents)==C([b.folderId])&&Number(m.size)===d.bytes&&m.appProperties?.novelV6Writer===b.writerId&&m.appProperties?.novelV6Intent===operationSeal;
 if(!current()||io.checkBinding(b)!==true||!exact(io.meta(d.objectId))||io.ownerOnly(d.objectId)!==true||!current())return null;
 const r=io.readPrivate(d.objectId,b);
 if(!r||!exact(r.meta)||!Array.isArray(r.bytes)||r.bytes.length!==d.bytes||io.digestBytes(r.bytes)!==d.sha256)return null;
 const text=io.decode(r.bytes),report=JSON.parse(text);
 if(JSON.stringify(report)!==text||io.digest(text)!==plan.manifestSha256||report?.schema!==2||report.ref!==plan.baselineHead||!H(report.sourceReportSha256)||report.scan?.mode!=="FULL"||report.plan?.applyAllowed!==false||report.manifest?.applyAllowed!==false)return null;
 if(!current()||!exact(io.meta(d.objectId))||io.ownerOnly(d.objectId)!==true||!io.checkBinding(b)||!current())return null;
 return report;
}
// Private-only W5 submission. A sealed phase grant binds the exact local
// capsule, but this stage neither consumes a production CAS nor grants W5.
// Store a preallocated ID and PENDING before the single create. A lost reply,
// even a known-absent subsequent read, never permits a second create.
function runV6WorkspaceW5ManifestStage(S,io,b,plan,operationSeal,bytes){
 const C=S.canonical,H=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),G=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x),id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),eq=(a,b)=>C(a)===C(b),out=(status,extra={})=>({status,overall:"PARTIAL",sourceWrites:0,productionWritesAuthorized:false,driveMigrationVerified:false,gatePassed:false,releaseAuthorized:false,...extra});
 const g=io.phaseGrant?.(),e=io.phaseEvidence?.(),now=io.now(),fields=["baselineHead","candidateHead","candidateTree","kind","manifestSha256","moves","originalTree","referenceEdits","ref","repository","rollbackTree","schema"];
 if(!b||b.scope!=="PRIVATE_ISOLATED"||b.approved!==true||![b.writerId,b.rootId,b.folderId].every(id)||new Set([b.rootId,b.folderId]).size!==2||!Number.isSafeInteger(b.maxBytes)||b.maxBytes<1||!plan||!eq(Object.keys(plan).sort(),fields.sort())||plan.schema!==1||plan.kind!=="W5_EXACT_GIT_MIGRATION_V1"||plan.repository!=="Secileya/Novel"||plan.ref!=="main"||![plan.baselineHead,plan.candidateHead,plan.originalTree,plan.candidateTree,plan.rollbackTree].every(G)||plan.baselineHead===plan.candidateHead||plan.originalTree!==plan.rollbackTree||plan.originalTree===plan.candidateTree||!Number.isSafeInteger(plan.moves)||plan.moves<1||!Number.isSafeInteger(plan.referenceEdits)||plan.referenceEdits<0||!H(plan.manifestSha256)||!H(operationSeal)||io.digest(C(plan))!==operationSeal||!g||!e||!Number.isSafeInteger(now)||now<0)return out("WORKSPACE_W5_MANIFEST_STAGE_SCOPE_REQUIRED");
 const {seal,...body}=g;
 if(Object.keys(body).sort().join(",")!=="binding,evidenceSha256,expiresAt,mode,operationSeal,ownerApproved,phase,policyPin,ref,repository,schema,scopeSeal,sourceSha256,workspaceRootId,writerId"||g.schema!==1||g.mode!=="WORKSPACE_PREACTIVATION_PHASE_V1"||g.phase!=="PRODUCTION_MIGRATION"||g.ownerApproved!==true||g.writerId!==b.writerId||g.repository!==plan.repository||g.ref!==plan.ref||g.operationSeal!==operationSeal||![g.binding,g.policyPin,g.scopeSeal,g.sourceSha256,g.evidenceSha256,seal].every(H)||!id(g.workspaceRootId)||[b.folderId,b.rootId].includes(g.workspaceRootId)||io.digest(C(body))!==seal||io.digest(C(e))!==g.evidenceSha256||!Number.isSafeInteger(g.expiresAt)||g.expiresAt<=now||g.expiresAt-now>7*86400000||!eq(Object.keys(e).sort(),["receipts","transition"])||!eq(Object.keys(e.receipts||{}),["W4_ISOLATED_CLOUD"])||!H(e.receipts.W4_ISOLATED_CLOUD)||e.transition?.phase!==g.phase||e.transition?.workspace?.rootId!==g.workspaceRootId||e.transition?.authorization?.ownerApproved!==true||e.transition.authorization.phase!==g.phase||e.transition.authorization.rootId!==g.workspaceRootId||e.transition?.baseline?.gitHead!==plan.baselineHead||e.transition.baseline.manifestSha256!==plan.manifestSha256)return out("WORKSPACE_W5_MANIFEST_STAGE_GRANT_REQUIRED");
 const gPin=C(g),ePin=C(e),bPin=C(b),planPin=C(plan),current=()=>{const t=io.now();return io.held()===true&&io.current()===true&&io.phaseGrantCurrent(g)===true&&C(io.phaseGrant())===gPin&&C(io.phaseEvidence())===ePin&&C(b)===bPin&&C(plan)===planPin&&Number.isSafeInteger(t)&&t>=now&&t<g.expiresAt;};
 // The private staging call must supply the same exact bytes even on
 // recovery. It never fetches or accepts an arbitrary caller-supplied URL.
 if(!current()||!Array.isArray(bytes)||!bytes.length||bytes.length>Math.min(4*1024*1024,b.maxBytes)||io.digestBytes(bytes)!==plan.manifestSha256)return out("WORKSPACE_W5_MANIFEST_STAGE_BYTES_REQUIRED");
 const text=io.decode(bytes),report=JSON.parse(text);
 if(JSON.stringify(report)!==text||io.digest(text)!==plan.manifestSha256||report?.schema!==2||report.ref!==plan.baselineHead||!H(report.sourceReportSha256)||!Number.isSafeInteger(report.files)||report.files<plan.moves||report.scan?.mode!=="FULL"||!Array.isArray(report.scan.skipped)||report.scan.skipped.length||!Number.isSafeInteger(report.scan.textCandidates)||report.scan.textCandidates<0||report.scan.documentsAudited!==report.scan.textCandidates||report.plan?.applyAllowed!==false||report.manifest?.applyAllowed!==false||!Array.isArray(report.plan.holds)||report.plan.holds.length||!Array.isArray(report.plan.collisions)||report.plan.collisions.length||!Array.isArray(report.plan.moves)||report.plan.moves.length!==plan.moves||!Array.isArray(report.manifest.moves)||report.manifest.moves.length!==plan.moves||!Array.isArray(report.review?.patches)||report.review.patches.some(x=>!Array.isArray(x?.edits))||report.review.patches.reduce((n,x)=>n+x.edits.length,0)!==plan.referenceEdits)return out("WORKSPACE_W5_MANIFEST_STAGE_REPORT_REQUIRED");
 const bytesCurrent=()=>current()&&io.digestBytes(bytes)===plan.manifestSha256;
 const scope={schema:1,kind:"WORKSPACE_W5_PRIVATE_MANIFEST_STAGE_V1",writerId:b.writerId,rootId:b.rootId,folderId:b.folderId,binding:g.binding,grantSeal:seal,operationSeal,sha256:plan.manifestSha256,bytes:bytes.length},name="V6_W5_MANIFEST_"+plan.manifestSha256+".json";
 const intentFor=(objectId,phase,descriptor=null)=>{const body={...scope,objectId,phase,descriptor};return {...body,seal:io.digest(C(body))};};
 const descriptorFor=(objectId,version)=>{const body={schema:1,kind:"WORKSPACE_W5_PRIVATE_MANIFEST_V1",ownerApproved:true,writerId:b.writerId,folderId:b.folderId,binding:g.binding,grantSeal:seal,operationSeal,objectId,version,bytes:bytes.length,sha256:plan.manifestSha256};return {...body,seal:io.digest(C(body))};};
 const stable=(intent,descriptor)=>current()&&eq(io.intent(),intent)&&eq(io.descriptor(),descriptor);
 function saveIntent(old,next,d){if(!stable(old,d))throw Error("WORKSPACE_W5_MANIFEST_STAGE_CHANGED");io.saveIntent(next);if(!stable(next,d))throw Error("WORKSPACE_W5_MANIFEST_STAGE_READBACK");}
 function validMeta(m,k){return m?.id===k&&m.name===name&&m.mime==="application/json"&&m.ownedByMe===true&&m.shared===false&&m.trashed===false&&!m.driveId&&m.canDownload===true&&eq(m.parents,[b.folderId])&&Number(m.size)===bytes.length&&typeof m.version==="string"&&/^\d{1,40}$/.test(m.version)&&m.appProperties?.novelV6Writer===b.writerId&&m.appProperties?.novelV6Intent===operationSeal;}
 let row=JSON.parse(C(io.intent())),d=JSON.parse(C(io.descriptor()));
 if(!current()||!io.checkBinding(b))return out("WORKSPACE_W5_MANIFEST_STAGE_PRIVATE_REQUIRED");
 if(row===null){
  if(d!==null)return out("WORKSPACE_W5_MANIFEST_STAGE_PREVIOUS_REVIEW");
  io.reserve("WRITE_AND_READBACK");
  const k=io.allocateId(b);
  if(!id(k)||[b.rootId,b.folderId,g.workspaceRootId].includes(k)||io.meta(k,true)!==null||!bytesCurrent()||!stable(null,null)||!io.checkBinding(b))return out("WORKSPACE_W5_MANIFEST_STAGE_ID_REVIEW");
  row=intentFor(k,"PENDING");saveIntent(null,row,null);
  if(!bytesCurrent()||!stable(row,null)||!io.checkBinding(b)||!stable(row,null))return out("WORKSPACE_W5_MANIFEST_STAGE_PENDING_REVIEW");
  try{io.createPrivate({objectId:k,mime:"application/json",name,key:operationSeal,sha256:plan.manifestSha256},bytes,b);}catch(err){if(err?.v5Deferred)throw err;return out("WORKSPACE_W5_MANIFEST_STAGE_PENDING_REVIEW");}
  // Always return after the one provider send. The next invocation
  // independently reads metadata, permissions and bytes, never resends.
  return out("WORKSPACE_W5_MANIFEST_STAGE_PENDING_READBACK");
 }
 if(!id(row?.objectId)||[b.rootId,b.folderId,g.workspaceRootId].includes(row.objectId)||!["PENDING","VERIFIED"].includes(row.phase)||!eq(row,intentFor(row.objectId,row.phase,row.descriptor))||row.phase==="PENDING"&&row.descriptor!==null||row.phase==="VERIFIED"&&(!row.descriptor||!eq(d,row.descriptor)))return out("WORKSPACE_W5_MANIFEST_STAGE_PREVIOUS_REVIEW");
 if(!stable(row,d))return out("WORKSPACE_W5_MANIFEST_STAGE_PENDING_REVIEW");
 const m=io.meta(row.objectId,true);
 if(!validMeta(m,row.objectId)||io.ownerOnly(row.objectId)!==true||!stable(row,d))return out("WORKSPACE_W5_MANIFEST_STAGE_PENDING_REVIEW");
 const proposed=descriptorFor(row.objectId,m.version);
 if(d!==null&&!eq(d,proposed))return out("WORKSPACE_W5_MANIFEST_STAGE_PREVIOUS_REVIEW");
 const loaded=v6WorkspaceReadW5PrivateManifest(S,{...io,current:()=>stable(row,d),descriptorCurrent:x=>eq(x,proposed)&&stable(row,d)},b,proposed,plan,operationSeal);
 if(!loaded||JSON.stringify(loaded)!==text||!stable(row,d))return out("WORKSPACE_W5_MANIFEST_STAGE_PENDING_REVIEW");
 if(row.phase==="VERIFIED")return out("WORKSPACE_W5_MANIFEST_STAGE_ALREADY_VERIFIED",{manifestVerified:true});
 if(d===null){
  if(!stable(row,null))return out("WORKSPACE_W5_MANIFEST_STAGE_PENDING_REVIEW");
  io.saveDescriptor(proposed);d=proposed;
  if(!stable(row,d))throw Error("WORKSPACE_W5_MANIFEST_STAGE_DESCRIPTOR_READBACK");
 }
 saveIntent(row,intentFor(row.objectId,"VERIFIED",d),d);
 return out("WORKSPACE_W5_MANIFEST_STAGE_VERIFIED",{manifestVerified:true});
}
// Internal GAS adapter only. Caller must supply approved held phase
// authority and the exact private capsule bytes; no public owner endpoint,
// no property/trigger changes outside these two private staging records.
function v6WorkspaceW5PrivateBindingCurrent(cfg,writer,b){
 const t=cfg?.bindings?.transfer,z=cfg?.bindings?.placement,g=cfg?.bindings?.git,id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x);
 return !!b&&!!t&&!!z&&!!g&&id(writer)&&cfg.writerId===writer&&cfg.isolated===true&&cfg.enabled===false&&cfg.scheduleApproved===false&&cfg.publicWritesEnabled===false&&(cfg.workspaceUnifiedMode===undefined||cfg.workspaceUnifiedMode==="UNIFIED_WORKSPACE_V1")&&g.repository==="Secileya/Novel"&&g.branch==="main"&&g.enabled===false&&g.ownerApproved===false&&b.scope==="PRIVATE_ISOLATED"&&b.approved===true&&b.writerId===writer&&t.writerId===writer&&z.writerId===writer&&[b.rootId,b.folderId,b.journalFolderId].every(id)&&new Set([b.rootId,b.folderId,b.journalFolderId]).size===3&&t.rootId===b.rootId&&z.rootId===b.rootId&&t.folderId===b.folderId&&t.journalFolderId===b.journalFolderId&&Number.isSafeInteger(t.maxBytes)&&Number.isSafeInteger(b.maxBytes)&&b.maxBytes>0&&b.maxBytes<=t.maxBytes;
}
function testV6WorkspaceW5PrivateBinding(){
 const b={scope:"PRIVATE_ISOLATED",approved:true,writerId:"writer",rootId:"root",folderId:"private",journalFolderId:"journal",maxBytes:4000},cfg={writerId:"writer",isolated:true,enabled:false,scheduleApproved:false,publicWritesEnabled:false,bindings:{transfer:{writerId:"writer",rootId:"root",folderId:"private",journalFolderId:"journal",maxBytes:4000},placement:{writerId:"writer",rootId:"root"},git:{repository:"Secileya/Novel",branch:"main",enabled:false,ownerApproved:false}}},out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n);},check=(c=cfg,z=b)=>v6WorkspaceW5PrivateBindingCurrent(c,"writer",z);
 ok("only configured private transfer and journal accepted",check());
 ok("other owner-only folder cannot substitute",!check(cfg,{...b,folderId:"other"}));
 ok("other journal cannot substitute",!check(cfg,{...b,journalFolderId:"other"}));
 ok("cannot widen configured bytes or writer",!check(cfg,{...b,maxBytes:4001})&&!check(cfg,{...b,writerId:"foreign"}));
 ok("paused exact config and disabled Git required",!check({...cfg,enabled:true})&&!check({...cfg,bindings:{...cfg.bindings,git:{...cfg.bindings.git,enabled:true}}}));
 ok("only unified or legacy paused configuration allowed",check({...cfg,workspaceUnifiedMode:"UNIFIED_WORKSPACE_V1"})&&!check({...cfg,workspaceUnifiedMode:"other"}));
 return out;
}
function novelV6WorkspaceStageW5PrivateManifest_(b,budget,authority,plan,operationSeal,bytes){
 const S=NovelV5Store,p=PropertiesService.getScriptProperties(),J="NOVEL_V6_WORKSPACE_W5_MANIFEST_STAGE",K="NOVEL_V6_WORKSPACE_W5_MANIFEST",read=k=>JSON.parse(p.getProperty(k)||"null"),write=(k,v)=>{const raw=JSON.stringify(v);p.setProperty(k,raw);if(p.getProperty(k)!==raw)throw Error("WORKSPACE_W5_MANIFEST_STAGE_PROPERTY_READBACK");},priv=novelV6GasPrivateIO_({read:()=>null},{lock:f=>f()},budget);
 const cfgRaw=p.getProperty("NOVEL_V6_RUNTIME_CONFIG"),cfg=JSON.parse(cfgRaw||"null"),writer=ScriptApp.getScriptId(),current=()=>authority.held()===true&&authority.runtimeCurrent()===true&&p.getProperty("NOVEL_V6_RUNTIME_CONFIG")===cfgRaw&&v6WorkspaceW5PrivateBindingCurrent(cfg,writer,b)&&novelV6WorkspaceLocalPauseCurrent_(p);
 try{return runV6WorkspaceW5ManifestStage(S,{...priv,digest:priv.digestText,decode:v6StrictUtf8,held:authority.held,current,phaseGrant:authority.phaseGrant,phaseEvidence:authority.phaseEvidence,phaseGrantCurrent:authority.phaseGrantCurrent,ownerOnly:priv.privateOwnerOnly,intent:()=>read(J),descriptor:()=>read(K),saveIntent:v=>{if(!current())throw Error("WORKSPACE_W5_MANIFEST_STAGE_CONTROL");write(J,v);},saveDescriptor:v=>{if(!current()||p.getProperty(K)!==null)throw Error("WORKSPACE_W5_MANIFEST_STAGE_CONTROL");write(K,v);}},b,plan,operationSeal,bytes);}catch(e){if(e?.v5Deferred)throw e;return {status:"WORKSPACE_W5_MANIFEST_STAGE_REVIEW_REQUIRED",overall:"PARTIAL",sourceWrites:0,productionWritesAuthorized:false,driveMigrationVerified:false,gatePassed:false,releaseAuthorized:false};}
}
function testV6WorkspaceW5ManifestStage(S){
 const C=S.canonical,out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},digest=(s=>{let h=2166136261;for(const x of s)h=Math.imul(h^x.charCodeAt(0),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);}),decode=x=>String.fromCharCode(...x),digestBytes=x=>digest(decode(x)),H="a".repeat(64),A="a".repeat(40),B="b".repeat(40),T="c".repeat(40),U="d".repeat(40),report={schema:2,ref:A,files:2,sourceReportSha256:H,scan:{mode:"FULL",skipped:[],documentsAudited:2,textCandidates:2},plan:{applyAllowed:false,holds:[],collisions:[],moves:[{}]},manifest:{applyAllowed:false,moves:[{}]},review:{patches:[{edits:[{}]}]}},bytes=Array.from(JSON.stringify(report),x=>x.charCodeAt(0)),plan={schema:1,kind:"W5_EXACT_GIT_MIGRATION_V1",repository:"Secileya/Novel",ref:"main",baselineHead:A,candidateHead:B,originalTree:T,candidateTree:U,rollbackTree:T,manifestSha256:digestBytes(bytes),moves:1,referenceEdits:1},k=digest(C(plan)),b={writerId:"writer",rootId:"root",folderId:"private",scope:"PRIVATE_ISOLATED",approved:true,maxBytes:4*1024*1024};
 function fixture(){
  const e={transition:{phase:"PRODUCTION_MIGRATION",workspace:{rootId:"workspace"},authorization:{ownerApproved:true,phase:"PRODUCTION_MIGRATION",rootId:"workspace"},baseline:{gitHead:plan.baselineHead,manifestSha256:plan.manifestSha256}},receipts:{W4_ISOLATED_CLOUD:H}},body={schema:1,phase:"PRODUCTION_MIGRATION",mode:"WORKSPACE_PREACTIVATION_PHASE_V1",ownerApproved:true,repository:plan.repository,ref:plan.ref,writerId:b.writerId,workspaceRootId:"workspace",operationSeal:k,binding:H,policyPin:H,scopeSeal:H,sourceSha256:H,evidenceSha256:digest(C(e)),expiresAt:10000},g={...body,seal:digest(C(body))};
  const f={g,e,now:1,live:true,owner:true,private:true,row:null,d:null,meta:null,data:null,creates:0,allocates:0,reads:0,lose:false,absent:false,failDescriptor:false};
  const io={digest,digestBytes,decode,held:()=>true,current:()=>f.live,now:()=>f.now,phaseGrant:()=>f.g,phaseEvidence:()=>f.e,phaseGrantCurrent:()=>f.live,checkBinding:()=>f.private,ownerOnly:()=>f.owner,intent:()=>f.row,descriptor:()=>f.d,saveIntent:x=>{f.row=JSON.parse(JSON.stringify(x));},saveDescriptor:x=>{f.d=JSON.parse(JSON.stringify(x));if(f.failDescriptor)throw Error("lost descriptor reply");},reserve:()=>{},allocateId:()=>{f.allocates++;return "object";},meta:()=>f.meta,createPrivate:(j,bits)=>{if(f.row?.phase!=="PENDING")throw Error("send without durable pending");f.creates++;if(!f.absent){f.data=bits.slice();f.meta={id:j.objectId,name:j.name,mime:j.mime,ownedByMe:true,shared:false,trashed:false,canDownload:true,parents:[b.folderId],size:String(bits.length),version:"1",appProperties:{novelV6Writer:b.writerId,novelV6Intent:j.key}};}if(f.lose||f.absent)throw Error("lost");},readPrivate:()=>{f.reads++;return {meta:f.meta,bytes:f.data};}};
  f.io=io;f.run=(data=bytes,operation=k)=>runV6WorkspaceW5ManifestStage(S,io,b,plan,operation,data);return f;
 }
 const stage="WORKSPACE_W5_MANIFEST_STAGE_";let f=fixture();
 ok("exact approved bytes create once only after durable PENDING",f.run().status===stage+"PENDING_READBACK"&&f.row.phase==="PENDING"&&f.creates===1&&f.d===null);
 ok("fresh invocation independently reads version ACL and exact bytes",f.run().status===stage+"VERIFIED"&&f.row.phase==="VERIFIED"&&f.d.version==="1"&&f.reads===1&&f.creates===1);
 ok("same descriptor feeds actual existing phase manifest reader",!!v6WorkspaceReadW5PrivateManifest(S,{...f.io,descriptorCurrent:d=>eq(d,f.d)},b,f.d,plan,k));
 function eq(a,b){return C(a)===C(b);}
 ok("idempotent verified stage does not send again",f.run().status===stage+"ALREADY_VERIFIED"&&f.creates===1&&f.allocates===1);
 f=fixture();f.lose=true;ok("lost create reply keeps PENDING and recovers exact object without resend",f.run().status===stage+"PENDING_REVIEW"&&f.run().status===stage+"VERIFIED"&&f.creates===1);
 f=fixture();f.absent=true;ok("absent after unknown send remains held without retry",f.run().status===stage+"PENDING_REVIEW"&&f.run().status===stage+"PENDING_REVIEW"&&f.creates===1&&f.d===null);
 f=fixture();f.run();f.owner=false;ok("shared object is rejected before reading content",f.run().status===stage+"PENDING_REVIEW"&&f.reads===0&&f.d===null);
 f=fixture();f.run();f.data=f.data.concat(0);ok("same metadata but wrong bytes cannot settle",f.run().status===stage+"PENDING_REVIEW"&&f.d===null);
 f=fixture();f.run();f.meta.parents=["other"];ok("wrong parent cannot settle",f.run().status===stage+"PENDING_REVIEW"&&f.reads===0);
 f=fixture();f.run();f.failDescriptor=true;let lost=false;try{f.run();}catch(_){lost=true;}f.failDescriptor=false;ok("descriptor saved before lost reply resumes without duplicate upload",lost&&f.d&&f.row.phase==="PENDING"&&f.run().status===stage+"VERIFIED"&&f.creates===1);
 f=fixture();f.run();f.run();f.meta.version="2";ok("verified pointer cannot silently follow newer version",f.run().status===stage+"PREVIOUS_REVIEW"&&f.creates===1);
 f=fixture();f.d={objectId:"foreign"};ok("orphan descriptor cannot be overwritten",f.run().status===stage+"PREVIOUS_REVIEW"&&f.creates===0);
 f=fixture();f.run();f.row.objectId="foreign";ok("tampered intent cannot read foreign ID",f.run().status===stage+"PREVIOUS_REVIEW"&&f.reads===0&&f.creates===1);
 f=fixture();f.now=10000;ok("expired grant forbids even private create",f.run().status===stage+"GRANT_REQUIRED"&&f.creates===0);
 f=fixture();f.private=false;ok("unapproved private destination refused",f.run().status===stage+"PRIVATE_REQUIRED"&&f.creates===0);
 f=fixture();ok("unapproved operation or altered input rejected before allocation",f.run(bytes,H).status===stage+"SCOPE_REQUIRED"&&f.run(bytes.concat(0)).status===stage+"BYTES_REQUIRED"&&f.allocates===0);
 f=fixture();f.run();const metaRead=f.io.meta;f.io.meta=()=>{const m=metaRead();f.row.objectId="foreign";return m;};ok("in-place journal mutation during metadata read cannot change target",f.run().status===stage+"PENDING_REVIEW"&&f.reads===0&&f.d===null);
 f=fixture();f.run();const original=f.io.readPrivate;f.io.readPrivate=()=>{const r=original();f.live=false;return r;};ok("revocation during independent read cannot bind descriptor",f.run().status===stage+"PENDING_REVIEW"&&f.d===null);
 f=fixture();const save=f.io.saveIntent;f.io.saveIntent=x=>{save(x);f.live=false;};lost=false;try{f.run();}catch(_){lost=true;}ok("revocation after durable intent blocks send and preserves pending",lost&&f.row.phase==="PENDING"&&f.creates===0);
 return out;
}
function novelV6WorkspaceReadW5PrivateManifest_(b,budget,authority,plan,operationSeal){
 const S=NovelV5Store,p=PropertiesService.getScriptProperties(),K="NOVEL_V6_WORKSPACE_W5_MANIFEST",raw=p.getProperty(K),d=JSON.parse(raw||"null"),priv=novelV6GasPrivateIO_({read:()=>null},{lock:f=>f()},budget);
 try{return v6WorkspaceReadW5PrivateManifest(S,{...priv,digest:priv.digestText,decode:v6StrictUtf8,held:authority.held,current:authority.runtimeCurrent,phaseGrant:authority.phaseGrant,phaseEvidence:authority.phaseEvidence,phaseGrantCurrent:authority.phaseGrantCurrent,descriptorCurrent:x=>p.getProperty(K)===raw&&S.canonical(x)===S.canonical(d),ownerOnly:priv.privateOwnerOnly},b,d,plan,operationSeal);}catch(e){if(e?.v5Deferred)throw e;return null;}
}
function testV6WorkspaceW5ManifestInput(S){
 const C=S.canonical,a=[],ok=(n,v)=>{if(!v)throw Error(n);a.push(n)},digest=s=>{let h=2166136261;for(const x of s)h=Math.imul(h^x.charCodeAt(0),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);},H="a".repeat(64),A="a".repeat(40),report={schema:2,ref:A,sourceReportSha256:H,scan:{mode:"FULL"},plan:{applyAllowed:false},manifest:{applyAllowed:false}},text=JSON.stringify(report),bytes=Array.from(text,x=>x.charCodeAt(0)),plan={repository:"Secileya/Novel",ref:"main",baselineHead:A,manifestSha256:digest(text)},k=digest(C(plan)),b={writerId:"writer",rootId:"root",folderId:"private",scope:"PRIVATE_ISOLATED",approved:true,maxBytes:100000};
 const e={transition:{baseline:{manifestSha256:plan.manifestSha256}}},body={phase:"PRODUCTION_MIGRATION",mode:"WORKSPACE_PREACTIVATION_PHASE_V1",ownerApproved:true,repository:plan.repository,ref:plan.ref,writerId:b.writerId,operationSeal:k,binding:H,evidenceSha256:digest(C(e)),expiresAt:10000},g={...body,seal:digest(C(body))},db={schema:1,kind:"WORKSPACE_W5_PRIVATE_MANIFEST_V1",ownerApproved:true,writerId:b.writerId,folderId:b.folderId,binding:H,grantSeal:g.seal,operationSeal:k,objectId:"object",version:"1",bytes:bytes.length,sha256:plan.manifestSha256},d={...db,seal:digest(C(db))},m={id:d.objectId,version:d.version,name:"V6_W5_MANIFEST_"+d.sha256+".json",mime:"application/json",ownedByMe:true,shared:false,trashed:false,canDownload:true,parents:[b.folderId],size:String(bytes.length),appProperties:{novelV6Writer:b.writerId,novelV6Intent:k}};
 let current=true,owner=true,change=false,now=1,reads=0,data=bytes.slice(),meta=m,descriptor=d;
 const io={digest,digestBytes:x=>digest(String.fromCharCode(...x)),decode:x=>String.fromCharCode(...x),current:()=>current,held:()=>true,phaseGrant:()=>g,phaseEvidence:()=>e,phaseGrantCurrent:()=>current,now:()=>now,descriptorCurrent:x=>x===descriptor,checkBinding:()=>true,meta:()=>meta,ownerOnly:()=>owner,readPrivate:()=>{reads++;if(change)current=false;return {bytes:data,meta};}},check=()=>v6WorkspaceReadW5PrivateManifest(S,io,b,descriptor,plan,k);
 ok("private compact manifest requires exact owner phase and immutable object readback",C(check())===C(report)&&reads===1);
 owner=false;ok("shared or foreign permission never downloads",check()===null&&reads===1);owner=true;
 meta={...m,version:"2"};ok("changed version refuses before download",check()===null&&reads===1);meta=m;
 data=bytes.concat(0);ok("different exact bytes rejected",check()===null);data=bytes.slice();
 change=true;ok("revocation during private read cannot return manifest",check()===null);change=false;current=true;
 now=10000;ok("expired phase prevents download",check()===null);now=1;
 descriptor={...d,objectId:"other"};ok("unsealed pointer change rejected",check()===null);descriptor=d;
 const read=io.readPrivate;io.readPrivate=()=>{const r=read();g.binding="b".repeat(64);return r;};ok("in-place grant mutation during read never inherits prior seal",check()===null);g.binding=H;io.readPrivate=read;
 const oldMeta=io.meta;io.meta=()=>{g.expiresAt=9999;return oldMeta();};const priorReads=reads;ok("grant mutation before download blocks content read",check()===null&&reads===priorReads);g.expiresAt=10000;io.meta=oldMeta;
 return a;
}

function novelV6WorkspaceInspectW5GitReadback_(plan,operationSeal,current,report){
 const digest=s=>Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,s,Utilities.Charset.UTF_8).map(x=>(x&255).toString(16).padStart(2,"0")).join("");
 try{const proof=novelV6WorkspaceW5ExactManifestProof_(plan,operationSeal,report,current,true);return proof?.manifestExactVerified===true?proof:null;}catch(e){if(e?.v5Deferred)throw e;return null;}
}
function testV6WorkspaceW5GitProviderInspector(S){
 const C=S.canonical,out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},digest=s=>{let h=2166136261;for(const x of s)h=Math.imul(h^x.charCodeAt(0),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8)},A="a".repeat(40),B="b".repeat(40),T="c".repeat(40),U="d".repeat(40),X="e".repeat(40),Y="f".repeat(40),H="a".repeat(64),from="小說/P/Drive原生來源封存/old.txt",to="archive/novel-source-preservation/P/Drive原生來源封存/old.txt",doc="小說/P/README.md",blob=(path,sha)=>({path,sha,type:"blob",mode:"100644",size:12});
 const plan={schema:1,kind:"W5_EXACT_GIT_MIGRATION_V1",repository:"Secileya/Novel",ref:"main",baselineHead:A,candidateHead:B,originalTree:T,candidateTree:U,rollbackTree:T,manifestSha256:H,moves:1,referenceEdits:1},seal=digest(C(plan));
 let head=B,live=true,old=[blob(from,X),blob(doc,X)],next=[blob(to,X),blob(doc,Y)],truncated=false,parent=A,reads=0,changeHead=false;
 const io={digest,current:()=>live,get:p=>{if(p==="/git/ref/heads/main"){reads++;return {ref:"refs/heads/main",object:{type:"commit",sha:changeHead&&reads>1?A:head}};}if(p==="/git/commits/"+A)return {sha:A,tree:{sha:T},parents:[]};if(p==="/git/commits/"+B)return {sha:B,tree:{sha:U},parents:[{sha:parent}]};if(p==="/git/trees/"+T+"?recursive=1")return {sha:T,truncated:false,tree:old};if(p==="/git/trees/"+U+"?recursive=1")return {sha:U,truncated,tree:next};throw Error("unexpected");}},check=(p=plan,k=seal)=>{reads=0;return v6WorkspaceInspectW5GitReadback(S,io,p,k);};
 ok("independent actual provider ref commit and complete tree readback returns Git component only",check()?.verified===true&&check().moves===1&&check().gatePassed===false&&check().driveVerified===false);
 ok("wrong operation seal cannot inspect",!check(plan,H));truncated=true;ok("truncated tree rejected",!check());truncated=false;
 parent=X;ok("unrelated parent rejected",!check());parent=A;head=A;ok("current main must be exact",!check());head=B;
 const getter=io.get;head=Y;io.settlementHead=Y;
 io.get=k=>k==="/git/commits/"+Y?{sha:Y,parents:[{sha:B}]}:getter(k);
 ok("pinned later single-parent main verifies historical migration only",check()?.historical===true&&check().observedMainHead===Y&&check().gatePassed===false);
 io.get=k=>k==="/git/commits/"+Y?{sha:Y,parents:[{sha:A},{sha:B}]}:getter(k);
 ok("merge history never substitutes for exact settlement lineage",!check());
 io.get=k=>k==="/git/commits/"+Y?{sha:Y,parents:[{sha:A}]}:getter(k);
 ok("unrelated later head rejected",!check());io.get=getter;delete io.settlementHead;head=B;
 next=[blob(to,Y),blob(doc,Y)];ok("moved original bytes must match",!check());next=[blob("小說/P/redirected.txt",X),blob(doc,Y)];ok("redirected archive rejected",!check());
 next=[blob(to,X),blob(doc,Y),blob("other.md",X)];ok("extra unplanned addition rejected",!check());next=[blob(to,X),blob(doc,Y)];
 changeHead=true;ok("head drift during readback holds",!check());changeHead=false;
 live=false;ok("scope revoked holds",!check());return out;
}

// Current two-level owner-only workspace proof. Complete listings detect
// case/Unicode aliases as well as exact duplicates. No grant or mutation.
function v6WorkspaceInspectPhaseRoot(S,io,root,legacyRootId){
 const C=S.canonical,id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),F="application/vnd.google-apps.folder",pin=C(root),current=()=>io.current()===true&&C(root)===pin;
 if(!root||![root.myDriveId,root.workspaceId,root.writeRootId,legacyRootId].every(id)||new Set([root.myDriveId,root.workspaceId,root.writeRootId,legacyRootId]).size!==4||!current())return null;
 const folder=(m,k)=>m?.id===k&&m.mime===F&&m.ownedByMe===true&&m.shared===false&&m.trashed===false&&!m.driveId;
 function unique(parent,name,expected){
  const r=io.list(parent);
  if(!current()||r?.complete!==true||!Array.isArray(r.items)||r.items.some(x=>!id(x.id)||typeof x.name!=="string")||new Set(r.items.map(x=>x.id)).size!==r.items.length)return false;
  const rows=r.items.filter(x=>x.name.normalize("NFC").toLowerCase()===name.normalize("NFC").toLowerCase());
  return rows.length===1&&rows[0].id===expected&&rows[0].name===name;
 }
 function inspect(){
  if(!current())return null;
  const m=io.meta("root"),w=io.meta(root.workspaceId),r=io.meta(root.writeRootId);
  if(!folder(m,root.myDriveId)||!folder(w,root.workspaceId)||!folder(r,root.writeRootId)||w.name!=="Novel_小說工作區"||r.name!=="小說"||C(w.parents)!==C([root.myDriveId])||C(r.parents)!==C([root.workspaceId])||!unique(root.myDriveId,w.name,w.id)||!unique(w.id,r.name,r.id)||io.ownerOnly(w.id)!==true||io.ownerOnly(r.id)!==true||!current())return null;
  return {rootId:r.id,workspaceId:w.id,myDriveId:m.id,identityVerified:true,ancestryVerified:true,ownerOnlyVerified:true,uniquePathVerified:true};
 }
 const a=inspect(),z=a&&inspect();
 return a&&z&&C(a)===C(z)&&current()?z:null;
}
// W5 phase uses the actual stopped writer proof, private capsule, exact
// Git baseline and current root; the transition itself is only the pin.
function v6WorkspaceInspectMigrationPhase(S,io,t,g,head,live){
 const C=S.canonical,H=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),G=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x),pin=C([t,g,live]),current=()=>io.current()===true&&C([t,g,live])===pin,atHead=()=>current()&&io.head()===head&&current();
 if(!g||t?.phase!=="PRODUCTION_MIGRATION"||g.phase!==t.phase||!G(head)||head!==t.baseline?.gitHead||!H(t.baseline?.manifestSha256)||!H(t.baseline?.legacyStateSha256)||!live||live.releaseSeal!==g.seal||live.writerId!==g.writerId||live.sourceSha256!==g.sourceSha256||live.workspaceRootId!==g.workspaceRootId||live.legacyStateSha256!==t.baseline.legacyStateSha256||live.activeWorkspaceWriters!==0||live.legacyStillStopped!==true||live.legacyAllWritersEnumerated!==true||live.legacyInflight!==0||live.legacyPendingUnpreserved!==0||live.legacyAutoResume!==false||live.triggerStateReadbackVerified!==true||live.fresh!==true||!atHead())return null;
 const workspace=io.root(t.legacy?.mirrorRootId);
 if(!workspace||workspace.rootId!==g.workspaceRootId||workspace.identityVerified!==true||workspace.ancestryVerified!==true||workspace.ownerOnlyVerified!==true||workspace.uniquePathVerified!==true||!current())return null;
 const input=io.input(g.operationSeal);
 if(!input||!input.plan||input.operationSeal!==g.operationSeal||io.digest(C(input.plan))!==g.operationSeal||input.plan.baselineHead!==head||input.plan.manifestSha256!==t.baseline.manifestSha256||input.plan.originalTree!==input.plan.rollbackTree||!atHead())return null;
 const p=input.plan,q=io.proof(input,current);
 if(!q||q.verified!==true||q.exactScopeVerified!==true||q.manifestExactVerified!==true||q.immutableMovesVerified!==true||q.parent!==head||q.parentCount!==1||!Object.keys(p).every(k=>C(p[k])===C(q[k]))||!atHead())return null;
 const last=io.root(t.legacy.mirrorRootId);
 if(!last||C(last)!==C(workspace)||!atHead())return null;
 const legacy={mirrorRootId:t.legacy.mirrorRootId,allWritersEnumerated:true,actualProjectReadback:true,paused:true,inflight:0,stateReadbackVerified:true,sourceBackupVerified:true,triggerStateReadback:true,canResumeAutomatically:false,pendingUnpreserved:0};
 const observed={gitHead:head,legacyStateSha256:live.legacyStateSha256,manifestSha256:p.manifestSha256,legacyStillStopped:true,fresh:true,activeWriters:0};
 return {verified:true,phase:t.phase,currentGitHead:head,workspaceRootId:workspace.rootId,baselineManifestSha256:p.manifestSha256,legacyStateSha256:live.legacyStateSha256,rollbackVerified:true,sourceBaselineVerified:true,workspace,legacy,observed};
}
function novelV6WorkspaceInspectMigrationPhase_(b,budget,authority,t,g,head,live){
 const S=NovelV5Store,p=PropertiesService.getScriptProperties(),keys=["NOVEL_V6_RUNTIME_CONFIG","NOVEL_RULE_INVENTORY_CONFIG","NOVEL_V6_WORKSPACE_PRIVATE_READ_GRANT","NOVEL_V6_WORKSPACE_PREVIEW_POLICY"],raw=v6WorkspaceControlValues(p,keys),[cfg,inv,read,policy]=raw.map(x=>JSON.parse(x||"null")),root=read?.workspaceRoot,priv=novelV6GasPrivateIO_({read:()=>null},{lock:f=>f()},budget),digest=priv.digestText,C=S.canonical;
 const current=()=>authority.held()===true&&authority.runtimeCurrent()===true&&authority.phaseGrantCurrent(g)===true&&v6WorkspaceControlsCurrent(p,keys,raw)&&novelV6WorkspaceLocalPauseCurrent_(p);
 if(!cfg||!inv||!root||!v6WorkspaceW5PrivateBindingCurrent(cfg,g.writerId,b)||!v6WorkspaceQueueReadGrant(S,digest,g.writerId,{binding:g.binding,workspaceRoot:root},read)||read.seal!==g.scopeSeal||root.writeRootId!==g.workspaceRootId||root.myDriveId!==b.rootId||!current())return null;
 const excluded=v6RuntimeExcludedIds(cfg.bindings,inv,p),excludedPin=C([...new Set(excluded)].sort()),policyPin=digest(C(["WORKSPACE_PAIR_POLICY_V1",read.binding,policy?.defaultNativeExtension||"md",policy?.nativeBindings||{},JSON.parse(excludedPin)])),scopeCurrent=()=>current()&&C([...new Set(v6RuntimeExcludedIds(cfg.bindings,inv,p))].sort())===excludedPin;
 if(policyPin!==g.policyPin||policy&&(policy.writerId!==g.writerId||policy.routingOnly!==true||policy.workspaceId&&policy.workspaceId!==root.workspaceId||policy.writeRootId&&policy.writeRootId!==root.writeRootId)||[root.workspaceId,root.writeRootId].some(k=>excluded.includes(k))||!current())return null;
 function list(parent){
  let pageToken=null,items=[],seen=new Set();
  for(let i=0;i<20;i++){
   if(!current())return {complete:false,items:[]};
   const x=budget.call("drive",()=>Drive.Files.list({q:"'"+parent+"' in parents and trashed=false",corpora:"user",spaces:"drive",includeItemsFromAllDrives:false,supportsAllDrives:true,pageSize:1000,fields:"nextPageToken,incompleteSearch,files(id,name)",...(pageToken?{pageToken}:{})}));
   if(x?.incompleteSearch||!Array.isArray(x?.files))return {complete:false,items:[]};
   items.push(...x.files);pageToken=x.nextPageToken;
   if(!pageToken)return {complete:current(),items};if(typeof pageToken!=="string"||seen.has(pageToken))break;seen.add(pageToken);
  }return {complete:false,items:[]};
 }
 return v6WorkspaceInspectMigrationPhase(S,{digest,current:scopeCurrent,head:authority.head,root:old=>v6WorkspaceInspectPhaseRoot(S,{current:scopeCurrent,meta:priv.meta,ownerOnly:priv.privateOwnerOnly,list},root,old),input:key=>novelV6WorkspaceReadW5PrivateInput_(b,budget,authority,null,key),proof:(input,guard)=>{
  const report=JSON.parse(v6StrictUtf8(input.manifestBytes));
  if(digest(JSON.stringify(report))!==input.plan.manifestSha256)return null;
  return novelV6WorkspaceW5ExactManifestProof_(input.plan,input.operationSeal,report,()=>current()&&guard(),false,input.candidateCommitBytes);
 }},t,g,head,live);
}
function novelV6WorkspacePhaseAuthority_(b,budget,observer,phase,operation=null){
 if(typeof observer?.forAuthority==="function"){const outer=observer.runtimeCurrent,held=observer.held;if(typeof outer!=="function"||typeof held!=="function")throw Error("WORKSPACE_RUNTIME_OBSERVER_TRANSPORT_REQUIRED");const guard=()=>held()===true&&outer()===true,adapted=observer.forAuthority(guard,budget);if(!adapted)throw Error("WORKSPACE_RUNTIME_OBSERVER_TRANSPORT_REQUIRED");observer={...observer,...adapted,runtimeCurrent:()=>guard()&&adapted.runtimeCurrent()===true};}
 const S=NovelV5Store,p=PropertiesService.getScriptProperties(),prefix=operation==="FAMILY_GENERATION"&&phase==="PRODUCTION_READING"?"NOVEL_V6_WORKSPACE_W6_FAMILY":operation!==null?null:phase==="PRODUCTION_MIGRATION"?"NOVEL_V6_WORKSPACE_W5":phase==="PRODUCTION_READING"?"NOVEL_V6_WORKSPACE_W6":null;
 if(!prefix||!observer||phase!=="PRODUCTION_MIGRATION"&&typeof observer.inspectPhase!=="function"||typeof observer.inspectGate!=="function"||typeof observer.observeWriters!=="function"||!observer.scriptObserver)throw Error("WORKSPACE_PHASE_OBSERVER_REQUIRED");
 const keys=[prefix+"_GRANT",prefix+"_EVIDENCE","NOVEL_V6_WORKSPACE_WRITER_ROSTER","NOVEL_V6_WORKSPACE_RELEASE_RECEIPT_INDEX"],raw=v6WorkspaceControlValues(p,keys);
 const [grant,evidence,registry]=raw.slice(0,3).map(x=>JSON.parse(x||"null")),current=()=>observer.held()===true&&observer.runtimeCurrent()===true&&v6WorkspaceControlsCurrent(p,keys,raw);
 const digest=s=>Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,s,Utilities.Charset.UTF_8).map(x=>(x&255).toString(16).padStart(2,"0")).join("");
 if(!grant||!evidence||!registry||!raw[3]||!current())throw Error("WORKSPACE_PHASE_CONTROL_REQUIRED");
 const base={...observer,runtimeCurrent:current,phaseGrant:()=>grant,phaseEvidence:()=>evidence,phaseGrantCurrent:g=>current()&&S.canonical(g)===S.canonical(grant),digest,now:()=>Date.now()};
 const receipt=novelV6WorkspaceReleaseEvidenceReader_(b,budget,base),live=createV6WorkspaceLiveReleaseVerifier(S,{current,digest,now:base.now,writerRegistry:()=>registry,localTriggers:()=>v6RuntimeClockTriggers66(),readSource:(writer,expected)=>novelV6WorkspaceReadbackScriptSource_(writer,expected,budget,observer.scriptObserver),observeWriters:observer.observeWriters});
 const authority={...base,...receipt,...live};
 if(phase==="PRODUCTION_MIGRATION")authority.inspectMigrationPhase=(t,g,h,stopped)=>novelV6WorkspaceInspectMigrationPhase_(b,budget,authority,t,g,h,stopped);
 return authority;
}
function testV6WorkspaceMigrationInspector(S){
 const C=S.canonical,out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},digest=s=>{let h=2166136261;for(const x of s)h=Math.imul(h^x.charCodeAt(0),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8)},H="a".repeat(64),G="b".repeat(40),D="c".repeat(40);
 let head=G,active=true,acl=true,complete=true;
 const root={myDriveId:"drive",workspaceId:"workspace",writeRootId:"novels"},folder=(id,name,parents)=>({id,name,parents,mime:"application/vnd.google-apps.folder",ownedByMe:true,shared:false,trashed:false}),rows=[folder("drive","My Drive",[]),folder("workspace","Novel_小說工作區",["drive"]),folder("novels","小說",["workspace"])];
 const rootIO={current:()=>active,meta:k=>rows.find(x=>x.id===(k==="root"?"drive":k)),ownerOnly:()=>acl,list:k=>({complete,items:rows.filter(x=>x.parents.includes(k))})},readRoot=old=>v6WorkspaceInspectPhaseRoot(S,rootIO,root,old);
 ok("phase root derives unique owner-only workspace from actual listings",readRoot("old")?.rootId==="novels");
 rows.push(folder("alias","小說",["workspace"]));ok("phase root duplicate rejected",!readRoot("old"));rows.pop();
 acl=false;ok("phase root ACL rejected",!readRoot("old"));acl=true;complete=false;ok("phase root incomplete list rejected",!readRoot("old"));complete=true;
 ok("legacy mirror cannot be same as new root",!readRoot("novels"));
 const plan={baselineHead:G,manifestSha256:H,originalTree:D,rollbackTree:D,candidateHead:D,candidateTree:G},key=digest(C(plan)),g={phase:"PRODUCTION_MIGRATION",seal:H,writerId:"writer",sourceSha256:H,workspaceRootId:"novels",operationSeal:key},t={phase:g.phase,baseline:{gitHead:G,manifestSha256:H,legacyStateSha256:H},legacy:{mirrorRootId:"old"}},live={releaseSeal:g.seal,writerId:g.writerId,sourceSha256:g.sourceSha256,workspaceRootId:g.workspaceRootId,legacyStateSha256:H,activeWorkspaceWriters:0,legacyStillStopped:true,legacyAllWritersEnumerated:true,legacyInflight:0,legacyPendingUnpreserved:0,legacyAutoResume:false,triggerStateReadbackVerified:true,fresh:true};
 const io={digest,current:()=>active,head:()=>head,root:readRoot,input:()=>({plan,operationSeal:key}),proof:()=>({...plan,verified:true,exactScopeVerified:true,manifestExactVerified:true,immutableMovesVerified:true,parent:G,parentCount:1})},check=()=>v6WorkspaceInspectMigrationPhase(S,io,t,g,G,live);
 ok("W5 phase observes exact private baseline and fresh stopped state rather than transition flags",check()?.sourceBaselineVerified===true);
 live.legacyStateSha256=digest("changed");ok("W5 stopped state change blocks actual phase",!check());live.legacyStateSha256=H;
 const before=io.proof;io.proof=()=>({...before(),manifestExactVerified:false});ok("W5 unproven rollback or manifest blocks phase",!check());io.proof=before;
 io.proof=()=>{head=D;return before();};ok("W5 concurrent main advance blocks actual phase",!check());head=G;io.proof=before;
 io.proof=()=>{acl=false;return before();};ok("closing workspace ACL rechecked after Git proof",!check());acl=true;io.proof=before;
 let headReads=0;io.head=()=>{headReads++;return head;};io.proof=(input,guard)=>{for(let i=0;i<6000;i++)if(!guard())throw Error("guard");return before();};
 ok("full-tree proof guard is local; bounded ref read count independent of file count",check()?.verified===true&&headReads===4);
 const state=[{writerId:"a",stateSha256:H},{writerId:"b",stateSha256:H}];ok("stable stopped state commitment order independent and changes with any writer state",v6WorkspaceStoppedStateSet(S,digest,state)===v6WorkspaceStoppedStateSet(S,digest,state.slice().reverse())&&v6WorkspaceStoppedStateSet(S,digest,state)!==v6WorkspaceStoppedStateSet(S,digest,[state[0],{...state[1],stateSha256:digest("changed")}])&&!v6WorkspaceStoppedStateSet(S,digest,[state[0],state[0]]));
 return out;
}
function testV6WorkspacePhaseAuthority(S){
 const C=S.canonical,out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},digest=s=>{let h=2166136261;for(const x of s)h=Math.imul(h^x.charCodeAt(0),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8)},H="a".repeat(64),G="b".repeat(40),D="c".repeat(40);
 const workspace={rootId:"root",identityVerified:true,ancestryVerified:true},legacy={mirrorRootId:"old",allWritersEnumerated:true,actualProjectReadback:true,paused:true,inflight:0,stateReadbackVerified:true,sourceBackupVerified:true,triggerStateReadback:true,canResumeAutomatically:false,pendingUnpreserved:0},baseline={gitHead:G,legacyStateSha256:H,manifestSha256:H,rollbackVerified:true},observed={gitHead:G,legacyStateSha256:H,manifestSha256:H,legacyStillStopped:true,fresh:true,migrationReadbackVerified:true,activeWriters:0};
 let g,e,now=1000,head=G,active=true,verified=true,receiptOK=true,baselineOK=true,zero=0,checkCount=0,phase="PRODUCTION_MIGRATION";
 const expected={writerId:"writer",binding:H,policyPin:H,scopeSeal:H,operationSeal:H,workspaceRootId:"root",head:G};
 function grant(p){phase=p;e={transition:{phase:p,workspace,legacy,baseline,observed,authorization:{ownerApproved:true,phase:p,rootId:"root"}},receipts:Object.fromEntries(v6WorkspacePreactivationGates(p).map(k=>[k,H]))};const body={schema:1,mode:"WORKSPACE_PREACTIVATION_PHASE_V1",phase:p,ownerApproved:true,repository:"Secileya/Novel",ref:"main",writerId:expected.writerId,binding:H,policyPin:H,scopeSeal:H,operationSeal:H,workspaceRootId:"root",sourceSha256:H,evidenceSha256:digest(C(e)),expiresAt:100000};g={...body,seal:digest(C(body))};}
 grant(phase);
 const io={digest,now:()=>now,head:()=>head,held:()=>active,runtimeCurrent:()=>active,phaseGrant:()=>g,phaseEvidence:()=>e,phaseGrantCurrent:()=>active,verifyPreactivationReceipts:(p,r)=>{checkCount++;return receiptOK&&p===phase&&C(Object.keys(r).sort())===C(v6WorkspacePreactivationGates(p).sort());},inspectPhase:(p,t,x,h)=>({verified,phase:p,currentGitHead:h,workspaceRootId:"root",baselineManifestSha256:H,legacyStateSha256:H,rollbackVerified:true,sourceBaselineVerified:baselineOK,workspace,legacy,observed}),preactivationState:()=>({releaseSeal:g.seal,writerId:g.writerId,sourceSha256:H,workspaceRootId:"root",activeWorkspaceWriters:zero,legacyStillStopped:true,legacyAllWritersEnumerated:true,legacyInflight:0,legacyPendingUnpreserved:0,legacyAutoResume:false,triggerStateReadbackVerified:true,fresh:true})};
 const check=(x=expected,p=phase)=>v6WorkspacePhaseCurrent(S,io,p,x);
 ok("migration W4 only and independently stopped state",check()&&checkCount===1);
 ok("exact operation and root scope",!check({...expected,operationSeal:digest("other")})&&!check({...expected,workspaceRootId:"foreign"}));
 ok("cannot authorize final author release",!check(expected,"PRODUCTION_ACTIVATE")&&!v6WorkspaceAuthorReleaseCurrent(S,{...io,releaseGrant:()=>g,releaseEvidence:()=>e},expected));
 receiptOK=false;ok("missing independent predecessor receipt held",!check());receiptOK=true;
 verified=false;ok("independent phase artifact inspector mandatory",!check());verified=true;
 baselineOK=false;ok("source baseline not verified held",!check());baselineOK=true;
 const inspectRoot=io.inspectPhase;io.inspectPhase=(...args)=>({...inspectRoot(...args),workspace:{...workspace,rootId:"foreign"}});ok("inspected root cannot differ from grant",!check());io.inspectPhase=inspectRoot;
 zero=1;ok("active scheduler prevents preactivation",!check());zero=0;
 head=D;ok("migration cannot rebase approved expected head",!check({...expected,head:D})&&!check());head=G;
 grant("PRODUCTION_READING");ok("W6 needs no W6 or W7 receipt",check());
 head=D;ok("W6 may advance only with independently proven source baseline",check({...expected,head:D}));baselineOK=false;ok("mere new head not sufficient",!check({...expected,head:D}));baselineOK=true;head=G;
 ok("W6 cannot borrow W5 grant",!check(expected,"PRODUCTION_MIGRATION"));
 e.receipts.W6_AI_READING=H;ok("sealed evidence change rejected",!check());grant("PRODUCTION_READING");
 now=100001;ok("expired grant blocked",!check());now=1000;
 active=false;ok("revocation blocks",!check());active=true;
 const inspect=io.inspectPhase;io.inspectPhase=(...args)=>{head=D;return inspect(...args);};ok("head change during independent inspection rejected",!check());head=G;io.inspectPhase=inspect;
 io.preactivationState=()=>{now+=120001;return null;};ok("long or missing live observation held",!check());
 return out.concat(testV6WorkspaceMigrationInspector(S));
}

// Existing activation config is saved only after the independent full
// acceptance. Staging alone is not acceptance. Bind the exact current
// receipt index, roster, release, owner and stage to that config.
function v6WorkspaceActivatedHistoryCurrent(S,digest,cfg,stage,registry,grant,evidence,index){
 const C=S.canonical,H=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),valid=x=>{if(!x||!H(x.seal))return false;const {seal,...body}=x;return digest(C(body))===seal;},a=cfg?.unifiedAcceptance;
 if(!a||Object.keys(a).sort().join(",")!=="acceptedAt,ownerPrincipalSha256,receiptIndexSha256,releaseSeal,rosterSeal,stageSeal"||
  !Number.isSafeInteger(a.acceptedAt)||a.acceptedAt<0||!H(a.ownerPrincipalSha256)||!valid(stage)||!valid(registry)||!valid(grant)||!valid(index)||!evidence||
  Object.keys(stage).sort().join(",")!=="configSha256,intervalMinutes,kind,pausedRosterSeal,phase,releaseSeal,schema,seal,triggerId,writerId"||
  stage.schema!==1||stage.kind!=="WORKSPACE_UNIFIED_CLOCK_STAGE_V1"||stage.phase!=="CLOCK_OBSERVED"||
  cfg?.enabled!==true||cfg.scheduleApproved!==true||!v6UnifiedActivationPausedConfig(S,digest,cfg,stage)||
  stage.writerId!==grant.writerId||registry.writerId!==grant.writerId||registry.triggerId!==stage.triggerId||
  typeof stage.triggerId!=="string"||!stage.triggerId||stage.releaseSeal!==grant.seal||
  registry.mode!=="WORKSPACE_WRITER_ROSTER_V1"||registry.ownerApproved!==true||
  registry.sourceSha256!==grant.sourceSha256||registry.binding!==grant.binding||registry.workspaceRootId!==grant.workspaceRootId||
  grant.mode!=="WORKSPACE_AUTHOR_RELEASE_V1"||grant.ownerApproved!==true||grant.repository!=="Secileya/Novel"||grant.ref!=="main"||
  grant.evidenceSha256!==digest(C(evidence))||a.stageSeal!==stage.seal||a.rosterSeal!==registry.seal||a.releaseSeal!==grant.seal||a.receiptIndexSha256!==digest(C(index)))return false;
 const {seal,...body}=registry;
 return stage.pausedRosterSeal===digest(C({...body,triggerId:null}));
}
function novelV6WorkspaceReleaseAuthority_(b,budget,observer,daily=false){
 if(typeof observer?.forAuthority==="function"){const outer=observer.runtimeCurrent,held=observer.held;if(typeof outer!=="function"||typeof held!=="function")throw Error("WORKSPACE_RUNTIME_OBSERVER_TRANSPORT_REQUIRED");const guard=()=>held()===true&&outer()===true,adapted=observer.forAuthority(guard,budget);if(!adapted)throw Error("WORKSPACE_RUNTIME_OBSERVER_TRANSPORT_REQUIRED");observer={...observer,...adapted,runtimeCurrent:()=>guard()&&adapted.runtimeCurrent()===true};}
 const S=NovelV5Store,p=PropertiesService.getScriptProperties(),keys=["NOVEL_V6_WORKSPACE_RELEASE_GRANT","NOVEL_V6_WORKSPACE_RELEASE_EVIDENCE","NOVEL_V6_WORKSPACE_WRITER_ROSTER","NOVEL_V6_WORKSPACE_RELEASE_RECEIPT_INDEX"],raw=v6WorkspaceControlValues(p,keys);
 const [grant,evidence,registry]=raw.slice(0,3).map(x=>JSON.parse(x||"null"));
 const current=()=>observer.held()===true&&observer.runtimeCurrent()===true&&v6WorkspaceControlsCurrent(p,keys,raw);
 const digest=s=>Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,s,Utilities.Charset.UTF_8).map(x=>(x&255).toString(16).padStart(2,"0")).join("");
 if(!grant||!evidence||!registry||!raw[3]||!current())throw Error("WORKSPACE_RELEASE_CONTROL_REQUIRED");
 const base={...observer,held:observer.held,runtimeCurrent:current,releaseGrant:()=>grant,releaseEvidence:()=>evidence,releaseGrantCurrent:g=>current()&&S.canonical(g)===S.canonical(grant),digest};
 // Only the actual runtime opts into historical acceptance reuse.
 // Never inherit an injected acceptance callback from the observer.
 delete base.historicalAcceptanceCurrent;
 if(daily===true){
  const controls=["NOVEL_V6_RUNTIME_CONFIG","NOVEL_V6_UNIFIED_CLOCK_STAGE_V1"],values=v6WorkspaceControlValues(p,controls);
  const cfg=JSON.parse(values[0]||"null"),stage=JSON.parse(values[1]||"null"),index=JSON.parse(raw[3]||"null");
  const accepted=v6WorkspaceActivatedHistoryCurrent(S,digest,cfg,stage,registry,grant,evidence,index);
  base.historicalAcceptanceCurrent=g=>accepted&&current()&&S.canonical(g)===S.canonical(grant)&&v6WorkspaceControlsCurrent(p,controls,values);
 }
 const receipt=novelV6WorkspaceReleaseEvidenceReader_(b,budget,base),live=createV6WorkspaceLiveReleaseVerifier(S,{current,digest,now:()=>Date.now(),writerRegistry:()=>registry,localTriggers:()=>v6RuntimeClockTriggers66(),readSource:(writer,expected)=>novelV6WorkspaceReadbackScriptSource_(writer,expected,budget,observer.scriptObserver),observeWriters:observer.observeWriters,...(daily===true?{historicalAcceptanceCurrent:base.historicalAcceptanceCurrent}:{})});
 return {...base,...receipt,...live};
}
function testV6WorkspaceLiveReleaseVerifier(S){
 const C=S.canonical,out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},H="a".repeat(64),digest=s=>{let h=2166136261;for(const x of s)h=Math.imul(h^x.charCodeAt(0),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8)},g={seal:H,writerId:"new",sourceSha256:H,binding:H,workspaceRootId:"root"};
 const body={schema:1,mode:"WORKSPACE_WRITER_ROSTER_V1",ownerApproved:true,writerId:"new",binding:H,workspaceRootId:"root",sourceSha256:H,manifestSha256:H,fileSetSha256:H,sourceCommit:"a".repeat(40),triggerId:"clock",legacy:[{writerId:"old1",stoppedSourceSha256:H,stoppedStateSha256:H,handlers:["syncQuick","syncHourly","syncNovelBothWays"]},{writerId:"old2",stoppedSourceSha256:H,stoppedStateSha256:H,handlers:["fullNovelSyncNow"]}]},registry={...body,seal:digest(C(body))};
 let now=1000000,active=true,roster=[{id:"clock",handler:"novelV6RuntimeTick",clock:true}],source={verified:true,writerId:"new",codeSha256:H,manifestSha256:H,fileSetSha256:H,sourceCommit:registry.sourceCommit},observed={registrySeal:registry.seal,allPrincipalsEnumerated:true,allProjectsEnumerated:true,activeWorkspaceWriters:1,observedAt:now,legacy:registry.legacy.map(x=>({writerId:x.writerId,observationSource:"INDEPENDENT_PROJECT_AND_EXECUTION_READBACK",observedAt:now,sourceSha256:H,stateSha256:H,reviewedHandlers:x.handlers,allPrincipalsEnumerated:true,activeTriggers:[],inflight:0,pendingUnpreserved:0,paused:true,autoResume:false}))};
 const io={current:()=>active,digest,now:()=>now,writerRegistry:()=>registry,localTriggers:()=>roster,readSource:()=>source,observeWriters:()=>observed},v=createV6WorkspaceLiveReleaseVerifier(S,io),check=()=>v.liveReleaseState(g);
 ok("separate current source, local trigger and independently observed legacy roster compose",check()?.fresh===true);
 observed.allPrincipalsEnumerated=false;ok("local trigger visibility is not global proof",!check());observed.allPrincipalsEnumerated=true;
 observed.legacy[1].activeTriggers=["fullNovelSyncNow"];ok("legacy trigger restarted blocks",!check());observed.legacy[1].activeTriggers=[];
 observed.legacy[0].inflight=1;ok("inflight blocks",!check());observed.legacy[0].inflight=0;
 observed.legacy[0].pendingUnpreserved=1;ok("unpreserved pending blocks",!check());observed.legacy[0].pendingUnpreserved=0;
 observed.legacy[0].autoResume=true;ok("auto resume blocks",!check());observed.legacy[0].autoResume=false;
 now+=120001;ok("stale observation blocks",!check());now-=120001;
 observed.legacy.pop();ok("missing legacy writer blocks",!check());observed.legacy.push({writerId:"old2",observationSource:"INDEPENDENT_PROJECT_AND_EXECUTION_READBACK",observedAt:now,sourceSha256:H,stateSha256:H,reviewedHandlers:["fullNovelSyncNow"],allPrincipalsEnumerated:true,activeTriggers:[],inflight:0,pendingUnpreserved:0,paused:true,autoResume:false});
 roster.push({id:"extra",handler:"novelV6RuntimeTick",clock:true});ok("duplicate local trigger blocks",!check());roster.pop();
 source.codeSha256=digest("changed");ok("installed source change blocks",!check());source.codeSha256=H;
 source.fileSetSha256=digest("changed parts");ok("installed part set drift blocks",!check());source.fileSetSha256=H;
 source.sourceCommit="b".repeat(40);ok("installed generated source header drift blocks",!check());source.sourceCommit=registry.sourceCommit;
 observed.activeWorkspaceWriters=2;ok("second workspace writer blocks",!check());observed.activeWorkspaceWriters=1;
 // Emulate remote observation completing after the initial clock read.
 io.observeWriters=()=>{now+=50;observed.observedAt=now;for(const x of observed.legacy)x.observedAt=now;return observed;};
 ok("fresh provider observation after request start passes",check()?.fresh===true);
 io.observeWriters=()=>{observed.observedAt=now+1;return observed;};ok("future observation rejected",!check());
 io.observeWriters=()=>{now+=120001;observed.observedAt=now;for(const x of observed.legacy)x.observedAt=now;return observed;};ok("overlong verification rejected even with fresh result",!check());
 io.observeWriters=()=>{observed.observedAt=now;for(const x of observed.legacy)x.observedAt=now;observed.legacy[0].observedAt=now-119999;return observed;};
 let reads=0;io.localTriggers=()=>{if(++reads===2)now+=2;return roster;};ok("individual evidence expiry during final trigger read blocked",!check());
 io.localTriggers=()=>roster;io.observeWriters=()=>{now--;observed.observedAt=now;for(const x of observed.legacy)x.observedAt=now;return observed;};ok("clock regression rejected",!check());
 io.observeWriters=()=>{observed.observedAt=now;for(const x of observed.legacy)x.observedAt=now;return observed;};
 // The preactivation roster is distinct from the active one; a missing
 // trigger is required here and never accepted by final release.
 const preBody={...body,triggerId:null},pre={...preBody,seal:digest(C(preBody))};
 io.writerRegistry=()=>pre;roster=[];observed.registrySeal=pre.seal;observed.activeWorkspaceWriters=0;
 ok("preactivation verifies stopped legacy and zero active workspace writers",v.preactivationState(g)?.activeWorkspaceWriters===0);
 ok("preactivation roster never grants final live release",!check());
 observed.activeWorkspaceWriters=1;ok("preactivation rejects active workspace writer",!v.preactivationState(g));observed.activeWorkspaceWriters=0;
 roster=[{id:"clock",handler:"novelV6RuntimeTick",clock:true}];ok("preactivation refuses even one local trigger",!v.preactivationState(g));roster=[];
 observed.legacy[0].pendingUnpreserved=1;ok("preactivation also requires legacy drain",!v.preactivationState(g));observed.legacy[0].pendingUnpreserved=0;
 // Full release accepts the retired path only for the exact inert source,
 // an owner-pinned cutover, and the explicitly differentiated coverage.
 const inert=v6WorkspaceProjectSourceDigest(S,{digest},"old1",{scriptId:"old1",files:v6WorkspaceLegacyRetirementFiles()}).sha256,retiredBody={...body,legacy:[{...body.legacy[0],stoppedSourceSha256:inert,retirementSeal:H},body.legacy[1]]},retired={...retiredBody,seal:digest(C(retiredBody))};
 io.writerRegistry=()=>retired;roster=[{id:"clock",handler:"novelV6RuntimeTick",clock:true}];observed.registrySeal=retired.seal;observed.activeWorkspaceWriters=1;
 observed.legacy[0]={...observed.legacy[0],sourceSha256:inert,observationSource:"INDEPENDENT_RETIRED_SOURCE_AND_CUTOVER_READBACK",retiredSourceVerified:true,cutoverSeal:H,cutoverObservedAt:now-86400000,triggerCoverage:"CUTOVER_STOPPED_INERT_SOURCE"};
 // Fixture clock is made sufficiently large for a historical cutover.
 now+=86400000;observed.legacy[0].cutoverObservedAt=now-86400000;
 const vret=check();ok("final release distinguishes historical trigger census and current inert code",vret?.fresh===true&&vret.legacyTriggerCoverage==="CUTOVER_STOPPED_AND_LIVE_INERT_SOURCE"&&vret.legacyLiveTriggerEnumerationVerified===false);
 observed.legacy[0].cutoverSeal="b".repeat(64);ok("final release denies a different retirement record",!check());observed.legacy[0].cutoverSeal=H;
 const alteredBody={...retiredBody,legacy:[{...retiredBody.legacy[0],stoppedSourceSha256:H},retiredBody.legacy[1]]},altered={...alteredBody,seal:digest(C(alteredBody))};
 io.writerRegistry=()=>altered;observed.registrySeal=altered.seal;observed.legacy[0].sourceSha256=H;
 ok("even a matching observer summary cannot label arbitrary active source retired",!check());
 // Daily runtime uses prior independent cutover plus actual inert source
 // observations; no simulated current other-principal enumeration.
 const bothBody={...body,legacy:body.legacy.map((x,i)=>({...x,stoppedSourceSha256:v6WorkspaceProjectSourceDigest(S,{digest},x.writerId,{scriptId:x.writerId,files:v6WorkspaceLegacyRetirementFiles()}).sha256,retirementSeal:digest("retired"+i)}))},both={...bothBody,seal:digest(C(bothBody))};
 let historyCurrent=true;
 io.writerRegistry=()=>both;io.localTriggers=()=>roster;roster=[{id:"clock",handler:"novelV6RuntimeTick",clock:true}];
 observed={registrySeal:both.seal,allPrincipalsEnumerated:false,historicalPrincipalCoverage:true,allProjectsEnumerated:true,activeWorkspaceWriters:1,observedAt:now,legacy:both.legacy.map(x=>({writerId:x.writerId,observationSource:"ACTIVATED_CUTOVER_AND_LIVE_INERT_SOURCE",observedAt:now,sourceSha256:x.stoppedSourceSha256,stateSha256:x.stoppedStateSha256,retiredSourceVerified:true,cutoverSeal:x.retirementSeal,activationVerifiedAt:now-1,versionedDeployments:0,entryPoints:0,nonterminalProcesses:0}))};
 io.observeWriters=()=>observed;
 const daily=createV6WorkspaceLiveReleaseVerifier(S,{...io,historicalAcceptanceCurrent:()=>historyCurrent});
 ok("daily current source plus inert old writers accepts pinned historical cutover",daily.liveReleaseState(g)?.legacyTriggerCoverage==="ACTIVATED_HISTORICAL_CUTOVER_AND_LIVE_INERT_SOURCE"&&daily.liveReleaseState(g)?.legacyLiveTriggerEnumerationVerified===false&&!check());
 historyCurrent=false;ok("daily history revocation stops live authorization",!daily.liveReleaseState(g));historyCurrent=true;
 observed.legacy[0].nonterminalProcesses=1;ok("daily actual old in-flight execution blocks",!daily.liveReleaseState(g));observed.legacy[0].nonterminalProcesses=0;
 observed.legacy[0].sourceSha256=H;ok("daily old executable drift blocks",!daily.liveReleaseState(g));observed.legacy[0].sourceSha256=both.legacy[0].stoppedSourceSha256;
 ok("daily path cannot satisfy owner preactivation",!daily.preactivationState(g));
 active=false;ok("revocation blocks",!check()&&!v.preactivationState(g));
 return out;
}
