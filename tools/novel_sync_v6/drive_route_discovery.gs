/* B02: pure private-source discovery. Consume a verified complete inventory and
 * an explicitly authorized source policy, never infer authorization from a name.
 * Produce compatible sealed-refresh proposals; no provider writes or publication.
 */
function v6DiscoverPrivateRouteAdditions02(S,core,snapshot,routes,policy,excluded){
 const F="application/vnd.google-apps.folder",DOC="application/vnd.google-apps.document",L=snapshot?.ledger,B=snapshot?.binding,O=snapshot?.observed,id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,160}$/.test(x),safe=x=>typeof x==="string"&&x.length>0&&x.length<=255&&!/[\/\\\x00-\x1f\x7f]/.test(x)&&!x.startsWith(".")&&!/credential|password|secret|api[_ -]?key|oauth|私密|憑證|密鑰|帳密/i.test(x),same=(a,b)=>S.canonical(a)===S.canonical(b),overlap=(a,b)=>a===b||a.startsWith(b+"/")||b.startsWith(a+"/");
 const reserved=x=>!safe(x)||/^(?:\d{2}[_ .-]|(?:archive|backup|drafts?|history|maintenance|control|system|tools|temp|tmp|備份|歷史|封存|維護|控制|暫存|待審|回收|測試)(?:$|[_ .-]))/i.test(x)||/閱讀分卷|衍生閱讀|核驗清冊|同步維護/.test(x);
 if(!L||L.phase!=="LIVE"||L.complete!==true||L.rosterRefreshRequired||L.scope!=="user"||O?.inventoryRevision!==L.revision||O?.epoch!==L.epoch||!(O.sharedRosterEmpty===true||v6PrivateUserObservation63(O))||!id(B?.rootId)||!id(B?.mirrorId)||!policy||policy.schema!==1||policy.authority!=="PRIVATE_SOURCE_DISCOVERY"||policy.ownerApproved!==true||policy.rootId!==B.rootId||!Array.isArray(policy.workspaces)||policy.workspaces.length>100||!Array.isArray(excluded))throw Error("V6_B02_POLICY_OR_INVENTORY");
 v6ValidateDiscoveryPolicy02(policy,B.rootId,true);
 core.validate(routes);
 const rows=L.rows,denied=new Set([...excluded,B.mirrorId]),keys=new Set(),reviews=Object.create(null),candidates=[],hold=k=>{reviews[k]=(reviews[k]||0)+1;},good=r=>r&&r.epoch===L.epoch&&!['UNAVAILABLE_KEEP_HISTORY','NOT_OBSERVED_IN_SCOPE_KEEP_HISTORY'].includes(r.status)&&r.originMeta?.ownedByMe===true&&r.originMeta?.shared===false&&r.originMeta?.trashed===false&&!r.driveId&&!core.managedArtifact(r,snapshot.artifactView)&&!Object.keys(r.originMeta?.tags||{}).some(k=>/^novelV[56]/.test(k));
 for(const [k,r] of Object.entries(rows))if(!r||r.id!==k)throw Error("V6_B02_LEDGER_ID");
 function ancestry(k){const seen=new Set();while(k!==B.rootId){const r=rows[k];if(!id(k)||seen.has(k)||seen.size>=32||denied.has(k)||!good(r)||r.mime!==F||!safe(r.name)||r.parents?.length!==1)return null;seen.add(k);k=r.parents[0];}return seen;}
 const meta=k=>{const r=rows[k];return r&&good(r)?{id:k,parents:r.parents,mimeType:r.mime,trashed:false}:null;};
 const children=new Map();for(const r of Object.values(rows))if(r.mime===F&&r.parents?.length===1){const a=children.get(r.parents[0])||[];a.push(r);children.set(r.parents[0],a);}
 function add(r,project,projectId,lineId,namespace,exactNative=false){
  const chain=ancestry(exactNative?r.parents[0]:r.id);
  if(!chain||reserved(project)||!safe(namespace)||!id(projectId)||!id(lineId)){hold("SOURCE_OR_PROJECT_REVIEW");return;}
  const rule={key:"auto02_"+r.id,kind:exactNative?"file":"folder",sourceId:r.id,parentId:r.parents[0],sourceName:r.name,destination:["小說",project,"Drive來源保全_非正史",namespace,...(exactNative?[r.name+".txt"]:[])].join("/"),layout:"plain",format:exactNative?"native_text":"auto",reviewed:true,projectId,lineId,edition:"unselected",...(exactNative?{}:{descendants:"preserve"}),discoveryAnchor:[...chain].map(id=>({id,name:rows[id].name,parentId:rows[id].parents[0]}))};
  if(exactNative)rule.destination=v6PrivateNativeSourcePath02(rule.destination,r.id);
  core.validate({schema:1,revision:routes.revision,rules:[rule]});
  const prior=routes.rules.find(x=>x.sourceId===r.id||x.key===rule.key);
  if(prior){if(!same(prior,rule))hold("EXISTING_ROUTE_CHANGED");return;}
  if(routes.rules.some(x=>overlap(x.destination,rule.destination))||!v6PrivateRefreshDisjoint57(routes.rules,[rule],B.rootId,meta)){hold("EXISTING_ROUTE_OVERLAP");return;}
  candidates.push(rule);
 }
 for(const w of policy.workspaces){
  if(!w||!id(w.id)||keys.has(w.id)||!id(w.parentId)||!safe(w.name)||!['workspace','project_container','native_file'].includes(w.kind)||!id(w.lineId))throw Error("V6_B02_WORKSPACE_POLICY");keys.add(w.id);
  if(w.kind!=='project_container'&&(!safe(w.project)||!id(w.projectId)||!safe(w.namespace)))throw Error("V6_B02_WORKSPACE_MAPPING");
  const r=rows[w.id],exact=w.kind==='native_file';if(!r||r.name!==w.name||r.parents?.length!==1||r.parents[0]!==w.parentId||!(exact?r.mime===DOC&&good(r)&&!denied.has(r.id)&&!v6DiscoveryDerivedName02(r.name)&&ancestry(r.parents[0]):ancestry(w.id))){hold("WORKSPACE_ANCHOR_REVIEW");continue;}
  if(exact){add(r,w.project,w.projectId,w.lineId,w.namespace,true);continue;}
  if(w.kind==='workspace'){add(r,w.project,w.projectId,w.lineId,w.namespace);continue;}
  const kids=children.get(w.id)||[],counts=new Map();for(const c of kids)counts.set(c.name,(counts.get(c.name)||0)+1);
  for(const c of kids){if(counts.get(c.name)!==1){hold("DUPLICATE_PROJECT_NAME");continue;}add(c,c.name,"p_"+c.id,w.lineId,"原件");}
 }
 const accepted=candidates.filter((a,i)=>{if(candidates.some((b,j)=>j!==i&&(a.sourceId===b.sourceId||overlap(a.destination,b.destination)||!v6PrivateRefreshDisjoint57([a],[b],B.rootId,meta)))){hold("DISCOVERY_COLLISION");return false;}return true;}).sort((a,b)=>a.key<b.key?-1:a.key>b.key?1:0);
 return {status:accepted.length?"PRIVATE_ROUTE_PROPOSALS":"NO_NEW_PRIVATE_ROUTES",authority:"PRIVATE_PROPOSAL_ONLY",inventoryRevision:L.revision,additions:accepted.slice(0,20),remaining:Math.max(0,accepted.length-20),reviews,publicWritesAuthorized:false,canonSelected:false};
}
function v6DiscoverPrivateRouteUpdate02(S,core,snapshot,routes,jobs,active,policy,excluded){
 const d=v6DiscoverPrivateRouteAdditions02(S,core,snapshot,routes,policy,excluded);if(!d.additions.length)return {...d,request:null,plan:null};
 const request={schema:1,ownerApproved:true,expectedRouteRevision:routes.revision,expectedRouteDigest:active.route.digest,expectedJobsDigest:active.jobs.digest,additions:d.additions};
 return {...d,request,plan:v6PrivateRefreshPlan57(S,core,routes,jobs,request,active)};
}
function testV6DriveRouteDiscovery02(S){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n);},fail=f=>{try{f();return false;}catch(e){return true;}},core=createRuleCore(),format=createV6FormatPolicy(),D='a'.repeat(64),J='b'.repeat(64),F='application/vnd.google-apps.folder',DOC='application/vnd.google-apps.document',row=(id,name,parent,mime=F)=>({id,name,mime,version:'1',parents:[parent],epoch:'e',originMeta:{ownedByMe:true,shared:false,trashed:false,tags:{},size:'5'}});
 const rows={lib:row('lib','Library','root'),work:row('work','晴眠蜜庭_最新完整專案','lib'),sub:row('sub','01_章節','work'),doc:row('doc','第一章','sub',DOC),pic:row('pic','角色.png','sub','image/png'),container:row('container','新作品創作區','root'),newp:row('newp','新小說','container'),newsub:row('newsub','設定','newp'),text:row('text','設定.md','newsub','text/markdown'),mirror:row('mirror','mirror','root'),unknown:row('unknown','其他私人資料','root'),u:row('u','private.txt','unknown','text/plain')};
 const snapshot={ledger:{scope:'user',phase:'LIVE',complete:true,epoch:'e',revision:1,rows},binding:{rootId:'root',mirrorId:'mirror',anchor:[{id:'mirror',name:'mirror'}]},observed:{inventoryRevision:1,epoch:'e',sharedRosterEmpty:true},artifactView:null};
 const routes={schema:1,revision:2,rules:[]},jobs={schema:1,ownerApproved:true,revision:2,digest:J,jobs:[],autoDrive:[],autoNative:[]},active={rootId:'root',route:{digest:D},jobs:{digest:J},routeSeal:{revision:2}},policy={schema:1,authority:'PRIVATE_SOURCE_DISCOVERY',ownerApproved:true,rootId:'root',workspaces:[{id:'work',parentId:'lib',name:rows.work.name,kind:'workspace',project:'劍與魔法酒館（暫名）',projectId:'tavern',lineId:'drive_noncanon',namespace:'最新完整專案'},{id:'container',parentId:'root',name:rows.container.name,kind:'project_container',lineId:'drive_noncanon'}]};
 const run=(snap=snapshot,p=policy,r=routes,ex=[])=>v6DiscoverPrivateRouteAdditions02(S,core,snap,r,p,ex),change=(key,patch)=>({...snapshot,ledger:{...snapshot.ledger,rows:{...rows,[key]:{...rows[key],...patch}}}}),d=v6DiscoverPrivateRouteUpdate02(S,core,snapshot,routes,jobs,active,policy,[]);
 ok('B02 actual refresh planner accepts two independent private workspace rules',d.additions.length===2&&d.plan.routes.revision===3&&d.plan.jobs.autoDrive.length===2&&d.plan.jobs.autoNative.length===2&&!d.publicWritesAuthorized&&!d.canonSelected);
 const plan=v6AutomaticDriveJobs(core,format,snapshot,d.plan.routes,d.plan.jobs.autoDrive,[]).jobs;
 ok('B02 existing project nested document and image scheduled with correct project',plan.filter(j=>j.sourceId==='doc').length===2&&plan.some(j=>j.sourceId==='pic'&&j.autoPath==='小說/劍與魔法酒館（暫名）/Drive來源保全_非正史/最新完整專案/01_章節/角色.png'));
 ok('B02 new project nested setting scheduled, unrelated data not scheduled',plan.some(j=>j.sourceId==='text'&&j.autoPath==='小說/新小說/Drive來源保全_非正史/原件/設定/設定.md')&&!plan.some(j=>j.sourceId==='u')&&plan.every(j=>!j.publicPlacementRequested));
 const added={...snapshot,ledger:{...snapshot.ledger,rows:{...rows,newdoc:row('newdoc','第二章','sub',DOC)}}};
 ok('B02 new document after route install needs no new rule',v6AutomaticDriveJobs(core,format,added,d.plan.routes,d.plan.jobs.autoDrive,[]).jobs.filter(j=>j.sourceId==='newdoc').length===2&&run(added,policy,d.plan.routes).additions.length===0);
 ok('B02 shared, moved, tagged and excluded anchors held',[change('lib',{originMeta:{...rows.lib.originMeta,shared:true}}),change('work',{parents:['root']}),change('work',{originMeta:{...rows.work.originMeta,tags:{novelV6Derived:'COPY'}}})].every(x=>run(x).additions.length===1)&&run(snapshot,policy,routes,['lib']).additions.length===1);
 ok('B02 incomplete inventory and unsigned policy rejected',fail(()=>run({...snapshot,ledger:{...snapshot.ledger,complete:false}}))&&fail(()=>run(snapshot,{...policy,ownerApproved:false})));
 const dup={...snapshot,ledger:{...snapshot.ledger,rows:{...rows,dup:row('dup','新小說','container')}}};
 ok('B02 duplicate project names never arbitrarily selected',run(dup).additions.length===1&&run(dup).reviews.DUPLICATE_PROJECT_NAME===2);
 const renamed=change('newp',{name:'改名'});ok('B02 existing folder rename not silently redirected',run(renamed,policy,d.plan.routes).reviews.EXISTING_ROUTE_CHANGED===1);
 ok('B02 explicit existing routes cannot be swallowed',run(snapshot,policy,{...routes,rules:[{key:'prior',kind:'file',sourceId:'doc',parentId:'sub',sourceName:'第一章',destination:'小說/P/a.txt',layout:'plain',format:'native_text',reviewed:true,projectId:'p',lineId:'l',edition:'unselected'}]}).additions.length===1);
 const current=(snap=snapshot,rt=d.plan.routes,pol=d.plan.jobs.autoDrive)=>v6AutomaticDriveJobs(core,format,snap,rt,pol,[]),has=(x,id)=>x.jobs.some(j=>j.sourceId===id);
 ok('B02 post-install ancestor rename, move and share halt scheduling', [change('lib',{name:'renamed'}),change('lib',{parents:['other']}),change('lib',{originMeta:{...rows.lib.originMeta,shared:true}})].every(s=>!has(current(s),'doc')));
 ok('B02 post-install container rename cannot redirect new project',!has(current(change('container',{name:'other'})),'text'));
 ok('B02 derived child, managed child and shared descendant held', [change('sub',{name:'05_Gemini_最新版閱讀分卷'}),change('sub',{originMeta:{...rows.sub.originMeta,tags:{novelV6Derived:'COPY'}}}),change('sub',{originMeta:{...rows.sub.originMeta,shared:true}})].every(s=>!has(current(s),'doc')&&!has(current(s),'pic')));
 const rule=d.plan.routes.rules.find(r=>r.sourceId==='work');
 ok('B02 live metadata representation accepts only exact verified lineage',v6DiscoveredRouteCurrent02(core,rule,'root',Object.fromEntries(Object.entries(rows).filter(([k,v])=>v.mime===F).map(([k,v])=>[k,{...v,...v.originMeta,originMeta:undefined,appProperties:{}}])),{...rows.doc,...rows.doc.originMeta,originMeta:undefined,appProperties:{}}));
 ok('B02 missing or forged anchor denied',!v6DiscoveryAnchorValid02({...rule,discoveryAnchor:undefined},'root')&&!v6DiscoveryAnchorValid02({...rule,discoveryAnchor:rule.discoveryAnchor.slice(0,1)},'root')&&!v6DiscoveryAnchorValid02({...rule,key:'ordinary'},'root'));
 ok('B02 discovered route may not request public placement',!has(current(snapshot,d.plan.routes,d.plan.jobs.autoDrive.map(x=>({...x,publicPlacementRequested:true}))),'doc'));
 ok('B02 native discovery uses the same installed lineage guard',!v6NativeDiscover(core,format,d.plan.jobs,change('lib',{name:'renamed'}),d.plan.routes,[]).some(x=>x.sourceId==='doc'));
 ok('B02 invalid discovered anchor rejected by sealed refresh planner',fail(()=>v6PrivateRefreshPlan57(S,core,routes,jobs,{...d.request,additions:d.request.additions.map(x=>({...x,discoveryAnchor:undefined}))},active)));
 const docRow=row('separateDoc','原著精讀總帳','outside',DOC),separateRows={...rows,outside:row('outside','原著工作區','lib'),separateDoc:docRow,sibling:row('sibling','其他不相干資料','outside',DOC),rootDoc:row('rootDoc','根目錄設定','root',DOC)},separateSnapshot={...snapshot,ledger:{...snapshot.ledger,rows:separateRows}},exactPolicy={...policy,workspaces:[...policy.workspaces,{id:'separateDoc',parentId:'outside',name:docRow.name,kind:'native_file',project:'作品甲',projectId:'p1',lineId:'private_line',namespace:'原著參考'},{id:'rootDoc',parentId:'root',name:'根目錄設定',kind:'native_file',project:'作品甲',projectId:'p1',lineId:'private_line',namespace:'設定'}]},exactPlan=v6DiscoverPrivateRouteUpdate02(S,core,separateSnapshot,routes,jobs,active,exactPolicy,[]),exactJobs=s=>v6AutomaticDriveJobs(core,format,s,exactPlan.plan.routes,exactPlan.plan.jobs.autoDrive,[]).jobs,exactRule=exactPlan.additions.find(x=>x.sourceId==='separateDoc');
 ok('B02 exact native file can be migrated without granting all siblings',exactPlan.additions.length===4&&exactRule.kind==='file'&&exactRule.format==='native_text'&&exactRule.discoveryAnchor.length===2&&exactJobs(separateSnapshot).filter(x=>x.sourceId==='separateDoc').length===2&&!exactJobs(separateSnapshot).some(x=>x.sourceId==='sibling'));
 ok('B02 root-level exact native source accepted with empty ancestor chain',exactPlan.additions.find(x=>x.sourceId==='rootDoc').discoveryAnchor.length===0&&exactJobs(separateSnapshot).filter(x=>x.sourceId==='rootDoc').length===2);
 const changeExact=(k,x)=>({...separateSnapshot,ledger:{...separateSnapshot.ledger,rows:{...separateRows,[k]:{...separateRows[k],...x}}}}),absent=x=>!exactJobs(x).some(j=>j.sourceId==='separateDoc');
 ok('B02 exact source moves, name changes, sharing, type changes and ancestor changes denied',[changeExact('separateDoc',{parents:['root']}),changeExact('separateDoc',{name:'other'}),changeExact('separateDoc',{originMeta:{...docRow.originMeta,shared:true}}),changeExact('separateDoc',{mime:'text/plain'}),changeExact('outside',{name:'other'}),changeExact('outside',{originMeta:{...separateRows.outside.originMeta,shared:true}})].every(absent));
 ok('B02 exact source must have exact identity, native type and its complete ancestor chain',!v6DiscoveryAnchorValid02({...exactRule,discoveryAnchor:[]},'root')&&!v6DiscoveryAnchorValid02({...exactRule,destination:exactRule.destination.replace('原著精讀總帳','other')},'root')&&!v6DiscoveryAnchorValid02({...exactRule,format:'raw'},'root'));
 ok('B02 exact native evidence job and no public grants',v6NativeDiscover(core,format,exactPlan.plan.jobs,separateSnapshot,exactPlan.plan.routes,[]).some(x=>x.sourceId==='separateDoc')&&exactPlan.plan.jobs.autoDrive.every(x=>x.publicPlacementRequested===false));
 ok('B02 existing exact route not duplicated',v6DiscoverPrivateRouteAdditions02(S,core,separateSnapshot,exactPlan.plan.routes,exactPolicy,[]).additions.length===0);
 ok('B02 shared or wrong-type exact file never creates a new route',v6DiscoverPrivateRouteAdditions02(S,core,changeExact('separateDoc',{originMeta:{...docRow.originMeta,shared:true}}),routes,exactPolicy,[]).additions.length===3&&v6DiscoverPrivateRouteAdditions02(S,core,changeExact('separateDoc',{mime:'text/plain'}),routes,exactPolicy,[]).additions.length===3);

 return out;
}

/* B02 scheduled channel: explicit immutable policy binding, one durable request
 * at a time. Never create a route from names alone or replace a pending request
 * when the inventory changes. The existing sealed-control transaction owns all
 * control file allocation, byte readback and the active pointer commit. */
const V6_DISCOVERY_POLICY_NAME_02="NOVEL_V6_PRIVATE_DISCOVERY_POLICY.json",V6_DISCOVERY_PROPOSAL_KEY_02="NOVEL_V6_DISCOVERY_PROPOSAL_02";
function v6DiscoveryBindingValid02(b){
 return !!(b&&Object.keys(b).sort().join(",")==="bytes,digest,fileId,folderId,ownerApproved,schema"&&b.schema===1&&b.ownerApproved===true&&v6SharedFileId(b.fileId)&&v6SharedFileId(b.folderId)&&b.fileId!==b.folderId&&/^[a-f0-9]{64}$/.test(b.digest||"")&&Number.isSafeInteger(b.bytes)&&b.bytes>=2&&b.bytes<=65536);
}
function v6AutoRouteCarrier02(S,env,active,routes,jobs,binding,policy,version){
 const out=(status,carrier=null)=>({status,carrier}),same=(a,b)=>S.canonical(a)===S.canonical(b),requestFor=addition=>({schema:1,ownerApproved:true,expectedRouteRevision:routes.revision,expectedRouteDigest:active.route.digest,expectedJobsDigest:active.jobs.digest,additions:[addition]});
 if(!v6DiscoveryBindingValid02(binding)||binding.folderId!==active.route.folderId||!/^\d{1,40}$/.test(version||"")||!policy||policy.ownerApproved!==true||policy.schema!==1||policy.authority!=="PRIVATE_SOURCE_DISCOVERY"||policy.rootId!==active.rootId||!env.current())throw Error("V6_B02_POLICY_BINDING");
 // A previous manually approved channel must not be silently displaced. The
 // operator may migrate it explicitly in a subsequent reviewed release.
 if(active.refresh&&active.refresh.carrierId!==binding.fileId)return out("PRIVATE_DISCOVERY_CHANNEL_REVIEW");
 const pending=env.proposal(),refresh=env.refreshPending(),committed=refresh&&refresh.targetRevision===active.routeSeal.revision&&refresh.carrierDigest===active.refresh?.carrierDigest;
 if(pending!==null){
  if(!pending||pending.schema!==1||pending.policyDigest!==binding.digest||pending.policyId!==binding.fileId||pending.version!==version||!pending.request||pending.request.additions?.length!==1||pending.digest!==env.digest(S.canonical([binding.digest,version,pending.request]))||env.byteLength(JSON.stringify(pending))>8000)throw Error("V6_B02_PROPOSAL_PIN");
  if(active.refresh?.carrierId===binding.fileId&&active.refresh.carrierDigest===pending.digest){
   if(!committed||!env.current())throw Error("V6_B02_PROPOSAL_RECEIPT");
   env.save(null);if(env.proposal()!==null)throw Error("V6_B02_PROPOSAL_READBACK");return out("PRIVATE_DISCOVERY_PREVIOUS_APPLIED");
  }
  if(refresh&&!committed&&refresh.carrierDigest!==pending.digest)throw Error("V6_B02_REFRESH_CHANNEL_BUSY");
  v6PrivateRefreshPlan57(S,createRuleCore(),routes,jobs,pending.request,active);
  return out("PRIVATE_DISCOVERY_PROPOSAL_RESUMED",{id:binding.fileId,version,digest:pending.digest,request:pending.request});
 }
 if(refresh&&!committed)return out("PRIVATE_DISCOVERY_CHANNEL_REVIEW");
 const d=v6DiscoverPrivateRouteAdditions02(S,createRuleCore(),env.snapshot(),routes,policy,env.excluded());
 if(!d.additions.length)return out(Object.keys(d.reviews).length?"PRIVATE_DISCOVERY_SOURCE_REVIEW":"NO_NEW_PRIVATE_ROUTES");
 const request=requestFor(d.additions[0]);v6PrivateRefreshPlan57(S,createRuleCore(),routes,jobs,request,active);
 const p={schema:1,policyId:binding.fileId,policyDigest:binding.digest,version,request,digest:env.digest(S.canonical([binding.digest,version,request]))};
 if(env.byteLength(JSON.stringify(p))>8000)return out("PRIVATE_DISCOVERY_PROPOSAL_SIZE_REVIEW");
 if(!env.current()||env.proposal()!==null||!same(env.refreshPending(),refresh))throw Error("V6_B02_PROPOSAL_CHANGED");
 env.save(p);if(!same(env.proposal(),p))throw Error("V6_B02_PROPOSAL_READBACK");
 return out("PRIVATE_DISCOVERY_PROPOSAL_PINNED",{id:binding.fileId,version,digest:p.digest,request});
}
function testV6ScheduledDiscovery02(S){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n);},fail=f=>{try{f();return false;}catch(e){return true;}},same=(a,b)=>S.canonical(a)===S.canonical(b),D='a'.repeat(64),J='b'.repeat(64),F='application/vnd.google-apps.folder',row=(id,name,parent)=>({id,name,mime:F,version:'1',parents:[parent],epoch:'e',originMeta:{ownedByMe:true,shared:false,trashed:false,tags:{}}}),digest=s=>{let h=2166136261;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619);return(h>>>0).toString(16).padStart(8,'0').repeat(8);},byteLength=s=>unescape(encodeURIComponent(s)).length;
 const rows={container:row('container','創作專案','root'),p1:row('p1','作品甲','container'),p2:row('p2','作品乙','container'),mirror:row('mirror','mirror','root')},snapshot={ledger:{scope:'user',phase:'LIVE',complete:true,epoch:'e',revision:1,rows},binding:{rootId:'root',mirrorId:'mirror'},observed:{inventoryRevision:1,epoch:'e',sharedRosterEmpty:true},artifactView:null};
 const binding={schema:1,fileId:'policyfile',folderId:'controls',digest:'c'.repeat(64),bytes:200,ownerApproved:true},policy={schema:1,authority:'PRIVATE_SOURCE_DISCOVERY',ownerApproved:true,rootId:'root',workspaces:[{id:'container',parentId:'root',name:'創作專案',kind:'project_container',lineId:'private_line'}]},active={schema:1,writerId:'writer',rootId:'root',setupPin:D,parentFolderId:'base',route:{folderId:'controls',fileId:'r2',digest:D},jobs:{folderId:'controls',fileId:'j2',digest:J},routeSeal:{revision:2},publicWritesAuthorized:false},routes={schema:1,revision:2,rules:[]},jobs={schema:1,ownerApproved:true,revision:2,digest:J,jobs:[],autoDrive:[],autoNative:[]};
 function fixture(){const f={a:active,r:routes,j:jobs,p:null,q:null,s:snapshot,live:true,files:new Map(),alloc:0,created:0,commits:0,reads:0,source:true,lost:false};
 const env={current:()=>f.live,proposal:()=>f.p,refreshPending:()=>f.q,save:v=>{f.p=JSON.parse(JSON.stringify(v));},digest,byteLength,snapshot:()=>{f.reads++;return f.s;},excluded:()=>[]};
 const stepEnv={current:env.current,active:()=>f.a,pending:()=>f.q,save:v=>{f.q=JSON.parse(JSON.stringify(v));},commit:v=>{f.a=JSON.parse(JSON.stringify(v));f.commits++;},digest,byteLength,sources:()=>f.source,allocate:()=>{f.alloc++;return ['r'+(f.alloc+2),'j'+(f.alloc+2)];},exists:id=>f.files.has(id),verify:o=>same(o,f.files.get(o.id)),create:o=>{f.files.set(o.id,o);f.created++;if(f.lost)throw Error('lost response');}};
 f.propose=(b=binding,p=policy,v='1')=>v6AutoRouteCarrier02(S,env,f.a,f.r,f.j,b,p,v);
 f.tick=()=>{const d=f.propose();if(!d.carrier)return d.status;const r=v6PrivateRefreshStep57(S,stepEnv,f.a,d.carrier,f.r,f.j);if(r.status==='PRIVATE_ROUTE_UPDATE_APPLIED'){f.r=JSON.parse(f.files.get(f.a.route.fileId).body);f.j={...JSON.parse(f.files.get(f.a.jobs.fileId).body),digest:f.a.jobs.digest};}return r.status;};return f;}
 let f=fixture(),p=f.propose();ok('B02 scheduled immutable binding rejects unsigned and unknown grants',!v6DiscoveryBindingValid02({...binding,ownerApproved:false})&&!v6DiscoveryBindingValid02({...binding,publicPlacement:true})&&fail(()=>fixture().propose(binding,{...policy,ownerApproved:false})));
 ok('B02 one request pinned to current route and jobs before any writes',p.status==='PRIVATE_DISCOVERY_PROPOSAL_PINNED'&&p.carrier.request.additions.length===1&&f.created===0&&f.p.digest===p.carrier.digest);
 f.s={...snapshot,ledger:{...snapshot.ledger,complete:false}};ok('B02 resume pinned request without recomputing a changed inventory',same(f.propose().carrier,p.carrier)&&f.reads===1);
 ok('B02 changed policy version or digest blocks pending replay',fail(()=>f.propose(binding,policy,'2'))&&fail(()=>f.propose({...binding,digest:D})));
 ok('B02 actual sealed step durably creates two controls then commits',f.tick()==='PRIVATE_ROUTE_UPDATE_PROGRESS'&&f.tick()==='PRIVATE_ROUTE_UPDATE_PROGRESS'&&f.tick()==='PRIVATE_ROUTE_UPDATE_APPLIED'&&f.a.routeSeal.revision===3&&f.created===2&&f.commits===1&&f.r.rules.length===1);
 ok('B02 committed request clears only after matching receipt',f.tick()==='PRIVATE_DISCOVERY_PREVIOUS_APPLIED'&&f.p===null&&f.q.targetRevision===3);
 f.s=snapshot;ok('B02 next scheduled tick discovers second project without owner request',f.tick()==='PRIVATE_ROUTE_UPDATE_PROGRESS'&&f.tick()==='PRIVATE_ROUTE_UPDATE_PROGRESS'&&f.tick()==='PRIVATE_ROUTE_UPDATE_APPLIED'&&f.a.routeSeal.revision===4&&f.created===4&&f.r.rules.length===2&&f.j.autoDrive.every(x=>!x.publicPlacementRequested));
 ok('B02 after all projects applied does not repeat writes',f.tick()==='PRIVATE_DISCOVERY_PREVIOUS_APPLIED'&&f.tick()==='NO_NEW_PRIVATE_ROUTES'&&f.alloc===2&&f.created===4);
 f=fixture();f.lost=true;ok('B02 lost create response preserves both intent and allocated IDs',fail(()=>f.tick())&&f.created===1&&f.q.next===0&&f.p!==null);f.lost=false;ok('B02 recovered response does not duplicate first control',f.tick()==='PRIVATE_ROUTE_UPDATE_PROGRESS'&&f.tick()==='PRIVATE_ROUTE_UPDATE_PROGRESS'&&f.tick()==='PRIVATE_ROUTE_UPDATE_APPLIED'&&f.created===2&&f.alloc===1);
 f=fixture();f.tick();f.source=false;ok('B02 moved or shared source blocks unfinished transaction',fail(()=>f.tick())&&f.created===1&&f.commits===0&&f.p!==null);
 f=fixture();f.q={targetRevision:3,carrierDigest:D};ok('B02 never overwrite unfinished manual refresh',f.tick()==='PRIVATE_DISCOVERY_CHANNEL_REVIEW'&&f.p===null&&f.created===0);
 f=fixture();f.a={...active,refresh:{carrierId:'manual'}};ok('B02 never silently replace manual channel',f.tick()==='PRIVATE_DISCOVERY_CHANNEL_REVIEW'&&f.created===0);
 f=fixture();f.live=false;ok('B02 changed live configuration denied without writes',fail(()=>f.tick())&&f.created===0&&f.p===null);
 return out;
}
/* Install the reviewed discovery policy after the unchanged 16-object layout
 * and sealed private controls are ready. Never regenerate those objects, trust
 * an arbitrary file named like a policy, or silently activate a draft. */
const V6_DISCOVERY_INSTALL_KEY_02="NOVEL_V6_DISCOVERY_INSTALL_02",V6_DISCOVERY_INPUT_NAME_02="NOVEL_V6_PRIVATE_DISCOVERY_INPUT.json";
function v6ValidateDiscoveryPolicy02(policy,root,approved){
 const id=v6SharedFileId,safe=x=>typeof x==="string"&&x.length>0&&x.length<=255&&!/[\/\\\x00-\x1f\x7f]/.test(x)&&!x.startsWith(".")&&!/credential|password|secret|api[_ -]?key|oauth|私密|憑證|密鑰|帳密/i.test(x);
 if(!policy||Object.keys(policy).sort().join(",")!=="authority,ownerApproved,rootId,schema,workspaces"||policy.schema!==1||policy.authority!=="PRIVATE_SOURCE_DISCOVERY"||policy.ownerApproved!==approved||!id(root)||policy.rootId!==root||!Array.isArray(policy.workspaces)||!policy.workspaces.length||policy.workspaces.length>100)throw Error("V6_B02_INSTALL_POLICY");
 const seen=new Set();for(const w of policy.workspaces){
  const container=w?.kind==="project_container",keys=container?"id,kind,lineId,name,parentId":"id,kind,lineId,name,namespace,parentId,project,projectId";
  if(!w||Object.keys(w).sort().join(",")!==keys||!["workspace","project_container","native_file"].includes(w.kind)||!id(w.id)||!id(w.parentId)||w.id===root||w.id===w.parentId||seen.has(w.id)||!id(w.lineId)||!safe(w.name)||!container&&(!safe(w.project)||!safe(w.namespace)||!id(w.projectId)))throw Error("V6_B02_INSTALL_WORKSPACE");seen.add(w.id);
 }
 return policy;
}
function v6DiscoveryInstallSeal02(S,active,input,body,digest,byteLength){
 if(!v6DiscoveryBindingValid02(input)||!active||active.routeSeal?.revision!==2||active.refresh!==undefined||active.publicWritesAuthorized!==false||!v6SharedFileId(active.writerId)||!v6SharedFileId(active.rootId)||!v6SharedFileId(active.route?.folderId)||!v6SharedFileId(active.jobs?.folderId)||active.route.folderId!==active.jobs.folderId||!v6SharedFileId(active.route.fileId)||!v6SharedFileId(active.jobs.fileId)||!v6SharedFileId(active.parentFolderId)||!/^[a-f0-9]{64}$/.test(active.setupPin||"")||new Set([active.rootId,active.parentFolderId,active.route.folderId,active.route.fileId,active.jobs.fileId,input.fileId,input.folderId]).size!==7||typeof body!=="string"||byteLength(body)!==input.bytes||digest(body)!==input.digest)throw Error("V6_B02_INSTALL_INPUT");
 const draft=v6ValidateDiscoveryPolicy02(JSON.parse(body),active.rootId,false),text=JSON.stringify({...draft,ownerApproved:true});
 const target={folderId:active.route.folderId,bytes:byteLength(text),digest:digest(text),schema:1,ownerApproved:true};
 if(target.bytes>65536)throw Error("V6_B02_INSTALL_SIZE");
 const pin=digest(S.canonical([active.writerId,active.rootId,active.setupPin,active.route.digest,active.jobs.digest,input,target]));
 return {pin,target,text};
}
function v6DiscoveryProvisionStep02(S,env,active,input){
 const same=(a,b)=>S.canonical(a)===S.canonical(b),out=(status,binding=null)=>({status,binding,overall:"PARTIAL",activated:false,publicWrites:false});
 if(!env.current()||!v6DiscoveryBindingValid02(input))throw Error("V6_B02_INSTALL_CHANGED");
 const body=env.source(input),seal=v6DiscoveryInstallSeal02(S,active,input,body,env.digest,env.byteLength);
 let state=env.state();const old=state;
 if(state===null){
  if(env.named().length)throw Error("V6_B02_INSTALL_DUPLICATE");
  const id=env.allocate();if(!v6SharedFileId(id)||[active.rootId,active.parentFolderId,active.route.folderId,active.route.fileId,active.jobs.fileId,input.fileId,input.folderId].includes(id))throw Error("V6_B02_INSTALL_ID");
  const binding={...seal.target,fileId:id};if(!v6DiscoveryBindingValid02(binding))throw Error("V6_B02_INSTALL_BINDING");
  state={schema:1,pin:seal.pin,input,binding,phase:"RESERVED"};
  if(!env.current()||!same(env.state(),old))throw Error("V6_B02_INSTALL_CHANGED");env.save(state);
 }
 if(!state||Object.keys(state).sort().join(",")!=="binding,input,phase,pin,schema"||state.schema!==1||state.pin!==seal.pin||!same(state.input,input)||!["RESERVED","VERIFIED"].includes(state.phase)||!v6DiscoveryBindingValid02(state.binding)||!same(state.binding,{...seal.target,fileId:state.binding.fileId})||[active.rootId,active.parentFolderId,active.route.folderId,active.route.fileId,active.jobs.fileId,input.fileId,input.folderId].includes(state.binding.fileId))throw Error("V6_B02_INSTALL_STATE");
 const spec={id:state.binding.fileId,parent:state.binding.folderId,name:V6_DISCOVERY_POLICY_NAME_02,mime:"application/json",body:seal.text,digest:state.binding.digest,bytes:state.binding.bytes,intent:env.digest(S.canonical([seal.pin,state.binding.fileId]))};
 const stable=()=>env.current()&&same(env.state(),state)&&env.source(input)===body;
 const named=env.named();if(!Array.isArray(named)||named.some(x=>x!==spec.id)||named.length>1||!stable())throw Error("V6_B02_INSTALL_CHANGED");
 if(!env.exists(spec.id)){
  if(state.phase!=="RESERVED"||named.length||!stable())throw Error("V6_B02_INSTALL_MISSING");
  env.create(spec);
 }
 if(!env.verify(spec)||!same(env.named(),[spec.id])||!stable())throw Error("V6_B02_INSTALL_READBACK");
 if(state.phase!=="VERIFIED"){const next={...state,phase:"VERIFIED"};env.save(next);if(!same(env.state(),next))throw Error("V6_B02_INSTALL_READBACK");}
 return out("PRIVATE_DISCOVERY_POLICY_READY_DISABLED",state.binding);
}
/* Provider adapter: no policy is written until reviewed private controls exist,
 * live ACL/ancestry and source bytes match, and the owner invokes the pinned
 * installer. No source edit, trigger or GitHub operation here. */
function novelV6ProvisionDiscovery02(input){
 const p=PropertiesService.getScriptProperties(),S=NovelV5Store,writer=ScriptApp.getScriptId(),key=V6_DISCOVERY_INSTALL_KEY_02,retry="NOVEL_V6_DISCOVERY_INSTALL_RETRY_02",read=k=>JSON.parse(p.getProperty(k)||"null"),out=(status,reason)=>({status,reason,overall:"PARTIAL",activated:false,publicWrites:false});
 if(!v6DiscoveryBindingValid02(input))return out("PRIVATE_DISCOVERY_POLICY_REQUIRED","V6_B02_INSTALL_INPUT");
 if(novelV5ActiveBudget_)return out("PRIVATE_DISCOVERY_POLICY_REVIEW","V6_B02_INSTALL_BUSY");
 const lock=LockService.getScriptLock();if(!lock.tryLock(5000))return out("PRIVATE_DISCOVERY_POLICY_REVIEW","V6_B02_INSTALL_BUSY");
 const budget=NovelV5Budget.create(()=>Date.now(),()=>p.getProperty(retry),t=>p.setProperty(retry,String(t)),{ms:75000,fetch:30,drive:160,blob:30});novelV5ActiveBudget_=budget;
 try{
  const same=(a,b)=>S.canonical(a)===S.canonical(b),digest=s=>Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,s,Utilities.Charset.UTF_8).map(n=>((n+256)%256).toString(16).padStart(2,"0")).join(""),byteLength=s=>Utilities.newBlob(s,"application/json").getBytes().length;
  const raw=p.getProperty("NOVEL_V6_RUNTIME_CONFIG"),cfg=JSON.parse(raw||"null"),install=read("NOVEL_V6_INSTALL_STATE"),w=v6EffectivePrivateControl(p,"NOVEL_V6_RUNTIME_JOBS_BINDING",writer),a=w.active,F="application/vnd.google-apps.folder";
  if(!install||install.phase!=="READY"||cfg?.enabled!==false||cfg?.publicWritesEnabled!==false||cfg?.scheduleApproved!==false||cfg.writerId!==writer||cfg.isolated!==true||cfg.bindings?.placement?.rootId!==a?.rootId||!a||a.routeSeal.revision!==2||a.refresh||!w.current()||ScriptApp.getProjectTriggers().length||p.getProperty("NOVEL_V6_RUNTIME_HEALTH"))throw Error("V6_B02_INSTALL_NOT_IDLE");
  if(!same(cfg,v6InstallPlan(S,install,digest).ready.config)||novelV5Call_("drive",()=>Drive.Files.get("root",{fields:"id"})).id!==a.rootId)throw Error("V6_B02_INSTALL_NOT_IDLE");
  const initial=JSON.stringify(install),fields="id,name,mimeType,parents,version,size,sha256Checksum,ownedByMe,shared,trashed,driveId,appProperties";
  const meta=id=>{try{return novelV5Call_("drive",()=>Drive.Files.get(id,{fields,supportsAllDrives:true}));}catch(e){if(e?.v5Deferred)throw e;if(/\b404\b|File not found/i.test(String(e?.message)))return null;throw e;}};
  const ownerOnly=id=>{const r=novelV5Call_("drive",()=>Drive.Permissions.list(id,{fields:"nextPageToken,permissions(type,role)",supportsAllDrives:true}));return !!(!r.nextPageToken&&r.permissions?.length===1&&r.permissions[0].type==="user"&&r.permissions[0].role==="owner");};
  const priv=(m,id,mime,parent)=>!!(m&&m.id===id&&m.mimeType===mime&&m.ownedByMe===true&&m.shared===false&&m.trashed===false&&!m.driveId&&m.parents?.length===1&&(parent===undefined||m.parents[0]===parent)&&ownerOnly(id));
  const readBody=id=>{const b=novelV5Call_("blob",()=>DriveApp.getFileById(id).getBlob()),text=b.getDataAsString("UTF-8");if(b.getBytes().length!==byteLength(text))throw Error("V6_B02_INSTALL_UTF8");return text;};
  const liveFolder=()=>{const m=meta(a.route.folderId),parent=meta(a.parentFolderId);return priv(m,a.route.folderId,F,a.parentFolderId)&&m.appProperties?.novelV6Writer===writer&&m.appProperties?.novelV6Derived==="PRIVATE_CONTROL_INSTALL"&&priv(parent,a.parentFolderId,F,a.rootId)&&parent.appProperties?.novelV6Writer===writer&&parent.appProperties?.novelV6Derived==="INSTALL_LAYOUT";};
  const current=()=>p.getProperty("NOVEL_V6_RUNTIME_CONFIG")===raw&&JSON.stringify(read("NOVEL_V6_INSTALL_STATE"))===initial&&w.current()&&!ScriptApp.getProjectTriggers().length&&!p.getProperty("NOVEL_V6_RUNTIME_HEALTH")&&liveFolder();
  const source=pin=>{const m=meta(pin.fileId);if(!priv(m,pin.fileId,"application/json",pin.folderId)||m.name!==V6_DISCOVERY_INPUT_NAME_02||m.sha256Checksum!==pin.digest||Number(m.size)!==pin.bytes||!/^\d{1,40}$/.test(m.version||"")||Object.keys(m.appProperties||{}).some(k=>/^novelV[56]/.test(k)))throw Error("V6_B02_INSTALL_INPUT_META");let id=pin.folderId,seen=new Set([pin.fileId]);const chain=[];while(id!==a.rootId){if(seen.size>32||seen.has(id)||[a.parentFolderId,a.route.folderId].includes(id))throw Error("V6_B02_INSTALL_INPUT_PARENT");seen.add(id);const q=meta(id);if(!priv(q,id,F)||Object.keys(q.appProperties||{}).some(k=>/^novelV[56]/.test(k)))throw Error("V6_B02_INSTALL_INPUT_PARENT");chain.push(q);id=q.parents[0];}const text=readBody(pin.fileId);if(byteLength(text)!==pin.bytes||digest(text)!==pin.digest||!same(meta(pin.fileId),m)||!ownerOnly(pin.fileId)||!chain.every(q=>same(meta(q.id),q)&&ownerOnly(q.id)))throw Error("V6_B02_INSTALL_INPUT_CHANGED");return text;};
  const named=()=>{const q=novelV5Call_("drive",()=>Drive.Files.list({q:"'"+a.route.folderId+"' in parents and trashed=false and name='"+V6_DISCOVERY_POLICY_NAME_02+"'",fields:"nextPageToken,incompleteSearch,files(id)",pageSize:2,spaces:"drive"}));if(q.nextPageToken||q.incompleteSearch||!Array.isArray(q.files))throw Error("V6_B02_INSTALL_DUPLICATE");return q.files.map(x=>x.id);};
  const verify=o=>{const m=meta(o.id);return priv(m,o.id,o.mime,o.parent)&&m.name===o.name&&m.sha256Checksum===o.digest&&Number(m.size)===o.bytes&&m.appProperties?.novelV6Writer===writer&&m.appProperties?.novelV6Derived==="PRIVATE_DISCOVERY_INSTALL"&&m.appProperties?.novelV6Intent===o.intent&&readBody(o.id)===o.body&&same(meta(o.id),m)&&ownerOnly(o.id);};
  const save=x=>{const t=JSON.stringify(x);p.setProperty(key,t);if(p.getProperty(key)!==t)throw Error("V6_B02_INSTALL_READBACK");};
  return v6DiscoveryProvisionStep02(S,{current,source,digest,byteLength,state:()=>read(key),save,named,allocate:()=>novelV5Call_("drive",()=>Drive.Files.generateIds({count:1,space:"drive",type:"files"})).ids[0],exists:id=>!!meta(id),verify,create:o=>{const m=novelV5Call_("drive",()=>Drive.Files.create({id:o.id,name:o.name,mimeType:o.mime,parents:[o.parent],appProperties:{novelV6Writer:writer,novelV6Derived:"PRIVATE_DISCOVERY_INSTALL",novelV6Intent:o.intent}},Utilities.newBlob(o.body,o.mime),{fields:"id"}));if(m?.id!==o.id)throw Error("V6_B02_INSTALL_CREATE");}},a,input);
 }catch(e){return out(e?.v5Deferred?"PRIVATE_DISCOVERY_POLICY_DEFERRED":"PRIVATE_DISCOVERY_POLICY_REVIEW",/^V6_B02_INSTALL_[A-Z0-9_]+$/.test(e?.message||"")?e.message:"PRIVATE_DISCOVERY_PROVIDER_REVIEW");}
 finally{novelV5ActiveBudget_=null;lock.releaseLock();}
}
function testV6DiscoveryProvision02(S){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n);},fail=f=>{try{f();return false;}catch(e){return true;}},same=(a,b)=>S.canonical(a)===S.canonical(b),D="a".repeat(64),J="b".repeat(64),digest=s=>{let h=2166136261;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);},byteLength=s=>unescape(encodeURIComponent(s)).length;
 const active={schema:1,writerId:"writer",rootId:"root",setupPin:D,parentFolderId:"base",route:{folderId:"controls",fileId:"r2",digest:D},jobs:{folderId:"controls",fileId:"j2",digest:J},routeSeal:{revision:2},publicWritesAuthorized:false},policy={schema:1,authority:"PRIVATE_SOURCE_DISCOVERY",ownerApproved:false,rootId:"root",workspaces:[{id:"work",parentId:"root",name:"作品甲",kind:"workspace",project:"作品甲",projectId:"p1",lineId:"private_line",namespace:"原件"}]},body=JSON.stringify(policy),input={schema:1,ownerApproved:true,fileId:"input",folderId:"inputFolder",digest:digest(body),bytes:byteLength(body)};
 function fixture(){const f={state:null,files:new Map(),live:true,source:body,created:0,alloc:0,lost:false};const env={current:()=>f.live,source:()=>f.source,digest,byteLength,state:()=>f.state,save:v=>{f.state=JSON.parse(JSON.stringify(v));},named:()=>[...f.files.keys()],allocate:()=>{f.alloc++;return "newPolicy";},exists:id=>f.files.has(id),verify:o=>same(o,f.files.get(o.id)),create:o=>{f.files.set(o.id,o);f.created++;if(f.lost)throw Error("lost response");}};f.run=(i=input,a=active)=>v6DiscoveryProvisionStep02(S,env,a,i);return f;}
 let f=fixture(),r=f.run();ok("B02 provision approved pinned draft with complete readback",r.status==="PRIVATE_DISCOVERY_POLICY_READY_DISABLED"&&!r.activated&&!r.publicWrites&&f.state.phase==="VERIFIED"&&JSON.parse(f.files.get("newPolicy").body).ownerApproved===true&&same(r.binding,f.state.binding)&&f.source===body);
 ok("B02 verified provisioning repeat never recreates",same(f.run().binding,r.binding)&&f.created===1&&f.alloc===1);
 f=fixture();f.lost=true;ok("B02 lost policy create response retains reserved ID",fail(()=>f.run())&&f.state.phase==="RESERVED"&&f.created===1);f.lost=false;ok("B02 retry recovers the exact policy without duplication",f.run().status==="PRIVATE_DISCOVERY_POLICY_READY_DISABLED"&&f.created===1&&f.alloc===1);
 f=fixture();f.run();f.files.delete("newPolicy");ok("B02 deleted verified policy never silently recreated",fail(()=>f.run())&&f.created===1);
 f=fixture();f.run();f.files.get("newPolicy").body="edited";ok("B02 changed policy is not accepted",fail(()=>f.run())&&f.created===1);
 f=fixture();f.source+=" ";ok("B02 changed draft held before allocation",fail(()=>f.run())&&f.alloc===0);
 f=fixture();ok("B02 unauthorized invocation and wrong root denied",fail(()=>f.run({...input,ownerApproved:false}))&&fail(()=>f.run(input,{...active,rootId:"other"}))&&f.alloc===0);
 f=fixture();f.files.set("foreign",{});ok("B02 existing unrelated policy never adopted",fail(()=>f.run())&&f.alloc===0);
 f=fixture();f.live=false;ok("B02 concurrent or active config denied",fail(()=>f.run())&&f.created===0);
 ok("B02 draft schema rejects hidden publication grants and repeated sources",fail(()=>v6ValidateDiscoveryPolicy02({...policy,publicWrites:true},"root",false))&&fail(()=>v6ValidateDiscoveryPolicy02({...policy,workspaces:[...policy.workspaces,...policy.workspaces]},"root",false))&&fail(()=>v6ValidateDiscoveryPolicy02({...policy,workspaces:[{...policy.workspaces[0],publicPlacement:true}]},"root",false)));
 return out;
}
