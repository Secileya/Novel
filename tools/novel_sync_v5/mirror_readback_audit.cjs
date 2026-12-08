// Read-only comparator for known V3 mirror wrappers. No I/O or permissions.
// The caller must independently verify sourceText against a pinned Git blob.
// Native text normalization is never raw-byte verification or publication permission.
function auditMirror(input) {
 const bad=(reason)=>({status:"REVIEW_REQUIRED",reason,rawVerified:false,sourceEligible:false});
 if(!input||typeof input.sourceText!=="string"||typeof input.mirrorText!=="string"||!["stored_text","native_text"].includes(input.kind))return bad("INVALID_INPUT");
 const {sourceText,mirrorText,kind,repo,path,blob}=input;
 if(typeof repo!=="string"||!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repo)||typeof path!=="string"||!path||/[\r\n\0]/.test(path)||path.split("/").some(x=>!x||x==="."||x==="..")||typeof blob!=="string"||!/^[a-f0-9]{40}$/.test(blob))return bad("INVALID_TRUSTED_IDENTITY");
 const native=kind==="native_text";
 const normalized=native?mirrorText.replace(/^\uFEFF/,"").replace(/\r\n/g,"\n"):mirrorText;
 const headerStart="[GITHUB MIRROR｜AUTO-GENERATED｜DO NOT EDIT HERE]";
 const marker="----- BEGIN EXACT UTF-8 SOURCE TEXT -----";
 const lines=normalized.split("\n");
 if(lines[0]!==headerStart)return bad("UNRECOGNIZED_WRAPPER");
 if(lines.length<9||lines[1]!==`Repository: ${repo}`||lines[2]!==`Original path: ${path}`||lines[3]!==`Source Git blob SHA: ${blob}`||!/^Source commit SHA: [a-f0-9]{40}$/.test(lines[4])||lines[6]!=="Authority: Mirrored source only; GitHub main inclusion DOES NOT imply approved novel Canon. Respect original CANDIDATE/NON-CANON labels."||lines[7]!==marker)return bad("WRAPPER_IDENTITY_MISMATCH");
 const commit=lines[4].slice("Source commit SHA: ".length),prefix=`Source URL: https://github.com/${repo}/blob/${commit}/`;
 try{if(!lines[5].startsWith(prefix)||decodeURIComponent(lines[5].slice(prefix.length))!==path)return bad("SOURCE_URL_MISMATCH");}catch(e){return bad("SOURCE_URL_MISMATCH");}
 const body=lines.slice(8).join("\n"),base={rawVerified:false,sourceEligible:false,sourceBlob:blob,sourceCommitClaim:commit};
 if(body===sourceText)return {...base,status:native?"NATIVE_TEXT_EXACT":"WRAPPED_TEXT_EXACT",exactText:true};
 if(!native)return {...base,status:"WRAPPED_TEXT_DIFFERENT",exactText:false};
 const nonblank=s=>s.split("\n").filter(x=>x.trim().length!==0);
 const a=nonblank(sourceText),b=nonblank(body);
 if(a.length===b.length&&a.every((x,i)=>x===b[i]))return {...base,status:"NATIVE_NONBLANK_LINES_EXACT",exactText:false,sourceNonblankLines:a.length,mirrorNonblankLines:b.length};
 return {...base,status:"NATIVE_TEXT_DIFFERENT",exactText:false,sourceNonblankLines:a.length,mirrorNonblankLines:b.length};
}

function selfTest(audit) {
 const repo="example/novel",path="小說/測試.md",blob="a".repeat(40),commit="b".repeat(40),sourceText="# 標題\n\n甲 乙\n末行\n";
 const header=["[GITHUB MIRROR｜AUTO-GENERATED｜DO NOT EDIT HERE]",`Repository: ${repo}`,`Original path: ${path}`,`Source Git blob SHA: ${blob}`,`Source commit SHA: ${commit}`,`Source URL: https://github.com/${repo}/blob/${commit}/${encodeURIComponent("小說")}/${encodeURIComponent("測試.md")}`,"Authority: Mirrored source only; GitHub main inclusion DOES NOT imply approved novel Canon. Respect original CANDIDATE/NON-CANON labels.","----- BEGIN EXACT UTF-8 SOURCE TEXT -----",""].join("\n");
 const base={repo,path,blob,sourceText,kind:"stored_text",mirrorText:header+sourceText};
 const tests=[
 ["exact",{},"WRAPPED_TEXT_EXACT"],
 ["content changed",{mirrorText:header+sourceText.replace("甲","丙")},"WRAPPED_TEXT_DIFFERENT"],
 ["same size edit",{mirrorText:header+sourceText.replace("乙","丁")},"WRAPPED_TEXT_DIFFERENT"],
 ["terminal LF removed",{mirrorText:header+sourceText.slice(0,-1)},"WRAPPED_TEXT_DIFFERENT"],
 ["stored blank line",{mirrorText:header+sourceText.replace("甲","\n甲")},"WRAPPED_TEXT_DIFFERENT"],
 ["native exact",{kind:"native_text",mirrorText:"\uFEFF"+(header+sourceText).replace(/\n/g,"\r\n")},"NATIVE_TEXT_EXACT"],
 ["native blank lines",{kind:"native_text",mirrorText:header+sourceText.replace("甲","\n甲")},"NATIVE_NONBLANK_LINES_EXACT"],
 ["native same line spaces differ",{kind:"native_text",mirrorText:header+sourceText.replace("甲 乙","甲乙")},"NATIVE_TEXT_DIFFERENT"],
 ["native nonblank line loss",{kind:"native_text",mirrorText:header+sourceText.replace("末行\n","")},"NATIVE_TEXT_DIFFERENT"],
 ["native line reordered",{kind:"native_text",mirrorText:header+"# 標題\n末行\n甲 乙\n"},"NATIVE_TEXT_DIFFERENT"],
 ["fake blob",{mirrorText:header.replace(blob,"c".repeat(40))+sourceText},"REVIEW_REQUIRED"],
 ["wrong path",{path:"其他.md"},"REVIEW_REQUIRED"],
 ["bad URL",{mirrorText:header.replace("https://github.com/","https://example.com/")+sourceText},"REVIEW_REQUIRED"],
 ["fake wrapper",{mirrorText:"other\n"+header+sourceText},"REVIEW_REQUIRED"],
 ["missing marker",{mirrorText:header.replace("----- BEGIN EXACT UTF-8 SOURCE TEXT -----","missing")+sourceText},"REVIEW_REQUIRED"],
 ["stored BOM",{mirrorText:"\uFEFF"+header+sourceText},"REVIEW_REQUIRED"],
 ["stored CRLF",{mirrorText:(header+sourceText).replace(/\n/g,"\r\n")},"REVIEW_REQUIRED"],
 ["marker in payload",{sourceText:sourceText+"----- BEGIN EXACT UTF-8 SOURCE TEXT -----\n",mirrorText:header+sourceText+"----- BEGIN EXACT UTF-8 SOURCE TEXT -----\n"},"WRAPPED_TEXT_EXACT"],
 ["invalid identity",{blob:"bad"},"REVIEW_REQUIRED"],
 ["invalid kind",{kind:"unknown"},"REVIEW_REQUIRED"]];
 for(const [name,change,want] of tests){const r=audit({...base,...change});if(r.status!==want||r.rawVerified!==false||r.sourceEligible!==false)throw Error(name+": "+JSON.stringify(r));}
 return {passed:tests.length,total:tests.length};
}

if(typeof module!=='undefined') { module.exports={auditMirror,selfTest}; if(require.main===module) console.log(JSON.stringify(selfTest(auditMirror))); }
