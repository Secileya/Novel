'use strict';
function run(F,S,digest){
 let tests=[],ok=(x,n)=>{if(!x)throw Error(n);tests.push(n)},fails=(f,n)=>{let b=false;try{f()}catch(_){b=true}ok(b,n)};
 const config={enabled:true,ownerApproved:true,metadataScopeApproved:true,separateWriterConfirmed:true,mode:'SYNTHETIC_PRIVATE_ONLY',writerId:'writer',runId:'fixture01',revision:1},folder='application/vnd.google-apps.folder';
 function decode64(s){const abc='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';let b=[],n=0,v=0;for(let c of s){if(c==='=')break;let k=abc.indexOf(c);if(k<0)throw Error('base64');v=(v<<6)|k;n+=6;if(n>=8){n-=8;b.push((v>>n)&255)}}return b;}
 function validPng(b){function u(i){return ((b[i]<<24)|(b[i+1]<<16)|(b[i+2]<<8)|b[i+3])>>>0}function crc(a){let c=0xffffffff;for(let x of a){c^=x;for(let j=0;j<8;j++)c=(c>>>1)^((c&1)?0xedb88320:0)}return (c^0xffffffff)>>>0}
 if(b.slice(0,8).join(',')!=='137,80,78,71,13,10,26,10')return false;let i=8,types=[];while(i+12<=b.length){let l=u(i);if(i+12+l>b.length||crc(b.slice(i+4,i+8+l))!==u(i+8+l))return false;types.push(String.fromCharCode(...b.slice(i+4,i+8)));i+=12+l;}return i===b.length&&types.join(',')==='IHDR,IDAT,IEND';}
 function fixture(){let state=null,props={},files={},seq=0,creates=0,flags={},seed=null;files.root={id:'root',mimeType:folder,ownedByMe:true,shared:false,trashed:false};
 let enc=s=>Array.from(s,c=>c.charCodeAt(0)),db=b=>digest(b.join(','));
 const env={writerId:'writer',held:()=>true,current:()=>config,otherMode:()=>!!flags.other,hasConfiguration:()=>!!flags.existing,getState:()=>state&&JSON.parse(JSON.stringify(state)),setState:v=>state=JSON.parse(JSON.stringify(v)),root:()=>files.root,meta:id=>files[id],permissions:()=>({permissions:[{type:'user',role:'owner'}]}),raw:id=>files[id].body,encode:enc,decode64,digestText:digest,digestBytes:db,allocate:()=> 'f'+(++seq),find:id=>flags.invisible?null:files[id],create:(id,parent,r,tag)=>{if(files[id]){let e=Error('exists');e.code=409;throw e;}creates++;files[id]={id,name:r.name,mimeType:r.mime,parents:[parent],version:'1',size:r.bytes&&r.bytes.length,sha256Checksum:r.bytes?db(r.bytes):null,ownedByMe:true,shared:false,trashed:false,appProperties:{v5UnifiedFixture:tag,v5FixtureRole:r.role},body:r.bytes};if(flags.lost){flags.lost=false;throw Error('lost response');}return {id}},isConflict:e=>e.code===409,get:k=>props[k]??null,set:v=>Object.assign(props,v),bootstrap:(folder,reg)=>{seed=reg;}};
 return {flags,props,files,stats:()=>({creates,seq}),seed:()=>seed,state:()=>state,go:()=>F.prepare(S,env,config)};
 }
 let specs=F.spec(config,{encode:s=>Array.from(s,c=>c.charCodeAt(0)),decode64});ok(validPng(specs.find(r=>r.role==='new_png').bytes),'complete PNG chunk CRC fixture');
 let x=fixture();x.flags.other=true;fails(()=>x.go(),'existing publication or unrelated setup denied');
 x=fixture();x.flags.existing=true;fails(()=>x.go(),'existing config cannot be adopted silently');
 x=fixture();x.flags.lost=true;fails(()=>x.go(),'lost creation response');x.flags.invisible=true;ok(x.go().status==='CLOUD_FIXTURE_ROLE_VERIFIED'&&x.stats().seq===1&&x.stats().creates===1,'same preallocated role recovers even if list invisible');x.flags.invisible=false;
 for(let i=0;i<7;i++)ok(x.go().status==='CLOUD_FIXTURE_ROLE_VERIFIED','one synthetic role '+i);
 ok(x.go().status==='CLOUD_FIXTURE_PREPARED'&&x.stats().creates===8,'all roles verified before configuring');
 let read=JSON.parse(x.props.NOVEL_V5_PRIVATE_SOURCE_CONFIG),archive=JSON.parse(x.props.NOVEL_V5_PRIVATE_ARCHIVE_CONFIG);
 ok(read.rules.length===3&&read.rules.every(r=>['known_text','new_text','new_png'].some(k=>r.sourceId===x.state().roles[k].id)&&!r.folderId&&Array.isArray(r.allowedSha256)&&r.allowedSha256.length===(r.id==='fixture-new_text'?2:1))&&archive.existingFolders[0].folderId===x.state().roles.known.id,'only exact synthetic file IDs read and exact adopted parent');
 ok(x.seed().projects.length===1&&!Object.keys(x.props).some(k=>/FORWARD|PUBLICATION|GIT_/.test(k)),'synthetic-only seed and no public/Git permission');
 ok(x.go().status==='CLOUD_FIXTURE_PREPARED'&&x.stats().creates===8&&/^[a-f0-9]{64}$/.test(x.state().configurationSha256),'completed setup idempotent and config hash pinned');
 let altered=x.files[x.state().roles.new_text.id],savedSha=altered.sha256Checksum;altered.sha256Checksum=digest('foreign');fails(()=>x.go(),'setup will not read foreign replacement bytes');altered.sha256Checksum=savedSha;
 x.props.NOVEL_V5_PRIVATE_SOURCE_ENABLED='false';fails(()=>x.go(),'revoked config never reenabled');
 x=fixture();x.go();let id=x.state().roles.control.id;x.files[id].shared=true;fails(()=>x.go(),'shared role blocks setup');
 fails(()=>F.config({...config,metadataScopeApproved:false},'writer'),'metadata approval explicit');
 return tests;
}
module.exports=run;
