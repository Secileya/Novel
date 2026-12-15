/* Exact existing rectangular table, Markdown pipe representation only.
 * Google Docs table/row/cell index offsets: table starts at S, each row
 * and cell consumes one leading unit, table consumes one trailing unit.
 * https://developers.google.com/workspace/docs/api/how-tos/tables
 * Do not touch table delimiters, last cell newline, merges or geometry.
 */
function v6WorkspaceTableModel(text){
 if(typeof text!=="string"||!text||text.length>65536||/[\r\t\x00-\x09\x0b-\x1f\x7f\uFEFF]/.test(text)||/[\uD800-\uDFFF]/u.test(text))return null;
 const terminal=text.endsWith("\n"),lines=(terminal?text.slice(0,-1):text).split("\n");
 if(lines.length<3||lines.length>65)return null;
 const split=s=>s.startsWith("| ")&&s.endsWith(" |")?s.slice(2,-2).split(" | "):null,head=split(lines[0]),separator=split(lines[1]);
 if(!head||head.length<2||head.length>16||!separator||separator.length!==head.length||separator.some(x=>x!=="---"))return null;
 const rows=[];
 for(const line of [lines[0],...lines.slice(2)]){
  const cells=split(line);if(!cells||cells.length!==head.length)return null;
  const row=[];
  for(const value of cells){
   if(!value||value.trim()!==value||value.includes("|"))return null;
   const m=v6WorkspaceMarkdownModel(value);if(!m||m.paragraphs.length!==1||m.paragraphs[0].level!==0||v6WorkspaceMarkdownRender(m)!==value)return null;
   row.push(m.paragraphs[0].runs);
  }rows.push(row);
 }
 return {terminal,columns:head.length,rows};
}
function v6WorkspaceTableRender(m){
 const row=r=>"| "+r.join(" | ")+" |",rows=m.rows.map(r=>row(r.map(c=>c.map(x=>"*".repeat(x.style)+x.text+"*".repeat(x.style)).join(""))));
 return [rows[0],row(Array(m.columns).fill("---")),...rows.slice(1)].join("\n")+(m.terminal?"\n":"");
}
function v6WorkspaceTableProjection(doc,bytes){
 const C=v6NativeCanonical,eq=(a,b)=>C(a)===C(b),keys=(o,a)=>o&&typeof o==="object"&&!Array.isArray(o)&&Object.keys(o).every(k=>a.includes(k));
 if(!keys(doc,["documentId","revisionId","title","tabs","suggestionsViewMode"])||typeof doc.documentId!=="string"||typeof doc.revisionId!=="string"||!doc.revisionId||doc.tabs?.length!==1||doc.tabs[0].childTabs?.length)return null;
 const t=doc.tabs[0],dt=t.documentTab,tabId=t.tabProperties?.tabId;
 if(!keys(t,["tabProperties","documentTab","childTabs"])||!v6NativeDocsTabId(tabId)||!keys(dt,["body","namedStyles","documentStyle","inlineObjects","positionedObjects","headers","footers","footnotes","lists","namedRanges"])||!keys(dt.body,["content"])||!Array.isArray(dt.body.content)||["inlineObjects","positionedObjects","headers","footers","footnotes","lists","namedRanges"].some(k=>dt[k]&&Object.keys(dt[k]).length))return null;
 // Reject suggestions, object references and unexpected index-bearing
 // metadata rather than erase them in a generic normalization.
 let count=0;
 const unsafe=(x,depth=0)=>{if(++count>150000||depth>80)return true;if(!x||typeof x!=="object")return false;return Object.entries(x).some(([k,v])=>k.startsWith("suggested")||["link","inlineObjectElement","positionedObjectIds","richLink","person","equation","linkedContentReference"].includes(k)||unsafe(v,depth+1));};
 if(unsafe(doc))return null;
 let text;try{text=v6StrictUtf8(bytes);}catch(_){return null;}
 const model=v6WorkspaceTableModel(text);if(!model||v6WorkspaceTableRender(model)!==text)return null;
 let pos=1,seenTable=false,tableRows=[],cellRuns=[],bodyShape=[];
 function paragraph(item,expected,blank=false){
  if(!keys(item,["startIndex","endIndex","paragraph"])||item.startIndex!==pos||!keys(item.paragraph,["paragraphStyle","elements"])||!Array.isArray(item.paragraph.elements))return null;
  const p=item.paragraph,ps=p.paragraphStyle||{};
  if(!keys(ps,["namedStyleType","direction","alignment","spaceAbove","spaceBelow","lineSpacing","indentStart","indentEnd","indentFirstLine","keepWithNext","keepLinesTogether","avoidWidowAndOrphan"])||ps.namedStyleType&&ps.namedStyleType!=="NORMAL_TEXT"||ps.direction&&ps.direction!=="LEFT_TO_RIGHT")return null;
  const runs=[];let newlineStyle=null,ended=false;
  for(const el of p.elements){
   const r=el.textRun,s=r?.textStyle||{};
   if(ended||!keys(el,["startIndex","endIndex","textRun"])||!keys(r,["content","textStyle"])||typeof r.content!=="string"||!r.content||el.startIndex!==pos||el.endIndex!==pos+r.content.length||!keys(s,["bold","italic"])||Object.values(s).some(v=>typeof v!=="boolean"))return null;
   const nl=r.content.endsWith("\n"),part=nl?r.content.slice(0,-1):r.content,style=(s.bold===true?2:0)+(s.italic===true?1:0);
   if(part.includes("\n"))return null;
   if(part){const prev=runs.at(-1);if(prev?.style===style&&prev.end===pos){if(!eq(prev.explicit,s))return null;prev.text+=part;prev.end+=part.length;}else runs.push({text:part,style,explicit:s,start:pos,end:pos+part.length});}
   if(nl){ended=true;newlineStyle=s;}pos+=r.content.length;
  }
  if(!ended||item.endIndex!==pos||!eq(runs.map(({text,style})=>({text,style})),expected))return null;
  return {runs,shape:{kind:blank?"BLANK":"CELL_PARAGRAPH",paragraphStyle:ps,runStyles:runs.map(x=>x.explicit),newlineStyle}};
 }
 for(const item of dt.body.content){
  if(item.sectionBreak&&item.endIndex===1&&pos===1&&!bodyShape.length){bodyShape.push({section:item});continue;}
  if(item.paragraph){const p=paragraph(item,[],true);if(!p)return null;bodyShape.push(p.shape);continue;}
  if(seenTable||!keys(item,["startIndex","endIndex","table"])||item.startIndex!==pos)return null;
  const table=item.table;
  if(!keys(table,["rows","columns","tableRows","columnProperties"])||table.rows!==model.rows.length||table.columns!==model.columns||table.tableRows?.length!==table.rows)return null;
  seenTable=true;pos++;
  for(let r=0;r<table.rows;r++){
   const tr=table.tableRows[r];
   if(!keys(tr,["startIndex","endIndex","tableCells","tableRowStyle"])||tr.startIndex!==pos||tr.tableCells?.length!==table.columns)return null;
   pos++;const cells=[],runs=[];
   for(let c=0;c<table.columns;c++){
    const tc=tr.tableCells[c],style=tc.tableCellStyle||{};
    if(!keys(tc,["startIndex","endIndex","content","tableCellStyle"])||tc.startIndex!==pos||tc.content?.length!==1||(style.rowSpan??1)!==1||(style.columnSpan??1)!==1)return null;
    pos++;const p=paragraph(tc.content[0],model.rows[r][c]);
    if(!p||tc.endIndex!==pos)return null;
    cells.push({style,paragraph:p.shape});runs.push(p.runs);
   }
   if(tr.endIndex!==pos)return null;tableRows.push({style:tr.tableRowStyle||null,cells});cellRuns.push(runs);
  }
  pos++;if(item.endIndex!==pos)return null;bodyShape.push({kind:"TABLE",rows:tableRows,columnProperties:table.columnProperties||null});
 }
 if(!seenTable||bodyShape.at(-1)?.kind!=="BLANK"||bodyShape.filter(x=>x.kind==="BLANK").length>2)return null;
 const {body,...tabMetadata}=dt,{tabs,documentId,revisionId,...docMetadata}=doc;
 return {model,cellRuns,tabId,documentId,revisionId,structure:{kind:"TABLE_MARKDOWN_V1",model,bodyShape,tabMetadata,tabProperties:t.tabProperties,docMetadata}};
}
function v6WorkspaceTablePatch(doc,before,after,digest){
 const hold=reason=>({status:"HOLD",reason}),old=v6WorkspaceTableProjection(doc,before),C=v6NativeCanonical;
 if(!old||typeof digest!=="function")return hold("DOC_TABLE_SOURCE_NOT_EXACT");
 let text;try{text=v6StrictUtf8(after);}catch(_){return hold("DOC_UTF8");}
 const target=v6WorkspaceTableModel(text);
 if(!target||v6WorkspaceTableRender(target)!==text||target.terminal!==old.model.terminal||target.columns!==old.model.columns||target.rows.length!==old.model.rows.length)return hold("DOC_TABLE_TOPOLOGY_REVIEW");
 const requests=[];
 for(let r=target.rows.length-1;r>=0;r--)for(let c=target.columns-1;c>=0;c--){
  const a=old.cellRuns[r][c],b=target.rows[r][c];if(a.length!==b.length)return hold("DOC_TABLE_STYLE_REVIEW");
  for(let j=a.length-1;j>=0;j--){
   const x=a[j],y=b[j];if(x.style!==y.style)return hold("DOC_TABLE_STYLE_REVIEW");if(x.text===y.text)continue;
   // Limit mutable cells to BMP letters/numbers/punctuation/ordinary
   // spaces; combining marks, bidi, joiners and astral graphemes hold.
   if(!/^[\p{L}\p{N}\p{P} ]+$/u.test(x.text)||!/^[\p{L}\p{N}\p{P} ]+$/u.test(y.text)||/[\uD800-\uDFFF]/.test(x.text+y.text))return hold("DOC_TABLE_GRAPHEME_REVIEW");
   let l=0,z=0;while(l<x.text.length&&l<y.text.length&&x.text[l]===y.text[l])l++;
   while(z<x.text.length-l&&z<y.text.length-l&&x.text[x.text.length-1-z]===y.text[y.text.length-1-z])z++;
   if(!l||!z)return hold("DOC_TABLE_INTERIOR_ANCHORS_REQUIRED");
   const start=x.start+l,end=x.end-z,insert=y.text.slice(l,y.text.length-z);
   if(end>start)requests.push({deleteContentRange:{range:{startIndex:start,endIndex:end,tabId:old.tabId}}});
   if(insert){requests.push({insertText:{location:{index:start,tabId:old.tabId},text:insert}});requests.push({updateTextStyle:{range:{startIndex:start,endIndex:start+insert.length,tabId:old.tabId},textStyle:x.explicit,fields:"bold,italic"}});}
  }
 }
 if(!requests.length||requests.length>90)return hold("DOC_TABLE_NO_CHANGE_OR_LIMIT");
 const targetStructureSha256=digest(C({...old.structure,model:target}));
 if(!/^[a-f0-9]{64}$/.test(targetStructureSha256||""))return hold("DOC_TABLE_DIGEST");
 return {status:"DOC_RICH_PATCH",documentId:old.documentId,revisionId:old.revisionId,tabId:old.tabId,targetStructureSha256,body:{writeControl:{requiredRevisionId:old.revisionId},requests}};
}
// Synthetic test-only document and independent request application; not a provider.
function v6WorkspaceSyntheticTableDoc(text,revisionId="r1",documentId="doc"){
  const m=v6WorkspaceTableModel(text);let pos=1;
  function para(runs){const startIndex=pos,elements=runs.map(r=>{const startIndex=pos;pos+=r.text.length;return {startIndex,endIndex:pos,textRun:{content:r.text,textStyle:{...(r.style&2?{bold:true}:{}),...(r.style&1?{italic:true}:{})}}};});elements.push({startIndex:pos,endIndex:++pos,textRun:{content:"\n",textStyle:{}}});return {startIndex,endIndex:pos,paragraph:{paragraphStyle:{namedStyleType:"NORMAL_TEXT",direction:"LEFT_TO_RIGHT"},elements}};}
  const lead=para([]),startIndex=pos++,tableRows=m.rows.map(row=>{const startIndex=pos++,tableCells=row.map(cell=>{const startIndex=pos++,content=[para(cell)];return {startIndex,endIndex:pos,content,tableCellStyle:{rowSpan:1,columnSpan:1,contentAlignment:"TOP"}};});return {startIndex,endIndex:pos,tableCells,tableRowStyle:{minRowHeight:{magnitude:10,unit:"PT"}}};}),table={startIndex,endIndex:++pos,table:{rows:m.rows.length,columns:m.columns,tableRows,columnProperties:[{widthType:"EVENLY_DISTRIBUTED"},{widthType:"EVENLY_DISTRIBUTED"}]}};
  return {documentId,revisionId,tabs:[{tabProperties:{tabId:"t.0"},documentTab:{body:{content:[lead,table,para([])]}}}]};
 }
function v6WorkspaceSyntheticTableApply(d,body,target){
 function units(d){const content=d.tabs[0].documentTab.body.content,z=[];const sentinel=k=>z.push({marker:k}),para=p=>{for(const el of p.paragraph.elements)for(const ch of el.textRun.content.split(""))z.push({ch,style:JSON.parse(JSON.stringify(el.textRun.textStyle))});};for(const item of content){if(item.paragraph)para(item);else{sentinel("TABLE_START");for(const row of item.table.tableRows){sentinel("ROW_START");for(const cell of row.tableCells){sentinel("CELL_START");para(cell.content[0]);}}sentinel("TABLE_END");}}return z;}
 const actual=units(d);for(const request of body.requests){if(request.deleteContentRange){const r=request.deleteContentRange.range,removed=actual.splice(r.startIndex-1,r.endIndex-r.startIndex);if(removed.some(x=>x.marker||x.ch==="\n"))throw Error("table delimiter deletion");}else if(request.insertText){const r=request.insertText,i=r.location.index-1,style=actual[i-1]?.style;if(!style||actual[i-1].ch==="\n")throw Error("table delimiter insert");actual.splice(i,0,...r.text.split("").map(ch=>({ch,style:JSON.parse(JSON.stringify(style))})));}else{const r=request.updateTextStyle;for(let i=r.range.startIndex-1;i<r.range.endIndex-1;i++){if(!actual[i].style||actual[i].ch==="\n")throw Error("table delimiter style");for(const k of r.fields.split(",")){if(r.textStyle[k]===undefined)delete actual[i].style[k];else actual[i].style[k]=r.textStyle[k];}}}}
 return v6NativeCanonical(actual)===v6NativeCanonical(units(target));
}
function testV6WorkspaceTableMarkdown(){
 const a=[],ok=(n,v)=>{if(!v)throw Error(n);a.push(n)},C=v6NativeCanonical,digest=s=>{let h=2166136261;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);},enc=s=>Array.from(s).flatMap(c=>{const n=c.codePointAt(0);return n<128?[n]:n<2048?[192|(n>>6),128|(n&63)]:n<65536?[224|(n>>12),128|((n>>6)&63),128|(n&63)]:[240|(n>>18),128|((n>>12)&63),128|((n>>6)&63),128|(n&63)];});
 const before="| Name | Status |\n| --- | --- |\n| **First item** | ready now |\n| Second item | ready later |\n",after=before.replace("First item","First text item").replace("ready later","ready much later");
 const doc=(text,revisionId="r1")=>v6WorkspaceSyntheticTableDoc(text,revisionId);
 const d=doc(before),p=v6WorkspaceDocPatchPlan(d,enc(before),enc(after),"DOC_MARKDOWN_V1",digest),t=d.tabs[0].documentTab.body.content[1];
 ok("exact rectangular Markdown projection",!!v6WorkspaceTableProjection(d,enc(before)));
 ok("same-ID revision-bound cell updates",p.status==="DOC_RICH_PATCH"&&p.body.writeControl.requiredRevisionId==="r1");
 ok("descending UTF16 requests strictly inside changed cells",p.body.requests.every(x=>{const q=x.deleteContentRange?.range||x.updateTextStyle?.range||x.insertText?.location,i=q.startIndex??q.index;return t.table.tableRows.slice(1).some(r=>r.tableCells.some(c=>i>c.content[0].startIndex&&i<c.content[0].endIndex-1));}));
 ok("no table or newline edits",p.body.requests.every(x=>x.deleteContentRange||x.updateTextStyle||x.insertText&&!x.insertText.text.includes("\n")));
 // Independently materialize API index space with structural sentinel units,
 // then apply actual emitted operations. A boundary edit cannot pass.

 ok("independent index-space simulation applies exact target without altering delimiters",v6WorkspaceSyntheticTableApply(d,p.body,doc(after,"r2")));
 ok("exact table structural readback",v6WorkspaceRichPatchReadback(doc(after,"r2"),enc(after),p.targetStructureSha256,digest));
 for(const [label,change] of [["cell alignment",t=>t.table.tableRows[0].tableCells[0].tableCellStyle.contentAlignment="BOTTOM"],["column width",t=>t.table.columnProperties[0].widthType="FIXED_WIDTH"],["row height",t=>t.table.tableRows[0].tableRowStyle.minRowHeight.magnitude=20]]){
  const z=doc(after,"r2");change(z.tabs[0].documentTab.body.content[1]);ok(label+" drift rejected",!v6WorkspaceRichPatchReadback(z,enc(after),p.targetStructureSha256,digest));
 }
 const merged=doc(before);merged.tabs[0].documentTab.body.content[1].table.tableRows[0].tableCells[0].tableCellStyle.columnSpan=2;ok("merged cells held",!v6WorkspaceTableProjection(merged,enc(before)));
 const nested=doc(before);nested.tabs[0].documentTab.body.content[1].table.tableRows[0].tableCells[0].content.push({table:{}});ok("nested cell structure held",!v6WorkspaceTableProjection(nested,enc(before)));
 const bad=doc(before);bad.tabs[0].documentTab.body.content[1].table.tableRows[0].tableCells[0].startIndex++;ok("incorrect provider index held",!v6WorkspaceTableProjection(bad,enc(before)));
 ok("row removal held",v6WorkspaceTablePatch(d,enc(before),enc(after.split("\n").slice(0,3).join("\n")+"\n"),digest).status==="HOLD");
 ok("style change held",v6WorkspaceTablePatch(d,enc(before),enc(after.replace("**First text item**","First text item")),digest).status==="HOLD");
 ok("whole cell replacement held",v6WorkspaceTablePatch(d,enc(before),enc(before.replace("ready now","different")),digest).status==="HOLD");
 ok("noncanonical delimiters and alignment syntax held",!v6WorkspaceTableModel(before.replace("| --- | --- |","| :--- | --- |")));
 ok("wrong export held",!v6WorkspaceTableProjection(d,enc(after)));
 const sp={path:"小說/Test/table.md",profile:"DOC_MARKDOWN_V1",mime:"text/markdown"};ok("imported table same shape admitted",v6WorkspaceImportedStructure(d,enc(before),sp,digest)?.kind==="TABLE_MARKDOWN");
 let live=d,text=before,version="1",response=null,receipt=null,writes=0;const db=x=>digest(v6StrictUtf8(x)),b={mode:"ISOLATED_VALIDATION_ONLY",productionTarget:false},read=()=>({id:"doc",state:"PRESENT",verified:true,path:sp.path,profile:sp.profile,parentId:"parent",version,contentSha256:db(enc(text)),bytes:enc(text)}),io={staged:true,readDrive:read,document:()=>live,digestText:digest,digestBytes:db,checkIsolation:()=>true,currentDrive:o=>o.id==="doc"&&o.version===version,nativePreservationWitness:(sp,o)=>({verified:true,sourceId:o.id,sourceVersion:o.version,profile:sp.profile,exportSha256:o.contentSha256,evidenceSha256:"b".repeat(64),nativeOriginalVerified:true,structureVerified:true,attachmentsVerified:true,revisionCoverageDocumented:true}),batchUpdate:(id,body)=>{if(id!=="doc"||C(body)!==C(p.body))throw Error("patch");writes++;text=after;live=doc(after,"r2");version="2";return {documentId:id,writeControl:{requiredRevisionId:"r2"}};},recordResponse:r=>{response=r;},readResponse:()=>response,recordDispatch:r=>{receipt=r;},readDispatch:()=>receipt};
 let w=createV6WorkspaceDocsWriter(io,b),destination=read();delete destination.bytes;const intent={key:"a".repeat(64),direction:"G2D",action:"G2D_UPDATE_CANDIDATE",path:sp.path,source:{contentSha256:db(enc(after))},destination};intent.nativePatch=w.prepare(intent,sp,enc(after));
 ok("table patch uses existing preservation and revision writer",intent.nativePatch?.targetStructureSha256===p.targetStructureSha256);
 const send=w.prepareDispatch(intent,sp,enc(after));ok("preflight does not modify table",writes===0);send();w=createV6WorkspaceDocsWriter(io,b);const to=read();delete to.bytes;ok("staged response and exact cell readback",w.verifyDispatch(intent,to)?.verified===true&&writes===1);
 live.tabs[0].documentTab.body.content[1].table.tableRows[0].tableCells[0].tableCellStyle.contentAlignment="BOTTOM";ok("writer rejects same bytes but changed cell style",w.verifyDispatch(intent,to)===null);
 return a;
}
