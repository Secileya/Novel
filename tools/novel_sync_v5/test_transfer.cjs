'use strict';
function run(V,A,C,E,r,digest){
 const names=[],ok=(v,n)=>{if(!v)throw Error(n);names.push(n);},fails=(f,n)=>{let e=false;try{f()}catch(_){e=true}ok(e,n);};
 const project=r.projects.find(p=>p.title==='末世莉月'),source={provider:'drive',scope:'fixture',id:'one',version:'1',name:'chapter.txt'},bytes=[65,66,67],rep={sha256:digest(bytes.join(',')),mime:'text/plain',label:'raw',bytes:3},key=V.key(source);
 const policy={schema:1,revision:1,rules:[{id:'rule',effect:'allow',ownerApproved:true,provider:'drive',scope:'fixture',folderId:'folder',targets:['project:'+project.id],mimes:['text/plain'],maxBytes:1000}]};
 const make=()=>{let state={registry:r,policy,revision:0},journal={},dest={},writes=0,indices=0,diffs=0,privateCopies=0,flags={},live={source,rep,bytes,rawText:'ABC'};
 let canonical=project.path+'/正式正文/001.md';dest[canonical]={bytes:[99],sha256:digest('99')};
 const io={lock:fn=>fn(),digestBytes:b=>digest(b.join(',')),digestText:digest,getJournal:k=>journal[k],putJournal:(k,v)=>journal[k]=v,stableRead:()=>{if(flags.defer){let e=Error('quota');e.v5Deferred=true;throw e;}return live},preservePrivate:(j,l)=>{privateCopies++;return {sha256:l.rep.sha256,receiptId:flags.noPrivateReceipt?null:'private',readbackVerified:!flags.privateFail}},loadControl:()=>state,evidence:(l,st)=>({scope:'creative',boundProjectId:project.id,kind:'chapter',key,version:l.source.version,digest:l.rep.sha256,label:l.rep.label,mime:l.rep.mime,liveVerified:true,ancestryVerified:true,ancestors:['folder'],conflict:true,screening:{passed:true,sha256:l.rep.sha256,label:l.rep.label,mime:l.rep.mime}}),liveMatches:()=>!flags.sourceChanged,destination:path=>dest[path]||null,destinationHead:()=>String(writes),createOnly(x){if(dest[x.path]||x.expectedHead!==String(writes)||!x.expectedAbsent)throw Error('CAS');writes++;dest[x.path]={bytes:x.bytes.slice(),sha256:x.sha256};if(flags.revokeAfterWrite)state={...state,revision:1,policy:{...policy,revision:2,rules:[]}};if(flags.sourceAfterWrite)flags.sourceChanged=true;if(flags.lostResponse)throw Error('lost response');},readDestination(path){let x=dest[path];return x&&{bytes:flags.badRead?[0]:x.bytes,receiptId:'destination'}},recordDifference:()=>{diffs++},refreshIndex:()=>{if(flags.indexFail)throw Error('index failed');indices++}};
 return {io,flags,dest,journal,canonical,stats:()=>({writes,indices,diffs,privateCopies}),revoke(){state={...state,revision:1,policy:{...policy,revision:2,rules:[]}}},change(){live={...live,source:{...source,version:'2'}}}};
 };
 const req={source,rep},go=x=>E.execute(V,A,C,x.io,req);
 let x=make(),v=go(x);ok(v.status==='REPRESENTATION_VERIFIED'&&x.stats().writes===1&&x.stats().indices===1&&x.stats().diffs===1,'existing project source only transfer and index');
 ok(x.dest[x.canonical].bytes[0]===99,'canonical content untouched');
 ok(go(x).status==='REPRESENTATION_VERIFIED'&&x.stats().writes===1,'rerun verifies instead of duplicate write');
 x=make();x.flags.privateFail=true;ok(go(x).status==='PRIVATE_PRESERVATION_PENDING'&&x.stats().writes===0,'private readback required before destination write');
 x=make();x.revoke();ok(go(x).status==='PRIVATE_PENDING'&&x.stats().writes===0,'revoked scope no destination write');
 x=make();x.change();ok(go(x).status==='SOURCE_RECHECK_REQUIRED'&&x.stats().writes===0,'new source version cannot reuse request');
 x=make();x.flags.sourceChanged=true;ok(go(x).reason==='SOURCE_CHANGED_BEFORE_WRITE'&&x.stats().writes===0,'immediate live source recheck');
 x=make();x.flags.lostResponse=true;fails(()=>go(x),'lost write response interrupts safely');x.flags.lostResponse=false;ok(go(x).status==='REPRESENTATION_VERIFIED'&&x.stats().writes===1,'resume after committed write with lost response');
 x=make();x.flags.badRead=true;ok(go(x).status==='DESTINATION_READBACK_PENDING'&&x.stats().indices===0,'bad destination readback no index');
 x=make();x.flags.indexFail=true;fails(()=>go(x),'index failure not reported complete');x.flags.indexFail=false;ok(go(x).status==='REPRESENTATION_VERIFIED'&&x.stats().writes===1,'resume index without duplicate blob');
 x=make();let good=go(x);x.dest[good.path]={sha256:'b'.repeat(64),bytes:[0]};ok(go(x).reason==='IMMUTABLE_COLLISION'&&x.stats().writes===1,'conflicting immutable path never overwritten');
 x=make();x.flags.noPrivateReceipt=true;ok(go(x).status==='PRIVATE_PRESERVATION_PENDING'&&x.stats().writes===0,'missing private receipt blocks writes');
 x=make();x.flags.revokeAfterWrite=true;ok(go(x).status==='HISTORICAL_VERSION_VERIFIED_POLICY_CHANGED'&&x.stats().writes===1&&x.stats().indices===0,'revocation after commit blocks index, keeps actual historical write visible in journal');
 x=make();x.flags.sourceAfterWrite=true;ok(go(x).status==='HISTORICAL_VERSION_VERIFIED_SOURCE_CHANGED'&&x.stats().writes===1&&x.stats().indices===0,'source change after commit prevents stale index');
 x=make();let recorded=0;x.io.recordDestination=()=>{recorded++};x.flags.revokeAfterWrite=true;ok(go(x).status==='HISTORICAL_VERSION_VERIFIED_POLICY_CHANGED'&&recorded===1,'historical receipt before postwrite policy check');
 x=make();x.io.recordDestination=()=>{throw Error('receipt failed')};fails(()=>go(x),'destination receipt failure prevents current index');ok(x.stats().indices===0,'no current index before durable lineage');
 x=make();x.flags.defer=true;fails(()=>go(x),'budget pause propagates instead of incorrect source change');ok(x.stats().writes===0&&Object.keys(x.journal).length===0,'budget pause before source leaves journal untouched');
 return names;
}
if(typeof module!=='undefined'&&module.exports){module.exports=run;if(require.main===module)console.log(JSON.stringify(run(require('./policy_core.js'),require('./scope_authority.js'),require('./control_state.js'),require('./transfer_executor.js'),require('./project_registry.json'),s=>require('node:crypto').createHash('sha256').update(s).digest('hex')),null,2));}
