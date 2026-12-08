'use strict';
function run(V,r){
const out=[];function ok(v,n){if(!v)throw Error(n);out.push(n);}function throws(fn,n){let e=false;try{fn()}catch(_){e=true}ok(e,n);}
V.validate(r);const pid=t=>r.projects.find(p=>p.title===t).id;
const family=pid('家庭總檔'),han=pid('五部韓漫獵人世界融合（芙蘭妮雅線）'),world=pid('全球劇變末世（芙蘭妮雅線）');
const s={provider:'drive',scope:'fixture',id:'f1',version:'1',name:'芙蘭妮雅新設定'};
const rep={sha256:'a'.repeat(64),label:'raw',mime:'text/plain',bytes:42},grant={allowed:true,key:V.key(s),version:'1',sha256:rep.sha256,label:rep.label,mime:rep.mime,target:'project:'+family,registryRevision:r.revision};
const t={scope:'creative',boundProjectId:family,kind:'setting',grant,screening:{passed:true,sha256:rep.sha256,label:rep.label,mime:rep.mime},conflict:true};
const p=V.plan(r,s,t,null,'髮色白色',rep,{});
ok(p.status==='PLAN_NOT_EXECUTED'&&p.actions.some(x=>x.type==='RECORD_DIFFERENCE')&&p.actions.filter(x=>x.type==='CREATE_ONLY').every(x=>x.path.includes('/來源原件/')&&x.authority==='SOURCE_ONLY'),'setting conflict is source-only');
ok(V.plan(r,{...s,version:'2'},t,null,'',rep,{}).reason==='PUBLICATION_GRANT_REQUIRED','old grant does not authorize changed source');
ok(V.plan(r,s,{...t,grant:null},null,'',rep,{}).reason==='PUBLICATION_GRANT_REQUIRED','no grant no publication');
ok(V.plan(r,s,{...t,grant:{...grant,target:'project:'+han}},null,'',rep,{}).reason==='PUBLICATION_GRANT_REQUIRED','grant cannot cross projects');
ok(V.plan(r,s,{...t,grant:{...grant,registryRevision:r.revision+1}},null,'',rep,{}).reason==='PUBLICATION_GRANT_REQUIRED','grant cannot survive registry change');
ok(V.plan(r,s,{...t,privateData:true},null,'',rep,{}).reason==='PUBLICATION_SCREENING_REQUIRED','private source blocked');
ok(V.plan(r,s,{...t,thirdPartyOriginal:true},null,'',rep,{}).reason==='PUBLICATION_SCREENING_REQUIRED','third-party source blocked');
ok(V.plan(r,s,{...t,screening:{passed:true}},null,'',rep,{}).reason==='PUBLICATION_SCREENING_REQUIRED','screening bound to representation');
ok(V.classify(r,{...s,generated:true},t,null,'').status==='DERIVED_EXCLUDED','no derivative loop');
ok(V.classify(r,{...s,trashed:true},t,null,'').status==='KEEP_HISTORY','deletion preserves history');
ok(V.classify(r,s,{boundProjectId:han,ancestorProjectIds:[world]},null,'').reason==='CONFLICTING_PROJECTS','shared character different worldline');
ok(V.classify(r,s,{semanticCorroborated:true},{projectIds:[han],quotes:['不存在的證據']},'測試正文').reason==='UNCLASSIFIED','fabricated quote rejected');
ok(V.classify(r,s,{semanticCorroborated:true},{projectIds:[han],quotes:['原創測試正文']},'原創測試正文').projectId===han,'corroborated semantic evidence');
ok(V.classify(r,s,{}, {projectIds:[han,world],quotes:['原創測試正文']},'原創測試正文').status==='MULTI_PROJECT_REVIEW','multi-project original preserved');
const title='永夜之城',raw='《永夜之城》是本次新創小說';
const q=V.plan(r,s,{...t,grant:{...grant,target:'new:'+title},boundProjectId:null,declaration:{title,quote:raw,authorVerified:true}},null,raw,rep,{});
ok(q.actions.some(x=>x.type==='REGISTER_PROJECT'&&x.project.path==='小說/'+title)&&q.actions.some(x=>x.type==='CREATE_ONLY'&&x.path.startsWith('小說/'+title+'/')),'new named project planned');
ok(V.classify(r,s,{}, {projectIds:[],title,quotes:[raw]},raw).status==='REVIEW','model cannot create project by itself');
const n=V.register(r,title);ok(V.register(n.registry,title).created===false,'idempotent registration');
const renamed=V.rename(n.registry,n.project.id,'永夜之都');ok(V.register(renamed,title).project.id===n.project.id&&V.register(renamed,'永夜之都').project.path===n.project.path,'rename keeps stable identity');
throws(()=>V.register(r,'../evil'),'path traversal');throws(()=>V.register(r,'／evil'),'unicode path traversal');
const path=p.actions.find(x=>x.type==='CREATE_ONLY').path;
ok(V.plan(r,s,t,null,'',rep,{[path]:{sha256:rep.sha256}}).actions.some(x=>x.type==='VERIFY_EXISTING'),'rerun verifies instead of overwrite');
ok(V.plan(r,s,t,null,'',rep,{[path]:{sha256:'b'.repeat(64)}}).reason==='IMMUTABLE_COLLISION','collision cannot overwrite');
ok(V.plan(r,s,t,null,'',{...rep,bytes:25*1024*1024},{}).reason==='LARGE_TRANSPORT_REQUIRED','large file remains pending');
ok(V.plan(r,{...s,native:true},t,null,'',rep,{}).reason==='NATIVE_PRESERVATION_REQUIRED','native text is not full preservation');
const img={...rep,mime:'image/png'},it={...t,grant:{...grant,mime:img.mime},screening:{...t.screening,mime:img.mime}};
ok(V.plan(r,{...s,name:'參考圖.png'},it,null,null,img,{}).actions.some(x=>x.type==='CREATE_ONLY'&&x.path.endsWith('參考圖.png')),'image format preserved in plan');
const gs={...s,provider:'github'};
ok(V.plan(r,gs,{...it,grant:{...it.grant,key:V.key(gs)}},null,null,img,{}).status==='PLAN_NOT_EXECUTED','github identity supported by policy');
for(const [name,project] of [['方九與莉雅對話存檔_2026-11-26','方九×莉雅（改寫線）'],['異常大舞台｜方九與莉雅完整對話紀錄','方九×莉雅（改寫線）'],['塞希莉雅×十日終焉｜原著精讀筆記與創作專案總帳','十日終焉×塞希莉雅'],['晨曦_第120章','末世開店玩家線'],['晴眠蜜庭｜設定','劍與魔法酒館（暫名）'],['五部韓漫獵人世界融合（芙蘭妮雅線）｜本源設定重編','五部韓漫獵人世界融合（芙蘭妮雅線）']]){
 ok(V.hints(r,name).includes(pid(project)),'real historical filename hint: '+project+' / '+name);
}
return out;
}
if(typeof module!=='undefined'&&module.exports){module.exports=run;if(require.main===module)console.log(JSON.stringify(run(require('./policy_core.js'),require('./project_registry.json')),null,2));}
