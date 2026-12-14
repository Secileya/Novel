'use strict';
/* B07/B08: deterministic capacity diagnosis using the actual candidate
 * scheduler and prepared private install config. No provider calls/writes.
 * A reported target miss remains a release blocker, never a live SLA pass. */
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {MODULES,buildV6}=require('./build.cjs');
const root=path.resolve(__dirname,'..');
const built=buildV6(Object.fromEntries(MODULES.map(p=>[p,fs.readFileSync(path.join(root,p),'utf8')])),s=>crypto.createHash('sha256').update(s).digest('hex'));
const {createV6Runtime,v6PrivateStartConfig49}=new Function(built.code+'\nreturn {createV6Runtime,v6PrivateStartConfig49};')();
const cfg=v6PrivateStartConfig49({writerId:'writer',revision:1,isolated:true,enabled:false,publicWritesEnabled:false,scheduleApproved:false,sharedMetadataApproved:true,sharedVisibilityApproved:true,bindings:{git:{enabled:false,ownerApproved:false},reading:{},native:{},nativeEvidence:{}}});
const interval=cfg.intervalMinutes,dayMinutes=1440,ticks=Math.floor(dayMinutes/interval);
const targets={idleRawMinutes:30,idleReadingMinutes:60,backlogRawMinutes:60};
function requireCheck(ok,label){if(!ok)throw Error(label);}
function scenario(ms,backlog){
 let now=0,state=null,calls=0,blocked=0,paced=0,hardBlocked=0,firstStop=null,active=false,attempts=0;
 const times=Object.fromEntries(cfg.lanes.map(k=>[k,[]]));
 const env={writerId:()=>cfg.writerId,now:()=>now,day:()=> 'fixed-day',dayElapsedMs:t=>t,uuid:()=>String(++calls),atomic:fn=>fn(),read:()=>state,write:s=>state=JSON.parse(JSON.stringify(s)),run:k=>{
  requireCheck(!active&&cfg.lanes.includes(k)&&state.lease?.lane===k,'UNLEASED_OR_OVERLAPPING_LANE');
  active=true;times[k].push(now);attempts++;now+=ms;active=false;
  return {status:k==='MIRROR'&&!backlog?'NO_DUE_WORK':'STEP_OK'};
 }};
 const runtime=createV6Runtime(env);
 for(let t=0;t<ticks;t++){
  now=t*interval*60000;
  const out=runtime.tick(cfg);
  requireCheck(!active&&state?.lease===null&&state.chargedMs<=3600000,'ALLOWANCE_OR_LEASE');
  if(['RUNTIME_DAILY_ALLOWANCE','RUNTIME_PACED_ALLOWANCE'].includes(out.status)){blocked++;if(out.status==='RUNTIME_PACED_ALLOWANCE')paced++;else hardBlocked++;firstStop??=t*interval;}
  else requireCheck(cfg.lanes.includes(out.lane),'UNEXPECTED_RUNTIME_STATUS');
 }
 const gap=k=>{
  const x=times[k].map(t=>t/60000);
  if(!x.length)return {visits:0,maxBetweenMinutes:null,maxObservedGapMinutes:dayMinutes};
  const between=x.slice(1).map((t,j)=>t-x[j]);
  return {visits:x.length,maxBetweenMinutes:between.length?Math.max(...between):null,maxObservedGapMinutes:Math.max(x[0],dayMinutes-x.at(-1),...between),lastMinute:x.at(-1)};
 };
 const lanes=Object.fromEntries(cfg.lanes.map(k=>[k,gap(k)]));
 const raw=Math.max(...['INVENTORY','DRIVE','MIRROR'].filter(k=>lanes[k]).map(k=>lanes[k].maxObservedGapMinutes));
 const reading=Math.max(...['NATIVE','FAMILY_GENERATION','ROUTE_NATIVE_READING','READING_ENTRY'].filter(k=>lanes[k]).map(k=>lanes[k].maxObservedGapMinutes));
 const rawTarget=backlog?targets.backlogRawMinutes:targets.idleRawMinutes;
 return {laneDurationMs:ms,backlog,scheduledTicks:ticks,executed:attempts,blocked,paced,hardBlocked,firstStopMinute:firstStop,chargedMs:state.chargedMs,lanes,rawSchedulingGapMinutes:raw,readingSchedulingGapMinutes:reading,rawTargetMinutes:rawTarget,rawSchedulingTargetMet:raw<=rawTarget,readingSchedulingTargetMet:reading<=targets.idleReadingMinutes,allLanesVisited:Object.values(lanes).every(x=>x.visits>0)};
}
const results=[[0,false],[2000,true],[10000,false],[30000,true],[75000,true]].map(([m,b])=>scenario(m,b));
requireCheck(results.every(x=>x.allLanesVisited),'LANE_STARVATION');
requireCheck(results.slice(0,2).every(x=>x.rawSchedulingTargetMet&&x.readingSchedulingTargetMet),'LOW_COST_CADENCE_REGRESSION');
requireCheck(results.every(x=>Object.values(x.lanes).some(v=>v.lastMinute>=1380)),'PREMATURE_DAILY_SHUTDOWN');
requireCheck(results[3].lanes.BYTE_AUDIT.visits>0&&results[3].lanes.FRESH_COVERAGE.visits>0,'MAINTENANCE_LOST');
requireCheck(results.every(x=>x.executed+x.blocked===ticks),'TICK_ACCOUNTING');
const gaps=results.filter(x=>!x.rawSchedulingTargetMet||!x.readingSchedulingTargetMet).length;
console.log(JSON.stringify({status:gaps?'SCHEDULER_CAPACITY_TARGET_MISS_DIAGNOSTIC':'SCHEDULER_DIAGNOSTIC_TARGETS_MET_NOT_LIVE',candidateSha256:built.sha256,configuredLanes:cfg.lanes,intervalMinutes:interval,targets,results,targetMissScenarios:gaps,actualLiveLatencyVerified:false,releaseAuthorized:false,notes:'120000 ms is pre-dispatch reservation, not a fixed completed-tick charge. Completed invocations settle to max(10000, elapsed+5000); interrupted reservations remain. Pacing distributes the same allowance across the day. Background lane cadence is explicit and lower than the old unweighted wheel in cheap runs; no lane disabled. Polling gaps are necessary scheduling bounds, not end-to-end latency; source detection, transfer, publication, retries and real provider quota may add delay.'}));
