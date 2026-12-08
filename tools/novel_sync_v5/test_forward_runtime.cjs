'use strict';
/* Actual forward GAS entrypoints with injected simulated services. */
function run(m,gas,digest){
 const {V,A,C,E,P,M,B,L,S,W,R,F,G,I,T,Z,Q,U}=m,tests=[],ok=(v,n)=>{if(!v)throw Error(n);tests.push(n)},fail=(f,n)=>{let b=false;try{f()}catch(_){b=true}ok(b,n)};
 function fixture(){
  let now=1000,seq=0,heads={},objs={},props={},flags={},writes=0,rawReads=0,held=false;
  const enc=s=>Array.from(s,c=>c.charCodeAt(0)),dec=b=>String.fromCharCode(...b),db=b=>digest(b.join(',')),bytes=enc('original synthetic chapter'),sha=db(bytes),writer='writer',sourceId='source',folder='control',parent='creative';
  function dt(s){return s==='original synthetic chapter'?sha:digest(s);}
  const io={digest:dt,head:k=>heads[k]||null,setHead:(k,v)=>heads[k]=v,put:(s,v)=>{let id='o'+(++seq);objs[id]=v;return id},get:id=>objs[id],lock:f=>{if(held)throw Error('nested lock');held=true;try{return f()}finally{held=false}}};
  const scoped={...io,lock:f=>f()},store=n=>S.build(scoped,n),registry={schema:1,revision:1,nextId:2,projects:[{id:'p00001',title:'合成測試作品',path:'小說/合成測試作品',aliases:[],worldlines:[],kind:'creative_project'}]},project=registry.projects[0],path=project.path+'/來源原件/drive/user/'+sourceId+'/'+sha+'/raw/chapter.txt';
  let row={id:sourceId,version:'1',name:'chapter.txt',mime:'text/plain',parents:[parent]},root='root';
  const folderMeta=(id,p)=>({id,name:id,mimeType:'application/vnd.google-apps.folder',version:'1',parents:p?[p]:[],ownedByMe:true,shared:false,trashed:false});
  let metas={root:folderMeta(root,null),creative:folderMeta(parent,root),control:folderMeta(folder,root),source:{id:sourceId,name:row.name,mimeType:row.mime,version:'1',parents:[parent],size:String(bytes.length),sha256Checksum:sha,ownedByMe:true,shared:false,trashed:false,capabilities:{canDownload:true}}};
  const meta=id=>JSON.parse(JSON.stringify(metas[id==='root'?root:id]));
  let c={enabled:true,mode:'PRIVATE_RAW_ONLY',writerId:writer,folderId:folder,controlIds:[folder],revision:1,rules:[{id:'read',effect:'allow',ownerApproved:true,sourceId,mimes:['text/plain'],maxBytes:1000}]},ic={enabled:true,metadataScopeApproved:true,writerId:writer,folderId:folder,controlIds:[folder],scope:'user',mode:'METADATA_ONLY'};
  const control=store('control');C.bootstrap(V,control,registry);C.replacePolicy(control,0,[{id:'public',effect:'allow',ownerApproved:true,provider:'drive',scope:'user',sourceId,targets:['project:p00001'],mimes:['text/plain'],maxBytes:1000}],{ownerAuthorized:true,receipt:'synthetic-owner'});
  const cfg={enabled:true,ownerApproved:true,mode:'EXACT_PUBLIC_RELEASE_ONLY',repository:'Secileya/Novel',branch:'main',writerId:writer,folderId:folder,revision:1,records:[{id:'review',sourceId,version:'1',sha256:sha,pathSha256:dt(path),mime:'text/plain',bytes:bytes.length,projectId:project.id,registryRevision:1,policyRevision:2,effect:'allow',ownerApproved:true,contentReviewed:true,publicMetadataApproved:true,thirdPartyRightsReviewed:true,privateData:false,credentials:false,thirdPartyOriginal:false,derived:false,folderBindings:[{folderId:parent,projectId:project.id}],kind:'chapter'}]};
  Object.assign(props,{NOVEL_V5_FORWARD_ENABLED:'true',NOVEL_V5_PRIVATE_SOURCE_ENABLED:'true',NOVEL_V5_INVENTORY_ENABLED:'true',NOVEL_V5_FORWARD_CONFIG:JSON.stringify(cfg),NOVEL_V5_PRIVATE_SOURCE_CONFIG:JSON.stringify(c),NOVEL_V5_INVENTORY_CONFIG:JSON.stringify(ic),NOVEL_V5_FORWARD_RECOVERY_CONFIG:JSON.stringify({enabled:true,ownerApproved:true,mode:'PUBLIC_READBACK_ONLY',writerId:writer,folderId:folder})});
  let inv=store('inventory_user');inv.transaction(null,()=>({...L.init('user','cursor','epoch'),scope:'inventory_user'}));
  U.withStore(S,io,i=>{i.transactionKeys(0,[sourceId],s=>L.listPage(s,0,null,{items:[row],next:null}));i.transaction(1,s=>L.changes(s,1,'cursor',{items:[],final:'cursor2'}));W.selected(i,'private','private1',()=>now,240000,j=>P.process({now:()=>now,leaseValid:()=>held,currentConfig:()=>c,rootId:()=>root,meta,readRaw:()=>bytes.slice(),digestBytes:db,digestText:dt,preserve:(k,b,m)=>{metas.saved={id:'saved',name:'raw',mimeType:m,version:'1',parents:[folder],size:String(b.length),ownedByMe:true,shared:false,trashed:false,capabilities:{canDownload:true},appProperties:{v5PrivateRawKey:k,novelV5Writer:writer}};return {objectId:'saved',sha256:db(b),bytes:b.length,readbackVerified:true}}},c,j),sourceId,{policyRevision:1});});
  const blob=digest('blob').slice(0,40),first='a'.repeat(40),second='b'.repeat(40),tree0='c'.repeat(40);let head=first,visible=false;
  const treeids=path.split('/').map((p,i)=>digest('tree'+i).slice(0,40)),parts=path.split('/');
  function gh(p,method,data){
   if(p==='/git/ref/heads/main')return {ref:'refs/heads/main',object:{type:'commit',sha:head}};
   if(p.startsWith('/git/commits/')){let h=p.split('/').pop();return {sha:h,tree:{sha:h===first?tree0:treeids[0]}};}
   if(p.startsWith('/git/trees/')){let k=p.split('/').pop();if(k===tree0)return {sha:k,truncated:false,tree:[]};let i=treeids.indexOf(k);if(i<0)throw Error('tree');return {sha:k,truncated:false,tree:[i===parts.length-1?{path:parts[i],type:'blob',mode:'100644',sha:blob,size:bytes.length}:{path:parts[i],type:'tree',mode:'040000',sha:treeids[i+1]}]};}
   if(p.startsWith('/contents/')&&method==='put'){
    if(!held||visible||'sha' in data||data.branch!=='main'||p!=='/contents/'+parts.map(encodeURIComponent).join('/'))throw Error('unexpected provider write');
    writes++;visible=true;head=second;
    if(flags.revokeAfter){props.NOVEL_V5_FORWARD_ENABLED='false';}
    if(flags.lost)throw Error('lost response');
    return {content:{path,sha:blob},commit:{sha:second}};
   }throw Error('unexpected provider endpoint');
  }
  const services=()=>({meta,digestBytes:db,digestText:dt,readPrivate:T.rawReader({held:()=>held,meta,permissions:()=>({permissions:[{type:'user',role:'owner'}]}),digestBytes:db,raw:id=>{rawReads++;return bytes.slice()}},folder,writer),audit:T.build(S,io,()=>held,'publication_audit')});
  const psvc={getProperty:k=>props[k]??null,setProperty:(k,v)=>{props[k]=v}},utils={getUuid:()=> 'uuid'+(++seq),newBlob:b=>({getDataAsString:()=>dec(b)}),base64Encode:()=> 'synthetic'};
  const budget={create:()=>({check:()=>{},reserve:()=>{},counts:()=>({fetch:0,drive:0,blob:0})})};
  const vars={NovelV5:V,NovelV5Authority:A,NovelV5Control:C,NovelV5Executor:E,NovelV5Source:P,NovelV5Semantic:M,NovelV5Publication:B,NovelV5Store:S,NovelV5Work:W,NovelV5Resolution:R,NovelV5ForwardReview:F,NovelV5ForwardGit:G,NovelV5ForwardIntent:I,NovelV5PublicationStorage:T,NovelV5Provenance:Z,NovelV5GitPrivate:Q,NovelV5InventoryRuntime:U,NovelV5Budget:budget,ScriptApp:{getScriptId:()=>writer},Utilities:utils,NS:{repo:'Secileya/Novel'},novelV5UnifiedSeparate_:()=>psvc,novelV5PrivateIO_:()=>io,novelV5PublicationServices_:services,nsGh_:gh,nsIdentity_:()=>{},nsSha_:b=>db(b)===sha?blob:'f'.repeat(40),nsGitBytes_:()=>bytes.slice(),Date:{now:()=>now},console:{log:()=>{}}};
  const runner=Function(...Object.keys(vars),'var novelV5ActiveBudget_=null;\n'+gas+'\nreturn {go:novelV5RunForwardIsolated,recover:novelV5RecoverForwardIsolated};')(...Object.values(vars));
  return {runner,flags,props,cfg,control,go:()=>runner.go(),stats:()=>({writes,rawReads}),advance:()=>now+=240001,receipt:()=>Z.build(S,store(Z.SCOPE),dt,()=>true).readFor({provider:'github',path}),pending:()=>heads.forward_pending,changeCfg:()=>props.NOVEL_V5_FORWARD_CONFIG=JSON.stringify(cfg)};
 }
 let x=fixture(),r=x.go();ok(r.status==='REPRESENTATION_VERIFIED'&&x.stats().writes===1&&x.receipt().kind==='DRIVE_REPLICA','actual GAS entry -> exact public worker -> Git readback -> no-echo receipt');
 ok(x.go().status==='FORWARD_NO_ELIGIBLE_REVIEW'&&x.stats().writes===1,'completed queue is idle');
 x=fixture();x.cfg.records[0].pathSha256=digest('wrong');x.changeCfg();ok(x.go().status==='LEASED_RECOVERY_REQUIRED'&&x.stats().writes===0,'exact public path mismatch held before provider');
 x=fixture();x.cfg.records=[];x.changeCfg();ok(x.go().status==='FORWARD_NO_REVIEWED_SOURCE'&&x.stats().rawReads===0&&x.stats().writes===0,'no reviewed source no byte read or upload');
 x=fixture();x.flags.lost=true;ok(x.go().status==='LEASED_RECOVERY_REQUIRED'&&x.stats().writes===1&&x.pending(),'ambiguous provider response keeps durable intent');
 x.props.NOVEL_V5_FORWARD_ENABLED='false';ok(x.runner.recover().status==='FORWARD_HISTORICAL_RECEIPT_RECOVERED'&&x.receipt().kind==='DRIVE_REPLICA'&&!x.pending(),'separate historical recovery succeeds with release revoked');
 fail(()=>x.go(),'release disabled cannot publish again');
 x=fixture();x.flags.revokeAfter=true;ok(x.go().status==='PRIVATE_PENDING'&&x.stats().writes===1&&x.receipt().kind==='DRIVE_REPLICA'&&!x.pending(),'postwrite revocation keeps historical receipt but no current queue promotion');
 return tests;
}
module.exports=run;
if(require.main===module){
 const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
 const names=["policy_core.js","scope_authority.js","control_state.js","transfer_executor.js","source_worker.js","semantic_evidence.js","publication_worker.js","ledger_core.js","checkpoint_store.js","work_queue.js","project_resolution.js","forward_review.js","forward_git.js","forward_intent.js","publication_storage.gs","provenance.js","git_private.js","apps_script_inventory.gs"],keys=["V","A","C","E","P","M","B","L","S","W","R","F","G","I","T","Z","Q","U"];
 console.log(JSON.stringify(run(Object.fromEntries(keys.map((k,i)=>[k,require('./'+names[i])])),fs.readFileSync(path.join(__dirname,'apps_script_forward.gs'),'utf8'),s=>crypto.createHash('sha256').update(s).digest('hex')),null,2));
}
