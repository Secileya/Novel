# Novel Sync V6 第64批｜同步效率、跨lane限流與清冊續跑

固定源碼 d5e45ad1209ca1284ae7385dbc53a4c0a6a3617f；建置 6353a0cad6318f03097167177a7e892d92e0867a；合併 SHA256 50176616fd6646759e4c58405f885e4f313d0f0956173f252495e730dd64ecdc；45模組、1917/1917 離線/mock。提交後四個變動模組逐字讀回，其餘41沿63批，manifest不變。V3正式，V6 PARTIAL，未部署，NT$0新增費用。

## 最終私人安裝流程的變更

沿既有 prepared private migration；不要求手填新配置。新config inventoryBatchSize=4，每次最多四個user清冊步驟，在同一已核驗store session內逐步commit，保留原readback/cursor/epoch。初始化、list、replay、idle observation均算step，不等同四份檔或四個provider頁。達LIVE完整、無變更、RESCAN_REQUIRED、配置/route active pointer變化或budget停止即結束，下一輪從已提交cursor續跑，不回滾已成功保全的舊rows。健康摘要只有歷史已settled步數，不是全庫驗收。

觀察到provider quota/rate response才跨lane持久化logical cooldown（Drive/Blob合併GOOGLE，Fetch合併FETCH）；429、原403條件及含Retry-After的503。已知deadline不被短值覆蓋；scheduler跳過確定依賴冷卻服務的lane；fetch冷卻時可繼續metadata-only工作。各lane原budget、退避、readback reserve均保留。此係安全保守的logical限流，不是Google/GitHub官方quota；Fetch合併兩供應商可能延後部分本可執行工作，manual isolated入口仍有原獨立budget。

同一invocation、相同封存binding下，已驗證控制檔bytes只在live SHA256與version/name一致時重用，仍做owner-only ACL、位置、版本及checksum前後檢查；缺checksum完整讀取，不跨invocation信任cache。閱讀目錄自動RAW尊重精確DRIVE override，拒自動連結已被精確拒絕來源。

## 測試與剩餘限制

21項新增runtime效率測試及1項閱讀授權測試；實際store/ledger mock在第一個list頁後defer，再次啟動從p2讀到deep並replay新增root，確認不漏項；cache checksum變動/ACL撤銷/缺SHA均測試。原有1895全部通過。這些不等同provider真實效能，不宣稱四倍或實際API配額。完整capacity gate、shared GLOBAL gate、22/157及正式切換仍未結案。詳 acceptance_64_runtime_efficiency.json。
