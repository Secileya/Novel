'use strict';
// Offline assembly only. Candidate must not replace the live script until its source and isolated acceptance are verified.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {applyPatch}=require('./patch_v3_reconcile.cjs');
const {applyProjectPatch,helper}=require('./patch_v3_project_intake.cjs');
function integrateV4(source, reconcile, projectPatch, helper, moduleCode){
  if(source.length!==93005||source.split("\n").length!==1454)throw Error("Expected V3 backup baseline; live source equality must be independently checked");
  let s=projectPatch(reconcile(source),helper);
  const rep=(a,b)=>{if(s.split(a).length!==2)throw Error("V4 anchor mismatch: "+a.slice(0,100));s=s.replace(a,()=>b)};
  const start=s.indexOf("function syncNovelBothWays() {"),end=s.indexOf("\n// Manual release only",start);
  if(start<0||end<0)throw Error("Scheduler anchor missing");
  s=s.slice(0,start)+String.raw`function syncNovelBothWays() {
  return nsRun_('BOTH', function(c) {
    var original=c.deadline,remaining=Math.max(0,original-Date.now()),start=original-remaining;
    var props=PropertiesService.getScriptProperties();
    var intakeOn=!NS.validation&&props.getProperty('NOVEL_V4_PROJECT_INTAKE_ENABLED')==='true';
    var auxOn=!NS.validation&&props.getProperty('NOVEL_V4_AUX_ENABLED')==='true';
    // Feature-gated runtime, with time explicitly reserved for all existing lanes.
    var projectIntake={status:'DISABLED'},aux={status:'DISABLED'};
    if(intakeOn){c.deadline=start+remaining*0.12;projectIntake=nsProjectIntake_(c);c.used=0;}
    c.deadline=start+remaining*(auxOn?0.42:0.45);
    var reverse=nsReverse_(c);c.used=0;
    c.deadline=auxOn?start+remaining*0.72:Math.min(original,Date.now()+Math.max(0,original-Date.now())*0.75);
    var forward=nsForward_(c);c.used=0;
    if(auxOn){c.deadline=start+remaining*0.87;aux=nsV4AuxTick_(c);c.used=0;}
    c.deadline=original;var triage=nsTriageOriginals_(c);
    return {reverse:reverse,forward:forward,triage:triage,projectIntake:projectIntake,aux:aux};
  });
}
`+s.slice(end);
  // Historical format-equivalent and explicit-path receipts must also belong to the planned project.
  rep("  if (gitFiles && entry.formatMatch && entry.version===entry.formatMatch.version", "  var scopedPlan=gitFiles&&nsLegacyPlan_(entry,gitFiles);\n  var scopedPrefix=scopedPlan&&scopedPlan.kind==='archiveOriginal'?'小說/'+scopedPlan.project+'/':null;\n  if (gitFiles && entry.formatMatch && (!scopedPrefix||entry.formatMatch.path.indexOf(scopedPrefix)===0) && entry.version===entry.formatMatch.version");
  rep("  if (entry.path && nsProjectOriginal_(entry.path) && gitFiles) {","  if (entry.path && (!scopedPrefix||entry.path.indexOf(scopedPrefix)===0) && nsProjectOriginal_(entry.path) && gitFiles) {");
  rep("return Object.keys(c.git.files).find(function(p){return p.indexOf(prefix)===0 && c.git.files[p].sha===sha;})||null;","return Object.keys(c.git.files).find(function(p){return p.indexOf(prefix)===0 && nsProjectOriginal_(p) && c.git.files[p].sha===sha;})||null;");
  // A global SHA hit is not sufficient for an original that has a known project.
  rep("  if (entry.driveSha && mainBlobs.has(entry.driveSha)) return 'alreadyInMain';",String.raw`  if (gitFiles && entry.driveSha) {
    var knownPlan=nsLegacyPlan_(entry,gitFiles);
    if(knownPlan&&knownPlan.kind==='archiveOriginal'){
      if(nsPiSame_({git:{files:gitFiles}},knownPlan.project,entry.driveSha))return 'alreadyInMain';
      return 'sourceReview';
    }
  }
  if (entry.driveSha && mainBlobs.has(entry.driveSha)) return 'alreadyInMain';`);
  rep("    if (legacy && legacy.kind==='archiveOriginal' && !s.watch[id] && !s.reversePending[id] && (status==='sourceReview'","    if (legacy && legacy.kind==='archiveOriginal' && !s.watch[id] && !s.reversePending[id] && status==='sourceReview' && a.driveSha && !nsPiSame_(c,legacy.project,a.driveSha) && (!a.archiveReady || PropertiesService.getScriptProperties().getProperty('NOVEL_AUTO_MAIN_ENABLED')==='true')) return true;\n    if (legacy && legacy.kind==='archiveOriginal' && !s.watch[id] && !s.reversePending[id] && (status==='sourceReview'");
  rep("  var route=nsPiClassify_(c,meta), prior=ledger[meta.id];\n  if(!route) {if(prior)prior.status='SCOPE_OR_ROUTE_CHANGED';return;}",String.raw`  var route=nsPiClassify_(c,meta), prior=ledger[meta.id];
  if(!route) {if(prior)prior.status='SCOPE_OR_ROUTE_CHANGED';return;}
  var w=c.state.watch[meta.id],g=w&&c.git.files[w.path],mapping=w&&c.state.files[w.path];
  if(w&&!w.retired&&w.path.indexOf('小說/'+route.project+'/')===0&&mapping&&mapping.id===meta.id){
    if(g&&w.baseGit===g.sha&&w.verified&&!w.dirty&&!w.missing&&!c.state.reversePending[meta.id]&&String(w.version)===String(meta.version)){
      ledger[meta.id]={project:route.project,version:String(meta.version),sha:g.sha,path:w.path,mime:meta.mimeType,status:'PROJECT_VERIFIED'};
    }else ledger[meta.id]={project:route.project,version:String(meta.version),path:w.path,mime:meta.mimeType,status:'BASELINE_PENDING_EXISTING_ROUTE'};
    return; // existing canonical path remains under the original conflict-aware transport
  }`);
  rep("ledger[meta.id]={project:route.project,version:String(r.meta.version),sha:r.sha,path:path,status:'PROJECT_VERIFIED'};","ledger[meta.id]={project:route.project,version:String(r.meta.version),sha:r.sha,path:path,mime:r.meta.mimeType,status:'PROJECT_VERIFIED'};");
  // The previous broad file-name route is a private candidate until an author project scope is explicit.
  rep("    if(!nsPublicProjectBytes_(r,path)) {ledger[meta.id]","    if(!nsPublicProjectBytes_(r,path)) {ledger[meta.id]"); // validates anchor without changing content
  const extra=String.raw`
/** Version report only; no state or original writes. */
function novelV4CandidateVersion(){return {version:'V4-20261208-candidate',projectIntakeFlag:'NOVEL_V4_PROJECT_INTAKE_ENABLED',auxFlag:'NOVEL_V4_AUX_ENABLED',status:'PARTIAL_UNTIL_LIVE_ACCEPTANCE'};}
`;
  return s+"\n"+moduleCode+"\n"+extra;
}
function build(input){return integrateV4(input,applyPatch,applyProjectPatch,helper,fs.readFileSync(path.join(__dirname,'V4_reading_inventory.gs'),'utf8'));}
module.exports={build,integrateV4};
if(require.main===module){const [i,o,expectedSha256]=process.argv.slice(2);if(!i||!o||i===o||!expectedSha256)throw Error('Usage: node build_v4.cjs V3.js candidate.gs verified-source-sha256');const source=fs.readFileSync(i,'utf8');if(crypto.createHash('sha256').update(source,'utf8').digest('hex')!==expectedSha256)throw Error('Baseline hash mismatch');const output=build(source);new Function(output);fs.writeFileSync(o,output,{flag:'wx'});console.log(JSON.stringify({characters:output.length,sha256:crypto.createHash('sha256').update(output,'utf8').digest('hex'),status:'CANDIDATE_NOT_DEPLOYED'}));}
