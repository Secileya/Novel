/* Unified private dispatcher. Scheduling only: never issues read/publication
 * authority. Each existing runner must independently validate its own policy.
 * Single bounded lane per call, no trigger or automatic paid processing. */
var NovelV5Unified=(function(){
'use strict';
var LANES=['drive_inventory','git_inventory','drive_raw','git_raw','drive_classify','git_classify','drive_register','git_register','drive_archive','git_archive','reading'],id=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,160}$/.test(x);
function config(c,writer){
 if(!c||c.enabled!==true||c.ownerApproved!==true||c.mode!=='PRIVATE_UNIFIED_ONLY'||c.writerId!==writer||!id(writer)||!id(c.controlFolderId)||!Number.isSafeInteger(c.revision)||c.revision<1||!Array.isArray(c.lanes)||!c.lanes.length||c.lanes.some(x=>!LANES.includes(x))||new Set(c.lanes).size!==c.lanes.length)throw Error('UNIFIED_CONFIG_REQUIRED');
 return c;
}
function claim(S,env,c){
 config(c,env.writerId);if(!env.held())throw Error('UNIFIED_DISPATCH_LOCK');
 var now=env.now(),current=env.getState(),seal=env.digest(S.canonical(c));
 if(current&&current.active&&current.active.until>now)return {status:'UNIFIED_BUSY',until:current.active.until};
 var cooldown=env.cooldown();if(cooldown>now)return {status:'UNIFIED_COOLDOWN',until:cooldown};
 var next=current&&current.seal===seal&&Number.isSafeInteger(current.next)&&current.next>=0?current.next%c.lanes.length:0;
 // Skip disabled/not-configured lanes, never create permissions. A changed
 // scope is a hold; a busy lease blocks even after policy config is edited.
 for(var i=0;i<c.lanes.length;i++){
  var n=(next+i)%c.lanes.length,lane=c.lanes[n];
  if(!env.ready(lane,c))continue;
  var nonce=env.nonce();if(!id(nonce))throw Error('UNIFIED_NONCE');
  var ticket={lane,nonce,until:now+600000},state={seal,next:(n+1)%c.lanes.length,active:ticket};
  env.setState(state);if(S.canonical(env.getState())!==S.canonical(state))throw Error('UNIFIED_LEASE_READBACK');
  return {status:'UNIFIED_LANE_CLAIMED',ticket,seal};
 }
 return {status:'UNIFIED_NO_APPROVED_LANE'};
}
function finish(S,env,claim,result){
 if(!env.held())throw Error('UNIFIED_DISPATCH_LOCK');
 var x=env.getState();if(!x||x.seal!==claim.seal||S.canonical(x.active)!==S.canonical(claim.ticket))return {status:'UNIFIED_LEASE_REPLACED'};
 var s={seal:x.seal,next:x.next,active:null,last:{lane:claim.ticket.lane,status:typeof result.status==='string'&&/^[A-Z0-9_]{1,100}$/.test(result.status)?result.status:'UNIFIED_LANE_REVIEW'}};
 env.setState(s);if(S.canonical(env.getState())!==S.canonical(s))throw Error('UNIFIED_FINISH_READBACK');
 return s.last;
}
return {LANES,config,claim,finish};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=NovelV5Unified;
