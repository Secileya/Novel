/* Drive v3 Advanced Service adapter, no content reads or GitHub writes.
 * Inject Drive, owner-only control folder, digest and single-writer persistence.
 * Shared-drive roster is explicit and must be refreshed; user scope excludes shared drives.
 */
var NovelV5Drive=(function(){
'use strict';
var FIELDS='id,name,mimeType,version,parents,trashed,driveId,shortcutDetails(targetId,targetMimeType)';
function scopeConfig(s){
 if(s==='user')return {scope:s,driveId:null};
 if(typeof s==='string'&&/^shared_[A-Za-z0-9_-]+$/.test(s))return {scope:s,driveId:s.slice(7)};
 throw Error('unsupported scope');
}
function normalized(f){
 if(!f||!f.id)throw Error('missing provider file metadata');
 var v=f.version;
 if(typeof v==='number'&&!Number.isSafeInteger(v))throw Error('unsafe provider version precision');
 if(typeof v!=='string'&&typeof v!=='number')throw Error('missing provider version');
 var m={id:f.id,version:String(v),name:f.name||null,mime:f.mimeType||null,parents:f.parents||[],driveId:f.driveId||null,shortcut:f.shortcutDetails||null};
 // Only metadata needed for origin checks; never persist arbitrary appProperties.
 if(f.ownedByMe!==undefined||f.shared!==undefined||f.appProperties!==undefined||f.size!==undefined){
  var p=f.appProperties||{},tags={};
  ['novelV6Writer','novelV6Intent','novelV6Placement','novelV6Derived','novelV6Native','novelV5Writer','novelV5Scope','novelRuleReportDigest'].forEach(k=>{if(typeof p[k]==='string'&&p[k].length<=200)tags[k]=p[k];});
  m.originMeta={ownedByMe:f.ownedByMe===true,shared:f.shared!==false,trashed:f.trashed!==false,size:f.size===undefined?null:String(f.size),tags:tags};
 }
 return m;
}
function create(D,controlIds,pageSize){
 pageSize=pageSize===undefined?100:pageSize;if(!Number.isSafeInteger(pageSize)||pageSize<1||pageSize>1000)throw Error('invalid inventory page size');
 var controls=new Set(controlIds||[]);
 function control(f){return controls.has(f.id)||(f.parents||[]).some(p=>controls.has(p));}
 function opts(s){var c=scopeConfig(s);return c.driveId?{driveId:c.driveId,supportsAllDrives:true}:{supportsAllDrives:true};}
 function start(s){var r=D.Changes.getStartPageToken(opts(s));if(!r||!r.startPageToken)throw Error('start token missing');return r.startPageToken;}
 function list(s,cursor){
  var c=scopeConfig(s),o=Object.assign(opts(s),{corpora:c.driveId?'drive':'user',includeItemsFromAllDrives:!!c.driveId,spaces:'drive',q:'trashed = false',pageSize,fields:'nextPageToken,incompleteSearch,files('+FIELDS+')'});
  if(cursor)o.pageToken=cursor;
  var r=D.Files.list(o);if(!r||r.incompleteSearch)throw Error('incomplete search');
  return {items:(r.files||[]).filter(f=>!control(f)&&!f.trashed).map(normalized),next:r.nextPageToken||null};
 }
 function changes(s,cursor){
  var c=scopeConfig(s),o=Object.assign(opts(s),{includeItemsFromAllDrives:!!c.driveId,includeRemoved:true,includeCorpusRemovals:true,spaces:'drive',pageSize,fields:'nextPageToken,newStartPageToken,changes(changeType,fileId,removed,driveId,file('+FIELDS+'))'});
  var r=D.Changes.list(cursor,o);if(!r)throw Error('empty change page');
  var rosterChanged=false,items=[];
  (r.changes||[]).forEach(ch=>{
   if(ch.changeType==='drive'){rosterChanged=true;return;}
   if(!ch.fileId)throw Error('unidentified change');
   if(controls.has(ch.fileId)||ch.file&&control(ch.file))return;
   if(ch.removed||ch.file&&ch.file.trashed){items.push({id:ch.fileId,removed:true});return;}
   if(!ch.file||ch.file.id!==ch.fileId)throw Error('unresolved live change; cursor not advanced');
   items.push(normalized(ch.file));
  });
  return {items,next:r.nextPageToken||null,final:r.newStartPageToken||null,rosterChanged};
 }
 function roster(cursor){
  var o={pageSize:100,fields:'nextPageToken,drives(id,name)'};if(cursor)o.pageToken=cursor;
  var r=D.Drives.list(o);return {drives:(r.drives||[]).map(d=>({scope:'shared_'+d.id,id:d.id})),next:r.nextPageToken||null};
 }
 return {start,list,changes,roster};
}
function tick(L,store,provider,scope,epoch){
 var selective=typeof store.loadHeader==='function'&&typeof store.transactionKeys==='function';
 var old=selective?store.loadHeader():store.load();
 if(!old)return store.transaction(null,()=>L.init(scope,provider.start(scope),epoch));
 var s=old.state;
 function mutate(keys,fn){return selective&&keys!==null?store.transactionKeys(s.revision,keys,fn):store.transaction(s.revision,fn);}
 if(s.phase==='RESCAN_REQUIRED')return mutate([],current=>L.restart(current,s.revision,provider.start(scope),epoch));
 if(s.phase==='LIST'){
  var listed=provider.list(scope,s.listCursor);
  return mutate(listed.items.map(x=>x.id),current=>L.listPage(current,s.revision,s.listCursor,listed));
 }
 var page;
 try{page=provider.changes(scope,s.changeCursor);}catch(e){
  if(e&&Number(e.code||e.statusCode)===410)return mutate([],current=>L.invalidate(current,s.revision,'expired change cursor'));
  throw e;
 }
 // A completed live poll with no changes and the same terminal token needs no write.
 if(s.phase==='LIVE'&&s.complete===true&&typeof page.final==='string'&&page.final.length>0&&page.final.length<=4096&&!page.next&&!page.rosterChanged&&!page.incomplete&&Array.isArray(page.items)&&page.items.length===0){
  if(page.final===s.changeCursor)return {status:'NO_CHANGE',revision:s.revision,partial:true};
  if(typeof store.advanceEmpty==='function')return store.advanceEmpty(s.revision,s.changeCursor,page.final);
 }
 // Final replay must check all rows from previous generations. Ordinary pages only touch listed IDs.
 var keys=s.phase==='REPLAY'&&page.final?null:page.items.map(x=>x.id);
 return mutate(keys,current=>{
  var next=L.changes(current,s.revision,s.changeCursor,page);
  if(page.rosterChanged)next.rosterRefreshRequired=true;
  return next;
 });
}
return {create,tick,scopeConfig};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=NovelV5Drive;
