/* Immutable inventory report partitions. No source mutations. Production io.digest must be SHA256. */
function buildRuleReportParts(snapshot,io,maxBytes,maxRows){
 if(!snapshot||snapshot.nextAfter!==null||!Array.isArray(snapshot.page)||snapshot.page.length!==snapshot.totalLedgerRecords||snapshot.authority!=="METADATA_ONLY_NO_PUBLICATION"||snapshot.overall!=="PARTIAL"||!Number.isSafeInteger(maxBytes)||maxBytes<1024||maxBytes>4*1024*1024||!Number.isSafeInteger(maxRows)||maxRows<1||maxRows>2000)throw Error("RULE_SHARD_INPUT");
 const header={...snapshot};delete header.page;delete header.nextAfter;
 const seed=io.digest(JSON.stringify(snapshot));if(!/^[a-f0-9]{64}$/.test(seed))throw Error("RULE_SHARD_DIGEST");
 const groups=[];let group=[],last=null;
 function envelope(rows,part){return {schema:1,kind:"INVENTORY_PART",snapshotDigest:seed,part,revision:snapshot.revision,routeRevision:snapshot.routeRevision,overall:"PARTIAL",authority:snapshot.authority,page:rows,nextAfter:null,totalLedgerRecords:rows.length};}
 for(const row of snapshot.page){
  if(!row||typeof row.id!=="string"||!row.id||last!==null&&row.id<=last)throw Error("RULE_SHARD_ORDER_OR_DUPLICATE");
  last=row.id;
  let next=group.concat([row]);
  if(next.length>maxRows||io.bytes(JSON.stringify(envelope(next,groups.length)))>maxBytes){
   if(!group.length)throw Error("RULE_SINGLE_ROW_OVERSIZE");
   groups.push(group);group=[row];
   if(io.bytes(JSON.stringify(envelope(group,groups.length)))>maxBytes)throw Error("RULE_SINGLE_ROW_OVERSIZE");
  }else group=next;
 }
 if(group.length)groups.push(group);
 const parts=groups.map((g,i)=>envelope(g,i));
 const descriptors=parts.map(x=>({part:x.part,records:x.page.length,firstId:x.page[0].id,lastId:x.page[x.page.length-1].id,sha256:io.digest(JSON.stringify(x)),bytes:io.bytes(JSON.stringify(x))}));
 const manifest={schema:1,kind:"INVENTORY_MANIFEST",snapshotDigest:seed,header,parts:descriptors,records:snapshot.page.length,overall:"PARTIAL",authority:snapshot.authority,totalLedgerRecords:0,page:[],nextAfter:null};
 if(io.bytes(JSON.stringify(manifest))>maxBytes)throw Error("RULE_MANIFEST_REQUIRES_SECOND_LEVEL");
 return {seed,parts,manifest};
}
function stepRuleReportParts(plan,progress,publish){
 if(!plan||!Array.isArray(plan.parts)||!plan.manifest)throw Error("RULE_PLAN_REQUIRED");
 let i=0;
 if(progress){
  if(progress.seed!==plan.seed)throw Error("RULE_SNAPSHOT_CHANGED_RESTART_REPORT");
  if(!Number.isSafeInteger(progress.next)||progress.next<0||progress.next>plan.parts.length)throw Error("RULE_SHARD_PROGRESS");
  i=progress.next;
 }
 if(i<plan.parts.length){
  const p=publish(plan.parts[i]);
  if(!p||p.status!=="PRIVATE_INVENTORY_REPORT_READBACK"||p.sha256!==plan.manifest.parts[i].sha256||p.records!==plan.parts[i].page.length)throw Error("RULE_PART_READBACK");
  return {status:"INVENTORY_PART_VERIFIED",progress:{seed:plan.seed,next:i+1},part:i,totalParts:plan.parts.length,overall:"PARTIAL"};
 }
 const m=publish(plan.manifest);
 if(!m||m.status!=="PRIVATE_INVENTORY_REPORT_READBACK")throw Error("RULE_MANIFEST_READBACK");
 return {status:"INVENTORY_MANIFEST_VERIFIED",manifestId:m.id,sha256:m.sha256,records:plan.manifest.records,totalParts:plan.parts.length,overall:"PARTIAL",progress:{seed:plan.seed,next:i}};
}
function testRuleReportParts(build,step){
 const checks=[],ok=(n,v)=>{if(!v)throw Error(n);checks.push(n)},fail=f=>{try{f();return false}catch(e){return true}};
 const bytes=s=>{let n=0;for(const c of s){let u=c.codePointAt(0);n+=u<128?1:u<2048?2:u<65536?3:4}return n;};
 const digest=s=>{let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return (h>>>0).toString(16).padStart(8,"0").repeat(8);}; // test only, production SHA256
 const io={bytes,digest},rows=Array.from({length:2500},(_,i)=>({id:"f"+String(i).padStart(5,"0"),name:"繁體中文😀".repeat(240)})),s={page:rows,totalLedgerRecords:rows.length,nextAfter:null,revision:3,routeRevision:1,authority:"METADATA_ONLY_NO_PUBLICATION",overall:"PARTIAL"};
 const plan=build(s,io,2*1024*1024,200);
 ok("real UTF8 fixture over 8 MiB",bytes(JSON.stringify(s))>8*1024*1024);
 ok("all records exact and ordered",JSON.stringify(plan.parts.flatMap(p=>p.page))===JSON.stringify(rows));
 ok("shards bounded by bytes and rows",plan.parts.every(p=>p.page.length<=200&&bytes(JSON.stringify(p))<=2*1024*1024));
 ok("manifest counts and hashes",plan.manifest.records===rows.length&&plan.manifest.parts.every((d,i)=>d.sha256===digest(JSON.stringify(plan.parts[i]))));
 let saved=new Map(),calls=0;
 const pub=p=>{const sha=digest(JSON.stringify(p));calls++;saved.set(sha,p);return {status:"PRIVATE_INVENTORY_REPORT_READBACK",sha256:sha,id:"id"+sha,records:p.page.length};};
 let r=step(plan,null,pub);ok("one part per execution",r.progress.next===1&&calls===1&&r.status==="INVENTORY_PART_VERIFIED");
 let recovered=step(plan,null,pub);ok("interruption replay deterministic",recovered.progress.next===1&&saved.size===1);
 ok("new snapshot cannot mix shards",fail(()=>step({...plan,seed:"b".repeat(64)},r.progress,pub)));
 ok("bad part receipt stops advance",fail(()=>step(plan,r.progress,()=>({status:"PRIVATE_INVENTORY_REPORT_READBACK",sha256:"bad",records:0}))));
 while(r.status!=="INVENTORY_MANIFEST_VERIFIED")r=step(plan,r.progress,pub);
 ok("manifest after all parts",r.records===rows.length&&saved.size===plan.parts.length+1);
 ok("incomplete page rejected",fail(()=>build({...s,nextAfter:"f"},io,2*1024*1024,200)));
 ok("duplicate id rejected",fail(()=>build({...s,page:[rows[0],rows[0]],totalLedgerRecords:2},io,2*1024*1024,200)));
 return checks;
}
if(typeof module!=='undefined')module.exports={buildRuleReportParts,stepRuleReportParts,testRuleReportParts};
