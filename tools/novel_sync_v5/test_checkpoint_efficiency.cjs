'use strict';
function run(L,S0,D0,S,D,digest){
 const tests=[],ok=(v,n)=>{if(!v)throw Error(n);tests.push(n);},fails=(f,n)=>{let yes=false;try{f()}catch(_){yes=true;}ok(yes,n);};
 function fixture(Store,Adapter){
  let objects={},head=null,id=0,reads=0,writes=0,mode='change';
  const io={digest,head:()=>head,setHead:(s,p)=>head=p,put:(s,raw)=>{writes++;let k='object'+(++id);objects[k]=raw;return k},get:k=>{reads++;return objects[k]},lock:fn=>fn()};
  const st=Store.build(io,'user');
  st.transaction(null,()=>{let x=L.init('user','c0','epoch1');x.phase='LIVE';x.complete=true;
   for(let i=0;i<5239;i++){const id='f'+i;x.rows[id]={id,version:'1',parents:['root'],name:'file'+i,mime:'text/plain',driveId:null,shortcut:null,epoch:'epoch1',status:'DISCOVERED_UNCLASSIFIED'};}
   return x;
  });
  const provider={changes:(scope,cursor)=>mode==='change'?{items:[{id:'f100',version:'2',parents:['root'],name:'file100',mime:'text/plain'}],final:'c1'}:{items:[],final:cursor}};
  function tick(){reads=0;writes=0;const r=Adapter.tick(L,st,provider,'user','epoch1');return {reads,writes,result:r};}
  const changed=tick();mode='idle';const idle=tick();return {st,changed,idle,head:()=>head,objects};
 }
 const base=fixture(S0,D0),after=fixture(S,D);
 const counts={baseline:{changed:{reads:base.changed.reads,writes:base.changed.writes},idle:{reads:base.idle.reads,writes:base.idle.writes}},optimized:{changed:{reads:after.changed.reads,writes:after.changed.writes},idle:{reads:after.idle.reads,writes:after.idle.writes}}};
 const full=after.st.load().state;
 ok(Object.keys(full.rows).length===5239&&full.rows.f100.version==='2'&&full.rows.f101.version==='1','5239-row partial change retains all untouched rows');
 ok(after.changed.reads<=6&&after.changed.writes===2,'single change only reads header, touched shard, and readback');
 ok(after.idle.reads===1&&after.idle.writes===0&&after.idle.result.status==='NO_CHANGE','unchanged cursor reads one manifest and writes nothing');
 ok(after.changed.result.partial===true,'partial transaction cannot masquerade as full inventory');
 fails(()=>after.st.transactionKeys(full.revision-1,['f100'],s=>s),'stale partial CAS rejected');
 let external='outside';const selected=after.st.transactionKeys;
 // Use a known disjoint bucket selected from keys, not assumptions about hash implementation.
 function bucket(k){let h=2166136261;for(let i=0;i<k.length;i++)h=Math.imul(h^k.charCodeAt(i),16777619);return(h>>>0)%16;}
 while(bucket(external)===bucket('f100'))external+='x';
 fails(()=>selected(full.revision,['f100'],s=>{s.rows[external]={id:external};s.revision++;return s}),'partial write outside selected shard rejected');
 const same=after.st.load().state;
 ok(JSON.stringify(same.rows.f101)===JSON.stringify(full.rows.f101)&&same.revision===full.revision,'rejected mutation preserves prior checkpoint');
 return {tests,counts};
}
if(typeof module!=='undefined'&&module.exports)module.exports=run;
