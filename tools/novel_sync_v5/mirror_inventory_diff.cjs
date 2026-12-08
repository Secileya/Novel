/* Read-only inventory diff. Inputs must be trusted observations from actual provider listings and raw readback; document assertions are not evidence. Output is a private audit, never a publication grant, deletion plan, or canonical-version selection. No network or I/O. */
function auditInventory(expected, observed, history, coverage) {
  const hex=x=>typeof x==="string"&&/^[0-9a-f]{40}$/.test(x);
  const size=x=>Number.isSafeInteger(x)&&x>=0;
  const path=x=>typeof x==="string"&&x.length>0&&x.length<=4096&&!/[\u0000-\u001f\\]/.test(x)&&x.split("/").every(s=>s&&s!=="."&&s!=="..");
  if(![expected,observed,history].every(x=>Array.isArray(x)&&x.length<=100000)) throw Error("invalid bounded input");
  const complete=coverage?.gitTreeComplete===true&&coverage?.drivePagesComplete===true&&coverage?.scopeMatched===true;
  const want=new Map(),seenIds=new Set(),actual=new Map(),past=new Map();
  for(const e of expected){if(!path(e.path)||!hex(e.sha)||!size(e.size)||want.has(e.path))throw Error("invalid or duplicate expected path");want.set(e.path,e);}
  for(const e of history){if(!path(e.path)||!hex(e.sha)||!hex(e.commit)||!size(e.size))throw Error("invalid history");let byBlob=past.get(e.path);if(!byBlob)past.set(e.path,byBlob=new Map());let bySize=byBlob.get(e.sha);if(!bySize)byBlob.set(e.sha,bySize=new Map());if(!bySize.has(e.size))bySize.set(e.size,e);}
  for(const a of observed){if(!path(a.path)||typeof a.id!=="string"||!a.id||seenIds.has(a.id))throw Error("invalid or duplicate observed identity");seenIds.add(a.id);if(!actual.has(a.path))actual.set(a.path,[]);actual.get(a.path).push(a);}
  const rows=[];const counts={};const entries={};
  function inc(o,k){o[k]=(o[k]||0)+1;}
  function classify(e,a){
    const r=a.raw;
    if(!r||r.readbackVerified!==true||!hex(r.blob)||!size(r.bytes)||!["DIRECT","WRAPPED_PAYLOAD"].includes(r.representation))return {id:a.id,status:typeof a.size==="number"&&a.size===e.size?"SIZE_MATCH_ONLY":"METADATA_REVIEW"};
    if(r.blob===e.sha&&r.bytes===e.size)return {id:a.id,status:"CURRENT_BYTES_EXACT",representation:r.representation};
    const old=past.get(e.path)?.get(r.blob)?.get(r.bytes);
    if(old)return {id:a.id,status:"HISTORICAL_BYTES_EXACT",commit:old.commit,representation:r.representation};
    return {id:a.id,status:"UNMATCHED_BYTES_REVIEW"};
  }
  for(const [p,e] of want){
    const matches=(actual.get(p)||[]).map(a=>classify(e,a));
    matches.forEach(a=>inc(entries,a.status));
    const current=matches.filter(x=>x.status==="CURRENT_BYTES_EXACT").length;
    const historical=matches.filter(x=>x.status==="HISTORICAL_BYTES_EXACT").length;
    const status=!matches.length?(complete?"MISSING_OBSERVED":"NOT_YET_OBSERVED"):current>1?"DUPLICATE_CURRENT_REVIEW":current===1&&current+historical===matches.length?(historical?"CURRENT_PLUS_HISTORY":"CURRENT_EXACT"):current===1?"CURRENT_WITH_UNRESOLVED_REVIEW":historical===matches.length?"HISTORY_ONLY_CURRENT_MISSING":"REVIEW_REQUIRED";
    inc(counts,status);rows.push({path:p,status,matches});
  }
  const extras=[...actual].filter(([p])=>!want.has(p)).map(([p,a])=>({path:p,status:"EXTRA_REVIEW",ids:a.map(x=>x.id)}));
  const exact=(counts.CURRENT_EXACT||0)+(counts.CURRENT_PLUS_HISTORY||0);
  return {scopeComplete:complete,expected:want.size,observed:seenIds.size,counts,entryCounts:entries,extras,rows,scopeStatus:complete&&exact===want.size&&extras.length===0?"ALL_EXPECTED_BYTES_EXACT_IN_SCOPE":"PARTIAL_OR_REVIEW",authority:"AUDIT_ONLY_NO_WRITES_OR_PUBLICATION"};
}

function selfTest(){
 const A="a".repeat(40),B="b".repeat(40),C="c".repeat(40),D="d".repeat(40),E={path:"小說/test/a.md",sha:A,size:10},H={path:E.path,sha:B,size:9,commit:C},cov={gitTreeComplete:true,drivePagesComplete:true,scopeMatched:true};let n=0;
 const check=(x,s)=>{if(!x)throw Error(s);n++};const O=(id,blob,bytes,representation="DIRECT")=>({id,path:E.path,raw:{readbackVerified:true,blob,bytes,representation}});
 const a=(obs,h=[H],c=cov)=>auditInventory([E],obs,h,c);
 check(a([O("1",A,10)]).scopeStatus==="ALL_EXPECTED_BYTES_EXACT_IN_SCOPE","exact");
 check(a([O("1",A,10),O("2",B,9)]).rows[0].status==="CURRENT_PLUS_HISTORY","history");
 check(a([O("1",A,10),O("2",A,10)]).rows[0].status==="DUPLICATE_CURRENT_REVIEW","same current duplicate");
 check(a([O("1",A,10),O("2",D,9)]).rows[0].status==="CURRENT_WITH_UNRESOLVED_REVIEW","unknown duplicate");
 check(a([O("1",B,9)]).rows[0].status==="HISTORY_ONLY_CURRENT_MISSING","history only");
 check(a([]).rows[0].status==="MISSING_OBSERVED","complete absence");
 check(a([],[],{...cov,drivePagesComplete:false}).rows[0].status==="NOT_YET_OBSERVED","incomplete absence");
 check(a([{id:"1",path:E.path,size:10}]).entryCounts.SIZE_MATCH_ONLY===1,"size not proof");
 check(a([{...O("1",A,10),raw:{blob:A,bytes:10,representation:"DIRECT"}}]).scopeStatus==="PARTIAL_OR_REVIEW","unverified hash");
 check(a([O("1",A,9)]).rows[0].status==="REVIEW_REQUIRED","wrong length");
 check(a([O("1",A,10,"WRAPPED_PAYLOAD")]).rows[0].matches[0].representation==="WRAPPED_PAYLOAD","wrapper distinct");
 check(a([{...O("1",A,10),path:"小說/test/b.md"}]).extras.length===1,"wrong path");
 check(a([O("1",A,10)],[],{...cov,scopeMatched:false}).scopeStatus==="PARTIAL_OR_REVIEW","scope mismatch");
 check(a([O("1",B,9)],[{...H,path:"小說/test/b.md"}]).rows[0].status==="REVIEW_REQUIRED","history bound to path");
 for(const [e,o] of [[[E,E],[]],[[E],[O("1",A,10),O("1",B,9)]],[[{...E,path:"../a"}],[]]]){let failed=false;try{auditInventory(e,o,[],cov)}catch(_){failed=true}check(failed,"invalid input");}
 return n;
}
if(typeof module!=='undefined')module.exports={auditInventory,selfTest};
