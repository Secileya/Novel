'use strict';
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process'),crypto=require('node:crypto');
const sha=b=>crypto.createHash('sha256').update(b).digest('hex'),fail=m=>{throw Error(m)};
const root=path.resolve(process.argv[2]),git=(...a)=>cp.execFileSync('git',a,{cwd:root,maxBuffer:64*1024*1024}),head=git('rev-parse','HEAD').toString().trim();
const source=fs.readFileSync(path.join(__dirname,'reading.js'),'utf8');
const {R,plan}=new Function(source+'\nreturn {R:createV6Reading(),plan:v6ReadingPagePlan10};')();
const files=git('ls-tree','-r','-l','-z','HEAD','小說').toString('utf8').split('\0').filter(Boolean).map(x=>{const [meta,p]=x.split('\t'),[mode,type,blob,size]=meta.trim().split(/\s+/);return {mode,type,blob,size:Number(size),path:p};}).filter(x=>x.type==='blob'&&x.mode==='100644');
const selected=[
 {kind:'chapter',tag:'largest-novel',file:files.filter(x=>x.path.endsWith('.txt')).sort((a,b)=>b.size-a.size)[0]},
 {kind:'setting',tag:'family-master',file:files.find(x=>x.path==='小說/家庭總檔/01_家庭完整角色設定總檔.md')},
 {kind:'conversation',tag:'stored-conversation',file:files.find(x=>x.path==='小說/理惠/原始對話/ChatGPT對話/完整對話文字.md')},
 {kind:'chapter',tag:'chapter-compilation',file:files.find(x=>x.path==='小說/巨構世界（法月懷造物）/待定正文/00_第01至14章_最新已套補丁候選_完整順讀合輯.md')}
];
const reports=[];
for(const {kind,tag,file} of selected){
 if(!file)fail('missing required real source '+tag);
 const original=git('cat-file','blob',file.blob);
 if(original.length!==file.size||crypto.createHash('sha1').update('blob '+original.length+'\0').update(original).digest('hex')!==file.blob)fail('blob mismatch');
 const raw=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(original);
 if(!Buffer.from(raw).equals(original))fail('utf8 mismatch');
 const pages=plan(raw),hash=crypto.createHash('sha256');let units=0,anchors=0,roles=0,maxHtml=0;
 for(const x of pages){
  const part=raw.slice(x.start,x.end),render=R.render(part,{objectId:'real_fixture',sourceName:tag,sourceVersion:'1',sha256:sha(original),kind,roles:[]});
  // Independent extraction of saved HTML source spans, not a concatenation
  // of the source slices or merely checking the renderer's success flag.
  const body=render.html.split('<main id="original-text">')[1]?.split('</main>')[0];
  if(body===undefined||!render.staticAudit.exactSourceText)fail('static source');
  const decoded=Array.from(body.matchAll(/<span class="(?:source-line[^"]*|source-eol)"[^>]*>([^<]*)<\/span>/g),m=>m[1].replace(/&(amp|lt|gt|quot|#39|#13);/g,(_,k)=>({amp:'&',lt:'<',gt:'>',quot:'"','#39':"'",'#13':'\r'})[k])).join('');
  if(decoded!==part||x.start!==units)fail('page exact mismatch');
  if(tag==='family-master'){
   const expected=part.split(/\r\n|\r|\n/).filter(line=>{const m=/^(#{1,6})[ \t]+(.+)$/.exec(line);return m&&m[2].trim()&&line.trim().length<=300;});
   if(render.outline.length!==expected.length||render.outline.some((h,i)=>h.id!=='section-'+(i+1)||h.label!==expected[i].trim()||h.level!==expected[i].match(/^#+/)[0].length))fail('setting navigation exact coverage');
  }
  units+=decoded.length;hash.update(Buffer.from(decoded));anchors+=render.outline.length;roles+=(render.html.match(/class="source-line line-heading[^"]* speaker-(?:user|assistant)"/g)||[]).length;maxHtml=Math.max(maxHtml,Buffer.byteLength(render.html));
 }
 if(units!==raw.length||hash.digest('hex')!==sha(original)||pages.length<2||maxHtml>8*1024*1024||tag==='stored-conversation'&&(roles<1||anchors<1)||tag==='chapter-compilation'&&anchors<1||tag==='family-master'&&anchors<1)fail('real page reconstruction '+tag);
 reports.push({tag,blob:file.blob,bytes:original.length,sha256:sha(original),pages:pages.length,anchors,explicitRoleHeadings:roles,maxHtmlBytes:maxHtml});
}
console.log(JSON.stringify({status:'REAL_PRIVATE_READING_STATIC_RECONSTRUCTION_VERIFIED',head,files:reports,sourceCount:reports.length,visualRenderVerified:false,cloudDestinationVerified:false,independentAiRetrievalVerified:false}));
