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
    if(!j||!["G2D_VERSION_CREATE","G2D_LEGACY_REPAIR","PRIVATE_PROJECT_CREATE_09","FAMILY_GENERATION_CREATE"].includes(j.operation))continue;
    if(j.key!==k||!id(j.objectId)||Object.prototype.hasOwnProperty.call(mirrorReceipts,j.objectId))throw Error("V6_MIRROR_ARTIFACT_COLLISION");
    const repair=j.operation==="G2D_LEGACY_REPAIR",project=j.operation==="PRIVATE_PROJECT_CREATE_09",family=j.operation==="FAMILY_GENERATION_CREATE",rk=io.digest(S.canonical(project?["V6_PRIVATE_PROJECT_RECEIPT_09",[k]]:family?["V6_FAMILY_RECEIPT_04",[j.generation,j.path]]:[repair?"V6_LEGACY_REPAIR_RECEIPT":"V6_MIRROR_VERSION_RECEIPT",k])),r=state.state.rows[rk]||null;
    if(r&&(r.kind!==(project?"PRIVATE_PROJECT_FILE":family?"FAMILY_GENERATION_FILE":repair?"VERIFIED_LEGACY_REPAIR":"VERIFIED_MIRROR_VERSION")||r.id!==j.objectId||r.intentKey!==k||r.path!==j.path||repair&&(r.candidateKey!==j.candidateKey||r.originalId!==j.originalId||r.originalPreserved!==true||r.canonSelected!==false)))throw Error("V6_MIRROR_ARTIFACT_RECEIPT");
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
function verifyV6ClaimFreshness(ledger,provider,core,artifactView,maxPages=4,mode="GLOBAL"){
 if(!["GLOBAL","PRIVATE_USER"].includes(mode))throw Error("V6_CLAIM_SCOPE_MODE");
 if(artifactView?.sharedNativePending>0)throw Error("V6_SHARED_NATIVE_UNKNOWN_COPY_REVIEW");
 if(!ledger||ledger.scope!=="user"||ledger.phase!=="LIVE"||ledger.complete!==true||ledger.rosterRefreshRequired||typeof ledger.changeCursor!=="string"||!ledger.changeCursor||!Number.isSafeInteger(maxPages)||maxPages<1||maxPages>16)throw Error("V6_CLAIM_FRESHNESS_INPUT");
 // Full publication still requires an empty shared roster. A separately
 // marked private user-corpus observation never provides public authority.
 let cursor=null,seen=new Set(),pages=0,rosterIds=new Set();
 do{
  if(++pages>maxPages)throw Error("V6_CLAIM_ROSTER_DEFERRED");
  const r=provider.roster(cursor);
  if(!r||!Array.isArray(r.drives))throw Error("V6_CLAIM_ROSTER_UNVERIFIED");
  if(mode==="GLOBAL"&&r.drives.length)throw Error("V6_CLAIM_SHARED_SCOPE_REQUIRED");
  for(const d of r.drives){if(!d||typeof d.id!=="string"||!/^[A-Za-z0-9_-]{1,180}$/.test(d.id)||rosterIds.has(d.id)||rosterIds.size>=2000)throw Error("V6_CLAIM_ROSTER_UNVERIFIED");rosterIds.add(d.id);}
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
  else {if(typeof p.final!=="string"||!p.final)throw Error("V6_CLAIM_CHANGE_TERMINAL");return {inventoryRevision:ledger.revision,epoch:ledger.epoch,observedTerminal:p.final,sharedRosterEmpty:rosterIds.size===0,...(rosterIds.size?{privateUserScopeOnly:true,sharedRosterCount:rosterIds.size}: {})};}
 }while(true);
}

function novelV6ReadClaimSnapshotUnderLock_(held,mirrorBinding,auditPlacement=false,mode="GLOBAL"){
 if(auditPlacement&&mode!=="GLOBAL")throw Error("V6_CLAIM_AUDIT_SCOPE");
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
  const ledger=loaded.state,check=()=>{if(!held()||props.getProperty("NOVEL_RULE_INVENTORY_STORAGE_BINDING")!==c.storageSeal||JSON.stringify(io.head("inventory_user"))!==JSON.stringify(loaded.ptr))throw Error("V6_CLAIM_SNAPSHOT_CHANGED");artifact.recheck();const observation=verifyV6ClaimFreshness(ledger,provider,core,artifact.artifactView,4,mode);artifact.recheck();return observation;};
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
