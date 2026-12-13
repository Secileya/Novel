/* Isolation request budget. Logical service calls, NOT official quota counters.
 * Each entrypoint execution has its own limits. Persistent cooldown only on
 * observed quota responses. No automatic retries of ambiguous writes.
 */
var NovelV5Budget=(function(){
'use strict';
function stop(reason,until){var e=Error(reason);e.v5Deferred=true;e.retryAt=until||0;return e;}
function rate(e){
 var status=Number(e&&(e.httpStatus||e.statusCode||e.code)),msg=String(e&&e.message||'');
 if(status===429||/quota|rate.limit|too many requests|too many times|resource.exhausted|配額|叫用.*次數過多|服務.*次數過多/i.test(msg)){
  var daily=/daily|per day|一天|單日|每日/i.test(msg);
  return daily?3600000:60000;
 }
 return 0;
}
function create(now,readCooldown,writeCooldown,limits,shared){
 var start=now(),used={fetch:0,drive:0,blob:0},blocked=false;
 if(shared&& (typeof shared.read!=='function'||typeof shared.write!=='function'))throw Error('invalid shared budget');
 function defer(reason,delay,lane){blocked=true;var until=delay?now()+delay:0;if(until){if(shared&&lane)until=Math.max(until,Number(shared.read(lane)||0));until=Math.max(until,Number(readCooldown()||0));if(shared&&lane)shared.write(lane,until);writeCooldown(until);}throw stop(reason,until);}
 function sharedCheck(lane){if(!shared)return;var until=Number(shared.read(lane)||0);if(!Number.isFinite(until)||until<0)throw Error('invalid shared cooldown');if(until>now())throw stop('ISOLATION_SHARED_COOLDOWN',until);}
 function check(){
  if(blocked)throw stop('ISOLATION_ALREADY_DEFERRED');
  var until=Number(readCooldown()||0);
  if(Number.isFinite(until)&&until>now())throw stop('ISOLATION_COOLDOWN',until);
  if(now()-start>=limits.ms)defer('ISOLATION_TIME_BUDGET',0);
 }
 function before(lane){check();if(!Object.prototype.hasOwnProperty.call(used,lane))throw Error('unknown budget lane');sharedCheck(lane);if(used[lane]>=limits[lane])defer('ISOLATION_'+lane.toUpperCase()+'_BUDGET',0);used[lane]++;}
 function call(lane,fn){before(lane);try{return fn();}catch(e){if(e&&e.v5Deferred)throw e;var delay=rate(e);if(delay)defer('ISOLATION_PROVIDER_RATE_LIMIT',delay,lane);throw e;}}
 function http(code,headers){
  var h={};Object.keys(headers||{}).forEach(k=>h[k.toLowerCase()]=String(headers[k]));
  if(code!==429&&!(code===403&&(h['x-ratelimit-remaining']==='0'||h['retry-after']))&&!(code===503&&h['retry-after']))return;
  var delay=60000,retry=h['retry-after'];
  if(retry){var sec=Number(retry),when=Date.parse(retry);if(Number.isFinite(sec)&&sec>=0)delay=Math.max(delay,sec*1000);else if(Number.isFinite(when))delay=Math.max(delay,when-now());}
  var reset=Number(h['x-ratelimit-reset']);if(Number.isFinite(reset)&&reset>0)delay=Math.max(delay,reset*1000-now());
  defer('ISOLATION_HTTP_RATE_LIMIT',delay,'fetch');
 }
 function reserve(need,ms){
  check();if(!need||!Number.isSafeInteger(ms)||ms<0||Object.keys(need).some(k=>!Object.prototype.hasOwnProperty.call(used,k)||!Number.isSafeInteger(need[k])||need[k]<0))throw Error('invalid budget reserve');
  Object.keys(need).filter(k=>need[k]>0).forEach(sharedCheck);
  if(limits.ms-(now()-start)<ms||Object.keys(need).some(k=>used[k]+need[k]>limits[k]))defer('ISOLATION_INSUFFICIENT_READBACK_RESERVE',0);
 }
 return {call,http,reserve,check,counts:()=>Object.assign({},used)};
}
return {create,rate};
})();
var novelV5ActiveBudget_=null;
function novelV5Call_(lane,fn){if(!novelV5ActiveBudget_)throw Error('isolation budget required');return novelV5ActiveBudget_.call(lane,fn);}
if(typeof module!=='undefined'&&module.exports)module.exports=NovelV5Budget;
