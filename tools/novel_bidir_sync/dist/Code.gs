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
    if (s.watch[id]) s.reversePending[id] = true;
    // Ignore metadata outside the scoped library. Do not fetch its names or content.
    else if (f && !change.removed && !f.trashed) {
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
  var index = {schema: 1, repository: NS.repo, source_commit: c.git.head, generated_at: new Date().toISOString(),
    scope: 'One record per original Git path; pending is not proof of a missing file.', counts: counts, entries: rows,
    discovery_complete: c.state.discovery.complete, pending_reverse_candidates: Object.keys(c.state.candidates).length,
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
    var forward = nsForward_(c); return {reverse: reverse, forward: forward};
  });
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
  var r = nsStableRead_(id), w = c.state.watch[id];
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
            var raw = nsStableRead_(f.id), matches = bySha[raw.sha] || [];
            if (matches.length) matches.forEach(function(path) {
              if (!c.state.files[path] || c.state.files[path].gitSha !== raw.sha) {
                c.state.files[path] = {id: f.id, gitSha: raw.sha};
                // Multiple Git paths may reuse identical bytes; each keeps its own index row.
                if (!c.state.watch[f.id]) c.state.watch[f.id] = {path: path, baseGit: raw.sha, baseDrive: raw.sha, aliasOnly: true,
                  version: String(raw.meta.version), modifiedTime: raw.meta.modifiedTime, verified: true};
              }
            });
            else if (job.route && (f.mimeType !== NS.docMime || job.route.nativeText === true)) {
              var proposed = nsPath_(job.route.prefix.replace(/\/$/, '') + '/' + f.name + (f.mimeType === NS.docMime ? '.txt' : ''));
              c.state.routes = c.state.routes || {}; c.state.routes[f.id] = {path: proposed, reviewed: true,
                purpose: job.route.purpose, export: f.mimeType === NS.docMime ? 'text/plain' : undefined};
              c.state.reversePending[f.id] = true;
            } else c.state.candidates[f.id] = {id: f.id, name: f.name, logicalPath: logical, mime: f.mimeType,
              driveSha: raw.sha, version: String(raw.meta.version), reason: 'NEEDS_SOURCE_AND_DESTINATION_REVIEW'};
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
      jpg: 'image/jpeg', jpeg: 'image/jpeg', svg: 'image/svg+xml', csv: 'text/csv'}[ext] || 'application/octet-stream';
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
    if (nsSkip_(p)) return false;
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
        if (!w.missing && w.dirty && w.lastStagedSha !== r.sha) { s.forwardAfter = path; c.used++; nsSave_(c); continue; }
      }
      nsUpload_(c, path, g); uploaded++; delete s.errors['git:' + path];
    } catch (e) { s.errors['git:' + path] = {path: path, reason: e.message}; }
    s.forwardAfter = path; c.used++; nsSave_(c);
  }
  if (i >= paths.length) { s.forwardAfter = ''; s.forwardPassHead = c.git.head; }
  return {status: 'CHECKPOINTED', sourceHead: c.git.head, uploaded: uploaded, reused: reused,
    pendingAtStart: paths.length, afterPath: s.forwardAfter, errors: Object.keys(s.errors).length};
}


/** Direction 2: changed/approved Drive originals -> review branch, never main. */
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
  if (r.meta.mimeType === NS.docMime && !/\.txt$/i.test(name)) name += '.txt';
  var route = (c.state.routes || {})[id];
  var prefix = route && route.inboxId ? NS.geminiInbox.prefix + '/' : NS.pendingPrefix;
  var base = prefix + id + '/' + r.sha + '/', target = nsPath_(base + 'original/' + name);
  var provenance = {schema: 1, driveId: id, originalName: r.meta.name, mime: r.meta.mimeType,
    driveVersion: String(r.meta.version), sourceModifiedTime: r.meta.modifiedTime,
    sourceBlob: r.sha, bytes: r.bytes.length, proposedPath: proposedPath, reason: reason,
    authority: 'PENDING_REVIEW_NOT_CANON', export: r.meta.mimeType === NS.docMime ? 'text/plain; native formatting/history not included' : 'original raw bytes'};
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
  var ids = Object.keys(s.watch).filter(function(id) { var w = s.watch[id]; return w.seeded || (w.dirty && !w.lastStagedSha) || s.reversePending[id]; })
    .concat(Object.keys(approvals).filter(function(id) { return !s.watch[id] || s.reversePending[id]; }))
    .filter(function(id, i, a) { return a.indexOf(id) === i; }).sort();
  var priority = ids.filter(function(id) { return !!(approvals[id] && approvals[id].inboxId); });
  var normal = ids.filter(function(id) { return !approvals[id] || !approvals[id].inboxId; });
  var cursor = Math.min(s.reverseCursor || 0, normal.length);
  ids = priority.concat(normal.slice(cursor));
  for (var i = 0; i < ids.length && nsRoom_(c); i++) {
    var id = ids[i], w = s.watch[id], approval = approvals[id];
    if (i >= priority.length) s.reverseCursor = cursor + i - priority.length + 1;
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
      else r = nsStableRead_(id);
      if (approval && approval.inboxId && (r.meta.parents || []).indexOf(approval.inboxId) === -1) throw Error('File moved out of the Gemini inbox during read');
      var git = c.git.files[path], decision = w ? nsDecision_(w.baseGit, w.baseDrive || null, git ? git.sha : null, r.sha) : (git ? 'UNBASELINED_DIFFERENCE' : 'NEW_APPROVED_SOURCE');
      if (w && w.unbaselined) decision = 'UNBASELINED_DIFFERENCE';
      if (git && r.sha === git.sha) {
        if (!w) w = s.watch[id] = {path: path, aliasOnly: !!(s.files[path] && s.files[path].id !== id)};
        w.baseGit = git.sha; w.baseDrive = r.sha; w.dirty = false; w.verified = true; w.unbaselined = false;
        w.version = String(r.meta.version); w.modifiedTime = r.meta.modifiedTime;
        if (!w.aliasOnly) s.files[path] = {id: id, gitSha: git.sha}; decision = 'SAME';
      }
      if (decision === 'SAME' || decision === 'GIT_TO_DRIVE' || decision === 'KEEP_HISTORY' ||
          (w && w.lastStagedSha === r.sha)) { unchanged++; }
      else {
        var eligible = (!w || !w.aliasOnly || approval && approval.path === path) &&
          (decision === 'DRIVE_TO_REVIEW' || decision === 'NEW_APPROVED_SOURCE') && nsMainAllowed_(path, approval, r.meta);
        var saved = eligible ? nsWriteMain_(c, id, r, path, w ? w.baseGit : null) : null;
        if (!saved) saved = nsStage_(c, id, r, path, eligible ? (c.mainReviewReason || 'CONCURRENT_MAIN_CHANGE') : decision);
        else mainWrites++;
        if (!w) w = s.watch[id] = {path: path, baseGit: git ? git.sha : null, baseDrive: r.sha, approvedOnly: true};
        w.lastStagedSha = r.sha; w.lastReview = saved; w.version = String(r.meta.version); w.modifiedTime = r.meta.modifiedTime;
        if (saved.main) {
          w.baseGit = r.sha; w.baseDrive = r.sha; w.dirty = false; w.verified = true; w.unbaselined = false;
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
  if (s.reverseCursor >= normal.length) s.reverseCursor = 0;
  return {status: 'CHECKPOINTED', staged: staged, mainWrites: mainWrites, conflicts: conflicts, unchanged: unchanged,
    nextFile: s.reverseCursor, candidatesAwaitingSourceReview: Object.keys(s.candidates).length,
    geminiInbox: {id: NS.geminiInbox.id, pending: priority.length, lastScan: s.geminiLastScan || null, error: inboxScanError || null}};
}
function nsMainAllowed_(path, approval, meta) {
  var p = PropertiesService.getScriptProperties();
  if (p.getProperty('NOVEL_AUTO_MAIN_ENABLED') !== 'true') return false;
  if (approval && approval.allowMain === false) return false;
  var prefixes = JSON.parse(p.getProperty('NOVEL_MAIN_WRITE_PREFIXES') || '[]');
  nsPath_(path);
  if (!prefixes.some(function(prefix) { var clean = nsPath_(prefix.replace(/\/$/, '')); return path === clean || path.indexOf(clean + '/') === 0; })) return false;
  if (nsSkip_(path) || /(?:^|\/)(?:AGENTS\.md|\.github|tools)(?:\/|$)/.test(path)) return false;
  // Family setting changes require the repository's multi-file FULL_MERGE_GATE.
  // The file transport cannot prove that semantic gate, so they require review.
  if (path.indexOf('小說/家庭總檔/') === 0 && path.indexOf('/03_互動文案/') < 0 && !/\.(?:png|webp|jpg|jpeg)$/i.test(path)) return false;
  if (meta.mimeType === NS.docMime && !(approval && approval.reviewed && approval.export === 'text/plain' && /\.txt$/i.test(path))) return false;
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
