/* Explicit private reader lookup and edited derivative preservation. */
function novelV5ReadingAccessContext_(operation,projectId){
 var props=novelV5UnifiedSeparate_(),writer=ScriptApp.getScriptId(),S=NovelV5Store,V=NovelV5,R=NovelV5Reading,ak='NOVEL_V5_PRIVATE_ARCHIVE_CONFIG',rk='NOVEL_V5_PRIVATE_READING_CONFIG',ek='NOVEL_V5_EDITED_DERIVATIVE_CONFIG',parse=k=>JSON.parse(props.getProperty(k)||'null'),archive=parse(ak),reading=parse(rk),edit=operation==='edit'?NovelV5ReadingAccess.editConfig(parse(ek),writer):null;
 if(!archive||archive.enabled!==true||archive.ownerApproved!==true||archive.mode!=='PRIVATE_PROJECT_ARCHIVE_ONLY'||archive.writerId!==writer||!reading||reading.enabled!==true||reading.ownerApproved!==true||reading.mode!=='PRIVATE_READING_ONLY'||reading.writerId!==writer||reading.controlFolderId!==archive.controlFolderId||reading.rootId!==archive.rootId||!Array.isArray(reading.projectIds)||edit&&edit.controlFolderId!==archive.controlFolderId)throw Error('READING_ACCESS_SCOPE');
 if(edit)projectId=edit.projectId;
 var seal=S.canonical([archive,reading,edit]),folder=archive.controlFolderId,retry='NOVEL_V5_READING_RETRY_AT';
 function approved(){return S.canonical([parse(ak),parse(rk),edit?parse(ek):null])===seal;}
 if(novelV5ActiveBudget_)throw Error('nested reading access budget');
 var budget=NovelV5Budget.create(()=>Date.now(),()=>novelV5UnifiedCooldown_(props),u=>props.setProperty(retry,String(u)),{ms:180000,fetch:0,drive:320,blob:180});novelV5ActiveBudget_=budget;
 try{budget.check();var io=novelV5PrivateIO_(folder,writer),held=false;return io.lock(()=>{
  held=true;try{
   if(!approved())throw Error('READING_ACCESS_CHANGED');
   var scoped=Object.assign({},io,{lock:f=>f()}),store=n=>S.build(scoped,n),ch=store('control').loadHeader(),reg=ch&&V.validate(ch.state.registry),ms=store(NovelV5ProjectArchive.SCOPE),ds=store(R.SCOPE),m=ms.load(),d=ds.load();
   if(!reg||!m||!d)return {status:'READING_ENTRANCE_PENDING',overall:'PARTIAL'};
   if(projectId===undefined)projectId=R.selectProject(reg,m.state,reading,props.getProperty('NOVEL_V5_READING_ENTRANCE_AFTER'));
   if(!projectId)return {status:'READING_NO_APPROVED_PROJECT',overall:'PARTIAL'};
   var project=reg.projects.find(x=>x.id===projectId&&x.kind==='creative_project');
   if(!project||reading.autoApprovedArchiveProjects!==true&&!reading.projectIds.includes(projectId))throw Error('READING_ACCESS_PROJECT');
   var view=R.manifestView(S,m.state,project);if(!view.folderId)return {status:'READING_ENTRANCE_PENDING',overall:'PARTIAL'};
   var sv=novelV5PublicationServices_(folder,writer,()=>held,io),adapter=novelV5ProjectArchiveServices_(S,io,()=>held,writer,folder,budget),prov=NovelV5Provenance.build(S,store(NovelV5Provenance.SCOPE),io.digest,()=>held),audit=NovelV5PublicationStorage.build(S,io,()=>held,'edited_derivative_review');
   function verifyFolder(p,v,f){
    adapter.verifyTarget(archive,p,{folderId:v.folderId,projectId:p.id});
    var x=sv.meta(f),a=x&&x.appProperties||{},key=io.digest(S.canonical(['project-folder-v1',writer,v.folderId,p.id]));
    if(!x||x.mimeType!==NovelV5ProjectArchive.FOLDER||x.ownedByMe!==true||x.shared!==false||x.trashed!==false||x.driveId||!x.parents||x.parents.length!==1||x.parents[0]!==v.folderId||a.v5ProjectFolderKey!==key||a.v5ProjectId!==p.id||a.novelV5Writer!==writer)throw Error('READING_ACCESS_DERIVED_FOLDER');
   }
   var env={held:()=>held,approved,digestText:io.digest,digestBytes:sv.digestBytes,encode:t=>Utilities.newBlob(t,'text/plain').getBytes(),verifyFolder,read:r=>novelV5PublicationServices_(r.folderId,writer,()=>held,io).readPrivate({objectId:r.objectId,key:r.key,mime:'text/html',bytes:r.bytes,sha256:r.sha256}),provenance:id=>prov.drive(sv.meta(id)),unchanged:()=>S.canonical(io.head(NovelV5ProjectArchive.SCOPE))===S.canonical(m.ptr)&&S.canonical(io.head(R.SCOPE))===S.canonical(d.ptr)&&S.canonical(io.head('control'))===S.canonical(ch.ptr)};
   var result;
   if(edit){
    var matches=Object.values(d.state.rows).filter(r=>r.objectId===edit.objectId&&r.projectId===project.id&&r.readbackVerified===true&&r.authority==='DERIVED_ONLY');
    if(matches.length!==1)throw Error('EDITED_DERIVATIVE_RECEIPT_REQUIRED');
    var r=matches[0];
    result=NovelV5ReadingAccess.preserveEdit(S,Object.assign({},env,{writerId:writer,verifyFolder:x=>verifyFolder(project,view,x.folderId),meta:sv.meta,provenance:prov.drive,read:x=>novelV5PublicationServices_(x.parentId,writer,()=>held,io).readPrivate(x),get:audit.getJournal,put:audit.putJournal,
     preserve:(key,b,p,g)=>{budget.reserve({drive:70,blob:35,fetch:0},30000);return novelV5RawIntentServices_(S,io,folder,writer,()=>held,sv,budget,'NOVEL_V5_DERIVATIVE_EDIT_'+key+'.html').preserve(key,b,p,g);},verifySaved:p=>{var b=sv.readPrivate(p);return b.version===p.destinationVersion&&sv.digestBytes(b.bytes)===p.sha256;}
    }),edit,r);
   }else{result=NovelV5ReadingAccess.resolve(S,R,env,project,view,d.state.rows);props.setProperty('NOVEL_V5_READING_ENTRANCE_AFTER',projectId);}
   var safe=Object.assign({},result,{requests:budget.counts()});console.log(JSON.stringify(safe));return safe;
  }finally{held=false;}
 });}catch(e){if(e&&e.v5Deferred)return {status:'READING_ACCESS_DEFERRED',retryAt:e.retryAt||null,requests:budget.counts(),overall:'PARTIAL'};throw e;}finally{novelV5ActiveBudget_=null;}
}
function novelV5GetPrivateReadingEntrance(){return novelV5ReadingAccessContext_('open');}
function novelV5PreserveEditedDerivative(){return novelV5ReadingAccessContext_('edit');}
