# Novel Sync V6｜唯一現行工程接手入口
更新：2026-12-14。工程文件，非小說 Canon。
  
## 先讀，不依賴聊天記憶
儲存庫 Secileya/Novel，工作分支 **development/novel-sync-v6**。不得從 main 舊文件猜測 V6 進度。先讀本文件，再讀同目錄 [release_blockers_20261213.json](release_blockers_20261213.json) 的 handoff、executionMode、issues、deliveryConstraints、integration；根目錄 AGENTS.md 的所有硬閘門仍有效。後續以最新台帳實證及原始碼為準；本入口不複製會迅速過期的計數。若對話重啟，從 handoff.activeStep / executionMode.next 接續，不需要作者重講需求。

## 不得走回原本的無限施工模式
- 目標是交付全庫雙向自動同步、正確歸檔與 AI 可讀性，不是測試數字、人工補檔或重寫 V7。
- B01～B12 全部仍未正式結案；B04/B11 的可離線部分已推進；目前進入 S3 全12項總檢。不得把其他十項默認完成。所有 closeWhen、既有功能、模組、資料、測試、歷史及授權邊界保留。
- 不重做已驗證的工作；只在來源變更、依賴變更、明確可重現缺陷或最後整合驗收時重驗。不得追逐無關優化、每輪重新規劃、用人工逐個下載替代既有批次程式。
- 所有實際完成與未完成證據寫回台帳；若新增問題，說明哪個既有需求被阻塞、重現步驟與修復證據，不能只增加抽象待辦。
- 不改 main、V3、小說原件或權限，除非已有該具體操作授權；不強推、不刪歷史、不擅自將私人候選公開。阻塞若屬權限，記錄並完成獨立可做工作；不讓作者反覆重裝或反覆輸入繼續來等待同一權限。
  
## 有限順序與退出條件
1. **S1 B04（離線及 pinned main 通過）**：CI 49260910418 兩 job 成功；真實生成器在隔離 Git remote 遇並行更新後第二次成功，最新 pinned main 的29卷、導航、253索引及舊五冊完整核驗。main 由既有工作流程恢復，候選重試發布器未合併，已由 main 建立僅三檔的獨立 PR #29，未合併；具體發布授權及 Drive 同代讀回仍待辦。不可宣稱 B04 正式結案。
2. **S2 B11（現有權限可做的批次準備完成）**：固定 5503 路徑增量清冊及 owner-only consolidated/delta 證據已寫入台帳。實際 byte audit 批次在354工作模擬中將474訪問降為354且不重讀；仍有354 mapped raw 待實際讀回、47活躍缺口、其他分類及位置要求。後續以核定 GAS 批次完成雲端部分，不重新人工掃全庫、不把 legacy 證據當 V6 授權。
3. **S3 全12項交付前總檢（目前）**：已讀全部48個原始碼模組，結構/入口/角色盤點見 [MODULE_MAP_CURRENT.md](MODULE_MAP_CURRENT.md)。此非完整語義驗收。下一動作：核對 install/runtime/scope/discovery/format/forward_git/placement 真實接線及狀態格式；依實際 scheduler 診斷修正 cadence/每日邏輯預算分配，保留所有 lane 及背景追趕；30 不是正常完成 tick 的上限；再驗通知、閱讀、版本、同專案更新/回滾。只修具體缺陷，完成全部矩陣離線條件後才固定安裝包。最新完整 CI 2340/2340 通過，不等於可發布。
4. **S4 最終部署、修復、驗收及切換（同一階段）**：保留 V3；同一隔離 V6 專案中實測，不把每次修復當新安裝。Apps Script API/clasp 更新管道目前尚未完成授權與實作驗證；不可冒稱已可遠端更新。所有十二項與 AGENTS.md 真實雲端硬閘門通過後才允許切換。停止無目的開發，回到小說研究用途。

## 2026-12-14｜正式 main 可見性（不得遺漏）

main 的唯一 CURRENT 已補更新並讀回。比較本輪起始固定樹：開發分支 ahead 790 / behind 603，311個工程檔只在開發分支（包含131個V6檔）；不可把開發提交或CI當作main已發布。B04三檔修復已獨立建立[PR #29](https://github.com/Secileya/Novel/pull/29)，尚未合併。V6未部署；不可全分支盲併。每輪必須同時更新並讀回 main 的 tools/novel_sync_v5/CURRENT.md，明列 main發布、開發候選、PR待合併、GAS部署四種狀態；保留既有歷史及作者資料。

S3實際13-lane排程容量診斷 CI 49266918346 兩job成功、2340項原回歸通過；新診斷5情境都不達延遲目標。零模擬服務耗時已有65分鐘raw/reading間隔；backlog75分鐘。30秒每lane模擬只完成100 tick、阻擋188 tick。120秒是預留，完成後結算實際耗時+5秒且至少10秒；不是每天最多30次完成tick。保留預算與防護，設計改善前不得提高假定配額或犧牲背景審計；未實測真實雲端延遲。

## 2026-12-14｜最新 S3 實證與正式發布硬閘門

CI 49271799650 兩 job 成功，48 模組、2350項原始回歸、22項包寫入及13項升級mock；候選 source 9d1e68f74ded73f4b72df3bb72926c222626e364，Code.gs SHA256 95b0e0b46dc3774d6d41b1e03e06083b71f0e780175732014807efdd5d174a13，8檔 artifact 16742093486。候選包非安裝授權，歷史45模組包不覆寫。

- B07/B08：已修正每日1h邏輯預算集中消耗，保留 crash reservation、provider budgets 與所有13 lane；0/2s mock 原件30、閱讀60分鐘，10/30/75s仍不達標。30s raw 990→90、reading 965→175；背景核驗 cheap-run 22→8次/日，明列此取捨及真實catch-up待驗，不把排程間隔當實際同步速度。
- B01/B02/B10：已修正 prepared discovery 啟用 scoped source writer 時整體 config 被拒及獨立原稿/衍生閱讀 pilot 互斥，兩種啟用順序及獨立停用均通過。auto02_ discovery 仍是私人，既有公開範圍未擴大；後續核對明確另行核定新路由的 Git 入庫方式，不能隱含授權。
- B12：`verify_candidate.cjs --package` 使用當前48模組、完整回歸及既有防覆寫 writer；`upgrade_isolated.cjs` 同一專案的備份／讀回／更新／回退工具已實作並 mock 驗證，沒有真實 API 授權或呼叫。使用 [UPGRADE_ISOLATED.md](UPGRADE_ISOLATED.md)，作者獨佔停機窗口仍必須；不要求反覆新建或清空 checkpoint。
- main 永久入口 SYNC_CURRENT.md 已加入真正源碼發布硬閘門，提交 6857fb8b。以 `audit_main_publication.cjs <pinned-main-checkout> --require-main` 在最終發布後驗收；本輪實際 CI 比對74必需檔，0 exact、72缺、2差異，另243歷史／工程文件需明確保留或發布分類，不刪除。PR #29 仍開啟未合併；絕不以 PR、artifact 或 CURRENT 更新冒稱 main 已有 V6 程式。
- S3 剩餘：核定新路由後的安全 Git 入庫方式、其他格式／狀態／通知接線與重負載追趕；全12項矩陣仍有效。完成後受控發布實際 main，使用既有同一隔離 V6 原地升級工具及 S4 真實驗收。沒有實際權限即明列阻塞，不自行寫公開資料或啟用正式服務。

## 每輪交接
先讀台帳最新 commit，執行 activeStep 真正下一動作，回寫已完成證據、未完成原因、下一動作與必要來源 SHA。未達退出條件不得自稱完成；若確實受外部授權阻塞可記錄後做其他獨立工作。沒有授權不得部署。不得以本文件代替閱讀原始碼。不要承諾完工時間或零缺陷。

## 2026-12-14｜S3 新發現路由的後續核准入庫
- 已實際修復 `auto02_` 原本永久被 scoped writer 排除的問題（source `03b7d38b08e944a67b6c034d93067f57853faed1`）。仍預設私人；只有獨立封存 owner scope 新增 `discoveryReview: {ownerApproved:true,destination,anchor}`，完整路由身分、目的位置及實際祖先鏈吻合，並通過原有全域盤點、拒絕規則、來源版本、收據、精確文字/二進位審查及CAS，才能進入公開原稿 writer。原私有保全路徑、歷史及非Canon層級不變；碰撞私人保全不轉公開。
- 固定 commit 讀回實際六模組，執行 publication 17、binary 14、scope 28，共59項焦點檢查，含6新增。初次新fixture非空共享roster缺少既有private projection標記，修正fixture後通過，未降低安全閘門。CI 49279919754（兩job 151619763059、151619763490）目前執行中，不視為通過；原最新2350回歸與安裝包仍是上一版本證據。
- 未建立真實核准政策、未公開作者內容、未部署、未修改V3或正式main程式。下一步讀回整合CI，補實際原生文件完整新路徑、B03格式、B06通知、狀態及重負載總檢。全部B01–B12仍OPEN，S3未結束。
