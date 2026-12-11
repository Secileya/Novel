/* Private reusable candidate catalog. A cache is never a grant or fresh proof.
 * The caller still loads and rechecks the complete authoritative claim snapshot,
 * fixed controls and Git head, and revalidates measured identity on each readback.
 * Store in the already sealed byte-audit control namespace, not a source folder. */
function v6FreshCatalogPin(S,io,identity,policyPin,head){
 const hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),ref=x=>x&&typeof x.id==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x.id)&&hex(x.sha256);
 if(!identity||!ref(identity.inventory)||typeof identity.epoch!=="string"||!identity.epoch||!identity.artifactPins||!["transfer","placement"].every(k=>identity.artifactPins[k])||!hex(policyPin)||!/^[a-f0-9]{40}$/.test(head||""))throw Error("V6_CATALOG_IDENTITY");
 for(const [k,x] of Object.entries(identity.artifactPins))if(!["transfer","placement","native","evidence","reading","sharedPreservation","sharedNative"].includes(k)||!x||!ref(x.ptr)||!hex(x.seal)||typeof x.scope!=="string"||!x.scope||k==="sharedPreservation"&&x.scope!=="v6_shared_preservation"||k==="sharedNative"&&x.scope!=="v6_shared_native_copy")throw Error("V6_CATALOG_ARTIFACT_PIN");
 return io.digest(S.canonical(["V6_FRESH_CATALOG_V1",identity,policyPin,head]));
}
/* Reuse identity only: full current snapshot and original exact catalog pin
 * remain mandatory for freshness/coverage. Receipts keep exact pointers. */
function v6FreshCatalogReusePin(S,io,identity,policyPin,head,shards){
 // Validate exact identity even though a header-only inventory revision
 // is deliberately ignored in the separate cache identity.
 v6FreshCatalogPin(S,io,identity,policyPin,head);
 if(!Array.isArray(shards)||shards.length!==16||shards.some(x=>typeof x!=="string"||!/^[a-f0-9]{64}$/.test(x)))throw Error("V6_CATALOG_SHARD_IDENTITY");
 return io.digest(S.canonical(["V6_FRESH_CATALOG_SHARD_V1",identity.epoch,shards,identity.artifactPins,policyPin,head]));
}
function v6FreshCatalogFromPlan(plan,jobs){
 if(!plan||plan.authority!=="PRIVATE_SNAPSHOT_DIAGNOSTIC_ONLY"||!Array.isArray(plan.rows)||!Array.isArray(jobs))throw Error("V6_CATALOG_PLAN");
 let metadataRows=plan.rows.length;
 if(plan.projection!==undefined){
  const validCount=x=>Number.isSafeInteger(x)&&x>=0&&x<=200000;
  if(plan.projection!=="BYTE_CANDIDATE_ONLY"||!validCount(plan.metadataRows)||!plan.kinds||!plan.counts||![...Object.values(plan.kinds),...Object.values(plan.counts)].every(validCount)||Object.values(plan.kinds).reduce((a,b)=>a+b,0)!==plan.metadataRows||Object.values(plan.counts).reduce((a,b)=>a+b,0)!==plan.metadataRows||plan.rows.some(r=>!["DRIVE_REPRESENTATION","GIT_PATH"].includes(r.kind))||plan.rows.filter(r=>r.kind==="DRIVE_REPRESENTATION").length!==(plan.kinds.DRIVE_REPRESENTATION||0)||plan.rows.filter(r=>r.kind==="GIT_PATH").length!==(plan.kinds.GIT_PATH||0))throw Error("V6_CATALOG_PROJECTION");
  metadataRows=plan.metadataRows;
 }
 const paths=new Set(jobs.filter(j=>j.kind==="MIRROR").map(j=>j.path)),reports=new Map();
 for(const r of plan.rows)if(r.kind==="GIT_PATH"&&paths.has(r.path)){
  if(reports.has(r.path))throw Error("V6_CATALOG_REPORT_DUPLICATE");
  reports.set(r.path,{driveCount:r.driveCount,driveIds:r.driveIds});
 }
 const approvedRoute=jobs.filter(j=>j.kind==="ROUTE").length,approvedMirror=jobs.length-approvedRoute,routeRows=plan.kinds.DRIVE_REPRESENTATION||0,gitPaths=plan.kinds.GIT_PATH||0;
 if(approvedRoute>routeRows||approvedMirror>gitPaths||reports.size!==approvedMirror)throw Error("V6_CATALOG_DENOMINATOR");
 return {rows:jobs.map(j=>({job:JSON.parse(JSON.stringify(j)),report:j.kind==="MIRROR"?reports.get(j.path):null})),denominators:{routeRows,gitPaths,approvedRoute,approvedMirror,unapprovedRoute:routeRows-approvedRoute,unapprovedGitPaths:gitPaths-approvedMirror,metadataRows}};
}
function buildV6FreshCatalog(S,io,binding){
 const scope="v6_byte_audit_catalog",storage="v6_byte_audit",maxChars=768*1024,maxPages=8,hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),int=x=>Number.isSafeInteger(x)&&x>=0,sha=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x),ref=x=>x&&id(x.id)&&hex(x.sha256)&&Object.keys(x).sort().join(",")==="id,sha256",same=(a,b)=>S.canonical(a)===S.canonical(b);
 function read(r,limit){if(!ref(r))throw Error("V6_CATALOG_REF");const raw=io.get(r.id);if(typeof raw!=="string"||raw.length>limit||io.digest(raw)!==r.sha256)throw Error("V6_CATALOG_DIGEST");return JSON.parse(raw);}
 function put(value,limit){const raw=S.canonical(value);if(raw.length>limit)throw Error("V6_CATALOG_SIZE");const r={id:io.put(storage,raw),sha256:io.digest(raw)};if(!same(read(r,limit),value))throw Error("V6_CATALOG_READBACK");return r;}
 function validHeader(h){return h&&h.schema===1&&h.binding===binding&&hex(h.pin)&&sha(h.gitHead)&&int(h.createdAt)&&ref(h.ref);}
 function validate(c,head){
  const d=c.denominators,keys=["routeRows","gitPaths","approvedRoute","approvedMirror","unapprovedRoute","unapprovedGitPaths","metadataRows"];
  if(!d||Object.keys(d).sort().join(",")!==keys.sort().join(",")||Object.values(d).some(x=>!int(x)||x>200000)||d.approvedRoute+d.unapprovedRoute!==d.routeRows||d.approvedMirror+d.unapprovedGitPaths!==d.gitPaths||!Array.isArray(c.rows)||c.rows.length>100000||c.rows.length!==d.approvedRoute+d.approvedMirror)throw Error("V6_CATALOG_COUNTS");
  const seen=new Set();let routes=0;
  for(const x of c.rows){
   const j=x?.job,r=x?.report;
   if(!j||!hex(j.key)||seen.has(j.key)||!["ROUTE","MIRROR"].includes(j.kind)||![0,1].includes(j.priority)||j.gitHead!==head)throw Error("V6_CATALOG_JOB");
   seen.add(j.key);
   const p=j.kind==="ROUTE"?j.rep?.path:j.path;
   if(typeof p!=="string"||!p.startsWith("小說/")||p.length>1800||p.split("/").some(t=>!t||t==="."||t===".."||t.startsWith("."))||/[\\\u0000-\u001f\u007f]/.test(p))throw Error("V6_CATALOG_PATH");
   if(j.gitEntry&&(!sha(j.gitEntry.sha)||j.gitEntry.path!==p||j.gitEntry.type==="blob"&&!int(j.gitEntry.size)||j.gitEntry.size!==undefined&&j.gitEntry.size!==null&&!int(j.gitEntry.size)))throw Error("V6_CATALOG_GIT_ENTRY");
   if(j.kind==="ROUTE"){
    routes++;
    if(r!==null||!j.source||!id(j.source.id)||typeof j.source.version!=="string"||!["RAW","NATIVE_TEXT","NATIVE_DOCX"].includes(j.rep.key)||j.key!==io.digest(JSON.stringify(["ROUTE",j.source.id,j.rep.key])))throw Error("V6_CATALOG_ROUTE");
   }else if(!r||!int(r.driveCount)||!Array.isArray(r.driveIds)||r.driveIds.length!==Math.min(r.driveCount,20)||new Set(r.driveIds).size!==r.driveIds.length||r.driveIds.some(k=>!id(k))||j.key!==io.digest(JSON.stringify(["MIRROR",p]))||!j.gitEntry||j.gitEntry.type!=="blob"||!["100644","100755"].includes(j.gitEntry.mode))throw Error("V6_CATALOG_MIRROR");
  }
  if(routes!==d.approvedRoute)throw Error("V6_CATALOG_KIND_COUNTS");
  return c;
 }
 function load(pin,head,now,ttl){
  if(!hex(pin)||!sha(head)||!int(now)||!int(ttl)||ttl<60000||ttl>86400000)throw Error("V6_CATALOG_REQUEST");
  const h=io.head(scope);if(!h)return {status:"MISS",previous:null};
  if(!validHeader(h))throw Error("V6_CATALOG_POINTER");
  if(h.pin!==pin||h.gitHead!==head)return {status:"INPUT_CHANGED",previous:h};
  if(now<h.createdAt||now-h.createdAt>=ttl)return {status:"EXPIRED",previous:h};
  const m=read(h.ref,16384);
  if(m.schema!==1||m.binding!==binding||m.pin!==pin||m.gitHead!==head||m.createdAt!==h.createdAt||!int(m.total)||m.total>100000||!Array.isArray(m.pages)||m.pages.length>maxPages||m.pages.length<1||m.pages.some(r=>!ref(r)))throw Error("V6_CATALOG_MANIFEST");
  const rows=[];
  for(let i=0;i<m.pages.length;i++){
   const p=read(m.pages[i],maxChars);
   if(p.schema!==1||p.binding!==binding||p.pin!==pin||p.index!==i||!Array.isArray(p.rows)||rows.length+p.rows.length>m.total)throw Error("V6_CATALOG_PAGE");
   rows.push(...p.rows);
  }
  if(rows.length!==m.total)throw Error("V6_CATALOG_LENGTH");
  return {status:"HIT",previous:h,catalog:validate({rows,denominators:m.denominators},head)};
 }
 function publish(previous,pin,head,now,catalog,guard){
  validate(catalog,head);
  if(!hex(pin)||!sha(head)||!int(now)||previous!==null&&!validHeader(previous))throw Error("V6_CATALOG_PUBLISH");
  const pages=[];let current=[],chars=512;
  for(const row of catalog.rows){
   const n=S.canonical(row).length+1;
   if(n+512>maxChars)return {status:"BYPASS_CAPACITY"};
   if(chars+n>maxChars){pages.push(current);current=[];chars=512;}
   if(pages.length>=maxPages)return {status:"BYPASS_CAPACITY"};
   current.push(row);chars+=n;
  }
  pages.push(current);
  if(pages.length>maxPages)return {status:"BYPASS_CAPACITY"};
  if(guard()!==true||!same(io.head(scope),previous))return {status:"CATALOG_INPUT_CHANGED"};
  const refs=pages.map((rows,index)=>put({schema:1,binding,pin,index,rows},maxChars));
  const m={schema:1,binding,pin,gitHead:head,createdAt:now,total:catalog.rows.length,pages:refs,denominators:catalog.denominators};
  const r=put(m,16384);
  if(guard()!==true||!same(io.head(scope),previous))return {status:"CATALOG_INPUT_CHANGED"};
  const h={schema:1,binding,pin,gitHead:head,createdAt:now,ref:r};
  io.setHead(scope,h);
  if(!same(io.head(scope),h))throw Error("V6_CATALOG_POINTER_READBACK");
  return {status:"BUILT",pages:pages.length};
 }
 return {load,publish};
}
function testV6FreshCatalog(S){
 const out=[],ok=(n,x)=>{if(!x)throw Error(n);out.push(n)},fails=f=>{try{f();return false}catch(e){return true}},digest=s=>{let h=2166136261;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);},objects=new Map(),heads=new Map();let seq=0,reads=0,writes=0;
 const io={digest,head:k=>heads.get(k)||null,setHead:(k,v)=>heads.set(k,v),put:(k,v)=>{if(k!=="v6_byte_audit")throw Error("scope");writes++;const id="o"+(++seq);objects.set(id,v);return id;},get:k=>{reads++;return objects.get(k);}},binding="a".repeat(64),head="b".repeat(40),policy="c".repeat(64),ref={id:"manifest",sha256:"d".repeat(64)},identity={inventory:ref,artifactPins:{transfer:{scope:"v6_transfer_journal",seal:policy,ptr:ref},placement:{scope:"v6_placement_intents",seal:policy,ptr:ref}},epoch:"epoch"},pin=v6FreshCatalogPin(S,io,identity,policy,head),path="小說/作品/章.txt",job={kind:"MIRROR",key:digest(JSON.stringify(["MIRROR",path])),path,mime:"text/plain",priority:0,gitEntry:{path,type:"blob",mode:"100644",sha:"e".repeat(40),size:3},gitHead:head},route={kind:"ROUTE",key:digest(JSON.stringify(["ROUTE","doc","RAW"])),source:{id:"doc",version:"1"},rep:{key:"RAW",path},priority:0,gitEntry:job.gitEntry,gitHead:head},plan={authority:"PRIVATE_SNAPSHOT_DIAGNOSTIC_ONLY",rows:[{kind:"GIT_PATH",path,driveCount:1,driveIds:["copy"]},{kind:"DRIVE_REPRESENTATION"}],kinds:{GIT_PATH:1,DRIVE_REPRESENTATION:1}},c=v6FreshCatalogFromPlan(plan,[job,route]),cache=buildV6FreshCatalog(S,io,binding);
 ok("cold catalog missing",cache.load(pin,head,0,60000).status==="MISS");
 ok("publish bounded immutable catalog",cache.publish(null,pin,head,0,c,()=>true).status==="BUILT"&&writes===2);
 const warm=cache.load(pin,head,1000,60000);
 ok("warm catalog reconstructs exact approved job and mirror identity rows",S.canonical(warm.catalog)===S.canonical(c)&&warm.status==="HIT");
 let fetches=0,plans=0;const resolve=(p,t)=>{const x=cache.load(p,head,t,60000);if(x.status==="HIT")return x.catalog;fetches++;plans++;return c;};
 reads=0;for(let i=1;i<=20;i++)resolve(pin,i);ok("twenty unchanged iterations skip all tree fetches and plan recomputations",fetches===0&&plans===0&&reads===40);
 ok("head change invalidates cache",cache.load(pin,"f".repeat(40),1,60000).status==="INPUT_CHANGED");
 ok("policy change invalidates cache",cache.load(v6FreshCatalogPin(S,io,identity,"f".repeat(64),head),head,1,60000).status==="INPUT_CHANGED");
 ok("inventory pointer changes invalidate cache",cache.load(v6FreshCatalogPin(S,io,{...identity,inventory:{...ref,sha256:"f".repeat(64)}},policy,head),head,1,60000).status==="INPUT_CHANGED");
 ok("artifact receipt pointer changes invalidate cache",cache.load(v6FreshCatalogPin(S,io,{...identity,artifactPins:{...identity.artifactPins,transfer:{...identity.artifactPins.transfer,ptr:{...ref,id:"new"}}}},policy,head),head,1,60000).status==="INPUT_CHANGED");
 ok("periodic full rebuild deadline and clock rollback",cache.load(pin,head,60000,60000).status==="EXPIRED"&&cache.load(pin,head,59999,60000).status==="HIT");
 const old=warm.previous;let calls=0;ok("lost authority after cache write preserves old pointer",cache.publish(old,pin,head,60000,c,()=>++calls===1).status==="CATALOG_INPUT_CHANGED"&&heads.get("v6_byte_audit_catalog").ref.id===old.ref.id);
 ok("CAS rejects stale pointer",cache.publish(null,pin,head,60000,c,()=>true).status==="CATALOG_INPUT_CHANGED");
 ok("duplicate job refused",fails(()=>cache.publish(old,pin,head,1,{...c,rows:[c.rows[0],c.rows[0]]},()=>true)));
 ok("wrong source hash rejected",fails(()=>cache.publish(old,pin,head,1,{...c,rows:[c.rows[0],{...c.rows[1],job:{...route,key:job.key.slice(0,-1)+"0"}}]},()=>true)));
 ok("missing or malformed report refused",fails(()=>cache.publish(old,pin,head,1,{...c,rows:[{...c.rows[0],report:{driveCount:2,driveIds:["copy"]}},c.rows[1]]},()=>true)));
 ok("oversize row safely bypassed without pointer mutation",cache.publish(old,pin,head,1,{...c,rows:[{...c.rows[0],job:{...job,extra:"x".repeat(768*1024)}},c.rows[1]]},()=>true).status==="BYPASS_CAPACITY"&&heads.get("v6_byte_audit_catalog").ref.id===old.ref.id);
 ok("unsupported route Git tree remains a diagnostic rather than blocking the cache",cache.publish(old,pin,head,1,{...c,rows:[c.rows[0],{...c.rows[1],job:{...route,gitEntry:{path,type:"tree",mode:"040000",sha:"e".repeat(40)}}}]},()=>true).status==="BUILT");
 const m=JSON.parse(objects.get(heads.get("v6_byte_audit_catalog").ref.id));objects.set(m.pages[0].id,"tampered");ok("tampered cache payload fails closed",fails(()=>cache.load(pin,head,1,60000)));
 ok("missing required authoritative identity rejected",fails(()=>v6FreshCatalogPin(S,io,{...identity,artifactPins:{}},policy,head)));
 const sharedPin={scope:"v6_shared_preservation",seal:policy,ptr:ref},sharedIdentity={...identity,artifactPins:{...identity.artifactPins,sharedPreservation:sharedPin}},sp=v6FreshCatalogPin(S,io,sharedIdentity,policy,head);
 ok("shared preservation activation invalidates ordinary catalog identity",sp!==pin);
 ok("shared receipt pointer changes invalidate exact and shard-reuse catalog pins",v6FreshCatalogPin(S,io,{...sharedIdentity,artifactPins:{...sharedIdentity.artifactPins,sharedPreservation:{...sharedPin,ptr:{...ref,id:"shared_new"}}}},policy,head)!==sp&&v6FreshCatalogReusePin(S,io,sharedIdentity,policy,head,Array(16).fill(policy))!==v6FreshCatalogReusePin(S,io,identity,policy,head,Array(16).fill(policy)));
 ok("shared preservation pin cannot impersonate ordinary transfer namespace",fails(()=>v6FreshCatalogPin(S,io,{...sharedIdentity,artifactPins:{...sharedIdentity.artifactPins,sharedPreservation:{...sharedPin,scope:"v6_transfer_journal"}}},policy,head)));

 const shards=Array(16).fill("a".repeat(64)),reuse=v6FreshCatalogReusePin(S,io,identity,policy,head,shards),headerOnly={...identity,inventory:{id:"new_manifest",sha256:"f".repeat(64)}};
 ok("header-only inventory update changes exact coverage pin but not cache reuse identity",v6FreshCatalogPin(S,io,headerOnly,policy,head)!==pin&&v6FreshCatalogReusePin(S,io,headerOnly,policy,head,shards)===reuse);
 const changed=[...shards];changed[7]="b".repeat(64);
 ok("any changed inventory shard changes cache reuse identity",v6FreshCatalogReusePin(S,io,identity,policy,head,changed)!==reuse);
 ok("artifact pointer and policy and Git and epoch independently change reuse identity",v6FreshCatalogReusePin(S,io,{...identity,artifactPins:{...identity.artifactPins,transfer:{...identity.artifactPins.transfer,ptr:{...ref,id:"new"}}}},policy,head,shards)!==reuse&&v6FreshCatalogReusePin(S,io,identity,"f".repeat(64),head,shards)!==reuse&&v6FreshCatalogReusePin(S,io,identity,policy,"f".repeat(40),shards)!==reuse&&v6FreshCatalogReusePin(S,io,{...identity,epoch:"next"},policy,head,shards)!==reuse);
 ok("missing or malformed shard identity rejected",fails(()=>v6FreshCatalogReusePin(S,io,identity,policy,head,[]))&&fails(()=>v6FreshCatalogReusePin(S,io,identity,policy,head,Array(16).fill("bad"))));
 const current=heads.get("v6_byte_audit_catalog");ok("new identity can publish cache without reading invalid old generation",cache.publish(current,reuse,head,1000,c,()=>true).status==="BUILT");
 reads=0;let rebuilt=0;for(let i=0;i<20;i++){const ident={...identity,inventory:{id:"revision"+i,sha256:digest("revision"+i)}};if(cache.load(v6FreshCatalogReusePin(S,io,ident,policy,head,shards),head,1001+i,60000).status!=="HIT")rebuilt++;}
 ok("20 header-only revisions reuse fixed catalog, no new plan or tree needed",rebuilt===0&&reads===40);
 ok("header-only reuse cannot extend expiry or survive shard change",cache.load(reuse,head,61000,60000).status==="EXPIRED"&&cache.load(v6FreshCatalogReusePin(S,io,identity,policy,head,changed),head,2000,60000).status==="INPUT_CHANGED");
 const projection={...plan,projection:"BYTE_CANDIDATE_ONLY",metadataRows:7,counts:{A:2,B:5},kinds:{...plan.kinds,OTHER:5}};
 ok("projection preserves complete denominator despite omitted rows",v6FreshCatalogFromPlan(projection,[job,route]).denominators.metadataRows===7);
 ok("projection mismatched kind or status count rejected",fails(()=>v6FreshCatalogFromPlan({...projection,metadataRows:6},[job,route]))&&fails(()=>v6FreshCatalogFromPlan({...projection,counts:{A:2}},[job,route])));
 ok("projection omitted candidate row and extraneous kind rejected",fails(()=>v6FreshCatalogFromPlan({...projection,rows:[plan.rows[0]]},[job,route]))&&fails(()=>v6FreshCatalogFromPlan({...projection,rows:[...plan.rows,{kind:"OTHER"}]},[job,route])));
 return out;
}
