'use strict';
function run(L,R,V,S,W,reg,digest){
 const out=[],ok=(v,n)=>{if(!v)throw Error(n);out.push(n)};
 const bytes=[65],proof={sourceId:'a',version:'1',representation:'raw',sha256:digest('A'),bytes:1,mime:'text/plain',key:digest('raw'),objectId:'obj',readbackVerified:true,liveVersionVerified:true};
 let h={schema:1,scope:'inventory_user',revision:0,epoch:'e1',phase:'LIVE',complete:true},row={id:'a',version:'1',name:'稿.txt',mime:'text/plain',parents:['root'],epoch:'e1',privateReceipts:{[proof.key]:proof}};
 row.work={identity:W.identity({...h,scope:'user'},row)};
 ok(L.candidate('drive',h,row,null,W).proof===proof,'Drive current private receipt selected');
 ok(!L.candidate('drive',h,{...row,version:'2'},null,W),'old Drive version not selected');
 ok(!L.candidate('drive',h,{...row,status:'UNAVAILABLE_KEEP_HISTORY'},null,W),'removed Drive source not selected');
 const gp={...proof,sourceId:'g',version:'b:100644',path:'小說/理惠/稿.txt',blob:'b',mode:'100644'},gr={id:'g',version:gp.version,path:gp.path,blob:gp.blob,mode:gp.mode,status:'PRESENT_METADATA_ONLY'};
 ok(L.candidate('github',h,gr,{version:gp.version,status:'PRIVATE_RAW_VERIFIED',receipt:gp},W).source.scope==='github_main','Git reverse verified receipt selected');
 ok(!L.candidate('github',h,gr,{version:gp.version,status:'PRIVATE_HISTORICAL_VERIFIED',receipt:gp},W),'historical Git receipt not current');
 let head=null,objs={},seq=0,now=1,context='c1',cursor=null,calls=0,cache=false,fail=false;
 const io={digest,head:()=>head,setHead:(s,p)=>head=p,put:(s,v)=>{let id='o'+(++seq);objs[id]=v;return id},get:id=>objs[id],lock:f=>f()};
 const inv=S.build(io,'inventory_user');inv.transaction(null,()=>({...h,rows:{a:row},receipts:{}}));
 const env={held:()=>true,now:()=>now,contextRevision:()=>context,digestText:digest,cursorGet:()=>cursor,cursorSet:c=>cursor=c,bookFor:()=>({peek:()=>cache,resolve:()=>{calls++;if(fail)throw Error('readback');cache=true;return {status:'PRIVATE_PROJECT_IDENTIFIED',reason:'TEST'};}})};
 const step=()=>L.step(S,W,'drive',inv,null,reg,env);
 function cycle(){let results=[];for(let i=0;i<20;i++){let r=step();results.push(r.status);if(r.status==='RESOLUTION_IDLE')break;}return results;}
 ok(cycle().includes('PRIVATE_PROJECT_IDENTIFIED')&&calls===1,'bounded lane automatically processes receipt');
 ok(step().status==='RESOLUTION_IDLE_CACHED'&&calls===1,'idle cursor avoids rescans');
 now+=300001;ok(cycle().includes('RESOLUTION_IDLE')&&calls===1,'fresh resolution avoids raw re-read');
 context='c2';cache=false;fail=true;ok(cycle().includes('RESOLUTION_RECHECK_REQUIRED')&&calls===2,'failed raw remains review and other shards proceed');
 now+=300001;fail=false;ok(cycle().includes('PRIVATE_PROJECT_IDENTIFIED')&&calls===3,'failed resolution retried in next scan');
 cache=false;const prior=cursor;ok(L.selected(S,W,inv,reg,env,'a').status==='PRIVATE_PROJECT_IDENTIFIED'&&calls===4&&cursor===prior,'selected source uses scoped load without moving general cursor');ok(L.selected(S,W,inv,reg,env,'a').status==='RESOLUTION_SELECTED_CACHED'&&calls===4,'selected cache reused');ok(L.selected(S,W,inv,reg,env,'missing').status==='RESOLUTION_SELECTED_PROOF_PENDING'&&calls===4,'missing selected proof not replaced by unrelated source');
 return out;
}
if(typeof module!=='undefined'&&module.exports)module.exports=run;
