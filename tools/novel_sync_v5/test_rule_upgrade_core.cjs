const m=require('./rule_upgrade_core.js');
const core=m.createRuleCore(); const tests=m.runRuleTests(core).concat(m.runRouteReaderTests(core,m.readReviewedRouteTable)); console.log(JSON.stringify({passed:tests.length,tests},null,2));
