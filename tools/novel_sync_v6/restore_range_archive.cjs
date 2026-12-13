'use strict';
/* Restore an immutable private V6 archive to a new local file.
 * Caller supplies an independently obtained manifest digest (journal receipt).
 * No network, no source rewrite, no overwrite, no publication.
 */
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),id=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,180}$/.test(x),int=x=>Number.isSafeInteger(x)&&x>=0;
function check(x,k){if(!x)throw Error('V6_RESTORE_'+k);}
function validate(m){
 check(m?.schema===1&&m.authority==='PRIVATE_RANGE_ARCHIVE_ONLY'&&m.allRangesInitiallyReadback===true&&m.fullFileReadbackVerified===false&&hex(m.baseKey)&&hex(m.chainSha256)&&id(m.sourceId)&&/^[0-9]{1,40}$/.test(m.sourceVersion||'')&&typeof m.sourceMime==='string'&&typeof m.sourcePath==='string'&&typeof m.sourceName==='string'&&int(m.sourceBytes)&&m.sourceBytes>0&&int(m.rangeBytes)&&m.rangeBytes>0&&m.rangeBytes<=4*1024*1024&&(m.sourceSha256===null||hex(m.sourceSha256))&&Array.isArray(m.parts)&&m.parts.length===Math.ceil(m.sourceBytes/m.rangeBytes)&&m.parts.length>=2&&m.parts.length<=4096,'MANIFEST');
 let chain=m.baseKey,offset=0;const ids=new Set();
 for(let i=0;i<m.parts.length;i++){
  const x=m.parts[i],end=Math.min(m.sourceBytes,offset+m.rangeBytes),k=sha(JSON.stringify(['V6_RAW_RANGE_05',m.baseKey,m.sourceBytes,m.rangeBytes,i]));
  check(x?.index===i&&x.start===offset&&x.end===end&&x.bytes===end-offset&&x.key===k&&x.name==='V6_RANGE_'+k+'.bin'&&id(x.id)&&x.id!==m.sourceId&&!ids.has(x.id)&&/^[0-9]{1,40}$/.test(x.version||'')&&hex(x.sha256),'PART');
  ids.add(x.id);chain=sha(JSON.stringify([chain,offset,end,x.sha256]));offset=end;
 }
 check(offset===m.sourceBytes&&chain===m.chainSha256,'CHAIN');return m;
}
function restore(manifestPath,chunkDir,output,expectedManifestSha256){
 check(hex(expectedManifestSha256),'MANIFEST_PIN');
 const mf=fs.lstatSync(manifestPath);check(mf.isFile()&&!mf.isSymbolicLink()&&mf.size>0&&mf.size<=4*1024*1024,'MANIFEST_FILE');
 const raw=fs.readFileSync(manifestPath);check(sha(raw)===expectedManifestSha256,'MANIFEST_DIGEST');
 const m=validate(JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(raw)));
 const target=path.resolve(output),temp=path.join(path.dirname(target),'.v6-restore-'+crypto.randomUUID());
 check(!fs.existsSync(target),'EXISTS');
 let fd=null,total=0;
 const hash=crypto.createHash('sha256');
 try{
  fd=fs.openSync(temp,'wx',0o600);
  for(const x of m.parts){
   const p=path.join(chunkDir,x.name),st=fs.lstatSync(p);check(st.isFile()&&!st.isSymbolicLink()&&st.size===x.bytes,'CHUNK_FILE');
   const b=fs.readFileSync(p);check(b.length===x.bytes&&sha(b)===x.sha256,'CHUNK_DIGEST');
   let pos=0;while(pos<b.length){const n=fs.writeSync(fd,b,pos,b.length-pos);check(n>0,'WRITE');pos+=n;}
   hash.update(b);total+=b.length;
  }
  const digest=hash.digest('hex');check(total===m.sourceBytes&&(m.sourceSha256===null||digest===m.sourceSha256),'FULL_SOURCE_DIGEST');
  fs.fsyncSync(fd);fs.closeSync(fd);fd=null;
  // Independently stream the actual output back from disk before exposing it.
  const verify=crypto.createHash('sha256'),reader=fs.openSync(temp,'r'),buf=Buffer.alloc(1024*1024);let length=0;
  try{for(;;){const n=fs.readSync(reader,buf,0,buf.length,null);if(!n)break;verify.update(buf.subarray(0,n));length+=n;}}finally{fs.closeSync(reader);}
  check(length===total&&verify.digest('hex')===digest,'OUTPUT_READBACK');
  fs.linkSync(temp,target);fs.unlinkSync(temp);
  return {status:'LOCAL_RECONSTRUCTION_VERIFIED',bytes:total,sha256:digest,parts:m.parts.length,providerWholeSha256Matched:m.sourceSha256!==null,destinationCloudVerified:false,releaseAuthorized:false};
 }finally{if(fd!==null)fs.closeSync(fd);if(fs.existsSync(temp))fs.unlinkSync(temp);}
}
function fixture(raw,dir){
 const step=4*1024*1024,baseKey=sha('synthetic-bound-archive'),parts=[];let chain=baseKey;
 for(let i=0,start=0;start<raw.length;i++,start+=step){
  const end=Math.min(raw.length,start+step),b=raw.subarray(start,end),key=sha(JSON.stringify(['V6_RAW_RANGE_05',baseKey,raw.length,step,i])),name='V6_RANGE_'+key+'.bin',digest=sha(b);
  fs.writeFileSync(path.join(dir,name),b,{flag:'wx',mode:0o600});
  parts.push({index:i,start,end,key,id:'part'+i,version:'1',name,sha256:digest,bytes:b.length});chain=sha(JSON.stringify([chain,start,end,digest]));
 }
 return {schema:1,authority:'PRIVATE_RANGE_ARCHIVE_ONLY',baseKey,sourceId:'fixture_source',sourceVersion:'1',sourceName:'fixture.txt',sourcePath:'小說/測試/fixture.txt',sourceMime:'text/plain',sourceBytes:raw.length,sourceSha256:sha(raw),rangeBytes:step,chainSha256:chain,allRangesInitiallyReadback:true,fullFileReadbackVerified:false,parts};
}
function selfTest(root){
 const os=require('node:os'),cp=require('node:child_process'),dir=fs.mkdtempSync(path.join(os.tmpdir(),'v6-range-'));
 try{
  const git=(...a)=>cp.execFileSync('git',a,{cwd:root,maxBuffer:64*1024*1024}),head=git('rev-parse','HEAD').toString().trim(),rows=git('ls-tree','-r','-l','-z','HEAD','小說').toString('utf8').split('\0').filter(Boolean).map(line=>{const [meta,p]=line.split('\t'),[mode,type,blob,size]=meta.trim().split(/\s+/);return {mode,type,blob,size:Number(size),path:p};}).filter(x=>x.type==='blob'&&x.mode==='100644'),largest=rows.sort((a,b)=>b.size-a.size)[0];
  check(largest.size>8*1024*1024&&largest.size<=20*1024*1024,'REAL_FIXTURE_SIZE');
  const original=git('cat-file','blob',largest.blob);check(original.length===largest.size&&crypto.createHash('sha1').update('blob '+original.length+'\0').update(original).digest('hex')===largest.blob,'REAL_GIT_BLOB');
  const m=fixture(original,dir),mf=path.join(dir,'manifest.json'),output=path.join(dir,'restored.bin'),save=doc=>{const raw=Buffer.from(JSON.stringify(doc));fs.writeFileSync(mf,raw);return sha(raw);},pin=save(m);
  const r=restore(mf,dir,output,pin);check(fs.readFileSync(output).equals(original)&&r.providerWholeSha256Matched,'REAL_RECONSTRUCTION');
  const reject=(doc,mutate,label)=>{const pin=save(doc);if(mutate)mutate();const out=path.join(dir,label);let refused=false;try{restore(mf,dir,out,pin);}catch(_){refused=true;}check(refused&&!fs.existsSync(out),label);};
  reject({...m,parts:m.parts.slice(1)},null,'MISSING_PART');
  reject({...m,parts:[m.parts[1],m.parts[0],...m.parts.slice(2)]},null,'SWAPPED_PARTS');
  reject({...m,sourceSha256:'f'.repeat(64)},null,'WRONG_FULL_HASH');
  reject(m,()=>{const p=path.join(dir,m.parts[0].name),b=fs.readFileSync(p);b[0]^=1;fs.writeFileSync(p,b);},'TAMPERED_BYTES');
  fs.writeFileSync(path.join(dir,m.parts[0].name),original.subarray(0,m.parts[0].end));save(m);
  let refused=false;try{restore(mf,dir,output,pin);}catch(_){refused=true;}check(refused&&fs.readFileSync(output).equals(original),'NO_OVERWRITE');
  console.log(JSON.stringify({status:'REAL_GIT_RESTORE_VERIFIED',head,sourceBlob:largest.blob,sourceBytes:original.length,sourceSha256:sha(original),parts:m.parts.length,checks:6,gitFiles:rows.length,above4MiB:rows.filter(x=>x.size>4*1024*1024).length,above8MiB:rows.filter(x=>x.size>8*1024*1024).length,above20MiB:rows.filter(x=>x.size>20*1024*1024).length,destinationCloudVerified:false,releaseAuthorized:false}));
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
}
module.exports={validate,restore};
if(require.main===module){
 if(process.argv[2]==='--self-test'&&process.argv.length===4)selfTest(path.resolve(process.argv[3]));
 else if(process.argv.length===6)console.log(JSON.stringify(restore(...process.argv.slice(2))));
 else{console.error('Usage: node restore_range_archive.cjs manifest.json chunk-directory new-output expected-manifest-sha256');process.exitCode=2;}
}
