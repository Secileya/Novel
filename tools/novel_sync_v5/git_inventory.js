/* GitHub main metadata discovery. No blob reads or destination writes.
 * Path identity is observational, not a permanent project/file identity.
 * Absence and changed content preserve prior immutable checkpoints.
 */
var NovelV5GitInventory=(function(){
'use strict';
var REPO='Secileya/Novel',SCOPE='github_main',MAX=20000;
var hex40=x=>typeof x==='string'&&/^[0-9a-f]{40}$/.test(x),hex64=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x);
var cp=x=>JSON.parse(JSON.stringify(x));
function canonical(x){if(x===null||typeof x!=='object')return JSON.stringify(x);if(Array.isArray(x))return '['+x.map(canonical).join(',')+']';return '{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+canonical(x[k])).join(',')+'}';}
function config(c,writer){
 if(!c||c.enabled!==true||c.metadataScopeApproved!==true||c.writerId!==writer||typeof writer!=='string'||!/^[A-Za-z0-9_-]{1,160}$/.test(writer)||c.repository!==REPO||c.branch!=='main'||c.mode!=='GITHUB_METADATA_ONLY'||typeof c.folderId!=='string'||!/^[A-Za-z0-9_-]{1,160}$/.test(c.folderId)||!Number.isSafeInteger(c.revision)||c.revision<1)throw Error('GITHUB_METADATA_SCOPE_REQUIRED');
 return c;
}
function create(gh){
 function head(){var r=gh('/git/ref/heads/main');if(!r||r.ref!=='refs/heads/main'||!r.object||r.object.type!=='commit'||!hex40(r.object.sha))throw Error('GITHUB_HEAD_UNVERIFIED');return r.object.sha;}
 function commit(h){if(!hex40(h))throw Error('invalid commit');var c=gh('/git/commits/'+h);if(!c||c.sha!==h||!c.tree||!hex40(c.tree.sha))throw Error('GITHUB_COMMIT_UNVERIFIED');return c.tree.sha;}
 function tree(t){if(!hex40(t))throw Error('invalid tree');return gh('/git/trees/'+t+'?recursive=1');}
 return {head,commit,tree};
}
function pathValid(p){return typeof p==='string'&&p.length>0&&p.length<=4096&&!p.includes('\u0000')&&!p.split('/').some(x=>!x||x==='.'||x==='..');}
function snapshot(t,expected){
 if(!hex40(expected)||!t||t.sha!==expected||t.truncated!==false||!Array.isArray(t.tree))throw Error('GITHUB_TREE_INCOMPLETE');
 if(t.tree.length>MAX)throw Error('GITHUB_TREE_REQUIRES_PAGED_TRAVERSAL');
 var paths=new Map(),files=[];
 t.tree.forEach(x=>{
  if(!x||!pathValid(x.path)||!hex40(x.sha)||paths.has(x.path)||!['tree','blob','commit'].includes(x.type))throw Error('GITHUB_TREE_ENTRY_INVALID');
  if(x.type==='tree'&&x.mode!=='040000'||x.type==='commit'&&x.mode!=='160000'||x.type==='blob'&&!['100644','100755','120000'].includes(x.mode))throw Error('GITHUB_TREE_MODE_INVALID');
  if(x.type==='blob'&&(!Number.isSafeInteger(x.size)||x.size<0))throw Error('GITHUB_BLOB_SIZE_UNVERIFIED');
  paths.set(x.path,x);
  if(x.type!=='tree')files.push({path:x.path,blob:x.sha,mode:x.mode,type:x.type,bytes:x.type==='blob'?x.size:null});
 });
 paths.forEach((x,p)=>{var at=p.lastIndexOf('/');if(at>=0){var parent=paths.get(p.slice(0,at));if(!parent||parent.type!=='tree')throw Error('GITHUB_TREE_PARENT_MISSING');}});
 return {files,entries:paths.size,directories:paths.size-files.length};
}
function key(digest,path){var id=digest(JSON.stringify(['github',REPO,'main',path]));if(!hex64(id))throw Error('GITHUB_PATH_DIGEST_INVALID');return id;}
function location(reg,path){
 var p=path.split('/'),root=p[0],project=null;
 if(root==='小說'&&p.length>=3)project=reg.projects.find(x=>x.path===p.slice(0,2).join('/'))||null;
 var syncHint=p.includes('來源原件')||p.includes('Drive原生來源封存')||p.includes('Drive回補與圖像核驗');
 var derivedHint=p.some(x=>/^(閱讀卷|閱讀版|00_分類導航|04_連續性與索引)$/.test(x))||/^(README|AGENTS)\.md$/i.test(p[p.length-1]);
 var authorityHint=project&&project.kind==='authority_collection'||p.some(x=>/^(01_章節|11_正式章節|01_正史章節|02_角色設定|03_世界觀設定)$/.test(x));
 return {projectId:project?project.id:null,route:project?'KNOWN_PROJECT_PATH':root==='小說'&&p.length>=3&&!p[1].startsWith('00_')?'UNREGISTERED_PROJECT_PATH':root==='小說'?'SHARED_CREATIVE_PATH':root==='tools'||root==='.github'||root==='.gemini'||p.length===1&&['AGENTS.md','README.md'].includes(root)?'REPOSITORY_SUPPORT_PATH':'OUTSIDE_CREATIVE_ROOT_REVIEW',syncHint,derivedHint,authorityHint:!!authorityHint};
}
function provenance(row,r){
 if(!r||r.repository!==REPO||r.branch!=='main'||r.path!==row.path||r.verified!==true||r.readbackVerified!==true||!hex40(r.blob)||!hex64(r.sha256)||!['DRIVE_REPLICA','DERIVED_OUTPUT'].includes(r.kind)||typeof r.receiptId!=='string'||!r.receiptId||r.mode!==row.mode)return null;
 return {kind:r.kind,receiptId:r.receiptId,blob:r.blob,sha256:r.sha256,exact:r.blob===row.blob};
}
function classify(row,reg,lookup){
 var h=location(reg,row.path),p=provenance(row,lookup?lookup(row.path):null);
 var role=row.type!=='blob'||row.mode==='120000'?'SPECIAL_ENTRY_REVIEW':p&&!p.exact?'MODIFIED_KNOWN_OUTPUT_REVIEW':p&&p.exact?p.kind==='DRIVE_REPLICA'?'VERIFIED_REPLICA_NO_ECHO':'VERIFIED_DERIVED_NO_ECHO':h.syncHint?'SYNC_PATH_PROVENANCE_REVIEW':h.derivedHint?'POSSIBLE_DERIVED_REVIEW':h.route==='REPOSITORY_SUPPORT_PATH'?'SUPPORT_REVIEW':h.authorityHint?'AUTHORITY_PATH_SOURCE_REVIEW':'SOURCE_CANDIDATE_REVIEW';
 return Object.assign(h,{role,proof:p});
}
function same(a,b){return !!a&&a.path===b.path&&a.blob===b.blob&&a.mode===b.mode&&a.type===b.type&&a.bytes===b.bytes;}
function reconcile(old,files,registry,digest,lookup,head,tree,revisionToken,now){
 var n=old?cp(old):{schema:1,scope:SCOPE,revision:-1,rows:{},receipts:{}};
 var before=n.rows,rows={},seen=new Set(),counts={},delta={added:0,modified:0,restored:0,removed:0,unchanged:0,reclassified:0,possibleRenames:0};
 var prevBlobs=new Map(),nextBlobs=new Map(),livePaths=new Set(files.map(f=>f.path));
 function tally(m,r){if(r.type==='blob'&&r.mode!=='120000'){var k=r.blob+':'+r.mode,a=m.get(k)||[];a.push(r);m.set(k,a);}}
 Object.values(before).filter(r=>r.status!=='ABSENT_KEEP_HISTORY').forEach(r=>tally(prevBlobs,r));files.forEach(f=>tally(nextBlobs,f));
 files.forEach(f=>{
  var id=key(digest,f.path),p=before[id];if(seen.has(id)||p&&p.path!==f.path)throw Error('GITHUB_PATH_ID_COLLISION');seen.add(id);
  var tags=classify(f,registry,lookup),sameContent=same(p,f),present=p&&p.status!=='ABSENT_KEEP_HISTORY',sameTags=p&&canonical(p.tags)===canonical(tags);
  var r=Object.assign({},f,{id,version:f.blob+':'+f.mode,status:'PRESENT_METADATA_ONLY',tags,firstObservedCommit:p?p.firstObservedCommit:head,lastChangedCommit:present&&sameContent?p.lastChangedCommit:head});
  if(!p)delta.added++;else if(!present)delta.restored++;else if(!sameContent)delta.modified++;else delta.unchanged++;
  if(p&&!sameTags)delta.reclassified++;
  if(p&&present&&sameContent&&p.possibleRenameFrom)r.possibleRenameFrom=p.possibleRenameFrom;
  if(!p){var k=f.blob+':'+f.mode,prev=prevBlobs.get(k)||[],next=nextBlobs.get(k)||[];if(prev.length===1&&next.length===1&&prev[0].path!==f.path&&!livePaths.has(prev[0].path)){r.possibleRenameFrom=prev[0].id;delta.possibleRenames++;}}
  rows[id]=r;counts[tags.role]=(counts[tags.role]||0)+1;
 });
 Object.keys(before).forEach(id=>{if(seen.has(id))return;var p=before[id];if(p.status==='ABSENT_KEEP_HISTORY'){rows[id]=p;return;}rows[id]=Object.assign({},p,{status:'ABSENT_KEEP_HISTORY',absentAtCommit:head});delta.removed++;});
 n.rows=rows;n.revision++;n.head=head;n.tree=tree;n.classificationRevision=revisionToken;n.observedAt=now;n.complete=true;n.phase='LIVE';n.counts=counts;n.delta=delta;n.present=files.length;n.retainedAbsent=Object.keys(rows).length-files.length;n.overall='PARTIAL';return n;
}
function tick(V,S,store,provider,registry,env){
 V.validate(registry);if(typeof env.provenanceRevision!=='string'||!env.provenanceRevision||env.provenanceRevision.length>160)throw Error('provenance revision required');
 var revisionToken=env.digestText(S.canonical([registry,env.provenanceRevision])),h=store.loadHeader(),old=h&&h.state,head=provider.head();
 if(old&&old.scope!==SCOPE)throw Error('wrong Git inventory scope');
 if(old&&old.complete&&old.head===head&&old.classificationRevision===revisionToken)return {status:'GITHUB_METADATA_NO_CHANGE',head,tree:old.tree,present:old.present,counts:old.counts,overall:'PARTIAL'};
 var tree=provider.commit(head);
 if(old&&old.complete&&old.tree===tree&&old.classificationRevision===revisionToken){
  if(provider.head()!==head)return {status:'GITHUB_HEAD_MOVED_RETRY',overall:'PARTIAL'};
  if(env.beforeCommit)env.beforeCommit();
  var h2=store.transactionKeys(old.revision,[],s=>Object.assign({},s,{revision:s.revision+1,head,observedAt:env.now(),delta:{added:0,modified:0,restored:0,removed:0,unchanged:s.present,reclassified:0,possibleRenames:0}}));
  return {status:'GITHUB_TREE_UNCHANGED',head,tree,present:h2.state.present,counts:h2.state.counts,overall:'PARTIAL'};
 }
 var snap;
 try{snap=snapshot(provider.tree(tree),tree);}catch(e){if(e&&e.v5Deferred)throw e;if(/^GITHUB_TREE_(INCOMPLETE|REQUIRES_PAGED_TRAVERSAL)$/.test(String(e.message)))return {status:e.message,head,tree,overall:'PARTIAL'};throw e;}
 if(provider.head()!==head)return {status:'GITHUB_HEAD_MOVED_RETRY',overall:'PARTIAL'};
 if(env.beforeCommit)env.beforeCommit();
 var saved=store.transaction(old?old.revision:null,s=>reconcile(s,snap.files,registry,env.digestText,env.lookupProvenance,head,tree,revisionToken,env.now()));
 return {status:'GITHUB_METADATA_SNAPSHOT_COMMITTED',head,tree,entries:snap.entries,directories:snap.directories,present:saved.state.present,retainedAbsent:saved.state.retainedAbsent,counts:saved.state.counts,delta:saved.state.delta,overall:'PARTIAL'};
}
return {config,create,snapshot,key,location,classify,reconcile,tick,SCOPE,REPO};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=NovelV5GitInventory;
