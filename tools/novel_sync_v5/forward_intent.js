/* Durable forward intent: record the approved public destination and source
 * lineage BEFORE provider upload. Recovery only reads already-public bytes.
 * A missing destination after an ambiguous request stays unresolved. */
var NovelV5ForwardIntent=(function(){
'use strict';
var hash=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),hex40=x=>typeof x==='string'&&/^[a-f0-9]{40}$/.test(x);
function build(S,env){
 function locked(){if(!env.held())throw Error('FORWARD_INTENT_LOCK_REQUIRED');}
 function key(w){return env.digestText(S.canonical(['forward-intent-v1',w.approval.pathSha256,w.source.id,w.source.version,w.source.sha256]));}
 function pointer(jid){return {jid,checksum:env.digestText(S.canonical(['forward-pending-v1',jid]))};}
 function pending(){locked();var p=env.pendingGet();if(!p)return null;if(!hash(p.jid)||S.canonical(p)!==S.canonical(pointer(p.jid)))throw Error('FORWARD_PENDING_POINTER_INVALID');var j=env.getJournal(p.jid);if(!j||j.jid!==p.jid||!['FORWARD_WRITE_INTENT','FORWARD_READBACK_VERIFIED'].includes(j.status)||key(j.witness)!==p.jid)throw Error('FORWARD_PENDING_JOURNAL_INVALID');return j;}
 function save(j){env.putJournal(j.jid,j);if(S.canonical(env.getJournal(j.jid))!==S.canonical(j))throw Error('FORWARD_INTENT_READBACK');}
 function set(p){env.pendingSet(p);if(S.canonical(env.pendingGet())!==S.canonical(p))throw Error('FORWARD_PENDING_POINTER_READBACK');}
 function begin(w,guard){
  locked();if(!w||!w.approval||!w.source||w.source.provider!=='drive'||w.source.scope!=='user'||w.source.ownerOnly!==true||w.source.readbackVerified!==true||w.source.sha256!==w.approval.sha256||w.source.bytes!==w.approval.bytes||w.source.id!==w.approval.sourceId||w.source.version!==w.approval.version||w.source.mime!==w.approval.mime||typeof w.path!=='string'||env.digestText(w.path)!==w.approval.pathSha256||!hash(w.approval.sha256)||typeof guard!=='function')throw Error('FORWARD_INTENT_WITNESS');
  guard();var jid=key(w),p=pending();if(p&&p.jid!==jid)throw Error('FORWARD_PENDING_RECOVERY_REQUIRED');
  var old=env.getJournal(jid);if(old&&S.canonical(old.witness)!==S.canonical(w))throw Error('FORWARD_INTENT_COLLISION');
  if(old&&old.status==='FORWARD_READBACK_VERIFIED')return old;
  var j=old||{jid,status:'FORWARD_WRITE_INTENT',witness:w};if(!old)save(j);
  set(pointer(jid));return j;
 }
 function complete(j,actual){
  locked();var stored=j&&env.getJournal(j.jid);if(!stored||S.canonical(stored)!==S.canonical(j)||key(j.witness)!==j.jid)throw Error('FORWARD_INTENT_NOT_DURABLE');var w=j.witness,a=w.approval;
  if(!actual||actual.path!==w.path||actual.sha256!==a.sha256||!actual.bytes||actual.bytes.length!==a.bytes||env.digestBytes(actual.bytes)!==a.sha256||!hex40(actual.blob)||!hex40(actual.commit)||actual.mode!=='100644'||env.gitSha(actual.bytes)!==actual.blob)throw Error('FORWARD_INTENT_DESTINATION_UNVERIFIED');
  // Historical lineage is preserved even if owner authorization/source changes
  // after the already-completed write. No current index or grant is produced.
  var dest={provider:'github',repository:'Secileya/Novel',branch:'main',path:w.path,commit:actual.commit,blob:actual.blob,mode:actual.mode,sha256:a.sha256,bytes:a.bytes,readbackVerified:true};
  env.recordReplica({authority:'SOURCE_ONLY',transferReceipt:j.jid,source:w.source,destination:dest});
  var done=j.status==='FORWARD_READBACK_VERIFIED'?j:Object.assign({},j,{status:'FORWARD_READBACK_VERIFIED',destination:dest});if(j.status!=='FORWARD_READBACK_VERIFIED')save(done);
  var p=pending();if(p&&p.jid===j.jid)set(null);
  return done;
 }
 function recover(){
  var p=pending();if(!p)return {status:'FORWARD_NO_PENDING_INTENT'};
  var actual=env.readPublic(p.witness.approval,p.witness.path);
  if(!actual)return {status:'FORWARD_PENDING_DESTINATION_NOT_OBSERVED'};
  complete(p,actual);return {status:'FORWARD_HISTORICAL_RECEIPT_RECOVERED'};
 }
 return {pending,begin,complete,recover,get:w=>env.getJournal(key(w))};
}
return {build};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=NovelV5ForwardIntent;
