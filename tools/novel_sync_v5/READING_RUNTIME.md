# V5 private reading layer and existing project folder integration

Candidate source: `ba82aeefe4c774bb28c34d6334957d7466da4247`. No deployment or production mutation.

## Reading editions
`reading.js` produces immutable, standalone private HTML with no scripts or external assets. Source body is escaped, original whitespace, CR/LF, BOM, delimiters and speaker labels are retained, and limited existing lines receive typography annotations. This is a reading derivative, not a rewrite or Canon. Exact UTF-8 roundtrip required, source <=1 MiB, output <=4 MiB. Unsupported encoding is explicitly held; binary/native representations remain pending. Browser rendering and Drive preview are not yet verified.

Project index groups archived original versions by worldline and type; links originals and available editions, distinguishes most recently verified from historical/review and marks source-layer hints. It does not cover unarchived sources or establish current live validity. Max 5000 entries per project. Index and editions use durable raw writer, exact output readback, separate DERIVED_ONLY receipt and private latest-index pointer. Old versions remain immutable; no stable reader-facing alias yet. Derived outputs cannot be promoted by a replica receipt. Exact copies are no-echo; edited outputs remain review items. Existing publication bridge accepts the derived guard when trusted callback is supplied; production forward runner still missing.

## Runtime
`novelV5RunPrivateReadingIsolated(projectId?)` candidate requires separately approved PRIVATE_READING_ONLY config, matching archive root/control/writer, and verified private project manifest. With no projectId it rotates configured project IDs or explicitly approved autoApprovedArchiveProjects. One edition or index per invocation. Managed V5_閱讀衍生 child under verified archive folder. No trigger, no actual config. Full manifest/checkpoint loads and quota require live measurement.

## Existing project folder integration
Optional archive config existingFolders contains unique projectId/folderId/ownerApproved mappings. Verified owner-only folder ancestry to My Drive, no control/root aliases, no name guessing, no retagging or editing original folder. Creates managed V5_來源原件_<id> child under verified existing folder. Existing archive parent intent and manifest target fence prevent switching destination silently, including after interrupted create. Legacy manifest with conflicting folders held. No migration or real existing folder adoption performed.

## Evidence
112 fixed-source offline tests: reading24, archive32, provenance34, raw intent22; 35 new, 77 regression, 595 historical cumulative. Three real Git text fixtures (conversation, setting, planning) verified by Git SHA1, SHA256 and length, then HTML source-body extraction/decoding gives identical original text and SHA256. This is actual source replay, not browser DOM or visual rendering, no cloud writes. See acceptance_reading_runtime.json. Remaining: representative actual renders, native/attachment/long document formats, stable human entrypoint, true cloud integration, forward adapter, periodic audit, complete bundle and all-library acceptance. Old A/V3/B installation package unchanged.
