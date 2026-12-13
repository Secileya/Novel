'use strict';
// Rebuild and verify the latest checked-out development candidate in memory.
// The historical batch-67 generated files and package remain untouched.
// Run: node tools/novel_sync_v6/verify_candidate.cjs
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),vm=require('node:vm'),assert=require('node:assert/strict'),cp=require('node:child_process');
const {MODULES,buildV6}=require('./build.cjs'),{verifyV6Generated}=require('./verify_isolated.cjs'),root=path.resolve(__dirname,'..');
const git=(...args)=>cp.execFileSync('git',args,{cwd:root,encoding:'utf8'}).trim();
const source=git('rev-parse','HEAD');
assert.match(source,/^[a-f0-9]{40}$/);
const tracked=[...MODULES,'novel_sync_v6/build.cjs','novel_sync_v6/verify_isolated.cjs','novel_sync_v6/verify_candidate.cjs','novel_sync_v6/v6_b02_provider_mock.cjs','novel_sync_v6/v6_b02_provision_mock.cjs','novel_sync_v5/rule_bidirectional_audit.js','novel_sync_v5/mirror_inventory_diff.cjs'];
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
console.log(JSON.stringify({...report,adapterChecks:adapters,totalWithAdapters:report.total+Object.values(adapters).reduce((a,b)=>a+b.length,0),parts:parts.map(s=>({units:s.length,sha256:digest(s)})),manifestSha256:digest(JSON.stringify(built.manifest,null,2)),deployed:false,releaseAuthorized:false},null,2));
