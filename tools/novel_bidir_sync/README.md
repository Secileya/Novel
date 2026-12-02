# Secileya/Novel ↔ Stingray Drive 自動雙向同步

## Gemini 新稿入庫

把 Google 文件、`.md` 或 `.txt` 放在 [Gemini 新稿入庫](https://drive.google.com/drive/folders/1RZWbx6_grSjfaqeKYaVRmxSxQ2FgMuoX) 的第一層。每輪同步優先檢查這個資料夾，將新稿送到 GitHub [待審分支](https://github.com/Secileya/Novel/pull/28) 的 `Gemini新稿入庫` 目錄，附上 Drive 來源與內容雜湊。原生 Google 文件匯出為純文字。相同內容重跑只保留一個版本，修訂稿依雜湊另存。此入口的內容會進公開 GitHub 的待審分支，請只放要入庫的稿件。驗收函式 `verifyGeminiInboxTransfer` 使用獨立測試資料夾與分支。

兩個入口共用一份同步基準與 Drive changes 游標：

- `syncGitHubToDrive()`：GitHub 新增／更新 → Drive 原始檔。
- `syncDriveToGitHub()`：Drive 修訂 → 已授權範圍的 main；衝突或版本不明 → 待審分支。
- `syncNovelBothWays()`：依序跑兩方向。`installNovelSync()` 在 Google 雲端安裝每五分鐘排程，不依賴電腦或 ChatGPT 開啟。

## 狀態與部署進度

程式和離線測試已完成。真實 GitHub／Drive 驗收使用隔離分支與專用資料夾，8項通過；Apps Script 的實際授權、Drive changes API 與定時觸發器仍需部署後驗收，不能將連接器測試當成已部署。

## 部署一次即可

1. 以 Stingray Google 帳號建立**獨立** Apps Script 專案。加入 `SyncCore.gs`、`GitHubToDrive.gs`、`DriveToGitHub.gs`，以 `appsscript.json` 設定權限。
2. 在該專案「指令碼屬性」設定 `NOVEL_GITHUB_TOKEN`，只使用 Secileya 有權寫入 `Secileya/Novel` 的憑證；不放進公開程式碼。設定 `NOVEL_AUTO_MAIN_ENABLED=true`，以及 `NOVEL_MAIN_WRITE_PREFIXES=["小說/"]`，即授權沒有衝突且共同基準可核驗的小說原件自動寫入 main。未設定時，反向寫入只走待審分支。
3. 執行 `setupNovelSync()` 並完成 Google 一次授權；確認匯入現有索引與收據。先執行兩方向驗收，再執行 `installNovelSync()`。檢查觸發器 `syncNovelBothWays` 的真實執行紀錄，連續兩輪確認可接續。

沒有改動既有 Apps Script 程式、舊排程、舊游標或空白000037收據。這個專案只維護新的 `NOVEL_BIDIRECTIONAL_V1` 狀態空間，以及已指定的同一份有效閱讀定位索引。

## 同步判定

依共同基準的 Git blob 與 Drive bytes 雜湊判定：兩邊相同則跳過、只有 Git 變動就補 Drive、只有 Drive 變動且授權明確就寫 main、雙方變動則保全到待審分支。版本／修改時間僅用來避免重讀，不能代替內容雜湊。Drive changes 游標在開始盤點前保存，每次把事件放入持久隊列後才前進，不靠時間戳猜版本。

寫 main 前會重新讀取實際 HEAD 和目標 blob，只建立在最新 HEAD 上的提交，且只允許快轉。任何並行變動都拒絕覆蓋並送審。新路徑如有 Git 歷史，也先送審，避免把歷史刪除檔重新升格。家庭設定有額外全文整合要求，無法由單檔傳輸證明的修訂送審；一般互動原件仍可依授權同步。

## 現有資料不重傳

首次啟動匯入現有有效索引及四份逐檔收據。其餘未定位項由程式分批搜尋、讀取並依 Git blob SHA 配對；整個盤點隊列可中斷接續，已找到相同bytes直接復用。遇到無法讀取的盤點檔案會記錄錯誤並阻擋未定位項的盲目補傳。

已管理原始路徑資料夾中新增的原件，可自動取得路徑對應。其他位置的獨有原件，須有明確的用途及目標路徑；程式把未判明者列在 `state.json` 的 `candidates`，不自動把整個雲端私人資料寫進公開庫。可用 `NOVEL_REVERSE_MAPPINGS` 指定檔案，或 `NOVEL_REVERSE_ROOTS` 指定已核定的原件資料夾。

例如，將某個已核定原件資料夾對應至一個小說目錄：

```json
[{"folderId":"實際Drive資料夾ID","prefix":"小說/專案/原始資料/","reviewed":true,"purpose":"作者指定的原件資料夾","nativeText":true}]
```

`nativeText` 表示該資料夾的 Google Docs 已授權完整匯出為 `.txt`；不宣稱TXT保留原生版面、註解或修訂歷史。格式不明者送審。單檔預設上限20MiB；原生Docs另受Google匯出上限約束，超限會保留錯誤，不標完成。

## 防止循環與膨脹

- 同版比對 Git blob SHA；自產副本、收據和原生來源分開追蹤。
- Drive 內容寫入 main 後同步更新兩邊共同基準；自己的 Drive 寫入事件只核對後清除，不反向再提交。
- ZIP、歷史備份、重複副本、閱讀分卷、AUTO 控制檔、自身狀態與收據不反向回傳；相同bytes不重複建立。
- 不刪原件，不把 Drive 刪除同步成 Git 刪除；Git 刪除也只保留 Drive 歷史。
- 每筆上傳後讀回 Git blob SHA 與長度，持久收據區分實際 Drive ID；中斷後可找到尚未入帳的同版上傳，直接復用。

## 驗證

執行 `node test_sync.cjs`，結果在 `OFFLINE_TEST_RESULTS.json`。真實資料測試結果在 `LIVE_TEST_RESULTS.json`，測試來源分支為 `repair/novel-sync-validation-source-20261202`，衝突分支為 `repair/novel-sync-validation-conflict-20261202`。真實測試透過受限連接器介面及既有帳戶授權執行傳輸核心，沒有對正式 main 寫入測試資料；Google排程及原生變更紀錄端點仍須雲端驗收。

官方介面依據：[Drive changes](https://developers.google.com/workspace/drive/api/guides/manage-changes)、[GitHub Git trees](https://docs.github.com/en/rest/git/trees)、[Git references](https://docs.github.com/en/rest/git/refs)、[Apps Script UrlFetchApp](https://developers.google.com/apps-script/reference/url-fetch/url-fetch-app)。
