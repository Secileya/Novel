'use strict';
function run(F,S,C,digest){
 const out=[],ok=(x,n)=>{if(!x)throw Error(n);out.push(n)},fail=(fn,n)=>{let b=false;try{fn()}catch(e){b=true}ok(b,n)};
 let state=null,now=1000,cool=0,ready=false,allowed=true,nonce=0;
 let c={enabled:true,ownerApproved:true,metadataScopeApproved:true,separateWriterConfirmed:true,mode:'SYNTHETIC_PRIVATE_ONLY',writerId:'writer',runId:'fixture01',revision:1,autoVersionMutationApproved:true};
 let env={writerId:'writer',held:()=>true,allowed:()=>allowed,prepared:()=>ready,now:()=>now,digest,nonce:()=> 'n'+(++nonce),get:()=>state&&JSON.parse(JSON.stringify(state)),set:v=>state=JSON.parse(JSON.stringify(v)),cooldown:()=>cool},claim=()=>F.claim(S,env,c,C),settle=(t,r)=>F.finish(S,env,t,r),go=r=>settle(claim(),r);
 fail(()=>F.config({...c,autoVersionMutationApproved:false},C,'writer'),'explicit synthetic version mutation approval');
 let t=claim();ok(t.ticket.task==='setup'&&claim().status==='CLOUD_FLOW_BUSY','one active controller lease');
 settle(t,{status:'CLOUD_FIXTURE_ROLE_VERIFIED'});ok(state.phase==='setup','partial setup stays setup');
 ready=true;go({status:'CLOUD_FIXTURE_PREPARED'});ok(state.phase==='v1','setup verified before v1');
 go({status:'INVENTORY_PAGE_COMMITTED',phase:'LIST'});ok(state.cursor===0,'inventory catchup before content');
 go({status:'NO_CHANGE',phase:'LIVE'});ok(state.cursor===1,'live inventory enables exact raw lane');
 cool=now+100;ok(claim().status==='CLOUD_FLOW_COOLDOWN','shared cooldown honored');cool=0;
 t=claim();ok(t.ticket.task==='raw:known_text','selected synthetic ID not global raw scan');settle(t,{status:'LEASED_RECOVERY_REQUIRED'});ok(state.cursor===1,'uncertain write stays selected');
 t=claim();now+=600001;let n=claim();ok(n.ticket.task===t.ticket.task&&settle(t,{status:'PRIVATE_PENDING'}).status==='CLOUD_FLOW_LEASE_REPLACED','expired controller recovers same step, stale finish rejected');settle(n,{status:'PRIVATE_PENDING'});
 while(state.cursor<10)go({status:'PRIVATE_PENDING'});
 go({status:'CLOUD_OUTCOME_PENDING'});ok(state.phase==='v1'&&state.cursor===0,'pending verifier restarts bounded cycle');
 for(let i=0;i<10;i++)go(i===0?{status:'NO_CHANGE',phase:'LIVE'}:{status:'PRIVATE_PENDING'});
 go({status:'CLOUD_PRIVATE_FIXTURE_READBACK_VERIFIED',phase:'v1',scope:'SYNTHETIC_PRIVATE_ONLY',archives:3,editions:2,indexes:2});ok(state.phase==='mutate','verified v1 required before mutation');
 go({status:'CLOUD_FIXTURE_VERSION_UPDATED'});ok(state.phase==='v2','mutation advances v2');
 for(let i=0;i<10;i++)go(i===0?{status:'NO_CHANGE',phase:'LIVE'}:{status:'PRIVATE_PENDING'});
 go({status:'CLOUD_PRIVATE_FIXTURE_READBACK_VERIFIED',phase:'v2',scope:'SYNTHETIC_PRIVATE_ONLY',archives:3,editions:2,indexes:2});ok(state.phase==='v2','incomplete v2 cannot complete');
 go({status:'CLOUD_PRIVATE_FIXTURE_READBACK_VERIFIED',phase:'v2',scope:'SYNTHETIC_PRIVATE_ONLY',archives:4,editions:3,indexes:2});ok(claim().status==='CLOUD_FLOW_SYNTHETIC_PRIVATE_VERIFIED','verified v2 stops, no new mutation');
 c.runId='fixture02';fail(()=>claim(),'changed fixture config cannot reuse controller');c.runId='fixture01';allowed=false;fail(()=>claim(),'revoked owner scope blocks');
 return out;
}
module.exports=run;
