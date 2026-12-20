// Secileya/Novel | one-way incremental reading mirror, independent of legacy jobs.
// Apps Script V8, Advanced Drive v3 + Docs v1. Uses existing Drive, external request and
// ScriptApp permissions. Run installNovelMirror once. No GitHub credential needed.
const NMIR = Object.freeze({
  repo: 'Secileya/Novel',
  first: '1b280f55cb9bf695196e926b91d1d564c0336b9f',
  root: 'Novel_小說工作區',
  doc: 'application/vnd.google-apps.document',
  dir: 'application/vnd.google-apps.folder',
  fields: 'id,name,parents,ownedByMe,shared,trashed,mimeType,size,appProperties',
  prop: 'novel.mirror.v1',
  job: 'runNovelMirror',
  maxFiles: 6
});

function installNovelMirror() {
  const result = nmRun_(true);
  nmCheck_(result && !result.errors, 'Preflight incomplete, check the run log');
  const existing = ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === NMIR.job);
  nmCheck_(existing.length <= 1, 'Check duplicate mirror timers');
  if (!existing.length) ScriptApp.newTrigger(NMIR.job).timeBased().everyMinutes(5).create();
  console.log('GitHub read-only → Drive | ' + JSON.stringify(result));
}

// Quota failures must never mark a batch complete or generate a storm of retries.
function runNovelMirror() {
  const p = PropertiesService.getScriptProperties(), key = NMIR.prop + '.wait';
  const pause = JSON.parse(p.getProperty(key) || 'null');
  if (pause && Date.now() < pause.until) {
    console.log('Pending quota retry after ' + new Date(pause.until).toISOString());
    return;
  }
  try {
    const result = nmRun_(false);
    if (!result) return;
    if (result.errors) throw new Error('Pending files retained for retry');
    if (pause) p.deleteProperty(key);
  } catch (err) {
    const msg = String(err.message);
    const quota = /urlfetch|quota|rate limit|remaining=0|too many times|次數過多|GitHub (API|file) (403|429)/i.test(msg);
    if (quota || /Pending files/.test(msg)) {
      const minutes = Math.min(60, pause ? pause.minutes * 2 : (quota ? 15 : 5));
      const until = Math.max(Date.now() + 60000 * minutes, Number(err.reset) || 0);
      p.setProperty(key, JSON.stringify({until, minutes, quota}));
      console.warn('Batch pending, retry after ' + new Date(until).toISOString());
    }
    throw err;
  }
}

function novelMirrorStatus() {
  const p = PropertiesService.getScriptProperties();
  const state = JSON.parse(p.getProperty(NMIR.prop) || '{}');
  console.log(JSON.stringify({last: state.last, to: state.to, verified: state.verified,
    retry: state.retry, lastBatch: state.lastBatch,
    pause: JSON.parse(p.getProperty(NMIR.prop + '.wait') || 'null')}));
  console.log('Active mirror timers: ' +
    ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === NMIR.job).length);
}

function nmCheck_(ok, reason) {
  if (!ok) throw new Error(reason);
}

function nmGitGet_(address, json) {
  // Only constant public GitHub origins, only GET, never send Google credentials.
  const r = UrlFetchApp.fetch(address, {method: 'get', followRedirects: false, muteHttpExceptions: true});
  if (r.getResponseCode() !== 200) {
    const headers = r.getAllHeaders();
    const left = headers['x-ratelimit-remaining'] || headers['X-RateLimit-Remaining'];
    const err = new Error('GitHub ' + (json ? 'API ' : 'file ') + r.getResponseCode() +
      (left !== undefined ? ' remaining=' + left : ''));
    if (Number(left) === 0)
      err.reset = Number(headers['x-ratelimit-reset'] || headers['X-RateLimit-Reset']) * 1000;
    throw err;
  }
  return json ? JSON.parse(r.getContentText('UTF-8')) : r;
}

function nmApi_(path) {
  return nmGitGet_('https://api.github.com/repos/' + NMIR.repo + '/' + path, true);
}

function nmSha_(s) {
  nmCheck_(/^[a-f0-9]{40}$/.test(s), 'Invalid Git object');
  return s;
}

// Use the main commit and the files in each small edit. Nothing is applied until
// the previous confirmed commit is reached. For merges and long histories use
// the full comparison. The newest event for each path wins, including removals.
function nmCompare_(from, target) {
  nmSha_(from);
  const seen = new Set(), changes = [];
  let current = target ? nmSha_(target) : 'main', head;
  for (let i = 0; i < 8; i++) {
    const c = nmApi_('commits/' + current);
    const sha = nmSha_(c.sha);
    nmCheck_(current === 'main' || current === sha, 'Unexpected commit');
    if (!head) head = sha;
    if (sha === from) return {head, changes};
    if (!c.parents || c.parents.length !== 1 || !Array.isArray(c.files) || c.files.length >= 300)
      return nmFullCompare_(from, head);
    for (const f of c.files) {
      if (!seen.has(f.filename) && f.filename.startsWith('小說/') && f.status !== 'removed') {
        changes.push({path: f.filename, sha: nmSha_(f.sha), modified: f.status === 'modified'});
      }
      seen.add(f.filename);
      if (f.previous_filename) seen.add(f.previous_filename);
    }
    current = nmSha_(c.parents[0].sha);
    if (current === from) return {head, changes};
  }
  return nmFullCompare_(from, head);
}

function nmFullCompare_(from, target) {
  const d = nmApi_('compare/' + nmSha_(from) + '...' + (target ? nmSha_(target) : 'main'));
  nmCheck_(d.base_commit.sha === from && d.behind_by === 0 &&
    d.merge_base_commit.sha === from, 'Branch diverged or incomplete comparison');
  if (d.status === 'identical') return {head: from, changes: []};
  nmCheck_(d.status === 'ahead' && Array.isArray(d.files) && d.commits.length,
    'Unrecognized comparison');
  const head = nmSha_(d.commits[d.commits.length - 1].sha);
  nmCheck_(!target || head === target, 'Comparison changed');
  if (d.files.length >= 300) return {head, changes: nmTreeDelta_(from, head)};
  const changes = d.files.filter(f => f.status !== 'removed' && f.filename.startsWith('小說/'))
    .map(f => ({path: f.filename, sha: nmSha_(f.sha), modified: f.status === 'modified'}));
  return {head, changes};
}

function nmTreeDelta_(from, to) {
  function snapshot(ref) {
    const root = nmApi_('git/trees/' + ref);
    nmCheck_(!root.truncated, 'Incomplete root');
    const folder = root.tree.find(f => f.path === '小說' && f.type === 'tree');
    nmCheck_(folder, 'Missing novel tree');
    const tree = nmApi_('git/trees/' + nmSha_(folder.sha) + '?recursive=1');
    nmCheck_(!tree.truncated, 'Incomplete novel tree');
    return tree.tree.filter(f => f.type === 'blob');
  }
  const before = new Map(snapshot(from).map(f => [f.path, f.sha]));
  return snapshot(to).filter(f => f.sha !== before.get(f.path))
    .map(f => ({path: '小說/' + f.path, sha: nmSha_(f.sha), modified: before.has(f.path)}));
}

function nmRun_(force) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(1000)) return null;
  try {
    const props = PropertiesService.getScriptProperties();
    const s = JSON.parse(props.getProperty(NMIR.prop) || 'null') || {last: NMIR.first};
    const persist = () => props.setProperty(NMIR.prop, JSON.stringify(s));
    const dir = force ? nmRoot_(s) : null;
    const {head, changes} = s.to && s.batch ? {head: s.to, changes: s.batch} :
      nmCompare_(s.last, s.to);
    if (head === s.last) {
      if (force) persist();
      if (!force) console.log('No change ' + head.slice(0, 10));
      if (force) console.log('Current at ' + head);
      return {head, changed: 0};
    }
    const root = dir || (changes.length && nmRoot_(s));
    const receipts = nmEditions_(root);
    if (!s.to) {
      s.to = head;
      s.next = 0;
      s.retry = [];
      s.totals = {newFile: 0, same: 0, updated: 0, separate: 0};
      // Keep small verified comparisons across retries; no need for a new API lookup.
      if (Utilities.newBlob(JSON.stringify(changes)).getBytes().length <= 4500) s.batch = changes;
      persist();
    }
    const until = Date.now() + 120000;
    const work = s.retry.splice(0, Math.max(0, NMIR.maxFiles - Math.min(changes.length - s.next, NMIR.maxFiles)));
    while (work.length < NMIR.maxFiles && s.next < changes.length) work.push(s.next++);
    for (const i of work) {
      if (Date.now() >= until) { s.retry.push(i); continue; }
      try {
        const action = nmDelivered_(root, receipts, changes[i]) ? 'delivered' :
          nmMirror_(root, changes[i], s.last, head);
        s.totals[action] = (s.totals[action] || 0) + 1;
      } catch (err) {
        s.retry.push(i);
        console.warn('Pending file #' + i + ': ' + String(err.message).slice(0, 130));
      }
    }
    const result = {head, changed: changes.length, totals: s.totals,
      remaining: changes.length - s.next + s.retry.length, errors: s.retry.length};
    if (!result.remaining) {
      s.last = head;
      s.verified = new Date().toISOString();
      if (changes.length) s.lastBatch = result;
      delete s.to; delete s.next; delete s.retry; delete s.totals; delete s.batch;
    }
    persist();
    console.log(JSON.stringify(result));
    return result;
  } finally { lock.releaseLock(); }
}

function nmQuote_(name) {
  return "'" + name.replace(/\\/g, '\\\\').replace(/'/g, "\\'") + "'";
}

function nmList_(q) {
  const all = [];
  let token;
  do {
    const opts = {q: 'trashed = false and ' + q, pageSize: 100,
      fields: 'nextPageToken,incompleteSearch,files(' + NMIR.fields + ')'};
    if (token) opts.pageToken = token;
    const page = Drive.Files.list(opts);
    nmCheck_(!page.incompleteSearch, 'Incomplete Drive search');
    all.push(...(page.files || []));
    token = page.nextPageToken;
  } while (token);
  return all;
}

function nmPrivate_(file, parent) {
  nmCheck_(file && file.ownedByMe && file.shared === false && !file.trashed &&
    (!parent || (file.parents && file.parents.length === 1 && file.parents[0] === parent)),
    'Check ownership, parent or sharing');
  return file;
}

function nmFolder_(parent, name, canCreate) {
  const files = nmList_((parent ? nmQuote_(parent) + ' in parents and ' : "'me' in owners and ") +
    'name = ' + nmQuote_(name));
  if (!files.length && canCreate && parent) {
    files.push(Drive.Files.create({name, parents: [parent], mimeType: NMIR.dir}, null, {fields: NMIR.fields}));
  }
  nmCheck_(files.length === 1 && files[0].mimeType === NMIR.dir, 'Missing or ambiguous folder');
  return nmPrivate_(files[0], parent).id;
}

function nmRoot_(s) {
  const top = nmFolder_(null, NMIR.root, false);
  const folder = nmFolder_(top, '小說', false);
  nmCheck_(!s.folder || folder === s.folder, 'Workspace changed');
  s.folder = folder;
  return folder;
}

// A private receipt links a previously checked Git blob to a typeset native document.
// It records delivery, not a claim that subsequent Drive edits match the original.
function nmEditions_(root) {
  const receipts = new Map();
  if (!root) return receipts;
  const get = id => Drive.Files.get(id, {fields: NMIR.fields});
  const work = nmPrivate_(get(root)).parents[0];
  const find = (parent, name, type) => {
    const files = nmList_(nmQuote_(parent) + ' in parents and name = ' + nmQuote_(name));
    if (!files.length) return null;
    nmCheck_(files.length === 1 && files[0].mimeType === type, 'Ambiguous reading registry');
    return nmPrivate_(files[0], parent).id;
  };
  const ops = find(work, '00_操作入口', NMIR.dir);
  const id = ops && find(ops, '03_閱讀版對照表', NMIR.doc);
  if (!id) return receipts;
  const table = nmRead_(id);
  nmCheck_(table, 'Cannot read delivery receipts');
  for (const line of table.text.split('\n')) {
    if (!line.startsWith('[')) continue;
    const row = JSON.parse(line);
    nmCheck_(Array.isArray(row) && row.length === 5 && row.every(x => typeof x === 'string' && x) &&
      row[0].startsWith('小說/') && !receipts.has(row[0]), 'Invalid or duplicate receipt');
    receipts.set(row[0], {sha: nmSha_(row[1]), id: row[2], parent: row[3], name: row[4]});
  }
  return receipts;
}

function nmDelivered_(root, receipts, change) {
  const r = receipts.get(change.path);
  if (!r || r.sha !== change.sha) return false;
  const file = Drive.Files.get(r.id, {fields: NMIR.fields});
  if (file.trashed) return false;
  nmPrivate_(file, r.parent);
  nmCheck_(file.name === r.name && file.mimeType === NMIR.doc, 'Review renamed reading copy');
  let parent = r.parent;
  for (const name of change.path.split('/').slice(1, -1).reverse()) {
    const dir = nmPrivate_(Drive.Files.get(parent, {fields: NMIR.fields}));
    nmCheck_(dir.name === name && dir.mimeType === NMIR.dir && dir.parents.length === 1,
      'Review reading folder');
    parent = dir.parents[0];
  }
  nmCheck_(parent === root, 'Review reading workspace');
  return true;
}

function nmDigest_(bytes) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_1, bytes)
    .map(b => ('0' + (b & 255).toString(16)).slice(-2)).join('');
}

function nmHash_(bytes) {
  return nmDigest_(Utilities.newBlob('blob ' + bytes.length + '\0').getBytes().concat(bytes));
}

function nmRaw_(path, ref, expected) {
  const url = 'https://raw.githubusercontent.com/' + NMIR.repo + '/' + nmSha_(ref) + '/' +
    path.split('/').map(p => encodeURIComponent(p)).join('/');
  const blob = nmGitGet_(url, false).getBlob();
  const bytes = blob.getBytes();
  if (expected) nmCheck_(nmHash_(bytes) === expected, 'Git blob verification failed');
  const text = /\.(md|txt|markdown|json|csv|yaml|yml|tsv|text)$/i.test(path) ? blob.getDataAsString('UTF-8') : null;
  if (text !== null) {
    nmCheck_(!text.startsWith('version https://git-lfs.github.com/spec/'), 'LFS pointer only');
    nmCheck_(nmDigest_(Utilities.newBlob(text).getBytes()) === nmDigest_(bytes), 'Text conversion mismatch');
  }
  return {blob, text: text === null ? null : text.replace(/\r\n?/g, '\n')};
}

// Google handles the document request with this project's existing permissions.
function nmDocs_(id, write) {
  return write ? Docs.Documents.batchUpdate(write, id) :
    Docs.Documents.get(id, {includeTabsContent: true});
}

function nmRead_(id) {
  const d = nmDocs_(id);
  if (!d.tabs || d.tabs.length !== 1 || (d.tabs[0].childTabs || []).length) return null;
  const t = d.tabs[0], doc = t.documentTab;
  if (!doc || ['headers','footers','footnotes','inlineObjects','positionedObjects','namedRanges']
    .some(k => Object.keys(doc[k] || {}).length)) return null;
  const parts = [];
  for (const item of doc.body.content) {
    if (item.sectionBreak && !item.startIndex) continue;
    const p = item.paragraph;
    if (!p || p.bullet) return null;
    for (const e of p.elements) {
      const r = e.textRun;
      if (!r || r.textStyle && r.textStyle.link ||
        Object.keys(r).some(k => k.startsWith('suggested'))) return null;
      parts.push(r.content);
    }
  }
  const body = parts.join('');
  if (!body.endsWith('\n')) return null;
  return {text: body.slice(0, -1), rev: d.revisionId, tabId: t.tabId};
}

function nmReplace_(file, doc, text, parent) {
  nmCheck_(doc.rev && text.length, 'Missing document revision or empty source');
  const fresh = nmPrivate_(Drive.Files.get(file.id, {fields: NMIR.fields}), parent);
  nmCheck_(fresh.name === file.name, 'Drive file was renamed');
  const requests = [];
  if (doc.text.length) requests.push({deleteContentRange: {range: {
    tabId: doc.tabId || undefined, startIndex: 1, endIndex: doc.text.length + 1}}});
  requests.push({insertText: {location: {tabId: doc.tabId || undefined, index: 1}, text}});
  nmDocs_(file.id, {requests, writeControl: {requiredRevisionId: doc.rev}});
  const after = nmRead_(file.id);
  nmCheck_(after && after.text === text, 'Document readback mismatch');
}

function nmMirror_(root, change, from, to) {
  const parts = change.path.split('/');
  nmCheck_(parts.shift() === '小說' && parts.length && parts.every(s => s && s !== '.' && s !== '..' &&
    !/[\x00-\x1f]/.test(s)), 'Not a novel path');
  const name = parts.pop();
  const source = nmRaw_(change.path, to, change.sha);
  const native = source.text && source.text.length <= 650000 &&
    !/[\x00-\x08\x0B\x0C\x0E-\x1f\uE000-\uF8FF]/.test(source.text);
  let folder = root;
  for (const p of parts) folder = nmFolder_(folder, p, true);
  const key = nmDigest_(Utilities.newBlob(change.path).getBytes());
  const alt = name + '〔GitHub ' + to.slice(0, 10) + '〕';
  const names = [...new Set([name, name.replace(/\.(txt|md|markdown)$/i, ''), name + '.txt', alt])];
  const q = names.map(n => 'name = ' + nmQuote_(n)).join(' or ');
  const files = nmList_(nmQuote_(folder) + ' in parents and (' + q +
    " or appProperties has { key='novelPath' and value='" + key + "' })");
  let candidate;
  for (const file of files) {
    nmPrivate_(file, folder);
    const owned = (file.appProperties || {}).novelPath === key;
    if (file.mimeType === NMIR.doc && source.text !== null) {
      const doc = nmRead_(file.id);
      if (doc && doc.text.replace(/\n$/, '') === source.text.replace(/\n$/, '')) return 'same';
      if (native && doc && owned && file.name === name && files.length === 1) {
        if (doc.text && change.modified && doc.text.replace(/\n$/, '') ===
            nmRaw_(change.path, from).text.replace(/\n$/, ''))
          candidate = {file, doc};
      }
    } else if (!file.mimeType.startsWith('application/vnd.google-apps.') &&
               Number(file.size) === source.blob.getBytes().length &&
               nmHash_(DriveApp.getFileById(file.id).getBlob().getBytes()) === change.sha) {
      return 'same';
    }
  }
  if (candidate) {
    nmReplace_(candidate.file, candidate.doc, source.text, folder);
    return 'updated';
  }
  nmCheck_(!files.some(f => f.name === alt), 'Conflict copy edited, needs review');
  const meta = {name: files.length ? alt : name, parents: [folder],
    appProperties: {novelPath: key}};
  if (native) {
    meta.mimeType = NMIR.doc;
    const f = nmPrivate_(Drive.Files.create(meta, null, {fields: NMIR.fields}), folder);
    let doc = nmRead_(f.id);
    if (doc && !doc.rev) {
      Utilities.sleep(600);
      doc = nmRead_(f.id);
    }
    nmCheck_(doc && doc.text === '', 'Unexpected new document state');
    nmReplace_(f, doc, source.text, folder);
  } else {
    if (source.text !== null) source.blob.setContentType('text/plain');
    const f = nmPrivate_(Drive.Files.create(meta, source.blob.setName(meta.name), {fields: NMIR.fields}), folder);
    nmCheck_(nmHash_(DriveApp.getFileById(f.id).getBlob().getBytes()) === change.sha, 'File readback mismatch');
  }
  return files.length ? 'separate' : 'newFile';
}
