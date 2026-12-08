'use strict';
function run(V,A,C,E,P,M,B,S,W,G,T,R,L,digest){
 const out=[],ok=(v,n)=>{if(!v)throw Error(n);out.push(n);};
 function fixture(){
  let objs={},heads={},seq=0,now=1000,locked=false,reads=0,privateReads=0,writes=0,flags={},dest={},cfg;
  const db=b=>digest(b.join(',')),bytes=G.payload(),sha=db(bytes);
  const io={digest,head:s=>heads[s]||null,setHead:(s,p)=>heads[s]=p,put:(s,r)=>{let id='o'+(++seq);objs[id]=r;return id},get:id=>objs[id],lock:f=>f()};
  const inv=S.build(io,'user'),source={id:'source',version:'1',name:G.name,mime:'text/plain',parents:['creative']};
  const readCfg={enabled:true,mode:'PRIVATE_RAW_ONLY',writerId:'writer',folderId:'private',controlIds:['private'],revision:1,rules:[{id:'read',effect:'allow',ownerApproved:true,sourceId:'source',mimes:['text/plain'],maxBytes:1024}]};
  cfg={enabled:true,syntheticPublicationApproved:true,writerId:'writer',sourceId:'source',sourceVersion:'1',folderId:'private',sourceFolderId:'creative',branch:'validation/novel-v5-publication-20261208',revision:1};
  const meta=(id,name,mimeType,parents)=>({id,name,mimeType,parents,version:'1',modifiedTime:'t',ownedByMe:true,shared:false,trashed:false,capabilities:{canDownload:true},size:String(bytes.length)});
  const items={source:meta('source',source.name,source.mime,source.parents),creative:meta('creative','creative','application/vnd.google-apps.folder',['root']),root:meta('root','root','application/vnd.google-apps.folder',[]),private:meta('private','private','application/vnd.google-apps.folder',['root'])};
  inv.transaction(null,()=>L.init('user','c0','e1'));inv.transactionKeys(0,['source'],s=>L.listPage(s,0,null,{items:[source],next:null}));inv.transaction(1,s=>L.changes(s,1,'c0',{items:[],final:'c1'}));
  function under(f){locked=true;try{return f()}finally{locked=false}}
  const base={writerId:'writer',held:()=>locked,now:()=>now,currentFixtureConfig:()=>flags.disable?null:cfg,currentConfig:()=>readCfg,rootId:()=> 'root',meta:id=>JSON.parse(JSON.stringify(items[id])),digestBytes:db,digestText:digest,nonce:()=> 'n'+now};
  const save=()=>under(()=>W.next(inv,'private','priv',()=>now,10000,j=>P.process({...base,leaseValid:()=>locked,readRaw:()=>{reads++;return bytes.slice()},preserve:(key,b,m)=>{items.saved=Object.assign(meta('saved','raw',m,['private']),{appProperties:{v5PrivateRawKey:key,novelV5Writer:'writer'}});return {objectId:'saved',sha256:db(b),bytes:b.length,readbackVerified:true}}},readCfg,j),null,{policyRevision:1}));
  const path=G.root+'/來源原件/drive/user/source/'+sha+'/raw/'+G.name;
  const reader=T.rawReader({...base,permissions:()=>({permissions:[{type:'user',role:'owner'}]}),raw:()=>{privateReads++;return flags.corrupt?[0]:bytes.slice()}},'private','writer');
  const audit=T.build(S,io,()=>locked,'pub');
  const env={...base,readPrivate:reader,audit,git:()=>({head:()=>String(writes),read:p=>dest[p]||null,createOnly:(x,guard)=>{if(x.path!==path||dest[x.path])throw Error('path or CAS');guard();writes++;dest[x.path]={bytes:x.bytes.slice(),sha256:x.sha256,receiptId:'git:fixture'};if(flags.lost)throw Error('lost response');}})};
  const step=()=>under(()=>R.step(V,A,C,E,P,M,B,S,W,G,io,inv,env,cfg));
  return {save,step,flags,cfg,items,stats:()=>({reads,privateReads,writes}),row:()=>inv.load().state.rows.source,heads,io,advance:()=>now+=240001};
 }
 let x=fixture();ok(x.step().status==='FIXTURE_PRIVATE_RECEIPT_PENDING','runner waits for actual B private receipt');
 x.save();ok(x.step().status==='FIXTURE_QUEUE_PREPARED','real private receipt copied to isolated fixture queue');
 ok(x.step().status==='FIXTURE_CONTROL_PREPARED'&&x.step().status==='FIXTURE_POLICY_PREPARED','fixture control and independent publication policy staged');
 ok(x.step().status==='FIXTURE_REPRESENTATION_VERIFIED'&&x.stats().writes===1&&x.stats().reads===1&&x.stats().privateReads===1,'fixture bridge uses verified private raw and durable audit end to end');
 ok(x.row().work.status==='PRIVATE_PENDING'&&!x.row().workReceipts,'actual B inventory not marked published by synthetic acceptance');
 ok(x.step().status==='FIXTURE_ALREADY_VERIFIED'&&x.stats().writes===1,'fixture rerun does not write again');
 x=fixture();x.save();x.cfg.sourceVersion='2';ok(x.step().status==='FIXTURE_PRIVATE_RECEIPT_PENDING','wrong version cannot reuse private proof');
 x=fixture();x.save();x.step();x.step();x.step();x.flags.corrupt=true;ok(x.step().status==='PRIVATE_PENDING'&&x.stats().writes===0,'private raw mismatch stops fixture publication');
 x=fixture();x.save();x.step();x.step();x.step();x.flags.lost=true;ok(x.step().status==='LEASED_RECOVERY_REQUIRED'&&x.stats().writes===1,'lost public response leaves recoverable lease');
 x.flags.lost=false;x.advance();ok(x.step().status==='FIXTURE_REPRESENTATION_VERIFIED'&&x.stats().writes===1,'retry reads existing public destination without duplicate write');
 x=fixture();x.save();x.step();x.step();x.step();const cs=S.build(x.io,'publication_fixture_control'),h=cs.loadHeader().state;cs.transaction(h.revision,s=>({...s,revision:s.revision+1,policy:{schema:1,revision:s.policy.revision+1,rules:[]}}));ok(x.step().status==='PRIVATE_PENDING'&&x.stats().writes===0,'revoked fixture policy not silently regranted');
 x=fixture();x.save();x.step();x.flags.disable=true;ok(x.step().status==='FIXTURE_CONFIG_CHANGED'&&x.stats().writes===0,'disabled fixture stops before writes');
 return out;
}
if(typeof module!=='undefined'&&module.exports)module.exports=run;
