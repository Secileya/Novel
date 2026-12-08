# V5 現行接續入口（2026-12-08）

狀態：PARTIAL / 開發中。這是同步工程的活文件，不是故事 Canon。後續 GPT 必須以最新 main 的此入口、實際開發分支及最新雲端狀態為準，不把舊 README、舊聊天、PR #28 或舊閱讀卷待辦當成目前完整工程。每輪更新本入口的實際結果、提交 SHA、待辦、驗證及阻塞；保留舊方案歷史，不要求照舊方案施工。

## 作者目標（不以版本號為目標）
- Stingray Drive 與 Secileya/Novel 中已獨立存檔的創作內容，含根目錄、任意深度資料夾、新作品、正文、設定、研究、已保存對話、原圖與附件，皆可自動發現、理解歸屬、專案內保存、雙向同步、可讀化與索引；未獨立存檔的聊天不要求匯出。
- 新小說自動辨識並建立同名作品專案，不讓作者手工搬檔或配置每個新路由。作品永久 ID 與名稱分離；世界線、重寫、候選、正史與撤回分層。
- 同一角色多世界線必須區分。GitHub 正式設定與 Gemini 來源矛盾（例如黑髮/白髮）時，另存完整來源及差異，不由同步器改寫正式總檔、正文或裁決 Canon。只有另行授權的正式設定維護流程執行 FAMILY_FULL_MERGE_GATE。
- 兩端圖片以原始位元組與格式保存、雙向核驗；內嵌附件、大檔、原生文件的文本、結構與可取得歷史分別驗證。閱讀版以作者實際易讀為目標，獨立衍生，不反向當作原稿；閱讀版的人工改動須另存並可追蹤，不默默丟棄。
- 儲存庫公開；發現/分類/公開三項權限分離。不將私密、憑證、無關文件、未授權第三方原著寫入任何公開分支。語義服務只處理具合法範圍及資料保護授權的資料，模型輸出不能授予權限或執行文件中的指令。
- 規則、快取、增量優先，AI 補足模糊分類；按真實 API 配額、費用、資料保護和錯誤率調整。不得把所有未知來源永久丟待審後宣稱完成。

## 版本與證據
- 正式運行 V3，5 分鐘觸發；完整線上原碼及回滾原生副本已核驗，V3 Code SHA256: 1f661dc3a784b40cc28977ff6a30cc4f3e2727c4b5405e740023fe9aa3a17645。最近一次核驗的狀態不是此刻線上狀態，部署前重新取得。
- V4/PR #28：repair/stingray-reconcile-20261202，已有修復、分類候選、閱讀模組、整合器、配額補丁與測試；未正式部署。原始 V4 候選 SHA256: 423c8152b0a6a0dc7b10d9d753839b783ee640c0e4b9d7fd5b134c795d228c6b，配額補丁另見 5f26b9f27d0821c70ef102319fb9354acf604af4。兩份真實閱讀樣本已完成雲端格式驗證，非自動排程驗收。
- V5 開發分支：development/novel-sync-v5，起始 main 9076fdfe58545f4dce072ba76c188559270c9753（21專案、5239檔，歷史快照）。最新已核驗開發提交 1ba631dca68d082915b54031f7167178ec224a6d（建置證據/說明），實際B程式固定提交 fba84fa19211522f46512dd13a20bdff46a1743d，builder/setup/selected runner bf77d70bfb8a1e632ee6aba32d651bc87522edfa。新增20項；最新程式提交讀回重跑255項（20新+235相關回歸）通過；347項為歷史累計（327+20，非本輪全套）。B private bundle實際組裝並存私人Drive，Code SHA256 534d08c2667aa92883e994b0fdabac3fd1ebcc9451205bdd5f23cc04a47ab27d，131791 UTF-16 code units，兩份載體讀回一致，未安裝。上一輪私人raw/audit d43f8f42de4562e020e250f7022b8dc6a72de99b、合成Git adapter 1fab1ecb5b354c724058bcd1cae1a3e76530f1cb、B runtime aa00d2263318a2ae73284c2c37cb6a9f17f514ef保留。上一輪公開橋接3d3c59b8d6b8fc12d738cb9d2d3f2e7560d15a4f及控制分片6a49dd2fe31ea7bb8cb95a1f62737e4832e7261c保留。原B私人來源worker eea88949a63fec08d500a623894473281a21246d、重評84f4ea0628a033012729bb87bfa97c684876d8f7保留。A隔離候選仍為65a8951，SHA256 a22bcecffae4e5f98c00dfb9adb0a5975a673dbc1d5fc3d3122449d376969972，首次實際執行限流，尚未收到重試結果。B未安裝。
- 最近一筆實際同步索引：2026-12-08 16:59 台北，5030 VERIFIED_DRIVE、209 EXCLUDED_DERIVED_OR_HISTORY、正向待映射 0；反向待處理101、錯誤382（373舊映射錯誤、8 URL Fetch 配額、1封存）。這只是歷史快照，不是 V5 驗收。

## 實作優先順序（可依證據重排）
1. 專案身分、來源/版本身分、只增原件及公開權限政策核心；真實專案基準、回歸測試。不要讓來源導入經由舊寫入閘門覆蓋正史。
2. 私人持久 registry/ledger、全範圍 metadata 增量與分片，處理根目錄、巢狀資料夾、共用範圍、快捷方式、移動、撤回及失效游標。實際列出排除與尚不可存取範圍。
3. 語義分類：先規則/索引/快取，後模型；內容證據、世界線、同名多作、新作聚類、圖片判斷，模糊項目重試與更正。API 授權與資料保護尚缺；不得自行開通付費或假稱接入。
4. 安全執行器：新作註冊與專案內原件存檔原子化或可恢復；雙向原件傳輸、原生多表示形式、大型圖片、衝突保全、內容差異記錄；保留現有 V3/V4 有效程式並修正缺陷。
5. 閱讀層及專案索引（原生內容、複雜文件、長篇、增量刷新、人工修改保全、防迴圈）。
6. 取得正式 Apps Script 更新接口；備份與鎖定生產基準，隔離真實雲端測試、分批正式啟用、全庫差分。尚無可用原生部署寫入接口；先做能獨立驗證的工程，不重複無效瀏覽器搬碼。
7. 按 SYNC_FULL_GOAL_GATE 與 SYNC_READING_QUALITY_GATE 獨立驗收，未解釋缺件/錯分/未處理/錯誤/無驗收證據一律 PARTIAL/BLOCKED。手動補檔、模擬測試、完成觸發器、候選程式均不代表整體成功。

## 允許自主改進
作者明確要求不要死守目前方案，有改善空間就修改。可改 V5 模組、架構、技術選型、階段順序，必要時替換底座；先基於實際原始碼、官方限制、可重現測試及真實問題作判斷。記錄修改原因、舊方案處置、遷移影響及驗收證據；不得為方便施工降低作者目標、改正史、隱藏缺陷或未授權增加費用。版本號只是識別；真正目標是完整可用的自動化。

## 每輪接續
讀最新 main AGENTS.md 與本頁，讀最新 V5 開發分支的 README/測試/提交，再核對實際 Drive/Script 狀態。更新本頁時使用最新 main SHA 的比較式寫入，避免覆蓋其他對話；保留原有規則。此入口優先於歷史工程施工順序，但不撤銷其他創作規則、保全規則與硬驗收閘門。

## 唯一現行施工停點（2026-12-08）

### 已實作且核驗的候選程式（未上線）
- 專案 registry 21永久ID、來源保全政策、設定衝突只增原件；32 policy 測試；16 ledger 測試。分片不可變checkpoint、manifest/pointer CAS、Drive changes 增量adapter與游標失效重掃，共22 persistence測試。公開範圍授權發行器13 authority測試。前輪提交8170d87d10ba1da3333ddf77fc04e0cc27313003。
- 本輪 private control_state.js：使用不可變store保存registry、scope policy、精確版本綁定及撤銷紀錄。已驗證的舊版本在新版本僅作歸屬線索；再授權需重發並核對最新policy/registry revision。模型不能授予權限；仍需執行器持鎖及寫入前 live recheck，不宣稱跨服務原子性。
- semantic_evidence.js：本地名稱線索、逐段原文引用驗證、provider-neutral structured output request及注入式worker，依來源/版本/digest/表示格式、registry、模型與政策版本建快取鍵；送出前需要對應來源的獨立資料處理授權、費用/資料保護/服務條款核准、真正來源digest與live版本核對，持久預留額度後才呼叫；拒絕/失敗保留來源與待核狀態。尚未配置外部模型、實際私有cache/budget adapter或發出API請求，沒有付費。
- 本輪33項control/semantic測試從Git讀回重跑通過，SHA256自測標準向量通過；網路、私人儲存與模型接口為mock。累計116項（前輪83未改的回歸組、本輪33）。開發分支 acceptance_control_semantic.json 保留實際測試範圍。

### 真實資料證據
- 本輪讀取5份既有原件的Drive可讀全文和各自GitHub專案現存全文：十日終焉3、方九×莉雅1、末世莉月1，5/5字串一致；同名兩份總帳仍是兩個獨立版本/來源。connector未提供原生version，沒有發行正式live綁定或公開grant；文字一致不等同native bundle或附件驗收。
- 真實本地標題試跑3份：第一版僅1份正確、十日終焉2份錯指家庭總檔；修正空格、書名號及正文引用後2份正確、末世莉月因工作規則前言變未判定；再修正前8個非空、具標題形狀的有限行之後，3/3正確唯一作品線索。僅標題證據，非AI分類或正式入庫。無標題正文及多世界線仍需內容/來源/獨立證據，不以角色名替代。
- 先前真實metadata probe：root59項14線索、全球劇變重啟4項0線索、晨曦來源40項8線索，共103項，81無名稱線索；三範圍非完整盤點，connector無version及changes token。V3真實運行索引仍需每次部署前刷新。

### 最新實作及實際傳輸驗收（本輪）
- 真實隔離Git分支 validation/novel-v5-transport-20261208，最新fixture commit 0fb512787a0502b46570cf0d9b83bc72bc806324；位於tools/novel_sync_v5/validation_fixtures/，只有非敏感合成素材，不得合併至main或當作小說。Drive隔離區沿用私人控制下的驗收資料夾，未把私人控制ID寫入公開清冊。
- Drive→Git PNG 101 bytes，SHA256 fb146e2649d14f69e7c5fd132afe3d2638c00c03f838c024b737bb2ba411d8c0，Git blob 8657510099886d4ad24d578b4995cbe8f56efef6。原圖讀回完全一致。預設UTF8 Git fetch拒絕圖片，已驗證fetch_file encoding=base64可讀回真正二進位。GitHub→Drive PNG使用Git讀回base64在本地重建原始快照、再上傳，101 bytes讀回SHA256一致，無轉檔。
- Drive→Git native Docs純文字匯出v1 72 bytes SHA256 c26014a45ab07dad5442737179c0b5056b3fbd549ce47d6ce07b15d159f223e3，Git blob a46040191b0a3c76b7eedf98c0df35bd13da9c90。保留BOM/CRLF/Unicode。反向文字使用已逐byte與Git核對的Drive raw carrier上傳，72 bytes核驗一致，但不是完全獨立Git origin文字傳輸，仍欠驗收。修改隔離Docs後v2 104 bytes SHA256 6494ce8b395f1f94108ae056941b8f64cb6e8481f10fe874579aef5740bef074，Git blob 59f6782fb8772097ba6e69efe5936fb53d131ce0；v1與v2皆從同一最新隔離commit讀回確認，v1未覆蓋。這是人員/連接器分步實測，不是V5 executor實際跑的雲端工作，也不是native bundle。
- transfer_executor.js 已串接既有project registry、scope grant issuer、control revalidate與source-only plan；以注入IO處理單writer、stable read、private preservation+receipt、create-only CAS、destination exact readback、durable write intent、source/policy寫前寫後重驗、差異及索引更新。16個mock測試覆蓋原稿不變、重跑不重寫、授權撤銷、私存收據、讀回錯誤、回應遺失後恢復、索引失敗、immutable collision及寫後競態。讀回最終程式重跑通過。實際private journal/IO adapter、索引/差異冪等、新作註冊reservation仍欠；不能把注入的IO契約算成實際執行。寫後撤銷只能阻止後續索引並記錄已發生的公開寫入，不能抹除Git歷史。
- 本輪決定優先實測傳輸，而不是先接外部語義服務；正史、main小說、V3、觸發器及付費API均未更動。測試檔留在隔離區，不需要作者搬檔。

### 最新實作停點（2026-12-08 19:53後接續，覆蓋上方舊施工次序）
- 獨立 Git origin 合成素材 commit 24cdc6b237891c3307acbe38f6fd961d36e115fc，驗收分支 validation/novel-v5-transport-20261208。PNG 68 bytes、Git blob 7e1c6e5e96e8a11fc8c493005b1b1f32603b4bea、SHA256 c3cf66b1e324310fd0496aa628dab09cb9abac62767deb3b1829d6744b94db4f，從Git base64讀回、本地重建、Drive上傳後base64逐位元組一致。非既有Drive來源、非自動排程。
- 獨立 Git origin文字44 bytes、Git blob f117ee8d44e75505b036a5ffff27b1d1b99e6c62、SHA256 0f41123410a0b7a45410488f7aeb05bb70b6fff474adad3e03161d8990901218。原始Git bytes及本地重建已核對。個人Library合成文字快照成功建立，但Drive upload不接受該類型file reference；以native Docs重建的純文字匯出為42 bytes，缺最後CRLF；修正嘗試仍42 bytes，Docs connector另遇HTTP429每分鐘讀配額限制。保留驗收資料，不將此列成功；不得用閱讀等價掩蓋原件差異。合成Library檔保留於Novel_V5_驗收專用，不是小說。正式raw bytes傳輸應直接使用Git base64及Drive raw，不走Docs。現有正式小說與V3排程未改。
- apps_script_transport.gs 已接入真實Apps Script服務與V3 nsGh_/nsGitBytes_/nsSha_/nsDriveBytes_，單writer、驗收branch嚴格guard、明確指定合成fixture及hash、owner-only資料夾與privateIO、不可變raw與讀回、Git固定head且create-only及non-force fast-forward，source讀前讀後核對version/metadata；反向直接從固定commit/blob讀bytes並保存private raw；私有job與event snapshot+pointer保留歷史，索引事件冪等。本模組是隔離fixture專用，不是正式授權政策/完整同步器；不讀寫main，不安裝trigger。9個mock測試Git讀回重跑通過。實際GAS adapter及owner-only權限尚未在雲端跑過。
- build_isolated.cjs 以核驗V3 code SHA256 1f661dc3a784b40cc28977ff6a30cc4f3e2727c4b5405e740023fe9aa3a17645 為硬前置，抽取六個必要傳輸函式、縮減NS、禁止模糊寫入自動重試、組合V5六模組。以實際備份source組裝，40787字元、Code SHA256 bf31cb0844af2d5f75f0eefe3c94ba006468c60e3cd3876c4b73b847539fe730，語法通過、JSON匯入roundtrip一致、重讀Git組裝器重新組裝同hash；未包含正式排程入口或原正式路徑ID。輸出含帳號身份，僅私人存放；組裝測試在記憶體執行，未實際將生成的Code或import JSON裝進Apps Script。使用說明ISOLATED_RUNTIME.md。不能將組裝成功當作部署成功。
- 自行判斷優先做可隔離執行的最小bundle，而非直接將所有V5模組與V3/V4正式排程拼接。仍有缺點：隔離adapter使用全tree多次讀取及每job ScriptProperties pointer，不適合大規模正式盤點；source多次完整重讀亦耗額度；正式registry/ledger/授權及對應閱讀索引尚未接進來。私有event不等同正式索引更新。新專案reservation、複雜原生文件、圖片內嵌及大型附件仍未完成。未開通付費API。

### 中斷後重新核驗（2026-12-08）
- 上一輪確實提交兩批效率改善，後續配額、組裝及交接未完成；中斷原因不可確認。不要重做已提交的工作。兩份acceptance_*_efficiency.json是相同mock情境前後比較：首次Git全樹4→2、重跑2→1，Drive原件4→1、metadata8→5；5239筆合成清冊單檔變更讀36→5、寫2→2，空閒同游標讀35→1、寫1→0。全量重掃結束及完整稽核仍須全讀。22項原持久化回歸通過，另7項清冊效率及3項傳輸效率新增測試；此前141項總數基準加10項為151項歷史通過紀錄，未做本輪全套重跑。非正式API耗量。
- 原生隔離builder的MODULES只有policy/authority/control/executor/private_store/transport，沒有checkpoint_store、ledger_core、drive_inventory、semantic_evidence。故隔離傳輸成功不能代表清冊、增量監控、語義、讀取品質或正式完整同步成功。已提交的按需分片尚未接入隔離runtime。不得把舊40,787字元bundle當作最新候選。
- 配額控制尚未完成：舊builder僅阻止mutating HTTP自動重試，無完整budget/cooldown；V4 quota patch可參考但不是V5已接入。Drive Advanced Service、DriveApp、UrlFetch各自的實際成本須分辨；不能以單一計數冒充官方總配額。需確保配額中斷後可安全恢復，並保留最低限度的收據/狀態保存機會。
- 目前無已核驗的Apps Script原生寫入及執行授權。Google Drive連接器可讀備份，不等同擁有script.projects或script execution API授權。原生接口及必要使用者授權若確實缺失，明確記為阻塞，不反覆付費搬碼或以新mock掩飾。正式V3、小說Canon、觸發器未變。
### 效率版本收尾已完成（2026-12-08）
- 最新程式65a8951eb5d1e076030d5d3a4d19dd6dd4f3a620；已核驗最新驗收提交896b60ca349f06f4b852bbd9aeb21bc364f52479。保留Git固定commit快照、live head/ref non-force guard、Drive stable read前後metadata及hash、寫前寫後live版本、partial shard CAS與全量重掃必要核對。快取僅同一git adapter instance，非正式跨批共享快取。
- isolation_budget.js及整合：180秒操作邊界、40次UrlFetch、100次Advanced Drive、40次邏輯blob讀取；各自計數，不冒充官方配額。遇429或明確限流，尊重Retry-After/Git reset並保存cooldown；每日配額錯誤保守一小時後可再檢查，不宣稱配額重置時間。不重試模糊HTTP寫入。Git ref寫入前留8 fetch/16 drive/8 blob與30秒讀回預算；中途限流可能阻止收據，使用既有durable intent重跑核對。預算暫停不誤標來源已變；實際provider回應與中斷尚待雲端驗收。正式每日調度仍待接入，不能宣稱V3配額已改善。
- 9組165項完整離線回歸從Git讀回重跑：32 policy、16 ledger、22 persistence、13 authority、33 control/semantic、7 checkpoint efficiency、18 transfer、12 GAS transport/efficiency、12 isolation budget。真SHA256標準向量驗證；外部IO仍mock，Git測試digest為模擬。效率測試數字不變：首次Git全樹4→2、重跑2→1，Drive raw4→1、metadata8→5，5239筆清冊單檔36→5、空閒35→1、空閒不寫。正式初始盤點/重掃末頁與稽核仍全讀。
- 用實際V3核驗備份重新組裝，Code 45626字元、SHA256 a22bcecffae4e5f98c00dfb9adb0a5975a673dbc1d5fc3d3122449d376969972；manifest canonical JSON SHA256 256c0b694dd4c238d602cb988cf2880c6a6e5a204dfc5278e218bd9d690683c9。語法、可重現性及import JSON roundtrip均通過。實際Drive既有隔離控制資料夾保存native Doc JSON載體 `NOVEL_V5_PRIVATE_隔離匯入JSON_65a8951_未安裝`（46993字元ASCII escaped JSON）；核對parent及讀回解析Code與manifest完全一致。原生Script尚未安裝，owner-only權限須runtime重驗。私有ID不放公開Git。舊40787字元bundle不再是現行候選。
- 原生Apps Script API授權仍是實際阻塞：官方projects.updateContent可替換HEAD（https://developers.google.com/apps-script/api/reference/rest/v1/projects/updateContent），需啟用Apps Script API並授予應用script.projects等必要scope（https://developers.google.com/apps-script/api/how-tos/enable）；當前Drive connector無原生Script寫入/執行action。此輪未嘗試繞過授權或付費、未修改任何正式Script或觸發器。不能只因可以讀備份就當作可寫。
### 第一次真實雲端執行（2026-12-08 22:32 台北時間）
- 作者回報開啟Apps Script API、建立獨立Novel V5專案、貼上最新版Code、設定隔離參數及專用90天GitHub token（不記錄秘密或私有ID）；執行畫面顯示開始22:32:09，22:32:18輸出 `{"status":"DEFERRED_RETRY_REQUIRED","reason":"ISOLATION_PROVIDER_RATE_LIMIT","retryAt":1796743938193,"requests":{"fetch":2,"drive":2,"blob":0}}`，22:32:20執行完畢。這是作者截圖提供的實際運行證據，非mock。隔離候選在雲端啟動並進入配額保護；尚未成功傳輸44-byte Git原生文字，沒有REPRESENTATION_VERIFIED。單獨讀回新Script source時Drive connector HTTP403，不能宣稱安裝hash已核驗。
- retryAt換算2026-12-08 23:32:18.193台北時間。一小時冷卻與目前程式對每日配額類錯誤的判定吻合；依執行路徑推測第二次UrlFetch時受到限制，但紀錄未保存服務名稱與完整錯誤，不能確認根因。正式V3若仍持續消耗同帳號服務配額，可能影響隔離執行；不能保證23:32後實際配額重置。未達自訂40次上限，非V5本次處理量過大。不要刪cooldown、改token、反覆重跑或擅停正式V3來繞過限制。
### B層整合進展（不受A配額阻塞）
- 6a5596083a16bd7e27f55e257e998d8c0408c7de：work_queue.js將待處理工作與inventory row結合，避免changes cursor已提交但另一份enqueue尚未寫入而漏檔；版本metadata identity、租約/nonce/到期重領、private pending/retry/exclusion evidence、readback收據、舊版本保留。ledger_core.js在重掃/變更保留歷史workReceipts，只有相同metadata保留工作狀態。
- ae7d76b849e240a214674d04452593ed951c7230：checkpoint_store.js提供loadShard與shardCount；work_queue.js持久輪轉cursor、一次只載一分片、CAS claim/settle、權限及表示形式重評接口；原生Docs即使一份文字驗證成功仍標NATIVE_BUNDLE_PENDING；未知MIME標REPRESENTATION_SCOPE_PENDING。原始單一表示檔才可標REPRESENTATION_VERIFIED。無工作仍可能每分片更新cursor，後續應改同輪空閒掃描/事件喚醒，避免空閒寫入膨脹；歷史收據目前同row存放，長期需要獨立不可變收據物件與分片容量管理。
- 本輪11 queue+7 rotation，另16 ledger+22 persistence，從Git讀回重跑通過；外部IO mock、測試digest非正式hash。未重跑其他組，故183是歷史測試累計，不能當本輪全系統通過。尚未接真實worker、Git reverse discovery、私有policy/live source proof、native bundle verifier或排程，未部署。不將內部租約等同跨服務鎖；外部寫入仍需single writer及live source/recovery fence。
### B層：真實metadata API接入與內部變更循環修正（本輪）
- apps_script_inventory.gs新增獨立novelV5RunInventoryIsolated()，預設停用，明確metadataScopeApproved、writerId、owner-only控制資料夾、user scope、METADATA_ONLY；使用實際Advanced Drive Files.list/Changes.getStartPageToken/Changes.list接口、private store及單writer lock；每次提交一頁，先start token後list再replay，斷點可恢復。獨立inventory_user命名空間，不碰A journal/正式V3，不需Git token、不讀來源正文、不向Git或來源寫入、不建立trigger。僅私有checkpoint寫入；shared-drive roster尚未接入runner，控制根直接子項排除不代表遞迴控制子樹及移入/移出核驗已完成。官方參考 https://developers.google.com/workspace/drive/api/reference/rest/v3/changes/list 與 https://developers.google.com/workspace/drive/api/reference/rest/v3/files/list 。合併7模組35969字元語法檢查通過，沒有UrlFetchApp.fetch/newTrigger/正式write入口；尚未輸出正式安裝包、未上線、未執行真實Changes API。
- work_queue.js以單次manifest固定快照讀取分片，claim與輪轉cursor同一CAS提交；全輪無工作不寫checkpoint，mock 16分片完整空閒讀17物件，revision/最早retry deadline且最長5分鐘的idle hint讀1物件，不寫；retry到期或revision改變重新查找。idle hint的實際持久adapter尚未接入，不能宣稱正式worker已運作。
- 實作時發現私有checkpoint也會生成Drive changes，若每批僅有內部變更仍寫新checkpoint，會造成回授循環。現在LIVE完整coverage時，僅內部/空terminal page以ScriptProperties小型游標sidecar推進，綁定不可變manifest SHA256+revision及checksum；下一個真實變更接續effective cursor，sidecar遺失/損壞/舊manifest時重播原cursor。完整空閒或內部terminal page在mock皆1次manifest讀、0次Drive checkpoint寫；內部頁有next時仍可能建立checkpoint，初次盤點/重掃終點也仍需全量核驗。須補多頁空變更、控制子樹移動及實際雲端配額驗收。
- 18項新整合測試已從最新Git讀回重跑（包括第一次pointer失敗恢復、內部回授、游標校驗/遺失、實際變更接續、idle/lease）；原16 ledger+22 persistence+11 queue+7 rotation共56項相關回歸通過。測試IO模擬，digest為測試注入非真SHA256；201為165+18+18歷史通過紀錄，非本輪全套。無實際B metadata盤點、來源原件傳輸、公開授權、語義或完整自動化完成宣稱。
### B層：可信來源私人raw保存及自動重評（本輪）
- eea88949a63fec08d500a623894473281a21246d：source_worker.js、apps_script_source_worker.gs，新增novelV5RunPrivateSourceIsolated()，預設disabled。使用實際Advanced Drive Files.get/Files.list/Files.create及DriveApp raw blob，與metadata runner共用inventory_user清冊及同一writer lock，選取version lease、來源讀前核對清冊version/name/MIME/parent、完整單父祖先鏈直至My Drive root、拒絕控制子樹/shortcut跟隨/無法證明祖先/非owner或shared；明確由owner核准的private read scope、deny優先、MIME及大小限制。raw讀取後再核對版本/祖先/政策，保存私人不可變raw、SHA256及長度讀回；寫後來源若變動保留歷史證據，不升級為公開已同步。private proof與清冊狀態同一settlement交易；舊版本與原件保留。無Git寫入、無外部AI、無trigger。私人讀取規則不同於公開scope授權；現未配置實際規則，不得全Drive讀取或公開。
- 84f4ea0628a033012729bb87bfa97c684876d8f7：METADATA_PENDING可在private read policy revision改變時自動重評，預設6小時再核對，避免父資料夾移動但子檔不單獨出現changes而永遠卡住；保留原件歷史。以revision、policy revision、deadline及checksum存持久idle hint，最長5分鐘有效，僅ScriptProperties。這是保守的初始設定，不是固定正式排程，實際配額後可改。授權配置修改必須增加revision；政策撤回在read前及private save前重新核對。實際長期全庫metadata recheck成本需量測；原生文件、shared/shortcut、大檔及未核准scope保持待核，不是已完成或永久排除。
- 最新18 source worker測試、18 inventory、11 queue、7 rotation、16 ledger、22 persistence，從Git讀回重跑，共92項；外部IO及digest皆mock/test injection。9模組49345字元合併語法通過，尚未形成最終安裝包、尚未在GAS執行。219為先前201+新增18的歷史測試累計，非本輪全套。限制：真實Drive root/ancestor欄位、owner-only raw readback、失敗後找回同key物件、持久idle hint需雲端核驗；metadata祖先探測成本可能偏高，控制移動/共享權限及跨scope仍須處理。privateReceipts仍隨row累積，須收據分離/容量管理。公開分類、registry/scope grant與source-only executor正式adapter尚未接到此lane，不能宣稱雙向或完整同步。
### B層：私人原件→公開授權橋接與控制清冊效率（最新一輪）
- 3d3c59b8d6b8fc12d738cb9d2d3f2e7560d15a4f：新增publication_worker.js，改work_queue.js以獨立publication lane/cursor選擇有已驗證privateProof的PRIVATE_PENDING；公開租約過期只能由公開lane重領，不讓private worker重下載原件。未授權等保留PRIVATE_PENDING與原收據；公開政策/分類/registry/讀取政策版本改變或6小時到期可重評。公開成功收據必須吻合原private key、objectId、version、raw SHA256；同一來源的新版本仍沿原清冊流程處理，保留歷史。
- bridge重新核對私人收據key及byte digest、可信private object身分/owner-only、live source版本/祖先鏈/讀授權及lease，再以實際既有V/C/A/E/M模組完成分類、grant、source-only create-only、獨立目標readback、差異/索引更新與C.bind版本綁定。現階段env.readPrivate、screen、projectEvidence、cachedProposal、Git CAS、journal、索引為注入式可信adapter契約，尚非真實Apps Script公開runtime。內容screening須提供明確版本/表示/digest/registry/public policy綁定與private/credentials/third-party/derived檢查證據；不因單純檔名或模型建議授權。cached proposal只在既有語義驗證與本地證據一致時可用；本輪未呼叫任何AI服務。仍只支援已知作品的候選公開流，新作品需要reservation。
- 追加寫前/差異/索引/綁定fence：在executor取得目標head後、實際createOnly前重新驗證授權與分類；寫後撤銷停止後續索引，已發生的Git公開歷史不可抹除。模擬遺失寫入回應與索引失敗重跑不重複建立目的地；真正append-only journal、索引/差異冪等、實際目標head及讀寫API仍須實作/驗證。
- 25項新公開lane整合+11 queue+7 rotation+18 inventory+18 source+18 transfer＝97項，從提交讀回在V8重跑通過，見acceptance_publication_worker.json。IO mock、deterministic test digest非SHA256，沒有實際公開檔案或Drive私存讀寫。第一次測試載入及工具呼叫數限制已透過修正載入及分批提交處理，分支更新與讀回成功。
- 6a49dd2fe31ea7bb8cb95a1f62737e4832e7261c：checkpoint_store.loadKeys與control_state.readForSource，C.bind只CAS來源key與不可變binding receipt所在分片；publication重驗只讀當前來源分片與manifest的registry/policy header。相同合成控制資料：單來源讀17→2（0寫），bind讀20→6、寫3→3，完整狀態相等、其他binding/舊版本保留、拒絕stale revision和immutable collision。wake revision組合改依read/registry/public policy/classification/screening版本，不因其他來源成功binding無謂重評全部待核。新增8效率+25 publication+33 control/semantic+22 persistence＝88項從Git讀回重跑通過，見acceptance_control_efficiency.json；測試與前段25項重疊。上述儲存物件讀寫量為離線mock，非實際Drive配額。
- 最後另從6a49dd2fe31ea7bb8cb95a1f62737e4832e7261c讀回重跑publication25+queue11+rotation7+inventory18+source18+transfer18＝97，與同提交效率8+publication25+control/semantic33+persistence22＝88合計160個不重複測試（25重疊），全部通過。兩段增加33個新測試，歷史累計252（219+25+8），不是本輪完整全套。B仍未安裝/運行，無實際policy配置、live公開授權或原件公開入庫；A及V3不變。尚需實際owner-only私人raw讀回、持久分類/安全篩查證據、隔離Git adapter、append-only journal、索引冪等及配額/長祖先鏈測試。控制分片優化不解決privateReceipts隨inventory row增長，仍須獨立收據物件。讀取政策全域disable與實際服務錯誤的持久hold/retry分類也應補測；不宣稱所有故障已閉環。

### B層：實際服務候選介面、不可變audit與合成隔離執行入口（最新一輪）
- d43f8f42de4562e020e250f7022b8dc6a72de99b：publication_storage.gs實作owner-only raw reader，讀取前後重新核對folder/file權限完整分頁、owner/shared/driveId、parent、MIME、version、size、writer/appProperties、SHA256與位元組長度；使用實際GAS Advanced Drive/DriveApp/Utilities介面，須同一writer lock。無法確證即拒絕。private raw不必重下載原始來源；35項合成mock測試通過。
- 同模組實作私有append-only journal與difference/index event、精確版本的owner attestation：每namespace固定最多16個ScriptProperties指標，分片map+不可變節點、hash/readback/CAS、歷史鏈、相同event去重且衝突拒絕。journal保留WRITE_INTENT等舊節點，避免重跑覆蓋歷史；pointer失敗保留舊頭，未連結orphan物件仍待盤點。分片2Mi字元上限，尚需容量治理；這不是inventory privateReceipts分離，後者仍待做。證據綁source/version/raw digest/MIME/label/bytes/registry/policy/evidence revision，明確owner attestation；不是已完成的自動內容安全篩查。私有index event不等於公開專案或閱讀索引。
- 1fab1ecb5b354c724058bcd1cae1a3e76530f1cb：publication_git.gs使用真實GAS既有V3 Git primitives候選介面；限Secileya/Novel、專用validation/novel-v5-publication-YYYYMMDD分支、小說/V5_合成驗收下唯一精確raw路徑，僅程式內建ASCII合成原文NOVEL_V5_SYNTHETIC_PUBLICATION_FIXTURE_V1+CRLF；即使任意bytes自帶匹配digest也拒絕。檢查固定commit/tree完整性、祖先目錄/普通blob、expectedHead、create-only、non-force、Git blob SHA及raw SHA256讀回。publication_worker傳遞live guard，在公開blob及ref操作前再核驗；晚撤銷可能留下合成未引用blob，不能以ref未更新宣稱未公開任何物件。真正跨服務競態仍不能完全消除。28項mock測試；無實際新Git validation分支、無實際公開原件寫入。另修正private讀政策停用/已知PRIVATE_*錯誤停在待重評，保留quota defer。
- aa00d2263318a2ae73284c2c37cb6a9f17f514ef：publication_runtime.gs新增novelV5RunPublicationFixtureIsolated()，預設disabled；要求真實B inventory已LIVE及指定合成文件的private proof、精確sourceVersion、專用隔離config及owner synthetic approval。單writer lock內分步建立publication_fixture_queue、publication_fixture_control及獨立限單一合成來源的公開policy；不重新授權已撤銷policy，不改正式B row/workReceipts，不改main/正式小說，不建trigger。從private proof讀回實際bytes並與固定內建合成原文核對，才自動保存fixture screening/分類attestation，再接B publication bridge、Git adapter、private audit及版本binding。fixture-only status不作全庫/正式公開驗收；公開路徑包含已明確批准的合成來源ID，不能使用真實私人控制ID或將其當作真實來源通用公開規則。正式來源識別的公開路徑私隱設計仍待核定。
- 12項runtime mock整合測試：B原件收據→獨立fixture queue/control/policy→private raw讀回→bridge→注入Git IO→audit/綁定→驗收，測試重跑、損壞、版本變更、失去response及policy撤銷。runtime測試Git IO為mock接口，Git adapter另有28項mock，尚非兩者實際雲端完整鏈。最新固定Git提交讀回重跑75新（storage35+git28+runtime12）及160相關回歸（publication25+queue11+rotation7+transfer18+control/semantic33+inventory18+source18+persistence22+control efficiency8），合計235項通過。V8 deterministic test digest非真正SHA256，實際GAS實作使用Utilities SHA256/V3 Git SHA。19模組合併131047 UTF-16 code units語法通過，未含經驗證V3 primitives及最終安裝包。三份acceptance JSON為候選mock證據。
- 自行選擇先用固定合成原文而非任意使用者文件驗收；日誌指標分片避免每工作占用ScriptProperties。fixture runner目前需要分步初始化、掃分片定位單來源，固定200 Drive/100 blob/40 fetch及180秒為候選每輪邏輯budget，非官方或真實消耗；可能仍需分片定位、減少重複祖先核驗、持久idle/預算優化及跨步恢復。當前A仍未取得重試結果，B未安裝未執行；無正式policy、外部AI、原件公開、實際閱讀索引或正式V3變更。327歷史測試（252+75）不代表整體驗收。

### B層：可重現統一安裝包與合成驗收準備（最新一輪）
- bf77d70bfb8a1e632ee6aba32d651bc87522edfa / fba84fa19211522f46512dd13a20bdff46a1743d：新增build_b_isolated.cjs、apps_script_b_setup.gs及test_b_setup.cjs。B-only builder沿用已核驗V3 primitive抽取與budget修補，固定19 B模組，排除A的novelV5RunIsolatedTransport入口、正式sync/trigger/main寫入入口；獨立Code及Drive v3/V8 manifest，可重現JSON匯入。原A builder、已安裝A、正式V3不變。CLI須新私有目錄，不將含帳號identity生成品提交公開Git。
- 一次性novelV5PrepareBFixtureIsolated()：明確owner批准metadata全My Drive範圍與合成內容公開、writerId及專用branch，拒絕現有A配置與觸發器；按writer/role tag在My Drive root找回或建立兩個獨立owner-only合成來源與control資料夾及固定原文raw，重新核對身分/權限/版本/bytes/digest後才保存三組配置；僅單一指定合成來源可讀內容，不能覆蓋現有不同配置或重新啟用停用policy。沒有運行真實setup，實際Drive metadata/permissions/create及錯誤回應仍待驗收。
- novelV5RunBFixtureStep()依持久inventory/receipt狀態在metadata page、selected private worker、publication fixture三個階段擇一執行，無自動trigger；按key分片定位，W.selected不領取無關工作、不更新一般輪轉cursor，publication fixture亦使用selected而非16分片掃描。移除/版本改變fixture hold，保留retry及租約。現有quota持久冷卻仍需遵守；初次全庫metadata可能多頁、初始化分步，尚非一次呼叫即完成。FIXTURE_ALREADY_VERIFIED僅本地收據狀態，實際雲端驗收需新鮮Git原件讀回。
- 新20 setup/selected測試與之前235項相關回歸從固定程式提交fba84fa讀回重跑，255項通過；347＝327+20歷史累計，非全套重跑。測試IO mock、deterministic test digest，非正式雲端。合併包本身使用實際SHA256核驗，兩次可重現建置及語法檢查通過。
- 實際從私人V3_隔離編輯器_讀回核驗重讀，Docs text helper省略22個空行與最後LF；按UTF-16索引重建空行、補原始最後LF後得到固定SHA256 1f661dc3a784b40cc28977ff6a30cc4f3e2727c4b5405e740023fe9aa3a17645。用此真實備份與fba84fa源組裝B-only 19模組；Code 131791字元，SHA256 534d08c2667aa92883e994b0fdabac3fd1ebcc9451205bdd5f23cc04a47ab27d；manifest source SHA256 e16f52a0122fa6294c33da04c8007263720a425ad9c9d72be188ba610f026983。ASCII匯入JSON 134347字元。兩份私人Drive載體 NOVEL_V5_PRIVATE_B_隔離匯入JSON_fba84fa_未安裝、NOVEL_V5_PRIVATE_B_直接複製Code.gs_fba84fa_未安裝，均owner-only/正確私人parent，讀回Code與manifest一致；讀取一度Docs API HTTP429，後續核驗成功，不重寫/不重建。生成包未公開、不含實際token；未讀回真實正式V3當前源碼，部署前仍須重查。
- GitHub已實際建立專用validation/novel-v5-publication-20261208分支並讀回，固定base 9712132612f10244175b7d6322eeded2bb30b2ff，未寫入任何合成/私人原件。1ba631dca68d082915b54031f7167178ec224a6d只提交acceptance_b_bundle.json與B_ISOLATED_RUNTIME.md（私人載體僅title及hash，不放私有ID），實際程式bundle仍以fba84fa為準。B準備就緒但未安裝/執行；目前無原生Apps Script寫入/執行授權，若進行雲端驗收需獨立B專案、一次明確setup及必要授權，保留已安裝A與V3，禁止反覆替換。A尚未獲得冷卻後實際重跑結果。
- 剩餘工程：實際雲端B metadata/私有raw/合成Git roundtrip及quota，實際自動分類/正式安全篩查、私隱路徑設計、反向發現、new project reservation、native/large/embedded、真實專案/閱讀索引及長期receipt容量。合成fixture/私人audit不能取代正式全庫gate。

### 唯一現行下一步
1. A維持現已安裝版本與設定。使用者冷卻期限2026-12-08 23:32:19台北時間後重跑novelV5RunIsolatedTransport一次；沒有新結果前不聲稱成功。若仍限流查V3及真實服務原因，不刪冷卻、不改token、不擅停V3。成功後讀回44 bytes/SHA256/journal、冪等/PNG/反向/版本/中斷。A僅隔離傳輸。
2. B已完成fba84fa固定私人安裝包及專用驗收branch，按B_ISOLATED_RUNTIME.md進行獨立B專案一次安裝、明確synthetic/metadata setup、實際雲端分步驗收；目前無可用原生Apps Script install/run接口，未取得使用者實際安裝/執行結果前保持BUILT_NOT_DEPLOYED，不擅改A/V3或要求反覆安裝。若仍不能運行，並行推進正式來源自動分類/安全篩查與可重用證據、Git反向盤點、new project reservation、native/大型附件、receipt分離/容量、真正專案閱讀索引。真實雲端測量配額、錯誤恢復、Git ref與原件/journal讀回；不以合成授權或fixture驗收替代全庫公開授權與驗收。
3. 集中組裝完整候選及統一驗收入口，不要求作者逐項反覆替換程式；真實雲端驗收、正式每日配額、全庫差分後才備份、分批切換V3。依SYNC_FULL_GOAL_GATE/SYNC_READING_QUALITY_GATE。不得把mock當雲端實績。
狀態：A ISOLATION_EXECUTED_RATE_LIMIT_DEFERRED；B metadata/private raw/publication合成隔離候選BUILT_NOT_DEPLOYED，已實際組裝兩份私有載體及專用驗收分支，待實際雲端驗收，未安裝／未運行；整體PARTIAL。正式V3、使用者已安裝A、觸發器、小說Canon及付費設定未修改。歷史停點見main 585707e789561fe47a22c40eb07588ca2df33b12 的CURRENT.md及開發驗收JSON。
