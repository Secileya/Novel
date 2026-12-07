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
    var route = nsRouteForLiveOriginal_(c, nsMeta_(id));
    ensure('new_subfolder_path', route && route.path === path);
    s.routes[id] = route; s.reversePending[id] = true;
    ensure('drive_create_to_git', nsReverse_(c).mainWrites === 1 && c.git.files[path].sha === nsSha_(nsBytes_('drive-1')));
    source.setContent('drive-2'); s.reversePending[id] = true;
    ensure('drive_update_to_git', nsReverse_(c).mainWrites === 1 && c.git.files[path].sha === nsSha_(nsBytes_('drive-2')));
    var priorHead = c.git.head;
    ensure('repeat_no_duplicate', nsReverse_(c).mainWrites === 0 && c.git.head === priorHead);
    function githubEdit(p, value) {
      var bytes = nsBytes_(value), sha = nsSha_(bytes), old = c.git.files[p];
      return nsWriteMain_(c, 'isolated-fixture', {bytes: bytes, sha: sha}, p, old ? old.sha : null) && sha;
    }
    var newPath = NS.validation + '/新子資料夾/GitHub原件.txt';
    var newSha = githubEdit(newPath, 'github-new');
    ensure('git_create_to_drive', newSha && nsForward_(c).uploaded === 1 && nsStableRead_(s.files[newPath].id).sha === newSha);
    var sameFile = s.files[newPath].id;
    delete s.files[newPath]; delete s.watch[sameFile];
    ensure('checkpoint_resume_no_duplicate', nsForward_(c).uploaded === 1 && s.files[newPath].id === sameFile);
    var gitSha = githubEdit(path, 'github-3');
    ensure('git_update_to_drive', gitSha && nsForward_(c).uploaded === 1 && nsStableRead_(s.files[path].id).sha === gitSha);
    var trackedId = s.files[path].id;
    DriveApp.getFileById(trackedId).setContent('drive-conflict');
    var finalGit = githubEdit(path, 'git-conflict');
    s.reversePending[trackedId] = true;
    var conflict = nsReverse_(c), w = s.watch[trackedId];
    ensure('conflict_preserved_on_both_remotes', conflict.conflicts === 1 && conflict.mainWrites === 0 &&
      c.git.files[path].sha === finalGit && w.lastReview && nsSha_(nsGitBytes_(w.lastStagedSha)) === nsSha_(nsBytes_('drive-conflict')));
    var report = {results: results, gitBranch: NS.main, review: NS.review, driveFolder: control.getId(),
      finalGit: c.git.head, conflictCommit: w.lastReview.commit};
    nsJsonFile_(control, 'acceptance.json', report); console.log(JSON.stringify(report)); return report;
  } finally {
    NS.main = original.main; NS.review = original.review; NS.geminiInbox = original.inbox;
    delete NS.validation;
    lock.releaseLock();
  }
}
