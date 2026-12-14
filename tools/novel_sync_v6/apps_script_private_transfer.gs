/* V6 GAS adapter candidate. Actual services bound only by factory. No trigger, no public writes, no standalone execution; requires durable private journal and reviewed control. */
function createV6GasPrivateIO(s,control,journal,budget){
 // GAS services are injected for testing; actual factory below binds the official services.
 const fields="id,name,mimeType,version,size,sha256Checksum,modifiedTime,parents,trashed,ownedByMe,shared,driveId,appProperties,capabilities(canDownload,canCopy)";
 const folderMime="application/vnd.google-apps.folder", nativeDoc="application/vnd.google-apps.document", docx="application/vnd.openxmlformats-officedocument.wordprocessingml.document";
 const id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x);
 const asVersion=v=>typeof v==="string"&&/^[0-9]{1,40}$/.test(v)?v:Number.isSafeInteger(v)&&v>=0?String(v):null;
 if(!s||!control||!journal||!budget)throw Error("V6_GAS_DEPENDENCIES");
 function call(lane,fn,operation){return budget.call(lane,fn,operation);}
 function get(url,missing,operation){
  const r=call("fetch",()=>s.fetch(url,{method:"get",headers:{Authorization:"Bearer "+s.token()},muteHttpExceptions:true,followRedirects:false}),operation);
  const code=r.getResponseCode();let reason=null;
  if(code!==200){try{const raw=r.getContentText();if(typeof raw==="string"&&raw.length<=16384){const e=JSON.parse(raw)?.error;reason=(e?.errors||[]).map(x=>x?.reason).find(x=>NovelV5Budget.reasonKind(x))||null;}}catch(_){}}
  budget.http(code,r.getAllHeaders(),reason,operation);
  if(code===404&&missing)return null;
  if(code!==200){const e=Error("V6_DRIVE_HTTP_"+code);e.httpStatus=code;e.providerReason=reason;e.v6ProviderDiagnostic=NovelV5Budget.diagnostic(e,operation,"fetch");throw e;}
  return r;
 }
 const root="https://www.googleapis.com/drive/v3/files/";
 function metadata(k,missing=false){
  if(!id(k))throw Error("V6_DRIVE_ID");
  const r=get(root+encodeURIComponent(k)+"?supportsAllDrives=true&fields="+encodeURIComponent(fields),missing,k==="root"?"ROOT_METADATA":"FILE_METADATA");
  if(!r)return null;
  const m=JSON.parse(r.getContentText());
  return {id:m.id,name:m.name,mime:m.mimeType,version:asVersion(m.version),size:m.size,sha256Checksum:m.sha256Checksum,modifiedTime:m.modifiedTime,parents:m.parents,trashed:m.trashed,ownedByMe:m.ownedByMe,shared:m.shared,driveId:m.driveId,appProperties:m.appProperties,canDownload:m.capabilities&&m.capabilities.canDownload===true,canCopy:m.capabilities&&m.capabilities.canCopy===true};
 }
 function privateFolder(m,b){return m&&m.id===b.folderId&&m.mime===folderMime&&m.trashed===false&&m.ownedByMe===true&&m.shared===false&&!m.driveId&&Array.isArray(m.parents)&&m.parents.length===1&&m.parents[0]===b.rootId;}
 function privateOwnerOnly(k){const p=JSON.parse(get(root+encodeURIComponent(k)+"/permissions?fields=nextPageToken%2Cpermissions(type%2Crole)&supportsAllDrives=true",false,"FILE_PERMISSIONS").getContentText());return !p.nextPageToken&&Array.isArray(p.permissions)&&p.permissions.length===1&&p.permissions[0].type==="user"&&p.permissions[0].role==="owner";}
 function checkBinding(b){
  if(s.scriptId()!==b.writerId)return false;
  const r=metadata("root");if(!r||r.id!==b.rootId||r.trashed!==false)return false;
  if(!privateFolder(metadata(b.folderId),b))return false;
  const perms=JSON.parse(get(root+encodeURIComponent(b.folderId)+"/permissions?fields=nextPageToken%2Cpermissions(type%2Crole)&supportsAllDrives=true",false,"FILE_PERMISSIONS").getContentText());
  return !perms.nextPageToken&&Array.isArray(perms.permissions)&&perms.permissions.length===1&&perms.permissions[0].type==="user"&&perms.permissions[0].role==="owner";
 }
 function readSource(m,r,b){
  if(m.canDownload!==true||m.trashed!==false)throw Error("V6_DOWNLOAD_DENIED");
  let url=root+encodeURIComponent(m.id);
  if(r.method==="EXPORT"){
   if(m.mime!==nativeDoc||!((r.key==="NATIVE_TEXT"&&r.mime==="text/plain")||(r.key==="NATIVE_MARKDOWN"&&r.mime==="text/markdown")||(r.key==="NATIVE_DOCX"&&r.mime===docx)))throw Error("V6_EXPORT_MAPPING");
   url+="/export?mimeType="+encodeURIComponent(r.mime);
  }else{
   if(r.method!=="DOWNLOAD"||r.key!=="RAW"||m.mime!==r.mime||m.mime.startsWith("application/vnd.google-apps."))throw Error("V6_RAW_MAPPING");
   if(!/^[0-9]+$/.test(String(m.size))||Number(m.size)>b.maxBytes)throw Error("V6_RAW_BUDGET");
   url+="?alt=media&supportsAllDrives=true";
  }
  return get(url,false,r.method==="EXPORT"?"SOURCE_EXPORT":"SOURCE_DOWNLOAD").getContent();
 }
 function readRange(m,start,end,total){
  if(!m||!id(m.id)||m.canDownload!==true||m.trashed!==false||m.mime.startsWith("application/vnd.google-apps.")||Number(m.size)!==total||![start,end,total].every(Number.isSafeInteger)||start<0||end<=start||end>total||end-start>4*1024*1024)throw Error("V6_RANGE_INPUT");
  const response=call("fetch",()=>s.fetch(root+encodeURIComponent(m.id)+"?alt=media&supportsAllDrives=true",{method:"get",headers:{Authorization:"Bearer "+s.token(),Range:"bytes="+start+"-"+(end-1),"Accept-Encoding":"identity"},muteHttpExceptions:true,followRedirects:false}),"SOURCE_DOWNLOAD");
  const status=response.getResponseCode(),headers=response.getAllHeaders();let reason=null;if(status!==206){try{const raw=response.getContentText();if(typeof raw==="string"&&raw.length<=16384)reason=(JSON.parse(raw)?.error?.errors||[]).map(x=>x?.reason).find(x=>NovelV5Budget.reasonKind(x))||null;}catch(_){}}budget.http(status,headers,reason,"SOURCE_DOWNLOAD");
  const normalized={};for(const k of Object.keys(headers||{})){const name=k.toLowerCase();if(Object.prototype.hasOwnProperty.call(normalized,name))throw Error("V6_RANGE_HEADER");normalized[name]=headers[k];}
  if(status!==206||normalized["content-range"]!=="bytes "+start+"-"+(end-1)+"/"+total||normalized["content-encoding"]!==undefined&&normalized["content-encoding"]!=="identity")throw Error("V6_RANGE_RESPONSE");
  const bytes=response.getContent();if(bytes.length!==end-start)throw Error("V6_RANGE_RESPONSE_LENGTH");return bytes;
 }
 function readPrivate(k,b){
  let before=metadata(k,true);if(!before)return null;
  if(before.id!==k||before.ownedByMe!==true||before.shared!==false||before.trashed!==false||before.driveId||!Array.isArray(before.parents)||before.parents.length!==1||before.parents[0]!==b.folderId||before.canDownload!==true||!/^[0-9]+$/.test(String(before.size))||Number(before.size)>b.maxBytes||before.mime.startsWith("application/vnd.google-apps."))throw Error("V6_PRIVATE_READ_GUARD");
  const bytes=get(root+encodeURIComponent(k)+"?alt=media&supportsAllDrives=true",false,"PRIVATE_DOWNLOAD").getContent(),after=metadata(k);
  if(JSON.stringify(before)!==JSON.stringify(after)||bytes.length!==Number(before.size))throw Error("V6_PRIVATE_READ_RACE");
  return {meta:after,bytes};
 }
 function createPrivate(j,bytes,b){
  // No conversion. Pre-generated IDs apply to blob files, not native Google Docs.
  if(!id(j.objectId)||j.mime.startsWith("application/vnd.google-apps.")||bytes.length>b.maxBytes||s.digestBytes(bytes)!==j.sha256||!checkBinding(b))throw Error("V6_PRIVATE_CREATE_GUARD");
  const m={id:j.objectId,name:j.name,mimeType:j.mime,parents:[b.folderId],appProperties:{novelV6Intent:j.key,novelV6Writer:b.writerId}};
  const r=call("drive",()=>s.create(m,s.blob(bytes,j.mime,j.name),{fields:"id"}),"PRIVATE_CREATE");
  if(!r||r.id!==j.objectId)throw Error("V6_CREATE_ID_MISMATCH");
 }
 function allocateId(){
  const r=call("drive",()=>s.generate({count:1,space:"drive",type:"files"}),"PRIVATE_ALLOCATE");
  if(!r||!Array.isArray(r.ids)||r.ids.length!==1||!id(r.ids[0]))throw Error("V6_GENERATED_ID");
  return r.ids[0];
 }
 return {lock:fn=>journal.lock(fn),checkBinding,meta:metadata,control:(sourceId,b)=>{
  const c=control.read(sourceId,b);if(!c||c.privateApproved!==true)return c;
  const m=metadata(sourceId);
  if(m.id!==sourceId||m.ownedByMe!==true||m.shared!==false||m.driveId||!Array.isArray(m.parents)||m.parents.length!==1||m.parents[0]!==c.sourceParentId||m.parents[0]===b.folderId||m.mime===folderMime)return null;
  return c;
 },digestBytes:s.digestBytes,digestText:s.digestText,encodeText:s.encodeText,privateOwnerOnly,getRangeRecheck:typeof journal.getRangeRecheck==="function"?k=>journal.getRangeRecheck(k):undefined,putRangeRecheck:typeof journal.putRangeRecheck==="function"?(k,v)=>journal.putRangeRecheck(k,v):undefined,now:()=>Date.now(),getJournal:k=>journal.get(k),getJournalMany:typeof journal.getMany==="function"?ks=>journal.getMany(ks):undefined,putJournal:(k,v)=>journal.put(k,v),reserve:lane=>{
  if(lane==="SOURCE_READ")budget.reserve({fetch:2},1000);
  else if(lane==="WRITE_AND_READBACK")budget.reserve({fetch:10,drive:1},3000);
  else throw Error("V6_RESERVE_LANE");
 },readSource,readRange,readPrivate,createPrivate,allocateId};
}

function novelV6GasPrivateIO_(control,journal,budget){
 function hex(bytes){return bytes.map(b=>((b+256)%256).toString(16).padStart(2,"0")).join("");}
 function digestBytes(bytes){return hex(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,bytes));}
 return createV6GasPrivateIO({
  scriptId:()=>ScriptApp.getScriptId(),token:()=>ScriptApp.getOAuthToken(),fetch:(url,opts)=>UrlFetchApp.fetch(url,opts),
  create:(meta,blob,opts)=>Drive.Files.create(meta,blob,opts),generate:opts=>Drive.Files.generateIds(opts),
  blob:(bytes,mime,name)=>Utilities.newBlob(bytes,mime,name),encodeText:s=>Utilities.newBlob(s,"text/plain").getBytes(),digestBytes,digestText:s=>digestBytes(Utilities.newBlob(s,"text/plain").getBytes())
 },control,journal,budget);
}

function runV6GasPrivateIOTests(make){
 const result=[],test=(n,f)=>{if(!f())throw Error(n);result.push(n);},fail=f=>{try{f();return false;}catch(e){return true;}};
 const b={writerId:"writer",folderId:"private",rootId:"rootid",maxBytes:1024};
 const base={id:"source",name:"原件",mimeType:"application/vnd.google-apps.document",version:"123",parents:["sourceparent"],trashed:false,shared:false,ownedByMe:true,capabilities:{canDownload:true}};
 function fixture(){
  let f={source:{...base},folder:{...base,id:"private",mimeType:"application/vnd.google-apps.folder",parents:["rootid"]},root:{...base,id:"rootid",mimeType:"application/vnd.google-apps.folder"},calls:[],code:200,objects:{},creates:0};
  const resp=(c,m,bytes=[1,2])=>({getResponseCode:()=>c,getAllHeaders:()=>({}),getContentText:()=>JSON.stringify(m),getContent:()=>bytes});
  const digest=()=> "a".repeat(64);
  const svc={scriptId:()=>"writer",token:()=>"synthetic",fetch:(url,opts)=>{
   f.calls.push(url);if(opts.followRedirects!==false||opts.headers.Authorization!=="Bearer synthetic")throw Error("transport auth");
   const k=decodeURIComponent(url.split("/files/")[1].split(/[/?]/)[0]);
   if(f.code!==200)return resp(f.code,{});
   if(url.includes("/permissions?"))return resp(200,f.permissions||{permissions:[{type:"user",role:"owner"}]});
   if(url.includes("/export?"))return resp(200,{},[1,2,3]);
   if(url.includes("alt=media"))return resp(200,{},f.objects[k]?.bytes||[1,2]);
   let m=k==="root"?f.root:k==="private"?f.folder:k==="source"?f.source:f.objects[k]?.meta;
   return m?resp(200,m):resp(404,{});
  },generate:()=>({ids:["reserved"]}),create:(m,blob)=>{f.creates++;f.objects[m.id]={meta:{...m,version:"1",size:String(blob.length),trashed:false,ownedByMe:true,shared:false,capabilities:{canDownload:true}},bytes:blob};return {id:m.id};},blob:bytes=>bytes,digestBytes:digest,digestText:digest};
  const ctl={read:()=>({privateApproved:true,sourceParentId:"sourceparent"})}, journal={lock:fn=>fn(),get:()=>null,put:()=>{}},budget={call:(lane,fn)=>fn(),http:()=>{},reserve:()=>{}};
  f.io=make(svc,ctl,journal,budget);return f;
 }
 test("private direct root child verified",()=>fixture().io.checkBinding(b));
 test("shared target refused",()=>{let f=fixture();f.folder.shared=true;return !f.io.checkBinding(b);});
 test("extra permission refused",()=>{let f=fixture();f.permissions={permissions:[{type:"user",role:"owner"},{type:"anyone",role:"reader"}]};return !f.io.checkBinding(b);});
 test("partial permission roster refused",()=>{let f=fixture();f.permissions={permissions:[{type:"user",role:"owner"}],nextPageToken:"more"};return !f.io.checkBinding(b);});
 test("wrong parent refused",()=>{let f=fixture();f.folder.parents=["other"];return !f.io.checkBinding(b);});
 test("source parent approval",()=>{let f=fixture();return f.io.control("source",b).privateApproved===true;});
 test("source moved refused",()=>{let f=fixture();f.source.parents=["else"];return f.io.control("source",b)===null;});
 test("shared source private isolation refused",()=>{let f=fixture();f.source.shared=true;return f.io.control("source",b)===null;});
 test("native TXT endpoint",()=>{let f=fixture();let x=f.io.readSource(f.io.meta("source"),{key:"NATIVE_TEXT",method:"EXPORT",mime:"text/plain"},b);return x.length===3&&f.calls.some(x=>x.includes("/export?mimeType=text%2Fplain"));});
 test("native DOCX endpoint",()=>{let f=fixture();return f.io.readSource(f.io.meta("source"),{key:"NATIVE_DOCX",method:"EXPORT",mime:"application/vnd.openxmlformats-officedocument.wordprocessingml.document"},b).length===3;});
 test("native arbitrary export refused",()=>{let f=fixture();return fail(()=>f.io.readSource(f.io.meta("source"),{key:"RAW",method:"EXPORT",mime:"text/plain"},b));});
 test("raw download no conversion",()=>{let f=fixture();f.source.mimeType="image/png";f.source.size="2";return f.io.readSource(f.io.meta("source"),{key:"RAW",method:"DOWNLOAD",mime:"image/png"},b).length===2&&f.calls.some(x=>x.includes("alt=media"));});
 test("HTTP failure not empty bytes",()=>{let f=fixture();f.code=429;return fail(()=>f.io.meta("source"));});
 test("missing object distinguished from error",()=>{let f=fixture();return f.io.readPrivate("missing",b)===null;});
 test("reserved upload and actual readback",()=>{let f=fixture();const j={objectId:f.io.allocateId(b),mime:"text/plain",name:"V6_RAW_synthetic.txt",key:"a".repeat(64),sha256:"a".repeat(64)};f.io.createPrivate(j,[1,2],b);let o=f.io.readPrivate(j.objectId,b);return o.meta.id==="reserved"&&o.bytes.length===2&&f.creates===1;});
 test("unsafe version not rounded",()=>{let f=fixture();f.source.version=9007199254740992;return f.io.meta("source").version===null;});
 return result;
}
if(typeof module!=='undefined'&&module.exports){module.exports={createV6GasPrivateIO,runV6GasPrivateIOTests};if(require.main===module)console.log(JSON.stringify(runV6GasPrivateIOTests(createV6GasPrivateIO)));}

function testV6RangeTransport05(){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},fail=f=>{try{f();return false}catch(_){return true}};
 const m={id:"file",mime:"image/png",size:"8",trashed:false,canDownload:true};
 let code=206,headers={"Content-Range":"bytes 2-5/8"},bytes=[2,3,4,5],calls=0,request=null;
 const io=createV6GasPrivateIO({scriptId:()=>"writer",token:()=>"synthetic",fetch:(u,o)=>{calls++;request=o;return {getResponseCode:()=>code,getAllHeaders:()=>headers,getContent:()=>bytes};}},{},{},{call:(l,f)=>f(),http:()=>{}});
 ok("exact 206 content range and no redirect",io.readRange(m,2,6,8).length===4&&request.headers.Range==="bytes=2-5"&&request.followRedirects===false);
 code=200;ok("server ignoring range fails closed",fail(()=>io.readRange(m,2,6,8)));
 code=206;headers={"Content-Range":"bytes 2-5/9"};ok("wrong total refused",fail(()=>io.readRange(m,2,6,8)));
 headers={"Content-Range":"bytes 2-5/8","Content-Encoding":"gzip"};ok("encoded range refused",fail(()=>io.readRange(m,2,6,8)));
 headers={"Content-Range":"bytes 2-5/8"};bytes=[2,3];ok("short body refused",fail(()=>io.readRange(m,2,6,8)));
 const before=calls;ok("native export never range downloaded",fail(()=>io.readRange({...m,mime:"application/vnd.google-apps.document"},2,6,8))&&calls===before);
 return out;
}
