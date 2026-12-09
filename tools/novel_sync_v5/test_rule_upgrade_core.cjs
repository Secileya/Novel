const {createRuleCore,runRuleTests}=require('./rule_upgrade_core.js');
const tests=runRuleTests(createRuleCore()); console.log(JSON.stringify({passed:tests.length,tests},null,2));
