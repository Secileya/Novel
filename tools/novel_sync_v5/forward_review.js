/* Exact-version, owner-approved public release review. A local warning scan
 * may deny; it never authorizes. No source/model-derived approval.
 * The approved path explicitly includes any source metadata disclosed by it. */
var NovelV5ForwardReview=(function(){
'use strict';
var id=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,160}$/.test(x),hash=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x),mime=['text/plain','text/markdown','application/json'],MAX=1048576;
function config(c,writer){
 if(!c||c.enabled!==true||c.ownerApproved!==true||c.mode!=='EXACT_PUBLIC_RELEASE_ONLY'||c.repository!=='Secileya/Novel'||c.branch!=='main'||c.writerId!==writer||!id(writer)||!id(c.folderId)||!Number.isSafeInteger(c.revision)||c.revision<1||!Array.isArray(c.records)||c.records.length>100)throw Error('FORWARD_CONFIG_REQUIRED');
 var seen=new Set();
 c.records.forEach(r=>{
  if(!r||!id(r.id)||seen.has(r.id)||!id(r.sourceId)||typeof r.version!=='string'||!/^[0-9]{1,40}$/.test(r.version)||!hash(r.sha256)||!hash(r.pathSha256)||!mime.includes(r.mime)||!Number.isSafeInteger(r.bytes)||r.bytes<1||r.bytes>MAX||!/^p[0-9]{5,}$/.test(r.projectId)||!Number.isSafeInteger(r.registryRevision)||r.registryRevision<1||!Number.isSafeInteger(r.policyRevision)||r.policyRevision<1||!['allow','deny'].includes(r.effect))throw Error('FORWARD_REVIEW_INVALID');
  seen.add(r.id);
  if(r.effect==='allow'&&(r.ownerApproved!==true||r.contentReviewed!==true||r.publicMetadataApproved!==true||r.thirdPartyRightsReviewed!==true||r.privateData!==false||r.credentials!==false||r.thirdPartyOriginal!==false||r.derived!==false||!Array.isArray(r.folderBindings)||r.folderBindings.length<1||r.folderBindings.length>16||r.folderBindings.some(b=>!b||!id(b.folderId)||b.projectId!==r.projectId)||!['chapter','setting','character','research','conversation','mixed','unknown'].includes(r.kind)))throw Error('FORWARD_REVIEW_OWNER_ATTESTATION_REQUIRED');
 });
 return c;
}
function select(c,source,rep,st){
 if(!st||!st.registry||!st.policy||source.provider!=='drive'||source.scope!=='user'||rep.label!=='raw')return null;
 var m=c.records.filter(r=>r.sourceId===source.id&&r.version===source.version&&r.sha256===rep.sha256&&r.mime===rep.mime&&r.bytes===rep.bytes);
 if(m.some(r=>r.effect==='deny'))return null;
 m=m.filter(r=>r.effect==='allow'&&r.registryRevision===st.registry.revision&&r.policyRevision===st.policy.revision&&st.registry.projects.some(p=>p.id===r.projectId&&p.kind==='creative_project'&&(!r.worldlineId||p.worldlines.some(w=>w.id===r.worldlineId))));
 return m.length===1?m[0]:null;
}
function evidence(V,R,env,c,source,rep,bytes,st){
 var r=select(c,source,rep,st);if(!r||!bytes||bytes.length!==rep.bytes||env.digestBytes(bytes)!==rep.sha256)return null;
 var raw=env.decodeText(bytes);
 if(typeof raw!=='string'||raw.includes('\u0000')||env.digestText(raw)!==rep.sha256||R.screen(raw).status!=='NO_HIGH_SIGNAL_WARNING')return null;
 // High-signal additional hard holds, without recording matched content.
 if(/-----BEGIN [A-Z ]*PRIVATE KEY-----|(?:gh[pousr]_|github_pat_|sk-proj-|sk-live-)[A-Za-z0-9_-]{12,}|AIza[A-Za-z0-9_-]{30,}|(?:access_token|refresh_token|client_secret|password|api[_ -]?key)\s*[:=]\s*["']?[^\s"',;]{8,}/i.test(raw))return null;
 var common={key:V.key(source),version:source.version,sha256:rep.sha256,label:rep.label,mime:rep.mime,registryRevision:st.registry.revision},s=Object.assign({},common,{policyRevision:st.policy.revision,passed:true,scope:'creative',privateData:false,credentials:false,thirdPartyOriginal:false,derived:false});
 var project=Object.assign({},common,{ownerVerified:true,folderBindings:r.folderBindings,kind:r.kind});if(r.worldlineId)project.worldlineId=r.worldlineId;
 return {record:r,screen:s,project};
}
return {config,select,evidence,MAX};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=NovelV5ForwardReview;
