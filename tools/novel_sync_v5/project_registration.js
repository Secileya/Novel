/* Private registry promotion. The owner policy, reservation and fresh
 * verified structural evidence are independent inputs. No publication grant.
 * Registry and anchor bindings commit together under the single writer lock. */
var NovelV5ProjectRegistration=(function(){
'use strict';
var id=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,160}$/.test(x),hash=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),norm=x=>String(x||'').normalize('NFKC').trim().toLowerCase();
function anchorOK(x){return typeof x==='string'&&( /^drive:folder:[A-Za-z0-9_-]{1,160}$/.test(x)||/^github:小說\/[^\/\\\u0000-\u001f]{1,160}$/.test(x));}
function build(V,S,store,env){
 function lock(){if(!env.held())throw Error('REGISTRATION_LOCK_REQUIRED');}
 function key(a){if(!anchorOK(a))throw Error('REGISTRATION_ANCHOR_INVALID');var k=env.digestText(S.canonical(['project-anchor-v1',a]));if(!hash(k))throw Error('REGISTRATION_DIGEST_INVALID');return 'anchor:'+k;}
 function allowed(a,title,action,pid,e){
  var c=env.policy();if(!c||c.enabled!==true||c.ownerApproved!==true||c.mode!=='PRIVATE_PROJECT_REGISTRY_ONLY'||!Number.isSafeInteger(c.revision)||c.revision<1||!Array.isArray(c.rules)||c.rules.length>200)return null;
  function scope(r){return r&&r.autoCreate===true&&action==='CREATE'&&r.action==='CREATE'&&e.independentDeclarationVerified===true&&Array.isArray(e.verifiedScopes)&&typeof r.scopeAnchor==='string'&&e.verifiedScopes.includes(r.scopeAnchor)&&r.scopeAnchor!==a&&(r.scopeAnchor==='github:小說'&&a.startsWith('github:小說/')||/^drive:folder:[A-Za-z0-9_-]{1,160}$/.test(r.scopeAnchor)&&a.startsWith('drive:folder:'));}
  function denyScope(r){return r&&r.effect==='deny'&&Array.isArray(e.verifiedScopes)&&typeof r.scopeAnchor==='string'&&e.verifiedScopes.includes(r.scopeAnchor);}
  var m=c.rules.filter(r=>r&&(r.anchor===a||scope(r)||denyScope(r)));
  if(m.some(r=>r.effect==='deny'))return null;
  m=m.filter(r=>r.effect==='allow'&&r.ownerApproved===true&&id(r.id)&&(scope(r)||r.anchor===a&&norm(r.title)===norm(title))&&r.action===action&&(action==='CREATE'?r.projectId===null:r.projectId===pid));
  return m.length===1?{policyRevision:c.revision,ruleId:m[0].id,seal:S.canonical(c)}:null;
 }
 function lookup(a){lock();var k=key(a),x=store.loadKeys([k]);return x&&x.state.rows[k]||null;}
 function lookupMany(anchors){lock();if(!Array.isArray(anchors)||anchors.length>16)throw Error('REGISTRATION_ANCHOR_BATCH');var keys=anchors.map(key),x=store.loadKeys(keys);return x?keys.map(k=>x.state.rows[k]).filter(Boolean):[];}
 function resolve(input,mode,pid){
  lock();if(!input||!['CREATE','LINK'].includes(mode)||mode==='LINK'&&!id(pid))throw Error('REGISTRATION_REQUEST');
  var h=store.loadHeader();if(!h||h.state.scope!=='control')throw Error('REGISTRATION_CONTROL_REQUIRED');
  var reg=V.validate(h.state.registry),e=env.verify(input,reg,mode,pid);
  // This adapter must re-read exact source and private bytes, owner folder/root,
  // and reservation (including dynamic same-title conflict). It cannot be a model.
  if(!e||e.liveVerified!==true||e.ownerAnchorVerified!==true||e.sourceReadback!==true||!hash(e.sha256)||typeof e.sourceKey!=='string'||!e.sourceKey||typeof e.version!=='string'||!e.version||!anchorOK(e.anchor)||typeof e.title!=='string'||!e.title||!hash(e.evidenceId))return {status:'REGISTRATION_EVIDENCE_REQUIRED'};
  var grant=allowed(e.anchor,e.title,mode,pid,e);if(!grant)return {status:'REGISTRATION_POLICY_REQUIRED'};
  var k=key(e.anchor),x=store.loadKeys([k]);if(!x||x.state.revision!==h.state.revision)throw Error('REGISTRATION_CAS');
  var old=x.state.rows[k];
  if(old){
   if(old.anchor!==e.anchor||norm(old.title)!==norm(e.title)||!reg.projects.some(p=>p.id===old.projectId)||mode==='LINK'&&old.projectId!==pid)return {status:'REGISTRATION_ANCHOR_CONFLICT'};
   return {status:'PROJECT_ALREADY_REGISTERED',projectId:old.projectId};
  }
  if(mode==='CREATE'&&(!e.reservation||e.reservation.status!=='RESERVED_PRIVATE'||e.reservation.anchor!==e.anchor||norm(e.reservation.title)!==norm(e.title)||typeof e.reservation.id!=='string'||e.reservation.titleConflict!==false||e.reservation.id!==input.reservationId))return {status:'REGISTRATION_RESERVATION_REQUIRED'};
  var result;
  if(mode==='CREATE'){
   try{result=V.register(reg,e.title);}catch(_){return {status:'REGISTRATION_TITLE_CONFLICT'};}
   if(!result.created)return {status:'REGISTRATION_TITLE_CONFLICT'};
  }else{
   var target=reg.projects.find(p=>p.id===pid);
   if(!target||target.kind!=='creative_project'||norm(target.title)!==norm(e.title)&&!target.aliases.some(a=>norm(a)===norm(e.title))||e.independentLinkVerified!==true)return {status:'REGISTRATION_LINK_EVIDENCE_REQUIRED'};
   result={registry:reg,project:target};
  }
  if(!env.held()||S.canonical(env.policy())!==grant.seal||!env.revalidate(e,input,reg))return {status:'REGISTRATION_RECHECK_REQUIRED'};
  var entry={kind:'PROJECT_ANCHOR',anchor:e.anchor,title:e.title,projectId:result.project.id,evidenceId:e.evidenceId,sourceKey:e.sourceKey,version:e.version,sha256:e.sha256,policyRevision:grant.policyRevision,ruleId:grant.ruleId,authority:'PRIVATE_ROUTING_ONLY',publication:'REVIEW_REQUIRED'};
  store.transactionKeys(h.state.revision,[k],s=>{s.registry=result.registry;s.rows[k]=entry;s.projectAnchorRevision=(s.projectAnchorRevision||0)+1;s.revision++;return s;});
  var read=lookup(e.anchor);if(S.canonical(read)!==S.canonical(entry))throw Error('REGISTRATION_READBACK');
  return {status:mode==='CREATE'?'PRIVATE_PROJECT_REGISTERED':'PRIVATE_PROJECT_ANCHOR_LINKED',projectId:entry.projectId};
 }
 return {lookup,lookupMany,resolve};
}
return {build,anchorOK};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=NovelV5ProjectRegistration;
