'use strict';
// No legacy modules, input bundles, deployment API, or implicit output directory.
const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');
const expected = Object.freeze({
  "Code1.gs": "f77a810b16b07b2297e840f62fbd6db9204394820f161ce6178a03cad789868f",
  "Code2.gs": "8eeb0891b99609f2e18e309d51cd4d02cf64b56a7b5ad69285f51dfee0e07fb9",
  "Code3.gs": "e71386b76f3d1d49a879d890ca3aad47e87622c2c1ccfa0e3e214ba28b2d39b1",
  "appsscript.json": "3b7f23babe4b05b59791b2d05534a45c4e8a6710c51ebac8d8adcffd17955c36"
});
function readStatusFiles() {
  const files = {};
  for (const [name, digest] of Object.entries(expected)) {
    const bytes = fs.readFileSync(path.join(__dirname, 'isolated_build', name));
    if (createHash('sha256').update(bytes).digest('hex') !== digest)
      throw Error('Unrecognized retirement file ' + name);
    files[name] = bytes.toString('utf8');
  }
  return files;
}
function run(args) {
  if (args.length && (args.length !== 2 || args[0] !== '--package' || !args[1]))
    throw Error('Use no arguments or --package <new directory>');
  const files = readStatusFiles();
  if (args.length) {
    fs.mkdirSync(args[1]);
    for (const [name, text] of Object.entries(files))
      fs.writeFileSync(path.join(args[1], name), text, {flag:'wx'});
  }
  console.log(JSON.stringify({mode:'MANUAL_REVIEW_ONLY', files:Object.keys(files), installed:false}));
}
module.exports = {readStatusFiles, run};
if (require.main === module) run(process.argv.slice(2));
