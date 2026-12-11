/* Private native Docs projection. Only the preserved, sanitized all-tabs API
 * response is used. No live source mutation, executable source markup, remote
 * images, or claim of page-layout/original native fidelity. */
function createV6NativeReading(){
 const REV="native-reading-html-v1",id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),obj=x=>x&&typeof x==="object"&&!Array.isArray(x),own=(x,k)=>Object.prototype.hasOwnProperty.call(x,k),esc=s=>String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;").replace(/\r/g,"&#13;"),loc=p=>JSON.stringify(p),link=k=>"https://drive.google.com/open?id="+k;
 function render(doc,r,images={}){
  if(!doc||!id(doc.documentId)||!r||doc.documentId!==r.sourceId||!id(r.objectId)||!hex(r.sha256)||!/^[0-9]{1,40}$/.test(r.sourceVersion||"")||typeof r.sourceName!=="string"||!Array.isArray(doc.tabs)||!doc.tabs.length||doc.body||!obj(images))throw Error("V6_NATIVE_READING_INPUT");
  const evidence=v6NativeEvidencePlan(doc,true);
  if(evidence.images.some(x=>x.uri!=="TEMPORARY_URI_OMITTED"))throw Error("V6_NATIVE_READING_UNSANITIZED");
  const imageSet=new Set(evidence.images.map(x=>x.locator));
  if(imageSet.size!==evidence.images.length||Object.keys(images).some(x=>!imageSet.has(x)))throw Error("V6_NATIVE_READING_IMAGE_BINDING");
  const runs=[],seen=new Set(),notes=[],used=new Set(),tabs=[],counts={paragraphs:0,tables:0,cells:0,listItems:0,headings:0,breaks:0,images:0,verifiedImageLinks:0,unresolvedImages:0,footnoteRefs:0},limit=15000;let units=0,blocks=0;
  const step=()=>{if(++blocks>limit)throw Error("V6_NATIVE_READING_BLOCK_LIMIT");};
  function note(kind,p){step();notes.push({kind,locator:loc(p)});return '<span class="notice">〔'+esc(kind)+'；位置 '+esc(loc(p))+'〕</span>';}
  function run(v,p,style={}){
   step();if(typeof v!=="string"||v.length>2*1024*1024||/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(v)||seen.has(loc(p)))throw Error("V6_NATIVE_READING_TEXT");
   units+=v.length;if(units>2*1024*1024)throw Error("V6_NATIVE_READING_TEXT_LIMIT");seen.add(loc(p));runs.push({locator:loc(p),text:v});
   const cls=["native-run"];if(style.bold===true)cls.push("bold");if(style.italic===true)cls.push("italic");if(style.underline===true)cls.push("underline");if(style.strikethrough===true)cls.push("strike");if(style.baselineOffset==="SUPERSCRIPT")cls.push("sup");if(style.baselineOffset==="SUBSCRIPT")cls.push("sub");
   return '<span class="'+cls.join(" ")+'" data-run="'+runs.length+'">'+esc(v)+'</span>';
  }
  function image(t,path,kind){
   counts.images++;const key=loc(path.concat("imageProperties","contentUri")),img=images[key];used.add(key);
   if(!t||!obj(t.imageProperties))return note("未支援嵌入物件",path);
   const alt=[t.title,t.description].filter(x=>typeof x==="string"&&x).join("／"),where=esc(key);
   if(img&&img.status==="PRIVATE_BYTES_RECHECKED"&&id(img.objectId)&&hex(img.sha256)&&v6SharedEvidenceMime("DOCS_IMAGE",img.mime)&&img.signatureVerified===true){
    counts.verifiedImageLinks++;return '<span class="image-ref">〔'+kind+'：'+esc(alt||"未提供替代文字")+'｜<a href="'+link(img.objectId)+'">已核驗私人圖片</a>｜'+where+'〕</span>';
   }
   counts.unresolvedImages++;return '<span class="image-ref">〔'+kind+'：'+esc(alt||"未提供替代文字")+'｜圖片待核：'+esc(img?.status||"NO_VERIFIED_IMAGE_RECEIPT")+'｜'+where+'〕</span>';
  }
  function embedded(d,dp,idv,type,p){
   const map=type==="inline"?"inlineObjects":"positionedObjects",property=type==="inline"?"inlineObjectProperties":"positionedObjectProperties";
   if(typeof idv!=="string"||!obj(d[map])||!own(d[map],idv))return note("缺少"+map+"定義",p);
   const ep=dp.concat(map,idv,property,"embeddedObject"),t=d[map][idv]?.[property]?.embeddedObject;
   return image(t,ep,type==="inline"?"行內圖片":"定位圖片");
  }
  function content(arr,p,d,dp,depth){
   if(!Array.isArray(arr)||depth>40)throw Error("V6_NATIVE_READING_CONTENT");
   let out="";
   for(let i=0;i<arr.length;i++){
    step();const x=arr[i],q=p.concat(String(i));if(!obj(x))throw Error("V6_NATIVE_READING_ELEMENT");
    const keys=Object.keys(x).filter(k=>!["startIndex","endIndex"].includes(k));
    if(keys.length!==1){out+=note("未解析結構元素",q);continue;}
    if(x.paragraph){
     counts.paragraphs++;const t=x.paragraph,pp=q.concat("paragraph"),st=t.paragraphStyle||{},named=st.namedStyleType||"NORMAL_TEXT",h=/^HEADING_([1-6])$/.exec(named),tag=h?"h"+h[1]:named==="TITLE"?"h1":"div",classes=["paragraph"];
     if(h||named==="TITLE"||named==="SUBTITLE"){counts.headings++;classes.push("heading");}
     if(st.alignment==="CENTER")classes.push("center");else if(st.alignment==="END")classes.push("end");
     if(!Array.isArray(t.elements))throw Error("V6_NATIVE_READING_PARAGRAPH");
     let inner="";
     for(let j=0;j<t.elements.length;j++){
      const e=t.elements[j],ep=pp.concat("elements",String(j));if(!obj(e))throw Error("V6_NATIVE_READING_PARAGRAPH_ELEMENT");
      const k=Object.keys(e).filter(k=>!["startIndex","endIndex"].includes(k));
      if(k.length!==1){inner+=note("未解析段落元素",ep);continue;}
      if(e.textRun)inner+=run(e.textRun.content,ep.concat("textRun","content"),e.textRun.textStyle||{});
      else if(e.inlineObjectElement)inner+=embedded(d,dp,e.inlineObjectElement.inlineObjectId,"inline",ep);
      else if(e.horizontalRule){counts.breaks++;inner+='<span class="rule" role="separator"></span>';}
      else if(e.pageBreak||e.columnBreak){counts.breaks++;inner+='<span class="break">'+(e.pageBreak?"〔換頁〕":"〔換欄〕")+'</span>';}
      else if(e.footnoteReference){counts.footnoteRefs++;inner+='<sup>〔註腳 '+esc(e.footnoteReference.footnoteNumber||e.footnoteReference.footnoteId||"未識別")+'〕</sup>';}
      else inner+=note("未支援："+k[0],ep.concat(k[0]));
     }
     const bullet=st.bullet;
     if(bullet){
      counts.listItems++;classes.push("list-item");
      const level=Number.isSafeInteger(bullet.nestingLevel)&&bullet.nestingLevel>=0&&bullet.nestingLevel<=8?bullet.nestingLevel:0,lst=d.lists?.[bullet.listId]?.listProperties?.nestingLevels?.[level],glyph=lst?.glyphSymbol;
      // Native numbering can depend on preceding lists, startNumber, formats.
      // Do not invent a numbered sequence when it has not been resolved.
      const label=typeof glyph==="string"&&glyph.length<=16?glyph:"〔清單項〕";
      inner='<span class="list-label">'+esc(label)+'</span>'+inner;
      classes.push("indent-"+level);
      if(!lst||lst.glyphType&&lst.glyphType!=="GLYPH_TYPE_UNSPECIFIED")inner+=note("清單原生編號／樣式待核",pp.concat("paragraphStyle","bullet"));
     }
     out+="<"+tag+' class="'+classes.join(" ")+'">'+inner+"</"+tag+">";
     if(t.positionedObjectIds!==undefined){if(!Array.isArray(t.positionedObjectIds))throw Error("V6_NATIVE_READING_POSITIONED");for(const k of t.positionedObjectIds)out+=embedded(d,dp,k,"positioned",pp.concat("positionedObjectIds"));}
    }else if(x.table){
     counts.tables++;const rows=x.table.tableRows;if(!Array.isArray(rows))throw Error("V6_NATIVE_READING_TABLE");
     out+='<div class="table-wrap"><table><tbody>';
     for(let j=0;j<rows.length;j++){
      const cells=rows[j]?.tableCells;if(!Array.isArray(cells))throw Error("V6_NATIVE_READING_CELLS");out+="<tr>";
      for(let k=0;k<cells.length;k++){counts.cells++;const c=cells[k],cs=c.tableCellStyle||{},span=(v,n)=>Number.isSafeInteger(v)&&v>1&&v<=1000?' '+n+'="'+v+'"':"",cp=q.concat("table","tableRows",String(j),"tableCells",String(k),"content");out+="<td"+span(cs.rowSpan,"rowspan")+span(cs.columnSpan,"colspan")+">"+content(c.content,cp,d,dp,depth+1)+"</td>";}
      out+="</tr>";
     }out+="</tbody></table></div>";
    }else if(x.tableOfContents)out+='<section class="toc"><h3>〔原生目錄〕</h3>'+content(x.tableOfContents.content,q.concat("tableOfContents","content"),d,dp,depth+1)+"</section>";
    else if(x.sectionBreak){counts.breaks++;out+='<div class="break">〔區段分隔〕</div>';}
    else out+=note("未支援："+keys[0],q.concat(keys[0]));
   }return out;
  }
  function tab(t,p,depth){
   if(depth>32||tabs.length>=128||!obj(t)||!obj(t.documentTab)||!obj(t.tabProperties)||!v6NativeDocsTabId(t.tabProperties.tabId)||tabs.some(x=>x.tabId===t.tabProperties.tabId))throw Error("V6_NATIVE_READING_TAB");
   const title=typeof t.tabProperties.title==="string"?t.tabProperties.title:"未命名分頁",anchor="tab-"+(tabs.length+1),d=t.documentTab,dp=p.concat("documentTab");
   tabs.push({tabId:t.tabProperties.tabId,title,anchor,depth});let out='<section class="tab" id="'+anchor+'"><h2>'+esc(title)+'</h2>';
   if(!d.body||!Array.isArray(d.body.content))throw Error("V6_NATIVE_READING_TAB_BODY");
   for(const kind of ["headers","body","footers","footnotes"]){
    if(kind==="body"){out+=content(d.body.content,dp.concat("body","content"),d,dp,0);continue;}
    if(d[kind]===undefined)continue;if(!obj(d[kind]))throw Error("V6_NATIVE_READING_SEGMENTS");
    for(const k of Object.keys(d[kind]).sort()){out+='<section class="segment"><h3>'+({headers:"頁首",footers:"頁尾",footnotes:"註腳"})[kind]+" "+esc(k)+'</h3>'+content(d[kind][k].content,dp.concat(kind,k,"content"),d,dp,0)+"</section>";}
   }
   for(const k of Object.keys(d.inlineObjects||{}).sort()){const ep=dp.concat("inlineObjects",k,"inlineObjectProperties","embeddedObject");if(!used.has(loc(ep.concat("imageProperties","contentUri"))))out+='<div class="segment">'+embedded(d,dp,k,"inline",ep)+'</div>';}
   for(const k of Object.keys(d.positionedObjects||{}).sort()){const ep=dp.concat("positionedObjects",k,"positionedObjectProperties","embeddedObject");if(!used.has(loc(ep.concat("imageProperties","contentUri"))))out+='<div class="segment">'+embedded(d,dp,k,"positioned",ep)+'</div>';}
   out+="</section>";if(t.childTabs!==undefined){if(!Array.isArray(t.childTabs))throw Error("V6_NATIVE_READING_CHILD_TABS");for(let i=0;i<t.childTabs.length;i++)out+=tab(t.childTabs[i],p.concat("childTabs",String(i)),depth+1);}return out;
  }
  let body="";for(let i=0;i<doc.tabs.length;i++)body+=tab(doc.tabs[i],["tabs",String(i)],0);
  // Independent walk: every API textRun.content, even in a future/unknown
  // structural field, must be projected exactly or explicitly retained here.
  // Do not drop text in unsupported elements. Canonical object order is stable.
  const all=new Map();let scanned=0;
  function scan(x,p,depth){if(++scanned>500000||depth>100)throw Error("V6_NATIVE_READING_SCAN");if(!x||typeof x!=="object")return;if(Array.isArray(x)){x.forEach((z,i)=>scan(z,p.concat(String(i)),depth+1));return;}for(const k of Object.keys(x).sort()){const z=x[k],q=p.concat(k);if(k==="textRun"&&obj(z)&&typeof z.content==="string")all.set(loc(q.concat("content")),z.content);scan(z,q,depth+1);}}
  scan(doc,[],0);
  let fallback=0;for(const [k,v] of all)if(!seen.has(k)){fallback++;body+='<section class="segment">'+note("未支援結構中的原文",JSON.parse(k))+run(v,JSON.parse(k))+'</section>';}
  if(all.size!==runs.length||runs.some(x=>all.get(x.locator)!==x.text))throw Error("V6_NATIVE_READING_RUN_COVERAGE");
  // Any image in the sanitized manifest not mapped to a known object must
  // still be explicitly listed; never fetch a source URI.
  for(const k of imageSet)if(!used.has(k))body+='<section class="segment">'+note("未定位圖片",JSON.parse(k))+'</section>';
  const allNotes=[...notes,...evidence.unresolved],nav=tabs.map(t=>'<a href="#'+t.anchor+'">'+esc("　".repeat(Math.min(8,t.depth))+t.title)+'</a>').join(""),style=':root{color-scheme:light dark}body{font:17px/1.8 "Noto Sans CJK TC","Microsoft JhengHei",sans-serif;max-width:52rem;margin:2rem auto;padding:0 1rem;overflow-wrap:anywhere}header,nav,.segment{border-bottom:1px solid #8886;padding:.6rem 0}nav a{display:block}h1,h2,h3,h4,h5,h6{line-height:1.4}.tab{margin:1.5rem 0}.paragraph{white-space:pre-wrap;min-height:1.2em;margin:.35em 0}.native-run{white-space:pre-wrap}.bold{font-weight:700}.italic{font-style:italic}.underline{text-decoration:underline}.strike{text-decoration:line-through}.sup{vertical-align:super;font-size:.8em}.sub{vertical-align:sub;font-size:.8em}.center{text-align:center}.end{text-align:end}.table-wrap{overflow:auto;margin:1em 0}table{border-collapse:collapse;width:100%}td{border:1px solid #8889;padding:.5em;vertical-align:top;min-width:4em}.notice,.image-ref,.break{display:inline-block;font-size:.85em;color:inherit;border:1px dashed #8888;padding:.15em .35em}.rule{display:block;border-top:1px solid #888;margin:.65em 0}.list-label{margin-right:.45em}.segment{margin:1em 0}'+Array.from({length:9},(_,i)=>'.indent-'+i+'{padding-inline-start:'+(i*1.3+1)+'em}').join("");
  const html='<!doctype html><html lang="zh-Hant"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src &#39;none&#39;; style-src &#39;unsafe-inline&#39;; base-uri &#39;none&#39;; form-action &#39;none&#39;"><title>'+esc(r.sourceName)+'</title><style>'+style+'</style></head><body><header><h1>'+esc(r.sourceName)+'</h1><p>私人衍生閱讀版（保存版本 '+esc(r.sourceVersion)+'）｜<a href="'+link(r.objectId)+'">原生結構證據</a>｜SHA256 '+r.sha256+'。非原生逐頁複製；圖片連結、原生編號、特殊元素與建議模式另核。</p></header><nav>'+nav+'</nav><main>'+body+'</main><section><h2>未完整呈現的結構／原生元素</h2><p>'+allNotes.length+' 項；保留於原生結構證據。</p><ul>'+allNotes.map(x=>'<li>'+esc(x.kind)+'：'+esc(x.locator)+'</li>').join("")+'</ul></section></body></html>';
  if(html.length>8*1024*1024)throw Error("V6_NATIVE_READING_HTML_LIMIT");
  const audit=verify(html,runs);return {revision:REV,html,tabs:tabs.map(({tabId,anchor,depth})=>({tabId,anchor,depth})),counts,sourceTextRuns:runs.length,sourceUnits:units,unsupportedTextRuns:fallback,unresolvedElements:allNotes.length,manifestImages:imageSet.size,staticAudit:audit,authority:"DERIVED_ONLY",renderVerified:false,nativeLayoutVerified:false,attachmentsVerified:false};
 }
 function verify(html,runs){
  const decode=s=>s.replace(/&(amp|lt|gt|quot|#39|#13);/g,(_,k)=>({amp:"&",lt:"<",gt:">",quot:'"', "#39":"'", "#13":"\r"})[k]),matches=[...html.matchAll(/<span class="native-run(?: [a-z]+)*" data-run="([0-9]+)">([^<]*)<\/span>/g)];
  if(matches.length!==runs.length||matches.some((m,i)=>Number(m[1])!==i+1||decode(m[2])!==runs[i].text))throw Error("V6_NATIVE_READING_TEXT_READBACK");
  return {exactApiTextRuns:true,textRuns:runs.length,sourceUnits:runs.reduce((n,x)=>n+x.text.length,0),renderVerified:false};
 }
 return {REV,render,verify};
}

/* Read the exact sealed preservation receipt and bytes; the adapter does not
 * trust caller-supplied HTML, JSON, URLs, object IDs or hashes. */
function v6NativeReadingEvidenceView(S,io,b,job,kind){
 const same=(x,y)=>S.canonical(x)===S.canonical(y),hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),shared=kind==="SHARED",owner=kind==="OWNER";
 if(!shared&&!owner||!b||b.scope!=="PRIVATE_ISOLATED"||b.approved!==true||!job||!v6SharedFileId(job.sourceId)||!/^[0-9]{1,40}$/.test(job.sourceVersion)||!io.current()||!io.checkBinding(b))throw Error("V6_NATIVE_READING_EVIDENCE_BINDING");
 const scope=shared?"v6_shared_preservation":"v6_native_evidence",ptr=io.head(scope),seal=io.head(scope+"_binding"),expected=io.digestText(S.canonical({writerId:b.writerId,rootId:b.rootId,folderId:b.folderId,journalFolderId:b.journalFolderId}));
 if(!ptr&&!seal)return null;if(!ptr||!seal||seal.digest!==expected)throw Error("V6_NATIVE_READING_EVIDENCE_SEAL");
 const store=S.build(io,scope),h=store.loadHeader();if(!h||!same(h.ptr,ptr)||h.state.binding!==expected)throw Error("V6_NATIVE_READING_EVIDENCE_POINTER");
 const stable=()=>io.current()&&io.checkBinding(b)&&same(io.head(scope),ptr)&&same(io.head(scope+"_binding"),seal),m=shared?v6SharedPreservationApprovalIdentity(job):null;
 function read(type,item=""){
  if(!stable())throw Error("V6_NATIVE_READING_EVIDENCE_CHANGED");
  const rep="DOCS_"+type,k=shared?v6SharedEvidenceKey(S,io.digestText,b,{...job,representation:rep,item}):v6NativeEvidenceKey(io.digestText,b,job.sourceId,job.sourceVersion,type,item),load=store.loadKeys([k]);
  if(!load||!same(load.ptr,ptr)||load.state.revision!==h.state.revision)throw Error("V6_NATIVE_READING_EVIDENCE_POINTER");
  const r=load.state.rows[k];if(!r)return {status:"MISSING_RECEIPT"};
  if(r.key!==k||r.sourceId!==job.sourceId||r.sourceVersion!==job.sourceVersion||r.item!==item||!v6SharedFileId(r.objectId)||[job.sourceId,b.rootId,b.folderId,b.journalFolderId].includes(r.objectId)||!hex(r.sha256)||!Number.isSafeInteger(r.bytes)||r.bytes<1||r.bytes>8*1024*1024||!r.summary)throw Error("V6_NATIVE_READING_EVIDENCE_ROW");
  if(shared?(!v6SharedEvidenceRecordValid(S,b,r)||!same(r.sourceIdentity,m)||r.sourceScope!==job.sourceScope||r.representation!==rep):(r.kind!==type||r.name!=="V6_EVIDENCE_"+k||!["WRITE_INTENT","VERIFIED"].includes(r.phase)||!v6SharedEvidenceMime(rep,r.mime)))throw Error("V6_NATIVE_READING_EVIDENCE_ROW");
  if(shared?r.status!=="PRIVATE_VERIFIED":r.phase!=="VERIFIED")return {status:"WRITE_INTENT_ONLY"};
  const version=shared?r.destinationVersion:r.copyVersion;
  if(!/^[0-9]{1,40}$/.test(version))throw Error("V6_NATIVE_READING_EVIDENCE_VERSION");
  const exact=t=>t&&t.id===r.objectId&&t.name===r.name&&t.mime===r.mime&&t.version===version&&t.ownedByMe===true&&t.shared===false&&t.trashed===false&&!t.driveId&&same(t.parents,[b.folderId])&&t.appProperties?.novelV6Writer===b.writerId&&t.appProperties?.novelV6Intent===k;
  if(!exact(io.meta(r.objectId,true))||io.ownerOnly(r.objectId)!==true)return {status:"LOCATION_OR_PERMISSION_REVIEW"};
  const x=io.readPrivate(r.objectId,b);
  if(!x||!exact(x.meta)||!x.bytes||x.bytes.length!==r.bytes||io.digestBytes(x.bytes)!==r.sha256||!exact(io.meta(r.objectId,true))||io.ownerOnly(r.objectId)!==true)return {status:"BYTES_OR_VERSION_REVIEW"};
  if(!stable())throw Error("V6_NATIVE_READING_EVIDENCE_CHANGED");
  return {status:"PRIVATE_BYTES_RECHECKED",receipt:r,version,bytes:x.bytes};
 }
 const x=read("STRUCTURE");if(x.status!=="PRIVATE_BYTES_RECHECKED")return {status:x.status};
 const doc=JSON.parse(v6StrictUtf8(x.bytes)),plan=v6NativeEvidencePlan(doc,true),proof=shared?v6NativeCopyCandidateStructure(m,doc,io.digestText):inspectV6NativeDocument(doc,io.digestText),s=x.receipt.summary;
 if(doc.documentId!==job.sourceId||proof.sha256!==s.structureSha256||!same(plan.images.map(z=>z.locator),s.imageLocators)||!same(plan.unresolved,s.unresolved)||plan.images.some(z=>z.uri!=="TEMPORARY_URI_OMITTED")||shared&&proof.tabs!==s.apiTabs)throw Error("V6_NATIVE_READING_MANIFEST");
 const images=Object.create(null),refs=[];let checked=0,total=0;
 for(const z of plan.images){
  if(job.captureImages!==true){images[z.locator]={status:"IMAGE_CAPTURE_NOT_APPROVED"};continue;}
  if(checked>=8||total>=4*1024*1024){images[z.locator]={status:"IMAGE_READBACK_BUDGET_PENDING"};continue;}
  checked++;const q=read("IMAGE",z.locator);if(q.status!=="PRIVATE_BYTES_RECHECKED"){images[z.locator]={status:q.status};continue;}
  total+=q.bytes.length;const r=q.receipt;
  if(r.summary.structureSha256!==s.structureSha256||r.summary.locator!==z.locator||v6ImageSignature(q.bytes,r.mime)!==true){images[z.locator]={status:"IMAGE_STRUCTURE_OR_SIGNATURE_REVIEW"};continue;}
  images[z.locator]={status:q.status,objectId:r.objectId,sha256:r.sha256,mime:r.mime,signatureVerified:true};refs.push({key:r.key,objectId:r.objectId,version:q.version,sha256:r.sha256});
 }
 if(!stable())throw Error("V6_NATIVE_READING_EVIDENCE_CHANGED");
 const receipt=x.receipt,sourceName=shared?m.name:typeof doc.title==="string"?doc.title:job.sourceId;
 return {status:"NATIVE_READING_EVIDENCE_RECHECKED",doc,images,source:{sourceId:job.sourceId,sourceVersion:job.sourceVersion,sourceName,objectId:receipt.objectId,sha256:receipt.sha256,key:receipt.key,version:x.version},refs,stable,kind,sourceCurrentVerified:false};
}

/* Explicit historical review, not a publication grant or a live source claim.
 * The caller must supply the existing fixed private control, never raw JSON. */
function v6SharedNativeReadingPreview(S,io,b,table,job){
 if(!v6SharedPreservationJobs(S,table).some(j=>S.canonical(j)===S.canonical(job))||job.representation!=="DOCS_EVIDENCE_BUNDLE")throw Error("V6_NATIVE_READING_APPROVAL");
 const v=v6NativeReadingEvidenceView(S,io,b,job,"SHARED");
 if(!v||v.status!=="NATIVE_READING_EVIDENCE_RECHECKED")return {status:v?.status||"EVIDENCE_NOT_INITIALIZED",overall:"PARTIAL",authority:"DERIVED_ONLY",persisted:false,renderVerified:false};
 const r=createV6NativeReading().render(v.doc,v.source,v.images);
 if(!v.stable())throw Error("V6_NATIVE_READING_EVIDENCE_CHANGED");
 return {status:"NATIVE_READING_PRIVATE_CANDIDATE",overall:"PARTIAL",authority:"DERIVED_ONLY",source:v.source,evidenceRefs:v.refs,rendered:r,persisted:false,publicAuthorized:false,currentSourceVerified:false,renderVerified:false};
}

function testV6NativeReading(){
 const R=createV6NativeReading(),out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},fail=f=>{try{f();return false}catch(e){return true}},p=t=>({paragraph:{elements:[{textRun:{content:t}}]}}),source={sourceId:"src",sourceVersion:"7",objectId:"proof",sha256:"a".repeat(64),sourceName:"<測試>"},image={inlineObjectProperties:{embeddedObject:{title:"圖<script>",imageProperties:{contentUri:"TEMPORARY_URI_OMITTED"}}}},doc={documentId:"src",tabs:[{tabProperties:{tabId:"t.0",title:"主頁"},documentTab:{body:{content:[{paragraph:{paragraphStyle:{namedStyleType:"HEADING_2"},elements:[{textRun:{content:"章節\n",textStyle:{bold:true}}}]}},p("原文 & <script> 😀\r\n"),{paragraph:{paragraphStyle:{bullet:{listId:"l",nestingLevel:1}},elements:[{textRun:{content:"清單\n",textStyle:{italic:true}}}]}},{table:{tableRows:[{tableCells:[{tableCellStyle:{columnSpan:2},content:[p("表格內文\n")]}]}]}},{paragraph:{elements:[{inlineObjectElement:{inlineObjectId:"i"}},{footnoteReference:{footnoteId:"f",footnoteNumber:"1"}},{pageBreak:{}},{equation:{}},{textRun:{content:"末句\n"}}]}},{tableOfContents:{content:[p("目錄文字\n")]}},{future:{content:[p("未知結構也有原文\n")]}}]},headers:{h:{content:[p("頁首\n")]}},footers:{f:{content:[p("頁尾\n")]}},footnotes:{f:{content:[p("註腳全文\n")]}},lists:{l:{listProperties:{nestingLevels:[{}, {glyphSymbol:"•"}]}}},inlineObjects:{i:image}},childTabs:[{tabProperties:{tabId:"t.abc123",title:"子頁"},documentTab:{body:{content:[p("子頁內容\n")]}}}]}]};
 const locator=v6NativeEvidencePlan(doc,true).images[0].locator,img={[locator]:{status:"PRIVATE_BYTES_RECHECKED",objectId:"img",sha256:"b".repeat(64),mime:"image/png",signatureVerified:true}},x=R.render(doc,source,img);
 ok("all nested tabs plus navigation",x.tabs.length===2&&x.html.includes('href="#tab-2"')&&x.html.includes("子頁內容"));
 ok("headings bold and escaped exact text runs",x.counts.headings===1&&x.html.includes('<h2 class="paragraph heading">')&&x.html.includes("native-run bold")&&x.html.includes("&lt;script&gt;")&&!x.html.includes("<script>"));
 ok("actual table semantic markup and merged cell",x.counts.tables===1&&x.counts.cells===1&&x.html.includes('<td colspan="2">')&&x.html.includes("表格內文"));
 ok("list nesting with real bullet, no guessed numbering",x.counts.listItems===1&&x.html.includes("indent-1")&&x.html.includes("•"));
 ok("headers footers footnotes and original toc preserved",["頁首","頁尾","註腳全文","目錄文字"].every(t=>x.html.includes(t))&&x.counts.footnoteRefs===1);
 ok("unsupported future text run kept once",x.unsupportedTextRuns===1&&x.html.split("未知結構也有原文").length===2&&x.unresolvedElements>=2);
 ok("all original API text runs verified",x.sourceTextRuns===11&&x.staticAudit.exactApiTextRuns&&x.staticAudit.sourceUnits===x.sourceUnits&&!x.renderVerified);
 ok("private verified image reference only",x.counts.verifiedImageLinks===1&&x.html.includes("https://drive.google.com/open?id=img")&&!x.html.includes("TEMPORARY_URI_OMITTED")&&!x.html.includes("<img"));
 const missing=R.render(doc,source);ok("missing image explicit, no link or claimed attachment proof",missing.counts.unresolvedImages===1&&missing.html.includes("NO_VERIFIED_IMAGE_RECEIPT")&&!missing.attachmentsVerified);
 ok("unrelated image locator rejected",fail(()=>R.render(doc,source,{"unrelated":img[locator]})));
 ok("unsanitized capability URL rejected",fail(()=>R.render(JSON.parse(JSON.stringify(doc).replace("TEMPORARY_URI_OMITTED","https://lh3.googleusercontent.com/private")),source)));
 ok("source ID mismatch rejected",fail(()=>R.render(doc,{...source,sourceId:"other"})));
 ok("text corruption detected by static run verifier",fail(()=>R.verify('<span class="native-run" data-run="1">改寫</span>',[{text:"原文"}])));
 ok("duplicate or reordered text run markers rejected",fail(()=>R.verify('<span class="native-run" data-run="2">甲</span>',[{text:"甲"}])));
 ok("legacy body only rejected instead of claiming all tabs",fail(()=>R.render({documentId:"src",body:{content:[p("原文")]}},source)));
 ok("known unsupported special elements visible",x.html.includes("未支援：equation")&&x.html.includes("〔換頁〕"));
 ok("unsafe target identifier cannot become link",R.render(doc,source,{[locator]:{...img[locator],objectId:'img" onclick="x'}}).counts.verifiedImageLinks===0);
 ok("duplicate tab IDs denied",fail(()=>R.render({...doc,tabs:[doc.tabs[0],doc.tabs[0]]},source)));
 return out;
}

function testV6NativeReadingEvidence(S){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},fail=f=>{try{f();return false}catch(e){return true}},clone=x=>JSON.parse(JSON.stringify(x)),digest=s=>{let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);},hash=b=>digest(JSON.stringify(Array.from(b))),encode=s=>{const a=[];for(const c of s){const n=c.codePointAt(0);if(n<128)a.push(n);else if(n<2048)a.push(192|n>>6,128|n&63);else if(n<65536)a.push(224|n>>12,128|n>>6&63,128|n&63);else a.push(240|n>>18,128|n>>12&63,128|n>>6&63,128|n&63);}return a;};
 const b={writerId:"writer",rootId:"root",folderId:"private",journalFolderId:"journal",scope:"PRIVATE_ISOLATED",approved:true,maxBytes:8*1024*1024,allowInitialize:true},job={sourceId:"source",sourceVersion:"7",sourceName:"測試",sourceMime:"application/vnd.google-apps.document",sourceParents:[],sourceDriveId:null,sourceScope:"v6_shared_visible",representation:"DOCS_EVIDENCE_BUNDLE",privateApproved:true,publicPlacementRequested:false,captureImages:true,captureRevisionExports:false},table={schema:1,ownerApproved:true,authority:"SHARED_PRIVATE_PRESERVATION_ONLY",revision:1,digest:"a".repeat(64),jobs:[job]},m=v6SharedPreservationApprovalIdentity(job);
 const doc={documentId:"source",revisionId:"r1",title:"測試",tabs:[{tabProperties:{tabId:"t.0",title:"主頁"},documentTab:{body:{content:[{paragraph:{elements:[{textRun:{content:"完整原文\n"}},{inlineObjectElement:{inlineObjectId:"i"}}]}}]},inlineObjects:{i:{inlineObjectProperties:{embeddedObject:{imageProperties:{contentUri:"https://lh3.googleusercontent.com/capability"}}}}}}}]};
 const plan=v6NativeEvidencePlan(doc,true),locator=plan.images[0].locator;
 function fixture(kind){
  const heads=new Map(),objects=new Map(),dest=new Map();let seq=0;const f={dest,current:true,owner:true,reads:0};
  const storage={digest,lock:fn=>fn(),head:k=>heads.get(k)||null,setHead:(k,v)=>heads.set(k,clone(v)),put:(s,v)=>{const k="j"+(++seq);objects.set(k,clone(v));return k;},get:k=>objects.get(k)};
  f.io={...storage,digestText:digest,digestBytes:hash,current:()=>f.current,checkBinding:()=>true,meta:k=>dest.has(k)?clone(dest.get(k).meta):null,ownerOnly:()=>f.owner,readPrivate:k=>{f.reads++;return dest.has(k)?clone(dest.get(k)):null;}};
  const shared=kind==="SHARED",journal=shared?buildV6TransferJournal(S,storage,b,"v6_shared_preservation"):buildV6NativeEvidenceJournal(S,storage,b),proof=shared?v6NativeCopyCandidateStructure(m,doc,digest):inspectV6NativeDocument(doc,digest);
  f.add=(type,item,bytes,mime,summary,verified=true)=>{
   const rep="DOCS_"+type,key=shared?v6SharedEvidenceKey(S,digest,b,{...job,representation:rep,item}):v6NativeEvidenceKey(digest,b,job.sourceId,job.sourceVersion,type,item),objectId="obj"+(++seq),ext=v6SharedEvidenceExt(mime),base={key,sourceId:job.sourceId,sourceVersion:job.sourceVersion,item,objectId,mime,bytes:bytes.length,sha256:hash(bytes),summary},row=shared?{...base,sourceIdentity:m,sourceScope:job.sourceScope,representation:rep,authority:"SHARED_PRIVATE_PRESERVATION_ONLY",path:"PRIVATE_SHARED/source/7/EVIDENCE/"+rep+"_"+key+"."+ext,name:"V6_SHARED_EVIDENCE_"+key+"."+ext,status:"WRITE_INTENT"}:{...base,kind:type,name:"V6_EVIDENCE_"+key,phase:"WRITE_INTENT"};
   journal.lock(()=>{journal.put(key,row);if(verified)journal.put(key,shared?{...row,status:"PRIVATE_VERIFIED",destinationVersion:"1"}:{...row,phase:"VERIFIED",copyVersion:"1"});});
   dest.set(objectId,{meta:{id:objectId,name:row.name,mime,version:"1",ownedByMe:true,shared:false,trashed:false,parents:[b.folderId],appProperties:{novelV6Writer:b.writerId,novelV6Intent:key}},bytes});return objectId;
  };
  f.structure=()=>f.add("STRUCTURE","",encode(S.canonical(plan.sanitized)),"application/json",{structureSha256:proof.sha256,docsRevision:"r1",apiTabs:proof.tabs,imageLocators:[locator],unresolved:plan.unresolved});
  f.image=(summary={},verified=true)=>f.add("IMAGE",locator,[137,80,78,71,13,10,26,10],"image/png",{structureSha256:proof.sha256,locator,...summary},verified);
  f.view=(j=job)=>v6NativeReadingEvidenceView(S,f.io,b,j,kind);
  f.preview=(j=job,t=table)=>v6SharedNativeReadingPreview(S,f.io,b,t,j);
  return f;
 }
 ok("real Google Docs tab identifier accepted by both original and shared evidence paths",v6NativeDocsTabId("t.0")&&v6NativeCopyCandidateStructure(m,doc,digest).tabs===1&&inspectV6NativeDocument(doc,digest).tabs===1);
 ok("tab identifier remains a separate constrained domain",!v6NativeDocsTabId("bad/identifier")&&!v6SharedFileId("t.0"));
 let f=fixture("SHARED");ok("missing journal no native reading",f.preview().status==="EVIDENCE_NOT_INITIALIZED");
 f.structureId=f.structure();let r=f.preview();ok("real sealed structure bytes feed reader; absent image visibly pending",r.status==="NATIVE_READING_PRIVATE_CANDIDATE"&&r.rendered.counts.unresolvedImages===1&&r.rendered.staticAudit.exactApiTextRuns&&r.source.version==="1"&&!r.persisted&&!r.currentSourceVerified);
 f.imageId=f.image();r=f.preview();ok("same version verified attachment produces private evidence link",r.rendered.counts.verifiedImageLinks===1&&r.evidenceRefs[0].objectId===f.imageId&&r.rendered.html.includes("完整原文"));
 ok("link comes only from verified child object; no source URL",!r.rendered.html.includes("googleusercontent.com")&&r.rendered.html.includes("id="+f.imageId));
 ok("unapproved bundle version rejected before reading",fail(()=>f.preview({...job,sourceVersion:"8"})));
 const old=f.view();f.current=false;ok("approval revocation invalidates captured pin",!old.stable()&&fail(()=>f.preview()));f.current=true;
 f.dest.get(f.imageId).meta.version="2";r=f.preview();ok("human modification to image removes usable link",r.rendered.counts.verifiedImageLinks===0&&r.rendered.html.includes("LOCATION_OR_PERMISSION_REVIEW"));
 f.dest.get(f.imageId).meta.version="1";f.dest.get(f.imageId).bytes[0]=0;r=f.preview();ok("child byte mismatch explicit",r.rendered.html.includes("BYTES_OR_VERSION_REVIEW")&&r.evidenceRefs.length===0);
 f.dest.get(f.structureId).meta.shared=true;const n=f.reads;r=f.preview();ok("shared structure copy not read",r.status==="LOCATION_OR_PERMISSION_REVIEW"&&f.reads===n);
 f=fixture("SHARED");f.structure();f.image({structureSha256:"0".repeat(64)});ok("same source ID/version insufficient if structure hash differs",f.preview().rendered.html.includes("IMAGE_STRUCTURE_OR_SIGNATURE_REVIEW"));
 f=fixture("SHARED");f.structure();f.image({},false);ok("pending intent cannot produce image link",f.preview().rendered.html.includes("WRITE_INTENT_ONLY"));
 f=fixture("SHARED");f.structure();f.image();const deny={...job,captureImages:false};ok("no image authorization means no child object read",f.preview(deny,{...table,jobs:[deny]}).rendered.html.includes("IMAGE_CAPTURE_NOT_APPROVED")&&f.reads===1);
 f=fixture("OWNER");f.structure();f.image();const v=f.view();ok("owner evidence journal uses independent keys and copyVersion",v.status==="NATIVE_READING_EVIDENCE_RECHECKED"&&v.source.version==="1"&&v.refs.length===1&&createV6NativeReading().render(v.doc,v.source,v.images).counts.verifiedImageLinks===1);
 ok("sanitized contentUrl and contentUri hash normalize consistently for owner",(()=>{const x=clone(doc);x.tabs[0].documentTab.body.content[0].paragraph.elements.push({future:{contentUrl:"https://example.test/x"}});return inspectV6NativeDocument(x,digest).sha256===inspectV6NativeDocument(v6NativeEvidencePlan(x,true).sanitized,digest).sha256;})());
 return out;
}
