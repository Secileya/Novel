# Novel Sync V6｜新 AI 接手入口
更新：2026-12-13。整體 RELEASE_BLOCKED。此文件是工程交接，不是小說設定或完成證書。

## 先讀、再施工
1. 讀取本 repo 的 [AGENTS.md](../../AGENTS.md)，特別是 SYNC_FULL_GOAL_GATE、FAMILY_FULL_MERGE_GATE；實際遵守，不以索引或離線測試替代驗收。
2. 讀取開發分支最新 [release_blockers_20261213.json](release_blockers_20261213.json)。它是 B01–B12 狀態、修復 commit、證據與關閉條件的持續台帳；本文件只是索引，若有後續提交，以最新實際台帳與程式為準。
3. 讀取 [acceptance_live_preflight_09.json](acceptance_live_preflight_09.json) 與其引用的既有核驗紀錄；私人原件、保全 ZIP 與配置需經所有者授權的 Drive 工具取得，勿寫入公開 repo、索取憑證或複製私人原文到開發文件。已有證據可核對並重用，不從第一輪重做。
4. 核對 development/novel-sync-v6 和 main 當前 HEAD。只在開發分支施工，不能擅自切換、改 V3 或主庫；不清除安裝狀態。若無 GitHub / Drive 存取權，明示缺哪項權限，不假裝完成。

## 目前實際版本與狀態
- 生產 main 初始基準：f125f9d50adfac4dc70d1152d06b3e18efe9ae58；最近觀察 6fbc82fb955e764d488ac221c4a29ca8dc24b48d 為既有家庭索引工作流提交，非本開發分支寫入；V3 保留運行。
- 已交付給所有者的 GAS 候選包基準：053509639d169c73dc79eef42a4b02a30106d2cc，ZIP SHA256 b169ff24b01e174ce9b12b66cb816c6df0fbbe7e7f03684715d139a1af03ea56。原件是 3 個生成 .gs + manifest。此版本不是開發分支最新版本。
- 所有者已建立獨立 Novel_Sync_V6_PRIVATE 專案，已設定 token 與 Drive v3、手動 OAuth；實際線上原始碼逐位元 readback 尚未完成。已觀察 LAYOUT 0/16、INSTALL_PROVIDER_DEFERRED、activated:false，服務錯誤原因未定。已通知先停止重試，不要求重建。OwnerConsole 是額外診斷助手。
- B03：2b974bbd1340f977acb763334dcf87827daf9e18，統一核准專案的私人原件格式；B01：3be7fc9342e02837de6d9a45c5849f887d944fbb、86a429e9ea7a495f53146a64e3950274a8ecc94a，新 GitHub 作品的私人根目錄發現。兩者只有離線部分修復，尚未部署、尚未關閉。
- B02 已完成離線來源規劃、完整祖先鏈、排程接入與持久化路由更新交易，最新程式/測試提交 3a8ce26212c9b4fe74f9ad7cc382112c108f304a，11組189項（含實際 INVENTORY adapter mock）。尚無實際授權政策綁定、未部署、未結案。B04–B12 仍 OPEN。不得以新增交接文件或測試總數標記完成。

## 可重現離線回歸
在 Node.js 下使用已核驗的第67批候選包 source 目錄與 GitHub checkout 的 tools/novel_sync_v6 目錄：
```sh
node tools/novel_sync_v6/v6_handoff_regression.cjs /path/to/baseline/source tools/novel_sync_v6
```
[定版回歸工具](v6_handoff_regression.cjs) 只在記憶體載入原始三份生成碼及修復後 runtime/install、新 discovery 模組（併入 Code3），核對原件、模組與 adapter mock 雜湊，執行11組189項。最新本機實際執行通過；不呼叫 GAS，不部署，不是全量回歸工具。未來模組變更會觸發雜湊守衛；需要重新生成對應版本 runtime 並驗證變更影響與必要全量回歸，而非繞過守衛。

## 下個有效施工點
B02 下一步是完成真實來源盤點、V3 路由與3份既有 exact sources 的重疊協調、一次性可驗證的私人 discovery policy 生成及安裝器 provisioning/binding。現有排程已能從 cfg.privateDiscovery02 的固定 SHA/大小/ID 政策，在沒有手動 carrier 的情況下逐一生成並持久化更新；缺綁定時預設不啟動。實際泛用新專案容器尚未確認；不得捏造來源或讓整個私人 Drive 成為公開來源。真實政策、正式 package generator 納入新模組、舊安裝檢查點相容性、政策撤回或失效的安全恢復、與手動更新及後續 scoped publication 的相容性均仍有缺口。已驗證兩個 V3 工作區的私有 metadata sample 可重用（保存在 owner-only 交付區），不需重做。再依 B04–B12 持續實作；完整即時歸檔及發布驗收不可用私人 proposal 或 mock 代替。

B04 不得破壞家庭現有主檔→Python/GitHub 工作流→Gemini 分卷→索引→Drive 鏡像鏈。已有29卷及導航，舊五冊是歷史快照。必須確認全部同源且可還原、持續更新與 V3 切換後不失效。不能把 V6 HTML 閱讀轉換等同既有 Markdown 分卷。
B07：目前 provider defer 不代表已證明配額耗盡，也不能歸因 V3；保留 checkpoint 和冷卻防護，先檢查錯誤分類及服務呼叫，真實環境驗證列獨立門檻。

## 交接與完成紀律
使用者說「繼續」即執行可做的實作、研究、測試、修復、提交；不要求他逐次審核、不重新問已知資訊、不把下一步規劃當交付。每輪先核對最新台帳、最後提交與有關證據，結束時將修復 commit、測試輸出、實際環境、剩餘限制寫回同一台帳。已驗證且未受影響的證據沿用。新缺口追加穩定 ID，不能遺失。所有可離線修的阻塞完成前不要求重新安裝；必須本人授權的真實操作整合最少交接，所有正式閘門通過才允許 cutover。不能承諾背景執行。
