/* Explicit exact-reviewed forward candidate. Never enabled by unified private
 * dispatcher or by synthetic fixture approval. No trigger or policy creation.
 * One selected reviewed source, one writer lock, one unresolved public intent.
 */
function novelV5ForwardContext_(S,io,held,folder,writer,budget){
 var services=novelV5PublicationServices_(folder,writer,held,io),scoped=Object.assign({},io,{lock:f=>f()}),prov=NovelV5Provenance.build(S,S.build(scoped,NovelV5Provenance.SCOPE),io.digest,held),audit=NovelV5PublicationStorage.build(S,io,held,'forward_write_intent');
 var provider=NovelV5GitPrivate.provider(p=>nsGh_(p,'get'),nsGitBytes_,nsSha_);
 function git(a){return NovelV5ForwardGit.build({held,provider,digestText:io.digest,digestBytes:services.digestBytes,gitSha:nsSha_,base64:b=>Utilities.base64Encode(b),gh:(p,m,b)=>nsGh_(p,m,b),reserveReadback:()=>budget.reserve({fetch:28,drive:95,blob:55},45000)},a);}
 var pending=NovelV5ForwardIntent.build(S,{held,digestText:io.digest,digestBytes:services.digestBytes,gitSha:nsSha_,getJournal:audit.getJournal,putJournal:audit.putJournal,pendingGet:()=>io.head('forward_pending'),pendingSet:v=>io.setHead('forward_pending',v),readPublic:(a,p)=>git(a).read(p),recordReplica:prov.record});
 return {services,prov,git,pending,control:S.build(scoped,'control')};
}
function novelV5RunForwardIsolated(){
 var props=novelV5UnifiedSeparate_(),writer=ScriptApp.getScriptId(),S=NovelV5Store,V=NovelV5,ck='NOVEL_V5_FORWARD_CONFIG',rk='NOVEL_V5_PRIVATE_SOURCE_CONFIG',ik='NOVEL_V5_INVENTORY_CONFIG';
 if(props.getProperty('NOVEL_V5_FORWARD_ENABLED')!=='true'||props.getProperty('NOVEL_V5_PRIVATE_SOURCE_ENABLED')!=='true'||props.getProperty('NOVEL_V5_INVENTORY_ENABLED')!=='true')throw Error('FORWARD_DISABLED');
 var get=()=>JSON.parse(props.getProperty(ck)||'null'),c=NovelV5ForwardReview.config(get(),writer),getRead=()=>props.getProperty('NOVEL_V5_PRIVATE_SOURCE_ENABLED')==='true'?JSON.parse(props.getProperty(rk)||'null'):null,rc=NovelV5Source.config(getRead(),writer),ic=NovelV5InventoryRuntime.config(JSON.parse(props.getProperty(ik)||'null'),writer);
 if(NS.repo!==c.repository||c.folderId!==rc.folderId||c.folderId!==ic.folderId||S.canonical(rc.controlIds.slice().sort())!==S.canonical(ic.controlIds.slice().sort()))throw Error('FORWARD_STORAGE_SCOPE');
 var seal=S.canonical([c,rc,ic]);
 function approved(){return props.getProperty('NOVEL_V5_FORWARD_ENABLED')==='true'&&props.getProperty('NOVEL_V5_INVENTORY_ENABLED')==='true'&&S.canonical([get(),getRead(),JSON.parse(props.getProperty(ik)||'null')])===seal;}
 if(novelV5ActiveBudget_)throw Error('nested forward budget');
 var retry='NOVEL_V5_FORWARD_RETRY_AT',budget=NovelV5Budget.create(()=>Date.now(),()=>novelV5UnifiedCooldown_(props),u=>props.setProperty(retry,String(u)),{ms:180000,fetch:90,drive:360,blob:210});novelV5ActiveBudget_=budget;
 try{
  budget.check();var io=novelV5PrivateIO_(c.folderId,writer),held=false;
  var result=NovelV5InventoryRuntime.withStore(S,io,inventory=>{
   held=true;
   try{
    if(!approved())return {status:'FORWARD_SCOPE_CHANGED'};
    nsIdentity_();var ctx=novelV5ForwardContext_(S,io,()=>held,c.folderId,writer,budget),sv=ctx.services,ch=ctx.control.loadHeader();
    if(!ch)return {status:'FORWARD_CONTROL_REQUIRED'};
    var h=inventory.loadHeader();if(!h||h.state.phase!=='LIVE'||h.state.complete!==true)return {status:'FORWARD_INVENTORY_PENDING'};
    var prior=ctx.pending.pending(),only=prior&&prior.witness.source.id;
    if(prior){var recovery=ctx.pending.recover();if(recovery.status==='FORWARD_HISTORICAL_RECEIPT_RECOVERED')return recovery;}
    var rows=Array.from(new Set(c.records.filter(r=>r.effect==='allow'&&(!only||r.sourceId===only)).map(r=>r.sourceId))).sort();
    if(!rows.length)return {status:prior?'FORWARD_PENDING_OWNER_REVIEW':'FORWARD_NO_REVIEWED_SOURCE'};
    var rev=io.digest(S.canonical([seal,ch.state.registry.revision,ch.state.policy.revision,'forward-v1'])),at=Date.now(),state=inventory.loadKeys(rows),after=io.head('forward_after'),start=after&&after.rev===rev?rows.findIndex(x=>x>after.id):0;if(start<0)start=0;
    if(!state||state.state.revision!==h.state.revision)return {status:'FORWARD_INVENTORY_RECHECK'};
    var options={lane:'publication',policyRevision:rev},selected=null;
    for(var i=0;i<rows.length;i++){var id=rows[(start+i)%rows.length],r=state.state.rows[id];if(r&&NovelV5Work.eligible(state.state,r,at,options)){var proof=r.work&&r.privateReceipts&&r.privateReceipts[r.work.privateKey];if(proof&&NovelV5ForwardReview.select(c,{provider:'drive',scope:'user',id,version:r.version},{label:'raw',mime:proof.mime,sha256:proof.sha256,bytes:proof.bytes},ch.state)){selected=id;break;}}}
    if(!selected)return {status:prior?'FORWARD_PENDING_OWNER_REVIEW':'FORWARD_NO_ELIGIBLE_REVIEW'};
    var nonce=Utilities.getUuid(),jobHeld=null,root=null,attestation=null,git=null,src=null,rep=null,meta=null;
    function getCurrent(){return approved()?getRead():null;}
    function review(source,r,bytes,st){
     if(!approved())return null;
     var e=NovelV5ForwardReview.evidence(V,NovelV5Resolution,{digestBytes:sv.digestBytes,digestText:io.digest,decodeText:b=>Utilities.newBlob(b).getDataAsString('UTF-8')},c,source,r,bytes,st);
     if(!e)return null;
     var p=st.registry.projects.find(p=>p.id===e.record.projectId);
     if(!p)return null;
     var a={sourceId:e.record.sourceId,version:e.record.version,sha256:e.record.sha256,mime:e.record.mime,bytes:e.record.bytes,pathSha256:e.record.pathSha256,projectPath:p.path};
     if(attestation&&S.canonical(attestation.approval)!==S.canonical(a))throw Error('FORWARD_APPROVAL_CHANGED');
     attestation={approval:a,project:e.project};if(!git)git=ctx.git(a);src=source;rep=r;
     return e.screen;
    }
    function witness(path){
     if(!attestation||!src||!rep||!meta||!meta.parents||meta.parents.length!==1)throw Error('FORWARD_WITNESS_REQUIRED');
     return {path,approval:attestation.approval,source:{provider:'drive',scope:'user',id:src.id,version:src.version,parentId:meta.parents[0],mime:rep.mime,ownerOnly:true,sha256:rep.sha256,bytes:rep.bytes,readbackVerified:true}};
    }
    function existing(path){
     var read=git.read(path);if(!read)return null;
     var old=ctx.pending.get(witness(path)),previous=ctx.prov.readFor({provider:'github',path});
     // Never mark an arbitrary pre-existing same-byte file as generated. A
     // previously verified source identity may reuse identical immutable bytes.
     if(!old&&(!previous||previous.kind!=='DRIVE_REPLICA'||previous.source.id!==src.id||previous.destination.blob!==read.blob||previous.destination.sha256!==rep.sha256))throw Error('FORWARD_PREEXISTING_LINEAGE_REVIEW');
     return read;
    }
    var env={writerId:writer,now:()=>Date.now(),currentConfig:getCurrent,rootId:()=>{if(!root)root=sv.meta('root').id;return root;},meta:id=>{var m=sv.meta(id);if(id===selected)meta=m;return m;},leaseValid:j=>held&&jobHeld===j&&j.leaseNonce===nonce&&j.metadata.work.expires>Date.now(),digestText:io.digest,digestBytes:sv.digestBytes,readPrivate:p=>{budget.reserve({fetch:35,drive:130,blob:75},60000);return sv.readPrivate(p);},controlStore:ctx.control,decodeText:b=>Utilities.newBlob(b).getDataAsString('UTF-8'),provenance:ctx.prov.drive,strictProvenance:true,screen:review,projectEvidence:()=>attestation&&attestation.project,
     getJournal:sv.audit.getJournal,putJournal:sv.audit.putJournal,destination:existing,destinationHead:()=>git.head(),createOnly:(x,g)=>{g();ctx.pending.begin(witness(x.path),g);return git.createOnly(x,g);},readDestination:p=>git.read(p),
     recordDestination:r=>{var old=ctx.pending.get(witness(r.path));if(old)ctx.pending.complete(old,r.read);else{var previous=ctx.prov.readFor({provider:'github',path:r.path});if(!previous||previous.kind!=='DRIVE_REPLICA'||previous.source.id!==src.id||previous.destination.blob!==r.read.blob||previous.destination.sha256!==rep.sha256)throw Error('FORWARD_LINEAGE_MISSING');}},
     recordDifference:r=>sv.audit.event('difference',r),refreshIndex:r=>sv.audit.event('index',r)};
    var r=NovelV5Work.selected(inventory,'forward',nonce,()=>Date.now(),240000,j=>{jobHeld=j;try{return NovelV5Publication.process(V,NovelV5Authority,NovelV5Control,NovelV5Executor,NovelV5Source,NovelV5Semantic,env,j);}finally{jobHeld=null;}},selected,options);
    io.setHead('forward_after',{rev,id:selected});return {status:r.status};
   }finally{held=false;}
  });
  var safe={status:result.status,requests:budget.counts(),overall:'PARTIAL'};console.log(JSON.stringify(safe));return safe;
 }catch(e){if(e&&e.v5Deferred)return {status:'FORWARD_DEFERRED',retryAt:e.retryAt||null,requests:budget.counts(),overall:'PARTIAL'};throw e;}
 finally{novelV5ActiveBudget_=null;}
}
/* Historical recovery even after publication approval is disabled. Independent
 * owner-only readback scope; no upload, no source bytes read, no current index. */
function novelV5RecoverForwardIsolated(){
 var props=novelV5UnifiedSeparate_(),writer=ScriptApp.getScriptId(),S=NovelV5Store,k='NOVEL_V5_FORWARD_RECOVERY_CONFIG',c=JSON.parse(props.getProperty(k)||'null');
 if(!c||c.enabled!==true||c.ownerApproved!==true||c.mode!=='PUBLIC_READBACK_ONLY'||c.writerId!==writer||typeof c.folderId!=='string'||!/^[A-Za-z0-9_-]{1,160}$/.test(c.folderId)||NS.repo!=='Secileya/Novel')throw Error('FORWARD_RECOVERY_SCOPE_REQUIRED');
 if(novelV5ActiveBudget_)throw Error('nested forward recovery budget');
 var retry='NOVEL_V5_FORWARD_RETRY_AT',budget=NovelV5Budget.create(()=>Date.now(),()=>novelV5UnifiedCooldown_(props),u=>props.setProperty(retry,String(u)),{ms:180000,fetch:40,drive:140,blob:80});novelV5ActiveBudget_=budget;
 try{budget.check();var io=novelV5PrivateIO_(c.folderId,writer),held=false;return io.lock(()=>{held=true;try{if(S.canonical(JSON.parse(props.getProperty(k)||'null'))!==S.canonical(c))throw Error('FORWARD_RECOVERY_CHANGED');nsIdentity_();return Object.assign({},novelV5ForwardContext_(S,io,()=>held,c.folderId,writer,budget).pending.recover(),{overall:'PARTIAL',requests:budget.counts()});}finally{held=false;}});}
 finally{novelV5ActiveBudget_=null;}
}
