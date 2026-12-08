'use strict';
function run(V,R,F,G,digest){
 let out=[],ok=(v,n)=>{if(!v)throw Error(n);out.push(n)},fail=(f,n)=>{let x=false;try{f()}catch(_){x=true}ok(x,n)};
 const db=b=>digest(b.join(',')),enc=s=>Array.from(s,c=>c.charCodeAt(0)),raw='original text',bytes=enc(raw),sha=db(bytes),source={provider:'drive',scope:'user',id:'source',version:'1',name:'稿.txt'},rep={label:'raw',mime:'text/plain',bytes:bytes.length,sha256:sha},project={id:'p00001',title:'測試',path:'小說/測試',aliases:[],worldlines:[],kind:'creative_project'},path=project.path+'/來源原件/drive/user/source/'+sha+'/raw/稿.txt',st={registry:{schema:1,revision:1,nextId:2,projects:[project]},policy:{revision:2}};
 const approval={id:'a',sourceId:'source',version:'1',sha256:sha,pathSha256:digest(path),mime:rep.mime,bytes:rep.bytes,projectId:project.id,registryRevision:1,policyRevision:2,effect:'allow',ownerApproved:true,contentReviewed:true,publicMetadataApproved:true,thirdPartyRightsReviewed:true,privateData:false,credentials:false,thirdPartyOriginal:false,derived:false,folderBindings:[{folderId:'parent',projectId:project.id}],kind:'chapter'};
 const cfg={enabled:true,ownerApproved:true,mode:'EXACT_PUBLIC_RELEASE_ONLY',repository:'Secileya/Novel',branch:'main',writerId:'w',folderId:'ctl',revision:1,records:[approval]};
 const env={digestBytes:db,digestText:s=>db(enc(s)),decodeText:b=>String.fromCharCode(...b)};
 const ev=(c=cfg,s=source,r=rep,b=bytes,t=st)=>F.evidence(V,R,env,F.config(c,'w'),s,r,b,t);
 ok(!!ev(),'exact owner-reviewed content and metadata accepted');
 ok(!ev(cfg,{...source,version:'2'}),'changed source version requires new evidence');
 ok(!ev(cfg,source,rep,bytes,{...st,policy:{revision:3}}),'policy revision invalidates evidence');
 ok(!ev(cfg,source,rep,bytes,{...st,registry:{...st.registry,revision:2}}),'registry revision invalidates evidence');
 fail(()=>ev({...cfg,records:[{...approval,publicMetadataApproved:false}]}),'path metadata release independently approved');
 fail(()=>ev({...cfg,records:[{...approval,thirdPartyRightsReviewed:false}]}),'third-party review required');
 ok(!ev({...cfg,records:[approval,{...approval,id:'deny',effect:'deny'}]}),'deny precedence');
 ok(!ev({...cfg,records:[approval,{...approval,id:'other'}]}),'ambiguous approvals held');
 ok(!ev(cfg,source,rep,[0]),'private corruption denied');
 let warning='do not publish this',wb=enc(warning),wr={...rep,bytes:wb.length,sha256:db(wb)};
 ok(!ev({...cfg,records:[{...approval,bytes:wb.length,sha256:wr.sha256}]},source,wr,wb),'privacy warning overrides approval');
 let secret='password: synthetic_secret_value',sb=enc(secret),sr={...rep,bytes:sb.length,sha256:db(sb)};
 ok(!ev({...cfg,records:[{...approval,bytes:sb.length,sha256:sr.sha256}]},source,sr,sb),'credential warning overrides approval');
 function fixture(){
  let head='a'.repeat(40),blob=digest('git').slice(0,40),files={},flags={},writes=0,body=null;
  const provider={head:()=>head,locate:(h,p)=>files[p]?{blob,type:'blob',mode:'100644',bytes:files[p].length}:null,raw:e=>flags.bad?[0]:body.slice()};
  const e={held:()=>!flags.unlock,provider,digestText:digest,digestBytes:db,gitSha:b=>b.join(',')===bytes.join(',')?blob:'c'.repeat(40),base64:b=>'synthetic',gh:(url,m,b)=>{if(m!=='put'||'sha' in b||b.branch!=='main')throw Error('not create-only');if(flags.concurrent){files[path]=[1];throw Error('existing file');}if(files[path])throw Error('collision');writes++;body=bytes.slice();files[path]=body;head='b'.repeat(40);if(flags.lost)throw Error('lost');return {content:{path,sha:blob},commit:{sha:head}};}};
  const g=G.build(e,{...approval,projectPath:project.path}),x={path,expectedAbsent:true,expectedHead:head,sha256:sha,mime:rep.mime,bytes};
  return {g,x,flags,stats:()=>writes,files,go:()=>g.createOnly(x,()=>{if(flags.revoke)throw Error('revoke');if(flags.move)head='d'.repeat(40)})};
 }
 let x=fixture();ok(x.go().sha256===sha&&x.stats()===1,'create-only exact raw with independent Git readback');
 fail(()=>x.go(),'repeat cannot overwrite');
 x=fixture();x.flags.revoke=true;fail(()=>x.go(),'authorization revoked before upload');ok(x.stats()===0,'no bytes uploaded after revoke');
 x=fixture();x.flags.move=true;fail(()=>x.go(),'head changed before PUT');ok(x.stats()===0,'no write on stale head');
 x=fixture();x.flags.concurrent=true;fail(()=>x.go(),'provider rejects concurrent existing path');ok(x.stats()===0&&x.files[path][0]===1,'concurrent original intact');
 x=fixture();x.flags.lost=true;fail(()=>x.go(),'ambiguous create response');ok(x.g.read(path).sha256===sha&&x.stats()===1,'lost response recovered by pinned readback');
 x=fixture();x.flags.bad=true;fail(()=>x.go(),'corrupt provider readback denied');
 x=fixture();fail(()=>x.g.read(project.path+'/01_章節/稿.txt'),'Canon path blocked');
 x=fixture();fail(()=>x.g.read(path+'x'),'nonapproved metadata path blocked');
 x=fixture();fail(()=>x.g.createOnly({...x.x,bytes:[1]},()=>{}),'different payload blocked');
 return out;
}
module.exports=run;
