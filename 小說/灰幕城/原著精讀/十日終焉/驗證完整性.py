from pathlib import Path
import hashlib
root=Path(__file__).resolve().parent
for line in (root/'SHA256SUMS.txt').read_text(encoding='utf-8').splitlines():
    expected,name=line.split('  ',1)
    assert hashlib.sha256((root/name).read_bytes()).hexdigest()==expected,name
raw=next((root/'完整原文').glob('*.txt')).read_bytes()
merged=b''.join(p.read_bytes() for p in sorted((root/'TXT分卷_依序閱讀').glob('VOL_*.txt')))
assert raw==merged
print('PASS: all checksums and exact reconstruction')
