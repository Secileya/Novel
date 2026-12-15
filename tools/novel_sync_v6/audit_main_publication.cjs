'use strict';
/* B12: main publication is separate from build, PR, or live deployment.
 * Read-only exact Git blob comparison. No checkout mutations or publishing. */
const cp=require('node:child_process'),path=require('node:path'),{MODULES}=require('./build.cjs');
const candidateRoot=path.resolve(__dirname,'../..');
const currentTools=[
 'tools/novel_sync_v5/rule_bidirectional_audit.js','tools/novel_sync_v5/mirror_inventory_diff.cjs',
 ...['build.cjs','verify_isolated.cjs','verify_candidate.cjs','v6_b02_provider_mock.cjs','v6_b02_provision_mock.cjs','package_release.cjs',
 'upgrade_isolated.cjs','UPGRADE_ISOLATED.md','audit_scheduler_capacity08.cjs','audit_main_publication.cjs',
 'audit_family_generation.py','audit_family_runtime04.cjs','audit_family_merge.cjs','restore_range_archive.cjs','audit_real_reading10.cjs','audit_browser_reading10.cjs',
 'test_family_publish_real.py','test_family_publish_race.py','workspace_owner_observer.cjs','workspace_owner_mailbox.cjs','workspace_migration_u1.cjs','rehearse_workspace_migration.cjs','workspace_migration_cas.cjs','test_workspace_migration_u1.cjs','predeploy_audit.cjs','predeploy_controls.cjs','predeploy_scope_capacity.cjs'].map(x=>'tools/novel_sync_v6/'+x),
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

// A publication overlay is NOT a merge of the development branch. Only the
// exact required regular blobs may be added. A changed existing main file
// needs explicit later disposition; it never gets overwritten by this plan.
function publicationPlan(candidate,main,paths=required){
 const add=[],exact=[],hold=[];
 for(const p of [...new Set(paths)].sort()){
  if(!/^(tools\/novel_sync_v[56]\/|tools\/google_drive_mirror\/|\.github\/workflows\/)/.test(p)||p.split('/').some(x=>!x||x==='.'||x==='..'))throw Error('RELEASE_SCOPE');
  const a=candidate.get(p),b=main.get(p);
  if(!a||a.type!=='blob'||a.mode!=='100644'||! /^[a-f0-9]{40}$/.test(a.sha))throw Error('RELEASE_REQUIRED_BLOB '+p);
  const row={path:p,mode:a.mode,type:a.type,sha:a.sha};
  if(!b){
   // A file/directory prefix collision cannot be an ordinary addition.
   if([...main.keys()].some(q=>q.startsWith(p+'/')||p.startsWith(q+'/')))hold.push({...row,reason:'MAIN_PATH_COLLISION'});
   else add.push(row);
  }else if(b.mode===a.mode&&b.type===a.type&&b.sha===a.sha)exact.push(row);
  else hold.push({...row,reason:'MAIN_EXISTING_DIFFERENT',main:b});
 }
 return {add,exact,hold};
}
// Pin every optional engineering object separately from the live release
// overlay. Neither a filename nor a count authorizes removing history.
// Main-only objects remain on main; different versions remain separately
// addressable. This is a proposal/readback, not a Git tag or archive deletion.
function archiveDisposition(candidate,main,source,mainHead,paths=required){
 const G=x=>typeof x==='string'&&/^[a-f0-9]{40}$/.test(x),scope=p=>/^tools\/novel_sync_v[56]\//.test(p),requiredSet=new Set(paths);
 if(!G(source)||!G(mainHead))throw Error('RELEASE_ARCHIVE_PIN');
 const names=[...new Set([...candidate.keys(),...main.keys()])].filter(p=>scope(p)&&!requiredSet.has(p)).sort();
 const rows=names.map(p=>{
  const a=candidate.get(p)||null,b=main.get(p)||null;
  for(const x of [a,b])if(x&&(!G(x.sha)||typeof x.mode!=='string'||typeof x.type!=='string'))throw Error('RELEASE_ARCHIVE_OBJECT');
  const regular=x=>!x||x.type==='blob'&&['100644','100755'].includes(x.mode);
  const disposition=!regular(a)||!regular(b)?'REVIEW_NONREGULAR_OBJECT':a&&b?(a.sha===b.sha&&a.mode===b.mode&&a.type===b.type?'RETAIN_BOTH_IDENTICAL':'RETAIN_BOTH_DISTINCT_NO_OVERWRITE'):a?'RETAIN_DEV_AT_PINNED_COMMIT':'RETAIN_MAIN_ONLY';
  const category=/(?:^|\/)(?:isolated_build|b_isolated_build|unified_build|release|package)(?:\/|$)/.test(p)?'GENERATED_OR_PACKAGE_CANDIDATE':/\/(?:acceptance[^/]*\.json|release_blockers[^/]*\.json)$/.test(p)?'HISTORICAL_EVIDENCE_OR_LEDGER':/\.md$/.test(p)?'DOCUMENTATION_OR_HANDOFF':/\.(?:js|gs|cjs|py|mjs)$/.test(p)?'NONREQUIRED_ENGINEERING_SOURCE':'OTHER_RETAIN_FOR_REVIEW';
  return {path:p,category,disposition,candidate:a,main:b};
 });
 const counts={};for(const r of rows)counts[r.disposition]=(counts[r.disposition]||0)+1;
 const body={schema:1,kind:'W7_PINNED_OPTIONAL_ENGINEERING_RETENTION_PROPOSAL',source,main:mainHead,counts,rows,deleteAuthorized:false,publicationAuthorized:false,contentReviewComplete:false};
 return {...body,manifestSha256:require('node:crypto').createHash('sha256').update(JSON.stringify(body)).digest('hex')};
}
function fullTree(run,ref){
 const rows=new Map();
 for(const line of run(['ls-tree','-r','-z',ref]).split('\0').filter(Boolean)){
  const m=/^([0-9]+) ([a-z]+) ([a-f0-9]{40})\t([\s\S]+)$/.exec(line);
  if(!m||rows.has(m[4]))throw Error('RELEASE_FULL_TREE');
  rows.set(m[4],{mode:m[1],type:m[2],sha:m[3]});
 }
 return rows;
}
function testPublicationPlan(){
 const a={mode:'100644',type:'blob',sha:'a'.repeat(40)},b={...a,sha:'b'.repeat(40)},p='tools/novel_sync_v6/x.js',q='tools/novel_sync_v6/y.js',candidate=new Map([[p,a],[q,b]]),checks=[];
 const ok=(n,v)=>{if(!v)throw Error(n);checks.push(n);};
 let z=publicationPlan(candidate,new Map([[q,b]]),[p,q,p]);
 ok('missing only; exact untouched; dedup',z.add.length===1&&z.add[0].path===p&&z.exact.length===1&&!z.hold.length);
 z=publicationPlan(candidate,new Map([[p,b],[q,{...b,mode:'100755'}]]),[p,q]);
 ok('existing content and mode changes held',z.hold.length===2&&!z.add.length);
 z=publicationPlan(candidate,new Map([[p+'/child',a],['tools/novel_sync_v6',a]]),[p,q]);
 ok('prefix collisions held',z.hold.length===2&&!z.add.length);
 let failed=false;try{publicationPlan(new Map([['小說/private.md',a]]),new Map(),['小說/private.md']);}catch(_){failed=true;}
 ok('creative path forbidden',failed);
 failed=false;try{publicationPlan(candidate,new Map(),['tools/novel_sync_v6/missing']);}catch(_){failed=true;}
 ok('missing required candidate rejected',failed);
 const r='tools/novel_sync_v6/history.js',t='tools/novel_sync_v6/acceptance_old.json',u='tools/novel_sync_v5/CURRENT.md',v='tools/novel_sync_v6/link.md',archive=archiveDisposition(new Map([[p,a],[r,a],[t,a],[v,{...a,mode:'120000'}]]),new Map([[p,a],[r,b],[u,b]]),'c'.repeat(40),'d'.repeat(40),[p]);
 ok('archive excludes required paths and retains all optional versions',archive.rows.length===4&&archive.rows.find(x=>x.path===r).disposition==='RETAIN_BOTH_DISTINCT_NO_OVERWRITE'&&archive.rows.find(x=>x.path===t).disposition==='RETAIN_DEV_AT_PINNED_COMMIT'&&archive.rows.find(x=>x.path===u).disposition==='RETAIN_MAIN_ONLY');
 ok('nonregular hold and no archive deletion/publication permission',archive.rows.find(x=>x.path===v).disposition==='REVIEW_NONREGULAR_OBJECT'&&!archive.deleteAuthorized&&!archive.publicationAuthorized&&!archive.contentReviewComplete);
 ok('archive manifest pinned to exact commits and object versions',/^[a-f0-9]{64}$/.test(archive.manifestSha256)&&archive.source==='c'.repeat(40)&&archive.main==='d'.repeat(40));
 return checks;
}
function rehearsePublication(candidateRoot,source,mainRoot,main){
 const fs=require('node:fs'),os=require('node:os'),crypto=require('node:crypto'),{buildV6}=require('./build.cjs'),D=x=>crypto.createHash('sha256').update(x).digest('hex'),checks=testPublicationPlan();
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'novel-release-overlay-')),repo=path.join(tmp,'local.git');
 const env={PATH:process.env.PATH,HOME:tmp,GIT_CONFIG_NOSYSTEM:'1',GIT_CONFIG_GLOBAL:'/dev/null',GIT_TERMINAL_PROMPT:'0',GIT_AUTHOR_NAME:'Novel W7 local rehearsal',GIT_AUTHOR_EMAIL:'fixture@example.invalid',GIT_COMMITTER_NAME:'Novel W7 local rehearsal',GIT_COMMITTER_EMAIL:'fixture@example.invalid'};
 const invoke=(cwd,args,input,allowFail=false)=>{
  const r=cp.spawnSync('git',['-C',cwd,'-c','core.hooksPath=/dev/null','-c','protocol.allow=never',...args],{env,input,maxBuffer:128*1024*1024});
  if(r.error||r.status!==0&&!allowFail)throw Error('RELEASE_LOCAL_GIT '+args[0]+': '+String(r.stderr||r.error).slice(0,240));
  return r;
 },run=(args,input)=>invoke(repo,args,input).stdout.toString('utf8'),trim=(args,input)=>run(args,input).trim(),ok=(n,v)=>{if(!v)throw Error(n);checks.push(n);};
 try{
  const objectDir=root=>fs.realpathSync(invoke(root,['rev-parse','--path-format=absolute','--git-path','objects']).stdout.toString('utf8').trim());
  const beforeMain=git(mainRoot,['show-ref']),beforeCandidate=git(candidateRoot,['show-ref']);
  const beforeMainStatus=git(mainRoot,['status','--porcelain']),beforeCandidateStatus=git(candidateRoot,['status','--porcelain']);
  invoke(tmp,['init','--bare',repo]);
  // Read original objects via alternates; write every new object only in tmp.
  fs.writeFileSync(path.join(repo,'objects','info','alternates'),[...new Set([objectDir(mainRoot),objectDir(candidateRoot)])].join('\n')+'\n',{mode:0o600});
  const original=fullTree(run,main),dev=fullTree(run,source),plan=publicationPlan(dev,original);
  const counts={add:plan.add.length,exact:plan.exact.length,hold:plan.hold.length};
  const base={source,main,counts,checks:checks.length,releaseAuthorized:false,productionWrites:0,archiveDispositionRequired:true};
  if(plan.hold.length)return {...base,status:'W7_SOURCE_OVERLAY_REVIEW_REQUIRED',holds:plan.hold.map(x=>({path:x.path,reason:x.reason}))};
  const oldTree=trim(['rev-parse',main+'^{tree}']),ref='refs/heads/local-release-rehearsal';
  trim(['read-tree',main]);
  if(plan.add.length)run(['update-index','-z','--index-info'],plan.add.map(x=>x.mode+' '+x.sha+'\t'+x.path+'\0').join(''));
  const nextTree=trim(['write-tree']),overlay=fullTree(run,nextTree),changed=new Set(plan.add.map(x=>x.path));
  ok('full tree cardinality exact',overlay.size===original.size+changed.size);
  ok('all main blobs and modes retained', [...original].every(([p,x])=>JSON.stringify(overlay.get(p))===JSON.stringify(x)));
  ok('all required candidate blobs exact',compare(dev,overlay).counts.exact===required.length);
  ok('no out-of-scope path additions',[...overlay.keys()].every(p=>original.has(p)||changed.has(p)));
  const built=ref=>buildV6(Object.fromEntries(MODULES.map(p=>[p,run(['show',ref+':tools/'+p])])),D,{ownerExecutable:true});
  const a=built(source),b=built(nextTree);
  ok('actual GAS bundle byte identical after overlay',a.sha256===b.sha256&&a.code===b.code&&JSON.stringify(a.manifest)===JSON.stringify(b.manifest));
  const manifest={schema:1,source,main,oldTree,nextTree,add:plan.add,exact:plan.exact};
  const manifestSha256=D(JSON.stringify(manifest)),make=(tree,parent,msg)=>trim(['commit-tree',tree,'-p',parent],msg+'\n'),head=()=>trim(['rev-parse',ref]);
  const next=make(nextTree,main,'Local W7 source overlay '+manifestSha256);
  ok('candidate exact single parent',trim(['rev-list','--parents','-n','1',next])===next+' '+main);
  trim(['update-ref',ref,main,'0'.repeat(40)]);
  const race=make(oldTree,main,'Local W7 competing writer');
  trim(['update-ref',ref,race,main]);
  ok('stale ref CAS rejects concurrent head',invoke(repo,['update-ref',ref,next,main],undefined,true).status!==0&&head()===race);
  // Test fixture reset only, then a forward publication and forward rollback.
  trim(['update-ref',ref,main,race]);trim(['update-ref',ref,next,main]);
  ok('exact local candidate committed',head()===next&&trim(['rev-parse',ref+'^{tree}'])===nextTree);
  const rollback=make(oldTree,next,'Local W7 exact source rollback'),later=make(nextTree,next,'Local W7 later author work');
  trim(['update-ref',ref,later,next]);
  ok('rollback rejects later author head',invoke(repo,['update-ref',ref,rollback,next],undefined,true).status!==0&&head()===later);
  trim(['update-ref',ref,next,later]);trim(['update-ref',ref,rollback,next]);
  ok('forward rollback exact full original tree',head()===rollback&&trim(['rev-parse',ref+'^{tree}'])===oldTree&&trim(['rev-parse',rollback+'^'])===next);
  ok('both source repos untouched',git(mainRoot,['show-ref'])===beforeMain&&git(candidateRoot,['show-ref'])===beforeCandidate&&git(mainRoot,['status','--porcelain'])===beforeMainStatus&&git(candidateRoot,['status','--porcelain'])===beforeCandidateStatus);
  return {...base,status:'W7_LOCAL_SOURCE_OVERLAY_VERIFIED_NOT_PUBLISHED',checks:checks.length,manifestSha256,oldTree,nextTree,rollbackTree:oldTree,codeSha256:a.sha256,mainEntries:original.size,preservedMainEntries:original.size,overlayEntries:overlay.size,sourceExact:required.length};
 }finally{fs.rmSync(tmp,{recursive:true,force:true});}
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
 if(!mode){
  console.log(JSON.stringify(rehearsePublication(candidateRoot,source,mainRoot,main)));
  console.log(JSON.stringify(archiveDisposition(tree(candidateRoot,source),tree(mainRoot,main),source,main)));
 }
}
module.exports={required,compare,publicationPlan,archiveDisposition,testPublicationPlan,rehearsePublication};
