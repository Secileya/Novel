/* Candidate private-receipt publication bridge. No deployed/cloud IO.
 * Runner holds ONE writer lock over queue/control/executor. Adapter code is
 * trusted runtime, never source/model input. No external AI calls or new project creation.
 */
var NovelV5Publication=(function(){
'use strict';
var hash=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x),id=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,160}$/.test(x);
function process(V,A,C,E,P,M,env,job){
 var w=job.metadata&&job.metadata.work,rev=w&&w.publicationRevision;
 if(job.scope!=='user'||!w||w.lane!=='publication'||w.status!=='LEASED'||typeof rev!=='string'||!rev)throw Error('publication lease required');
 function fence(){if(!env.leaseValid(job))throw Error('publication lease expired');}
 function hold(reason){return {status:'PUBLICATION_PENDING',reason,publicationRevision:rev,recheckAt:env.now()+21600000};}
 fence();
 var p=job.metadata.privateReceipts&&job.metadata.privateReceipts[w.privateKey];
 if(!p||p.sourceId!==job.id||p.version!==job.version||p.representation!=='raw'||p.mime!==job.metadata.mime||p.objectId!==w.privateReceipt||!id(p.objectId)||p.key!==w.privateKey||!hash(p.key)||!hash(p.sha256)||p.readbackVerified!==true||!Number.isSafeInteger(p.bytes)||p.bytes<0)return hold('PRIVATE_PROOF_INVALID');
 if(env.digestText(JSON.stringify(['drive',job.scope,job.id,job.version,p.sha256,'raw',p.mime]))!==p.key)return hold('PRIVATE_PROOF_KEY_MISMATCH');
 var cfg;try{cfg=P.config(env.currentConfig(),env.writerId);}catch(e){if(e&&e.v5Deferred)throw e;return hold('READ_POLICY_DISABLED_OR_INVALID');}var cfgKey=JSON.stringify(cfg);
 function inspect(){fence();var c;try{c=P.config(env.currentConfig(),env.writerId);}catch(e){if(e&&e.v5Deferred)throw e;return null;}if(JSON.stringify(c)!==cfgKey)return null;var a=P.inspect(env,c,job);if(a.reason||a.n!==p.bytes)return null;if(env.provenance){var status=env.provenance(a.m).status;if(['VERIFIED_REPLICA_NO_ECHO','KNOWN_DERIVED_REVIEW'].includes(status)||env.strictProvenance===true&&status!=='NO_RECEIPT')return null;}return a;}
 var before=inspect();if(!before)return hold('LIVE_READ_SCOPE_OR_SOURCE_UNVERIFIED');
 var obj;try{obj=env.readPrivate(p);}catch(e){if(e&&e.v5Deferred)throw e;if(/^PRIVATE_/.test(String(e&&e.message||'')))return hold('PRIVATE_OBJECT_RECHECK_REQUIRED');throw e;}fence();
 if(!obj||obj.objectId!==p.objectId||obj.key!==p.key||obj.mime!==p.mime||obj.ownerOnly!==true||obj.identityVerified!==true||!obj.bytes||obj.bytes.length!==p.bytes||env.digestBytes(obj.bytes)!==p.sha256)return hold('PRIVATE_RAW_READBACK_FAILED');
 var after=inspect();if(!after||after.fingerprint!==before.fingerprint)return hold('SOURCE_OR_ANCESTRY_CHANGED');
 var source={provider:'drive',scope:job.scope,id:job.id,version:job.version,name:after.m.name},rep={sha256:p.sha256,label:'raw',mime:p.mime,bytes:p.bytes},key=V.key(source),bytes=obj.bytes,raw=null;
 if(['text/plain','text/markdown','application/json'].includes(rep.mime)&&env.decodeText){var decoded=env.decodeText(bytes);if(typeof decoded==='string'&&env.digestText(decoded)===rep.sha256)raw=decoded;}
 function loadControl(){return C.readForSource(V,env.controlStore,source);}
 if(!loadControl())return hold('PRIVATE_CONTROL_NOT_INITIALIZED');
 function matches(x,st){return x&&x.key===key&&x.version===source.version&&x.sha256===rep.sha256&&x.label===rep.label&&x.mime===rep.mime&&x.registryRevision===st.registry.revision;}
 function evidence(live,st){
  if(!st||!st.registry||!st.policy)return null;
  var a=inspect();if(!a||a.fingerprint!==before.fingerprint)return null;
  var s=env.screen(source,rep,bytes,st);
  if(!matches(s,st)||s.policyRevision!==st.policy.revision||s.passed!==true||s.scope!=='creative'||s.privateData!==false||s.credentials!==false||s.thirdPartyOriginal!==false||s.derived!==false)return null;
  var t={key,version:source.version,digest:rep.sha256,label:rep.label,mime:rep.mime,scope:'creative',liveVerified:true,ancestryVerified:true,ancestors:a.ancestry.slice(),screening:{passed:true,sha256:rep.sha256,label:rep.label,mime:rep.mime}};
  var binding=C.lookup(V,st,source,rep),x=env.projectEvidence?env.projectEvidence(source,rep,st):null;
  if(binding.status==='VERSION_BOUND')t.boundProjectId=binding.boundProjectId;
  if(matches(x,st)&&x.ownerVerified===true){
   if(Array.isArray(x.folderBindings)){t.ancestorProjectIds=x.folderBindings.filter(b=>b&&a.ancestry.includes(b.folderId)).map(b=>b.projectId);t.ancestorVerified=true;}
   if(x.declaration&&x.declaration.authorVerified===true)t.declaration=x.declaration;
   if(x.kind)t.kind=x.kind;if(x.worldlineId)t.worldlineId=x.worldlineId;if(x.conflict===true)t.conflict=true;
  }
  var hints=raw===null?[]:M.local(st.registry,raw),ids=[t.boundProjectId].filter(Boolean).concat(t.ancestorProjectIds||[],V.hints(st.registry,source.name),hints);
  if(new Set(ids).size>1)return null;
  var candidate=env.cachedProposal&&env.cachedProposal(source,rep,st),v=raw!==null&&matches(candidate,st)?M.validate(st.registry,raw,candidate.proposal):null;
  live.proposal=null;if(v&&v.status==='CORROBORATED_PROPOSAL'){live.proposal=v.proposal;t.semanticCorroborated=true;}
  return t;
 }
 var live={source,rep,bytes,rawText:raw,proposal:null},last=null;
 function authorized(st,t){if(!st||!t)return null;var classification=V.classify(st.registry,source,t,live.proposal,raw),g=A.issue(V,st.registry,st.policy,source,classification,rep,t);return g.status==='GRANT_ISSUED'?{grant:g.grant,classification}:null;}
 function guard(){fence();var st=loadControl(),t=evidence(live,st),g=authorized(st,t);if(!last||!g||JSON.stringify(g.grant)!==JSON.stringify(last.grant)||JSON.stringify(g.classification)!==JSON.stringify(last.classification))throw Error('PUBLICATION_FENCE_CHANGED');return st;}
 var io={lock:fn=>{fence();return fn();},digestBytes:env.digestBytes,digestText:env.digestText,getJournal:k=>env.getJournal(k),putJournal:(k,v)=>{fence();env.putJournal(k,v);},
  stableRead:()=>{var a=inspect();if(!a||a.fingerprint!==before.fingerprint)throw Error('source changed');return live;},
  preservePrivate:()=>{fence();return {sha256:p.sha256,receiptId:p.objectId,readbackVerified:true};},loadControl,
  evidence:(l,st)=>{var t=evidence(l,st),g=authorized(st,t);if(!last&&g)last=g;return t;},
  liveMatches:(s,r,t)=>!!t&&t.liveVerified===true&&t.key===key&&t.version===source.version&&t.digest===rep.sha256,
  destination:path=>env.destination(path),destinationHead:()=>env.destinationHead(),createOnly:x=>{guard();env.createOnly(x,guard);},readDestination:path=>env.readDestination(path),
  recordDifference:r=>{guard();env.recordDifference(r);},refreshIndex:r=>{guard();env.refreshIndex(r);}};
 if(env.recordDestination)io.recordDestination=r=>env.recordDestination(r,after.m);
 var result=E.execute(V,A,C,io,{source,rep});
 if(result.status!=='REPRESENTATION_VERIFIED')return hold(result.reason||result.status);
 var st=guard(),old=C.lookup(V,st,source,rep);
 if(result.privateReceipt!==p.objectId||result.sha256!==p.sha256||result.version!==source.version||result.key!==key||!result.destinationReceipt||!result.jid||result.authority!=='SOURCE_ONLY')throw Error('publication executor receipt mismatch');
 var proof={key,version:source.version,sourceSha256:p.sha256,destinationSha256:p.sha256,sourceReadback:true,destinationReadback:true,liveVersionVerified:true,receiptId:result.jid,representation:'raw',projectId:result.projectId,destination:result.path};
 if(old.status==='VERSION_BOUND'){if(old.boundProjectId!==result.projectId)throw Error('binding project changed');}
 else C.bind(V,env.controlStore,st.revision,source,proof);
 fence();return {status:'REPRESENTATION_VERIFIED',proof:Object.assign({},proof,{sourceId:job.id,readbackVerified:true,privateSourceVerified:true,privateReceipt:p.objectId})};
}
return {process};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=NovelV5Publication;
