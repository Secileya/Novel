/* Private synthetic acceptance only. No source change except the exact
 * built-in v2 payload after a verified v1 baseline and durable intent. */
function novelV5CloudOutcome_(operation){
 var props=novelV5UnifiedSeparate_(),S=NovelV5Store,writer=ScriptApp.getScriptId(),ck='NOVEL_V5_CLOUD_FIXTURE_CONFIG',sk='NOVEL_V5_CLOUD_FIXTURE_STATE',mk='NOVEL_V5_CLOUD_FIXTURE_MUTATION',c=NovelV5CloudFixture.config(JSON.parse(props.getProperty(ck)||'null'),writer),state=JSON.parse(props.getProperty(sk)||'null');
 if(operation==='mutate'&&c.autoVersionMutationApproved!==true)throw Error('CLOUD_MUTATION_APPROVAL_REQUIRED');
 if(!state||!state.complete||!state.roles||!state.roles.control)throw Error('CLOUD_OUTCOME_SETUP_REQUIRED');
 var keys=['NOVEL_V5_INVENTORY_CONFIG','NOVEL_V5_PRIVATE_SOURCE_CONFIG','NOVEL_V5_LOCAL_RESOLUTION_CONFIG','NOVEL_V5_PRIVATE_REGISTRATION_CONFIG','NOVEL_V5_PRIVATE_ARCHIVE_CONFIG','NOVEL_V5_PRIVATE_READING_CONFIG','NOVEL_V5_UNIFIED_CONFIG','NOVEL_V5_INVENTORY_ENABLED','NOVEL_V5_PRIVATE_SOURCE_ENABLED'],seal=S.canonical(keys.map(k=>props.getProperty(k)));
 var configDigest=Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,S.canonical(keys.slice().sort().map(k=>[k,props.getProperty(k)])),Utilities.Charset.UTF_8).map(x=>('0'+((x+256)%256).toString(16)).slice(-2)).join('');if(configDigest!==state.configurationSha256)throw Error('CLOUD_OUTCOME_CONFIGURATION_CHANGED');
 var read=JSON.parse(props.getProperty(keys[1])||'null'),archive=JSON.parse(props.getProperty(keys[4])||'null'),reading=JSON.parse(props.getProperty(keys[5])||'null'),folder=state.roles.control.id;
 if(!read||!archive||!reading||read.folderId!==folder||archive.controlFolderId!==folder||reading.controlFolderId!==folder||archive.rootId!==state.roles.archive.id||read.rules.length!==3||read.rules.some(r=>r.effect!=='allow'||!['known_text','new_text','new_png'].some(k=>state.roles[k].id===r.sourceId)||r.folderId)||new Set(read.rules.map(r=>r.sourceId)).size!==3)throw Error('CLOUD_OUTCOME_SCOPE_CONFIG');
 function approved(){return S.canonical(JSON.parse(props.getProperty(ck)||'null'))===S.canonical(c)&&S.canonical(JSON.parse(props.getProperty(sk)||'null'))===S.canonical(state)&&S.canonical(keys.map(k=>props.getProperty(k)))===seal&&props.getProperty(keys[7])==='true'&&props.getProperty(keys[8])==='true'&&!['NOVEL_V5_FORWARD_CONFIG','NOVEL_V5_FORWARD_ENABLED','NOVEL_V5_GIT_INVENTORY_CONFIG','NOVEL_V5_GIT_PRIVATE_CONFIG','NOVEL_V5_PUBLICATION_FIXTURE_CONFIG'].some(k=>props.getProperty(k)!==null);}
 if(novelV5ActiveBudget_||!approved())throw Error('CLOUD_OUTCOME_SCOPE');
 var retry='NOVEL_V5_CLOUD_FIXTURE_RETRY_AT',budget=NovelV5Budget.create(()=>Date.now(),()=>novelV5UnifiedCooldown_(props),u=>props.setProperty(retry,String(u)),{ms:180000,fetch:0,drive:500,blob:260});novelV5ActiveBudget_=budget;
 try{budget.check();var io=novelV5PrivateIO_(folder,writer),held=false;return io.lock(()=>{
  held=true;try{
   var scoped=Object.assign({},io,{lock:f=>f()}),store=n=>S.build(scoped,n),sv=novelV5PublicationServices_(folder,writer,()=>held,io),prov=NovelV5Provenance.build(S,store(NovelV5Provenance.SCOPE),io.digest,()=>held),adapter=novelV5ProjectArchiveServices_(S,io,()=>held,writer,folder,budget);
   var names=['control',NovelV5ProjectArchive.SCOPE,NovelV5Reading.SCOPE,'inventory_user'];
   function snapshot(){var x=names.map((n,i)=>i===3?store(n).loadKeys(['known_text','new_text','new_png'].map(k=>state.roles[k].id)):store(n).load());if(x.some(v=>!v))return null;return {registry:x[0].state.registry,control:x[0].state,archive:x[1].state,reading:x[2].state,inventory:x[3].state,pointers:names.map(n=>io.head(n))};}
   var env={writerId:writer,held:()=>held,approved,state:()=>state,mutation:()=>JSON.parse(props.getProperty(mk)||'null'),setMutation:v=>{if(!approved())throw Error('CLOUD_MUTATION_REVOKED');props.setProperty(mk,JSON.stringify(v));},digestText:io.digest,digestBytes:sv.digestBytes,encode:t=>Utilities.newBlob(t,'text/plain').getBytes(),decode:b=>Utilities.newBlob(b).getDataAsString('UTF-8'),decode64:s=>Utilities.base64Decode(s),meta:sv.meta,root:()=>sv.meta('root'),permissions:id=>novelV5Call_('drive',()=>Drive.Permissions.list(id,{fields:'nextPageToken,permissions(type,role)',supportsAllDrives:true})),raw:id=>novelV5Call_('blob',()=>DriveApp.getFileById(id).getBlob().getBytes()),snapshot,snapshotMatches:x=>S.canonical(x.pointers)===S.canonical(names.map(n=>io.head(n))),provenance:prov.drive,
    verifyFolder:(p,id,parent)=>{adapter.verifyTarget(archive,p,{folderId:id,projectId:p.id});var m=sv.meta(id);if(!m.parents||m.parents[0]!==parent)throw Error('CLOUD_OUTCOME_PARENT');},
    readObject:(f,r)=>novelV5PublicationServices_(f,writer,()=>held,io).readPrivate(r),
    verifyPrivate:(p,s)=>{var o=sv.readPrivate(p);return o.objectId===p.objectId&&o.key===p.key&&o.mime===s.mime&&o.parentId===folder&&o.ownerOnly===true&&o.identityVerified===true&&o.bytes.length===s.bytes&&sv.digestBytes(o.bytes)===s.sha256;},
    update:(id,b,v,sha)=>{var m=sv.meta(id);if(!approved()||id!==state.roles.new_text.id||String(m.version)!==v||m.sha256Checksum!==sha)throw Error('CLOUD_MUTATION_SCOPE');novelV5Call_('drive',()=>Drive.Files.update({},id,Utilities.newBlob(b,'text/plain'),{fields:'id,version'}));}
   };
   var r=operation==='mutate'?NovelV5CloudOutcome.mutate(NovelV5, S,NovelV5CloudFixture,NovelV5Reading,env,c):NovelV5CloudOutcome.verify(NovelV5,S,NovelV5CloudFixture,NovelV5Reading,env,c,operation);
   var safe=Object.assign({},r,{requests:budget.counts()});console.log(JSON.stringify(safe));return safe;
  }finally{held=false;}
 });}catch(e){if(e&&e.v5Deferred)return {status:'CLOUD_OUTCOME_DEFERRED',retryAt:e.retryAt||null,requests:budget.counts(),overall:'PARTIAL'};throw e;}finally{novelV5ActiveBudget_=null;}
}
function novelV5VerifyUnifiedCloudV1(){return novelV5CloudOutcome_('v1');}
function novelV5UpdateUnifiedCloudFixture(){return novelV5CloudOutcome_('mutate');}
function novelV5VerifyUnifiedCloudV2(){return novelV5CloudOutcome_('v2');}
