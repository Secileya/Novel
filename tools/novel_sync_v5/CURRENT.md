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
- V5 開發分支：development/novel-sync-v5，起始 main 9076fdfe58545f4dce072ba76c188559270c9753，21 個既有專案/設定集合、5239 檔（起始快照）。最新已核驗開發提交 bc0e4213007992c77aad48409accbaba44a94e40，隔離 Apps Script 接入 707cd8f8b7261b053f5b7635b561f83aff92ac3d，組裝器 bc0e4213007992c77aad48409accbaba44a94e40。先前132項離線測試，本輪新增9項Git讀回重跑通過（mock IO及測試digest），累計141項；另有真實獨立Git origin PNG原件測試及實際V3 source組裝語法核驗。未正式部署。不要盲目合併PR #28。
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

### 下一個優先施工點
1. **先解除部署/執行阻塞，不再以增加離線測試替代。** 以build_isolated.cjs產生私人Code.gs及manifest/import JSON，取得官方Apps Script projects.updateContent或可用的隔離Script原生編輯介面及其必要OAuth授權；只有成功寫入、讀回code hash、單次運行取得真實收據才算通過。原生Script部署接口尚未取得；若現有工具仍不支援，明確指出必要的最小一次性授權/操作，不重複無效瀏覽器搬碼、不擅自付費。不要把候選貼進正式V3或開啟正式觸發器。驗收執行需私人token（不公開、不寫入Git）及owner-only folder、合成hash、選定fixture；驗收分支不可合併main。
2. 真實隔離executor測試：原始文字任意換行、圖片、兩向、新檔/版本、回應遺失、中斷恢復、重跑及正式檔不變。未通過者保留PENDING/FAILED。讀回來源及目標bytes、journal/events，避免手動connector傳輸冒充自動執行。修正實際API行為問題。
3. 接正式私有registry、範圍政策、ancestry/stable read、cache/budget、分片清冊及可恢復new project registration。優先改善重複全tree/全shard讀取及配額調度。原生多表示形式、內嵌圖、大檔、閱讀版與實際索引寫入仍待實作與驗收。語義provider仍未授權，不擅自付費或外傳私人資料。
4. 通過隔離測試後再組裝正式候選、備份V3/manifest/狀態/觸發器、分批部署與全庫差分。按SYNC_FULL_GOAL_GATE及SYNC_READING_QUALITY_GATE，無未解釋缺件、錯分、未處理、錯誤方可宣告整體完成。整體PARTIAL。

歷史施工順序及證據保留於main bb8fe5217daa3c9d6ca7dfe1e9e209d396baa1ac 的CURRENT.md Git歷史及開發驗收JSON；以上為唯一現行停點。
