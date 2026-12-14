/* V6 adapted read-only Git adapter: V3 nsGh_/nsGitBytes_/nsSha_ are pinned reuse candidates. No Git writes. */
function createV6PinnedGit(env){
 const h40=x=>typeof x==="string"&&/^[0-9a-f]{40}$/.test(x),h64=x=>typeof x==="string"&&/^[0-9a-f]{64}$/.test(x);
 const safe=p=>typeof p==="string"&&p.length<=1800&&p.startsWith("小說/")&&p.split("/").length>=3&&p.split("/").every(x=>x&&x!=="."&&x!==".."&&!/[\\\u0000-\u001f\u007f]/.test(x));
 if(!env||env.repository!=="Secileya/Novel"||!Number.isSafeInteger(env.maxBytes)||env.maxBytes<1||env.maxBytes>20*1024*1024)throw Error("V6_GIT_BINDING");
 const branch=env.branch===undefined?"main":env.branch;
 if(branch!=="main"&&!/^validation\/novel-v6-workspace-[a-z0-9-]+$/.test(branch))throw Error("V6_GIT_BRANCH");
 function gh(path){return env.get(path);}
 function head(){const r=gh("/git/ref/heads/"+branch);if(!r||r.ref!=="refs/heads/"+branch||!r.object||r.object.type!=="commit"||!h40(r.object.sha))throw Error("V6_GIT_REF");return r.object.sha;}
 function locate(commit,path){
  if(!h40(commit)||!safe(path))throw Error("V6_GIT_PATH");
  const c=gh("/git/commits/"+commit);if(!c||c.sha!==commit||!c.tree||!h40(c.tree.sha))throw Error("V6_GIT_COMMIT");
  let tree=c.tree.sha;const parts=path.split("/");
  for(let i=0;i<parts.length;i++){
   const t=gh("/git/trees/"+tree);
   if(!t||t.sha!==tree||t.truncated!==false||!Array.isArray(t.tree))throw Error("V6_GIT_TREE_INCOMPLETE");
   const rows=t.tree.filter(e=>e.path===parts[i]);
   if(rows.length>1)throw Error("V6_GIT_TREE_DUPLICATE");
   if(!rows.length)return null;
   const e=rows[0];
   if(!h40(e.sha))throw Error("V6_GIT_ENTRY");
   if(i<parts.length-1){if(e.type!=="tree"||e.mode!=="040000")throw Error("V6_GIT_ANCESTOR");tree=e.sha;}
   else{if(e.type!=="blob"||!["100644","100755"].includes(e.mode)||!Number.isSafeInteger(e.size)||e.size<0)throw Error("V6_GIT_FILE_TYPE");return {commit,path,blob:e.sha,mode:e.mode,bytes:e.size};}
  }
  throw Error("V6_GIT_UNREACHABLE");
 }
 // One capture, one consumption, within this adapter invocation only.
 // This avoids downloading the same 20 MiB source twice while retaining
 // full pin/byte checks. No payload is cached across jobs or invocations.
 let captured=null;
 function capturePinnedSource(commit,path,mime){
  captured=null;
  if(typeof mime!=="string"||!mime||mime.startsWith("application/vnd.google-apps."))throw Error("V6_GIT_CAPTURE_MIME");
  const e=locate(commit,path);
  if(!e||e.bytes>env.maxBytes)return null;
  env.reserve();
  const bytes=env.gitBytes(e.blob);
  if(!bytes||bytes.length!==e.bytes||env.gitBlob(bytes)!==e.blob)throw Error("V6_GIT_CAPTURE_READBACK");
  const sha256=env.digestBytes(bytes);
  if(!h64(sha256))throw Error("V6_GIT_CAPTURE_DIGEST");
  const s={provider:"github",repository:env.repository,branch,commit,path,blob:e.blob,mode:e.mode,bytes:e.bytes,mime,sha256};
  captured={s:{...s},bytes};
  return s;
 }
 function readPinnedGit(s){
  const prior=captured;captured=null;
  if(!s||s.repository!==env.repository||s.branch!==branch||!h64(s.sha256)||!Number.isSafeInteger(s.bytes)||s.bytes<0||s.bytes>env.maxBytes)throw Error("V6_GIT_SOURCE_LIMIT");
  const e=locate(s.commit,s.path);
  if(!e||e.blob!==s.blob||e.mode!==s.mode||e.bytes!==s.bytes)throw Error("V6_GIT_PIN_MISMATCH");
  let bytes;
  if(prior&&Object.keys(prior.s).every(k=>prior.s[k]===s[k]))bytes=prior.bytes;
  else{env.reserve();bytes=env.gitBytes(e.blob);}
  if(!bytes||bytes.length!==e.bytes||env.gitBlob(bytes)!==e.blob||env.digestBytes(bytes)!==s.sha256)throw Error("V6_GIT_READBACK");
  return {bytes,entry:e};
 }
 function currentGitBlob(path){const c=head(),e=locate(c,path);if(head()!==c)throw Error("V6_GIT_HEAD_CHANGED_DURING_READ");return e?e.blob:null;}
 return {head,locate,capturePinnedSource,readPinnedGit,currentGitBlob,gitBlob:env.gitBlob};
}

function novelV6PinnedGitFromV3_(maxBytes,budget){
 // Only the original read primitives are reused; no V3 write or schedule entrypoint.
 const get=v6ImmutableGitReadCache(nsGh_);
 return createV6PinnedGit({repository:NS.repo,maxBytes,
  get,gitBytes:sha=>nsGitBytes_(sha),gitBlob:bytes=>nsSha_(bytes),
  digestBytes:bytes=>Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,bytes).map(x=>((x+256)%256).toString(16).padStart(2,"0")).join(""),
  reserve:()=>budget.reserve({fetch:1},1000)});
}

function runV6PinnedGitTests(make){
 const out=[],check=(n,f)=>{if(!f())throw Error(n);out.push(n);},fails=f=>{try{f();return false;}catch(e){return true;}};
 const C="a".repeat(40),T="b".repeat(40),U="c".repeat(40),V="d".repeat(40),B="e".repeat(40),H="f".repeat(64),raw=[0,255,13,10],path="小說/作品/原稿.txt",s={repository:"Secileya/Novel",branch:"main",commit:C,path,blob:B,mode:"100644",bytes:4,sha256:H};
 function fixture(){
  let f={calls:[],read:0,head:C,raw:raw.slice(),data:{[T]:{sha:T,truncated:false,tree:[{path:"小說",type:"tree",mode:"040000",sha:U}]},[U]:{sha:U,truncated:false,tree:[{path:"作品",type:"tree",mode:"040000",sha:V}]},[V]:{sha:V,truncated:false,tree:[{path:"原稿.txt",type:"blob",mode:"100644",sha:B,size:4}]}}};
  f.env={repository:"Secileya/Novel",maxBytes:1024,get:p=>{f.calls.push(p);if(p==="/git/ref/heads/main")return {ref:"refs/heads/main",object:{type:"commit",sha:f.head}};if(p.startsWith("/git/commits/"))return {sha:p.split("/").pop(),tree:{sha:T}};return f.data[p.split("/").pop()];},gitBytes:()=>{f.read++;return f.raw;},gitBlob:()=>B,digestBytes:()=>H,reserve:()=>{}};
  f.r=make(f.env);return f;
 }
 check("placement adapter can verify Git blob",()=>fixture().r.gitBlob(raw)===B);
 check("captured source consumed exactly once without second network blob read",()=>{let f=fixture();const pin=f.r.capturePinnedSource(C,path,"text/plain");if(pin.blob!==B||pin.sha256!==H||f.read!==1)return false;const r=f.r.readPinnedGit(pin);if(r.bytes.length!==4||f.read!==1)return false;return f.r.readPinnedGit(pin).bytes.length===4&&f.read===2;});
 check("capture cannot replace a different pinned request",()=>{let f=fixture();const pin=f.r.capturePinnedSource(C,path,"text/plain");return f.r.readPinnedGit({...pin,mime:"application/octet-stream"}).bytes.length===4&&f.read===2;});
 check("captured payload still revalidated before use",()=>{let f=fixture();const pin=f.r.capturePinnedSource(C,path,"text/plain");f.raw.pop();return fails(()=>f.r.readPinnedGit(pin))&&f.read===1;});
 check("capture cap and invalidated pin never dispatch",()=>{let f=fixture();f.data[V].tree[0].size=1025;if(f.r.capturePinnedSource(C,path,"text/plain")!==null||f.read!==0)return false;f.data[V].tree[0].size=4;const pin=f.r.capturePinnedSource(C,path,"text/plain");f.data[V].tree[0].sha=U;return fails(()=>f.r.readPinnedGit(pin))&&f.read===1;});
 check("capture never caches mutable branch reference",()=>{let f=fixture();const pin=f.r.capturePinnedSource(C,path,"text/plain");f.head=U;return f.r.head()===U&&f.r.readPinnedGit(pin).bytes.length===4&&f.calls.filter(x=>x.includes("/ref/")).length===1;});
 check("exact pinned tree and bytes",()=>{let f=fixture();return f.r.readPinnedGit(s).bytes.length===4&&f.read===1;});
 check("current ref independently checked",()=>{let f=fixture();return f.r.currentGitBlob(path)===B&&f.calls.filter(x=>x.includes("/ref/")).length===2;});
 check("truncated tree rejected",()=>{let f=fixture();f.data[U].truncated=true;return fails(()=>f.r.readPinnedGit(s))&&f.read===0;});
 check("wrong blob no read",()=>{let f=fixture();return fails(()=>f.r.readPinnedGit({...s,blob:C}))&&f.read===0;});
 check("large file deferred before read",()=>{let f=fixture();return fails(()=>f.r.readPinnedGit({...s,bytes:1025}))&&f.calls.length===0;});
 check("symlink rejected",()=>{let f=fixture();f.data[V].tree[0].mode="120000";return fails(()=>f.r.readPinnedGit(s))&&f.read===0;});
 check("wrong byte length rejected",()=>{let f=fixture();f.raw=[1];return fails(()=>f.r.readPinnedGit(s));});
 check("unknown path returns absent",()=>{let f=fixture();return f.r.currentGitBlob("小說/作品/缺件.txt")===null;});
 check("head race rejected",()=>{let f=fixture(),g=f.env.get;f.env.get=p=>{const r=g(p);if(p.includes("/trees/"))f.head=U;return r;};return fails(()=>f.r.currentGitBlob(path));});
 check("20 MiB configured Git read accepts exact fixture",()=>{let f=fixture(),n=20*1024*1024;f.env.maxBytes=n;f.raw=new Uint8Array(n);f.raw[n-1]=255;f.data[V].tree[0].size=n;let r=make(f.env).readPinnedGit({...s,bytes:n});return r.bytes.length===n&&r.bytes[n-1]===255&&f.read===1;});
 check("above 20 MiB configured cap rejected",()=>{let f=fixture();f.env.maxBytes=20*1024*1024+1;return fails(()=>make(f.env));});
 return out;
}
if(typeof module!=='undefined'&&module.exports){module.exports={createV6PinnedGit,runV6PinnedGitTests};if(require.main===module)console.log(JSON.stringify(runV6PinnedGitTests(createV6PinnedGit)));}

/* Commit and nonrecursive tree objects are content-addressed. Never cache
 * mutable refs, blob payloads or truncated tree responses. Invocation only. */
function v6ImmutableGitReadCache(get){
 const cache=new Map();
 return path=>{
  const m=/^\/git\/(commits|trees)\/([a-f0-9]{40})$/.exec(path);
  if(!m)return get(path);
  if(cache.has(path))return cache.get(path);
  const value=get(path);
  if(value?.sha===m[2]&&(m[1]==="commits"||value.truncated===false&&Array.isArray(value.tree))&&cache.size<128)cache.set(path,value);
  return value;
 };
}
function testV6ImmutableGitReadCache(){
 const out=[],ok=(n,x)=>{if(!x)throw Error(n);out.push(n)},h="a".repeat(40),calls=[],get=p=>{calls.push(p);return {sha:h,truncated:p.includes("trees")?false:undefined,tree:[]};},r=v6ImmutableGitReadCache(get);
 r("/git/commits/"+h);r("/git/commits/"+h);r("/git/trees/"+h);r("/git/trees/"+h);
 ok("pinned immutable metadata reused within invocation",calls.length===2);
 r("/git/ref/heads/main");r("/git/ref/heads/main");ok("live branch head never cached",calls.length===4);
 let n=0;const t=v6ImmutableGitReadCache(()=>{n++;return {sha:h,truncated:true,tree:[]};});t("/git/trees/"+h);t("/git/trees/"+h);ok("truncated tree never cached",n===2);
 return out;
}
