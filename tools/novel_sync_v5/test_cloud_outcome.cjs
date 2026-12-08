'use strict';
function run(O,F,V,S,R,digest){
 var out=[],ok=(x,n)=>{if(!x)throw Error(n);out.push(n)},fail=(f,n)=>{let b=false;try{f()}catch(e){b=true;}ok(b,n)};
 function fixture(){
  var c={enabled:true,ownerApproved:true,metadataScopeApproved:true,separateWriterConfirmed:true,mode:'SYNTHETIC_PRIVATE_ONLY',writerId:'writer',runId:'fixture01',revision:1},enc=s=>s.split('').map(x=>x.charCodeAt(0)),dec=b=>String.fromCharCode(...b),db=b=>digest(dec(b)),env={encode:enc,decode:dec,decode64:()=>[137,80,78,71],digestBytes:db,digestText:digest},spec=F.spec(c,env),tag=digest(S.canonical(['unified-cloud-fixture-v1','writer',c.runId])),roles={},meta={},body={},receipts={},flags={},mut=null,updates=0;
  for(var r of spec){var id='f_'+r.role;roles[r.role]={id,status:'VERIFIED'};meta[id]={id,name:r.name,mimeType:r.mime,parents:[roles[r.parent]?.id||'root'],version:'1',ownedByMe:true,shared:false,trashed:false,appProperties:{v5UnifiedFixture:tag,v5FixtureRole:r.role},size:r.bytes?.length||0,sha256Checksum:r.bytes?db(r.bytes):null};body[id]=r.bytes;}
  var projects=['known','new'].map((k,i)=>({id:'p0000'+(i+1),title:spec.find(r=>r.role===k).name,path:'小說/'+spec.find(r=>r.role===k).name,aliases:[],worldlines:[],kind:'creative_project'})),registry={schema:1,revision:2,nextId:3,projects},ar={scope:'project_archive_manifest',revision:1,rows:{}},rd={rows:{}},inv={complete:true,phase:'LIVE',rows:{}};
  function add(r,version,b){var p=projects[r.parent==='known'?0:1],id=roles[r.role].id,key=V.key({provider:'drive',scope:'user',id}),sha=db(b),identity=digest('a'+id+version),obj='a_'+id+'_'+version,a={identity,projectId:p.id,folderId:'archive_'+p.id,sourceKey:key,sourceVersion:version,sourceName:r.name,sha256:sha,bytes:b.length,mime:r.mime,label:'raw',worldlineId:null,kind:r.mime==='text/plain'?'chapter':'image',sourceLayerHint:null,objectId:obj,destinationVersion:'1',authority:'SOURCE_ONLY',readbackVerified:true};
   ar.rows[identity]=a;var old=ar.rows['latest_'+id];ar.rows['latest_'+id]={projectId:p.id,identity,sha256:sha,sourceVersion:version,status:'CURRENT_SOURCE_VERIFIED'};if(old)ar.rows['diff_'+id]={status:'DIFFERENCE_REVIEW',projectId:p.id,sourceKey:key,previous:old.identity,current:identity};
   inv.rows[id]={version,privateReceipts:{proof:{sourceId:id,version,sha256:sha,readbackVerified:true,liveVersionVerified:true}}};body[obj]=b;receipts[obj]={kind:'DRIVE_INTERNAL_REPLICA',source:{id,version,sha256:sha,parentId:meta[id].parents[0]},destination:{id:obj,sha256:sha}};
   if(r.mime==='text/plain'){var k=digest(S.canonical([R.REV,'edition',identity,sha,a.sourceName,a.kind,obj]));derivative(k,p,identity,'edition',R.render(dec(b),a));}
  }
  function derivative(k,p,sourceId,type,text){var b=enc(text),id='d_'+k,sha=db(b);rd.rows[k]={projectId:p.id,type,sourceId,key:k,sha256:sha,bytes:b.length,objectId:id,folderId:'derived_'+p.id,version:'1',authority:'DERIVED_ONLY',readbackVerified:true};body[id]=b;receipts[id]={kind:'DERIVED_OUTPUT',sourceId,destination:{id,sha256:sha}};return rd.rows[k];}
  function indexes(){for(var p of projects){var v=R.manifestView(S,ar,p),o={};for(var a of v.entries){var k=digest(S.canonical([R.REV,'edition',a.identity,a.sha256,a.sourceName,a.kind,a.objectId]));if(rd.rows[k])o[a.identity]=rd.rows[k];}var sig=digest(S.canonical([R.REV,p.id,v.folderId,v.entries])),k=digest(S.canonical([R.REV,'index',sig,Object.keys(o).sort().map(k=>[k,o[k].key])])),ix=derivative(k,p,sig,'index',R.index(p,v,o));rd.rows[digest(S.canonical([R.REV,'latest-index',p.id]))]={indexId:ix.objectId,indexKey:k,signature:sig};}}
  spec.filter(x=>x.bytes).forEach(r=>add(r,'1',r.bytes));indexes();
  Object.assign(env,{writerId:'writer',held:()=>true,approved:()=>!flags.revoked,state:()=>({complete:true,tag,roles}),mutation:()=>mut,setMutation:v=>mut=JSON.parse(JSON.stringify(v)),meta:id=>meta[id]||{id},permissions:()=>({permissions:[{type:'user',role:'owner'}]}),raw:id=>body[id],snapshot:()=>({registry,archive:ar,reading:rd,inventory:inv,control:{policy:{rules:[]}}}),snapshotMatches:()=>!flags.changed,verifyFolder:()=>{},verifyPrivate:()=>!flags.privateBad,readObject:(f,r)=>({objectId:r.objectId,parentId:f,key:r.key,ownerOnly:true,identityVerified:true,version:'1',bytes:flags.corrupt?[0]:body[r.objectId]}),provenance:m=>({status:'VERIFIED_REPLICA_NO_ECHO',receipt:receipts[m.id]}),update:(id,b,v)=>{updates++;body[id]=b;meta[id].version='2';meta[id].size=b.length;meta[id].sha256Checksum=db(b);if(flags.lost)throw Error('lost response');}});
  return {go:phase=>O.verify(V,S,F,R,env,c,phase),mutate:()=>O.mutate(V,S,F,R,env,c),flags,stats:()=>updates,ar,rd,body,meta,finish:()=>{var r=spec.find(x=>x.role==='new_text');ar.revision++;add(r,'2',body[roles.new_text.id]);indexes();}};
 }
 let x=fixture();ok(x.go('v1').archives===3,'v1 actual receipt and byte readback');
 x.flags.corrupt=true;fail(()=>x.go('v1'),'corrupt archive cannot pass');
 x=fixture();x.flags.privateBad=true;fail(()=>x.go('v1'),'private raw object readback required');
 x=fixture();x.meta.f_new_text.sha256Checksum=digest('foreign');fail(()=>x.mutate(),'foreign synthetic role digest prevents mutation');
 x=fixture();x.flags.changed=true;fail(()=>x.go('v1'),'snapshot changed cannot pass');
 x=fixture();x.flags.lost=true;fail(()=>x.mutate(),'lost update response retains intent');x.flags.lost=false;ok(x.mutate().status==='CLOUD_FIXTURE_VERSION_UPDATED'&&x.stats()===1,'readback recovery no second update');ok(x.mutate().status==='CLOUD_FIXTURE_VERSION_ALREADY_UPDATED','mutation idempotent');
 ok(x.go('v2').status==='CLOUD_OUTCOME_PENDING','new source not sufficient without archive/index');
 x.finish();ok(x.go('v2').archives===4&&x.go('v2').editions===3,'v2 old and new bytes, differences and latest index');
 x=fixture();delete x.rd.rows[Object.keys(x.rd.rows)[0]];ok(x.go('v1').status==='CLOUD_OUTCOME_PENDING','missing edition blocks baseline');ok(x.mutate().status==='CLOUD_OUTCOME_PENDING'&&x.stats()===0,'no mutation without verified baseline');
 x=fixture();x.flags.revoked=true;fail(()=>x.mutate(),'revoked setup no mutation');
 return out;
}
module.exports=run;
