'use strict';
function run(F,S,digest){
 let tests=[],ok=(x,n)=>{if(!x)throw Error(n);tests.push(n)},fails=(f,n)=>{let b=false;try{f()}catch(_){b=true}ok(b,n)};
 const config={enabled:true,ownerApproved:true,metadataScopeApproved:true,separateWriterConfirmed:true,mode:'SYNTHETIC_PRIVATE_ONLY',writerId:'writer',runId:'fixture01',revision:1},folder='application/vnd.google-apps.folder';
 function fixture(){let state=null,props={},files={},seq=0,creates=0,flags={},seed=null;files.root={id:'root',mimeType:folder,ownedByMe:true,shared:false,trashed:false};
 let enc=s=>Array.from(s,c=>c.charCodeAt(0)),db=b=>digest(b.join(','));
 const env={writerId:'writer',held:()=>true,current:()=>config,otherMode:()=>!!flags.other,hasConfiguration:()=>!!flags.existing,getState:()=>state&&JSON.parse(JSON.stringify(state)),setState:v=>state=JSON.parse(JSON.stringify(v)),root:()=>files.root,meta:id=>files[id],permissions:()=>({permissions:[{type:'user',role:'owner'}]}),raw:id=>files[id].body,encode:enc,decode64:()=>[137,80,78,71,13,10,26,10],digestText:digest,digestBytes:db,allocate:()=> 'f'+(++seq),find:id=>flags.invisible?null:files[id],create:(id,parent,r,tag)=>{if(files[id]){let e=Error('exists');e.code=409;throw e;}creates++;files[id]={id,name:r.name,mimeType:r.mime,parents:[parent],version:'1',size:r.bytes&&r.bytes.length,ownedByMe:true,shared:false,trashed:false,appProperties:{v5UnifiedFixture:tag,v5FixtureRole:r.role},body:r.bytes};if(flags.lost){flags.lost=false;throw Error('lost response');}return {id}},isConflict:e=>e.code===409,get:k=>props[k]??null,set:v=>Object.assign(props,v),bootstrap:(folder,reg)=>{seed=reg;}};
 return {flags,props,files,stats:()=>({creates,seq}),seed:()=>seed,state:()=>state,go:()=>F.prepare(S,env,config)};
 }
 let x=fixture();x.flags.other=true;fails(()=>x.go(),'existing publication or unrelated setup denied');
 x=fixture();x.flags.existing=true;fails(()=>x.go(),'existing config cannot be adopted silently');
 x=fixture();x.flags.lost=true;fails(()=>x.go(),'lost creation response');x.flags.invisible=true;ok(x.go().status==='CLOUD_FIXTURE_ROLE_VERIFIED'&&x.stats().seq===1&&x.stats().creates===1,'same preallocated role recovers even if list invisible');x.flags.invisible=false;
 for(let i=0;i<7;i++)ok(x.go().status==='CLOUD_FIXTURE_ROLE_VERIFIED','one synthetic role '+i);
 ok(x.go().status==='CLOUD_FIXTURE_PREPARED'&&x.stats().creates===8,'all roles verified before configuring');
 let read=JSON.parse(x.props.NOVEL_V5_PRIVATE_SOURCE_CONFIG),archive=JSON.parse(x.props.NOVEL_V5_PRIVATE_ARCHIVE_CONFIG);
 ok(read.rules.length===1&&read.rules[0].folderId===x.state().roles.source.id&&archive.existingFolders[0].folderId===x.state().roles.known.id,'only synthetic subtree read and exact adopted parent');
 ok(x.seed().projects.length===1&&!Object.keys(x.props).some(k=>/FORWARD|PUBLICATION|GIT_/.test(k)),'synthetic-only seed and no public/Git permission');
 ok(x.go().status==='CLOUD_FIXTURE_PREPARED'&&x.stats().creates===8,'completed setup idempotent');
 x.props.NOVEL_V5_PRIVATE_SOURCE_ENABLED='false';fails(()=>x.go(),'revoked config never reenabled');
 x=fixture();x.go();let id=x.state().roles.control.id;x.files[id].shared=true;fails(()=>x.go(),'shared role blocks setup');
 fails(()=>F.config({...config,metadataScopeApproved:false},'writer'),'metadata approval explicit');
 return tests;
}
module.exports=run;
