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
