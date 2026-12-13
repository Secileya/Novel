'use strict';
// Offline release assembly. No API, credentials, deployment or source mutation.
const PIN=Object.freeze({source:"053509639d169c73dc79eef42a4b02a30106d2cc",codeSha256:"952d1480c2921acf1c8484149f4d1fc867d768656f6dfecc6b22309307832336",tests:2024,modules:45});
const names=["Code1.gs","Code2.gs","Code3.gs","appsscript.json"];
function require67(ok,code){if(!ok)throw Error("V6_PACKAGE_"+code);}
function equalCounts67(a,b){return !!a&&!!b&&Object.keys(a).length===Object.keys(b).length&&Object.keys(a).every(k=>Number.isSafeInteger(a[k])&&a[k]>0&&a[k]===b[k]);}
function assembleRelease67(input,deps,pin=PIN){
 const {parts,manifestText,evidenceText,guide,built,modules}=input,{digest,verify,auditDeps}=deps;
 require67(typeof digest==="function"&&typeof verify==="function"&&typeof auditDeps?.audit==="function"&&typeof auditDeps?.mirror==="function","DEPS");
 require67(Array.isArray(parts)&&parts.length===3&&parts.every(x=>typeof x==="string"&&x.length>0)&&typeof manifestText==="string"&&typeof evidenceText==="string"&&typeof guide==="string"&&guide.length>0,"INPUT");
 const ev=JSON.parse(evidenceText),manifest=JSON.parse(manifestText),sha=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
 require67(ev.schema===1&&ev.batch===67&&ev.status==="OFFLINE_VERIFIED_NOT_DEPLOYED"&&ev.source===pin.source&&ev.codeSha256===pin.codeSha256&&ev.tests===pin.tests&&ev.modules===pin.modules&&sha(pin.codeSha256),"PIN");
 require67(Array.isArray(modules)&&modules.length===pin.modules&&new Set(modules).size===modules.length,"MODULES");
 require67(Array.isArray(ev.generatedParts)&&ev.generatedParts.length===3&&ev.generatedParts.every((p,i)=>p.path==="tools/novel_sync_v6/isolated_build/"+names[i]&&p.units===parts[i].length&&p.sha256===digest(parts[i])),"PARTS");
 require67(ev.manifestSha256===digest(manifestText)&&JSON.stringify(manifest)===JSON.stringify(built?.manifest),"MANIFEST");
 const code="/* V6 isolated candidate. No credentials or installed trigger. */\n"+parts.map(p=>p.slice(p.indexOf("\n")+1)).join("\n\n");
 require67(built?.code===code&&built.sha256===pin.codeSha256&&digest(code)===pin.codeSha256&&ev.utf16Units===code.length,"SOURCE_BUILD");
 const r=verify(parts,modules,digest,pin.codeSha256,pin.source,auditDeps);
 require67(r?.status==="OFFLINE_VERIFIED_NOT_DEPLOYED"&&r.source===pin.source&&r.sha256===pin.codeSha256&&r.total===pin.tests&&r.modules===pin.modules&&r.utf16Units===code.length&&equalCounts67(r.counts,ev.counts)&&Object.values(r.counts).reduce((a,b)=>a+b,0)===pin.tests,"REGRESSION");
 const files=Object.fromEntries(names.map((n,i)=>[n,i===3?manifestText:parts[i]]));
 files["import.json"]=JSON.stringify({files:[{name:"appsscript",type:"json",source:manifestText},...parts.map((source,i)=>({name:"Code"+(i+1),type:"server_js",source}))]});
 files["INSTALL.md"]=guide;files["acceptance.json"]=evidenceText;
 const checks=Object.entries(files).map(([n,s])=>({name:n,sha256:digest(s)}));
 require67(checks.every(x=>sha(x.sha256)),"HASH");
 files["SHA256SUMS.txt"]=checks.map(x=>x.sha256+"  "+x.name).join("\n")+"\n";
 return {files,report:r,checks};
}
function writeRelease67(fs,path,out,bundle,digest){
 const expected=[...names,"import.json","INSTALL.md","acceptance.json","SHA256SUMS.txt"],f=bundle.files;
 require67(typeof out==="string"&&out.length>0&&Object.keys(f).length===expected.length&&expected.every(n=>typeof f[n]==="string"),"OUTPUT");
 // Exclusive directory creation protects existing installations and outputs.
 // A failure leaves a partial directory, never a false completion marker.
 fs.mkdirSync(out,{recursive:false,mode:0o700});
 for(const n of expected.slice(0,-1)){const p=path.join(out,n);fs.writeFileSync(p,f[n],{encoding:"utf8",mode:0o600,flag:"wx"});require67(fs.readFileSync(p,"utf8")===f[n],"READBACK");}
 const sums=expected.slice(0,-1).map(n=>digest(fs.readFileSync(path.join(out,n),"utf8"))+"  "+n).join("\n")+"\n";
 require67(sums===f["SHA256SUMS.txt"],"SUMS");
 const marker=path.join(out,"SHA256SUMS.txt");fs.writeFileSync(marker,sums,{encoding:"utf8",mode:0o600,flag:"wx"});require67(fs.readFileSync(marker,"utf8")===sums,"MARKER_READBACK");
 return {status:"OFFLINE_PACKAGE_WRITTEN",files:expected.length,tests:bundle.report.total,source:bundle.report.source,sha256:bundle.report.sha256,deployed:false};
}
function testRelease67(){
 const tests=[],ok=(n,v)=>{if(!v)throw Error(n);tests.push(n)},fail=f=>{try{f();return false}catch(e){return true}},digest=s=>{let a=2166136261;for(let i=0;i<s.length;i++)a=Math.imul(a^s.charCodeAt(i),16777619);return(a>>>0).toString(16).padStart(8,"0").repeat(8);};
 function fixture(){
  const parts=["// header\nA","// header\nB","// header\nC"],manifest={runtimeVersion:"V8"},manifestText=JSON.stringify(manifest),code="/* V6 isolated candidate. No credentials or installed trigger. */\nA\n\nB\n\nC",pin={source:"a".repeat(40),codeSha256:digest(code),tests:3,modules:1},r={source:pin.source,sha256:pin.codeSha256,total:3,modules:1,utf16Units:code.length,status:"OFFLINE_VERIFIED_NOT_DEPLOYED",counts:{one:2,two:1}},ev={schema:1,batch:67,status:r.status,source:pin.source,codeSha256:pin.codeSha256,tests:3,modules:1,utf16Units:code.length,counts:r.counts,generatedParts:parts.map((s,i)=>({path:"tools/novel_sync_v6/isolated_build/"+names[i],units:s.length,sha256:digest(s)})),manifestSha256:digest(manifestText)};
  const x={input:{parts,manifestText,evidenceText:JSON.stringify(ev),guide:"Install private only",built:{code,sha256:pin.codeSha256,manifest},modules:["one"]},deps:{digest,verify:()=>r,auditDeps:{audit:()=>{},mirror:()=>{}}},pin,r,ev};x.run=()=>assembleRelease67(x.input,x.deps,x.pin);x.change=p=>{x.input.evidenceText=JSON.stringify({...ev,...p});};return x;
 }
 let f=fixture(),b=f.run();ok("eight allowlisted outputs",Object.keys(b.files).length===8&&b.checks.length===7);
 const imported=JSON.parse(b.files["import.json"]);ok("import keeps three files and manifest only",imported.files.length===4&&imported.files[3].source===f.input.parts[2]&&imported.files[0].name==="appsscript");
 ok("no credential file exported",!Object.keys(b.files).some(n=>/token|secret|properties/i.test(n)));
 for(const patch of [{batch:66},{source:"b".repeat(40)},{tests:4},{status:"DEPLOYED"},{manifestSha256:"x"},{utf16Units:0},{counts:{one:3}},{generatedParts:[]}]){f=fixture();f.change(patch);ok("reject altered evidence "+Object.keys(patch)[0],fail(f.run));}
 f=fixture();f.input.parts[1]+="x";ok("reject mutated part",fail(f.run));
 f=fixture();f.input.manifestText='{"runtimeVersion":"V8","extra":true}';ok("reject changed manifest",fail(f.run));
 f=fixture();f.input.built.code+="x";ok("reject mismatched reconstructed source",fail(f.run));
 f=fixture();f.deps.auditDeps=null;ok("no reduced audit suite",fail(f.run));
 f=fixture();f.deps.verify=()=>({...f.r,total:2});ok("reject missing regression",fail(f.run));
 f=fixture();f.deps.verify=()=>({...f.r,counts:{one:1,two:2}});ok("reject changed suite counts",fail(f.run));
 function disk(){const files=new Map(),d={created:false,files,failAt:null};d.fs={mkdirSync:()=>{if(d.created)throw Error("exists");d.created=true;},writeFileSync:(p,s,o)=>{if(o.flag!=="wx"||files.has(p)||p===d.failAt)throw Error("write");files.set(p,s);},readFileSync:p=>files.get(p)};d.path={join:(a,b)=>a+"/"+b};return d;}
 f=fixture();b=f.run();let d=disk();const write=()=>writeRelease67(d.fs,d.path,"out",b,digest);ok("write and read back package",write().status==="OFFLINE_PACKAGE_WRITTEN"&&d.files.size===8);ok("existing output untouched",fail(write)&&d.files.size===8);
 d=disk();d.failAt="out/Code2.gs";ok("partial write has no completed marker",fail(write)&&!d.files.has("out/SHA256SUMS.txt"));
 d=disk();const read=d.fs.readFileSync;d.fs.readFileSync=p=>p.endsWith("Code2.gs")?"changed":read(p);ok("readback mismatch no completion marker",fail(write)&&!d.files.has("out/SHA256SUMS.txt"));
 d=disk();b.files["SHA256SUMS.txt"]+="wrong";ok("checksum mismatch no marker",fail(write)&&!d.files.has("out/SHA256SUMS.txt"));
 return tests;
}
module.exports={PIN,assembleRelease67,writeRelease67,testRelease67};
if(require.main===module){
 const fs=require("node:fs"),path=require("node:path"),crypto=require("node:crypto"),digest=s=>crypto.createHash("sha256").update(s,"utf8").digest("hex");
 const selfTests=testRelease67();
 if(process.argv[2]==="--self-test"){console.log(JSON.stringify({packageTests:selfTests.length,status:"PACKAGE_SELF_TESTS_PASSED"}));}
 else{
  const out=process.argv[2];if(!out||process.argv.length!==3)throw Error("Usage: node tools/novel_sync_v6/package_release.cjs <new-output-directory> or --self-test");
  const {MODULES,buildV6}=require("./build.cjs"),{verifyV6Generated}=require("./verify_isolated.cjs"),root=path.resolve(__dirname,".."),folder=path.join(__dirname,"isolated_build"),read=p=>fs.readFileSync(p,"utf8");
  const data=Object.fromEntries(MODULES.map(p=>[p,read(path.join(root,p))])),built=buildV6(data,digest);
  const input={parts:names.slice(0,3).map(n=>read(path.join(folder,n))),manifestText:read(path.join(folder,names[3])),guide:read(path.join(folder,"INSTALL_V6.md")),evidenceText:read(path.join(__dirname,"acceptance_67_release.json")),built,modules:MODULES};
  const bundle=assembleRelease67(input,{digest,verify:verifyV6Generated,auditDeps:{audit:require("../novel_sync_v5/rule_bidirectional_audit.js").auditRuleBothWays,mirror:require("../novel_sync_v5/mirror_inventory_diff.cjs").auditInventory}});
  console.log(JSON.stringify({...writeRelease67(fs,path,path.resolve(out),bundle,digest),packageTests:selfTests.length},null,2));
 }
}
