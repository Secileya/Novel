/* Incremental pure route/format resolution. The complete current claim graph
 * and global collisions are always rebuilt. No cached authority or bytes. */
function v6DeltaRoutePolicyPin(S,io,snapshot,policyPin){
 if(!snapshot?.catalogIdentity||!snapshot.ledger||typeof snapshot.ledger.epoch!=="string"||!/^[a-f0-9]{64}$/.test(policyPin||""))throw Error("V6_DELTA_POLICY");
 return io.digest(S.canonical(["V6_DELTA_ROUTE_V1",policyPin,snapshot.ledger.epoch,snapshot.catalogIdentity.artifactPins,snapshot.binding]));
}
/* Conservative closure over current parent edges. Deleted/missing parents
 * are keys too; a newly present ancestor invalidates its dependent sources.
 * Affected includes every changed ID and every current descendant. */
function v6DeltaAffectedIds(rows,diff,maxIds){
 if(!diff||diff.status!=="DELTA"||!Array.isArray(diff.changedIds)||!Number.isSafeInteger(maxIds)||maxIds<1)return null;
 const affected=new Set(diff.changedIds);
 if(affected.size>maxIds)return null;
 if(!affected.size)return affected;
 const children=new Map();
 for(const [id,r] of Object.entries(rows)){
  if(!r||r.id!==id||!Array.isArray(r.parents))return null;
  for(const parent of r.parents){if(typeof parent!=="string")return null;if(!children.has(parent))children.set(parent,[]);children.get(parent).push(id);}
 }
 const queue=[...affected];
 for(let i=0;i<queue.length;i++)for(const child of children.get(queue[i])||[]){if(affected.has(child))continue;affected.add(child);if(affected.size>maxIds)return null;queue.push(child);}
 return affected;
}
function createV6DeltaRouteMemo(S,io,core,format,routes,prior={},affected=null,cacheCandidates=false){
 core.validate(routes);
 const same=(a,b)=>S.canonical(a)===S.canonical(b),clean=x=>JSON.parse(JSON.stringify(x)),hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),validId=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k),next=Object.create(null),metaMemo=new WeakMap(),folderMaps=new WeakMap(),stats={routeComputed:0,routeReused:0,formatComputed:0,formatReused:0,uncacheable:0,shardReused:0,candidateReused:0,candidateComputed:0};
 // Callers supply immutable rows from a single verified snapshot.
 function metaKey(m){
  if(!m||typeof m!=="object"||!validId(m.id))return null;
  if(!metaMemo.has(m))metaMemo.set(m,io.digest(S.canonical(clean(m))));
  return metaMemo.get(m);
 }
 function lineage(m,folders){
  if(!folders||typeof folders!=="object"||own(folders,m.id)||!Array.isArray(m.parents)||m.parents.length!==1||!validId(m.parents[0]))return null;
  let memo=folderMaps.get(folders);if(!memo){memo=new Map();folderMaps.set(folders,memo);}
  const root=m.parents[0];if(memo.has(root))return memo.get(root);
  const chain=[],seen=new Set([m.id]);let p=root;
  while(true){
   if(!validId(p)||seen.has(p)||seen.size>=128){memo.set(root,null);return null;}
   seen.add(p);
   if(!own(folders,p)){chain.push([p,null]);break;}
   const f=folders[p],k=metaKey(f);
   if(!k||f.id!==p||!Array.isArray(f.parents)||f.parents.length!==1){memo.set(root,null);return null;}
   chain.push([p,k]);p=f.parents[0];
  }
  const value=io.digest(S.canonical(chain));memo.set(root,value);return value;
 }
 function resolve(table,m,folders){
  if(table!==routes){stats.uncacheable++;return core.resolve(table,m,folders);}
  // The shard diff is bound to the exact prior inventory of this memo.
  // It covers all current descendants; never use it for an unknown prior row.
  if(affected instanceof Set&&m&&validId(m.id)&&!affected.has(m.id)&&own(prior,m.id)){
   if(next[m.id])return next[m.id].route;
   const old=prior[m.id];
   if(old&&hex(old.metaKey)&&hex(old.ancestorKey)&&hex(old.key)){
    next[m.id]=clean(old);delete next[m.id].candidates;metaMemo.set(m,old.metaKey);stats.routeReused++;stats.shardReused++;return next[m.id].route;
   }
  }
  const mk=metaKey(m),ak=mk&&lineage(m,folders);
  if(!hex(mk)||!hex(ak)){stats.uncacheable++;return core.resolve(table,m,folders);}
  const key=io.digest(S.canonical([mk,ak])),id=m.id,current=next[id];
  if(current&&current.key===key)return current.route;
  const old=own(prior,id)?prior[id]:null;
  if(old&&old.key===key&&old.metaKey===mk&&old.ancestorKey===ak){
   next[id]=clean(old);delete next[id].candidates;stats.routeReused++;return next[id].route;
  }
  const route=core.resolve(table,m,folders);stats.routeComputed++;
  next[id]={id,key,metaKey:mk,ancestorKey:ak,route:clean(route),format:null};
  return next[id].route;
 }
 const planned=new Set();
 function plan(m,route){
  const row=m&&next[m.id],mk=metaKey(m);
  if(!row||row.metaKey!==mk||!same(row.route,route)){stats.uncacheable++;return format.plan(m,route);}
  if(row.format!==null){
   if(!planned.has(row.id)){stats.formatReused++;planned.add(row.id);}return row.format;
  }
  row.format=clean(format.plan(m,route));stats.formatComputed++;planned.add(row.id);return row.format;
 }
 function rememberCandidate(g,job){
  if(!cacheCandidates)return;
  const row=next[g.sourceId];if(!row)return;
  if(!row.candidates)row.candidates=Object.create(null);
  row.candidates[g.representation]={g:clean(g),job:clean(job)};
 }
 function reuseCandidate(g,r,report,gitEntry,stage){
  if(!cacheCandidates||!(affected instanceof Set)||affected.has(r.id)||!next[r.id])return null;
  const row=next[r.id],old=prior[r.id]?.candidates?.[g.representation],j=old?.job;
  if(!old||!old.g||!j||Object.keys(j).sort().join(",")!=="gitEntry,key,kind,priority,rep,source,stage"||!same(old.g,g))return null;
  const rep=row.format?.representations?.find(x=>x.key===g.representation&&x.path===report.path&&x.mime===report.expectedMime);
  const src={id:r.id,version:r.version,name:r.name,mime:r.mime,parents:r.parents,size:r.originMeta.size??null};
  const priority=report.status==="ROUTE_RECEIPT_METADATA_MATCH"&&report.stageStatus==="STAGE_RECEIPT_METADATA_MATCH"?1:0;
  if(!rep||j.kind!=="ROUTE"||j.key!==JSON.stringify(["ROUTE",r.id,rep.key])||!same(j.rep,rep)||!same(j.source,src)||!same(j.stage,stage)||!same(j.gitEntry,gitEntry)||j.priority!==priority)return null;
  const job=clean(j);rememberCandidate(g,job);stats.candidateReused++;return job;
 }
 function computedCandidate(g,job){if(cacheCandidates){stats.candidateComputed++;rememberCandidate(g,job);}}
 return {core:{...core,resolve},format:{...format,plan},rows:()=>next,stats,reuseCandidate,computedCandidate};
}
function buildV6DeltaRouteStore(S,io,binding){
 const scope="v6_byte_audit_delta_routes",storage="v6_byte_audit",N=16,MAX=768*1024,hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),int=x=>Number.isSafeInteger(x)&&x>=0,ref=x=>x&&id(x.id)&&hex(x.sha256)&&Object.keys(x).sort().join(",")==="id,sha256",same=(a,b)=>S.canonical(a)===S.canonical(b);
 const bucket=k=>{let h=2166136261;for(const c of k)h=Math.imul(h^c.charCodeAt(0),16777619);return (h>>>0)%N;};
 function read(r,limit){if(!ref(r))throw Error("V6_DELTA_REF");const raw=io.get(r.id);if(typeof raw!=="string"||raw.length>limit||io.digest(raw)!==r.sha256)throw Error("V6_DELTA_DIGEST");return JSON.parse(raw);}
 function put(value,limit,old=null){const raw=S.canonical(value);if(raw.length>limit)throw Error("V6_DELTA_LIMIT");const sha256=io.digest(raw);if(old&&old.sha256===sha256)return old;const r={id:io.put(storage,raw),sha256};if(!same(read(r,limit),value))throw Error("V6_DELTA_READBACK");return r;}
 function validateRow(k,r,i){if(!id(k)||bucket(k)!==i||!r||r.id!==k||!hex(r.key)||!hex(r.metaKey)||!hex(r.ancestorKey)||!r.route||typeof r.route.status!=="string"||r.format!==null&&(!r.format||typeof r.format.status!=="string"))throw Error("V6_DELTA_ROW");}
 function load(pin,now,ttl){
  if(!hex(pin)||!int(now)||!int(ttl)||ttl<60000||ttl>86400000)throw Error("V6_DELTA_REQUEST");
  const h=io.head(scope),empty={rows:Object.create(null),shards:Array(N).fill(null),createdAt:now};
  if(!h)return {...empty,status:"MISS",previous:null};
  if(h.schema!==1||h.binding!==binding||!hex(h.pin)||!int(h.createdAt)||!ref(h.ref))throw Error("V6_DELTA_POINTER");
  if(h.pin!==pin)return {...empty,status:"POLICY_CHANGED",previous:h};
  if(now<h.createdAt||now-h.createdAt>=ttl)return {...empty,status:"EXPIRED",previous:h};
  const m=read(h.ref,16384);
  if(m.schema!==1||m.binding!==binding||m.pin!==pin||m.createdAt!==h.createdAt||!int(m.count)||m.count>200000||!Array.isArray(m.shards)||m.shards.length!==N||m.shards.some(x=>x!==null&&!ref(x)))throw Error("V6_DELTA_MANIFEST");
  const rows=Object.create(null);
  for(let i=0;i<N;i++){if(!m.shards[i])continue;const p=read(m.shards[i],MAX);if(p.schema!==1||p.binding!==binding||p.pin!==pin||p.bucket!==i||!p.rows||typeof p.rows!=="object"||Array.isArray(p.rows))throw Error("V6_DELTA_SHARD");for(const [k,r] of Object.entries(p.rows)){validateRow(k,r,i);if(rows[k])throw Error("V6_DELTA_DUPLICATE");rows[k]=r;}}
  if(Object.keys(rows).length!==m.count||m.inventory!==undefined&&m.inventory!==null&&!ref(m.inventory))throw Error("V6_DELTA_COUNT");
  return {status:"REUSE",previous:h,rows,shards:m.shards,createdAt:m.createdAt,inventory:m.inventory===undefined?null:m.inventory};
 }
 function publish(prior,pin,rows,guard,inventory=null){
  if(inventory!==null&&!ref(inventory))throw Error("V6_DELTA_INVENTORY_REF");
  if(!prior||!hex(pin)||!int(prior.createdAt)||!Array.isArray(prior.shards)||prior.shards.length!==N||!rows||Object.keys(rows).length>200000)throw Error("V6_DELTA_PUBLISH");
  const buckets=Array.from({length:N},()=>Object.create(null));
  for(const [k,r] of Object.entries(rows)){const i=bucket(k);validateRow(k,r,i);buckets[i][k]=r;}
  const pages=buckets.map((rows,i)=>Object.keys(rows).length?{schema:1,binding,pin,bucket:i,rows}:null);
  // The optional positive-candidate cache must never crowd out the smaller
  // pure route cache. Prune only oversize buckets, preserving other buckets.
  let candidateOmittedBuckets=0,candidateOmittedRows=0;
  for(const page of pages){
   if(!page||S.canonical(page).length<=MAX)continue;
   let removed=0;
   for(const [id,row] of Object.entries(page.rows))if(row.candidates!==undefined){
    const copy={...row};delete copy.candidates;page.rows[id]=copy;removed++;
   }
   if(removed){candidateOmittedBuckets++;candidateOmittedRows+=removed;}
   if(S.canonical(page).length>MAX)return {status:"BYPASS_CAPACITY",writtenBuckets:0,candidateOmittedBuckets,candidateOmittedRows};
  }
  if(!guard()||!same(io.head(scope),prior.previous))return {status:"INPUT_CHANGED",writtenBuckets:0};
  let changed=0;const shards=pages.map((p,i)=>{const old=prior.shards[i];if(!p){if(old)changed++;return null;}const r=put(p,MAX,old);if(!old||r.id!==old.id)changed++;return r;});
  if(prior.status==="REUSE"&&!changed&&(inventory===null||prior.inventory))return {status:candidateOmittedBuckets?"UNCHANGED_CANDIDATES_PRUNED":"UNCHANGED",writtenBuckets:0,candidateOmittedBuckets,candidateOmittedRows};
  const m={schema:1,binding,pin,createdAt:prior.createdAt,count:Object.keys(rows).length,shards,...(inventory?{inventory}:{})},r=put(m,16384);
  if(!guard()||!same(io.head(scope),prior.previous))return {status:"INPUT_CHANGED",writtenBuckets:changed};
  const h={schema:1,binding,pin,createdAt:prior.createdAt,ref:r};io.setHead(scope,h);if(!same(io.head(scope),h))throw Error("V6_DELTA_POINTER_READBACK");
  return {status:candidateOmittedBuckets?"PUBLISHED_CANDIDATES_PRUNED":"PUBLISHED",writtenBuckets:changed,candidateOmittedBuckets,candidateOmittedRows};
 }
 return {load,publish};
}
function testV6DeltaRouteMemo(S,makeCore,makeFormat){
 const out=[],ok=(n,x)=>{if(!x)throw Error(n);out.push(n)},fails=f=>{try{f();return false}catch(e){return true}},digest=s=>{let h=2166136261;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);},io={digest},core=makeCore(),format=makeFormat(),folder=(id,name,parent)=>({id,name,mime:"application/vnd.google-apps.folder",version:"1",parents:[parent],epoch:"e",originMeta:{ownedByMe:true,shared:false,trashed:false,tags:{}}}),source=(id,name,parent="src",version="1",mime="text/plain")=>({id,name,mime,version,parents:[parent],epoch:"e",originMeta:{ownedByMe:true,shared:false,trashed:false,tags:{}}});
 const rule={key:"r",kind:"folder",sourceId:"src",parentId:"root",sourceName:"Gemini",destination:"小說/Test/01_章節/GEMINI_120章起",layout:"chapter",format:"auto",reviewed:true,projectId:"p",lineId:"l",edition:"parallel",firstChapter:120};
 const table={schema:1,revision:1,rules:[rule,{...rule,key:"plain",sourceId:"plain",sourceName:"設定",destination:"小說/Other/設定",layout:"plain",projectId:"p2",lineId:"l2",descendants:"preserve"}]},binding={rootId:"root",mirrorId:"mirror",anchor:[{id:"mirror",name:"小說"}]},rows={mirror:folder("mirror","小說","root"),src:folder("src","Gemini","root"),plain:folder("plain","設定","root"),sub:folder("sub","子","plain"),a:source("a","121_甲.txt"),b:source("b","122_乙.txt"),c:source("c","原稿","sub","1","application/vnd.google-apps.document")};
 delete table.rules[1].firstChapter;
 const clone=x=>JSON.parse(JSON.stringify(x)),same=(a,b)=>S.canonical(a)===S.canonical(b),ledger=r=>({scope:"user",phase:"LIVE",complete:true,epoch:"e",revision:1,rows:r});
 const run=(r,prior={})=>{const memo=createV6DeltaRouteMemo(S,io,core,format,table,prior),index=buildV6ClaimIndex(memo.core,memo.format,ledger(r),table,binding,null),full=buildV6ClaimIndex(core,format,ledger(r),table,binding,null);for(const k of Object.keys(r)){const a=index.source(k),b=full.source(k);if(!same(a,b))throw Error("delta source differs "+k);for(const rep of a?.plan?.representations||[]){const x={path:rep.path,sourceId:k,sourceVersion:a.meta.version,representation:rep.key,mime:rep.mime};if(!same(index.claim(rep.path,x),full.claim(rep.path,x)))throw Error("delta claim differs "+k);}}if(!same(index.reviews,full.reviews))throw Error("delta reviews differ");return {memo,index};};
 let initial=run(rows);ok("cold claims match independent full build",initial.memo.stats.routeComputed===3&&initial.memo.stats.formatComputed===3);
 let warm=run(clone(rows),initial.memo.rows());ok("unchanged snapshot reuses every pure route and format",warm.memo.stats.routeComputed===0&&warm.memo.stats.routeReused===3&&warm.memo.stats.formatReused===3);
 let changed=clone(rows);changed.a.version="2";let x=run(changed,warm.memo.rows());ok("one changed file recomputes one route and one format",x.memo.stats.routeComputed===1&&x.memo.stats.formatComputed===1&&x.memo.stats.routeReused===2);
 changed=clone(rows);changed.sub.name="重新命名";x=run(changed,warm.memo.rows());ok("ancestor rename invalidates only its descendants",x.memo.stats.routeComputed===1&&x.index.source("c").plan.representations[0].path.includes("重新命名"));
 changed=clone(rows);changed.a.name="122_新名.txt";x=run(changed,warm.memo.rows());const b=x.index.source("b"),rep=b.plan.representations[0],claim={path:rep.path,sourceId:"b",sourceVersion:"1",representation:rep.key,mime:rep.mime};ok("changed chapter can invalidate reused peer claim",x.memo.stats.routeComputed===1&&x.index.claim(rep.path,claim).conflict===true);
 changed=clone(rows);changed.a.parents=["mirror"];x=run(changed,warm.memo.rows());ok("move to mirror never keeps old source claim",x.index.source("a")===null);
 changed=clone(rows);changed.a.originMeta.shared=true;x=run(changed,warm.memo.rows());ok("permission metadata invalidates pure cache entry",x.memo.stats.routeComputed===1);
 changed=clone(rows);changed.a.originMeta.tags={novelV6Writer:"writer"};x=run(changed,warm.memo.rows());ok("managed artifact change not reused as source",x.index.source("a")===null);
 changed=clone(rows);delete changed.a;x=run(changed,warm.memo.rows());ok("deleted source drops cached row",!x.memo.rows().a&&x.index.source("a")===null);
 changed=clone(rows);changed.a.status="UNAVAILABLE_KEEP_HISTORY";x=run(changed,warm.memo.rows());ok("unavailable source has no live cache entry",!x.memo.rows().a);
 changed=clone(rows);changed.sub.parents=["sub"];x=run(changed,warm.memo.rows());ok("cyclic ancestor bypasses cache",x.memo.stats.uncacheable>0&&x.index.source("c")===null);
 changed=clone(rows);changed.a.name="無章號.txt";x=run(changed,warm.memo.rows());ok("unresolved route can block previously valid reused peer",x.index.claim(rep.path,claim)===null);
 const snap={ledger:ledger(rows),binding,catalogIdentity:{artifactPins:{transfer:{ptr:"a"}}}},pin="a".repeat(64);ok("artifact state and policy changes invalidate memo generation",v6DeltaRoutePolicyPin(S,io,snap,pin)!==v6DeltaRoutePolicyPin(S,io,{...snap,catalogIdentity:{artifactPins:{transfer:{ptr:"b"}}}},pin)&&v6DeltaRoutePolicyPin(S,io,snap,pin)!==v6DeltaRoutePolicyPin(S,io,snap,"b".repeat(64)));
 const objects=new Map(),heads=new Map();let seq=0;Object.assign(io,{put:(s,v)=>{if(s!=="v6_byte_audit")throw Error("scope");const k="o"+(++seq);objects.set(k,v);return k;},get:k=>objects.get(k),head:k=>heads.get(k)||null,setHead:(k,v)=>heads.set(k,v)});
 const store=buildV6DeltaRouteStore(S,io,"f".repeat(64)),cold=store.load(pin,1000,60000);ok("cold private memo persisted",store.publish(cold,pin,warm.memo.rows(),()=>true).status==="PUBLISHED");
 let p=store.load(pin,2000,60000);ok("sealed memo round trip",same(p.rows,warm.memo.rows()));
 x=run({...rows,a:{...rows.a,version:"2"}},p.rows);const updated=store.publish(p,pin,x.memo.rows(),()=>true);ok("one file changes one immutable bucket",updated.status==="PUBLISHED"&&updated.writtenBuckets===1);
 p=store.load(pin,3000,60000);ok("unchanged memo avoids all writes",store.publish(p,pin,p.rows,()=>true).status==="UNCHANGED");
 ok("expiry not extended by incremental publication",store.load(pin,61000,60000).status==="EXPIRED"&&store.load("b".repeat(64),3000,60000).status==="POLICY_CHANGED");
 const before=heads.get("v6_byte_audit_delta_routes");let calls=0;ok("revocation preserves prior pointer",store.publish(p,pin,warm.memo.rows(),()=>++calls===1).status==="INPUT_CHANGED"&&same(heads.get("v6_byte_audit_delta_routes"),before));
 const m=JSON.parse(objects.get(before.ref.id)),first=m.shards.find(Boolean);objects.set(first.id,"tampered");ok("tampered dependency bucket rejected",fails(()=>store.load(pin,3000,60000)));
 return out;
}

function testV6ShardInventoryDelta(S){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},fails=f=>{try{f();return false}catch(e){return true}},digest=s=>{let h=2166136261;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);},objects=new Map(),heads=new Map(),reads=[];
 let seq=0;const io={digest,head:k=>heads.get(k)||null,setHead:(k,v)=>heads.set(k,v),put:(scope,raw)=>{const id="o"+(++seq);objects.set(id,raw);return id;},get:k=>{reads.push(k);return objects.get(k);},lock:f=>f()};
 const store=S.build(io,"inventory_user"),row=(id,parent="src",version="1")=>({id,parents:[parent],version,epoch:"e"}),rows={src:row("src","root"),sub:row("sub","src"),a:row("a","sub"),b:row("b","src"),other:row("other","root")};
 const state=(revision,r,epoch="e")=>({schema:1,scope:"inventory_user",revision,epoch,phase:"LIVE",complete:true,rows:r,receipts:{}});
 const same=(a,b)=>S.canonical(a)===S.canonical(b);
 store.transaction(null,()=>state(0,rows));const base=store.load();
 store.transaction(0,()=>state(1,{...rows,a:row("a","sub","2")}));let now=store.load();reads.length=0;
 let d=store.diffRows(base.ptr,now,4,100);
 ok("one changed shard reads only old manifest and changed shard",d.status==="DELTA"&&d.changedBuckets===1&&same(d.changedIds,["a"])&&reads.length===2);
 ok("same manifest requires no prior object read",(()=>{reads.length=0;const x=store.diffRows(now.ptr,now,4,100);return x.status==="DELTA"&&x.changedIds.length===0&&reads.length===0;})());
 store.transaction(1,()=>({...state(2,now.state.rows),changeCursor:"later"}));let header=store.load();reads.length=0;
 d=store.diffRows(now.ptr,header,4,100);ok("header-only cursor advancement reads no previous shards",d.status==="DELTA"&&d.changedBuckets===0&&reads.length===1);
 let next={...header.state.rows,sub:row("sub","other","2"),newdoc:row("newdoc","sub")};delete next.b;
 store.transaction(2,()=>state(3,next));let moved=store.load();
 d=store.diffRows(header.ptr,moved,16,100);ok("addition removal and folder move all identified",d.status==="DELTA"&&same(d.changedIds,["b","newdoc","sub"]));
 let affected=v6DeltaAffectedIds(moved.state.rows,d,100);ok("changed folder transitively reaches unchanged descendants only",affected.has("a")&&affected.has("newdoc")&&affected.has("b")&&!affected.has("other")&&!affected.has("src"));
 ok("closure size cap falls back",v6DeltaAffectedIds(moved.state.rows,d,2)===null);
 ok("changed ID cap falls back",store.diffRows(header.ptr,moved,16,1).status==="FULL_REQUIRED");
 ok("changed bucket cap falls back when exceeded",d.changedBuckets>1&&store.diffRows(header.ptr,moved,1,100).status==="FULL_REQUIRED");
 ok("unavailable older manifest falls back",store.diffRows({id:"missing",sha256:"a".repeat(64)},moved,16,100).status==="FULL_REQUIRED");
 ok("stale current pointer rejected",fails(()=>store.diffRows(base.ptr,now,16,100)));
 const bad=moved.manifest.shards.find((r,i)=>r.sha256!==header.manifest.shards[i].sha256);
 const old=header.manifest.shards.find((r,i)=>r.sha256!==moved.manifest.shards[i].sha256),oldRaw=objects.get(old.id);
 objects.set(old.id,"tampered");ok("corrupt older changed shard cannot support reuse",store.diffRows(header.ptr,moved,16,100).status==="FULL_REQUIRED");objects.set(old.id,oldRaw);
 const missing={a:row("a","missing"),b:row("b","a")};
 affected=v6DeltaAffectedIds(missing,{status:"DELTA",changedIds:["missing"]},100);ok("missing or restored parent reaches all dependent descendants",affected.has("a")&&affected.has("b"));
 affected=v6DeltaAffectedIds({a:row("a","b"),b:row("b","a")},{status:"DELTA",changedIds:["a"]},100);ok("cycle closure terminates without dropping members",affected.size===2);
 ok("malformed dependency graph conservatively falls back",v6DeltaAffectedIds({a:{id:"a"}},{status:"DELTA",changedIds:["x"]},100)===null);
 store.transaction(3,()=>state(4,moved.state.rows,"new_epoch"));let newer=store.load();ok("epoch change forces full fallback",store.diffRows(moved.ptr,newer,16,100).status==="FULL_REQUIRED");
 ok("stored old state immutable",same(base.state.rows,rows)&&!!bad);
 reads.length=0;const pinned=store.loadHeader(),pinnedFull=store.loadFromHeader(pinned);
 ok("pinned header full read saves exactly one manifest read and checks all sixteen shards",reads.length===17&&same(pinnedFull.state,newer.state));
 ok("a copied or cross-store header cannot be used as a trusted read token",fails(()=>store.loadFromHeader({...pinned}))&&fails(()=>S.build(io,"inventory_user").loadFromHeader(pinned)));
 const pointerBefore=heads.get("inventory_user");heads.set("inventory_user",{id:"another",sha256:"a".repeat(64)});ok("pinned read refuses changed current pointer",fails(()=>store.loadFromHeader(pinned)));heads.set("inventory_user",pointerBefore);
 const pinShard=newer.manifest.shards[0],pinRaw=objects.get(pinShard.id);objects.set(pinShard.id,"tampered");ok("pinned header still rejects current shard corruption",fails(()=>store.loadFromHeader(pinned)));objects.set(pinShard.id,pinRaw);
 pinned.manifest.shards[0]={id:"invented",sha256:"b".repeat(64)};ok("caller mutation of returned header cannot redirect trusted reads",same(store.loadFromHeader(pinned).state,newer.state));
 const racing={...io,get:id=>{const raw=io.get(id);if(id===pinShard.id)heads.set("inventory_user",{id:"another",sha256:"a".repeat(64)});return raw;}},raceStore=S.build(racing,"inventory_user"),raceHeader=raceStore.loadHeader();
 ok("pointer changed mid-shard read is rejected",fails(()=>raceStore.loadFromHeader(raceHeader)));heads.set("inventory_user",pointerBefore);
 reads.length=0;const ro=NovelV5InventoryRuntime.withStore(S,io,s=>{const l=s.load();return {l,writeRejected:fails(()=>s.transaction(l.state.revision,x=>x))};},true);
 ok("read-only inventory adapter consumes verified header once and rejects mutation",reads.length===17&&ro.l.state.scope==="user"&&ro.writeRejected);
 const routeCache=buildV6DeltaRouteStore(S,io,"a".repeat(64)),pin="b".repeat(64),hash="c".repeat(64),make=(id,extra={})=>({id,key:hash,metaKey:hash,ancestorKey:hash,route:{status:"ROUTED"},format:{status:"PLANNED"},...extra}),large=make("doc",{candidates:{RAW:{g:{},job:{padding:"x".repeat(768*1024)}}}}),small=make("peer",{candidates:{RAW:{g:{},job:{key:"small"}}}});
 let cp=routeCache.load(pin,1000,60000),rr=routeCache.publish(cp,pin,{doc:large,peer:small},()=>true,newer.ptr);
 ok("oversize optional candidate cache prunes only its bucket and still publishes route memo",rr.status==="PUBLISHED_CANDIDATES_PRUNED"&&rr.candidateOmittedBuckets===1&&rr.candidateOmittedRows===1);
 cp=routeCache.load(pin,2000,60000);
 ok("capacity fallback retains pure route and unaffected candidate bucket",!!cp.rows.doc.route&&!cp.rows.doc.candidates&&cp.rows.peer.candidates.RAW.job.key==="small");
 rr=routeCache.publish(cp,pin,{doc:large,peer:small},()=>true,newer.ptr);
 ok("repeated oversize optional candidate prunes without extra writes",rr.status==="UNCHANGED_CANDIDATES_PRUNED"&&rr.writtenBuckets===0);
 const oldPointer=heads.get("v6_byte_audit_delta_routes");
 rr=routeCache.publish(cp,pin,{doc:make("doc",{route:{status:"ROUTED",padding:"x".repeat(768*1024)}})},()=>true,newer.ptr);
 ok("oversize pure route still fails safely without changing cache pointer",rr.status==="BYPASS_CAPACITY"&&same(heads.get("v6_byte_audit_delta_routes"),oldPointer));
 return out;
}
