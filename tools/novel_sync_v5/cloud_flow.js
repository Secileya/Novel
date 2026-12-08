/* Owner-approved synthetic acceptance controller. One bounded runner per call.
 * No trigger, no production grant, no implicit authorization, no full gate claim.
 * Lease protects the controller; each runner keeps its separate writer lock. */
var NovelV5CloudFlow=(function(){
'use strict';
var plan=['inventory','raw:known_text','raw:new_text','raw:new_png','register:new_text','archive:known_text','archive:new_text','archive:new_png','reading','reading','verify'];
function config(c,F,w){F.config(c,w);if(c.autoVersionMutationApproved!==true)throw Error('CLOUD_FLOW_MUTATION_APPROVAL_REQUIRED');return c;}
function claim(S,env,c,F){
 config(c,F,env.writerId);if(!env.held()||!env.allowed())throw Error('CLOUD_FLOW_SCOPE');
 var seal=env.digest(S.canonical(c)),now=env.now(),state=env.get(),cool=env.cooldown();
 if(state&&state.seal!==seal)throw Error('CLOUD_FLOW_CONFIG_CHANGED');
 if(state&&state.active&&state.active.until>now)return {status:'CLOUD_FLOW_BUSY',retryAt:state.active.until};
 if(cool>now)return {status:'CLOUD_FLOW_COOLDOWN',retryAt:cool};
 var s=state||{seal,phase:'setup',cursor:0,cycles:0,active:null};
 if(!['setup','v1','mutate','v2','done'].includes(s.phase)||!Number.isSafeInteger(s.cursor)||s.cursor<0||s.cursor>=plan.length||!Number.isSafeInteger(s.cycles)||s.cycles<0)throw Error('CLOUD_FLOW_STATE_INVALID');
 if(s.phase==='done')return {status:'CLOUD_FLOW_SYNTHETIC_PRIVATE_VERIFIED',overall:'PARTIAL'};
 if(s.phase!=='setup'&&!env.prepared())throw Error('CLOUD_FLOW_SETUP_CHANGED');
 var task=s.phase==='setup'?'setup':s.phase==='mutate'?'mutate':plan[s.cursor],ticket={nonce:env.nonce(),task,phase:s.phase,until:now+600000};
 if(typeof ticket.nonce!=='string'||!/^[A-Za-z0-9_-]{1,160}$/.test(ticket.nonce))throw Error('CLOUD_FLOW_NONCE');
 s=Object.assign({},s,{active:ticket});env.set(s);if(S.canonical(env.get())!==S.canonical(s))throw Error('CLOUD_FLOW_LEASE_READBACK');
 return {status:'CLOUD_FLOW_CLAIMED',ticket,seal};
}
function finish(S,env,claim,r){
 if(!env.held())throw Error('CLOUD_FLOW_LOCK');var s=env.get(),t=claim.ticket;
 if(!s||s.seal!==claim.seal||S.canonical(s.active)!==S.canonical(t))return {status:'CLOUD_FLOW_LEASE_REPLACED',overall:'PARTIAL'};
 var status=typeof r.status==='string'&&/^[A-Z0-9_]{1,100}$/.test(r.status)?r.status:'CLOUD_FLOW_REVIEW_REQUIRED',advance=true;
 // Deferred work retains the cursor. Uncertain writes must be recovered by
 // the underlying durable intent/lease, not treated as accepted.
 if(/DEFERRED|COOLDOWN|BUSY|REVIEW_REQUIRED|RECHECK_REQUIRED|LEASED_RECOVERY_REQUIRED|SETTLEMENT_RECHECK_REQUIRED|NOT_CLAIMED/.test(status))advance=false;
 if(!env.allowed())advance=false;
 if(advance){
  if(t.task==='setup'){if(status==='CLOUD_FIXTURE_PREPARED'&&env.prepared()){s.phase='v1';s.cursor=0;}}
  else if(t.task==='mutate'){if(['CLOUD_FIXTURE_VERSION_UPDATED','CLOUD_FIXTURE_VERSION_ALREADY_UPDATED'].includes(status)){s.phase='v2';s.cursor=0;}}
  else if(t.task==='inventory'&&r.phase!=='LIVE'){/* catch up list/replay first */}
  else if(t.task==='verify'){
   if(status==='CLOUD_PRIVATE_FIXTURE_READBACK_VERIFIED'&&r.phase===s.phase&&r.scope==='SYNTHETIC_PRIVATE_ONLY'&&r.archives===(s.phase==='v1'?3:4)&&r.editions===(s.phase==='v1'?2:3)&&r.indexes===2){s.phase=s.phase==='v1'?'mutate':'done';s.cursor=0;}
   else if(status==='CLOUD_OUTCOME_PENDING'){s.cursor=0;s.cycles++;}
  }else s.cursor=(s.cursor+1)%plan.length;
 }
 s.active=null;s.last={task:t.task,status};env.set(s);if(S.canonical(env.get())!==S.canonical(s))throw Error('CLOUD_FLOW_SETTLE_READBACK');
 return {status:s.phase==='done'?'CLOUD_FLOW_SYNTHETIC_PRIVATE_VERIFIED':status,phase:s.phase,task:t.task,cycles:s.cycles,retryAt:Number.isFinite(r.retryAt)?r.retryAt:null,overall:'PARTIAL'};
}
return {plan,config,claim,finish};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=NovelV5CloudFlow;
