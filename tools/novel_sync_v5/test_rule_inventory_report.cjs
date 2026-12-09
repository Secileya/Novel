const {createRuleInventory,runRuleInventoryTests}=require('./rule_inventory_report.js');
const tests=runRuleInventoryTests(createRuleInventory,require('./drive_inventory.js'),require('./ledger_core.js'),require('./rule_upgrade_core.js').createRuleCore());console.log(JSON.stringify({passed:tests.length,tests},null,2));
