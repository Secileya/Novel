/* Separate local classification entrypoint, candidate only. Does not install
 * a trigger, download original source contents, publish or register Canon. */
function novelV5RunPrivateResolutionIsolated(provider){
 if(!['drive','github'].includes(provider))throw Error('resolution provider required');
 var props=PropertiesService.getScriptProperties(),writer=ScriptApp.getScriptId(),S=NovelV5Store,V=NovelV5;
 var cfgKey='NOVEL_V5_LOCAL_RESOLUTION_CONFIG',cfg=JSON.parse(props.getProperty(cfgKey)||'null');
 if(!cfg||cfg.enabled!==true||cfg.ownerApproved!==true||cfg.mode!=='LOCAL_PRIVATE_ONLY'||cfg.writerId!==writer||typeof cfg.folderId!=='string'||!/^[A-Za-z0-9_-]{1,160}$/.test(cfg.folderId)||!Number.isSafeInteger(cfg.revision)||cfg.revision<1||!Array.isArray(cfg.providers)||!cfg.providers.includes(provider)||!Array.isArray(cfg.folderBindings)||cfg.folderBindings.length>200||cfg.folderBindings.some(b=>!b||typeof b.folderId!=='string'||!/^[A-Za-z0-9_-]{1,160}$/.test(b.folderId)||typeof b.projectId!=='string'||b.ownerVerified!==true))throw Error('explicit private local classification config required');
 var drive=provider==='drive',rk=drive?'NOVEL_V5_PRIVATE_SOURCE_CONFIG':'NOVEL_V5_GIT_PRIVATE_CONFIG',ik=drive?'NOVEL_V5_INVENTORY_CONFIG':'NOVEL_V5_GIT_INVENTORY_CONFIG',re=drive?'NOVEL_V5_PRIVATE_SOURCE_ENABLED':'NOVEL_V5_GIT_PRIVATE_ENABLED',ie=drive?'NOVEL_V5_INVENTORY_ENABLED':'NOVEL_V5_GIT_INVENTORY_ENABLED';
 var c=(drive?NovelV5Source:NovelV5GitPrivate).config(JSON.parse(props.getProperty(rk)||'null'),writer),ic=(drive?NovelV5InventoryRuntime:NovelV5GitInventory).config(JSON.parse(props.getProperty(ik)||'null'),writer);
 if(c.folderId!==cfg.folderId||ic.folderId!==cfg.folderId||drive&&S.canonical(c.controlIds.slice().sort())!==S.canonical(ic.controlIds.slice().sort()))throw Error('resolution storage mismatch');
 var seal=S.canonical([cfg,c,ic]);
 function approved(){return props.getProperty(re)==='true'&&props.getProperty(ie)==='true'&&S.canonical([JSON.parse(props.getProperty(cfgKey)||'null'),JSON.parse(props.getProperty(rk)||'null'),JSON.parse(props.getProperty(ik)||'null')])===seal;}
 if(!approved()||novelV5ActiveBudget_)throw Error('resolution scope disabled or nested budget');
 var retry='NOVEL_V5_LOCAL_RESOLUTION_RETRY_AT',budget=NovelV5Budget.create(()=>Date.now(),()=>props.getProperty(retry),u=>props.setProperty(retry,String(u)),{ms:180000,fetch:65,drive:180,blob:100});novelV5ActiveBudget_=budget;
 try{
  budget.check();var io=novelV5PrivateIO_(cfg.folderId,writer),held=false;
  var result=io.lock(()=>{
   held=true;
   try{
    var scoped=Object.assign({},io,{lock:f=>f()}),control=S.build(scoped,'control'),ch=control.loadHeader();
    if(!ch||!ch.state.registry)throw Error('owner registry required');var reg=V.validate(ch.state.registry),services=novelV5PublicationServices_(cfg.folderId,writer,()=>held,io),root=null,git=null;
    if(!drive){if(NS.repo!==c.repository)throw Error('repository mismatch');nsIdentity_();git=NovelV5GitPrivate.provider(p=>nsGh_(p,'get'),nsGitBytes_,nsSha_);}
    var inv=S.build(scoped,drive?'inventory_user':NovelV5GitInventory.SCOPE),reverse=drive?null:S.build(scoped,NovelV5GitPrivate.SCOPE),store=S.build(scoped,NovelV5Resolution.SCOPE),context=io.digest(seal),cursor='local_resolution_cursor_'+provider;
    var lane={held:()=>held,contextRevision:()=>context,now:()=>Date.now(),digestText:io.digest,cursorGet:()=>io.head(cursor),cursorSet:v=>io.setHead(cursor,v),
     bookFor:(input,row,h)=>{
      var last=null;
      function live(s,r){
       if(!held||!approved()||s.version!==row.version||r.sha256!==input.rep.sha256)return false;
       if(drive){var job={id:row.id,version:row.version,metadata:row},x=NovelV5Source.inspect({rootId:()=>{if(!root)root=services.meta('root').id;return root;},meta:services.meta},c,job);
        if(x.reason||x.n!==r.bytes)return false;if(last&&last.fingerprint!==x.fingerprint)return false;last=x;return true;}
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
      return NovelV5Resolution.build(V,S,store,env);
     }};
    return NovelV5ResolutionLane.step(S,NovelV5Work,provider,inv,reverse,reg,lane);
   }finally{held=false;}
  });
  var safe=Object.assign({},result,{requests:budget.counts()});console.log(JSON.stringify(safe));return safe;
 }catch(e){if(e&&e.v5Deferred)return {status:'RESOLUTION_DEFERRED',reason:e.message,retryAt:e.retryAt||null,requests:budget.counts(),overall:'PARTIAL'};throw e;}
 finally{novelV5ActiveBudget_=null;}
}
