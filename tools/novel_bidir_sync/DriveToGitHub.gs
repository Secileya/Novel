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
