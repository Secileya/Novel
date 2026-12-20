#!/usr/bin/env python3
"""Preview the family reading volumes and index in a local worktree.

No network access, credentials, or remote updates. The old filename is kept for
existing callers. Only an explicit human-directed publication can change main.
"""
import os
import re
import subprocess
import sys
import tempfile
from pathlib import Path

FAMILY = '小說/家庭總檔/'
VOLUMES = FAMILY + '05_Gemini_最新版閱讀分卷/'
INDEX = 'tools/google_drive_mirror/family-source-index.json'
TOOLS = 'tools/google_drive_mirror/'


def git(root, *args, check=True):
    return subprocess.run(['git', '-C', str(root), *args], check=check,
                          stdout=subprocess.PIPE, stderr=subprocess.PIPE)


def oid(root, ref):
    return git(root, 'rev-parse', ref).stdout.decode().strip()


def allowed(path):
    return path == INDEX or (path.startswith(VOLUMES) and
        (path[len(VOLUMES):] == '00_最新版閱讀導航.md' or
         re.fullmatch(r'01_最新版閱讀分卷_[0-9]{3,}\.md', path[len(VOLUMES):]) is not None))


def commit_if_changed(root, path, message):
    git(root, 'add', '-A', '--', path)
    result = git(root, 'diff', '--cached', '--quiet', check=False)
    if result.returncode not in (0, 1):
        raise RuntimeError('STAGED_DIFF_FAILED')
    if result.returncode == 1:
        git(root, '-c', 'user.name=Local preview', '-c',
            'user.email=preview@example.invalid',
            'commit', '-m', message)


def prepare(root, base):
    for name in ['test_family_reading_volumes.py', 'build_family_reading_volumes.py']:
        subprocess.run([sys.executable, str(root / TOOLS / name)], cwd=root,
                       env={**os.environ, 'PYTHONDONTWRITEBYTECODE': '1'}, check=True)
    commit_if_changed(root, VOLUMES, 'docs(family): generate current reading volumes')
    subprocess.run([sys.executable, str(root / TOOLS / 'build_family_source_index.py')],
                   cwd=root, env={**os.environ, 'PYTHONDONTWRITEBYTECODE': '1'}, check=True)
    commit_if_changed(root, INDEX, 'index: refresh family source blobs')
    paths = git(root, 'diff', '--name-only', '-z', base, 'HEAD').stdout.split(b'\0')
    if any(not allowed(p.decode('utf-8')) for p in paths if p):
        raise RuntimeError('UNAPPROVED_GENERATION_PATH')
    if git(root, 'status', '--porcelain', '--untracked-files=no').stdout:
        raise RuntimeError('UNEXPECTED_TRACKED_MUTATION')
    return oid(root, 'HEAD')


def preview(root):
    root = Path(root).resolve()
    base = oid(root, 'HEAD')
    with tempfile.TemporaryDirectory(prefix='family-preview-') as tmp:
        work = Path(tmp) / 'worktree'
        git(root, 'worktree', 'add', '--detach', str(work), base)
        try:
            candidate = prepare(work, base)
            changes = git(work, 'diff', '--stat', base, candidate).stdout.decode()
            return {'status': 'PREVIEW' if candidate != base else 'CURRENT',
                    'head': base, 'changes': changes}
        finally:
            git(root, 'worktree', 'remove', '--force', str(work))


if __name__ == '__main__':
    import json
    print(json.dumps(preview(Path(__file__).resolve().parents[2]), ensure_ascii=False))
