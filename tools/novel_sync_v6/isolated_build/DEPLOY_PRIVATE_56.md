# Novel Sync V6 第56批｜私人隔離試運行交付

狀態：PARTIAL。V3保持正式運作。這份候選只授權私人副本、私人保全及診斷，不能用來取代V3或啟用公開寫入。

## 1. 固定版本及驗證

- 建置 commit：cb3c1e9aa3936be2e053c26827caa5fb6f37ac5f
- 源碼 commit：74329820b757990a24a8d24672fe5393629c97fd
- 將同一建置的 Code1.gs、Code2.gs、Code3.gs 與 appsscript.json 作為一組；不可混用歷史分檔。
- 標準合併 Code.gs SHA256：fc242310e7fef1b8ff5a49e10b4cfa1817aba615e6a8ec20cdb58a403df2dae1
- 1771項離線/mock全部通過（保留第55批全部測試，新增9項根層閱讀與有效控制防回流測試），6個真實Git文字樣本逐字核對通過。未在作者Apps Script實際運行。
- 若本機有完整開發分支與 Node，可執行 `node tools/novel_sync_v6/verify_isolated.cjs fc242310e7fef1b8ff5a49e10b4cfa1817aba615e6a8ec20cdb58a403df2dae1`；此命令不部署。

## 2. 只能建立獨立 Apps Script 專案

在作者自己的 Google 帳戶建立全新的獨立 Apps Script 專案。保持正式V3原專案、觸發器、GitHub原稿和既有Drive檔案完全不變。將上述三份 .gs 內容貼入對應的三個腳本檔，並使用同組 manifest；啟用 manifest 顯示及 Advanced Drive v3。若自訂 Google Cloud 專案未啟用 Drive API，先核實免費配額與授權。不要把V6裝進既有V3專案。

在新專案的 Script Properties 設定 NOVEL_V6_GITHUB_TOKEN，使用僅能讀取 Secileya/Novel 內容的最小權限憑證；不把token貼入原始碼、GitHub、聊天或執行日誌。本候選不需要公開Git寫入權限。原有私人固定快照、配置carrier與來源文件需保持原位置及owner-only權限；勿建立猜測的替代品。

## 3. 私人啟動

在新專案執行 `novelV6StartPreparedPrivateMigration()`。首次依Google流程授權 Drive、外部請求及自身排程；確認專案獨立。此入口是可續跑、有界階段，不承諾一次執行完成所有資料夾與封存。

- INSTALL／FRESH／PRIVATE_CONTROLS／FIXED_ARCHIVE 等 PROGRESS 或 READY_DISABLED：查看回傳狀態，若為正常進度可再次執行同一入口；勿改私有seal、ID或checkpoint。
- REVIEW／CAPACITY_UNKNOWN／CAPACITY_REVIEW／DEFERRED：停止人工強行重試，保存狀態及不含秘密的錯誤代碼，查明容量、授權、來源變動或provider cooldown。額外保全128MiB是保守安全餘量，非容量上限保證。
- PRIVATE_MIGRATION_SCHEDULED：只代表私人運行排程已準備好。執行 `novelV6RuntimeHealth()` 查看健康與是否只有自身單一觸發器。不得視為資料已搬完。

## 4. 驗收

本版保留 REVERSE_MATCH 私人自動辨識通道，僅涵蓋已核驗的芙蘭妮雅重啟專案根目錄和正文子目錄中的native Docs；`novelV6ReverseMatchStatus54()` 回報歷史進度。精確匹配只提出既存Git封存候選，重複或未命中保留待核，不自動發布或修改原稿。九份歷史實際樣本的比對通過，不表示新lane已在作者環境執行。

`novelV6PreviewReviewedMirror()` 可查看受審範圍與當時容量預檢； `novelV6ReleaseCheckStep51()` 逐步核算當前私人snapshot； `novelV6ReleaseStatus51()` 讀取歷史摘要。不要在頻繁主分支改動下將過期snapshot當作現況。GOAL／QUALITY 必須分別驗證；靜態逐字一致不代表瀏覽器實際閱讀體驗、native bundle、全Drive/共享範圍、雙向衝突及正式切換已通過。

## 5. 安全停止

如需停止試運行，執行 `novelV6RuntimePause()`，先停用V6寫入與排程；如回傳 PAUSED_DRAINING，等待實際正在執行的 lease 結束，再次呼叫同一停止入口。PAUSED_INTERRUPTED_LEASE_REVIEW 保留中斷紀錄供檢查。此操作只移除自身 novelV6RuntimeTick 觸發器，不刪除資料或回寫舊稿、不修改V3，也不自動重新啟動。正式V3從未停用，因此隔離試運行無須做V3資料回退。

## 6. 明確未完成的正式切換

157份舊反向候選目前缺逐項正式state來源；22份待映射的Git路徑版本已查、Drive對應仍待核。真實全庫差分、完整原生與共享來源、非文字格式與瀏覽器驗收、隔離真實雙向衝突、正式切換/回退尚未通過。現行程式 release gate 永遠不授權正式切換；這是有意的安全限制，並非已完整交付雙向同步。不要停用V3或開 publicWritesEnabled，也不要以自行修改property繞過閘門。完成上述雲端證據與尚缺的正式切換實作後，才可另行發布正式版本。
