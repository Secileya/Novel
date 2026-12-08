'use strict';
function run(Q,S,L,W,G,digest){
 const out=[],ok=(v,n)=>{if(!v)throw Error(n);out.push(n);},fails=(f,n)=>{let b=false;try{f()}catch(_){b=true;}ok(b,n);};
 const cfg={enabled:true,metadataScopeApproved:true,syntheticPublicationApproved:true,writerId:'writer',branch:'validation/novel-v5-publication-20261208',revision:1};
 function fixture(){
  let objs={root:{id:'root',name:'root',mimeType:'application/vnd.google-apps.folder',ownedByMe:true,shared:false,trashed:false}},props={},n=0,flags={};
  const db=b=>digest(b.join(',')),env={writerId:'writer',held:()=>!flags.unlocked,hasAState:()=>!!flags.a,currentSetup:()=>cfg,rootId:()=> 'root',meta:id=>objs[id],permissions:()=>({permissions:[{type:'user',role:'owner'}]}),digestText:digest,digestBytes:db,
   find:(parent,tag,role)=>({files:Object.values(objs).filter(o=>o.parents&&o.parents[0]===parent&&o.appProperties&&o.appProperties.v5BSetupTag===tag&&o.appProperties.v5BSetupRole===role)}),
   create:(parent,tag,role,mime,name,bytes)=>{let id='o'+(++n);objs[id]={id,name,mimeType:mime,parents:[parent],appProperties:{v5BSetupTag:tag,v5BSetupRole:role},ownedByMe:true,shared:false,trashed:false,version:'1',size:bytes?String(bytes.length):'0',bytes};if(flags.lost){flags.lost=false;throw Error('lost response')}return {id};},
   raw:id=>flags.corrupt?[0]:objs[id].bytes,get:k=>props[k]===undefined?null:props[k],set:v=>Object.assign(props,v)};
  return {go:()=>Q.prepare(G,env,cfg),objs,props,flags,count:()=>n};
 }
 let x=fixture();ok(x.go().status==='B_FIXTURE_PREPARED'&&x.count()===3,'create separate private control/source folders and exact synthetic raw');
 let p=JSON.parse(x.props.NOVEL_V5_PUBLICATION_FIXTURE_CONFIG),r=JSON.parse(x.props.NOVEL_V5_PRIVATE_SOURCE_CONFIG);ok(r.rules.length===1&&r.rules[0].sourceId===p.sourceId&&p.sourceFolderId!==p.folderId,'only one synthetic source read authorized');
 ok(x.go().status==='B_FIXTURE_PREPARED'&&x.count()===3,'setup idempotence');
 x.props.NOVEL_V5_PRIVATE_SOURCE_ENABLED='false';fails(()=>x.go(),'cannot silently re-enable disabled source');
 x=fixture();x.flags.a=true;fails(()=>x.go(),'existing A script refused');ok(x.count()===0,'A guard before creation');
 x=fixture();x.flags.unlocked=true;fails(()=>x.go(),'setup requires lock');
 x=fixture();x.flags.lost=true;fails(()=>x.go(),'lost create response interrupts');ok(x.go().status==='B_FIXTURE_PREPARED'&&x.count()===3,'retry recovers created object');
 x=fixture();x.flags.corrupt=true;fails(()=>x.go(),'bad fixture bytes no configuration');ok(!Object.keys(x.props).length,'no properties on bad readback');
 fails(()=>Q.config({...cfg,metadataScopeApproved:false},'writer'),'metadata consent required');
 fails(()=>Q.config({...cfg,branch:'main'},'writer'),'main denied');
 let objects={},head=null,n=0,reads=0;const st=S.build({digest,head:()=>head,setHead:(s,p)=>head=p,put:(s,v)=>{let k='k'+(++n);objects[k]=v;return k},get:k=>{reads++;return objects[k]},lock:f=>f()},'user');
 st.transaction(null,()=>L.init('user','c0','e1'));st.transactionKeys(0,['a','b'],s=>L.listPage(s,0,null,{items:[{id:'a',version:'1',name:G.name,mime:'text/plain',parents:['src']},{id:'b',version:'1',name:'other',mime:'text/plain',parents:['root']}],next:null}));st.transaction(1,s=>L.changes(s,1,'c0',{items:[],final:'c1'}));
 let seen=[];const run=id=>W.selected(st,'worker','nonce',()=>1000,10000,j=>{seen.push(j.id);return {status:'RETRY',retryAt:2000}},id,{policyRevision:1});
 ok(run('a').status==='RETRY'&&seen.join()==='a'&&!st.load().state.rows.b.work,'selected source never claims unrelated source');
 ok(run('a').status==='SELECTED_SOURCE_HELD'&&seen.length===1,'selected retry deadline honored');
 ok(run('missing').status==='SELECTED_SOURCE_NOT_FOUND','selected missing source not claimed');
 let h=st.loadHeader().state,row=st.loadKeys(['a']).state.rows.a,c={sourceVersion:'1',sourceFolderId:'src'};
 ok(Q.choose(h,row,c,W)==='private','fixture stage selects private lane');
 ok(Q.choose(h,{...row,version:'2'},c,W)==='hold','changed fixture held');
 ok(Q.choose(h,null,c,W)==='inventory','missing fixture requires inventory');
 ok(Q.choose(h,{...row,status:'UNAVAILABLE_KEEP_HISTORY'},c,W)==='hold','removed fixture held rather than retried');
 return out;
}
if(typeof module!=='undefined'&&module.exports)module.exports=run;
