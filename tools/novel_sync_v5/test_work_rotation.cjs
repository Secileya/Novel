'use strict';
function run(L,S,W,digest){
 const names=[],ok=(v,n)=>{if(!v)throw Error(n);names.push(n);};
 let objects={},head=null,c=0,reads=0;
 const store=S.build({digest,head:()=>head,setHead:(s,p)=>head=p,put:(s,raw)=>{let id='o'+(++c);objects[id]=raw;return id},get:id=>{reads++;return objects[id]},lock:fn=>fn()},'user');
 const docs=[{id:'doc',version:'1',name:'native',mime:'application/vnd.google-apps.document',parents:['root']},{id:'raw',version:'1',name:'raw.txt',mime:'text/plain',parents:['root']},{id:'other',version:'1',name:'other.bin',mime:'application/octet-stream',parents:['root']},{id:'folder',version:'1',name:'folder',mime:'application/vnd.google-apps.folder',parents:[]}];
 store.transaction(null,()=>L.init('user','c0','e1'));
 store.transactionKeys(0,docs.map(x=>x.id),s=>L.listPage(s,0,null,{items:docs,next:null}));
 store.transaction(1,s=>L.changes(s,1,'c0',{items:[],final:'c1'}));
 let now=1000,calls=[];
 const processor=x=>{calls.push(x.id);return {status:'REPRESENTATION_VERIFIED',proof:{sourceId:x.id,version:x.version,sourceSha256:'a'.repeat(64),destinationSha256:'a'.repeat(64),readbackVerified:true,privateSourceVerified:true,representation:x.id==='doc'?'text':'raw',receiptId:'receipt_'+x.id,destination:'小說/fixture/來源原件/'+x.id,projectId:'p00001'}}};
 for(let i=0;i<24;i++){now++;W.next(store,'worker','n'+i,()=>now,10000,processor);}
 let full=store.load().state;
 ok(calls.length===3&&new Set(calls).size===3&&!calls.includes('folder'),'rotation reaches each eligible item once');
 ok(full.rows.doc.work.status==='NATIVE_BUNDLE_PENDING','native text receipt not full completion');
 ok(full.rows.raw.work.status==='REPRESENTATION_VERIFIED','raw text verified');
 ok(full.rows.other.work.status==='REPRESENTATION_SCOPE_PENDING','unknown MIME retained for representation policy');
 let r=full.revision;store.transactionKeys(r,['doc'],s=>W.reconsider(s,r,'doc','REPRESENTATION_READY'));
 full=store.load().state;ok(W.eligible(full,full.rows.doc,now)&&!!full.rows.doc.workReceipts['doc:1:text'],'held source reconsideration retains receipt');
 reads=0;const page=store.loadShard(0);ok(reads===2&&page.partial===true,'one shard scan reads manifest and one shard');
 let invalid=false;try{store.loadShard(16)}catch(e){invalid=true}ok(invalid,'invalid shard refused');
 return names;
}
if(typeof module!=='undefined'&&module.exports)module.exports=run;
