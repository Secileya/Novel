'use strict';
function verify(run,T,V,A,C,E,digest,gitDigest){
 let counts;const base=run(T,V,A,C,E,digest,gitDigest,x=>counts=x);
 if(counts.first.tree!==2||counts.repeat.tree!==1||counts.first.body!==1||counts.repeat.body!==1)throw Error('duplicate raw/tree reads regression: '+JSON.stringify(counts));
 return {tests:base.concat(['first write two immutable tree snapshots','rerun one immutable tree snapshot','one source body read on first and repeated transfer']),counts};
}
if(typeof module!=='undefined'&&module.exports)module.exports=verify;
