const m=require('./rule_inventory_report.js');
const tests=m.runRuleInventoryTests(m.createRuleInventory,require('./drive_inventory.js'),require('./ledger_core.js'),require('./rule_upgrade_core.js').createRuleCore()).concat(m.runRuleReportPublishTests(m.publishRuleInventorySnapshot));console.log(JSON.stringify({passed:tests.length,tests},null,2));
