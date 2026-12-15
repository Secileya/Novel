'use strict';
/* Dependency-free verification of the committed V6 isolated candidate.
 * Run: node tools/novel_sync_v6/verify_isolated.cjs [expected Code.gs SHA256]
 * Rebuild from current repository sources, compare exact generated text,
 * then run the current related regression suite. Never deploys or writes Drive. */
function verifyV6Generated(parts,modules,digest,expectedSha,expectedSource,auditDeps){
 if(!Array.isArray(parts)||parts.length!==3||!Array.isArray(modules)||typeof digest!=="function")throw Error("V6_VERIFY_INPUT");
 let source=null;
 const bodies=parts.map((s,i)=>{
  if(typeof s!=="string")throw Error("V6_VERIFY_PART");
  const p=s.indexOf("\n"),header=s.slice(0,p),m=/^\/\* GENERATED V6 isolated build, source ([a-f0-9]{40})\. Part ([1-3]) of 3\. Do not edit\. \*\/$/.exec(header);
  if(!m||Number(m[2])!==i+1||source!==null&&source!==m[1])throw Error("V6_VERIFY_PART_HEADER");
  source=m[1];return s.slice(p+1);
 });
 if(expectedSource!==undefined&&source!==expectedSource)throw Error("V6_VERIFY_SOURCE");
 const code="/* V6 isolated candidate. No credentials or installed trigger. */\n"+bodies.join("\n\n"),sha256=digest(code),actual=[...code.matchAll(/^\/\* (novel_sync_v[56]\/[^*\n]+) \*\/\n/gm)].map(x=>x[1]);
 if(!/^[a-f0-9]{64}$/.test(sha256)||expectedSha!==undefined&&expectedSha!==sha256||JSON.stringify(actual)!==JSON.stringify(modules))throw Error("V6_VERIFY_BUILD_IDENTITY");
 const S="NovelV5Store",C="NovelRuleUpgrade",F="createV6FormatPolicy()";
 const tests={
  workBatch:"testV6WorkBatch("+S+")",pinnedSession:"testV6PinnedManifestSession("+S+")",batch:"testV6ByteAuditBatch("+S+")",shard:"testV6ShardInventoryDelta("+S+")",candidate:"testV6ByteAuditCandidates("+S+","+C+","+F+")",
  deltaRoute:"testV6DeltaRouteMemo("+S+",createRuleCore,createV6FormatPolicy)",deltaGit:"testV6DeltaGitTree("+S+")",audit:"testV6LibraryAudit("+S+","+C+","+F+")",auditPages:"testV6LibraryAuditPages("+S+")",
  fresh:"testV6FreshByteAudit("+S+")",byteJournal:"testV6ByteAuditJournal("+S+")",freshIndex:"testV6FreshIndex("+S+")",catalog:"testV6FreshCatalog("+S+")",
  legacy:"testV6LegacyReview()",repair:"testV6LegacyRepair()",representation:"testV6RepresentationEvidence()",auto:"testV6AutomaticJobs()",runtime:"testV6Runtime(createV6Runtime)",
  artifact:"testV6ArtifactBindings(readV6ArtifactBindings,"+S+")",claimFreshness:"testV6ClaimFreshness(verifyV6ClaimFreshness,"+C+")",claims:"testV6ClaimIndex(buildV6ClaimIndex,"+C+","+F+")",
  workIndex:"testV6WorkIndex("+S+")",bootstrap:"testV6Bootstrap()",syntheticGuards:"testV6SyntheticAcceptanceGuards()",nativeScheduling:"testV6NativeScheduling()",nativeSetup:"testV6NativeSetup()",readingSetup:"testV6ReadingSetup()",
  transferJournal:"runV6JournalTests(buildV6TransferJournal,"+S+")",privateTransfer:"runV6PrivateTransferTests(createV6PrivateTransfer,"+F+")",mirrorAdapter:"runV6DrivePlacementIOTests(createV6DrivePlacementIO,createV6Placement(),buildV6PlacementJournal,"+S+")",
  shared:"testV6SharedInventory("+S+",NovelV5Ledger,NovelV5Drive,createRuleInventory(NovelV5Drive,"+C+"))",sharedRuntime:"testV6SharedRuntime(createV6Runtime)",ruleInventory:"runRuleInventoryTests(createRuleInventory,NovelV5Drive,NovelV5Ledger,NovelRuleUpgrade)",
  visible:"testV6SharedVisibility("+S+",NovelV5Ledger,NovelV5Drive,createRuleInventory(NovelV5Drive,"+C+"))",visibleRuntime:"testV6VisibleRuntime(createV6Runtime)",sharedPreservation:"testV6SharedPreservation("+S+")",sharedPreservationRuntime:"testV6SharedPreservationRuntime(createV6Runtime)",sharedReceiptReview:"testV6SharedReceiptReview("+S+")",officePackage:"testV6OfficePackage()",binaryStage:"testV6BinaryStageAudit()",nativeCopyCandidate:"testV6NativeCopyCandidate("+S+")",nativeCandidateTransport:"testV6NativeCandidateTransport()",nativeCandidateArtifact:"testV6NativeCandidateArtifact("+S+")",nativePreservation:"testV6NativePreservation(inspectV6NativeDocument,createV6NativePreservation,buildV6NativeJournal,"+S+")",nativeEvidence:"testV6NativeEvidence(createV6NativeEvidence,inspectV6NativeDocument,v6NativeEvidencePlan)",evidenceJournal:"testV6EvidenceJournal(buildV6NativeEvidenceJournal,"+S+")",gasPrivateIO:"runV6GasPrivateIOTests(createV6GasPrivateIO)",formatPolicy:"runV6FormatTests(createV6FormatPolicy)",sharedNativeEvidence:"testV6SharedNativeEvidence("+S+")",sharedEvidenceBundle:"testV6SharedEvidenceBundle("+S+")",sharedEvidenceCoverage:"testV6SharedEvidenceCoverage("+S+")",readingStatic:"testV6ReadingStaticQuality()",reading:"testV6Reading(createV6Reading)",githubReading:"testV6GithubReading(createV6GithubReading)",githubReadingPublisher:"testV6GithubReadingPublisher(createV6GithubReadingPublisher,createV6GithubReading)",readingPolicy:"testV6GithubReadingPolicy(readV6GithubReadingProfile,createV6GithubReading())",readingPaging:"testV6ReadingPaging(createV6GithubReading)",pagedPublisher:"testV6PagedReadingPublisher(createV6GithubReadingPublisher,createV6GithubReading,buildV6PlacementJournal,"+S+")",readingStore:"testV6ReadingStore(createV6ReadingStore,buildV6ReadingJournal,"+S+")",readingIndex:"testV6ReadingIndex()",nativeReading:"testV6NativeReading()",nativeReadingEvidence:"testV6NativeReadingEvidence("+S+")",nativeReadingPersistence:"testV6NativeReadingPersistence("+S+")",nativeReadingList:"testV6NativeReadingList()",nativeReadingSchedule:"testV6NativeReadingSchedule("+S+")",nativeReadingRealShape:"testV6NativeReadingRealShape()",nativeReadingFollowOwners:"testV6NativeReadingFollowOwners("+S+")",readingEntry:"testV6ReadingEntry("+S+")",installPrivate:"testV6InstallPrivate("+S+")",installAcceptance:"testV6InstallAcceptance("+S+")",pauseRuntime:"testV6PauseRuntime()",placementFull:"runV6PlacementTests(createV6Placement,createV6ScopeAuthority())",placementJournalFull:"runV6PlacementJournalTests(buildV6PlacementJournal,"+S+")",freshLegacyBinding:"testV6FreshLegacyBinding("+S+")",freshDiscovery:"testV6FreshDiscovery("+S+")",privateControlInstall:"testV6PrivateControlInstall("+S+")",reviewCarrier:"testV6ReviewCarrier("+S+")",capacityCredit:"testV6CapacityCredit()",exactRawScope:"testV6ExactRawScope()",fixedArchive48:"testV6FixedArchive48("+S+")",privateStart49:"testV6PrivateStart49("+S+")",preservationMargin49:"testV6PreservationMargin49()",readingProbe50:"testV6ReadingProbe50()",releaseAssessment51:"testV6ReleaseAssessment51()",reverseMatch54:"testV6ReverseMatch54("+S+")"
 };
 Object.assign(tests,{
  gitWriter:"testV6GitWriter(createV6GitWriter)",
  gitPlacement:"testV6GitPlacementIO(createV6GitPlacementIO,createV6GitWriter,createV6Placement(),buildV6PlacementJournal,"+S+")",
  conflictGit:"testV6ConflictGitPlacement(createV6GitPlacementIO,createV6GitWriter,createV6Placement(),buildV6PlacementJournal,"+S+",createV6ScopeAuthority())",
  scopeAuthority:"testV6ScopeAuthority(createV6ScopeAuthority)",
  publicationControl:"testV6PublicationControl(createV6PublicationControl,createRuleCore(),createV6FormatPolicy(),createV6ScopeAuthority(),createV6Placement(),buildV6ClaimIndex)"
 });
 // The existing pipeline regression uses two intentionally offline-only audit helpers.
 if(auditDeps!==undefined){
  if(typeof auditDeps?.audit!=="function"||typeof auditDeps?.mirror!=="function")throw Error("V6_VERIFY_AUDIT_DEPENDENCIES");
  tests.pipeline="runV6PipelineTests(createV6Pipeline,createV6FormatPolicy(),createV6PrivateTransfer(),createV6Placement(),"+S+",buildV6TransferJournal,createRuleCore(),audit,mirror)";
 }
 tests.privateRefresh57="testV6PrivateRefresh57("+S+")";
 tests.scopedPublication58="testV6ScopedPublication58("+S+")";
 tests.exactBinaryPublication59="testV6ExactBinaryPublication59()";
 tests.privateRouteReading60="testV6PrivateRouteReading60("+S+")";
 tests.routeReading61="testV6RouteReading61("+S+")";
 tests.githubReadingPilot62="testV6GithubReadingPilot62("+S+")";
 tests.readingEntryPending62="testV6ReadingEntryPending62("+S+")";
 tests.privateSharedIsolation63="testV6PrivateSharedIsolation63("+S+")";
 tests.runtimeEfficiency64="testV6RuntimeEfficiency64()";
 if(modules.includes("novel_sync_v6/pinned_git.js")){tests.pinnedGitAdapter="runV6PinnedGitTests(createV6PinnedGit)";tests.immutableGitMetadataCache="testV6ImmutableGitReadCache()";}
 if(modules.includes("novel_sync_v6/drive_route_discovery.gs")){
  tests.discoveryProvision02="testV6DiscoveryProvision02("+S+")";
  tests.scheduledDiscovery02="testV6ScheduledDiscovery02("+S+")";
  tests.routeDiscovery02="testV6DriveRouteDiscovery02("+S+")";
  tests.privateNativeCollision02="testV6PrivateNativeCollision02()";
  tests.installDiagnostic07="testV6InstallDiagnostic07()";
 }
 if(modules.includes("novel_sync_v6/notice.gs"))tests.notice06="testV6Notices06()";
 if(modules.includes("novel_sync_v6/family_generation.gs")){tests.familyGeneration04="testV6FamilyPlan04()";tests.familyPlacement04="testV6FamilyPlacementPlan04()";tests.workspaceFamilyDerived="testV6WorkspaceFamilyDerivedStep("+S+")";}
 if(modules.includes("novel_sync_v6/family_generation.gs")){tests.rawRange05="testV6RawRange05()";tests.rangeTransport05="testV6RangeTransport05()";}
 tests.readingPagePlan10="testV6ReadingPagePlan10()";tests.privatePagedReading10="testV6PrivatePagedReading10("+S+")";tests.realHeading10="testV6RealHeading10()";tests.familyCapacity04="testV6FamilyCapacity04()";tests.workLatency08="testV6WorkLatency08()";tests.privateProjectPath09="testV6PrivateProjectPath09()";tests.systemNoticePrerequisites06="testV6SystemNoticePrerequisites06()";
 if(modules.includes("novel_sync_v6/workspace_sync_core.js"))tests.workspaceTransition="testV6WorkspaceTransition()";
 if(modules.includes("novel_sync_v6/workspace_image_fixture.js"))tests.workspaceImageFixture="testV6WorkspaceImageFixture("+S+")";
 if(modules.includes("novel_sync_v6/workspace_folder_dag.js"))tests.workspaceFolderDAG="testV6WorkspaceFolderDAG("+S+")";
 if(modules.includes("novel_sync_v6/workspace_dispatch_preview.js"))tests.workspaceDispatchPreview="testV6WorkspaceDispatchPreview("+S+")";
 if(modules.includes("novel_sync_v6/workspace_general_folder_fixture.js"))tests.workspaceGeneralFolderFixture="testV6WorkspaceGeneralFolderFixture("+S+")";
 if(modules.includes("novel_sync_v6/workspace_folder_writer.js"))tests.workspaceFolderWriter="testV6WorkspaceFolderWriter("+S+")";
 if(modules.includes("novel_sync_v6/workspace_identity_review.js"))tests.workspaceIdentityReview="testV6WorkspaceIdentityReview("+S+")";
 if(modules.includes("novel_sync_v6/workspace_root_review.js"))tests.workspaceRootAndFolderReview="testV6WorkspaceRootAndFolderReview("+S+")";
 if(modules.includes("novel_sync_v6/workspace_queued_writer.js")){tests.workspaceSyntheticQueue="testV6WorkspaceSyntheticQueue("+S+")";tests.workspaceEnsureFolder="testV6WorkspaceEnsureFolder()";}
 if(modules.includes("novel_sync_v6/workspace_coordinator.js")){tests.workspaceCoordinator="testV6WorkspaceCoordinator()";tests.workspaceRealReadBootstrap="testV6WorkspaceRealReadBootstrap("+S+")";}
 if(modules.includes("novel_sync_v6/workspace_exception_catalog.js"))tests.workspaceExceptionCatalog="testV6WorkspaceExceptionCatalog("+S+")";
 if(modules.includes("novel_sync_v6/workspace_decision_queue.js")){tests.workspaceDecisionQueue="testV6WorkspaceDecisionQueue("+S+")";tests.workspaceQueueReader="testV6WorkspaceQueueReader()";}
 if(modules.includes("novel_sync_v6/workspace_pair_plan.js"))tests.workspacePairPlan="testV6WorkspacePairPlan("+S+")";
 if(modules.includes("novel_sync_v6/workspace_new_project.js"))tests.workspaceNewProject="testV6WorkspaceNewProject("+S+")";
 if(modules.includes("novel_sync_v6/workspace_new_file.js"))tests.workspaceDriveCreate="testV6WorkspaceDriveCreate()";
 if(modules.includes("novel_sync_v6/workspace_table.js"))tests.workspaceTableMarkdown="testV6WorkspaceTableMarkdown()";
 if(modules.includes("novel_sync_v6/workspace_markdown.js")){tests.workspaceRichMarkdown="testV6WorkspaceRichMarkdown()";tests.workspaceStructuredMarkdown="testV6WorkspaceStructuredMarkdown()";}
 if(modules.includes("novel_sync_v6/workspace_provider.js")){tests.workspaceProvider="testV6WorkspaceProvider()";tests.workspaceInvocationWitness="testV6WorkspaceInvocationWitness()";tests.workspaceNativeWitness="testV6WorkspaceNativeWitness("+S+")";tests.workspaceProviderComposition="testV6WorkspaceProviderComposition("+S+")";}
 if(modules.includes("novel_sync_v6/workspace_bootstrap.js")){tests.workspaceBootstrap="testV6WorkspaceBootstrap()";tests.workspaceInitialize="testV6WorkspaceInitialize()";tests.workspaceAuthorize="testV6AuthorizeWorkspaceBootstrap()";}
 if(modules.includes("novel_sync_v6/workspace_fixture.js")){tests.workspaceFixtureFence="testV6WorkspaceFixtureFence()";tests.workspaceFixtureStage="testV6WorkspaceFixtureRunStage()";}
 if(modules.includes("novel_sync_v6/workspace_acceptance.js"))tests.workspaceAcceptance="testV6WorkspaceAcceptance("+S+")";
 if(modules.includes("novel_sync_v6/workspace_exchange.js"))tests.workspaceExchange="testV6WorkspaceExchange("+S+")";
 // Prevent future regression suites from silently omitting newly added
 // top-level V6 tests. The existing explicit dependency injection remains
 // authoritative; simple zero-argument or store-only tests can be enrolled
 // mechanically. More complex signatures require an explicit registry row.
 if(code.includes("function testV6SealedRoutes("))tests.sealedRoutes="testV6SealedRoutes(readV6SealedRouteTable,readReviewedRouteTable,createRuleCore())";
 if(code.includes("function testV6TransferReceiptReader("))tests.transferReceiptReader="testV6TransferReceiptReader(readV6TransferReceiptUnderLock,buildV6TransferJournal,"+S+")";
 if(code.includes("function testV6LegacySnapshot("))tests.legacySnapshot="testV6LegacySnapshot(readV6LegacySnapshot)";
 const unresolved=[],registered=new Set(Object.values(tests).map(x=>/^([A-Za-z_$][\w$]*)\(/.exec(x)?.[1]).filter(Boolean)),discovered=[],declared=new Set();
 for(const m of code.matchAll(/^function (testV6[A-Za-z0-9_]+)\(([^)\n]*)\)\s*\{/gm)){
  const [_,name,params]=m;
  if(declared.has(name))throw Error("V6_VERIFY_DUPLICATE_TEST_"+name);
  declared.add(name);
  if(registered.has(name))continue;
  const p=params.trim();
  if(p!==""&&p!=="S"){unresolved.push(name+"("+p+")");continue;}
  tests["auto_"+name]=name+"("+(p==="S"?S:"")+")";discovered.push(name);
 }
 if(unresolved.length)throw Error("V6_VERIFY_UNREGISTERED_DEPENDENCIES "+unresolved.join("; "));
 const run=new Function("audit","mirror",code+"\nreturn {"+Object.entries(tests).map(([k,v])=>k+":()=>"+v).join(",")+"};")(auditDeps?.audit,auditDeps?.mirror),counts={};
 for(const [k,f] of Object.entries(run)){
  let result;try{result=f();}catch(e){throw Error("V6_VERIFY_TEST_"+k+": "+e.message);}
  const n=Array.isArray(result)?result.length:result?.passed;
  if(!Number.isSafeInteger(n)||n<1||!Array.isArray(result)&&result.total!==n)throw Error("V6_VERIFY_TEST_RESULT_"+k);
  counts[k]=n;
 }
 return {source,sha256,utf16Units:code.length,modules:actual.length,counts,automaticallyEnrolledTests:discovered,total:Object.values(counts).reduce((a,b)=>a+b,0),status:"OFFLINE_VERIFIED_NOT_DEPLOYED"};
}
module.exports={verifyV6Generated};
if(require.main===module){
 const fs=require("node:fs"),path=require("node:path"),crypto=require("node:crypto"),{MODULES,buildV6}=require("./build.cjs");
 const digest=s=>crypto.createHash("sha256").update(s).digest("hex"),root=path.resolve(__dirname,"..");
 const parts=[1,2,3].map(i=>fs.readFileSync(path.join(__dirname,"isolated_build","Code"+i+".gs"),"utf8"));
 const data=Object.fromEntries(MODULES.map(p=>[p,fs.readFileSync(path.join(root,p),"utf8")]));
 const built=buildV6(data,digest);
 if(process.argv[2]!==undefined&&process.argv[2]!==built.sha256)throw Error("V6_VERIFY_EXPECTED_SOURCE_HASH");
 const report=verifyV6Generated(parts,MODULES,digest,built.sha256,undefined,{audit:require("../novel_sync_v5/rule_bidirectional_audit.js").auditRuleBothWays,mirror:require("../novel_sync_v5/mirror_inventory_diff.cjs").auditInventory});
 const manifest=JSON.parse(fs.readFileSync(path.join(__dirname,"isolated_build","appsscript.json"),"utf8"));
 if(JSON.stringify(manifest)!==JSON.stringify(built.manifest))throw Error("V6_VERIFY_MANIFEST");
 console.log(JSON.stringify(report,null,2));
}
