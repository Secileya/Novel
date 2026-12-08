'use strict';
function run(G,digest,gitDigest){
 const tests=[],ok=(v,n)=>{if(!v)throw Error(n);tests.push(n);},fails=(f,n)=>{let x=false;try{f()}catch(_){x=true}ok(x,n);};
 const cfg={enabled:true,syntheticPublicationApproved:true,writerId:'writer',branch:'validation/novel-v5-publication-20261208',sourceId:'source',folderId:'private',sourceFolderId:'creative',revision:1};
 const bytes=G.payload(),db=b=>digest(b.join(',')),gb=b=>gitDigest(b.join(','));
 const make=()=>{
  let held=true,head='1'.repeat(40),tree='2'.repeat(40),next='3'.repeat(40),newTree='4'.repeat(40),files=[],pending=[],blob=gb(bytes),stored={},writes=0,blobs=0,guards=0,flags={};
  const env={held:()=>held,digestBytes:db,gitSha:gb,base64:b=>b.join(','),gitBytes:s=>flags.badRead?[0]:stored[s].slice(),reserveReadback:()=>{if(flags.noBudget)throw Error('quota');},
   gh:(p,m,b)=>{
    if(p.startsWith('/git/ref/heads/'))return {object:{type:'commit',sha:head}};
    if(p.startsWith('/git/commits/')&&m!=='post')return {sha:p.split('/').pop(),tree:{sha:head===next?newTree:tree}};
    if(p.startsWith('/git/trees/')&&m!=='post')return {sha:p.split('/').pop().split('?')[0],truncated:!!flags.truncated,tree:files.slice()};
    if(p==='/git/blobs'&&m==='post'){blobs++;stored[blob]=b.content.split(',').map(Number);return {sha:blob};}
    if(p==='/git/trees'&&m==='post'){pending=b.tree;return {sha:newTree};}
    if(p==='/git/commits'&&m==='post')return {sha:next};
    if(p.startsWith('/git/refs/heads/')&&m==='patch'){if(b.force!==false)throw Error('force');writes++;head=next;files=files.concat(pending);if(flags.lost)throw Error('lost response');return {object:{sha:head}};}
    throw Error('unexpected '+p);
   }};
  const g=G.create(env,cfg,'writer','Secileya/Novel'),req=()=>({path:g.path,expectedAbsent:true,expectedHead:g.head(),sha256:g.sha256,bytes:bytes.slice(),mime:'text/plain'});
  return {g,req,flags,env,stats:()=>({writes,blobs,guards}),guard:()=>{guards++;if(flags.revokeAt===guards)throw Error('revoked');if(flags.moveAt===guards)head='5'.repeat(40);},unlock:()=>{held=false;},add:f=>files.push(f)};
 };
 fails(()=>G.config({...cfg,branch:'main'},'writer','Secileya/Novel'),'main cannot be fixture branch');
 fails(()=>G.config(cfg,'wrong','Secileya/Novel'),'wrong script rejected');
 fails(()=>G.config(cfg,'writer','other/repo'),'wrong repository rejected');
 fails(()=>G.config({...cfg,syntheticPublicationApproved:false},'writer','Secileya/Novel'),'explicit fixture approval required');
 let x=make(),r=x.g.createOnly(x.req(),x.guard);ok(r.sha256===x.g.sha256&&x.stats().writes===1&&x.stats().guards===2,'exact fixture transfer with both live authority fences');
 ok(x.g.read(x.g.path).sha256===r.sha256,'destination readback exact');
 fails(()=>x.g.createOnly(x.req(),x.guard),'existing destination cannot be overwritten');
 x=make();fails(()=>x.g.createOnly({...x.req(),path:'小說/家庭總檔/01.md'},x.guard),'canonical path denied');ok(x.stats().blobs===0,'canonical denial before public blob');
 x=make();fails(()=>x.g.createOnly({...x.req(),bytes:[65],sha256:db([65])},x.guard),'arbitrary bytes denied even with matching hash');ok(x.stats().blobs===0,'unapproved bytes never uploaded');
 x=make();fails(()=>x.g.createOnly(x.req()),'missing live guard denied');
 x=make();x.flags.revokeAt=1;fails(()=>x.g.createOnly(x.req(),x.guard),'revocation before public blob stops upload');ok(x.stats().blobs===0,'no blob after early revocation');
 x=make();x.flags.revokeAt=2;fails(()=>x.g.createOnly(x.req(),x.guard),'revocation before ref stops commit publication');ok(x.stats().writes===0&&x.stats().blobs===1,'only synthetic orphan blob after late revocation');
 x=make();x.flags.moveAt=1;fails(()=>x.g.createOnly(x.req(),x.guard),'concurrent head change before blob stops upload');ok(x.stats().blobs===0,'head mismatch before upload');
 x=make();x.flags.moveAt=2;fails(()=>x.g.createOnly(x.req(),x.guard),'concurrent head change before ref stops update');ok(x.stats().writes===0,'no force update on head change');
 x=make();x.flags.truncated=true;fails(()=>x.g.createOnly(x.req(),x.guard),'truncated tree fails closed');
 x=make();x.add({path:'小說/V5_合成驗收',type:'blob',mode:'120000',sha:'a'.repeat(40)});fails(()=>x.g.createOnly(x.req(),x.guard),'symlink ancestor denied');
 x=make();x.flags.noBudget=true;fails(()=>x.g.createOnly(x.req(),x.guard),'insufficient reserve stops write');ok(x.stats().blobs===0,'no blob on budget pause');
 x=make();x.flags.lost=true;fails(()=>x.g.createOnly(x.req(),x.guard),'lost ref response leaves ambiguous intent');x.flags.lost=false;ok(x.g.read(x.g.path).sha256===x.g.sha256&&x.stats().writes===1,'lost ref response recovered by pinned readback');
 x.flags.badRead=true;fails(()=>x.g.read(x.g.path),'wrong returned Git bytes rejected');
 x=make();x.unlock();fails(()=>x.g.head(),'Git operations require writer lock');
 return tests;
}
if(typeof module!=='undefined'&&module.exports){module.exports=run;if(require.main===module){const c=require('node:crypto'),h=(a,s)=>c.createHash(a).update(s).digest('hex');console.log(JSON.stringify(run(require('./publication_git.gs'),s=>h('sha256',s),s=>h('sha1',s)),null,2));}}
