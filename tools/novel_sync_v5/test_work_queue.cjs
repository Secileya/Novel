'use strict';
function run(L,S,W,digest){
 const tests=[],ok=(v,n)=>{if(!v)throw Error(n);tests.push(n);},fails=(f,n)=>{let x=false;try{f()}catch(e){x=true}ok(x,n);};
 let objects={},head=null,i=0;
 const store=S.build({digest,head:()=>head,setHead:(s,p)=>head=p,put:(s,raw)=>{let id='o'+(++i);objects[id]=raw;return id},get:id=>objects[id],lock:f=>f()},'user');
 const item={id:'a',version:'1',parents:['root'],name:'chapter.txt',mime:'text/plain'};
 let s=L.init('user','c0','e1');s=L.listPage(s,0,null,{items:[item],next:null});s=L.changes(s,s.revision,'c0',{items:[],final:'c1'});
 // initialize real checkpoint via a bootstrap revision 0, then use genuine CAS transitions.
 store.transaction(null,()=>L.init('user','c0','e1'));
 store.transactionKeys(0,['a'],x=>L.listPage(x,0,null,{items:[item],next:null}));
 store.transaction(1,x=>L.changes(x,1,'c0',{items:[],final:'c1'}));
 const read=()=>store.load().state;
 ok(W.candidates(read(),1000,10).join()==='a','inventory cursor and pending work atomic');
 let x=store.transactionKeys(2,['a'],s=>W.claim(s,2,'a','worker','nonce',1000,1000)).state;
 ok(W.candidates(read(),1500,10).length===0,'active lease cannot duplicate');
 ok(W.candidates(read(),2000,10)[0]==='a','expired lease recovered');
 fails(()=>W.settle(x,x.revision,'a','wrong',1500,{status:'RETRY',retryAt:3000}),'wrong nonce denied');
 let latest=read();store.transactionKeys(latest.revision,['a'],s=>W.claim(s,latest.revision,'a','worker','nonce2',2000,1000));
 latest=read();
 const proof={sourceId:'a',version:'1',sourceSha256:'a'.repeat(64),destinationSha256:'a'.repeat(64),readbackVerified:true,privateSourceVerified:true,representation:'raw',receiptId:'r1',destination:'小說/fixture/來源原件/a',projectId:'p00001'};
 store.transactionKeys(latest.revision,['a'],s=>W.settle(s,latest.revision,'a','nonce2',2500,{status:'REPRESENTATION_VERIFIED',proof}));
 ok(W.candidates(read(),3000,10).length===0&&read().rows.a.workReceipts['a:1:raw'].receiptId==='r1','verified receipt stops repeat work');
 latest=read();store.transactionKeys(latest.revision,['a'],s=>L.changes(s,s.revision,'c1',{items:[item],final:'c2'}));
 ok(W.candidates(read(),4000,10).length===0,'same metadata preserves work receipt');
 latest=read();store.transactionKeys(latest.revision,['a'],s=>L.changes(s,s.revision,'c2',{items:[{...item,version:'2'}],final:'c3'}));
 ok(W.candidates(read(),4000,10)[0]==='a'&&read().rows.a.workReceipts['a:1:raw'],'new version queues work and preserves history');
 let r=W.tick(store,'worker','nonce3',4000,1000,()=>({status:'RETRY',retryAt:7000,reason:'quota',finishedAt:4100}),'a');
 ok(r.status==='RETRY'&&W.candidates(read(),6000,10).length===0&&W.candidates(read(),7000,10)[0]==='a','rate-limit retry durable');
 r=W.tick(store,'worker','nonce4',7000,1000,()=>{throw Error('lost response')},'a');
 ok(r.status==='LEASED_RECOVERY_REQUIRED'&&W.candidates(read(),8000,10)[0]==='a','lost response recoverable');
 latest=read();store.transactionKeys(latest.revision,['a'],s=>L.changes(s,s.revision,'c3',{items:[{id:'a',removed:true}],final:'c4'}));
 ok(W.candidates(read(),9000,10).length===0&&read().rows.a.workReceipts['a:1:raw'],'removed source retains history');
 fails(()=>W.settle(read(),read().revision,'a','nonce4',7500,{status:'RETRY',retryAt:10000}),'removed source cannot settle stale work');
 return tests;
}
if(typeof module!=='undefined'&&module.exports)module.exports=run;
