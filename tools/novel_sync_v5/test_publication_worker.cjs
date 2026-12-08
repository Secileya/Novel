'use strict';
function run(V,A,C,E,P,M,B,L,S,W,registry,digest){
 const out=[],ok=(v,n)=>{if(!v)throw Error(n);out.push(n);};
 function fixture(){
  let objs={},heads={},seq=0,now=1000,locked=false,body=0,rawReads=0,writes=0,indices=0,flags={},dest={},journal={};
  const io={digest,head:s=>heads[s]||null,setHead:(s,v)=>heads[s]=v,put:(s,raw)=>{let id='o'+(++seq);objs[id]=raw;return id},get:id=>objs[id],lock:f=>f()};
  const inv=S.build(io,'user'),control=S.build(io,'control'),project=registry.projects.find(p=>p.title==='末世莉月');
  const item={id:'a',version:'1',name:'chapter.txt',mime:'text/plain',parents:['folder']};
  const cfg={enabled:true,mode:'PRIVATE_RAW_ONLY',writerId:'writer',folderId:'control',controlIds:['control'],revision:1,rules:[{id:'read',effect:'allow',ownerApproved:true,folderId:'folder',mimes:['text/plain'],maxBytes:1024}]};
  const rule={id:'pub',effect:'allow',ownerApproved:true,provider:'drive',scope:'user',folderId:'folder',targets:['project:'+project.id],mimes:['text/plain'],maxBytes:1024};
  const mk=(id,name,mime,parents)=>({id,name,mimeType:mime,parents,version:'1',ownedByMe:true,shared:false,trashed:false,modifiedTime:'t',capabilities:{canDownload:true},size:'3'});
  const meta={a:mk('a',item.name,item.mime,item.parents),folder:mk('folder','folder','application/vnd.google-apps.folder',['root']),root:mk('root','root','application/vnd.google-apps.folder',[])};
  const sourceBytes=[65,66,67],db=b=>digest(b.join(','));let saved;
  inv.transaction(null,()=>L.init('user','c0','e1'));inv.transactionKeys(0,['a'],s=>L.listPage(s,0,null,{items:[item],next:null}));inv.transaction(1,s=>L.changes(s,1,'c0',{items:[],final:'c1'}));
  C.bootstrap(V,control,registry);
  const policy=rules=>C.replacePolicy(control,control.load().state.revision,rules,{ownerAuthorized:true,receipt:'operator'});policy([rule]);
  function under(f){if(locked)throw Error('outer lock nested');locked=true;try{return f()}finally{locked=false}}
  const base={now:()=>now,writerId:'writer',currentConfig:()=>cfg,rootId:()=> 'root',meta:id=>JSON.parse(JSON.stringify(meta[id])),leaseValid:j=>locked&&!flags.expired&&j.metadata.work.expires>now,digestText:digest,digestBytes:db,
   readRaw:()=>{body++;return sourceBytes.slice()},preserve:(key,b,m)=>{saved={objectId:'saved',key,mime:m,bytes:b.slice(),ownerOnly:true,identityVerified:true};return {objectId:'saved',sha256:db(b),bytes:b.length,readbackVerified:true}}};
  const privateRun=()=>under(()=>W.next(inv,'private','p'+now,()=>now,10000,j=>P.process(base,cfg,j),null,{policyRevision:cfg.revision}));privateRun();
  const pub={...base,provenance:()=>({status:flags.echo?'VERIFIED_REPLICA_NO_ECHO':'KNOWN_OUTPUT_REVIEW'}),controlStore:control,readPrivate:()=>{rawReads++;if(flags.moveDuringRead)meta.folder.parents=['folder'];return {...saved,ownerOnly:!flags.shared,bytes:flags.corrupt?[0,0,0]:saved.bytes.slice()}},
   screen:(s,r,b,st)=>flags.noScreen?null:{key:V.key(s),version:s.version,sha256:r.sha256,label:r.label,mime:r.mime,registryRevision:st.registry.revision,policyRevision:st.policy.revision,passed:true,scope:'creative',privateData:false,credentials:!!flags.secret,thirdPartyOriginal:false,derived:false},
   projectEvidence:(s,r,st)=>flags.unclassified?null:{key:V.key(s),version:s.version,sha256:r.sha256,label:r.label,mime:r.mime,registryRevision:st.registry.revision,ownerVerified:true,folderBindings:[{folderId:flags.wrongFolder?'not_ancestor':'folder',projectId:project.id}],kind:'chapter'},
   getJournal:k=>journal[k],putJournal:(k,v)=>{journal[k]=v},destination:path=>dest[path]||null,destinationHead:()=>{if(flags.revokeBeforeWrite){flags.revokeBeforeWrite=false;policy([])}return String(writes)},
   createOnly:x=>{if(dest[x.path]||x.expectedHead!==String(writes))throw Error('CAS');writes++;dest[x.path]={bytes:x.bytes.slice(),sha256:x.sha256};if(flags.lost)throw Error('lost');if(flags.revokeAfterWrite)policy([])},
   readDestination:path=>dest[path]&&{bytes:flags.badDestination?[0]:dest[path].bytes,receiptId:'dest'},recordDifference:()=>{},refreshIndex:()=>{if(flags.indexFail)throw Error('index failed');indices++}};
  const revision=()=>[cfg.revision,control.loadHeader().state.registry.revision,control.loadHeader().state.policy.revision,'classification1','screen1'].join(':');
  const go=()=>under(()=>W.next(inv,'public','u'+now,()=>now,10000,j=>B.process(V,A,C,E,P,M,{...pub,strictProvenance:!!flags.strict},j),null,{lane:'publication',policyRevision:revision()}));
  return {inv,control,cfg,meta,flags,go,privateRun,policy,rule,advance:n=>now+=n,stats:()=>({body,rawReads,writes,indices}),row:()=>inv.load().state.rows.a};
 }
 let x=fixture();ok(x.row().work.status==='PRIVATE_PENDING'&&x.stats().body===1,'private worker feeds durable publication queue');
 let r=x.go();ok(r.status==='REPRESENTATION_VERIFIED'&&x.stats().writes===1&&x.stats().body===1&&x.stats().rawReads===1,'private exact bytes reach real policy and executor without source redownload: '+JSON.stringify(r));
 ok(Object.values(x.control.load().state.rows)[0].status==='VERIFIED_VERSION'&&Object.values(x.row().workReceipts)[0].privateReceipt==='saved','verified binding and queue receipt both persisted');
 ok(x.go().status==='IDLE'&&x.privateRun().status==='IDLE','completed source idle in both lanes');
 x=fixture();x.policy([]);ok(x.go().status==='PRIVATE_PENDING'&&x.stats().writes===0,'private read consent not publication grant');
 ok(x.go().status==='IDLE'&&x.privateRun().status==='IDLE','held publication does not spin or trigger private download');
 x.policy([x.rule]);ok(x.go().status==='REPRESENTATION_VERIFIED'&&x.stats().body===1,'policy revision automatically wakes private receipt');
 x=fixture();x.flags.corrupt=true;ok(x.go().status==='PRIVATE_PENDING'&&x.stats().writes===0,'corrupt private bytes denied');
 x=fixture();x.flags.shared=true;ok(x.go().status==='PRIVATE_PENDING'&&x.stats().writes===0,'private object sharing denied');
 x=fixture();x.cfg.rules=[];x.cfg.revision++;ok(x.go().status==='PRIVATE_PENDING'&&x.stats().rawReads===0,'read consent revoked before private reread');
 x=fixture();x.meta.a.version='2';ok(x.go().status==='PRIVATE_PENDING'&&x.stats().rawReads===0,'changed live source blocked');
 x=fixture();x.flags.moveDuringRead=true;ok(x.go().status==='PRIVATE_PENDING'&&x.stats().writes===0,'ancestry change during private read blocked');
 x=fixture();x.flags.wrongFolder=true;ok(x.go().status==='PRIVATE_PENDING'&&x.stats().writes===0,'nonancestor cannot classify');
 x=fixture();x.flags.secret=true;ok(x.go().status==='PRIVATE_PENDING'&&x.stats().writes===0,'screening failure overrides approved scope');
 x=fixture();x.flags.noScreen=true;ok(x.go().status==='PRIVATE_PENDING'&&x.stats().writes===0,'no screening no public write');
 x=fixture();x.flags.revokeBeforeWrite=true;ok(x.go().status==='LEASED_RECOVERY_REQUIRED'&&x.stats().writes===0,'late policy revocation fenced immediately before write');
 x.advance(10000);ok(x.privateRun().status==='IDLE','expired public lease cannot be claimed by private worker');
 ok(x.go().status==='PRIVATE_PENDING'&&x.stats().writes===0,'publication lane recovers own lease');
 x=fixture();x.flags.lost=true;ok(x.go().status==='LEASED_RECOVERY_REQUIRED'&&x.stats().writes===1,'ambiguous commit retains publication lease');
 x.flags.lost=false;x.advance(10000);ok(x.go().status==='REPRESENTATION_VERIFIED'&&x.stats().writes===1,'lost commit recovered without duplicate public write');
 x=fixture();x.flags.revokeAfterWrite=true;ok(x.go().status==='PRIVATE_PENDING'&&x.stats().writes===1&&x.stats().indices===0,'after-commit revocation records historical write and no index');
 x=fixture();x.flags.badDestination=true;ok(x.go().status==='PRIVATE_PENDING'&&x.stats().indices===0,'bad destination readback not complete');
 x.flags.badDestination=false;x.advance(21600000);ok(x.go().status==='REPRESENTATION_VERIFIED'&&x.stats().writes===1,'bounded recheck recovers without rewriting destination');
 x=fixture();x.flags.indexFail=true;ok(x.go().status==='LEASED_RECOVERY_REQUIRED'&&x.stats().writes===1,'index interruption not marked complete');
 x.flags.indexFail=false;x.advance(10000);ok(x.go().status==='REPRESENTATION_VERIFIED'&&x.stats().writes===1,'index interruption recovery keeps original bytes');
 x=fixture();x.flags.echo=true;ok(x.go().status==='PRIVATE_PENDING'&&x.stats().rawReads===0&&x.stats().writes===0,'known replica fenced even with earlier private receipt');
 x=fixture();x.flags.strict=true;ok(x.go().status==='PRIVATE_PENDING'&&x.stats().writes===0,'strict production guard holds edited known output');
 return out;
}
if(typeof module!=='undefined'&&module.exports){module.exports=run;if(require.main===module)console.log(JSON.stringify(run(require('./policy_core.js'),require('./scope_authority.js'),require('./control_state.js'),require('./transfer_executor.js'),require('./source_worker.js'),require('./semantic_evidence.js'),require('./publication_worker.js'),require('./ledger_core.js'),require('./checkpoint_store.js'),require('./work_queue.js'),require('./project_registry.json'),s=>require('node:crypto').createHash('sha256').update(s).digest('hex')),null,2));}
