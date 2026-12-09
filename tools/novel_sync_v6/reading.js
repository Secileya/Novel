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
 return {render,existing,REV};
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
 return tests;
}
if(typeof module!=='undefined'&&module.exports)module.exports={createV6Reading,testV6Reading};
