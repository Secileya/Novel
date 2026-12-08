/* V5 portable policy core. Pure planning only; no network, writes or authority inference.
 * trusted must be produced by a trusted adapter, never by an AI response or document.
 */
var NovelV5=(function(){
'use strict';
var formats={'text/plain':'txt','text/markdown':'md','image/png':'png','image/jpeg':'jpg','image/webp':'webp','image/gif':'gif','image/svg+xml':'svg','application/pdf':'pdf','application/json':'json','application/vnd.openxmlformats-officedocument.wordprocessingml.document':'docx','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet':'xlsx','application/vnd.openxmlformats-officedocument.presentationml.presentation':'pptx'};
var copy=function(x){return JSON.parse(JSON.stringify(x));};
var norm=function(x){return String(x||'').normalize('NFKC').trim().toLowerCase();};
function segment(s){return typeof s==='string'&&s.length>0&&s.length<=160&&s===s.trim()&&!/[\/\\\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(norm(s))&&!/^\./.test(norm(s))&&!/[. ]$/.test(norm(s))&&!/^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(norm(s));}
function id(s){return typeof s==='string'&&/^[A-Za-z0-9_-]{1,160}$/.test(s);}
function digest(s){return typeof s==='string'&&/^[0-9a-f]{64}$/.test(s);}
function key(s){if(!s||!['drive','github'].includes(s.provider)||!id(s.scope)||!id(s.id))throw Error('source identity');return s.provider+':'+s.scope+':'+s.id;}
function get(r,id){return r.projects.find(function(p){return p.id===id;})||null;}
function valid(r){
 if(!r||r.schema!==1||!Array.isArray(r.projects)||!Number.isSafeInteger(r.nextId)||r.nextId<1||!Number.isSafeInteger(r.revision)||r.revision<1)throw Error('registry schema');
 var ids=new Set(),paths=new Set();
 r.projects.forEach(function(p){if(!/^p[0-9]{5,}$/.test(p.id)||ids.has(p.id)||!segment(p.title)||typeof p.path!=='string'||!p.path.startsWith('小說/')||!segment(p.path.slice(3))||paths.has(norm(p.path))||!Array.isArray(p.aliases)||p.aliases.some(function(a){return !segment(a);})||!Array.isArray(p.worldlines))throw Error('invalid or duplicate project');ids.add(p.id);paths.add(norm(p.path));});
 return r;
}
function exact(r,title){return r.projects.filter(function(p){return [p.title,p.path.slice(3)].concat(p.aliases).some(function(a){return norm(a)===norm(title);});});}
function hints(r,name){var n=norm(name);return r.projects.filter(function(p){return [p.title].concat(p.aliases).some(function(a){var k=norm(a);return n===k||n.startsWith(k)&&/^[ _｜|（(：:\-第×與.]/.test(n.slice(k.length));});}).map(function(p){return p.id;});}
function register(r,title){valid(r);if(!segment(title)||/^00_/.test(norm(title))||norm(title)==='家庭總檔')throw Error('invalid new title');var m=exact(r,title);if(m.length>1)throw Error('ambiguous title');if(m.length)return {registry:r,project:m[0],created:false};var out=copy(r),pid;do{pid='p'+String(out.nextId++).padStart(5,'0');}while(get(out,pid));var p={id:pid,title:title,path:'小說/'+title,aliases:[],worldlines:[],kind:'creative_project'};out.projects.push(p);out.revision++;return {registry:valid(out),project:p,created:true};}
function rename(r,pid,title){valid(r);if(!segment(title)||exact(r,title).some(function(p){return p.id!==pid;}))throw Error('title collision');var out=copy(r),p=get(out,pid);if(!p)throw Error('unknown project');if(p.title===title)return r;if(!p.aliases.includes(p.title))p.aliases.push(p.title);p.title=title;out.revision++;return valid(out);}
function evidence(raw,quotes){return typeof raw==='string'&&Array.isArray(quotes)&&quotes.length>0&&quotes.length<=8&&quotes.every(function(q){return typeof q==='string'&&q.trim().length>=4&&q.length<=300&&raw.includes(q);});}
function classify(r,s,t,m,raw){
 valid(r);key(s);t=t||{};
 if(s.generated||t.derived)return {status:'DERIVED_EXCLUDED'};
 if(s.trashed||t.unavailable)return {status:'KEEP_HISTORY'};
 if(t.scope==='unrelated')return {status:'NONCREATIVE_EXCLUDED'};
 var bound=t.boundProjectId,anc=t.ancestorProjectIds||[];
 if(!Array.isArray(anc)||[bound].filter(Boolean).concat(anc).some(function(i){return !get(r,i);}))return {status:'REVIEW',reason:'UNKNOWN_BINDING'};
 var modelOk=m&&Array.isArray(m.projectIds)&&m.projectIds.length>0&&m.projectIds.length<=8&&m.projectIds.every(function(i){return !!get(r,i);})&&evidence(raw,m.quotes);
 var modelIds=modelOk?Array.from(new Set(m.projectIds)):[];
 if(modelIds.length>1)return {status:'MULTI_PROJECT_REVIEW',projects:modelIds};
 var ids=Array.from(new Set(hints(r,s.name).concat(anc,bound?[bound]:[],modelIds)));
 if(ids.length>1)return {status:'REVIEW',reason:'CONFLICTING_PROJECTS',projects:ids};
 var kinds=['chapter','setting','character','research','conversation','image','attachment','mixed','unknown'];
 var kind=kinds.includes(t.kind)?t.kind:modelOk&&kinds.includes(m.kind)?m.kind:'unknown';
 if(ids.length===1&&(bound===ids[0]||t.ancestorVerified===true&&anc.includes(ids[0])||t.semanticCorroborated===true&&modelIds.includes(ids[0])))return {status:'IDENTIFIED',projectId:ids[0],kind:kind};
 var d=t.declaration;
 if(d&&d.authorVerified===true&&segment(d.title)&&evidence(raw,[d.quote])&&d.quote.includes(d.title)){
   var matches=exact(r,d.title);
   if(matches.length===1&&(!ids.length||ids[0]===matches[0].id))return {status:'IDENTIFIED',projectId:matches[0].id,kind:kind};
   if(!matches.length&&!ids.length)return {status:'NEW_PROJECT',title:d.title,kind:kind};
 }
 return {status:'REVIEW',reason:ids.length?'INSUFFICIENT_EVIDENCE':'UNCLASSIFIED',projects:ids};
}
function plan(r,s,t,m,raw,rep,dest){
 t=t||{};dest=dest||{};var k=key(s),c=classify(r,s,t,m,raw);
 if(['DERIVED_EXCLUDED','KEEP_HISTORY','NONCREATIVE_EXCLUDED'].includes(c.status))return {status:c.status,actions:[]};
 if(!rep||!digest(rep.sha256)||!segment(rep.label)||!Number.isSafeInteger(rep.bytes)||rep.bytes<0||typeof s.version!=='string'||!s.version)return {status:'PRESERVE_PENDING',actions:[{type:'PRESERVE_PRIVATE',key:k}]};
 var a=[{type:'PRESERVE_PRIVATE',key:k,version:s.version,sha256:rep.sha256,label:rep.label}];
 function hold(reason){return {status:'PRIVATE_PENDING',reason:reason,classification:c,actions:a};}
 if(!['IDENTIFIED','NEW_PROJECT'].includes(c.status))return hold(c.reason||c.status);
 // A reusable scope policy may issue per-version grants automatically. Model suggestions cannot issue them.
 var g=t.grant,scan=t.screening,target=c.projectId?'project:'+c.projectId:'new:'+norm(c.title);
 if(t.scope!=='creative'||!g||g.allowed!==true||g.key!==k||g.version!==s.version||g.sha256!==rep.sha256||g.label!==rep.label||g.mime!==rep.mime||g.target!==target||g.registryRevision!==r.revision)return hold('PUBLICATION_GRANT_REQUIRED');
 if(!scan||scan.passed!==true||scan.sha256!==rep.sha256||scan.label!==rep.label||scan.mime!==rep.mime||t.privateData||t.credentials||t.thirdPartyOriginal)return hold('PUBLICATION_SCREENING_REQUIRED');
 if(!formats[rep.mime]||!rep.bytes)return hold('UNSUPPORTED_REPRESENTATION');
 if(rep.bytes>20*1024*1024)return hold('LARGE_TRANSPORT_REQUIRED');
 if(s.native&&(!t.nativeProof||t.nativeProof.key!==k||t.nativeProof.version!==s.version||t.nativeProof.verified!==true))return hold('NATIVE_PRESERVATION_REQUIRED');
 var p=c.projectId?get(r,c.projectId):null,registration=null;
 if(!p){try{registration=register(r,c.title);p=registration.project;}catch(e){return hold('PROJECT_REGISTRY_CONFLICT');}}
 if(t.worldlineId&&!p.worldlines.some(function(w){return w.id===t.worldlineId;}))return hold('WORLDLINE_UNVERIFIED');
 var name=segment(s.name)?s.name:'來源原件',ext=formats[rep.mime];
 if(!name.toLowerCase().endsWith('.'+ext))name+='.'+ext;
 if(!segment(name))name='來源原件.'+ext;
 var path=p.path+'/來源原件/'+s.provider+'/'+s.scope+'/'+s.id+'/'+rep.sha256+'/'+rep.label+'/'+name;
 if(dest[path]&&dest[path].sha256!==rep.sha256)return hold('IMMUTABLE_COLLISION');
 if(registration&&registration.created)a.push({type:'REGISTER_PROJECT',project:p,expectedRegistryRevision:r.revision});
 a.push({type:dest[path]?'VERIFY_EXISTING':'CREATE_ONLY',path:path,expectedAbsent:!dest[path],sha256:rep.sha256,authority:'SOURCE_ONLY',projectId:p.id,worldlineId:t.worldlineId||null});
 if(t.conflict)a.push({type:'RECORD_DIFFERENCE',projectId:p.id,sourceKey:k,authority:'NOT_CANON'});
 a.push({type:'VERIFY_BYTES',path:path,sha256:rep.sha256},{type:'REFRESH_INDEX_AFTER_VERIFIED',projectId:p.id,path:path});
 return {status:'PLAN_NOT_EXECUTED',classification:c,actions:a};
}
return {validate:valid,key:key,hints:hints,register:register,rename:rename,classify:classify,plan:plan};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=NovelV5;
