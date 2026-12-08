# V5 unified private candidate

Source: `8984f7c4e9371ef1bc790ecced620a385bd22e2b`. Overall PARTIAL. Actual full bundle assembled twice in memory using the exact verified private V3 backup (94909 bytes; SHA256 1f661dc3a784b40cc28977ff6a30cc4f3e2727c4b5405e740023fe9aa3a17645) and 38 pinned input modules; resulting 37-module private code 270235 UTF-16 code units / 273280 UTF-8 bytes, SHA256 3c0b6291fceefb54882db4d98a97a0075ba34ae1dfbf20944254783a28693d14. The extra input is the old A transport module needed by the existing base builder, excluded from output. No private generated Code.gs/import JSON persisted or committed; A and old B untouched. Two temporary Git objects contain only already-public code modules, no private identity/config/source. Build deterministic, manifest/import roundtrip, syntax and globals verified. The assembled selftest executes with simulated Utilities, not actual GAS cloud.

## Reproducible offline tests and build
From this fixed development commit, under tools/novel_sync_v5:
```sh
node test_integrated.cjs
node test_unified.cjs
node build_unified.cjs /path/to/verified-V3-Code.gs /path/to/NEW-private-output-directory
```
Builder reuses existing A/B builders, requires exact V3 pin, creates private files with exclusive create, excludes V3 production and A entrypoints/trigger creation. Seed registry SHA256 8d0f6dac39c6fabeec475ee01e635e6813f98c1591c6218862ef684c177028c4. Never upload generated private package to GitHub. The registry contains 21 existing registered projects. Do not install until live validation plan and explicit owner scope are prepared.

## Candidate entrypoints
- novelV5UnifiedSelfTest: disposable in-memory core test, no Drive/Git requests or writes. 23 acceptance checks include both source directions, external Drive folder, new project, existing-folder managed child, PNG-signature binary fixture (not a full renderable image), version difference, lost response/receipt retries, reading index and derived no-echo.
- novelV5BootstrapUnifiedRegistry: only dedicated writer, no A state or triggers, explicitly owner-approved config and exact bundled seed SHA256. Existing valid private registry preserved; empty publication policy.
- novelV5RunUnifiedPrivateStep: private-only round-robin among separately approved configured lanes (Drive/Git inventory, raw, classify/register/archive, reading). Persistent dispatch lease, global cooldown, one existing bounded runner per call, no publication lane or trigger. Per-lane authority remains mandatory. Direct manual runner calls retain individual lock but bypass dispatcher lease; no actual concurrent cloud test.
- Legacy B synthetic publication fixture remains separately callable with original synthetic-only scope; not a production publisher.

## Evidence and limits
198 relevant fixed-source offline checks (38 new, 160 regression); 633 historical cumulative. Integrated and dispatcher/builder checks rerun with real SHA256 (standard vectors); repeat assembled selftest does not inflate count. Initial inconsistent simulated digest fixed. Local DNS blocked direct GitHub, connector used for actual source. No live project creation, raw/derived writes, approval or new trigger; no complete inventory, publication, reading quality or quota acceptance. Next: owner-approved synthetic cloud setup for unified runtime, real forward publication adapter and trusted screen/review, durable audit, stable reading entrypoint/rendering, native/large formats and full source coverage; then build/stage once privately for coordinated live acceptance.
