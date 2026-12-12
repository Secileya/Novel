/* Latest per-job diagnostic evidence, atomically published by the byte-audit
 * journal head. No original bytes, no source/write/adoption authority.
 * A matching snapshot is historical evidence, not a new readback. */
function v6FreshJobWitness(S,io,j,snap,report,head,policyPin){
 const clean=x=>JSON.parse(JSON.stringify(x)),l=snap.ledger,live=r=>r&&r.epoch===l.epoch&&!["UNAVAILABLE_KEEP_HISTORY","NOT_OBSERVED_IN_SCOPE_KEEP_HISTORY"].includes(r.status);
 const lineage=id=>{
  const a=[],seen=new Set();let p=id;
  while(p!==snap.binding.rootId){
   const r=l.rows[p];if(!live(r)||seen.has(p)||seen.size>=128||!Array.isArray(r.parents)||r.parents.length!==1)return null;
   seen.add(p);a.push(clean({id:r.id,version:r.version,name:r.name,mime:r.mime,parents:r.parents,driveId:r.driveId||null,originMeta:r.originMeta||null}));p=r.parents[0];
  }
  return a;
 };
 const source=j.kind==="ROUTE"?lineage(j.source.id):null,stage=j.stage?lineage(j.stage.objectId):null,ids=j.kind==="MIRROR"?(report?.driveIds||[]):[],mirrors=ids.map(lineage);
 const descriptor=clean({kind:j.kind,source:j.source||null,rep:j.rep||null,path:j.path||null,mime:j.mime||null,stage:j.stage||null,gitEntry:j.gitEntry||null,sourceLineage:source,stageLineage:stage,mirrorCount:j.kind==="MIRROR"?report?.driveCount??null:null,mirrorLineages:mirrors,head,policyPin});
 return io.digest(S.canonical(descriptor));
}
function v6FreshMeasuredIdentityMatches(j,snap,report,r){
 const rows=snap.ledger.rows,live=x=>x&&x.epoch===snap.ledger.epoch&&!["UNAVAILABLE_KEEP_HISTORY","NOT_OBSERVED_IN_SCOPE_KEEP_HISTORY"].includes(x.status);
 const match=(m,expectedMime,raw)=>{const x=rows[m.objectId];return live(x)&&x.id===m.objectId&&x.version===m.version&&x.mime===expectedMime&&Array.isArray(x.parents)&&x.parents.length===1&&x.parents[0]===m.parentId&&x.originMeta?.ownedByMe===true&&x.originMeta?.shared===false&&x.originMeta?.trashed===false&&!x.driveId&&(!raw||String(x.originMeta.size)===String(m.bytes));};
 if(r.kind!==j.kind)return false;
 if(r.kind==="MIRROR"){
  const m=r.nativeMirror||r.mirror;
  return !m||report?.driveCount===1&&Array.isArray(report.driveIds)&&report.driveIds.length===1&&report.driveIds[0]===m.objectId&&match(m,r.nativeMirror?"application/vnd.google-apps.document":j.mime,!r.nativeMirror);
 }
 if(r.source){
  const x=rows[j.source.id];if(!live(x)||x.version!==j.source.version||x.name!==j.source.name||x.mime!==j.source.mime||JSON.stringify(x.parents)!==JSON.stringify(j.source.parents))return false;
 }
 return !r.stage||j.stage&&r.stage.objectId===j.stage.objectId&&match({...r.stage,parentId:j.stageParentId||snap.artifactView?.folderId},j.stage.mime,true);
}
function v6FreshIndexedClass(r){
 if(!r.observed)return "REVIEW";
 if(r.kind==="ROUTE"){
  if(r.routeComparison==="ROUTE_BYTES_EQUAL")return r.representation==="RAW"?"RAW_EQUAL":"EXPORT_EQUAL";
  if(r.formatEvidence?.status==="NATIVE_TEXT_EXACT")return "NATIVE_TEXT_EQUAL";
  if(r.formatEvidence?.status==="NATIVE_NONBLANK_LINES_EXACT")return "NATIVE_NONBLANK_EQUAL";
  if(r.routeComparison)return "DIFFERENCE";
  return "REVIEW";
 }
 if(r.mirrorComparison==="MIRROR_BYTES_EQUAL")return "RAW_EQUAL";
 if(r.formatEvidence?.status==="WRAPPED_PAYLOAD_BYTES_EXACT")return "WRAPPED_PAYLOAD_EQUAL";
 if(r.formatEvidence?.status==="NATIVE_TEXT_EXACT")return "NATIVE_TEXT_EQUAL";
 if(r.formatEvidence?.status==="NATIVE_NONBLANK_LINES_EXACT")return "NATIVE_NONBLANK_EQUAL";
 if(r.mirrorComparison||r.formatEvidence?.status==="NATIVE_TEXT_DIFFERENT")return "DIFFERENCE";
 return "REVIEW";
}
function buildV6FreshIndex(S,io,binding){
 const scope="v6_byte_audit",hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),int=x=>Number.isSafeInteger(x)&&x>=0,ref=x=>x&&id(x.id)&&hex(x.sha256)&&Object.keys(x).sort().join(",")==="id,sha256",same=(a,b)=>S.canonical(a)===S.canonical(b),bucket=k=>parseInt(k.slice(0,2),16),classes=["RAW_EQUAL","EXPORT_EQUAL","WRAPPED_PAYLOAD_EQUAL","NATIVE_TEXT_EQUAL","NATIVE_NONBLANK_EQUAL","DIFFERENCE","REVIEW"];
 function get(r,max){if(!ref(r))throw Error("V6_FRESH_INDEX_REF");const raw=io.get(r.id);if(typeof raw!=="string"||raw.length>max||io.digest(raw)!==r.sha256)throw Error("V6_FRESH_INDEX_DIGEST");return JSON.parse(raw);}
 function put(value,max){const raw=S.canonical(value);if(raw.length>max)throw Error("V6_FRESH_INDEX_LIMIT");const r={id:io.put(scope,raw),sha256:io.digest(raw)};if(!same(get(r,max),value))throw Error("V6_FRESH_INDEX_READBACK");return r;}
 function manifest(r,sequence){
  if(r===null||r===undefined)return {schema:1,binding,sequence:0,shards:Array(256).fill(null)};
  const m=get(r,65536);if(m.schema!==1||m.binding!==binding||!int(m.sequence)||m.sequence!==sequence||!Array.isArray(m.shards)||m.shards.length!==256||m.shards.some(x=>x!==null&&!ref(x)))throw Error("V6_FRESH_INDEX_MANIFEST");return m;
 }
 function shard(m,i){
  if(!int(i)||i>=256)throw Error("V6_FRESH_INDEX_BUCKET");
  const r=m.shards[i];if(!r)return {};
  const s=get(r,1024*1024);
  if(s.schema!==1||s.binding!==binding||s.bucket!==i||!s.rows||typeof s.rows!=="object"||Array.isArray(s.rows)||Object.keys(s.rows).length>2048)throw Error("V6_FRESH_INDEX_SHARD");
  for(const [k,x] of Object.entries(s.rows))if(!hex(k)||bucket(k)!==i||!x||!hex(x.witness)||!hex(x.policyPin)||!int(x.sequence)||x.sequence<1||x.sequence>m.sequence||!int(x.observedAt)||!ref(x.record)||!classes.includes(x.classification)||!["ROUTE","MIRROR"].includes(x.kind)||!["STAGE_EQUAL","STAGE_DIFFERENCE","STAGE_REVIEW","NOT_APPLICABLE"].includes(x.stage)||typeof x.freshByteReadback!=="boolean"||x.readingClass!==undefined&&!v6ValidReadingClass50(x.readingClass))throw Error("V6_FRESH_INDEX_ROW");
  return s.rows;
 }
 function update(oldRef,oldSequence,record,recordRef){
  if(!hex(record.jobKey)||!hex(record.jobWitness)||!hex(record.policyPin)||record.sequence!==oldSequence+1||!ref(recordRef))throw Error("V6_FRESH_INDEX_UPDATE");
  const m=manifest(oldRef,oldSequence),i=bucket(record.jobKey),rows=shard(m,i),r=record.result;
  const stage=r.kind!=="ROUTE"?"NOT_APPLICABLE":r.stageComparison==="STAGE_SOURCE_BYTES_EQUAL"&&r.stage?.receiptMatches?"STAGE_EQUAL":r.stageComparison&&r.stageComparison!=="STAGE_SOURCE_BYTES_EQUAL"?"STAGE_DIFFERENCE":"STAGE_REVIEW";
  rows[record.jobKey]={witness:record.jobWitness,policyPin:record.policyPin,sequence:record.sequence,observedAt:record.observedAt,record:recordRef,kind:r.kind,classification:v6FreshIndexedClass(r),stage,freshByteReadback:r.freshByteReadback,...(typeof r.mime==="string"?{readingClass:v6ReadingClass50(r)}:{})};
  if(Object.keys(rows).length>2048)throw Error("V6_FRESH_INDEX_SHARD_CAPACITY");
  const next={...m,sequence:record.sequence,shards:m.shards.slice()};next.shards[i]=put({schema:1,binding,bucket:i,rows},1024*1024);
  return put(next,65536);
 }
 function lookup(indexRef,sequence,key){if(!hex(key))throw Error("V6_FRESH_INDEX_KEY");return shard(manifest(indexRef,sequence),bucket(key))[key]||null;}
 // All approved jobs are counted, even if there is no index entry.
 // A fixed immutable index snapshot can be examined in bounded bucket pages.
 function page(indexRef,sequence,jobs,pin,start,limit,witnessFor=j=>j.witness){
  if(!hex(pin)||!int(start)||start>256||!int(limit)||limit<1||limit>16||!Array.isArray(jobs)||jobs.length>100000)throw Error("V6_FRESH_INDEX_PAGE");
  const m=manifest(indexRef,sequence),end=Math.min(256,start+limit),groups=Array.from({length:end-start},()=>[]),seen=new Set();
  for(const j of jobs){if(!hex(j.key)||seen.has(j.key)||!["ROUTE","MIRROR"].includes(j.kind))throw Error("V6_FRESH_INDEX_JOB");seen.add(j.key);const i=bucket(j.key);if(i>=start&&i<end)groups[i-start].push(j);}
  const counts={},stageCounts={},readingCounts={};let processed=0;
  const add=(m,k)=>m[k]=(m[k]||0)+1;
  for(let i=start;i<end;i++){
   if(!groups[i-start].length)continue;
   const rows=shard(m,i);
   for(const j of groups[i-start]){
    const x=rows[j.key],w=x&&witnessFor(j);if(x&&!hex(w))throw Error("V6_FRESH_INDEX_JOB_WITNESS");const matched=x&&x.witness===w&&x.policyPin===pin&&x.kind===j.kind,c=!x?"NOT_INDEXED":!matched?"STALE":x.classification;
    add(counts,j.kind+"_"+c);
    if(j.kind==="ROUTE")add(stageCounts,!x?"NOT_INDEXED":!matched?"STALE":x.stage);
    const mime=j.kind==="ROUTE"?j.rep?.mime:j.mime,reading=typeof mime!=="string"?"TEXT_SCOPE_UNKNOWN":!v6ReadingMime50(mime)?"NON_TEXT":!matched||!x.readingClass||x.readingClass==="NON_TEXT"?"TEXT_UNMEASURED":x.readingClass;
    add(readingCounts,j.kind+"_"+reading);
    processed++;
   }
  }
  return {next:end,processed,counts,stageCounts,readingCounts};
 }
 return {manifest,update,lookup,page,get,put};
}
function buildV6FreshCoverage(S,io,binding,index){
 const scope="v6_byte_audit_coverage",same=(a,b)=>S.canonical(a)===S.canonical(b),hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),int=x=>Number.isSafeInteger(x)&&x>=0;
 function load(){
  const p=io.head(scope);if(!p)return null;
  const r=index.get(p,65536);
  if(r.schema!==1||r.binding!==binding||!hex(r.catalogPin)||!int(r.indexSequence)||!int(r.next)||r.next>256||!int(r.processed)||!int(r.total)||r.processed>r.total||r.complete!==(r.next===256)||r.complete&&r.processed!==r.total||!r.counts||!r.stageCounts||!r.denominators||Object.values(r.counts).some(x=>!int(x))||Object.values(r.stageCounts).some(x=>!int(x))||Object.values(r.counts).reduce((a,b)=>a+b,0)!==r.processed||r.readingCounts!==undefined&&(Object.entries(r.readingCounts).some(([k,v])=>!int(v)||!["ROUTE_","MIRROR_"].some(prefix=>k.startsWith(prefix)&&v6ValidReadingClass50(k.slice(prefix.length))))||Object.values(r.readingCounts).reduce((a,b)=>a+b,0)!==r.processed))throw Error("V6_FRESH_COVERAGE_RECORD");
  return {pointer:p,record:r};
 }
 function step(current,jobs,pin,denominators,guard,limit=8,context=null,witnessFor=j=>j.witness){
  if(!current||!int(current.sequence)||!hex(pin)||!Array.isArray(jobs)||jobs.length>100000||!denominators||Object.values(denominators).some(x=>!int(x)))throw Error("V6_FRESH_COVERAGE_INPUT");
  if(context!==null&&(!context||!hex(context.metadataSnapshotDigest)||!/^[a-f0-9]{40}$/.test(context.gitCommit||"")||typeof context.inventoryEpoch!=="string"||!context.inventoryEpoch))throw Error("V6_FRESH_COVERAGE_CONTEXT");
  const catalogPin=io.digest(S.canonical([pin,denominators,context,jobs.map(j=>context?[j.key,j.kind]:[j.key,j.kind,j.witness]).sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0)]));
  const prior=load(),old=prior?.record;
  // Keep a fixed index generation during a bounded pass. A newer index
  // does not erase in-progress counts; mark the completed result historical.
  const restart=!old||old.readingCounts===undefined||old.catalogPin!==catalogPin||old.complete&&old.indexSequence!==current.sequence;
  const r=restart?{schema:1,binding,catalogPin,indexRef:current.indexRef||null,indexSequence:current.sequence,context,next:0,processed:0,total:jobs.length,counts:{},stageCounts:{},readingCounts:{},denominators,complete:false}:old;
  const output=x=>({authority:"PRIVATE_SNAPSHOT_COVERAGE_ONLY",overall:"PARTIAL",freshReadbackNow:false,publicationAuthority:"NOT_ASSESSED",nativeBundleComplete:false,catalogPin:x.catalogPin,context:x.context||null,indexSequence:x.indexSequence,latestSequence:current.sequence,indexAdvanced:x.indexSequence!==current.sequence,next:x.next,totalBuckets:256,processed:x.processed,total:x.total,complete:x.complete,counts:x.counts,stageCounts:x.stageCounts,readingCounts:x.readingCounts,denominators:x.denominators});
  if(guard()!==true)return {status:"FRESH_COVERAGE_INPUT_CHANGED",overall:"PARTIAL"};
  if(r.complete)return {status:"FRESH_COVERAGE_SNAPSHOT_COMPLETE",coverage:output(r)};
  const page=index.page(r.indexRef,r.indexSequence,jobs,pin,r.next,limit,witnessFor),merge=(a,b)=>{const n={...a};for(const [k,v] of Object.entries(b))n[k]=(n[k]||0)+v;return n;},next={...r,next:page.next,processed:r.processed+page.processed,counts:merge(r.counts,page.counts),stageCounts:merge(r.stageCounts,page.stageCounts),readingCounts:merge(r.readingCounts,page.readingCounts),complete:page.next===256};
  if(next.processed>next.total||next.complete&&next.processed!==next.total)throw Error("V6_FRESH_COVERAGE_COUNT");
  const ref=index.put(next,65536);
  if(guard()!==true||!same(io.head(scope),prior?.pointer||null))return {status:"FRESH_COVERAGE_INPUT_CHANGED",overall:"PARTIAL"};
  io.setHead(scope,ref);
  if(!same(load()?.record,next))throw Error("V6_FRESH_COVERAGE_READBACK");
  return {status:next.complete?"FRESH_COVERAGE_SNAPSHOT_COMPLETE":"FRESH_COVERAGE_PAGE_RECORDED",overall:"PARTIAL",coverage:output(next)};
 }
 return {step,load};
}
function testV6FreshIndex(S){
 const out=[],ok=(n,x)=>{if(!x)throw Error(n);out.push(n)},fails=f=>{try{f();return false}catch(e){return true}},dg=s=>{let h=2166136261;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);},objects=new Map(),heads=new Map();let seq=0;
 const io={digest:dg,put:(s,v)=>{const k="o"+(++seq);objects.set(k,v);return k;},get:k=>objects.get(k),head:k=>heads.get(k)||null,setHead:(k,v)=>heads.set(k,v)},binding="a".repeat(64),index=buildV6FreshIndex(S,io,binding),pin="b".repeat(64),w="c".repeat(64),k="00"+"1".repeat(62),k2="ff"+"2".repeat(62),recordRef={id:"event",sha256:"d".repeat(64)},base={kind:"MIRROR",observed:true,mirrorComparison:"MIRROR_BYTES_EQUAL",freshByteReadback:true};
 const make=(key,sequence,result=base,witness=w)=>({jobKey:key,jobWitness:witness,policyPin:pin,sequence,observedAt:1000+sequence,result});
 const r1=index.update(null,0,make(k,1),recordRef),r2=index.update(r1,1,make(k2,2,{...base,mirrorComparison:"MIRROR_BYTES_DIFFER",formatEvidence:{status:"WRAPPED_PAYLOAD_BYTES_EXACT"}}),recordRef);
 ok("immutable previous generation preserved",index.lookup(r1,1,k2)===null&&index.lookup(r2,2,k).classification==="RAW_EQUAL");
 ok("only relevant shard updated",index.manifest(r1,1).shards[0].id===index.manifest(r2,2).shards[0].id);
 ok("wrapper proof separate",index.lookup(r2,2,k2).classification==="WRAPPED_PAYLOAD_EQUAL");
 const r3=index.update(r2,2,make(k,3,{...base,observed:false,freshByteReadback:false}),recordRef);
 ok("latest review supersedes earlier equality",index.lookup(r3,3,k).classification==="REVIEW"&&index.lookup(r2,2,k).classification==="RAW_EQUAL");
 const jobs=[{key:k,witness:w,kind:"MIRROR"},{key:k2,witness:"e".repeat(64),kind:"MIRROR"},{key:"00"+"3".repeat(62),witness:w,kind:"ROUTE"}];
 let p=index.page(r2,2,jobs,pin,0,1);ok("page includes unindexed approved job",p.processed===2&&p.counts.MIRROR_RAW_EQUAL===1&&p.counts.ROUTE_NOT_INDEXED===1);
 p=index.page(r2,2,jobs,pin,255,1);ok("changed witness stale",p.counts.MIRROR_STALE===1);
 ok("changed policy stale",index.page(r2,2,jobs,"f".repeat(64),0,1).counts.MIRROR_STALE===1);
 ok("no historical index is not proof",index.page(null,9,jobs,pin,0,1).counts.MIRROR_NOT_INDEXED===1);
 ok("duplicate job refused",fails(()=>index.page(r2,2,[jobs[0],jobs[0]],pin,0,1)));
 ok("native exports cannot classify raw equal",v6FreshIndexedClass({kind:"ROUTE",observed:true,representation:"NATIVE_DOCX",routeComparison:"ROUTE_BYTES_EQUAL"})==="EXPORT_EQUAL");
 ok("native text distinct",v6FreshIndexedClass({kind:"MIRROR",observed:true,formatEvidence:{status:"NATIVE_NONBLANK_LINES_EXACT"}})==="NATIVE_NONBLANK_EQUAL");
 const coverage=buildV6FreshCoverage(S,io,binding,index),d={gitPaths:3,routeRows:2,approvedMirror:2,approvedRoute:1},h={sequence:2,indexRef:r2};
 let c=coverage.step(h,jobs,pin,d,()=>true,16);ok("persistent coverage bounded first step",c.coverage.next===16&&c.coverage.processed===2&&!c.coverage.complete);
 for(let i=1;i<16;i++)c=coverage.step({sequence:3,indexRef:r3},jobs,pin,d,()=>true,16);
 ok("fixed generation finishes despite advancing index",c.coverage.complete&&c.coverage.processed===3&&c.coverage.indexAdvanced&&c.coverage.counts.MIRROR_STALE===1&&!c.coverage.freshReadbackNow);
 c=coverage.step({sequence:3,indexRef:r3},jobs,pin,d,()=>true,16);ok("completed older generation restarts",c.coverage.next===16&&c.coverage.indexSequence===3&&c.coverage.counts.MIRROR_REVIEW===1);
 const ctx={gitCommit:"a".repeat(40),inventoryEpoch:"e",metadataSnapshotDigest:"f".repeat(64)};let measured=0;const lazy=coverage.step(h,jobs.map(({witness,...j})=>j),pin,d,()=>true,16,ctx,j=>{measured++;return w;});ok("lazy witness only calculated for indexed rows in page",measured===1&&lazy.coverage.context.gitCommit===ctx.gitCommit);
 const before=coverage.load();let calls=0;c=coverage.step({sequence:3,indexRef:r3},jobs,pin,d,()=>++calls===1,16);ok("revocation before coverage publication retains old pointer",c.status==="FRESH_COVERAGE_INPUT_CHANGED"&&coverage.load().pointer.id===before.pointer.id);
 c=coverage.step({sequence:3,indexRef:r3},jobs,"f".repeat(64),d,()=>true,16);ok("policy change restarts counts",c.coverage.next===16&&c.coverage.counts.MIRROR_STALE===1);
 const m=index.manifest(r2,2),old=objects.get(m.shards[0].id);objects.set(m.shards[0].id,"tampered");ok("tampered shard rejected",fails(()=>index.lookup(r2,2,k)));objects.set(m.shards[0].id,old);
 const snap={binding:{rootId:"root"},ledger:{epoch:"e",rows:{doc:{id:"doc",epoch:"e",version:"1",name:"a",mime:"text/plain",parents:["root"],originMeta:{shared:false}}}}},j={kind:"MIRROR",path:"小說/作品/a.txt",mime:"text/plain",gitEntry:{sha:"f".repeat(40)}},report={driveIds:["doc"],driveCount:1},head="a".repeat(40),w1=v6FreshJobWitness(S,io,j,snap,report,head,pin);
 snap.ledger.rows.doc.version="2";ok("mirror version change invalidates witness",w1!==v6FreshJobWitness(S,io,j,snap,report,head,pin));
 ok("head or policy change invalidates witness",v6FreshJobWitness(S,io,j,snap,report,head,pin)!==v6FreshJobWitness(S,io,j,snap,report,"b".repeat(40),pin));
 Object.assign(snap.ledger.rows.doc.originMeta,{ownedByMe:true,shared:false,trashed:false,size:"2"});
 const rr={kind:"MIRROR",mirror:{objectId:"doc",version:"2",parentId:"root",bytes:2}};
 ok("measured mirror identity must agree with current ledger",v6FreshMeasuredIdentityMatches(j,snap,report,rr)&&!v6FreshMeasuredIdentityMatches(j,snap,report,{...rr,mirror:{...rr.mirror,version:"1"}}));
 ok("collision cannot become indexed proof",!v6FreshMeasuredIdentityMatches(j,snap,{driveCount:2,driveIds:["doc","other"]},rr));
 return out;
}

function v6ValidReadingClass50(x){
 return ["NON_TEXT","TEXT_SCOPE_UNKNOWN","TEXT_UNMEASURED","TEXT_STATIC_EXACT","TEXT_PAGED_STATIC_EXACT","TEXT_ENCODING_REVIEW","TEXT_CONTROL_REVIEW","TEXT_BLANK_REVIEW","TEXT_LONG_LINE_REVIEW","TEXT_PAGE_LIMIT_REVIEW","TEXT_STATIC_REVIEW"].includes(x);
}
