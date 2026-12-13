# Novel Sync V6 第63批｜共享清冊及私人路由隔離

固定源碼 43aa12f1bd93e8a5893d6c4f7bb9fea0e7d0966b；建置 dbf4dbdf0d087a34651f7cff279d4982d9f48113；合併 SHA256 1c15b9d6aba81df6525f14c7e968608e62fdc4077aedd081b7abe8741164ed91；45模組、1895/1895 離線/mock。提交後五個變動模組逐字讀回，其他40模組沿62批，manifest不變。V3正式，V6 PARTIAL，未部署，NT$0新增費用。

## 最終私人安裝後

沿 DEPLOY_PRIVATE_59/60/61/62.md 及既有 prepared private migration 流程；新隔離安裝的封存config與inventory帶metadata-only雙旗標，最終啟動時自動納入 SHARED_INVENTORY 與 SHARED_VISIBILITY，不須逐共享磁碟填ID。各共享drive roster與drive scope、全可見user scope分開保存，先metadata，不開共享內容讀取/複製/公開。共享原件與metadata完整性、權限核定後才允許既有獨立 preservation 路線；禁止把metadata當已同步。

## 私人路由持續性

PRIVATE_USER模式在完整user清冊、完整有界roster及terminal replay的條件下，可於非空roster時投影owner-private來源。原清冊完整保留；排除明確共享、他人擁有、trashed項，來源與深層父鏈仍需私人權限。原稿/原生證據/衍生閱讀/歷史目錄可在已核定私人範圍繼續。私有claim絕不變成全庫/public claim；即使原政策請求公開也轉為private，public writer仍獨立使用GLOBAL嚴格檢查。完整稽核及未知shared native copy仍保守hold。

共享membership變更不再讓user rosterRefreshRequired永遠卡住：先保全舊rows、標RESCAN_REQUIRED，下一輪開新epoch重新完整list/replay。不能直接宣告LIVE完整。新路徑與共享目錄仍分開待核。

## 驗收限制

尚未執行真實GAS、共享metadata/provider內容讀回、配額/吞吐或正式切換。GLOBAL gate仍需empty roster，非空roster完整公開與全庫差分不能宣告通過。已核定共享內容的preservation控制仍需完成自動整合/真實驗收。22/157未結案。詳 acceptance_63_private_shared_isolation.json。不得要求作者安裝中間版。
