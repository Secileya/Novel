'use strict';
function run(L){
 const names=[],ok=(v,n)=>{if(!v)throw Error(n);names.push(n);},fails=(f,n)=>{let x=false;try{f()}catch(e){x=true}ok(x,n);};
 const item=(id,version,parents=['root'])=>({id,version,parents,mime:'text/plain'});
 let s=L.init('fixture','change-0','epoch1');
 s=L.listPage(s,0,null,{items:[item('rootdoc','1'),item('other','1')],next:'list-2'});
 ok(!s.complete&&s.phase==='LIST','first page cannot certify coverage');
 fails(()=>L.listPage(s,0,null,{items:[],next:null}),'stale checkpoint rejected');
 fails(()=>L.listPage(s,1,'wrong',{items:[],next:null}),'wrong cursor rejected');
 fails(()=>L.listPage(s,1,'list-2',{items:[],next:null,incomplete:true}),'provider incomplete search rejected');
 s=L.listPage(s,1,'list-2',{items:[item('rootdoc','2')],next:null});
 ok(s.phase==='REPLAY'&&!s.complete&&s.rows.rootdoc.status==='RECHECK_DURING_SCAN','change during list requires replay');
 s=L.changes(s,2,'change-0',{items:[item('rootdoc','3',['nested']),item('newfile','1')],next:'change-1'});
 ok(s.rows.rootdoc.parents[0]==='nested'&&s.rows.newfile.version==='1'&&!s.complete,'move and concurrent creation discovered');
 s=L.changes(s,3,'change-1',{items:[{id:'other',removed:true}],final:'change-2'});
 ok(s.complete&&s.rows.other.status==='UNAVAILABLE_KEEP_HISTORY','deletion preserves record');
 ok(L.status(s).overall==='PARTIAL','inventory complete not overall success');
 const h='a'.repeat(64),proof={sourceId:'rootdoc',version:'3',sourceSha256:h,destinationSha256:h,destination:'fixture/path',projectId:'p00001',readbackVerified:true,privateSourceVerified:true,receiptId:'r1',representation:'raw'};
 fails(()=>L.verified(s,4,'rootdoc',{...proof,version:'2'}),'stale version receipt rejected');
 fails(()=>L.verified(s,4,'rootdoc',{...proof,destinationSha256:'b'.repeat(64)}),'destination mismatch rejected');
 s=L.verified(s,4,'rootdoc',proof);ok(s.rows.rootdoc.status==='VERIFIED_REPRESENTATION','verified bytes only verify representation');
 fails(()=>L.verified(s,5,'rootdoc',{...proof,destination:'different'}),'immutable receipt collision rejected');
 s=L.changes(s,5,'change-2',{items:[item('rootdoc','3',['nested'])],final:'change-3'});
 ok(s.rows.rootdoc.status==='VERIFIED_REPRESENTATION','identical event retains verified representation');
 s=L.changes(s,6,'change-3',{items:[item('rootdoc','4',['nested'])],final:'change-4'});
 ok(s.rows.rootdoc.status==='DISCOVERED_UNCLASSIFIED'&&Object.keys(s.receipts).length===1,'updated file requeued, earlier receipt retained');
 s=L.invalidate(s,7,'expired cursor');ok(!s.complete&&s.phase==='RESCAN_REQUIRED'&&Object.keys(s.receipts).length===1,'expired cursor invalidates coverage without discarding history');
 fails(()=>L.listPage(L.init('fixture','start','epoch1'),0,null,{items:[item('__proto__','1')],next:null}),'prototype-like metadata ID rejected');
 return names;
}
if(typeof module!=='undefined'&&module.exports){module.exports=run;if(require.main===module)console.log(JSON.stringify(run(require('./ledger_core.js')),null,2));}
