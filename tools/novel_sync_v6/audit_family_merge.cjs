'use strict';
/* Read-only FAMILY_FULL_MERGE_GATE evidence. A current exact occurrence is
 * necessary evidence for literal inclusion, not semantic integration or a
 * proof of preservation against a prior revision. Never edit a family file,
 * normalize away a difference, or authorize a release. */
const cp=require('node:child_process'),crypto=require('node:crypto'),path=require('node:path');
const family='小說/家庭總檔/',masterPath=family+'01_家庭完整角色設定總檔.md';
const sha256=b=>crypto.createHash('sha256').update(b).digest('hex');
const blob=b=>crypto.createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
function exactCoverage(master,source){
 if(!Buffer.isBuffer(master)||!Buffer.isBuffer(source)||source.length===0)throw Error('FAMILY_COVERAGE_BYTES');
 // Strict UTF-8 round trip: replacement characters must not hide invalid bytes.
 for(const b of [master,source])if(!Buffer.from(b.toString('utf8'),'utf8').equals(b))throw Error('FAMILY_COVERAGE_UTF8');
 const at=master.indexOf(source);
 if(at>=0)return {status:'EXACT_FULL_SOURCE_PRESENT',offset:at,bytes:source.length,sha256:sha256(source)};
 // End-of-file newline difference is diagnosed, NEVER treated as exact.
 let n=source.length;while(n&&[10,13].includes(source[n-1]))n--;
 const body=source.subarray(0,n),bodyAt=n&&n!==source.length?master.indexOf(body):-1;
 return {status:bodyAt>=0?'EOF_NEWLINE_REVIEW':'NONCONTIGUOUS_OR_MISSING_REVIEW',bytes:source.length,sha256:sha256(source),offset:null};
}
/* Locate every nonblank source block and exact physical line in the master.
 * Newline separators are excluded ONLY in this supplementary diagnostic.
 * The original exact-byte check remains the only whole-source assertion.
 * Repeated lines are presence evidence, not one-to-one provenance. */
function lineRanges(bytes){
 const rows=[];let at=0;
 while(at<bytes.length){
  const lf=bytes.indexOf(10,at),end=lf<0?bytes.length:lf+1,bodyEnd=lf<0?end:lf>at&&bytes[lf-1]===13?lf-1:lf;
  const body=bytes.subarray(at,bodyEnd).toString('utf8');
  rows.push({at,end,body,blank:/^[ \t]*$/.test(body)});
  at=end;
 }
 return rows;
}
function createParagraphCoverage(master){
 const lines=lineRanges(master),index=new Map();
 for(let i=0;i<lines.length;i++){
  const k=lines[i].body;if(lines[i].blank)continue;
  if(!index.has(k))index.set(k,[]);index.get(k).push(i);
 }
 return source=>{
  const src=lineRanges(source),blocks=[];
  let start=0;
  while(start<src.length){
   if(src[start].blank){start++;continue;}
   let end=start+1;while(end<src.length&&!src[end].blank)end++;
   const group=src.slice(start,end),positions=index.get(group[0].body)||[];
   let exactAt=null;
   for(const i of positions){
    if(i+group.length>lines.length||!group.every((v,j)=>v.body===lines[i+j].body))continue;
    exactAt=lines[i].at;break;
   }
   const present=group.filter(l=>index.has(l.body)).length,at=group[0].at,to=group.at(-1).end,bytes=source.subarray(at,to);
   const status=exactAt!==null?'CONTIGUOUS_EXACT_LINE_BODIES':present===group.length?'ALL_LINES_PRESENT_NONCONTIGUOUS':present?'SOME_LINES_NOT_FOUND':'NO_LINES_FOUND';
   blocks.push({startLine:start+1,endLine:end,offset:at,bytes:bytes.length,sha256:sha256(bytes),lines:group.length,exactLinesPresent:present,status,masterOffset:exactAt,
    absentLineNumbers:group.map((l,i)=>index.has(l.body)?null:start+i+1).filter(x=>x!==null)});
   start=end;
  }
  const counts=Object.fromEntries(['CONTIGUOUS_EXACT_LINE_BODIES','ALL_LINES_PRESENT_NONCONTIGUOUS','SOME_LINES_NOT_FOUND','NO_LINES_FOUND'].map(k=>[k,blocks.filter(x=>x.status===k).length]));
  const nonblankLines=src.filter(x=>!x.blank).length,exactLinesPresent=blocks.reduce((n,b)=>n+b.exactLinesPresent,0);
  if(blocks.reduce((n,b)=>n+b.lines,0)!==nonblankLines)throw Error('FAMILY_PARAGRAPH_SCOPE');
  return {nonblankLines,exactLinesPresent,unlocatedLines:nonblankLines-exactLinesPresent,blankLines:src.length-nonblankLines,blocks:blocks.length,counts,
    reviewRanges:blocks.filter(x=>x.status!=='CONTIGUOUS_EXACT_LINE_BODIES'),literalFullSourceVerified:false,semanticIntegrationVerified:false};
 };
}
// Second-pass diagnosis only for exact-line misses. These transformations
// may alter heading/list structure, emphasis and whitespace; never promote
// a source to exact inclusion or semantic merge based on this index.
// Emit line/byte pins and bounded candidate locations, not creative text.
function formatKey(line){
 return line.trim().replace(/^#{1,6}\s+/,'').replace(/^(?:[-+*]\s+|\d+[.)]\s+)/,'').replace(/\*\*([^*]+)\*\*/g,'$1').replace(/__([^_]+)__/g,'$1').replace(/[ \t]+/g,' ').trim();
}
function createFormatCandidateReview(master){
 const text=master.toString('utf8'),lines=lineRanges(master),index=new Map(),exact=new Set(lines.filter(x=>!x.blank).map(x=>x.body));
 for(let i=0;i<lines.length;i++){
  if(lines[i].blank)continue;const k=formatKey(lines[i].body);if(!k)continue;
  if(!index.has(k))index.set(k,[]);index.get(k).push(i);
 }
 const statuses=['UNIQUE_FORMAT_LINE_CANDIDATE','MULTIPLE_FORMAT_LINE_CANDIDATES','INLINE_TEXT_CANDIDATE','NO_FORMAT_CANDIDATE'];
 // A front-matter hint is not an exemption; the authority and applicability
 // notes can contain real setting restrictions and remain in review.
 const role=x=>/^#{1,6}\s+/.test(x)?'HEADING_REVIEW':/^>\s+\*\*【[^】]*內容已完整併入/.test(x)?'HISTORICAL_MERGE_NOTICE_REVIEW':/^>\s+(?:原建立日期|建立日期|更新日期|日期)：/.test(x)?'DATE_METADATA_REVIEW':/^>\s+狀態：/.test(x)?'STATUS_METADATA_REVIEW':/^>\s+/.test(x)?'AUTHORITY_OR_SCOPE_NOTE_REVIEW':'BODY_REVIEW';
 return source=>{
  const src=lineRanges(source),rows=[];
  for(let i=0;i<src.length;i++){
   const x=src[i];if(x.blank||exact.has(x.body))continue;
   const k=formatKey(x.body),hits=k?index.get(k)||[]:[],status=hits.length===1?statuses[0]:hits.length>1?statuses[1]:k.length>=10&&text.includes(k)?statuses[2]:statuses[3];
   const first=status===statuses[2]?text.indexOf(k):-1,inline=first<0?null:{byteOffset:Buffer.byteLength(text.slice(0,first)),bytes:Buffer.byteLength(k),sha256:sha256(Buffer.from(k)),multiple:text.indexOf(k,first+1)>=0};
   const loc=hits.slice(0,8).map(j=>({line:j+1,offset:lines[j].at,sha256:sha256(Buffer.from(lines[j].body))}));
   rows.push({sourceLine:i+1,sourceOffset:x.at,sourceLineSha256:sha256(Buffer.from(x.body)),roleHint:role(x.body),status,candidateCount:hits.length,candidates:loc,...(inline?{inline}:{}),semanticIntegrationVerified:false});
  }
  const counts=Object.fromEntries(statuses.map(k=>[k,rows.filter(x=>x.status===k).length])),unlocatedRoles={};
  for(const r of rows.filter(x=>x.status===statuses[3]))unlocatedRoles[r.roleHint]=(unlocatedRoles[r.roleHint]||0)+1;
  return {unlocatedExactLines:rows.length,counts,unlocatedRoles,rows,exactInclusionUpgraded:false,semanticIntegrationVerified:false};
 };
}

function auditFamilyMerge(entries,read){
 const byPath=new Map();
 for(const e of entries){
  if(!e||typeof e.path!=='string'||byPath.has(e.path)||!/^([a-f0-9]{40})$/.test(e.sha))throw Error('FAMILY_COVERAGE_TREE');
  byPath.set(e.path,e);
 }
 const load=e=>{
  if(!e||e.mode!=='100644'||e.type!=='blob')throw Error('FAMILY_COVERAGE_REGULAR_BLOB_REQUIRED');
  const b=read(e.sha);if(!Buffer.isBuffer(b)||blob(b)!==e.sha||!b.length)throw Error('FAMILY_COVERAGE_BLOB_IDENTITY');
  return b;
 };
 const master=load(byPath.get(masterPath));
 // Scan actual numbered top-level supplements; do not collapse duplicate
 // numbers (there are two 04 documents), include future numbered sources,
 // exclude 00 navigation, subdirectory interactions and historic volumes.
 const candidates=entries.filter(e=>e.path.startsWith(family)&&/^(?:0[2-9]|[1-9]\d+)_.*\.md$/.test(e.path.slice(family.length))&&!e.path.slice(family.length).includes('/')).sort((a,b)=>Buffer.compare(Buffer.from(a.path),Buffer.from(b.path)));
 if(!candidates.length)throw Error('FAMILY_COVERAGE_EMPTY_SCOPE');
 const paragraphs=createParagraphCoverage(master),formatReview=createFormatCandidateReview(master);
 const rows=candidates.map(e=>{const bytes=load(e),exact=exactCoverage(master,bytes);if(exact.status==="EXACT_FULL_SOURCE_PRESENT")return {path:e.path,blob:e.sha,...exact};const p=paragraphs(bytes),f=formatReview(bytes);if(p.unlocatedLines!==f.unlocatedExactLines)throw Error("FAMILY_FORMAT_REVIEW_SCOPE");return {path:e.path,blob:e.sha,...exact,paragraphs:p,formatReview:f};});
 const exact=rows.filter(e=>e.status==='EXACT_FULL_SOURCE_PRESENT').length,formatCounts={},unlocatedRoles={};
 for(const r of rows)if(r.formatReview){for(const [k,v] of Object.entries(r.formatReview.counts))formatCounts[k]=(formatCounts[k]||0)+v;for(const [k,v] of Object.entries(r.formatReview.unlocatedRoles))unlocatedRoles[k]=(unlocatedRoles[k]||0)+v;}
 return {schema:1,status:exact===rows.length?'LITERAL_COVERAGE_EXACT_NOT_GATE':'LITERAL_COVERAGE_REVIEW_REQUIRED',masterBlob:blob(master),masterSha256:sha256(master),masterBytes:master.length,numberedTopLevelCandidates:rows.length,exactFullSource:exact,review:rows.length-exact,formatCounts,unlocatedRoles,rows,semanticIntegrationVerified:false,priorContentPreservationVerified:false,driveReadbackVerified:false,releaseAuthorized:false,productionWrites:0};
}
function selfTest(){
 let n=0;const ok=x=>{if(!x)throw Error('FAMILY_COVERAGE_SELF_TEST');n++;},B=s=>Buffer.from(s);
 ok(exactCoverage(B('頭\n甲\n乙\n尾'),B('甲\n乙\n')).status==='EXACT_FULL_SOURCE_PRESENT');
 ok(exactCoverage(B('甲乙'),B('甲乙\n')).status==='EOF_NEWLINE_REVIEW');
 ok(exactCoverage(B('甲\n別段\n乙'),B('甲\n乙')).status==='NONCONTIGUOUS_OR_MISSING_REVIEW');
 ok(exactCoverage(B('甲\n乙'),B('甲\r\n乙')).status==='NONCONTIGUOUS_OR_MISSING_REVIEW');
 const data=new Map(),add=(p,s)=>{const b=B(s),h=blob(b);data.set(h,b);return {path:p,sha:h,mode:'100644',type:'blob'};};
 const rows=[add(masterPath,'甲\n乙\n'),add(family+'04_a.md','甲\n'),add(family+'04_b.md','乙\n'),add(family+'33_new.md','missing'),add(family+'00_index.md','outside'),add(family+'03_互動文案/02_example.md','outside')];
 const v=auditFamilyMerge(rows,h=>data.get(h));
 ok(v.numberedTopLevelCandidates===3&&v.exactFullSource===2&&v.review===1);
 ok(!v.releaseAuthorized&&!v.semanticIntegrationVerified&&!v.priorContentPreservationVerified&&v.productionWrites===0);
 let refused=false;try{auditFamilyMerge(rows,h=>B('wrong'));}catch{refused=true;}ok(refused);
 refused=false;try{exactCoverage(B('a'),Buffer.from([0xff]));}catch{refused=true;}ok(refused);
 const p=createParagraphCoverage(B('頭\n甲\n乙\n\n丙\n另\n丁\n'));
 let q=p(B('甲\n乙\n\n丙\n丁\n\n未知\n甲\n'));
 ok(q.blocks===3&&q.counts.CONTIGUOUS_EXACT_LINE_BODIES===1&&q.counts.ALL_LINES_PRESENT_NONCONTIGUOUS===1&&q.counts.SOME_LINES_NOT_FOUND===1&&q.unlocatedLines===1&&q.reviewRanges[1].absentLineNumbers[0]===7);
 q=p(B('不存在\n'));ok(q.counts.NO_LINES_FOUND===1&&q.unlocatedLines===1);
 q=p(B('甲\r\n乙'));ok(q.counts.CONTIGUOUS_EXACT_LINE_BODIES===1&&!q.literalFullSourceVerified);
 q=p(B('甲\n甲\n'));ok(q.exactLinesPresent===2&&q.counts.ALL_LINES_PRESENT_NONCONTIGUOUS===1);
 ok(v.rows.find(x=>x.path.endsWith('33_new.md')).paragraphs.unlocatedLines===1);
 const f=createFormatCandidateReview(B("## 甲\n- **乙**\n乙\n這是有完整內容而且較長的來源片段文字。\n"));
 const z=f(B("# 甲\n* 乙\n完整內容而且較長的來源片段\n> 日期：2026-11-03\n"));
 ok(z.counts.UNIQUE_FORMAT_LINE_CANDIDATE===1&&z.counts.MULTIPLE_FORMAT_LINE_CANDIDATES===1&&z.counts.INLINE_TEXT_CANDIDATE===1&&z.counts.NO_FORMAT_CANDIDATE===1);
 ok(z.rows[0].candidates[0].line===1&&z.rows[1].candidateCount===2&&z.rows[2].inline.bytes>0&&z.unlocatedRoles.DATE_METADATA_REVIEW===1);
 ok(!z.exactInclusionUpgraded&&!z.semanticIntegrationVerified&&z.rows.every(x=>!x.semanticIntegrationVerified&&!Object.hasOwn(x,"body")));
 ok(v.rows.find(x=>x.path.endsWith("33_new.md")).formatReview.counts.NO_FORMAT_CANDIDATE===1);
 return n;
}
function run(root){
 const git=args=>cp.execFileSync('git',args,{cwd:root,maxBuffer:32*1024*1024});
 const commit=git(['rev-parse','HEAD']).toString().trim();
 if(!/^[a-f0-9]{40}$/.test(commit))throw Error('FAMILY_COVERAGE_PIN');
 const entries=git(['ls-tree','-r','-z',commit,'--',family]).toString('utf8').split('\0').filter(Boolean).map(s=>{const m=/^(\d+) ([a-z]+) ([a-f0-9]{40})\t([\s\S]+)$/.exec(s);if(!m)throw Error('FAMILY_COVERAGE_ENTRY');return {mode:m[1],type:m[2],sha:m[3],path:m[4]};});
 return {commit,checks:selfTest(),...auditFamilyMerge(entries,h=>git(['cat-file','blob',h]))};
}
if(require.main===module){
 const root=process.argv[2];if(!root||process.argv.length!==3)throw Error('Usage: audit_family_merge.cjs <pinned-main-checkout>');
 console.log(JSON.stringify(run(path.resolve(root))));
}
module.exports={exactCoverage,createParagraphCoverage,createFormatCandidateReview,auditFamilyMerge,selfTest,run};
