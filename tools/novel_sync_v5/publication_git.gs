/* B publication fixture Git adapter. Exact built-in synthetic bytes only.
 * No production branch, project or arbitrary content is allowed.
 * The actual Apps Script adapter uses the verified V3 Git primitives.
 */
var NovelV5PublicationGit=(function(){
'use strict';
var h40=x=>typeof x==='string'&&/^[0-9a-f]{40}$/.test(x),h64=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x),id=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,160}$/.test(x);
var name='novel-v5-publication-fixture.txt',root='小說/V5_合成驗收',text='NOVEL_V5_SYNTHETIC_PUBLICATION_FIXTURE_V1\r\n';
function payload(){return Array.from(text,c=>c.charCodeAt(0));}
function config(c,writer,repo){
 if(!c||c.enabled!==true||c.syntheticPublicationApproved!==true||c.writerId!==writer||!id(writer)||repo!=='Secileya/Novel'||!/^validation\/novel-v5-publication-[0-9]{8}$/.test(c.branch)||!id(c.sourceId)||!id(c.folderId)||!id(c.sourceFolderId)||c.folderId===c.sourceFolderId||c.sourceId===c.folderId||c.sourceId===c.sourceFolderId||!Number.isSafeInteger(c.revision)||c.revision<1)throw Error('PUBLICATION_FIXTURE_CONFIG_REQUIRED');
 return c;
}
function create(env,c,writer,repo){
 config(c,writer,repo);
 var bytes=payload(),sha=env.digestBytes(bytes);
 if(!h64(sha))throw Error('fixture digest invalid');
 var path=root+'/來源原件/drive/user/'+c.sourceId+'/'+sha+'/raw/'+name;
 var ref=c.branch.split('/').map(encodeURIComponent).join('/'),snaps=new Map();
 function check(){if(!env.held())throw Error('PUBLICATION_GIT_LOCK_REQUIRED');}
 function pathCheck(p){check();if(p!==path)throw Error('PUBLICATION_FIXTURE_PATH_DENIED');}
 function exact(b){return !!b&&b.length===bytes.length&&bytes.every((x,i)=>x===((b[i]+256)%256));}
 function head(){check();var r=env.gh('/git/ref/heads/'+ref);if(!r||!r.object||!h40(r.object.sha)||r.object.type!=='commit')throw Error('invalid fixture branch head');return r.object.sha;}
 function snapshot(commit){
  if(!h40(commit))throw Error('invalid commit');
  if(snaps.has(commit))return snaps.get(commit);
  var cmt=env.gh('/git/commits/'+commit);
  if(!cmt||cmt.sha!==commit||!cmt.tree||!h40(cmt.tree.sha))throw Error('invalid pinned commit');
  var t=env.gh('/git/trees/'+cmt.tree.sha+'?recursive=1');
  if(!t||t.sha!==cmt.tree.sha||t.truncated!==false||!Array.isArray(t.tree))throw Error('incomplete fixture tree');
  var files=new Map();t.tree.forEach(f=>{if(!f||typeof f.path!=='string'||files.has(f.path))throw Error('invalid tree entry');files.set(f.path,f);});
  var s={head:commit,tree:cmt.tree.sha,files};if(snaps.size>=4)snaps.delete(snaps.keys().next().value);snaps.set(commit,s);return s;
 }
 function ancestors(s){
  var parts=path.split('/');
  for(var i=1;i<parts.length;i++){var p=parts.slice(0,i).join('/'),f=s.files.get(p);if(f&&(f.type!=='tree'||f.mode!=='040000'))throw Error('FIXTURE_PARENT_NOT_DIRECTORY');}
 }
 function read(p){
  pathCheck(p);var s=snapshot(head());ancestors(s);var f=s.files.get(path);if(!f)return null;
  if(f.type!=='blob'||f.mode!=='100644'||!h40(f.sha))throw Error('invalid destination blob');
  var body=env.gitBytes(f.sha);
  if(env.gitSha(body)!==f.sha)throw Error('Git blob hash mismatch');
  return {bytes:body,sha256:env.digestBytes(body),receiptId:'git:'+f.sha,blob:f.sha};
 }
 function write(x,guard){
  pathCheck(x.path);
  if(typeof guard!=='function'||!x.expectedAbsent||!h40(x.expectedHead)||x.mime!=='text/plain'||x.sha256!==sha||!exact(x.bytes)||env.digestBytes(x.bytes)!==sha)throw Error('SYNTHETIC_FIXTURE_BYTES_REQUIRED');
  if(head()!==x.expectedHead)throw Error('branch CAS mismatch');
  var s=snapshot(x.expectedHead);ancestors(s);if(s.files.has(path))throw Error('immutable destination exists');
  // A public blob can become reachable before a branch ref is changed.
  // Recheck immediately before blob upload, and again before ref update.
  // Only built-in synthetic bytes may be submitted to this adapter.
  if(env.reserveReadback)env.reserveReadback();
  guard();check();if(head()!==s.head)throw Error('branch changed before blob');
  var blob=env.gh('/git/blobs','post',{encoding:'base64',content:env.base64(x.bytes)});
  if(!blob||blob.sha!==env.gitSha(x.bytes))throw Error('created blob mismatch');
  var tree=env.gh('/git/trees','post',{base_tree:s.tree,tree:[{path,type:'blob',mode:'100644',sha:blob.sha}]});
  if(!tree||!h40(tree.sha))throw Error('invalid new tree');
  var next=env.gh('/git/commits','post',{message:'V5 B isolated synthetic publication fixture',tree:tree.sha,parents:[s.head]});
  if(!next||!h40(next.sha))throw Error('invalid new commit');
  if(env.reserveReadback)env.reserveReadback();
  guard();check();if(head()!==s.head)throw Error('branch changed before ref');
  env.gh('/git/refs/heads/'+ref,'patch',{sha:next.sha,force:false});
  var actual=read(path);
  if(!actual||actual.sha256!==sha||!exact(actual.bytes))throw Error('fixture destination readback failed');
  return actual;
 }
 return {head,read,createOnly:write,path,sha256:sha,bytes:bytes.length};
}
return {config,create,payload,name,root};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=NovelV5PublicationGit;

/* Actual Apps Script Git bridge, invoked only inside an isolated writer lock.
 * Caller must supply current authority guard from publication_worker.js.
 * No trigger, no production write and no GitHub credential in this file.
 */
function novelV5PublicationGit_(cfg,held){
 var writer=ScriptApp.getScriptId();
 if(NS.repo!=='Secileya/Novel'||!held())throw Error('wrong publication environment');
 NovelV5PublicationGit.config(cfg,writer,NS.repo);
 var digestBytes=b=>Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,b).map(x=>('0'+((x+256)%256).toString(16)).slice(-2)).join('');
 return NovelV5PublicationGit.create({
  held,gh:(p,m,b)=>nsGh_(p,m,b),gitBytes:nsGitBytes_,gitSha:nsSha_,digestBytes,base64:b=>Utilities.base64Encode(b),
  reserveReadback:()=>novelV5ActiveBudget_.reserve({fetch:8,drive:24,blob:12},30000)
 },cfg,writer,NS.repo);
}
