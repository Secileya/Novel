/* Candidate Git reverse private worker, not in previously staged B.
 * Explicit owner read scope, same private writer/lock, no Git writes,
 * no public content processing, no trigger, no project publication.
 */
function novelV5RunGitPrivateIsolated(){
 var props=PropertiesService.getScriptProperties(),writer=ScriptApp.getScriptId();
 var cfg=()=>props.getProperty('NOVEL_V5_GIT_PRIVATE_ENABLED')==='true'?JSON.parse(props.getProperty('NOVEL_V5_GIT_PRIVATE_CONFIG')||'null'):null;
 var c=NovelV5GitPrivate.config(cfg(),writer),ic=NovelV5GitInventory.config(JSON.parse(props.getProperty('NOVEL_V5_GIT_INVENTORY_CONFIG')||'null'),writer);
 if(props.getProperty('NOVEL_V5_GIT_INVENTORY_ENABLED')!=='true'||ic.folderId!==c.folderId||NS.repo!==c.repository)throw Error('Git private scope mismatch');
 if(novelV5ActiveBudget_)throw Error('nested Git private budget');
 var k='NOVEL_V5_GIT_PRIVATE_RETRY_AT',budget=NovelV5Budget.create(()=>Date.now(),()=>props.getProperty(k),u=>props.setProperty(k,String(u)),{ms:180000,fetch:70,drive:100,blob:60});
 novelV5ActiveBudget_=budget;
 try{
  budget.check();var io=novelV5PrivateIO_(c.folderId,writer),held=false;
  var result=io.lock(()=>{
   held=true;
   try{
    nsIdentity_();var scoped=Object.assign({},io,{lock:f=>f()}),inventory=NovelV5Store.build(scoped,NovelV5GitInventory.SCOPE),work=NovelV5Store.build(scoped,NovelV5GitPrivate.SCOPE);
    var services=novelV5PublicationServices_(c.folderId,writer,()=>held,io),git=NovelV5GitPrivate.provider(p=>nsGh_(p,'get'),nsGitBytes_,nsSha_);
    function checkFolder(){var m=services.meta(c.folderId),p=novelV5Call_('drive',()=>Drive.Permissions.list(c.folderId,{fields:'nextPageToken,permissions(type,role)',supportsAllDrives:true}));
     if(m.id!==c.folderId||m.mimeType!=='application/vnd.google-apps.folder'||m.trashed!==false||m.ownedByMe!==true||m.shared!==false||m.driveId||p.nextPageToken||!p.permissions||p.permissions.length!==1||p.permissions[0].type!=='user'||p.permissions[0].role!=='owner')throw Error('PRIVATE_FOLDER_UNVERIFIED');
    }
    var env={writerId:writer,held:()=>held,currentConfig:()=>{
      if(props.getProperty('NOVEL_V5_GIT_INVENTORY_ENABLED')!=='true'||NovelV5Store.canonical(JSON.parse(props.getProperty('NOVEL_V5_GIT_INVENTORY_CONFIG')||'null'))!==NovelV5Store.canonical(ic))return null;
      return cfg();
     },digestText:io.digest,digestBytes:services.digestBytes,now:()=>Date.now(),git,
     reserve:()=>budget.reserve({drive:30,blob:16,fetch:4},30000),
     preserve:(key,bytes,p,guard)=>{
      checkFolder();guard();
      var q="trashed = false and '"+c.folderId+"' in parents and appProperties has {key='v5PrivateRawKey' and value='"+key+"'}";
      var list=novelV5Call_('drive',()=>Drive.Files.list({q,fields:'nextPageToken,incompleteSearch,files(id)',pageSize:100}));
      if(!list||list.nextPageToken||list.incompleteSearch||!Array.isArray(list.files)||list.files.length>1)throw Error('PRIVATE_RAW_AMBIGUOUS');
      var f=list.files[0];
      if(!f){checkFolder();guard();f=novelV5Call_('drive',()=>Drive.Files.create({name:'NOVEL_V5_GIT_PRIVATE_RAW_'+key,parents:[c.folderId],mimeType:p.mime,appProperties:{v5PrivateRawKey:key,novelV5Writer:writer}},Utilities.newBlob(bytes,p.mime),{fields:'id'}));}
      var proof=Object.assign({},p,{objectId:f.id}),read=services.readPrivate(proof);
      if(read.objectId!==f.id||read.key!==key||read.mime!==p.mime||read.ownerOnly!==true||read.identityVerified!==true||services.digestBytes(read.bytes)!==p.sha256||read.bytes.length!==p.bytes)throw Error('PRIVATE_RAW_READBACK_FAILED');
      return Object.assign(proof,{readbackVerified:true,ownerOnly:true});
     }};
    return NovelV5GitPrivate.step(NovelV5GitInventory,NovelV5Store,inventory,work,env,c);
   }finally{held=false;}
  });
  var safe=Object.assign({},result,{requests:budget.counts()});console.log(JSON.stringify(safe));return safe;
 }catch(e){if(e&&e.v5Deferred)return {status:'GIT_PRIVATE_DEFERRED',reason:e.message,retryAt:e.retryAt||null,requests:budget.counts(),overall:'PARTIAL'};throw e;}
 finally{novelV5ActiveBudget_=null;}
}
