'use strict';
function run(R,S,digest){
 const out=[],ok=(v,n)=>{if(!v)throw Error(n);out.push(n);},fails=(f,n)=>{let x=false;try{f()}catch(_){x=true;}ok(x,n);};
 const bytes=[65,13,10],db=b=>digest(b.join(',')),p={key:digest('raw'),sha256:db(bytes),bytes:3,mime:'application/octet-stream'};
 function fixture(){
  let held=true,flags={},journal={},objects={},alloc=0,creates=0,guardCount=0;
  const env={held:()=>held,digestText:digest,digestBytes:db,getJournal:k=>journal[k]||null,putJournal:(k,v)=>{if(flags.failIntent&&v.status==='CREATE_INTENT')throw Error('checkpoint interrupted');journal[k]=JSON.parse(JSON.stringify(v));},checkFolder:()=>{if(flags.shared)throw Error('shared');},
   findLegacy:()=>flags.legacy||[],allocate:()=> 'f'+(++alloc),findById:id=>flags.invisible?null:objects[id]||null,createAt:(id,b,p)=>{creates++;if(objects[id]){let e=Error('conflict');e.code=409;throw e;}objects[id]={id,bytes:b.slice(),p,version:'1'};if(flags.lost){flags.lost=false;throw Error('lost response');}return {id};},isConflict:e=>e.code===409,
   readPrivate:q=>{let x=objects[q.objectId];if(!x)throw Error('absent');return {objectId:x.id,key:x.p.key,mime:x.p.mime,parentId:'folder',version:x.version,ownerOnly:!flags.badOwner,identityVerified:true,bytes:flags.badHash?[0,0,0]:x.bytes.slice()};}};
  let writer=R.create(S,env,'folder','writer');
  const go=(q=p,b=bytes)=>writer.preserve(q.key,b,q,()=>{guardCount++;if(flags.revoked)throw Error('revoked');});
  return {go,flags,journal,objects,stats:()=>({alloc,creates,guardCount}),unlock:()=>{held=false;}};
 }
 let x=fixture(),r=x.go();ok(r.readbackVerified&&r.destinationVersion==='1'&&x.stats().alloc===1&&x.stats().creates===1,'intent then exact binary create and verified version');
 ok(x.go().objectId===r.objectId&&x.stats().creates===1&&x.stats().alloc===1,'same key rerun no reallocation');
 x=fixture();x.flags.failIntent=true;fails(()=>x.go(),'durable intent write required');ok(x.stats().creates===0,'no raw upload before intent');
 x.flags.failIntent=false;ok(x.go().objectId==='f2'&&x.stats().creates===1,'unused id after pre-intent failure harmless');
 x=fixture();x.flags.lost=true;fails(()=>x.go(),'lost create response retained');ok(Object.values(x.journal)[0].status==='CREATE_INTENT','intent remains after ambiguous write');
 x.flags.invisible=true;ok(x.go().objectId==='f1'&&x.stats().alloc===1&&Object.keys(x.objects).length===1,'same preallocated id retries 409 without duplicate even with invisible lookup');
 x.flags.invisible=false;ok(x.go().destinationVersion==='1','readback idempotent');
 x.objects.f1.version='2';fails(()=>x.go(),'modified verified destination held');
 x=fixture();x.go();delete x.objects.f1;fails(()=>x.go(),'missing verified object never silently recreated');ok(x.stats().alloc===1&&x.stats().creates===1,'missing object retains original intent');
 x=fixture();x.flags.badOwner=true;fails(()=>x.go(),'nonowner readback rejected');ok(Object.values(x.journal)[0].status==='CREATE_INTENT','unverified raw not promoted');
 x=fixture();x.flags.badHash=true;fails(()=>x.go(),'wrong bytes rejected');
 x=fixture();x.flags.revoked=true;fails(()=>x.go(),'revocation before allocate');ok(x.stats().alloc===0,'no allocation on revoked authority');
 x=fixture();x.flags.shared=true;fails(()=>x.go(),'shared folder rejected before upload');
 x=fixture();x.unlock();fails(()=>x.go(),'writer lock required');
 x=fixture();x.flags.legacy=['a','b'];fails(()=>x.go(),'ambiguous legacy objects held');
 x=fixture();x.flags.legacy=['a'];x.objects.a={id:'a',bytes,p,version:'4'};ok(x.go().objectId==='a'&&x.stats().alloc===0&&x.stats().creates===0,'legacy exact raw adopted without duplication');
 x=fixture();x.go();fails(()=>x.go({...p,sha256:db([0,0,0])},[0,0,0]),'same key different identity denied');
 return out;
}
if(typeof module!=='undefined'&&module.exports){module.exports=run;if(require.main===module){const c=require('node:crypto');console.log(JSON.stringify(run(require('./raw_create_intent.js'),require('./checkpoint_store.js'),s=>c.createHash('sha256').update(s).digest('hex')),null,2));}}
