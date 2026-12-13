// Focused B02/B09 offline regression. Run: node tools/novel_sync_v6/v6_native_collision_regression.cjs
const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const paths=["../novel_sync_v5/rule_upgrade_core.js","format_policy.js","private_transfer.js","pipeline.js","runtime.gs","native_reading.gs","reading_store.gs","shared_inventory.gs"];
const ctx=vm.createContext({console});
for(const file of paths)vm.runInContext(fs.readFileSync(path.join(__dirname,file),"utf8"),ctx,{filename:file});
const result=vm.runInContext("({collision:testV6PrivateNativeCollision02(),claims:testV6ClaimIndex(buildV6ClaimIndex,createRuleCore(),createV6FormatPolicy()),format:runV6FormatTests(createV6FormatPolicy),transfer:runV6PrivateTransferTests(createV6PrivateTransfer,createV6FormatPolicy()),readingIndex:testV6ReadingIndex()})",ctx);
console.log(JSON.stringify({status:"FOCUSED_OFFLINE_PASS",liveAcceptance:false,checks:result},null,2));
