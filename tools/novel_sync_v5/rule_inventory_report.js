/* Rule-upgrade metadata inventory: reuse V5 provider/ledger/store. No source body reads or publication. */
function createRuleInventory(D,routeCore){
 const FOLDER="application/vnd.google-apps.folder", CHECKPOINT="NOVEL_V5_PRIVATE_CHECKPOINT";
 const id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,160}$/.test(x)&&!Object.prototype.hasOwnProperty.call(Object.prototype,x);
 const scopes=["inventory_user"];
 function binding(b){if(!b||!id(b.folderId)||!id(b.writerId)||!id(b.rootId)||b.rootId===b.folderId||b.ownerApproved!==true||b.mode!=="RULE_METADATA_ONLY"||!Number.isSafeInteger(b.pageSize)||b.pageSize<1||b.pageSize>1000)throw Error("RULE_INVENTORY_BINDING_REQUIRED");return b;}
 function v6Checkpoint(f,b){
  const p=f&&f.appProperties||{},v=b.verifiedArtifactBindings||{};
  const target=["v6_transfer_journal","v6_workspace_pair_plan","v6_workspace_pair","v6_workspace_decision_queue","v6_workspace_exception_catalog"].includes(p.novelV5Scope)?v.transfer:p.novelV5Scope==="v6_placement_intents"?v.placement:p.novelV5Scope==="v6_work_index_drive"?v.workDrive:p.novelV5Scope==="v6_work_index_mirror"?v.workMirror:p.novelV5Scope==="v6_native_copy"?v.native:p.novelV5Scope==="v6_native_evidence"?v.evidence:p.novelV5Scope==="v6_reading"?v.reading:p.novelV5Scope==="v6_library_audit"?v.libraryAudit:p.novelV5Scope==="v6_byte_audit"?v.byteAudit:p.novelV5Scope==="v6_shared_preservation"?v.sharedPreservation:p.novelV5Scope==="v6_shared_native_copy"?v.sharedNative:null;
  return !!(target&&target.verifiedBinding===true&&target.writerId===b.writerId&&id(target.journalFolderId)&&f.name===CHECKPOINT&&f.mimeType==="application/json"&&f.ownedByMe===true&&f.shared===false&&f.trashed===false&&!f.driveId&&Array.isArray(f.parents)&&f.parents.length===1&&f.parents[0]===target.journalFolderId&&p.novelV5Writer===b.writerId);
 }
 function checkpoint(f,b){return v6Checkpoint(f,b)||!!(f&&f.mimeType==="application/json"&&f.ownedByMe===true&&f.shared===false&&!f.trashed&&!f.driveId&&Array.isArray(f.parents)&&f.parents.length===1&&f.parents[0]===b.folderId&&f.appProperties&&f.appProperties.novelV5Writer===b.writerId&&((f.name===CHECKPOINT&&(scopes.includes(f.appProperties.novelV5Scope)||b.sharedMetadataApproved===true&&typeof v6SharedCheckpointScope==="function"&&v6SharedCheckpointScope(f.appProperties.novelV5Scope)))||(f.appProperties.novelV5Scope==="rule_inventory_report"&&/^[a-f0-9]{64}$/.test(f.appProperties.novelRuleReportDigest||"")&&f.name==="NOVEL_RULE_PRIVATE_INVENTORY_REPORT_"+f.appProperties.novelRuleReportDigest+".json")));}
 function cursorFailure(e,hasCursor){
  if(!hasCursor||!e||e.v5Deferred)return false;
  const status=Number(e.httpStatus||e.statusCode||e.code),msg=String(e.message||"");
  return status===410||((status===400||!Number.isFinite(status))&&/(?:page.?token|change.?token).{0,80}(?:invalid|expired)|(?:invalid|expired).{0,80}(?:page.?token|change.?token)/i.test(msg));
 }
 function cursorCall(fn,hasCursor){
  try{return fn();}catch(e){if(!cursorFailure(e,hasCursor))throw e;const x=Error("RULE_PROVIDER_CURSOR_EXPIRED");x.ruleInventoryCursorExpired=true;throw x;}
 }
 function tick(L,store,provider,scope,epoch){
  // Membership changes invalidate the old user baseline. A fresh full
  // list/replay clears the latch, not merely another successful poll.
  if(scope==="user"){
   const h=typeof store.loadHeader==="function"?store.loadHeader():store.load();
   if(h?.state.rosterRefreshRequired===true){
    const rev=h.state.revision,fn=s=>{const n=L.invalidate(s,rev,"shared membership changed; retain history and rescan user corpus");delete n.rosterRefreshRequired;return n;};
    return typeof store.transactionKeys==="function"?store.transactionKeys(rev,[],fn):store.transaction(rev,fn);
   }
  }
  try{return D.tick(L,store,provider,scope,epoch);}catch(e){
   if(!e||!e.ruleInventoryCursorExpired)throw e;
   const h=typeof store.loadHeader==="function"?store.loadHeader():store.load();
   if(!h||!["LIST","REPLAY","LIVE"].includes(h.state.phase))throw e;
   const rev=h.state.revision,fn=s=>L.invalidate(s,rev,"provider cursor expired; retain history and restart");
   return typeof store.transactionKeys==="function"?store.transactionKeys(rev,[],fn):store.transaction(rev,fn);
  }
 }
 function provider(api,b){
  binding(b);
  const fields=o=>({...o,fields:o.fields.replace(/shortcutDetails\(targetId,targetMimeType\)/g,"shortcutDetails(targetId,targetMimeType),ownedByMe,shared,size,appProperties")});
  const adapted={
   Files:{list:o=>{const r=cursorCall(()=>api.Files.list(fields(o)),!!o.pageToken);if(!r||!Array.isArray(r.files||[]))throw Error("RULE_PROVIDER_LIST_INVALID");return {...r,files:(r.files||[]).filter(f=>!checkpoint(f,b))};}},
   Changes:{getStartPageToken:o=>api.Changes.getStartPageToken(o),list:(t,o)=>{const r=cursorCall(()=>api.Changes.list(t,fields(o)),!!t);if(!r||!Array.isArray(r.changes||[]))throw Error("RULE_PROVIDER_CHANGE_INVALID");return {...r,changes:(r.changes||[]).filter(ch=>!(ch.file&&ch.file.id===ch.fileId&&checkpoint(ch.file,b)))};}},
   Drives:{list:o=>api.Drives.list(o)}
  };
  // No blanket parent, filename, content type or path exclusion. Only this writer's
  // verified persistence objects are excluded to avoid a self-generating change loop.
  return D.create(adapted,[],b.pageSize);
 }
 function report(state,b,table,request){
  binding(b);routeCore.validate(table);
  if(!state||state.schema!==1||state.scope!=="user"||!state.rows||!Number.isSafeInteger(state.revision))throw Error("RULE_INVENTORY_STATE_REQUIRED");
  if(!request||!Number.isSafeInteger(request.limit)||request.limit<1||request.limit>(request.fullSnapshot===true?100000:200)||request.after!==null&&!id(request.after))throw Error("RULE_REPORT_PAGE_REQUIRED");
  if(request.revision!==undefined&&request.revision!==state.revision)throw Error("RULE_REPORT_REVISION_CHANGED");
  if(request.routeRevision!==undefined&&request.routeRevision!==table.revision)throw Error("RULE_REPORT_ROUTE_REVISION_CHANGED");
  const ids=Object.keys(state.rows).sort();
  if(ids.length>100000)throw Error("RULE_REPORT_REQUIRES_SHARDED_READER");
  const folders=Object.create(null),rows=state.rows;
  function live(x){return x&&x.epoch===state.epoch&&!["UNAVAILABLE_KEEP_HISTORY","NOT_OBSERVED_IN_SCOPE_KEEP_HISTORY"].includes(x.status);}
  for(const k of ids){const x=rows[k];if(!id(k)||x.id!==k)throw Error("RULE_ROW_IDENTITY");if(live(x)&&x.mime===FOLDER)folders[k]=x;}
  function ancestry(x){
   let chain=[],names=[],seen=new Set([x.id]),p=x.parents||[],flag="ROOT_RESOLVED";
   while(p.length===1){
    let parent=p[0];if(parent===b.rootId){return {status:flag,folderIds:chain.reverse(),names:names.reverse()};}
    if(seen.has(parent)){flag="ANCESTRY_CYCLE";break;}
    if(chain.length>=256){flag="ANCESTRY_DEPTH_REVIEW";break;}
    const f=folders[parent];if(!f){flag="PARENT_NOT_OBSERVED";chain.push(parent);break;}
    seen.add(parent);chain.push(parent);names.push(f.name);p=f.parents||[];
   }
   if(flag==="ROOT_RESOLVED")flag=p.length===0?"NO_PARENT_OR_EXTERNAL_ROOT":"MULTIPLE_PARENTS_REVIEW";
   return {status:flag,folderIds:chain.reverse(),names:names.reverse()};
  }
  function describe(x){
   if(!live(x))return {id:x.id,name:x.name||null,version:x.version||null,status:"UNAVAILABLE_KEEP_HISTORY",previousStatus:x.status,location:null};
   const location=ancestry(x);let disposition,route=null;
   if(x.id===b.folderId&&x.mime===FOLDER)disposition="CONTROL_FOLDER_IDENTIFIED";
   else if(x.mime===FOLDER)disposition="FOLDER_OBSERVED";
   else if(x.mime==="application/vnd.google-apps.shortcut")disposition="SHORTCUT_REVIEW";
   else{
    const r=routeCore.managedArtifact(x,request.artifactView)||routeCore.resolve(table,x,folders);route=r;
    disposition=r.status==="ROUTED"?"ROUTED_NEEDS_CONTENT_AUDIT":r.status;
    if(r.status==="ROUTED"&&location.status!=="ROOT_RESOLVED")disposition="ROUTED_ANCESTRY_REVIEW";
   }
   return {id:x.id,name:x.name||null,mime:x.mime||null,version:x.version||null,parents:x.parents||[],driveId:x.driveId||null,location,route,status:disposition};
  }
  const counts=Object.create(null),ancestryCounts=Object.create(null),page=[];let n=0,nextAfter=null;
  for(const k of ids){const row=describe(rows[k]);counts[row.status]=(counts[row.status]||0)+1;
   const status=row.location?.status||"HISTORICAL";ancestryCounts[status]=(ancestryCounts[status]||0)+1;
   if(request.after===null||k>request.after){n++;if(page.length<request.limit)page.push(row);}
  }
  if(n>page.length)nextAfter=page[page.length-1].id;
  return {schema:1,scope:"DRIVE_USER_CORPUS_EXCLUDING_VERIFIED_OWN_CONTROL_ARTIFACTS",sharedDriveCoverage:"NOT_ASSESSED",epoch:state.epoch,revision:state.revision,routeRevision:table.revision,metadataCoverage:state.phase==="LIVE"&&state.complete===true&&!state.rosterRefreshRequired?"USER_LIST_AND_REPLAY_COMPLETE":"INCOMPLETE",totalLedgerRecords:ids.length,counts,ancestryCounts,exclusionPolicy:"Only this writer's owner-only tagged direct checkpoint and immutable inventory report objects with verified bindings; managed replicas remain in the report as verified or review. Other objects are not excluded by name.",page,nextAfter,overall:"PARTIAL",authority:"METADATA_ONLY_NO_PUBLICATION"};
 }
 return {binding,provider,report,checkpoint,tick};
}
function runRuleInventoryTests(core,D,L,Routes){
 const x=core(D,Routes),b={folderId:"control",writerId:"writer",rootId:"root",ownerApproved:true,mode:"RULE_METADATA_ONLY",pageSize:500},good={id:"checkpoint",name:"NOVEL_V5_PRIVATE_CHECKPOINT",mimeType:"application/json",ownedByMe:true,shared:false,trashed:false,parents:["control"],appProperties:{novelV5Writer:"writer",novelV5Scope:"inventory_user"},version:"1"};
 const f=(id,name,parent,mime="text/plain",version="1")=>({id,name,mimeType:mime,version,parents:[parent]});
 const list=[good,{...good,id:"foreign",appProperties:{novelV5Writer:"other",novelV5Scope:"inventory_user"}},{...good,id:"untagged",appProperties:null},f("private","暫存.txt","root"),f("control","control","root","application/vnd.google-apps.folder"),f("nested","陌生工作區","root","application/vnd.google-apps.folder"),f("inner","深層","nested","application/vnd.google-apps.folder"),f("doc","121_章.txt","inner")];
 let start=0,opts,changeOpts,mode="normal";const api={Files:{list:o=>{opts=o;return {files:o.pageToken?[f("late","新文件","inner")]:list,nextPageToken:o.pageToken?undefined:"p2",...(mode==="incomplete"?{incompleteSearch:true}:{})};}},Changes:{getStartPageToken:()=>{start++;return {startPageToken:"c0"}},list:(t,o)=>{changeOpts=o;return {changes:[{fileId:"checkpoint",file:good},{fileId:"private",file:f("private","改名.txt","root","text/plain","2")},{fileId:"new",file:f("new","根目錄新稿","root")},{fileId:"gone",removed:true}],newStartPageToken:"c1"};}},Drives:{list:()=>({drives:[]})}};
 const p=x.provider(api,b),checks=[],ok=(n,v)=>{if(!v)throw Error(n);checks.push(n)},fails=fn=>{try{fn();return false}catch(e){return true}};
 let state=L.init("user",p.start("user"),"e1");
 ok("start token acquired before listing",start===1&&state.phase==="LIST");
 let page=p.list("user",null);
 ok("only verified own checkpoint excluded",!page.items.some(a=>a.id==="checkpoint")&&page.items.some(a=>a.id==="foreign")&&page.items.some(a=>a.id==="untagged"));
 ok("root and temporary name visible",page.items.some(a=>a.id==="private"));
 ok("metadata scope no known-folder filter",opts.q==="trashed = false"&&opts.corpora==="user"&&opts.pageSize===500&&opts.fields.includes("appProperties"));
 state=L.listPage(state,state.revision,state.listCursor,page);
 ok("initial page not complete",state.phase==="LIST"&&!state.complete);
 state=L.listPage(state,state.revision,state.listCursor,p.list("user",state.listCursor));
 ok("last list page still replay required",state.phase==="REPLAY"&&!state.complete);
 state=L.changes(state,state.revision,state.changeCursor,p.changes("user",state.changeCursor));
 ok("catch-up records new root file, rename and unavailable",state.rows.new&&state.rows.private.version==="2"&&state.rows.gone.status==="UNAVAILABLE_KEEP_HISTORY"&&!state.rows.checkpoint);
 ok("change scope full user",changeOpts.includeRemoved&&changeOpts.includeCorpusRemovals);
 const table={schema:1,revision:1,rules:[]},r=x.report(state,b,table,{after:null,limit:4});
 ok("metadata complete distinct from overall",r.metadataCoverage==="USER_LIST_AND_REPLAY_COMPLETE"&&r.overall==="PARTIAL"&&r.sharedDriveCoverage==="NOT_ASSESSED");
 ok("report has explicit unknowns and control folder",r.counts.UNCLASSIFIED===6&&r.counts.CONTROL_FOLDER_IDENTIFIED===1);
 const a=x.report(state,b,table,{after:null,limit:200});const row=a.page.find(v=>v.id==="doc");
 ok("deep path reconstructed from parent IDs",row.location.status==="ROOT_RESOLVED"&&row.location.names.join("/") === "陌生工作區/深層");
 ok("bounded report paging",r.page.length===4&&r.nextAfter===r.page[3].id&&x.report(state,b,table,{after:r.nextAfter,limit:200,revision:r.revision,routeRevision:1}).page.length===a.page.length-4);
 ok("revision race refuses report continuation",fails(()=>x.report(state,b,table,{after:r.nextAfter,limit:200,revision:r.revision+1})));
 ok("route revision race refuses report continuation",fails(()=>x.report(state,b,table,{after:r.nextAfter,limit:200,routeRevision:2})));
 mode="incomplete";ok("provider incomplete search rejected",fails(()=>p.list("user",null)));mode="normal";
 const missing={...state,rows:{...state.rows,inner:{...state.rows.inner,parents:["not_observed"]}}};ok("missing ancestor retained for review",x.report(missing,b,table,{after:null,limit:200}).page.find(v=>v.id==="doc").location.status==="PARENT_NOT_OBSERVED");
 const cyc={...state,rows:{...state.rows,inner:{...state.rows.inner,parents:["nested"]},nested:{...state.rows.nested,parents:["inner"]}}};ok("cycle retained for review",x.report(cyc,b,table,{after:null,limit:200}).page.find(v=>v.id==="doc").location.status==="ANCESTRY_CYCLE");
 const inc={...state,complete:false};ok("partial remains incomplete",x.report(inc,b,table,{after:null,limit:200}).metadataCoverage==="INCOMPLETE");
 ok("explicit permission binding",fails(()=>x.provider(api,{...b,ownerApproved:false})));
 const k="a".repeat(64),stage={...f("stage","V6_RAW_"+k+".txt","raw"),ownedByMe:true,shared:false,trashed:false,size:"10",appProperties:{novelV6Writer:"writer",novelV6Intent:k}};
 const checkpoint={...good,id:"journal",parents:["journalFolder"],trashed:false,appProperties:{novelV5Writer:"writer",novelV5Scope:"v6_transfer_journal"}};
 const binding={...b,verifiedArtifactBindings:{transfer:{verifiedBinding:true,writerId:"writer",journalFolderId:"journalFolder"}}};
 ok("bound V6 checkpoint excluded; unbound or unrelated file visible",x.checkpoint(checkpoint,binding)&&!x.checkpoint(checkpoint,b)&&!x.checkpoint({...checkpoint,name:"my notes.json"},binding));
 ok("workspace private catalogs avoid self-generated change loop only under verified transfer journal binding",["v6_workspace_pair_plan","v6_workspace_pair","v6_workspace_decision_queue","v6_workspace_exception_catalog"].every(scope=>{const f={...checkpoint,appProperties:{novelV5Writer:"writer",novelV5Scope:scope}};return x.checkpoint(f,binding)&&!x.checkpoint(f,b)&&!x.checkpoint({...f,parents:["root"]},binding)&&!x.checkpoint({...f,shared:true},binding)&&!x.checkpoint({...f,appProperties:{...f.appProperties,novelV5Writer:"other"}},binding);}));
 const freshQueue={...checkpoint,id:"newQueue",appProperties:{novelV5Writer:"writer",novelV5Scope:"v6_workspace_decision_queue"}},fakeQueue={...freshQueue,id:"foreignQueue",parents:["root"]};
 const queueProvider=x.provider({...api,Changes:{...api.Changes,list:()=>({changes:[{fileId:freshQueue.id,file:freshQueue},{fileId:fakeQueue.id,file:fakeQueue}],newStartPageToken:"next"})}},binding);
 ok("new own queue checkpoints omitted from live replay, foreign lookalike remains visible",queueProvider.changes("user","c0").items.length===1&&queueProvider.changes("user","c0").items[0].id==="foreignQueue");

 const sharedCheckpoint={...good,id:"sharedCheckpoint",appProperties:{novelV5Writer:"writer",novelV5Scope:"v6_shared_drive_A"}},sharedBinding={...b,sharedMetadataApproved:true};
 ok("shared census checkpoint excluded only when opt-in and exact private binding",typeof v6SharedCheckpointScope!=="function"||x.checkpoint(sharedCheckpoint,sharedBinding)&&!x.checkpoint(sharedCheckpoint,b)&&!x.checkpoint({...sharedCheckpoint,driveId:"A"},sharedBinding)&&!x.checkpoint({...sharedCheckpoint,parents:["other"]},sharedBinding)&&!x.checkpoint({...sharedCheckpoint,shared:true},sharedBinding)&&!x.checkpoint({...sharedCheckpoint,appProperties:{...sharedCheckpoint.appProperties,novelV5Writer:"other"}},sharedBinding));
 const queue={...checkpoint,appProperties:{novelV5Writer:"writer",novelV5Scope:"v6_work_index_drive"}},queueBinding={...binding,verifiedArtifactBindings:{...binding.verifiedArtifactBindings,workDrive:{verifiedBinding:true,writerId:"writer",journalFolderId:"journalFolder"}}};
 ok("sealed queue checkpoint filtered by exact writer scope and parent",x.checkpoint(queue,queueBinding)&&!x.checkpoint(queue,binding)&&!x.checkpoint({...queue,parents:["root"]},queueBinding));
 ok("queue name permission or writer changes remain visible",!x.checkpoint({...queue,name:"notes.json"},queueBinding)&&!x.checkpoint({...queue,shared:true},queueBinding)&&!x.checkpoint({...queue,appProperties:{...queue.appProperties,novelV5Writer:"other"}},queueBinding));
 const nb={...binding,verifiedArtifactBindings:{...binding.verifiedArtifactBindings,native:{verifiedBinding:true,writerId:"writer",journalFolderId:"nativeJ"},evidence:{verifiedBinding:true,writerId:"writer",journalFolderId:"evidenceJ"},reading:{verifiedBinding:true,writerId:"writer",journalFolderId:"readingJ"}}};
 ok("native evidence and reading checkpoints excluded only by their bound scopes",[["v6_native_copy","nativeJ"],["v6_native_evidence","evidenceJ"],["v6_reading","readingJ"]].every(([scope,parent])=>{const f={...queue,parents:[parent],appProperties:{novelV5Writer:"writer",novelV5Scope:scope}};return x.checkpoint(f,nb)&&!x.checkpoint(f,binding)&&!x.checkpoint({...f,parents:["root"]},nb);}));
 const ab={...binding,verifiedArtifactBindings:{...binding.verifiedArtifactBindings,libraryAudit:{verifiedBinding:true,writerId:"writer",journalFolderId:"auditJ"}}},ap={...queue,parents:["auditJ"],appProperties:{novelV5Writer:"writer",novelV5Scope:"v6_library_audit"}};
 ok("audit report pages excluded only under matching bound namespace",x.checkpoint(ap,ab)&&!x.checkpoint(ap,binding)&&!x.checkpoint({...ap,shared:true},ab)&&!x.checkpoint({...ap,parents:["root"]},ab));
 const bb={...ab,verifiedArtifactBindings:{...ab.verifiedArtifactBindings,byteAudit:{verifiedBinding:true,writerId:"writer",journalFolderId:"auditJ"}}},bp={...ap,appProperties:{novelV5Writer:"writer",novelV5Scope:"v6_byte_audit"}};
 ok("byte evidence checkpoints excluded only under independent seal",x.checkpoint(bp,bb)&&!x.checkpoint(bp,ab)&&!x.checkpoint({...bp,shared:true},bb)&&!x.checkpoint({...bp,parents:["root"]},bb));

 ok("queue removal or missing metadata not silently ignored",x.provider({...api,Changes:{...api.Changes,list:()=>({changes:[{fileId:"queueGone",removed:true},{fileId:queue.id,file:queue}],newStartPageToken:"c2"})}},queueBinding).changes("user","c1").items.some(x=>x.id==="queueGone"&&x.removed));
 const provider=x.provider({...api,Files:{list:()=>({files:[stage,checkpoint,{...checkpoint,id:"other",parents:["root"]}]})}},binding),p2=provider.list("user",null);
 ok("stage retained with exact minimal origin metadata",p2.items.some(v=>v.id==="stage"&&v.originMeta.tags.novelV6Intent===k&&v.originMeta.size==="10")&&!p2.items.some(v=>v.id==="journal")&&p2.items.some(v=>v.id==="other"));
 let s2=L.init("user","c","e");s2=L.listPage(s2,0,null,p2);s2=L.changes(s2,s2.revision,"c",{items:[],final:"c2"});
 const v={verifiedBinding:true,writerId:"writer",folderId:"raw",receipts:{stage:{status:"PRIVATE_VERIFIED",key:k,objectId:"stage",sourceId:"original",sourceVersion:"3",destinationVersion:"1",name:stage.name,mime:"text/plain",bytes:10,sha256:k,representation:"RAW"}}};
 ok("report separates exact replica from unknown creation",x.report(s2,b,table,{after:null,limit:200,artifactView:v}).page.find(q=>q.id==="stage").status==="PRIVATE_REPLICA_VERIFIED");
 ok("stage without trusted receipt remains review",x.report(s2,b,table,{after:null,limit:200}).page.find(q=>q.id==="stage").status==="MANAGED_ARTIFACT_REVIEW");
 const altered={...s2,rows:{...s2.rows,stage:{...s2.rows.stage,version:"2"}}};
 ok("edited stage cannot disappear from report",x.report(altered,b,table,{after:null,limit:200,artifactView:v}).page.find(q=>q.id==="stage").status==="MANAGED_ARTIFACT_REVIEW");
 const m=p2.items.find(q=>q.id==="stage"),sortKeys=v=>v&&typeof v==="object"?(Array.isArray(v)?v.map(sortKeys):Object.fromEntries(Object.keys(v).sort().map(k=>[k,sortKeys(v[k])]))):v;
 let persisted=sortKeys(s2);persisted.rows.stage.status="VERIFIED_REPRESENTATION";
 let updated=L.changes(persisted,persisted.revision,persisted.changeCursor,{items:[m],final:"c3"});
 ok("canonical persisted origin metadata retains verification",updated.rows.stage.status==="VERIFIED_REPRESENTATION");
 updated=L.changes(updated,updated.revision,updated.changeCursor,{items:[{...m,originMeta:{...m.originMeta,shared:true}}],final:"c4"});
 ok("actual sharing change requires verification again",updated.rows.stage.status!=="VERIFIED_REPRESENTATION");
 return checks;
}

function publishRuleInventorySnapshot(io,b,snapshot){
 if(!b||b.publishPrivateReportApproved!==true||!snapshot||snapshot.overall!=="PARTIAL"||snapshot.nextAfter!==null||!Array.isArray(snapshot.page)||snapshot.page.length!==snapshot.totalLedgerRecords||snapshot.authority!=="METADATA_ONLY_NO_PUBLICATION")throw Error("RULE_PRIVATE_FULL_SNAPSHOT_REQUIRED");
 const body=JSON.stringify(snapshot),digest=io.digest(body),bytes=io.bytes(body);
 if(!/^[a-f0-9]{64}$/.test(digest)||!Number.isSafeInteger(bytes)||bytes<2||bytes>8*1024*1024)throw Error("RULE_REPORT_SIZE_OR_DIGEST_REVIEW");
 const name="NOVEL_RULE_PRIVATE_INVENTORY_REPORT_"+digest+".json";
 let found=io.find(name);
 if(!Array.isArray(found)||found.length>1)throw Error("RULE_REPORT_DUPLICATE_REVIEW");
 let obj=found[0];
 if(!obj)obj=io.create(name,body,digest);
 const check=io.read(obj.id);
 const meta=check&&check.meta;
 if(!meta||meta.id!==obj.id||meta.name!==name||meta.mimeType!=="application/json"||meta.ownedByMe!==true||meta.shared!==false||meta.trashed!==false||meta.driveId||!Array.isArray(meta.parents)||meta.parents.length!==1||meta.parents[0]!==b.folderId||meta.appProperties?.novelV5Writer!==b.writerId||meta.appProperties?.novelV5Scope!=="rule_inventory_report"||meta.appProperties?.novelRuleReportDigest!==digest||check.text!==body||Number(meta.size)!==bytes||io.digest(check.text)!==digest)throw Error("RULE_REPORT_EXACT_PRIVATE_READBACK_REQUIRED");
 return {status:"PRIVATE_INVENTORY_REPORT_READBACK",id:obj.id,sha256:digest,bytes,revision:snapshot.revision,records:snapshot.totalLedgerRecords,metadataCoverage:snapshot.metadataCoverage,overall:"PARTIAL"};
}
function runRuleReportPublishTests(publish){
 let checks=[],ok=(n,x)=>{if(!x)throw Error(n);checks.push(n)},fails=f=>{try{f();return false}catch(e){return true}};
 const b={folderId:"ctrl",writerId:"writer",publishPrivateReportApproved:true},dig="a".repeat(64),s={overall:"PARTIAL",nextAfter:null,page:[{id:"f"}],totalLedgerRecords:1,authority:"METADATA_ONLY_NO_PUBLICATION",revision:3,metadataCoverage:"INCOMPLETE"};
 let objects=[],writes=0;
 const io={digest:()=>dig,bytes:s=>s.length,find:name=>objects.filter(o=>o.meta.name===name).map(o=>({id:o.meta.id})),create:(name,text,digest)=>{writes++;objects.push({meta:{id:"r"+writes,name,mimeType:"application/json",ownedByMe:true,shared:false,trashed:false,parents:[b.folderId],appProperties:{novelV5Writer:b.writerId,novelV5Scope:"rule_inventory_report",novelRuleReportDigest:digest},size:text.length},text});return{id:"r"+writes}},read:id=>objects.find(o=>o.meta.id===id)};
 let r=publish(io,b,s);
 ok("private full report exact readback",r.status==="PRIVATE_INVENTORY_REPORT_READBACK"&&writes===1&&r.records===1);
 ok("replay reuses exact immutable report",publish(io,b,s).id===r.id&&writes===1);
 ok("no unapproved report",fails(()=>publish(io,{...b,publishPrivateReportApproved:false},s)));
 ok("partial page cannot masquerade as full report",fails(()=>publish(io,b,{...s,nextAfter:"f"})));
 objects[0].text+="!";ok("edited report never overwritten",fails(()=>publish(io,b,s))&&writes===1);
 objects[0].text=JSON.stringify(s);objects[0].meta.shared=true;ok("shared report refused",fails(()=>publish(io,b,s)));objects[0].meta.shared=false;
 objects.push(objects[0]);ok("duplicate report refused",fails(()=>publish(io,b,s)));
 return checks;
}

function runRuleCursorTests(make,D,L,R){
 const core=make(D,R),cfg={folderId:"ctrl",writerId:"writer",rootId:"root",ownerApproved:true,mode:"RULE_METADATA_ONLY",pageSize:100},tests=[];
 const ok=(n,x)=>{if(!x)throw Error(n);tests.push(n)},err=(message,code)=>Object.assign(Error(message),{code});
 let state=L.init("user","old","epoch1");
 state=L.listPage(state,state.revision,null,{items:[{id:"keep",name:"keep",mime:"text/plain",parents:["root"],version:"1"}],next:"p2"});
 let mode="expired",calls=0;
 const api={Files:{list:()=>{if(mode==="expired")throw err("Invalid page token",400);if(mode==="unrelated")throw err("invalid query",400);return {files:[]};}},Changes:{getStartPageToken:()=>{calls++;return {startPageToken:"new"}},list:()=>{throw err("Expired page token",410)}},Drives:{list:()=>({drives:[]})}};
 const p=core.provider(api,cfg),store={load:()=>({state}),transaction:(rev,fn)=>{if(rev!==state.revision)throw Error("CAS");state=fn(state);return state;}};
 core.tick(L,store,p,"user","epoch2");ok("invalid list cursor requests rescan without losing rows",state.phase==="RESCAN_REQUIRED"&&state.rows.keep.name==="keep"&&!state.complete);
 core.tick(L,store,p,"user","epoch2");ok("rescan has fresh token and retains old history",state.phase==="LIST"&&state.startToken==="new"&&state.rows.keep.epoch==="epoch1"&&calls===1);
 mode="unrelated";let failed=false,rev=state.revision;try{core.tick(L,store,p,"user","epoch3")}catch(e){failed=true;}ok("unrelated HTTP error does not advance cursor or reset",failed&&state.revision===rev);
 mode="normal";core.tick(L,store,p,"user","epoch3");ok("empty terminal list still needs catch-up",state.phase==="REPLAY"&&!state.complete);
 core.tick(L,store,p,"user","epoch3");ok("expired change token retains history and requests rescan",state.phase==="RESCAN_REQUIRED"&&state.rows.keep);
 const digest="a".repeat(64),report={id:"report",name:"NOVEL_RULE_PRIVATE_INVENTORY_REPORT_"+digest+".json",mimeType:"application/json",ownedByMe:true,shared:false,trashed:false,parents:["ctrl"],appProperties:{novelV5Writer:"writer",novelV5Scope:"rule_inventory_report",novelRuleReportDigest:digest}};
 ok("own exact tagged report excluded",core.checkpoint(report,cfg));
 ok("unverified similar report not excluded",!core.checkpoint({...report,appProperties:{...report.appProperties,novelRuleReportDigest:"b".repeat(64)}},cfg));
 return tests;
}
if(typeof module!=='undefined')module.exports={createRuleInventory,runRuleInventoryTests,publishRuleInventorySnapshot,runRuleReportPublishTests,runRuleCursorTests};
