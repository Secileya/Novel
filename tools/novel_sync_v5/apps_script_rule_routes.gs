/* V3 route-control adapter candidate. No triggers, no automatic writes, no publication grant.
 * Append with rule_upgrade_core.js to a private V3-derived test build only.
 * Existing V3 production functions are not replaced here.
 */
function nsRuleUpgradeMeta_(id) {
  return JSON.parse(nsFetch_('https://www.googleapis.com/drive/v3/files/'+encodeURIComponent(id)+'?fields=id,name,mimeType,parents,version,size,ownedByMe,shared,trashed,driveId', 'get', undefined, true).getContentText());
}
function nsRuleUpgradeReadTable_(c) {
  var p=PropertiesService.getScriptProperties(), id=p.getProperty('NOVEL_RULE_TABLE_ID');
  if(!id)throw Error('ROUTE_BINDING_REQUIRED');
  var prior=c.state.ruleUpgradeAcceptedSeal||null;
  return readReviewedRouteTable({
    meta:nsRuleUpgradeMeta_,
    read:function(id){
      var r=nsStableRead_(id),digest=Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,r.bytes).map(function(v){return ('0'+((v+256)%256).toString(16)).slice(-2)}).join('');
      return {text:nsText_(r.bytes),bytes:r.bytes.length,digest:digest};
    }
  },NovelRuleUpgrade,{fileId:id,controlFolderId:c.state.controlFolder},prior);
}
// Read-only entrypoint: do not modify V3 routes/watch/state or grant public writes.
// This diagnostic checks the actual private table and returns only revision/count.
function novelRuleUpgradeInspectTable(){
  var lock=LockService.getScriptLock();
  if(!lock.tryLock(1000))return {status:'LOCK_BUSY'};
  try{nsIdentity_();var c=nsLoad_(),t=nsRuleUpgradeReadTable_(c);return {status:'PRIVATE_ROUTE_TABLE_READBACK',revision:t.table.revision,count:t.table.rules.length,authority:t.authority};}
  finally{lock.releaseLock();}
}

/* V6 separate continuing-scope control reader candidate. Does not configure grants. */
function novelV6ReadScopePolicy_(held,initialize){
 // Caller owns the single script writer lock; no nested lock or trigger.
 if(typeof held!=="function"||held()!==true)throw Error("V6_SCOPE_LOCK_REQUIRED");
 const props=PropertiesService.getScriptProperties(),binding=JSON.parse(props.getProperty("NOVEL_V6_SCOPE_POLICY_BINDING")||"null");
 if(!binding||binding.writerId!==ScriptApp.getScriptId())throw Error("V6_SCOPE_WRITER_REQUIRED");
 const key="NOVEL_V6_PUBLIC_SCOPE_SEAL";
 const digest=bytes=>Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,bytes).map(x=>((x+256)%256).toString(16).padStart(2,"0")).join("");
 const io={
  held,meta:id=>novelV5Call_("drive",()=>Drive.Files.get(id,{fields:"id,name,mimeType,parents,version,size,ownedByMe,shared,trashed,driveId",supportsAllDrives:true})),
  ownerOnly:id=>{const p=novelV5Call_("drive",()=>Drive.Permissions.list(id,{fields:"nextPageToken,permissions(type,role)",supportsAllDrives:true}));return !p.nextPageToken&&Array.isArray(p.permissions)&&p.permissions.length===1&&p.permissions[0].type==="user"&&p.permissions[0].role==="owner";},
  read:id=>{const blob=novelV5Call_("blob",()=>DriveApp.getFileById(id).getBlob()),bytes=blob.getBytes();if(bytes.length>1048576)throw Error("V6_SCOPE_POLICY_SIZE");return {text:blob.getDataAsString("UTF-8"),bytes:bytes.length,digest:digest(bytes)};},
  digestText:s=>digest(Utilities.newBlob(s,"application/json").getBytes()),
  getSeal:()=>JSON.parse(props.getProperty(key)||"null"),
  setSeal:s=>{if(!held())throw Error("V6_SCOPE_LOCK_REQUIRED");props.setProperty(key,JSON.stringify(s));}
 };
 const current=createV6ScopeAuthority().readSealedPolicy(io,binding,initialize===true);
 if(props.getProperty("NOVEL_V6_SCOPE_POLICY_BINDING")===null||JSON.stringify(JSON.parse(props.getProperty("NOVEL_V6_SCOPE_POLICY_BINDING")))!==JSON.stringify(binding))throw Error("V6_SCOPE_BINDING_CHANGED");
 return current;
}

/* V6 independent sealed route reader; no installation or authority changes. */
function readV6SealedRouteTable(read,core,io,binding,initialize=false){
 const canonical=x=>x===null||typeof x!=="object"?JSON.stringify(x):Array.isArray(x)?"["+x.map(canonical).join(",")+"]":"{"+Object.keys(x).sort().map(k=>JSON.stringify(k)+":"+canonical(x[k])).join(",")+"}";
 if(typeof io.held!=="function"||io.held()!==true||!binding||binding.writerId!==io.writerId())throw Error("V6_ROUTE_WRITER_LOCK");
 const prior=io.getSeal();
 if(!prior&&initialize!==true)throw Error("V6_ROUTE_SEAL_MISSING");
 if(prior&&initialize===true)throw Error("V6_ROUTE_ALREADY_INITIALIZED");
 if(prior&&prior.writerId!==binding.writerId)throw Error("V6_ROUTE_SEAL_WRITER");
 const current=read({
  meta:k=>{const m=io.meta(k);if(io.ownerOnly(k)!==true)throw Error("V6_ROUTE_PRIVATE_PERMISSIONS");return m;},
  read:k=>{const r=io.read(k);if(!r||typeof r.text!=="string"||r.digest!==io.digestText(r.text))throw Error("V6_ROUTE_DIGEST");return r;}
 },core,binding,prior);
 const seal={...current.seal,writerId:binding.writerId};
 if(io.held()!==true||canonical(io.getSeal())!==canonical(prior))throw Error("V6_ROUTE_SEAL_RACE");
 if(!prior||canonical(prior)!==canonical(seal)){
  io.setSeal(seal);
  if(canonical(io.getSeal())!==canonical(seal))throw Error("V6_ROUTE_SEAL_READBACK");
 }
 return {...current,seal};
}

function novelV6ReadRouteTable_(held,initialize){
 if(typeof held!=="function"||held()!==true)throw Error("V6_ROUTE_WRITER_LOCK");
 const props=PropertiesService.getScriptProperties(),name="NOVEL_V6_ROUTE_TABLE_BINDING",w=v6EffectivePrivateControl(props,name,ScriptApp.getScriptId()),b=w.binding,key="NOVEL_V6_ROUTE_TABLE_SEAL";
 if(w.active&&initialize===true)throw Error("V6_CONTROL_ALREADY_ACTIVE");
 if(!b||b.writerId!==ScriptApp.getScriptId())throw Error("V6_ROUTE_WRITER");
 const digest=bytes=>Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,bytes).map(x=>((x+256)%256).toString(16).padStart(2,"0")).join("");
 const current=readV6SealedRouteTable(readReviewedRouteTable,createRuleCore(),{
  held,writerId:()=>ScriptApp.getScriptId(),
  meta:k=>v6CheckPrivateControlFolder(w,novelV5Call_("drive",()=>Drive.Files.get(k,{fields:"id,name,mimeType,parents,version,size,ownedByMe,shared,trashed,driveId",supportsAllDrives:true}))),
  ownerOnly:k=>{const p=novelV5Call_("drive",()=>Drive.Permissions.list(k,{fields:"nextPageToken,permissions(type,role)",supportsAllDrives:true}));return !p.nextPageToken&&Array.isArray(p.permissions)&&p.permissions.length===1&&p.permissions[0].type==="user"&&p.permissions[0].role==="owner";},
  read:k=>{const b=novelV5Call_("blob",()=>DriveApp.getFileById(k).getBlob()),bytes=b.getBytes();if(bytes.length>1048576)throw Error("V6_ROUTE_SIZE");return {text:b.getDataAsString("UTF-8"),bytes:bytes.length,digest:digest(bytes)};},
  digestText:s=>digest(Utilities.newBlob(s,"application/json").getBytes()),
  getSeal:()=>w.active?w.active.routeSeal:JSON.parse(props.getProperty(key)||"null"),setSeal:v=>{if(!held()||w.active)throw Error("V6_ROUTE_WRITER_LOCK");props.setProperty(key,JSON.stringify(v));}
 },b,initialize===true);
 if(!w.current()||held()!==true||w.active&&NovelV5Store.canonical(current.seal)!==NovelV5Store.canonical(w.active.routeSeal))throw Error("V6_ROUTE_BINDING_CHANGED");
 return current;
}

function testV6SealedRoutes(make,read,core){
 const tests=[],ok=(n,f)=>{if(!f())throw Error(n);tests.push(n)},fails=f=>{try{f();return false}catch(e){return true}};
 const hash=s=>{let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return (h>>>0).toString(16).padStart(8,"0").repeat(8);};
 const binding={fileId:"routes",controlFolderId:"control",writerId:"writer"};
 function fixture(){let f={seal:null,held:true,approved:true,version:"1",table:{schema:1,revision:1,rules:[]},wrongDigest:false};const data=()=>JSON.stringify(f.table);
  f.io={held:()=>f.held,writerId:()=>"writer",getSeal:()=>f.seal,setSeal:s=>{f.seal=s;},meta:k=>({id:k,version:f.version,name:k==="routes"?"NOVEL_RULE_ROUTES.json":"control",mimeType:k==="routes"?"application/json":"application/vnd.google-apps.folder",parents:k==="routes"?["control"]:["root"],ownedByMe:true,shared:false,trashed:false,size:String(data().length)}),ownerOnly:()=>f.approved,read:()=>({text:data(),bytes:data().length,digest:f.wrongDigest?"f".repeat(64):hash(data())}),digestText:hash};
  f.run=(init=false)=>make(read,core,f.io,binding,init);return f;}
 ok("first route seal requires explicit initialization",()=>{let f=fixture();return fails(()=>f.run())&&f.run(true).seal.revision===1&&fails(()=>f.run(true));});
 ok("new approved route revision read and seal without reinstall",()=>{let f=fixture();f.run(true);f.table.revision=2;f.version="2";return f.run().seal.revision===2&&f.seal.revision===2;});
 ok("rollback or same revision changed content blocked",()=>{let f=fixture();f.run(true);f.table.revision=2;f.run();f.table.revision=1;if(!fails(()=>f.run()))return false;f.table.revision=2;f.table.note="different";return fails(()=>f.run());});
 ok("missing seal after initialization never silently accepted",()=>{let f=fixture();f.run(true);f.seal=null;return fails(()=>f.run());});
 ok("owner-only permissions and actual bytes digest required",()=>{let f=fixture();f.approved=false;if(!fails(()=>f.run(true)))return false;f.approved=true;f.wrongDigest=true;return fails(()=>f.run(true));});
 ok("no writer lock or seal persistence failure stops",()=>{let f=fixture();f.held=false;if(!fails(()=>f.run(true)))return false;f.held=true;f.io.setSeal=()=>{};return fails(()=>f.run(true));});
 return tests;
}
