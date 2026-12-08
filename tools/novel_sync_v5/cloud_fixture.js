/* Unified private cloud fixture. Never approves actual source contents,
 * GitHub publication, external processing or existing production folders.
 * One durable preallocated role per setup step; all roles are synthetic.
 */
var NovelV5CloudFixture=(function(){
'use strict';
var F='application/vnd.google-apps.folder',id=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,160}$/.test(x),hash=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x);
function config(c,writer){
 if(!c||c.enabled!==true||c.ownerApproved!==true||c.metadataScopeApproved!==true||c.separateWriterConfirmed!==true||c.mode!=='SYNTHETIC_PRIVATE_ONLY'||c.writerId!==writer||!id(writer)||typeof c.runId!=='string'||!/^[A-Za-z0-9]{8,32}$/.test(c.runId)||c.revision!==1)throw Error('CLOUD_FIXTURE_APPROVAL_REQUIRED');
 return c;
}
function spec(c,env){
 var known='V5合成既有作_'+c.runId,newTitle='V5合成新作_'+c.runId;
 var text=t=>env.encode('作品：'+t+'\r\n第一章｜合成驗收\r\n這是專用合成文字，不含真實小說內容。\r\n');
 return [
 {role:'control',parent:'root',name:'NOVEL_V5_SYNTHETIC_CONTROL_'+c.runId,mime:F,bytes:null},
 {role:'archive',parent:'root',name:'NOVEL_V5_SYNTHETIC_ARCHIVE_'+c.runId,mime:F,bytes:null},
 {role:'source',parent:'root',name:'NOVEL_V5_SYNTHETIC_SOURCE_'+c.runId,mime:F,bytes:null},
 {role:'known',parent:'source',name:known,mime:F,bytes:null},
 {role:'new',parent:'source',name:newTitle,mime:F,bytes:null},
 {role:'known_text',parent:'known',name:'第一章.txt',mime:'text/plain',bytes:text(known)},
 {role:'new_text',parent:'new',name:'第一章.txt',mime:'text/plain',bytes:text(newTitle)},
 {role:'new_png',parent:'new',name:'合成插圖.png',mime:'image/png',bytes:env.decode64('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAEElEQVR4AQEFAPr/AB5kyP8EOAJKNYaejAAAAABJRU5ErkJggg==')}
 ];
}
function version2(c,env){return env.encode('作品：'+spec(c,env).find(x=>x.role==='new').name+'\r\n第一章｜合成驗收\r\n這是第二個合成版本，保留第一版並驗證差異。\r\n');}
function prepare(S,env,c){
 config(c,env.writerId);if(!env.held()||env.otherMode())throw Error('CLOUD_FIXTURE_SEPARATE_WRITER_REQUIRED');
 var tag=env.digestText(S.canonical(['unified-cloud-fixture-v1',c.writerId,c.runId])),all=spec(c,env),state=env.getState();
 if(!hash(tag))throw Error('CLOUD_FIXTURE_DIGEST');
 function guard(){if(!env.held()||env.otherMode()||S.canonical(env.current())!==S.canonical(c))throw Error('CLOUD_FIXTURE_APPROVAL_CHANGED');}
 function save(v){guard();env.setState(v);if(S.canonical(env.getState())!==S.canonical(v))throw Error('CLOUD_FIXTURE_STATE_READBACK');}
 if(!state){if(env.hasConfiguration())throw Error('CLOUD_FIXTURE_EXISTING_CONFIG');state={tag,roles:{},complete:false};save(state);}
 if(state.tag!==tag||!state.roles||Array.isArray(state.roles)||typeof state.complete!=='boolean')throw Error('CLOUD_FIXTURE_IDENTITY_CHANGED');
 var root=env.root();if(!root||!id(root.id)||root.mimeType!==F||root.ownedByMe!==true||root.shared!==false||root.trashed!==false||root.driveId)throw Error('CLOUD_FIXTURE_ROOT_UNVERIFIED');
 var ids={root:root.id};
 function verify(r,entry,parent){
  var m=env.meta(entry.id),p=env.permissions(entry.id),a=m&&m.appProperties;
  if(!m||m.id!==entry.id||m.name!==r.name||m.mimeType!==r.mime||m.ownedByMe!==true||m.shared!==false||m.trashed!==false||m.driveId||!Array.isArray(m.parents)||m.parents.length!==1||m.parents[0]!==parent||!a||a.v5UnifiedFixture!==tag||a.v5FixtureRole!==r.role||!p||p.nextPageToken||!Array.isArray(p.permissions)||p.permissions.length!==1||p.permissions[0].type!=='user'||p.permissions[0].role!=='owner')throw Error('CLOUD_FIXTURE_OBJECT_UNVERIFIED');
  if(r.bytes!==null){
   var want=env.digestBytes(r.bytes);if(m.sha256Checksum!==want||Number(m.size)!==r.bytes.length)throw Error('CLOUD_FIXTURE_SOURCE_DIGEST_NOT_APPROVED');
   var before=String(m.version),b=env.raw(m.id),after=env.meta(m.id);
   if(!/^[0-9]+$/.test(before)||String(after.version)!==before||Number(m.size)!==r.bytes.length||b.length!==r.bytes.length||env.digestBytes(b)!==want||after.sha256Checksum!==want||after.shared!==false||after.ownedByMe!==true||after.trashed!==false||after.name!==m.name||after.mimeType!==m.mimeType||S.canonical(after.parents)!==S.canonical(m.parents))throw Error('CLOUD_FIXTURE_BYTES_UNVERIFIED');
  }
 }
 // Reverify every existing role; only one incomplete role can be created per call.
 for(var r of all){
  var parent=ids[r.parent],entry=state.roles[r.role];if(!parent)throw Error('CLOUD_FIXTURE_PARENT_REQUIRED');
  if(!entry){
   guard();var objectId=env.allocate();if(!id(objectId)||Object.values(ids).includes(objectId))throw Error('CLOUD_FIXTURE_ALLOCATE');
   entry={id:objectId,status:'INTENT'};state.roles[r.role]=entry;save(state);
  }
  if(!id(entry.id)||!['INTENT','VERIFIED'].includes(entry.status)||Object.values(ids).includes(entry.id))throw Error('CLOUD_FIXTURE_ROLE_INVALID');
  if(entry.status==='INTENT'){
   guard();if(!env.find(entry.id)){try{var made=env.create(entry.id,parent,r,tag);if(!made||made.id!==entry.id)throw Error('CLOUD_FIXTURE_CREATE_ID');}catch(e){if(e&&e.v5Deferred||!env.isConflict(e))throw e;}}
   verify(r,entry,parent);entry.status='VERIFIED';save(state);return {status:'CLOUD_FIXTURE_ROLE_VERIFIED',role:r.role,overall:'PARTIAL'};
  }
  verify(r,entry,parent);ids[r.role]=entry.id;
 }
 var registry={schema:1,revision:1,nextId:2,projects:[{id:'p00001',title:all[3].name,path:'小說/'+all[3].name,aliases:[],worldlines:[],kind:'creative_project'}]};
 var writerId=c.writerId,folderId=ids.control,controlIds=[ids.control,ids.archive],mimes=['text/plain','image/png'],scopeAnchor='drive:folder:'+ids.source;
 var inv={enabled:true,metadataScopeApproved:true,writerId,folderId,controlIds,scope:'user',mode:'METADATA_ONLY',pageSize:500};
 var read={enabled:true,mode:'PRIVATE_RAW_ONLY',writerId,folderId,controlIds,revision:1,rules:['known_text','new_text','new_png'].map(role=>({id:'fixture-'+role,effect:'allow',ownerApproved:true,sourceId:ids[role],mimes:[all.find(r=>r.role===role).mime],allowedSha256:[env.digestBytes(all.find(r=>r.role===role).bytes),...(role==='new_text'?[env.digestBytes(version2(c,env))]:[])],maxBytes:1048576}))};
 var local={enabled:true,ownerApproved:true,mode:'LOCAL_PRIVATE_ONLY',writerId,folderId,revision:1,providers:['drive'],folderBindings:[{folderId:ids.known,projectId:'p00001',ownerVerified:true}]};
 var register={enabled:true,ownerApproved:true,mode:'PRIVATE_PROJECT_REGISTRY_ONLY',writerId,controlFolderId:folderId,revision:1,rules:[{id:'fixture-new',effect:'allow',ownerApproved:true,autoCreate:true,scopeAnchor,action:'CREATE',projectId:null}]};
 var archive={enabled:true,ownerApproved:true,mode:'PRIVATE_PROJECT_ARCHIVE_ONLY',writerId,rootId:ids.archive,controlFolderId:folderId,revision:1,existingFolders:[{projectId:'p00001',folderId:ids.known,ownerApproved:true}],rules:[{id:'fixture-archive',effect:'allow',ownerApproved:true,provider:'drive',projectId:null,autoArchive:true,anchor:scopeAnchor,mimes,maxBytes:1048576}]};
 var reading={enabled:true,ownerApproved:true,mode:'PRIVATE_READING_ONLY',writerId,controlFolderId:folderId,rootId:ids.archive,revision:1,projectIds:[],autoApprovedArchiveProjects:true};
 var unified={enabled:true,ownerApproved:true,mode:'PRIVATE_UNIFIED_ONLY',writerId,controlFolderId:folderId,revision:1,lanes:['drive_inventory','drive_raw','drive_classify','drive_register','drive_archive','reading']};
 var configs={NOVEL_V5_INVENTORY_CONFIG:JSON.stringify(inv),NOVEL_V5_PRIVATE_SOURCE_CONFIG:JSON.stringify(read),NOVEL_V5_LOCAL_RESOLUTION_CONFIG:JSON.stringify(local),NOVEL_V5_PRIVATE_REGISTRATION_CONFIG:JSON.stringify(register),NOVEL_V5_PRIVATE_ARCHIVE_CONFIG:JSON.stringify(archive),NOVEL_V5_PRIVATE_READING_CONFIG:JSON.stringify(reading),NOVEL_V5_UNIFIED_CONFIG:JSON.stringify(unified),NOVEL_V5_INVENTORY_ENABLED:'true',NOVEL_V5_PRIVATE_SOURCE_ENABLED:'true'};
 guard();Object.keys(configs).forEach(k=>{var old=env.get(k);if(old!==null&&old!==configs[k])throw Error('CLOUD_FIXTURE_CONFIG_CONFLICT');});
 if(!state.complete){env.bootstrap(folderId,registry);guard();env.set(configs);Object.keys(configs).forEach(k=>{if(env.get(k)!==configs[k])throw Error('CLOUD_FIXTURE_CONFIG_READBACK');});state.configurationSha256=env.digestText(S.canonical(Object.keys(configs).sort().map(k=>[k,configs[k]])));if(!hash(state.configurationSha256))throw Error('CLOUD_FIXTURE_CONFIG_DIGEST');state.complete=true;save(state);}
 else{Object.keys(configs).forEach(k=>{if(env.get(k)!==configs[k])throw Error('CLOUD_FIXTURE_CONFIG_REVOKED');});if(state.configurationSha256!==env.digestText(S.canonical(Object.keys(configs).sort().map(k=>[k,configs[k]]))))throw Error('CLOUD_FIXTURE_CONFIG_DIGEST_CHANGED');}
 return {status:'CLOUD_FIXTURE_PREPARED',roles:all.length,scope:'SYNTHETIC_PRIVATE_ONLY',overall:'PARTIAL'};
}
return {config,spec,prepare,version2};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=NovelV5CloudFixture;
