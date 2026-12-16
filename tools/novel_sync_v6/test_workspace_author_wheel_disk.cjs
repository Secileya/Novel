'use strict';
/* Existing paused W4 author + production wheel/transaction regression, with
 * Git service calls backed by a real isolated Git repo and Docs/receipt
 * state backed by disk. Native archive witness and other provider lanes
 * remain simulated: this is not Apps Script, Google CAS or W4 acceptance. */
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{execFileSync}=require('node:child_process'),{createHash}=require('node:crypto'),assert=require('node:assert/strict');
const {MODULES,buildV6}=require('./build.cjs');
const digest=s=>createHash('sha256').update(s).digest('hex');
const modules=Object.fromEntries(MODULES.map(p=>[p,fs.readFileSync(path.join(__dirname,'..',p),'utf8')]));
const {code}=buildV6(modules,digest),run=new Function(code+'\nreturn factory=>testV6WorkspaceAcceptance(NovelV5Store,factory);')();
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'novel-w4-author-disk-'));
function localFixture({f,b,sp}){
 const dir=fs.mkdtempSync(path.join(temp,'case-')),repo=path.join(dir,'repo'),state=path.join(dir,'state');fs.mkdirSync(repo);fs.mkdirSync(state);
 const git=(args,input)=>execFileSync('git',['-C',repo,...args],{input,stdio:['pipe','pipe','pipe']});
 const str=(...args)=>git(args).toString('utf8').trim(),sha=(bits,write=false)=>git(['hash-object',...(write?['-w']:[]),'--stdin'],Buffer.from(bits)).toString().trim();
 const ref='refs/heads/'+b.ref;
 git(['init','-q']);git(['config','user.name','Isolated fixture']);git(['config','user.email','fixture@example.invalid']);git(['symbolic-ref','HEAD',ref]);
 const empty=git(['mktree'],Buffer.alloc(0)).toString().trim(),fixed=sha(Buffer.from('x'),true),tree=git(['mktree','-z'],Buffer.from(`100644 blob ${fixed}\tunchanged.txt\0`+`040000 tree ${empty}\t小說\0`)).toString().trim();
 const baseCommit=str('commit-tree',tree,'-m','base');git(['update-ref',ref,baseCommit]);
 const read=k=>{const p=path.join(state,k);return fs.existsSync(p)?JSON.parse(fs.readFileSync(p,'utf8')):null;};
 const write=(k,v)=>{const p=path.join(state,k);fs.writeFileSync(p+'.tmp',JSON.stringify(v),{mode:0o600});fs.renameSync(p+'.tmp',p);};
 // Reopen the durable data on each observation, not a copy of a retained Map.
 for(const k of ['text','version','revision','wheel','updateProgress','seq','gitWrites','docWrites']){
  if(f[k]!==undefined)write(k,f[k]);Object.defineProperty(f,k,{get:()=>read(k),set:v=>write(k,v),enumerable:true,configurable:true});
 }
 for(const name of ['objects','heads','private']){
  const sub=path.join(state,name);fs.mkdirSync(sub);const file=k=>path.join(sub,encodeURIComponent(k));
  f[name]={get:k=>fs.existsSync(file(k))?JSON.parse(fs.readFileSync(file(k),'utf8')):undefined,has:k=>fs.existsSync(file(k)),set:(k,v)=>{const p=file(k);fs.writeFileSync(p+'.tmp',JSON.stringify(v),{mode:0o600});fs.renameSync(p+'.tmp',p);},keys:()=>fs.readdirSync(sub).map(decodeURIComponent)[Symbol.iterator](),get size(){return fs.readdirSync(sub).length;},values:()=>fs.readdirSync(sub).map(k=>JSON.parse(fs.readFileSync(path.join(sub,k),'utf8')))[Symbol.iterator]()};
 }
 const commit=k=>({sha:k,tree:{sha:str('rev-parse',k+'^{tree}')},parents:str('show','-s','--format=%P',k).split(' ').filter(Boolean).map(sha=>({sha})),message:str('show','-s','--format=%B',k)});
 const get=p=>{const k=p.split('/').pop();if(p==='/git/ref/heads/'+b.ref)return {ref,object:{type:'commit',sha:str('rev-parse',ref)}};
  if(p.startsWith('/git/commits/'))return commit(k);
  if(p.startsWith('/git/trees/')){const rows=git(['ls-tree','-z','-l',k]).toString('utf8').split('\0').filter(Boolean).map(row=>{const m=/^(\d+) (\w+) ([a-f0-9]{40})\s+(\d+|-)\t(.*)$/s.exec(row);assert.ok(m,row);return {mode:m[1],type:m[2],sha:m[3],path:m[5],...(m[4]==='-'?{}:{size:Number(m[4])})};});return {sha:k,truncated:false,tree:rows};}throw Error('Unexpected GET '+p);};
 const post=(p,v)=>{if(p==='/git/blobs')return {sha:sha(Buffer.from(v.content,'base64'),true)};
  if(p==='/git/trees'){assert.equal(v.tree.length,1);const e=v.tree[0];assert.equal(e.path,sp.path);git(['read-tree',v.base_tree]);git(['update-index','--add','--cacheinfo',e.mode+','+e.sha+','+e.path]);return {sha:str('write-tree')};}
  if(p==='/git/commits'){assert.equal(v.parents.length,1);return commit(str('commit-tree',v.tree,'-p',v.parents[0],'-m',v.message));}throw Error('Unexpected POST '+p);};
 const patch=(p,v)=>{assert.equal(p,'/git/refs/heads/'+b.ref);assert.equal(v.force,false);const head=str('rev-parse',ref);assert.equal(commit(v.sha).parents[0].sha,head);git(['update-ref',ref,v.sha,head]);f.head=v.sha;f.gitWrites++;return {ref,object:{sha:v.sha}};};
 Object.defineProperty(f,'head',{get:()=>str('rev-parse',ref),set:v=>assert.equal(v,str('rev-parse',ref)),enumerable:true,configurable:true});
 const readback=()=>({head:str("rev-parse",ref),gitText:git(["show",ref+":"+sp.path]).toString("utf8"),driveText:read("text"),privateObjects:f.private.size,checkpointObjects:f.objects.size,commitCount:Number(str("rev-list","--count",ref))});
 return {baseCommit,get,post,patch,readback,gitBlob:bs=>sha(bs),gitBytes:k=>Array.from(git(['cat-file','blob',k])),base64:bs=>Buffer.from(bs).toString('base64')};
}
localFixture.digest=digest;
try{const tests=run(localFixture);assert.ok(tests.includes('shared isolated author wheel uses real Git objects and disk Docs through all three operations'));console.log(JSON.stringify({status:'V6_PAUSED_AUTHOR_WHEEL_LOCAL_GIT_DISK_NOT_CLOUD_ACCEPTANCE',tests:tests.length,localChecks:tests.filter(t=>/persistent|real Git objects|BOM envelope author/.test(t)),productionWrites:0}));}finally{fs.rmSync(temp,{recursive:true,force:true});}
