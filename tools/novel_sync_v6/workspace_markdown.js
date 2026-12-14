/* Bounded rich Markdown editing. Exact exporter bytes remain authoritative.
 * A restricted structural subset (paragraphs, headings and bold/italic) is
 * editable in-place. Unsupported markup/styles are held; no HTML flattening.
 */
function v6WorkspaceMarkdownModel(text){
 if(typeof text!=="string"||!text||text.length>65536||/[\r\t\x00-\x09\x0b-\x1f\x7f\uFEFF]/.test(text)||/[\uD800-\uDFFF]/u.test(text))return null;
 const terminal=text.endsWith("\n"),body=terminal?text.slice(0,-1):text;
 if(!body||body.endsWith("\n"))return null;
 const paragraphs=[];
 for(const line of body.split("\n\n")){
  if(!line||line.includes("\n")||line.trim()!==line)return null;
  const h=line.match(/^(#{1,6}) (.+)$/),level=h?h[1].length:0,content=h?h[2]:line;
  if(!content||/^(?:[-+>] |\d+[.)] )/.test(content)||content.trim()!==content)return null;
  const runs=[];let i=0;
  const add=(text,style)=>{if(!text||/[\\#*_~\x60<>\[\]{}|!&]/.test(text))return false;if(style&&(text.trim()!==text))return false;if(runs.at(-1)?.style===style)return false;runs.push({text,style});return true;};
  while(i<content.length){
   if(content[i]!=="*"){let j=content.indexOf("*",i);if(j<0)j=content.length;if(!add(content.slice(i,j),0))return null;i=j;continue;}
   const m=content.slice(i).match(/^(\*{1,3})([^*]+?)\1(?!\*)/);
   if(!m||!add(m[2],m[1].length))return null;i+=m[0].length;
  }
  if(!runs.length)return null;paragraphs.push({level,runs});
 }
 return {terminal,paragraphs};
}
function v6WorkspaceMarkdownRender(model){
 return model.paragraphs.map(p=>(p.level?"#".repeat(p.level)+" ":"")+p.runs.map(r=>"*".repeat(r.style)+r.text+"*".repeat(r.style)).join("")).join("\n\n")+(model.terminal?"\n":"");
}
function v6WorkspaceRichDocProjection(doc,exportBytes){
 const C=v6NativeCanonical;
 if(!doc||typeof doc.documentId!=="string"||typeof doc.revisionId!=="string"||!doc.revisionId||doc.tabs?.length!==1||doc.tabs[0].childTabs?.length)return null;
 const t=doc.tabs[0],dt=t.documentTab,tabId=t.tabProperties?.tabId;
 if(!v6NativeDocsTabId(tabId)||!Array.isArray(dt?.body?.content))return null;
 for(const k of ["inlineObjects","positionedObjects","headers","footers","footnotes","lists","namedRanges","suggestedDocumentStyleChanges","suggestedNamedStylesChanges"])if(dt[k]&&Object.keys(dt[k]).length)return null;
 if(Object.keys(dt).some(k=>k.startsWith("suggested")&&dt[k]&&Object.keys(dt[k]).length))return null;
 let exported;try{exported=v6StrictUtf8(exportBytes);}catch(_){return null;}
 const model=v6WorkspaceMarkdownModel(exported);
 if(!model||v6WorkspaceMarkdownRender(model)!==exported)return null;
 const rows=[];let pos=1;
 for(const item of dt.body.content){
  if(item.sectionBreak&&item.endIndex===1&&pos===1&&!rows.length)continue;
  const p=item.paragraph,ps=p?.paragraphStyle||{},named=ps.namedStyleType||"NORMAL_TEXT";
  if(!p||item.startIndex!==pos||!Array.isArray(p.elements)||p.bullet||p.positionedObjectIds?.length||Object.keys(p).some(k=>!["elements","paragraphStyle"].includes(k))||Object.keys(ps).some(k=>!["namedStyleType","direction","headingId"].includes(k))||ps.headingId!==undefined&&(typeof ps.headingId!=="string"||ps.headingId.length>180||ps.headingId&&named==="NORMAL_TEXT")||ps.direction!==undefined&&ps.direction!=="LEFT_TO_RIGHT"||!/^NORMAL_TEXT$|^HEADING_[1-6]$/.test(named))return null;
  const row={level:named==="NORMAL_TEXT"?0:Number(named.slice(-1)),runs:[],paragraphStyle:{...ps},newlineStyle:null};let ended=false;
  for(const el of p.elements){
   const r=el.textRun,s=r?.textStyle||{};
   if(ended||!r||typeof r.content!=="string"||!r.content||el.startIndex!==pos||el.endIndex!==pos+r.content.length||Object.keys(s).some(k=>!["bold","italic"].includes(k)||typeof s[k]!=="boolean")||Object.keys(r).some(k=>!["content","textStyle"].includes(k))||Object.keys(el).some(k=>!["startIndex","endIndex","textRun"].includes(k)))return null;
   const style=(s.bold===true?2:0)+(s.italic===true?1:0),nl=r.content.endsWith("\n"),text=nl?r.content.slice(0,-1):r.content;
   if(text.includes("\n"))return null;
   if(text){
    const prev=row.runs.at(-1);
    if(prev?.style===style&&prev.end===pos){if(C(prev.explicit)!==C(s))return null;prev.text+=text;prev.end+=text.length;}
    else row.runs.push({text,style,explicit:{...s},start:pos,end:pos+text.length});
   }
   if(nl){ended=true;row.newlineStyle={...s};}
   pos+=r.content.length;
  }
  if(!ended||!row.runs.length||item.endIndex!==pos)return null;rows.push(row);
 }
 const projected=rows.map(p=>({level:p.level,runs:p.runs.map(({text,style})=>({text,style}))}));
 if(C(projected)!==C(model.paragraphs))return null;
 return {model,rows,tabId,revisionId:doc.revisionId,documentId:doc.documentId,structure:{paragraphs:projected,paragraphStyles:rows.map(p=>p.paragraphStyle),runStyles:rows.map(p=>p.runs.map(r=>r.explicit)),newlineStyles:rows.map(p=>p.newlineStyle),namedStyles:dt.namedStyles||null,documentStyle:dt.documentStyle||null}};
}
function v6WorkspaceRichMarkdownPlan(doc,beforeBytes,afterBytes,digest){
 const hold=reason=>({status:"HOLD",reason}),C=v6NativeCanonical,old=v6WorkspaceRichDocProjection(doc,beforeBytes);
 if(!old||typeof digest!=="function")return hold("DOC_RICH_SOURCE_NOT_EXACT");
 let text;try{text=v6StrictUtf8(afterBytes);}catch(_){return hold("DOC_UTF8");}
 const target=v6WorkspaceMarkdownModel(text);
 if(!target||v6WorkspaceMarkdownRender(target)!==text||target.terminal!==old.model.terminal||target.paragraphs.length!==old.rows.length)return hold("DOC_RICH_MARKUP_OR_PARAGRAPH_REVIEW");
 const requests=[];
 for(let pi=old.rows.length-1;pi>=0;pi--){
  const a=old.rows[pi],b=target.paragraphs[pi];
  if(a.level!==b.level||a.runs.length!==b.runs.length)return hold("DOC_RICH_STYLE_CHANGE_REVIEW");
  for(let ri=a.runs.length-1;ri>=0;ri--){
   const x=a.runs[ri],y=b.runs[ri];
   if(x.style!==y.style)return hold("DOC_RICH_STYLE_CHANGE_REVIEW");
   if(x.text===y.text)continue;
   // Keep both ends of the run when possible. Descending requests keep the
   // original UTF-16 indices valid for every earlier span.
   const u=Array.from(x.text),v=Array.from(y.text);let l=0,r=0;
   while(l<u.length&&l<v.length&&u[l]===v[l])l++;
   while(r<u.length-l&&r<v.length-l&&u[u.length-1-r]===v[v.length-1-r])r++;
   // Avoid removing the entire original run (and thereby its style anchor).
   // A whole-run replacement remains a review case; use another native edit.
   if(l+r===0)return hold("DOC_RICH_RUN_ANCHOR_REQUIRED");
   const start=x.start+u.slice(0,l).join("").length,end=x.end-u.slice(u.length-r).join("").length,insert=v.slice(l,v.length-r).join("");
   if(end>start)requests.push({deleteContentRange:{range:{startIndex:start,endIndex:end,tabId:old.tabId}}});
   if(insert){
    requests.push({insertText:{location:{index:start,tabId:old.tabId},text:insert}});
    requests.push({updateTextStyle:{range:{startIndex:start,endIndex:start+insert.length,tabId:old.tabId},textStyle:{...x.explicit},fields:"bold,italic"}});
   }
  }
 }
 if(!requests.length||requests.length>90)return hold("DOC_RICH_NO_CHANGE_OR_LIMIT");
 const targetStructureSha256=digest(C({...old.structure,paragraphs:target.paragraphs}));
 if(!/^[a-f0-9]{64}$/.test(targetStructureSha256||""))return hold("DOC_RICH_DIGEST");
 return {status:"DOC_RICH_PATCH",documentId:old.documentId,revisionId:old.revisionId,tabId:old.tabId,targetStructureSha256,body:{writeControl:{requiredRevisionId:old.revisionId},requests}};
}
function v6WorkspaceDocPatchPlan(doc,before,after,profile,digest){
 const p=v6WorkspacePlainDocPlan(doc,before,after,profile);
 if(p.status==="DOC_LITERAL_PATCH"||profile!=="DOC_MARKDOWN_V1")return p;
 const rich=v6WorkspaceRichMarkdownPlan(doc,before,after,digest);if(v6WorkspaceDocPatchAdmitted(rich))return rich;const structured=v6WorkspaceStructuredPatch(doc,before,after,digest);return v6WorkspaceDocPatchAdmitted(structured)?structured:v6WorkspaceTablePatch(doc,before,after,digest);
}
function v6WorkspaceDocPatchAdmitted(p){return p?.status==="DOC_LITERAL_PATCH"||p?.status==="DOC_RICH_PATCH";}
function v6WorkspaceRichPatchReadback(doc,bytes,expected,digest){
 if(!expected)return true;
 const x=v6WorkspaceRichDocProjection(doc,bytes);
 if(x&&digest(v6NativeCanonical(x.structure))===expected)return true;
 const z=v6WorkspaceStructuredProjection(doc,bytes);if(z&&digest(v6NativeCanonical(z.structure))===expected)return true;
 const t=v6WorkspaceTableProjection(doc,bytes);return !!t&&digest(v6NativeCanonical(t.structure))===expected;
}
function testV6WorkspaceRichMarkdown(){
 const a=[],ok=(n,v)=>{if(!v)throw Error(n);a.push(n)},bytes=s=>Array.from(s).flatMap(c=>{const n=c.codePointAt(0);return n<128?[n]:n<2048?[192|(n>>6),128|(n&63)]:n<65536?[224|(n>>12),128|((n>>6)&63),128|(n&63)]:[240|(n>>18),128|((n>>12)&63),128|((n>>6)&63),128|(n&63)];}),digest=s=>{let h=2166136261;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);};
 const before="# V6 heading\n\nHello **alpha** and *beta*\n",after="# V6 headings\n\nHello **alpine** and *better*\n";
 function doc(text,rev="r1"){
  const m=v6WorkspaceMarkdownModel(text);let i=1;const content=m.paragraphs.map(p=>{const startIndex=i,elements=p.runs.map((r,j)=>{const content=r.text+(j===p.runs.length-1?"\n":""),startIndex=i;i+=content.length;return {startIndex,endIndex:i,textRun:{content,textStyle:{...(r.style&2?{bold:true}:{}),...(r.style&1?{italic:true}:{})}}};});return {startIndex,endIndex:i,paragraph:{paragraphStyle:{namedStyleType:p.level?"HEADING_"+p.level:"NORMAL_TEXT",direction:"LEFT_TO_RIGHT",...(p.level?{headingId:"h.synthetic"}:{})},elements}};});
  return {documentId:"doc",revisionId:rev,tabs:[{tabProperties:{tabId:"t.0"},documentTab:{body:{content}}}]};
 }
 const d=doc(before),p=v6WorkspaceDocPatchPlan(d,bytes(before),bytes(after),"DOC_MARKDOWN_V1",digest);
 ok("canonical heading and emphasis projection",!!v6WorkspaceRichDocProjection(d,bytes(before)));
 ok("same-ID rich revision CAS patch",p.status==="DOC_RICH_PATCH"&&p.body.writeControl.requiredRevisionId==="r1"&&p.body.requests.some(x=>x.updateTextStyle?.textStyle.bold===true)&&p.body.requests.some(x=>x.updateTextStyle?.textStyle.italic===true));
 ok("descending edits preserve UTF16 positions",p.body.requests.filter(x=>x.deleteContentRange||x.insertText).map(x=>x.deleteContentRange?.range.startIndex||x.insertText.location.index).every((x,i,arr)=>!i||x<=arr[i-1]));
 ok("exact rich target style readback",v6WorkspaceRichPatchReadback(doc(after,"r2"),bytes(after),p.targetStructureSha256,digest));
 const changed=doc(after,"r2");changed.tabs[0].documentTab.body.content[1].paragraph.elements[1].textRun.textStyle.bold=false;
 ok("same export with wrong structure rejected",!v6WorkspaceRichPatchReadback(changed,bytes(after),p.targetStructureSha256,digest));
 ok("no paragraph or style flattening",v6WorkspaceDocPatchPlan(d,bytes(before),bytes(after.replace("**alpine**","alpine")),"DOC_MARKDOWN_V1",digest).status==="HOLD");
 ok("complete run replacement held",v6WorkspaceRichMarkdownPlan(d,bytes(before),bytes(after.replace("alpine","zoo")),digest).status==="HOLD");
 ok("table/image/link syntax held",["[link](https://example.invalid)","![image](a.png)","| a | b |"].every(x=>!v6WorkspaceMarkdownModel(x)));
 const table=doc(before);table.tabs[0].documentTab.inlineObjects={x:{}};
 ok("embedded object never flattened",!v6WorkspaceRichDocProjection(table,bytes(before)));
 const wrong=doc(before);wrong.tabs[0].documentTab.body.content[1].paragraph.elements[1].textRun.textStyle.link={url:"https://example.invalid"};
 ok("unknown run styling held",!v6WorkspaceRichDocProjection(wrong,bytes(before)));
 ok("export byte mismatch held",!v6WorkspaceRichDocProjection(d,bytes(before.replace("alpha","other"))));
 const emoji="# V6 heading\n\nHello **a😀z** and *beta*\n",target=emoji.replace("😀","🌙"),pp=v6WorkspaceRichMarkdownPlan(doc(emoji),bytes(emoji),bytes(target),digest);
 ok("astral UTF16 span does not split surrogate",pp.status==="DOC_RICH_PATCH"&&pp.body.requests[0].deleteContentRange.range.endIndex-pp.body.requests[0].deleteContentRange.range.startIndex===2);
 const headingPatch=p.body.requests.find(x=>x.updateTextStyle?.range.startIndex<20)?.updateTextStyle;
 ok("heading inheritance remains unset rather than explicitly false",headingPatch&&headingPatch.fields==="bold,italic"&&Object.keys(headingPatch.textStyle).length===0);
 const headingChanged=doc(after,"r2");headingChanged.tabs[0].documentTab.body.content[0].paragraph.paragraphStyle.headingId="h.changed";
 ok("read-only heading ID retained",!v6WorkspaceRichPatchReadback(headingChanged,bytes(after),p.targetStructureSha256,digest));
 const inherited=doc(after,"r2");inherited.tabs[0].documentTab.body.content[0].paragraph.elements[0].textRun.textStyle.bold=false;
 ok("same markup with changed explicit inheritance not accepted",!v6WorkspaceRichPatchReadback(inherited,bytes(after),p.targetStructureSha256,digest));
 // Exercise the actual same-ID writer and server-response/readback protocol.
 const b={mode:"ISOLATED_VALIDATION_ONLY",productionTarget:false},spec={path:"小說/測試/rich.md",profile:"DOC_MARKDOWN_V1",mime:"text/markdown"},db=x=>digest(v6StrictUtf8(x)),C=v6NativeCanonical;
 let text=before,currentDoc=d,version="1",response=null,receipt=null,writes=0;
 const read=()=>({id:"doc",state:"PRESENT",verified:true,path:spec.path,profile:spec.profile,parentId:"parent",version,contentSha256:db(bytes(text)),bytes:bytes(text)});
 const io={staged:true,readDrive:read,document:()=>currentDoc,digestText:digest,digestBytes:db,checkIsolation:()=>true,currentDrive:o=>o.id==="doc"&&o.version===version,nativePreservationWitness:(sp,o)=>({verified:true,sourceId:o.id,sourceVersion:o.version,profile:sp.profile,exportSha256:o.contentSha256,evidenceSha256:"b".repeat(64),nativeOriginalVerified:true,structureVerified:true,attachmentsVerified:true,revisionCoverageDocumented:true}),batchUpdate:(id,body)=>{if(id!=="doc"||body.writeControl.requiredRevisionId!==currentDoc.revisionId||C(body)!==C(p.body))throw Error("patch race");writes++;text=after;currentDoc=doc(after,"r2");version="2";return {documentId:id,writeControl:{requiredRevisionId:"r2"}};},recordResponse:r=>{response=r;},readResponse:()=>response,recordDispatch:r=>{receipt=r;},readDispatch:()=>receipt};
 let writer=createV6WorkspaceDocsWriter(io,b),destination=read();delete destination.bytes;const intent={key:"a".repeat(64),direction:"G2D",action:"G2D_UPDATE_CANDIDATE",path:spec.path,source:{contentSha256:db(bytes(after))},destination};
 intent.nativePatch=writer.prepare(intent,spec,bytes(after));ok("rich patch admitted through actual revision writer",intent.nativePatch?.targetStructureSha256===p.targetStructureSha256);
 const send=writer.prepareDispatch(intent,spec,bytes(after));ok("rich preflight does not mutate",writes===0);send();ok("rich response sealed before readback",writes===1&&response?.revisionId==="r2"&&!receipt);
 writer=createV6WorkspaceDocsWriter(io,b);const to=read();delete to.bytes;ok("rich restart same-ID and exact style verification",writer.verifyDispatch(intent,to)?.verified===true&&writes===1);
 currentDoc=inherited;ok("rich writer rejects changed inheritance despite same export",writer.verifyDispatch(intent,to)===null&&writes===1);
 return a;
}


/* Existing flat bullets and literal HTTPS hyperlinks. Exact Markdown export
 * grammar and unchanged native topology are required; no link fetching,
 * list creation, renumbering, table rewrite or image replacement. */
function v6WorkspaceSafeLink(url){
 return typeof url==="string"&&url.length<=2048&&/^https:\/\/[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?(?::[0-9]{1,5})?(?:[/?#][A-Za-z0-9._~:/?#@!$&'+,;=%-]*)?$/i.test(url);
}
function v6WorkspaceNativeLinkEvidence(doc,entry){
 if(entry?.kind!=="link")return false;
 let p;try{p=JSON.parse(entry.locator);}catch(_){return false;}
 if(!Array.isArray(p)||p.at(-1)!=="link"||p.at(-2)!=="textStyle"||p.at(-3)!=="textRun")return false;
 let v=doc;for(const k of p){if(typeof k!=="string"||!v||!Object.prototype.hasOwnProperty.call(v,k))return false;v=v[k];}
 return !!v&&Object.keys(v).length===1&&v6WorkspaceSafeLink(v.url);
}
function v6WorkspaceStructuredMarkdownModel(text){
 if(typeof text!=="string"||!text||text.length>65536||/[\r\t\x00-\x09\x0b-\x1f\x7f\uFEFF]/.test(text)||/[\uD800-\uDFFF]/u.test(text))return null;
 const terminal=text.endsWith("\n"),body=terminal?text.slice(0,-1):text,rows=[];
 if(!body||body.endsWith("\n"))return null;
 const literal=t=>!!t&&!/[\\#*_~\x60<>\[\]{}|!&]/.test(t);
 for(const block of body.split("\n\n")){
  const lines=block.split("\n"),bullets=lines.every(x=>/^(?: {2}){0,3}- /.test(x)),ordered=lines.every(x=>/^[1-9][0-9]{0,3}\. /.test(x)),list=bullets||ordered;
  if(!list&&lines.length!==1)return null;
  let prevDepth=0;
  for(let i=0;i<lines.length;i++){
   const line=lines[i],marker=bullets?line.match(/^( *)(- )/):ordered?line.match(/^([1-9][0-9]{0,3})\. /):null,depth=bullets?marker[1].length/2:0;
   if(bullets&&(i===0&&depth!==0||depth>prevDepth+1)||ordered&&Number(marker[1])!==i+1)return null;prevDepth=depth;
   const raw=list?line.slice(marker[0].length):line,h=raw.match(/^(#{1,6}) (.+)$/),level=h?h[1].length:0,content=h?h[2]:raw;
   if(!content||content.trim()!==content||list&&level||/^(?:[-+>] |\d+[.)] )/.test(content))return null;
   const runs=[];let pos=0;
   function add(t,style,url=null){
    if(!literal(t)||style&&t.trim()!==t||url&&t.trim()!==t||runs.at(-1)?.style===style&&runs.at(-1)?.url===url)return false;
    runs.push({text:t,style,url});return true;
   }
   while(pos<content.length){
    const rest=content.slice(pos);
    if(rest[0]==="["){
     const m=rest.match(/^\[([^\[\]]+)\]\(([^()\s]+)\)/);
     if(!m||!v6WorkspaceSafeLink(m[2])||!add(m[1],0,m[2]))return null;pos+=m[0].length;
    }else if(rest[0]==="*"){
     const m=rest.match(/^(\*{1,3})([^*]+?)\1(?!\*)/);if(!m||!add(m[2],m[1].length))return null;pos+=m[0].length;
    }else{
     const n=rest.search(/[\[*]/),t=n<0?rest:rest.slice(0,n);if(!add(t,0))return null;pos+=t.length;
    }
   }
   rows.push({level,bullet:list,listStart:list&&i===0,runs,...(depth?{nesting:depth}:{}),...(ordered?{ordinal:i+1}:{})});
  }
 }
 if(!rows.some(r=>r.bullet||r.runs.some(x=>x.url)))return null;
 return {terminal,rows};
}
function v6WorkspaceStructuredMarkdownRender(m){
 return m.rows.map((r,i)=>(i?(r.bullet&&!r.listStart?"\n":"\n\n"):"")+(r.bullet?r.ordinal?String(r.ordinal)+". ":"  ".repeat(r.nesting||0)+"- ":r.level?"#".repeat(r.level)+" ":"")+r.runs.map(x=>x.url?"["+x.text+"]("+x.url+")":"*".repeat(x.style)+x.text+"*".repeat(x.style)).join("")).join("")+(m.terminal?"\n":"");
}
function v6WorkspaceStructuredProjection(doc,bytes){
 const C=v6NativeCanonical,eq=(x,y)=>C(x)===C(y);
 if(!doc||typeof doc.documentId!=="string"||typeof doc.revisionId!=="string"||!doc.revisionId||doc.tabs?.length!==1||doc.tabs[0].childTabs?.length||Object.keys(doc).some(k=>!["documentId","revisionId","title","tabs","suggestionsViewMode"].includes(k)))return null;
 const t=doc.tabs[0],dt=t.documentTab,tabId=t.tabProperties?.tabId;
 if(!v6NativeDocsTabId(tabId)||!Array.isArray(dt?.body?.content)||Object.keys(t).some(k=>!["tabProperties","documentTab","childTabs"].includes(k))||Object.keys(dt.body).some(k=>k!=="content"))return null;
 const allowed=["body","lists","namedStyles","documentStyle","inlineObjects","positionedObjects","headers","footers","footnotes","namedRanges"];
 if(Object.keys(dt).some(k=>!allowed.includes(k))||["inlineObjects","positionedObjects","headers","footers","footnotes","namedRanges"].some(k=>dt[k]&&Object.keys(dt[k]).length))return null;
 let text;try{text=v6StrictUtf8(bytes);}catch(_){return null;}
 const model=v6WorkspaceStructuredMarkdownModel(text);if(!model||v6WorkspaceStructuredMarkdownRender(model)!==text)return null;
 const hasSuggestions=x=>x&&typeof x==="object"&&Object.entries(x).some(([k,v])=>k.startsWith("suggested")||hasSuggestions(v));
 if(hasSuggestions(doc))return null;
 const rows=[],section=[],listIds=new Set();let pos=1;
 for(const item of dt.body.content){
  if(item.sectionBreak&&item.endIndex===1&&pos===1&&!rows.length&&!section.length){section.push(item);continue;}
  const p=item.paragraph,ps=p?.paragraphStyle||{},named=ps.namedStyleType||"NORMAL_TEXT",target=model.rows[rows.length],bullet=ps.bullet;
  if(!target||!p||item.startIndex!==pos||!Array.isArray(p.elements)||Object.keys(item).some(k=>!["startIndex","endIndex","paragraph"].includes(k))||Object.keys(p).some(k=>!["elements","paragraphStyle"].includes(k))||ps.direction!==undefined&&ps.direction!=="LEFT_TO_RIGHT"||!/^NORMAL_TEXT$|^HEADING_[1-6]$/.test(named))return null;
  if(target.level!==(named==="NORMAL_TEXT"?0:Number(named.slice(-1)))||!!bullet!==target.bullet)return null;
  const styleKeys=bullet?["namedStyleType","direction","bullet","indentStart","indentFirstLine","spaceAbove","spaceBelow"]:["namedStyleType","direction","headingId"];
  if(Object.keys(ps).some(k=>!styleKeys.includes(k)))return null;
  if(bullet){
   const id=bullet.listId,def=dt.lists?.[id],depth=target.nesting||0,level=def?.listProperties?.nestingLevels?.[depth];
   if(typeof id!=="string"||!id||(bullet.nestingLevel??0)!==depth||Object.keys(bullet).some(k=>!["listId","nestingLevel","textStyle"].includes(k))||!level)return null;
   if(target.ordinal){if(depth||level.glyphType!=="DECIMAL"||level.glyphFormat!=="%0."||level.startNumber!==undefined&&level.startNumber!==1||level.glyphSymbol)return null;}
   else if(!["●","•","◦","○","▪","■","–","-"].includes(level.glyphSymbol)||level.glyphType&&level.glyphType!=="GLYPH_TYPE_UNSPECIFIED")return null;
   if(target.listStart?listIds.has(id):rows.at(-1)?.paragraphStyle.bullet?.listId!==id)return null;
   listIds.add(id);
  }
  const row={paragraphStyle:ps,runs:[],newlineStyle:null};let ended=false;
  for(const el of p.elements){
   const r=el.textRun,s=r?.textStyle||{},url=s.link?.url||null;
   if(ended||!r||typeof r.content!=="string"||!r.content||el.startIndex!==pos||el.endIndex!==pos+r.content.length||Object.keys(el).some(k=>!["startIndex","endIndex","textRun"].includes(k))||Object.keys(r).some(k=>!["content","textStyle"].includes(k)))return null;
   if(Object.keys(s).some(k=>!["bold","italic",...(url?["link","underline","foregroundColor"]:[])].includes(k))||["bold","italic","underline"].some(k=>s[k]!==undefined&&typeof s[k]!=="boolean")||s.link&&(!url||Object.keys(s.link).length!==1||!v6WorkspaceSafeLink(url)))return null;
   const style=(s.bold===true?2:0)+(s.italic===true?1:0),nl=r.content.endsWith("\n"),part=nl?r.content.slice(0,-1):r.content;
   if(part.includes("\n")||nl&&url||url&&style)return null;
   if(part){
    const prev=row.runs.at(-1);
    if(prev?.style===style&&prev.url===url&&prev.end===pos){if(!eq(prev.explicit,s))return null;prev.text+=part;prev.end+=part.length;}
    else row.runs.push({text:part,style,url,explicit:s,start:pos,end:pos+part.length});
   }
   if(nl){ended=true;row.newlineStyle=s;}pos+=r.content.length;
  }
  if(!ended||item.endIndex!==pos||!eq(row.runs.map(({text,style,url})=>({text,style,url})),target.runs))return null;
  rows.push(row);
 }
 if(rows.length!==model.rows.length||Object.keys(dt.lists||{}).some(k=>!listIds.has(k)))return null;
 const {body,...tabMetadata}=dt,{tabs,revisionId,documentId,...docMetadata}=doc;
 return {model,rows,tabId,revisionId,documentId,structure:{kind:"STRUCTURED_MARKDOWN_V1",model,paragraphStyles:rows.map(x=>x.paragraphStyle),runStyles:rows.map(x=>x.runs.map(r=>r.explicit)),newlineStyles:rows.map(x=>x.newlineStyle),section,tabMetadata,tabProperties:t.tabProperties,docMetadata}};
}
function v6WorkspaceStructuredPatch(doc,before,after,digest){
 const hold=reason=>({status:"HOLD",reason}),old=v6WorkspaceStructuredProjection(doc,before),C=v6NativeCanonical;
 if(!old||typeof digest!=="function")return hold("DOC_STRUCTURED_SOURCE_NOT_EXACT");
 let text;try{text=v6StrictUtf8(after);}catch(_){return hold("DOC_UTF8");}
 const target=v6WorkspaceStructuredMarkdownModel(text);
 if(!target||v6WorkspaceStructuredMarkdownRender(target)!==text||target.terminal!==old.model.terminal||target.rows.length!==old.rows.length)return hold("DOC_STRUCTURED_TOPOLOGY_REVIEW");
 const requests=[];
 for(let pi=old.rows.length-1;pi>=0;pi--){
  const a=old.model.rows[pi],b=target.rows[pi],row=old.rows[pi];
  if(a.level!==b.level||a.bullet!==b.bullet||a.listStart!==b.listStart||a.nesting!==b.nesting||a.ordinal!==b.ordinal||a.runs.length!==b.runs.length)return hold("DOC_STRUCTURED_TOPOLOGY_REVIEW");
  for(let ri=a.runs.length-1;ri>=0;ri--){
   const x=row.runs[ri],y=b.runs[ri];
   if(x.style!==y.style||x.url!==y.url)return hold("DOC_STRUCTURED_STYLE_OR_LINK_REVIEW");
   if(x.text===y.text)continue;
   const u=Array.from(x.text),v=Array.from(y.text);let l=0,r=0;
   while(l<u.length&&l<v.length&&u[l]===v[l])l++;
   while(r<u.length-l&&r<v.length-l&&u[u.length-1-r]===v[v.length-1-r])r++;
   // Both anchors prevent edits at list/paragraph/link boundaries.
   if(!l||!r)return hold("DOC_STRUCTURED_INTERIOR_ANCHORS_REQUIRED");
   const start=x.start+u.slice(0,l).join("").length,end=x.end-u.slice(u.length-r).join("").length,insert=v.slice(l,v.length-r).join("");
   if(x.url&&(!Object.hasOwn(x.explicit,"underline")||!x.explicit.foregroundColor?.color?.rgbColor))return hold("DOC_LINK_EXPLICIT_COLOR_REQUIRED");
   if(end>start)requests.push({deleteContentRange:{range:{startIndex:start,endIndex:end,tabId:old.tabId}}});
   if(insert){
    requests.push({insertText:{location:{index:start,tabId:old.tabId},text:insert}});
    // Docs setting link can change foreground color and underline; supply
    // the exact original values in the same request. Never change a URL.
    requests.push({updateTextStyle:{range:{startIndex:start,endIndex:start+insert.length,tabId:old.tabId},textStyle:x.explicit,fields:x.url?"bold,italic,link,underline,foregroundColor":"bold,italic"}});
   }
  }
 }
 if(!requests.length||requests.length>90)return hold("DOC_STRUCTURED_NO_CHANGE_OR_LIMIT");
 const targetStructureSha256=digest(C({...old.structure,model:target}));
 if(!/^[a-f0-9]{64}$/.test(targetStructureSha256||""))return hold("DOC_STRUCTURED_DIGEST");
 return {status:"DOC_RICH_PATCH",documentId:old.documentId,revisionId:old.revisionId,tabId:old.tabId,targetStructureSha256,body:{writeControl:{requiredRevisionId:old.revisionId},requests}};
}
function v6WorkspaceNativeHoldReason(doc){
 if(!doc?.tabs?.length)return "DOC_NATIVE_STRUCTURE_REVIEW";
 const counts={table:0,image:0,attachment:0,list:0,link:0,suggestion:0,other:0};let n=0;
 function walk(x,depth){
  if(++n>500000||depth>100){counts.other++;return;}
  if(!x||typeof x!=="object")return;
  for(const [k,v] of Object.entries(x)){
   if(k==="table")counts.table++;
   if(k==="inlineObjectElement"||k==="imageProperties")counts.image++;
   if(["richLink","person","linkedContentReference","embeddedDrawingProperties","drawingProperties","equation"].includes(k))counts.attachment++;
   if(k==="bullet")counts.list++;
   if(k==="link")counts.link++;
   if(k.startsWith("suggested"))counts.suggestion++;
   walk(v,depth+1);
  }
 }
 walk(doc,0);
 return counts.suggestion?"DOC_NATIVE_SUGGESTION_REVIEW":counts.attachment?"DOC_NATIVE_ATTACHMENT_REVIEW":counts.image?"DOC_NATIVE_IMAGE_REVIEW":counts.table?"DOC_NATIVE_TABLE_REVIEW":counts.list?"DOC_NATIVE_LIST_REVIEW":counts.link?"DOC_NATIVE_LINK_REVIEW":"DOC_NATIVE_STRUCTURE_REVIEW";
}
function testV6WorkspaceStructuredMarkdown(){
 const a=[],ok=(n,v)=>{if(!v)throw Error(n);a.push(n);},C=v6NativeCanonical,enc=s=>Array.from(s).flatMap(c=>{const n=c.codePointAt(0);return n<128?[n]:n<2048?[192|(n>>6),128|(n&63)]:n<65536?[224|(n>>12),128|((n>>6)&63),128|(n&63)]:[240|(n>>18),128|((n>>12)&63),128|((n>>6)&63),128|(n&63)];}),digest=s=>{let h=2166136261;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);};
 const before="A [chapter](https://example.invalid/a) here\n\n- First item\n- Second item\n",after="A [chaptor](https://example.invalid/a) here\n\n- First text item\n- Second item\n";
 function doc(text,revisionId="r1"){
  const m=v6WorkspaceStructuredMarkdownModel(text);let i=1;
  const content=m.rows.map(p=>{const startIndex=i,els=p.runs.map(r=>{const startIndex=i;i+=r.text.length;return {startIndex,endIndex:i,textRun:{content:r.text,textStyle:{...(r.style&2?{bold:true}:{}),...(r.style&1?{italic:true}:{}),...(r.url?{link:{url:r.url},underline:true,foregroundColor:{color:{rgbColor:{blue:1}}}}:{})}}};});
   els.push({startIndex:i,endIndex:++i,textRun:{content:"\n",textStyle:{}}});return {startIndex,endIndex:i,paragraph:{paragraphStyle:{namedStyleType:"NORMAL_TEXT",direction:"LEFT_TO_RIGHT",...(p.bullet?{bullet:{listId:"l",nestingLevel:0},indentStart:{magnitude:36,unit:"PT"}}:{})},elements:els}};
  });return {documentId:"doc",revisionId,title:"Synthetic",tabs:[{tabProperties:{tabId:"t.0"},documentTab:{body:{content},lists:{l:{listProperties:{nestingLevels:[{glyphSymbol:"•",glyphFormat:"%0"}]}}}}}]};
 }
 const d=doc(before),p=v6WorkspaceDocPatchPlan(d,enc(before),enc(after),"DOC_MARKDOWN_V1",digest);
 ok("exact canonical flat list and hyperlink projection",!!v6WorkspaceStructuredProjection(d,enc(before)));
 ok("safe interior edits in link label and list text through main planner",p.status==="DOC_RICH_PATCH"&&p.body.requests.length>2&&p.body.writeControl.requiredRevisionId==="r1");
 ok("link update explicitly preserves underline and color",p.body.requests.some(x=>x.updateTextStyle?.textStyle.link?.url==="https://example.invalid/a"&&x.updateTextStyle.fields.includes("foregroundColor")&&x.updateTextStyle.textStyle.underline===true));
 ok("no structural mutation requests",p.body.requests.every(r=>r.deleteContentRange||r.insertText||r.updateTextStyle));
 ok("exact structured readback",v6WorkspaceRichPatchReadback(doc(after,"r2"),enc(after),p.targetStructureSha256,digest));
 const bad=doc(after,"r2");bad.tabs[0].documentTab.lists.l.listProperties.nestingLevels[0].glyphSymbol="○";
 ok("same Markdown but changed list glyph rejected",!v6WorkspaceRichPatchReadback(bad,enc(after),p.targetStructureSha256,digest));
 const link=doc(after,"r2");link.tabs[0].documentTab.body.content[0].paragraph.elements[1].textRun.textStyle.underline=false;
 ok("same Markdown but changed link formatting rejected",!v6WorkspaceRichPatchReadback(link,enc(after),p.targetStructureSha256,digest));
 ok("URL change held",v6WorkspaceStructuredPatch(d,enc(before),enc(after.replace("/a)","/b)")),digest).reason==="DOC_STRUCTURED_STYLE_OR_LINK_REVIEW");
 ok("list topology change held",v6WorkspaceStructuredPatch(d,enc(before),enc(after+"- Third item\n"),digest).status==="HOLD");
 ok("boundary edit held",v6WorkspaceStructuredPatch(d,enc(before),enc(before.replace("chapter","chapters")),digest).reason==="DOC_STRUCTURED_INTERIOR_ANCHORS_REQUIRED");
 ok("unsupported numbering and indentation remain held",!v6WorkspaceStructuredMarkdownModel("2. First\n3. Second\n")&&!v6WorkspaceStructuredMarkdownModel("- First\n    - Skipped\n"));
 ok("mixed numbering and bullet blocks held",!v6WorkspaceStructuredMarkdownModel("1. First\n- Second\n"));
 const nested="- First item\n  - Nested item\n    - Third item\n- Second item\n",nestedAfter=nested.replace("Nested item","Nested text item"),nd=doc(nested),nm=v6WorkspaceStructuredMarkdownModel(nested);
 nd.tabs[0].documentTab.lists.l.listProperties.nestingLevels=[{glyphSymbol:"•"},{glyphSymbol:"○"},{glyphSymbol:"▪"}];nm.rows.forEach((r,i)=>nd.tabs[0].documentTab.body.content[i].paragraph.paragraphStyle.bullet.nestingLevel=r.nesting||0);
 const np=v6WorkspaceStructuredPatch(nd,enc(nested),enc(nestedAfter),digest);ok("existing nested bullets project exactly and patch interior",np.status==="DOC_RICH_PATCH");
 const nd2=doc(nestedAfter,"r2");nd2.tabs[0].documentTab.lists=JSON.parse(JSON.stringify(nd.tabs[0].documentTab.lists));nm.rows.forEach((r,i)=>nd2.tabs[0].documentTab.body.content[i].paragraph.paragraphStyle.bullet.nestingLevel=r.nesting||0);
 ok("nested bullet exact readback",v6WorkspaceRichPatchReadback(nd2,enc(nestedAfter),np.targetStructureSha256,digest));
 ok("indent topology change held",v6WorkspaceStructuredPatch(nd,enc(nested),enc(nestedAfter.replace("    - Third","  - Third")),digest).reason==="DOC_STRUCTURED_TOPOLOGY_REVIEW");
 nd2.tabs[0].documentTab.lists.l.listProperties.nestingLevels[1].glyphSymbol="•";ok("nested glyph drift rejected",!v6WorkspaceRichPatchReadback(nd2,enc(nestedAfter),np.targetStructureSha256,digest));
 const numbered="1. First item\n2. Second item\n",numberedAfter=numbered.replace("First item","First text item"),od=doc(numbered);od.tabs[0].documentTab.lists.l.listProperties.nestingLevels=[{glyphType:"DECIMAL",glyphFormat:"%0.",startNumber:1}];
 const op=v6WorkspaceStructuredPatch(od,enc(numbered),enc(numberedAfter),digest);ok("flat decimal sequence admits text-only patch",op.status==="DOC_RICH_PATCH");
 const od2=doc(numberedAfter,"r2");od2.tabs[0].documentTab.lists=JSON.parse(JSON.stringify(od.tabs[0].documentTab.lists));ok("decimal list readback retains format and starting number",v6WorkspaceRichPatchReadback(od2,enc(numberedAfter),op.targetStructureSha256,digest));
 od2.tabs[0].documentTab.lists.l.listProperties.nestingLevels[0].startNumber=2;ok("numbered list drift held",!v6WorkspaceRichPatchReadback(od2,enc(numberedAfter),op.targetStructureSha256,digest));
 const suggest=doc(before);suggest.tabs[0].documentTab.body.content[0].paragraph.elements[0].suggestedInsertionIds=["x"];ok("suggestions held",!v6WorkspaceStructuredProjection(suggest,enc(before)));
 ok("strict safe link grammar",v6WorkspaceSafeLink("https://example.invalid/a?x=1&y=2")&&!v6WorkspaceSafeLink("javascript:alert(1)")&&!v6WorkspaceSafeLink("https://user:pw@example.invalid/"));
 const manifest={kind:"link",locator:JSON.stringify(["tabs","0","documentTab","body","content","0","paragraph","elements","1","textRun","textStyle","link"])};
 ok("ordinary external text link is structural evidence, never fetched",v6WorkspaceNativeLinkEvidence(d,manifest)&&!v6WorkspaceNativeLinkEvidence(d,{...manifest,kind:"richLink"}));
 ok("table image attachment distinct holds",v6WorkspaceNativeHoldReason({tabs:[{table:{}}]})==="DOC_NATIVE_TABLE_REVIEW"&&v6WorkspaceNativeHoldReason({tabs:[{inlineObjectElement:{}}]})==="DOC_NATIVE_IMAGE_REVIEW"&&v6WorkspaceNativeHoldReason({tabs:[{richLink:{}}]})==="DOC_NATIVE_ATTACHMENT_REVIEW");
 // Exercise real revision-bound writer protocol with mock Docs provider.
 const sp={path:"小說/測試/list.md",profile:"DOC_MARKDOWN_V1",mime:"text/markdown"},db=x=>digest(v6StrictUtf8(x)),b={mode:"ISOLATED_VALIDATION_ONLY",productionTarget:false};let text=before,live=d,version="1",response=null,receipt=null,writes=0;
 const read=()=>({id:"doc",state:"PRESENT",verified:true,path:sp.path,profile:sp.profile,parentId:"parent",version,contentSha256:db(enc(text)),bytes:enc(text)});
 const io={staged:true,readDrive:read,document:()=>live,digestText:digest,digestBytes:db,checkIsolation:()=>true,currentDrive:o=>o.id==="doc"&&o.version===version,nativePreservationWitness:(sp,o)=>({verified:true,sourceId:o.id,sourceVersion:o.version,profile:sp.profile,exportSha256:o.contentSha256,evidenceSha256:"b".repeat(64),nativeOriginalVerified:true,structureVerified:true,attachmentsVerified:true,revisionCoverageDocumented:true}),batchUpdate:(id,body)=>{if(id!=="doc"||C(body)!==C(p.body))throw Error("patch");writes++;text=after;live=doc(after,"r2");version="2";return {documentId:id,writeControl:{requiredRevisionId:"r2"}};},recordResponse:r=>{response=r;},readResponse:()=>response,recordDispatch:r=>{receipt=r;},readDispatch:()=>receipt};
 let w=createV6WorkspaceDocsWriter(io,b),destination=read();delete destination.bytes;const intent={key:"a".repeat(64),direction:"G2D",action:"G2D_UPDATE_CANDIDATE",path:sp.path,source:{contentSha256:db(enc(after))},destination};intent.nativePatch=w.prepare(intent,sp,enc(after));
 ok("structured patch through actual writer",intent.nativePatch?.targetStructureSha256===p.targetStructureSha256);
 const send=w.prepareDispatch(intent,sp,enc(after));ok("structured preflight mutation free",!writes);send();w=createV6WorkspaceDocsWriter(io,b);const to=read();delete to.bytes;
 ok("structured response recovery and readback",w.verifyDispatch(intent,to)?.verified===true&&writes===1);
 live=bad;ok("writer rejects list divergence after response",w.verifyDispatch(intent,to)===null&&writes===1);
 return a;
}
