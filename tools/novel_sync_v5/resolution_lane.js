/* Bounded private classification lane over existing verified receipts.
 * Cursor is only a scheduling hint, never proof of classification. */
var NovelV5ResolutionLane=(function(){
'use strict';
function candidate(provider,h,row,other,W){
 if(!row)return null;var proof,source;
 if(provider==='drive'){
  if(row.epoch!==h.epoch||['UNAVAILABLE_KEEP_HISTORY','NOT_OBSERVED_IN_SCOPE_KEEP_HISTORY'].includes(row.status)||!row.version||!row.work||row.work.identity!==W.identity(Object.assign({},h,{scope:'user'}),row))return null;
  var matches=Object.values(row.privateReceipts||{}).filter(p=>p.sourceId===row.id&&p.version===row.version&&p.representation==='raw'&&p.mime===row.mime&&p.readbackVerified===true&&p.liveVersionVerified===true);
  if(matches.length!==1)return null;proof=matches[0];source={provider:'drive',scope:'user',id:row.id,version:row.version,name:row.name};
 }else if(provider==='github'){
  if(row.status!=='PRESENT_METADATA_ONLY'||!other||other.status!=='PRIVATE_RAW_VERIFIED'||other.version!==row.version||!other.receipt)return null;
  proof=other.receipt;if(proof.path!==row.path||proof.blob!==row.blob||proof.mode!==row.mode||proof.version!==row.version||proof.sourceId!==row.id||proof.liveVersionVerified!==true||proof.readbackVerified!==true)return null;
  source={provider:'github',scope:'github_main',id:row.id,version:row.version,name:row.path.split('/').pop(),path:row.path};
 }else throw Error('RESOLUTION_LANE_PROVIDER');
 return {source,rep:{label:'raw',sha256:proof.sha256,mime:proof.mime,bytes:proof.bytes},proof};
}
function step(S,W,provider,inv,reverse,reg,env){
 if(!env.held())throw Error('RESOLUTION_LANE_LOCK');var header=inv.loadHeader(),h=header&&header.state;
 if(!h||!h.complete||h.phase!=='LIVE')return {status:'RESOLUTION_INVENTORY_PENDING',overall:'PARTIAL'};
 var context=env.contextRevision(),now=env.now(),key=env.digestText(S.canonical([provider,context,reg.revision,provider==='drive'?h.epoch:h.head]));
 var old=env.cursorGet(),valid=old&&old.key===key&&old.checksum===env.digestText(S.canonical([old.key,old.shard,old.after,old.until]))&&Number.isSafeInteger(old.shard)&&old.shard>=0&&old.shard<=inv.shardCount&&(old.after===null||typeof old.after==='string')&&Number.isFinite(old.until);
 var cur=valid?old:{key,shard:0,after:null,until:0};
 if(cur.shard===inv.shardCount&&cur.until>now)return {status:'RESOLUTION_IDLE_CACHED',overall:'PARTIAL'};
 if(cur.shard===inv.shardCount)cur={key,shard:0,after:null,until:0};
 function save(shard,after,until){var next={key,shard,after,until};next.checksum=env.digestText(S.canonical([key,shard,after,until]));env.cursorSet(next);if(S.canonical(env.cursorGet())!==S.canonical(next))throw Error('RESOLUTION_CURSOR_READBACK');}
 var a=inv.loadShard(cur.shard),b=reverse&&reverse.loadShard(cur.shard);
 if(!a||a.state.revision!==h.revision||reverse&&!b)return {status:'RESOLUTION_CHECKPOINT_RETRY',overall:'PARTIAL'};
 var keys=Object.keys(a.state.rows).sort().filter(k=>cur.after===null||k>cur.after),examined=0,last=cur.after;
 for(var k of keys){
  last=k;var row=a.state.rows[k],input=candidate(provider,h,row,b&&b.state.rows[k],W);
  if(!input)continue;
  var book=env.bookFor(input,row,h);
  if(book.peek(reg,input.source,input.rep)){examined++;if(examined>=8){save(cur.shard,last,0);return {status:'RESOLUTION_CACHE_PAGE',overall:'PARTIAL'};}continue;}
  try{var result=book.resolve(reg,input);save(cur.shard,last,0);return {status:result.status,reason:result.reason,overall:'PARTIAL'};}
  catch(e){if(e&&e.v5Deferred)throw e;save(cur.shard,last,0);return {status:'RESOLUTION_RECHECK_REQUIRED',overall:'PARTIAL'};}
 }
 var n=cur.shard+1;save(n,null,n===inv.shardCount?now+300000:0);return {status:n===inv.shardCount?'RESOLUTION_IDLE':'RESOLUTION_SHARD_ADVANCED',overall:'PARTIAL'};
}
function selected(S,W,inv,reg,env,id){
 if(!env.held()||typeof id!=='string'||!/^[A-Za-z0-9_-]{1,160}$/.test(id))throw Error('RESOLUTION_SELECTED_SCOPE');
 var h=inv.loadHeader();if(!h||!h.state.complete||h.state.phase!=='LIVE')return {status:'RESOLUTION_INVENTORY_PENDING',overall:'PARTIAL'};
 var x=inv.loadKeys([id]);if(!x||x.state.revision!==h.state.revision)return {status:'RESOLUTION_CHECKPOINT_RETRY',overall:'PARTIAL'};
 var row=x.state.rows[id],input=candidate('drive',h.state,row,null,W);
 if(!input)return {status:'RESOLUTION_SELECTED_PROOF_PENDING',overall:'PARTIAL'};
 var book=env.bookFor(input,row,h.state),cached=book.peek(reg,input.source,input.rep);
 if(cached)return {status:'RESOLUTION_SELECTED_CACHED',overall:'PARTIAL'};
 try{var r=book.resolve(reg,input);return {status:r.status,reason:r.reason,overall:'PARTIAL'};}
 catch(e){if(e&&e.v5Deferred)throw e;return {status:'RESOLUTION_RECHECK_REQUIRED',overall:'PARTIAL'};}
}
return {candidate,step,selected};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=NovelV5ResolutionLane;
