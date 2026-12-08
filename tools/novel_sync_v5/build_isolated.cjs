'use strict';
/* Build a minimal private Apps Script isolation package from a verified
 * V3 backup. No production schedule, folder IDs or sync state are copied.
 * Do not commit the generated package (it contains account identity).
 */
const PIN='1f661dc3a784b40cc28977ff6a30cc4f3e2727c4b5405e740023fe9aa3a17645';
const MODULES=['policy_core.js','scope_authority.js','control_state.js','transfer_executor.js','isolation_budget.js','apps_script_private_store.gs','apps_script_transport.gs'];
function build(source,modules,digest){
 if(digest(source)!==PIN)throw Error('V3 backup digest mismatch');
 const decl=source.match(/^var NS = \{[\s\S]*?^\};/m);
 if(!decl)throw Error('V3 NS declaration missing');
 const old=new Function(decl[0]+';return NS;')();
 if(old.repo!=='Secileya/Novel'||!old.account||!old.email)throw Error('V3 identity missing');
 const ns={repo:old.repo,account:old.account,email:old.email,main:'main',review:'repair/isolated-unused',maxBytes:1048576,docMime:'application/vnd.google-apps.document'};
 const extract=name=>{
  const start=source.indexOf('function '+name+'(');
  if(start<0)throw Error('missing '+name);
  const end=source.indexOf('\n}',start);
  if(end<0)throw Error('missing end '+name);
  return source.slice(start,end+2);
 };
 let fetch=extract('nsFetch_');
 const anchor="if (code < 500 && code !== 429) break;";
 if(fetch.split(anchor).length!==2)throw Error('V3 retry anchor changed');
 fetch=fetch.replace(anchor,"break;");
 fetch=fetch.replace("attempt < 3","attempt < 1").replace("r = UrlFetchApp.fetch(url, options); code = r.getResponseCode();","r = novelV5Call_('fetch',()=>UrlFetchApp.fetch(url, options)); code = r.getResponseCode(); novelV5ActiveBudget_.http(code,r.getAllHeaders());");
 fetch=fetch.replace("if (options.method !== 'get' || attempt === 2) throw transportError;","throw transportError;");
 if(!fetch.includes("novelV5Call_('fetch'")||!fetch.includes("attempt < 1")||!fetch.includes("novelV5ActiveBudget_.http"))throw Error('budget patch failed');
 const transport=['nsSha_','nsGh_','nsIdentity_','nsGitBytes_','nsDriveBytes_'].map(name=>{const code=extract(name);return name==='nsDriveBytes_'?code.replace('DriveApp.getFileById(meta.id).getBlob().getBytes()',"novelV5Call_('blob',()=>DriveApp.getFileById(meta.id).getBlob().getBytes())"):code;});
 const code=['/* PRIVATE V5 isolation bundle. NO SCHEDULE. */','var NS = '+JSON.stringify(ns)+';',fetch,...transport,...MODULES.map(n=>{if(typeof modules[n]!=='string'||!modules[n])throw Error('missing module '+n);return modules[n]})].join('\n\n');
 new Function(code);
 if(/function (syncNovelBothWays|nsRun_|nsWriteMain_|nsSnapshot_|nsForward_|nsReverse_)\s*\(/.test(code)||code.includes('ScriptApp.newTrigger'))throw Error('production function leaked into bundle');
 const manifest={timeZone:'Asia/Taipei',dependencies:{enabledAdvancedServices:[{userSymbol:'Drive',version:'v3',serviceId:'drive'}]},exceptionLogging:'STACKDRIVER',runtimeVersion:'V8'};
 return {code,manifest,sha256:digest(code),importJson:{files:[{name:'appsscript',type:'json',source:JSON.stringify(manifest,null,2)},{name:'Code',type:'server_js',source:code}]}};
}
if(typeof module!=='undefined'&&module.exports){
 module.exports={build,PIN,MODULES};
 if(require.main===module){
  const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
  const [input,outDir]=process.argv.slice(2);
  if(!input||!outDir)throw Error('Usage: node build_isolated.cjs <verified V3 Code.gs or raw export JSON> <private output directory>');
  let source=fs.readFileSync(input,'utf8');
  if(source.trimStart().startsWith('{')){const j=JSON.parse(source),f=j.files.filter(x=>x.type==='server_js');if(f.length!==1)throw Error('unexpected V3 server file count');source=f[0].source;}
  const modules=Object.fromEntries(MODULES.map(n=>[n,fs.readFileSync(path.join(__dirname,n),'utf8')]));
  const result=build(source,modules,s=>crypto.createHash('sha256').update(s).digest('hex'));
  fs.mkdirSync(outDir,{recursive:true,mode:0o700});
  for(const [name,content] of [['Code.gs',result.code],['appsscript.json',JSON.stringify(result.manifest,null,2)],['isolated-import.json',JSON.stringify(result.importJson)]])fs.writeFileSync(path.join(outDir,name),content,{mode:0o600,flag:'wx'});
  console.log(JSON.stringify({sha256:result.sha256,privateFiles:3,status:'BUILT_NOT_DEPLOYED'}));
 }
}
