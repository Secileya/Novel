/* Owner-authorized private raw preservation lane. No publication, model calls,
 * native export, shortcut dereference or source mutation. Metadata discovery is
 * not consent to read file contents. All I/O must run under one writer lock.
 */
var NovelV5Source=(function(){
'use strict';
var id=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,160}$/.test(x),hash=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
var folder='application/vnd.google-apps.folder',shortcut='application/vnd.google-apps.shortcut';
function config(c,writer){
 if(!c||c.enabled!==true||c.mode!=='PRIVATE_RAW_ONLY'||c.writerId!==writer||!id(c.folderId)||!Array.isArray(c.controlIds)||!c.controlIds.includes(c.folderId)||c.controlIds.some(x=>!id(x))||!Number.isSafeInteger(c.revision)||c.revision<1||!Array.isArray(c.rules)||c.rules.length>200)throw Error('explicit private content scope required');
 var seen=new Set();
 c.rules.forEach(r=>{if(!r||!id(r.id)||seen.has(r.id)||!['allow','deny'].includes(r.effect)||Number(!!r.sourceId)+Number(!!r.folderId)!==1||!id(r.sourceId||r.folderId))throw Error('invalid read rule');seen.add(r.id);
 if(r.effect==='allow'&&(r.ownerApproved!==true||!Array.isArray(r.mimes)||!r.mimes.length||r.mimes.some(x=>typeof x!=='string')||!Number.isSafeInteger(r.maxBytes)||r.maxBytes<1||r.maxBytes>20*1024*1024))throw Error('bounded owner read consent required');if(r.allowedSha256!==undefined&&(r.effect!=='allow'||!r.sourceId||!Array.isArray(r.allowedSha256)||!r.allowedSha256.length||r.allowedSha256.length>16||r.allowedSha256.some(x=>!hash(x))||new Set(r.allowedSha256).size!==r.allowedSha256.length))throw Error('exact source digest scope invalid');});
 return c;
}
function size(m){if(typeof m.size!=='string'&&typeof m.size!=='number')return null;var n=Number(m.size);return Number.isSafeInteger(n)&&n>=0?n:null;}
function version(m){if(typeof m.version==='number'&&!Number.isSafeInteger(m.version))throw Error('unsafe version');if(typeof m.version!=='string'&&typeof m.version!=='number')throw Error('missing version');return String(m.version);}
function parents(m){if(!Array.isArray(m.parents)||m.parents.some(x=>!id(x)))throw Error('unverified parents');return m.parents.slice().sort();}
function meta(m){return JSON.stringify([m.id,version(m),m.name,m.mimeType,parents(m),m.driveId||null,m.modifiedTime||null,size(m),m.trashed===true,m.ownedByMe===true,m.shared===true,m.capabilities&&m.capabilities.canDownload===true]);}
function chain(env,c,m){
 var root=env.rootId(),nodes=[],seen=new Set([m.id]),cur=m;
 if(!id(root))throw Error('root missing');
 for(var i=0;i<64;i++){
  var pp=parents(cur);if(pp.length!==1)throw Error('unresolved or multi-parent ancestry');
  var p=pp[0];if(seen.has(p))throw Error('ancestry cycle');seen.add(p);
  var v=env.meta(p);if(!v||v.id!==p||v.mimeType!==folder||v.trashed||v.driveId||v.ownedByMe!==true)throw Error('unverified ancestor');
  nodes.push(v);
  if(p===root){if(parents(v).length!==0)throw Error('root mismatch');return nodes;}
  cur=v;
 }
 throw Error('ancestor depth exceeded');
}
function inspect(env,c,job){
 var m=env.meta(job.id);if(!m||m.id!==job.id||m.trashed||version(m)!==job.version||m.name!==job.metadata.name||m.mimeType!==job.metadata.mime||JSON.stringify(parents(m))!==JSON.stringify(job.metadata.parents.slice().sort())||(m.driveId||null)!==(job.metadata.driveId||null))return {reason:'SOURCE_VERSION_OR_METADATA_CHANGED',retry:true};
 if(c.controlIds.includes(m.id))return {reason:'CONTROL_SUBTREE'};
 if(m.mimeType===shortcut||m.shortcutDetails)return {reason:'SHORTCUT_TARGET_PENDING'};
 if(m.ownedByMe!==true||m.shared!==false||m.driveId)return {reason:'OWNERSHIP_OR_SHARING_PENDING'};
 var nodes;try{nodes=chain(env,c,m);}catch(e){if(e&&e.v5Deferred)throw e;return {reason:'ANCESTRY_UNRESOLVED'};}
 var ids=nodes.map(x=>x.id);
 if(ids.some(x=>c.controlIds.includes(x)))return {reason:'CONTROL_SUBTREE'};
 var match=r=>r.sourceId===m.id||r.folderId&&ids.includes(r.folderId);
 if(c.rules.some(r=>r.effect==='deny'&&match(r)))return {reason:'READ_SCOPE_DENIED'};
 if(nodes.some(x=>x.shared!==false))return {reason:'ANCESTOR_SHARING_PENDING'};
 if(m.mimeType.startsWith('application/vnd.google-apps.'))return {reason:'NATIVE_BUNDLE_REQUIRED'};
 var n=size(m);
 if(n===null||n>20*1024*1024)return {reason:'SIZE_OR_LARGE_TRANSPORT_PENDING'};
 var rules=c.rules.filter(r=>r.effect==='allow'&&match(r)&&r.mimes.includes(m.mimeType)&&n<=r.maxBytes);
 if(rules.length!==1||!m.capabilities||m.capabilities.canDownload!==true)return {reason:'PRIVATE_READ_NOT_APPROVED'};
 if(rules[0].allowedSha256&&!rules[0].allowedSha256.includes(m.sha256Checksum))return {reason:'SOURCE_DIGEST_NOT_APPROVED'};
 return {m,n,rule:rules[0].id,allowedSha256:rules[0].allowedSha256||null,ancestry:ids,fingerprint:JSON.stringify([meta(m),nodes.map(meta),c.revision,rules[0].id,m.sha256Checksum||null])};
}
function process(env,c,job){
 function hold(reason){return {status:'METADATA_PENDING',reason,policyRevision:c.revision,recheckAt:env.now()+21600000};}
 function retry(reason){return {status:'RETRY',reason,retryAt:env.now()+60000};}
 function fence(){if(!env.leaseValid(job))throw Error('source worker lease expired');}
 fence();
 if(job.scope!=='user')return hold('UNSUPPORTED_SCOPE');
 if(JSON.stringify(env.currentConfig())!==JSON.stringify(c))return retry('READ_POLICY_CHANGED');
 var a=inspect(env,c,job);if(a.reason)return a.retry?retry(a.reason):hold(a.reason);
 if(JSON.stringify(env.currentConfig())!==JSON.stringify(c))return retry('READ_POLICY_CHANGED');
 fence();
 if(env.provenance){var prov=env.provenance(a.m).status;if(prov==='VERIFIED_REPLICA_NO_ECHO')return hold(prov);if(prov==='KNOWN_DERIVED_REVIEW')return hold('EDITED_DERIVATIVE_REVIEW_REQUIRED');}
 var bytes=env.readRaw(a.m);
 if(!bytes||bytes.length!==a.n) return retry('RAW_LENGTH_CHANGED');
 var digest=env.digestBytes(bytes);if(!hash(digest))throw Error('invalid raw digest');if(a.allowedSha256&&(!a.allowedSha256.includes(digest)||digest!==a.m.sha256Checksum))return hold('SOURCE_DIGEST_READBACK_MISMATCH');
 fence();
 var latest=env.currentConfig();if(JSON.stringify(latest)!==JSON.stringify(c))return retry('READ_POLICY_CHANGED');
 var after=inspect(env,c,job);if(after.reason||after.fingerprint!==a.fingerprint)return retry('SOURCE_OR_ANCESTRY_CHANGED');
 var key=env.digestText(JSON.stringify(['drive',job.scope,job.id,job.version,digest,'raw',a.m.mimeType]));
 if(!hash(key))throw Error('invalid private object key');
 fence();
 function writeGuard(){fence();if(JSON.stringify(env.currentConfig())!==JSON.stringify(c))throw Error('PRIVATE_READ_SCOPE_CHANGED');var x=inspect(env,c,job);if(x.reason||x.fingerprint!==a.fingerprint)throw Error('PRIVATE_SOURCE_CHANGED_BEFORE_WRITE');}
 var receipt=env.preserve(key,bytes,a.m.mimeType,writeGuard);
 if(!receipt||receipt.sha256!==digest||receipt.bytes!==bytes.length||receipt.readbackVerified!==true||!id(receipt.objectId))throw Error('private raw readback failed');
 fence();
 var final=inspect(env,c,job);
 var changed=!!final.reason||final.fingerprint!==a.fingerprint||JSON.stringify(env.currentConfig())!==JSON.stringify(c);
 // Retain the verified historical bytes even when a concurrent source move
 // occurs. Never promote a stale version into the current public index.
 return {status:'PRIVATE_PENDING',reason:changed?'HISTORICAL_PRIVATE_SOURCE_CHANGED':'PRIVATE_RAW_VERIFIED_PUBLICATION_PENDING',privateReceipt:receipt.objectId,privateProof:{key,sourceId:job.id,version:job.version,sha256:digest,bytes:bytes.length,mime:a.m.mimeType,representation:'raw',objectId:receipt.objectId,readbackVerified:true,liveVersionVerified:!changed,policyRevision:c.revision,ruleId:a.rule}};
}
return {config,inspect,process};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=NovelV5Source;
