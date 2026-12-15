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


// The old wheel above is retained only as a historical capacity diagnostic.
// Exercise the actual unified wheel and metadata coordinator separately:
// independent admission, durable pacing, bounded batch, and complete stages.
const U=new Function(built.code+'\nreturn {S:NovelV5Store,runV6UnifiedWorkspaceWheel,runV6UnifiedMetadataBatch,runV6UnifiedMaintenanceBatch,runV6UnifiedAuthorBatch,runV6WorkspaceCoordinator,V6_UNIFIED_WHEEL,V6_UNIFIED_DAILY_MS,V6_UNIFIED_RESERVE_MS};')();
function unifiedScenario(probeMs,stageMs,otherMs,backlog,days=1,authorLimit=3){
 // One synthetic stage cost includes its own mutation proof, not merely the
 // write. Compare the same scenario parameters and actual batch control at
 // limit 1 vs 3. This is not the real row selector or provider latency.
 const dayMs=86400000,tickMs=5*60000,clone=x=>JSON.parse(JSON.stringify(x)),pin='a'.repeat(64),day=t=>new Date(Date.UTC(2026,11,15)+t).toISOString().slice(0,10);
 let now=0,w=null,m=null,maintenance=null,serial=0,locked=false,probeCount=0,blocked=0,committed=0,cycles=0,observed=0,admitted=0,started=0,directDiscoveryPolls=0,maintenanceSteps=0;
 const authorQueue=[],authorLatencies=[],authorStages=["AUTHOR_TRANSACTION_PREPARED","AUTHOR_TRANSACTION_PENDING_RECORDED","AUTHOR_TRANSACTION_READBACK_RECORDED","AUTHOR_TRANSACTION_PROMOTED"];
 let authorAttempts=0,authorDurable=0,authorPromoted=0,authorIdle=0,authorDeferred=0,authorPeak=0,authorBatchMax=0;
 const visits=Object.fromEntries([...new Set(U.V6_UNIFIED_WHEEL)].map(k=>[k,[]])),stageVisits={},counts={};
 const atomic=fn=>{requireCheck(!locked,'UNIFIED_OVERLAP');locked=true;try{return fn();}finally{locked=false;}};
 function metaChild(stage){
  requireCheck(!locked,'UNIFIED_METADATA_LOCK');
  (stageVisits[stage]??=[]).push(now);now+=stageMs;committed++;
  if(stage==='USER')return {status:'NO_CHANGE',phase:'LIVE',metadataCoverage:'USER_SCOPE_LIST_AND_REPLAY_COMPLETE'};
  if(stage==='SHARED')return m?.sharedPhase==='DRAIN'?{status:'SHARED_ROUND_RECORDED'}:{status:'SHARED_ROSTER_OBSERVED',sharedProgress:{rosterComplete:true,observed:2,live:2,review:0}};
  if(stage==='VISIBLE')return {status:'VISIBLE_CURSOR_OBSERVED',visibleProgress:{snapshotObserved:true}};
  if(stage==='PAIR')return {status:'WORKSPACE_PAIR_PLAN_CURRENT'};
  if(stage==='EXCEPTION')return {status:'WORKSPACE_EXCEPTION_CENSUS_SNAPSHOT_COMPLETE',directPairMetadataCurrent:true};
  if(stage==='QUEUE'){if(backlog){observed++;return {status:'WORKSPACE_QUEUE_OBSERVED'};}return {status:'WORKSPACE_QUEUE_IDLE'};}
  if(stage==='IDENTITY')return {status:'WORKSPACE_IDENTITY_IDLE'};
  if(stage==='FOLDER')return {status:'WORKSPACE_FOLDER_PREVIEW_CURRENT'};
  if(stage==='FOLDER_PROBE')return {status:'WORKSPACE_FOLDER_WRITER_IDLE'};
  if(stage==='DISPATCH_PREVIEW')return {status:'WORKSPACE_DISPATCH_PREVIEW_IDLE'};
  throw Error('UNIFIED_UNKNOWN_METADATA_STAGE');
 }
 const meta=()=>U.runV6WorkspaceCoordinator({pin:()=>pin,now:()=>now,uuid:()=>'meta'+(++serial),current:k=>k===pin,atomic,read:()=>clone(m),write:s=>{requireCheck(locked,'UNIFIED_METADATA_WRITE_LOCK');m=clone(s);},step:metaChild,independentMaintenance:true});
 const io={pin:()=>pin,now:()=>now,day,dayElapsedMs:t=>t%dayMs,uuid:()=>'wheel'+(++serial),current:k=>k===pin,atomic,read:()=>clone(w),write:s=>{requireCheck(locked,'UNIFIED_WHEEL_WRITE_LOCK');w=clone(s);},reserve:()=>true,step:lane=>{
  requireCheck(!locked&&w.lease?.lane===lane&&w.allowance.chargedMs>=U.V6_UNIFIED_RESERVE_MS,'UNIFIED_PROBE_WITHOUT_RESERVE');
  visits[lane].push(now);started=now;probeCount++;now+=probeMs;const verified=now;
  if(lane==='METADATA'){
   const result=U.runV6UnifiedMetadataBatch({current:()=>now-verified<=120000,reserve:()=>now+stageMs-started<=180000&&now+stageMs-verified<=120000,step:meta});
   cycles=m?.cycles||0;return result;
  }
  if(lane==='DISCOVERY'){directDiscoveryPolls++;return metaChild("USER");}
  if(lane==='EXCEPTION')return U.runV6UnifiedMaintenanceBatch(U.S,{pin:()=>pin,now:()=>now,current:()=>now-verified<=120000,atomic,read:()=>clone(maintenance),write:s=>{requireCheck(locked,'UNIFIED_MAINTENANCE_WRITE_LOCK');maintenance=clone(s);},reserve:()=>now+stageMs-started<=180000&&now+stageMs-verified<=120000,step:k=>{maintenanceSteps++;return metaChild(k);}});
  if(lane==='AUTHOR'){
   let turnAttempts=0;
   const r=U.runV6UnifiedAuthorBatch({current:()=>now-verified<=120000,
    // Conservative synthetic duration reservation. Real runtime uses
    // per-phase API budgets and fresh mutation authority, not this estimate.
    reserve:()=>now+Math.max(12000,otherMs)-started<=180000&&now+otherMs-verified<=120000,
    step:()=>{
     turnAttempts++;authorAttempts++;now+=otherMs;
     const row=authorQueue.shift();
     if(!row){authorIdle++;return {status:'AUTHOR_WORK_IDLE'};}
     const childStatus=authorStages[row.phase++];
     authorDurable++;
     if(row.phase===authorStages.length){authorPromoted++;authorLatencies.push(now-row.admittedAt);}
     else authorQueue.push(row);
     return {status:'AUTHOR_WORK_STEP_RECORDED',childStatus};
    }},authorLimit);
   authorBatchMax=Math.max(authorBatchMax,turnAttempts);
   if(r.status==='UNIFIED_AUTHOR_BATCH_DEFERRED')authorDeferred++;
   return r;
  }
  now+=otherMs;
  if(lane==='ADMISSION'&&admitted<observed){admitted++;authorQueue.push({phase:0,admittedAt:now});authorPeak=Math.max(authorPeak,authorQueue.length);}
  return {status:'MODEL_STEP_OK'};
 }};
 for(let t=0;t<days*dayMs/tickMs;t++){
  now=t*tickMs;const before=probeCount,r=U.runV6UnifiedWorkspaceWheel(U.S,io);counts[r.status]=(counts[r.status]||0)+1;
  requireCheck(!locked&&(!w||!w.lease)&&(!w||w.allowance.chargedMs<=U.V6_UNIFIED_DAILY_MS),'UNIFIED_DAY_BUDGET');
  if(r.status==='UNIFIED_RUNTIME_STEP_RECORDED')requireCheck(probeCount===before+1,'UNIFIED_ONE_PROBE');
  else{blocked++;requireCheck(probeCount===before,'UNIFIED_BLOCKED_PROBE');}
 }
 const gap=times=>{const t=times.map(v=>v/60000);return {visits:t.length,maxGapMinutes:t.length?Math.max(t[0],1440*days-t.at(-1),...t.slice(1).map((v,i)=>v-t[i])):1440*days};};
 const lanes=Object.fromEntries(Object.entries(visits).map(([k,v])=>[k,gap(v)])),stages=Object.fromEntries(Object.entries(stageVisits).map(([k,v])=>[k,gap(v)]));
 const raw=Math.max(lanes.AUTHOR.maxGapMinutes,lanes.ADMISSION.maxGapMinutes,lanes.METADATA.maxGapMinutes,lanes.DISCOVERY.maxGapMinutes),reading=lanes.READING.maxGapMinutes;
 requireCheck(authorPromoted+authorQueue.length===admitted&&authorDurable===authorPromoted*4+authorQueue.reduce((n,r)=>n+r.phase,0)&&authorAttempts===authorDurable+authorIdle&&authorBatchMax<=authorLimit,'UNIFIED_AUTHOR_BATCH_ACCOUNTING');
 const author={limit:authorLimit,attempts:authorAttempts,durableStages:authorDurable,promoted:authorPromoted,pending:authorQueue.length,peakPending:authorPeak,idleAttempts:authorIdle,deferredTurns:authorDeferred,maxAttemptsPerTurn:authorBatchMax,maxCompletedAdmissionToPromotionMinutes:authorLatencies.length?Math.max(...authorLatencies)/60000:null,oldestPendingMinutes:authorQueue.length?(dayMs*days-Math.min(...authorQueue.map(r=>r.admittedAt)))/60000:null};
 return {probeMs,metadataStageMs:stageMs,otherLaneMs:otherMs,backlog,days,author,scheduledTicks:288*days,probeCount,blocked,chargedMs:w?.allowance.chargedMs||0,lanes,stages,metadataCommittedSteps:committed-directDiscoveryPolls-maintenanceSteps,directDiscoveryPolls,maintenanceSteps,maintenanceScopesVisited:["SHARED","VISIBLE","EXCEPTION"].every(k=>stages[k]?.visits>0),metadataCycles:cycles,modelObservedQueueRows:observed,modelAdmittedRows:admitted,rawLaneMaxGapMinutes:raw,readingLaneMaxGapMinutes:reading,rawLaneTargetMet:raw<=(backlog?60:30),readingLaneTargetMet:reading<=60,completeMetadataCycleProven:false,actualLiveLatencyVerified:false,counts};
}
const inputs=[[0,1000,1000,false],[2000,2000,2000,true],[5000,10000,10000,false],[10000,30000,30000,true],[20000,75000,75000,true]];
const unifiedResults=inputs.map(x=>unifiedScenario(...x));
const authorSingleStageComparison=inputs.map(x=>unifiedScenario(...x,1,1));
requireCheck(unifiedResults.every(x=>x.probeCount+x.blocked===288&&Object.values(x.lanes).every(v=>v.visits>0)),'UNIFIED_ACCOUNTING_OR_STARVATION');
requireCheck(unifiedResults[0].metadataCycles>0,'UNIFIED_IDLE_CYCLE');
requireCheck(unifiedResults.slice(0,4).every(x=>x.maintenanceScopesVisited),'UNIFIED_MAINTENANCE_STARVATION');
const sustainedHeavy=unifiedScenario(20000,75000,75000,true,3);
requireCheck(sustainedHeavy.probeCount+sustainedHeavy.blocked===sustainedHeavy.scheduledTicks&&sustainedHeavy.maintenanceScopesVisited,'UNIFIED_MAINTENANCE_DURABLE_MULTI_DAY_ROTATION');
requireCheck(unifiedResults[1].metadataCycles===0&&unifiedResults[1].modelAdmittedRows>0&&unifiedResults[1].directDiscoveryPolls>0,'UNIFIED_INDEPENDENT_ADMISSION_AND_DISCOVERY');
requireCheck(authorSingleStageComparison.every(x=>x.author.maxAttemptsPerTurn<=1),'UNIFIED_SINGLE_AUTHOR_BOUND');
requireCheck(unifiedResults[1].author.durableStages>authorSingleStageComparison[1].author.durableStages&&unifiedResults[1].author.promoted>authorSingleStageComparison[1].author.promoted,'UNIFIED_CHEAP_AUTHOR_BATCH_PROGRESS');
requireCheck(unifiedResults[4].author.maxAttemptsPerTurn<=1,'UNIFIED_HEAVY_AUTHOR_BUDGET_BOUND');
requireCheck(unifiedResults[0].rawLaneTargetMet&&unifiedResults[0].readingLaneTargetMet,'UNIFIED_CHEAP_LANE_CADENCE');
console.log(JSON.stringify({status:'UNIFIED_SCHEDULER_MODEL_DIAGNOSTIC_NOT_LIVE',wheel:U.V6_UNIFIED_WHEEL,logicalReserveMs:U.V6_UNIFIED_RESERVE_MS,logicalDailyMs:U.V6_UNIFIED_DAILY_MS,intervalMinutes:5,results:unifiedResults,authorSingleStageComparison,sustainedHeavy,maintenanceDayTargetMissScenarios:unifiedResults.filter(x=>!x.maintenanceScopesVisited).length,releaseAuthorized:false,actualLiveLatencyVerified:false,notes:'Synthetic durations, mocked work results, actual committed wheel and coordinator. Admission and direct USER change discovery run even if queue census never reaches its end. Shared, visible and exception maintenance run via the actual durable subwheel without delaying direct pair/queue for a complete global census. The maintenance batch stops starting additional children after a soft 20s slice; an extreme-cost day may miss a scope, and the durable multi-day model checks rotation rather than claiming daily coverage. AUTHOR uses the actual bounded batch and synthetic four-phase admitted-row queue; each stage duration includes a modeled independent mutation proof. Single-stage comparison uses identical synthetic scenario parameters, but admissions and wheel pacing may differ. Admission-to-promotion excludes detection delay and incomplete rows; report remaining backlog/oldest pending separately. Stage polling bounds are not detection-to-write latency; full inventory, real provider calls, receipt cost, quota and outages still require measurement. Daily allowance is logical pacing only, not provider quota proof.'}));
