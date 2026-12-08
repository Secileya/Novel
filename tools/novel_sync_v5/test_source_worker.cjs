'use strict';
function run(L,S,W,R,P,digest){
 const out=[],ok=(v,n)=>{if(!v)throw Error(n);out.push(n);};
 function fixture(){
 let objs={},heads={},seq=0,locked=false,body=0,saves=0,reads=0,now=1000,flags={};
 const io={digest,head:s=>heads[s]||null,setHead:(s,v)=>heads[s]=v,put:(s,raw)=>{let id='o'+(++seq);objs[id]=raw;return id},get:id=>objs[id],lock:fn=>{if(locked)throw Error('nested');locked=true;try{return fn()}finally{locked=false}}};
 const cfg={enabled:true,mode:'PRIVATE_RAW_ONLY',writerId:'writer',folderId:'control',controlIds:['control'],revision:1,rules:[{id:'r1',effect:'allow',ownerApproved:true,folderId:'creative',mimes:['text/plain'],maxBytes:1024}]};
 const mk=(id,name,mime,parents)=>({id,name,mimeType:mime,parents,version:'1',ownedByMe:true,shared:false,trashed:false,modifiedTime:'t',capabilities:{canDownload:true},size:'3'});
 let meta={root:mk('root','root','application/vnd.google-apps.folder',[]),creative:mk('creative','creative','application/vnd.google-apps.folder',['root']),nested:mk('nested','nested','application/vnd.google-apps.folder',['creative']),control:mk('control','control','application/vnd.google-apps.folder',['root']),a:mk('a','chapter.txt','text/plain',['nested'])};
 let item={id:'a',name:meta.a.name,mime:meta.a.mimeType,parents:meta.a.parents,version:'1'};
 R.withStore(S,io,st=>{st.transaction(null,()=>L.init('user','c0','e1'));st.transactionKeys(0,['a'],s=>L.listPage(s,0,null,{items:[item],next:null}));st.transaction(1,s=>L.changes(s,1,'c0',{items:[],final:'c1'}));});
 const env={provenance:()=>({status:flags.echo?'VERIFIED_REPLICA_NO_ECHO':flags.derived?'KNOWN_DERIVED_REVIEW':'KNOWN_OUTPUT_REVIEW'}),now:()=>now,currentConfig:()=>flags.revoke?{...cfg,revision:2,rules:[]}:cfg,rootId:()=> 'root',meta:id=>{reads++;return JSON.parse(JSON.stringify(meta[id]));},leaseValid:job=>locked&&!flags.expired&&job.metadata.work.expires>now,readRaw:()=>{body++;if(flags.move)meta.nested.parents=['control'];if(flags.version)meta.a.version='2';return [1,2,3]},digestBytes:x=>digest(x.join(',')),digestText:digest,preserve:(key,b,m)=>{saves++;if(flags.lost)throw Error('lost response');return {objectId:'saved',sha256:digest(b.join(',')),bytes:b.length,readbackVerified:!flags.bad}}};
 const go=()=>R.withStore(S,io,st=>W.next(st,'worker','nonce',()=>now,10000,job=>P.process(env,cfg,job),null,{policyRevision:cfg.revision}));
 return {cfg,meta,flags,go,advance:n=>now+=n,stats:()=>({body,saves,reads}),state:()=>S.build(io,'inventory_user').load().state,io};
 }
 let x=fixture();P.config(x.cfg,'writer');ok(x.go().status==='PRIVATE_PENDING'&&x.stats().body===1&&x.stats().saves===1,'authorized nested raw read and private preservation through actual queue/store contract');
 let row=x.state().rows.a;ok(row.work.reason==='PRIVATE_RAW_VERIFIED_PUBLICATION_PENDING'&&Object.values(row.privateReceipts)[0].liveVersionVerified===true,'private proof persisted without public completion');
 ok(x.go().status==='IDLE'&&x.stats().body===1,'no duplicate source read on idle');
 x=fixture();x.cfg.rules=[];ok(x.go().status==='METADATA_PENDING'&&x.stats().body===0,'unapproved source not read');
 x=fixture();x.cfg.rules.push({id:'deny',effect:'deny',folderId:'nested'});ok(x.go().status==='METADATA_PENDING'&&x.stats().body===0,'ancestor deny takes priority');
 x=fixture();x.meta.nested.parents=['control'];ok(x.go().status==='METADATA_PENDING'&&x.stats().body===0,'nested control subtree excluded from content reads');
 x=fixture();x.meta.nested.parents=['nested'];ok(x.go().status==='METADATA_PENDING'&&x.stats().body===0,'ancestry cycle held');
 x=fixture();x.meta.a.shared=true;ok(x.go().status==='METADATA_PENDING'&&x.stats().body===0,'shared source held');
 x=fixture();x.meta.a.shortcutDetails={targetId:'secret'};ok(x.go().status==='METADATA_PENDING'&&x.stats().body===0,'shortcut target never dereferenced');
 x=fixture();x.flags.move=true;ok(x.go().status==='RETRY'&&x.stats().saves===0,'ancestor moved during raw read blocks saving');
 x=fixture();x.flags.version=true;ok(x.go().status==='RETRY'&&x.stats().saves===0,'changed source version blocks saving');
 x=fixture();x.flags.revoke=true;ok(x.go().status==='RETRY'&&x.stats().saves===0&&x.stats().body===0,'revoked read policy blocks source read and save');
 x=fixture();x.flags.bad=true;ok(x.go().status==='LEASED_RECOVERY_REQUIRED'&&!x.state().rows.a.privateReceipts,'bad private readback not recorded as verified');
 x=fixture();x.flags.lost=true;ok(x.go().status==='LEASED_RECOVERY_REQUIRED','ambiguous preservation response recoverable');
 x=fixture();x.go();R.withStore(S,x.io,st=>{let rev=st.loadHeader().state.revision;st.transactionKeys(rev,['a'],s=>L.changes(s,rev,'c1',{items:[{id:'a',version:'2',name:'chapter.txt',mime:'text/plain',parents:['nested']}],final:'c2'}));});ok(Object.keys(x.state().rows.a.privateReceipts).length===1&&!x.state().rows.a.work,'source edit retains private receipt and queues new work');
 x=fixture();const allow=x.cfg.rules[0];x.cfg.rules=[];x.go();ok(x.go().status==='IDLE','metadata hold does not repeatedly consume calls');x.cfg.rules=[allow];x.cfg.revision++;ok(x.go().status==='PRIVATE_PENDING'&&x.stats().body===1,'new read-policy revision wakes held source without manual sorting');
 x=fixture();x.meta.nested.parents=['control'];x.go();x.meta.nested.parents=['creative'];x.advance(21600000);ok(x.go().status==='PRIVATE_PENDING','ancestor move reconsidered at bounded metadata recheck without leaf event');
 x=fixture();x.flags.echo=true;ok(x.go().status==='METADATA_PENDING'&&x.stats().body===0&&x.state().rows.a.work.reason==='VERIFIED_REPLICA_NO_ECHO','exact known output held before raw download');
 x.flags.echo=false;x.advance(21600000);ok(x.go().status==='PRIVATE_PENDING'&&x.stats().body===1,'changed output becomes source candidate after recheck');
 x=fixture();x.cfg.rules=[{id:'exact',effect:'allow',ownerApproved:true,sourceId:'a',mimes:['text/plain'],maxBytes:1024,allowedSha256:[digest('1,2,3')]}];P.config(x.cfg,'writer');ok(x.go().status==='METADATA_PENDING'&&x.stats().body===0,'missing digest never downloads exact-approved content');
 x=fixture();x.cfg.rules=[{id:'exact',effect:'allow',ownerApproved:true,sourceId:'a',mimes:['text/plain'],maxBytes:1024,allowedSha256:[digest('1,2,3')]}];x.meta.a.sha256Checksum=digest('1,2,3');ok(x.go().status==='PRIVATE_PENDING'&&x.stats().body===1,'exact approved checksum allows source read');
 x=fixture();x.cfg.rules=[{id:'exact',effect:'allow',ownerApproved:true,sourceId:'a',mimes:['text/plain'],maxBytes:1024,allowedSha256:[digest('other')]}];x.meta.a.sha256Checksum=digest('other');ok(x.go().status==='METADATA_PENDING'&&x.stats().saves===0,'raw digest mismatch cannot preserve unapproved data');
 x=fixture();x.flags.derived=true;ok(x.go().status==='METADATA_PENDING'&&x.stats().body===0&&x.state().rows.a.work.reason==='EDITED_DERIVATIVE_REVIEW_REQUIRED','edited derivative cannot enter ordinary source lane');
 return out;
}
if(typeof module!=='undefined'&&module.exports)module.exports=run;
