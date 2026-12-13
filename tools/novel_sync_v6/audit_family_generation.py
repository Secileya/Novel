#!/usr/bin/env python3
"""Read-only B04: verify real committed generator, generation, and full index."""
import hashlib
import importlib.util
import json
import re
import subprocess
import sys
from pathlib import Path

root = Path(sys.argv[1]).resolve()
family = "小說/家庭總檔"
current = family + "/05_Gemini_最新版閱讀分卷/"
historical = family + "/04_Gemini_01總檔五冊_2026-11-07/"
master = family + "/01_家庭完整角色設定總檔.md"
index = "tools/google_drive_mirror/family-source-index.json"
def git(*args):
    return subprocess.check_output(["git", "-C", str(root), *args])
def oid(data):
    return hashlib.sha1(b"blob " + str(len(data)).encode() + b"\0" + data).hexdigest()
def check(condition, label):
    if not condition:
        raise ValueError(label)
def read(path):
    data = (root / path).read_bytes()
    check(oid(data) == git("rev-parse", "HEAD:" + path).decode().strip(), "WORKTREE_BLOB_MISMATCH")
    return data
head = git("rev-parse", "HEAD").decode().strip()
raw = read(master)
spec = importlib.util.spec_from_file_location("generator", root / "tools/google_drive_mirror/build_family_reading_volumes.py")
generator = importlib.util.module_from_spec(spec)
spec.loader.exec_module(generator)
outputs, pieces = generator.render(raw)
check(b"".join(p.encode("utf-8") for p in pieces) == raw, "RECONSTRUCTION_FAILED")
all_paths = [x.decode("utf-8") for x in git("ls-files", "-z", "--", family).split(b"\0") if x]
generation_paths = sorted(p for p in all_paths if p.startswith(current) and p != current + "README.md")
check(generation_paths == sorted(current + name for name in outputs), "GENERATION_PATH_SET_MISMATCH")
for name, content in outputs.items():
    check(read(current + name) == content.encode("utf-8"), "GENERATION_BYTES_MISMATCH")
idx = json.loads(read(index))
check(idx["schema"] == 1 and idx["repository"] == "Secileya/Novel" and idx["branch"] == "main" and idx["sourcePrefix"] == family + "/", "INDEX_AUTHORITY_MISMATCH")
check(idx["sourceTreeSha"] == git("rev-parse", "HEAD:" + family).decode().strip(), "INDEX_TREE_STALE")
check(idx["sourceTreeSha"] == git("rev-parse", idx["sourceCommit"] + ":" + family).decode().strip(), "INDEX_SOURCE_COMMIT_MISMATCH")
rows = []
for path in sorted(all_paths):
    if path.lower().endswith((".md", ".json", ".mjs", ".svg", ".txt")):
        data = read(path)
        rows.append({"path": path, "sha": oid(data), "size": len(data)})
check(rows == idx["files"], "INDEX_FILE_SET_OR_BYTES_MISMATCH")
old = [r for r in rows if r["path"].startswith(historical) and re.match(r"01[A-E]_", Path(r["path"]).name)]
check([r["sha"] for r in old] == [
    "345a392bfe344d405156ad0c31529586be063a99",
    "ec95decd6bbbc10da73c6fc836fc9c7f336dd744",
    "2b6afba11ae729bc50de92f61cff7550f5c49643",
    "8bffcd0c4cdc87825f508a37b46d6f2fa41c220f",
    "98e35c3cfc3015cf1b946971bca28d65ea9eeed4",
], "HISTORICAL_VOLUMES_CHANGED")
check(git("status", "--porcelain", "--untracked-files=no") == b"", "TRACKED_MUTATION")
print(json.dumps({"status": "GIT_GENERATION_EXACT_NOT_DRIVE_VERIFIED", "commit": head,
 "masterBlob": oid(raw), "masterSha256": hashlib.sha256(raw).hexdigest(), "masterBytes": len(raw),
 "volumes": len(pieces), "generatedFiles": len(outputs), "indexFiles": len(rows),
 "historicalVolumesUnchanged": len(old), "indexBlob": oid(read(index)),
 "maxVolumeBytes": max(len(v.encode("utf-8")) for v in outputs.values())}, ensure_ascii=False))
