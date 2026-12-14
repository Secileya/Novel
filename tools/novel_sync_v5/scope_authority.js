/* Reusable publication policy. No live grants configured here.
 * Policy and evidence must come from trusted owner-controlled storage and adapters.
 * A model, filename, quoted declaration or root placement cannot authorize publication.
 */
var NovelV5Authority=(function(){
'use strict';
var hash=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
var str=x=>typeof x==='string'&&x.length>0;
function issue(V,registry,policy,source,classification,rep,e){
 V.validate(registry);var key=V.key(source);
 function deny(reason){return {status:'PRIVATE_PENDING',reason};}
 if(!policy||policy.schema!==1||!Number.isSafeInteger(policy.revision)||!Array.isArray(policy.rules)||!e||!rep||!hash(rep.sha256)||!str(rep.label)||!str(rep.mime)||!str(source.version))return deny('POLICY_OR_EVIDENCE_MISSING');
 if(!classification||!['IDENTIFIED','NEW_PROJECT'].includes(classification.status))return deny('CLASSIFICATION_UNRESOLVED');
 var target=classification.projectId?'project:'+classification.projectId:'new:'+String(classification.title||'').normalize('NFKC').trim().toLowerCase();
 if(classification.projectId&&!registry.projects.some(p=>p.id===classification.projectId))return deny('PROJECT_UNKNOWN');
 if(!classification.projectId&&!classification.title)return deny('PROJECT_UNKNOWN');
 if(e.liveVerified!==true||e.key!==key||e.version!==source.version||e.digest!==rep.sha256||e.label!==rep.label||e.mime!==rep.mime||e.scope!=='creative'||e.derived||e.privateData||e.credentials||e.thirdPartyOriginal)return deny('LIVE_SOURCE_OR_SCOPE_UNVERIFIED');
 if(!e.screening||e.screening.passed!==true||e.screening.sha256!==rep.sha256||e.screening.label!==rep.label||e.screening.mime!==rep.mime)return deny('SCREENING_UNVERIFIED');
 if(e.ancestryVerified!==true||!Array.isArray(e.ancestors))return deny('ANCESTRY_UNVERIFIED');
 var denied=policy.rules.some(r=>r.effect==='deny'&&r.provider===source.provider&&r.scope===source.scope&&(r.sourceId===source.id||r.folderId&&e.ancestors.includes(r.folderId)));
 if(denied)return deny('EXPLICIT_DENY');
 var matches=policy.rules.filter(r=>r.effect==='allow'&&r.ownerApproved===true&&r.provider===source.provider&&r.scope===source.scope&&
  (r.sourceId===source.id||r.folderId&&e.ancestors.includes(r.folderId))&&Array.isArray(r.targets)&&r.targets.includes(target)&&
  Array.isArray(r.mimes)&&r.mimes.includes(rep.mime)&&(!r.maxBytes||rep.bytes<=r.maxBytes));
 // Same hash already in the correct public project can be verified without a new public write.
 // It is not an authorization to publish other representations, changed bytes or metadata.
 if(matches.length!==1)return deny(matches.length?'AMBIGUOUS_POLICY':'NO_APPROVED_SCOPE');
 return {status:'GRANT_ISSUED',grant:{allowed:true,key,version:source.version,sha256:rep.sha256,label:rep.label,mime:rep.mime,target,registryRevision:registry.revision,policyRevision:policy.revision,ruleId:matches[0].id}};
}
return {issue};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=NovelV5Authority;

/* V6 adaptation: continuing owner scope -> exact fresh grant. Historical V5 authority remains available. */
// Non-text publication requires an explicit review of the exact immutable
// source version and exported/downloaded bytes. A folder grant alone is never
// sufficient, and a changed image or regenerated DOCX must be reviewed again.
function v6ExactBinaryType59(representation,mime){
 const docx="application/vnd.openxmlformats-officedocument.wordprocessingml.document";
 return representation==="NATIVE_DOCX"?mime===docx:representation==="RAW"&&["image/png","image/jpeg","image/gif","image/webp","image/svg+xml","application/pdf",docx,"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet","application/vnd.openxmlformats-officedocument.presentationml.presentation","application/zip","application/x-zip-compressed","application/octet-stream"].includes(mime);
}
function v6ExactBinaryReview59(rule,stage,metadataOnly=false){
 if(!rule||rule.effect!=="allow"||rule.privateDataScopeApproved!==true||!stage||!v6ExactBinaryType59(stage.representation,stage.mime)||!Array.isArray(rule.exactBinaryReviews))return null;
 const matches=rule.exactBinaryReviews.filter(r=>r.sourceId===stage.sourceId&&r.sourceVersion===stage.sourceVersion&&r.path===stage.path&&r.representation===stage.representation&&r.mime===stage.mime&&r.contentReviewed===true&&r.privateDataReviewed===true&&r.thirdPartyRightsReviewed===true&&r.metadataReviewed===true&&r.bytes<=rule.maxBytes&&(!metadataOnly?r.bytes===stage.bytes&&r.sha256===stage.sha256:stage.bytes===undefined||r.bytes===stage.bytes));
 return matches.length===1?matches[0]:null;
}

/* Private discovery is not publication. A later sealed owner review binds
 * the exact preserved route and full lineage, without changing Canon or paths. */
function v6DiscoveryReviewShape02(x){
 const id=v=>typeof v==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(v);
 return !!(x&&Object.keys(x).sort().join(",")==="anchor,destination,ownerApproved"&&x.ownerApproved===true&&typeof x.destination==="string"&&x.destination.startsWith("小說/")&&x.destination.includes("/Drive來源保全_非正史/")&&Array.isArray(x.anchor)&&x.anchor.length<=32&&new Set(x.anchor.map(a=>a?.id)).size===x.anchor.length&&x.anchor.every(a=>a&&Object.keys(a).sort().join(",")==="id,name,parentId"&&id(a.id)&&id(a.parentId)&&typeof a.name==="string"&&a.name.length>0));
}
function v6DiscoveryReviewMatches02(g,r,ancestors,root){
 if(!g||!r||!r.key?.startsWith("auto02_")||r.key!=="auto02_"+r.sourceId||r.edition!=="unselected"||r.layout!=="plain"||!v6DiscoveryReviewShape02(g.discoveryReview)||g.routeKey!==r.key||g.kind!==r.kind||g.sourceId!==r.sourceId||g.parentId!==r.parentId||g.sourceName!==r.sourceName||g.projectId!==r.projectId||g.lineId!==r.lineId||g.descendants!==(r.kind==="folder"&&r.descendants==="preserve")||g.discoveryReview.destination!==r.destination||g.destinationPrefix!==(r.kind==="file"?r.destination.slice(0,r.destination.lastIndexOf("/")):r.destination)||!Array.isArray(r.discoveryAnchor)||!Array.isArray(ancestors))return false;
 const eq=(a,z)=>a?.id===z?.id&&a?.name===z?.name&&a?.parentId===z?.parentId;
 const reviewed=g.discoveryReview.anchor,a=r.discoveryAnchor;
 if(reviewed.length!==a.length||!a.every((x,i)=>eq(x,reviewed[i])))return false;
 if(a.length?a[a.length-1].parentId!==root:r.kind!=="file"||r.parentId!==root)return false;
 const start=r.kind==="file"?0:ancestors.findIndex(x=>x.id===r.sourceId);
 return start>=0&&ancestors.length-start===a.length&&a.every((x,i)=>eq(x,ancestors[start+i]));
}
function createV6ScopeAuthority(){
 const id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),hash=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),ver=x=>typeof x==="string"&&/^[0-9]{1,40}$/.test(x);
 const path=x=>typeof x==="string"&&x.startsWith("小說/")&&x.length<=1800&&x.split("/").every(p=>p&&p!=="."&&p!==".."&&!p.startsWith(".")&&!/[\\\u0000-\u001f\u007f]/.test(p));
 const safeDestination=x=>path(x)&&!/(?:^|\/)(?:AGENTS\.md|tools|99_歷史版本|待審原件|核驗清冊|[^/]*衍生閱讀[^/]*)(?:\/|$)|credential|password|secret|api[_ -]?key|oauth|憑證|帳密/i.test(x);
 const nativeKeys=["RAW","NATIVE_TEXT","NATIVE_DOCX"];
 function validate(p){
  if(!p||p.schema!==1||p.repository!=="Secileya/Novel"||p.branch!=="main"||!Number.isSafeInteger(p.revision)||p.revision<1||!Array.isArray(p.rules)||p.rules.length>2000)throw Error("V6_SCOPE_POLICY");
  const seen=new Set();
  for(const r of p.rules){
   if(!r||!id(r.id)||seen.has(r.id)||!["allow","deny"].includes(r.effect)||!["file","folder"].includes(r.kind)||!id(r.sourceId)||typeof r.descendants!=="boolean"||r.kind==="file"&&r.descendants)throw Error("V6_SCOPE_RULE");
   seen.add(r.id);
   if(r.effect==="deny")continue;
   if(r.discoveryReview!==undefined&&(!r.routeKey?.startsWith("auto02_")||!v6DiscoveryReviewShape02(r.discoveryReview)||!safeDestination(r.discoveryReview.destination)))throw Error("V6_DISCOVERY_PUBLIC_REVIEW");
   if(r.conflictArchiveApproved!==undefined&&typeof r.conflictArchiveApproved!=="boolean")throw Error("V6_SCOPE_CONFLICT_POLICY");
   if(r.exactBinaryReviews!==undefined){
    if(!Array.isArray(r.exactBinaryReviews)||r.exactBinaryReviews.length>1000)throw Error("V6_BINARY_REVIEW_LIST");
    const keys=new Set();
    for(const x of r.exactBinaryReviews){
     if(!x||Object.keys(x).sort().join(",")!==["sourceId","sourceVersion","path","representation","mime","bytes","sha256","contentReviewed","privateDataReviewed","thirdPartyRightsReviewed","metadataReviewed"].sort().join(",")||!id(x.sourceId)||!ver(x.sourceVersion)||!safeDestination(x.path)||!x.path.startsWith(r.destinationPrefix+"/")||!v6ExactBinaryType59(x.representation,x.mime)||!r.representations?.includes(x.representation)||!r.mimes?.includes(x.mime)||!Number.isSafeInteger(x.bytes)||x.bytes<1||x.bytes>r.maxBytes||!hash(x.sha256)||x.contentReviewed!==true||x.privateDataReviewed!==true||x.thirdPartyRightsReviewed!==true||x.metadataReviewed!==true||r.kind==="file"&&x.sourceId!==r.sourceId)throw Error("V6_BINARY_REVIEW_INVALID");
     const key=JSON.stringify([x.sourceId,x.sourceVersion,x.representation,x.path]);if(keys.has(key))throw Error("V6_BINARY_REVIEW_DUPLICATE");keys.add(key);
    }
   }
   if(r.ownerApproved!==true||r.futureAuthorContentApproved!==true||r.publicMetadataApproved!==true||r.authorRightsScopeApproved!==true||!id(r.projectId)||!id(r.lineId)||!id(r.routeKey)||!id(r.parentId)||typeof r.sourceName!=="string"||!r.sourceName||!safeDestination(r.destinationPrefix)||!Array.isArray(r.representations)||!r.representations.length||r.representations.some(x=>!nativeKeys.includes(x))||!Array.isArray(r.mimes)||!r.mimes.length||r.mimes.some(x=>typeof x!=="string"||!x||x.startsWith("application/vnd.google-apps."))||!Number.isSafeInteger(r.maxBytes)||r.maxBytes<1||r.maxBytes>20*1024*1024)throw Error("V6_SCOPE_OWNER_APPROVAL");
  }
  return p;
 }
 function issue(policy,seal,stage,e){
  const deny=reason=>({status:"PRIVATE_PENDING",reason,grant:null});
  validate(policy);
  if(!seal||seal.revision!==policy.revision||!hash(seal.digest)||!stage||stage.authority!=="PRIVATE_STAGE_ONLY"||!id(stage.sourceId)||!ver(stage.sourceVersion)||!hash(stage.sha256)||!safeDestination(stage.path)||!nativeKeys.includes(stage.representation)||!Number.isSafeInteger(stage.bytes)||stage.bytes<0||typeof stage.mime!=="string")return deny("SOURCE_OR_POLICY");
  if(!e||e.liveVerified!==true||e.ancestryVerified!==true||e.sourceId!==stage.sourceId||e.sourceVersion!==stage.sourceVersion||e.sha256!==stage.sha256||e.bytes!==stage.bytes||e.mime!==stage.mime||e.representation!==stage.representation||e.path!==stage.path||e.provider!=="drive"||e.scope!=="user"||e.managedArtifact!==false||e.privateData!==false||e.credentials!==false||e.thirdPartyOriginal!==false||e.parallelPathApproved!==true||!Array.isArray(e.ancestors)||!e.ancestors.length&&(!id(e.rootId)||e.source?.parentId!==e.rootId||e.sourceId===e.rootId)||e.ancestors.some(x=>!x||!id(x.id)||!id(x.parentId)||typeof x.name!=="string")||new Set(e.ancestors.map(x=>x.id)).size!==e.ancestors.length||e.ancestors.some((x,i)=>i>0&&e.ancestors[i-1].parentId!==x.id)||!e.source||e.source.id!==stage.sourceId||e.source.version!==stage.sourceVersion||e.source.parentId!==(e.ancestors[0]?.id||e.rootId)||typeof e.source.name!=="string")return deny("LIVE_SOURCE_EVIDENCE");
  const s=e.screening;
  if(!s||s.passed!==true||s.sha256!==stage.sha256||s.mime!==stage.mime||s.representation!==stage.representation||s.bytes!==stage.bytes)return deny("SCREENING_REQUIRED");
  const r=e.route;
  if(!r||r.status!=="ROUTED"||r.authority!=="ROUTING_ONLY"||!Number.isSafeInteger(r.revision)||r.revision<1||!id(r.routeKey)||!id(r.projectId)||!id(r.lineId)||!(stage.path===r.path&&stage.representation===r.representation||stage.representation==="NATIVE_DOCX"&&r.representation==="NATIVE_TEXT"&&r.path.endsWith(".txt")&&stage.path===r.path.slice(0,-4)+".docx"))return deny("ROUTE_EVIDENCE");
  const match=x=>x.kind==="file"?x.sourceId===e.source.id:e.ancestors.some((a,i)=>a.id===x.sourceId&&(x.descendants||i===0));
  if(policy.rules.some(x=>x.effect==="deny"&&match(x)))return deny("EXPLICIT_DENY");
  const matches=policy.rules.filter(x=>{
   if(x.effect!=="allow"||!match(x)||x.projectId!==r.projectId||x.lineId!==r.lineId||x.routeKey!==r.routeKey||!stage.path.startsWith(x.destinationPrefix+"/")||!x.representations.includes(stage.representation)||!x.mimes.includes(stage.mime)||stage.bytes>x.maxBytes)return false;
   const a=x.kind==="file"?e.source:e.ancestors.find(a=>a.id===x.sourceId);
   return a.name===x.sourceName&&a.parentId===x.parentId&&(!r.routeKey.startsWith("auto02_")||policy.scopedRuntimeApproved===true&&x.privateDataScopeApproved===true&&e.discoveryRoute?.key===r.routeKey&&v6DiscoveryReviewMatches02(x,e.discoveryRoute,e.ancestors,e.rootId));
  });
  if(matches.length!==1)return deny(matches.length?"AMBIGUOUS_SCOPE":"NO_APPROVED_SCOPE");
  const chosen=matches[0],binary=v6ExactBinaryType59(stage.representation,stage.mime);
  if(binary&&(s.kind!=="EXACT_BINARY_REVIEW"||!v6ExactBinaryReview59(chosen,stage)))return deny("EXACT_BINARY_REVIEW_REQUIRED");
  if(!binary&&s.kind==="EXACT_BINARY_REVIEW")return deny("SCREENING_REQUIRED");
  return {status:"GRANT_ISSUED",grant:{...(binary?{grantKind:"EXACT_REVIEW",contentReviewed:true}:{grantKind:"CONTINUING_SCOPE",futureAuthorContentApproved:true,automaticScreeningPassed:true}),explicitOwnerApproval:true,metadataReviewed:true,thirdPartyRightsReviewed:true,sourceId:stage.sourceId,sourceVersion:stage.sourceVersion,representation:stage.representation,path:stage.path,sha256:stage.sha256,mime:stage.mime,bytes:stage.bytes,repository:policy.repository,branch:policy.branch,layer:"PARALLEL_SOURCE_ONLY",canonWrite:false,revision:policy.revision,policyDigest:seal.digest,scopeRuleId:chosen.id,routeRevision:r.revision,routeKey:r.routeKey}};
 }
 // A conflict edition is a different exact public destination, so a normal
 // continuing grant is insufficient. The owner must opt in within that scope.
 function issueConflict(policy,seal,stage,e,context,derivePath,digestText){
  const deny=reason=>({status:"PRIVATE_PENDING",reason,grant:null});
  const parent=issue(policy,seal,stage,e);
  if(!parent.grant)return parent;
  const chosen=policy.rules.find(r=>r.id===parent.grant.scopeRuleId);
  if(!chosen||chosen.conflictArchiveApproved!==true)return deny("CONFLICT_SCOPE_NOT_APPROVED");
  if(typeof derivePath!=="function"||typeof digestText!=="function"||!context||context.originalPath!==stage.path||context.sourceId!==stage.sourceId||context.sourceVersion!==stage.sourceVersion||context.representation!==stage.representation||context.sha256!==stage.sha256||context.bytes!==stage.bytes||context.mime!==stage.mime||context.originalBlob!==null&&!/^[a-f0-9]{40}$/.test(context.originalBlob||""))return deny("CONFLICT_CONTEXT");
  const target=derivePath(stage,digestText);
  if(!target||target!==context.archivePath||target===stage.path||!safeDestination(target)||!target.startsWith(chosen.destinationPrefix+"/")||target.slice(0,target.lastIndexOf("/"))!==stage.path.slice(0,stage.path.lastIndexOf("/")))return deny("CONFLICT_DESTINATION");
  const canonical=x=>x===null||typeof x!=="object"?JSON.stringify(x):Array.isArray(x)?"["+x.map(canonical).join(",")+"]":"{"+Object.keys(x).sort().map(k=>JSON.stringify(k)+":"+canonical(x[k])).join(",")+"}";
  const parentGrantDigest=digestText(canonical(parent.grant));if(!hash(parentGrantDigest))throw Error("V6_CONFLICT_GRANT_DIGEST");
  return {status:"GRANT_ISSUED",grant:{...parent.grant,grantKind:"CONTINUING_CONFLICT_SCOPE",path:target,originalPath:stage.path,originalBlob:context.originalBlob,conflictArchiveApproved:true,layer:"PARALLEL_CONFLICT_ONLY",parentGrantDigest}};
 }
 // Deliberate exact folder + version proof, digest and policy revision are
 // independent of the routing table. Owner-approved scope is not derived from text.
 function readPolicy(io,binding,previous){
  if(!binding||!id(binding.fileId)||!id(binding.folderId)||binding.fileId===binding.folderId)throw Error("V6_SCOPE_BINDING");
  const owner=(m,k)=>m&&m.id===k&&m.ownedByMe===true&&m.shared===false&&m.trashed===false&&!m.driveId&&ver(String(m.version))&&!(typeof m.version==="number"&&!Number.isSafeInteger(m.version));
  function observe(){const root=io.meta(binding.folderId),f=io.meta(binding.fileId);if(!owner(root,binding.folderId)||root.mimeType!=="application/vnd.google-apps.folder"||!owner(f,binding.fileId)||f.name!=="NOVEL_V6_PUBLIC_SCOPE.json"||f.mimeType!=="application/json"||!Array.isArray(f.parents)||f.parents.length!==1||f.parents[0]!==binding.folderId||!Number.isSafeInteger(Number(f.size))||Number(f.size)<2||Number(f.size)>1048576||io.ownerOnly(binding.folderId)!==true||io.ownerOnly(binding.fileId)!==true)throw Error("V6_SCOPE_PRIVATE_CONTROL");return [String(root.version),String(f.version),Number(f.size)];}
  const before=observe(),raw=io.read(binding.fileId);
  if(!raw||typeof raw.text!=="string"||raw.bytes!==before[2]||!hash(raw.digest)||raw.digest!==io.digestText(raw.text)||JSON.stringify(before)!==JSON.stringify(observe()))throw Error("V6_SCOPE_READBACK");
  const policy=validate(JSON.parse(raw.text)),seal={fileId:binding.fileId,folderId:binding.folderId,revision:policy.revision,digest:raw.digest};
  if(previous&&(previous.fileId!==seal.fileId||previous.folderId!==seal.folderId||!hash(previous.digest)||!Number.isSafeInteger(previous.revision)||previous.revision>seal.revision||previous.revision===seal.revision&&previous.digest!==seal.digest))throw Error("V6_SCOPE_ROLLBACK_OR_REUSE");
  return {policy,seal,providerVersion:before[1]};
 }
 function readSealedPolicy(io,binding,initialize=false){
  if(typeof io.held!=="function"||io.held()!==true)throw Error("V6_SCOPE_LOCK_REQUIRED");
  const prior=io.getSeal();
  if(!prior&&initialize!==true)throw Error("V6_SCOPE_SEAL_MISSING");
  if(prior&&initialize===true)throw Error("V6_SCOPE_ALREADY_INITIALIZED");
  const current=readPolicy(io,binding,prior);
  // Check again in the same writer lock before accepting a higher revision.
  const check=io.getSeal();
  if(JSON.stringify(check)!==JSON.stringify(prior)||io.held()!==true)throw Error("V6_SCOPE_SEAL_CHANGED");
  if(!prior||prior.revision!==current.seal.revision||prior.digest!==current.seal.digest){
   io.setSeal(current.seal);
   const stored=io.getSeal();
   if(!stored||stored.fileId!==current.seal.fileId||stored.folderId!==current.seal.folderId||stored.revision!==current.seal.revision||stored.digest!==current.seal.digest)throw Error("V6_SCOPE_SEAL_READBACK");
  }
  return current;
 }
 return {validate,issue,issueConflict,readPolicy,readSealedPolicy};
}

function testV6ScopeAuthority(make){
 const A=make(),out=[],test=(n,f)=>{if(!f())throw Error(n);out.push(n);},fails=f=>{try{f();return false}catch(e){return true}};
 const H="a".repeat(64),prefix="小說/作品/01_章節/GEMINI_120章起",r={id:"scope",effect:"allow",kind:"folder",sourceId:"folder",parentId:"root",sourceName:"Gemini",descendants:true,ownerApproved:true,futureAuthorContentApproved:true,publicMetadataApproved:true,authorRightsScopeApproved:true,projectId:"p",lineId:"l",routeKey:"route",destinationPrefix:prefix,representations:["RAW","NATIVE_TEXT","NATIVE_DOCX"],mimes:["text/plain","text/markdown","application/vnd.openxmlformats-officedocument.wordprocessingml.document"],maxBytes:20*1024*1024};
 const policy={schema:1,repository:"Secileya/Novel",branch:"main",revision:1,rules:[r]},seal={revision:1,digest:H};
 const stage={authority:"PRIVATE_STAGE_ONLY",sourceId:"src",sourceVersion:"7",sha256:H,bytes:12,mime:"text/plain",representation:"RAW",path:prefix+"/121_正文_Gemini版.txt"};
 const e={liveVerified:true,ancestryVerified:true,sourceId:"src",sourceVersion:"7",sha256:H,bytes:12,mime:"text/plain",representation:"RAW",path:stage.path,provider:"drive",scope:"user",managedArtifact:false,privateData:false,credentials:false,thirdPartyOriginal:false,parallelPathApproved:true,source:{id:"src",version:"7",name:"121_正文.txt",parentId:"folder"},ancestors:[{id:"folder",parentId:"root",name:"Gemini"}],screening:{passed:true,sha256:H,mime:"text/plain",representation:"RAW",bytes:12},route:{status:"ROUTED",authority:"ROUTING_ONLY",revision:2,routeKey:"route",projectId:"p",lineId:"l",representation:"RAW",path:stage.path}};
 const issue=(p=policy,s=stage,x=e,z=seal)=>A.issue(p,z,s,x);
 test("owner continuing scope issues exact version grant",()=>issue().grant.sourceVersion==="7"&&issue().grant.grantKind==="CONTINUING_SCOPE"&&!issue().grant.contentReviewed);
 test("next chapter automatically eligible under same reviewed scope",()=>{let s={...stage,sourceId:"new",sourceVersion:"1",path:prefix+"/122_正文_Gemini版.txt"};let x={...e,sourceId:s.sourceId,sourceVersion:s.sourceVersion,path:s.path,source:{...e.source,id:s.sourceId,version:s.sourceVersion,name:"122_正文.txt"},route:{...e.route,path:s.path}};return issue(policy,s,x).grant.sourceId==="new";});
 test("new version uses same scope but fresh evidence",()=>issue(policy,{...stage,sourceVersion:"8"},{...e,sourceVersion:"8",source:{...e.source,version:"8"}}).grant.sourceVersion==="8");
 test("route alone cannot authorize",()=>issue({...policy,rules:[]}).grant===null);
 test("scope must expressly authorize future material",()=>fails(()=>issue({...policy,rules:[{...r,futureAuthorContentApproved:false}]})));
 test("explicit deny wins",()=>issue({...policy,rules:[r,{id:"denied",effect:"deny",kind:"file",sourceId:"src",descendants:false}]}).reason==="EXPLICIT_DENY");
 test("revoke stops new grant",()=>issue({...policy,revision:2,rules:[]},stage,e,{revision:2,digest:H}).grant===null);
 test("moved or renamed anchor refused",()=>issue(policy,stage,{...e,ancestors:[{...e.ancestors[0],name:"other"}]}).grant===null);
 test("managed copy not eligible",()=>issue(policy,stage,{...e,managedArtifact:true}).grant===null);
 test("different target line refused",()=>issue(policy,stage,{...e,route:{...e.route,lineId:"other"}}).grant===null);
 test("new version needs fresh bytes evidence",()=>issue(policy,{...stage,sourceVersion:"8"}).grant===null);
 test("private content or unverified rights stays private",()=>issue(policy,stage,{...e,privateData:true}).grant===null&&issue(policy,stage,{...e,thirdPartyOriginal:true}).grant===null);
 test("stale screen cannot authorize changed bytes",()=>issue(policy,{...stage,sha256:"b".repeat(64)},{...e,sha256:"b".repeat(64)}).grant===null);
 test("two matching grants remain ambiguous",()=>issue({...policy,rules:[r,{...r,id:"scope2"}]}).reason==="AMBIGUOUS_SCOPE");
 test("unclassified stage excluded",()=>issue(policy,{...stage,authority:"PRIVATE_UNCLASSIFIED_ONLY"}).grant===null);
 test("root file scope requires exact root evidence",()=>{const x={...e,rootId:"root",source:{...e.source,parentId:"root"},ancestors:[]},p={...policy,rules:[{...r,kind:"file",sourceId:"src",sourceName:e.source.name,parentId:"root",descendants:false}]};return issue(p,stage,x).grant?.sourceId==="src"&&issue(policy,stage,x).grant===null&&issue(p,stage,{...x,rootId:"other"}).grant===null&&issue(p,stage,{...x,rootId:undefined}).grant===null;});
 test("reviewed subtree descendants only",()=>{const x={...e,source:{...e.source,parentId:"sub"},ancestors:[{id:"sub",parentId:"folder",name:"Chapter"},...e.ancestors]};return issue(policy,stage,x).grant!==null&&issue({...policy,rules:[{...r,descendants:false}]},stage,x).grant===null;});
 const str=JSON.stringify(policy),folder={id:"control",version:"1",mimeType:"application/vnd.google-apps.folder",ownedByMe:true,shared:false,trashed:false},file={...folder,id:"policy",name:"NOVEL_V6_PUBLIC_SCOPE.json",mimeType:"application/json",parents:["control"],size:String(str.length)};
 const io={meta:k=>k==="control"?folder:file,ownerOnly:()=>true,read:()=>({text:str,bytes:str.length,digest:H}),digestText:()=>H},binding={fileId:"policy",folderId:"control"};
 const read=A.readPolicy(io,binding,null);
 test("private policy seal and version verified",()=>read.seal.digest===H&&read.providerVersion==="1");
 test("rollback and reused revision denied",()=>fails(()=>A.readPolicy(io,binding,{...read.seal,revision:2}))&&fails(()=>A.readPolicy(io,binding,{...read.seal,digest:"b".repeat(64)})));
 test("public scope policy file rejected",()=>fails(()=>A.readPolicy({...io,ownerOnly:()=>false},binding,null)));
 let saved=null,held=true;const store={...io,held:()=>held,getSeal:()=>saved,setSeal:v=>{saved=JSON.parse(JSON.stringify(v));}};
 test("normal scope read fails if seal lost",()=>fails(()=>A.readSealedPolicy(store,binding)));
 test("one explicit initialization then repeated reads",()=>A.readSealedPolicy(store,binding,true).seal.digest===H&&A.readSealedPolicy(store,binding).seal.digest===H&&fails(()=>A.readSealedPolicy(store,binding,true)));
 test("scope write guard requires lock",()=>{held=false;const yes=fails(()=>A.readSealedPolicy(store,binding));held=true;return yes;});
 saved=null;test("failed seal persistence fails closed",()=>fails(()=>A.readSealedPolicy({...store,setSeal:()=>{}},binding,true)));
 const alt=prefix+"/121_正文_Gemini版_Drive異版_v7_aaaaaaaaaaaaaaaaaaaaaaaa.txt",ct={originalPath:stage.path,archivePath:alt,sourceId:stage.sourceId,sourceVersion:stage.sourceVersion,representation:stage.representation,sha256:stage.sha256,bytes:stage.bytes,mime:stage.mime,originalBlob:"a".repeat(40)},opt={...policy,rules:[{...r,conflictArchiveApproved:true}]};
 const conflict=(p=opt,x=ct,z=e)=>A.issueConflict(p,seal,stage,z,x,()=>alt,()=>H);
 test("continuing grant alone does not authorize conflict editions",()=>conflict(policy).reason==="CONFLICT_SCOPE_NOT_APPROVED");
 test("opted in scope issues exact separate non Canon conflict grant",()=>{let g=conflict().grant;return g&&g.path===alt&&g.originalPath===stage.path&&g.layer==="PARALLEL_CONFLICT_ONLY"&&g.parentGrantDigest===H&&g.canonWrite===false;});
 test("substituted conflict path denied",()=>conflict(opt,{...ct,archivePath:prefix+"/other.txt"}).grant===null);
 test("revoked or stale source does not get conflict grant",()=>conflict({...opt,rules:[]}).grant===null&&conflict(opt,ct,{...e,sourceVersion:"8"}).grant===null);
 return out;
}
if(typeof module!=='undefined'&&module.exports){module.exports.createV6ScopeAuthority=createV6ScopeAuthority;module.exports.testV6ScopeAuthority=testV6ScopeAuthority;if(require.main===module)console.log(JSON.stringify(testV6ScopeAuthority(createV6ScopeAuthority)));}

/* V6 live publication control: sealed policies + independent claims + verified stage + conservative text screening. */
function createV6PublicationControl(core,format,authority,placement,env,b){
 const canon=x=>x===null||typeof x!=="object"?JSON.stringify(x):Array.isArray(x)?"["+x.map(canon).join(",")+"]":"{"+Object.keys(x).sort().map(k=>JSON.stringify(k)+":"+canon(x[k])).join(",")+"}";
 const same=(a,z)=>canon(a)===canon(z),id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x);
 const denied=/credential|password|secret|api[_ -]?key|oauth|私密|憑證|密鑰|帳密/i;
 if(!b||!id(b.rootId)||!id(b.folderId)||!id(b.writerId)||!Array.isArray(b.excludedIds)||b.excludedIds.some(x=>!id(x)))throw Error("V6_PUBLIC_CONTROL_BINDING");
 let snapshot=null,index=null,routeSeal=null,currentRoutes=null;
 function locked(){if(env.held()!==true)throw Error("V6_PUBLIC_CONTROL_LOCK");}
 function checkedIndex(){
  locked();const r=env.readRoute();if(!r||!r.table||!r.seal||r.seal.revision!==r.table.revision)throw Error("V6_PUBLIC_ROUTE_REQUIRED");
  if(!snapshot){snapshot=env.readSnapshot();if(!snapshot||!snapshot.binding||snapshot.binding.rootId!==b.rootId||snapshot.binding.writerId!==b.writerId||typeof snapshot.recheck!=="function")throw Error("V6_PUBLIC_SNAPSHOT");}
  const fresh=snapshot.recheck();
  if(!fresh||fresh.sharedRosterEmpty!==true||fresh.inventoryRevision!==snapshot.ledger.revision||fresh.epoch!==snapshot.ledger.epoch)throw Error("V6_PUBLIC_CLAIM_FRESHNESS");
  if(!routeSeal||!same(routeSeal,r.seal)){index=env.buildIndex(core,format,snapshot.ledger,r.table,snapshot.binding,snapshot.artifactView);routeSeal=r.seal;currentRoutes=r.table;}
  return index;
 }
 function metadataMatch(m,r){
  return m&&r&&m.id===r.id&&m.version===r.version&&m.name===r.name&&m.mime===r.mime&&same(m.parents,r.parents)&&m.ownedByMe===true&&m.shared===false&&m.trashed===false&&!m.driveId&&!denied.test(m.name)&&!b.excludedIds.includes(m.id)&&m.id!==b.folderId;
 }
 function observe(s){
  const ix=checkedIndex(),entry=ix.source(s.sourceId),claim=ix.claim(s.path,s);
  if(!entry||!claim)return null;
  const m=env.meta(s.sourceId),root=env.meta("root");
  if(!metadataMatch(m,entry.meta)||m.canDownload!==true||!root||root.id!==b.rootId||root.trashed!==false)return null;
  const marked=x=>Object.keys(x.appProperties||{}).some(k=>/^novel(?:V5|V6|Rule)/.test(k));
  if(marked(m)||core.managedArtifact(entry.meta,snapshot.artifactView))return null;
  const ancestors=[];
  for(const a of entry.ancestors){
   const v=env.meta(a.id);
   if(!metadataMatch(v,a)||marked(v)||v.id===snapshot.binding.mirrorId||!Array.isArray(v.parents)||v.parents.length!==1)return null;
   ancestors.push({id:v.id,parentId:v.parents[0],name:v.name});
  }
  if(ancestors.length?ancestors[ancestors.length-1].parentId!==b.rootId||m.parents[0]!==ancestors[0].id:!same(m.parents,[b.rootId])||m.id===b.rootId)return null;
  const control=env.privateControl(s.sourceId);
  if(!control||control.privateApproved!==true||!same(control.route,entry.route))return null;
  const rule=currentRoutes?.rules.find(r=>r.key===entry.route.routeKey);
  if(!rule)return null;
  if(rule.key.startsWith("auto02_")&&claim.conflict===true)return null;
  return {ix,entry,claim,m,ancestors,control,rule};
 }
 function textScreen(s,bytes){
  // Only reviewed text lanes automatically screened. Binary formats and native
  // companion exports need independent content/attachment review; never infer
  // third-party rights or absence of all sensitive material from a regex.
  if(!["text/plain","text/markdown","text/csv","text/tab-separated-values","application/json"].includes(s.mime)||!["RAW","NATIVE_TEXT"].includes(s.representation))return false;
  if(!bytes||bytes.length!==s.bytes||env.digestBytes(bytes)!==s.sha256)return false;
  const text=env.decodeUtf8Exact(bytes);
  if(typeof text!=="string"||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(text))return false;
  return !/(?:-----BEGIN [A-Z ]*PRIVATE KEY-----|(?:sk-proj-|ghp_|github_pat_|AIza)[A-Za-z0-9_-]{16,}|(?:api[_ -]?key|access[_ -]?token|client[_ -]?secret|refresh[_ -]?token|password|密碼|密鑰|憑證)\s*[:=]\s*["']?[^\s"']{6,}|[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,})/i.test(text);
 }
 function stageBytes(s){
  const j=env.readReceipt(s.key);
  if(!j||j.status!=="PRIVATE_VERIFIED"||j.key!==s.key||j.objectId!==s.objectId||j.destinationVersion!==s.destinationVersion||j.sourceId!==s.sourceId||j.sourceVersion!==s.sourceVersion||j.representation!==s.representation||j.path!==s.path||j.mime!==s.mime||j.sha256!==s.sha256||j.bytes!==s.bytes||!env.checkPrivateBinding())return null;
  const o=env.readPrivate(j.objectId),m=o&&o.meta;
  if(!m||m.id!==j.objectId||m.version!==j.destinationVersion||m.name!==j.name||m.mime!==j.mime||m.ownedByMe!==true||m.shared!==false||m.trashed!==false||m.driveId||!same(m.parents,[b.folderId])||!m.appProperties||m.appProperties.novelV6Writer!==b.writerId||m.appProperties.novelV6Intent!==j.key||!o.bytes||o.bytes.length!==s.bytes||env.digestBytes(o.bytes)!==s.sha256)return null;
  return o.bytes;
 }
 function evidence(s){
  const o=observe(s);if(!o)return null;
  const scope=env.readScope(),bytes=stageBytes(s);
  if(!scope||!scope.policy||!scope.seal||!bytes)return null;
  const binary=v6ExactBinaryType59(s.representation,s.mime);
  if(binary?!scope.policy.rules.some(r=>v6ExactBinaryReview59(r,s)):!textScreen(s,bytes))return null;
  // These declarations derive from explicitly approved author-content scope;
  // they are not a claim that automatic screening can establish authorship.
  const e={liveVerified:true,ancestryVerified:true,sourceId:s.sourceId,sourceVersion:s.sourceVersion,sha256:s.sha256,bytes:s.bytes,mime:s.mime,representation:s.representation,path:s.path,provider:"drive",scope:"user",managedArtifact:false,privateData:false,credentials:false,thirdPartyOriginal:false,parallelPathApproved:true,source:{id:o.m.id,version:o.m.version,name:o.m.name,parentId:o.m.parents[0]},rootId:b.rootId,ancestors:o.ancestors,screening:{passed:true,...(binary?{kind:"EXACT_BINARY_REVIEW"}:{}),sha256:s.sha256,mime:s.mime,representation:s.representation,bytes:s.bytes},route:o.entry.route,...(o.rule.key.startsWith("auto02_")?{discoveryRoute:o.rule}:{})};
  const g=authority.issue(scope.policy,scope.seal,s,e).grant;
  const rule=g&&scope.policy.rules.find(r=>r.id===g.scopeRuleId);
  if(!rule||rule.privateDataScopeApproved!==true||(binary?!v6ExactBinaryReview59(rule,s):rule.automaticTextScreeningApproved!==true))return null;
  const latest=env.meta(s.sourceId);
  if(!metadataMatch(latest,o.entry.meta)||latest.canDownload!==true||!same(latest.appProperties||{},o.m.appProperties||{}))return null;
  return {scope,e,g,rule,o};
 }
 function publicationGrant(s){const x=evidence(s);return x?x.g:null;}
 function claim(path,s){
  const x=evidence(s);
  if(!x||path!==s.path)return null;
  // Use only the exact rule that issued this grant, never another rule with
  // broader update rights. Both claim and grant are regenerated before write.
  return {...x.o.claim,managedUpdateApproved:x.rule.managedUpdateApproved===true,scopeRuleId:x.rule.id,scopeRevision:x.scope.seal.revision,scopeDigest:x.scope.seal.digest};
 }
 function sourceIdentityCurrent(s,m,c){const o=observe(s);return !!(o&&metadataMatch(m,o.entry.meta)&&same(c.route,o.entry.route));}
 function conflictGrant(s,ct){const x=evidence(s);return x?authority.issueConflict(x.scope.policy,x.scope.seal,s,x.e,ct,placement.conflictPath,env.digestText).grant:null;}
 function conflictClaim(s,ct){const o=observe(s);return o?o.ix.alternateClaim(s,ct,placement.conflictPath,env.digestText):null;}
 return {publicationGrant,claim,sourceIdentityCurrent,conflictGrant,conflictClaim};
}

function testV6PublicationControl(make,R,F,A,P,build){
 const out=[],ok=(n,f)=>{if(!f())throw Error(n);out.push(n)};
 const H="a".repeat(64),prefix="小說/Test/01_章節/GEMINI_120章起",path=prefix+"/121_章_Gemini版.txt",key="b".repeat(64),raw=[65,66],s={authority:"PRIVATE_STAGE_ONLY",sourceId:"doc",sourceVersion:"1",representation:"RAW",path,mime:"text/plain",sha256:H,bytes:2,objectId:"stage",destinationVersion:"1",key};
 const b={writerId:"writer",rootId:"root",folderId:"raw",excludedIds:["raw","journal","mirror"]};
 const folder=(id,name,parent)=>({id,name,mime:"application/vnd.google-apps.folder",version:"1",parents:[parent],epoch:"e",ownedByMe:true,shared:false,trashed:false});
 const m={id:"doc",name:"121_章.txt",mime:"text/plain",version:"1",parents:["src"],epoch:"e",ownedByMe:true,shared:false,trashed:false,canDownload:true};
 const table={schema:1,revision:1,rules:[{key:"route",kind:"folder",sourceId:"src",parentId:"root",sourceName:"Gemini",destination:prefix,layout:"chapter",format:"auto",reviewed:true,projectId:"p",lineId:"l",edition:"parallel",firstChapter:120}]};
 function fixture(atRoot=false,discovered=false){
  const source=atRoot?{...m,parents:["root"]}:m,routeTable=atRoot?{...table,rules:[{...table.rules[0],kind:"file",sourceId:"doc",sourceName:m.name,destination:path,layout:"plain",format:"raw"}].map(({firstChapter,...r})=>r)}:table;
  let f={live:{doc:{...source},src:folder("src","Gemini","root"),root:{id:"root",trashed:false}},text:"AB",receipt:{...s,status:"PRIVATE_VERIFIED",name:"rawstage"},scope:{schema:1,repository:"Secileya/Novel",branch:"main",revision:1,rules:[{id:"scope",effect:"allow",kind:"folder",sourceId:"src",parentId:"root",sourceName:"Gemini",descendants:false,ownerApproved:true,futureAuthorContentApproved:true,publicMetadataApproved:true,authorRightsScopeApproved:true,automaticTextScreeningApproved:true,privateDataScopeApproved:true,managedUpdateApproved:true,conflictArchiveApproved:true,projectId:"p",lineId:"l",routeKey:"route",destinationPrefix:prefix,representations:["RAW"],mimes:["text/plain"],maxBytes:1024}]},fresh:true};
  if(atRoot)f.scope.rules=[{...f.scope.rules[0],kind:"file",sourceId:"doc",sourceName:m.name,parentId:"root",descendants:false}];
  if(discovered){
   const anchor=[{id:"src",name:"Gemini",parentId:"root"}],destination="小說/Test/Drive來源保全_非正史/原件";
   routeTable.rules=[{key:"auto02_src",kind:"folder",sourceId:"src",parentId:"root",sourceName:"Gemini",destination,layout:"plain",format:"auto",reviewed:true,projectId:"p",lineId:"l",edition:"unselected",descendants:"preserve",discoveryAnchor:anchor}];
   f.scope.rules=[{...f.scope.rules[0],routeKey:"auto02_src",destinationPrefix:destination,descendants:true}];f.scope.scopedRuntimeApproved=true;
   for(const x of [source,f.live.src])x.originMeta={ownedByMe:true,shared:false,trashed:false,tags:{}};
   f.review={ownerApproved:true,destination,anchor:anchor.map(x=>({...x}))};
  }
  const rows={doc:{...source},src:{...f.live.src},mirror:folder("mirror","小說","root")},ledger={scope:"user",phase:"LIVE",complete:true,epoch:"e",revision:1,rows},binding={rootId:"root",writerId:"writer",mirrorId:"mirror",anchor:[{id:"mirror",name:"小說"}]};
  const route=R.resolve(routeTable,source,rows);
  const env={held:()=>true,readRoute:()=>({table:routeTable,seal:{revision:1,digest:H}}),readScope:()=>({policy:f.scope,seal:{revision:f.scope.revision,digest:H}}),readSnapshot:()=>({ledger,binding,artifactView:null,recheck:()=>f.fresh?{sharedRosterEmpty:true,inventoryRevision:1,epoch:"e"}:null}),buildIndex:build,meta:k=>f.live[k],privateControl:()=>({privateApproved:true,route}),readReceipt:()=>f.receipt,checkPrivateBinding:()=>true,readPrivate:()=>({meta:{id:"stage",version:"1",name:"rawstage",mime:"text/plain",ownedByMe:true,shared:false,trashed:false,parents:["raw"],appProperties:{novelV6Writer:"writer",novelV6Intent:key}},bytes:raw}),digestBytes:()=>H,digestText:()=>H,decodeUtf8Exact:()=>f.text};
  f.control=make(R,F,A,P,env,b);
  if(discovered){
   const planned=F.plan(source,route).representations.find(x=>x.key==="RAW");
   f.stage={...s,path:planned.path};f.receipt={...f.receipt,path:planned.path};
   const snapshot={ledger,binding,artifactView:null,observed:{sharedRosterEmpty:true,inventoryRevision:1,epoch:"e"}};
   f.jobs=()=>v6ScopedPublicationJobs58(routeTable,env.readScope(),snapshot,v6AutomaticDriveJobs(R,F,snapshot,routeTable,[{routeKey:"auto02_src",routeRevision:1,privateApproved:true,publicPlacementRequested:false,representations:["RAW"]}],[]).jobs);
   f.routeTable=routeTable;f.snapshot=snapshot;
  }
  return f;
 }
 ok("actual route and inventory plus exact receipt yield continuing grant",()=>{let f=fixture(),g=f.control.publicationGrant(s);return g&&g.sourceId==="doc"&&g.sha256===H&&f.control.claim(path,s).managedUpdateApproved===true;});
 ok("owner text screening opt-in required",()=>{let f=fixture();f.scope.rules[0].automaticTextScreeningApproved=false;return f.control.publicationGrant(s)===null;});
 ok("actual live source version and moved ancestor rejected",()=>{let f=fixture();f.live.doc.version="2";if(f.control.publicationGrant(s)!==null)return false;f=fixture();f.live.src.parents=["else"];return f.control.publicationGrant(s)===null;});
 ok("actual staged receipt mismatch rejected",()=>{let f=fixture();f.receipt.sha256=key;return f.control.publicationGrant(s)===null;});
 ok("credential-like content never automatically granted",()=>{let f=fixture();f.text="api_key = abcdefghijkl";return f.control.publicationGrant(s)===null;});
 ok("revocation after earlier grant prevents next grant",()=>{let f=fixture();if(!f.control.publicationGrant(s))return false;f.scope.rules=[];return f.control.publicationGrant(s)===null;});
 ok("managed source marker rejected even if not in old ledger",()=>{let f=fixture();f.live.doc.appProperties={novelV6Intent:key};return f.control.publicationGrant(s)===null;});
 ok("explicit conflict scope uses same real evidence and exact derived path",()=>{let f=fixture(),ct={originalPath:path,archivePath:P.conflictPath(s,()=>H),sourceId:s.sourceId,sourceVersion:s.sourceVersion,representation:s.representation,sha256:H,bytes:2,mime:s.mime,originalBlob:null};return f.control.conflictGrant(s,ct).path===ct.archivePath&&f.control.conflictClaim(s,ct).conflict===false;});
 ok("root exact file live adapter issues grant only with exact scope",()=>{let f=fixture(true);if(f.control.publicationGrant(s)?.sourceId!=="doc")return false;f.scope.rules[0].kind="folder";return f.control.publicationGrant(s)===null;});
 ok("root exact file moved before publication is rejected",()=>{let f=fixture(true);f.live.doc.parents=["else"];return f.control.publicationGrant(s)===null;});
 ok("other MIME rule cannot lend managed update permission",()=>{let f=fixture(),r=f.scope.rules[0];r.managedUpdateApproved=false;f.scope.rules.push({...r,id:"other",mimes:["text/markdown"],managedUpdateApproved:true});return f.control.publicationGrant(s).scopeRuleId==="scope"&&f.control.claim(path,s).managedUpdateApproved===false;});
 ok("discovery route stages privately without separate exact owner review",()=>{let f=fixture(false,true);return f.jobs().length===1&&!f.jobs()[0].publicPlacementRequested&&!f.control.publicationGrant(f.stage);});
 ok("later sealed discovery review enables scheduler and actual live grant without changing route",()=>{let f=fixture(false,true);f.scope.rules[0].discoveryReview=f.review;return f.jobs().length===1&&f.jobs()[0].publicPlacementRequested&&f.control.publicationGrant(f.stage)?.routeKey==="auto02_src"&&f.control.claim(f.stage.path,f.stage)?.scopeRuleId==="scope";});
 ok("changed reviewed lineage or destination stays private at both boundaries",()=>{let f=fixture(false,true);f.scope.rules[0].discoveryReview={...f.review,anchor:[{...f.review.anchor[0],name:"other"}]};if(f.jobs()[0].publicPlacementRequested||f.control.publicationGrant(f.stage))return false;f.scope.rules[0].discoveryReview={...f.review,destination:f.review.destination+"/other"};return !f.jobs()[0].publicPlacementRequested&&!f.control.publicationGrant(f.stage);});
 ok("discovery grant revocation and explicit deny block both boundaries",()=>{let f=fixture(false,true);f.scope.rules[0].discoveryReview=f.review;if(!f.control.publicationGrant(f.stage))return false;f.scope.rules.push({id:"deny",effect:"deny",kind:"file",sourceId:"doc",descendants:false});if(f.jobs()[0].publicPlacementRequested||f.control.publicationGrant(f.stage))return false;f.scope.rules=[];return !f.jobs()[0].publicPlacementRequested&&!f.control.publicationGrant(f.stage);});
 ok("discovery grant does not bypass live moved ancestor or global scope",()=>{let f=fixture(false,true);f.scope.rules[0].discoveryReview=f.review;Object.assign(f.snapshot.observed,{sharedRosterEmpty:false,privateUserScopeOnly:true,sharedRosterCount:1});if(f.jobs()[0]?.publicPlacementRequested)return false;f.live.src.parents=["other"];return !f.control.publicationGrant(f.stage);});
 ok("root native discovery review requires exact file destination and empty root anchor",()=>{const dest="小說/Test/Drive來源保全_非正史/原件/稿.txt",r={key:"auto02_doc",kind:"file",sourceId:"doc",parentId:"root",sourceName:"稿",projectId:"p",lineId:"l",layout:"plain",format:"native_text",edition:"unselected",destination:dest,discoveryAnchor:[]},g={routeKey:r.key,kind:r.kind,sourceId:r.sourceId,parentId:r.parentId,sourceName:r.sourceName,projectId:r.projectId,lineId:r.lineId,descendants:false,destinationPrefix:dest.slice(0,dest.lastIndexOf("/")),discoveryReview:{ownerApproved:true,destination:dest,anchor:[]}};return v6DiscoveryReviewMatches02(g,r,[],"root")&&!v6DiscoveryReviewMatches02(g,{...r,destination:dest+"2"},[],"root")&&!v6DiscoveryReviewMatches02(g,r,[{id:"else",parentId:"root",name:"else"}],"root");});
 return out;
}
if(typeof module!=='undefined'&&module.exports){module.exports.createV6PublicationControl=createV6PublicationControl;module.exports.testV6PublicationControl=testV6PublicationControl;}


function testV6ExactBinaryPublication59(){
 const out=[],ok=(n,x)=>{if(!x)throw Error(n);out.push(n);},fail=f=>{try{f();return false;}catch(e){return true;}};
 const H="a".repeat(64),Z="b".repeat(64),prefix="小說/P/02_設定",docx="application/vnd.openxmlformats-officedocument.wordprocessingml.document",R=createRuleCore(),F=createV6FormatPolicy(),A=createV6ScopeAuthority(),P=createV6Placement();
 const folder=(id,name,parent)=>({id,name,mime:"application/vnd.google-apps.folder",version:"1",parents:[parent],epoch:"e",ownedByMe:true,shared:false,trashed:false});
 function fixture(native=false){
  const name=native?"原始設定":"原圖.png",mime=native?"application/vnd.google-apps.document":"image/png",rep=native?"NATIVE_DOCX":"RAW",path=prefix+"/"+(native?name+".docx":name),raw=native?[80,75,3,4]:[137,80,78,71,13,10,26,10],stage={authority:"PRIVATE_STAGE_ONLY",sourceId:"doc",sourceVersion:"7",representation:rep,path,mime:native?docx:mime,sha256:H,bytes:raw.length,objectId:"stage",destinationVersion:"1",key:Z};
  const source={id:"doc",name,mime,version:"7",parents:["root"],epoch:"e",ownedByMe:true,shared:false,trashed:false,canDownload:true,originMeta:{ownedByMe:true,shared:false,trashed:false,tags:{},...(native?{}:{size:String(raw.length)})}};
  const rule={key:"r",kind:"file",sourceId:"doc",parentId:"root",sourceName:name,destination:native?prefix+"/"+name+".txt":path,layout:"plain",format:native?"native_text":"raw",reviewed:true,projectId:"p",lineId:"l",edition:"parallel"},table={schema:1,revision:2,rules:[rule]},review={sourceId:"doc",sourceVersion:"7",path,representation:rep,mime:stage.mime,bytes:raw.length,sha256:H,contentReviewed:true,privateDataReviewed:true,thirdPartyRightsReviewed:true,metadataReviewed:true},grant={id:"g",effect:"allow",kind:"file",sourceId:"doc",parentId:"root",sourceName:name,descendants:false,ownerApproved:true,futureAuthorContentApproved:true,publicMetadataApproved:true,authorRightsScopeApproved:true,privateDataScopeApproved:true,automaticTextScreeningApproved:false,managedUpdateApproved:true,conflictArchiveApproved:false,projectId:"p",lineId:"l",routeKey:"r",destinationPrefix:prefix,representations:[rep],mimes:[stage.mime],maxBytes:1024,exactBinaryReviews:[review]};
  const f={source:{...source},policy:{schema:1,repository:"Secileya/Novel",branch:"main",revision:2,scopedRuntimeApproved:true,rules:[grant]},stage,raw,review,grant,table,receipt:{...stage,status:"PRIVATE_VERIFIED",name:"original"},bytes:raw,privateMeta:{id:"stage",version:"1",name:"original",mime:stage.mime,ownedByMe:true,shared:false,trashed:false,parents:["raw"],appProperties:{novelV6Writer:"writer",novelV6Intent:Z}}};
  const rows={doc:source,mirror:folder("mirror","小說","root")},ledger={scope:"user",phase:"LIVE",complete:true,epoch:"e",revision:1,rows},binding={rootId:"root",writerId:"writer",mirrorId:"mirror",anchor:[{id:"mirror",name:"小說"}]},snapshot={ledger,binding,artifactView:null,observed:{sharedRosterEmpty:true,inventoryRevision:1,epoch:"e"},recheck:()=>({sharedRosterEmpty:true,inventoryRevision:1,epoch:"e"})};
  const route=R.resolve(table,source,rows),scope=()=>({policy:f.policy,seal:{revision:f.policy.revision,digest:H}}),env={held:()=>true,readRoute:()=>({table,seal:{revision:2,digest:H}}),readScope:scope,readSnapshot:()=>snapshot,buildIndex:buildV6ClaimIndex,meta:id=>id==="doc"?f.source:id==="root"?{id:"root",trashed:false}:rows[id],privateControl:()=>({privateApproved:true,route}),readReceipt:()=>f.receipt,checkPrivateBinding:()=>true,readPrivate:()=>({meta:f.privateMeta,bytes:f.bytes}),digestBytes:b=>b===raw?H:Z,digestText:()=>H,decodeUtf8Exact:()=>{throw Error("binary must not enter text decoder");}};
  f.control=createV6PublicationControl(R,F,A,P,env,{writerId:"writer",rootId:"root",folderId:"raw",excludedIds:["raw","mirror"]});
  f.jobs=()=>v6ScopedPublicationJobs58(table,scope(),snapshot,v6AutomaticDriveJobs(R,F,snapshot,table,[{routeKey:"r",routeRevision:2,privateApproved:true,publicPlacementRequested:false,representations:native?["NATIVE_TEXT","NATIVE_DOCX"]:["RAW"]}],[]).jobs);
  f.publish=()=>f.control.publicationGrant(stage);return f;
 }
 let f=fixture();ok("real dispatcher and live grant accept precisely reviewed PNG bytes",f.jobs().length===1&&f.jobs()[0].publicPlacementRequested&&f.publish()?.grantKind==="EXACT_REVIEW"&&f.publish()?.contentReviewed===true&&!f.publish()?.automaticScreeningPassed);
 ok("exact binary grant uses existing claim and update authority",f.control.claim(f.stage.path,f.stage)?.managedUpdateApproved===true);
 f=fixture(true);ok("native DOCX companion is independently reviewed and scheduled without widening text authority",f.jobs().length===2&&f.jobs().find(j=>j.representation==="NATIVE_DOCX").publicPlacementRequested&&!f.jobs().find(j=>j.representation==="NATIVE_TEXT").publicPlacementRequested&&f.publish()?.representation==="NATIVE_DOCX");
 f=fixture();f.grant.exactBinaryReviews=[];ok("folder or file rights alone cannot publish binary",!f.jobs()[0].publicPlacementRequested&&!f.publish());
 f=fixture();f.review.sourceVersion="8";ok("new binary source version stays private until reviewed",!f.jobs()[0].publicPlacementRequested&&!f.publish());
 f=fixture();f.review.sha256=Z;ok("metadata may schedule but different reviewed hash blocks final write",f.jobs()[0].publicPlacementRequested&&!f.publish());
 f=fixture();f.bytes=f.raw.slice();ok("stage bytes independently reread and checked against exact hash",!f.publish());
 f=fixture();f.policy.rules.push({id:"deny",effect:"deny",kind:"file",sourceId:"doc",descendants:false});ok("deny overrides exact review in both stages",!f.jobs()[0].publicPlacementRequested&&!f.publish());
 f=fixture();f.review.privateDataReviewed=false;ok("incomplete review fails closed",fail(f.jobs)&&!f.publish());
 f=fixture();f.grant.exactBinaryReviews.push({...f.review});ok("duplicate exact review rejected",fail(f.jobs));
 f=fixture();f.review.path=prefix+"/different.png";ok("different destination cannot borrow review",!f.jobs()[0].publicPlacementRequested&&!f.publish());
 f=fixture();f.source.version="8";ok("source change after candidate blocks live grant",!f.publish());
 f=fixture();f.policy.rules=[];ok("revocation prevents queued binary from obtaining grant",!f.jobs()[0].publicPlacementRequested&&!f.publish());
 f=fixture();ok("conflicting binary version cannot publish without separate conflict approval",!f.control.conflictGrant(f.stage,{originalPath:f.stage.path,archivePath:P.conflictPath(f.stage,()=>H),sourceId:"doc",sourceVersion:"7",representation:f.stage.representation,sha256:H,bytes:f.stage.bytes,mime:f.stage.mime,originalBlob:null}));
 return out;
}
