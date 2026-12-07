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
