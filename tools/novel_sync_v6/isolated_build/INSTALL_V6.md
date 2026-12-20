# 小說同步程式已停用自動寫入

## 2026-12-20 起的存稿與比對

- 「存起來」由 AI 存到 Drive 工作區對應作品，確認內容、版本和位置。
- 「同步一下」由 AI 當次從兩端根目錄往下完整清點，交叉查找改名、錯放及衝突，再回報差異。保留兩端版本，不覆寫、不搬動、不刪除。
- 另有明確的 GitHub 寫入指示，才在指定範圍提交並讀回。不要恢復自動同步、發佈、W4 驗收或背景排程。

[現行規則](https://github.com/Secileya/Novel/blob/main/SYNC_CURRENT.md) · [比對步驟](https://github.com/Secileya/Novel/blob/main/tools/novel_sync_v5/CURRENT.md) · [作品目錄](https://github.com/Secileya/Novel/blob/main/小說/README.md)

## 本分支的用途

這裡保留原件還原、離線模擬和歷史驗收紀錄。舊台帳、舊模組、部署說明與測試結果均僅供追溯。舊的雙向同步安裝包、遠端升級及寫入排程已退役。

目前四個 Apps Script 檔只回傳停用狀態，無 OAuth 權限、網路、觸發器安裝或檔案存取。無需安裝程式、提供權杖或開啟排程。查核由 AI 透過兩邊的唯讀操作完成。

GitHub 版本不會自動修改已安裝的 Apps Script，雲端安裝及既有觸發器狀態須另行核對。程式回傳的狀態只描述目前的原始碼。

在儲存庫根目錄執行 `node tools/novel_sync_v6/test_manual_only.cjs` 可驗證封裝及舊入口不會寫入。這個檢查只使用本機測試資料。

[變更前的歷史版本](https://github.com/Secileya/Novel/blob/01305bd26b388351f5b2106981a6d97a76ebf42d/tools/novel_sync_v6/isolated_build/INSTALL_V6.md)
