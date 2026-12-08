/* Explicit, one-project-at-a-time reading candidate. No trigger/public writes.
 * HTML is a downloadable reading edition; Drive browser preview is unverified.
 */
function novelV5RunPrivateReadingIsolated(projectId){
 if(projectId!==undefined&&!/^p[0-9]{5,}$/.test(projectId))throw Error('reading project required');
 var props=PropertiesService.getScriptProperties(),writer=ScriptApp.getScriptId(),S=NovelV5Store,V=NovelV5;
 var k='NOVEL_V5_PRIVATE_READING_CONFIG',ak='NOVEL_V5_PRIVATE_ARCHIVE_CONFIG',cfg=JSON.parse(props.getProperty(k)||'null'),archive=JSON.parse(props.getProperty(ak)||'null');
 if(!cfg||cfg.enabled!==true||cfg.ownerApproved!==true||cfg.mode!=='PRIVATE_READING_ONLY'||cfg.writerId!==writer||!Number.isSafeInteger(cfg.revision)||cfg.revision<1||!Array.isArray(cfg.projectIds)||cfg.projectIds.some(x=>!/^p[0-9]{5,}$/.test(x))||projectId!==undefined&&!cfg.projectIds.includes(projectId)&&cfg.autoApprovedArchiveProjects!==true||!archive||archive.enabled!==true||archive.ownerApproved!==true||archive.mode!=='PRIVATE_PROJECT_ARCHIVE_ONLY'||archive.writerId!==writer||archive.controlFolderId!==cfg.controlFolderId||archive.rootId!==cfg.rootId)throw Error('reading scope required');
 var seal=S.canonical([cfg,archive]),current=()=>S.canonical([JSON.parse(props.getProperty(k)||'null'),JSON.parse(props.getProperty(ak)||'null')])===seal;
 if(novelV5ActiveBudget_)throw Error('nested reading budget');
 var retry='NOVEL_V5_READING_RETRY_AT',budget=NovelV5Budget.create(()=>Date.now(),()=>props.getProperty(retry),u=>props.setProperty(retry,String(u)),{ms:180000,fetch:0,drive:280,blob:150});novelV5ActiveBudget_=budget;
 try{
  budget.check();var io=novelV5PrivateIO_(cfg.controlFolderId,writer),held=false;
  var result=io.lock(()=>{
   held=true;
   try{
    var scoped=Object.assign({},io,{lock:f=>f()}),control=S.build(scoped,'control'),h=control.loadHeader(),reg=h&&V.validate(h.state.registry),automatic=projectId===undefined;
    if(!reg)throw Error('reading registry unavailable');
    var ms=S.build(scoped,NovelV5ProjectArchive.SCOPE),m=ms.load();if(!m)return {status:'READING_ARCHIVE_PENDING',overall:'PARTIAL'};
    if(automatic)projectId=NovelV5Reading.selectProject(reg,m.state,cfg,props.getProperty('NOVEL_V5_READING_AFTER'));
    if(!projectId)return {status:'READING_NO_APPROVED_PROJECT',overall:'PARTIAL'};
    var project=reg.projects.find(x=>x.id===projectId&&x.kind==='creative_project');if(!project)throw Error('reading project unavailable');
    var view=NovelV5Reading.manifestView(S,m.state,project);if(!view.folderId)return {status:'READING_ARCHIVE_PENDING',overall:'PARTIAL'};
    var adapter=novelV5ProjectArchiveServices_(S,io,()=>held,writer,cfg.controlFolderId,budget),sourceReader=novelV5PublicationServices_(view.folderId,writer,()=>held,io),prov=NovelV5Provenance.build(S,S.build(scoped,NovelV5Provenance.SCOPE),io.digest,()=>held);
    adapter.verifyTarget(archive,project,{folderId:view.folderId,projectId});
    var book=NovelV5Reading.build(S,S.build(scoped,NovelV5Reading.SCOPE),{held:()=>held,approved:()=>held&&current(),policySeal:()=>current()?seal:'revoked',manifestMatches:v=>{var a=ms.loadHeader(),c=control.loadHeader();return a&&a.state.revision===v.revision&&c&&c.state.registry.revision===reg.revision;},digestText:io.digest,digestBytes:sourceReader.digestBytes,encode:t=>Utilities.newBlob(t,'text/plain').getBytes(),decode:b=>Utilities.newBlob(b).getDataAsString('UTF-8'),
     readArchived:r=>{budget.reserve({drive:70,blob:35,fetch:0},30000);return sourceReader.readPrivate({objectId:r.objectId,key:r.identity,mime:r.mime,bytes:r.bytes,sha256:r.sha256});},
     folderFor:(p,v,g)=>adapter.readingFolder(archive,p,v,g),preserve:(t,key,b,r,g,n)=>adapter.preserveReading(archive,project,view,t,key,b,r,g,n),
     recordDerived:w=>{var d=w.destination;prov.recordDerived({...w,destination:{provider:'drive',scope:'user',id:d.objectId,version:d.destinationVersion,parentId:d.parentId,mime:d.mime,ownerOnly:true,sha256:d.sha256,bytes:d.bytes,readbackVerified:true}});}
    });
    var r=book.step(project,view);if(automatic)props.setProperty('NOVEL_V5_READING_AFTER',projectId);
    // Index ID is only returned to the owner in the private execution log.
    return Object.assign({},r,{overall:'PARTIAL'});
   }finally{held=false;}
  });
  console.log(JSON.stringify(result));return result;
 }catch(e){if(e&&e.v5Deferred)return {status:'READING_DEFERRED',reason:e.message,retryAt:e.retryAt||null,requests:budget.counts(),overall:'PARTIAL'};throw e;}
 finally{novelV5ActiveBudget_=null;}
}
