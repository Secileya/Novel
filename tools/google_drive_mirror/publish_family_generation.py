#!/usr/bin/env python3
"""Publish the existing family generator and index as a fast-forward pair.

Each attempt starts at fresh main in a disposable worktree. Never force-push,
rebase generated content, edit originals, or reuse output from a stale master.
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


def refresh(root):
    git(root, 'fetch', '--no-tags', 'origin',
        'refs/heads/main:refs/remotes/origin/main')
    return oid(root, 'refs/remotes/origin/main')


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
        git(root, '-c', 'user.name=github-actions[bot]', '-c',
            'user.email=41898282+github-actions[bot]@users.noreply.github.com',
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


def publish(root, max_attempts=5, before_push=None):
    root = Path(root).resolve()
    previous = None
    for attempt in range(1, max_attempts + 1):
        base = refresh(root)
        if previous and git(root, 'merge-base', '--is-ancestor', previous, base,
                            check=False).returncode != 0:
            raise RuntimeError('MAIN_HISTORY_REWRITTEN')
        with tempfile.TemporaryDirectory(prefix='family-publish-') as tmp:
            work = Path(tmp) / 'worktree'
            git(root, 'worktree', 'add', '--detach', str(work), base)
            try:
                candidate = prepare(work, base)
                if before_push:
                    before_push(attempt, base)
                if candidate == base:
                    if refresh(root) == base:
                        return {'status': 'CURRENT', 'head': base, 'attempts': attempt}
                else:
                    result = git(work, 'push', 'origin', 'HEAD:refs/heads/main', check=False)
                    latest = refresh(root)
                    if result.returncode == 0:
                        if git(root, 'merge-base', '--is-ancestor', candidate, latest,
                               check=False).returncode != 0:
                            raise RuntimeError('PUBLISHED_COMMIT_READBACK_FAILED')
                        return {'status': 'PUBLISHED', 'head': candidate, 'attempts': attempt}
                    if latest == candidate:
                        return {'status': 'PUBLISHED_READBACK', 'head': candidate, 'attempts': attempt}
                    if latest == base:
                        raise RuntimeError('PUSH_FAILED_WITHOUT_MAIN_ADVANCE: ' +
                                           result.stderr.decode(errors='replace')[-1200:])
                previous = base
                print('MAIN_ADVANCED_REGENERATE', attempt, base, flush=True)
            finally:
                # Only this disposable worktree is discarded, never the original checkout.
                git(root, 'worktree', 'remove', '--force', str(work))
    raise RuntimeError('MAIN_BUSY_RETRY_ON_NEXT_SCHEDULE')


if __name__ == '__main__':
    import json
    print(json.dumps(publish(Path(__file__).resolve().parents[2])))
