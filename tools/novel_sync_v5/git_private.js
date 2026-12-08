/* GitHub -> owner-only private raw, independently authorized.
 * Never writes GitHub, a project destination, or Canon. One writer lock;
 * one inventory shard / at most one raw job per step. The work checkpoint
 * keeps latest receipt per observational path; older receipts remain in
 * immutable checkpoint history. Private preservation is not project sync.
 */
var NovelV5GitPrivate=(function(){
'use strict';
var SCOPE='github_reverse_private',MIME='application/octet-stream',LIMIT=1048576;
var hex40=x=>typeof x==='string'&&/^[a-f0-9]{40}$/.test(x),hex64=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),id=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,160}$/.test(x);
var roles=['SOURCE_CANDIDATE_REVIEW','AUTHORITY_PATH_SOURCE_REVIEW','MODIFIED_KNOWN_OUTPUT_REVIEW','SYNC_PATH_PROVENANCE_REVIEW','POSSIBLE_DERIVED_REVIEW','SUPPORT_REVIEW'];
function pathOK(p){return typeof p==='string'&&p.length>0&&p.length<=4096&&!p.includes('\u0000')&&!p.split('/').some(s=>!s||s==='.'||s==='..');}
function config(c,writer){
 if(!c||c.enabled!==true||c.ownerApproved!==true||c.mode!=='GITHUB_PRIVATE_RAW_ONLY'||c.repository!=='Secileya/Novel'||c.branch!=='main'||c.writerId!==writer||!id(writer)||!id(c.folderId)||!Number.isSafeInteger(c.revision)||c.revision<1||!Array.isArray(c.rules)||c.rules.length>200)throw Error('GIT_PRIVATE_POLICY_REQUIRED');
 var ids=new Set();
 c.rules.forEach(r=>{if(!r||!id(r.id)||ids.has(r.id)||!['allow','deny'].includes(r.effect)||!['exact','prefix'].includes(r.match)||!pathOK(r.path))throw Error('GIT_PRIVATE_RULE_INVALID');ids.add(r.id);
  if(r.effect==='allow'&&(r.ownerApproved!==true||!Array.isArray(r.roles)||!r.roles.length||r.roles.some(x=>!roles.includes(x))||!Number.isSafeInteger(r.maxBytes)||r.maxBytes<0||r.maxBytes>LIMIT))throw Error('GIT_PRIVATE_ALLOW_INVALID');});
 return c;
}
function rule(c,row){
 if(!row||row.status!=='PRESENT_METADATA_ONLY'||row.type!=='blob'||!['100644','100755'].includes(row.mode)||!pathOK(row.path)||!hex40(row.blob)||!Number.isSafeInteger(row.bytes)||row.bytes<0||row.bytes>LIMIT||!row.tags||!roles.includes(row.tags.role))return null;
 var found=c.rules.filter(r=>r.match==='exact'?row.path===r.path:row.path===r.path||row.path.startsWith(r.path+'/'));
 if(found.some(r=>r.effect==='deny'))return null;
 found=found.filter(r=>r.effect==='allow'&&r.roles.includes(row.tags.role)&&row.bytes<=r.maxBytes);
 return found.length===1?found[0]:null;
}
function provider(gh,readBlob,gitSha){
 var cache=new Map();
 function head(){var r=gh('/git/ref/heads/main');if(!r||r.ref!=='refs/heads/main'||!r.object||r.object.type!=='commit'||!hex40(r.object.sha))throw Error('GIT_PRIVATE_HEAD_INVALID');return r.object.sha;}
 function tree(t){if(cache.has(t))return cache.get(t);var r=gh('/git/trees/'+t);if(!r||r.sha!==t||r.truncated!==false||!Array.isArray(r.tree)||r.tree.length>20000)throw Error('GIT_PRIVATE_TREE_INCOMPLETE');
  var entries=new Map();r.tree.forEach(x=>{if(!x||!pathOK(x.path)||x.path.includes('/')||entries.has(x.path)||!hex40(x.sha)||!['tree','blob','commit'].includes(x.type))throw Error('GIT_PRIVATE_TREE_INVALID');entries.set(x.path,x);});
  if(cache.size>=64)cache.delete(cache.keys().next().value);cache.set(t,entries);return entries;
 }
 function locate(commit,path){
  if(!hex40(commit)||!pathOK(path))throw Error('GIT_PRIVATE_LOCATOR_INVALID');
  var parts=path.split('/');if(parts.length>48)throw Error('GIT_PRIVATE_DEPTH_LIMIT');
  var c=gh('/git/commits/'+commit);if(!c||c.sha!==commit||!c.tree||!hex40(c.tree.sha))throw Error('GIT_PRIVATE_COMMIT_INVALID');
  var t=c.tree.sha;
  for(var i=0;i<parts.length;i++){var e=tree(t).get(parts[i]);if(!e)return null;if(i===parts.length-1)return {blob:e.sha,type:e.type,mode:e.mode,bytes:e.size};if(e.type!=='tree'||e.mode!=='040000')return null;t=e.sha;}
  return null;
 }
 function raw(row){var bytes=readBlob(row.blob);if(!bytes||bytes.length!==row.bytes||gitSha(bytes)!==row.blob)throw Error('GIT_PRIVATE_BLOB_READBACK_FAILED');return bytes;}
 return {head,locate,raw};
}
function process(G,S,env,header,row,c){
 config(c,env.writerId);
 if(!env.held()||!header||header.scope!==G.SCOPE||header.complete!==true||header.phase!=='LIVE'||!hex40(header.head)||row.id!==G.key(env.digestText,row.path)||row.version!==row.blob+':'+row.mode)throw Error('GIT_PRIVATE_SOURCE_FENCE');
 var selected=rule(c,row);if(!selected)return {status:'PRIVATE_READ_NOT_AUTHORIZED'};
 var seal=S.canonical(c);
 function current(){try{return S.canonical(config(env.currentConfig(),env.writerId))===seal&&env.held();}catch(e){if(e&&e.v5Deferred)throw e;return false;}}
 function live(){return current()&&env.git.head()===header.head;}
 function guard(){if(!live())throw Error('GIT_PRIVATE_AUTHORITY_OR_HEAD_CHANGED');}
 if(!current())return {status:'GIT_PRIVATE_POLICY_RECHECK'};
 if(env.git.head()!==header.head)return {status:'GIT_PRIVATE_INVENTORY_REFRESH_REQUIRED'};
 var at=env.git.locate(header.head,row.path);
 if(!at||at.blob!==row.blob||at.type!==row.type||at.mode!==row.mode||at.bytes!==row.bytes)return {status:'GIT_PRIVATE_SOURCE_RECHECK'};
 guard();var bytes=env.git.raw(row);
 if(!bytes||bytes.length!==row.bytes)throw Error('GIT_PRIVATE_BYTES_MISMATCH');
 var sha=env.digestBytes(bytes);if(!hex64(sha))throw Error('GIT_PRIVATE_DIGEST_INVALID');
 if(!live())return {status:'GIT_PRIVATE_SOURCE_RECHECK'};
 var key=env.digestText(S.canonical(['github-private-v1',G.REPO,'main',row.id,row.blob,row.mode,sha]));
 if(!hex64(key))throw Error('GIT_PRIVATE_KEY_INVALID');
 // Stable key is independent of unrelated commits, retries or policy revisions.
 if(env.reserve)env.reserve();
 var saved=env.preserve(key,bytes,{key,sha256:sha,bytes:bytes.length,mime:MIME},guard);
 if(!saved||!id(saved.objectId)||saved.key!==key||saved.sha256!==sha||saved.bytes!==bytes.length||saved.mime!==MIME||saved.readbackVerified!==true||saved.ownerOnly!==true)throw Error('GIT_PRIVATE_DESTINATION_UNVERIFIED');
 if(env.recordReplica){
  if(typeof saved.destinationVersion!=='string'||!saved.parentId)throw Error('GIT_PRIVATE_DESTINATION_VERSION_REQUIRED');
  env.recordReplica({authority:'SOURCE_ONLY',transferReceipt:key,source:{provider:'github',repository:G.REPO,branch:'main',path:row.path,commit:header.head,blob:row.blob,mode:row.mode,sha256:sha,bytes:bytes.length,readbackVerified:true},destination:{provider:'drive',scope:'user',id:saved.objectId,version:saved.destinationVersion,parentId:saved.parentId,mime:MIME,sha256:sha,bytes:bytes.length,ownerOnly:true,readbackVerified:true}});
 }
 var stillLive=live();
 return {status:stillLive?'PRIVATE_RAW_VERIFIED':'PRIVATE_HISTORICAL_VERIFIED',receipt:{sourceId:row.id,path:row.path,version:row.version,commit:header.head,blob:row.blob,mode:row.mode,key,sha256:sha,bytes:bytes.length,mime:MIME,objectId:saved.objectId,ownerOnly:true,readbackVerified:true,liveVersionVerified:stillLive,ruleId:selected.id,policyRevision:c.revision,representation:'raw'}};
}
function step(G,S,inventory,work,env,c){
 config(c,env.writerId);if(!env.held())throw Error('GIT_PRIVATE_LOCK_REQUIRED');
 var base=inventory.loadHeader(),h=base&&base.state;
 if(!h||h.scope!==G.SCOPE||!h.complete||h.phase!=='LIVE')return {status:'GIT_METADATA_PENDING',overall:'PARTIAL'};
 if(typeof h.classificationRevision!=='string')throw Error('GIT_CLASSIFICATION_REVISION_REQUIRED');
 var cfgKey=env.digestText(S.canonical(c)),scanKey=env.digestText(S.canonical([h.head,h.classificationRevision,cfgKey]));
 var w=work.loadHeader(),now=env.now();
 if(!w){work.transaction(null,()=>({schema:1,scope:SCOPE,revision:0,rows:{},receipts:{},scanKey,shard:0,after:null,until:0,earliest:null}));return {status:'GIT_PRIVATE_QUEUE_PREPARED',overall:'PARTIAL'};}
 var s=w.state;if(s.scope!==SCOPE)throw Error('GIT_PRIVATE_QUEUE_SCOPE');
 var reset=s.scanKey!==scanKey||s.shard>=inventory.shardCount&&s.until<=now;
 if(s.shard>=inventory.shardCount&&!reset)return {status:'GIT_PRIVATE_IDLE_CACHED',until:s.until,overall:'PARTIAL'};
 var shard=reset?0:s.shard,after=reset?null:s.after,earliest=reset?null:s.earliest;
 var a=inventory.loadShard(shard),b=work.loadShard(shard);
 if(!a||a.state.revision!==h.revision||!b||b.state.revision!==s.revision)return {status:'GIT_PRIVATE_CHECKPOINT_RETRY',overall:'PARTIAL'};
 var chosen=null;
 for(var k of Object.keys(a.state.rows).sort()){
  if(after&&k<=after)continue;var row=a.state.rows[k],old=b.state.rows[k];
  if(!rule(c,row))continue;
  if(old&&old.version===row.version&&old.policyKey===cfgKey&&old.status==='PRIVATE_RAW_VERIFIED')continue;
  if(old&&old.version===row.version&&old.policyKey===cfgKey&&old.retryAt>now){earliest=earliest===null?old.retryAt:Math.min(earliest,old.retryAt);continue;}
  chosen=row;break;
 }
 function mutate(keys,fn){return work.transactionKeys(s.revision,keys,st=>{var n=fn(st);n.revision++;n.scanKey=scanKey;return n;});}
 if(!chosen){
  var next=shard+1,until=next>=inventory.shardCount?Math.min(now+300000,earliest===null?Infinity:earliest):0;
  mutate([],st=>Object.assign(st,{shard:next,after:null,until,earliest}));
  return {status:next>=inventory.shardCount?'GIT_PRIVATE_IDLE':'GIT_PRIVATE_SHARD_ADVANCED',overall:'PARTIAL'};
 }
 var result;
 try{result=process(G,S,env,h,chosen,c);}catch(e){if(e&&e.v5Deferred)throw e;result={status:'GIT_PRIVATE_RETRY',reason:/^GIT_PRIVATE_[A-Z_]+$/.test(String(e&&e.message))?e.message:'PRIVATE_IO_RECHECK'};}
 if(result.status==='GIT_PRIVATE_INVENTORY_REFRESH_REQUIRED'||result.status==='GIT_PRIVATE_POLICY_RECHECK')return {status:result.status,overall:'PARTIAL'};
 var retryAt=result.status==='PRIVATE_RAW_VERIFIED'?0:now+300000;
 if(retryAt)earliest=earliest===null?retryAt:Math.min(earliest,retryAt);
 // No unverified status replaces a previously preserved object: previous
 // checkpoint retains it, and the latest row retains the last receipt.
 mutate([chosen.id],st=>{
  var prior=st.rows[chosen.id];st.rows[chosen.id]={id:chosen.id,version:chosen.version,policyKey:cfgKey,status:result.status,retryAt,receipt:result.receipt||prior&&prior.receipt&&prior.receipt.version===chosen.version&&prior.receipt||null};
  st.shard=shard;st.after=chosen.id;st.until=0;st.earliest=earliest;return st;
 });
 return {status:result.status,overall:'PARTIAL'};
}
return {config,rule,provider,process,step,SCOPE,MIME,LIMIT};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=NovelV5GitPrivate;
