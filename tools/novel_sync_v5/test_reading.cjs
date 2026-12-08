'use strict';
function run(R,S,digest){
 const out=[],ok=(v,n)=>{if(!v)throw Error(n);out.push(n)},fail=(f,n)=>{let b=false;try{f()}catch(_){b=true}ok(b,n)};
 const raw='\uFEFF第一章｜開端\r\n\r\n使用者：你好 <script>&\r\n助手：回覆\t  \n---\r尾端  ';
 const enc=s=>s.split('').map(c=>c.charCodeAt(0)),dec=b=>String.fromCharCode(...b),db=b=>digest(dec(b));
 const project={id:'p00015',title:'理惠'};
 function receipt(n=1){return {identity:digest('identity'+n),projectId:project.id,folderId:'projectfolder',sourceKey:'drive:user:src',sourceVersion:String(n),sourceName:'對話'+n+'.txt',sha256:db(enc(raw)),bytes:enc(raw).length,mime:'text/plain',label:'raw',kind:'conversation',worldlineId:null,sourceLayerHint:'CONVERSATION_PATH_HINT',objectId:'raw'+n,destinationVersion:'3',authority:'SOURCE_ONLY',readbackVerified:true};}
 function view(){var a=receipt(1),b=receipt(2);return R.manifestView(S,{scope:'project_archive_manifest',revision:3,rows:{a,b,current:{projectId:project.id,identity:b.identity,sha256:b.sha256,sourceVersion:b.sourceVersion,status:'CURRENT_SOURCE_VERIFIED'}}},project);}
 const h=R.render(raw,receipt());const content=h.split('<main class="source" id="original-text">')[1].split('</main>')[0];
 function restore(s){return s.replace(/<\/?span(?: class="[^"]+")?>/g,'').replace(/&#13;/g,'\r').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&amp;/g,'&');}
 ok(restore(content)===raw,'BOM CRLF LF tab whitespace and labels exact in body');
 ok(!h.includes('<script>')&&h.includes('&lt;script&gt;')&&h.includes('Content-Security-Policy'),'raw markup escaped no scripts');
 ok(h.includes('white-space:pre-wrap')&&h.includes('class="speaker"')&&h.includes('class="divider"'),'reading layout and speaker separators');
 ok(h.includes('<span class="speaker">使用者：</span>你好')&&!h.includes('<span class="speaker">使用者：你好'),'speaker label only, prose normal weight');
 ok(R.render('第一章\n正文', {...receipt(),kind:'chapter'}).includes('class="line-heading"'),'chapter heading annotation');
 const v=view();ok(v.entries.length===2&&v.entries.filter(r=>r.lastVerified).length===1,'all versions and latest verified marker');
 const idx=R.index(project,v,{});ok(idx.includes('歷史／待重核')&&idx.includes('最近驗證')&&idx.includes('閱讀版待生成')&&idx.includes('不等於 Canon'),'index distinguishes history and authority');
 let a=receipt();fail(()=>R.manifestView(S,{scope:'project_archive_manifest',rows:{a,b:{...receipt(2),folderId:'other'}}},project),'mixed destination folders held');
 function fixture(){
  let heads={},objs={},seq=0,flags={},writes=0,reads=0,receipts=0,files={};
  const io={digest,head:k=>heads[k]||null,setHead:(k,v)=>{if(flags.interrupt)throw Error('interrupted');heads[k]=v},put:(s,v)=>{let k='o'+(++seq);objs[k]=v;return k},get:k=>objs[k],lock:f=>f()};
  const store=S.build(io,R.SCOPE),env={held:()=>true,approved:()=>!flags.revoked,policySeal:()=>flags.revoked?'changed':'ok',manifestMatches:()=>!flags.changed,digestText:digest,digestBytes:db,encode:enc,decode:b=>flags.badEncoding?'wrong':dec(b),folderFor:()=>({folderId:'derivedfolder',projectId:project.id}),readArchived:r=>{reads++;return {objectId:r.objectId,version:r.destinationVersion,parentId:r.folderId,ownerOnly:true,identityVerified:true,bytes:flags.corrupt?[0]:enc(raw)};},preserve:(t,key,b,p,g)=>{g();if(!files[key]){writes++;files[key]={...p,objectId:'edition'+writes,parentId:t.folderId,destinationVersion:'1',ownerOnly:true,readbackVerified:true};}return files[key];},recordDerived:()=>{if(flags.receiptFail)throw Error('receipt failed');receipts++;}};
  return {flags,book:R.build(S,store,env),stats:()=>({writes,reads,receipts}),files,store};
 }
 let x=fixture();ok(x.book.step(project,v).status==='READING_EDITION_VERIFIED'&&x.stats().writes===1,'one edition per step');
 ok(x.book.step(project,v).status==='READING_EDITION_VERIFIED'&&x.stats().writes===2,'second version retained');
 ok(x.book.step(project,v).status==='READING_INDEX_VERIFIED'&&x.stats().writes===3&&!!x.book.latest(project.id).indexId,'index generated and latest pointer verified');
 ok(x.book.step(project,v).status==='READING_INDEX_ALREADY_VERIFIED'&&x.stats().writes===3&&x.stats().reads===2,'unchanged avoids raw rereads and writes');
 x=fixture();x.flags.corrupt=true;fail(()=>x.book.step(project,v),'damaged archive held');ok(x.stats().writes===0,'no derivative of corrupt source');
 x=fixture();x.flags.badEncoding=true;ok(x.book.step(project,v).status==='READING_ENCODING_REVIEW'&&x.book.step(project,v).status==='READING_ENCODING_REVIEW'&&x.book.step(project,v).status==='READING_INDEX_VERIFIED','unsupported encoding held without blocking index');
 x=fixture();x.flags.receiptFail=true;fail(()=>x.book.step(project,v),'receipt failure prevents manifest completion');x.flags.receiptFail=false;ok(x.book.step(project,v).status==='READING_EDITION_VERIFIED'&&x.stats().writes===1,'same immutable output recovered');
 x=fixture();x.flags.interrupt=true;fail(()=>x.book.step(project,v),'checkpoint failure preserves output intent');x.flags.interrupt=false;ok(x.book.step(project,v).status==='READING_EDITION_VERIFIED'&&x.stats().writes===1,'checkpoint retry no duplicate');
 x=fixture();x.flags.revoked=true;ok(x.book.step(project,v).status==='READING_POLICY_OR_SOURCE_REQUIRED','separate derivative approval required');
 x=fixture();x.flags.changed=true;fail(()=>x.book.step(project,v),'manifest revision fence');
 let reg={projects:[{...project,kind:'creative_project'},{id:'p00022',kind:'creative_project'}]},state={rows:{a:receipt(),b:{...receipt(),projectId:'p00022'}}};
 ok(R.selectProject(reg,state,{projectIds:[project.id]},null)===project.id,'explicit reading scope');
 ok(R.selectProject(reg,state,{projectIds:[],autoApprovedArchiveProjects:true},project.id)==='p00022','automatic reading rotation covers newly archived projects');
 ok(R.selectProject(reg,state,{projectIds:[],autoApprovedArchiveProjects:true},'p00022')===project.id,'rotation wraps');
 ok(R.selectProject(reg,state,{projectIds:[]},null)===null,'no implicit reading approval');
 return out;
}
if(typeof module!=='undefined'&&module.exports)module.exports=run;
