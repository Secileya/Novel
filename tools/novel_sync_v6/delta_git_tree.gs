/* Content-addressed Git tree delta for the private audit catalog only.
 * Reuse same-path unchanged subtree SHAs; fetch changed directories only.
 * No blob transfer, publication or authority. Root commit is always re-read. */
function v6DeltaTreeEntries(tree,sha,recursive){
 const hash=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x),seen=new Set();
 if(!hash(sha)||!tree||tree.sha!==sha||tree.truncated!==false||!Array.isArray(tree.tree)||tree.tree.length>100000)throw Error("V6_DELTA_TREE_INCOMPLETE");
 const rows=[];
 for(const e of tree.tree){
  if(!e||typeof e.path!=="string"||!e.path||e.path.length>4096||e.path.split("/").some(p=>!p||p==="."||p==="..")||!recursive&&e.path.includes("/")||/[\u0000]/.test(e.path)||seen.has(e.path)||!hash(e.sha)||!(e.type==="tree"&&e.mode==="040000"||e.type==="blob"&&["100644","100755","120000"].includes(e.mode)||e.type==="commit"&&e.mode==="160000")||e.type==="blob"&&(!Number.isSafeInteger(e.size)||e.size<0))throw Error("V6_DELTA_TREE_ENTRY");
  seen.add(e.path);rows.push({path:e.path,type:e.type,mode:e.mode,sha:e.sha,...(e.type==="blob"?{size:e.size}:{})});
 }
 rows.sort((a,b)=>a.path<b.path?-1:a.path>b.path?1:0);
 if(recursive){
  const map=new Map(rows.map(r=>[r.path,r]));
  for(const r of rows){const i=r.path.lastIndexOf("/");if(i>=0&&map.get(r.path.slice(0,i))?.type!=="tree")throw Error("V6_DELTA_TREE_PARENT");}
 }
 return rows;
}
function v6ResolveDeltaGitTree(get,head,prior=null,maxChanged=24){
 const hash=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x);
 if(!hash(head)||!Number.isSafeInteger(maxChanged)||maxChanged<1||maxChanged>64)throw Error("V6_DELTA_TREE_REQUEST");
 const commit=get("/git/commits/"+head),root=commit?.tree?.sha;
 if(commit?.sha!==head||!hash(root))throw Error("V6_DELTA_TREE_COMMIT");
 const old=prior?v6DeltaTreeEntries(prior,prior.sha,true):[],byPath=new Map(old.map(x=>[x.path,x])),children=new Map();
 for(const r of old){const parent=r.path.includes("/")?r.path.slice(0,r.path.lastIndexOf("/")):"";if(!children.has(parent))children.set(parent,[]);children.get(parent).push(r);}
 let reads=0,reused=0,rows=[],status="DELTA";
 function emit(r){if(rows.length>=100000)throw Error("V6_DELTA_TREE_LIMIT");rows.push(r);}
 const limit=()=>{const e=Error("V6_DELTA_TREE_BUDGET");e.deltaTreeFallback=true;throw e;};
 function copy(path,depth){if(depth>128)limit();for(const r of children.get(path)||[]){emit(r);if(r.type==="tree")copy(r.path,depth+1);}}
 function walk(path,sha,depth){
  if(depth>128)limit();
  const oldSha=path?byPath.get(path)?.type==="tree"?byPath.get(path).sha:null:prior?.sha;
  if(oldSha===sha){reused++;copy(path,depth);return;}
  if(++reads>maxChanged)limit();
  const entries=v6DeltaTreeEntries(get("/git/trees/"+sha),sha,false);
  for(const e of entries){const p=path?path+"/"+e.path:e.path,r={...e,path:p};emit(r);if(r.type==="tree")walk(p,r.sha,depth+1);}
 }
 if(prior){
  try{walk("",root,0);rows=v6DeltaTreeEntries({sha:root,truncated:false,tree:rows},root,true);if(root===prior.sha)status="ROOT_REUSED";}
  catch(e){if(!e.deltaTreeFallback)throw e;status="FULL_FALLBACK";rows=v6DeltaTreeEntries(get("/git/trees/"+root+"?recursive=1"),root,true);}
 }else{status="FULL";rows=v6DeltaTreeEntries(get("/git/trees/"+root+"?recursive=1"),root,true);}
 const next=new Map(rows.map(x=>[x.path,x]));let changedPaths=0;
 for(const [p,r] of next){const x=byPath.get(p);if(!x||x.sha!==r.sha||x.type!==r.type||x.mode!==r.mode||x.size!==r.size)changedPaths++;}
 for(const p of byPath.keys())if(!next.has(p))changedPaths++;
 return {tree:{sha:root,truncated:false,tree:rows},status,changedPaths,changedTreeReads:Math.min(reads,maxChanged),reusedSubtrees:reused};
}
function buildV6DeltaGitTreeStore(S,io,binding,scope="v6_byte_audit_delta_git"){
 if(!["v6_byte_audit_delta_git","v6_workspace_pair_git"].includes(scope))throw Error("V6_DELTA_GIT_NAMESPACE");
 const storage=scope==="v6_workspace_pair_git"?"v6_workspace_pair":"v6_byte_audit",N=16,MAX=768*1024,hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),sha=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x),id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),int=x=>Number.isSafeInteger(x)&&x>=0,ref=x=>x&&id(x.id)&&hex(x.sha256),same=(x,y)=>S.canonical(x)===S.canonical(y);
 const bucket=k=>{let h=2166136261;for(const c of k)h=Math.imul(h^c.charCodeAt(0),16777619);return(h>>>0)%N;};
 function read(r,max){if(!ref(r))throw Error("V6_DELTA_GIT_REF");const raw=io.get(r.id);if(typeof raw!=="string"||raw.length>max||io.digest(raw)!==r.sha256)throw Error("V6_DELTA_GIT_DIGEST");return JSON.parse(raw);}
 function put(v,max,old=null){const raw=S.canonical(v),digest=io.digest(raw);if(raw.length>max)throw Error("V6_DELTA_GIT_SIZE");if(old?.sha256===digest)return old;const r={id:io.put(storage,raw),sha256:digest};if(!same(read(r,max),v))throw Error("V6_DELTA_GIT_READBACK");return r;}
 function load(pin,now,ttl){
  if(!hex(pin)||!int(now)||!int(ttl)||ttl<60000||ttl>86400000)throw Error("V6_DELTA_GIT_REQUEST");
  const h=io.head(scope),empty={tree:null,shards:Array(N).fill(null),createdAt:now,previous:h};
  if(!h)return {...empty,status:"MISS"};
  if(h.schema!==1||h.binding!==binding||!hex(h.pin)||!sha(h.root)||!int(h.createdAt)||!ref(h.ref))throw Error("V6_DELTA_GIT_POINTER");
  if(h.pin!==pin||now<h.createdAt||now-h.createdAt>=ttl)return {...empty,status:"EXPIRED_OR_POLICY_CHANGED"};
  const m=read(h.ref,16384);
  if(m.schema!==1||m.binding!==binding||m.pin!==pin||m.root!==h.root||m.createdAt!==h.createdAt||!int(m.count)||m.count>100000||!Array.isArray(m.shards)||m.shards.length!==N||m.shards.some(x=>x!==null&&!ref(x)))throw Error("V6_DELTA_GIT_MANIFEST");
  const rows=[];
  for(let i=0;i<N;i++){if(!m.shards[i])continue;const p=read(m.shards[i],MAX);if(p.schema!==1||p.binding!==binding||p.pin!==pin||p.bucket!==i||!Array.isArray(p.rows)||p.rows.some(x=>!x||typeof x.path!=="string"||bucket(x.path)!==i))throw Error("V6_DELTA_GIT_SHARD");for(const x of p.rows)rows.push(x);}
  if(rows.length!==m.count)throw Error("V6_DELTA_GIT_COUNT");
  const tree={sha:m.root,truncated:false,tree:v6DeltaTreeEntries({sha:m.root,truncated:false,tree:rows},m.root,true)};
  return {status:"REUSE",tree,shards:m.shards,createdAt:m.createdAt,previous:h};
 }
 function publish(prior,pin,tree,guard){
  if(!prior||!hex(pin)||!int(prior.createdAt)||!Array.isArray(prior.shards)||prior.shards.length!==N)throw Error("V6_DELTA_GIT_PUBLISH");
  const rows=v6DeltaTreeEntries(tree,tree.sha,true),buckets=Array.from({length:N},()=>[]);
  for(const x of rows)buckets[bucket(x.path)].push(x);
  const pages=buckets.map((rows,i)=>rows.length?{schema:1,binding,pin,bucket:i,rows}:null);
  if(pages.some(p=>p&&S.canonical(p).length>MAX))return {status:"BYPASS_CAPACITY",writtenBuckets:0};
  if(!guard()||!same(io.head(scope),prior.previous))return {status:"INPUT_CHANGED",writtenBuckets:0};
  let changed=0;const shards=pages.map((p,i)=>{const old=prior.shards[i];if(!p){if(old)changed++;return null;}const r=put(p,MAX,old);if(!old||r.id!==old.id)changed++;return r;});
  if(prior.status==="REUSE"&&!changed&&prior.tree.sha===tree.sha)return {status:"UNCHANGED",writtenBuckets:0};
  const m={schema:1,binding,pin,root:tree.sha,createdAt:prior.createdAt,count:rows.length,shards},r=put(m,16384);
  if(!guard()||!same(io.head(scope),prior.previous))return {status:"INPUT_CHANGED",writtenBuckets:changed};
  const h={schema:1,binding,pin,root:tree.sha,createdAt:prior.createdAt,ref:r};io.setHead(scope,h);if(!same(io.head(scope),h))throw Error("V6_DELTA_GIT_POINTER_READBACK");
  return {status:"PUBLISHED",writtenBuckets:changed};
 }
 return {load,publish};
}
function testV6DeltaGitTree(S){
 const out=[],ok=(n,x)=>{if(!x)throw Error(n);out.push(n)},fails=f=>{try{f();return false}catch(e){return true}},h=c=>c.repeat(40),a=h("a"),b=h("b"),c=h("c"),d=h("d"),e=h("e"),f=h("f"),g=h("1"),i=h("2"),j=h("3"),k=h("4"),path="小說",dir=(path,sha)=>({path,type:"tree",mode:"040000",sha}),file=(path,sha)=>({path,type:"blob",mode:"100644",sha,size:4}),T=(sha,tree)=>({sha,truncated:false,tree}),old=T(c,[dir(path,d),dir(path+"/甲",e),file(path+"/甲/a.txt",g),dir(path+"/乙",f),file(path+"/乙/b.txt",i)]),next=T(j,[dir(path,k),dir(path+"/甲",b),file(path+"/甲/a.txt",i),dir(path+"/乙",f),file(path+"/乙/b.txt",i)]);
 const map=new Map([["/git/commits/"+a,{sha:a,tree:{sha:c}}],["/git/commits/"+b,{sha:b,tree:{sha:j}}],["/git/trees/"+c+"?recursive=1",old],["/git/trees/"+j+"?recursive=1",next],["/git/trees/"+j,T(j,[dir(path,k)])],["/git/trees/"+k,T(k,[dir("甲",b),dir("乙",f)])],["/git/trees/"+b,T(b,[file("a.txt",i)])]]);
 const calls=[],get=p=>{calls.push(p);if(!map.has(p))throw Error("unexpected "+p);return map.get(p);},same=(x,y)=>S.canonical(x)===S.canonical(y);
 const cold=v6ResolveDeltaGitTree(get,a);ok("cold full recursive tree",cold.status==="FULL"&&calls.length===2);
 calls.length=0;const warm=v6ResolveDeltaGitTree(get,a,cold.tree);ok("same root uses only commit read",warm.status==="ROOT_REUSED"&&calls.length===1&&same(warm.tree,cold.tree));
 calls.length=0;const delta=v6ResolveDeltaGitTree(get,b,cold.tree);ok("only changed directory chain fetched",delta.status==="DELTA"&&delta.changedTreeReads===3&&delta.reusedSubtrees===1&&!calls.includes("/git/trees/"+f)&&!calls.some(x=>x.includes("recursive")));
 ok("delta result exactly matches full recursive tree",same(delta.tree,{sha:j,truncated:false,tree:v6DeltaTreeEntries(next,j,true)})&&delta.changedPaths===3);
 calls.length=0;const fall=v6ResolveDeltaGitTree(get,b,cold.tree,1);ok("bounded delta falls back to complete recursive tree",fall.status==="FULL_FALLBACK"&&same(fall.tree,delta.tree)&&calls.includes("/git/trees/"+j+"?recursive=1"));
 const original=map.get("/git/trees/"+b);map.set("/git/trees/"+b,{...original,truncated:true});ok("truncated delta never accepted",fails(()=>v6ResolveDeltaGitTree(get,b,cold.tree)));map.set("/git/trees/"+b,original);
 ok("orphaned recursive path rejected",fails(()=>v6DeltaTreeEntries(T(c,[file("missing/a.txt",g)]),c,true)));
 const moved=T(b,[file("new.txt",i)]);map.set("/git/trees/"+b,moved);const mv=v6ResolveDeltaGitTree(get,b,cold.tree);ok("removed and added path tracked without assuming rename",mv.changedPaths===4&&mv.tree.tree.some(x=>x.path.endsWith("new.txt"))&&!mv.tree.tree.some(x=>x.path.endsWith("a.txt")));
 const digest=s=>{let h=2166136261;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);},objects=new Map(),heads=new Map();let seq=0;
 const io={digest,head:s=>heads.get(s)||null,setHead:(s,v)=>heads.set(s,v),put:(s,v)=>{if(s!=="v6_byte_audit")throw Error("scope");const k="o"+(++seq);objects.set(k,v);return k;},get:k=>objects.get(k)},pin="a".repeat(64),store=buildV6DeltaGitTreeStore(S,io,"b".repeat(64));
 let prior=store.load(pin,1000,60000);ok("tree store initial publication",store.publish(prior,pin,cold.tree,()=>true).status==="PUBLISHED");
 prior=store.load(pin,2000,60000);ok("tree store roundtrip",same(prior.tree,cold.tree));
 ok("identical tree no new private objects",store.publish(prior,pin,cold.tree,()=>true).status==="UNCHANGED");
 ok("delta tree publishes changed buckets only",store.publish(prior,pin,delta.tree,()=>true).writtenBuckets<16);
 prior=store.load(pin,3000,60000);ok("full refresh expiry not renewed by delta",store.load(pin,61000,60000).tree===null);
 const before=heads.get("v6_byte_audit_delta_git");let n=0;ok("revocation preserves prior tree pointer",store.publish(prior,pin,cold.tree,()=>++n===1).status==="INPUT_CHANGED"&&same(heads.get("v6_byte_audit_delta_git"),before));
 const m=JSON.parse(objects.get(before.ref.id));objects.set(m.shards.find(Boolean).id,"tampered");ok("tampered cached tree blocked",fails(()=>store.load(pin,3000,60000)));
 return out;
}
