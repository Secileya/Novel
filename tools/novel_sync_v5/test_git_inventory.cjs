'use strict';
function run(G,V,S,reg,digest){
 const out=[],ok=(v,n)=>{if(!v)throw Error(n);out.push(n)},fails=(f,n)=>{let b=false;try{f()}catch(_){b=true}ok(b,n)};
 const h1='1'.repeat(40),h2='2'.repeat(40),h3='3'.repeat(40),t1='a'.repeat(40),t2='b'.repeat(40),b1='c'.repeat(40),b2='d'.repeat(40),b3='e'.repeat(40);
 const root=reg.projects[0].path,p=root+'/01_章節/one.md',q=root+'/來源原件/drive/user/id/hash/raw/a.txt',r='新故事.txt',d=root+'/閱讀卷/a.md',m=root+'/圖片.png',n=root+'/圖片改名.png',l='小說/尚未註冊的作品/新稿.txt';
 function tree(paths,t){const dirs=new Set();const files=paths.map(([path,sha,mode='100644',type='blob'])=>{let ps=path.split('/');for(let i=1;i<ps.length;i++)dirs.add(ps.slice(0,i).join('/'));return {path,sha,mode,type,size:3}});return {sha:t,truncated:false,tree:[...Array.from(dirs,path=>({path,sha:b3,mode:'040000',type:'tree'})),...files]};}
 let head=h1,treeId=t1,treeBody=tree([[p,b1],[q,b2],[r,b3],[d,b2],[m,b1],[l,b3]],t1),calls={head:0,commit:0,tree:0},heads={},objs={},seq=0,flags={},rev='1',proofs={};
 const io={digest,head:k=>heads[k]||null,setHead:(k,p)=>{if(flags.failHead)throw Error('lost pointer');heads[k]=p},put:(s,v)=>{let k='o'+(++seq);objs[k]=v;return k},get:k=>objs[k],lock:f=>f()};
 const store=S.build(io,G.SCOPE),provider={head:()=>{calls.head++;return flags.move&&calls.head%2===0?h3:head},commit:()=>{calls.commit++;return treeId},tree:()=>{calls.tree++;return treeBody}};
 const tick=()=>G.tick(V,S,store,provider,reg,{digestText:digest,provenanceRevision:rev,lookupProvenance:path=>proofs[path]||null,now:()=>123});
 const row=path=>store.loadKeys([G.key(digest,path)]).state.rows[G.key(digest,path)];
 let x=tick();ok(x.present===6&&x.status==='GITHUB_METADATA_SNAPSHOT_COMMITTED','all root and nested files inventoried');
 ok(row(p).tags.role==='AUTHORITY_PATH_SOURCE_REVIEW'&&row(p).tags.projectId===reg.projects[0].id,'canonical-looking path read-only classification hint');
 ok(row(q).tags.role==='SYNC_PATH_PROVENANCE_REVIEW','unproven replica not silently excluded');
 ok(row(d).tags.role==='POSSIBLE_DERIVED_REVIEW','derived path without proof held');
 ok(row(r).tags.route==='OUTSIDE_CREATIVE_ROOT_REVIEW','root source not lost');
 ok(row(l).tags.route==='UNREGISTERED_PROJECT_PATH','unknown project retained');
 let prior=seq,ct=calls.tree;ok(tick().status==='GITHUB_METADATA_NO_CHANGE'&&seq===prior&&calls.tree===ct,'same ref no tree reads or writes');
 head=h2;ok(tick().status==='GITHUB_TREE_UNCHANGED'&&calls.tree===ct,'new commit same tree updates only header');
 function proof(path,blob,kind){return {repository:G.REPO,branch:'main',path,blob,mode:'100644',verified:true,readbackVerified:true,sha256:digest(path),receiptId:'receipt',kind};}
 proofs[q]=proof(q,b2,'DRIVE_REPLICA');proofs[d]=proof(d,b2,'DERIVED_OUTPUT');rev='2';
 ok(tick().delta.reclassified===2&&row(q).tags.role==='VERIFIED_REPLICA_NO_ECHO'&&row(d).tags.role==='VERIFIED_DERIVED_NO_ECHO','exact provenance revision changes reclassify same tree');
 let version=row(p).version,prev=store.loadHeader().ptr;head=h3;treeId=t2;treeBody=tree([[p,b3],[q,b1],[d,b2],[n,b1],[l,b3]],t2);
 x=tick();ok(x.delta.modified===2&&x.delta.removed===2&&x.delta.added===1,'addition modification removal exact delta');
 ok(row(q).tags.role==='MODIFIED_KNOWN_OUTPUT_REVIEW','modified replica retained for conflict review');
 ok(row(r).status==='ABSENT_KEEP_HISTORY'&&row(m).status==='ABSENT_KEEP_HISTORY','deletion preserves metadata');
 ok(!row(n).possibleRenameFrom,'duplicate blob cannot imply unique rename');
 ok(JSON.parse(objs[store.loadHeader().ptr.id]).previous.sha256===prev.sha256&&row(p).version!==version,'immutable prior checkpoint preserves old version');
 head=h2;treeId=t1;treeBody=tree([[p,b3],[q,b1],[r,b3],[d,b2],[n,b1],[l,b3]],t1);ok(tick().delta.restored===1&&row(r).status==='PRESENT_METADATA_ONLY','restored path retains identity');
 head=h1;treeId=t2;treeBody=tree([[p,b3]],t2);treeBody.truncated=true;prior=seq;ok(tick().status==='GITHUB_TREE_INCOMPLETE'&&seq===prior&&row(r).status==='PRESENT_METADATA_ONLY','truncated tree cannot cause false removal');
 treeBody.truncated=false;flags.move=true;calls.head=0;ok(tick().status==='GITHUB_HEAD_MOVED_RETRY'&&seq===prior,'head movement prevents false latest snapshot');flags.move=false;
 flags.failHead=true;fails(()=>tick(),'pointer interruption fails closed');flags.failHead=false;ok(row(r).status==='PRESENT_METADATA_ONLY','old snapshot survives interrupted commit');
 let bad=tree([[p,b1]],t1);bad.tree.push(bad.tree.at(-1));fails(()=>G.snapshot(bad,t1),'duplicate tree path rejected');
 bad=tree([[p,b1]],t1);bad.tree=bad.tree.filter(x=>x.path!==root);fails(()=>G.snapshot(bad,t1),'missing parent tree rejected');
 fails(()=>G.snapshot({sha:t1,truncated:false,tree:[{path:'../x',sha:b1,mode:'100644',type:'blob',size:3}]},t1),'path traversal rejected');
 ok(G.classify({path:'link',blob:b1,type:'blob',mode:'120000'},reg,null).role==='SPECIAL_ENTRY_REVIEW','symlink not followed');
 ok(G.classify({path:'module',blob:b1,type:'commit',mode:'160000'},reg,null).role==='SPECIAL_ENTRY_REVIEW','submodule not followed');
 ok(G.classify({path:q,blob:b2,type:'blob',mode:'100644'},reg,()=>({...proof(q,b2,'DRIVE_REPLICA'),verified:false})).role==='SYNC_PATH_PROVENANCE_REVIEW','unverified receipt no echo exclusion');
 let ps=G.reconcile(null,[{path:'a.txt',blob:b1,mode:'100644',type:'blob',bytes:3}],reg,digest,null,h1,t1,'v',1);
 let next=G.reconcile(ps,[{path:'b.txt',blob:b1,mode:'100644',type:'blob',bytes:3}],reg,digest,null,h2,t2,'v',2);
 ok(next.delta.possibleRenames===1&&next.rows[G.key(digest,'b.txt')].possibleRenameFrom===G.key(digest,'a.txt')&&next.rows[G.key(digest,'a.txt')].status==='ABSENT_KEEP_HISTORY','unique exact rename suggestion not binding move');
 let paths=[];const gh=G.create(p=>{paths.push(p);if(p.includes('/ref/'))return {ref:'refs/heads/main',object:{type:'commit',sha:h1}};if(p.includes('/commits/'))return {sha:h1,tree:{sha:t1}};return tree([[r,b1]],t1)});
 ok(gh.tree(gh.commit(gh.head())).sha===t1&&paths.length===3&&paths.every(x=>!x.includes('/blobs/')),'pinned metadata-only API paths');
 fails(()=>G.config({enabled:true,metadataScopeApproved:true,writerId:'w',repository:G.REPO,branch:'repair',mode:'GITHUB_METADATA_ONLY',folderId:'f',revision:1},'w'),'arbitrary branch rejected');
 return out;
}
if(typeof module!=='undefined'&&module.exports){module.exports=run;if(require.main===module){const c=require('node:crypto');console.log(JSON.stringify(run(require('./git_inventory.js'),require('./policy_core.js'),require('./checkpoint_store.js'),require('./project_registry.json'),s=>c.createHash('sha256').update(s).digest('hex')),null,2));}}
