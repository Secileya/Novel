'use strict';
function run(U,S,B,digest){
 const out=[],ok=(v,n)=>{if(!v)throw Error(n);out.push(n)},fails=(f,n)=>{let b=false;try{f()}catch(_){b=true}ok(b,n)};
 let c={enabled:true,ownerApproved:true,mode:'PRIVATE_UNIFIED_ONLY',writerId:'writer',controlFolderId:'private',revision:1,lanes:['drive_inventory','git_raw','reading']},state=null,now=1000,cool=0,enabled=new Set(c.lanes),held=true,seq=0;
 let env={held:()=>held,writerId:'writer',now:()=>now,digest,nonce:()=> 'n'+(++seq),getState:()=>state,setState:v=>state=JSON.parse(JSON.stringify(v)),ready:l=>enabled.has(l),cooldown:()=>cool};
 let go=()=>U.claim(S,env,c),r=go();ok(r.ticket.lane==='drive_inventory','first approved lane');
 ok(go().status==='UNIFIED_BUSY','concurrent dispatcher blocked');c.revision++;ok(go().status==='UNIFIED_BUSY','config edit cannot bypass active lease');c.revision--;
 U.finish(S,env,r,{status:'OK'});enabled.delete('git_raw');r=go();ok(r.ticket.lane==='reading','skip disabled lane, rotate');
 now+=600001;let n=go();ok(n.ticket.lane==='drive_inventory','interrupted invocation recovers next lane after lease');
 ok(U.finish(S,env,r,{status:'OK'}).status==='UNIFIED_LEASE_REPLACED','old lease cannot settle newer dispatcher');U.finish(S,env,n,{status:'OK'});
 cool=now+1000;ok(go().status==='UNIFIED_COOLDOWN','global cooldown before calls');cool=0;enabled.clear();ok(go().status==='UNIFIED_NO_APPROVED_LANE','no implicit permission');
 fails(()=>U.config({...c,lanes:['publication']},'writer'),'public publication not in dispatcher');
 fails(()=>U.config({...c,ownerApproved:false},'writer'),'owner approval required');
 held=false;fails(()=>go(),'dispatcher lock required');held=true;
 const source='synthetic source',base={PIN:digest(source)},seed=JSON.stringify({schema:1,projects:[{id:'p00001'}]});
 const stub='var NovelV5={},NovelV5Store={};',b={build:()=>({code:stub,manifest:{runtimeVersion:'V8'},moduleHashes:{}})},modules=Object.fromEntries(B.EXTRA.map(x=>[x,'/* fixture module */']));
 modules['integrated_acceptance.js']='var NovelV5Integrated={};';modules['unified.js']='var NovelV5Unified={};';modules['reading.js']='var NovelV5Reading={};';modules['project_archive.js']='var NovelV5ProjectArchive={};';modules['project_registration.js']='var NovelV5ProjectRegistration={};';modules['provenance.js']='var NovelV5Provenance={};';
 modules['apps_script_unified.gs']='function novelV5UnifiedSelfTest(){} function novelV5BootstrapUnifiedRegistry(){} function novelV5RunUnifiedPrivateStep(){}';modules['apps_script_git_inventory.gs']='function novelV5RunGitInventoryIsolated(){}';modules['apps_script_git_private.gs']='function novelV5RunGitPrivateIsolated(){}';modules['apps_script_resolution.gs']='function novelV5RunPrivateResolutionIsolated(){}';modules['apps_script_reading.gs']='function novelV5RunPrivateReadingIsolated(){}';modules['apps_script_forward.gs']='function novelV5RunForwardIsolated(){} function novelV5RecoverForwardIsolated(){}';modules['apps_script_cloud_fixture.gs']='function novelV5PrepareUnifiedCloudFixture(){}';
 modules['apps_script_cloud_outcome.gs']='function novelV5VerifyUnifiedCloudV1(){} function novelV5UpdateUnifiedCloudFixture(){} function novelV5VerifyUnifiedCloudV2(){}';
 modules['apps_script_destination_audit.gs']='function novelV5RunDestinationAuditIsolated(){}';
 modules['apps_script_cloud_flow.gs']='function novelV5RunUnifiedCloudAcceptanceStep(){}';
 modules['apps_script_reading_access.gs']='function novelV5GetPrivateReadingEntrance(){} function novelV5PreserveEditedDerivative(){}';
 const built=B.build(base,b,source,modules,seed,digest);ok(built.importJson.files[1].source===built.code&&built.registrySha256===digest(seed),'builder import roundtrip and pinned registry');
 fails(()=>B.build(base,b,'bad',modules,seed,digest),'wrong V3 pin denied');
 fails(()=>B.build(base,b,source,{...modules,'reading.js':''},seed,digest),'missing module denied');
 fails(()=>B.build(base,b,source,{...modules,'reading.js':'var NovelV5Reading={}; function syncNovelBothWays(){}'},seed,digest),'production entrypoint excluded');
 return out;
}
module.exports=run;

if(require.main===module){const c=require('node:crypto');console.log(JSON.stringify(run(require('./unified.js'),require('./checkpoint_store.js'),require('./build_unified.cjs'),s=>c.createHash('sha256').update(s).digest('hex')),null,2));}
