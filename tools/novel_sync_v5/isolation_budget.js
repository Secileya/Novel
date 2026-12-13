/* Isolation request budget. Logical service calls, NOT official quota counters.
 * Each entrypoint execution has its own limits. Persistent cooldown only on
 * observed quota responses. No automatic retries of ambiguous writes.
 */
var NovelV5Budget=(function(){
'use strict';
// Provider details are classified, never copied into reports or logs.
var reasons={dailyLimitExceeded:"DAILY_RATE",dailyLimitExceededUnreg:"DAILY_RATE",rateLimitExceeded:"RATE",userRateLimitExceeded:"RATE",sharingRateLimitExceeded:"RATE",quotaExceeded:"RATE",storageQuotaExceeded:"CAPACITY",teamDriveFileLimitExceeded:"CAPACITY",activeItemCreationLimitExceeded:"CAPACITY",downloadQuotaExceeded:"DOWNLOAD_LIMIT",exportSizeLimitExceeded:"EXPORT_LIMIT",insufficientPermissions:"PERMISSION",insufficientFilePermissions:"PERMISSION",authError:"AUTH",accessNotConfigured:"CONFIG",serviceDisabled:"CONFIG",notFound:"NOT_FOUND",backendError:"TRANSIENT",internalError:"TRANSIENT"};
function reasonKind(x){return typeof x==="string"&&Object.prototype.hasOwnProperty.call(reasons,x)?reasons[x]:null;}
function classify(e){
 var n=Number(e&&(e.httpStatus||e.statusCode||e.code)),status=Number.isInteger(n)&&n>=400&&n<=599?n:null,msg=String(e&&e.message||"").slice(0,4096),kind=reasonKind(e&&e.providerReason);
 if(!kind){
  if(/storage.?quota|storage limit|drive storage|儲存空間.*(?:不足|已滿)|activeItemCreationLimitExceeded/i.test(msg))kind="CAPACITY";
  else if(/exportSizeLimitExceeded|export.*(?:size limit|too large)|too large to export/i.test(msg))kind="EXPORT_LIMIT";
  else if(/downloadQuotaExceeded|download quota/i.test(msg))kind="DOWNLOAD_LIMIT";
  else if(/accessNotConfigured|serviceDisabled|(?:api|service).*(?:not enabled|not configured|has not been used)|advanced.*service.*disabled|服務.*未啟用/i.test(msg))kind="CONFIG";
  else if(status===401||/authError|invalid credentials|login required|unauthenticated|authorization is required|授權.*(?:必要|需要)/i.test(msg))kind="AUTH";
  else if(status===429||/rateLimitExceeded|quotaExceeded|quota|rate.limit|too many requests|too many times|resource.exhausted|配額|叫用.*次數過多|服務.*次數過多/i.test(msg))kind=/daily|per day|one day|一天|單日|每日/i.test(msg)?"DAILY_RATE":"RATE";
  else if(status===403||/insufficient.*permissions|permission denied|access denied|forbidden|沒有權限|權限不足/i.test(msg))kind="PERMISSION";
  else if(status===404||/file not found/i.test(msg))kind="NOT_FOUND";
  else if(status>=500||/backendError|internalError|temporarily unavailable|service unavailable|timed out|timeout/i.test(msg))kind="TRANSIENT";
  else if(status===400)kind="BAD_REQUEST";
  else kind="UNKNOWN";
 }
 return {kind:kind,httpStatus:status,delay:kind==="DAILY_RATE"?3600000:kind==="RATE"||kind==="DOWNLOAD_LIMIT"?60000:0};
}
function rate(e){return classify(e).delay;}
function safeOperation(x){return typeof x==="string"&&/^(ROOT_METADATA|GENERATE_IDS|LAYOUT_CREATE|LAYOUT_ACL|LAYOUT_BLOB_READ|FILE_METADATA|FILE_PERMISSIONS|SOURCE_EXPORT|SOURCE_DOWNLOAD|PRIVATE_DOWNLOAD|PRIVATE_CREATE|PRIVATE_ALLOCATE)$/.test(x)?x:null;}
function safeLane(x){return ["fetch","drive","blob"].indexOf(x)>=0?x:null;}
function diagnostic(e,operation,lane){
 var c=classify(e),known=e&&e.v6ProviderDiagnostic,kinds=["DAILY_RATE","RATE","CAPACITY","DOWNLOAD_LIMIT","EXPORT_LIMIT","PERMISSION","AUTH","CONFIG","NOT_FOUND","TRANSIENT","BAD_REQUEST","UNKNOWN","LOCAL_BUDGET","LOCAL_COOLDOWN","SHARED_COOLDOWN","HTTP_RATE","HTTP_RETRY_AFTER"];
 if(known&&kinds.indexOf(known.kind)>=0)c={kind:known.kind,httpStatus:Number.isInteger(known.httpStatus)&&known.httpStatus>=400&&known.httpStatus<=599?known.httpStatus:null};
 return {kind:c.kind,httpStatus:c.httpStatus,lane:safeLane(known&&known.lane)||safeLane(lane),operation:safeOperation(known&&known.operation)||safeOperation(operation)};
}
function stop(reason,until,details){var e=Error(reason);e.v5Deferred=true;e.retryAt=until||0;e.v6ProviderDiagnostic=details||{kind:"LOCAL_BUDGET",httpStatus:null,lane:null,operation:null};return e;}
function tag(e,operation,lane){var x=e&&typeof e==="object"?e:Error("PROVIDER_ERROR");x.v6ProviderDiagnostic=diagnostic(x,operation,lane);return x;}
function create(now,readCooldown,writeCooldown,limits,shared){
 var start=now(),used={fetch:0,drive:0,blob:0},blocked=false;
 if(shared&& (typeof shared.read!=='function'||typeof shared.write!=='function'))throw Error('invalid shared budget');
 function defer(reason,delay,lane,details){blocked=true;var until=delay?now()+delay:0;if(until){if(shared&&lane)until=Math.max(until,Number(shared.read(lane)||0));until=Math.max(until,Number(readCooldown()||0));if(shared&&lane)shared.write(lane,until);writeCooldown(until);}throw stop(reason,until,details);}
 function sharedCheck(lane){if(!shared)return;var until=Number(shared.read(lane)||0);if(!Number.isFinite(until)||until<0)throw Error('invalid shared cooldown');if(until>now())throw stop('ISOLATION_SHARED_COOLDOWN',until,{kind:'SHARED_COOLDOWN',httpStatus:null,lane:safeLane(lane),operation:null});}
 function check(){
  if(blocked)throw stop('ISOLATION_ALREADY_DEFERRED');
  var until=Number(readCooldown()||0);
  if(Number.isFinite(until)&&until>now())throw stop('ISOLATION_COOLDOWN',until,{kind:'LOCAL_COOLDOWN',httpStatus:null,lane:null,operation:null});
  if(now()-start>=limits.ms)defer('ISOLATION_TIME_BUDGET',0);
 }
 function before(lane){check();if(!Object.prototype.hasOwnProperty.call(used,lane))throw Error('unknown budget lane');sharedCheck(lane);if(used[lane]>=limits[lane])defer('ISOLATION_'+lane.toUpperCase()+'_BUDGET',0);used[lane]++;}
 function call(lane,fn,operation){try{before(lane);return fn();}catch(e){var x=tag(e,operation,lane);if(x.v5Deferred)throw x;var delay=rate(x);if(delay)defer('ISOLATION_PROVIDER_RATE_LIMIT',delay,lane,x.v6ProviderDiagnostic);throw x;}}
 function http(code,headers,providerReason,operation){
  var h={};Object.keys(headers||{}).forEach(k=>h[k.toLowerCase()]=String(headers[k]));
  var c=classify({httpStatus:code,providerReason:providerReason});
  if(code!==429&&!(code===403&&(c.delay>0||h['x-ratelimit-remaining']==='0'||h['retry-after']))&&!(code===503&&h['retry-after']))return;
  if(["CAPACITY","EXPORT_LIMIT","PERMISSION","AUTH","CONFIG"].indexOf(reasonKind(providerReason))>=0)return;
  var delay=Math.max(60000,c.delay),retry=h['retry-after'];
  if(retry){var sec=Number(retry),when=Date.parse(retry);if(Number.isFinite(sec)&&sec>=0)delay=Math.max(delay,sec*1000);else if(Number.isFinite(when))delay=Math.max(delay,when-now());}
  var reset=Number(h['x-ratelimit-reset']);if(Number.isFinite(reset)&&reset>0)delay=Math.max(delay,reset*1000-now());
  defer('ISOLATION_HTTP_RATE_LIMIT',delay,'fetch',{kind:c.delay?c.kind:code===503?"HTTP_RETRY_AFTER":"HTTP_RATE",httpStatus:code,lane:"fetch",operation:safeOperation(operation)});
 }
 function reserve(need,ms){
  check();if(!need||!Number.isSafeInteger(ms)||ms<0||Object.keys(need).some(k=>!Object.prototype.hasOwnProperty.call(used,k)||!Number.isSafeInteger(need[k])||need[k]<0))throw Error('invalid budget reserve');
  Object.keys(need).filter(k=>need[k]>0).forEach(sharedCheck);
  if(limits.ms-(now()-start)<ms||Object.keys(need).some(k=>used[k]+need[k]>limits[k]))defer('ISOLATION_INSUFFICIENT_READBACK_RESERVE',0);
 }
 return {call,http,reserve,check,counts:()=>Object.assign({},used)};
}
return {create,rate,classify,diagnostic,reasonKind};
})();
var novelV5ActiveBudget_=null;
function novelV5Call_(lane,fn,operation){if(!novelV5ActiveBudget_)throw Error('isolation budget required');return novelV5ActiveBudget_.call(lane,fn,operation);}
if(typeof module!=='undefined'&&module.exports)module.exports=NovelV5Budget;
