/* Private metadata-to-byte decision queue. No source mutation interface.
 * A representation baseline is not evidence of native original fidelity.
 * Withdrawn paths, scope changes and identity changes retain history.
 */
function v6WorkspaceQueueReconcile(S,io,catalog,prior,now){
 const C=S.canonical,H=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),sha=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x),id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),rows=Object.create(null);
 if(!catalog||!H(catalog.binding)||!H(catalog.policyPin)||!sha(catalog.gitCommit)||!sha(catalog.gitRoot)||!Number.isSafeInteger(catalog.inventoryRevision)||!catalog.rows||!Number.isSafeInteger(now)||now<0||!id(catalog.workspaceRoot?.myDriveId)||!id(catalog.workspaceRoot?.workspaceId)||!id(catalog.workspaceRoot?.writeRootId)||new Set(Object.values(catalog.workspaceRoot)).size!==3)throw Error("WORKSPACE_QUEUE_CATALOG");
 if(prior&&prior.binding!==catalog.binding)throw Error("WORKSPACE_QUEUE_ROOT_CHANGED");
 const old=prior?.rows||{},policyChanged=!!prior&&prior.policyPin!==catalog.policyPin,ids=new Map();
 for(const r of Object.values(old))for(const k of new Set([r.baseline?.driveId,r.candidate?.drive?.id,...(r.historicalDriveIds||[])])){if(k){if(!ids.has(k))ids.set(k,new Set());ids.get(k).add(r.path);}}
 let changed=0,reused=0,withdrawn=0;
 for(const [k,r] of Object.entries(catalog.rows)){
  if(!H(k)||!r||!["REVIEW","FOLDER_CREATE_CANDIDATE","COMPARE_PINNED_BYTES","DRIVE_NEW_CANDIDATE","GIT_NEW_CANDIDATE"].includes(r.kind))throw Error("WORKSPACE_QUEUE_ROW");
  if(r.kind==="REVIEW")continue;
  if(typeof r.path!=="string"||!r.path.startsWith("小說/")||r.path.split("/").some(x=>!x||x==="."||x===".."||/[\\\x00-\x1f]/.test(x))||k!==io.digest(C(["PATH",r.path,null,null])))throw Error("WORKSPACE_QUEUE_PATH");
  const p=old[k],fingerprint=io.digest(C([catalog.policyPin,r]));
  if(!H(fingerprint)||p&&p.path!==r.path)throw Error("WORKSPACE_QUEUE_FINGERPRINT");
  if(!policyChanged&&p&&p.fingerprint===fingerprint&&p.status!=="WITHDRAWN_KEEP_HISTORY"){
   if(["ACTION_CANDIDATE","CONFLICT_REVIEW"].includes(p.status)&&!p.scopeReviewRequired&&!p.identityReviewRequired&&p.lastObservation?.git?.commit!==catalog.gitCommit){rows[k]={...p,status:"QUEUED",reason:"GIT_HEAD_REOBSERVATION_REQUIRED",attempts:0,nextAt:now};changed++;}
   else {rows[k]=p;reused++;}continue;
  }
  const moved=r.drive?.id&&[...(ids.get(r.drive.id)||[])].some(x=>x!==r.path);
  const scopeReview=policyChanged||p?.status==="SCOPE_REVIEW"||p?.scopeReviewRequired===true,identityReview=moved||p?.status==="IDENTITY_REVIEW"||p?.identityReviewRequired===true||p?.candidate?.drive?.id&&r.drive&&r.drive.id!==p.candidate.drive.id||p?.baseline&&(p.baseline.profile!==r.profile||r.drive&&r.drive.id!==p.baseline.driveId);
  const status=scopeReview?"SCOPE_REVIEW":identityReview?"IDENTITY_REVIEW":r.kind==="FOLDER_CREATE_CANDIDATE"?"FOLDER_CANDIDATE":r.missingFolders?.length?"WAIT_PARENT":"QUEUED";
  const historicalDriveIds=[...new Set([...(p?.historicalDriveIds||[]),...(identityReview?[p?.candidate?.drive?.id,p?.baseline?.driveId]:[])].filter(Boolean))].sort();
  rows[k]={key:k,path:r.path,fingerprint,candidate:r,status,scopeReviewRequired:!!scopeReview,identityReviewRequired:!!identityReview,baseline:p?.baseline||null,lastObservation:p?.lastObservation||null,attempts:0,nextAt:now,reason:scopeReview?"POLICY_CHANGED_REVIEW":identityReview?"DRIVE_ID_OR_PROFILE_CHANGED_REVIEW":null,firstSeenAt:p?.firstSeenAt??now,...(historicalDriveIds.length?{historicalDriveIds}:{}),...(p?.identityApproval?{identityApproval:p.identityApproval}:{}),...(p?.identityPriorProfile?{identityPriorProfile:p.identityPriorProfile}:{}),...(p?.authorPromotion?{authorPromotion:p.authorPromotion}:{})};changed++;
 }
 for(const [k,r] of Object.entries(old))if(!rows[k]){const latch=policyChanged||r.scopeReviewRequired===true||r.status==="SCOPE_REVIEW";rows[k]=r.status==="WITHDRAWN_KEEP_HISTORY"&&(!latch||r.scopeReviewRequired===true)?r:{...r,status:"WITHDRAWN_KEEP_HISTORY",scopeReviewRequired:latch,identityReviewRequired:r.identityReviewRequired===true||r.status==="IDENTITY_REVIEW",reason:"NOT_IN_CURRENT_CATALOG_KEEP_HISTORY",nextAt:0};if(rows[k]!==r)withdrawn++;}
 return {rows,changed,reused,withdrawn};
}
function v6WorkspaceQueueObservation(S,io,catalog,row,obs){
 const C=S.canonical,H=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),r=row.candidate,d=obs?.d,g=obs?.g,hold=reason=>({...row,status:"REVIEW",reason,nextAt:0});
 if(!r||!d||!g||d.path!==r.path||g.path!==r.path||d.profile!==r.profile||g.profile!==r.profile||g.commit!==catalog.gitCommit)return hold("OBSERVATION_PIN_CHANGED");
 for(const o of [d,g])if(o.verified!==true||!["PRESENT","ABSENT"].includes(o.state)||o.state==="PRESENT"&&(!o.bytes||!H(o.contentSha256)||io.digestBytes(o.bytes)!==o.contentSha256))return hold("OBSERVATION_BYTES_UNVERIFIED");
 if(r.drive?(d.state!=="PRESENT"||d.id!==r.drive.id||d.version!==r.drive.version||d.parentId!==r.drive.parentId||d.name!==r.drive.name):d.state!=="ABSENT"||d.parentId!==r.existingParentId)return hold("DRIVE_METADATA_CHANGED");
 if(r.logicalOriginal&&C(d.logicalOriginal)!==C(r.logicalOriginal)||!r.logicalOriginal&&d.logicalOriginal)return hold("LOGICAL_ORIGINAL_PROOF_CHANGED");
 if(r.git?(g.state!=="PRESENT"||g.blob!==r.git.blob||g.mode!==r.git.mode||g.bytes.length!==r.git.bytes):g.state!=="ABSENT")return hold("GIT_METADATA_CHANGED");
 const clean=o=>{const x={...o};delete x.bytes;return x;},observation={drive:clean(d),git:clean(g),catalogRevision:catalog.revision,policyPin:catalog.policyPin,scope:"PRIVATE_REPRESENTATION_ONLY"};
 const digest=io.digest(C(observation));if(!H(digest))throw Error("WORKSPACE_QUEUE_OBSERVATION_DIGEST");
 const decision=createV6WorkspaceCore().decide({drive:d,git:g,baseline:row.baseline});let baseline=row.baseline,status="ACTION_CANDIDATE";
 if(["NOOP","ESTABLISH_BASELINE","REFRESH_BASELINE"].includes(decision.action)&&d.state==="PRESENT"&&g.state==="PRESENT"&&d.contentSha256===g.contentSha256){
  baseline={verified:true,driveId:d.id,driveVersion:d.version,path:r.path,profile:r.profile,contentSha256:d.contentSha256,gitBlob:g.blob};status="REPRESENTATION_EQUAL";
 }else if(decision.action==="CONFLICT_KEEP_BOTH")status="CONFLICT_REVIEW";
 else if(["DELETE_OR_MOVE_REVIEW","MOVE_REVIEW","HOLD","NOOP"].includes(decision.action))status="REVIEW";
 return {...row,baseline,status,reason:decision.reason,nextAt:0,lastObservation:{...observation,digest,action:decision.action,nativePreservationRequired:r.profile!=="RAW_BYTES",productionWritesAuthorized:false}};
}
function runV6WorkspaceQueue(S,io,limit=2){
 const C=S.canonical,scope=io.isolatedGeneralFolder===true?"v6_workspace_general_folder_fixture_queue":"v6_workspace_decision_queue",out=(status,extra={})=>({status,overall:"PARTIAL",sourceWrites:0,productionWritesAuthorized:false,...extra});
 if(!Number.isSafeInteger(limit)||limit<1||limit>8)throw Error("WORKSPACE_QUEUE_LIMIT");
 return io.lock(()=>{
  const catalog=io.catalog(),now=io.now();
  if(!catalog||!io.current(catalog))return out("WORKSPACE_QUEUE_CATALOG_STALE");
  const store=S.build({...io,lock:f=>f(),setHead:(k,v)=>{if(!io.current(catalog))throw Error("WORKSPACE_QUEUE_PIN_CHANGED");io.setHead(k,v);}},scope),loaded=store.loadHeader(),prior=loaded?.state||null;
  if(prior&&prior.binding!==catalog.binding)return out("WORKSPACE_QUEUE_ROOT_CHANGED");
  // Only the actual provider may expose a digest-verified, immutable
  // pair-plan manifest pin. Legacy/mocked adapters without it still do
  // the complete reconcile. A new pin forces the original full logic.
  const pin=io.catalogManifestPin?.(catalog)||null;
  if(pin!==null&&(typeof pin!=="string"||!/^[a-f0-9]{64}$/.test(pin)))throw Error("WORKSPACE_QUEUE_CATALOG_MANIFEST_PIN");
  const header={schema:1,scope,binding:catalog.binding,policyPin:catalog.policyPin,catalogRevision:catalog.revision,catalogCommit:catalog.gitCommit,catalogRoot:catalog.gitRoot,...(pin?{catalogManifestPin:pin}:{})};
  const sameHeader=!!prior&&(prior.catalogManifestPin||null)===pin&&Object.keys(header).every(k=>prior[k]!==undefined&&C(prior[k])===C(header[k]));
  const staleAction=x=>["ACTION_CANDIDATE","CONFLICT_REVIEW"].includes(x.status)&&!x.scopeReviewRequired&&!x.identityReviewRequired&&x.lastObservation?.git?.commit!==catalog.gitCommit;
  const hints=loaded?store.rowHints(loaded):null,fast=!!pin&&sameHeader&&!!hints&&!hints.some(h=>h.actionMixed||h.actionCommit!==null&&h.actionCommit!==catalog.gitCommit);
  const full=loaded&&!fast?store.loadFromHeader(loaded).state:prior;
  const reuse=fast||!!pin&&sameHeader&&!Object.values(full.rows).some(staleAction);
  const r=fast?{rows:store.loadBucketsFromHeader(loaded,hints.flatMap((h,j)=>h.dueAt!==null&&h.dueAt<=now?[j]:[])).state.rows,changed:0,reused:0,withdrawn:0}:reuse?{rows:full.rows,changed:0,reused:Object.keys(full.rows).length,withdrawn:0}:v6WorkspaceQueueReconcile(S,io,catalog,full,now),rows=r.rows;
  const different=!sameHeader||r.changed||r.withdrawn;
  const totals={};
  if(fast){for(const h of hints)for(const [k,v] of Object.entries(h.counts))totals[k]=(totals[k]||0)+v;}
  else for(const v of Object.values(rows))totals[v.status]=(totals[v.status]||0)+1;
  const counts=()=>({...totals});
  if(different){if(!io.current(catalog))return out("WORKSPACE_QUEUE_CATALOG_STALE");store.transaction(prior?.revision??null,()=>({...header,revision:prior?prior.revision+1:0,rows,receipts:{},...(prior?.policyPin===catalog.policyPin&&prior.policyReview?{policyReview:prior.policyReview}:{}),...(prior?.rootReplacement?{rootReplacement:prior.rootReplacement}:{})}));return out("WORKSPACE_QUEUE_RECONCILED",{changed:r.changed,reused:r.reused,withdrawn:r.withdrawn,counts:counts()});}
  if(!io.readApproved(catalog))return out("WORKSPACE_QUEUE_PRIVATE_READ_APPROVAL_REQUIRED",{counts:counts()});
  const due=Object.values(rows).filter(x=>["QUEUED","RETRY"].includes(x.status)&&x.nextAt<=now);
  const outstanding=io.isolatedGeneralFolder===true?new Set():v6WorkspaceAuthorOutstanding(S,io,due.map(x=>x.key));
  const jobs=due.filter(x=>!outstanding.has(x.key)).sort((a,b)=>a.nextAt-b.nextAt||a.firstSeenAt-b.firstSeenAt||a.key.localeCompare(b.key)).slice(0,limit);
  if(!jobs.length)return out("WORKSPACE_QUEUE_IDLE",{counts:counts()});
  let processed=0,revision=prior.revision;
  for(const j of jobs){
   if(!io.current(catalog)||!io.readApproved(catalog))return out("WORKSPACE_QUEUE_SCOPE_CHANGED",{processed,counts:counts()});
   // Even on the fast path, rebind the selected row to the exact live
   // catalog before requesting any source bytes.
   if(!catalog.rows[j.key]||C(catalog.rows[j.key])!==C(j.candidate)||j.fingerprint!==io.digest(C([catalog.policyPin,j.candidate])))throw Error("WORKSPACE_QUEUE_SELECTED_CANDIDATE_CHANGED");
   let n;try{n=v6WorkspaceQueueObservation(S,io,catalog,j,io.observe(catalog,j.candidate));}
   catch(e){if(e?.v5Deferred)return out("WORKSPACE_QUEUE_DEFERRED",{processed,counts:counts()});const reason=io.classify(e),attempts=j.attempts+1;if(!reason||typeof reason.code!=="string"||!/^[A-Z0-9_]{1,100}$/.test(reason.code))throw Error("WORKSPACE_QUEUE_ERROR_CLASS");const retry=reason.retry===true&&attempts<4;n={...j,attempts,status:retry?"RETRY":"REVIEW",reason:reason.code,nextAt:retry?now+Math.min(3600000,60000*2**attempts):0};}
   if(!io.current(catalog)||!io.readApproved(catalog))return out("WORKSPACE_QUEUE_SCOPE_CHANGED",{processed,counts:counts()});
   store.transactionKeys(revision,[j.key],s=>{if(C(s.rows[j.key])!==C(j))throw Error("WORKSPACE_QUEUE_ROW_CAS");s.rows[j.key]=n;s.revision++;return s;});revision++;rows[j.key]=n;totals[j.status]--;if(!totals[j.status])delete totals[j.status];totals[n.status]=(totals[n.status]||0)+1;processed++;
  }
  return out("WORKSPACE_QUEUE_OBSERVED",{processed,counts:counts()});
 });
}
// A deliberate owner action reopens the current root/policy for private
// observation only. It never clears an identity latch, selects a canonical
// version, or grants a writer. Old manifests retain all previous observations.
function approveV6WorkspaceQueuePolicy(S,io){
 const C=S.canonical,scope="v6_workspace_decision_queue",out=(status,extra={})=>({status,overall:"PARTIAL",sourceWrites:0,productionWritesAuthorized:false,...extra});
 return io.lock(()=>{
  const catalog=io.catalog(),current=()=>!!catalog&&io.current(catalog)&&io.readApproved(catalog);
  if(!current())return out("WORKSPACE_QUEUE_POLICY_PRIVATE_GRANT_REQUIRED");
  const store=S.build({...io,lock:f=>f(),setHead:(k,v)=>{if(!current())throw Error("WORKSPACE_QUEUE_POLICY_PIN_CHANGED");io.setHead(k,v);}},scope),loaded=store.load(),s=loaded?.state;
  if(!s||s.binding!==catalog.binding||s.policyPin!==catalog.policyPin||s.catalogRevision!==catalog.revision||s.catalogCommit!==catalog.gitCommit||s.catalogRoot!==catalog.gitRoot)return out("WORKSPACE_QUEUE_POLICY_RECONCILE_REQUIRED");
  const now=io.now();if(!Number.isSafeInteger(now)||now<0)throw Error("WORKSPACE_QUEUE_POLICY_TIME");
  const rows={...s.rows};let reopened=0,identityHeld=0,withdrawn=0,folderHeld=0,parentHeld=0;
  for(const [k,r] of Object.entries(rows)){
   if(!r.scopeReviewRequired&&r.status!=="SCOPE_REVIEW")continue;
   const candidate=catalog.rows[k],identity=r.identityReviewRequired===true||r.status==="IDENTITY_REVIEW";
   if(r.status==="WITHDRAWN_KEEP_HISTORY"){
    if(candidate&&candidate.kind!=="REVIEW")throw Error("WORKSPACE_QUEUE_POLICY_WITHDRAWN_CHANGED");
    rows[k]={...r,scopeReviewRequired:false,identityReviewRequired:identity};withdrawn++;continue;
   }
   if(!candidate||C(candidate)!==C(r.candidate)||r.fingerprint!==io.digest(C([catalog.policyPin,candidate])))throw Error("WORKSPACE_QUEUE_POLICY_CANDIDATE_CHANGED");
   const status=identity?"IDENTITY_REVIEW":candidate.kind==="FOLDER_CREATE_CANDIDATE"?"FOLDER_CANDIDATE":candidate.missingFolders?.length?"WAIT_PARENT":"QUEUED";
   if(status==="IDENTITY_REVIEW")identityHeld++;else if(status==="FOLDER_CANDIDATE")folderHeld++;else if(status==="WAIT_PARENT")parentHeld++;else reopened++;
   rows[k]={...r,status,scopeReviewRequired:false,identityReviewRequired:identity,lastObservation:null,attempts:0,nextAt:status==="QUEUED"?now:0,reason:identity?"DRIVE_ID_OR_PROFILE_CHANGED_REVIEW":null};
  }
  const counts={reopened,identityHeld,withdrawn,folderHeld,parentHeld};
  if(!Object.values(counts).some(Boolean))return out("WORKSPACE_QUEUE_POLICY_ALREADY_REVIEWED",counts);
  if(!current())return out("WORKSPACE_QUEUE_POLICY_PIN_CHANGED");
  const receipt={schema:1,binding:s.binding,policyPin:s.policyPin,catalogRevision:s.catalogRevision,catalogCommit:s.catalogCommit,reviewedAt:now,mode:"PRIVATE_REOBSERVATION_ONLY",productionWritesAuthorized:false,counts};
  store.transaction(s.revision,old=>{if(C(old)!==C(s))throw Error("WORKSPACE_QUEUE_POLICY_STATE_CHANGED");return {...old,revision:s.revision+1,rows,policyReview:receipt};});
  return out("WORKSPACE_QUEUE_POLICY_REOBSERVATION_QUEUED",counts);
 });
}
function v6WorkspaceQueueReadGrant(S,digest,writer,catalog,grant){
 if(!catalog?.workspaceRoot||!grant?.workspaceRoot)return false;
 return grant.schema===1&&grant.writerId===writer&&grant.ownerApproved===true&&grant.mode==="PRIVATE_WORKSPACE_REPRESENTATION_READ_ONLY"&&grant.publicationAuthorized===false&&grant.binding===catalog.binding&&S.canonical(grant.workspaceRoot)===S.canonical(catalog.workspaceRoot)&&grant.seal===digest(S.canonical([writer,grant.mode,grant.binding,grant.workspaceRoot]));
}
function testV6WorkspaceDecisionQueue(S){
 const a=[],ok=(n,v)=>{if(!v)throw Error(n);a.push(n)},C=S.canonical,hash=s=>{let h=2166136261;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);},bytes=s=>Array.from(s).map(x=>x.charCodeAt(0)),db=x=>hash(JSON.stringify(x)),path="小說/Test/a.txt",path2="小說/Test/b.txt",key=p=>hash(C(["PATH",p,null,null])),sha=x=>x.repeat(40);
 function fixture(){
  let f={now:1,approved:true,current:true,reads:0,seq:0,heads:new Map(),objects:new Map(),drive:"a",git:"a",fail:false,changeAfterRead:false};
  const root={myDriveId:"root",workspaceId:"ws",writeRootId:"novels"},row={kind:"COMPARE_PINNED_BYTES",path,profile:"DOC_TEXT_V1",mime:"text/plain",drive:{id:"doc",version:"1",parentId:"parent",name:"a"},git:{blob:sha("a"),mode:"100644",bytes:1}};
  f.cat={binding:hash("binding"),policyPin:hash("policy"),workspaceRoot:root,gitCommit:sha("b"),gitRoot:sha("c"),inventoryRevision:1,revision:1,rows:{[key(path)]:row}};
  f.io={digest:hash,digestBytes:db,now:()=>f.now,catalog:()=>f.cat,current:()=>f.current,readApproved:()=>f.approved,lock:fn=>fn(),head:k=>f.heads.get(k)||null,setHead:(k,v)=>f.heads.set(k,v),put:(k,v)=>{const id="j"+(++f.seq);f.objects.set(id,v);return id;},get:k=>f.objects.get(k),classify:()=>({code:"TEMPORARY_PROVIDER",retry:true}),observe:(cat,r)=>{
   f.reads++;if(f.fail)throw Error("temporary");if(f.changeAfterRead)f.current=false;
   const d=r.drive?{state:"PRESENT",verified:true,path:r.path,profile:r.profile,...r.drive,...(r.logicalOriginal?{logicalOriginal:r.logicalOriginal}:{}),contentSha256:db(bytes(f.drive)),bytes:bytes(f.drive)}:{state:"ABSENT",verified:true,path:r.path,profile:r.profile,parentId:r.existingParentId};
   const g=r.git?{state:"PRESENT",verified:true,path:r.path,profile:r.profile,commit:cat.gitCommit,blob:r.git.blob,mode:r.git.mode,contentSha256:db(bytes(f.git)),bytes:bytes(f.git)}:{state:"ABSENT",verified:true,path:r.path,profile:r.profile,commit:cat.gitCommit};return {d,g};}};
  f.step=()=>runV6WorkspaceQueue(S,f.io,2);f.state=()=>S.build(f.io,"v6_workspace_decision_queue").load()?.state;f.row=()=>f.state().rows[key(path)];f.update=(d,g)=>{const r=f.cat.rows[key(path)];if(d!==null){f.drive=d;r.drive.version=String(+r.drive.version+1);}if(g!==null){f.git=g;r.git={...r.git,blob:sha("d"),bytes:g.length};}f.cat.revision++;f.cat.inventoryRevision++;f.cat.gitCommit=sha("e");};return f;
 }
 let f=fixture();ok("metadata queue persisted before content read",f.step().status==="WORKSPACE_QUEUE_RECONCILED"&&f.reads===0);
 f.approved=false;ok("fixture approval not used as real-content permission",f.step().status==="WORKSPACE_QUEUE_PRIVATE_READ_APPROVAL_REQUIRED"&&f.reads===0);
 f.approved=true;ok("exact two-side bytes establish representation baseline",f.step().status==="WORKSPACE_QUEUE_OBSERVED"&&f.row().status==="REPRESENTATION_EQUAL"&&f.row().baseline.contentSha256===db([97])&&f.row().lastObservation.nativePreservationRequired);
 ok("stored row has hashes not source byte payload",!Object.hasOwn(f.row().lastObservation.drive,"bytes")&&!Object.hasOwn(f.row().lastObservation.git,"bytes"));
 let reads=f.reads;ok("unchanged catalog never rereads completed rows",f.step().status==="WORKSPACE_QUEUE_IDLE"&&f.reads===reads);
 // Same verified manifest, thousands of non-due rows: do not rehash every
 // catalog row on every queue tick. This test counts actual hash calls.
 const cap=fixture();let pin=hash("manifest-1"),fingerprints=0;
 cap.io.catalogManifestPin=()=>pin;
 cap.io.digest=x=>{if(x.startsWith('["'+cap.cat.policyPin+'",'))fingerprints++;return hash(x);};
 for(let k=0;k<2048;k++){const p="小說/Test/folder"+k;cap.cat.rows[key(p)]={kind:"FOLDER_CREATE_CANDIDATE",path:p};}
 ok("first pin reconciles every catalog row",cap.step().status==="WORKSPACE_QUEUE_RECONCILED"&&fingerprints===2049);
 fingerprints=0;
 ok("same manifest rebinds only selected candidate, not thousands of idle rows",cap.step().status==="WORKSPACE_QUEUE_OBSERVED"&&fingerprints===1&&cap.reads===1);
 fingerprints=0;
 ok("same manifest idle path performs no catalog row fingerprints",cap.step().status==="WORKSPACE_QUEUE_IDLE"&&fingerprints===0&&cap.reads===1);
 const cs=S.build(cap.io,"v6_workspace_decision_queue"),before=cs.load(),refs=new Set(before.manifest.shards.map(x=>x.id)),get=cap.io.get,seen=new Set();
 cap.io.get=k=>{if(refs.has(k))seen.add(k);return get(k);};
 const idle=cap.step();ok("same pin idle counts from verified manifest without reading queue shards",idle.status==="WORKSPACE_QUEUE_IDLE"&&seen.size===0&&idle.counts.FOLDER_CANDIDATE===2048&&idle.counts.REPRESENTATION_EQUAL===1);
 cap.io.get=get;cs.transactionKeys(before.state.revision,[key(path)],x=>{x.rows[key(path)]={...x.rows[key(path)],status:"QUEUED",nextAt:cap.now};x.revision++;return x;});
 const next=cs.load();refs.clear();next.manifest.shards.forEach(r=>refs.add(r.id));seen.clear();cap.io.get=k=>{if(refs.has(k))seen.add(k);return get(k);};
 const one=cap.step();ok("one due row only reads relevant queue shard and reports whole counts",one.processed===1&&seen.size===1&&one.counts.REPRESENTATION_EQUAL===1&&one.counts.FOLDER_CANDIDATE===2048&&!one.counts.QUEUED);
 cap.io.get=get;
 fingerprints=0;const oldBaseline=cap.row().baseline;pin=hash("manifest-2");
 ok("new manifest requires full reconcile even if metadata header is unchanged",cap.step().status==="WORKSPACE_QUEUE_RECONCILED"&&fingerprints===2049&&C(cap.row().baseline)===C(oldBaseline));
 cap.io.catalogManifestPin=()=>null;fingerprints=0;
 ok("missing provider manifest pin reconciles and clears old fast-path authority",cap.step().status==="WORKSPACE_QUEUE_RECONCILED"&&fingerprints===2049&&!cap.state().catalogManifestPin);
 fingerprints=0;ok("legacy compatibility path still performs full reconciliation",cap.step().status==="WORKSPACE_QUEUE_IDLE"&&fingerprints===2049);
 const bad=fixture();bad.io.catalogManifestPin=()=>hash("verified-pair");bad.step();
 const bq=S.build(bad.io,"v6_workspace_decision_queue"),bh=bq.load();
 bq.transaction(bh.state.revision,x=>{x.rows[key(path)].candidate.drive.id="different";x.revision++;return x;});
 let selectedHeld=false;try{bad.step();}catch(e){selectedHeld=e.message==="WORKSPACE_QUEUE_SELECTED_CANDIDATE_CHANGED";}
 ok("fast path never observes a mismatched queued source identity",selectedHeld&&bad.reads===0);
 const legacy=fixture();legacy.step();legacy.step();const beforePin=legacy.row().baseline;
 legacy.io.catalogManifestPin=()=>hash("migration-pin");
 ok("existing unpinned checkpoint upgrades by reconcile and keeps baseline",legacy.step().status==="WORKSPACE_QUEUE_RECONCILED"&&C(legacy.row().baseline)===C(beforePin)&&legacy.reads===1);

 f.cat.revision++;f.cat.gitCommit=sha("f");ok("unrelated Git head change retains unchanged per-path evidence",f.step().status==="WORKSPACE_QUEUE_RECONCILED"&&f.step().status==="WORKSPACE_QUEUE_IDLE"&&f.reads===reads);
 f.update(null,"b");f.step();f.step();ok("Git-only change produces G2D candidate with old baseline",f.row().lastObservation.action==="G2D_UPDATE_CANDIDATE"&&f.row().baseline.contentSha256===db([97]));
 f.cat.gitCommit=sha("9");f.cat.revision++;f.step();ok("action candidate must reobserve new Git head even with same blob",f.row().status==="QUEUED"&&f.row().baseline.contentSha256===db([97]));f.step();ok("reobserved action uses current Git pin",f.row().lastObservation.git.commit===f.cat.gitCommit&&f.row().status==="ACTION_CANDIDATE");
 f.update("c",null);f.step();f.step();ok("both changed keep original baseline and conflict review",f.row().status==="CONFLICT_REVIEW"&&f.row().baseline.contentSha256===db([97]));
 delete f.cat.rows[key(path)];f.cat.revision++;f.step();ok("withdrawn route retains history and baseline",f.row().status==="WITHDRAWN_KEEP_HISTORY"&&f.row().baseline);
 f.cat.rows[key(path2)]={kind:"DRIVE_NEW_CANDIDATE",path:path2,profile:"DOC_TEXT_V1",mime:"text/plain",drive:{id:"doc",version:"3",parentId:"parent",name:"b"},git:null};f.cat.revision++;f.step();ok("same Drive ID at new path held rather than duplicate create",f.state().rows[key(path2)].status==="IDENTITY_REVIEW");
 f=fixture();f.step();f.step();f.cat.policyPin=hash("revoked");f.cat.revision++;f.step();ok("policy change retains prior evidence but blocks action",f.row().status==="SCOPE_REVIEW"&&f.row().baseline&&f.step().status==="WORKSPACE_QUEUE_IDLE");f.update("b",null);f.step();ok("scope review survives later metadata changes",f.row().status==="SCOPE_REVIEW");const saved=f.cat.rows[key(path)];delete f.cat.rows[key(path)];f.cat.revision++;f.step();f.cat.rows[key(path)]=saved;f.cat.revision++;f.step();ok("scope review cannot be bypassed by withdrawal and reappearance",f.row().status==="SCOPE_REVIEW"&&f.row().scopeReviewRequired);
 f=fixture();f.step();f.fail=true;f.step();ok("temporary failure retry persisted",f.row().status==="RETRY"&&f.row().attempts===1);reads=f.reads;ok("retry due time respected",f.step().status==="WORKSPACE_QUEUE_IDLE"&&f.reads===reads);f.now=f.row().nextAt;f.fail=false;f.step();ok("retry resumes after due time",f.row().status==="REPRESENTATION_EQUAL");
 f=fixture();f.step();f.changeAfterRead=true;ok("scope revoked during read prevents receipt publication",f.step().status==="WORKSPACE_QUEUE_SCOPE_CHANGED"&&f.row().status==="QUEUED");
 f=fixture();f.drive="xx";f.step();f.step();ok("different initial bytes never create common baseline",f.row().status==="CONFLICT_REVIEW"&&!f.row().baseline);
 f=fixture();f.cat.rows[key(path)]={kind:"GIT_NEW_CANDIDATE",path,profile:"DOC_TEXT_V1",mime:"text/plain",drive:null,git:{blob:sha("a"),mode:"100644",bytes:1},existingParentId:null,missingFolders:["小說/Test"]};f.step();ok("missing parent not mistaken for proven absent file",f.row().status==="WAIT_PARENT"&&f.step().status==="WORKSPACE_QUEUE_IDLE"&&f.reads===0);
 f=fixture();f.step();f.cat.binding=hash("different root");ok("root replacement never adopts old queue",f.step().status==="WORKSPACE_QUEUE_ROOT_CHANGED");
 f=fixture();f.step();f.step();f.cat.policyPin=hash("reviewed-policy");f.cat.revision++;
 ok("policy review requires current reconciled catalog",approveV6WorkspaceQueuePolicy(S,f.io).status==="WORKSPACE_QUEUE_POLICY_RECONCILE_REQUIRED");
 f.step();f.approved=false;ok("policy review cannot grant private read",approveV6WorkspaceQueuePolicy(S,f.io).status==="WORKSPACE_QUEUE_POLICY_PRIVATE_GRANT_REQUIRED"&&f.row().scopeReviewRequired);
 f.approved=true;const review=approveV6WorkspaceQueuePolicy(S,f.io);ok("explicit root policy review requeues old equal rows but never writes",review.reopened===1&&review.sourceWrites===0&&!review.productionWritesAuthorized&&f.row().status==="QUEUED"&&f.row().lastObservation===null&&f.row().baseline);
 ok("repeat approval is idempotent",approveV6WorkspaceQueuePolicy(S,f.io).status==="WORKSPACE_QUEUE_POLICY_ALREADY_REVIEWED");
 f.step();ok("new live observations required after review",f.row().status==="REPRESENTATION_EQUAL"&&f.row().lastObservation.policyPin===f.cat.policyPin);
 f.cat.revision++;f.step();ok("review receipt retained across same policy catalog refresh",f.state().policyReview.policyPin===f.cat.policyPin);
 f.cat.policyPin=hash("third-policy");f.cat.revision++;f.cat.rows[key(path)].drive.id="replacement";f.step();ok("combined policy and identity hold recorded",f.row().scopeReviewRequired&&f.row().identityReviewRequired);
 const both=approveV6WorkspaceQueuePolicy(S,f.io);ok("policy approval cannot clear identity latch",both.identityHeld===1&&f.row().status==="IDENTITY_REVIEW"&&f.row().identityReviewRequired&&!f.row().scopeReviewRequired&&!f.row().lastObservation);
 f=fixture();f.step();f.step();f.cat.policyPin=hash("review-withdrawn");f.cat.revision++;const gone=f.cat.rows[key(path)];delete f.cat.rows[key(path)];f.step();ok("withdrawn history can clear scope latch only",approveV6WorkspaceQueuePolicy(S,f.io).withdrawn===1&&f.row().status==="WITHDRAWN_KEEP_HISTORY"&&f.row().baseline);
 f.cat.rows[key(path)]=gone;f.cat.revision++;f.step();ok("reappearing reviewed scope still queued for fresh read",f.row().status==="QUEUED"&&f.row().baseline);f.step();ok("reappearance observed normally",f.row().status==="REPRESENTATION_EQUAL");
 f=fixture();f.step();f.cat.policyPin=hash("changed-during-review");f.cat.revision++;f.step();const set=f.io.setHead;f.io.put=(k,v)=>{f.current=false;const id="j"+(++f.seq);f.objects.set(id,v);return id;};let stopped=false;try{approveV6WorkspaceQueuePolicy(S,f.io);}catch(_){stopped=true;}ok("revocation during batch commit leaves prior scope latch",stopped&&f.row().scopeReviewRequired);
 f=fixture();f.step();f.step();const originalBaseline=f.row().baseline,logical={indexPin:hash("logical"),previewRowSha256:hash("row"),destinationParentId:"parent",originalIdMustRemain:true,privateReadOnly:true};f.cat.rows[key(path)].logicalOriginal=logical;f.cat.rows[key(path)].drive.parentId="root";f.update("b",null);f.step();
 ok("same-ID logical route preserves existing common baseline",C(f.row().baseline)===C(originalBaseline)&&f.row().status==="QUEUED"&&!f.row().identityReviewRequired);
 f.step();ok("logical route reads new content without resetting prior baseline",f.row().lastObservation?.action==="D2G_UPDATE_CANDIDATE"&&C(f.row().baseline)===C(originalBaseline)&&f.row().lastObservation.drive.logicalOriginal.privateReadOnly);
 const W="v6_workspace_author_writer",pending={phase:"PENDING",intent:{key:hash("prior operation"),rowKey:key(path)},productionWritesAuthorized:false,publicationAuthorized:false};S.build(f.io,W).transaction(null,()=>({schema:1,scope:W,revision:0,binding:f.cat.binding,policyPin:f.cat.policyPin,rows:{[key(path)]:pending},receipts:{}}));
 f.update("c",null);f.step();const readsBefore=f.reads;
 ok("pending author operation survives logical re-pair and blocks ordinary re-observation",f.step().status==="WORKSPACE_QUEUE_IDLE"&&f.reads===readsBefore&&C(S.build(f.io,W).load().state.rows[key(path)])===C(pending)&&C(f.row().baseline)===C(originalBaseline));
 // A completed extension changes the index pin, not the original ID or
 // baseline. A prior unknown author response remains readback-only.
 f.cat.logicalIndexPin=hash("logical-extension");f.cat.rows[key(path)].logicalOriginal={...logical,indexPin:f.cat.logicalIndexPin,previewRowSha256:hash("new preview row")};f.cat.revision++;f.step();
 ok("logical extension pin rotation keeps baseline and unresolved pending transaction",C(f.row().baseline)===C(originalBaseline)&&C(S.build(f.io,W).load().state.rows[key(path)])===C(pending)&&!f.row().identityReviewRequired);
 ok("logical extension never resends or ordinary rereads unknown pending transaction",f.step().status==="WORKSPACE_QUEUE_IDLE"&&f.reads===readsBefore);
 delete f.cat.rows[key(path)];f.cat.revision++;f.step();ok("logical route withdrawal retains historical baseline and pending intent",f.row().status==="WITHDRAWN_KEEP_HISTORY"&&C(f.row().baseline)===C(originalBaseline)&&C(S.build(f.io,W).load().state.rows[key(path)])===C(pending));
 // Real store-backed, metadata-only private reading, with no fixture grant
 // creation or content downloads in the resolver.
 f=fixture();f.cat.revision=0;f.step();f.step();const pairStore=S.build(f.io,"v6_workspace_pair_plan");
 pairStore.transaction(null,()=>({...f.cat,schema:1,scope:"v6_workspace_pair_plan",revision:f.cat.revision,receipts:{}}));
 const readingPin=hash(C(f.io.head("v6_workspace_pair_plan"))),req={path,catalogPin:readingPin};
 f.io.locateOriginal=r=>({...r.drive,profile:r.profile,native:true,originalIdMustRemain:true,logicalOriginal:!!r.logicalOriginal,locationVerified:true,contentReadVerified:false});
 f.io.locateReadingGit=r=>({...r.git,commit:f.cat.gitCommit});
 const beforeReads=f.reads,link=v6WorkspacePrivateReadingResolve(S,f.io,req);
 ok("private resolver returns both exact original and immutable Git source links without content retrieval",link.status==="WORKSPACE_READING_PRIVATE_LINKS"&&link.drive.id==="doc"&&link.git.blob===sha("a")&&link.comparison==="LAST_COMPARISON_EQUAL"&&!link.chooseAutomatically&&!link.contentReadVerified&&f.reads===beforeReads);
 const nav=v6WorkspacePrivateReadingNavigation(S,f.io,{prefix:"小說/Test",catalogPin:null,offset:0,limit:1});
 ok("owner navigation discovers pinned path without exposing source IDs",nav.status==="WORKSPACE_READING_PRIVATE_NAVIGATION"&&nav.catalogPin===readingPin&&nav.rows[0].path===path&&!Object.hasOwn(nav.rows[0],"id")&&nav.nextOffset===null);
 ok("navigation stale pointer or unpinned continuation held",v6WorkspacePrivateReadingNavigation(S,f.io,{prefix:"小說/Test",catalogPin:hash("stale"),offset:0,limit:1}).status==="WORKSPACE_READING_CATALOG_REFRESH_REQUIRED"&&v6WorkspacePrivateReadingNavigation(S,f.io,{prefix:"小說/Test",catalogPin:null,offset:1,limit:1}).status==="WORKSPACE_READING_REQUEST_REQUIRED");
 const batch=v6WorkspacePrivateReadingBatch(S,f.io,{catalogPin:readingPin,paths:[path,path2]});
 ok("batch reports explicit per-path hold without inventing absent source",batch.status==="WORKSPACE_READING_PRIVATE_BATCH"&&batch.rows[0].result.status==="WORKSPACE_READING_PRIVATE_LINKS"&&batch.rows[1].result.status==="WORKSPACE_READING_PATH_REVIEW");
 const readA=S.build(f.io,"v6_workspace_author_writer");readA.transaction(null,()=>({schema:1,scope:"v6_workspace_author_writer",revision:0,binding:f.cat.binding,policyPin:f.cat.policyPin,rows:{[key(path)]:{phase:"PENDING"}},receipts:{}}));
 ok("unresolved author operation prevents reader declaring either source current",v6WorkspacePrivateReadingResolve(S,f.io,req).comparison==="AUTHOR_OPERATION_UNRESOLVED");
 f.approved=false;ok("revoked read grant blocks both navigation and links",v6WorkspacePrivateReadingResolve(S,f.io,req).status==="WORKSPACE_READING_CATALOG_REFRESH_REQUIRED"&&v6WorkspacePrivateReadingNavigation(S,f.io,{prefix:"小說",catalogPin:null,offset:0,limit:10}).status==="WORKSPACE_READING_CATALOG_REFRESH_REQUIRED");f.approved=true;
 f.io.locateOriginal=r=>({...r.drive,id:"different",native:true,locationVerified:true,originalIdMustRemain:true,logicalOriginal:false});
 ok("resolver cannot return replacement ID as original",v6WorkspacePrivateReadingResolve(S,f.io,req).status==="WORKSPACE_READING_ORIGINAL_REVIEW");
 f.io.locateOriginal=r=>({...r.drive,profile:r.profile,native:true,originalIdMustRemain:true,logicalOriginal:!!r.logicalOriginal,locationVerified:true});
 // A private Git generation read still leaves unresolved Drive edits
 // visible and never issues the full-merge or AI acceptance receipt.
 const fp=V6_FAMILY_MASTER_04,fk=key(fp),fr={...f.cat.rows[key(path)],path:fp,profile:"DOC_MARKDOWN_V1",mime:"text/markdown",drive:null,kind:"GIT_NEW_CANDIDATE"};
 f.cat.rows[fk]=fr;
 pairStore.transaction(f.cat.revision,t=>({...t,revision:t.revision+1,rows:{...t.rows,[fk]:fr}}));
 f.cat.revision++;const familyPin=hash(C(f.io.head("v6_workspace_pair_plan")));
 f.io.verifyFamilyGeneration=head=>({status:"FAMILY_GIT_GENERATION_VERIFIED",head,masterBlob:fr.git.blob,masterBytes:fr.git.bytes,volumeCount:1,generation:hash("generation"),files:[{sourcePath:fp,blob:fr.git.blob,sha256:hash("master")},{sourcePath:V6_FAMILY_VOLUMES_04+"01_最新版閱讀分卷_001.md",blob:sha("d")},{sourcePath:V6_FAMILY_VOLUMES_04+"README.md"},{sourcePath:V6_FAMILY_NAV_04}],coverage:[{number:1,start:0,end:1,sha256:hash("payload")}]});
 const family=v6WorkspacePrivateFamilyReading(S,f.io,{catalogPin:familyPin});
 ok("family resolver exposes complete pinned Git generation but no false Drive or full-merge acceptance",family.status==="WORKSPACE_FAMILY_PRIVATE_READING_LINKS"&&family.gitGeneration.volumes.length===1&&family.gitGeneration.exactGitCoverageVerified&&family.driveDraftMustBeChecked&&!family.fullMergeVerified&&!family.destinationVerified&&!family.independentAiRetrievalVerified);
 f.io.verifyFamilyGeneration=()=>({status:"FAMILY_GIT_GENERATION_VERIFIED",head:sha("e")});ok("wrong family generation cannot be returned as current",v6WorkspacePrivateFamilyReading(S,f.io,{catalogPin:familyPin}).status==="WORKSPACE_FAMILY_GENERATION_REVIEW");
 f=fixture();const grant={schema:1,writerId:"writer",ownerApproved:true,mode:"PRIVATE_WORKSPACE_REPRESENTATION_READ_ONLY",publicationAuthorized:false,binding:f.cat.binding,workspaceRoot:f.cat.workspaceRoot};grant.seal=hash(C([grant.writerId,grant.mode,grant.binding,grant.workspaceRoot]));ok("explicit read-only grant pins root, never synthetic grant",v6WorkspaceQueueReadGrant(S,hash,"writer",f.cat,grant)&&!v6WorkspaceQueueReadGrant(S,hash,"writer",{...f.cat,binding:hash("other")},grant));
 return a;
}

// An in-place original is never read through a fabricated physical parent.
// The live proof comes from the private index and exact owner-only ancestry,
// then rechecks the same version/ACL/destination after exporting.
function v6WorkspaceReadLogicalOriginal(io,r,approved){
 const C=v6NativeCanonical,H=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),pin=r.logicalOriginal,d=r.drive;
 if(!approved()||!pin||pin.privateReadOnly!==true||pin.originalIdMustRemain!==true||!H(pin.indexPin)||!H(pin.previewRowSha256)||!d||!["DOC_TEXT_V1","DOC_MARKDOWN_V1"].includes(r.profile)||r.profile==="DOC_TEXT_V1"&&(!r.path.endsWith(".txt")||r.mime!=="text/plain")||r.profile==="DOC_MARKDOWN_V1"&&(!r.path.endsWith(".md")||r.mime!=="text/markdown")||typeof io.logicalOriginal!=="function")throw Error("WORKSPACE_LOGICAL_READ_SCOPE");
 const before=io.logicalOriginal(r);
 if(!before||before.id!==d.id||before.version!==d.version||before.name!==d.name||C(before.parents)!==C([d.parentId])||before.mime!=="application/vnd.google-apps.document"||before.ownedByMe!==true||before.shared!==false||before.trashed!==false||before.driveId||before.canDownload!==true||!approved())throw Error("WORKSPACE_LOGICAL_ORIGINAL_CHANGED");
 const rep={method:"EXPORT",key:r.profile==="DOC_TEXT_V1"?"NATIVE_TEXT":"NATIVE_MARKDOWN",mime:r.mime},bytes=io.readSource(before,rep,{maxBytes:io.maxBytes});
 if(!bytes||!Number.isSafeInteger(bytes.length)||bytes.length>io.maxBytes)throw Error("WORKSPACE_BYTE_LIMIT");
 const contentSha256=io.digestBytes(bytes),after=io.logicalOriginal(r);
 if(!H(contentSha256)||!after||C(after)!==C(before)||!approved())throw Error("WORKSPACE_LOGICAL_ORIGINAL_CHANGED");
 return {state:"PRESENT",verified:true,path:r.path,profile:r.profile,id:d.id,version:d.version,parentId:d.parentId,name:d.name,contentSha256,bytes,nativePreservationRequired:true,logicalOriginal:pin};
}

function createV6WorkspaceQueueReader(io,catalog,approved){
 const C=v6NativeCanonical,root=catalog.workspaceRoot,F="application/vnd.google-apps.folder",norm=s=>s.normalize("NFC").toLowerCase(),same=(a,b)=>C(a)===C(b);
 function exactFolder(k,name,parent){
  const m=io.meta(k);return m?.id===k&&m.name===name&&m.mime===F&&m.ownedByMe===true&&m.shared===false&&m.trashed===false&&!m.driveId&&same(m.parents,[parent])&&io.ownerOnly(k)===true&&!io.derived(k,m);
 }
 function rootCurrent(){
  const unique=(parent,name,k)=>{const q=io.list(parent);return q?.complete===true&&Array.isArray(q.items)&&q.items.every(m=>typeof m.name==="string")&&new Set(q.items.map(m=>m.id)).size===q.items.length&&same(q.items.filter(m=>norm(m.name)===norm(name)).map(m=>[m.id,m.name]),[[k,name]]);};
  return approved()&&io.meta("root")?.id===root.myDriveId&&exactFolder(root.workspaceId,"Novel_小說工作區",root.myDriveId)&&exactFolder(root.writeRootId,"小說",root.workspaceId)&&unique(root.myDriveId,"Novel_小說工作區",root.workspaceId)&&unique(root.workspaceId,"小說",root.writeRootId);
 }
 function observe(r){
  if(!approved()||!rootCurrent()||r.missingFolders?.length)throw Error("WORKSPACE_QUEUE_SCOPE_CHANGED");
  const sp={path:r.path,profile:r.profile,mime:r.mime},parts=r.path.split("/");
  function childrenByNames(parent,names){
   const q=io.list(parent);if(!q||q.complete!==true||!Array.isArray(q.items)||q.items.some(m=>typeof m.name!=="string"))return {complete:false,items:[]};
   const matches=q.items.filter(m=>names.some(n=>norm(n)===norm(m.name)));
   if(matches.some(m=>!names.includes(m.name)))throw Error("WORKSPACE_QUEUE_NAME_COLLISION");
   return {complete:true,items:matches};
  }
  function verifyReadParent(path){
   if(path!==r.path||!rootCurrent())throw Error("WORKSPACE_QUEUE_PARENT_SCOPE");
   let parent=root.writeRootId;
   for(const name of parts.slice(1,-1)){const q=childrenByNames(parent,[name]);if(!q.complete||q.items.length!==1||!exactFolder(q.items[0].id,name,parent))throw Error("WORKSPACE_QUEUE_PARENT_REVIEW");parent=q.items[0].id;}
   if(parent!==(r.drive?.parentId||r.existingParentId))throw Error("WORKSPACE_QUEUE_PARENT_CHANGED");return parent;
  }
  const reader=createV6WorkspaceReadBridge({git:io.git,placement:{verifyReadParent,childrenByNames},privateIO:{
   meta:io.meta,privateOwnerOnly:io.ownerOnly,readSource:(m,rep,cap)=>{
    if(!approved()||m.id!==r.drive?.id||m.version!==r.drive.version||m.name!==r.drive.name||io.derived(m.id,m)||verifyReadParent(r.path)!==m.parents[0])throw Error("WORKSPACE_QUEUE_SOURCE_SCOPE");
    return io.readSource(m,rep,cap);
   }},isDerived:k=>k!==r.drive?.id||io.derived(k,io.meta(k)),maxBytes:io.maxBytes,digestBytes:io.digestBytes});
  // Check the pinned Git leaf before obtaining any source bytes.
  const entry=io.git.locate(catalog.gitCommit,r.path);
  if(io.git.head()!==catalog.gitCommit||(r.git?(!entry||entry.blob!==r.git.blob||entry.mode!==r.git.mode||entry.bytes!==r.git.bytes):entry!==null))throw Error("WORKSPACE_QUEUE_GIT_METADATA_CHANGED");
  const d=r.logicalOriginal?v6WorkspaceReadLogicalOriginal(io,r,approved):reader.drive(sp);if(r.drive?(d.state!=="PRESENT"||d.id!==r.drive.id||d.version!==r.drive.version):d.state!=="ABSENT")throw Error("WORKSPACE_QUEUE_DRIVE_METADATA_CHANGED");const g=reader.git(sp);
  if(!approved()||!rootCurrent()||r.logicalOriginal&&!io.logicalOriginal(r))throw Error("WORKSPACE_QUEUE_SCOPE_CHANGED");
  return {d,g};
 }
 function inspectFolder(path){
  const parts=path?.split("/");if(!approved()||!rootCurrent()||!parts||parts.length<2||parts.length>8||parts[0]!=="小說"||parts.some(x=>!x||x==="."||x===".."||/[\\\x00-\x1f\x7f]/.test(x)))throw Error("WORKSPACE_FOLDER_PROBE_SCOPE");
  const list=p=>{const q=io.list(p);if(q?.complete!==true||!Array.isArray(q.items)||q.items.some(m=>typeof m.name!=="string"||typeof m.id!=="string")||new Set(q.items.map(m=>m.id)).size!==q.items.length)throw Error("WORKSPACE_FOLDER_PROBE_INCOMPLETE");return q.items;};
  let parent=root.writeRootId;
  for(const name of parts.slice(1,-1)){const matches=list(parent).filter(x=>norm(x.name)===norm(name));if(matches.length!==1||!exactFolder(matches[0].id,name,parent))throw Error("WORKSPACE_FOLDER_PROBE_PARENT");parent=matches[0].id;}
  const name=parts.at(-1),matches=list(parent).filter(x=>norm(x.name)===norm(name)).map(x=>({id:x.id,name:x.name}));
  if(!approved()||!rootCurrent())throw Error("WORKSPACE_FOLDER_PROBE_CHANGED");return {parentId:parent,matches,complete:true};
 }
 // Native link resolution does not export the document. This permits
 // original Docs larger than the comparison byte cap to remain readable
 // through a user's authenticated Drive connector.
 function locateOriginal(r){
  if(!approved()||!rootCurrent()||!r?.drive||!["DOC_TEXT_V1","DOC_MARKDOWN_V1","RAW_BYTES"].includes(r.profile)||r.missingFolders?.length)throw Error("WORKSPACE_READING_ORIGINAL_SCOPE");
  const d=r.drive,parts=r.path.split("/"),raw=r.profile==="RAW_BYTES",ext=r.profile==="DOC_TEXT_V1"?".txt":".md",leaf=raw?d.name:d.name.endsWith(ext)?d.name:d.name+ext;
  if(raw&&(r.logicalOriginal||!["text/plain","text/markdown"].includes(r.mime)))throw Error("WORKSPACE_READING_ORIGINAL_SCOPE");
  if(parts.length<3||parts.length>64||parts[0]!=="小說"||parts.some(x=>!x||x==="."||x===".."||/[\\\x00-\x1f\x7f]/.test(x))||parts.at(-1)!==leaf||!raw&&/\.(md|txt)$/i.test(d.name)&&!d.name.endsWith(ext))throw Error("WORKSPACE_READING_ORIGINAL_PATH");
  const verify=m=>m?.id===d.id&&m.version===d.version&&m.name===d.name&&(raw?["text/plain","text/markdown"].includes(m.mime):m.mime==="application/vnd.google-apps.document")&&m.ownedByMe===true&&m.shared===false&&m.trashed===false&&!m.driveId&&m.canDownload===true&&same(m.parents,[d.parentId])&&!io.derived(d.id,m)&&io.ownerOnly(d.id)===true;
  function direct(){
   let parent=root.writeRootId;
   const list=k=>{const q=io.list(k);if(!q?.complete||!Array.isArray(q.items)||q.items.some(x=>typeof x.name!=="string"||typeof x.id!=="string")||new Set(q.items.map(x=>x.id)).size!==q.items.length)throw Error("WORKSPACE_READING_ORIGINAL_LIST");return q.items;};
   for(const name of parts.slice(1,-1)){const matches=list(parent).filter(x=>norm(x.name)===norm(name));if(matches.length!==1||!exactFolder(matches[0].id,name,parent))throw Error("WORKSPACE_READING_ORIGINAL_PARENT");parent=matches[0].id;}
   if(parent!==d.parentId)throw Error("WORKSPACE_READING_ORIGINAL_PARENT");
   const stem=leaf.replace(/\.(md|txt)$/i,""),aliases=new Set([d.name,leaf,stem,stem+".md",stem+".txt"].map(norm)),matches=list(parent).filter(x=>aliases.has(norm(x.name)));
   if(matches.length!==1||matches[0].id!==d.id||matches[0].name!==d.name)throw Error("WORKSPACE_READING_ORIGINAL_COLLISION");
   return io.meta(d.id);
  }
  const get=()=>r.logicalOriginal?io.logicalOriginal?.(r):direct();
  const m=get();if(!verify(m)||!approved())throw Error("WORKSPACE_READING_ORIGINAL_CHANGED");
  const after=get();if(!verify(after)||!same(m,after)||!rootCurrent()||!approved())throw Error("WORKSPACE_READING_ORIGINAL_CHANGED");
  return {id:d.id,version:d.version,parentId:d.parentId,name:d.name,profile:r.profile,native:!raw,originalIdMustRemain:true,logicalOriginal:!!r.logicalOriginal,locationVerified:true,contentReadVerified:false};
 }
 // Family reading data is a derived generation, not an author route.
 // Verify raw file checksums against the already complete Git source plan.
 // Return direct Drive file links only for a complete current set.
 function locateFamilyGeneration(plan){
  const result=(status,x={})=>({status,...x,destinationVerified:false,publicationAuthorized:false,fullMergeVerified:false});
  if(!approved()||!rootCurrent()||!plan||plan.status!=="FAMILY_GIT_GENERATION_VERIFIED"||!/^[a-f0-9]{64}$/.test(plan.generation||"")||!Number.isSafeInteger(plan.volumeCount)||plan.volumeCount<1||plan.volumeCount>999||plan.files.length!==plan.volumeCount+3)return result("WORKSPACE_FAMILY_DRIVE_SCOPE_REVIEW");
  const list=k=>{const q=io.list(k);if(!approved()||q?.complete!==true||!Array.isArray(q.items)||q.items.some(x=>typeof x.id!=="string"||typeof x.name!=="string")||new Set(q.items.map(x=>x.id)).size!==q.items.length)throw Error("WORKSPACE_FAMILY_DRIVE_LIST");return q.items;};
  const folder=(parent,name)=>{const matches=list(parent).filter(x=>norm(x.name)===norm(name));if(!matches.length)return null;if(matches.length!==1)throw Error("WORKSPACE_FAMILY_DRIVE_FOLDER");const k=matches[0].id,m=io.meta(k);if(m?.id!==k||m.name!==name||m.mime!==F||m.ownedByMe!==true||m.shared!==false||m.trashed!==false||m.driveId||!same(m.parents,[parent])||io.ownerOnly(k)!==true||name==="家庭總檔"&&io.derived(k,m))throw Error("WORKSPACE_FAMILY_DRIVE_FOLDER");return k;};
  const family=folder(root.writeRootId,"家庭總檔"),base=family&&folder(family,"05_Gemini_最新版閱讀分卷");
  if(!base)return result("WORKSPACE_FAMILY_DRIVE_DESTINATION_MISSING");
  const gen=folder(base,"V6_代際_"+plan.generation),expected=plan.files.slice(1,1+plan.volumeCount);
  if(expected.some((v,i)=>v.sourcePath!==V6_FAMILY_VOLUMES_04+"01_最新版閱讀分卷_"+String(i+1).padStart(3,"0")+".md"||!Number.isSafeInteger(v.bytes)||!/^[a-f0-9]{64}$/.test(v.sha256)))return result("WORKSPACE_FAMILY_DRIVE_PLAN_REVIEW");
  const target=gen||base,initial=list(target),names=new Map();
  for(const m of initial){const k=norm(m.name);if(!names.has(k))names.set(k,[]);names.get(k).push(m);}
  const seen=new Set(),volumes=[],stableRows=[],completeLinks={};
  // A named immutable generation must contain the exact full set, including
  // the derived master snapshot, README and navigation. A flat legacy set
  // remains useful for direct volume links but cannot claim this witness.
  const complete=gen?plan.files:null;
  if(complete&&(complete[0]?.sourcePath!==V6_FAMILY_MASTER_04||complete[0]?.blob!==plan.masterBlob||complete[0]?.bytes!==plan.masterBytes||complete.at(-2)?.sourcePath!==V6_FAMILY_VOLUMES_04+"README.md"||complete.at(-1)?.sourcePath!==V6_FAMILY_NAV_04||initial.length!==complete.length||complete.some(v=>!Number.isSafeInteger(v.bytes)||v.bytes<1||!/^[a-f0-9]{64}$/.test(v.sha256||"")||!/^[a-f0-9]{40}$/.test(v.blob||""))))return result("WORKSPACE_FAMILY_DRIVE_FULL_SET_REVIEW");
  for(const v of complete||expected){
   const name=v.sourcePath.split("/").pop(),matches=names.get(norm(name))||[],m=matches[0];
   if(matches.length!==1||m.name!==name||!/^[-_A-Za-z0-9]{1,180}$/.test(m.id)||seen.has(m.id)||m.ownedByMe!==true||m.shared!==false||m.trashed!==false||m.driveId||!same(m.parents,[target])||!["text/plain","text/markdown"].includes(m.mime)||m.canDownload!==true||!/^[0-9]{1,40}$/.test(m.version||"")||Number(m.size)!==v.bytes||m.sha256Checksum!==v.sha256||io.ownerOnly(m.id)!==true||!approved())return result("WORKSPACE_FAMILY_DRIVE_VOLUME_REVIEW",{verifiedVolumes:volumes.length,expectedVolumes:expected.length});
   seen.add(m.id);stableRows.push(m);
   const link={blob:v.blob,sha256:v.sha256,bytes:v.bytes,id:m.id,version:m.version,url:"https://drive.google.com/file/d/"+m.id+"/view"};
   if(v.sourcePath===V6_FAMILY_MASTER_04)completeLinks.masterSnapshot=link;
   else if(v.sourcePath===V6_FAMILY_NAV_04)completeLinks.navigationRaw=link;
   else if(v.sourcePath===V6_FAMILY_VOLUMES_04+"README.md")completeLinks.readme=link;
   else volumes.push({number:volumes.length+1,...link});
  }
  // Recheck the same full sibling set, parent chain and scope. The native
  // legacy navigation may be transformed; direct links do not depend on it.
  const after=list(target),byId=new Map(after.map(x=>[x.id,x]));
  if(!stableRows.every(x=>same(x,byId.get(x.id)))||!same(initial.map(x=>[x.id,x.name]).sort(),after.map(x=>[x.id,x.name]).sort())||folder(root.writeRootId,"家庭總檔")!==family||folder(family,"05_Gemini_最新版閱讀分卷")!==base||folder(base,"V6_代際_"+plan.generation)!==gen||!rootCurrent()||!approved())return result("WORKSPACE_FAMILY_DRIVE_GENERATION_CHANGED");
  return {status:complete?"WORKSPACE_FAMILY_DRIVE_COMPLETE_GENERATION_LINKS_VERIFIED":"WORKSPACE_FAMILY_DRIVE_VOLUME_LINKS_VERIFIED",generation:plan.generation,head:plan.head,masterBlob:plan.masterBlob,volumes,verifiedVolumes:volumes.length,rawChecksumVerified:true,ownerOnlyVerified:true,locationVerified:true,destinationVerified:true,completeGenerationVerified:!!complete,verifiedFiles:stableRows.length,...completeLinks,readbackKind:"RAW_PROVIDER_CHECKSUM_AND_LOCATION",navigationDocumentVerified:false,contentRetrievalVerified:false,independentAiRetrievalVerified:false,fullMergeVerified:false,publicationAuthorized:false};
 }
 return {observe,rootCurrent,inspectFolder,locateOriginal,locateFamilyGeneration};
}

/* Main-bound live reader for the author transaction. A post-write readback
 * must not use the pre-write catalog's ID/version/head filter. Reuse the
 * same exact root, ancestry, complete sibling and byte verification, but
 * observe the live destination independently. No mutation API here.
 */
function createV6WorkspaceAuthorLiveReader(S,io,root,i){
 const C=S.canonical,eq=(a,b)=>C(a)===C(b),sp={path:i?.path,profile:i?.profile,mime:i?.mime},norm=x=>x.normalize("NFC").toLowerCase();
 const live=()=>!!i&&i.repository==="Secileya/Novel"&&i.ref==="main"&&typeof io.scopeCurrent==="function"&&io.scopeCurrent(i)===true&&io.mainRefCurrent?.()===true&&io.readApproved?.(i)===true;
 const parentReader=createV6WorkspaceQueueReader(io,{workspaceRoot:root},live);
 function parent(path){if(path!==i.path||!live())throw Error("WORKSPACE_AUTHOR_LIVE_SCOPE");const p=parentReader.inspectFolder(path);if(!p.complete||p.parentId!==i.drive?.parentId)throw Error("WORKSPACE_AUTHOR_LIVE_PARENT_CHANGED");return p.parentId;}
 function childrenByNames(k,names){
  if(!live()||k!==i.drive?.parentId)throw Error("WORKSPACE_AUTHOR_LIVE_PARENT_CHANGED");
  const q=io.list(k);
  if(q?.complete!==true||!Array.isArray(q.items)||q.items.some(m=>typeof m.name!=="string"||typeof m.id!=="string")||new Set(q.items.map(x=>x.id)).size!==q.items.length)return {complete:false,items:[]};
  const matches=q.items.filter(x=>names.some(n=>norm(n)===norm(x.name)));
  if(matches.some(x=>!names.includes(x.name)))throw Error("WORKSPACE_AUTHOR_LIVE_COLLISION");
  return {complete:true,items:matches};
 }
 const bridge=createV6WorkspaceReadBridge({git:io.git,placement:{verifyReadParent:parent,childrenByNames},privateIO:{meta:io.meta,privateOwnerOnly:io.ownerOnly,readSource:(m,rep,cap)=>{if(!live()||!io.ownerOnly(m.id)||io.derived(m.id,m)||i.drive?.parentId!==m.parents[0])throw Error("WORKSPACE_AUTHOR_LIVE_SOURCE");return io.readSource(m,rep,cap);}},isDerived:k=>io.derived(k,io.meta(k)),maxBytes:io.maxBytes,digestBytes:io.digestBytes});
 function read(j,side){
  if(!eq(j,i)||!live())throw Error("WORKSPACE_AUTHOR_LIVE_SCOPE");
  let o;
  if(side==="drive"&&i.drive.logicalOriginal){
   if(typeof io.logicalAuthorOriginal!=="function"||!parentReader.rootCurrent())throw Error("WORKSPACE_AUTHOR_LOGICAL_SCOPE");
   // Recheck current identity/version on every invocation; post-write
   // readback must see the same physical ID with its new version.
   const m=io.logicalAuthorOriginal(i);
   if(!m||m.id!==i.drive.id||m.name!==i.drive.name||!eq(m.parents,[i.drive.parentId]))throw Error("WORKSPACE_AUTHOR_LOGICAL_IDENTITY");
   const r={...sp,drive:{id:m.id,version:m.version,parentId:i.drive.parentId,name:m.name},logicalOriginal:i.drive.logicalOriginal};
   o=v6WorkspaceReadLogicalOriginal({...io,logicalOriginal:()=>io.logicalAuthorOriginal(i)},r,live);
  }else o=bridge[side](sp);
  if(!live()||!parentReader.rootCurrent())throw Error("WORKSPACE_AUTHOR_LIVE_SCOPE_CHANGED");return o;
 }
 return {readDrive:j=>read(j,"drive"),readGit:j=>read(j,"git")};
}

function v6WorkspaceGitDescendsFrom(get,head,ancestor,limit=32){
 const sha=x=>/^[a-f0-9]{40}$/.test(x||"");
 if(!sha(head)||!sha(ancestor)||!Number.isSafeInteger(limit)||limit<1||limit>64)return false;
 const pending=[head],seen=new Set();
 while(pending.length&&seen.size<limit){
  const x=pending.shift();if(x===ancestor)return true;if(seen.has(x))continue;seen.add(x);
  const c=get("/git/commits/"+x);
  if(c?.sha!==x||!Array.isArray(c.parents)||c.parents.length>16||c.parents.some(p=>!sha(p?.sha)))return false;
  if(c.parents.some(p=>p.sha===ancestor))return true;
  for(const p of c.parents)if(!seen.has(p.sha)&&!pending.includes(p.sha))pending.push(p.sha);
 }
 return false;
}
// This owner-scoped response is for an authenticated caller, not a public
// index. It returns original links, not exports, shares or a Canon decision.
function v6WorkspacePrivateReadingResolve(S,io,request){
 const C=S.canonical,H=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),out=(status,x={})=>({status,...x,sourceWrites:0,publicationAuthorized:false,contentReadVerified:false,independentAiRetrievalVerified:false});
 if(!request||C(Object.keys(request).sort())!==C(["catalogPin","path"])||!H(request.catalogPin)||!v6WorkspaceLegacyAssociationPath(request.path)||!/\.(md|txt)$/.test(request.path))return out("WORKSPACE_READING_REQUEST_REQUIRED");
 const c=io.catalog(),ptr=io.head("v6_workspace_pair_plan"),current=()=>!!c&&io.current(c)&&io.readApproved(c)&&C(io.head("v6_workspace_pair_plan"))===C(ptr);
 if(!ptr||io.digest(C(ptr))!==request.catalogPin||!current())return out("WORKSPACE_READING_CATALOG_REFRESH_REQUIRED");
 const k=io.digest(C(["PATH",request.path,null,null])),r=c.rows[k];
 if(!r||r.path!==request.path||!["COMPARE_PINNED_BYTES","DRIVE_NEW_CANDIDATE","GIT_NEW_CANDIDATE"].includes(r.kind)||!["DOC_MARKDOWN_V1","DOC_TEXT_V1","RAW_BYTES"].includes(r.profile))return out("WORKSPACE_READING_PATH_REVIEW");
 const q=S.build(io,"v6_workspace_decision_queue").loadKeys([k]),row=q?.state.rows[k],author=S.build(io,"v6_workspace_author_writer").loadKeys([k]),intent=author?.state.rows[k],stable=()=>current()&&C(io.head("v6_workspace_decision_queue"))===C(q?.ptr||null)&&C(io.head("v6_workspace_author_writer"))===C(author?.ptr||null);
 const exact=!!row&&q.state.binding===c.binding&&q.state.policyPin===c.policyPin&&q.state.catalogRevision===c.revision&&q.state.catalogCommit===c.gitCommit&&C(row.candidate)===C(r)&&row.fingerprint===io.digest(C([c.policyPin,r]));
 const pending=["PREPARED","PENDING","READBACK"].includes(intent?.phase),state=pending?"AUTHOR_OPERATION_UNRESOLVED":!exact||row.identityReviewRequired||row.scopeReviewRequired?"COMPARISON_REQUIRED":row.status==="CONFLICT_REVIEW"?"BOTH_VERSIONS_KEEP":row.status==="REPRESENTATION_EQUAL"?"LAST_COMPARISON_EQUAL":row.status==="ACTION_CANDIDATE"?"CHANGE_NOT_RECONCILED":"COMPARISON_REQUIRED";
 let drive=null,git=null;
 if(r.drive){
  const m=io.locateOriginal(r);
  if(!m||m.id!==r.drive.id||m.version!==r.drive.version||m.parentId!==r.drive.parentId||m.name!==r.drive.name||m.locationVerified!==true||m.originalIdMustRemain!==true||m.logicalOriginal!==!!r.logicalOriginal||m.native!==(r.profile!=="RAW_BYTES")||!/^[A-Za-z0-9_-]{1,180}$/.test(m.id))return out("WORKSPACE_READING_ORIGINAL_REVIEW");
  drive={...m,url:m.native?"https://docs.google.com/document/d/"+m.id+"/edit":"https://drive.google.com/file/d/"+m.id+"/view",access:"AUTHENTICATED_ORIGINAL",contentMayChange:true};
 }
 if(r.git){
  const g=io.locateReadingGit(r);
  if(!g||g.blob!==r.git.blob||g.mode!==r.git.mode||g.bytes!==r.git.bytes||g.commit!==c.gitCommit||!/^[a-f0-9]{40}$/.test(g.commit)||!/^[a-f0-9]{40}$/.test(g.blob))return out("WORKSPACE_READING_GIT_REVIEW");
  git={commit:g.commit,blob:g.blob,bytes:g.bytes,url:"https://github.com/Secileya/Novel/blob/"+g.commit+"/"+r.path.split("/").map(encodeURIComponent).join("/"),access:"PINNED_GIT_SOURCE"};
 }
 if(!stable()||!drive&&!git)return out("WORKSPACE_READING_SOURCE_REVIEW");
 return out("WORKSPACE_READING_PRIVATE_LINKS",{path:r.path,catalogPin:request.catalogPin,comparison:state,drive,git,chooseAutomatically:false,requiresReadbackAfterOpening:true,privateResponse:true});
}

// Owner-only navigation: first obtain a pinned, bounded path inventory,
// then resolve requested paths individually. No exports or public listing.
function v6WorkspacePrivateReadingNavigation(S,io,request){
 const C=S.canonical,H=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),out=(status,x={})=>({status,...x,sourceWrites:0,publicationAuthorized:false,contentReadVerified:false,independentAiRetrievalVerified:false});
 const prefix=request?.prefix,offset=request?.offset,limit=request?.limit;
 if(!request||C(Object.keys(request).sort())!==C(["catalogPin","limit","offset","prefix"])||!(prefix==="小說"||v6WorkspaceLegacyAssociationPath(prefix,true))||!Number.isSafeInteger(offset)||offset<0||!Number.isSafeInteger(limit)||limit<1||limit>100||request.catalogPin!==null&&!H(request.catalogPin)||request.catalogPin===null&&offset!==0)return out("WORKSPACE_READING_REQUEST_REQUIRED");
 const c=io.catalog(),ptr=io.head("v6_workspace_pair_plan"),current=()=>!!c&&io.current(c)&&io.readApproved(c)&&C(io.head("v6_workspace_pair_plan"))===C(ptr);
 if(!ptr||!current())return out("WORKSPACE_READING_CATALOG_REFRESH_REQUIRED");
 const pin=io.digest(C(ptr));if(request.catalogPin!==null&&request.catalogPin!==pin)return out("WORKSPACE_READING_CATALOG_REFRESH_REQUIRED");
 const all=Object.values(c.rows).filter(r=>typeof r.path==="string"&&r.path.startsWith(prefix+"/")&&/\.(md|txt)$/.test(r.path)&&v6WorkspaceLegacyAssociationPath(r.path)).sort((a,b)=>a.path<b.path?-1:a.path>b.path?1:a.kind.localeCompare(b.kind));
 const rows=all.slice(offset,offset+limit).map(r=>({path:r.path,kind:r.kind,profile:r.profile||null,drivePresent:!!r.drive,gitPresent:!!r.git,logicalOriginal:!!r.logicalOriginal,privateReservation:!!r.legacyReservation,reviewRequired:r.kind==="REVIEW"}));
 return current()?out("WORKSPACE_READING_PRIVATE_NAVIGATION",{catalogPin:pin,prefix,total:all.length,nextOffset:offset+rows.length<all.length?offset+rows.length:null,rows,privateResponse:true}):out("WORKSPACE_READING_CATALOG_REFRESH_REQUIRED");
}
function v6WorkspacePrivateReadingBatch(S,io,request){
 const C=S.canonical,out=(status,x={})=>({status,...x,sourceWrites:0,publicationAuthorized:false,contentReadVerified:false,independentAiRetrievalVerified:false});
 if(!request||C(Object.keys(request).sort())!==C(["catalogPin","paths"])||!/^[a-f0-9]{64}$/.test(request.catalogPin||"")||!Array.isArray(request.paths)||request.paths.length<1||request.paths.length>4||new Set(request.paths).size!==request.paths.length||request.paths.some(p=>!v6WorkspaceLegacyAssociationPath(p)||!/\.(md|txt)$/.test(p)))return out("WORKSPACE_READING_REQUEST_REQUIRED");
 const c=io.catalog(),ptr=io.head("v6_workspace_pair_plan"),guard=()=>!!c&&io.current(c)&&io.readApproved(c)&&C(io.head("v6_workspace_pair_plan"))===C(ptr);
 if(!ptr||io.digest(C(ptr))!==request.catalogPin||!guard())return out("WORKSPACE_READING_CATALOG_REFRESH_REQUIRED");
 const rows=[];for(const path of request.paths){
  if(!guard())return out("WORKSPACE_READING_CATALOG_REFRESH_REQUIRED");
  try{rows.push({path,result:v6WorkspacePrivateReadingResolve(S,io,{catalogPin:request.catalogPin,path})});}catch(e){if(e?.v5Deferred)throw e;rows.push({path,result:out("WORKSPACE_READING_SOURCE_REVIEW")});}
 }
 return guard()?out("WORKSPACE_READING_PRIVATE_BATCH",{catalogPin:request.catalogPin,rows,privateResponse:true}):out("WORKSPACE_READING_CATALOG_REFRESH_REQUIRED");
}
// Reuse the exact family verifier. A complete immutable Git generation
// is a reading option, never a claim that a newer Drive draft was merged.
function v6WorkspacePrivateFamilyReading(S,io,request){
 const C=S.canonical,out=(status,x={})=>({status,...x,sourceWrites:0,publicationAuthorized:false,destinationVerified:false,independentAiRetrievalVerified:false,fullMergeVerified:false});
 if(!request||C(Object.keys(request).sort())!==C(["catalogPin"])||!/^[a-f0-9]{64}$/.test(request.catalogPin||""))return out("WORKSPACE_READING_REQUEST_REQUIRED");
 const c=io.catalog(),ptr=io.head("v6_workspace_pair_plan"),guard=()=>!!c&&io.current(c)&&io.readApproved(c)&&C(io.head("v6_workspace_pair_plan"))===C(ptr);
 if(!ptr||io.digest(C(ptr))!==request.catalogPin||!guard())return out("WORKSPACE_READING_CATALOG_REFRESH_REQUIRED");
 const master=v6WorkspacePrivateReadingResolve(S,io,{catalogPin:request.catalogPin,path:V6_FAMILY_MASTER_04});
 if(master.status!=="WORKSPACE_READING_PRIVATE_LINKS"||!master.git)return out("WORKSPACE_FAMILY_MASTER_REVIEW");
 const p=io.verifyFamilyGeneration(c.gitCommit);
 if(!p||p.status!=="FAMILY_GIT_GENERATION_VERIFIED"||p.head!==c.gitCommit||p.masterBlob!==master.git.blob||p.masterBytes!==master.git.bytes||!Array.isArray(p.files)||!Array.isArray(p.coverage)||p.coverage.length!==p.volumeCount||p.files.length!==p.volumeCount+3||!guard())return out("WORKSPACE_FAMILY_GENERATION_REVIEW");
 const url=path=>"https://github.com/Secileya/Novel/blob/"+p.head+"/"+path.split("/").map(encodeURIComponent).join("/");
 const volumes=p.coverage.map((v,i)=>({number:v.number,start:v.start,end:v.end,sha256:v.sha256,blob:p.files[i+1].blob,url:url(p.files[i+1].sourcePath)}));
 let driveGeneration={status:"WORKSPACE_FAMILY_DRIVE_READER_REQUIRED",destinationVerified:false};
 if(typeof io.locateFamilyGeneration==="function"){try{driveGeneration=io.locateFamilyGeneration(p);}catch(e){if(e?.v5Deferred)throw e;driveGeneration={status:"WORKSPACE_FAMILY_DRIVE_REVIEW",destinationVerified:false};}}
 if(!guard())return out("WORKSPACE_READING_CATALOG_REFRESH_REQUIRED");
 return out("WORKSPACE_FAMILY_PRIVATE_READING_LINKS",{catalogPin:request.catalogPin,master,driveGeneration,gitGeneration:{head:p.head,generation:p.generation,masterBlob:p.masterBlob,masterBytes:p.masterBytes,masterSha256:p.files[0].sha256,navigationUrl:url(V6_FAMILY_NAV_04),volumes,exactGitCoverageVerified:true},chooseAutomatically:false,driveDraftMustBeChecked:true,privateResponse:true});
}
function v6WorkspacePrivateReadingRequest(S,io){
 const r=io.readingRequest;
 if(r?.kind==="NAVIGATION")return v6WorkspacePrivateReadingNavigation(S,io,r.args);
 if(r?.kind==="RESOLVE")return v6WorkspacePrivateReadingResolve(S,io,r.args);
 if(r?.kind==="BATCH")return v6WorkspacePrivateReadingBatch(S,io,r.args);
 if(r?.kind==="FAMILY")return v6WorkspacePrivateFamilyReading(S,io,r.args);
 return {status:"WORKSPACE_READING_REQUEST_REQUIRED",sourceWrites:0,publicationAuthorized:false};
}

function novelV6WorkspaceQueueContext_(operation,approve=false,runtime=null){
 const p=PropertiesService.getScriptProperties(),C="NOVEL_V6_RUNTIME_CONFIG",I="NOVEL_RULE_INVENTORY_CONFIG",G="NOVEL_V6_WORKSPACE_ISOLATED_PROVIDER",T="NOVEL_V6_GITHUB_TOKEN",A="NOVEL_V6_WORKSPACE_PRIVATE_READ_GRANT",raw=p.getProperty(C),ir=p.getProperty(I),gr=p.getProperty(G),token=p.getProperty(T),ar=p.getProperty(A),writer=ScriptApp.getScriptId(),out=(status,extra={})=>({status,overall:"PARTIAL",productionWritesAuthorized:false,...extra});
 if(!raw||!ir||!token||!novelV6WorkspaceContextEntry_(runtime,gr)||runtime!==null&&approve!==false)return out("WORKSPACE_QUEUE_SETUP_REQUIRED");
 const preactivation=runtime?.mode==="UNIFIED_WORKSPACE_PREACTIVATION_READ_V1";if(preactivation&&!v6WorkspacePreactivationQueueOperation(operation))return out("WORKSPACE_PREACTIVATION_READ_OPERATION_DENIED");
 const lock=LockService.getScriptLock();if(!lock.tryLock(5000))return out("WORKSPACE_QUEUE_BUSY");
 const retry="NOVEL_V6_WORKSPACE_QUEUE_RETRY",budget=runtime?.budget||NovelV5Budget.create(()=>Date.now(),()=>p.getProperty(retry),v=>p.setProperty(retry,String(v)),{ms:180000,fetch:120,drive:260,blob:180});let held=true;novelV5ActiveBudget_=budget;
 try{
  const S=NovelV5Store,cfg=JSON.parse(raw),g=JSON.parse(gr||"null"),t=cfg.bindings?.transfer,b=cfg.bindings?.placement,policyRaw=p.getProperty("NOVEL_V6_WORKSPACE_PREVIEW_POLICY"),scopeRaw=p.getProperty("NOVEL_V6_WORKSPACE_SOURCE_WRITE_SCOPE"),readGrant=JSON.parse(ar||"null");
  if(!v6WorkspaceContextMode(cfg,writer,runtime)||!t||!b)return out("WORKSPACE_QUEUE_SETUP_REQUIRED");
  const {f,scope}=novelV6WorkspaceContextFence_(budget,p,gr,raw,cfg,runtime),valid=()=>f.current()&&p.getProperty(I)===ir&&p.getProperty(T)===token&&p.getProperty(A)===ar&&p.getProperty("NOVEL_V6_WORKSPACE_PREVIEW_POLICY")===policyRaw&&p.getProperty("NOVEL_V6_WORKSPACE_SOURCE_WRITE_SCOPE")===scopeRaw;
  if(!valid()||!scope.privateFolder(t.journalFolderId))return out("WORKSPACE_QUEUE_PRIVATE_SETUP_REQUIRED");
  const storage={...novelV5PrivateIO_(t.journalFolderId,writer),lock:fn=>fn()},store=S.build(storage,"v6_workspace_pair_plan"),loaded=store.load(),catalog=loaded?.state;
  if(!catalog?.workspaceRoot)return out("WORKSPACE_QUEUE_PAIR_PLAN_REQUIRED");
  if(runtime!==null&&(catalog.binding!==runtime.binding||catalog.policyPin!==runtime.policyPin||S.canonical(catalog.workspaceRoot)!==S.canonical(runtime.workspaceRoot)))return out("WORKSPACE_QUEUE_RUNTIME_SCOPE_CHANGED");
  const snap=novelV6ReadClaimSnapshotUnderLock_(()=>true,b,false,"PRIVATE_USER");
  if(catalog.inventoryRevision!==snap.ledger.revision||catalog.inventoryEpoch!==snap.ledger.epoch)return out("WORKSPACE_QUEUE_PAIR_REFRESH_REQUIRED");
  const get=v6ImmutableGitReadCache(path=>{
   if(!valid()||path!=="/git/ref/heads/main"&&!/^\/git\/(?:commits|trees|blobs)\/[a-f0-9]{40}$/.test(path)&&!(operation===v6WorkspacePrivateReadingRequest&&/^\/git\/trees\/[a-f0-9]{40}\?recursive=1$/.test(path)))throw Error("WORKSPACE_QUEUE_GIT_SCOPE");
   const r=budget.call("fetch",()=>UrlFetchApp.fetch("https://api.github.com/repos/Secileya/Novel"+path,{method:"get",headers:{Authorization:"Bearer "+token,Accept:"application/vnd.github+json","X-GitHub-Api-Version":"2022-11-28"},muteHttpExceptions:true,followRedirects:false}));budget.http(r.getResponseCode(),r.getAllHeaders());if(r.getResponseCode()!==200||r.getContent().length>8*1024*1024)throw Error("WORKSPACE_QUEUE_GIT_RESPONSE");return JSON.parse(r.getContentText());
  });
  const maxBytes=Math.min(4*1024*1024,t.maxBytes,b.maxBytes,cfg.bindings.git.maxBytes),privateIO=novelV6GasPrivateIO_({read:()=>null},{lock:fn=>fn()},budget);
  const git=createV6PinnedGit({repository:"Secileya/Novel",branch:"main",maxBytes,get,gitBytes:k=>{const r=get("/git/blobs/"+k);if(r.sha!==k||r.encoding!=="base64"||typeof r.content!=="string")throw Error("WORKSPACE_QUEUE_BLOB");return Utilities.base64Decode(r.content.replace(/\s/g,""));},gitBlob:bs=>Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_1,Utilities.newBlob("blob "+bs.length+"\0").getBytes().concat(Array.from(bs))).map(x=>(x&255).toString(16).padStart(2,"0")).join(""),digestBytes:f.digestBytes,reserve:()=>budget.reserve({fetch:1},1000)});
  const same=(a,z)=>S.canonical(a)===S.canonical(z),root=catalog.workspaceRoot,policy=JSON.parse(policyRaw||"null"),staticExcluded=v6RuntimeExcludedIds(cfg.bindings,JSON.parse(ir),p),core=createRuleCore(),excluded=v6WorkspacePairExcludedIds(staticExcluded,snap.ledger.rows,r=>core.managedArtifact(r,snap.artifactView));
  if(policy&&(policy.writerId!==writer||policy.routingOnly!==true||policy.workspaceId&&policy.workspaceId!==root.workspaceId||policy.writeRootId&&policy.writeRootId!==root.writeRootId))return out("WORKSPACE_QUEUE_POLICY_REVIEW");
  const policyPin=storage.digest(S.canonical(["WORKSPACE_PAIR_POLICY_V1",catalog.binding,policy?.defaultNativeExtension||"md",policy?.nativeBindings||{},[...new Set(staticExcluded)].sort()]));
  const logical=v6WorkspaceLogicalIndexContext(S,storage,p,policy,writer,valid,catalog.logicalIndexPin||null);
  const reservations=v6WorkspaceLegacyReservationContext(S,storage,valid,root.writeRootId,catalog.legacyReservationPin||null);
  if(reservations.status==="HOLD"||catalog.legacyReservationPin!==(reservations.index?.pin||undefined))return out("WORKSPACE_LEGACY_RESERVATION_REFRESH_REQUIRED");
  if(logical.status==="HOLD"||catalog.logicalIndexPin!==(logical.index?.pin||undefined))return out("WORKSPACE_LOGICAL_INDEX_REFRESH_REQUIRED");
  const logicalById=new Map((logical.index?.claims||[]).map(c=>[c.sourceId,c]));
  const logicalAcl=k=>{
   if(!logical.current()||!/^[-_A-Za-z0-9]{1,180}$/.test(k))throw Error("WORKSPACE_LOGICAL_ACL_SCOPE");
   let token=null,items=[],seen=new Set(),ids=new Set();for(let i=0;i<10;i++){
    const q=budget.call("drive",()=>Drive.Permissions.list(k,{supportsAllDrives:true,pageSize:100,fields:"nextPageToken,permissions(id,type,role,deleted)",...(token?{pageToken:token}:{})}));
    if(!Array.isArray(q.permissions))return {complete:false,ownerOnly:false,sha256:null};
    for(const x of q.permissions){if(typeof x.id!=="string"||ids.has(x.id))return {complete:false,ownerOnly:false,sha256:null};ids.add(x.id);items.push(x);}
    token=q.nextPageToken;if(!token)return {complete:logical.current(),ownerOnly:items.length===1&&items[0].type==="user"&&items[0].role==="owner"&&items[0].deleted!==true,sha256:storage.digest(S.canonical(items))};
    if(typeof token!=="string"||seen.has(token))break;seen.add(token);
   }return {complete:false,ownerOnly:false,sha256:null};
  };
  const logicalIO={current:logical.current,digest:storage.digest,meta:(k,m)=>privateIO.meta(k,m),acl:logicalAcl,list:f.list,derived:(k,m)=>excluded.has(k)||Object.keys(m?.appProperties||{}).some(t=>/^novelV[56]/.test(t))};
  const logicalReader=logical.index?createV6WorkspaceNativeRelocationReader(S,logicalIO,{...root,nativeBindings:policy?.nativeBindings||{},defaultNativeExtension:policy?.defaultNativeExtension||"md",excludedIds:[...excluded]}):null;
  const logicalOriginal=r=>{
   if(!logicalReader||!logical.current()||!r?.drive||r.logicalOriginal?.indexPin!==catalog.logicalIndexPin)return null;
   const c=logicalById.get(r.drive.id),key=storage.digest(S.canonical(["PATH",r.path,null,null]));
   if(!c||!same(catalog.rows[key],r)||c.previewRowSha256!==r.logicalOriginal.previewRowSha256||c.relativePath!==r.path||c.sourceParentId!==r.drive.parentId||c.destinationParentId!==r.logicalOriginal.destinationParentId)return null;
   return v6WorkspaceLogicalOriginalCurrent(S,logicalIO,logicalReader,c,r.drive.version,root.writeRootId);
  };
  const approved=x=>valid()&&reservations.current()&&v6WorkspaceQueueReadGrant(S,storage.digest,writer,x,readGrant);
  const readerIO={meta:k=>k==="root"?f.meta(k):privateIO.meta(k),list:f.list,ownerOnly:privateIO.privateOwnerOnly,derived:(k,m)=>excluded.has(k)||Object.keys(m?.appProperties||{}).some(t=>/^novelV[56]/.test(t)),readSource:privateIO.readSource,logicalOriginal,git,maxBytes,digestBytes:f.digestBytes};
  const reader=createV6WorkspaceQueueReader(readerIO,catalog,()=>valid()),read=createV6WorkspaceQueueReader(readerIO,catalog,()=>approved(catalog));
  const current=x=>{budget.check();if(x!==catalog||!valid()||!logical.current()||!reservations.current()||root.myDriveId!==t.rootId||root.myDriveId!==b.rootId||root.writeRootId===b.mirrorId||catalog.binding!==storage.digest(S.canonical(["WORKSPACE_PAIR_SCOPE_V1",root.myDriveId,root.workspaceId,root.writeRootId]))||policyPin!==catalog.policyPin||!same(storage.head("v6_workspace_pair_plan"),loaded.ptr)||!scope.privateFolder(t.journalFolderId)||!reader.rootCurrent())return false;snap.recheck();return git.head()===catalog.gitCommit;};
  if(!current(catalog))return out("WORKSPACE_QUEUE_PAIR_REFRESH_REQUIRED");
  if(approve){
   if(ar){
    if(v6WorkspaceQueueReadGrant(S,storage.digest,writer,catalog,readGrant))return out("WORKSPACE_QUEUE_READ_ALREADY_APPROVED");
    if(approve!=="REPLACE_ROOT"||!v6WorkspaceRootReplacementValid(S,storage,catalog,readGrant?.binding)||!v6WorkspaceQueueReadGrant(S,storage.digest,writer,{binding:catalog.rootReplacement.previousBinding,workspaceRoot:catalog.rootReplacement.previousRoot},readGrant))return out("WORKSPACE_QUEUE_EXISTING_GRANT_REVIEW");
   }
   const grant={schema:1,writerId:writer,ownerApproved:true,mode:"PRIVATE_WORKSPACE_REPRESENTATION_READ_ONLY",publicationAuthorized:false,binding:catalog.binding,workspaceRoot:root};
   grant.seal=storage.digest(S.canonical([writer,grant.mode,grant.binding,root]));p.setProperty(A,JSON.stringify(grant));if(!same(JSON.parse(p.getProperty(A)),grant))throw Error("WORKSPACE_QUEUE_GRANT_READBACK");return out("WORKSPACE_QUEUE_PRIVATE_READ_APPROVED");
  }
  const classify=e=>{const m=String(e?.message||"");return {code:/^(?:WORKSPACE_|V6_)[A-Z0-9_]+$/.test(m)?m:"PROVIDER_OR_SCOPE_REVIEW",retry:[429,500,502,503,504].includes(Number(e?.httpStatus||e?.statusCode||e?.code))};};
  // Existing private transfer folder is reused only as owner-only immutable
  // backing. Author hold receipts have their own journal namespace.
  const holdBinding={scope:"PRIVATE_ISOLATED",approved:true,writerId:writer,rootId:t.rootId,folderId:t.folderId,maxBytes},holdCurrent=()=>current(catalog)&&approved(catalog)&&t.folderId!==t.journalFolderId&&t.folderId!==b.mirrorId&&![root.myDriveId,root.workspaceId,root.writeRootId].includes(t.folderId)&&scope.privateFolder(t.folderId)&&privateIO.checkBinding(holdBinding);
  const holdIO={held:()=>valid(),checkBinding:x=>same(x,holdBinding)&&holdCurrent(),digestText:storage.digest,digestBytes:f.digestBytes,privateOwnerOnly:privateIO.privateOwnerOnly,allocateId:x=>{if(!same(x,holdBinding)||!holdCurrent())throw Error("WORKSPACE_PRIVATE_HOLD_BINDING");return privateIO.allocateId(x);},readPrivate:(k,x)=>{if(!same(x,holdBinding)||!holdCurrent())throw Error("WORKSPACE_PRIVATE_HOLD_BINDING");return privateIO.readPrivate(k,x);},createPrivate:(j,bs,x)=>{if(!same(x,holdBinding)||!holdCurrent())throw Error("WORKSPACE_PRIVATE_HOLD_BINDING");return privateIO.createPrivate(j,bs,x);}};
  const recordNotice=counts=>v6WorkspaceNoticeRecord({atomic:fn=>fn(),current:()=>current(catalog)&&approved(catalog),now:()=>Date.now(),read:()=>v6NoticeDecode06(p.getProperty("NOVEL_V6_NOTICE_06")),write:x=>p.setProperty("NOVEL_V6_NOTICE_06",v6NoticeEncode06(x))},counts);
  const base={...storage,readingRequest:runtime?.readingRequest,verifyFamilyGeneration:head=>{if(operation!==v6WorkspacePrivateReadingRequest||!current(catalog)||!approved(catalog)||head!==catalog.gitCommit)throw Error("WORKSPACE_FAMILY_READING_SCOPE");const commit=get("/git/commits/"+head),tree=get("/git/trees/"+commit.tree.sha+"?recursive=1");if(commit.sha!==head||tree.sha!==commit.tree.sha)throw Error("WORKSPACE_FAMILY_READING_SCOPE");const plan=v6FamilyPlan04(head,tree,k=>{const x=get("/git/blobs/"+k);if(x.sha!==k||x.encoding!=="base64"||typeof x.content!=="string")throw Error("WORKSPACE_FAMILY_READING_BLOB");return Utilities.base64Decode(x.content.replace(/\s/g,""));},v6FamilyGasCodec04());return current(catalog)&&approved(catalog)?plan:null;},privateVersions:{binding:holdBinding,io:holdIO},recordNotice,now:()=>Date.now(),catalog:()=>catalog,catalogManifestPin:x=>x===catalog&&same(storage.head("v6_workspace_pair_plan"),loaded.ptr)?loaded.ptr.sha256:null,current,readApproved:approved,observe:(x,r)=>{if(x!==catalog)throw Error("WORKSPACE_QUEUE_CATALOG_CHANGED");return read.observe(r);},digestBytes:f.digestBytes,classify,inspectFolder:path=>read.inspectFolder(path),locateOriginal:r=>read.locateOriginal(r),locateFamilyGeneration:plan=>read.locateFamilyGeneration(plan),locateReadingGit:r=>{const x=git.locate(catalog.gitCommit,r.path);return x&&git.head()===catalog.gitCommit?{...x,commit:catalog.gitCommit}:null;},scopeGrant:()=>{if(preactivation)return null;try{return JSON.parse(scopeRaw||"null");}catch(_){return null;}},scopeCurrent:grant=>valid()&&grant.writerId===writer,gitDescendsFrom:(head,ancestor)=>current(catalog)&&head===catalog.gitCommit&&v6WorkspaceGitDescendsFrom(get,head,ancestor)&&current(catalog)};
  // A paused read invocation may only preview folder absence; never attach a writer even if a stale grant exists.
  const folderGrant=runtime!==null&&!preactivation&&operation===runV6WorkspaceFolderWriter?JSON.parse(p.getProperty("NOVEL_V6_WORKSPACE_FOLDER_CREATE_GRANT")||"null"):null;
  if(folderGrant){if(typeof runtime.releaseForFolder!=="function"||typeof runtime.releaseLeaseCurrent!=="function")return out("WORKSPACE_FOLDER_WRITER_RELEASE_REQUIRED");Object.assign(base,novelV6WorkspaceAuthorFolderAdapter_(S,base,catalog,JSON.parse(scopeRaw||"null"),folderGrant,f,privateIO,budget,runtime,()=>held),{folderInventoryCurrent:(path,intent)=>current(catalog)&&v6WorkspaceFolderInventoryWitness(S,snap.ledger,catalog,path,intent,excluded)});}
  return {...operation(S,base),logicalCalls:budget.counts()};
 }catch(e){return out(e?.v5Deferred?"WORKSPACE_QUEUE_DEFERRED":"WORKSPACE_QUEUE_REVIEW_REQUIRED",{reason:/^(WORKSPACE_|V6_|ISOLATION_)[A-Z0-9_]+$/.test(String(e?.message||""))?e.message:"PROVIDER_OR_SCOPE_REVIEW",logicalCalls:budget.counts()});}
 finally{held=false;novelV5ActiveBudget_=null;lock.releaseLock();}
}
// Explicit paused owner invocation. Never schedule or log this response.
function novelV6WorkspacePrivateReadingResolve_(request){return novelV6WorkspacePreactivationReadStep({kind:"RESOLVE",args:request});}
function novelV6AuthorizeWorkspacePrivateRead(){return novelV6WorkspaceQueueContext_(null,true);}
function novelV6AuthorizeReplacementRootPrivateRead(){return novelV6WorkspaceQueueContext_(null,"REPLACE_ROOT");}
function novelV6RebuildWorkspaceQueueRoot(){return novelV6WorkspaceQueueContext_(rebuildV6WorkspaceQueueRoot);}
function novelV6WorkspaceFolderPreviewStep(){return novelV6WorkspaceQueueContext_(previewV6WorkspaceFolders);}
function novelV6WorkspaceFolderWriterPreviewStep(){return novelV6WorkspaceQueueContext_((S,io)=>runV6WorkspaceFolderWriter(S,io));}
function novelV6WorkspaceDispatchPreviewStep(){return novelV6WorkspaceQueueContext_((S,io)=>{
 const preview=runV6WorkspaceDispatchPreview(S,io);
 // Only private author admission is wired into the paused coordinator.
 // The staged transaction has no production provider, release verifier or
 // GAS entrypoint. No scope grant can activate it here.
 if(!["WORKSPACE_DISPATCH_PREVIEW_RECORDED","WORKSPACE_DISPATCH_PREVIEW_IDLE"].includes(preview.status))return preview;
 const authorPromotion=runV6WorkspaceAuthorPromotion(S,io,1);
 const privateHold=runV6WorkspacePrivateHoldPreservation(S,io,1);
 const authorAdmission=runV6WorkspaceAuthorAdmission(S,io,1);
 let notice={status:"WORKSPACE_NOTICE_EVIDENCE_REQUIRED",events:0};
 try{if(typeof io.recordNotice==="function")notice=io.recordNotice(v6WorkspaceNoticeCounts(S,io,io.catalog()));}catch(e){notice={status:e?.v5Deferred?"WORKSPACE_NOTICE_DEFERRED":"WORKSPACE_NOTICE_REVIEW",events:0};}
 return {...preview,authorPromotion,privateHold,authorAdmission,notice};
});}
function novelV6WorkspaceDecisionQueueStep(){return novelV6WorkspaceQueueContext_((S,io)=>runV6WorkspaceQueue(S,io,1));}
function novelV6WorkspaceIdentityReviewStep(){return novelV6WorkspaceQueueContext_((S,io)=>reviewV6WorkspaceIdentities(S,io,1));}
function novelV6ReviewWorkspacePolicyForPrivateRead(){return novelV6WorkspaceQueueContext_((S,io)=>approveV6WorkspaceQueuePolicy(S,io));}

function testV6WorkspaceQueueReader(){
 const a=[],ok=(n,v)=>{if(!v)throw Error(n);a.push(n)},fails=f=>{try{f();return false}catch(_){return true}},sha=x=>x.repeat(40),hash=s=>{let h=2166136261;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);},db=x=>hash(JSON.stringify(x)),F="application/vnd.google-apps.folder",DOC="application/vnd.google-apps.document";
 function fixture(){
  const path="小說/Test/a.txt",catalog={gitCommit:sha("a"),workspaceRoot:{myDriveId:"root",workspaceId:"ws",writeRootId:"novels"}},r={path,profile:"DOC_TEXT_V1",mime:"text/plain",drive:{id:"doc",version:"1",name:"a",parentId:"parent"},git:{blob:sha("b"),mode:"100644",bytes:1}},own={ownedByMe:true,shared:false,trashed:false},mk=(id,name,parent,mime=F)=>({...own,id,name,mime,parents:parent?[parent]:[],version:"1",canDownload:true}),f={approved:true,readDrive:0,readGit:0,head:catalog.gitCommit,entry:{commit:catalog.gitCommit,path,blob:sha("b"),mode:"100644",bytes:1},incomplete:false,deny:"",derived:"",objects:{root:mk("root","My Drive",null),ws:mk("ws","Novel_小說工作區","root"),novels:mk("novels","小說","ws"),parent:mk("parent","Test","novels"),doc:mk("doc","a","parent",DOC)}};
  const io={meta:k=>({...f.objects[k]}),ownerOnly:k=>k!==f.deny,derived:(k,m)=>k===f.derived||!!m.appProperties?.novelV6Writer,list:k=>({complete:!f.incomplete,items:Object.values(f.objects).filter(x=>x.parents[0]===k).map(x=>({...x}))}),maxBytes:100,digestBytes:db,readSource:m=>{f.readDrive++;return [97];},git:{head:()=>f.head,locate:()=>f.entry,capturePinnedSource:()=>({...f.entry,sha256:db([97])}),readPinnedGit:()=>{f.readGit++;return {entry:f.entry,bytes:[97]};},gitBlob:()=>sha("b")}};
  f.reader=()=>createV6WorkspaceQueueReader(io,catalog,()=>f.approved);f.io=io;f.catalog=catalog;f.r=r;f.observe=()=>f.reader().observe(r);return f;
 }
 let f=fixture(),o=f.observe();ok("actual bridge observes pinned raw export with owner-only complete ancestry",o.d.id==="doc"&&o.g.blob===sha("b")&&o.d.contentSha256===o.g.contentSha256&&f.readDrive===1&&f.readGit===1);
 for(const [n,change] of [["approval revoked",x=>x.approved=false],["workspace moved",x=>x.objects.ws.parents=["other"]],["ambiguous workspace root",x=>x.objects.other={...x.objects.ws,id:"other"}],["ambiguous novel root",x=>x.objects.other={...x.objects.novels,id:"other"}],["parent shared",x=>x.objects.parent.shared=true],["parent ACL changed",x=>x.deny="parent"],["source ACL changed",x=>x.deny="doc"],["source version changed",x=>x.objects.doc.version="2"],["source moved",x=>x.objects.doc.parents=["other"]],["source technical tag",x=>x.objects.doc.appProperties={novelV6Writer:"other"}],["Git blob changed",x=>x.entry.blob=sha("c")],["Git head changed",x=>x.head=sha("e")],["list incomplete",x=>x.incomplete=true],["case-folded sibling collision",x=>x.objects.dup={...x.objects.doc,id:"dup",name:"A"}]]){
  f=fixture();change(f);const r=fails(f.observe);ok(n+" blocks before bytes",r&&f.readDrive===0&&f.readGit===0);
 }
 f=fixture();f.r.logicalOriginal={indexPin:hash("index"),previewRowSha256:hash("row"),destinationParentId:"parent",originalIdMustRemain:true,privateReadOnly:true};f.r.drive.parentId="root";f.objects.doc.parents=["root"];f.io.logicalOriginal=r=>f.approved?{...f.objects.doc}:null;
 o=f.observe();ok("logical original read uses original ID and actual parent without a physical copy",o.d.id==="doc"&&o.d.parentId==="root"&&o.d.logicalOriginal.privateReadOnly===true&&f.readDrive===1&&f.readGit===1);
 f=fixture();f.r.logicalOriginal={indexPin:hash("index"),previewRowSha256:hash("row"),destinationParentId:"parent",originalIdMustRemain:true,privateReadOnly:true};f.r.drive.parentId="root";f.objects.doc.parents=["root"];
 ok("caller supplied logical marker without independent index proof cannot read bytes",fails(f.observe)&&f.readDrive===0);
 f.io.logicalOriginal=()=>({...f.objects.doc});f.io.readSource=()=>{f.readDrive++;f.objects.doc.version="2";return [97];};ok("edit during logical original export blocks result and Git download",fails(f.observe)&&f.readDrive===1&&f.readGit===0);
 f=fixture();let location=f.reader().locateOriginal(f.r);ok("native original link lookup uses verified metadata without export or byte limit",location.id==="doc"&&location.version==="1"&&location.locationVerified&&!location.contentReadVerified&&f.readDrive===0&&f.readGit===0);
 f.objects.dup={...f.objects.doc,id:"dup",name:"a.md"};ok("native link lookup rejects alternate extension collision",fails(()=>f.reader().locateOriginal(f.r)));delete f.objects.dup;
 f.r.logicalOriginal={indexPin:hash("index"),previewRowSha256:hash("row"),destinationParentId:"parent",originalIdMustRemain:true,privateReadOnly:true};f.r.drive.parentId="root";f.objects.doc.parents=["root"];f.io.logicalOriginal=()=>({...f.objects.doc});location=f.reader().locateOriginal(f.r);ok("logical native link points to original ID and actual parent without export",location.logicalOriginal&&location.parentId==="root"&&f.readDrive===0);
 f.deny="doc";ok("native link refuses changed ACL",fails(()=>f.reader().locateOriginal(f.r)));
 f=fixture();f.r.profile="RAW_BYTES";f.r.mime="text/plain";f.r.drive.name="a.txt";f.objects.doc.name="a.txt";f.objects.doc.mime="text/plain";location=f.reader().locateOriginal(f.r);ok("raw markdown/text original direct link metadata verifies exact file without export",!location.native&&location.id==="doc"&&f.readDrive===0);f.objects.doc.mime="application/pdf";ok("RAW link denies different content type",fails(()=>f.reader().locateOriginal(f.r)));
 f=fixture();const familyRoot="family",familyFolder="vols",familyName="01_最新版閱讀分卷_001.md",familyHash=hash("family raw"),familyBlob=sha("a"),familyGen=hash("generation");
 f.objects.family={...f.objects.parent,id:familyRoot,name:"家庭總檔",parents:["novels"]};
 f.objects.vols={...f.objects.parent,id:familyFolder,name:"05_Gemini_最新版閱讀分卷",parents:[familyRoot]};
 f.objects.volume={...f.objects.doc,id:"volume",name:familyName,parents:[familyFolder],mime:"text/plain",size:"1",sha256Checksum:familyHash};
 const familyPlan={status:"FAMILY_GIT_GENERATION_VERIFIED",generation:familyGen,head:f.catalog.gitCommit,masterBlob:familyBlob,volumeCount:1,files:[{}, {sourcePath:V6_FAMILY_VOLUMES_04+familyName,blob:familyBlob,bytes:1,sha256:familyHash},{},{}]};
 const familyRead=()=>f.reader().locateFamilyGeneration(familyPlan);
 ok("family Drive adapter returns direct raw volume links only after exact checksum and owner-only location",familyRead().destinationVerified&&familyRead().volumes[0].id==="volume"&&!familyRead().independentAiRetrievalVerified&&f.readDrive===0);
 f.derived="vols";ok("derived reading folder can be read without becoming an author route",familyRead().destinationVerified);f.derived="";
 f.objects.volume.sha256Checksum=hash("changed");ok("stale or mixed family generation held",familyRead().status==="WORKSPACE_FAMILY_DRIVE_VOLUME_REVIEW");f.objects.volume.sha256Checksum=familyHash;
 f.deny="volume";ok("family volume ACL drift blocks whole generation",!familyRead().destinationVerified);f.deny="";
 f.objects.dup={...f.objects.volume,id:"dup"};ok("duplicate volume name cannot silently select one copy",!familyRead().destinationVerified);delete f.objects.dup;
 f.objects.gen={...f.objects.vols,id:"gen",name:"V6_代際_"+familyGen,parents:["vols"]};
 f.objects.volume.parents=["gen"];familyPlan.masterBytes=1;
 for(const [i,p] of [[0,V6_FAMILY_MASTER_04],[2,V6_FAMILY_VOLUMES_04+"README.md"],[3,V6_FAMILY_NAV_04]]){
  familyPlan.files[i]={sourcePath:p,blob:familyBlob,bytes:1,sha256:familyHash};
  f.objects["f"+i]={...f.objects.volume,id:"f"+i,name:p.split("/").pop()};
 }
 let all=familyRead();ok("named canonical generation verifies derived master navigation and exact full set",all.completeGenerationVerified&&all.verifiedFiles===4&&all.masterSnapshot.id==="f0"&&all.navigationRaw.id==="f3"&&all.volumes.length===1&&!all.fullMergeVerified);
 f.objects.f3.sha256Checksum=hash("bad");ok("canonical navigation checksum mismatch blocks whole set",!familyRead().destinationVerified);f.objects.f3.sha256Checksum=familyHash;
 f.objects.extra={...f.objects.volume,id:"extra",name:"extra.md"};ok("canonical generation extra file held",familyRead().status==="WORKSPACE_FAMILY_DRIVE_FULL_SET_REVIEW");delete f.objects.extra;
 delete f.objects.vols;ok("missing unified workspace generation remains explicit",familyRead().status==="WORKSPACE_FAMILY_DRIVE_DESTINATION_MISSING");
 f=fixture();ok("live folder probe verifies exact parent and absence",f.reader().inspectFolder("小說/Test/Child").parentId==="parent"&&!f.reader().inspectFolder("小說/Test/Child").matches.length);
 f.objects.foreign={...f.objects.parent,id:"foreign",name:"child",parents:["parent"]};ok("live folder probe reports casefold collision",f.reader().inspectFolder("小說/Test/Child").matches[0].id==="foreign");
 f.deny="parent";ok("live folder probe rejects parent ACL",fails(()=>f.reader().inspectFolder("小說/Test/Child")));
 f=fixture();delete f.objects.doc;f.r.drive=null;f.r.existingParentId="parent";o=f.observe();ok("proven empty existing parent yields absent without source read",o.d.state==="ABSENT"&&f.readDrive===0&&f.readGit===1);
 f=fixture();o=f.observe();const {bytes:dbits,...drive}=o.d,{bytes:gbits,...git}=o.g,i={repository:"Secileya/Novel",ref:"main",path:f.r.path,profile:f.r.profile,mime:f.r.mime,drive,git},live=()=>createV6WorkspaceAuthorLiveReader(NovelV5Store,{...f.io,scopeCurrent:()=>f.approved,readApproved:()=>f.approved,mainRefCurrent:()=>f.main!==false},f.catalog.workspaceRoot,i);
 f.objects.doc.version="2";f.head=sha("e");f.entry.commit=f.head;
 ok("author live reader observes new revision and head, not stale census",live().readDrive(i).version==="2"&&live().readGit(i).commit===sha("e"));
 f.objects.doc.appProperties={workspaceV6Writer:"writer",workspaceV6Create:"intent"};ok("editable author create marker not excluded",live().readDrive(i).id==="doc");
 f.objects.doc.appProperties={novelV6Writer:"fixture"};ok("technical derivative still refused",fails(()=>live().readDrive(i)));delete f.objects.doc.appProperties;
 f.main=false;ok("non-main transport rejected",fails(()=>live().readGit(i)));f.main=true;
 f.deny="parent";ok("changed parent ACL holds live readback",fails(()=>live().readDrive(i)));f.deny="";
 f.objects.dup={...f.objects.doc,id:"dup",name:"A"};ok("live readback detects same-name casefold race",fails(()=>live().readDrive(i)));delete f.objects.dup;
 f.approved=false;ok("revoked private read blocks live recovery",fails(()=>live().readDrive(i)));
 f=fixture();f.r.logicalOriginal={indexPin:hash("index"),previewRowSha256:hash("row"),destinationParentId:"parent",originalIdMustRemain:true,privateReadOnly:true};f.r.drive.parentId="root";f.objects.doc.parents=["root"];f.io.logicalOriginal=()=>({...f.objects.doc});o=f.observe();
 const {bytes:oldBits,...original}=o.d,{bytes:oldGitBits,...originalGit}=o.g,logicalIntent={repository:"Secileya/Novel",ref:"main",path:f.r.path,profile:f.r.profile,mime:f.r.mime,drive:original,git:originalGit};
 const reader=()=>createV6WorkspaceAuthorLiveReader(NovelV5Store,{...f.io,scopeCurrent:()=>f.approved,readApproved:()=>f.approved,mainRefCurrent:()=>true},f.catalog.workspaceRoot,logicalIntent);
 ok("author logical original without independent live adapter fails closed",fails(()=>reader().readDrive(logicalIntent)));
 f.io.logicalAuthorOriginal=()=>({...f.objects.doc});f.objects.doc.version="2";
 const updated=reader().readDrive(logicalIntent);ok("same-ID post-write version readback from actual legacy parent",updated.id==="doc"&&updated.version==="2"&&updated.parentId==="root"&&updated.logicalOriginal.indexPin===original.logicalOriginal.indexPin);
 f.io.readSource=()=>{f.objects.doc.version="3";return [97];};ok("concurrent native edit during readback refuses representation",fails(()=>reader().readDrive(logicalIntent)));
 f.io.logicalAuthorOriginal=()=>({...f.objects.doc,id:"substitute"});ok("substituted original rejected",fails(()=>reader().readDrive(logicalIntent)));
 const commits={[sha("a")]:[],[sha("b")]:[sha("a")],[sha("c")]:[sha("b")],[sha("d")]:[sha("e"),sha("c")],[sha("e")]:[]},get=p=>{const k=p.split("/").pop();return {sha:k,parents:commits[k]?.map(sha=>({sha}))};};
 ok("bounded ancestry accepts descendant through merge parent",v6WorkspaceGitDescendsFrom(get,sha("d"),sha("a")));
 ok("old census and unrelated history cannot recover later baseline",!v6WorkspaceGitDescendsFrom(get,sha("a"),sha("c"))&&!v6WorkspaceGitDescendsFrom(get,sha("e"),sha("a")));
 ok("ancestry budget fails closed",!v6WorkspaceGitDescendsFrom(get,sha("d"),sha("a"),1));
 ok("malformed ancestry response refused",!v6WorkspaceGitDescendsFrom(()=>({sha:sha("b"),parents:[]}),sha("d"),sha("a")));
 return a;
}
