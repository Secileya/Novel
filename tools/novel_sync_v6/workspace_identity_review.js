/* Private equality review only. A changed identity never inherits an old
 * baseline. A same-path, fresh equal representation may establish a new one;
 * cross-path reuse, absence and unequal bytes remain held with old history.
 * No original-native fidelity, source write or publication permission. */
function v6WorkspaceIdentityOwners(rows){
 const ids=new Map();
 for(const r of Object.values(rows))for(const k of new Set([r.candidate?.drive?.id,r.baseline?.driveId,...(r.historicalDriveIds||[])].filter(Boolean))){
  if(!ids.has(k))ids.set(k,new Set());ids.get(k).add(r.path);
 }
 return ids;
}
function reviewV6WorkspaceIdentities(S,io,limit=2){
 const C=S.canonical,H=x=>/^[a-f0-9]{64}$/.test(x||""),scope="v6_workspace_decision_queue",out=(status,extra={})=>({status,overall:"PARTIAL",sourceWrites:0,productionWritesAuthorized:false,...extra});
 if(!Number.isSafeInteger(limit)||limit<1||limit>8)throw Error("WORKSPACE_IDENTITY_LIMIT");
 return io.lock(()=>{
  const c=io.catalog(),current=()=>!!c&&io.current(c)&&io.readApproved(c);
  if(!current())return out("WORKSPACE_IDENTITY_PRIVATE_GRANT_REQUIRED");
  const store=S.build({...io,lock:f=>f(),setHead:(k,v)=>{if(!current())throw Error("WORKSPACE_IDENTITY_PIN_CHANGED");io.setHead(k,v);}},scope),loaded=store.load(),s=loaded?.state;
  if(!s||s.binding!==c.binding||s.policyPin!==c.policyPin||s.catalogRevision!==c.revision||s.catalogCommit!==c.gitCommit||s.catalogRoot!==c.gitRoot)return out("WORKSPACE_IDENTITY_QUEUE_REFRESH_REQUIRED");
  const now=io.now(),owners=v6WorkspaceIdentityOwners(s.rows);
  if(!Number.isSafeInteger(now)||now<0)throw Error("WORKSPACE_IDENTITY_TIME");
  const due=Object.values(s.rows).filter(r=>r.status==="IDENTITY_REVIEW"&&r.identityReviewRequired===true&&!r.scopeReviewRequired&&(!r.identityReviewEvidence||r.identityReviewEvidence.fingerprint!==r.fingerprint||r.identityReviewEvidence.status==="RETRY"&&r.nextAt<=now));
  const outstanding=v6WorkspaceAuthorOutstanding(S,io,due.map(r=>r.key));
  const jobs=due.filter(r=>!outstanding.has(r.key)).sort((a,b)=>a.nextAt-b.nextAt||a.firstSeenAt-b.firstSeenAt||a.key.localeCompare(b.key)).slice(0,limit);
  let revision=s.revision,processed=0,approved=0,held=0,retry=0;
  for(const r of jobs){
   if(!current())return out("WORKSPACE_IDENTITY_PIN_CHANGED",{processed,approved,held,retry});
   const candidate=c.rows[r.key];
   if(!candidate||C(candidate)!==C(r.candidate)||r.fingerprint!==io.digest(C([c.policyPin,candidate])))throw Error("WORKSPACE_IDENTITY_CANDIDATE_CHANGED");
   const historicalDriveIds=[...new Set([...(r.historicalDriveIds||[]),r.baseline?.driveId].filter(Boolean))].sort(),id=candidate.drive?.id,paths=owners.get(id),crossPath=paths&&[...paths].some(p=>p!==r.path);
   let observation=null,reason=null,status="HELD",attempts=(r.identityReviewEvidence?.fingerprint===r.fingerprint?r.identityReviewEvidence.attempts:0)||0,nextAt=0;
   if(crossPath)reason="IDENTITY_CROSS_PATH_HISTORY";
   else if(candidate.kind!=="COMPARE_PINNED_BYTES"||!id||!candidate.git||candidate.missingFolders?.length)reason="IDENTITY_BOTH_PRESENT_REQUIRED";
   else if((r.baseline?.profile||r.identityPriorProfile)&&(r.baseline?.profile||r.identityPriorProfile)!==candidate.profile)reason="IDENTITY_PROFILE_CHANGE_REVIEW";
   else {
    try{
     // Deliberately remove previous common baseline for this computation only.
     const o=io.observe(c,candidate),n=v6WorkspaceQueueObservation(S,io,c,{...r,baseline:null,lastObservation:null},o);
     observation=n.lastObservation&&n.lastObservation.catalogRevision===c.revision&&n.lastObservation.git.commit===c.gitCommit?n.lastObservation:null;
     if(n.status==="REPRESENTATION_EQUAL"&&n.baseline?.driveId===id&&n.baseline.verified===true&&observation&&H(observation.digest)&&observation.drive.contentSha256===observation.git.contentSha256){
      status="EQUAL_REOBSERVED";reason=null;
     }else reason=observation?"IDENTITY_REPRESENTATION_DIFFERENT":n.reason||"IDENTITY_OBSERVATION_UNVERIFIED";
    }catch(e){
     if(e?.v5Deferred)return out("WORKSPACE_IDENTITY_DEFERRED",{processed,approved,held,retry});
     const x=io.classify(e);if(!x||!/^[A-Z0-9_]{1,100}$/.test(x.code||""))throw Error("WORKSPACE_IDENTITY_ERROR_CLASS");
     attempts++;reason=x.code;if(x.retry===true&&attempts<4){status="RETRY";nextAt=now+Math.min(3600000,60000*2**attempts);}
    }
   }
   if(!current())return out("WORKSPACE_IDENTITY_PIN_CHANGED",{processed,approved,held,retry});
   const body={schema:1,mode:"PRIVATE_EQUALITY_REOBSERVATION_ONLY",binding:c.binding,policyPin:c.policyPin,catalogRevision:c.revision,catalogCommit:c.gitCommit,fingerprint:r.fingerprint,previousBaseline:r.baseline||null,historicalDriveIds,status,reason,attempts,observedAt:now,observation,publicationAuthorized:false,nativeOriginalVerified:false},receipt={...body,seal:io.digest(C(body))};
   if(!H(receipt.seal))throw Error("WORKSPACE_IDENTITY_RECEIPT");
   let n={...r,historicalDriveIds,identityReviewEvidence:receipt,nextAt};
   if(status==="EQUAL_REOBSERVED"){
    const d=observation.drive,g=observation.git;
    n={...n,identityReviewRequired:false,status:"REPRESENTATION_EQUAL",reason:null,attempts:0,baseline:{verified:true,driveId:d.id,driveVersion:d.version,path:r.path,profile:candidate.profile,contentSha256:d.contentSha256,gitBlob:g.blob},lastObservation:observation,identityApproval:receipt};approved++;
   }else if(status==="RETRY"){retry++;n.reason=reason;}
   else{held++;n.reason=reason;}
   store.transactionKeys(revision,[r.key],x=>{if(C(x.rows[r.key])!==C(r))throw Error("WORKSPACE_IDENTITY_ROW_CAS");x.rows[r.key]=n;x.revision++;return x;});revision++;processed++;
  }
  return out(processed?"WORKSPACE_IDENTITY_REVIEW_RECORDED":"WORKSPACE_IDENTITY_IDLE",{processed,approved,held,retry});
 });
}
function testV6WorkspaceIdentityReview(S){
 const a=[],ok=(n,v)=>{if(!v)throw Error(n);a.push(n)},fails=f=>{try{f();return false}catch(_){return true}},C=S.canonical,hash=s=>{let h=2166136261;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);},db=b=>hash(JSON.stringify(b)),key=p=>hash(C(["PATH",p,null,null])),sha=x=>x.repeat(40),path="小說/P/a.txt",other="小說/Q/a.txt";
 function fixture(){
  const f={now:1,active:true,approved:true,reads:0,seq:0,heads:new Map(),objects:new Map(),same:true,fail:false,race:false},root={myDriveId:"root",workspaceId:"ws",writeRootId:"novels"},r={kind:"COMPARE_PINNED_BYTES",path,profile:"DOC_TEXT_V1",mime:"text/plain",drive:{id:"newdoc",version:"1",parentId:"p",name:"a"},git:{blob:sha("c"),mode:"100644",bytes:1}};
  f.c={binding:hash("binding"),policyPin:hash("policy"),workspaceRoot:root,gitCommit:sha("a"),gitRoot:sha("b"),inventoryRevision:1,revision:1,rows:{[key(path)]:r}};
  f.io={digest:hash,digestBytes:db,catalog:()=>f.c,now:()=>f.now,current:()=>f.active,readApproved:()=>f.approved,lock:fn=>fn(),head:k=>f.heads.get(k)||null,setHead:(k,v)=>f.heads.set(k,v),put:(k,v)=>{const id="j"+(++f.seq);f.objects.set(id,v);return id;},get:k=>f.objects.get(k),classify:()=>({code:"TEMP_PROVIDER",retry:true}),observe:(c,r)=>{f.reads++;if(f.fail)throw Error("temp");if(f.race)f.active=false;return {d:{...r.drive,path:r.path,profile:r.profile,state:"PRESENT",verified:true,bytes:[1],contentSha256:db([1])},g:{path:r.path,profile:r.profile,state:"PRESENT",verified:true,commit:c.gitCommit,blob:r.git.blob,mode:r.git.mode,bytes:[f.same?1:2],contentSha256:db([f.same?1:2])}};}};
  runV6WorkspaceQueue(S,f.io);f.store=S.build(f.io,"v6_workspace_decision_queue");f.row=()=>f.store.load().state.rows[key(path)];f.change=fn=>{const s=f.store.load().state;f.store.transaction(s.revision,x=>({...x,revision:x.revision+1,rows:fn(x.rows)}));};f.change(rows=>({...rows,[key(path)]:{...rows[key(path)],status:"IDENTITY_REVIEW",identityReviewRequired:true,historicalDriveIds:["olddoc"],baseline:{verified:true,driveId:"olddoc",driveVersion:"9",path,profile:r.profile,contentSha256:db([9]),gitBlob:sha("d")}}}));f.step=()=>reviewV6WorkspaceIdentities(S,f.io,2);return f;
 }
 let f=fixture(),old=f.store.load();ok("same-path equal bytes establish a fresh baseline, never transfer old",f.step().approved===1&&f.row().baseline.driveId==="newdoc"&&f.row().baseline.contentSha256===db([1])&&!f.row().identityReviewRequired);
 ok("old baseline and history retained in sealed private approval",f.row().identityApproval.previousBaseline.driveId==="olddoc"&&f.row().historicalDriveIds.includes("olddoc")&&C(f.store.load().manifest.previous)===C(old.ptr)&&!f.row().identityApproval.nativeOriginalVerified);
 ok("approved equality replay is read-free",f.step().status==="WORKSPACE_IDENTITY_IDLE"&&f.reads===1);
 f=fixture();f.same=false;ok("different representations never clear latch or replace baseline",f.step().held===1&&f.row().identityReviewRequired&&f.row().baseline.driveId==="olddoc"&&f.row().reason==="IDENTITY_REPRESENTATION_DIFFERENT");
 ok("unchanged ambiguous item does not starve batch",f.step().status==="WORKSPACE_IDENTITY_IDLE"&&f.reads===1);
 f.c.rows[key(path)].drive.version="2";f.c.revision++;runV6WorkspaceQueue(S,f.io);f.same=true;ok("changed observation makes held row eligible again",f.step().approved===1&&f.row().baseline.driveVersion==="2");
 f=fixture();f.change(rows=>({...rows,[key(other)]:{...rows[key(path)],key:key(other),path:other,status:"WITHDRAWN_KEEP_HISTORY",historicalDriveIds:["newdoc"]}}));ok("cross-path historical identity never auto-adopted",f.step().held===1&&f.reads===0&&f.row().reason==="IDENTITY_CROSS_PATH_HISTORY");
 f=fixture();f.change(rows=>({...rows,[key(path)]:{...rows[key(path)],scopeReviewRequired:true}}));ok("scope latch is separate",f.step().status==="WORKSPACE_IDENTITY_IDLE"&&f.reads===0);
 f=fixture();f.change(rows=>({...rows,[key(path)]:{...rows[key(path)],baseline:null,identityPriorProfile:"RAW_BYTES"}}));ok("root replacement cannot silently change previous profile",f.step().held===1&&f.reads===0&&f.row().reason==="IDENTITY_PROFILE_CHANGE_REVIEW");
 f=fixture();f.approved=false;ok("private read approval required",f.step().status==="WORKSPACE_IDENTITY_PRIVATE_GRANT_REQUIRED"&&!f.reads);
 f=fixture();f.race=true;ok("revocation during read leaves original identity latch",f.step().status==="WORKSPACE_IDENTITY_PIN_CHANGED"&&f.row().identityReviewRequired);
 f=fixture();f.fail=true;ok("provider error stays retry-latched",f.step().retry===1&&f.row().nextAt>f.now&&f.row().identityReviewRequired);ok("retry backoff enforced",f.step().status==="WORKSPACE_IDENTITY_IDLE"&&f.reads===1);f.now=f.row().nextAt;f.fail=false;ok("retry reopens only with fresh equality",f.step().approved===1);
 f=fixture();f.c.rows[key(path)].drive=null;f.c.rows[key(path)].kind="GIT_NEW_CANDIDATE";f.c.revision++;runV6WorkspaceQueue(S,f.io);ok("missing side remains held, no create inferred",f.step().held===1&&f.reads===0&&f.row().reason==="IDENTITY_BOTH_PRESENT_REQUIRED");
 f=fixture();f.c.revision++;ok("unreconciled catalog blocks batch",f.step().status==="WORKSPACE_IDENTITY_QUEUE_REFRESH_REQUIRED");
 f=fixture();f.io.put=(k,v)=>{f.active=false;const id="j"+(++f.seq);f.objects.set(id,v);return id;};ok("revocation during checkpoint leaves original latch",fails(f.step)&&f.row().identityReviewRequired);
 f=fixture();const author=S.build(f.io,"v6_workspace_author_writer");author.transaction(null,()=>({schema:1,scope:"v6_workspace_author_writer",revision:0,rows:{[key(path)]:{phase:"PENDING"}},receipts:{}}));
 ok("outstanding author operation prevents identity baseline replacement",f.step().status==="WORKSPACE_IDENTITY_IDLE"&&f.reads===0&&f.row().identityReviewRequired);
 return a;
}
