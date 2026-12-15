# Novel Sync V6｜現行總目標與唯一工程交接
更新：2026-12-15。作者已確認架構級重構。工程規則，非小說 Canon。

> 永久入口：[SYNC_CURRENT.md](../../SYNC_CURRENT.md)。本檔保留歷史路徑 novel_sync_v5，不表示回到 V5。**舊 S3 與 S1–S4/B01–B12 施工順序已被新目標取代，禁止繼續舊待辦。** 新 AI 不必依賴聊天記憶或要求作者重述需求。舊48模組、2356測試和74必需發布檔只是基線，不是必須維持的架構。

## 現行控制台（以最上方為準）

**現行狀態：RELEASE_BLOCKED_UNIFIED_WORKSPACE_REBASE；U1/U2 接合。** W1 雲端雙向引擎為優先，W2/W3 可並行批次施工。以下現行控制台是唯一進度與下一動作；本檔第六節起的日期批次及舊下一動作保留為歷史證據，不得重新當施工指令。

- 最新已核對 main 資料基線：固定CI main `204bee28c3b37d6c424147a9cfdb6ec664908424` 5603 blobs、5250文字全掃0跳過、275搬移0碰撞、8文件138引用修正、675歷史/衍生保全hold；實際本地Git CAS及獨立整樹讀回、精確原樹回滾14項通過。相對深度基線 `ec482fb3e7b24ed725bfaaebf8ba794f3539c87e` 64新增93修改0刪除、157變動文字37按需錨點0跳過。家庭29卷+導航、267索引、歷史五卷與master SHA256 `af54a11ac6ff197e375d8867b9e1bc7945986b6a9868fe768b7123c622603071` 精確Git驗證，非Drive/AI驗收。32現行導航已定位24歷史原件及固定修復候選，4程式literal待遷移後再生成；其餘未解析保留歷史證據，不追求歷史缺鏈清零。
- 最新V6候選程式與測試：候選源碼 `53421729f714c24f5c72a3b215ac45901e069dda`；[完整CI 49495792229](https://github.com/Secileya/Novel/actions/runs/49495792229) offline/family-chain均success，70模組3329整合檢查（相對3303新增26）。三種legacy census/Drive state adapter、V3與mirror實際checkpoint分類、獨立OAuth refresh及Git閱讀renderPin增量已接；實際原件/歷史保全、remote observer橋、正式transport、W4及Drive/AI待驗，正式trigger硬停用。
- 最新 [開發交接](https://github.com/Secileya/Novel/blob/development/novel-sync-v6/tools/novel_sync_v6/HANDOFF_CURRENT.md) 提交 `9225d36d5b7ddac638e1bbaf912f51aef4f321ae` 與 [機器可讀工程台帳](https://github.com/Secileya/Novel/blob/development/novel-sync-v6/tools/novel_sync_v6/release_blockers_20261213.json) 提交 `8f0fa54c4524a07283112fe01c6585c971669885`，均已精確讀回。本輪只更新本工程交接，不改小說資料。
- Full Delta 作者已回報移除 `fullNovelSyncNow` 單一觸發器，尚未獨立查證停機排空；保留其歷史資料，不修復/重啟。其他三個 `syncQuick`、`syncHourly`、`syncNovelBothWays` 暫留至受控切換。V5 A 不再用，B/Unified 不安裝。現階段無需作者操作。

**唯一現行下一動作：** U1/U2：3329完整CI通過。三種legacy state census/實際Drive唯讀adapter、principal property commitment/穩定授權、owner獨立唯讀OAuth refresh、Git閱讀renderPin metadata fast path及index資格已接；實際V3 4,981,228 bytes與舊mirror 593,618 bytes checkpoint已用同一分類器完整執行，7735/1315個去重ID、V3未完discovery及392 errors仍hold，非停機/原件保全完成。優先將保全coverage接可持久分批的實際原件/歷史版本/私有備份readback，精確定位未解析git:path errors、NOVEL_REVERSE_MAPPINGS/ROOTS及狀態外來源，不能一次120秒重讀數千原件；Full Delta實際property/plan/raw/receipts鏈待核，可能與舊mirror同project，不以三schema推三project。獨立observer既有refresh token方案已實作但無實際credential/remote probe；官方scripts.run須API executable及共用Cloud project，與目前舊project零versioned部署要求有架構衝突，不以廣scope/deployment補洞。研究/實作可驗證的一次性owner cutover停機保全、不可寫retired source/部署消除及獨立live REST/source漂移重驗路線；是否替換live trigger freshness須明確核准且維持七閘門、不偽造trigger/roster，現行gate保持。並行推進W4真實合成隔離及W6 Drive直接閱讀/家庭全文、RAW版本化保全替代；不重做Git已驗證交易與renderPin，容量未達標。W5正式遠端CAS/Drive、W6真實AI、W7正式main發布/一次原地部署仍待；native血緣、未知PENDING、4索引literal、675歷史相容保留。三舊排程維持，Full Delta停用待獨立核實；不新增runtime OAuth、不自動mint grant、不送作者真實資料至validation ref、不復舊S3/auto02、不安裝中間版。

### 全程交付規劃（七個工作包，不是七輪聊天）

| 工作包 | 階段與狀態 | 尚需完成 | 退出條件 |
|---|---|---|---|
| W1 真實雙向引擎與原生格式 | U1/U2／PARTIAL | 純文字12階段與native/RAW建立、富Markdown同ID六階段GAS候選接合及模擬回歸已實作；既有單層清單/HTTPS連結標籤受限patch、圖片證據與native反向hold已接合；獨立structured及內嵌圖合成GAS候選與mock已接合；受限巢狀無序與平層十進位編號patch已接合；受限表格cell patch與獨立list GAS候選、native證據分層已接合；table專屬六階段GAS候選已接合；main-only GraphQL expectedHeadOid CAS、author native/RAW provider組合、同一journal原件與response收據、獨立release與live reader候選已實作；GAS transport與現行私人backing候選已接；歷史archive witness與GAS原件接線、Git歷史操作恢復已驗證；獨立七閘門receipt/source/legacy roster核驗候選、統一內部runtime及mutation前全重驗已接；跨專案REST只讀、principal probe/封閉roster組合已接；尚需真實credential/remote probe及state preservation inspectors與正式啟用、真實provider原生保全/修訂、實際table匯入與附件原始bytes證據、RAW原子條件或正式保全例外、正式runtime及W4 | 可執行隔離雲端writer與讀回工具；競爭、失敗、衝突及原件保全有回歸；真實雲端證據另於W4取得 |
| W2 工作區自動管理 | U2／PARTIAL | direct metadata配對、私人持久決策佇列、精確bytes共同表示基線及跨user/visible/shared例外清冊已接合停用候選；六階段有界停用協調器、現行根政策批次私人重驗已接合；合成queued writer及共用預留ID目錄建立已接入；根替換私人核准/重建、多層目錄DAG預覽/積壓、作品索引閱讀待核訊號已接合；分支多層folder DAG隔離候選已接合；身分批次等值重驗、一般folder writer核心與唯讀live probe已接合；一般多層folder provider隔離候選、author private dispatch preview/main scope與十階段停用協調器已接；private admission、author journal及PREPARED/PENDING/READBACK/PROMOTED共同基線與兩store恢復、main-bound provider組合已實作；後續版本歷史基線恢復與私人conflict/RAW反向雙表示保全已接；PREPARED撤銷、未知PENDING私人雙版保全、Git歷史恢復、有界輪轉及私人通知已驗證；統一內部wheel/盤點/author/folder接合已通過CI；Git衍生閱讀adapter、獨立W6候選入口與renderPin metadata增量已接；尚需Drive/家庭閱讀adapter、真實隔離雲端、正式runtime啟用、缺證PENDING最終處置及正式授權、實際全Drive/血緣、索引閱讀通知與積壓；移除auto02常態路由 | 可重跑增量接管及全域發現；明確創作直接落正確目錄；未授權不外流；不需逐作手動設定 |
| W3 GitHub與Drive批次整治工具 | U1/U2／PARTIAL | 5250完整文本/157差分與37錨點實掃，66混合角色、32現行導航缺鏈歷史pin候選、4程式literal來源索引再生成方案、675歷史相容讀路徑、275搬移及138引用精確回滾、W5整樹持久交易與本地真實Git CAS接收端已驗；尚需正式遷移後衍生重建、實際歷史導航閱讀、Drive血緣及受控CAS | 以分類器、路徑映射與批次驗證產出可執行可逆方案；活動影響已處理，歷史原件精確保留，未決例外有原因與下一個可執行處置；不以歷史未解析數量清零作開發前置 |
| W4 真實雲端隔離驗收 | U3／NOT_PASSED | 原生Docs、Markdown/TXT、圖片/附件、同檔雙向、新作、競爭/衝突、恢復、重跑、權限、讀回和真實延遲/積壓 | 真實隔離雲端有雙向原件/版本/格式證據，無正式資料被改動 |
| W5 正式資料整理與遷移 | U3／NOT_APPLIED | 獨立W5 grant及整樹CAS持久交易已接、本地Git實測通過；尚需釘最新main/Drive、既有未同步新稿保全、所有舊writer實際停機排空、作者授權、正式GitHub transport與Drive CAS/讀回（獨立Git整樹readback已實作）、相容導航和索引 | 已授權遷移的實際兩端樹、內容、版本、連結及恢復證據一致；無未解釋缺漏；失敗可保留新稿後回滾 |
| W6 ChatGPT與Gemini真實使用 | U3/U4／NOT_PASSED | 真實AI讀取/保存/索引/家庭全文與閱讀驗收；固定main分卷生成阻塞已修復、獨立W6 Git衍生入口已接；需Drive實際分卷與AI全文閱讀驗收，保留作者最新改動 | 實際Gemini與ChatGPT驗收成功，不以規則存在或人工回補代替 |
| W7 正式發布、一次原地部署、切換 | U4／NOT_RELEASED | 正式main發布清冊、完整部署包/自動初始化、作者必要OAuth及同一V6專案原地更新、live source/trigger讀回、全庫驗收、唯一writer切換及舊系統退役 | 所有適用SYNC_FULL_GOAL_GATE、SYNC_READING_QUALITY_GATE、FAMILY_FULL_MERGE_GATE及安全/真實效能通過後才啟用；舊排程停用與恢復路徑實證 |

W1–W3 優先，以相連的實質功能整批完成；安全的唯讀、隔離驗證與工具施工可並行。W4 真實隔離雲端驗收在正式破壞性遷移 W5 前完成。W5–W7 按授權、原件保全及實際停機排空分階段；不能為了簡化施工而提前停掉仍需使用的舊同步。最終作者必要帳號操作集中在一次部署流程，避免反覆安裝中間版本。待辦的具體依賴或狀態有新證據時主動修訂這個表及台帳，不另造一套總規劃。

### 本批舊狀態保全清冊、獨立refresh與閱讀增量（候選，硬停用）
- `workspace_provider.js`：三種legacy schema分別處理，V3映射/watch/reversePending/candidates/routes/errors與未完成discovery，舊mirror manifest/queue/歷史，Full Delta property/immutable plan/cursor。已知原件及記錄版本去重列清冊；coverage須獨立原件、私有備份、版本血緣實際證據，未知保全不視為完成。實際Drive readSource/meta/ACL adapter、固定state bytes SHA與前後version、owner核准scope、principal property commitment（V3 NOVEL_SYNC_STATE_ID及Full Delta NOVEL_FULL_DELTA_V1）接合；穩定principal scope允許後續新鮮probe，不需按時間重新核准。直接census14、adapter8通過；真正原件/歷史備份inspector與分批持久收據尚待。
- 實際Drive只讀：依V3備份設定的control parent與直接分頁找回 `NOVEL_BIDIRECTIONAL_V1/state.json`，精確名稱搜尋漏掉raw JSON，不能以空結果判不存在。完整原檔4,981,228 bytes，修改UTC 08:08:58.739，5550 mappings、6147 watch、1624 candidates、43 routes、2 reversePending、392 errors（389 git:path），discovery未完成（queue1），lastRun FAILED；state內controlFolder符合實際父層。以固定候選原始函式（4203字元，FNV source fingerprint 239f733c匹配）在私人本地Node執行，7735去重ID、42 WATCH_PENDING、1 MISSING_REVIEW、2 DRIVE_ERROR、1 DISCOVERY_ERROR，hold DISCOVERY_INCOMPLETE/UNRESOLVED_ERROR。舊mirror依repo設定root直讀 `_GITHUB_SYNC_STATE.json` 593618 bytes、UTC 07:25:50.780、1315 mappings（1306 CURRENT/9 ARCHIVED），pending/quickPending/deferred皆0；同分類器1315 ID與9 MIRROR_PENDING、歷史hold。此為實際checkpoint資料分類，非live project pointer/版本穩定性/停止排空或原件保全證明；0私人ID/原文/credential/私人state hash公開。Full Delta三份13250字元備份再次一致，指標NOVEL_FULL_DELTA_V1、NOVEL_OLD_SAFE_BACKUP_V1；備份提示可與舊mirror共project，實際cursor與plan/raw/receipts仍待。
- `workspace_owner_observer.cjs`：owner側已有獨立唯讀refresh grant自動交換/緩存，精確REST scopes、並行去重、期限及revocation/credential變動hold，禁止擴scope、redirect、輸出secret；HTTP mock refresh9、REST8。真實credential/remote probe/自動bridge未配置，非live驗收。官方 https://developers.google.com/identity/protocols/oauth2/web-server 。提前確認 https://developers.google.com/apps-script/api/how-tos/execute 及 https://developers.google.com/apps-script/api/reference/rest/v1/scripts/run ：遠端probe的scripts.run需API executable、共用Cloud project與程式scope，和目前legacy零versioned部署要求有衝突；不擴scope或建立額外可寫部署。後續評估一次性owner核准完整停機/備份/不可寫retired source與持續獨立REST驗證的架構，保持真實roster證據與現行七閘門，任何替代閘門不得自行放行。
- `reading.js` / `placement_journal.js`：renderPin固定renderer/sourcePath/kind/roles；原稿Git blob、穩定閱讀入口、全部immutable volume blob/size、policy與journal前後一致時，metadata-only不下載原稿、不重渲染、不寫入；policy變化或舊收據缺pin須完整重現同bytes才私有attest，不改原收據；索引不列未驗證規格或損壞volume。直接publisher7/paged24，新增3個paged與1個journal檢查。Drive/家庭實際閱讀及大檔增量仍待。
- 候選 `53421729f714c24f5c72a3b215ac45901e069dda`；[CI 49495792229](https://github.com/Secileya/Novel/actions/runs/49495792229) offline/family-chain均success，70模組3329（相對3303新增26），packageTests22，package SHA256 `13d5ba84da450918399987511e0e2536f0690794de9faace15801eba0ae0ea2b`。中間3324完整CI成功；49495657252 offline成功但family-chain取消，不計完整。固定main `204bee28c3b37d6c424147a9cfdb6ec664908424`，5603 blobs、5250全掃0跳過、64新增93修改0刪除、157變動文本37錨點、275搬移0碰撞、8文件138修正675歷史hold；local CAS14成功，原樹/回滾樹 `0fdf08dd04222cb72b3fb81fec383fca862467fa`；家庭29卷267索引5歷史卷、4真實靜態來源與6 browser smoke通過。MAIN_REQUIRED_SOURCE_PENDING（101必需3 exact/98 missing）、3個容量模擬情境不達標，非真實雲端配額。W4–W7未通過。0正式小說/Drive寫入、授權/部署/trigger變更。
- 台帳提交 `8f0fa54c4524a07283112fe01c6585c971669885` 已精確讀回。

### 本批跨專案唯讀觀察與獨立Git讀回（候選，硬停用）
- `workspace_provider.js`：新增同一有界REST generator與GAS只讀adapter，實讀project/content/deployments/processes，雙次source/部署/非終止process分頁，涵蓋RUNNING/PAUSED/DELAYED/UNKNOWN/UNSPECIFIED、無時間或handler過濾，拒絕錯誤/漏頁/漂移/超時。直接13項通過；明確只回部分證據，不從空process推導全部trigger/待處理保全。
- `workspace_owner_observer.cjs`：owner側固定Google HTTPS GET、獨立credential slot、明確owner核准seal及private scope、120秒聚合、禁止redirect、bounded body/timeout、輸出repo外0600檔、無token/原碼內容/授權；8項HTTP mock測試通過。實際雲端token及合法專案範圍尚待owner側接線；不要求現在操作或中間安裝。
- 本地project/principal probe雙快照trigger、Script/UserProperties digest、effective principal及challenge；封閉roster組合器要求每個已核准project/principal實際readback，舊project再讀REST source/deployments/processes，與獨立state/backup/pending inspector精確結合。直接15項；缺任何真實adapter即hold，不能接受任意PASS。Session身分不可見時hold，不新增runtime OAuth。尚需真正remote probe與專案別保全 inspector，及可持續自動更新的合法observer credential；不可把每120秒手動操作設為正式運行條件。
- 既有Stingray Drive連線只讀查詢Apps Script MIME結果0，未取得可用project清冊，亦不代表沒有bound script/其他principal。實際讀回V3備份 `V3_部署驗收版_Code.gs.txt` 93005字元1454行：`nsLoad_`從實際project的`NOVEL_SYNC_STATE_ID`取state；`nsRun_`先查`NOVEL_V3_RUNTIME_ENABLED`再鎖，單純pause flag非排空證據；`NOVEL_REVERSE_MAPPINGS`、reversePending/watch/candidates/routes/errors/discovery為後續保全依據。同名state.json查詢0，不猜ID；備份不等於目前已安裝source。未公開私人ID/原文/credentials。官方契約：https://developers.google.com/apps-script/api/reference/rest/v1/processes/listScriptProcesses 、https://developers.google.com/apps-script/api/reference/rest/v1/processes 、https://developers.google.com/apps-script/api/reference/rest/v1/projects/deployments/list 、https://developers.google.com/apps-script/reference/script/script-app#getProjectTriggers()。
- 獨立W5 Git provider inspector直接核對main ref、commit/tree/唯一parent、完整非截斷recursive tree、275 immutable archive搬移與核准plan seal；10項直接驗證。接入實際本地Git接收端獨立readback，包含丟失回應與persisted journal恢復；14項實際local CAS通過。此為Git component，不是完整W5通過；正式遠端/Drive未寫。main發布清冊新增observer與遷移工具的必要source。
- 候選 `8c577a9a0bee594295be99d32f1fd430bf4b79e7`；[CI 49492373640](https://github.com/Secileya/Novel/actions/runs/49492373640) offline/family-chain均success，70模組3303（相對3265新增38）、packageTests22、owner REST mock8；候選包SHA256 `0a4d7d6c5cc399c245db86ca4ee65f2d684968357bee8d421b1f9c96a811363e`。中間3293完整CI成功。固定main `39da7daf9371bdf774755b4751d2b4743ccab486`，5601 blobs、5248全掃0跳過，62新增93修改0刪除、155變動文字37錨點，275搬移0碰撞、8文件138修正675歷史保全；實際local CAS原樹/回滾樹 `c7314e461304039b4060bb263756ee6a5b82d53d`、候選 `65010dac656eeb3fe801579d9e486a4126e8e1ad`，家庭29卷267索引5歷史卷及既有閱讀測試通過。MAIN_REQUIRED_SOURCE_PENDING、真實容量、W4–W7仍待；0正式小說/Drive寫入、grant/部署/觸發器變更。
- 台帳提交 `0f516f9b5e7e136fe140a59fd8bd3a0776c97bd8` 已精確讀回。

### 本批獨立階段執行、整樹CAS與部署身分修復（候選，硬停用）
- `workspace_provider.js`：W5/W6獨立sealed phase grant與GAS authority入口；固定階段、scope、operationSeal、root、source、baseline manifest與期限，獨立inspectPhase和live roster實證；W5需W4、W6需W4/W5，不借用最終release；18項直接驗證。仍須真實observer/inspectors，不自行mint grant。
- `reading.js` / `workspace_coordinator.js`：獨立停用W6 Git衍生入口與專用grant/cursor，完整固定遷移樹比較，僅核准衍生新增/受管理更新，不准作者原件、其他路徑、刪除或非regular file；沿既有journal/CAS/讀回。grant11、tree8直接驗證；Drive、家庭全文及真實AI未驗收。
- `rehearse_workspace_migration.cjs` / `workspace_migration_cas.cjs` / `workspace_provider.js`：重新從固定樹產生plan、核對精確搬移目的及patch資格，實作W5整樹交易PENDING/VERIFIED、獨立phase核驗及exact expected ref CAS。直接9項；CI以實際main內容在本地Git接收端與磁碟journal執行13項，競爭拒絕、丟失回應後精確讀回不重送、回滾以新commit恢復精確原樹、後續HEAD禁止回滾。非正式GitHub remote/Drive寫入，phase證據為合成。固定main `3ca75a66bfb2ea4a557af88ed194370f124709c2`，5600 blobs、5247文字全掃0跳過，275搬移0碰撞、8文件138修正、675歷史保全hold；manifest SHA256 `2fc3229b319b745a28318c99f04008364c2bf9e4ade498d2567dead46c9d32b8`；原樹/回滾樹 `09f8c06eeac2dd500112c377632cebca554ac78d`，候選樹 `fc7c4f9c02ea38d88eda0a99eb1bcc47c98600fa`。一項直接W5測試key排序斷言失敗已修正再提交。
- 部署契約修復：原live verifier要求單一Code，與真實Code1/2/3部署包不相容；現在重組code、驗證三分片完整集合、sourceCommit header、規範化manifest、normalized fileSet SHA256，拒絕缺/多/重複/變造分片與舊單片；upgrade工具接受REST大寫及Drive import小寫enum，REST送出大寫，禁止redirect。receipt28/live24、實際生成包對接4項、upgrade mock15通過，不新增runtime OAuth。
- 候選 `9f9d5db31c0c9b2b39b8cb64f190a2efb20e1d55`；[CI 49490417445](https://github.com/Secileya/Novel/actions/runs/49490417445) offline/family-chain均success，70模組3265（相對3216新增49），packageTests22，package SHA256 `1911044de7485dcf4f366ae50725768bd66167de435af4f53817dfe86d180c53`；canonical manifest SHA256 `976897a5ae1a8f714b0b088f3ea4a042a5819703c5cfde71d273f3aa89a4ad9a`；normalized fileSet SHA256 `06ea1a0469da1ebcc3ced0a44c877a3eee83b07951bde66e76de3448c22cee25`。中間3245、3254完整CI成功。固定main差分61新增93修改0刪除、154變動文字37錨點0跳過；家庭29卷267索引歷史5卷、四類靜態閱讀及browser smoke通過。MAIN_REQUIRED_SOURCE_PENDING仍在，容量診斷未達標，未驗真實配額。W4–W7未通過；正式GitHub CAS transport、Drive遷移、獨立observer/inspectors仍待。0正式小說/Drive寫入、授權/部署/trigger變更。
- 台帳提交 `de26bd8816f11f60d173bd9cca087ad6b9868c45` 已精確讀回。

### 本批分階段前置驗證、唯讀盤點與Git衍生adapter（候選，硬停用）
- 前置證據與live verifier：`workspace_provider.js` / `workspace_sync_core.js` 實作W5僅需W4、W6需W4/W5精確獨立receipt集合；允許前置部分index，最終七閘門不變。零workspace writer/零本地trigger且舊writer已獨立停機排空是前置驗證，不可借用正式單writer權限；時間freshness、source/manifest、ACL、實際inspector、receipt digest均保持。直接phase20/receipts23/live22；完整CI成功。階段grant與W5/W6 mutation入口尚待接合。
- `workspace_coordinator.js` / `workspace_decision_queue.js`：停用V6的 `novelV6WorkspacePreactivationReadStep` 依既有獨立私人讀grant、root/policy/token/exclusion及lease，實際GAS的user/shared/visible盤點、pair、exception、queue、identity、folder唯讀預覽、dispatch preview；無最終release即可做前置私人規劃，禁止author admission/provider及folder create，即使殘留grant也不接。直接metadata fence16項；首輪獨立測試漏載root_review依賴，補齊後通過。未在真實GAS執行。
- `forward_git.js` V6共用writer依GitHub GraphQL CommittableBranch schema修正錯誤 `refName` 為 `branchName`，保留expectedHeadOid及原blob核對；重現舊schema測試錯誤後16/16，新增獨立beforeCommit authority及撤銷重驗後18/18。官方 https://docs.github.com/en/graphql/reference/git#committablebranch 。未送真實GraphQL mutation。
- `reading.js` / `workspace_coordinator.js`：將Git衍生READING接入統一wheel；獨立 `WORKSPACE_GITHUB_DERIVED_ONLY_V1` grant固定writer/binding/policy/root及已核准reading policy pin，公開來源限定、來源原件/他作/不符MIME或volume更新拒絕，沿既有分卷/索引、固定blob及private placement journal、持久游標、CAS與讀回；每次mutation前重新核對release、policy與claim，不啟用舊source writer、不自行初始化journal。直接grant8/8，完整回歸。此為最終release候選內的Git adapter；獨立W6前置執行入口、Drive/家庭全文及真實配額/雲端驗收未完成。
- 候選 `42ca403e3bd299feb2d4399a176e9ec38712cc82`；[CI 49487644179](https://github.com/Secileya/Novel/actions/runs/49487644179) offline/family-chain均success，70模組3216（相對3186新增30），package SHA256 `2ce202a401023fec85d42200f9052a68649a8bce8602b4fa4769aafa70822b91`，packageTests22，未授權/未部署。中間CI 49486709940、49486958888、49487418646均成功。固定main `0f9357b2092aa56e7e0b288b6598366dc39074b2`，5598 blobs，59新增93修改0刪除，152變動文字37錨點0跳過，275搬移0碰撞；家庭29卷267索引5歷史卷精確，4類真實來源靜態閱讀、6項browser smoke通過，非Drive/AI驗收。MAIN_REQUIRED_SOURCE_PENDING仍在；容量診斷仍未達標，不以CI代替真實配額。0正式小說/Drive寫入、0授權/部署/觸發器更動。
- 台帳提交 `3e071db1e3a390afe82f2114bab2fa4089fa584f` 已精確讀回。

### 本批部署可行性與衍生隔離修復（候選，硬停用）
- `c70a80375165712f375bd2a5b150a0da15f74a4d` 修復live release verifier在遠端讀取前取now造成真實新觀察誤判future；全次120秒、個別舊writer freshness與時計倒退拒絕。直接17/17，重現舊錯誤；CI 49483448620雙組success。
- 五模組封住精確 `衍生閱讀` 路徑component：core、pair、dispatch scope/route/舊intent、folder pending/provider、new-file。Git衍生及未tag Drive衍生目錄保持REVIEW不入author或folder候選；普通檔名含該詞仍可同步。直接pair26、folder adapter10、new-file guard1通過。
- 候選 `24768dd5fecdf854754613872ce2c32feff65478`；[CI 49483840943](https://github.com/Secileya/Novel/actions/runs/49483840943) 雙組success，70模組3186，package SHA256 `4b4404bc04b67f8a123974ef7ec4190444faa7974f07f8a6f8b4da92723eb65f`，未授權/未部署。固定main `70f469bbbe02708ca06e9538f2ed6bb0a8b2cd0a` 家庭29卷、267索引、5歷史卷、四類真實來源靜態閱讀、桌面手機6項browser smoke均通過，非Drive/AI驗收。
- 工程決策：W4隔離、W5獨立遷移、W6唯讀/derived-only、W7全閘門啟用分離，避免最終啟用授權循環依賴。Google `getProjectTriggers()` 只見當前使用者/專案，採已知相關writer完整封閉roster與獨立跨專案停機排空證據；不擴OAuth，不把mock/旗標當實證。分階段接線與真實observer未完成；native原始血緣、RAW無CAS及未知操作仍hold。正式資料寫入0，未更動觸發器與舊排程。

### 本批W1/W2 發布證據、統一runtime、資料夾接線及有界重驗（候選，硬停用）
- 最新候選源碼 `647bfaa7538015fa9610073aed504f746d8d217d`；[完整CI 49481169243](https://github.com/Secileya/Novel/actions/runs/49481169243) offline/family-chain均success，70模組3176整合檢查（相對3104新增72），候選package SHA256 `69fa806e216142a8bce72bd31e1db9598497c1e9ebb0cc0f838358273ff9297a`，未授權/未部署。固定提交直接原始碼360焦點全通過：dispatch89、queue35、identity18、reader30、author16、driveCreate12、mainGit21、transport21、backing13、archive8、work12、notice23、receipts17、live12、metadata11、wheel12、folder10。相對3104源碼8模組+468/-31。中間3153與3163完整CI通過；49481026866因批次讀取器多餘區塊括號失敗，已修正並由3176完整CI取代，不將失敗列為通過。
- `workspace_provider.js` / `workspace_dispatch_preview.js`：獨立七閘門owner-only私有receipt index與實際bytes/version/ACL/artifact digest核驗；完整批次前後binding重驗，各receipt仍精確讀回，必須由外部真實gate inspector獨立核驗，不接受封存PASS旗標。Apps Script現行Code及規範化manifest只讀SHA256驗證；需另有已授權script observer，不擴OAuth。舊writer須跨project/principal完整獨立roster、精確source/state、120秒內停止/排空證據；本地唯一clock trigger不代表舊writer已停。實際跨專案observer及七個gate inspectors證據來源仍待。
- `workspace_coordinator.js` / `runtime.gs` / pair/exception/queue：內部unified runtime持久wheel/claim/cooldown，單次一lane，現有user/shared/visible盤點、配對、例外、queue、identity、author、folder共用；每一child持續核對claim與scope，禁止舊mirror/auto02混行。READING lane仍回明確ADAPTER_REQUIRED；正式scheduled entrypoint遇unified marker硬拒絕，未設定marker/安裝/啟用。
- `workspace_folder_writer.js` / queue/runtime：獨立folder create-only grant及author source scope allowDriveCreate、相對路徑prefix、保護目錄排除、持久reserved ID/intent、精確metadata、父層與同名absence重驗，真正create前完整release重驗，再重觀測；重跑用同一reserved ID。無獨立folder grant時仍走唯讀預覽，無自動mint。GAS服務程式與mock已接，非W4真實雲端。
- author mutation：操作內60秒read-release session，固定intent及grant/evidence/property/claim fence，過期/撤銷/變更fail closed；GraphQL/Docs/Drive三種mutation前重新執行全部release驗證、再確認兩端未變與PENDING plan。七receipt批次減少重複binding讀取，未聲稱真實服務延遲/配額通過。未知結果不重送；RAW無CAS及native原始圖像bytes未證的hold不解除。
- 同CI固定main `1daf3bad8e54952fce3336c2881b7ae2115eb997`：5595 blobs，對深度基線56新增93修改0刪除，149變動文字/37錨點、0跳過、275搬移0碰撞；家庭29卷+導航、267索引、5歷史卷及master SHA256 `af54a11ac6ff197e375d8867b9e1bc7945986b6a9868fe768b7123c622603071` 精確Git驗證；四來源靜態閱讀重建及6項桌面/手機browser smoke成功，非人眼完整驗收、真實Drive/AI。保存前main `054aa5724c62313870139aa7021512a5cd0d56d2` 對全掃pin4新增28修改0刪除（metadata比較）。保留5238全掃/138patch/675hold及rollback。
- 官方契約： https://developers.google.com/apps-script/api/reference/rest/v1/projects/getContent 、https://developers.google.com/apps-script/reference/script/script-app#getProjectTriggers() 、https://developers.google.com/workspace/drive/api/guides/manage-uploads 、https://developers.google.com/workspace/drive/api/reference/rest/v3/files/generateIds 。0正式小說/Drive寫入、0正式授權、0部署/觸發器變更；W4–W7未完成；衍生閱讀、實際獨立observer/inspectors、真實配額仍阻擋正式啟用。

### 本批W1/W2 原生GAS歷史接線、有界輪轉、私人通知及Git歷史恢復（候選，硬停用）
- 最新候選源碼 `3b8274dacc0ee1ba9305221a145935343502e5a6`；[完整CI 49476538914](https://github.com/Secileya/Novel/actions/runs/49476538914) offline/family-chain均success，70模組3104整合檢查（相對3049新增55，3062新增42），候選package SHA256 `b44d54f420a45604bfaf4c554859d6d409331aedb0af564f3d14d55d26cd6312`，未授權/未部署。固定提交原始碼288焦點全通過：dispatch82、queue35、identity18、reader30、author16、driveCreate12、mainGit21、transport18、backing13、archive8、work12、notice23。相對3049基線4模組+416/-44。中間3070/3082完整CI成功；3094 offline成功但family-chain被較新run取消，未當成完整驗收，已由3104完整CI取代。
- `workspace_provider.js`：`createV6WorkspaceAuthorNativeArchive` / `novelV6WorkspaceAuthorNativeArchive_` 接既有owner-only native/evidence/transfer journals、逐次原件準備、同一author journal的舊證據digest、獨立live/archived witness；每輪最多一項原生準備task，PENDING不重新抓取現版作舊版證明。原始上傳bytes未證時不放行native圖片，API可列舉版本歷史與完整歷史分開。實際GAS service code已接共用交易候選，但未實際執行雲端、未核真實配額。
- `runV6WorkspaceAuthorWorkStep` / `novelV6WorkspaceAuthorWorkStep_`：私人持久游標交替優先PENDING與全佇列，每次至多一筆，先記游標、再讓子交易獨立核驗release，失效row scope跳過，配額不足不消耗游標，選取的operation key必須仍一致；無觸發器或正式runtime啟動入口，不能替代W4–W7實證。
- `notice.gs` / `workspace_decision_queue.js`：接現有owner-only通知匣，從當前固定清冊及author journal計數未知PENDING/READBACK、衝突、身分/scope、RAW反向hold，持久去重；舊通知編碼可讀，無路徑/原文/ID或外寄。單檔成功/空佇列/已保存雙版不自動解除未決通知；須完整同scope解除證據。
- `workspace_provider.js` / `workspace_dispatch_preview.js`：Git main丟失回應後即使HEAD已前進，可在32層有界單父歷史查找原操作key、原parent、exact tree delta及歷史blob位元組；當前HEAD/兩端觀察需一致，原preflight/preservation重驗。後續同ID較新Drive版本與後續Git leaf不覆蓋，建立已證歷史共同基線，沿既有promotion重排新稿；merge、改寫、超界、同版本不同內容、ID改變或任何缺證仍hold，Docs/Drive未知結果不套用Git證明。
- 同CI固定main `ea851c3529f958132fa63f5cbe901b23e77cb00c`：5593 blobs，相對深度基線54新增92修改0刪除，146變動文字/37錨點、0跳過、275搬移0碰撞；相對前次全掃2新增25修改（metadata比較）。家庭29卷+導航、267索引、5歷史卷及master SHA256 `af54a11ac6ff197e375d8867b9e1bc7945986b6a9868fe768b7123c622603071` 精確Git驗證；4來源靜態閱讀重建及本地browser layout smoke成功，非真實Drive/AI/全量視覺驗收。保留5238全掃/138patch/675hold/rollback。
- 正式release實際receipt verifier、統一正式runtime/盤點/資料夾/閱讀調度、真實GAS服務配額與延遲、W4–W7尚未完成。0正式小說或Drive寫入、0正式授權、0部署/觸發器變更。前述原生與歷史恢復獨立測試曾遇缺載共用函式，補齊正式依賴後測試及完整CI均通過；不將失敗的測試執行當驗收。

### 本批W1/W2 未送出撤銷、未知PENDING保全及歷史原生證據重驗（候選，硬停用）
- 候選源碼 `2dd1715a380b9ec50908192092b6c00a34836f19`；[完整CI 49475185593](https://github.com/Secileya/Novel/actions/runs/49475185593) offline/family-chain均success，70模組3062整合檢查（相對3049新增13），package SHA256 `054b53a85a9617c3a2471c118f2652dc3996df0692985939cf06ab7c1260c5aa`，未授權/未部署。前輪未交接的兩個源碼提交 `08793282`、`41a8354f` 已納入本次CI；前輪dispatch66項直接焦點測試通過。
- `workspace_dispatch_preview.js`：PREPARED雙次一致重觀察、未送出證據及不可變撤銷收據，解除佇列鎖並保留原備份/原基線/歷史；無法確定的PENDING不可撤銷或重送。PENDING可直接按最新固定清冊保存當前兩端私人表示並連結原操作收據（若僅一端存在則保存該端），不判定結果、不改基線、不解除鎖；scope/identity漂移仍hold。
- `workspace_provider.js`：`createV6WorkspaceNativeWitness.verifyArchived` 只讀舊版已封存結構、原生copy、已驗證圖像bytes、可用版本及DOCX receipts，重算相同歷史digest；不讀現版原件或重抓舊圖片URL。測試覆蓋現版已改、圖像竄改、copy版本變更、錯誤digest、撤銷核准。author mutation明確拒絕無原始上傳bytes血緣的圖片，不把rendered bytes或可列舉API歷史視為完整原件歷史。
- 既有GAS原件工作器及歷史witness尚待實際接線，正式runtime及獨立release驗證尚未接入。上一輪與本輪開發中個別直讀JS的依賴載入失敗未計為通過；完整CI已涵蓋正式提交的所有模組。未知PENDING雙保全不等於安全結案。無正式雲端驗收、原件寫入、授權或部署。
- 同CI固定main `5b96f89c264451d718835ce9cde4b8930d0e5dd7`：5593 blobs，相對深度基線54新增92修改0刪除，146變動文字/37錨點、0跳過、275搬移0碰撞；家庭29卷+導航、267索引、5歷史卷、master SHA256 `af54a11ac6ff197e375d8867b9e1bc7945986b6a9868fe768b7123c622603071` 精確Git驗證；4來源靜態閱讀重建通過，非真實Drive/AI/視覺驗收。保留先前5238全掃、138patch、675hold與精確rollback證據。

### 本批W1/W2 GAS transport、歷史基線恢復及私人衝突保全（候選，硬停用）
- 候選源碼 `d66ec2a85b0c05a9fdccb0dfd71c0e16bd107160`；[完整CI 49460323384](https://github.com/Secileya/Novel/actions/runs/49460323384) offline/family-chain均success，70模組3049整合檢查（新增42），package SHA256 `7350e75f01115983bf5f1ea1516a03ff9c6f669531b032152afdf155b1d6e8b3`，未授權/未部署。固定提交直接JS 215焦點通過（dispatch58、queue35、identity18、reader30、author16、driveCreate12、mainGit15、transport18、backing13）；外部服務模擬。相對上次正式候選僅3個既有模組，+361/-15。
- `workspace_provider.js`：實際GAS service binding候選，固定 api.github.com/graphql main single-path expectedHeadOid CAS、Docs requiredRevisionId同ID patch重新計畫、Drive RAW reserved ID/native import；精確payload、journal PENDING、live scope/release、單次送出、固定host/無redirect、signed bytes、budget及讀回。拒任意REST寫入/validation ref、額外path、範圍漂移、ACL變更、ID碰撞。讀回接live reader，候選組合只在locked journal與獨立release核驗後構造。官方契約：https://docs.github.com/en/graphql/reference/commits 、https://developers.google.com/workspace/docs/api/reference/rest/v1/documents/batchUpdate 、https://developers.google.com/workspace/drive/api/guides/manage-uploads 。未實際向雲端發mutation。
- `novelV6WorkspaceAuthorGasCandidate_` / `createV6WorkspaceAuthorBacking`：接既有 `novelV5PrivateIO_`、`novelV6GasPrivateIO_`、完整分頁目錄/owner-only讀回、transfer/placement/現行policyPin及excluded IDs。版本與journal folder必須是既有核定私人儲存、不同於工作區及舊mirror；無grant mint或runtime callsite。關鍵私人儲存/版本邊界重查ACL，減少live reader重複root掃描；真實配額、live source/trigger及release receipt adapter仍待。
- `workspace_dispatch_preview.js` / `workspace_decision_queue.js`：已驗證READBACK可用歷史共同基線恢復後續同ID較新Drive版本/有祖先證據Git版本；先持久queue marker、settle journal再重觀察，不覆蓋新稿。初版恢復測試發現舊Git清冊可被誤判新版本，已加bounded Git ancestry（32預設/64上限）及測試；同版本不同bytes、未核祖先、身分變動或未知PENDING保持hold。PREPARED撤銷、未知PENDING安全回復尚待。
- `runV6WorkspacePrivateHoldPreservation`：私人conflict與RAW reverse保留兩端精確表示bytes、持久保全receipt、既有private transfer儲存及獨立hold journal，已接停用dispatch coordinator；重跑不重複，不需要公開grant、不改基線、不選winner。原生表示雙保全不聲稱native原件/附件/版本血緣完整；仍須實際native archive witness、家庭全文合併/閱讀及通知後續接線。RAW既有更新無CAS仍hold。
- 同一CI固定main `f865afa470c6c73b4dd9326dc3a3d6299aecf0ed`：5591 blobs、相對深度基線52新增91修改0刪除、143變動文字/37錨點、0跳過、275搬移0碰撞；相對前次全掃pin 18修改0新增/刪除。家庭29卷+導航、267索引、歷史五卷與master SHA256 `af54a11ac6ff197e375d8867b9e1bc7945986b6a9868fe768b7123c622603071` 精確Git驗證；4來源靜態閱讀重建通過，visual/cloud/independent AI retrieval皆未驗收。保留先前5238全文掃描、138引用patch、675hold及rollback證據。
- 0正式小說/Drive寫入、0實際發布授權、遷移、觸發器變更或部署；W4–W7未完成。正式GAS transport有實際service code但只做mock測試，無已安裝入口；不能把其存在當真實雙向雲端驗收。

### 本批W1/W2作者provider、原件journal、基線promotion及release閘門（硬停用，未部署）
- 候選源碼 `b3f36c4dd5400a788a22c1859473306f4dc0a536`；[完整CI 49458083166](https://github.com/Secileya/Novel/actions/runs/49458083166) offline/family-chain均success，70模組3007整合檢查（新增45），package SHA256 `2ab44336feaef53585fecf2826577c91a0e62e250afbc6d66e651f3db2243aef`，非發布。固定提交直接JS焦點173全部通過（dispatch51、queue35、identity18、reader26、authorProviders16、driveCreate12、mainGit15）；外部服務為mock。上一批替代CI 49456609443亦已確認兩job success。
- `workspace_dispatch_preview.js` / `workspace_decision_queue.js` / `workspace_identity_review.js`：READBACK→PROMOTED只在刷新catalog、精確雙端bytes與原operation receipt核驗後進入原私人queue；先持久queue marker再settle author journal，模擬兩store中斷可重跑不重送。未決交易阻擋一般與identity baseline自行替換；新稿或scope/identity漂移hold，歷史marker保留。已接停用dispatch coordinator；未決變更後恢復仍待。
- `workspace_provider.js` / `workspace_new_file.js`：main-bound候選組合重用RAW reserved ID、native import結構讀回、Docs requiredRevisionId同ID更新、既有Git expectedHeadOid；作者新檔tags與synthetic技術件分離。私人原件version intent/verified及provider response均接同一author journal；寫後用已保存物件重新驗證舊bytes，不靠改過的來源。原生archive witness由獨立adapter提供，原始上傳bytes血緣尚未完成。16端到端mock焦點含缺W4禁止、RAW lost-response、native正規化hold、Docs revision receipt缺失hold、私有快照篡改。整合時版本號regex過度跳脫，已修正 `b1b3ab09fb8c179256b2a43fc63792388b318481` 並通過新CI。
- `v6WorkspaceAuthorReleaseCurrent`：獨立owner release seal、activation transition、W4–W7及full/reading/family gates各自實證receipt驗證；每次需live source/trigger、單writer與legacy仍停機排空證據；不自動發grant。14焦點。共用候選`runV6WorkspaceAuthorCandidate`不接GAS mutation入口；正式live evidence、transport及private archive adapter仍待。
- `createV6WorkspaceAuthorLiveReader`：重用既有owner/ancestry/完整siblings及pinned Git/Drive byte讀回，允許寫後HEAD/revision更新但拒絕非main、ACL漂移、衍生件與碰撞；7新增焦點。正式runtime尚未把該reader與實際transport接合。
- 同一CI固定main `cc8ac0f6fb2777d22b7a2f69dbd1e9d7ad78aab3`：5591 blobs、相對深度基線52新增91修改0刪除、143變動文字/37按需錨點、0跳過、275搬移0碰撞；相對前次全掃pin僅11修改，保留其他研究成果。家庭29卷+導航、267索引、歷史五卷及master SHA256 `af54a11ac6ff197e375d8867b9e1bc7945986b6a9868fe768b7123c622603071` 精確Git驗證，Drive/AI尚未驗收。先前5238全文掃描/138引用patch/精確rollback證據保留，沒有把本次差分當新全掃。
- 無正式小說/Drive寫入、無實際發布授權、遷移、觸發器變更或部署；W4–W7未完成。台帳首次較大寫入回傳錯誤，已以較小差分完成並精確讀回。

### 本批W1/W2正式author交易核心與main Git CAS候選（硬停用，未部署）
- 候選源碼 `ae988938f575c5e7b314d7648cec64605b4dbf0c`。正式私人queue依原候選/plan/grant/現場重驗進入ADMITTED；獨立author journal使用既有不可變checkpoint store，逐階段CAS讀回及receipt，PREPARED→PENDING→READBACK；獨立scope/release檢查、來源與雙版原件證據、同操作精確讀回後才有baseline candidate；不確定PENDING不重送。協調器只接admission，交易核心無正式入口。
- main-only Git候選採GitHub GraphQL createCommitOnBranch expectedHeadOid服務端原子條件，不把REST非force ref fast-forward當精確CAS；preflight純讀、無公開blob建立，dispatch要求持久PENDING；固定repo/ref、單一regular 100644檔、精確單路徑tree delta、operation message及來源hash讀回。若HEAD後移或操作無法證明則hold；不使用validation ref傳作者資料。官方契約 https://docs.github.com/en/graphql/reference/commits 及 https://docs.github.com/en/graphql/reference/git 。只有注入transport與mock，尚無正式GAS mutation adapter。
- [CI 49456038667](https://github.com/Secileya/Novel/actions/runs/49456038667) 固定 `f609a7d8437ae29b315e7773157a7ec86347eb41`，offline/family-chain均success，70模組2947整合檢查，候選package非授權；另直接重讀最新提交原始碼JS驗證97焦點（dispatch30、queue35、transition17、mainGit15；provider standalone用checkpoint canonical，合計新增30）。[最新整合CI 49456461188](https://github.com/Secileya/Novel/actions/runs/49456461188) offline success、70模組2962檢查、候選package SHA256 `3cb7195c19f40979a140ef2e86fab994fdedad3ef2f19cf4ed34aa7d78ef83c8`；family-chain cancelled（後續交接提交觸發concurrency）。[替代CI 49456609443](https://github.com/Secileya/Novel/actions/runs/49456609443) 固定 `3656721cb72f6d682b1c6d78a8d3a8793b933b52`，程式碼與最新候選相同，查核時執行中；交接狀態補記用skip ci避免再取消。
- main讀到 `6c65e6dbe8995bca547aa0549bd37a7a38bb0920`，相對上一批全掃pin 9修改、0新增/刪除，僅metadata差分，沒有宣稱已全掃新main。保留其他作者/研究提交；本輪僅開發工程碼及交接文件，0正式小說/Drive mutation，0發布授權、部署、觸發器變更。尚需author native/RAW及原件保全provider組合、真正release gate與baseline promotion、W4/W5/W6/W7。

### 本批W2一般provider與停用dispatch、W1表格驗收、W3歷史導航修復（候選，尚未部署）
候選源碼 `41e2f62144259539348f6f9c71721614b277f194`；70模組2932整合離線檢查通過（[CI 49454537176](https://github.com/Secileya/Novel/actions/runs/49454537176)，offline與family-chain均success）；本批新增30（一般folder fixture9、dispatch preview15、queue2、coordinator1、table project3）。遷移自測73（新增13），[全量遷移CI 49454537163](https://github.com/Secileya/Novel/actions/runs/49454537163)同源碼通過。 [本地Git交換CI 49453964657](https://github.com/Secileya/Novel/actions/runs/49453964657)程式源碼 `2210457f78780f45cac655ab3bc07b35628f84f5` 通過（後續只改遷移工具），22基本檢查、12階段32次呼叫、4本地Git ref寫入、3模擬Docs修訂、7已核私人快照；0遠端/實際Drive寫入。家庭Git固定main `f7c94c0b7d76f5214a0330023ccd53f02061ff76` 29卷+導航、267索引、5歷史卷與完整master SHA256 `af54a11ac6ff197e375d8867b9e1bc7945986b6a9868fe768b7123c622603071` 精確驗證；真實Drive/AI閱讀未驗收。
- `workspace_general_folder_fixture.js`：`novelV6WorkspaceGeneralFolderStep()` 固定合成兩作品、6專案子目錄與2根目錄（共8），3檔案候選但0檔案寫入；真正Drive generateIds/create介面候選、獨立bootstrap衍生合成grant與journal/queue scope，實際一般folder writer及queue reconcile、父層ID精確讀回後重盤點；失落回應保留預留ID並恢復、拒外來child/ACL drift/revocation，9端到端mock焦點。root及parent live probe/dispatch再驗；private作者queue不共用測試journal。尚未實際GAS/Drive執行。
- `workspace_dispatch_preview.js`：正式私人author queue exact reobservation、main-only scope validator（獨立owner grant、component prefix及各方向許可），分類Git公開候選、native create/update、RAW create、RAW reverse hold、private conflict、家庭全文合併/閱讀gate；只存私有計畫與hash，不存來源bytes、無mutation transport或正式授權發放，dispatchAllowed永遠false。15焦點（含重試及撤銷）。`workspace_decision_queue.js`：Git HEAD變動時action/conflict候選重觀察，保留equal基線，2焦點；`workspace_coordinator.js` 十階段停用協調器接dispatch preview，1焦點。正式scope property變動pin；不能用validation ref替代main授權。
- `novelV6WorkspaceTableProjectStep()`：獨立 `-import-table` ref/root、property、journal、固定合成allowlist，六階段同ID往返、獨立cell API index-space request模擬與exact structure readback、完成後alignment drift拒絕；3焦點，保持舊rich/list契約。GAS候選已接，真實Docs import/export尚未驗收。
- W3 32現行導航缺鏈均集中巨構世界5導航、24不同目標，確認全為 `1cd3af9297bfc589850facc28f6004a4ac223273` 來源合併時移除；在其父提交 `67efe20b7fe7217a62eae66397e0131240afdcab` 精確存在原regular blob，現行及移除後tree均缺席。固定歷史Git blob URL patch，保持原文/整併內容/Canon不變，不假定新合冊等同原件；rehearsal獨立核對ancestor、parent、old blob及URL，32候選全通過。675原件/衍生rewrite held已產出固定commit讀取路徑（非正式變更）。4程式literal都在 `tools/google_drive_mirror/family-source-index.json`，固定sourceCommit `521291e7a1a5b82a501e73876389a2613b952b43` 267 entries逐path/blob/size及sourceTreeSha精確一致；四搬出家庭樹之原件全有pin，預測遷移後263 entries，保留舊索引原bytes，待實際遷移commit後重生成，不能直接替換JSON字串。73遷移焦點；一度CLI const assignment錯誤（CI49454392765 failure）已修正，最新完整CI全部success。
- 全量CI main `f7c94c0b7d76f5214a0330023ccd53f02061ff76` 5591 blobs、5238文字檔全掃、0跳過、275搬移、138引用修正（原106＋32歷史pin）、8編輯檔、675歷史/衍生保全hold；精確Git樹回滾。相對深度基線 `ec482fb3e7b24ed725bfaaebf8ba794f3539c87e` 新增52、修改91、刪除0，143變動文字、37按需錨點目標、0跳過。32現行導航未解析全數有精確歷史修復候選（24原件、5導航），4程式literal均為固定來源家庭生成索引，遷移後再生成；其餘2807未解析為掃描現況原始統計，非本次新斷鏈。保存前main `f7c94c0b7d76f5214a0330023ccd53f02061ff76` 較CI pin新增0、修改0、刪除0檔；保留其他研究成果。
- 最新full rehearsal：原樹與rollback `f75fbeb3d652028c035daa9c82889b75b3e27bc6`、候選 `d364cefad8e4c3085c0d6ff8e0859450156cfbba`，275搬移blob不變、138引用patch、8文件、0 refs/working-tree/remote writes。正式小說、Drive、授權、觸發器與部署均未改；未通過W4。

### 本批W1既有表格/清單驗收與W3全量引用分類（候選，尚未部署）
候選源碼 `48c235e7e7833eb4f0b03c8d40882e83d55c89a4`；68模組2902整合離線檢查通過（[CI 49420942024](https://github.com/Secileya/Novel/actions/runs/49420942024)，offline與family-chain均success）；本輪新增27（table22、list project3、native witness1、exchange1）；遷移自測60（另增14）。[本地Git交換CI 49420941778](https://github.com/Secileya/Novel/actions/runs/49420941778)同源碼通過，22基本檢查、12階段32次呼叫、4本地Git ref寫入、3模擬Docs修訂、7已核私人快照，0遠端/實際Drive寫入。[全量遷移CI 49420441715](https://github.com/Secileya/Novel/actions/runs/49420441715)源碼 `f843a350a8a2949b53ebf955e0426e6e5feb3eb8`，固定main `f89308582b9f60f46652cf6759af822b5b340206` 5585 blobs、5232文本全掃、0跳過、275搬移與106引用patch演練、精確rollback。家庭Git固定main `227e7903024006ca91dda884ddf35d897997c5b1` 29卷+導航、267索引、5歷史卷與完整master hash精確驗證；Drive及AI閱讀未驗收。
- `workspace_table.js`：僅單一既有矩形pipe Markdown表格、正確Docs UTF16索引、單段落cell、原粗體/斜體與雙端文字anchor的run內更新；以requiredRevisionId接合原writer和native保全證據。完整row/cell style、columnProperties、document/tab metadata讀回hash。獨立API index-space sentinel模擬實際應用requests並核對目標；22焦點。合併、巢狀、跨cell/新增刪除列欄、未知樣式/markup、無anchor及不支援grapheme均hold。現行表格候選只通過mock，尚無專用table GAS fixture及真實export。Docs官方規則 https://developers.google.com/workspace/docs/api/how-tos/tables 及 https://developers.google.com/workspace/docs/api/concepts/rules-behavior 。
- `novelV6WorkspaceListProjectStep()`：固定巢狀無序＋平層十進位編號的合成新作六階段同ID驗收，獨立 `-import-lists` ref/root、property、journal與固定bytes allowlist；mock實際patch/revision、重跑及結構變更拒絕，3新增焦點。保持舊fixture契約；尚未實際GAS/Drive執行。
- `workspace_provider.js`/`workspace_exchange.js`：sealed native witness把原生copy精確API結構、rendered image數、可列舉revision export數/頁面完整，與originalUploadBytesVerified=false及fullProviderHistoryVerified=false分開。unsupported reverse hold持久保存兩端表示並記錄coverage；不把渲染圖或provider可見歷史當原始上傳bytes或完整歷史。缺證需保留原件及hold，後續只對確有可核原始上傳來源者另接私有byte證據，不盲抓外鏈。
- W3 `workspace_migration_u1.cjs`：完整引用按現行導航、創作/工程上下文、凍結歷史、衍生重建、程式/資料等角色分類，精確root-relative修補僅限現行導航單一可證本庫regular blob、無fragment/歧義/註解/code；實際全掃0符合新自動修補，不猜修。66混合分為25歷史導航、23研究原件、9圖像研究索引、6已驗快照、2現行維護導航、1原著完整性報告；不移動、刪除或升格Canon。全量未解析2807（32現行導航、704創作上下文、257衍生、1814歷史上下文），974錨點未命中待核（351歷史/623上下文），另4程式literal與616歷史literal；其中歷史缺鏈及候選均非已確認壞鏈。106 relocation edits跨3文件（105現行導航/1創作上下文），675原件/衍生rewrite held；現行full dry-run原樹/回滾 `da4ca242a69044cd540823936f7df83cbc679219`、候選 `0a86e901f0dd07206bd6efe397dedb00c461addc`，275原blob不變，0 refs/working-tree/remote writes。60 migration焦點；詳細報告只在CI本地暫存，不發布作者私有ID或正文。
- 全量CI main `f89308582b9f60f46652cf6759af822b5b340206` 5585 blobs、5232文字檔完整掃描，275搬移、106引用修正、675保全/衍生hold、0碰撞，原Git樹精確回滾；最新差分CI main `227e7903024006ca91dda884ddf35d897997c5b1` 5588 blobs；相對深度基線 `ec482fb3e7b24ed725bfaaebf8ba794f3539c87e` 新增49、修改88、刪除0，137變動文字、37按需錨點目標、0跳過；275搬移候選、0碰撞/hold、185重複群，差分257未解析與602錨點未命中；60遷移自測通過。保存前main `227e7903024006ca91dda884ddf35d897997c5b1` 較差分CI pin新增0、修改0、刪除0檔；保留其他研究成果。
- 真實GAS/Drive未執行、無正式遷移/授權/觸發器更改/部署。此輪完整CI不等於W4或正式發布。

### 本批W2身分重驗與一般目錄writer、W1巢狀清單（候選，尚未部署）
候選源碼 `5b27fd361d2c84e548941ac4a1356fbf6550885a`；67模組2875整合離線檢查通過（[CI 49419064705](https://github.com/Secileya/Novel/actions/runs/49419064705)，offline與family-chain均success）；本輪新增48（identity 17、general folder writer 14、structured Markdown增8、queue reader增5、coordinator增4）。前批[本地Git交換CI 49413424794](https://github.com/Secileya/Novel/actions/runs/49413424794)證據仍保留；本輪無新實際Drive/remote寫入。家庭Git固定main `4c82919d9f2e803cc1fec1043b3bac23a5d2939c` 29卷+導航、267索引、5歷史卷與完整master hash精確驗證；Drive及AI閱讀未驗收。
- `workspace_identity_review.js`、`novelV6WorkspaceIdentityReviewStep()`：在同一私人read grant、現行catalog/queue pin、完整祖先/ACL及實際雙端bytes下，逐列讀回並核對新共同表示；同路徑、同profile、兩端完全等值才清identity latch並建立新baseline，不沿用舊基線。cross-path歷史ID、缺端、profile變化、非等值、權限撤銷仍hold；舊ID、先前baseline與immutable checkpoint保留，root rebuild保留prior profile。批次receipt封印、錯誤退避、相同候選不重讀、不輸出原文；nativeOriginalVerified=false不混同原生保真。17焦點。
- `workspace_folder_writer.js`、`novelV6WorkspaceFolderWriterPreviewStep()`：一般化依現行catalog/queue/DAG、父層完整live ancestry/ACL與NFC casefold siblings驗證，唯讀預驗持久保存觀察；另立create-only grant validator、精確intent與預留ID、lost-response同ID/tag核對、盤點刷新後才推子層，mock 14焦點。正常可寫目錄使用workspaceV6Writer/workspaceV6FolderIntent，避免novelV5/V6技術副本排除規則。GAS目前只提供inspectFolder，未提供實際create/allocate或grant adapter；沒有正式Drive建立能力開放。即使未變候選預驗可重用，實際writer須重查live；大siblings清冊仍受完整分頁/有界預算，超出hold待W4或續頁設計。
- `workspace_decision_queue.js` / `workspace_coordinator.js`：root兩層增加live唯一siblings檢查，父路徑probe只讀；九階段 USER→SHARED→VISIBLE→PAIR→EXCEPTION→QUEUE→IDENTITY→FOLDER→FOLDER_PROBE，queue reconcile仍先早期FOLDER再QUEUE；identity有界drain，idle後folder metadata preview、一次live absence probe再回USER，不授權寫入、不增加trigger。queue reader 19、coordinator34。
- `workspace_markdown.js`：在原exact flat/link模型上新增最多3層縮排的既有無序清單（每級兩空白、不得跳級）及平層1起連續十進位編號（DECIMAL/%0.、startNumber=1或缺省）；僅雙端anchor的run內文字更新，list ID/層級/序號/符號/metadata hash保持不變；新增8焦點含readback和拓撲漂移拒絕，27 structured焦點合計。真實Google Docs匯出空白/列表格式可能不同，unsupported仍hold；專用GAS合成清單案例尚未擴充至此子集。
- 固定CI main `4c82919d9f2e803cc1fec1043b3bac23a5d2939c` 5585 blobs；相對深度基線 `ec482fb3e7b24ed725bfaaebf8ba794f3539c87e` 新增46、修改88、刪除0，134變動文字、37按需錨點目標、0跳過；275搬移候選、0碰撞/hold、185重複群，257未解析與602錨點未命中待分類；46遷移自測通過。保存前main `4c82919d9f2e803cc1fec1043b3bac23a5d2939c` 較CI pin新增0、修改0、刪除0檔；保留其他研究成果。
- 真實GAS/Drive未執行、無正式寫入/權限/觸發器更改、無部署。表格與附件原始bytes、一般正式folder adapter及W3活動引用批次處置為下一批；已核對的CI不等於W4或發布。

### 本批W1/W2獨立格式與分支目錄隔離驗收（候選，尚未部署）
候選源碼 `9224bc48e1681efea831f515ddecd4b260aebf53`；65模組2827整合離線檢查通過（[CI 49414405175](https://github.com/Secileya/Novel/actions/runs/49414405175)，offline與family-chain均success）；本輪新增27（structured project 4、folder DAG 12、image fixture 11）。[本批本地Git交換CI 49413424794](https://github.com/Secileya/Novel/actions/runs/49413424794) 於 `d93bd078223630e168232ccabf148f99a4e36adb` 成功，22基本檢查及12階段32次呼叫，4本地Git ref寫入、3模擬Docs修訂、7已核私人快照，0遠端/實際Drive寫入。家庭Git固定main `584451905ed7c509ba5430473c724f2d66ceb148` 29卷+導航、267索引、5歷史卷與完整master hash精確驗證；Drive及AI閱讀未驗收。
- `novelV6WorkspaceStructuredProjectStep()`：沿既有new project與六階段acceptance/writer，獨立固定 `-import-structured` ref、根、property與exchange journal，僅固定合成清單/HTTPS標籤文字與原固定TXT/PNG。接入structured native import readback與revision CAS，mock完整建立、六階段同ID G2D/D2G、RAW hold、重跑；真實匯入/匯出正規化或不支援結構一律hold，未放寬作者範圍。
- `novelV6WorkspaceFolderDAGStep()`：獨立固定synthetic root，使用真實queue reconcile與folder schedule生成候選，按父子關係逐次預留ID及建立；8目錄（含root/小說）、2作品、3檔案候選，mock lost response同ID恢復、ACL撤銷、大小寫撞名、未知子項、不完整list與完成重跑皆驗證。資料夾為synthetic only，並未建立3檔案或接入正式作者佇列；跨客戶端同名原子性與真實配額待W4。
- `novelV6WorkspaceImageFixtureStep()`：獨立合成root，固定1597-byte DOCX含單張1x1 PNG（原package SHA256 `5c70b1e9bbc43cf9270cacf1624e9891d1a4b30f6d27adc7ebe47f6551c0f394`），原生匯入意圖與唯一tagged object readback，僅固定文字/單圖shape；未確認匯入不盲重送，來源版本與結構固定，明確captureImages=true接既有COPY/STRUCTURE/REVISION_INDEX/IMAGE/REVISION_DOCX/DOCX witness，完成重跑只讀重驗。原上傳合成package固定在源碼；渲染圖片不宣稱等於原上傳bytes；若provider remap、匯出正規化、無法匯出修訂或證據不符則hold。mock controller與既有native witness回歸，未真實GAS/Drive運行，無正式資料或Git發布。
- 固定CI main `584451905ed7c509ba5430473c724f2d66ceb148` 5582 blobs；相對深度基線 `ec482fb3e7b24ed725bfaaebf8ba794f3539c87e` 新增43、修改86、刪除0，129變動文字、37按需錨點目標、0跳過；275搬移候選、0碰撞/hold、185重複群，257未解析與602錨點未命中待分類；46遷移自測通過。保存前main `39506821d201e12b61912cf5bb8f363d821c1a13` 較CI pin新增3、修改16、刪除0檔；保留其他研究成果。
- 三個入口均由現有owner隔離bootstrap grant與停用runtime派生，不接受任意caller path/ID/bytes，不改觸發器、不部署；下一批應繼續正式資料授權前可完成的引擎施工，不要求中間安裝。

### 本批W1既有清單/超連結更新與原生反向保全（候選，尚未部署）
候選源碼 `cd68323f93072dfe51676d7c2ba3618a43712410`；63模組2800整合離線檢查通過（[CI 49412334226](https://github.com/Secileya/Novel/actions/runs/49412334226)，offline與family-chain均success）；本輪新增30（19 structured Markdown、4 exchange hold、4 native witness、3 fixture image gate）。[本批本地Git交換CI 49412130809](https://github.com/Secileya/Novel/actions/runs/49412130809) 於前一源碼 `afdebd952325bc2f9e2c577204bbc3eea5237630` 通過，後一提交只補native witness測試及明確image capture gate。家庭Git固定main `fba68240950ce069a4cb9f7d848985b3510a1beb` 29卷+導航、267索引、5歷史卷與完整master hash精確驗證；Drive及AI閱讀未驗收。
- `workspace_markdown.js`：新增 exact `STRUCTURED_MARKDOWN_V1` 投影及受限patch。既有單層無序 `- ` 清單、普通HTTPS連結標籤、原有段落/heading與emphasis；只允許雙端anchor保留的run內文字修改，URL、清單ID/拓撲、標記、原有樣式/metadata必須不變。連結更新同請求保留顏色及底線，readback核對完整受限結構hash；編號/巢狀、表格、圖片、URL改變、建刪清單、建議修訂等不支援。官方Docs API TextStyle與Request規則已查（https://developers.google.com/workspace/docs/api/reference/rest/v1/documents 及 https://developers.google.com/workspace/docs/api/reference/rest/v1/documents/request）；不取用外部連結內容。
- `workspace_exchange.js` / `workspace_provider.js`：G2D不可安全編輯的原生結構分table/image/list/link/attachment/suggestion等原因，持久雙表示快照、原共同基線保留，重跑須重驗兩端與快照；nativeOriginalVerified=false明確表示原生證據尚未滿足。已核定安全普通textStyle HTTPS連結按結構保全，不視為須外抓的附件；其他 unresolved仍hold。模擬實際private copy/structure/IMAGE/revisions/DOCX transfer鏈核對，圖像篡改會阻擋witness。
- `workspace_fixture.js`：原生準備可在呼叫方明確captureImages=true時安排IMAGE任務（最多8張、revision最多32），預設關閉，locators綁定，現有literal/rich GAS合成contract未擴張，仍拒未知來源。已實作通用adapter及mock驗收；尚需專門封閉合成GAS list/link/image contract，真實provider輸出格式、複製ID差異及圖片原始上傳bytes仍待驗收。渲染圖片證據不是原始上傳附件，不宣稱全歷史完整。
- 固定CI main `fba68240950ce069a4cb9f7d848985b3510a1beb` 5581 blobs；相對深度基線 `ec482fb3e7b24ed725bfaaebf8ba794f3539c87e` 新增42、修改84、刪除0，126變動文字、37按需錨點目標、0跳過；275搬移候選、0碰撞/hold、185重複群，257未解析與602錨點未命中待分類；46遷移自測通過。保存前最新main `52c34e7bb176170dd1a73f40dcd249003f1ee42a` 較CI pin另新增2檔、修改13檔（Git compare metadata已核，內容差分稽核待下一輪，保留其他研究成果）。
- 真實GAS/Drive未執行，正式作者資料及排程未改，無部署；不將持久hold或模擬當完整同步。

### 本批W2根替換安全重建、目錄調度與閱讀待核（候選，尚未部署）
候選源碼 `10cde83b43bb9f478a086aef67d263b7227af846`；63模組2770整合離線檢查通過（[CI 49410430631](https://github.com/Secileya/Novel/actions/runs/49410430631)，offline與family-chain均success）；新增19 root/folder焦點檢查、coordinator由28增至30（本輪共21）。合成5700列規模測試（5500檔、100個父層待重驗、100個等待父層的子目錄、100個作品待核訊號、0來源寫入；非實際Drive積壓或GAS延遲）。家庭Git固定main `908f668f45b03544ce9c12ab4272808fdfb305fe` 29卷+導航、267索引、5歷史卷與完整master hash精確驗證；Drive及AI閱讀未驗收。前批[本地Git交換CI 49409091439](https://github.com/Secileya/Novel/actions/runs/49409091439) 12階段通過，證據保留。
- `workspace_root_review.js`：明確owner操作 `novelV6ApproveWorkspaceRootReplacement()`（新根政策必須明確指定、同My Drive、現行唯一祖先與ACL、完整兄弟清冊）→ `novelV6AuthorizeReplacementRootPrivateRead()` → `novelV6RebuildWorkspaceQueueRoot()`；普通協調器不授權根替換；舊pair/queue immutable predecessor保留，舊共同基線不轉移，舊ID跨路徑重現仍identity review。正式root identity latch的等值私人批次重驗及個別歧義處置仍待完成。
- `novelV6WorkspaceFolderPreviewStep()` 私人DAG按父子順序列 ready-parent-recheck/wait-parent/review，只有至少一個未被scope/identity latch阻塞的檔案才使父層可列候選；持久backlog、retry due/waiting、每作品獨立digest與閱讀/索引待核訊號；不分配正式ID、不建立正式目錄、不更新實際索引、不宣稱閱讀完成。協調器加入FOLDER，queue reconcile後先預覽再讀檔、idle後預覽再返回USER；每次仍只一個子步驟。正式多層writer接線尚待隔離驗證與授權。
- 固定main `908f668f45b03544ce9c12ab4272808fdfb305fe` 5580 blobs；相對深度基線 `ec482fb3e7b24ed725bfaaebf8ba794f3539c87e` 新增41、修改83、刪除0，124變動文字、37按需錨點目標、0跳過；275搬移候選、0碰撞/hold、185重複群，257未解析與602錨點未命中待分類；46遷移自測通過。本輪main由其他研究提交增加3檔、修改11檔，保留其內容。
- 真實GAS/Drive尚未執行，正式作者佇列保持私人唯讀；無正式小說、權限或觸發器改動、無部署。合成效能測試僅為純程式規模檢查，非雲端效能驗收。

### 本批W2合成queued writer與目錄建立（候選，尚未部署）
候選源碼 `d36fe2e4ac62c877e1f69661bbc76d796d3663bc`；62模組2749整合離線檢查通過（[CI 49409091484](https://github.com/Secileya/Novel/actions/runs/49409091484)，offline及family-chain均success）；新增14 synthetic queue、11 folder焦點檢查。[本地Git交換CI 49409091439](https://github.com/Secileya/Novel/actions/runs/49409091439) 成功：22基本檢查、12階段queued writer、32次呼叫、4實際本地Git ref寫入、3模擬Docs修訂、7已驗證私人快照，0遠端/實際Drive寫入。家庭Git固定main `84c904abd078b0e89da69d1bb88fd51408dc7bb0` 29卷+導航、267索引、5歷史卷及完整master hash精確驗證；Drive及AI閱讀未驗收。
- `workspace_queued_writer.js`：在既有exchange lock內持久化獨立合成決策（只存metadata/hash），以分片checkpoint單列載入更新；精確綁定fixture seal、writer/root/ref/path/profile、allowlist及共同基線，prepared/pending必須符合原決策；不讀正式私人作者佇列。既有writer保全、CAS與readback機制不變。純文字及合成新作TXT/MD/PNG、rich六階段均接入。
- 共用 `v6WorkspaceEnsureFolder` 使用已預留ID、父層/權限/標記重驗、完整兄弟清冊及NFC/大小寫撞名檢查，失落回應以相同ID讀回；不採納陌生同名目錄，已接入合成新作。一般化正式多層候選調度尚未完成；Drive同名建立無跨客戶端原子保證，事後碰撞須hold。
- 固定main `84c904abd078b0e89da69d1bb88fd51408dc7bb0` 5577 blobs；相對深度基線 `ec482fb3e7b24ed725bfaaebf8ba794f3539c87e` 新增38、修改81、刪除0，119變動文字、37按需錨點目標、0跳過；275搬移候選、0碰撞/hold、185重複群，257未解析與602錨點未命中待分類；46遷移自測通過。本輪main由其他研究提交增加3檔、修改9檔，保留其內容。
- 真實GAS/Drive尚未執行，正式作者佇列保持私人唯讀；無正式小說或觸發器改動、無部署。CI Node20 action棄用警告非失敗，後續發布清冊核對升級。

### 本批W2可恢復協調器與政策批次私人重驗（候選，尚未部署）
候選源碼 `20c40ceb4b88cc56636eaaf870cbeefea3035058`；61模組2724整合離線檢查通過（[CI 49406798419](https://github.com/Secileya/Novel/actions/runs/49406798419)，offline及family-chain均成功）；28 coordinator、33 decision queue焦點檢查（新增40）。家庭Git固定main `1be5dbb9f973e363329022c0c4c98347aa2eb889` 29卷+導航、267索引、5歷史卷及完整master hash精確驗證；Drive及AI閱讀未驗收。前批[遷移CI 49352159906](https://github.com/Secileya/Novel/actions/runs/49352159906) 46項遷移測試及精確回滾證據保留。
- 六階段停用協調入口 `novelV6WorkspaceCoordinatorStep()`，每次一子步驟，持久lease/cursor及cooldown，共享輪次再確認、過期接手、撤銷與競爭恢復；不巢狀持有子步驟ScriptLock，不走舊auto02路由。實際claim freshness錯誤回metadata。
- `novelV6ReviewWorkspacePolicyForPrivateRead()` 由owner明確批准當前根政策重讀；必須已有私人讀grant，批次重排觀測，保留舊共同基線與歷史，身分latch不解、根替換仍hold，不產生writer grant。
- 實際GAS/Drive未執行，正式queued writer及一般化目錄建立仍待實作；獨立合成範圍方可接現有隔離writer。未改正式資料、未安裝、未切換觸發器。作者現在無需操作。

### 本批私人決策佇列、跨範圍例外清冊與實際增量稽核（候選，尚未部署）
候選源碼 `528ffcaa87d653d36b86a0d840523340fe3293ae`；60模組2684整合離線檢查通過（[CI 49352160001](https://github.com/Secileya/Novel/actions/runs/49352160001)，offline與family-chain均成功）；21 decision queue、14 reader、11 exception catalog焦點檢查。[遷移CI 49352159906](https://github.com/Secileya/Novel/actions/runs/49352159906) 46項遷移測試及精確回滾成功。家庭Git固定main `29ac3bcbef753d001d972ac4cf807e9c6dab994c` 29卷+導航、267索引、5歷史卷及完整master hash精確驗證。保存前main與家庭驗證提交相同。 Drive及AI閱讀未驗收。
- W2：新增 `novelV6AuthorizeWorkspacePrivateRead()`、`novelV6WorkspaceDecisionQueueStep()` 與 `novelV6WorkspaceExceptionCatalogStep()`。停用候選具持久佇列、owner-only祖先/ACL/版本/Git pin及bytes讀回；精確兩端表示相等才立共同基線。單邊修改、兩端衝突、撤銷/移動、缺父層及重試分開，review latch不因消失再現清除。真實根私人讀授權獨立於合成grant；每次最多1讀取工作，不存正文、不呼叫writer、不授權發布。跨user/visible/shared及歷史census按穩定ID去重、分組分頁、代際保留；18共享drive為合成測試，不是實際盤點。
- W3：新增 `--delta-only` 及真實main差分CI，115變動文字/37錨點目標讀取0跳過；2744可解析、257未解析（222單候選/35無本庫候選）、602錨點未命中、4精確受影響路徑字串，無新增可自動改寫span。未解析不等於確認斷鏈。275搬移候選、0碰撞/hold、185重複群；固定原基線275搬移及3文檔106連結補丁再精確回滾，0 remote/ref/worktree寫入。未實際遷移。
- W1先前純文字、rich同ID六階段及native保全候選證據保留，本批未擴大格式子集；正式queued writer/建目錄、真實GAS/Drive/W4、正式遷移與發布仍待完成。作者現在無需操作。詳見開發交接、台帳與既有遷移證據。

### 強制施工方法：自動化優先、批次處理、例外才深入

1. 2,392項測試、5,548份檔案、2,804條尚未解析引用等是**程式處理規模，不是人工待辦清單或完成率**。完整性靠可執行批次工具、雜湊/版本/來源身分、完整分頁和讀回證據；不能要求作者或AI逐條手工審查全部項目。
2. 同類問題一次處理：先分類根因，再修改解析器、映射、規則或 adapter，批次重新驗證；重用已驗證清冊及歷史證據，只補變更或實際不足，禁止無意義從零掃描。不能以一個檔案、一個連結、一個收據為固定施工輪次。
3. 只對真正無法規則化的語義歸屬、版本衝突、模糊身分、授權或資料完整性風險進行深入核對。例外需有原因、證據、影響範圍、保全處置及下一步。可獨立處理的功能繼續，不能讓局部例外卡住整體引擎。
4. 歷史固定原件、歷史引用與現行依賴分開。保留原始位元組及固定版本入口；以映射批次修復真正活動引用。未解析不等於已確認壞鏈，不為清零歷史數字而盲改。受影響的實際遷移與最終全庫驗收仍須消除未解釋的缺漏或取得有證據的合法處置。
5. 不硬守舊模組、測試數、待辦數或實作；保留使用者能力、原件、安全與真實驗收，能用成熟工具或重構減少複雜度就採用。全部適用驗收通過後停止無目的擴張。

### 每輪自主施工及更新義務（不需要作者再次要求）

收到「繼續」即由 AI 讀永久入口、現行控制台、開發 HEAD 及必要原始碼/證據，自行決定本輪可完成的最大合理工作批次，實作、測試、提交、讀回。研究、規劃、單純讀檔或進度報告不是可執行施工的替代；除非作者要求的就是檢查/規劃，或已證實無可安全執行的操作。局部受阻時完成其他可行部分。不得假設可背景施工。

**每輪有工程、查核或決策變化時，在最終回覆前自行更新本 CURRENT 最上方控制台、開發 HANDOFF、台帳及適用既有證據，並驗證提交與實際讀回。** 不等作者說「更新」。記錄實際程式/資料變更、提交與測試結果、未通過項、當前階段及下一步；開發、main發布、真實部署及驗收分開。以最新 HEAD 做CAS，不覆蓋其他對話或作者的更新；遇到並行變更先合併相容差分。保存失敗則如實列出未持久化的結果，不宣稱已更新。歷史證據可追溯，不建立平行 CURRENT 或每輪新報告。

### 不可做的事

- 不復工舊S3/B01–B12，不另造V7，不重做已核清的相同基線，不為增加測試數量或清空歷史引用而偏離主線。
- 不要求作者人工搬數千份檔案、逐項審核、反覆分類、逐作品配置、安裝中間版；不以純研究、計畫或承諾代替尚可執行的成果。
- 不盲覆蓋、刪除、合併、清零狀態、重寫原件或升格Canon；不未經授權搬移、公開私人資料、洩露私人ID/憑證、擴張權限或產生費用。
- 不提前停舊writer、重指舊追蹤ID、啟用正式V6，或把候選包/CI/模擬/人工回補當正式雲端驗收。保留家庭全文、全庫、閱讀、版本、附件和安全硬閘門；實際部署與正式切換須有作者必要授權。

## 一、最終目標與實際使用情境
讓作者只須閱讀、創作、說「存起來」。Gemini 與 ChatGPT 共用一個可理解、可讀寫、可找的邏輯作品樹；GitHub 是正式版本權威，Google Drive 為對應可寫創作／閱讀工作區。內容正常落在正確作品、世界線、設定或正文附近，兩端自動保持一致。**GitHub 全庫整治亦為核心交付，禁止只是把混亂複製到 Drive。** 不讓作者手工分類、搬檔、處理技術副本、查找歷史保全區或反覆安裝。

根因與真實驗收案例：舊唯讀鏡像讓 Gemini 擔心覆蓋而把新稿存到根目錄；AI 又漏查根目錄，誤判尚未保存；部分已入 GitHub 的稿件仍藏在歷史原件。2026-12-10 洛琪莉卡五個小說方向試寫及洛琪莉卡×芙蘭妮雅沒鎖門的午後與深夜兩份根目錄 Docs，已人工歸檔八段正文；須重新核對來源血緣，不能重複入庫。這是新系統必須通過的真實案例。

## 二、統一工作區契約
- **同一相對路徑**：GitHub `小說/<作品>/<分類>/<文件>` ⇄ Drive `Novel_小說工作區/小說/<作品>/<分類>/<文件>`。沿用各作品實際有效分類、世界線與命名，不強迫舊小說改成同一章節模板。新作品在小說/下建立，AI 自行補必要交接、設定、章節及索引；不需逐作品配置或重裝。
- **路徑直接歸檔為常態**：由實際根ID、完整祖先、來源ID、版本及基線定位，已明確分類的新稿不得例行落入 Drive來源保全_非正史。初始50筆私人清冊是定位及核驗起點，不是永久白名單或公開授權。真正未知、未授權、衝突及技術阻塞才進例外保全與通知；待分類不算永久歸檔。
- **鏡像變成可安全編輯的工作區**：保留 Git→Drive 可讀性及更新能力，正常文件允許 Drive 新增與修改反向同步。使用共同基線、內容版本、來源血緣和收據辨識使用者與程式自身變更，不以鏡像標記一律排除。每邏輯文件有清楚的可編輯入口；唯讀衍生版獨立識別，不反向產生循環。物理原件、技術狀態及衍生版如何隔離由工程決定，不要求作者在多庫找稿。
- **格式簡化而不損失資料**：明確定義原生 Docs 與 GitHub Markdown/TXT 的文件身分、檔名、版本及雙向對應；不按同名盲覆蓋。保全原始文件、必要版式、附件和可取得的歷史；圖片、PDF、Office、ZIP及其他實質資料保留原始位元組。讀者直接看正文，不讓每一份稿衍生大量 DOCX、轉換檔、冗長識別檔、收據污染創作目錄。客觀格式限制單列並保留可恢復原件。
- **規則共用**：重用 GitHub 既有 AGENTS、作品交接、世界線、人物組合、索引及 Canon 規範；共用正式來源與全庫→作品→分類入口。AI 讀作品時即確認路徑/編輯基線，作者說存即可找到位置並讀回；不能假定規則文件存在即代表 Gemini 自動遵循，須實際驗收。家庭設定副檔仍須同輪逐字完整合入01；獨立互動文案直接歸對應人物組合並更新組內/人數/總索引，保全跨組合完整事件鏈。同步本身不擅自改寫、語義合併或升格 Canon。
- **搜尋整個 Drive**：獨立於工作區與鏡像，預設包含可存取的 My Drive 根目錄、其他創作區、暫存、共享可存取範圍、各格式及完整分頁。查無即交叉搜尋人物、檔名片段、內容、目錄及血緣；未掃或失敗須明列，不能推測沒存。工作區外歷史與誤放稿仍要發現、定位、保全及依授權歸檔；未獨立存檔的 Gemini 聊天不在同步範圍。
- **安全、權限及版本**：GitHub 為公開，存稿、路徑、規則文件與新作發現不自動授予公開權限。已核准持續創作範圍內正常新增可自動同步，不逐章要求核准；未核准/私人/無關來源留私人，不洩露私人ID或憑證。版本、搬移、改名、刪除、並行修改、重跑、中斷、衝突，以 ID/雜湊/共同基線/CAS/journal 和回滾保護。真正衝突保留雙版、發可操作通知，不讓作者處理日常技術細節。

## 三、GitHub 全庫整治與路徑遷移
先固定最新 main 與 Drive 清冊，重用可信盤點補差；分類正文、設定、研究、圖片、規則、必要導航、歷史原件、備份、衍生閱讀及工程技術資料。正式創作目錄乾淨，技術及重複保全資料集中至適當獨立區；實際位置由清冊與依賴分析決定。完全相同與不同版本的獨有內容分開，不按檔名相似直接刪除，不變更作品實質正文。必要語義整合由 AI 按作品規則處理。

建立舊→新路徑映射、來源ID/版本與引用圖：Markdown 相對/絕對連結、GitHub URL、章節錨點、圖片附件、內部導航、README/AGENTS/索引、生成程式路徑與同步配置、Drive 捷徑及 ID。遷移同輪修復引用、重建索引，盡量保留 Drive 原始 ID；舊外部 GitHub URL 可能失效，視實際情況提供相容入口並明列無法控制的外部引用。全庫連結稽核、內容雜湊（引用修改單獨列差分）、歷史血緣與讀回驗收。先 dry-run、備份及回滾方案，再取得適當授權受控分批 CAS 執行。禁止先搬再猜、整分支盲併、未核清資料就刪除。

## 四、保留使用者能力，不硬保內部實作
優先重用已驗證盤點、增量、原件讀回、版本/衝突、journal/CAS、格式、閱讀、包/升級工具。逐路由人工註冊、auto02_保全作正常目的地、鏡像一律排除反向、技術產物暴露、舊 S3 13-lane 微調及固定模組/測試/發布檔數均非新架構硬要求。追蹤呼叫、資料格式、狀態兼容及回復依賴後，可重構、替換或退役內部模組與過時測試。保留歷史 Git、作者原件和必要恢復能力；以新需求驗收實質結果。不另造 V7，沿用 development/novel-sync-v6 及同一隔離 V6 專案，除非實證不相容。

## 五、四階段總體架構與退出條件
| 階段 | 實際交付及退出條件 |
|---|---|
| **U1（與U2接合）統一契約與遷移基線** | 固定 main/Drive，補盤點差異；分類、舊新路徑、引用圖、來源ID/版本、內容基線、原生對應、保全與回滾、授權模型；產出可執行 dry-run 和稽核工具。 |
| U2 核心重構與遷移工具 | 實作直接路徑、可寫鏡像、增量/衝突、格式、新作、例外、索引、通知、重負載及引用遷移；舊模組/測試保留重構退役矩陣與新回歸證據。 |
| U3 受控整理與端到端驗收 | 以最新差分、明確授權、備份、CAS執行 GitHub/Drive 整理及同一隔離 V6 真實雙向測試，逐項核對內容/版本/連結/全庫差分；舊鏡像與 V3 保留至安全切換。 |
| U4 正式發布與切換 | 核定新架構工程發布清冊、驗證實際 main；同一 GAS 原地更新、完整讀回及真實驗收；全部適用閘門通過才切換，停止無目的開發。 |

**完成定義**：真實 Gemini 讀規則及家庭設定、只說「存」、Docs 正確保存且 GitHub 組內正文/索引可讀；同檔兩側更新、並行衝突、重跑/中斷恢復、格式與附件、新小說不用重部署、根目錄兩份實例可查且不重複、GitHub 更新可在同邏輯 Drive 目錄實際讀取。全庫來源/目的地/連結/內容/版本無未解釋差異，真實延遲及積壓追趕經驗證，main 所需源碼及 GAS 原始碼/觸發器實際核對。[AGENTS.md](../../AGENTS.md) 的 SYNC_FULL_GOAL_GATE、SYNC_READING_QUALITY_GATE、FAMILY_FULL_MERGE_GATE 使用者結果及安全要求繼續有效；舊實作方式以新目標取代。離線測試、手動補稿、空資料夾、CI及候選包不等於完成。

## 歷史批次證據｜六、實際現況、基線與下一動作
- **RELEASE_BLOCKED_UNIFIED_WORKSPACE_REBASE；U1_UNIFIED_WORKSPACE_BASELINE_AND_MIGRATION。** 工程方向已重置；本輪已新增離線遷移稽核工具（見第七節），未開始正式同步執行碼接線、內容搬移或部署。
- 已實際讀取[統一讀寫入口與路由](../../小說/00_總索引與交接/AI_統一讀寫入口與同步路由.md)、Drive 共用指南及50筆私人清冊（PRIVATE_DRAFT_NOT_INSTALLED）。實際比對24個第一層專案目錄完全一致；其餘子目錄與內容仍待必要核驗。私人ID不移入公開庫。工作區已建、舊閱讀庫未遷移、同步未接線。
- 開發交接提交 `15d5180ed211ed17084ed2407e8a43b0ed64e7ca`；[現行 HANDOFF](https://github.com/Secileya/Novel/blob/development/novel-sync-v6/tools/novel_sync_v6/HANDOFF_CURRENT.md) 與 [台帳](https://github.com/Secileya/Novel/blob/development/novel-sync-v6/tools/novel_sync_v6/release_blockers_20261213.json) 的 workspaceRebase、handoff.activeStep、executionMode.next。核對分支 HEAD；舊 issues 僅作歷史證據。
- 舊候選 `874c8b483c22cada3ff26020ecdc59acf9cffc9c` 的 [CI 49280112434](https://github.com/Secileya/Novel/actions/runs/49280112434) 兩 job 成功：48模組、2356檢查、22包測試、13升級mock；Code.gs SHA256 `0be589dc143796f52720933df165bad79419ec33a3ce0bff19e00259ef4c44f1`。當時 main 219a8ca2… 家庭1,650,883 bytes、29卷、260索引、舊五冊精確核驗；Drive未驗收。PR #29 上次核對未合併；不因重構自動合併。所有後續作者提交必須保留。
- V3仍正式現行，V6未發布/部署/接線。既有 GAS 升級工具可重用，owner OAuth/真實雲端驗收待完成；不提前停 V3 或要求作者反覆安裝。

**當時的下一動作（歷史，已被最上方現行控制台取代）：** 固定最新 main 完整樹與既有 Drive 盤點、補增量，實際分類創作/歷史/衍生/工程/規則，使用私人清冊核對寫入根；以真實樣本建立舊→新路徑、來源ID及內容基線 dry-run，核對現行 route/placement/runtime/format/鏡像阻礙，優先實作可驗證相對路徑與引用稽核工具。不可回到舊 S3；未核准不搬/刪/公開/切換。

每輪實際推進可執行工作，更新同一 CURRENT、開發台帳與證據。只有真正授權阻塞才要求作者，不重開 V7 或平行 CURRENT。

## 歷史批次證據｜七、U1 本輪實證與最新下一動作（2026-12-14）

- 完整固定 main `180b62d672d43b0fcbc5acef1e7fec3cb5b1c241` 5536 blobs，未截斷；相對既有5503路徑私人工作清冊基線，Git新增33、修改78、刪除0。重用舊清冊，不從零重做。122原生來源封存、153工程證據，共275候選移出創作樹；66混合資料待核。185組相同非空小說blob（370檔）標記保留，不視作可刪。候選目標無碰撞，並非實際遷移完成。
- 開發提交 `7a1a696ba23122188b94a59d6030114605f97a99` 新增 [遷移 dry-run](https://github.com/Secileya/Novel/blob/development/novel-sync-v6/tools/novel_sync_v6/workspace_migration_u1.cjs)、[可重跑測試](https://github.com/Secileya/Novel/blob/development/novel-sync-v6/tools/novel_sync_v6/test_workspace_migration_u1.cjs) 及證據。已執行18項真實樹/八文檔焦點檢查、33項測試。八文檔322本庫引用（220原路徑、102候選改寫），所有候選改寫重新解析到原目標新位置，未驗實際錨點；另90外部/固定參照。專用 [全庫掃描CI 49292983315](https://github.com/Secileya/Novel/actions/runs/49292983315) 已成功（job 151664947622），真實固定樹CLI掃描4649份文字、0跳過；19386原路徑可解析、781候選改寫、2804基線未解析（不等同已確認斷鏈）、4495錨點待查、1目錄待審、6未支援解析、4624外部/固定參照。詳細報告僅於runner生成並移除，不公開。
- 私人清冊15個父層實際列表核對50/50資料夾名稱、ID及父層吻合；根目錄122項，三份歷史Docs仍存在。後續Docs全文讀取受429限流，未新增全文收據；不將資料夾核對冒稱全庫或原件驗收。私人ID未公開。
- 實際檢查舊 discovery/rule core/runtime 的 auto02_ 保全路徑及既有鏡像產物判定，明確不是新工作區正常直路徑；新定位器目前僅離線，沒有接入 runtime，未移動/刪除作者文件、改 V3 或啟用任何公開路由。V6未部署。現行開發交接 `0b3c8d2cc4d35699e8d25b6662925fda0bb1b52f`。

**當時的下一動作（歷史，已被最上方現行控制台取代）：** 以已成功的4649文本完整掃描為基線，實作實際錨點、程式/JSON/裸路徑、目錄及2804基線未解析引用分類，分辨真斷鏈、歷史原件相對引用與解析器限制；按實際內容及版本核對275候選、66混合、185相同blob群組，建立可逆清冊。利用50資料夾定位證據與既有鏡像身份接合新工作區相對路徑、native對應與共同基線；在隔離測試實作雙向可寫判定。兩份根目錄原件全文待Docs可讀時重核，不重掃已完成的舊盤點。U1仍未退出；不回舊S3，不未核准搬/刪/公開/切換。

## 歷史批次證據｜八、U1 第二批實作與現行下一動作（2026-12-14）

- 固定更新 main `ec482fb3e7b24ed725bfaaebf8ba794f3539c87e`：5539檔；5186文字、程式及JSON實際掃描，0跳過。[CI 49296456710](https://github.com/Secileya/Novel/actions/runs/49296456710) 成功，43項遷移及27項新核心測試。4495錨點中3325明確ID命中、7行號範圍、14標題候選、974未匹配待核、175缺目標/目錄。2804基線未解析細分：668歷史上下文、557單一候選、93多候選、1486無本庫候選；不是已確認壞鏈或已修復。
- 781候選改寫中106條活動引用可生成精確span補丁，675條歷史原件/工程證據內引用凍結原文；另611精確受影響路徑字串及9目錄字串待按上下文適配。保留歷史固定版本閱讀入口，不為連結改寫而破壞原始證據。動態、轉義與非根路徑仍需核。
- 122來源封存中34檔具有相同創作blob、88沒有精確創作副本；185重複群為34跨創作/封存、37純封存、114純創作。66混合資料細分為3入口/台帳/報告、9圖像、25導航、6已驗原件、23研究。全部保留，不能按重複計數刪除。
- 兩份12月10日歷史根目錄 Docs 重新實際讀取成功；175/175及137/137非空段落在各Git原稿去Markdown標記及空白後依序匹配。原始表示不同，非逐位元組及格式相同證明，不重複入庫。先前429阻塞此項已解除。
- 已實作 [workspace_sync_core.js](https://github.com/Secileya/Novel/blob/development/novel-sync-v6/tools/novel_sync_v6/workspace_sync_core.js)：接收現行V6 ledger結構、核對工作區根及祖先、直接定位新作與原生/原始文件，判定可編輯鏡像與已驗證衍生、共同基線下兩端修改、衝突、無迴圈、搬移/刪除待核及CAS候選條件；27項測試通過。尚未接上實際runtime、格式讀回與封存核准控制，不授予寫入。
- **實際可逆Git樹演練成功**：[CI 49296672704](https://github.com/Secileya/Novel/actions/runs/49296672704)，job 151677801193。275個候選搬移全部保留相同blob/mode/size，3份活動文件106條連結補丁；模擬樹 `84aff47ab09c7b0ba1a215a091974ac20da86664`，逆操作精確還原固定原樹 `239fa2f10a14069354c57336da23f68800bfc0bd`。僅隔離本地Git index及objects，無工作樹、ref或remote寫入；未正式整理或發布。開發交接 `da99842c5755e63aee7fe974d4511d1a16fed44a`。

**當時的下一動作（歷史，已被最上方現行控制台取代）：** U1/U2接合，以已核對275候選及回滾演練為基線，優先完成歷史固定版本入口與活動程式/導航引用的適配（611精確字串及106活動連結），675凍結引用保留原件，以相容閱讀入口處理；不需把所有歷史失效連結當作活動故障。對未解析候選、未匹配錨點及66混合資料進行批次實質核對，保留88無精確副本封存及所有版本。實際接入V6隔離工作區預覽、原生/文字共同基線讀回、授權範圍、CAS、receipt/journal及雙向寫入候選，測試新稿、兩端更新、衝突與不覆蓋。U1尚未退出，舊S3不復工；不未核准搬移、發布、部署或停V3。

## 歷史批次證據｜九、U1/U2 第三批實作：舊鏡像相容性與新核心接線（2026-12-14）

- 實際讀取私人V3部署驗收備份93,005字元與state.json（09:30 UTC；5439 mappings、5821 watch、16 reversePending）。新工作區52個已知資料夾ID與V3配置、mapped folders、discovery seen/paths/queue、watch、routes全部零重疊。備份中的實際函式以mock驗5項：新工作區未追蹤且不屬已知父層的新增檔不排入舊queue；已watch舊檔搬走仍按ID排reversePending；已知父層會觸發掃描；V3 enabled flag在lock前檢查，已啟動invocation可能在關flag後繼續；archive也能被鏡像至舊原始檔。這些是備份與狀態證據，非實際部署source/trigger讀回。
- 另一套獨立舊單向鏡像亦已查到（main tools/google_drive_mirror/Code.gs、Drive根實際29個直接項，狀態JSON當日08:49 UTC修改）。其syncHourly/syncDrain/syncQuick應一併納入writer清冊；不能只停V3便假定全部舊寫入停止。各Apps Script的ScriptLock互不等同跨專案互斥。
- 新 [workspace_sync_core.js](https://github.com/Secileya/Novel/blob/development/novel-sync-v6/tools/novel_sync_v6/workspace_sync_core.js) 已接入實際V6 build；新增 novelV6WorkspacePreview（暫停V6、既有locked fresh inventory adapter、只回傳統計、無寫入）及 createV6WorkspaceTransition（驗證舊writer停機排空、pending保全、基線一致、回滾保全新稿、完整驗收；只判定候選，不授權）。27核心、17轉換、43遷移測試均通過。專用 [CI 49298267569](https://github.com/Secileya/Novel/actions/runs/49298267569) 掃描及精確回滾成功；[offline CI 49298267553](https://github.com/Secileya/Novel/actions/runs/49298267553) offline job 151683399549成功，2373檢查（49模組，候選SHA256 1851167483fe0cff49a1133f53bfaed4d9dae7c8af467640bfec1f626d238c6c），family job上次查詢仍執行中。未安裝或實際呼叫GAS預覽。開發交接 `eaef9379280c97dc717ba98989279333f08049e3`。
- **切換約束：** 現階段保留舊程式運作，不搬其已追蹤ID、不重指舊根。正式遷移前確認所有writer、實際source/trigger/執行狀態、備份未同步新稿，取得授權後停機且排空（不能只翻flag），再固定最新main與Drive基線；遷移寫入前重查，驗收後才開唯一新writer。回滾時先停止V6、保全切換後新稿及版本，再驗證原基線，才允許舊系統恢復。舊鏡像保留為歷史，避免雙現行入口。實際Apps Script權限仍未具備，不在此輪停機。

**當時的下一動作（歷史，已被最上方現行控制台取代）：** 接入現有native preservation/format/placement/journal，完成新工作區共同表示的實際讀回及可寫雙向候選執行器，在隔離環境驗證新稿、同檔修改、衝突、CAS、中斷與不覆蓋；完成275搬移候選的相容導航、活動引用處理。正式遷移前的舊writer枚舉、實際部署讀回、停機排空、pending保全與重新釘定基線為硬閘門。現在不要求停止V3；不恢復舊S3，不未核准搬移、發布或切換。

## 歷史批次證據｜十、U1/U2 第四批：實際觸發器與停滯的 Full Delta（2026-12-14）

- 作者控制台截圖確認此帳號4個時間觸發器：syncQuick 22:05:34、syncHourly 21:25:45、fullNovelSyncNow 21:35:55、syncNovelBothWays 22:06:11（台灣時間）。V5/V6不在此清單；V5 B作者確認未裝，A不再用，無需安裝B/Unified。V5測試資料夾16項、V5最後checkpoint 12/9 00:23，無持續新增跡象。不是其他帳號全域排程或執行成功證據。
- 實際讀3份一致的Full Delta備份（13,250字元），只做Git→Drive不可變增量批次，每輪8檔、驗證收據後推游標，沒有反向寫Git。Drive根83項、5個AUTO批次，最新批次自11/25 18:36:40台灣時間未產生後續收據：38收據、37非空、000037.json為0-byte、無_COMPLETE。與舊R56只讀診斷一致；若部署與備份一致且游標37，會卡不可變收據衝突。未讀實際錯誤日誌或ScriptProperties。
- 歷史105路徑恢復驗收清冊已重新核對固定Git樹，105/105 path/blob/mode/size匹配；31份原件所在兩個ZIP當前provider SHA256及大小皆與舊驗收一致。其餘沿用36舊固定原件及38 AUTO原件驗收，沒有重新下載所有105原件；不把恢復驗收當AUTO完成或後續全部差分驗收。
- **作者現在可先移除且只移除 fullNovelSyncNow 的時間觸發器。** 它已長期停滯且不是雙向入庫；保留全部原件、收據、狀態、計畫及程式，不刪整個未命名專案、不修復或重啟淘汰的管線。其他三個暫留；作者已依指示回覆「好了」，記為 OWNER_REPORTED_TRIGGER_REMOVED，尚未獨立讀回最新控制台或排空狀態。舊單向及V3狀態文件仍停於當日16:49/17:30台灣時間，較晚觸發時間不證明成功。
- 上輪 [CI 49298267553](https://github.com/Secileya/Novel/actions/runs/49298267553) family job 151683398812與offline均已確認成功。最新開發交接 `43e9801fbde91b6f3b41919ed89df5d04c69cd81`。

**當時的下一動作（歷史，已被最上方現行控制台取代）：** 作者已回報移除Full Delta單一觸發器，無需再要求操作；繼續既定V6工作區共同表示讀回、雙向候選執行器、CAS/journal及隔離驗證，完成活動引用與歷史相容入口。不要繼續修補舊Full Delta或重新安裝V5。正式遷移仍需所有舊writer實際停機排空、pending保全與新基線核驗；本輪未改執行碼、未搬移/刪除原稿、未停任何觸發器。

## 歷史批次證據｜十一、U1/U2 第五批：實際隔離雙向同步核心（2026-12-14）

- [workspace_exchange.js](https://github.com/Secileya/Novel/blob/development/novel-sync-v6/tools/novel_sync_v6/workspace_exchange.js) 已接入實際建置，重用pinned Git、owner-only media/export、mirror parent/list及NovelV5Store，實作精確共同表示、兩端缺席證據、持久intent、原件保全、CAS、receipt、操作身分恢復與衝突保全。只有隔離驗證契約，沒有正式GAS mutation adapter；失去回應不盲重試、內容相同不自行認領、自動刪除拒絕。
- [CI 49311343710](https://github.com/Secileya/Novel/actions/runs/49311343710) job 151729424621成功：22項檢查，實際本地Git ref CAS及blob/sha256、磁碟checkpoint，3次實際隔離Git寫入、1次模擬Drive寫入、8個原件備份。新稿、BOM/CRLF、反向更新同ID、衝突、失去回應恢復及無循環測試通過。Drive及native保全見證為模擬，遠端及真實Drive寫入皆0。
- 已依官方Drive API export MIME支援新增Markdown/text精確投影，保留相對路徑.md/.txt；原生版本的副本、結構、附件、修訂覆蓋證據是D2G門檻。隔離測試證明native Markdown投影可精確寫入實際本地Git，尚無真實native copy/export新驗收。禁止把投影當可逆完整Docs，native G2D須另驗revision-aware writer（官方Docs batchUpdate requiredRevisionId），未實作正式反向更新。
- [整合CI 49311343706](https://github.com/Secileya/Novel/actions/runs/49311343706) offline job 151729462106成功、50模組、2392檢查（19 exchange）、22包測試，候選SHA256 `437e4c059e91efd5fdee3fcef4a046912fc42be8728a94034ddd19e7bcd2f38a`；family job 151729462627已核對成功。程式/測試提交 `2e2f3654b6e5f3204485c6fe0b2b99bdf076f3a3`，開發交接 `05ed588eef2d81e2f54fa03adf60b90855bb2d08`。未部署，未變更舊排程；275搬移候選活動引用與相容導航本輪未修改。

**當時的下一動作（歷史，已被最上方現行控制台取代）：** 將既有native preservation/evidence/transfer收據接到實際版本證據驗證，實作隔離雲端provider adapter（Git非強制ref CAS、Drive原子更新條件須實證、Docs requiredRevisionId及格式/附件保全；不能安全更新則保留原件與衝突）。以合成資料驗證原生Docs→Git正確.md及反向修改同ID，不以模擬見證冒稱雲端驗收。核對最新family CI；延續275搬移候選活動引用及歷史相容導航。U1/U2接合尚未完成。Full Delta作者回報已停；V5不再安裝，其他三舊觸發器保留至安全切換。現無實際GAS owner權限，不需作者現在操作。

## 歷史批次證據｜W1 雲端協定、原生版本證據與同ID更新（2026-12-14）
- [workspace_provider.js](https://github.com/Secileya/Novel/blob/development/novel-sync-v6/tools/novel_sync_v6/workspace_provider.js) 實作限定驗證分支的Git blob/tree/單父commit/非force ref更新及操作身分讀回，GAS固定host、owner隔離grant、paused runtime transport。Git非force為fast-forward競爭保護，非任意外部強制回退CAS。
- 實際重用原生copy、結構/圖片/可取得修訂、DOCX transfer密封journal讀回，綁定來源ID、版本、結構與匯出雜湊。11項組合測試使用既有程式與模擬provider；缺件、原件改變、位元組錯誤、撤權均阻止。
- 同ID Docs requiredRevisionId純文字範圍patch、讀回revision/版本/匯出、durable dispatch收據及雙方私有原件快照已接入exchange。17 provider及7 composition測試通過。rich Markdown、圖片、多tab/富格式、新native建立、原始Drive反向CAS仍須完成或保留例外，禁止直接重建或盲覆蓋。未接完整隔離fixture runner及owner配置，未做真實雲端寫入。
- [CI 49317956849](https://github.com/Secileya/Novel/actions/runs/49317956849) offline成功、2427檢查、51模組、22包測試，候選 SHA256 `21937ebbda995518d6951d98c30fc351a5a6543e735c52aeba59b88422b08b55`。本地Git回歸49316625721成功，最新family鏈job 151753022075 failure，近期固定main重現GENERATION_BYTES_MISMATCH。新阻塞獨立批次定位、修復生成物及索引；不覆蓋並行作者內容、不停止W1。W3遷移工具本輪未改。
- 程式固定提交 `7b3e15a835067604c01d3639819c698fb04869f9`、開發交接 `91319ce3bb80c1c95d21c92b51e616cf139040d9`，未搬移/刪除正式原稿、未改排程、未部署。最新工作只看最上方控制台。

## 歷史批次證據｜W1 fixture runner 與家庭生成根因修復（2026-12-14）
- W1 [workspace_fixture.js](https://github.com/Secileya/Novel/blob/development/novel-sync-v6/tools/novel_sync_v6/workspace_fixture.js) 與 provider 已接入實際52模組建置：schema 2 owner grant/fixture seal、獨立根與完整祖先、明確fixture Docs ID/名稱/路徑、owner-only/完整列表、固定合成文字SHA256、grant變更/trigger拒絕；私人native copy僅允許綁定已核驗copy receipt的專用唯讀取得。新增 `novelV6WorkspaceFixtureStep`，在同一實際ScriptLock內重用native copy、structure、revision index/export、DOCX transfer、私有兩版快照與exchange；每次準備缺少的一個證據項，已存在pending先復查不盲重試。程式固定提交 `6c6b178d62f0448f37ac65fe92da0fce0f344606`（前一批 `3456ee852d464799abfeb1202cb9edba8682194f`）。24焦點fence/task測試、[CI 49324186962](https://github.com/Secileya/Novel/actions/runs/49324186962) offline job 151775387894成功、52模組2451檢查；實際runner函式已入build，但完整GAS provider orchestration未live執行；缺真正bootstrap建立及密封CREATED_AND_READ_BACK收據，無法宣告可直接實測。富格式、新native、raw G2D CAS未完成。須驗證真實Docs格式及重複scope讀回預算，不能以mock冒稱雲端驗收。
- 家庭阻塞實際根因：main舊publisher成功生成master blob `87aad4f54241634654ca3990817206eb1e874123` 但並行作者提交導致非fast-forward push被拒（49311654350 job 151730586590，重新執行job 151769502930亦失敗）。已用CAS在最新main `5162d76a2c6e6911d118d9f7dd37fcdd9ac0e591` 僅發布先前實證通過的 `publish_family_generation.py` 與兩個既有publisher workflow，共3檔，提交 `dd0bbb834b1d197466bcb8af8024696d6bffce1a`；不合併整個PR或開發分支。既有排程/權限範圍不擴大，遇main前進重新生成而非rebase舊產物。實際 [publisher 49323817186](https://github.com/Secileya/Novel/actions/runs/49323817186) 成功發布 `521291e7a1a5b82a501e73876389a2613b952b43`（30生成檔）與 `1a7877b1c00c9d137c61a230af17efbb98bbb718`（1索引檔）；另一 [publisher 49323817205](https://github.com/Secileya/Novel/actions/runs/49323817205) 已重跑CURRENT。三個提交實際diff僅3工程、30生成、1索引，主檔未改。CI 49324186962 family-chain job 151775388611成功：1,653,365 bytes精確重構、29卷+導航、267索引、歷史5卷不變；同run實際本地Git競爭回歸2次嘗試通過。固定main完整family-chain通過，最新HEAD未見家庭相關差分。尚未驗Drive分卷及Gemini真實讀取，W6仍NOT_PASSED；不把此main局部修復當V6正式發布。

## 歷史證據（非現行待辦）
前版 CURRENT 完整原文與全部舊進度固定於 [重構前 main CURRENT](https://github.com/Secileya/Novel/blob/e592267d2836de2d0e3ebcc3dbe16079a13679f4/tools/novel_sync_v5/CURRENT.md)；[重構前開發交接](https://github.com/Secileya/Novel/blob/874c8b483c22cada3ff26020ecdc59acf9cffc9c/tools/novel_sync_v6/HANDOFF_CURRENT.md) 及原台帳保留。舊施工指令不再生效，不刪 Git 歷史。
