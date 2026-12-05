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
