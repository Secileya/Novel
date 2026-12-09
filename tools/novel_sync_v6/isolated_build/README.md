# V6 隔離建置候選｜未部署

源碼固定提交：64ffadddb8c5f1b96a211067a213b795c72c1e95。Code1/2沿用上一輪未改的模組；Code3重新生成runtime。27個明確允許模組；生成分檔僅為可重現的建置產物，不是另一份維護源碼。

| 分檔 | Git blob |
|---|---|
| Code1.gs | 3815612b9b258a5214658a617068d7a4abe17783 |
| Code2.gs | 369ddafd80096b60c06c6ca8909d31a32aed0d2f |
| Code3.gs | 0d3cadce6de33a66351d0c1fb08f8df06466862a |
| appsscript.json | f610f8cb83d35d0b07f314d02e3019483925532b |

三個分檔固定提交讀回、組合載入，219項相關離線測試通過。並非實際Apps Script執行、雲端驗收或完整回歸。不可與舊V3專案或歷史V5直接混用。

## 現有入口

- novelV6RuntimeTick：單次一個公平輪轉lane，INVENTORY、LEGACY、DRIVE、MIRROR、GITHUB_READING。
- novelV6RuntimeHealth：讀取小型健康紀錄及匹配trigger數，記錄未完成/失敗/冷卻/中斷；lastNonReview只是最近非待核狀態，不是全庫驗收。
- novelV6RuntimeInstallSchedule：只在獨立writer明確核定scheduleApproved、intervalMinutes為5、10、15或30及enabled時建立自己的trigger；不刪除或變更V3觸發器。

## 安裝前必要條件（本輪不安裝）

1. 專屬隔離Apps Script專案、全新私有控制及儲存資料夾、核對root/writer/物件ID、Advanced Drive v3、必要API/OAuth；不得混用正式V3狀態。
2. 私有Script Properties與owner-only固定控制檔：NOVEL_V6_RUNTIME_CONFIG、NOVEL_RULE_INVENTORY_CONFIG、NOVEL_V6_RUNTIME_JOBS_BINDING、NOVEL_V6_LEGACY_INDEX_BINDING、NOVEL_V6_ROUTE_TABLE_BINDING、NOVEL_V6_SCOPE_POLICY_BINDING、NOVEL_V6_GITHUB_READING_BINDING。需逐項審核並建立對應封印；缺失時應停在待核。NOVEL_V6_GITHUB_TOKEN只在私人環境提供，不能放GitHub。公開寫入另外受publicWritesEnabled及各獨立授權控制，隔離首測應關閉。
3. Runtime config目前採schema欄位revision、writerId、isolated、enabled、initializeHealth、lanes、bindings.transfer/placement/git。jobs binding是固定SHA256及byte count的私人JSON，schema=1、ownerApproved=true、revision、jobs陣列。DRIVE jobs需精確sourceId/sourceParentId/sourceName/privateApproved/representation/privateOnly；MIRROR需path/mime/privateMirrorApproved；GITHUB_READING需sourcePath與獨立閱讀政策。實際來源版本由執行時讀取，不從job的舊版本盲信。
4. 先進行無公開寫入的有限測試，再檢查初始化順序、租約與配額、中斷恢復及真實舊索引採納。固定快照遷移閘門未完成前不可開啟鏡像寫入。

## 限制

75秒合作式預算，每次先預留120秒，正常結束依實際耗時加5秒且至少10秒結算，中斷保留原預留；每日3600秒為本程式保守額度，並非Google官方配額或硬中止保證。catchUpLegacy=true時未完成遷移有3個輪轉slot，預設批次128，普通64；可用明確核定5/10/15/30分鐘間隔。仍需真實配額與吞吐測試。

此候選仍需核對真實GAS配置、各模組初始化/共享鎖與provider交互、來源授權和所有managed artifacts、共享Drive範圍、自動job實際配置、已完成工作與優先級增量索引、真實雙向讀回與錯位修復、原生及附件保存、閱讀分卷及自動索引、實際trigger/配額、全庫差分。Native、private HTML、audit等核心雖已包含或保留在源碼，並未全接入本版五lane。不可視為部署就緒的正式全庫同步器。

本機可從固定源碼提交用 Node.js 執行 `node tools/novel_sync_v6/build.cjs <新輸出目錄>` 生成單檔Code.gs、manifest、import JSON與SHA256證據；本輪因工具限制採三分檔組合實測，未在Node環境真正執行CLI。任何新的源碼修正均需重新建置，不直接修改生成檔。

## 第二十二批：核定範圍自動工作

固定私人 jobs JSON可額外包含 autoDrive 陣列：每條 {routeKey,routeRevision,privateApproved:true,publicPlacementRequested:boolean,representations:[RAW/NATIVE_TEXT/NATIVE_DOCX]}。僅從完整、現行user盤點及空shared roster核驗生成，路由revision改變須重新核定，重查實際source identity/version/ancestors及格式、來源授權、物件血緣；公開仍須獨立publication grant。autoMirror 陣列：每條 {prefix,privateMirrorApproved:true,versionArchiveApproved:boolean,extensions:[...] }，只選固定main完整非截斷Git tree普通blob及明確副檔名，排除衍生閱讀/歷史/敏感名稱，重查live blob及政策，缺資料夾進入現有受控建立流程，每次最多一個。現有精確jobs優先，重複鍵拒絕；游標按穩定鍵輪轉。auto policy本身不是全庫公開授權。自動發現尚無實際雲端驗收、完整初始化、持久增量已完成工作優先級或非遞迴Git tree截斷替代；不能直接宣告全庫完成。另需超長閱讀分卷與自動總目錄、native/audit lane。