'use strict';
// Real public source bytes from a read-only, pinned main checkout.
const fs=require('node:fs'),cp=require('node:child_process'),crypto=require('node:crypto'),path=require('node:path');
const root=path.resolve(process.argv[2]),git=(...a)=>cp.execFileSync('git',a,{cwd:root,maxBuffer:64*1024*1024});
const code=fs.readFileSync(path.join(__dirname,'family_generation.gs'),'utf8');
const run=new Function(code+'\nreturn v6FamilyPlan04;')();
const head=git('rev-parse','HEAD').toString().trim(),tree=git('rev-parse','HEAD^{tree}').toString().trim();
const entries=git('ls-tree','-r','-t','-l','-z',head).toString('utf8').split('\0').filter(Boolean).map(line=>{const [meta,...tail]=line.split('\t'),[mode,type,sha,size]=meta.trim().split(/\s+/);return {path:tail.join('\t'),mode,type,sha,size:size==='-'?0:Number(size)}});
const digest=(b,algo)=>crypto.createHash(algo).update(Buffer.from(b)).digest('hex');
const codec={encode:s=>Array.from(Buffer.from(s,'utf8')),decode:b=>new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(Uint8Array.from(b)),gitBlob:b=>digest(Buffer.concat([Buffer.from('blob '+b.length+'\0'),Buffer.from(b)]),'sha1'),sha256:b=>digest(b,'sha256')};
const p=run(head,{sha:tree,truncated:false,tree:entries},sha=>Array.from(git('cat-file','blob',sha)),codec);
console.log(JSON.stringify({status:p.status,head:p.head,masterBlob:p.masterBlob,masterBytes:p.masterBytes,volumeCount:p.volumeCount,indexedFiles:p.indexedFiles,generation:p.generation,files:p.files.length,destinationVerified:p.destinationVerified,releaseAuthorized:p.releaseAuthorized}));
