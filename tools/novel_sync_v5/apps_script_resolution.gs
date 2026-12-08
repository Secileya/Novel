/* Separate local classification entrypoint, candidate only. Does not install
 * a trigger, download original source contents, publish or register Canon. */
function novelV5RunPrivateResolutionIsolated(provider,operation,selectedSourceId){
 operation=operation||'classify';if(!['classify','register','archive'].includes(operation))throw Error('resolution operation invalid');
 if(!['drive','github'].includes(provider))throw Error('resolution provider required');
 var props=PropertiesService.getScriptProperties(),writer=ScriptApp.getScriptId(),S=NovelV5Store,V=NovelV5;
 var cfgKey='NOVEL_V5_LOCAL_RESOLUTION_CONFIG',cfg=JSON.parse(props.getProperty(cfgKey)||'null');
 if(!cfg||cfg.enabled!==true||cfg.ownerApproved!==true||cfg.mode!=='LOCAL_PRIVATE_ONLY'||cfg.writerId!==writer||typeof cfg.folderId!=='string'||!/^[A-Za-z0-9_-]{1,160}$/.test(cfg.folderId)||!Number.isSafeInteger(cfg.revision)||cfg.revision<1||!Array.isArray(cfg.providers)||!cfg.providers.includes(provider)||!Array.isArray(cfg.folderBindings)||cfg.folderBindings.length>200||cfg.folderBindings.some(b=>!b||typeof b.folderId!=='string'||!/^[A-Za-z0-9_-]{1,160}$/.test(b.folderId)||typeof b.projectId!=='string'||b.ownerVerified!==true))throw Error('explicit private local classification config required');
 var drive=provider==='drive',rk=drive?'NOVEL_V5_PRIVATE_SOURCE_CONFIG':'NOVEL_V5_GIT_PRIVATE_CONFIG',ik=drive?'NOVEL_V5_INVENTORY_CONFIG':'NOVEL_V5_GIT_INVENTORY_CONFIG',re=drive?'NOVEL_V5_PRIVATE_SOURCE_ENABLED':'NOVEL_V5_GIT_PRIVATE_ENABLED',ie=drive?'NOVEL_V5_INVENTORY_ENABLED':'NOVEL_V5_GIT_INVENTORY_ENABLED';
 var c=(drive?NovelV5Source:NovelV5GitPrivate).config(JSON.parse(props.getProperty(rk)||'null'),writer),ic=(drive?NovelV5InventoryRuntime:NovelV5GitInventory).config(JSON.parse(props.getProperty(ik)||'null'),writer);
 if(selectedSourceId!==undefined&&(!drive||!c.rules.some(r=>r.effect==='allow'&&r.sourceId===selectedSourceId)))throw Error('resolution selected source not explicitly approved');
 if(c.folderId!==cfg.folderId||ic.folderId!==cfg.folderId||drive&&S.canonical(c.controlIds.slice().sort())!==S.canonical(ic.controlIds.slice().sort()))throw Error('resolution storage mismatch');
 var extraKey=operation==='register'?'NOVEL_V5_PRIVATE_REGISTRATION_CONFIG':operation==='archive'?'NOVEL_V5_PRIVATE_ARCHIVE_CONFIG':null,extra=extraKey?JSON.parse(props.getProperty(extraKey)||'null'):null;
 if(extraKey&&(!extra||extra.enabled!==true||extra.ownerApproved!==true||extra.writerId!==writer||extra.controlFolderId!==cfg.folderId))throw Error('separate private registration/archive approval required');
 var seal=S.canonical([cfg,c,ic,extra]);
 function approved(){return props.getProperty(re)==='true'&&props.getProperty(ie)==='true'&&S.canonical([JSON.parse(props.getProperty(cfgKey)||'null'),JSON.parse(props.getProperty(rk)||'null'),JSON.parse(props.getProperty(ik)||'null'),extraKey?JSON.parse(props.getProperty(extraKey)||'null'):null])===seal;}
 if(!approved()||novelV5ActiveBudget_)throw Error('resolution scope disabled or nested budget');
 var retry='NOVEL_V5_LOCAL_RESOLUTION_RETRY_AT',budget=NovelV5Budget.create(()=>Date.now(),()=>props.getProperty(retry),u=>props.setProperty(retry,String(u)),{ms:180000,fetch:100,drive:320,blob:180});novelV5ActiveBudget_=budget;
 try{
  budget.check();var io=novelV5PrivateIO_(cfg.folderId,writer),held=false;
  var result=io.lock(()=>{
   held=true;
   try{
    var scoped=Object.assign({},io,{lock:f=>f()}),control=S.build(scoped,'control'),ch=control.loadHeader();
    if(!ch||!ch.state.registry)throw Error('owner registry required');var reg=V.validate(ch.state.registry),services=novelV5PublicationServices_(cfg.folderId,writer,()=>held,io),root=null,git=null;
    if(!drive){if(NS.repo!==c.repository)throw Error('repository mismatch');nsIdentity_();git=NovelV5GitPrivate.provider(p=>nsGh_(p,'get'),nsGitBytes_,nsSha_);}
    var inv=S.build(scoped,drive?'inventory_user':NovelV5GitInventory.SCOPE),reverse=drive?null:S.build(scoped,NovelV5GitPrivate.SCOPE),store=S.build(scoped,NovelV5Resolution.SCOPE),context=io.digest(S.canonical([seal,ch.state.projectAnchorRevision||0])),cursor='local_resolution_cursor_'+provider+'_'+operation;
    var opStore=S.build(scoped,'project_operation_cache'),archiveStore=S.build(scoped,NovelV5ProjectArchive.SCOPE),provenance=NovelV5Provenance.build(S,S.build(scoped,NovelV5Provenance.SCOPE),io.digest,()=>held);
    var lane={held:()=>held,contextRevision:()=>context,now:()=>Date.now(),digestText:io.digest,cursorGet:()=>io.head(cursor),cursorSet:v=>io.setHead(cursor,v),
     bookFor:(input,row,h)=>{
      var last=null;
      function live(s,r){
       if(!held||!approved()||s.version!==row.version||r.sha256!==input.rep.sha256)return false;
       if(drive){var job={id:row.id,version:row.version,metadata:row},x=NovelV5Source.inspect({rootId:()=>{if(!root)root=services.meta('root').id;return root;},meta:services.meta},c,job);
        if(x.reason||x.n!==r.bytes)return false;
        if(operation!=='classify'&&provenance.readFor({provider:'drive',id:x.m.id}))return false;if(last&&last.fingerprint!==x.fingerprint)return false;last=x;return true;}
       if(!NovelV5GitPrivate.rule(c,row)||git.head()!==h.head)return false;
       var at=git.locate(h.head,row.path);if(!at||at.blob!==row.blob||at.mode!==row.mode||at.type!==row.type||at.bytes!==row.bytes)return false;
       last=at;return true;
      }
      var env={held:()=>held,authorized:()=>held&&approved(),liveMatches:live,permissionRevision:()=>cfg.revision,contextRevision:()=>context,now:()=>Date.now(),digestText:io.digest,digestBytes:services.digestBytes,decodeText:b=>Utilities.newBlob(b).getDataAsString('UTF-8'),readPrivate:p=>{budget.reserve({drive:55,blob:25,fetch:8},30000);return services.readPrivate(p);},
       sourceEvidence:(s,r)=>{
        if(!last)throw Error('live source evidence required');
        var st=NovelV5Control.readForSource(V,control,s);if(!st||st.registry.revision!==reg.revision)throw Error('registry moved');
        var b=NovelV5Control.lookup(V,st,s,r),e={key:V.key(s),version:s.version,sha256:r.sha256,verified:true,bindingVerified:b.status==='VERSION_BOUND',boundProjectId:b.boundProjectId||null};
        if(drive){
         e.ancestorVerified=true;e.ancestorProjectIds=cfg.folderBindings.filter(x=>last.ancestry.includes(x.folderId)).map(x=>x.projectId);
         // Parent name is structural evidence only, never owner declaration or
         // publication permission. It permits grouping a new private candidate.
         var parent=row.parents&&row.parents.length===1?row.parents[0]:null;
         if(parent&&parent!==root&&last.ancestry.includes(parent)){
          var m=services.meta(parent);
          if(m&&m.id===parent&&m.mimeType==='application/vnd.google-apps.folder'&&m.ownedByMe===true&&m.shared===false&&m.trashed===false&&!m.driveId&&typeof m.name==='string'){e.projectAnchorVerified=true;e.projectFolderId=parent;e.projectFolderTitle=m.name;}
         }
        }
        else{e.pathVerified=true;e.path=row.path;e.role=row.tags&&row.tags.role;}
        return e;
       }};
      var book=NovelV5Resolution.build(V,S,store,env);
      function anchors(){
       if(drive)return last&&last.ancestry?last.ancestry.map(id=>'drive:folder:'+id):[];
       var z=row.path.split('/');return z[0]==='小說'&&z.length>=3?['github:'+z.slice(0,2).join('/')]:[];
      }
      // Previously promoted or explicitly linked anchors only count when
      // present in the freshly verified source ancestry.
      var priorEvidence=env.sourceEvidence;
      env.sourceEvidence=(s,r)=>{
       var e=priorEvidence(s,r);
       if(drive){
        // All live ancestors can be checked, but at most 16 per invocation.
        // Deep/ambiguous mappings remain review rather than silently truncated.
        var liveAnchors=anchors();if(liveAnchors.length>16)throw Error('PROJECT_ANCHOR_DEPTH_REVIEW');
        var registration=NovelV5ProjectRegistration.build(V,S,control,{held:()=>held,digestText:io.digest});
        var mapped=registration.lookupMany(liveAnchors).map(x=>x.projectId);
        e.ancestorProjectIds=Array.from(new Set(e.ancestorProjectIds.concat(mapped)));
       }
       return e;
      };
      if(operation==='classify')return book;
      // Separate lanes deliberately revalidate instead of treating a cache as
      // authorization. One source per step; idle cursor bounds retry frequency.
      function cacheKey(input){return io.digest(S.canonical(['project-operation',operation,V.key(input.source),input.rep.label]));}
      function cacheSeal(input){return io.digest(S.canonical([input.source.version,input.rep.sha256,input.rep.mime,input.rep.bytes,reg.revision,context]));}
      function perform(reg,input){
       if(operation==='register'){
        var resolution=book.resolve(reg,input);
        if(resolution.status!=='NEW_PROJECT_RESERVATION_CANDIDATE')return resolution;
        var n=resolution.newProject,res=book.reservation(n.anchor,n.title);
        if(!res||!anchors().includes(n.anchor))return {status:'REGISTRATION_STRUCTURAL_ANCHOR_REQUIRED',reason:'REVIEW'};
        var verify=()=>({anchor:n.anchor,title:n.title,reservation:res,liveVerified:live(input.source,input.rep),ownerAnchorVerified:anchors().includes(n.anchor),sourceReadback:true,independentDeclarationVerified:true,verifiedScopes:drive?anchors():['github:小說'],sourceKey:V.key(input.source),version:input.source.version,sha256:input.rep.sha256,evidenceId:io.digest(S.canonical([res.id,V.key(input.source),input.source.version,input.rep.sha256]))});
        var registration=NovelV5ProjectRegistration.build(V,S,control,{held:()=>held,digestText:io.digest,policy:()=>approved()?extra:null,verify,revalidate:()=>approved()&&live(input.source,input.rep)&&!book.reservation(n.anchor,n.title).titleConflict});
        return registration.resolve({reservationId:res.id},'CREATE');
       }
       var adapter=novelV5ProjectArchiveServices_(S,io,()=>held,writer,cfg.folderId,budget),snapshot=null;
       var ar=NovelV5ProjectArchive.build(V,S,archiveStore,{held:()=>held,digestText:io.digest,digestBytes:services.digestBytes,policy:()=>approved()?extra:null,registryMatches:rev=>control.loadHeader().state.registry.revision===rev,liveMatches:live,readPrivate:services.readPrivate,
        resolveFresh:(reg,input)=>{var r=NovelV5Resolution.analyze(V,reg,env,input);if(r.status==='PRIVATE_PROJECT_IDENTIFIED'){
         r.verifiedAnchors=anchors();if(!drive&&r.verifiedAnchors.length)r.verifiedAnchors.push('github:小說');
         r.structuralProjectVerified=drive?r.evidence.ancestor.includes(r.projectId):r.evidence.path.includes(r.projectId);
         var q=input.source;
         snapshot=drive?{provider:'drive',scope:'user',id:q.id,version:q.version,parentId:last.m.parents[0],mime:input.rep.mime,ownerOnly:true,sha256:input.rep.sha256,bytes:input.rep.bytes,readbackVerified:true}:{provider:'github',repository:NS.repo,branch:'main',path:row.path,commit:h.head,blob:row.blob,mode:row.mode,sha256:input.rep.sha256,bytes:input.rep.bytes,readbackVerified:true};
        }return r;},
        folderFor:adapter.folderFor,preserve:adapter.preserve,
        recordReplica:x=>{if(!snapshot)throw Error('PROJECT_SOURCE_WITNESS');var d=x.destination;provenance.record({authority:'SOURCE_ONLY',internalArchive:drive,transferReceipt:x.identity,source:snapshot,destination:{provider:'drive',scope:'user',id:d.objectId,version:d.destinationVersion,parentId:d.parentId,mime:d.mime,ownerOnly:true,sha256:d.sha256,bytes:d.bytes,readbackVerified:true}});}
       });
       return ar.importRaw(reg,input);
      }
      return {peek:()=>{var k=cacheKey(input),x=opStore.loadKeys([k]),r=x&&x.state.rows[k];return r&&r.seal===cacheSeal(input)&&r.checkedAt<=Date.now()&&Date.now()-r.checkedAt<21600000?r:null;},resolve:(reg,input)=>{
       var r=perform(reg,input),k=cacheKey(input),h=opStore.loadHeader(),v={status:r.status,checkedAt:Date.now(),seal:cacheSeal(input)};
       if(/^(?:PROJECT_RAW_(?:VERIFIED|ALREADY_VERIFIED)|PRIVATE_PROJECT_(?:REGISTERED|IDENTIFIED)|PROJECT_ALREADY_REGISTERED|PROJECT_ARCHIVE_(?:ROUTE_REVIEW|POLICY_REQUIRED)|REGISTRATION_(?:POLICY_REQUIRED|RESERVATION_REQUIRED|TITLE_CONFLICT|STRUCTURAL_ANCHOR_REQUIRED)|PRIVATE_REVIEW)$/.test(r.status)){
        if(!h)opStore.transaction(null,()=>({schema:1,scope:'project_operation_cache',revision:0,rows:{[k]:v},receipts:{}}));else opStore.transactionKeys(h.state.revision,[k],s=>{s.rows[k]=v;s.revision++;return s;});
       }return r;
      }};
     }};
    return selectedSourceId===undefined?NovelV5ResolutionLane.step(S,NovelV5Work,provider,inv,reverse,reg,lane):NovelV5ResolutionLane.selected(S,NovelV5Work,inv,reg,lane,selectedSourceId);
   }finally{held=false;}
  });
  var safe=Object.assign({},result,{requests:budget.counts()});console.log(JSON.stringify(safe));return safe;
 }catch(e){if(e&&e.v5Deferred)return {status:'RESOLUTION_DEFERRED',reason:e.message,retryAt:e.retryAt||null,requests:budget.counts(),overall:'PARTIAL'};throw e;}
 finally{novelV5ActiveBudget_=null;}
}
