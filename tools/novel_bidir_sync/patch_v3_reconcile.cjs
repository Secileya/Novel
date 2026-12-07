'use strict';
// Patch candidate for 2026-12-07 V3 deployed-acceptance source. Never deploy an older PR dist over V3.
// CLI: node patch_v3_reconcile.cjs input_Code.gs output_Code.gs
// Only writes a new output file; no network, cloud state changes or deployment.
function applyPatch(src) {
  const replaceOnce=(a,b)=>{if(src.split(a).length!==2)throw Error("Unexpected V3 source; patch stopped: "+a.slice(0,90));src=src.replace(a,()=>b)};
  replaceOnce("    return !(f && f.gitSha === c.git.files[p].sha && w && w.baseGit === f.gitSha && w.verified && !w.dirty && !w.missing && !s.reversePending[f.id]);",
  "    return !!s.errors['git:' + p] || !(f && f.gitSha === c.git.files[p].sha && w && w.baseGit === f.gitSha && w.verified && !w.dirty && !w.missing && !s.reversePending[f.id]);");
  replaceOnce("if (!w.missing && known.gitSha === g.sha && w.baseGit === g.sha && w.verified && !w.dirty && r && r.sha === w.baseDrive) { reused++;",
  "if (!w.missing && known.gitSha === g.sha && w.baseGit === g.sha && w.verified && !w.dirty && r && r.sha === w.baseDrive) { delete s.errors['git:' + path]; reused++;");
  replaceOnce("    var legacy=nsLegacyPlan_(a,c.git.files);\n    if (legacy && legacy.kind==='archiveOriginal'",
  "    var legacy=nsLegacyPlan_(a,c.git.files);\n    // An archive commit may succeed even when the old readback was interrupted. Re-read the Drive source before clearing its error.\n    if (legacy && legacy.kind==='archiveOriginal' && !s.watch[id] && !s.reversePending[id] && s.errors['candidate:'+id] && a.archiveAttempt && a.archivePath && c.git.files[a.archivePath] && c.git.files[a.archivePath].sha===a.archiveAttempt.sha) return true;\n    if (legacy && legacy.kind==='archiveOriginal'");
  replaceOnce("    if (!nativeDoc && (!/\\.(?:md|txt)$/i.test(f.name) || !/^(?:text\\/|application\\/octet-stream$)/i.test(f.mimeType))) return;",
  "    var ext = (f.name.match(/\\.([^.]+)$/) || [,''])[1].toLowerCase();\n    var allowed = {png:'image/png',webp:'image/webp',jpg:'image/jpeg',jpeg:'image/jpeg',gif:'image/gif',svg:'image/svg+xml',pdf:'application/pdf',docx:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',xlsx:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',pptx:'application/vnd.openxmlformats-officedocument.presentationml.presentation'};\n    var textFile = /^(?:md|txt|csv|tsv|json)$/.test(ext) && /^(?:text\\/|application\\/(?:json|octet-stream)$)/i.test(f.mimeType);\n    var binaryFile = !!allowed[ext] && f.mimeType === allowed[ext];\n    if (/(?:credential|password|secret|api[_ -]?key|oauth|私密|憑證|密鑰|帳密)/i.test(f.name) || (!nativeDoc && !textFile && !binaryFile)) return;");
  return src;
}
module.exports = {applyPatch};
if (require.main === module) {
  const fs = require('node:fs');
  const [input,output] = process.argv.slice(2);
  if (!input || !output || input === output) throw Error('Specify distinct input and output');
  fs.writeFileSync(output,applyPatch(fs.readFileSync(input,'utf8')),{flag:'wx'});
}
