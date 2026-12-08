'use strict';
function run(A,S,R,digest){
 const tests=[],ok=(x,n)=>{if(!x)throw Error(n);tests.push(n)},fail=(f,n)=>{let b=false;try{f()}catch(e){b=true}ok(b,n)};
 const enc=s=>Array.from(s,c=>c.charCodeAt(0)),db=b=>digest(b.join(',')),d=x=>digest(S.canonical(x)),project={id:'p00001',title:'合成作品'},view={projectId:project.id,folderId:'archive',entries:[]},sig=d([R.REV,project.id,view.folderId,view.entries]),k=d([R.REV,'index',sig,[]]),body=enc(R.index(project,view,{})),sha=db(body),ix={projectId:project.id,sourceId:sig,type:'index',key:k,objectId:'index',folderId:'derived',sha256:sha,bytes:body.length,version:'1',authority:'DERIVED_ONLY',readbackVerified:true};
 let rows={[k]:ix,[d([R.REV,'latest-index',project.id])]:{projectId:project.id,signature:sig,indexKey:k,indexId:'index',authority:'DERIVED_ONLY'}},flags={},receipt={kind:'DERIVED_OUTPUT',projectId:project.id,sourceId:sig,transferReceipt:k,destination:{id:'index',version:'1',sha256:sha}},env={held:()=>true,approved:()=>!flags.revoked,unchanged:()=>!flags.changed,digestText:digest,digestBytes:db,encode:enc,verifyFolder:()=>{},read:r=>({objectId:r.objectId,key:r.key,parentId:r.folderId,version:'1',mime:'text/html',ownerOnly:true,identityVerified:true,bytes:flags.bad?[1]:body}),provenance:()=>({status:'VERIFIED_REPLICA_NO_ECHO',receipt})};
 const go=()=>A.resolve(S,R,env,project,view,rows);
 ok(go().status==='READING_ENTRANCE_INDEX_VERIFIED'&&go().indexUrl.endsWith('index'),'exact current index link');
 view.entries.push({identity:'changed'});ok(go().status==='READING_ENTRANCE_PENDING','stale archive signature cannot serve latest');view.entries.pop();
 flags.bad=true;fail(go,'corrupt index withheld');flags.bad=false;flags.changed=true;fail(go,'manifest change withheld');flags.changed=false;
 const c={enabled:true,ownerApproved:true,mode:'PRIVATE_EDITED_DERIVATIVE_ONLY',writerId:'writer',controlFolderId:'control',objectId:'index',projectId:project.id,revision:1,maxBytes:100000},edited=enc('edited derivative'),editedSha=db(edited),meta={id:'index',mimeType:'text/html',version:'2',ownedByMe:true,shared:false,trashed:false,parents:['derived'],appProperties:{v5PrivateRawKey:k,novelV5Writer:'writer'},sha256Checksum:editedSha,size:edited.length};
 let saved={},writes=0,reads=0,flags2={},e={writerId:'writer',held:()=>true,approved:()=>!flags2.revoked,verifyFolder:()=>{},meta:()=>meta,provenance:()=>({receipt}),digestText:digest,digestBytes:db,get:k=>saved[k]||null,put:(k,v)=>saved[k]=v,verifySaved:()=>!flags2.savedBad,read:x=>{reads++;if(flags2.move)meta.version='3';return {objectId:x.objectId,parentId:x.parentId,key:x.key,version:x.version,mime:x.mime,ownerOnly:true,identityVerified:true,bytes:edited}},preserve:(k,b,p,g)=>{g();writes++;return {...p,objectId:'preserved',parentId:'control',destinationVersion:'1',ownerOnly:true,readbackVerified:true}}};
 const salvage=()=>A.preserveEdit(S,e,c,ix);
 ok(salvage().status==='EDITED_DERIVATIVE_PRESERVED'&&writes===1,'edited bytes independently preserved');
 ok(Object.values(saved)[0].authority==='DERIVED_EDIT_REVIEW_ONLY'&&ix.sha256===sha,'original receipt and Canon untouched');
 ok(salvage().status==='EDITED_DERIVATIVE_ALREADY_PRESERVED'&&writes===1&&reads===1,'same observed version idempotent');
 flags2.savedBad=true;fail(salvage,'damaged saved edit cannot report verified');flags2.savedBad=false;
 meta.shared=true;fail(salvage,'shared edit refused');meta.shared=false;
 saved={};flags2.move=true;fail(salvage,'version changed during read blocks save');ok(writes===1,'no unauthorized write');flags2.move=false;
 flags2.revoked=true;fail(salvage,'revoked edited content scope');flags2.revoked=false;
 meta.sha256Checksum=sha;ok(salvage().status==='EDITED_DERIVATIVE_NO_BYTE_CHANGE','metadata-only change not duplicate content');
 return tests;
}
module.exports=run;
