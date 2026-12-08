/* Readback acceptance for the dedicated synthetic private fixture.
 * Never infer success from runner status or create/repair a destination.
 * The verifier only reads exact fixture roles and verified manifest objects. */
var NovelV5CloudOutcome=(function(){
'use strict';
var hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),id=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,160}$/.test(x);
function version2(F,c,env){return F.version2(c,env);}
function scope(S,F,env,c){
 F.config(c,env.writerId);
 var st=env.state(),tag=env.digestText(S.canonical(['unified-cloud-fixture-v1',c.writerId,c.runId]));
 if(!env.held()||!env.approved()||!st||st.complete!==true||st.tag!==tag||!st.roles)throw Error('CLOUD_OUTCOME_SCOPE');
 var specs=F.spec(c,env),ids=specs.map(x=>st.roles[x.role]&&st.roles[x.role].id);
 if(ids.some(x=>!id(x))||new Set(ids).size!==ids.length||specs.some(x=>st.roles[x.role].status!=='VERIFIED'))throw Error('CLOUD_OUTCOME_ROLES');
 var root=env.root();if(!root||!id(root.id)||root.mimeType!=='application/vnd.google-apps.folder'||root.ownedByMe!==true||root.shared!==false||root.trashed!==false||root.driveId)throw Error('CLOUD_OUTCOME_ROOT');
 for(var r of specs.filter(x=>x.bytes===null)){var fid=st.roles[r.role].id,m=env.meta(fid),p=env.permissions(fid),parent=r.parent==='root'?root.id:st.roles[r.parent].id;if(!m||m.id!==fid||m.name!==r.name||m.mimeType!==r.mime||m.ownedByMe!==true||m.shared!==false||m.trashed!==false||m.driveId||!Array.isArray(m.parents)||m.parents.length!==1||m.parents[0]!==parent||!m.appProperties||m.appProperties.v5UnifiedFixture!==tag||m.appProperties.v5FixtureRole!==r.role||!p||p.nextPageToken||!Array.isArray(p.permissions)||p.permissions.length!==1||p.permissions[0].type!=='user'||p.permissions[0].role!=='owner')throw Error('CLOUD_OUTCOME_FIXTURE_FOLDER');}
 return {st,tag,specs};
}
function source(S,env,ctx,r,expected){
 var o=ctx.st.roles[r.role],p=ctx.st.roles[r.parent],before=env.meta(o.id),permissions=env.permissions(o.id);
 function valid(m){return m&&m.id===o.id&&m.name===r.name&&m.mimeType===r.mime&&m.ownedByMe===true&&m.shared===false&&m.trashed===false&&!m.driveId&&Array.isArray(m.parents)&&m.parents.length===1&&m.parents[0]===p.id&&m.appProperties&&m.appProperties.v5UnifiedFixture===ctx.tag&&m.appProperties.v5FixtureRole===r.role&&/^[0-9]+$/.test(String(m.version));}
 if(!valid(before)||!permissions||permissions.nextPageToken||!Array.isArray(permissions.permissions)||permissions.permissions.length!==1||permissions.permissions[0].type!=='user'||permissions.permissions[0].role!=='owner')throw Error('CLOUD_OUTCOME_SOURCE_IDENTITY');
 if(!expected.some(b=>env.digestBytes(b)===before.sha256Checksum))throw Error('CLOUD_OUTCOME_SOURCE_DIGEST_NOT_APPROVED');
 var bytes=env.raw(o.id),after=env.meta(o.id),sha=env.digestBytes(bytes);
 var pp=env.permissions(o.id);if(!pp||pp.nextPageToken||!Array.isArray(pp.permissions)||pp.permissions.length!==1||pp.permissions[0].type!=='user'||pp.permissions[0].role!=='owner')throw Error('CLOUD_OUTCOME_SOURCE_PERMISSIONS_CHANGED');
 if(!valid(after)||String(before.version)!==String(after.version)||Number(after.size)!==bytes.length||!hex(sha)||sha!==before.sha256Checksum||sha!==after.sha256Checksum||!expected.some(b=>b.length===bytes.length&&env.digestBytes(b)===sha))throw Error('CLOUD_OUTCOME_SOURCE_BYTES');
 return {id:o.id,version:String(after.version),sha256:sha,bytes:bytes.length,mime:r.mime,parentId:p.id,body:bytes};
}
function readReceipt(env,r,derived){
 var obj=env.readObject(r.folderId,{objectId:r.objectId,key:derived?r.key:r.identity,mime:derived?'text/html':r.mime,bytes:r.bytes,sha256:r.sha256});
 if(!obj||obj.objectId!==r.objectId||obj.parentId!==r.folderId||obj.key!==(derived?r.key:r.identity)||obj.ownerOnly!==true||obj.identityVerified!==true||obj.version!==(derived?r.version:r.destinationVersion)||!obj.bytes||obj.bytes.length!==r.bytes||env.digestBytes(obj.bytes)!==r.sha256)throw Error('CLOUD_OUTCOME_OBJECT_READBACK');
 var p=env.provenance(env.meta(r.objectId));
 if(!p||p.status!=='VERIFIED_REPLICA_NO_ECHO'||!p.receipt||p.receipt.destination.id!==r.objectId||p.receipt.destination.sha256!==r.sha256||p.receipt.kind!==(derived?'DERIVED_OUTPUT':'DRIVE_INTERNAL_REPLICA'))throw Error('CLOUD_OUTCOME_PROVENANCE');
 return {body:obj.bytes,receipt:p.receipt};
}
function verify(V,S,F,R,env,c,phase){
 var ctx=scope(S,F,env,c),next=version2(F,c,env),mutation=env.mutation();
 if(!['v1','v2'].includes(phase)||phase==='v2'&&(!mutation||mutation.status!=='VERIFIED'||mutation.tag!==ctx.tag))throw Error('CLOUD_OUTCOME_PHASE');
 var snap=env.snapshot();if(!snap||!snap.registry||!snap.archive||!snap.reading||!snap.inventory||!snap.control||!snap.inventory.complete||snap.inventory.phase!=='LIVE')return {status:'CLOUD_OUTCOME_PENDING',reason:'STATE_NOT_READY'};
 var reg=V.validate(snap.registry),rows=Object.values(snap.archive.rows),rd=snap.reading.rows,projects={},checked=[],outputs={};
 if(snap.control.policy.rules.length!==0||reg.projects.length!==2)return {status:'CLOUD_OUTCOME_PENDING',reason:'REGISTRY_OR_POLICY'};
 for(var role of ['known','new']){
  var title=ctx.specs.find(x=>x.role===role).name,match=reg.projects.filter(x=>x.title===title&&x.kind==='creative_project');if(match.length!==1)return {status:'CLOUD_OUTCOME_PENDING',reason:'PROJECT_REGISTRATION'};
  projects[role]=match[0];var view=R.manifestView(S,snap.archive,match[0]);if(!view.folderId)return {status:'CLOUD_OUTCOME_PENDING',reason:'ARCHIVE_FOLDER'};
  env.verifyFolder(match[0],view.folderId,role==='known'?ctx.st.roles.known.id:ctx.st.roles.archive.id);
 }
 for(var r of ctx.specs.filter(x=>x.bytes!==null)){
  var now=source(S,env,ctx,r,[phase==='v2'&&r.role==='new_text'?next:r.bytes]),p=projects[r.parent],key=V.key({provider:'drive',scope:'user',id:now.id}),items=rows.filter(x=>x.sourceKey===key&&x.authority==='SOURCE_ONLY'&&x.readbackVerified===true),expected=phase==='v2'&&r.role==='new_text'?2:1;
  if(items.length!==expected)return {status:'CLOUD_OUTCOME_PENDING',reason:'ARCHIVE_VERSION_COUNT',role:r.role};
  var live=items.find(x=>x.sourceVersion===now.version&&x.sha256===now.sha256),iv=snap.inventory.rows[now.id];
  if(!live||!iv||iv.version!==now.version||!Object.values(iv.privateReceipts||{}).some(x=>x.sourceId===now.id&&x.version===now.version&&x.sha256===now.sha256&&x.readbackVerified===true&&x.liveVersionVerified===true))return {status:'CLOUD_OUTCOME_PENDING',reason:'LIVE_RECEIPT',role:r.role};
  var proof=Object.values(iv.privateReceipts).find(x=>x.sourceId===now.id&&x.version===now.version&&x.sha256===now.sha256&&x.readbackVerified===true&&x.liveVersionVerified===true);
  if(!env.verifyPrivate(proof,now))throw Error('CLOUD_OUTCOME_PRIVATE_RAW_READBACK');
  var latest=rows.filter(x=>x.status==='CURRENT_SOURCE_VERIFIED'&&items.some(y=>y.identity===x.identity));
  if(latest.length!==1||latest[0].identity!==live.identity)return {status:'CLOUD_OUTCOME_PENDING',reason:'LATEST_VERSION',role:r.role};
  for(var a of items){
   var want=a===live?now.sha256:env.digestBytes(r.bytes);if(a.projectId!==p.id||a.sha256!==want||a.mime!==r.mime||a.sourceKey!==key||a===live&&a.bytes!==now.bytes)throw Error('CLOUD_OUTCOME_ARCHIVE_LINEAGE');
   if(a!==live){if(!mutation||a.sourceVersion!==mutation.beforeVersion||a.sha256!==mutation.beforeSha256)throw Error('CLOUD_OUTCOME_HISTORY_VERSION');var historical=Object.values(iv.privateReceipts).find(x=>x.sourceId===now.id&&x.version===a.sourceVersion&&x.sha256===a.sha256&&x.readbackVerified===true);if(!historical||!env.verifyPrivate(historical,{id:now.id,version:a.sourceVersion,sha256:a.sha256,bytes:a.bytes,mime:a.mime}))throw Error('CLOUD_OUTCOME_HISTORY_PRIVATE_READBACK');}
   var read=readReceipt(env,a,false),line=read.receipt.source;
   if(line.id!==now.id||line.version!==a.sourceVersion||line.sha256!==a.sha256||line.parentId!==now.parentId)throw Error('CLOUD_OUTCOME_REPLICA_LINEAGE');
   if(r.mime==='text/plain'){
    var ek=env.digestText(S.canonical([R.REV,'edition',a.identity,a.sha256,a.sourceName,a.kind,a.objectId])),edition=rd[ek];
    if(!edition)return {status:'CLOUD_OUTCOME_PENDING',reason:'EDITION',role:r.role};
    if(edition.key!==ek||edition.projectId!==p.id||edition.sourceId!==a.identity||edition.type!=='edition')throw Error('CLOUD_OUTCOME_EDITION_LINEAGE');
    var rendered=readReceipt(env,edition,true);
    if(rendered.receipt.sourceId!==a.identity||env.digestBytes(env.encode(R.render(env.decode(read.body),a)))!==edition.sha256)throw Error('CLOUD_OUTCOME_EDITION_BYTES');
    (outputs[p.id]||(outputs[p.id]={}))[a.identity]=edition;
   }
   checked.push(a.identity);
  }
  if(expected===2&&!rows.some(x=>x.status==='DIFFERENCE_REVIEW'&&x.projectId===p.id&&x.sourceKey===key&&x.current===live.identity&&items.some(y=>y.identity===x.previous&&y!==live)))return {status:'CLOUD_OUTCOME_PENDING',reason:'VERSION_DIFFERENCE'};
 }
 if(rows.filter(x=>x.authority==='SOURCE_ONLY'&&x.readbackVerified===true).length!==checked.length)throw Error('CLOUD_OUTCOME_UNEXPECTED_ARCHIVE');
 for(var p of Object.values(projects)){
  var v=R.manifestView(S,snap.archive,p),sig=env.digestText(S.canonical([R.REV,p.id,v.folderId,v.entries])),o=outputs[p.id]||{},k=env.digestText(S.canonical([R.REV,'index',sig,Object.keys(o).sort().map(k=>[k,o[k].key])])),ix=rd[k],latest=rd[env.digestText(S.canonical([R.REV,'latest-index',p.id]))];
  if(!ix||!latest||latest.indexKey!==k||latest.indexId!==ix.objectId||latest.signature!==sig)return {status:'CLOUD_OUTCOME_PENDING',reason:'CURRENT_INDEX'};
  if(ix.sourceId!==sig||ix.projectId!==p.id||ix.type!=='index'||ix.key!==k)throw Error('CLOUD_OUTCOME_INDEX_LINEAGE');
  var read=readReceipt(env,ix,true);if(read.receipt.sourceId!==sig||env.digestBytes(env.encode(R.index(p,v,o)))!==ix.sha256)throw Error('CLOUD_OUTCOME_INDEX_BYTES');
 }
 if(!env.approved()||!env.snapshotMatches(snap))throw Error('CLOUD_OUTCOME_STATE_CHANGED');
 return {status:'CLOUD_PRIVATE_FIXTURE_READBACK_VERIFIED',phase,archives:checked.length,editions:Object.values(outputs).reduce((n,o)=>n+Object.keys(o).length,0),indexes:2,scope:'SYNTHETIC_PRIVATE_ONLY',overall:'PARTIAL'};
}
function mutate(V,S,F,R,env,c){
 var ctx=scope(S,F,env,c),r=ctx.specs.find(x=>x.role==='new_text'),next=version2(F,c,env),prior=env.mutation(),now=source(S,env,ctx,r,[r.bytes,next]);
 if(prior&&prior.tag!==ctx.tag)throw Error('CLOUD_MUTATION_IDENTITY');
 if(!prior){
  if(now.sha256!==env.digestBytes(r.bytes))throw Error('CLOUD_MUTATION_UNEXPECTED_VERSION');
  var base=verify(V,S,F,R,env,c,'v1');if(base.status!=='CLOUD_PRIVATE_FIXTURE_READBACK_VERIFIED')return base;
  prior={tag:ctx.tag,status:'INTENT',sourceId:now.id,beforeVersion:now.version,beforeSha256:now.sha256,afterSha256:env.digestBytes(next)};
  env.setMutation(prior);if(S.canonical(env.mutation())!==S.canonical(prior))throw Error('CLOUD_MUTATION_INTENT_READBACK');
 }
 if(prior.sourceId!==now.id||prior.beforeSha256!==env.digestBytes(r.bytes)||prior.afterSha256!==env.digestBytes(next)||!['INTENT','VERIFIED'].includes(prior.status))throw Error('CLOUD_MUTATION_JOURNAL');
 if(prior.status==='VERIFIED'){if(now.sha256!==prior.afterSha256||now.version!==prior.afterVersion)throw Error('CLOUD_MUTATION_CHANGED');return {status:'CLOUD_FIXTURE_VERSION_ALREADY_UPDATED'};}
 if(now.sha256===prior.beforeSha256){
  if(now.version!==prior.beforeVersion||!env.approved())throw Error('CLOUD_MUTATION_SOURCE_CHANGED');
  if(!env.approved())throw Error('CLOUD_MUTATION_REVOKED');env.update(now.id,next,now.version,now.sha256);
  now=source(S,env,ctx,r,[next]);
 }
 if(now.sha256!==prior.afterSha256||now.version===prior.beforeVersion||!env.approved())throw Error('CLOUD_MUTATION_READBACK');
 var done=Object.assign({},prior,{status:'VERIFIED',afterVersion:now.version});env.setMutation(done);
 if(S.canonical(env.mutation())!==S.canonical(done))throw Error('CLOUD_MUTATION_READBACK');
 return {status:'CLOUD_FIXTURE_VERSION_UPDATED',overall:'PARTIAL'};
}
return {verify,mutate,version2};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=NovelV5CloudOutcome;
