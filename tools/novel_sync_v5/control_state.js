/* Private control state over NovelV5Store. No model input accepted as operator authority.
 * Runtime must bind io to the verified owner-only folder and single script writer.
 * All policy mutations require an owner-authorized maintenance adapter.
 */
var NovelV5Control=(function(){
'use strict';
var cp=x=>JSON.parse(JSON.stringify(x));
var str=x=>typeof x==='string'&&x.length>0;
var hash=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
function bootstrap(V,store,registry){
 V.validate(registry);
 return store.transaction(null,()=>({schema:1,scope:'control',revision:0,registry:cp(registry),policy:{schema:1,revision:1,rules:[]},rows:{},receipts:{}}));
}
function change(store,expected,fn,keys){
 var mutate=old=>{
  if(!old||old.scope!=='control'||!old.registry||!old.policy)throw Error('invalid control state');
  var n=cp(old);fn(n);n.revision++;return n;
 };
 return keys?store.transactionKeys(expected,keys,mutate):store.transaction(expected,mutate);
}
function readForSource(V,store,source){
 var o=store.loadKeys([V.key(source)]);return o&&o.state;
}
function replacePolicy(store,expected,rules,operator){
 if(!operator||operator.ownerAuthorized!==true||!str(operator.receipt)||!Array.isArray(rules))throw Error('owner authorization required');
 var ids=new Set();
 rules.forEach(r=>{
  if(!r||!str(r.id)||ids.has(r.id)||!['allow','deny'].includes(r.effect)||!['drive','github'].includes(r.provider)||!str(r.scope)||Number(!!r.sourceId)+Number(!!r.folderId)!==1)throw Error('invalid scope rule');
  ids.add(r.id);
  if(r.effect==='allow'&&(r.ownerApproved!==true||!Array.isArray(r.targets)||!r.targets.length||!Array.isArray(r.mimes)||!r.mimes.length||!Number.isSafeInteger(r.maxBytes)||r.maxBytes<1))throw Error('allow rule requires bounded target, MIME and size');
 });
 return change(store,expected,n=>{n.policy={schema:1,revision:n.policy.revision+1,rules:cp(rules)};n.receipts['policy:'+n.policy.revision]={operatorReceipt:operator.receipt};});
}
function bind(V,store,expected,source,proof){
 var key=V.key(source);
 if(!proof||proof.key!==key||!str(source.version)||proof.version!==source.version||!hash(proof.sourceSha256)||proof.sourceSha256!==proof.destinationSha256||proof.sourceReadback!==true||proof.destinationReadback!==true||proof.liveVersionVerified!==true||!str(proof.receiptId)||!str(proof.representation)||!str(proof.projectId)||!str(proof.destination))throw Error('source binding requires exact version and project-local readback');
 var receiptKey='binding:'+key+':'+source.version+':'+proof.representation;
 return change(store,expected,n=>{
  var project=n.registry.projects.find(p=>p.id===proof.projectId);
  if(!project||!proof.destination.startsWith(project.path+'/')||proof.destination.split('/').some(x=>x==='..'||x==='.'))throw Error('binding destination not in project');
  var old=n.rows[key];if(old&&old.projectId!==project.id)throw Error('cross-project binding change requires correction workflow');
  if(n.receipts[receiptKey]&&JSON.stringify(n.receipts[receiptKey])!==JSON.stringify(proof))throw Error('binding receipt collision');
  n.receipts[receiptKey]=cp(proof);
  n.rows[key]={key,projectId:project.id,version:source.version,digest:proof.sourceSha256,representation:proof.representation,receiptId:proof.receiptId,status:'VERIFIED_VERSION'};
 },[key,receiptKey]);
}
function lookup(V,state,source,rep){
 var row=state.rows[V.key(source)];
 if(!row)return {status:'UNBOUND'};
 if(row.version!==source.version||!rep||row.digest!==rep.sha256||row.representation!==rep.label)return {status:'HISTORICAL_HINT_ONLY',candidateProjectId:row.projectId};
 return {status:'VERSION_BOUND',boundProjectId:row.projectId,receiptId:row.receiptId};
}
function register(V,store,expected,title,proof){
 if(!proof||proof.verifiedCreativeDeclaration!==true||!str(proof.receiptId))throw Error('verified project declaration required');
 return change(store,expected,n=>{var x=V.register(n.registry,title);n.registry=x.registry;n.receipts['project:'+x.project.id+':'+n.registry.revision]={receiptId:proof.receiptId};});
}
function revalidate(V,A,state,source,classification,rep,e,grant){
 var latest=A.issue(V,state.registry,state.policy,source,classification,rep,e);
 if(!grant||latest.status!=='GRANT_ISSUED')return {status:'BLOCKED_REISSUE_REQUIRED',reason:latest.reason||'NO_GRANT'};
 var fields=['allowed','key','version','sha256','label','mime','target','registryRevision','policyRevision','ruleId'];
 if(fields.some(k=>latest.grant[k]!==grant[k]))return {status:'BLOCKED_REISSUE_REQUIRED',reason:'GRANT_CHANGED'};
 return {status:'CURRENT_GRANT_VERIFIED',grant:latest.grant,controlRevision:state.revision};
}
return {bootstrap,replacePolicy,bind,lookup,register,revalidate,readForSource};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=NovelV5Control;
