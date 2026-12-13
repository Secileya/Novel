/* B02: pure private-source discovery. Consume a verified complete inventory and
 * an explicitly authorized source policy, never infer authorization from a name.
 * Produce compatible sealed-refresh proposals; no provider writes or publication.
 */
function v6DiscoverPrivateRouteAdditions02(S,core,snapshot,routes,policy,excluded){
 const F="application/vnd.google-apps.folder",L=snapshot?.ledger,B=snapshot?.binding,O=snapshot?.observed,id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,160}$/.test(x),safe=x=>typeof x==="string"&&x.length>0&&x.length<=255&&!/[\/\\\x00-\x1f\x7f]/.test(x)&&!x.startsWith(".")&&!/credential|password|secret|api[_ -]?key|oauth|私密|憑證|密鑰|帳密/i.test(x),same=(a,b)=>S.canonical(a)===S.canonical(b),overlap=(a,b)=>a===b||a.startsWith(b+"/")||b.startsWith(a+"/");
 const reserved=x=>!safe(x)||/^(?:\d{2}[_ .-]|(?:archive|backup|drafts?|history|maintenance|control|system|tools|temp|tmp|備份|歷史|封存|維護|控制|暫存|待審|回收|測試)(?:$|[_ .-]))/i.test(x)||/閱讀分卷|衍生閱讀|核驗清冊|同步維護/.test(x);
 if(!L||L.phase!=="LIVE"||L.complete!==true||L.rosterRefreshRequired||L.scope!=="user"||O?.inventoryRevision!==L.revision||O?.epoch!==L.epoch||!(O.sharedRosterEmpty===true||v6PrivateUserObservation63(O))||!id(B?.rootId)||!id(B?.mirrorId)||!policy||policy.schema!==1||policy.authority!=="PRIVATE_SOURCE_DISCOVERY"||policy.ownerApproved!==true||policy.rootId!==B.rootId||!Array.isArray(policy.workspaces)||policy.workspaces.length>100||!Array.isArray(excluded))throw Error("V6_B02_POLICY_OR_INVENTORY");
 core.validate(routes);
 const rows=L.rows,denied=new Set([...excluded,B.mirrorId]),keys=new Set(),reviews=Object.create(null),candidates=[],hold=k=>{reviews[k]=(reviews[k]||0)+1;},good=r=>r&&r.epoch===L.epoch&&!['UNAVAILABLE_KEEP_HISTORY','NOT_OBSERVED_IN_SCOPE_KEEP_HISTORY'].includes(r.status)&&r.originMeta?.ownedByMe===true&&r.originMeta?.shared===false&&r.originMeta?.trashed===false&&!r.driveId&&!core.managedArtifact(r,snapshot.artifactView)&&!Object.keys(r.originMeta?.tags||{}).some(k=>/^novelV[56]/.test(k));
 for(const [k,r] of Object.entries(rows))if(!r||r.id!==k)throw Error("V6_B02_LEDGER_ID");
 function ancestry(k){const seen=new Set();while(k!==B.rootId){const r=rows[k];if(!id(k)||seen.has(k)||seen.size>=32||denied.has(k)||!good(r)||r.mime!==F||!safe(r.name)||r.parents?.length!==1)return null;seen.add(k);k=r.parents[0];}return seen;}
 const meta=k=>{const r=rows[k];return r&&good(r)?{id:k,parents:r.parents,mimeType:r.mime,trashed:false}:null;};
 const children=new Map();for(const r of Object.values(rows))if(r.mime===F&&r.parents?.length===1){const a=children.get(r.parents[0])||[];a.push(r);children.set(r.parents[0],a);}
 function add(r,project,projectId,lineId,namespace){
  const chain=ancestry(r.id);
  if(!chain||reserved(project)||!safe(namespace)||!id(projectId)||!id(lineId)){hold("SOURCE_OR_PROJECT_REVIEW");return;}
  const rule={key:"auto02_"+r.id,kind:"folder",sourceId:r.id,parentId:r.parents[0],sourceName:r.name,destination:["小說",project,"Drive來源保全_非正史",namespace].join("/"),layout:"plain",format:"auto",reviewed:true,projectId,lineId,edition:"unselected",descendants:"preserve",discoveryAnchor:[...chain].map(id=>({id,name:rows[id].name,parentId:rows[id].parents[0]}))};
  core.validate({schema:1,revision:routes.revision,rules:[rule]});
  const prior=routes.rules.find(x=>x.sourceId===r.id||x.key===rule.key);
  if(prior){if(!same(prior,rule))hold("EXISTING_ROUTE_CHANGED");return;}
  if(routes.rules.some(x=>overlap(x.destination,rule.destination))||!v6PrivateRefreshDisjoint57(routes.rules,[rule],B.rootId,meta)){hold("EXISTING_ROUTE_OVERLAP");return;}
  candidates.push(rule);
 }
 for(const w of policy.workspaces){
  if(!w||!id(w.id)||keys.has(w.id)||!id(w.parentId)||!safe(w.name)||!['workspace','project_container'].includes(w.kind)||!id(w.lineId))throw Error("V6_B02_WORKSPACE_POLICY");keys.add(w.id);
  if(w.kind==='workspace'&&(!safe(w.project)||!id(w.projectId)||!safe(w.namespace)))throw Error("V6_B02_WORKSPACE_MAPPING");
  const r=rows[w.id];if(!r||r.name!==w.name||r.parents?.length!==1||r.parents[0]!==w.parentId||!ancestry(w.id)){hold("WORKSPACE_ANCHOR_REVIEW");continue;}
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
 return out;
}
