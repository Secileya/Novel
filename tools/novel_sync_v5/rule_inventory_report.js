/* Rule-upgrade metadata inventory: reuse V5 provider/ledger/store. No source body reads or publication. */
function createRuleInventory(D,routeCore){
 const FOLDER="application/vnd.google-apps.folder", CHECKPOINT="NOVEL_V5_PRIVATE_CHECKPOINT";
 const id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,160}$/.test(x)&&!Object.prototype.hasOwnProperty.call(Object.prototype,x);
 const scopes=["inventory_user"];
 function binding(b){if(!b||!id(b.folderId)||!id(b.writerId)||!id(b.rootId)||b.rootId===b.folderId||b.ownerApproved!==true||b.mode!=="RULE_METADATA_ONLY"||!Number.isSafeInteger(b.pageSize)||b.pageSize<1||b.pageSize>1000)throw Error("RULE_INVENTORY_BINDING_REQUIRED");return b;}
 function checkpoint(f,b){return !!(f&&f.name===CHECKPOINT&&f.mimeType==="application/json"&&f.ownedByMe===true&&f.shared===false&&!f.trashed&&!f.driveId&&Array.isArray(f.parents)&&f.parents.length===1&&f.parents[0]===b.folderId&&f.appProperties&&f.appProperties.novelV5Writer===b.writerId&&scopes.includes(f.appProperties.novelV5Scope));}
 function provider(api,b){
  binding(b);
  const fields=o=>({...o,fields:o.fields.replace(/shortcutDetails\(targetId,targetMimeType\)/g,"shortcutDetails(targetId,targetMimeType),ownedByMe,shared,appProperties")});
  const adapted={
   Files:{list:o=>{const r=api.Files.list(fields(o));if(!r||!Array.isArray(r.files||[]))throw Error("RULE_PROVIDER_LIST_INVALID");return {...r,files:(r.files||[]).filter(f=>!checkpoint(f,b))};}},
   Changes:{getStartPageToken:o=>api.Changes.getStartPageToken(o),list:(t,o)=>{const r=api.Changes.list(t,fields(o));if(!r||!Array.isArray(r.changes||[]))throw Error("RULE_PROVIDER_CHANGE_INVALID");return {...r,changes:(r.changes||[]).filter(ch=>!(ch.file&&ch.file.id===ch.fileId&&checkpoint(ch.file,b)))};}},
   Drives:{list:o=>api.Drives.list(o)}
  };
  // No blanket parent, filename, content type or path exclusion. Only this writer's
  // verified persistence objects are excluded to avoid a self-generating change loop.
  return D.create(adapted,[],b.pageSize);
 }
 function report(state,b,table,request){
  binding(b);routeCore.validate(table);
  if(!state||state.schema!==1||state.scope!=="user"||!state.rows||!Number.isSafeInteger(state.revision))throw Error("RULE_INVENTORY_STATE_REQUIRED");
  if(!request||!Number.isSafeInteger(request.limit)||request.limit<1||request.limit>200||request.after!==null&&!id(request.after))throw Error("RULE_REPORT_PAGE_REQUIRED");
  if(request.revision!==undefined&&request.revision!==state.revision)throw Error("RULE_REPORT_REVISION_CHANGED");
  if(request.routeRevision!==undefined&&request.routeRevision!==table.revision)throw Error("RULE_REPORT_ROUTE_REVISION_CHANGED");
  const ids=Object.keys(state.rows).sort();
  if(ids.length>100000)throw Error("RULE_REPORT_REQUIRES_SHARDED_READER");
  const folders=Object.create(null),rows=state.rows,cache=new Map();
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
    const r=routeCore.resolve(table,x,folders);route=r;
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
  return {schema:1,scope:"DRIVE_USER_CORPUS_EXCLUDING_VERIFIED_OWN_CHECKPOINTS",sharedDriveCoverage:"NOT_ASSESSED",revision:state.revision,routeRevision:table.revision,metadataCoverage:state.phase==="LIVE"&&state.complete===true&&!state.rosterRefreshRequired?"USER_LIST_AND_REPLAY_COMPLETE":"INCOMPLETE",totalLedgerRecords:ids.length,counts,ancestryCounts,exclusionPolicy:"Only this writer's owner-only tagged direct checkpoint objects; configured control folder itself is recorded. Other objects are not excluded by name.",page,nextAfter,overall:"PARTIAL",authority:"METADATA_ONLY_NO_PUBLICATION"};
 }
 return {binding,provider,report,checkpoint};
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
 return checks;
}
if(typeof module!=='undefined')module.exports={createRuleInventory,runRuleInventoryTests};
