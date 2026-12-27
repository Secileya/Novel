import fs from 'node:fs';import path from 'node:path';import os from 'node:os';import {createHash} from 'node:crypto';import {spawnSync,execFileSync} from 'node:child_process';import {fileURLToPath,pathToFileURL} from 'node:url';import assert from 'node:assert/strict';
import {pinnedSourceVersion,applyEvidenceRevalidations,readRevalidations,applyAttestationRevalidations,readEffectiveJson} from './來源後修_證據覆核.mjs';
import {loadLedger,loadBridge} from './AI接手_分片讀取.mjs';
const home=path.dirname(fileURLToPath(import.meta.url)),project=path.resolve(home,'../..'),repo=execFileSync('git',['rev-parse','--show-toplevel'],{cwd:home,encoding:'utf8'}).trim();
const patches=readRevalidations(home),ledger=loadLedger(home),bridge=loadBridge(home);
assert.equal(new Set(ledger.records.map(r=>r.source_path)).size,ledger.records.length);
for(const p of patches)for(const x of p.attestation_replacements){
 const actual=ledger.records.find(r=>r.source_path===x.path);assert(actual);
 const latest=patches.flatMap(p=>p.attestation_replacements).filter(r=>r.path===x.path).at(-1);
 let expected=latest.record.git_blob_sha;
 for(const migration of patches.flatMap(q=>[...(q.anchor_migrations||[]),...(q.line_replacements||[])])){
  if(migration.path===x.path&&migration.from_sha===expected)expected=migration.to_sha;
 }
 assert.equal(actual.git_blob_sha,expected); // allow later exact source SHA/line migrations after historical attestation, not arbitrary drift
 for(const dep of actual.semantic_quality_v2?.dependency_impact_review||[])for(const e of dep.evidence||[]){
  const b=fs.readFileSync(path.join(project,e.source_path)),hash=createHash('sha1').update(Buffer.from('blob '+b.length+'\0')).update(b).digest('hex');
  assert.equal(hash,e.git_blob_sha);assert(b.toString('utf8').split(/\r?\n/)[e.line-1]?.includes(e.quote));
 }
 const missing={records:[{...x.record,git_blob_sha:'0'.repeat(40)}]};assert.throws(()=>applyAttestationRevalidations(missing,home),/base does not match/);
}
const b=JSON.parse(fs.readFileSync(path.join(home,'AI接手_工作板.json'))),claims=b.audited_batch_paths.flatMap(p=>readEffectiveJson(path.basename(p),home).records);
for(const c of claims){const g=bridge.records.find(x=>x.audit_id===c.id);assert(g);assert.equal(g.primary_source_anchor.git_blob_sha,c.evidence[0].git_blob_sha);assert.equal(g.primary_source_anchor.line,c.evidence[0].line);}
if(process.argv.includes('--negative-test')){
 const tmp=fs.mkdtempSync(path.join(repo,'.audit-revalidation-test-')),fixtureHome=path.join(tmp,'project','00_分類導航','設定關聯引擎'),fixtureProject=path.resolve(fixtureHome,'../..');fs.mkdirSync(fixtureHome,{recursive:true});
 const name='20261110_fixture.json',mod=pathToFileURL(path.join(home,'來源後修_證據覆核.mjs')).href;
 const hash=b=>createHash('sha1').update(Buffer.from('blob '+b.length+'\0')).update(b).digest('hex');
 function check(change,pass=false,wrongSHA=false){
  const p=structuredClone(patches[0]);change(p);
  for(const m of patches[0].anchor_migrations){const f=path.join(fixtureProject,m.path);fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,pinnedSourceVersion(m.path,m.to_sha,home));}
  const bytes=Buffer.from(JSON.stringify(p));fs.writeFileSync(path.join(fixtureHome,name),bytes);fs.writeFileSync(path.join(fixtureHome,'AI接手_增量分片清單.json'),JSON.stringify({revalidations:[{path:name,git_blob_sha:wrongSHA?'0'.repeat(40):hash(bytes)}]}));
  const r=spawnSync(process.execPath,['--input-type=module','-e',`import {readRevalidations} from ${JSON.stringify(mod)};readRevalidations(${JSON.stringify(fixtureHome)});`],{cwd:repo,encoding:'utf8'});
  assert.equal(r.status===0,pass,r.stderr);
 }
 try{
  // Exercise the complete manifest -> byte reversal -> attestation path.
  for(const [at,ranges,anchors,owner] of [
   [1,[[1,5],[6,8]],[4,7],0], // prefix
   [2,[[1,5],[6,8]],[4,7],0], // on first anchor
   [4,[[1,3],[4,8]],[2,7],1], // boundary
   [6,[[1,3],[4,8]],[2,5],1], // after final anchor
   [7,[[1,3],[4,8]],[2,5],1], // append, no trailing LF
  ]){
   const h=path.join(tmp,'case'+at,'nav','engine'),loc='source.md';
   fs.mkdirSync(h,{recursive:true});
   const lines=['a','b','c','d','e','f'],old=Buffer.from(lines.join('\n'));
   lines.splice(at-1,0,'change','note');
   const current=Buffer.from(lines.join('\n')),from=hash(old),to=hash(current);
   fs.writeFileSync(path.resolve(h,'../..',loc),current);
   const migration={path:loc,from_sha:from,to_sha:to,insert_before:at,insert_count:2,decision_line:at,decision_quote:'change',meaning:'verified insertion of two lines at '+at};
   const bytes=Buffer.from(JSON.stringify({schema:'mega-source-revalidation-v1',newly_accepted_source_count:0,editorial_not_canon:true,anchor_migrations:[migration],attestation_replacements:[]}));
   fs.writeFileSync(path.join(h,name),bytes);
   fs.writeFileSync(path.join(h,'AI接手_增量分片清單.json'),JSON.stringify({revalidations:[{path:name,git_blob_sha:hash(bytes)}]}));
   assert.deepEqual(pinnedSourceVersion(loc,from,h),old);
   const r={source_path:loc,status:'FULL_FILE_EDITORIAL_ATTESTED',git_blob_sha:from,source_line_count:6,
    reviewed_sections:[{from:1,to:3,anchor_line:2,quote:'b'},{from:4,to:6,anchor_line:5,quote:'e'}],
    semantic_quality_v2:{material_units:[{line:2}],countercheck_questions:[{line:5}]}};
   const evidence={path:loc,source_git_blob_sha:from,evidence:[{line:2},{line:5}]};
   const outline={source_path:loc,git_blob_sha_verified:from,source_lines:6,source_outline:[{heading_line:2,excerpt_line:5}]};
   const direct={source_path:loc,git_blob_sha:from,line:5};
   const data=[r,evidence,outline,direct];
   applyEvidenceRevalidations(data,h);
   assert.equal(r.git_blob_sha,to);assert.equal(r.source_line_count,8);
   assert.deepEqual(r.reviewed_sections.map(s=>[s.from,s.to]),ranges);
   assert.deepEqual(r.reviewed_sections.map(s=>s.anchor_line),anchors);
   assert(r.reviewed_sections[owner].meaning.includes(migration.meaning));
   for(const s of r.reviewed_sections)assert.equal(lines[s.anchor_line-1],s.quote);
   assert.deepEqual([r.semantic_quality_v2.material_units[0].line,r.semantic_quality_v2.countercheck_questions[0].line],anchors);
   assert.deepEqual(evidence.evidence.map(a=>a.line),anchors);
   assert.deepEqual(outline.source_outline,[{heading_line:anchors[0],excerpt_line:anchors[1]}]);
   assert.equal(direct.line,anchors[1]);
   const once=structuredClone(data);assert.deepEqual(applyEvidenceRevalidations(data,h),once);
   fs.appendFileSync(path.resolve(h,'../..',loc),'tamper');
   assert.throws(()=>pinnedSourceVersion(loc,from,h),/changed again/);
  }
  const anon=ledger.records.find(r=>r.source_path.includes('/139_非正史記憶'));
  assert.equal(anon.source_line_count,643);
  assert.equal(anon.reviewed_sections.at(-1).anchor_line,634);
  assert.equal(anon.reviewed_sections.at(-1).to,643);
  check(p=>{p.anchor_migrations[0].insert_before=0;});
  check(p=>{p.anchor_migrations[0].decision_quote='';});
  check(()=>{},true);
  check(()=>{},false,true);
  check(p=>{p.anchor_migrations[0].insert_count++;});
  check(p=>{p.anchor_migrations[0].decision_quote='__NOT_IN_SOURCE__';});
  check(p=>{p.attestation_replacements[0].counterchecks.pop();});
  check(p=>{p.attestation_replacements.push(p.attestation_replacements[0]);});
  check(p=>{p.newly_accepted_source_count=16;});
  check(p=>{p.anchor_migrations[0].to_sha='0'.repeat(40);});
 }finally{if(path.dirname(tmp)!==path.resolve(repo)||!path.basename(tmp).startsWith('.audit-revalidation-test-'))throw Error('unsafe fixture cleanup');fs.rmSync(tmp,{recursive:true});}
}
console.log(`來源後修覆核通過：${patches.length}個SHA分片、${patches.reduce((n,p)=>n+p.attestation_replacements.length,0)}份既有來源重驗，新增計數0；歷史帳與舊分片不改。`);
