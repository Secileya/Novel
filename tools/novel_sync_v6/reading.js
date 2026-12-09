/* V6 exact-source private reading renderer. Visual whitespace only; source and derivative remain distinct. */
function createV6Reading(){
 const REV="reading-html-v3",esc=s=>String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;").replace(/\r/g,"&#13;");
 const id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),hash=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
 function render(raw,r){
  if(typeof raw!=="string"||raw.length>2*1024*1024||/[\u0000\u0001-\u0008\u000b\u000c\u000e-\u001f]/.test(raw)||!r||!id(r.objectId)||typeof r.sourceName!=="string"||typeof r.sourceVersion!=="string"||!hash(r.sha256)||!["chapter","conversation","research","setting","character","planning","mixed"].includes(r.kind))throw Error("V6_READING_INPUT");
  const roles=r.roles||[];
  if(!Array.isArray(roles)||roles.length>32||roles.some(x=>!x||typeof x.label!=="string"||!x.label||x.label.length>40||/[\r\n]/.test(x.label)||!["user","assistant","character","other"].includes(x.kind))||new Set(roles.map(x=>x.label)).size!==roles.length)throw Error("V6_READING_ROLES");
  const roleMap=new Map(roles.map(x=>[x.label,x.kind])),pieces=raw.split(/(\r\n|\r|\n)/),outline=[],seen=new Set();let lines="",role=null;
  for(let i=0;i<pieces.length;i+=2){
   const line=pieces[i],eol=pieces[i+1]||"",v=line.trim(),turn=/^第\s*([0-9]{1,7})\s*輪(?:[：: ].*)?$/.exec(v),chapter=/^第\s*([0-9]{1,7})\s*[章節卷](?:.*)$/.exec(v);
   let cls="source-line",anchor="";
   if(!v)cls+=" empty-line";
   else if(r.kind==="conversation"&&turn||r.kind==="chapter"&&chapter){
    const m=turn||chapter,num=Number(m[1]),key=(r.kind==="conversation"?"turn-":"chapter-")+num;
    cls+=" line-heading";role=null;
    if(!seen.has(key)){seen.add(key);anchor=' id="'+key+'"';outline.push({number:num,id:key,label:v});}
    else cls+=" repeated-heading";
   }else if(r.kind==="conversation"&&roleMap.has(v)){role=roleMap.get(v);cls+=" speaker speaker-"+role;}
   else if(/^\s*(?:_{3,}|[-—─]{3,}|\*{3,})\s*$/.test(line))cls+=" divider";
   else if(/^\s*#{1,6}\s+/.test(line)||/^\s*【[^】]{1,80}】\s*$/.test(line))cls+=" subsection";
   else if(r.kind==="conversation"&&role)cls+=" voice-"+role;
   lines+='<span class="'+cls+'"'+anchor+'>'+esc(line)+'</span>'+(eol?'<span class="source-eol" aria-hidden="true">'+esc(eol)+'</span>':"");
  }
  const style=':root{color-scheme:light dark}body{max-width:49rem;margin:2rem auto;padding:0 1.15rem;font:17px/1.8 "Noto Sans CJK TC","Microsoft JhengHei","PingFang TC",sans-serif;overflow-wrap:anywhere}h1{font-size:1.45rem;line-height:1.4}a{color:inherit}small{opacity:.8}nav{margin:1rem 0 1.5rem}nav a{display:inline-block;margin:.15rem .45rem .15rem 0}main{tab-size:4;white-space:pre-wrap}.source-line{display:block;min-height:1.8em;overflow-wrap:anywhere}.source-eol{display:none}.empty-line{min-height:.35em;line-height:.35em}.line-heading{font-size:1.18em;font-weight:700;margin-top:1.25em;border-bottom:1px solid #8886;padding-bottom:.22em}.subsection{font-weight:650;margin-top:.45em}.speaker{font-weight:700;margin-top:.55em;padding-left:.55em;border-inline-start:3px solid #8792a7}.speaker-user{border-color:#708dc6}.speaker-assistant,.speaker-character{border-color:#8c9e79}.voice-user{padding-inline-start:.65em}.divider{opacity:.55}.setting,.research{line-height:1.7}@media(max-width:480px){body{margin:1rem auto;font-size:16px;padding:0 .85rem}h1{font-size:1.25rem}}';
  const nav=outline.length?'<nav aria-label="章節或輪次">'+outline.map(x=>'<a href="#'+x.id+'">'+esc(x.label)+'</a>').join("")+'</nav>':"";
  const html='<!doctype html><html lang="zh-Hant"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src &#39;none&#39;; style-src &#39;unsafe-inline&#39;; base-uri &#39;none&#39;; form-action &#39;none&#39;"><title>'+esc(r.sourceName)+'</title><style>'+style+'</style></head><body class="'+r.kind+'"><header><h1>'+esc(r.sourceName)+'</h1><p>私人衍生閱讀版｜<a href="https://drive.google.com/open?id='+r.objectId+'">原件</a><br><small>來源版本：'+esc(r.sourceVersion)+'｜SHA256：'+r.sha256+'。視覺空白已調整；精確複製請使用原件。</small></p></header>'+nav+'<main id="original-text">'+lines+'</main></body></html>';
  return {revision:REV,html,outline,sourceUnits:raw.length,authority:"DERIVED_ONLY",renderVerified:false};
 }
 function existing(expected,actual){
  if(!expected||!actual||!hash(expected.sha256)||!id(expected.objectId)||typeof expected.destinationVersion!=="string")return "READING_RECEIPT_REVIEW";
  if(actual.objectId!==expected.objectId||actual.version!==expected.destinationVersion||actual.sha256!==expected.sha256||actual.parentId!==expected.folderId||actual.ownerOnly!==true)return "READING_HUMAN_EDIT_OR_LOCATION_REVIEW";
  return "READING_BYTES_AT_VERIFIED_OBJECT";
 }
 function fromStage(io,b,s,profile,codec){
  const out=(status,extra={})=>({status,overall:"PARTIAL",authority:"DERIVED_ONLY",...extra});
  if(!b||b.scope!=="PRIVATE_ISOLATED"||b.approved!==true||!id(b.folderId)||!id(b.writerId)||!s||s.status!=="PRIVATE_VERIFIED"||s.authority!=="PRIVATE_STAGE_ONLY"||s.privateParent!==b.folderId||!hash(s.key)||!hash(s.sha256)||!id(s.objectId)||!id(s.sourceId)||!/^\d+$/.test(s.sourceVersion||"")||!/^\d+$/.test(s.destinationVersion||"")||!Number.isSafeInteger(s.bytes)||s.bytes<0||s.bytes>2*1024*1024||!["RAW","NATIVE_TEXT"].includes(s.representation)||!["text/plain","text/markdown","application/json"].includes(s.mime))return out("READING_STAGE_REVIEW");
  if(!profile||typeof profile.kind!=="string"||!codec||typeof codec.decode!=="function"||typeof codec.encode!=="function")return out("READING_PROFILE_REQUIRED");
  return io.lock(()=>{
   if(!io.checkBinding(b))return out("READING_PRIVATE_BINDING_REVIEW");
   const ctl=io.control(s.sourceId,b),m=io.meta(s.sourceId),j=io.getJournal(s.key);
   if(!ctl||ctl.privateApproved!==true||!m||m.id!==s.sourceId||m.version!==s.sourceVersion||m.trashed!==false||!j||j.status!=="PRIVATE_VERIFIED"||j.key!==s.key||j.sourceId!==s.sourceId||j.sourceVersion!==s.sourceVersion||j.representation!==s.representation||j.objectId!==s.objectId||j.destinationVersion!==s.destinationVersion||j.sha256!==s.sha256||j.bytes!==s.bytes||j.path!==s.proposedPath||j.mime!==s.mime)return out("READING_CURRENT_SOURCE_OR_RECEIPT_REVIEW");
   const raw=io.readPrivate(s.objectId,b),d=raw&&raw.meta;
   if(!d||d.id!==s.objectId||d.version!==s.destinationVersion||d.name!==j.name||d.mime!==s.mime||d.trashed!==false||d.ownedByMe!==true||d.shared!==false||d.driveId||!Array.isArray(d.parents)||d.parents.length!==1||d.parents[0]!==b.folderId||!d.appProperties||d.appProperties.novelV6Writer!==b.writerId||d.appProperties.novelV6Intent!==s.key||!raw.bytes||raw.bytes.length!==s.bytes||io.digestBytes(raw.bytes)!==s.sha256)return out("READING_PRIVATE_OBJECT_REVIEW");
   const text=codec.decode(raw.bytes);
   if(typeof text!=="string"||io.digestBytes(codec.encode(text))!==s.sha256)return out("READING_ENCODING_REVIEW");
   const latest=io.meta(s.sourceId),fresh=io.control(s.sourceId,b);
   if(!latest||latest.id!==m.id||latest.version!==m.version||latest.name!==m.name||latest.trashed!==false||!fresh||fresh.privateApproved!==true||fresh.revision!==ctl.revision||!io.checkBinding(b))return out("READING_SOURCE_CHANGED");
   const rendered=render(text,{objectId:s.objectId,sourceName:m.name,sourceVersion:s.sourceVersion,sha256:s.sha256,kind:profile.kind,roles:profile.roles||[]});
   return out("READING_CANDIDATE_FROM_VERIFIED_STAGE",{sourceId:s.sourceId,sourceVersion:s.sourceVersion,sourceStageId:s.objectId,sourceStageVersion:s.destinationVersion,sourceSha256:s.sha256,representation:s.representation,rendered,persisted:false});
  });
 }
 return {render,existing,fromStage,REV};
}

function testV6Reading(make){
 const R=make(),tests=[],ok=(n,v)=>{if(!v)throw Error(n);tests.push(n)},r={objectId:"raw",sourceName:"測試",sourceVersion:"7",sha256:"a".repeat(64),kind:"conversation",roles:[{label:"你",kind:"user"},{label:"莉雅",kind:"character"}]};
 const raw="\ufeff第 1 輪\r\n你\r\n<script>假文字</script>\r\n\r\n莉雅\r\n【內心】\r\n第 2 輪\n你\n  原文\t♡";
 const x=R.render(raw,r);
 ok("numbered turns and exact explicit speaker labels",x.outline.length===2&&x.html.includes('id="turn-2"')&&x.html.includes("speaker-user")&&x.html.includes("speaker-character"));
 ok("untrusted text escaped, CR references preserved",!x.html.includes("<script>")&&x.html.includes("&lt;script&gt;")&&x.html.includes("&#13;")&&x.sourceUnits===raw.length);
 ok("derivative not yet visually verified",x.authority==="DERIVED_ONLY"&&x.renderVerified===false);
 ok("duplicate turn has one anchor only",R.render("第 1 輪\n第 1 輪",r).outline.length===1);
 ok("human edit never treated as reusable exact edition",R.existing({objectId:"view",destinationVersion:"1",sha256:r.sha256,folderId:"folder"},{objectId:"view",version:"2",sha256:r.sha256,parentId:"folder",ownerOnly:true})==="READING_HUMAN_EDIT_OR_LOCATION_REVIEW");
 ok("same stored bytes and location reusable",R.existing({objectId:"view",destinationVersion:"1",sha256:r.sha256,folderId:"folder"},{objectId:"view",version:"1",sha256:r.sha256,parentId:"folder",ownerOnly:true})==="READING_BYTES_AT_VERIFIED_OBJECT");
 const b={folderId:"private",writerId:"writer",scope:"PRIVATE_ISOLATED",approved:true},s={status:"PRIVATE_VERIFIED",authority:"PRIVATE_STAGE_ONLY",privateParent:"private",key:"b".repeat(64),sha256:r.sha256,objectId:"view",sourceId:"raw",sourceVersion:"7",destinationVersion:"1",bytes:1,representation:"RAW",mime:"text/plain",proposedPath:"小說/作品/原稿.txt"};
 const j={...s,path:s.proposedPath,name:"raw-stage"},m={id:"raw",name:"原稿",version:"7",trashed:false},d={id:"view",version:"1",name:j.name,mime:s.mime,trashed:false,ownedByMe:true,shared:false,parents:["private"],appProperties:{novelV6Writer:"writer",novelV6Intent:s.key}};
 const io={lock:fn=>fn(),checkBinding:()=>true,control:()=>({privateApproved:true,revision:1}),meta:()=>m,getJournal:()=>j,readPrivate:()=>({meta:d,bytes:[65]}),digestBytes:bytes=>bytes[0]===65&&bytes.length===1?s.sha256:"c".repeat(64)},codec={decode:()=> "A",encode:()=>[65]},profile={kind:"conversation",roles:[]};
 const z=R.fromStage(io,b,s,profile,codec);
 ok("reading from exact current stage remains an unpersisted derivative",z.status==="READING_CANDIDATE_FROM_VERIFIED_STAGE"&&z.sourceStageId==="view"&&z.persisted===false&&z.rendered.sourceUnits===1);
 ok("human edit of source stage blocks derivative",R.fromStage({...io,readPrivate:()=>({meta:{...d,version:"2"},bytes:[65]})},b,s,profile,codec).status==="READING_PRIVATE_OBJECT_REVIEW");
 ok("UTF8 round trip required",R.fromStage(io,b,s,profile,{...codec,encode:()=>[66]}).status==="READING_ENCODING_REVIEW");
 ok("unclassified private source cannot become a routed reading candidate",R.fromStage(io,b,{...s,authority:"PRIVATE_UNCLASSIFIED_ONLY"},profile,codec).status==="READING_STAGE_REVIEW");
 return tests;
}
if(typeof module!=='undefined'&&module.exports)module.exports={createV6Reading,testV6Reading};
