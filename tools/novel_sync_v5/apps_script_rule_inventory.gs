/* Read-only source inventory diagnostic candidate. Uses existing V5 private
 * ledger/store/runtime under isolated writer lock; never calls V3 transfers.
 * Requires Advanced Drive v3 and explicit private folder binding.
 */
function nsRuleInventoryConfig_(){
  var props=PropertiesService.getScriptProperties();
  var cfg=JSON.parse(props.getProperty('NOVEL_RULE_INVENTORY_CONFIG')||'null');
  if(!cfg||cfg.writerId!==ScriptApp.getScriptId())throw Error('RULE_INVENTORY_WRITER_REQUIRED');
  var actual=novelV5Call_('drive',()=>Drive.Files.get('root',{fields:'id'}));
  if(!actual||actual.id!==cfg.rootId)throw Error('RULE_INVENTORY_ROOT_MISMATCH');
  var core=createRuleInventory(NovelV5Drive,NovelRuleUpgrade);core.binding(cfg);
  if(cfg.separateStorageConfirmed!==true)throw Error('separate inventory storage required');
  var seal=JSON.stringify({writerId:cfg.writerId,folderId:cfg.folderId,rootId:cfg.rootId}),stored=props.getProperty('NOVEL_RULE_INVENTORY_STORAGE_BINDING');
  if(stored&&stored!==seal)throw Error('inventory storage binding changed; preserve old state');
  if(!stored&&props.getProperty('NOVEL_V5_HEAD_RULE_UPGRADE_inventory_user'))throw Error('existing inventory pointer requires storage binding recovery');
  return {cfg:cfg,core:core,storageSeal:seal};
}

function nsRuleInventoryIO_(c){
  var cfg=c.cfg,base=novelV5PrivateIO_(cfg.folderId,cfg.writerId),props=PropertiesService.getScriptProperties();
  return Object.assign({},base,{
    lock:function(fn){return base.lock(function(){
      var stored=props.getProperty('NOVEL_RULE_INVENTORY_STORAGE_BINDING');
      if(stored&&stored!==c.storageSeal)throw Error('inventory storage binding changed');
      if(!stored){if(props.getProperty('NOVEL_V5_HEAD_RULE_UPGRADE_inventory_user'))throw Error('inventory storage seal missing');props.setProperty('NOVEL_RULE_INVENTORY_STORAGE_BINDING',c.storageSeal);}
      if(props.getProperty('NOVEL_RULE_INVENTORY_STORAGE_BINDING')!==c.storageSeal)throw Error('inventory binding readback');
      return fn();
    });},
    head:function(scope){return base.head('RULE_UPGRADE_'+scope);},
    setHead:function(scope,value){return base.setHead('RULE_UPGRADE_'+scope,value);}
  });
}
function novelRuleUpgradeInventoryStep(){
  var props=PropertiesService.getScriptProperties();
  if(novelV5ActiveBudget_)throw Error('nested budget');
  var key='NOVEL_RULE_INVENTORY_RETRY_AT',budget=NovelV5Budget.create(()=>Date.now(),()=>props.getProperty(key),u=>props.setProperty(key,String(u)),{ms:150000,fetch:0,drive:100,blob:40});
  novelV5ActiveBudget_=budget;
  try{
    var c=nsRuleInventoryConfig_(),cfg=c.cfg;
    var api={Files:{list:o=>novelV5Call_('drive',()=>Drive.Files.list(o))},Changes:{getStartPageToken:o=>novelV5Call_('drive',()=>Drive.Changes.getStartPageToken(o)),list:(t,o)=>novelV5Call_('drive',()=>Drive.Changes.list(t,o))},Drives:{list:o=>novelV5Call_('drive',()=>Drive.Drives.list(o))}};
    var result=NovelV5InventoryRuntime.step(NovelV5Ledger,NovelV5Store,{tick:c.core.tick},nsRuleInventoryIO_(c),c.core.provider(api,cfg),Utilities.getUuid());
    return Object.assign({},result,{scope:'USER_CORPUS_ONLY',sharedDriveCoverage:'NOT_ASSESSED',requests:budget.counts()});
  }catch(e){if(e&&e.v5Deferred)return {status:'INVENTORY_DEFERRED',reason:e.message,retryAt:e.retryAt||null,overall:'PARTIAL'};throw e;}
  finally{novelV5ActiveBudget_=null;}
}

/* Explicit immutable private report export: no source body read, no public writes.
 * The optional route table must be bound to a private exact file. Without it,
 * all unclassified files remain visible; no route is inferred or approved.
 */
function novelRuleUpgradePublishInventoryReport(){
  var props=PropertiesService.getScriptProperties();
  if(novelV5ActiveBudget_)throw Error('nested budget');
  var key='NOVEL_RULE_INVENTORY_RETRY_AT',budget=NovelV5Budget.create(()=>Date.now(),()=>props.getProperty(key),u=>props.setProperty(key,String(u)),{ms:180000,fetch:0,drive:100,blob:48});
  novelV5ActiveBudget_=budget;
  try{
    var c=nsRuleInventoryConfig_(),cfg=c.cfg;
    if(cfg.publishPrivateReportApproved!==true)throw Error('private report approval required');
    var io=nsRuleInventoryIO_(c);
    var metadataFields='id,name,mimeType,parents,version,size,ownedByMe,shared,trashed,driveId,appProperties';
    function meta(id){return novelV5Call_('drive',()=>Drive.Files.get(id,{fields:metadataFields,supportsAllDrives:true}));}
    function stableRead(id){
      var first=meta(id);
      if(first.ownedByMe!==true||first.shared!==false||first.trashed||first.driveId||Number(first.size)>8*1024*1024||!Number.isSafeInteger(Number(first.size)))throw Error('private report read authority');
      var blob=novelV5Call_('blob',()=>DriveApp.getFileById(id).getBlob()),text=blob.getDataAsString('UTF-8'),after=meta(id);
      if(JSON.stringify(first)!==JSON.stringify(after)||blob.getBytes().length!==Number(first.size))throw Error('private report read race');
      return {meta:after,text:text,bytes:blob.getBytes().length,digest:io.digest(text)};
    }
    return NovelV5InventoryRuntime.withStore(NovelV5Store,io,function(store){
      var inventory=store.load();
      if(!inventory)throw Error('inventory not started');
      var table={schema:1,revision:1,rules:[]},routeMode='NO_CONFIGURED_ROUTES',seal=null;
      if(cfg.routeFileId||cfg.routeControlFolderId){
        var sealKey='NOVEL_RULE_INVENTORY_ROUTE_SEAL',old=JSON.parse(props.getProperty(sealKey)||'null');
        var r=readReviewedRouteTable({meta:meta,read:stableRead},NovelRuleUpgrade,{fileId:cfg.routeFileId,controlFolderId:cfg.routeControlFolderId},old);
        table=r.table;seal=r.seal;routeMode='REVIEWED_ROUTE_TABLE';
      }else if(props.getProperty('NOVEL_RULE_INVENTORY_ROUTE_SEAL'))throw Error('previous route binding removed; review required');
      var snap=c.core.report(inventory.state,cfg,table,{after:null,limit:Math.max(1,Object.keys(inventory.state.rows).length),fullSnapshot:true});
      snap.routeMode=routeMode;
      if(seal)snap.routeTableDigest=seal.digest;
      var reportIO={
        digest:io.digest,bytes:s=>Utilities.newBlob(s,'application/json').getBytes().length,
        find:function(name){
          var r=novelV5Call_('drive',()=>Drive.Files.list({q:"'"+cfg.folderId+"' in parents and trashed = false and name = '"+name+"'",fields:'nextPageToken,incompleteSearch,files(id)',pageSize:2,spaces:'drive'}));
          if(r.incompleteSearch||r.nextPageToken)throw Error('report lookup incomplete');
          return r.files||[];
        },
        create:function(name,text,digest){return novelV5Call_('drive',()=>Drive.Files.create({name:name,parents:[cfg.folderId],mimeType:'application/json',appProperties:{novelV5Writer:cfg.writerId,novelV5Scope:'rule_inventory_report',novelRuleReportDigest:digest}},Utilities.newBlob(text,'application/json'),{fields:'id'}));},
        read:stableRead
      };
      var plan=buildRuleReportParts(snap,reportIO,2*1024*1024,500);
      var progressKey='NOVEL_RULE_INVENTORY_REPORT_PROGRESS',progress=JSON.parse(props.getProperty(progressKey)||'null');
      if(progress&&progress.seed!==plan.seed)progress=null; // previous immutable parts remain; never mix snapshots
      var report=stepRuleReportParts(plan,progress,function(part){return publishRuleInventorySnapshot(reportIO,cfg,part);});
      props.setProperty(progressKey,JSON.stringify(report.progress));
      if(props.getProperty(progressKey)!==JSON.stringify(report.progress))throw Error('report progress readback');
      if(seal){props.setProperty('NOVEL_RULE_INVENTORY_ROUTE_SEAL',JSON.stringify(seal));if(props.getProperty('NOVEL_RULE_INVENTORY_ROUTE_SEAL')!==JSON.stringify(seal))throw Error('route seal readback');}
      return Object.assign({},report,{requests:budget.counts()});
    });
  }catch(e){if(e&&e.v5Deferred)return {status:'REPORT_DEFERRED',reason:e.message,retryAt:e.retryAt||null,overall:'PARTIAL'};throw e;}
  finally{novelV5ActiveBudget_=null;}
}
