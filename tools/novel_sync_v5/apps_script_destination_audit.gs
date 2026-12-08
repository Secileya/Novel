/* Separately approved audit of managed private destination objects. */
function novelV5RunDestinationAuditIsolated(){
 var props=novelV5UnifiedSeparate_(),writer=ScriptApp.getScriptId(),S=NovelV5Store,k='NOVEL_V5_DESTINATION_AUDIT_CONFIG',ak='NOVEL_V5_PRIVATE_ARCHIVE_CONFIG',current=()=>JSON.parse(props.getProperty(k)||'null'),cfg=NovelV5DestinationAudit.config(current(),writer),archive=JSON.parse(props.getProperty(ak)||'null');
 if(!archive||archive.enabled!==true||archive.ownerApproved!==true||archive.writerId!==writer||archive.controlFolderId!==cfg.controlFolderId||archive.mode!=='PRIVATE_PROJECT_ARCHIVE_ONLY')throw Error('DESTINATION_AUDIT_ARCHIVE_SCOPE');
 var seal=S.canonical(archive),retry='NOVEL_V5_DESTINATION_AUDIT_RETRY_AT';
 if(novelV5ActiveBudget_)throw Error('nested destination audit budget');
 var budget=NovelV5Budget.create(()=>Date.now(),()=>Math.max(novelV5UnifiedCooldown_(props),Number(props.getProperty(retry)||0)),u=>props.setProperty(retry,String(u)),{ms:180000,fetch:0,drive:220,blob:130});novelV5ActiveBudget_=budget;
 try{budget.check();var io=novelV5PrivateIO_(cfg.controlFolderId,writer),held=false;return io.lock(()=>{
  held=true;try{
   var scoped=Object.assign({},io,{lock:f=>f()}),store=n=>S.build(scoped,n),control=store('control').loadHeader(),reg=control&&NovelV5.validate(control.state.registry),sv=novelV5PublicationServices_(cfg.controlFolderId,writer,()=>held,io),adapter=novelV5ProjectArchiveServices_(S,io,()=>held,writer,cfg.controlFolderId,budget),prov=NovelV5Provenance.build(S,store(NovelV5Provenance.SCOPE),io.digest,()=>held);
   if(!reg)throw Error('DESTINATION_AUDIT_REGISTRY');
   var ars=store(NovelV5ProjectArchive.SCOPE),ds=store(NovelV5Reading.SCOPE),as=store('destination_audit');
   var env={writerId:writer,held:()=>held,now:()=>Date.now(),current:()=>S.canonical(JSON.parse(props.getProperty(ak)||'null'))===seal?current():null,digestText:io.digest,digestBytes:sv.digestBytes,cursorGet:()=>io.head('destination_audit_cursor'),cursorSet:v=>io.setHead('destination_audit_cursor',v),
    verifyFolder:t=>{var p=reg.projects.find(x=>x.id===t.projectId&&x.kind==='creative_project');if(!p)throw Error('DESTINATION_AUDIT_PROJECT');
     var target=t.kind==='archive'?t.folderId:(()=>{var f=sv.meta(t.folderId);if(!f||!Array.isArray(f.parents)||f.parents.length!==1)throw Error('DESTINATION_AUDIT_DERIVED_PARENT');return f.parents[0]})();
     adapter.verifyTarget(archive,p,{folderId:target,projectId:p.id});
     if(t.kind==='derived'){var f=sv.meta(t.folderId),a=f.appProperties||{},expected=io.digest(S.canonical(['project-folder-v1',writer,target,p.id]));if(f.parents[0]!==target||a.v5ProjectFolderKey!==expected||a.v5ProjectId!==p.id||a.novelV5Writer!==writer)throw Error('DESTINATION_AUDIT_DERIVED_FOLDER');}},
    read:t=>novelV5PublicationServices_(t.folderId,writer,()=>held,io).readPrivate({objectId:t.objectId,key:t.key,mime:t.mime,bytes:t.bytes,sha256:t.sha256}),provenance:t=>prov.drive(sv.meta(t.objectId)),classifyError:e=>{var msg=String(e&&e.message||'');if(Number(e&&e.code)===404||/\b404\b|File not found:/i.test(msg))return 'DESTINATION_MISSING_REVIEW';if(/^PRIVATE_(?:RAW_|VERSION_)/.test(msg))return 'DESTINATION_CHANGED_REVIEW';if(/^PRIVATE_(?:FOLDER_|PERMISSIONS_)|^PROJECT_(?:FOLDER_NOT_PRIVATE|ARCHIVE_ROOT_NOT_DEDICATED|ARCHIVE_FOLDER_UNVERIFIED|EXISTING_ANCESTRY_INVALID)|^DESTINATION_AUDIT_DERIVED_(?:PARENT|FOLDER)/.test(msg)||Number(e&&e.code)===403)return 'DESTINATION_ACCESS_REVIEW';return null;}
   };
   var result=NovelV5DestinationAudit.build(S,{archive:ars,derived:ds,audit:as},env).step(cfg),safe=Object.assign({},result,{requests:budget.counts()});console.log(JSON.stringify(safe));return safe;
  }finally{held=false;}
 });}catch(e){if(e&&e.v5Deferred)return {status:'DESTINATION_AUDIT_DEFERRED',retryAt:e.retryAt||null,requests:budget.counts(),overall:'PARTIAL'};throw e;}finally{novelV5ActiveBudget_=null;}
}
