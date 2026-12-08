'use strict';
function run(T,V,A,C,E,digest,gitDigest,observe){
 const names=[],ok=(v,n)=>{if(!v)throw Error(n);names.push(n);},fails=(fn,n)=>{let x=false;try{fn()}catch(_){x=true}ok(x,n);};
 const bytes=[65,66,67],hash=digest(bytes.join(',')),blob=gitDigest(bytes.join(','));
 const f={id:'fixture1',provider:'drive',driveId:'raw1',name:'source.txt',mime:'text/plain',bytes:3,sha256:hash};
 const back={id:'fixture2',provider:'github',name:'github-origin.txt',mime:'text/plain',bytes:3,sha256:hash,blob,commit:'1'.repeat(40),path:'tools/novel_sync_v5/validation_fixtures/github-origin.txt'};
 const cfg={enabled:true,writerId:'writer',branch:'validation/novel-v5-transport-20261208',folderId:'private',fixtures:[f,back]};
 T.assertConfig(cfg,'writer','Secileya/Novel');
 fails(()=>T.assertConfig({...cfg,branch:'main'},'writer','Secileya/Novel'),'main denied');
 fails(()=>T.assertConfig(cfg,'wrong','Secileya/Novel'),'wrong script denied');
 fails(()=>T.assertConfig({...cfg,fixtures:[{...f,sha256:'bad'}]},'writer','Secileya/Novel'),'unpinned fixture denied');
 let calls={tree:0,body:0,meta:0,head:0};let head='1'.repeat(40),tree='2'.repeat(40),next='3'.repeat(40),version='9',files=[{path:back.path,sha:blob,type:'blob',mode:'100644'}],objs=[],journal={},events={},writes=0,flags={};
 const env={lock:fn=>fn(),digestBytes:b=>digest(b.join(',')),digestText:digest,gitSha:b=>gitDigest(b.join(',')),base64:b=>b.join(','),gitBytes:sha=>{if(sha!==blob)throw Error('blob');return bytes.slice()},
 gh:(p,m,b)=>{
  if(p.startsWith('/git/ref/heads/')){calls.head++;return {object:{sha:head}};}
  if(p.startsWith('/git/commits/')&&m!=='post')return {tree:{sha:tree}};
  if(p.startsWith('/git/trees/')&&m!=='post'){calls.tree++;return {sha:tree,truncated:false,tree:files.slice()};}
  if(p==='/git/blobs'&&m==='post')return {sha:blob};
  if(p==='/git/trees'&&m==='post'){if(b.base_tree!==tree)throw Error('CAS');flags.pending=b.tree;return {sha:'4'.repeat(40)};}
  if(p==='/git/commits'&&m==='post'){if(b.parents[0]!==head)throw Error('CAS');return {sha:next};}
  if(p.startsWith('/git/refs/heads/')&&m==='patch'){if(b.force!==false)throw Error('force');head=next;files=files.concat(flags.pending);writes++;return {}}
  throw Error('unexpected '+p);
 },
 meta:id=>{calls.meta++;return {id,name:f.name,mimeType:f.mime,parents:[flags.moved?'other':'private'],version,modifiedTime:'x',trashed:false,ownedByMe:true,shared:false}},
 driveBytes:()=>{calls.body++;return bytes.slice()},listObjects:(folder,key,role)=>objs.filter(o=>o.key===key&&o.role===role),
 createObject:(folder,key,role,data,mime,name)=>{var o={id:'object'+objs.length,key,role,bytes:data.slice(),mime};objs.push(o);return o},
 readObject:(folder,id)=>objs.find(o=>o.id===id),getJournal:key=>journal[key],putJournal:(key,row)=>journal[key]=row,event:(type,r)=>events[type+':'+(r.path||r.blob)]=r};
 let r=T.forward(V,A,C,E,env,cfg,f);const first={...calls};
 ok(r.status==='REPRESENTATION_VERIFIED'&&writes===1&&files.some(x=>x.path.startsWith('小說/V5_合成驗收/來源原件/drive/fixture/')),'actual adapter contract joins executor to Git and private storage');
 ok(T.forward(V,A,C,E,env,cfg,f).status==='REPRESENTATION_VERIFIED'&&writes===1&&objs.length===1,'rerun no duplicate destination or private raw');
 const repeat=Object.fromEntries(Object.keys(calls).map(k=>[k,calls[k]-first[k]]));
 let a=T.reverse(env,cfg,back),b=T.reverse(env,cfg,back);ok(a.sha256===hash&&a.receiptId===b.receiptId&&objs.length===2,'independent pinned Git source to private Drive exact bytes idempotence');
 flags.moved=true;fails(()=>T.forward(V,A,C,E,env,cfg,f),'source moved outside fixture folder denied');
 fails(()=>T.git(env,cfg).create({path:'小說/家庭總檔/01.md'}),'canonical path cannot be written');
 fails(()=>T.reverse(env,cfg,{...back,blob:'a'.repeat(40)}),'incorrect pinned Git source denied');
 if(typeof observe==='function')observe({first,repeat});
 return names;
}
if(typeof module!=='undefined'&&module.exports){module.exports=run;}
