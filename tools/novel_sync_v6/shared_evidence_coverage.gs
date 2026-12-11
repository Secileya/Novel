/* Private, read-only, fixed-pin bundle coverage. This is a page of actual
 * preserved object readbacks, not a live source or complete history claim. */
function v6SharedEvidenceCoveragePage(S,io,b,table,parent,request){
 const same=(x,y)=>S.canonical(x)===S.canonical(y),hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),scope="v6_shared_preservation",out=(status,extra={})=>({status,overall:"PARTIAL",authority:"SHARED_PRIVATE_DIAGNOSTIC_ONLY",currentSourceVerified:false,publicAuthorized:false,nativeBundleComplete:false,attachmentsVerified:false,revisionHistoryVerified:false,renderVerified:false,...extra});
 if(!request||!Number.isSafeInteger(request.offset)||request.offset<0||!Number.isSafeInteger(request.limit)||request.limit<1||request.limit>8||request.offset>8194||request.offset>0&&!hex(request.pin)||request.pin!==undefined&&!hex(request.pin)||!v6SharedPreservationJobs(S,table).some(j=>same(j,parent))||parent.representation!=="DOCS_EVIDENCE_BUNDLE")throw Error("V6_SHARED_COVERAGE_REQUEST");
 if(!io.current()||!io.checkBinding(b))throw Error("V6_SHARED_COVERAGE_BINDING");
 const m=v6SharedPreservationApprovalIdentity(parent),ptr=io.head(scope),seal=io.head(scope+"_binding"),expected=io.digestText(S.canonical({writerId:b.writerId,rootId:b.rootId,folderId:b.folderId,journalFolderId:b.journalFolderId}));
 if(!ptr&&!seal)return out("SHARED_COVERAGE_NO_JOURNAL",{rows:[],nextOffset:null});
 if(!ptr||!seal||seal.digest!==expected)throw Error("V6_SHARED_COVERAGE_SEAL");
 const store=S.build(io,scope);
 return store.withPinnedManifest(()=>{
 const header=store.loadHeader();
 if(!header||!same(header.ptr,ptr)||header.state.binding!==expected)throw Error("V6_SHARED_COVERAGE_POINTER");
 const pin=io.digestText(S.canonical(["V6_SHARED_EVIDENCE_COVERAGE",table.digest,table.revision,parent,ptr,expected]));
 if(!hex(pin)||request.pin!==undefined&&request.pin!==pin)throw Error("V6_SHARED_COVERAGE_PIN");
 const stable=()=>io.current()&&io.checkBinding(b)&&same(io.head(scope),ptr)&&same(io.head(scope+"_binding"),seal);
 const {captureImages,captureRevisionExports,...base}=parent,make=(representation,item)=>({...base,representation,...(item===undefined?{}:{item})}),sj=make("DOCS_STRUCTURE"),ij=make("DOCS_REVISION_INDEX");
 const key=j=>v6SharedEvidenceKey(S,io.digestText,b,j);
 function read(j){
  if(!stable())throw Error("V6_SHARED_COVERAGE_CHANGED");
  const k=key(j),load=store.loadKeys([k]);
  if(!load||!same(load.ptr,ptr)||load.state.revision!==header.state.revision)throw Error("V6_SHARED_COVERAGE_POINTER");
  const r=load.state.rows[k],base={key:k,representation:j.representation,item:j.item||""};
  if(!r)return {row:{...base,status:"MISSING_RECEIPT"},receipt:null,bytes:null};
  if(!v6SharedEvidenceRecordValid(S,b,r)||r.key!==k||!same(r.sourceIdentity,m)||r.sourceScope!==j.sourceScope||r.representation!==j.representation||r.item!==(j.item||""))throw Error("V6_SHARED_COVERAGE_ROW");
  if(r.status!=="PRIVATE_VERIFIED")return {row:{...base,status:"WRITE_INTENT_ONLY"},receipt:r,bytes:null};
  const exact=t=>t&&t.id===r.objectId&&t.name===r.name&&t.mime===r.mime&&t.version===r.destinationVersion&&t.ownedByMe===true&&t.shared===false&&t.trashed===false&&!t.driveId&&same(t.parents,[b.folderId])&&t.appProperties?.novelV6Writer===b.writerId&&t.appProperties?.novelV6Intent===k;
  try{
   const t=io.meta(r.objectId,true);
   if(!t)return {row:{...base,status:"VERIFIED_OBJECT_MISSING"},receipt:r,bytes:null};
   if(!exact(t)||io.ownerOnly(r.objectId)!==true)return {row:{...base,status:"PRIVATE_LOCATION_OR_PERMISSION_REVIEW"},receipt:r,bytes:null};
   const x=io.readPrivate(r.objectId,b);
   if(!x)return {row:{...base,status:"VERIFIED_OBJECT_MISSING"},receipt:r,bytes:null};
   if(!exact(x.meta)||!x.bytes||x.bytes.length!==r.bytes||io.digestBytes(x.bytes)!==r.sha256||!exact(io.meta(r.objectId,true))||io.ownerOnly(r.objectId)!==true)return {row:{...base,status:"PRIVATE_BYTES_OR_VERSION_REVIEW"},receipt:r,bytes:null};
   if(!stable())throw Error("V6_SHARED_COVERAGE_CHANGED");
   return {row:{...base,status:"PRIVATE_BYTES_RECHECKED",sha256:r.sha256,bytes:r.bytes},receipt:r,bytes:x.bytes};
  }catch(e){if(!e?.v5Deferred&&[403,404].includes(Number(e?.httpStatus||e?.statusCode||e?.code)))return {row:{...base,status:"PRIVATE_ACCESS_REVIEW"},receipt:r,bytes:null};throw e;}
 }
 const s=read(sj),i=read(ij),children=[];
 let structureManifestVerified=false,revisionManifestVerified=false,unresolvedCount=null;
 if(s.bytes){
  const doc=JSON.parse(v6StrictUtf8(s.bytes)),plan=v6NativeEvidencePlan(doc,true),proof=v6NativeCopyCandidateStructure(m,doc,io.digestText),summary=s.receipt.summary,loc=plan.images.map(x=>x.locator);
  if(proof.sha256!==summary.structureSha256||!same(loc,summary.imageLocators)||!same(plan.unresolved,summary.unresolved)||doc.documentId!==m.id||proof.tabs!==summary.apiTabs||plan.images.some(x=>x.uri!=="TEMPORARY_URI_OMITTED"))throw Error("V6_SHARED_COVERAGE_STRUCTURE_MANIFEST");
  if(loc.length>4096||new Set(loc).size!==loc.length||loc.some(x=>!v6SharedEvidenceItem("DOCS_IMAGE",x)))throw Error("V6_SHARED_COVERAGE_IMAGE_LIST");
  structureManifestVerified=true;unresolvedCount=plan.unresolved.length;if(captureImages)for(const x of loc)children.push(make("DOCS_IMAGE",x));
 }
 if(i.bytes){
  const z=JSON.parse(v6StrictUtf8(i.bytes)),summary=i.receipt.summary;
  if(z.sourceId!==m.id||z.sourceVersion!==m.version||z.apiPagesComplete!==true||z.providerHistoryMayBeIncomplete!==true||z.revisionContentVerified!==false||!Array.isArray(z.rows)||z.rows.length>4096)throw Error("V6_SHARED_COVERAGE_REVISION_MANIFEST");
  const ids=z.rows.map(r=>r.id);
  if(new Set(ids).size!==ids.length||ids.some(x=>!v6SharedEvidenceItem("DOCS_REVISION_DOCX",x))||!same(ids,summary.revisionIds)||summary.apiPagesComplete!==true)throw Error("V6_SHARED_COVERAGE_REVISION_LIST");
  revisionManifestVerified=true;if(captureRevisionExports)for(const x of ids)children.push(make("DOCS_REVISION_DOCX",x));
 }
 // An unreadable manifest means the denominator is unknown, so cannot page a
 // changing partial child list as if it were complete.
 const manifests=[s.row,i.row],known=structureManifestVerified&&revisionManifestVerified;
 if(!known){if(request.offset!==0)throw Error("V6_SHARED_COVERAGE_DENOMINATOR");if(!stable())throw Error("V6_SHARED_COVERAGE_CHANGED");return out("SHARED_COVERAGE_MANIFEST_REVIEW",{pin,manifests,denominatorKnown:false,rows:[],nextOffset:null,unresolvedCount});}
 if(request.offset>children.length)throw Error("V6_SHARED_COVERAGE_OFFSET");
 const selected=children.slice(request.offset,request.offset+request.limit),rows=selected.map(j=>{const x=read(j);if(!x.bytes)return x.row;const q=x.receipt.summary;if(j.representation==="DOCS_IMAGE"&&(q.structureSha256!==s.receipt.summary.structureSha256||q.locator!==j.item||v6ImageSignature(x.bytes,x.receipt.mime)!==true))return {...x.row,status:"IMAGE_STRUCTURE_OR_SIGNATURE_REVIEW"};if(j.representation==="DOCS_REVISION_DOCX"&&(q.revisionId!==j.item||q.providerHistoryMayBeIncomplete!==true||x.bytes.length<4||[80,75,3,4].some((v,i)=>(x.bytes[i]&255)!==v)))return {...x.row,status:"REVISION_ID_OR_SIGNATURE_REVIEW"};return x.row;}),counts={};
 for(const r of rows)counts[r.status]=(counts[r.status]||0)+1;
 if(!stable())throw Error("V6_SHARED_COVERAGE_CHANGED");
 return out("SHARED_COVERAGE_PAGE_RECHECKED",{pin,manifests,denominatorKnown:true,approvedChildren:children.length,imagesApproved:captureImages,revisionsApproved:captureRevisionExports,unresolvedCount,offset:request.offset,rows,counts,nextOffset:request.offset+rows.length<children.length?request.offset+rows.length:null,wholeBundleVerified:false,providerHistoryMayBeIncomplete:true});
 });
}
function testV6SharedEvidenceCoverage(S){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},fail=f=>{try{f();return false;}catch(e){return true;}},clone=x=>JSON.parse(JSON.stringify(x)),digest=s=>{let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);},encode=s=>{const a=[];for(const c of s){const n=c.codePointAt(0);if(n<128)a.push(n);else if(n<2048)a.push(192|n>>6,128|n&63);else if(n<65536)a.push(224|n>>12,128|n>>6&63,128|n&63);else a.push(240|n>>18,128|n>>12&63,128|n>>6&63,128|n&63);}return a;},hash=b=>digest(JSON.stringify(Array.from(b)));
 const b={writerId:"writer",rootId:"root",folderId:"private",journalFolderId:"journal",approved:true,scope:"PRIVATE_ISOLATED",maxBytes:1024*1024,allowInitialize:true},parent={sourceId:"source",sourceVersion:"7",sourceName:"doc",sourceMime:"application/vnd.google-apps.document",sourceParents:[],sourceDriveId:null,sourceScope:"v6_shared_visible",representation:"DOCS_EVIDENCE_BUNDLE",privateApproved:true,publicPlacementRequested:false,captureImages:true,captureRevisionExports:true},table={schema:1,ownerApproved:true,authority:"SHARED_PRIVATE_PRESERVATION_ONLY",revision:1,digest:"a".repeat(64),jobs:[parent]},m=v6SharedPreservationApprovalIdentity(parent),{captureImages,captureRevisionExports,...base}=parent,make=(representation,item)=>({...base,representation,...(item===undefined?{}:{item})});
 function fixture(){
  const heads=new Map(),objects=new Map(),dest=new Map();let seq=0;const f={dest,reads:0,current:true,owner:true};
  const storage={digest,lock:fn=>fn(),head:k=>heads.get(k)||null,setHead:(k,v)=>heads.set(k,clone(v)),put:(s,v)=>{const k="o"+(++seq);objects.set(k,v);return k;},get:k=>objects.get(k)};
  f.io={...storage,digestText:digest,digestBytes:hash,current:()=>f.current,checkBinding:()=>true,meta:k=>dest.has(k)?clone(dest.get(k).meta):null,ownerOnly:()=>f.owner,readPrivate:k=>{f.reads++;return dest.has(k)?clone(dest.get(k)):null;}};
  const j=buildV6TransferJournal(S,storage,b,"v6_shared_preservation");
  f.add=(job,mime,bytes,summary,verified=true)=>{
   const key=v6SharedEvidenceKey(S,digest,b,job),ext=v6SharedEvidenceExt(mime),objectId="object"+(++seq),row={key,sourceId:m.id,sourceVersion:m.version,sourceIdentity:m,sourceScope:parent.sourceScope,representation:job.representation,item:job.item||"",mime,path:"PRIVATE_SHARED/source/7/EVIDENCE/"+job.representation+"_"+key+"."+ext,name:"V6_SHARED_EVIDENCE_"+key+"."+ext,authority:"SHARED_PRIVATE_PRESERVATION_ONLY",objectId,sha256:hash(bytes),bytes:bytes.length,summary,status:"WRITE_INTENT"};
   j.lock(()=>{j.put(key,row);if(verified)j.put(key,{...row,status:"PRIVATE_VERIFIED",destinationVersion:"1"});});
   dest.set(objectId,{meta:{id:objectId,name:row.name,mime,version:"1",ownedByMe:true,shared:false,trashed:false,parents:[b.folderId],appProperties:{novelV6Writer:b.writerId,novelV6Intent:key}},bytes});return objectId;
  };
  f.manifests=(revisionIds=["r1","r2"])=>{
   const doc={documentId:"source",tabs:[{tabProperties:{tabId:"tab"},documentTab:{body:{content:[{paragraph:{elements:[{textRun:{content:"甲\n"}}]}}]},inlineObjects:{a:{inlineObjectProperties:{embeddedObject:{imageProperties:{contentUri:"https://lh3.googleusercontent.com/private"}}}}}}}]};
   const plan=v6NativeEvidencePlan(doc,true),proof=v6NativeCopyCandidateStructure(m,doc,digest);f.loc=plan.images[0].locator;f.structureHash=proof.sha256;
   f.structure=f.add(make("DOCS_STRUCTURE"),"application/json",encode(S.canonical(plan.sanitized)),{structureSha256:proof.sha256,apiTabs:proof.tabs,imageLocators:[f.loc],unresolved:plan.unresolved});
   const index={sourceId:m.id,sourceVersion:m.version,rows:revisionIds.map(id=>({id})),apiPagesComplete:true,providerHistoryMayBeIncomplete:true,revisionContentVerified:false};
   f.index=f.add(make("DOCS_REVISION_INDEX"),"application/json",encode(S.canonical(index)),{apiPagesComplete:true,revisionIds});
  };
  f.page=(request={offset:0,limit:8},p=parent,t=table)=>v6SharedEvidenceCoveragePage(S,f.io,b,t,p,request);return f;
 }
 let f=fixture();ok("absent journal explicit no denominator",f.page().status==="SHARED_COVERAGE_NO_JOURNAL");
 f.manifests();let r=f.page();ok("verified manifests measure three approved children, missing are counted",r.denominatorKnown&&r.approvedChildren===3&&r.counts.MISSING_RECEIPT===3&&!r.wholeBundleVerified);
 ok("manifest bytes re-read rather than trusting summary",f.reads===2);
 const pin=r.pin;f.image=f.add(make("DOCS_IMAGE",f.loc),"image/png",[137,80,78,71,13,10,26,10],{structureSha256:f.structureHash,locator:f.loc});
 ok("changed journal invalidates previous page pin",fail(()=>f.page({offset:0,limit:1,pin})));
 f.rev=f.add(make("DOCS_REVISION_DOCX","r1"),"application/vnd.openxmlformats-officedocument.wordprocessingml.document",[80,75,3,4],{},false);
 r=f.page({offset:0,limit:1});ok("page reports exact bytes and continuation",r.rows[0].status==="PRIVATE_BYTES_RECHECKED"&&r.nextOffset===1);
 const next=f.page({offset:r.nextOffset,limit:2,pin:r.pin});ok("intent and missing distinguished",next.counts.WRITE_INTENT_ONLY===1&&next.counts.MISSING_RECEIPT===1&&next.nextOffset===null);
 ok("no global proof even with measured page",!next.currentSourceVerified&&!next.attachmentsVerified&&!next.revisionHistoryVerified&&!next.publicAuthorized);
 ok("continuation requires pin",fail(()=>f.page({offset:1,limit:2})));
 f.dest.get(f.image).meta.shared=true;const reads=f.reads;r=f.page();ok("changed permission prevents object byte read",r.rows[0].status==="PRIVATE_LOCATION_OR_PERMISSION_REVIEW"&&f.reads===reads+2);
 f.dest.get(f.image).meta.shared=false;f.dest.get(f.image).bytes[0]=0;r=f.page();ok("changed bytes detected",r.rows[0].status==="PRIVATE_BYTES_OR_VERSION_REVIEW");
 f.dest.delete(f.image);r=f.page();ok("verified object missing separate from missing receipt",r.rows[0].status==="VERIFIED_OBJECT_MISSING");
 f.dest.delete(f.structure);r=f.page();ok("unreadable manifest denominator unknown",r.status==="SHARED_COVERAGE_MANIFEST_REVIEW"&&!r.denominatorKnown&&!r.rows.length);
 ok("unknown denominator cannot continue",fail(()=>f.page({offset:1,limit:2,pin:r.pin})));
 f=fixture();f.manifests();const restricted={...parent,captureImages:false,captureRevisionExports:false};r=f.page({offset:0,limit:8},restricted,{...table,jobs:[restricted]});ok("withheld child classes are not implicitly approved",r.approvedChildren===0&&!r.imagesApproved&&!r.revisionsApproved&&!r.wholeBundleVerified);
 ok("arbitrary unapproved parent denied",fail(()=>f.page({offset:0,limit:8},{...parent,sourceVersion:"8"})));
 f.current=false;ok("control change blocks reads",fail(()=>f.page()));
 const clock={now:1000},opts=()=>({now:clock.now,limit:1,recheckMs:3600000,initializeApproved:true}),run=(f,t=table,o=opts())=>v6SharedCoverageStep(S,f.io,b,t,o),check=(f)=>S.build(f.io,"v6_shared_coverage").load(),record=f=>Object.values(check(f).state.rows)[0];
 f=fixture();ok("aggregate absent evidence does not initialize",run(f).status==="SHARED_COVERAGE_NO_JOURNAL"&&!f.io.head("v6_shared_coverage"));
 f.manifests();ok("aggregate explicit initialization approval required",run(f,table,{...opts(),initializeApproved:false}).status==="SHARED_COVERAGE_SETUP_REQUIRED");
 let a=run(f);ok("first real page committed with exact denominator",a.sharedCoverageProgress.processed===1&&a.sharedCoverageProgress.total===3&&record(f).counts.MISSING_RECEIPT===1);
 const oldPtr=record(f).pointer,oldChain=record(f).chain;
 f.image=f.add(make("DOCS_IMAGE",f.loc),"image/png",[137,80,78,71,13,10,26,10],{structureSha256:f.structureHash,locator:f.loc});
 a=run(f);ok("immutable old snapshot resumes despite append elsewhere",a.sharedCoverageProgress.processed===2&&a.sharedCoverageProgress.snapshotAdvanced&&S.canonical(record(f).pointer)===S.canonical(oldPtr)&&record(f).chain!==oldChain);
 a=run(f);ok("pass records three distinct offsets without claiming live proof",a.sharedCoverageProgress.passRecorded&&record(f).counts.MISSING_RECEIPT===3&&!a.currentSourceVerified&&!a.sharedCoverageProgress.attachmentsVerified);
 a=run(f);ok("advanced snapshot cache explicitly historical and rate-limited",a.status==="SHARED_COVERAGE_CACHED_HISTORY"&&a.sharedCoverageProgress.snapshotAdvanced);clock.now+=3600000;
 a=run(f);ok("advanced evidence starts a new pass, not mixed counts",a.sharedCoverageProgress.processed===1&&a.sharedCoverageProgress.verified===1&&!a.sharedCoverageProgress.snapshotAdvanced);
 a=run(f);a=run(f);const reads2=f.reads;a=run(f);ok("complete unchanged snapshot cached without object rescans",a.status==="SHARED_COVERAGE_CACHED_HISTORY"&&f.reads===reads2&&a.sharedCoverageProgress.processed===3&&!a.sharedCoverageProgress.attempted);
 clock.now+=3600000;f.dest.get(f.image).meta.shared=true;a=run(f);ok("periodic scan detects changed permissions",record(f).counts.PRIVATE_LOCATION_OR_PERMISSION_REVIEW===1&&a.sharedCoverageProgress.verified===0);
 const snap=record(f);f.current=false;ok("revoked control denies aggregate reads",fail(()=>run(f)));f.current=true;
 const t2={...table,revision:2,digest:"b".repeat(64),jobs:[{...parent,captureImages:false,captureRevisionExports:false}]};a=run(f,t2);ok("new approval revision discards partial counters and withheld children",a.sharedCoverageProgress.total===0&&a.sharedCoverageProgress.passRecorded&&record(f).approvalRevision===2&&record(f).next===0);
 ok("old control table rejected after newer table observed",fail(()=>run(f,table)));
 f=fixture();f.manifests();f.dest.delete(f.structure);a=run(f);ok("missing manifest never converts unknown denominator to zero",record(f).phase==="MANIFEST_REVIEW"&&a.sharedCoverageProgress.total===null&&!a.sharedCoverageProgress.passRecorded);
 f=fixture();f.manifests();a=run(f);const before=record(f),headsBefore=f.io.head("v6_shared_coverage");const oldRead=f.io.readPrivate;f.io.readPrivate=()=>{const e=Error("quota");e.v5Deferred=true;e.retryAt=5000;throw e;};ok("interrupted quota page does not advance committed checkpoint",fail(()=>run(f))&&S.canonical(f.io.head("v6_shared_coverage"))===S.canonical(headsBefore));f.io.readPrivate=oldRead;a=run(f);ok("next invocation resumes exactly next page",a.sharedCoverageProgress.processed===before.next+1);
 f.io.setHead("v6_shared_coverage_binding",{digest:"f".repeat(64)});ok("lost aggregate binding never reinitializes",fail(()=>run(f)));
 f=fixture();f.manifests();f.add(make("DOCS_IMAGE",f.loc),"image/png",[137,80,78,71,13,10,26,10],{structureSha256:"0".repeat(64),locator:f.loc});a=run(f);ok("byte-valid image with incorrect structure lineage is not counted",record(f).counts.IMAGE_STRUCTURE_OR_SIGNATURE_REVIEW===1&&a.sharedCoverageProgress.verified===0);
 ok("malformed aggregate counts and phase rejected",!v6SharedCoverageRecordValid({...record(f),next:2})&&!v6SharedCoverageRecordValid({...record(f),phase:"PASS_RECORDED"}));
 ok("unknown status rejected from aggregate",!v6SharedCoverageRecordValid({...record(f),counts:{FAKE:1}}));
 f=fixture();f.manifests();f.add(make("DOCS_REVISION_DOCX","r1"),"application/vnd.openxmlformats-officedocument.wordprocessingml.document",[80,75,3,4],{revisionId:"r2",providerHistoryMayBeIncomplete:true});
 a=run(f);a=run(f);ok("revision bytes with wrong revision lineage rejected",record(f).counts.REVISION_ID_OR_SIGNATURE_REVIEW===1);
 f=fixture();f.manifests();a=run(f);f.dest.delete(f.structure);a=run(f);ok("lost manifest mid-pass discards partial counter, not a fake completion",a.status==="SHARED_COVERAGE_JOB_REVIEW"&&!record(f));a=run(f);ok("next pass records unknown denominator after lost manifest",a.sharedCoverageProgress.total===null&&record(f).phase==="MANIFEST_REVIEW");
 const report=(f,t=table,request={offset:0,limit:1})=>v6SharedCoverageReport(S,f.io,b,t,request,clock.now,3600000);
 f=fixture();f.manifests();ok("private report before checkpoint explicit uninitialized",report(f).status==="SHARED_COVERAGE_REPORT_NOT_INITIALIZED");
 a=run(f);let rep=report(f);ok("private report partial evidence and no current-source claim",rep.rows[0].status==="PARTIAL_PASS_HISTORY"&&rep.rows[0].progress.processed===1&&!rep.currentSourceVerified);
 const rr=rep.pin;a=run(f);ok("report pagination pin changes with durable progress",fail(()=>report(f,table,{offset:0,limit:1,pin:rr})));
 a=run(f);rep=report(f);ok("report completed pass distinguishes missing and byte verified",rep.rows[0].status==="PASS_RECORDED_HISTORY"&&rep.rows[0].counts.MISSING_RECEIPT===3&&!rep.attachmentsVerified);
 clock.now+=3600000;ok("report expiry shown independently of new scan",report(f).rows[0].status==="RECHECK_DUE_HISTORY");
 f.add(make("DOCS_IMAGE",f.loc),"image/png",[137,80,78,71,13,10,26,10],{structureSha256:f.structureHash,locator:f.loc});ok("report old pass marked evidence advanced",report(f).rows[0].status==="EVIDENCE_ADVANCED_HISTORY");
 const nextTable={...table,revision:2,digest:"b".repeat(64),jobs:[{...parent,captureImages:false}]};rep=report(f,nextTable);ok("changed approval never exposes old counters",rep.rows[0].status==="APPROVAL_CHANGED_RESCAN_REQUIRED"&&rep.rows[0].progress===null);
 ok("revoked bundle excluded from private report",report(f,{...nextTable,jobs:[]}).rows.length===0);
 const p2={...parent,sourceId:"other"},multi={...table,jobs:[parent,p2]};f=fixture();f.manifests();run(f,multi);run(f,multi);const rows=check(f).state.rows;ok("two independent bundles receive slots even if one has missing manifests",Object.keys(rows).length===2&&Object.values(rows).some(r=>r.phase==="MANIFEST_REVIEW")&&Object.values(rows).some(r=>r.phase==="SCANNING"));
 rep=report(f,multi);const rr2=report(f,multi,{offset:rep.nextOffset,limit:1,pin:rep.pin});ok("report pages approved bundles without duplicates",rep.approvedBundles===2&&rep.rows[0].sourceId!==rr2.rows[0].sourceId&&rr2.nextOffset===null);
 ok("no unsigned report continuation",fail(()=>report(f,multi,{offset:1,limit:1})));
 const approvedCfg={enabled:true,isolated:true,sharedMetadataApproved:true,sharedVisibilityApproved:true,sharedPreservationApproved:true,sharedCoverageApproved:true,lanes:["SHARED_COVERAGE"]};ok("both runtime and inventory must approve persistent diagnostics",v6SharedCoverageScheduleApproved(approvedCfg,approvedCfg)&&!v6SharedCoverageScheduleApproved(approvedCfg,{...approvedCfg,sharedCoverageApproved:false}));
 const jm={id:b.journalFolderId,mime:"application/vnd.google-apps.folder",parents:[b.rootId],ownedByMe:true,shared:false,trashed:false};
 ok("journal direct private child check",v6SharedCoverageJournalLocation(b,jm,()=>true)&&!v6SharedCoverageJournalLocation(b,{...jm,parents:["other"]},()=>true)&&!v6SharedCoverageJournalLocation(b,jm,()=>false));
 f=fixture();const revisionIds=Array.from({length:137},(_,i)=>"r"+(i+1));f.manifests(revisionIds);
 f.add(make("DOCS_IMAGE",f.loc),"image/png",[137,80,78,71,13,10,26,10],{structureSha256:f.structureHash,locator:f.loc});f.add(make("DOCS_REVISION_DOCX","r137"),"application/vnd.openxmlformats-officedocument.wordprocessingml.document",[80,75,3,4],{revisionId:"r137",providerHistoryMayBeIncomplete:true});
 const large=()=>run(f,table,{...opts(),limit:8}),startReads=f.reads;let pages=0;
 a=large();pages++;const firstPass=record(f).pin;
 clock.now+=9*86400000;a=large();pages++;
 ok("large pass resumes beyond seven days, no time-based starvation",record(f).pin===firstPass&&a.sharedCoverageProgress.processed===16);
 while(!a.sharedCoverageProgress.passRecorded&&pages<30){a=large();pages++;}
 ok("138 children scanned through 18 real journal pages",pages===18&&a.sharedCoverageProgress.processed===138&&a.sharedCoverageProgress.verified===2&&record(f).counts.MISSING_RECEIPT===136&&record(f).phase==="PASS_RECORDED");
 ok("bounded readback count for large manifest and complete cache",f.reads-startReads===pages*2+2&&large().status==="SHARED_COVERAGE_CACHED_HISTORY"&&f.reads-startReads===pages*2+2);
 // The retained latest index is compacted only in the selected shard; old
 // immutable manifests are still available via their previous pointers.
 f=fixture();f.manifests();run(f);const beforePrune=check(f),key0=Object.keys(beforePrune.state.rows)[0],oldPointer=f.io.head("v6_shared_coverage");const store0=S.build(f.io,"v6_shared_coverage");let staleKey=null;
 for(let i=0;i<1000&&!staleKey;i++){const k=digest("obsolete"+i);if(k!==key0&&store0.loadKeys([k]).state.rows[key0])staleKey=k;}
 if(!staleKey)throw Error("fixture shard");store0.transactionKeys(beforePrune.state.revision,[key0],x=>{x.rows[staleKey]={...x.rows[key0],key:staleKey};x.revision++;return x;});const prior=f.io.head("v6_shared_coverage");
 run(f);ok("obsolete version rows pruned from selected active shard without deleting immutable history",!check(f).state.rows[staleKey]&&!!f.io.get(prior.id)&&!!f.io.get(oldPointer.id));
 // Multi-bundle summary reads the durable rows, not the attachment objects.
 f=fixture();f.manifests();run(f,multi);run(f,multi);const summaryReads=f.reads;
 const all=report(f,multi,{offset:0,limit:1,summary:true});
 ok("aggregate summary distinguishes unknown denominators across approved bundles",all.summary.approvedBundles===2&&all.summary.knownDenominators===1&&all.summary.unknownDenominators===1&&all.summary.historicalApprovedChildrenTotal===null&&all.summary.processedChildren===1&&!all.summary.freshWholeScope&&f.reads===summaryReads&&!JSON.stringify(all).includes('"sourceId"'));
 f=fixture();f.manifests();run(f);run(f);run(f);const completed=report(f,table,{offset:0,limit:1,summary:true});
 ok("global historical totals retain missing receipts rather than declaring all verified",completed.summary.allDenominatorsKnown&&completed.summary.historicalApprovedChildrenTotal===3&&completed.summary.completedPasses===1&&completed.summary.allChildrenByteRecheckedPasses===0&&completed.summary.counts.MISSING_RECEIPT===3);
 const emptyTable={...table,revision:2,digest:"c".repeat(64),jobs:[]};
 ok("empty revoked approval advances durable control high-water",run(f,emptyTable).status==="SHARED_COVERAGE_NO_APPROVED_BUNDLES"&&check(f).state.controlRevision===2&&check(f).state.lastKey===null);
 ok("empty approval revocation cannot roll back to old approved jobs",fail(()=>run(f,table))&&fail(()=>report(f,table)));
 const empty=report(f,emptyTable,{offset:0,limit:1,summary:true});ok("revoked scope summary no longer exposes old counts",empty.summary.approvedBundles===0&&empty.summary.verifiedChildReadbacks===0&&empty.summary.historicalApprovedChildrenTotal===null);
 // Real GAS private transport factory and logical budget, synthetic provider
 // responses. Exercises the maximal page (all 8 child receipts verified).
 f=fixture();const rs=Array.from({length:7},(_,i)=>"r"+(i+1));f.manifests(rs);f.add(make("DOCS_IMAGE",f.loc),"image/png",[137,80,78,71,13,10,26,10],{structureSha256:f.structureHash,locator:f.loc});
 for(const id of rs)f.add(make("DOCS_REVISION_DOCX",id),"application/vnd.openxmlformats-officedocument.wordprocessingml.document",[80,75,3,4],{revisionId:id,providerHistoryMayBeIncomplete:true});
 const budget=NovelV5Budget.create(()=>0,()=>0,()=>{}, {ms:75000,fetch:180,drive:300,blob:180}),charge=(lane,n)=>{for(let i=0;i<n;i++)budget.call(lane,()=>null);},real=f.io;
 const folder=(id,parents)=>({id,name:id,mimeType:"application/vnd.google-apps.folder",version:"1",parents,ownedByMe:true,shared:false,trashed:false,capabilities:{canDownload:true}});
 const response=(code,meta,bytes=[])=>({getResponseCode:()=>code,getAllHeaders:()=>({}),getContentText:()=>JSON.stringify(meta),getContent:()=>bytes});
 let sourceRequests=0;const svc={scriptId:()=>b.writerId,token:()=>"mock-token",digestText:digest,digestBytes:real.digestBytes,fetch:(url,options)=>{
  if(options.followRedirects!==false||options.headers.Authorization!=="Bearer mock-token")throw Error("provider auth");
  const k=decodeURIComponent(url.split("/files/")[1].split(/[/?]/)[0]);if(k===parent.sourceId){sourceRequests++;throw Error("source access forbidden");}
  if(url.includes("/permissions?"))return response(200,{permissions:[{type:"user",role:"owner"}]});
  const obj=f.dest.get(k);if(url.includes("alt=media"))return obj?response(200,{},obj.bytes):response(404,{});
  if(k==="root"||k===b.rootId)return response(200,folder(b.rootId,[]));if(k===b.folderId||k===b.journalFolderId)return response(200,folder(k,[b.rootId]));
  if(!obj)return response(404,{});const m=obj.meta;return response(200,{...m,mimeType:m.mime,size:String(obj.bytes.length),capabilities:{canDownload:true}});
 },create:()=>{throw Error("no content writes");},generate:()=>{throw Error("no allocation");},blob:()=>{throw Error("no content blob");}};
 const deny={lock:()=>{throw Error("nested lock");},get:()=>null,put:()=>{throw Error("no evidence writes");}},gas=createV6GasPrivateIO(svc,{read:()=>null},deny,budget);
 const measured={...real,...gas,put:(...x)=>budget.call("drive",()=>real.put(...x)),get:id=>{charge("drive",1);return budget.call("blob",()=>real.get(id));},current:()=>{charge("drive",5);charge("blob",1);return true;},ownerOnly:()=>{charge("drive",1);return true;}};
 charge("drive",8);charge("blob",1);
 a=v6SharedCoverageStep(S,measured,b,table,{...opts(),limit:8,reserve:(stage,n)=>v6SharedCoverageReserve_(budget,stage,n)});
 const used=budget.counts();
 ok("maximum page through real private transport and logical budget",a.sharedCoverageProgress.passRecorded&&a.sharedCoverageProgress.verified===8&&sourceRequests===0&&used.fetch<=180&&used.drive<=300&&used.blob<=180);
 return out;
}

/* 39-D: one compact, sharded, owner-only coverage record per approved
 * bundle/version. A pass pins immutable journal receipts while rechecking
 * actual destination objects on each page. No source freshness claim. */
function v6SharedCoveragePin(S,io,b,table,parent,ptr){
 const seal=io.digestText(S.canonical({writerId:b.writerId,rootId:b.rootId,folderId:b.folderId,journalFolderId:b.journalFolderId}));
 return io.digestText(S.canonical(["V6_SHARED_EVIDENCE_COVERAGE",table.digest,table.revision,parent,ptr,seal]));
}
function v6SharedCoverageBinding(b){return !!(b&&b.scope==="PRIVATE_ISOLATED"&&b.approved===true&&[b.writerId,b.rootId,b.folderId,b.journalFolderId].every(v6SharedFileId)&&new Set([b.rootId,b.folderId,b.journalFolderId]).size===3&&Number.isSafeInteger(b.maxBytes)&&b.maxBytes>=1&&b.maxBytes<=20*1024*1024);}
function v6SharedCoverageRef(x){return !!(x&&v6SharedFileId(x.id)&&/^[a-f0-9]{64}$/.test(x.sha256||"")&&Object.keys(x).sort().join(",")==="id,sha256");}
function v6SharedCoverageHead(S,io,b){
 const scope="v6_shared_preservation",p=io.head(scope),seal=io.head(scope+"_binding"),d=io.digestText(S.canonical({writerId:b.writerId,rootId:b.rootId,folderId:b.folderId,journalFolderId:b.journalFolderId}));
 if(!p&&!seal)return null;
 if(!v6SharedCoverageRef(p)||!seal||S.canonical(seal)!==S.canonical({digest:d}))throw Error("V6_SHARED_COVERAGE_BASE_SEAL");
 const h=S.build(io,scope).loadHeader();if(!h||S.canonical(h.ptr)!==S.canonical(p)||h.state.binding!==d||!Number.isSafeInteger(h.state.revision)||h.state.revision<0)throw Error("V6_SHARED_COVERAGE_BASE_HEADER");
 return {pointer:p,revision:h.state.revision,seal:d};
}
function v6SharedCoverageStatuses(){return ["PRIVATE_BYTES_RECHECKED","MISSING_RECEIPT","WRITE_INTENT_ONLY","VERIFIED_OBJECT_MISSING","PRIVATE_LOCATION_OR_PERMISSION_REVIEW","PRIVATE_BYTES_OR_VERSION_REVIEW","PRIVATE_ACCESS_REVIEW","IMAGE_STRUCTURE_OR_SIGNATURE_REVIEW","REVISION_ID_OR_SIGNATURE_REVIEW"];}
function v6SharedCoverageRecordValid(r){
 const hex=x=>/^[a-f0-9]{64}$/.test(x||""),num=(x,n=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(x)&&x>=0&&x<=n,keys=["schema","key","approvalDigest","approvalRevision","pin","pointer","evidenceRevision","startedAt","updatedAt","total","next","counts","phase","unresolvedCount","imagesApproved","revisionsApproved","chain","manifests"];
 if(!r||Object.keys(r).sort().join(",")!==keys.sort().join(",")||r.schema!==1||![r.key,r.approvalDigest,r.pin,r.chain].every(hex)||!v6SharedCoverageRef(r.pointer)||!num(r.approvalRevision)||r.approvalRevision<1||!num(r.evidenceRevision)||!num(r.startedAt)||!num(r.updatedAt)||r.updatedAt<r.startedAt||!num(r.next,8192)||!r.counts||typeof r.counts!=="object"||Array.isArray(r.counts)||Object.entries(r.counts).some(([k,v])=>!v6SharedCoverageStatuses().includes(k)||!num(v,8192)||v===0)||Object.values(r.counts).reduce((a,b)=>a+b,0)!==r.next||!Array.isArray(r.manifests)||r.manifests.length!==2||r.manifests.some(x=>!v6SharedCoverageStatuses().includes(x))||typeof r.imagesApproved!=="boolean"||typeof r.revisionsApproved!=="boolean")return false;
 if(r.phase==="MANIFEST_REVIEW")return r.total===null&&r.next===0&&(r.unresolvedCount===null||num(r.unresolvedCount,500000))&&r.manifests.some(x=>x!=="PRIVATE_BYTES_RECHECKED");
 if(!["SCANNING","PASS_RECORDED"].includes(r.phase)||!num(r.total,8192)||r.next>r.total||!num(r.unresolvedCount,500000)||r.manifests.some(x=>x!=="PRIVATE_BYTES_RECHECKED"))return false;
 return r.phase==="PASS_RECORDED"?r.next===r.total:r.next<r.total;
}
function v6SharedCoverageFold(S,digest,base,page,now,limit){
 const same=(a,b)=>S.canonical(a)===S.canonical(b),validStatus=x=>v6SharedCoverageStatuses().includes(x),hex=x=>/^[a-f0-9]{64}$/.test(x||"");
 if(!base||!page||page.pin!==base.pin||!Number.isSafeInteger(now)||now<base.startedAt||!Number.isSafeInteger(limit)||limit<1||limit>8||!Array.isArray(page.manifests)||page.manifests.length!==2||page.manifests.map(x=>x.representation).join(",")!=="DOCS_STRUCTURE,DOCS_REVISION_INDEX"||page.manifests.some(x=>!validStatus(x.status)||!hex(x.key)||x.item!=="")||!Array.isArray(page.rows)||page.rows.length>limit)throw Error("V6_SHARED_COVERAGE_PAGE_INVALID");
 const m=page.manifests.map(x=>x.status),stamp={...base,updatedAt:now,manifests:m};
 if(page.status==="SHARED_COVERAGE_MANIFEST_REVIEW"){
  if(page.denominatorKnown!==false||page.rows.length||page.nextOffset!==null||base.next!==0)throw Error("V6_SHARED_COVERAGE_UNKNOWN_DENOMINATOR");
  const row={...stamp,total:null,next:0,counts:{},phase:"MANIFEST_REVIEW",unresolvedCount:page.unresolvedCount??null,chain:digest(S.canonical([base.chain,page.manifests]))};
  if(!v6SharedCoverageRecordValid(row))throw Error("V6_SHARED_COVERAGE_RECORD");return row;
 }
 if(page.status!=="SHARED_COVERAGE_PAGE_RECHECKED"||page.denominatorKnown!==true||page.offset!==base.next||!Number.isSafeInteger(page.approvedChildren)||page.approvedChildren<0||page.approvedChildren>8192||page.imagesApproved!==base.imagesApproved||page.revisionsApproved!==base.revisionsApproved||base.total!==null&&(base.total!==page.approvedChildren||base.unresolvedCount!==page.unresolvedCount||!same(base.manifests,m))||page.rows.length!==Math.min(limit,page.approvedChildren-base.next)||page.nextOffset!==(base.next+page.rows.length<page.approvedChildren?base.next+page.rows.length:null))throw Error("V6_SHARED_COVERAGE_PAGE_SEQUENCE");
 const counts={...base.counts},local={},keys=new Set();
 for(const x of page.rows){
  if(!x||!hex(x.key)||keys.has(x.key)||!validStatus(x.status)||!["DOCS_IMAGE","DOCS_REVISION_DOCX"].includes(x.representation)||!v6SharedEvidenceItem(x.representation,x.item)||x.representation==="DOCS_IMAGE"&&!base.imagesApproved||x.representation==="DOCS_REVISION_DOCX"&&!base.revisionsApproved||x.status==="PRIVATE_BYTES_RECHECKED"&&(!hex(x.sha256)||!Number.isSafeInteger(x.bytes)||x.bytes<1||x.bytes>8*1024*1024))throw Error("V6_SHARED_COVERAGE_PAGE_ROW");
  keys.add(x.key);counts[x.status]=(counts[x.status]||0)+1;local[x.status]=(local[x.status]||0)+1;
 }
 if(!same(local,page.counts))throw Error("V6_SHARED_COVERAGE_PAGE_COUNTS");
 const next=base.next+page.rows.length,row={...stamp,total:page.approvedChildren,next,counts,phase:page.nextOffset===null?"PASS_RECORDED":"SCANNING",unresolvedCount:page.unresolvedCount,chain:digest(S.canonical([base.chain,page.offset,page.manifests,page.rows]))};
 if(!v6SharedCoverageRecordValid(row))throw Error("V6_SHARED_COVERAGE_RECORD");return row;
}
function v6SharedCoverageSafeProgress(row,currentRevision,attempted=true){
 if(!v6SharedCoverageRecordValid(row)||!Number.isSafeInteger(currentRevision)||currentRevision<row.evidenceRevision)throw Error("V6_SHARED_COVERAGE_PROGRESS");
 return {attempted,processed:row.next,total:row.total,verified:row.counts.PRIVATE_BYTES_RECHECKED||0,unresolved:row.unresolvedCount,passRecorded:row.phase==="PASS_RECORDED",snapshotAdvanced:currentRevision>row.evidenceRevision,historyOnly:true,currentSourceVerified:false,attachmentsVerified:false,revisionHistoryVerified:false};
}
/* Called under the existing exclusive private storage lock. Separate
 * namespace/seal; no new Drive folder, no source writes, no publication. */
function v6SharedCoverageStep(S,io,b,table,options){
 const scope="v6_shared_coverage",same=(a,b)=>S.canonical(a)===S.canonical(b),out=(status,extra={})=>({status,overall:"PARTIAL",authority:"SHARED_PRIVATE_DIAGNOSTIC_ONLY",currentSourceVerified:false,publicAuthorized:false,...extra});
 if(!v6SharedCoverageBinding(b)||!options||!Number.isSafeInteger(options.now)||options.now<0||!Number.isSafeInteger(options.limit)||options.limit<1||options.limit>8||!Number.isSafeInteger(options.recheckMs)||options.recheckMs<3600000||options.recheckMs>7*86400000||!io.current()||!io.checkBinding(b))throw Error("V6_SHARED_COVERAGE_CONFIG");
 const jobs=v6SharedPreservationJobs(S,table).filter(j=>j.representation==="DOCS_EVIDENCE_BUNDLE");
 const active=new Set(jobs.map(j=>io.digestText(S.canonical([j.sourceId,j.sourceVersion,j.representation]))));
 if(active.size!==jobs.length)throw Error("V6_SHARED_COVERAGE_DUPLICATE_KEY");
 if(!jobs.length&&!io.head(scope)&&!io.head(scope+"_binding"))return out("SHARED_COVERAGE_NO_APPROVED_BUNDLES");
 const live=v6SharedCoverageHead(S,io,b);if(!live)return out("SHARED_COVERAGE_NO_JOURNAL");
 const seal={digest:io.digestText(S.canonical(["V6_SHARED_COVERAGE_BINDING",b.writerId,b.rootId,b.folderId,b.journalFolderId]))},store=S.build({...io,lock:f=>f()},scope);
 return store.withPinnedManifest(()=>{
  let h=store.loadHeader(),s=io.head(scope+"_binding");
  if(!h&&!s){if(options.initializeApproved!==true)return out("SHARED_COVERAGE_SETUP_REQUIRED");if(typeof options.reserve==="function")options.reserve("INIT",0);if(!io.current()||!io.checkBinding(b))throw Error("V6_SHARED_COVERAGE_CHANGED");store.transaction(null,()=>({schema:1,scope,revision:0,binding:seal.digest,controlRevision:table.revision,controlDigest:table.digest,lastKey:null,rows:{},receipts:{}}));io.setHead(scope+"_binding",seal);h=store.loadHeader();s=io.head(scope+"_binding");}
  if(!h||!same(s,seal)||h.state.binding!==seal.digest||!Number.isSafeInteger(h.state.controlRevision)||h.state.controlRevision<1||!/^[a-f0-9]{64}$/.test(h.state.controlDigest||"")||h.state.lastKey!==null&&!/^[a-f0-9]{64}$/.test(h.state.lastKey||""))throw Error("V6_SHARED_COVERAGE_CHECKPOINT_SEAL");
  if(h.state.controlRevision>table.revision||h.state.controlRevision===table.revision&&h.state.controlDigest!==table.digest)throw Error("V6_SHARED_COVERAGE_CONTROL_ROLLBACK");
  if(!jobs.length){
   if(h.state.controlRevision!==table.revision||h.state.controlDigest!==table.digest||h.state.lastKey!==null){
    if(!io.current()||!io.checkBinding(b)||!same(io.head(scope+"_binding"),seal))throw Error("V6_SHARED_COVERAGE_CHANGED");
    if(typeof options.reserve==="function")options.reserve("COMMIT",0);
    store.transactionKeys(h.state.revision,[],x=>{x.controlRevision=table.revision;x.controlDigest=table.digest;x.lastKey=null;x.revision++;return x;});
    const check=store.loadHeader();if(check.state.controlRevision!==table.revision||check.state.controlDigest!==table.digest||check.state.lastKey!==null)throw Error("V6_SHARED_COVERAGE_REVOKE_READBACK");
   }
   return out("SHARED_COVERAGE_NO_APPROVED_BUNDLES");
  }
  const select=v6SharedPreservationSelect(S,jobs,table,{revision:h.state.controlRevision,digest:h.state.controlDigest,lastKey:h.state.lastKey,cycle:0},io.digestText),parent=select.job,key=select.cursor.lastKey;
  const selectedRows=store.loadKeys([key]).state.rows,old=selectedRows[key]||null,obsolete=Object.keys(selectedRows).filter(k=>!active.has(k));
  if(old&&(!v6SharedCoverageRecordValid(old)||old.key!==key||old.approvalRevision>table.revision||old.approvalRevision===table.revision&&old.approvalDigest!==table.digest||old.evidenceRevision>live.revision||old.evidenceRevision===live.revision&&!same(old.pointer,live.pointer)))throw Error("V6_SHARED_COVERAGE_CHECKPOINT_ROW");
  const now=options.now,approved=old&&old.approvalDigest===table.digest&&old.approvalRevision===table.revision;
  if(old&&old.updatedAt>now)throw Error("V6_SHARED_COVERAGE_CLOCK");
  if(approved&&old.pin!==v6SharedCoveragePin(S,io,b,table,parent,old.pointer))throw Error("V6_SHARED_COVERAGE_CHECKPOINT_PIN");
  function commit(row){
   if(!io.current()||!io.checkBinding(b)||!same(io.head(scope+"_binding"),seal))throw Error("V6_SHARED_COVERAGE_CHANGED");
   const l=v6SharedCoverageHead(S,io,b);if(!l||l.revision<live.revision||l.revision===live.revision&&!same(l.pointer,live.pointer))throw Error("V6_SHARED_COVERAGE_BASE_ROLLBACK");
   if(h.state.lastKey!==key||h.state.controlDigest!==table.digest||h.state.controlRevision!==table.revision||!same(old,row)||obsolete.length){
    if(typeof options.reserve==="function")options.reserve("COMMIT",0);
    store.transactionKeys(h.state.revision,[key],x=>{for(const k of obsolete)delete x.rows[k];if(row)x.rows[key]=row;else delete x.rows[key];x.controlRevision=table.revision;x.controlDigest=table.digest;x.lastKey=key;x.revision++;return x;});
    const checked=store.loadKeys([key]);if(checked.state.lastKey!==key||checked.state.controlDigest!==table.digest||!same(checked.state.rows[key]||null,row)||obsolete.some(k=>Object.prototype.hasOwnProperty.call(checked.state.rows,k)))throw Error("V6_SHARED_COVERAGE_CHECKPOINT_READBACK");
   }
   return l.revision;
  }
  if(approved&&old.phase!=="SCANNING"&&now-old.updatedAt<(same(old.pointer,live.pointer)?options.recheckMs:Math.min(options.recheckMs,3600000))){const rev=commit(old);return out("SHARED_COVERAGE_CACHED_HISTORY",{sharedCoverageProgress:v6SharedCoverageSafeProgress(old,rev,false)});}
  // Large manifests may require many weeks under the daily runtime allowance.
  // Time alone does not invalidate a pinned historical pass; approval change does.
  const resume=approved&&old.phase==="SCANNING";
  const pin=resume?old.pin:v6SharedCoveragePin(S,io,b,table,parent,live.pointer),pointer=resume?old.pointer:live.pointer,evidenceRevision=resume?old.evidenceRevision:live.revision;
  if(pin!==v6SharedCoveragePin(S,io,b,table,parent,pointer))throw Error("V6_SHARED_COVERAGE_CHECKPOINT_PIN");
  const base=resume?old:{schema:1,key,approvalDigest:table.digest,approvalRevision:table.revision,pin,pointer,evidenceRevision,startedAt:now,updatedAt:now,total:null,next:0,counts:{},phase:"SCANNING",unresolvedCount:null,imagesApproved:parent.captureImages,revisionsApproved:parent.captureRevisionExports,chain:io.digestText(S.canonical(["V6_COVERAGE_PASS",key,pin,now])),manifests:[]};
  // Only this internal adapter can reopen the previously committed immutable
  // evidence pointer. Public review still requires the current journal pin.
  const snapIO={...io,head:k=>k==="v6_shared_preservation"?pointer:io.head(k),current:()=>io.current()&&same(io.head("v6_shared_preservation_binding"),{digest:live.seal})&&!!io.head("v6_shared_preservation")};
  let row;
  try{
   if(typeof options.reserve==="function")options.reserve("PAGE",options.limit);
   const page=v6SharedEvidenceCoveragePage(S,snapIO,b,table,parent,{offset:base.next,limit:options.limit,pin});
   row=v6SharedCoverageFold(S,io.digestText,base,page,now,options.limit);
  }catch(e){
   if(e?.v5Deferred)throw e;
   // A manifest that disappears mid-pass invalidates the denominator. Restart
   // from the live snapshot on the next turn, not the stale partial offset.
   // Preserve the previous checkpoint in the immutable manifest chain.
   commit(e?.message==="V6_SHARED_COVERAGE_DENOMINATOR"?null:old);return out("SHARED_COVERAGE_JOB_REVIEW",{sharedCoverageProgress:{attempted:true,processed:0,total:null,verified:0,unresolved:null,passRecorded:false,snapshotAdvanced:false,historyOnly:true,currentSourceVerified:false}});
  }
  const rev=commit(row);
  return out(row.phase==="MANIFEST_REVIEW"?"SHARED_COVERAGE_MANIFEST_REVIEW":row.phase==="PASS_RECORDED"?"SHARED_COVERAGE_PASS_RECORDED":"SHARED_COVERAGE_PAGE_RECORDED",{sharedCoverageProgress:v6SharedCoverageSafeProgress(row,rev)});
 });
}
function v6SharedCoverageScheduleApproved(cfg,inv){
 return !!(cfg&&cfg.enabled===true&&cfg.isolated===true&&cfg.sharedMetadataApproved===true&&cfg.sharedVisibilityApproved===true&&cfg.sharedPreservationApproved===true&&cfg.sharedCoverageApproved===true&&inv?.sharedMetadataApproved===true&&inv?.sharedVisibilityApproved===true&&inv?.sharedPreservationApproved===true&&inv?.sharedCoverageApproved===true&&cfg.lanes?.includes("SHARED_COVERAGE"));
}
function v6SharedCoverageJournalLocation(b,meta,ownerOnly){return v6SharedCoverageBinding(b)&&!!meta&&meta.id===b.journalFolderId&&meta.mime==="application/vnd.google-apps.folder"&&meta.ownedByMe===true&&meta.shared===false&&meta.trashed===false&&!meta.driveId&&Array.isArray(meta.parents)&&meta.parents.length===1&&meta.parents[0]===b.rootId&&ownerOnly(b.journalFolderId)===true;}
function v6SharedCoverageReserve_(budget,stage,n){budget.reserve(stage==="INIT"?{fetch:6,drive:45,blob:25}:stage==="COMMIT"?{fetch:6,drive:18,blob:12}:{fetch:32+12*n,drive:35+12*n,blob:18+4*n},stage==="INIT"?15000:stage==="COMMIT"?5000:10000);}
function novelV6SharedCoverageLane_(cfg,budget){
 const S=NovelV5Store,{c,b:inv,current:visibleCurrent,props}=v6VisibleConfigContext_(cfg),b=cfg.bindings.transfer,k="NOVEL_V6_SHARED_PRESERVATION_CONTROL_BINDING",raw=props.getProperty(k),storage=novelV5PrivateIO_(b.journalFolderId,b.writerId),same=(a,b)=>S.canonical(a)===S.canonical(b);
 if(!v6SharedCoverageScheduleApproved(cfg,inv))return {status:"SHARED_COVERAGE_APPROVAL_REQUIRED",overall:"PARTIAL"};
 const current=()=>visibleCurrent()&&v6SharedCoverageScheduleApproved(cfg,inv)&&props.getProperty(k)===raw&&props.getProperty("NOVEL_RULE_INVENTORY_STORAGE_BINDING")===c.storageSeal;
 const limit=cfg.sharedCoveragePageSize??2,recheckMs=(cfg.sharedCoverageRecheckHours??24)*3600000;
 return storage.lock(()=>{
  if(!current())throw Error("V6_SHARED_COVERAGE_CONTROL_CHANGED");
  const table=novelV6FixedControl_(k,budget,()=>true);
  const deny={lock:()=>{throw Error("V6_SHARED_COVERAGE_NESTED");},get:()=>null,put:()=>{throw Error("V6_SHARED_COVERAGE_READ_ONLY");}},io=novelV6GasPrivateIO_({read:()=>null},deny,budget);
  const ownerOnly=id=>{const p=novelV5Call_("drive",()=>Drive.Permissions.list(id,{fields:"nextPageToken,permissions(type,role)",supportsAllDrives:true}));return !!(p&&!p.nextPageToken&&p.permissions?.length===1&&p.permissions[0].type==="user"&&p.permissions[0].role==="owner");};
  const fixed=()=>{if(!current()||!table)return false;const t=novelV6FixedControl_(k,budget,()=>true);return !!t&&t.digest===table.digest&&t.revision===table.revision;};
  if(!v6SharedCoverageJournalLocation(b,io.meta(b.journalFolderId),ownerOnly))throw Error("V6_SHARED_COVERAGE_JOURNAL_LOCATION");
  return v6SharedCoverageStep(S,{...storage,...io,current:fixed,ownerOnly},b,table,{now:Date.now(),limit,recheckMs,initializeApproved:cfg.sharedCoverageInitializeApproved===true&&inv.sharedCoverageInitializeApproved===true,reserve:(stage,n)=>v6SharedCoverageReserve_(budget,stage,n)});
 });
}

/* Read-only private report. Pin both the aggregate checkpoint and the live
 * evidence journal; source identities are available only on this review path.
 * Never expose identities or counts from revoked grants. */
function v6SharedCoverageReport(S,io,b,table,request,now,recheckMs){
 const scope="v6_shared_coverage",same=(a,b)=>S.canonical(a)===S.canonical(b),hex=x=>/^[a-f0-9]{64}$/.test(x||""),out=(status,x={})=>({status,overall:"PARTIAL",authority:"SHARED_PRIVATE_DIAGNOSTIC_ONLY",historyOnly:true,currentSourceVerified:false,publicAuthorized:false,attachmentsVerified:false,revisionHistoryVerified:false,...x});
 if(!v6SharedCoverageBinding(b)||!request||!Number.isSafeInteger(request.offset)||request.offset<0||!Number.isSafeInteger(request.limit)||request.limit<1||request.limit>16||request.offset>0&&!hex(request.pin)||request.pin!==undefined&&!hex(request.pin)||request.summary!==undefined&&typeof request.summary!=="boolean"||request.summary===true&&request.offset!==0||!Number.isSafeInteger(now)||now<0||!Number.isSafeInteger(recheckMs)||recheckMs<3600000||recheckMs>7*86400000||!io.current()||!io.checkBinding(b))throw Error("V6_SHARED_COVERAGE_REPORT_REQUEST");
 const jobs=v6SharedPreservationJobs(S,table).filter(j=>j.representation==="DOCS_EVIDENCE_BUNDLE"),key=j=>io.digestText(S.canonical([j.sourceId,j.sourceVersion,j.representation])),items=jobs.map(j=>({job:j,key:key(j)})).sort((a,b)=>a.key.localeCompare(b.key));
 if(request.offset>items.length||new Set(items.map(x=>x.key)).size!==items.length)throw Error("V6_SHARED_COVERAGE_REPORT_OFFSET");
 const live=v6SharedCoverageHead(S,io,b),ptr=io.head(scope),seal=io.head(scope+"_binding"),expected={digest:io.digestText(S.canonical(["V6_SHARED_COVERAGE_BINDING",b.writerId,b.rootId,b.folderId,b.journalFolderId]))};
 if(!ptr&&!seal)return out("SHARED_COVERAGE_REPORT_NOT_INITIALIZED",{approvedBundles:items.length,rows:[],nextOffset:null});
 if(!live||!v6SharedCoverageRef(ptr)||!same(seal,expected))throw Error("V6_SHARED_COVERAGE_REPORT_SEAL");
 const store=S.build(io,scope),h=store.loadHeader();if(!h||!same(h.ptr,ptr)||h.state.binding!==expected.digest||!Number.isSafeInteger(h.state.controlRevision)||h.state.controlRevision<1||!hex(h.state.controlDigest)||h.state.controlRevision>table.revision||h.state.controlRevision===table.revision&&h.state.controlDigest!==table.digest)throw Error("V6_SHARED_COVERAGE_REPORT_HEADER");
 const pin=io.digestText(S.canonical(["V6_COVERAGE_REPORT",table.digest,table.revision,ptr,live.pointer]));
 if(!hex(pin)||request.pin!==undefined&&request.pin!==pin)throw Error("V6_SHARED_COVERAGE_REPORT_PIN");
 const selected=request.summary===true?items:items.slice(request.offset,request.offset+request.limit),load=store.loadKeys(selected.map(x=>x.key));
 if(!load||!same(load.ptr,ptr)||load.state.revision!==h.state.revision)throw Error("V6_SHARED_COVERAGE_REPORT_CHANGED");
 const rows=selected.map(({job,key})=>{
  const row=load.state.rows[key],base={sourceId:job.sourceId,sourceVersion:job.sourceVersion,imagesApproved:job.captureImages,revisionsApproved:job.captureRevisionExports};
  if(!row)return {...base,status:"NOT_SCANNED",progress:null};
  if(!v6SharedCoverageRecordValid(row)||row.key!==key||row.updatedAt>now||row.approvalRevision>table.revision||row.evidenceRevision>live.revision||row.evidenceRevision===live.revision&&!same(row.pointer,live.pointer))throw Error("V6_SHARED_COVERAGE_REPORT_ROW");
  if(row.approvalDigest!==table.digest||row.approvalRevision!==table.revision)return {...base,status:"APPROVAL_CHANGED_RESCAN_REQUIRED",progress:null};
  if(row.pin!==v6SharedCoveragePin(S,io,b,table,job,row.pointer))throw Error("V6_SHARED_COVERAGE_REPORT_ROW_PIN");
  const status=row.evidenceRevision!==live.revision?"EVIDENCE_ADVANCED_HISTORY":row.phase==="SCANNING"?"PARTIAL_PASS_HISTORY":now-row.updatedAt>=recheckMs?"RECHECK_DUE_HISTORY":row.phase==="MANIFEST_REVIEW"?"MANIFEST_REVIEW_HISTORY":"PASS_RECORDED_HISTORY";
  return {...base,status,progress:v6SharedCoverageSafeProgress(row,live.revision,false),counts:row.counts,manifests:row.manifests,observedFrom:row.startedAt,observedThrough:row.updatedAt,chain:row.chain};
 });
 if(!io.current()||!io.checkBinding(b)||!same(io.head(scope),ptr)||!same(io.head(scope+"_binding"),seal)||!same(io.head("v6_shared_preservation"),live.pointer)||!same(io.head("v6_shared_preservation_binding"),{digest:live.seal}))throw Error("V6_SHARED_COVERAGE_REPORT_CHANGED");
 if(request.summary===true)return out("SHARED_COVERAGE_REPORT_SUMMARY",{pin,summary:v6SharedCoverageReportTotals(rows)});
 return out("SHARED_COVERAGE_REPORT_PAGE",{pin,approvedBundles:items.length,offset:request.offset,rows,nextOffset:request.offset+rows.length<items.length?request.offset+rows.length:null});
}
function novelV6SharedCoverageReview(request){
 const props=PropertiesService.getScriptProperties(),cfg=JSON.parse(props.getProperty("NOVEL_V6_RUNTIME_CONFIG")||"null"),inv=JSON.parse(props.getProperty("NOVEL_RULE_INVENTORY_CONFIG")||"null");
 if(!v6SharedCoverageScheduleApproved(cfg,inv)||cfg.writerId!==ScriptApp.getScriptId()||novelV5ActiveBudget_)throw Error("V6_SHARED_COVERAGE_REPORT_APPROVAL");
 const retry="NOVEL_V6_RUNTIME_RETRY_SHARED_COVERAGE",budget=NovelV5Budget.create(()=>Date.now(),()=>props.getProperty(retry),t=>props.setProperty(retry,String(t)),{ms:75000,fetch:100,drive:150,blob:80});
 novelV5ActiveBudget_=budget;
 try{
  const S=NovelV5Store,{c,b:i,current:visibleCurrent}=v6VisibleConfigContext_(cfg),b=cfg.bindings.transfer,k="NOVEL_V6_SHARED_PRESERVATION_CONTROL_BINDING",raw=props.getProperty(k),storage=novelV5PrivateIO_(b.journalFolderId,b.writerId);
  return storage.lock(()=>{
   const current=()=>visibleCurrent()&&v6SharedCoverageScheduleApproved(cfg,i)&&props.getProperty(k)===raw&&props.getProperty("NOVEL_RULE_INVENTORY_STORAGE_BINDING")===c.storageSeal;
   if(!current())throw Error("V6_SHARED_COVERAGE_REPORT_CHANGED");
   const table=novelV6FixedControl_(k,budget,()=>true),fixed=()=>{if(!current()||!table)return false;const t=novelV6FixedControl_(k,budget,()=>true);return !!t&&t.digest===table.digest&&t.revision===table.revision;};
   const deny={lock:()=>{throw Error("V6_SHARED_COVERAGE_NESTED");},get:()=>null,put:()=>{throw Error("V6_SHARED_COVERAGE_READ_ONLY");}},io=novelV6GasPrivateIO_({read:()=>null},deny,budget);
   const ownerOnly=id=>{const p=novelV5Call_("drive",()=>Drive.Permissions.list(id,{fields:"nextPageToken,permissions(type,role)",supportsAllDrives:true}));return !!(p&&!p.nextPageToken&&p.permissions?.length===1&&p.permissions[0].type==="user"&&p.permissions[0].role==="owner");};
   if(!v6SharedCoverageJournalLocation(b,io.meta(b.journalFolderId),ownerOnly))throw Error("V6_SHARED_COVERAGE_JOURNAL_LOCATION");
   return v6SharedCoverageReport(S,{...storage,...io,current:fixed},b,table,request,Date.now(),(cfg.sharedCoverageRecheckHours??24)*3600000);
  });
 }finally{novelV5ActiveBudget_=null;}
}

/* Counts describe recorded observation windows, never concurrent proof of
 * every live source or an all-history denominator. */
function v6SharedCoverageReportTotals(rows){
 const t={approvedBundles:rows.length,notScanned:0,approvalChanged:0,recordedBundles:0,unknownDenominators:0,knownDenominators:0,knownApprovedChildren:0,processedChildren:0,verifiedChildReadbacks:0,completedPasses:0,allChildrenByteRecheckedPasses:0,advancedSnapshots:0,recheckDue:0,imagesNotApproved:0,revisionsNotApproved:0,unresolvedStructureElements:0,counts:{}};
 for(const r of rows){
  if(!r.imagesApproved)t.imagesNotApproved++;if(!r.revisionsApproved)t.revisionsNotApproved++;
  if(r.status==="NOT_SCANNED"){t.notScanned++;t.unknownDenominators++;continue;}
  if(r.status==="APPROVAL_CHANGED_RESCAN_REQUIRED"){t.approvalChanged++;t.unknownDenominators++;continue;}
  const p=r.progress;t.recordedBundles++;if(p.total===null)t.unknownDenominators++;else{t.knownDenominators++;t.knownApprovedChildren+=p.total;}
  t.processedChildren+=p.processed;t.verifiedChildReadbacks+=p.verified;t.unresolvedStructureElements+=p.unresolved||0;
  if(p.passRecorded){t.completedPasses++;if(p.verified===p.total)t.allChildrenByteRecheckedPasses++;}
  if(p.snapshotAdvanced)t.advancedSnapshots++;if(r.status==="RECHECK_DUE_HISTORY")t.recheckDue++;
  for(const [k,v] of Object.entries(r.counts))t.counts[k]=(t.counts[k]||0)+v;
 }
 return {...t,allDenominatorsKnown:t.approvedBundles>0&&t.unknownDenominators===0,historicalApprovedChildrenTotal:t.approvedBundles>0&&t.unknownDenominators===0?t.knownApprovedChildren:null,historyOnly:true,currentSourceVerified:false,freshWholeScope:false};
}
