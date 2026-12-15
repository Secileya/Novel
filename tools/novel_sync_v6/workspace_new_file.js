/* New-file admission for a proven isolated target. Creation is not an
 * overwrite CAS: Drive permits duplicate names. A complete name/parent/ACL
 * observation, durable intent and exact post-create identity are required.
 * Native import conversion may normalize bytes; it does not get a baseline
 * until the exporter and supported structure exactly match the pinned Git.
 */
function v6WorkspaceNewFileName(spec){
 const path=spec?.path;
 if(typeof path!=="string"||!path.startsWith("小說/")||path.split("/").length<3||path.split("/").length>8||path.split("/").includes("衍生閱讀")||path.split("/").some(x=>!x||x==="."||x===".."||/[\\\x00-\x1f\x7f]/.test(x)))return null;
 const name=path.split("/").at(-1),p=spec.profile;
 if(p==="DOC_TEXT_V1"&&spec.mime==="text/plain"&&name.endsWith(".txt")&&name.length>4||p==="DOC_MARKDOWN_V1"&&spec.mime==="text/markdown"&&name.endsWith(".md")&&name.length>3)return {name:name.slice(0,name.lastIndexOf(".")),sourceName:name,mime:"application/vnd.google-apps.document",sourceMime:spec.mime,native:true};
 if(p==="RAW_BYTES"&&typeof spec.mime==="string"&&/^[a-z0-9.+-]+\/[a-z0-9.+-]+$/i.test(spec.mime)&&!spec.mime.startsWith("application/vnd.google-apps."))return {name,sourceName:name,mime:spec.mime,sourceMime:spec.mime,native:false};
 return null;
}
function v6WorkspaceImportedStructure(doc,bytes,spec,digest){
 if(spec.profile==="DOC_MARKDOWN_V1"){
  const p=v6WorkspaceRichDocProjection(doc,bytes);if(p)return {kind:"RICH_MARKDOWN",sha256:digest(v6NativeCanonical(p.structure))};
  const q=v6WorkspaceStructuredProjection(doc,bytes);if(q)return {kind:"STRUCTURED_MARKDOWN",sha256:digest(v6NativeCanonical(q.structure))};
  const t=v6WorkspaceTableProjection(doc,bytes);if(t)return {kind:"TABLE_MARKDOWN",sha256:digest(v6NativeCanonical(t.structure))};
 }
 if(!["DOC_TEXT_V1","DOC_MARKDOWN_V1"].includes(spec.profile))return null;
 let text;try{text=v6StrictUtf8(bytes);}catch(_){return null;}
 // Reuse literal parser's exact body/indices/style checks with a hypothetical
 // harmless append, never actually dispatch this request.
 const target=text.endsWith("\n")?text.slice(0,-1)+" V6\n":text+" V6";
 const p=v6WorkspacePlainDocPlan(doc,bytes,Array.from(target).flatMap(c=>{const n=c.codePointAt(0);return n<128?[n]:n<2048?[192|(n>>6),128|(n&63)]:n<65536?[224|(n>>12),128|((n>>6)&63),128|(n&63)]:[240|(n>>18),128|((n>>12)&63),128|((n>>6)&63),128|(n&63)];}),spec.profile);
 return p.status==="DOC_LITERAL_PATCH"?{kind:"LITERAL",sha256:digest(v6NativeCanonical({text,profile:spec.profile}))}:null;
}
function createV6WorkspaceDriveCreate(io,b){
 const C=v6NativeCanonical,hash=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),ver=x=>typeof x==="string"&&/^[0-9]{1,40}$/.test(x),same=(a,z)=>C(a)===C(z),clean=v6WorkspaceCleanObservation;
 const author=b?.mode==="AUTHOR_MAIN_CANDIDATE"&&b.productionTarget===true&&b.ref==="main"&&typeof io.checkAuthorScope==="function",isolated=b?.mode==="ISOLATED_VALIDATION_ONLY"&&b.productionTarget===false&&/^validation\/novel-v6-workspace-[a-z0-9-]+$/.test(b.ref);
 if(!b||(!author&&!isolated)||b.repository!=="Secileya/Novel"||!id(b.writerId)||!id(b.rootId))throw Error("WORKSPACE_CREATE_BINDING");
 const current=sp=>author?io.checkAuthorScope(b,sp)===true:io.checkIsolation(b,sp)===true;
 // Author creations are editable sources, not private technical artifacts.
 const tags=a=>author?{workspaceV6Writer:b.writerId,workspaceV6Create:a.key,workspaceV6SourceSha:a.sha256}:{novelV6Writer:b.writerId,novelV6WorkspaceCreate:a.key,novelV6WorkspaceSourceSha:a.sha256};
 function fixed(i,sp,bytes){
  const n=v6WorkspaceNewFileName(sp);
  if(!n||!current(sp)||i?.action!=="G2D_CREATE_CANDIDATE"||i.direction!=="G2D"||!hash(i.key)||i.path!==sp.path||i.source?.path!==sp.path||i.source?.profile!==sp.profile||i.source?.state!=="PRESENT"||i.destination?.path!==sp.path||i.destination?.profile!==sp.profile||i.destination?.state!=="ABSENT"||!id(i.destination.parentId)||!bytes||bytes.length<1||bytes.length>io.maxBytes||io.digestBytes(bytes)!==i.source.contentSha256||io.allowedBytes(sp,i.source.contentSha256)!==true)return null;
  return {key:i.key,path:sp.path,profile:sp.profile,parentId:i.destination.parentId,...n,sha256:i.source.contentSha256,bytes:bytes.length};
 }
 function unchanged(i,sp){return current(sp)&&same(clean(io.readDrive(sp)),i.destination)&&same(clean(io.readGit(sp)),i.source);}
 function prepare(i,sp,bytes){
  const p=fixed(i,sp,bytes);if(!p||!unchanged(i,sp))return null;
  if(p.native){if(io.supportsImport(p.sourceMime,p.mime)!==true)return null;}
  const objectId=p.native?null:io.allocateId();if(!p.native&&(!id(objectId)||io.findId(objectId)!==null))throw Error("WORKSPACE_CREATE_RESERVED_ID");
  return {...p,objectId};
 }
 function validate(i,sp,bytes){
  const p=fixed(i,sp,bytes),a=i.driveCreate;
  if(!p||!a||!same(a,{...p,objectId:a.objectId})||(a.native?a.objectId!==null:!id(a.objectId)))return null;
  return a;
 }
 function preflight(i,sp,bytes){
  const a=validate(i,sp,bytes);
  if(!a||!unchanged(i,sp)||a.native&&io.supportsImport(a.sourceMime,a.mime)!==true||!a.native&&io.findId(a.objectId)!==null)throw Error("WORKSPACE_CREATE_PRECONDITION");
  const meta={...(a.objectId?{id:a.objectId}:{}),name:a.name,mimeType:a.mime,parents:[a.parentId],appProperties:tags(a)};
  return ()=>{
   if(!unchanged(i,sp))throw Error("WORKSPACE_CREATE_RACE");
   const r=io.create(meta,bytes,a.sourceMime,a.sourceName);
   if(!id(r?.id)||a.objectId&&r.id!==a.objectId)throw Error("WORKSPACE_CREATE_RESPONSE");
   io.recordCreateResponse({key:a.key,objectId:r.id,sha256:a.sha256});
  };
 }
 function verifyDispatch(i,to,sp){
  const a=i.driveCreate,n=v6WorkspaceNewFileName(sp);
  if(!a||!n||a.key!==i.key||a.path!==sp.path||a.profile!==sp.profile||a.parentId!==i.destination?.parentId||a.sha256!==i.source?.contentSha256||!same({name:a.name,sourceName:a.sourceName,mime:a.mime,sourceMime:a.sourceMime,native:a.native},n)||(a.native?a.objectId!==null:!id(a.objectId))||!current(sp)||to.state!=="PRESENT"||to.path!==a.path||to.profile!==a.profile||!id(to.id)||!ver(to.version)||to.parentId!==a.parentId||to.name!==a.name||to.contentSha256!==a.sha256||a.objectId&&to.id!==a.objectId)return null;
  const r=io.readCreateResponse(a.key);if(r&&(r.key!==a.key||r.objectId!==to.id||r.sha256!==a.sha256))return null;
  const m=io.meta(to.id),valid=x=>x&&x.id===to.id&&x.version===to.version&&x.name===a.name&&x.mime===a.mime&&x.ownedByMe===true&&x.shared===false&&x.trashed===false&&!x.driveId&&same(x.parents,[a.parentId])&&Object.entries(tags(a)).every(([k,v])=>x.appProperties?.[k]===v);
  if(!valid(m)||!io.ownerOnly(to.id))return null;
  const observed=io.readDrive(sp);if(!same(clean(observed),to)||!observed.bytes||observed.bytes.length!==a.bytes||io.digestBytes(observed.bytes)!==a.sha256)return null;
  let structure=null,revisionId=null;
  if(a.native){
   const doc=io.document(to.id);if(doc?.documentId!==to.id||typeof doc.revisionId!=="string"||!doc.revisionId)return null;
   structure=v6WorkspaceImportedStructure(doc,observed.bytes,sp,io.digestText);if(!structure||!hash(structure.sha256))return null;revisionId=doc.revisionId;
  }
  if(!valid(io.meta(to.id))||!io.ownerOnly(to.id)||!same(clean(io.readDrive(sp)),to)||!current(sp))return null;
  return {verified:true,operationKey:i.key,createdObjectId:to.id,revisionId,structure,identity:r?"CREATE_RESPONSE_AND_TAG":"UNIQUE_TAGGED_CREATE_READBACK"};
 }
 return {prepare,preflight,verifyDispatch};
}
function testV6WorkspaceDriveCreate(){
 const a=[],ok=(n,v)=>{if(!v)throw Error(n);a.push(n)},fails=f=>{try{f();return false}catch(_){return true}},C=v6NativeCanonical,digest=s=>{let h=2166136261;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);},bytes=s=>Array.from(s).map(c=>c.charCodeAt(0)),db=x=>digest(v6StrictUtf8(x)),b={mode:"ISOLATED_VALIDATION_ONLY",productionTarget:false,repository:"Secileya/Novel",writerId:"writer",rootId:"fixture",ref:"validation/novel-v6-workspace-create"};
 function fixture(raw=false){
  const sp={path:"小說/新作/"+(raw?"data.bin":"chapter.txt"),profile:raw?"RAW_BYTES":"DOC_TEXT_V1",mime:raw?"application/octet-stream":"text/plain"},data=bytes("hello\n"),source={state:"PRESENT",verified:true,path:sp.path,profile:sp.profile,commit:"a".repeat(40),blob:"b".repeat(40),mode:"100644",contentSha256:db(data)},dest={state:"ABSENT",verified:true,path:sp.path,profile:sp.profile,parentId:"p"},f={m:null,data:null,response:null,writes:0,lose:false,allow:true,import:true,version:"1",normalized:false,foreign:false};
  const read=()=>f.m?{state:"PRESENT",verified:true,path:sp.path,profile:sp.profile,parentId:"p",id:f.m.id,name:f.m.name,version:f.version,contentSha256:db(f.data),bytes:f.data.slice()}:dest;
  const document=id=>{const text=v6StrictUtf8(f.data);return {documentId:id,revisionId:"r1",tabs:[{tabProperties:{tabId:"t.0"},documentTab:{body:{content:[{startIndex:1,endIndex:1+text.length,paragraph:{elements:[{startIndex:1,endIndex:1+text.length,textRun:{content:text}}]}}]}}}]};};
  const io={maxBytes:100,digestText:digest,digestBytes:db,checkIsolation:()=>f.allow,allowedBytes:(sp,h)=>h===source.contentSha256,readDrive:read,readGit:()=>({...source,bytes:data}),supportsImport:()=>f.import,allocateId:()=>"reserved",findId:k=>f.foreign?{id:k}:null,meta:()=>({...f.m,version:f.version}),ownerOnly:()=>true,document,create:(m,x)=>{f.writes++;f.m={...m,id:m.id||"native",mime:m.mimeType,ownedByMe:true,shared:false,trashed:false};f.data=f.normalized?bytes("normalized\n"):x.slice();if(f.lose)throw Error("lost response");return {id:f.m.id};},recordCreateResponse:r=>{f.response=r;},readCreateResponse:()=>f.response};
  const w=createV6WorkspaceDriveCreate(io,b),i={key:"f".repeat(64),path:sp.path,direction:"G2D",action:"G2D_CREATE_CANDIDATE",source,destination:dest};
  f.prepare=()=>{i.driveCreate=w.prepare(i,sp,data);return i.driveCreate;};f.send=()=>w.preflight(i,sp,data)();f.verify=()=>w.verifyDispatch(i,v6WorkspaceCleanObservation(read()),sp);return {...f,state:f,io,w,i,sp,read,prepare:f.prepare,send:f.send,verify:f.verify};
 }
 let f=fixture();ok("native creation exact imported MIME and no reserved ID",f.prepare().native&&f.i.driveCreate.objectId===null);f.send();ok("native creation readback binds same tagged document and revision",f.verify()?.verified===true&&f.state.writes===1);
 f=fixture();f.prepare();f.state.lose=true;ok("native lost response retains created tagged identity",fails(f.send)&&f.state.writes===1);ok("unique tagged native readback reconciles without second create",f.verify()?.identity==="UNIQUE_TAGGED_CREATE_READBACK"&&f.state.writes===1);
 f=fixture();f.prepare();f.state.normalized=true;f.send();ok("converted normalized bytes never establish baseline",f.verify()===null);
 f=fixture();f.state.import=false;ok("provider import format not advertised held",f.prepare()===null);
 f=fixture();f.prepare();f.state.allow=false;ok("revoked scope stops create",fails(f.send)&&f.state.writes===0);
 f=fixture();f.prepare();f.state.m={id:"external",name:"chapter"};f.state.data=bytes("hello\n");ok("existing destination race not overwritten",fails(f.send)&&f.state.writes===0);
 f=fixture(true);ok("raw creation reserved ID no conversion",f.prepare().objectId==="reserved"&&f.i.driveCreate.mime==="application/octet-stream");f.send();ok("raw exact bytes and ID verified",f.verify()?.createdObjectId==="reserved");
 f=fixture(true);f.state.foreign=true;ok("reserved object collision refused",fails(f.prepare));
 f=fixture();f.prepare();f.send();f.state.m.appProperties.novelV6WorkspaceCreate="bad";ok("matching bytes without operation tag not adopted",f.verify()===null);
 return a;
}
