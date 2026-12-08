/* Reusable publication policy. No live grants configured here.
 * Policy and evidence must come from trusted owner-controlled storage and adapters.
 * A model, filename, quoted declaration or root placement cannot authorize publication.
 */
var NovelV5Authority=(function(){
'use strict';
var hash=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
var str=x=>typeof x==='string'&&x.length>0;
function issue(V,registry,policy,source,classification,rep,e){
 V.validate(registry);var key=V.key(source);
 function deny(reason){return {status:'PRIVATE_PENDING',reason};}
 if(!policy||policy.schema!==1||!Number.isSafeInteger(policy.revision)||!Array.isArray(policy.rules)||!e||!rep||!hash(rep.sha256)||!str(rep.label)||!str(rep.mime)||!str(source.version))return deny('POLICY_OR_EVIDENCE_MISSING');
 if(!classification||!['IDENTIFIED','NEW_PROJECT'].includes(classification.status))return deny('CLASSIFICATION_UNRESOLVED');
 var target=classification.projectId?'project:'+classification.projectId:'new:'+String(classification.title||'').normalize('NFKC').trim().toLowerCase();
 if(classification.projectId&&!registry.projects.some(p=>p.id===classification.projectId))return deny('PROJECT_UNKNOWN');
 if(!classification.projectId&&!classification.title)return deny('PROJECT_UNKNOWN');
 if(e.liveVerified!==true||e.key!==key||e.version!==source.version||e.digest!==rep.sha256||e.label!==rep.label||e.mime!==rep.mime||e.scope!=='creative'||e.derived||e.privateData||e.credentials||e.thirdPartyOriginal)return deny('LIVE_SOURCE_OR_SCOPE_UNVERIFIED');
 if(!e.screening||e.screening.passed!==true||e.screening.sha256!==rep.sha256||e.screening.label!==rep.label||e.screening.mime!==rep.mime)return deny('SCREENING_UNVERIFIED');
 if(e.ancestryVerified!==true||!Array.isArray(e.ancestors))return deny('ANCESTRY_UNVERIFIED');
 var denied=policy.rules.some(r=>r.effect==='deny'&&r.provider===source.provider&&r.scope===source.scope&&(r.sourceId===source.id||r.folderId&&e.ancestors.includes(r.folderId)));
 if(denied)return deny('EXPLICIT_DENY');
 var matches=policy.rules.filter(r=>r.effect==='allow'&&r.ownerApproved===true&&r.provider===source.provider&&r.scope===source.scope&&
  (r.sourceId===source.id||r.folderId&&e.ancestors.includes(r.folderId))&&Array.isArray(r.targets)&&r.targets.includes(target)&&
  Array.isArray(r.mimes)&&r.mimes.includes(rep.mime)&&(!r.maxBytes||rep.bytes<=r.maxBytes));
 // Same hash already in the correct public project can be verified without a new public write.
 // It is not an authorization to publish other representations, changed bytes or metadata.
 if(matches.length!==1)return deny(matches.length?'AMBIGUOUS_POLICY':'NO_APPROVED_SCOPE');
 return {status:'GRANT_ISSUED',grant:{allowed:true,key,version:source.version,sha256:rep.sha256,label:rep.label,mime:rep.mime,target,registryRevision:registry.revision,policyRevision:policy.revision,ruleId:matches[0].id}};
}
return {issue};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=NovelV5Authority;
