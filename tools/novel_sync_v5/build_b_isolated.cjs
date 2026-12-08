'use strict';
/* Private, deterministic B-only isolation builder. A builder stays unchanged.
 * Never commit generated Code.gs/import JSON: contains account identity.
 */
const B_MODULES=['policy_core.js','scope_authority.js','control_state.js','transfer_executor.js','isolation_budget.js','apps_script_private_store.gs','checkpoint_store.js','ledger_core.js','drive_inventory.js','work_queue.js','semantic_evidence.js','apps_script_inventory.gs','source_worker.js','apps_script_source_worker.gs','publication_worker.js','publication_storage.gs','publication_git.gs','publication_runtime.gs','apps_script_b_setup.gs'];
const INPUT_MODULES=B_MODULES.concat(['apps_script_transport.gs']);
function build(base,source,modules,digest){
 if(!base||typeof base.build!=='function'||digest(source)!==base.PIN)throw Error('verified V3 backup required');
 const input=Object.fromEntries(INPUT_MODULES.map(n=>{if(typeof modules[n]!=='string'||!modules[n])throw Error('missing module '+n);return [n,modules[n]]}));
 const prior=base.build(source,input,digest),first='\n\n'+input['policy_core.js'];
 const i=prior.code.indexOf(first);if(i<0||prior.code.indexOf(first,i+1)>=0)throw Error('primitive boundary ambiguous');
 const primitives=prior.code.slice(0,i).replace('/* PRIVATE V5 isolation bundle. NO SCHEDULE. */','/* PRIVATE V5 B-only isolation bundle. NO SCHEDULE. */');
 const code=[primitives,...B_MODULES.map(n=>input[n])].join('\n\n');
 new Function(code);
 const required=['novelV5PrepareBFixtureIsolated','novelV5RunBFixtureStep','novelV5RunInventoryIsolated','novelV5RunPrivateSourceIsolated','novelV5RunPublicationFixtureIsolated'];
 for(const f of required)if(!new RegExp('function '+f+'\\s*\\(').test(code))throw Error('missing B entrypoint '+f);
 if(/function (syncNovelBothWays|nsRun_|nsWriteMain_|nsSnapshot_|nsForward_|nsReverse_|novelV5RunIsolatedTransport)\s*\(/.test(code)||code.includes('ScriptApp.newTrigger'))throw Error('production or A entrypoint leaked');
 const manifest=prior.manifest,sha256=digest(code),moduleHashes=Object.fromEntries(B_MODULES.map(n=>[n,digest(input[n])]));
 const importJson={files:[{name:'appsscript',type:'json',source:JSON.stringify(manifest,null,2)},{name:'Code',type:'server_js',source:code}]};
 if(JSON.parse(JSON.stringify(importJson)).files[1].source!==code)throw Error('import roundtrip mismatch');
 return {code,manifest,sha256,sourceSha256:base.PIN,moduleHashes,importJson};
}
if(typeof module!=='undefined'&&module.exports){
 module.exports={build,B_MODULES,INPUT_MODULES};
 if(require.main===module){
  const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),base=require('./build_isolated.cjs');
  const [input,outDir]=process.argv.slice(2);if(!input||!outDir)throw Error('Usage: node build_b_isolated.cjs <verified V3 Code.gs or export JSON> <new private output directory>');
  let source=fs.readFileSync(input,'utf8');
  if(source.trimStart().startsWith('{')){const j=JSON.parse(source),f=j.files.filter(x=>x.type==='server_js');if(f.length!==1)throw Error('unexpected V3 server file count');source=f[0].source;}
  const modules=Object.fromEntries(INPUT_MODULES.map(n=>[n,fs.readFileSync(path.join(__dirname,n),'utf8')]));
  const r=build(base,source,modules,s=>crypto.createHash('sha256').update(s).digest('hex'));
  fs.mkdirSync(outDir,{mode:0o700});
  for(const [n,v] of [['Code.gs',r.code],['appsscript.json',JSON.stringify(r.manifest,null,2)],['b-isolated-import.json',JSON.stringify(r.importJson)],['build-evidence.json',JSON.stringify({sha256:r.sha256,sourceSha256:r.sourceSha256,moduleHashes:r.moduleHashes},null,2)]])fs.writeFileSync(path.join(outDir,n),v,{mode:0o600,flag:'wx'});
  console.log(JSON.stringify({status:'BUILT_NOT_DEPLOYED',sha256:r.sha256,modules:B_MODULES.length}));
 }
}
