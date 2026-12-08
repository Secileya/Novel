'use strict';
function run(P,V,S,reg,digest){
 const out=[],ok=(v,n)=>{if(!v)throw Error(n);out.push(n)},fails=(f,n)=>{let x=false;try{f()}catch(_){x=true}ok(x,n)};
 let project=reg.projects.find(p=>p.id==='p00015');
 function fixture(){
  let flags={},journal={},folders={},files={},heads={},objs={},seq=0,alloc=0,create=0,writes=0,replicas=0;
  let io={digest,head:k=>heads[k]||null,setHead:(k,p)=>{if(flags.indexFail)throw Error('index interrupted');heads[k]=p},put:(s,v)=>{let id='o'+(++seq);objs[id]=v;return id},get:id=>objs[id],lock:f=>f()};
  let store=S.build(io,P.SCOPE);
  let c={enabled:true,ownerApproved:true,mode:'PRIVATE_PROJECT_ARCHIVE_ONLY',revision:1,writerId:'writer',rootId:'root',controlFolderId:'control',rules:[{id:'r',effect:'allow',ownerApproved:true,projectId:project.id,provider:'github',anchor:'github:小說/理惠',mimes:['application/octet-stream'],maxBytes:100}]};
  let folderEnv={held:()=>!flags.unlock,digestText:digest,getJournal:k=>journal[k]||null,putJournal:(k,v)=>journal[k]=JSON.parse(JSON.stringify(v)),verifyRoot:()=>{if(flags.shared)throw Error('shared root')},allocate:()=> 'folder'+(++alloc),find:id=>flags.invisible?null:folders[id],createFolder:(id,parent,project,key)=>{create++;if(folders[id]){let e=Error('conflict');e.code=409;throw e;}folders[id]={id,parentId:parent,mime:P.FOLDER,ownerOnly:true,identityVerified:true,projectId:project.id,key,writer:'writer'};if(flags.lost){flags.lost=false;throw Error('lost response');}return {id};},readFolder:id=>folders[id],isConflict:e=>e.code===409};
  let data=[65],db=b=>digest(b.join(','));
  function input(version='b:100644',bytes=data){let s={provider:'github',scope:'github_main',id:'g',version,name:'稿.txt'},rep={label:'raw',sha256:db(bytes),bytes:bytes.length,mime:'application/octet-stream'},proof={sourceId:s.id,version,representation:'raw',sha256:rep.sha256,bytes:rep.bytes,mime:rep.mime,key:digest('raw'+version),objectId:'raw'+version.replace(':',''),readbackVerified:true,body:bytes};return {source:s,rep,proof};}
  let env={held:()=>!flags.unlock,digestText:digest,digestBytes:db,policy:()=>c,registryMatches:()=>!flags.stale,liveMatches:()=>!flags.revoke,resolveFresh:(reg,i)=>({status:flags.badRoute?'PRIVATE_REVIEW':'PRIVATE_PROJECT_IDENTIFIED',authority:'PRIVATE_ROUTING_ONLY',key:V.key(i.source),sourceVersion:i.source.version,sha256:i.rep.sha256,label:'raw',registryRevision:reg.revision,projectId:flags.otherProject?'p00013':project.id,verifiedAnchors:['github:小說/理惠','github:小說'],structuralProjectVerified:!flags.noStructure,screen:{status:flags.sensitive?'SENSITIVE_REVIEW_REQUIRED':'NO_HIGH_SIGNAL_WARNING'},kind:'chapter'}),readPrivate:p=>({objectId:p.objectId,key:p.key,mime:p.mime,ownerOnly:true,identityVerified:true,bytes:flags.badRaw?[0]:p.body}),
   folderFor:(c,p,g,expected)=>P.folder(S,folderEnv,P.parentPlan(c,p).parentId,p,c.writerId,g,expected),preserve:(t,key,b,p,g)=>{g();if(!files[key]){writes++;files[key]={...p,parentId:t.folderId,objectId:'file'+writes,destinationVersion:'1',ownerOnly:true,readbackVerified:true};}if(flags.after)flags.revoke=true;return flags.badDest?{...files[key],sha256:digest('bad')}:files[key];},recordReplica:()=>{if(flags.receiptFail)throw Error('receipt interrupted');replicas++;}};
  let book=P.build(V,S,store,env);
  return {flags,c,folderEnv,book,store,input,go:(i=input())=>book.importRaw(reg,i),stats:()=>({alloc,create,writes,replicas}),folders,files};
 }
 let x=fixture(),r=x.go();ok(r.status==='PROJECT_RAW_VERIFIED'&&x.stats().writes===1&&x.book.list(project.id).length===1,'actual destination contract and project manifest');
 ok(x.go().status==='PROJECT_RAW_ALREADY_VERIFIED'&&x.stats().alloc===1&&x.stats().writes===1,'same version idempotent');
 let r2=x.go(x.input('c:100644',[66]));ok(r2.status==='PROJECT_RAW_VERIFIED'&&x.book.list(project.id).length===2&&Object.values(x.store.load().state.rows).some(r=>r.status==='DIFFERENCE_REVIEW'),'different versions retained and difference recorded');
 x=fixture();x.flags.lost=true;fails(()=>x.go(),'folder create response lost');x.flags.invisible=true;ok(x.go().status==='PROJECT_RAW_VERIFIED'&&x.stats().alloc===1&&Object.keys(x.folders).length===1,'preallocated folder retry 409 no duplicate');
 x=fixture();x.go();delete x.folders.folder1;fails(()=>x.go(),'missing verified folder never recreated');
 x=fixture();x.flags.shared=true;fails(()=>x.go(),'shared root denied');ok(x.stats().writes===0,'no content on shared root');
 x=fixture();x.c.ownerApproved=false;ok(x.go().status==='PROJECT_ARCHIVE_POLICY_REQUIRED','separate destination grant required');
 x=fixture();x.c.rules.push({...x.c.rules[0],effect:'deny'});ok(x.go().status==='PROJECT_ARCHIVE_POLICY_REQUIRED','deny wins');
 x=fixture();x.flags.badRoute=true;ok(x.go().status==='PROJECT_ARCHIVE_ROUTE_REVIEW','unresolved route held');
 x=fixture();x.flags.sensitive=true;ok(x.go().status==='PROJECT_ARCHIVE_ROUTE_REVIEW','sensitive raw held');
 x=fixture();x.flags.badRaw=true;fails(()=>x.go(),'private source checksum mismatch');ok(x.stats().writes===0,'no corrupt source uploaded');
 x=fixture();x.flags.badDest=true;fails(()=>x.go(),'destination checksum mismatch');ok(x.book.list(project.id).length===0,'no index for unverified copy');
 x=fixture();x.flags.receiptFail=true;fails(()=>x.go(),'replica receipt required');x.flags.receiptFail=false;ok(x.go().status==='PROJECT_RAW_VERIFIED'&&x.stats().writes===1,'retry receipt without duplicate');
 x=fixture();x.flags.indexFail=true;fails(()=>x.go(),'manifest interruption');x.flags.indexFail=false;ok(x.go().status==='PROJECT_RAW_VERIFIED'&&x.stats().writes===1,'manifest retry same object');
 x=fixture();x.flags.after=true;ok(x.go().status==='PROJECT_RAW_HISTORICAL_VERIFIED'&&x.book.list(project.id).length===1&&!Object.values(x.store.load().state.rows).some(r=>r.status==='CURRENT_SOURCE_VERIFIED'),'post-write revoke historical only');
 x=fixture();x.flags.stale=true;fails(()=>x.go(),'registry change before write');
 x=fixture();x.c.rules=[{...x.c.rules[0],projectId:null,autoArchive:true,anchor:'github:小說'}];ok(x.go().status==='PROJECT_RAW_VERIFIED','approved structural archive scope covers new permanent project ids');
 x=fixture();x.c.rules=[{...x.c.rules[0],projectId:null,autoArchive:true,anchor:'github:小說'}];x.flags.noStructure=true;ok(x.go().status==='PROJECT_ARCHIVE_POLICY_REQUIRED','title-only route cannot use broad archive scope');
 x=fixture();x.go();x.flags.otherProject=true;x.c.rules=[{...x.c.rules[0],projectId:'p00013'}];ok(x.go().status==='PROJECT_ARCHIVE_CROSS_PROJECT_REVIEW'&&x.stats().writes===1,'prior verified source cannot silently change project');
 x=fixture();x.c.rules.push({projectId:null,provider:'github',anchor:'github:小說',effect:'deny'});ok(x.go().status==='PROJECT_ARCHIVE_POLICY_REQUIRED','scope deny overrides narrow allow even without auto flags');
 x=fixture();x.c.existingFolders=[{projectId:project.id,folderId:'existing',ownerApproved:true}];ok(x.go().status==='PROJECT_RAW_VERIFIED'&&x.folders.folder1.parentId==='existing','managed archive child under exact existing project folder');
 x=fixture();x.go();x.c.existingFolders=[{projectId:project.id,folderId:'existing',ownerApproved:true}];ok(x.go(x.input('new:100644',[66])).status==='PROJECT_ARCHIVE_RELOCATION_REVIEW'&&x.stats().alloc===1,'cannot split previously archived project across roots');
 x=fixture();x.c.existingFolders=[{projectId:project.id,folderId:'existing',ownerApproved:false}];fails(()=>x.go(),'existing folder must be explicitly approved');
 x=fixture();x.c.existingFolders=[{projectId:project.id,folderId:'existing',ownerApproved:true},{projectId:'p00013',folderId:'existing',ownerApproved:true}];fails(()=>x.go(),'one existing folder cannot be assigned to two projects');
 x=fixture();P.bindParent(S,x.folderEnv,'writer',project,'root',()=>{});fails(()=>P.bindParent(S,x.folderEnv,'writer',project,'other',()=>{}),'parent intent survives interrupted archive before manifest');
 ok(P.bindParent(S,x.folderEnv,'writer',project,'root',()=>{}).parentId==='root','same parent intent reusable');
 return out;
}
if(typeof module!=='undefined'&&module.exports)module.exports=run;
