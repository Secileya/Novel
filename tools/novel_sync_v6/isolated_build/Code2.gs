/* GENERATED V6 isolated build, source 4c00c7fc6abdbe4f833b29518075414e37483e55. Part 2 of 3. Do not edit. */
/* novel_sync_v5/apps_script_rule_inventory.gs */
/* Read-only source inventory diagnostic candidate. Uses existing V5 private
 * ledger/store/runtime under isolated writer lock; never calls V3 transfers.
 * Requires Advanced Drive v3 and explicit private folder binding.
 */
function nsRuleInventoryConfig_(){
  var props=PropertiesService.getScriptProperties();
  var cfg=JSON.parse(props.getProperty('NOVEL_RULE_INVENTORY_CONFIG')||'null');
  if(!cfg||cfg.writerId!==ScriptApp.getScriptId())throw Error('RULE_INVENTORY_WRITER_REQUIRED');
  var actual=novelV5Call_('drive',()=>Drive.Files.get('root',{fields:'id'}));
  if(!actual||actual.id!==cfg.rootId)throw Error('RULE_INVENTORY_ROOT_MISMATCH');
  delete cfg.verifiedArtifactBindings; // derived from live private binding, never trusted from configuration
  var core=createRuleInventory(NovelV5Drive,NovelRuleUpgrade);core.binding(cfg);
  if(cfg.separateStorageConfirmed!==true)throw Error('separate inventory storage required');
  var seal=JSON.stringify({writerId:cfg.writerId,folderId:cfg.folderId,rootId:cfg.rootId}),stored=props.getProperty('NOVEL_RULE_INVENTORY_STORAGE_BINDING');
  if(stored&&stored!==seal)throw Error('inventory storage binding changed; preserve old state');
  if(!stored&&props.getProperty('NOVEL_V5_HEAD_RULE_UPGRADE_inventory_user'))throw Error('existing inventory pointer requires storage binding recovery');
  return {cfg:cfg,core:core,storageSeal:seal};
}

function nsRuleInventoryIO_(c){
  var cfg=c.cfg,base=novelV5PrivateIO_(cfg.folderId,cfg.writerId),props=PropertiesService.getScriptProperties();
  return Object.assign({},base,{
    lock:function(fn){return base.lock(function(){
      var stored=props.getProperty('NOVEL_RULE_INVENTORY_STORAGE_BINDING');
      if(stored&&stored!==c.storageSeal)throw Error('inventory storage binding changed');
      if(!stored){if(props.getProperty('NOVEL_V5_HEAD_RULE_UPGRADE_inventory_user'))throw Error('inventory storage seal missing');props.setProperty('NOVEL_RULE_INVENTORY_STORAGE_BINDING',c.storageSeal);}
      if(props.getProperty('NOVEL_RULE_INVENTORY_STORAGE_BINDING')!==c.storageSeal)throw Error('inventory binding readback');
      cfg.verifiedArtifactBindings=nsV6InventoryArtifactView_(cfg,false).verified;
      return fn();
    });},
    head:function(scope){return base.head('RULE_UPGRADE_'+scope);},
    setHead:function(scope,value){return base.setHead('RULE_UPGRADE_'+scope,value);}
  });
}
function novelRuleUpgradeInventoryStep(){
  var props=PropertiesService.getScriptProperties();
  if(novelV5ActiveBudget_)throw Error('nested budget');
  var key='NOVEL_RULE_INVENTORY_RETRY_AT',budget=NovelV5Budget.create(()=>Date.now(),()=>props.getProperty(key),u=>props.setProperty(key,String(u)),{ms:150000,fetch:0,drive:100,blob:40});
  novelV5ActiveBudget_=budget;
  try{
    var c=nsRuleInventoryConfig_(),cfg=c.cfg;
    var api={Files:{list:o=>novelV5Call_('drive',()=>Drive.Files.list(o))},Changes:{getStartPageToken:o=>novelV5Call_('drive',()=>Drive.Changes.getStartPageToken(o)),list:(t,o)=>novelV5Call_('drive',()=>Drive.Changes.list(t,o))},Drives:{list:o=>novelV5Call_('drive',()=>Drive.Drives.list(o))}};
    var result=NovelV5InventoryRuntime.step(NovelV5Ledger,NovelV5Store,{tick:c.core.tick},nsRuleInventoryIO_(c),c.core.provider(api,cfg),Utilities.getUuid());
    return Object.assign({},result,{scope:'USER_CORPUS_ONLY',sharedDriveCoverage:'NOT_ASSESSED',requests:budget.counts()});
  }catch(e){if(e&&e.v5Deferred)return {status:'INVENTORY_DEFERRED',reason:e.message,retryAt:e.retryAt||null,overall:'PARTIAL'};throw e;}
  finally{novelV5ActiveBudget_=null;}
}

/* Explicit immutable private report export: no source body read, no public writes.
 * The optional route table must be bound to a private exact file. Without it,
 * all unclassified files remain visible; no route is inferred or approved.
 */
function novelRuleUpgradePublishInventoryReport(){
  var props=PropertiesService.getScriptProperties();
  if(novelV5ActiveBudget_)throw Error('nested budget');
  var key='NOVEL_RULE_INVENTORY_RETRY_AT',budget=NovelV5Budget.create(()=>Date.now(),()=>props.getProperty(key),u=>props.setProperty(key,String(u)),{ms:180000,fetch:0,drive:100,blob:48});
  novelV5ActiveBudget_=budget;
  try{
    var c=nsRuleInventoryConfig_(),cfg=c.cfg;
    if(cfg.publishPrivateReportApproved!==true)throw Error('private report approval required');
    var io=nsRuleInventoryIO_(c);
    var metadataFields='id,name,mimeType,parents,version,size,ownedByMe,shared,trashed,driveId,appProperties';
    function meta(id){return novelV5Call_('drive',()=>Drive.Files.get(id,{fields:metadataFields,supportsAllDrives:true}));}
    function stableRead(id){
      var first=meta(id);
      if(first.ownedByMe!==true||first.shared!==false||first.trashed||first.driveId||Number(first.size)>8*1024*1024||!Number.isSafeInteger(Number(first.size)))throw Error('private report read authority');
      var blob=novelV5Call_('blob',()=>DriveApp.getFileById(id).getBlob()),text=blob.getDataAsString('UTF-8'),after=meta(id);
      if(JSON.stringify(first)!==JSON.stringify(after)||blob.getBytes().length!==Number(first.size))throw Error('private report read race');
      return {meta:after,text:text,bytes:blob.getBytes().length,digest:io.digest(text)};
    }
    return NovelV5InventoryRuntime.withStore(NovelV5Store,io,function(store){
      var inventory=store.load();
      if(!inventory)throw Error('inventory not started');
      var table={schema:1,revision:1,rules:[]},routeMode='NO_CONFIGURED_ROUTES',seal=null;
      if(cfg.routeFileId||cfg.routeControlFolderId){
        var sealKey='NOVEL_RULE_INVENTORY_ROUTE_SEAL',old=JSON.parse(props.getProperty(sealKey)||'null');
        var r=readReviewedRouteTable({meta:meta,read:stableRead},NovelRuleUpgrade,{fileId:cfg.routeFileId,controlFolderId:cfg.routeControlFolderId},old);
        table=r.table;seal=r.seal;routeMode='REVIEWED_ROUTE_TABLE';
      }else if(props.getProperty('NOVEL_RULE_INVENTORY_ROUTE_SEAL'))throw Error('previous route binding removed; review required');
      var artifact=nsV6InventoryArtifactView_(cfg,true);
      var snap=c.core.report(inventory.state,cfg,table,{after:null,limit:Math.max(1,Object.keys(inventory.state.rows).length),fullSnapshot:true,artifactView:artifact.artifactView});
      if(artifact.artifactView&&artifact.artifactView.revision!==undefined)snap.artifactReceiptRevision=artifact.artifactView.revision;
      if(artifact.artifactView&&artifact.artifactView.mirrorRevision!==undefined)snap.mirrorReceiptRevision=artifact.artifactView.mirrorRevision;
      snap.routeMode=routeMode;
      if(seal)snap.routeTableDigest=seal.digest;
      var reportIO={
        digest:io.digest,bytes:s=>Utilities.newBlob(s,'application/json').getBytes().length,
        find:function(name){
          var r=novelV5Call_('drive',()=>Drive.Files.list({q:"'"+cfg.folderId+"' in parents and trashed = false and name = '"+name+"'",fields:'nextPageToken,incompleteSearch,files(id)',pageSize:2,spaces:'drive'}));
          if(r.incompleteSearch||r.nextPageToken)throw Error('report lookup incomplete');
          return r.files||[];
        },
        create:function(name,text,digest){return novelV5Call_('drive',()=>Drive.Files.create({name:name,parents:[cfg.folderId],mimeType:'application/json',appProperties:{novelV5Writer:cfg.writerId,novelV5Scope:'rule_inventory_report',novelRuleReportDigest:digest}},Utilities.newBlob(text,'application/json'),{fields:'id'}));},
        read:stableRead
      };
      var plan=buildRuleReportParts(snap,reportIO,2*1024*1024,500);
      var progressKey='NOVEL_RULE_INVENTORY_REPORT_PROGRESS',progress=JSON.parse(props.getProperty(progressKey)||'null');
      if(progress&&progress.seed!==plan.seed)progress=null; // previous immutable parts remain; never mix snapshots
      var report=stepRuleReportParts(plan,progress,function(part){return publishRuleInventorySnapshot(reportIO,cfg,part);});
      props.setProperty(progressKey,JSON.stringify(report.progress));
      if(props.getProperty(progressKey)!==JSON.stringify(report.progress))throw Error('report progress readback');
      if(seal){props.setProperty('NOVEL_RULE_INVENTORY_ROUTE_SEAL',JSON.stringify(seal));if(props.getProperty('NOVEL_RULE_INVENTORY_ROUTE_SEAL')!==JSON.stringify(seal))throw Error('route seal readback');}
      return Object.assign({},report,{requests:budget.counts()});
    });
  }catch(e){if(e&&e.v5Deferred)return {status:'REPORT_DEFERRED',reason:e.message,retryAt:e.retryAt||null,overall:'PARTIAL'};throw e;}
  finally{novelV5ActiveBudget_=null;}
}

function readV6ArtifactBindings(S,cfg,env,withReceipts,auditPlacement=false){
 const verified=Object.create(null),catalogPins=Object.create(null),id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x);
 let artifactView=null,placementRows=null;
 const rechecks=[];
 for(const [lane,b] of [["transfer",cfg.v6TransferBinding],["placement",cfg.v6PlacementBinding],["native",cfg.v6NativeBinding],["evidence",cfg.v6NativeEvidenceBinding],["reading",cfg.v6ReadingBinding]]){
  if(!b)continue;
  if(b.writerId!==cfg.writerId||b.rootId!==cfg.rootId||!id(b.journalFolderId)||b.journalFolderId===b.rootId||!env.privateFolder(b.journalFolderId))throw Error("V6_ARTIFACT_JOURNAL_BINDING");
  let scope,sealScope,identity;
  if(lane==="transfer"||lane==="native"||lane==="evidence"||lane==="reading"){
   if(!id(b.folderId)||new Set([b.folderId,b.rootId,b.journalFolderId]).size!==3||!env.privateFolder(b.folderId,b.rootId))throw Error("V6_ARTIFACT_RAW_BINDING");
   scope=lane==="native"?"v6_native_copy":lane==="evidence"?"v6_native_evidence":lane==="reading"?"v6_reading":"v6_transfer_journal";sealScope=lane==="native"?"v6_native_copy_binding":lane==="evidence"?"v6_native_evidence_binding":lane==="reading"?"v6_reading_binding":"v6_transfer_binding";identity={writerId:b.writerId,folderId:b.folderId,rootId:b.rootId,journalFolderId:b.journalFolderId};
  }else{
   if(!id(b.mirrorId)||new Set([b.rootId,b.mirrorId,b.journalFolderId]).size!==3||!Array.isArray(b.anchor)||!b.anchor.length||b.anchor[b.anchor.length-1].id!==b.mirrorId)throw Error("V6_ARTIFACT_MIRROR_BINDING");
   scope="v6_placement_intents";sealScope="v6_placement_binding";identity={writerId:b.writerId,rootId:b.rootId,mirrorId:b.mirrorId,journalFolderId:b.journalFolderId,anchor:b.anchor};
  }
  const io=env.io(b.journalFolderId),digest=io.digest(S.canonical(identity)),seal=io.head(sealScope),store=S.build(io,scope),h=withReceipts?store.load():store.loadHeader();
  if(!/^[a-f0-9]{64}$/.test(digest)||!seal||seal.digest!==digest||!h||h.state.binding!==digest||S.canonical(io.head(scope))!==S.canonical(h.ptr))throw Error("V6_ARTIFACT_SEAL_REQUIRED");
  verified[lane]={verifiedBinding:true,writerId:b.writerId,journalFolderId:b.journalFolderId};
  catalogPins[lane]={scope,seal:digest,ptr:h.ptr};
  const expectedPtr=S.canonical(h.ptr),expectedSeal=S.canonical(seal);
  rechecks.push(()=>{if(S.canonical(io.head(scope))!==expectedPtr||S.canonical(io.head(sealScope))!==expectedSeal)throw Error('V6_ARTIFACT_SNAPSHOT_CHANGED');});
  if(lane==="transfer"){
   // Shared private representations have a separate immutable receipt namespace.
   // Never merge their receipts into the owner-only publication-stage view.
   const q="v6_shared_preservation",ptr=io.head(q),sealShared=io.head(q+"_binding");
   if(ptr||sealShared){
    const sh=ptr&&(withReceipts?S.build(io,q).load():S.build(io,q).loadHeader());
    if(!sh||!sealShared||sealShared.digest!==digest||sh.state.binding!==digest||S.canonical(io.head(q))!==S.canonical(sh.ptr))throw Error("V6_SHARED_ARTIFACT_SEAL_REQUIRED");
    verified.sharedPreservation={verifiedBinding:true,writerId:b.writerId,journalFolderId:b.journalFolderId};
    catalogPins.sharedPreservation={scope:q,seal:digest,ptr:sh.ptr};
    const sp=S.canonical(sh.ptr),ss=S.canonical(sealShared);
    rechecks.push(()=>{if(S.canonical(io.head(q))!==sp||S.canonical(io.head(q+"_binding"))!==ss)throw Error("V6_SHARED_ARTIFACT_SNAPSHOT_CHANGED");});
    if(withReceipts){
     const sharedReceipts=Object.create(null);
     for(const [key,j] of Object.entries(sh.state.rows)){
      if(!j||j.key!==key||!id(j.objectId)||j.objectId===j.sourceId||j.authority!=="SHARED_PRIVATE_PRESERVATION_ONLY"||!["WRITE_INTENT","PRIVATE_VERIFIED"].includes(j.status)||sharedReceipts[j.objectId])throw Error("V6_SHARED_ARTIFACT_ROW");
      sharedReceipts[j.objectId]=j;
     }
     artifactView={...artifactView,sharedReceipts,sharedPreservationRevision:sh.state.revision};
    }
   }else rechecks.push(()=>{if(io.head(q)||io.head(q+"_binding"))throw Error("V6_SHARED_ARTIFACT_SNAPSHOT_CHANGED");});
   const nq="v6_shared_native_copy",np=io.head(nq),ns=io.head(nq+"_binding");
   if(np||ns){
    const nh=np&&(withReceipts?S.build(io,nq).load():S.build(io,nq).loadHeader());
    if(!nh||!ns||ns.digest!==digest||nh.state.binding!==digest||S.canonical(io.head(nq))!==S.canonical(nh.ptr))throw Error("V6_SHARED_NATIVE_ARTIFACT_SEAL");
    verified.sharedNative={verifiedBinding:true,writerId:b.writerId,journalFolderId:b.journalFolderId};catalogPins.sharedNative={scope:nq,seal:digest,ptr:nh.ptr};
    const pn=S.canonical(np),sn=S.canonical(ns);rechecks.push(()=>{if(S.canonical(io.head(nq))!==pn||S.canonical(io.head(nq+"_binding"))!==sn)throw Error("V6_SHARED_NATIVE_ARTIFACT_SNAPSHOT_CHANGED");});
    if(withReceipts){const sharedNativeReceipts=Object.create(null);let sharedNativePending=0;
     for(const [k,j] of Object.entries(nh.state.rows)){
      if(!j||j.key!==k||j.authority!=="PRIVATE_NATIVE_CANDIDATE_ONLY"||!["DISPATCHED","ID_OBSERVED","COPY_READBACK","NOT_SENT"].includes(j.phase)||!id(j.sourceIdentity?.id)||!/^[a-f0-9]{64}$/.test(j.sourceStructure?.sha256||""))throw Error("V6_SHARED_NATIVE_ARTIFACT_ROW");
      if(j.phase==="DISPATCHED"){if(j.objectId!==undefined)throw Error("V6_SHARED_NATIVE_ARTIFACT_ROW");sharedNativePending++;continue;}
      if(j.phase==="NOT_SENT"){if(j.objectId!==undefined||j.notSentReason!=="PRE_CALL_RECHECK_FAILED")throw Error("V6_SHARED_NATIVE_ARTIFACT_ROW");continue;}
      if(!id(j.objectId)||j.objectId===j.sourceIdentity.id||sharedNativeReceipts[j.objectId])throw Error("V6_SHARED_NATIVE_ARTIFACT_ROW");sharedNativeReceipts[j.objectId]=j;
     }
     artifactView={...artifactView,sharedNativeReceipts,sharedNativePending,sharedNativeRevision:nh.state.revision};
    }
   }else rechecks.push(()=>{if(io.head(nq)||io.head(nq+"_binding"))throw Error("V6_SHARED_NATIVE_ARTIFACT_SNAPSHOT_CHANGED");});
  }
  if(lane==="placement"){
   const ah=v6LibraryAuditHead(S,io,b);
   if(ah)verified.libraryAudit={verifiedBinding:true,writerId:b.writerId,journalFolderId:b.journalFolderId};
   const bh=v6ByteAuditHead(S,io,b);if(bh)verified.byteAudit={verifiedBinding:true,writerId:b.writerId,journalFolderId:b.journalFolderId};
   // Only a currently bound queue namespace is eligible for the existing
   // narrow metadata checkpoint exclusion. Partial seals stop the run.
   for(const [workLane,label] of [["DRIVE","workDrive"],["MIRROR","workMirror"]]){
    const q="v6_work_index_"+workLane.toLowerCase(),ptr=io.head(q),qs=io.head(q+"_binding");
    if(!ptr&&!qs)continue;
    const expected=io.digest(S.canonical([b.writerId,b.rootId,b.journalFolderId,workLane]));
    const qh=ptr&&S.build(io,q).loadHeader();
    if(!qs||qs.digest!==expected||!qh||qh.state.binding!==expected||!Number.isSafeInteger(qh.state.dispatches)||qh.state.dispatches<0)throw Error("V6_WORK_ARTIFACT_SEAL_REQUIRED");
    verified[label]={verifiedBinding:true,writerId:b.writerId,journalFolderId:b.journalFolderId};
   }
  }
  if(lane==="transfer"&&withReceipts){
   const state=h,receipts=Object.create(null);
   if(!state||state.state.binding!==digest||state.state.revision!==h.state.revision)throw Error("V6_ARTIFACT_VIEW_CHANGED");
   for(const [k,j] of Object.entries(state.state.rows)){
    if(!j||j.key!==k||!id(j.objectId)||Object.prototype.hasOwnProperty.call(receipts,j.objectId))throw Error("V6_ARTIFACT_RECEIPT_COLLISION");
    receipts[j.objectId]=j;
   }
   artifactView={...artifactView,verifiedBinding:true,writerId:b.writerId,folderId:b.folderId,revision:h.state.revision,receipts};
   if(artifactView.sharedReceipts&&Object.keys(receipts).some(k=>Object.prototype.hasOwnProperty.call(artifactView.sharedReceipts,k)))throw Error("V6_SHARED_ARTIFACT_COLLISION");
  }
  if(lane==="placement"&&withReceipts){
   const state=h,mirrorReceipts=Object.create(null);
   if(!state||state.state.binding!==digest||state.state.revision!==h.state.revision)throw Error("V6_ARTIFACT_VIEW_CHANGED");
   if(auditPlacement)placementRows=state.state.rows;
   for(const [k,j] of Object.entries(state.state.rows)){
    if(!j||!["G2D_VERSION_CREATE","G2D_LEGACY_REPAIR"].includes(j.operation))continue;
    if(j.key!==k||!id(j.objectId)||Object.prototype.hasOwnProperty.call(mirrorReceipts,j.objectId))throw Error("V6_MIRROR_ARTIFACT_COLLISION");
    const repair=j.operation==="G2D_LEGACY_REPAIR",rk=io.digest(S.canonical([repair?"V6_LEGACY_REPAIR_RECEIPT":"V6_MIRROR_VERSION_RECEIPT",k])),r=state.state.rows[rk]||null;
    if(r&&(r.kind!==(repair?"VERIFIED_LEGACY_REPAIR":"VERIFIED_MIRROR_VERSION")||r.id!==j.objectId||r.intentKey!==k||r.path!==j.path||repair&&(r.candidateKey!==j.candidateKey||r.originalId!==j.originalId||r.originalPreserved!==true||r.canonSelected!==false)))throw Error("V6_MIRROR_ARTIFACT_RECEIPT");
    if(artifactView&&artifactView.receipts&&Object.prototype.hasOwnProperty.call(artifactView.receipts,j.objectId))throw Error("V6_ARTIFACT_LANE_COLLISION");
    mirrorReceipts[j.objectId]={intent:j,receipt:r};
   }
   artifactView={...artifactView,mirrorVerifiedBinding:true,mirrorWriterId:b.writerId,mirrorRevision:h.state.revision,mirrorReceipts};
  }
  if(lane==="native"&&withReceipts){
   const state=h,nativeReceipts=Object.create(null);
   if(!state||state.state.binding!==digest||state.state.revision!==h.state.revision)throw Error("V6_NATIVE_ARTIFACT_VIEW_CHANGED");
   for(const [k,j] of Object.entries(state.state.rows)){
    if(!j||j.key!==k||!["DISPATCHED","COPY_OBSERVED"].includes(j.phase))throw Error("V6_NATIVE_ARTIFACT_ROW");
    if(j.phase==="DISPATCHED")continue;
    if(!id(j.objectId)||j.objectId===j.sourceId||nativeReceipts[j.objectId]||artifactView&&artifactView.receipts&&artifactView.receipts[j.objectId]||artifactView&&artifactView.mirrorReceipts&&artifactView.mirrorReceipts[j.objectId])throw Error("V6_NATIVE_ARTIFACT_COLLISION");
    nativeReceipts[j.objectId]=j;
   }
   artifactView={...artifactView,nativeVerifiedBinding:true,nativeWriterId:b.writerId,nativeFolderId:b.folderId,nativeRevision:h.state.revision,nativeReceipts};
  }
  if(lane==="evidence"&&withReceipts){
   const state=h,evidenceReceipts=Object.create(null);
   if(!state||state.state.binding!==digest||state.state.revision!==h.state.revision)throw Error("V6_EVIDENCE_ARTIFACT_VIEW_CHANGED");
   for(const [k,j] of Object.entries(state.state.rows)){
    if(!j||j.key!==k||!id(j.objectId)||j.objectId===j.sourceId||!["WRITE_INTENT","VERIFIED"].includes(j.phase)||evidenceReceipts[j.objectId]||artifactView&&["receipts","nativeReceipts","mirrorReceipts"].some(l=>artifactView[l]&&artifactView[l][j.objectId]))throw Error("V6_EVIDENCE_ARTIFACT_COLLISION");
    evidenceReceipts[j.objectId]=j;
   }
   artifactView={...artifactView,evidenceVerifiedBinding:true,evidenceRevision:h.state.revision,evidenceReceipts};
  }
  if(lane==="reading"&&withReceipts){
   const state=h,readingReceipts=Object.create(null);
   if(!state||state.state.binding!==digest||state.state.revision!==h.state.revision)throw Error("V6_READING_ARTIFACT_VIEW_CHANGED");
   for(const [k,j] of Object.entries(state.state.rows)){
    if(!j||j.key!==k||!id(j.objectId)||j.objectId===j.sourceId||!["WRITE_INTENT","VERIFIED"].includes(j.phase)||j.authority!=="DERIVED_ONLY"||readingReceipts[j.objectId]||artifactView&&["receipts","nativeReceipts","mirrorReceipts","evidenceReceipts"].some(l=>artifactView[l]&&artifactView[l][j.objectId]))throw Error("V6_READING_ARTIFACT_COLLISION");
    readingReceipts[j.objectId]=j;
   }
   artifactView={...artifactView,readingVerifiedBinding:true,readingRevision:h.state.revision,readingReceipts};
  }
 }
 if(artifactView?.sharedNativeReceipts&&Object.keys(artifactView.sharedNativeReceipts).some(k=>["receipts","sharedReceipts","mirrorReceipts","nativeReceipts","evidenceReceipts","readingReceipts"].some(l=>artifactView[l]&&Object.prototype.hasOwnProperty.call(artifactView[l],k))))throw Error("V6_SHARED_NATIVE_ARTIFACT_COLLISION");
 if(artifactView?.sharedReceipts&&Object.keys(artifactView.sharedReceipts).some(k=>["receipts","mirrorReceipts","nativeReceipts","evidenceReceipts","readingReceipts"].some(l=>artifactView[l]&&Object.prototype.hasOwnProperty.call(artifactView[l],k))))throw Error("V6_SHARED_ARTIFACT_COLLISION");
 return {verified,artifactView,catalogPins,recheck:()=>{for(const check of rechecks)check();return true;},...(auditPlacement?{placementRows}:{})};
}

function nsV6InventoryArtifactView_(cfg,withReceipts,auditPlacement=false){
 return readV6ArtifactBindings(NovelV5Store,cfg,{
  privateFolder:function(k,parent){
   var m=novelV5Call_('drive',()=>Drive.Files.get(k,{fields:'id,mimeType,parents,ownedByMe,shared,trashed,driveId',supportsAllDrives:true}));
   if(!m||m.id!==k||m.mimeType!=='application/vnd.google-apps.folder'||m.ownedByMe!==true||m.shared!==false||m.trashed!==false||m.driveId||parent&&(!m.parents||m.parents.length!==1||m.parents[0]!==parent))return false;
   var p=novelV5Call_('drive',()=>Drive.Permissions.list(k,{fields:'nextPageToken,permissions(type,role)',supportsAllDrives:true}));
   return !p.nextPageToken&&p.permissions&&p.permissions.length===1&&p.permissions[0].type==='user'&&p.permissions[0].role==='owner';
  },io:k=>novelV5PrivateIO_(k,cfg.writerId)
 },withReceipts,auditPlacement);
}

function testV6ArtifactBindings(read,S){
 let tests=[],ok=(n,x)=>{if(!x)throw Error(n);tests.push(n)},fail=f=>{try{f();return false}catch(e){return true}};
 const digest=s=>{let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);};
 const b={writerId:"writer",rootId:"root",folderId:"raw",journalFolderId:"journal"},cfg={writerId:"writer",rootId:"root",v6TransferBinding:b};
 const heads=new Map(),objects=new Map();let seq=0,reads=0;
 const io={digest,lock:fn=>fn(),head:k=>heads.get(k)||null,setHead:(k,v)=>heads.set(k,v),put:(scope,v)=>{let k="o"+(++seq);objects.set(k,v);return k;},get:k=>{reads++;return objects.get(k);}};
 const seal=digest(S.canonical(b)),key="a".repeat(64),r={key,objectId:"stage",status:"PRIVATE_VERIFIED",sourceId:"source",sourceVersion:"1",destinationVersion:"1"};
 S.build(io,"v6_transfer_journal").transaction(null,()=>({schema:1,scope:"v6_transfer_journal",revision:0,binding:seal,rows:{[key]:r},receipts:{}}));
 io.setHead("v6_transfer_binding",{digest:seal});
 const env={privateFolder:()=>true,io:()=>io};
 reads=0;const first=read(S,cfg,env,true);ok("bound actual journal view read",first.artifactView.receipts.stage.sourceId==="source");
 ok("full artifact view uses one manifest plus sixteen shards",reads===17&&S.canonical(first.catalogPins.transfer.ptr)===S.canonical(io.head("v6_transfer_journal")));
 ok("artifact snapshot recheck reads only current head and seal, not receipt shards",first.recheck()===true&&reads===17);
 const originalPtr=io.head("v6_transfer_journal");io.setHead("v6_transfer_journal",{id:"other",sha256:"f".repeat(64)});
 ok("artifact head change after snapshot refuses reuse",fail(()=>first.recheck()));io.setHead("v6_transfer_journal",originalPtr);
 io.setHead("v6_transfer_binding",{digest:"f".repeat(64)});ok("artifact seal change after snapshot refuses reuse",fail(()=>first.recheck()));io.setHead("v6_transfer_binding",{digest:seal});
 const changingIO={...io,get:k=>{const raw=io.get(k);if(k===first.catalogPins.transfer.ptr.id)heads.set("v6_transfer_journal",{id:"other",sha256:"f".repeat(64)});return raw;}};
 ok("artifact pointer race invalidates catalog identity",fail(()=>read(S,cfg,{...env,io:()=>changingIO},true)));io.setHead("v6_transfer_journal",first.catalogPins.transfer.ptr);
 ok("inventory step only needs header binding",read(S,cfg,env,false).verified.transfer.verifiedBinding===true&&read(S,cfg,env,false).artifactView===null);
 ok("wrong private folder blocked",fail(()=>read(S,cfg,{...env,privateFolder:()=>false},true)));
 ok("changed root binding blocked",fail(()=>read(S,{...cfg,v6TransferBinding:{...b,rootId:"else"}},env,true)));
 ok("changed stage folder seal blocked",fail(()=>read(S,{...cfg,v6TransferBinding:{...b,folderId:"else"}},env,true)));
 const mb={writerId:"writer",rootId:"root",mirrorId:"mirror",journalFolderId:"placement",anchor:[{id:"mirror",name:"小說"}]},ms=digest(S.canonical(mb)),mk="b".repeat(64),mi={key:mk,operation:"G2D_VERSION_CREATE",objectId:"copy",path:"小說/Test/原稿.txt"},mr={kind:"VERIFIED_MIRROR_VERSION",id:"copy",intentKey:mk,path:mi.path},rk=digest(S.canonical(["V6_MIRROR_VERSION_RECEIPT",mk]));
 S.build(io,"v6_placement_intents").transaction(null,()=>({schema:1,scope:"v6_placement_intents",revision:0,binding:ms,rows:{[mk]:mi,[rk]:mr,["c".repeat(64)]:{key:"c".repeat(64),operation:"G2D_LEGACY_REPAIR",objectId:"repair",path:"小說/Test/修復.txt"}},receipts:{}}));io.setHead("v6_placement_binding",{digest:ms});
 const both=read(S,{...cfg,v6PlacementBinding:mb},env,true).artifactView;
 ok("placement version receipts read independently of transfer stage",both.mirrorReceipts.copy.receipt.id==="copy"&&both.receipts.stage.objectId==="stage");
 ok("reserved legacy repair object retained even without receipt",both.mirrorReceipts.repair.intent.operation==="G2D_LEGACY_REPAIR"&&both.mirrorReceipts.repair.receipt===null);
 ok("placement-only configuration retains version identity",read(S,{writerId:"writer",rootId:"root",v6PlacementBinding:mb},env,true).artifactView.mirrorReceipts.copy.intent.key===mk);
 ok("audit reuses exact already loaded placement snapshot without exposing it to normal calls",read(S,{...cfg,v6PlacementBinding:mb},env,true,true).placementRows[mk].key===mk&&both.placementRows===undefined);
 const as="v6_library_audit",aseal=v6LibraryAuditSeal(S,io,mb),ap={schema:1,binding:aseal,generation:"f".repeat(64),next:1,total:2,complete:false,ref:{id:"report",sha256:"e".repeat(64)},lastComplete:null};
 io.setHead(as,ap);io.setHead(as+"_binding",{digest:aseal});
 ok("sealed audit report scope separately recognized",read(S,{...cfg,v6PlacementBinding:mb},env,false).verified.libraryAudit.verifiedBinding===true);
 heads.delete(as+"_binding");ok("partial audit seal stops inventory",fail(()=>read(S,{...cfg,v6PlacementBinding:mb},env,false)));heads.delete(as);
 const bs="v6_byte_audit",bseal=v6ByteAuditSeal(S,io,mb);io.setHead(bs+"_binding",{digest:bseal});io.setHead(bs,{schema:1,binding:bseal,sequence:0,cursor:null,ref:null});
 ok("fresh byte audit sealed control namespace independently recognized",read(S,{...cfg,v6PlacementBinding:mb},env,false).verified.byteAudit.verifiedBinding===true);
 heads.delete(bs+"_binding");ok("unsealed fresh byte audit namespace rejected",fail(()=>read(S,{...cfg,v6PlacementBinding:mb},env,false)));heads.delete(bs);
 const workScope="v6_work_index_drive",workSeal=digest(S.canonical([mb.writerId,mb.rootId,mb.journalFolderId,"DRIVE"]));
 S.build(io,workScope).transaction(null,()=>({schema:1,scope:workScope,revision:0,binding:workSeal,dispatches:0,rows:{},receipts:{}}));io.setHead(workScope+"_binding",{digest:workSeal});
 ok("sealed work index separately recognized",read(S,{...cfg,v6PlacementBinding:mb},env,false).verified.workDrive.verifiedBinding===true);
 ok("absent optional mirror work index grants no exclusion",!read(S,{...cfg,v6PlacementBinding:mb},env,false).verified.workMirror);
 heads.delete(workScope+"_binding");ok("partial work index seal stops inventory",fail(()=>read(S,{...cfg,v6PlacementBinding:mb},env,false)));io.setHead(workScope+"_binding",{digest:workSeal});
 const nb={writerId:"writer",rootId:"root",folderId:"native",journalFolderId:"nativejournal"},ns=digest(S.canonical(nb)),nk="c".repeat(64),nr={key:nk,phase:"COPY_OBSERVED",sourceId:"source",objectId:"nativecopy",sourceVersion:"1",copyVersion:"1"};
 S.build(io,"v6_native_copy").transaction(null,()=>({schema:1,scope:"v6_native_copy",revision:0,binding:ns,rows:{[nk]:nr},receipts:{}}));io.setHead("v6_native_copy_binding",{digest:ns});
 ok("native copy lineage reads from sealed native journal",read(S,{...cfg,v6NativeBinding:nb},env,true).artifactView.nativeReceipts.nativecopy.sourceId==="source");
 ok("missing native journal seal fails closed",fail(()=>read(S,{...cfg,v6NativeBinding:{...nb,folderId:"other"}},env,true)));
 const eb={writerId:"writer",rootId:"root",folderId:"evidence",journalFolderId:"evidencejournal"},es=digest(S.canonical(eb)),ek="d".repeat(64),er={key:ek,phase:"WRITE_INTENT",sourceId:"source",objectId:"evidencecopy"};
 S.build(io,"v6_native_evidence").transaction(null,()=>({schema:1,scope:"v6_native_evidence",revision:0,binding:es,rows:{[ek]:er},receipts:{}}));io.setHead("v6_native_evidence_binding",{digest:es});
 ok("evidence reserved ID retained even before verification",read(S,{...cfg,v6NativeEvidenceBinding:eb},env,true).artifactView.evidenceReceipts.evidencecopy.phase==="WRITE_INTENT");
 ok("wrong evidence binding stops inventory",fail(()=>read(S,{...cfg,v6NativeEvidenceBinding:{...eb,folderId:"other"}},env,true)));
 const rb={writerId:"writer",rootId:"root",folderId:"reading",journalFolderId:"readingjournal"},rs=digest(S.canonical(rb)),rrk="e".repeat(64),rr={key:rrk,phase:"WRITE_INTENT",sourceId:"source",objectId:"readingcopy",authority:"DERIVED_ONLY"};
 S.build(io,"v6_reading").transaction(null,()=>({schema:1,scope:"v6_reading",revision:0,binding:rs,rows:{[rrk]:rr},receipts:{}}));io.setHead("v6_reading_binding",{digest:rs});
 ok("reading intent identity survives missing marker",read(S,{...cfg,v6ReadingBinding:rb},env,true).artifactView.readingReceipts.readingcopy.phase==="WRITE_INTENT");
 ok("reading seal required",fail(()=>read(S,{...cfg,v6ReadingBinding:{...rb,folderId:"other"}},env,true)));
 heads.delete("v6_transfer_binding");ok("lost seal blocks exclusion",fail(()=>read(S,cfg,env,true)));
 return tests;
}

/* V6 read-only claim snapshot and bounded provider catch-up check. */
function verifyV6ClaimFreshness(ledger,provider,core,artifactView,maxPages=4){
 if(artifactView?.sharedNativePending>0)throw Error("V6_SHARED_NATIVE_UNKNOWN_COPY_REVIEW");
 if(!ledger||ledger.scope!=="user"||ledger.phase!=="LIVE"||ledger.complete!==true||ledger.rosterRefreshRequired||typeof ledger.changeCursor!=="string"||!ledger.changeCursor||!Number.isSafeInteger(maxPages)||maxPages<1||maxPages>16)throw Error("V6_CLAIM_FRESHNESS_INPUT");
 // Current implementation supports the independently checked user corpus only.
 // Do not silently treat newly available shared drives as an empty roster.
 let cursor=null,seen=new Set(),pages=0;
 do{
  if(++pages>maxPages)throw Error("V6_CLAIM_ROSTER_DEFERRED");
  const r=provider.roster(cursor);
  if(!r||!Array.isArray(r.drives)||r.drives.length)throw Error("V6_CLAIM_SHARED_SCOPE_REQUIRED");
  if(r.next!==null&&(typeof r.next!=="string"||!r.next||seen.has(r.next)))throw Error("V6_CLAIM_ROSTER_CURSOR");
  cursor=r.next;if(cursor)seen.add(cursor);
 }while(cursor);
 const canonical=x=>x===null||typeof x!=="object"?JSON.stringify(x):Array.isArray(x)?"["+x.map(canonical).join(",")+"]":"{"+Object.keys(x).sort().map(k=>JSON.stringify(k)+":"+canonical(x[k])).join(",")+"}";
 const identity=r=>[r.id,r.version,r.name,r.mime,r.parents,r.driveId||null,r.shortcut||null,r.originMeta||null];
 cursor=ledger.changeCursor;seen=new Set([cursor]);pages=0;
 do{
  if(++pages>maxPages)throw Error("V6_CLAIM_CHANGES_DEFERRED");
  const p=provider.changes("user",cursor);
  if(!p||!Array.isArray(p.items)||p.incomplete||p.rosterChanged)throw Error("V6_CLAIM_CHANGES_UNVERIFIED");
  for(const item of p.items){
   if(!item||!item.id||item.removed)throw Error("V6_CLAIM_INVENTORY_ADVANCED");
   const old=ledger.rows[item.id];
   if(old&&old.epoch===ledger.epoch&&!["UNAVAILABLE_KEEP_HISTORY","NOT_OBSERVED_IN_SCOPE_KEEP_HISTORY"].includes(old.status)&&canonical(identity(old))===canonical(identity(item)))continue;
   const artifact=core.managedArtifact(item,artifactView);
   if(artifact&&artifact.status==="PRIVATE_REPLICA_VERIFIED")continue;
   throw Error("V6_CLAIM_INVENTORY_ADVANCED");
  }
  if(p.next){if(p.final||typeof p.next!=="string"||seen.has(p.next))throw Error("V6_CLAIM_CHANGE_CURSOR");cursor=p.next;seen.add(cursor);}
  else {if(typeof p.final!=="string"||!p.final)throw Error("V6_CLAIM_CHANGE_TERMINAL");return {inventoryRevision:ledger.revision,epoch:ledger.epoch,observedTerminal:p.final,sharedRosterEmpty:true};}
 }while(true);
}

function novelV6ReadClaimSnapshotUnderLock_(held,mirrorBinding,auditPlacement=false){
 if(typeof held!=="function"||held()!==true)throw Error("V6_CLAIM_LOCK");
 const c=nsRuleInventoryConfig_(),cfg=c.cfg,props=PropertiesService.getScriptProperties(),base=novelV5PrivateIO_(cfg.folderId,cfg.writerId);
 if(props.getProperty("NOVEL_RULE_INVENTORY_STORAGE_BINDING")!==c.storageSeal||!mirrorBinding||mirrorBinding.rootId!==cfg.rootId||mirrorBinding.writerId!==cfg.writerId)throw Error("V6_CLAIM_STORAGE_BINDING");
 const m=novelV5Call_("drive",()=>Drive.Files.get(cfg.folderId,{fields:"id,mimeType,ownedByMe,shared,trashed,driveId",supportsAllDrives:true})),p=novelV5Call_("drive",()=>Drive.Permissions.list(cfg.folderId,{fields:"nextPageToken,permissions(type,role)",supportsAllDrives:true}));
 if(!m||m.id!==cfg.folderId||m.mimeType!=="application/vnd.google-apps.folder"||m.ownedByMe!==true||m.shared!==false||m.trashed!==false||m.driveId||p.nextPageToken||!Array.isArray(p.permissions)||p.permissions.length!==1||p.permissions[0].type!=="user"||p.permissions[0].role!=="owner")throw Error("V6_CLAIM_PRIVATE_INVENTORY");
 const artifact=nsV6InventoryArtifactView_(cfg,true,auditPlacement);cfg.verifiedArtifactBindings=artifact.verified;
 const core=createRuleCore(),api={Files:{list:o=>novelV5Call_("drive",()=>Drive.Files.list(o))},Changes:{getStartPageToken:o=>novelV5Call_("drive",()=>Drive.Changes.getStartPageToken(o)),list:(t,o)=>novelV5Call_("drive",()=>Drive.Changes.list(t,o))},Drives:{list:o=>novelV5Call_("drive",()=>Drive.Drives.list(o))}};
 const provider=c.core.provider(api,cfg),io={...base,lock:fn=>{if(!held())throw Error("V6_CLAIM_LOCK");return fn();},head:k=>base.head("RULE_UPGRADE_"+k),setHead:()=>{throw Error("V6_CLAIM_READ_ONLY");},put:()=>{throw Error("V6_CLAIM_READ_ONLY");}};
 return NovelV5InventoryRuntime.withStore(NovelV5Store,io,store=>{
  const loaded=store.load();if(!loaded)throw Error("V6_CLAIM_LEDGER_MISSING");
  const ledger=loaded.state,check=()=>{if(!held()||props.getProperty("NOVEL_RULE_INVENTORY_STORAGE_BINDING")!==c.storageSeal||JSON.stringify(io.head("inventory_user"))!==JSON.stringify(loaded.ptr))throw Error("V6_CLAIM_SNAPSHOT_CHANGED");artifact.recheck();const observation=verifyV6ClaimFreshness(ledger,provider,core,artifact.artifactView);artifact.recheck();return observation;};
  const observed=check();return {ledger,artifactView:artifact.artifactView,binding:mirrorBinding,observed,recheck:check,catalogIdentity:{inventory:loaded.ptr,artifactPins:artifact.catalogPins,epoch:ledger.epoch},inventoryShards:loaded.manifest.shards.map(r=>r.sha256),diffInventory:(previous,maxBuckets,maxIds)=>{if(!held())throw Error("V6_CLAIM_LOCK");return store.diffRows(previous,loaded,maxBuckets,maxIds);},...(auditPlacement?{placementRows:artifact.placementRows}:{})};
 },true);
}

function testV6ClaimFreshness(verify,core){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},fails=f=>{try{f();return false}catch(e){return true}};
 const item={id:"doc",version:"1",name:"原件.txt",mime:"text/plain",parents:["src"],epoch:"e"},ledger={scope:"user",phase:"LIVE",complete:true,epoch:"e",revision:1,changeCursor:"c",rows:{doc:item}};
 const env={roster:()=>({drives:[],next:null}),changes:()=>({items:[],next:null,final:"c2"})};
 const run=(p=env,l=ledger,v=null,max=4)=>verify(l,p,core,v,max);
 ok("zero shared roster plus terminal change replay",run().observedTerminal==="c2");
 ok("new shared drive blocks user-only claims",fails(()=>run({...env,roster:()=>({drives:[{id:"new"}],next:null})})));
 ok("changed or removed source invalidates snapshot",fails(()=>run({...env,changes:()=>({items:[{...item,version:"2"}],final:"c2"})}))&&fails(()=>run({...env,changes:()=>({items:[{id:"doc",removed:true}],final:"c2"})})));
 ok("identical provider event does not block",run({...env,changes:()=>({items:[{...item,epoch:undefined}],final:"c2"})}).observedTerminal==="c2");
 ok("pagination cycle and missing terminal rejected",fails(()=>run({...env,changes:()=>({items:[],next:"c"})}))&&fails(()=>run({...env,changes:()=>({items:[]})})));
 ok("bounded pagination defers not silently succeeds",fails(()=>run({...env,changes:()=>({items:[],next:"more"})},ledger,null,1)));
 ok("incomplete snapshot cannot be used",fails(()=>run(env,{...ledger,complete:false})));
 const k="a".repeat(64),stage={id:"stage",name:"backup",version:"1",mime:"text/plain",parents:["raw"],originMeta:{ownedByMe:true,shared:false,trashed:false,size:"2",tags:{novelV6Writer:"writer",novelV6Intent:k}}},view={verifiedBinding:true,writerId:"writer",folderId:"raw",receipts:{stage:{status:"PRIVATE_VERIFIED",key:k,objectId:"stage",sourceId:"doc",sourceVersion:"1",destinationVersion:"1",name:"backup",mime:"text/plain",bytes:2,sha256:k,representation:"RAW"}}};
 ok("verified new private replica does not stale independent claims",run({...env,changes:()=>({items:[stage],final:"c2"})},ledger,view).observedTerminal==="c2");
 ok("unverified or modified private replica must be inventoried",fails(()=>run({...env,changes:()=>({items:[stage],final:"c2"})}))&&fails(()=>run({...env,changes:()=>({items:[{...stage,version:"2"}],final:"c2"})},ledger,view)));
 return out;
}


/* novel_sync_v5/apps_script_rule_routes.gs */
function novelV6ReadScopePolicy_(held,initialize){
 // Caller owns the single script writer lock; no nested lock or trigger.
 if(typeof held!=="function"||held()!==true)throw Error("V6_SCOPE_LOCK_REQUIRED");
 const props=PropertiesService.getScriptProperties(),binding=JSON.parse(props.getProperty("NOVEL_V6_SCOPE_POLICY_BINDING")||"null");
 if(!binding||binding.writerId!==ScriptApp.getScriptId())throw Error("V6_SCOPE_WRITER_REQUIRED");
 const key="NOVEL_V6_PUBLIC_SCOPE_SEAL";
 const digest=bytes=>Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,bytes).map(x=>((x+256)%256).toString(16).padStart(2,"0")).join("");
 const io={
  held,meta:id=>novelV5Call_("drive",()=>Drive.Files.get(id,{fields:"id,name,mimeType,parents,version,size,ownedByMe,shared,trashed,driveId",supportsAllDrives:true})),
  ownerOnly:id=>{const p=novelV5Call_("drive",()=>Drive.Permissions.list(id,{fields:"nextPageToken,permissions(type,role)",supportsAllDrives:true}));return !p.nextPageToken&&Array.isArray(p.permissions)&&p.permissions.length===1&&p.permissions[0].type==="user"&&p.permissions[0].role==="owner";},
  read:id=>{const blob=novelV5Call_("blob",()=>DriveApp.getFileById(id).getBlob()),bytes=blob.getBytes();if(bytes.length>1048576)throw Error("V6_SCOPE_POLICY_SIZE");return {text:blob.getDataAsString("UTF-8"),bytes:bytes.length,digest:digest(bytes)};},
  digestText:s=>digest(Utilities.newBlob(s,"application/json").getBytes()),
  getSeal:()=>JSON.parse(props.getProperty(key)||"null"),
  setSeal:s=>{if(!held())throw Error("V6_SCOPE_LOCK_REQUIRED");props.setProperty(key,JSON.stringify(s));}
 };
 const current=createV6ScopeAuthority().readSealedPolicy(io,binding,initialize===true);
 if(props.getProperty("NOVEL_V6_SCOPE_POLICY_BINDING")===null||JSON.stringify(JSON.parse(props.getProperty("NOVEL_V6_SCOPE_POLICY_BINDING")))!==JSON.stringify(binding))throw Error("V6_SCOPE_BINDING_CHANGED");
 return current;
}

/* V6 independent sealed route reader; no installation or authority changes. */
function readV6SealedRouteTable(read,core,io,binding,initialize=false){
 const canonical=x=>x===null||typeof x!=="object"?JSON.stringify(x):Array.isArray(x)?"["+x.map(canonical).join(",")+"]":"{"+Object.keys(x).sort().map(k=>JSON.stringify(k)+":"+canonical(x[k])).join(",")+"}";
 if(typeof io.held!=="function"||io.held()!==true||!binding||binding.writerId!==io.writerId())throw Error("V6_ROUTE_WRITER_LOCK");
 const prior=io.getSeal();
 if(!prior&&initialize!==true)throw Error("V6_ROUTE_SEAL_MISSING");
 if(prior&&initialize===true)throw Error("V6_ROUTE_ALREADY_INITIALIZED");
 if(prior&&prior.writerId!==binding.writerId)throw Error("V6_ROUTE_SEAL_WRITER");
 const current=read({
  meta:k=>{const m=io.meta(k);if(io.ownerOnly(k)!==true)throw Error("V6_ROUTE_PRIVATE_PERMISSIONS");return m;},
  read:k=>{const r=io.read(k);if(!r||typeof r.text!=="string"||r.digest!==io.digestText(r.text))throw Error("V6_ROUTE_DIGEST");return r;}
 },core,binding,prior);
 const seal={...current.seal,writerId:binding.writerId};
 if(io.held()!==true||canonical(io.getSeal())!==canonical(prior))throw Error("V6_ROUTE_SEAL_RACE");
 if(!prior||canonical(prior)!==canonical(seal)){
  io.setSeal(seal);
  if(canonical(io.getSeal())!==canonical(seal))throw Error("V6_ROUTE_SEAL_READBACK");
 }
 return {...current,seal};
}

function novelV6ReadRouteTable_(held,initialize){
 if(typeof held!=="function"||held()!==true)throw Error("V6_ROUTE_WRITER_LOCK");
 const props=PropertiesService.getScriptProperties(),name="NOVEL_V6_ROUTE_TABLE_BINDING",raw=props.getProperty(name),b=JSON.parse(raw||"null"),key="NOVEL_V6_ROUTE_TABLE_SEAL";
 if(!b||b.writerId!==ScriptApp.getScriptId())throw Error("V6_ROUTE_WRITER");
 const digest=bytes=>Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,bytes).map(x=>((x+256)%256).toString(16).padStart(2,"0")).join("");
 const current=readV6SealedRouteTable(readReviewedRouteTable,createRuleCore(),{
  held,writerId:()=>ScriptApp.getScriptId(),
  meta:k=>novelV5Call_("drive",()=>Drive.Files.get(k,{fields:"id,name,mimeType,parents,version,size,ownedByMe,shared,trashed,driveId",supportsAllDrives:true})),
  ownerOnly:k=>{const p=novelV5Call_("drive",()=>Drive.Permissions.list(k,{fields:"nextPageToken,permissions(type,role)",supportsAllDrives:true}));return !p.nextPageToken&&Array.isArray(p.permissions)&&p.permissions.length===1&&p.permissions[0].type==="user"&&p.permissions[0].role==="owner";},
  read:k=>{const b=novelV5Call_("blob",()=>DriveApp.getFileById(k).getBlob()),bytes=b.getBytes();if(bytes.length>1048576)throw Error("V6_ROUTE_SIZE");return {text:b.getDataAsString("UTF-8"),bytes:bytes.length,digest:digest(bytes)};},
  digestText:s=>digest(Utilities.newBlob(s,"application/json").getBytes()),
  getSeal:()=>JSON.parse(props.getProperty(key)||"null"),setSeal:v=>{if(!held())throw Error("V6_ROUTE_WRITER_LOCK");props.setProperty(key,JSON.stringify(v));}
 },b,initialize===true);
 if(props.getProperty(name)!==raw||held()!==true)throw Error("V6_ROUTE_BINDING_CHANGED");
 return current;
}

function testV6SealedRoutes(make,read,core){
 const tests=[],ok=(n,f)=>{if(!f())throw Error(n);tests.push(n)},fails=f=>{try{f();return false}catch(e){return true}};
 const hash=s=>{let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return (h>>>0).toString(16).padStart(8,"0").repeat(8);};
 const binding={fileId:"routes",controlFolderId:"control",writerId:"writer"};
 function fixture(){let f={seal:null,held:true,approved:true,version:"1",table:{schema:1,revision:1,rules:[]},wrongDigest:false};const data=()=>JSON.stringify(f.table);
  f.io={held:()=>f.held,writerId:()=>"writer",getSeal:()=>f.seal,setSeal:s=>{f.seal=s;},meta:k=>({id:k,version:f.version,name:k==="routes"?"NOVEL_RULE_ROUTES.json":"control",mimeType:k==="routes"?"application/json":"application/vnd.google-apps.folder",parents:k==="routes"?["control"]:["root"],ownedByMe:true,shared:false,trashed:false,size:String(data().length)}),ownerOnly:()=>f.approved,read:()=>({text:data(),bytes:data().length,digest:f.wrongDigest?"f".repeat(64):hash(data())}),digestText:hash};
  f.run=(init=false)=>make(read,core,f.io,binding,init);return f;}
 ok("first route seal requires explicit initialization",()=>{let f=fixture();return fails(()=>f.run())&&f.run(true).seal.revision===1&&fails(()=>f.run(true));});
 ok("new approved route revision read and seal without reinstall",()=>{let f=fixture();f.run(true);f.table.revision=2;f.version="2";return f.run().seal.revision===2&&f.seal.revision===2;});
 ok("rollback or same revision changed content blocked",()=>{let f=fixture();f.run(true);f.table.revision=2;f.run();f.table.revision=1;if(!fails(()=>f.run()))return false;f.table.revision=2;f.table.note="different";return fails(()=>f.run());});
 ok("missing seal after initialization never silently accepted",()=>{let f=fixture();f.run(true);f.seal=null;return fails(()=>f.run());});
 ok("owner-only permissions and actual bytes digest required",()=>{let f=fixture();f.approved=false;if(!fails(()=>f.run(true)))return false;f.approved=true;f.wrongDigest=true;return fails(()=>f.run(true));});
 ok("no writer lock or seal persistence failure stops",()=>{let f=fixture();f.held=false;if(!fails(()=>f.run(true)))return false;f.held=true;f.io.setSeal=()=>{};return fails(()=>f.run(true));});
 return tests;
}


/* novel_sync_v5/scope_authority.js */
/* Reusable publication policy. No live grants configured here.
 * Policy and evidence must come from trusted owner-controlled storage and adapters.
 * A model, filename, quoted declaration or root placement cannot authorize publication.
 */
var NovelV5Authority=(function(){
'use strict';
var hash=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
var str=x=>typeof x==='string'&&x.length>0;
function issue(V,registry,policy,source,classification,rep,e){
 V.validate(registry);var key=V.key(source);
 function deny(reason){return {status:'PRIVATE_PENDING',reason};}
 if(!policy||policy.schema!==1||!Number.isSafeInteger(policy.revision)||!Array.isArray(policy.rules)||!e||!rep||!hash(rep.sha256)||!str(rep.label)||!str(rep.mime)||!str(source.version))return deny('POLICY_OR_EVIDENCE_MISSING');
 if(!classification||!['IDENTIFIED','NEW_PROJECT'].includes(classification.status))return deny('CLASSIFICATION_UNRESOLVED');
 var target=classification.projectId?'project:'+classification.projectId:'new:'+String(classification.title||'').normalize('NFKC').trim().toLowerCase();
 if(classification.projectId&&!registry.projects.some(p=>p.id===classification.projectId))return deny('PROJECT_UNKNOWN');
 if(!classification.projectId&&!classification.title)return deny('PROJECT_UNKNOWN');
 if(e.liveVerified!==true||e.key!==key||e.version!==source.version||e.digest!==rep.sha256||e.label!==rep.label||e.mime!==rep.mime||e.scope!=='creative'||e.derived||e.privateData||e.credentials||e.thirdPartyOriginal)return deny('LIVE_SOURCE_OR_SCOPE_UNVERIFIED');
 if(!e.screening||e.screening.passed!==true||e.screening.sha256!==rep.sha256||e.screening.label!==rep.label||e.screening.mime!==rep.mime)return deny('SCREENING_UNVERIFIED');
 if(e.ancestryVerified!==true||!Array.isArray(e.ancestors))return deny('ANCESTRY_UNVERIFIED');
 var denied=policy.rules.some(r=>r.effect==='deny'&&r.provider===source.provider&&r.scope===source.scope&&(r.sourceId===source.id||r.folderId&&e.ancestors.includes(r.folderId)));
 if(denied)return deny('EXPLICIT_DENY');
 var matches=policy.rules.filter(r=>r.effect==='allow'&&r.ownerApproved===true&&r.provider===source.provider&&r.scope===source.scope&&
  (r.sourceId===source.id||r.folderId&&e.ancestors.includes(r.folderId))&&Array.isArray(r.targets)&&r.targets.includes(target)&&
  Array.isArray(r.mimes)&&r.mimes.includes(rep.mime)&&(!r.maxBytes||rep.bytes<=r.maxBytes));
 // Same hash already in the correct public project can be verified without a new public write.
 // It is not an authorization to publish other representations, changed bytes or metadata.
 if(matches.length!==1)return deny(matches.length?'AMBIGUOUS_POLICY':'NO_APPROVED_SCOPE');
 return {status:'GRANT_ISSUED',grant:{allowed:true,key,version:source.version,sha256:rep.sha256,label:rep.label,mime:rep.mime,target,registryRevision:registry.revision,policyRevision:policy.revision,ruleId:matches[0].id}};
}
return {issue};
})();

/* V6 adaptation: continuing owner scope -> exact fresh grant. Historical V5 authority remains available. */
function createV6ScopeAuthority(){
 const id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),hash=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),ver=x=>typeof x==="string"&&/^[0-9]{1,40}$/.test(x);
 const path=x=>typeof x==="string"&&x.startsWith("小說/")&&x.length<=1800&&x.split("/").every(p=>p&&p!=="."&&p!==".."&&!p.startsWith(".")&&!/[\\\u0000-\u001f\u007f]/.test(p));
 const safeDestination=x=>path(x)&&!/(?:^|\/)(?:AGENTS\.md|tools|99_歷史版本|待審原件|核驗清冊|[^/]*衍生閱讀[^/]*)(?:\/|$)|credential|password|secret|api[_ -]?key|oauth|憑證|帳密/i.test(x);
 const nativeKeys=["RAW","NATIVE_TEXT","NATIVE_DOCX"];
 function validate(p){
  if(!p||p.schema!==1||p.repository!=="Secileya/Novel"||p.branch!=="main"||!Number.isSafeInteger(p.revision)||p.revision<1||!Array.isArray(p.rules)||p.rules.length>2000)throw Error("V6_SCOPE_POLICY");
  const seen=new Set();
  for(const r of p.rules){
   if(!r||!id(r.id)||seen.has(r.id)||!["allow","deny"].includes(r.effect)||!["file","folder"].includes(r.kind)||!id(r.sourceId)||typeof r.descendants!=="boolean"||r.kind==="file"&&r.descendants)throw Error("V6_SCOPE_RULE");
   seen.add(r.id);
   if(r.effect==="deny")continue;
   if(r.conflictArchiveApproved!==undefined&&typeof r.conflictArchiveApproved!=="boolean")throw Error("V6_SCOPE_CONFLICT_POLICY");
   if(r.ownerApproved!==true||r.futureAuthorContentApproved!==true||r.publicMetadataApproved!==true||r.authorRightsScopeApproved!==true||!id(r.projectId)||!id(r.lineId)||!id(r.routeKey)||!id(r.parentId)||typeof r.sourceName!=="string"||!r.sourceName||!safeDestination(r.destinationPrefix)||!Array.isArray(r.representations)||!r.representations.length||r.representations.some(x=>!nativeKeys.includes(x))||!Array.isArray(r.mimes)||!r.mimes.length||r.mimes.some(x=>typeof x!=="string"||!x||x.startsWith("application/vnd.google-apps."))||!Number.isSafeInteger(r.maxBytes)||r.maxBytes<1||r.maxBytes>20*1024*1024)throw Error("V6_SCOPE_OWNER_APPROVAL");
  }
  return p;
 }
 function issue(policy,seal,stage,e){
  const deny=reason=>({status:"PRIVATE_PENDING",reason,grant:null});
  validate(policy);
  if(!seal||seal.revision!==policy.revision||!hash(seal.digest)||!stage||stage.authority!=="PRIVATE_STAGE_ONLY"||!id(stage.sourceId)||!ver(stage.sourceVersion)||!hash(stage.sha256)||!safeDestination(stage.path)||!nativeKeys.includes(stage.representation)||!Number.isSafeInteger(stage.bytes)||stage.bytes<0||typeof stage.mime!=="string")return deny("SOURCE_OR_POLICY");
  if(!e||e.liveVerified!==true||e.ancestryVerified!==true||e.sourceId!==stage.sourceId||e.sourceVersion!==stage.sourceVersion||e.sha256!==stage.sha256||e.bytes!==stage.bytes||e.mime!==stage.mime||e.representation!==stage.representation||e.path!==stage.path||e.provider!=="drive"||e.scope!=="user"||e.managedArtifact!==false||e.privateData!==false||e.credentials!==false||e.thirdPartyOriginal!==false||e.parallelPathApproved!==true||!Array.isArray(e.ancestors)||!e.ancestors.length||e.ancestors.some(x=>!x||!id(x.id)||!id(x.parentId)||typeof x.name!=="string")||new Set(e.ancestors.map(x=>x.id)).size!==e.ancestors.length||e.ancestors.some((x,i)=>i>0&&e.ancestors[i-1].parentId!==x.id)||!e.source||e.source.id!==stage.sourceId||e.source.version!==stage.sourceVersion||e.source.parentId!==e.ancestors[0].id||typeof e.source.name!=="string")return deny("LIVE_SOURCE_EVIDENCE");
  const s=e.screening;
  if(!s||s.passed!==true||s.sha256!==stage.sha256||s.mime!==stage.mime||s.representation!==stage.representation||s.bytes!==stage.bytes)return deny("SCREENING_REQUIRED");
  const r=e.route;
  if(!r||r.status!=="ROUTED"||r.authority!=="ROUTING_ONLY"||!Number.isSafeInteger(r.revision)||r.revision<1||!id(r.routeKey)||!id(r.projectId)||!id(r.lineId)||!(stage.path===r.path&&stage.representation===r.representation||stage.representation==="NATIVE_DOCX"&&r.representation==="NATIVE_TEXT"&&r.path.endsWith(".txt")&&stage.path===r.path.slice(0,-4)+".docx"))return deny("ROUTE_EVIDENCE");
  const match=x=>x.kind==="file"?x.sourceId===e.source.id:e.ancestors.some((a,i)=>a.id===x.sourceId&&(x.descendants||i===0));
  if(policy.rules.some(x=>x.effect==="deny"&&match(x)))return deny("EXPLICIT_DENY");
  const matches=policy.rules.filter(x=>{
   if(x.effect!=="allow"||!match(x)||x.projectId!==r.projectId||x.lineId!==r.lineId||x.routeKey!==r.routeKey||!stage.path.startsWith(x.destinationPrefix+"/")||!x.representations.includes(stage.representation)||!x.mimes.includes(stage.mime)||stage.bytes>x.maxBytes)return false;
   const a=x.kind==="file"?e.source:e.ancestors.find(a=>a.id===x.sourceId);
   return a.name===x.sourceName&&a.parentId===x.parentId;
  });
  if(matches.length!==1)return deny(matches.length?"AMBIGUOUS_SCOPE":"NO_APPROVED_SCOPE");
  const chosen=matches[0];
  return {status:"GRANT_ISSUED",grant:{grantKind:"CONTINUING_SCOPE",explicitOwnerApproval:true,futureAuthorContentApproved:true,automaticScreeningPassed:true,metadataReviewed:true,thirdPartyRightsReviewed:true,sourceId:stage.sourceId,sourceVersion:stage.sourceVersion,representation:stage.representation,path:stage.path,sha256:stage.sha256,mime:stage.mime,bytes:stage.bytes,repository:policy.repository,branch:policy.branch,layer:"PARALLEL_SOURCE_ONLY",canonWrite:false,revision:policy.revision,policyDigest:seal.digest,scopeRuleId:chosen.id,routeRevision:r.revision,routeKey:r.routeKey}};
 }
 // A conflict edition is a different exact public destination, so a normal
 // continuing grant is insufficient. The owner must opt in within that scope.
 function issueConflict(policy,seal,stage,e,context,derivePath,digestText){
  const deny=reason=>({status:"PRIVATE_PENDING",reason,grant:null});
  const parent=issue(policy,seal,stage,e);
  if(!parent.grant)return parent;
  const chosen=policy.rules.find(r=>r.id===parent.grant.scopeRuleId);
  if(!chosen||chosen.conflictArchiveApproved!==true)return deny("CONFLICT_SCOPE_NOT_APPROVED");
  if(typeof derivePath!=="function"||typeof digestText!=="function"||!context||context.originalPath!==stage.path||context.sourceId!==stage.sourceId||context.sourceVersion!==stage.sourceVersion||context.representation!==stage.representation||context.sha256!==stage.sha256||context.bytes!==stage.bytes||context.mime!==stage.mime||context.originalBlob!==null&&!/^[a-f0-9]{40}$/.test(context.originalBlob||""))return deny("CONFLICT_CONTEXT");
  const target=derivePath(stage,digestText);
  if(!target||target!==context.archivePath||target===stage.path||!safeDestination(target)||!target.startsWith(chosen.destinationPrefix+"/")||target.slice(0,target.lastIndexOf("/"))!==stage.path.slice(0,stage.path.lastIndexOf("/")))return deny("CONFLICT_DESTINATION");
  const canonical=x=>x===null||typeof x!=="object"?JSON.stringify(x):Array.isArray(x)?"["+x.map(canonical).join(",")+"]":"{"+Object.keys(x).sort().map(k=>JSON.stringify(k)+":"+canonical(x[k])).join(",")+"}";
  const parentGrantDigest=digestText(canonical(parent.grant));if(!hash(parentGrantDigest))throw Error("V6_CONFLICT_GRANT_DIGEST");
  return {status:"GRANT_ISSUED",grant:{...parent.grant,grantKind:"CONTINUING_CONFLICT_SCOPE",path:target,originalPath:stage.path,originalBlob:context.originalBlob,conflictArchiveApproved:true,layer:"PARALLEL_CONFLICT_ONLY",parentGrantDigest}};
 }
 // Deliberate exact folder + version proof, digest and policy revision are
 // independent of the routing table. Owner-approved scope is not derived from text.
 function readPolicy(io,binding,previous){
  if(!binding||!id(binding.fileId)||!id(binding.folderId)||binding.fileId===binding.folderId)throw Error("V6_SCOPE_BINDING");
  const owner=(m,k)=>m&&m.id===k&&m.ownedByMe===true&&m.shared===false&&m.trashed===false&&!m.driveId&&ver(String(m.version))&&!(typeof m.version==="number"&&!Number.isSafeInteger(m.version));
  function observe(){const root=io.meta(binding.folderId),f=io.meta(binding.fileId);if(!owner(root,binding.folderId)||root.mimeType!=="application/vnd.google-apps.folder"||!owner(f,binding.fileId)||f.name!=="NOVEL_V6_PUBLIC_SCOPE.json"||f.mimeType!=="application/json"||!Array.isArray(f.parents)||f.parents.length!==1||f.parents[0]!==binding.folderId||!Number.isSafeInteger(Number(f.size))||Number(f.size)<2||Number(f.size)>1048576||io.ownerOnly(binding.folderId)!==true||io.ownerOnly(binding.fileId)!==true)throw Error("V6_SCOPE_PRIVATE_CONTROL");return [String(root.version),String(f.version),Number(f.size)];}
  const before=observe(),raw=io.read(binding.fileId);
  if(!raw||typeof raw.text!=="string"||raw.bytes!==before[2]||!hash(raw.digest)||raw.digest!==io.digestText(raw.text)||JSON.stringify(before)!==JSON.stringify(observe()))throw Error("V6_SCOPE_READBACK");
  const policy=validate(JSON.parse(raw.text)),seal={fileId:binding.fileId,folderId:binding.folderId,revision:policy.revision,digest:raw.digest};
  if(previous&&(previous.fileId!==seal.fileId||previous.folderId!==seal.folderId||!hash(previous.digest)||!Number.isSafeInteger(previous.revision)||previous.revision>seal.revision||previous.revision===seal.revision&&previous.digest!==seal.digest))throw Error("V6_SCOPE_ROLLBACK_OR_REUSE");
  return {policy,seal,providerVersion:before[1]};
 }
 function readSealedPolicy(io,binding,initialize=false){
  if(typeof io.held!=="function"||io.held()!==true)throw Error("V6_SCOPE_LOCK_REQUIRED");
  const prior=io.getSeal();
  if(!prior&&initialize!==true)throw Error("V6_SCOPE_SEAL_MISSING");
  if(prior&&initialize===true)throw Error("V6_SCOPE_ALREADY_INITIALIZED");
  const current=readPolicy(io,binding,prior);
  // Check again in the same writer lock before accepting a higher revision.
  const check=io.getSeal();
  if(JSON.stringify(check)!==JSON.stringify(prior)||io.held()!==true)throw Error("V6_SCOPE_SEAL_CHANGED");
  if(!prior||prior.revision!==current.seal.revision||prior.digest!==current.seal.digest){
   io.setSeal(current.seal);
   const stored=io.getSeal();
   if(!stored||stored.fileId!==current.seal.fileId||stored.folderId!==current.seal.folderId||stored.revision!==current.seal.revision||stored.digest!==current.seal.digest)throw Error("V6_SCOPE_SEAL_READBACK");
  }
  return current;
 }
 return {validate,issue,issueConflict,readPolicy,readSealedPolicy};
}

function testV6ScopeAuthority(make){
 const A=make(),out=[],test=(n,f)=>{if(!f())throw Error(n);out.push(n);},fails=f=>{try{f();return false}catch(e){return true}};
 const H="a".repeat(64),prefix="小說/作品/01_章節/GEMINI_120章起",r={id:"scope",effect:"allow",kind:"folder",sourceId:"folder",parentId:"root",sourceName:"Gemini",descendants:true,ownerApproved:true,futureAuthorContentApproved:true,publicMetadataApproved:true,authorRightsScopeApproved:true,projectId:"p",lineId:"l",routeKey:"route",destinationPrefix:prefix,representations:["RAW","NATIVE_TEXT","NATIVE_DOCX"],mimes:["text/plain","text/markdown","application/vnd.openxmlformats-officedocument.wordprocessingml.document"],maxBytes:20*1024*1024};
 const policy={schema:1,repository:"Secileya/Novel",branch:"main",revision:1,rules:[r]},seal={revision:1,digest:H};
 const stage={authority:"PRIVATE_STAGE_ONLY",sourceId:"src",sourceVersion:"7",sha256:H,bytes:12,mime:"text/plain",representation:"RAW",path:prefix+"/121_正文_Gemini版.txt"};
 const e={liveVerified:true,ancestryVerified:true,sourceId:"src",sourceVersion:"7",sha256:H,bytes:12,mime:"text/plain",representation:"RAW",path:stage.path,provider:"drive",scope:"user",managedArtifact:false,privateData:false,credentials:false,thirdPartyOriginal:false,parallelPathApproved:true,source:{id:"src",version:"7",name:"121_正文.txt",parentId:"folder"},ancestors:[{id:"folder",parentId:"root",name:"Gemini"}],screening:{passed:true,sha256:H,mime:"text/plain",representation:"RAW",bytes:12},route:{status:"ROUTED",authority:"ROUTING_ONLY",revision:2,routeKey:"route",projectId:"p",lineId:"l",representation:"RAW",path:stage.path}};
 const issue=(p=policy,s=stage,x=e,z=seal)=>A.issue(p,z,s,x);
 test("owner continuing scope issues exact version grant",()=>issue().grant.sourceVersion==="7"&&issue().grant.grantKind==="CONTINUING_SCOPE"&&!issue().grant.contentReviewed);
 test("next chapter automatically eligible under same reviewed scope",()=>{let s={...stage,sourceId:"new",sourceVersion:"1",path:prefix+"/122_正文_Gemini版.txt"};let x={...e,sourceId:s.sourceId,sourceVersion:s.sourceVersion,path:s.path,source:{...e.source,id:s.sourceId,version:s.sourceVersion,name:"122_正文.txt"},route:{...e.route,path:s.path}};return issue(policy,s,x).grant.sourceId==="new";});
 test("new version uses same scope but fresh evidence",()=>issue(policy,{...stage,sourceVersion:"8"},{...e,sourceVersion:"8",source:{...e.source,version:"8"}}).grant.sourceVersion==="8");
 test("route alone cannot authorize",()=>issue({...policy,rules:[]}).grant===null);
 test("scope must expressly authorize future material",()=>fails(()=>issue({...policy,rules:[{...r,futureAuthorContentApproved:false}]})));
 test("explicit deny wins",()=>issue({...policy,rules:[r,{id:"denied",effect:"deny",kind:"file",sourceId:"src",descendants:false}]}).reason==="EXPLICIT_DENY");
 test("revoke stops new grant",()=>issue({...policy,revision:2,rules:[]},stage,e,{revision:2,digest:H}).grant===null);
 test("moved or renamed anchor refused",()=>issue(policy,stage,{...e,ancestors:[{...e.ancestors[0],name:"other"}]}).grant===null);
 test("managed copy not eligible",()=>issue(policy,stage,{...e,managedArtifact:true}).grant===null);
 test("different target line refused",()=>issue(policy,stage,{...e,route:{...e.route,lineId:"other"}}).grant===null);
 test("new version needs fresh bytes evidence",()=>issue(policy,{...stage,sourceVersion:"8"}).grant===null);
 test("private content or unverified rights stays private",()=>issue(policy,stage,{...e,privateData:true}).grant===null&&issue(policy,stage,{...e,thirdPartyOriginal:true}).grant===null);
 test("stale screen cannot authorize changed bytes",()=>issue(policy,{...stage,sha256:"b".repeat(64)},{...e,sha256:"b".repeat(64)}).grant===null);
 test("two matching grants remain ambiguous",()=>issue({...policy,rules:[r,{...r,id:"scope2"}]}).reason==="AMBIGUOUS_SCOPE");
 test("unclassified stage excluded",()=>issue(policy,{...stage,authority:"PRIVATE_UNCLASSIFIED_ONLY"}).grant===null);
 test("reviewed subtree descendants only",()=>{const x={...e,source:{...e.source,parentId:"sub"},ancestors:[{id:"sub",parentId:"folder",name:"Chapter"},...e.ancestors]};return issue(policy,stage,x).grant!==null&&issue({...policy,rules:[{...r,descendants:false}]},stage,x).grant===null;});
 const str=JSON.stringify(policy),folder={id:"control",version:"1",mimeType:"application/vnd.google-apps.folder",ownedByMe:true,shared:false,trashed:false},file={...folder,id:"policy",name:"NOVEL_V6_PUBLIC_SCOPE.json",mimeType:"application/json",parents:["control"],size:String(str.length)};
 const io={meta:k=>k==="control"?folder:file,ownerOnly:()=>true,read:()=>({text:str,bytes:str.length,digest:H}),digestText:()=>H},binding={fileId:"policy",folderId:"control"};
 const read=A.readPolicy(io,binding,null);
 test("private policy seal and version verified",()=>read.seal.digest===H&&read.providerVersion==="1");
 test("rollback and reused revision denied",()=>fails(()=>A.readPolicy(io,binding,{...read.seal,revision:2}))&&fails(()=>A.readPolicy(io,binding,{...read.seal,digest:"b".repeat(64)})));
 test("public scope policy file rejected",()=>fails(()=>A.readPolicy({...io,ownerOnly:()=>false},binding,null)));
 let saved=null,held=true;const store={...io,held:()=>held,getSeal:()=>saved,setSeal:v=>{saved=JSON.parse(JSON.stringify(v));}};
 test("normal scope read fails if seal lost",()=>fails(()=>A.readSealedPolicy(store,binding)));
 test("one explicit initialization then repeated reads",()=>A.readSealedPolicy(store,binding,true).seal.digest===H&&A.readSealedPolicy(store,binding).seal.digest===H&&fails(()=>A.readSealedPolicy(store,binding,true)));
 test("scope write guard requires lock",()=>{held=false;const yes=fails(()=>A.readSealedPolicy(store,binding));held=true;return yes;});
 saved=null;test("failed seal persistence fails closed",()=>fails(()=>A.readSealedPolicy({...store,setSeal:()=>{}},binding,true)));
 const alt=prefix+"/121_正文_Gemini版_Drive異版_v7_aaaaaaaaaaaaaaaaaaaaaaaa.txt",ct={originalPath:stage.path,archivePath:alt,sourceId:stage.sourceId,sourceVersion:stage.sourceVersion,representation:stage.representation,sha256:stage.sha256,bytes:stage.bytes,mime:stage.mime,originalBlob:"a".repeat(40)},opt={...policy,rules:[{...r,conflictArchiveApproved:true}]};
 const conflict=(p=opt,x=ct,z=e)=>A.issueConflict(p,seal,stage,z,x,()=>alt,()=>H);
 test("continuing grant alone does not authorize conflict editions",()=>conflict(policy).reason==="CONFLICT_SCOPE_NOT_APPROVED");
 test("opted in scope issues exact separate non Canon conflict grant",()=>{let g=conflict().grant;return g&&g.path===alt&&g.originalPath===stage.path&&g.layer==="PARALLEL_CONFLICT_ONLY"&&g.parentGrantDigest===H&&g.canonWrite===false;});
 test("substituted conflict path denied",()=>conflict(opt,{...ct,archivePath:prefix+"/other.txt"}).grant===null);
 test("revoked or stale source does not get conflict grant",()=>conflict({...opt,rules:[]}).grant===null&&conflict(opt,ct,{...e,sourceVersion:"8"}).grant===null);
 return out;
}

/* V6 live publication control: sealed policies + independent claims + verified stage + conservative text screening. */
function createV6PublicationControl(core,format,authority,placement,env,b){
 const canon=x=>x===null||typeof x!=="object"?JSON.stringify(x):Array.isArray(x)?"["+x.map(canon).join(",")+"]":"{"+Object.keys(x).sort().map(k=>JSON.stringify(k)+":"+canon(x[k])).join(",")+"}";
 const same=(a,z)=>canon(a)===canon(z),id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x);
 const denied=/credential|password|secret|api[_ -]?key|oauth|私密|憑證|密鑰|帳密/i;
 if(!b||!id(b.rootId)||!id(b.folderId)||!id(b.writerId)||!Array.isArray(b.excludedIds)||b.excludedIds.some(x=>!id(x)))throw Error("V6_PUBLIC_CONTROL_BINDING");
 let snapshot=null,index=null,routeSeal=null;
 function locked(){if(env.held()!==true)throw Error("V6_PUBLIC_CONTROL_LOCK");}
 function checkedIndex(){
  locked();const r=env.readRoute();if(!r||!r.table||!r.seal||r.seal.revision!==r.table.revision)throw Error("V6_PUBLIC_ROUTE_REQUIRED");
  if(!snapshot){snapshot=env.readSnapshot();if(!snapshot||!snapshot.binding||snapshot.binding.rootId!==b.rootId||snapshot.binding.writerId!==b.writerId||typeof snapshot.recheck!=="function")throw Error("V6_PUBLIC_SNAPSHOT");}
  const fresh=snapshot.recheck();
  if(!fresh||fresh.sharedRosterEmpty!==true||fresh.inventoryRevision!==snapshot.ledger.revision||fresh.epoch!==snapshot.ledger.epoch)throw Error("V6_PUBLIC_CLAIM_FRESHNESS");
  if(!routeSeal||!same(routeSeal,r.seal)){index=env.buildIndex(core,format,snapshot.ledger,r.table,snapshot.binding,snapshot.artifactView);routeSeal=r.seal;}
  return index;
 }
 function metadataMatch(m,r){
  return m&&r&&m.id===r.id&&m.version===r.version&&m.name===r.name&&m.mime===r.mime&&same(m.parents,r.parents)&&m.ownedByMe===true&&m.shared===false&&m.trashed===false&&!m.driveId&&!denied.test(m.name)&&!b.excludedIds.includes(m.id)&&m.id!==b.folderId;
 }
 function observe(s){
  const ix=checkedIndex(),entry=ix.source(s.sourceId),claim=ix.claim(s.path,s);
  if(!entry||!claim)return null;
  const m=env.meta(s.sourceId),root=env.meta("root");
  if(!metadataMatch(m,entry.meta)||m.canDownload!==true||!root||root.id!==b.rootId||root.trashed!==false)return null;
  const marked=x=>Object.keys(x.appProperties||{}).some(k=>/^novel(?:V5|V6|Rule)/.test(k));
  if(marked(m)||core.managedArtifact(entry.meta,snapshot.artifactView))return null;
  const ancestors=[];
  for(const a of entry.ancestors){
   const v=env.meta(a.id);
   if(!metadataMatch(v,a)||marked(v)||v.id===snapshot.binding.mirrorId||!Array.isArray(v.parents)||v.parents.length!==1)return null;
   ancestors.push({id:v.id,parentId:v.parents[0],name:v.name});
  }
  if(!ancestors.length||ancestors[ancestors.length-1].parentId!==b.rootId||m.parents[0]!==ancestors[0].id)return null;
  const control=env.privateControl(s.sourceId);
  if(!control||control.privateApproved!==true||!same(control.route,entry.route))return null;
  return {ix,entry,claim,m,ancestors,control};
 }
 function textScreen(s,bytes){
  // Only reviewed text lanes automatically screened. Binary formats and native
  // companion exports need independent content/attachment review; never infer
  // third-party rights or absence of all sensitive material from a regex.
  if(!["text/plain","text/markdown","text/csv","text/tab-separated-values","application/json"].includes(s.mime)||!["RAW","NATIVE_TEXT"].includes(s.representation))return false;
  if(!bytes||bytes.length!==s.bytes||env.digestBytes(bytes)!==s.sha256)return false;
  const text=env.decodeUtf8Exact(bytes);
  if(typeof text!=="string"||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(text))return false;
  return !/(?:-----BEGIN [A-Z ]*PRIVATE KEY-----|(?:sk-proj-|ghp_|github_pat_|AIza)[A-Za-z0-9_-]{16,}|(?:api[_ -]?key|access[_ -]?token|client[_ -]?secret|refresh[_ -]?token|password|密碼|密鑰|憑證)\s*[:=]\s*["']?[^\s"']{6,}|[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,})/i.test(text);
 }
 function stageBytes(s){
  const j=env.readReceipt(s.key);
  if(!j||j.status!=="PRIVATE_VERIFIED"||j.key!==s.key||j.objectId!==s.objectId||j.destinationVersion!==s.destinationVersion||j.sourceId!==s.sourceId||j.sourceVersion!==s.sourceVersion||j.representation!==s.representation||j.path!==s.path||j.mime!==s.mime||j.sha256!==s.sha256||j.bytes!==s.bytes||!env.checkPrivateBinding())return null;
  const o=env.readPrivate(j.objectId),m=o&&o.meta;
  if(!m||m.id!==j.objectId||m.version!==j.destinationVersion||m.name!==j.name||m.mime!==j.mime||m.ownedByMe!==true||m.shared!==false||m.trashed!==false||m.driveId||!same(m.parents,[b.folderId])||!m.appProperties||m.appProperties.novelV6Writer!==b.writerId||m.appProperties.novelV6Intent!==j.key||!o.bytes||o.bytes.length!==s.bytes||env.digestBytes(o.bytes)!==s.sha256)return null;
  return o.bytes;
 }
 function evidence(s){
  const o=observe(s);if(!o)return null;
  const scope=env.readScope(),bytes=stageBytes(s);
  if(!scope||!scope.policy||!scope.seal||!textScreen(s,bytes))return null;
  // These declarations derive from explicitly approved author-content scope;
  // they are not a claim that automatic screening can establish authorship.
  const e={liveVerified:true,ancestryVerified:true,sourceId:s.sourceId,sourceVersion:s.sourceVersion,sha256:s.sha256,bytes:s.bytes,mime:s.mime,representation:s.representation,path:s.path,provider:"drive",scope:"user",managedArtifact:false,privateData:false,credentials:false,thirdPartyOriginal:false,parallelPathApproved:true,source:{id:o.m.id,version:o.m.version,name:o.m.name,parentId:o.m.parents[0]},ancestors:o.ancestors,screening:{passed:true,sha256:s.sha256,mime:s.mime,representation:s.representation,bytes:s.bytes},route:o.entry.route};
  const g=authority.issue(scope.policy,scope.seal,s,e).grant;
  const rule=g&&scope.policy.rules.find(r=>r.id===g.scopeRuleId);
  if(!rule||rule.automaticTextScreeningApproved!==true||rule.privateDataScopeApproved!==true)return null;
  const latest=env.meta(s.sourceId);
  if(!metadataMatch(latest,o.entry.meta)||latest.canDownload!==true||!same(latest.appProperties||{},o.m.appProperties||{}))return null;
  return {scope,e,g,rule,o};
 }
 function publicationGrant(s){const x=evidence(s);return x?x.g:null;}
 function claim(path,s){
  const x=evidence(s);
  if(!x||path!==s.path)return null;
  // Use only the exact rule that issued this grant, never another rule with
  // broader update rights. Both claim and grant are regenerated before write.
  return {...x.o.claim,managedUpdateApproved:x.rule.managedUpdateApproved===true,scopeRuleId:x.rule.id,scopeRevision:x.scope.seal.revision,scopeDigest:x.scope.seal.digest};
 }
 function sourceIdentityCurrent(s,m,c){const o=observe(s);return !!(o&&metadataMatch(m,o.entry.meta)&&same(c.route,o.entry.route));}
 function conflictGrant(s,ct){const x=evidence(s);return x?authority.issueConflict(x.scope.policy,x.scope.seal,s,x.e,ct,placement.conflictPath,env.digestText).grant:null;}
 function conflictClaim(s,ct){const o=observe(s);return o?o.ix.alternateClaim(s,ct,placement.conflictPath,env.digestText):null;}
 return {publicationGrant,claim,sourceIdentityCurrent,conflictGrant,conflictClaim};
}

function testV6PublicationControl(make,R,F,A,P,build){
 const out=[],ok=(n,f)=>{if(!f())throw Error(n);out.push(n)};
 const H="a".repeat(64),prefix="小說/Test/01_章節/GEMINI_120章起",path=prefix+"/121_章_Gemini版.txt",key="b".repeat(64),raw=[65,66],s={authority:"PRIVATE_STAGE_ONLY",sourceId:"doc",sourceVersion:"1",representation:"RAW",path,mime:"text/plain",sha256:H,bytes:2,objectId:"stage",destinationVersion:"1",key};
 const b={writerId:"writer",rootId:"root",folderId:"raw",excludedIds:["raw","journal","mirror"]};
 const folder=(id,name,parent)=>({id,name,mime:"application/vnd.google-apps.folder",version:"1",parents:[parent],epoch:"e",ownedByMe:true,shared:false,trashed:false});
 const m={id:"doc",name:"121_章.txt",mime:"text/plain",version:"1",parents:["src"],epoch:"e",ownedByMe:true,shared:false,trashed:false,canDownload:true};
 const table={schema:1,revision:1,rules:[{key:"route",kind:"folder",sourceId:"src",parentId:"root",sourceName:"Gemini",destination:prefix,layout:"chapter",format:"auto",reviewed:true,projectId:"p",lineId:"l",edition:"parallel",firstChapter:120}]};
 function fixture(){
  let f={live:{doc:{...m},src:folder("src","Gemini","root"),root:{id:"root",trashed:false}},text:"AB",receipt:{...s,status:"PRIVATE_VERIFIED",name:"rawstage"},scope:{schema:1,repository:"Secileya/Novel",branch:"main",revision:1,rules:[{id:"scope",effect:"allow",kind:"folder",sourceId:"src",parentId:"root",sourceName:"Gemini",descendants:false,ownerApproved:true,futureAuthorContentApproved:true,publicMetadataApproved:true,authorRightsScopeApproved:true,automaticTextScreeningApproved:true,privateDataScopeApproved:true,managedUpdateApproved:true,conflictArchiveApproved:true,projectId:"p",lineId:"l",routeKey:"route",destinationPrefix:prefix,representations:["RAW"],mimes:["text/plain"],maxBytes:1024}]},fresh:true};
  const rows={doc:{...m},src:{...f.live.src},mirror:folder("mirror","小說","root")},ledger={scope:"user",phase:"LIVE",complete:true,epoch:"e",revision:1,rows},binding={rootId:"root",writerId:"writer",mirrorId:"mirror",anchor:[{id:"mirror",name:"小說"}]};
  const route=R.resolve(table,m,rows);
  const env={held:()=>true,readRoute:()=>({table,seal:{revision:1,digest:H}}),readScope:()=>({policy:f.scope,seal:{revision:f.scope.revision,digest:H}}),readSnapshot:()=>({ledger,binding,artifactView:null,recheck:()=>f.fresh?{sharedRosterEmpty:true,inventoryRevision:1,epoch:"e"}:null}),buildIndex:build,meta:k=>f.live[k],privateControl:()=>({privateApproved:true,route}),readReceipt:()=>f.receipt,checkPrivateBinding:()=>true,readPrivate:()=>({meta:{id:"stage",version:"1",name:"rawstage",mime:"text/plain",ownedByMe:true,shared:false,trashed:false,parents:["raw"],appProperties:{novelV6Writer:"writer",novelV6Intent:key}},bytes:raw}),digestBytes:()=>H,digestText:()=>H,decodeUtf8Exact:()=>f.text};
  f.control=make(R,F,A,P,env,b);return f;
 }
 ok("actual route and inventory plus exact receipt yield continuing grant",()=>{let f=fixture(),g=f.control.publicationGrant(s);return g&&g.sourceId==="doc"&&g.sha256===H&&f.control.claim(path,s).managedUpdateApproved===true;});
 ok("owner text screening opt-in required",()=>{let f=fixture();f.scope.rules[0].automaticTextScreeningApproved=false;return f.control.publicationGrant(s)===null;});
 ok("actual live source version and moved ancestor rejected",()=>{let f=fixture();f.live.doc.version="2";if(f.control.publicationGrant(s)!==null)return false;f=fixture();f.live.src.parents=["else"];return f.control.publicationGrant(s)===null;});
 ok("actual staged receipt mismatch rejected",()=>{let f=fixture();f.receipt.sha256=key;return f.control.publicationGrant(s)===null;});
 ok("credential-like content never automatically granted",()=>{let f=fixture();f.text="api_key = abcdefghijkl";return f.control.publicationGrant(s)===null;});
 ok("revocation after earlier grant prevents next grant",()=>{let f=fixture();if(!f.control.publicationGrant(s))return false;f.scope.rules=[];return f.control.publicationGrant(s)===null;});
 ok("managed source marker rejected even if not in old ledger",()=>{let f=fixture();f.live.doc.appProperties={novelV6Intent:key};return f.control.publicationGrant(s)===null;});
 ok("explicit conflict scope uses same real evidence and exact derived path",()=>{let f=fixture(),ct={originalPath:path,archivePath:P.conflictPath(s,()=>H),sourceId:s.sourceId,sourceVersion:s.sourceVersion,representation:s.representation,sha256:H,bytes:2,mime:s.mime,originalBlob:null};return f.control.conflictGrant(s,ct).path===ct.archivePath&&f.control.conflictClaim(s,ct).conflict===false;});
 ok("other MIME rule cannot lend managed update permission",()=>{let f=fixture(),r=f.scope.rules[0];r.managedUpdateApproved=false;f.scope.rules.push({...r,id:"other",mimes:["text/markdown"],managedUpdateApproved:true});return f.control.publicationGrant(s).scopeRuleId==="scope"&&f.control.claim(path,s).managedUpdateApproved===false;});
 return out;
}


/* novel_sync_v5/forward_git.js */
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

/* V6 adaptation: atomic expectedHeadOid GraphQL write candidate. Historical V5 writer unchanged. */
function createV6GitWriter(env,b){
 const h40=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x),h64=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
 const valid=p=>typeof p==="string"&&p.length<=1800&&p.startsWith("小說/")&&p.split("/").length>=3&&p.split("/").every(x=>x&&x!=="."&&x!==".."&&!x.startsWith(".")&&!/[\\\u0000-\u001f\u007f]/.test(x));
 if(!b||b.repository!=="Secileya/Novel"||b.branch!=="main"||b.enabled!==true||b.ownerApproved!==true||!Number.isSafeInteger(b.maxBytes)||b.maxBytes<1||b.maxBytes>20*1024*1024)throw Error("V6_GIT_WRITE_BINDING");
 const held=()=>{if(env.held()!==true)throw Error("V6_GIT_WRITER_LOCK");};
 function head(){held();const c=env.reader.head();if(!h40(c))throw Error("V6_GIT_HEAD");return c;}
 function entry(commit,path){held();if(!h40(commit)||!valid(path))throw Error("V6_GIT_PATH");const e=env.reader.locate(commit,path);if(e===null)return null;if(!e||e.commit!==commit||e.path!==path||e.mode!=="100644"||!h40(e.blob)||!Number.isSafeInteger(e.bytes)||e.bytes<0||e.bytes>b.maxBytes)throw Error("V6_GIT_ENTRY");return e;}
 function at(commit,path){
  const e=entry(commit,path);if(!e)return null;
  const bytes=env.raw(e.blob);
  if(!bytes||bytes.length!==e.bytes||env.gitBlob(bytes)!==e.blob)throw Error("V6_GIT_RAW_READBACK");
  const sha256=env.digestBytes(bytes);if(!h64(sha256))throw Error("V6_GIT_SHA256");
  return {...e,bytes,sha256};
 }
 function readGit(path){const c=head(),r=at(c,path);if(head()!==c)throw Error("V6_GIT_READ_RACE");return r;}
 function pathHasHistory(path){if(!valid(path)||typeof env.history!=="function")throw Error("V6_GIT_HISTORY_REQUIRED");const c=head(),r=env.history(c,path);if(typeof r!=="boolean"||head()!==c)throw Error("V6_GIT_HISTORY_UNVERIFIED");return r;}
 function write(x,guard,mode){
  held();
  if(!x||!valid(x.path)||!h40(x.expectedHead)||!h64(x.sha256)||typeof x.mime!=="string"||x.mime.startsWith("application/vnd.google-apps.")||!x.bytes||!Number.isSafeInteger(x.bytes.length)||x.bytes.length>b.maxBytes||env.digestBytes(x.bytes)!==x.sha256||typeof guard!=="function")throw Error("V6_GIT_WRITE_REQUEST");
  const wanted=env.gitBlob(x.bytes);if(!h40(wanted))throw Error("V6_GIT_BLOB");
  if(mode==="CREATE"&&x.expectedAbsent!==true||mode==="UPDATE"&&(!h40(x.expectedBlob)||x.expectedBlob===wanted))throw Error("V6_GIT_WRITE_MODE");
  if(head()!==x.expectedHead)throw Error("V6_GIT_HEAD_CHANGED");
  const prior=entry(x.expectedHead,x.path);
  if(mode==="CREATE"?prior!==null:!prior||prior.blob!==x.expectedBlob)throw Error("V6_GIT_DESTINATION_CHANGED");
  env.reserve(x.bytes.length);const contents=env.base64(x.bytes);
  if(typeof contents!=="string"||contents.length!==4*Math.ceil(x.bytes.length/3)||!/^[A-Za-z0-9+/]*={0,2}$/.test(contents))throw Error("V6_GIT_BASE64");
  // No loose public objects, no force push, no deletions. FileAddition is
  // replace-capable, so absence/old blob MUST be verified at expectedHead.
  // The provider atomically compares that same expectedHeadOid.
  if(guard(x,mode)!==true)throw Error("V6_GIT_FINAL_AUTHORITY");
  held();if(head()!==x.expectedHead)throw Error("V6_GIT_HEAD_CHANGED");
  const input={branch:{repositoryNameWithOwner:b.repository,refName:"refs/heads/"+b.branch},expectedHeadOid:x.expectedHead,message:{headline:mode==="CREATE"?"V6 preserve approved source":"V6 update verified parallel source"},fileChanges:{additions:[{path:x.path,contents}]}};
  const response=env.commit(input);
  const oid=response&&response.oid;if(!h40(oid)||oid===x.expectedHead)throw Error("V6_GIT_WRITE_RESPONSE");
  const r=at(oid,x.path);
  if(!r||r.blob!==wanted||r.sha256!==x.sha256||r.bytes.length!==x.bytes.length)throw Error("V6_GIT_COMMIT_READBACK");
  const current=readGit(x.path);
  if(!current||current.blob!==wanted||current.sha256!==x.sha256)throw Error("V6_GIT_WRITE_HISTORICAL_REVIEW");
  return {...current,writeCommit:oid,previousCommit:x.expectedHead,previousBlob:prior?prior.blob:null};
 }
 return {head,readGit,readAt:at,inspectAt:entry,pathHasHistory,gitBlob:env.gitBlob,createOnly:(x,g)=>write(x,g,"CREATE"),updateOnly:(x,g)=>write(x,g,"UPDATE")};
}

function novelV6GitWriterFromGas_(binding,held,budget,token,reader){
 // Token is supplied by existing private runtime, never returned or logged.
 const digest=(algorithm,bytes)=>Utilities.computeDigest(algorithm,bytes).map(x=>((x+256)%256).toString(16).padStart(2,"0")).join("");
 const gitBlob=bytes=>digest(Utilities.DigestAlgorithm.SHA_1,Utilities.newBlob("blob "+bytes.length+"\u0000").getBytes().concat(Array.from(bytes)));
 function req(url,method,payload){
  if(held()!==true||typeof token()!=="string"||!token())throw Error("V6_GIT_RUNTIME_AUTH");
  const opts={method,headers:{Authorization:"Bearer "+token(),Accept:"application/vnd.github+json","X-GitHub-Api-Version":"2022-11-28"},muteHttpExceptions:true,followRedirects:false};
  if(payload!==undefined){opts.contentType="application/json";opts.payload=JSON.stringify(payload);}
  const r=budget.call("fetch",()=>UrlFetchApp.fetch(url,opts)),code=r.getResponseCode();
  budget.http(code,r.getAllHeaders());if(code!==200)throw Error("V6_GIT_HTTP_"+code);
  return JSON.parse(r.getContentText());
 }
 function raw(blob){const r=req("https://api.github.com/repos/Secileya/Novel/git/blobs/"+blob,"get");if(!r||r.sha!==blob||r.encoding!=="base64"||typeof r.content!=="string")throw Error("V6_GIT_BLOB_RESPONSE");const bytes=Utilities.base64Decode(r.content.replace(/\s/g,""));if(r.size!==bytes.length)throw Error("V6_GIT_BLOB_SIZE");return bytes;}
 return createV6GitWriter({held,reader,raw,gitBlob,history:(commit,path)=>{const r=req("https://api.github.com/repos/Secileya/Novel/commits?sha="+encodeURIComponent(commit)+"&path="+encodeURIComponent(path)+"&per_page=1","get");if(!Array.isArray(r)||r.some(x=>!x||!/^[a-f0-9]{40}$/.test(x.sha||"")))throw Error("V6_GIT_HISTORY_RESPONSE");return r.length>0;},digestBytes:b=>digest(Utilities.DigestAlgorithm.SHA_256,b),base64:b=>Utilities.base64Encode(b),reserve:n=>budget.reserve({fetch:12},3000),commit:input=>{
  const r=req("https://api.github.com/graphql","post",{query:"mutation V6Commit($input:CreateCommitOnBranchInput!){createCommitOnBranch(input:$input){commit{oid}}}",variables:{input}});
  if(!r||r.errors&&r.errors.length||!r.data||!r.data.createCommitOnBranch||!r.data.createCommitOnBranch.commit)throw Error("V6_GIT_GRAPHQL_REJECTED");
  return r.data.createCommitOnBranch.commit;
 }},binding);
}

function testV6GitWriter(make){
 const checks=[],ok=(n,f)=>{if(!f())throw Error(n);checks.push(n)},fails=f=>{try{f();return false}catch(e){return true}};
 const H="a".repeat(64),OLDH="b".repeat(64),G="c".repeat(40),OLD="d".repeat(40),C="e".repeat(40),NEXT="f".repeat(40),OTHER="1".repeat(40),path="小說/作品/01_章節/121_正文.txt",raw=[1,2,3],old=[4,5,6];
 const b={repository:"Secileya/Novel",branch:"main",enabled:true,ownerApproved:true,maxBytes:20*1024*1024};
 const x={path,expectedHead:C,expectedAbsent:true,bytes:raw,sha256:H,mime:"text/plain"};
 function fixture(existing=false){
  const f={head:C,tree:new Map([[C,existing?OLD:null]]),calls:0,held:true,grant:true,mode:"100644"};
  const env={held:()=>f.held,reader:{head:()=>f.head,locate:(c,p)=>{const blob=f.tree.get(c);return blob?{commit:c,path:p,mode:f.mode,blob,bytes:3}:null}},raw:sha=>sha===G?raw:old,gitBlob:bytes=>bytes[0]===1?G:OLD,digestBytes:bytes=>bytes[0]===1?H:OLDH,base64:()=>"AQID",reserve:()=>{},commit:i=>{f.calls++;f.input=i;if(i.expectedHeadOid!==f.head)throw Error("atomic conflict");f.tree.set(NEXT,G);f.head=NEXT;return {oid:NEXT}}};
  f.env=env;f.w=make(env,b);f.guard=()=>f.grant;return f;
 }
 ok("create-only exact commit and raw readback",()=>{let f=fixture(),r=f.w.createOnly(x,f.guard);return r.blob===G&&r.writeCommit===NEXT&&r.previousBlob===null&&f.input.expectedHeadOid===C&&f.input.fileChanges.additions[0].contents==="AQID"&&!f.input.fileChanges.deletions;});
 ok("existing path cannot be replaced by create",()=>{let f=fixture(true);return fails(()=>f.w.createOnly(x,f.guard))&&f.calls===0;});
 ok("update checks exact old blob and expected head",()=>{let f=fixture(true),r=f.w.updateOnly({...x,expectedBlob:OLD},f.guard);return r.previousBlob===OLD&&r.blob===G&&f.tree.get(C)===OLD;});
 ok("wrong update baseline rejected",()=>{let f=fixture(true);return fails(()=>f.w.updateOnly({...x,expectedBlob:"2".repeat(40)},f.guard))&&f.calls===0;});
 ok("update never creates missing file",()=>{let f=fixture();return fails(()=>f.w.updateOnly({...x,expectedBlob:OLD},f.guard))&&f.calls===0;});
 ok("head race blocked at provider CAS",()=>{let f=fixture(),c=f.env.commit;f.env.commit=i=>{f.head=OTHER;return c(i)};return fails(()=>f.w.createOnly(x,f.guard))&&!f.tree.has(NEXT);});
 ok("late revocation no mutation",()=>{let f=fixture();f.grant=false;return fails(()=>f.w.createOnly(x,f.guard))&&f.calls===0;});
 ok("network lost response not blindly repeated",()=>{let f=fixture(),c=f.env.commit;f.env.commit=i=>{c(i);throw Error("lost")};return fails(()=>f.w.createOnly(x,f.guard))&&f.w.readGit(path).blob===G&&f.calls===1;});
 ok("readback tampering rejected",()=>{let f=fixture();f.env.raw=()=>old;return fails(()=>f.w.createOnly(x,f.guard));});
 ok("nonregular file rejected",()=>{let f=fixture(true);f.mode="120000";return fails(()=>f.w.updateOnly({...x,expectedBlob:OLD},f.guard))&&f.calls===0;});
 ok("path escape rejected",()=>{let f=fixture();return fails(()=>f.w.createOnly({...x,path:"小說/../AGENTS.md"},f.guard))&&f.calls===0;});
 ok("no lock no write",()=>{let f=fixture();f.held=false;return fails(()=>f.w.createOnly(x,f.guard))&&f.calls===0;});
 ok("20 MiB configured boundary accepts bytes with no normalization",()=>{let f=fixture(),n=20*1024*1024,bytes=new Uint8Array(n);bytes[0]=1;bytes[n-1]=255;f.env.base64=()=>("A".repeat(4*Math.ceil(n/3)-1)+"=");f.env.raw=()=>bytes;const c=f.env.reader.locate;f.env.reader.locate=(k,p)=>{const e=c(k,p);return e?{...e,bytes:n}:null};return f.w.createOnly({...x,bytes},f.guard).bytes.length===n;});
 ok("path history requires trusted pinned provider",()=>{let f=fixture();return fails(()=>f.w.pathHasHistory(path));});
 ok("path history queried at exact head and race rejected",()=>{let f=fixture();f.env.history=(c,p)=>c===C&&p===path;let yes=f.w.pathHasHistory(path);f.env.history=()=>{f.head=OTHER;return false;};return yes&&fails(()=>f.w.pathHasHistory(path));});
 return checks;
}

function createV6GitPlacementIO(env,journal,writer,privateIO,b){
 function held(){if(journal.isHeld()!==true)throw Error("V6_PLACEMENT_ADAPTER_LOCK");}
 function readPrivateStage(s){
  held();
  const j=env.readTransferReceipt(s.key);
  if(!j||j.status!=="PRIVATE_VERIFIED"||j.key!==s.key||j.sourceId!==s.sourceId||j.sourceVersion!==s.sourceVersion||j.representation!==s.representation||j.path!==s.path||j.objectId!==s.objectId||j.destinationVersion!==s.destinationVersion||j.sha256!==s.sha256||j.mime!==s.mime||j.bytes!==s.bytes||!privateIO.checkBinding(b))throw Error("V6_STAGE_JOURNAL_REQUIRED");
  const o=privateIO.readPrivate(j.objectId,b),m=o&&o.meta;
  if(!m||m.id!==j.objectId||m.version!==j.destinationVersion||m.name!==j.name||m.mime!==j.mime||m.trashed!==false||m.ownedByMe!==true||m.shared!==false||m.driveId||!Array.isArray(m.parents)||m.parents.length!==1||m.parents[0]!==b.folderId||!m.appProperties||m.appProperties.novelV6Writer!==b.writerId||m.appProperties.novelV6Intent!==j.key||!o.bytes||o.bytes.length!==j.bytes||privateIO.digestBytes(o.bytes)!==j.sha256)throw Error("V6_STAGE_READBACK");
  return {objectId:j.objectId,version:j.destinationVersion,key:j.key,privateVerified:true,bytes:o.bytes};
 }
 function verifyBaseline(old){held();const stage=readPrivateStage(old),r=writer.readAt(old.commit,old.path);return !!(r&&r.blob===old.blob&&r.sha256===old.sha256&&r.bytes.length===old.bytes&&env.gitBlob(stage.bytes)===old.blob);}
 function sourceCurrent(s){
  held();
  const m=privateIO.meta(s.sourceId),control=privateIO.control(s.sourceId,b);
  if(!m||m.id!==s.sourceId||m.version!==s.sourceVersion||m.trashed!==false||m.canDownload!==true||!control||control.privateApproved!==true||!control.route)return false;
  const p=env.format.plan(m,control.route);
  return p.status==="PLANNED"&&p.representations.some(r=>r.key===s.representation&&r.mime===s.mime&&r.path===s.path)&&env.sourceIdentityCurrent(s,m,control)===true;
 }
 return {lock:journal.lock,publicationGrant:s=>{held();return env.publicationGrant(s);},claim:(p,s)=>{held();return env.claim(p,s);},readPrivateStage,sourceCurrent,head:writer.head,readGit:writer.readGit,pathHasHistory:writer.pathHasHistory,digestText:privateIO.digestText,digestBytes:privateIO.digestBytes,gitBlob:env.gitBlob,getIntent:journal.get,putIntent:journal.put,getBaseline:journal.getBaseline,recordBaseline:journal.recordBaseline,recordConflict:journal.recordConflict,conflictClaim:typeof env.conflictClaim==='function'?(s,x)=>{held();return env.conflictClaim(s,x);}:undefined,conflictGrant:typeof env.conflictGrant==='function'?(s,x)=>{held();return env.conflictGrant(s,x);}:undefined,verifyBaseline,reserve:()=>{held();env.reserve();},createGitOnly:writer.createOnly,updateGitOnly:writer.updateOnly};
}

function testV6GitPlacementIO(make,build,placement,journalFactory,S){
 const tests=[],ok=(n,f)=>{if(!f())throw Error(n);tests.push(n)},fails=f=>{try{f();return false}catch(e){return true}};
 const digest=s=>{let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);};
 const path="小說/作品/章節/原稿.txt",H="a".repeat(64),H2="b".repeat(64),B="c".repeat(40),B2="d".repeat(40),C="e".repeat(40),C2="f".repeat(40),C3="1".repeat(40),raw1=[1,2,3],raw2=[4,5,6],pb={folderId:"raw",writerId:"writer"};
 function fixture(){
  let f={head:C,tree:new Map([[C,null]]),raw:new Map([[B,raw1],[B2,raw2]]),version:"1",granted:true,calls:0,receipts:new Map(),objects:new Map(),heads:new Map(),seq:0,stages:new Map()};
  const storage={digest,lock:fn=>fn(),head:k=>f.heads.get(k)||null,setHead:(k,v)=>f.heads.set(k,v),put:(scope,v)=>{let k="cp"+(++f.seq);f.objects.set(k,v);return k;},get:k=>f.objects.get(k)};
  const cfg={writerId:"writer",rootId:"root",mirrorId:"mirror",journalFolderId:"control",anchor:[{id:"mirror",name:"小說"}],allowInitialize:true};
  const dg=b=>b[0]===1?H:H2,gb=b=>b[0]===1?B:B2;
  f.job=(v,b,h)=>{const key=digest(v),s={provider:"drive",authority:"PRIVATE_STAGE_ONLY",sourceId:"src",sourceVersion:v,representation:"RAW",path,mime:"text/plain",sha256:h,bytes:3,objectId:"stage"+v,destinationVersion:"1",key};const j={...s,status:"PRIVATE_VERIFIED",name:"原件"+v};f.receipts.set(key,j);f.stages.set(s.objectId,{meta:{id:s.objectId,version:"1",name:j.name,mime:s.mime,trashed:false,ownedByMe:true,shared:false,parents:["raw"],appProperties:{novelV6Writer:"writer",novelV6Intent:key}},bytes:b});return s;};
  f.s1=f.job("1",raw1,H);f.s2=f.job("2",raw2,H2);
  f.open=init=>{
   const j=journalFactory(S,storage,{...cfg,allowInitialize:init});
   const reader={head:()=>f.head,locate:(c,p)=>{const b=f.tree.get(c);return b?{path:p,commit:c,blob:b,mode:"100644",bytes:3}:null;}};
   const writer=build({held:j.isHeld,reader,raw:b=>f.raw.get(b),gitBlob:gb,digestBytes:dg,base64:b=>b[0]===1?"AQID":"BAUG",reserve:()=>{},history:()=>false,commit:i=>{if(i.expectedHeadOid!==f.head)throw Error("CAS");const n=f.head===C?C2:C3;f.tree.set(n,i.fileChanges.additions[0].contents==="AQID"?B:B2);f.head=n;f.calls++;return {oid:n};}},{repository:"Secileya/Novel",branch:"main",enabled:true,ownerApproved:true,maxBytes:1024});
   const claim={sourceId:"src",representation:"RAW",path,conflict:false,parallelPathApproved:true,managedUpdateApproved:true};
   const io=make({readTransferReceipt:k=>f.receipts.get(k),publicationGrant:s=>f.granted?{...s,explicitOwnerApproval:true,contentReviewed:true,metadataReviewed:true,thirdPartyRightsReviewed:true,repository:"Secileya/Novel",branch:"main",layer:"PARALLEL_SOURCE_ONLY",canonWrite:false,revision:1}:null,claim:()=>claim,format:{plan:()=>({status:"PLANNED",representations:[{key:"RAW",mime:"text/plain",path}]})},sourceIdentityCurrent:()=>true,gitBlob:gb,reserve:()=>{}},j,writer,{checkBinding:()=>true,readPrivate:id=>f.stages.get(id),meta:id=>({id,version:f.version,trashed:false,canDownload:true}),control:()=>({privateApproved:true,route:{status:"ROUTED"}}),digestText:digest,digestBytes:dg},pb);
   return {io,j,writer};
  };
  return f;
 }
 ok("integrated creation then reopened managed update and idempotent retry",()=>{const f=fixture();let x=f.open(true);if(placement.driveToGit(x.io,f.s1).status!=="CORRECT_LOCATION_VERIFIED")return false;f.version="2";x=f.open(false);if(placement.driveToGit(x.io,f.s2).status!=="CORRECT_LOCATION_VERIFIED")return false;if(placement.driveToGit(x.io,f.s2).status!=="CORRECT_LOCATION_VERIFIED")return false;return f.calls===2&&f.tree.get(C2)===B&&f.tree.get(C3)===B2&&x.j.lock(()=>x.j.getBaseline(f.s2).sourceVersion)==="2";});
 ok("missing historical stage prevents replacement",()=>{const f=fixture();let x=f.open(true);placement.driveToGit(x.io,f.s1);f.version="2";f.stages.delete(f.s1.objectId);x=f.open(false);return fails(()=>placement.driveToGit(x.io,f.s2))&&f.calls===1;});
 ok("current stage modified prevents any publication",()=>{const f=fixture(),x=f.open(true);f.stages.get(f.s1.objectId).meta.version="9";return fails(()=>placement.driveToGit(x.io,f.s1))&&f.calls===0;});
 ok("source changed after staging blocks write",()=>{const f=fixture(),x=f.open(true);f.version="2";return placement.driveToGit(x.io,f.s1).status==="SOURCE_ADVANCED"&&f.calls===0;});
 ok("missing grant leaves existing file untouched",()=>{const f=fixture();let x=f.open(true);placement.driveToGit(x.io,f.s1);f.version="2";f.granted=false;x=f.open(false);return placement.driveToGit(x.io,f.s2).status==="PUBLICATION_APPROVAL_REQUIRED"&&f.calls===1;});
 return tests;
}

/* V6 GAS wiring candidate: requires real owner-controlled evidence adapter. */
function novelV6BuildGitPlacementIO_(cfg,journal,privateIO,budget,token){
 // Production candidate uses only sealed control readers and provider evidence.
 // Tests may inject adapters into createV6GitPlacementIO, never this factory.
 if(!cfg||!cfg.git||!cfg.transfer||!cfg.placement)throw Error("V6_GIT_PLACEMENT_CONTROL");
 const control=novelV6PublicationControlFromGas_(cfg,journal,privateIO);
 const held=journal.isHeld;
 const reader=novelV6PinnedGitFromV3_(cfg.git.maxBytes,budget),writer=novelV6GitWriterFromGas_(cfg.git,held,budget,token,reader);
 return createV6GitPlacementIO({
  readTransferReceipt:key=>novelV6ReadTransferReceiptUnderLock_(cfg.transfer,key,held),
  publicationGrant:s=>control.publicationGrant(s),claim:(p,s)=>control.claim(p,s),conflictGrant:typeof control.conflictGrant==='function'?(s,x)=>control.conflictGrant(s,x):undefined,conflictClaim:typeof control.conflictClaim==='function'?(s,x)=>control.conflictClaim(s,x):undefined,sourceIdentityCurrent:(s,m,c)=>control.sourceIdentityCurrent(s,m,c),
  format:createV6FormatPolicy(),gitBlob:writer.gitBlob,reserve:()=>budget.reserve({fetch:12,drive:8},3000)
 },journal,writer,privateIO,cfg.transfer);
}

function testV6ConflictGitPlacement(make,build,placement,journalFactory,S,authority){
 const tests=[],ok=(n,f)=>{if(!f())throw Error(n);tests.push(n)},fails=f=>{try{f();return false}catch(e){return true}};
 const digest=s=>{let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);};
 const prefix="小說/作品/01_章節/GEMINI_120章起",path=prefix+"/121_正文_Gemini版.txt",H="a".repeat(64),OH="b".repeat(64),B="c".repeat(40),OB="d".repeat(40),C="e".repeat(40),NEXT="f".repeat(40),raw=[1,2,3],old=[4,5,6],pb={folderId:"raw",writerId:"writer"};
 const s={provider:"drive",authority:"PRIVATE_STAGE_ONLY",sourceId:"src",sourceVersion:"7",representation:"RAW",path,mime:"text/plain",sha256:H,bytes:3,objectId:"stage",destinationVersion:"1",key:"7".repeat(64)};
 const policy={schema:1,repository:"Secileya/Novel",branch:"main",revision:1,rules:[{id:"scope",effect:"allow",kind:"folder",sourceId:"folder",parentId:"root",sourceName:"Gemini",descendants:false,ownerApproved:true,futureAuthorContentApproved:true,publicMetadataApproved:true,authorRightsScopeApproved:true,conflictArchiveApproved:true,projectId:"p",lineId:"l",routeKey:"route",destinationPrefix:prefix,representations:["RAW"],mimes:["text/plain"],maxBytes:1024}]},seal={revision:1,digest:H};
 const evidence={liveVerified:true,ancestryVerified:true,sourceId:s.sourceId,sourceVersion:s.sourceVersion,sha256:H,bytes:3,mime:s.mime,representation:s.representation,path,provider:"drive",scope:"user",managedArtifact:false,privateData:false,credentials:false,thirdPartyOriginal:false,parallelPathApproved:true,source:{id:"src",version:"7",name:"121_正文.txt",parentId:"folder"},ancestors:[{id:"folder",parentId:"root",name:"Gemini"}],screening:{passed:true,sha256:H,mime:s.mime,representation:"RAW",bytes:3},route:{status:"ROUTED",authority:"ROUTING_ONLY",revision:1,routeKey:"route",projectId:"p",lineId:"l",representation:"RAW",path}};
 function fixture(){
  let f={head:C,trees:new Map([[C,new Map([[path,OB]])]]),objects:new Map(),heads:new Map(),seq:0,calls:0,policy:JSON.parse(JSON.stringify(policy)),occupied:false};
  const cfg={writerId:"writer",rootId:"root",mirrorId:"mirror",journalFolderId:"control",anchor:[{id:"mirror",name:"小說"}],allowInitialize:true},storage={digest,lock:fn=>fn(),head:k=>f.heads.get(k)||null,setHead:(k,v)=>f.heads.set(k,v),put:(scope,v)=>{let k="cp"+(++f.seq);f.objects.set(k,v);return k;},get:k=>f.objects.get(k)};
  const dg=b=>b[0]===1?H:OH,gb=b=>b[0]===1?B:OB;
  f.open=init=>{
   const j=journalFactory(S,storage,{...cfg,allowInitialize:init}),reader={head:()=>f.head,locate:(c,p)=>{const b=f.trees.get(c)?.get(p);return b?{path:p,commit:c,blob:b,mode:"100644",bytes:3}:null;}};
   const writer=build({held:j.isHeld,reader,raw:b=>b===B?raw:old,gitBlob:gb,digestBytes:dg,base64:()=>"AQID",reserve:()=>{},history:()=>false,commit:i=>{if(i.expectedHeadOid!==f.head)throw Error("CAS");const next=new Map(f.trees.get(f.head));for(const a of i.fileChanges.additions){if(a.path===path||next.has(a.path))throw Error("overwrite");next.set(a.path,B);}f.trees.set(NEXT,next);f.head=NEXT;f.calls++;if(f.lose)throw Error("lost");return {oid:NEXT};}},{repository:"Secileya/Novel",branch:"main",enabled:true,ownerApproved:true,maxBytes:1024});
   const claim={sourceId:s.sourceId,representation:"RAW",path,conflict:false,parallelPathApproved:true},receipt={...s,status:"PRIVATE_VERIFIED",name:"stage"};
   const io=make({readTransferReceipt:k=>k===s.key?receipt:null,publicationGrant:()=>authority.issue(f.policy,seal,s,evidence).grant,claim:()=>claim,conflictGrant:(s,x)=>authority.issueConflict(f.policy,seal,s,evidence,x,placement.conflictPath,digest).grant,conflictClaim:(s,x)=>({sourceId:s.sourceId,representation:s.representation,originalPath:s.path,path:x.archivePath,conflict:f.occupied,parallelPathApproved:true,conflictArchiveApproved:true}),format:{plan:()=>({status:"PLANNED",representations:[{key:"RAW",mime:s.mime,path}]})},sourceIdentityCurrent:()=>true,gitBlob:gb,reserve:()=>{if(f.revoke)f.policy.rules[0].conflictArchiveApproved=false;}},j,writer,{checkBinding:()=>true,readPrivate:()=>({meta:{id:s.objectId,version:"1",name:"stage",mime:s.mime,trashed:false,ownedByMe:true,shared:false,parents:["raw"],appProperties:{novelV6Writer:"writer",novelV6Intent:s.key}},bytes:raw}),meta:()=>({id:s.sourceId,version:s.sourceVersion,trashed:false,canDownload:true}),control:()=>({privateApproved:true,route:{status:"ROUTED"}}),digestText:digest,digestBytes:dg},pb);
   return {io,j};
  };return f;
 }
 ok("actual scope writer placement and journal preserve both versions across invocations",()=>{let f=fixture(),x=f.open(true),r=placement.driveToGit(x.io,s);if(r.status!=="CONFLICT_ARCHIVED")return false;x=f.open(false);let q=placement.driveToGit(x.io,s);return q.status==="CONFLICT_ARCHIVED"&&q.archivePath===r.archivePath&&f.calls===1&&f.trees.get(NEXT).get(path)===OB&&f.trees.get(NEXT).get(r.archivePath)===B&&x.j.lock(()=>x.j.getBaseline(s))===null;});
 ok("scope opt out leaves original unchanged",()=>{let f=fixture();f.policy.rules[0].conflictArchiveApproved=false;return placement.driveToGit(f.open(true).io,s).status==="CONFLICT_ARCHIVE_APPROVAL_REQUIRED"&&f.calls===0;});
 ok("scope revoked at final boundary stops commit",()=>{let f=fixture();f.revoke=true;return placement.driveToGit(f.open(true).io,s).status==="CONFLICT_ARCHIVE_RECHECK_REQUIRED"&&f.calls===0;});
 ok("lost atomic response recovers conflict with same durable intent",()=>{let f=fixture(),x=f.open(true);f.lose=true;let lost=fails(()=>placement.driveToGit(x.io,s));f.lose=false;return lost&&placement.driveToGit(f.open(false).io,s).status==="CONFLICT_ARCHIVED"&&f.calls===1;});
 ok("collision at alternate path claim blocks write",()=>{let f=fixture();f.occupied=true;return placement.driveToGit(f.open(true).io,s).status==="CONFLICT_ARCHIVE_APPROVAL_REQUIRED"&&f.calls===0;});
 return tests;
}

/* V6 provider-backed control wiring, not an installed trigger. */
function novelV6PublicationControlFromGas_(cfg,journal,privateIO){
 if(!cfg||!cfg.transfer||!cfg.placement||cfg.transfer.writerId!==cfg.placement.writerId||cfg.transfer.rootId!==cfg.placement.rootId||cfg.transfer.writerId!==ScriptApp.getScriptId())throw Error("V6_PUBLIC_CONTROL_CONFIG");
 const held=journal.isHeld,t=cfg.transfer,p=cfg.placement,props=PropertiesService.getScriptProperties();
 // Only known private control bindings are excluded. No folder-name inference.
 const route=JSON.parse(props.getProperty("NOVEL_V6_ROUTE_TABLE_BINDING")||"null"),scope=JSON.parse(props.getProperty("NOVEL_V6_SCOPE_POLICY_BINDING")||"null"),inventory=JSON.parse(props.getProperty("NOVEL_RULE_INVENTORY_CONFIG")||"null");
 if(!route||!scope||!inventory||[route.writerId,scope.writerId,inventory.writerId].some(x=>x!==t.writerId))throw Error("V6_PUBLIC_CONTROL_PRIVATE_BINDINGS");
 const excludedIds=[t.folderId,t.journalFolderId,p.journalFolderId,p.mirrorId,route.fileId,route.controlFolderId,scope.fileId,scope.folderId,inventory.folderId];
 const sameBytes=(a,z)=>a.length===z.length&&a.every((v,i)=>(v&255)===(z[i]&255));
 const decodeUtf8Exact=bytes=>{const s=Utilities.newBlob(bytes,"application/octet-stream").getDataAsString("UTF-8"),round=Utilities.newBlob(s,"text/plain").getBytes();return sameBytes(bytes,round)?s:null;};
 return createV6PublicationControl(createRuleCore(),createV6FormatPolicy(),createV6ScopeAuthority(),createV6Placement(),{
  held,readRoute:()=>novelV6ReadRouteTable_(held,false),readScope:()=>novelV6ReadScopePolicy_(held,false),readSnapshot:()=>novelV6ReadClaimSnapshotUnderLock_(held,p),buildIndex:buildV6ClaimIndex,
  meta:k=>privateIO.meta(k),privateControl:k=>privateIO.control(k,t),readReceipt:k=>novelV6ReadTransferReceiptUnderLock_(t,k,held),checkPrivateBinding:()=>privateIO.checkBinding(t),readPrivate:k=>privateIO.readPrivate(k,t),digestBytes:privateIO.digestBytes,digestText:privateIO.digestText,decodeUtf8Exact
 },{rootId:t.rootId,folderId:t.folderId,writerId:t.writerId,excludedIds:[...new Set(excludedIds)]});
}


/* novel_sync_v6/format_policy.js */
/* V6 new format policy. Pure planning and evidence gate; no I/O, no public grant, no production scheduling. Inputs must be trusted adapter observations, not document assertions. */
function createV6FormatPolicy(){
 const DOC="application/vnd.google-apps.document", RAW="RAW", DOCX="application/vnd.openxmlformats-officedocument.wordprocessingml.document", hash=s=>typeof s==="string"&&/^[a-f0-9]{64}$/.test(s), version=s=>typeof s==="string"&&/^[0-9]{1,40}$/.test(s);
 const extMimes={txt:["text/plain"],md:["text/markdown","text/plain"],markdown:["text/markdown","text/plain"],json:["application/json","text/plain"],csv:["text/csv","text/plain"],tsv:["text/tab-separated-values","text/plain"],pdf:["application/pdf"],png:["image/png"],jpg:["image/jpeg"],jpeg:["image/jpeg"],webp:["image/webp"],gif:["image/gif"],svg:["image/svg+xml"],docx:[DOCX],xlsx:["application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"],pptx:["application/vnd.openxmlformats-officedocument.presentationml.presentation"],zip:["application/zip","application/x-zip-compressed"]};
 const extension=s=>typeof s==="string"?(s.match(/\.([a-z0-9]+)$/i)||[])[1]?.toLowerCase():undefined;
 const knownPath=s=>typeof s==="string"&&s.startsWith("小說/")&&s.split("/").every(p=>p&&p!=="."&&p!==".."&&!/[\\\u0000-\u001f]/.test(p));
 function plan(meta,route){
  const hold=reason=>({status:"REVIEW_REQUIRED",reason,retainSource:true,authority:"NO_PUBLICATION",writes:[]});
  if(!meta||typeof meta.id!=="string"||!meta.id||typeof meta.name!=="string"||typeof meta.mime!=="string"||meta.trashed===true)return hold("SOURCE_METADATA");
  if(!version(meta.version))return hold("SOURCE_VERSION_REQUIRED");
  if(!route||route.status!=="ROUTED"||route.authority!=="ROUTING_ONLY"||!knownPath(route.path))return hold("ROUTE_REQUIRED");
  const isDoc=meta.mime===DOC;
  if(meta.mime.startsWith("application/vnd.google-apps.")&&!isDoc)return hold("NATIVE_TYPE_REQUIRES_MAPPING");
  let reps,reading;
  if(isDoc){
   if(route.representation!=="NATIVE_TEXT"||!route.path.endsWith(".txt"))return hold("NATIVE_ROUTE_REVIEW");
   const stem=route.path.slice(0,-4);
   reps=[{key:"NATIVE_TEXT",mime:"text/plain",path:route.path,method:"EXPORT"},{key:"NATIVE_DOCX",mime:DOCX,path:stem+".docx",method:"EXPORT"}];
   reading="NATIVE_DOCS_DERIVATIVE";
  }else{
   const e=extension(meta.name),m=extMimes[e];
   if(!m||!m.includes(meta.mime)&&meta.mime!=="application/octet-stream"||route.representation!==RAW||extension(route.path)!==e)return hold("RAW_FORMAT_REVIEW");
   reps=[{key:RAW,mime:meta.mime,path:route.path,method:"DOWNLOAD"}];
   reading=["txt","md","markdown","json","csv","tsv","docx"].includes(e)?"FORMATTED_DERIVATIVE":"NATIVE_VIEW_OR_INDEX";
  }
  return {status:"PLANNED",sourceId:meta.id,sourceVersion:meta.version,sourceMime:meta.mime,retainSource:true,authority:"NO_PUBLICATION",representations:reps,requiredNativeEvidence:isDoc?["nativeOriginal","textStructure","attachments","revisionCoverage"]:[],reading,readingAuthority:"DERIVED_ONLY",writes:[]};
 }
 function planPrivate(meta){
  const hold=reason=>({status:"REVIEW_REQUIRED",reason,retainSource:true,authority:"NO_PUBLICATION",writes:[]});
  if(!meta||typeof meta.id!=="string"||!/^[A-Za-z0-9_-]{1,180}$/.test(meta.id)||!version(meta.version)||meta.trashed!==false||typeof meta.mime!=="string"||typeof meta.name!=="string")return hold("SOURCE_METADATA");
  const base="PRIVATE/"+meta.id+"/"+meta.version+"/";
  let reps,requiredNativeEvidence=[];
  if(meta.mime===DOC){
   reps=[{key:"NATIVE_TEXT",mime:"text/plain",path:base+"text.txt",method:"EXPORT"},{key:"NATIVE_DOCX",mime:DOCX,path:base+"document.docx",method:"EXPORT"}];
   requiredNativeEvidence=["nativeOriginal","textStructure","attachments","revisionCoverage"];
  }else{
   if(meta.mime.startsWith("application/vnd.google-apps.")||!/^[a-zA-Z0-9!#$&^_.+*-]+\/[a-zA-Z0-9!#$&^_.+*-]+$/.test(meta.mime))return hold("PRIVATE_NATIVE_OR_MIME_REVIEW");
   const ext=extension(meta.name),safe=ext&&ext.length<=12?ext:"bin";
   reps=[{key:RAW,mime:meta.mime,path:base+"raw."+safe,method:"DOWNLOAD"}];
  }
  return {status:"PLANNED",sourceId:meta.id,sourceVersion:meta.version,sourceMime:meta.mime,retainSource:true,authority:"NO_PUBLICATION",privateOnly:true,representations:reps,requiredNativeEvidence,reading:"NOT_CLASSIFIED",writes:[]};
 }
 function verify(p,observations,nativeEvidence,claims){
  if(!p||p.status!=="PLANNED"||p.privateOnly===true||!Array.isArray(observations)||!Array.isArray(claims))return {status:"REVIEW_REQUIRED",complete:false};
  const problems=[];
  for(const rep of p.representations){
   const o=observations.filter(x=>x&&x.key===rep.key),c=claims.filter(x=>x&&x.path===rep.path);
   if(c.length!==1||c[0].sourceId!==p.sourceId||c[0].representation!==rep.key||c[0].conflict!==false)problems.push(rep.key+":DESTINATION_CLAIM_REQUIRED");
   if(o.length!==1){problems.push(rep.key+":OBSERVATION_REQUIRED");continue;}
   const x=o[0];
   if(x.sourceId!==p.sourceId||x.sourceVersionBefore!==p.sourceVersion||x.sourceVersionAfter!==p.sourceVersion||x.mime!==rep.mime||x.path!==rep.path||!hash(x.sourceSha256)||x.sourceSha256!==x.destinationSha256||!Number.isSafeInteger(x.sourceBytes)||x.sourceBytes<0||x.sourceBytes!==x.destinationBytes||x.destinationReadbackVerified!==true||x.destinationLocationVerified!==true)problems.push(rep.key+":PROOF_MISMATCH");
  }
  if(p.requiredNativeEvidence.length){
   const n=nativeEvidence||{};
   if(n.sourceId!==p.sourceId||n.sourceVersion!==p.sourceVersion)problems.push("NATIVE_EVIDENCE_IDENTITY");
   for(const k of p.requiredNativeEvidence){
    const e=n[k];
    if(!e||e.verified!==true||!hash(e.evidenceSha256)||!(k==="revisionCoverage"?["AVAILABLE_REVISIONS_CAPTURED","PROVIDER_LIMIT_DOCUMENTED"].includes(e.status):k==="attachments"?["CAPTURED","NONE_VERIFIED"].includes(e.status):e.status==="VERIFIED"))problems.push(k+":EVIDENCE_REQUIRED");
   }
  }
  return {status:problems.length?"PARTIAL":"REPRESENTATIONS_VERIFIED",complete:problems.length===0,problems,overall:"PARTIAL",reading:"NOT_VERIFIED",authority:"NO_PUBLICATION"};
 }
 return {plan,planPrivate,verify};
}

function runV6FormatTests(make){
 const f=make(), tests=[], check=(name,v)=>{if(!v)throw Error(name);tests.push(name);};
 const base={id:"synthetic",name:"121_章名",mime:"application/vnd.google-apps.document",version:"7"},route={status:"ROUTED",authority:"ROUTING_ONLY",path:"小說/作品/01_章節/GEMINI_120章起/121_章名_Gemini版.txt",representation:"NATIVE_TEXT"};
 const p=f.plan(base,route), h="a".repeat(64);
 check("native text and docx, no publication",p.representations.length===2&&p.representations[1].path.endsWith(".docx")&&p.authority==="NO_PUBLICATION"&&p.writes.length===0);
 check("version required",f.plan({...base,version:undefined},route).status==="REVIEW_REQUIRED");
 check("route required",f.plan(base,{...route,authority:"PUBLIC"}).status==="REVIEW_REQUIRED");
 check("native non-doc held",f.plan({...base,mime:"application/vnd.google-apps.spreadsheet"},route).status==="REVIEW_REQUIRED");
 check("native raw mismatch held",f.plan(base,{...route,representation:"RAW"}).status==="REVIEW_REQUIRED");
 for(const [name,mime] of [["原稿.md","text/markdown"],["原稿.txt","text/plain"],["表格.xlsx","application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"],["圖片.png","image/png"],["資料.pdf","application/pdf"],["原件.docx","application/vnd.openxmlformats-officedocument.wordprocessingml.document"]]){
  const r=f.plan({...base,name,mime},{...route,representation:"RAW",path:"小說/作品/"+name});
  check("raw "+name,r.status==="PLANNED"&&r.representations.length===1&&r.representations[0].method==="DOWNLOAD"&&r.representations[0].mime===mime);
 }
 check("mismatched extension held",f.plan({...base,name:"圖片.png",mime:"image/png"},{...route,representation:"RAW"}).status==="REVIEW_REQUIRED");
 check("unknown type held not discarded",f.plan({...base,name:"資料.bin",mime:"application/octet-stream"},{...route,representation:"RAW",path:"小說/作品/資料.bin"}).retainSource===true);
 const obs=p.representations.map(r=>({key:r.key,sourceId:base.id,sourceVersionBefore:"7",sourceVersionAfter:"7",mime:r.mime,path:r.path,sourceSha256:h,destinationSha256:h,sourceBytes:42,destinationBytes:42,destinationReadbackVerified:true,destinationLocationVerified:true}));
 const claims=p.representations.map(r=>({path:r.path,sourceId:base.id,representation:r.key,conflict:false}));
 const ev={sourceId:base.id,sourceVersion:"7",nativeOriginal:{verified:true,status:"VERIFIED",evidenceSha256:h},textStructure:{verified:true,status:"VERIFIED",evidenceSha256:h},attachments:{verified:true,status:"NONE_VERIFIED",evidenceSha256:h},revisionCoverage:{verified:true,status:"PROVIDER_LIMIT_DOCUMENTED",evidenceSha256:h}};
 check("native text alone fails",!f.verify(p,obs.slice(0,1),ev,claims).complete);
 check("all bytes without structure fails",!f.verify(p,obs,null,claims).complete);
 check("changed source version fails",!f.verify(p,[{...obs[0],sourceVersionAfter:"8"},obs[1]],ev,claims).complete);
 check("wrong path fails",!f.verify(p,[{...obs[0],destinationLocationVerified:false},obs[1]],ev,claims).complete);
 check("collision fails",!f.verify(p,obs,ev,[...claims,{...claims[0],sourceId:"other"}]).complete);
 check("attachment omission fails",!f.verify(p,obs,{...ev,attachments:null},claims).complete);
 check("revision omission fails",!f.verify(p,obs,{...ev,revisionCoverage:null},claims).complete);
 check("same length different text bytes fail",!f.verify(p,[{...obs[0],destinationSha256:"b".repeat(64)},obs[1]],ev,claims).complete);
 check("all representation proofs not global completion",f.verify(p,obs,ev,claims).complete&&f.verify(p,obs,ev,claims).overall==="PARTIAL");
 const pending=f.planPrivate({...base,trashed:false});
 check("unclassified native privately planned without route",pending.privateOnly===true&&pending.representations.length===2&&pending.representations.every(r=>r.path.startsWith("PRIVATE/"))&&pending.authority==="NO_PUBLICATION");
 check("private unknown blob retains original MIME",f.planPrivate({...base,trashed:false,mime:"application/x-custom",name:"奇怪檔.unknown"}).representations[0].mime==="application/x-custom");
 check("private plan cannot become public format completion",!f.verify(pending,obs,ev,claims).complete);
 check("shortcut not copied as raw",f.planPrivate({...base,trashed:false,mime:"application/vnd.google-apps.shortcut"}).status==="REVIEW_REQUIRED");
 check("invalid MIME with spaces or braces never planned",["application/not valid","application/{bad}","application/x,raw","application/x;param","application/x/raw"].every(mime=>f.planPrivate({...base,trashed:false,name:"原件.bin",mime}).status==="REVIEW_REQUIRED"));
 check("legal MIME punctuation is retained literally",f.planPrivate({...base,trashed:false,name:"原件.bin",mime:"application/vnd.x+raw"}).representations[0].mime==="application/vnd.x+raw");
 return tests;
}


/* novel_sync_v6/private_transfer.js */
/* V6 NEW: one representation per step, private durable intent and exact readback. No public write or production scheduler. */
function createV6PrivateTransfer(){
 const hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x), id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x), version=x=>typeof x==="string"&&/^[0-9]{1,40}$/.test(x);
 const statuses=["WRITE_INTENT","PRIVATE_VERIFIED"];
 function fail(s){throw Error(s);}
 function binding(b){if(!b||!id(b.writerId)||!id(b.folderId)||!id(b.rootId)||b.folderId===b.rootId||b.scope!=="PRIVATE_ISOLATED"||b.approved!==true||!Number.isSafeInteger(b.maxBytes)||b.maxBytes<1||b.maxBytes>20*1024*1024)fail("V6_PRIVATE_BINDING");return b;}
 function stable(m){if(!m||!id(m.id)||!version(m.version)||m.trashed!==false||m.canDownload!==true||typeof m.name!=="string"||!m.name||typeof m.mime!=="string"||!Array.isArray(m.parents)||m.parents.length!==1||!id(m.parents[0]))fail("V6_SOURCE_METADATA");return [m.id,m.version,m.name,m.mime,m.parents[0],m.modifiedTime||null,m.size===undefined?null:String(m.size)];}
 function same(a,b){return JSON.stringify(stable(a))===JSON.stringify(stable(b));}
 function assertScope(io,b){if(!io.checkBinding(b))fail("V6_PRIVATE_SCOPE_CHANGED");}
 function readReceipt(io,b,j){
  assertScope(io,b);
  const object=io.readPrivate(j.objectId,b);
  if(object===null)return null;
  const m=object.meta;
  if(!m||m.id!==j.objectId||!version(m.version)||m.trashed!==false||m.ownedByMe!==true||m.shared!==false||m.driveId||m.name!==j.name||m.mime!==j.mime||!Array.isArray(m.parents)||m.parents.length!==1||m.parents[0]!==b.folderId||!m.appProperties||m.appProperties.novelV6Intent!==j.key||m.appProperties.novelV6Writer!==b.writerId||!object.bytes||object.bytes.length!==j.bytes||io.digestBytes(object.bytes)!==j.sha256)fail("V6_PRIVATE_OBJECT_MISMATCH");
  if(j.destinationVersion&&j.destinationVersion!==m.version)fail("V6_PRIVATE_OBJECT_VERSION_CHANGED");
  return {status:"PRIVATE_VERIFIED",key:j.key,sourceId:j.sourceId,sourceVersion:j.sourceVersion,representation:j.representation,mime:j.mime,proposedPath:j.path,objectId:j.objectId,destinationVersion:m.version,sha256:j.sha256,bytes:j.bytes,privateParent:b.folderId,authority:j.path.startsWith("PRIVATE/")?"PRIVATE_UNCLASSIFIED_ONLY":"PRIVATE_STAGE_ONLY",destinationLocationVerified:false,overall:"PARTIAL"};
 }
 function step(policy,io,b,job){
  binding(b);if(!job||!id(job.sourceId)||!version(job.sourceVersion)||typeof job.representation!=="string")fail("V6_JOB");
  return io.lock(()=>{
   assertScope(io,b);
   // Private scope/route is re-evaluated from the owner-controlled adapter, not from the job.
   const ctl=io.control(job.sourceId,b);
   if(!ctl||ctl.privateApproved!==true||!Number.isSafeInteger(ctl.revision)||ctl.revision<1)return {status:"PRIVATE_APPROVAL_REQUIRED",overall:"PARTIAL"};
   const privateOnly=job.privateOnly===true;
   if(privateOnly?ctl.unclassifiedPrivateApproved!==true:!ctl.route)return {status:"PRIVATE_APPROVAL_REQUIRED",overall:"PARTIAL"};
   const before=io.meta(job.sourceId);stable(before);
   if(before.id!==job.sourceId||before.version!==job.sourceVersion||before.id===b.folderId)return {status:"SOURCE_CHANGED",overall:"PARTIAL"};
   const p=privateOnly?policy.planPrivate(before):policy.plan(before,ctl.route);
   if(p.status!=="PLANNED")return {...p,overall:"PARTIAL"};
   const r=p.representations.find(x=>x.key===job.representation);
   if(!r)fail("V6_REPRESENTATION_NOT_PLANNED");
   const key=io.digestText(JSON.stringify([b.writerId,b.folderId,b.rootId,p.sourceId,p.sourceVersion,r.key,r.mime,r.path]));
   if(!hex(key))fail("V6_INTENT_KEY");
   const existing=io.getJournal(key);
   if(existing){
    if(!statuses.includes(existing.status)||existing.key!==key||existing.sourceId!==p.sourceId||existing.sourceVersion!==p.sourceVersion||existing.representation!==r.key||existing.mime!==r.mime||existing.path!==r.path||!id(existing.objectId)||existing.objectId===before.id||!hex(existing.sha256)||!Number.isSafeInteger(existing.bytes)||existing.bytes<0||existing.bytes>b.maxBytes||existing.name!=="V6_RAW_"+key+(r.key==="NATIVE_DOCX"?".docx":r.key==="NATIVE_TEXT"?".txt":"."+r.path.split(".").pop().toLowerCase())||(existing.status==="PRIVATE_VERIFIED"&&!version(existing.destinationVersion)))fail("V6_JOURNAL_MISMATCH");
    const recovered=readReceipt(io,b,existing);
    if(recovered){
     io.putJournal(key,{...existing,status:"PRIVATE_VERIFIED",destinationVersion:recovered.destinationVersion});
     return {...recovered,currentSourceVerified:same(before,io.meta(job.sourceId)),recovered:true};
    }
    if(existing.status==="PRIVATE_VERIFIED")fail("V6_VERIFIED_OBJECT_MISSING");
   }
   if(r.method==="DOWNLOAD"&&(!/^[0-9]+$/.test(String(before.size))||Number(before.size)>b.maxBytes))return {status:"RAW_SIZE_REVIEW",overall:"PARTIAL"};
   io.reserve("SOURCE_READ");
   const bytes=io.readSource(before,r,b);
   if(!bytes||!Number.isSafeInteger(bytes.length)||bytes.length>b.maxBytes)return {status:"REPRESENTATION_SIZE_REVIEW",overall:"PARTIAL"};
   if(r.method==="DOWNLOAD"&&bytes.length!==Number(before.size))fail("V6_RAW_SIZE_MISMATCH");
   const after=io.meta(job.sourceId);
   if(!same(before,after))return {status:"SOURCE_CHANGED_DURING_READ",overall:"PARTIAL"};
   const sha256=io.digestBytes(bytes);if(!hex(sha256))fail("V6_HASH");
   if(existing&&(existing.sha256!==sha256||existing.bytes!==bytes.length))return {status:"INTENT_BYTES_CHANGED_REVIEW",overall:"PARTIAL"};
   let j=existing;
   if(!j){
    const objectId=io.allocateId(b);
    if(!id(objectId)||[before.id,b.folderId,b.rootId].includes(objectId))fail("V6_RESERVED_ID");
    j={status:"WRITE_INTENT",key,sourceId:p.sourceId,sourceVersion:p.sourceVersion,representation:r.key,mime:r.mime,path:r.path,objectId,sha256,bytes:bytes.length,name:"V6_RAW_"+key+(r.key==="NATIVE_DOCX"?".docx":r.key==="NATIVE_TEXT"?".txt":"."+r.path.split(".").pop().toLowerCase())};
    io.putJournal(key,j);
   }
   const fresh=io.control(job.sourceId,b);
   if(!fresh||fresh.privateApproved!==true||fresh.revision!==ctl.revision||privateOnly&&fresh.unclassifiedPrivateApproved!==true||JSON.stringify(fresh.route)!==JSON.stringify(ctl.route)||!same(before,io.meta(job.sourceId)))return {status:"WRITE_RECHECK_REQUIRED",overall:"PARTIAL"};
   assertScope(io,b);io.reserve("WRITE_AND_READBACK");
   // Only the durable preallocated ID is ever used. Uncertain responses throw; no second ID is allocated.
   io.createPrivate(j,bytes,b);
   const receipt=readReceipt(io,b,j);
   if(!receipt)return {status:"PRIVATE_READBACK_PENDING",overall:"PARTIAL"};
   io.putJournal(key,{...j,status:"PRIVATE_VERIFIED",destinationVersion:receipt.destinationVersion});
   return {...receipt,currentSourceVerified:same(before,io.meta(job.sourceId)),recovered:false};
  });
 }
 return {step};
}

function runV6PrivateTransferTests(make,policy){
 const results=[],test=(n,fn)=>{if(!fn())throw Error(n);results.push(n);},fail=fn=>{try{fn();return false;}catch(e){return true;}};
 // Deterministic mock digest tests the protocol, not the cryptographic implementation.
 const digest=a=>{let x=2166136261;for(const c of a)x=Math.imul(x^c,16777619);return (x>>>0).toString(16).padStart(8,"0").repeat(8);};
 const raw=[0,255,13,10,228,184,173,240,159,152,128], base={id:"source",version:"7",name:"原件.txt",mime:"text/plain",parents:["sourceParent"],trashed:false,canDownload:true,size:String(raw.length)};
 const b={writerId:"writer",folderId:"private",rootId:"root",scope:"PRIVATE_ISOLATED",approved:true,maxBytes:1024};
 const job={sourceId:"source",sourceVersion:"7",representation:"RAW"};
 function fixture(){
  let f={m:{...base},bytes:raw.slice(),approved:true,scope:true,alloc:0,writes:0,reads:0,journal:new Map(),objects:new Map(),route:{status:"ROUTED",authority:"ROUTING_ONLY",path:"小說/作品/原件.txt",representation:"RAW"},rev:1};
  f.io={lock:fn=>fn(),checkBinding:()=>f.scope,control:()=>({privateApproved:f.approved,revision:f.rev,route:f.route}),meta:()=>({...f.m}),digestBytes:digest,digestText:s=>digest(Array.from(s).map(c=>c.codePointAt(0))),getJournal:k=>f.journal.get(k),putJournal:(k,v)=>f.journal.set(k,JSON.parse(JSON.stringify(v))),reserve:()=>{},readSource:()=>{f.reads++;return f.bytes.slice();},allocateId:()=>"reserved"+(++f.alloc),readPrivate:k=>f.objects.get(k)||null,createPrivate:(j,bytes)=>{f.writes++;if(f.objects.has(j.objectId))throw Error("409");f.objects.set(j.objectId,{meta:{id:j.objectId,version:"1",name:j.name,mime:j.mime,trashed:false,ownedByMe:true,shared:false,parents:[b.folderId],appProperties:{novelV6Intent:j.key,novelV6Writer:b.writerId}},bytes:bytes.slice()});}};
  f.step=(j=job)=>make().step(policy,f.io,b,j);return f;
 }
 test("raw exact bytes private stage only",()=>{let f=fixture(),r=f.step();return r.status==="PRIVATE_VERIFIED"&&r.destinationLocationVerified===false&&r.authority==="PRIVATE_STAGE_ONLY"&&r.sha256===digest(raw)&&r.overall==="PARTIAL";});
 test("same job no duplicate or reread source bytes",()=>{let f=fixture();f.step();let r=f.step();return r.recovered&&f.writes===1&&f.alloc===1&&f.reads===1;});
 test("lost response after create recovers reserved ID",()=>{let f=fixture(),c=f.io.createPrivate;f.io.createPrivate=(...a)=>{c(...a);throw Error("timeout");};let ok=fail(()=>f.step());f.io.createPrivate=c;return ok&&f.step().recovered&&f.writes===1&&f.alloc===1;});
 test("crash before create reuses same intent",()=>{let f=fixture(),c=f.io.createPrivate;f.io.createPrivate=()=>{throw Error("interrupted");};let ok=fail(()=>f.step());f.io.createPrivate=c;return ok&&f.step().status==="PRIVATE_VERIFIED"&&f.alloc===1;});
 test("different bytes on retry not overwritten",()=>{let f=fixture(),c=f.io.createPrivate;f.io.createPrivate=()=>{throw Error("interrupted");};fail(()=>f.step());f.bytes[0]=2;f.io.createPrivate=c;return f.step().status==="INTENT_BYTES_CHANGED_REVIEW"&&f.writes===0&&f.alloc===1;});
 test("source changes during read",()=>{let f=fixture();f.io.readSource=()=>{f.m.version="8";return raw;};return f.step().status==="SOURCE_CHANGED_DURING_READ"&&f.writes===0;});
 test("route revoked before create",()=>{let f=fixture();f.io.readSource=()=>{f.approved=false;return raw;};return f.step().status==="WRITE_RECHECK_REQUIRED"&&f.writes===0;});
 test("source version missing rejected",()=>{let f=fixture();delete f.m.version;return fail(()=>f.step())&&f.writes===0;});
 test("private scope changed rejected",()=>{let f=fixture();f.scope=false;return fail(()=>f.step())&&f.writes===0;});
 test("size precheck",()=>{let f=fixture();f.m.size="999999";return f.step().status==="RAW_SIZE_REVIEW"&&f.reads===0;});
 test("partial raw read rejected",()=>{let f=fixture();f.bytes.pop();return fail(()=>f.step())&&f.writes===0;});
 test("modified private bytes rejected",()=>{let f=fixture(),r=f.step();f.objects.get(r.objectId).bytes[0]=9;return fail(()=>f.step())&&f.writes===1;});
 test("moved private object rejected",()=>{let f=fixture(),r=f.step();f.objects.get(r.objectId).meta.parents=["elsewhere"];return fail(()=>f.step())&&f.writes===1;});
 test("private object changed version rejected",()=>{let f=fixture(),r=f.step();f.objects.get(r.objectId).meta.version="2";return fail(()=>f.step())&&f.writes===1;});
 test("missing verified object not recreated",()=>{let f=fixture(),r=f.step();f.objects.delete(r.objectId);return fail(()=>f.step())&&f.writes===1;});
 test("shared private object rejected",()=>{let f=fixture(),r=f.step();f.objects.get(r.objectId).meta.shared=true;return fail(()=>f.step());});
 test("native text and DOCX separate stage",()=>{let f=fixture();f.m={...f.m,mime:"application/vnd.google-apps.document",name:"原件",size:undefined};f.route={...f.route,representation:"NATIVE_TEXT"};let a=f.step({...job,representation:"NATIVE_TEXT"});f.bytes=[80,75,3,4];let d=f.step({...job,representation:"NATIVE_DOCX"});return a.objectId!==d.objectId&&a.mime==="text/plain"&&d.proposedPath.endsWith(".docx")&&f.writes===2;});
 test("no source approval no write",()=>{let f=fixture();f.approved=false;return f.step().status==="PRIVATE_APPROVAL_REQUIRED"&&f.reads===0;});
 test("budget before write leaves durable intent",()=>{let f=fixture();f.io.reserve=lane=>{if(lane==="WRITE_AND_READBACK")throw Error("budget");};return fail(()=>f.step())&&f.journal.size===1&&f.writes===0;});
 test("failed journal persistence no write",()=>{let f=fixture();f.io.putJournal=()=>{throw Error("storage");};return fail(()=>f.step())&&f.writes===0;});
 test("approved unclassified raw is privately saved and recoverable",()=>{let f=fixture();f.io.control=()=>({privateApproved:true,unclassifiedPrivateApproved:true,revision:1});let x=f.step({...job,privateOnly:true}),y=f.step({...job,privateOnly:true});return x.authority==="PRIVATE_UNCLASSIFIED_ONLY"&&x.proposedPath.startsWith("PRIVATE/")&&y.recovered&&f.writes===1;});
 test("unclassified mode needs explicit private scope approval",()=>{let f=fixture();f.io.control=()=>({privateApproved:true,revision:1});return f.step({...job,privateOnly:true}).status==="PRIVATE_APPROVAL_REQUIRED"&&f.writes===0;});
 test("unclassified approval withdrawn before write",()=>{let f=fixture(),approved=true;f.io.control=()=>({privateApproved:true,unclassifiedPrivateApproved:approved,revision:1});f.io.readSource=()=>{approved=false;return raw;};return f.step({...job,privateOnly:true}).status==="WRITE_RECHECK_REQUIRED"&&f.writes===0;});
 test("20 MiB raw fixture passes configured boundary and exact readback",()=>{let f=fixture(),n=20*1024*1024;f.bytes=new Uint8Array(n);f.bytes[0]=23;f.bytes[n-1]=255;f.m.size=String(n);let x=make().step(policy,f.io,{...b,maxBytes:n},job);return x.status==="PRIVATE_VERIFIED"&&x.bytes===n&&f.objects.get(x.objectId).bytes[n-1]===255&&f.writes===1;});
 test("20 MiB plus one defers before reading",()=>{let f=fixture(),n=20*1024*1024;f.m.size=String(n+1);return make().step(policy,f.io,{...b,maxBytes:n},job).status==="RAW_SIZE_REVIEW"&&f.reads===0;});
 return results;
}


/* novel_sync_v6/transfer_journal.js */
/* V6 adapted journal: reuses V5 immutable sharded checkpoint store, dedicated namespace and binding. io must be owner-only and exclusively locked. */
function buildV6TransferJournal(S,io,binding,scope="v6_transfer_journal"){
 if(!["v6_transfer_journal","v6_shared_preservation"].includes(scope))throw Error("V6_JOURNAL_NAMESPACE");
 const sealScope=scope==="v6_transfer_journal"?"v6_transfer_binding":"v6_shared_preservation_binding",hex=s=>typeof s==="string"&&/^[a-f0-9]{64}$/.test(s),id=s=>typeof s==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(s);
 if(!binding||!id(binding.writerId)||!id(binding.folderId)||!id(binding.rootId)||!id(binding.journalFolderId)||new Set([binding.folderId,binding.rootId,binding.journalFolderId]).size!==3)throw Error("V6_JOURNAL_BINDING");
 const seal={writerId:binding.writerId,folderId:binding.folderId,rootId:binding.rootId,journalFolderId:binding.journalFolderId};
 const sealDigest=io.digest(S.canonical(seal));
 if(!hex(sealDigest))throw Error("V6_JOURNAL_DIGEST");
 const store=S.build({...io,lock:fn=>fn()},scope);
 let held=false;
 function guard(){if(!held)throw Error("V6_JOURNAL_LOCK_REQUIRED");}
 function header(){
  guard();
  const h=store.loadHeader();
  if(!h||h.state.binding!==sealDigest||S.canonical(io.head(sealScope))!==S.canonical({digest:sealDigest}))throw Error("V6_JOURNAL_POINTER_OR_BINDING_LOST");
  return h;
 }
 function lock(fn){
  if(held)throw Error("V6_JOURNAL_NESTED_LOCK");
  return io.lock(()=>store.withPinnedManifest(()=>{
   held=true;
   try{
    const h=store.loadHeader(),s=io.head(sealScope);
    if(!h&&!s&&binding.allowInitialize===true){
     store.transaction(null,()=>({schema:1,scope,revision:0,binding:sealDigest,rows:{},receipts:{}}));
     io.setHead(sealScope,{digest:sealDigest});
    }
    header();return fn();
   }finally{held=false;}
  }));
 }
 function get(k){
  guard();if(!hex(k))throw Error("V6_JOURNAL_KEY");
  const h=header(),x=store.loadKeys([k]);
  if(x.state.revision!==h.state.revision)throw Error("V6_JOURNAL_CAS");
  return x.state.rows[k]||null;
 }
 function put(k,row){
  guard();if(!hex(k)||!row||row.key!==k||!["WRITE_INTENT","PRIVATE_VERIFIED"].includes(row.status)||!id(row.objectId)||!hex(row.sha256))throw Error("V6_JOURNAL_ROW");
  const h=header(),x=store.loadKeys([k]);
  if(x.state.revision!==h.state.revision)throw Error("V6_JOURNAL_CAS");
  const old=x.state.rows[k];
  const immutable=r=>{const v={...r};delete v.status;delete v.destinationVersion;return S.canonical(v);};
  if(!old&&row.status!=="WRITE_INTENT")throw Error("V6_JOURNAL_INTENT_REQUIRED");
  if(old&&(immutable(old)!==immutable(row)||old.status==="PRIVATE_VERIFIED"&&(row.status!=="PRIVATE_VERIFIED"||row.destinationVersion!==old.destinationVersion)))throw Error("V6_JOURNAL_IMMUTABLE");
  if(row.status==="PRIVATE_VERIFIED"&&(typeof row.destinationVersion!=="string"||!/^[0-9]{1,40}$/.test(row.destinationVersion)))throw Error("V6_JOURNAL_VERSION");
  if(old&&S.canonical(old)===S.canonical(row))return;
  store.transactionKeys(h.state.revision,[k],s=>{s.rows[k]=row;s.revision++;return s;});
  const checked=get(k);if(S.canonical(checked)!==S.canonical(row))throw Error("V6_JOURNAL_READBACK");
 }
 return {lock,get,put};
}

function runV6JournalTests(make,S){
 const results=[],test=(n,f)=>{if(!f())throw Error(n);results.push(n);},fails=f=>{try{f();return false;}catch(e){return true;}};
 function digest(s){let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return (h>>>0).toString(16).padStart(8,"0").repeat(8);}
 const binding={writerId:"writer",rootId:"root",folderId:"raw",journalFolderId:"control",allowInitialize:true},key="a".repeat(64),row={status:"WRITE_INTENT",key,objectId:"reserved",sha256:"b".repeat(64),path:"小說/作品/原件.txt"};
 function fixture(){
  let f={objects:new Map(),heads:new Map(),seq:0,locked:false};
  f.io={digest,lock:fn=>{if(f.locked)throw Error("nested");f.locked=true;try{return fn();}finally{f.locked=false;}},head:k=>f.heads.get(k)||null,setHead:(k,v)=>f.heads.set(k,v),put:(scope,s)=>{const id="o"+(++f.seq);f.objects.set(id,s);return id;},get:id=>f.objects.get(id)};
  f.j=make(S,f.io,binding);return f;
 }
 test("bootstrap intent readback",()=>{let f=fixture();return f.j.lock(()=>{f.j.put(key,row);return f.j.get(key).objectId==="reserved";});});
 test("resume across invocation",()=>{let f=fixture();f.j.lock(()=>f.j.put(key,row));let j=make(S,f.io,{...binding,allowInitialize:false});return j.lock(()=>j.get(key).status==="WRITE_INTENT");});
 test("verification transition",()=>{let f=fixture();return f.j.lock(()=>{f.j.put(key,row);f.j.put(key,{...row,status:"PRIVATE_VERIFIED",destinationVersion:"1"});return f.j.get(key).status==="PRIVATE_VERIFIED";});});
 test("immutable id",()=>{let f=fixture();return f.j.lock(()=>{f.j.put(key,row);return fails(()=>f.j.put(key,{...row,objectId:"other"}));});});
 test("no verified without intent",()=>{let f=fixture();return f.j.lock(()=>fails(()=>f.j.put(key,{...row,status:"PRIVATE_VERIFIED",destinationVersion:"1"})));});
 test("no regression",()=>{let f=fixture();return f.j.lock(()=>{f.j.put(key,row);f.j.put(key,{...row,status:"PRIVATE_VERIFIED",destinationVersion:"1"});return fails(()=>f.j.put(key,row));});});
 test("lost pointer not initialized",()=>{let f=fixture();f.j.lock(()=>f.j.put(key,row));f.heads.delete("v6_transfer_journal");return fails(()=>f.j.lock(()=>{}));});
 test("lost binding not initialized",()=>{let f=fixture();f.j.lock(()=>{});f.heads.delete("v6_transfer_binding");return fails(()=>f.j.lock(()=>{}));});
 test("different folder not silently reused",()=>{let f=fixture();f.j.lock(()=>{});return fails(()=>make(S,f.io,{...binding,folderId:"other"}).lock(()=>{}));});
 test("no implicit initialization",()=>{let f=fixture();return fails(()=>make(S,f.io,{...binding,allowInitialize:false}).lock(()=>{}));});
 test("lock required",()=>{let f=fixture();return fails(()=>f.j.get(key));});
 return results;
}

/* V6 selective read-only receipt reader for an already-held placement lock. */
function readV6TransferReceiptUnderLock(S,io,b,key,held,verifyPrivateFolders){
 const hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x);
 if(typeof held!=="function"||held()!==true||typeof verifyPrivateFolders!=="function"||!hex(key)||!b||!id(b.writerId)||!id(b.rootId)||!id(b.folderId)||!id(b.journalFolderId)||new Set([b.rootId,b.folderId,b.journalFolderId]).size!==3||verifyPrivateFolders(b)!==true)throw Error("V6_TRANSFER_RECEIPT_BINDING");
 const identity={writerId:b.writerId,folderId:b.folderId,rootId:b.rootId,journalFolderId:b.journalFolderId},seal=io.digest(S.canonical(identity));
 const store=S.build(io,"v6_transfer_journal"),h=store.loadHeader(),p=io.head("v6_transfer_binding");
 if(!hex(seal)||!h||h.state.binding!==seal||!p||p.digest!==seal)throw Error("V6_TRANSFER_RECEIPT_SEAL");
 const selected=store.loadKeys([key]);
 if(!selected||selected.state.revision!==h.state.revision||S.canonical(selected.ptr)!==S.canonical(h.ptr)||held()!==true)throw Error("V6_TRANSFER_RECEIPT_RACE");
 const r=selected.state.rows[key];
 if(!r)return null;
 if(r.key!==key||r.status!=="PRIVATE_VERIFIED"||!id(r.objectId)||!hex(r.sha256)||typeof r.destinationVersion!=="string"||!/^[0-9]{1,40}$/.test(r.destinationVersion))throw Error("V6_TRANSFER_RECEIPT_UNVERIFIED");
 return r;
}

function novelV6ReadTransferReceiptUnderLock_(b,key,held){
 if(typeof held!=="function"||held()!==true||!b||b.writerId!==ScriptApp.getScriptId())throw Error("V6_TRANSFER_RECEIPT_WRITER");
 const verify=x=>{
  function privateFolder(id,parent){
   const m=novelV5Call_("drive",()=>Drive.Files.get(id,{fields:"id,mimeType,parents,ownedByMe,shared,trashed,driveId",supportsAllDrives:true}));
   if(!m||m.id!==id||m.mimeType!=="application/vnd.google-apps.folder"||m.ownedByMe!==true||m.shared!==false||m.trashed!==false||m.driveId||parent&&(!m.parents||m.parents.length!==1||m.parents[0]!==parent))return false;
   const p=novelV5Call_("drive",()=>Drive.Permissions.list(id,{fields:"nextPageToken,permissions(type,role)",supportsAllDrives:true}));
   return !p.nextPageToken&&Array.isArray(p.permissions)&&p.permissions.length===1&&p.permissions[0].type==="user"&&p.permissions[0].role==="owner";
  }
  const root=novelV5Call_("drive",()=>Drive.Files.get("root",{fields:"id"}));
  return !!(root&&root.id===x.rootId&&privateFolder(x.folderId,x.rootId)&&privateFolder(x.journalFolderId));
 };
 return readV6TransferReceiptUnderLock(NovelV5Store,novelV5PrivateIO_(b.journalFolderId,b.writerId),b,key,held,verify);
}

function testV6TransferReceiptReader(read,make,S){
 const tests=[],ok=(n,x)=>{if(!x)throw Error(n);tests.push(n)},fails=f=>{try{f();return false}catch(e){return true}};
 const digest=s=>{let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);};
 const b={writerId:"writer",rootId:"root",folderId:"raw",journalFolderId:"control",allowInitialize:true},key="a".repeat(64),row={status:"WRITE_INTENT",key,objectId:"stage",sourceId:"source",sourceVersion:"1",sha256:"b".repeat(64),path:"小說/作品/章節.txt"};
 let f={objects:new Map(),heads:new Map(),seq:0,held:false,gets:0};
 const io={digest,lock:fn=>{if(f.held)throw Error("nested lock");f.held=true;try{return fn();}finally{f.held=false;}},head:k=>f.heads.get(k)||null,setHead:(k,v)=>f.heads.set(k,v),put:(scope,v)=>{let id="o"+(++f.seq);f.objects.set(id,v);return id;},get:id=>{f.gets++;return f.objects.get(id);}};
 const j=make(S,io,b);j.lock(()=>j.put(key,row));
 const readIt=(k=key,verify=()=>true)=>read(S,io,b,k,()=>f.held,verify);
 ok("unverified intent not usable",io.lock(()=>fails(()=>readIt())));
 j.lock(()=>j.put(key,{...row,status:"PRIVATE_VERIFIED",destinationVersion:"1"}));
 f.gets=0;ok("verified receipt selective read under existing lock",io.lock(()=>readIt().objectId==="stage")&&f.gets<6);
 ok("unknown receipt is absent",io.lock(()=>readIt("c".repeat(64))===null));
 ok("private binding must remain verified",io.lock(()=>fails(()=>readIt(key,()=>false))));
 ok("no unlocked read",fails(()=>readIt()));
 f.heads.delete("v6_transfer_binding");ok("lost seal blocks receipt",io.lock(()=>fails(()=>readIt())));
 return tests;
}


/* novel_sync_v6/apps_script_private_transfer.gs */
/* V6 GAS adapter candidate. Actual services bound only by factory. No trigger, no public writes, no standalone execution; requires durable private journal and reviewed control. */
function createV6GasPrivateIO(s,control,journal,budget){
 // GAS services are injected for testing; actual factory below binds the official services.
 const fields="id,name,mimeType,version,size,modifiedTime,parents,trashed,ownedByMe,shared,driveId,appProperties,capabilities(canDownload,canCopy)";
 const folderMime="application/vnd.google-apps.folder", nativeDoc="application/vnd.google-apps.document", docx="application/vnd.openxmlformats-officedocument.wordprocessingml.document";
 const id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x);
 const asVersion=v=>typeof v==="string"&&/^[0-9]{1,40}$/.test(v)?v:Number.isSafeInteger(v)&&v>=0?String(v):null;
 if(!s||!control||!journal||!budget)throw Error("V6_GAS_DEPENDENCIES");
 function call(lane,fn){return budget.call(lane,fn);}
 function get(url,missing){
  const r=call("fetch",()=>s.fetch(url,{method:"get",headers:{Authorization:"Bearer "+s.token()},muteHttpExceptions:true,followRedirects:false}));
  const code=r.getResponseCode();budget.http(code,r.getAllHeaders());
  if(code===404&&missing)return null;
  if(code!==200){const e=Error("V6_DRIVE_HTTP_"+code);e.httpStatus=code;throw e;}
  return r;
 }
 const root="https://www.googleapis.com/drive/v3/files/";
 function metadata(k,missing=false){
  if(!id(k))throw Error("V6_DRIVE_ID");
  const r=get(root+encodeURIComponent(k)+"?supportsAllDrives=true&fields="+encodeURIComponent(fields),missing);
  if(!r)return null;
  const m=JSON.parse(r.getContentText());
  return {id:m.id,name:m.name,mime:m.mimeType,version:asVersion(m.version),size:m.size,modifiedTime:m.modifiedTime,parents:m.parents,trashed:m.trashed,ownedByMe:m.ownedByMe,shared:m.shared,driveId:m.driveId,appProperties:m.appProperties,canDownload:m.capabilities&&m.capabilities.canDownload===true,canCopy:m.capabilities&&m.capabilities.canCopy===true};
 }
 function privateFolder(m,b){return m&&m.id===b.folderId&&m.mime===folderMime&&m.trashed===false&&m.ownedByMe===true&&m.shared===false&&!m.driveId&&Array.isArray(m.parents)&&m.parents.length===1&&m.parents[0]===b.rootId;}
 function checkBinding(b){
  if(s.scriptId()!==b.writerId)return false;
  const r=metadata("root");if(!r||r.id!==b.rootId||r.trashed!==false)return false;
  if(!privateFolder(metadata(b.folderId),b))return false;
  const perms=JSON.parse(get(root+encodeURIComponent(b.folderId)+"/permissions?fields=nextPageToken%2Cpermissions(type%2Crole)&supportsAllDrives=true",false).getContentText());
  return !perms.nextPageToken&&Array.isArray(perms.permissions)&&perms.permissions.length===1&&perms.permissions[0].type==="user"&&perms.permissions[0].role==="owner";
 }
 function readSource(m,r,b){
  if(m.canDownload!==true||m.trashed!==false)throw Error("V6_DOWNLOAD_DENIED");
  let url=root+encodeURIComponent(m.id);
  if(r.method==="EXPORT"){
   if(m.mime!==nativeDoc||!((r.key==="NATIVE_TEXT"&&r.mime==="text/plain")||(r.key==="NATIVE_DOCX"&&r.mime===docx)))throw Error("V6_EXPORT_MAPPING");
   url+="/export?mimeType="+encodeURIComponent(r.mime);
  }else{
   if(r.method!=="DOWNLOAD"||r.key!=="RAW"||m.mime!==r.mime||m.mime.startsWith("application/vnd.google-apps."))throw Error("V6_RAW_MAPPING");
   if(!/^[0-9]+$/.test(String(m.size))||Number(m.size)>b.maxBytes)throw Error("V6_RAW_BUDGET");
   url+="?alt=media&supportsAllDrives=true";
  }
  return get(url,false).getContent();
 }
 function readPrivate(k,b){
  let before=metadata(k,true);if(!before)return null;
  if(before.id!==k||before.ownedByMe!==true||before.shared!==false||before.trashed!==false||before.driveId||!Array.isArray(before.parents)||before.parents.length!==1||before.parents[0]!==b.folderId||before.canDownload!==true||!/^[0-9]+$/.test(String(before.size))||Number(before.size)>b.maxBytes||before.mime.startsWith("application/vnd.google-apps."))throw Error("V6_PRIVATE_READ_GUARD");
  const bytes=get(root+encodeURIComponent(k)+"?alt=media&supportsAllDrives=true",false).getContent(),after=metadata(k);
  if(JSON.stringify(before)!==JSON.stringify(after)||bytes.length!==Number(before.size))throw Error("V6_PRIVATE_READ_RACE");
  return {meta:after,bytes};
 }
 function createPrivate(j,bytes,b){
  // No conversion. Pre-generated IDs apply to blob files, not native Google Docs.
  if(!id(j.objectId)||j.mime.startsWith("application/vnd.google-apps.")||bytes.length>b.maxBytes||s.digestBytes(bytes)!==j.sha256||!checkBinding(b))throw Error("V6_PRIVATE_CREATE_GUARD");
  const m={id:j.objectId,name:j.name,mimeType:j.mime,parents:[b.folderId],appProperties:{novelV6Intent:j.key,novelV6Writer:b.writerId}};
  const r=call("drive",()=>s.create(m,s.blob(bytes,j.mime,j.name),{fields:"id"}));
  if(!r||r.id!==j.objectId)throw Error("V6_CREATE_ID_MISMATCH");
 }
 function allocateId(){
  const r=call("drive",()=>s.generate({count:1,space:"drive",type:"files"}));
  if(!r||!Array.isArray(r.ids)||r.ids.length!==1||!id(r.ids[0]))throw Error("V6_GENERATED_ID");
  return r.ids[0];
 }
 return {lock:fn=>journal.lock(fn),checkBinding,meta:metadata,control:(sourceId,b)=>{
  const c=control.read(sourceId,b);if(!c||c.privateApproved!==true)return c;
  const m=metadata(sourceId);
  if(m.id!==sourceId||m.ownedByMe!==true||m.shared!==false||m.driveId||!Array.isArray(m.parents)||m.parents.length!==1||m.parents[0]!==c.sourceParentId||m.parents[0]===b.folderId||m.mime===folderMime)return null;
  return c;
 },digestBytes:s.digestBytes,digestText:s.digestText,getJournal:k=>journal.get(k),putJournal:(k,v)=>journal.put(k,v),reserve:lane=>{
  if(lane==="SOURCE_READ")budget.reserve({fetch:2},1000);
  else if(lane==="WRITE_AND_READBACK")budget.reserve({fetch:10,drive:1},3000);
  else throw Error("V6_RESERVE_LANE");
 },readSource,readPrivate,createPrivate,allocateId};
}

function novelV6GasPrivateIO_(control,journal,budget){
 function hex(bytes){return bytes.map(b=>((b+256)%256).toString(16).padStart(2,"0")).join("");}
 function digestBytes(bytes){return hex(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,bytes));}
 return createV6GasPrivateIO({
  scriptId:()=>ScriptApp.getScriptId(),token:()=>ScriptApp.getOAuthToken(),fetch:(url,opts)=>UrlFetchApp.fetch(url,opts),
  create:(meta,blob,opts)=>Drive.Files.create(meta,blob,opts),generate:opts=>Drive.Files.generateIds(opts),
  blob:(bytes,mime,name)=>Utilities.newBlob(bytes,mime,name),digestBytes,digestText:s=>digestBytes(Utilities.newBlob(s,"text/plain").getBytes())
 },control,journal,budget);
}

function runV6GasPrivateIOTests(make){
 const result=[],test=(n,f)=>{if(!f())throw Error(n);result.push(n);},fail=f=>{try{f();return false;}catch(e){return true;}};
 const b={writerId:"writer",folderId:"private",rootId:"rootid",maxBytes:1024};
 const base={id:"source",name:"原件",mimeType:"application/vnd.google-apps.document",version:"123",parents:["sourceparent"],trashed:false,shared:false,ownedByMe:true,capabilities:{canDownload:true}};
 function fixture(){
  let f={source:{...base},folder:{...base,id:"private",mimeType:"application/vnd.google-apps.folder",parents:["rootid"]},root:{...base,id:"rootid",mimeType:"application/vnd.google-apps.folder"},calls:[],code:200,objects:{},creates:0};
  const resp=(c,m,bytes=[1,2])=>({getResponseCode:()=>c,getAllHeaders:()=>({}),getContentText:()=>JSON.stringify(m),getContent:()=>bytes});
  const digest=()=> "a".repeat(64);
  const svc={scriptId:()=>"writer",token:()=>"synthetic",fetch:(url,opts)=>{
   f.calls.push(url);if(opts.followRedirects!==false||opts.headers.Authorization!=="Bearer synthetic")throw Error("transport auth");
   const k=decodeURIComponent(url.split("/files/")[1].split(/[/?]/)[0]);
   if(f.code!==200)return resp(f.code,{});
   if(url.includes("/permissions?"))return resp(200,f.permissions||{permissions:[{type:"user",role:"owner"}]});
   if(url.includes("/export?"))return resp(200,{},[1,2,3]);
   if(url.includes("alt=media"))return resp(200,{},f.objects[k]?.bytes||[1,2]);
   let m=k==="root"?f.root:k==="private"?f.folder:k==="source"?f.source:f.objects[k]?.meta;
   return m?resp(200,m):resp(404,{});
  },generate:()=>({ids:["reserved"]}),create:(m,blob)=>{f.creates++;f.objects[m.id]={meta:{...m,version:"1",size:String(blob.length),trashed:false,ownedByMe:true,shared:false,capabilities:{canDownload:true}},bytes:blob};return {id:m.id};},blob:bytes=>bytes,digestBytes:digest,digestText:digest};
  const ctl={read:()=>({privateApproved:true,sourceParentId:"sourceparent"})}, journal={lock:fn=>fn(),get:()=>null,put:()=>{}},budget={call:(lane,fn)=>fn(),http:()=>{},reserve:()=>{}};
  f.io=make(svc,ctl,journal,budget);return f;
 }
 test("private direct root child verified",()=>fixture().io.checkBinding(b));
 test("shared target refused",()=>{let f=fixture();f.folder.shared=true;return !f.io.checkBinding(b);});
 test("extra permission refused",()=>{let f=fixture();f.permissions={permissions:[{type:"user",role:"owner"},{type:"anyone",role:"reader"}]};return !f.io.checkBinding(b);});
 test("partial permission roster refused",()=>{let f=fixture();f.permissions={permissions:[{type:"user",role:"owner"}],nextPageToken:"more"};return !f.io.checkBinding(b);});
 test("wrong parent refused",()=>{let f=fixture();f.folder.parents=["other"];return !f.io.checkBinding(b);});
 test("source parent approval",()=>{let f=fixture();return f.io.control("source",b).privateApproved===true;});
 test("source moved refused",()=>{let f=fixture();f.source.parents=["else"];return f.io.control("source",b)===null;});
 test("shared source private isolation refused",()=>{let f=fixture();f.source.shared=true;return f.io.control("source",b)===null;});
 test("native TXT endpoint",()=>{let f=fixture();let x=f.io.readSource(f.io.meta("source"),{key:"NATIVE_TEXT",method:"EXPORT",mime:"text/plain"},b);return x.length===3&&f.calls.some(x=>x.includes("/export?mimeType=text%2Fplain"));});
 test("native DOCX endpoint",()=>{let f=fixture();return f.io.readSource(f.io.meta("source"),{key:"NATIVE_DOCX",method:"EXPORT",mime:"application/vnd.openxmlformats-officedocument.wordprocessingml.document"},b).length===3;});
 test("native arbitrary export refused",()=>{let f=fixture();return fail(()=>f.io.readSource(f.io.meta("source"),{key:"RAW",method:"EXPORT",mime:"text/plain"},b));});
 test("raw download no conversion",()=>{let f=fixture();f.source.mimeType="image/png";f.source.size="2";return f.io.readSource(f.io.meta("source"),{key:"RAW",method:"DOWNLOAD",mime:"image/png"},b).length===2&&f.calls.some(x=>x.includes("alt=media"));});
 test("HTTP failure not empty bytes",()=>{let f=fixture();f.code=429;return fail(()=>f.io.meta("source"));});
 test("missing object distinguished from error",()=>{let f=fixture();return f.io.readPrivate("missing",b)===null;});
 test("reserved upload and actual readback",()=>{let f=fixture();const j={objectId:f.io.allocateId(b),mime:"text/plain",name:"V6_RAW_synthetic.txt",key:"a".repeat(64),sha256:"a".repeat(64)};f.io.createPrivate(j,[1,2],b);let o=f.io.readPrivate(j.objectId,b);return o.meta.id==="reserved"&&o.bytes.length===2&&f.creates===1;});
 test("unsafe version not rounded",()=>{let f=fixture();f.source.version=9007199254740992;return f.io.meta("source").version===null;});
 return result;
}


/* novel_sync_v6/placement.js */
/* V6 placement executor: create-only by default; verified managed parallel update requires durable baseline and exact CAS. Never delete, force or select Canon. */
function createV6Placement(){
 const canonical=x=>x===null||typeof x!=="object"?JSON.stringify(x):Array.isArray(x)?"["+x.map(canonical).join(",")+"]":"{"+Object.keys(x).sort().map(k=>JSON.stringify(k)+":"+canonical(x[k])).join(",")+"}";
 const h40=x=>typeof x==="string"&&/^[0-9a-f]{40}$/.test(x),h64=x=>typeof x==="string"&&/^[0-9a-f]{64}$/.test(x),id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),ver=x=>typeof x==="string"&&/^[0-9]{1,40}$/.test(x);
 const validPath=x=>typeof x==="string"&&x.length<=1800&&x.startsWith("小說/")&&x.split("/").length>=3&&x.split("/").every(p=>p&&p!=="."&&p!==".."&&!p.startsWith(".")&&!/[\\\u0000-\u001f\u007f]/.test(p));
 function result(status,extra){return Object.assign({status,overall:"PARTIAL",deleteAllowed:false,overwriteAllowed:false},extra||{});}
 function source(s){
  if(!s||!validPath(s.path)||!h64(s.sha256)||!Number.isSafeInteger(s.bytes)||s.bytes<0||typeof s.mime!=="string")throw Error("V6_PLACEMENT_SOURCE");
  if(s.provider==="github"){
   if(s.repository!=="Secileya/Novel"||s.branch!=="main"||!h40(s.commit)||!h40(s.blob)||!["100644","100755"].includes(s.mode))throw Error("V6_PINNED_GIT_SOURCE");
  }else if(s.provider==="drive"){
   if(!id(s.sourceId)||!ver(s.sourceVersion)||!id(s.objectId)||!ver(s.destinationVersion)||!h64(s.key)||!["RAW","NATIVE_TEXT","NATIVE_DOCX"].includes(s.representation)||s.authority!=="PRIVATE_STAGE_ONLY")throw Error("V6_PRIVATE_SOURCE");
  }else throw Error("V6_PROVIDER");
  return s;
 }
 function locate(io,b,path){
  if(!b||!id(b.rootId)||!id(b.mirrorId)||b.rootId===b.mirrorId||!Array.isArray(b.anchor)||!b.anchor.length||b.anchor.some(x=>!x||!id(x.id)||typeof x.name!=="string"||!x.name)||b.anchor[b.anchor.length-1].id!==b.mirrorId||b.anchor[b.anchor.length-1].name!=="小說")throw Error("V6_MIRROR_BINDING");
  const folder=(m,k,name,parent)=>!!(m&&m.id===k&&m.name===name&&m.mime==="application/vnd.google-apps.folder"&&m.trashed===false&&m.ownedByMe===true&&m.shared===false&&!m.driveId&&Array.isArray(m.parents)&&m.parents.length===1&&m.parents[0]===parent);
  if(!io.rootMatches(b.rootId))return {status:"ROOT_CHANGED"};
  let parent=b.rootId;
  for(const x of b.anchor){
   if(!folder(io.meta(x.id),x.id,x.name,parent))return {status:"ANCHOR_CHANGED"};
   parent=x.id;
  }
  const pieces=path.split("/").slice(1),name=pieces.pop();
  for(const part of pieces){
   const q=io.children(parent,part);
   if(!q||q.complete!==true||!Array.isArray(q.items))return {status:"LIST_INCOMPLETE"};
   if(q.items.length!==1)return {status:q.items.length?"ANCESTOR_COLLISION":"PARENT_MISSING",parentId:parent,segment:part};
   const x=q.items[0];
   if(!folder(x,x.id,part,parent)||!folder(io.meta(x.id),x.id,part,parent))return {status:"ANCESTOR_CHANGED"};
   parent=x.id;
  }
  const q=io.children(parent,name);
  if(!q||q.complete!==true||!Array.isArray(q.items))return {status:"LIST_INCOMPLETE"};
  if(q.items.length>1)return {status:"DESTINATION_COLLISION"};
  if(q.items.length===1){
   const m=q.items[0],live=io.meta(m.id);
   if(!live||live.id!==m.id||live.name!==name||live.trashed!==false||live.ownedByMe!==true||live.shared!==false||live.driveId||live.mime==="application/vnd.google-apps.folder"||!Array.isArray(live.parents)||live.parents.length!==1||live.parents[0]!==parent||!ver(live.version))return {status:"DESTINATION_IDENTITY_REVIEW"};
   return {status:"EXISTS",parentId:parent,name,meta:live};
  }
  return {status:"ABSENT",parentId:parent,name};
 }
 function verifyBytes(io,s,r){
  if(!r||!r.bytes||r.bytes.length!==s.bytes||io.digestBytes(r.bytes)!==s.sha256)throw Error("V6_PLACEMENT_BYTES");
  if(s.provider==="github"&&io.gitBlob(r.bytes)!==s.blob)throw Error("V6_GIT_BLOB_MISMATCH");
 }
 function verifiedDrive(io,b,s,loc){
  const r=io.readDestination(loc.meta.id);
  if(!r||!r.meta||r.meta.id!==loc.meta.id||r.meta.version!==loc.meta.version||r.meta.mime!==s.mime)return null;
  if(!r.bytes||r.bytes.length!==s.bytes||io.digestBytes(r.bytes)!==s.sha256||io.gitBlob(r.bytes)!==s.blob)return null;
  const latest=locate(io,b,s.path);
  if(latest.status!=="EXISTS"||latest.meta.id!==loc.meta.id||latest.meta.version!==r.meta.version||latest.parentId!==loc.parentId)return null;
  return {provider:"drive",id:r.meta.id,version:r.meta.version,parentId:loc.parentId,path:s.path,sha256:s.sha256,bytes:s.bytes,blob:s.blob,destinationLocationVerified:true,destinationReadbackVerified:true};
 }
 // Drive v3 media updates have no verified compare-and-swap contract here.
 // Keep both files, with a content-addressed adjacent version, never overwrite.
 function mirrorVersionPath(s){
  if(!s||!validPath(s.path)||!h40(s.blob))return null;
  const at=s.path.lastIndexOf("/"),leaf=s.path.slice(at+1),m=/^(.+)\.([A-Za-z0-9]{1,12})$/.exec(leaf);
  if(!m||/_GitHub版本_[a-f0-9]{40}$/i.test(m[1]))return null;
  const name=m[1]+"_GitHub版本_"+s.blob+"."+m[2];
  try{if(encodeURIComponent(name).replace(/%[A-F0-9]{2}/g,"x").length>255)return null;}catch(e){return null;}
  const path=s.path.slice(0,at+1)+name;
  return validPath(path)?path:null;
 }
 function preserveMirrorVersion(io,b,s,r,ctrl,original){
  const out=(status,extra)=>result(status,{existingId:original.meta.id,...extra});
  if(ctrl.versionArchiveApproved!==true||typeof io.createVersionOnly!=="function"||typeof io.recordMirrorVersion!=="function"||typeof io.getMirrorVersion!=="function")return out("CONFLICT_KEEP_BOTH");
  const path=mirrorVersionPath(s);if(!path)return out("MIRROR_VERSION_FILENAME_REVIEW");
  const alt={...s,path};
  const key=io.digestText(canonical(["G2D_VERSION",b.rootId,b.mirrorId,s.path,s.blob,s.sha256,s.mime]));
  if(!h64(key))throw Error("V6_MIRROR_VERSION_KEY");
  let j=io.getIntent(key);
  const prior=io.getMirrorVersion(key);
  const base={key,operation:"G2D_VERSION_CREATE",path,originalPath:s.path,parentId:original.parentId,name:path.split("/").pop(),sha256:s.sha256,blob:s.blob,mime:s.mime,bytes:s.bytes};
  if(j&&(!id(j.objectId)||!id(j.originalId)||!ver(j.originalVersion)||Object.keys(base).some(k=>j[k]!==base[k])))throw Error("V6_MIRROR_VERSION_INTENT");
  const authority=()=>canonical(ctrl)===canonical(io.control(s.path))&&io.currentGitBlob(s.path)===s.blob;
  const originalMatches=()=>{const o=locate(io,b,s.path);return o.status==="EXISTS"&&o.meta.id===(j?j.originalId:original.meta.id)&&o.meta.version===(j?j.originalVersion:original.meta.version)&&o.parentId===original.parentId;};
  function finish(loc){
   if(!j||loc.meta.id!==j.objectId||!loc.meta.appProperties||loc.meta.appProperties.novelV6Placement!==j.key||loc.meta.appProperties.novelV6Writer!==b.writerId)return out("MIRROR_VERSION_PATH_OCCUPIED",{archivePath:path});
   const proof=verifiedDrive(io,b,alt,loc);
   if(!proof)return out("MIRROR_VERSION_READBACK_REVIEW",{archivePath:path});
   if(prior&&(prior.id!==proof.id||prior.version!==proof.version||prior.sha256!==proof.sha256||prior.blob!==proof.blob))return out("MIRROR_VERSION_CHANGED",{archivePath:path});
   const receipt={...proof,originalPath:s.path,originalId:j.originalId,originalVersion:j.originalVersion,sourceCommit:s.commit,mime:s.mime,intentKey:key,authority:"PRIVATE_MIRROR_VERSION",canonSelected:false};
   if(io.recordMirrorVersion(s,receipt,j)!==true)return out("MIRROR_VERSION_RECEIPT_PENDING",{archivePath:path});
   return out(authority()&&originalMatches()?"MIRROR_VERSION_PRESERVED":"MIRROR_VERSION_HISTORICAL_REVIEW",{archivePath:path,versionReceipt:receipt});
  }
  let loc=locate(io,b,path);
  if(loc.status==="EXISTS")return finish(loc);
  if(loc.status!=="ABSENT")return out(loc.status,{archivePath:path});
  if(prior)return out("MIRROR_VERSION_MISSING_REVIEW",{archivePath:path});
  if(j&&io.meta(j.objectId))return out("MIRROR_VERSION_INTENT_LOCATION_REVIEW",{archivePath:path});
  if(!originalMatches()||loc.parentId!==original.parentId)return out("MIRROR_VERSION_ORIGINAL_CHANGED",{archivePath:path});
  if(!j){
   j={...base,originalId:original.meta.id,originalVersion:original.meta.version,objectId:io.allocateId()};
   if(!id(j.objectId)||j.objectId===j.originalId)throw Error("V6_MIRROR_VERSION_ID");
   io.putIntent(key,j);
  }
  io.reserve();
  const guard=()=>{const q=locate(io,b,path);return authority()&&originalMatches()&&q.status==="ABSENT"&&q.parentId===j.parentId&&canonical(io.getIntent(key))===canonical(j)&&!io.meta(j.objectId);};
  if(!guard())return out("MIRROR_VERSION_RECHECK_REQUIRED",{archivePath:path});
  io.createVersionOnly(j,r.bytes,s.mime,guard);
  loc=locate(io,b,path);
  if(loc.status!=="EXISTS"||loc.meta.id!==j.objectId)return out("MIRROR_VERSION_READBACK_PENDING",{archivePath:path});
  return finish(loc);
 }
 function gitToDrive(io,b,request){
  const s=source(request);if(s.provider!=="github")throw Error("V6_DIRECTION");
  return io.lock(()=>{
   const ctrl=io.control(s.path);
   if(!ctrl||ctrl.privateMirrorApproved!==true||ctrl.path!==s.path||ctrl.commit!==s.commit||ctrl.blob!==s.blob||ctrl.sha256!==s.sha256||ctrl.mime!==s.mime||ctrl.bytes!==s.bytes)return result("MIRROR_APPROVAL_REQUIRED");
   const r=io.readPinnedGit(s);verifyBytes(io,s,r);
   if(io.currentGitBlob(s.path)!==s.blob)return result("SOURCE_ADVANCED");
   const remember=r=>typeof io.rememberMirrorPath!=="function"||io.rememberMirrorPath(s,r)===true;
   let loc=locate(io,b,s.path);
   if(loc.status==="EXISTS"){
    const known=typeof io.mirrorPathKnown==="function"?io.mirrorPathKnown(s.path):null;
    if(known?.kind==="LEGACY_PATH_HINT"&&(known.objectId!==loc.meta.id||known.legacyBlob!==s.blob))return result("LEGACY_IDENTITY_OR_VERSION_REVIEW");
    if(known?.kind==="MIRROR_PATH_OBSERVED"&&known.id!==loc.meta.id)return result("MIRROR_IDENTITY_REVIEW");
    const receipt=loc.meta.mime===s.mime&&!loc.meta.mime.startsWith("application/vnd.google-apps.")?verifiedDrive(io,b,s,loc):null;
    if(known?.kind==="LEGACY_PATH_HINT"){
     if(!receipt)return result("LEGACY_RAW_OR_FORMAT_REVIEW");
     if(io.currentGitBlob(s.path)!==s.blob||JSON.stringify(ctrl)!==JSON.stringify(io.control(s.path))||JSON.stringify(known)!==JSON.stringify(io.mirrorPathKnown(s.path)))return result("LEGACY_ADOPTION_RECHECK_REQUIRED");
    }
    if(receipt&&!remember(receipt))return result("MIRROR_PATH_HISTORY_PENDING",{receipt});
    return receipt?result(io.currentGitBlob(s.path)===s.blob&&JSON.stringify(ctrl)===JSON.stringify(io.control(s.path))?"CORRECT_LOCATION_VERIFIED":"HISTORICAL_VERSION_VERIFIED",{receipt}):preserveMirrorVersion(io,b,s,r,ctrl,loc);
   }
   if(loc.status!=="ABSENT")return result(loc.status);
   if(typeof io.mirrorPathHistory==="function"&&io.mirrorPathHistory(s.path))return result("MIRROR_ORIGINAL_MISSING_REVIEW");
   if(typeof io.getMirrorVersion==="function"){
    const priorKey=io.digestText(canonical(["G2D_VERSION",b.rootId,b.mirrorId,s.path,s.blob,s.sha256,s.mime]));
    if(!h64(priorKey))throw Error("V6_MIRROR_VERSION_KEY");
    const prior=io.getIntent(priorKey);
    if(prior&&prior.operation==="G2D_VERSION_CREATE"&&prior.originalPath===s.path&&prior.blob===s.blob||io.getMirrorVersion(priorKey))return result("MIRROR_ORIGINAL_MISSING_REVIEW");
   }
   const key=io.digestText(JSON.stringify(["G2D",b.rootId,b.mirrorId,s.path,s.blob,s.sha256,loc.parentId,s.mime]));
   if(!h64(key))throw Error("V6_PLACEMENT_KEY");
   let j=io.getIntent(key);
   if(j){
    if(j.key!==key||j.parentId!==loc.parentId||j.name!==loc.name||j.sha256!==s.sha256||j.path!==s.path||!id(j.objectId))throw Error("V6_PLACEMENT_INTENT_MISMATCH");
    if(io.meta(j.objectId))return result("INTENT_OBJECT_NOT_AT_EXPECTED_LOCATION");
   }else{
    j={key,parentId:loc.parentId,name:loc.name,sha256:s.sha256,path:s.path,objectId:io.allocateId()};
    if(!id(j.objectId))throw Error("V6_PLACEMENT_ID");
    io.putIntent(key,j);
   }
   const fresh=io.control(s.path),again=locate(io,b,s.path);
   if(JSON.stringify(ctrl)!==JSON.stringify(fresh)||io.currentGitBlob(s.path)!==s.blob||again.status!=="ABSENT"||again.parentId!==j.parentId)return result("WRITE_RECHECK_REQUIRED");
   io.reserve();io.createOnly(j,r.bytes,s.mime);
   loc=locate(io,b,s.path);
   if(loc.status!=="EXISTS"||loc.meta.id!==j.objectId)return result("DESTINATION_READBACK_PENDING");
   const receipt=verifiedDrive(io,b,s,loc);
   if(!receipt)return result("DESTINATION_READBACK_PENDING");
   if(!remember(receipt))return result("MIRROR_PATH_HISTORY_PENDING",{receipt});
   return result(io.currentGitBlob(s.path)===s.blob&&JSON.stringify(ctrl)===JSON.stringify(io.control(s.path))?"CORRECT_LOCATION_VERIFIED":"HISTORICAL_VERSION_VERIFIED",{receipt});
  });
 }

 // Conflict editions are adjacent immutable raw representations, never the
 // original path or an automatically selected Canon. Native TXT/DOCX share
 // a stem for the same source/version; the public name never exposes source ID.
 function conflictPath(s,digestText){
  if(!s||!validPath(s.path)||!id(s.sourceId)||!ver(s.sourceVersion)||typeof digestText!=="function")return null;
  const slash=s.path.lastIndexOf("/"),name=s.path.slice(slash+1),m=/^(.+)\.([A-Za-z0-9]{1,12})$/.exec(name);
  if(!m||/_Drive異版_v[0-9]+_[a-f0-9]{24}$/i.test(m[1]))return null;
  const prefix=s.path.slice(0,slash+1),stem=prefix+m[1];
  const hash=digestText(canonical(["V6_CONFLICT_EDITION",s.sourceId,s.sourceVersion,stem]));
  if(!h64(hash))return null;
  const leaf=m[1]+"_Drive異版_v"+s.sourceVersion+"_"+hash.slice(0,24)+"."+m[2];
  let bytes;try{bytes=encodeURIComponent(leaf).replace(/%[A-F0-9]{2}/g,"x").length;}catch(e){return null;}
  const p=prefix+leaf;return bytes<=255&&validPath(p)?p:null;
 }
 function archiveConflict(io,s,r,prior,grant,claim,allowed){
  const pending=(status,extra)=>result(status,{source:s,existingBlob:prior?prior.blob:null,...extra});
  if(typeof io.conflictGrant!=="function"||typeof io.conflictClaim!=="function"||typeof io.recordConflict!=="function")return pending("CONFLICT_KEEP_BOTH");
  const path=conflictPath(s,io.digestText);
  if(!path)return pending("CONFLICT_FILENAME_REVIEW");
  const context={originalPath:s.path,archivePath:path,sourceId:s.sourceId,sourceVersion:s.sourceVersion,representation:s.representation,sha256:s.sha256,bytes:s.bytes,mime:s.mime,originalBlob:prior?prior.blob:null};
  const ac=io.conflictClaim(s,context),g=io.conflictGrant(s,context);
  const claimOK=x=>x&&x.conflict===false&&x.parallelPathApproved===true&&x.conflictArchiveApproved===true&&x.sourceId===s.sourceId&&x.representation===s.representation&&x.originalPath===s.path&&x.path===path;
  const grantOK=x=>x&&x.conflictArchiveApproved===true&&x.originalPath===s.path&&x.originalBlob===context.originalBlob&&x.path===path&&x.sourceId===s.sourceId&&x.sourceVersion===s.sourceVersion&&x.representation===s.representation&&x.sha256===s.sha256&&x.mime===s.mime&&x.bytes===s.bytes&&x.repository==="Secileya/Novel"&&x.branch==="main"&&x.canonWrite===false&&x.layer==="PARALLEL_CONFLICT_ONLY"&&x.explicitOwnerApproval===true&&Number.isSafeInteger(x.revision)&&x.revision>0&&x.parentGrantDigest===io.digestText(canonical(grant));
  if(!claimOK(ac)||!grantOK(g))return pending("CONFLICT_ARCHIVE_APPROVAL_REQUIRED",{archivePath:path});
  const key=io.digestText(canonical(["V6_CONFLICT_WRITE",s.sourceId,s.sourceVersion,s.representation,s.path,path,s.sha256]));
  if(!h64(key))throw Error("V6_CONFLICT_INTENT_KEY");
  const h=io.head();if(!h40(h))throw Error("V6_GIT_HEAD");
  const read=p=>{const o=io.readGit(p);if(o===null)return null;if(!o||o.path!==p||!h40(o.commit)||!h40(o.blob)||o.mode!=="100644"||!o.bytes||io.gitBlob(o.bytes)!==o.blob)throw Error("V6_CONFLICT_READBACK");return o;};
  const exact=o=>!!(o&&o.bytes.length===s.bytes&&io.digestBytes(o.bytes)===s.sha256);
  const originalMatches=()=>{const o=read(s.path);return prior?!!(o&&o.blob===prior.blob&&o.bytes.length===prior.bytes.length&&io.digestBytes(o.bytes)===io.digestBytes(prior.bytes)):o===null;};
  const authority=()=>allowed(io.publicationGrant(s))&&canonical(grant)===canonical(io.publicationGrant(s))&&canonical(claim)===canonical(io.claim(s.path,s))&&io.sourceCurrent(s)&&canonical(ac)===canonical(io.conflictClaim(s,context))&&canonical(g)===canonical(io.conflictGrant(s,context));
  const next={key,operation:"CONFLICT_CREATE",path,originalPath:s.path,originalBlob:context.originalBlob,sha256:s.sha256,sourceId:s.sourceId,sourceVersion:s.sourceVersion,representation:s.representation};
  let j=io.getIntent(key);
  if(j&&canonical(j)!==canonical(next))return pending("CONFLICT_ORIGINAL_CHANGED_REVIEW",{archivePath:path});
  function finish(o){
   if(!exact(o))return pending("CONFLICT_ARCHIVE_READBACK_PENDING",{archivePath:path});
   const receipt={path,originalPath:s.path,originalBlob:context.originalBlob,commit:o.commit,blob:o.blob,sha256:s.sha256,bytes:s.bytes,sourceId:s.sourceId,sourceVersion:s.sourceVersion,representation:s.representation,sourceStageKey:s.key,sourceStageObjectId:s.objectId,sourceStageVersion:s.destinationVersion,mime:s.mime,destinationReadbackVerified:true,destinationLocationVerified:true,authority:"PARALLEL_CONFLICT_ONLY",canonSelected:false};
   if(!authority()||!originalMatches())return pending("CONFLICT_ARCHIVE_HISTORICAL",{archivePath:path,conflictReceipt:receipt});
   if(io.recordConflict(s,receipt,j,ac)!==true)return pending("CONFLICT_ARCHIVE_RECEIPT_PENDING",{archivePath:path,conflictReceipt:receipt});
   return pending("CONFLICT_ARCHIVED",{archivePath:path,conflictReceipt:receipt});
  }
  const existing=read(path);
  if(existing){
   // Never adopt an unrelated same-named file, even if bytes coincide.
   if(!j||!exact(existing))return pending("CONFLICT_ARCHIVE_PATH_OCCUPIED",{archivePath:path});
   return finish(existing);
  }
  if(io.pathHasHistory(path))return pending("CONFLICT_ARCHIVE_HISTORY_REVIEW",{archivePath:path});
  if(!originalMatches())return pending("CONFLICT_ORIGINAL_CHANGED_REVIEW",{archivePath:path});
  if(!j){io.putIntent(key,next);j=next;}
  io.reserve();
  const guard=()=>authority()&&io.head()===h&&originalMatches()&&read(path)===null&&!io.pathHasHistory(path)&&canonical(io.getIntent(key))===canonical(j);
  if(!guard())return pending("CONFLICT_ARCHIVE_RECHECK_REQUIRED",{archivePath:path});
  io.createGitOnly({path,expectedHead:h,expectedAbsent:true,bytes:r.bytes,sha256:s.sha256,mime:s.mime},guard);
  return finish(read(path));
 }
 function driveToGit(io,request){
  const s=source(request);if(s.provider!=="drive")throw Error("V6_DIRECTION");
  return io.lock(()=>{
   const grant=io.publicationGrant(s);
   const allowed=g=>g&&g.explicitOwnerApproval===true&&((!g.grantKind||g.grantKind==="EXACT_REVIEW")&&g.contentReviewed===true||g.grantKind==="CONTINUING_SCOPE"&&g.futureAuthorContentApproved===true&&g.automaticScreeningPassed===true&&h64(g.policyDigest)&&id(g.scopeRuleId)&&id(g.routeKey)&&Number.isSafeInteger(g.routeRevision)&&g.routeRevision>0)&&g.metadataReviewed===true&&g.thirdPartyRightsReviewed===true&&g.sourceId===s.sourceId&&g.sourceVersion===s.sourceVersion&&g.representation===s.representation&&g.path===s.path&&g.sha256===s.sha256&&g.mime===s.mime&&g.bytes===s.bytes&&g.repository==="Secileya/Novel"&&g.branch==="main"&&g.layer==="PARALLEL_SOURCE_ONLY"&&g.canonWrite===false&&Number.isSafeInteger(g.revision)&&g.revision>0;
   if(!allowed(grant))return result("PUBLICATION_APPROVAL_REQUIRED");
   const c=io.claim(s.path,s);
   if(!c||c.sourceId!==s.sourceId||c.representation!==s.representation||c.path!==s.path||c.parallelPathApproved!==true||c.conflict!==false&&!(c.conflict===true&&c.conflictArchiveEligible===true))return result("ROUTE_CLAIM_REVIEW");
   const r=io.readPrivateStage(s);
   if(!r||r.objectId!==s.objectId||r.version!==s.destinationVersion||r.key!==s.key||r.privateVerified!==true)throw Error("V6_STAGE_READBACK");
   verifyBytes(io,s,r);
   if(!io.sourceCurrent(s))return result("SOURCE_ADVANCED");
   const head=io.head();if(!h40(head))throw Error("V6_GIT_HEAD");
   const locate=()=>{const o=io.readGit(s.path);if(o===null)return null;if(!o||o.path!==s.path||!h40(o.commit)||!h40(o.blob)||o.mode!=="100644"||!o.bytes||io.gitBlob(o.bytes)!==o.blob)throw Error("V6_GIT_DESTINATION_READBACK");return o;};
   const exact=o=>!!(o&&o.bytes.length===s.bytes&&io.digestBytes(o.bytes)===s.sha256);
   const prior=locate();
   const conflict=()=>archiveConflict(io,s,r,prior,grant,c,allowed);
   if(c.conflict===true)return prior&&exact(prior)?result("CONFLICT_CONTENT_PRESENT_AT_ORIGINAL",{source:s,existingBlob:prior.blob}):conflict();
   const currentAuthority=()=>io.sourceCurrent(s)&&canonical(grant)===canonical(io.publicationGrant(s))&&canonical(c)===canonical(io.claim(s.path,s));
   const key=io.digestText(JSON.stringify(["D2G",s.sourceId,s.sourceVersion,s.representation,s.path,s.sha256]));
   if(!h64(key))throw Error("V6_PLACEMENT_KEY");
   const receiptFor=o=>({path:s.path,commit:o.commit,blob:o.blob,sha256:s.sha256,bytes:s.bytes,destinationLocationVerified:true,destinationReadbackVerified:true});
   const readBase=()=>typeof io.getBaseline==="function"?io.getBaseline(s):null;
   const previous=readBase();
   const baseValid=b=>!!(b&&b.verified===true&&b.sourceId===s.sourceId&&b.representation===s.representation&&b.path===s.path&&b.mime===s.mime&&ver(b.sourceVersion)&&h40(b.commit)&&h40(b.blob)&&h64(b.sha256)&&h64(b.key)&&id(b.objectId)&&ver(b.destinationVersion)&&Number.isSafeInteger(b.bytes)&&b.bytes>=0);
   const cmp=(a,b)=>{a=a.replace(/^0+(?=\d)/,"");b=b.replace(/^0+(?=\d)/,"");return a.length-b.length||(a===b?0:a>b?1:-1);};
   const journaled=io.getIntent(key);
   function intentFor(mode,base){return {key,path:s.path,sha256:s.sha256,sourceId:s.sourceId,sourceVersion:s.sourceVersion,representation:s.representation,operation:mode,expectedBlob:base?base.blob:null};}
   function compatibleIntent(j,expected){
    // Preserve recovery for older V6 create-only intents. Never reinterpret
    // an old create intent as permission to update an existing file.
    const legacy={key,path:s.path,sha256:s.sha256,sourceId:s.sourceId,sourceVersion:s.sourceVersion,representation:s.representation};
    return canonical(j)===canonical(expected)||expected.operation==="CREATE"&&canonical(j)===canonical(legacy);
   }
   function finish(o,intent){
    const receipt=receiptFor(o);
    if(!currentAuthority())return result("HISTORICAL_VERSION_VERIFIED",{receipt});
    // A trusted durable baseline may only advance after current, exact readback.
    // Existing coincidental matches require explicit adoption or a prior intent.
    if(typeof io.recordBaseline==="function"&&(intent||c.adoptionApproved===true)){
     if(previous&&(!baseValid(previous)||cmp(s.sourceVersion,previous.sourceVersion)<0||cmp(s.sourceVersion,previous.sourceVersion)===0&&(previous.sha256!==s.sha256||previous.blob!==o.blob)))return result("BASELINE_REVIEW",{receipt});
     if(io.recordBaseline(s,receipt,intent,previous,c)!==true)return result("BASELINE_WRITE_PENDING",{receipt});
    }
    return result("CORRECT_LOCATION_VERIFIED",{receipt});
   }
   if(prior&&exact(prior)){
    if(journaled&&!compatibleIntent(journaled,intentFor(journaled.operation==="UPDATE"?"UPDATE":"CREATE",journaled.operation==="UPDATE"?{blob:journaled.expectedBlob}:null)))throw Error("V6_INTENT_MISMATCH");
    return finish(prior,journaled);
   }
   let mode="CREATE",expected=null;
   if(prior){
    // Update only a managed parallel file at its last independently verified
    // version. All other divergent content stays intact.
    if(!baseValid(previous)||c.managedUpdateApproved!==true||typeof io.verifyBaseline!=="function"||typeof io.updateGitOnly!=="function"||typeof io.recordBaseline!=="function")return conflict();
    if(cmp(s.sourceVersion,previous.sourceVersion)<=0||s.sha256===previous.sha256||prior.blob!==previous.blob||prior.bytes.length!==previous.bytes||io.digestBytes(prior.bytes)!==previous.sha256)return conflict();
    if(io.verifyBaseline(previous)!==true)return result("BASELINE_REVIEW",{source:s,existingBlob:prior.blob});
    mode="UPDATE";expected=previous;
   }else if(previous||io.pathHasHistory(s.path))return result("PATH_HISTORY_REVIEW");
   const intent=intentFor(mode,expected);
   if(journaled&&!compatibleIntent(journaled,intent))throw Error("V6_INTENT_MISMATCH");
   if(!journaled)io.putIntent(key,intent);
   io.reserve();
   const guard=()=>{
    if(!allowed(io.publicationGrant(s))||!currentAuthority()||io.head()!==head||canonical(readBase())!==canonical(previous))return false;
    const now=locate();
    return mode==="CREATE"?!now&&!io.pathHasHistory(s.path):!!(now&&now.blob===expected.blob&&now.bytes.length===expected.bytes&&io.digestBytes(now.bytes)===expected.sha256&&io.verifyBaseline(expected)===true);
   };
   if(!guard())return result("WRITE_RECHECK_REQUIRED");
   const request={path:s.path,expectedHead:head,bytes:r.bytes,sha256:s.sha256,mime:s.mime};
   if(mode==="CREATE")io.createGitOnly({...request,expectedAbsent:true},guard);
   else io.updateGitOnly({...request,expectedBlob:expected.blob},guard);
   const o=locate();if(!exact(o))return result("DESTINATION_READBACK_PENDING");
   return finish(o,journaled||intent);
  });
 }
 return {locate,gitToDrive,driveToGit,conflictPath,mirrorVersionPath};
}

function runV6PlacementTests(make,scopeAuthority){
 const E=make(),tests=[],test=(n,f)=>{if(!f())throw Error(n);tests.push(n);},fail=f=>{try{f();return false;}catch(e){return true;}};
 const H="a".repeat(64),G="b".repeat(40),C="c".repeat(40),path="小說/作品/01_章節/120_測試.txt",raw=[0,255,13,10];
 const digest=b=>JSON.stringify(b)===JSON.stringify(raw)?H:"f".repeat(64),gitBlob=b=>JSON.stringify(b)===JSON.stringify(raw)?G:"e".repeat(40);
 const s={provider:"github",repository:"Secileya/Novel",branch:"main",commit:C,blob:G,mode:"100644",path,sha256:H,bytes:raw.length,mime:"text/plain"};
 const b={rootId:"root",mirrorId:"mirror",anchor:[{id:"mirror",name:"小說"}]};
 const folder=(id,name,parent)=>({id,name,parents:[parent],mime:"application/vnd.google-apps.folder",trashed:false,ownedByMe:true,shared:false,version:"1"});
 function fixture(){
  let f={items:{mirror:folder("mirror","小說","root"),p:folder("p","作品","mirror"),chap:folder("chap","01_章節","p")},data:{},journal:new Map(),alloc:0,writes:0,head:C,current:G,complete:true,approved:true};
  f.add=(id,parent,bytes=raw)=>{f.items[id]={id,name:"120_測試.txt",parents:[parent],mime:"text/plain",trashed:false,ownedByMe:true,shared:false,version:"1"};f.data[id]=bytes;};
  f.io={lock:fn=>fn(),rootMatches:r=>r==="root",meta:id=>f.items[id]||null,children:(p,n)=>({complete:f.complete,items:Object.values(f.items).filter(x=>x.name===n&&x.parents[0]===p)}),control:()=>({...s,privateMirrorApproved:f.approved}),readPinnedGit:()=>({bytes:raw}),currentGitBlob:()=>f.current,digestBytes:digest,gitBlob,digestText:()=>H,readDestination:id=>({meta:f.items[id],bytes:f.data[id]}),getIntent:k=>f.journal.get(k),putIntent:(k,v)=>f.journal.set(k,v),allocateId:()=>"reserved"+(++f.alloc),reserve:()=>{},createOnly:(j,bytes)=>{f.writes++;f.add(j.objectId,j.parentId,bytes);}};
  return f;
 }
 test("exact bytes at wrong parent do not satisfy",()=>{let f=fixture();f.add("old","p");let r=E.gitToDrive(f.io,b,s);return r.status==="CORRECT_LOCATION_VERIFIED"&&r.receipt.parentId==="chap"&&f.items.old&&f.writes===1;});
 test("legacy same ID same blob can adopt without new file",()=>{let f=fixture();f.add("old","chap");f.io.mirrorPathKnown=()=>({kind:"LEGACY_PATH_HINT",objectId:"old",legacyBlob:s.blob});let n=0;f.io.rememberMirrorPath=()=>{n++;return true;};return E.gitToDrive(f.io,b,s).status==="CORRECT_LOCATION_VERIFIED"&&n===1&&f.writes===0;});
 test("legacy different ID cannot adopt or create alternate",()=>{let f=fixture();f.add("old","chap");f.io.mirrorPathKnown=()=>({kind:"LEGACY_PATH_HINT",objectId:"other",legacyBlob:s.blob});return E.gitToDrive(f.io,b,s).status==="LEGACY_IDENTITY_OR_VERSION_REVIEW"&&f.writes===0;});
 test("legacy changed blob held before adoption",()=>{let f=fixture();f.add("old","chap");f.io.mirrorPathKnown=()=>({kind:"LEGACY_PATH_HINT",objectId:"old",legacyBlob:"f".repeat(40)});return E.gitToDrive(f.io,b,s).status==="LEGACY_IDENTITY_OR_VERSION_REVIEW"&&f.writes===0;});
 test("legacy wrapper or different raw bytes held",()=>{let f=fixture();f.add("old","chap",[1]);f.io.mirrorPathKnown=()=>({kind:"LEGACY_PATH_HINT",objectId:"old",legacyBlob:s.blob});return E.gitToDrive(f.io,b,s).status==="LEGACY_RAW_OR_FORMAT_REVIEW"&&f.writes===0;});
 test("legacy source change during verification cannot record adoption",()=>{let f=fixture();f.add("old","chap");f.io.mirrorPathKnown=()=>({kind:"LEGACY_PATH_HINT",objectId:"old",legacyBlob:s.blob});let read=f.io.readDestination,n=0;f.io.readDestination=id=>{let x=read(id);f.current="e".repeat(40);return x;};f.io.rememberMirrorPath=()=>{n++;return true;};return E.gitToDrive(f.io,b,s).status==="LEGACY_ADOPTION_RECHECK_REQUIRED"&&n===0;});
 test("existing observed ID replacement held",()=>{let f=fixture();f.add("old","chap");f.io.mirrorPathKnown=()=>({kind:"MIRROR_PATH_OBSERVED",id:"other"});return E.gitToDrive(f.io,b,s).status==="MIRROR_IDENTITY_REVIEW"&&f.writes===0;});
 test("existing exact location reused",()=>{let f=fixture();f.add("old","chap");return E.gitToDrive(f.io,b,s).status==="CORRECT_LOCATION_VERIFIED"&&f.writes===0;});
 test("source advanced during existing readback",()=>{let f=fixture();f.add("old","chap");let read=f.io.readDestination;f.io.readDestination=id=>{let r=read(id);f.current="e".repeat(40);return r;};return E.gitToDrive(f.io,b,s).status==="HISTORICAL_VERSION_VERIFIED"&&f.writes===0;});
 test("conflict never overwritten",()=>{let f=fixture();f.add("old","chap",[1]);return E.gitToDrive(f.io,b,s).status==="CONFLICT_KEEP_BOTH"&&f.writes===0;});
 test("duplicate name held",()=>{let f=fixture();f.add("old","chap");f.add("two","chap");return E.gitToDrive(f.io,b,s).status==="DESTINATION_COLLISION";});
 test("missing parent held",()=>{let f=fixture();delete f.items.chap;return E.gitToDrive(f.io,b,s).status==="PARENT_MISSING";});
 test("incomplete list never absence",()=>{let f=fixture();f.complete=false;return E.gitToDrive(f.io,b,s).status==="LIST_INCOMPLETE";});
 test("mirror moved",()=>{let f=fixture();f.items.mirror.parents=["other"];return E.gitToDrive(f.io,b,s).status==="ANCHOR_CHANGED";});
 test("pinned Git mismatch",()=>{let f=fixture();f.io.readPinnedGit=()=>({bytes:[0,0,0,0]});return fail(()=>E.gitToDrive(f.io,b,s))&&f.writes===0;});
 test("source advanced before write",()=>{let f=fixture();f.current="e".repeat(40);return E.gitToDrive(f.io,b,s).status==="SOURCE_ADVANCED";});
 test("lost response no duplicate",()=>{let f=fixture(),c=f.io.createOnly;f.io.createOnly=(...x)=>{c(...x);throw Error("lost");};let yes=fail(()=>E.gitToDrive(f.io,b,s));f.io.createOnly=c;return yes&&E.gitToDrive(f.io,b,s).status==="CORRECT_LOCATION_VERIFIED"&&f.writes===1;});
 test("intent moved cannot recreate",()=>{let f=fixture();f.io.createOnly=(j)=>{f.add(j.objectId,"p");throw Error("lost");};fail(()=>E.gitToDrive(f.io,b,s));return E.gitToDrive(f.io,b,s).status==="INTENT_OBJECT_NOT_AT_EXPECTED_LOCATION";});
 function versions(){
  const f=fixture(),control=f.io.control;f.add("old","chap",[1]);f.v=new Map();f.b={...b,writerId:"writer"};f.versionApproved=true;
  f.io.control=()=>({...control(),versionArchiveApproved:f.versionApproved});
  f.io.getMirrorVersion=k=>f.v.get(k)||null;
  f.io.recordMirrorVersion=(s,r,j)=>{f.v.set(j.key,r);return true;};
  f.io.createVersionOnly=(j,bytes,mime,guard)=>{if(!guard())throw Error("guard");f.writes++;f.add(j.objectId,j.parentId,bytes);f.items[j.objectId].name=j.name;f.items[j.objectId].appProperties={novelV6Placement:j.key,novelV6Writer:"writer"};};
  return f;
 }
 test("Git version saved beside divergent Drive original",()=>{let f=versions(),r=E.gitToDrive(f.io,f.b,s);return r.status==="MIRROR_VERSION_PRESERVED"&&r.archivePath===E.mirrorVersionPath(s)&&f.data.old[0]===1&&f.writes===1&&r.versionReceipt.canonSelected===false;});
 test("Git mirror version idempotent",()=>{let f=versions();E.gitToDrive(f.io,f.b,s);return E.gitToDrive(f.io,f.b,s).status==="MIRROR_VERSION_PRESERVED"&&f.writes===1;});
 test("no archive opt in no mutation",()=>{let f=versions();f.versionApproved=false;return E.gitToDrive(f.io,f.b,s).status==="CONFLICT_KEEP_BOTH"&&f.writes===0;});
 test("original changes just before creation stops",()=>{let f=versions();f.io.reserve=()=>{f.items.old.version="2";};return E.gitToDrive(f.io,f.b,s).status==="MIRROR_VERSION_RECHECK_REQUIRED"&&f.writes===0;});
 test("source advances before create stops",()=>{let f=versions();f.io.reserve=()=>{f.current="e".repeat(40);};return E.gitToDrive(f.io,f.b,s).status==="MIRROR_VERSION_RECHECK_REQUIRED"&&f.writes===0;});
 test("lost mirror version response recovered by reserved identity",()=>{let f=versions(),create=f.io.createVersionOnly;f.io.createVersionOnly=(...x)=>{create(...x);throw Error("lost");};let lost=fail(()=>E.gitToDrive(f.io,f.b,s));f.io.createVersionOnly=create;return lost&&E.gitToDrive(f.io,f.b,s).status==="MIRROR_VERSION_PRESERVED"&&f.writes===1;});
 test("deleted verified alternate not recreated",()=>{let f=versions(),r=E.gitToDrive(f.io,f.b,s);delete f.items[r.versionReceipt.id];return E.gitToDrive(f.io,f.b,s).status==="MIRROR_VERSION_MISSING_REVIEW"&&f.writes===1;});
 test("unrelated same-name alternate never adopted",()=>{let f=versions();f.add("stranger","chap");f.items.stranger.name=E.mirrorVersionPath(s).split("/").pop();return E.gitToDrive(f.io,f.b,s).status==="MIRROR_VERSION_PATH_OCCUPIED"&&f.writes===0;});
 test("native original kept without attempting raw download",()=>{let f=versions();f.items.old.mime="application/vnd.google-apps.document";let read=f.io.readDestination;f.io.readDestination=k=>{if(k==="old")throw Error("native");return read(k);};return E.gitToDrive(f.io,f.b,s).status==="MIRROR_VERSION_PRESERVED"&&f.items.old.mime==="application/vnd.google-apps.document";});
 test("deleted original after adjacent version is not recreated",()=>{let f=versions();E.gitToDrive(f.io,f.b,s);delete f.items.old;return E.gitToDrive(f.io,f.b,s).status==="MIRROR_ORIGINAL_MISSING_REVIEW"&&f.writes===1;});
 test("later original edit retains version without claiming resolved",()=>{let f=versions();E.gitToDrive(f.io,f.b,s);f.items.old.version="2";return E.gitToDrive(f.io,f.b,s).status==="MIRROR_VERSION_HISTORICAL_REVIEW"&&f.writes===1;});
 test("original observed at old blob blocks different blob recreation",()=>{let f=fixture(),known=null;f.io.rememberMirrorPath=(s,r)=>{known=r;return true;};f.io.mirrorPathHistory=()=>known;f.add("old","chap");if(E.gitToDrive(f.io,b,s).status!=="CORRECT_LOCATION_VERIFIED")return false;delete f.items.old;const next={...s,blob:"e".repeat(40),sha256:"f".repeat(64)};f.current=next.blob;f.io.control=()=>({...next,privateMirrorApproved:true});f.io.readPinnedGit=()=>({bytes:[1,2,3,4]});return E.gitToDrive(f.io,b,next).status==="MIRROR_ORIGINAL_MISSING_REVIEW"&&f.writes===0;});
 test("path history persistence failure cannot report exact",()=>{let f=fixture();f.add("old","chap");f.io.rememberMirrorPath=()=>false;return E.gitToDrive(f.io,b,s).status==="MIRROR_PATH_HISTORY_PENDING";});
 const d={provider:"drive",sourceId:"src",sourceVersion:"3",objectId:"stage",destinationVersion:"1",key:H,representation:"RAW",authority:"PRIVATE_STAGE_ONLY",path,sha256:H,mime:"text/plain",bytes:4};
 function forward(){
  let f={grant:{...d,explicitOwnerApproval:true,contentReviewed:true,metadataReviewed:true,thirdPartyRightsReviewed:true,repository:"Secileya/Novel",branch:"main",layer:"PARALLEL_SOURCE_ONLY",canonWrite:false,revision:1},current:true,claim:{sourceId:"src",representation:"RAW",path,conflict:false,parallelPathApproved:true},j:new Map(),dest:null,writes:0,history:false};
  f.io={lock:fn=>fn(),publicationGrant:()=>f.grant,claim:()=>f.claim,readPrivateStage:()=>({objectId:"stage",version:"1",key:H,privateVerified:true,bytes:raw}),sourceCurrent:()=>f.current,head:()=>C,readGit:()=>f.dest,pathHasHistory:()=>f.history,digestText:()=>H,digestBytes:digest,gitBlob,getIntent:k=>f.j.get(k),putIntent:(k,v)=>f.j.set(k,v),reserve:()=>{},createGitOnly:x=>{if(f.dest)throw Error("exists");f.writes++;f.dest={path:x.path,commit:C,blob:G,mode:"100644",bytes:x.bytes};}};return f;
 }
 test("no grant no public write",()=>{let f=forward();f.grant=null;return E.driveToGit(f.io,d).status==="PUBLICATION_APPROVAL_REQUIRED"&&f.writes===0;});
 test("route alone no grant",()=>{let f=forward();delete f.grant.contentReviewed;return E.driveToGit(f.io,d).status==="PUBLICATION_APPROVAL_REQUIRED";});
 test("companion collision blocks",()=>{let f=forward();f.claim.conflict=true;return E.driveToGit(f.io,d).status==="ROUTE_CLAIM_REVIEW";});
 test("canonical write denied",()=>{let f=forward();f.grant.canonWrite=true;return E.driveToGit(f.io,d).status==="PUBLICATION_APPROVAL_REQUIRED";});
 test("exact approved creation",()=>{let f=forward();return E.driveToGit(f.io,d).status==="CORRECT_LOCATION_VERIFIED"&&f.writes===1;});
 test("source advanced during Git readback",()=>{let f=forward();f.dest={path,commit:C,blob:G,mode:"100644",bytes:raw};let read=f.io.readGit;f.io.readGit=()=>{f.current=false;return read();};return E.driveToGit(f.io,d).status==="HISTORICAL_VERSION_VERIFIED"&&f.writes===0;});
 test("existing divergent version preserved",()=>{let f=forward();f.dest={path,commit:C,blob:"e".repeat(40),mode:"100644",bytes:[1]};return E.driveToGit(f.io,d).status==="CONFLICT_KEEP_BOTH"&&f.writes===0;});
 test("deleted path history not recreated",()=>{let f=forward();f.history=true;return E.driveToGit(f.io,d).status==="PATH_HISTORY_REVIEW"&&f.writes===0;});
 test("revoked just before write",()=>{let f=forward();f.io.reserve=()=>{f.grant=null;};return E.driveToGit(f.io,d).status==="WRITE_RECHECK_REQUIRED"&&f.writes===0;});
 test("lost Git response recovers exact path",()=>{let f=forward(),c=f.io.createGitOnly;f.io.createGitOnly=x=>{c(x);throw Error("lost");};let yes=fail(()=>E.driveToGit(f.io,d));f.io.createGitOnly=c;return yes&&E.driveToGit(f.io,d).status==="CORRECT_LOCATION_VERIFIED"&&f.writes===1;});
 test("sorted durable Git intent resumes after interrupted create",()=>{let f=forward(),create=f.io.createGitOnly;f.io.putIntent=(k,v)=>f.j.set(k,Object.fromEntries(Object.keys(v).sort().map(x=>[x,v[x]])));f.io.createGitOnly=()=>{throw Error("interrupted");};let yes=fail(()=>E.driveToGit(f.io,d));f.io.createGitOnly=create;return yes&&E.driveToGit(f.io,d).status==="CORRECT_LOCATION_VERIFIED"&&f.writes===1;});
 test("stage mismatch blocked",()=>{let f=forward();f.io.readPrivateStage=()=>({objectId:"bad"});return fail(()=>E.driveToGit(f.io,d))&&f.writes===0;});
 function updating(){
  let f=forward();const old="e".repeat(40),oldHash="f".repeat(64),oldBytes=[1];
  f.dest={path,commit:C,blob:old,mode:"100644",bytes:oldBytes};
  f.base={verified:true,sourceId:d.sourceId,sourceVersion:"2",representation:d.representation,path:d.path,mime:d.mime,commit:C,blob:old,sha256:oldHash,key:H,objectId:"oldstage",destinationVersion:"1",bytes:1};
  f.claim.managedUpdateApproved=true;f.io.getBaseline=()=>f.base;f.io.verifyBaseline=()=>true;
  f.io.recordBaseline=(s,r,j,b)=>{f.base={verified:true,...s,...r};return true;};
  f.io.updateGitOnly=(r,guard)=>{if(!guard()||r.expectedBlob!==f.dest.blob)throw Error("CAS");f.writes++;f.dest={path,commit:C,blob:G,mode:"100644",bytes:r.bytes};};
  return f;
 }
 test("single-side change updates only verified managed baseline",()=>{let f=updating();let r=E.driveToGit(f.io,d);return r.status==="CORRECT_LOCATION_VERIFIED"&&f.writes===1&&f.base.sourceVersion===d.sourceVersion&&f.base.blob===G;});
 test("changed destination retains both sides",()=>{let f=updating();f.base={...f.base,blob:"d".repeat(40)};return E.driveToGit(f.io,d).status==="CONFLICT_KEEP_BOTH"&&f.writes===0;});
 test("no explicit managed update scope no update",()=>{let f=updating();f.claim.managedUpdateApproved=false;return E.driveToGit(f.io,d).status==="CONFLICT_KEEP_BOTH"&&f.writes===0;});
 test("unverified historical baseline no update",()=>{let f=updating();f.io.verifyBaseline=()=>false;return E.driveToGit(f.io,d).status==="BASELINE_REVIEW"&&f.writes===0;});
 test("source rollback not promoted",()=>{let f=updating();f.base.sourceVersion="4";return E.driveToGit(f.io,d).status==="CONFLICT_KEEP_BOTH"&&f.writes===0;});
 test("lost update response recovers from exact readback",()=>{let f=updating(),u=f.io.updateGitOnly;f.io.updateGitOnly=(...x)=>{u(...x);throw Error("lost");};let yes=fail(()=>E.driveToGit(f.io,d));f.io.updateGitOnly=u;return yes&&E.driveToGit(f.io,d).status==="CORRECT_LOCATION_VERIFIED"&&f.writes===1&&f.base.blob===G;});
 test("destination removed after verified baseline not recreated",()=>{let f=updating();f.dest=null;return E.driveToGit(f.io,d).status==="PATH_HISTORY_REVIEW"&&f.writes===0;});
 test("baseline persistence failure not reported complete",()=>{let f=updating();f.io.recordBaseline=()=>false;return E.driveToGit(f.io,d).status==="BASELINE_WRITE_PENDING"&&f.writes===1;});
 function conflictFixture(){
  const f=forward(),hash=v=>{let h=2166136261;for(let i=0;i<v.length;i++)h=Math.imul(h^v.charCodeAt(i),16777619);return (h>>>0).toString(16).padStart(8,"0").repeat(8);};
  f.io.digestText=hash;f.dest={path,commit:C,blob:"e".repeat(40),mode:"100644",bytes:[1]};
  f.extra=new Map();f.archives=new Map();f.conflictApproved=true;
  f.io.readGit=p=>p===path?f.dest:f.extra.get(p)||null;
  f.io.conflictClaim=(s,x)=>({sourceId:s.sourceId,representation:s.representation,originalPath:s.path,path:x.archivePath,conflict:false,parallelPathApproved:true,conflictArchiveApproved:true});
  f.io.conflictGrant=(s,x)=>f.conflictApproved?{...s,originalPath:s.path,originalBlob:x.originalBlob,path:x.archivePath,repository:"Secileya/Novel",branch:"main",layer:"PARALLEL_CONFLICT_ONLY",canonWrite:false,explicitOwnerApproval:true,conflictArchiveApproved:true,revision:1,parentGrantDigest:hash(canonicalTest(f.grant))}:null;
  function canonicalTest(x){return x===null||typeof x!=="object"?JSON.stringify(x):Array.isArray(x)?"["+x.map(canonicalTest).join(",")+"]":"{"+Object.keys(x).sort().map(k=>JSON.stringify(k)+":"+canonicalTest(x[k])).join(",")+"}";}
  f.io.createGitOnly=(r,guard)=>{if(!guard()||r.path===path||f.extra.has(r.path))throw Error("CAS");f.writes++;f.extra.set(r.path,{path:r.path,commit:C,blob:G,mode:"100644",bytes:r.bytes});};
  f.io.recordConflict=(s,r,j,claim)=>{if(!j||!f.j.has(j.key))return false;f.archives.set(r.path,r);return true;};
  return f;
 }
 test("approved conflict creates adjacent immutable edition, preserves original",()=>{let f=conflictFixture(),r=E.driveToGit(f.io,d);return r.status==="CONFLICT_ARCHIVED"&&r.archivePath.startsWith("小說/作品/01_章節/120_測試_Drive異版_v3_")&&r.archivePath.endsWith(".txt")&&f.dest.blob==="e".repeat(40)&&f.extra.size===1&&f.writes===1&&r.conflictReceipt.canonSelected===false;});
 test("conflict re-run recovers same path without another commit",()=>{let f=conflictFixture(),r=E.driveToGit(f.io,d),q=E.driveToGit(f.io,d);return q.status==="CONFLICT_ARCHIVED"&&q.archivePath===r.archivePath&&f.writes===1;});
 test("regular publication approval not sufficient for conflict path",()=>{let f=conflictFixture();f.conflictApproved=false;return E.driveToGit(f.io,d).status==="CONFLICT_ARCHIVE_APPROVAL_REQUIRED"&&f.writes===0;});
 test("late conflict revocation no write",()=>{let f=conflictFixture();f.io.reserve=()=>{f.conflictApproved=false;};return E.driveToGit(f.io,d).status==="CONFLICT_ARCHIVE_RECHECK_REQUIRED"&&f.writes===0;});
 test("existing unrelated conflict edition never adopted or overwritten",()=>{let f=conflictFixture(),p=E.conflictPath(d,f.io.digestText);f.extra.set(p,{path:p,commit:C,blob:G,mode:"100644",bytes:raw});return E.driveToGit(f.io,d).status==="CONFLICT_ARCHIVE_PATH_OCCUPIED"&&f.writes===0;});
 test("lost archive response recovers same intent",()=>{let f=conflictFixture(),create=f.io.createGitOnly;f.io.createGitOnly=(...a)=>{create(...a);throw Error("lost");};let yes=fail(()=>E.driveToGit(f.io,d));f.io.createGitOnly=create;return yes&&E.driveToGit(f.io,d).status==="CONFLICT_ARCHIVED"&&f.writes===1;});
 test("deleted archive path not automatically recreated",()=>{let f=conflictFixture();f.io.pathHasHistory=p=>p!==path;return E.driveToGit(f.io,d).status==="CONFLICT_ARCHIVE_HISTORY_REVIEW"&&f.writes===0;});
 test("same chapter claim collision archives without selecting an original",()=>{let f=conflictFixture();f.dest=null;f.claim.conflict=true;f.claim.conflictArchiveEligible=true;return E.driveToGit(f.io,d).status==="CONFLICT_ARCHIVED"&&f.dest===null&&f.writes===1;});
 test("claim lookup receives exact source and representation for collisions",()=>{let f=conflictFixture();f.dest=null;f.claim.conflict=true;f.claim.conflictArchiveEligible=true;f.io.claim=(p,s)=>p===path&&s&&s.sourceId===d.sourceId&&s.representation===d.representation?f.claim:null;return E.driveToGit(f.io,d).status==="CONFLICT_ARCHIVED"&&f.writes===1;});
 test("unreviewed claim collision cannot archive",()=>{let f=conflictFixture();f.claim.conflict=true;return E.driveToGit(f.io,d).status==="ROUTE_CLAIM_REVIEW"&&f.writes===0;});
 test("native companion conflict names share stem without source ID",()=>{let f=conflictFixture(),p=E.conflictPath({...d,representation:"NATIVE_TEXT"},f.io.digestText),q=E.conflictPath({...d,path:path.replace(/\.txt$/,".docx"),representation:"NATIVE_DOCX"},f.io.digestText);return p.slice(0,-4)===q.slice(0,-5)&&!p.includes(d.sourceId);});
 test("conflict archive receipt failure not reported complete",()=>{let f=conflictFixture();f.io.recordConflict=()=>false;return E.driveToGit(f.io,d).status==="CONFLICT_ARCHIVE_RECEIPT_PENDING"&&f.writes===1;});
 if(scopeAuthority){
  const policy={schema:1,repository:"Secileya/Novel",branch:"main",revision:1,rules:[{id:"scope",effect:"allow",kind:"folder",sourceId:"folder",parentId:"root",sourceName:"創作",descendants:false,ownerApproved:true,futureAuthorContentApproved:true,publicMetadataApproved:true,authorRightsScopeApproved:true,projectId:"p",lineId:"l",routeKey:"route",destinationPrefix:"小說/作品/01_章節",representations:["RAW"],mimes:["text/plain"],maxBytes:20*1024*1024}]};
  const evidence={liveVerified:true,ancestryVerified:true,sourceId:d.sourceId,sourceVersion:d.sourceVersion,sha256:H,bytes:d.bytes,mime:d.mime,representation:d.representation,path:d.path,provider:"drive",scope:"user",managedArtifact:false,privateData:false,credentials:false,thirdPartyOriginal:false,parallelPathApproved:true,source:{id:d.sourceId,version:d.sourceVersion,name:"120_測試.txt",parentId:"folder"},ancestors:[{id:"folder",parentId:"root",name:"創作"}],screening:{passed:true,sha256:H,mime:d.mime,representation:d.representation,bytes:d.bytes},route:{status:"ROUTED",authority:"ROUTING_ONLY",revision:1,routeKey:"route",projectId:"p",lineId:"l",representation:d.representation,path:d.path}};
  const grant=(p=policy,x=evidence)=>scopeAuthority.issue(p,{revision:p.revision,digest:H},d,x).grant;
  test("actual continuing authority integrates with create-only placement",()=>{let f=forward();f.grant=grant();return f.grant&&f.grant.contentReviewed===undefined&&E.driveToGit(f.io,d).status==="CORRECT_LOCATION_VERIFIED"&&f.writes===1;});
  test("continuing grant rechecked on revocation",()=>{let f=forward();f.grant=grant();f.io.reserve=()=>{f.grant=grant({...policy,revision:2,rules:[]});};return E.driveToGit(f.io,d).status==="WRITE_RECHECK_REQUIRED"&&f.writes===0;});
  test("scope grant without current screening denied",()=>{let f=forward();f.grant={...grant(),automaticScreeningPassed:false};return E.driveToGit(f.io,d).status==="PUBLICATION_APPROVAL_REQUIRED"&&f.writes===0;});
 }
 return tests;
}
