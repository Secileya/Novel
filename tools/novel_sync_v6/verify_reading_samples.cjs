'use strict';
/* Reproducible historical source acceptance. Read only a checkout containing the
 * exact recorded Git blobs. No source prose is duplicated into this verifier.
 * node tools/novel_sync_v6/verify_reading_samples.cjs <main-snapshot-root>
 * This is static HTML/Markdown structure acceptance, never browser/render proof. */
const SAMPLE_CASES=[
 {path:"小說/方九×莉雅（改寫線）/原始對話/Drive原生來源全文/異常大舞台_方九與莉雅完整對話紀錄_2026-11-26_六輪版本.txt",blob:"53d4bfef90fef75cb0a5e197e27fbd70b7244b81",sha256:"03cebb53c82cd45b607c4d7b94c8085d7fde790853ab67e49f608293455e1e26",bytes:21231,units:7569,lines:301,kind:"conversation",roles:[{label:"使用者",kind:"user"},{label:"莉雅／回覆",kind:"assistant"}],anchors:6,speakers:12,inline:12},
 {path:"小說/方九×莉雅（改寫線）/原始對話/Drive原生來源全文/方九與莉雅對話存檔_2026-11-26.txt",blob:"0d1c5898a67075c4ffc8b2b42dcafb533dbd555b",sha256:"e6db444d7cb93041dcca71568345947eb66303ebe174feaf35b4e167f1248f38",bytes:168943,units:60572,lines:2655,kind:"conversation",roles:[{label:"你",kind:"user"},{label:"莉雅",kind:"character"},{label:"系統／AI 回覆",kind:"assistant"}],anchors:36,speakers:72,inline:0},
 {path:"小說/Backrooms：無盡層級（沈耀重寫版）/09_新版正文試寫/Gemini重修線_原文封存/第019章_貨架盡頭的獨行者、四扇門，與八樓的鏽蝕電梯.txt",blob:"8455ce1bd0beee46365269f07818363b0ec78bd3",sha256:"ea43f6453642eb65c681fb901181d12b3c88b05196d4384cc145094cf2c76959",bytes:6164,units:2120,lines:66,kind:"chapter",roles:[],anchors:1,speakers:0,inline:0}
];
function verifyV6ReadingSamples(env){
 const R=env.reader,G=env.githubReader,rows=[];
 for(const s of SAMPLE_CASES){
  const observed=env.read(s.path);
  if(!observed||typeof observed.raw!=="string"||observed.sha256!==s.sha256||observed.blob!==s.blob||observed.bytes!==s.bytes||observed.raw.length!==s.units||env.digest(observed.raw)!==s.sha256)throw Error("READING_SAMPLE_SOURCE_CHANGED: "+s.blob);
  const r=R.render(observed.raw,{objectId:"synthetic",sourceName:s.path.split("/").pop(),sourceVersion:"1",sha256:s.sha256,kind:s.kind,roles:s.roles});
  const g=G.render(observed.raw,{sourcePath:s.path,sourceBlob:s.blob,sourceSha256:s.sha256,kind:s.kind,roles:s.roles.map(x=>x.label)});
  const x=r.staticAudit;
  if(!x||x.exactSourceText!==true||x.staticStructureVerified!==true||x.lines!==s.lines||x.sourceUnits!==s.units||x.anchors!==s.anchors||(x.classes.speaker||0)!==s.speakers||(x.classes["speaker-inline"]||0)!==s.inline||r.outline.length!==s.anchors||g.outline.length!==s.anchors||r.renderVerified!==false||g.renderVerified!==false)throw Error("READING_SAMPLE_REGRESSION: "+s.blob);
  rows.push({blob:s.blob,sha256:s.sha256,bytes:s.bytes,lines:x.lines,anchors:x.anchors,speakers:s.speakers,inline:s.inline,exactSourceText:true,staticStructureVerified:true,renderVerified:false});
 }
 return {status:"HISTORICAL_SOURCE_STATIC_VERIFIED_NOT_RENDERED",samples:rows,sourceBytes:rows.reduce((n,r)=>n+r.bytes,0),sourceLines:rows.reduce((n,r)=>n+r.lines,0),overall:"PARTIAL"};
}
module.exports={SAMPLE_CASES,verifyV6ReadingSamples};
if(require.main===module){
 const fs=require("node:fs"),path=require("node:path"),crypto=require("node:crypto"),{createV6Reading,createV6GithubReading}=require("./reading.js");
 if(process.argv.length!==3)throw Error("Usage: node tools/novel_sync_v6/verify_reading_samples.cjs <main-snapshot-root>");
 const root=path.resolve(process.argv[2]),hash=(b,alg="sha256")=>crypto.createHash(alg).update(b).digest("hex");
 const result=verifyV6ReadingSamples({reader:createV6Reading(),githubReader:createV6GithubReading(),digest:s=>hash(Buffer.from(s,"utf8")),read:p=>{const b=fs.readFileSync(path.join(root,p));return {raw:b.toString("utf8"),bytes:b.length,sha256:hash(b),blob:hash(Buffer.concat([Buffer.from("blob "+b.length+"\0"),b]),"sha1")};}});
 console.log(JSON.stringify(result,null,2));
}
