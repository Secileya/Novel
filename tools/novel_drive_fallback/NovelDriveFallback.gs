// Secileya/Novel | one-way incremental reading mirror, independent of legacy jobs.
// Apps Script V8, Advanced Drive v3 + Docs v1. Uses existing Drive, external request and
// ScriptApp permissions. The existing project credential is used only for
// narrowly allowed read-only REST requests; never add a credential to source.
const NMIR = Object.freeze({
  repo: 'Secileya/Novel',
  first: '1b280f55cb9bf695196e926b91d1d564c0336b9f',
  root: 'Novel_小說工作區',
  doc: 'application/vnd.google-apps.document',
  dir: 'application/vnd.google-apps.folder',
  fields: 'id,name,parents,ownedByMe,shared,trashed,mimeType,size,appProperties',
  prop: 'novel.mirror.v1',
  job: 'runNovelMirror',
  authProperty: 'NOVEL_V6_GITHUB_TOKEN',
  maxFiles: 6,
  scanFiles: 40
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
    // Ordinary conflicts are per-file; never pause discovery for them.
    if (pause) p.deleteProperty(key);
  } catch (err) {
    if (nmQuota_(err)) {
      const minutes = Math.min(60, pause ? pause.minutes * 2 : 15);
      const until = Math.max(Date.now() + 60000 * minutes, Number(err.reset) || 0);
      p.setProperty(key, JSON.stringify({until, minutes, quota: true}));
      console.warn('Quota retry after ' + new Date(until).toISOString());
    }
    throw err;
  }
}

function nmQuota_(err) {
  return /urlfetch|quota|rate limit|remaining=0|too many times|次數過多|GitHub (API|file) (403|429)/i.test(String(err.message));
}

function novelMirrorStatus() {
  const p = PropertiesService.getScriptProperties();
  const state = JSON.parse(p.getProperty(NMIR.prop) || '{}');
  const pending = nmJobs_(p).map(({job}) => ({
    path: job.path, sha: job.sha, target: job.target, attempts: job.attempts,
    nextAttempt: job.nextAttempt, reason: job.reason
  }));
  console.log(JSON.stringify({detectedThrough: state.last, scan: state.scan,
    pendingCount: pending.length, lastRun: state.lastRun,
    pause: JSON.parse(p.getProperty(NMIR.prop + '.wait') || 'null')}));
  // Private execution log: no Drive IDs or document text.
  pending.forEach(job => console.log(JSON.stringify(job)));
  console.log('Active mirror timers: ' +
    ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === NMIR.job).length);
}

function nmCheck_(ok, reason) {
  if (!ok) throw new Error(reason);
}

function nmGitResponse_(address, json) {
  const opts = {method: 'get', followRedirects: false, muteHttpExceptions: true};
  // Restrict authenticated requests even if a future caller supplies an URL.
  // Raw public source reads are immutable and never receive the credential.
  if (json) {
    const prefix = 'https://api.github.com/repos/' + NMIR.repo;
    const rest = address.slice(prefix.length);
    nmCheck_(address.startsWith(prefix) &&
      (rest === '' ||
       /^\/compare\/[a-f0-9]{40}\.\.\.(main|[a-f0-9]{40})$/.test(rest) ||
       /^\/git\/commits\/[a-f0-9]{40}$/.test(rest) ||
       /^\/git\/trees\/[a-f0-9]{40}(\?recursive=1)?$/.test(rest) ||
       /^\/git\/blobs\/[a-f0-9]{40}$/.test(rest)),
      'GitHub REST read outside allowed scope');
    const token = PropertiesService.getScriptProperties().getProperty(NMIR.authProperty);
    nmCheck_(token && !/\s/.test(token), 'GitHub read credential missing or invalid');
    opts.headers = {Authorization: 'Bearer ' + token, Accept: 'application/vnd.github+json'};
  } else {
    nmCheck_(address.startsWith('https://raw.githubusercontent.com/' + NMIR.repo + '/') &&
      /^https:\/\/raw\.githubusercontent\.com\/Secileya\/Novel\/[a-f0-9]{40}\//.test(address),
      'GitHub raw read outside allowed scope');
  }
  let r;
  try {
    r = UrlFetchApp.fetch(address, opts);
  } catch (err) {
    // External errors may contain request headers. Do not surface them.
    throw new Error(/quota|too many times|limit/i.test(String(err.message)) ?
      'UrlFetch quota while reading GitHub' : 'GitHub read transport failed');
  }
  if (r.getResponseCode() !== 200) {
    const headers = r.getAllHeaders();
    const left = headers['x-ratelimit-remaining'] || headers['X-RateLimit-Remaining'];
    const err = new Error('GitHub ' + (json ? 'API ' : 'file ') + r.getResponseCode() +
      (left !== undefined ? ' remaining=' + left : ''));
    if (Number(left) === 0)
      err.reset = Number(headers['x-ratelimit-reset'] || headers['X-RateLimit-Reset']) * 1000;
    throw err;
  }
  return r;
}

function nmGitGet_(address, json) {
  const r = nmGitResponse_(address, json);
  if (!json) return r;
  try { return JSON.parse(r.getContentText('UTF-8')); }
  catch (err) { throw new Error('GitHub REST returned invalid JSON'); }
}

function nmApi_(path) {
  return nmGitGet_('https://api.github.com/repos/' + NMIR.repo + '/' + path, true);
}

// Read-only proof of the actual quota bucket; no token, response body or
// account metadata in the log. No write or cursor mutation occurs here.
function novelMirrorAuthStatus() {
  const r = nmGitResponse_('https://api.github.com/repos/' + NMIR.repo, true);
  const header = name => {
    const h = r.getAllHeaders();
    const key = Object.keys(h).find(k => k.toLowerCase() === name);
    const value = key && Number(h[key]);
    return Number.isFinite(value) ? value : null;
  };
  const result = {http: r.getResponseCode(), limit: header('x-ratelimit-limit'),
    remaining: header('x-ratelimit-remaining'), reset: header('x-ratelimit-reset')};
  console.log(JSON.stringify(result));
  return result;
}

function nmSha_(s) {
  nmCheck_(/^[a-f0-9]{40}$/.test(s), 'Invalid Git object');
  return s;
}

// A single compare request handles both unchanged and changed main, avoiding
// up to eight per-commit requests before a redundant compare. Keep the immutable
// head from this response, and fall back to complete trees for large comparisons.
// GitHub's unpaginated compare returns up to 250 commits (last is newest) and
// up to 300 changed files. Never use a potentially truncated file set.
function nmCompare_(from, target) {
  const d = nmApi_('compare/' + nmSha_(from) + '...' + (target ? nmSha_(target) : 'main'));
  nmCheck_(d.base_commit && d.merge_base_commit && d.base_commit.sha === from &&
    d.behind_by === 0 && d.merge_base_commit.sha === from,
    'Branch diverged or incomplete comparison');
  if (d.status === 'identical') {
    nmCheck_(!target || target === from, 'Comparison changed');
    return {head: from, changes: []};
  }
  nmCheck_(d.status === 'ahead' && Array.isArray(d.files) &&
    Array.isArray(d.commits) && d.commits.length &&
    Number.isInteger(d.total_commits) && d.total_commits >= d.commits.length,
    'Unrecognized comparison');
  const head = nmSha_(d.commits[d.commits.length - 1].sha);
  nmCheck_(!target || head === target, 'Comparison changed');
  if (d.files.length >= 300 || d.total_commits > d.commits.length)
    return {head, changes: nmTreeDelta_(from, head)};
  return {head, changes: d.files.flatMap(nmEvents_)};
}

// Include removals only to cancel obsolete queued work. Never delete from Drive.
function nmEvents_(file) {
  const events = [];
  if (file.filename.startsWith('小說/')) {
    events.push(file.status === 'removed' ? {path: file.filename, removed: true} :
      {path: file.filename, sha: nmSha_(file.sha), modified: file.status === 'modified'});
  }
  if (file.previous_filename && file.previous_filename !== file.filename &&
      file.previous_filename.startsWith('小說/'))
    events.push({path: file.previous_filename, removed: true});
  return events;
}

function nmTreeDelta_(from, to) {
  function snapshot(ref) {
    const treeSha = nmSha_(nmApi_('git/commits/' + nmSha_(ref)).tree.sha);
    const root = nmApi_('git/trees/' + treeSha);
    nmCheck_(!root.truncated, 'Incomplete root');
    const folder = root.tree.find(f => f.path === '小說' && f.type === 'tree');
    nmCheck_(folder, 'Missing novel tree');
    const tree = nmApi_('git/trees/' + nmSha_(folder.sha) + '?recursive=1');
    nmCheck_(!tree.truncated, 'Incomplete novel tree');
    return tree.tree.filter(f => f.type === 'blob');
  }
  const before = new Map(snapshot(from).map(f => [f.path, f.sha]));
  const after = new Map(snapshot(to).map(f => [f.path, f.sha]));
  const changes = [];
  for (const [path, sha] of after)
    if (sha !== before.get(path))
      changes.push({path: '小說/' + path, sha: nmSha_(sha), modified: before.has(path)});
  for (const path of before.keys())
    if (!after.has(path)) changes.push({path: '小說/' + path, removed: true});
  return changes;
}

function nmJobKey_(path) {
  return NMIR.prop + '.job.' + nmDigest_(Utilities.newBlob(path).getBytes());
}

function nmJobs_(props) {
  return Object.entries(props.getProperties())
    .filter(([key]) => key.startsWith(NMIR.prop + '.job.'))
    .map(([key, value]) => {
      const job = JSON.parse(value);
      nmCheck_(key === nmJobKey_(job.path), 'Invalid pending record');
      return {key, job};
    });
}

// Store jobs BEFORE advancing the discovery cursor. Fixed-head pages can be
// replayed after interruption; the same path/version never resets a retry.
// One bounded property per job avoids the per-value ScriptProperties limit.
function nmEnqueue_(props, change, from, head) {
  const key = nmJobKey_(change.path);
  const old = JSON.parse(props.getProperty(key) || 'null');
  nmCheck_(!old || old.path === change.path, 'Pending path collision');
  if (change.removed) { if (old) props.deleteProperty(key); return; }
  if (old && old.sha === change.sha && old.target === head) return;
  props.setProperty(key, JSON.stringify({
    path: change.path, sha: change.sha, target: head,
    base: old ? old.base : from, modified: old ? old.modified : change.modified,
    attempts: 0, nextAttempt: Date.now()
  }));
}

function nmRun_(force) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(1000)) return null;
  try {
    const props = PropertiesService.getScriptProperties();
    const s = JSON.parse(props.getProperty(NMIR.prop) || 'null') || {last: NMIR.first};
    // Legacy last was the last completed batch. Re-discover from there;
    // never trust the legacy next/retry offsets after a crash or upgrade.
    if (s.to || s.batch || s.retry || s.next !== undefined) {
      delete s.to; delete s.next; delete s.retry; delete s.totals; delete s.batch;
      delete s.verified; delete s.lastBatch;
    }
    const persist = () => props.setProperty(NMIR.prop, JSON.stringify(s));
    const dir = force ? nmRoot_(s) : null;
    const until = Date.now() + 120000;
    let scanned = 0;
    let notScanned = new Set();
    // Scan the newest head independently of ordinary delivery failures.
    const delta = s.scan && s.scan.changes ? {head: s.scan.head, changes: s.scan.changes} :
      nmCompare_(s.last, s.scan && s.scan.head);
    if (delta.head !== s.last) {
      delta.changes.sort((a, b) => a.path < b.path ? -1 : a.path > b.path ? 1 : 0);
      if (!s.scan) {
        s.scan = {head: delta.head, offset: 0};
        if (Utilities.newBlob(JSON.stringify(delta.changes)).getBytes().length <= 3500)
          s.scan.changes = delta.changes;
        persist();
      }
      nmCheck_(s.scan.head === delta.head && s.scan.offset <= delta.changes.length,
        'Incomplete pending scan');
      const end = Math.min(s.scan.offset + NMIR.scanFiles, delta.changes.length);
      while (s.scan.offset < end && Date.now() < until) {
        try {
          nmEnqueue_(props, delta.changes[s.scan.offset], s.last, delta.head);
        } catch (err) {
          // Don't lose the cursor on storage pressure. Existing work can drain.
          if (!/quota|storage|limit/i.test(String(err.message))) throw err;
          console.warn('Pending discovery storage pressure');
          break;
        }
        s.scan.offset++; scanned++;
      }
      notScanned = new Set(delta.changes.slice(s.scan.offset).map(change => change.path));
      if (s.scan.offset === delta.changes.length) {
        s.last = delta.head;
        delete s.scan;
      }
      persist();
    } else {
      nmCheck_(!s.scan, 'Unexpected pending scan');
      persist();
    }

    const jobs = nmJobs_(props);
    const due = jobs.filter(({job}) => job.nextAttempt <= Date.now() && !notScanned.has(job.path))
      .sort((a, b) => a.job.nextAttempt - b.job.nextAttempt)
      .slice(0, NMIR.maxFiles);
    const totals = {};
    let errors = 0;
    // A queued scan can continue next round even if one Drive file is blocked.
    if (due.length && Date.now() < until) {
      const root = dir || nmRoot_(s);
      persist();
      const receipts = nmEditions_(root);
      for (const {key, job} of due) {
        if (Date.now() >= until) break;
        try {
          const action = nmDelivered_(root, receipts, job) ? 'delivered' :
            nmMirror_(root, job, job.base, job.target);
          props.deleteProperty(key);
          totals[action] = (totals[action] || 0) + 1;
        } catch (err) {
          job.attempts++;
          job.reason = String(err.message).slice(0, 180);
          job.nextAttempt = Date.now() + Math.min(60, 5 * Math.pow(2, Math.min(4, job.attempts - 1))) * 60000;
          props.setProperty(key, JSON.stringify(job));
          errors++;
          console.warn('Pending ' + job.path + ': ' + job.reason);
          if (nmQuota_(err)) throw err;
        }
      }
    }
    const remaining = nmJobs_(props).length;
    const result = {head: s.last, scanned, totals, remaining, errors,
      scanPending: !!s.scan};
    s.lastRun = {...result, at: new Date().toISOString()};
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
  const baselines = [];
  for (const line of table.text.split('\n')) {
    // Baseline extension is backwards-readable: old deployed parser skips
    // non-[ lines, so AI can maintain its private registry before deployment.
    if (line.startsWith('BASELINE ')) {
      const row = JSON.parse(line.slice(9));
      nmCheck_(Array.isArray(row) && row.length === 4 &&
        row.every(x => typeof x === 'string' && x), 'Invalid body baseline');
      baselines.push(row);
      continue;
    }
    if (!line.startsWith('[')) continue;
    const row = JSON.parse(line);
    nmCheck_(Array.isArray(row) && (row.length === 5 || row.length === 6) &&
      row.every(x => typeof x === 'string' && x) && row[0].startsWith('小說/'),
      'Invalid delivery receipt');
    const entries = receipts.get(row[0]) || [];
    nmCheck_(!entries.some(r => r.id === row[2]), 'Duplicate receipt');
    entries.push({sha: nmSha_(row[1]), id: row[2], parent: row[3], name: row[4],
      textHash: row.length === 6 ? nmSha_(row[5]) : null});
    receipts.set(row[0], entries);
  }
  for (const [path, sha, id, hash] of baselines) {
    const entry = (receipts.get(path) || []).find(r => r.id === id && r.sha === sha);
    nmCheck_(entry && (!entry.textHash || entry.textHash === hash), 'Unmatched reading baseline');
    entry.textHash = nmSha_(hash);
  }
  return receipts;
}

function nmTextHash_(text) {
  return nmDigest_(Utilities.newBlob(text).getBytes());
}

function nmDelivered_(root, receipts, change) {
  const entries = receipts.get(change.path);
  if (!entries) return false;
  // Do not invent a second current reading copy for an edited source, a
  // split/combined reading edition, or an unverifiable historical receipt.
  nmCheck_(entries.length === 1, 'Review split reading edition');
  const r = entries[0];
  nmCheck_([...receipts.values()].filter(rows => rows.some(row => row.id === r.id)).length === 1,
    'Review combined reading edition');
  nmCheck_(r.sha === change.sha, 'Review reading edition: source changed');
  const file = Drive.Files.get(r.id, {fields: NMIR.fields});
  nmCheck_(file && !file.trashed, 'Review missing reading copy');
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
  const doc = nmRead_(r.id, true);
  nmCheck_(doc && doc.text.length, 'Review empty or unsupported reading copy');
  if (r.textHash) {
    nmCheck_(nmTextHash_(doc.text) === r.textHash, 'Review edited reading copy');
  } else {
    // Legacy five-column receipts have no reading-body baseline. Only exact
    // source text can validate one; formatted differences require AI review.
    const source = nmRaw_(change.path, change.target, change.sha);
    nmCheck_(source.text !== null && doc.text === source.text,
      'Review reading copy without body baseline');
  }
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
  let blob = nmGitGet_(url, false).getBlob();
  let bytes = blob.getBytes();
  // The raw endpoint can return bytes different from the pinned Git blob.
  // On mismatch only, read that exact immutable blob using the same read-only
  // repository credential. Never accept data without the original Git hash.
  if (expected && nmHash_(bytes) !== expected) {
    const object = nmApi_('git/blobs/' + nmSha_(expected));
    nmCheck_(object && object.sha === expected && object.encoding === 'base64' &&
      typeof object.content === 'string' && Number.isSafeInteger(object.size) &&
      object.size >= 0, 'Invalid pinned Git blob response');
    bytes = Utilities.base64Decode(object.content.replace(/\s/g, ''));
    nmCheck_(bytes.length === object.size && nmHash_(bytes) === expected,
      'Git blob verification failed');
    blob = Utilities.newBlob(bytes);
  }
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

function nmRead_(id, readingEdition) {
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
      if (!r || (!readingEdition && r.textStyle && r.textStyle.link) ||
        Object.keys(r).some(k => k.startsWith('suggested'))) return null;
      parts.push(r.content);
    }
  }
  const body = parts.join('');
  if (!body.endsWith('\n')) return null;
  return {text: body.slice(0, -1), rev: d.revisionId, tabId: (t.tabProperties || {}).tabId || t.tabId};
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
  return after;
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
  let candidate, shell;
  for (const file of files) {
    nmPrivate_(file, folder);
    const app = file.appProperties || {};
    const owned = app.novelPath === key;
    if (file.mimeType === NMIR.doc && source.text !== null) {
      const doc = nmRead_(file.id);
      if (doc && doc.text.replace(/\n$/, '') === source.text.replace(/\n$/, '')) {
        if (owned && (!app.novelPendingSha || app.novelPendingSha === change.sha) &&
            (app.novelDeliveredSha !== change.sha || app.novelPendingSha))
          nmCompleteNative_(file, doc, change.sha, folder);
        return 'same';
      }
      if (doc && doc.text === '') {
        // Empty originals without a creation marker may be deliberate edits.
        // Only this program's same-blob shell is eligible for recovery.
        nmCheck_(native && owned && app.novelPendingSha === change.sha &&
          (!app.novelPendingRev || app.novelPendingRev === nmTextHash_(doc.rev || "")) &&
          !app.novelDeliveredSha && !shell, 'Review unverified or changed empty document');
        shell = {file, doc};
        continue;
      }
      if (owned && app.novelPendingSha)
        throw new Error('Review independently edited unfinished document');
      if (native && doc && owned && file.name === name && files.length === 1) {
        if (app.novelTextHash ? nmTextHash_(doc.text) === app.novelTextHash :
            change.modified && doc.text && doc.text.replace(/\n$/, '') ===
              (nmRaw_(change.path, from).text || '').replace(/\n$/, ''))
          candidate = {file, doc};
      }
    } else if (!file.mimeType.startsWith('application/vnd.google-apps.') &&
               Number(file.size) === source.blob.getBytes().length &&
               nmHash_(DriveApp.getFileById(file.id).getBlob().getBytes()) === change.sha) {
      return 'same';
    }
  }
  if (shell) {
    nmFillNative_(shell.file, shell.doc, source.text, change.sha, folder);
    return 'recovered';
  }
  if (candidate) {
    const after = nmReplace_(candidate.file, candidate.doc, source.text, folder);
    nmCompleteNative_(candidate.file, after, change.sha, folder);
    return 'updated';
  }
  nmCheck_(!files.some(f => f.name === alt), 'Conflict copy edited, needs review');
  const meta = {name: files.length ? alt : name, parents: [folder],
    appProperties: {novelPath: key}};
  if (native) {
    meta.mimeType = NMIR.doc;
    // Atomically mark the shell at creation, before any Docs operation.
    meta.appProperties.novelPendingSha = change.sha;
    const f = nmPrivate_(Drive.Files.create(meta, null, {fields: NMIR.fields}), folder);
    let doc = nmRead_(f.id);
    if (doc && !doc.rev) {
      Utilities.sleep(600);
      doc = nmRead_(f.id);
    }
    nmFillNative_(f, doc, source.text, change.sha, folder);
  } else {
    if (source.text !== null) source.blob.setContentType('text/plain');
    const f = nmPrivate_(Drive.Files.create(meta, source.blob.setName(meta.name), {fields: NMIR.fields}), folder);
    nmCheck_(nmHash_(DriveApp.getFileById(f.id).getBlob().getBytes()) === change.sha, 'File readback mismatch');
  }
  return files.length ? 'separate' : 'newFile';
}

function nmSetNativeMeta_(file, parent, patch) {
  const fresh = nmPrivate_(Drive.Files.get(file.id, {fields: NMIR.fields}), parent);
  nmCheck_(fresh.name === file.name &&
    (fresh.appProperties || {}).novelPath === (file.appProperties || {}).novelPath,
    'Mirror identity changed');
  Drive.Files.update({appProperties: patch}, file.id, null, {fields: NMIR.fields});
}

function nmFillNative_(file, doc, text, sha, parent) {
  const app = file.appProperties || {};
  nmCheck_(doc && doc.rev && doc.text === '' && app.novelPendingSha === sha &&
    (!app.novelPendingRev || app.novelPendingRev === nmTextHash_(doc.rev || "")), 'Review unexpected shell state');
  nmSetNativeMeta_(file, parent, {novelPendingRev: nmTextHash_(doc.rev)});
  const after = nmReplace_(file, doc, text, parent);
  nmCompleteNative_(file, after, sha, parent);
}

function nmCompleteNative_(file, doc, sha, parent) {
  nmCheck_(doc && doc.text.length, 'Missing native readback');
  nmSetNativeMeta_(file, parent, {novelDeliveredSha: sha,
    novelTextHash: nmTextHash_(doc.text), novelPendingSha: null, novelPendingRev: null});
}
