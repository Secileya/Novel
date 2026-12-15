'use strict';
/* B12: main publication is separate from build, PR, or live deployment.
 * Read-only exact Git blob comparison. No checkout mutations or publishing. */
const cp=require('node:child_process'),path=require('node:path'),{MODULES}=require('./build.cjs');
const candidateRoot=path.resolve(__dirname,'../..');
const currentTools=[
 'tools/novel_sync_v5/rule_bidirectional_audit.js','tools/novel_sync_v5/mirror_inventory_diff.cjs',
 ...['build.cjs','verify_isolated.cjs','verify_candidate.cjs','v6_b02_provider_mock.cjs','v6_b02_provision_mock.cjs','package_release.cjs',
 'upgrade_isolated.cjs','UPGRADE_ISOLATED.md','audit_scheduler_capacity08.cjs','audit_main_publication.cjs',
 'audit_family_generation.py','audit_family_runtime04.cjs','restore_range_archive.cjs','audit_real_reading10.cjs','audit_browser_reading10.cjs',
 'test_family_publish_real.py','test_family_publish_race.py','workspace_owner_observer.cjs','workspace_migration_u1.cjs','rehearse_workspace_migration.cjs','workspace_migration_cas.cjs','test_workspace_migration_u1.cjs','predeploy_audit.cjs','predeploy_controls.cjs','predeploy_scope_capacity.cjs'].map(x=>'tools/novel_sync_v6/'+x),
 'tools/google_drive_mirror/publish_family_generation.py',
 '.github/workflows/publish-family-drive-index.yml','.github/workflows/publish-family-reading-volumes.yml',
 '.github/workflows/novel-sync-v6-offline.yml'
];
const required=[...new Set([...MODULES.map(p=>'tools/'+p),...currentTools])].sort();
const git=(root,args)=>cp.execFileSync('git',args,{cwd:root,encoding:'utf8',maxBuffer:32*1024*1024});
function tree(root,commit){
 const files=new Map();
 for(const raw of git(root,['ls-tree','-r','-z',commit,'--','tools/novel_sync_v5','tools/novel_sync_v6','tools/google_drive_mirror','.github/workflows']).split('\0').filter(Boolean)){
  const m=/^([0-9]+) ([a-z]+) ([a-f0-9]{40})\t([\s\S]+)$/.exec(raw);if(!m||files.has(m[4]))throw Error('RELEASE_TREE_IDENTITY');
  files.set(m[4],{mode:m[1],type:m[2],sha:m[3]});
 }
 return files;
}
function compare(candidate,main){
 const result=required.map(p=>{
  const a=candidate.get(p),b=main.get(p);
  if(!a||a.type!=='blob'||a.mode!=='100644')throw Error('RELEASE_CANDIDATE_PATH_REQUIRED '+p);
  return {path:p,sha:a.sha,status:!b?'MAIN_MISSING':b.mode===a.mode&&b.type===a.type&&b.sha===a.sha?'EXACT':'MAIN_DIFFERENT'};
 });
 const optional=[...candidate.keys()].filter(p=>/^tools\/novel_sync_v[56]\//.test(p)&&!required.includes(p));
 return {required:result,counts:{required:result.length,exact:result.filter(x=>x.status==='EXACT').length,missing:result.filter(x=>x.status==='MAIN_MISSING').length,different:result.filter(x=>x.status==='MAIN_DIFFERENT').length},otherEngineeringFiles:{total:optional.length,onlyCandidate:optional.filter(p=>!main.has(p)).length,exact:optional.filter(p=>main.get(p)?.sha===candidate.get(p).sha).length,different:optional.filter(p=>main.has(p)&&main.get(p).sha!==candidate.get(p).sha).length},mainOnlyEngineeringFiles:[...main.keys()].filter(p=>/^tools\/novel_sync_v[56]\//.test(p)&&!candidate.has(p)).length};
}
if(require.main===module){
 const [mainPath,mode]=process.argv.slice(2);if(!mainPath||mode&&mode!=='--require-main')throw Error('Usage: audit_main_publication.cjs <pinned-main-checkout> [--require-main]');
 const mainRoot=path.resolve(mainPath),source=git(candidateRoot,['rev-parse','HEAD']).trim(),main=git(mainRoot,['rev-parse','HEAD']).trim();
 const r=compare(tree(candidateRoot,source),tree(mainRoot,main)),complete=r.counts.required===r.counts.exact;
 // Current and archive code remain preserved in the candidate branch. This
 // minimum source gate is not authorization to drop or delete the other
 // engineering files. Their publication/retention disposition is separate.
 console.log(JSON.stringify({status:complete?'MAIN_REQUIRED_SOURCE_EXACT_NOT_DEPLOYED':'MAIN_REQUIRED_SOURCE_PENDING',candidate:source,main,...r,archiveDispositionRequired:true,releaseAuthorized:false,liveDeploymentVerified:false}));
 if(mode==='--require-main'&&!complete)process.exitCode=1;
}
module.exports={required,compare};
