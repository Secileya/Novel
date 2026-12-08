'use strict';
function run(V,C,S,oldC,oldS,registry,digest){
 const tests=[],ok=(v,n)=>{if(!v)throw Error(n);tests.push(n);},fails=(f,n)=>{let x=false;try{f()}catch(_){x=true;}ok(x,n);};
 const project=registry.projects[0],mk=i=>({provider:'drive',scope:'user',id:'src'+i,version:'1',name:'fixture.txt'});
 function proof(s){return {key:V.key(s),version:s.version,sourceSha256:'a'.repeat(64),destinationSha256:'a'.repeat(64),sourceReadback:true,destinationReadback:true,liveVersionVerified:true,receiptId:'receipt'+s.id+s.version,representation:'raw',projectId:project.id,destination:project.path+'/來源原件/'+s.id};}
 function fixture(Control,Store){let objects={},head=null,c=0,reads=0,writes=0;const store=Store.build({digest,head:()=>head,setHead:(s,p)=>head=p,put:(s,r)=>{writes++;let id='o'+(++c);objects[id]=r;return id},get:id=>{reads++;return objects[id]},lock:f=>f()},'control');Control.bootstrap(V,store,registry);return {store,counts:()=>({reads,writes}),reset:()=>{reads=writes=0;}};}
 let base=fixture(oldC,oldS),x=fixture(C,S),s=mk(1),other=mk(2);
 for(const f of [base,x]){let Control=f===base?oldC:C;Control.bind(V,f.store,0,other,proof(other));f.reset();}
 base.store.load();const fullRead=base.counts();x.reset();let partial=C.readForSource(V,x.store,s);const selectedRead=x.counts();
 ok(fullRead.reads===17&&selectedRead.reads===2&&partial.revision===1&&partial.registry.revision===registry.revision,'single-source control read uses manifest and one shard');
 base.reset();oldC.bind(V,base.store,1,s,proof(s));const fullBind=base.counts();
 x.reset();C.bind(V,x.store,1,s,proof(s));const partialBind=x.counts();
 ok(partialBind.reads<fullBind.reads&&partialBind.writes===fullBind.writes,'partial binding avoids unrelated shard reads');
 let all=x.store.load().state;
 ok(JSON.stringify(all)===JSON.stringify(base.store.load().state),'full state after partial binding equals full transaction');
 ok(C.lookup(V,C.readForSource(V,x.store,other),other,{sha256:'a'.repeat(64),label:'raw'}).status==='VERSION_BOUND','unrelated binding preserved');
 fails(()=>C.bind(V,x.store,1,s,proof(s)),'stale partial revision rejected');
 fails(()=>C.bind(V,x.store,2,s,{...proof(s),receiptId:'different'}),'immutable binding receipt collision rejected');
 let v2={...s,version:'2'};C.bind(V,x.store,2,v2,proof(v2));all=x.store.load().state;
 ok(all.receipts['binding:'+V.key(s)+':1:raw']&&all.receipts['binding:'+V.key(s)+':2:raw']&&C.lookup(V,all,s,{sha256:'a'.repeat(64),label:'raw'}).status==='HISTORICAL_HINT_ONLY','new version keeps old binding receipt');
 fails(()=>x.store.loadKeys([null]),'invalid shard key denied');
 return {tests,counts:{fullRead,selectedRead,fullBind,partialBind}};
}
if(typeof module!=='undefined'&&module.exports){module.exports=run;if(require.main===module){const cp=require('node:child_process'),crypto=require('node:crypto'),path=require('node:path');const old=n=>{let m={exports:{}};new Function('module',cp.execFileSync('git',['show','3d3c59b8d6b8fc12d738cb9d2d3f2e7560d15a4f:tools/novel_sync_v5/'+n],{cwd:__dirname,encoding:'utf8'}))(m);return m.exports;};console.log(JSON.stringify(run(require('./policy_core.js'),require('./control_state.js'),require('./checkpoint_store.js'),old('control_state.js'),old('checkpoint_store.js'),require('./project_registry.json'),s=>crypto.createHash('sha256').update(s).digest('hex')),null,2));}}
