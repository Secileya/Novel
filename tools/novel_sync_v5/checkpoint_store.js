/* Private immutable checkpoint store. One active writer per script scope.
 * io.put/get are immutable object storage, io.head/setHead are a small pointer,
 * io.lock must serialize the ENTIRE read/modify/write across one writer deployment.
 * Cross-script concurrency is deliberately not claimed.
 */
var NovelV5Store=(function(){
'use strict';
var N=16,MAX_CHARS=2*1024*1024,hashOk=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
var good=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,160}$/.test(x)&&!Object.prototype.hasOwnProperty.call(Object.prototype,x);
function canonical(x){
 if(x===null||typeof x==='string'||typeof x==='boolean'||typeof x==='number'&&Number.isFinite(x))return JSON.stringify(x);
 if(Array.isArray(x))return '['+x.map(canonical).join(',')+']';
 if(typeof x==='object')return '{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+canonical(x[k])).join(',')+'}';
 throw Error('unsupported checkpoint value');
}
function bucket(k){var h=2166136261;for(var i=0;i<k.length;i++)h=Math.imul(h^k.charCodeAt(i),16777619);return (h>>>0)%N;}
function build(io,scope){
 if(!good(scope))throw Error('invalid storage scope');
 function read(ref){
  if(!ref||!good(ref.id)||!hashOk(ref.sha256))throw Error('invalid object reference');
  var raw=io.get(ref.id);if(typeof raw!=='string'||io.digest(raw)!==ref.sha256)throw Error('checkpoint digest mismatch');
  return JSON.parse(raw);
 }
 function put(value,prior){
  var raw=canonical(value);if(raw.length>MAX_CHARS)throw Error('checkpoint shard exceeds limit; split required');
  var sha256=io.digest(raw);if(!hashOk(sha256))throw Error('invalid digest implementation');
  if(prior&&prior.sha256===sha256)return prior;
  var id=io.put(scope,raw);if(!good(id))throw Error('invalid stored object id');
  var ref={id,sha256};if(canonical(read(ref))!==raw)throw Error('checkpoint readback mismatch');return ref;
 }
 function loadSelected(selected,pinned){
  var ptr=pinned?pinned.ptr:io.head(scope);if(ptr===null)return null;
  var m=pinned?pinned.manifest:read(ptr);
  if(m.schema!==1||m.scope!==scope||m.shards.length!==N||!Number.isSafeInteger(m.revision))throw Error('manifest mismatch');
  var state=Object.assign({},m.header,{rows:Object.create(null),receipts:Object.create(null)});
  if(state.scope!==scope||state.revision!==m.revision)throw Error('header mismatch');
  m.shards.forEach((ref,i)=>{
   if(selected!==null&&!selected.has(i))return;
   var p=read(ref);if(p.scope!==scope||p.bucket!==i)throw Error('shard identity mismatch');
   ['rows','receipts'].forEach(k=>Object.keys(p[k]).forEach(id=>{if(bucket(id)!==i||Object.prototype.hasOwnProperty.call(state[k],id))throw Error('shard key collision');state[k][id]=p[k][id];}));
  });
  return {ptr,manifest:m,state,partial:selected!==null};
 }
 function load(){return loadSelected(null);}
 function loadHeader(){return loadSelected(new Set());}
 function loadShard(i){if(!Number.isSafeInteger(i)||i<0||i>=N)throw Error('invalid shard index');return loadSelected(new Set([i]));}
 function scan(fn){if(typeof fn!=='function')throw Error('scan callback required');var h=loadHeader();if(!h)return fn(null,null);return fn(h.state,i=>{if(!Number.isSafeInteger(i)||i<0||i>=N)throw Error('invalid shard index');return loadSelected(new Set([i]),h).state;});}
 function transact(expected,selected,fn){
  return io.lock(function(){
   var old=loadSelected(selected),rev=old?old.state.revision:null;
   if(!old&&selected!==null)throw Error('bootstrap requires full transaction');
   if(rev!==expected)throw Error('checkpoint CAS mismatch');
   var next=fn(old?old.state:null);
   if(!next||next.scope!==scope||next.schema!==1||next.revision!==(rev===null?0:rev+1))throw Error('invalid next state');
   var pieces=Array.from({length:N},(_,i)=>({scope,bucket:i,rows:Object.create(null),receipts:Object.create(null)}));
   ['rows','receipts'].forEach(k=>Object.keys(next[k]).forEach(id=>{
    var b=bucket(id);if(selected!==null&&!selected.has(b))throw Error('mutation outside selected shards');
    pieces[b][k][id]=next[k][id];
   }));
   var shards=pieces.map((p,i)=>selected!==null&&!selected.has(i)?old.manifest.shards[i]:put(p,old&&old.manifest.shards[i]));
   var header=Object.assign({},next);delete header.rows;delete header.receipts;
   var m={schema:1,scope,revision:next.revision,header,shards,previous:old?old.ptr:null};
   var ptr=put(m,null);
   if(canonical(io.head(scope))!==canonical(old?old.ptr:null))throw Error('checkpoint pointer changed');
   io.setHead(scope,ptr);
   if(canonical(io.head(scope))!==canonical(ptr))throw Error('checkpoint pointer readback mismatch');
   return {state:next,pointer:ptr,partial:selected!==null};
  });
 }
 function transaction(expected,fn){return transact(expected,null,fn);}
 function selectedKeys(keys){if(!Array.isArray(keys)||keys.some(k=>typeof k!=='string'||!k||k.length>1024))throw Error('invalid selected shard keys');return new Set(keys.map(bucket));}
 function loadKeys(keys){return loadSelected(selectedKeys(keys));}
 function transactionKeys(expected,keys,fn){return transact(expected,selectedKeys(keys),fn);}
 return {load,loadHeader,loadShard,loadKeys,scan,shardCount:N,transaction,transactionKeys};
}
return {build,canonical};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=NovelV5Store;
