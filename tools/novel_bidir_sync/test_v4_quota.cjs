'use strict';
// Node-only tests. Input is the privately retained, verified V4 source.
// Usage: node test_v4_quota.cjs /path/to/Novel_V4_candidate_Code.gs
const fs=require('node:fs'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const {applyQuotaPatch}=require('./patch_v4_quota.cjs');
function test(original){
  assert.equal(crypto.createHash('sha256').update(original).digest('hex'),'423c8152b0a6a0dc7b10d9d753839b783ee640c0e4b9d7fd5b134c795d228c6b');
  const out=applyQuotaPatch(original);
  const make=new Function('Drive','PropertiesService','UrlFetchApp','ScriptApp','Utilities','LockService',out+'\nreturn {NS,nsMeta_,nsFetch_,nsRoom_,nsRun_,setIdentity(fn){nsIdentity_=fn;}};');
  let props={NOVEL_V3_RUNTIME_ENABLED:'true'},calls=0,advanced=0,mode='ok',locks=0;
  const api=make({Files:{get(id,opt){advanced++;if(mode==='missing')throw Error('File not found: '+id);if(mode==='denied')throw Error('Permission denied');return {id,version:'9223372036854775800',parents:['parent'],name:'file',mimeType:'text/plain',trashed:false,modifiedTime:'2026-12-08T08:00:00Z'};}}},
    {getScriptProperties(){return {getProperty:k=>props[k]??null,setProperty:(k,v)=>{props[k]=v;}}}},
    {fetch(){calls++;if(mode==='quota')throw Error('單日叫用下列服務的次數過多：urlfetch。');if(mode==='transient'&&calls===1)throw Error('Temporary connection error');return {getResponseCode:()=>200};}},
    {getOAuthToken:()=> 'synthetic'},{sleep:()=>{}},{getScriptLock(){return {tryLock:()=>true,releaseLock:()=>{locks++;}}}});
  const names=[];
  const check=(v,n)=>{assert.ok(v,n);names.push(n);};
  check(api.nsMeta_('fixture').version==='9223372036854775800'&&advanced===1&&calls===0,'metadata uses no UrlFetch and preserves version precision');
  mode='missing';assert.throws(()=>api.nsMeta_('fixture'),e=>e.httpStatus===404);names.push('explicit missing classification');
  mode='denied';assert.throws(()=>api.nsMeta_('fixture'),e=>e.httpStatus===undefined);names.push('permission error is not missing');
  mode='transient';calls=0;api.NS._fetchCalls=0;api.nsFetch_('https://example.invalid','get',undefined,true);
  check(calls===2&&api.NS._fetchCalls===2&&!api.NS._quotaBlocked,'transient retries counted');
  api.NS._fetchCalls=40;check(!api.nsRoom_({used:0,deadline:Date.now()+10000}),'soft work limit');
  api.nsFetch_('https://example.invalid','get',undefined,true);check(api.NS._fetchCalls===41,'in-progress operation not interrupted');
  mode='quota';calls=0;api.NS._fetchCalls=0;assert.throws(()=>api.nsFetch_('https://example.invalid','get',undefined,true));
  check(calls===1&&api.NS._quotaBlocked&&Number(props.NOVEL_V4_URLFETCH_RETRY_AT)>Date.now(),'quota cooldown persisted without retry');
  assert.throws(()=>api.nsFetch_('https://example.invalid','get',undefined,true));
  check(calls===1&&!api.nsRoom_({used:0,deadline:Date.now()+10000}),'no further requests or items');
  let identity=0;api.setIdentity(()=>identity++);const result=api.nsRun_('BOTH',()=>{throw Error('must not run');});
  check(result.status==='URLFETCH_QUOTA_BACKOFF'&&identity===0&&locks===1,'cooldown before any remote work');
  check(!api.NS._quotaBlocked&&api.NS._fetchCalls===undefined,'run-local flags cleaned');
  check(out.includes('w.verified && !w.seeded && !w.missing'),'seeded-only mappings not verified');
  return names;
}
if(require.main===module){const names=test(fs.readFileSync(process.argv[2],'utf8'));console.log(JSON.stringify({tests:names,passed:names.length,scope:'OFFLINE_MOCKS_ONLY'},null,2));}
module.exports={test};
