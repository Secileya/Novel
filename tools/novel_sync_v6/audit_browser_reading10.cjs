'use strict';
/* Local browser layout probe of actual generated reading HTML. No uploads,
 * credentials, web requests to external sites, or private content in logs. */
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),cp=require('node:child_process'),crypto=require('node:crypto'),url=require('node:url');
const root=path.resolve(process.argv[2]),git=(...a)=>cp.execFileSync('git',a,{cwd:root,maxBuffer:64*1024*1024}),head=git('rev-parse','HEAD').toString().trim(),sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const src=fs.readFileSync(path.join(__dirname,'reading.js'),'utf8'),{R,plan}=new Function(src+'\nreturn {R:createV6Reading(),plan:v6ReadingPagePlan10};')();
function bin(names){for(const n of names){if(!n)continue;const p=cp.spawnSync('which',[n],{encoding:'utf8'});if(p.status===0)return p.stdout.trim();if(path.isAbsolute(n)&&fs.existsSync(n))return n;}return null;}
const driver=bin(['chromedriver',process.env.CHROMEWEBDRIVER&&path.join(process.env.CHROMEWEBDRIVER,'chromedriver')]),chrome=bin(['google-chrome','google-chrome-stable','chromium','chromium-browser']);
if(!driver||!chrome){console.log(JSON.stringify({status:'BROWSER_PROVIDER_UNAVAILABLE',head,visualRenderVerified:false,cloudDestinationVerified:false}));process.exit(1);}
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'v6-reading-browser-')),port=19551,server=cp.spawn(driver,['--port='+port,'--allowed-ips=127.0.0.1'],{stdio:'ignore'}),base='http://127.0.0.1:'+port;
let sid=null;
const pause=ms=>new Promise(r=>setTimeout(r,ms));
// Bound startup separately from page commands and identify the failed
// protocol stage without logging private paths, DOM, source text or URLs.
// Do not retry a failed browser assertion or report an unavailable browser as a pass.
let browserStage='DRIVER_START';
async function req(method,p,data,timeout=45000){
 try{
  const res=await fetch(base+p,{method,headers:{'Content-Type':'application/json'},...(data===undefined?{}:{body:JSON.stringify(data)}),signal:AbortSignal.timeout(timeout)}),x=await res.json();
  if(!res.ok||x.value?.error)throw Error('BROWSER_PROTOCOL_'+res.status);
  return x.value;
 }catch(e){const reason=e?.name==='TimeoutError'||e?.name==='AbortError'?'TIMEOUT':/^BROWSER_PROTOCOL_\d+$/.test(e?.message||'')?e.message:'TRANSPORT';throw Error('BROWSER_'+browserStage+'_'+reason);}
}
async function main(){
 for(let i=0;i<30;i++){try{if((await req('GET','/status',undefined,2000)).ready)break;}catch(_){}if(i===29)throw Error('BROWSER_DRIVER_START');await pause(200);}
 browserStage='SESSION_START';const session=await req('POST','/session',{capabilities:{alwaysMatch:{browserName:'chrome','goog:chromeOptions':{binary:chrome,args:['--headless=new','--no-sandbox','--disable-dev-shm-usage','--disable-background-networking','--disable-component-update','--no-first-run','--no-default-browser-check','--window-size=1200,900','--user-data-dir='+path.join(dir,'profile')]}}}},90000);
 sid=session.sessionId;if(!sid)throw Error('BROWSER_SESSION');const prefix='/session/'+sid,cmd=(method,p,data)=>req(method,prefix+p,data),script=(s,args=[])=>cmd('POST','/execute/sync',{script:s,args});
 const fixtures=[
 ['setting','family-master','小說/家庭總檔/01_家庭完整角色設定總檔.md'],
 ['conversation','stored-conversation','小說/理惠/原始對話/ChatGPT對話/完整對話文字.md'],
 ['chapter','chapter-compilation','小說/巨構世界（法月懷造物）/待定正文/00_第01至14章_最新已套補丁候選_完整順讀合輯.md']
 ];
 const reports=[];
 for(const [kind,tag,p] of fixtures){
  const original=git('show','HEAD:'+p),raw=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(original);if(!Buffer.from(raw).equals(original))throw Error('BROWSER_SOURCE_ENCODING');
  const sections=plan(raw),first=sections[0],part=raw.slice(first.start,first.end),render=R.render(part,{objectId:'browser_fixture',sourceName:tag,sourceVersion:'1',sha256:sha(original),kind,roles:[]}),file=path.join(dir,tag+'.html');fs.writeFileSync(file,render.html,{mode:0o600});
  for(const [width,height,mobile] of [[1200,900,false],[390,844,true]]){
   browserStage=tag.toUpperCase().replace(/-/g,'_')+'_'+width+'_METRICS';await cmd('POST','/goog/cdp/execute',{cmd:'Emulation.setDeviceMetricsOverride',params:{width,height,deviceScaleFactor:1,mobile}});
   browserStage=tag.toUpperCase().replace(/-/g,'_')+'_'+width+'_NAVIGATE';await cmd('POST','/url',{url:url.pathToFileURL(file).href});
   browserStage=tag.toUpperCase().replace(/-/g,'_')+'_'+width+'_DOM';const m=await script("const main=document.getElementById('original-text'),line=main.querySelector('.source-line'),eol=main.querySelector('.source-eol'),a=[...document.querySelectorAll('nav a')],style=getComputedStyle(line);return {viewport:innerWidth,docWidth:document.documentElement.scrollWidth,mainWidth:main.clientWidth,mainScroll:main.scrollWidth,fontPx:parseFloat(style.fontSize),linePx:parseFloat(style.lineHeight),lineDisplay:style.display,eolHidden:!eol||getComputedStyle(eol).display==='none',nav:a.length,anchors:a.every(x=>!!document.getElementById(x.getAttribute('href').slice(1))),source:[...main.querySelectorAll('.source-line,.source-eol')].map(x=>x.textContent).join(''),mobile:matchMedia('(max-width:480px)').matches,scriptNodes:document.scripts.length};");
   if(m.source!==part||m.viewport!==width||m.mobile!==mobile||m.docWidth>width+2||m.mainScroll>m.mainWidth+2||m.fontPx<(mobile?16:17)||m.linePx<25||m.lineDisplay!=='block'||!m.eolHidden||!m.anchors||m.scriptNodes!==0)throw Error('BROWSER_LAYOUT_'+tag+'_'+width);
   let settingNavigation=null;
   if(tag==='family-master'){
    browserStage='SETTING_'+width+'_NAVIGATION';settingNavigation=await script("const nav=document.querySelector('nav[aria-label=\\\"設定段落\\\"]'),details=nav?.querySelector('details'),links=[...nav?.querySelectorAll('a')||[]];if(!details||details.open||links.length<2)return null;details.querySelector('summary').click();const a=links[Math.min(2,links.length-1)],target=document.getElementById(a.hash.slice(1));const visible=a.getBoundingClientRect().height>0,opened=details.open,expandedOverflow=document.documentElement.scrollWidth>innerWidth+2;a.click();return {opened,visible,expandedOverflow,href:a.hash,target:!!target,links:links.length};");
    if(!settingNavigation||!settingNavigation.opened||!settingNavigation.visible||settingNavigation.expandedOverflow||!settingNavigation.target||settingNavigation.links!==m.nav||!/^#section-\d+$/.test(settingNavigation.href))throw Error('BROWSER_SETTING_NAVIGATION_'+width);
    const landed=await script("const target=document.getElementById(location.hash.slice(1)),r=target?.getBoundingClientRect();return {hash:location.hash,visible:!!r&&r.bottom>=0&&r.top<innerHeight};");
    if(landed.hash!==settingNavigation.href||!landed.visible)throw Error('BROWSER_SETTING_NAVIGATION_TARGET_'+width);
    await script("document.querySelector('nav details').open=false;scrollTo(0,0);return true;");
    settingNavigation.clickedAndVisible=true;
   }
   browserStage=tag.toUpperCase().replace(/-/g,'_')+'_'+width+'_SCREENSHOT';const screenshot=Buffer.from(await cmd('GET','/screenshot'),'base64');if(screenshot.length<1000||screenshot.subarray(0,8).toString('hex')!=='89504e470d0a1a0a')throw Error('BROWSER_SCREENSHOT');
   const pngWidth=screenshot.readUInt32BE(16),pngHeight=screenshot.readUInt32BE(20);if(pngWidth!==width||pngHeight!==height)throw Error('BROWSER_SCREENSHOT_SIZE');
   reports.push({tag,viewport:width,mobile,fontPx:m.fontPx,linePx:m.linePx,nav:m.nav,overflow:false,sourceDomExact:true,screenshotWidth:pngWidth,screenshotHeight:pngHeight,screenshotBytes:screenshot.length,...(settingNavigation?{settingNavigation}:{})});
  }
 }
 console.log(JSON.stringify({status:'REAL_BROWSER_LAYOUT_SMOKE_VERIFIED',head,checks:reports.length,reports,visualHumanInspectionVerified:false,cloudDestinationVerified:false,independentAiRetrievalVerified:false}));
}
main().catch(e=>{console.error(String(e.message));process.exitCode=1;}).finally(async()=>{if(sid)try{await req('DELETE','/session/'+sid,undefined,5000);}catch(_){}server.kill();fs.rmSync(dir,{recursive:true,force:true});});
