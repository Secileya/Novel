'use strict';
function run(P,S,G,V,reg,digest){
 const out=[],ok=(v,n)=>{if(!v)throw Error(n);out.push(n);},fails=(f,n)=>{let x=false;try{f()}catch(_){x=true;}ok(x,n);};
 let heads={},objs={},seq=0,reads=0,writes=0,held=true;
 const io={digest,head:k=>heads[k]||null,setHead:(k,p)=>heads[k]=p,put:(s,v)=>{writes++;let k='o'+(++seq);objs[k]=v;return k},get:k=>{reads++;return objs[k]},lock:f=>f()};
 const store=S.build(io,P.SCOPE),p=P.build(S,store,digest,()=>held),hash=digest('raw'),git={provider:'github',repository:G.REPO,branch:'main',path:reg.projects[0].path+'/raw.txt',commit:'1'.repeat(40),blob:'2'.repeat(40),mode:'100644',bytes:4,sha256:hash,readbackVerified:true};
 const drive={provider:'drive',scope:'user',id:'d1',version:'1',parentId:'folder',mime:'text/plain',ownerOnly:true,bytes:4,sha256:hash,readbackVerified:true};
 const witness=(source,destination,transferReceipt='transfer')=>({source,destination,authority:'SOURCE_ONLY',transferReceipt});
 const meta={id:'d1',version:'1',sha256Checksum:hash,size:'4',mimeType:'text/plain',trashed:false,ownedByMe:true,shared:false,parents:['folder']};
 ok(p.drive(meta).status==='NO_RECEIPT'&&p.gitView().lookup(git.path)===null,'empty store cannot exclude sources');
 fails(()=>p.record({...witness(git,drive),authority:'CANON'}),'source-only authority required');
 fails(()=>p.record(witness({...git,readbackVerified:false},drive)),'source readback required');
 fails(()=>p.record(witness(git,{...drive,sha256:digest('other')})),'same bytes hash required');
 fails(()=>p.record(witness({...git,branch:'validation/foo'},drive)),'fixture branch not admitted as main evidence');
 fails(()=>p.record(witness(git,{...drive,ownerOnly:false})),'private owner identity required');
 const r=p.record(witness(git,drive));ok(r.kind==='GITHUB_REPLICA'&&p.drive(meta).status==='VERIFIED_REPLICA_NO_ECHO','Git to Drive receipt exact current metadata');
 let w=writes;p.record(witness({...git,commit:'3'.repeat(40)},drive));ok(writes===w,'unrelated Git head changes no duplicate receipt');
 for(const [change,n] of [[{version:'2'},'new version'],[{sha256Checksum:digest('edit')},'edited bytes'],[{sha256Checksum:undefined},'missing provider SHA'],[{parents:['moved']},'moved object'],[{shared:true},'shared object'],[{id:'other'},'different id']])ok(p.drive({...meta,...change}).status!=='VERIFIED_REPLICA_NO_ECHO',n+' cannot be silently excluded');
 fails(()=>p.record(witness({...git,path:'other.txt'},drive)),'conflicting lineage same destination version held');
 let old=store.loadHeader().ptr;p.record(witness(git,{...drive,version:'2'},'new-transfer'));ok(p.drive({...meta,version:'2'}).status==='VERIFIED_REPLICA_NO_ECHO'&&p.drive(meta).status==='KNOWN_OUTPUT_REVIEW','new readback version does not implicitly suppress old');
 ok(JSON.parse(objs[store.loadHeader().ptr.id]).previous.sha256===old.sha256,'previous receipt preserved in checkpoint history');
 const view=p.gitView(),gr=view.revision,oldReads=reads;p.record(witness(git,{...drive,id:'d2'},'second-drive'));let dr=reads;
 ok(p.gitView().revision===gr,'Drive-only receipt does not invalidate Git inventory');
 let beforeEmpty=reads;ok(view.lookup(git.path)===null&&reads===beforeEmpty,'empty Git receipt view reads no shards');
 p.record(witness(drive,git));
 const pinned=p.gitView();p.record(witness(drive,{...git,path:git.path+'new'},'next-git'));fails(()=>pinned.lookup(git.path),'pinned Git provenance revision change rejected');
 const fresh=p.gitView(),before=reads,proof=fresh.lookup(git.path),after=reads;for(let i=0;i<50;i++)fresh.lookup('other'+i);
 ok(proof.kind==='DRIVE_REPLICA'&&after-before===17&&reads===after,'one bulk private read for all Git lookups');
 const row={path:git.path,blob:git.blob,mode:git.mode,type:'blob'};
 ok(G.classify(row,reg,fresh.lookup).role==='VERIFIED_REPLICA_NO_ECHO','Git inventory consumes verified receipt');
 ok(G.classify({...row,blob:'4'.repeat(40)},reg,fresh.lookup).role==='MODIFIED_KNOWN_OUTPUT_REVIEW','edited Git output reviewed');
 ok(G.classify({...row,path:git.path+'2'},reg,fresh.lookup).role!=='VERIFIED_REPLICA_NO_ECHO','similar path not excluded');
 const internal=p.record({...witness(drive,{...drive,id:'d3'},'archive'),internalArchive:true});ok(internal.kind==='DRIVE_INTERNAL_REPLICA'&&p.drive({...meta,id:'d3'}).status==='VERIFIED_REPLICA_NO_ECHO','private project copy has exact no-echo witness');
 fails(()=>p.record({...witness(drive,drive),internalArchive:true}),'same Drive object cannot be its own replica');
 fails(()=>p.record(witness(drive,{...drive,id:'d4'})),'same-provider receipt requires explicit internal archive');
 held=false;fails(()=>p.drive(meta),'reader lock required');fails(()=>p.record(witness(git,drive)),'writer lock required');
 return out;
}
if(typeof module!=='undefined'&&module.exports){module.exports=run;if(require.main===module){const c=require('node:crypto');console.log(JSON.stringify(run(require('./provenance.js'),require('./checkpoint_store.js'),require('./git_inventory.js'),require('./policy_core.js'),require('./project_registry.json'),s=>c.createHash('sha256').update(s).digest('hex')),null,2));}}
