/** New independent project. Does not edit the existing mirror or its triggers. */
var NS = {
  repo: 'Secileya/Novel', account: 'Secileya', email: 'xw4761645@gmail.com',
  main: 'main', review: 'repair/stingray-reconcile-20261202',
  library: '1AwWosO_m36QNmSqsEgLMS6VHMi8jLt6_',
  delta: '1eppxXt86PrH4Xd5vNS4q3EIzc4hdBURK',
  index: '1Ok1DzG6jnxJnEcBmuqSM7ZjIaTN4yttv',
  receipts: ['1-FFBbwj8k84CoPZTsDQqkqw3iSAYebZH', '1tZEX8XzHswaQznas81xkW41CBz2YqXI1',
    '1OnhwMVfs19dB1ctMJ2XQzGqeH47rmGNE', '1vptnr5DpSsp6uzeioqxyR_3wkJlwkxi2'],
  controlName: 'NOVEL_BIDIRECTIONAL_V1', seconds: 220, filesPerRun: 60,
  geminiInbox: {id: '1RZWbx6_grSjfaqeKYaVRmxSxQ2FgMuoX',
    prefix: '小說/00_總索引與交接/Drive回補與圖像核驗/待審原件/Gemini新稿入庫'},
  maxBytes: 20 * 1024 * 1024,
  pendingPrefix: '小說/00_總索引與交接/Drive回補與圖像核驗/待審原件/自動雙向回補/',
  folderMime: 'application/vnd.google-apps.folder',
  docMime: 'application/vnd.google-apps.document'
};

function nsSha_(bytes) {
  var header = Utilities.newBlob('blob ' + bytes.length + '\u0000').getBytes();
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_1, header.concat(bytes))
    .map(function(x) { return ('0' + ((x + 256) % 256).toString(16)).slice(-2); }).join('');
}
function nsText_(bytes) { return Utilities.newBlob(bytes).getDataAsString('UTF-8'); }
function nsBytes_(text) { return Utilities.newBlob(text).getBytes(); }
function nsPath_(path) {
  if (typeof path !== 'string' || !path || path[0] === '/' || /[\\\u0000-\u001f]/.test(path) ||
      path.split('/').some(function(s) { return !s || s === '.' || s === '..'; })) throw Error('Unsafe relative path');
  return path;
}
function nsDecision_(baseGit, baseDrive, git, drive) {
  if (drive === git && drive !== null) return 'SAME';
  if (git === null) return drive !== baseDrive ? 'DRIVE_CHANGED_GIT_REMOVED' : 'KEEP_HISTORY';
  if (drive === null) return 'RESTORE_DRIVE';
  if (git !== baseGit && drive !== baseDrive) return 'CONFLICT';
  if (drive !== baseDrive) return 'DRIVE_TO_REVIEW';
  if (git !== baseGit) return 'GIT_TO_DRIVE';
  return 'SAME';
}
function nsSkip_(name) {
  return /(?:^|\/)(?:AUTO[^/]*|GPT_SYNC_CHECKPOINT|NOVEL_BIDIRECTIONAL_V1|NOVEL_SYNC_VALIDATION[^/]*|\.git)(?:\/|$)/i.test(name) ||
    /\.(?:zip|7z|rar)$/i.test(name) || /(?:閱讀分卷|阅读分卷|閱讀卷|圖鑑|图鉴|中轉|中转|暫存|暂存|歷史備份|历史备份|重複副本|重复副本|已刪除_歷史封存)/.test(name) ||
    /(?:^|\/)(?:_GITHUB_SYNC_STATE|CURRENT_SOURCE_INDEX|FILE_RECEIPTS|ROUND\d.*|MANIFEST|.*逐檔.*收據|.*清冊).*\.json$/i.test(name) ||
    /(?:^|\/)(?:_PLAN|_COMPLETE|\d{6})\.json$/i.test(name);
}
function nsReverseInventoryExcluded_(path) {
  var name = path.split('/').pop();
  return nsSkip_(path) ||
    /^04_自動同步維護與AI操作指南\/[a-f0-9]{7,40}_[^/]+_MANIFEST\.json$/i.test(path) ||
    path.indexOf('02_正文連續閱讀_來源版本保留/') === 0 &&
      /(?:^|_)VOL_\d+\.txt$|(?:閱讀|讀取)(?:總)?入口\.txt$|(?:原文|正文)索引\.json$/i.test(name) ||
    /^(?:00_目前有效閱讀定位索引\.json|00_同步整治實際核驗報告_b151305a\.md|第二輪96條核驗結果\.md)$/i.test(name);
}
function nsCandidateStatus_(entry, mainBlobs) {
  var path = entry.logicalPath || entry.path || entry.name || '';
  if (entry.removed) return 'removed';
  if (entry.awaitingReadback) return 'awaitingReadback';
  if (nsReverseInventoryExcluded_(path)) return 'excluded';
  if (entry.driveSha === 'e69de29bb2d1d6434b8b29ae775ad8c2e48c5391' ||
      entry.driveSha === '5f282702bb03ef11d7184d19c80927b47f919764') return 'emptyText';
  if (entry.driveSha && mainBlobs.has(entry.driveSha)) return 'alreadyInMain';
  if (typeof NS_KNOWN_HISTORICAL !== 'undefined' && NS_KNOWN_HISTORICAL[entry.driveSha]) return 'historical';
  return entry.driveSha ? 'sourceReview' : 'exportReview';
}
function nsCandidateReview_(c) {
  var bySha = new Set(Object.keys(c.git.files).map(function(p) { return c.git.files[p].sha; }));
  var counts = {totalRecords: 0, alreadyInMain: 0, historical: 0, excluded: 0, removed: 0, emptyText: 0,
    awaitingReadback: 0, sourceReview: 0, exportReview: 0, pending: 0};
  Object.keys(c.state.candidates).forEach(function(id) {
    counts.totalRecords++;
    counts[nsCandidateStatus_(c.state.candidates[id], bySha)]++;
  });
  counts.pending = counts.sourceReview + counts.exportReview + counts.awaitingReadback;
  return counts;
}
function nsFetch_(url, method, body, google) {
  var token = google ? ScriptApp.getOAuthToken() : PropertiesService.getScriptProperties().getProperty('NOVEL_GITHUB_TOKEN');
  if (!token) throw Error('Missing NOVEL_GITHUB_TOKEN in Script Properties');
  var options = {method: method || 'get', muteHttpExceptions: true, timeoutSeconds: 25,
    headers: {Authorization: 'Bearer ' + token}};
  if (!google) { options.headers.Accept = 'application/vnd.github+json'; options.headers['X-GitHub-Api-Version'] = '2022-11-28'; }
  if (body !== undefined) { options.contentType = 'application/json'; options.payload = JSON.stringify(body); }
  var r, code;
  for (var attempt = 0; attempt < 3; attempt++) {
    try { r = UrlFetchApp.fetch(url, options); code = r.getResponseCode(); }
    catch (transportError) {
      if (options.method !== 'get' || attempt === 2) throw transportError;
      Utilities.sleep(250 * Math.pow(2, attempt)); continue;
    }
    if (code < 500 && code !== 429) break;
    if (attempt < 2) Utilities.sleep(250 * Math.pow(2, attempt));
  }
  if (code < 200 || code >= 300) {
    // Do not log headers, tokens, response bodies, or signed URLs.
    var e = Error((google ? 'Drive' : 'GitHub') + ' HTTP ' + code); e.httpStatus = code; throw e;
  }
  return r;
}
function nsGh_(path, method, body) {
  return JSON.parse(nsFetch_('https://api.github.com/repos/' + NS.repo + path, method, body, false).getContentText());
}
function nsIdentity_() {
  if (Session.getEffectiveUser().getEmail().toLowerCase() !== NS.email) throw Error('Use Stingray Google account');
  var u = JSON.parse(nsFetch_('https://api.github.com/user', 'get', undefined, false).getContentText());
  if (u.login !== NS.account) throw Error('GitHub token must belong to Secileya');
  if (NS.repo !== 'Secileya/Novel' || NS.main !== 'main' || NS.review === 'main' || !/^repair\//.test(NS.review)) throw Error('Repository/branch guard failed');
}
function nsSnapshot_(folder) {
  var ref = NS.main.split('/').map(encodeURIComponent).join('/');
  var head = nsGh_('/git/ref/heads/' + ref).object.sha;
  var cache, cached;
  if (folder) {
    var existing = folder.getFilesByName('github-snapshot-cache.json');
    if (existing.hasNext()) {
      cache = existing.next();
      if (existing.hasNext()) throw Error('Duplicate GitHub snapshot cache files');
      try { cached = JSON.parse(cache.getBlob().getDataAsString('UTF-8')); }
      catch (invalidCache) { cached = null; }
      if (cached && cached.repo === NS.repo && cached.head === head && /^[a-f0-9]{40}$/.test(cached.tree) &&
          cached.files && Object.keys(cached.files).length === cached.fileCount) return cached;
    }
  }
  var commit = nsGh_('/git/commits/' + head);
  var t = nsGh_('/git/trees/' + commit.tree.sha + '?recursive=1');
  if (t.truncated) throw Error('Truncated Git tree: refusing an incomplete snapshot');
  if (t.sha !== commit.tree.sha) throw Error('Git snapshot tree mismatch');
  var files = {};
  t.tree.forEach(function(x) {
    if (x.type === 'blob') files[nsPath_(x.path)] = {sha: x.sha, mode: x.mode, size: x.size};
  });
  var snapshot = {repo: NS.repo, head: head, tree: commit.tree.sha, fileCount: Object.keys(files).length, files: files};
  if (cache) cache.setContent(JSON.stringify(snapshot));
  else if (folder) folder.createFile('github-snapshot-cache.json', JSON.stringify(snapshot), 'application/json');
  return snapshot;
}
function nsGitBytes_(sha) {
  var b = nsGh_('/git/blobs/' + sha);
  if (b.encoding !== 'base64') throw Error('Unsupported Git blob encoding');
  var bytes = Utilities.base64Decode(b.content.replace(/\s/g, ''));
  if (nsSha_(bytes) !== sha) throw Error('Git blob readback mismatch');
  return bytes;
}
function nsMeta_(id) {
  return JSON.parse(nsFetch_('https://www.googleapis.com/drive/v3/files/' + encodeURIComponent(id) +
    '?fields=id,name,mimeType,modifiedTime,size,version,trashed,parents', 'get', undefined, true).getContentText());
}
function nsDriveBytes_(meta) {
  if (meta.trashed) throw Error('Drive file is trashed');
  if (Number(meta.size || 0) > NS.maxBytes) throw Error('File exceeds configured transfer limit');
  var bytes;
  if (meta.mimeType === NS.docMime) {
    bytes = nsFetch_('https://www.googleapis.com/drive/v3/files/' + encodeURIComponent(meta.id) +
      '/export?mimeType=text%2Fplain', 'get', undefined, true).getContent();
  } else if (meta.mimeType.indexOf('application/vnd.google-apps.') === 0) {
    var unsupported = Error('Native format requires an explicit export mapping'); unsupported.unsupportedNative = true; throw unsupported;
  } else bytes = DriveApp.getFileById(meta.id).getBlob().getBytes();
  if (bytes.length > NS.maxBytes) throw Error('File exceeds configured transfer limit');
  return bytes;
}
function nsStableRead_(id) {
  var before = nsMeta_(id), bytes = nsDriveBytes_(before), after = nsMeta_(id);
  if (String(before.version) !== String(after.version) || before.modifiedTime !== after.modifiedTime) throw Error('Drive changed during read; retry next run');
  return {meta: after, bytes: bytes, sha: nsSha_(bytes)};
}
function nsJsonFile_(folder, name, value) {
  var it = folder.getFilesByName(name), f;
  if (it.hasNext()) { f = it.next(); if (it.hasNext()) throw Error('Duplicate control file: ' + name); }
  else f = folder.createFile(name, JSON.stringify(value), 'application/json');
  f.setContent(JSON.stringify(value)); return f;
}
function nsSave_(c) {
  c.state.updatedAt = new Date().toISOString();
  c.stateFile.setContent(JSON.stringify(c.state));
}
function nsLoad_() {
  var p = PropertiesService.getScriptProperties(), id = p.getProperty('NOVEL_SYNC_STATE_ID');
  if (!id) throw Error('Run setupNovelSync once');
  var f = DriveApp.getFileById(id), s = JSON.parse(f.getBlob().getDataAsString('UTF-8'));
  if (s.schema !== 1 || s.repo !== NS.repo || !s.files || !s.watch) throw Error('Invalid state; refusing reset');
  return {state: s, stateFile: f, folder: DriveApp.getFolderById(s.controlFolder),
    deadline: Date.now() + NS.seconds * 1000, used: 0};
}
function nsRoom_(c) { return c.used < NS.filesPerRun && Date.now() < c.deadline; }
function nsRun_(direction, fn) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(1000)) return {status: 'LOCK_BUSY'};
  var c;
  try {
    nsIdentity_(); c = nsLoad_();
    c.state.lastRun = {direction: direction, startedAt: new Date().toISOString(), status: 'RUNNING'};
    c.git = nsSnapshot_(c.folder); c.state.latestObservedHead = c.git.head;
    var result = fn(c);
    c.state.lastRun.status = 'CHECKPOINTED'; c.state.lastRun.result = result;
    c.state.lastRun.reverseCandidateCounts = nsCandidateReview_(c);
    var reverseResult = direction === 'BOTH' ? result.reverse : direction === 'DRIVE_TO_GITHUB' ? result : null;
    if (reverseResult) reverseResult.candidatesAwaitingSourceReview = c.state.lastRun.reverseCandidateCounts.pending;
    nsSave_(c); nsPublishIndex_(c); console.log(JSON.stringify(result)); return result;
  } catch (e) {
    if (c) { c.state.lastRun.status = 'FAILED'; c.state.lastRun.error = e.message; nsSave_(c); }
    throw e;
  } finally { lock.releaseLock(); }
}
function setupNovelSync() {
  var lock = LockService.getScriptLock(); lock.waitLock(1000);
  try {
    nsIdentity_(); var p = PropertiesService.getScriptProperties();
    if (p.getProperty('NOVEL_SYNC_STATE_ID')) return {status: 'ALREADY_CONFIGURED'};
    var delta = DriveApp.getFolderById(NS.delta), it = delta.getFoldersByName(NS.controlName);
    var root = it.hasNext() ? it.next() : delta.createFolder(NS.controlName);
    if (it.hasNext()) throw Error('Duplicate control folders');
    // Recover an interrupted setup instead of creating another state file.
    var old = root.getFilesByName('state.json');
    if (old.hasNext()) {
      var recovered = old.next(); if (old.hasNext()) throw Error('Duplicate state files');
      var check = JSON.parse(recovered.getBlob().getDataAsString('UTF-8'));
      if (check.schema !== 1 || check.repo !== NS.repo) throw Error('Invalid recovery state');
      p.setProperty('NOVEL_SYNC_STATE_ID', recovered.getId()); return {status: 'RECOVERED'};
    }
    var startToken = JSON.parse(nsFetch_('https://www.googleapis.com/drive/v3/changes/startPageToken', 'get', undefined, true).getContentText()).startPageToken;
    var seed = JSON.parse(DriveApp.getFileById(NS.index).getBlob().getDataAsString('UTF-8'));
    if (seed.repository !== NS.repo || !Array.isArray(seed.entries)) throw Error('Invalid existing index');
    var s = {schema: 1, repo: NS.repo, controlFolder: root.getId(), files: {}, watch: {},
      candidates: {}, errors: {}, folders: {}, routes: {}, reversePending: {}, changeToken: startToken,
      discovery: {queue: [{id: NS.library, path: ''}, {id: NS.delta, path: '增量/'}], seen: {}, paths: {}, routeByFolder: {}, items: [], at: 0, pageToken: null, complete: false}};
    var reverseRoots = JSON.parse(p.getProperty('NOVEL_REVERSE_ROOTS') || '[]');
    reverseRoots.forEach(function(route) {
      if (route.reviewed !== true || !route.purpose || !route.folderId) throw Error('Reverse roots need reviewed source, purpose and folder ID');
      nsPath_(route.prefix.replace(/\/$/, ''));
      s.discovery.queue.unshift({id: route.folderId, path: '', route: route});
    });
    seed.entries.forEach(function(x) {
      if (!x.drive_id || x.status !== 'VERIFIED_DRIVE') return;
      nsPath_(x.path); s.files[x.path] = {id: x.drive_id, gitSha: x.git_blob_sha, seeded: true};
      if (s.watch[x.drive_id]) s.watch[x.drive_id].aliasOnly = true;
      else s.watch[x.drive_id] = {path: x.path, baseGit: x.git_blob_sha, seeded: true, representation: x.verification};
    });
    var snapshot = nsSnapshot_(root); s.importedReceipts = [];
    NS.receipts.forEach(function(id) {
      var raw = DriveApp.getFileById(id).getBlob().getBytes(), data = JSON.parse(nsText_(raw));
      var rows = data.receipts || data.entries;
      if (!Array.isArray(rows)) throw Error('Invalid existing receipt file: ' + id);
      var accepted = 0;
      rows.forEach(function(r) {
        var g = snapshot.files[r.path];
        if (!g || g.sha !== r.git_blob_sha || !r.drive_id || typeof r.verification !== 'string') return;
        if (!s.files[r.path]) {
          nsPath_(r.path); s.files[r.path] = {id: r.drive_id, gitSha: r.git_blob_sha, seeded: true};
          if (!s.watch[r.drive_id]) s.watch[r.drive_id] = {path: r.path, baseGit: r.git_blob_sha, seeded: true};
        }
        accepted++;
      });
      s.importedReceipts.push({id: id, fileBlob: nsSha_(raw), records: rows.length, matchedCurrentSource: accepted});
    });
    var state = nsJsonFile_(root, 'state.json', s); p.setProperty('NOVEL_SYNC_STATE_ID', state.getId());
    return {status: 'CONFIGURED', importedMappings: Object.keys(s.files).length, stateId: state.getId()};
  } finally { lock.releaseLock(); }
}
function nsPollChanges_(c) {
  if (c.changesPolled) return;
  var s = c.state; if (!s.changeToken) throw Error('Missing Drive changes baseline; refusing to skip changes');
  s.reversePending = s.reversePending || {};
  var page = JSON.parse(nsFetch_('https://www.googleapis.com/drive/v3/changes?pageToken=' + encodeURIComponent(s.changeToken) +
    '&pageSize=1000&includeRemoved=true&fields=nextPageToken,newStartPageToken,changes(fileId,removed,file(id,parents,version,modifiedTime,trashed,mimeType))',
    'get', undefined, true).getContentText());
  (page.changes || []).forEach(function(change) {
    var id = change.fileId, f = change.file;
    if (id === NS.index || id === s.controlFolder || id === NS.geminiInbox.id || NS.receipts.indexOf(id) !== -1) return;
    var candidate = s.candidates[id];
    if (candidate) {
      if (change.removed || f && f.trashed) candidate.removed = true;
      else {
        if (candidate.removed || !f || candidate.version !== String(f.version)) candidate.awaitingReadback = true;
        delete candidate.removed;
      }
    }
    if (s.watch[id]) {
      if (!f || change.removed || f.trashed || s.watch[id].version !== String(f.version)) s.reversePending[id] = true;
      return;
    }
    // Ignore metadata outside the scoped library. Do not fetch its names or content.
    if (f && !change.removed && !f.trashed) {
      if ((f.parents || []).indexOf(NS.geminiInbox.id) !== -1) return;
      var ownFolder, parent = (f.parents || []).find(function(p) {
        ownFolder = Object.keys(s.folders).find(function(k) { return s.folders[k] === p; });
        return p === NS.library || p === NS.delta || s.discovery.seen[p] || ownFolder;
      });
      if (parent && id !== s.controlFolder) {
        // Rescan only the affected parent. Seen is cleared for this parent, not the whole library.
        if (!s.discovery.queue.some(function(j) { return j.id === parent; })) {
          var route = (s.discovery.routeByFolder || {})[parent];
          if (ownFolder && ownFolder.indexOf('/原始檔/') === 0) route = {prefix: ownFolder.slice('/原始檔/'.length) + '/',
            reviewed: true, purpose: 'New original in an existing managed Git-relative folder'};
          s.discovery.queue.push({id: parent, path: (s.discovery.paths || {})[parent] || '', route: route});
          delete s.discovery.seen[parent]; s.discovery.complete = false;
        }
      }
    }
  });
  var next = page.nextPageToken || page.newStartPageToken;
  if (!next) throw Error('Drive changes response missing next token');
  s.changeToken = next; nsSave_(c); c.changesPolled = true;
}
function nsPublishIndex_(c) {
  var counts = {}, rows = Object.keys(c.git.files).sort().map(function(path) {
    var g = c.git.files[path], f = c.state.files[path], w = f && c.state.watch[f.id];
    var current = !nsSkip_(path) && !!(f && f.gitSha === g.sha && w && (w.verified || w.seeded) && !w.missing && !w.dirty && !c.state.reversePending[f.id]);
    var status = nsSkip_(path) ? 'EXCLUDED_DERIVED_OR_HISTORY' : (current ? 'VERIFIED_DRIVE' : 'DRIVE_MAPPING_PENDING');
    counts[status] = (counts[status] || 0) + 1;
    return {path: path, git_blob_sha: g.sha, drive_id: current ? f.id : null, status: status,
      verification: current ? (w.representation || 'raw_bytes_git_sha1_readback') : null};
  });
  var candidateCounts = c.state.lastRun.reverseCandidateCounts || nsCandidateReview_(c);
  var index = {schema: 1, repository: NS.repo, source_commit: c.git.head, generated_at: new Date().toISOString(),
    scope: 'One record per original Git path; pending is not proof of a missing file.', counts: counts, entries: rows,
    discovery_complete: c.state.discovery.complete, pending_reverse_candidates: candidateCounts.pending,
    reverse_candidate_counts: candidateCounts,
    last_run: c.state.lastRun};
  // Only this already designated reading index is updated, never old sync states.
  DriveApp.getFileById(NS.index).setContent(JSON.stringify(index, null, 2));
}
function nsReceipt_(c, key, value) {
  var name = nsSha_(nsBytes_(key)) + '.json', it = c.folder.getFilesByName(name);
  if (it.hasNext()) {
    var old = JSON.parse(it.next().getBlob().getDataAsString('UTF-8'));
    if (JSON.stringify(old) !== JSON.stringify(value)) throw Error('Receipt content conflict');
  } else c.folder.createFile(name, JSON.stringify(value), 'application/json');
}
function checkNovelSyncDeployment() {
  if (Session.getEffectiveUser().getEmail().toLowerCase() !== NS.email) throw Error('Use Stingray Google account');
  var token = JSON.parse(nsFetch_('https://www.googleapis.com/drive/v3/changes/startPageToken', 'get', undefined, true).getContentText()).startPageToken;
  if (!token) throw Error('Missing Drive changes token');
  var page = JSON.parse(nsFetch_('https://www.googleapis.com/drive/v3/changes?pageToken=' + encodeURIComponent(token) +
    '&pageSize=1&fields=nextPageToken,newStartPageToken,changes(fileId)', 'get', undefined, true).getContentText());
  if (!page.nextPageToken && !page.newStartPageToken) throw Error('Missing next Drive changes token');
  var index = JSON.parse(DriveApp.getFileById(NS.index).getBlob().getDataAsString('UTF-8'));
  var report = {status: 'DRIVE_CHANGES_VERIFIED', currentMappings: index.counts.VERIFIED_DRIVE,
    githubConfigured: !!PropertiesService.getScriptProperties().getProperty('NOVEL_GITHUB_TOKEN')};
  console.log(JSON.stringify(report)); return report;
}
function installNovelSync() {
  setupNovelSync();
  // Only install our new handler. Existing project triggers are not changed.
  if (!ScriptApp.getProjectTriggers().some(function(t) { return t.getHandlerFunction() === 'syncNovelBothWays'; }))
    ScriptApp.newTrigger('syncNovelBothWays').timeBased().everyMinutes(5).create();
  return {status: 'TRIGGER_INSTALLED', handler: 'syncNovelBothWays'};
}
function syncNovelBothWays() {
  return nsRun_('BOTH', function(c) {
    // Split the budget: discovery/forward must not starve changed Drive originals.
    var original = c.deadline; c.deadline = Math.min(original, Date.now() + NS.seconds * 500);
    var reverse = nsReverse_(c); c.deadline = original; c.used = 0;
    var forward = nsForward_(c);
    c.used = 0;
    var triage = nsTriageOriginals_(c);
    return {reverse: reverse, forward: forward, triage: triage};
  });
}

/* Exact Git blob matches checked against the fixed commits named below. */
var NS_KNOWN_HISTORICAL = {
  "025d0edca35c25bf0909fd07f06183cc9f52ab26": "ac42f26",
  "0bb526351226f48215c3c5db84722b9110e5a299": "b1ee6d2",
  "104046b11cd3783552e3a10cc31d2445b0d0f67a": "ac42f26",
  "16a38b81083a8deb263f4f2eb5a7ecaa15caef38": "04474db",
  "211e2df6a34aaac801fd9f67865f2900fe26d16b": "c8af483",
  "29b591967dfe73221853ca5a375f793a19b70edc": "c8af483",
  "307fe827a9e48d59dd74c8c405ca06a74696a0e9": "04474db",
  "344cb8591be503c6f2b5fd6193ca2cc2f1d983b7": "c6fbe2d",
  "35b1b7952163ea716bf6c559cc1ed69840eb78b9": "3234d9e",
  "411960be6d2d691f02c49a04d17e3eb185f84dcc": "e6f3b21",
  "41bef26525c368c5c6d41c1e70494bf7d00913c8": "9d6721e",
  "41cbce3028bbbd4c0d8cd80b659cdbdde84bcac9": "b84d99a",
  "437599cde25b5ef495ca29b940c4afe3f428b9ae": "14a38e1",
  "49e5a6089777f79e9b5d0fe4a41f64ff61ec7e0e": "3234d9e",
  "4decd5840fbed6ef034d5aba6c8a773cfbbd5dea": "9d6721e",
  "5b6dde7b1fdb20c56c59f5fa45305813955a041f": "e6f3b21",
  "64d8430e0b629f5db0449c9970de54642201efc3": "e6f3b21",
  "66d6d882957c61f1b4e60a3e739da67fb463c1d0": "c6fbe2d",
  "7898870dbc25adc877ba10d0a00f4cf6338c2f9a": "9d6721e",
  "78e253e50cb531275bcda07031a7858d48b54b10": "e6f3b21",
  "86e2e13a4a822b20fc119ac4f4aad40071192df4": "3234d9e",
  "87969b3acd5ae4bce55861b98161062311f3bf4c": "e6f3b21",
  "8e03d9fb502f5ea5ba6ab0ef3323b744b5d5f98c": "9d6721e",
  "9569a04b0d83a99c4fd8e7e97f28ede737741247": "c8af483",
  "9a5151f1ffe19d0e578cc746c7c09a03d0c9f73c": "9d6721e",
  "9af7aadaae216100e2c3133165979f9fb54c2cd3": "e6f3b21",
  "9b4a939fb575dcc47026caea83ef0cd6c71cd5c1": "9d6721e",
  "9d4eceed4662a8ba434480d98dcabad4c088dce0": "c6fbe2d",
  "be95659554d8dc474c6ba382d57f86d1783f2d83": "e6f3b21",
  "c31d8e2397cb51d81c9d8227a8c43ac1388d5c0a": "3234d9e",
  "c3997206d7db60f45d95db659e54bfa1a6092f18": "b1ee6d2",
  "c3c1e0d305ad1fde37dafae2bd8f08ff9a307788": "3234d9e",
  "d45d493c318e5dbed05d4509c2f671e527e35a8d": "9d6721e",
  "dba4cc6257e1938c653e20274d1a4515716d8795": "b84d99a",
  "ec857c253aa7e45ecbde7c354f0993941a507b46": "9d6721e"
};

var NS_OFFICE_EXPORTS = {
  'application/vnd.google-apps.document': ['docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
  'application/vnd.google-apps.spreadsheet': ['xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],
  'application/vnd.google-apps.presentation': ['pptx', 'application/vnd.openxmlformats-officedocument.presentationml.presentation']
};

function nsProjectOriginal_(path) {
  return /^小說\/[^/.][^/]*\/.+/.test(path) && !nsReverseInventoryExcluded_(path) &&
    !/(?:^|\/)(?:\.[^/]+|AGENTS\.md|待審原件|核驗清冊|同步維護原件|Drive回補與圖像核驗|歷史版本[^/]*|[^/]*衍生閱讀[^/]*|[A-Fa-f0-9]{7,40}_[^/]*(?:補件|核驗))(?=\/|$)/.test(path);
}

function nsOriginalRoute_(folder, prefix, meta) {
  if (!/^小說\//.test(prefix) || !meta.name || /[\\/\u0000-\u001f]/.test(meta.name)) return null;
  var office = NS_OFFICE_EXPORTS[meta.mimeType];
  var name = meta.name;
  if (office && !name.toLowerCase().endsWith('.' + office[0])) name += '.' + office[0];
  var path = nsPath_(prefix + name);
  if (!nsProjectOriginal_(path) || !/\.(?:md|txt|csv|tsv|json|pdf|png|webp|jpe?g|gif|svg|docx|xlsx|pptx)$/i.test(name)) return null;
  if (/^(?:\.env|id_rsa|id_ed25519)$|(?:credential|password|secret|api[_ -]?key|oauth|私密|憑證|密鑰|帳密)/i.test(name)) return null;
  return {path: path, reviewed: true, managedParent: folder, export: office && office[1], purpose: 'Verified managed project path'};
}

function nsManagedFolderRoute_(c, folderId) {
  var s = c.state, parent = s.folders && s.folders['/原始檔'];
  var root = s.folders && s.folders['/原始檔/小說'];
  if (!root || !parent || !folderId) return '';
  c.managedFolderRoutes = c.managedFolderRoutes || Object.create(null);
  if (Object.prototype.hasOwnProperty.call(c.managedFolderRoutes, folderId)) return c.managedFolderRoutes[folderId];
  var names = [], id = folderId, seen = {};
  while (id && !seen[id] && names.length < 32) {
    seen[id] = true;
    var meta = nsMeta_(id), parents = meta.parents || [];
    if (meta.trashed || meta.mimeType !== NS.folderMime || parents.length !== 1) break;
    if (id === root) {
      if (meta.name !== '小說' || parents[0] !== parent) break;
      var original = nsMeta_(parent);
      if (!original.trashed && (original.parents || []).indexOf(s.controlFolder) !== -1) {
        return c.managedFolderRoutes[folderId] = '小說/' + (names.length ? names.reverse().join('/') + '/' : '');
      }
      break;
    }
    if (!meta.name || /[\\/\u0000-\u001f]/.test(meta.name) || nsSkip_(meta.name)) break;
    names.push(meta.name);
    id = parents[0];
  }
  return c.managedFolderRoutes[folderId] = '';
}

function nsRouteForLiveOriginal_(c, meta) {
  var parents = meta.parents || [];
  if (parents.length !== 1) return null;
  var prefix = nsManagedFolderRoute_(c, parents[0]);
  return prefix ? nsOriginalRoute_(parents[0], prefix, meta) : null;
}

function nsPreserveNative_(id, route) {
  var before = nsMeta_(id);
  if (before.trashed || !NS_OFFICE_EXPORTS[before.mimeType] || !route.export) throw Error('Source export format changed');
  var bytes = nsFetch_('https://www.googleapis.com/drive/v3/files/' + encodeURIComponent(id) +
    '/export?mimeType=' + encodeURIComponent(route.export), 'get', undefined, true).getContent();
  if (!bytes.length || bytes.length > NS.maxBytes) throw Error('Native export empty or over transfer limit');
  var after = nsMeta_(id);
  if (String(before.version) !== String(after.version) || before.modifiedTime !== after.modifiedTime ||
      JSON.stringify(before.parents) !== JSON.stringify(after.parents) || before.name !== after.name) throw Error('Drive changed during native export');
  return {meta: after, bytes: bytes, sha: nsSha_(bytes), export: route.export};
}

function nsPublicProjectBytes_(r, path) {
  if (!r.bytes.length) return false;
  var secret = /-----BEGIN [A-Z ]*PRIVATE KEY-----|\b(?:ghp_|github_pat_|gho_|xox[baprs]-|sk-proj-)[a-z0-9_-]{16,}|\bAIza[a-z0-9_-]{30,}|\bAKIA[0-9A-Z]{16}\b|["']?(?:client_secret|refresh_token|access_token|api_key)["']?\s*[:=]\s*["'][^"'\s]{16,}/i;
  if (/\.(?:docx|xlsx|pptx)$/i.test(path)) {
    try {
      var parts = Utilities.unzip(Utilities.newBlob(r.bytes, 'application/zip', 'office.zip'));
      var size = 0;
      return parts.length > 0 && parts.length <= 2000 && parts.every(function(part) {
        if (/(?:vbaProject|embeddings\/|activeX\/)/i.test(part.getName())) return false;
        if (!/\.(?:xml|rels|txt)$/i.test(part.getName())) return true;
        var text = part.getDataAsString('UTF-8'); size += text.length;
        return size <= 20 * 1024 * 1024 && !secret.test(text.replace(/<[^>]+>/g, '')) && !secret.test(text);
      });
    } catch (e) { return false; }
  }
  if (/\.(?:md|txt|csv|tsv|json|svg)$/i.test(path)) return !secret.test(nsText_(r.bytes));
  return /\.(?:pdf|png|webp|jpe?g|gif)$/i.test(path);
}

function nsHoldOriginal_(c, id, r, path, reason) {
  var s = c.state, w = s.watch[id];
  s.candidates[id] = {id: id, name: r.meta.name, path: path, mime: r.meta.mimeType,
    driveSha: r.sha, version: String(r.meta.version), reason: reason, heldInDrive: true};
  if (w) w.heldSha = r.sha;
  else delete s.routes[id];
  delete s.reversePending[id]; delete s.errors['drive:' + id];
  c.used++; nsSave_(c);
}

function nsTriageOriginals_(c) {
  var s = c.state, hashes = new Set(Object.keys(c.git.files).map(function(p) { return c.git.files[p].sha; }));
  var ids = Object.keys(s.candidates).filter(function(id) {
    var a = s.candidates[id], status = nsCandidateStatus_(a, hashes);
    return status === 'awaitingReadback' || (!a.triagedVersion && !s.reversePending[id] && (status === 'sourceReview' || status === 'exportReview'));
  }).sort();
  var after = s.triageAfterId || '';
  ids = ids.filter(function(id) { return id > after; }).concat(ids.filter(function(id) { return id <= after; }));
  var inspected = 0, routed = 0, held = 0;
  for (var j = 0; j < ids.length && inspected < 10 && nsRoom_(c); j++) {
    var id = ids[j], a = s.candidates[id];
    s.triageAfterId = id; inspected++; c.used++;
    try {
      var meta = nsMeta_(id);
      if (meta.trashed) { a.removed = true; continue; }
      var route = nsRouteForLiveOriginal_(c, meta);
      if (route && !s.watch[id]) {
        s.routes[id] = route; s.reversePending[id] = true; routed++;
        a.triagedVersion = String(meta.version);
        continue;
      }
      if (a.awaitingReadback || a.version !== String(meta.version)) {
        var raw;
        try { raw = nsStableRead_(id); }
        catch (error) { if (!error.unsupportedNative) throw error; }
        a.driveSha = raw ? raw.sha : null;
        delete a.awaitingReadback;
      }
      a.version = String(meta.version); a.triagedVersion = a.version; a.heldInDrive = true;
      if (!hashes.has(a.driveSha)) held++;
      delete s.errors['candidate:' + id];
    } catch (e) {
      if (e.httpStatus === 404) a.removed = true;
      else s.errors['candidate:' + id] = {id: id, reason: e.message};
    }
  }
  return {inspected: inspected, routed: routed, retainedForReview: held};
}

function enableNovelProductionReverse() {
  var lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    nsIdentity_();
    var c = nsLoad_(), root = c.state.folders && c.state.folders['/原始檔/小說'];
    if (!root || nsManagedFolderRoute_(c, root) !== '小說/') throw Error('Managed novel originals folder could not be verified');
    var p = PropertiesService.getScriptProperties();
    p.setProperty('NOVEL_MAIN_WRITE_PREFIXES', JSON.stringify(['小說']));
    p.setProperty('NOVEL_AUTO_MAIN_ENABLED', 'true');
    return {enabled: true, root: root};
  } finally { lock.releaseLock(); }
}

/** Direction 1: GitHub main -> directly readable Drive originals. */
function syncGitHubToDrive() { return nsRun_('GITHUB_TO_DRIVE', nsForward_); }

function nsContains_(whole, part) {
  outer: for (var i = 0; i <= whole.length - part.length; i++) {
    for (var j = 0; j < part.length; j++) if (whole[i + j] !== part[j]) continue outer;
    return true;
  }
  return false;
}
function nsObserve_(c, id, path) {
  var w = c.state.watch[id], route = c.state.routes && c.state.routes[id];
  var r = w && w.nativeExport && route ? nsPreserveNative_(id, route) : nsStableRead_(id);
  var g = c.git.files[path];
  if (!w) w = c.state.watch[id] = {path: path, baseGit: g ? g.sha : null};
  if (!w.baseDrive) {
    var expected = w.baseGit, exact = r.sha === expected;
    var embedded = false;
    if (!exact && expected && nsText_(r.bytes).indexOf('Source Git blob SHA: ' + expected) >= 0)
      embedded = nsContains_(r.bytes, nsGitBytes_(expected));
    if (!exact && !embedded) {
      w.dirty = true; w.unbaselined = true;
      c.state.candidates[id] = {id: id, path: path, reason: 'UNBASELINED_DIFFERENCE', driveSha: r.sha};
      return r;
    }
    w.baseDrive = r.sha; w.verified = true;
    w.representation = embedded ? 'exact_source_bytes_embedded_with_sha_header' : 'raw_bytes_git_sha1_readback';
  }
  w.version = String(r.meta.version); w.modifiedTime = r.meta.modifiedTime;
  w.missing = false; w.dirty = r.sha !== w.baseDrive; return r;
}
function nsDiscover_(c) {
  var d = c.state.discovery, bySha = {};
  d.items = d.items || [];
  d.at = d.at || 0;
  Object.keys(c.git.files).forEach(function(p) { if (nsSkip_(p)) return; var sha = c.git.files[p].sha; (bySha[sha] || (bySha[sha] = [])).push(p); });
  while (d.queue.length && nsRoom_(c)) {
    var job = d.queue[0];
    d.paths = d.paths || {}; d.paths[job.id] = job.path;
    d.routeByFolder = d.routeByFolder || {}; if (job.route) d.routeByFolder[job.id] = job.route;
    if (d.seen[job.id] && !d.items.length) { d.queue.shift(); continue; }
    if (!d.items.length) {
      var q = "'" + job.id.replace(/'/g, "\\'") + "' in parents and trashed = false";
      var url = 'https://www.googleapis.com/drive/v3/files?q=' + encodeURIComponent(q) +
        '&pageSize=100&fields=nextPageToken,files(id,name,mimeType,size,version,modifiedTime,parents)' +
        (d.pageToken ? '&pageToken=' + encodeURIComponent(d.pageToken) : '');
      var page = JSON.parse(nsFetch_(url, 'get', undefined, true).getContentText());
      d.items = page.files || []; d.at = 0; d.nextPage = page.nextPageToken || null;
    }
    while (d.at < d.items.length && nsRoom_(c)) {
      var f = d.items[d.at], logical = job.path + f.name;
      if (f.id !== NS.geminiInbox.id && !nsSkip_(logical)) {
        if (f.mimeType === NS.folderMime) {
          var childRoute = job.route ? Object.assign({}, job.route, {prefix: job.route.prefix.replace(/\/$/, '') + '/' + f.name + '/'}) : null;
          d.queue.push({id: f.id, path: logical + '/', route: childRoute});
        }
        else if (!c.state.watch[f.id]) {
          try {
            var managed = null;
            if (job.route && job.route.purpose === 'New original in an existing managed Git-relative folder') {
              managed = nsOriginalRoute_(job.id, job.route.prefix, f);
            }
            if (managed && managed.export) {
              c.state.routes[f.id] = managed; c.state.reversePending[f.id] = true;
              delete c.state.errors[f.id];
              d.at++; c.used++; nsSave_(c); continue;
            }
            var raw = nsStableRead_(f.id), matches = bySha[raw.sha] || [];
            if (matches.length && c.state.candidates[f.id]) {
              c.state.candidates[f.id] = {id: f.id, name: f.name, logicalPath: logical, mime: f.mimeType,
                driveSha: raw.sha, version: String(raw.meta.version), reason: 'NEEDS_SOURCE_AND_DESTINATION_REVIEW'};
            }
            if (matches.length) matches.forEach(function(path) {
              if (!c.state.files[path] || c.state.files[path].gitSha !== raw.sha) {
                c.state.files[path] = {id: f.id, gitSha: raw.sha};
                // Multiple Git paths may reuse identical bytes; each keeps its own index row.
                if (!c.state.watch[f.id]) c.state.watch[f.id] = {path: path, baseGit: raw.sha, baseDrive: raw.sha, aliasOnly: true,
                  version: String(raw.meta.version), modifiedTime: raw.meta.modifiedTime, verified: true};
              }
            });
            else if (managed) {
              c.state.routes[f.id] = managed; c.state.reversePending[f.id] = true;
            }
            else if (job.route && job.route.purpose !== 'New original in an existing managed Git-relative folder' &&
                (f.mimeType !== NS.docMime || job.route.nativeText === true)) {
              var proposed = nsPath_(job.route.prefix.replace(/\/$/, '') + '/' + f.name + (f.mimeType === NS.docMime ? '.txt' : ''));
              c.state.routes = c.state.routes || {}; c.state.routes[f.id] = {path: proposed, reviewed: true,
                purpose: job.route.purpose, export: f.mimeType === NS.docMime ? 'text/plain' : undefined};
              c.state.reversePending[f.id] = true;
            } else if (!nsReverseInventoryExcluded_(logical) || c.state.candidates[f.id]) {
              c.state.candidates[f.id] = {id: f.id, name: f.name, logicalPath: logical, mime: f.mimeType,
                driveSha: raw.sha, version: String(raw.meta.version), reason: 'NEEDS_SOURCE_AND_DESTINATION_REVIEW'};
            }
            delete c.state.errors[f.id];
          } catch (e) {
            if (e.unsupportedNative) c.state.candidates[f.id] = {id: f.id, name: f.name, logicalPath: logical,
              mime: f.mimeType, reason: 'EXPORT_MAPPING_REQUIRED'};
            else c.state.errors[f.id] = {id: f.id, reason: e.message, logicalPath: logical, kind: 'DISCOVERY'};
          }
        }
      }
      d.at++; c.used++; nsSave_(c);
    }
    if (d.at === d.items.length) {
      d.items = []; d.at = 0;
      if (d.nextPage) d.pageToken = d.nextPage;
      else { d.seen[job.id] = true; d.queue.shift(); d.pageToken = null; }
      nsSave_(c);
    }
  }
  d.complete = !d.queue.length; nsSave_(c); return d.complete;
}
function nsTargetFolder_(c, path) {
  var parent = c.folder, current = '', parts = path.split('/'); parts.pop();
  ['原始檔'].concat(parts).forEach(function(name) {
    current += '/' + name;
    if (c.state.folders[current]) parent = DriveApp.getFolderById(c.state.folders[current]);
    else { var it = parent.getFoldersByName(name); parent = it.hasNext() ? it.next() : parent.createFolder(name); c.state.folders[current] = parent.getId(); }
  });
  return parent;
}
function nsUpload_(c, path, git) {
  if (git.mode !== '100644' && git.mode !== '100755') throw Error('Unsupported Git mode: ' + git.mode);
  if (git.size > NS.maxBytes) throw Error('Source exceeds configured transfer limit');
  var folder = nsTargetFolder_(c, path), name = path.split('/').pop();
  var marker = 'NOVEL_SYNC_V1 ' + git.sha, it = folder.getFilesByName(name), file;
  while (it.hasNext()) {
    var existing = it.next();
    // Hash matching also recovers a crash between createFile and setDescription/saveState.
    if (nsSha_(existing.getBlob().getBytes()) === git.sha) { file = existing; break; }
  }
  var bytes = nsGitBytes_(git.sha);
  if (!file) {
    var ext = name.split('.').pop().toLowerCase();
    var mime = {md: 'text/markdown', txt: 'text/plain', json: 'application/json', png: 'image/png', webp: 'image/webp',
      jpg: 'image/jpeg', jpeg: 'image/jpeg', svg: 'image/svg+xml', csv: 'text/csv', pdf: 'application/pdf', gif: 'image/gif',
      docx: NS_OFFICE_EXPORTS['application/vnd.google-apps.document'][1],
      xlsx: NS_OFFICE_EXPORTS['application/vnd.google-apps.spreadsheet'][1],
      pptx: NS_OFFICE_EXPORTS['application/vnd.google-apps.presentation'][1]}[ext] || 'application/octet-stream';
    file = folder.createFile(Utilities.newBlob(bytes, mime, name));
    file.setDescription(marker);
  }
  var read = nsStableRead_(file.getId());
  if (read.sha !== git.sha || read.bytes.length !== bytes.length) throw Error('Drive upload readback failed');
  nsReceipt_(c, 'G2D:' + path + ':' + git.sha + ':' + file.getId(), {direction: 'GITHUB_TO_DRIVE', path: path,
    gitBlob: git.sha, driveId: file.getId(), bytes: bytes.length, verification: 'RAW_GIT_BLOB_READBACK'});
  c.state.files[path] = {id: file.getId(), gitSha: git.sha};
  c.state.watch[file.getId()] = {path: path, baseGit: git.sha, baseDrive: read.sha,
    version: String(read.meta.version), modifiedTime: read.meta.modifiedTime, verified: true};
  nsSave_(c); return file.getId();
}
function nsForward_(c) {
  nsPollChanges_(c);
  var s = c.state, uploaded = 0, reused = 0;
  // First inventory existing files. No blind full reupload while discovery is partial.
  if (!s.discovery.complete && !nsDiscover_(c)) return {status: 'DISCOVERY_CHECKPOINTED', scanned: c.used, remainingFolders: s.discovery.queue.length};
  // Retry unreadable discovery files before classifying any unlocated path as missing.
  var unreadable = Object.keys(s.errors).filter(function(k) { return s.errors[k].kind === 'DISCOVERY'; });
  for (var retry = 0; retry < unreadable.length && nsRoom_(c); retry++) {
    var key = unreadable[retry];
    try {
      var raw = nsStableRead_(key), matched = false;
      Object.keys(c.git.files).forEach(function(p) {
        if (c.git.files[p].sha !== raw.sha) return;
        s.files[p] = {id: key, gitSha: raw.sha};
        s.watch[key] = {path: p, baseGit: raw.sha, baseDrive: raw.sha, verified: true, aliasOnly: true,
          version: String(raw.meta.version), modifiedTime: raw.meta.modifiedTime}; matched = true;
      });
      if (!matched) s.candidates[key] = {id: key, name: raw.meta.name, mime: raw.meta.mimeType,
        driveSha: raw.sha, reason: 'NEEDS_SOURCE_AND_DESTINATION_REVIEW'};
      delete s.errors[key];
    } catch (e) { s.errors[key].reason = e.message; }
    c.used++; nsSave_(c);
  }
  var uncertainDiscovery = Object.keys(s.errors).some(function(k) { return s.errors[k].kind === 'DISCOVERY'; });
  var paths = Object.keys(c.git.files).filter(function(p) {
    if (nsSkip_(p) || NS.validation && p.indexOf(NS.validation + '/') !== 0) return false;
    var f = s.files[p], w = f && s.watch[f.id];
    return !(f && f.gitSha === c.git.files[p].sha && w && w.verified && !w.dirty && !w.missing && !s.reversePending[f.id]);
  }).sort();
  if (s.forwardAfter) paths = paths.filter(function(p) { return p > s.forwardAfter; }).concat(paths.filter(function(p) { return p <= s.forwardAfter; }));
  for (var i = 0; i < paths.length && nsRoom_(c); i++) {
    var path = paths[i], g = c.git.files[path], known = s.files[path];
    if (!known && uncertainDiscovery) continue;
    try {
      if (known) {
        var r, w = s.watch[known.id];
        try { r = nsObserve_(c, known.id, path); }
        catch (readError) {
          if (readError.httpStatus !== 404 && readError.message !== 'Drive file is trashed') throw readError;
          w.missing = true;
        }
        if (!w.missing && known.gitSha === g.sha && w.verified && !w.dirty) { reused++; s.forwardAfter = path; c.used++; nsSave_(c); continue; }
        // Preserve edits before publishing another current Git copy.
        if (!w.missing && w.dirty && (w.heldSha === r.sha || w.lastStagedSha !== r.sha)) { s.forwardAfter = path; c.used++; nsSave_(c); continue; }
      }
      nsUpload_(c, path, g); uploaded++; delete s.errors['git:' + path];
    } catch (e) { s.errors['git:' + path] = {path: path, reason: e.message}; }
    s.forwardAfter = path; c.used++; nsSave_(c);
  }
  if (i >= paths.length) { s.forwardAfter = ''; s.forwardPassHead = c.git.head; }
  return {status: 'CHECKPOINTED', sourceHead: c.git.head, uploaded: uploaded, reused: reused,
    pendingAtStart: paths.length, afterPath: s.forwardAfter, errors: Object.keys(s.errors).length};
}

/** Direction 2: approved Drive originals to main; ambiguous versions to review. */
function syncDriveToGitHub() { return nsRun_('DRIVE_TO_GITHUB', nsReverse_); }

function nsStage_(c, id, r, proposedPath, reason) {
  nsPath_(proposedPath);
  var branch = NS.review;
  if (branch === NS.main || !/^repair\//.test(branch)) throw Error('Refusing to write a protected branch');
  var ref;
  try { ref = nsGh_('/git/ref/heads/' + branch.split('/').map(encodeURIComponent).join('/')); }
  catch (e) {
    if (e.httpStatus !== 404) throw e;
    ref = nsGh_('/git/refs', 'post', {ref: 'refs/heads/' + branch, sha: c.git.head});
  }
  var head = ref.object.sha, commit = nsGh_('/git/commits/' + head);
  var name = r.meta.name.replace(/[\\/\u0000-\u001f]/g, '_');
  if (r.export) name = proposedPath.split('/').pop();
  else if (r.meta.mimeType === NS.docMime && !/\.txt$/i.test(name)) name += '.txt';
  var route = (c.state.routes || {})[id];
  var prefix = route && route.inboxId ? NS.geminiInbox.prefix + '/' : NS.pendingPrefix;
  var base = prefix + id + '/' + r.sha + '/', target = nsPath_(base + 'original/' + name);
  var provenance = {schema: 1, driveId: id, originalName: r.meta.name, mime: r.meta.mimeType,
    driveVersion: String(r.meta.version), sourceModifiedTime: r.meta.modifiedTime,
    sourceBlob: r.sha, bytes: r.bytes.length, proposedPath: proposedPath, reason: reason,
    authority: 'PENDING_REVIEW_NOT_CANON', export: r.export || (r.meta.mimeType === NS.docMime ? 'text/plain; native formatting/history not included' : 'original raw bytes')};
  var pbytes = nsBytes_(JSON.stringify(provenance, null, 2));
  var blob = nsGh_('/git/blobs', 'post', {encoding: 'base64', content: Utilities.base64Encode(r.bytes)});
  if (blob.sha !== r.sha) throw Error('GitHub upload blob mismatch');
  var pb = nsGh_('/git/blobs', 'post', {encoding: 'base64', content: Utilities.base64Encode(pbytes)});
  if (pb.sha !== nsSha_(pbytes)) throw Error('GitHub provenance mismatch');
  var tree = nsGh_('/git/trees', 'post', {base_tree: commit.tree.sha, tree: [
    {path: target, mode: '100644', type: 'blob', sha: blob.sha},
    {path: base + 'SOURCE.json', mode: '100644', type: 'blob', sha: pb.sha}]});
  // Crash recovery: if the tree is already identical, do not create another commit.
  var finalHead = head;
  if (tree.sha !== commit.tree.sha) {
    var next = nsGh_('/git/commits', 'post', {message: 'sync: preserve Drive original ' + id + ' (' + reason + ')', tree: tree.sha, parents: [head]});
    // Fast-forward only. Concurrent branch changes reject this update; retry on next run.
    nsGh_('/git/refs/heads/' + branch.split('/').map(encodeURIComponent).join('/'), 'patch', {sha: next.sha, force: false}); finalHead = next.sha;
  }
  if (nsSha_(nsGitBytes_(r.sha)) !== r.sha) throw Error('GitHub source readback failed');
  nsReceipt_(c, 'D2G:' + id + ':' + r.sha, {direction: 'DRIVE_TO_REVIEW', driveId: id,
    sourceBlob: r.sha, target: target, proposedPath: proposedPath, verification: 'GIT_BLOB_READBACK'});
  return {commit: finalHead, path: target};
}
function nsApprovals_() {
  var raw = PropertiesService.getScriptProperties().getProperty('NOVEL_REVERSE_MAPPINGS') || '{}';
  var mappings = JSON.parse(raw);
  Object.keys(mappings).forEach(function(id) {
    var m = mappings[id];
    if (m.reviewed !== true || typeof m.purpose !== 'string' || !m.purpose.trim()) throw Error('Reverse mapping requires reviewed source and purpose');
    nsPath_(m.path);
    if (nsSkip_(m.path)) throw Error('Derived/archive sources are not reverse originals');
  });
  return mappings;
}
function nsScanGeminiInbox_(c) {
  var s = c.state, inbox = NS.geminiInbox;
  var q = "'" + inbox.id + "' in parents and trashed = false";
  var url = 'https://www.googleapis.com/drive/v3/files?q=' + encodeURIComponent(q) +
    '&pageSize=100&fields=nextPageToken,incompleteSearch,files(id,name,mimeType,version)' +
    (s.geminiPageToken ? '&pageToken=' + encodeURIComponent(s.geminiPageToken) : '');
  var page = JSON.parse(nsFetch_(url, 'get', undefined, true).getContentText());
  if (page.incompleteSearch) throw Error('Gemini inbox search incomplete');
  s.routes = s.routes || {};
  (page.files || []).forEach(function(f) {
    var managed = s.routes[f.id], watched = s.watch[f.id];
    if (nsSkip_(f.name) || (watched && !(managed && managed.inboxId === inbox.id))) return;
    var nativeDoc = f.mimeType === NS.docMime;
    if (!nativeDoc && (!/\.(?:md|txt)$/i.test(f.name) || !/^(?:text\/|application\/octet-stream$)/i.test(f.mimeType))) return;
    var name = f.name.replace(/[\\/\u0000-\u001f]/g, '_');
    if (nativeDoc && !/\.txt$/i.test(name)) name += '.txt';
    var path = nsPath_(inbox.prefix + '/' + name);
    s.routes[f.id] = {path: path, reviewed: true, purpose: 'Gemini manuscript intake', allowMain: false,
      inboxId: inbox.id, export: nativeDoc ? 'text/plain' : undefined};
    if (!watched || watched.version !== String(f.version)) s.reversePending[f.id] = true;
    delete s.candidates[f.id];
  });
  s.geminiPageToken = page.nextPageToken || null;
  s.geminiLastScan = {at: new Date().toISOString(), filesSeen: (page.files || []).length};
  nsSave_(c);
}
function nsReverse_(c) {
  nsPollChanges_(c);
  var s = c.state, inboxScanError;
  try { nsScanGeminiInbox_(c); }
  catch (e) { inboxScanError = e.message; }
  var approvals = Object.assign({}, s.routes || {}, nsApprovals_()), staged = 0, mainWrites = 0, conflicts = 0, unchanged = 0;
  Object.keys(s.routes || {}).forEach(function(id) { if (s.routes[id].inboxId) approvals[id] = s.routes[id]; });
  var ids = Object.keys(s.watch).filter(function(id) { var w = s.watch[id]; return w.seeded || (w.dirty && !w.lastStagedSha && !w.heldSha) || s.reversePending[id]; })
    .concat(Object.keys(approvals).filter(function(id) { return !s.watch[id] || s.reversePending[id]; }))
    .filter(function(id, i, a) { return a.indexOf(id) === i; }).sort();
  var priority = ids.filter(function(id) { return !!(approvals[id] && approvals[id].inboxId); });
  var normal = ids.filter(function(id) { return !approvals[id] || !approvals[id].inboxId; });
  var afterId = s.reverseAfterId || '';
  ids = priority.concat(normal.filter(function(id) { return id > afterId; }), normal.filter(function(id) { return id <= afterId; }));
  for (var i = 0; i < ids.length && nsRoom_(c); i++) {
    var id = ids[i], w = s.watch[id], approval = approvals[id];
    if (i >= priority.length) s.reverseAfterId = id;
    try {
      var meta = nsMeta_(id);
      if (meta.trashed || approval && approval.inboxId && (meta.parents || []).indexOf(approval.inboxId) === -1) {
        if (w) { w.missing = true; w.seeded = false; w.dirty = false; }
        if (!w && approval && approval.inboxId) delete s.routes[id];
        delete s.reversePending[id]; c.used++; nsSave_(c); continue;
      }
      if (w && !w.seeded && w.version === String(meta.version) && w.modifiedTime === meta.modifiedTime && !w.dirty) {
        delete s.reversePending[id];
        unchanged++; c.used++; nsSave_(c); continue;
      }
      var path = w ? w.path : approval.path, r;
      if (w) { r = nsObserve_(c, id, path); w.seeded = false; }
      else r = approval.managedParent && approval.export ? nsPreserveNative_(id, approval) : nsStableRead_(id);
      if (approval && approval.inboxId && (r.meta.parents || []).indexOf(approval.inboxId) === -1) throw Error('File moved out of the Gemini inbox during read');
      var liveRoute = nsRouteForLiveOriginal_(c, r.meta);
      if (approval && approval.managedParent && (!liveRoute || liveRoute.path !== approval.path || liveRoute.managedParent !== approval.managedParent)) {
        nsHoldOriginal_(c, id, r, path, 'MANAGED_SOURCE_MOVED_OR_RENAMED');
        continue;
      }
      var git = c.git.files[path], decision = w ? nsDecision_(w.baseGit, w.baseDrive || null, git ? git.sha : null, r.sha) : (git ? 'UNBASELINED_DIFFERENCE' : 'NEW_APPROVED_SOURCE');
      if (w && w.unbaselined) decision = 'UNBASELINED_DIFFERENCE';
      if (git && r.sha === git.sha) {
        if (!w) w = s.watch[id] = {path: path, aliasOnly: !!(s.files[path] && s.files[path].id !== id)};
        w.baseGit = git.sha; w.baseDrive = r.sha; w.dirty = false; w.verified = true; w.unbaselined = false;
        if (r.export) w.nativeExport = true;
        w.version = String(r.meta.version); w.modifiedTime = r.meta.modifiedTime;
        if (!w.aliasOnly) s.files[path] = {id: id, gitSha: git.sha}; decision = 'SAME';
      }
      if (decision === 'SAME' || decision === 'GIT_TO_DRIVE' || decision === 'KEEP_HISTORY' ||
          (w && w.lastStagedSha === r.sha)) { unchanged++; }
      else {
        var eligible = (!w || !w.aliasOnly || s.files[path] && s.files[path].id === id || approval && approval.path === path) &&
          (decision === 'DRIVE_TO_REVIEW' || decision === 'NEW_APPROVED_SOURCE') &&
          (!approval || approval.allowMain !== false) && liveRoute && liveRoute.path === path && nsMainAllowed_(path, liveRoute, r.meta);
        var explicitlyIngested = approval && (approval.inboxId || approval.reviewed && !approval.managedParent &&
          approval.purpose !== 'New original in an existing managed Git-relative folder');
        if ((!liveRoute && !explicitlyIngested) || !nsPublicProjectBytes_(r, path)) {
          nsHoldOriginal_(c, id, r, path, 'SOURCE_OR_PUBLICATION_REVIEW_REQUIRED');
          continue;
        }
        var saved = eligible ? nsWriteMain_(c, id, r, path, w ? w.baseGit : null) : null;
        if (!saved) saved = nsStage_(c, id, r, path, eligible ? (c.mainReviewReason || 'CONCURRENT_MAIN_CHANGE') : decision);
        else mainWrites++;
        if (!w) w = s.watch[id] = {path: path, baseGit: git ? git.sha : null, baseDrive: r.sha, approvedOnly: true};
        if (r.export) w.nativeExport = true;
        w.lastStagedSha = r.sha; w.lastReview = saved; w.version = String(r.meta.version); w.modifiedTime = r.meta.modifiedTime;
        if (saved.main) {
          w.baseGit = r.sha; w.baseDrive = r.sha; w.dirty = false; w.verified = true; w.unbaselined = false;
          delete w.heldSha;
          s.files[path] = {id: id, gitSha: r.sha};
        } else staged++;
        if (decision === 'CONFLICT' || decision === 'UNBASELINED_DIFFERENCE' || eligible && !saved.main) conflicts++;
        delete s.candidates[id];
      }
      delete s.errors['drive:' + id];
      delete s.reversePending[id];
    } catch (e) {
      if (e.httpStatus === 404 && w) w.missing = true;
      s.reversePending[id] = true;
      s.errors['drive:' + id] = {id: id, reason: e.message};
    }
    c.used++; nsSave_(c);
  }
  return {status: 'CHECKPOINTED', staged: staged, mainWrites: mainWrites, conflicts: conflicts, unchanged: unchanged,
    nextFile: s.reverseAfterId || null, candidatesAwaitingSourceReview: nsCandidateReview_(c).pending,
    geminiInbox: {id: NS.geminiInbox.id, pending: priority.length, lastScan: s.geminiLastScan || null, error: inboxScanError || null}};
}
function nsMainAllowed_(path, approval, meta) {
  var p = PropertiesService.getScriptProperties();
  if (!NS.validation && p.getProperty('NOVEL_AUTO_MAIN_ENABLED') !== 'true') return false;
  if (approval && approval.allowMain === false) return false;
  var prefixes = NS.validation ? [NS.validation] : JSON.parse(p.getProperty('NOVEL_MAIN_WRITE_PREFIXES') || '[]');
  nsPath_(path);
  if (!prefixes.some(function(prefix) { var clean = nsPath_(prefix.replace(/\/$/, '')); return path === clean || path.indexOf(clean + '/') === 0; })) return false;
  if (nsSkip_(path) || /(?:^|\/)(?:AGENTS\.md|\.github|tools)(?:\/|$)/.test(path)) return false;
  // Family setting changes require the repository's multi-file FULL_MERGE_GATE.
  // The file transport cannot prove that semantic gate, so they require review.
  if (path.indexOf('小說/家庭總檔/') === 0 && path.indexOf('/03_互動文案/') < 0 && !/\.(?:png|webp|jpg|jpeg)$/i.test(path)) return false;
  var office = NS_OFFICE_EXPORTS[meta.mimeType];
  if (office && !(approval && approval.reviewed && ((approval.export === office[1] && path.toLowerCase().endsWith('.' + office[0])) ||
      (meta.mimeType === NS.docMime && approval.export === 'text/plain' && /\.txt$/i.test(path))))) return false;
  return true;
}
function nsWriteMain_(c, id, r, path, expectedBlob) {
  c.mainReviewReason = null;
  var fresh = nsSnapshot_(c.folder), current = fresh.files[path];
  if ((current ? current.sha : null) !== expectedBlob) return null;
  if (current && current.mode !== '100644' && current.mode !== '100755') { c.mainReviewReason = 'UNSUPPORTED_GIT_MODE'; return null; }
  if (!current && nsGh_('/commits?path=' + encodeURIComponent(path) + '&per_page=1').length) {
    c.mainReviewReason = 'PATH_HAS_GIT_HISTORY_REVIEW_REQUIRED'; return null;
  }
  var blob = nsGh_('/git/blobs', 'post', {encoding: 'base64', content: Utilities.base64Encode(r.bytes)});
  if (blob.sha !== r.sha) throw Error('Main blob mismatch');
  var tree = nsGh_('/git/trees', 'post', {base_tree: fresh.tree, tree: [
    {path: nsPath_(path), mode: current ? current.mode : '100644', type: 'blob', sha: r.sha}]});
  var next = nsGh_('/git/commits', 'post', {message: 'sync: Drive original ' + id + ' -> ' + path,
    tree: tree.sha, parents: [fresh.head]});
  if (r.meta && r.meta.id === id) {
    var live = nsMeta_(id);
    if (live.trashed || String(live.version) !== String(r.meta.version) || live.name !== r.meta.name ||
        JSON.stringify(live.parents) !== JSON.stringify(r.meta.parents)) throw Error('Drive changed before GitHub write; retry next run');
    if (c.state && c.state.folders && c.state.folders['/原始檔/小說']) {
      delete c.managedFolderRoutes;
      var route = nsRouteForLiveOriginal_(c, live);
      if (!route || route.path !== path) throw Error('Drive source ancestry changed before GitHub write');
    }
  }
  try { nsGh_('/git/refs/heads/' + NS.main.split('/').map(encodeURIComponent).join('/'), 'patch', {sha: next.sha, force: false}); }
  catch (e) { if (e.httpStatus === 409 || e.httpStatus === 422) return null; throw e; }
  var after = nsSnapshot_(c.folder);
  if (!after.files[path] || after.files[path].sha !== r.sha) throw Error('Main readback mismatch');
  if (nsSha_(nsGitBytes_(r.sha)) !== r.sha) throw Error('Main bytes readback mismatch');
  nsReceipt_(c, 'D2MAIN:' + id + ':' + r.sha, {direction: 'DRIVE_TO_MAIN', driveId: id,
    path: path, sourceBlob: r.sha, verification: 'PINNED_BASE_FAST_FORWARD_GIT_BLOB_READBACK'});
  c.git = after; return {main: true, commit: next.sha, path: path};
}

/** Manual cloud acceptance test. Uses only the synthetic fixture and test branch. */
function verifyGeminiInboxTransfer() {
  nsIdentity_();
  var testFolder = '1PIWJhOAp7M0DYZzQ58Fbi7fLRwL52k2K';
  var fixture = '1ignGbI6byYg_LyP2cc4WWUpI6_Nb6PV-vzXB-Pl47FA';
  var testBranch = 'repair/novel-sync-validation-conflict-20261202';
  var folder = DriveApp.getFolderById(testFolder);
  var children = folder.getFiles();
  while (children.hasNext()) {
    var file = children.next();
    if (file.getId() !== fixture && !/^[a-f0-9]{40}\.json$/.test(file.getName())) throw Error('Unexpected file in isolated fixture folder');
  }
  if (folder.getFolders().hasNext()) throw Error('Unexpected folder in isolated fixture folder');
  var deployInbox = NS.geminiInbox, deployReview = NS.review;
  try {
    NS.geminiInbox = {id: testFolder, prefix: '小說/_同步程式驗收/Gemini新稿入庫'};
    NS.review = testBranch;
    var c = {state: {files: {}, watch: {}, reversePending: {}, routes: {}, candidates: {}, errors: {}},
      stateFile: {setContent: function() {}}, changesPolled: true, folder: folder, used: 0,
      deadline: Date.now() + NS.seconds * 1000,
      git: {files: {}, head: nsGh_('/git/ref/heads/main').object.sha}};
    var first = nsReverse_(c), staged = c.state.watch[fixture];
    if (first.staged !== 1 || first.mainWrites !== 0 || !staged || !staged.lastReview) throw Error('Isolated intake did not stage the test document');
    c.used = 0;
    var second = nsReverse_(c);
    if (second.staged !== 0 || second.mainWrites !== 0) throw Error('Repeated intake staged a duplicate');
    var result = {status: 'GEMINI_INBOX_TRANSFER_VERIFIED', firstStaged: 1, repeatStaged: 0,
      testBranch: testBranch, commit: staged.lastReview.commit, path: staged.lastReview.path};
    console.log(JSON.stringify(result)); return result;
  } finally { NS.geminiInbox = deployInbox; NS.review = deployReview; }
}

function verifyNovelProductionTransport() {
  var lock = LockService.getScriptLock(); lock.waitLock(10000);
  var original = {main: NS.main, review: NS.review, inbox: NS.geminiInbox};
  try {
    nsIdentity_();
    var head = nsGh_('/git/ref/heads/main').object.sha;
    var run = Utilities.formatDate(new Date(), 'UTC', 'yyyyMMdd-HHmmss');
    NS.main = 'repair/novel-validation-' + run;
    NS.review = NS.main + '-review';
    NS.validation = '小說/雙向同步驗收_' + run;
    nsGh_('/git/refs', 'post', {ref: 'refs/heads/' + NS.main, sha: head});
    var control = DriveApp.getFolderById(NS.delta).createFolder('NOVEL_SYNC_VALIDATION_' + run);
    NS.geminiInbox = {id: control.createFolder('empty-inbox').getId(), prefix: original.inbox.prefix};
    var s = {repo: NS.repo, controlFolder: control.getId(), schema: 1, files: {}, watch: {},
      folders: {}, routes: {}, candidates: {}, errors: {}, reversePending: {}, discovery: {complete: true, seen: {}, queue: []}};
    var c = {state: s, stateFile: nsJsonFile_(control, 'state.json', s), folder: control, used: 0,
      deadline: Date.now() + 285000, changesPolled: true, git: nsSnapshot_(control)};
    var path = NS.validation + '/新子資料夾/雙向測試.txt', name = path.split('/').pop();
    var folder = nsTargetFolder_(c, path), source = folder.createFile(name, 'drive-1', MimeType.PLAIN_TEXT), id = source.getId();
    var results = {};
    function ensure(key, pass) { results[key] = !!pass; if (!pass) throw Error('Acceptance failed: ' + key); }
    function retry(action) {
      for (var attempt = 0; attempt < 6; attempt++) {
        try { if (action()) return true; }
        catch (e) { console.log('Acceptance retry: ' + e.message); }
        Utilities.sleep((attempt + 1) * 1200);
      }
      return false;
    }
    function drivePublished(value) {
      if (!c.git.files[path] || c.git.files[path].sha !== nsSha_(nsBytes_(value))) nsReverse_(c);
      return c.git.files[path] && c.git.files[path].sha === nsSha_(nsBytes_(value));
    }
    function gitPublished(p, sha) {
      if (!s.files[p] || s.files[p].gitSha !== sha) nsForward_(c);
      return s.files[p] && nsStableRead_(s.files[p].id).sha === sha;
    }
    var route = nsRouteForLiveOriginal_(c, nsMeta_(id));
    ensure('new_subfolder_path', route && route.path === path);
    s.discovery.queue.push({id:folder.getId(),path:path.slice(0,-name.length),route:{prefix:path.slice(0,-name.length),
      reviewed:true,purpose:'New original in an existing managed Git-relative folder'}});
    s.discovery.complete = false;
    ensure('drive_create_to_git', retry(function() {
      if (!s.routes[id]) { delete s.discovery.seen[folder.getId()];
        if (!s.discovery.queue.length) s.discovery.queue.push({id:folder.getId(),path:path.slice(0,-name.length),
          route:{prefix:path.slice(0,-name.length),reviewed:true,purpose:'New original in an existing managed Git-relative folder'}});
        nsDiscover_(c);
      }
      return s.routes[id] && drivePublished('drive-1');
    }));
    source.setContent('drive-2'); s.reversePending[id] = true;
    ensure('drive_update_to_git', retry(function() { return drivePublished('drive-2'); }));
    var priorHead = c.git.head;
    ensure('repeat_no_duplicate', nsReverse_(c).mainWrites === 0 && c.git.head === priorHead);
    function githubEdit(p, value) {
      var bytes = nsBytes_(value), sha = nsSha_(bytes), old = c.git.files[p];
      return nsWriteMain_(c, 'isolated-fixture', {bytes: bytes, sha: sha}, p, old ? old.sha : null) && sha;
    }
    var newPath = NS.validation + '/新子資料夾/GitHub原件.txt';
    var newSha = githubEdit(newPath, 'github-new');
    ensure('git_create_to_drive', newSha && retry(function() { return gitPublished(newPath,newSha); }));
    var sameFile = s.files[newPath].id;
    delete s.files[newPath]; delete s.watch[sameFile];
    ensure('checkpoint_resume_no_duplicate', retry(function() { return gitPublished(newPath,newSha); }) && s.files[newPath].id === sameFile);
    var gitSha = githubEdit(path, 'github-3');
    ensure('git_update_to_drive', gitSha && retry(function() { return gitPublished(path,gitSha); }));
    var trackedId = s.files[path].id;
    DriveApp.getFileById(trackedId).setContent('drive-conflict');
    var finalGit = githubEdit(path, 'git-conflict');
    s.reversePending[trackedId] = true;
    var w = s.watch[trackedId];
    ensure('conflict_preserved_on_both_remotes', retry(function() {
      nsReverse_(c);
      return c.git.files[path].sha === finalGit && w.lastReview && !w.lastReview.main &&
        w.lastStagedSha === nsSha_(nsBytes_('drive-conflict')) && nsSha_(nsGitBytes_(w.lastStagedSha)) === w.lastStagedSha;
    }));
    var report = {results: results, gitBranch: NS.main, review: NS.review, driveFolder: control.getId(),
      finalGit: c.git.head, conflictCommit: w.lastReview.commit};
    nsJsonFile_(control, 'acceptance.json', report); console.log(JSON.stringify(report)); return report;
  } finally {
    NS.main = original.main; NS.review = original.review; NS.geminiInbox = original.inbox;
    delete NS.validation;
    lock.releaseLock();
  }
}
