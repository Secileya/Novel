/* Private raw worker entrypoint, separate from metadata and A transport.
 * No public writes or trigger. Uses same inventory namespace and writer lock.
 */
function novelV5RunPrivateSourceIsolated(selectedSourceId){
 var props=PropertiesService.getScriptProperties(),writer=ScriptApp.getScriptId();
 if(props.getProperty('NOVEL_V5_PRIVATE_SOURCE_ENABLED')!=='true')throw Error('private source isolation disabled');
 var getCfg=()=>props.getProperty('NOVEL_V5_PRIVATE_SOURCE_ENABLED')==='true'?NovelV5Source.config(JSON.parse(props.getProperty('NOVEL_V5_PRIVATE_SOURCE_CONFIG')||'null'),writer):null;
 var c=getCfg();if(!c)throw Error('private source isolation disabled');var ic=NovelV5InventoryRuntime.config(JSON.parse(props.getProperty('NOVEL_V5_INVENTORY_CONFIG')||'null'),writer);
 if(c.folderId!==ic.folderId||JSON.stringify(c.controlIds.slice().sort())!==JSON.stringify(ic.controlIds.slice().sort()))throw Error('inventory and private source scope mismatch');
 if(novelV5ActiveBudget_)throw Error('nested budget');
 var k='NOVEL_V5_INVENTORY_DRIVE_RETRY_AT',budget=NovelV5Budget.create(()=>Date.now(),()=>props.getProperty(k),u=>props.setProperty(k,String(u)),{ms:180000,fetch:0,drive:180,blob:100});
 novelV5ActiveBudget_=budget;
 try{
  budget.check();
  var io=novelV5PrivateIO_(c.folderId,writer);
  var result=NovelV5InventoryRuntime.withStore(NovelV5Store,io,store=>{
   var root=null,now=()=>Date.now(),nonce=Utilities.getUuid(),heldJob=null;
   function meta(id){return novelV5Call_('drive',()=>Drive.Files.get(id,{fields:'id,name,mimeType,version,parents,modifiedTime,size,sha256Checksum,trashed,ownedByMe,shared,driveId,shortcutDetails,capabilities(canDownload),appProperties',supportsAllDrives:true}));}
   function digest(bytes){return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,bytes).map(x=>('0'+((x+256)%256).toString(16)).slice(-2)).join('');}
   function raw(id){return novelV5Call_('blob',()=>DriveApp.getFileById(id).getBlob().getBytes());}
   var provenance=typeof NovelV5Provenance==='undefined'?null:NovelV5Provenance.build(NovelV5Store,NovelV5Store.build(Object.assign({},io,{lock:f=>f()}),NovelV5Provenance.SCOPE),io.digest,()=>true);
   var env={now,provenance:provenance?provenance.drive:null,currentConfig:getCfg,rootId:()=>{if(!root)root=meta('root').id;return root;},meta,readRaw:m=>raw(m.id),digestText:io.digest,digestBytes:digest,
    leaseValid:job=>heldJob===job&&job.leaseNonce===nonce&&job.metadata.work&&job.metadata.work.nonce===nonce&&job.metadata.work.expires>now(),
    preserve:(key,bytes,mime,guard)=>{
     if(typeof NovelV5RawIntent!=='undefined'&&typeof novelV5RawIntentServices_==='function'){
      var sv=novelV5PublicationServices_(c.folderId,writer,()=>!!heldJob,io);
      budget.reserve({drive:70,blob:35,fetch:0},30000);
      return novelV5RawIntentServices_(NovelV5Store,io,c.folderId,writer,()=>!!heldJob,sv,budget).preserve(key,bytes,{key,sha256:digest(bytes),bytes:bytes.length,mime},guard);
     }
     budget.reserve({drive:8,blob:4,fetch:0},20000);if(guard)guard();
     var q="trashed = false and '"+c.folderId+"' in parents and appProperties has {key='v5PrivateRawKey' and value='"+key+"'}";
     var list=novelV5Call_('drive',()=>Drive.Files.list({q,fields:'nextPageToken,incompleteSearch,files(id)',pageSize:100}));
     if(list.nextPageToken||list.incompleteSearch||(list.files||[]).length>1)throw Error('ambiguous private raw');
     var f=(list.files||[])[0]||novelV5Call_('drive',()=>Drive.Files.create({name:'NOVEL_V5_PRIVATE_RAW_'+key,parents:[c.folderId],mimeType:mime,appProperties:{v5PrivateRawKey:key,novelV5Writer:writer}},Utilities.newBlob(bytes,mime),{fields:'id'}));
     var m=meta(f.id);
     if(m.trashed||m.shared!==false||m.ownedByMe!==true||m.mimeType!==mime||!m.parents||m.parents.length!==1||m.parents[0]!==c.folderId||!m.appProperties||m.appProperties.v5PrivateRawKey!==key||m.appProperties.novelV5Writer!==writer)throw Error('private raw object identity mismatch');
     var read=raw(f.id),again=meta(f.id);
     if(String(m.version)!==String(again.version)||again.shared!==false||again.ownedByMe!==true||JSON.stringify(m.parents)!==JSON.stringify(again.parents)||digest(read)!==digest(bytes)||read.length!==bytes.length)throw Error('private raw readback mismatch');
     return {objectId:f.id,sha256:digest(read),bytes:read.length,readbackVerified:true};
    }};
   var idleKey='inventory_user_private_idle',stored=io.head(idleKey);
   function seal(v){return io.digest(JSON.stringify([v.revision,v.policyRevision,v.until]));}
   var idle=stored&&stored.checksum===seal(stored)?stored:null;
   var process=job=>{heldJob=job;try{return NovelV5Source.process(env,c,job);}finally{heldJob=null;}};
   // Selected synthetic fixture never claims an unrelated row. Ordinary B
   // callers retain the existing rotation behavior.
   if(selectedSourceId!==undefined&&!c.rules.some(r=>r.effect==='allow'&&r.sourceId===selectedSourceId))throw Error('selected source not explicitly approved');
   var result=selectedSourceId===undefined?NovelV5Work.next(store,'private_worker',nonce,now,240000,process,idle,{policyRevision:c.revision}):NovelV5Work.selected(store,'private_worker',nonce,now,240000,process,selectedSourceId,{policyRevision:c.revision});
   if(result.status==='IDLE'){
    var hint={revision:result.revision,policyRevision:c.revision,until:result.until};hint.checksum=seal(hint);io.setHead(idleKey,hint);
   }
   return result;
  });
  var safe={status:result.status,requests:budget.counts(),overall:'PARTIAL'};console.log(JSON.stringify(safe));return safe;
 }catch(e){if(e&&e.v5Deferred){var safe={status:'PRIVATE_SOURCE_DEFERRED',reason:e.message,retryAt:e.retryAt||null,requests:budget.counts()};console.log(JSON.stringify(safe));return safe;}throw e;}
 finally{novelV5ActiveBudget_=null;}
}
