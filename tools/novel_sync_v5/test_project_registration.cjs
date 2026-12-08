'use strict';
function run(P,V,S,C,reg,digest){
 let out=[],ok=(v,n)=>{if(!v)throw Error(n);out.push(n)},fail=(f,n)=>{let b=false;try{f()}catch(_){b=true}ok(b,n)};
 function fixture(){
  let heads={},objs={},seq=0,flags={},held=true,write=0;
  let io={digest,head:k=>heads[k]||null,setHead:(k,v)=>{if(flags.crash)throw Error('crash');heads[k]=v},put:(s,v)=>{write++;let k='o'+(++seq);objs[k]=v;return k},get:k=>objs[k],lock:f=>f()};
  let store=S.build(io,'control');C.bootstrap(V,store,reg);
  let anchor='drive:folder:newfolder',title='星河新篇',rid='candidate_test';
  let policy={enabled:true,ownerApproved:true,mode:'PRIVATE_PROJECT_REGISTRY_ONLY',revision:1,rules:[{anchor,title,action:'CREATE',projectId:null,effect:'allow',ownerApproved:true,id:'rule'}]};
  let env={held:()=>held,digestText:digest,policy:()=>policy,verify:(i,r,mode,pid)=>({anchor:i.anchor||anchor,title:i.title||title,liveVerified:!flags.stale,ownerAnchorVerified:!flags.anchor,sourceReadback:!flags.raw,sha256:digest('raw'),sourceKey:'drive:user:f',version:'1',evidenceId:digest('evidence'),independentLinkVerified:!flags.noLink,independentDeclarationVerified:!flags.noDeclaration,verifiedScopes:flags.noScope?[]:['drive:folder:approvedroot'],reservation:{id:rid,anchor:i.anchor||anchor,title:i.title||title,status:'RESERVED_PRIVATE',titleConflict:!!flags.conflict}}),revalidate:()=>!flags.revoke};
  let b=P.build(V,S,store,env),input={reservationId:rid};
  return {b,store,flags,policy,input,go:()=>b.resolve(input,'CREATE'),writes:()=>write,unlock:()=>held=false};
 }
 let x=fixture(),r=x.go();ok(r.status==='PRIVATE_PROJECT_REGISTERED'&&r.projectId==='p00022','active private registry permanent id');
 ok(x.store.loadHeader().state.registry.projects.length===reg.projects.length+1&&x.store.loadHeader().state.policy.rules.length===0,'registration never grants publication');
 let w=x.writes();ok(x.go().projectId===r.projectId&&x.writes()===w,'same anchor rerun no duplicate');
 ok(x.b.lookupMany(['drive:folder:newfolder','drive:folder:other']).length===1&&x.store.loadHeader().state.projectAnchorRevision===1,'anchor batch lookup and separate routing revision');
 x=fixture();x.policy.ownerApproved=false;ok(x.go().status==='REGISTRATION_POLICY_REQUIRED','owner policy independent');
 x=fixture();x.flags.conflict=true;ok(x.go().status==='REGISTRATION_RESERVATION_REQUIRED','same-title reservation conflict held');
 x=fixture();x.flags.raw=true;ok(x.go().status==='REGISTRATION_EVIDENCE_REQUIRED','private raw verification required');
 x=fixture();x.flags.anchor=true;ok(x.go().status==='REGISTRATION_EVIDENCE_REQUIRED','verified structural anchor required');
 x=fixture();x.flags.revoke=true;ok(x.go().status==='REGISTRATION_RECHECK_REQUIRED','final revalidation required');
 x=fixture();x.input.reservationId='other';ok(x.go().status==='REGISTRATION_RESERVATION_REQUIRED','reservation identity fenced');
 x=fixture();x.policy.rules.push({...x.policy.rules[0],effect:'deny'});ok(x.go().status==='REGISTRATION_POLICY_REQUIRED','explicit deny wins');
 x=fixture();x.policy.rules.push({...x.policy.rules[0],id:'another'});ok(x.go().status==='REGISTRATION_POLICY_REQUIRED','ambiguous allow held');
 x=fixture();x.input.title='理惠';x.policy.rules[0].title='理惠';ok(x.go().status==='REGISTRATION_TITLE_CONFLICT','existing title cannot silently merge');
 x=fixture();x.flags.crash=true;fail(()=>x.go(),'atomic registry and anchor pointer interruption');x.flags.crash=false;ok(x.store.loadHeader().state.registry.projects.length===reg.projects.length&&x.go().projectId==='p00022','retry after interrupted checkpoint assigns same id');
 x=fixture();x.input.anchor='github:小說/理惠';x.input.title='理惠';x.policy.rules[0]={...x.policy.rules[0],anchor:x.input.anchor,title:'理惠',action:'LINK',projectId:'p00015'};
 x.flags.noLink=true;ok(x.b.resolve(x.input,'LINK','p00015').status==='REGISTRATION_LINK_EVIDENCE_REQUIRED','cross-provider link requires independent evidence');
 x.flags.noLink=false;ok(x.b.resolve(x.input,'LINK','p00015').status==='PRIVATE_PROJECT_ANCHOR_LINKED'&&x.store.loadHeader().state.registry.projects.length===reg.projects.length,'explicit link does not duplicate existing work');
 x=fixture();x.policy.rules=[{id:'auto',effect:'allow',ownerApproved:true,autoCreate:true,scopeAnchor:'drive:folder:approvedroot',action:'CREATE',projectId:null}];ok(x.go().status==='PRIVATE_PROJECT_REGISTERED','one approved ancestor scope admits verified new work');
 x=fixture();x.policy.rules=[{id:'auto',effect:'allow',ownerApproved:true,autoCreate:true,scopeAnchor:'drive:folder:approvedroot',action:'CREATE',projectId:null}];x.flags.noScope=true;ok(x.go().status==='REGISTRATION_POLICY_REQUIRED','auto registration not outside live approved scope');x.flags.noScope=false;x.flags.noDeclaration=true;ok(x.go().status==='REGISTRATION_POLICY_REQUIRED','auto policy requires independent declaration');
 x=fixture();x.policy.rules.push({effect:'deny',scopeAnchor:'drive:folder:approvedroot'});ok(x.go().status==='REGISTRATION_POLICY_REQUIRED','scope deny overrides exact anchor allow');
 x.unlock();fail(()=>x.b.lookup('drive:folder:newfolder'),'writer lock required');
 return out;
}
if(typeof module!=='undefined'&&module.exports)module.exports=run;
