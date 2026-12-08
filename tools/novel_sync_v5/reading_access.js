/* Stable project-ID reader lookup and independent edited-derivative salvage.
 * Neither grants publication nor promotes derivative edits to source/Canon.
 * The reader returns verified immutable index links, not a mutable web alias. */
var NovelV5ReadingAccess=(function(){
'use strict';
var id=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,160}$/.test(x),hash=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),pid=x=>typeof x==='string'&&/^p[0-9]{5,}$/.test(x);
function resolve(S,R,env,project,view,rows){
 if(!env.held()||!env.approved()||!pid(project.id)||!view.folderId||view.projectId!==project.id)return {status:'READING_ENTRANCE_PENDING'};
 function dig(v){return env.digestText(S.canonical(v));}
 var sig=dig([R.REV,project.id,view.folderId,view.entries]),latest=rows[dig([R.REV,'latest-index',project.id])];
 if(!latest||latest.signature!==sig||latest.authority!=='DERIVED_ONLY'||latest.projectId!==project.id)return {status:'READING_ENTRANCE_PENDING'};
 var ix=rows[latest.indexKey],outputs={};
 if(!ix||ix.type!=='index'||ix.sourceId!==sig||ix.projectId!==project.id||ix.key!==latest.indexKey||ix.objectId!==latest.indexId||ix.authority!=='DERIVED_ONLY'||ix.readbackVerified!==true||!id(ix.objectId)||!id(ix.folderId)||!hash(ix.sha256)||!Number.isSafeInteger(ix.bytes))throw Error('READING_ENTRANCE_POINTER');
 for(var r of view.entries){
  var k=dig([R.REV,'edition',r.identity,r.sha256,r.sourceName,r.kind,r.objectId]),o=rows[k];
  if(o&&o.type==='edition'){
   if(o.projectId!==project.id||o.sourceId!==r.identity||o.key!==k||o.authority!=='DERIVED_ONLY'||o.readbackVerified!==true||!id(o.objectId))throw Error('READING_ENTRANCE_EDITION');
   outputs[r.identity]=o;
  }
 }
 var expected=dig([R.REV,'index',sig,Object.keys(outputs).sort().map(k=>[k,outputs[k].key])]);
 if(expected!==ix.key)return {status:'READING_ENTRANCE_PENDING'};
 env.verifyFolder(project,view,ix.folderId);
 var b=env.read(ix),p=env.provenance(ix.objectId);
 if(!b||b.objectId!==ix.objectId||b.parentId!==ix.folderId||b.key!==ix.key||b.version!==ix.version||b.mime!=='text/html'||b.ownerOnly!==true||b.identityVerified!==true||!b.bytes||b.bytes.length!==ix.bytes||env.digestBytes(b.bytes)!==ix.sha256||env.digestBytes(env.encode(R.index(project,view,outputs)))!==ix.sha256||!p||p.status!=='VERIFIED_REPLICA_NO_ECHO'||!p.receipt||p.receipt.kind!=='DERIVED_OUTPUT'||p.receipt.sourceId!==sig||p.receipt.destination.id!==ix.objectId||p.receipt.destination.sha256!==ix.sha256)throw Error('READING_ENTRANCE_READBACK');
 if(!env.approved()||!env.unchanged())throw Error('READING_ENTRANCE_CHANGED');
 return {status:'READING_ENTRANCE_INDEX_VERIFIED',projectId:project.id,title:project.title,indexUrl:'https://drive.google.com/open?id='+ix.objectId,archiveFolderUrl:'https://drive.google.com/drive/folders/'+view.folderId,entries:view.entries.length,editions:Object.keys(outputs).length,sourceFreshness:'LAST_VERIFIED_ARCHIVE_ONLY',overall:'PARTIAL'};
}
function editConfig(c,w){if(!c||c.enabled!==true||c.ownerApproved!==true||c.mode!=='PRIVATE_EDITED_DERIVATIVE_ONLY'||c.writerId!==w||!id(w)||!id(c.controlFolderId)||!id(c.objectId)||!pid(c.projectId)||!Number.isSafeInteger(c.revision)||c.revision<1||!Number.isSafeInteger(c.maxBytes)||c.maxBytes<1||c.maxBytes>4*1048576)throw Error('EDITED_DERIVATIVE_SCOPE');return c;}
function preserveEdit(S,env,c,r){
 editConfig(c,env.writerId);
 if(!env.held()||!env.approved()||!r||r.objectId!==c.objectId||r.projectId!==c.projectId||r.authority!=='DERIVED_ONLY'||!['index','edition'].includes(r.type)||r.readbackVerified!==true||!hash(r.key)||!hash(r.sha256)||!id(r.folderId)||r.folderId===c.controlFolderId)throw Error('EDITED_DERIVATIVE_RECEIPT_REQUIRED');
 function inspect(){
  if(!env.held()||!env.approved())throw Error('EDITED_DERIVATIVE_REVOKED');
  env.verifyFolder(r);var m=env.meta(r.objectId),p=env.provenance(m);
  if(!m||m.id!==r.objectId||m.mimeType!=='text/html'||m.ownedByMe!==true||m.shared!==false||m.trashed!==false||m.driveId||m.shortcutDetails||!Array.isArray(m.parents)||m.parents.length!==1||m.parents[0]!==r.folderId||!m.appProperties||m.appProperties.v5PrivateRawKey!==r.key||m.appProperties.novelV5Writer!==c.writerId||!hash(m.sha256Checksum)||!['number','string'].includes(typeof m.size)||!Number.isSafeInteger(Number(m.size))||Number(m.size)<0||Number(m.size)>c.maxBytes||!/^[0-9]+$/.test(String(m.version))||!p||!p.receipt||p.receipt.kind!=='DERIVED_OUTPUT'||p.receipt.projectId!==r.projectId||p.receipt.transferReceipt!==r.key||p.receipt.destination.id!==r.objectId||p.receipt.destination.sha256!==r.sha256||p.receipt.destination.version!==r.version)throw Error('EDITED_DERIVATIVE_IDENTITY');
  return {objectId:m.id,key:r.key,mime:m.mimeType,sha256:m.sha256Checksum,bytes:Number(m.size),version:String(m.version),parentId:r.folderId};
 }
 var now=inspect();
 if(now.sha256===r.sha256)return {status:'EDITED_DERIVATIVE_NO_BYTE_CHANGE',overall:'PARTIAL'};
 if(now.version===r.version)throw Error('EDITED_DERIVATIVE_VERSION_CONFLICT');
 var key=env.digestText(S.canonical(['edited-derivative-v1',c.projectId,r.key,now.objectId,now.version,now.sha256]));
 if(!hash(key))throw Error('EDITED_DERIVATIVE_KEY');
 var prior=env.get(key);
 if(prior){if(prior.key!==key||prior.authority!=='DERIVED_EDIT_REVIEW_ONLY'||S.canonical(prior.observed)!==S.canonical(now)||prior.originalKey!==r.key||prior.originalSha256!==r.sha256||!env.verifySaved(prior.saved))throw Error('EDITED_DERIVATIVE_SAVED_REVIEW');return {status:'EDITED_DERIVATIVE_ALREADY_PRESERVED',overall:'PARTIAL'};}
 function guard(){if(S.canonical(inspect())!==S.canonical(now))throw Error('EDITED_DERIVATIVE_CHANGED');}
 guard();var read=env.read(now);
 if(!read||read.objectId!==now.objectId||read.key!==now.key||read.mime!==now.mime||read.parentId!==now.parentId||read.version!==now.version||read.ownerOnly!==true||read.identityVerified!==true||!read.bytes||read.bytes.length!==now.bytes||env.digestBytes(read.bytes)!==now.sha256)throw Error('EDITED_DERIVATIVE_READBACK');
 guard();var saved=env.preserve(key,read.bytes,{key,mime:now.mime,sha256:now.sha256,bytes:now.bytes},guard);
 if(!saved||saved.key!==key||saved.objectId===now.objectId||saved.parentId!==c.controlFolderId||saved.sha256!==now.sha256||saved.bytes!==now.bytes||saved.mime!==now.mime||saved.ownerOnly!==true||saved.readbackVerified!==true||!id(saved.objectId)||typeof saved.destinationVersion!=='string')throw Error('EDITED_DERIVATIVE_PRESERVE_FAILED');
 // Preserve historical evidence even if source changes after the write. No
 // changes to reading pointers or source provenance. A review is not a grant.
 var receipt={jid:key,status:'EDITED_DERIVATIVE_PRESERVED',key,projectId:r.projectId,originalKey:r.key,originalSha256:r.sha256,observed:now,saved,authority:'DERIVED_EDIT_REVIEW_ONLY'};
 env.put(key,receipt);if(S.canonical(env.get(key))!==S.canonical(receipt))throw Error('EDITED_DERIVATIVE_RECEIPT_READBACK');
 return {status:receipt.status,overall:'PARTIAL'};
}
return {resolve,editConfig,preserveEdit};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=NovelV5ReadingAccess;
