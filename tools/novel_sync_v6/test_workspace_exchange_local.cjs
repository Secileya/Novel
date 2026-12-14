"use strict";
// Real local Git objects/ref CAS and real SHA-256; a simulated Drive provider.
// No Google or GitHub network calls, no author paths or real source data.
const fs=require("node:fs"),os=require("node:os"),path=require("node:path"),crypto=require("node:crypto"),{spawnSync}=require("node:child_process"),assert=require("node:assert/strict");
const root=fs.mkdtempSync(path.join(os.tmpdir(),"novel-v6-exchange-")),repo=path.join(root,"git"),index=path.join(root,"index"),ref="refs/heads/validation/novel-v6-workspace-local";
const load=(p)=>fs.readFileSync(path.join(__dirname,p),"utf8"),src=["../novel_sync_v5/checkpoint_store.js","workspace_sync_core.js","workspace_decision_queue.js","workspace_queued_writer.js","native_preservation.gs","pinned_git.js","representation_audit.gs","workspace_exchange.js","workspace_provider.js","workspace_markdown.js","workspace_new_file.js","workspace_fixture.js","workspace_acceptance.js"].map(load).join("\n");
const {S,core,makeReader,makeGit,makeJournal,makeExchange,unit,makeProvider,makeQueue,makeVersions,makeActor,makeAcceptance,fixtureStep,makeFence,texts,strictUtf8}=new Function(src+"\nreturn {S:NovelV5Store,core:createV6WorkspaceCore,makeReader:createV6WorkspaceReadBridge,makeGit:createV6PinnedGit,makeJournal:buildV6WorkspaceExchangeJournal,makeExchange:createV6WorkspaceExchange,unit:testV6WorkspaceExchange,makeProvider:createV6WorkspaceProviderExchange,makeQueue:createV6WorkspaceSyntheticQueue,makeVersions:createV6WorkspacePrivateVersions,makeActor:createV6WorkspaceAcceptanceActor,makeAcceptance:createV6WorkspaceAcceptance,fixtureStep:v6WorkspaceFixtureExecutionStep,makeFence:createV6WorkspaceFixtureFence,texts:v6WorkspaceFixtureTexts,strictUtf8:v6StrictUtf8};")();
const digest=x=>crypto.createHash("sha256").update(typeof x==="string"?x:Buffer.from(x)).digest("hex"),blob=x=>crypto.createHash("sha1").update("blob "+x.length+"\0").update(Buffer.from(x)).digest("hex");
const git=(args,input)=>{const r=spawnSync("git",["--git-dir="+repo,...args],{input,env:{...process.env,GIT_INDEX_FILE:index,GIT_AUTHOR_NAME:"Workspace Test",GIT_AUTHOR_EMAIL:"test@example.invalid",GIT_COMMITTER_NAME:"Workspace Test",GIT_COMMITTER_EMAIL:"test@example.invalid"},maxBuffer:8*1024*1024});if(r.status!==0||r.error)throw Error("local git "+args[0]+" "+String(r.stderr||r.error).slice(0,200));return r.stdout;};
const str=b=>b.toString("utf8").trim(),head=()=>str(git(["rev-parse",ref])),clean=o=>{const z={...o};delete z.bytes;return z;};
const C=S.canonical,zero="0".repeat(40),binding={mode:"ISOLATED_VALIDATION_ONLY",productionTarget:false,writerId:"testwriter",rootId:"testroot",ref:ref.slice(11)},spec={path:"小說/測試/正文.txt",profile:"RAW_BYTES",mime:"text/plain"};
const DOC="application/vnd.google-apps.document";let checks=0,driveWrites=0,gitWrites=0;
const ok=(name,v)=>{assert.ok(v,name);checks++;};
const writeGit=(p,bytes,expected,key)=>{
 git(["read-tree",expected]);
 const sha=str(git(["hash-object","-w","--stdin"],Buffer.from(bytes)));
 git(["update-index","-z","--index-info"],Buffer.from("100644 "+sha+"\t"+p+"\0"));
 const tree=str(git(["write-tree"])),commit=str(git(["commit-tree",tree,"-p",expected,"-m",key]));
 git(["update-ref",ref,commit,expected]);return commit;
};
try{
 fs.mkdirSync(repo);const init=spawnSync("git",["init","--bare","--object-format=sha1",repo]);assert.equal(init.status,0);
 git(["read-tree","--empty"]);const t=str(git(["write-tree"])),c=str(git(["commit-tree",t,"-m","isolated fixture"]));git(["update-ref",ref,c,zero]);
 const get=p=>{
  if(p==="/git/ref/heads/main")return {ref:"refs/heads/main",object:{type:"commit",sha:head()}}; // test-only adapter, mapped to isolated ref
  const key=p.split("/").pop();
  if(p.startsWith("/git/commits/"))return {sha:key,tree:{sha:str(git(["rev-parse",key+"^{tree}"]))}};
  if(p.startsWith("/git/trees/"))return {sha:key,truncated:false,tree:git(["ls-tree","-l","-z",key]).toString("utf8").split("\0").filter(Boolean).map(s=>{const m=s.match(/^(\d+) (\w+) ([a-f0-9]{40})\s+(\d+|-)\t([\s\S]+)$/);assert.ok(m);return {mode:m[1],type:m[2],sha:m[3],...(m[4]==="-"?{}:{size:Number(m[4])}),path:m[5]};})};
  throw Error("unexpected Git path");
 };
 const g=makeGit({repository:"Secileya/Novel",maxBytes:1024*1024,get,gitBytes:sha=>Array.from(git(["cat-file","blob",sha])),gitBlob:blob,digestBytes:digest,reserve:()=>{}});
 let row=null,version=0,driveProof=null,crash=false,derived=false,collision=false,raceRead=false,readMethod=null,incomplete=false;
 const name=sp=>sp.path.split("/").pop(),own=()=>({trashed:false,ownedByMe:true,shared:false,canDownload:true,parents:["p"]});
 function setDrive(bytes,n="正文.txt",mime="text/plain"){row={...own(),id:"doc",name:n,mime,version:String(++version),size:String(bytes.length),sha256Checksum:digest(bytes),bytes:Array.from(bytes)};}
 const meta=()=>row?Object.fromEntries(Object.entries(row).filter(([k])=>k!=="bytes")):null;
 const placement={verifyReadParent:()=>"p",children:(parent,n)=>({complete:!incomplete,items:row&&row.name===n?[meta(),...(collision?[{...meta(),id:"other"}]:[])]:[]})};
 const privateIO={meta:()=>meta(),privateOwnerOnly:()=>true,readSource:(m,rep)=>{readMethod=rep.method+":"+rep.mime;if(raceRead)row.version=String(++version);return row.bytes.slice();}};
 const reader=makeReader({git:g,placement,privateIO,digestBytes:digest,maxBytes:1024*1024,isDerived:()=>derived});
 const dir=path.join(root,"journal");fs.mkdirSync(dir);
 let seq=0,locked=false;
 const storage={digest,lock:f=>{assert.equal(locked,false);locked=true;try{return f();}finally{locked=false;}},head:k=>{const file=path.join(dir,"head_"+k);return fs.existsSync(file)?JSON.parse(fs.readFileSync(file,"utf8")):null;},setHead:(k,v)=>{const file=path.join(dir,"head_"+k);fs.writeFileSync(file+".tmp",JSON.stringify(v));fs.renameSync(file+".tmp",file);},put:(scope,raw)=>{const id="obj"+(++seq);fs.writeFileSync(path.join(dir,id),raw,{flag:"wx"});return id;},get:id=>fs.readFileSync(path.join(dir,id),"utf8")};
 const preserve=path.join(root,"preserve");fs.mkdirSync(preserve);
 const io={journal:makeJournal(S,storage,binding),readDrive:reader.drive,readGit:reader.git,digestBytes:digest,digestText:digest,checkIsolation:(b,sp)=>b.ref===binding.ref&&b.rootId===binding.rootId&&sp.path.startsWith("小說/測試/"),supportsAtomicCAS:()=>true,
  preserveBoth:(key,d,g)=>{for(const [side,o] of [["drive",d],["git",g]])if(o.state==="PRESENT"){const f=path.join(preserve,key+"_"+side);if(!fs.existsSync(f))fs.writeFileSync(f,Buffer.from(o.bytes),{flag:"wx"});assert.equal(digest(fs.readFileSync(f)),o.contentSha256);}return {verified:true,key,driveSha256:d.contentSha256||null,gitSha256:g.contentSha256||null};},
  dispatchCAS:(i,bytes)=>{const sp={path:i.path,profile:i.source.profile,mime:i.source.profile==="DOC_MARKDOWN_V1"?"text/markdown":"text/plain"};if(i.direction==="D2G"){assert.equal(C(clean(reader.git(sp))),C(i.destination));writeGit(i.path,bytes,i.destination.commit,i.key);gitWrites++;}else{assert.equal(C(clean(reader.drive(spec))),C(i.destination));setDrive(bytes);driveWrites++;driveProof={key:i.key,observed:clean(reader.drive(spec))};}if(crash)throw Error("lost response");},
  verifyDispatch:(i,to)=>{if(i.direction==="D2G"){const key=str(git(["show","-s","--format=%B",to.commit])),parent=str(git(["rev-parse",to.commit+"^"]));return key===i.key&&parent===i.destination.commit?{verified:true,operationKey:key}:null;}return driveProof?.key===i.key&&C(driveProof.observed)===C(to)?{verified:true,operationKey:i.key}:null;}
 };
 const run=()=>makeExchange(core(),io).run(spec,binding);
 ok("unit regression",unit(S).length>=31);
 ok("verified absence includes actual Git head and Drive parent",reader.git(spec).commit===head()&&reader.drive(spec).parentId==="p");
 setDrive(Buffer.from([239,187,191,65,13,10]));ok("new Drive exact BOM/CRLF bytes written to actual isolated Git",run().status==="ISOLATED_EXCHANGE_VERIFIED"&&gitWrites===1&&Buffer.from(reader.git(spec).bytes).equals(Buffer.from(row.bytes)));
 ok("no echo",run().status==="NOOP"&&gitWrites===1&&driveWrites===0);
 writeGit(spec.path,Buffer.from("Git 編輯\n"),head(),"external git edit");
 ok("Git edit propagated to same simulated Drive ID",run().status==="ISOLATED_EXCHANGE_VERIFIED"&&row.id==="doc"&&driveWrites===1&&Buffer.from(row.bytes).toString()==="Git 編輯\n");
 setDrive(Buffer.from("Drive 編輯\n"));crash=true;assert.throws(run,/lost response/);crash=false;
 io.journal=makeJournal(S,storage,binding);
 ok("recover actual Git commit after lost response, no duplicate commit",run().status==="ISOLATED_EXCHANGE_VERIFIED"&&gitWrites===2);
 ok("second recovery no echo",run().status==="NOOP"&&gitWrites===2);
 setDrive(Buffer.from("Drive conflict"));writeGit(spec.path,Buffer.from("Git conflict"),head(),"concurrent edit");
 const before=head(),dBefore=Buffer.from(row.bytes);ok("concurrent conflict preserved without overwrite",run().status==="CONFLICT_PRESERVED"&&head()===before&&Buffer.from(row.bytes).equals(dBefore));
 ok("conflict idempotent",run().status==="CONFLICT_ALREADY_PRESERVED");
 collision=true;assert.throws(()=>reader.drive(spec),/COLLISION/);collision=false;checks++;
 incomplete=true;assert.throws(()=>reader.drive(spec),/INCOMPLETE/);incomplete=false;checks++;
 raceRead=true;assert.throws(()=>reader.drive(spec),/CHANGED/);raceRead=false;checks++;
 derived=true;assert.throws(()=>reader.drive(spec),/SOURCE_REVIEW/);derived=false;checks++;
 const native={...spec,profile:"DOC_TEXT_V1"};setDrive(Buffer.from("原生文字\n"),"正文",DOC);
 ok("native text read uses exact export, preservation remains required",reader.drive(native).nativePreservationRequired===true&&readMethod==="EXPORT:text/plain"&&reader.drive(native).contentSha256===digest(row.bytes));
 const md={...spec,path:"小說/測試/正文.md",profile:"DOC_MARKDOWN_V1",mime:"text/markdown"};ok("native Markdown direct exact export mapping",reader.drive(md).nativePreservationRequired===true&&readMethod==="EXPORT:text/markdown"&&reader.drive(md).contentSha256===digest(row.bytes));
 assert.throws(()=>reader.drive({...md,mime:"text/plain"}),/UNSUPPORTED/);checks++;
 const runNative=()=>makeExchange(core(),io).run(md,binding);
 ok("new native export without preservation cannot write Git",runNative().reason==="NATIVE_PRESERVATION_WITNESS_REQUIRED");
 // This is a simulated provider's preservation witness, not a live native copy.
 // The content digest, version and actual Git blob are independently checked.
 io.nativePreservationWitness=(sp,o)=>({verified:true,sourceId:o.id,sourceVersion:o.version,profile:o.profile,exportSha256:o.contentSha256,evidenceSha256:digest("synthetic native proof "+o.version),nativeOriginalVerified:true,structureVerified:true,attachmentsVerified:true,revisionCoverageDocumented:true});
 const nativeBytes=Buffer.from(row.bytes);
 ok("native Markdown projection exact actual local Git blob after preservation gate",runNative().status==="ISOLATED_EXCHANGE_VERIFIED"&&Buffer.from(reader.git(md).bytes).equals(nativeBytes)&&gitWrites===3);
 ok("native projection no echo",runNative().status==="NOOP"&&gitWrites===3);
 writeGit(md.path,Buffer.from("# Git edit\n"),head(),"native Git edit");
 ok("native Git to Docs update is held without revision adapter",runNative().reason==="NATIVE_EXCHANGE_REQUIRES_PRESERVATION_AND_REVISION_ADAPTER"&&Buffer.from(row.bytes).equals(nativeBytes));

 const old=head();writeGit(spec.path,Buffer.from("CAS newer"),old,"newer");assert.throws(()=>writeGit(spec.path,Buffer.from("stale"),old,"stale"),/update-ref/);ok("actual stale Git ref CAS rejected",head()!==old&&Buffer.from(reader.git(spec).bytes).toString()==="CAS newer");
 ok("no production branch or remote",str(git(["for-each-ref","--format=%(refname)","refs/heads"]))===ref&&str(git(["remote"]))==="");
 console.log(JSON.stringify({status:"U2_LOCAL_GIT_WORKSPACE_EXCHANGE_PASS",checks,actualGitExchangeWrites:gitWrites,simulatedDriveWrites:driveWrites,preservedObjects:fs.readdirSync(preserve).length,remoteWrites:0,actualDriveWrites:0,qualification:"actual local Git ref CAS, file-backed checkpoint journal and simulated Drive; native Markdown projection to local Git with simulated preservation witness; native Drive mutation held"}));

 // Full acceptance scenario through the actual isolated provider adapters.
 // Git REST protocol responses are backed by real local Git objects; Docs,
 // native evidence and owner grant are synthetic, never an actual cloud claim.
 const acceptanceRef="refs/heads/validation/novel-v6-workspace-local-acceptance",acceptanceBranch=acceptanceRef.slice(11),baseCommit=head(),sp={path:"小說/測試/V6-fixture-local-acceptance.txt",profile:"DOC_TEXT_V1",mime:"text/plain"},fileName="V6-fixture-local-acceptance",encode=s=>Array.from(Buffer.from(s,"utf8")),alpha=texts()[1],F="application/vnd.google-apps.folder";
 git(["update-ref",acceptanceRef,baseCommit,zero]);
 const ah=()=>str(git(["rev-parse",acceptanceRef])),layout=[{id:"fixture",name:"V6_WORKSPACE_FIXTURE_local-acceptance"},{id:"novels",name:"小說"},{id:"tests",name:"測試"}],fixtures=[{documentId:"doc",name:fileName,...sp,origin:"SYNTHETIC_BOOTSTRAP_ONLY"}],b={repository:"Secileya/Novel",writerId:"writer",rootId:"fixture",ref:acceptanceBranch,mode:"ISOLATED_VALIDATION_ONLY",productionTarget:false,fixtureSeal:digest(C({layout,fixtures}))},grant={schema:2,ownerApproved:true,writerId:"writer",mode:b.mode,productionTarget:false,binding:b,layout,fixtures,fixtureDocumentIds:["doc"]},pb={writerId:"writer",rootId:"root",folderId:"private",scope:"PRIVATE_ISOLATED",approved:true,maxBytes:10000},cfg={writerId:"writer",isolated:true,enabled:false,publicWritesEnabled:false,bindings:{transfer:pb}};
 const ar=path.join(root,"acceptance");fs.mkdirSync(ar);const readJson=f=>fs.existsSync(f)?JSON.parse(fs.readFileSync(f,"utf8")):null,writeJson=(f,x)=>{fs.writeFileSync(f+".tmp",JSON.stringify(x));fs.renameSync(f+".tmp",f);},docFile=path.join(ar,"document.json"),stateFile=path.join(ar,"state.json");
 writeJson(docFile,{text:alpha,version:"1",revision:"r1"});
 const ownBase={ownedByMe:true,shared:false,trashed:false},folder=(id,name,parent)=>({...ownBase,id,name,mime:F,...(parent?{parents:[parent]}:{})}),allMeta=()=>[folder("root","root"),folder("fixture",layout[0].name,"root"),folder("novels","小說","fixture"),folder("tests","測試","novels"),{...ownBase,id:"doc",name:fileName,mime:DOC,version:readJson(docFile).version,parents:["tests"],canDownload:true,appProperties:{novelV6WorkspaceFixture:b.fixtureSeal,novelV6Writer:b.writerId}}],ameta=k=>allMeta().find(m=>m.id===k),alist=p=>({complete:true,items:allMeta().filter(m=>m.parents?.[0]===p)});
 let acceptedGitWrites=0,acceptedDocWrites=0,lostGit=false,recoveredGit=false,acceptanceInvocations=0,acseq=0,aclock=false;
 const fence=makeFence({current:()=>true,noTriggers:()=>true,meta:ameta,ownerOnly:()=>true,list:alist,digestText:digest,digestBytes:digest,bootstrapProof:()=>true},b,grant,cfg);
 const aget=p=>{
  if(p==="/git/ref/heads/"+acceptanceBranch)return {ref:acceptanceRef,object:{type:"commit",sha:ah()}};
  const k=p.split("/").pop();
  if(p.startsWith("/git/commits/"))return {sha:k,tree:{sha:str(git(["rev-parse",k+"^{tree}"]))},parents:str(git(["show","-s","--format=%P",k])).split(" ").filter(Boolean).map(sha=>({sha})),message:str(git(["show","-s","--format=%B",k]))};
  if(p.startsWith("/git/trees/"))return get(p);
  throw Error("acceptance GET scope");
 };
 const ag=makeGit({repository:b.repository,branch:acceptanceBranch,maxBytes:4096,get:aget,gitBytes:k=>Array.from(git(["cat-file","blob",k])),gitBlob:blob,digestBytes:digest,reserve:()=>{}});
 const aw={git:ag,get:aget,maxBytes:4096,digestBytes:digest,base64:bs=>Buffer.from(bs).toString("base64"),checkIsolation:()=>true,post:(p,v)=>{
  if(p==="/git/blobs")return {sha:str(git(["hash-object","-w","--stdin"],Buffer.from(v.content,"base64")))};
  if(p==="/git/trees"){assert.equal(v.tree.length,1);const e=v.tree[0];assert.equal(e.path,sp.path);git(["read-tree",v.base_tree]);git(["update-index","-z","--index-info"],Buffer.from(e.mode+" "+e.sha+"\t"+e.path+"\0"));return {sha:str(git(["write-tree"]))};}
  if(p==="/git/commits"){const k=str(git(["commit-tree",v.tree,"-p",v.parents[0],"-m",v.message]));return aget("/git/commits/"+k);}
  throw Error("acceptance POST scope");
 },patch:(p,v)=>{assert.equal(p,"/git/refs/heads/"+acceptanceBranch);assert.equal(v.force,false);const parent=aget("/git/commits/"+v.sha).parents[0].sha;git(["update-ref",acceptanceRef,v.sha,parent]);acceptedGitWrites++;if(lostGit){lostGit=false;throw Error("local injected lost Git response");}return {ref:acceptanceRef,object:{sha:v.sha}};}};
 const document=id=>{assert.equal(id,"doc");const x=readJson(docFile);return {documentId:id,revisionId:x.revision,tabs:[{tabProperties:{tabId:"t.0"},documentTab:{body:{content:[{startIndex:1,endIndex:1+x.text.length,paragraph:{paragraphStyle:{namedStyleType:"NORMAL_TEXT",direction:"LEFT_TO_RIGHT"},elements:[{startIndex:1,endIndex:1+x.text.length,textRun:{content:x.text,textStyle:{}}}]}}]}}}]};};
 const batchUpdate=(id,p)=>{assert.equal(id,"doc");const x=readJson(docFile);assert.equal(p.writeControl.requiredRevisionId,x.revision);let t=x.text;for(const r of p.requests){if(r.deleteContentRange){const {startIndex,endIndex}=r.deleteContentRange.range;t=t.slice(0,startIndex-1)+t.slice(endIndex-1);}else{const {index}=r.insertText.location;t=t.slice(0,index-1)+r.insertText.text+t.slice(index-1);}}const version=String(Number(x.version)+1),revision="r"+version;writeJson(docFile,{text:t,version,revision});acceptedDocWrites++;return {documentId:id,writeControl:{requiredRevisionId:revision}};};
 const areader=makeReader({git:ag,placement:{verifyReadParent:()=>fence.verify(sp).parentId,childrenByNames:(p,names)=>{const r=alist(p);return {...r,items:r.items.filter(m=>names.includes(m.name))};}},privateIO:{meta:ameta,privateOwnerOnly:()=>true,readSource:()=>encode(readJson(docFile).text)},digestBytes:digest,maxBytes:4096,isDerived:()=>false}),adrive=()=>fence.observation(sp,areader.drive(sp),"DRIVE"),agit=()=>fence.observation(sp,areader.git(sp),"GIT");
 const astorage={digest,lock:fn=>{assert.equal(aclock,false);aclock=true;try{return fn();}finally{aclock=false;}},head:k=>readJson(path.join(ar,"head_"+k)),setHead:(k,v)=>writeJson(path.join(ar,"head_"+k),v),put:(scope,raw)=>{const k="journal"+(++acseq);fs.writeFileSync(path.join(ar,k),raw,{flag:"wx"});return k;},get:k=>fs.readFileSync(path.join(ar,k),"utf8")};
 const aprivate={held:()=>aclock,checkBinding:()=>true,digestText:digest,digestBytes:digest,allocateId:()=>"private"+(++acseq),privateOwnerOnly:()=>true,readPrivate:k=>{const m=readJson(path.join(ar,k+".json"));return m?{meta:m,bytes:Array.from(fs.readFileSync(path.join(ar,k+".bin")))}:null;},createPrivate:(j,bs,p)=>{fs.writeFileSync(path.join(ar,j.objectId+".bin"),Buffer.from(bs),{flag:"wx"});writeJson(path.join(ar,j.objectId+".json"),{...ownBase,id:j.objectId,name:j.name,mime:j.mime,version:"1",parents:[p.folderId],appProperties:{novelV6Writer:p.writerId,novelV6Intent:j.key}});}};
 const key=digest(C([b.writerId,b.rootId,b.ref,sp.path,sp.profile])),initial={documentId:"doc",initialVersion:"1",initialRevisionId:"r1",initialSha256:digest(alpha)},preparedVersions=new Set();
 function acceptanceStep(){
  acceptanceInvocations++;const j=makeJournal(S,astorage,b),observe=()=>({d:adrive(),g:agit(),row:j.lock(()=>j.get(key))}),scope=()=>fence.verifySource(sp).documentId==="doc",currentDrive=o=>scope()&&o.id==="doc"&&o.version===readJson(docFile).version,versions=makeVersions(S,aprivate,pb,j),witness=(sp,o)=>({verified:true,sourceId:o.id,sourceVersion:o.version,profile:sp.profile,exportSha256:o.contentSha256,evidenceSha256:digest("simulated witness "+o.version),nativeOriginalVerified:true,structureVerified:true,attachmentsVerified:true,revisionCoverageDocumented:true,fresh:()=>currentDrive(o)});
  const queue=makeQueue(S,{...astorage,current:scope,allowed:(spec,h)=>fence.allowedDigest(h),digestBytes:digest},b,sp);
  const engine=makeProvider(S,{admit:queue.admit,staged:true,verifyPreserved:versions.verify,gitWriter:aw,docsWriter:{document,batchUpdate,digestText:digest,digestBytes:digest,currentDrive,checkIsolation:scope},journal:j,readDrive:adrive,readGit:agit,nativePreservationWitness:witness,checkIsolation:scope,digestBytes:digest,digestText:digest,preserveBoth:versions.preserve},b);
  const actor=makeActor({spec:sp,binding:b,digestText:digest,digestBytes:digest,encode,gitWriter:aw,document,batchUpdate,observe,valid:()=>true,reserve:()=>{}});
  return makeAcceptance({spec:sp,binding:b,documentId:"doc",initial,baseCommit,digestText:digest,digestBytes:digest,encode,observe,valid:()=>true,readState:()=>readJson(stateFile),writeState:s=>writeJson(stateFile,s),run:o=>fixtureStep({exchange:()=>engine.run(sp,b),counts:()=>({}),prepare:d=>{if(!preparedVersions.has(d.version)){preparedVersions.add(d.version);return {status:"WORKSPACE_FIXTURE_PREPARATION_STEP",task:"SIMULATED_NATIVE_EVIDENCE"};}return {status:"WORKSPACE_FIXTURE_READY_TO_EXCHANGE"};}},o),actor,receipt:r=>j.lock(()=>j.readReceipt(r)),verifyConflict:(k,d,g)=>j.lock(()=>versions.verify(k,d,g))}).step();
 }
 let done;
 for(let i=0;i<100;i++){
  if(readJson(stateFile)?.stage===2&&!recoveredGit){lostGit=true;recoveredGit=true;assert.throws(acceptanceStep,/local injected lost Git response/);const old=acceptedGitWrites;const q=acceptanceStep();ok("lost actor response recovered from exact real Git commit",q.status==="WORKSPACE_ACCEPTANCE_PROGRESS"&&acceptedGitWrites===old);}
  done=acceptanceStep();assert.ok(!done.status.includes("REVIEW")&&done.step!=="HOLD",JSON.stringify(done));if(done.status==="WORKSPACE_ACCEPTANCE_LITERAL_SCENARIO_VERIFIED")break;
 }
 ok("real local Git + simulated Docs twelve-stage acceptance",done?.status==="WORKSPACE_ACCEPTANCE_LITERAL_SCENARIO_VERIFIED"&&readJson(stateFile).completed.length===12);
 ok("same simulated Docs ID and exactly expected writes",acceptedGitWrites===4&&acceptedDocWrites===3&&adrive().id==="doc");
 ok("real local Git changed only synthetic target path",git(["diff","--name-only","-z",baseCommit,ah()]).toString("utf8")===sp.path+"\0");
 ok("final conflict original bytes remain on both sides",strictUtf8(adrive().bytes)===texts()[3]&&strictUtf8(agit().bytes)===texts()[5]);
 const beforeReplay=ah(),beforeDoc=readJson(docFile),beforeState=readJson(stateFile);ok("completed acceptance reentry no write",acceptanceStep().status==="WORKSPACE_ACCEPTANCE_LITERAL_SCENARIO_VERIFIED"&&ah()===beforeReplay&&C(readJson(docFile))===C(beforeDoc)&&C(readJson(stateFile))===C(beforeState));
 ok("no remote or production ref in provider acceptance",str(git(["remote"]))===""&&str(git(["for-each-ref","--format=%(refname)","refs/heads"])).split("\n").sort().join("\n")===[ref,acceptanceRef].sort().join("\n"));
 const queueState=S.build(astorage,"v6_workspace_synthetic_dispatch").load().state;assert.equal(Object.values(queueState.rows).length,1);assert.equal(Object.values(queueState.rows)[0].action,"CONFLICT_KEEP_BOTH");
 console.log(JSON.stringify({status:"U2_LOCAL_PROVIDER_ACCEPTANCE_PASS",queuedWriter:true,phases:12,invocations:acceptanceInvocations,actualLocalGitRefWrites:acceptedGitWrites,simulatedDocsRevisionWrites:acceptedDocWrites,verifiedPrivateSnapshots:fs.readdirSync(ar).filter(n=>n.endsWith(".bin")).length,actualDriveWrites:0,remoteWrites:0,qualification:"real local Git object/tree/ref CAS, file-backed checkpoints and private snapshots; simulated Docs API, native evidence and fixture grant; not W4"}));

}finally{fs.rmSync(root,{recursive:true,force:true});}
