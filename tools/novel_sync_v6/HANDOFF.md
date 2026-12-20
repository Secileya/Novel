> **歷史文件**　自 2026-12-20 起停用自動發佈。存檔、同步與寫入授權以[現行規則](https://github.com/Secileya/Novel/blob/main/SYNC_CURRENT.md)為準。以下舊步驟不再執行。

# Novel Sync V6｜新 AI 接手入口
更新：2026-12-18。整體 RELEASE_BLOCKED。此文件是工程交接，不是小說設定或完成證書。

## 2026-12-18｜現行接手（優先於下方 12/13 歷史資料）

唯一現行總目標與停點以 [main CURRENT](https://github.com/Secileya/Novel/blob/main/tools/novel_sync_v5/CURRENT.md) 最上方為準。不要回去施工舊 B01–B12；沿 P/W 範圍及使用者簡化後的單一 writer。保持正式 main/V3、原稿、排程不動，除核准的工程紀錄；不重建私人 V6。

- 作者核准現有 V6 停用隔離升級、移除已備份舊 OwnerConsole 與精確七項 OAuth scope。CI 50078764477 源碼 `3b276cf9f6b714c8e20f5edcdabe2e6c214ebef1` 四檔已實際保存、重載逐位元核對；真實 owner OAuth 成功，0 triggers，runtime/publicWrites/schedule false。
- 兩次 W4 bounded initialize 合計實際到 LAYOUT 13/16，0/14 scenarios；第一個 JSON 控制檔已用 checkpoint 精確 ID 獨立讀到 owner-only、正確父目錄，56 bytes SHA256 與空 jobs 完全相符。原 installer 讀回時對 optional undefined provider metadata 使用嚴格 canonical 造成 REVIEW；不是已觀察 quota。名稱搜尋漏 file，不代表不存在。
- [修補 fcb7b06](https://github.com/Secileya/Novel/commit/fcb7b061c85af25576de228de1dee2b358a2cb42) 只修 metadata 邊界比較，不放寬版本/父層/權限/內容/checkpoint，39 installer checks；用舊完整候選與真實 adapter 形狀 mock 重現13/16 PRIVATE_SETUP_REVIEW/UNKNOWN，修補後13→14、0 create/allocate、變更版本拒絕且13/16保留。原候選三份程式替換該精確修補後本地 5289 core + 17 provider/provision mock = 5306 檢查通過；另有 CI [50177381776](https://github.com/Secileya/Novel/actions/runs/50177381776) 等待執行，未擅自套入尚未核驗的雲端程式。
- 先等 CI offline/family-chain，核對新候選與完整 SHA256，再原地更新同一 V6、保持現有 13/16 checkpoint，續隔離初始化/W4，不手改屬性或重複創建。不得當成正式同步或 W4 pass。私有 ID/token 不入庫。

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
- B02 已完成離線來源規劃、完整祖先鏈、排程接入、持久化路由交易、V3 指定原生文件移植、安裝前政策 provision 與 sealed activation binding。最新程式/測試提交 79628955439ad3322c14eafc5b43d4a932b2d999；13組217項離線回歸（含兩個實際 provider adapter mock），另以29筆真實 Drive metadata 模擬7條新路由、34項工作，保留3條家庭既有路由。私人政策仍是 ownerApproved=false 草稿，未啟用；所有 B02 live / scope / publication 閘門仍 OPEN。B04–B12 尚未關閉。

## 可重現離線回歸
在 Node.js 下使用已核驗的第67批候選包 source 目錄與 GitHub checkout 的 tools/novel_sync_v6 目錄：
```sh
node tools/novel_sync_v6/v6_handoff_regression.cjs /path/to/baseline/source tools/novel_sync_v6
```
[定版回歸工具](v6_handoff_regression.cjs) 只在記憶體載入原始三份生成碼及修復後 runtime/install、新 discovery 模組（併入 Code3），核對原件、模組與 adapter mock 雜湊，執行13組217項。最新本機實際執行通過；不呼叫 GAS，不部署，不是全量回歸工具。未來模組變更會觸發雜湊守衛；需要重新生成對應版本 runtime 並驗證變更影響與必要全量回歸，而非繞過守衛。

## 下個有效施工點
B02 下一步：先修復 B02/B09 已重現的同名原生文件遺漏。兩個真實 Drive 同名而不同 ID 的文件造成4個 DESTINATION_CLAIM_REVIEW、兩者 native evidence 也未排程；必須以來源身分穩定保全兩份，不要求作者做機械性選擇、不決定 Canon。真實樣本、回歸腳本、輸出及未授權政策草稿存於 owner-only 交付區 V6_B02d_*；勿公開私人 ID/名稱。其後補完其他獨立創作根與 managed mirror 新原件判別、來源盤點及全庫自動路由。新 provision 程式在原16個 layout 與控制表完成後，接受已審核私人輸入 pin，建立獨立 policy carrier 並封存啟動設定；未給 pin 的新版 start 安全 HOLD。正式 package generator/OwnerConsole 尚未產出，最終升級須自動傳入 pin，不要要求作者自行配置。仍須實測 GAS、實際啟動 adapter、舊 checkpoint 續接、政策撤回與 stale proposal、共享/公開範圍和雙向發布，不可將私人模擬視為正式入庫。

B04 不得破壞家庭現有主檔→Python/GitHub 工作流→Gemini 分卷→索引→Drive 鏡像鏈。已有29卷及導航，舊五冊是歷史快照。必須確認全部同源且可還原、持續更新與 V3 切換後不失效。不能把 V6 HTML 閱讀轉換等同既有 Markdown 分卷。
B07：目前 provider defer 不代表已證明配額耗盡，也不能歸因 V3；保留 checkpoint 和冷卻防護，先檢查錯誤分類及服務呼叫，真實環境驗證列獨立門檻。

## 交接與完成紀律
使用者說「繼續」即執行可做的實作、研究、測試、修復、提交；不要求他逐次審核、不重新問已知資訊、不把下一步規劃當交付。每輪先核對最新台帳、最後提交與有關證據，結束時將修復 commit、測試輸出、實際環境、剩餘限制寫回同一台帳。已驗證且未受影響的證據沿用。新缺口追加穩定 ID，不能遺失。所有可離線修的阻塞完成前不要求重新安裝；必須本人授權的真實操作整合最少交接，所有正式閘門通過才允許 cutover。不能承諾背景執行。

## 接手更新：B02/B09 私人同名原生文件保全
以 bd84fcb56e260e795d61a7ebf9a79301c239c317 為基準修復 runtime/native_reading：已核准 auto02 私人路由的確定 native 目的路徑衝突，允許兩個 source ID 各自進入既有 private stage（TXT/DOCX）及 native evidence 排程，目的地 claim 仍為 conflict；不進普通閱讀版，不選 Canon，不授權發布。焦點測試 75 項通過，重跑四份 stage 不重建。重現入口 `node tools/novel_sync_v6/v6_native_collision_regression.cjs`；舊 217 項 pin runner 仍屬上一固定提交，不能在已改模組上直接宣稱通過。下一步完成確定的獨立版本目的路徑及導航、實際樣本重播、剩餘來源與全量 build/regression；B02、B09 皆 OPEN，未部署。

## B02/B09 identity paths and reading navigation
All newly discovered private native sources use a deterministic, injective source identity directory beneath their reviewed project path. Exact-source routes also use the identity path. Same names no longer share a claim, and adding/removing another source does not rename an existing path. Real transfer and navigation planners exercised with synthetic providers; residual collisions still staged privately. See v6_native_identity_evidence.json and v6_native_collision_regression.cjs. No Canon or public grant, no deployed changes. Physical project placement/readback, actual source replay, full build and B02/B09/B10 gates remain open.

## 最新整合候選建置入口（46 模組）
修正 build.cjs 未納入 drive_route_discovery.gs 的漏接；整合 verifier 新增 B02 provision/scheduled/discovery 與同名原生文件回歸。對來源 cf5b2a61b9d631912a6d10ca365fd5e3a55c38c7 使用已精確驗證的三份歷史生成碼與全部變更模組重建，104 組／2102 項通過，候選 SHA256 7dfa56b8fb4f75fddf6877ed8955acde8af12174b33429bf6a5eb82b7f89ece6。新版 `node tools/novel_sync_v6/verify_candidate.cjs` 從乾淨 checkout 實際重建，另執行兩個 Node provider adapter mock。這兩個 adapter 在本輪 V8 環境未重跑；歷史第67批生成檔、package pin 原樣保留，不能用舊 pin 發布新版本。詳見 v6_integrated_candidate_evidence.json。未部署、未授權切換。

## B07 安裝診斷
區分 provider 限流、容量、權限、API 設定、原生匯出限制、暫時服務錯誤及本地 budget/cooldown。Google REST 403 reason 正確判斷；保留原 16-object checkpoint 與冷卻，不重置、不重試不明寫入。錯誤輸出僅白名單類別/服務/操作/狀態碼/數量，不洩露原訊息或 ID。焦點測試 38 項；現有線上 0/16 真因仍未確認。見 v6_install_diagnostic_evidence.json。

## 真實同名來源重播
重新從 Stingray Drive 讀取兩份同名原生 Docs，核對私人 owner-only ACL 與完整祖先鏈，兩份仍存在。實際現行規劃器重播得到4個獨立目的路徑、2個 native evidence 工作、2個閱讀 profile、0公開工作；另實際向 Drive 匯出4份 TXT/DOCX，逐份驗證大小、不同 SHA256、UTF-8、DOCX CRC/XML。為避免本機同名掛載互相覆寫，兩來源分開保全再驗證。先前29列資料原檔在 Drive 搜尋未找到，本次是新鮮但較小的獨立樣本；實際 version 欄位未由 connector 暴露，規劃重播使用模擬版本號。沒有寫入正式目標、沒有 GAS 或公開發布。v6_real_native_replay_evidence.json 僅含去識別統計。

## 真實 CI 與 B04 定位
獨立開發分支 CI run 49128278383、job 151125074352 已讀回成功：46模組、105組2125項核心回歸及17項 provider adapter mock，合計2142項。候選 SHA256 77250f65ba487837e1994218859308f4ba8dbdae7fbf098d2bae74e16b5b1c22。CI 不含任何部署或寫入主庫步驟。
實際讀取 production main ffd4e38f0d040abd969ed054e4d22d31e4cb4cac 及 Drive：Git 主檔 1642466 bytes，29卷；Drive 主檔 1624293 bytes，導航仍指向舊 master blob b97d6a577c6718724665e292e54bd9ab8aa02fa6，判定 MIRROR_PENDING。另確認 prepared V6 排除整個 05_Gemini 目錄，review46 亦列舊29卷明細。這是 B04 必須修復的真實阻塞，不能單靠現存V3。新增唯讀 CI 核對現有 Python 生成器、全部分卷還原、完整 family index 與五冊歷史 pin；尚須讀回該 job 實際結果及完成 V6 代際同步。未更改 V3 或 main。

## B06 私人通知匣
新增持久化、去重、有限歷史、中文分類及處理提示，接入實際 V6 tick 後置；只寫獨立 V6 script property，無新觸發器、無寄信或公開權限。單檔成功或無待辦不得解除來源／衝突待核；僅確實執行恢復解除執行障礙，非全庫完成。新函式 novelV6RuntimeNotices06。焦點 21 項通過，完整 CI 尚待讀回；真正作者決策與同範圍證據閉環未接完，仍不得關閉 B06。

## B04 真實生成驗收及 V6 生成證據
CI run 49128721831 / job 151126508118 實際讀回成功：main 33dc0bd564498acd30cd0dee284647352b624c97，29卷逐位元重建1,642,466 bytes，30個自動生成檔、252個索引檔完全吻合，歷史五冊pin未變，既有 Python 5項測試通過。Drive仍MIRROR_PENDING。新增 GAS-compatible generation verifier：核對 pinned tree/index、完整範圍/主檔SHA、各卷實際 payload digest、歷史pin及原始 Markdown，焦點 11 項；下一個真實CI亦從主庫 checkout直接跑相同 verifier。此階段讀取入口不寫目標，尚未修完代際實體放置與最新入口。
B06 compact codec 焦點 23 項，極端所有 lane/category 與歷史都在8KB上限內。

## B04 代際同步實作
新增 FAMILY_GENERATION lane，首次核准私人 activation 加入；已審 family scope 和 sealed controls 驗證後，保存 pinned main 的不可變代際計畫，依序於 V6 隔離家庭05目錄建立 V6_代際_<generation>，主檔、各卷、README、導航最後。獨立 intent/receipt；導航前及全套後重核目標集合、version、ACL。僅保存私人 last-verified witness；不改 V3、作者原件或歷史五冊。焦點 8 項通過，完整 CI 及 adapter regression 待核，未部署。

## 最新實際整合核驗（48 模組）
候選 42ee0f500b288e106ab21f28a5e6228418bc6e20：CI run 49130068490 兩個 job 151130842426/151130842651 都成功並讀回原始 log。核心 2172 項、額外 provider adapter mock 17 項，共 2189；候選 SHA256 5314685df981b46beebea1bf0206ded55c1224a53781051fad54b4298814d5b5。另既有 Python splitter 五項通過。真實 main 3a5b3e0191fa59cc826798c26e563d6b0924181e：1,642,466 bytes 主檔、29 卷、252 索引、歷史五冊原 pin；32 個代際檔案 exact source plan。新代際摘要使用固定 tuple，避免 checkpoint canonical key 重排；實際 placement adapter 加 durable journal mock，測試 restart、導航寫入後回應遺失、不明額外物件／版本變更拒絕、撤權與錯 bytes 禁寫。所有測試仍屬未部署候選，不是目的 Drive 驗收。B04 剩餘 fresh capacity／效率、真實 GAS 排程與完整 Drive 目標、可見最新導航；B06、B07 等仍需實際環境，B01–B12 均未關閉。請沿現有台帳繼續，不使用舊 67 批包作新版，不要求重裝，不碰 V3 或 main。

## B05 大檔案第一階段
真實 main b0480f45d7a7dbb788c4b99b776f5fea2bc13f45 完整 Git tree 5,376個小說 blob / 500,228,411 bytes，4個超4MiB、3個超8MiB、1個超10MiB、0個超20MiB。既有 audit 4/8MiB 低於 raw/mirror 20MiB。新增實際私有 RAW transfer 大檔 range 分支：4MiB 以內單次、206及精確 Content-Range、耐久保留ID、分塊讀回、丟失回應續接、來源版本與核准變更阻斷，普通完整原件證據與公開權限不升格。range 進度續排，終點仍為 RAW_RANGE_ARCHIVE_RECORDED_RECHECK_PENDING。焦點 10+6項及既有 25項回歸通過。尚欠完整 manifest/全量重驗、native/shared/Git 大檔路線、實際 GAS 與目標驗收。見 v6_large_file_evidence.json。

## B05 大檔原始位元組核驗
根目錄唯讀樣本61個項目、8資料夾、37原生Docs，最大9,677,647 bytes；不是全Drive盤點。上一提交CI run 49130691485兩組均成功，2205項；新修補將原始核驗上限與既有20MiB transfer/mirror 一致，新 prepared config 20MiB、舊線上設定不動。大檔逐一讀取實際bytes與SHA256、釋放大陣列，不把 raw equality 升格閱讀或格式採用。8MiB以內仍保留直接逐byte比較與原有衍生診斷；大型診斷另待分頁。真實最大檔案大小12,120,030 byte synthetic fixture，三個大檔比對與超20MiB拒讀測試通過，完整CI待核。見 v6_large_file_evidence.json。

## B05 耐久大檔保全清冊
所有原始byte ranges逐一讀回後，從同一sealed journal snapshot取得完整順序、精確offset、實際ID/版本與SHA256，檢查gap、重複ID、鏈式摘要、可取得的provider全檔SHA256。自動產生owner-only JSON manifest並以reserved ID寫入讀回；清冊丟失回應安全續接。原始全檔與專案目的位置仍不算完成，狀態 RAW_RANGE_MANIFEST_VERIFIED_RECHECK_PENDING，需獨立還原全檔與真實GAS。焦點 16 range/manifest、6 transport、11 journal、16 private adapter檢查通過。

## B05 全檔還原工具
新增 `restore_range_archive.cjs`：獨立manifest SHA256 pin，逐塊檔名/offset/ID/順序/byte/hash及鏈核驗，串流組合，核對可用的來源全檔SHA256，實際讀回完整輸出；目的已存在、缺塊、篡改、順序錯誤均拒絕，不覆蓋。CI 將從 real main checkout 最大原著原件驗證原始Git blob及全檔還原，暫存於runner，不改主庫。此為本機還原工具和驗證路線，尚非真實Drive目標驗收。

## 最新 B05 真實 CI 核驗
候選 cacbbfc757c6070818eaabef062fc48809a0c4d2，run 49131303717，jobs 151134783912/151134784225 實際成功並讀回log：48模組、2198核心+17額外adapter=2215項；候選 SHA256 4722fdf29a93a776bd38c37238005bcc195041dd4e85f16c7a1e4d391dede080。真實 main 01e30ea0144e96b5ca4e11518617753092c6c004 最大原著 blob a35ea27850fe833c8d86b76c8bba44f4228f1f19，12,120,030 bytes實際拆3塊，獨立 SHA256/完整輸出讀回及逐byte等同原件，6項還原/拒絕測試通過。家庭原有29卷、252索引仍通過。未部署，未執行真實GAS range或目標Drive還原，未更改main或V3；B05仍開啟。下一施工點：實際全庫大小分母、native/shared oversized、分頁閱讀與跨系統新鮮度；B04代際capacity gate仍待補。B01–B12 均不得關閉。

## B10 私人長文分頁
超過256KiB、20MiB以內已驗證原件，沿既有private route reading lane自動進入精確分頁。分段最多128Ki UTF-16 units及2000實體換行，保留CRLF及surrogate pair，極長行可跨頁；每頁以既有reserved ID intent/receipt存放，所有頁有歷史讀回收據才產生EDITION入口，PAGE不單獨列入作品索引。入口明示非同時fresh readback；暫無實際GAS/視覺/AI驗收。焦點8項，整合CI及耐久page regression待核。

## B04/B08 容量與時間
每次家庭代際尚有檔案待寫時，讀取新鮮 Drive quota，依剩餘未收據的檔案、128MiB私人保全保留與最少8MiB額外日誌餘裕檢查；不足/未知不進行新寫入，不刪舊版。B08 在實際耐久DRIVE/MIRROR隊列記錄首次觀察job fingerprint與首次byte/reading收據時間，保留第一次不被日常重驗覆寫；健康輸出無來源ID或路徑，明示QUEUE_OBSERVED_NOT_SOURCE_EVENT及endToEndVerified:false。7項時間/5項容量焦點通過。暫定驗收目標空閒新檔或修改原件30分鐘、閱讀索引60分鐘、積壓中新檔原件60分鐘，尚未在真實GAS量測，也非承諾。

## B10/B08/B04/B05/B11 綜合核驗
候選 c50ed3cd058a0aa3e8116bb72869b4d956ae3bc8，實際CI run 49133944620（兩job 151143270987/151143271209 成功），48模組、2239核心+17 adapter=2256項。候選SHA256 649afbdcb78e2c0db458f67f6abcc5a61d901a225fe81e1386620c7e8fce1af1。真實 main ec2f327a741428bd5377facb497670b4a57854cb 5380個小說檔；最大原著12,120,030 bytes還原與家庭29卷252索引仍通過。實際四份來源HTML獨立反解，162+8+37+2=209頁逐字還原；原著1822章節標記、完整對話1000明示角色訊息、巨構正文14章。實際ChromeDriver桌面1200/手機390寬共6次DOM與截圖生成，字體17/16px、無橫向溢位、來源DOM精確、導航錨點存在；未人工目視截圖，未作雲端閱讀或Gemini驗收。分頁寫入每次最多3頁，預算不足保存已完成進度，全部頁歷史收據完成才發入口；非同時新鮮頁核驗。B04新增每次家庭待寫的容量保留；B08耐久queue觀察時間非來源事件延遲，暫定目標尚未真實量測。B05/B11修補大檔range與manifest出現在全庫audit時會崩潰的跨模組問題，分開列入分母而不冒充完整原件。實際Stingray root list_folder_page 120個項目，8個直屬資料夾全部完整列出，去重兩層207項、32資料夾、44 Docs、123個具大小的二進位檔案，其中8個超20MiB、最大66,517,777 bytes；仍有24個更深資料夾未展開，不是全庫盤點。舊search 61項根目錄只是較小樣本。證據 v6_reading_capacity_latency_20261214_evidence.json。未部署、未改V3/main、所有發布閘門維持OPEN。
