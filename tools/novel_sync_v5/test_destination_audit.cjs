'use strict';
function run(A,S,digest){
 var out=[],ok=(x,n)=>{if(!x)throw Error(n);out.push(n)},fail=(f,n)=>{let b=false;try{f()}catch(e){b=true}ok(b,n)};
 function fixture(){
  var objs={},heads={},seq=0,cursor=null,now=100000,flags={},reads=0,body=[65,66],db=b=>digest(b.join(',')),sha=db(body),k=digest('raw'),dk=digest('derived'),c={enabled:true,ownerApproved:true,mode:'PRIVATE_DESTINATION_AUDIT_ONLY',writerId:'w',controlFolderId:'ctl',revision:1,projectIds:['p00001'],allArchivedProjects:false,intervalMs:3600000};
  var io={digest,head:k=>heads[k]||null,setHead:(k,v)=>heads[k]=v,put:(s,r)=>{var id='o'+(++seq);objs[id]=r;return id},get:id=>objs[id],lock:f=>f()},store=n=>S.build(io,n),ar=store('archive'),dr=store('derived'),au=store('destination_audit');
  var raw={identity:k,projectId:'p00001',objectId:'raw',folderId:'af',destinationVersion:'1',sha256:sha,bytes:2,mime:'text/plain',authority:'SOURCE_ONLY',readbackVerified:true},der={key:dk,projectId:'p00001',objectId:'derived',folderId:'df',version:'1',sha256:sha,bytes:2,type:'edition',authority:'DERIVED_ONLY',readbackVerified:true};
  ar.transaction(null,()=>({scope:'archive',schema:1,revision:0,rows:{[k]:raw,other:{...raw,projectId:'p00002',identity:digest('other'),objectId:'other'}},receipts:{}}));dr.transaction(null,()=>({scope:'derived',schema:1,revision:0,rows:{[dk]:der},receipts:{}}));
  var env={writerId:'w',held:()=>true,now:()=>now,current:()=>flags.revoked?null:c,digestText:digest,digestBytes:db,cursorGet:()=>cursor,cursorSet:v=>cursor=v,verifyFolder:()=>{if(flags.folderMissing)throw Error('missing');},read:t=>{reads++;if(flags.missing)throw Error('missing');if(flags.defer){let e=Error('quota');e.v5Deferred=true;throw e;}return {objectId:t.objectId,parentId:t.folderId,key:t.key,mime:t.mime,ownerOnly:true,identityVerified:true,version:flags.edited?'2':t.version,bytes:body};},provenance:t=>({status:flags.noProv?'NO_RECEIPT':'VERIFIED_REPLICA_NO_ECHO',receipt:{kind:t.kind==='derived'?'DERIVED_OUTPUT':'DRIVE_INTERNAL_REPLICA',destination:{id:t.objectId,sha256:t.sha256}}}),classifyError:e=>e.message==='missing'?'DESTINATION_MISSING_REVIEW':null};
  var b=A.build(S,{archive:ar,derived:dr,audit:au},env);
  function next(){for(var i=0;i<40;i++){var x=b.step(c);if(x.status!=='DESTINATION_AUDIT_CURSOR_ADVANCED')return x;}return {status:'IDLE'};}
  return {next,flags,reads:()=>reads,advance:()=>now+=3600001,c,ar,dr,au,raw,der,b};
 }
 var x=fixture();ok(x.next().status==='DESTINATION_BYTES_VERIFIED','raw receipt verified');ok(x.next().status==='DESTINATION_BYTES_VERIFIED','derived receipt verified');ok(x.next().status==='IDLE'&&x.reads()===2,'cooldown avoids repeated bytes and unapproved project');x.advance();ok(x.next().status==='DESTINATION_BYTES_VERIFIED','periodic revisit');
 x=fixture();x.flags.edited=true;ok(x.next().status==='DESTINATION_CHANGED_REVIEW','edited destination held');ok(x.ar.loadHeader().state.revision===0,'audit does not change original manifest');
 x=fixture();x.flags.missing=true;ok(x.next().status==='DESTINATION_MISSING_REVIEW','missing object recorded not recreated');
 x=fixture();x.flags.folderMissing=true;ok(x.next().status==='DESTINATION_MISSING_REVIEW'&&x.reads()===0,'missing parent recorded without object read');
 x=fixture();x.flags.noProv=true;ok(x.next().status==='DESTINATION_PROVENANCE_REVIEW','missing lineage held');
 x=fixture();x.flags.defer=true;fail(()=>x.next(),'quota pause propagates');x.flags.defer=false;ok(x.next().status==='DESTINATION_BYTES_VERIFIED','retry same object after quota');
 x=fixture();x.flags.revoked=true;fail(()=>x.next(),'revocation fences audit');
 fail(()=>A.config({...x.c,allArchivedProjects:false,projectIds:[]},'w'),'explicit scope required');
 return out;
}
module.exports=run;
