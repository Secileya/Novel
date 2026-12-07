/** V4 candidate module: private metadata inventory and derived native reading documents.
 * No top-level side effects. Requires V3 + the guarded project intake patch.
 * Only enabled via NOVEL_V4_AUX_ENABLED; never modifies an original or publishes catalog data.
 */
var NS_V4_FORMAT = 'reader-20261208-v2';
var NS_V4_PREFIX = 'NOVEL_V4_PRIVATE_';
function nsV4LoadAux_(c,name,initial) {
  var it=c.folder.getFilesByName(NS_V4_PREFIX+name+'.json');
  if(!it.hasNext()) return {file:c.folder.createFile(NS_V4_PREFIX+name+'.json',JSON.stringify(initial),'application/json'),value:initial};
  var f=it.next();if(it.hasNext())throw Error('Duplicate V4 checkpoint '+name);
  var v=JSON.parse(f.getBlob().getDataAsString('UTF-8'));
  if(v.schema!==1)throw Error('Invalid V4 checkpoint; not reset');
  return {file:f,value:v};
}
function nsV4SaveAux_(x) { x.value.updatedAt=new Date().toISOString();var raw=JSON.stringify(x.value);if(nsBytes_(raw).length>8*1024*1024)throw Error('V4 checkpoint requires sharding; existing checkpoint preserved');x.file.setContent(raw); }
function nsV4Get_(url) {return JSON.parse(nsFetch_(url,'get',undefined,true).getContentText());}
function nsV4Post_(url,payload) {return JSON.parse(nsFetch_(url,'post',payload,true).getContentText());}
function nsV4PrivateAncestor_(m,items,controlId) {
  var at=m,seen={},names=[];
  for(var i=0;at&&i<64;i++){
    if(seen[at.id])return {status:'ANCESTRY_UNRESOLVED',names:names};
    seen[at.id]=true;
    if(at.id===controlId || at.appProperties&&at.appProperties.novelDerived==='true' || /^NOVEL_V4_PRIVATE_/.test(at.name||''))
      return {status:'DERIVED_OR_CONTROL',names:names};
    names.push(at.name||'');
    var p=at.parents||[];
    if(p.length===0||p[0]===NS_PI_ROOT)return {status:'ROOT_REACHED',names:names};
    if(p.length!==1 || !items[p[0]])return {status:'ANCESTRY_UNRESOLVED',names:names};
    at=items[p[0]];
  }
  return {status:'ANCESTRY_UNRESOLVED',names:names};
}
function nsV4ProjectHint_(name,c){
  if(!name||!nsPiTitle_(name))return null;
  if(!c.v4AliasTable){
    var projects={};Object.keys(c.git.files).forEach(function(path){var m=/^小說\/([^/]+)\//.exec(path);if(m&&!/^00_/.test(m[1]))projects[m[1]]=true;});
    c.v4AliasTable=NS_PI_ALIASES.filter(function(a){return projects[a[1]];}).concat(Object.keys(projects).map(function(p){return [p,p];}));
  }
  var matches={};c.v4AliasTable.forEach(function(a){if(name.indexOf(a[0])!==0)return;var rest=name.slice(a[0].length);if(!rest||/^[ _｜（(：:\-第×與.]/.test(rest))matches[a[1]]=true;});
  var p=Object.keys(matches);return p.length===1?p[0]:null;
}
function nsV4NewHint_(name) {
  if(!name||!nsPiTitle_(name))return null;
  var m=/^《([^《》]{2,70})》(?:[ _｜：:]*)?(?:創作|小說|世界觀|正文|設定|總帳|企劃|專案)/.exec(name);
  return m?m[1]:null;
}
function nsV4Classify_(m,items,c){
  var anc=nsV4PrivateAncestor_(m,items,c.state.controlFolder);
  if(anc.status==='DERIVED_OR_CONTROL')return {status:anc.status};
  if(m.mimeType===NS.folderMime)return {status:'FOLDER_METADATA'};
  if(c.state.watch[m.id]&&c.state.watch[m.id].path){
    var w=c.state.watch[m.id],g=c.git.files[w.path];
    return {status:g&&w.verified&&!w.dirty&&!w.missing&&!c.state.reversePending[m.id]&&w.baseGit===g.sha&&String(w.version)===String(m.version)?'MAPPED_VERIFIED_VERSION':'MAPPED_RECHECK',path:w.path};
  }
  var exact=c.state.projectIntake&&c.state.projectIntake.ledger&&c.state.projectIntake.ledger[m.id];
  if(exact&&exact.status==='PROJECT_VERIFIED'&&exact.version===String(m.version)&&c.git.files[exact.path]&&c.git.files[exact.path].sha===exact.sha)
    return {status:'PROJECT_SOURCE_VERIFIED',path:exact.path,project:exact.project};
  if(anc.status!=='ROOT_REACHED')return {status:'ANCESTRY_UNRESOLVED'};
  // Historical or private title hints are not proof of a safe publication route.
  if(anc.names.some(function(x){return /(?:備份|歷史|鏡像|分卷|衍生|驗收|核驗|暫存|中轉|私密|私人|密鑰|憑證)/.test(x)||nsSkip_(x);}))
    return {status:'HISTORY_OR_SCOPE_REVIEW'};
  var matches={},proposals={};
  anc.names.forEach(function(x){var p=nsV4ProjectHint_(x,c);if(p)matches[p]=true;var n=nsV4NewHint_(x);if(n)proposals[n]=true;});
  var p=Object.keys(matches),n=Object.keys(proposals);
  if(p.length>1||n.length>1||p.length&&n.length)return {status:'AMBIGUOUS_PROJECT',projects:p,proposals:n};
  if(p.length===1)return {status:'KNOWN_PROJECT_CANDIDATE',project:p[0]};
  if(n.length===1)return {status:'NEW_PROJECT_CANDIDATE',project:n[0]};
  return {status:'UNCLASSIFIED_NOT_EXCLUDED'};
}
function nsV4InventoryTick_(c){
  if(NS.validation)return {status:'ISOLATION_NO_ACCOUNT_SCAN'};
  var x=nsV4LoadAux_(c,'catalog',{schema:1,phase:'LIST',items:{},cursor:null,scanStarted:null}),v=x.value;
  if(v.phase==='COMPLETE'&&Date.now()-Date.parse(v.completedAt)<24*3600000)
    return {status:'PRIVATE_METADATA_SNAPSHOT',completeAt:v.completedAt,counts:v.counts,scope:v.scope};
  if(v.phase==='COMPLETE'){v.phase='LIST';v.items={};v.cursor=null;v.scanStarted=null;delete v.completedAt;delete v.counts;}
  if(v.phase==='LIST'){
    if(!v.scanStarted)v.scanStarted=new Date().toISOString();
    // All nontrashed items visible in user corpus; not shared-drive corpora enumeration.
    var url='https://www.googleapis.com/drive/v3/files?corpora=user&spaces=drive&q='+encodeURIComponent('trashed = false')+'&pageSize=500&fields=nextPageToken,incompleteSearch,files(id,name,mimeType,parents,version,modifiedTime,driveId,appProperties)'+(v.cursor?'&pageToken='+encodeURIComponent(v.cursor):'');
    var page=nsV4Get_(url);if(page.incompleteSearch)throw Error('Drive returned incompleteSearch');
    (page.files||[]).forEach(function(m){v.items[m.id]=m;});
    v.cursor=page.nextPageToken||null;
    if(!v.cursor){v.phase='CLASSIFY';v.after='';v.counts={};}
    nsV4SaveAux_(x);
    return {status:'LIST_CHECKPOINT',listed:Object.keys(v.items).length,more:!!v.cursor};
  }
  if(v.phase!=='CLASSIFY')throw Error('Unknown catalog phase');
  var ids=Object.keys(v.items).sort(),batch=ids.filter(function(id){return id>v.after;}).slice(0,300),used=0;
  for(var i=0;i<batch.length&&Date.now()<c.deadline;i++){
    var id=batch[i],row=nsV4Classify_(v.items[id],v.items,c);
    v.items[id].classification=row;v.counts[row.status]=(v.counts[row.status]||0)+1;v.after=id;used++;
  }
  if(used===batch.length&&batch.length<300){v.phase='COMPLETE';v.completedAt=new Date().toISOString();v.scope='User Drive corpus metadata only; unclassified and shared-drive omissions not certified';}
  nsV4SaveAux_(x);
  return {status:v.phase==='COMPLETE'?'PRIVATE_METADATA_SNAPSHOT':'CLASSIFY_CHECKPOINT',listed:ids.length,counts:v.counts,completeAt:v.completedAt||null};
}
function nsV4DocRows_(d){
  var tabs=d.tabs||[],tab=tabs.length?tabs[0]:null;
  if(tabs.length>1||tab&&tab.childTabs&&tab.childTabs.length)throw Error('MULTI_TAB_REVIEW');
  var body=tab&&tab.documentTab?tab.documentTab.body:d.body;
  if(!body||!body.content)throw Error('DOC_BODY_MISSING');
  var rows=[],rules=[];
  body.content.forEach(function(x){
    if(x.sectionBreak)return;
    if(!x.paragraph)throw Error('COMPLEX_LAYOUT_REVIEW');
    var p=x.paragraph,els=p.elements||[];
    if(els.some(function(e){return !e.textRun&&!e.horizontalRule;}))throw Error('NON_TEXT_ELEMENT_REVIEW');
    els.forEach(function(e){if(e.horizontalRule)rules.push([e.startIndex,e.endIndex]);});
    rows.push({start:x.startIndex,end:x.endIndex,text:els.map(function(e){return e.textRun&&e.textRun.content||'';}).join(''),style:p.paragraphStyle&&p.paragraphStyle.namedStyleType||'NORMAL_TEXT'});
  });
  if(!rows.length)throw Error('EMPTY_DOC');
  return {tabId:tab&&tab.tabProperties&&tab.tabProperties.tabId,rows:rows,rules:rules,text:rows.map(function(x){return x.text;}).join(''),body:body,namedStyles:tab&&tab.documentTab?tab.documentTab.namedStyles:d.namedStyles,documentStyle:tab&&tab.documentTab?tab.documentTab.documentStyle:d.documentStyle};
}
function nsV4IsDialogue_(view){return view.rows.filter(function(x){return /^第\s*[0-9一二三四五六七八九十百千]+\s*輪$/.test(x.text.trim());}).length>=2;}
function nsV4FormatPlan_(view,infer) {
  var b=view.rows,last=b[b.length-1].end,dialogue=nsV4IsDialogue_(view);
  if(last<=2)return [];
  function pt(n){return {magnitude:n,unit:'PT'};}
  function range(s,e){var r={startIndex:s,endIndex:e};if(view.tabId)r.tabId=view.tabId;return r;}
  var ds={documentStyle:{pageSize:{width:pt(468),height:pt(648)},marginTop:pt(40),marginBottom:pt(40),marginLeft:pt(42),marginRight:pt(42)},fields:'pageSize,marginTop,marginBottom,marginLeft,marginRight'};
  if(view.tabId)ds.tabId=view.tabId;
  var req=[{updateDocumentStyle:ds},{updateParagraphStyle:{range:range(1,last-1),paragraphStyle:{lineSpacing:dialogue?135:125,spaceAbove:pt(0),spaceBelow:pt(0),keepWithNext:false},fields:'lineSpacing,spaceAbove,spaceBelow,keepWithNext'}},{updateTextStyle:{range:range(1,last-1),textStyle:{fontSize:pt(12)},fields:'fontSize'}}];
  if(!dialogue)req.push({updateTextStyle:{range:range(1,last-1),textStyle:{weightedFontFamily:{fontFamily:'Arial',weight:400}},fields:'weightedFontFamily'}});
  var inTurn=false;
  b.forEach(function(x,i){
    var t=x.text.trim(),end=Math.min(x.end-1,last-1);
    if(!t){if(x.start<last-1)req.push({updateTextStyle:{range:range(x.start,Math.min(x.end,last-1)),textStyle:{fontSize:pt(5)},fields:'fontSize'}});return;}
    var h=x.style,detected=null;
    if(infer&&h==='NORMAL_TEXT'){
      if(/^第\s*[0-9一二三四五六七八九十百千]+\s*輪$/.test(t)){detected='HEADING_2';inTurn=true;}
      else if(inTurn&&/^(?:你|使用者|User|AI|Assistant|系統／AI 回覆|莉雅)$/.test(t))detected='HEADING_3';
      else if(i===0&&/^第\s*[0-9一二三四五六七八九十百千零〇]+\s*章/.test(t))detected='TITLE';
      else if(/^#{1,4}\s+\S/.test(t))detected=['','HEADING_1','HEADING_2','HEADING_3','HEADING_4'][t.match(/^#+/)[0].length];
      if(detected&&end>x.start){
        req.push({updateParagraphStyle:{range:range(x.start,end),paragraphStyle:{namedStyleType:detected},fields:'namedStyleType'}});h=detected;
      }
    }
    if(!/^(?:TITLE|HEADING_[1-6])$/.test(h)||end<=x.start)return;
    var top=h==='TITLE'||h==='HEADING_1',turn=h==='HEADING_2',size=top?22:turn?18:13;
    req.push({updateParagraphStyle:{range:range(x.start,end),paragraphStyle:{spaceAbove:pt(top?0:turn?18:6),spaceBelow:pt(top?10:turn?6:3),keepWithNext:true,lineSpacing:120},fields:'spaceAbove,spaceBelow,keepWithNext,lineSpacing'}});
    req.push({updateTextStyle:{range:range(x.start,end),textStyle:{fontSize:pt(size)},fields:'fontSize'}});
  });
  return req;
}
function nsV4VerifyStyle_(view){
  var styles={};((view.namedStyles||{}).styles||[]).forEach(function(s){styles[s.namedStyleType]=s;});
  var failures=[],p=0,last=view.rows[view.rows.length-1].end,dialogue=nsV4IsDialogue_(view);
  view.body.content.forEach(function(x){
    if(!x.paragraph)return;
    var row=view.rows[p++],ps=x.paragraph.paragraphStyle||{},h=row.style,blank=!row.text.trim();
    var inherited=styles[h]&&styles[h].textStyle||{};
    var heading=/^(?:TITLE|HEADING_[1-6])$/.test(h);
    var font=blank?5:h==='TITLE'||h==='HEADING_1'?22:h==='HEADING_2'?18:heading?13:12;
    if(!blank&&Math.abs((ps.lineSpacing||0)-(heading?120:dialogue?135:125))>0.1)failures.push('line:'+row.start);
    if(!blank&&heading&&ps.keepWithNext!==true)failures.push('heading:'+row.start);
    (x.paragraph.elements||[]).forEach(function(e){
      var t=e.textRun;if(!t||(!blank&&!t.content.trim())||(blank&&row.start>=last-1))return;
      var size=(t.textStyle&&t.textStyle.fontSize||inherited.fontSize||{}).magnitude;
      if(size!==font)failures.push('font:'+row.start);
      if(!dialogue&&!blank&&(t.textStyle&&t.textStyle.weightedFontFamily||inherited.weightedFontFamily||{}).fontFamily!=='Arial')failures.push('family:'+row.start);
    });
  });
  var page=view.documentStyle&&view.documentStyle.pageSize;
  if(!page||page.width.magnitude!==468||page.height.magnitude!==648)failures.push('page size');
  return {passed:!failures.length,failures:failures.slice(0,20),totalFailures:failures.length,paragraphs:view.rows.length};
}
function nsV4DocFingerprint_(view){return JSON.stringify({text:view.text,rules:view.rules,headings:view.rows.map(function(x){return x.style;})});}
function nsV4ReadDoc_(id){return nsV4Get_('https://docs.googleapis.com/v1/documents/'+encodeURIComponent(id)+'?includeTabsContent=true');}
function nsV4NormText_(t){return t.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n').replace(/\n$/,'');}
function nsV4ReaderSource_(c,path){
  var f=c.state.files[path],w=f&&c.state.watch[f.id],g=c.git.files[path];
  if(!g||!f||!w||f.gitSha!==g.sha||w.baseGit!==g.sha||!w.verified||w.dirty||w.missing||c.state.reversePending[f.id]||c.state.errors['git:'+path])return null;
  if(!/^小說\/(?!00_)[^/]+\/.+\.(?:md|txt)$/i.test(path)||!nsProjectOriginal_(path)||nsSkip_(path))return null;
  return {id:f.id,path:path,sha:g.sha,baseDrive:w.baseDrive,version:String(w.version),project:path.split('/')[1]};
}
function nsV4UniqueFolder_(parent,name){
  var it=parent.getFoldersByName(name),f;
  if(it.hasNext()){f=it.next();if(it.hasNext())throw Error('Duplicate V4 folder');}else f=parent.createFolder(name);
  return f;
}
function nsV4ReaderFolder_(c,project){
  var root=nsV4UniqueFolder_(c.folder,NS_V4_PREFIX+'閱讀版_衍生資料不入庫');
  if(!project)return root;
  if(!/^[^\/\\\u0000-\u001f]+$/.test(project)||project==='.'||project==='..')throw Error('Invalid project name');
  return nsV4UniqueFolder_(root,project);
}
function nsV4PublishReaderIndex_(c,ledger){
  var root=nsV4ReaderFolder_(c,null),lines=['# 閱讀版入口（自動衍生資料，不作原稿）','','僅列已完成文字與樣式讀回驗證的版本；原始文件及 GitHub 正式資料另行保存。',''];
  var groups={};
  Object.keys(ledger).sort().forEach(function(path){var x=ledger[path];if(x.status!=='TEXT_AND_STYLE_VERIFIED'||!x.id)return;
    var current=nsV4ReaderSource_(c,path);
    if(!current||current.sha!==x.sha||current.version!==x.version)return;
    var project=path.split('/')[1];(groups[project]||(groups[project]=[])).push({path:path,x:x,source:current});
  });
  Object.keys(groups).sort().forEach(function(p){lines.push('## '+p,'');groups[p].forEach(function(r){
    var name=r.path.split('/').pop().replace(/[\[\]\r\n]/g,'_');lines.push('- ['+name+'](https://docs.google.com/document/d/'+r.x.id+'/edit)　[來源](https://drive.google.com/open?id='+r.source.id+')');
  });lines.push('');});
  var name='00_閱讀版入口.md',it=root.getFilesByName(name),f;if(it.hasNext()){f=it.next();if(it.hasNext())throw Error('Duplicate generated reading index');f.setContent(lines.join('\n'));}
  else root.createFile(name,lines.join('\n'),'text/plain');
}
function nsV4GetMarker_(id){return nsV4Get_('https://www.googleapis.com/drive/v3/files/'+encodeURIComponent(id)+'?fields=id,parents,trashed,appProperties');}
function nsV4CheckCopy_(id,folder,key){
  var m=nsV4GetMarker_(id);
  if(m.trashed||(m.parents||[]).length!==1||m.parents[0]!==folder||!m.appProperties||m.appProperties.novelDerived!=='true'||m.appProperties.novelReaderKey!==key)throw Error('Generated document identity guard');
}
function nsV4ReaderTick_(c){
  if(NS.validation)return {status:'ISOLATION_NO_PRODUCTION_READER'};
  var x=nsV4LoadAux_(c,'reader',{schema:1,ledger:{},after:'',job:null}),v=x.value;
  if(!v.job){
    if(v.indexError){try{nsV4PublishReaderIndex_(c,v.ledger);delete v.indexError;nsV4SaveAux_(x);return {status:'READER_INDEX_REPAIRED'};}catch(e){return {status:'READER_INDEX_RETRY_REQUIRED',reason:String(e.message).slice(0,300)};}}
    var paths=Object.keys(c.git.files).sort(),ordered=paths.filter(function(p){return p>v.after;}).concat(paths.filter(function(p){return p<=v.after;}));
    var pick=ordered.map(function(p){return nsV4ReaderSource_(c,p);}).find(function(s){
      if(!s)return false;var l=v.ledger[s.path];return !l||l.sha!==s.sha||l.version!==s.version||l.format!==NS_V4_FORMAT||l.status==='RETRY'&&Date.now()>Date.parse(l.retryAfter);
    });
    if(!pick)return {status:'NO_ELIGIBLE_READER_JOB',count:Object.keys(v.ledger).length};
    v.after=pick.path;v.job={source:pick,phase:'PREPARE',offset:0,format:NS_V4_FORMAT};nsV4SaveAux_(x);
  }
  var j=v.job,s=j.source;
  function finish(status,detail){
    v.ledger[s.path]={status:status,detail:detail||null,id:j.id||null,sha:s.sha,version:s.version,format:NS_V4_FORMAT,retryAfter:status==='RETRY'?new Date(Date.now()+60*60000).toISOString():null};
    v.job=null;nsV4SaveAux_(x);if(status==='TEXT_AND_STYLE_VERIFIED'){try{nsV4PublishReaderIndex_(c,v.ledger);delete v.indexError;nsV4SaveAux_(x);}catch(e){v.indexError=String(e.message).slice(0,300);nsV4SaveAux_(x);return {status:'READING_VERIFIED_INDEX_PENDING',path:s.path};}}return {status:status,path:s.path};
  }
  try{
    var now=nsV4ReaderSource_(c,s.path);
    if(!now||now.id!==s.id||now.sha!==s.sha||now.version!==s.version)return finish('RETRY','Source mapping changed; keep any prior reading copy');
    var live=nsMeta_(s.id);if(live.trashed||String(live.version)!==s.version)return finish('RETRY','Source changed');
    if(j.phase==='PREPARE'){
      var r=nsStableRead_(s.id);
      if(r.sha!==s.baseDrive||r.meta.version.toString()!==s.version)return finish('RETRY','Source baseline changed');
      j.native=r.meta.mimeType===NS.docMime;
      if(j.native){var sourceView=nsV4DocRows_(nsV4ReadDoc_(s.id));j.textSha=nsSha_(nsBytes_(nsV4DocFingerprint_(sourceView)));}
      else {
        var raw=nsText_(r.bytes);if(raw.length>180000||raw.indexOf('\uFFFD')>=0||/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(raw))return finish('FORMAT_REVIEW','Too large or non-text controls');
        j.raw=nsV4NormText_(raw);j.textSha=nsSha_(nsBytes_(j.raw));
      }
      j.folder=nsV4ReaderFolder_(c,s.project).getId();j.key=nsSha_(nsBytes_(s.path+'\n'+s.sha+'\n'+s.version+'\n'+NS_V4_FORMAT));
      j.phase='CREATE';nsV4SaveAux_(x);return {status:'READER_PREPARED'};
    }
    if(j.phase==='CREATE'){
      var q="'"+j.folder+"' in parents and trashed = false and appProperties has { key='novelReaderKey' and value='"+j.key+"' }";
      var matches=nsV4Get_('https://www.googleapis.com/drive/v3/files?q='+encodeURIComponent(q)+'&fields=nextPageToken,files(id,appProperties)&pageSize=10');
      if(matches.nextPageToken||(matches.files||[]).length>1)throw Error('Duplicate reading marker');
      var payload={name:'閱讀版｜'+s.project+'｜'+s.path.split('/').pop()+'｜'+s.sha.slice(0,8),parents:[j.folder],appProperties:{novelDerived:'true',novelReaderKey:j.key,sourceId:s.id,sourceBlob:s.sha}};
      var made=(matches.files||[])[0]||nsV4Post_('https://www.googleapis.com/drive/v3/files'+(j.native?'/'+encodeURIComponent(s.id)+'/copy':'')+'?fields=id',j.native?payload:Object.assign(payload,{mimeType:NS.docMime}));
      j.id=made.id;nsV4CheckCopy_(j.id,j.folder,j.key);j.phase=j.native?'PLAN':'INSERT';nsV4SaveAux_(x);return {status:'READER_CREATED'};
    }
    nsV4CheckCopy_(j.id,j.folder,j.key);
    var doc=nsV4ReadDoc_(j.id),view=nsV4DocRows_(doc);
    if(j.phase==='INSERT'){
      if(nsV4NormText_(view.text)===''){
        if(!doc.revisionId)throw Error('Missing revision guard');
        nsV4Post_('https://docs.googleapis.com/v1/documents/'+j.id+':batchUpdate',{writeControl:{requiredRevisionId:doc.revisionId},requests:[{insertText:{location:Object.assign({index:1},view.tabId?{tabId:view.tabId}:{}),text:j.raw}}]});
      }else if(nsSha_(nsBytes_(nsV4NormText_(view.text)))!==j.textSha)throw Error('Nonempty reading copy differs; do not overwrite');
      j.phase='PLAN';nsV4SaveAux_(x);return {status:'READER_TEXT_INSERTED'};
    }
    if(j.phase==='PLAN'){
      if(nsSha_(nsBytes_(j.native?nsV4DocFingerprint_(view):nsV4NormText_(view.text)))!==j.textSha)throw Error('Reader text mismatch before styling');
      j.plan=nsV4FormatPlan_(view,!j.native);j.revision=doc.revisionId;j.phase='STYLE';delete j.raw;nsV4SaveAux_(x);return {status:'READER_PLAN_READY',requests:j.plan.length};
    }
    if(j.phase==='STYLE'){
      if(!doc.revisionId||doc.revisionId!==j.revision)return finish('FORMAT_REVIEW','Reader revision changed; do not overwrite user edit or interrupted batch');
      var batch=j.plan.slice(j.offset,j.offset+150);
      if(batch.length){
        var response=nsV4Post_('https://docs.googleapis.com/v1/documents/'+j.id+':batchUpdate',{writeControl:{requiredRevisionId:j.revision},requests:batch});
        j.offset+=batch.length;j.revision=response.writeControl&&response.writeControl.requiredRevisionId;
        if(!j.revision)throw Error('Missing new revision; preserve copy');
        nsV4SaveAux_(x);return {status:'READER_STYLE_CHECKPOINT',offset:j.offset,total:j.plan.length};
      }
      if(nsSha_(nsBytes_(j.native?nsV4DocFingerprint_(view):nsV4NormText_(view.text)))!==j.textSha)throw Error('Reader text mismatch after styling');
      if(String(nsMeta_(s.id).version)!==s.version)return finish('RETRY','Source changed before final verification');
      var styleCheck=nsV4VerifyStyle_(view);if(!styleCheck.passed)return finish('FORMAT_REVIEW','Style readback mismatch: '+styleCheck.totalFailures);
      return finish('TEXT_AND_STYLE_VERIFIED','Exact native text; raw text only normalizes BOM and line endings. Visual page review separate.');
    }
    throw Error('Unknown reader job phase');
  }catch(e){
    return finish(/(?:MULTI_TAB|COMPLEX_LAYOUT|NON_TEXT_ELEMENT|revision|revisionId|Missing new revision)/i.test(e.message)?'FORMAT_REVIEW':'RETRY',String(e.message).slice(0,300));
  }
}
function nsV4AuxTick_(c){
  if(NS.validation||PropertiesService.getScriptProperties().getProperty('NOVEL_V4_AUX_ENABLED')!=='true')return {status:'V4_AUX_DISABLED'};
  // One short auxiliary operation per run; alternate to avoid starvation.
  if(Date.now()+12000>=c.deadline)return {status:'V4_AUX_BUDGET_DEFERRED'};
  var old=c.deadline,kind=c.state.v4AuxNext==='reading'?'reading':'catalog';c.state.v4AuxNext=kind==='reading'?'catalog':'reading';
  c.deadline=Math.min(old,Date.now()+20000);
  try{return {kind:kind,result:kind==='reading'?nsV4ReaderTick_(c):nsV4InventoryTick_(c)};}
  catch(e){return {kind:kind,status:'RETRY_REQUIRED',reason:String(e.message).slice(0,300)};}
  finally{c.deadline=old;}
}
