/* Deterministic PRIVATE project routing. No publication authority, model calls,
 * Canon mutation or destination writes. All runtime evidence is trusted IO. */
var NovelV5Resolution=(function(){
'use strict';
var REV='private-routing-v1',SCOPE='private_project_resolution';
var hash=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),id=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,160}$/.test(x);
var norm=x=>String(x||'').normalize('NFKC').replace(/^\uFEFF/,'').trim().toLowerCase();
var unique=a=>Array.from(new Set(a));
function title(x){var s=String(x||'').trim();if(/^《[^《》]+》$/.test(s))s=s.slice(1,-1).trim();var n=norm(s);
 return s&&s.length<=160&&!/[\/\\\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(n)&&!/^\./.test(n)&&!/[. ]$/.test(n)&&!/^00_/.test(n)&&!/^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(n)&&!/^(?:新作品|新小說|小說|作品|未命名|暫名|草稿|設定|正文|研究|世界觀|角色|對話|資料|附件|untitled|new novel|draft|test|測試)$/i.test(n)?s:null;}
function exact(reg,t){return reg.projects.filter(p=>[p.title,p.path.slice(3),...p.aliases].some(a=>norm(a)===norm(t))).map(p=>p.id);}
function textEvidence(raw,reg){
 var result={explicit:[],worldlines:[],versions:[],kinds:[],ids:[]};
 if(typeof raw!=='string')return result;
 var lines=raw.slice(0,8192).split(/\r\n|\n|\r/).map(x=>x.replace(/^\uFEFF/,'').trim()).filter(Boolean).slice(0,12);
 for(var line of lines){
  var l=line.replace(/^#{1,6}\s+/,'');
  if(/^(?:>|\x60{3}|使用者[:：]|user[:：]|assistant[:：]|助手[:：]|系統[:：]|system[:：]|參考作品[:：]|原著[:：])/i.test(l))break;
  var m=l.match(/^(?:作品名稱|作品名|作品|書名|小說名稱|專案名稱)\s*[:：]\s*(.+)$/);
  if(m){var t=title(m[1]);if(t){result.explicit.push(t);result.ids.push(...exact(reg,t));}continue;}
  m=l.match(/^(?:世界線|分支|時間線)\s*[:：]\s*(.+)$/);
  if(m){var w=title(m[1]);if(w)result.worldlines.push(w);continue;}
  m=l.match(/^(?:版本|版本狀態|稿件狀態)\s*[:：]\s*(.{1,80})$/);
  if(m){result.versions.push(m[1]);continue;}
  if(l.length>240)continue;
  var b=l.match(/^《([^《》]+)》(.*)$/),candidate=b?title(b[1]):title(l),tail=b?b[2].trim():'';
  if(candidate&&(!tail||/^(?:[｜|:：\-—]|第|設定|正文|角色|世界觀|對話|研究|草稿)/.test(tail))){
   var matched=exact(reg,candidate);
   if(matched.length&&(b||/^#{1,6}\s+/.test(line)||norm(candidate).length>=4||reg.projects.some(p=>norm(p.title)===norm(candidate))))result.ids.push(...matched);
  }
  reg.projects.forEach(p=>[p.title,...p.aliases].forEach(a=>{var n=norm(a),v=norm(l);if(n.length>=4&&v.startsWith(n)&&/^(?:[|:_.(\-]|第[一二三四五六七八九十百千零〇0-9]|完整設定|世界觀|正文|對話存檔|創作|研究)/.test(v.slice(n.length)))result.ids.push(p.id);}));
  if(/^第[一二三四五六七八九十百千零〇0-9]+[章節卷]/.test(l))result.kinds.push('chapter');
  if(/^(?:人物|角色)(?:資料|設定|檔案|總檔)/.test(l))result.kinds.push('character');
  if(/^(?:世界觀|力量體系|設定總檔)/.test(l))result.kinds.push('setting');
  if(/^(?:研究|考證|參考資料|原著研究)/.test(l))result.kinds.push('research');
  if(/^(?:對話存檔|對話紀錄|聊天紀錄)/.test(l))result.kinds.push('conversation');
 }
 Object.keys(result).forEach(k=>result[k]=unique(result[k]));return result;
}
// Exact section names learned from the existing repository, not arbitrary
// substring searches. Path evidence describes a source layer, never Canon.
function sectionHint(path){
 var parts=typeof path==='string'?path.split('/'):[],section=parts.length>=4&&parts[0]==='小說'?parts[2]:'';
 var groups={
  chapter:['01_章節','01_正史章節','11_正式章節','正文','待定正文','09_新版正文試寫'],
  conversation:['分日對話','原始對話','06_Discord原文恢復_20261126','09_跨AI原始來源'],
  research:['原著精讀','05_原著參考','01_原著研究','12_原作證據與譯名','06_參考資料'],
  character:['02_角色設定','人物設定','03_人物關係與語感','03_人物與關係'],
  setting:['03_世界觀設定','01_世界本體與文明','02_原創世界','04_能力武器與試煉'],
  image:['圖庫','02_圖像參考'],
  planning:['06_敘事規劃與工作流','08_劇情規劃','04_劇情與伏筆','07_候選故事與場景','07_工作流程','05_寫作流程'],
  mixed:['03_互動文案','06_對話與候選正文']
 };
 var kind=Object.keys(groups).find(k=>groups[k].includes(section))||null;
 var layer=/^(?:待定正文|09_新版正文試寫|07_候選故事與場景)$/.test(section)?'CANDIDATE_PATH_HINT':/^(?:01_正史章節|11_正式章節|02_角色設定|03_世界觀設定)$/.test(section)?'AUTHORITY_PATH_HINT':kind==='research'?'REFERENCE_PATH_HINT':kind==='planning'?'PLANNING_PATH_HINT':kind==='conversation'?'CONVERSATION_PATH_HINT':null;
 return {kind,layer};
}
function screen(raw){
 var flags=[];
 if(typeof raw!=='string')return {status:'UNINSPECTED_REPRESENTATION',flags,publication:'REVIEW_REQUIRED'};
 if(/-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----/.test(raw))flags.push('PRIVATE_KEY_PATTERN');
 if(/\b(?:gh[pousr]_[A-Za-z0-9]{25,}|github_pat_[A-Za-z0-9_]{25,}|sk-(?:proj-)?[A-Za-z0-9_-]{24,}|AIza[A-Za-z0-9_-]{35})\b/.test(raw))flags.push('API_TOKEN_PATTERN');
 if(/(?:password|passwd|api[_ -]?key|access[_ -]?token|密碼|金鑰)\s*[:=：]\s*["']?[^\s"'<>{}]{12,}/i.test(raw))flags.push('CREDENTIAL_ASSIGNMENT_PATTERN');
 if(/(?:不得公開|禁止公開|私人資料|僅供本人|private only|do not publish)/i.test(raw))flags.push('PRIVACY_NOTICE');
 return {status:flags.length?'SENSITIVE_REVIEW_REQUIRED':'NO_HIGH_SIGNAL_WARNING',flags,publication:'REVIEW_REQUIRED'};
}
function analyze(V,reg,env,input){
 V.validate(reg);var s=input.source,r=input.rep,p=input.proof,key=V.key(s);
 if(!r||r.label!=='raw'||!hash(r.sha256)||!Number.isSafeInteger(r.bytes)||r.bytes<0||r.bytes>20*1024*1024||typeof r.mime!=='string'||typeof s.version!=='string'||!s.version||!p||p.sourceId!==s.id||p.version!==s.version||p.representation!==r.label||p.sha256!==r.sha256||p.bytes!==r.bytes||p.mime!==r.mime||!hash(p.key)||!id(p.objectId)||p.readbackVerified!==true)throw Error('RESOLUTION_PROOF_INVALID');
 var perm=env.permissionRevision();
 if(!Number.isSafeInteger(perm)||perm<1||!env.held()||!env.authorized(s,r)||!env.liveMatches(s,r))throw Error('RESOLUTION_SOURCE_AUTHORITY_REQUIRED');
 var o=env.readPrivate(p);
 if(!o||o.objectId!==p.objectId||o.key!==p.key||o.mime!==p.mime||o.ownerOnly!==true||o.identityVerified!==true||!o.bytes||o.bytes.length!==r.bytes||env.digestBytes(o.bytes)!==r.sha256)throw Error('RESOLUTION_PRIVATE_READBACK_FAILED');
 if(!env.authorized(s,r)||!env.liveMatches(s,r)||env.permissionRevision()!==perm)throw Error('RESOLUTION_SOURCE_CHANGED');
 var e=env.sourceEvidence(s,r)||{};
 if(e.key!==key||e.version!==s.version||e.sha256!==r.sha256||e.verified!==true)throw Error('RESOLUTION_SOURCE_EVIDENCE_INVALID');
 var raw=null;
 var textual=['text/plain','text/markdown','application/json'].includes(r.mime)||s.provider==='github'&&r.mime==='application/octet-stream'&&/\.(?:txt|md|markdown|json)$/i.test(s.name||'');
 if(textual&&r.bytes<=1048576&&env.decodeText){var t=env.decodeText(o.bytes);if(typeof t==='string'&&!t.includes('\u0000')&&env.digestText(t)===r.sha256)raw=t;}
 var te=textEvidence(raw,reg),path=e.pathVerified===true&&s.provider==='github'&&typeof e.path==='string'&&e.path===s.path?e.path:null;
 var root=path&&path.split('/').length>=3&&path.startsWith('小說/')?path.split('/').slice(0,2).join('/'):null;
 var pathIds=root?reg.projects.filter(p=>p.path===root).map(p=>p.id):[],ancestorIds=e.ancestorVerified===true&&Array.isArray(e.ancestorProjectIds)?unique(e.ancestorProjectIds):[],bound=e.bindingVerified===true&&typeof e.boundProjectId==='string'?[e.boundProjectId]:[];
 var ids=unique(pathIds.concat(ancestorIds,bound,te.ids)),nameHints=V.hints(reg,String(s.name||'').replace(/\.[a-z0-9]{1,8}$/i,''));
 var out={schema:1,classifier:REV,key,sourceVersion:s.version,sha256:r.sha256,label:r.label,mime:r.mime,bytes:r.bytes,registryRevision:reg.revision,permissionRevision:perm,authority:'PRIVATE_ROUTING_ONLY',publication:'REVIEW_REQUIRED',screen:screen(raw),status:'PRIVATE_REVIEW',reason:'INSUFFICIENT_PROJECT_EVIDENCE',projectId:null,worldlineId:null,worldlineLabels:te.worldlines,versionLabels:te.versions,kind:'unknown',evidence:{path:pathIds,ancestor:ancestorIds,binding:bound,heading:te.ids,filenameHints:nameHints},newProject:null};
 var kinds=te.kinds.slice(),n=String(s.name||''),section=sectionHint(path);out.sourceLayerHint=section.layer;out.evidence.sectionKind=section.kind;if(section.kind)kinds.push(section.kind);
 if(/\.(?:png|jpe?g|webp|gif|svg)$/i.test(n)||r.mime.startsWith('image/'))kinds.push('image');
 if(/(?:對話存檔|對話紀錄|聊天紀錄)/.test(n))kinds.push('conversation');
 if(/第[一二三四五六七八九十百千零〇0-9]+[章節]/.test(n))kinds.push('chapter');
 if(/(?:人物|角色)(?:資料|設定|檔案)/.test(n))kinds.push('character');
 if(/(?:世界觀|設定總檔)/.test(n))kinds.push('setting');
 kinds=unique(kinds);out.kind=kinds.length>1?'mixed':kinds[0]||'unknown';
 if(ids.some(x=>!reg.projects.some(p=>p.id===x))){out.reason='UNKNOWN_TRUSTED_BINDING';return out;}
 if(unique(te.explicit.map(norm)).length>1||ids.length>1||ids.length===1&&nameHints.some(x=>x!==ids[0])){out.reason='CONFLICTING_PROJECT_EVIDENCE';return out;}
 if(['SUPPORT_REVIEW','POSSIBLE_DERIVED_REVIEW','SYNC_PATH_PROVENANCE_REVIEW','MODIFIED_KNOWN_OUTPUT_REVIEW','SPECIAL_ENTRY_REVIEW','VERIFIED_REPLICA_NO_ECHO','VERIFIED_DERIVED_NO_ECHO'].includes(e.role)){out.reason='SOURCE_LAYER_REVIEW_REQUIRED';return out;}
 if(ids.length===1){
  if(root&&!pathIds.length&&!root.slice(3).startsWith('00_')&&!exact(reg,root.slice(3)).includes(ids[0])){out.reason='UNREGISTERED_ROOT_CONFLICT';return out;}
  if(te.explicit.some(t=>!exact(reg,t).includes(ids[0]))){out.reason='DECLARED_TITLE_CONFLICT';return out;}
  out.projectId=ids[0];var project=reg.projects.find(p=>p.id===ids[0]);
  if(te.worldlines.length){var matches=unique(te.worldlines.flatMap(t=>project.worldlines.filter(w=>[w.id,w.title,w.name,...(Array.isArray(w.aliases)?w.aliases:[])].filter(Boolean).some(a=>norm(a)===norm(t))).map(w=>w.id)));
   if(te.worldlines.length!==1||matches.length!==1){out.reason='WORLDLINE_REVIEW_REQUIRED';return out;}out.worldlineId=matches[0];}
  out.status='PRIVATE_PROJECT_IDENTIFIED';out.reason='CORROBORATED_PRIVATE_ROUTE';return out;
 }
 if(te.explicit.length===1&&!nameHints.length){
  var declared=te.explicit[0],anchor=null;
  if(root&&title(root.slice(3))&&norm(root.slice(3))===norm(declared))anchor='github:'+root;
  if(e.projectAnchorVerified===true&&s.provider==='drive'&&id(e.projectFolderId)&&norm(e.projectFolderTitle)===norm(declared))anchor='drive:folder:'+e.projectFolderId;
  if(!anchor&&norm(n.replace(/\.[a-z0-9]{1,8}$/i,''))===norm(declared))anchor='source:'+key;
  if(anchor&&!exact(reg,declared).length&&norm(declared)!=='家庭總檔'&&out.screen.status!=='SENSITIVE_REVIEW_REQUIRED'){out.status='NEW_PROJECT_RESERVATION_CANDIDATE';out.reason='DECLARATION_AND_ANCHOR';out.newProject={title:declared,anchor};return out;}
 }
 if(nameHints.length)out.reason='FILENAME_HINT_ONLY';else if(te.explicit.length)out.reason='NEW_TITLE_UNCORROBORATED';
 return out;
}
function build(V,S,store,env){
 function check(){if(!env.held())throw Error('RESOLUTION_LOCK_REQUIRED');}
 function digest(v){var h=env.digestText(S.canonical(v));if(!hash(h))throw Error('RESOLUTION_KEY_INVALID');return h;}
 function resolve(reg,input){
  check();var source=input.source,rep=input.rep,result=analyze(V,reg,env,input),key=V.key(source);
  if(!env.authorized(source,rep)||!env.liveMatches(source,rep)||env.permissionRevision()!==result.permissionRevision)throw Error('RESOLUTION_RESULT_FENCE');
  var rowKey=digest(['resolution',key,rep.label]),h=store.loadHeader(),rkey=null,tkey=null,res=null,keys=[rowKey];
  if(result.status==='NEW_PROJECT_RESERVATION_CANDIDATE'){
   var n=result.newProject;rkey=digest(['reservation',n.anchor,norm(n.title)]);tkey=digest(['reservation-title',norm(n.title)]);keys.push(rkey,tkey);
   res={id:'candidate_'+rkey.slice(0,32),title:n.title,anchor:n.anchor,status:'RESERVED_PRIVATE',authority:'PRIVATE_ROUTING_ONLY',publication:'REVIEW_REQUIRED'};
  }
  var x=h&&store.loadKeys(keys);if(x&&x.state.revision!==h.state.revision)throw Error('RESOLUTION_CAS');
  var prior=x&&x.state.rows[rowKey],oldRes=res&&x&&x.state.rows[rkey],titleRow=res&&x&&x.state.rows[tkey];
  if(oldRes&&(oldRes.id!==res.id||oldRes.anchor!==res.anchor||norm(oldRes.title)!==norm(res.title)))throw Error('RESERVATION_COLLISION');
  var candidates=res?unique((titleRow?titleRow.candidates:[]).concat(res.id)):null;
  if(candidates&&candidates.length>64)throw Error('RESERVATION_TITLE_REVIEW_LIMIT');
  var now=env.now?env.now():0,context=env.contextRevision?env.contextRevision():'local-v1';
  if(!Number.isFinite(now)||typeof context!=='string'||!context||context.length>160)throw Error('RESOLUTION_CACHE_CONTEXT');
  var entry=Object.assign({},result,{reservationId:res?res.id:null,titleConflict:!!(candidates&&candidates.length>1),contextRevision:context,checkedAt:now});
  if(prior&&prior.checkedAt<=now&&now-prior.checkedAt<21600000&&S.canonical(prior)===S.canonical(Object.assign({},entry,{checkedAt:prior.checkedAt}))&&(!res||oldRes))return prior;
  function mutate(st){st.rows[rowKey]=entry;if(res){st.rows[rkey]=oldRes||res;st.rows[tkey]={kind:'title_index',title:norm(res.title),candidates};}st.revision++;return st;}
  if(!h)store.transaction(null,()=>mutate({schema:1,scope:SCOPE,revision:-1,rows:{},receipts:{}}));
  else store.transactionKeys(h.state.revision,keys,mutate);
  return entry;
 }
 function reservation(anchor,t){check();var k=digest(['reservation',anchor,norm(t)]),tk=digest(['reservation-title',norm(t)]),x=store.loadKeys([k,tk]);if(!x||!x.state.rows[k])return null;var r=x.state.rows[k],v=x.state.rows[tk];if(!v||!v.candidates.includes(r.id))throw Error('RESERVATION_INDEX_INVALID');return Object.assign({},r,{titleConflict:v.candidates.length!==1});}
 function peek(reg,source,rep){check();var k=digest(['resolution',V.key(source),rep.label]),x=store.loadKeys([k]),r=x&&x.state.rows[k],now=env.now?env.now():0,context=env.contextRevision?env.contextRevision():'local-v1';
  return r&&r.classifier===REV&&r.sourceVersion===source.version&&r.sha256===rep.sha256&&r.mime===rep.mime&&r.bytes===rep.bytes&&r.registryRevision===reg.revision&&r.permissionRevision===env.permissionRevision()&&r.contextRevision===context&&Number.isFinite(r.checkedAt)&&r.checkedAt<=now&&now-r.checkedAt<21600000?r:null;}
 function read(reg,source,rep){var r=peek(reg,source,rep);
  if(!r||!env.authorized(source,rep)||!env.liveMatches(source,rep))return null;
  if(r.reservationId){var v=reservation(r.newProject.anchor,r.newProject.title);if(!v||v.id!==r.reservationId)throw Error('RESERVATION_READBACK');return Object.assign({},r,{titleConflict:v.titleConflict});}return r;}
 return {resolve,read,reservation,peek};
}
return {analyze,build,textEvidence,screen,sectionHint,REV,SCOPE};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=NovelV5Resolution;
