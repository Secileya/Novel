"use strict";
/*
 * Opt-in, finite owner-side command bridge for the existing Google Drive
 * connector. Commands/replies are comments on one owner-private technical Doc,
 * never its body or a novel source. No server, public endpoint, new Apps Script
 * trigger, token transfer, arbitrary function, or new production authorization.
 * Daily mode is separately owner-approved and invokes the activated engine only.
 */
const fs=require("node:fs"),path=require("node:path"),os=require("node:os"),crypto=require("node:crypto");
const S=require("../novel_sync_v5/checkpoint_store.js"),{remoteScope,remotePreflight,remoteRun,createRemoteInterlock}=require("./workspace_owner_observer.cjs");
const C=S.canonical,H=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),hash=s=>crypto.createHash("sha256").update(s,"utf8").digest("hex"),id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),same=(a,b)=>C(a)===C(b);
const TITLE="Novel_V6_Private_Control",COMMAND="NOVEL_V6_COMMAND ",READY="NOVEL_V6_READY ",RESULT="NOVEL_V6_RESULT ",MAX_MS=45*60*1000,MAX_COMMANDS=64;
const ok=(v,n)=>{if(!v)throw Error("MAILBOX_"+n);};
const privateMeta=(x,k)=>x&&x.id===k&&x.ownedByMe===true&&x.shared===false&&x.trashed===false&&!x.driveId;
function exactPrivateFile(p,existing){
 const repo=fs.realpathSync(path.join(__dirname,"../..")),full=path.resolve(p),resolved=existing?fs.realpathSync(full):path.join(fs.realpathSync(path.dirname(full)),path.basename(full));
 ok(resolved!==repo&&!resolved.startsWith(repo+path.sep),"PRIVATE_PATH");
 if(existing){const s=fs.lstatSync(full);ok(s.isFile()&&!s.isSymbolicLink()&&(process.platform==="win32"||(s.mode&0o077)===0),"PRIVATE_FILE");}
 return resolved;
}
function writeOnce(file,value){
 const body=JSON.stringify(value,null,2)+"\n",fd=fs.openSync(file,"wx",0o600);
 try{fs.writeFileSync(fd,body,"utf8");fs.fsyncSync(fd);}finally{fs.closeSync(fd);}
 ok(fs.readFileSync(file,"utf8")===body,"RECEIPT_READBACK");
}
function ownerHome(){
 const dir=path.join(os.homedir(),".novel-v6-remote");
 try{fs.mkdirSync(dir,{mode:0o700});}catch(e){if(e.code!=="EEXIST")throw e;}
 const s=fs.lstatSync(dir),real=fs.realpathSync(dir),repo=fs.realpathSync(path.join(__dirname,"../.."));
 ok(s.isDirectory()&&!s.isSymbolicLink()&&(process.platform==="win32"||(s.mode&0o077)===0)&&real!==repo&&!real.startsWith(repo+path.sep),"PRIVATE_HOME");
 return real;
}
// Complete pagination, no assumption that the first page is the whole ACL.
function createDriveMailbox(io,fileId){
 ok(id(fileId),"FILE_ID");
 const root="https://www.googleapis.com/drive/v3/files/",base=root+encodeURIComponent(fileId),token=()=>io.token(),current=()=>io.current()===true;
 async function call(url,method="GET",body){
  ok(current(),"SESSION_CHANGED");const t=token();
  ok(typeof t==="string"&&t.length>0&&!/[\r\n]/.test(t),"TOKEN");
  const r=await io.fetch(url,{method,redirect:"error",signal:AbortSignal.timeout(20000),headers:{Authorization:"Bearer "+t,Accept:"application/json",...(body?{"Content-Type":"application/json"}:{})},...(body?{body:JSON.stringify(body)}:{})});
  ok(r.status===200,"DRIVE_HTTP_"+r.status);
  const reader=r.body?.getReader();ok(reader,"DRIVE_BODY");
  let len=0,parts=[];try{for(;;){const x=await reader.read();if(x.done)break;len+=x.value.byteLength;ok(len<=2*1024*1024,"DRIVE_BODY_LIMIT");parts.push(Buffer.from(x.value));}}finally{await reader.cancel().catch(()=>{});}
  return JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(Buffer.concat(parts)));
 }
 function url(p,params){const u=new URL(p);for(const [k,v] of Object.entries(params||{}))u.searchParams.set(k,String(v));return u.toString();}
 async function pages(p,key,fields,extra={},limit=10){
  let next=null,seen=new Set(),ids=new Set(),rows=[];
  for(let n=0;n<limit;n++){
   const x=await call(url(p,{fields,pageSize:100,...extra,...(next?{pageToken:next}:{})}));
   ok(Array.isArray(x[key]),"PAGE_SHAPE");
   for(const row of x[key]){ok(id(row?.id)&&!ids.has(row.id),"PAGE_ROW");ids.add(row.id);rows.push(row);}
   next=x.nextPageToken;if(!next)return rows;
   ok(typeof next==="string"&&next.length<=4096&&!seen.has(next),"PAGE_TOKEN");seen.add(next);
  }
  throw Error("MAILBOX_PAGE_LIMIT");
 }
 async function verify(){
  const myRoot=await call(url(root+"root",{fields:"id"}));ok(id(myRoot.id)&&myRoot.id!==fileId,"ROOT");
  let at=fileId,seen=new Set(),chain=[];
  for(let n=0;n<32;n++){
   ok(id(at)&&!seen.has(at),"ANCESTRY");seen.add(at);
   const m=await call(url(root+encodeURIComponent(at),{fields:"id,name,mimeType,ownedByMe,shared,trashed,driveId,parents"}));
   ok(privateMeta(m,at)&&typeof m.name==="string","OWNER_SCOPE");
   if(n===0)ok(m.name===TITLE&&m.mimeType==="application/vnd.google-apps.document","CONTROL_DOC");
   else ok(m.mimeType==="application/vnd.google-apps.folder"&&!["小說","Novel_小說工作區"].includes(m.name),"CONTROL_ANCESTRY");
   const acl=await pages(root+encodeURIComponent(at)+"/permissions","permissions","nextPageToken,permissions(id,type,role,deleted)");
   ok(acl.length===1&&acl[0].type==="user"&&acl[0].role==="owner"&&acl[0].deleted!==true,"OWNER_ACL");
   chain.push({id:at,name:m.name,owner:acl[0].id,parents:m.parents||[]});
   if(at===myRoot.id){ok(!m.parents?.length&&current(),"ROOT");return hash(C(chain));}
   ok(Array.isArray(m.parents)&&m.parents.length===1,"ANCESTRY");at=m.parents[0];
  }
  throw Error("MAILBOX_ANCESTRY_LIMIT");
 }
 const fields="id,content,createdTime,modifiedTime,deleted,resolved,author(me)";
 const comments=()=>pages(base+"/comments","comments","nextPageToken,comments("+fields+")",{includeDeleted:false});
 const get=key=>{ok(id(key),"COMMENT_ID");return call(url(base+"/comments/"+encodeURIComponent(key),{fields,includeDeleted:false}));};
 async function post(content,comment=null){
  ok(typeof content==="string"&&content.length<=8192&&(!comment||id(comment)),"REPLY");
  const p=base+"/comments"+(comment?"/"+encodeURIComponent(comment)+"/replies":""),r=await call(url(p,{fields:"id,content,author(me)"}),"POST",{content});
  ok(id(r.id)&&r.author?.me===true&&r.content===content,"REPLY_READBACK");return r.id;
 }
 return {verify,comments,get,ready:content=>post(content),reply:(key,content)=>post(content,key)};
}
function sessionValid(s,scope){
 const allowed=scope.kind==="WORKSPACE_OWNER_DAILY_EXECUTABLE_V1"?["SYNC_NOW"]:["STATUS","W4_STEP","READ_AUTHORIZE","READ_STEP"];
 return !!s&&s.schema===1&&H(s.nonce)&&s.scopeSeal===scope.seal&&id(s.fileId)&&H(s.mailboxPin)&&Number.isSafeInteger(s.startedAt)&&Number.isSafeInteger(s.expiresAt)&&s.expiresAt>s.startedAt&&s.expiresAt-s.startedAt<=MAX_MS&&Number.isSafeInteger(s.maxCommands)&&s.maxCommands>=1&&s.maxCommands<=MAX_COMMANDS&&Array.isArray(s.allowed)&&s.allowed.length>=1&&s.allowed.every(x=>scope.allowed.includes(x)&&allowed.includes(x))&&new Set(s.allowed).size===s.allowed.length;
}
function command(c,s,now){
 if(!c||!id(c.id)||c.author?.me!==true||c.deleted===true||c.resolved===true||typeof c.content!=="string"||!c.content.startsWith(COMMAND)||c.content.length>512)return null;
 let x;try{x=JSON.parse(c.content.slice(COMMAND.length));}catch(_){return null;}
 if(!x||C(Object.keys(x).sort())!==C(["operation","seq","session"])||x.session!==s.nonce||!Number.isSafeInteger(x.seq)||x.seq<1||x.seq>s.maxCommands||!s.allowed.includes(x.operation))return null;
 const created=Date.parse(c.createdTime),modified=Date.parse(c.modifiedTime);
 if(!Number.isFinite(created)||!Number.isFinite(modified)||created<s.startedAt||modified<created||modified>now+5000||created>s.expiresAt||now>=s.expiresAt)return null;
 return {commentId:c.id,operation:x.operation,seq:x.seq,contentSha256:hash(c.content),createdAt:created,modifiedAt:modified};
}
// Never echo arbitrary provider strings or IDs into Drive comments.
function publicReceipt(s,k,r){
 const x=r?.result,out={session:s.nonce,seq:k.seq,operation:k.operation,status:r?.status==="RESPONSE_RECORDED"?"RESPONSE_RECORDED":"REMOTE_EXECUTION_UNCERTAIN_STOP",releaseAuthorized:false,...(k.operation==="SYNC_NOW"?{}:{liveW4Passed:false})};
 if(out.status==="RESPONSE_RECORDED"&&x){
  const word=v=>typeof v==="string"&&/^[A-Z][A-Z0-9_]{0,100}$/.test(v);
  if(k.operation==="SYNC_NOW"){
   if(!word(x.status)||!x.status.startsWith("UNIFIED_RUNTIME_")||x.overall!=="PARTIAL"||x.completeScopeVerified!==false||x.continuationMayBeRequired!==true)throw Error("MAILBOX_REMOTE_RESULT");
   const count=v=>Number.isSafeInteger(v)&&v>=0;
   out.result={status:x.status,overall:"PARTIAL",completeScopeVerified:false,continuationMayBeRequired:true};
   if(word(x.childStatus))out.result.childStatus=x.childStatus;
   for(const k of ["retryAt","durationMs","chargedMs"])if(count(x[k]))out.result[k]=x[k];
   if(Array.isArray(x.stages))out.result.stages=x.stages.slice(0,7).map(r=>{if(!word(r.stage)||!word(r.status))throw Error("MAILBOX_REMOTE_RESULT");const row={stage:r.stage,status:r.status};for(const k of ["steps","admitted","promoted","preserved"])if(count(r[k]))row[k]=r[k];return row;});
   return out;
  }
  if(!word(x.status)||!x.status.startsWith("WORKSPACE_OWNER_")||x.liveW4Passed!==false||x.releaseAuthorized!==false)throw Error("MAILBOX_REMOTE_RESULT");
  out.result={status:x.status,releaseAuthorized:false,liveW4Passed:false};
  for(const k of ["installPhase","scenarioCursor","activeScenario","scenario","operation","detail","reason","providerStatus","stage","nextStage","childStatus"])if(word(x[k]))out.result[k]=x[k];
  for(const k of ["layoutCompleted","layoutTotal","baseCompleted","nativeCompleted","readingCompleted","triggerCount","completedScenarios","totalScenarios","unifiedQueueWitnesses","unifiedPreviewWitnesses"])if(Number.isSafeInteger(x[k])&&x[k]>=0&&x[k]<=10000)out.result[k]=x[k];
  for(const k of ["cooldownActive","runtimeEnabled","scheduleApproved","publicWritesEnabled"])if(typeof x[k]==="boolean")out.result[k]=x[k];
   if(k.operation.startsWith("READ_")&&Number.isSafeInteger(x.cycles)&&x.cycles>=0)out.result.cycles=x.cycles;
  if((k.operation==="STATUS"||k.operation==="W4_STEP"||k.operation.startsWith("READ_"))&&Number.isSafeInteger(x.retryAt)&&x.retryAt>=0)out.result.retryAt=x.retryAt;
 }else out.status="REMOTE_EXECUTION_UNCERTAIN_STOP";
 return out;
}
async function mailboxStep(s,scope,io,next){
 ok(sessionValid(s,scope)&&Number.isSafeInteger(next)&&next>=1,"SESSION");
 const guard=()=>io.current()===true&&io.now()>=s.startedAt&&io.now()<s.expiresAt;
 if(!guard()||next>s.maxCommands)return {status:"MAILBOX_SESSION_FINISHED",next};
 if(await io.mailbox.verify()!==s.mailboxPin||!guard())return {status:"MAILBOX_PRIVACY_CHANGED",next};
 const list=await io.mailbox.comments(),rows=list.map(c=>command(c,s,io.now())).filter(c=>c&&c.seq===next);
 if(rows.length===0)return {status:"MAILBOX_IDLE",next};
 if(rows.length!==1)return {status:"MAILBOX_DUPLICATE_SEQUENCE_REVIEW",next};
 const k=rows[0],live=await io.mailbox.get(k.commentId);
 if(!same(command(live,s,io.now()),k)||await io.mailbox.verify()!==s.mailboxPin||!guard())return {status:"MAILBOX_COMMAND_CHANGED",next};
 // Local durable command claim before any execution, never replay even
 // when a result or reply is lost. remoteRun maintains its own W4 interlock.
 io.claim(k);
 let r;try{r=await io.run(k.operation,k.seq);}catch(_){return {status:"MAILBOX_EXECUTION_REVIEW",next};}
 const receipt=publicReceipt(s,k,r);io.record(k,receipt);
 if(!guard()||await io.mailbox.verify()!==s.mailboxPin)return {status:"MAILBOX_RESULT_PRIVATE_ONLY",next};
 // No second attempt to reply if the response is lost.
 await io.mailbox.reply(k.commentId,RESULT+JSON.stringify(receipt));
 io.ack(k);
 if(receipt.status!=="RESPONSE_RECORDED")return {status:"MAILBOX_EXECUTION_UNCERTAIN_STOP",next};
 // W4 errors, cooldown and finished-review are not progress; keep STATUS
 // accessible via the independent client, rather than automatically doing more.
 const status=receipt.result.status,detail=[receipt.result.operation,receipt.result.detail,receipt.result.reason,receipt.result.providerStatus,receipt.result.childStatus].filter(Boolean).join(" ");
 const stop=k.operation==="SYNC_NOW"?/REVIEW|required/i.test(status)||/REVIEW/.test(detail):k.operation!=="STATUS"&&(/REVIEW|BUSY|PAUSE_REQUIRED/.test(status)||/REVIEW|DEFERRED|COOLDOWN|RETRY|BLOCKED|UNCERTAIN|FAILED|NOT_READY|REQUIRED/.test(detail));
 return {status:stop?"MAILBOX_OWNER_REVIEW_REQUIRED":"MAILBOX_COMMAND_RECORDED",next:next+1,receipt};
}
async function selfTest(){
 const out=[],test=(n,v)=>{ok(v,n);out.push(n);},scope={seal:"seal",allowed:["STATUS","W4_STEP"]},s={schema:1,nonce:"a".repeat(64),scopeSeal:"seal",fileId:"doc",mailboxPin:"b".repeat(64),startedAt:1000,expiresAt:5000,maxCommands:4,allowed:scope.allowed};
 let now=2000,active=true,privatePin=s.mailboxPin,list=[],changed=false,claims=0,runs=0,receipts=0,replies=0,acks=0,uncertain=false,replyLost=false,review=false;
 const msg=(seq=1,operation="W4_STEP",extra={})=>({id:"comment"+seq,author:{me:true},createdTime:new Date(1500).toISOString(),modifiedTime:new Date(1500).toISOString(),deleted:false,resolved:false,content:COMMAND+JSON.stringify({session:s.nonce,seq,operation,...extra})});
 const io={current:()=>active,now:()=>now,mailbox:{verify:async()=>privatePin,comments:async()=>list,get:async k=>changed?msg(1,"STATUS"):list.find(x=>x.id===k),reply:async(k,content)=>{replies++;ok(!content.includes("private-secret"),"REDACTION");if(replyLost)throw Error("lost reply");}},claim:()=>claims++,record:()=>receipts++,ack:()=>acks++,run:async()=>{runs++;return uncertain?{status:"REMOTE_EXECUTION_UNCERTAIN_STOP"}:{status:"RESPONSE_RECORDED",result:{status:review?"WORKSPACE_OWNER_W4_REVIEW_REQUIRED":"WORKSPACE_OWNER_W4_SCENARIO_STEP",liveW4Passed:false,releaseAuthorized:false,scenario:"LITERAL",secret:"private-secret"}};}};
 const step=n=>mailboxStep(s,scope,io,n);
 for(const operation of ["STATUS","W4_STEP"]){
  const held={status:"RESPONSE_RECORDED",result:{status:operation==="STATUS"?"WORKSPACE_OWNER_STATUS_READ_ONLY":"WORKSPACE_OWNER_W4_INITIALIZING",cooldownActive:true,retryAt:3601000,liveW4Passed:false,releaseAuthorized:false,raw:"private-secret"}};
  const receipt=publicReceipt(s,{seq:1,operation},held);
  test("bounded timer without provider contents "+operation,receipt.result.retryAt===3601000&&!JSON.stringify(receipt).includes("private-secret"));
 }
 test("empty inbox idle", (await step(1)).status==="MAILBOX_IDLE"&&!runs);
 list=[{...msg(),author:{me:false}},msg(1,"delete"),msg(1,"W4_STEP",{path:"小說/secret"})];test("other principal arbitrary op and payload rejected",(await step(1)).status==="MAILBOX_IDLE"&&!runs);
 list=[{...msg(),createdTime:new Date(500).toISOString()}];test("old command cannot replay",(await step(1)).status==="MAILBOX_IDLE"&&!runs);
 list=[msg(),{...msg(),id:"duplicate"}];test("duplicate sequence stops",(await step(1)).status==="MAILBOX_DUPLICATE_SEQUENCE_REVIEW"&&!runs);
 list=[msg()];privatePin="c".repeat(64);test("privacy drift before command stops",(await step(1)).status==="MAILBOX_PRIVACY_CHANGED"&&!runs);privatePin=s.mailboxPin;
 changed=true;test("edited comment before claim stops",(await step(1)).status==="MAILBOX_COMMAND_CHANGED"&&!runs);changed=false;
 let r=await step(1);test("one claimed command and safe receipt",r.status==="MAILBOX_COMMAND_RECORDED"&&r.next===2&&claims===1&&runs===1&&receipts===1&&replies===1&&acks===1&&!JSON.stringify(r).includes("private-secret"));
 test("earlier sequence ignored",(await step(2)).status==="MAILBOX_IDLE"&&runs===1);
 list=[msg(2)];uncertain=true;r=await step(2);test("uncertain stops rather than retry",r.status==="MAILBOX_EXECUTION_UNCERTAIN_STOP"&&runs===2&&receipts===2&&acks===2);uncertain=false;
 list=[msg(3)];review=true;test("W4 review stops session",(await step(3)).status==="MAILBOX_OWNER_REVIEW_REQUIRED");review=false;
 list=[msg(4)];replyLost=true;let threw=false;try{await step(4);}catch(_){threw=true;}test("lost acknowledgement does not rerun command",threw&&runs===4&&receipts===4&&acks===3);replyLost=false;
 now=5000;test("expired session cannot execute",(await step(4)).status==="MAILBOX_SESSION_FINISHED"&&runs===4);
 now=2000;const readScope={...scope,allowed:[...scope.allowed,"READ_AUTHORIZE","READ_STEP"]},readSession={...s,allowed:readScope.allowed};list=[msg(1,"READ_STEP")];
 test("old mailbox scope does not accept new read command",(await step(1)).status==="MAILBOX_IDLE");
 const readResult=()=>({status:"RESPONSE_RECORDED",result:{status:"WORKSPACE_OWNER_READ_STEP",liveW4Passed:false,releaseAuthorized:false,operation:"WORKSPACE_COORDINATOR_STEP_RECORDED",childStatus:"WORKSPACE_PAIR_REVIEW_REQUIRED",stage:"PAIR",cycles:3,secret:"private-secret"}});
 const z=await mailboxStep(readSession,readScope,{...io,run:async()=>readResult()},1);test("approved read mailbox stops on child review and preserves bounded progress",z.status==="MAILBOX_OWNER_REVIEW_REQUIRED"&&z.receipt.result.stage==="PAIR"&&z.receipt.result.cycles===3&&!JSON.stringify(z).includes("private-secret"));
 const dailyScope={kind:"WORKSPACE_OWNER_DAILY_EXECUTABLE_V1",seal:"daily",allowed:["SYNC_NOW"]},dailySession={...s,scopeSeal:"daily",allowed:dailyScope.allowed};
 list=[msg(1,"SYNC_NOW")];test("old preactivation mailbox does not admit daily command",(await step(1)).status==="MAILBOX_IDLE");
 const dailyResult={status:"RESPONSE_RECORDED",result:{status:"UNIFIED_RUNTIME_STEP_RECORDED",childStatus:"UNIFIED_SYNC_NOW_PROGRESS_RECORDED",overall:"PARTIAL",completeScopeVerified:false,continuationMayBeRequired:true,stages:[{stage:"AUTHOR",status:"AUTHOR_WORK_STEP_RECORDED",steps:2,secret:"private-secret"}],secret:"private-secret"}};
 const dr=await mailboxStep(dailySession,dailyScope,{...io,run:async op=>{ok(op==="SYNC_NOW","DAILY_OP");return dailyResult;}},1);
 test("daily exact command returns bounded progress, no private data or full-sync claim",dr.status==="MAILBOX_COMMAND_RECORDED"&&dr.receipt.result.completeScopeVerified===false&&dr.receipt.result.stages[0].steps===2&&!JSON.stringify(dr).includes("private-secret"));
 list=[msg(1,"W4_STEP")];test("daily mailbox does not authorize W4",(await mailboxStep(dailySession,dailyScope,io,1)).status==="MAILBOX_IDLE");
 list=[msg(1,"SYNC_NOW")];const busy=await mailboxStep(dailySession,dailyScope,{...io,run:async()=>({...dailyResult,result:{...dailyResult.result,status:"UNIFIED_RUNTIME_BUSY"}})},1);
 test("busy response is explicit partial not automatic replay",busy.status==="MAILBOX_COMMAND_RECORDED"&&busy.receipt.result.status==="UNIFIED_RUNTIME_BUSY"&&busy.next===2);
 let deny=false;try{publicReceipt(dailySession,{seq:1,operation:"SYNC_NOW"},{...dailyResult,result:{...dailyResult.result,completeScopeVerified:true}});}catch(_){deny=true;}test("claimed full verification rejected",deny);
 // Actual REST wrapper, complete privacy proof and exact comment endpoints.
 let mode="",posts=0,reads=0;
 const fake=async(url,opt)=>{
  reads++;const u=new URL(url),p=u.pathname;
  ok(u.origin==="https://www.googleapis.com"&&opt.redirect==="error"&&opt.headers.Authorization==="Bearer fixture","TEST_ROUTE");
  let v;
  if(opt.method==="POST"){posts++;const x=JSON.parse(opt.body);ok(p==="/drive/v3/files/doc/comments"||p==="/drive/v3/files/doc/comments/comment1/replies","TEST_POST");v={id:"reply",content:x.content,author:{me:true}};}
  else if(p.endsWith("/files/root"))v=u.searchParams.get("fields")==="id"?{id:"root"}:{id:"root",name:"My Drive",mimeType:"application/vnd.google-apps.folder",ownedByMe:true,shared:false,trashed:false};
  else if(p.endsWith("/files/doc"))v={id:"doc",name:TITLE,mimeType:"application/vnd.google-apps.document",ownedByMe:true,shared:false,trashed:false,parents:["folder"]};
  else if(p.endsWith("/files/folder"))v={id:"folder",name:mode==="novel"?"小說":"Private",mimeType:"application/vnd.google-apps.folder",ownedByMe:true,shared:mode==="shared",trashed:false,parents:["root"]};
  else if(p.endsWith("/permissions"))v={permissions:[{id:"owner",type:"user",role:"owner"},...(mode==="acl"?[{id:"other",type:"user",role:"reader"}]:[])]};
  else if(p.endsWith("/comments"))v=u.searchParams.has("pageToken")?{comments:[msg(2)]}:{comments:[msg(1)],nextPageToken:"next"};
  else if(p.endsWith("/comments/comment1"))v=msg();
  else throw Error("unexpected endpoint");
  return new Response(JSON.stringify(v),{status:200});
 };
 const d=createDriveMailbox({current:()=>true,token:()=>"fixture",fetch:fake},"doc"),p=await d.verify();
 test("complete owner-only ancestor proof",H(p)&&reads===7);
 for(const m of ["shared","novel","acl"]){mode=m;let refused=false;try{await d.verify();}catch(_){refused=true;}test(m+" rejected",refused&&posts===0);}
 mode="";test("comment pagination complete",(await d.comments()).length===2&&(await d.get("comment1")).id==="comment1");
 test("only ready comment and exact reply write",await d.ready(READY+"test")==="reply"&&await d.reply("comment1",RESULT+"test")==="reply"&&posts===2);
 return out;
}
async function serve(scopePath,fileId,outDir,minutes,count,daily=false){
 const scopeFile=exactPrivateFile(scopePath,true),raw=fs.readFileSync(scopeFile,"utf8"),scope=remoteScope(JSON.parse(raw),daily),dest=exactPrivateFile(outDir,false);
 ok(id(fileId)&&Number.isSafeInteger(minutes)&&minutes>=1&&minutes<=45&&Number.isSafeInteger(count)&&count>=1&&count<=MAX_COMMANDS,"OWNER_LIMIT");
 const token=()=>process.env.NOVEL_V6_REMOTE_EXECUTION_TOKEN,readToken=()=>process.env.NOVEL_V6_REMOTE_OBSERVER_TOKEN;
 const started=Date.now(),expiresAt=started+minutes*60000,current=()=>Date.now()<expiresAt&&fs.readFileSync(scopeFile,"utf8")===raw;
 const mailbox=createDriveMailbox({current,token,fetch},fileId);
 await remotePreflight(scope,{current,readToken,fetch},daily);
 const pin=await mailbox.verify(),s={schema:1,nonce:crypto.randomBytes(32).toString("hex"),scopeSeal:scope.seal,fileId,mailboxPin:pin,startedAt:started,expiresAt,maxCommands:count,allowed:scope.allowed.slice()};
 ok(sessionValid(s,scope)&&current(),"SESSION");
 const home=ownerHome(),lock=path.join(home,"MAILBOX_"+hash(scope.scriptId)+".pending.json");
 fs.mkdirSync(dest,{mode:0o700});
 writeOnce(lock,{schema:1,session:s.nonce,startedAt:started,expiresAt}); // exclusive; crash remains held
 writeOnce(path.join(dest,"session.json"),s);
 const ready=READY+JSON.stringify({session:s.nonce,expiresAt,maxCommands:count,allowed:s.allowed,releaseAuthorized:false});
 let next=1,final="MAILBOX_SESSION_FINISHED",clean=false;
 try{
  ok(await mailbox.verify()===pin&&current(),"PRIVACY_CHANGED");await mailbox.ready(ready);
  console.log(JSON.stringify({status:"MAILBOX_SESSION_READY",expiresAt,maxCommands:count,releaseAuthorized:false}));
  const run=async(op,seq)=>{
   const folder=path.join(dest,"command_"+seq),latch=op!=="STATUS"?createRemoteInterlock(home,scope.scriptId):null;
   ok(!latch?.held(),"PREVIOUS_W4_PENDING");fs.mkdirSync(folder,{mode:0o700});
   return remoteRun(scope,op,{current,fetch,now:()=>Date.now(),readToken,executionToken:token,begin:x=>{latch?.begin(x);writeOnce(path.join(folder,"pending.json"),x);},finish:x=>{writeOnce(path.join(folder,"result.json"),x);latch?.finish(x);}},daily);
  };
  const io={mailbox,current,now:()=>Date.now(),run,claim:k=>writeOnce(path.join(dest,"claim_"+k.seq+".json"),k),record:(k,r)=>writeOnce(path.join(dest,"receipt_"+k.seq+".json"),r),ack:k=>writeOnce(path.join(dest,"ack_"+k.seq+".json"),{seq:k.seq,commentId:k.commentId})};
  while(current()&&next<=count){
   const r=await mailboxStep(s,scope,io,next);next=r.next;
   if(r.status==="MAILBOX_COMMAND_RECORDED"){console.log(JSON.stringify({status:r.status,completed:next-1,releaseAuthorized:false}));continue;}
   if(r.status==="MAILBOX_IDLE"){await new Promise(r=>setTimeout(r,15000));continue;}
   final=r.status;break;
  }
  clean=["MAILBOX_SESSION_FINISHED","MAILBOX_OWNER_REVIEW_REQUIRED"].includes(final);
  writeOnce(path.join(dest,"session_result.json"),{status:final,next,releaseAuthorized:false});
  if(clean){const held=JSON.parse(fs.readFileSync(lock,"utf8"));ok(held.session===s.nonce,"SESSION_LOCK_CHANGED");fs.unlinkSync(lock);}
  console.log(JSON.stringify({status:final,completed:next-1,releaseAuthorized:false}));
  return clean;
 }catch(_){console.log(JSON.stringify({status:"MAILBOX_SESSION_REVIEW_REQUIRED",releaseAuthorized:false}));return false;}
}
module.exports={createDriveMailbox,sessionValid,command,publicReceipt,mailboxStep,selfTest};
if(require.main===module)(async()=>{
 const [mode,...args]=process.argv.slice(2);
 if(mode==="--self-test"&&!args.length){console.log(JSON.stringify({status:"MAILBOX_MOCK_PASS_NOT_AUTHORIZED",checks:(await selfTest()).length}));return;}
 const daily=mode==="--serve-daily";
 ok((daily||mode==="--serve")&&args.length===6&&args[5]===(daily?"--owner-confirms-private-daily-comments":"--owner-confirms-private-w4-comments"),"USAGE");
 if(!await serve(args[0],args[1],args[2],Number(args[3]),Number(args[4]),daily))process.exitCode=2;
})().catch(e=>{console.error(/^MAILBOX_[A-Z0-9_]+$/.test(e.message)?e.message:"MAILBOX_REVIEW_REQUIRED");process.exitCode=1;});
