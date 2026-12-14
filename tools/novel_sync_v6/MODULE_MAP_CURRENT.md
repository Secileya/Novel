# V6 實際模組結構盤點（S3 入口）

固定原始碼提交：`db7c43d952dc63686aaf26bdcf986bc6a367cadd`。建置定義 `build.cjs`（blob 254114d12ca3）。逐份取得全部 48 個實際模組，核對結構、主要入口及用途。下表 blob 為該提交的前綴。**此為首輪結構盤點，不是完整語義審查、相容性或雲端驗收證明。** V5 欄指 V6 建置重用的 V5 原始碼，並未修改正式 V3。B01–B12 均尚未正式結案。

| 建置來源 | 模組 | blob 前綴 | 主要入口 | 用途 | 對應 |
|---|---|---|---|---|---|
| V5 | isolation_budget.js | 778e1959d7a3 | NovelV5Budget / novelV5Call_ | 邏輯請求預算、冷卻及診斷 | B07/08 |
| V5 | checkpoint_store.js | 720d5416db0a | NovelV5Store | 不可變分片、CAS、單寫入者鎖 | B09/11/12 |
| V5 | drive_inventory.js | 098747f9decc | Drive v3 adapter | 來源中繼資料盤點、共享磁碟範圍 | B02/11 |
| V5 | ledger_core.js | 19b9fb8a5dae | ledger transitions | 盤點、變更重播及覆蓋判定 | B09/11 |
| V5 | rule_upgrade_core.js | 9360206b7d4e | createRuleCore / buildV6ClaimIndex | 路由及碰撞判斷 | B01/02 |
| V5 | rule_inventory_report.js | 3c9e5316630f | createRuleInventory | 盤點診斷及報告 | B11 |
| V5 | rule_report_parts.js | a066dc30835d | report partitions | 不可變報告分段 | B11 |
| V5 | apps_script_private_store.gs | 1027890e9b48 | novelV5PrivateIO_ | 私人 Drive 持久化及寫入者綁定 | B09/11 |
| V5 | apps_script_inventory.gs | 197b478ae5a0 | novelV5RunInventoryIsolated | 隔離盤點入口 | B02/11 |
| V5 | apps_script_rule_inventory.gs | 56f154f2a096 | novelV6ReadClaimSnapshotUnderLock_ | 鎖內快照、artifact view、freshness | B02/11 |
| V5 | apps_script_rule_routes.gs | db9147c1de86 | novelV6ReadRouteTable_ / novelV6ReadScopePolicy_ | 路由及授權讀取；建置裁除舊前綴 | B02/09 |
| V5 | scope_authority.js | 12d465178c97 | createV6ScopeAuthority / createV6PublicationControl | 精確授權、公私分離、二進位審查 | B02/09 |
| V5 | forward_git.js | 6b21fce694a8 | createV6GitWriter / createV6GitPlacementIO | Git 建立、更新 CAS、衝突與授權 | B02/09 |
| V6 | format_policy.js | 4edef2355ab0 | createV6FormatPolicy | 原始與原生格式 representations | B03 |
| V6 | private_transfer.js | ee5bb08c68bb | createV6PrivateTransfer / v6RawRangeStep05 | 逐 representation/range 持久化 | B03/05/09 |
| V6 | transfer_journal.js | f483ee893128 | buildV6TransferJournal | 私人／共享傳輸收據 | B09 |
| V6 | apps_script_private_transfer.gs | cec69787ed7c | createV6GasPrivateIO | 實際傳輸與範圍 adapter | B03/05 |
| V6 | placement.js | 945df3d580a7 | createV6Placement / gitToDrive / driveToGit | 意圖、衝突、歷史、baseline、正確位置 | B02/09 |
| V6 | placement_journal.js | a9e545292c0c | buildV6PlacementJournal | intent/dispatch/path history | B09 |
| V6 | pinned_git.js | 1ad90c5cbf32 | createV6PinnedGit | 固定版本 Git 位元組及中繼資料 | B05/08 |
| V6 | apps_script_mirror_placement.gs | d5bac5f5231f | createV6DrivePlacementIO / novelV6ImportLegacyBatch_ | Drive 路徑祖先、legacy history | B02/09/11 |
| V6 | pipeline.js | ac305f1c0011 | createV6Pipeline / evaluateV6NativeEvidence | 傳輸→位置→原生證據串接 | B02/03 |
| V6 | native_preservation.gs | 094f89237a2a | createV6NativePreservation | 原生複本、多分頁結構保全 | B03/11 |
| V6 | native_evidence.gs | 7f7782a96574 | v6NativeEvidencePlan | 圖像／版本證據；非完整歷史承諾 | B03/11 |
| V6 | office_audit.gs | 98cb30a4a074 | auditV6BinaryPackage | ZIP、DEFLATE、圖像簽章診斷 | B03/05 |
| V6 | reading.js | b3c6d1b55986 | createV6Reading / createV6GithubReadingPublisher / v6ReadingPagePlan10 | 分頁、HTML、索引、來源 profile | B10 |
| V6 | reading_store.gs | bb8c1c60fde1 | createV6ReadingStore / buildV6ReadingJournal | 不可變閱讀頁及索引位置 | B10 |
| V6 | library_audit.gs | be44c4afe49a | createV6LibraryAudit / novelV6LibraryAuditLane_ | 分頁全庫中繼資料、單核定專案反向比對 | B11 |
| V6 | byte_audit.gs | 3a9fbf4f9c31 | v6ByteAuditCandidates / v6RunByteAuditBatch | 核定工作、逐位元組核驗及 journal | B11/08 |
| V6 | runtime.gs | e65a67900e6d | createV6Runtime / novelV6RuntimeTick | 排程、lease、work index、lane、pause/resume | B01/02/07/08/12 |
| V6 | legacy_review.gs | cfbf6331675d | v6LegacyReviewPlan / verifyV6LegacyReview | 舊版位置審查及候選 | B11 |
| V6 | legacy_repair.gs | 60e5cd2fc358 | runV6LegacyRepair | 核定精確私人替代位置，僅建立 | B09/11 |
| V6 | representation_audit.gs | f14c33b1494d | v6RepresentationEvidence | V3 包裝與原生匯出差異 | B03/11 |
| V6 | fresh_index.gs | 14f4c32d37ab | v6FreshJobWitness / buildV6FreshCoverage | 現況 witness、歷史證據及覆蓋分母 | B11 |
| V6 | fresh_catalog.gs | a0d6976beed8 | buildV6FreshCatalog | 固定版本候選重用 | B08/11 |
| V6 | delta_catalog.gs | d0a5dc7b1c0e | createV6DeltaRouteMemo / buildV6DeltaRouteStore | 增量候選與碰撞圖重建 | B08/11 |
| V6 | delta_git_tree.gs | e3c50c3e5db1 | v6ResolveDeltaGitTree | 不可變 tree/subtree 重用 | B08/11 |
| V6 | shared_inventory.gs | 0b3c14b24669 | v6SharedInventoryStep | 獨立共享磁碟盤點 | B02/11 |
| V6 | shared_visibility.gs | 9cdcb2ff4757 | v6VisibleInventoryStep | 可見來源盤點與 metadata join | B02/11 |
| V6 | shared_preservation.gs | b9785ac94d6c | v6SharedPreservationStep | 明確核定的共享來源私人複本 | B03/11 |
| V6 | shared_native_candidate.gs | 7831c251f4c2 | v6NativeCopyCandidateStep | 原生複本候選及 transport；需核對接線 | B03/11 |
| V6 | shared_native_evidence.gs | 519a4aa82434 | v6SharedNativeEvidenceStep | 共享原生資料圖像／版本證據 | B03/11 |
| V6 | shared_evidence_coverage.gs | 27f413f49b74 | v6SharedCoverageStep / v6SharedCoverageReport | 固定版本保全讀回 | B11 |
| V6 | native_reading.gs | aab173cc266a | createV6NativeReading / v6RunRouteNativeReading61 | 原生結構閱讀及入口 | B10 |
| V6 | install.gs | e5b2e5033253 | novelV6InstallPreparedPrivateMigration / novelV6StartPreparedPrivateMigration | 分段 bootstrap、核定 carrier、容量、啟動 | B01/02/07/12 |
| V6 | drive_route_discovery.gs | c3a92ff45053 | v6DiscoverPrivateRouteUpdate02 / novelV6ProvisionDiscovery02 | 明確政策、完整盤點、封存更新 | B01/02 |
| V6 | notice.gs | aac86ec28cee | v6NoticeUpdate06 / novelV6RuntimeNotices06 | 私人持久通知收件匣 | B06 |
| V6 | family_generation.gs | 4191c514e22e | v6FamilyPlan04 / novelV6FamilyGenerationLane04_ | 同代家庭產物核驗與位置 | B04 |

## 實際接線及必查依賴
- 建置：48 模組組合成 Code.gs 與 manifest；Apps Script V8、Advanced Drive v3；drive/external_request/scriptapp scopes。無 script.projects；同專案自動升級仍無實際授權與驗證。
- 核心：inventory → ledger/checkpoint → route/claim/scope → pipeline/transfer → placement/journal → audit/reading。讀取快照與授權綁定皆不可由歷史候選直接替代。
- Git 反向：forward_git 的 updateOnly 及 placement 的 managed baseline 更新確實存在，要求舊 blob/head/CAS；私有起動配置的 publicWritesEnabled 與 git.enabled 為 false，公開寫入須另有核定。不可把測試成功當成正式雙向已開通。
- Runtime 支援 18 lane，包含 INVENTORY、LEGACY、DRIVE、MIRROR、GITHUB_READING、NATIVE、NATIVE_READING、ROUTE_NATIVE_READING、READING_ENTRY、AUDIT、BYTE_AUDIT、FRESH_COVERAGE、REVERSE_MATCH、SHARED_INVENTORY、SHARED_VISIBILITY、SHARED_PRESERVATION、SHARED_COVERAGE、FAMILY_GENERATION；核定 private start 的實際 lane 清單較窄，部分依綁定條件啟用，不能把支援清單視為全部啟動。
- 安裝：novelV6StartPreparedPrivateMigration 驗證 discovery binding，匯入歷史、核定 carrier、封存與 acceptance fixture、provision、seal、activate、schedule。完成後再次 start 不應重新做 fresh install。需確認同一專案 Code.gs 更新、checkpoint schema/route/rollback 相容性。
- B07/B08：每日邏輯預算1小時、每tick預留120000ms，完成後結算 max(10000,elapsed+5000)ms；30只是不結算的全額預留上限，並非正常完成tick上限。實際13 lane、5分鐘固定配置的 CI 49266918346 模擬：零耗時65分鐘、backlog75分鐘；30秒耗時只執行100 tick，阻擋188 tick。五個情境均未達延遲門檻。見 audit_scheduler_capacity08.cjs；尚未修改scheduler，未實測provider。
- B11：library/byte audit、fresh index/coverage 已存在；私人 V3 清冊不是 V6 認可工作或完成證據。現有批次 size 4、上限 8，實際新資料要走已核定 scope、位置及逐項讀回。
- B06：notice 為私人持久收件匣，不是 email/webhook；需核對使用者能否實際取得通知。B10：來源完整重組、實際瀏覽器已通過；尚需真實雲端入口與獨立 AI 檢索。
- B04：family_generation 對應 pinned master、分卷、索引的同代核驗及位置；實際本地 Git 並行發布候選已通過；現行 main 在最新 CI 快照由既有流程恢復一致，候選重試發布器沒有寫入 main。

## S3 下一個動作
沿 `release_blockers_20261213.json` 的 12 項矩陣，先用 install/runtime/scope/discovery/format/forward_git/placement 的實際入口核對核定路由、方向與格式的完整接線；接著以實際 scheduler 計算每種 lane 的工作預算及追趕負荷，驗證 B07/08；核對通知、讀取、版本及同專案更新與回滾。只修可定位缺陷，不重做已通過的範圍、不刪功能。結構盤點完成不代表 S3 已通過；S4 仍需實際授權部署及全部必要雲端證據。