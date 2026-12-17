"use strict";
// U1 read-only planner. Does not write Git, Drive, source files, or grant publication.
// Pure helpers are usable by offline tests; CLI uses a pinned local Git object database.
const ARCHIVE="archive/novel-source-preservation/", OPS="archive/novel-sync-evidence/";
const segments=p=>typeof p==="string"?p.split("/"):[];
function validPath(p){return typeof p==="string"&&p.length>0&&segments(p).every(s=>s&&s!=="."&&s!==".."&&!/[\x00-\x1f\x7f\\]/.test(s));}
function classify(p){
 if(!p.startsWith("小說/"))return "ENGINEERING_OR_ROOT";
 if(p.includes("/Drive原生來源封存/"))return "SOURCE_ARCHIVE";
 if(p.startsWith("小說/00_總索引與交接/Drive回補與圖像核驗/")){
  if(/\/(?:同步維護原件|核驗清冊)\//.test(p))return "SYNC_EVIDENCE";
  return "MIXED_REVIEW";
 }
 if(/\/(?:04_Gemini_01總檔五冊_2026-11-07|99_原文匯出)\//.test(p))return "HISTORY_REVIEW";
 if(p.includes("/05_Gemini_最新版閱讀分卷/"))return "DERIVED_KEEP_READABLE";
 if(/(?:^|\/)(?:AGENTS|README|00_[^/]*(?:索引|交接|指南|規則|導航|說明))\.md$/i.test(p)||p.startsWith("小說/00_通用寫作規範/"))return "RULE_OR_NAVIGATION";
 return "CREATIVE_OR_REVIEW";
}
function indexTree(rows){
 const m=new Map;
 for(const r of rows){if(!validPath(r.path)||m.has(r.path)||!/^[a-f0-9]{40,64}$/.test(r.sha)||!Number.isSafeInteger(r.size)||r.size<0)throw Error("INVALID_TREE_ROW");m.set(r.path,r);}
 return m;
}
function planTree(rows,previous=[]){
 const tree=indexTree(rows),prior=indexTree(previous),classes={},groups=new Map,moves=[],holds=[];
 for(const r of rows){const kind=classify(r.path);classes[kind]=(classes[kind]||0)+1;
  if(r.path.startsWith("小說/")&&r.size>0){const key=r.sha+":"+r.size;const a=groups.get(key)||[];a.push(r.path);groups.set(key,a);}
  if(kind==="SOURCE_ARCHIVE"||kind==="SYNC_EVIDENCE"){
   const target=(kind==="SOURCE_ARCHIVE"?ARCHIVE:OPS)+r.path.slice("小說/".length);
   // Keep old names and identity, even when a current document has identical bytes.
   if(r.mode&&r.mode!=="100644"&&r.mode!=="100755")holds.push({path:r.path,reason:"NON_REGULAR_BLOB"});
   else moves.push({from:r.path,to:target,sha:r.sha,size:r.size,kind,action:"PROPOSE_MOVE_PRESERVE_BYTES"});
  }
 }
 const targets=new Map;for(const m of moves){if(targets.has(m.to))throw Error("DUPLICATE_TARGET");targets.set(m.to,m);}
 for(const m of moves){if(tree.has(m.to)||segments(m.to).slice(0,-1).some((_,i)=>tree.has(segments(m.to).slice(0,i+1).join("/")))||rows.some(r=>r.path.startsWith(m.to+"/")))holds.push({path:m.from,reason:"TARGET_COLLISION"});}
 // Case and Unicode normalization are only collision signals, never identity.
 const folded=new Map;for(const p of rows.map(r=>r.path).concat(moves.map(m=>m.to))){const k=p.normalize("NFC").toLowerCase();const arr=folded.get(k)||new Set;arr.add(p);folded.set(k,arr);}
 const collisions=[...folded.values()].filter(s=>s.size>1).map(s=>[...s]);
 const duplicateGroups=[...groups.values()].filter(g=>g.length>1);
 let added=0,modified=0,removed=0;for(const [p,r] of tree){if(!prior.has(p))added++;else if(prior.get(p).sha!==r.sha||prior.get(p).mode!==r.mode)modified++;}for(const p of prior.keys())if(!tree.has(p))removed++;
 return {classes,moves,holds,collisions,duplicateGroups,delta:previous.length?{added,modified,removed}:null,applyAllowed:false};
}
// Verified provider metadata must be obtained separately. No file name guessing or grant.
function workspacePath(rootId,file,folders,options={}){
 const F="application/vnd.google-apps.folder",D="application/vnd.google-apps.document";
 const good=x=>x&&typeof x.id==="string"&&x.id&&typeof x.name==="string"&&validPath(x.name)&&!x.name.includes("/")&&x.trashed===false;
 if(!rootId||!good(file)||file.id===rootId||file.mimeType===F||file.mimeType==="application/vnd.google-apps.shortcut"||file.parents?.length!==1||file.derived===true)return {status:"HOLD",reason:"FILE_NOT_ELIGIBLE"};
 const root=folders[rootId];if(!good(root)||root.id!==rootId||root.name!=="小說"||root.mimeType!==F)return {status:"HOLD",reason:"ROOT_NOT_VERIFIED"};
 const seen=new Set([file.id]),parts=[];let id=file.parents[0];
 while(id!==rootId){const f=folders[id];if(seen.has(id)||!good(f)||f.id!==id||f.mimeType!==F||f.parents?.length!==1||parts.length>=64)return {status:"HOLD",reason:"ANCESTRY_UNPROVEN"};seen.add(id);parts.unshift(f.name);id=f.parents[0];}
 if(!parts.length)return {status:"HOLD",reason:"NO_PROJECT"};
 if(parts.some(p=>["99_待分類","00_操作入口","Drive原生來源封存","Drive來源保全_非正史","05_Gemini_最新版閱讀分卷"].includes(p)))return {status:"HOLD",reason:"EXCEPTION_OR_DERIVED"};
 let name=file.name;
 if(file.mimeType===D){
  if(!["md","txt"].includes(options.nativeExtension))return {status:"HOLD",reason:"NATIVE_REPRESENTATION_UNSELECTED"};
  if(/\.(md|txt)$/i.test(name)){if(!name.endsWith("."+options.nativeExtension))return {status:"HOLD",reason:"NATIVE_EXTENSION_CONFLICT"};}
  else name+="."+options.nativeExtension;
 }
 const path=["小說",...parts,name].join("/");
 if(options.claims&&options.claims[path]&&options.claims[path]!==file.id)return {status:"HOLD",reason:"DESTINATION_CLAIM_CONFLICT",path};
 return {status:"LOCATED_NOT_AUTHORIZED",path,sourceId:file.id,publicationAuthorized:false};
}
function normalize(parts){const out=[];for(const p of parts){if(!p||p===".")continue;if(p===".."){if(!out.length)return null;out.pop();}else out.push(p);}return out.join("/");}
function relative(from,to){const a=segments(from).slice(0,-1),b=segments(to);while(a.length&&b.length&&a[0]===b[0]){a.shift();b.shift();}return ("../".repeat(a.length)+b.map(p=>encodeURIComponent(p).replace(/[!'()*]/g,c=>"%"+c.charCodeAt(0).toString(16).toUpperCase())).join("/"))||".";}
function targetOf(source,raw){
 let dest=raw.trim();if(dest.startsWith("<")&&dest.endsWith(">"))dest=dest.slice(1,-1);
 if(!dest||dest.startsWith("//"))return {status:"EXTERNAL_OR_UNSUPPORTED"};
 const h=dest.indexOf("#"),fragment=h<0?"":dest.slice(h),body=h<0?dest:dest.slice(0,h);
 if(body.includes("?"))return {status:"EXTERNAL_OR_UNSUPPORTED"};
 let path=body,absolute=false,style="relative";
 const github=body.match(/^https:\/\/github\.com\/Secileya\/Novel\/(blob|tree)\/main\/(.+)$/i);
 const rawGit=body.match(/^https:\/\/raw\.githubusercontent\.com\/Secileya\/Novel\/main\/(.+)$/i);
 if(github||rawGit){path=github?github[2]:rawGit[1];absolute=true;style=github?"github-"+github[1]:"raw-github";}
 else if(/^[a-z][a-z0-9+.-]*:/i.test(body))return {status:/github\.com\/Secileya\/Novel\//i.test(body)?"PINNED_OR_OTHER_REF":"EXTERNAL_OR_UNSUPPORTED"};
 else if(body.startsWith("/")){path=body.slice(1);absolute=true;style="repo-absolute";}
 try{if(/%2f|%5c|%00/i.test(path))return {status:"AMBIGUOUS_ENCODED_SEPARATOR"};path=decodeURIComponent(path);}catch{return {status:"INVALID_ENCODING"};}
 if(path.includes("\\")||/[\x00-\x1f\x7f]/.test(path))return {status:"INVALID_PATH"};
 const target=path?normalize((absolute?[]:segments(source).slice(0,-1)).concat(segments(path))):source;
 return target===null?{status:"OUTSIDE_REPO"}:{status:"LOCAL",target,fragment,style};
}
// Balanced inline destinations (CJK names containing parentheses), reference definitions,
// and quoted HTML attributes. Fenced code excluded; inline code/other syntaxes are review-only.
// The planner reports locations, never applies a rewrite automatically.
function extractLinks(text){
 const links=[];let fence=null,offset=0,unsupported=0;
 for(const line of text.split(/(?<=\n)/)){
  const f=line.match(/^\s{0,3}(\x60{3,}|~{3,})/);if(f){if(!fence)fence=f[1];else if(f[1][0]===fence[0]&&f[1].length>=fence.length)fence=null;offset+=line.length;continue;}
  if(fence){offset+=line.length;continue;}
  let i=0;while((i=line.indexOf("](",i))>=0){let start=i+2,end=start,depth=1,angle=line[start]==="<",escaped=false;for(;end<line.length;end++){const c=line[end];if(escaped){escaped=false;continue;}if(c==="\\"){escaped=true;continue;}if(angle){if(c===">"){angle=false;}continue;}if(c==="(")depth++;if(c===")"&&!--depth)break;}
   if(depth!==0){unsupported++;i=start;continue;}
   let raw=line.slice(start,end);if(/[\r\n]/.test(raw)||/\s["'].*["']\s*$/.test(raw)||raw.includes("\\")||line.slice(0,i).split("\x60").length%2===0){unsupported++;i=end+1;continue;}
   links.push({raw,start:offset+start,end:offset+end,kind:"inline"});i=end+1;
  }
  const def=line.match(/^\s{0,3}\[[^\]]+\]:\s*(<[^>]+>|\S+)/);if(def){const s=line.indexOf(def[1],line.indexOf("]:")+2);links.push({raw:def[1],start:offset+s,end:offset+s+def[1].length,kind:"reference"});}
  for(const m of line.matchAll(/\b(?:href|src)\s*=\s*(["'])(.*?)\1/gi)){const s=m.index+m[0].indexOf(m[1])+1;links.push({raw:m[2],start:offset+s,end:offset+s+m[2].length,kind:"html"});}
  offset+=line.length;
 }
 return {links,unsupported};
}
function auditContext(tree,plan){
 const map=new Map(plan.moves.map(x=>[x.from,x.to])),after=new Set([...tree.keys()].map(p=>map.get(p)||p)),beforeDirs=new Set,afterDirs=new Set,dirMoves=new Map;
 for(const p of tree.keys())for(let i=1;i<segments(p).length;i++)beforeDirs.add(segments(p).slice(0,i).join("/"));
 for(const p of after)for(let i=1;i<segments(p).length;i++)afterDirs.add(segments(p).slice(0,i).join("/"));
 for(const m of plan.moves)for(let i=1;i<segments(m.from).length;i++){const p=segments(m.from).slice(0,i).join("/"),a=dirMoves.get(p)||[];a.push(m);dirMoves.set(p,a);}
 return {map,after,beforeDirs,afterDirs,dirMoves};
}
function auditDocument(path,text,tree,plan,context=auditContext(tree,plan)){
 const {map,after,beforeDirs,afterDirs,dirMoves}=context,src=map.get(path)||path;
 const ex=extractLinks(text),rows=[];
 for(const l of ex.links){const t=targetOf(path,l.raw);if(t.status!=="LOCAL"){rows.push({...l,status:t.status});continue;}
  const isFile=tree.has(t.target),isDir=beforeDirs.has(t.target);
  if(!isFile&&!isDir){rows.push({...l,status:"PREEXISTING_MISSING",target:t.target,fragment:t.fragment});continue;}
  // A directory may contain both moved and retained files; never guess its successor.
  let dest=map.get(t.target)||t.target;
  if(isDir&&!afterDirs.has(dest)){const children=dirMoves.get(t.target)||[];const candidates=new Set(children.map(m=>m.to.slice(0,-(m.from.length-t.target.length))));if(candidates.size===1&&afterDirs.has([...candidates][0]))dest=[...candidates][0];else{rows.push({...l,status:"DIRECTORY_REVIEW",target:t.target});continue;}}
  if(isDir&&afterDirs.has(dest)&&dirMoves.has(t.target)){rows.push({...l,status:"DIRECTORY_REVIEW",target:t.target});continue;}
  if(!(after.has(dest)||afterDirs.has(dest))){rows.push({...l,status:"MIGRATION_BREAK",target:t.target});continue;}
  const unchanged=t.target===dest&&(path===src||t.style!=="relative");
  let replacement;
  if(!unchanged){const encoded=dest.split("/").map(p=>encodeURIComponent(p).replace(/[!'()*]/g,c=>"%"+c.charCodeAt(0).toString(16).toUpperCase())).join("/");
   replacement=(t.style==="relative"?(dest===src?"":relative(src,dest)):t.style==="repo-absolute"?"/"+encoded:t.style==="raw-github"?"https://raw.githubusercontent.com/Secileya/Novel/main/"+encoded:"https://github.com/Secileya/Novel/"+t.style.slice(7)+"/main/"+encoded)+t.fragment;
   if(l.raw.startsWith("<")&&l.raw.endsWith(">"))replacement="<"+replacement+">";
   const check=targetOf(src,replacement);if(check.status!=="LOCAL"||check.target!==dest||check.fragment!==t.fragment){rows.push({...l,status:"REWRITE_VERIFICATION_FAILED",target:t.target});continue;}
  }
  rows.push({...l,target:t.target,destination:dest,fragment:t.fragment,status:unchanged?"RESOLVED":"REWRITE_PROPOSED",...(replacement!==undefined?{replacement}:{})});
 }
 return {path,sourceAfter:src,links:rows,unsupported:ex.unsupported,anchorChecksPending:rows.filter(r=>r.fragment&&r.fragment!=="#").length};
}

// Second-stage audit: only exact local evidence is decisive. Guesses are review candidates.
function referenceIndex(tree,context){
 const base=new Map,fold=new Map;
 for(const p of tree.keys()){
  const k=segments(p).pop(),a=base.get(k)||[];a.push(p);base.set(k,a);
  const f=p.normalize("NFC").toLowerCase(),b=fold.get(f)||[];b.push(p);fold.set(f,b);
 }
 const literalTrie=new Map;
 for(const p of [...context.map.keys(),...context.dirMoves.keys()].filter(p=>p.startsWith("小說/")&&p.split("/").length>=3)){
  let cur=literalTrie;for(const ch of p){if(!cur.has(ch))cur.set(ch,new Map);cur=cur.get(ch);}cur.set("",p);
 }
 return {base,fold,literalTrie};
}
function missingReference(source,l,tree,context,idx){
 const t=l.target,raw=l.raw.replace(/^<|>$/g,""),base=segments(t).pop(),candidates=new Set;
 const accept=p=>{if(tree.has(p)||context.beforeDirs.has(p))candidates.add(p);};
 if(raw.startsWith("小說/"))accept(raw.split("#")[0]);
 if(t.startsWith("小說/")&&t.includes("/小說/"))accept(t.slice(t.lastIndexOf("/小說/")+1));
 for(const p of idx.fold.get(t.normalize("NFC").toLowerCase())||[])accept(p);
 for(const ext of [".md",".txt","/README.md"])accept(t+ext);
 const project=segments(source).slice(0,2).join("/")+"/";
 const same=(idx.base.get(base)||[]).filter(p=>p.startsWith(project));
 if(candidates.size===0&&same.length===1)accept(same[0]);
 if(candidates.size===0&&same.length>1)for(const p of same.slice(0,20))accept(p);
 const archive=classify(source)==="SOURCE_ARCHIVE"||classify(source)==="SYNC_EVIDENCE"||classify(source)==="HISTORY_REVIEW";
 return {kind:archive?"HISTORICAL_SOURCE_CONTEXT":candidates.size===1?"SINGLE_CANDIDATE_REVIEW":candidates.size>1?"AMBIGUOUS_CANDIDATES":"NO_LOCAL_CANDIDATE",candidates:[...candidates],candidateCount:candidates.size};
}
function anchorIndex(text){
 const exact=new Set,headings=new Set,used=new Set,occurrences=new Map;let fence=null,previous="";
 const slug=x=>x.replace(/<[^>]*>/g,"").replace(/!?\[([^\]]+)\]\([^)]*\)/g,"$1").replace(/[\x60*_~]/g,"").trim().toLowerCase().replace(/[^\p{L}\p{N}\p{M}_\-\s]/gu,"").replace(/\s/g,"-");
 const add=x=>{const b=slug(x);if(!b)return;let n=occurrences.get(b)||0,k=n?b+"-"+n:b;while(used.has(k)){n++;k=b+"-"+n;}occurrences.set(b,n+1);used.add(k);headings.add(k);};
 for(const line of text.split(/\r?\n/)){
  const f=line.match(/^\s{0,3}(\x60{3,}|~{3,})/);if(f){if(!fence)fence=f[1];else if(f[1][0]===fence[0]&&f[1].length>=fence.length)fence=null;previous="";continue;}if(fence)continue;
  for(const tag of line.matchAll(/<[A-Za-z][^>]*>/g))for(const attr of tag[0].matchAll(/\b(?:id|name)\s*=\s*(?:"([^"]+)"|'([^']+)')/gi))exact.add(attr[1]||attr[2]);
  const h=line.match(/^\s{0,3}#{1,6}\s+(.+?)\s*#*\s*$/);if(h)add(h[1]);
  else if(/^\s{0,3}(?:=+|-+)\s*$/.test(line)&&previous.trim()&&!/^\s*(?:[-*+]|\d+\.)\s/.test(previous))add(previous);
  previous=h?"":line;
 }
 return {exact,headings,lines:text.split(/\r?\n/).length};
}
function checkAnchor(l,target,anchors,tree){
 let f;try{f=decodeURIComponent(l.fragment.slice(1));}catch{return "ANCHOR_INVALID_ENCODING";}
 if(!f)return "ANCHOR_EMPTY";
 if(!tree.has(target))return "ANCHOR_DIRECTORY_OR_MISSING";
 const a=anchors.get(target);if(!a)return "ANCHOR_UNSUPPORTED_TARGET";
 const line=f.match(/^L(\d+)(?:-L?(\d+))?$/);
 if(line&&/^(?:github-blob|raw-github)$/.test(targetOf(l.source||target,l.raw).style||""))return Number(line[1])>=1&&Number(line[2]||line[1])>=Number(line[1])&&Number(line[2]||line[1])<=a.lines?"ANCHOR_LINE_RANGE":"ANCHOR_LINE_OUT_OF_RANGE";
 if(a.exact.has(f))return "ANCHOR_EXPLICIT_MATCH";
 if(a.headings.has(f))return "ANCHOR_HEADING_CANDIDATE";
 return "ANCHOR_NOT_FOUND_REVIEW";
}
// Scan actual literal occurrences of known affected repo paths, not arbitrary text.
function literalReferences(source,text,idx,context,knownLinks=[]){
 const out=[],prefix="小說/";let i=0;
 while((i=text.indexOf(prefix,i))>=0){
  const start=i;i+=prefix.length;
  let node=idx.literalTrie,best=null,end=start;
  for(let k=start;k<text.length;k++){node=node.get(text[k]);if(!node)break;if(node.has("")){best=node.get("");end=k+1;}}
  if(!best||knownLinks.some(l=>start>=l.start&&end<=l.end))continue;
  if(/[\p{L}\p{N}_./-]/u.test(text[end]||"")&&!context.map.has(best))continue;
  if(context.map.has(best)&&/[\p{L}\p{N}_./-]/u.test(text[end]||""))continue;
  out.push({start,end,target:best,kind:context.map.has(best)?"EXACT_FILE_LITERAL":"AFFECTED_DIRECTORY_LITERAL",disposition:"REVIEW_CONTEXT_NOT_AUTO_REWRITE"});
 }
 return out;
}
// Classification describes use, not authority to delete or relocate.
// Historical evidence stays byte-exact, even when a live link inside it ages.
function mixedRole(path){
 const prefix="小說/00_總索引與交接/Drive回補與圖像核驗/";
 if(classify(path)!=="MIXED_REVIEW")return null;
 const p=path.slice(prefix.length);
 if(p==="README.md"||p==="TODO.md")return "LIVE_MAINTENANCE_NAVIGATION";
 if(p.startsWith("導航原件/"))return "HISTORICAL_NAVIGATION_ORIGINAL";
 if(p.startsWith("已驗原件/"))return "VERIFIED_SOURCE_SNAPSHOT";
 if(p.startsWith("圖像/"))return "IMAGE_RESEARCH_KEEP_READABLE";
 if(p.startsWith("研究原件/"))return "RESEARCH_ORIGINAL_KEEP_READABLE";
 if(p==="原著完整性總報告.txt")return "ORIGINAL_INTEGRITY_REPORT";
 return "MIXED_UNCLASSIFIED";
}
function referenceSourceRole(path){
 const k=classify(path),mixed=mixedRole(path);
 if(["SOURCE_ARCHIVE","SYNC_EVIDENCE","HISTORY_REVIEW"].includes(k))return "FROZEN_EVIDENCE";
 if(mixed&&mixed!=="LIVE_MAINTENANCE_NAVIGATION")return "FROZEN_MIXED_"+mixed;
 if(mixed==="LIVE_MAINTENANCE_NAVIGATION"||k==="RULE_OR_NAVIGATION"||["README.md","AGENTS.md","SYNC_CURRENT.md"].includes(path))return "ACTIVE_NAVIGATION";
 if(k==="DERIVED_KEEP_READABLE")return "DERIVED_REGENERATE_REVIEW";
 if(/\.(?:js|cjs|mjs|gs|py|ya?ml|toml|jsonl?|sh|ps1|xml)$/i.test(path))return "PROGRAM_OR_DATA_REVIEW";
 if(k==="ENGINEERING_OR_ROOT")return "ENGINEERING_DOCUMENT_REVIEW";
 return "CREATIVE_CONTEXT_REVIEW";
}
function frozenReferenceRole(role){return role==="FROZEN_EVIDENCE"||role.startsWith("FROZEN_MIXED_");}
function referenceDisposition(source,l,context){
 const role=referenceSourceRole(source),frozen=frozenReferenceRole(role);
 if(l.status==="EXTERNAL_OR_UNSUPPORTED")return {role,action:"EXTERNAL_KEEP"};
 if(l.status==="PINNED_OR_OTHER_REF")return {role,action:"FIXED_OR_OTHER_REF_KEEP"};
 if(frozen)return {role,action:l.status==="RESOLVED"?"FROZEN_KEEP":"HISTORICAL_COMPATIBILITY_REVIEW"};
 if(l.status==="RESOLVED")return {role,action:"CURRENT_TARGET_KEEP"};
 if(l.status==="ORIGINAL_LINE_PIN_PROPOSED")return {role,action:"PINNED_ORIGINAL_LINE_PATCH_CANDIDATE"};
 if(l.status==="HISTORICAL_TARGET_PIN_PROPOSED")return {role,action:"PINNED_HISTORICAL_TARGET_PATCH_CANDIDATE"};
 if(l.status==="REWRITE_PROPOSED")return {role,action:role==="DERIVED_REGENERATE_REVIEW"?"REGENERATE_DERIVED_REVIEW":"EXACT_RELOCATION_PATCH_CANDIDATE"};
 if(l.status==="DIRECTORY_REVIEW")return {role,action:"DIRECTORY_MEMBERSHIP_REVIEW"};
 if(l.status==="PREEXISTING_MISSING"){
  const n=l.missingReview?.candidateCount||0;
  return {role,action:n>1?"AMBIGUOUS_TARGET_REVIEW":n===1?"SINGLE_TARGET_REVIEW":"MISSING_TARGET_REVIEW"};
 }
 return {role,action:"SYNTAX_OR_TARGET_REVIEW"};
}
// Narrow preexisting repair: only an active navigation Markdown link whose
// literal repo-root target is an exact current regular blob, not a basename
// guess. No fragments (require separate anchor validation), HTML, comments,
// inline-code or a source that will move. Output is a reversible proposal.
function exactRootReferenceRepair(source,text,l,tree,context){
 if(referenceSourceRole(source)!=="ACTIVE_NAVIGATION"||context.map.has(source)||l.status!=="PREEXISTING_MISSING"||!["inline","reference"].includes(l.kind)||l.fragment||text.slice(l.start,l.end)!==l.raw)return null;
 const raw=l.raw.replace(/^<|>$/g,"");
 let decoded;try{if(/%2f|%5c|%00/i.test(raw))return null;decoded=decodeURIComponent(raw);}catch{return null;}
 if(!decoded.startsWith("小說/")||!validPath(decoded)||!tree.has(decoded)||!["100644","100755"].includes(tree.get(decoded).mode||"100644")||decoded===source)return null;
 const lineStart=text.lastIndexOf("\n",l.start-1)+1,lineEnd=text.indexOf("\n",l.end),line=text.slice(lineStart,lineEnd<0?text.length:lineEnd),before=text.slice(0,l.start);
 if(/^\s{4}|^\t/.test(line)||line.includes("\x60")||line.includes("<!--")||before.lastIndexOf("<!--")>before.lastIndexOf("-->"))return null;
 // An exact root path may still have competing local candidates; never
 // rewrite an explicit ambiguity just because one candidate is convenient.
 if(l.missingReview?.candidates?.some(x=>x!==decoded))return null;
 const dest=context.map.get(decoded)||decoded;if(!context.after.has(dest))return null;
 let replacement=relative(source,dest);if(l.raw.startsWith("<")&&l.raw.endsWith(">"))replacement="<"+replacement+">";
 const check=targetOf(source,replacement);
 if(check.status!=="LOCAL"||check.target!==dest||check.fragment)return null;
 return {...l,status:"EXACT_ROOT_REPAIR_PROPOSED",destination:dest,rootTarget:decoded,replacement};
}
function mixedReferenceCensus(tree,plan,incoming){
 const duplicates=new Map;for(const g of plan.duplicateGroups)for(const p of g)duplicates.set(p,g.length);
 return [...tree.values()].filter(r=>mixedRole(r.path)).map(r=>({path:r.path,sha:r.sha,size:r.size,role:mixedRole(r.path),incoming:incoming.get(r.path)||0,duplicateGroupSize:duplicates.get(r.path)||1,disposition:"PRESERVE_BYTES_KEEP_READABLE_PENDING_AUTHORIZED_MIGRATION",applyAllowed:false}));
}

// Keep the detailed report local/private. Aggregate logs only include source
// repository paths and counts; never link destinations, excerpts or Drive IDs.
// Explicit prior consolidation evidence. Verify exact old path and blob in
// the parent of the removal commit, and absence in the resulting/current
// trees. No presumed equivalence to a newly consolidated document.
const ACTIVE_HISTORICAL_REMOVAL={
 parent:"67efe20b7fe7217a62eae66397e0131240afdcab",
 commit:"1cd3af9297bfc589850facc28f6004a4ac223273",
 prefix:"小說/巨構世界（法月懷造物）/09_跨AI原始來源/"
};
function historicalActiveRepair(source,text,l,tree,context,evidence){
 if(!evidence||evidence.verified!==true||!evidence.before||!evidence.after||!evidence.pin||!/^[a-f0-9]{40}$/.test(evidence.pin)||referenceSourceRole(source)!=="ACTIVE_NAVIGATION"||context.map.has(source)||l.status!=="PREEXISTING_MISSING"||!["inline","reference"].includes(l.kind)||l.fragment||text.slice(l.start,l.end)!==l.raw||!l.target?.startsWith(evidence.prefix)||tree.has(l.target)||evidence.after.has(l.target))return null;
 const old=evidence.before.get(l.target);
 if(!old||!["100644","100755"].includes(old.mode||"100644")||l.missingReview?.candidateCount>0)return null;
 const lineStart=text.lastIndexOf("\n",l.start-1)+1,lineEnd=text.indexOf("\n",l.end),line=text.slice(lineStart,lineEnd<0?text.length:lineEnd),before=text.slice(0,l.start);
 if(/^\s{4}|^\t/.test(line)||line.includes("\x60")||line.includes("<!--")||before.lastIndexOf("<!--")>before.lastIndexOf("-->"))return null;
 const enc=l.target.split("/").map(p=>encodeURIComponent(p).replace(/[!'()*]/g,c=>"%"+c.charCodeAt(0).toString(16).toUpperCase())).join("/");
 let replacement="https://github.com/Secileya/Novel/blob/"+evidence.pin+"/"+enc;
 if(l.raw.startsWith("<")&&l.raw.endsWith(">"))replacement="<"+replacement+">";
 return {...l,status:"HISTORICAL_TARGET_PIN_PROPOSED",replacement,historicalTarget:{path:l.target,blob:old.sha,mode:old.mode,pin:evidence.pin,removalCommit:evidence.removalCommit},destination:l.target};
}

function activeUnresolvedReason(source,l,tree,context,idx){
 const raw=l.raw.replace(/^<|>$/g,""),target=l.target||"",base=segments(target).pop()||"";
 if(/(?:…|\.\.\.|<[^>]+>|\$\{[^}]+\}|\{\{[^}]+\}\})/.test(raw))return "EXPLICIT_PLACEHOLDER_REVIEW";
 if(l.missingReview?.candidateCount>1)return "AMBIGUOUS_TARGET_REVIEW";
 if(l.missingReview?.candidateCount===1)return "SINGLE_TARGET_REVIEW";
 if(/^(?:[A-Za-z]:[\\/]|~\/|file:)/i.test(raw))return "LOCAL_FILESYSTEM_REVIEW";
 if(!base||/^\d+$/.test(base))return "NON_FILE_LABEL_REVIEW";
 const folded=target.normalize("NFC").toLowerCase(),dirs=[...context.beforeDirs].filter(x=>x.normalize("NFC").toLowerCase()===folded);
 if(dirs.length)return "DIRECTORY_CASE_OR_NORMALIZATION_REVIEW";
 if(/\.(?:md|txt|json|png|webp|svg|pdf|zip|html?|js|py|cjs|gs)$/i.test(base))return "EXPLICIT_FILE_TARGET_NOT_IN_PIN";
 return "UNRESOLVED_TARGET_SYNTAX_REVIEW";
}
// Exact line-addressed original references: the archive index describes fixed
// ranges, not changing current text. Pin to the actually audited Git commit;
// never guess a range, rename an original, or touch other creative sources.
function originalLinePinRepair(ref,source,text,l,tree,context,readTarget){
 const root="小說/家庭總檔/03_互動文案/99_絲蒂莉雅與薇絲莉雅早期文案回收_2026-08/";
 if(source!==root+"00_原件及版本索引.md"||referenceSourceRole(source)!=="ACTIVE_NAVIGATION"||context.map.has(source)||!/^[a-f0-9]{40}$/.test(ref)||l.status!=="RESOLVED"||l.kind!=="inline"||text.slice(l.start,l.end)!==l.raw)return null;
 const t=targetOf(source,l.raw),m=t.fragment?.match(/^#L([1-9]\d*)-L([1-9]\d*)$/),file=tree.get(t.target);
 if(t.status!=="LOCAL"||t.style!=="relative"||!m||!file||file.mode!=="100644"||!t.target.startsWith(root)||t.target.slice(root.length).includes("/")||!t.target.endsWith(".txt"))return null;
 const prior=text.slice(0,l.start),line=text.slice(prior.lastIndexOf("\n")+1,text.indexOf("\n",l.end)<0?text.length:text.indexOf("\n",l.end));
 if(/^\s{4}|^\t/.test(line)||line.includes("\x60")||line.includes("<!--")||prior.lastIndexOf("<!--")>prior.lastIndexOf("-->"))return null;
 const raw=readTarget(file);if(typeof raw!=="string")return null;
 const lines=raw.split(/\r?\n/).length-(raw.endsWith("\n")?1:0),first=Number(m[1]),last=Number(m[2]);
 if(!Number.isSafeInteger(first)||!Number.isSafeInteger(last)||first>last||last>lines)return null;
 const enc=t.target.split("/").map(p=>encodeURIComponent(p).replace(/[!'()*]/g,c=>"%"+c.charCodeAt(0).toString(16).toUpperCase())).join("/");
 let replacement="https://github.com/Secileya/Novel/blob/"+ref+"/"+enc+t.fragment;
 if(l.raw.startsWith("<")&&l.raw.endsWith(">"))replacement="<"+replacement+">";
 return {...l,status:"ORIGINAL_LINE_PIN_PROPOSED",replacement,originalLineTarget:{pin:ref,path:t.target,blob:file.sha,first,last,lines}};
}
function historicalReadRoute(ref,source,l,tree,context,anchorResult=null){
 const role=referenceSourceRole(source);
 if(!/^[a-f0-9]{40}$/.test(ref)||!frozenReferenceRole(role)||!tree.has(source)||!["REWRITE_PROPOSED","DIRECTORY_REVIEW"].includes(l.status))return null;
 const t=targetOf(source,l.raw),file=tree.get(t.target),dir=context.beforeDirs.has(t.target);
 if(t.status!=="LOCAL"||!file&&!dir)return null;
 const enc=p=>p.split("/").map(x=>encodeURIComponent(x).replace(/[!'()*]/g,c=>"%"+c.charCodeAt(0).toString(16).toUpperCase())).join("/"),url=(kind,p)=>"https://github.com/Secileya/Novel/"+kind+"/"+ref+"/"+enc(p),fragment=t.fragment||"";
 const fragmentVerified=!fragment||["ANCHOR_EXPLICIT_MATCH","ANCHOR_LINE_RANGE"].includes(anchorResult);
 // Preserve old source and original target at the immutable commit. A
 // current path is advisory only; an unverified anchor isn't appended.
 return {source,sourceBlob:tree.get(source).sha,sourcePinnedUrl:url("blob",source),target:t.target,targetBlob:file?.sha||null,targetPinnedUrl:url(file?"blob":"tree",t.target)+(fragmentVerified?fragment:""),fragment,fragmentVerified,anchorResult,destination:l.destination||null,disposition:l.status==="DIRECTORY_REVIEW"?"PINNED_DIRECTORY_MEMBERSHIP":"PINNED_ORIGINAL_TARGET",sourceBytesUnchanged:true,applyAllowed:false};
}
// The generated family index describes an immutable source commit. Its
// historical path strings are not executable route configuration. Preserve
// the existing index until generation against the actual migrated commit.
function familyIndexRegenerationPreview(index,pinnedTree,sourceTreeSha,currentTree,plan){
 const prefix="小說/家庭總檔/",ext=/\.(?:md|json|mjs|svg|txt)$/i,hold=reason=>({status:"HOLD",reason,applyAllowed:false});
 if(!index||index.schema!==1||index.repository!=="Secileya/Novel"||index.branch!=="main"||index.sourcePrefix!==prefix||!/^[a-f0-9]{40}$/.test(index.sourceCommit||"")||index.sourceTreeSha!==sourceTreeSha||!Array.isArray(index.files))return hold("INDEX_PIN_OR_SCHEMA");
 const expected=[...pinnedTree.values()].filter(x=>x.path.startsWith(prefix)&&ext.test(x.path)).sort((a,b)=>a.path<b.path?-1:a.path>b.path?1:0).map(({path,sha,size})=>({path,sha,size}));
 // Compare by identity rather than locale-specific sort; index must be
 // complete and every entry must match the source commit.
 const actual=new Map(index.files.map(x=>[x.path,x]));
 if(actual.size!==index.files.length||actual.size!==expected.length||expected.some(x=>{const y=actual.get(x.path);return !y||x.sha!==y.sha||x.size!==y.size;}))return hold("INDEX_PINNED_FILES_MISMATCH");
 const moves=new Map(plan.moves.map(x=>[x.from,x])),outgoing=[],after=[];
 for(const x of currentTree.values()){
  if(!x.path.startsWith(prefix)||!ext.test(x.path))continue;
  if(!moves.has(x.path)){after.push({path:x.path,sha:x.sha,size:x.size});continue;}
  const m=moves.get(x.path);if(m.sha!==x.sha||m.size!==x.size||m.to.startsWith(prefix))return hold("INDEX_MOVE_UNPROVEN");
  outgoing.push({path:x.path,blob:x.sha,destination:m.to,sourceIndexPinned:actual.get(x.path)?.sha===x.sha});
 }
 const retained=new Map(after.map(x=>[x.path,x])),removed=index.files.filter(x=>!retained.has(x.path)).map(x=>x.path),added=after.filter(x=>!actual.has(x.path)).length,modified=after.filter(x=>actual.has(x.path)&&actual.get(x.path).sha!==x.sha).length;
 return {status:"GENERATED_FAMILY_INDEX_REBUILD_REQUIRED",sourceCommit:index.sourceCommit,sourceTreeSha,pinnedEntries:actual.size,currentEntriesBefore:after.length+outgoing.length,expectedEntriesAfterPathMoves:after.length,removed,added,modified,outgoing,requiresActualMigratedCommit:true,keepExistingIndexBytes:true,applyAllowed:false};
}

function programLiteralRole(path,ref,text){
 const start=ref.start,end=ref.end,before=text[start-1],after=text[end],lineStart=text.lastIndexOf("\n",start-1)+1,lineEnd=text.indexOf("\n",end),line=text.slice(lineStart,lineEnd<0?text.length:lineEnd);
 if(/\.(?:json|jsonl)$/i.test(path))return before==='"'&&after==='"'?"STRUCTURED_DATA_EXACT_STRING_REVIEW":"STRUCTURED_DATA_CONTEXT_REVIEW";
 if(["'",'"'].includes(before)&&before===after&&!line.includes("\x60"))return "PROGRAM_QUOTED_PATH_REVIEW";
 return "PROGRAM_DYNAMIC_OR_CONTEXT_REVIEW";
}

function auditPatch(path,text,q,tree,digest){
 // Raw archives and engineering receipts must retain exact bytes, even when their links age.
 const role=referenceSourceRole(path),frozen=frozenReferenceRole(role),edits=[],held=[];
 for(const l of q.links.filter(x=>["REWRITE_PROPOSED","EXACT_ROOT_REPAIR_PROPOSED","HISTORICAL_TARGET_PIN_PROPOSED","ORIGINAL_LINE_PIN_PROPOSED"].includes(x.status))){
  if(frozen||role==="DERIVED_REGENERATE_REVIEW"){held.push({start:l.start,target:l.target,reason:frozen?"IMMUTABLE_EVIDENCE_COMPATIBILITY_REQUIRED":"DERIVED_REGENERATION_REQUIRED"});continue;}
  if(text.slice(l.start,l.end)!==l.raw||typeof l.replacement!=="string"){held.push({start:l.start,target:l.target,reason:"SOURCE_SPAN_MISMATCH"});continue;}
  edits.push({start:l.start,end:l.end,before:l.raw,after:l.replacement,reason:l.status,...(l.historicalTarget?{historicalTarget:l.historicalTarget}:{}),...(l.originalLineTarget?{originalLineTarget:l.originalLineTarget}:{})});
 }
 edits.sort((a,b)=>a.start-b.start);
 if(edits.some((e,i)=>i&&e.start<edits[i-1].end))return {path,sha:tree.get(path).sha,edits:[],held:[...held,{reason:"OVERLAPPING_SPANS"}],applyAllowed:false};
 let revised=text;for(const e of edits.slice().reverse())revised=revised.slice(0,e.start)+e.after+revised.slice(e.end);
 return {path,sourceAfter:q.sourceAfter,sha:tree.get(path).sha,beforeDigest:digest(text),afterDigest:digest(revised),edits,held,applyAllowed:false};
}
function reversibleManifest(tree,plan){
 const review=plan.moves.map(m=>({...m,mode:tree.get(m.from).mode,rollback:{from:m.to,to:m.from,expectedOriginalBlob:m.sha,mode:tree.get(m.from).mode},requiresTargetAbsent:true,immutableBytes:true}));
 const duplicates=plan.duplicateGroups.map(paths=>({sha:tree.get(paths[0]).sha,size:tree.get(paths[0]).size,paths:paths.map(path=>({path,kind:classify(path)})),decision:"PRESERVE_ALL_PENDING_ROLE_REVIEW"}));
 return {moves:review,duplicates,applyAllowed:false};
}

function migrationDeltaTextRows(rows,previous,deltaOnly){
 const prior=indexTree(previous),changed=r=>!prior.has(r.path)||prior.get(r.path).sha!==r.sha||prior.get(r.path).mode!==r.mode;
 const text=r=>/\.(md|markdown|html?|txt|json|jsonl|js|cjs|mjs|gs|py|ya?ml|toml|csv|tsv|sh|ps1|xml|svg)$/i.test(r.path)||/(?:^|\/)(?:\.gitignore|\.gitattributes|Dockerfile)$/.test(r.path);
 return rows.filter(r=>text(r)&&(!deltaOnly||changed(r)));
}
function migrationAnchorTargets(queue,tree,anchors){
 return [...new Set(queue.map(x=>x.target).filter(p=>tree.has(p)&&!anchors.has(p)&&/\.(md|markdown|html?|txt)$/i.test(p)))].sort().map(p=>tree.get(p));
}
function main(){
 const {spawnSync}=require("node:child_process"),fs=require("node:fs"),crypto=require("node:crypto"),digest=x=>crypto.createHash("sha256").update(x,"utf8").digest("hex");
 const [repo,ref,oldRef,out,mode]=process.argv.slice(2),deltaOnly=mode==="--delta-only";if(!repo||!ref||!out||mode&&!deltaOnly||deltaOnly&&(!oldRef||oldRef==="-"))throw Error("usage: node workspace_migration_u1.cjs REPO PINNED_SHA OLD_PINNED_SHA_OR_- OUTPUT_JSON [--delta-only]");
 const git=(args,input,maxBuffer=128*1024*1024)=>{const r=spawnSync("git",["-C",repo,...args],{input,maxBuffer});if(r.status!==0||r.error)throw Error("git read failed: "+args[0]);return r.stdout;};
 const pin=x=>{if(!/^[a-f0-9]{40,64}$/.test(x))throw Error("PIN_REQUIRED");if(git(["rev-parse",x+"^{commit}"]).toString().trim()!==x)throw Error("PIN_MISMATCH");return x;};
 const readTree=x=>git(["ls-tree","-r","-l","-z",pin(x)]).toString("utf8").split("\0").filter(Boolean).map(s=>{const m=s.match(/^(\d+) blob ([a-f0-9]+)\s+(\d+)\t([\s\S]+)$/);if(!m)throw Error("NON_BLOB_OR_UNSUPPORTED_TREE_ENTRY");return {mode:m[1],sha:m[2],size:Number(m[3]),path:m[4]};});
 const rows=readTree(ref),previous=oldRef&&oldRef!=="-"?readTree(oldRef):[],plan=planTree(rows,previous),tree=indexTree(rows);
 let historyEvidence=null;const ev=ACTIVE_HISTORICAL_REMOVAL,ancestor=spawnSync("git",["-C",repo,"merge-base","--is-ancestor",ev.commit,ref]);
 if(ancestor.status===0){if(git(["rev-parse",ev.commit+"^"]).toString().trim()!==ev.parent)throw Error("HISTORICAL_REMOVAL_PARENT_MISMATCH");historyEvidence={verified:true,pin:ev.parent,removalCommit:ev.commit,prefix:ev.prefix,before:indexTree(readTree(ev.parent)),after:indexTree(readTree(ev.commit))};}
 const context=auditContext(tree,plan),idx=referenceIndex(tree,context),docs=migrationDeltaTextRows(rows,previous,deltaOnly),skipped=[],audits=[],counts={},anchors=new Map,anchorQueue=[],missingCounts={},literalCounts={},patches=[],patchCounts={edits:0,held:0},literalAudit=[],roleCounts={},dispositionCounts={},anchorDispositionCounts={},literalDispositionCounts={},mixedIncoming=new Map,rootRepairCounts={proposed:0},historyRepairCounts={proposed:0},activeUnresolved=[],programLiteralReview=[],historyCandidates=[],increment=(o,k)=>{o[k]=(o[k]||0)+1;};
 let familyIndexPreview=null;const originalLineTargets=new Map;
 function readTextBatch(batch,fn,skips){batch=batch.filter(r=>{if(r.size>16*1024*1024){skips.push({path:r.path,reason:"OVERSIZED_TEXT"});return false;}return true;});if(!batch.length)return;
  const buf=git(["cat-file","--batch"],batch.map(x=>x.sha).join("\n")+"\n",Math.max(1024*1024,batch.reduce((n,x)=>n+x.size+256,0)+4096));let pos=0;
  for(const r of batch){const end=buf.indexOf(10,pos);if(end<0||buf.subarray(pos,end).toString()!==r.sha+" blob "+r.size)throw Error("BLOB_READBACK_MISMATCH");const bytes=buf.subarray(end+1,end+1+r.size);pos=end+2+r.size;if(bytes.length!==r.size||buf[pos-1]!==10)throw Error("BLOB_TRUNCATED");
   const s=bytes.toString("utf8");if(!Buffer.from(s,"utf8").equals(bytes)){skips.push({path:r.path,reason:"NON_UTF8"});continue;}fn(r,s);
  }
  if(pos!==buf.length)throw Error("BLOB_BATCH_TRAILING_BYTES");
 }
 for(let i=0;i<docs.length;i+=32)readTextBatch(docs.slice(i,i+32),(r,s)=>{
   const role=referenceSourceRole(r.path);increment(roleCounts,role);
   if(r.path==="tools/google_drive_mirror/family-source-index.json"){const index=JSON.parse(s);if(!/^[a-f0-9]{40}$/.test(index.sourceCommit||""))throw Error("FAMILY_INDEX_SOURCE_PIN");const pinnedTree=indexTree(readTree(index.sourceCommit)),sourceTreeSha=git(["rev-parse",index.sourceCommit+":小說/家庭總檔"]).toString().trim();familyIndexPreview=familyIndexRegenerationPreview(index,pinnedTree,sourceTreeSha,tree,plan);if(familyIndexPreview.status==="HOLD")throw Error("FAMILY_INDEX_PREVIEW_"+familyIndexPreview.reason); }const isDoc=/\.(md|markdown|html?|txt)$/i.test(r.path);let q={path:r.path,sourceAfter:context.map.get(r.path)||r.path,links:[],unsupported:0,anchorChecksPending:0};
   if(isDoc){q=auditDocument(r.path,s,tree,plan,context);anchors.set(r.path,anchorIndex(s));for(const l of q.links){counts[l.status]=(counts[l.status]||0)+1;
    if(l.status==="PREEXISTING_MISSING"){l.missingReview=missingReference(r.path,l,tree,context,idx);const k=l.missingReview.kind;missingCounts[k]=(missingCounts[k]||0)+1;}
    const repair=exactRootReferenceRepair(r.path,s,l,tree,context);if(repair){Object.assign(l,repair);rootRepairCounts.proposed++;}
    else {const hist=historicalActiveRepair(r.path,s,l,tree,context,historyEvidence);if(hist){Object.assign(l,hist);historyRepairCounts.proposed++;}
    else {const pinned=originalLinePinRepair(ref,r.path,s,l,tree,context,file=>{if(!originalLineTargets.has(file.sha)){let body=null;readTextBatch([file],(_,x)=>{body=x;},[]);originalLineTargets.set(file.sha,body);}return originalLineTargets.get(file.sha);});if(pinned)Object.assign(l,pinned);}}
    const use=referenceDisposition(r.path,l,context);if(repair)use.action="EXACT_ROOT_REPAIR_CANDIDATE";l.disposition=use;increment(dispositionCounts,use.role+"|"+use.action);
    if(use.role==="ACTIVE_NAVIGATION"&&l.status==="PREEXISTING_MISSING")activeUnresolved.push({source:r.path,sourceBlob:r.sha,raw:l.raw,target:l.target,reason:activeUnresolvedReason(r.path,l,tree,context,idx),start:l.start,end:l.end,applyAllowed:false});
    if(frozenReferenceRole(use.role)&&["REWRITE_PROPOSED","DIRECTORY_REVIEW"].includes(l.status))historyCandidates.push({source:r.path,link:l});
    if(l.target&&mixedRole(l.target))mixedIncoming.set(l.target,(mixedIncoming.get(l.target)||0)+1);
    if(l.fragment&&l.fragment!=="#")anchorQueue.push({source:r.path,raw:l.raw,fragment:l.fragment,target:l.target,status:l.status,role:use.role});
   }
   const patch=auditPatch(r.path,s,q,tree,digest);if(patch.edits.length||patch.held.length){patches.push(patch);patchCounts.edits+=patch.edits.length;patchCounts.held+=patch.held.length;}}
   const literals=literalReferences(r.path,s,idx,context,q.links);for(const l of literals){increment(literalCounts,l.kind);l.sourceRole=role;l.disposition=frozenReferenceRole(role)?"HISTORICAL_LITERAL_KEEP":role==="PROGRAM_OR_DATA_REVIEW"?"PROGRAM_LITERAL_CONTEXT_REVIEW":l.kind==="AFFECTED_DIRECTORY_LITERAL"?"DIRECTORY_MEMBERSHIP_REVIEW":"LITERAL_CONTEXT_REVIEW";increment(literalDispositionCounts,l.disposition);if(role==="PROGRAM_OR_DATA_REVIEW")programLiteralReview.push({source:r.path,sourceBlob:r.sha,target:l.target,start:l.start,end:l.end,reason:r.path==="tools/google_drive_mirror/family-source-index.json"&&familyIndexPreview?.outgoing.some(x=>x.path===l.target&&x.sourceIndexPinned)?"GENERATED_FAMILY_INDEX_REBUILD_REQUIRED":programLiteralRole(r.path,l,s),applyAllowed:false}); }if(literals.length)literalAudit.push({path:r.path,sha:r.sha,refs:literals});
   audits.push({path:r.path,sha:r.sha,isDoc,unsupported:q.unsupported,anchorChecksPending:q.anchorChecksPending,links:q.links.filter(x=>!["RESOLVED","EXTERNAL_OR_UNSUPPORTED"].includes(x.status))});
 },skipped);
 // Only referenced unchanged targets are hydrated; their links/literals are not rescanned.
 const hydrationSkipped=[],hydrate=deltaOnly?migrationAnchorTargets(anchorQueue,tree,anchors):[];let hydrated=0;
 for(let i=0;i<hydrate.length;i+=32)readTextBatch(hydrate.slice(i,i+32),(r,s)=>{anchors.set(r.path,anchorIndex(s));hydrated++;},hydrationSkipped);
 // Path mentions inside code, JSON, bare URLs and arbitrary prose require a separate audit.
 // No publication or source edit. Output may contain existing private-linked references: keep local/private.
 const anchorCounts={};for(const l of anchorQueue){l.result=l.status==="ORIGINAL_LINE_PIN_PROPOSED"?"ANCHOR_ORIGINAL_LINE_PIN_VERIFIED":checkAnchor(l,l.target,anchors,tree);anchorCounts[l.result]=(anchorCounts[l.result]||0)+1;increment(anchorDispositionCounts,(frozenReferenceRole(l.role)?"HISTORICAL":l.role==="ACTIVE_NAVIGATION"?"ACTIVE":"CONTEXT")+"|"+l.result);}
 const mixed=mixedReferenceCensus(tree,plan,mixedIncoming),mixedRoles={};for(const r of mixed)increment(mixedRoles,r.role);
 const activeReviewSummary={},programReviewSummary={},historySummary={},historicalNavigation=[];
 for(const x of activeUnresolved){const o=activeReviewSummary[x.source]||{};increment(o,x.reason);activeReviewSummary[x.source]=o;}
 for(const x of programLiteralReview){const o=programReviewSummary[x.source]||{};increment(o,x.reason);programReviewSummary[x.source]=o;}
 for(const x of historyCandidates){const l=x.link,result=l.fragment&&l.fragment!=="#"?checkAnchor({...l,source:x.source},l.target,anchors,tree):null,r=historicalReadRoute(ref,x.source,l,tree,context,result);if(r){historicalNavigation.push(r);increment(historySummary,r.disposition+(r.fragmentVerified?"_FRAGMENT_OK":"_ANCHOR_REVIEW"));}else increment(historySummary,"PINNED_TARGET_REVIEW");}
 const report={schema:2,ref,oldRef,files:rows.length,plan,manifest:reversibleManifest(tree,plan),review:{anchorCounts,missingCounts,literalCounts,patchCounts,roleCounts,dispositionCounts,anchorDispositionCounts,literalDispositionCounts,mixedRoles,mixed,rootRepairCounts,historyRepairCounts,activeUnresolved,programLiteralReview,historicalNavigation,familyIndexPreview,activeReviewSummary,programReviewSummary,historySummary,anchors:anchorQueue,literals:literalAudit,patches},scan:{mode:deltaOnly?"CHANGED_TEXT_ONLY":"FULL",anchorTargetsHydrated:hydrated,anchorHydrationSkipped:hydrationSkipped,textCandidates:docs.length,documentsAudited:audits.length,skipped,counts,unsupported:audits.reduce((n,x)=>n+x.unsupported,0),anchorChecksPending:audits.reduce((n,x)=>n+x.anchorChecksPending,0),audits,limitations:["Heading anchors are approximate candidates, explicit IDs exact in scanned text","Literal scanner covers known affected root paths; dynamic code, escaped strings, relative references and arbitrary text still require review","No Drive mutation or verification","No authorization"]}};
 fs.writeFileSync(out,JSON.stringify(report,null,2)+"\n",{flag:"wx"});
 console.log(JSON.stringify({status:"DRY_RUN_ONLY",ref,oldRef,delta:plan.delta,files:rows.length,classes:plan.classes,moves:plan.moves.length,holds:plan.holds.length,collisions:plan.collisions.length,duplicates:plan.duplicateGroups.length,scan:{mode:report.scan.mode,textCandidates:docs.length,documentsAudited:audits.length,skipped:skipped.length,anchorTargetsHydrated:hydrated,anchorHydrationSkipped:hydrationSkipped.length,counts,unsupported:report.scan.unsupported,anchorChecksPending:report.scan.anchorChecksPending},review:{anchorCounts,missingCounts,literalCounts,patchCounts,roleCounts,dispositionCounts,anchorDispositionCounts,literalDispositionCounts,mixedRoles,rootRepairCounts,historyRepairCounts,activeReviewSummary,programReviewSummary,historySummary,familyIndexPreview:familyIndexPreview?{status:familyIndexPreview.status,pinnedEntries:familyIndexPreview.pinnedEntries,currentEntriesBefore:familyIndexPreview.currentEntriesBefore,expectedEntriesAfterPathMoves:familyIndexPreview.expectedEntriesAfterPathMoves,removed:familyIndexPreview.removed.length,added:familyIndexPreview.added,modified:familyIndexPreview.modified,outgoing:familyIndexPreview.outgoing.length,allOutgoingPinned:familyIndexPreview.outgoing.every(x=>x.sourceIndexPinned)}:null}}));
}
if(typeof module!=="undefined"){module.exports={classify,indexTree,planTree,workspacePath,targetOf,extractLinks,auditDocument,auditContext,referenceIndex,missingReference,anchorIndex,checkAnchor,literalReferences,auditPatch,reversibleManifest,migrationDeltaTextRows,migrationAnchorTargets,mixedRole,referenceSourceRole,referenceDisposition,exactRootReferenceRepair,mixedReferenceCensus,activeUnresolvedReason,historicalReadRoute,originalLinePinRepair,programLiteralRole,historicalActiveRepair,familyIndexRegenerationPreview};if(require.main===module)main();}
