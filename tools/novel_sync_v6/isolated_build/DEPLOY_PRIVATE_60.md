# Novel Sync V6 第60批｜核定路由私人文字閱讀候選

固定源碼 ee1a5a8063cd456ff24e0b53ea4deeb9fe6c4a2a；建置 af5c5a232ab8bf5812cb768c1e1289e7a4ccf1c1；合併 Code.gs SHA256 08500c9367857c86c1910b5e9817b865c3a4ab991cc6179016568a2f8317e666；45 模組、1840/1840 離線/mock。第59批完整功能與 manifest 保留。三分檔均由固定源碼分組重建並逐字核對，完整 verifier 於提交後重跑。未執行 Node CLI 或真實 Apps Script。

## 安裝及權限

本版仍 PARTIAL，不要求作者部署中間版。沿用同分支 DEPLOY_PRIVATE_59.md 的流程與所有安全限制，但最終使用本版固定建置整組 Code1/2/3.gs 與 appsscript.json，不能混用舊版本。既有私人安裝器仍以獨立專案、owner-only、容量預檢及既有受控路由為前提。沒有公開授權或V3切換。

## 私人文字閱讀接線

準備好的私人啟動配置在有 sealed reading binding 時設定 privateRouteReadingApproved。DRIVE 工作完成來源版本與私人stage讀回後，已核定自動路由 RAW text/plain、text/markdown、application/json 使用原 immutable reading store。章節類型由核定chapter route與實際章號決定；plain使用mixed，不猜發言者或內容類別。原件不改寫，閱讀版隔離、無Canon權限、不進反向同步。原生Docs、圖片、Office與未知格式不走RAW閱讀器。仍維持既有2MiB來源、8MiB衍生上限、預算、來源/路由與目標讀回檢查。

健康狀態 DRIVE.routeReadingProgress 記錄該次嘗試數、bytesVerified數及 renderVerified:false；轉移成功與閱讀成功各自驗證。閱讀失敗不撤回同步收據；已同步工作縮短重查至1小時，provider cooldown仍優先。中斷於保留ID後、上傳前的WRITE_INTENT可在重核權限與來源後create-only重試同ID；VERIFIED後檔案遺失及人工修改仍不覆蓋。僅離線驗證，非真實Google Drive建立證據。

## 尚待整合

全核定原生Docs結構閱讀的自動排程、私有固定閱讀入口按路由更新、已公開文字的獨立閱讀授權及完整雙向/切換驗收尚未完成。須驗證實際瀏覽器渲染、長文/附件、容量及全庫差分。第59批的22/157待核仍未結案。不得把閱讀位元組成功等同閱讀體驗完成。V3正式，V6不部署、不開公開寫入。詳 acceptance_60_private_route_reading.json。
