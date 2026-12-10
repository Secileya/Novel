/* Private diagnostics of verified binary stages. Bounded ZIP/DEFLATE only.
 * Never execute macros, fetch linked objects, extract paths, or rewrite files. */
function v6OfficeInflate(input,expected,check){
 if(!Number.isSafeInteger(expected)||expected<0||expected>16*1024*1024)throw Error("ZIP_EXPANDED_LIMIT");
 const out=new Uint8Array(expected);let bit=0,pos=0,steps=0;
 function pulse(){if((++steps&16383)===0)check();}
 function read(n){if(bit+n>input.length*8)throw Error("ZIP_DEFLATE_TRUNCATED");let v=0;for(let i=0;i<n;i++,bit++)v|=((input[bit>>>3]>>>(bit&7))&1)<<i;return v;}
 function tree(lengths){
  const counts=Array(16).fill(0),next=Array(16).fill(0),tables=Array.from({length:16},()=>new Map());
  for(const n of lengths){if(!Number.isInteger(n)||n<0||n>15)throw Error("ZIP_HUFFMAN_LENGTH");if(n)counts[n]++;}
  let code=0,left=1;for(let i=1;i<=15;i++){left=left*2-counts[i];if(left<0)throw Error("ZIP_HUFFMAN_OVERSUBSCRIBED");code=(code+counts[i-1])<<1;next[i]=code;}
  for(let i=0;i<lengths.length;i++)if(lengths[i])tables[lengths[i]].set(next[lengths[i]]++,i);
  return tables;
 }
 function symbol(t){let c=0;for(let n=1;n<=15;n++){c=(c<<1)|read(1);if(t[n].has(c))return t[n].get(c);}throw Error("ZIP_HUFFMAN_CODE");}
 const lenBase=[3,4,5,6,7,8,9,10,11,13,15,17,19,23,27,31,35,43,51,59,67,83,99,115,131,163,195,227,258],lenExtra=[0,0,0,0,0,0,0,0,1,1,1,1,2,2,2,2,3,3,3,3,4,4,4,4,5,5,5,5,0],distBase=[1,2,3,4,5,7,9,13,17,25,33,49,65,97,129,193,257,385,513,769,1025,1537,2049,3073,4097,6145,8193,12289,16385,24577],distExtra=[0,0,0,0,1,1,2,2,3,3,4,4,5,5,6,6,7,7,8,8,9,9,10,10,11,11,12,12,13,13],order=[16,17,18,0,8,7,9,6,10,5,11,4,12,3,13,2,14,1,15];
 const fixed=()=>[tree(Array.from({length:288},(_,i)=>i<144?8:i<256?9:i<280?7:8)),tree(Array(32).fill(5))];
 function dynamic(){
  const nl=read(5)+257,nd=read(5)+1,nc=read(4)+4;if(nl>286||nd>32)throw Error("ZIP_HUFFMAN_HEADER");
  const cl=Array(19).fill(0);for(let i=0;i<nc;i++)cl[order[i]]=read(3);
  const t=tree(cl),all=[];
  while(all.length<nl+nd){const x=symbol(t);if(x<16)all.push(x);else{if(x===16&&!all.length)throw Error("ZIP_HUFFMAN_REPEAT");const n=x===16?read(2)+3:x===17?read(3)+3:read(7)+11,v=x===16?all[all.length-1]:0;if(all.length+n>nl+nd)throw Error("ZIP_HUFFMAN_REPEAT");for(let i=0;i<n;i++)all.push(v);}}
  if(!all[256])throw Error("ZIP_DEFLATE_END_CODE");return [tree(all.slice(0,nl)),tree(all.slice(nl))];
 }
 let last=false;while(!last){
  pulse();last=read(1)===1;const type=read(2);
  if(type===0){bit=(bit+7)&~7;const n=read(16),inv=read(16);if((n^inv)!==65535||pos+n>expected||bit+n*8>input.length*8)throw Error("ZIP_DEFLATE_STORED");out.set(input.subarray(bit>>>3,(bit>>>3)+n),pos);pos+=n;bit+=n*8;continue;}
  if(type===3)throw Error("ZIP_DEFLATE_TYPE");
  const [lit,dist]=type===1?fixed():dynamic();
  while(true){pulse();const x=symbol(lit);if(x===256)break;if(x<256){if(pos>=expected)throw Error("ZIP_EXPANSION_MISMATCH");out[pos++]=x;continue;}
   if(x>285)throw Error("ZIP_DEFLATE_LENGTH");const n=lenBase[x-257]+read(lenExtra[x-257]),d=symbol(dist);if(d>29)throw Error("ZIP_DEFLATE_DISTANCE");const back=distBase[d]+read(distExtra[d]);if(back>pos||pos+n>expected)throw Error("ZIP_EXPANSION_MISMATCH");for(let i=0;i<n;i++){out[pos]=out[pos-back];pos++;}
  }
 }
 if(pos!==expected||Math.ceil(bit/8)!==input.length)throw Error("ZIP_EXPANSION_MISMATCH");check();return out;
}
function v6OfficeCrc(bytes,check=()=>{}){
 const table=Array.from({length:256},(_,i)=>{let c=i;for(let j=0;j<8;j++)c=(c&1)?0xedb88320^(c>>>1):c>>>1;return c>>>0;});let crc=0xffffffff;
 for(let i=0;i<bytes.length;i++){if((i&65535)===0)check();crc=table[(crc^bytes[i])&255]^(crc>>>8);}return (crc^0xffffffff)>>>0;
}
function v6OfficeZip(raw,check=()=>{}){
 if(!raw||!Number.isSafeInteger(raw.length)||raw.length<22||raw.length>8*1024*1024)throw Error("ZIP_RAW_LIMIT");
 const b=Uint8Array.from(raw),u16=i=>{if(i<0||i+2>b.length)throw Error("ZIP_BOUNDS");return b[i]|b[i+1]<<8;},u32=i=>(u16(i)|u16(i+2)<<16)>>>0;
 let e=-1;for(let i=b.length-22;i>=Math.max(0,b.length-65557);i--)if(u32(i)===0x06054b50&&i+22+u16(i+20)===b.length){e=i;break;}
 if(e<0||u16(e+4)||u16(e+6)||u16(e+8)!==u16(e+10))throw Error("ZIP_SINGLE_DISK_REQUIRED");
 const n=u16(e+10),size=u32(e+12),start=u32(e+16);
 if(!n||n>2048||start+size!==e)throw Error("ZIP_CENTRAL_LIMIT");
 const rows=[],seen=new Set();let at=start,total=0;
 const str=(p,n)=>{if(p<0||p+n>b.length||!n||n>1024)throw Error("ZIP_NAME");let s="";for(let i=p;i<p+n;i++){if(b[i]<32||b[i]>126)throw Error("ZIP_NONASCII_PART_REVIEW");s+=String.fromCharCode(b[i]);}return s;};
 function extras(p,n){const end=p+n;if(end>b.length)throw Error("ZIP_EXTRA");while(p<end){if(p+4>end||u16(p)===1)throw Error("ZIP64_OR_EXTRA_REVIEW");const k=u16(p+2);p+=4+k;}if(p!==end)throw Error("ZIP_EXTRA");}
 for(let i=0;i<n;i++){
  check();if(at+46>e||u32(at)!==0x02014b50)throw Error("ZIP_CENTRAL_HEADER");
  const flags=u16(at+8),method=u16(at+10),crc=u32(at+16),compressed=u32(at+20),expanded=u32(at+24),nl=u16(at+28),xl=u16(at+30),cl=u16(at+32),disk=u16(at+34),offset=u32(at+42),end=at+46+nl+xl+cl;
  if(end>e||disk||(flags&~0x080e)!==0||![0,8].includes(method)||method===0&&compressed!==expanded||expanded>16*1024*1024||compressed>8*1024*1024)throw Error("ZIP_UNSUPPORTED_ENTRY");
  const name=str(at+46,nl),directory=name.endsWith("/"),parts=(directory?name.slice(0,-1):name).split("/");
  if(parts.some(x=>!x||x==="."||x===".."||x.includes("\\")||x.includes(":"))||seen.has(name)||directory&&expanded!==0)throw Error("ZIP_UNSAFE_PART");
  seen.add(name);extras(at+46+nl,xl);total+=expanded;if(total>16*1024*1024)throw Error("ZIP_EXPANDED_LIMIT");
  if(offset+30>start||u32(offset)!==0x04034b50||u16(offset+6)!==flags||u16(offset+8)!==method)throw Error("ZIP_LOCAL_HEADER");
  const lnl=u16(offset+26),lxl=u16(offset+28),p=offset+30+lnl+lxl;
  if(p+compressed>start||str(offset+30,lnl)!==name)throw Error("ZIP_LOCAL_NAME_OR_SIZE");
  extras(offset+30+lnl,lxl);
  const lc=u32(offset+14),ls=u32(offset+18),lu=u32(offset+22),descriptor=(flags&8)!==0;
  if(descriptor?((lc!==0&&lc!==crc)||(ls!==0&&ls!==compressed)||(lu!==0&&lu!==expanded)):(lc!==crc||ls!==compressed||lu!==expanded))throw Error("ZIP_LOCAL_MISMATCH");
  let tail=p+compressed;
  if(descriptor){if(u32(tail)===0x08074b50)tail+=4;if(tail+12>start||u32(tail)!==crc||u32(tail+4)!==compressed||u32(tail+8)!==expanded)throw Error("ZIP_DESCRIPTOR");tail+=12;}
  rows.push({name,directory,offset,tail,p,compressed,expanded,crc,method});at=end;
 }
 if(at!==e)throw Error("ZIP_CENTRAL_SIZE");
 let end=0;for(const row of rows.slice().sort((a,z)=>a.offset-z.offset)){if(row.offset!==end)throw Error("ZIP_OVERLAP_OR_GAP");end=row.tail;}if(end!==start)throw Error("ZIP_LOCAL_SIZE");
 const members=new Map();
 for(const row of rows){check();const chunk=b.subarray(row.p,row.p+row.compressed),data=row.method===0?chunk:v6OfficeInflate(chunk,row.expanded,check);if(data.length!==row.expanded||v6OfficeCrc(data,check)!==row.crc)throw Error("ZIP_CRC_MISMATCH");if(!row.directory)members.set(row.name,data);}
 return {members,expandedBytes:total};
}
function v6OfficeMimeKind(mime){
 return ({"application/vnd.openxmlformats-officedocument.wordprocessingml.document":"DOCX","application/vnd.openxmlformats-officedocument.spreadsheetml.sheet":"XLSX","application/vnd.openxmlformats-officedocument.presentationml.presentation":"PPTX"})[mime]||null;
}
function v6ImageSignature(bytes,mime){
 const a=Array.from(bytes.slice(0,16),x=>x&255),prefix=x=>x.every((v,i)=>a[i]===v);
 if(mime==="image/png")return prefix([137,80,78,71,13,10,26,10]);
 if(mime==="image/jpeg")return prefix([255,216,255]);
 if(mime==="image/gif")return prefix([71,73,70,56,55,97])||prefix([71,73,70,56,57,97]);
 if(mime==="image/webp")return prefix([82,73,70,70])&&[87,69,66,80].every((v,i)=>a[i+8]===v);
 return null;
}
function auditV6BinaryPackage(bytes,mime,env){
 const authority="PRIVATE_DIAGNOSTIC_ONLY",sha256=env.digestBytes(bytes),base={schema:1,authority,sha256,bytes:bytes.length,mime,complete:false};
 if(!/^[a-f0-9]{64}$/.test(sha256))throw Error("V6_BINARY_HASH");
 const kind=v6OfficeMimeKind(mime);
 if(!kind){const valid=v6ImageSignature(bytes,mime);return {...base,status:valid===null?"BINARY_FORMAT_REVIEW":valid?"IMAGE_SIGNATURE_VERIFIED":"IMAGE_SIGNATURE_REVIEW",signatureVerified:valid===true};}
 try{
  const z=v6OfficeZip(bytes,env.check),m=z.members,types=m.get("[Content_Types].xml"),rels=m.get("_rels/.rels");
  if(!types||!rels)throw Error("OFFICE_ROOTS");
  const CT="http://schemas.openxmlformats.org/package/2006/content-types",REL="http://schemas.openxmlformats.org/package/2006/relationships",xml=new Map(),defaults=new Map(),overrides=new Map(),main=[],unresolved=[],missing=[];
  for(const [name,data] of m){
   if(!/\.(xml|rels)$/i.test(name))continue;
   env.check();if(data.length>2*1024*1024)throw Error("OFFICE_XML_LIMIT");
   const text=env.decode(data);if(typeof text!=="string"||text.includes("\u0000")||/<!\s*(?:DOCTYPE|ENTITY)/i.test(text))throw Error("OFFICE_XML_REVIEW");
   const node=env.parseXml(text);if(!node||typeof node.name!=="string"||typeof node.ns!=="string")throw Error("OFFICE_XML_PARSE");xml.set(name,node);
  }
  const type=xml.get("[Content_Types].xml");if(type.name!=="Types"||type.ns!==CT||!Array.isArray(type.children))throw Error("OFFICE_CONTENT_TYPES");
  for(const t of type.children){const a=t.attrs||{};
   if(t.ns!==CT||!a.ContentType)throw Error("OFFICE_CONTENT_TYPE");
   if(t.name==="Default"){const k=(a.Extension||"").toLowerCase();if(!k||defaults.has(k))throw Error("OFFICE_CONTENT_TYPE");defaults.set(k,a.ContentType);}
   else if(t.name==="Override"){const k=decodeURIComponent(a.PartName||"").replace(/^\//,"");if(!m.has(k)||overrides.has(k))throw Error("OFFICE_CONTENT_TYPE");overrides.set(k,a.ContentType);}
   else throw Error("OFFICE_CONTENT_TYPE");
  }
  for(const name of m.keys())if(name!=="[Content_Types].xml"&&!overrides.has(name)&&!defaults.has(name.split(".").pop().toLowerCase()))missing.push(name);
  function resolve(owner,target){
   if(typeof target!=="string"||!target||/[\\?#]/.test(target)||/^[a-z][a-z0-9+.-]*:/i.test(target)||target.startsWith("//"))return null;
   const t=decodeURIComponent(target);if(/[\\?#:\u0000-\u001f]/.test(t))return null;
   const a=t.startsWith("/")?[]:owner.slice(),parts=t.replace(/^\//,"").split("/");
   for(const p of parts){if(p===".."){if(!a.length)return null;a.pop();}else if(p!=="."){if(!p)return null;a.push(p);}}
   return a.join("/");
  }
  let external=0,internal=0;
  for(const [name,node] of xml){
   if(!name.endsWith(".rels"))continue;
   if(node.name!=="Relationships"||node.ns!==REL||!Array.isArray(node.children))throw Error("OFFICE_RELATIONSHIPS");
   const parts=name.split("/"),leaf=parts.pop();if(parts.pop()!=="_rels"||name!=="_rels/.rels"&&!m.has([...parts,leaf.slice(0,-5)].join("/")))throw Error("OFFICE_RELATIONSHIP_OWNER");
   const ids=new Set();
   for(const t of node.children){const a=t.attrs||{};if(t.name!=="Relationship"||t.ns!==REL||!a.Id||ids.has(a.Id)||!a.Type||!a.Target)throw Error("OFFICE_RELATIONSHIP");ids.add(a.Id);
    if(a.TargetMode==="External"){external++;continue;}if(a.TargetMode&&a.TargetMode!=="Internal")throw Error("OFFICE_RELATIONSHIP_MODE");
    internal++;const dest=resolve(parts,a.Target);if(!dest||!m.has(dest))unresolved.push({part:name,id:a.Id});
    if(name==="_rels/.rels"&&a.Type.endsWith("/officeDocument"))main.push(dest);
   }
  }
  const expected={DOCX:["word/document.xml","document","http://schemas.openxmlformats.org/wordprocessingml/2006/main"],XLSX:["xl/workbook.xml","workbook","http://schemas.openxmlformats.org/spreadsheetml/2006/main"],PPTX:["ppt/presentation.xml","presentation","http://schemas.openxmlformats.org/presentationml/2006/main"]}[kind],root=xml.get(expected[0]);
  const mainType={DOCX:"application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml",XLSX:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml",PPTX:"application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"}[kind];
  if(main.length!==1||main[0]!==expected[0]||!root||root.name!==expected[1]||root.ns!==expected[2]||(overrides.get(expected[0])||defaults.get("xml"))!==mainType)throw Error("OFFICE_MAIN_PART");
  const media=[];for(const [part,data] of m)if(/\/(?:media|embeddings)\//.test(part)){env.check();media.push({part,bytes:data.length,sha256:env.digestBytes(data)});}
  const result={...base,kind,status:missing.length||unresolved.length?"OFFICE_PACKAGE_REVIEW":external?"OFFICE_PACKAGE_EXTERNAL_REVIEW":"OFFICE_PACKAGE_CHECKS_PASSED",crcVerified:true,members:m.size,expandedBytes:z.expandedBytes,xmlParts:xml.size,internalRelationships:internal,externalRelationshipsUnverified:external,unresolvedInternalRelationships:unresolved,missingContentTypes:missing,media,renderVerified:false};
  if(JSON.stringify(result).length>120000)return {...base,kind,status:"OFFICE_PACKAGE_SUMMARY_LIMIT",crcVerified:true,members:m.size,mediaCount:media.length,externalRelationshipsUnverified:external};
  return result;
 }catch(e){if(e?.v5Deferred)throw e;return {...base,kind,status:"OFFICE_PACKAGE_REVIEW",reason:/^(ZIP|OFFICE)_[A-Z0-9_]+$/.test(e?.message||"")?e.message:"OFFICE_XML_OR_PACKAGE_REVIEW"};}
}
function novelV6BinaryAuditEnvironment_(budget){
 const signed=bytes=>Array.from(bytes,x=>(x&255)>127?(x&255)-256:(x&255)),digestBytes=bytes=>Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,signed(bytes)).map(x=>((x+256)%256).toString(16).padStart(2,"0")).join("");
 return {check:()=>budget.check(),digestBytes,decode:bytes=>{
  const b=signed(bytes),text=Utilities.newBlob(b).getDataAsString("UTF-8"),round=Utilities.newBlob(text,"text/plain").getBytes();
  if(round.length!==b.length||round.some((x,i)=>x!==b[i]))throw Error("OFFICE_XML_ENCODING");return text;
 },parseXml:text=>{
  const root=XmlService.parse(text).getRootElement(),name=root.getName(),ns=root.getNamespace().getURI(),out={name,ns};
  if(name==="Types"||name==="Relationships"){const children=root.getChildren();if(children.length>10000)throw Error("OFFICE_XML_CHILD_LIMIT");out.children=children.map(c=>({name:c.getName(),ns:c.getNamespace().getURI(),attrs:Object.fromEntries(c.getAttributes().map(x=>[x.getName(),x.getValue()]))}));}
  return out;
 }};
}
function testV6OfficePackage(){
 const out=[],ok=(n,x)=>{if(!x)throw Error(n);out.push(n)},fails=f=>{try{f();return false}catch(e){return true}},ascii=s=>Array.from(s,c=>c.charCodeAt(0)),crc=v6OfficeCrc;
 function zip(entries){
  const local=[],central=[],push=(a,v,n)=>{for(let i=0;i<n;i++)a.push((v>>>(i*8))&255);};
  for(const [name,raw,compressed=null] of entries){
   const data=compressed||raw,method=compressed?8:0,c=crc(raw),nm=ascii(name),off=local.length;
   push(local,0x04034b50,4);push(local,20,2);push(local,0,2);push(local,method,2);push(local,0,4);push(local,c,4);push(local,data.length,4);push(local,raw.length,4);push(local,nm.length,2);push(local,0,2);local.push(...nm,...data);
   push(central,0x02014b50,4);push(central,20,2);push(central,20,2);push(central,0,2);push(central,method,2);push(central,0,4);push(central,c,4);push(central,data.length,4);push(central,raw.length,4);push(central,nm.length,2);push(central,0,2);push(central,0,2);push(central,0,2);push(central,0,2);push(central,0,4);push(central,off,4);central.push(...nm);
  }
  const a=[...local,...central];push(a,0x06054b50,4);push(a,0,4);push(a,entries.length,2);push(a,entries.length,2);push(a,central.length,4);push(a,local.length,4);push(a,0,2);return a;
 }
 ok("CRC32 standard reference vector",crc(ascii("123456789"))===0xcbf43926);
 const fixed=[203,72,205,201,201,7,0],hello=ascii("hello");
 ok("bounded fixed Huffman DEFLATE",Array.from(v6OfficeInflate(Uint8Array.from(fixed),5,()=>{})).join()===hello.join());
 const dyn=[237,203,177,17,128,48,12,4,193,86,190,15,234,121,99,37,210,140,109,12,229,51,148,64,126,249,110,165,181,238,210,234,195,86,171,107,168,197,182,102,60,154,222,78,57,206,190,148,241,65,231,161,98,48,24,12,6,131,193,96,48,24,12,6,131,193,96,48,24,63,199,11];
 ok("Python zlib dynamic Huffman reference vector",Array.from(v6OfficeInflate(Uint8Array.from(dyn),5000,()=>{})).join()===ascii("one two three four five six seven eight nine ten; ".repeat(100)).join());
 ok("Python zlib stored block reference vector",Array.from(v6OfficeInflate(Uint8Array.from([1,3,0,252,255,97,98,99]),3,()=>{})).join()===ascii("abc").join());
 ok("reject truncated dynamic stream and trailing data",fails(()=>v6OfficeInflate(Uint8Array.from(dyn.slice(0,-1)),5000,()=>{}))&&fails(()=>v6OfficeInflate(Uint8Array.from([...dyn,0]),5000,()=>{})));
 ok("declared expansion cap enforced before output",fails(()=>v6OfficeInflate(Uint8Array.from(fixed),4,()=>{})));
 const z=zip([["word/document.xml",hello,fixed],["word/media/a.png",[1,2,3]]]);
 ok("stored and deflated ZIP parts verified",v6OfficeZip(z).members.size===2&&v6OfficeZip(z).expandedBytes===8);
 const descriptorZip="504b030414000800080020148a5d00000000000000000000000010000000776f72642f6d656469612f612e62696e4b4c4a4e494d1c254689516294182546895162281300504b0708625df30e16000000d0070000504b0102140314000800080020148a5d625df30e16000000d0070000100000000000000000000000800100000000776f72642f6d656469612f612e62696e504b050600000000010001003e000000540000000000";
 const dbytes=descriptorZip.match(/../g).map(x=>parseInt(x,16));
 ok("Python zipfile nonseekable data descriptor archive verified",Array.from(v6OfficeZip(dbytes).members.get("word/media/a.bin")).join()===ascii("abcde".repeat(400)).join());
 dbytes[72]^=1;ok("corrupted descriptor rejected",fails(()=>v6OfficeZip(dbytes)));
 let corrupt=z.slice();corrupt[30+"word/document.xml".length]^=1;
 ok("corrupt compressed bytes rejected",fails(()=>v6OfficeZip(corrupt)));
 ok("unsafe member path rejected",fails(()=>v6OfficeZip(zip([["../evil",[1]]]))));
 ok("duplicate ZIP member rejected",fails(()=>v6OfficeZip(zip([["a",[1]],["a",[2]]]))));
 const CT="http://schemas.openxmlformats.org/package/2006/content-types",REL="http://schemas.openxmlformats.org/package/2006/relationships",W="http://schemas.openxmlformats.org/wordprocessingml/2006/main",type={name:"Types",ns:CT,children:["xml","rels","png"].map(x=>({name:"Default",ns:CT,attrs:{Extension:x,ContentType:"test/"+x}}))},rel={name:"Relationships",ns:REL,children:[{name:"Relationship",ns:REL,attrs:{Id:"r1",Type:"http://example/officeDocument",Target:"word/document.xml"}}]},root={name:"document",ns:W};
 const env={digestBytes:()=>"a".repeat(64),check:()=>{},decode:x=>String.fromCharCode(...x),parseXml:x=>({types:type,rels:rel,main:root})[x]},mime="application/vnd.openxmlformats-officedocument.wordprocessingml.document",packageBytes=zip([["[Content_Types].xml",ascii("types")],["_rels/.rels",ascii("rels")],["word/document.xml",ascii("main")],["word/media/a.png",[1,2,3]]]);
 type.children.push({name:"Override",ns:CT,attrs:{PartName:"/word/document.xml",ContentType:"application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"}});
 let r=auditV6BinaryPackage(packageBytes,mime,env);ok("package roots relationships CRC and media evidence",r.status==="OFFICE_PACKAGE_CHECKS_PASSED"&&r.crcVerified&&r.media.length===1&&!r.complete&&!r.renderVerified);
 rel.children.push({name:"Relationship",ns:REL,attrs:{Id:"r2",Type:"http://example/link",Target:"https://example.invalid",TargetMode:"External"}});
 ok("external link retained as unresolved coverage",auditV6BinaryPackage(packageBytes,mime,env).status==="OFFICE_PACKAGE_EXTERNAL_REVIEW");
 rel.children.push({name:"Relationship",ns:REL,attrs:{Id:"r3",Type:"http://example/part",Target:"missing.xml"}});
 ok("missing internal part stays review",auditV6BinaryPackage(packageBytes,mime,env).status==="OFFICE_PACKAGE_REVIEW");
 ok("XML DTD rejected before parser",auditV6BinaryPackage(zip([["[Content_Types].xml",ascii("<!DOCTYPE x>")],["_rels/.rels",ascii("rels")]]),mime,env).status==="OFFICE_PACKAGE_REVIEW");
 ok("PNG signature verification limited to signature",auditV6BinaryPackage([137,80,78,71,13,10,26,10],"image/png",env).status==="IMAGE_SIGNATURE_VERIFIED");
 ok("wrong image signature remains review",auditV6BinaryPackage([1,2,3],"image/jpeg",env).status==="IMAGE_SIGNATURE_REVIEW");
 return out;
}

function v6BinaryAuditEligible(mime){return !!v6OfficeMimeKind(mime)||["image/png","image/jpeg","image/gif","image/webp"].includes(mime);}
function auditV6PrivateStage(env,stage){
 const out=(status,extra={})=>({status,authority:"PRIVATE_DIAGNOSTIC_ONLY",overall:"PARTIAL",...extra});
 if(!stage||stage.status!=="PRIVATE_VERIFIED"||stage.currentSourceVerified!==true||!v6BinaryAuditEligible(stage.mime))return out("BINARY_AUDIT_NOT_APPLICABLE");
 const old=env.journal.lock(()=>env.journal.getBinaryAudit(stage));
 const observed=env.privateIO.lock(()=>{
  const io=env.privateIO,b=env.binding,j=io.getJournal(stage.key);
  if(!env.authorized()||!io.checkBinding(b)||io.control(stage.sourceId,b)?.privateApproved!==true||!j||j.status!=="PRIVATE_VERIFIED"||j.key!==stage.key||j.sourceId!==stage.sourceId||j.sourceVersion!==stage.sourceVersion||j.objectId!==stage.objectId||j.destinationVersion!==stage.destinationVersion||j.representation!==stage.representation||j.sha256!==stage.sha256||j.bytes!==stage.bytes||j.mime!==stage.mime||j.path!==stage.proposedPath)return null;
  const source=io.meta(stage.sourceId);if(!source||source.version!==stage.sourceVersion||source.trashed!==false)return null;
  const r=io.readPrivate(stage.objectId,b),m=r?.meta;
  if(!m||m.id!==stage.objectId||m.version!==stage.destinationVersion||m.name!==j.name||m.mime!==stage.mime||m.ownedByMe!==true||m.shared!==false||m.trashed!==false||m.driveId||JSON.stringify(m.parents)!==JSON.stringify([b.folderId])||m.appProperties?.novelV6Intent!==stage.key||m.appProperties?.novelV6Writer!==b.writerId||!env.ownerOnly(m.id)||!r.bytes||r.bytes.length!==stage.bytes||env.auditEnv.digestBytes(r.bytes)!==stage.sha256)return null;
  if(old)return old.report;
  return auditV6BinaryPackage(r.bytes,stage.mime,env.auditEnv);
 });
 if(!observed)return out("BINARY_AUDIT_STAGE_REVIEW");
 if(!env.authorized())return out("BINARY_AUDIT_AUTHORITY_CHANGED");
 const record=env.journal.lock(()=>env.authorized()?env.journal.saveBinaryAudit(stage,observed):null);
 if(!record)return out("BINARY_AUDIT_AUTHORITY_CHANGED");
 return out(record.report.status,{persisted:true,readbackVerified:true,previousDiagnostic:!!old,complete:false});
}
function novelV6BinaryAuditStage_(stage,privateIO,binding,journal,budget,authorized){
 return auditV6PrivateStage({privateIO,binding,journal,authorized,auditEnv:novelV6BinaryAuditEnvironment_(budget),ownerOnly:id=>{
  const p=novelV5Call_("drive",()=>Drive.Permissions.list(id,{fields:"nextPageToken,permissions(type,role)",supportsAllDrives:true}));return !p.nextPageToken&&p.permissions?.length===1&&p.permissions[0].type==="user"&&p.permissions[0].role==="owner";
 }},stage);
}
function testV6BinaryStageAudit(){
 const out=[],ok=(n,x)=>{if(!x)throw Error(n);out.push(n)},sha="a".repeat(64),raw=[137,80,78,71,13,10,26,10],stage={status:"PRIVATE_VERIFIED",authority:"PRIVATE_STAGE_ONLY",sourceId:"source",sourceVersion:"7",objectId:"obj",destinationVersion:"1",representation:"RAW",key:sha,sha256:sha,bytes:8,mime:"image/png",proposedPath:"小說/Test/a.png",currentSourceVerified:true},binding={writerId:"writer",folderId:"private"};
 function fixture(){const f={record:null,allowed:true,owner:true,version:"1",sourceVersion:"7",reads:0,bytes:raw,receipt:{...stage,path:stage.proposedPath,name:"raw.png"}};
  const privateIO={lock:fn=>fn(),getJournal:()=>f.receipt,checkBinding:()=>true,control:()=>({privateApproved:true}),meta:()=>({version:f.sourceVersion,trashed:false}),readPrivate:()=>{f.reads++;return {meta:{id:"obj",version:f.version,name:"raw.png",mime:stage.mime,ownedByMe:true,shared:false,trashed:false,parents:["private"],appProperties:{novelV6Intent:sha,novelV6Writer:"writer"}},bytes:f.bytes};}};
  const env={privateIO,binding,authorized:()=>f.allowed,ownerOnly:()=>f.owner,auditEnv:{digestBytes:b=>b===raw?sha:"b".repeat(64),check:()=>{}},journal:{lock:fn=>fn(),getBinaryAudit:()=>f.record,saveBinaryAudit:(s,report)=>f.record={report}}};
  f.run=()=>auditV6PrivateStage(env,stage);return f;
 }
 let f=fixture();ok("verified private stage audited and persisted",f.run().status==="IMAGE_SIGNATURE_VERIFIED"&&f.record.report.complete===false);
 ok("repeat diagnostic still reads current stage bytes",f.run().previousDiagnostic===true&&f.reads===2);
 f.version="2";ok("modified stage never reuses old proof",f.run().status==="BINARY_AUDIT_STAGE_REVIEW");
 f=fixture();f.bytes=[1,2,3,4,5,6,7,8];ok("stage hash mismatch no diagnostic saved",f.run().status==="BINARY_AUDIT_STAGE_REVIEW"&&!f.record);
 f=fixture();f.owner=false;ok("owner-only permission necessary",f.run().status==="BINARY_AUDIT_STAGE_REVIEW");
 f=fixture();f.allowed=false;ok("revoked configuration no binary read",f.run().status==="BINARY_AUDIT_STAGE_REVIEW"&&f.reads===0);
 f=fixture();f.sourceVersion="8";ok("changed original does not produce current diagnostic",f.run().status==="BINARY_AUDIT_STAGE_REVIEW");
 return out;
}
