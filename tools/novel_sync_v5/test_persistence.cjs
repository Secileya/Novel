'use strict';
function run(L,S,A,hash){
 const names=[],ok=(x,n)=>{if(!x)throw Error(n);names.push(n);},fails=(fn,n)=>{let e=false;try{fn()}catch(_){e=true}ok(e,n);};
 let objs={},heads={},writes=0,failHead=false,locked=false;
 const io={digest:hash,head:s=>heads[s]||null,setHead(s,p){if(failHead)throw Error('crash before pointer');heads[s]=p;},put(s,raw){let id='object'+(++writes);objs[id]=raw;return id;},get:id=>objs[id],lock(fn){if(locked)throw Error('busy');locked=true;try{return fn()}finally{locked=false;}}};
 const store=S.build(io,'user');
 let calls=[],D={Changes:{getStartPageToken(o){calls.push('start');return {startPageToken:'c0'};},list(t,o){calls.push('change:'+t);if(t==='c0')return {changes:[{changeType:'drive',driveId:'shared'},{fileId:'A',file:{id:'A',version:'3',name:'新名稱',parents:['nested'],mimeType:'text/plain'}},{fileId:'B',removed:true}],nextPageToken:'c1'};return {changes:[],newStartPageToken:'c2'};}},Files:{list(o){calls.push('list:'+(o.pageToken||'start'));if(!o.pageToken)return {files:[{id:'A',version:'1',name:'舊名稱',parents:['root'],mimeType:'text/plain'},{id:'B',version:'1',parents:[],mimeType:'text/plain'},{id:'hidden',version:'1',parents:['control'],mimeType:'application/json'}],nextPageToken:'p2'};return {files:[{id:'C',version:'9223372036854775800',name:'shortcut',mimeType:'application/vnd.google-apps.shortcut',parents:['root'],shortcutDetails:{targetId:'T',targetMimeType:'text/plain'}}]};}},Drives:{list(o){return {drives:[{id:'D1'}],nextPageToken:'roster2'}}}};
 const provider=A.create(D,['control']);
 A.tick(L,store,provider,'user','e1');ok(calls.join()==='start','start token before listing');
 A.tick(L,store,provider,'user','e1');ok(!store.load().state.rows.hidden&&store.load().state.phase==='LIST','control descendants filtered and first page persisted');
 let prev=writes;failHead=true;fails(()=>A.tick(L,store,provider,'user','e1'),'crash before pointer publication');ok(store.load().state.listCursor==='p2','old pointer remains after crash');
 failHead=false;A.tick(L,store,provider,'user','e1');ok(store.load().state.rows.C.version==='9223372036854775800'&&store.load().state.rows.C.shortcut.targetId==='T','precise version and shortcut preserved');
 ok(writes-prev<34,'unchanged shards reused');
 A.tick(L,store,provider,'user','e1');let s=store.load().state;ok(s.rows.A.name==='新名稱'&&s.rows.A.parents[0]==='nested'&&s.rows.B.status==='UNAVAILABLE_KEEP_HISTORY'&&s.rosterRefreshRequired&&!s.complete,'concurrent rename, move, removal and roster change');
 A.tick(L,store,provider,'user','e1');s=store.load().state;ok(s.complete&&s.phase==='LIVE','terminal replay persisted');
 fails(()=>store.transaction(0,()=>s),'stale transaction rejected');
 let ptr=heads.user,manifest=JSON.parse(objs[ptr.id]),ref=manifest.shards[0],original=objs[ref.id];objs[ref.id]='{}';fails(()=>store.load(),'corruption detected');objs[ref.id]=original;
 ok(store.load().state.complete,'restored exact shard reads correctly');
 ok(provider.roster(null).drives[0].scope==='shared_D1','shared drive roster scope');
 let seenOpts;const pd=A.create({Files:{list(o){seenOpts=o;return {files:[]}}}},[]);
 pd.list('shared_D1',null);ok(seenOpts.corpora==='drive'&&seenOpts.driveId==='D1'&&seenOpts.includeItemsFromAllDrives===true,'shared scope uses drive corpus');
 fails(()=>A.create({Files:{list(){return {incompleteSearch:true}}}},[]).list('user',null),'incomplete provider list cannot advance');
 fails(()=>A.create({Files:{list(){return {files:[{id:'x',version:9223372036854776000}]}}}},[]).list('user',null),'unsafe numeric version rejected');
 fails(()=>A.create({Changes:{list(){return {changes:[{fileId:'x'}],newStartPageToken:'next'}}}},[]).changes('user','c2'),'unresolved live change cannot advance');
 let live=L.changes(s,s.revision,s.changeCursor,{items:[],next:'c3'});ok(!live.complete,'live partial page cannot claim coverage');
 let old=L.invalidate(s,s.revision,'expired token');let re=L.restart(old,old.revision,'c4','e2');
 ok(re.rows.A&&re.rows.B&&re.rows.C&&!re.complete&&re.phase==='LIST','rescan keeps earlier rows');
 re=L.listPage(re,re.revision,null,{items:[{id:'A',version:'3',parents:['nested'],name:'新名稱',mime:'text/plain'}],next:null});
 ok(re.rows.C.status==='DISCOVERED_UNCLASSIFIED','prior unseen row not marked missing before replay');
 re=L.changes(re,re.revision,'c4',{items:[],final:'c5'});
 ok(re.rows.C.status==='NOT_OBSERVED_IN_SCOPE_KEEP_HISTORY'&&re.rows.C.shortcut.targetId==='T','not observed after full rescan preserves history');
 fails(()=>L.restart(old,old.revision,'c4','e1'),'rescan must have new epoch');
 fails(()=>L.verified(re,re.revision,'C',{sourceId:'C'}),'unseen row cannot be certified');
 return names;
}
if(typeof module!=='undefined'&&module.exports){module.exports=run;if(require.main===module){const crypto=require('node:crypto');console.log(JSON.stringify(run(require('./ledger_core.js'),require('./checkpoint_store.js'),require('./drive_inventory.js'),s=>crypto.createHash('sha256').update(s).digest('hex')),null,2));}}
