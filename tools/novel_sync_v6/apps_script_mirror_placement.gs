/* V6 new GAS mirror placement adapter. Isolated owner-only scope; complete path queries and one-directory create-only steps. */
function createV6DrivePlacementIO(s,b,control,journal,budget,git){
 const canonical=x=>x===null||typeof x!=="object"?JSON.stringify(x):Array.isArray(x)?"["+x.map(canonical).join(",")+"]":"{"+Object.keys(x).sort().map(k=>JSON.stringify(k)+":"+canonical(x[k])).join(",")+"}";
 const F="application/vnd.google-apps.folder",id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),hash=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),seg=x=>typeof x==="string"&&x.length>0&&x.length<=255&&x!=="."&&x!==".."&&!x.startsWith(".")&&!/[\/\\\u0000-\u001f\u007f]/.test(x);
 if(!b||b.isolated!==true||!id(b.writerId)||!id(b.rootId)||!id(b.mirrorId)||!Array.isArray(b.anchor)||!b.anchor.length||b.anchor.length>24||b.anchor.some(x=>!id(x.id)||!seg(x.name))||new Set([b.rootId,...b.anchor.map(x=>x.id)]).size!==b.anchor.length+1||b.anchor[b.anchor.length-1].id!==b.mirrorId||b.anchor[b.anchor.length-1].name!=="小說"||!Number.isSafeInteger(b.maxBytes)||b.maxBytes<1||b.maxBytes>20*1024*1024)throw Error("V6_MIRROR_CONFIG");
 const familyOnly=b.workspaceFamilyOnly===true;
 if(familyOnly&&(b.anchor.length!==2||b.anchor[0].name!=="Novel_小說工作區"||b.anchor[1].name!=="小說"))throw Error("WORKSPACE_FAMILY_PLACEMENT_SCOPE");
 const fields="id,name,mimeType,version,size,parents,trashed,ownedByMe,shared,driveId,appProperties,capabilities(canDownload,canAddChildren)"+(familyOnly?",sha256Checksum":"");
 const api="https://www.googleapis.com/drive/v3/files",norm=m=>({id:m.id,name:m.name,mime:m.mimeType,version:typeof m.version==="string"&&/^[0-9]{1,40}$/.test(m.version)?m.version:Number.isSafeInteger(m.version)&&m.version>=0?String(m.version):null,size:m.size,...(familyOnly?{sha256Checksum:m.sha256Checksum||null}:{}),parents:m.parents,trashed:m.trashed,ownedByMe:m.ownedByMe,shared:m.shared,driveId:m.driveId,appProperties:m.appProperties,canDownload:m.capabilities?.canDownload===true,canAddChildren:m.capabilities?.canAddChildren===true});
 function get(url,missing=false){const r=budget.call("fetch",()=>s.fetch(url,{method:"get",headers:{Authorization:"Bearer "+s.token()},muteHttpExceptions:true,followRedirects:false}));const code=r.getResponseCode();budget.http(code,r.getAllHeaders());if(code===404&&missing)return null;if(code!==200)throw Error("V6_DRIVE_HTTP_"+code);return r;}
 const json=url=>JSON.parse(get(url).getContentText());
 function meta(k){if(!id(k))throw Error("V6_DRIVE_ID");const r=get(api+"/"+encodeURIComponent(k)+"?supportsAllDrives=true&fields="+encodeURIComponent(fields),true);if(!r)return null;const m=norm(JSON.parse(r.getContentText()));if(k!=="root"&&m.id!==k)throw Error("V6_METADATA_ID");return m;}
 function owner(m){return m&&m.ownedByMe===true&&m.shared===false&&m.trashed===false&&!m.driveId;}
 function ownerPermission(k){const p=json(api+"/"+encodeURIComponent(k)+"/permissions?fields="+encodeURIComponent("nextPageToken,permissions(type,role)")+"&supportsAllDrives=true");return !p.nextPageToken&&Array.isArray(p.permissions)&&p.permissions.length===1&&p.permissions[0].type==="user"&&p.permissions[0].role==="owner";}
 function rootMatches(k){const m=meta("root");return s.scriptId()===b.writerId&&k===b.rootId&&m&&m.id===k&&m.mime===F&&owner(m);}
 function folder(m,parent,name){return owner(m)&&m.mime===F&&m.name===name&&Array.isArray(m.parents)&&m.parents.length===1&&m.parents[0]===parent;}
 function quote(x){return "'"+x.replace(/\\/g,"\\\\").replace(/'/g,"\\'")+"'";}
 function children(parent,name){
  if(!id(parent)||!seg(name))throw Error("V6_LIST_SCOPE");
  let token=null,seen=new Set(),ids=new Set(),items=[];
  for(let i=0;i<32;i++){
   const q=quote(parent)+" in parents and trashed = false"+(familyOnly?"":" and name = "+quote(name));
   const p=json(api+"?corpora=user&spaces=drive&includeItemsFromAllDrives=false&supportsAllDrives=true&pageSize=100&fields="+encodeURIComponent("nextPageToken,incompleteSearch,files("+fields+")")+"&q="+encodeURIComponent(q)+(token?"&pageToken="+encodeURIComponent(token):""));
   if(!Array.isArray(p.files)||p.incompleteSearch===true)return {complete:false,items};
   for(const r of p.files){const m=norm(r);if(!id(m.id)||ids.has(m.id)||typeof m.name!=="string"||!Array.isArray(m.parents)||m.parents.length!==1||m.parents[0]!==parent||m.trashed!==false)return {complete:false,items};ids.add(m.id);
    if(familyOnly&&m.name.normalize("NFC").toLowerCase()!==name.normalize("NFC").toLowerCase())continue;
    if(m.name!==name)return {complete:false,items};items.push(m);}
   if(!p.nextPageToken)return {complete:true,items};
   if(typeof p.nextPageToken!=="string"||seen.has(p.nextPageToken))return {complete:false,items};
   token=p.nextPageToken;seen.add(token);
  }
  return {complete:false,items};
 }
 // Verify every ancestor by ID, name, parent and owner-only permissions. Only an
 // existing unique descendant under the configured mirror may be a write parent.
 function anchor(){if(!rootMatches(b.rootId)||familyOnly&&!ownerPermission(b.rootId))throw Error("V6_ROOT_CHANGED");let parent=b.rootId;for(const x of b.anchor){if(!folder(meta(x.id),parent,x.name)||!ownerPermission(x.id))throw Error("V6_ANCHOR_CHANGED");if(familyOnly){const q=children(parent,x.name);if(!q.complete||q.items.length!==1||q.items[0].id!==x.id)throw Error("V6_ANCHOR_CHANGED");}parent=x.id;}return parent;}
 // Recheck recorded folder identity on every actual media write, even
 // when the path already exists and the folder creation step is not invoked.
 function checkedFolderIntent(parent,name,path,live){
  const key=s.digestText(JSON.stringify(["FOLDER",b.writerId,b.mirrorId,parent,name])),dispatchKey=s.digestText(JSON.stringify(["V6_FOLDER_DISPATCH",key]));
  if(!hash(key)||!hash(dispatchKey)||key===dispatchKey)throw Error("V6_FOLDER_KEY");
  const j=journal.get(key),sent=journal.get(dispatchKey);
  if(!j)return !sent;
  const base={key,parentId:parent,name,path,objectId:j.objectId};
  if(!id(j.objectId)||canonical(j)!==canonical(j.operation==="FOLDER_CREATE_V2"?{...base,operation:"FOLDER_CREATE_V2"}:base)||live.id!==j.objectId||live.appProperties?.novelV6Placement!==key||live.appProperties?.novelV6Writer!==b.writerId)return false;
  return j.operation==="FOLDER_CREATE_V2"?canonical(sent)===canonical({key:dispatchKey,operation:"FOLDER_DISPATCH_V2",intentKey:key,path,parentId:parent,name,objectId:j.objectId}):!sent;
 }
 function parentFor(path,readOnly=false){
  if(typeof path!=="string"||path.length>1800||!path.startsWith("小說/")||!path.split("/").every(seg))throw Error("V6_PATH");
  let parent=anchor(),prefix="小說";const parts=path.split("/").slice(1);parts.pop();
  for(const n of parts){prefix+="/"+n;const q=children(parent,n);if(!q.complete||q.items.length!==1||!folder(q.items[0],parent,n))throw Error("V6_PARENT_NOT_UNIQUE");const live=meta(q.items[0].id);if(!folder(live,parent,n)||!ownerPermission(live.id)||!checkedFolderIntent(parent,n,prefix,live))throw Error("V6_PARENT_IDENTITY_REVIEW");parent=live.id;}
  const m=meta(parent);if(!owner(m)||m.mime!==F||(!readOnly&&m.canAddChildren!==true))throw Error("V6_PARENT_WRITE_DENIED");
  return parent;
 }
 function allocateId(){const r=budget.call("drive",()=>s.generate({count:1,space:"drive",type:"files"}));if(!r||!Array.isArray(r.ids)||r.ids.length!==1||!id(r.ids[0]))throw Error("V6_GENERATE_ID");return r.ids[0];}
 function readDestination(k){const a=meta(k);if(!owner(a)||!ownerPermission(k)||!a.version||a.mime.startsWith("application/vnd.google-apps.")||a.canDownload!==true||!/^[0-9]+$/.test(String(a.size))||Number(a.size)>b.maxBytes)throw Error("V6_DESTINATION_READ");const bytes=get(api+"/"+encodeURIComponent(k)+"?alt=media&supportsAllDrives=true").getContent(),z=meta(k);if(JSON.stringify(a)!==JSON.stringify(z)||bytes.length!==Number(a.size))throw Error("V6_DESTINATION_RACE");return {meta:z,bytes};}
 function verifiedMirrorDispatch(j){
  const key=s.digestText(JSON.stringify(["V6_MIRROR_FILE_DISPATCH",j.key]));
  if(!hash(key)||key===j.key)return false;
  return j.dispatchProtocol===2&&canonical(journal.get(key))===canonical({key,operation:"G2D_FILE_DISPATCH_V2",intentKey:j.key,path:j.path,parentId:j.parentId,name:j.name,objectId:j.objectId});
 }
 function createOnly(j,bytes,mime,guard){
  if(!j||!id(j.objectId)||!hash(j.key)||!hash(j.sha256)||!seg(j.name)||j.name!==j.path.split("/").pop()||typeof mime!=="string"||mime.startsWith("application/vnd.google-apps.")||bytes.length>b.maxBytes||s.digestBytes(bytes)!==j.sha256||parentFor(j.path)!==j.parentId)throw Error("V6_MIRROR_CREATE");
  if(canonical(journal.get(j.key))!==canonical(j))throw Error("V6_INTENT_NOT_DURABLE");
  const q=children(j.parentId,j.name);if(!q.complete||q.items.length||meta(j.objectId))throw Error("V6_DESTINATION_CHANGED");
  const approved=control.read(j.path);if(!approved||approved.privateMirrorApproved!==true||approved.path!==j.path||approved.sha256!==j.sha256||approved.mime!==mime||approved.bytes!==bytes.length||git.currentGitBlob(j.path)!==approved.blob)throw Error("V6_MIRROR_CONTROL_CHANGED");
  if(j.operation==="G2D_LEGACY_REPAIR"&&(typeof guard!=="function"||guard()!==true))throw Error("V6_LEGACY_REPAIR_CREATE_GUARD");
  if(j.dispatchProtocol===2&&(!verifiedMirrorDispatch(j)||typeof guard!=="function"||guard()!==true))throw Error("V6_MIRROR_DISPATCH_GUARD");
  const m={id:j.objectId,name:j.name,mimeType:mime,parents:[j.parentId],appProperties:{novelV6Placement:j.key,novelV6Writer:b.writerId}};
  const r=budget.call("drive",()=>s.create(m,s.blob(bytes,mime,j.name)));if(!r||r.id!==j.objectId)throw Error("V6_CREATED_ID");
 }
 function createVersionOnly(j,bytes,mime,guard){
  if(!j||j.operation!=="G2D_VERSION_CREATE"||typeof guard!=="function"||!id(j.objectId)||!id(j.originalId)||j.objectId===j.originalId||!hash(j.key)||!hash(j.sha256)||!/^[a-f0-9]{40}$/.test(j.blob||"")||!seg(j.name)||typeof j.originalPath!=="string"||typeof git.mirrorVersionPath!=="function"||j.path!==git.mirrorVersionPath({path:j.originalPath,blob:j.blob})||j.name!==j.path.split("/").pop()||j.mime!==mime||mime.startsWith("application/vnd.google-apps.")||j.bytes!==bytes.length||bytes.length>b.maxBytes||s.digestBytes(bytes)!==j.sha256||git.gitBlob(bytes)!==j.blob||parentFor(j.path)!==j.parentId||parentFor(j.originalPath)!==j.parentId)throw Error("V6_MIRROR_VERSION_CREATE");
  if(canonical(journal.get(j.key))!==canonical(j))throw Error("V6_INTENT_NOT_DURABLE");
  const approved=control.read(j.originalPath);
  if(!approved||approved.privateMirrorApproved!==true||approved.versionArchiveApproved!==true||approved.path!==j.originalPath||approved.blob!==j.blob||approved.sha256!==j.sha256||approved.mime!==mime||approved.bytes!==bytes.length||git.currentGitBlob(j.originalPath)!==j.blob)throw Error("V6_MIRROR_VERSION_CONTROL");
  const original=meta(j.originalId),q=children(j.parentId,j.name),o=children(j.parentId,j.originalPath.split("/").pop());
  if(!owner(original)||!ownerPermission(j.originalId)||original.version!==j.originalVersion||original.name!==j.originalPath.split("/").pop()||canonical(original.parents)!==canonical([j.parentId])||!o.complete||o.items.length!==1||o.items[0].id!==j.originalId||!q.complete||q.items.length||meta(j.objectId)||j.dispatchProtocol===2&&!verifiedMirrorDispatch(j)||guard()!==true)throw Error("V6_MIRROR_VERSION_RECHECK");
  const m={id:j.objectId,name:j.name,mimeType:mime,parents:[j.parentId],appProperties:{novelV6Placement:j.key,novelV6Writer:b.writerId}};
  const r=budget.call("drive",()=>s.create(m,s.blob(bytes,mime,j.name)));if(!r||r.id!==j.objectId)throw Error("V6_CREATED_ID");
 }
 // B09: durable reserve + dispatch for bounded one-directory creation.
 // Never recreate a previously dispatched folder after disappearance.
 function ensureOneFolder(path,expectedControl,sourceCurrent){
  if(familyOnly&&(!expectedControl||path!==v6FamilyFileTarget04(expectedControl.generation,expectedControl.sourcePath)))throw Error("WORKSPACE_FAMILY_PLACEMENT_PATH");
  return journal.lock(()=>{
   const allowed=()=>expectedControl&&expectedControl.privateMirrorApproved===true&&expectedControl.path===path&&typeof sourceCurrent==="function"&&canonical(control.read(path))===canonical(expectedControl)&&sourceCurrent();
   if(!allowed())return {status:"FOLDER_APPROVAL_REQUIRED"};
   if(typeof path!=="string"||path.length>1800||!path.startsWith("小說/")||!path.split("/").every(seg))throw Error("V6_FOLDER_PATH");
   let parent=anchor();const parts=path.split("/").slice(1);parts.pop();let prefix="小說";
   for(const n of parts){
    prefix+="/"+n;
    const key=s.digestText(JSON.stringify(["FOLDER",b.writerId,b.mirrorId,parent,n])),dispatchKey=s.digestText(JSON.stringify(["V6_FOLDER_DISPATCH",key]));
    if(!hash(key)||!hash(dispatchKey)||key===dispatchKey)throw Error("V6_FOLDER_KEY");
    const q=children(parent,n);if(!q.complete)return {status:"LIST_INCOMPLETE"};if(q.items.length>1)return {status:"ANCESTOR_COLLISION"};if(familyOnly&&prefix===V6_FAMILY_ROOT_04&&!q.items.length)return {status:"WORKSPACE_FAMILY_ROOT_REQUIRED"};
    let j=journal.get(key);const sent=journal.get(dispatchKey);
    const expected={key,parentId:parent,name:n,path:prefix};
    if(j&&(!id(j.objectId)||canonical(j)!==canonical(j.operation==="FOLDER_CREATE_V2"?{...expected,objectId:j.objectId,operation:"FOLDER_CREATE_V2"}:{...expected,objectId:j.objectId})))throw Error("V6_FOLDER_INTENT");
    const dispatch=j?{key:dispatchKey,operation:"FOLDER_DISPATCH_V2",intentKey:key,path:prefix,parentId:parent,name:n,objectId:j.objectId}:null;
    if(sent&&(!j||j.operation!=="FOLDER_CREATE_V2"||canonical(sent)!==canonical(dispatch)))return {status:"FOLDER_DISPATCH_CONFLICT_REVIEW"};
    if(q.items.length){
     const m=q.items[0],live=meta(m.id);
     if(!folder(m,parent,n)||!folder(live,parent,n)||!ownerPermission(m.id))return {status:"ANCESTOR_CHANGED"};
     if(j&&(m.id!==j.objectId||live.appProperties?.novelV6Placement!==key||live.appProperties?.novelV6Writer!==b.writerId||j.operation==="FOLDER_CREATE_V2"&&!sent))return {status:"FOLDER_INTENT_LOCATION_REVIEW"};
     parent=m.id;continue;
    }
    if(j&&meta(j.objectId))return {status:"FOLDER_INTENT_LOCATION_REVIEW"};
    // An old intent has no dispatch evidence; it may already have created a
    // now deleted object. Fail closed rather than infer permission to retry.
    if(sent||j&&j.operation!=="FOLDER_CREATE_V2")return {status:"FOLDER_DISPATCH_UNCERTAIN_REVIEW"};
    if(parentFor(prefix)!==parent)return {status:"PARENT_CHANGED"};
    if(!j){j={...expected,objectId:allocateId(),operation:"FOLDER_CREATE_V2"};journal.put(key,j);}
    const record={key:dispatchKey,operation:"FOLDER_DISPATCH_V2",intentKey:key,path:prefix,parentId:parent,name:n,objectId:j.objectId};
    budget.reserve({fetch:12,drive:1},3000);
    const clear=()=>{const latest=children(parent,n);return latest.complete&&!latest.items.length&&!meta(j.objectId);};
    if(canonical(journal.get(key))!==canonical(j)||journal.get(dispatchKey)||!allowed()||parentFor(prefix)!==parent||!clear()||familyOnly&&s.beforeFamilyMutation?.()!==true)return {status:"FOLDER_RECHECK_REQUIRED"};
    journal.put(dispatchKey,record);
    if(canonical(journal.get(dispatchKey))!==canonical(record)||canonical(journal.get(key))!==canonical(j)||!allowed()||parentFor(prefix)!==parent||!clear())return {status:"FOLDER_DISPATCH_UNCERTAIN_REVIEW"};
    const r=budget.call("drive",()=>s.createFolder({id:j.objectId,name:n,mimeType:F,parents:[parent],appProperties:{novelV6Placement:key,novelV6Writer:b.writerId}}));
    if(!r||r.id!==j.objectId)throw Error("V6_FOLDER_ID");
    const read=children(parent,n),m=meta(j.objectId);
    return {status:read.complete&&read.items.length===1&&read.items[0].id===j.objectId&&folder(m,parent,n)&&m.appProperties?.novelV6Placement===key&&m.appProperties?.novelV6Writer===b.writerId&&ownerPermission(j.objectId)?"FOLDER_CREATED_VERIFIED":"FOLDER_READBACK_PENDING"};
   }
   return {status:"PARENTS_READY"};
  });
 }

 // A durable intent reserves identity; dispatch is separate so loss or
 // deletion after an uncertain provider request can never cause recreation.
 function fileDispatchRecord(j){
  const k=s.digestText(JSON.stringify(["V6_PRIVATE_FILE_DISPATCH",j.key]));
  if(!hash(k)||k===j.key)throw Error("V6_PRIVATE_FILE_DISPATCH_KEY");
  return {key:k,operation:"PRIVATE_FILE_DISPATCH_V2",intentKey:j.key,path:j.path,name:j.name,parentId:j.parentId,objectId:j.objectId};
 }
 function fileDispatchCheck(j){
  if(!j)return {valid:true,sent:false};
  const expected=fileDispatchRecord(j),row=journal.get(expected.key);
  return {valid:!row||j.dispatchProtocol===2&&canonical(row)===canonical(expected),sent:!!row,expected};
 }
 function fileDispatchSend(j,guard){
  const q=fileDispatchCheck(j);
  if(j.dispatchProtocol!==2||!q.valid||q.sent||!guard())return false;
  journal.put(q.expected.key,q.expected);
  return canonical(journal.get(q.expected.key))===canonical(q.expected)&&canonical(journal.get(j.key))===canonical(j)&&guard();
 }
 function placePrivateProject09(g,bytes,guard){
  const out=status=>({status,overall:"PARTIAL"});
  if(!g||g.privateProjectApproved!==true||g.privateMirrorApproved!==true||g.path!==v6PrivateProjectPath09({sourceId:g.sourceId,sourceVersion:g.sourceVersion,representation:g.representation,proposedPath:g.originalPath})||!hash(g.sha256)||!hash(g.sourceStageKey)||!id(g.sourceStageId)||!id(g.sourceId)||g.sourceStageId===g.sourceId||!Number.isSafeInteger(g.bytes)||g.bytes!==bytes.length||bytes.length>b.maxBytes||s.digestBytes(bytes)!==g.sha256||typeof guard!=="function")return out("PRIVATE_PROJECT_INPUT_REVIEW");
  const folders=ensureOneFolder(g.path,g,guard);if(folders.status!=="PARENTS_READY")return out(folders.status);
  return journal.lock(()=>{
   const authorized=()=>guard()===true&&canonical(control.read(g.path))===canonical(g);
   if(!authorized())return out("PRIVATE_PROJECT_APPROVAL_REQUIRED");
   const parent=parentFor(g.path),name=g.path.split("/").pop(),key=s.digestText(JSON.stringify(["PRIVATE_PROJECT_CREATE_09",b.writerId,b.mirrorId,g.path,g.sourceStageKey,g.sha256])),q=children(parent,name);
   if(!hash(key)||!q.complete||q.items.length>1)return out("PRIVATE_PROJECT_DESTINATION_REVIEW");
   let j=journal.get(key),prior=journal.getPrivateProjectReceipt09(key);
   const expected={...g,operation:"PRIVATE_PROJECT_CREATE_09",key,parentId:parent,name};
   if(j&&canonical(j)!==canonical({...expected,objectId:j.objectId,...(j.dispatchProtocol===2?{dispatchProtocol:2}:{})})||prior&&(!j||!v6PrivateProjectReceipt09(g,prior)||prior.id!==j.objectId||prior.parentId!==parent))return out("PRIVATE_PROJECT_INTENT_REVIEW");
   const dispatch=fileDispatchCheck(j);
   if(!dispatch.valid)return out("PRIVATE_PROJECT_DISPATCH_CONFLICT_REVIEW");
   if(q.items.length){if(!j||q.items[0].id!==j.objectId||j.dispatchProtocol===2&&!dispatch.sent)return out("PRIVATE_PROJECT_DESTINATION_OCCUPIED");}
   else{
    if(prior)return out("PRIVATE_PROJECT_VERIFIED_MISSING_REVIEW");
    if(j&&meta(j.objectId))return out("PRIVATE_PROJECT_INTENT_LOCATION_REVIEW");
    if(j&&(dispatch.sent||j.dispatchProtocol!==2))return out("PRIVATE_PROJECT_DISPATCH_UNCERTAIN_REVIEW");
    if(!j){j={...expected,objectId:allocateId(),dispatchProtocol:2};if([g.sourceId,g.sourceStageId,b.rootId,b.mirrorId].includes(j.objectId))throw Error("V6_PRIVATE_PROJECT_ID");journal.put(key,j);}
    budget.reserve({fetch:12,drive:1},5000);
    if(!authorized()||parentFor(g.path)!==parent||canonical(journal.get(key))!==canonical(j))return out("PRIVATE_PROJECT_WRITE_RECHECK");
    const clear=()=>{const again=children(parent,name);return again.complete&&!again.items.length&&!meta(j.objectId);};
    if(!clear())return out("PRIVATE_PROJECT_DESTINATION_REVIEW");
    if(!fileDispatchSend(j,()=>authorized()&&parentFor(g.path)===parent&&clear()))return out("PRIVATE_PROJECT_DISPATCH_UNCERTAIN_REVIEW");
    const meta0={id:j.objectId,name,mimeType:g.mime,parents:[parent],appProperties:{novelV6Placement:key,novelV6Writer:b.writerId,novelV6Derived:"PRIVATE_PROJECT_VERSION"}};
    const made=budget.call("drive",()=>s.create(meta0,s.blob(bytes,g.mime,name)));if(made?.id!==j.objectId)throw Error("V6_PRIVATE_PROJECT_CREATED_ID");
   }
   const read=readDestination(j.objectId),z=read.meta,again=children(parent,name);
   if(!again.complete||again.items.length!==1||again.items[0].id!==j.objectId||z.name!==name||z.parents?.length!==1||z.parents[0]!==parent||z.mime!==g.mime||z.appProperties?.novelV6Placement!==key||z.appProperties?.novelV6Writer!==b.writerId||z.appProperties?.novelV6Derived!=="PRIVATE_PROJECT_VERSION"||read.bytes.length!==g.bytes||s.digestBytes(read.bytes)!==g.sha256||prior&&prior.version!==z.version||!authorized())return out("PRIVATE_PROJECT_READBACK_REVIEW");
   const receipt={...g,kind:"PRIVATE_PROJECT_FILE",authority:"PRIVATE_PROJECT_VERSION_ONLY",canonSelected:false,publicationAuthorized:false,intentKey:key,id:z.id,parentId:parent,version:z.version,destinationReadbackVerified:true,destinationLocationVerified:true};
   journal.recordPrivateProjectReceipt09(g,receipt);
   return {status:"PRIVATE_PROJECT_VERSION_VERIFIED",receipt,overall:"PARTIAL"};
  });
 }
 function placeFamily04(g,bytes,guard){
  const out=status=>({status,overall:"PARTIAL"});
  if(!g||g.familyGenerationApproved!==true||g.privateMirrorApproved!==true||g.path!==v6FamilyFileTarget04(g.generation,g.sourcePath)||!hash(g.sha256)||!Number.isSafeInteger(g.bytes)||g.bytes!==bytes.length||bytes.length>b.maxBytes||s.digestBytes(bytes)!==g.sha256||git.gitBlob(bytes)!==g.blob||g.mime!=="text/markdown"||typeof guard!=="function")return out("FAMILY_INPUT_REVIEW");
  const folders=ensureOneFolder(g.path,g,guard);if(folders.status!=="PARENTS_READY")return out(folders.status);
  return journal.lock(()=>{
   const authorized=()=>canonical(control.read(g.path))===canonical(g)&&guard()&&git.currentGitBlob(g.sourcePath)===g.blob;
   if(!authorized())return out("FAMILY_APPROVAL_REQUIRED");
   const parent=parentFor(g.path),name=g.path.split("/").pop(),key=s.digestText(JSON.stringify(["FAMILY_GENERATION_CREATE",b.writerId,b.mirrorId,g.generation,g.path,g.blob])),q=children(parent,name);
   if(!hash(key)||!q.complete||q.items.length>1)return out("FAMILY_DESTINATION_REVIEW");
   let j=journal.get(key);
   const expected={operation:"FAMILY_GENERATION_CREATE",key,parentId:parent,name,path:g.path,generation:g.generation,sourcePath:g.sourcePath,blob:g.blob,sha256:g.sha256,bytes:g.bytes,mime:g.mime};
   if(j&&canonical(j)!==canonical({...expected,objectId:j.objectId,...(j.dispatchProtocol===2?{dispatchProtocol:2}:{})}))return out("FAMILY_INTENT_REVIEW");
   const dispatch=fileDispatchCheck(j);
   if(!dispatch.valid)return out("FAMILY_DISPATCH_CONFLICT_REVIEW");
   if(q.items.length){if(!j||q.items[0].id!==j.objectId||j.dispatchProtocol===2&&!dispatch.sent)return out("FAMILY_DESTINATION_OCCUPIED");}
   else{
    if(j&&meta(j.objectId))return out("FAMILY_INTENT_LOCATION_REVIEW");
    if(j&&(dispatch.sent||j.dispatchProtocol!==2))return out("FAMILY_DISPATCH_UNCERTAIN_REVIEW");
    if(!j){j={...expected,objectId:allocateId(),dispatchProtocol:2};journal.put(key,j);}
    budget.reserve({fetch:12,drive:1},5000);
    if(!authorized()||parentFor(g.path)!==parent||canonical(journal.get(key))!==canonical(j))return out("FAMILY_WRITE_RECHECK");
    const clear=()=>{const again=children(parent,name);return again.complete&&!again.items.length&&!meta(j.objectId);};
    if(!clear())return out("FAMILY_DESTINATION_REVIEW");
    if(familyOnly&&s.beforeFamilyMutation?.()!==true)return out("FAMILY_PHASE_REVIEW");
    if(!fileDispatchSend(j,()=>authorized()&&parentFor(g.path)===parent&&clear()))return out("FAMILY_DISPATCH_UNCERTAIN_REVIEW");
    const m={id:j.objectId,name,mimeType:g.mime,parents:[parent],appProperties:{novelV6Placement:key,novelV6Writer:b.writerId,novelV6Derived:"FAMILY_GENERATION"}};
    const created=budget.call("drive",()=>s.create(m,s.blob(bytes,g.mime,name)));if(created?.id!==j.objectId)throw Error("V6_FAMILY_CREATED_ID");
   }
   const r=readDestination(j.objectId),m=r.meta,again=children(parent,name);
   if(!again.complete||again.items.length!==1||again.items[0].id!==j.objectId||m.name!==name||m.parents?.length!==1||m.parents[0]!==parent||m.mime!==g.mime||m.appProperties?.novelV6Placement!==key||m.appProperties?.novelV6Writer!==b.writerId||m.appProperties?.novelV6Derived!=="FAMILY_GENERATION"||r.bytes.length!==g.bytes||s.digestBytes(r.bytes)!==g.sha256||git.gitBlob(r.bytes)!==g.blob||!authorized())return out("FAMILY_READBACK_REVIEW");
   return {status:"FAMILY_FILE_VERIFIED",receipt:{kind:"FAMILY_GENERATION_FILE",intentKey:key,generation:g.generation,path:g.path,sourcePath:g.sourcePath,blob:g.blob,sha256:g.sha256,bytes:g.bytes,mime:g.mime,id:m.id,parentId:parent,version:m.version,destinationReadbackVerified:true,destinationLocationVerified:true}};
  });
 }
 function verifyFamilySet04(grants,receipts,guard,pending=null){
  if(!Array.isArray(grants)||!grants.length||grants.length!==receipts?.length||typeof guard!=="function"||!grants.every((g,i)=>v6FamilyReceiptMatches04(g,receipts[i])&&g.path===v6FamilyFileTarget04(g.generation,g.sourcePath)))return null;
  return journal.lock(()=>{
   if(!guard()||!grants.every(g=>g.generation===grants[0].generation)||canonical(control.read(grants[0].path))!==canonical(grants[0]))return null;
   const parent=parentFor(grants[0].path),byId=new Map(receipts.map((r,i)=>[r.id,{r,g:grants[i]}]));
   if(byId.size!==receipts.length||receipts.some(r=>r.parentId!==parent))return null;
   // Recover the last navigation only through its exact durable create intent.
   // A lost provider response must not make a valid navigation an unknown extra.
   if(pending){
    const g=pending,name=g.path?.split("/").pop();
    if(g.sourcePath!==V6_FAMILY_NAV_04||g.generation!==grants[0].generation||g.path!==v6FamilyFileTarget04(g.generation,g.sourcePath)||grants.some(x=>x.path===g.path)||canonical(control.read(g.path))!==canonical(g))return null;
    const key=s.digestText(JSON.stringify(["FAMILY_GENERATION_CREATE",b.writerId,b.mirrorId,g.generation,g.path,g.blob])),j=journal.get(key);
    if(j){
     const expected={operation:"FAMILY_GENERATION_CREATE",key,parentId:parent,name,path:g.path,generation:g.generation,sourcePath:g.sourcePath,blob:g.blob,sha256:g.sha256,bytes:g.bytes,mime:g.mime,objectId:j.objectId};
     const dispatch=fileDispatchCheck(j);
     if(canonical(j)!==canonical({...expected,...(j.dispatchProtocol===2?{dispatchProtocol:2}:{})})||!dispatch.valid||byId.has(j.objectId))return null;
     if(meta(j.objectId)){
      if(j.dispatchProtocol===2&&!dispatch.sent)return null;
      const z=readDestination(j.objectId),m=z.meta;
      if(m.name!==name||m.parents?.length!==1||m.parents[0]!==parent||z.bytes.length!==g.bytes||s.digestBytes(z.bytes)!==g.sha256||git.gitBlob(z.bytes)!==g.blob)return null;
      byId.set(j.objectId,{g,r:{id:j.objectId,version:m.version,intentKey:key}});
     }
    }
   }
   function listing(){
    let token=null,seen=new Set(),ids=new Set(),items=[];
    for(let i=0;i<32;i++){
     const q=quote(parent)+" in parents and trashed = false",p=json(api+"?corpora=user&spaces=drive&includeItemsFromAllDrives=false&supportsAllDrives=true&pageSize=100&fields="+encodeURIComponent("nextPageToken,incompleteSearch,files("+fields+")")+"&q="+encodeURIComponent(q)+(token?"&pageToken="+encodeURIComponent(token):""));
     if(!Array.isArray(p.files)||p.incompleteSearch===true)return null;
     for(const raw of p.files){const m=norm(raw);if(ids.has(m.id)||!byId.has(m.id))return null;ids.add(m.id);items.push(m);}
     if(!p.nextPageToken)return items.sort((a,b)=>a.id<b.id?-1:1);
     if(seen.has(p.nextPageToken))return null;token=p.nextPageToken;seen.add(token);
    }return null;
   }
   const first=listing();if(!first||first.length!==byId.size)return null;
   for(const m of first){const {r,g}=byId.get(m.id);
    if(!owner(m)||familyOnly&&m.sha256Checksum!==g.sha256||m.version!==r.version||m.name!==g.path.split("/").pop()||m.parents?.length!==1||m.parents[0]!==parent||m.mime!==g.mime||String(m.size)!==String(g.bytes)||m.appProperties?.novelV6Placement!==r.intentKey||m.appProperties?.novelV6Writer!==b.writerId||m.appProperties?.novelV6Derived!=="FAMILY_GENERATION"||!ownerPermission(m.id))return null;
   }
   if(canonical(listing())!==canonical(first)||parentFor(grants[0].path)!==parent||!guard()||canonical(control.read(grants[0].path))!==canonical(grants[0]))return null;
   return {parentId:parent,files:receipts.length};
  });
 }
 if(familyOnly)return {placeFamily04,verifyFamilySet04,lock:fn=>journal.lock(fn),rootMatches,meta};
 return {placePrivateProject09,placeFamily04,verifyFamilySet04,lock:fn=>journal.lock(fn),rootMatches,meta,children,control:p=>control.read(p),digestText:s.digestText,digestBytes:s.digestBytes,gitBlob:git.gitBlob,readPinnedGit:git.readPinnedGit,currentGitBlob:git.currentGitBlob,readDestination,allocateId,getIntent:k=>journal.get(k),putIntent:(k,j)=>journal.put(k,j),reserve:()=>budget.reserve({fetch:10,drive:1},3000),createOnly,createVersionOnly,mirrorPathKnown:p=>journal.mirrorPathKnown(p),mirrorPathHistory:p=>journal.mirrorPathHistory(p),rememberMirrorPath:(s,r)=>journal.rememberMirrorPath(s,r),verifyPrivatePath:p=>parentFor(p,true),verifyReadParent:p=>parentFor(p,true),recordLegacyAdoption:(s,r,k,g,p)=>journal.recordLegacyAdoption(s,r,k,g,p),getMirrorVersion:k=>journal.getMirrorVersion(k),recordMirrorVersion:(s,r,j)=>journal.recordMirrorVersion(s,r,j),ensureOneFolder};
}

function novelV6DrivePlacementIO_(b,control,journal,budget,git){
 const digest=bytes=>Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,bytes).map(x=>((x+256)%256).toString(16).padStart(2,"0")).join("");
 return createV6DrivePlacementIO({scriptId:()=>ScriptApp.getScriptId(),token:()=>ScriptApp.getOAuthToken(),fetch:(u,o)=>UrlFetchApp.fetch(u,o),generate:o=>Drive.Files.generateIds(o),create:(m,blob)=>Drive.Files.create(m,blob,{fields:"id"}),createFolder:m=>Drive.Files.create(m,null,{fields:"id"}),blob:(bytes,mime,name)=>Utilities.newBlob(bytes,mime,name),digestBytes:digest,digestText:s=>digest(Utilities.newBlob(s,"text/plain").getBytes())},b,guardV6LegacyMirrorControl(control,journal,()=>JSON.parse(PropertiesService.getScriptProperties().getProperty("NOVEL_V6_LEGACY_INDEX_BINDING")||"null"),binding=>verifyV6FreshLegacyLive({meta:id=>novelV5Call_("drive",()=>Drive.Files.get(id,{fields:"id,mimeType,parents,version,size,sha256Checksum,ownedByMe,shared,trashed,driveId",supportsAllDrives:true})),ownerOnly:id=>{const r=novelV5Call_("drive",()=>Drive.Permissions.list(id,{fields:"nextPageToken,permissions(type,role)",supportsAllDrives:true}));return !!(!r.nextPageToken&&r.permissions?.length===1&&r.permissions[0].type==="user"&&r.permissions[0].role==="owner");}},binding)),journal,budget,{...git,mirrorVersionPath:createV6Placement().mirrorVersionPath});
}

function runV6DrivePlacementIOTests(make,placement,journalFactory,S){
 const tests=[],test=(n,f)=>{if(!f())throw Error(n);tests.push(n);},fail=f=>{try{f();return false;}catch(e){return true;}},F="application/vnd.google-apps.folder",H="a".repeat(64),b={isolated:true,writerId:"writer",rootId:"rootid",mirrorId:"mirror",anchor:[{id:"mirror",name:"小說"}],maxBytes:1024},path="小說/作品/章節/原稿.txt",ctrl={privateMirrorApproved:true,path,sha256:H,mime:"text/plain",bytes:2,blob:"b".repeat(40)};
 const folder=(id,name,parent)=>({id,name,mimeType:F,version:"1",parents:parent?[parent]:[],trashed:false,shared:false,ownedByMe:true,capabilities:{canAddChildren:true,canDownload:true}});
 function fixture(){
  let f={m:{rootid:folder("rootid","My Drive"),mirror:folder("mirror","小說","rootid"),p:folder("p","作品","mirror")},bytes:{},j:new Map(),seq:0,writes:0,pages:null,ctrl,permissions:null,urls:[]};
  const response=(c,m,bytes)=>({getResponseCode:()=>c,getAllHeaders:()=>({}),getContentText:()=>JSON.stringify(m),getContent:()=>bytes});
  const service={scriptId:()=>"writer",token:()=>"mock",fetch:(u,o)=>{
   f.urls.push(u);if(o.followRedirects!==false)throw Error("redirect");let tail=u.split("/files")[1],k=decodeURIComponent(tail.split("?")[0].slice(1));
   if(tail.startsWith("?")){if(f.pages){let p=tail.includes("pageToken=")?1:0;return response(200,f.pages[p]);}let q=decodeURIComponent(tail.split("&q=")[1].split("&")[0]);let m=q.match(/^'([^']+)' in parents and trashed = false(?: and name = '(.+)')?$/);if(!m)throw Error("query");return response(200,{files:Object.values(f.m).filter(x=>x.parents[0]===m[1]&&(!m[2]||x.name===m[2])),incompleteSearch:false});}
   if(k.endsWith("/permissions"))return response(200,f.permissions||{permissions:[{type:"user",role:"owner"}]});
   if(k==="root")k="rootid";if(!f.m[k])return response(404,{});
   return response(200,f.m[k],f.bytes[k]);
  },generate:()=>({ids:["reserved"+(++f.seq)]}),create:(m,bytes)=>{f.writes++;f.m[m.id]={...folder(m.id,m.name,m.parents[0]),...m,size:String(bytes.length)};f.bytes[m.id]=bytes;return {id:m.id};},createFolder:m=>{f.writes++;f.m[m.id]={...folder(m.id,m.name,m.parents[0]),...m};return {id:m.id};},blob:b=>b,digestBytes:()=>H,digestText:t=>{let h=2166136261;for(let i=0;i<t.length;i++)h=Math.imul(h^t.charCodeAt(i),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);}};
  f.service=service;const j={lock:fn=>fn(),get:k=>f.j.get(k),put:(k,v)=>f.j.set(k,v)},budget={call:(l,f)=>f(),http:()=>{},reserve:()=>{}};
  f.io=make(service,b,{read:()=>f.ctrl},j,budget,{gitBlob:()=>"",readPinnedGit:()=>{},currentGitBlob:()=>"b".repeat(40)});return f;
 }
 if(journalFactory&&S){
  function familyFixture(workspace=false){
   const f=fixture(),objects=new Map(),heads=new Map();let seq=0;
   const digest=t=>{let n=2166136261;for(const c of t)n=Math.imul(n^c.charCodeAt(0),16777619);return(n>>>0).toString(16).padStart(8,"0").repeat(8);};
   const io={digest,lock:fn=>fn(),head:k=>heads.get(k)||null,setHead:(k,v)=>heads.set(k,v),put:(scope,v)=>{let id="o"+(++seq);objects.set(id,v);return id;},get:id=>objects.get(id)};
   const familyBinding=workspace?{...b,workspaceFamilyOnly:true,anchor:[{id:"ws",name:"Novel_小說工作區"},{id:"mirror",name:"小說"}]}:b,jc={...familyBinding,journalFolderId:"journal",allowInitialize:true};
   if(workspace){f.m.ws=folder("ws","Novel_小說工作區","rootid");f.m.mirror.parents=["ws"];}
   const plan={status:"FAMILY_GIT_GENERATION_VERIFIED",familyTree:"c".repeat(40),indexBlob:"d".repeat(40),generation:H,head:"e".repeat(40),destinationVerified:false,releaseAuthorized:false,files:[V6_FAMILY_MASTER_04,V6_FAMILY_NAV_04].map(sourcePath=>({sourcePath,blob:"b".repeat(40),sha256:H,bytes:2}))};
   const grants=plan.files.map(row=>v6FamilyGrant04(plan,row,plan.head));
   f.m.family=folder("family","家庭總檔","mirror");f.m.volumes=folder("volumes","05_Gemini_最新版閱讀分卷","family");f.m.gen=folder("gen","V6_代際_"+H,"volumes");
   f.service.digestText=digest;f.service.digestBytes=bytes=>bytes[0]===1?H:"f".repeat(64);
   let approved=true,phase=true;
   f.service.beforeFamilyMutation=()=>phase;
   if(workspace){const create=f.service.create;f.service.create=(m,bytes)=>{const r=create(m,bytes);f.m[r.id].sha256Checksum=f.service.digestBytes(bytes);return r;};}

   const build=()=>{const j=journalFactory(S,io,jc),adapter=make(f.service,familyBinding,{read:p=>approved?grants.find(g=>g.path===p)||null:null},j,{call:(l,f)=>f(),http:()=>{},reserve:()=>{}},{gitBlob:bytes=>bytes[0]===1?"b".repeat(40):"f".repeat(40),currentGitBlob:p=>grants.some(g=>g.sourcePath===p)?"b".repeat(40):null});return {j,adapter};};
   let {j,adapter}=build();
   j.lock(()=>j.recordFamilyPlan04(plan));
   const place=(g=grants[0])=>adapter.placeFamily04(g,[1,2],()=>true);
   const record=(g,r)=>j.lock(()=>j.recordFamilyReceipt04(g,r));
   const restart=()=>{({j,adapter}=build());};
   return {f,plan,grants,place,record,restart,revoke:()=>{approved=false;},setPhase:v=>phase=v,get j(){return j;},get adapter(){return adapter;}};
  }
  test("family actual adapter and journal restart preserve exact source and reserved identity",()=>{const x=familyFixture(),a=x.place();if(a.status!=="FAMILY_FILE_VERIFIED")throw Error(a.status);x.record(x.grants[0],a.receipt);x.restart();const b=x.place();return b.receipt.id===a.receipt.id&&x.f.writes===1&&x.j.lock(()=>x.j.getFamilyPlan04(x.plan.familyTree,x.plan.indexBlob).generation===x.plan.generation&&x.j.getFamilyReceipts04(x.plan)[0].id===a.receipt.id);});
  test("family navigation lost response resumes only durable exact bytes",()=>{const x=familyFixture(),a=x.place();x.record(x.grants[0],a.receipt);const create=x.f.service.create;x.f.service.create=(m,b)=>{create(m,b);throw Error("lost response");};if(!fail(()=>x.place(x.grants[1])))return false;x.f.service.create=create;x.restart();const pre=x.adapter.verifyFamilySet04([x.grants[0]],[a.receipt],()=>true,x.grants[1]);if(!pre)return false;const n=x.place(x.grants[1]);x.record(x.grants[1],n.receipt);return x.f.writes===2&&!!x.adapter.verifyFamilySet04(x.grants,[a.receipt,n.receipt],()=>true);});
  test("family unrelated extra file or changed version blocks generation",()=>{const x=familyFixture(),a=x.place();x.f.m.extra={...folder("extra","unknown.md","gen"),mimeType:"text/markdown"};if(x.adapter.verifyFamilySet04([x.grants[0]],[a.receipt],()=>true,x.grants[1]))return false;delete x.f.m.extra;x.f.m[a.receipt.id].version="2";return !x.adapter.verifyFamilySet04([x.grants[0]],[a.receipt],()=>true,x.grants[1]);});
  test("family file deleted after lost create response is never recreated",()=>{const x=familyFixture(),w=x.f.service.create;x.f.service.create=(m,b)=>{w(m,b);delete x.f.m[m.id];throw Error("lost");};if(!fail(()=>x.place()))return false;x.f.service.create=w;x.restart();return x.place().status==="FAMILY_DISPATCH_UNCERTAIN_REVIEW"&&x.f.writes===1;});
  test("family file ambiguous provider request before create holds",()=>{const x=familyFixture(),w=x.f.service.create;x.f.service.create=()=>{throw Error("lost");};if(!fail(()=>x.place()))return false;x.f.service.create=w;x.restart();return x.place().status==="FAMILY_DISPATCH_UNCERTAIN_REVIEW"&&x.f.writes===0;});
  test("family revoked grant or bad source bytes never writes",()=>{const x=familyFixture();if(x.adapter.placeFamily04(x.grants[0],[9,2],()=>true).status!=="FAMILY_INPUT_REVIEW")return false;x.revoke();return x.place().status==="FOLDER_APPROVAL_REQUIRED"&&x.f.writes===0;});
  test("canonical family strict adapter uses independent journal and exact workspace root",()=>{const x=familyFixture(true),r=x.place();if(r.status!=="FAMILY_FILE_VERIFIED")throw Error(r.status);x.record(x.grants[0],r.receipt);const n=x.place(x.grants[1]);x.record(x.grants[1],n.receipt);return x.f.writes===2&&!!x.adapter.verifyFamilySet04(x.grants,[r.receipt,n.receipt],()=>true)&&!x.adapter.createOnly&&!x.j.recordBaseline;});
  test("canonical family provider requires fresh phase proof before dispatch",()=>{const x=familyFixture(true);x.setPhase(false);if(x.place().status!=="FAMILY_PHASE_REVIEW"||x.f.writes)return false;x.setPhase(true);return x.place().status==="FAMILY_FILE_VERIFIED"&&x.f.writes===1;});
  test("canonical family rejects casefold aliases before writing",()=>{const x=familyFixture(true);x.f.m.alias=folder("alias","NOVEL_小說工作區","rootid");return fail(()=>x.place())&&x.f.writes===0;});
  test("canonical family never creates a missing primary family folder",()=>{const x=familyFixture(true);delete x.f.m.family;return x.place().status==="WORKSPACE_FAMILY_ROOT_REQUIRED"&&x.f.writes===0;});
  test("canonical family final set rejects changed provider checksum",()=>{const x=familyFixture(true),r=x.place();x.record(x.grants[0],r.receipt);const n=x.place(x.grants[1]);x.record(x.grants[1],n.receipt);x.f.m[r.receipt.id].sha256Checksum="f".repeat(64);return !x.adapter.verifyFamilySet04(x.grants,[r.receipt,n.receipt],()=>true);});
  function projectFixture(){
   const f=fixture(),objects=new Map(),heads=new Map();let seq=0,approved=true;
   const digest=t=>{let n=2166136261;for(const c of t)n=Math.imul(n^c.charCodeAt(0),16777619);return(n>>>0).toString(16).padStart(8,"0").repeat(8);};
   const io={digest,lock:fn=>fn(),head:k=>heads.get(k)||null,setHead:(k,v)=>heads.set(k,v),put:(scope,v)=>{let id="o"+(++seq);objects.set(id,v);return id;},get:id=>objects.get(id)},jc={...b,journalFolderId:"journal",allowInitialize:true};
   const originalPath="小說/作品/原稿.txt",sourceId="source",sourceVersion="7",representation="RAW";
   const g={privateMirrorApproved:true,privateProjectApproved:true,originalPath,path:v6PrivateProjectPath09({proposedPath:originalPath,sourceId,sourceVersion,representation}),projectId:"p",lineId:"l",sourceId,sourceVersion,representation,sourceStageId:"stage",sourceStageKey:"d".repeat(64),sourceStageVersion:"1",sha256:H,bytes:2,mime:"text/plain"};
   let parent="p";g.path.split("/").slice(2,-1).forEach((name,i)=>{const k="dir"+i;f.m[k]=folder(k,name,parent);parent=k;});
   f.service.digestText=digest;f.service.digestBytes=bytes=>bytes[0]===1&&bytes[1]===2?H:"f".repeat(64);
   const build=()=>{const j=journalFactory(S,io,jc),adapter=make(f.service,b,{read:path=>approved&&path===g.path?g:null},j,{call:(l,fn)=>fn(),http:()=>{},reserve:()=>{}},{currentGitBlob:()=>{throw Error("private path must never query Git");}});return {j,adapter};};
   let {j,adapter}=build();
   return {f,g,parent,place:()=>adapter.placePrivateProject09(g,[1,2],()=>approved),restart:()=>{({j,adapter}=build());},revoke:()=>{approved=false;},get j(){return j;}};
  }
  test("private project exact adapter creates distinct physical file and durable receipt",()=>{const x=projectFixture(),r=x.place();if(r.status!=="PRIVATE_PROJECT_VERSION_VERIFIED")throw Error(r.status);return x.f.writes===1&&r.receipt.parentId===x.parent&&r.receipt.path===x.g.path&&r.receipt.publicationAuthorized===false&&x.j.lock(()=>x.j.getPrivateProjectReceipt09(r.receipt.intentKey).id===r.receipt.id);});
  test("private project lost response reopens same identity and never duplicates",()=>{const x=projectFixture(),w=x.f.service.create;x.f.service.create=(...a)=>{w(...a);throw Error("lost");};if(!fail(x.place))return false;x.f.service.create=w;x.restart();const r=x.place();return r.status==="PRIVATE_PROJECT_VERSION_VERIFIED"&&x.f.writes===1&&x.place().receipt.id===r.receipt.id;});
  test("private project deleted before receipt cannot recreate",()=>{const x=projectFixture(),w=x.f.service.create;x.f.service.create=(m,b)=>{w(m,b);delete x.f.m[m.id];throw Error("lost");};if(!fail(x.place))return false;x.f.service.create=w;x.restart();return x.place().status==="PRIVATE_PROJECT_DISPATCH_UNCERTAIN_REVIEW"&&x.f.writes===1;});
  test("private project ambiguous provider request before create holds",()=>{const x=projectFixture(),w=x.f.service.create;x.f.service.create=()=>{throw Error("lost");};if(!fail(x.place))return false;x.f.service.create=w;x.restart();return x.place().status==="PRIVATE_PROJECT_DISPATCH_UNCERTAIN_REVIEW"&&x.f.writes===0;});
  test("private project verified deletion not recreated, restoration same ID and unchanged version accepted",()=>{const x=projectFixture(),r=x.place(),k=r.receipt.id,old=x.f.m[k];delete x.f.m[k];if(x.place().status!=="PRIVATE_PROJECT_VERIFIED_MISSING_REVIEW")return false;x.f.m[k]=old;return x.place().status==="PRIVATE_PROJECT_VERSION_VERIFIED"&&x.f.writes===1;});
  test("private project move or changed bytes never overwritten",()=>{const x=projectFixture(),r=x.place(),k=r.receipt.id;x.f.m[k].parents=["p"];if(x.place().status!=="PRIVATE_PROJECT_VERIFIED_MISSING_REVIEW")return false;x.f.m[k].parents=[x.parent];x.f.bytes[k]=[9,2];return x.place().status==="PRIVATE_PROJECT_READBACK_REVIEW"&&x.f.writes===1;});
  test("private project occupied name and revoked grant never write",()=>{const x=projectFixture(),name=x.g.path.split("/").pop();x.f.m.foreign={...folder("foreign",name,x.parent),mimeType:x.g.mime};if(x.place().status!=="PRIVATE_PROJECT_DESTINATION_OCCUPIED")return false;delete x.f.m.foreign;x.revoke();return x.place().status==="FOLDER_APPROVAL_REQUIRED"&&x.f.writes===0;});
 }
 test("actual query escaped and complete listing",()=>{let f=fixture(),r=f.io.children("mirror","作品");return r.complete&&r.items.length===1&&f.urls.some(x=>x.includes("corpora=user"));});
 test("pagination including empty first page",()=>{let f=fixture();f.pages=[{files:[],nextPageToken:"next"},{files:[f.m.p]}];return f.io.children("mirror","作品").items.length===1;});
 test("incomplete search refused",()=>{let f=fixture();f.pages=[{files:[],incompleteSearch:true}];return !f.io.children("mirror","作品").complete;});
 test("repeated cursor refused",()=>{let f=fixture();f.pages=[{files:[],nextPageToken:"n"},{files:[],nextPageToken:"n"}];return !f.io.children("mirror","作品").complete;});
 test("one missing directory created and verified",()=>{let f=fixture();return f.io.ensureOneFolder(path,ctrl,()=>true).status==="FOLDER_CREATED_VERIFIED"&&f.writes===1&&f.io.ensureOneFolder(path,ctrl,()=>true).status==="PARENTS_READY";});
 test("missing two folders only one per step",()=>{let f=fixture();let p="小說/作品/分支/章節/原稿.txt";f.ctrl={...ctrl,path:p};return f.io.ensureOneFolder(p,f.ctrl,()=>true).status==="FOLDER_CREATED_VERIFIED"&&f.writes===1;});
 test("revoked control no writes",()=>{let f=fixture();f.ctrl=null;return f.io.ensureOneFolder(path,ctrl,()=>true).status==="FOLDER_APPROVAL_REQUIRED"&&f.writes===0;});
 test("shared anchor denied",()=>{let f=fixture();f.m.mirror.shared=true;return fail(()=>f.io.ensureOneFolder(path,ctrl,()=>true))&&f.writes===0;});
 test("extra permission denied",()=>{let f=fixture();f.permissions={permissions:[{type:"user",role:"owner"},{type:"anyone",role:"reader"}]};return fail(()=>f.io.ensureOneFolder(path,ctrl,()=>true))&&f.writes===0;});
 test("wrong parent denied",()=>{let f=fixture();f.m.mirror.parents=["other"];return fail(()=>f.io.ensureOneFolder(path,ctrl,()=>true));});
 test("lost folder response no duplicate",()=>{let f=fixture(),c=f.service.createFolder;f.service.createFolder=m=>{c(m);throw Error("lost");};let ok=fail(()=>f.io.ensureOneFolder(path,ctrl,()=>true));f.service.createFolder=c;return ok&&f.io.ensureOneFolder(path,ctrl,()=>true).status==="PARENTS_READY"&&f.writes===1;});
 test("folder dispatched then deleted cannot recreate",()=>{let f=fixture();if(f.io.ensureOneFolder(path,ctrl,()=>true).status!=="FOLDER_CREATED_VERIFIED")return false;delete f.m.reserved1;return f.io.ensureOneFolder(path,ctrl,()=>true).status==="FOLDER_DISPATCH_UNCERTAIN_REVIEW"&&f.writes===1;});
 test("folder lost response before provider commit cannot retry blindly",()=>{let f=fixture(),w=f.service.createFolder;f.service.createFolder=()=>{throw Error("ambiguous");};if(!fail(()=>f.io.ensureOneFolder(path,ctrl,()=>true)))return false;f.service.createFolder=w;return f.io.ensureOneFolder(path,ctrl,()=>true).status==="FOLDER_DISPATCH_UNCERTAIN_REVIEW"&&f.writes===0;});
 test("folder replaced by different identity remains review",()=>{let f=fixture();f.io.ensureOneFolder(path,ctrl,()=>true);delete f.m.reserved1;f.m.foreign=folder("foreign","章節","p");return f.io.ensureOneFolder(path,ctrl,()=>true).status==="FOLDER_INTENT_LOCATION_REVIEW"&&f.writes===1;});
 test("folder restored with same identity and markers resumes without duplicate",()=>{let f=fixture();f.io.ensureOneFolder(path,ctrl,()=>true);let old=f.m.reserved1;delete f.m.reserved1;if(f.io.ensureOneFolder(path,ctrl,()=>true).status!=="FOLDER_DISPATCH_UNCERTAIN_REVIEW")return false;f.m.reserved1=old;return f.io.ensureOneFolder(path,ctrl,()=>true).status==="PARENTS_READY"&&f.writes===1;});
 test("old folder intent missing object fails closed",()=>{let f=fixture(),key=f.service.digestText(JSON.stringify(["FOLDER","writer","mirror","p","章節"]));f.j.set(key,{key,parentId:"p",name:"章節",path:"小說/作品/章節",objectId:"old"});return f.io.ensureOneFolder(path,ctrl,()=>true).status==="FOLDER_DISPATCH_UNCERTAIN_REVIEW"&&f.writes===0;});
 test("blob create requires durable intent",()=>{let f=fixture();f.m.ch=folder("ch","章節","p");let j={key:H,objectId:"reserved",parentId:"ch",name:"原稿.txt",path,sha256:H};return fail(()=>f.io.createOnly(j,[1,2],"text/plain"))&&f.writes===0;});
 test("late revoked permission no blob write",()=>{let f=fixture();f.m.ch=folder("ch","章節","p");let j={key:H,objectId:"reserved",parentId:"ch",name:"原稿.txt",path,sha256:H};f.j.set(H,j);f.ctrl=null;return fail(()=>f.io.createOnly(j,[1,2],"text/plain"))&&f.writes===0;});
 test("direct ordinary dispatch v2 requires a durable dispatch and final guard",()=>{let f=fixture();f.m.ch=folder("ch","章節","p");let j={key:H,objectId:"reserved",parentId:"ch",name:"原稿.txt",path,sha256:H,dispatchProtocol:2};f.j.set(H,j);if(!fail(()=>f.io.createOnly(j,[1,2],"text/plain",()=>true)))return false;const k=f.service.digestText(JSON.stringify(["V6_MIRROR_FILE_DISPATCH",j.key]));f.j.set(k,{key:k,operation:"G2D_FILE_DISPATCH_V2",intentKey:j.key,path,parentId:j.parentId,name:j.name,objectId:j.objectId});if(!fail(()=>f.io.createOnly(j,[1,2],"text/plain",()=>false)))return false;f.io.createOnly(j,[1,2],"text/plain",()=>true);return f.writes===1;});
 test("existing managed folder replacement blocks direct media creation",()=>{let f=fixture();f.io.ensureOneFolder(path,ctrl,()=>true);delete f.m.reserved1;f.m.foreign=folder("foreign","章節","p");const j={key:H,objectId:"reserved",parentId:"foreign",name:"原稿.txt",path,sha256:H};f.j.set(H,j);return fail(()=>f.io.createOnly(j,[1,2],"text/plain"))&&f.writes===1;});
 test("blob exact parent and readback",()=>{let f=fixture();f.m.ch=folder("ch","章節","p");let j={key:H,objectId:"reserved",parentId:"ch",name:"原稿.txt",path,sha256:H};f.j.set(H,j);f.io.createOnly(j,[1,2],"text/plain");return f.io.readDestination("reserved").bytes.length===2&&f.writes===1;});

 test("configurable 20 MiB mirror creation and exact sized readback",()=>{let f=fixture(),n=20*1024*1024;f.m.ch=folder("ch","章節","p");const bytes=new Uint8Array(n);bytes[n-1]=255;f.ctrl={...ctrl,bytes:n};const j={key:H,objectId:"reserved",parentId:"ch",name:"原稿.txt",path,sha256:H};f.j.set(H,j);
 const io=make(f.service,{...b,maxBytes:n},{read:()=>f.ctrl},{lock:fn=>fn(),get:k=>f.j.get(k),put:(k,v)=>f.j.set(k,v)},{call:(l,fn)=>fn(),http:()=>{},reserve:()=>{}},{gitBlob:()=>"",readPinnedGit:()=>{},currentGitBlob:()=>"b".repeat(40)});
 io.createOnly(j,bytes,"text/plain");const r=io.readDestination("reserved");return r.bytes.length===n&&r.bytes[n-1]===255&&f.writes===1;});
 if(placement&&journalFactory&&S){
  test("integrated divergent Drive file preserved through actual adapter and reopened journal",()=>{
   let f=fixture(),objects=new Map(),heads=new Map(),seq=0;
   const d=s=>{let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);};
   f.service.digestText=d;f.service.digestBytes=bytes=>bytes[0]===1?H:"f".repeat(64);
   f.m.ch=folder("ch","章節","p");f.m.old={...folder("old","原稿.txt","ch"),mimeType:"text/plain",size:"2"};f.bytes.old=[9,9];
   const storage={digest:d,lock:fn=>fn(),head:k=>heads.get(k)||null,setHead:(k,v)=>heads.set(k,v),put:(scope,v)=>{let id="checkpoint"+(++seq);objects.set(id,v);return id;},get:id=>objects.get(id)};
   const jc={...b,journalFolderId:"journal",allowInitialize:true},source={provider:"github",repository:"Secileya/Novel",branch:"main",commit:"c".repeat(40),blob:"b".repeat(40),mode:"100644",path,sha256:H,bytes:2,mime:"text/plain"};
   f.ctrl={...source,privateMirrorApproved:true,versionArchiveApproved:true};
   const budget={call:(l,f)=>f(),http:()=>{},reserve:()=>{}},git={gitBlob:bytes=>bytes[0]===1?source.blob:"e".repeat(40),readPinnedGit:()=>({bytes:[1,2]}),currentGitBlob:()=>source.blob,mirrorVersionPath:placement.mirrorVersionPath},build=init=>make(f.service,b,{read:()=>f.ctrl},journalFactory(S,storage,{...jc,allowInitialize:init}),budget,git);
   const first=placement.gitToDrive(build(true),b,source);if(first.status!=="MIRROR_VERSION_PRESERVED"||f.bytes.old[0]!==9||f.writes!==1)throw Error("version:"+first.status);
   const again=placement.gitToDrive(build(false),b,source);
   if(again.status!=="MIRROR_VERSION_PRESERVED"||again.versionReceipt.id!==first.versionReceipt.id||f.writes!==1||f.m.old.name!=="原稿.txt")return false;
   delete f.m.old;
   const next={...source,blob:"e".repeat(40),sha256:"f".repeat(64)};
   f.ctrl={...next,privateMirrorApproved:true,versionArchiveApproved:true};
   const nextIO=make(f.service,b,{read:()=>f.ctrl},journalFactory(S,storage,{...jc,allowInitialize:false}),budget,{...git,gitBlob:()=>next.blob,readPinnedGit:()=>({bytes:[9,9]}),currentGitBlob:()=>next.blob});
   return placement.gitToDrive(nextIO,b,next).status==="MIRROR_ORIGINAL_MISSING_REVIEW"&&f.writes===1;
  });
  test("integrated G2D actual placement core and durable journal",()=>{
   let f=fixture(),objects=new Map(),heads=new Map(),seq=0,held=false;
   const d=s=>{let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);};
   f.service.digestText=d;
   const storage={digest:d,lock:fn=>{if(held)throw Error("nested");held=true;try{return fn();}finally{held=false;}},head:k=>heads.get(k)||null,setHead:(k,v)=>heads.set(k,v),put:(scope,v)=>{let id="checkpoint"+(++seq);objects.set(id,v);return id;},get:id=>objects.get(id)};
   const jc={...b,journalFolderId:"journal",allowInitialize:true},j=journalFactory(S,storage,jc),source={provider:"github",repository:"Secileya/Novel",branch:"main",commit:"c".repeat(40),blob:"b".repeat(40),mode:"100644",path,sha256:H,bytes:2,mime:"text/plain"};
   f.ctrl={...source,privateMirrorApproved:true};
   const budget={call:(l,f)=>f(),http:()=>{},reserve:()=>{}},git={gitBlob:()=>source.blob,readPinnedGit:()=>({bytes:[1,2]}),currentGitBlob:()=>source.blob},build=j=>make(f.service,b,{read:()=>f.ctrl},j,budget,git);
   const io=build(j);let first=placement.gitToDrive(io,b,source);
   if(first.status!=="PARENT_MISSING"||f.writes!==0)throw Error("first:"+first.status);
   let folder=io.ensureOneFolder(path,f.ctrl,()=>true);
   if(folder.status!=="FOLDER_CREATED_VERIFIED"||f.writes!==1)throw Error("folder:"+folder.status);
   // Crash/defer after the durable reservation but before dispatch.
   const reserved=build(journalFactory(S,storage,{...jc,allowInitialize:false})),reserve=budget.reserve;
   budget.reserve=()=>{throw Error("quota before dispatch");};
   if(!fail(()=>placement.gitToDrive(reserved,b,source))||f.writes!==1)throw Error("pre-dispatch quota");
   budget.reserve=reserve;const reservedCount=f.seq;
   const reopened=build(journalFactory(S,storage,{...jc,allowInitialize:false}));
   let p=placement.gitToDrive(reopened,b,source);
   if(f.seq!==reservedCount)throw Error("reserved identity not reused");
   if(p.status!=="CORRECT_LOCATION_VERIFIED"||p.receipt.path!==path||p.receipt.destinationReadbackVerified!==true||f.writes!==2)throw Error("placement:"+p.status);
   return placement.gitToDrive(reopened,b,source).status==="CORRECT_LOCATION_VERIFIED"&&f.writes===2;
  });
 }
 test("actual mirror control gated by complete legacy import",()=>{let done=false,held=true,calls=0,binding={digest:H},j={isHeld:()=>held,legacyImportComplete:b=>!!b&&b.digest===H&&done},g=guardV6LegacyMirrorControl({read:()=>{calls++;return ctrl;}},j,()=>binding);if(g.read(path)!==null||calls!==0)return false;done=true;if(g.read(path)!==ctrl||calls!==1)return false;held=false;return g.read(path)===null;});
 test("changed legacy snapshot during control read blocks grant",()=>{let binding={digest:H};const g=guardV6LegacyMirrorControl({read:()=>{binding={digest:"f".repeat(64)};return ctrl;}},{isHeld:()=>true,legacyImportComplete:()=>true},()=>binding);return g.read(path)===null;});
 test("fresh grant needs current detached snapshot witness",()=>{const binding={mode:"FRESH_MIRROR_REBUILD",digest:H},j={isHeld:()=>true,legacyImportComplete:()=>true},c={read:()=>ctrl};return guardV6LegacyMirrorControl(c,j,()=>binding).read(path)===null&&guardV6LegacyMirrorControl(c,j,()=>binding,()=>false).read(path)===null&&guardV6LegacyMirrorControl(c,j,()=>binding,()=>true).read(path)===ctrl;});
 test("fresh snapshot digest, exact parent, private permissions and unchanged provider version",()=>{const binding={mode:"FRESH_MIRROR_REBUILD",ownerApproved:true,fileId:"file",folderId:"folder",bytes:2,digest:H},folder={id:"folder",version:"1",mimeType:F,ownedByMe:true,shared:false,trashed:false},file={id:"file",version:"1",mimeType:"application/json",ownedByMe:true,shared:false,trashed:false,parents:["folder"],size:"2",sha256Checksum:H},io={meta:k=>k==="folder"?folder:file,ownerOnly:()=>true};return verifyV6FreshLegacyLive(io,binding)&&!verifyV6FreshLegacyLive({...io,ownerOnly:()=>false},binding)&&!verifyV6FreshLegacyLive({...io,meta:k=>k==="folder"?folder:{...file,parents:["outside"]}},binding)&&!verifyV6FreshLegacyLive({...io,meta:k=>k==="folder"?folder:{...file,sha256Checksum:"f".repeat(64)}},binding);});
 test("fresh snapshot changes during owner permission checks block grant",()=>{let rev=0;const binding={mode:"FRESH_MIRROR_REBUILD",ownerApproved:true,fileId:"file",folderId:"folder",bytes:2,digest:H},base={ownedByMe:true,shared:false,trashed:false,version:"1"},io={meta:k=>k==="folder"?{...base,id:k,mimeType:F}:{...base,id:k,mimeType:"application/json",version:String(++rev),parents:["folder"],size:"2",sha256Checksum:H},ownerOnly:()=>true};return !verifyV6FreshLegacyLive(io,binding);});

 return tests;
}
if(typeof module!=='undefined'&&module.exports){module.exports={createV6DrivePlacementIO,runV6DrivePlacementIOTests};if(require.main===module)console.log(JSON.stringify(runV6DrivePlacementIOTests(createV6DrivePlacementIO,require('./placement.js').createV6Placement(),require('./placement_journal.js').buildV6PlacementJournal,require('../novel_sync_v5/checkpoint_store.js'))));}

/* V6 private legacy index snapshot reader and bounded import entry. */
function readV6LegacySnapshot(io,b){
 const id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
 if(!b||!id(b.fileId)||!id(b.folderId)||b.fileId===b.folderId||!id(b.writerId)||io.writerId()!==b.writerId||b.ownerApproved!==true||!hex(b.digest)||!Number.isSafeInteger(b.bytes)||b.bytes<2||b.bytes>8*1024*1024||io.held()!==true)throw Error("V6_LEGACY_SNAPSHOT_BINDING");
 const owner=(m,k)=>m&&m.id===k&&m.ownedByMe===true&&m.shared===false&&m.trashed===false&&!m.driveId&&typeof m.version==="string"&&/^[0-9]{1,40}$/.test(m.version)&&io.ownerOnly(k)===true;
 function observe(){
  const folder=io.meta(b.folderId),file=io.meta(b.fileId);
  if(!owner(folder,b.folderId)||folder.mimeType!=="application/vnd.google-apps.folder"||!owner(file,b.fileId)||file.mimeType!=="application/json"||!Array.isArray(file.parents)||file.parents.length!==1||file.parents[0]!==b.folderId||String(file.size)!==String(b.bytes))throw Error("V6_LEGACY_SNAPSHOT_LOCATION");
  return [folder.version,file.version,file.name];
 }
 const first=observe(),raw=io.read(b.fileId);
 if(!raw||typeof raw.text!=="string"||raw.bytes!==b.bytes||raw.digest!==b.digest||io.digestText(raw.text)!==b.digest||JSON.stringify(first)!==JSON.stringify(observe())||io.held()!==true)throw Error("V6_LEGACY_SNAPSHOT_CHANGED");
 return {text:raw.text,digest:b.digest};
}

function novelV6ImportLegacyBatch_(journal,limit){
 // Uses a privately bound, owner-approved immutable index snapshot, never
 // follows the changing V3 live index as if it were a single fixed snapshot.
 return journal.lock(()=>{
  const held=journal.isHeld,props=PropertiesService.getScriptProperties(),name="NOVEL_V6_LEGACY_INDEX_BINDING",bindingText=props.getProperty(name),b=JSON.parse(bindingText||"null");
  if(!b||b.writerId!==ScriptApp.getScriptId())throw Error("V6_LEGACY_WRITER");
  const digest=bytes=>Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,bytes).map(x=>((x+256)%256).toString(16).padStart(2,"0")).join("");
  const snapshotIO={
   held,writerId:()=>ScriptApp.getScriptId(),
   meta:k=>novelV5Call_("drive",()=>Drive.Files.get(k,{fields:"id,name,mimeType,parents,version,size,sha256Checksum,ownedByMe,shared,trashed,driveId",supportsAllDrives:true})),
   ownerOnly:k=>{const p=novelV5Call_("drive",()=>Drive.Permissions.list(k,{fields:"nextPageToken,permissions(type,role)",supportsAllDrives:true}));return !p.nextPageToken&&Array.isArray(p.permissions)&&p.permissions.length===1&&p.permissions[0].type==="user"&&p.permissions[0].role==="owner";},
   read:k=>{const raw=novelV5Call_("blob",()=>DriveApp.getFileById(k).getBlob()),bytes=raw.getBytes();if(bytes.length>8*1024*1024)throw Error("V6_LEGACY_SIZE");return {text:raw.getDataAsString("UTF-8"),bytes:bytes.length,digest:digest(bytes)};},
   digestText:s=>digest(Utilities.newBlob(s,"application/json").getBytes())
  };
  // The sealed full detached receipt makes repeat full raw downloads needless.
  // Current provider checksum and privacy are still verified on every revisit.
  const prior=b.mode==="FRESH_MIRROR_REBUILD"?journal.legacyImportReceipt(b):null;
  if(prior){if(!verifyV6FreshLegacyLive(snapshotIO,b)||props.getProperty(name)!==bindingText||!held())throw Error("V6_LEGACY_BINDING_CHANGED");return prior;}
  const snap=readV6LegacySnapshot(snapshotIO,b);
  if(props.getProperty(name)!==bindingText||!held())throw Error("V6_LEGACY_BINDING_CHANGED");
  return journal.importLegacyBatch(snap,limit,b);
 });
}

function testV6LegacySnapshot(read){
 const H="a".repeat(64),text="{}",b={fileId:"file",folderId:"folder",writerId:"writer",ownerApproved:true,digest:H,bytes:2},out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},fails=f=>{try{f();return false}catch(e){return true}};
 const base={held:()=>true,writerId:()=>"writer",meta:k=>({id:k,name:k,ownedByMe:true,shared:false,trashed:false,version:"1",mimeType:k==="file"?"application/json":"application/vnd.google-apps.folder",parents:k==="file"?["folder"]:["root"],size:"2"}),ownerOnly:()=>true,read:()=>({text,bytes:2,digest:H}),digestText:()=>H};
 ok("fixed private snapshot read under writer lock",read(base,b).digest===H);
 ok("owner opt-in and lock required",fails(()=>read(base,{...b,ownerApproved:false}))&&fails(()=>read({...base,held:()=>false},b)));
 ok("snapshot digest not equal to binding rejected",fails(()=>read({...base,read:()=>({text,bytes:2,digest:"b".repeat(64)})},b)));
 ok("permissions and parent position rechecked",fails(()=>read({...base,ownerOnly:()=>false},b))&&fails(()=>read({...base,meta:k=>({...base.meta(k),parents:["other"]})},b)));
 let changed=false;ok("source changes during read rejected",fails(()=>read({...base,meta:k=>({...base.meta(k),version:changed?"2":"1"}),read:()=>{changed=true;return base.read();}},b)));
 return out;
}

// Fresh rebuilds retain a separately pinned history file. Recheck its
// current provider checksum and privacy before accepting a mirror grant.
// No read or placement uses an old Drive ID as a target.
function verifyV6FreshLegacyLive(io,b){
 const folder="application/vnd.google-apps.folder",owner=(m,id)=>m&&m.id===id&&m.ownedByMe===true&&m.shared===false&&m.trashed===false&&!m.driveId&&typeof m.version==="string"&&/^[0-9]{1,40}$/.test(m.version);
 if(!b||b.mode!=="FRESH_MIRROR_REBUILD"||b.ownerApproved!==true||b.fileId===b.folderId||!/^[a-f0-9]{64}$/.test(b.digest||"")||!Number.isSafeInteger(b.bytes)||b.bytes<2)return false;
 const f=io.meta(b.folderId),m=io.meta(b.fileId);
 if(!owner(f,b.folderId)||f.mimeType!==folder||!owner(m,b.fileId)||m.mimeType!=="application/json"||m.parents?.length!==1||m.parents[0]!==b.folderId||String(m.size)!==String(b.bytes)||m.sha256Checksum!==b.digest||!io.ownerOnly(b.folderId)||!io.ownerOnly(b.fileId))return false;
 const f2=io.meta(b.folderId),m2=io.meta(b.fileId);
 return JSON.stringify(f)===JSON.stringify(f2)&&JSON.stringify(m)===JSON.stringify(m2);
}
function guardV6LegacyMirrorControl(control,journal,readBinding,verifyFresh){
 return {read(path){
  const b=readBinding();
  if(!journal.isHeld()||!journal.legacyImportComplete(b))return null;
  const grant=control.read(path);
  if(grant&&b.mode==="FRESH_MIRROR_REBUILD"&&(typeof verifyFresh!=="function"||verifyFresh(b)!==true))return null;
  if(JSON.stringify(b)!==JSON.stringify(readBinding())||!journal.legacyImportComplete(b))return null;
  return grant;
 }};
}
