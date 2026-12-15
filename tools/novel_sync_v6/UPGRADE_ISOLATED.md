# V6 同一隔離專案原地更新／回退（W4 隔離部署授權後才執行）

目前只是候選工具，不是正式同步啟用許可。W4 隔離部署與 W7 正式同步啟用分離；不要求真實雲端驗收先於隔離部署。作者明確同意 W4 後，先在同一最終使用的私人 V6 專案停用狀態驗收。若已存在 Novel_Sync_V6_PRIVATE 專案，保留 Script Properties、checkpoint、私人資料與歷史，不另建或重跑 fresh installation；若確認沒有 V6 專案，才建立唯一獨立 V6。V3 及其他現行同步器保持至核准切換。

## 操作條件
- 使用當前 main CURRENT 核定的精確候選包（`verify_candidate.cjs --package <new-dir>` 產出，含 SHA256SUMS）。
- Google Apps Script API 已啟用且本機擁有者已有相應 `script.projects` OAuth 授權；工具不開啟 API、不索取/保存憑證、不把 token 寫入 GitHub 或聊天。由擁有者的本機授權環境提供 `GOOGLE_APPS_SCRIPT_ACCESS_TOKEN`。尚未確認實際授權或 API 存取可用。
- 用既有 health / Apps Script 管理介面確認**沒有觸發器、在途執行或其他編輯者**；若隔離專案已有排程，沿現有 pause 流程並核對完成。工具不能從 projects API 讀出 Script Properties 或觸發器，也不能取得跨編輯者鎖。Google projects.updateContent 替換整個文件集合，沒有本工具能使用的 CAS，因此需要獨佔操作窗口。
- 僅接受獨立且名為 Novel_Sync_V6_PRIVATE 的專案，現行三個有固定來源頭的 .gs 與 manifest；未知檔案、非 V6 或 OAuth/manifest 改動一律停。既有手動 OwnerConsole.gs 是唯一可明確處置的附加檔：先用 --inspect 取得本機讀回的確切 SHA256，再於 --plan 明示該 SHA256 並備份完整五份來源；更新為四份正式候選（診斷已內建），回退精確恢復五份。未明示、內容改變或其他附加檔一律拒絕，不自動刪除。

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