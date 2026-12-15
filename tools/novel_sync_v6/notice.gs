/* B06: bounded persistent owner-only notification inbox.
 * No new OAuth scope, no email/webhook, no private names/content/IDs.
 * An incident reports a lane episode, never completeness of its files. */
const V6_NOTICE_LANES_06=Object.freeze({SYSTEM:"排程與設定",INVENTORY:"來源盤點",LEGACY:"歷史移植",DRIVE:"私人原件",MIRROR:"GitHub 鏡像",GITHUB_READING:"GitHub 閱讀版",NATIVE:"原生證據",NATIVE_READING:"原生閱讀",ROUTE_NATIVE_READING:"專案閱讀",READING_ENTRY:"閱讀入口",AUDIT:"完整性盤點",BYTE_AUDIT:"位元組核對",FRESH_COVERAGE:"新鮮度核對",REVERSE_MATCH:"反向比對",SHARED_INVENTORY:"共享盤點",SHARED_VISIBILITY:"共享可見性",SHARED_PRESERVATION:"共享原件",SHARED_COVERAGE:"共享核對",FAMILY_GENERATION:"家庭代際",WORKSPACE_AUTHOR:"統一工作區交易"});
const V6_NOTICE_KINDS_06=Object.freeze({
 PROVIDER:["服務暫停或冷卻","依現有退避排程繼續，勿反覆手動重跑；尚未證明配額耗盡。"],
 CONFIG:["設定或授權尚未就緒","檢查已核准設定與安裝狀態；保留 checkpoint，不重新安裝。"],
 CONFLICT:["版本、路徑或來源身分待核","保留所有版本，先自動比對原件、身分與雜湊；不自行選正史。"],
 PENDING:["保存或讀回尚未完成","按排程繼續保存及目標端讀回；未通過不得標示完成。"],
 TECHNICAL:["執行或核對待查","檢查私人工程證據與錯誤診斷，自動重試安全工作，勿改原件。"],
 CAPACITY:["單輪或每日工作預算限制","等待既有預算恢復；此為程式保護，不等同 Google 配額。"]
});
function v6NoticeClass06(status){
 if(typeof status!=="string"||!/^[A-Z][A-Z0-9_]{0,79}$/.test(status))return "TECHNICAL";
 if(/DEFERRED|COOLDOWN|RATE_LIMIT/.test(status))return "PROVIDER";
 if(/DAILY_ALLOWANCE|BUDGET|CAPACITY/.test(status))return "CAPACITY";
 if(/APPROVAL|AUTHORIZATION|CONFIG|SETUP_REQUIRED|INITIALIZATION_REQUIRED|BOOTSTRAP|PRIVATE_CONTROL_INSTALL_PENDING/.test(status))return "CONFIG";
 if(/CONFLICT|COLLISION|IDENTITY_REVIEW|SOURCE_ADVANCED|SOURCE_CHANGED|BASELINE_REVIEW/.test(status))return "CONFLICT";
 if(/PENDING|MISSING|INCOMPLETE|HISTORY_ONLY|UNCLASSIFIED/.test(status))return "PENDING";
 if(/REVIEW|REQUIRED|ERROR|UNCERTAIN|BLOCKED|CHANGED/.test(status))return "TECHNICAL";
 return null;
}
function v6NoticeUpdate06(old,observation,now){
 const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k),int=x=>Number.isSafeInteger(x)&&x>=0;
 if(!int(now)||!observation||!own(V6_NOTICE_LANES_06,observation.lane))throw Error("V6_NOTICE_INPUT");
 if(old===null)old={schema:1,seq:0,active:{},events:[],last:{}};
 const lanes=Object.keys(V6_NOTICE_LANES_06),validKind=k=>own(V6_NOTICE_KINDS_06,k),validLane=k=>own(V6_NOTICE_LANES_06,k);
 if(old.schema!==1||!int(old.seq)||!old.active||!old.last||!Array.isArray(old.events)||old.events.length>16||Object.keys(old.active).length>lanes.length*6||Object.keys(old.last).some(k=>!validLane(k)||!int(old.last[k]))||Object.entries(old.active).some(([k,x])=>!x||!validLane(x.lane)||!validKind(x.kind)||k!==x.lane+":"+x.kind||!int(x.since)||!int(x.last)||!int(x.count))||old.events.some(x=>!x||!validLane(x.lane)||!validKind(x.kind)||!["OPEN","RECOVERED"].includes(x.event)||!int(x.seq)||x.seq>old.seq||!int(x.at)))throw Error("V6_NOTICE_STATE");
 // Reconstruct from allowlisted fields; never re-emit arbitrary properties.
 const state={schema:1,seq:old.seq,active:Object.fromEntries(Object.entries(old.active).map(([k,x])=>[k,{lane:x.lane,kind:x.kind,since:x.since,last:x.last,count:x.count}])),events:old.events.map(x=>({seq:x.seq,lane:x.lane,kind:x.kind,event:x.event,at:x.at})),last:{...old.last}};
 const lane=observation.lane,status=observation.status,attempt=observation.attempt;
 if(!int(attempt))throw Error("V6_NOTICE_ATTEMPT");
 if(state.last[lane]!==undefined&&attempt<=state.last[lane])return {state,events:[],changed:false};
 state.last[lane]=attempt;
 const events=[],emit=(kind,event)=>{const e={seq:++state.seq,lane,kind,event,at:now};events.push(e);state.events.push(e);if(state.events.length>16)state.events.shift();};
 const kind=v6NoticeClass06(status);
 // A successful, genuinely completed invocation can close an execution
 // failure or cooldown episode, but NEVER source/placement/conflict holds.
 const succeeded=observation.executionVerified===true&&kind===null;
 if(succeeded)for(const k of ["PROVIDER","TECHNICAL","CAPACITY"]){const id=lane+":"+k;if(state.active[id]){delete state.active[id];emit(k,"RECOVERED");}}
 if(observation.configVerified===true&&kind===null){const id=lane+":CONFIG";if(state.active[id]){delete state.active[id];emit("CONFIG","RECOVERED");}}
 // Only a dedicated complete, same-scope evidence gate may resolve pending
 // or conflict episodes; ordinary per-file success and NO_DUE_WORK cannot.
 for(const k of ["PENDING","CONFLICT"])if(kind===null&&observation.scopeEvidenceVerified===true&&observation.resolvedKinds?.includes(k)){const id=lane+":"+k;if(state.active[id]){delete state.active[id];emit(k,"RECOVERED");}}
 if(kind){
  const id=lane+":"+kind,x=state.active[id];
  if(!x){state.active[id]={lane,kind,since:now,last:now,count:1};emit(kind,"OPEN");}
  else state.active[id]={...x,last:now,count:Math.min(Number.MAX_SAFE_INTEGER,x.count+1)};
 }
 return {state,events,changed:true};
}
function v6NoticeView06(state){
 const msg=x=>({lane:V6_NOTICE_LANES_06[x.lane],category:V6_NOTICE_KINDS_06[x.kind][0],action:V6_NOTICE_KINDS_06[x.kind][1],...(x.event?{event:x.event==="OPEN"?"新增待處理":"執行障礙解除（非全庫驗收）",sequence:x.seq,time:x.at}:{firstSeen:x.since,lastSeen:x.last,observations:x.count})});
 return {status:"PARTIAL",title:"V6 私人同步健康通知",authority:"OWNER_ONLY_TECHNICAL_NOTICE",complete:false,active:Object.values(state.active).map(msg),recent:state.events.map(msg),authorDecision:"沒有獨立且已驗證的作者決策證據時，不要求作者分類或選版。",delivery:"持久化私人通知匣；不外寄、不公開。"};
}
function v6NoticePersist06(env,observation){
 return env.atomic(()=>{
  if(!env.current())return {status:"NOTICE_CONFIG_CHANGED",events:[]};
  const r=v6NoticeUpdate06(env.read(),observation,env.now());
  if(r.changed){env.write(r.state);if(v6NoticeEncode06(env.read())!==v6NoticeEncode06(r.state))throw Error("V6_NOTICE_READBACK");}
  return {status:"NOTICE_RECORDED",events:r.events.map(x=>({sequence:x.seq,event:x.event==="OPEN"?"新增待處理":"執行障礙解除",lane:V6_NOTICE_LANES_06[x.lane],category:V6_NOTICE_KINDS_06[x.kind][0],action:V6_NOTICE_KINDS_06[x.kind][1]}))};
 });
}
function v6NoticeEncode06(state){
 const lanes=Object.keys(V6_NOTICE_LANES_06),kinds=Object.keys(V6_NOTICE_KINDS_06);
 const raw=JSON.stringify({schema:1,seq:state.seq,a:Object.values(state.active).map(x=>[lanes.indexOf(x.lane),kinds.indexOf(x.kind),x.since,x.last,x.count]),e:state.events.map(x=>[x.seq,lanes.indexOf(x.lane),kinds.indexOf(x.kind),x.event==="OPEN"?0:1,x.at]),l:lanes.map(k=>state.last[k]??null)});
 if(raw.length>8000)throw Error("V6_NOTICE_PROPERTY_LIMIT");return raw;
}
function v6NoticeDecode06(raw){
 if(!raw)return null;
 const x=JSON.parse(raw),allLanes=Object.keys(V6_NOTICE_LANES_06),lanes=Array.isArray(x.l)&&x.l.length===allLanes.length-1?allLanes.slice(0,-1):allLanes,kinds=Object.keys(V6_NOTICE_KINDS_06),inRange=(n,a)=>Number.isInteger(n)&&n>=0&&n<a.length;
 if(x.schema!==1||!Array.isArray(x.a)||!Array.isArray(x.e)||!Array.isArray(x.l)||x.l.length!==lanes.length||x.a.length>lanes.length*kinds.length||x.e.length>16)throw Error("V6_NOTICE_ENCODING");
 const active={},events=[],last={};
 for(const a of x.a){if(!Array.isArray(a)||a.length!==5||!inRange(a[0],lanes)||!inRange(a[1],kinds))throw Error("V6_NOTICE_ENCODING");const lane=lanes[a[0]],kind=kinds[a[1]],key=lane+":"+kind;if(active[key])throw Error("V6_NOTICE_ENCODING");active[key]={lane,kind,since:a[2],last:a[3],count:a[4]};}
 for(const e of x.e){if(!Array.isArray(e)||e.length!==5||!inRange(e[1],lanes)||!inRange(e[2],kinds)||![0,1].includes(e[3]))throw Error("V6_NOTICE_ENCODING");events.push({seq:e[0],lane:lanes[e[1]],kind:kinds[e[2]],event:e[3]===0?"OPEN":"RECOVERED",at:e[4]});}
 x.l.forEach((v,i)=>{if(v!==null)last[lanes[i]]=v;});
 return {schema:1,seq:x.seq,active,events,last};
}
function novelV6NoticeAfterTick06(props,raw,cfg,atomic,result,prerequisitesPassed=false){
 if(!cfg||cfg.writerId!==ScriptApp.getScriptId()||cfg.isolated!==true||cfg.enabled!==true)return result;
 try{
  const lane=result.lane||"SYSTEM",key="NOVEL_V6_NOTICE_06",env={atomic,current:()=>props.getProperty("NOVEL_V6_RUNTIME_CONFIG")===raw,now:()=>Date.now(),read:()=>v6NoticeDecode06(props.getProperty(key)),write:x=>props.setProperty(key,v6NoticeEncode06(x))};
  // Read committed current health under the same script lock. System events
  // use an increasing time key and are not generated for an ordinary busy tick.
  if(!result.lane&&["RUNTIME_BUSY","RUNTIME_CONFIG_CHANGED","RUNTIME_PACED_ALLOWANCE"].includes(result.status))return result;
  const health=result.health,attempt=lane==="SYSTEM"?Date.now():health?.attempts;
  if(!Number.isSafeInteger(attempt)||attempt<0)return result;
  const system=prerequisitesPassed&&result.lane?env.atomic(()=>{if(!env.current())return null;const s=env.read();if(!s?.active?.["SYSTEM:CONFIG"])return null;const r=v6NoticeUpdate06(s,{lane:"SYSTEM",status:"SYSTEM_PREREQUISITES_READY",attempt:Math.max(Date.now(),(s.last.SYSTEM||0)+1),configVerified:true},Date.now());if(r.changed){env.write(r.state);if(v6NoticeEncode06(env.read())!==v6NoticeEncode06(r.state))throw Error("V6_NOTICE_READBACK");}return r.events.length;}):null;
  const status=result.status,executionVerified=!!health&&health.lastEnd!==undefined&&health.lastStatus===status&&health.failures===0&&!["NO_DUE_WORK","NO_REVIEWED_JOBS","WORK_INDEX_REFRESHED"].includes(status);
  const notice=v6NoticePersist06(env,{lane,status,attempt,executionVerified});
  if(notice.events.length)console.log(JSON.stringify({notice:notice.events}));
  return {...result,noticeStatus:notice.status,noticeEvents:notice.events.length+(system||0)};
 }catch(e){return {...result,noticeStatus:"NOTICE_PERSIST_REVIEW"};}
}
function novelV6RuntimeNotices06(){
 const p=PropertiesService.getScriptProperties(),c=JSON.parse(p.getProperty("NOVEL_V6_RUNTIME_CONFIG")||"null");
 if(!c||c.writerId!==ScriptApp.getScriptId()||c.isolated!==true)return {status:"NOTICE_CONFIG_REQUIRED",overall:"PARTIAL"};
 const raw=v6NoticeDecode06(p.getProperty("NOVEL_V6_NOTICE_06"));
 // Reuse the validator without changing persistent state.
 const state=v6NoticeUpdate06(raw,{lane:"SYSTEM",status:"NO_DUE_WORK",attempt:0},Date.now()).state;
 return v6NoticeView06(state);
}
function testV6Notices06(){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},fail=f=>{try{f();return false}catch(e){return true}};
 let s=null,t=100;const run=(status,attempt,extra={})=>{const r=v6NoticeUpdate06(s,{lane:"DRIVE",status,attempt,...extra},++t);s=r.state;return r};
 ok("first failure persistent notice",run("PROVIDER_DEFERRED",1).events.length===1&&s.active["DRIVE:PROVIDER"].count===1);
 ok("repeat failure deduplicates",run("PROVIDER_DEFERRED",2).events.length===0&&s.active["DRIVE:PROVIDER"].count===2);
 ok("replayed older attempt does not mutate",!run("PROVIDER_DEFERRED",1).changed);
 ok("idle cannot claim recovery",run("NO_DUE_WORK",3).events.length===0&&!!s.active["DRIVE:PROVIDER"]);
 ok("positive execution evidence recovers lane episode",run("REPRESENTATION_AT_ROUTE",4,{executionVerified:true}).events[0].event==="RECOVERED"&&!s.active["DRIVE:PROVIDER"]);
 ok("new failure after recovery new episode",run("PROVIDER_DEFERRED",5).events.length===1);
 ok("conflict and pending coexist",run("DESTINATION_COLLISION",6).events.length===1&&run("PRIVATE_VERIFIED_PLACEMENT_PENDING",7).events.length===1);
 run("REPRESENTATION_AT_ROUTE",8,{executionVerified:true});
 ok("single file success never resolves pending or conflict",!!s.active["DRIVE:CONFLICT"]&&!!s.active["DRIVE:PENDING"]);
 run("REPRESENTATION_AT_ROUTE",9,{resolvedKinds:["PENDING","CONFLICT"]});
 ok("unverified scope decision refused",!!s.active["DRIVE:CONFLICT"]&&!!s.active["DRIVE:PENDING"]);
 run("REPRESENTATION_AT_ROUTE",10,{scopeEvidenceVerified:true,resolvedKinds:["PENDING"]});
 ok("only evidence scoped category resolved",!s.active["DRIVE:PENDING"]&&!!s.active["DRIVE:CONFLICT"]);
 ok("configuration requires separate verified recovery",run("PUBLICATION_APPROVAL_REQUIRED",11).events.length===1&&run("REPRESENTATION_AT_ROUTE",12,{executionVerified:true}).events.length===0&&!!s.active["DRIVE:CONFIG"]);
 ok("config evidence closes just config",run("REPRESENTATION_AT_ROUTE",13,{configVerified:true}).events.length===1&&!s.active["DRIVE:CONFIG"]);
 for(let i=14;i<60;i++)run(i%2?"PROVIDER_DEFERRED":"REPRESENTATION_AT_ROUTE",i,{executionVerified:i%2===0});
 ok("bounded event history",s.events.length===16&&s.seq>16&&JSON.stringify(s).length<9000);
 s.active["DRIVE:CONFLICT"].privateId="SECRET_ID";s.events[0].privateText="SECRET_TEXT";
 const view=run("PRIVATE_VERIFIED_PLACEMENT_PENDING",60,{privatePath:"SECRET_PATH"});
 ok("state and view redact arbitrary data",!JSON.stringify(view).includes("SECRET")&&!JSON.stringify(v6NoticeView06(s)).includes("SECRET"));
 ok("Chinese actionable and always partial",v6NoticeView06(s).complete===false&&v6NoticeView06(s).active.every(x=>x.action.includes("。")));
 ok("unrecognized lane rejected",fail(()=>v6NoticeUpdate06(s,{lane:"SECRET",status:"STEP_OK",attempt:1},t)));
 ok("malformed state fails closed",fail(()=>v6NoticeUpdate06({...s,seq:-1},{lane:"DRIVE",status:"STEP_OK",attempt:61},t)));
 let disk=null,writes=0;const env={atomic:f=>f(),current:()=>true,now:()=>100,read:()=>disk,write:x=>{disk=JSON.parse(JSON.stringify(x));writes++}};
 const obs={lane:"MIRROR",status:"DESTINATION_COLLISION",attempt:1};
 ok("persistent first event readback",v6NoticePersist06(env,obs).events.length===1&&writes===1);
 ok("lost response retry dedup",v6NoticePersist06(env,obs).events.length===0&&writes===1);
 ok("revoked configuration prevents write",v6NoticePersist06({...env,current:()=>false},{...obs,attempt:2}).status==="NOTICE_CONFIG_CHANGED"&&writes===1);
 ok("failed readback never reports success",fail(()=>v6NoticePersist06({...env,write:()=>{}},{...obs,attempt:2})));
 const extreme={schema:1,seq:Number.MAX_SAFE_INTEGER,active:{},events:[],last:{}};
 for(const lane of Object.keys(V6_NOTICE_LANES_06)){extreme.last[lane]=Number.MAX_SAFE_INTEGER;for(const kind of Object.keys(V6_NOTICE_KINDS_06))extreme.active[lane+":"+kind]={lane,kind,since:Number.MAX_SAFE_INTEGER,last:Number.MAX_SAFE_INTEGER,count:Number.MAX_SAFE_INTEGER};}
 for(let i=0;i<16;i++)extreme.events.push({seq:Number.MAX_SAFE_INTEGER-i,lane:"SYSTEM",kind:"TECHNICAL",event:"OPEN",at:Number.MAX_SAFE_INTEGER});
 const compact=v6NoticeEncode06(extreme);
 ok("maximum incident set fits provider property size",compact.length<=8000&&JSON.stringify(v6NoticeDecode06(compact))===JSON.stringify(extreme));
 ok("invalid encoded lane fails closed",fail(()=>v6NoticeDecode06(compact.replace('"a":[[0,','"a":[[99,'))));
 return out;
}

function testV6SystemNoticePrerequisites06(){
 const t=[],ok=(name,v)=>{if(!v)throw Error(name);t.push(name)},status=v6RuntimePrerequisiteStatus06;
 ok("early runtime control install is a system notice",status(true,false,null,null,true)==="PRIVATE_CONTROL_INSTALL_PENDING");
 ok("early bootstrap and native and reading setup classified",status(false,false,{schema:1,next:1},null,true)==="BOOTSTRAP_REVIEW_REQUIRED"&&status(false,false,null,{schema:1,next:2},true)==="NATIVE_SETUP_REQUIRED"&&status(false,false,null,null,false)==="READING_SETUP_REQUIRED");
 let s=v6NoticeUpdate06(null,{lane:"SYSTEM",status:"READING_SETUP_REQUIRED",attempt:1},1).state;
 s=v6NoticeUpdate06(s,{lane:"SYSTEM",status:"RUNTIME_BUSY",attempt:2},2).state;
 ok("busy is not evidence of configuration recovery",!!s.active["SYSTEM:CONFIG"]);
 const ready=status(false,false,{schema:1,next:8},{schema:1,next:4},true);
 const z=v6NoticeUpdate06(s,{lane:"SYSTEM",status:"SYSTEM_PREREQUISITES_READY",attempt:3,configVerified:ready===null},3);
 ok("explicit setup readiness resolves system configuration episode only",ready===null&&!z.state.active["SYSTEM:CONFIG"]&&z.events.length===1&&z.events[0].event==="RECOVERED");
 const q=v6SafePrivateProjectProgress09({privateProjectProgress:{attempted:2,verified:1,lastStatus:"PRIVATE_PROJECT_REVIEW",secret:"private"}},s=>s);
 ok("project health separates staged raw and target proof",q.attempted===2&&q.verified===1&&q.freshFullScopeVerified===false&&!JSON.stringify(q).includes("private"));
 return t;
}

/* Private journal-backed work health. Count current pending operations and
 * live conflict/RAW holds only, never stale historical hold receipts as new
 * incidents. No paths, IDs, version content or decisions leave the store.
 * An empty/partial scan is not scope-wide proof of resolution. */
function v6WorkspaceNoticeCounts(S,io,c){
 const C=S.canonical,Q="v6_workspace_decision_queue",P="v6_workspace_dispatch_preview",A="v6_workspace_author_writer",same=(a,b)=>C(a)===C(b);
 if(!io.current(c)||!io.readApproved(c))return null;
 const q=S.build(io,Q).load(),p=S.build(io,P).load(),a=S.build(io,A).load();
 if(!q||q.state.binding!==c.binding||q.state.policyPin!==c.policyPin||q.state.catalogRevision!==c.revision||q.state.catalogCommit!==c.gitCommit||q.state.catalogRoot!==c.gitRoot)return null;
 const matches=x=>x&&x.state.binding===c.binding&&x.state.policyPin===c.policyPin;
 let pending=0,conflict=0,identity=0,scopeReview=0,rawReverse=0,prepared=0,admitted=0;
 if(a){for(const r of Object.values(a.state.rows)){if(["PENDING","READBACK"].includes(r.phase))pending++;else if(r.phase==="PREPARED")prepared++;else if(r.phase==="ADMITTED")admitted++;}if(!matches(a))scopeReview++;}
 for(const [k,r] of Object.entries(q.state.rows)){
  if(r.status==="CONFLICT_REVIEW")conflict++;
  if(r.identityReviewRequired===true)identity++;
  if(r.scopeReviewRequired===true)scopeReview++;
  const z=matches(p)?p.state.rows[k]:null;
  if(r.status==="ACTION_CANDIDATE"&&z?.route==="RAW_REVERSE_HOLD"&&z.fingerprint===r.fingerprint&&z.queueObservationDigest===r.lastObservation?.digest)rawReverse++;
 }
 if(!io.current(c)||!io.readApproved(c)||!same(io.head(Q),q.ptr)||!same(io.head(P),p?.ptr||null)||!same(io.head(A),a?.ptr||null))return null;
 return {pending,conflict,identity,scopeReview,rawReverse,prepared,admitted};
}
function v6WorkspaceNoticeRecord(env,counts){
 if(!counts||!["pending","conflict","identity","scopeReview","rawReverse","prepared","admitted"].every(k=>Number.isSafeInteger(counts[k])&&counts[k]>=0))return {status:"WORKSPACE_NOTICE_EVIDENCE_REQUIRED",events:0};
 return env.atomic(()=>{
  if(!env.current())return {status:"WORKSPACE_NOTICE_SCOPE_CHANGED",events:0};
  let s=env.read(),changed=false,events=0;
  const statuses=[...(counts.pending?["AUTHOR_TRANSACTION_PENDING_REVIEW"]:[]),...(counts.conflict||counts.identity||counts.scopeReview||counts.rawReverse?["WORKSPACE_CONFLICT_REVIEW"]:[])];
  for(const status of statuses){
   const now=env.now(),attempt=Math.max(now,(s?.last?.WORKSPACE_AUTHOR||0)+1);
   const z=v6NoticeUpdate06(s,{lane:"WORKSPACE_AUTHOR",status,attempt},now);
   s=z.state;changed=changed||z.changed;events+=z.events.length;
  }
  if(changed){if(!env.current())return {status:"WORKSPACE_NOTICE_SCOPE_CHANGED",events:0};env.write(s);if(v6NoticeEncode06(env.read())!==v6NoticeEncode06(s))throw Error("WORKSPACE_NOTICE_READBACK");}
  return {status:"WORKSPACE_NOTICE_RECORDED",events};
 });
}
function testV6WorkspaceNotices(S){
 const a=[],ok=(n,v)=>{if(!v)throw Error(n);a.push(n)},C=S.canonical;
 let disk=null,active=true,t=10,writes=0;
 const env={atomic:fn=>fn(),current:()=>active,read:()=>disk,write:x=>{disk=JSON.parse(JSON.stringify(x));writes++;},now:()=>++t};
 const base={pending:1,conflict:1,identity:0,scopeReview:0,rawReverse:0,prepared:3,admitted:4};
 ok("both unknown pending and conflict generate private episodes",v6WorkspaceNoticeRecord(env,base).events===2&&disk.active["WORKSPACE_AUTHOR:PENDING"]&&disk.active["WORKSPACE_AUTHOR:CONFLICT"]);
 ok("repeated hold observations do not create another event",v6WorkspaceNoticeRecord(env,base).events===0&&disk.seq===2);
 ok("idle snapshot does not claim resolution",v6WorkspaceNoticeRecord(env,{...base,pending:0,conflict:0}).events===0&&disk.seq===2&&disk.active["WORKSPACE_AUTHOR:PENDING"]&&disk.active["WORKSPACE_AUTHOR:CONFLICT"]);
 active=false;const before=writes;ok("revoked scope prevents notification changes",v6WorkspaceNoticeRecord(env,base).status==="WORKSPACE_NOTICE_SCOPE_CHANGED"&&writes===before);active=true;
 ok("missing evidence never becomes recovery",v6WorkspaceNoticeRecord(env,null).status==="WORKSPACE_NOTICE_EVIDENCE_REQUIRED");
 const legacy=v6NoticeUpdate06(null,{lane:"DRIVE",status:"PROVIDER_DEFERRED",attempt:1},1).state,encoded=JSON.parse(v6NoticeEncode06(legacy));encoded.l.pop();
 ok("old notification encoding remains readable after appended lane",C(v6NoticeDecode06(JSON.stringify(encoded)))===C(legacy));
 ok("compact notification still omits private input data",!JSON.stringify(v6NoticeView06(disk)).includes("SECRET_PATH"));
 return a;
}
