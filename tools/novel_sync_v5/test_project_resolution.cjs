'use strict';
function run(R,V,S,reg,digest){
 const out=[],ok=(v,n)=>{if(!v)throw Error(n);out.push(n)},fails=(f,n)=>{let x=false;try{f()}catch(_){x=true;}ok(x,n)};
 function fixture(){
  let heads={},objs={},seq=0,held=true,flags={},rev=1,writes=0;
  const io={digest,head:k=>heads[k]||null,setHead:(k,p)=>{if(flags.pointer)throw Error('lost pointer');heads[k]=p},put:(s,v)=>{writes++;let k='o'+(++seq);objs[k]=v;return k},get:k=>objs[k],lock:f=>f()};
  const store=S.build(io,R.SCOPE),decode=b=>String.fromCharCode(...b);
  const env={held:()=>held,authorized:()=>!flags.revoked,liveMatches:()=>!flags.stale,permissionRevision:()=>rev,digestText:digest,digestBytes:b=>digest(decode(b)),decodeText:decode,readPrivate:p=>({objectId:p.objectId,key:p.key,mime:p.mime,ownerOnly:!flags.shared,identityVerified:true,bytes:flags.corrupt?[0]:p.body}),sourceEvidence:(s,r)=>({key:V.key(s),version:s.version,sha256:r.sha256,verified:true,...s.evidence})};
  const book=R.build(V,S,store,env);
  function input(raw,name='未命名.txt',opts={}){
   const source={provider:'drive',scope:'user',id:'f1',version:'1',name,...opts.source};
   const body=raw.split('').map(c=>c.charCodeAt(0)),rep={label:'raw',mime:'text/plain',bytes:body.length,sha256:digest(raw),...opts.rep};
   const proof={sourceId:source.id,version:source.version,representation:'raw',sha256:rep.sha256,bytes:rep.bytes,mime:rep.mime,key:digest('object'+source.id),objectId:'obj',readbackVerified:true,body};
   return {source,rep,proof};
  }
  return {flags,book,store,input,analyze:(i,r=reg)=>R.analyze(V,r,env,i),save:(i,r=reg)=>book.resolve(r,i),read:i=>book.read(reg,i.source,i.rep),env,advance:()=>rev++,unlock:()=>{held=false},writes:()=>writes};
 }
 let x=fixture(),i=x.input('作品：理惠\n第一章｜相遇\n正文'),r=x.analyze(i);
 ok(r.status==='PRIVATE_PROJECT_IDENTIFIED'&&r.projectId==='p00015'&&r.kind==='chapter','short exact declaration routes outside root');
 ok(r.publication==='REVIEW_REQUIRED'&&r.authority==='PRIVATE_ROUTING_ONLY','private routing no publication grant');
 i=x.input('正文中的理惠與灰幕城。','灰幕城.txt');ok(x.analyze(i).reason==='FILENAME_HINT_ONLY','filename and body mention not enough');
 i=x.input('作品：灰幕城\n作品：理惠','稿.txt');ok(x.analyze(i).reason==='CONFLICTING_PROJECT_EVIDENCE','multiple projects held');
 i=x.input('作品：理惠\n世界線：未知分支','稿.txt');ok(x.analyze(i).reason==='WORLDLINE_REVIEW_REQUIRED','unknown worldline held');
 const wr=JSON.parse(JSON.stringify(reg));wr.projects.find(p=>p.id==='p00015').worldlines=[{id:'w1',title:'平行線',aliases:['分支甲']}];
 i=x.input('作品：理惠\n世界線：分支甲\n版本：草稿','稿.txt');r=x.analyze(i,wr);ok(r.worldlineId==='w1'&&r.versionLabels[0]==='草稿'&&r.authority==='PRIVATE_ROUTING_ONLY','worldline and version label without Canon');
 i=x.input('正文','圖.png',{source:{evidence:{ancestorVerified:true,ancestorProjectIds:['p00013']}}});ok(x.analyze(i).projectId==='p00013','verified ancestor routes attachment');
 i=x.input('作品：理惠','灰幕城.txt',{source:{evidence:{ancestorVerified:true,ancestorProjectIds:['p00013']}}});ok(x.analyze(i).reason==='CONFLICTING_PROJECT_EVIDENCE','ancestor versus declaration held');
 i=x.input('作品：新世界甲','稿.txt',{source:{evidence:{ancestorVerified:true,ancestorProjectIds:['p00013']}}});ok(x.analyze(i).reason==='DECLARED_TITLE_CONFLICT','new declaration not merged into existing folder');
 i=x.input('使用者：提及另一個作品\n作品：灰幕城','稿.txt');ok(x.analyze(i).status==='PRIVATE_REVIEW','dialogue declaration not identity');
 i=x.input('作品：理惠\napi_key = abcdefghijklmnopqrstuv','稿.txt');r=x.analyze(i);ok(r.screen.status==='SENSITIVE_REVIEW_REQUIRED'&&!JSON.stringify(r).includes('abcdefghijklmnopqrstuv'),'credential warning without secret text');
 ok(R.screen('普通文字').publication==='REVIEW_REQUIRED','no warning is not clearance');
 i=x.input('作品：未見新作','未見新作.txt');r=x.save(i);ok(r.status==='NEW_PROJECT_RESERVATION_CANDIDATE'&&r.reservationId.startsWith('candidate_'),'durable provisional identity');
 let w=x.writes();ok(x.save(i).reservationId===r.reservationId&&x.writes()===w,'reservation retry no write');
 let j=x.input('作品：未見新作','未見新作.txt',{source:{id:'f2'}});let r2=x.save(j);
 ok(r2.reservationId!==r.reservationId&&r2.titleConflict&&x.read(i).titleConflict,'same title independent anchors not merged');
 i=x.input('作品：未見新作','稿.txt');ok(x.analyze(i).reason==='NEW_TITLE_UNCORROBORATED','title alone cannot register');
 function git(path,raw,id){return x.input(raw,path.split('/').pop(),{source:{provider:'github',scope:'github_main',id,path,evidence:{pathVerified:true,path}},rep:{mime:'application/octet-stream'}});}
 i=git('小說/另一新作/01_章節/001.md','作品：另一新作','g1');r=x.save(i);ok(r.status==='NEW_PROJECT_RESERVATION_CANDIDATE','verified Git root anchors reservation');
 j=git('小說/另一新作/01_章節/002.md','作品：另一新作','g2');ok(x.save(j).reservationId===r.reservationId,'same verified new root shares identity');
 i=git('小說/理惠/稿.txt','正文','g3');ok(x.analyze(i).projectId==='p00015','verified existing path routes private file');
 i=git('小說/獨立新作/稿.txt','作品：理惠','g4');ok(x.analyze(i).reason==='UNREGISTERED_ROOT_CONFLICT','unknown root conflicts with existing declared title');
 i=x.input('作品：長夜新作','第一章.txt',{source:{id:'f5',evidence:{projectAnchorVerified:true,projectFolderId:'fnew',projectFolderTitle:'長夜新作'}}});r=x.save(i);
 j=x.input('作品：長夜新作','第二章.txt',{source:{id:'f6',evidence:{projectAnchorVerified:true,projectFolderId:'fnew',projectFolderTitle:'長夜新作'}}});
 ok(r.status==='NEW_PROJECT_RESERVATION_CANDIDATE'&&x.save(j).reservationId===r.reservationId,'verified Drive folder groups new chapters without manual sorting');
 i=x.input('作品：理惠','稿.txt',{source:{evidence:{role:'SYNC_PATH_PROVENANCE_REVIEW'}}});ok(x.analyze(i).reason==='SOURCE_LAYER_REVIEW_REQUIRED','unverified source archive held');
 i=x.input('作品：理惠','稿.txt');r=x.save(i);ok(x.read(i).projectId===r.projectId,'exact private routing receipt');
 ok(!x.book.read(reg,{...i.source,version:'2'},i.rep),'old route not current after version change');
 x.advance();ok(!x.read(i),'old permission revision not current');x.save(i);
 x.flags.shared=true;fails(()=>x.analyze(i),'shared raw denied');x.flags.shared=false;
 x.flags.corrupt=true;fails(()=>x.analyze(i),'raw digest mismatch denied');x.flags.corrupt=false;
 x.flags.revoked=true;fails(()=>x.analyze(i),'revoked local processing denied');x.flags.revoked=false;
 x.flags.stale=true;fails(()=>x.analyze(i),'stale source denied');x.flags.stale=false;
 x.flags.pointer=true;let k=x.input('作品：灰幕城','稿.txt',{source:{id:'f3'}});fails(()=>x.save(k),'interrupted checkpoint fails closed');x.flags.pointer=false;ok(x.read(i).projectId===r.projectId,'prior routing survives interruption');
 x.unlock();fails(()=>x.analyze(i),'writer lock required');
 ok(R.sectionHint('小說/理惠/分日對話/第五天/20.md').kind==='conversation','historical conversation section recognized');
 ok(R.sectionHint('小說/灰幕城/原著精讀/十日終焉/說明.txt').kind==='research','reference path remains research');
 ok(R.sectionHint('小說/任意作品/08_劇情規劃/191.md').kind==='planning','planning section distinguished from chapter');
 ok(R.sectionHint('小說/任意作品/03_世界觀設定/a.md').layer==='AUTHORITY_PATH_HINT','authority-looking path only hint');
 ok(R.sectionHint('小說/任意作品/待定正文/a.md').layer==='CANDIDATE_PATH_HINT','candidate body not promoted');
 ok(R.sectionHint('小說/任意作品/正文以外/a.md').kind===null,'similar arbitrary folder not classified');

 return out;
}
if(typeof module!=='undefined'&&module.exports){module.exports=run;if(require.main===module){const c=require('node:crypto');console.log(JSON.stringify(run(require('./project_resolution.js'),require('./policy_core.js'),require('./checkpoint_store.js'),require('./project_registry.json'),s=>c.createHash('sha256').update(s).digest('hex')),null,2));}}
