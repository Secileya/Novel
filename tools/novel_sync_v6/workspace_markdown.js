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
 return p.status==="DOC_LITERAL_PATCH"||profile!=="DOC_MARKDOWN_V1"?p:v6WorkspaceRichMarkdownPlan(doc,before,after,digest);
}
function v6WorkspaceDocPatchAdmitted(p){return p?.status==="DOC_LITERAL_PATCH"||p?.status==="DOC_RICH_PATCH";}
function v6WorkspaceRichPatchReadback(doc,bytes,expected,digest){
 if(!expected)return true;
 const x=v6WorkspaceRichDocProjection(doc,bytes);
 return !!x&&digest(v6NativeCanonical(x.structure))===expected;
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
