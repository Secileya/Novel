/* V5 recoverable existing-project source executor. Adapter contract: a single
 * exclusive writer lock, durable private journal, exact byte hashing, stable
 * source read, create-only destination CAS, independent readback, current
 * owner-controlled policy. Never consume a caller-supplied plan/grant.
 * No production adapter or credentials are bundled here.
 */
var NovelV5Executor=(function(){
'use strict';
var hash=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
function sameSource(V,a,b){return V.key(a)===V.key(b)&&a.version===b.version;}
function sameRep(a,b){return a&&b&&a.sha256===b.sha256&&a.label===b.label&&a.mime===b.mime&&a.bytes===b.bytes;}
function checked(V,request,live,io){
 if(!live||!live.source||!sameSource(V,request.source,live.source)||!sameRep(request.rep,live.rep)||!hash(live.rep.sha256)||io.digestBytes(live.bytes)!==live.rep.sha256||live.bytes.length!==live.rep.bytes)throw Error('SOURCE_CHANGED_OR_UNVERIFIED');
}
function execute(V,A,C,io,request){
 return io.lock(function(){
  var key=V.key(request.source),rep=request.rep;
  if(!rep||!hash(rep.sha256)||!rep.label||typeof request.source.version!=='string')throw Error('invalid request');
  var jid=io.digestText(JSON.stringify([key,request.source.version,rep.sha256,rep.label,rep.mime,rep.bytes]));
  if(!hash(jid))throw Error('invalid journal key');
  var journal=io.getJournal(jid);
  if(journal&&journal.key!==key)throw Error('journal identity mismatch');
  function record(status,extra){var row=Object.assign({key,jid,version:request.source.version,sha256:rep.sha256,label:rep.label,status},extra||{});io.putJournal(jid,row);return row;}
  var live;
  try{live=io.stableRead(request.source,rep);checked(V,request,live,io);}
  catch(e){if(e&&e.v5Deferred)throw e;return record('SOURCE_RECHECK_REQUIRED',{previous:journal&&journal.status||null});}
  // Private bytes must survive every public-write failure. Adapter is create-only
  // and returns readback evidence, not merely a successful upload response.
  var saved=io.preservePrivate(jid,live);
  if(!saved||saved.sha256!==rep.sha256||saved.readbackVerified!==true||typeof saved.receiptId!=='string'||!saved.receiptId)return record('PRIVATE_PRESERVATION_PENDING');
  record('PRIVATE_VERIFIED',{privateReceipt:saved.receiptId});
  function hold(reason){return record('PRIVATE_PENDING',{reason,privateReceipt:saved.receiptId});}
  var state=io.loadControl(),trusted=io.evidence(live,state);
  if(!state||!trusted||!trusted.screening)return hold('CONTROL_OR_EVIDENCE_MISSING');
  var classification=V.classify(state.registry,live.source,trusted,live.proposal||null,live.rawText||null);
  if(classification.status==='NEW_PROJECT')return hold('NEW_PROJECT_RESERVATION_REQUIRED');
  if(classification.status!=='IDENTIFIED')return hold(classification.reason||classification.status);
  var project=state.registry.projects.find(p=>p.id===classification.projectId);
  var grant=A.issue(V,state.registry,state.policy,live.source,classification,rep,trusted);
  if(grant.status!=='GRANT_ISSUED')return hold(grant.reason);
  var plan=V.plan(state.registry,live.source,Object.assign({},trusted,{grant:grant.grant}),live.proposal||null,live.rawText||null,rep,{});
  if(plan.status!=='PLAN_NOT_EXECUTED')return hold(plan.reason||plan.status);
  var action=plan.actions.find(x=>x.type==='CREATE_ONLY');
  // No caller-controlled path, no canonical writes, no overwrite or delete.
  if(!action||!project||action.authority!=='SOURCE_ONLY'||!action.path.startsWith(project.path+'/來源原件/'+live.source.provider+'/')||action.path.split('/').some(x=>!x||x==='.'||x==='..'))throw Error('invalid source-only path');
  // Latest control and source evidence, under the same local lock. Remote
  // changes can still race; verify source again after commit, keep stale bytes.
  var latest=io.loadControl(),fresh=io.evidence(live,latest);
  if(!fresh||!io.liveMatches(live.source,rep,fresh))return hold('SOURCE_CHANGED_BEFORE_WRITE');
  if(C.revalidate(V,A,latest,live.source,classification,rep,fresh,grant.grant).status!=='CURRENT_GRANT_VERIFIED')return hold('GRANT_REVOKED_OR_CHANGED');
  var existing=io.destination(action.path);
  if(existing&&existing.sha256!==rep.sha256)return hold('IMMUTABLE_COLLISION');
  record('WRITE_INTENT',{path:action.path,privateReceipt:saved.receiptId,controlRevision:latest.revision});
  if(!existing){
   // Must use expected destination head and expectedAbsent. A lost response is
   // recovered by re-reading exact destination on the next invocation.
   io.createOnly({path:action.path,sha256:rep.sha256,expectedAbsent:true,expectedHead:io.destinationHead(),bytes:live.bytes,mime:rep.mime});
  }
  var read=io.readDestination(action.path);
  if(!read||read.bytes.length!==rep.bytes||io.digestBytes(read.bytes)!==rep.sha256)return record('DESTINATION_READBACK_PENDING',{path:action.path,privateReceipt:saved.receiptId});
  if(io.recordDestination)io.recordDestination({jid,key,source:live.source,rep,path:action.path,projectId:project.id,read,privateReceipt:saved.receiptId});
  var after=io.loadControl(),afterEvidence=io.evidence(live,after);
  if(!afterEvidence||!io.liveMatches(live.source,rep,afterEvidence))return record('HISTORICAL_VERSION_VERIFIED_SOURCE_CHANGED',{path:action.path,privateReceipt:saved.receiptId});
  if(C.revalidate(V,A,after,live.source,classification,rep,afterEvidence,grant.grant).status!=='CURRENT_GRANT_VERIFIED')return record('HISTORICAL_VERSION_VERIFIED_POLICY_CHANGED',{path:action.path,privateReceipt:saved.receiptId});
  // Revocation after a public write cannot unpublish the already committed bytes.
  // Record the event and stop further writes; owner-controlled remediation is separate.
  var receipt={key,version:live.source.version,sha256:rep.sha256,label:rep.label,path:action.path,projectId:project.id,privateReceipt:saved.receiptId,destinationReceipt:read.receiptId,authority:'SOURCE_ONLY'};
  if(!receipt.destinationReceipt)throw Error('destination receipt missing');
  record('DESTINATION_VERIFIED_INDEX_PENDING',receipt);
  if(trusted.conflict===true)io.recordDifference(receipt);
  io.refreshIndex(receipt);
  return record('REPRESENTATION_VERIFIED',receipt);
 });
}
return {execute};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=NovelV5Executor;
