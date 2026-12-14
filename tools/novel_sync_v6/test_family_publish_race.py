"""Reproduce the observed non-fast-forward publisher failure on a local Git remote."""
import sys, tempfile, subprocess
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'google_drive_mirror'))
from publish_family_generation import publish, git, FAMILY, VOLUMES, INDEX, TOOLS

def put(root, p, v):
    f=root/p; f.parent.mkdir(parents=True,exist_ok=True);f.write_text(v,encoding='utf8')

def commit(root,msg):
    git(root,'add','-A');git(root,'-c','user.name=Test','-c','user.email=test@example.invalid','commit','-m',msg)

with tempfile.TemporaryDirectory() as tmp:
    t=Path(tmp);remote=t/'remote.git';author=t/'author';runner=t/'runner'
    subprocess.run(['git','init','--bare','--initial-branch=main',str(remote)],check=True,capture_output=True)
    subprocess.run(['git','clone',str(remote),str(author)],check=True,capture_output=True)
    put(author,FAMILY+'master.md','v1')
    put(author,TOOLS+'test_family_reading_volumes.py','pass\n')
    put(author,TOOLS+'build_family_reading_volumes.py',f'from pathlib import Path\np=Path({VOLUMES!r});p.mkdir(parents=True,exist_ok=True);(p/"00_最新版閱讀導航.md").write_text(Path({(FAMILY+"master.md")!r}).read_text())\n')
    put(author,TOOLS+'build_family_source_index.py',f'from pathlib import Path\nPath({INDEX!r}).write_text(Path({(VOLUMES+"00_最新版閱讀導航.md")!r}).read_text())\n')
    commit(author,'initial');git(author,'push','origin','main')
    subprocess.run(['git','clone',str(remote),str(runner)],check=True,capture_output=True)
    def race(i,base):
        if i==1:
            put(author,FAMILY+'master.md','v2');put(author,'unrelated.txt','preserve me');commit(author,'concurrent source update');git(author,'push','origin','main')
    result=publish(runner,before_push=race)
    assert result['attempts']==2 and result['status']=='PUBLISHED',result
    assert git(remote,'show','main:'+VOLUMES+'00_最新版閱讀導航.md').stdout==b'v2'
    assert git(remote,'show','main:'+INDEX).stdout==b'v2'
    assert git(remote,'show','main:unrelated.txt').stdout==b'preserve me'
    assert publish(runner)['status']=='CURRENT'
    assert git(runner,'status','--porcelain').stdout==b''
    print('LOCAL_GIT_RACE_RECOVERY_AND_IDEMPOTENCE_PASS')
