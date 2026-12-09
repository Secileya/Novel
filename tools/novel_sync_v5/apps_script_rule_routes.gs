/* V3 route-control adapter candidate. No triggers, no automatic writes, no publication grant.
 * Append with rule_upgrade_core.js to a private V3-derived test build only.
 * Existing V3 production functions are not replaced here.
 */
function nsRuleUpgradeMeta_(id) {
  return JSON.parse(nsFetch_('https://www.googleapis.com/drive/v3/files/'+encodeURIComponent(id)+'?fields=id,name,mimeType,parents,version,size,ownedByMe,shared,trashed,driveId', 'get', undefined, true).getContentText());
}
function nsRuleUpgradeReadTable_(c) {
  var p=PropertiesService.getScriptProperties(), id=p.getProperty('NOVEL_RULE_TABLE_ID');
  if(!id)throw Error('ROUTE_BINDING_REQUIRED');
  var prior=c.state.ruleUpgradeAcceptedSeal||null;
  return readReviewedRouteTable({
    meta:nsRuleUpgradeMeta_,
    read:function(id){
      var r=nsStableRead_(id),digest=Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,r.bytes).map(function(v){return ('0'+((v+256)%256).toString(16)).slice(-2)}).join('');
      return {text:nsText_(r.bytes),bytes:r.bytes.length,digest:digest};
    }
  },NovelRuleUpgrade,{fileId:id,controlFolderId:c.state.controlFolder},prior);
}
// Read-only entrypoint: do not modify V3 routes/watch/state or grant public writes.
// This diagnostic checks the actual private table and returns only revision/count.
function novelRuleUpgradeInspectTable(){
  var lock=LockService.getScriptLock();
  if(!lock.tryLock(1000))return {status:'LOCK_BUSY'};
  try{nsIdentity_();var c=nsLoad_(),t=nsRuleUpgradeReadTable_(c);return {status:'PRIVATE_ROUTE_TABLE_READBACK',revision:t.table.revision,count:t.table.rules.length,authority:t.authority};}
  finally{lock.releaseLock();}
}
