/* Durable binary create intent. One preallocated Drive id per content key.
 * Caller holds single writer lock. Never replace, delete or reallocate an
 * existing intent. On uncertain create result retry only the same id.
 */
var NovelV5RawIntent=(function(){
'use strict';
var hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),id=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,160}$/.test(x);
function create(S,env,folder,writer){
 if(!id(folder)||!id(writer))throw Error('RAW_INTENT_SCOPE');
 function held(){if(!env.held())throw Error('RAW_INTENT_LOCK_REQUIRED');}
 function preserve(key,bytes,p,guard){
  held();
  if(!hex(key)||!p||p.key!==key||!hex(p.sha256)||!Number.isSafeInteger(p.bytes)||p.bytes<0||!bytes||bytes.length!==p.bytes||env.digestBytes(bytes)!==p.sha256||typeof p.mime!=='string'||p.mime.startsWith('application/vnd.google-apps.')||typeof guard!=='function')throw Error('RAW_INTENT_INPUT');
  var jid=env.digestText(S.canonical(['drive-raw-intent-v1',writer,folder,key]));
  if(!hex(jid))throw Error('RAW_INTENT_DIGEST');
  var binding={key,sha256:p.sha256,bytes:p.bytes,mime:p.mime,folder,writer},j=env.getJournal(jid);
  function check(){held();guard();env.checkFolder();}
  function verify(x){if(!x||x.jid!==jid||!id(x.objectId)||!['CREATE_INTENT','RAW_VERIFIED'].includes(x.status)||S.canonical(x.binding)!==S.canonical(binding))throw Error('RAW_INTENT_CONFLICT');}
  function save(x){held();env.putJournal(jid,x);var after=env.getJournal(jid);verify(after);if(S.canonical(after)!==S.canonical(x))throw Error('RAW_INTENT_READBACK');}
  if(!j){
   check();
   // Only for adoption of previously created objects. New uploads no longer
   // depend on a list result to recover after an ambiguous create.
   var matches=env.findLegacy(key);
   if(!matches||matches.length>1||!Array.isArray(matches)||matches.some(x=>!id(x)))throw Error('RAW_INTENT_LEGACY_AMBIGUOUS');
   var objectId=matches.length===1?matches[0]:env.allocate();
   if(!id(objectId))throw Error('RAW_INTENT_ID_INVALID');
   j={jid,status:'CREATE_INTENT',binding,objectId,adopted:matches.length===1};save(j);
  }else verify(j);
  check();
  var existing=env.findById(j.objectId);
  if(!existing){
   if(j.adopted||j.status==='RAW_VERIFIED')throw Error('RAW_INTENT_OBJECT_MISSING');
   check();
   try{var created=env.createAt(j.objectId,bytes,p);if(!created||created.id!==j.objectId)throw Error('RAW_INTENT_PROVIDER_ID_MISMATCH');}
   catch(e){if(e&&e.v5Deferred)throw e;if(!env.isConflict(e))throw e;}
   // Even after 409, use the same id and require positive exact readback.
  }
  var read=env.readPrivate(Object.assign({},p,{objectId:j.objectId}));
  if(!read||read.objectId!==j.objectId||read.key!==key||read.mime!==p.mime||read.ownerOnly!==true||read.identityVerified!==true||read.parentId!==folder||typeof read.version!=='string'||!read.version||!read.bytes||read.bytes.length!==p.bytes||env.digestBytes(read.bytes)!==p.sha256)throw Error('RAW_INTENT_DESTINATION_UNVERIFIED');
  if(j.status==='RAW_VERIFIED'&&j.destinationVersion!==read.version)throw Error('RAW_INTENT_DESTINATION_CHANGED');
  var done=Object.assign({},j,{status:'RAW_VERIFIED',destinationVersion:read.version});
  save(done);
  return Object.assign({},p,{objectId:j.objectId,destinationVersion:read.version,parentId:folder,readbackVerified:true,ownerOnly:true});
 }
 return {preserve};
}
return {create};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=NovelV5RawIntent;
