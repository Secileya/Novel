'use strict';
function run(L,S,D,W,R,digest){
 const out=[],ok=(v,n)=>{if(!v)throw Error(n);out.push(n);},fails=(f,n)=>{let e=false;try{f()}catch(_){e=true;}ok(e,n);};
 let objects={},heads={},seq=0,reads=0,writes=0,locked=false,failHead=false;
 const io={digest,head:s=>heads[s]||null,setHead:(s,p)=>{if(failHead)throw Error('interrupted');heads[s]=p},put:(s,raw)=>{writes++;let id='o'+(++seq);objects[id]=raw;return id},get:id=>{reads++;return objects[id]},lock:f=>{if(locked)throw Error('nested lock');locked=true;try{return f()}finally{locked=false;}}};
 const cfg={enabled:true,metadataScopeApproved:true,writerId:'writer',folderId:'control',controlIds:['control'],scope:'user',mode:'METADATA_ONLY'};
 R.config(cfg,'writer');fails(()=>R.config({...cfg,metadataScopeApproved:false},'writer'),'metadata scope explicitly approved');
 fails(()=>R.config(cfg,'wrong'),'wrong writer denied');
 let mode='normal',seen=[],provider=D.create({Files:{list:()=>({files:[{id:'x',version:'1',name:'chapter',mimeType:'text/plain',parents:['root']},{id:'own',version:'1',parents:['control']}]})},Changes:{getStartPageToken:()=>({startPageToken:'c0'}),list:(t)=>{seen.push(t);if(mode==='internal'||mode==='internal2')return {changes:[{fileId:'own2',file:{id:'own2',version:'1',parents:['control']}}],newStartPageToken:mode==='internal'?'c2':'c4'};if(mode==='real')return {changes:[{fileId:'x',file:{id:'x',version:'2',name:'chapter',mimeType:'text/plain',parents:['root']}}],newStartPageToken:'c3'};return {changes:[],newStartPageToken:t==='c0'?'c1':t};}}},['control']);
 let step=()=>R.step(L,S,D,io,provider,'epoch1');
 ok(step().phase==='LIST','real runner contract initializes before listing');
 failHead=true;fails(step,'pointer interruption does not publish partial list');failHead=false;
 ok(step().phase==='REPLAY','list page resumed');
 ok(step().metadataCoverage==='USER_SCOPE_LIST_AND_REPLAY_COMPLETE','terminal replay reaches user metadata coverage');
 let native=S.build(io,'inventory_user'),state=native.load().state;ok(state.rows.x&&!state.rows.own,'control direct child excluded');
 reads=0;writes=0;ok(step().status==='NO_CHANGE'&&reads===1&&writes===0,'idle poll one manifest read and no new manifest');
 mode='internal';let before=native.loadHeader().state.revision;writes=0;reads=0;
 let only=step(),onlyReads=reads;ok(only.status==='EMPTY_CURSOR_ADVANCED'&&writes===0&&onlyReads===1&&native.loadHeader().state.revision===before,'internal-only change one manifest read and no Drive write');
 mode='normal';writes=0;ok(step().status==='NO_CHANGE'&&seen.at(-1)==='c2'&&writes===0,'next poll uses durable empty cursor');
 mode='real';ok(step().status==='INVENTORY_PAGE_COMMITTED'&&seen.at(-1)==='c2'&&native.load().state.rows.x.version==='2','actual change commits from effective cursor');
 mode='normal';ok(step().status==='NO_CHANGE'&&seen.at(-1)==='c3','old sidecar cannot override newer manifest');
 // A lost sidecar causes harmless replay, not a skipped cursor.
 mode='internal2';step();heads.inventory_user_empty_cursor.cursor='corrupted';mode='normal';step();ok(seen.at(-1)==='c3','corrupt sidecar replays immutable cursor');
 mode='internal2';step();delete heads.inventory_user_empty_cursor;mode='normal';step();ok(seen.at(-1)==='c3','missing sidecar replays immutable cursor');
 // Exercise queue selection on the same store, with a user-scope view for standalone work tests.
 let store=S.build(io,'user');store.transaction(null,()=>L.init('user','c0','e1'));
 store.transactionKeys(0,['x'],s=>L.listPage(s,0,null,{items:[{id:'x',version:'1',parents:[],name:'x',mime:'text/plain'}],next:null}));
 store.transaction(1,s=>L.changes(s,1,'c0',{items:[],final:'c1'}));
 let at=1000,process=()=>({status:'RETRY',retryAt:9000,reason:'fixture'});
 ok(W.next(store,'worker','nonce',()=>at,10000,process).status==='RETRY','claim and cursor commit together');
 writes=0;reads=0;let idle=W.next(store,'worker','nonce2',()=>at,10000,process);
 ok(idle.status==='IDLE'&&writes===0&&reads===17&&idle.until===9000,'idle full pass one manifest plus sixteen shards, zero writes');
 reads=0;let cached=W.next(store,'worker','nonce3',()=>at,10000,process,idle);
 ok(cached.status==='IDLE_CACHED'&&reads===1&&writes===0,'revision-scoped idle hint avoids rescanning');
 at=9000;ok(W.next(store,'worker','nonce4',()=>at,10000,()=>({status:'RETRY',retryAt:15000}),idle).status==='RETRY','retry deadline invalidates idle hint');
 let sizes=[];const paged=D.create({Files:{list:o=>{sizes.push(o.pageSize);return {files:[],nextPageToken:'p'};}},Changes:{list:(t,o)=>{sizes.push(o.pageSize);return {changes:[],newStartPageToken:'c'};}}},[],500);ok(paged.list('user',null).next==='p'&&paged.changes('user','p').final==='c'&&sizes.join(',')==='500,500','bounded larger pages preserve pagination');fails(()=>R.config({...cfg,pageSize:1001},'writer'),'provider maximum page size enforced');
 return out;
}
if(typeof module!=='undefined'&&module.exports)module.exports=run;
