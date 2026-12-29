#!/usr/bin/env node
/** Original archive integrity. Source images are independent assets, not text attestations. */
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';

export const blobSHA=b=>createHash('sha1').update(Buffer.from('blob '+b.length+'\0')).update(b).digest('hex');
const image=/\.(?:webp|png|jpe?g|gif|bmp|tiff?|avif)$/i;
const dated=/^202\d{5}_/;
const imageFolder=n=>dated.test(n)&&n.endsWith('_影像原件');

export function committedArchive(project){
 const prefix='09_跨AI原始來源/';
 const raw=execFileSync('git',['ls-tree','-r','-z','HEAD','--',prefix],{cwd:project,encoding:'utf8',maxBuffer:8*1024*1024});
 const entries=new Map();
 for(const rec of raw.split('\0').filter(Boolean)){
  const tab=rec.indexOf('\t'), [mode,kind,sha]=rec.slice(0,tab).split(' '), name=rec.slice(tab+1);
  if(tab<0||!name.startsWith(prefix))throw Error('unexpected archive git path: '+name);
  entries.set(name.slice(prefix.length),{mode,kind,sha});
 }
 return entries;
}

export function validateArchive(root,entries,requiredNames=[],fixed=new Map()){
 const errors=[],found=new Set(),directFiles=[],assets=[];
 const err=(s)=>errors.push(s);
 const checkFile=(rel,full)=>{
  found.add(rel);
  const git=entries.get(rel);
  if(!git||git.kind!=='blob'||!/^100(?:644|755)$/.test(git.mode))err('09新增來源未納Git或非普通檔 '+rel);
  const actual=blobSHA(fs.readFileSync(full));
  if(git&&actual!==git.sha)err('09實體Git SHA不符 '+rel);
  if(fixed.has(rel)&&actual!==fixed.get(rel))err('09已核原件內容變更 '+rel);
 };
 function walkMedia(dir,rel){
  const children=fs.readdirSync(dir,{withFileTypes:true});
  if(!children.length)err('09影像原件空目錄 '+rel);
  for(const entry of children){
   const child=rel+'/'+entry.name, full=path.join(dir,entry.name);
   if(entry.isDirectory())walkMedia(full,child);
   else if(entry.isFile()&&image.test(entry.name)){assets.push(child);checkFile(child,full);}
   else err('09影像原件內不支援的項目 '+child);
  }
 }
 for(const entry of fs.readdirSync(root,{withFileTypes:true})){
  const n=entry.name,full=path.join(root,n);
  if(entry.isDirectory()){
   if(imageFolder(n))walkMedia(full,n);
   else err('09未識別來源目錄 '+n);
  }else if(entry.isFile()){
   directFiles.push(n);
   if(requiredNames.includes(n)||fixed.has(n)||(dated.test(n)&&/\.md$/i.test(n)))checkFile(n,full);
   else if(dated.test(n)&&image.test(n)){assets.push(n);checkFile(n,full);}
   else err('09未識別新增原文 '+n);
  }else err('09來源不是普通檔案或目錄 '+n);
 }
 for(const n of requiredNames)if(!found.has(n))err('09缺少原五檔封存來源 '+n);
 for(const n of fixed.keys())if(!found.has(n))err('09缺少已核原件 '+n);
 for(const n of entries.keys())if(!found.has(n))err('09已提交來源未被實體驗證 '+n);
 return {errors,directFiles:directFiles.length,imageAssets:assets.length,verifiedPaths:found.size};
}

export function archiveNegativeTests(){
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'mega-archive-test-'));
 const dir='20261229_test_影像原件', img=dir+'/sample.webp', md='20261229_test.md';
 const write=(name,text)=>{const f=path.join(root,name);fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,text);};
 const entries=new Map([[md,{mode:'100644',kind:'blob',sha:blobSHA(Buffer.from('source'))}],[img,{mode:'100644',kind:'blob',sha:blobSHA(Buffer.from('original bytes'))}]]);
 const fixed=new Map([[img,entries.get(img).sha]]);
 try{
  write(md,'source');write(img,'original bytes');
  const check=()=>validateArchive(root,entries,[],fixed);
  assert.deepEqual(check().errors,[]);assert.equal(check().imageAssets,1);
  write(img,'different');assert(check().errors.some(x=>x.includes('已核原件內容變更')));
  write(img,'original bytes');write(dir+'/untracked.png','untracked');assert(check().errors.some(x=>x.includes('未納Git')));
  fs.unlinkSync(path.join(root,dir,'untracked.png'));write(dir+'/extra.txt','wrong');assert(check().errors.some(x=>x.includes('不支援')));
  fs.unlinkSync(path.join(root,dir,'extra.txt'));fs.unlinkSync(path.join(root,img));assert(check().errors.some(x=>x.includes('缺少已核原件')));
  write(img,'original bytes');fs.mkdirSync(path.join(root,'unexpected'));assert(check().errors.some(x=>x.includes('未識別來源目錄')));
 }finally{fs.rmSync(root,{recursive:true,force:true});}
}
