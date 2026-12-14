# V6 同一隔離專案原地更新／回退（S4 授權前不執行）

目前只是可驗證候選工具，不是正式部署許可。保留 V3、已存在的 Novel_Sync_V6_PRIVATE 專案、Script Properties、16-object 安裝 checkpoint、私人資料與歷史。不要重新建立專案或重跑 fresh installation。只有所有 S3 離線閘門通過、作者允許 S4 時才操作。

## 操作條件
- 使用當前 main CURRENT 核定的精確候選包（`verify_candidate.cjs --package <new-dir>` 產出，含 SHA256SUMS）。
- Google Apps Script API 已啟用且本機擁有者已有相應 `script.projects` OAuth 授權；工具不開啟 API、不索取/保存憑證、不把 token 寫入 GitHub 或聊天。由擁有者的本機授權環境提供 `GOOGLE_APPS_SCRIPT_ACCESS_TOKEN`。尚未確認實際授權或 API 存取可用。
- 用既有 health / Apps Script 管理介面確認**沒有觸發器、在途執行或其他編輯者**；若隔離專案已有排程，沿現有 pause 流程並核對完成。工具不能從 projects API 讀出 Script Properties 或觸發器，也不能取得跨編輯者鎖。Google projects.updateContent 替換整個文件集合，沒有本工具能使用的 CAS，因此需要獨佔操作窗口。
- 僅接受獨立且名為 Novel_Sync_V6_PRIVATE 的專案，現行三個有固定來源頭的 .gs 與 manifest；未知檔案、非 V6 或 OAuth/manifest 改動一律停，不能刪掉任何其他文件。

## 命令（不是現在要求作者操作）
```sh
node tools/novel_sync_v6/upgrade_isolated.cjs --plan <isolated-script-id> <candidate-dir> <known-old-code-sha256> <new-private-backup-dir>
node tools/novel_sync_v6/upgrade_isolated.cjs --apply <candidate-dir> <private-backup-dir> --owner-confirms-paused-no-inflight-exclusive
# 只在需要回退且再次核對停機時：
node tools/novel_sync_v6/upgrade_isolated.cjs --rollback <candidate-dir> <private-backup-dir> --owner-confirms-paused-no-inflight-exclusive
```

第一個命令只 GET：核對專案 ID、名稱、完整來源集合、舊源碼 pin、manifest 相容性；將完整原始來源及升級計畫寫入新建私人本機目錄並讀回。第二個命令先核對備份與候選包的完整雜湊、兩次現行遠端讀回，再只 PUT 一次；失聯時先精確讀回，不自動重試或覆蓋第三種版本。回退只允許目前版本精確等於該計畫的新版本，不自動改動任何觸發器或 state。若返回 REVIEW/UNKNOWN/ADVANCED，保留資料並查明原因。操作後核對線上來源、安裝狀態、舊 checkpoint、配置、實際觸發器及 S4 全部要求；不自動切換正式服務。

Google 官方 API: https://developers.google.com/apps-script/api/reference/rest/v1/projects/updateContent ，https://developers.google.com/apps-script/api/reference/rest/v1/projects/getContent 。同一專案更新不是重裝，但真正的 OAuth、GAS 及回退結果仍需實測。