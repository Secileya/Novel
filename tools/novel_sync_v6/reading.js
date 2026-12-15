/* Exact text presentation helpers. Only configured speaker labels are recognized.
 * No inferred speaker, content rewrite, HTML execution or semantic classification. */
function v6ReadingOrdinal(s){
 if(/^[0-9]{1,7}$/.test(s))return Number(s)||null;
 const digit="零一二三四五六七八九",u={千:1000,百:100,十:10};
 if(typeof s!=="string"||!s||s.length>12||!/^[零一二三四五六七八九十百千]+$/.test(s))return null;
 if(!/[十百千]/.test(s)){if(s.length>1&&s[0]==="零")return null;return Number([...s].map(x=>digit.indexOf(x)).join(""))||null;}
 let value=0,last=10000,pending=null,zero=false;
 for(const c of s){
  if(c==="零"){if(pending!==null||zero||value===0)return null;zero=true;continue;}
  if(digit.includes(c)){if(pending!==null)return null;pending=digit.indexOf(c);zero=false;continue;}
  const n=u[c];if(!n||n>=last||zero||pending===null&&!(value===0&&n===10))return null;
  value+=(pending===null?1:pending)*n;last=n;pending=null;
 }
 return zero?null:(value+(pending||0))||null;
}
function v6ReadingHeading(line,kind){
 const v=line.trim(),plain=v.replace(/^#{1,6}[ \t]+/,"");
 // A stored ChatGPT transcript has explicit message IDs and role labels.
 // Recognize only that exact structure; never infer a speaker from prose.
 const g=(kind==="conversation"||kind==="mixed")&&/^GPT-([0-9]{1,7})-([UA])([0-9]{1,3})[｜|](使用者|ChatGPT(?:（[^）\r\n]{1,150}）)?)$/.exec(plain);
 if(g&&v.length<=300&&(g[2]==="U"?g[4]==="使用者":g[4].startsWith("ChatGPT"))){
  const n=Number(g[1])+1,unique=n*10000+Number(g[3])*2+(g[2]==="U"?1:2);
  return {number:n,label:v,base:"turn-"+unique,explicitRole:g[2]==="U"?"user":"assistant"};
 }
 const turn=(kind==="conversation"||kind==="mixed")&&/^第\s*([0-9]{1,7}|[零一二三四五六七八九十百千]{1,12})\s*輪(?:[：: ｜|].*)?$/.exec(plain);
 const chapter=(kind==="chapter"||kind==="mixed")&&/^第\s*([0-9]{1,7}|[零一二三四五六七八九十百千]{1,12})\s*[章節卷].*$/.exec(plain);
 const m=turn||chapter,n=m&&v6ReadingOrdinal(m[1]);
 return n&&v.length<=300?{number:n,label:v,base:(turn?"turn-":"chapter-")+n}:null;
}
function v6ReadingSpeaker(line,roles){
 const v=line.trim();
 if(roles.has(v))return {label:v,kind:roles.get(v),inline:false};
 // Longest exact prefix wins. The colon is required; ordinary prose is untouched.
 const labels=[...roles.keys()].sort((a,b)=>b.length-a.length||(a<b?-1:1));
 for(const label of labels){const rest=v.slice(label.length);if(v.startsWith(label)&&/^[：:]/.test(rest))return {label,kind:roles.get(label),inline:true};}
 return null;
}
function v6ReadingExactHTML(html,raw){
 if(typeof html!=="string"||typeof raw!=="string"||html.length>16*1024*1024)throw Error("V6_READING_STATIC_INPUT");
 const start='<main id="original-text">',end='</main>',at=html.indexOf(start),stop=html.indexOf(end,at+start.length);
 if(at<0||stop<0||html.indexOf(start,at+start.length)>=0||html.indexOf(end,stop+end.length)>=0)throw Error("V6_READING_STATIC_MAIN");
 const body=html.slice(at+start.length,stop),pattern=/<span class="(source-line(?: [a-z-]+)*|source-eol)"(?: id="((?:turn|chapter|section)-[0-9]+(?:-[0-9]+)?)")?(?: aria-hidden="true")?>([^<]*)<\/span>/g;
 let offset=0,expectedLine=true,text="",lines=0,eols=0;const ids=new Set(),counts={};
 const decode=s=>s.replace(/&(amp|lt|gt|quot|#39|#13);/g,(_,k)=>({amp:"&",lt:"<",gt:">",quot:'"', "#39":"'", "#13":"\r"})[k]);
 for(const m of body.matchAll(pattern)){
  if(m.index!==offset||expectedLine!==m[1].startsWith("source-line"))throw Error("V6_READING_STATIC_SPAN");
  offset=m.index+m[0].length;const value=decode(m[3]);
  if(expectedLine){
   if(/[\r\n]/.test(value))throw Error("V6_READING_STATIC_LINE");
   if(m[2]){if(ids.has(m[2])||!m[1].includes(" line-heading"))throw Error("V6_READING_STATIC_ANCHOR");ids.add(m[2]);}
   for(const cls of m[1].split(" ").slice(1))counts[cls]=(counts[cls]||0)+1;
   lines++;
  }else{if(m[2]||!["\r","\n","\r\n"].includes(value))throw Error("V6_READING_STATIC_EOL");eols++;}
  text+=value;expectedLine=!expectedLine;
 }
 if(offset!==body.length||expectedLine||text!==raw||lines!==eols+1)throw Error("V6_READING_STATIC_TEXT_DIFFERENCE");
 const nav=html.slice(0,at),links=[...nav.matchAll(/href="#((?:turn|chapter|section)-[0-9]+(?:-[0-9]+)?)"/g)].map(m=>m[1]);
 if(links.length!==ids.size||new Set(links).size!==links.length||links.some(x=>!ids.has(x)))throw Error("V6_READING_STATIC_NAV");
 return {sourceUnits:raw.length,lines,eols,anchors:ids.size,classes:counts,exactSourceText:true,staticStructureVerified:true,renderVerified:false};
}
/* V6 exact-source private reading renderer. Visual whitespace only; source and derivative remain distinct. */
function createV6Reading(){
 const REV="reading-html-v6",esc=s=>String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;").replace(/\r/g,"&#13;");
 const id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),hash=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
 function render(raw,r){
  if(typeof raw!=="string"||raw.length>2*1024*1024||/[\u0000\u0001-\u0008\u000b\u000c\u000e-\u001f]/.test(raw)||!r||!id(r.objectId)||typeof r.sourceName!=="string"||typeof r.sourceVersion!=="string"||!hash(r.sha256)||!["chapter","conversation","research","setting","character","planning","mixed"].includes(r.kind))throw Error("V6_READING_INPUT");
  const roles=r.roles||[];
  if(!Array.isArray(roles)||roles.length>32||roles.some(x=>!x||typeof x.label!=="string"||!x.label||x.label.length>40||/[\r\n]/.test(x.label)||!["user","assistant","character","other"].includes(x.kind))||new Set(roles.map(x=>x.label)).size!==roles.length)throw Error("V6_READING_ROLES");
  const roleMap=new Map(roles.map(x=>[x.label,x.kind])),pieces=raw.split(/(\r\n|\r|\n)/),outline=[],seen=new Map();let lines="",role=null,section=0;
  for(let i=0;i<pieces.length;i+=2){
   const line=pieces[i],eol=pieces[i+1]||"",v=line.trim(),heading=v6ReadingHeading(line,r.kind),speaker=r.kind==="conversation"?v6ReadingSpeaker(line,roleMap):null;
   // Settings use explicit Markdown heading markers, not inferred topics.
   // Section IDs are occurrence-based and page-local; repeated titles stay distinct.
   const h=r.kind==="setting"&&/^(#{1,6})[ \t]+([^\r\n]+)$/.exec(line),settingHeading=h&&h[2].trim()&&v.length<=300;
   let cls="source-line",anchor="";
   if(!v)cls+=" empty-line";
   else if(heading){
    const n=(seen.get(heading.base)||0)+1;seen.set(heading.base,n);
    const key=heading.base+(n>1?"-"+n:"");cls+=" line-heading"+(n>1?" repeated-heading":"")+(heading.explicitRole?" speaker speaker-"+heading.explicitRole:"");role=heading.explicitRole||null;
    anchor=' id="'+key+'"';outline.push({number:heading.number,id:key,label:heading.label,duplicate:n>1});
   }else if(settingHeading){
    const number=++section,key="section-"+number,level=h[1].length;
    cls+=" line-heading section-heading";anchor=' id="'+key+'"';outline.push({number,id:key,label:v,duplicate:false,level});
   }else if(speaker){role=speaker.kind;cls+=" speaker speaker-"+role+(speaker.inline?" speaker-inline":"");}
   else if(/^\s*(?:_{3,}|[-—─]{3,}|\*{3,})\s*$/.test(line))cls+=" divider";
   else if(/^\s*#{1,6}\s+/.test(line)||/^\s*【[^】]{1,80}】\s*$/.test(line))cls+=" subsection";
   else if((r.kind==="conversation"||r.kind==="mixed")&&role)cls+=" voice-"+role;
   lines+='<span class="'+cls+'"'+anchor+'>'+esc(line)+'</span>'+(eol?'<span class="source-eol" aria-hidden="true">'+esc(eol)+'</span>':"");
  }
  const style=':root{color-scheme:light dark}body{max-width:49rem;margin:2rem auto;padding:0 1.15rem;font:17px/1.8 "Noto Sans CJK TC","Microsoft JhengHei","PingFang TC",sans-serif;overflow-wrap:anywhere}h1{font-size:1.45rem;line-height:1.4}a{color:inherit}small{opacity:.8}nav{margin:1rem 0 1.5rem}nav a{display:inline-block;margin:.15rem .45rem .15rem 0}.setting nav a{display:block}.setting nav .level-2{padding-inline-start:.6em}.setting nav .level-3{padding-inline-start:1.2em}.setting nav .level-4{padding-inline-start:1.8em}.setting nav .level-5{padding-inline-start:2.4em}.setting nav .level-6{padding-inline-start:3em}.setting nav summary{cursor:pointer;font-weight:700}.setting .section-heading{scroll-margin-top:1rem}main{tab-size:4;white-space:pre-wrap}.source-line{display:block;min-height:1.8em;overflow-wrap:anywhere}.chapter .source-line:not(.empty-line):not(.line-heading){margin-bottom:.25em}.conversation .source-line:not(.empty-line){line-height:1.8}.research .source-line,.setting .source-line{line-height:1.7}.source-eol{display:none}.empty-line{min-height:.35em;line-height:.35em}.line-heading{font-size:1.18em;font-weight:700;margin-top:1.25em;border-bottom:1px solid #8886;padding-bottom:.22em}.subsection{font-weight:650;margin-top:.45em}.speaker{font-weight:700;margin-top:.55em;padding-left:.55em;border-inline-start:3px solid #8792a7}.speaker-inline{font-weight:400;padding-block:.15em}.speaker-user{border-color:#708dc6}.speaker-assistant,.speaker-character{border-color:#8c9e79}.voice-user{padding-inline-start:.65em}.divider{opacity:.55}.setting,.research{line-height:1.7}@media(max-width:480px){body{margin:1rem auto;font-size:16px;padding:0 .85rem}h1{font-size:1.25rem}}';
  const nav=outline.length?(r.kind==="setting"?'<nav aria-label="設定段落"><details><summary>本頁設定目錄（'+outline.length+'）</summary>'+outline.map(x=>'<a class="level-'+x.level+'" href="#'+x.id+'">'+esc(x.label.replace(/^#{1,6}[ \t]+/,""))+'</a>').join("")+'</details></nav>':'<nav aria-label="章節或輪次">'+outline.map(x=>'<a href="#'+x.id+'">'+esc(x.label)+(x.duplicate?"（重複標號）":"")+'</a>').join("")+'</nav>'):"";
  const html='<!doctype html><html lang="zh-Hant"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src &#39;none&#39;; style-src &#39;unsafe-inline&#39;; base-uri &#39;none&#39;; form-action &#39;none&#39;"><title>'+esc(r.sourceName)+'</title><style>'+style+'</style></head><body class="'+r.kind+'"><header><h1>'+esc(r.sourceName)+'</h1><p>私人衍生閱讀版｜<a href="https://drive.google.com/open?id='+r.objectId+'">原件</a><br><small>來源版本：'+esc(r.sourceVersion)+'｜SHA256：'+r.sha256+'。視覺空白已調整；精確複製請使用原件。</small></p></header>'+nav+'<main id="original-text">'+lines+'</main></body></html>';
  return {revision:REV,html,outline,sourceUnits:raw.length,authority:"DERIVED_ONLY",staticAudit:v6ReadingExactHTML(html,raw),renderVerified:false};
 }
 function existing(expected,actual){
  if(!expected||!actual||!hash(expected.sha256)||!id(expected.objectId)||typeof expected.destinationVersion!=="string")return "READING_RECEIPT_REVIEW";
  if(actual.objectId!==expected.objectId||actual.version!==expected.destinationVersion||actual.sha256!==expected.sha256||actual.parentId!==expected.folderId||actual.ownerOnly!==true)return "READING_HUMAN_EDIT_OR_LOCATION_REVIEW";
  return "READING_BYTES_AT_VERIFIED_OBJECT";
 }
 function fromStage(io,b,s,profile,codec){
  const out=(status,extra={})=>({status,overall:"PARTIAL",authority:"DERIVED_ONLY",...extra});
  if(!b||b.scope!=="PRIVATE_ISOLATED"||b.approved!==true||!id(b.folderId)||!id(b.writerId)||!s||s.status!=="PRIVATE_VERIFIED"||s.authority!=="PRIVATE_STAGE_ONLY"||s.privateParent!==b.folderId||!hash(s.key)||!hash(s.sha256)||!id(s.objectId)||!id(s.sourceId)||!/^\d+$/.test(s.sourceVersion||"")||!/^\d+$/.test(s.destinationVersion||"")||!Number.isSafeInteger(s.bytes)||s.bytes<0||s.bytes>Math.min(b.maxBytes===undefined?2*1024*1024:b.maxBytes,20*1024*1024)||!["RAW","NATIVE_TEXT"].includes(s.representation)||!["text/plain","text/markdown","application/json"].includes(s.mime))return out("READING_STAGE_REVIEW");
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
   const descriptor={objectId:s.objectId,sourceName:m.name,sourceVersion:s.sourceVersion,sha256:s.sha256,kind:profile.kind,roles:profile.roles||[]};
   if(s.bytes>256*1024||text.length>128*1024||(text.match(/\r\n|\r|\n/g)||[]).length>2000)return out("READING_PAGED_CANDIDATE",{text,descriptor,sourceSha256:s.sha256});
   const rendered=render(text,descriptor);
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
 ok("duplicate turn gets distinct anchors rather than losing navigation",R.render("第 1 輪\n第 1 輪",r).outline.map(x=>x.id).join(",")==="turn-1,turn-1-2");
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

/* GitHub repository-native Markdown reading, separate from private HTML. */
function createV6GithubReading(){
 const REV="github-reading-md-v3",MAX=400*1024,PAGE=300*1024,MAX_PAGES=48;
 const pathOk=p=>typeof p==="string"&&p.length<=1600&&p.startsWith("小說/")&&p.split("/").length>=3&&p.split("/").every(x=>x&&x!=="."&&x!==".."&&!x.startsWith(".")&&!/[\\\u0000-\u001f\u007f]/.test(x))&&!/(?:^|\/)(?:AGENTS\.md|tools|99_歷史版本|歷史版本[^/]*|待審原件|核驗清冊|[^/]*衍生閱讀[^/]*)(?:\/|$)/i.test(p);
 function targetPath(p){if(!pathOk(p)||!/\.(txt|md|markdown)$/i.test(p))return null;const i=p.lastIndexOf("/");return /\.(md|markdown)$/i.test(p)?p:p.slice(0,i)+"/衍生閱讀/"+p.slice(i+1)+".md";}
 // ASCII punctuation is escaped by entities, preventing source text from
 // becoming raw HTML, headings, task lists, links or image embeds.
 const literal=s=>String(s).replace(/[!-/:-@[-`{-~]/g,c=>"&#"+c.charCodeAt(0)+";");
 const rel=p=>p.split("/").map(encodeURIComponent).join("/");
 function number(s){
  if(/^[0-9]{1,7}$/.test(s))return Number(s)||null;
  const digits="零一二三四五六七八九",m=/^(?:(一|二|三|四|五|六|七|八|九)?千)?(?:(一|二|三|四|五|六|七|八|九)?百)?(?:(一|二|三|四|五|六|七|八|九)?十)?([一二三四五六七八九])?$/.exec(s.replace(/零/g,""));
  if(!m||!s||!/[一二三四五六七八九十百千]/.test(s))return null;
  let n=0;for(const [i,u] of [[1,1000],[2,100],[3,10]])if(s.includes(u===1000?"千":u===100?"百":"十"))n+=(m[i]?digits.indexOf(m[i]):1)*u;
  return (n+(m[4]?digits.indexOf(m[4]):0))||null;
 }
 function chapterNumber(name){
  const m=/^(?:第\s*([0-9]{1,7}|[零一二三四五六七八九十百千]{1,12})\s*章|([0-9]{1,7})[_ -])/.exec(name);
  return m?number(m[1]||m[2]):null;
 }
 function render(raw,p){
  const target=targetPath(p&&p.sourcePath);
  if(!target||target===p.sourcePath||typeof raw!=="string"||raw.length>2*1024*1024||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(raw)||!["chapter","conversation","setting","character","research","planning","mixed"].includes(p.kind)||!/^[a-f0-9]{40}$/.test(p.sourceBlob||"")||!/^[a-f0-9]{64}$/.test(p.sourceSha256||""))throw Error("V6_GITHUB_READING_INPUT");
  const roles=p.roles||[];
  if(!Array.isArray(roles)||roles.length>32||roles.some(x=>typeof x!=="string"||!x.trim()||x.length>80||/[\r\n]/.test(x))||new Set(roles).size!==roles.length)throw Error("V6_GITHUB_READING_ROLES");
  const role=new Map(roles.map(x=>[x,"other"])),lines=raw.replace(/^\ufeff/,"").split(/\r\n|\r|\n/),body=[],outline=[],seen=new Map();let gap=false;
  const block=s=>{if(body.length&&body[body.length-1]!=="")body.push("");body.push(s,"");gap=false;};
  for(const l of lines){
   const v=l.trim();if(!v){gap=true;continue;}
   const heading=v6ReadingHeading(l,p.kind),n=heading?.number,speaker=p.kind==="conversation"?v6ReadingSpeaker(l,role):null;
   if(n&&v.length<=300){const base=heading.base,count=(seen.get(base)||0)+1;seen.set(base,count);const id="v6-"+base+(count>1?"-"+count:"");outline.push({number:n,id,label:v,duplicate:count>1});block('<a name="'+id+'"></a>\n\n## '+literal(v));}
   else if(speaker){if(!speaker.inline)block("**"+literal(v)+"**");else{const at=l.indexOf(speaker.label),end=at+speaker.label.length+1;if(l.length>16000)block(literal(l));else block(literal(l.slice(0,at))+"**"+literal(l.slice(at,end))+"**"+literal(l.slice(end)));}}
   else if(/^【[^】]{1,80}】$/.test(v))block("**"+literal(v)+"**");
   else if(/^(?:_{3,}|[-—─]{3,}|\*{3,})$/.test(v))block(literal(v));
   else {if(gap&&body.length&&body[body.length-1]!=="")body.push("");body.push(literal(l.replace(/^[ \t]+/,s=>s.replace(/ /g,"\u00a0").replace(/\t/g,"\u00a0\u00a0\u00a0\u00a0")))+"  ");gap=false;}
  }
  const nav=outline.length?"## 目錄\n\n"+outline.map(x=>"- ["+literal(x.label)+(x.duplicate?"（重複標號）":"")+"](#"+x.id+")").join("\n")+"\n\n---\n\n":"";
  const name=p.sourcePath.split("/").pop(),markdown="# "+literal(name.replace(/\.txt$/i,""))+"\n\n> 衍生閱讀版｜[原始 TXT](../"+rel(name)+")｜來源 Git blob："+p.sourceBlob+"\n> 原稿保留；本版只調整閱讀呈現，並非正式版本選擇。\n\n"+nav+body.join("\n")+"\n";
  return {revision:REV,sourcePath:p.sourcePath,path:target,sourceBlob:p.sourceBlob,sourceSha256:p.sourceSha256,markdown,outline,body,sourceUnits:raw.length,authority:"DERIVED_ONLY",renderVerified:false,maxBytes:MAX};
 }
 function index(entries,scope){
  if(!Array.isArray(entries)||entries.length>500||!scope||!pathOk(scope.folder+"/index.txt"))throw Error("V6_GITHUB_READING_INDEX");
  const keys=new Set(),items=entries.map(x=>{
   if(!x||x.verified!==true||!pathOk(x.sourcePath)||x.sourcePath.slice(0,x.sourcePath.lastIndexOf("/"))!==scope.folder||x.path!==targetPath(x.sourcePath)||!["chapter","conversation","setting","character","research","planning","mixed"].includes(x.kind)||typeof x.label!=="string"||/[\r\n]/.test(x.label)||keys.has(x.path)||x.chapter!==null&&(!Number.isSafeInteger(x.chapter)||x.chapter<1))throw Error("V6_GITHUB_READING_INDEX_ENTRY");
   keys.add(x.path);return x;
  }).sort((a,b)=>(a.chapter??Number.MAX_SAFE_INTEGER)-(b.chapter??Number.MAX_SAFE_INTEGER)||(a.path<b.path?-1:a.path>b.path?1:0));
  const counts=new Map();for(const x of items)if(x.chapter!==null)counts.set(x.chapter,(counts.get(x.chapter)||0)+1);
  return {path:scope.folder+"/衍生閱讀/00_閱讀目錄.md",markdown:"# 閱讀目錄\n\n> 已核驗的閱讀入口，非 Canon 選擇；範圍僅限此目錄。\n\n"+items.map(x=>"- ["+literal(x.label)+"]("+rel("../"+x.path.slice(scope.folder.length+1))+")"+(counts.get(x.chapter)>1?"（同章異版）":"")).join("\n")+"\n",entries:items.length,authority:"DERIVED_ONLY",renderVerified:false};
 }
 function volumePath(sourcePath,generation,n){
  const target=targetPath(sourcePath);
  if(!target||target===sourcePath||!/^[a-f0-9]{64}$/.test(generation||"")||!Number.isSafeInteger(n)||n<1||n>MAX_PAGES)return null;
  return target.slice(0,-3)+".vol-"+generation+"-"+String(n).padStart(3,"0")+".md";
 }
 function folderIndexPath(folder){return typeof folder==="string"&&pathOk(folder+"/index.txt")?folder+"/衍生閱讀/00_閱讀目錄.md":null;}
 function paginate(r,generation,encode){
  if(!r||r.path!==targetPath(r.sourcePath)||!Array.isArray(r.body)||typeof encode!=="function"||!volumePath(r.sourcePath,generation,1))throw Error("V6_READING_PAGE_INPUT");
  const bytes=s=>{let n=0;for(const c of s){const v=c.codePointAt(0);n+=v<128?1:v<2048?2:v<65536?3:4;}return n;},basename=p=>p.split("/").pop(),link=p=>rel(basename(p)),name=basename(r.sourcePath),heading="# "+literal(name.replace(/\.txt$/i,"")),entry=r.path;
  if(bytes(r.markdown)<=MAX)return {entry:{path:entry,markdown:r.markdown},parts:[],outline:r.outline};
  const chunks=[];let current=[],used=0;
  const limit=PAGE-8192;
  function flush(){if(current.length){chunks.push(current.join("\n"));current=[];used=0;if(chunks.length>MAX_PAGES)throw Error("V6_READING_PAGE_LIMIT");}}
  function append(line){const n=bytes(line)+1;if(n>limit)throw Error("V6_READING_PAGE_LINE");if(used+n>limit)flush();current.push(line);used+=n;}
  for(const line of r.body){
   if(bytes(line)+1<=limit){append(line);continue;}
   // Only ordinary escaped prose may be split inside a line. Never cut an
   // HTML entity, surrogate pair, generated heading or link.
   if(line.startsWith("<a ")||line.startsWith("**"))throw Error("V6_READING_PAGE_MARKUP_LIMIT");
   let piece="",count=0;
   for(const token of line.match(/&#[0-9]+;|[\s\S]/gu)||[]){
    const n=bytes(token);
    if(count+n>limit-64){append(piece+"  ");piece="";count=0;}
    piece+=token;count+=n;
   }
   if(piece)append(piece);
  }
  flush();
  if(!chunks.length||chunks.length>MAX_PAGES)throw Error("V6_READING_PAGE_LIMIT");
  const parts=chunks.map((body,i)=>{
   const n=i+1,path=volumePath(r.sourcePath,generation,n),nav=[n>1?"[上一卷]("+link(volumePath(r.sourcePath,generation,n-1))+")":null,"[固定閱讀入口]("+link(entry)+")",n<chunks.length?"[下一卷]("+link(volumePath(r.sourcePath,generation,n+1))+")":null].filter(Boolean).join(" ｜ ");
   const markdown=heading+"｜第 "+n+" / "+chunks.length+" 卷\n\n> 衍生閱讀版｜[原始 TXT](../"+rel(name)+")｜來源 Git blob："+r.sourceBlob+"\n\n"+nav+"\n\n---\n\n"+body+"\n\n---\n\n"+nav+"\n";
   if(bytes(markdown)>PAGE||encode(markdown).length>PAGE)throw Error("V6_READING_PAGE_SIZE");
   return {path,markdown};
  });
  const locations=new Map();
  for(let i=0;i<chunks.length;i++)for(const m of chunks[i].matchAll(/<a name="(v6-(?:turn|chapter)-[0-9]+(?:-[0-9]+)?)"><\/a>/g))locations.set(m[1],i);
  const volumeList=parts.map((p,i)=>"- [第 "+(i+1)+" 卷]("+link(p.path)+")").join("\n");
  const outline=r.outline.map(x=>{const i=locations.get(x.id);if(i===undefined)throw Error("V6_READING_PAGE_ANCHOR");return {...x,part:i+1,path:parts[i].path};});
  const base=heading+"\n\n> 衍生閱讀版｜[原始 TXT](../"+rel(name)+")｜來源 Git blob："+r.sourceBlob+"\n> 此為固定閱讀入口；原稿保留，分卷不代表正式版本選擇。\n\n## 分卷\n\n"+volumeList+"\n";
  const nav=outline.length?"\n## 章節／對話目錄\n\n"+outline.map(x=>"- ["+literal(x.label)+(x.duplicate?"（重複標號）":"")+"]("+link(x.path)+"#"+x.id+")").join("\n")+"\n":"";
  const markdown=bytes(base+nav)<=MAX?base+nav:base+"\n章節標題保留於各分卷內。\n";
  if(bytes(markdown)>MAX)throw Error("V6_READING_ENTRY_SIZE");
  return {entry:{path:entry,markdown},parts,outline};
 }
 return {REV,MAX,PAGE,MAX_PAGES,targetPath,render,index,volumePath,folderIndexPath,paginate,chapterNumber};
}

function testV6GithubReading(make){
 const R=make(),out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},p={sourcePath:"小說/測試/對話.txt",sourceBlob:"a".repeat(40),sourceSha256:"b".repeat(64),kind:"conversation",roles:["你","莉雅","系統／AI 回覆"]};
 const raw="\ufeff第 36 輪\r\n你\r\n第一句。\r\n\r\n\r\n莉雅\r\n<script>假文字</script>\r\n第 三十七 輪\n系統／AI 回覆\n![圖](https://invalid.test/pixel)\n第 37 輪\n  原稿 *星號*";
 const x=R.render(raw,p);
 ok("stable sibling derivative without source collision",x.path==="小說/測試/衍生閱讀/對話.txt.md"&&R.targetPath("小說/測試/對話.md")==="小說/測試/對話.md");
 ok("37 Arabic and Chinese turns, duplicate anchors separate",x.outline.map(v=>v.id).join(",")==="v6-turn-36,v6-turn-37,v6-turn-37-2");
 ok("explicit speakers and stable links",x.markdown.includes("**莉雅**")&&x.markdown.includes("**系統／AI 回覆**")&&x.markdown.includes("(#v6-turn-37)"));
 ok("source raw HTML or Markdown image never becomes markup",!x.markdown.includes("<script>")&&!x.markdown.includes("![圖](")&&x.markdown.includes("&#60;script&#62;"));
 ok("no private Drive metadata, no raw edit",!x.markdown.includes("drive.google.com")&&x.sourceUnits===raw.length&&x.authority==="DERIVED_ONLY");
 ok("same path after new turn",R.render(raw+"\n第38輪\n新內容", {...p,sourceBlob:"c".repeat(40)}).path===x.path);
 ok("existing Markdown read directly; derivative namespace not source",R.targetPath(x.path)===null&&R.targetPath("小說/測試/資料.markdown")==="小說/測試/資料.markdown");
 const q={sourcePath:"小說/測試/002.txt",path:"小說/測試/衍生閱讀/002.txt.md",verified:true,chapter:2,kind:"chapter",label:"第2章"};
 const ix=R.index([{...q,sourcePath:"小說/測試/010.txt",path:"小說/測試/衍生閱讀/010.txt.md",chapter:10,label:"第10章"},q],{folder:"小說/測試"});
 ok("relative index sorted numerically",ix.markdown.indexOf("第2章")<ix.markdown.indexOf("第10章")&&ix.entries===2);
 return out;
}
if(typeof module!=='undefined'&&module.exports){module.exports.createV6GithubReading=createV6GithubReading;module.exports.testV6GithubReading=testV6GithubReading;}

function createV6GithubReadingPublisher(R){
 const out=(status,extra={})=>({status,authority:"DERIVED_ONLY",overall:"PARTIAL",renderVerified:false,...extra}),h40=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x),h64=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
 function renderPin(env,p){return env.digestBytes(env.encode(env.canonical(["V6_GITHUB_READING_RENDER_PIN_V1",R.REV,p.sourcePath,p.kind,p.roles||[]])));}
 function descriptor(env,part){const bytes=env.encode(part.markdown),sha256=env.digestBytes(bytes),blob=env.writer.gitBlob(bytes);if(!h64(sha256)||!h40(blob)||bytes.length<1||bytes.length>R.MAX)throw Error("V6_GIT_READING_DIGEST");return {path:part.path,bytes,sha256,blob};}
 function matches(actual,d){return !!(actual&&actual.path===d.path&&actual.blob===d.blob&&(typeof actual.bytes==="number"?actual.bytes===d.bytes.length:actual.bytes.length===d.bytes.length)&&(!actual.sha256||actual.sha256===d.sha256));}
 function publish(env,head,d,meta,old,current,allowUpdate){
  const j=env.journal,w=env.writer,same=(x,y)=>env.canonical(x)===env.canonical(y),path=d.path,prior=w.readAt(head,path);
  function verified(actual,intent){return matches(actual,d)&&actual.sha256===d.sha256&&h40(actual.commit)&&j.saveGitReading({...intent,phase:"VERIFIED",commit:actual.commit},intent)===true;}
  if(old&&old.phase==="PENDING"){
   if(old.sourcePath!==meta.sourcePath||old.sourceBlob!==meta.sourceBlob||old.desiredBlob!==d.blob||old.sha256!==d.sha256||old.bytes!==d.bytes.length)return out("GIT_READING_PENDING_OTHER_VERSION",{path});
   if(matches(prior,d)&&current())return verified(prior,old)?out("GIT_READING_RECOVERED",{path,blob:d.blob}):out("GIT_READING_READBACK_REVIEW",{path});
   // Only the original unchanged CAS head and exact prior state permit
   // retrying an intent whose write never took effect. Never rebase it.
   if(head!==old.expectedHead||!current()||(old.previousBlob===null?prior!==null||w.pathHasHistory(path):!prior||prior.blob!==old.previousBlob||!allowUpdate||meta.volume))return out("GIT_READING_PENDING_REVIEW",{path});
   const guard=()=>same(j.getGitReading(path),old)&&w.head()===head&&current();
   if(!guard())return out("GIT_READING_PENDING_REVIEW",{path});
   const req={path,expectedHead:head,sha256:d.sha256,bytes:d.bytes,mime:"text/markdown"},actual=prior?w.updateOnly({...req,expectedBlob:prior.blob},guard):w.createOnly({...req,expectedAbsent:true},guard);
   if(!verified(actual,old))return out("GIT_READING_READBACK_REVIEW",{path});
   return out(current()?"GIT_READING_BYTES_VERIFIED":"GIT_READING_HISTORICAL_ONLY",{path,blob:d.blob});
  }
  if(old&&(old.phase!=="VERIFIED"||old.kind!==meta.kind||old.sourcePath!==meta.sourcePath||!prior||prior.blob!==old.desiredBlob||prior.sha256!==old.sha256))return out("GIT_READING_HUMAN_EDIT_OR_MISSING",{path});
  if(old&&prior.blob===d.blob)return current()?out("GIT_READING_CURRENT",{path,blob:d.blob}):out("GIT_READING_SOURCE_CHANGED",{path});
  if(!old&&(prior||w.pathHasHistory(path)))return out("GIT_READING_UNMANAGED_PATH",{path});
  if(old&&(!allowUpdate||meta.volume))return out("GIT_READING_UPDATE_REVIEW",{path});
  const intent={kind:meta.kind,authority:"DERIVED_ONLY",phase:"PENDING",sourcePath:meta.sourcePath,path,sourceBlob:meta.sourceBlob,desiredBlob:d.blob,sha256:d.sha256,bytes:d.bytes.length,expectedHead:head,previousBlob:prior?prior.blob:null,...(meta.volume?{volume:meta.volume}:{}),...(meta.volumeRefs?.length?{volumeRefs:meta.volumeRefs}:{}),...(meta.renderPin?{renderPin:meta.renderPin}:{})};
  if(w.head()!==head||!current())return out("GIT_READING_SOURCE_CHANGED",{path});
  j.saveGitReading(intent,old);
  const guard=()=>same(j.getGitReading(path),intent)&&w.head()===head&&current();
  if(!guard())return out("GIT_READING_PENDING_REVIEW",{path});
  const req={path,expectedHead:head,sha256:d.sha256,bytes:d.bytes,mime:"text/markdown"},actual=prior?w.updateOnly({...req,expectedBlob:prior.blob},guard):w.createOnly({...req,expectedAbsent:true},guard);
  if(!verified(actual,intent))return out("GIT_READING_READBACK_REVIEW",{path});
  return out(current()?"GIT_READING_BYTES_VERIFIED":"GIT_READING_HISTORICAL_ONLY",{path,blob:d.blob});
 }
 function step(env,sourcePath){
  const path=R.targetPath(sourcePath);if(!path)return out("GIT_READING_PATH_REVIEW");if(path===sourcePath)return out("GIT_READING_NATIVE_MARKDOWN",{path});
  return env.journal.lock(()=>{
   const j=env.journal,w=env.writer,head=w.head(),same=(x,y)=>env.canonical(x)===env.canonical(y);
   const p=env.profile(sourcePath);
   if(!p||p.repository!=="Secileya/Novel"||p.branch!=="main"||p.sourcePath!==sourcePath||p.path!==path||p.publicDerivativeApproved!==true||p.ownerApproved!==true||!Number.isSafeInteger(p.revision)||p.revision<1||p.sourceAlreadyPublic!==true||p.claimReserved!==true)return out("GIT_READING_POLICY_REQUIRED");
   const pin=renderPin(env,p),oldEntry=j.getGitReading(path);
   // Metadata fast path only for a verified render with the exact source,
   // rendering contract, stable destination and every immutable volume.
   // No raw source read, output reconstruction, public write or journal write.
   if(typeof w.inspectAt==="function"&&h64(pin)&&oldEntry?.phase==="VERIFIED"&&oldEntry.kind==="GITHUB_READING_STATE"&&oldEntry.sourcePath===sourcePath&&oldEntry.path===path&&oldEntry.renderPin===pin&&h40(oldEntry.sourceBlob)&&h40(oldEntry.desiredBlob)&&h64(oldEntry.sha256)&&Number.isSafeInteger(oldEntry.bytes)&&oldEntry.bytes>0){
    const src=w.inspectAt(head,sourcePath),exact=(x,p,b,n)=>x?.commit===head&&x.path===p&&x.mode==="100644"&&x.blob===b&&x.bytes===n;
    if(src?.commit===head&&src.path===sourcePath&&src.mode==="100644"&&src.blob===oldEntry.sourceBlob){
     const dst=w.inspectAt(head,path);
     if(!exact(dst,path,oldEntry.desiredBlob,oldEntry.bytes))return out("GIT_READING_HUMAN_EDIT_OR_MISSING",{path});
     const refs=oldEntry.volumeRefs||[],valid=Array.isArray(refs)&&refs.length<=R.MAX_PAGES&&refs.every((v,i)=>v.path===R.volumePath(sourcePath,v.generation,i+1)&&v.generation===refs[0].generation&&h40(v.blob)&&h64(v.sha256)&&Number.isSafeInteger(v.bytes)&&v.bytes>0);
     if(!valid||!refs.every(v=>exact(w.inspectAt(head,v.path),v.path,v.blob,v.bytes)))return out("GIT_READING_VOLUME_REVIEW",{path});
     if(!same(p,env.profile(sourcePath))||w.head()!==head||!same(oldEntry,j.getGitReading(path)))return out("GIT_READING_SOURCE_CHANGED",{path});
     return out("GIT_READING_CURRENT",{path,blob:oldEntry.desiredBlob,volumes:refs.length,metadataOnly:true});
    }
   }
   const source=w.readAt(head,sourcePath);
   if(!source||source.path!==sourcePath||source.commit!==head||!h40(source.blob)||!h64(source.sha256)||!source.bytes)return out("GIT_READING_SOURCE_MISSING");
   const raw=env.decode(source.bytes);if(typeof raw!=="string"||env.digestBytes(env.encode(raw))!==source.sha256)return out("GIT_READING_ENCODING_REVIEW");
   const r=R.render(raw,{sourcePath,sourceBlob:source.blob,sourceSha256:source.sha256,kind:p.kind,roles:p.roles||[]}),generation=env.digestBytes(env.encode(env.canonical(["github-reading-pages-v1",R.REV,source.blob,p.kind,p.roles||[]]))),plan=R.paginate(r,generation,env.encode);
   const parts=plan.parts.map(q=>descriptor(env,q)),entry=descriptor(env,plan.entry),meta={kind:"GITHUB_READING_STATE",sourcePath,sourceBlob:source.blob,renderPin:pin};
   const inspect=(h,p)=>typeof w.inspectAt==="function"?w.inspectAt(h,p):w.readAt(h,p);
   const current=()=>{if(!same(p,env.profile(sourcePath)))return false;const h=w.head(),s=inspect(h,sourcePath);return !!(s&&s.blob===source.blob&&s.path===sourcePath&&w.head()===h);};
   const paths=[...parts.map(q=>q.path),path],states=typeof j.getGitReadingMany==="function"?j.getGitReadingMany(paths):paths.map(q=>j.getGitReading(q));
   const old=states[states.length-1],prior=inspect(head,path);
   // Refuse volume publication if stable entry is unmanaged or manually edited.
   if(old&&old.phase==="VERIFIED"&&(!prior||prior.blob!==old.desiredBlob))return out("GIT_READING_HUMAN_EDIT_OR_MISSING",{path});
   if(!old&&(prior||w.pathHasHistory(path)))return out("GIT_READING_UNMANAGED_PATH",{path});
   if(old&&old.phase==="VERIFIED"&&old.desiredBlob!==entry.blob&&p.managedUpdateApproved!==true)return out("GIT_READING_UPDATE_REVIEW",{path});
   if(old&&old.phase==="PENDING"&&(old.sourceBlob!==source.blob||old.desiredBlob!==entry.blob))return out("GIT_READING_PENDING_OTHER_VERSION",{path});
   for(let i=0;i<parts.length;i++){
    const d=parts[i],st=states[i],actual=inspect(head,d.path);
    if(st?.phase==="VERIFIED"){
     if(st.sourcePath!==sourcePath||st.sourceBlob!==source.blob||st.desiredBlob!==d.blob||st.sha256!==d.sha256||st.bytes!==d.bytes.length||!matches(actual,d))return out("GIT_READING_VOLUME_REVIEW",{path,part:i+1});
     continue;
    }
    const v=publish(env,head,d,{...meta,volume:{generation,number:i+1}},st,current,false);
    return ["GIT_READING_BYTES_VERIFIED","GIT_READING_RECOVERED","GIT_READING_CURRENT"].includes(v.status)?out("GIT_READING_VOLUME_PROGRESS",{path,part:i+1,total:parts.length}):v;
   }
   const refs=parts.map(d=>({path:d.path,generation,blob:d.blob,sha256:d.sha256,bytes:d.bytes.length}));
   // Recheck every immutable part at the same current head before switching
   // the stable entry. No incomplete generation is linked.
   const ready=()=>{if(!current())return false;const h=w.head();return parts.every(d=>matches(inspect(h,d.path),d))&&w.head()===h;};
   const result=publish(env,head,entry,{...meta,volumeRefs:refs},old,ready,p.managedUpdateApproved===true);
   if(result.status==="GIT_READING_CURRENT"&&typeof j.attestGitReadingRender==="function"){
    // Historical verified receipts lacking a render pin (or a changed render
    // policy whose bytes are identical) earn the pin only by exact full
    // reproduction and revalidation of the entire generation.
    const verified=j.getGitReading(path),h=w.head(),actual=w.readAt(h,path);
    if(verified?.phase==="VERIFIED"&&verified.sourceBlob===source.blob&&verified.desiredBlob===entry.blob&&verified.sha256===entry.sha256&&verified.bytes===entry.bytes.length&&same(verified.volumeRefs||[],refs)&&matches(actual,entry)&&actual.sha256===entry.sha256&&ready()&&w.head()===h)j.attestGitReadingRender(verified,pin);
   }
   return {...result,outline:plan.outline,volumes:parts.length};
  });
 }
 function indexStep(env,folder){
  const path=R.folderIndexPath(folder);if(!path)return out("GIT_READING_INDEX_PATH_REVIEW");
  return env.journal.lock(()=>{
   const j=env.journal,w=env.writer,p=env.indexProfile(folder);
   if(!p||p.folder!==folder||p.path!==path||p.ownerApproved!==true||p.publicDerivativeApproved!==true||!Array.isArray(p.rules)||p.rules.length>500)return out("GIT_READING_INDEX_POLICY_REQUIRED");
   const head=w.head(),tree=env.treeAt(head),by=new Map();
   if(!tree||tree.truncated!==false||!Array.isArray(tree.tree)||tree.tree.length>100000)throw Error("V6_READING_INDEX_TREE");
   for(const x of tree.tree){if(!x||typeof x.path!=="string"||by.has(x.path))throw Error("V6_READING_INDEX_TREE_ENTRY");by.set(x.path,x);}
   const rules=p.rules.filter(x=>x.publicDerivativeApproved===true),paths=rules.map(x=>x.path),states=j.getGitReadingMany([...paths,path]),old=states.at(-1),entries=[];
   const regular=(e,b)=>e&&e.type==="blob"&&e.mode==="100644"&&e.sha===b;
   for(let i=0;i<rules.length;i++){
    const x=rules[i],st=states[i],src=by.get(x.sourcePath),dst=by.get(x.path);
    if(!st||st.kind!=="GITHUB_READING_STATE"||st.phase!=="VERIFIED"||st.sourcePath!==x.sourcePath||st.renderPin!==renderPin(env,x)||!regular(src,st.sourceBlob)||!regular(dst,st.desiredBlob)||dst.size!==st.bytes)continue;
    if(st.volumeRefs&&!st.volumeRefs.every(v=>regular(by.get(v.path),v.blob)&&by.get(v.path).size===v.bytes))continue;
    const label=x.sourcePath.split("/").pop().replace(/\.txt$/i,"");
    entries.push({sourcePath:x.sourcePath,path:x.path,verified:true,chapter:x.kind==="chapter"?R.chapterNumber(label):null,kind:x.kind,label});
   }
   const plan=R.index(entries,{folder}),d=descriptor(env,plan),meta={kind:"GITHUB_READING_INDEX_STATE",sourcePath:folder,sourceBlob:d.blob};
   const current=()=>env.canonical(p)===env.canonical(env.indexProfile(folder))&&w.head()===head;
   // publish() needs a post-commit current check too; on our own write the
   // source tree is unchanged, so distinguish the exact catalog output.
   const stable=()=>{if(env.canonical(p)!==env.canonical(env.indexProfile(folder)))return false;const h=w.head();if(h===head)return true;const t=env.treeAt(h);if(!t||t.truncated!==false)return false;const m=new Map(t.tree.map(x=>[x.path,x]));return rules.every(x=>env.canonical(by.get(x.sourcePath)||null)===env.canonical(m.get(x.sourcePath)||null)&&env.canonical(by.get(x.path)||null)===env.canonical(m.get(x.path)||null))&&rules.every((x,i)=>!states[i]?.volumeRefs||states[i].volumeRefs.every(v=>env.canonical(by.get(v.path)||null)===env.canonical(m.get(v.path)||null)))&&w.head()===h;};
   if(!current())return out("GIT_READING_INDEX_SOURCE_CHANGED",{path});
   const result=publish(env,head,d,meta,old,stable,p.managedUpdateApproved===true);
   return {...result,index:true,entries:entries.length,approved:rules.length};
  });
 }
 return {step,indexStep};
}

function testV6GithubReadingPublisher(make,reader){
 const R=reader(),E=make(R),out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},hash=(s,n)=>{let h=2166136261;for(const x of JSON.stringify(s))h=Math.imul(h^x.charCodeAt(0),16777619);return (h>>>0).toString(16).padStart(8,"0").repeat(n/8);},sourcePath="小說/測試/對話.txt",path=R.targetPath(sourcePath);
 function fixture(){
  const f={raw:"第36輪\n你\n正文",head:"a".repeat(40),target:null,state:null,writes:0,allowed:true,history:false},encode=s=>Array.from(s).map(c=>c.codePointAt(0)),digestBytes=x=>hash(x,64),blob=x=>hash(x,40),canonical=x=>JSON.stringify(x),profile=()=>({repository:"Secileya/Novel",branch:"main",sourcePath,path,sourceAlreadyPublic:true,claimReserved:true,publicDerivativeApproved:f.allowed,ownerApproved:true,managedUpdateApproved:true,revision:1,kind:"conversation",roles:["你"]});
  const w={head:()=>f.head,readAt:(head,p)=>p===sourcePath?{path:p,commit:head,bytes:encode(f.raw),sha256:digestBytes(encode(f.raw)),blob:blob(encode(f.raw))}:f.target&&{...f.target,commit:head},pathHasHistory:()=>f.history,gitBlob:blob};
  function write(x,g){if(!g())throw Error("guard");f.writes++;f.head=hash(f.writes,40);f.target={path,bytes:x.bytes,sha256:x.sha256,blob:blob(x.bytes)};return {...f.target,commit:f.head};}w.createOnly=write;w.updateOnly=write;
  const journal={lock:fn=>fn(),getGitReading:()=>f.state,saveGitReading:(n,o)=>{if(canonical(o)!==canonical(f.state))throw Error("cas");f.state=n;return true;}};
  f.env={writer:w,journal,profile,canonical,encode,decode:b=>String.fromCodePoint(...b),digestBytes};f.step=()=>E.step(f.env,sourcePath);return f;
 }
 let f=fixture();ok("first published original yields fixed derived path",f.step().status==="GIT_READING_BYTES_VERIFIED"&&f.writes===1);
 ok("unchanged original no repeat write",f.step().status==="GIT_READING_CURRENT"&&f.writes===1);
 f.raw+="\n第37輪\n你\n新增內容";const r=f.step();ok("37th round updates same path and navigation",r.status==="GIT_READING_BYTES_VERIFIED"&&r.path===path&&r.outline.some(x=>x.number===37)&&f.writes===2);
 f.target.blob="b".repeat(40);ok("human edit never overwritten",f.step().status==="GIT_READING_HUMAN_EDIT_OR_MISSING"&&f.writes===2);
 f=fixture();f.history=true;ok("historical path not recreated",f.step().status==="GIT_READING_UNMANAGED_PATH"&&f.writes===0);
 f=fixture();f.allowed=false;ok("no explicit derivative approval no write",f.step().status==="GIT_READING_POLICY_REQUIRED"&&f.writes===0);
 f=fixture();const w=f.env.writer.createOnly;f.env.writer.createOnly=(...a)=>{w(...a);throw Error("lost")};let lost=false;try{f.step()}catch(e){lost=true}ok("lost response recovered from exact pending receipt",lost&&f.step().status==="GIT_READING_RECOVERED"&&f.writes===1);
 return out;
}
if(typeof module!=='undefined'&&module.exports){module.exports.createV6GithubReadingPublisher=createV6GithubReadingPublisher;module.exports.testV6GithubReadingPublisher=testV6GithubReadingPublisher;}

function readV6GithubReadingPolicy(R,snapshot){
 if(!snapshot||typeof snapshot.text!=="string"||!/^[a-f0-9]{64}$/.test(snapshot.digest||""))return null;
 const p=JSON.parse(snapshot.text);
 if(!p||p.schema!==1||p.repository!=="Secileya/Novel"||p.branch!=="main"||p.ownerApproved!==true||!Number.isSafeInteger(p.revision)||p.revision<1||!Array.isArray(p.rules)||p.rules.length>10000)throw Error("V6_GIT_READING_POLICY");
 const seen=new Set();
 for(const r of p.rules){
  if(!r||!R.targetPath(r.sourcePath)||R.targetPath(r.sourcePath)===r.sourcePath||r.path!==R.targetPath(r.sourcePath)||seen.has(r.sourcePath)||!["chapter","conversation","setting","character","research","planning","mixed"].includes(r.kind)||typeof r.publicDerivativeApproved!=="boolean"||typeof r.managedUpdateApproved!=="boolean"||!Array.isArray(r.roles)||r.roles.length>32||new Set(r.roles).size!==r.roles.length||r.roles.some(x=>typeof x!=="string"||!x.trim()||x.length>80||/[\r\n]/.test(x)))throw Error("V6_GIT_READING_POLICY_RULE");
  seen.add(r.sourcePath);
 }
 const indexes=p.indexes===undefined?[]:p.indexes,folders=new Set();
 if(!Array.isArray(indexes)||indexes.length>500)throw Error("V6_GIT_READING_INDEX_POLICY");
 for(const x of indexes){
  if(!x||!R.folderIndexPath(x.folder)||x.path!==R.folderIndexPath(x.folder)||folders.has(x.folder)||typeof x.publicDerivativeApproved!=="boolean"||typeof x.managedUpdateApproved!=="boolean"||p.rules.filter(r=>r.sourcePath.slice(0,r.sourcePath.lastIndexOf("/"))===x.folder).length>500)throw Error("V6_GIT_READING_INDEX_POLICY_RULE");
  folders.add(x.folder);
 }
 const chapterFolders=p.chapterFolders===undefined?[]:p.chapterFolders,chapterSeen=new Set();
 if(!Array.isArray(chapterFolders)||chapterFolders.length>500)throw Error("V6_GIT_READING_CHAPTER_SCOPE");
 for(const x of chapterFolders){
  if(!x||!R.folderIndexPath(x.folder)||chapterSeen.has(x.folder)||x.futureChapterApproved!==true||x.publicDerivativeApproved!==true||typeof x.managedUpdateApproved!=="boolean"||v6ReadingSensitivePath(x.folder))throw Error("V6_GIT_READING_CHAPTER_SCOPE_RULE");
  chapterSeen.add(x.folder);
 }
 return {...p,indexes,chapterFolders,digest:snapshot.digest};
}
function v6ReadingSensitivePath(path){return /(?:secret|credential|token|password|私密|密碼|金鑰|待審|_GitHub版本_[a-f0-9]{40})/i.test(path);}
function v6ReadingRuleForPath(R,p,sourcePath){
 const explicit=p.rules.find(x=>x.sourcePath===sourcePath);
 if(explicit)return explicit; // an explicit deny overrides a folder approval
 const target=R.targetPath(sourcePath),parent=sourcePath.slice(0,sourcePath.lastIndexOf("/")),name=sourcePath.split("/").pop(),scope=p.chapterFolders.find(x=>x.folder===parent);
 if(!scope||!target||target===sourcePath||v6ReadingSensitivePath(sourcePath)||!/^([0-9]{1,7}[_ -].+|第[0-9一二三四五六七八九十百千零]{1,12}章.*)\.txt$/i.test(name))return null;
 return {sourcePath,path:target,kind:"chapter",roles:[],publicDerivativeApproved:true,managedUpdateApproved:scope.managedUpdateApproved};
}
function v6ReadingDiscoveredRules(R,p,tree,folder=null){
 const rules=p.rules.filter(x=>folder===null||x.sourcePath.slice(0,x.sourcePath.lastIndexOf("/"))===folder),scopes=p.chapterFolders.filter(x=>folder===null||x.folder===folder);
 if(!scopes.length)return rules;
 if(!tree||tree.truncated!==false||!Array.isArray(tree.tree)||tree.tree.length>100000)throw Error("V6_READING_DISCOVERY_TREE");
 const seen=new Set(),known=new Set(rules.map(x=>x.sourcePath)),parents=new Set(scopes.map(x=>x.folder));
 for(const x of tree.tree){
  if(!x||typeof x.path!=="string"||seen.has(x.path))throw Error("V6_READING_DISCOVERY_TREE_ENTRY");seen.add(x.path);
  if(x.type!=="blob"||x.mode!=="100644"||!/^[a-f0-9]{40}$/.test(x.sha||"")||!Number.isSafeInteger(x.size)||x.size<0||x.size>20*1024*1024||known.has(x.path)||!parents.has(x.path.slice(0,x.path.lastIndexOf("/"))))continue;
  const r=v6ReadingRuleForPath(R,p,x.path);if(r){rules.push(r);known.add(x.path);}
  if(rules.length>(folder===null?10000:500))throw Error("V6_READING_DISCOVERY_LIMIT");
 }
 return rules.sort((a,b)=>a.sourcePath<b.sourcePath?-1:a.sourcePath>b.sourcePath?1:0);
}
function readV6GithubReadingProfile(R,snapshot,sourcePath){
 const p=readV6GithubReadingPolicy(R,snapshot),dest=R.targetPath(sourcePath);
 if(!p)return null;
 if(!dest||dest===sourcePath)throw Error("V6_GIT_READING_POLICY");
 const r=v6ReadingRuleForPath(R,p,sourcePath);
 if(!r||r.publicDerivativeApproved!==true)return null;
 return {repository:p.repository,branch:p.branch,sourcePath,path:dest,kind:r.kind,roles:r.roles,revision:p.revision,policyDigest:p.digest,ownerApproved:true,sourceAlreadyPublic:true,claimReserved:true,publicDerivativeApproved:true,managedUpdateApproved:r.managedUpdateApproved};
}
function readV6GithubReadingIndexProfile(R,snapshot,folder,tree=null){
 const p=readV6GithubReadingPolicy(R,snapshot);if(!p)return null;
 const r=p.indexes.find(x=>x.folder===folder);
 if(!r||r.publicDerivativeApproved!==true)return null;
 return {folder,path:r.path,repository:p.repository,branch:p.branch,ownerApproved:true,publicDerivativeApproved:true,managedUpdateApproved:r.managedUpdateApproved,revision:p.revision,policyDigest:p.digest,rules:v6ReadingDiscoveredRules(R,p,tree,folder)};
}
function v6AutomaticReadingJobs(R,snapshot,tree=null){
 const p=readV6GithubReadingPolicy(R,snapshot);if(!p)throw Error("V6_GIT_READING_POLICY_REQUIRED");
 return [...v6ReadingDiscoveredRules(R,p,tree).filter(x=>x.publicDerivativeApproved===true).map(x=>({lane:"GITHUB_READING",sourcePath:x.sourcePath})),...p.indexes.filter(x=>x.publicDerivativeApproved===true).map(x=>({lane:"GITHUB_READING",indexFolder:x.folder}))];
}

function novelV6ReadingSnapshot_(held){
 const props=PropertiesService.getScriptProperties();
 const digest=bytes=>Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,bytes).map(x=>((x+256)%256).toString(16).padStart(2,"0")).join("");
 const encode=s=>Utilities.newBlob(s,"text/plain").getBytes(),decode=bytes=>Utilities.newBlob(bytes).getDataAsString("UTF-8");
 
  const key="NOVEL_V6_GITHUB_READING_BINDING",raw=props.getProperty(key),b=JSON.parse(raw||"null");
  if(!b||b.writerId!==ScriptApp.getScriptId()||b.bytes>1024*1024||!held())return null;
  const snap=readV6LegacySnapshot({held,writerId:()=>ScriptApp.getScriptId(),
   meta:k=>{const m=novelV5Call_("drive",()=>Drive.Files.get(k,{fields:"id,name,mimeType,parents,version,size,ownedByMe,shared,trashed,driveId",supportsAllDrives:true}));if(k===b.fileId&&m.name!=="NOVEL_V6_GITHUB_READING.json")throw Error("V6_GIT_READING_POLICY_NAME");return m;},
   ownerOnly:k=>{const p=novelV5Call_("drive",()=>Drive.Permissions.list(k,{fields:"nextPageToken,permissions(type,role)",supportsAllDrives:true}));return !p.nextPageToken&&Array.isArray(p.permissions)&&p.permissions.length===1&&p.permissions[0].type==="user"&&p.permissions[0].role==="owner";},
   read:k=>{const blob=novelV5Call_("blob",()=>DriveApp.getFileById(k).getBlob()),bytes=blob.getBytes();return {text:blob.getDataAsString("UTF-8"),bytes:bytes.length,digest:digest(bytes)};},
   digestText:s=>digest(encode(s))
  },b);
  if(raw!==props.getProperty(key)||!held())return null;
  return snap;
}
function novelV6ReadingTreeAt_(head){
 if(!/^[a-f0-9]{40}$/.test(head||""))throw Error("V6_READING_TREE_HEAD");
 const c=nsGh_("/git/commits/"+head);if(c.sha!==head||!/^[a-f0-9]{40}$/.test(c.tree?.sha||""))throw Error("V6_READING_INDEX_COMMIT");
 const tree=nsGh_("/git/trees/"+c.tree.sha+"?recursive=1");if(tree.sha!==c.tree.sha||tree.truncated!==false||!Array.isArray(tree.tree))throw Error("V6_READING_INDEX_TREE");
 return tree;
}

/* V6 62: independent opt-in, limited to already public Git sources. */
function v6GithubReadingPin62(p){return !!(p&&Object.keys(p).sort().join(",")==="digest,revision"&&/^[a-f0-9]{64}$/.test(p.digest||"")&&Number.isSafeInteger(p.revision)&&p.revision>=1);}
function v6GithubReadingSourceMode62(c){
 const g=c?.bindings?.git;
 return !!(c?.publicWritesEnabled===false&&g?.enabled===false&&g.ownerApproved===false||v6ScopedSourceMode58(c));
}
function v6GithubReadingEnabled62(c){
 const g=c?.bindings?.git;
 return !!(c?.enabled===true&&c.isolated===true&&c.scheduleApproved===true&&v6GithubReadingSourceMode62(c)&&g?.repository==="Secileya/Novel"&&g.branch==="main"&&Number.isSafeInteger(g.maxBytes)&&g.maxBytes>=1&&g.maxBytes<=20*1024*1024&&c.lanes?.includes("GITHUB_READING")&&v6GithubReadingPin62(c.githubReading62));
}
function v6GithubReadingConfig62(c,writer,pin){
 const g=c?.bindings?.git;
 if(!c||c.writerId!==writer||c.enabled!==true||c.isolated!==true||c.scheduleApproved!==true||!v6GithubReadingSourceMode62(c)||c.bootstrapApproved===true||c.nativeSetupApproved===true||c.readingSetupApproved===true||!Number.isSafeInteger(c.revision)||c.revision<1||c.revision>=Number.MAX_SAFE_INTEGER||!Array.isArray(c.lanes)||new Set(c.lanes).size!==c.lanes.length||!c.lanes.includes("DRIVE")||g?.repository!=="Secileya/Novel"||g.branch!=="main"||!Number.isSafeInteger(g.maxBytes)||g.maxBytes<1||g.maxBytes>20*1024*1024)throw Error("V6_GIT_READING_PILOT_CONFIG");
 if((c.lanes.includes("GITHUB_READING")||c.githubReading62)&&!v6GithubReadingEnabled62(c))throw Error("V6_GIT_READING_PILOT_FOREIGN");
 if(pin===null){if(!c.githubReading62)return c;const n={...c,revision:c.revision+1,lanes:c.lanes.filter(x=>x!=="GITHUB_READING")};delete n.githubReading62;return n;}
 if(!v6GithubReadingPin62(pin))throw Error("V6_GIT_READING_PILOT_PIN");
 const old=c.githubReading62;
 if(old&&(old.revision>pin.revision||old.revision===pin.revision&&old.digest!==pin.digest))throw Error("V6_GIT_READING_PILOT_ROLLBACK");
 if(old?.digest===pin.digest&&old.revision===pin.revision)return c;
 return {...c,revision:c.revision+1,githubReading62:{...pin},lanes:old?c.lanes:[...c.lanes,"GITHUB_READING"]};
}
function v6GithubReadingPilotPolicy62(R,snap,pin=null){
 const p=readV6GithubReadingPolicy(R,snap);
 if(!p||p.rules.some(r=>r.publicDerivativeApproved&&v6ReadingSensitivePath(r.sourcePath))||p.indexes.some(r=>r.publicDerivativeApproved&&v6ReadingSensitivePath(r.folder)))throw Error("V6_GIT_READING_PILOT_POLICY");
 if(pin&&(!v6GithubReadingPin62(pin)||p.revision!==pin.revision||p.digest!==pin.digest))throw Error("V6_GIT_READING_PILOT_POLICY_CHANGED");
 return p;
}
function v6GithubReadingPilotJobs62(R,snap,pin,tree,maxBytes){
 v6GithubReadingPilotPolicy62(R,snap,pin);
 if(!tree||tree.truncated!==false||!Array.isArray(tree.tree)||tree.tree.length>100000||!Number.isSafeInteger(maxBytes)||maxBytes<1||maxBytes>20*1024*1024)throw Error("V6_GIT_READING_PILOT_TREE");
 const by=new Map();for(const e of tree.tree){if(!e||typeof e.path!=="string"||by.has(e.path))throw Error("V6_GIT_READING_PILOT_TREE");by.set(e.path,e);}
 return v6AutomaticReadingJobs(R,snap,tree).filter(j=>{
  if(j.indexFolder!==undefined)return by.get(j.indexFolder)?.type==="tree";
  const e=by.get(j.sourcePath);return e?.type==="blob"&&e.mode==="100644"&&/^[a-f0-9]{40}$/.test(e.sha||"")&&Number.isSafeInteger(e.size)&&e.size>=0&&e.size<=maxBytes;
 });
}
function v6GithubReadingScopedWriter62(R,w,job){
 const target=job.sourcePath?R.targetPath(job.sourcePath):R.folderIndexPath(job.indexFolder);
 if(!target||target===job.sourcePath)throw Error("V6_GIT_READING_PILOT_TARGET");
 const allowed=(p,method)=>{
  if(p===target)return true;
  if(!job.sourcePath||typeof p!=="string"||method!=="createOnly")return false;
  const m=/\.vol-([a-f0-9]{64})-([0-9]{3})\.md$/.exec(p);
  return !!m&&R.volumePath(job.sourcePath,m[1],Number(m[2]))===p;
 };
 const wrap=(method,x,g)=>{if(!x||x.mime!=="text/markdown"||!allowed(x.path,method))throw Error("V6_GIT_READING_PILOT_WRITE_PATH");return w[method](x,g);};
 return {...w,createOnly:(x,g)=>wrap("createOnly",x,g),updateOnly:(x,g)=>wrap("updateOnly",x,g)};
}
function v6GithubReadingRepoPublic62(){const r=nsGh_("");return r?.full_name==="Secileya/Novel"&&r.private===false&&r.visibility==="public";}
function novelV6GithubReadingLane62_(cfg,budget,atomic,journal){
 const props=PropertiesService.getScriptProperties(),S=NovelV5Store,R=createV6GithubReading(),key="NOVEL_V6_RUNTIME_CONFIG",bk="NOVEL_V6_GITHUB_READING_BINDING",pin=cfg.githubReading62,raw=props.getProperty(key),binding=props.getProperty(bk);
 const current=()=>v6GithubReadingEnabled62(cfg)&&props.getProperty(key)===raw&&S.canonical(JSON.parse(raw||"null"))===S.canonical(cfg)&&props.getProperty(bk)===binding;
 const job=atomic(()=>{
  if(!current()||!v6GithubReadingRepoPublic62())return null;
  const snap=novelV6ReadingSnapshot_(()=>true),h=nsGh_("/git/ref/heads/main").object.sha,t=novelV6ReadingTreeAt_(h),jobs=v6GithubReadingPilotJobs62(R,snap,pin,t,cfg.bindings.git.maxBytes);
  if(nsGh_("/git/ref/heads/main").object.sha!==h||!current())return null;
  const ck="NOVEL_V6_GITHUB_READING_CURSOR62",p=v6RuntimeSelectJob(jobs,JSON.parse(props.getProperty(ck)||"null"),pin.digest);
  if(!p)return null;
  const s=JSON.stringify({digest:pin.digest,lastKey:p.lastKey});props.setProperty(ck,s);if(props.getProperty(ck)!==s)throw Error("V6_GIT_READING_CURSOR");return p.job;
 });
 if(!job)return {status:"NO_REVIEWED_GIT_READING_JOBS",overall:"PARTIAL"};
 const b=cfg.bindings,git={...b.git,enabled:true,ownerApproved:true};
 const r=novelV6GithubReadingFromGas_({...b,git},journal,budget,()=>props.getProperty("NOVEL_V6_GITHUB_TOKEN"),job,held=>held()&&current(),pin);
 return {status:r.status,overall:"PARTIAL",renderVerified:false};
}
function testV6GithubReadingPilot62(S){
 const out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},fail=f=>{try{f();return false}catch(e){return true}},R=createV6GithubReading(),H="a".repeat(64),pin={revision:1,digest:H},base={writerId:"writer",revision:2,enabled:true,isolated:true,scheduleApproved:true,publicWritesEnabled:false,lanes:["INVENTORY","DRIVE","REVERSE_MATCH"],reverseMatchApproved:true,bindings:{git:{repository:"Secileya/Novel",branch:"main",enabled:false,ownerApproved:false,maxBytes:1024}}},cfg=v6GithubReadingConfig62(base,"writer",pin);
 ok("derivative pilot keeps source writer disabled and reverse diagnostic",v6GithubReadingEnabled62(cfg)&&cfg.bindings===base.bindings&&!cfg.publicWritesEnabled&&cfg.lanes.includes("REVERSE_MATCH"));
 ok("repeat exact pin idempotent",v6GithubReadingConfig62(cfg,"writer",pin)===cfg);
 ok("disable only own lane",S.canonical(v6GithubReadingConfig62(cfg,"writer",null).lanes)===S.canonical(base.lanes));
 ok("foreign lane, mixed writer, wrong account and invalid pin rejected",fail(()=>v6GithubReadingConfig62({...base,publicWritesEnabled:true},"writer",pin))&&fail(()=>v6GithubReadingConfig62({...base,lanes:[...base.lanes,"GITHUB_READING"]},"writer",pin))&&fail(()=>v6GithubReadingConfig62(base,"other",pin))&&fail(()=>v6GithubReadingConfig62(base,"writer",{})));
 ok("policy rollback and same revision mutation blocked",fail(()=>v6GithubReadingConfig62(cfg,"writer",{revision:1,digest:"b".repeat(64)}))&&fail(()=>v6GithubReadingConfig62(v6GithubReadingConfig62(cfg,"writer",{revision:2,digest:"b".repeat(64)}),"writer",pin)));
 const both=v6ScopedPublicationConfig58(cfg,"writer",true),rawFirst=v6ScopedPublicationConfig58(base,"writer",true),both2=v6GithubReadingConfig62(rawFirst,"writer",pin);
 ok("independently approved source and derivative pilots can coexist in either activation order",v6ScopedSourceMode58(both)&&v6GithubReadingEnabled62(both)&&v6RuntimeConfigValid67(both,"writer")&&v6RuntimeConfigValid67(both2,"writer")&&v6GithubReadingEnabled62(both2)&&!both.lanes.includes("REVERSE_MATCH"));
 const onlyReading=v6ScopedPublicationConfig58(both,"writer",false),onlyRaw=v6GithubReadingConfig62(both,"writer",null);
 ok("disabling one pilot preserves other independent authority",v6GithubReadingEnabled62(onlyReading)&&!onlyReading.publicWritesEnabled&&onlyReading.lanes.includes("REVERSE_MATCH")&&v6ScopedSourceMode58(onlyRaw)&&!onlyRaw.githubReading62&&!onlyRaw.lanes.includes("GITHUB_READING"));
 ok("mixed writer without scoped opt-in or derivative pin rejected",!v6RuntimeConfigValid67({...both,scopedPublication58:false},"writer")&&!v6RuntimeConfigValid67({...both,githubReading62:undefined},"writer")&&fail(()=>v6GithubReadingConfig62({...rawFirst,scopedPublication58:false},"writer",pin)));
 const folder="小說/作品",a=folder+"/121_章.txt",b=folder+"/122_章.txt",fresh=folder+"/123_章.txt",secret=folder+"/私密.txt",rule=(sourcePath,approved=true)=>({sourcePath,path:R.targetPath(sourcePath),kind:"chapter",roles:[],publicDerivativeApproved:approved,managedUpdateApproved:true}),policy={schema:1,repository:"Secileya/Novel",branch:"main",ownerApproved:true,revision:1,rules:[rule(a),rule(folder+"/缺.txt"),rule(b,false)],chapterFolders:[{folder,futureChapterApproved:true,publicDerivativeApproved:true,managedUpdateApproved:true}],indexes:[{folder,path:R.folderIndexPath(folder),publicDerivativeApproved:true,managedUpdateApproved:true}]},snap=(p=policy)=>({text:JSON.stringify(p),digest:H}),entry=(path,mode="100644")=>({path,type:"blob",mode,sha:"a".repeat(40),size:10}),tree={truncated:false,tree:[{path:folder,type:"tree"},entry(a),entry(b),entry(fresh),entry(folder+"/124_連結.txt","120000"),entry(secret)]};
 const jobs=v6GithubReadingPilotJobs62(R,snap(),pin,tree,1024);
 ok("approved existing and future public files only, index independent",jobs.length===3&&jobs.some(j=>j.sourcePath===a)&&jobs.some(j=>j.sourcePath===fresh)&&jobs.some(j=>j.indexFolder===folder));
 ok("size bound",v6GithubReadingPilotJobs62(R,snap(),pin,tree,9).length===1);
 ok("changed sealed policy rejected",fail(()=>v6GithubReadingPilotJobs62(R,snap(),{...pin,digest:"b".repeat(64)},tree,1024)));
 ok("sensitive explicit allow denied",fail(()=>v6GithubReadingPilotPolicy62(R,snap({...policy,rules:[rule(secret)]}))));
 ok("truncated and duplicate tree denied",fail(()=>v6GithubReadingPilotJobs62(R,snap(),pin,{...tree,truncated:true},1024))&&fail(()=>v6GithubReadingPilotJobs62(R,snap(),pin,{...tree,tree:[...tree.tree,tree.tree[0]]},1024)));
 let writes=0;const w={createOnly:()=>++writes,updateOnly:()=>++writes},sw=v6GithubReadingScopedWriter62(R,w,{sourcePath:a}),v=R.volumePath(a,H,1),req=path=>({path,mime:"text/markdown"});
 ok("stable derivative and own volume accepted",sw.createOnly(req(R.targetPath(a)))===1&&sw.createOnly(req(v))===2);
 ok("original, other derivative, index, wrong MIME, volume update denied",[a,R.targetPath(b),R.folderIndexPath(folder)].every(path=>fail(()=>sw.createOnly(req(path))))&&fail(()=>sw.updateOnly(req(v)))&&fail(()=>sw.updateOnly({path:R.targetPath(a),mime:"text/plain"}))&&writes===2);
 ok("index writer exact destination only",v6GithubReadingScopedWriter62(R,w,{indexFolder:folder}).updateOnly(req(R.folderIndexPath(folder)))===3&&fail(()=>v6GithubReadingScopedWriter62(R,w,{indexFolder:folder}).createOnly(req(v))));
 ok("existing runtime scheduler rotates derivative lane without disabling reverse",(()=>{let h=null,seen=[];const c=createV6Runtime({writerId:()=>"writer",now:()=>1,day:()=>"d",uuid:()=>"l",atomic:f=>f(),read:()=>h,write:v=>h=v,run:k=>{seen.push(k);return {status:"DONE"};}});for(let i=0;i<4;i++)c.tick({...cfg,initializeHealth:true});return seen.join(",")==="INVENTORY,DRIVE,REVERSE_MATCH,GITHUB_READING";})());
 return out;
}

function novelV6GithubReadingFromGas_(cfg,journal,budget,token,job,authorized,pilotPin=null,mutationAuthorized=undefined){
 if(!cfg||!cfg.git||!journal||!job||((typeof job.sourcePath==="string")===(typeof job.indexFolder==="string")))throw Error("V6_GIT_READING_CONFIG");
 const held=()=>journal.isHeld()===true&&(typeof authorized!=="function"||authorized(journal.isHeld)===true),R=createV6GithubReading(),digest=bytes=>Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,bytes).map(x=>((x+256)%256).toString(16).padStart(2,"0")).join(""),encode=s=>Utilities.newBlob(s,"text/plain").getBytes(),decode=bytes=>Utilities.newBlob(bytes).getDataAsString("UTF-8");
 const snapshot=()=>{
  if(!held())return null;
  const s=novelV6ReadingSnapshot_(held);
  if(pilotPin){v6GithubReadingPilotPolicy62(R,s,pilotPin);if(!v6GithubReadingRepoPublic62())return null;}
  return s;
 };
 const profile=sourcePath=>readV6GithubReadingProfile(R,snapshot(),sourcePath);
 const baseWriter=novelV6GitWriterFromGas_(cfg.git,held,budget,token,novelV6PinnedGitFromV3_(cfg.git.maxBytes,budget),mutationAuthorized===undefined?undefined:(request,mode)=>held()&&mutationAuthorized(journal.isHeld,request,mode)===true&&!!snapshot()),writer=pilotPin?v6GithubReadingScopedWriter62(R,baseWriter,job):baseWriter;
 const trees=new Map(),treeAt=head=>{if(trees.has(head))return trees.get(head);const t=novelV6ReadingTreeAt_(head);if(trees.size<4)trees.set(head,t);return t;};
 const indexProfile=folder=>{
  const snap=snapshot(),p=readV6GithubReadingPolicy(R,snap);if(!p)return null;
  if(!p.chapterFolders.some(x=>x.folder===folder))return readV6GithubReadingIndexProfile(R,snap,folder);
  const h=writer.head(),t=treeAt(h),r=readV6GithubReadingIndexProfile(R,snap,folder,t);
  return writer.head()===h?r:null;
 };
 const env={journal,writer,profile,indexProfile,treeAt,canonical:NovelV5Store.canonical,encode,decode,digestBytes:digest},publisher=createV6GithubReadingPublisher(R);
 return job.indexFolder!==undefined?publisher.indexStep(env,job.indexFolder):publisher.step(env,job.sourcePath);
}


/* Separate derivative-only authorization. Never changes the source writer
 * config, never reads a private Drive source or author intent. */
function v6WorkspacePreactivationReadingConfig(cfg,runtime){
 return !!(cfg&&runtime?.mode==="UNIFIED_WORKSPACE_PREACTIVATION_READING_V1"&&cfg.writerId===runtime.writerId&&cfg.isolated===true&&cfg.enabled===false&&cfg.scheduleApproved===false&&cfg.publicWritesEnabled===false&&(cfg.workspaceUnifiedMode===undefined||cfg.workspaceUnifiedMode==="UNIFIED_WORKSPACE_V1")&&cfg.bindings?.git?.enabled===false&&cfg.bindings.git.ownerApproved===false&&cfg.privateDiscovery02===undefined&&cfg.scopedPublication58!==true&&runtime.current()===true);
}
function v6WorkspaceGithubReadingGrantValid(S,digest,cfg,runtime,g){
 const pre=runtime?.mode==="UNIFIED_WORKSPACE_PREACTIVATION_READING_V1";
 if(!g||!runtime||!cfg||!(pre?v6WorkspacePreactivationReadingConfig(cfg,runtime):runtime.mode==="UNIFIED_WORKSPACE_V1"&&v6WorkspaceContextMode(cfg,runtime.writerId,runtime))||typeof runtime.releaseForReading!=="function")return false;
 const {seal,...body}=g,git=cfg.bindings?.git,p=cfg.bindings?.placement;
 return Object.keys(body).sort().join(",")==="binding,mode,ownerApproved,policyPin,readingPin,repository,rootId,schema,writerId"&&
  g.schema===1&&g.mode===(pre?"WORKSPACE_GITHUB_PREACTIVATION_DERIVED_ONLY_V1":"WORKSPACE_GITHUB_DERIVED_ONLY_V1")&&g.ownerApproved===true&&g.repository==="Secileya/Novel"&&
  g.writerId===runtime.writerId&&g.binding===runtime.binding&&g.policyPin===runtime.policyPin&&g.rootId===runtime.workspaceRoot?.writeRootId&&
  [g.binding,g.policyPin,seal].every(v=>typeof v==="string"&&/^[a-f0-9]{64}$/.test(v))&&
  git?.repository===g.repository&&git.branch==="main"&&git.enabled===false&&git.ownerApproved===false&&Number.isSafeInteger(git.maxBytes)&&git.maxBytes>=1&&git.maxBytes<=20*1024*1024&&
  p?.writerId===g.writerId&&p.allowInitialize!==true&&p.rootId===runtime.workspaceRoot.myDriveId&&
  typeof p.journalFolderId==="string"&&p.journalFolderId!==p.rootId&&p.journalFolderId!==p.mirrorId&&
  ![runtime.workspaceRoot.workspaceId,runtime.workspaceRoot.writeRootId,cfg.bindings?.transfer?.folderId,cfg.bindings?.transfer?.journalFolderId].includes(p.journalFolderId)&&
  v6GithubReadingPin62(g.readingPin)&&seal===digest(S.canonical(body));
}
function novelV6WorkspaceGithubReadingLane_(cfg,budget,runtime,atomic){
 const S=NovelV5Store,p=PropertiesService.getScriptProperties(),R=createV6GithubReading(),pre=runtime.mode==="UNIFIED_WORKSPACE_PREACTIVATION_READING_V1",key=pre?"NOVEL_V6_WORKSPACE_W6_GITHUB_READING_GRANT":"NOVEL_V6_WORKSPACE_GITHUB_READING_GRANT",bk="NOVEL_V6_GITHUB_READING_BINDING",tk="NOVEL_V6_GITHUB_TOKEN",raw=p.getProperty(key),binding=p.getProperty(bk),token=p.getProperty(tk),config=p.getProperty("NOVEL_V6_RUNTIME_CONFIG"),g=JSON.parse(raw||"null"),out=status=>({status,overall:"PARTIAL",authority:"DERIVED_ONLY",renderVerified:false,sourceWrites:0});
 const digest=s=>Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,s,Utilities.Charset.UTF_8).map(x=>(x&255).toString(16).padStart(2,"0")).join("");
 const current=()=>!!binding&&!!token&&p.getProperty(key)===raw&&p.getProperty(bk)===binding&&p.getProperty(tk)===token&&p.getProperty("NOVEL_V6_RUNTIME_CONFIG")===config&&S.canonical(JSON.parse(config||"null"))===S.canonical(cfg)&&v6WorkspaceGithubReadingGrantValid(S,digest,cfg,runtime,g);
 if(!current())return out("WORKSPACE_DERIVED_GRANT_REQUIRED");
 const b=cfg.bindings,pin=g.readingPin,job=atomic(()=>{
  if(!current()||!v6GithubReadingRepoPublic62())return null;
  const snap=novelV6ReadingSnapshot_(()=>current()),h=nsGh_("/git/ref/heads/main").object.sha,t=novelV6ReadingTreeAt_(h),jobs=v6GithubReadingPilotJobs62(R,snap,pin,t,b.git.maxBytes);
  if(!current()||nsGh_("/git/ref/heads/main").object.sha!==h)return null;
  const ck=pre?"NOVEL_V6_WORKSPACE_W6_GITHUB_READING_CURSOR":"NOVEL_V6_WORKSPACE_GITHUB_READING_CURSOR",sel=v6RuntimeSelectJob(jobs,JSON.parse(p.getProperty(ck)||"null"),g.seal);
  if(!sel)return null;
  const s=JSON.stringify({digest:g.seal,lastKey:sel.lastKey});p.setProperty(ck,s);
  if(p.getProperty(ck)!==s||!current())throw Error("WORKSPACE_DERIVED_CURSOR_CHANGED");
  return sel.job;
 });
 if(!job)return out("NO_REVIEWED_GIT_READING_JOBS");
 const journal=buildV6PlacementJournal(S,novelV5PrivateIO_(b.placement.journalFolderId,runtime.writerId),{...b.placement,allowInitialize:false}),git={...b.git,enabled:true,ownerApproved:true};
 const r=novelV6GithubReadingFromGas_({...b,git},journal,budget,()=>current()?token:null,job,held=>held()&&current(),pin,(held,req,mode)=>current()&&runtime.releaseForReading(held,req,g,job,mode)===true&&current());
 return out(r.status);
}

/* Independently compare the actual pinned migration tree with current main.
 * During W6 only explicitly approved derivative files may be added or
 * updated. No removal, author edit, other project change or volume rewrite.
 * A complete tree is mandatory; directory object changes alone are normal. */
function v6WorkspaceReadingTreeBaseline(S,R,snap,pin,before,after){
 const C=S.canonical,p=v6GithubReadingPilotPolicy62(R,snap,pin),map=t=>{
  if(!t||t.truncated!==false||!Array.isArray(t.tree)||t.tree.length>100000)throw Error("WORKSPACE_W6_TREE");
  const seen=new Set(),m=new Map();
  for(const x of t.tree){
   if(!x||typeof x.path!=="string"||!x.path||seen.has(x.path)||!/^[a-f0-9]{40}$/.test(x.sha||"")||!["tree","blob","commit"].includes(x.type))throw Error("WORKSPACE_W6_TREE_ENTRY");
   seen.add(x.path);
   if(x.type==="tree"){if(x.mode!=="040000")throw Error("WORKSPACE_W6_TREE_MODE");continue;}
   if(x.type==="blob"&&(!Number.isSafeInteger(x.size)||x.size<0||!["100644","100755","120000"].includes(x.mode))||x.type==="commit"&&x.mode!=="160000")throw Error("WORKSPACE_W6_TREE_MODE");
   m.set(x.path,[x.type,x.mode,x.sha,x.size??null]);
  }return m;
 },old=map(before),current=map(after),rules=v6ReadingDiscoveredRules(R,p,before).filter(x=>x.publicDerivativeApproved===true),targets=new Map(rules.filter(x=>old.get(x.sourcePath)?.[0]==="blob"&&old.get(x.sourcePath)?.[1]==="100644").map(x=>[x.path,x]));
 const indexes=new Map(p.indexes.filter(x=>x.publicDerivativeApproved===true&&before.tree.some(z=>z.path===x.folder&&z.type==="tree")).map(x=>[x.path,x]));
 for(const [path,value] of old)if(!current.has(path))return false;
 for(const [path,value] of current){
  const prior=old.get(path);if(prior&&C(prior)===C(value))continue;
  if(value[0]!=="blob"||value[1]!=="100644"||prior&&(prior[0]!=="blob"||prior[1]!=="100644"))return false;
  const rule=targets.get(path)||indexes.get(path);
  if(rule){if(prior&&rule.managedUpdateApproved!==true)return false;continue;}
  const m=/\.vol-([a-f0-9]{64})-([0-9]{3})\.md$/.exec(path);
  if(prior||!m)return false;
  const stable=path.slice(0,m.index)+".md",source=targets.get(stable);
  if(!source||R.volumePath(source.sourcePath,m[1],Number(m[2]))!==path)return false;
 }
 return true;
}
function testV6WorkspaceReadingTreeBaseline(S){
 const R=createV6GithubReading(),H="a".repeat(64),G="b".repeat(40),J="c".repeat(40),P="小說/Test",src=P+"/1_a.txt",target=R.targetPath(src),volume=R.volumePath(src,H,1),idx=R.folderIndexPath(P),pin={digest:H,revision:1},policy={schema:1,repository:"Secileya/Novel",branch:"main",ownerApproved:true,revision:1,rules:[{sourcePath:src,path:target,kind:"chapter",roles:[],publicDerivativeApproved:true,managedUpdateApproved:true}],indexes:[{folder:P,path:idx,publicDerivativeApproved:true,managedUpdateApproved:true}]},snap={text:JSON.stringify(policy),digest:H},blob=(path,sha=G,mode="100644")=>({path,type:"blob",mode,sha,size:10}),tree=rows=>({truncated:false,tree:[{path:P,type:"tree",mode:"040000",sha:G},...rows]}),base=[blob(src),blob("README.md")],test=(rows,prior=base,s=snap)=>v6WorkspaceReadingTreeBaseline(S,R,s,pin,tree(prior),tree(rows)),out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},fails=f=>{try{f();return false}catch(_){return true}};
 ok("same tree and independently approved derivatives allowed",test(base)&&test([...base,blob(target,J),blob(volume,J),blob(idx,J)]));
 ok("original and unrelated repository changes blocked",!test([blob(src,J),base[1]])&&!test([base[0],blob("README.md",J)]));
 ok("deletion including derivative blocked",!test([base[0]])&&!test(base,[...base,blob(target)]));
 ok("unapproved derivative and volume path denied",!test([...base,blob(P+"/衍生閱讀/other.txt.md")])&&!test([...base,blob(R.volumePath(P+"/2_b.txt",H,1))]));
 ok("volume is immutable while approved stable derivative can change",test([...base,blob(target,J)],[...base,blob(target)])&&!test([...base,blob(volume,J)],[...base,blob(volume)]));
 ok("symlink derivative not accepted",!test([...base,blob(target,J,"120000")]));
 const denied={...snap,text:JSON.stringify({...policy,rules:[{...policy.rules[0],managedUpdateApproved:false}]})};
 ok("explicit deny on managed update preserved",!test([...base,blob(target,J)],[...base,blob(target)],denied));
 ok("incomplete or duplicate tree fails closed",fails(()=>v6WorkspaceReadingTreeBaseline(S,R,snap,pin,{...tree(base),truncated:true},tree(base)))&&fails(()=>test([...base,base[0]])));
 return out;
}

function testV6WorkspaceGithubReadingGrant(S){
 const H="a".repeat(64),B="b".repeat(64),digest=x=>x.includes("WORKSPACE_GITHUB_DERIVED_ONLY_V1")?H:B,out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)};
 let live=true;const root={myDriveId:"root",workspaceId:"workspace",writeRootId:"write"},runtime={mode:"UNIFIED_WORKSPACE_V1",writerId:"writer",binding:H,policyPin:B,workspaceRoot:root,current:()=>live,releaseForReading:()=>true};
 const cfg={writerId:"writer",enabled:true,isolated:true,scheduleApproved:true,workspaceUnifiedMode:"UNIFIED_WORKSPACE_V1",publicWritesEnabled:false,bindings:{git:{repository:"Secileya/Novel",branch:"main",enabled:false,ownerApproved:false,maxBytes:1024},placement:{writerId:"writer",rootId:"root",mirrorId:"mirror",journalFolderId:"journal"},transfer:{folderId:"transfer",journalFolderId:"transferJournal"}}};
 const body={schema:1,mode:"WORKSPACE_GITHUB_DERIVED_ONLY_V1",ownerApproved:true,repository:"Secileya/Novel",writerId:"writer",binding:H,policyPin:B,rootId:"write",readingPin:{revision:1,digest:B}},g={...body,seal:digest(S.canonical(body))},valid=(c=cfg,r=runtime,x=g)=>v6WorkspaceGithubReadingGrantValid(S,digest,c,r,x);
 ok("independent approved derivative grant accepted",valid());
 ok("no grant, revoked owner or source scope rejected",!valid(cfg,runtime,null)&&!valid(cfg,runtime,{...g,ownerApproved:false})&&!valid(cfg,runtime,{...g,mode:"WORKSPACE_AUTHOR_MAIN"}));
 ok("binding, policy, root and seal must match",!valid(cfg,runtime,{...g,binding:B})&&!valid(cfg,runtime,{...g,policyPin:H})&&!valid(cfg,runtime,{...g,rootId:"mirror"})&&!valid(cfg,runtime,{...g,seal:B}));
 ok("no active source writer or branch override",!valid({...cfg,publicWritesEnabled:true})&&!valid({...cfg,bindings:{...cfg.bindings,git:{...cfg.bindings.git,enabled:true}}})&&!valid({...cfg,bindings:{...cfg.bindings,git:{...cfg.bindings.git,branch:"other"}}}));
 ok("separate private journal and no automatic initialization",!valid({...cfg,bindings:{...cfg.bindings,placement:{...cfg.bindings.placement,journalFolderId:"write"}}})&&!valid({...cfg,bindings:{...cfg.bindings,placement:{...cfg.bindings.placement,journalFolderId:"transferJournal"}}})&&!valid({...cfg,bindings:{...cfg.bindings,placement:{...cfg.bindings.placement,allowInitialize:true}}}));
 ok("no ordinary read-only publication or missing mutation verifier",!valid(cfg,{...runtime,mode:"UNIFIED_WORKSPACE_PREACTIVATION_READ_V1"})&&!valid(cfg,{...runtime,releaseForReading:undefined}));
 const pre={...runtime,mode:"UNIFIED_WORKSPACE_PREACTIVATION_READING_V1"},paused={...cfg,enabled:false,scheduleApproved:false},pb={...body,mode:"WORKSPACE_GITHUB_PREACTIVATION_DERIVED_ONLY_V1"},pg={...pb,seal:digest(S.canonical(pb))};
 ok("separately approved W6 paused derivative scope",valid(paused,pre,pg));
 ok("final and W6 grants cannot be exchanged",!valid(paused,pre,g)&&!valid(cfg,runtime,pg)&&!valid(cfg,pre,pg));
 ok("paused derivative scope rejects normal read/author context",!v6WorkspaceContextMode(paused,"writer",pre)&&!valid({...paused,privateDiscovery02:{}},pre,pg));
 ok("policy pin and exact grant shape enforced",!valid(cfg,runtime,{...g,readingPin:{revision:0,digest:B}})&&!valid(cfg,runtime,{...g,unexpected:true}));
 live=false;ok("revoked runtime blocks derivative grant",!valid());
 return out;
}

function testV6GithubReadingPolicy(read,R){
 const path="小說/作品/原稿.txt",r={sourcePath:path,path:R.targetPath(path),kind:"conversation",roles:["你"],publicDerivativeApproved:true,managedUpdateApproved:true},p={schema:1,repository:"Secileya/Novel",branch:"main",ownerApproved:true,revision:1,rules:[r]},snap=x=>({text:JSON.stringify(x),digest:"a".repeat(64)}),out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},fail=f=>{try{f();return false}catch(e){return true}};
 ok("approved exact reserved path profile",read(R,snap(p),path).path===r.path);
 ok("revoked profile holds",read(R,snap({...p,rules:[{...r,publicDerivativeApproved:false}]}),path)===null);
 ok("cannot redirect to Canon or other path",fail(()=>read(R,snap({...p,rules:[{...r,path:"小說/作品/正式.md"}]}),path)));
 ok("duplicate scope rejected",fail(()=>read(R,snap({...p,rules:[r,r]}),path)));
 const folder="小說/作品",ix={folder,path:R.folderIndexPath(folder),publicDerivativeApproved:true,managedUpdateApproved:true},v={...p,indexes:[ix]};
 ok("index approval separate from source derivative",readV6GithubReadingIndexProfile(R,snap(p),folder)===null&&readV6GithubReadingIndexProfile(R,snap(v),folder).rules.length===1);
 ok("index cannot redirect outside reserved derivative path",fail(()=>readV6GithubReadingIndexProfile(R,snap({...p,indexes:[{...ix,path:folder+"/README.md"}]}),folder)));
 ok("automatic jobs exactly reflect reviewed source and folder index",v6AutomaticReadingJobs(R,snap(v)).length===2&&v6AutomaticReadingJobs(R,snap({...v,rules:[{...r,publicDerivativeApproved:false}]})).length===1);
 ok("duplicate index scope rejected",fail(()=>readV6GithubReadingIndexProfile(R,snap({...p,indexes:[ix,ix]}),folder)));
 const approved={...v,chapterFolders:[{folder,futureChapterApproved:true,publicDerivativeApproved:true,managedUpdateApproved:true}]},chapter=folder+"/122_新章.txt",entry=(path,mode="100644")=>({path,type:"blob",mode,sha:"a".repeat(40),size:9}),tree={truncated:false,tree:[entry(chapter),entry(folder+"/123_secret.txt"),entry(folder+"/124_連結.txt","120000"),entry(folder+"/子/125_章.txt"),entry(folder+"/雜記.txt"),entry(folder+"/衍生閱讀/126_章.txt")]};
 ok("reviewed folder discovers new ordinary numbered TXT without per-file approval",v6AutomaticReadingJobs(R,snap(approved),tree).some(j=>j.sourcePath===chapter)&&v6AutomaticReadingJobs(R,snap(approved),tree).length===3);
 ok("new chapter profile derives only from approved direct folder",read(R,snap(approved),chapter).kind==="chapter"&&read(R,snap(approved),folder+"/子/125_章.txt")===null);
 ok("explicit per-file deny takes precedence over continuing chapter approval",read(R,snap({...approved,rules:[...approved.rules,{...r,sourcePath:chapter,path:R.targetPath(chapter),publicDerivativeApproved:false}]}),chapter)===null);
 ok("folder index sees newly discovered chapter and excludes unrelated files",readV6GithubReadingIndexProfile(R,snap(approved),folder,tree).rules.length===2);
 ok("chapter discovery rejects incomplete tree",fail(()=>v6AutomaticReadingJobs(R,snap(approved),{...tree,truncated:true})));
 ok("future chapter approval must be explicit",fail(()=>v6AutomaticReadingJobs(R,snap({...approved,chapterFolders:[{...approved.chapterFolders[0],futureChapterApproved:false}]}),tree)));
 return out;
}

function testV6ReadingPaging(make){
 const R=make(),out=[],ok=(n,x)=>{if(!x)throw Error(n);out.push(n)},encode=s=>({length:Array.from(s).reduce((n,c)=>{const v=c.codePointAt(0);return n+(v<128?1:v<2048?2:v<65536?3:4);},0)}),p={sourcePath:"小說/測試/長篇 #1.txt",sourceBlob:"a".repeat(40),sourceSha256:"b".repeat(64),kind:"chapter",roles:[]},g="c".repeat(64);
 const small=R.paginate(R.render("第一章\n短文。",p),g,encode);ok("small source retains original reading layout",small.parts.length===0&&small.entry.path===R.targetPath(p.sourcePath));
 const raw=Array.from({length:8},(_,i)=>"第"+(i+1)+"章\n"+("小說😀 <script> & * 原稿文字。\n".repeat(6000))).join("\n"),r=R.render(raw,p),page=R.paginate(r,g,encode);
 ok("long Unicode source split by actual UTF8 size",page.parts.length>1&&page.parts.every(x=>encode(x.markdown).length<=R.PAGE)&&encode(page.entry.markdown).length<=R.MAX);
 ok("stable entry and immutable generation paths",page.entry.path===small.entry.path&&page.parts.every((x,i)=>x.path===R.volumePath(p.sourcePath,g,i+1)));
 ok("all chapter anchors appear exactly once",page.outline.length===8&&page.outline.every(x=>page.parts.filter(z=>z.markdown.includes('<a name="'+x.id+'"></a>')).length===1&&page.entry.markdown.includes("#"+x.id)));
 ok("links encode spaces and hashes",page.entry.markdown.includes("%20%231.txt.vol-")&&page.parts[0].markdown.includes("%20%231.txt"));
 ok("navigation and source escaping maintained",page.parts[0].markdown.includes("下一卷")&&page.parts.at(-1).markdown.includes("上一卷")&&!page.parts.some(x=>x.markdown.includes("<script>")));
 const giant=R.paginate(R.render("😀&".repeat(65000),p),g,encode);
 ok("oversized single prose line splits without cutting entities or codepoints",giant.parts.length>1&&giant.parts.every(x=>!/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/.test(x.markdown)&&!x.markdown.includes("&#38  ")));
 ok("different generation leaves old volume paths untouched",R.volumePath(p.sourcePath,"d".repeat(64),1)!==page.parts[0].path);
 ok("derived files cannot become volume sources",R.volumePath(page.parts[0].path,g,1)===null);
 ok("catalog recognizes Chinese and Arabic chapter numbers",R.chapterNumber("第十二章")===12&&R.chapterNumber("002_標題")===2&&R.chapterNumber("資料")===null);
 return out;
}

function testV6PagedReadingPublisher(make,reader,journalFactory,S){
 const R=reader(),E=make(R),out=[],ok=(n,x)=>{if(!x)throw Error(n);out.push(n)},fails=f=>{try{f();return false}catch(e){return true}},folder="小說/測試",sourcePath=folder+"/001_長篇.txt",path=R.targetPath(sourcePath),indexPath=R.folderIndexPath(folder);
 // Test-only hash, not provider/cryptographic evidence.
 const hash=(v,n)=>{let a=2166136261,b=5381;for(const x of v){const c=typeof x==="number"?x:x.charCodeAt(0);a=Math.imul(a^c,16777619);b=Math.imul(b,33)^c;}return ((a>>>0).toString(16).padStart(8,"0")+(b>>>0).toString(16).padStart(8,"0")).repeat(4).slice(0,n);};
 const encode=s=>{const a=[];for(const c of s){const v=c.codePointAt(0);if(v<128)a.push(v);else if(v<2048)a.push(192|(v>>6),128|(v&63));else if(v<65536)a.push(224|(v>>12),128|((v>>6)&63),128|(v&63));else a.push(240|(v>>18),128|((v>>12)&63),128|((v>>6)&63),128|(v&63));}return a;};
 const decode=a=>{let s="";for(let i=0;i<a.length;){const x=a[i++];let v=x;if(x>=240)v=((x&7)<<18)|((a[i++]&63)<<12)|((a[i++]&63)<<6)|(a[i++]&63);else if(x>=224)v=((x&15)<<12)|((a[i++]&63)<<6)|(a[i++]&63);else if(x>=192)v=((x&31)<<6)|(a[i++]&63);s+=String.fromCodePoint(v);}return s;};
 const digestBytes=a=>hash(a,64),blob=a=>hash(a,40),digestText=s=>digestBytes(encode(s)),canonical=S.canonical;
 const large="第1章\n"+"小說正文😀。\n".repeat(29000)+"第2章\n"+"後續正文。\n".repeat(4000);
 function fixture(){
  const f={head:"a".repeat(40),seq:0,files:new Map(),history:new Set(),states:new Map(),heads:new Map(),ids:0,writes:0,approved:true,indexApproved:true,update:true,lose:false,stopBeforeWrite:false,treeTruncated:false,sourceReads:0,roles:[]};
  const binding={writerId:"writer",rootId:"root",mirrorId:"mirror",journalFolderId:"journal",anchor:[{id:"mirror",name:"小說"}],allowInitialize:true};
  const io={digest:digestText,lock:fn=>fn(),head:k=>f.heads.get(k)||null,setHead:(k,v)=>f.heads.set(k,v),put:(scope,v)=>{const k="o"+(++f.ids);f.states.set(k,v);return k;},get:k=>f.states.get(k)};
  const open=()=>journalFactory(S,io,binding);
  const file=(path,raw)=>{const bytes=encode(raw);return {path,bytes,blob:blob(bytes),sha256:digestBytes(bytes)};};
  const advance=()=>{f.head=hash(encode(String(++f.seq)),40);};
  f.edit=(p,raw)=>{f.files.set(p,file(p,raw));f.history.add(p);advance();};f.edit(sourcePath,large);
  const profile=()=>f.approved?{repository:"Secileya/Novel",branch:"main",sourcePath,path,sourceAlreadyPublic:true,claimReserved:true,publicDerivativeApproved:true,ownerApproved:true,managedUpdateApproved:f.update,revision:1,kind:"chapter",roles:f.roles}:null;
  const readAt=(h,p)=>{if(h!==f.head)throw Error("un-pinned test read");if(p===sourcePath)f.sourceReads++;const x=f.files.get(p);return x?{...x,commit:h}:null;};
  const w={head:()=>f.head,readAt,inspectAt:(h,p)=>{if(h!==f.head)throw Error("un-pinned test inspect");const x=f.files.get(p);return x?{path:x.path,blob:x.blob,commit:h,mode:"100644",bytes:x.bytes.length}:null;},pathHasHistory:p=>f.history.has(p),gitBlob:blob};
  function write(x,g,update){
   if(x.expectedHead!==f.head||!g()||(update?f.files.get(x.path)?.blob!==x.expectedBlob:f.files.has(x.path)))throw Error("CAS");
   if(f.stopBeforeWrite){f.stopBeforeWrite=false;throw Error("budget before dispatch");}
   f.writes++;f.files.set(x.path,{path:x.path,bytes:x.bytes,sha256:x.sha256,blob:blob(x.bytes)});f.history.add(x.path);advance();
   if(f.lose){f.lose=false;throw Error("lost response");}
   return readAt(f.head,x.path);
  }
  w.createOnly=(x,g)=>write(x,g,false);w.updateOnly=(x,g)=>write(x,g,true);
  const treeAt=h=>{if(h!==f.head)throw Error("tree race");return {truncated:f.treeTruncated,tree:[...f.files.values()].map(x=>({path:x.path,type:"blob",mode:"100644",sha:x.blob,size:x.bytes.length}))};};
  const indexProfile=()=>f.indexApproved?{folder,path:indexPath,ownerApproved:true,publicDerivativeApproved:true,managedUpdateApproved:true,rules:[{sourcePath,path,kind:"chapter",roles:f.roles,publicDerivativeApproved:f.approved}]}:null;
  const env=()=>({journal:open(),writer:w,profile,indexProfile,treeAt,canonical,encode,decode,digestBytes});
  f.step=()=>E.step(env(),sourcePath);f.index=()=>E.indexStep(env(),folder);f.read=p=>decode(f.files.get(p).bytes);f.volumes=()=>[...f.files.keys()].filter(x=>x.includes(".vol-"));
  f.complete=()=>{let r;for(let i=0;i<20;i++){r=f.step();if(r.status!=="GIT_READING_VOLUME_PROGRESS")return r;}throw Error("too many mock invocations");};
  return f;
 }
 let f=fixture(),first=f.step();ok("one verified volume per invocation; stable entry not yet published",first.status==="GIT_READING_VOLUME_PROGRESS"&&f.writes===1&&!f.files.has(path));
 ok("stable entry only published after all volumes verified",f.complete().status==="GIT_READING_BYTES_VERIFIED"&&f.files.has(path)&&f.volumes().length>=2);
 const old=f.files.get(path).blob,oldVolumes=f.volumes(),oldContents=oldVolumes.map(p=>f.files.get(p).blob),writes=f.writes;
 const sourceReads=f.sourceReads;ok("unchanged generation no raw source download or repeated write",f.step().metadataOnly===true&&f.writes===writes&&f.sourceReads===sourceReads);
 f.edit(sourcePath,large+"\n新增內容。");ok("old stable entry preserved during new generation",f.step().status==="GIT_READING_VOLUME_PROGRESS"&&f.files.get(path).blob===old);
 ok("new generation switches stable entry; older volumes unchanged",f.complete().status==="GIT_READING_BYTES_VERIFIED"&&f.files.get(path).blob!==old&&oldVolumes.every((p,i)=>f.files.get(p).blob===oldContents[i]));
 ok("fixed catalog lists verified current entry",f.index().entries===1&&f.read(indexPath).includes("001"));
 const count=f.writes;ok("unchanged catalog no repeated write",f.index().status==="GIT_READING_CURRENT"&&f.writes===count);
 f.edit(sourcePath,"第1章\n短篇新版");ok("stale source excluded from catalog",f.index().entries===0);
 ok("short replacement updates same stable entry; old volumes preserved",f.complete().status==="GIT_READING_BYTES_VERIFIED"&&f.volumes().length>oldVolumes.length&&!f.read(path).includes("## 分卷"));
 ok("catalog automatically re-adds current verified reading",f.index().entries===1);
 f=fixture();f.lose=true;ok("lost volume response leaves recoverable intent",fails(()=>f.step())&&f.volumes().length===1&&!f.files.has(path));
 ok("recovered volume reuses object without repeat commit",f.step().status==="GIT_READING_VOLUME_PROGRESS"&&f.writes===1);
 f=fixture();f.stopBeforeWrite=true;ok("intent persisted before budget interruption",fails(()=>f.step())&&f.writes===0);
 ok("unchanged CAS head safely resumes undispatched intent",f.step().status==="GIT_READING_VOLUME_PROGRESS"&&f.writes===1);
 f=fixture();f.stopBeforeWrite=true;fails(()=>f.step());f.edit(folder+"/別檔.txt","其他提交");ok("intervening head change never blindly rebases pending write",f.step().status==="GIT_READING_PENDING_REVIEW"&&f.writes===0);
 f=fixture();f.step();const v=f.volumes()[0];f.edit(v,"人工改動");ok("edited immutable volume stops stable switch",f.step().status==="GIT_READING_VOLUME_REVIEW"&&!f.files.has(path));
 f=fixture();f.edit(path,"人工入口");ok("unmanaged stable path blocks all volume writes",f.step().status==="GIT_READING_UNMANAGED_PATH"&&f.writes===0);
 f=fixture();f.step();f.approved=false;ok("revocation stops further volume writes",f.step().status==="GIT_READING_POLICY_REQUIRED"&&f.writes===1);
 f=fixture();f.complete();f.edit(f.volumes()[0],"人工修改");const beforeReads=f.sourceReads;ok("metadata fast path rejects damaged immutable volume without source download",f.step().status==="GIT_READING_VOLUME_REVIEW"&&f.sourceReads===beforeReads);ok("catalog excludes damaged volume generation",f.index().entries===0);
 f=fixture();f.edit(sourcePath,"第1章\n短篇");f.complete();f.roles=["甲"];const priorReads=f.sourceReads;ok("changed render contract not trusted by fast path or index",f.index().entries===0&&f.step().status==="GIT_READING_CURRENT"&&f.sourceReads>priorReads);ok("exact reproduced short output reattested and indexed",f.step().metadataOnly===true&&f.index().entries===1);
 f=fixture();f.indexApproved=false;ok("catalog independent opt-in",f.index().status==="GIT_READING_INDEX_POLICY_REQUIRED"&&f.writes===0);
 f=fixture();f.treeTruncated=true;ok("truncated tree never used as complete catalog",fails(()=>f.index())&&f.writes===0);
 return out;
}

function testV6ReadingStaticQuality(){
 const R=createV6Reading(),G=createV6GithubReading(),out=[],ok=(n,v)=>{if(!v)throw Error(n);out.push(n)},fail=f=>{try{f();return false;}catch(e){return true;}},p={objectId:"raw",sourceName:"對話",sourceVersion:"7",sha256:"a".repeat(64),kind:"conversation",roles:[{label:"你",kind:"user"},{label:"系統／AI 回覆",kind:"assistant"},{label:"莉雅",kind:"character"}]},g={sourcePath:"小說/測試/對話.txt",sourceBlob:"a".repeat(40),sourceSha256:"b".repeat(64),kind:p.kind,roles:p.roles.map(x=>x.label)};
 const raw="\ufeff第三十六輪｜開始\r\n你：　你好。\r\n\r\n系統／AI 回覆:\t<script> &amp; &#13; 😀\r\n莉雅\r\n【內心】\r\n───\r\n第 三十七 輪\n你不是標籤\n你：第二句\n第37輪\n  結尾  \r";
 const x=R.render(raw,p),a=x.staticAudit;
 ok("Chinese and Arabic turn headers retain duplicate anchors",x.outline.map(z=>z.id).join(",")==="turn-36,turn-37,turn-37-2"&&a.anchors===3);
 ok("inline exact configured speaker recognized, prefix prose not speaker",a.classes["speaker-inline"]===3&&a.classes["speaker-user"]===2&&a.classes["speaker-assistant"]===1&&a.classes["speaker-character"]===1);
 ok("literal HTML entities, CRLF LF CR BOM whitespace emoji reconstruct exactly",a.exactSourceText&&a.staticStructureVerified&&a.sourceUnits===raw.length&&!a.renderVerified);
 ok("dividers, subsection, empty rows preserved",a.classes.divider===1&&a.classes.subsection===1&&a.classes["empty-line"]===2);
 ok("source content edit detected by reconstruction",fail(()=>v6ReadingExactHTML(x.html.replace("第二句","改寫"),raw)));
 ok("hidden or inserted markup fails exact span grammar",fail(()=>v6ReadingExactHTML(x.html.replace("第二句","<b>第二句</b>"),raw)));
 ok("line order or CR removal detected",fail(()=>v6ReadingExactHTML(x.html.replace("&#13;\n",""),raw)));
 ok("outline link corruption detected",fail(()=>v6ReadingExactHTML(x.html.replace('href="#turn-37"','href="#turn-99"'),raw)));
 ok("no source content executes markup",!x.html.includes("<script>")&&x.html.includes("&lt;script&gt;"));
 const c=R.render("第一百零七章｜歸途\n正文\n第二百零二章\n末句",{...p,kind:"chapter"});ok("Chinese chapter ordinals and separate chapter profile",c.outline.map(z=>z.number).join(",")==="107,202"&&c.staticAudit.classes["speaker-inline"]===undefined);
 ok("ordinal malformed forms rejected rather than invented",v6ReadingOrdinal("十十")===null&&v6ReadingOrdinal("百百")===null&&v6ReadingOrdinal("一百零")===null&&v6ReadingOrdinal("一〇二")===null);
 const y=G.render(raw,g);ok("Git conversation gets same three headings and inline emphasis without source HTML",y.outline.length===3&&y.markdown.includes("**你&#65306;**")===false&&y.markdown.includes("**你：**")&&!y.markdown.includes("<script>"));
 ok("derivative cannot recursively become source",G.targetPath(y.path)===null);
 ok("source change retains stable Git target and changes content",G.render(raw+"新句",{...g,sourceBlob:"c".repeat(40)}).path===y.path&&G.render(raw+"新句",{...g,sourceBlob:"c".repeat(40)}).markdown!==y.markdown);
 return out;
}

/* B10: exact source partitions, bounded by code units AND physical line count.
 * Prefer line breaks. A single very long line may cross page boundaries;
 * no added/removed original characters, CRLF or surrogate halves. */
function v6ReadingPagePlan10(raw){
 if(typeof raw!=="string"||raw.length<1||raw.length>20*1024*1024||/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(raw))throw Error("V6_READING_PAGE_SOURCE");
 const pages=[];let start=0;
 while(start<raw.length){
  let end=Math.min(raw.length,start+128*1024),last=-1,lines=0;
  for(let i=start;i<end;i++){
   const c=raw.charAt(i);
   if(c==="\r"||c==="\n"){if(c==="\r"&&raw.charAt(i+1)==="\n")i++;last=i+1;if(++lines>=2000){end=last;break;}}
  }
  if(end<raw.length&&last>start)end=last;
  if(end<raw.length&&raw.charAt(end-1)==="\r"&&raw.charAt(end)==="\n")end++;
  if(end<raw.length&&/[\uD800-\uDBFF]/.test(raw.charAt(end-1))&&/[\uDC00-\uDFFF]/.test(raw.charAt(end)))end--;
  if(end<=start||end-start>128*1024+1)throw Error("V6_READING_PAGE_BOUNDARY");
  pages.push({index:pages.length,start,end});if(pages.length>512)throw Error("V6_READING_PAGE_COUNT");start=end;
 }
 return pages;
}
function testV6ReadingPagePlan10(){
 const t=[],ok=(n,x)=>{if(!x)throw Error(n);t.push(n)},R=createV6Reading(),d={objectId:"raw",sourceName:"test",sourceVersion:"1",sha256:"a".repeat(64),kind:"chapter",roles:[]};
 for(const raw of ["第一章\r\n"+"字😀".repeat(100000)+"\r\n第二章\n末尾","第一章\n"+"短\n".repeat(7000),"a".repeat(131071)+"😀\r\nz","x".repeat(131071)+"\r\n末"]){
  const pages=v6ReadingPagePlan10(raw),parts=pages.map(p=>raw.slice(p.start,p.end));
  ok("exact source pagination "+t.length,parts.join("")===raw&&parts.length>1&&parts.every(x=>!(/[\uD800-\uDBFF]$/.test(x)))&&pages.every((p,i)=>p.index===i&&p.start===(i?pages[i-1].end:0)));
  ok("each page independently preserves its source spans "+t.length,parts.every(x=>R.render(x,d).staticAudit.exactSourceText));
 }
 return t;
}

function testV6RealHeading10(){
 const R=createV6Reading(),p={objectId:"raw",sourceName:"fixture",sourceVersion:"1",sha256:"a".repeat(64),kind:"mixed",roles:[]},raw="### GPT-0000-U0｜使用者\n測試\n### GPT-0000-A2｜ChatGPT（角色、作者說明或技術回應，須甄別）\n測試\n# 第01章｜標題\n### GPT-0000-A2｜使用者\n";
 const x=R.render(raw,p);if(x.outline.length!==3||new Set(x.outline.map(x=>x.id)).size!==3||!x.html.includes("speaker-user")||!x.html.includes("speaker-assistant")||!x.html.includes("voice-user")||!x.staticAudit.exactSourceText||!x.outline.some(x=>x.id==="chapter-1"))throw Error("V6_REAL_HEADING");
 const setting="# 設定\r\n## 重複標題\n###### 細節 <script>\n## 重複標題\n普通敘述 # 不是標題\n    ## 縮排原文\n#無空格\n";
 const y=R.render(setting,{...p,kind:"setting"});
 if(y.outline.map(x=>x.id).join(",")!=="section-1,section-2,section-3,section-4"||y.outline.map(x=>x.level).join(",")!=="1,2,6,2"||!y.staticAudit.exactSourceText||y.staticAudit.anchors!==4||!y.html.includes('class="level-6" href="#section-3"')||!y.html.includes('<details>')||y.html.includes("<script>"))throw Error("V6_SETTING_NAVIGATION");
 let caught=false;try{v6ReadingExactHTML(y.html.replace('href="#section-4"','href="#section-99"'),setting);}catch(e){caught=true;}if(!caught)throw Error("V6_SETTING_NAV_BAD_LINK");
 if(R.render(setting,{...p,kind:"conversation"}).outline.length!==0)throw Error("V6_SETTING_NAV_SCOPE");
 return ["explicit stored transcript message IDs","role mismatch not inferred","markdown chapter header recognized","exact source spans unchanged","explicit setting Markdown heading navigation","hierarchical repeated setting heading anchors","setting outline corruption rejected","setting navigation scoped to private settings"];
}
