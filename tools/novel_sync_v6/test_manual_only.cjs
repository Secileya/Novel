'use strict';
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {spawnSync} = require('node:child_process');
const {readStatusFiles} = require('./build.cjs');
const files = readStatusFiles();
assert.deepEqual(Object.keys(files).sort(), ['Code1.gs','Code2.gs','Code3.gs','appsscript.json']);
assert.deepEqual(JSON.parse(files['appsscript.json']), {
  timeZone:'Asia/Taipei', runtimeVersion:'V8', oauthScopes:[]
});
const source = ['Code1.gs','Code2.gs','Code3.gs'].map(k => files[k]).join('\n');
assert.doesNotMatch(source,/https?:|ScriptApp|UrlFetchApp|DriveApp|DocsApp|PropertiesService|Session|fetch\s*\(|eval\s*\(|require\s*\(/);
const names = [
  'novelV6WorkspaceOwnerStatus','novelV6RuntimeTick','novelV6RuntimeInstallSchedule',
  'novelV6ResumePrivateRuntime66','novelV6WorkspaceOwnerW4Step',
  'novelV6WorkspaceBootstrapStep','novelV6WorkspaceNewProjectStep'
];
const gas = vm.createContext(Object.create(null), {codeGeneration:{strings:false,wasm:false}});
vm.runInContext(source,gas,{timeout:1000});
assert.deepEqual(Object.keys(gas).sort(),[...names].sort());
for (const name of names) {
  const output = gas[name]({triggerUid:'stale',enabled:true});
  assert.deepEqual(JSON.parse(JSON.stringify(output)), {
    mode:'MANUAL_REVIEW_ONLY',automaticChecks:false,githubWrites:false,driveWrites:false
  });
}
// Check retired source entry points separately, even though the builder omits them.
const retired = {
  '../novel_sync_v5/forward_git.js':['novelV6GitWriterFromGas_'],
  'workspace_bootstrap.js':['novelV6WorkspaceBootstrapRun_'],
  'workspace_new_project.js':['novelV6WorkspaceNewProjectRun_'],
  'workspace_acceptance.js':['novelV6WorkspaceOwnerW4Step'],
  'workspace_provider.js':['novelV6WorkspaceAuthorTransport_','novelV6WorkspaceProviderTransport_','novelV6WorkspaceOwnerW5Operation_'],
  'runtime.gs':['novelV6RuntimeTick','novelV6RuntimeInstallSchedule','novelV6UnifiedRuntimeStageClock_','novelV6ResumePrivateRuntime66']
};
for (const [file,handlers] of Object.entries(retired)) {
  const code = fs.readFileSync(path.join(__dirname,file),'utf8');
  assert.doesNotMatch(code,/ScriptApp\.newTrigger\(|(?:call|req)\(["']https:\/\/api\.github\.com\/graphql/);
  const context = vm.createContext(Object.create(null));
  vm.runInContext(code,context,{filename:file,timeout:2000});
  for (const handler of handlers) {
    assert.equal(typeof context[handler],'function');
    if (file === 'runtime.gs') assert.equal(context[handler]().githubWrites,false);
    else assert.throws(() => context[handler](),/GITHUB_WRITES_REMOVED/);
  }
}
for (const file of ['publication_git.gs','apps_script_transport.gs']) {
  const code = fs.readFileSync(path.join(__dirname,'../novel_sync_v5',file),'utf8');
  assert.match(code,/GITHUB_WRITES_REMOVED/);
  assert.doesNotMatch(code,/env\.gh\([^\n]+['"](?:post|put|patch|delete)['"]/i);
}
const temp = fs.mkdtempSync(path.join(os.tmpdir(),'manual-only-'));
try {
  const cli = (file,...args) => spawnSync(process.execPath,[path.join(__dirname,file),...args],{cwd:temp});
  for (const app of ['build.cjs','verify_isolated.cjs','verify_candidate.cjs','package_release.cjs']) {
    const out = path.join(temp,app+'-out');
    assert.equal(cli(app,'--package',out).status,0);
    assert.deepEqual(fs.readdirSync(out).sort(),Object.keys(files).sort());
    for (const [file,text] of Object.entries(files)) assert.equal(fs.readFileSync(path.join(out,file),'utf8'),text);
    assert.notEqual(cli(app,'--package',out).status,0);
    assert.notEqual(cli(app,'--install').status,0);
  }
  assert.notEqual(cli('upgrade_isolated.cjs','--apply').status,0);
} finally {
  fs.rmSync(temp,{recursive:true,force:true});
}
console.log('PASS: status only, no scopes, old writers blocked and no automatic installation');
