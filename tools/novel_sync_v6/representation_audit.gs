/* V3 wrapper grammar adapted from V5 mirror_readback_audit.cjs (1a285e4)
 * and mirror_raw_audit.cjs (7b55cf2). Diagnostic only; never a write grant.
 * Bytes are not normalized for wrapped RAW payload verification. */
function v6StrictUtf8(bytes){
 let out="",chunk=[];const push=n=>{chunk.push(n);if(chunk.length>=4096){out+=String.fromCharCode.apply(null,chunk);chunk=[];}};
 for(let i=0;i<bytes.length;){
  const a=bytes[i++]&255;if(a<128){push(a);continue;}
  let n,k,min;
  if(a>=194&&a<=223){n=a&31;k=1;min=128;}
  else if(a>=224&&a<=239){n=a&15;k=2;min=2048;}
  else if(a>=240&&a<=244){n=a&7;k=3;min=65536;}
  else throw Error("V6_REP_UTF8");
  if(i+k>bytes.length)throw Error("V6_REP_UTF8");
  while(k--){const b=bytes[i++]&255;if((b&192)!==128)throw Error("V6_REP_UTF8");n=n*64+(b&63);}
  if(n<min||n>0x10ffff||n>=0xd800&&n<=0xdfff)throw Error("V6_REP_UTF8");
  if(n<65536)push(n);else{n-=65536;push(0xd800+(n>>10));push(0xdc00+(n&1023));}
 }
 return out+String.fromCharCode.apply(null,chunk);
}
function v6RepresentationEvidence(env,input){
 const {kind,path,blob,git,other}=input||{},hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),valid=x=>x&&Number.isSafeInteger(x.length)&&x.length>=0&&x.length<=env.maxBytes&&x.length<=8*1024*1024,eq=(a,b)=>a.length===b.length&&a.every((v,i)=>(v&255)===(b[i]&255));
 if(!["WRAPPED_RAW","NATIVE_MIRROR_TEXT","NATIVE_ROUTE_TEXT"].includes(kind)||typeof path!=="string"||!path.startsWith("小說/")||/[\r\n\0]/.test(path)||path.split("/").some(x=>!x||x==="."||x==="..")||!/^[a-f0-9]{40}$/.test(blob||"")||!valid(git)||!valid(other)||env.gitBlob(git)!==blob)throw Error("V6_REP_INPUT");
 const measure=b=>{const sha256=env.digestBytes(b);if(!hex(sha256))throw Error("V6_REP_HASH");return {sha256,bytes:b.length};};
 const result={kind,status:"REPRESENTATION_REVIEW",git:measure(git),other:measure(other),header:null,payload:null,sourceCommitClaim:null,payloadBlob:null,sourceEligible:false,adoptionApproved:false,repairApproved:false,nativeBundleComplete:false};
 const out=(status,extra={})=>({...result,status,...extra});
 const headerStart="[GITHUB MIRROR｜AUTO-GENERATED｜DO NOT EDIT HERE]",marker="----- BEGIN EXACT UTF-8 SOURCE TEXT -----",authority="Authority: Mirrored source only; GitHub main inclusion DOES NOT imply approved novel Canon. Respect original CANDIDATE/NON-CANON labels.";
 const normalize=s=>s.replace(/^\uFEFF/,"").replace(/\r\n/g,"\n");
 function header(lines){
  if(lines[0]!==headerStart)return null;
  if(lines.length<8||lines[1]!=="Repository: Secileya/Novel"||lines[2]!=="Original path: "+path||lines[3]!=="Source Git blob SHA: "+blob||!/^Source commit SHA: [a-f0-9]{40}$/.test(lines[4])||lines[6]!==authority||lines[7]!==marker)return false;
  const commit=lines[4].slice(19),prefix="Source URL: https://github.com/Secileya/Novel/blob/"+commit+"/";
  try{if(!lines[5].startsWith(prefix)||decodeURIComponent(lines[5].slice(prefix.length))!==path)return false;}catch(e){return false;}
  return commit;
 }
 if(kind==="WRAPPED_RAW"){
  // Locate exactly eight LF-terminated header lines, not a marker found inside prose.
  let n=0,end=0;for(;end<Math.min(8192,other.length)&&n<8;end++)if((other[end]&255)===10)n++;
  if(n!==8)return out("WRAPPER_HEADER_REVIEW");
  let lines;try{lines=v6StrictUtf8(other.slice(0,end)).split("\n");}catch(e){return out("WRAPPER_HEADER_REVIEW");}
  const claim=header(lines);if(!claim)return out("WRAPPER_IDENTITY_REVIEW");
  const payload=other.slice(end),payloadBlob=env.gitBlob(payload),exact=eq(payload,git)&&payloadBlob===blob;
  return out(exact?"WRAPPED_PAYLOAD_BYTES_EXACT":"WRAPPED_PAYLOAD_BYTES_DIFFERENT",{header:measure(other.slice(0,end)),payload:measure(payload),sourceCommitClaim:claim,payloadBlob});
 }
 let a,b;try{a=normalize(v6StrictUtf8(git));b=normalize(v6StrictUtf8(other));}catch(e){return out("NATIVE_UTF8_REVIEW");}
 let claim=null;
 if(kind==="NATIVE_MIRROR_TEXT"){
  const lines=b.split("\n"),h=header(lines);
  if(h===false)return out("WRAPPER_IDENTITY_REVIEW");
  if(h){if(lines.slice(0,8).join("\n").length>8192||lines.length<9)return out("WRAPPER_HEADER_REVIEW");claim=h;b=lines.slice(8).join("\n");}
 }
 const x=a.split("\n").filter(s=>s.trim()!==""),y=b.split("\n").filter(s=>s.trim()!==""),status=a===b?"NATIVE_TEXT_EXACT":x.length===y.length&&x.every((v,i)=>v===y[i])?"NATIVE_NONBLANK_LINES_EXACT":"NATIVE_TEXT_DIFFERENT";
 return out(status,{sourceCommitClaim:claim,sourceNonblankLines:x.length,otherNonblankLines:y.length});
}
function v6ValidateRepresentationEvidence(e,git,other,kind){
 const hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),blob=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x),measure=x=>x&&Object.keys(x).sort().join(",")==="bytes,sha256"&&hex(x.sha256)&&Number.isSafeInteger(x.bytes)&&x.bytes>=0&&x.bytes<=8*1024*1024,match=(x,y)=>measure(x)&&y&&x.sha256===y.sha256&&x.bytes===y.bytes,lines=x=>Number.isSafeInteger(x)&&x>=0&&x<=8*1024*1024+1;
 if(!e||Object.keys(e).some(k=>!["kind","status","git","other","header","payload","sourceCommitClaim","payloadBlob","sourceEligible","adoptionApproved","repairApproved","nativeBundleComplete","sourceNonblankLines","otherNonblankLines"].includes(k))||e.kind!==kind||!match(e.git,git)||!match(e.other,other)||e.sourceEligible!==false||e.adoptionApproved!==false||e.repairApproved!==false||e.nativeBundleComplete!==false)throw Error("V6_REP_EVIDENCE");
 if(kind==="WRAPPED_RAW"){
  if(e.sourceNonblankLines!==undefined||e.otherNonblankLines!==undefined||!["WRAPPER_HEADER_REVIEW","WRAPPER_IDENTITY_REVIEW","WRAPPED_PAYLOAD_BYTES_EXACT","WRAPPED_PAYLOAD_BYTES_DIFFERENT"].includes(e.status))throw Error("V6_REP_RAW_STATUS");
  if(e.status.startsWith("WRAPPED_PAYLOAD_")){
   if(!measure(e.header)||e.header.bytes<1||e.header.bytes>8192||!measure(e.payload)||e.header.bytes+e.payload.bytes!==e.other.bytes||!blob(e.sourceCommitClaim)||!blob(e.payloadBlob)||e.status==="WRAPPED_PAYLOAD_BYTES_EXACT"&&(!match(e.payload,git)||e.payloadBlob!==git.blob))throw Error("V6_REP_PAYLOAD");
  }else if(e.header!==null||e.payload!==null||e.sourceCommitClaim!==null||e.payloadBlob!==null)throw Error("V6_REP_UNMEASURED");
 }else if(["NATIVE_MIRROR_TEXT","NATIVE_ROUTE_TEXT"].includes(kind)){
  if(e.header!==null||e.payload!==null||e.payloadBlob!==null||e.sourceCommitClaim!==null&&(!blob(e.sourceCommitClaim)||kind!=="NATIVE_MIRROR_TEXT"))throw Error("V6_REP_NATIVE");
  if(["NATIVE_TEXT_EXACT","NATIVE_NONBLANK_LINES_EXACT","NATIVE_TEXT_DIFFERENT"].includes(e.status)){
   if(!lines(e.sourceNonblankLines)||!lines(e.otherNonblankLines)||e.status!=="NATIVE_TEXT_DIFFERENT"&&e.sourceNonblankLines!==e.otherNonblankLines)throw Error("V6_REP_NATIVE_LINES");
  }else if(!["NATIVE_UTF8_REVIEW","WRAPPER_HEADER_REVIEW","WRAPPER_IDENTITY_REVIEW"].includes(e.status)||e.sourceNonblankLines!==undefined||e.otherNonblankLines!==undefined||e.sourceCommitClaim!==null)throw Error("V6_REP_NATIVE_STATUS");
 }else throw Error("V6_REP_KIND");
 return true;
}
function testV6RepresentationEvidence(){
 const utf=s=>{const a=[];for(const c of s){const n=c.codePointAt(0);if(n<128)a.push(n);else if(n<2048)a.push(192|n>>6,128|n&63);else if(n<65536)a.push(224|n>>12,128|n>>6&63,128|n&63);else a.push(240|n>>18,128|n>>12&63,128|n>>6&63,128|n&63);}return a;},dg=a=>{let h=2166136261;for(const x of a)h=Math.imul(h^(x&255),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);},gb=a=>dg(a).slice(0,40),path="小說/測試/章.txt",commit="b".repeat(40),source="甲 乙\n\n末行😀\n",git=utf(source),blob=gb(git),head=["[GITHUB MIRROR｜AUTO-GENERATED｜DO NOT EDIT HERE]","Repository: Secileya/Novel","Original path: "+path,"Source Git blob SHA: "+blob,"Source commit SHA: "+commit,"Source URL: https://github.com/Secileya/Novel/blob/"+commit+"/"+path.split("/").map(encodeURIComponent).join("/"),"Authority: Mirrored source only; GitHub main inclusion DOES NOT imply approved novel Canon. Respect original CANDIDATE/NON-CANON labels.","----- BEGIN EXACT UTF-8 SOURCE TEXT -----",""].join("\n"),env={maxBytes:65536,digestBytes:dg,gitBlob:gb},run=(s,kind="WRAPPED_RAW",g=git)=>v6RepresentationEvidence(env,{kind,path,blob:gb(g),git:g,other:typeof s==="string"?utf(s):s}),out=[],ok=(n,x)=>{if(!x)throw Error(n);out.push(n)},fails=f=>{try{f();return false}catch(e){return true}};
 const r=run(head+source);
 ok("strict V3 wrapper exact raw payload not whole-file equality",r.status==="WRAPPED_PAYLOAD_BYTES_EXACT"&&r.header.bytes+r.payload.bytes===r.other.bytes&&r.other.sha256!==r.git.sha256&&!r.adoptionApproved&&!r.sourceEligible);
 ok("signed input stable",run(utf(head+source).map(x=>x>127?x-256:x)).status==="WRAPPED_PAYLOAD_BYTES_EXACT");
 ok("body whitespace difference not normalized",run(head+source.replace("\n\n","\n")).status==="WRAPPED_PAYLOAD_BYTES_DIFFERENT");
 ok("trailing LF significant",run(head+source.slice(0,-1)).status==="WRAPPED_PAYLOAD_BYTES_DIFFERENT");
 ok("wrong path",run(head.replace(path,"小說/別處/章.txt")+source).status==="WRAPPER_IDENTITY_REVIEW");
 ok("wrong URL",run(head.replace("github.com","example.com")+source).status==="WRAPPER_IDENTITY_REVIEW");
 ok("wrong authority",run(head.replace("Mirrored source only","Approved")+source).status==="WRAPPER_IDENTITY_REVIEW");
 ok("wrong header SHA",run(head.replace(blob,"a".repeat(40))+source).status==="WRAPPER_IDENTITY_REVIEW");
 ok("raw BOM and CRLF not silently normalized",run("\uFEFF"+head+source).status==="WRAPPER_IDENTITY_REVIEW"&&run((head+source).replace(/\n/g,"\r\n")).status==="WRAPPER_IDENTITY_REVIEW");
 ok("bad UTF8 header held",run([255,...utf(head+source)]).status==="WRAPPER_HEADER_REVIEW");
 ok("native wrapped text normalized only for diagnostic",run("\uFEFF"+(head+source).replace(/\n/g,"\r\n"),"NATIVE_MIRROR_TEXT").status==="NATIVE_TEXT_EXACT");
 ok("native added blank lines separately classified",run(head+source.replace("甲"," \n甲"),"NATIVE_MIRROR_TEXT").status==="NATIVE_NONBLANK_LINES_EXACT");
 ok("native changed within-line whitespace differs",run(head+source.replace("甲 乙","甲乙"),"NATIVE_MIRROR_TEXT").status==="NATIVE_TEXT_DIFFERENT");
 ok("native unwrapped export separate comparison",run(source,"NATIVE_MIRROR_TEXT").status==="NATIVE_TEXT_EXACT");
 ok("native malformed wrapper never downgraded to unwrapped match",run(head.replace("Secileya/Novel","other/Novel")+source,"NATIVE_MIRROR_TEXT").status==="WRAPPER_IDENTITY_REVIEW");
 ok("route native does not strip wrapper",run(head+source,"NATIVE_ROUTE_TEXT").status==="NATIVE_TEXT_DIFFERENT");
 ok("invalid native UTF8 held",run([0xc0,0x80],"NATIVE_ROUTE_TEXT").status==="NATIVE_UTF8_REVIEW");
 ok("UTF8 rejects surrogate and overlong",fails(()=>v6StrictUtf8([0xed,0xa0,0x80]))&&fails(()=>v6StrictUtf8([0xf0,0x80,0x80,0x80])));
 ok("Git content pinned",fails(()=>v6RepresentationEvidence(env,{kind:"WRAPPED_RAW",path,blob:"a".repeat(40),git,other:utf(head+source)})));
 ok("journal validator binds measured header and payload",v6ValidateRepresentationEvidence(r,{...r.git,blob},r.other,"WRAPPED_RAW")&&fails(()=>v6ValidateRepresentationEvidence({...r,payload:{...r.payload,bytes:r.payload.bytes+1}},{...r.git,blob},r.other,"WRAPPED_RAW")));
 ok("journal rejects raw leakage and fake grant",fails(()=>v6ValidateRepresentationEvidence({...r,raw:git},{...r.git,blob},r.other,"WRAPPED_RAW"))&&fails(()=>v6ValidateRepresentationEvidence({...r,repairApproved:true},{...r.git,blob},r.other,"WRAPPED_RAW")));
 return out;
}
