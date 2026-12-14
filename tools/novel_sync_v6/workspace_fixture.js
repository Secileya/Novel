/* Owner-sealed isolated workspace fixture fence and bounded evidence plan.
 * No production target, arbitrary file ID, trigger or bootstrap mutation. */
function v6WorkspaceFixtureTexts(){
 return ["V6 isolated workspace alpha","V6 isolated workspace beta","V6 isolated workspace conflict"].flatMap(x=>[x,x+"\n"]);
}
function createV6WorkspaceFixtureFence(io,b,g,cfg){
 const C=v6NativeCanonical,id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x),H=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),F="application/vnd.google-apps.folder",DOC="application/vnd.google-apps.document";
 const suffix=b?.ref?.match(/^validation\/novel-v6-workspace-([a-z0-9-]{1,60})$/)?.[1];
 if(!suffix||b.repository!=="Secileya/Novel"||b.mode!=="ISOLATED_VALIDATION_ONLY"||b.productionTarget!==false||!id(b.writerId)||!id(b.rootId)||!H(b.fixtureSeal)||g?.schema!==2||g.ownerApproved!==true||g.writerId!==b.writerId||g.mode!==b.mode||g.productionTarget!==false||C(g.binding)!==C(b)||cfg?.writerId!==b.writerId||cfg.isolated!==true||cfg.enabled!==false||cfg.publicWritesEnabled!==false||!id(cfg.bindings?.transfer?.rootId))throw Error("WORKSPACE_FIXTURE_GRANT");
 const root=cfg.bindings.transfer.rootId,layout=g.layout,fixtures=g.fixtures;
 if(!Array.isArray(layout)||layout.length!==3||layout.some((x,i)=>!x||!id(x.id)||x.name!==["V6_WORKSPACE_FIXTURE_"+suffix,"小說","測試"][i])||layout[0].id!==b.rootId||!Array.isArray(fixtures)||fixtures.length<1||fixtures.length>8||fixtures.some(x=>!x||!id(x.documentId)||!/^小說\/測試\/V6-fixture-[a-z0-9-]{1,40}\.(txt|md)$/.test(x.path)||!["DOC_TEXT_V1","DOC_MARKDOWN_V1"].includes(x.profile)||x.mime!==(x.profile==="DOC_TEXT_V1"?"text/plain":"text/markdown")||!x.path.endsWith(x.profile==="DOC_TEXT_V1"?".txt":".md")||x.name!==x.path.split("/").pop().replace(/\.(txt|md)$/,"")||x.origin!=="SYNTHETIC_BOOTSTRAP_ONLY"))throw Error("WORKSPACE_FIXTURE_LAYOUT");
 const ids=[...layout.map(x=>x.id),...fixtures.map(x=>x.documentId)],protectedIds=new Set([root]);
 function protect(x){if(!x||typeof x!=="object")return;for(const [k,v] of Object.entries(x)){if(typeof v==="string"&&(/Id$/.test(k)||k==="id"))protectedIds.add(v);else if(v&&typeof v==="object")protect(v);}}
 protect(cfg);
 if(new Set(ids).size!==ids.length||ids.some(x=>protectedIds.has(x))||new Set(fixtures.map(x=>x.path)).size!==fixtures.length||new Set(fixtures.map(x=>x.name)).size!==fixtures.length||C(g.fixtureDocumentIds)!==C(fixtures.map(x=>x.documentId))||io.digestText(C({layout,fixtures}))!==b.fixtureSeal)throw Error("WORKSPACE_FIXTURE_COLLISION_OR_SEAL");
 const texts=v6WorkspaceFixtureTexts(),hashes=new Set(texts.map(io.digestText));
 if(hashes.size!==texts.length||[...hashes].some(x=>!H(x)))throw Error("WORKSPACE_FIXTURE_HASH");
 const owner=m=>m&&m.ownedByMe===true&&m.shared===false&&m.trashed===false&&!m.driveId,same=(x,y)=>C(x)===C(y);
 function live(){if(io.current()!==true||io.noTriggers()!==true)throw Error("WORKSPACE_FIXTURE_GRANT_CHANGED");}
 function exactFolder(m,x,parent){return owner(m)&&m.id===x.id&&m.name===x.name&&m.mime===F&&same(m.parents,[parent])&&io.ownerOnly(x.id)===true;}
 function list(parent,expected){
  const r=io.list(parent);if(!r||r.complete!==true||!Array.isArray(r.items)||r.items.length!==expected.length||new Set(r.items.map(x=>x.id)).size!==r.items.length||expected.some(x=>!r.items.some(m=>m.id===x.id&&m.name===x.name&&same(m.parents,[parent])&&owner(m))))throw Error("WORKSPACE_FIXTURE_UNEXPECTED_CHILD");
 }
 function layoutNow(){
  live();const m=io.meta("root");if(!owner(m)||m.id!==root||m.mime!==F)throw Error("WORKSPACE_FIXTURE_MYDRIVE_ROOT");
  let parent=root;
  for(let i=0;i<layout.length;i++){const x=layout[i];if(!exactFolder(io.meta(x.id),x,parent))throw Error("WORKSPACE_FIXTURE_ANCESTRY");if(i>0)list(parent,[x]);parent=x.id;}
  list(parent,fixtures.map(x=>({id:x.documentId,name:x.name})));return parent;
 }
 function spec(path){const x=fixtures.find(y=>y.path===path);if(!x)throw Error("WORKSPACE_FIXTURE_PATH");return {path:x.path,profile:x.profile,mime:x.mime};}
 function entry(sp){const x=fixtures.find(y=>y.path===sp?.path);if(!x||!same(spec(x.path),sp))throw Error("WORKSPACE_FIXTURE_SPEC");return x;}
 function verify(sp){
  const x=entry(sp),parent=layoutNow(),m=io.meta(x.documentId);
  if(!owner(m)||m.id!==x.documentId||m.name!==x.name||m.mime!==DOC||m.canDownload!==true||!/^[0-9]{1,40}$/.test(m.version||"")||!same(m.parents,[parent])||io.ownerOnly(m.id)!==true||m.appProperties?.novelV6WorkspaceFixture!==b.fixtureSeal||m.appProperties?.novelV6Writer!==b.writerId||io.bootstrapProof(x,m,b)!==true)throw Error("WORKSPACE_FIXTURE_SOURCE");
  live();return {parentId:parent,documentId:m.id,version:m.version};
 }
 function observation(sp,o,side){
  const x=entry(sp);if(!o||o.verified!==true||o.path!==sp.path||o.profile!==sp.profile||!["PRESENT","ABSENT"].includes(o.state))throw Error("WORKSPACE_FIXTURE_OBSERVATION");
  if(side==="DRIVE"&&(o.state!=="PRESENT"||o.id!==x.documentId||o.parentId!==layout[2].id)||o.state==="PRESENT"&&(!o.bytes||!hashes.has(o.contentSha256)||io.digestBytes(o.bytes)!==o.contentSha256))throw Error("WORKSPACE_FIXTURE_NON_SYNTHETIC");
  return o;
 }
 function privateFolder(x){live();const m=io.meta(x);return !ids.includes(x)&&owner(m)&&m.id===x&&m.mime===F&&same(m.parents,[root])&&io.ownerOnly(x)===true;}
 function copy(k,p){
  live();const n=cfg.bindings.native,x=fixtures.find(y=>y.documentId===p?.sourceId);
  if(!x||!n||!id(k)||ids.includes(k)||p.folderId!==n.folderId||p.writerId!==b.writerId||!privateFolder(n.folderId)||!/^[0-9]{1,40}$/.test(p.sourceVersion||"")||!/^[0-9]{1,40}$/.test(p.copyVersion||"")||p.key!==io.digestText(JSON.stringify(["V6_NATIVE_COPY",n.writerId,n.rootId,n.folderId,p.sourceId,p.sourceVersion])))throw Error("WORKSPACE_FIXTURE_COPY_SCOPE");
  const m=io.meta(k);if(!owner(m)||m.id!==k||m.mime!==DOC||m.name!=="V6_NATIVE_"+p.key||m.version!==p.copyVersion||!same(m.parents,[n.folderId])||m.appProperties?.novelV6Writer!==b.writerId||m.appProperties?.novelV6Native!==p.key||io.ownerOnly(k)!==true)throw Error("WORKSPACE_FIXTURE_COPY_IDENTITY");
  return m;
 }
 return {spec,entry,verify,layoutNow,observation,privateFolder,copy,byId:k=>{const x=fixtures.find(y=>y.documentId===k);if(!x)throw Error("WORKSPACE_FIXTURE_DOC_SCOPE");return spec(x.path);},allowedDigest:h=>hashes.has(h),texts};
}
// Bounded preparation from durable receipts. Unexpected image/large revision
// manifests are held for this deliberately literal synthetic fixture.
function v6WorkspaceFixtureNativeTask(copy,tasks,records,docx){
 if(!Array.isArray(tasks)||!Array.isArray(records)||tasks.length!==records.length+1||tasks.length<3||tasks[0]?.kind!=="COPY"||tasks[1]?.kind!=="STRUCTURE"||tasks[2]?.kind!=="REVISION_INDEX"||tasks.length>35||tasks.some(x=>!["COPY","STRUCTURE","REVISION_INDEX","REVISION_DOCX"].includes(x.kind)))return {kind:"HOLD",reason:"FIXTURE_NATIVE_MANIFEST"};
 if(copy?.phase!=="COPY_OBSERVED")return tasks[0];
 for(let i=1;i<tasks.length;i++)if(records[i-1]?.phase!=="VERIFIED")return tasks[i];
 if(docx?.status!=="PRIVATE_VERIFIED")return {kind:"DOCX"};
 return {kind:"EXCHANGE"};
}
function testV6WorkspaceFixtureFence(){
 const tests=[],ok=(n,v)=>{if(!v)throw Error(n);tests.push(n)},fails=f=>{try{f();return false;}catch(_){return true;}},hash=s=>{let h=2166136261;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619);return(h>>>0).toString(16).padStart(8,"0").repeat(8);};
 function fixture(){
  const F="application/vnd.google-apps.folder",DOC="application/vnd.google-apps.document",layout=[{id:"fixture",name:"V6_WORKSPACE_FIXTURE_run"},{id:"novels",name:"小說"},{id:"tests",name:"測試"}],fixtures=[{documentId:"doc",name:"V6-fixture-a",path:"小說/測試/V6-fixture-a.txt",profile:"DOC_TEXT_V1",mime:"text/plain",origin:"SYNTHETIC_BOOTSTRAP_ONLY"}],b={repository:"Secileya/Novel",mode:"ISOLATED_VALIDATION_ONLY",productionTarget:false,writerId:"writer",rootId:"fixture",ref:"validation/novel-v6-workspace-run",fixtureSeal:hash(v6NativeCanonical({layout,fixtures}))},g={schema:2,ownerApproved:true,writerId:"writer",mode:b.mode,productionTarget:false,binding:b,layout,fixtures,fixtureDocumentIds:["doc"]},cfg={writerId:"writer",isolated:true,enabled:false,publicWritesEnabled:false,bindings:{transfer:{rootId:"root",folderId:"transfer",journalFolderId:"journal"},native:{writerId:"writer",rootId:"root",folderId:"native",journalFolderId:"nativejournal"}}};
  const base={ownedByMe:true,shared:false,trashed:false},m={root:{...base,id:"root",name:"My Drive",mime:F},fixture:{...base,...layout[0],mime:F,parents:["root"]},novels:{...base,...layout[1],mime:F,parents:["fixture"]},tests:{...base,...layout[2],mime:F,parents:["novels"]},doc:{...base,id:"doc",name:fixtures[0].name,mime:DOC,parents:["tests"],version:"1",canDownload:true,appProperties:{novelV6WorkspaceFixture:b.fixtureSeal,novelV6Writer:"writer"}},native:{...base,id:"native",name:"native",mime:F,parents:["root"]}};
  const f={m,current:true,triggers:false,proof:true,denied:"",incomplete:false},io={current:()=>f.current,noTriggers:()=>!f.triggers,meta:k=>m[k],ownerOnly:k=>k!==f.denied,list:p=>({complete:!f.incomplete,items:Object.values(m).filter(x=>x.parents?.[0]===p)}),digestText:hash,digestBytes:bs=>hash(bs.map(x=>String.fromCharCode(x)).join("")),bootstrapProof:()=>f.proof};
  f.make=()=>createV6WorkspaceFixtureFence(io,b,g,cfg);return {...f,b,g,cfg,io,state:f,sp:{path:fixtures[0].path,profile:fixtures[0].profile,mime:fixtures[0].mime}};
 }
 const f=fixture(),s=f.make(),obs=t=>({state:"PRESENT",verified:true,...f.sp,id:"doc",parentId:"tests",bytes:Array.from(t).map(c=>c.charCodeAt(0)),contentSha256:hash(t)});
 ok("exact synthetic fixture ancestry",s.verify(f.sp).documentId==="doc");ok("known synthetic bytes",s.observation(f.sp,obs(v6WorkspaceFixtureTexts()[0]),"DRIVE").id==="doc");
 ok("arbitrary content rejected",fails(()=>s.observation(f.sp,obs("private"),"DRIVE")));ok("path injection rejected",fails(()=>s.spec("小說/測試/other.txt")));
 for(const [n,change] of [["grant revoked",x=>x.state.current=false],["trigger present",x=>x.state.triggers=true],["owner-only changed",x=>x.state.denied="doc"],["source moved",x=>x.m.doc.parents=["else"]],["bootstrap proof missing",x=>x.state.proof=false],["folder renamed",x=>x.m.tests.name="other"],["incomplete listing",x=>x.state.incomplete=true],["unexpected sibling",x=>x.m.other={...x.m.doc,id:"other",name:"other"}],["tag mismatch",x=>x.m.doc.appProperties.novelV6WorkspaceFixture="other"]]){const x=fixture(),v=x.make();change(x);ok(n,fails(()=>v.verify(x.sp)));}
 const a=fixture();a.cfg.bindings.transfer.folderId="fixture";ok("runtime private scope collision",fails(()=>a.make()));
 const z=fixture();z.g.fixtures[0].name="V6-fixture-b";ok("owner seal mismatch",fails(()=>z.make()));
 const p={sourceId:"doc",sourceVersion:"1",copyVersion:"2",folderId:"native",writerId:"writer"};p.key=hash(JSON.stringify(["V6_NATIVE_COPY","writer","root","native","doc","1"]));f.m.copy={...f.m.doc,id:"copy",name:"V6_NATIVE_"+p.key,version:"2",parents:["native"],appProperties:{novelV6Writer:"writer",novelV6Native:p.key}};ok("private copy read identity",s.copy("copy",p).id==="copy");ok("private copy wrong revision rejected",fails(()=>s.copy("copy",{...p,copyVersion:"3"})));ok("fixture cannot be private copy",fails(()=>s.copy("doc",p)));
 const t=[{kind:"COPY"},{kind:"STRUCTURE"},{kind:"REVISION_INDEX"},{kind:"REVISION_DOCX",revisionId:"r"}],verified={phase:"VERIFIED"},copied={phase:"COPY_OBSERVED"};
 ok("copy first",v6WorkspaceFixtureNativeTask(null,t,[null,null,null],null).kind==="COPY");
 ok("structure next",v6WorkspaceFixtureNativeTask(copied,t,[null,null,null],null).kind==="STRUCTURE");
 ok("revision export next",v6WorkspaceFixtureNativeTask(copied,t,[verified,verified,null],null).kind==="REVISION_DOCX");
 ok("current DOCX next",v6WorkspaceFixtureNativeTask(copied,t,[verified,verified,verified],null).kind==="DOCX");
 ok("only after durable records exchange",v6WorkspaceFixtureNativeTask(copied,t,[verified,verified,verified],{status:"PRIVATE_VERIFIED"}).kind==="EXCHANGE");
 ok("image/unexpected manifest held",v6WorkspaceFixtureNativeTask(copied,[...t,{kind:"IMAGE"}],[verified,verified,verified,null],null).kind==="HOLD");
 return tests;
}
