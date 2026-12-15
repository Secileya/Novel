# V6 同一隔離專案原地更新／回退（W4 隔離部署授權後才執行）

目前只是候選工具，不是正式同步啟用許可。W4 隔離部署與 W7 正式同步啟用分離；不要求真實雲端驗收先於隔離部署。作者明確同意 W4 後，先在同一最終使用的私人 V6 專案停用狀態驗收。若已存在 Novel_Sync_V6_PRIVATE 專案，保留 Script Properties、checkpoint、私人資料與歷史，不另建或重跑 fresh installation；若確認沒有 V6 專案，才建立唯一獨立 V6。V3 及其他現行同步器保持至核准切換。

## 操作條件
- 使用當前 main CURRENT 核定的精確候選包（`verify_candidate.cjs --package <new-dir>` 產出，含 SHA256SUMS）。
- Google Apps Script API 已啟用且本機擁有者已有相應 `script.projects` OAuth 授權；工具不開啟 API、不索取/保存憑證、不把 token 寫入 GitHub 或聊天。由擁有者的本機授權環境提供 `GOOGLE_APPS_SCRIPT_ACCESS_TOKEN`。尚未確認實際授權或 API 存取可用。
- 用既有 health / Apps Script 管理介面確認**沒有觸發器、在途執行或其他編輯者**；若隔離專案已有排程，沿現有 pause 流程並核對完成。工具不能從 projects API 讀出 Script Properties 或觸發器，也不能取得跨編輯者鎖。Google projects.updateContent 替換整個文件集合，沒有本工具能使用的 CAS，因此需要獨佔操作窗口。
- 僅接受獨立且名為 Novel_Sync_V6_PRIVATE 的專案，現行三個有固定來源頭的 .gs 與 manifest；未知檔案、非 V6 或 OAuth/manifest 改動一律停。唯一允許的 manifest 差異是新增 executionApi.access=MYSELF（其他欄位、OAuth scopes 完全相同），由同一備份及明示 apply 流程處置；不會建立部署。既有手動 OwnerConsole.gs 是唯一可明確處置的附加檔：先用 --inspect 取得本機讀回的確切 SHA256，再於 --plan 明示該 SHA256 並備份完整五份來源；更新為四份正式候選（診斷已內建），回退精確恢復五份。未明示、內容改變或其他附加檔一律拒絕，不自動刪除。

## 命令（不是現在要求作者操作）
```sh
node tools/novel_sync_v6/upgrade_isolated.cjs --inspect <isolated-script-id>
node tools/novel_sync_v6/upgrade_isolated.cjs --plan <isolated-script-id> <candidate-dir> <known-old-code-sha256> <new-private-backup-dir> [exact-old-owner-console-sha256]
node tools/novel_sync_v6/upgrade_isolated.cjs --apply <candidate-dir> <private-backup-dir> --owner-confirms-paused-no-inflight-exclusive
# 只在需要回退且再次核對停機時：
node tools/novel_sync_v6/upgrade_isolated.cjs --rollback <candidate-dir> <private-backup-dir> --owner-confirms-paused-no-inflight-exclusive
```

--inspect 與 --plan 只 GET；--inspect 僅輸出本機 source/file-set/OwnerConsole SHA256，不輸出源碼或憑證。--plan：核對專案 ID、名稱、完整來源集合、舊源碼 pin、manifest 相容性；將完整原始來源及升級計畫寫入新建私人本機目錄並讀回。--apply 先核對備份與候選包的完整雜湊、兩次現行遠端讀回，再只 PUT 一次；失聯時先精確讀回，不自動重試或覆蓋第三種版本。回退只允許目前版本精確等於該計畫的新版本，不自動改動任何觸發器或 state。若返回 REVIEW/UNKNOWN/ADVANCED，保留資料並查明原因。操作後核對線上來源、安裝狀態、舊 checkpoint、配置、實際觸發器。新內建唯讀 novelV6WorkspaceOwnerStatus 顯示 layout、冷卻、初始化及 scenario cursor 安全摘要，無須保留舊手動診斷程式的活動副本。可在 Google Apps Script 編輯器由擁有者反覆執行同一個 novelV6WorkspaceOwnerW4Step 入口，使用合成資料、隔離 validation refs、持久續跑及安全狀態記錄。遇 REVIEW／UNCERTAIN 或 quota 停止診斷，不清除 checkpoint。八個 scenario 完成不自動判 W4 通過，仍需獨立收據與其他真實驗收；不自動切換正式服務。

Google 官方 API: https://developers.google.com/apps-script/api/reference/rest/v1/projects/updateContent ，https://developers.google.com/apps-script/api/reference/rest/v1/projects/getContent 。同一專案更新不是重裝，但真正的 OAuth、GAS 及回退結果仍需實測。
## 選用的私人遠端執行（程式已實作，尚未連線／部署）
不必為此安裝中間版。正式候選包只新增 `executionApi.access=MYSELF`，不新增 OAuth scope、公開 Web App 或 trigger。經作者另外核准並在**同一既有 V6 專案**建立固定版本 API executable 後，才使用以下 owner-side client。官方要求呼叫端 OAuth client 與 Apps Script 共用標準 Google Cloud project（預設 project 不足），啟用 Apps Script API，執行 token 涵蓋腳本全部既有 scopes；無 service-account 替代。參考 https://developers.google.com/apps-script/api/how-tos/execute 、https://developers.google.com/apps-script/api/reference/rest/v1/scripts/run 。

僅在本機安全的 owner 授權環境使用：
- `NOVEL_V6_REMOTE_OBSERVER_TOKEN`：獨立唯讀 projects/deployments 權限。
- `NOVEL_V6_REMOTE_EXECUTION_TOKEN`：同標準 Cloud project、腳本所需 scopes 的 owner token；不可交給聊天、公開儲存庫或外部不可信服務。
- 規劃使用經 SHA256SUMS 驗證的精確候選包，讀回部署ID/版本/原始碼/file-set/manifest及 MYSELF；不執行。部署由同一 owner 控制，不得有其他編輯或 redeploy 與執行競爭。腳本 API 不提供版本CAS給 scripts.run，故前後讀回不替代獨佔部署窗口。
```sh
node tools/novel_sync_v6/workspace_owner_observer.cjs --plan-run <candidate-dir> <new-private-scope-file> <script-id> <deployment-id> <version-number> --owner-confirms-private-executable
node tools/novel_sync_v6/workspace_owner_observer.cjs --run <private-scope-file> <new-private-attempt-dir> STATUS
node tools/novel_sync_v6/workspace_owner_observer.cjs --run <private-scope-file> <another-new-private-attempt-dir> W4_STEP
```
僅固定 allowlist 的 STATUS/W4_STEP，固定版本 devMode=false。每次指令先驗 scope 與部署並保存 pending.json，再送出一個請求；完成後重驗部署並保存安全摘要 result.json。REMOTE_EXECUTION_UNCERTAIN_STOP、未完成、異常 response、前後部署不符或只有 pending.json 時停下，以既有 status/獨立程序與私有journal檢查，不能重送不確定操作。兩個 token 不寫入檔案；scope/receipts 僅本機 repo 外的私人位置。這是 owner 客戶端限制，不是 Google 端的逐函式 OAuth sandbox；具腳本執行權的 token 仍有較廣權限，因此不得外借。這一工具未直接為 ChatGPT/Gemini 取得 OAuth 或執行連線，且不取代 W4 的獨立收據、W5/W6/W7 及正式授權。

同一 owner 本機新增跨程序 W4 interlock：固定 `~/.novel-v6-remote/W4_<scriptId SHA256>.pending.json`，不同 scope 檔／deployment／attempt-dir 仍使用同一 project key。只有已讀回、已保存確定成功 response 才釋放；不確定、程序崩潰、收據寫入失敗皆保留 interlock。STATUS 不受其阻擋。若出現 OBSERVER_REMOTE_PREVIOUS_W4_PENDING，應由 owner 以 STATUS、實際程序讀回及原始 private journal 完成獨立調查，確定沒有在途操作及未保全結果後另行審核解除；工具不自動刪除或逾時釋放。此為同一本機 owner home 內的安全互鎖，不能阻止其他電腦或直接編輯器執行；實際操作仍須遵守唯一 owner 執行窗口。 
