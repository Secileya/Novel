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

/* V6 separate continuing-scope control reader candidate. Does not configure grants. */
function novelV6ReadScopePolicy_(held,initialize){
 // Caller owns the single script writer lock; no nested lock or trigger.
 if(typeof held!=="function"||held()!==true)throw Error("V6_SCOPE_LOCK_REQUIRED");
 const props=PropertiesService.getScriptProperties(),binding=JSON.parse(props.getProperty("NOVEL_V6_SCOPE_POLICY_BINDING")||"null");
 if(!binding||binding.writerId!==ScriptApp.getScriptId())throw Error("V6_SCOPE_WRITER_REQUIRED");
 const key="NOVEL_V6_PUBLIC_SCOPE_SEAL";
 const digest=bytes=>Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,bytes).map(x=>((x+256)%256).toString(16).padStart(2,"0")).join("");
 const io={
  held,meta:id=>novelV5Call_("drive",()=>Drive.Files.get(id,{fields:"id,name,mimeType,parents,version,size,ownedByMe,shared,trashed,driveId",supportsAllDrives:true})),
  ownerOnly:id=>{const p=novelV5Call_("drive",()=>Drive.Permissions.list(id,{fields:"nextPageToken,permissions(type,role)",supportsAllDrives:true}));return !p.nextPageToken&&Array.isArray(p.permissions)&&p.permissions.length===1&&p.permissions[0].type==="user"&&p.permissions[0].role==="owner";},
  read:id=>{const blob=novelV5Call_("blob",()=>DriveApp.getFileById(id).getBlob()),bytes=blob.getBytes();if(bytes.length>1048576)throw Error("V6_SCOPE_POLICY_SIZE");return {text:blob.getDataAsString("UTF-8"),bytes:bytes.length,digest:digest(bytes)};},
  digestText:s=>digest(Utilities.newBlob(s,"application/json").getBytes()),
  getSeal:()=>JSON.parse(props.getProperty(key)||"null"),
  setSeal:s=>{if(!held())throw Error("V6_SCOPE_LOCK_REQUIRED");props.setProperty(key,JSON.stringify(s));}
 };
 const current=createV6ScopeAuthority().readSealedPolicy(io,binding,initialize===true);
 if(props.getProperty("NOVEL_V6_SCOPE_POLICY_BINDING")===null||JSON.stringify(JSON.parse(props.getProperty("NOVEL_V6_SCOPE_POLICY_BINDING")))!==JSON.stringify(binding))throw Error("V6_SCOPE_BINDING_CHANGED");
 return current;
}
