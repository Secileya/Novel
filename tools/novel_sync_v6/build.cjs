'use strict';
/* Isolated V6 Apps Script build. No V3 backup or credentials required. */
const MODULES=[
  "novel_sync_v5/isolation_budget.js",
  "novel_sync_v5/checkpoint_store.js",
  "novel_sync_v5/drive_inventory.js",
  "novel_sync_v5/ledger_core.js",
  "novel_sync_v5/rule_upgrade_core.js",
  "novel_sync_v5/rule_inventory_report.js",
  "novel_sync_v5/rule_report_parts.js",
  "novel_sync_v5/apps_script_private_store.gs",
  "novel_sync_v5/apps_script_inventory.gs",
  "novel_sync_v5/apps_script_rule_inventory.gs",
  "novel_sync_v5/apps_script_rule_routes.gs",
  "novel_sync_v5/scope_authority.js",
  "novel_sync_v5/forward_git.js",
  "novel_sync_v6/format_policy.js",
  "novel_sync_v6/workspace_sync_core.js",
  "novel_sync_v6/workspace_pair_plan.js",
  "novel_sync_v6/workspace_decision_queue.js",
  "novel_sync_v6/workspace_exception_catalog.js",
  "novel_sync_v6/workspace_coordinator.js",
  "novel_sync_v6/workspace_queued_writer.js",
  "novel_sync_v6/workspace_root_review.js",
  "novel_sync_v6/workspace_identity_review.js",
  "novel_sync_v6/workspace_folder_writer.js",
  "novel_sync_v6/workspace_general_folder_fixture.js",
  "novel_sync_v6/workspace_dispatch_preview.js",
  "novel_sync_v6/workspace_folder_dag.js",
  "novel_sync_v6/workspace_image_fixture.js",
  "novel_sync_v6/workspace_exchange.js",
  "novel_sync_v6/workspace_provider.js",
  "novel_sync_v6/workspace_markdown.js",
  "novel_sync_v6/workspace_table.js",
  "novel_sync_v6/workspace_new_file.js",
  "novel_sync_v6/workspace_new_project.js",
  "novel_sync_v6/workspace_fixture.js",
  "novel_sync_v6/workspace_bootstrap.js",
  "novel_sync_v6/workspace_acceptance.js",
  "novel_sync_v6/private_transfer.js",
  "novel_sync_v6/transfer_journal.js",
  "novel_sync_v6/apps_script_private_transfer.gs",
  "novel_sync_v6/placement.js",
  "novel_sync_v6/placement_journal.js",
  "novel_sync_v6/pinned_git.js",
  "novel_sync_v6/apps_script_mirror_placement.gs",
  "novel_sync_v6/pipeline.js",
  "novel_sync_v6/native_preservation.gs",
  "novel_sync_v6/native_evidence.gs",
  "novel_sync_v6/office_audit.gs",
  "novel_sync_v6/reading.js",
  "novel_sync_v6/reading_store.gs",
  "novel_sync_v6/library_audit.gs",
  "novel_sync_v6/byte_audit.gs",
  "novel_sync_v6/runtime.gs",
  "novel_sync_v6/legacy_review.gs",
  "novel_sync_v6/legacy_repair.gs",
  "novel_sync_v6/representation_audit.gs",
  "novel_sync_v6/fresh_index.gs",
  "novel_sync_v6/fresh_catalog.gs",
  "novel_sync_v6/delta_catalog.gs",
  "novel_sync_v6/delta_git_tree.gs",
  "novel_sync_v6/shared_inventory.gs",
  "novel_sync_v6/shared_visibility.gs",
  "novel_sync_v6/shared_preservation.gs",
  "novel_sync_v6/shared_native_candidate.gs",
  "novel_sync_v6/shared_native_evidence.gs",
  "novel_sync_v6/shared_evidence_coverage.gs",
  "novel_sync_v6/native_reading.gs",
  "novel_sync_v6/install.gs",
  "novel_sync_v6/drive_route_discovery.gs",
  "novel_sync_v6/notice.gs",
  "novel_sync_v6/family_generation.gs"
];
function buildV6(modules,digest,options={}){
 const parts=[],hashes={};
 for(const p of MODULES){
  let s=modules[p];if(typeof s!=="string"||!s)throw Error("missing "+p);hashes[p]=digest(s);
  if(p.endsWith("/apps_script_rule_routes.gs")){
   const i=s.indexOf("function novelV6ReadScopePolicy_");if(i<0)throw Error("route adapter changed");s=s.slice(i);
  }
  // Strip only standalone Node exports (some include CLI self-tests).
  s=s.split("\n").filter(l=>!/^\s*if\s*\(typeof module[^\n]*module\.exports/.test(l)).join("\n");
  parts.push("/* "+p+" */\n"+s);
 }
 const code="/* V6 isolated candidate. No credentials or installed trigger. */\n"+parts.join("\n\n");
 if(/function\s+(syncNovelBothWays|nsRun_|nsWriteMain_|nsForward_|nsReverse_|nsLoad_|nsIdentity_|nsFetch_)\s*\(/.test(code))throw Error("legacy runtime leaked");
 const symbols=["novelV6WorkspaceFamilyGenerationStep_","novelV6WorkspaceTableProjectStep","novelV6WorkspaceDispatchPreviewStep","novelV6WorkspaceGeneralFolderStep","novelV6WorkspaceListProjectStep","novelV6WorkspaceFolderWriterPreviewStep","novelV6WorkspaceIdentityReviewStep","novelV6WorkspaceImageFixtureStep","novelV6WorkspaceFolderDAGStep","novelV6WorkspaceStructuredProjectStep","novelV6ApproveWorkspaceRootReplacement","novelV6AuthorizeReplacementRootPrivateRead","novelV6RebuildWorkspaceQueueRoot","novelV6WorkspaceFolderPreviewStep","createV6WorkspaceSyntheticQueue","v6WorkspaceEnsureFolder","novelV6WorkspaceCoordinatorStep","runV6WorkspaceCoordinator","novelV6WorkspaceExceptionCatalogStep","runV6WorkspaceExceptionSweep","novelV6WorkspaceDecisionQueueStep","novelV6ReviewWorkspacePolicyForPrivateRead","approveV6WorkspaceQueuePolicy","novelV6AuthorizeWorkspacePrivateRead","createV6WorkspaceQueueReader","runV6WorkspaceQueue","novelV6WorkspacePairDiscoveryStep","v6WorkspacePairPlan","novelV6WorkspaceNewProject","novelV6WorkspaceNewProjectStep","createV6WorkspaceNewProject","v6WorkspaceNewProjectContract","createV6WorkspaceDriveCreate","v6WorkspaceRichMarkdownPlan","v6WorkspaceRichDocProjection","novelV6WorkspaceAcceptance","novelV6WorkspaceAcceptanceStep","createV6WorkspaceAcceptance","novelV6AuthorizeAndInitializeWorkspace","novelV6WorkspaceInitialize","novelV6WorkspaceInitializeStep","novelV6WorkspaceBootstrapStep","createV6WorkspaceBootstrap","novelV6WorkspaceFixtureStep","createV6WorkspaceFixtureFence","v6WorkspaceFixtureNativeTask","createV6WorkspaceGitWriter","createV6WorkspaceNativeWitness","createV6WorkspaceDocsWriter","createV6WorkspaceReadBridge","createV6WorkspaceExchange","buildV6WorkspaceExchangeJournal","novelV6WorkspacePreview","createV6WorkspaceCore","createV6WorkspaceTransition","novelV6RuntimeTick","novelV6RuntimeHealth","novelV6RuntimeInstallSchedule","novelV6RunLane_","novelV6GithubReadingFromGas_","novelV6ImportLegacyBatch_","novelV6BuildGitPlacementIO_","novelV6DrivePlacementIO_","novelV6GasPrivateIO_","novelV6NativePreserve_","novelV6NativeEvidence_","novelV6NativeSetupStep","novelV6ReadingSetupStep","novelV6NativeLane_","novelV6BinaryAuditStage_","novelV6ReadingStore_","novelV6LibraryAuditLane_","novelV6LibraryAuditLatest","novelV6LibraryAuditPrevious","novelV6ByteAuditLane_","novelV6ByteAuditLatest","novelV6ByteAuditPrevious","novelV6LegacyReviewPreview","novelV6LegacyRepairCandidate","novelV6LegacyRepairStep","v6RepresentationEvidence","v6ValidateRepresentationEvidence","novelV6FreshEvidenceLatest","novelV6FreshCoverageLatest","novelV6FreshCoverageStep","buildV6FreshCatalog","v6FreshCatalogPin","createV6DeltaRouteMemo","buildV6DeltaRouteStore","v6ResolveDeltaGitTree","buildV6DeltaGitTreeStore","v6DeltaAffectedIds","v6MirrorScopeResolver","novelV6SharedInventoryLane_","novelV6SharedInventoryReview","v6SharedInventoryStep","novelV6SharedVisibilityLane_","novelV6SharedVisibilityReview","novelV6SharedVisibilityProbe","v6VisibleInventoryStep","novelV6SharedPreservationLane_","v6SharedPreservationStep","novelV6SharedPreservationReview","v6SharedPreservationPackageAudit","v6NativeCopyCandidateStep","v6NativeCopyCandidateReceiptPage","createV6NativeCopyCandidateTransport","v6SharedNativeEvidenceStep","createV6SharedEvidenceTransport","v6SharedEvidenceCoveragePage","v6SharedCoverageStep","novelV6SharedCoverageLane_","v6SharedCoverageReport","novelV6SharedCoverageReview","v6ReadingExactHTML","createV6NativeReading","v6NativeReadingEvidenceView","v6SharedNativeReadingPreview","novelV6NativeReadingEdition","novelV6NativeReadingLane_","v6NativeReadingFollowOwners","v6NativeReadingResolve","v6ReadingEntryStep","novelV6ReadingEntryLane_","v6ReadingEntryDocument","novelV6InstallPrivate","novelV6InstallPrivateStep","novelV6BindFreshLegacySnapshot","novelV6InstallFreshMigration","novelV6FreshCapacityPreview","novelV6InstallReviewedPrivateControls","novelV6InstallPreparedPrivateMigration","novelV6PreviewReviewedMirror","v6InstallPlan","novelV6RuntimePause","novelV6ResumePrivateRuntime66","novelV6CutoverPreflight66","novelV6StartPreparedPrivateMigration","v6LegacyAliasGrant","novelV6InstallAcceptance","novelV6PrepareInstallAcceptance","v6SyntheticSetupContext","v6DiscoverPrivateRouteUpdate02","v6AutoRouteCarrier02","v6DiscoveryInstallSeal02","nsGh_","nsSha_","nsGitBytes_"];
 const verified=new Function(code+"\nreturn ["+symbols.map(s=>"typeof "+s).join(",")+"];")();
 if(verified.some(x=>x!=="function"))throw Error("missing runtime symbol");
 // The Docs REST adapter also needs the Docs API enabled in the associated
 // Cloud project. The default project auto-enables it when declared here;
 // the existing explicit Drive scope already authorizes Docs REST.
 const manifest={timeZone:"Asia/Taipei",dependencies:{enabledAdvancedServices:[{userSymbol:"Drive",version:"v3",serviceId:"drive"},{userSymbol:"Docs",version:"v1",serviceId:"docs"}]},exceptionLogging:"STACKDRIVER",runtimeVersion:"V8",oauthScopes:["https://www.googleapis.com/auth/drive","https://www.googleapis.com/auth/script.external_request","https://www.googleapis.com/auth/script.scriptapp","https://www.googleapis.com/auth/script.projects.readonly","https://www.googleapis.com/auth/script.deployments.readonly","https://www.googleapis.com/auth/script.processes","https://www.googleapis.com/auth/userinfo.email"]};
 if(options.ownerExecutable===true)manifest.executionApi={access:"MYSELF"};
 return {code,manifest,moduleHashes:hashes,sha256:digest(code),importJson:{files:[{name:"appsscript",type:"json",source:JSON.stringify(manifest,null,2)},{name:"Code",type:"server_js",source:code}]}};
}
module.exports={MODULES,buildV6};
if(require.main===module){
 const fs=require("node:fs"),path=require("node:path"),crypto=require("node:crypto");
 const out=process.argv[2];if(!out)throw Error("Usage: node tools/novel_sync_v6/build.cjs <new-output-directory>");
 const root=path.resolve(__dirname,".."),data=Object.fromEntries(MODULES.map(p=>[p,fs.readFileSync(path.join(root,p),"utf8")]));
 const r=buildV6(data,s=>crypto.createHash("sha256").update(s).digest("hex"));
 fs.mkdirSync(out,{recursive:true,mode:0o700});
 for(const [n,v] of Object.entries({"Code.gs":r.code,"appsscript.json":JSON.stringify(r.manifest,null,2),"import.json":JSON.stringify(r.importJson),"build-evidence.json":JSON.stringify({sha256:r.sha256,moduleHashes:r.moduleHashes,status:"BUILT_NOT_DEPLOYED"},null,2)}))fs.writeFileSync(path.join(out,n),v,{mode:0o600,flag:"wx"});
 console.log(JSON.stringify({modules:MODULES.length,sha256:r.sha256,status:"BUILT_NOT_DEPLOYED"}));
}
