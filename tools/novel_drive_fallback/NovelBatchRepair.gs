// One-time, append-only initial baseline repair for Secileya/Novel.
// Installed as a SEPARATE script file in the existing private project.
// No modification to NMIR, its triggers, jobs, credentials, or cursor.
const NBR_20261222 = Object.freeze({
  state: 'novel.baseline.20261222.state',
  lease: 'novel.baseline.20261222.lease',
  standby: 'novel.baseline.20261222.standby',
  ownerFile: '00_BATCH_OWNER_20261222.json',
  handler: 'novelBatchRepairTick',
  maxFiles: 30, maxBytes: 8 * 1024 * 1024, maxSingle: 20 * 1024 * 1024,
  pilotFiles: 6, automaticMs: 45000, manualMs: 140000,
  dailyMs: 12 * 60000, leaseMs: 7 * 60000,
  ledger: '04_一次性全庫批次修復回執',
  fields: 'id,name,parents,ownedByMe,shared,trashed,mimeType,size,appProperties,sha256Checksum',
  priority: ['巨構世界（法月懷造物）','理惠','網遊：重生就是最大的BUG（芙蘭妮雅改寫版）',
    '末世莉月','都市世界觀（正史與分支）','Grave-Digger（地下戰爭同人世界線）',
    '造物群像原創長篇_企劃資料庫','全球劇變末世（芙蘭妮雅線）','五部韓漫獵人世界融合（芙蘭妮雅線）',
    'Backrooms：無盡層級（沈耀重寫版）','劍與魔法酒館（暫名）','OC-Visual-Lab','00_總索引與交接']
});
function nbrState_(p) { return JSON.parse(p.getProperty(NBR_20261222.state) || 'null'); }
function nbrSave_(p,s) { p.setProperty(NBR_20261222.state,JSON.stringify(s)); }
// Persistent fail-closed standby; never mutate the normal mirror state.
function nbrStandby_(p){return p.getProperty(NBR_20261222.standby)!==null;}
function nbrBatchOwner_(){
  const top=nmFolder_(null,NMIR.root,false);
  const parent=nmFolder_(nmFolder_(top,'00_操作入口',false),NBR_20261222.ledger,false);
  const matches=nmList_(nmQuote_(parent)+' in parents and name = '+nmQuote_(NBR_20261222.ownerFile));
  nmCheck_(matches.length===1,'Missing or ambiguous batch owner; refuse resume');
  const f=nmPrivate_(matches[0],parent);
  nmCheck_(f.name===NBR_20261222.ownerFile&&Number(f.size)>0&&Number(f.size)<=4096,'Invalid batch owner file');
  const ctl=JSON.parse(DriveApp.getFileById(f.id).getBlob().getDataAsString('UTF-8'));
  nmCheck_(ctl.schema==='novel-baseline-owner/v1'&&['fast','slow','none'].includes(ctl.owner),'Unknown batch owner');
  return ctl.owner;
}
function nbrNormal_(p,quiet) {
  const n=JSON.parse(p.getProperty(NMIR.prop)||'null');
  if(!n || !n.last || n.scan) return null;
  const pause=JSON.parse(p.getProperty(NMIR.prop+'.wait')||'null');
  if(pause && pause.until>Date.now()) return null;
  if(nmJobs_(p).some(x=>x.job.nextAttempt<=Date.now()+20000)) return null;
  // Give five-minute job first claim; do not start on its stale or absent status.
  const age=Date.now()-Date.parse(n.lastRun && n.lastRun.at || '');
  if(quiet && (!Number.isFinite(age)||age<0||age>145000)) return null;
  return n;
}
function nbrHead_(p) {
  const n=nbrNormal_(p,true);
  if(!n) return null;
  const live=nmCompare_(n.last);
  return live.head===n.last ? nmSha_(n.last) : null;
}
function nbrSnapshot_(head) {
  const commit=nmApi_('git/commits/'+nmSha_(head));
  const root=nmApi_('git/trees/'+nmSha_(commit.tree.sha));
  nmCheck_(!root.truncated,'Incomplete baseline root');
  const node=root.tree.find(x=>x.path==='小說'&&x.type==='tree');
  nmCheck_(node,'Missing baseline novel tree');
  const tree=nmApi_('git/trees/'+nmSha_(node.sha)+'?recursive=1');
  nmCheck_(!tree.truncated,'Incomplete baseline tree');
  const list=tree.tree.filter(x=>x.type==='blob').map(x=>{
    const path='小說/'+x.path;
    nbrParts_(path); nmCheck_(Number.isInteger(x.size)&&x.size>=0,'Unknown source size');
    return {path,sha:nmSha_(x.sha),size:x.size};
  });
  nmCheck_(new Set(list.map(x=>x.path)).size===list.length,'Duplicate baseline path');
  return list;
}
function nbrParts_(path) {
  const a=path.split('/'); nmCheck_(a.shift()==='小說'&&a.length>=1&&
    a.every(x=>x&&x!=='.'&&x!=='..'&&!/[\x00-\x1f]/.test(x)),'Unsafe source path');
  return a;
}
function nbrRank_(path) { const i=NBR_20261222.priority.indexOf(nbrParts_(path)[0]);return i<0?999:i; }
function nbrSort_(a,b) {return nbrRank_(a.path)-nbrRank_(b.path)||(a.path<b.path?-1:a.path>b.path?1:0);}
function nbrPlan_(s, live) {
  const pin=nbrSnapshot_(s.pin), current=s.pin===live?pin:nbrSnapshot_(live);
  const cm=new Map(current.map(x=>[x.path,x]));
  let plan=pin;
  if(s.phase==='delta'){
    const before=new Map(nbrSnapshot_(s.from).map(x=>[x.path,x.sha]));
    plan=pin.filter(x=>before.get(x.path)!==x.sha);
  }
  plan=plan.slice().sort(nbrSort_);
  return {plan,current:cm};
}
function nbrRawRequest_(x,head) {
  nbrParts_(x.path); nmSha_(head);
  return {url:'https://raw.githubusercontent.com/Secileya/Novel/'+head+'/'+
    x.path.split('/').map(encodeURIComponent).join('/'),method:'get',
    followRedirects:false,muteHttpExceptions:true};
}
function nbrBytes_(source, response) {
  const status=response.getResponseCode();
  if(status===403||status===429)throw new Error('GitHub file '+status+' baseline backoff');
  if(status>=500)throw new Error('Transient GitHub raw response '+status);
  if(status!==200)return {review:'raw HTTP '+status};
  const blob=response.getBlob(), bytes=blob.getBytes();
  if(bytes.length!==source.size||nmHash_(bytes)!==source.sha)return {review:'source Git blob/size mismatch'};
  let txt=null;
  if(/\.(md|txt|markdown|json|csv|yaml|yml|tsv|text)$/i.test(source.path)){
    txt=blob.getDataAsString('UTF-8');
    if(txt.startsWith('version https://git-lfs.github.com/spec/'))return {review:'LFS pointer; original object required'};
    if(nmDigest_(Utilities.newBlob(txt).getBytes())!==nmDigest_(bytes))return {review:'text encoding mismatch'};
  }else if(bytes.length<2048&&blob.getDataAsString('UTF-8').startsWith('version https://git-lfs.github.com/spec/')){
    return {review:'LFS pointer; original object required'};
  }
  return {blob,text:txt,sha256:nbrSha256_(bytes)};
}
function nbrSha256_(bytes) {return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,bytes).map(b=>('0'+((b+256)%256).toString(16)).slice(-2)).join('');}
function nbrMime_(name) {
  const ext=name.split('.').pop().toLowerCase();
  return ({md:'text/markdown',markdown:'text/markdown',txt:'text/plain',text:'text/plain',
    json:'application/json',jsonl:'application/x-ndjson',csv:'text/csv',tsv:'text/tab-separated-values',
    yaml:'text/yaml',yml:'text/yaml',py:'text/x-python',js:'text/javascript',mjs:'text/javascript',
    png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',gif:'image/gif',webp:'image/webp',
    svg:'image/svg+xml',pdf:'application/pdf',zip:'application/zip',docx:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    mp3:'audio/mpeg',mp4:'video/mp4',html:'text/html',xml:'application/xml'})[ext]||'application/octet-stream';
}
function nbrFolder_(root,parts,create,cache) {
  let folder=root, key='';
  for(const n of parts){
    key+='/'+n;
    if(!create&&cache.has(key)){folder=cache.get(key);if(!folder)return null;continue;}
    let fs=nmList_(nmQuote_(folder)+' in parents and name = '+nmQuote_(n));
    if(!fs.length&&!create){cache.set(key,null);return null;}
    if(!fs.length)fs=[Drive.Files.create({name:n,parents:[folder],mimeType:NMIR.dir},null,{fields:NBR_20261222.fields})];
    nmCheck_(fs.length===1&&fs[0].mimeType===NMIR.dir,'Ambiguous baseline folder');
    folder=nmPrivate_(fs[0],folder).id;
    cache.set(key,folder);
  }
  return folder;
}
function nbrCandidates_(folder, name, path) {
  if(!folder)return [];
  const key=nmDigest_(Utilities.newBlob(path).getBytes());
  const plain=name.replace(/\.(md|txt|markdown|json|csv|yaml|yml|tsv|text)$/i,'');
  // Only native Docs may use an extension-less reading name.
  const qs=[...new Set([name,plain,name+'.txt'])].map(x=>'name = '+nmQuote_(x));
  qs.push('name contains '+nmQuote_(name+'〔GitHub '));
  qs.push("appProperties has { key='novelPath' and value='"+key+"' }");
  const fs=nmList_(nmQuote_(folder)+' in parents and ('+qs.join(' or ')+')');
  return fs.filter(f=>f.name===name||f.name===name+'.txt'||
    f.name===plain||f.name.startsWith(name+'〔GitHub ')||
    (f.appProperties||{}).novelPath===key);
}
function nbrNorm_(s){return s.replace(/\r\n?/g,'\n').replace(/\n$/,'');}
function nbrExisting_(fs,folder,source,payload) {
  if(!fs.length)return null;
  const exact=[]; let unsafe=false;
  for(const f of fs){
    try{nmPrivate_(f,folder);}catch(e){unsafe=true;continue;}
    if(f.mimeType===NMIR.doc&&payload.text!==null){
      const d=nmRead_(f.id,true);
      if(d&&nbrNorm_(d.text)===nbrNorm_(payload.text))exact.push({id:f.id,type:'native'});
    }else if(f.mimeType!==NMIR.dir&&!f.mimeType.startsWith('application/vnd.google-apps.')&&Number(f.size)===source.size){
      const app=f.appProperties||{};
      let match=false;
      if(app.novelBaselineSha===source.sha&&app.novelBaselineSha256===payload.sha256){
        const meta=nmPrivate_(Drive.Files.get(f.id,{fields:NBR_20261222.fields}),folder);
        match=meta.sha256Checksum===payload.sha256&&Number(meta.size)===source.size;
      }
      if(!match)match=nmHash_(DriveApp.getFileById(f.id).getBlob().getBytes())===source.sha;
      if(match)exact.push({id:f.id,type:'raw'});
    }
  }
  if(exact.length)return {action:fs.length===1&&!unsafe?'same':'same_with_versions',matches:exact,otherCount:fs.length-exact.length};
  return {action:'review',reason:unsafe?'sharing/ownership not verified':'same-name or reading version differs; never overwrite',candidateCount:fs.length};
}
function nbrProcess_(root,source,payload,head,cache,p,deadline) {
  if(payload.review)return {action:'review',reason:payload.review};
  const parts=nbrParts_(source.path),name=parts.pop();
  let folder=nbrFolder_(root,parts,false,cache);
  let result=nbrExisting_(nbrCandidates_(folder,name,source.path),folder,source,payload);
  if(result)return result;
  if(Date.now()>=deadline)return {action:'defer'};
  // Short shared lock only around absence recheck, folder creation, and raw create.
  // No slow source download, native Doc comparison or post-create read under lock.
  const lock=LockService.getScriptLock();
  if(!lock.tryLock(1))return {action:'defer'};
  let created;
  try{
    if(nbrStandby_(p))return {action:'defer'};
    const normal=nbrNormal_(p,true);
    if(!normal||normal.last!==head||Date.now()>=deadline)return {action:'defer'};
    folder=nbrFolder_(root,parts,true,cache);
    if(nbrCandidates_(folder,name,source.path).length)return {action:'defer'};
    const key=nmDigest_(Utilities.newBlob(source.path).getBytes());
    const meta={name,parents:[folder],mimeType:nbrMime_(name),appProperties:{
      novelPath:key,novelBaselineSha:source.sha,novelBaselineSha256:payload.sha256}};
    created=nmPrivate_(Drive.Files.create(meta,payload.blob.setName(name).setContentType(meta.mimeType),
      {fields:NBR_20261222.fields}),folder);
  } finally{lock.releaseLock();}
  const check=nmPrivate_(Drive.Files.get(created.id,{fields:NBR_20261222.fields}),folder);
  nmCheck_(check.name===name&&Number(check.size)===source.size,'Baseline created file size/name mismatch');
  nmCheck_(check.sha256Checksum?check.sha256Checksum===payload.sha256:
    nmHash_(DriveApp.getFileById(check.id).getBlob().getBytes())===source.sha,'Baseline created checksum mismatch');
  const after=nbrCandidates_(folder,name,source.path);
  return {action:after.length===1?'new':'new_with_versions',id:check.id,sha256:payload.sha256,otherCount:Math.max(0,after.length-1)};
}
function nbrLedgerFolder_() {
  const top=nmFolder_(null,NMIR.root,false);
  return nmFolder_(nmFolder_(top,'00_操作入口',false),NBR_20261222.ledger,true);
}
function nbrLog_(head,mode,rows) {
  if(!rows.length)return;
  const parent=nbrLedgerFolder_();
  const name='batch_'+new Date().toISOString().replace(/[:.]/g,'-')+'_'+Utilities.getUuid()+'.jsonl';
  const raw=rows.map(x=>JSON.stringify({head,mode,...x})).join('\n')+'\n';
  const f=nmPrivate_(Drive.Files.create({name,parents:[parent],mimeType:'text/plain'},Utilities.newBlob(raw,'text/plain',name),{fields:NBR_20261222.fields}),parent);
  nmCheck_(DriveApp.getFileById(f.id).getBlob().getDataAsString('UTF-8')===raw,'Baseline log verification failed');
}
function nbrClaim_(p,mode) {
  const l=LockService.getScriptLock(); if(!l.tryLock(1))return null;
  try {
    if(nbrStandby_(p))return null;
    const n=nbrNormal_(p,true);if(!n)return null;
    const old=JSON.parse(p.getProperty(NBR_20261222.lease)||'null');
    if(old&&old.until>Date.now())return null;
    const s=nbrState_(p);
    if(mode!=='pilot'&&(!s||s.phase==='done'||s.phase==='stopped'))return null;
    if(mode==='auto'&&s.pauseUntil>Date.now())return null;
    if(mode==='auto'){
      if(!s.budget||Date.now()-s.budget.from>=86400000)s.budget={from:Date.now(),used:0};
      if(s.budget.used+NBR_20261222.automaticMs>NBR_20261222.dailyMs)return null;
      s.budget.used+=NBR_20261222.automaticMs; nbrSave_(p,s);
    }
    const owner=Utilities.getUuid();
    p.setProperty(NBR_20261222.lease,JSON.stringify({owner,until:Date.now()+NBR_20261222.leaseMs}));
    return {s,owner,start:Date.now()};
  }finally{l.releaseLock();}
}
function nbrRelease_(p,c,mode) {
  const cur=JSON.parse(p.getProperty(NBR_20261222.lease)||'null');
  if(cur&&cur.owner===c.owner){
    if(mode==='auto'&&c.s&&c.s.budget){
      c.s.budget.used+=Math.max(0,Date.now()-c.start)-NBR_20261222.automaticMs;
      c.s.budget.used=Math.max(0,c.s.budget.used);nbrSave_(p,c.s);
    }
    p.deleteProperty(NBR_20261222.lease);
  }
}
function nbrWindow_(plan,current,offset,cap) {
  const out=[];let bytes=0;
  for(let i=offset;i<plan.length&&out.length<cap;i++){
    const orig=plan[i], live=current.get(orig.path);
    if(!live){out.push({orig,removed:true});continue;}
    if(live.size>NBR_20261222.maxSingle){out.push({orig,live,review:'large source exceeds bounded batch; manual verified transfer'});continue;}
    if(bytes+live.size>NBR_20261222.maxBytes&&out.length)break;
    out.push({orig,live});bytes+=live.size;
    if(bytes>=NBR_20261222.maxBytes)break;
  }
  return out;
}
function nbrRun_(mode) {
  const p=PropertiesService.getScriptProperties(),c=nbrClaim_(p,mode);
  if(!c){console.log('Baseline yielded to ordinary sync, lease or budget');return;}
  const s=c.s,deadline=c.start+(mode==='auto'?NBR_20261222.automaticMs:NBR_20261222.manualMs);
  let rows=[],head=null,plan=[],cursor=s?s.cursor:0,failed=null,ready=false;
  try{
    head=nbrHead_(p);if(!head)return;
    const root=nmRoot_({}), cache=new Map();
    let current;
    if(mode==='pilot'){
      plan=nbrSnapshot_(head).filter(x=>x.path.startsWith('小說/巨構世界（法月懷造物）/00_分類導航/')).sort(nbrSort_);
      nmCheck_(plan.length>0,'Pilot source subtree missing');
      current=new Map(plan.map(x=>[x.path,x]));
    }else{
      if(s.phase==='index'&&s.pin!==head){s.from=s.pin;s.pin=head;s.cursor=0;s.phase='delta';cursor=0;}
      if(s.phase==='index'){
        nbrIndex_(s,head);s.phase='done';s.finishedAt=new Date().toISOString();nbrSave_(p,s);
        console.log(JSON.stringify({phase:s.phase,counts:s.counts}));return;
      }
      const a=nbrPlan_(s,head);plan=a.plan;current=a.current;cursor=s.cursor;
      nmCheck_(cursor<=plan.length,'Invalid baseline cursor');
    }
    const win=nbrWindow_(plan,current,cursor,mode==='pilot'?NBR_20261222.pilotFiles:NBR_20261222.maxFiles);
    const required=win.filter(x=>x.live&&!x.review);
    let raw=[];
    if(required.length)raw=UrlFetchApp.fetchAll(required.map(x=>nbrRawRequest_(x.live,head)));
    nmCheck_(raw.length===required.length,'Incomplete raw batch response');
    const payloads=new Map(required.map((x,i)=>[x.live.path,nbrBytes_(x.live,raw[i])]));
    // Recheck main after all downloads, before *any* Drive create.
    if(nbrHead_(p)!==head)return;
    ready=true;
    for(const x of win){
      if(Date.now()>=deadline)break;
      const source=x.live||x.orig;
      try{
        let r=x.removed?{action:'removed',reason:'not in current main; no Drive deletion'}:
          x.review?{action:'review',reason:x.review}:
          nbrProcess_(root,source,payloads.get(source.path),head,cache,p,deadline);
        if(r.action==='defer')break;
        rows.push({path:source.path,sha:source.sha,size:source.size,...r});
      }catch(e){
        const msg=String(e.message||e).slice(0,180);
        if(/Ambiguous baseline folder|Check ownership|Missing or ambiguous folder/.test(msg))
          rows.push({path:source.path,sha:source.sha,size:source.size,action:'review',reason:msg});
        else {failed=msg;break;}
      }
    }
  }catch(e){failed=String(e.message||e).slice(0,180);}
  finally{
    try{
      if(mode==='pilot'){
        if(head&&rows.length)nbrLog_(head,mode,rows);
        console.log(JSON.stringify({phase:'pilot',results:rows.map(x=>({path:x.path,action:x.action,reason:x.reason})),error:failed}));
      }else if(s){
        if(failed && !nmQuota_({message:failed}) && !/Transient GitHub|transport|temporary|timeout/i.test(failed)){
          const pos=cursor+rows.length;
          if(s.blocked&&s.blocked.pos===pos&&s.blocked.pin===s.pin)s.blocked.attempts++;
          else s.blocked={pos,pin:s.pin,attempts:1,reason:failed};
          if(s.blocked.attempts>=3&&head&&plan[pos]){
            rows.push({path:plan[pos].path,sha:plan[pos].sha,size:plan[pos].size,action:'review',reason:'Repeated non-quota error: '+failed});
            delete s.blocked;
          }
        }else if(!failed)delete s.blocked;
        if(failed){s.pauseUntil=Date.now()+(nmQuota_({message:failed})?3600000:300000);}
        else delete s.pauseUntil;
        if(head&&rows.length){
          nbrLog_(head,mode,rows); // Evidence before durable cursor, safe replay if interrupted.
          for(const r of rows)s.counts[r.action]=(s.counts[r.action]||0)+1;
          s.cursor+=rows.length;
        }
        if(ready&&head&&!failed&&s.phase!=='index'&&s.phase!=='done'&&s.cursor===plan.length&&plan.length>=cursor){
          if(s.pin!==head){s.from=s.pin;s.pin=head;s.cursor=0;s.phase='delta';}
          else{s.phase='index';s.cursor=0;}
        }
        s.lastRun={at:new Date().toISOString(),head,processed:rows.length,error:failed};
        nbrSave_(p,s);
        console.log(JSON.stringify({phase:s.phase,pin:s.pin,cursor:s.cursor,counts:s.counts,lastRun:s.lastRun}));
      }
    }finally{nbrRelease_(p,c,mode);}
  }
}
function nbrTriggers_(){return ScriptApp.getProjectTriggers().filter(t=>t.getHandlerFunction()===NBR_20261222.handler);}
function nbrSchedule_(eventId){
  const p=PropertiesService.getScriptProperties(),s=nbrState_(p);
  // A successor one-shot is scheduled BEFORE running; an interrupted execution resumes.
  // Only this handler's timers are touched; never wait on the ordinary script lock.
  {
    const all=nbrTriggers_();
    if(nbrStandby_(p)||!s||s.phase==='done'||s.phase==='stopped'){all.forEach(t=>ScriptApp.deleteTrigger(t));return;}
    const future=all.filter(t=>t.getUniqueId()!==eventId);
    if(future.length>1)future.slice(1).forEach(t=>ScriptApp.deleteTrigger(t));
    if(!future.length){
      const n=JSON.parse(p.getProperty(NMIR.prop)||'{}');
      const age=Date.now()-Date.parse(n.lastRun&&n.lastRun.at||'');
      let delay=Number.isFinite(age)?Math.max(60000,350000-age):120000;
      if(s.pauseUntil>Date.now())delay=Math.max(delay,s.pauseUntil-Date.now());
      if(s.budget&&Date.now()-s.budget.from<86400000&&s.budget.used+NBR_20261222.automaticMs>NBR_20261222.dailyMs)
        delay=Math.max(delay,s.budget.from+86400000-Date.now()+60000);
      ScriptApp.newTrigger(NBR_20261222.handler).timeBased().after(delay).create();
    }
    all.filter(t=>eventId&&t.getUniqueId()===eventId).forEach(t=>ScriptApp.deleteTrigger(t));
  }
}
function novelBatchRepairPilot(){nbrRun_('pilot');}
function novelBatchRepairStart(){
  const p=PropertiesService.getScriptProperties(),old=nbrState_(p);
  nmCheck_(!nbrStandby_(p),'Baseline on standby; coordinated release required');
  if(!old){
    const head=nbrHead_(p);nmCheck_(head,'Ordinary sync has priority; retry after its next run');
    nbrSave_(p,{phase:'full',pin:head,cursor:0,counts:{},startedAt:new Date().toISOString()});
  }else nmCheck_(old.phase!=='done'&&old.phase!=='stopped','Baseline already finished or stopped; no implicit reset');
  nbrSchedule_(null);
  console.log(JSON.stringify({state:nbrState_(p),timers:nbrTriggers_().length}));
}
function novelBatchRepairTick(e){nbrSchedule_(e&&e.triggerUid);nbrRun_('auto');const s=nbrState_(PropertiesService.getScriptProperties());if(s&&s.phase==='done')nbrSchedule_(null);}
function novelBatchRepairContinue(){nbrRun_('manual');const s=nbrState_(PropertiesService.getScriptProperties());if(s&&s.phase==='done')nbrSchedule_(null);}
function novelBatchRepairStatus(){
  const p=PropertiesService.getScriptProperties();
  console.log(JSON.stringify({baseline:nbrState_(p),standby:nbrStandby_(p),batchTimers:nbrTriggers_().length,
    ordinaryTimers:ScriptApp.getProjectTriggers().filter(t=>t.getHandlerFunction()===NMIR.job).length}));
}
// Pause only the temporary low-speed baseline, preserving the exact cursor/budget.
function novelBatchRepairStandby(){
  const p=PropertiesService.getScriptProperties(),lock=LockService.getScriptLock();
  nmCheck_(lock.tryLock(1000),'Busy; retry standby');
  try{
    const lease=JSON.parse(p.getProperty(NBR_20261222.lease)||'null');
    nmCheck_(!lease||lease.until<=Date.now(),'Batch running; wait for lease to finish');
    if(!nbrStandby_(p))p.setProperty(NBR_20261222.standby,JSON.stringify({since:new Date().toISOString(),reason:'fast-primary'}));
    nbrTriggers_().forEach(t=>ScriptApp.deleteTrigger(t));
  }finally{lock.releaseLock();}
  novelBatchRepairStatus();
}
// Operator-only fallback: first disable external task and verify no running iteration;
// transfer the private owner file to slow. A fast or unknown owner always blocks resume.
function novelBatchRepairResumeStandby(){
  const p=PropertiesService.getScriptProperties();
  nmCheck_(nbrBatchOwner_()==='slow','Fast/unknown owner; refuse low-speed resume');
  const lock=LockService.getScriptLock();nmCheck_(lock.tryLock(1000),'Busy; retry resume');
  try{
    const s=nbrState_(p),lease=JSON.parse(p.getProperty(NBR_20261222.lease)||'null');
    nmCheck_(s&&s.phase!=='done'&&s.phase!=='stopped','No resumable baseline');
    nmCheck_(!lease||lease.until<=Date.now(),'Batch running; refuse resume');
    p.deleteProperty(NBR_20261222.standby);
  }finally{lock.releaseLock();}
  nbrSchedule_(null);
  novelBatchRepairStatus();
}
function novelBatchRepairStop(){
  const p=PropertiesService.getScriptProperties();
  const lock=LockService.getScriptLock();nmCheck_(lock.tryLock(1000),'Busy, retry stop');
  try{
    const s=nbrState_(p),lease=JSON.parse(p.getProperty(NBR_20261222.lease)||'null');
    nmCheck_(!lease||lease.until<=Date.now(),'Batch running; stop after current short execution');
    if(s){s.phase='stopped';nbrSave_(p,s);}
    nbrTriggers_().forEach(t=>ScriptApp.deleteTrigger(t));
  }finally{lock.releaseLock();}
}
function nbrIndex_(s,head){
  const root=nmRoot_({}), parent=nbrLedgerFolder_();
  const name='00_全庫批次補漏閱讀入口_'+head.slice(0,10),fs=nmList_(nmQuote_(parent)+' in parents and name = '+nmQuote_(name));
  nmCheck_(fs.length<=1,'Ambiguous batch reading index');
  let f=fs[0];
  if(f){
    nmPrivate_(f,parent);
    nmCheck_(f.mimeType===NMIR.doc&&(f.appProperties||{}).novelBaselineIndex===head,'Independent reading index; review');
  }
  const lines=[{t:'全庫批次補漏閱讀入口'},{t:'來源與版本：'+head+'。原件按正式工作區分類；歷史、候選與私人設定不得升格。'},
    {t:'來源核對結果：'+JSON.stringify(s.counts)+'。需判讀項目詳見同資料夾中的私人回執；不能據此宣告雙向或不同版本已合併。'},
    {t:'正式小說工作區',u:'https://drive.google.com/drive/folders/'+root}];
  const works=nmList_(nmQuote_(root)+' in parents').filter(x=>x.mimeType===NMIR.dir).sort((a,b)=>a.name.localeCompare(b.name));
  for(const work of works){
    nmPrivate_(work,root);
    lines.push({t:work.name,u:'https://drive.google.com/drive/folders/'+work.id});
    const kids=nmList_(nmQuote_(work.id)+' in parents').sort((a,b)=>a.name.localeCompare(b.name));
    for(const k of kids.filter(k=>k.mimeType===NMIR.dir||/^00|README|閱讀入口|交接/.test(k.name))){
      try{nmPrivate_(k,work.id);}catch(e){continue;}
      lines.push({t:'  '+k.name,u:k.mimeType===NMIR.dir?'https://drive.google.com/drive/folders/'+k.id:
        k.mimeType===NMIR.doc?'https://docs.google.com/document/d/'+k.id+'/edit':'https://drive.google.com/file/d/'+k.id+'/view'});
    }
  }
  lines.push({t:'閱讀入口結束'});
  if(!f)f=nmPrivate_(Drive.Files.create({name,parents:[parent],mimeType:NMIR.doc,
    appProperties:{novelBaselineIndex:head}},null,{fields:NBR_20261222.fields}),parent);
  let text='',styles=[];
  for(const x of lines){const start=text.length+1;text+=x.t+'\n';if(x.u)styles.push({updateTextStyle:{
    range:{startIndex:start,endIndex:start+x.t.length},textStyle:{link:{url:x.u}},fields:'link'}});}
  const d=nmRead_(f.id,true);nmCheck_(d&&d.rev,'Index shell not readable');
  if(d.text===''){
    for(const r of styles)r.updateTextStyle.range.tabId=d.tabId||undefined;
    const req=[{insertText:{location:{tabId:d.tabId||undefined,index:1},text}},...styles];
    nmDocs_(f.id,{writeControl:{requiredRevisionId:d.rev},requests:req});
  }else nmCheck_(nbrNorm_(d.text)===nbrNorm_(text),'Independently edited or stale index; preserve and review');
  const after=nmRead_(f.id,true);
  nmCheck_(after&&nbrNorm_(after.text)===nbrNorm_(text),'Reading index text readback mismatch');
  // Read raw Docs structure to verify hyperlinks, not just visible text.
  const doc=nmDocs_(f.id),body=doc.tabs[0].documentTab.body.content;
  const links=body.flatMap(x=>x.paragraph?x.paragraph.elements:[]).map(x=>x.textRun&&x.textRun.textStyle&&x.textRun.textStyle.link&&x.textRun.textStyle.link.url).filter(Boolean);
  nmCheck_(lines.filter(x=>x.u).every(x=>links.includes(x.u)),'Reading index link readback mismatch');
}
