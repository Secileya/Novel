'use strict';
function run(V,A,r){
 const out=[],ok=(v,n)=>{if(!v)throw Error(n);out.push(n);};
 const project=r.projects.find(p=>p.title==='末世莉月'),target='project:'+project.id,source={provider:'drive',scope:'fixture',id:'doc1',version:'10',name:'第1章'};
 const rep={sha256:'a'.repeat(64),label:'raw',mime:'text/plain',bytes:50},cls={status:'IDENTIFIED',projectId:project.id};
 const rule={id:'approved_workspace',effect:'allow',ownerApproved:true,provider:'drive',scope:'fixture',folderId:'creative',targets:[target],mimes:['text/plain'],maxBytes:1000};
 const policy={schema:1,revision:1,rules:[rule]},e={scope:'creative',key:V.key(source),version:'10',digest:rep.sha256,label:rep.label,mime:rep.mime,liveVerified:true,ancestryVerified:true,ancestors:['nested','creative'],screening:{passed:true,sha256:rep.sha256,label:rep.label,mime:rep.mime}};
 const issue=(p=policy,s=source,c=cls,i=rep,ev=e)=>A.issue(V,r,p,s,c,i,ev);
 const grant=issue();ok(grant.status==='GRANT_ISSUED','approved folder applies to nested sources without manual per-file approval');
 ok(issue(policy,{...source,id:'doc2'},cls,rep,{...e,key:V.key({...source,id:'doc2'})}).status==='GRANT_ISSUED','new file in approved scope automatically eligible');
 ok(issue({...policy,rules:[]}).reason==='NO_APPROVED_SCOPE','empty policy does not publish');
 ok(issue(policy,source,cls,rep,{...e,ancestors:['root']}).reason==='NO_APPROVED_SCOPE','root discovery alone not authorization');
 ok(issue(policy,source,cls,rep,{...e,ancestryVerified:false}).reason==='ANCESTRY_UNVERIFIED','unverified ancestry rejected');
 ok(issue(policy,{...source,version:'11'}).reason==='LIVE_SOURCE_OR_SCOPE_UNVERIFIED','stale version cannot authorize');
 ok(issue(policy,source,cls,rep,{...e,privateData:true}).reason==='LIVE_SOURCE_OR_SCOPE_UNVERIFIED','private data blocked');
 ok(issue({...policy,rules:[rule,{...rule,id:'deny',effect:'deny',sourceId:'doc1'}]}).reason==='EXPLICIT_DENY','deny wins over allow');
 ok(issue({...policy,rules:[rule,{...rule,id:'duplicate'}]}).reason==='AMBIGUOUS_POLICY','overlapping grants fail closed');
 ok(issue(policy,source,{...cls,projectId:r.projects[0].id}).reason==='NO_APPROVED_SCOPE','other project not authorized');
 ok(issue(policy,source,cls,{...rep,bytes:1001}).reason==='NO_APPROVED_SCOPE','scope size cap enforced');
 ok(issue(policy,source,cls,{...rep,mime:'image/png'}).reason==='LIVE_SOURCE_OR_SCOPE_UNVERIFIED','representation cannot substitute');
 ok(V.plan(r,source,{scope:'creative',boundProjectId:project.id,grant:grant.grant,screening:e.screening},null,'',rep,{}).status==='PLAN_NOT_EXECUTED','grant integrates with source-only planner');
 return out;
}
if(typeof module!=='undefined'&&module.exports){module.exports=run;if(require.main===module)console.log(JSON.stringify(run(require('./policy_core.js'),require('./scope_authority.js'),require('./project_registry.json')),null,2));}
