#!/usr/bin/env python3
"""B04: exercise the candidate publisher with actual pinned production inputs.

Only a disposable local bare Git repository is writable. No production
credentials, external pushes, or real author files are changed. The original
production checkout remains untouched, including its historical volumes.
"""
import hashlib
import json
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / 'google_drive_mirror'))
from publish_family_generation import publish, git, oid, FAMILY, VOLUMES, INDEX, TOOLS, allowed

MASTER = FAMILY + '01_家庭完整角色設定總檔.md'
SCRIPTS = [TOOLS + n for n in (
    'test_family_reading_volumes.py', 'build_family_reading_volumes.py',
    'build_family_source_index.py')]
MARKER = b'<!-- GEMINI_LATEST_FAMILY_EXACT_SOURCE_START -->\n'

def require(ok, label):
    if not ok:
        raise AssertionError(label)

def put(root, path, data):
    f = root / path
    f.parent.mkdir(parents=True, exist_ok=True)
    f.write_bytes(data)

def commit(root, message):
    git(root, 'add', '-A')
    git(root, '-c', 'user.name=Isolated test', '-c',
        'user.email=test@example.invalid', 'commit', '-m', message)

def blob(data):
    return hashlib.sha1(b'blob ' + str(len(data)).encode() + b'\0' + data).hexdigest()

def tracked(root, *paths):
    return [x.decode('utf-8') for x in git(root, 'ls-files', '-z', '--', *paths).stdout.split(b'\0') if x]

def original_paths(root):
    return [p for p in tracked(root, FAMILY) if not allowed(p)]

def audit(root):
    result = subprocess.check_output([sys.executable, str(HERE / 'audit_family_generation.py'), str(root)])
    return json.loads(result)

def main():
    source = Path(sys.argv[1]).resolve()
    pinned = oid(source, 'HEAD')
    require(not git(source, 'status', '--porcelain', '--untracked-files=no').stdout, 'PRODUCTION_DIRTY')
    paths = tracked(source, FAMILY) + [INDEX] + SCRIPTS
    require(len(paths) == len(set(paths)), 'DUPLICATE_INPUT')
    expected = {}
    with tempfile.TemporaryDirectory(prefix='real-family-race-') as tmp:
        t = Path(tmp)
        remote, author, runner, verify = (t / x for x in ('remote.git', 'author', 'runner', 'verify'))
        subprocess.run(['git', 'init', '--bare', '--initial-branch=main', str(remote)], check=True, capture_output=True)
        subprocess.run(['git', 'clone', str(remote), str(author)], check=True, capture_output=True)
        for p in paths:
            src = source / p
            require(src.is_file() and not src.is_symlink(), 'INVALID_INPUT')
            data = src.read_bytes()
            expected[p] = oid(source, 'HEAD:' + p)
            require(blob(data) == expected[p], 'INPUT_BLOB_MISMATCH')
            put(author, p, data)
        initial = (author / MASTER).read_bytes()
        initial_blob = blob(initial)
        commit(author, 'Exact pinned production family source subset')
        git(author, 'push', 'origin', 'main')
        subprocess.run(['git', 'clone', str(remote), str(runner)], check=True, capture_output=True)

        # Another author advances main after the first candidate is built.
        # Change only the isolated copy, then ensure retry renders that copy.
        suffix = '\n\n## 十九、隔離並行驗收測試標題\n\n測試專用，不屬於正式原文。\n'.encode('utf-8')
        advanced = initial + suffix
        extra = FAMILY + 'V6_ISOLATED_CONCURRENT_TEST.txt'
        unrelated = 'V6_ISOLATED_UNRELATED.txt'
        def race(attempt, base):
            if attempt == 1:
                put(author, MASTER, advanced)
                put(author, extra, b'isolated family index membership')
                put(author, unrelated, b'unrelated concurrent change')
                commit(author, 'Isolated concurrent master and unrelated changes')
                git(author, 'push', 'origin', 'main')
        result = publish(runner, before_push=race)
        require(result['attempts'] == 2 and result['status'] == 'PUBLISHED', 'RETRY_DID_NOT_REGENERATE')
        subprocess.run(['git', 'clone', str(remote), str(verify)], check=True, capture_output=True)
        receipt = audit(verify)
        require(receipt['masterBlob'] == blob(advanced) and receipt['masterBytes'] == len(advanced), 'STALE_MASTER')
        require((verify / MASTER).read_bytes() == advanced, 'MASTER_MODIFIED_BY_GENERATOR')
        require((verify / extra).read_bytes() == b'isolated family index membership', 'FAMILY_CONCURRENT_FILE_LOST')
        require((verify / unrelated).read_bytes() == b'unrelated concurrent change', 'OTHER_CONCURRENT_FILE_LOST')
        originals = original_paths(verify)
        for p in paths:
            if not allowed(p) and p != MASTER:
                require(oid(verify, 'HEAD:' + p) == expected[p], 'ORIGINAL_CHANGED')
        volumes = sorted((verify / VOLUMES).glob('01_最新版閱讀分卷_*.md'))
        reconstructed = b''.join(p.read_bytes().split(MARKER, 1)[1] for p in volumes)
        require(reconstructed == advanced, 'RECONSTRUCTION_MISMATCH')
        idx = json.loads((verify / INDEX).read_bytes())
        require(any(row['path'] == extra for row in idx['files']), 'INDEX_MEMBERSHIP_MISSING')
        second = publish(runner)
        require(second['status'] == 'CURRENT' and second['head'] == result['head'], 'NOT_IDEMPOTENT')
        require(not git(runner, 'status', '--porcelain').stdout, 'RUNNER_DIRTY')
        require(oid(source, 'HEAD') == pinned and not git(source, 'status', '--porcelain', '--untracked-files=no').stdout, 'PRODUCTION_CHANGED')
        print(json.dumps({
            'status': 'REAL_GENERATOR_LOCAL_GIT_RACE_PASS_NOT_DEPLOYED',
            'productionHead': pinned, 'productionMasterBlob': initial_blob,
            'productionMasterBytes': len(initial), 'verifiedInputFiles': len(paths),
            'originalFamilyPaths': len(originals), 'attempts': result['attempts'],
            'generatedVolumes': len(volumes), 'indexFiles': receipt['indexFiles'],
            'historicalVolumesUnchanged': receipt['historicalVolumesUnchanged'],
            'exactReconstruction': True, 'idempotent': True,
            'productionWrites': 0, 'remoteKind': 'LOCAL_BARE_GIT'
        }, ensure_ascii=False))

if __name__ == '__main__':
    main()
