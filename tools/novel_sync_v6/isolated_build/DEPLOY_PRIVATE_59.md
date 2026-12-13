# Novel Sync V6 第59批｜私人隔離與核定文字／非文字發布候選

狀態：PARTIAL。V3保持正式運作。預設只執行私人副本、私人保全及診斷；另有尚未真實驗收的作者明確核定發布試運行入口。不能取代V3，不自動開啟公開寫入。

## 1. 固定版本及驗證

- 建置 commit：c2382d8f3f57a3e9f8f4aab02b916dc764229de5
- 源碼 commit：ec7598296c14b1d27cdd64614cefd6d77a3fdd61
- 將同一建置的 Code1.gs、Code2.gs、Code3.gs 與 appsscript.json 作為一組；不可混用歷史分檔。
- 標準合併 Code.gs SHA256：13422b102508e8a0331c30ae7725c2a83fbd09c1aa08e19a1d6886e685bae80a
- 1823項離線/mock全部通過（保留第58批全部測試，新增14項精確核定非文字發布回歸），6個真實Git文字樣本逐字核對通過。未在作者Apps Script實際運行。
- 若本機有完整開發分支與 Node，可執行 `node tools/novel_sync_v6/verify_isolated.cjs 13422b102508e8a0331c30ae7725c2a83fbd09c1aa08e19a1d6886e685bae80a`；此命令不部署。

## 2. 只能建立獨立 Apps Script 專案

在作者自己的 Google 帳戶建立全新的獨立 Apps Script 專案。保持正式V3原專案、觸發器、GitHub原稿和既有Drive檔案完全不變。將上述三份 .gs 內容貼入對應的三個腳本檔，並使用同組 manifest；啟用 manifest 顯示及 Advanced Drive v3。若自訂 Google Cloud 專案未啟用 Drive API，先核實免費配額與授權。不要把V6裝進既有V3專案。

在新專案的 Script Properties 設定 NOVEL_V6_GITHUB_TOKEN，使用僅能讀取 Secileya/Novel 內容的最小權限憑證；不把token貼入原始碼、GitHub、聊天或執行日誌。私人模式不需要公開Git寫入權限。只有日後作者明確核定發布試運行時才使用獨立最小內容寫入權限的token。原有私人固定快照、配置carrier與來源文件需保持原位置及owner-only權限；勿建立猜測的替代品。

## 3. 私人啟動

在新專案執行 `novelV6StartPreparedPrivateMigration()`。首次依Google流程授權 Drive、外部請求及自身排程；確認專案獨立。此入口是可續跑、有界階段，不承諾一次執行完成所有資料夾與封存。

- INSTALL／FRESH／PRIVATE_CONTROLS／FIXED_ARCHIVE 等 PROGRESS 或 READY_DISABLED：查看回傳狀態，若為正常進度可再次執行同一入口；勿改私有seal、ID或checkpoint。
- REVIEW／CAPACITY_UNKNOWN／CAPACITY_REVIEW／DEFERRED：停止人工強行重試，保存狀態及不含秘密的錯誤代碼，查明容量、授權、來源變動或provider cooldown。額外保全128MiB是保守安全餘量，非容量上限保證。
- PRIVATE_MIGRATION_SCHEDULED：只代表私人運行排程已準備好。執行 `novelV6RuntimeHealth()` 查看健康與是否只有自身單一觸發器。不得視為資料已搬完。

## 4. 後續私人路由更新（AI維護，不重新安裝）

本入口不是作者需要手動填寫的工作。V6私人試運行已安裝並有有效route/jobs控制後，對話AI可在既有owner-only active控制資料夾（首次安裝的NOVEL_V6_PRIVATE_CONTROLS_R2）提供或更新唯一固定檔名 `NOVEL_V6_PRIVATE_ROUTE_UPDATE.json`，MIME application/json、最多65536 bytes。不得公開或放入小說庫。核定來源後使用以下結構，所有ID及雜湊從實際私有文件/Drive來源核對，不使用示例猜值：

```json
{
  "schema": 1,
  "ownerApproved": true,
  "expectedRouteRevision": 2,
  "expectedRouteDigest": "<目前有效route JSON原始UTF8的SHA256>",
  "expectedJobsDigest": "<目前有效jobs JSON原始UTF8的SHA256>",
  "additions": [
    {
      "key": "new-project-chapters",
      "kind": "folder",
      "sourceId": "<核定資料夾ID>",
      "parentId": "<實際父目錄ID>",
      "sourceName": "<核定資料夾實際名稱>",
      "destination": "小說/作品/01_章節/GEMINI_120章起",
      "layout": "chapter",
      "format": "auto",
      "reviewed": true,
      "projectId": "new-project",
      "lineId": "gemini",
      "edition": "parallel",
      "firstChapter": 120
    }
  ]
}
```

- 只新增經作者既有授權、對話AI已核對的私人路由，不更改現行規則、不新增公開授權；不得將ownerApproved用於無關/未審查資料。精確檔案路由使用kind=file、layout=plain、format=raw或native_text及實際目的檔名。深層目錄保留使用合法plain folder規則及descendants=preserve；chapter layout依既有規則處理直接子檔。
- 同一份request會由INVENTORY輪轉讀取，不需要新增trigger、重新安裝或作者每次執行函式。狀態 PRIVATE_ROUTE_UPDATE_PROGRESS 表示兩份新控制檔仍在準備；APPLIED 表示單一active pointer提交及讀回；ALREADY_APPLIED為同carrier內容重跑；REVIEW表示仍使用原設定。已生效之舊檔不刪除。後續維護更新同一carrier ID；不能在未完成上一請求時改寫它，否則進入review。
- 實際可讀的私有舊/新route/jobs文件都有revision；AI應核對原始SHA及配對，不能將準備中的較高revision當成active。Apps Script健康項 inventory.privateControlRefreshStatus（實際結構health.lanes.INVENTORY）及新章節實際結果用於確認；本版未實測作者雲端，不能宣稱已建立這個carrier。若無法確認active基準，不盲改或新增重複控制檔。
- 允許私人排程及58核定文字試運行中的私人append-only更新、每請求最多20項；重疊祖先/目的地/來源、已有公開placement政策、權限不符或來源消失都不變更原設定。既有路由修改/撤銷及完整閱讀啟用仍未交付；私人route更新不授予任何公開範圍。

## 5. 核定文字／非文字發布候選（尚未真實驗收，非現階段作者操作）

以下是最終部署與隔離驗收的待用說明，不授予公開權限、不要求現在安裝中間版本。

1. 私人試運行已通過實際前置驗證後，對話AI依作者明確同意之公開作品／來源範圍準備現有owner-only `NOVEL_V6_PUBLIC_SCOPE.json` 的新revision。不得用私人route或檔名推定公開許可；不得把任何私人ID或原文發布到GitHub。原scope檔ID保留，使用較高revision，保持Secileya/Novel/main的固定repository/branch。保留已核定規則及deny。只有作者另行批准時，頂層才設定scopedRuntimeApproved=true。
2. allow rule須與現行route key、projectId、lineId、kind、sourceId、parentId、sourceName及descendants完全一致。資料夾的destinationPrefix等於該route目的地；精確文件等於其目的地父層（仍限定該source ID與route的唯一實際路徑）。authorRightsScopeApproved、futureAuthorContentApproved、ownerApproved、publicMetadataApproved、privateDataScopeApproved、automaticTextScreeningApproved皆須真實獨立批准；不由AI猜測。managedUpdateApproved及conflictArchiveApproved需分開核准，缺省不允許。文字自動發布representations限實際批准的RAW/NATIVE_TEXT，MIME限text/plain、text/markdown、text/csv、text/tab-separated-values、application/json的已批准集合；非文字另依下方精確review，maxBytes為經核定上限。保留明確deny。已核定文字會由真正的stage、screening、claim及CAS writer再次驗證；並非光憑規則就寫。
3. 作者完成獨立V6所需的最小GitHub內容寫入權限憑證設定，且明確排除與V3現行工作重疊的試驗範圍後，才執行 `novelV6EnableScopedPublication58()`。SCOPED_PUBLIC_PILOT_ENABLED表示僅提交V6隔離運行配置；至少一個合格文字或精確核定非文字工作來自新鮮清冊，Git讀取成功，尚無真實寫入證據。不具備前置證據、lease或REVIEW時禁止手動改property繞過。
4. scope檔同一ID、較高revision的撤銷/核定變更被既有seal reader檢查，工作scope digest改變會重新評估。route熱更新仍是私人配置；未匹配獨立公開範圍的文字、二進位、圖片及native companion保持私人。不可把這個入口當全格式雙向完成。
5. `novelV6DisableScopedPublication58()`關閉該隔離V6的公開寫入配置，不刪已提交的合法版本、不停V3、不清除lease或更動trigger，恢復私人REVERSE_MATCH lane（如原本有）。若需全停仍使用RuntimePause。REVERSE_MATCH在scoped pilot運行期間暫不排程，但模組和歷史證據保留。

**59批非文字精確核定（AI維護）**：原圖及其他既有route/format規則支援的RAW非文字、native DOCX可使用allow rule的可選exactBinaryReviews清單。以下只示意結構，不是實際核定或有效hash：

```json
{
  "sourceId": "<實際核定來源ID>",
  "sourceVersion": "<實際來源版本>",
  "path": "小說/作品/02_設定/原圖.png",
  "representation": "RAW",
  "mime": "image/png",
  "bytes": "<實際整數位元組數>",
  "sha256": "<實際stage SHA256>",
  "contentReviewed": true,
  "privateDataReviewed": true,
  "thirdPartyRightsReviewed": true,
  "metadataReviewed": true
}
```

實際bytes欄位必須為正整數，其他欄位必須取自真實已讀回來源／stage與作者明確授權。allow rule本身須允許相應representation/MIME及maxBytes，privateDataScopeApproved=true。每rule最多1000項，不可重複source/version/representation/path。圖片、PDF、Office、ZIP等仍受原路由、格式限制、容量與權限控制。任何不同hash、路徑、版本或撤銷均不給公開grant，原件和私人副本保留。非文字不是自動文字screening通過；對話AI須有實際可讀的內容/權利審查依據，尤其DOCX、ZIP可能含隱藏metadata、附件、其他第三方資料。無法查閱則保持私人。合成測試已過，尚未做真實雲端審查、匯出穩定性及提交讀回。無需作者現在操作。

現行程式尚無正式V3→V6切換授權，作者無需現在執行以上任何操作。所有真實發布測試與後續驗收另計。

## 6. 驗收

本版保留 REVERSE_MATCH 私人自動辨識通道，僅涵蓋已核驗的芙蘭妮雅重啟專案根目錄和正文子目錄中的native Docs；`novelV6ReverseMatchStatus54()` 回報歷史進度。精確匹配只提出既存Git封存候選，重複或未命中保留待核，不自動發布或修改原稿。九份歷史實際樣本的比對通過，不表示新lane已在作者環境執行。

`novelV6PreviewReviewedMirror()` 可查看受審範圍與當時容量預檢； `novelV6ReleaseCheckStep51()` 逐步核算當前私人snapshot； `novelV6ReleaseStatus51()` 讀取歷史摘要。不要在頻繁主分支改動下將過期snapshot當作現況。GOAL／QUALITY 必須分別驗證；靜態逐字一致不代表瀏覽器實際閱讀體驗、native bundle、全Drive/共享範圍、雙向衝突及正式切換已通過。

## 7. 安全停止

如需停止試運行，執行 `novelV6RuntimePause()`，先停用V6寫入與排程；如回傳 PAUSED_DRAINING，等待實際正在執行的 lease 結束，再次呼叫同一停止入口。PAUSED_INTERRUPTED_LEASE_REVIEW 保留中斷紀錄供檢查。此操作只移除自身 novelV6RuntimeTick 觸發器，不刪除資料或回寫舊稿、不修改V3，也不自動重新啟動。正式V3從未停用，因此隔離試運行無須做V3資料回退。

## 8. 明確未完成的正式切換

157份舊反向候選目前缺逐項正式state來源；22份待映射的Git路徑版本已查、Drive對應仍待核。真實全庫差分、完整原生與共享來源、非文字格式與瀏覽器驗收、隔離真實雙向衝突、正式切換/回退尚未通過。現行程式 release gate 永遠不授權正式切換；這是有意的安全限制，並非已完整交付雙向同步。不要停用V3或開 publicWritesEnabled，也不要以自行修改property繞過閘門。完成上述雲端證據與尚缺的正式切換實作後，才可另行發布正式版本。
