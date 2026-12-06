from pathlib import Path
import re, csv, hashlib, shutil, sys, json

def main(src, out):
    src=Path(src); out=Path(out); out.mkdir(exist_ok=True,parents=True)
    b=src.read_bytes(); lines=b.splitlines(keepends=True); offsets=[0]
    for ln in lines: offsets.append(offsets[-1]+len(ln))
    headings=[]
    for i,ln in enumerate(lines):
        if ln.startswith('章节更新时间：'.encode()):
            assert i>=2 and not lines[i-1].strip() and lines[i-2].strip()
            title=lines[i-2].decode('utf-8').strip(); date=ln.decode('utf-8').strip().split('：',1)[1]
            n=re.match(r'^第\s*(\d+)\s*章',title)
            headings.append(dict(title=title,date=date,number=int(n[1]) if n else None,start=offsets[i-2],line=i-1))
    assert len(headings)==1496
    for i,h in enumerate(headings):
        h['seq']=i+1; h['end']=headings[i+1]['start'] if i+1<len(headings) else len(b)
    groups=[]; group=[]; start=0; target=140000
    for h in headings:
        # Choose closest to target, with no chapter-internal cuts.
        if group and (abs(group[-1]['end']-start-target)<=abs(h['end']-start-target)):
            groups.append(group); group=[]; start=h['start']
        group.append(h)
    if group: groups.append(group)
    folder=out/'TXT分卷_依序閱讀'; folder.mkdir(exist_ok=True)
    sha=lambda x: hashlib.sha256(x).hexdigest()
    vols=[]; chapters=[]; chunks=[]
    for i,g in enumerate(groups,1):
        a=0 if i==1 else g[0]['start']; z=g[-1]['end']; chunk=b[a:z]; chunks.append(chunk)
        name=f'VOL_{i:03d}_CH{g[0]["seq"]:04d}-{g[-1]["seq"]:04d}.txt'; (folder/name).write_bytes(chunk)
        vols.append([i,name,g[0]['seq'],g[-1]['seq'],g[0]['title'],g[-1]['title'],len(g),len(chunk),a,z,sha(chunk)])
        for h in g: chapters.append([h['seq'],h['number'] if h['number'] is not None else '',h['title'],h['date'],i,name,h['line'],h['start'],h['end'],h['start']-a,h['end']-a,sha(b[h['start']:h['end']])])
    assert b''.join(chunks)==b
    assert sum(len(g) for g in groups)==len(headings)
    def writecsv(name,header,rows):
        with (out/name).open('w',encoding='utf-8-sig',newline='') as f:
            w=csv.writer(f);w.writerow(header);w.writerows(rows)
    count=len(groups)
    writecsv(f'{count}分卷總索引.csv',['卷號','檔名','首流水序號','末流水序號','原文首章標題','原文末章標題','章節數','bytes','起始byte','結束byte_不含','SHA256'],vols)
    writecsv('1496章完整對照索引.csv',['流水序號','原文數字章號','原文完整標題','原文更新時間','卷號','檔名','原檔行號_1起','原檔起始byte','原檔結束byte_不含','卷內起始byte','卷內結束byte_不含','章節SHA256'],chapters)
    writecsv('逐卷閱讀進度表.csv',['卷號','檔名','流水首章','流水末章','原文首章','原文末章','章節數','閱讀狀態','研究台帳','備註'],[v[:7]+['未開始','',''] for v in vols])
    source=out/'完整原文'/src.name;source.parent.mkdir(exist_ok=True);shutil.copyfile(src,source)
    shutil.copyfile(Path(__file__),out/'依SHA256無損拆分.py') if Path(__file__).resolve()!=(out/'依SHA256無損拆分.py').resolve() else None
    (out/'分卷使用說明_先看這份.txt').write_text(f'十日終焉｜原著逐卷精讀包\n作者：殺蟲隊隊員（原文保留簡體）\n來源：使用者提供的 TXT\n原檔：{src.name}\n原檔大小：{len(b):,} bytes\n原檔 SHA256：{sha(b)}\n共 {count} 卷，1496 個章節更新標記，包含 1359 個數字章標題（第1357章重複）、1 篇完結感言及 136 篇番外。\n檔名 CH 為原檔出現順序之流水序號，不是原始章號。詳細對照請看1496章完整對照索引.csv。\n先閱讀本說明及分卷總索引，再從 VOL_001 依序閱讀。首卷含原檔書籍資訊及簡介；全部分卷串接即逐byte還原原始TXT，未修改標題、標點、字體或正文。\n每卷約140,000 bytes，完整章節切分。\n驗證：在本資料夾執行 python 驗證完整性.py。\n閱讀研究用途；請勿擅自公開散布原文。\n',encoding='utf-8')
    (out/'驗證完整性.py').write_text('''from pathlib import Path\nimport hashlib\nroot=Path(__file__).resolve().parent\nfor line in (root/'SHA256SUMS.txt').read_text(encoding='utf-8').splitlines():\n    expected,name=line.split('  ',1)\n    assert hashlib.sha256((root/name).read_bytes()).hexdigest()==expected,name\nraw=next((root/'完整原文').glob('*.txt')).read_bytes()\nmerged=b''.join(p.read_bytes() for p in sorted((root/'TXT分卷_依序閱讀').glob('VOL_*.txt')))\nassert raw==merged\nprint('PASS: all checksums and exact reconstruction')\n''',encoding='utf-8')
    files=sorted(x for x in out.rglob('*') if x.is_file() and x.name!='SHA256SUMS.txt')
    (out/'SHA256SUMS.txt').write_text(''.join(f'{sha(x.read_bytes())}  {x.relative_to(out).as_posix()}\n' for x in files),encoding='utf-8')
    print(json.dumps({'volumes':count,'chapters':len(headings),'bytes':len(b),'min':min(v[7] for v in vols),'max':max(v[7] for v in vols),'first':vols[0][:8],'last':vols[-1][:8],'sha256':sha(b)},ensure_ascii=False))
if __name__=='__main__': main(sys.argv[1],sys.argv[2])
