'use strict';
function run(R,G,S,digest){
 const tests=[],ok=(v,n)=>{if(!v)throw Error(n);tests.push(n)},fails=(f,n)=>{let b=false;try{f()}catch(_){b=true}ok(b,n)};
 const sha='a'.repeat(40),other='b'.repeat(40),h='1'.repeat(40),t='2'.repeat(40),path='小說/測試/稿.txt',bytes=[65,13,10],db=b=>digest(b.join(','));
 const c={enabled:true,ownerApproved:true,mode:'GITHUB_PRIVATE_RAW_ONLY',repository:'Secileya/Novel',branch:'main',writerId:'writer',folderId:'private',revision:1,rules:[{id:'allow',effect:'allow',ownerApproved:true,match:'prefix',path:'小說/測試',roles:['SOURCE_CANDIDATE_REVIEW'],maxBytes:1024}]};
 function makeRow(p=path,role='SOURCE_CANDIDATE_REVIEW'){return {id:G.key(digest,p),path:p,blob:sha,mode:'100644',type:'blob',bytes:3,version:sha+':100644',status:'PRESENT_METADATA_ONLY',tags:{role}}}
 const header={schema:1,scope:G.SCOPE,phase:'LIVE',complete:true,head:h,classificationRevision:'cr',revision:0};
 function fixture(){
  let flags={},current=c,heads={},objs={},seq=0,rawCount=0,writes=0,now=1000,objects={};
  const io={digest,head:k=>heads[k]||null,setHead:(k,p)=>heads[k]=p,put:(s,v)=>{let k='o'+(++seq);objs[k]=v;return k},get:k=>objs[k],lock:f=>f()};
  const inv=S.build(io,G.SCOPE),work=S.build(io,R.SCOPE);
  const row=makeRow(),unapproved=makeRow('小說/別作/稿.txt'),echo=makeRow('小說/測試/回音.txt','VERIFIED_REPLICA_NO_ECHO');
  inv.transaction(null,()=>({...header,rows:{[row.id]:row,[unapproved.id]:unapproved,[echo.id]:echo},receipts:{}}));
  let env={writerId:'writer',held:()=>!flags.unlocked,currentConfig:()=>current,digestText:digest,digestBytes:db,now:()=>now,
   git:{head:()=>flags.moved?other:h,locate:()=>flags.badPath?null:{blob:sha,mode:'100644',type:'blob',bytes:3},raw:()=>{rawCount++;if(flags.moveOnRead)flags.moved=true;if(flags.revokeOnRead)current=null;return bytes.slice();}},
   preserve:(key,b,p,guard)=>{guard();if(!objects[key]){writes++;objects[key]={...p,objectId:'raw'+writes,ownerOnly:true,readbackVerified:true};}if(flags.lost){flags.lost=false;throw Error('lost response');}if(flags.revokeAfter)current=null;if(flags.badDest)return {...objects[key],sha256:digest('wrong')};return objects[key];}};
  return {row,env,flags,inv,work,objects,stats:()=>({rawCount,writes}),advance:()=>now+=301000,revoke:()=>{current=null;},step:()=>R.step(G,S,inv,work,env,c),run:()=>R.process(G,S,env,header,row,c)};
 }
 fails(()=>R.config({...c,ownerApproved:false},'writer'),'owner approval required');
 fails(()=>R.config({...c,branch:'main2'},'writer'),'branch restricted');
 fails(()=>R.config({...c,rules:[{...c.rules[0],maxBytes:R.LIMIT+1}]},'writer'),'large limit enforced');
 ok(!R.rule(c,makeRow('小說/測試二/稿.txt')),'prefix is segment bounded');
 ok(!R.rule(c,makeRow(path,'VERIFIED_REPLICA_NO_ECHO')),'exact replica never echoed');
 ok(!R.rule(c,makeRow(path,'POSSIBLE_DERIVED_REVIEW')),'derived hint requires separate explicit role');
 ok(!R.rule({...c,rules:[...c.rules,{id:'deny',effect:'deny',match:'exact',path}]},makeRow()),'deny overrides allow');
 ok(!R.rule({...c,rules:[...c.rules,{...c.rules[0],id:'second'}]},makeRow()),'overlapping allows held');
 let x=fixture(),r=x.run();ok(r.status==='PRIVATE_RAW_VERIFIED'&&r.receipt.bytes===3&&r.receipt.sha256===db(bytes)&&x.stats().writes===1,'exact private raw receipt with CRLF');
 ok(x.run().receipt.key===r.receipt.key&&x.stats().writes===1,'stable key idempotence');
 x=fixture();x.flags.badPath=true;ok(x.run().status==='GIT_PRIVATE_SOURCE_RECHECK'&&x.stats().rawCount===0,'path absent before blob read');
 x=fixture();x.flags.moved=true;ok(x.run().status==='GIT_PRIVATE_INVENTORY_REFRESH_REQUIRED'&&x.stats().rawCount===0,'head changed before read');
 x=fixture();x.flags.moveOnRead=true;ok(x.run().status==='GIT_PRIVATE_SOURCE_RECHECK'&&x.stats().writes===0,'head change during blob prevents save');
 x=fixture();x.flags.revokeOnRead=true;ok(x.run().status==='GIT_PRIVATE_SOURCE_RECHECK'&&x.stats().writes===0,'revocation during blob prevents save');
 x=fixture();x.flags.revokeAfter=true;r=x.run();ok(r.status==='PRIVATE_HISTORICAL_VERIFIED'&&r.receipt.liveVersionVerified===false&&x.stats().writes===1,'post-save revocation preserves historical proof only');
 x=fixture();x.flags.badDest=true;fails(()=>x.run(),'wrong destination digest denied');
 x=fixture();x.flags.unlocked=true;fails(()=>x.run(),'writer lock required');
 let calls=[],map={};map[t]={sha:t,truncated:false,tree:[{path:'小說',type:'tree',mode:'040000',sha:other}]};map[other]={sha:other,truncated:false,tree:[{path:'測試',type:'tree',mode:'040000',sha:'3'.repeat(40)}]};map['3'.repeat(40)]={sha:'3'.repeat(40),truncated:false,tree:[{path:'稿.txt',type:'blob',mode:'100644',sha,size:3}]};
 let p=R.provider(u=>{calls.push(u);if(u.includes('/ref/'))return {ref:'refs/heads/main',object:{type:'commit',sha:h}};if(u.includes('/commits/'))return {sha:h,tree:{sha:t}};return map[u.split('/').pop()]},()=>bytes,()=>sha);
 ok(p.head()===h&&p.locate(h,path).blob===sha&&p.raw(makeRow()).length===3,'nonrecursive pinned path and blob verified');
 ok(calls.every(u=>!u.includes('?recursive')),'worker does not download full tree');
 let before=calls.length;p.locate(h,path);ok(calls.length-before===1,'immutable subtree cache within run');
 map[t].truncated=true;p=R.provider(u=>u.includes('/commits/')?{sha:h,tree:{sha:t}}:map[t],()=>bytes,()=>sha);fails(()=>p.locate(h,path),'truncated subtree denied');
 p=R.provider(()=>null,()=>bytes,()=>other);fails(()=>p.raw(makeRow()),'wrong Git blob hash denied');
 x=fixture();ok(x.step().status==='GIT_PRIVATE_QUEUE_PREPARED','independent work queue bootstraps');
 let statuses=[];for(let i=0;i<20;i++){let y=x.step();statuses.push(y.status);if(y.status==='GIT_PRIVATE_IDLE')break;}
 ok(statuses.includes('PRIVATE_RAW_VERIFIED')&&statuses.includes('GIT_PRIVATE_IDLE')&&x.stats().rawCount===1&&x.stats().writes===1,'bounded shard selection processes only authorized row');
 ok(x.step().status==='GIT_PRIVATE_IDLE_CACHED'&&x.stats().rawCount===1,'idle cache no blob read');
 x.advance();for(let i=0;i<20;i++){if(x.step().status==='GIT_PRIVATE_IDLE')break;}ok(x.stats().rawCount===1,'verified current version not reread after rescan');
 x=fixture();x.flags.lost=true;x.step();for(let i=0;i<20;i++){if(x.step().status==='GIT_PRIVATE_IDLE')break;}ok(x.stats().writes===1&&x.work.loadKeys([x.row.id]).state.rows[x.row.id].status==='GIT_PRIVATE_RETRY','lost create response persists retry');
 x.advance();for(let i=0;i<20;i++){if(x.step().status==='GIT_PRIVATE_IDLE')break;}ok(x.stats().writes===1&&x.work.loadKeys([x.row.id]).state.rows[x.row.id].status==='PRIVATE_RAW_VERIFIED','retry recovers same raw without duplicate');
 x=fixture();x.step();x.flags.moved=true;let stopped=false;for(let i=0;i<17;i++){let v=x.step();if(v.status==='GIT_PRIVATE_INVENTORY_REFRESH_REQUIRED'){let rev=x.work.loadHeader().state.revision;ok(x.step().status===v.status&&x.work.loadHeader().state.revision===rev&&x.stats().rawCount===0,'stale inventory holds cursor without blob or checkpoint writes');stopped=true;break;}}ok(stopped,'stale inventory requests refresh');
 x=fixture();x.revoke();ok(x.run().status==='GIT_PRIVATE_POLICY_RECHECK'&&x.stats().rawCount===0,'disabled policy stops before metadata or blob processing');
 x=fixture();let saved=x.env.preserve,witness=null,failReceipt=true;
 x.env.preserve=(...args)=>({...saved(...args),destinationVersion:'1',parentId:'private'});
 x.env.recordReplica=w=>{witness=w;if(failReceipt)throw Error('receipt interrupted');};
 fails(()=>x.run(),'receipt interruption stops completion');
 ok(x.stats().writes===1&&witness.destination.id==='raw1'&&witness.source.blob===sha,'witness binds exact raw destination and Git source');
 failReceipt=false;r=x.run();ok(r.status==='PRIVATE_RAW_VERIFIED'&&x.stats().writes===1,'receipt retry uses same raw object');
 x=fixture();x.env.recordReplica=()=>{};fails(()=>x.run(),'missing destination version cannot register provenance');
 return tests;
}
if(typeof module!=='undefined'&&module.exports){module.exports=run;if(require.main===module){const c=require('node:crypto');console.log(JSON.stringify(run(require('./git_private.js'),require('./git_inventory.js'),require('./checkpoint_store.js'),s=>c.createHash('sha256').update(s).digest('hex')),null,2));}}
