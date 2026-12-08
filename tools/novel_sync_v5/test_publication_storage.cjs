'use strict';
function run(P,S,digest){
 const tests=[],ok=(v,n)=>{if(!v)throw Error(n);tests.push(n);},fails=(f,n)=>{let x=false;try{f()}catch(_){x=true}ok(x,n);};
 const db=b=>digest(b.join(',')),bytes=[65,66,67],p={objectId:'raw',key:digest('key'),sha256:db(bytes),mime:'text/plain',bytes:3};
 let held=true,flags={},reads=0;
 const env={held:()=>held,meta:id=>id==='folder'?{id,mimeType:'application/vnd.google-apps.folder',trashed:false,ownedByMe:true,shared:!!flags.folderShared}:{id,mimeType:p.mime,trashed:false,ownedByMe:true,shared:!!flags.shared,version:flags.changed?'2':'1',size:'3',parents:[flags.moved?'other':'folder'],capabilities:{canDownload:true},appProperties:{v5PrivateRawKey:flags.key?'bad':p.key,novelV5Writer:'writer'}},permissions:id=>({permissions:flags.permission?[{type:'user',role:'owner'},{type:'anyone',role:'reader'}]:[{type:'user',role:'owner'}],nextPageToken:flags.page?'next':null}),raw:()=>{reads++;if(flags.changeOnRead)flags.changed=true;return flags.corrupt?[0,0,0]:bytes.slice()},digestBytes:db};
 const read=P.rawReader(env,'folder','writer');
 ok(read(p).identityVerified&&reads===1,'owner-only exact private raw readback');
 held=false;fails(()=>read(p),'no private read without writer lock');held=true;
 for(const [flag,name] of [['folderShared','shared control folder rejected'],['shared','shared private raw rejected'],['moved','moved private raw rejected'],['key','wrong private key rejected'],['permission','non-owner permission rejected'],['page','incomplete permission listing rejected']]){
  flags={[flag]:true};let n=reads;fails(()=>read(p),name);ok(reads===n,name+' before reading bytes');
 }
 flags={changeOnRead:true};fails(()=>read(p),'version changed during private read rejected');
 flags={corrupt:true};fails(()=>read(p),'private digest mismatch rejected');flags={};
 let objs={},heads={},seq=0,failHead=false,corruptRead=false,writes=0;
 const io={digest,head:k=>heads[k]||null,setHead:(k,r)=>{if(failHead)throw Error('lost pointer');heads[k]=r},put:(scope,raw)=>{writes++;let id='o'+(++seq);objs[id]=raw;return id},get:id=>corruptRead?'{}':objs[id]};
 const audit=P.build(S,io,()=>held,'pub'),jid=digest('job1'),j1={jid,status:'WRITE_INTENT'},j2={jid,status:'REPRESENTATION_VERIFIED'};
 held=false;fails(()=>audit.putJournal(jid,j1),'audit requires writer lock');held=true;
 audit.putJournal(jid,j1);audit.putJournal(jid,j2);ok(audit.getJournal(jid).status===j2.status&&audit.journalHistory(jid,10).values[1].status===j1.status,'append-only journal keeps prior write intent');
 let n=writes;audit.putJournal(jid,j2);ok(writes===n,'identical journal retry no new object');
 failHead=true;fails(()=>audit.putJournal(jid,{jid,status:'RETRY'}),'pointer interruption fails closed');failHead=false;
 ok(audit.getJournal(jid).status===j2.status,'failed append leaves previous pointer intact');
 audit.putJournal(jid,{jid,status:'RETRY'});ok(audit.journalHistory(jid,2).more,'bounded audit history traversal');
 corruptRead=true;fails(()=>audit.getJournal(jid),'tampered audit object rejected');corruptRead=false;
 const rec={key:'drive:user:source',version:'1',sha256:p.sha256,label:'raw',path:'小說/test/來源原件/a',projectId:'p00001',authority:'SOURCE_ONLY',destinationReceipt:'git:blob'};
 audit.event('index',rec);n=writes;audit.event('index',rec);ok(writes===n,'index receipt retry idempotent');
 fails(()=>audit.event('index',{...rec,destinationReceipt:'git:other'}),'same event with conflicting receipt rejected');
 audit.event('difference',rec);ok(writes>n,'difference and index have separate immutable identities');
 for(let i=0;i<50;i++){let k=digest('job'+(i+10));audit.putJournal(k,{jid:k,status:'WRITE_INTENT'});}
 ok(Object.keys(heads).length<=16,'bounded partition pointers across many jobs');
 const source={provider:'drive',scope:'user',id:'source',version:'1'},rep={sha256:p.sha256,label:'raw',mime:p.mime,bytes:3},st={registry:{revision:1,projects:[{id:'p00001'}]},policy:{revision:1}};
 const e={screen:{passed:true,scope:'creative',privateData:false,credentials:false,thirdPartyOriginal:false,derived:false},project:{folderBindings:[{folderId:'creative',projectId:'p00001'}],kind:'chapter'}},op={ownerAuthorized:true,receipt:'owner-fixture'};
 fails(()=>audit.putEvidence(source,rep,st,1,e,{}),'untrusted evidence cannot authorize');
 fails(()=>audit.putEvidence(source,rep,st,1,{...e,screen:{...e.screen,credentials:true}},op),'screen with credentials rejected');
 audit.putEvidence(source,rep,st,1,e,op);
 ok(audit.getEvidence(source,rep,st,1).project.ownerVerified===true,'persisted owner attestation exact scope');
 ok(!audit.getEvidence({...source,version:'2'},rep,st,1),'new source version cannot reuse attestation');
 ok(!audit.getEvidence(source,rep,{...st,policy:{revision:2}},1),'new policy cannot reuse attestation');
 ok(!audit.getEvidence(source,rep,{...st,registry:{...st.registry,revision:2}},1),'new registry cannot reuse attestation');
 ok(!audit.getEvidence(source,rep,st,2),'new classifier revision cannot reuse attestation');
 fails(()=>audit.putEvidence(source,rep,st,1,{...e,project:{...e.project,kind:'setting'}},op),'same evidence identity cannot be overwritten');
 return tests;
}
if(typeof module!=='undefined'&&module.exports){module.exports=run;if(require.main===module)console.log(JSON.stringify(run(require('./publication_storage.gs'),require('./checkpoint_store.js'),s=>require('node:crypto').createHash('sha256').update(s).digest('hex')),null,2));}
