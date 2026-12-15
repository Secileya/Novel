'use strict';
// Rebuild and verify the latest checked-out development candidate in memory.
// The historical batch-67 generated files and package remain untouched.
// Run: node tools/novel_sync_v6/verify_candidate.cjs
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),vm=require('node:vm'),assert=require('node:assert/strict'),cp=require('node:child_process');
const {MODULES,buildV6}=require('./build.cjs'),{verifyV6Generated}=require('./verify_isolated.cjs'),root=path.resolve(__dirname,'..');
const git=(...args)=>cp.execFileSync('git',args,{cwd:root,encoding:'utf8'}).trim();
const args=process.argv.slice(2);
if(args.length&&!(args.length===2&&args[0]==='--package'&&args[1]))throw Error('Usage: verify_candidate.cjs [--package <new-output-directory>]');
const source=git('rev-parse','HEAD');
assert.match(source,/^[a-f0-9]{40}$/);
const tracked=[...MODULES,'novel_sync_v6/build.cjs','novel_sync_v6/verify_isolated.cjs','novel_sync_v6/verify_candidate.cjs','novel_sync_v6/v6_b02_provider_mock.cjs','novel_sync_v6/v6_b02_provision_mock.cjs','novel_sync_v5/rule_bidirectional_audit.js','novel_sync_v5/mirror_inventory_diff.cjs','novel_sync_v6/package_release.cjs','novel_sync_v6/upgrade_isolated.cjs'];
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
// Byte-equivalent committed text only; never use a stale generated bundle.
for(const p of tracked)assert.equal(read(p),cp.execFileSync('git',['show',source+':tools/'+p],{cwd:root,encoding:'utf8',maxBuffer:8*1024*1024}),'Uncommitted or mismatched source '+p);
const digest=s=>crypto.createHash('sha256').update(s,'utf8').digest('hex');
const built=buildV6(Object.fromEntries(MODULES.map(p=>[p,read(p)])),digest);
const prefix='/* V6 isolated candidate. No credentials or installed trigger. */\n';
const split=['novel_sync_v6/native_evidence.gs','novel_sync_v6/legacy_repair.gs'].map(n=>built.code.indexOf('/* '+n+' */\n'));
assert.ok(built.code.startsWith(prefix)&&split[0]>prefix.length&&split[1]>split[0]);
const bodies=[built.code.slice(prefix.length,split[0]-2),built.code.slice(split[0],split[1]-2),built.code.slice(split[1])];
const parts=bodies.map((s,i)=>'/* GENERATED V6 isolated build, source '+source+'. Part '+(i+1)+' of 3. Do not edit. */\n'+s);
const report=verifyV6Generated(parts,MODULES,digest,built.sha256,source,{audit:require('../novel_sync_v5/rule_bidirectional_audit.js').auditRuleBothWays,mirror:require('../novel_sync_v5/mirror_inventory_diff.cjs').auditInventory});
const adapters={};
for(const n of ['v6_b02_provider_mock','v6_b02_provision_mock']){
 const ctx=vm.createContext({console});parts.forEach((s,i)=>vm.runInContext(s,ctx,{filename:'Code'+(i+1)+'.gs'}));
 const checks=require('./'+n+'.cjs')(ctx,vm,crypto,assert);assert.ok(Array.isArray(checks)&&checks.length>0);adapters[n]=checks;
}
const manifestText=JSON.stringify(built.manifest,null,2);
// Use the REAL newly generated package, not a monolithic synthetic Code file.
// Both the owner-side updater and the GAS live release inspector must agree
// on the same exact code, manifest and complete file-set identity.
const sourceFiles=[{name:'appsscript',type:'json',source:manifestText},...parts.map((source,i)=>({name:'Code'+(i+1),type:'server_js',source}))],{identity,restFiles}=require('./upgrade_isolated.cjs'),installed=identity(sourceFiles);
assert.equal(installed.codeSha256,built.sha256);assert.equal(installed.source,source);
const sourceContext=vm.createContext({console});parts.forEach((s,i)=>vm.runInContext(s,sourceContext,{filename:'Code'+(i+1)+'.gs'}));
const liveRead=vm.runInContext("v6WorkspaceReadbackScriptSource",sourceContext),store=vm.runInContext("NovelV5Store",sourceContext),expectedLive={codeSha256:built.sha256,manifestSha256:installed.manifestSha256,fileSetSha256:installed.fileSetSha256,sourceCommit:source};
const readLive=files=>liveRead(store,{current:()=>true,digest,getContent:()=>({scriptId:"fixture",files})},"fixture",expectedLive);
assert.equal(readLive(restFiles(sourceFiles).reverse()).fileSetSha256,installed.fileSetSha256);
assert.equal(readLive(sourceFiles).codeSha256,built.sha256);
const headerChanged=restFiles(sourceFiles);headerChanged[1].source=headerChanged[1].source.replace(source,source==="a".repeat(40)?"b".repeat(40):"a".repeat(40));assert.equal(readLive(headerChanged),null);
assert.equal(readLive(restFiles(sourceFiles).slice(0,3)),null);
adapters.liveSourcePackage=["real generated three-part REST readback agrees with updater","lowercase import readback agrees with REST","generated source header mismatch rejected","missing part rejected"];
const evidence={...report,adapterChecks:adapters,totalWithAdapters:report.total+Object.values(adapters).reduce((a,b)=>a+b.length,0),parts:parts.map(s=>({units:s.length,sha256:digest(s)})),manifestSha256:digest(manifestText),manifestCanonicalSha256:installed.manifestSha256,fileSetSha256:installed.fileSetSha256,deployed:false,releaseAuthorized:false};
console.log(JSON.stringify(evidence,null,2));
if(args.length){
 const {writeRelease67,testRelease67}=require('./package_release.cjs');
 const packageTests=testRelease67();
 const files={};
 parts.forEach((s,i)=>files['Code'+(i+1)+'.gs']=s);
 files['appsscript.json']=manifestText;
 files['import.json']=JSON.stringify({files:[{name:'appsscript',type:'json',source:manifestText},...parts.map((source,i)=>({name:'Code'+(i+1),type:'server_js',source}))]});
 files['INSTALL.md']=[
 '# Novel Sync V6 隔離候選包（尚未授權安裝／上線）',
 '',
 '固定來源：'+source,
 'Code.gs SHA256：'+built.sha256,
 '模組數：'+MODULES.length+'；離線檢查：'+evidence.totalWithAdapters,
 '',
 '此為當前原始碼可重現建置及離線回歸產物，並非 S3/S4 完成證書。',
 '先讀 main 的 SYNC_CURRENT.md 及其現行 CURRENT，核對全部 B01–B12、正式發布與安裝授權。',
 '勿套入 V3、勿清除 Script Properties、既有 checkpoint 或觸發器；勿重複新建 V6 專案。',
 '既有私人 V6 專案需使用經核驗的原地升級與回退流程；未獲准前不執行。',
 '同一專案升級工具：tools/novel_sync_v6/upgrade_isolated.cjs。只在作者核准 S4 隔離測試後、現有專案無觸發器／在途執行且無其他編輯者時使用。先 --plan 讀回舊源碼並建立私人備份，再明示 --apply；--rollback 同樣核對當前版本。詳見 repo 的 UPGRADE_ISOLATED.md。',
 '工具只接受本機授權的 Apps Script API token；不在聊天或 GitHub 中提供 token。OAuth 授權及線上操作尚未驗證。',
 '初次獨立部署須使用完整三份程式、manifest 與現行核定私人 carrier。import.json 僅供 Apps Script API 使用，不是網頁匯入功能。',
 'SHA256SUMS.txt 為寫入並重新讀回的最後完成標記；不能代替正式部署及真實雲端驗收。',
 '不含 token、私人配置、小說或 Drive 原件；不得要求在聊天中提供憑證。'
 ].join('\n')+'\n';
 files['acceptance.json']=JSON.stringify({...evidence,packageWriterTests:packageTests.length,status:'OFFLINE_VERIFIED_NOT_DEPLOYED',releaseAuthorized:false},null,2);
 files['SHA256SUMS.txt']=Object.entries(files).map(([n,s])=>digest(s)+'  '+n).join('\n')+'\n';
 const receipt=writeRelease67(fs,path,path.resolve(args[1]),{files,report:{source,sha256:built.sha256,total:evidence.totalWithAdapters}},digest);
 console.log(JSON.stringify({...receipt,status:'CURRENT_CANDIDATE_PACKAGE_WRITTEN_NOT_AUTHORIZED',packageTests:packageTests.length,releaseAuthorized:false}));
}
