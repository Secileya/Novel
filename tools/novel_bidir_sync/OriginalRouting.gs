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
