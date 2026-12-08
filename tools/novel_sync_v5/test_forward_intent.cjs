'use strict';
function run(I,S,digest){
 let tests=[],ok=(x,n)=>{if(!x)throw Error(n);tests.push(n)},fails=(f,n)=>{let b=false;try{f()}catch(_){b=true}ok(b,n)};
 let bytes=[65,66],db=b=>digest(b.join(',')),sha=db(bytes),path='小說/測試/來源原件/drive/user/source/'+sha+'/raw/test.txt';
 let w={path,approval:{sourceId:'source',version:'1',sha256:sha,mime:'text/plain',bytes:2,pathSha256:digest(path),projectPath:'小說/測試'},source:{provider:'drive',scope:'user',id:'source',version:'1',sha256:sha,bytes:2,mime:'text/plain',parentId:'parent',ownerOnly:true,readbackVerified:true}};
 let actual={path,bytes,sha256:sha,blob:'a'.repeat(40),commit:'b'.repeat(40),mode:'100644'};
 function fixture(){let ptr=null,journal={},flags={},seen=null,receipts=0;
 const book=I.build(S,{held:()=>!flags.unlock,digestText:digest,digestBytes:db,gitSha:()=>actual.blob,pendingGet:()=>ptr,pendingSet:v=>{if(flags.pointerFail)throw Error('pointer fail');ptr=v;},getJournal:k=>journal[k]||null,putJournal:(k,v)=>journal[k]=JSON.parse(JSON.stringify(v)),readPublic:()=>seen,recordReplica:x=>{if(flags.receiptFail)throw Error('receipt fail');receipts++;}});
 return {book,flags,set:v=>seen=v,stats:()=>receipts,go:()=>book.begin(w,()=>{if(flags.revoke)throw Error('revoked')})};}
 let x=fixture(),j=x.go();ok(j.status==='FORWARD_WRITE_INTENT'&&x.book.pending().jid===j.jid,'intent and pending pointer durable before upload');
 fails(()=>x.book.begin({...w,source:{...w.source,version:'2'},approval:{...w.approval,version:'2'}},()=>{}),'one unresolved public write at a time');
 ok(x.book.recover().status==='FORWARD_PENDING_DESTINATION_NOT_OBSERVED'&&x.book.pending(),'absence cannot prove lost request did not commit');
 x.set(actual);x.flags.revoke=true;ok(x.book.recover().status==='FORWARD_HISTORICAL_RECEIPT_RECOVERED'&&!x.book.pending()&&x.stats()===1,'already-public bytes recovered despite later revocation');
 x=fixture();j=x.go();x.flags.receiptFail=true;x.set(actual);fails(()=>x.book.recover(),'receipt failure leaves pending intent');x.flags.receiptFail=false;ok(x.book.recover().status==='FORWARD_HISTORICAL_RECEIPT_RECOVERED'&&!x.book.pending(),'receipt retry readback only');
 x=fixture();x.go();x.set({...actual,bytes:[0]});fails(()=>x.book.recover(),'mismatched public bytes not attributed');ok(!!x.book.pending(),'collision remains pending');
 x=fixture();x.flags.revoke=true;fails(()=>x.go(),'revocation before intent');ok(!x.book.pending(),'no intent on revoked approval');
 x=fixture();x.flags.pointerFail=true;fails(()=>x.go(),'pointer interruption prevents provider call');x.flags.pointerFail=false;ok(x.go().status==='FORWARD_WRITE_INTENT','journal reused after interrupted pointer');
 return tests;
}
module.exports=run;
