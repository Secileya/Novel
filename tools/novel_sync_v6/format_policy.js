/* V6 new format policy. Pure planning and evidence gate; no I/O, no public grant, no production scheduling. Inputs must be trusted adapter observations, not document assertions. */
function createV6FormatPolicy(){
 const DOC="application/vnd.google-apps.document", RAW="RAW", DOCX="application/vnd.openxmlformats-officedocument.wordprocessingml.document", hash=s=>typeof s==="string"&&/^[a-f0-9]{64}$/.test(s), version=s=>typeof s==="string"&&/^[0-9]{1,40}$/.test(s);
 const extMimes={txt:["text/plain"],md:["text/markdown","text/plain"],markdown:["text/markdown","text/plain"],json:["application/json","text/plain"],csv:["text/csv","text/plain"],tsv:["text/tab-separated-values","text/plain"],pdf:["application/pdf"],png:["image/png"],jpg:["image/jpeg"],jpeg:["image/jpeg"],webp:["image/webp"],gif:["image/gif"],svg:["image/svg+xml"],docx:[DOCX],xlsx:["application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"],pptx:["application/vnd.openxmlformats-officedocument.presentationml.presentation"],zip:["application/zip","application/x-zip-compressed"]};
 const extension=s=>typeof s==="string"?(s.match(/\.([a-z0-9]+)$/i)||[])[1]?.toLowerCase():undefined;
 const knownPath=s=>typeof s==="string"&&s.startsWith("小說/")&&s.split("/").every(p=>p&&p!=="."&&p!==".."&&!/[\\\u0000-\u001f]/.test(p));
 function plan(meta,route){
  const hold=reason=>({status:"REVIEW_REQUIRED",reason,retainSource:true,authority:"NO_PUBLICATION",writes:[]});
  if(!meta||typeof meta.id!=="string"||!meta.id||typeof meta.name!=="string"||typeof meta.mime!=="string"||meta.trashed===true)return hold("SOURCE_METADATA");
  if(!version(meta.version))return hold("SOURCE_VERSION_REQUIRED");
  if(!route||route.status!=="ROUTED"||route.authority!=="ROUTING_ONLY"||!knownPath(route.path))return hold("ROUTE_REQUIRED");
  const isDoc=meta.mime===DOC;
  if(meta.mime.startsWith("application/vnd.google-apps.")&&!isDoc)return hold("NATIVE_TYPE_REQUIRES_MAPPING");
  let reps,reading;
  if(isDoc){
   if(route.representation!=="NATIVE_TEXT"||!route.path.endsWith(".txt"))return hold("NATIVE_ROUTE_REVIEW");
   const stem=route.path.slice(0,-4);
   reps=[{key:"NATIVE_TEXT",mime:"text/plain",path:route.path,method:"EXPORT"},{key:"NATIVE_DOCX",mime:DOCX,path:stem+".docx",method:"EXPORT"}];
   reading="NATIVE_DOCS_DERIVATIVE";
  }else{
   const e=extension(meta.name),m=extMimes[e];
   if(!m||!m.includes(meta.mime)&&meta.mime!=="application/octet-stream"||route.representation!==RAW||extension(route.path)!==e)return hold("RAW_FORMAT_REVIEW");
   reps=[{key:RAW,mime:meta.mime,path:route.path,method:"DOWNLOAD"}];
   reading=["txt","md","markdown","json","csv","tsv","docx"].includes(e)?"FORMATTED_DERIVATIVE":"NATIVE_VIEW_OR_INDEX";
  }
  return {status:"PLANNED",sourceId:meta.id,sourceVersion:meta.version,sourceMime:meta.mime,retainSource:true,authority:"NO_PUBLICATION",representations:reps,requiredNativeEvidence:isDoc?["nativeOriginal","textStructure","attachments","revisionCoverage"]:[],reading,readingAuthority:"DERIVED_ONLY",writes:[]};
 }
 function planPrivate(meta){
  const hold=reason=>({status:"REVIEW_REQUIRED",reason,retainSource:true,authority:"NO_PUBLICATION",writes:[]});
  if(!meta||typeof meta.id!=="string"||!/^[A-Za-z0-9_-]{1,180}$/.test(meta.id)||!version(meta.version)||meta.trashed!==false||typeof meta.mime!=="string"||typeof meta.name!=="string")return hold("SOURCE_METADATA");
  const base="PRIVATE/"+meta.id+"/"+meta.version+"/";
  let reps,requiredNativeEvidence=[];
  if(meta.mime===DOC){
   reps=[{key:"NATIVE_TEXT",mime:"text/plain",path:base+"text.txt",method:"EXPORT"},{key:"NATIVE_DOCX",mime:DOCX,path:base+"document.docx",method:"EXPORT"}];
   requiredNativeEvidence=["nativeOriginal","textStructure","attachments","revisionCoverage"];
  }else{
   if(meta.mime.startsWith("application/vnd.google-apps.")||!/^[a-zA-Z0-9!#$&^_.+*-]+\/[a-zA-Z0-9!#$&^_.+*-]+$/.test(meta.mime))return hold("PRIVATE_NATIVE_OR_MIME_REVIEW");
   const ext=extension(meta.name),safe=ext&&ext.length<=12?ext:"bin";
   reps=[{key:RAW,mime:meta.mime,path:base+"raw."+safe,method:"DOWNLOAD"}];
  }
  return {status:"PLANNED",sourceId:meta.id,sourceVersion:meta.version,sourceMime:meta.mime,retainSource:true,authority:"NO_PUBLICATION",privateOnly:true,representations:reps,requiredNativeEvidence,reading:"NOT_CLASSIFIED",writes:[]};
 }
 function verify(p,observations,nativeEvidence,claims){
  if(!p||p.status!=="PLANNED"||p.privateOnly===true||!Array.isArray(observations)||!Array.isArray(claims))return {status:"REVIEW_REQUIRED",complete:false};
  const problems=[];
  for(const rep of p.representations){
   const o=observations.filter(x=>x&&x.key===rep.key),c=claims.filter(x=>x&&x.path===rep.path);
   if(c.length!==1||c[0].sourceId!==p.sourceId||c[0].representation!==rep.key||c[0].conflict!==false)problems.push(rep.key+":DESTINATION_CLAIM_REQUIRED");
   if(o.length!==1){problems.push(rep.key+":OBSERVATION_REQUIRED");continue;}
   const x=o[0];
   if(x.sourceId!==p.sourceId||x.sourceVersionBefore!==p.sourceVersion||x.sourceVersionAfter!==p.sourceVersion||x.mime!==rep.mime||x.path!==rep.path||!hash(x.sourceSha256)||x.sourceSha256!==x.destinationSha256||!Number.isSafeInteger(x.sourceBytes)||x.sourceBytes<0||x.sourceBytes!==x.destinationBytes||x.destinationReadbackVerified!==true||x.destinationLocationVerified!==true)problems.push(rep.key+":PROOF_MISMATCH");
  }
  if(p.requiredNativeEvidence.length){
   const n=nativeEvidence||{};
   if(n.sourceId!==p.sourceId||n.sourceVersion!==p.sourceVersion)problems.push("NATIVE_EVIDENCE_IDENTITY");
   for(const k of p.requiredNativeEvidence){
    const e=n[k];
    if(!e||e.verified!==true||!hash(e.evidenceSha256)||!(k==="revisionCoverage"?["AVAILABLE_REVISIONS_CAPTURED","PROVIDER_LIMIT_DOCUMENTED"].includes(e.status):k==="attachments"?["CAPTURED","NONE_VERIFIED"].includes(e.status):e.status==="VERIFIED"))problems.push(k+":EVIDENCE_REQUIRED");
   }
  }
  return {status:problems.length?"PARTIAL":"REPRESENTATIONS_VERIFIED",complete:problems.length===0,problems,overall:"PARTIAL",reading:"NOT_VERIFIED",authority:"NO_PUBLICATION"};
 }
 return {plan,planPrivate,verify};
}

function runV6FormatTests(make){
 const f=make(), tests=[], check=(name,v)=>{if(!v)throw Error(name);tests.push(name);};
 const base={id:"synthetic",name:"121_章名",mime:"application/vnd.google-apps.document",version:"7"},route={status:"ROUTED",authority:"ROUTING_ONLY",path:"小說/作品/01_章節/GEMINI_120章起/121_章名_Gemini版.txt",representation:"NATIVE_TEXT"};
 const p=f.plan(base,route), h="a".repeat(64);
 check("native text and docx, no publication",p.representations.length===2&&p.representations[1].path.endsWith(".docx")&&p.authority==="NO_PUBLICATION"&&p.writes.length===0);
 check("version required",f.plan({...base,version:undefined},route).status==="REVIEW_REQUIRED");
 check("route required",f.plan(base,{...route,authority:"PUBLIC"}).status==="REVIEW_REQUIRED");
 check("native non-doc held",f.plan({...base,mime:"application/vnd.google-apps.spreadsheet"},route).status==="REVIEW_REQUIRED");
 check("native raw mismatch held",f.plan(base,{...route,representation:"RAW"}).status==="REVIEW_REQUIRED");
 for(const [name,mime] of [["原稿.md","text/markdown"],["原稿.txt","text/plain"],["表格.xlsx","application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"],["圖片.png","image/png"],["資料.pdf","application/pdf"],["原件.docx","application/vnd.openxmlformats-officedocument.wordprocessingml.document"]]){
  const r=f.plan({...base,name,mime},{...route,representation:"RAW",path:"小說/作品/"+name});
  check("raw "+name,r.status==="PLANNED"&&r.representations.length===1&&r.representations[0].method==="DOWNLOAD"&&r.representations[0].mime===mime);
 }
 check("mismatched extension held",f.plan({...base,name:"圖片.png",mime:"image/png"},{...route,representation:"RAW"}).status==="REVIEW_REQUIRED");
 check("unknown type held not discarded",f.plan({...base,name:"資料.bin",mime:"application/octet-stream"},{...route,representation:"RAW",path:"小說/作品/資料.bin"}).retainSource===true);
 const obs=p.representations.map(r=>({key:r.key,sourceId:base.id,sourceVersionBefore:"7",sourceVersionAfter:"7",mime:r.mime,path:r.path,sourceSha256:h,destinationSha256:h,sourceBytes:42,destinationBytes:42,destinationReadbackVerified:true,destinationLocationVerified:true}));
 const claims=p.representations.map(r=>({path:r.path,sourceId:base.id,representation:r.key,conflict:false}));
 const ev={sourceId:base.id,sourceVersion:"7",nativeOriginal:{verified:true,status:"VERIFIED",evidenceSha256:h},textStructure:{verified:true,status:"VERIFIED",evidenceSha256:h},attachments:{verified:true,status:"NONE_VERIFIED",evidenceSha256:h},revisionCoverage:{verified:true,status:"PROVIDER_LIMIT_DOCUMENTED",evidenceSha256:h}};
 check("native text alone fails",!f.verify(p,obs.slice(0,1),ev,claims).complete);
 check("all bytes without structure fails",!f.verify(p,obs,null,claims).complete);
 check("changed source version fails",!f.verify(p,[{...obs[0],sourceVersionAfter:"8"},obs[1]],ev,claims).complete);
 check("wrong path fails",!f.verify(p,[{...obs[0],destinationLocationVerified:false},obs[1]],ev,claims).complete);
 check("collision fails",!f.verify(p,obs,ev,[...claims,{...claims[0],sourceId:"other"}]).complete);
 check("attachment omission fails",!f.verify(p,obs,{...ev,attachments:null},claims).complete);
 check("revision omission fails",!f.verify(p,obs,{...ev,revisionCoverage:null},claims).complete);
 check("same length different text bytes fail",!f.verify(p,[{...obs[0],destinationSha256:"b".repeat(64)},obs[1]],ev,claims).complete);
 check("all representation proofs not global completion",f.verify(p,obs,ev,claims).complete&&f.verify(p,obs,ev,claims).overall==="PARTIAL");
 const pending=f.planPrivate({...base,trashed:false});
 check("unclassified native privately planned without route",pending.privateOnly===true&&pending.representations.length===2&&pending.representations.every(r=>r.path.startsWith("PRIVATE/"))&&pending.authority==="NO_PUBLICATION");
 check("private unknown blob retains original MIME",f.planPrivate({...base,trashed:false,mime:"application/x-custom",name:"奇怪檔.unknown"}).representations[0].mime==="application/x-custom");
 check("private plan cannot become public format completion",!f.verify(pending,obs,ev,claims).complete);
 check("shortcut not copied as raw",f.planPrivate({...base,trashed:false,mime:"application/vnd.google-apps.shortcut"}).status==="REVIEW_REQUIRED");
 check("invalid MIME with spaces or braces never planned",["application/not valid","application/{bad}","application/x,raw","application/x;param","application/x/raw"].every(mime=>f.planPrivate({...base,trashed:false,name:"原件.bin",mime}).status==="REVIEW_REQUIRED"));
 check("legal MIME punctuation is retained literally",f.planPrivate({...base,trashed:false,name:"原件.bin",mime:"application/vnd.x+raw"}).representations[0].mime==="application/vnd.x+raw");
 return tests;
}
if(typeof module!=='undefined'&&module.exports){module.exports={createV6FormatPolicy,runV6FormatTests};if(require.main===module)console.log(JSON.stringify(runV6FormatTests(createV6FormatPolicy)));}
