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
  return {cfg:cfg,core:core};
}
function novelRuleUpgradeInventoryStep(){
  var props=PropertiesService.getScriptProperties();
  if(novelV5ActiveBudget_)throw Error('nested budget');
  var key='NOVEL_RULE_INVENTORY_RETRY_AT',budget=NovelV5Budget.create(()=>Date.now(),()=>props.getProperty(key),u=>props.setProperty(key,String(u)),{ms:150000,fetch:0,drive:100,blob:40});
  novelV5ActiveBudget_=budget;
  try{
    var c=nsRuleInventoryConfig_(),cfg=c.cfg;
    var api={Files:{list:o=>novelV5Call_('drive',()=>Drive.Files.list(o))},Changes:{getStartPageToken:o=>novelV5Call_('drive',()=>Drive.Changes.getStartPageToken(o)),list:(t,o)=>novelV5Call_('drive',()=>Drive.Changes.list(t,o))},Drives:{list:o=>novelV5Call_('drive',()=>Drive.Drives.list(o))}};
    var result=NovelV5InventoryRuntime.step(NovelV5Ledger,NovelV5Store,NovelV5Drive,novelV5PrivateIO_(cfg.folderId,cfg.writerId),c.core.provider(api,cfg),Utilities.getUuid());
    return Object.assign({},result,{scope:'USER_CORPUS_ONLY',sharedDriveCoverage:'NOT_ASSESSED',requests:budget.counts()});
  }catch(e){if(e&&e.v5Deferred)return {status:'INVENTORY_DEFERRED',reason:e.message,retryAt:e.retryAt||null,overall:'PARTIAL'};throw e;}
  finally{novelV5ActiveBudget_=null;}
}
