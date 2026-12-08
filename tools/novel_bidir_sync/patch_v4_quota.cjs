'use strict';
// Offline-only guarded V4 extension; never deploy automatically.
const fs=require('node:fs'),crypto=require('node:crypto');
const BASE='423c8152b0a6a0dc7b10d9d753839b783ee640c0e4b9d7fd5b134c795d228c6b';
function applyQuotaPatch(source) {
  if(source.length!==129141||source.split("\n").length!==1945)throw Error("Unexpected V4 baseline");
  let s=source;
  const rep=(a,b)=>{if(s.split(a).length!==2)throw Error("Quota patch anchor mismatch: "+a.slice(0,80));s=s.replace(a,()=>b);};
  const helpers=String.raw`// Soft item-boundary budget: do not interrupt a Git write/readback mid-transaction.
var NS_V4_FETCH_SOFT_LIMIT=40, NS_V4_QUOTA_RETRY_MS=30*60*1000;
function nsDailyFetchQuota_(e){
  var m=String(e&&e.message||e||'');
  return /url\s*fetch|urlfetch/i.test(m) && /(?:for one day|per day|daily|單日|每日|一天|单日|每天)/i.test(m);
}
function nsQuotaRecord_(e){
  if(!nsDailyFetchQuota_(e))return false;
  NS._quotaBlocked=true;
  PropertiesService.getScriptProperties().setProperty('NOVEL_V4_URLFETCH_RETRY_AT',String(Date.now()+NS_V4_QUOTA_RETRY_MS));
  return true;
}
function nsFetchRoom_(){
  return !NS._quotaBlocked && (NS._fetchCalls===undefined||NS._fetchCalls<NS_V4_FETCH_SOFT_LIMIT);
}
function nsQuotaReport_(){
  return {status:'URLFETCH_QUOTA_BACKOFF',retryNotBefore:new Date(Number(PropertiesService.getScriptProperties().getProperty('NOVEL_V4_URLFETCH_RETRY_AT')||Date.now())).toISOString(),urlFetchCalls:NS._fetchCalls||0};
}
`;
  rep("function nsFetch_(url, method, body, google) {",helpers+"\nfunction nsFetch_(url, method, body, google) {\n  if(NS._quotaBlocked)throw Error('Daily urlfetch quota backoff');");
  rep("    try { r = UrlFetchApp.fetch(url, options); code = r.getResponseCode(); }\n    catch (transportError) {","    if(NS._fetchCalls!==undefined)NS._fetchCalls++;\n    try { r = UrlFetchApp.fetch(url, options); code = r.getResponseCode(); }\n    catch (transportError) {\n      if(nsQuotaRecord_(transportError))throw transportError;");
  rep("function nsMeta_(id) {\n  return JSON.parse(nsFetch_('https://www.googleapis.com/drive/v3/files/' + encodeURIComponent(id) +\n    '?fields=id,name,mimeType,modifiedTime,size,version,trashed,parents', 'get', undefined, true).getContentText());\n}",String.raw`function nsMeta_(id) {
  // The manifest already enables Drive v3; avoid consuming UrlFetch quota for metadata.
  try {
    var m=Drive.Files.get(id,{fields:'id,name,mimeType,modifiedTime,size,version,trashed,parents',supportsAllDrives:true});
    if(!m||m.id!==id||m.version===undefined||m.version===null)throw Error('Incomplete Drive metadata');
    return m;
  } catch(e) {
    // Only a provider's explicit not-found result is compatible with the existing 404 handling.
    if(Number(e.code)===404||Number(e.statusCode)===404||/File not found:/i.test(String(e.message||'')))e.httpStatus=404;
    throw e;
  }
}`);
  rep("function nsRoom_(c) { return c.used < NS.filesPerRun && Date.now() < c.deadline; }","function nsRoom_(c) { return nsFetchRoom_() && c.used < NS.filesPerRun && Date.now() < c.deadline; }");
  rep("  var c;\n  try {\n    nsIdentity_(); c = nsLoad_();","  var c;\n  try {\n    var retryAt=Number(PropertiesService.getScriptProperties().getProperty('NOVEL_V4_URLFETCH_RETRY_AT')||0);\n    if(Date.now()<retryAt)return nsQuotaReport_();\n    NS._quotaBlocked=false; NS._fetchCalls=0;\n    nsIdentity_(); c = nsLoad_();");
  rep("    var result = fn(c);\n    c.state.lastRun.status = 'CHECKPOINTED'; c.state.lastRun.result = result;","    var result = fn(c);\n    c.state.lastRun.urlFetchCalls=NS._fetchCalls;\n    if(NS._quotaBlocked){c.state.lastRun.status='URLFETCH_QUOTA_BACKOFF';c.state.lastRun.result=result;nsSave_(c);return nsQuotaReport_();}\n    c.state.lastRun.status = 'CHECKPOINTED'; c.state.lastRun.result = result;");
  rep("    if (c) { c.state.lastRun.status = 'FAILED'; c.state.lastRun.error = e.message; nsSave_(c); }\n    throw e;\n  } finally { lock.releaseLock(); }","    if (c) { c.state.lastRun.status = NS._quotaBlocked?'URLFETCH_QUOTA_BACKOFF':'FAILED'; c.state.lastRun.error = e.message; c.state.lastRun.urlFetchCalls=NS._fetchCalls; nsSave_(c); }\n    if(NS._quotaBlocked)return nsQuotaReport_();\n    throw e;\n  } finally { delete NS._quotaBlocked; delete NS._fetchCalls; lock.releaseLock(); }");
  rep("  if(Date.now()+12000>=c.deadline)return {status:'V4_AUX_BUDGET_DEFERRED'};","  if(!nsFetchRoom_()||Date.now()+12000>=c.deadline)return {status:'V4_AUX_BUDGET_DEFERRED'};");
  rep("(w.verified || w.seeded) && !w.missing","w.verified && !w.seeded && !w.missing");
  rep("version:'V4-20261208-candidate'","version:'V4-20261208-quota-candidate'");
  return s;
}
function build(src,dest){const raw=fs.readFileSync(src);if(crypto.createHash('sha256').update(raw).digest('hex')!==BASE)throw Error('V4 source hash mismatch');const out=applyQuotaPatch(raw.toString('utf8'));new Function(out);fs.writeFileSync(dest,out,{flag:'wx'});return crypto.createHash('sha256').update(out).digest('hex');}
if(require.main===module){if(process.argv.length!==4)throw Error('Usage: node patch_v4_quota.cjs verified-V4.gs new-output.gs');console.log(build(process.argv[2],process.argv[3]));}
module.exports={applyQuotaPatch,build};
