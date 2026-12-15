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
 const rows=candidates.map(e=>({path:e.path,blob:e.sha,...exactCoverage(master,load(e))}));
 const exact=rows.filter(e=>e.status==='EXACT_FULL_SOURCE_PRESENT').length;
 return {schema:1,status:exact===rows.length?'LITERAL_COVERAGE_EXACT_NOT_GATE':'LITERAL_COVERAGE_REVIEW_REQUIRED',masterBlob:blob(master),masterSha256:sha256(master),masterBytes:master.length,numberedTopLevelCandidates:rows.length,exactFullSource:exact,review:rows.length-exact,rows,semanticIntegrationVerified:false,priorContentPreservationVerified:false,driveReadbackVerified:false,releaseAuthorized:false,productionWrites:0};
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
module.exports={exactCoverage,auditFamilyMerge,selfTest,run};
