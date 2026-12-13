// Developer-only offline regression runner for B01/B03 plus B02 discovery planner as of 7883547.
// No OAuth, cloud services, credentials, writes to source, or deployment.
// Usage: node v6_handoff_regression.cjs <baseline-package/source> <checkout/tools/novel_sync_v6>
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const [base, modules] = process.argv.slice(2);
if (!base || !modules) throw Error('Provide the pinned baseline source directory and checkout module directory');
const digests = [
 'fbd69866bf65efe89ae54ea01b3a3edf59b47630de77c3af2b5c625d2b321367',
 '5318769eaf12448cfcd52d24a6c6fa2523f4897bf6daf183b90e7ee1b478da34',
 '25751ce6b87b7995f2df95793949804988974096bdd2f4641b75fdc61ad6ccce'
];
const code = digests.map((sha,i) => {
 const bytes=fs.readFileSync(path.join(base,`Code${i+1}.gs`));
 assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),sha,'Wrong baseline package');
 return bytes.toString('utf8');
});
const blob = bytes => crypto.createHash('sha1').update(`blob ${bytes.length}\0`).update(bytes).digest('hex');
const patch = (part,name,expected) => {
 const bytes=fs.readFileSync(path.join(modules,name+'.gs'));
 assert.equal(blob(bytes),expected,'This focused runner requires the recorded B01/B03 module versions; for later changes regenerate the full runtime and rerun relevant suites.');
 const marker=`/* novel_sync_v6/${name}.gs */\n`;
 const s=code[part], start=s.indexOf(marker)+marker.length;
 assert.ok(s.includes(marker) && s.indexOf(marker)===s.lastIndexOf(marker));
 const next=s.indexOf('\n/* novel_sync_',start);
 code[part]=s.slice(0,start)+bytes.toString('utf8')+(next<0?'':'\n'+s.slice(next));
};
patch(1,'runtime','d4624539ef8c5275b36c596297dd071927f3b68c');
patch(2,'install','b10d589efb873f55231f4742e6d7eb4dfbcae003');
const ctx=vm.createContext({console});
code.forEach((s,i)=>vm.runInContext(s,ctx,{filename:`Code${i+1}.gs`}));
const discovery=fs.readFileSync(path.join(modules,'drive_route_discovery.gs'));
assert.equal(blob(discovery),'2d8ca84f8262ae55aa25eb97d96e7b061789bd7d','Wrong B02 discovery module');
vm.runInContext(discovery.toString('utf8'),ctx,{filename:'drive_route_discovery.gs'});
const suites=['testV6DriveRouteDiscovery02(NovelV5Store)','testV6ReviewCarrier(NovelV5Store)','testV6ExactRawScope()','testV6AutomaticJobs()','testV6PrivateControlInstall(NovelV5Store)','testV6PrivateRefresh57(NovelV5Store)','testV6CapacityCredit()','testV6PreservationMargin49()','testV6PrivateStart49(NovelV5Store)'];
let total=0;
for(const expr of suites){const r=vm.runInContext(expr,ctx);assert.ok(Array.isArray(r));total+=r.length;console.log(expr,r.length);}
assert.equal(total,165);
console.log(JSON.stringify({status:'OFFLINE_REGRESSION_PASS',groups:suites.length,checks:total,liveAcceptance:false}));
