/* Apps Script V8 private persistence adapter. Not automatically installed.
 * Set only in a dedicated verified writer project; do not use the same folder
 * from independent script projects. This adapter uses Drive service, not UrlFetch.
 */
function novelV5PrivateIO_(folderId,writerId){
 if(ScriptApp.getScriptId()!==writerId)throw Error('wrong writer script');
 var props=PropertiesService.getScriptProperties(),prefix='NOVEL_V5_HEAD_';
 function privateFolder(){
  var m=novelV5Call_('drive',()=>Drive.Files.get(folderId,{fields:'id,mimeType,ownedByMe,shared,trashed,driveId',supportsAllDrives:true}));
  if(m.id!==folderId||m.trashed||m.mimeType!=='application/vnd.google-apps.folder'||m.ownedByMe!==true||m.shared!==false||m.driveId)throw Error('private control folder not verified');
  var p=novelV5Call_('drive',()=>Drive.Permissions.list(folderId,{fields:'nextPageToken,permissions(type,role)',supportsAllDrives:true}));
  if(p.nextPageToken||!p.permissions||p.permissions.length!==1||p.permissions[0].type!=='user'||p.permissions[0].role!=='owner')throw Error('control permissions not owner-only');
 }
 function digest(raw){return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,raw,Utilities.Charset.UTF_8).map(x=>('0'+((x+256)%256).toString(16)).slice(-2)).join('');}
 return {
  digest:digest,
  lock:function(fn){var l=LockService.getScriptLock();if(!l.tryLock(5000))throw Error('writer busy');try{privateFolder();return fn();}finally{l.releaseLock();}},
  head:function(scope){var v=props.getProperty(prefix+scope);return v?JSON.parse(v):null;},
  setHead:function(scope,ptr){props.setProperty(prefix+scope,JSON.stringify(ptr));},
  put:function(scope,raw){
   var f=novelV5Call_('drive',()=>Drive.Files.create({name:'NOVEL_V5_PRIVATE_CHECKPOINT',parents:[folderId],mimeType:'application/json',appProperties:{novelV5Writer:writerId,novelV5Scope:scope}},Utilities.newBlob(raw,'application/json'),{fields:'id'}));
   return f.id;
  },
  get:function(id){
   var m=novelV5Call_('drive',()=>Drive.Files.get(id,{fields:'id,parents,trashed,appProperties,shared,ownedByMe',supportsAllDrives:true}));
   if(m.trashed||m.shared!==false||m.ownedByMe!==true||(m.parents||[]).length!==1||m.parents[0]!==folderId||!m.appProperties||m.appProperties.novelV5Writer!==writerId)throw Error('checkpoint storage identity changed');
   return novelV5Call_('blob',()=>DriveApp.getFileById(id).getBlob().getDataAsString('UTF-8'));
  }
 };
}
