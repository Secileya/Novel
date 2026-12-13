# Novel Sync V6｜第67批統一安裝候選包

版本：053509639d169c73dc79eef42a4b02a30106d2cc；45 模組；2024/2024 離線回歸測試；尚未部署。
這是私人遷移候選包，不是已通過真實雲端驗收的正式切換版本。

## 最少操作的安裝方式

1. 準備一個全新的獨立 Google Apps Script 專案（不要修改 V3 專案）。從本目錄取用 Code1.gs、Code2.gs、Code3.gs 與 appsscript.json。三個 .gs 檔分別建立，原樣貼入；刪除新專案內預設的空白 Code.gs 或 myFunction。設定中開啟顯示 appsscript.json 並使用提供的完整 manifest。Drive v3 Advanced Service 依 manifest 啟用。
2. 在專案設定的 Script Properties 設定 NOVEL_V6_GITHUB_TOKEN，私人階段使用有該庫讀取權的最小權限憑證。不要把 token 貼進 .gs、公開 GitHub、聊天或日誌。新專案不得有其他同步器的配置、觸發器或歷史。既有私人審核供應檔必須仍在原定 Drive 專用區並通過內容 pin 核驗；此包不重造、覆寫或公開私人設定。
3. 由擁有者執行 novelV6StartPreparedPrivateMigration()，依 Google 授權介面核准所需權限。同一入口可重複執行，由持久化狀態續接布局、歷史、審核、固定原件、合成驗收及容量檢查；不需逐個執行子函式。不應在回報等待、deferred 或 review 時盲目清除狀態。安裝過程可能分多次執行，直至 PRIVATE_MIGRATION_SCHEDULED；這只代表私人排程已核對，不是全庫完成。
4. 使用 novelV6RuntimeHealth() 查看運行；novelV6ReleaseCheckStep51() 逐步建立目前範圍覆蓋；novelV6CutoverPreflight66() 檢視本地交接阻塞；novelV6RuntimePause() 暫停並排空在途租約。已完成安全暫停的私人配置，明確執行 novelV6ResumePrivateRuntime66() 復跑；不會恢復公開寫入。不要為求快速而直接開啟公開 pilot 或停用 V3。

## 可選：從源碼產生同一套已核驗安裝包

在本 repository 的已固定候選版本（包含 package_release.cjs 與驗收紀錄）執行：

    node tools/novel_sync_v6/package_release.cjs <尚不存在的輸出資料夾>

無額外 npm 套件。工具重建全部45個源碼模組、核對三份生成檔及 manifest、執行完整離線測試，再寫入三份 Apps Script、manifest、Apps Script API import.json、說明與驗收紀錄、SHA256SUMS.txt。工具不建立 Apps Script 專案、不呼叫 API、不索取憑證。import.json 是 Apps Script API 可使用的內容資料，並非 Google Apps Script 網頁的直接匯入按鈕；一般使用者依上面三份程式方式即可。SHA256SUMS.txt 為成功完成且讀回的最後標記；不使用未完成輸出資料夾。

## 尚待真實驗收（不因離線通過而關閉）

- 22份待映射與157份反向待核：逐項真實現況重新觀測、辨識版本、保留或明確處置。
- Drive 與 GitHub 全部已授權範圍的原件 bytes、放置路徑、版本、雙向衝突與故障恢復，按現行證據逐項驗收。
- Google 原生檔案、附件、可取得歷史版本與共享範圍；實際容量、服務限流、使用者可存取性。
- 真實瀏覽器的閱讀版、章節與索引導航，以及來源與衍生內容的呈現品質。
- V3 獨立專案實際寫入器與觸發器、在途執行及回退能力確認；正式切換須獨立明確核准。

V3 保留，V6 私人模式可作為隔離驗收路徑。既有觸發器 API 無法直接讀回實際排程間隔；不可僅靠 trigger 數量證明 V3/V6 交接。任何非私人模式需另行審核。不得自動刪除原件、指定 Canon、擴大公開範圍或把離線成果視為正式同步完成。
