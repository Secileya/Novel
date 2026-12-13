/* Docs NestingLevel glyphFormat: %0..%8, per-list level counter.
 * Only explicit, known numbering rules are projected, never guessed values. */
function v6NativeReadingListLabel(levels,level,state){
 if(!Array.isArray(levels)||!Array.isArray(state)||!Number.isSafeInteger(level)||level<0||level>8||!levels[level])return null;
 const l=levels[level],start=x=>Number.isSafeInteger(x?.startNumber)&&x.startNumber>=0&&x.startNumber<=1000000?x.startNumber:null;
 const letter=n=>{if(n===0)n=1;if(n<1||n>1000000)return null;let s="";for(;n;n=Math.floor((n-1)/26))s=String.fromCharCode(65+(n-1)%26)+s;return s;};
 const roman=n=>{if(n===0)n=1;if(n<1||n>3999)return null;let s="";for(const [v,k] of [[1000,"M"],[900,"CM"],[500,"D"],[400,"CD"],[100,"C"],[90,"XC"],[50,"L"],[40,"XL"],[10,"X"],[9,"IX"],[5,"V"],[4,"IV"],[1,"I"]])while(n>=v){s+=k;n-=v;}return s;};
 const normalStart=x=>{const n=start(x);return n===0&&["ALPHA","UPPER_ALPHA","ROMAN","UPPER_ROMAN"].includes(x.glyphType)?1:n;};
 const glyph=(x,n)=>{
  if(!x)return null;if(typeof x.glyphSymbol==="string"&&x.glyphSymbol.length<=16)return x.glyphSymbol;if(x.glyphType==="NONE")return "";
  if(!Number.isSafeInteger(n)||n<0||n>1000000)return null;
  if(x.glyphType==="DECIMAL")return String(n);if(x.glyphType==="ZERO_DECIMAL")return String(n).padStart(2,"0");
  if(x.glyphType==="UPPER_ALPHA"||x.glyphType==="ALPHA"){const s=letter(n);return s===null?null:x.glyphType==="ALPHA"?s.toLowerCase():s;}
  if(x.glyphType==="UPPER_ROMAN"||x.glyphType==="ROMAN"){const s=roman(n);return s===null?null:x.glyphType==="ROMAN"?s.toLowerCase():s;}return null;
 };
 const unordered=typeof l.glyphSymbol==="string"||l.glyphType==="NONE",first=normalStart(l);
 if(!unordered&&first===null)return null;
 state[level]=unordered?0:state[level]===undefined?first:state[level]+1;state.length=level+1;
 if(typeof l.glyphFormat!=="string")return unordered?glyph(l,state[level]):null;
 if(l.glyphFormat.length>80||!/%[0-8]/.test(l.glyphFormat)||/%(?:[^0-8]|[0-8][0-9])/.test(l.glyphFormat))return null;
 let valid=true;const label=l.glyphFormat.replace(/%([0-8])/g,(_,i)=>{i=Number(i);if(i>level||state[i]===undefined){valid=false;return "";}const g=glyph(levels[i],state[i]);if(g===null){valid=false;return "";}return g;});
 return valid?label:null;
}
function testV6NativeReadingList(){
 const out=[],ok=(n,x)=>{if(!x)throw Error(n);out.push(n)},L=(glyphType,startNumber,glyphFormat)=>({glyphType,startNumber,glyphFormat}),ls=[L("DECIMAL",1,"%0."),L("DECIMAL",1,"%0.%1.")],s=[];
 ok("known parent nested format follows source sequence",[[0,"1."],[0,"2."],[1,"2.1."],[1,"2.2."],[0,"3."],[1,"3.1."]].every(([l,w])=>v6NativeReadingListLabel(ls,l,s)===w));
 ok("missing parent numbering not invented",v6NativeReadingListLabel(ls,1,[])===null);
 ok("zero-decimal explicit start",v6NativeReadingListLabel([L("ZERO_DECIMAL",3,"(%0)")],0,[])==="(03)");
 ok("letter starts zero treated one and next advances",(()=>{const s=[],l=[L("ALPHA",0,"%0)")];return v6NativeReadingListLabel(l,0,s)==="a)"&&v6NativeReadingListLabel(l,0,s)==="b)";})());
 ok("Roman numbering supported",v6NativeReadingListLabel([L("UPPER_ROMAN",9,"%0.")],0,[])==="IX.");
 ok("unsupported or malformed formats explicit pending",v6NativeReadingListLabel([L("UNSUPPORTED",1,"%0.")],0,[])===null&&v6NativeReadingListLabel([L("DECIMAL",1,"%10")],0,[])===null&&v6NativeReadingListLabel([L("DECIMAL",undefined,"%0.")],0,[])===null);
 ok("bullet symbol preserves explicit glyph",v6NativeReadingListLabel([{glyphSymbol:"○",glyphFormat:"%0"}],0,[])==="○");
 return out;
}
/* Private native Docs projection. Only the preserved, sanitized all-tabs API
 * response is used. No live source mutation, executable source markup, remote
 * images, or claim of page-layout/original native fidelity. */
function createV6NativeReading(){
 const REV="native-reading-html-v4",id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),obj=x=>x&&typeof x==="object"&&!Array.isArray(x),own=(x,k)=>Object.prototype.hasOwnProperty.call(x,k),esc=s=>String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;").replace(/\r/g,"&#13;"),loc=p=>JSON.stringify(p),link=k=>"https://drive.google.com/open?id="+k;
 function render(doc,r,images={},profile={kind:"mixed",roles:[]}){
  if(!doc||!id(doc.documentId)||!r||doc.documentId!==r.sourceId||!id(r.objectId)||!hex(r.sha256)||!/^[0-9]{1,40}$/.test(r.sourceVersion||"")||typeof r.sourceName!=="string"||!Array.isArray(doc.tabs)||!doc.tabs.length||doc.body||!obj(images))throw Error("V6_NATIVE_READING_INPUT");
  if(!profile||!["chapter","conversation","setting","research","character","planning","mixed"].includes(profile.kind)||!Array.isArray(profile.roles)||profile.roles.length>32||profile.roles.some(x=>!x||typeof x.label!=="string"||!x.label.trim()||x.label.length>80||/[\r\n]/.test(x.label)||!["user","assistant","character","other"].includes(x.kind))||new Set(profile.roles.map(x=>x.label)).size!==profile.roles.length)throw Error("V6_NATIVE_READING_PROFILE");
  const roles=new Map(profile.roles.map(x=>[x.label,x.kind])),headings=[],listCounters=new Map();
  const evidence=v6NativeEvidencePlan(doc,true);
  if(evidence.images.some(x=>x.uri!=="TEMPORARY_URI_OMITTED"))throw Error("V6_NATIVE_READING_UNSANITIZED");
  const imageSet=new Set(evidence.images.map(x=>x.locator));
  if(imageSet.size!==evidence.images.length||Object.keys(images).some(x=>!imageSet.has(x)))throw Error("V6_NATIVE_READING_IMAGE_BINDING");
  const runs=[],seen=new Set(),notes=[],imageDetails=[],used=new Set(),tabs=[],counts={paragraphs:0,tables:0,cells:0,listItems:0,headings:0,breaks:0,images:0,verifiedImageLinks:0,unresolvedImages:0,footnoteRefs:0},limit=15000;let units=0,blocks=0;
  const step=()=>{if(++blocks>limit)throw Error("V6_NATIVE_READING_BLOCK_LIMIT");};
  function recordNote(kind,p){step();const n=notes.length+1;notes.push({kind,locator:loc(p)});return n;}
  function reviewLink(n){return '<a href="#review-'+n+'">核對 #'+n+'</a>';}
  function note(kind,p){const n=recordNote(kind,p);return '<span class="notice">〔'+esc(kind)+'；'+reviewLink(n)+'〕</span>';}
  function run(v,p,style={},suggestion={}){
   step();if(typeof v!=="string"||v.length>2*1024*1024||/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(v)||seen.has(loc(p)))throw Error("V6_NATIVE_READING_TEXT");
   units+=v.length;if(units>2*1024*1024)throw Error("V6_NATIVE_READING_TEXT_LIMIT");seen.add(loc(p));runs.push({locator:loc(p),text:v});
   const cls=["native-run"];if(style.bold===true)cls.push("bold");if(style.italic===true)cls.push("italic");if(style.underline===true)cls.push("underline");if(style.strikethrough===true)cls.push("strike");if(style.baselineOffset==="SUPERSCRIPT")cls.push("sup");if(style.baselineOffset==="SUBSCRIPT")cls.push("sub");if(Array.isArray(suggestion.suggestedInsertionIds)&&suggestion.suggestedInsertionIds.length)cls.push("suggestedinsertion");if(Array.isArray(suggestion.suggestedDeletionIds)&&suggestion.suggestedDeletionIds.length)cls.push("suggesteddeletion");
   return '<span class="'+cls.join(" ")+'" data-run="'+runs.length+'">'+esc(v)+'</span>';
  }
  function image(t,path,kind){
   counts.images++;const key=loc(path.concat("imageProperties","contentUri")),img=images[key];used.add(key);
   if(!t||!obj(t.imageProperties)){counts.unresolvedImages++;return note("未支援嵌入物件",path);}
   const alt=[t.title,t.description].filter(x=>typeof x==="string"&&x).join("／");imageDetails.push({locator:key,status:img?.status||"NO_VERIFIED_IMAGE_RECEIPT"});
   if(img&&img.status==="PRIVATE_BYTES_RECHECKED"&&id(img.objectId)&&hex(img.sha256)&&v6SharedEvidenceMime("DOCS_IMAGE",img.mime)&&img.signatureVerified===true){
    counts.verifiedImageLinks++;return '<span class="image-ref">〔'+kind+'：'+esc(alt||"未提供替代文字")+'｜<a href="'+link(img.objectId)+'">已核驗私人圖片</a>〕</span>';
   }
   counts.unresolvedImages++;const issue=recordNote("圖片待核："+(img?.status||"NO_VERIFIED_IMAGE_RECEIPT"),path.concat("imageProperties","contentUri"));return '<span class="image-ref">〔'+kind+'：'+esc(alt||"未提供替代文字")+'｜圖片待核；'+reviewLink(issue)+'〕</span>';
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
     counts.paragraphs++;const t=x.paragraph,pp=q.concat("paragraph"),st=t.paragraphStyle||{},named=st.namedStyleType||"NORMAL_TEXT",h=/^HEADING_([1-6])$/.exec(named),classes=["paragraph"];
     if(!Array.isArray(t.elements))throw Error("V6_NATIVE_READING_PARAGRAPH");
     const plain=t.elements.every(e=>e&&e.textRun&&typeof e.textRun.content==="string")?t.elements.map(e=>e.textRun.content).join("").trim():"",prefix=t.elements.reduce((a,e)=>a.closed?a:e?.textRun&&typeof e.textRun.content==="string"?{text:a.text+e.textRun.content,closed:false}:{text:a.text,closed:true},{text:"",closed:false}).text.trim(),speakerPrefix=plain||(/^[^：:\r\n]{1,80}[：:]/.test(prefix)?prefix:""),explicit=plain&&!/[\r\n]/.test(plain)&&v6ReadingHeading(plain,profile.kind),literalHeader=plain.length<=300&&plain.length>0&&!/[\r\n]/.test(plain)&&/^(?:#{1,6}\s+|【[^】]{1,80}】$)/.test(plain),heading=h||named==="TITLE"||named==="SUBTITLE"||explicit||literalHeader,tag=h?"h"+h[1]:named==="TITLE"?"h1":heading?"h3":"div",speaker=profile.kind==="conversation"&&speakerPrefix?v6ReadingSpeaker(speakerPrefix,roles):null;
     let headingId="";
     if(heading){headingId="heading-"+(headings.length+1);headings.push({id:headingId,label:plain.slice(0,300)||"原生標題",tab:tabs[tabs.length-1].anchor});}
     if(speaker&&!heading)classes.push("speaker","speaker-"+speaker.kind);
     if(heading){counts.headings++;classes.push("heading");}
     if(st.alignment==="CENTER")classes.push("center");else if(st.alignment==="END")classes.push("end");
     if(!Array.isArray(t.elements))throw Error("V6_NATIVE_READING_PARAGRAPH");
     let inner="";
     for(let j=0;j<t.elements.length;j++){
      const e=t.elements[j],ep=pp.concat("elements",String(j));if(!obj(e))throw Error("V6_NATIVE_READING_PARAGRAPH_ELEMENT");
      const k=Object.keys(e).filter(k=>!["startIndex","endIndex","suggestedInsertionIds","suggestedDeletionIds"].includes(k));
      if(k.length!==1){inner+=note("未解析段落元素",ep);continue;}
      if(e.textRun)inner+=run(e.textRun.content,ep.concat("textRun","content"),e.textRun.textStyle||{},{suggestedInsertionIds:[...(e.textRun.suggestedInsertionIds||[]),...(e.suggestedInsertionIds||[])],suggestedDeletionIds:[...(e.textRun.suggestedDeletionIds||[]),...(e.suggestedDeletionIds||[])]});
      else if(e.inlineObjectElement)inner+=embedded(d,dp,e.inlineObjectElement.inlineObjectId,"inline",ep);
      else if(e.horizontalRule){counts.breaks++;inner+='<span class="rule" role="separator"></span>';}
      else if(e.pageBreak||e.columnBreak){counts.breaks++;inner+='<span class="break">'+(e.pageBreak?"〔換頁〕":"〔換欄〕")+'</span>';}
      else if(e.footnoteReference){counts.footnoteRefs++;inner+='<sup>〔註腳 '+esc(e.footnoteReference.footnoteNumber||e.footnoteReference.footnoteId||"未識別")+'〕</sup>';}
      else if(e.richLink||e.person){
       const props=e.richLink?e.richLink.richLinkProperties:e.person.personProperties,label=e.richLink?props?.title:props?.name;
       inner+='<span class="image-ref">〔'+(e.richLink?"連結卡片":"人物標籤")+(typeof label==="string"&&label?"："+esc(label):"")+'〕</span>'+note("原生卡片互動待核",ep.concat(k[0]));
      }else if(e.autoText)inner+=note("原生自動文字："+String(e.autoText.type||"UNKNOWN"),ep.concat("autoText"));
      else inner+=note("未支援："+k[0],ep.concat(k[0]));
     }
     const bullet=t.bullet||st.bullet;
     if(bullet){
      counts.listItems++;classes.push("list-item");
      const level=Number.isSafeInteger(bullet.nestingLevel)&&bullet.nestingLevel>=0&&bullet.nestingLevel<=8?bullet.nestingLevel:0;
      const counterKey=loc([dp,bullet.listId]),state=listCounters.get(counterKey)||[];listCounters.set(counterKey,state);
      const label=v6NativeReadingListLabel(d.lists?.[bullet.listId]?.listProperties?.nestingLevels,level,state);
      inner='<span class="list-label">'+esc(label===null?"〔清單項〕":label)+'</span>'+inner;
      classes.push("indent-"+level);
      if(label===null)inner+=note("清單原生編號／樣式待核",pp.concat(t.bullet?["bullet"]:["paragraphStyle","bullet"]));
      if(t.bullet&&st.bullet&&(t.bullet.listId!==st.bullet.listId||(t.bullet.nestingLevel||0)!==(st.bullet.nestingLevel||0)))inner+=note("清單標記互相矛盾",pp.concat("bullet"));
     }
     out+="<"+tag+' class="'+classes.join(" ")+'"'+(headingId?' id="'+headingId+'"':"")+">"+inner+"</"+tag+">";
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
  const allNotes=[...notes],noteKeys=new Set(notes.map(x=>JSON.stringify([x.kind,x.locator])));for(const x of evidence.unresolved){const k=JSON.stringify([x.kind,x.locator]);if(!noteKeys.has(k)){noteKeys.add(k);allNotes.push(x);}}
  const nav=tabs.map(t=>'<a href="#'+t.anchor+'">'+esc("　".repeat(Math.min(8,t.depth))+t.title)+'</a>'+headings.filter(h=>h.tab===t.anchor).map(h=>'<a class="heading-link" href="#'+h.id+'">'+esc(h.label)+'</a>').join("")).join(""),style=':root{color-scheme:light dark}body{font:17px/1.8 "Noto Sans CJK TC","Microsoft JhengHei",sans-serif;max-width:52rem;margin:2rem auto;padding:0 1rem;overflow-wrap:anywhere}header,nav,.segment{border-bottom:1px solid #8886;padding:.6rem 0}header p{margin:.45em 0}details{font-size:.86em;line-height:1.65;padding:.3em 0}summary{cursor:pointer;font-weight:650}details code{overflow-wrap:anywhere}h1{font-size:1.65em}@media(max-width:480px){body{margin:1rem auto;padding:0 .9rem}h1{font-size:1.4em}}nav a{display:block}h1,h2,h3,h4,h5,h6{line-height:1.4}.tab{margin:1.5rem 0}.paragraph{white-space:pre-wrap;min-height:1.2em;margin:.35em 0}.native-run{white-space:pre-wrap}.heading-link{margin-inline-start:1em;font-size:.92em}.speaker{border-inline-start:3px solid #8792a7;padding-inline-start:.6em}.speaker-user{border-color:#708dc6}.speaker-assistant,.speaker-character{border-color:#8c9e79}.bold{font-weight:700}.italic{font-style:italic}.underline{text-decoration:underline}.strike{text-decoration:line-through}.suggestedinsertion{border-bottom:2px dotted #349967}.suggesteddeletion{text-decoration:line-through;background:#b84b4b24}.sup{vertical-align:super;font-size:.8em}.sub{vertical-align:sub;font-size:.8em}.center{text-align:center}.end{text-align:end}.table-wrap{overflow:auto;margin:1em 0}table{border-collapse:collapse;width:100%}td{border:1px solid #8889;padding:.5em;vertical-align:top;min-width:4em}.notice,.image-ref,.break{display:inline-block;font-size:.85em;color:inherit;border:1px dashed #8888;padding:.15em .35em}.rule{display:block;border-top:1px solid #888;margin:.65em 0}.list-label{margin-right:.45em}.segment{margin:1em 0}'+Array.from({length:9},(_,i)=>'.indent-'+i+'{padding-inline-start:'+(i*1.3+1)+'em}').join("");
  const html='<!doctype html><html lang="zh-Hant"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src &#39;none&#39;; style-src &#39;unsafe-inline&#39;; base-uri &#39;none&#39;; form-action &#39;none&#39;"><title>'+esc(r.sourceName)+'</title><style>'+style+'</style></head><body><header><h1>'+esc(r.sourceName)+'</h1><p>私人衍生閱讀版（保存版本 '+esc(r.sourceVersion)+'）｜<a href="'+link(r.objectId)+'">原生結構證據</a></p><p>保留可見原文；圖片及特殊元素另核。</p><details id="technical-info"><summary>來源版本與技術核對</summary><p>SHA256 <code>'+r.sha256+'</code></p><p>非原生逐頁複製；原生編號、特殊元素與實際排版待核。建議模式：'+esc(doc.suggestionsViewMode||"UNREPORTED")+'，可見建議插入／刪除另作標記，不自動接受。</p></details></header><nav>'+nav+'</nav><main>'+body+'</main><section><details id="review-details"><summary>未完整呈現的結構／原生元素：'+allNotes.length+' 項</summary><p>保留於原生結構證據，以下為核對位置。</p><ol>'+allNotes.map((x,i)=>'<li id="review-'+(i+1)+'">'+esc(x.kind)+'：<code>'+esc(x.locator)+'</code></li>').join("")+'</ol></details>'+(imageDetails.length?'<details><summary>圖片證據定位：'+imageDetails.length+' 項</summary><ol>'+imageDetails.map(x=>'<li>'+esc(x.status)+'：<code>'+esc(x.locator)+'</code></li>').join("")+'</ol></details>':"")+'</section></body></html>';
  if(html.length>8*1024*1024)throw Error("V6_NATIVE_READING_HTML_LIMIT");
  const audit=verify(html,runs);return {revision:REV,html,outline:headings.map((x,i)=>({number:i+1,id:x.id})),tabs:tabs.map(({tabId,anchor,depth})=>({tabId,anchor,depth})),counts,sourceTextRuns:runs.length,sourceUnits:units,unsupportedTextRuns:fallback,unresolvedElements:allNotes.length,manifestImages:imageSet.size,staticAudit:audit,authority:"DERIVED_ONLY",renderVerified:false,nativeLayoutVerified:false,attachmentsVerified:false};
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
 const stable=()=>io.current()&&io.checkBinding(b)&&same(io.head(scope),ptr)&&same(io.head(scope+"_binding"),seal),m=shared?v6SharedPreservationApprovalIdentity(job):null,observed=[];
 function read(type,item="",max=b.maxBytes){
  if(!stable())throw Error("V6_NATIVE_READING_EVIDENCE_CHANGED");
  const rep="DOCS_"+type,k=shared?v6SharedEvidenceKey(S,io.digestText,b,{...job,representation:rep,item}):v6NativeEvidenceKey(io.digestText,b,job.sourceId,job.sourceVersion,type,item),load=store.loadKeys([k]);
  if(!load||!same(load.ptr,ptr)||load.state.revision!==h.state.revision)throw Error("V6_NATIVE_READING_EVIDENCE_POINTER");
  const r=load.state.rows[k];if(!r)return {status:"MISSING_RECEIPT"};
  if(r.key!==k||r.sourceId!==job.sourceId||r.sourceVersion!==job.sourceVersion||r.item!==item||!v6SharedFileId(r.objectId)||[job.sourceId,b.rootId,b.folderId,b.journalFolderId].includes(r.objectId)||!hex(r.sha256)||!Number.isSafeInteger(r.bytes)||r.bytes<1||r.bytes>8*1024*1024||!r.summary)throw Error("V6_NATIVE_READING_EVIDENCE_ROW");
  if(shared?(!v6SharedEvidenceRecordValid(S,b,r)||!same(r.sourceIdentity,m)||r.sourceScope!==job.sourceScope||r.representation!==rep):(r.kind!==type||r.name!=="V6_EVIDENCE_"+k||!["WRITE_INTENT","VERIFIED"].includes(r.phase)||!v6SharedEvidenceMime(rep,r.mime)))throw Error("V6_NATIVE_READING_EVIDENCE_ROW");
  if(shared?r.status!=="PRIVATE_VERIFIED":r.phase!=="VERIFIED")return {status:"WRITE_INTENT_ONLY"};
  if(r.bytes>Math.min(b.maxBytes,max))return {status:"EVIDENCE_OBJECT_SIZE_LIMIT"};
  const version=shared?r.destinationVersion:r.copyVersion;
  if(!/^[0-9]{1,40}$/.test(version))throw Error("V6_NATIVE_READING_EVIDENCE_VERSION");
  const exact=t=>t&&t.id===r.objectId&&t.name===r.name&&t.mime===r.mime&&t.version===version&&t.ownedByMe===true&&t.shared===false&&t.trashed===false&&!t.driveId&&same(t.parents,[b.folderId])&&t.appProperties?.novelV6Writer===b.writerId&&t.appProperties?.novelV6Intent===k;
  try{
  if(!exact(io.meta(r.objectId,true))||io.ownerOnly(r.objectId)!==true)return {status:"LOCATION_OR_PERMISSION_REVIEW"};
  const x=io.readPrivate(r.objectId,b);
  if(!x||!exact(x.meta)||!x.bytes||x.bytes.length!==r.bytes||io.digestBytes(x.bytes)!==r.sha256||!exact(io.meta(r.objectId,true))||io.ownerOnly(r.objectId)!==true)return {status:"BYTES_OR_VERSION_REVIEW"};
  if(!stable())throw Error("V6_NATIVE_READING_EVIDENCE_CHANGED");
  observed.push(()=>exact(io.meta(r.objectId,true))&&io.ownerOnly(r.objectId)===true);
  return {status:"PRIVATE_BYTES_RECHECKED",receipt:r,version,bytes:x.bytes};
  }catch(e){if(!e?.v5Deferred&&[403,404].includes(Number(e?.httpStatus||e?.statusCode||e?.code)))return {status:"PRIVATE_ACCESS_REVIEW"};throw e;}
 }
 const x=read("STRUCTURE");if(x.status!=="PRIVATE_BYTES_RECHECKED")return {status:x.status};
 const doc=JSON.parse(v6StrictUtf8(x.bytes)),plan=v6NativeEvidencePlan(doc,true),proof=shared?v6NativeCopyCandidateStructure(m,doc,io.digestText):inspectV6NativeDocument(doc,io.digestText),s=x.receipt.summary;
 if(doc.documentId!==job.sourceId||proof.sha256!==s.structureSha256||!same(plan.images.map(z=>z.locator),s.imageLocators)||!same(plan.unresolved,s.unresolved)||plan.images.some(z=>z.uri!=="TEMPORARY_URI_OMITTED")||shared&&proof.tabs!==s.apiTabs)throw Error("V6_NATIVE_READING_MANIFEST");
 const images=Object.create(null),refs=[];let checked=0,total=0;
 for(const z of plan.images){
  if(job.captureImages!==true){images[z.locator]={status:"IMAGE_CAPTURE_NOT_APPROVED"};continue;}
  if(checked>=8||total>=4*1024*1024){images[z.locator]={status:"IMAGE_READBACK_BUDGET_PENDING"};continue;}
  checked++;const q=read("IMAGE",z.locator,4*1024*1024-total);if(q.status!=="PRIVATE_BYTES_RECHECKED"){images[z.locator]={status:q.status};continue;}
  total+=q.bytes.length;const r=q.receipt;
  if(r.summary.structureSha256!==s.structureSha256||r.summary.locator!==z.locator||v6ImageSignature(q.bytes,r.mime)!==true){images[z.locator]={status:"IMAGE_STRUCTURE_OR_SIGNATURE_REVIEW"};continue;}
  images[z.locator]={status:q.status,objectId:r.objectId,sha256:r.sha256,mime:r.mime,signatureVerified:true};refs.push({key:r.key,objectId:r.objectId,version:q.version,sha256:r.sha256});
 }
 if(!stable())throw Error("V6_NATIVE_READING_EVIDENCE_CHANGED");
 const receipt=x.receipt,sourceName=shared?m.name:typeof doc.title==="string"?doc.title:job.sourceId;
 return {status:"NATIVE_READING_EVIDENCE_RECHECKED",doc,images,source:{sourceId:job.sourceId,sourceVersion:job.sourceVersion,sourceName,objectId:receipt.objectId,sha256:receipt.sha256,key:receipt.key,version:x.version},refs,stable,fresh:()=>stable()&&observed.every(fn=>fn())&&stable(),kind,sourceCurrentVerified:false};
}

/* Explicit historical review, not a publication grant or a live source claim.
 * The caller must supply the existing fixed private control, never raw JSON. */
function v6SharedNativeReadingPreview(S,io,b,table,job){
 if(!v6SharedPreservationJobs(S,table).some(j=>S.canonical(j)===S.canonical(job))||job.representation!=="DOCS_EVIDENCE_BUNDLE")throw Error("V6_NATIVE_READING_APPROVAL");
 const v=v6NativeReadingEvidenceView(S,io,b,job,"SHARED");
 if(!v||v.status!=="NATIVE_READING_EVIDENCE_RECHECKED")return {status:v?.status||"EVIDENCE_NOT_INITIALIZED",overall:"PARTIAL",authority:"DERIVED_ONLY",persisted:false,renderVerified:false};
 const r=createV6NativeReading().render(v.doc,v.source,v.images);
 if(!v.fresh())throw Error("V6_NATIVE_READING_EVIDENCE_CHANGED");
 return {status:"NATIVE_READING_PRIVATE_CANDIDATE",overall:"PARTIAL",authority:"DERIVED_ONLY",source:v.source,evidenceRefs:v.refs,rendered:r,persisted:false,publicAuthorized:false,currentSourceVerified:false,renderVerified:false};
}

function testV6NativeReading(){
 const R=createV6NativeReading(),out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},fail=f=>{try{f();return false}catch(e){return true}},p=t=>({paragraph:{elements:[{textRun:{content:t}}]}}),source={sourceId:"src",sourceVersion:"7",objectId:"proof",sha256:"a".repeat(64),sourceName:"<測試>"},image={inlineObjectProperties:{embeddedObject:{title:"圖<script>",imageProperties:{contentUri:"TEMPORARY_URI_OMITTED"}}}},doc={documentId:"src",tabs:[{tabProperties:{tabId:"t.0",title:"主頁"},documentTab:{body:{content:[{paragraph:{paragraphStyle:{namedStyleType:"HEADING_2"},elements:[{textRun:{content:"章節\n",textStyle:{bold:true}}}]}},p("原文 & <script> 😀\r\n"),{paragraph:{paragraphStyle:{bullet:{listId:"l",nestingLevel:1}},elements:[{textRun:{content:"清單\n",textStyle:{italic:true}}}]}},{table:{tableRows:[{tableCells:[{tableCellStyle:{columnSpan:2},content:[p("表格內文\n")]}]}]}},{paragraph:{elements:[{inlineObjectElement:{inlineObjectId:"i"}},{footnoteReference:{footnoteId:"f",footnoteNumber:"1"}},{pageBreak:{}},{equation:{}},{textRun:{content:"末句\n"}}]}},{tableOfContents:{content:[p("目錄文字\n")]}},{future:{content:[p("未知結構也有原文\n")]}}]},headers:{h:{content:[p("頁首\n")]}},footers:{f:{content:[p("頁尾\n")]}},footnotes:{f:{content:[p("註腳全文\n")]}},lists:{l:{listProperties:{nestingLevels:[{}, {glyphSymbol:"•"}]}}},inlineObjects:{i:image}},childTabs:[{tabProperties:{tabId:"t.abc123",title:"子頁"},documentTab:{body:{content:[p("子頁內容\n")]}}}]}]};
 const locator=v6NativeEvidencePlan(doc,true).images[0].locator,img={[locator]:{status:"PRIVATE_BYTES_RECHECKED",objectId:"img",sha256:"b".repeat(64),mime:"image/png",signatureVerified:true}},x=R.render(doc,source,img);
 ok("all nested tabs plus navigation",x.tabs.length===2&&x.html.includes('href="#tab-2"')&&x.html.includes("子頁內容"));
 ok("headings bold and escaped exact text runs",x.counts.headings===1&&x.html.includes('<h2 class="paragraph heading" id="heading-1">')&&x.html.includes("native-run bold")&&x.html.includes("&lt;script&gt;")&&!x.html.includes("<script>"));
 ok("actual table semantic markup and merged cell",x.counts.tables===1&&x.counts.cells===1&&x.html.includes('<td colspan="2">')&&x.html.includes("表格內文"));
 ok("list nesting with real bullet, no guessed numbering",x.counts.listItems===1&&x.html.includes("indent-1")&&x.html.includes("•"));
 ok("headers footers footnotes and original toc preserved",["頁首","頁尾","註腳全文","目錄文字"].every(t=>x.html.includes(t))&&x.counts.footnoteRefs===1);
 ok("unsupported future text run kept once",x.unsupportedTextRuns===1&&x.html.split("未知結構也有原文").length===2&&x.unresolvedElements>=2);
 ok("all original API text runs verified",x.sourceTextRuns===11&&x.staticAudit.exactApiTextRuns&&x.staticAudit.sourceUnits===x.sourceUnits&&!x.renderVerified);
 ok("private verified image reference only",x.counts.verifiedImageLinks===1&&x.html.includes("https://drive.google.com/open?id=img")&&!x.html.includes("TEMPORARY_URI_OMITTED")&&!x.html.includes("<img"));
 const missing=R.render(doc,source);ok("missing image explicit, no link or claimed attachment proof",missing.counts.unresolvedImages===1&&missing.html.includes("NO_VERIFIED_IMAGE_RECEIPT")&&!missing.attachmentsVerified);
 ok("missing image counted in review and short body reference",missing.unresolvedElements===x.unresolvedElements+1&&missing.html.includes('id="review-details"')&&missing.html.includes('圖片待核；<a href="#review-')&&!missing.html.slice(missing.html.indexOf("<main>"),missing.html.indexOf("</main>")).includes("NO_VERIFIED_IMAGE_RECEIPT"));
 ok("technical SHA in collapsed details",x.html.includes('<details id="technical-info">')&&x.html.indexOf(source.sha256)>x.html.indexOf('<details id="technical-info">'));
 ok("unrelated image locator rejected",fail(()=>R.render(doc,source,{"unrelated":img[locator]})));
 ok("unsanitized capability URL rejected",fail(()=>R.render(JSON.parse(JSON.stringify(doc).replace("TEMPORARY_URI_OMITTED","https://lh3.googleusercontent.com/private")),source)));
 ok("source ID mismatch rejected",fail(()=>R.render(doc,{...source,sourceId:"other"})));
 ok("text corruption detected by static run verifier",fail(()=>R.verify('<span class="native-run" data-run="1">改寫</span>',[{text:"原文"}])));
 ok("duplicate or reordered text run markers rejected",fail(()=>R.verify('<span class="native-run" data-run="2">甲</span>',[{text:"甲"}])));
 ok("legacy body only rejected instead of claiming all tabs",fail(()=>R.render({documentId:"src",body:{content:[p("原文")]}},source)));
 ok("known unsupported special elements visible",x.html.includes("未支援：equation")&&x.html.includes("〔換頁〕"));
 ok("unsafe target identifier cannot become link",R.render(doc,source,{[locator]:{...img[locator],objectId:'img" onclick="x'}}).counts.verifiedImageLinks===0);
 ok("duplicate tab IDs denied",fail(()=>R.render({...doc,tabs:[doc.tabs[0],doc.tabs[0]]},source)));
 const plain={documentId:"src",tabs:[{tabProperties:{tabId:"t.0",title:"對話"},documentTab:{body:{content:[p("第三十六輪｜續寫\n"),p("使用者：原文\n"),p("莉雅／回覆：回答\n"),p("## 明示標題\n")]}}}]};
 const y=R.render(plain,source,{}, {kind:"conversation",roles:[{label:"使用者",kind:"user"},{label:"莉雅／回覆",kind:"assistant"}]});
 ok("normal native paragraphs with explicit turn/Markdown heading get navigable outline",y.outline.length===2&&y.html.includes('href="#heading-1"')&&y.html.includes('href="#heading-2"')&&y.counts.headings===2);
 ok("configured inline native speaker roles without altering text runs",y.html.includes("speaker speaker-user")&&y.html.includes("speaker speaker-assistant")&&y.staticAudit.exactApiTextRuns);
 ok("unconfigured native speaker is not guessed",!R.render(plain,source).html.includes('class="paragraph speaker'));
 ok("duplicate heading anchors are independent",R.render({...plain,tabs:[{...plain.tabs[0],documentTab:{body:{content:[p("## A\n"),p("## A\n")]}}}]},source).outline.map(x=>x.id).join(",")==="heading-1,heading-2");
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

function v6NativeReadingGrantValid(p){
 const id=v6SharedFileId,keys=["sourceId","sourceVersion","sourceKind","projectId","lineId","editionId","path","chapter","category","roles","privateApproved","publicPlacementRequested"];
 if(!p||Object.keys(p).length!==keys.length||keys.some(k=>!Object.prototype.hasOwnProperty.call(p,k))||![p.sourceId,p.projectId,p.lineId,p.editionId].every(id)||!/^[0-9]{1,40}$/.test(p.sourceVersion||"")||!["OWNER","SHARED"].includes(p.sourceKind)||typeof p.path!=="string"||!p.path.startsWith("小說/")||p.path.length>1600||p.path.split("/").length<3||p.path.split("/").some(x=>!x||x==="."||x===".."||x.startsWith(".")||/[\\\u0000-\u001f\u007f]/.test(x))||!["chapter","conversation","research","setting","character","planning","mixed"].includes(p.category)||p.category==="chapter"&&(!Number.isSafeInteger(p.chapter)||p.chapter<1)||p.category!=="chapter"&&p.chapter!==null||!Array.isArray(p.roles)||p.roles.length>32||p.roles.some(x=>!x||Object.keys(x).length!==2||typeof x.label!=="string"||!x.label.trim()||x.label.length>80||/[\r\n]/.test(x.label)||!["user","assistant","character","other"].includes(x.kind))||new Set(p.roles.map(x=>x.label)).size!==p.roles.length||p.privateApproved!==true||p.publicPlacementRequested!==false)return false;
 return true;
}
function v6NativeReadingGrants(S,table,optional=false){
 if(!table||table.schema!==1||table.ownerApproved!==true||!Number.isSafeInteger(table.revision)||table.revision<1||!/^[a-f0-9]{64}$/.test(table.digest||""))throw Error("V6_NATIVE_READING_CONTROL");
 const grants=optional&&table.nativeReadingSources===undefined?[]:table.nativeReadingSources;
 if(!Array.isArray(grants)||grants.length>10000)throw Error("V6_NATIVE_READING_CONTROL");
 const seen=new Set();for(const p of grants){if(!v6NativeReadingGrantValid(p))throw Error("V6_NATIVE_READING_GRANT");const k=S.canonical([p.sourceId,p.sourceVersion,p.sourceKind]);if(seen.has(k))throw Error("V6_NATIVE_READING_DUPLICATE");seen.add(k);}
 return grants;
}
function v6NativeReadingGrant(S,table,request){
 if(!request||Object.keys(request).sort().join(",")!=="sourceId,sourceKind,sourceVersion"||!v6SharedFileId(request.sourceId)||!/^[0-9]{1,40}$/.test(request.sourceVersion||"")||!["OWNER","SHARED"].includes(request.sourceKind))throw Error("V6_NATIVE_READING_CONTROL");
 return v6NativeReadingGrants(S,table).find(p=>p.sourceId===request.sourceId&&p.sourceVersion===request.sourceVersion&&p.sourceKind===request.sourceKind)||null;
}
/* A continuing OWNER grant is separate from an exact historical grant.
 * The explicit native-source policy still fixes source identity and parent.
 * No SHARED follow grant, route-wide discovery, publication or source write. */
function v6NativeReadingFollowOwners(S,table){
 const exact=v6NativeReadingGrants(S,table,true),rules=table.nativeReadingFollowOwners===undefined?[]:table.nativeReadingFollowOwners;
 if(!Array.isArray(rules)||exact.length+rules.length>10000)throw Error("V6_NATIVE_READING_FOLLOW_CONTROL");
 if(!rules.length)return [];
 const native=v6NativeSourcePolicy({...table,autoNative:[]},null).exact,seen=new Set(exact.filter(x=>x.sourceKind==="OWNER").map(x=>x.sourceId));
 for(const p of rules){
  if(!p||p.sourceVersion!=="CURRENT"||p.sourceKind!=="OWNER"||!v6NativeReadingGrantValid({...p,sourceVersion:"1"})||seen.has(p.sourceId)||!native.some(x=>x.sourceId===p.sourceId&&x.privateApproved===true))throw Error("V6_NATIVE_READING_FOLLOW_RULE");
  seen.add(p.sourceId);
 }
 return rules;
}
function v6NativeReadingResolve(S,table,request,metadata,ownerOnly,excluded,excludedParent=excluded){
 if(request?.sourceVersion!=="CURRENT")return v6NativeReadingGrant(S,table,request);
 if(Object.keys(request).sort().join(",")!=="sourceId,sourceKind,sourceVersion"||request.sourceKind!=="OWNER"||!v6SharedFileId(request.sourceId))throw Error("V6_NATIVE_READING_FOLLOW_REQUEST");
 const p=v6NativeReadingFollowOwners(S,table).find(x=>x.sourceId===request.sourceId);
 if(!p||excluded(request.sourceId))return null;
 const rule=v6NativeSourcePolicy({...table,autoNative:[]},null).exact.find(x=>x.sourceId===p.sourceId);
 const m=metadata(p.sourceId);
 if(!m||m.id!==p.sourceId||m.mime!=="application/vnd.google-apps.document"||m.name!==rule.sourceName||m.ownedByMe!==true||m.shared!==false||m.trashed!==false||m.driveId||m.canDownload!==true||!Array.isArray(m.parents)||m.parents.length!==1||m.parents[0]!==rule.sourceParentId||excludedParent(m.parents[0])||m.appProperties?.novelV6Writer||m.appProperties?.novelV6Derived||m.appProperties?.novelV6Intent||!/^[0-9]{1,40}$/.test(m.version||"")||ownerOnly(p.sourceId)!==true)return null;
 return {...p,sourceVersion:m.version};
}
function v6NativeReadingBinding(S,cfg,inv,writer,controlIds){
 const b=cfg?.bindings?.reading,eq=(x,y)=>S.canonical(x)===S.canonical(y),t=cfg?.bindings?.transfer,p=cfg?.bindings?.placement;
 if(!b||!t||!p||!inv||cfg.nativeReadingApproved!==true||inv.nativeReadingApproved!==true||cfg.isolated!==true||cfg.writerId!==writer||inv.writerId!==writer||b.writerId!==writer||b.rootId!==t.rootId||inv.rootId!==b.rootId||!eq(inv.v6TransferBinding,t)||!eq(inv.v6PlacementBinding,p)||!eq(inv.v6ReadingBinding,b)||!eq(inv.v6NativeEvidenceBinding||null,cfg.bindings.nativeEvidence||null)||!eq(inv.v6NativeBinding||null,cfg.bindings.native||null)||b.scope!=="PRIVATE_ISOLATED"||b.approved!==true||b.allowInitialize!==false||![b.folderId,b.journalFolderId,b.rootId].every(v6SharedFileId)||!Number.isSafeInteger(b.maxBytes)||b.maxBytes<1||b.maxBytes>8*1024*1024)throw Error("V6_NATIVE_READING_BINDING");
 const forbidden=[b.rootId,t.folderId,t.journalFolderId,p.mirrorId,p.journalFolderId,inv.folderId,...(p.anchor||[]).map(x=>x.id),...controlIds,...[inv.v6NativeBinding,inv.v6NativeEvidenceBinding].filter(Boolean).flatMap(x=>[x.folderId,x.journalFolderId])];
 if(b.folderId===b.journalFolderId||forbidden.includes(b.folderId)||forbidden.includes(b.journalFolderId))throw Error("V6_NATIVE_READING_BINDING_COLLISION");
 return b;
}
/* Explicit one-edition isolated GAS operation. Requires existing registered,
 * sealed v6_reading folder/journal plus exact approved nativeReadingSources
 * entry in the already-fixed runtime job table. Never self-initializes. */
function novelV6NativeReadingEdition(request){
 if(novelV5ActiveBudget_)throw Error("V6_NATIVE_READING_BUSY");
 const props=PropertiesService.getScriptProperties(),retry="NOVEL_V6_RUNTIME_RETRY_NATIVE_READING",budget=NovelV5Budget.create(()=>Date.now(),()=>props.getProperty(retry),t=>props.setProperty(retry,String(t)),{ms:110000,fetch:260,drive:190,blob:100});
 novelV5ActiveBudget_=budget;
 try{return novelV6NativeReadingEdition_(request,budget,null);}
 finally{novelV5ActiveBudget_=null;}
}
function novelV6NativeReadingEdition_(request,budget,selection){
 const props=PropertiesService.getScriptProperties(),cfgRaw=props.getProperty("NOVEL_V6_RUNTIME_CONFIG"),invRaw=props.getProperty("NOVEL_RULE_INVENTORY_CONFIG"),setupRaw=props.getProperty("NOVEL_V6_READING_SETUP_PROGRESS"),cfg=JSON.parse(cfgRaw||"null"),inv=JSON.parse(invRaw||"null"),writer=ScriptApp.getScriptId(),S=NovelV5Store;
 if(!budget||novelV5ActiveBudget_!==budget)throw Error("V6_NATIVE_READING_BUDGET");
 if(!v6ReadingSetupReady(cfg,inv,JSON.parse(setupRaw||"null")))throw Error("V6_NATIVE_READING_SETUP_REQUIRED");
 if(selection&&(!v6NativeReadingScheduleEnabled(cfg,inv)||!selection.current()))return {status:"NATIVE_READING_SELECTION_CHANGED",overall:"PARTIAL"};
 const controls=["NOVEL_V6_RUNTIME_JOBS_BINDING","NOVEL_V6_GITHUB_READING_BINDING","NOVEL_V6_SCOPE_POLICY_BINDING","NOVEL_V6_ROUTE_TABLE_BINDING","NOVEL_V6_LEGACY_INDEX_BINDING","NOVEL_V6_SHARED_PRESERVATION_CONTROL_BINDING","NOVEL_V6_SYNTHETIC_FIXTURE_BINDING"],raw=Object.fromEntries(controls.map(k=>[k,props.getProperty(k)])),controlIds=Object.values(raw).filter(Boolean).map(s=>JSON.parse(s)).filter(Boolean).flatMap(x=>[x.fileId,x.folderId,x.controlFolderId].filter(Boolean)),b=v6NativeReadingBinding(S,cfg,inv,writer,controlIds);
 const storage=novelV5PrivateIO_(b.journalFolderId,writer),same=(x,y)=>S.canonical(x)===S.canonical(y);
  return storage.lock(()=>{
   if(selection&&!selection.current())return {status:"NATIVE_READING_SELECTION_CHANGED",overall:"PARTIAL"};
   const name="NOVEL_V6_RUNTIME_JOBS_BINDING",table=novelV6FixedControl_(name,budget,()=>true);
   if(selection&&(!table||table.digest!==selection.digest||table.revision!==selection.revision))return {status:"NATIVE_READING_SELECTION_CHANGED",overall:"PARTIAL"};
   const follow=request?.sourceVersion==="CURRENT";
   // Follow rules are only used by the separately approved scheduler.
   if(follow&&(!selection||!v6NativeReadingScheduleEnabled(cfg,inv)))throw Error("V6_NATIVE_READING_FOLLOW_SCHEDULE_REQUIRED");
   const noWrites={lock:()=>{throw Error("V6_NATIVE_READING_NESTED");},get:()=>null,put:()=>{throw Error("V6_NATIVE_READING_READ_ONLY");}},io=novelV6GasPrivateIO_({read:()=>null},noWrites,budget),ownerOnly=id=>{const p=novelV5Call_("drive",()=>Drive.Permissions.list(id,{fields:"nextPageToken,permissions(type,role)",supportsAllDrives:true}));return !!(p&&!p.nextPageToken&&p.permissions?.length===1&&p.permissions[0].type==="user"&&p.permissions[0].role==="owner");};
   const denied=follow?new Set([...v6RuntimeExcludedIds(cfg.bindings,inv,props),...controlIds,b.rootId,b.folderId,b.journalFolderId]):null;
   // The root is forbidden as a source object, but is a legitimate
   // parent of an explicitly approved native document.
   const resolve=t=>v6NativeReadingResolve(S,t,request,id=>io.meta(id,true),ownerOnly,id=>denied?.has(id)===true,id=>id!==b.rootId&&denied?.has(id)===true);
   const grant=resolve(table);
   if(!grant)throw Error("V6_NATIVE_READING_GRANT_REQUIRED");
   const bindingsCurrent=()=>props.getProperty("NOVEL_V6_RUNTIME_CONFIG")===cfgRaw&&props.getProperty("NOVEL_RULE_INVENTORY_CONFIG")===invRaw&&props.getProperty("NOVEL_V6_READING_SETUP_PROGRESS")===setupRaw&&controls.every(k=>props.getProperty(k)===raw[k])&&(!selection||selection.current());
   if(!bindingsCurrent())throw Error("V6_NATIVE_READING_CONTROL_CHANGED");
   // Check the existing sealed artifact binding, not an arbitrary new folder.
   const artifact=nsV6InventoryArtifactView_(inv,false);if(artifact.verified?.reading?.verifiedBinding!==true)throw Error("V6_NATIVE_READING_JOURNAL_REQUIRED");
   const shared=grant.sourceKind==="SHARED",sourceBinding=shared?cfg.bindings.transfer:cfg.bindings.nativeEvidence;
   let job=null,sharedTable=null,visible=null;
   if(shared){
    visible=v6VisibleConfigContext_(cfg);
    if(cfg.sharedPreservationApproved!==true||inv.sharedPreservationApproved!==true||props.getProperty("NOVEL_RULE_INVENTORY_STORAGE_BINDING")!==visible.c.storageSeal)throw Error("V6_NATIVE_READING_SHARED_APPROVAL");
    sharedTable=novelV6FixedControl_("NOVEL_V6_SHARED_PRESERVATION_CONTROL_BINDING",budget,()=>true);
    const list=v6SharedPreservationJobs(S,sharedTable).filter(j=>j.sourceId===grant.sourceId&&j.sourceVersion===grant.sourceVersion&&j.representation==="DOCS_EVIDENCE_BUNDLE");
    if(list.length!==1)throw Error("V6_NATIVE_READING_SHARED_BUNDLE");job=list[0];
   }else{
    if(!sourceBinding||sourceBinding.scope!=="PRIVATE_ISOLATED"||sourceBinding.approved!==true||sourceBinding.writerId!==writer||sourceBinding.rootId!==b.rootId||artifact.verified?.evidence?.verifiedBinding!==true)throw Error("V6_NATIVE_READING_OWNER_BINDING");
    const rules=v6NativeSourcePolicy({...table,autoNative:[]},null).exact.filter(x=>x.sourceId===grant.sourceId&&x.privateApproved===true);
    if(rules.length!==1)throw Error("V6_NATIVE_READING_OWNER_APPROVAL");
    job={sourceId:grant.sourceId,sourceVersion:grant.sourceVersion,captureImages:rules[0].captureImages};
   }
   const current=()=>{
    if(!bindingsCurrent()||visible&&(!visible.current()||props.getProperty("NOVEL_RULE_INVENTORY_STORAGE_BINDING")!==visible.c.storageSeal))return false;
    const t=novelV6FixedControl_(name,budget,()=>true);if(!t||t.digest!==table.digest||!same(resolve(t),grant))return false;
    if(shared){const x=novelV6FixedControl_("NOVEL_V6_SHARED_PRESERVATION_CONTROL_BINDING",budget,()=>true);if(!x||x.digest!==sharedTable.digest||!v6SharedPreservationJobs(S,x).some(j=>same(j,job)))return false;}
    return true;
   };
   const sourceStorage=novelV5PrivateIO_(sourceBinding.journalFolderId,writer);
   const journal=buildV6ReadingJournal(S,storage,b,()=>true),codec={encode:s=>Utilities.newBlob(s,"text/html").getBytes(),decode:a=>v6StrictUtf8(a)};
   const env={evidenceBinding:sourceBinding,targetIO:io,targetOwnerOnly:ownerOnly,journal,authorize:p=>same(p,grant)&&current(),evidence:p=>v6NativeReadingEvidenceView(S,{...sourceStorage,...io,current,ownerOnly},sourceBinding,job,p.sourceKind),reserve:()=>budget.reserve({fetch:24,drive:1},5000)};
   const result=createV6ReadingStore(createV6Reading()).nativeEdition(env,b,grant,codec);
   return follow?{...result,resolvedVersion:grant.sourceVersion}:result;
  });
}

function testV6NativeReadingPersistence(S){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},fail=f=>{try{f();return false}catch(e){return true}},clone=x=>JSON.parse(JSON.stringify(x)),digest=s=>{let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);},enc=s=>{const a=[];for(const c of s){const n=c.codePointAt(0);if(n<128)a.push(n);else if(n<2048)a.push(192|n>>6,128|n&63);else if(n<65536)a.push(224|n>>12,128|n>>6&63,128|n&63);else a.push(240|n>>18,128|n>>12&63,128|n>>6&63,128|n&63);}return a;},hash=b=>digest(JSON.stringify(Array.from(b)));
 const grant={sourceId:"src",sourceVersion:"7",sourceKind:"SHARED",projectId:"project",lineId:"line",editionId:"edition",path:"小說/作品/原稿.txt",chapter:null,category:"conversation",roles:[{label:"使用者",kind:"user"}],privateApproved:true,publicPlacementRequested:false},request={sourceId:"src",sourceVersion:"7",sourceKind:"SHARED"},table={schema:1,ownerApproved:true,revision:1,digest:"a".repeat(64),nativeReadingSources:[grant]},b={rootId:"root",writerId:"writer",folderId:"reading",journalFolderId:"rj",scope:"PRIVATE_ISOLATED",approved:true,maxBytes:8*1024*1024,allowInitialize:true},e={...b,folderId:"evidence",journalFolderId:"ej"};
 ok("exact approved native reading grant, no public rights",v6NativeReadingGrant(S,table,request).publicPlacementRequested===false);
 ok("unapproved version not automatically promoted",v6NativeReadingGrant(S,table,{...request,sourceVersion:"8"})===null);
 ok("arbitrary source grant and public or traversal refused",fail(()=>v6NativeReadingGrant(S,{...table,nativeReadingSources:[{...grant,publicPlacementRequested:true}]},request))&&fail(()=>v6NativeReadingGrant(S,{...table,nativeReadingSources:[{...grant,path:"小說/../外部/a.txt"}]},request)));
 ok("duplicate grant refused",fail(()=>v6NativeReadingGrant(S,{...table,nativeReadingSources:[grant,grant]},request)));
 const realB={...b,allowInitialize:false},t={writerId:"writer",rootId:"root",folderId:"transfer",journalFolderId:"tj"},p={writerId:"writer",rootId:"root",mirrorId:"mirror",journalFolderId:"pj",anchor:[]},cfg={writerId:"writer",isolated:true,nativeReadingApproved:true,bindings:{transfer:t,placement:p,reading:realB,nativeEvidence:e}},inv={writerId:"writer",rootId:"root",folderId:"inv",nativeReadingApproved:true,v6TransferBinding:t,v6PlacementBinding:p,v6ReadingBinding:realB,v6NativeEvidenceBinding:e};
 ok("registered isolated binding only",v6NativeReadingBinding(S,cfg,inv,"writer",[])===realB);
 ok("no self-initialization or target collision",fail(()=>v6NativeReadingBinding(S,{...cfg,bindings:{...cfg.bindings,reading:b}},{...inv,v6ReadingBinding:b},"writer",[]))&&fail(()=>v6NativeReadingBinding(S,cfg,inv,"writer",["reading"])));
 const R=createV6ReadingStore(createV6Reading()),doc={documentId:"src",tabs:[{tabProperties:{tabId:"t.0",title:"主頁"},documentTab:{body:{content:[{paragraph:{elements:[{textRun:{content:"使用者：原文\n"}},{inlineObjectElement:{inlineObjectId:"i"}}]}}]},inlineObjects:{i:{inlineObjectProperties:{embeddedObject:{imageProperties:{contentUri:"TEMPORARY_URI_OMITTED"}}}}}}}]},locator=v6NativeEvidencePlan(doc,true).images[0].locator;
 function fixture(){
  const heads=new Map(),objects=new Map(),dest=new Map();let seq=0;const f={dest,allowed:true,fresh:true,owner:true,writes:0,image:false,version:"7",loss:false};
  const storage={digest,lock:fn=>fn(),head:k=>heads.get(k)||null,setHead:(k,v)=>heads.set(k,clone(v)),put:(s,v)=>{const k="j"+(++seq);objects.set(k,clone(v));return k;},get:k=>objects.get(k)};
  const targetIO={checkBinding:()=>true,digestText:digest,digestBytes:hash,allocateId:()=>"reading"+(++seq),readPrivate:k=>dest.has(k)?clone(dest.get(k)):null,createPrivate:(j,bytes)=>{f.writes++;dest.set(j.objectId,{meta:{id:j.objectId,name:j.name,mime:j.mime,version:"1",ownedByMe:true,shared:false,trashed:false,parents:[b.folderId],appProperties:{novelV6Writer:b.writerId,novelV6Intent:j.key}},bytes});if(f.loss){f.loss=false;throw Error("lost response");}}};
  const source=()=>({sourceId:"src",sourceVersion:f.version,sourceName:"測試",objectId:"proof"+f.version,sha256:digest("source"+f.version),key:digest("key"+f.version),version:"1"});
  const evidence=()=>({status:"NATIVE_READING_EVIDENCE_RECHECKED",kind:"SHARED",doc,source:source(),refs:f.image?[{key:digest("img"),objectId:"img",version:"1",sha256:digest("image")}]:[],images:f.image?{[locator]:{status:"PRIVATE_BYTES_RECHECKED",objectId:"img",sha256:digest("image"),mime:"image/png",signatureVerified:true}}:{},fresh:()=>f.fresh});
  f.journal=()=>buildV6ReadingJournal(S,storage,b,()=>true);
  f.run=(p=grant)=>R.nativeEdition({evidenceBinding:e,targetIO,targetOwnerOnly:()=>f.owner,journal:f.journal(),authorize:()=>f.allowed,evidence,reserve:()=>{}},b,p,{encode:enc});return f;
 }
 let f=fixture(),r=f.run(),first=r.receipt;ok("immutable reading file stored and read back with exact evidence identity",r.status==="READING_EDITION_BYTES_VERIFIED"&&first.sourceStageId==="proof7"&&first.sourceEvidenceKind==="SHARED"&&!first.sourceCurrentVerified&&first.staticAudit.exactApiTextRuns&&f.writes===1);
 ok("repeated same generation returns same actual object",f.run().receipt.objectId===first.objectId&&f.writes===1);
 f.image=true;r=f.run();ok("new verified image generates new immutable edition, previous preserved",r.receipt.objectId!==first.objectId&&r.receipt.evidenceRefs.length===1&&f.dest.has(first.objectId)&&f.writes===2);
 let index=v6ReadingIndexPlan(f.journal().snapshot().rows,"project","line","edition");ok("same version distinct derivations explicitly marked",index.entries.length===2&&index.entries.every(x=>x.alternateDerivations));
 f.version="8";r=f.run({...grant,sourceVersion:"8"});ok("new version distinct key, old editions stay historical",r.receipt.sourceVersion==="8"&&f.writes===3&&v6ReadingIndexPlan(f.journal().snapshot().rows,"project","line","edition").entries.filter(x=>x.latestKnown).every(x=>x.sourceVersion==="8"));
 ok("new generation cannot be reused by older version grant",f.run().status==="NATIVE_READING_LINEAGE_REVIEW"&&f.writes===3);
 f=fixture();f.loss=true;ok("lost write recovered by durable reserved ID without duplicate",fail(()=>f.run())&&f.run().status==="READING_EDITION_BYTES_VERIFIED"&&f.writes===1);
 f.owner=false;ok("target owner permission checked on readback",f.run().status==="READING_HUMAN_EDIT_OR_LOCATION_REVIEW"&&f.writes===1);
 f=fixture();f.fresh=false;ok("changed evidence before write blocked",f.run().status==="NATIVE_READING_LINEAGE_REVIEW"&&f.writes===0);
 f=fixture();f.allowed=false;ok("revoked grant blocks before evidence or write",f.run().status==="NATIVE_READING_GRANT_REVIEW"&&f.writes===0);
 // End-to-end offline composition: real reading journal/store + scheduled grants.
 f=fixture();let cursor=null,scheduledTable=table,last=null;
 const step=()=>v6NativeReadingScheduleStep(S,{current:()=>true,select:fn=>fn(),table:()=>scheduledTable,read:()=>cursor,write:v=>cursor=clone(v),edition:x=>{const p=v6NativeReadingGrant(S,scheduledTable,x.request);if(!p)throw Error("revoked");last=f.run(p);return last;}});
 let result=step(),original=last.receipt.objectId;
 ok("scheduled engine persists actual mock journal and bytes",result.nativeReadingProgress.bytesVerified&&f.writes===1);
 ok("scheduled repeat reuses same immutable edition",step().nativeReadingProgress.bytesVerified&&last.receipt.objectId===original&&f.writes===1);
 f.image=true;ok("scheduled attachment completion preserves old edition",step().nativeReadingProgress.bytesVerified&&last.receipt.objectId!==original&&f.dest.has(original)&&f.writes===2);
 f.version="8";ok("unapproved source version never gets synthesized",!step().nativeReadingProgress.bytesVerified&&f.writes===2);
 scheduledTable={...table,revision:2,digest:"b".repeat(64),nativeReadingSources:[{...grant,sourceVersion:"8"}]};
 ok("new explicitly approved version scheduled and old data retained",step().nativeReadingProgress.bytesVerified&&last.receipt.sourceVersion==="8"&&f.dest.has(original)&&f.writes===3);
 scheduledTable={...scheduledTable,revision:3,digest:"c".repeat(64),nativeReadingSources:[]};ok("revoked scheduled grant no more writes",step().status==="NO_REVIEWED_NATIVE_READING_SOURCES"&&f.writes===3);
 return out;
}

/* 39-B: exact-version, private-only, fair bounded native reading work.
 * A successful historical edition is not a statement about the live source. */
function v6NativeReadingScheduleEnabled(cfg,inv){
 return !!(cfg&&cfg.enabled===true&&cfg.isolated===true&&cfg.bootstrapApproved!==true&&cfg.readingSetupApproved!==true&&cfg.nativeReadingApproved===true&&cfg.nativeReadingScheduleApproved===true&&cfg.lanes?.includes("NATIVE_READING")&&inv?.nativeReadingApproved===true&&inv?.nativeReadingScheduleApproved===true);
}
function v6NativeReadingSchedulePick(S,table,cursor){
 const jobs=[...v6NativeReadingGrants(S,table,true),...v6NativeReadingFollowOwners(S,table)];
 if(cursor!==null&&cursor!==undefined){
  if(cursor.schema!==1||!Number.isSafeInteger(cursor.revision)||cursor.revision<1||!/^[a-f0-9]{64}$/.test(cursor.digest||"")||!Number.isSafeInteger(cursor.next)||cursor.next<0||!Number.isSafeInteger(cursor.round)||cursor.round<0||!Number.isSafeInteger(cursor.total)||cursor.total<0||cursor.total>10000||cursor.total===0&&cursor.next!==0||cursor.total>0&&cursor.next>=cursor.total)throw Error("V6_NATIVE_READING_CURSOR");
  if(cursor.revision>table.revision||cursor.revision===table.revision&&cursor.digest!==table.digest)throw Error("V6_NATIVE_READING_CONTROL_ROLLBACK_OR_CHANGE");
  if(cursor.digest===table.digest&&(cursor.revision!==table.revision||cursor.total!==jobs.length))throw Error("V6_NATIVE_READING_CURSOR_MISMATCH");
 }
 const same=cursor?.digest===table.digest,next=same?cursor.next:0,round=same?cursor.round:0;
 if(!jobs.length)return {request:null,cursor:{schema:1,revision:table.revision,digest:table.digest,next:0,round:0,total:0}};
 if(round>=Number.MAX_SAFE_INTEGER-1)throw Error("V6_NATIVE_READING_ROUND");
 const p=jobs[next],after=(next+1)%jobs.length;
 return {request:{sourceId:p.sourceId,sourceVersion:p.sourceVersion,sourceKind:p.sourceKind},cursor:{schema:1,revision:table.revision,digest:table.digest,next:after,round:round+(after===0?1:0),total:jobs.length}};
}
function v6NativeReadingScheduleStep(S,env){
 const out=(status,attempted=false,bytesVerified=false,retryAt=0)=>({status,overall:"PARTIAL",nativeReadingProgress:{attempted,bytesVerified,historyOnly:true,currentSourceVerified:false},...(retryAt>0?{retryAt}:{})});
 if(!env.current())return out("NATIVE_READING_SELECTION_CHANGED");
 const selected=env.select(()=>{
  if(!env.current())return null;
  const table=env.table(),pick=v6NativeReadingSchedulePick(S,table,env.read());
  if(!env.current())return null;
  env.write(pick.cursor);
  return {request:pick.request,digest:table.digest,revision:table.revision};
 });
 if(!selected||!env.current())return out("NATIVE_READING_SELECTION_CHANGED");
 if(!selected.request)return out("NO_REVIEWED_NATIVE_READING_SOURCES");
 // Advance before the worker so a failed source cannot starve the next one.
 // The immutable edition receipt, not the cursor, is the write/retry authority.
 try{
  const result=env.edition(selected);
  const status=typeof result?.status==="string"&&/^[A-Z][A-Z0-9_]{0,79}$/.test(result.status)?result.status:"NATIVE_READING_RESULT_REVIEW";
  const verified=status==="READING_EDITION_BYTES_VERIFIED"&&result?.receipt?.phase==="VERIFIED"&&result.receipt.authority==="DERIVED_ONLY"&&result.receipt.representation==="NATIVE_STRUCTURE_READING"&&result.receipt.sourceId===selected.request.sourceId&&(selected.request.sourceVersion==="CURRENT"?/^[0-9]{1,40}$/.test(result.resolvedVersion||"")&&result.receipt.sourceVersion===result.resolvedVersion:result.receipt.sourceVersion===selected.request.sourceVersion)&&result.receipt.sourceEvidenceKind===selected.request.sourceKind;
  if(status==="READING_EDITION_BYTES_VERIFIED"&&!verified)return out("NATIVE_READING_RESULT_REVIEW",true);
  return out(status,true,verified,Number(result?.retryAt)||0);
 }catch(e){return out(e?.v5Deferred?"PROVIDER_DEFERRED":"NATIVE_READING_JOB_REVIEW",true,false,Number(e?.retryAt)||0);}
}
function novelV6NativeReadingLane_(cfg,budget,atomic){
 const props=PropertiesService.getScriptProperties(),S=NovelV5Store,key="NOVEL_V6_NATIVE_READING_CURSOR";
 const names=["NOVEL_V6_RUNTIME_CONFIG","NOVEL_RULE_INVENTORY_CONFIG","NOVEL_V6_READING_SETUP_PROGRESS","NOVEL_V6_RUNTIME_JOBS_BINDING","NOVEL_V6_SHARED_PRESERVATION_CONTROL_BINDING","NOVEL_RULE_INVENTORY_STORAGE_BINDING","NOVEL_V6_NATIVE_SETUP_PROGRESS","NOVEL_V6_BOOTSTRAP_PROGRESS","NOVEL_V6_GITHUB_READING_BINDING","NOVEL_V6_SCOPE_POLICY_BINDING","NOVEL_V6_ROUTE_TABLE_BINDING","NOVEL_V6_LEGACY_INDEX_BINDING","NOVEL_V6_SYNTHETIC_FIXTURE_BINDING"],raw=Object.fromEntries(names.map(k=>[k,props.getProperty(k)])),inv=JSON.parse(raw.NOVEL_RULE_INVENTORY_CONFIG||"null"),setup=JSON.parse(raw.NOVEL_V6_READING_SETUP_PROGRESS||"null");
 const current=()=>novelV5ActiveBudget_===budget&&S.canonical(JSON.parse(raw.NOVEL_V6_RUNTIME_CONFIG||"null"))===S.canonical(cfg)&&names.every(k=>props.getProperty(k)===raw[k]);
 if(!v6NativeReadingScheduleEnabled(cfg,inv)||!cfg.bindings?.reading||!setup||!v6ReadingSetupReady(cfg,inv,setup)||!current())return {status:"NATIVE_READING_SCHEDULE_APPROVAL_REQUIRED",overall:"PARTIAL"};
 let held=false;
 return v6NativeReadingScheduleStep(S,{current,select:fn=>atomic(()=>{held=true;try{return fn();}finally{held=false;}}),table:()=>novelV6FixedControl_("NOVEL_V6_RUNTIME_JOBS_BINDING",budget,()=>held),read:()=>JSON.parse(props.getProperty(key)||"null"),write:v=>{if(!held||!current())throw Error("V6_NATIVE_READING_CURSOR_RACE");const s=JSON.stringify(v);props.setProperty(key,s);if(props.getProperty(key)!==s)throw Error("V6_NATIVE_READING_CURSOR_READBACK");},edition:selected=>novelV6NativeReadingEdition_(selected.request,budget,{digest:selected.digest,revision:selected.revision,current})});
}
function testV6NativeReadingSchedule(S){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},fails=f=>{try{f();return false}catch(e){return true}},clone=x=>JSON.parse(JSON.stringify(x)),p={sourceId:"a",sourceVersion:"7",sourceKind:"OWNER",projectId:"project",lineId:"line",editionId:"edition",path:"小說/作品/原稿.txt",chapter:null,category:"conversation",roles:[],privateApproved:true,publicPlacementRequested:false},q={...p,sourceVersion:"8"},z={...p,sourceId:"b",sourceKind:"SHARED"},table={schema:1,ownerApproved:true,revision:1,digest:"a".repeat(64),nativeReadingSources:[p,q,z]},cfg={enabled:true,isolated:true,nativeReadingApproved:true,nativeReadingScheduleApproved:true,lanes:["NATIVE_READING"]},inv={nativeReadingApproved:true,nativeReadingScheduleApproved:true};
 ok("explicit dual schedule opt in",v6NativeReadingScheduleEnabled(cfg,inv)&&!v6NativeReadingScheduleEnabled({...cfg,nativeReadingScheduleApproved:false},inv)&&!v6NativeReadingScheduleEnabled(cfg,{...inv,nativeReadingScheduleApproved:false}));
 ok("disabled setup cannot schedule",!v6NativeReadingScheduleEnabled({...cfg,enabled:false},inv)&&!v6NativeReadingScheduleEnabled({...cfg,readingSetupApproved:true},inv));
 let a=v6NativeReadingSchedulePick(S,table,null),b=v6NativeReadingSchedulePick(S,table,a.cursor),c=v6NativeReadingSchedulePick(S,table,b.cursor),d=v6NativeReadingSchedulePick(S,table,c.cursor);
 ok("one exact grant per turn in fair repeatable order",a.request.sourceVersion==="7"&&b.request.sourceVersion==="8"&&c.request.sourceKind==="SHARED"&&d.request.sourceVersion==="7"&&c.cursor.round===1);
 ok("no version synthesis",Object.keys(a.request).sort().join(",")==="sourceId,sourceKind,sourceVersion"&&v6NativeReadingGrant(S,table,{...a.request,sourceVersion:"9"})===null);
 ok("duplicate and public grants fail before selecting",fails(()=>v6NativeReadingSchedulePick(S,{...table,nativeReadingSources:[p,p]},null))&&fails(()=>v6NativeReadingSchedulePick(S,{...table,nativeReadingSources:[{...p,publicPlacementRequested:true}]},null)));
 ok("same revision different digest rejected",fails(()=>v6NativeReadingSchedulePick(S,{...table,digest:"b".repeat(64)},a.cursor)));
 const newer={...table,revision:2,digest:"b".repeat(64),nativeReadingSources:[z,q]};
 const n=v6NativeReadingSchedulePick(S,newer,a.cursor);
 ok("new control revision restarts at newly reviewed grants",n.request.sourceId==="b"&&n.cursor.total===2&&n.cursor.round===0);
 ok("control rollback rejected",fails(()=>v6NativeReadingSchedulePick(S,table,n.cursor)));
 ok("invalid cursor rejected",fails(()=>v6NativeReadingSchedulePick(S,table,{...a.cursor,next:3})));
 const empty=v6NativeReadingSchedulePick(S,{...table,nativeReadingSources:[]},null);
 ok("empty list has explicit zero cursor and no job",empty.request===null&&empty.cursor.total===0);
 function fixture(){
  const f={state:null,table,live:true,held:false,calls:[],writes:0};
  f.env={current:()=>f.live,select:fn=>{f.held=true;try{return fn();}finally{f.held=false;}},table:()=>{if(!f.held)throw Error("not held");return f.table;},read:()=>clone(f.state),write:v=>{if(!f.held)throw Error("not held");f.writes++;f.state=clone(v);},edition:s=>{if(f.held)throw Error("nested lock");f.calls.push(s.request);return {status:"READING_EDITION_BYTES_VERIFIED",receipt:{phase:"VERIFIED",authority:"DERIVED_ONLY",representation:"NATIVE_STRUCTURE_READING",sourceId:s.request.sourceId,sourceVersion:s.request.sourceVersion,sourceEvidenceKind:s.request.sourceKind,objectId:"SECRET",html:"SECRET"}};}};
  f.step=()=>v6NativeReadingScheduleStep(S,f.env);return f;
 }
 let f=fixture(),x=f.step();ok("one private edition outside selection lock and sanitized result",f.calls.length===1&&f.writes===1&&x.nativeReadingProgress.bytesVerified===true&&!JSON.stringify(x).includes("SECRET")&&!x.nativeReadingProgress.currentSourceVerified);
 f=fixture();f.env.edition=()=>{throw Error("SECRET")};x=f.step();ok("failed job advances cursor for fairness without leaking error",x.status==="NATIVE_READING_JOB_REVIEW"&&f.state.next===1&&!JSON.stringify(x).includes("SECRET"));
 f=fixture();f.env.edition=()=>{const e=Error("quota");e.v5Deferred=true;e.retryAt=5000;throw e;};x=f.step();ok("provider cooldown retained",x.status==="PROVIDER_DEFERRED"&&x.retryAt===5000);
 f=fixture();f.env.edition=()=>({status:"READING_EDITION_BYTES_VERIFIED",receipt:{phase:"VERIFIED"}});ok("unsubstantiated success rejected",f.step().status==="NATIVE_READING_RESULT_REVIEW");
 f=fixture();f.env.edition=()=>({status:"MISSING_RECEIPT",privatePath:"SECRET"});x=f.step();ok("missing evidence not counted as success",!x.nativeReadingProgress.bytesVerified&&!JSON.stringify(x).includes("SECRET"));
 f=fixture();f.env.write=()=>{f.live=false;};ok("control change after selection prevents edition",f.step().status==="NATIVE_READING_SELECTION_CHANGED"&&f.calls.length===0);
 f=fixture();f.table={...table,nativeReadingSources:[]};ok("empty approval list never invokes edition",f.step().status==="NO_REVIEWED_NATIVE_READING_SOURCES"&&f.calls.length===0);
 f=fixture();f.env.edition=()=>({status:"READING_HISTORICAL_ONLY",receipt:{phase:"VERIFIED"}});ok("historical-only not counted as verified current job",!f.step().nativeReadingProgress.bytesVerified);
 return out;
}

function testV6NativeReadingFollowOwners(S){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n);},fails=f=>{try{f();return false;}catch(e){return true;}};
 const p={sourceId:"doc",sourceVersion:"CURRENT",sourceKind:"OWNER",projectId:"project",lineId:"line",editionId:"edition",path:"小說/作品/原稿.txt",chapter:null,category:"conversation",roles:[],privateApproved:true,publicPlacementRequested:false},
 n={sourceId:"doc",sourceParentId:"parent",sourceName:"原稿",privateApproved:true,captureImages:false,captureRevisionExports:false},
 t={schema:1,ownerApproved:true,revision:1,digest:"a".repeat(64),nativeReadingSources:[],nativeReadingFollowOwners:[p],nativeSources:[n]},
 req={sourceId:"doc",sourceVersion:"CURRENT",sourceKind:"OWNER"},m={id:"doc",mime:"application/vnd.google-apps.document",name:"原稿",version:"7",ownedByMe:true,shared:false,trashed:false,parents:["parent"],canDownload:true};
 let meta=m,allowed=true,denied=false,reads=0;
 const resolve=(table=t,request=req)=>v6NativeReadingResolve(S,table,request,()=>{reads++;return meta;},()=>allowed,()=>denied);
 ok("explicit continuing owner yields exact current grant",resolve().sourceVersion==="7");
 const rootTable={...t,nativeSources:[{...n,sourceParentId:"root"}]},rootDoc={...m,parents:["root"]},rootDeny=id=>["root","managed"].includes(id),rootParentDeny=id=>id!=="root"&&rootDeny(id);
 ok("approved My Drive root document can follow current version",v6NativeReadingResolve(S,rootTable,req,()=>rootDoc,()=>true,rootDeny,rootParentDeny)?.sourceVersion==="7");
 ok("root exception does not authorize the root object itself",v6NativeReadingResolve(S,{...rootTable,nativeReadingFollowOwners:[{...p,sourceId:"root"}],nativeSources:[{...n,sourceId:"root",sourceParentId:"root"}]},{...req,sourceId:"root"},()=>{throw Error("root must not be read");},()=>true,rootDeny,rootParentDeny)===null);
 ok("root exception does not admit a moved source",v6NativeReadingResolve(S,rootTable,req,()=>({...rootDoc,parents:["other"]}),()=>true,rootDeny,rootParentDeny)===null);
 ok("root exception does not admit managed folder children",v6NativeReadingResolve(S,{...rootTable,nativeSources:[{...n,sourceParentId:"managed"}]},req,()=>({...rootDoc,parents:["managed"]}),()=>true,rootDeny,rootParentDeny)===null);
 ok("root exception still requires private permission",v6NativeReadingResolve(S,rootTable,req,()=>rootDoc,()=>false,rootDeny,rootParentDeny)===null);
 meta={...m,version:"8"};ok("new version resolves without modifying grant",resolve().sourceVersion==="8"&&p.sourceVersion==="CURRENT");
 for(const [k,v] of Object.entries({shared:true,ownedByMe:false,trashed:true,driveId:"shared-drive",name:"renamed",mime:"text/plain",parents:["other"],canDownload:false,version:"CURRENT",id:"other"})){meta={...m,[k]:v};ok("reject changed "+k,resolve()===null);}
 meta=m;allowed=false;ok("permission list must remain owner only",resolve()===null);allowed=true;denied=true;const count=reads;ok("excluded ID never read",resolve()===null&&reads===count);denied=false;
 ok("removed grant does not read source",resolve({...t,nativeReadingFollowOwners:[]})===null&&reads===count);
 ok("private source authorization required",fails(()=>resolve({...t,nativeSources:[{...n,privateApproved:false}]})));
 ok("no shared automatic authorization",fails(()=>resolve({...t,nativeReadingFollowOwners:[{...p,sourceKind:"SHARED"}]})));
 ok("no publication or duplicate ambiguity",fails(()=>resolve({...t,nativeReadingFollowOwners:[{...p,publicPlacementRequested:true}]}))&&fails(()=>resolve({...t,nativeReadingSources:[{...p,sourceVersion:"7"}]})));
 ok("exact shared grant remains exact",v6NativeReadingResolve(S,{...t,nativeReadingSources:[{...p,sourceId:"shared",sourceKind:"SHARED",sourceVersion:"9"}]},{sourceId:"shared",sourceKind:"SHARED",sourceVersion:"9"},()=>{throw Error("unexpected source read");},()=>false,()=>true).sourceVersion==="9");
 let state=null, calls=0;
 const env={current:()=>true,select:f=>f(),table:()=>t,read:()=>state,write:v=>{state=v;},edition:selected=>{calls++;const g=resolve(t,selected.request);return {status:"READING_EDITION_BYTES_VERIFIED",resolvedVersion:g.sourceVersion,receipt:{phase:"VERIFIED",authority:"DERIVED_ONLY",representation:"NATIVE_STRUCTURE_READING",sourceId:g.sourceId,sourceVersion:g.sourceVersion,sourceEvidenceKind:"OWNER"}};}};
 ok("scheduler selects follow marker and verifies resolved version",v6NativeReadingScheduleStep(S,env).nativeReadingProgress.bytesVerified&&calls===1);
 env.edition=()=>({status:"READING_EDITION_BYTES_VERIFIED",resolvedVersion:"8",receipt:{phase:"VERIFIED",authority:"DERIVED_ONLY",representation:"NATIVE_STRUCTURE_READING",sourceId:"doc",sourceVersion:"7",sourceEvidenceKind:"OWNER"}});
 ok("unmatched resolved receipt rejected",v6NativeReadingScheduleStep(S,env).status==="NATIVE_READING_RESULT_REVIEW");
 return out;
}

/* Provider-observed paragraph.bullet regression; no real document data. */
function testV6NativeReadingRealShape(){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},R=createV6NativeReading(),p=(elements,extra={})=>({paragraph:{elements,...extra}}),run=content=>({textRun:{content}}),b={listId:"list"},levels=[{glyphType:"DECIMAL",startNumber:1,glyphFormat:"%0."}],doc={documentId:"synthetic",tabs:[{tabProperties:{tabId:"t.0",title:"主頁"},documentTab:{body:{content:[p([run("甲\n")],{bullet:b}),p([run("乙\n")],{bullet:b}),p([run("使用者：原文"),{footnoteReference:{footnoteId:"note",footnoteNumber:"1"}},run("\n")]),p([{...run("建議文字\n"),suggestedInsertionIds:["s"]}]),p([run("回覆"),{footnoteReference:{footnoteId:"note"}},run("：不能拼接角色\n")])]},lists:{list:{listProperties:{nestingLevels:levels}}},footnotes:{note:{content:[p([run("註腳原文\n")])]}}}}]},r={sourceId:"synthetic",sourceName:"測試",sourceVersion:"1",objectId:"proof",sha256:"a".repeat(64)},profile={kind:"conversation",roles:[{label:"使用者",kind:"user"},{label:"回覆",kind:"assistant"}]};
 const v=R.render(doc,r,{},profile);
 ok("provider paragraph bullet recognized",v.counts.listItems===2&&v.html.includes('class="list-label">1.</span>')&&v.html.includes('class="list-label">2.</span>'));
 ok("speaker prefix before inline footnote recognized",v.html.includes('speaker speaker-user')&&v.counts.footnoteRefs===2);
 ok("speaker across special element is not guessed",!v.html.includes('speaker speaker-assistant'));
 ok("element-level suggestion text retained in original location",v.html.includes('native-run suggestedinsertion')&&v.unsupportedTextRuns===0&&v.staticAudit.exactApiTextRuns);
 ok("footnote content not dropped",v.html.includes("註腳原文"));
 const other=JSON.parse(JSON.stringify(doc));other.tabs[0].documentTab.body.content[0].paragraph.paragraphStyle={bullet:{listId:"other"}};
 ok("conflicting list representations explicitly noted",R.render(other,r,{},profile).html.includes("清單標記互相矛盾"));
 return out;
}

/* Private stable Google Docs entry -> verified immutable HTML index.
 * No public publishing, source edits or old edition overwrites. */
function v6ReadingEntryName(scope,key){
 return "閱讀入口_"+[scope.projectId,scope.lineId,scope.editionId].join("_").slice(0,100)+"_"+key.slice(0,12);
}

/* Route-derived metadata is private, independent of publication and Canon. */
function v6RouteNativeGrant61(cfg,job,version,g,routes){
 const q=g?.route;
 if(cfg?.privateRouteReadingApproved!==true||cfg.isolated!==true||job?.privateApproved!==true||job.privateCollisionPreservation===true||typeof job.autoRouteKey!=="string"||job.sourceVersion!==version||g?.privateApproved!==true||q?.status!=="ROUTED"||q.routeKey!==job.autoRouteKey||q.revision!==job.autoRouteRevision||routes?.revision!==q.revision||!Array.isArray(routes.rules))return null;
 const found=routes.rules.filter(r=>r.key===q.routeKey);if(found.length!==1)return null;const r=found[0];
 if(r.reviewed!==true||r.projectId!==q.projectId||r.lineId!==q.lineId||!["parallel","unselected"].includes(r.edition)||!["chapter","plain"].includes(r.layout))return null;
 const p={sourceId:job.sourceId,sourceVersion:version,sourceKind:"OWNER",projectId:r.projectId,lineId:r.lineId,editionId:r.edition,path:q.path,chapter:r.layout==="chapter"?q.chapter:null,category:r.layout==="chapter"?"chapter":"mixed",roles:[],privateApproved:true,publicPlacementRequested:false};
 return v6NativeReadingGrantValid(p)?p:null;
}
function v6RunRouteNativeReading61(worker,job,version){
 const out=(status,verified=false,retryAt=0)=>({status,overall:"PARTIAL",nativeReadingProgress:{attempted:true,bytesVerified:verified,historyOnly:true,currentSourceVerified:false},...(retryAt>0?{retryAt}:{})});
 try{const r=worker(),p=r?.grant,q=r?.receipt,verified=r?.status==="READING_EDITION_BYTES_VERIFIED"&&p&&q?.phase==="VERIFIED"&&q.authority==="DERIVED_ONLY"&&q.representation==="NATIVE_STRUCTURE_READING"&&q.sourceEvidenceKind==="OWNER"&&q.sourceId===job.sourceId&&q.sourceVersion===version&&["projectId","lineId","editionId","path","chapter","category"].every(k=>q[k]===p[k]);
 return out(verified?"READING_EDITION_BYTES_VERIFIED":r?.status==="READING_EDITION_BYTES_VERIFIED"?"NATIVE_ROUTE_READING_RECEIPT_REVIEW":typeof r?.status==="string"&&/^[A-Z][A-Z0-9_]{0,79}$/.test(r.status)?r.status:"NATIVE_ROUTE_READING_REVIEW",!!verified,Number(r?.retryAt)||0);
 }catch(e){return out(e?.v5Deferred?"PROVIDER_DEFERRED":"NATIVE_ROUTE_READING_REVIEW",false,Number(e?.retryAt)||0);}
}
/* Project the currently observed approved route claims; never invent a
 * transfer receipt. Historical reading versions remain separate. */
function v6RouteReadingIndexPlan61(S,core,format,table,routes,snapshot,excluded){
 const routeBy=new Map(routes.rules.map(r=>[r.key,r])),raw=table.autoDrive||[],native=v6NativeSourcePolicy(table,routes),scopeMap=new Map(),profiles=new Map();
 const addScope=p=>{const r=routeBy.get(p.routeKey),s={projectId:r.projectId,lineId:r.lineId,editionId:r.edition};scopeMap.set(S.canonical(s),s);};
 const exactDrive=new Set((table.jobs||[]).filter(j=>j?.lane==="DRIVE").map(j=>S.canonical([j.sourceId,j.representation])));
 const d=v6AutomaticDriveJobs(core,format,snapshot,routes,raw,excluded).jobs.filter(j=>!exactDrive.has(S.canonical([j.sourceId,j.representation]))),n=v6NativeDiscover(core,format,table,snapshot,routes,excluded).filter(j=>typeof j.autoRouteKey==="string");
 for(const p of raw)if(p.representations.includes("RAW"))addScope(p);
 for(const p of native.auto)addScope(p);
 const rows=snapshot.ledger.rows,folders=Object.create(null);for(const [k,r] of Object.entries(rows))if(r.mime==="application/vnd.google-apps.folder")folders[k]=r;
 const cfg={isolated:true,privateRouteReadingApproved:true};
 function add(j,rep){
  const q=core.resolve(routes,rows[j.sourceId],folders),r=routeBy.get(j.autoRouteKey),p=rep==="RAW"?(q.status==="ROUTED"&&q.routeKey===j.autoRouteKey&&q.revision===j.autoRouteRevision&&q.path===j.autoPath&&r?.reviewed===true?{projectId:r.projectId,lineId:r.lineId,editionId:r.edition,path:q.path,chapter:r.layout==="chapter"?q.chapter:null,category:r.layout==="chapter"?"chapter":"mixed"}:null):v6RouteNativeGrant61(cfg,j,j.sourceVersion,{privateApproved:true,route:q},routes);
  if(!p)return;
  const k=S.canonical([j.sourceId,rep]);if(profiles.has(k))throw Error("V6_ROUTE_READING_INDEX_AMBIGUOUS");
  profiles.set(k,{projectId:p.projectId,lineId:p.lineId,editionId:p.editionId,path:p.path,chapter:p.chapter,category:p.category,representation:rep,version:j.sourceVersion});
 }
 for(const j of d)if(j.representation==="RAW"&&["text/plain","text/markdown","application/json"].includes(rows[j.sourceId]?.mime))add(j,"RAW");
 for(const j of n)add(j,"NATIVE_STRUCTURE_READING");
 return {scopes:[...scopeMap.values()],profiles};
}
function v6RouteReadingIndexRows61(S,plan,scope,rows){
 const keys=["projectId","lineId","editionId"],cmp=(a,b)=>{a=a.replace(/^0+(?=\d)/,"");b=b.replace(/^0+(?=\d)/,"");return a.length-b.length||(a<b?-1:a>b?1:0);};
 if(!plan.scopes.some(s=>S.canonical(s)===S.canonical(scope)))return [];
 return rows.filter(r=>{
  if(r.kind!=="EDITION"||r.authority!=="DERIVED_ONLY"||!["RAW","NATIVE_STRUCTURE_READING"].includes(r.representation)||r.representation==="NATIVE_STRUCTURE_READING"&&r.sourceEvidenceKind!=="OWNER"||!keys.every(k=>r[k]===scope[k])||!/^[0-9]{1,40}$/.test(r.sourceVersion||""))return false;
  const p=plan.profiles.get(S.canonical([r.sourceId,r.representation]));
  return !!p&&/^[0-9]{1,40}$/.test(p.version||"")&&cmp(r.sourceVersion,p.version)<=0&&[...keys,"path","chapter","category"].every(k=>r[k]===p[k]);
 }).map(r=>({...r,sourceObservedVersion:plan.profiles.get(S.canonical([r.sourceId,r.representation])).version}));
}
function testV6RouteReading61(S){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},fails=f=>{try{f();return false}catch(e){return true}},cfg={isolated:true,privateRouteReadingApproved:true},prefix="小說/P/01_章節/GEMINI_120章起",rule={key:"r",kind:"folder",sourceId:"src",parentId:"root",sourceName:"Gemini",destination:prefix,layout:"chapter",format:"auto",reviewed:true,projectId:"p",lineId:"l",edition:"parallel",firstChapter:120},routes={schema:1,revision:2,rules:[rule]},policy={routeKey:"r",routeRevision:2,privateApproved:true,captureImages:true,captureRevisionExports:true},table={autoNative:[policy],autoDrive:[{routeKey:"r",routeRevision:2,privateApproved:true,publicPlacementRequested:false,representations:["RAW","NATIVE_TEXT","NATIVE_DOCX"]}]},folder=(id,name,parent)=>({id,name,mime:"application/vnd.google-apps.folder",version:"1",parents:[parent],epoch:"e"}),file=(id,name,mime,parent="src")=>({id,name,mime,version:"7",parents:[parent],epoch:"e",originMeta:{ownedByMe:true,shared:false,trashed:false,tags:{}}}),rows={src:folder("src","Gemini","root"),mirror:folder("mirror","小說","root"),doc:file("doc","121_章","application/vnd.google-apps.document"),raw:file("raw","122_章.txt","text/plain"),img:file("img","picture.png","image/png","root")},snapshot={ledger:{scope:"user",phase:"LIVE",complete:true,rows,epoch:"e",revision:1},binding:{rootId:"root",mirrorId:"mirror",anchor:[{id:"mirror",name:"小說"}]},observed:{inventoryRevision:1,epoch:"e",sharedRosterEmpty:true},artifactView:null};
 const discover=(t=table,r=routes,s=snapshot,e=[])=>v6RouteReadingIndexPlan61(S,createRuleCore(),createV6FormatPolicy(),t,r,s,e),p=discover(),scope={projectId:"p",lineId:"l",editionId:"parallel"},native=p.profiles.get(S.canonical(["doc","NATIVE_STRUCTURE_READING"])),raw=p.profiles.get(S.canonical(["raw","RAW"]));
 ok("real route planner projects RAW and native structure, not image",p.scopes.length===1&&p.profiles.size===2&&native?.chapter===121&&raw?.chapter===122);
 const exact=discover({...table,jobs:[{lane:"DRIVE",sourceId:"raw",representation:"RAW",privateApproved:false}]});
 ok("explicit transfer override suppresses automatic RAW reading link without suppressing native",!exact.profiles.has(S.canonical(["raw","RAW"]))&&exact.profiles.has(S.canonical(["doc","NATIVE_STRUCTURE_READING"])));
 const j=v6NativeDiscover(createRuleCore(),createV6FormatPolicy(),table,snapshot,routes,[])[0],q=createRuleCore().resolve(routes,rows.doc,rows),g={privateApproved:true,route:q},grant=(c=cfg,job=j,v="7",x=g,r=routes)=>v6RouteNativeGrant61(c,job,v,x,r),a=grant();
 ok("current native grant has private route identity and no publication",a.sourceId==="doc"&&a.sourceVersion==="7"&&a.path===native.path&&a.publicPlacementRequested===false);
 ok("unapproved or explicit nonroute native source denied",!grant({...cfg,privateRouteReadingApproved:false})&&!grant(cfg,{...j,autoRouteKey:undefined}));
 ok("version, route revision and project mismatch blocked",!grant(cfg,j,"8")&&!grant(cfg,j,"7",g,{...routes,revision:3})&&!grant(cfg,j,"7",{...g,route:{...q,projectId:"other"}}));
 const result={status:"READING_EDITION_BYTES_VERIFIED",grant:a,receipt:{...a,phase:"VERIFIED",authority:"DERIVED_ONLY",representation:"NATIVE_STRUCTURE_READING",sourceEvidenceKind:"OWNER"}};
 ok("native receipt checked and health redacted",v6RunRouteNativeReading61(()=>result,j,"7").nativeReadingProgress.bytesVerified&&!JSON.stringify(v6RunRouteNativeReading61(()=>result,j,"7")).includes(native.path));
 ok("wrong receipt rejected",!v6RunRouteNativeReading61(()=>({...result,receipt:{...result.receipt,sourceVersion:"6"}}),j,"7").nativeReadingProgress.bytesVerified);
 ok("missing evidence not success",!v6RunRouteNativeReading61(()=>({status:"MISSING_RECEIPT"}),j,"7").nativeReadingProgress.bytesVerified);
 ok("provider cooldown survives",v6RunRouteNativeReading61(()=>{const e=Error("wait");e.v5Deferred=true;e.retryAt=22;throw e},j,"7").retryAt===22);
 const edition=(id,v,profile,extra={})=>({kind:"EDITION",authority:"DERIVED_ONLY",sourceId:id,sourceVersion:v,...scope,path:profile.path,chapter:profile.chapter,category:profile.category,representation:profile.representation,sourceEvidenceKind:id==="doc"?"OWNER":null,...extra}),history=[edition("doc","6",native),edition("doc","7",native),edition("raw","7",raw),edition("doc","8",native),edition("raw","7",raw,{path:"小說/Other/x.txt"}),edition("doc","7",native,{sourceEvidenceKind:"SHARED"}),edition("raw","7",raw,{editionId:"other"})];
 const filter=(plan=p,s=scope,items=history)=>v6RouteReadingIndexRows61(S,plan,s,items);
 ok("index retains history and excludes future/moved/shared/other branch",filter().length===3);
 ok("route reading rows carry current observed source version separately",filter().every(x=>x.sourceObservedVersion==="7")&&filter().find(x=>x.sourceVersion==="6").sourceObservedVersion==="7");
 ok("explicit native deny wins",filter(discover({...table,nativeSources:[{sourceId:"doc",privateApproved:false}]})).length===1);
 ok("revoked RAW rule removes index link",filter(discover({...table,autoDrive:[]})).length===2);
 ok("excluded sources not indexed",filter(discover(table,routes,snapshot,["raw","doc"])).length===0);
 ok("revoked policy removes scope",discover({autoDrive:[],autoNative:[]}).scopes.length===0&&filter(discover({autoDrive:[],autoNative:[]})).length===0);
 ok("unresolved in same route still blocks claims",discover(table,routes,{...snapshot,ledger:{...snapshot.ledger,rows:{...rows,img:file("img","picture.png","image/png")}}}).profiles.size===0);
 ok("stale rule, incomplete inventory, shared roster fail closed",fails(()=>discover({...table,autoNative:[{...policy,routeRevision:1}]}))&&fails(()=>discover(table,routes,{...snapshot,ledger:{...snapshot.ledger,complete:false}}))&&fails(()=>discover(table,routes,{...snapshot,observed:{...snapshot.observed,sharedRosterEmpty:false}})));
 const start=v6PrivateStartConfig49({revision:1,enabled:false,publicWritesEnabled:false,scheduleApproved:false,isolated:true,bindings:{git:{enabled:false,ownerApproved:false},reading:{},native:{},nativeEvidence:{}}});
 ok("prepared startup rotates private native and entry without public writes",start.lanes.includes("ROUTE_NATIVE_READING")&&start.lanes.includes("READING_ENTRY")&&start.publicWritesEnabled===false);
 ok("legacy approval path remains separate",v6ReadingEntryEnabled(start,{v6ReadingBinding:{}})&&!v6ReadingEntryEnabled({...start,privateRouteReadingApproved:false},{v6ReadingBinding:{}}));
 return out;
}

function v6ReadingEntryExplicitEnabled61(cfg,inv){
 return !!(cfg?.enabled===true&&cfg.isolated===true&&cfg.nativeReadingApproved===true&&cfg.nativeReadingEntryApproved===true&&cfg.lanes?.includes("READING_ENTRY")&&inv?.nativeReadingApproved===true&&inv.nativeReadingEntryApproved===true);
}
function v6ReadingEntryEnabled(cfg,inv){
 return v6ReadingEntryExplicitEnabled61(cfg,inv)||!!(cfg?.enabled===true&&cfg.isolated===true&&cfg.privateRouteReadingApproved===true&&cfg.lanes?.includes("READING_ENTRY")&&cfg.bindings?.reading&&inv?.v6ReadingBinding);
}
function v6ReadingEntryScopes(S,table){
 v6NativeReadingFollowOwners(S,table);
 const scopes=table.nativeReadingEntryScopes===undefined?[]:table.nativeReadingEntryScopes,seen=new Set();
 if(!Array.isArray(scopes)||scopes.length>512)throw Error("V6_READING_ENTRY_SCOPE");
 for(const s of scopes){
  if(!s||Object.keys(s).sort().join(",")!=="editionId,lineId,projectId"||![s.projectId,s.lineId,s.editionId].every(v6SharedFileId))throw Error("V6_READING_ENTRY_SCOPE");
  const k=S.canonical(s);if(seen.has(k))throw Error("V6_READING_ENTRY_DUPLICATE");seen.add(k);
 }
 return scopes.slice().sort((a,b)=>{const x=S.canonical(a),y=S.canonical(b);return x<y?-1:x>y?1:0;});
}
function v6ReadingEntryRows(S,table,sharedTable,scope,rows){
 const scopes=v6ReadingEntryScopes(S,table),same=(a,b)=>S.canonical(a)===S.canonical(b);
 if(!scopes.some(x=>same(x,scope)))throw Error("V6_READING_ENTRY_REVOKED");
 const own=v6NativeSourcePolicy({...table,autoNative:[]},null).exact.filter(x=>x.privateApproved===true),owned=new Set(own.map(x=>x.sourceId));
 const shared=sharedTable?v6SharedPreservationJobs(S,sharedTable).filter(x=>x.representation==="DOCS_EVIDENCE_BUNDLE"):[],sharedKeys=new Set(shared.map(x=>S.canonical([x.sourceId,x.sourceVersion])));
 const grants=[...v6NativeReadingGrants(S,table,true),...v6NativeReadingFollowOwners(S,table)].filter(g=>["projectId","lineId","editionId"].every(k=>g[k]===scope[k]));
 const by=new Map();
 for(const g of grants){
  if(g.sourceKind==="OWNER"&&!owned.has(g.sourceId)||g.sourceKind==="SHARED"&&!sharedKeys.has(S.canonical([g.sourceId,g.sourceVersion])))continue;
  by.set(S.canonical([g.sourceId,g.sourceKind,g.sourceVersion]),g);
 }
 return rows.filter(r=>{
  if(r.kind!=="EDITION"||r.representation!=="NATIVE_STRUCTURE_READING"||r.authority!=="DERIVED_ONLY"||!["projectId","lineId","editionId"].every(k=>r[k]===scope[k]))return false;
  const g=by.get(S.canonical([r.sourceId,r.sourceEvidenceKind,r.sourceVersion]))||by.get(S.canonical([r.sourceId,r.sourceEvidenceKind,"CURRENT"]));
  return !!g&&r.path===g.path&&r.chapter===g.chapter&&r.category===g.category;
 });
}
function v6ReadingEntryDocument(doc){
 if(!doc||typeof doc.revisionId!=="string"||!doc.revisionId||!Array.isArray(doc.tabs)||doc.tabs.length!==1)throw Error("V6_READING_ENTRY_DOC_SHAPE");
 const tab=doc.tabs[0],t=tab.documentTab,tabId=tab.tabProperties?.tabId;
 if(!tabId||tab.childTabs?.length||!t||["headers","footers","footnotes","inlineObjects","positionedObjects","lists","namedRanges"].some(k=>Object.keys(t[k]||{}).length)||!Array.isArray(t.body?.content))throw Error("V6_READING_ENTRY_DOC_SHAPE");
 let text="",links=[];
 for(const p of t.body.content){
  if(p.sectionBreak&&(p.startIndex===undefined||p.startIndex===0)&&p.endIndex===1&&!text)continue;
  if(!p.paragraph||p.paragraph.bullet||p.paragraph.paragraphStyle?.bullet||!Array.isArray(p.paragraph.elements))throw Error("V6_READING_ENTRY_DOC_SHAPE");
  for(const el of p.paragraph.elements){
   const r=el.textRun;
   if(!r||typeof r.content!=="string"||[el,r].some(x=>Object.keys(x).some(k=>k.startsWith("suggested")&&Object.keys(x[k]||{}).length)))throw Error("V6_READING_ENTRY_DOC_SHAPE");
   if(el.startIndex!==undefined&&el.startIndex!==text.length+1||el.endIndex!==undefined&&el.endIndex!==text.length+r.content.length+1)throw Error("V6_READING_ENTRY_DOC_OFFSET");
   const link=r.textStyle?.link;
   if(link){if(typeof link.url!=="string"||Object.keys(link).some(k=>k!=="url"))throw Error("V6_READING_ENTRY_DOC_LINK");const last=links[links.length-1];if(last&&last.url===link.url&&last.end===text.length)last.end+=r.content.length;else links.push({start:text.length,end:text.length+r.content.length,url:link.url});}
   text+=r.content;
  }
 }
 if(!text.endsWith("\n")||text.length>12000)throw Error("V6_READING_ENTRY_DOC_LIMIT");
 return {revisionId:doc.revisionId,tabId,text,links};
}
function v6ReadingEntryTarget(scope,index){
 if(!index||index.phase!=="VERIFIED"||index.kind!=="INDEX"||index.authority!=="DERIVED_ONLY"||!v6SharedFileId(index.objectId)||!/^[a-f0-9]{64}$/.test(index.key||"")||!["projectId","lineId","editionId"].every(k=>index[k]===scope[k])||!Number.isSafeInteger(index.entryCount)||index.entryCount<0)throw Error("V6_READING_ENTRY_INDEX");
 const label="開啟最新已保存閱讀索引",text="作品閱讀入口\n"+scope.projectId+" / "+scope.lineId+" / "+scope.editionId+"\n\n"+label+"\n\n已保存索引項目："+index.entryCount+"\n此入口指向上次成功核驗的私人衍生索引；來源可能已有更新，不代表完整作品、即時同步或正式Canon。舊閱讀版仍保存。\n",start=text.indexOf(label);
 return {text,links:[{start,end:start+label.length,url:"https://drive.google.com/open?id="+index.objectId}]};
}
function v6ReadingEntryBatch(doc,target){
 const range=(startIndex,endIndex)=>({startIndex,endIndex,tabId:doc.tabId}),requests=[];
 if(doc.text.length>1)requests.push({deleteContentRange:{range:range(1,doc.text.length)}});
 if(target.text.length>1)requests.push({insertText:{location:{index:1,tabId:doc.tabId},text:target.text.slice(0,-1)}});
 for(const l of target.links)requests.push({updateTextStyle:{range:range(l.start+1,l.end+1),textStyle:{link:{url:l.url}},fields:"link"}});
 return {writeControl:{requiredRevisionId:doc.revisionId},requests};
}
function v6ReadingEntryStep(S,env,scope){
 const out=(status,extra={})=>({status,overall:"PARTIAL",...extra}),j=env.journal,b=env.binding,
 key=env.digest(S.canonical(["V6_READING_ENTRY",b.writerId,b.folderId,scope])),name=v6ReadingEntryName(scope,key),hash=d=>env.digest(S.canonical({text:d.text,links:d.links})),identity={key,kind:"ENTRY",authority:"DERIVED_ONLY",phase:"VERIFIED",name,mime:"application/vnd.google-apps.document",...scope};
 if(!env.current()||!env.targetBinding())return out("READING_ENTRY_SELECTION_CHANGED");
 let row=j.get(key),observed;
 if(!row){
  const found=env.obtain(key,name);if(!found?.objectId)return out(found?.status||"READING_ENTRY_CREATE_REVIEW");
  observed=env.read(found.objectId,key,name);
  if(!observed||observed.doc.text!=="\n"||observed.doc.links.length||!env.current())return out("READING_ENTRY_INIT_REVIEW");
  row={...identity,objectId:found.objectId,destinationVersion:observed.version,sha256:hash(observed.doc),indexKey:null,pending:null};
  j.putEntry(key,row);env.finishCreation(key);
 }else{
  if(Object.keys(identity).some(k=>row[k]!==identity[k])||!v6SharedFileId(row.objectId))throw Error("V6_READING_ENTRY_IDENTITY");
  env.finishCreation(key);observed=env.read(row.objectId,key,name);
 }
 if(!observed)return out("READING_ENTRY_LOCATION_REVIEW");
 const actual=hash(observed.doc);
 if(row.pending&&actual===row.pending.sha256&&observed.version!==row.destinationVersion){
  row={...row,sha256:actual,destinationVersion:observed.version,indexKey:row.pending.indexKey,pending:null};j.putEntry(key,row);
  return out("READING_ENTRY_RECOVERED_HISTORICAL",{entryVerified:true});
 }
 if(actual!==row.sha256||observed.version!==row.destinationVersion)return out("READING_ENTRY_HUMAN_EDIT_REVIEW");
 // If the old index has become stale before a pending CAS was applied, discard
 // only the unexecuted intent, after verifying the unchanged anchor again.
 let index=row.pending?env.indexByKey(row.pending.indexKey):env.index(scope);
 if(row.pending&&(!index||!env.indexStillAuthorized(index))){
  if(!env.current()||!env.targetBinding())return out("READING_ENTRY_SELECTION_CHANGED");
  const before=env.read(row.objectId,key,name);
  if(!before||before.version!==row.destinationVersion||hash(before.doc)!==row.sha256)return out("READING_ENTRY_PREWRITE_REVIEW");
  j.putEntry(key,{...row,pending:null});
  return out("READING_ENTRY_STALE_INTENT_RETIRED");
 }
 if(!index||index.phase!=="VERIFIED")return out("READING_ENTRY_INDEX_PENDING");
 const target=v6ReadingEntryTarget(scope,index),nextHash=hash(target);
 if(row.pending&&nextHash!==row.pending.sha256)return out("READING_ENTRY_PENDING_TARGET_REVIEW");
 if(!row.pending&&nextHash===actual&&row.indexKey===index.key)return out("READING_ENTRY_UNCHANGED",{entryVerified:true});
 if(!env.current()||!env.targetBinding()||!env.indexStillAuthorized(index))return out("READING_ENTRY_SELECTION_CHANGED");
 if(!row.pending){row={...row,pending:{sha256:nextHash,indexKey:index.key}};j.putEntry(key,row);}
 const before=env.read(row.objectId,key,name);
 if(!before||before.version!==row.destinationVersion||hash(before.doc)!==row.sha256||!env.current()||!env.targetBinding()||!env.indexStillAuthorized(index))return out("READING_ENTRY_PREWRITE_REVIEW");
 env.cas(row.objectId,v6ReadingEntryBatch(before.doc,target));
 const after=env.read(row.objectId,key,name);
 if(!after||after.version===row.destinationVersion||hash(after.doc)!==nextHash)return out("READING_ENTRY_READBACK_REVIEW");
 j.putEntry(key,{...row,sha256:nextHash,indexKey:index.key,destinationVersion:after.version,pending:null});
 return out(env.current()?"READING_ENTRY_UPDATED":"READING_ENTRY_UPDATED_HISTORICAL",{entryVerified:true});
}

/* An ambiguous non-idempotent Docs create is held per anchor, not globally. */
function v6ReadingEntryPending62(props,S,writer,folder){
 const legacy="NOVEL_V6_READING_ENTRY_CREATE",prefix=legacy+"_";
 const key=k=>{if(!/^[a-f0-9]{64}$/.test(k||""))throw Error("V6_READING_ENTRY_PENDING_KEY");return prefix+k;};
 const parse=(raw,k=null)=>{if(raw===null||raw===undefined)return null;const v=JSON.parse(raw);if(!v||Object.keys(v).sort().join(",")!=="folderId,key,writerId"||!/^[a-f0-9]{64}$/.test(v.key||"")||v.writerId!==writer||v.folderId!==folder||k&&v.key!==k)throw Error("V6_READING_ENTRY_PENDING_INVALID");return v;};
 function read(k){const a=parse(props.getProperty(key(k)),k),b=parse(props.getProperty(legacy));if(a&&b?.key===k&&S.canonical(a)!==S.canonical(b))throw Error("V6_READING_ENTRY_PENDING_CONFLICT");return a||(b?.key===k?b:null);}
 return {read,begin:k=>{if(read(k))return false;if(Object.keys(props.getProperties()).filter(x=>x.startsWith(prefix)).length>=128)throw Error("V6_READING_ENTRY_PENDING_CAPACITY");const p=key(k),s=JSON.stringify({key:k,writerId:writer,folderId:folder});props.setProperty(p,s);if(props.getProperty(p)!==s)throw Error("V6_READING_ENTRY_PENDING_READBACK");return true;},
 finish:k=>{if(!read(k))return;const p=key(k),b=parse(props.getProperty(legacy));if(props.getProperty(p)!==null)props.deleteProperty(p);if(b?.key===k)props.deleteProperty(legacy);if(read(k))throw Error("V6_READING_ENTRY_PENDING_CLEAR");}};
}
function testV6ReadingEntryPending62(S){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},fail=f=>{try{f();return false}catch(e){return true}},A="a".repeat(64),B="b".repeat(64),C="c".repeat(64),k="NOVEL_V6_READING_ENTRY_CREATE",raw=key=>JSON.stringify({key,writerId:"w",folderId:"f"}),m=new Map([[k,raw(A)]]),p={getProperty:key=>m.get(key)??null,getProperties:()=>Object.fromEntries(m),setProperty:(key,v)=>m.set(key,v),deleteProperty:key=>m.delete(key)},q=v6ReadingEntryPending62(p,S,"w","f");
 ok("legacy uncertain scope held, another can start",q.read(A)?.key===A&&!q.begin(A)&&q.begin(B)&&q.read(B)?.key===B);
 q.finish(B);ok("finish independent marker leaves legacy",q.read(B)===null&&q.read(A)?.key===A);
 ok("reopen retains pending",v6ReadingEntryPending62(p,S,"w","f").read(A)?.key===A);
 q.finish(A);ok("matching recovery clears only own marker",!m.has(k)&&q.read(A)===null&&q.begin(C));
 m.set(k+"_"+B,raw(A));ok("wrong marker rejected",fail(()=>q.read(B)));
 m.delete(k+"_"+B);m.set(k,JSON.stringify({key:A,writerId:"foreign",folderId:"f"}));ok("foreign marker blocked",fail(()=>q.begin(B)));
 return out;
}

function novelV6ReadingEntryLane_(cfg,budget,atomic){
 const props=PropertiesService.getScriptProperties(),S=NovelV5Store,read=k=>JSON.parse(props.getProperty(k)||"null"),writer=ScriptApp.getScriptId(),same=(a,b)=>S.canonical(a)===S.canonical(b),out=status=>({status,overall:"PARTIAL"});
 const names=["NOVEL_V6_RUNTIME_CONFIG","NOVEL_RULE_INVENTORY_CONFIG","NOVEL_V6_READING_SETUP_PROGRESS","NOVEL_V6_RUNTIME_JOBS_BINDING","NOVEL_V6_SHARED_PRESERVATION_CONTROL_BINDING","NOVEL_V6_SCOPE_POLICY_BINDING","NOVEL_V6_ROUTE_TABLE_BINDING","NOVEL_V6_GITHUB_READING_BINDING","NOVEL_V6_LEGACY_INDEX_BINDING","NOVEL_V6_SYNTHETIC_FIXTURE_BINDING","NOVEL_RULE_INVENTORY_STORAGE_BINDING"],pin=names.map(k=>props.getProperty(k)),inv=JSON.parse(pin[1]||"null"),setup=JSON.parse(pin[2]||"null");
 if(!v6ReadingEntryEnabled(cfg,inv)||!cfg.bindings?.reading||!setup||!v6ReadingSetupReady(cfg,inv,setup))return out("READING_ENTRY_APPROVAL_REQUIRED");
 const pinned=()=>novelV5ActiveBudget_===budget&&same(JSON.parse(pin[0]||"null"),cfg)&&names.every((k,i)=>props.getProperty(k)===pin[i]);
 return atomic(()=>{
  if(!pinned())return out("READING_ENTRY_SELECTION_CHANGED");
  const table=novelV6FixedControl_(names[3],budget,()=>true),explicit=v6ReadingEntryExplicitEnabled61(cfg,inv),explicitScopes=explicit?v6ReadingEntryScopes(S,table):[],routeOn=cfg.privateRouteReadingApproved===true;
  let routePlan=null,routeSeal=null;
  if(routeOn){
   const r=novelV6ReadRouteTable_(()=>true,false);routeSeal=r.seal;
   routePlan=v6RouteReadingIndexPlan61(S,createRuleCore(),createV6FormatPolicy(),table,r.table,novelV6ReadClaimSnapshotUnderLock_(()=>true,cfg.bindings.placement,false,"PRIVATE_USER"),v6RuntimeExcludedIds(cfg.bindings,inv,props));
  }
  const scopeMap=new Map([...explicitScopes,...(routePlan?.scopes||[])].map(s=>[S.canonical(s),s])),scopes=[...scopeMap.values()].sort((a,b)=>S.canonical(a)<S.canonical(b)?-1:S.canonical(a)>S.canonical(b)?1:0),cursorKey=routeOn?"NOVEL_V6_ROUTE_READING_ENTRY_CURSOR":"NOVEL_V6_READING_ENTRY_CURSOR",old=read(cursorKey);
  if(scopes.length>1512)throw Error("V6_ROUTE_READING_ENTRY_SCOPE_LIMIT");
  if(old&&(!Number.isSafeInteger(old.revision)||old.revision>table.revision||old.revision===table.revision&&old.digest!==table.digest||!Number.isSafeInteger(old.next)||old.next<0))throw Error("V6_READING_ENTRY_CURSOR");
  if(old?.digest===table.digest&&old.next>=Math.max(1,scopes.length))throw Error("V6_READING_ENTRY_CURSOR");
  const n=old?.digest===table.digest?old.next:0,write=(k,v)=>{const x=JSON.stringify(v);props.setProperty(k,x);if(props.getProperty(k)!==x)throw Error("V6_READING_ENTRY_STATE_READBACK");};
  write(cursorKey,{revision:table.revision,digest:table.digest,next:scopes.length?(n+1)%scopes.length:0});
  if(!scopes.length)return out("NO_REVIEWED_READING_ENTRY_SCOPES");
  const scope=scopes[n],ids=pin.slice(3,10).filter(Boolean).map(JSON.parse).flatMap(x=>[x.fileId,x.folderId,x.controlFolderId].filter(Boolean)),b=v6NativeReadingBinding(S,routeOn?{...cfg,nativeReadingApproved:true}:cfg,routeOn?{...inv,nativeReadingApproved:true}:inv,writer,ids);
  if(nsV6InventoryArtifactView_(inv,false).verified?.reading?.verifiedBinding!==true)throw Error("V6_READING_ENTRY_JOURNAL_REQUIRED");
  const sharedAllowed=cfg.sharedPreservationApproved===true&&inv.sharedPreservationApproved===true&&cfg.sharedVisibilityApproved===true&&inv.sharedVisibilityApproved===true;
  const visible=sharedAllowed&&pin[4]?v6VisibleConfigContext_(cfg):null;
  if(visible&&pin[10]!==visible.c.storageSeal)throw Error("V6_READING_ENTRY_SHARED_BINDING");
  const shared=visible?novelV6FixedControl_(names[4],budget,()=>true):null;
  const current=()=>{
   if(!pinned()||visible&&!visible.current())return false;
   const t=novelV6FixedControl_(names[3],budget,()=>true);
   if(!t||t.digest!==table.digest||t.revision!==table.revision)return false;
   if(routeOn&&!same(novelV6ReadRouteTable_(()=>true,false).seal,routeSeal))return false;
   if(shared){const x=novelV6FixedControl_(names[4],budget,()=>true);if(!x||x.digest!==shared.digest)return false;}
   return pinned();
  };
  const journal=buildV6ReadingJournal(S,novelV5PrivateIO_(b.journalFolderId,writer),b,()=>true),dummy={lock:f=>f(),get:()=>null,put:()=>{throw Error("V6_READING_ENTRY_READONLY");}},io=novelV6GasPrivateIO_({read:()=>null},dummy,budget),
  ownerOnly=id=>{const p=novelV5Call_("drive",()=>Drive.Permissions.list(id,{fields:"nextPageToken,permissions(type,role)",supportsAllDrives:true}));return !!(!p.nextPageToken&&p.permissions?.length===1&&p.permissions[0].type==="user"&&p.permissions[0].role==="owner");},
  targetBinding=()=>io.checkBinding(b),indexRows=(rows,s)=>{
   const a=explicitScopes.some(x=>same(x,s))?v6ReadingEntryRows(S,table,shared,s,rows):[],r=routePlan?v6RouteReadingIndexRows61(S,routePlan,s,rows):[];
   return [...new Map([...a,...r].map(x=>[x.key,x])).values()];
  },codec={encode:s=>Utilities.newBlob(s,"text/html").getBytes()};
  const indexEnv={stageIO:dummy,targetIO:io,targetOwnerOnly:ownerOnly,journal,indexRows,indexApproved:s=>same(s,scope)&&current(),reserve:()=>budget.reserve({fetch:24,drive:4,blob:8},10000)};
  const engine=createV6ReadingStore(createV6Reading()),indexByKey=k=>{
   const r=journal.get(k);
   if(!r||r.kind!=="INDEX"||r.phase!=="VERIFIED"||!["projectId","lineId","editionId"].every(x=>r[x]===scope[x]))return null;
   const x=io.readPrivate(r.objectId,b);
   if(!x||!x.meta||x.meta.version!==r.destinationVersion||x.meta.name!==r.name||x.meta.mime!==r.mime||x.meta.appProperties?.novelV6Intent!==r.key||x.meta.appProperties?.novelV6Writer!==writer||!x.bytes||x.bytes.length!==r.bytes||io.digestBytes(x.bytes)!==r.sha256||!ownerOnly(r.objectId))return null;
   return r;
  };
  // The writer lock excludes changes to edition rows for this tick.
  let signature=null;
  const currentSignature=()=>signature||(signature=io.digestText(S.canonical(v6ReadingIndexPlan(indexRows(journal.snapshot().rows,scope),scope.projectId,scope.lineId,scope.editionId))));
  const indexStillAuthorized=r=>current()&&r.signature===currentSignature()&&!!indexByKey(r.key);
  const pending=v6ReadingEntryPending62(props,S,writer,b.folderId);
  function obtain(k,name){
   if(!current()||!targetBinding())return {status:"READING_ENTRY_SELECTION_CHANGED"};
   const prior=pending.read(k),query="'"+b.folderId+"' in parents and trashed = false and appProperties has { key='novelV6Intent' and value='"+k+"' }";
   const list=novelV5Call_("drive",()=>Drive.Files.list({q:query,fields:"nextPageToken,incompleteSearch,files(id)",pageSize:3,spaces:"drive"}));
   if(list.nextPageToken||list.incompleteSearch||!Array.isArray(list.files)||list.files.length>1)return {status:"READING_ENTRY_CREATE_REVIEW"};
   if(list.files.length)return prior?.key===k?{objectId:list.files[0].id}:{status:"READING_ENTRY_ORPHAN_REVIEW"};
   if(prior)return {status:"READING_ENTRY_CREATE_REVIEW"};
   budget.reserve({drive:4,fetch:12},10000);
   if(!current()||!targetBinding()||!pending.begin(k))return {status:"READING_ENTRY_SELECTION_CHANGED"};
   if(!current()||!targetBinding())return {status:"READING_ENTRY_SELECTION_CHANGED"};
   const f=novelV5Call_("drive",()=>Drive.Files.create({name,mimeType:"application/vnd.google-apps.document",parents:[b.folderId],appProperties:{novelV6Writer:writer,novelV6Intent:k,novelV6Derived:"READING_ENTRY"}},null,{fields:"id"}));
   if(!f||!v6SharedFileId(f.id))return {status:"READING_ENTRY_CREATE_REVIEW"};return {objectId:f.id};
  }
  function docs(id,payload){
   if(!v6SharedFileId(id))throw Error("V6_READING_ENTRY_ID");
   const url="https://docs.googleapis.com/v1/documents/"+encodeURIComponent(id)+(payload?":batchUpdate":"?includeTabsContent=true&suggestionsViewMode=SUGGESTIONS_INLINE");
   const options={method:payload?"post":"get",headers:{Authorization:"Bearer "+ScriptApp.getOAuthToken()},followRedirects:false,muteHttpExceptions:true,...(payload?{contentType:"application/json",payload:JSON.stringify(payload)}:{})};
   const r=budget.call("fetch",()=>UrlFetchApp.fetch(url,options));budget.http(r.getResponseCode(),r.getAllHeaders());if(r.getResponseCode()!==200)throw Error("V6_READING_ENTRY_HTTP_"+r.getResponseCode());if(r.getContent().length>2*1024*1024)throw Error("V6_READING_ENTRY_RESPONSE_LIMIT");return JSON.parse(r.getContentText());
  }
  function readAnchor(id,k,name){
   const valid=m=>m&&m.id===id&&m.name===name&&m.mime==="application/vnd.google-apps.document"&&m.ownedByMe===true&&m.shared===false&&m.trashed===false&&!m.driveId&&same(m.parents,[b.folderId])&&m.appProperties?.novelV6Writer===writer&&m.appProperties?.novelV6Intent===k&&m.appProperties?.novelV6Derived==="READING_ENTRY"&&/^[0-9]{1,40}$/.test(m.version||"");
   const m=io.meta(id,true);if(!valid(m)||!ownerOnly(id))return null;
   const d=docs(id);if(d.documentId!==id)return null;const v=v6ReadingEntryDocument(d),after=io.meta(id,true);
   return valid(after)&&after.version===m.version&&ownerOnly(id)?{version:m.version,doc:v}:null;
  }
  return v6ReadingEntryStep(S,{binding:b,journal,digest:io.digestText,current,targetBinding,obtain,finishCreation:k=>pending.finish(k),read:readAnchor,cas:(id,payload)=>{if(!current()||!targetBinding()||!ownerOnly(id))throw Error("V6_READING_ENTRY_CHANGED");budget.reserve({fetch:8,drive:2},8000);docs(id,payload);},index:s=>{const r=engine.index(indexEnv,b,s,codec);return r.status==="READING_INDEX_BYTES_VERIFIED"?r.receipt:null;},indexByKey,indexStillAuthorized},scope);
 });
}
function testV6ReadingEntry(S){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n);},fails=f=>{try{f();return false;}catch(e){return true;}},digest=x=>{let h=2166136261;for(const c of x)h=Math.imul(h^c.charCodeAt(0),16777619);return (h>>>0).toString(16).padStart(8,"0").repeat(8);};
 const scope={projectId:"p",lineId:"l",editionId:"e"},grant={...scope,sourceId:"src",sourceVersion:"CURRENT",sourceKind:"OWNER",path:"小說/作品/原稿.txt",chapter:null,category:"conversation",roles:[],privateApproved:true,publicPlacementRequested:false},source={sourceId:"src",privateApproved:true,sourceName:"原稿",sourceParentId:"folder",captureImages:false,captureRevisionExports:false},table={schema:1,ownerApproved:true,revision:1,digest:"a".repeat(64),nativeReadingSources:[],nativeReadingFollowOwners:[grant],nativeSources:[source],nativeReadingEntryScopes:[scope]},row={...scope,kind:"EDITION",authority:"DERIVED_ONLY",representation:"NATIVE_STRUCTURE_READING",sourceEvidenceKind:"OWNER",sourceId:"src",sourceVersion:"2",path:grant.path,chapter:null,category:grant.category};
 ok("only reviewed scope",v6ReadingEntryScopes(S,table).length===1&&fails(()=>v6ReadingEntryScopes(S,{...table,nativeReadingEntryScopes:[scope,scope]})));
 ok("approved continuing source versions allowed, other route denied",v6ReadingEntryRows(S,table,null,scope,[row,{...row,sourceVersion:"3"},{...row,path:"小說/其他/原稿.txt"},{...row,sourceId:"other"},{...row,sourceEvidenceKind:"SHARED"}]).length===2);
 ok("removed grant removes historical index link",v6ReadingEntryRows(S,{...table,nativeReadingFollowOwners:[]},null,scope,[row]).length===0);
 ok("private exact source revocation stops follow scope",fails(()=>v6ReadingEntryRows(S,{...table,nativeSources:[{...source,privateApproved:false}]},null,scope,[row])));
 ok("scope revoke prevents index",fails(()=>v6ReadingEntryRows(S,{...table,nativeReadingEntryScopes:[]},null,scope,[row])));
 const index={...scope,key:"b".repeat(64),objectId:"index",kind:"INDEX",authority:"DERIVED_ONLY",phase:"VERIFIED",entryCount:3},target=v6ReadingEntryTarget(scope,index),p={text:"\n",links:[],tabId:"tab",revisionId:"r1"},batch=v6ReadingEntryBatch(p,target);
 ok("real Docs CAS and clickable private link",batch.writeControl.requiredRevisionId==="r1"&&batch.requests.length===2&&batch.requests[1].updateTextStyle.range.tabId==="tab"&&batch.requests[1].updateTextStyle.textStyle.link.url==="https://drive.google.com/open?id=index");
 const doc={revisionId:"r1",tabs:[{tabProperties:{tabId:"tab"},documentTab:{body:{content:[{endIndex:1,sectionBreak:{}},{paragraph:{elements:[{startIndex:1,endIndex:2,textRun:{content:"\n"}}]}}]}}}]};
 ok("empty native anchor shape",v6ReadingEntryDocument(doc).text==="\n");
 ok("multiple tabs and inline elements fail closed",fails(()=>v6ReadingEntryDocument({...doc,tabs:[...doc.tabs,...doc.tabs]}))&&fails(()=>v6ReadingEntryDocument({revisionId:"r1",tabs:[{tabProperties:{tabId:"tab"},documentTab:{body:{content:[{paragraph:{elements:[{inlineObjectElement:{}}]}}]}}}]})));
 function fixture(){
  const b={writerId:"writer",folderId:"reading",rootId:"root",journalFolderId:"journal"},heads=new Map(),objects=new Map();let seq=0;const storage={digest,head:k=>heads.get(k)||null,setHead:(k,v)=>heads.set(k,v),put:(s,v)=>{const k="j"+(++seq);objects.set(k,v);return k;},get:k=>objects.get(k)};
  const journal=buildV6ReadingJournal(S,storage,{...b,allowInitialize:true},()=>true),f={live:true,location:true,version:"1",doc:p,index,created:0,writes:0,loss:false,valid:true};
  const e={binding:b,journal,digest,current:()=>f.live,targetBinding:()=>true,obtain:()=>{f.created++;return {objectId:"anchor"};},finishCreation:()=>{},read:()=>f.location?{version:f.version,doc:f.doc}:null,index:()=>f.index,indexByKey:k=>f.index.key===k?f.index:indexStill(k),indexStillAuthorized:i=>f.valid&&i.key===f.index.key,cas:(id,v)=>{if(v.writeControl.requiredRevisionId!==f.doc.revisionId)throw Error("revision");f.writes++;f.version=String(Number(f.version)+1);f.doc={...v6ReadingEntryTarget(scope,f.index),tabId:"tab",revisionId:"r"+f.version};if(f.loss)throw Error("response lost");}};
  function indexStill(k){return k===index.key?index:null;}
  f.step=()=>v6ReadingEntryStep(S,e,scope);f.e=e;f.journal=journal;return f;
 }
 let f=fixture();ok("automatic first entry and verified index link",f.step().status==="READING_ENTRY_UPDATED"&&f.created===1&&f.writes===1);
 ok("same anchor and index rerun without writes",f.step().status==="READING_ENTRY_UNCHANGED"&&f.created===1&&f.writes===1);
 f.index={...index,key:"c".repeat(64),objectId:"index2",entryCount:4};ok("new index uses same anchor ID",f.step().status==="READING_ENTRY_UPDATED"&&f.created===1&&f.writes===2&&f.doc.links[0].url.endsWith("index2"));
 f.version="99";ok("human revision never overwritten",f.step().status==="READING_ENTRY_HUMAN_EDIT_REVIEW"&&f.writes===2);
 f=fixture();f.loss=true;ok("lost response leaves pending intent",fails(()=>f.step())&&f.writes===1);f.loss=false;ok("recover exact committed new state",f.step().status==="READING_ENTRY_RECOVERED_HISTORICAL"&&f.writes===1);
 ok("recovered entry idempotent",f.step().status==="READING_ENTRY_UNCHANGED"&&f.created===1);
 f.location=false;ok("missing or moved entry not recreated",f.step().status==="READING_ENTRY_LOCATION_REVIEW"&&f.created===1);
 f=fixture();f.valid=false;ok("unauthorized target no write",f.step().status==="READING_ENTRY_SELECTION_CHANGED"&&f.writes===0);
 f=fixture();f.e.cas=()=>{throw Error("CAS rejected");};ok("CAS conflict leaves receipt pending",fails(()=>f.step())&&f.writes===0);f.version="2";ok("human edit after failed CAS held",f.step().status==="READING_ENTRY_HUMAN_EDIT_REVIEW");
 f=fixture();const cas=f.e.cas;f.e.cas=()=>{throw Error("CAS rejected");};fails(()=>f.step());f.e.cas=cas;f.index={...index,key:"c".repeat(64),objectId:"index2",entryCount:4};ok("stale unwritten intent retired after original recheck",f.step().status==="READING_ENTRY_STALE_INTENT_RETIRED"&&f.writes===0);ok("new index subsequently committed",f.step().status==="READING_ENTRY_UPDATED"&&f.writes===1);
 f=fixture();f.live=false;ok("disabled control no creation",f.step().status==="READING_ENTRY_SELECTION_CHANGED"&&f.created===0);
 ok("dual isolated approval",v6ReadingEntryEnabled({enabled:true,isolated:true,nativeReadingApproved:true,nativeReadingEntryApproved:true,lanes:["READING_ENTRY"]},{nativeReadingApproved:true,nativeReadingEntryApproved:true})&&!v6ReadingEntryEnabled({enabled:true,isolated:true,nativeReadingApproved:true,nativeReadingEntryApproved:true,lanes:["READING_ENTRY"]},{nativeReadingApproved:true}));
 return out;
}
