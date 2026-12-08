'use strict';
function run(B){
 const tests=[],ok=(v,n)=>{if(!v)throw Error(n);tests.push(n);},defer=(f,reason)=>{let e;try{f()}catch(x){e=x}ok(e&&e.v5Deferred&&e.message===reason,reason);};
 let time=1000,until=0,remote=0;const limits={ms:1000,fetch:2,drive:3,blob:2};
 const make=()=>B.create(()=>time,()=>until,u=>until=u,limits);
 let b=make();b.call('fetch',()=>++remote);b.call('fetch',()=>++remote);defer(()=>b.call('fetch',()=>++remote),'ISOLATION_FETCH_BUDGET');ok(remote===2&&b.counts().fetch===2,'budget blocks before remote call');
 b=make();b.call('drive',()=>1);ok(b.counts().drive===1&&b.counts().fetch===0,'separate service lanes');
 defer(()=>b.reserve({drive:3},100),'ISOLATION_INSUFFICIENT_READBACK_RESERVE');
 b=make();time=2001;defer(()=>b.check(),'ISOLATION_TIME_BUDGET');
 b=make();defer(()=>b.http(429,{'Retry-After':'120'}),'ISOLATION_HTTP_RATE_LIMIT');ok(until===122001,'honor retry-after');
 b=make();defer(()=>b.check(),'ISOLATION_COOLDOWN');time=until+1;b=make();b.check();
 b.http(403,{});ok(b.counts().fetch===0,'normal forbidden not rate limit');
 defer(()=>b.http(403,{'X-RateLimit-Remaining':'0','X-RateLimit-Reset':String(Math.ceil(time/1000)+120)}),'ISOLATION_HTTP_RATE_LIMIT');
 time=until+1;b=make();defer(()=>b.call('drive',()=>{throw Error('單日叫用下列服務的次數過多')}),'ISOLATION_PROVIDER_RATE_LIMIT');
 ok(until===time+3600000,'daily quota conservative one-hour cooldown, not reset promise');
 return tests;
}
if(typeof module!=='undefined'&&module.exports)module.exports=run;
