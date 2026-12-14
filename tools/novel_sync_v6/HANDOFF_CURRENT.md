# Novel Sync V6｜統一工作區重構：現行工程接手入口

更新：2026-12-15。工程規則，非小說 Canon。

**舊 S3 已被作者新目標取代，禁止繼續舊待辦。** 先讀 main 的 [唯一永久入口 SYNC_CURRENT](https://github.com/Secileya/Novel/blob/main/SYNC_CURRENT.md) → [現行 CURRENT / 完整新總目標](https://github.com/Secileya/Novel/blob/main/tools/novel_sync_v5/CURRENT.md)，再讀 [統一讀寫入口與路由](https://github.com/Secileya/Novel/blob/main/小說/00_總索引與交接/AI_統一讀寫入口與同步路由.md) 及本分支 [台帳](release_blockers_20261213.json) 的 workspaceRebase、handoff.activeStep、executionMode.next。新進 AI 不依賴聊天摘要。舊版本文件、MODULE_MAP、B01–B12 是待重用證據，不是現行施工清單。

## 核心方向
以既已建立的 Novel_小說工作區/小說/ 與 GitHub 小說/ 為同一個邏輯可寫資料樹。正常創作直接對應路徑，不再經過 auto02_ 私人保全命名空間、逐檔人工路由或大量技術副本。真正未知或未授權來源才進私人例外流程。鏡像成為可安全雙向編輯的工作區，而非迫使 Gemini 把新稿放到根目錄。保留一個清楚的使用者入口，物理原件/歷史/衍生/技術狀態由程式隔離。GitHub 本身也要全庫整治，並修復引用；禁止把混亂原樣鏡像。

私人清冊 50筆只是定位起點，不是永久白名單或公開授權。全 Drive 搜尋必含根目錄及完整分頁；新工作區不取消舊來源盤點。共用規則、家庭01全文合併、閱讀可用性、版本/衝突/原件/隱私及真正雲端驗收保持。GitHub 為公開，未批准的範圍不發布。正常已核准範圍可持續同步，不應每章人工授權；新作品在批准邊界內自動發現，不擅自擴張。

## 現行控制台（唯一施工停點）

**RELEASE_BLOCKED_UNIFIED_WORKSPACE_REBASE；U1/U2 接合，W1 為優先。** 候選源碼 `cd68323f93072dfe51676d7c2ba3618a43712410`；63模組2800整合離線檢查通過（[CI 49412334226](https://github.com/Secileya/Novel/actions/runs/49412334226)，offline與family-chain均success）；本輪新增30（19 structured Markdown、4 exchange hold、4 native witness、3 fixture image gate）。[本批本地Git交換CI 49412130809](https://github.com/Secileya/Novel/actions/runs/49412130809) 於前一源碼 `afdebd952325bc2f9e2c577204bbc3eea5237630` 通過，後一提交只補native witness測試及明確image capture gate。家庭Git固定main `fba68240950ce069a4cb9f7d848985b3510a1beb` 29卷+導航、267索引、5歷史卷與完整master hash精確驗證；Drive及AI閱讀未驗收。

**唯一下一動作：** U1/U2：W1已接合既有單層無序清單及普通HTTPS連結標籤的受限原生文字更新、原生結構精確readback、unsupported native reverse雙表示保全及原件證據缺失明確標記；圖片保全已有明確capture gate及mock完整私人證據鏈。下一批優先補獨立封閉的合成list/link/image GAS fixture contract與安全多層目錄writer驗收，擴充可證實的表格內文字/巢狀清單子集、附件原件與revision完整性證據；不能驗證時hold，不改正式資料。RAW反向無可靠CAS仍保留雙版。W2補根替換後身分latch的批次私人重驗/等值證據核准、多層預留ID writer調度（先獨立合成）、實際索引閱讀通知/配額與積壓；W3按最新main增量批次分類活動引用、66混合、歷史導航與Drive血緣。不得復工舊S3或auto02常態路由；實際作者資料絕不送入公開validation ref。W4真實雲端、W5正式遷移、W6 Drive與AI閱讀、W7發布部署均未通過或執行。現有三舊排程維持，Full Delta作者回報停用待核實；作者現在無需操作。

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
候選源碼 `20c40ceb4b88cc56636eaaf870cbeefea3035058`；61模組2724整合離線檢查通過（[CI 49406798419](https://github.com/Secileya/Novel/actions/runs/49406798419)，offline及family-chain均success），28 coordinator及33 decision queue焦點檢查（新增40）。CI固定main `1be5dbb9f973e363329022c0c4c98347aa2eb889` 5574 blobs、115變動文字/37錨點目標、0跳過；家庭29卷+導航、267索引、5歷史卷精確驗證。尚未正式部署或live GAS驗收。
- `workspace_coordinator.js`：停用GAS入口、六階段串接、每次一子步驟、10分鐘持久lease、cooldown、共享輪次重查、過期接手及控制撤銷；子步驟各自加鎖，沿用現行私人清冊，不經舊auto02刷新。實際claim freshness錯誤回metadata，不將局部共享hold冒充全域完成。
- `workspace_decision_queue.js`：owner明確批准現行根政策私人重讀，須有現行私人讀grant，批次解除scope latch並重排觀測；保留共同基線/歷史，身分變更仍hold；撤銷、舊policy pin、重跑及withdrawal/reappearance回歸通過。根更換不自動承接授權；沒有writer grant。
- 獨立合成queued writer、一般化目錄建立、正式根替換、真實provider及W4–W7仍未完成；無正式資料/觸發器寫入。作者現在不用安裝或授權。

### 自動化優先與接手責任
- 數千檔、引用與測試是程式批次資料規模，不是人工待辦。先寫可重跑工具、同因同類批次修正、只深入真正語義/權限/完整性例外。不得為歷史連結數清零阻塞同步引擎；活動缺漏及不明差異仍須在受影響遷移及最終驗收前解決或有合法可追溯處置。
- 每輪自主執行、驗證、更新同一 CURRENT、HANDOFF、台帳與證據，讀回確認；不等作者提醒。不能做的操作只阻塞其本身，其餘繼續。研究/規劃/報告不是施工成果；不反覆掃已核清的固定基線、不以測試數當進度。
- 不開V7、不復舊S3、不造平行交接、不盲改/刪/公開、不提前切換。真正帳號權限操作集中最後。詳見 main CURRENT 與 `workspaceRebase.executionProtocol`。

### 現行四階段與七個交付包
- W1｜真實雙向引擎與原生格式（U1/U2；PARTIAL）：共同基線、CAS/journal、隔離本地Git、原生投影、實際Git REST寫入協定與Docs requiredRevisionId 同ID純文字更新、密封原件/結構/修訂/transfer證據核驗、私人版本快照及組合回歸已實作；52模組新增schema2隔離scope、合成雜湊限制、private native copy只讀、分批原生證據及同一ScriptLock GAS fixture runner；24焦點測試；owner授權→existing private install→持久bootstrap→runner整合；獨立合成root/Docs/ref，預留folder IDs、revision CAS、密封grant/initial receipt、撤銷和不確定寫入hold；53模組，最新源碼焦點測試；PREPARED/PENDING/readback分段、server response先持久化、Git單路徑tree delta、快照重驗、合成12階段自動驗收、mock及真實本地Git+模擬Docs完整回歸；54模組2554整合檢查；G2D原生匯入/RAW新建、有限rich Markdown同IDrevision writer與heading/style readback、新作TXT/MD/PNG隔離GAS候選及mock整合、RAW反向無CAS雙版本保全/重驗；57模組2602檢查；新作六階段rich同ID雙向驗收、native原件/結構/修訂及DOCX保全接合GAS候選、rich持久收據及真實writer模擬；27 new project焦點回歸；58模組2635離線檢查；既有單層清單/連結標籤受限patch、圖片證據mock與明確native hold已接合；尚需封閉GAS新格式contract、真實provider/原生證據、巢狀/編號清單、表格、圖片與附件原始bytes保真或hold、RAW可靠原子條件或雙版本正式例外、正式工作區runtime/授權及W4。退出：可執行隔離雲端writer與讀回工具；競爭、失敗、衝突及原件保全有回歸；真實雲端證據另於W4取得。
- W2｜工作區自動管理（U2；PARTIAL）：52資料夾定位、新作路徑規劃、既有盤點及增量能力可重用；固定合成新作root/小說/新作自動建立，3格式獨立slot與可恢復folder ID，未接管正式工作區；正式direct-path私人metadata配對/新作與目錄候選、native副檔名配對、衝突與技術件排除、Git subtree增量快取及持久清冊；22焦點測試；實際Git固定tree 6061 entries搭配合成空Drive測得5842清冊列、重跑0變動（非真實積壓）；私人持久決策佇列、明確根授權與owner-only bytes讀回/表示共同基線、撤銷及身分review latch、跨user/visible/shared持久ID例外清冊與代際保留，21+14+11焦點檢查；候選GAS停用、每次最多1讀取工作；有界停用協調器、現行根政策批次私人重驗已接合（28+33焦點檢查）；已接入獨立合成queued writer及共用預留ID目錄建立；根替換私人核准/重建、目錄依賴預覽/積壓及閱讀待核訊號已接合；尚需身分批次重驗、一般化正式多層writer調度、實際Drive全域新鮮盤點/血緣、索引閱讀通知及配額積壓；移除auto02常態路由；正式資料執行未開。退出：可重跑增量接管及全域發現；明確創作直接落正確目錄；未授權不外流；不需逐作手動設定。
- W3｜GitHub與Drive批次整治工具（U1/U2；PARTIAL）：5539檔固定盤點、5186文本掃描、275搬移及106連結精確回滾演練；最新main 5580檔；相對深度基線35新增/80修改/0刪除，115變動文字實掃、37錨點目標按需讀取、0跳過；275搬移候選不變且無碰撞，差分無新增可自動改寫span；CI固定原樹精確回滾再驗證；尚需活動引用/程式設定/目錄/動態路徑、差分257未解析引用及602錨點未命中待分類（非已確認斷鏈）、66混合/重複用途、歷史固定導航、Drive血緣、受控CAS與驗收清冊。退出：以分類器、路徑映射與批次驗證產出可執行可逆方案；活動影響已處理，歷史原件精確保留，未決例外有原因與下一個可執行處置；不以歷史未解析數量清零作開發前置。
- W4｜真實雲端隔離驗收（U3；NOT_PASSED）：原生Docs、Markdown/TXT、圖片/附件、同檔雙向、新作、競爭/衝突、恢復、重跑、權限、讀回和真實延遲/積壓。退出：真實隔離雲端有雙向原件/版本/格式證據，無正式資料被改動。
- W5｜正式資料整理與遷移（U3；NOT_APPLIED）：釘最新main/Drive、既有未同步新稿保全、所有舊writer實際停機排空、作者授權、分批CAS搬移及讀回、相容導航和索引。退出：已授權遷移的實際兩端樹、內容、版本、連結及恢復證據一致；無未解釋缺漏；失敗可保留新稿後回滾。
- W6｜ChatGPT與Gemini真實使用（U3/U4；NOT_PASSED）：真實AI讀取/保存/索引/家庭全文與閱讀驗收；固定main分卷生成阻塞已修復；需Drive實際分卷與AI全文閱讀驗收，保留作者最新改動。退出：實際Gemini與ChatGPT驗收成功，不以規則存在或人工回補代替。
- W7｜正式發布、一次原地部署、切換（U4；NOT_RELEASED）：正式main發布清冊、完整部署包/自動初始化、作者必要OAuth及同一V6專案原地更新、live source/trigger讀回、全庫驗收、唯一writer切換及舊系統退役。退出：所有適用SYNC_FULL_GOAL_GATE、SYNC_READING_QUALITY_GATE、FAMILY_FULL_MERGE_GATE及安全/真實效能通過後才啟用；舊排程停用與恢復路徑實證。

- U1｜統一工作區契約與全庫整治的可執行遷移設計：固定最新 main/Drive 清冊，沿用舊盤點並補差；建立全庫分類、來源ID/版本、舊→新路徑及引用圖、去重/歷史保全與原件讀回方案；以實際資料選定可寫同路徑、native 對應、規則入口及授權模型，產出可執行 dry-run 與回滾清冊，明確驗證不可覆蓋的範圍。
- U2｜V6 核心重構與遷移工具：工作區直接相對路徑、ID/基線/CAS、可寫鏡像、原件/衍生隔離、格式、新作自動納管、全域例外、索引/通知、重負載及連結重寫均有實作；完成真實資料的離線/隔離回歸及對舊模組/測試的保留重構退役矩陣，不以既有數量為目標。
- U3｜受控整理 GitHub 與遷移 Drive，端到端驗收：以最新 main/Drive 差分、明確授權、備份、dry-run、分批CAS及可回滾執行；逐項核驗正文、原件、圖片、歷史、索引、連結、讀寫與雙向同步；在同一隔離 V6 專案進行真實測試；舊鏡像和V3保留至安全切換。
- U4｜正式發布、一次原地部署、驗收切換：實際 main 必需工程源碼與發布清冊核驗、同一 GAS 原地更新與讀回、全部適用安全/全庫/閱讀/家庭閘門及實際延遲、重跑與恢復通過，才切換排程、停用舊路；所有未解釋差異為零，例外可追溯，無需作者日常搬檔分類。

### 可恢復初始化（候選操作契約；不是現在的部署指令）
- 最終由作者在同一獨立、停用的 V6 Apps Script 專案提供必要 OAuth 與 repo token（不貼到對話、repo、log；隔離Git ref寫入需適用Contents權限，程式不寫main）。執行 `novelV6AuthorizeAndInitializeWorkspace()`，明確建立一次 owner request；自動取 script ID 與 run ID，無需填 folder/document ID。普通排程、一般安裝函式不自動建立此授權。
- `novelV6WorkspaceInitialize()` 為可重跑的有界入口，每次最多8步、按時間與各provider預算停止；`novelV6WorkspaceInitializeStep()` 逐步診斷。沿用 existing install layout→base→native→reading→READY（停用）；精確核對配置及各階段pin，不重新建同一資料夾或跳過封存初始化。每個服務步驟自取ScriptLock，不持外層鎖呼叫另一加鎖函式。
- `novelV6WorkspaceBootstrapStep()` 釘main公開父提交與合成路徑缺席證據；分步預留三個新資料夾ID、建立獨立合成根/小說/測試及唯一合成原生Docs，標籤和revision CAS填入固定文字，再建立限定validation ref，逐次讀回。完整建立意圖、已讀回ID、初始version/revision/hash、grant與證據密封都存在Script Properties；最後READY才允許runner。真正native create或fill回應不明且無收據時停止並保留現況，不盲重建、不清空、不以同文當作我方寫入成功。資料夾可用同一預留ID重放；不使用預留ID建立native Docs。撤銷、控制變更、非唯一、移動、共享或任意ID均拒絕。
- READY_DISABLED只代表初始化完成；自動驗收入口見下節。手動 `novelV6WorkspaceFixtureStep()` 僅適用單步診斷、不先改動要驗收的pristine fixture；不代表W4或正式啟動。尚缺完整GAS真實保全/配額及正式新文件能力；這些入口均尚未在作者GAS執行。

### 合成純文字雙向驗收入口（候選，未部署）
初始化 READY_DISABLED 後直接執行 `novelV6WorkspaceAcceptance()`（分批可重跑），或 `novelV6WorkspaceAcceptanceStep()`。**不要先以手動 fixture step 改動初始文件/分支**：自動場景釘bootstrap初始version/hash與base commit、Git缺席及空journal，拒絕使用已被改動fixture。場景自動作初次D2G、no-op、合成Git編輯、同ID G2D、no-op、合成Docs編輯、D2G更新、no-op、兩邊各自改動、保全衝突、重跑；全部12階段必須有readback及journal證據，不能以同文或回應成功替代。每個actor只接受內部固定合成文字與唯一fixture路徑，不接受caller任意內容或ID；失回應保留intent。啟動acceptance後，手動fixture entry被隔離，不交叉推進。結束 `WORKSPACE_ACCEPTANCE_LITERAL_SCENARIO_VERIFIED` 僅為合成TXT場景，不等於W4或正式啟動；目前只取得離線、本地Git與模擬Docs證據。作者現在不要安裝或操作。

### 新作與三格式建立入口（候選，尚未部署）
原始bootstrap READY_DISABLED後可執行 `novelV6WorkspaceNewProject()` 或 `novelV6WorkspaceNewProjectStep()`。只接受已封存原owner request，另建固定合成root/小說/新作與獨立validation ref，不改純文字12階段fixture，不接受任意caller內容。依序自動建立TXT→Docs、Markdown→Docs、PNG原始格式；原生轉換必須實際export與結構對上Git bytes才建立共同baseline，若正規化或importFormats不支援就保留已知來源及已建原件，標記個別review；其餘獨立slot可繼續。原生create失回應不可盲重試；RAW/folder有預留ID，缺席證據仍成立時同ID安全重放；最後對PNG Git端改動驗證兩份精確保全且舊Drive不被覆寫。 `WORKSPACE_NEW_PROJECT_SCENARIO_VERIFIED` 僅代表三格式新建和raw安全hold的合成驗收（raw反向覆寫沒有通過）； `...SCENARIO_PARTIAL` 有格式例外須查。再次執行會檢查原先匯入receipt、當前版本及raw保全bytes，不盲重建。富Markdown同IDwriter只接受既有單tab段落/標題/粗斜體有限子集、固定樣式骨架且原生保全證據齊全；尚未接入new project live update路徑，不能稱全部rich或圖片雙向完成。所有入口留在候選版，不要現在安裝。

## 歷史批次證據｜W2 私人決策佇列與跨範圍例外清冊、W3 真實增量稽核（2026-12-15 台灣）
- 候選源碼 `528ffcaa87d653d36b86a0d840523340fe3293ae`；60模組2684整合離線檢查通過（[CI 49352160001](https://github.com/Secileya/Novel/actions/runs/49352160001)，offline及family-chain均success），21 decision queue、14 reader、11 exception catalog焦點檢查；[遷移CI 49352159906](https://github.com/Secileya/Novel/actions/runs/49352159906) 46項遷移測試及精確回滾成功。尚未正式部署或live GAS驗收。
- `331430f`、`9e72873`、`0b12ad5`、`528ffca`：direct pair → 私人持久決策佇列，先核對來源/祖先/owner ACL、Drive版本及Git固定commit/blob/mode，再讀bytes；兩端表示精確一致才立共同基線，單邊/雙邊修改、缺父層、移動/撤銷、重試與政策變動分開持久化。review latch不因消失再現而解除。只有驗證過的本owner transfer journal checkpoint依精確身份排除，避免清冊自寫入循環；其他同名/移動/共享物件仍可發現。GAS候選入口 `novelV6AuthorizeWorkspacePrivateRead()`、`novelV6WorkspaceDecisionQueueStep()`；獨立正式根私人讀授權，合成grant不可代用；每次最多1個讀取工作，不存來源正文、不授權發布或呼叫writer，執行端仍須重新讀回。未live執行。
- `3580e7c`：`novelV6WorkspaceExceptionCatalogStep()` 合併user、visible、shared member及retired census，<=16 shared群組、16 shards、釘分頁游標；跨群組穩定ID去重及衝突、直接候選/根/外部/待核/共享/捷徑/技術件分類；新代際保留前列，pin/control改變拒用舊游標。18共享drive合成測試覆蓋第二群組與退休歷史，非實際共享drive數量。無內容授權、刪除推論、發布或全域live完整性宣告。
- 實際main metadata pin `618a9aa657a204b3d774caa2cd99f1f607756321`：6063 tree entries、5574 blobs未截斷，對5548基線新增26、修改65、刪除0。CI另固定main `29ac3bcbef753d001d972ac4cf807e9c6dab994c` 對深度基線 `ec482fb3e7b24ed725bfaaebf8ba794f3539c87e`：新增35、修改80、刪除0；115變動文字逐檔真實Git讀取，37未變錨點目標按需讀取，0跳過；2744可解析、257未解析（222單候選/35無本庫候選）、602錨點未命中、4精確受影響路徑字串，無新增可自動改寫span。未解析不等於已確認斷鏈。275候選、0碰撞/hold、185重複群維持。新增 `--delta-only` 及CI實際main差分稽核，暫存細報刪除。
- 固定原基線全掃回歸與275搬移、3文件106活動引用補丁精確還原原樹成功；0 remote/ref/worktree寫入。家庭Git固定 `29ac3bcbef753d001d972ac4cf807e9c6dab994c` 29卷+導航、267索引、5歷史卷及完整master hash驗證；Drive/AI仍未驗收。詳細見台帳及既有遷移證據。
- W1本批未擴展原生格式子集；W2未開正式writer/自動建目錄，W3未實際搬移，W4–W7維持blocked。作者現在無需操作。

## 歷史批次證據｜W1 富Markdown同ID雙向與 W2 正式直接配對清冊（2026-12-15 台灣）
- 候選源碼 `69f5db9ee37bde4f45d69ad35b95c5b3d4bc2a48`；58模組2635整合離線檢查通過（[CI 49345862886](https://github.com/Secileya/Novel/actions/runs/49345862886)，offline成功、family-chain success）；27 new project、22 direct pair plan、20 rich Markdown焦點測試。前一源碼 `94bb53b62968c3b67dfd47d57f06562d2b4907f2` 的 [CI 49344189654](https://github.com/Secileya/Novel/actions/runs/49344189654) offline 2613及family成功。
- `3404237`、`8869955`、`73c420f`：共用原生保全準備，既有匯入Docs固定ID，Git edit→G2D→no-op→Drive edit→D2G→no-op；驗證原始creation receipt、2 exchange receipt、native evidence/structure，before actor 亦需版本保全。新作GAS候選接合私有native/evidence/transfer journals與原有保全 witness，限定合成文本、路徑、物件及階段，revision CAS、持久pending、同ScriptLock、rich state上限8500 bytes。原始raw無CAS反向保持hold。
- `94bb53b`：27新作測試包括6階段rich、3版本×5保全準備任務的模擬、2模擬Docs寫入、6模擬Git ref寫入（含建立及raw）、重跑不寫、同內容格式異動拒絕、Git不確定回應恢復、Docs不確定回應hold、缺保全拒寫。真實保全provider尚未運行；複製或匯出差異須以live證據處理。
- `0a8b23f`、`69f5db9`：`novelV6WorkspacePairDiscoveryStep()` 新入口只在停用、sealed owner bootstrap、完整fresh私人user inventory、private journal與Git固定main下運行。自動定位唯一正式工作區/小說根；同路徑配對只要求byte核對，不宣告相等；按Git既有副檔名或已選定規則規劃native；缺目錄候選去重、碰撞/技術件/不明範圍hold、Git subtree delta cache、metadata新舊清冊差分及穩定Drive ID移動發現；修正實際runtime排除array轉Set與未遍歷計數語意。只寫私有清冊，不讀內容、不授權發布、不改來源、不自動刪移。
- 實際Git固定main `1f561f6629c901599a89f3f2a6c82b42758202b4` tree `7f3bf2e5a3f0270fc75b54ac3f1556d78dc8b7de`，6061 tree entries未截斷；搭配**合成空Drive工作區**跑完整metadata planner：304缺目錄候選、5318 Git-only候選、220 review、5842列；重跑5842 unchanged/0 changed；test-only deterministic digest；0來源寫入。這不是實際Drive盤點、缺件或同步積壓。共享範圍仍獨立census未配對。
- 最新next見最上方；W3本批未改；W4–W7維持blocked。無需作者操作。

## 歷史批次證據｜W1/W2 原生新建、富Markdown有限修訂、新作三格式隔離驗收（2026-12-15 台灣）
- `5df8c65ce17d9d51114e3f58fb2f4bd4433ad0c9`：`workspace_markdown.js`，原生結構與Markdown bytes精確對照，有限段落/標題/粗斜體子集可同ID文字修改；不刪段落換行，不拆UTF-16 surrogate，不展平table/images/links/其他未知格式，unsupported hold。接入Docs revision writer、讀回驗證；CI 49337384875 2566 offline+family成功，本地49337384939成功。
- `387eeaff78fad12d4fc0636e99a9b3496c3a21b8`：`workspace_new_file.js` 將 G2D_CREATE 接入同一分段exchange，native按實際importFormats匯入、不預留native ID；以唯一operation tag、父層、權限、export bytes、原生結構與version/revision讀回；失回應有確定標記身份才能採認，格式正規化保留來源與原件、不建立錯誤共同基線。RAW新建使用預留ID、原MIME與原始bytes。既有raw反向G2D_UPDATE未有可靠media CAS，將兩端精確私有快照封存並持久記錄RAW_REVERSE_HOLD，維持原baseline，不發media PATCH。Git tree精確差分支援受固定allowPath約束的合成新作路徑。CI 49337895667 2578 offline+family成功，本地49337895550成功。
- `640a51893307ce4a3814b3bb4c5c148b3b064543`：獨立new-project controller。以既有已密封owner grant/boot/base commit衍生獨立My Drive合成root/小說/新作及獨立validation ref。三個固定TXT、MD、PNG slot逐一seed Git→創建Drive→讀回，個別不支援匯入/轉換正規化可hold而其餘獨立slot繼續；PNG另做Git更新及雙版本安全hold。
- `f7f95757f6d803ab686e34b75c8eb0a75b97fbf5`：實際GAS entry `novelV6WorkspaceNewProject()` / `novelV6WorkspaceNewProjectStep()` 綁定固定host/branch/token、Drive.Files.create native conversion/blob、About.importFormats、預留folder/raw ID、原有私人snapshot adapter與分離journal namespace，持久setup/seed/import/rawHold，owner權限與完整children核對，無任意caller ID/路徑/bytes。
- `3b82efa1373dfda332b12c65902df2eee6736753`：15項組合場景以真實controller/fence/read bridge/pinned Git tree writer/provider exchange/checkpoint store/private snapshots接模擬服務；3個資料夾、2個native、1個PNG、4個模擬Git ref寫入、5個私有bytes快照；folder失回應以預留ID恢復、native失回應確認tag、raw未執行時同一reserved ID安全重放，Markdown normalization/缺少匯入能力不阻塞其他slot；撤銷/外來資料夾collision拒絕。CI 49339353134 2593 offline+family成功，本地49339353336成功。
- `eda21afc67a40df22f1472b69e56757e87f1e54c`：Docs官方TextStyle unset繼承規則與headingId read-only欄位處理；精確保留paragraph/headingId/顯式run及newline style/全域named/document style，非強制bold:false，讀回fingerprint拒絕同markup但樣式改變。實際Docs writer的rich preflight/requiredRevisionId/response/readback組合mock測試；完成new project重入重查immutable import receipts與RAW_HOLD私人bytes，破損不再宣告verified；create readback額外核對intent/key/spec。候選源碼 `eda21afc67a40df22f1472b69e56757e87f1e54c`；57模組2602整合離線檢查通過（[CI 49339808755](https://github.com/Secileya/Novel/actions/runs/49339808755)，offline成功、family-chain success）；20 rich Markdown、12 Drive create、16 new project焦點測試。前一源碼 `3b82efa1373dfda332b12c65902df2eee6736753` 的 [CI 49339353134](https://github.com/Secileya/Novel/actions/runs/49339353134) offline 2593及family成功，[本地Git 49339353336](https://github.com/Secileya/Novel/actions/runs/49339353336) 原12階段真實local Git/模擬Docs回歸成功。
- 真實API證據：Google官方支持 plain text/Markdown→Docs匯入與原生ID限制（https://developers.google.com/workspace/drive/api/guides/manage-uploads 、https://developers.google.com/workspace/drive/api/guides/create-file）；Docs requiredRevisionId與style unset field mask（https://developers.google.com/workspace/docs/api/reference/rest/v1/documents/batchUpdate 、https://developers.google.com/workspace/docs/api/reference/rest/v1/documents/request 、https://developers.google.com/workspace/docs/api/reference/rest/v1/documents）。Drive REST files.update https://developers.google.com/workspace/drive/api/reference/rest/v3/files/update 未建立可依賴的raw media If-Match原子更新契約，故raw既有檔覆寫禁止；這是有意識的安全決策，不是raw更新已完成。
- 資格限制：GAS與owner OAuth尚未實際執行，三格式新作場景是整合模擬通過，實際匯入export是否原樣與rich保真仍須live；真正native原件保全/修訂歷史/圖附件與new project rich同ID更新runner尚未接合，generic rich writer已實作但限定合成現行入口不擴權。兩個CRC有效1x1 RGBA PNG作合成bytes，不代表內嵌圖片已可編輯。原本local Git suite維持成功，new project scene本輪僅mock、不冒稱真實local/GAS。W2僅合成自動建立小步，未正式接管；W3本輪未改，W4–W7不改狀態。無遠端驗收資料寫入、Drive寫入、舊排程變更或正式發布。

## 歷史批次證據｜W1 分段雙向交換與自動驗收（2026-12-15 台灣）
- `d569332a0e7ce73e16472df92d8fd997af96381d`：交換分成可安全失效的PREPARED、真正PENDING、獨立readback；已有server revision response立即持久化再讀回，沒有回應收據不以相同內容猜成功；私人快照只讀重驗、衝突native witness、invocation內證據重用且fresh重驗。CI 49332645758 offline+family成功2532；另local-exchange 49332645899因舊測試硬編碼19項而失敗，已修正runner assertion，沒有掩蓋失敗。
- `132b481ad98aefccb44008b9807620a778c2776d`：加 `workspace_acceptance.js`，真正封閉fixture場景使用既有Git/Docs provider adapter與持久journal；驗證新Git commit前後樹只允許固定synthetic path變更（含新增祖先樹、保留其他siblings），額外路徑拒絕發布及恢復。immutable exchange/conflict receipt、實際私有快照重讀。CI 49333287507 offline+family成功2534，本地49333287454成功22。
- `ba339bf9aa9fe75dfd752347296f552647b254cd`：14項整體組合測試；實際fence/read bridge/pinned Git/Git writer/Docs revision writer/runner stage/checkpoint store/快照合成，模擬provider與native evidence，12階段完整成功、Git失回應身份恢復、Docs失回應保守hold、預算/競爭/撤銷/快照變造測試。CI 49334094140 offline+family成功2548。
- `b9bfc8541f3374f2c39e55bf07198e445f978e18`：合併同parent的名字清冊；祖先列表重用欄位；內部current檢查使用live固定ID/版本/ACL/父層/標籤，完整祖先仍於資料讀取及最終Docs/ref mutation前核對；固定token，transfer journal pointer fresh guard；Git unattached synthetic objects、Docs revision計畫放在PENDING前，再reserve、記錄意圖、最後原子provider mutation。模擬同一場景逐步最高邏輯Drive呼叫312→136、fetch34→35（約56% Drive降幅，mock未含真實native保全、私人Drive checkpoint I/O、服務延遲；不能當正式配額/效能證據）。GAS有界單步110秒、fetch/drive各260、blob120、返回calls/elapsed/retryAt；每次acceptance最多2步，實測限額與真正可完成性仍待live。CI 49334620376 offline成功2554，本地49334620358成功22。
- `a2d5b7e408bc12626c822937bf271db569e949bd`：加入真正本地Git object/tree/update-ref CAS＋檔案持久日誌/快照的12階段同ID雙向驗收，重建engine跨32次呼叫，失回應後只恢復確定Git commit，不重寫；4次local Git ref mutation、3次模擬Docs修訂、7份私有快照、最終僅合成路徑差異，雙方衝突保留、重跑無寫入。候選源碼 `a2d5b7e408bc12626c822937bf271db569e949bd`；54模組2554整合離線檢查通過；[CI 49335042073](https://github.com/Secileya/Novel/actions/runs/49335042073) offline與family-chain成功；[本地Git 49335042019](https://github.com/Secileya/Novel/actions/runs/49335042019) 22項原raw/Markdown投影回歸＋真實local Git/模擬Docs 12階段32次呼叫，4次local ref寫入、3次模擬Docs修訂、7份獨立位元組快照，0 remote/0 actual Drive writes。
- 明確限制：GitHub REST non-force fast-forward不等於對任意外部force rewind的通用CAS；local Git update-ref是真正expected-old CAS，不能混同。Docs actual provider、原生revision與rich/附件/RAW_BYTES反向、正式workspace、live latency未驗；沒有任何真實GAS/Drive寫入、驗證分支遠端建立或部署。W2/W3本批未變更。

## 歷史批次證據｜W1 持久化初始化與可恢復建立（2026-12-15 台灣）
- 串流中斷前實際已提交 `27d3e87495ff9509b1e147daccda32a5043a2712`，CI 49326303143 offline及family-chain成功、53模組2480檢查、29 bootstrap焦點測試；已讀回該提交，未重做或遺失。
- 接續實際提交 `35bc294182dffc95c2928c1ef8e8042ed14a3100`：整合原有private install各階段到fixture bootstrap；runner只接受與已完成checkpoint相符的owner grant/evidence，撤銷/變更停止；pending recovery先行、純hold/noop不重複保全，immutable Git commit/tree快取而live ref不快取，runner回傳logicalCalls。CI 49329983842 offline與family-chain均成功、2499檢查。
- `7c174e6e94a2ee37ad1243095532aff1dace83f3`：預留3 folder IDs，同ID安全重放，原生建立不確定停止；接受官方Docs預設LEFT_TO_RIGHT方向但仍拒絕其他明示格式。Google官方文件核對 https://developers.google.com/workspace/drive/api/guides/create-file 及 https://developers.google.com/workspace/docs/api/how-tos/field-masks 。CI 49330291111 offline成功2506，family-chain已輸出固定main 6d296ead的精確家庭生成證據，但後續源碼推送取消該job，不稱整個job通過。
- `44832eeff94ab6a22888fd659f6cfae974e4509e`：新增明確owner一次授權入口、重跑沿用舊request、撤銷不重設、遺失request而舊fixture存在不新建。實際焦點34 bootstrap、13 init、7 authorize、6 runner stage，provider 19（含2預設/非預設方向）。本批候選源碼 `44832eeff94ab6a22888fd659f6cfae974e4509e`；2513整合離線檢查通過（53模組，CI 49330549488 offline）；[最新整合CI](https://github.com/Secileya/Novel/actions/runs/49330549488) offline success，family-chain success。
- 尚缺完整GAS provider runner端到端模擬與真實雲端預算/回復、受控合成雙向場景及新native/rich/raw反向能力。無GAS部署、雲端操作、正式工作區遷移或舊排程修改。

## 歷史批次證據｜U1 實際施工（2026-12-14）
- 固定 main `180b62d672d43b0fcbc5acef1e7fec3cb5b1c241` 完整未截斷樹5536 blobs；舊5503基線差分新增33、修改78、刪除0。122原生來源封存、153工程證據共275個候選搬移；66混合資料待審；185組相同非空小說blob（370檔）只標記，無自動刪除。零候選目標碰撞是此方案初步結果，非最終遷移授權。
- [U1 dry-run 工具](workspace_migration_u1.cjs)、[可重跑測試](test_workspace_migration_u1.cjs)、[證據](workspace_migration_u1_evidence.json) 已實際提交 `7a1a696ba23122188b94a59d6030114605f97a99`。18項真實樹/八文檔焦點驗證、33項可重跑測試通過；八文檔322條已定位的本庫引用（220原路徑、102候選改寫），候選改寫全部重新解析到原目標的新位置；另90外部/固定參照，不聲稱錨點驗收。獨立全庫掃描 CI [49292983315](https://github.com/Secileya/Novel/actions/runs/49292983315) 已成功，實際完整固定樹 CLI 掃描4649份文字、0跳過，19386原路徑可解析、781候選改寫、2804基線未解析（不等同已確認斷鏈）、4495錨點待核、1目錄待審、6未支援解析，另4624外部/固定參照。詳細報告未公開；僅保留彙總。
- 私人工作區15個父層清單實際核對50/50資料夾 ID、名稱、父層吻合；根目錄122個項目，三份歷史 Docs 皆仍在。Docs內容讀回遇429，不把位置核對當全文/位元組驗證。私人ID未公開。
- **當時的下一動作（歷史，已被上方現行控制台取代）：** U1：以已成功的完整掃描（4649文本，781候選改寫、2804基線未解析、4495錨點待查、1目錄待審）為基線，優先實作實際錨點、程式/JSON/裸路徑及原有未解析引用分類，區分真斷鏈、歷史原件相對引用和解析器限制；不重跑無變更舊S3。核對275搬移候選、66混合文件和185相同blob群組的內容與版本，建立可逆清冊。利用50/50實際資料夾證據與既有鏡像身份，將直路徑定位與原生/文字共同基線接入新工作區規劃，隔離驗證可寫雙向；Docs 429待可讀時核兩份真實原件全文。未核准不搬/刪/公開/切換。

## 歷史批次證據｜U1 第二批實作（2026-12-14）
- 固定更新main `ec482fb3e7b24ed725bfaaebf8ba794f3539c87e` 5539檔、5186文字/程式/JSON掃描，0跳過；[CI 49296456710](https://github.com/Secileya/Novel/actions/runs/49296456710) 成功，43稽核+27新核心測試。3325明確錨點命中、7行號範圍、14標題候選、974未命中待核、175目錄/缺目標。2804未解析分為668歷史上下文、557單一候選、93多候選、1486無本庫候選。611精確受影響路徑字串+9目錄字串；106活動連結候選改寫、675凍結證據引用保留原件。解析信號不是已修復，動態/轉義路徑仍需核。
- 122封存中34有相同創作blob、88無精確創作副本；185重複群含34跨創作/封存、37純封存、114創作。66混合：3入口/台帳/報告、9圖像、25導航、6已驗原件、23研究。保留全部資料，不刪。
- 兩份歷史根Docs已實際讀取，175/175及137/137非空段落在各Git原稿去Markdown標記及空白後依序命中，原始表示不同，不能宣稱byte或完整格式相同；不得重複回補。
- 新 [workspace_sync_core.js](workspace_sync_core.js) 使用現行ledger結構，識別工作區實際祖先、直接相對路徑、新作及碰撞、可編輯鏡像與已驗證衍生區別，共同基線判定兩端更新/衝突/無迴圈/搬移與刪除待審，輸出候選CAS條件而無寫入授權。27測試與43遷移測試已通過；尚未接上實際runtime。
- [可逆Git樹演練](rehearse_workspace_migration.cjs) 已實作，CI 49296672704 成功，275個搬移blob不變、3份文件106條候選改寫，精確回滾原樹，無正式變更。
- **當時的下一動作（歷史，已被上方現行控制台取代）：** U1/U2接合：用已核對的275候選及可逆Git樹演練，優先完成歷史資料的固定版本入口與主動引用（含611精確文字/程式路徑）的適配，對106活動引用候選逐項維持原目標；675歷史/技術證據引用保留原件byte，不改其內容，需相容導航而非全部重寫。557單一候選、93多候選、1486無本庫候選、668歷史上下文依風險批次核對；974錨點未匹配為待核，不盲修。122封存中88無精確創作副本、66混合資料需保全，185重複群不刪。同步工程接下來實作新workspace core的實際V6隔離預覽接線、native Markdown/文字共同基線讀回、讀寫路徑與核准範圍、CAS/receipt/journal；先端到端測試單向新稿、兩端更新、衝突與不覆蓋，再進入真實遷移。舊S3不復工，不未核准發布或搬移。

## 歷史批次證據｜U1/U2 第三批：舊鏡像相容性與新核心接線（2026-12-14）
- 實際讀取私有V3部署驗收備份93,005字元與state.json（09:30 UTC，5439 mappings、5821 watch、16 reversePending）。新工作區52個已知資料夾ID和舊scope、mapped folders、discovery seen/paths/queue、watch、routes全部零重疊；備份程式對未追蹤且不在既有範圍的新增檔不排入舊queue。但已watch的舊檔搬走仍按ID進reversePending，已知父層可觸發掃描。實際備份函式以mock跑5項，另確認V3 runtime flag在lock前判斷，單關flag可能有已啟動 invocation 繼續；archive路徑可被舊原始檔鏡像。非live source/trigger讀回。
- 舊獨立單向鏡像的main源碼及實際Drive目錄亦已核對；狀態JSON當日08:49 UTC修改、29個直接項。syncHourly/syncDrain/syncQuick可能仍為獨立writer，實際排程未驗；不能只停V3就假設所有舊寫入停止。
- 新核心已入實際49模組V6 build；[workspace_sync_core.js](workspace_sync_core.js) 增加 novelV6WorkspacePreview（暫停V6、私有fresh inventory adapter、lock及readback、只輸出計數）及 createV6WorkspaceTransition（只產生候選，阻擋舊writer未停/未排空、pending未保全、基線改變、回滾新稿未保存等）。17轉換測試、27核心、43遷移測試成功。[專用CI 49298267569](https://github.com/Secileya/Novel/actions/runs/49298267569) 全掃描與精確回滾仍成功；[offline CI 49298267553](https://github.com/Secileya/Novel/actions/runs/49298267553) offline job成功、2373檢查，candidate SHA256 1851167483fe0cff49a1133f53bfaed4d9dae7c8af467640bfec1f626d238c6c；family job上次仍執行中。未部署、未開寫入。
- 切換策略：現階段保持舊系統，不搬舊watch ID或重指根。正式遷移須先確定所有舊writer（含較舊單向鏡像）、實際source/trigger及無inflight、凍結可恢復pending，pin最新main與Drive狀態；停機後持續核對，正式搬移/啟用分開授權。回滾必須先保全切換後新稿。不得以跨專案各自LockService當互斥鎖。
- **當時的下一動作（歷史，已被上方現行控制台取代）：** U1/U2：已確認舊V3備份/狀態與新工作區52個資料夾ID零重疊，但已watch的舊檔搬入後仍可能被舊程式處理，且V3 flag在lock前檢查；另一套舊單向鏡像亦有當日狀態。保留它們運行，不搬舊ID、不重指舊根。已將新工作區核心、隔離讀取預覽與停機/drain候選閘門加入V6實際建置；接續以現有native preservation/format/placement/journal建立共同表示的實際讀回與可寫雙向候選執行器，隔離驗證新稿、同檔修改、衝突/中斷/CAS。並完成275搬移的相容導航與活動引用處理；正式遷移前列明所有舊writer、核對實際source/trigger/execution、備份pending、停機排空再重釘基線。不可由開發文件或備份推定停機；尚無Apps Script live權限，不要求現在停V3。

## 歷史批次證據｜U1/U2 第四批：確認歷代排程與 Full Delta 停滯（2026-12-14）
- 作者控制台截圖有4個時間觸發器：syncQuick 22:05:34、syncHourly 21:25:45、fullNovelSyncNow 21:35:55、syncNovelBothWays 22:06:11（台灣時間）。V5/V6未列於此帳號清單；作者確認B未安裝。V5 A不再使用，無須安裝B/Unified。截圖只證明排程/上次執行時間，不證明成功。
- 讀回3份相同Full Delta備份（13,250字元）：只做Git→Drive不可變增量批次，每輪最多8檔，收據核驗後才推游標。實際根83個項目、5個AUTO批次；最新批次停在11/25 18:36:40台灣時間，38收據、37非空、000037.json仍為0-byte、無_COMPLETE；與舊R56診斷完全一致，並未產生新AUTO批次。若部署與備份一致且游標在37，會卡不可變衝突；未讀取真實錯誤及游標。
- 105個歷史恢復記錄與固定Git樹逐項SHA/mode/size匹配（105/105）；31檔的2個已驗ZIP目前provider SHA256及大小皆與原收據匹配，另36舊固定驗收與38AUTO原件沿用歷史證據。這是恢復鏈核驗，非重新下載全105份或宣稱AUTO成功。後續主庫差異仍待新架構驗收。
- **可先停用 Full Delta 的單一時間觸發器 fullNovelSyncNow**，保留其原始碼、狀態、原件、計畫、收據、歷史封存；不再投入修復淘汰的管線。其他三個暫留。此為作者可執行建議，作者已回報完成單一觸發器移除，尚未獨立核對控制台或排空。不得刪整個未命名專案，可能與其他函式同專案。
- 上輪V6 offline及family兩job現已確認成功；不需重新跑舊CI。新V6仍唯一開發目標。
- **當時的下一動作（歷史，已被上方現行控制台取代）：** U1/U2：作者已回報移除fullNovelSyncNow單一觸發器，不再等待或要求重做；尚無獨立即時排程或排空證據。保留Full Delta原件、收據及其他3觸發器，不復工舊管線。V5 B未裝、A不再用。繼續新V6工作區共同表示實際讀回、native、雙向候選執行器、CAS/journal與隔離驗證，及活動引用遷移。正式遷移前仍核對全部舊writer實際停機排空、pending保全與最新基線。

## 歷史批次證據｜作者停用回報（2026-12-14）
- 作者依指示移除 `fullNovelSyncNow` 單一排程後回覆「好了」。記錄為 OWNER_REPORTED_TRIGGER_REMOVED；未獨立取得最新控制台或排空證據。無需作者再次操作；保留其他三個觸發器與所有歷史資料，繼續V6。

## 歷史批次證據｜U1/U2 第五批：實際隔離雙向寫入核心（2026-12-14）
- [workspace_exchange.js](workspace_exchange.js) 以既有 pinned Git、owner-only private media/export、mirror parent/list 與 NovelV5Store 建立精確觀測、相對路徑、已驗缺席、共同基線、兩版原件保全、持久intent、CAS/receipt及中斷恢復。只有 ISOLATED_VALIDATION_ONLY 執行契約，無正式GAS寫入adapter；不依內容相同自行認領失去回應的寫入，不盲重試，不自動刪除。
- [實際本地Git測試](test_workspace_exchange_local.cjs) [CI 49311343710](https://github.com/Secileya/Novel/actions/runs/49311343710) job 151729424621 成功：22檢查、3次實際隔離Git寫入、1次模擬Drive寫入、8個原件備份；原始BOM/CRLF、反向更新、無循環、衝突、舊ref CAS、失去回應後按操作ID恢復均有測試。實際 Git ref、SHA256/blob、磁碟checkpoint；Drive及native保全見證為模擬，遠端及真實Drive寫入皆0。
- 官方Drive export格式含text/markdown（https://developers.google.com/workspace/drive/api/guides/ref-export-formats）。新增 NATIVE_MARKDOWN 路徑至既有私有讀adapter，支援 DOC_MARKDOWN_V1 與 DOC_TEXT_V1 精確投影；版本綁定的原生副本/結構/附件/修訂覆蓋證據才允許隔離D2G，native G2D仍保守拒絕，不以匯出投影重建Docs。Docs requiredRevisionId 已查官方文件（https://developers.google.com/workspace/docs/api/reference/rest/v1/documents/batchUpdate），尚未實作安全反向provider writer。
- [整合CI 49311343706](https://github.com/Secileya/Novel/actions/runs/49311343706) offline job 151729462106成功、50模組、2392檢查（19 exchange）、22包測試，候選SHA256 `437e4c059e91efd5fdee3fcef4a046912fc42be8728a94034ddd19e7bcd2f38a`；family job 151729462627已核對成功。固定程式與測試提交 `2e2f3654b6e5f3204485c6fe0b2b99bdf076f3a3`。未部署、未實際雲端寫入。275候選活動引用及相容導航本輪未修改。
- **當時的下一動作（歷史，已被上方現行控制台取代）：** U1/U2：新workspace exchange已接入50模組建置，實際隔離Git+模擬Drive往返、原件保全、CAS/持久journal/中斷恢復、native Markdown/Text版本門檻通過。接續優先把既有native preservation/evidence/transfer收據接到真實版本證據驗證器，實作隔離雲端provider adapter（Git非強制ref CAS，Drive更新須實證原子條件；Docs requiredRevisionId及格式/附件保全，無法安全更新時保留原件與衝突，禁止盲覆蓋）。用合成資料驗證原生Docs→Git正確.md及反向修改同ID，不以模擬見證當雲端驗收。核對最新family CI。並延續275搬移候選活動引用/歷史相容導航，不重做舊盤點。Full Delta作者回報已停，V5不再安裝，其他三舊排程保留至實際安全切換。尚無實際GAS owner權限，不要求現在操作。

## 歷史批次證據｜W1 雲端協定與原生版本證據接線（2026-12-14）
- [workspace_provider.js](workspace_provider.js) 已新增實際Git REST協定（validation專用ref，固定父提交、base tree、blob/commit讀回、非force更新）與GAS REST固定host/隔離grant transport。Fast-forward是防止一般並行前進覆蓋，不宣稱可對外部強制回退做一般CAS。
- 重用既有copy/evidence/transfer的密封journal及讀回，原生保全見證綁定來源ID、版本、結構、匯出雜湊、可取得修訂與私有原件；11項測試使用既有實際程式、模擬provider，缺件/版本/篡改/撤權均阻止。不是實際雲端原件驗收。
- Docs requiredRevisionId同ID純文字範圍patch、精確讀回、durable dispatch收據及既有私有版本快照接上exchange；17 provider、7 composition檢查通過。富格式、多tab、圖片、非字面Markdown等暫hold，未做安全新native建立/原始Drive G2D CAS；不默默重建。失去回應未有操作收據不能認領。實際runner/owner fixture配置尚未接通。
- [CI 49317956849](https://github.com/Secileya/Novel/actions/runs/49317956849) offline 151753022636成功，51模組、2427整合檢查、22包測試；SHA256 `21937ebbda995518d6951d98c30fc351a5a6543e735c52aeba59b88422b08b55`。源碼提交 `7b3e15a835067604c01d3639819c698fb04869f9`；前一實際本地Git回歸49316625721成功。family鏈近期於兩個固定main因GENERATION_BYTES_MISMATCH失敗，最新job 151753022075 failure；不得沿用舊全綠結論。需批次診斷/修復最新主檔分卷與索引，保留同時新增的作者內容。未進行正式寫入、遷移、部署或排程改動。W3未推進。

## 歷史批次證據｜W1 fixture runner 與家庭生成根因修復（2026-12-14）
- W1 [workspace_fixture.js](workspace_fixture.js) 與 provider 已接入實際52模組建置：schema 2 owner grant/fixture seal、獨立根與完整祖先、明確fixture Docs ID/名稱/路徑、owner-only/完整列表、固定合成文字SHA256、grant變更/trigger拒絕；私人native copy僅允許綁定已核驗copy receipt的專用唯讀取得。新增 `novelV6WorkspaceFixtureStep`，在同一實際ScriptLock內重用native copy、structure、revision index/export、DOCX transfer、私有兩版快照與exchange；每次準備缺少的一個證據項，已存在pending先復查不盲重試。程式固定提交 `6c6b178d62f0448f37ac65fe92da0fce0f344606`（前一批 `3456ee852d464799abfeb1202cb9edba8682194f`）。24焦點fence/task測試、[CI 49324186962](https://github.com/Secileya/Novel/actions/runs/49324186962) offline job 151775387894成功、52模組2451檢查；實際runner函式已入build，但完整GAS provider orchestration未live執行；缺真正bootstrap建立及密封CREATED_AND_READ_BACK收據，無法宣告可直接實測。富格式、新native、raw G2D CAS未完成。須驗證真實Docs格式及重複scope讀回預算，不能以mock冒稱雲端驗收。
- 家庭阻塞實際根因：main舊publisher成功生成master blob `87aad4f54241634654ca3990817206eb1e874123` 但並行作者提交導致非fast-forward push被拒（49311654350 job 151730586590，重新執行job 151769502930亦失敗）。已用CAS在最新main `5162d76a2c6e6911d118d9f7dd37fcdd9ac0e591` 僅發布先前實證通過的 `publish_family_generation.py` 與兩個既有publisher workflow，共3檔，提交 `dd0bbb834b1d197466bcb8af8024696d6bffce1a`；不合併整個PR或開發分支。既有排程/權限範圍不擴大，遇main前進重新生成而非rebase舊產物。實際 [publisher 49323817186](https://github.com/Secileya/Novel/actions/runs/49323817186) 成功發布 `521291e7a1a5b82a501e73876389a2613b952b43`（30生成檔）與 `1a7877b1c00c9d137c61a230af17efbb98bbb718`（1索引檔）；另一 [publisher 49323817205](https://github.com/Secileya/Novel/actions/runs/49323817205) 已重跑CURRENT。三個提交實際diff僅3工程、30生成、1索引，主檔未改。CI 49324186962 family-chain job 151775388611成功：1,653,365 bytes精確重構、29卷+導航、267索引、歷史5卷不變；同run實際本地Git競爭回歸2次嘗試通過。固定main完整family-chain通過，最新HEAD未見家庭相關差分。尚未驗Drive分卷及Gemini真實讀取，W6仍NOT_PASSED；不把此main局部修復當V6正式發布。

## 可重用基線（不是新架構驗收）
- 固定舊候選 874c8b483c22cada3ff26020ecdc59acf9cffc9c，CI 49280112434 兩 job 成功，48模組／2356回歸／22包測試／13升級mock；Code.gs SHA256 0be589dc143796f52720933df165bad79419ec33a3ce0bff19e00259ef4c44f1。家庭 main 219a8ca2… 29卷、260索引、舊五冊通過，Drive未驗收。PR #29 歷史上未合併，後續以現況核對。
- 既有盤點、增量、原件讀回、CAS、journal、恢復、格式、閱讀與包/升級工具有價值。可保留、重構、替換、退役；先追蹤依賴/狀態與兼容性，舊測試依新需求重新映射，不以保留48模組或2356數字當成果。
- 原始碼、台帳和歷史可由 [重構前固定交接](https://github.com/Secileya/Novel/blob/874c8b483c22cada3ff26020ecdc59acf9cffc9c/tools/novel_sync_v6/HANDOFF_CURRENT.md) 恢復。V3仍現行；V6未正式發布、部署或接線。目前新增離線 U1 工具，不改正式同步執行碼、創作原件、權限或排程。

每輪核對分支 HEAD 與 main CURRENT、更新同一台帳及實際證據，主動執行能做的工作；真正授權阻塞才要求作者。不要開 V7 或新增平行 CURRENT，不重啟舊 S3，不為了測試數量增加無意義複雜度。
