/* Reader-facing private HTML derivatives. Exact text, no summary, no Canon.
 * Immutable outputs and exact derivative receipts; no external assets/scripts.
 */
var NovelV5Reading=(function(){
'use strict';
var REV='reading-html-v2',SCOPE='project_reading_manifest',MAX=1048576,hash=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),id=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,160}$/.test(x);
function escape(s){return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');}
function txt(s){return escape(s).replace(/\r/g,'&#13;');}
function page(title,body,kind){
 var style=':root{color-scheme:light dark}body{max-width:46rem;margin:3rem auto;padding:0 1.25rem;font:17px/1.85 system-ui,sans-serif;overflow-wrap:anywhere}h1{font-size:1.65rem;line-height:1.35}h2{font-size:1.2rem}a{color:inherit;text-decoration:underline}small,.note{opacity:.75}.note{border-inline-start:3px solid #999;padding-inline-start:1rem;font-size:.9rem}.source{white-space:pre-wrap;tab-size:4;line-height:1.9}.line-heading{font-weight:700;font-size:1.16em}.speaker{font-weight:650}.divider{opacity:.65}.conversation .source{line-height:2.05}.research .source,.setting .source{line-height:1.75}li{margin:.55em 0}details{margin:1rem 0}code{font-size:.8em}';
 return '<!doctype html><html lang="zh-Hant"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src &#39;none&#39;; style-src &#39;unsafe-inline&#39;; base-uri &#39;none&#39;; form-action &#39;none&#39;"><title>'+escape(title)+'</title><style>'+style+'</style></head><body class="'+escape(kind)+'">'+body+'</body></html>';
}
function link(obj,label){if(!id(obj))throw Error('READING_LINK_ID');return '<a href="https://drive.google.com/open?id='+obj+'">'+escape(label)+'</a>';}
function sourceMarkup(raw,kind){
 // Preserve every CR/LF, tab, whitespace, speaker label and delimiter in
 // DOM textContent. HTML numeric CR references avoid parser normalization.
 // Only annotate existing lines, never insert/remove prose.
 var lines=raw.split(/(\r\n|\r|\n)/),out='';
 for(var i=0;i<lines.length;i++){
  var line=lines[i];if(i%2){out+=txt(line);continue;}
  var cls=/^\s*(?:#{1,6}\s+|第[一二三四五六七八九十百千零〇0-9]+[章節卷])/.test(line)?'line-heading':/^\s*(?:[-—─]{3,}|\*{3,})\s*$/.test(line)?'divider':kind==='conversation'&&/^\s*(?:使用者|助手|系統|user|assistant|system|[^：:\s]{1,24})[：:]/i.test(line)?'speaker':null;
  if(cls==='speaker'){var m=line.match(/^\s*[^：:]+[：:]/);out+='<span class="speaker">'+txt(m[0])+'</span>'+txt(line.slice(m[0].length));}else out+=cls?'<span class="'+cls+'">'+txt(line)+'</span>':txt(line);
 }return out;
}
function render(raw,r){
 if(typeof raw!=='string'||raw.includes('\u0000'))throw Error('READING_TEXT_UNSUPPORTED');
 var kind=['chapter','conversation','research','setting','character','planning','mixed'].includes(r.kind)?r.kind:'unknown';
 var body='<header><h1>'+escape(r.sourceName)+'</h1><p class="note">私人閱讀衍生版。原文逐字保留；分類及版本標籤不構成正式設定。'+link(r.objectId,'開啟原始檔案')+'<br><small>來源版本：'+escape(r.sourceVersion)+'｜SHA256：'+escape(r.sha256)+'</small></p></header><main class="source" id="original-text">'+sourceMarkup(raw,kind)+'</main>';
 return page(r.sourceName,body,kind);
}
function manifestView(S,state,project){
 if(!state||state.scope!=='project_archive_manifest'||!state.rows)throw Error('READING_ARCHIVE_MANIFEST_REQUIRED');
 var rs=Object.values(state.rows).filter(r=>r.projectId===project.id&&r.authority==='SOURCE_ONLY'&&r.readbackVerified===true);
 if(rs.length>5000)throw Error('READING_INDEX_REQUIRES_PAGING');
 var map=new Map(),folders=new Set();
 rs.forEach(r=>{if(!hash(r.identity)||!hash(r.sha256)||!id(r.objectId)||!id(r.folderId)||typeof r.sourceKey!=='string'||typeof r.sourceVersion!=='string'||typeof r.sourceName!=='string'||!Number.isSafeInteger(r.bytes)||r.bytes<0||typeof r.mime!=='string'||typeof r.destinationVersion!=='string'||map.has(r.identity))throw Error('READING_RECEIPT_INVALID');map.set(r.identity,r);folders.add(r.folderId);});
 if(folders.size>1)throw Error('READING_MULTIPLE_PROJECT_FOLDERS_REVIEW');
 var current=new Set();Object.values(state.rows).filter(r=>r.projectId===project.id&&r.status==='CURRENT_SOURCE_VERIFIED').forEach(r=>{var original=map.get(r.identity);if(!original||original.sha256!==r.sha256||original.sourceVersion!==r.sourceVersion)throw Error('READING_LATEST_POINTER_INVALID');current.add(r.identity);});
 return {projectId:project.id,folderId:folders.size?[...folders][0]:null,revision:state.revision,entries:rs.sort((a,b)=>a.identity<b.identity?-1:1).map(r=>Object.assign({},r,{lastVerified:current.has(r.identity)}))};
}
function index(project,view,outputs){
 var names={chapter:'章節',conversation:'對話',research:'研究與參考',setting:'世界觀及設定',character:'人物資料',planning:'劇情規劃',image:'圖像',mixed:'混合資料',unknown:'未分類'};
 var groups=new Map();
 view.entries.forEach(r=>{var k=(r.worldlineId||'未指定世界線')+' / '+(names[r.kind]||names.unknown),a=groups.get(k)||[];a.push(r);groups.set(k,a);});
 var body='<h1>'+escape(project.title)+'｜作品來源索引</h1><p class="note">私人衍生索引。共 '+view.entries.length+' 份已驗證來源版本。標示「最近驗證」只代表保存時的紀錄，不保證目前來源未改變；正式路徑提示不等於 Canon。未入庫及待核資料不在此索引。</p>';
 [...groups.keys()].sort().forEach(k=>{body+='<h2>'+escape(k)+'</h2><ul>';groups.get(k).sort((a,b)=>a.sourceName.localeCompare(b.sourceName,'zh-Hant',{numeric:true})||a.sourceVersion.localeCompare(b.sourceVersion)).forEach(r=>{
  var o=outputs[r.identity];body+='<li>'+escape(r.sourceName)+' <small>['+(r.lastVerified?'最近驗證':'歷史／待重核')+'] '+escape(r.sourceLayerHint||'來源層未核')+'｜'+escape(r.sourceVersion)+'</small><br>'+link(r.objectId,'原件')+(o?' · '+link(o.objectId,'閱讀版'):' · <small>閱讀版待生成／不支援</small>')+' <small>SHA256 '+escape(r.sha256)+'</small></li>';
 });body+='</ul>';});
 return page(project.title+'｜作品來源索引',body,'index');
}
function selectProject(reg,state,cfg,after){
 if(!cfg||!Array.isArray(cfg.projectIds)||cfg.projectIds.some(x=>!/^p[0-9]{5,}$/.test(x)))throw Error('READING_PROJECT_SCOPE');
 var available=new Set(Object.values(state.rows||{}).filter(r=>r.authority==='SOURCE_ONLY'&&r.readbackVerified===true).map(r=>r.projectId));
 var list=reg.projects.filter(p=>p.kind==='creative_project'&&available.has(p.id)&&(cfg.autoApprovedArchiveProjects===true||cfg.projectIds.includes(p.id))).map(p=>p.id).sort();
 return list.find(x=>!after||x>after)||list[0]||null;
}
function build(S,store,env){
 function dig(v){var k=env.digestText(S.canonical(v));if(!hash(k))throw Error('READING_DIGEST');return k;}
 function row(k){var x=store.loadKeys([k]);return x&&x.state.rows[k]||null;}
 function commit(k,v){var h=store.loadHeader(),old=row(k);if(old&&S.canonical(old)===S.canonical(v))return;if(old)throw Error('READING_IMMUTABLE_CONFLICT');if(!h)store.transaction(null,()=>({schema:1,scope:SCOPE,revision:0,rows:{[k]:v},receipts:{}}));else store.transactionKeys(h.state.revision,[k],s=>{s.rows[k]=v;s.revision++;return s;});if(S.canonical(row(k))!==S.canonical(v))throw Error('READING_MANIFEST_READBACK');}
 function latest(projectId){return row(dig([REV,'latest-index',projectId]));}
 function setLatest(project,signature,indexReceipt,guard){
  guard();var k=dig([REV,'latest-index',project.id]),v={projectId:project.id,signature,indexId:indexReceipt.objectId,indexKey:indexReceipt.key,authority:'DERIVED_ONLY'},old=row(k);if(old&&S.canonical(old)===S.canonical(v))return;
  var h=store.loadHeader();store.transactionKeys(h.state.revision,[k],s=>{s.rows[k]=v;s.revision++;return s;});if(S.canonical(row(k))!==S.canonical(v))throw Error('READING_LATEST_INDEX_READBACK');
 }
 function step(project,view){
  if(!env.held()||!env.approved(project,view)||!view.folderId||!view.entries.length)return {status:'READING_POLICY_OR_SOURCE_REQUIRED'};
  var seal=env.policySeal(),signature=dig([REV,project.id,view.folderId,view.entries]),target=null;
  function guard(){if(!env.held()||env.policySeal()!==seal||!env.approved(project,view)||!env.manifestMatches(view))throw Error('READING_AUTHORITY_CHANGED');}
  function destination(){if(!target)target=env.folderFor(project,view,guard);if(!target||!id(target.folderId)||target.folderId===view.folderId||target.projectId!==project.id)throw Error('READING_DESTINATION_INVALID');return target;}
  function save(key,html,sourceId,type,name){
   var b=env.encode(html),sha=env.digestBytes(b);if(!b||!hash(sha)||b.length>4*MAX)throw Error('READING_OUTPUT_LIMIT');
   var folder=destination();guard();var p={key,sha256:sha,bytes:b.length,mime:'text/html'},d=env.preserve(folder,key,b,p,guard,{name});
   if(!d||d.key!==key||d.sha256!==sha||d.bytes!==b.length||d.mime!==p.mime||d.parentId!==folder.folderId||!id(d.objectId)||typeof d.destinationVersion!=='string'||d.ownerOnly!==true||d.readbackVerified!==true)throw Error('READING_DESTINATION_UNVERIFIED');
   env.recordDerived({projectId:project.id,type,sourceId,key,destination:d,authority:'DERIVED_ONLY'});
   var result={projectId:project.id,type,sourceId,key,sha256:sha,bytes:b.length,objectId:d.objectId,folderId:d.parentId,version:d.destinationVersion,authority:'DERIVED_ONLY',readbackVerified:true};
   commit(key,result);return result;
  }
  var outputs={},keys=view.entries.map(r=>dig([REV,'edition',r.identity,r.sha256,r.sourceName,r.kind,r.objectId]));
  // A single pinned bulk load avoids one checkpoint download per entry.
  var state=store.load(),rows=state?state.state.rows:{};
  for(var i=0;i<view.entries.length;i++){
   var r=view.entries[i],k=keys[i],o=rows[k];
   if(o){if(o.type==='unsupported'&&o.sourceId===r.identity&&o.projectId===project.id)continue;if(o.type!=='edition'||o.sourceId!==r.identity||o.projectId!==project.id||o.authority!=='DERIVED_ONLY'||o.readbackVerified!==true)throw Error('READING_EDITION_RECEIPT_INVALID');outputs[r.identity]=o;continue;}
   if(r.bytes>MAX||!(['text/plain','text/markdown','application/json'].includes(r.mime)||r.mime==='application/octet-stream'&&/\.(?:txt|md|markdown|json)$/i.test(r.sourceName)))continue;
   guard();var raw=env.readArchived(r);
   if(!raw||raw.objectId!==r.objectId||raw.version!==r.destinationVersion||raw.parentId!==r.folderId||raw.ownerOnly!==true||raw.identityVerified!==true||!raw.bytes||raw.bytes.length!==r.bytes||env.digestBytes(raw.bytes)!==r.sha256)throw Error('READING_ARCHIVE_READBACK');
   var text=env.decode(raw.bytes);
   if(typeof text!=='string'||text.includes('\u0000')||env.digestBytes(env.encode(text))!==r.sha256){commit(k,{projectId:project.id,type:'unsupported',sourceId:r.identity,key:k,authority:'DERIVED_ONLY',readbackVerified:false});return {status:'READING_ENCODING_REVIEW'};}
   save(k,render(text,r),r.identity,'edition',r.sourceName+'.閱讀版.html');return {status:'READING_EDITION_VERIFIED'};
  }
  var ik=dig([REV,'index',signature,Object.keys(outputs).sort().map(k=>[k,outputs[k].key])]),old=rows[ik];
  if(old){if(old.type!=='index'||old.projectId!==project.id||old.authority!=='DERIVED_ONLY'||old.readbackVerified!==true||!id(old.objectId))throw Error('READING_INDEX_RECEIPT_INVALID');setLatest(project,signature,old,guard);return {status:'READING_INDEX_ALREADY_VERIFIED',indexId:old.objectId};}
  var result=save(ik,index(project,view,outputs),signature,'index','00_作品閱讀索引_'+signature.slice(0,12)+'.html');
  setLatest(project,signature,result,guard);return {status:'READING_INDEX_VERIFIED',indexId:result.objectId};
 }
 return {step,latest};
}
return {render,index,sourceMarkup,manifestView,selectProject,build,REV,SCOPE};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=NovelV5Reading;
