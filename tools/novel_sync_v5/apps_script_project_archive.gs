/* Private project archive provider adapter. All writes require outer owner
 * policy and writer lock. Never uses a public repo or existing Canon folder.
 */
function novelV5ProjectArchiveServices_(S,io,held,writer,controlFolder,budget){
 var audit=NovelV5PublicationStorage.build(S,io,held,'project_folder_intent');
 var service=novelV5PublicationServices_(controlFolder,writer,held,io);
 function status(e){var n=Number(e&&(e.httpStatus||e.statusCode||e.code));if(Number.isFinite(n)&&n>0)return n;var m=String(e&&e.message||'');return /\b404\b|File not found:/i.test(m)?404:/\b409\b|already exists/i.test(m)?409:0;}
 function privateFolder(id){
  if(!held())throw Error('PROJECT_FOLDER_LOCK');var m=service.meta(id),p=novelV5Call_('drive',()=>Drive.Permissions.list(id,{fields:'nextPageToken,permissions(type,role)',supportsAllDrives:true}));
  if(!m||m.id!==id||m.mimeType!==NovelV5ProjectArchive.FOLDER||m.ownedByMe!==true||m.shared!==false||m.trashed!==false||m.driveId||!p||p.nextPageToken||!Array.isArray(p.permissions)||p.permissions.length!==1||p.permissions[0].type!=='user'||p.permissions[0].role!=='owner')throw Error('PROJECT_FOLDER_NOT_PRIVATE');
  return m;
 }
 function verifyRoot(id){
  var m=privateFolder(id),root=service.meta('root');
  if(id===controlFolder||id===root.id||!Array.isArray(m.parents)||m.parents.length!==1||m.parents[0]!==root.id||root.shared!==false||root.ownedByMe!==true||root.driveId)throw Error('PROJECT_ARCHIVE_ROOT_NOT_DEDICATED');
 }
 var fenv={held,digestText:io.digest,getJournal:audit.getJournal,putJournal:audit.putJournal,verifyRoot,
  allocate:()=>{var r=novelV5Call_('drive',()=>Drive.Files.generateIds({count:1,space:'drive',type:'files'}));if(!r||!Array.isArray(r.ids)||r.ids.length!==1)throw Error('PROJECT_FOLDER_ALLOCATE');return r.ids[0];},
  find:id=>{try{return service.meta(id);}catch(e){if(e&&e.v5Deferred)throw e;if(status(e)===404)return null;throw e;}},
  createFolder:(id,parent,p,key)=>novelV5Call_('drive',()=>Drive.Files.create({id,name:p.id+'_'+p.title,parents:[parent],mimeType:NovelV5ProjectArchive.FOLDER,appProperties:{v5ProjectId:p.id,v5ProjectFolderKey:key,novelV5Writer:writer}},null,{fields:'id'})),
  readFolder:id=>{var m=privateFolder(id),a=m.appProperties||{};return {id:m.id,parentId:m.parents&&m.parents.length===1?m.parents[0]:null,mime:m.mimeType,ownerOnly:true,identityVerified:true,projectId:a.v5ProjectId,key:a.v5ProjectFolderKey,writer:a.novelV5Writer};},
  isConflict:e=>status(e)===409};
 function checkParent(c,p,id){
  var plan=NovelV5ProjectArchive.parentPlan(c,p);
  if(id!==plan.parentId)throw Error('PROJECT_PARENT_MISMATCH');
  if(!plan.adopted){verifyRoot(id);return;}
  var root=service.meta('root'),seen=new Set(),cur=id;
  for(var i=0;i<16;i++){
   if(cur===controlFolder||cur===c.rootId||cur===root.id||seen.has(cur))throw Error('PROJECT_EXISTING_ANCESTRY_INVALID');
   seen.add(cur);var m=privateFolder(cur);
   if(!Array.isArray(m.parents)||m.parents.length!==1)throw Error('PROJECT_EXISTING_ANCESTRY_INVALID');
   if(m.parents[0]===root.id){if(root.shared!==false||root.ownedByMe!==true||root.driveId||root.trashed!==false)throw Error('PROJECT_ROOT_UNVERIFIED');return;}
   cur=m.parents[0];
  }throw Error('PROJECT_EXISTING_ANCESTRY_DEPTH_REVIEW');
 }
 function folderFor(c,p,guard,expectedFolder){if(c.writerId!==writer||c.controlFolderId!==controlFolder)throw Error('PROJECT_ARCHIVE_WRITER');budget.reserve({drive:60,blob:25,fetch:8},30000);var plan=NovelV5ProjectArchive.parentPlan(c,p),e=Object.assign({},fenv,{verifyRoot:id=>checkParent(c,p,id)});checkParent(c,p,plan.parentId);NovelV5ProjectArchive.bindParent(S,e,writer,p,plan.parentId,guard);if(plan.adopted)e.createFolder=(id,parent,p,key)=>novelV5Call_('drive',()=>Drive.Files.create({id,name:'V5_來源原件_'+p.id,parents:[parent],mimeType:NovelV5ProjectArchive.FOLDER,appProperties:{v5ProjectId:p.id,v5ProjectFolderKey:key,novelV5Writer:writer}},null,{fields:'id'}));return Object.assign({},NovelV5ProjectArchive.folder(S,e,plan.parentId,p,writer,guard,expectedFolder),{rootId:plan.parentId,archiveConfig:c,project:p});}
 function preserve(target,key,bytes,rep,guard,source){
  var folder=target.folderId,reader=novelV5PublicationServices_(folder,writer,held,io);
  function check(){guard();checkParent(target.archiveConfig,target.project,target.rootId);var f=fenv.readFolder(folder);if(f.parentId!==target.rootId||f.projectId!==target.projectId||f.key!==target.key||f.writer!==writer)throw Error('PROJECT_ARCHIVE_FOLDER_MOVED');}
  var name=String(source&&source.name||'來源原件').normalize('NFKC').replace(/[\/\\\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,'_').trim().slice(0,150)||'來源原件';
  var at=name.lastIndexOf('.'),suffix='__'+key.slice(0,16);name=at>0&&name.length-at<=12?name.slice(0,at)+suffix+name.slice(at):name+suffix;
  check();return novelV5RawIntentServices_(S,io,folder,writer,held,reader,budget,name).preserve(key,bytes,rep,check);
 }
 function verifyTarget(c,p,target){
  if(c.writerId!==writer||c.controlFolderId!==controlFolder||target.projectId!==p.id)throw Error('PROJECT_ARCHIVE_WRITER');
  var plan=NovelV5ProjectArchive.parentPlan(c,p);checkParent(c,p,plan.parentId);
  var key=io.digest(S.canonical(['project-folder-v1',writer,plan.parentId,p.id])),f=fenv.readFolder(target.folderId),j=audit.getJournal(key);
  if(!j||j.status!=='FOLDER_VERIFIED'||j.objectId!==target.folderId||f.parentId!==plan.parentId||f.projectId!==p.id||f.key!==key||f.writer!==writer)throw Error('PROJECT_ARCHIVE_FOLDER_UNVERIFIED');
  return true;
 }
 function readingFolder(c,p,view,guard){
  function parentCheck(id){if(id!==view.folderId)throw Error('READING_PARENT');verifyTarget(c,p,{folderId:id,projectId:p.id});}
  var renv=Object.assign({},fenv,{verifyRoot:parentCheck,createFolder:(id,parent,p,key)=>novelV5Call_('drive',()=>Drive.Files.create({id,name:'V5_閱讀衍生',parents:[parent],mimeType:NovelV5ProjectArchive.FOLDER,appProperties:{v5ProjectId:p.id,v5ProjectFolderKey:key,novelV5Writer:writer}},null,{fields:'id'}))});
  guard();return Object.assign({},NovelV5ProjectArchive.folder(S,renv,view.folderId,p,writer,guard),{parentId:view.folderId});
 }
 function preserveReading(c,p,view,target,key,bytes,rep,guard,source){
  var reader=novelV5PublicationServices_(target.folderId,writer,held,io);
  function check(){guard();verifyTarget(c,p,{folderId:view.folderId,projectId:p.id});var f=fenv.readFolder(target.folderId);if(f.parentId!==view.folderId||f.projectId!==p.id||f.key!==target.key||f.writer!==writer)throw Error('READING_FOLDER_MOVED');}
  var name=String(source.name||'閱讀版.html').normalize('NFKC').replace(/[\/\\\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,'_').slice(0,150).replace(/\.html$/i,'')+'__'+key.slice(0,12)+'.html';
  check();return novelV5RawIntentServices_(S,io,target.folderId,writer,held,reader,budget,name).preserve(key,bytes,rep,check);
 }
 return {folderFor,preserve,verifyTarget,readingFolder,preserveReading};
}
