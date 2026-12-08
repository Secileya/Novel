/* Main-branch candidate, exact attested path only. Uses GitHub Contents PUT
 * without update SHA (create-only) rather than exposing loose public blobs.
 * No force push, delete, overwrite, branch creation or Canon path. */
var NovelV5ForwardGit=(function(){
'use strict';
var h40=x=>typeof x==='string'&&/^[a-f0-9]{40}$/.test(x),h64=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
function build(env,approval){
 if(!approval||!h64(approval.sha256)||!h64(approval.pathSha256)||!Number.isSafeInteger(approval.bytes)||approval.bytes<1||approval.bytes>1048576||!['text/plain','text/markdown','application/json'].includes(approval.mime)||typeof approval.projectPath!=='string'||!approval.projectPath.startsWith('小說/')||approval.projectPath.split('/').length!==2||!approval.sourceId||!/^[A-Za-z0-9_-]{1,160}$/.test(approval.sourceId))throw Error('FORWARD_DESTINATION_APPROVAL');
 var prefix=approval.projectPath+'/來源原件/drive/user/'+approval.sourceId+'/'+approval.sha256+'/raw/';
 function check(p){if(!env.held()||typeof p!=='string'||!p.startsWith(prefix)||p.slice(prefix.length).length<1||p.slice(prefix.length).includes('/')||/[\\\u0000-\u001f\u007f]/.test(p)||p.split('/').some(s=>!s||s==='.'||s==='..')||env.digestText(p)!==approval.pathSha256)throw Error('FORWARD_PATH_NOT_APPROVED');}
 function head(){if(!env.held())throw Error('FORWARD_LOCK_REQUIRED');var h=env.provider.head();if(!h40(h))throw Error('FORWARD_HEAD_INVALID');return h;}
 function read(p){
  check(p);var commit=head(),entry=env.provider.locate(commit,p);if(!entry)return null;
  if(entry.type!=='blob'||entry.mode!=='100644'||!h40(entry.blob)||!Number.isSafeInteger(entry.bytes)||entry.bytes<0||entry.bytes>1048576)throw Error('FORWARD_DESTINATION_NOT_REGULAR_RAW');
  var b=env.provider.raw(entry),sha=env.digestBytes(b);if(b.length!==entry.bytes||env.gitSha(b)!==entry.blob||!h64(sha))throw Error('FORWARD_GIT_READBACK');
  return {bytes:b,sha256:sha,receiptId:'git:'+entry.blob,blob:entry.blob,commit,mode:entry.mode,path:p};
 }
 function createOnly(x,guard){
  check(x.path);
  if(typeof guard!=='function'||x.expectedAbsent!==true||!h40(x.expectedHead)||x.sha256!==approval.sha256||x.mime!==approval.mime||!x.bytes||x.bytes.length!==approval.bytes||env.digestBytes(x.bytes)!==approval.sha256)throw Error('FORWARD_BYTES_NOT_APPROVED');
  if(head()!==x.expectedHead||read(x.path))throw Error('FORWARD_DESTINATION_CHANGED');
  if(env.reserveReadback)env.reserveReadback();
  guard();check(x.path);if(head()!==x.expectedHead)throw Error('FORWARD_HEAD_CHANGED');
  // Contents API requires sha when updating; deliberately omit it. A concurrent
  // unrelated commit may be accepted, but a concurrent existing file must not be
  // overwritten. The provider's actual create-only behavior requires live tests.
  var r=env.gh('/contents/'+x.path.split('/').map(encodeURIComponent).join('/'),'put',{message:'V5 preserve approved source original',content:env.base64(x.bytes),branch:'main'});
  if(!r||!r.content||r.content.path!==x.path||r.content.sha!==env.gitSha(x.bytes)||!r.commit||!h40(r.commit.sha))throw Error('FORWARD_WRITE_RESPONSE_UNVERIFIED');
  var actual=read(x.path);
  if(!actual||actual.sha256!==approval.sha256||actual.bytes.length!==approval.bytes||actual.blob!==r.content.sha)throw Error('FORWARD_DESTINATION_READBACK_FAILED');
  return actual;
 }
 return {head,read,createOnly};
}
return {build};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=NovelV5ForwardGit;
