const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const crypto = require('node:crypto');
const assert = require('node:assert/strict');
const results = [];
function sha(b) { return crypto.createHash('sha1').update(Buffer.from(`blob ${b.length}\0`)).update(Buffer.from(b)).digest('hex'); }
function context() {
  const props = {};
  const c = vm.createContext({console, Date, JSON, Error, Utilities: {
    DigestAlgorithm: {SHA_1: 'sha1'},
    newBlob: (b, mime, name) => { const buf = typeof b === 'string' ? Buffer.from(b) : Buffer.from(b || []);
      return {getBytes: () => [...buf], getDataAsString: () => buf.toString('utf8'), name, mime}; },
    computeDigest: (algorithm, b) => [...crypto.createHash(algorithm).update(Buffer.from(b)).digest()],
    base64Decode: x => [...Buffer.from(x, 'base64')], base64Encode: x => Buffer.from(x).toString('base64'),sleep:()=>{}
  }, PropertiesService: {getScriptProperties: () => ({getProperty: k => props[k] || null, setProperty: (k,v) => props[k] = v})}});
  for (const f of ['SyncCore.gs', 'OriginalRouting.gs', 'GitHubToDrive.gs', 'DriveToGitHub.gs']) vm.runInContext(fs.readFileSync(path.join(__dirname, f), 'utf8'), c, {filename: f});
  c.props = props; c.nsSave_ = () => {}; c.nsReceipt_ = () => {}; c.nsPollChanges_ = () => {};
  return c;
}
function state(c, text = 'base') {
  const b = [...Buffer.from(text)], h = sha(b), p = '小說/測試/原文.md';
  const s = {schema:1, files: {[p]: {id: 'D', gitSha:h}}, watch: {D:{path:p, baseGit:h, baseDrive:h, verified:true, version:'1', modifiedTime:'T1'}},
    reversePending: {}, candidates:{}, errors:{}, folders:{}, discovery:{complete:true}};
  const x = {state:s, git:{head:'HEAD', tree:'TREE', files:{[p]:{sha:h,mode:'100644',size:b.length}}},
    folder:{}, used:0, deadline:Date.now()+10000};
  c.nsRouteForLiveOriginal_ = (_c, m) => m.id === 'D' ? {path:p,managedParent:'P',reviewed:true} : null;
  return {x,p,b,h};
}
function read(text, version = '2') { const b = [...Buffer.from(text)]; return {bytes:b, sha:sha(b), meta:{id:'D',name:'原文.md',mimeType:'text/markdown',version,modifiedTime:'T'+version}}; }
function test(name, fn) { try { fn(); results.push({name,passed:true}); } catch(e) { results.push({name,passed:false,error:e.stack}); process.exitCode=1; } }

test('Git blob hash preserves Unicode, BOM, CRLF and binary bytes', () => {
  const c=context(); for(const b of [Buffer.from('\ufeff中文\r\n'), Buffer.from([0,255,128,1]),Buffer.alloc(0)]) assert.equal(c.nsSha_([...b]),sha(b));
});
test('Three-way baseline: both edit means conflict even if timestamps match', () => {
  const c=context();assert.equal(c.nsDecision_('A','A','B','C'),'CONFLICT');assert.equal(c.nsDecision_('A','A','A','C'),'DRIVE_TO_REVIEW');
  assert.equal(c.nsDecision_('A','A','B','A'),'GIT_TO_DRIVE');assert.equal(c.nsDecision_('A','A','C','C'),'SAME');
});
test('Deletion does not propagate as destructive deletion', () => {
  const c=context();assert.equal(c.nsDecision_('A','A',null,'A'),'KEEP_HISTORY');assert.equal(c.nsDecision_('A','A','A',null),'RESTORE_DRIVE');
});
test('Unsafe paths rejected', () => {
  const c=context();for(const p of ['../x','a/../x','/x','a\\x','a//x','a\0x']) assert.throws(()=>c.nsPath_(p));
});
test('ZIP, generated receipts, old backups and reading volumes excluded', () => {
  const c=context(); for(const p of ['a.zip','AUTO_123/01.md','GPT_SYNC_CHECKPOINT/a.json','歷史備份/a.md','05_最新版閱讀分卷/01.md','CURRENT_SOURCE_INDEX.json','NOVEL_BIDIRECTIONAL_V1/原始檔/a.md']) assert.equal(c.nsSkip_(p),true,p);
  assert.equal(c.nsSkip_('小說/測試/原文.md'),false);
});
test('Auto-main disabled without explicit grant, and prefix matching has boundaries', () => {
  const c=context();const m={mimeType:'text/markdown'};assert.equal(c.nsMainAllowed_('小說/測試/a.md',null,m),false);
  c.props.NOVEL_AUTO_MAIN_ENABLED='true';c.props.NOVEL_MAIN_WRITE_PREFIXES='["小說/測試"]';
  assert.equal(c.nsMainAllowed_('小說/測試/a.md',null,m),true);assert.equal(c.nsMainAllowed_('小說/測試別處/a.md',null,m),false);
});
test('Family merge gate and native export ambiguity route to review', () => {
  const c=context();c.props.NOVEL_AUTO_MAIN_ENABLED='true';c.props.NOVEL_MAIN_WRITE_PREFIXES='["小說"]';
  assert.equal(c.nsMainAllowed_('小說/家庭總檔/02_補充.md',null,{mimeType:'text/markdown'}),false);
  assert.equal(c.nsMainAllowed_('小說/測試/a.md',null,{mimeType:c.NS.docMime}),false);
  assert.equal(c.nsMainAllowed_('小說/測試/a.txt',{reviewed:true,export:'text/plain'},{mimeType:c.NS.docMime}),true);
});
test('No-change forward run performs zero reads and zero uploads', () => {
  const c=context(),{x}=state(c);c.nsObserve_=()=>{throw Error('unexpected read')};c.nsUpload_=()=>{throw Error('unexpected write')};
  const r=c.nsForward_(x);assert.equal(r.uploaded,0);assert.equal(r.pendingAtStart,0);
});
test('Forward initial discovery resumes without uploading blindly', () => {
  const c=context(),{x}=state(c);x.state.discovery={complete:false,queue:[{}]};c.nsDiscover_=()=>false;
  c.nsUpload_=()=>{throw Error('unexpected upload')};assert.equal(c.nsForward_(x).status,'DISCOVERY_CHECKPOINTED');
});
test('Missing Drive target restores source without deleting history', () => {
  const c=context(),{x,p}=state(c);x.state.watch.D.missing=true;
  c.nsObserve_=()=>{const e=Error('not found');e.httpStatus=404;throw e};let uploaded=0;c.nsUpload_=()=>uploaded++;
  assert.equal(c.nsForward_(x).uploaded,1);assert.equal(uploaded,1);assert.ok(x.state.watch.D);
});
test('Unstaged Drive edit is preserved before a new Git version is published', () => {
  const c=context(),{x,p}=state(c);x.git.files[p].sha='NEW_GIT';
  c.nsObserve_=()=>{x.state.watch.D.dirty=true;return read('drive edit')};c.nsUpload_=()=>{throw Error('would overwrite unstaged edit')};
  assert.equal(c.nsForward_(x).uploaded,0);
});
test('Drive-only change auto-writes authorized main and advances common baseline', () => {
  const c=context(),{x,p}=state(c),r=read('Drive only');x.state.reversePending.D=true;
  c.nsMeta_=()=>r.meta;c.nsStableRead_=()=>r;c.nsMainAllowed_=()=>true;let calls=0;
  c.nsWriteMain_=()=>{calls++;x.git.files[p].sha=r.sha;return {main:true,commit:'NEW'}};
  c.nsStage_=()=>{throw Error('unexpected review')};
  const out=c.nsReverse_(x);assert.equal(out.mainWrites,1);assert.equal(calls,1);assert.equal(x.state.watch.D.baseGit,r.sha);assert.equal(x.state.watch.D.baseDrive,r.sha);
  const again=c.nsReverse_(x);assert.equal(again.mainWrites,0);assert.equal(calls,1);
});
test('Conflict never calls main writer and preserves full Drive version', () => {
  const c=context(),{x,p}=state(c),r=read('Drive conflict');x.git.files[p].sha='GIT_EDIT';x.state.reversePending.D=true;
  c.nsMeta_=()=>r.meta;c.nsStableRead_=()=>r;c.nsMainAllowed_=()=>true;
  c.nsWriteMain_=()=>{throw Error('main overwrite')};let saved;c.nsStage_=(ctx,id,raw,path,reason)=>{saved={raw,path,reason};return {commit:'REVIEW'}};
  const out=c.nsReverse_(x);assert.equal(out.conflicts,1);assert.equal(out.staged,1);assert.equal(saved.reason,'CONFLICT');assert.deepEqual(saved.raw.bytes,r.bytes);
});
test('Main race falls back to review instead of forcing a branch', () => {
  const c=context(),{x}=state(c),r=read('drive change');x.state.reversePending.D=true;
  c.nsMeta_=()=>r.meta;c.nsStableRead_=()=>r;c.nsMainAllowed_=()=>true;c.nsWriteMain_=()=>null;
  let reason;c.nsStage_=(ctx,id,raw,path,why)=>{reason=why;return {commit:'R'}};
  const out=c.nsReverse_(x);assert.equal(out.mainWrites,0);assert.equal(reason,'CONCURRENT_MAIN_CHANGE');assert.equal(out.conflicts,1);
});
test('Crash after committed main is recovered without another commit', () => {
  const c=context(),{x,p}=state(c),r=read('already committed');x.git.files[p].sha=r.sha;x.state.reversePending.D=true;
  c.nsMeta_=()=>r.meta;c.nsStableRead_=()=>r;c.nsWriteMain_=()=>{throw Error('duplicate commit')};c.nsStage_=()=>{throw Error('duplicate review')};
  const out=c.nsReverse_(x);assert.equal(out.mainWrites,0);assert.equal(x.state.watch.D.baseGit,r.sha);assert.equal(x.state.watch.D.dirty,false);
});
test('Branch head race is rejected by fast-forward writer', () => {
  const c=context(),{x,p,h}=state(c),r=read('safe change');
  c.nsSnapshot_=()=>({head:'OLD',tree:'T',files:{[p]:{sha:h,mode:'100644'}}});let updates=0;
  c.nsMeta_=()=>r.meta;
  c.nsGh_=(url,method,body)=>{
    if(url==='/git/blobs')return {sha:r.sha};if(url==='/git/trees')return {sha:'NT'};if(url==='/git/commits')return {sha:'NC'};
    if(url.startsWith('/git/refs/heads/')){updates++;assert.equal(body.force,false);const e=Error('race');e.httpStatus=422;throw e;}throw Error(url);
  };
  assert.equal(c.nsWriteMain_(x,'D',r,p,h),null);assert.equal(updates,1);
});
test('Main path changed since common baseline causes zero writes', () => {
  const c=context(),{x,p,h}=state(c);c.nsSnapshot_=()=>({files:{[p]:{sha:'CONCURRENT'}}});c.nsGh_=()=>{throw Error('unexpected write')};
  assert.equal(c.nsWriteMain_(x,'D',read('edit'),p,h),null);
});
test('Drive change log checkpoints scoped events and ignores outside files', () => {
  const c=context(),{x}=state(c);delete c.nsPollChanges_;vm.runInContext(fs.readFileSync(path.join(__dirname,'SyncCore.gs'),'utf8'),c);
  x.state.changeToken='TOKEN1';x.state.discovery={seen:{P:true},queue:[],complete:true};c.nsSave_=()=>{};
  c.nsFetch_=()=>({getContentText:()=>JSON.stringify({newStartPageToken:'TOKEN2',changes:[
    {fileId:'D',file:{parents:['P']}},{fileId:'OUTSIDE',file:{parents:['Q']}},{fileId:'NEW',file:{parents:['P']}}]})});
  c.nsPollChanges_(x);assert.equal(x.state.changeToken,'TOKEN2');assert.equal(x.state.reversePending.D,true);assert.equal(x.state.reversePending.OUTSIDE,undefined);assert.equal(x.state.discovery.queue[0].id,'P');
});
test('Version changes while reading block the transfer', () => {
  const c=context();let count=0;c.nsMeta_=()=>({version:String(++count),modifiedTime:'T'});c.nsDriveBytes_=()=>[1];
  assert.throws(()=>c.nsStableRead_('D'),/changed during read/);
});
test('Raw upload recovers orphan created before checkpoint, with no duplicate', () => {
  const c=context(),{x,p,b,h}=state(c);let creates=0;const existing={getId:()=> 'ORPHAN',getDescription:()=>'',getBlob:()=>({getBytes:()=>b})};
  c.nsTargetFolder_=()=>({getFilesByName:()=>{let once=true;return {hasNext:()=>once,next:()=>{once=false;return existing}}},createFile:()=>{creates++;throw Error('duplicate')}});
  c.nsGitBytes_=()=>b;c.nsStableRead_=()=>({sha:h,bytes:b,meta:{version:'1',modifiedTime:'T1'}});
  assert.equal(c.nsUpload_(x,p,x.git.files[p]),'ORPHAN');assert.equal(creates,0);
});

test('Temporary transport failures are retried for reads', () => {
  const c=context();c.props.NOVEL_GITHUB_TOKEN='TEST-TOKEN';let calls=0;
  c.UrlFetchApp={fetch:()=>{if(++calls<3)throw Error('temporary transport failure');return {getResponseCode:()=>200};}};
  assert.equal(c.nsFetch_('https://api.github.com/user').getResponseCode(),200);assert.equal(calls,3);
});
test('Git snapshot reuse requires the live head to match the saved snapshot', () => {
  const c=context();let head='1'.repeat(40), treeReads=0, cache=null;
  const tree='a'.repeat(40), path='小說/測試.txt';
  c.nsGh_=p=>{if(p.startsWith('/git/ref/'))return {object:{sha:head}};
    if(p.startsWith('/git/commits/'))return {tree:{sha:tree}};
    treeReads++;return {sha:tree,truncated:false,tree:[{type:'blob',mode:'100644',path,sha:'b'.repeat(40),size:10}]};};
  const file={getBlob:()=>({getDataAsString:()=>cache}),setContent:value=>{cache=value;}};
  const folder={getFilesByName:()=>{let present=!!cache;return {hasNext:()=>present,next:()=>{present=false;return file;}};},createFile:(_name,value)=>{cache=value;}};
  assert.equal(c.nsSnapshot_(folder).files[path].size,10);
  assert.equal(c.nsSnapshot_(folder).head,head);assert.equal(treeReads,1);
  head='2'.repeat(40);assert.equal(c.nsSnapshot_(folder).head,head);assert.equal(treeReads,2);
});
test('Gemini inbox picks up native Docs before the historical queue and sends them to review', () => {
  const c=context(), {x}=state(c); const inbox=c.NS.geminiInbox.id;
  x.state.reverseCursor=100; x.state.discovery.complete=false;
  const raw=read('Gemini manuscript','1');raw.meta={id:'G',name:'稿件',mimeType:c.NS.docMime,parents:[inbox],version:'1',modifiedTime:'T1'};
  c.nsFetch_=()=>({getContentText:()=>JSON.stringify({files:[raw.meta,{id:'X',name:'test.txt',mimeType:c.NS.folderMime}]})});
  c.nsMeta_=()=>raw.meta; c.nsStableRead_=()=>raw;
  c.props.NOVEL_AUTO_MAIN_ENABLED='true'; c.props.NOVEL_MAIN_WRITE_PREFIXES='["小說"]';
  c.nsWriteMain_=()=>{throw Error('Gemini intake must stay on review');};
  let staged=0; c.nsStage_=(_ctx,id,received,path,reason)=>{staged++;assert.equal(id,'G');assert.equal(received.sha,raw.sha);assert.equal(reason,'NEW_APPROVED_SOURCE');assert.ok(path.endsWith('/稿件.txt'));return {path,commit:'R'};};
  assert.equal(c.nsReverse_(x).staged,1);assert.equal(staged,1);assert.ok(!x.state.routes.X);
  assert.equal(c.nsReverse_(x).staged,0);assert.equal(staged,1);
});
test('Gemini inbox never transfers a file that moved out after listing', () => {
  const c=context(),{x}=state(c);const m={id:'G',name:'draft.txt',mimeType:'text/plain',version:'2',parents:[]};
  c.nsFetch_=()=>({getContentText:()=>JSON.stringify({files:[m]})});c.nsMeta_=()=>m;
  c.nsStage_=()=>{throw Error('Out-of-scope write');};
  assert.equal(c.nsReverse_(x).staged,0);assert.ok(!x.state.routes.G);
});
test('Candidate count excludes later Git matches and generated reports without deleting history', () => {
  const c=context(),{x,h}=state(c);
  x.state.candidates = {
    copy: {name:'copy.txt',driveSha:h},
    report: {logicalPath:'04_自動同步維護與AI操作指南/1ad2d25_確認差異回補_MANIFEST.json',driveSha:'OTHER'},
    volume: {logicalPath:'02_正文連續閱讀_來源版本保留/舊版本/VOL_01.txt',driveSha:'OTHER'},
    empty: {name:'empty.txt',driveSha:sha(Buffer.alloc(0))},
    changed: {name:'fresh.txt',driveSha:h,awaitingReadback:true},
    removed: {name:'old.txt',driveSha:h,removed:true},
    unknown: {name:'稿件.txt',driveSha:'UNKNOWN'},
    native: {name:'有價值的原生檔'},
  };
  const before=JSON.stringify(x.state.candidates);
  const r=c.nsCandidateReview_(x);
  assert.equal(r.totalRecords,8);
  assert.equal(r.alreadyInMain,1);
  assert.equal(r.excluded,2);
  assert.equal(r.emptyText,1);
  assert.equal(r.pending,3);
  assert.equal(JSON.stringify(x.state.candidates),before);
});
test('An updated candidate cannot keep the matched status until Drive is reread', () => {
  const c=context(),{x,h}=state(c);
  vm.runInContext(fs.readFileSync(path.join(__dirname,'SyncCore.gs'),'utf8'),c);
  c.nsSave_=()=>{};
  x.state.changeToken='TOKEN';
  x.state.discovery={seen:{P:true},queue:[],complete:true,paths:{P:'庫/'}};
  x.state.candidates.C={id:'C',name:'copy.txt',driveSha:h,version:'1'};
  c.nsFetch_=()=>({getContentText:()=>JSON.stringify({newStartPageToken:'NEW',changes:[{fileId:'C',file:{version:'2',parents:['P']}}]})});
  assert.equal(c.nsCandidateReview_(x).pending,0);
  c.nsPollChanges_(x);
  assert.equal(c.nsCandidateReview_(x).awaitingReadback,1);
  x.state.discovery.items=[{id:'C',name:'copy.txt',mimeType:'text/plain'}];
  x.state.discovery.at=0;
  c.nsStableRead_=()=>({sha:h,meta:{version:'2'}});
  assert.ok(c.nsDiscover_(x));
  assert.equal(x.state.candidates.C.version,'2');
  assert.equal(c.nsCandidateReview_(x).pending,0);
});
test('New nested project route derives from verified managed folder IDs; lookalikes are held', () => {
  const c=context(), {x}=state(c);
  delete c.nsRouteForLiveOriginal_;
  vm.runInContext(fs.readFileSync(path.join(__dirname,'OriginalRouting.gs'),'utf8'),c);
  x.state.controlFolder='CTRL';
  x.state.folders={'/原始檔':'SOURCE','/原始檔/小說':'NOVEL'};
  const dirs={CH:['01_章節','NEW'],NEW:['新小說','NOVEL'],NOVEL:['小說','SOURCE'],SOURCE:['原始檔','CTRL'],COPY:['小說','OTHER'],OTHER:['另一處']};
  c.nsMeta_=id=>({id,name:dirs[id][0],mimeType:c.NS.folderMime,parents:dirs[id].slice(1)});
  assert.equal(c.nsRouteForLiveOriginal_(x,{name:'初章.md',mimeType:'text/markdown',parents:['CH']}).path,'小說/新小說/01_章節/初章.md');
  assert.equal(c.nsRouteForLiveOriginal_(x,{name:'初章.md',mimeType:'text/markdown',parents:['COPY']}),null);
  assert.equal(c.nsRouteForLiveOriginal_(x,{name:'初章',mimeType:c.NS.docMime,parents:['CH']}).path,'小說/新小說/01_章節/初章.docx');
});
test('Source classification blocks control files and holds credential-shaped text off GitHub', () => {
  const c=context();
  assert.equal(c.nsOriginalRoute_('P','小說/作品/Drive回補與圖像核驗/',{name:'a.md',mimeType:'text/markdown'}),null);
  assert.equal(c.nsOriginalRoute_('P','小說/作品/',{name:'密鑰.json',mimeType:'application/json'}),null);
  assert.equal(c.nsPublicProjectBytes_(read('api_key: "'+'a'.repeat(30)+'"'),'小說/作品/a.md'),false);
  assert.equal(c.nsPublicProjectBytes_(read('小說正文'),'小說/作品/a.md'),true);
});
test('An out-of-scope Drive edit is retained privately and cannot replace the Git baseline', () => {
  const c=context(), {x}=state(c);
  c.nsRouteForLiveOriginal_=()=>null;
  const raw=read('edit outside managed roots');
  c.nsMeta_=()=>raw.meta;c.nsStableRead_=()=>raw;x.state.reversePending.D=true;
  c.nsStage_=()=>{throw Error('would disclose');};c.nsWriteMain_=c.nsStage_;
  c.nsReverse_(x);
  assert.equal(x.state.candidates.D.heldInDrive,true);
  assert.equal(x.state.watch.D.heldSha,raw.sha);
});
fs.writeFileSync(path.join(__dirname,'OFFLINE_TEST_RESULTS.json'),JSON.stringify({generatedAt:new Date().toISOString(),passed:results.filter(x=>x.passed).length,total:results.length,results},null,2));
for(const r of results) console.log(`${r.passed?'PASS':'FAIL'} ${r.name}${r.passed?'':'\n'+r.error}`);
