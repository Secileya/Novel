/* Private, read-only, fixed-pin bundle coverage. This is a page of actual
 * preserved object readbacks, not a live source or complete history claim. */
function v6SharedEvidenceCoveragePage(S,io,b,table,parent,request){
 const same=(x,y)=>S.canonical(x)===S.canonical(y),hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),scope="v6_shared_preservation",out=(status,extra={})=>({status,overall:"PARTIAL",authority:"SHARED_PRIVATE_DIAGNOSTIC_ONLY",currentSourceVerified:false,publicAuthorized:false,nativeBundleComplete:false,attachmentsVerified:false,revisionHistoryVerified:false,renderVerified:false,...extra});
 if(!request||!Number.isSafeInteger(request.offset)||request.offset<0||!Number.isSafeInteger(request.limit)||request.limit<1||request.limit>8||request.offset>8194||request.offset>0&&!hex(request.pin)||request.pin!==undefined&&!hex(request.pin)||!v6SharedPreservationJobs(S,table).some(j=>same(j,parent))||parent.representation!=="DOCS_EVIDENCE_BUNDLE")throw Error("V6_SHARED_COVERAGE_REQUEST");
 if(!io.current()||!io.checkBinding(b))throw Error("V6_SHARED_COVERAGE_BINDING");
 const m=v6SharedPreservationApprovalIdentity(parent),ptr=io.head(scope),seal=io.head(scope+"_binding"),expected=io.digestText(S.canonical({writerId:b.writerId,rootId:b.rootId,folderId:b.folderId,journalFolderId:b.journalFolderId}));
 if(!ptr&&!seal)return out("SHARED_COVERAGE_NO_JOURNAL",{rows:[],nextOffset:null});
 if(!ptr||!seal||seal.digest!==expected)throw Error("V6_SHARED_COVERAGE_SEAL");
 const store=S.build(io,scope),header=store.loadHeader();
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
 const selected=children.slice(request.offset,request.offset+request.limit),rows=selected.map(j=>read(j).row),counts={};
 for(const r of rows)counts[r.status]=(counts[r.status]||0)+1;
 if(!stable())throw Error("V6_SHARED_COVERAGE_CHANGED");
 return out("SHARED_COVERAGE_PAGE_RECHECKED",{pin,manifests,denominatorKnown:true,approvedChildren:children.length,imagesApproved:captureImages,revisionsApproved:captureRevisionExports,unresolvedCount,offset:request.offset,rows,counts,nextOffset:request.offset+rows.length<children.length?request.offset+rows.length:null,wholeBundleVerified:false,providerHistoryMayBeIncomplete:true});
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
  f.manifests=()=>{
   const doc={documentId:"source",tabs:[{tabProperties:{tabId:"tab"},documentTab:{body:{content:[{paragraph:{elements:[{textRun:{content:"甲\n"}}]}}]},inlineObjects:{a:{inlineObjectProperties:{embeddedObject:{imageProperties:{contentUri:"https://lh3.googleusercontent.com/private"}}}}}}}]};
   const plan=v6NativeEvidencePlan(doc,true),proof=v6NativeCopyCandidateStructure(m,doc,digest);f.loc=plan.images[0].locator;
   f.structure=f.add(make("DOCS_STRUCTURE"),"application/json",encode(S.canonical(plan.sanitized)),{structureSha256:proof.sha256,apiTabs:proof.tabs,imageLocators:[f.loc],unresolved:plan.unresolved});
   const index={sourceId:m.id,sourceVersion:m.version,rows:[{id:"r1"},{id:"r2"}],apiPagesComplete:true,providerHistoryMayBeIncomplete:true,revisionContentVerified:false};
   f.index=f.add(make("DOCS_REVISION_INDEX"),"application/json",encode(S.canonical(index)),{apiPagesComplete:true,revisionIds:["r1","r2"]});
  };
  f.page=(request={offset:0,limit:8},p=parent,t=table)=>v6SharedEvidenceCoveragePage(S,f.io,b,t,p,request);return f;
 }
 let f=fixture();ok("absent journal explicit no denominator",f.page().status==="SHARED_COVERAGE_NO_JOURNAL");
 f.manifests();let r=f.page();ok("verified manifests measure three approved children, missing are counted",r.denominatorKnown&&r.approvedChildren===3&&r.counts.MISSING_RECEIPT===3&&!r.wholeBundleVerified);
 ok("manifest bytes re-read rather than trusting summary",f.reads===2);
 const pin=r.pin;f.image=f.add(make("DOCS_IMAGE",f.loc),"image/png",[137,80,78,71,13,10,26,10],{});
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
 return out;
}
