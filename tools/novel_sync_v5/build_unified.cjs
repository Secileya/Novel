'use strict';
/* New unified candidate builder; A and B pinned builders unchanged.
 * Output contains account identity and must stay private. */
const EXTRA=['git_inventory.js','provenance.js','raw_create_intent.js','apps_script_raw_intent.gs','git_private.js','apps_script_git_inventory.gs','apps_script_git_private.gs','project_resolution.js','resolution_lane.js','project_registration.js','project_archive.js','apps_script_project_archive.gs','apps_script_resolution.gs','reading.js','apps_script_reading.gs','integrated_acceptance.js','unified.js','apps_script_unified.gs','forward_review.js','forward_git.js','forward_intent.js','apps_script_forward.gs','cloud_fixture.js','apps_script_cloud_fixture.gs','cloud_outcome.js','apps_script_cloud_outcome.gs','destination_audit.js','apps_script_destination_audit.gs','cloud_flow.js','apps_script_cloud_flow.gs','reading_access.js','apps_script_reading_access.gs'];
function build(base,b,source,modules,registryText,digest){
 if(!base||!b||digest(source)!==base.PIN)throw Error('verified V3 backup required');
 const old=b.build(base,source,modules,digest),reg=JSON.parse(registryText);
 if(!reg||reg.schema!==1||!Array.isArray(reg.projects)||!reg.projects.length)throw Error('registry seed required');
 const parts=EXTRA.map(n=>{if(typeof modules[n]!=='string'||!modules[n])throw Error('missing '+n);return modules[n]});
 const registrySha256=digest(registryText),code=[old.code,'var NOVEL_V5_UNIFIED_SEED='+JSON.stringify(registryText)+';\nvar NOVEL_V5_UNIFIED_SEED_SHA256='+JSON.stringify(registrySha256)+';',...parts].join('\n\n');
 const globals=['NovelV5','NovelV5Store','NovelV5Integrated','NovelV5Unified','NovelV5Reading','NovelV5ProjectArchive','NovelV5ProjectRegistration','NovelV5Provenance','novelV5UnifiedSelfTest','novelV5BootstrapUnifiedRegistry','novelV5RunUnifiedPrivateStep','novelV5RunGitInventoryIsolated','novelV5RunGitPrivateIsolated','novelV5RunPrivateResolutionIsolated','novelV5RunPrivateReadingIsolated','novelV5RunForwardIsolated','novelV5RecoverForwardIsolated','novelV5PrepareUnifiedCloudFixture','novelV5VerifyUnifiedCloudV1','novelV5UpdateUnifiedCloudFixture','novelV5VerifyUnifiedCloudV2','novelV5RunDestinationAuditIsolated','novelV5RunUnifiedCloudAcceptanceStep','novelV5GetPrivateReadingEntrance','novelV5PreserveEditedDerivative'];
 const verify=new Function(code+'\nreturn ['+globals.map(n=>'typeof '+n).join(',')+'];')();
 if(verify.some(t=>t==='undefined')||verify.slice(9).some(t=>t!=='function'))throw Error('unified global missing');
 if(/function (syncNovelBothWays|nsRun_|nsWriteMain_|nsSnapshot_|nsForward_|nsReverse_|novelV5RunIsolatedTransport)\s*\(/.test(code)||code.includes('ScriptApp.newTrigger'))throw Error('production/A entrypoint leaked');
 const sha256=digest(code),manifest=old.manifest,importJson={files:[{name:'appsscript',type:'json',source:JSON.stringify(manifest,null,2)},{name:'Code',type:'server_js',source:code}]};
 if(JSON.parse(JSON.stringify(importJson)).files[1].source!==code)throw Error('unified roundtrip');
 return {code,manifest,importJson,sha256,sourceSha256:base.PIN,registrySha256,moduleHashes:Object.assign({},old.moduleHashes,Object.fromEntries(EXTRA.map(n=>[n,digest(modules[n])])))};
}
module.exports={build,EXTRA};
if(require.main===module){
 const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),base=require('./build_isolated.cjs'),b=require('./build_b_isolated.cjs');
 const [input,outDir]=process.argv.slice(2);if(!input||!outDir)throw Error('Usage: node build_unified.cjs <verified V3 Code.gs or export JSON> <new PRIVATE output directory>');
 let source=fs.readFileSync(input,'utf8');if(source.trimStart().startsWith('{')){const j=JSON.parse(source),f=j.files.filter(x=>x.type==='server_js');if(f.length!==1)throw Error('V3 server file count');source=f[0].source;}
 const modules=Object.fromEntries([...b.INPUT_MODULES,...EXTRA].map(n=>[n,fs.readFileSync(path.join(__dirname,n),'utf8')]));
 const r=build(base,b,source,modules,fs.readFileSync(path.join(__dirname,'project_registry.json'),'utf8'),s=>crypto.createHash('sha256').update(s).digest('hex'));
 fs.mkdirSync(outDir,{mode:0o700});
 for(const [n,v] of [['Code.gs',r.code],['appsscript.json',JSON.stringify(r.manifest,null,2)],['unified-import.json',JSON.stringify(r.importJson)],['build-evidence.json',JSON.stringify({sha256:r.sha256,sourceSha256:r.sourceSha256,registrySha256:r.registrySha256,moduleHashes:r.moduleHashes},null,2)]])fs.writeFileSync(path.join(outDir,n),v,{mode:0o600,flag:'wx'});
 console.log(JSON.stringify({status:'BUILT_NOT_DEPLOYED',sha256:r.sha256,modules:Object.keys(r.moduleHashes).length}));
}
