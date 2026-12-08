# V5 unified candidate: private staging and manual synthetic acceptance

Fixed source `4165edf0d041ad4f7f021ef7f5486d33d2e68438`. **BUILT_STAGED_PRIVATE_NOT_DEPLOYED / PARTIAL.** The two private installation carriers were actually created in the previously verified owner-only Stingray control folder and independently read back. Private document IDs and account-bearing code are deliberately not stored in public Git. Ask the author to use the private links supplied in the conversation; do not publish the generated package or copy it into an existing production or A/B script.

Code SHA256: `ac9cb7a3e94fcf0bc16f66c5e2ec41ef913c4440fd3e061969ed76549fc00fea` (355816 UTF-16 code units, 359041 UTF-8 bytes, 51 modules). ASCII import JSON SHA256 `07ee6b787307f9241d058f397dc337d25808198cc0a44c22fb3ea0fe299b0b7f`, 369350 characters. Manifest SHA256 `e16f52a0122fa6294c33da04c8007263720a425ad9c9d72be188ba610f026983`. Exact 52 input blobs and V3 backup pin, two deterministic builds, complete selftest 23 with mocked Utilities. 229 related fixed-source offline tests (37 new, 192 regression), 770 historical cumulative. Full cloud acceptance not yet run.

## One-time installation (author, Stingray, separate clean script)
1. Create a **new standalone Apps Script project**, not the installed A, old B or V3 project. Copy all of the private direct Code.gs document into its Code.gs. The JSON carrier is an alternative for a supported import workflow, not a file to paste into Code.gs.
2. Set the manifest (enable Show appsscript.json manifest file in Project Settings if necessary) to:
```json
{
  "timeZone": "Asia/Taipei",
  "dependencies": {
    "enabledAdvancedServices": [
      {
        "userSymbol": "Drive",
        "version": "v3",
        "serviceId": "drive"
      }
    ]
  },
  "exceptionLogging": "STACKDRIVER",
  "runtimeVersion": "V8"
}
```
The Advanced Drive v3 service is required. Do not install triggers or add a GitHub token for this private synthetic test.
3. Save, run `novelV5UnifiedSelfTest`. Expected status SYNTHETIC_CORE_END_TO_END_PASSED, 23 checks; this uses no actual Drive/Git calls.
4. After explicitly approving the synthetic setup, My Drive user-scope metadata scan, and built-in synthetic-only version update, add script property NOVEL_V5_CLOUD_FIXTURE_CONFIG with value:
```json
{"enabled":true,"ownerApproved":true,"metadataScopeApproved":true,"separateWriterConfirmed":true,"mode":"SYNTHETIC_PRIVATE_ONLY","writerId":"YOUR_NEW_SCRIPT_ID","runId":"V5TEST20261209","revision":1,"autoVersionMutationApproved":true}
```
Replace only writerId with this NEW script's ID from Project Settings. This config authorizes metadata inventory and the fixed synthetic sources, not reading or publishing actual novel files. The first 8 roles must be created and reverified before generated fixture policies are enabled. Exact three IDs and known hashes only. Do not copy previous A/B configuration.
5. Run `novelV5RunUnifiedCloudAcceptanceStep` repeatedly, one bounded step per invocation. It creates/rechecks the synthetic roles, catches up Drive inventory, directly selects the three exact fixture IDs for raw and archive and the new text for registry, generates reading editions/indexes, verifies V1, mutates only synthetic new_text with durable intent, and verifies V2. Stop on CLOUD_FLOW_SYNTHETIC_PRIVATE_VERIFIED. Do not treat any earlier PRIVATE_PENDING, archive or reading status as final acceptance. Result remains overall PARTIAL; public forward/reverse and full library gates are independent.
6. If a cooldown is returned, respect retryAt. If REVIEW_REQUIRED persists, preserve the log and investigate; do not reset state, remove locks, or edit scope to force completion. If the response is lost, the controller lease expires and the same task is recovered; the underlying writer/intent still guards writes. No trigger is installed.

## Reading and preservation candidates
`novelV5GetPrivateReadingEntrance` rotates approved archived project IDs under existing private reading/archive policy, checks archive signature, index bytes/ownership/lineage and current pointer, and returns a private index and archive folder URL. This is a stable resolver, not a stable mutable browser link. Index freshness is LAST_VERIFIED_ARCHIVE_ONLY. Edition files themselves require their own audit. `novelV5PreserveEditedDerivative` requires independent NOVEL_V5_EDITED_DERIVATIVE_CONFIG with enabled, ownerApproved, mode PRIVATE_EDITED_DERIVATIVE_ONLY, writerId, controlFolderId, exact objectId/projectId, revision, bounded maxBytes <=4MiB. It checks original DERIVED_ONLY provenance, current owner-only metadata/hash/version and actual bytes, creates a separate immutable private copy with review receipt; never changes original derivative/source/Canon. Normal source lane holds KNOWN_DERIVED_REVIEW. No automatic blanket salvage or cloud execution yet.

## Scope and quota
Fixture metadata pageSize 500, optional config 1-1000, default 100; official provider limit: https://developers.google.com/workspace/drive/api/reference/rest/v3/files/list and https://developers.google.com/workspace/drive/api/reference/rest/v3/changes/list . Controller deliberately runs one bounded existing runner per invocation, no trigger, independent lease and writer locks. Direct calls bypass controller lease; no real concurrent cloud test. Actual Apps Script provider quota, setup, V1/V2 outcome, stable browser reader, native/large representations, synthetic Git forward/reverse GAS and full-library verification remain open. No changes to installed A, existing B, V3 or Canon.
