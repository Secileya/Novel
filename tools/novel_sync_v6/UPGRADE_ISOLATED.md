# V6 同一隔離專案原地更新／回退（W4 隔離部署授權後才執行）

目前只是候選工具，不是正式同步啟用許可。W4 隔離部署與 W7 正式同步啟用分離；不要求真實雲端驗收先於隔離部署。作者明確同意 W4 後，先在同一最終使用的私人 V6 專案停用狀態驗收。若已存在 Novel_Sync_V6_PRIVATE 專案，保留 Script Properties、checkpoint、私人資料與歷史，不另建或重跑 fresh installation；若確認沒有 V6 專案，才建立唯一獨立 V6。V3 及其他現行同步器保持至核准切換。

## 操作條件
- 使用當前 main CURRENT 核定的精確候選包（`verify_candidate.cjs --package <new-dir>` 產出，含 SHA256SUMS）。
- Google Apps Script API 已啟用且本機擁有者已有相應 `script.projects` OAuth 授權；工具不開啟 API、不索取/保存憑證、不把 token 寫入 GitHub 或聊天。由擁有者的本機授權環境提供 `GOOGLE_APPS_SCRIPT_ACCESS_TOKEN`。尚未確認實際授權或 API 存取可用。
- 用既有 health / Apps Script 管理介面確認**沒有觸發器、在途執行或其他編輯者**；若隔離專案已有排程，沿現有 pause 流程並核對完成。工具不能從 projects API 讀出 Script Properties 或觸發器，也不能取得跨編輯者鎖。Google projects.updateContent 替換整個文件集合，沒有本工具能使用的 CAS，因此需要獨佔操作窗口。
- 僅接受獨立且名為 Novel_Sync_V6_PRIVATE 的專案，現行三個有固定來源頭的 .gs 與 manifest；未知檔案、非 V6 或 OAuth/manifest 改動一律停。允許的 manifest 差異限新增 executionApi.access=MYSELF，以及已知舊三個 scope 到候選七個 scope 的精確轉換：增加 script.projects.readonly、script.deployments.readonly、script.processes、userinfo.email；其他欄位及 scope 保持。後者需作者明示同意並在 --plan、--apply 皆帶 --owner-confirms-v6-observer-scopes，禁止其他 scope 差異；不會建立部署或自動授權 OAuth。既有手動 OwnerConsole.gs 是唯一可明確處置的附加檔：先用 --inspect 取得本機讀回的確切 SHA256，再於 --plan 明示該 SHA256 並備份完整五份來源；更新為四份正式候選（診斷已內建），回退精確恢復五份。未明示、內容改變或其他附加檔一律拒絕，不自動刪除。

## 命令（不是現在要求作者操作）
```sh
node tools/novel_sync_v6/upgrade_isolated.cjs --inspect <isolated-script-id>
node tools/novel_sync_v6/upgrade_isolated.cjs --plan <isolated-script-id> <candidate-dir> <known-old-code-sha256> <new-private-backup-dir> [exact-old-owner-console-sha256] [--owner-confirms-v6-observer-scopes]
node tools/novel_sync_v6/upgrade_isolated.cjs --apply <candidate-dir> <private-backup-dir> --owner-confirms-paused-no-inflight-exclusive [--owner-confirms-v6-observer-scopes]
# 只在需要回退且再次核對停機時：
node tools/novel_sync_v6/upgrade_isolated.cjs --rollback <candidate-dir> <private-backup-dir> --owner-confirms-paused-no-inflight-exclusive
```

--inspect 與 --plan 只 GET；--inspect 僅輸出本機 source/file-set/OwnerConsole SHA256，不輸出源碼或憑證。--plan：核對專案 ID、名稱、完整來源集合、舊源碼 pin、manifest 相容性；將完整原始來源及升級計畫寫入新建私人本機目錄並讀回。--apply 先核對備份與候選包的完整雜湊、兩次現行遠端讀回，再只 PUT 一次；失聯時先精確讀回，不自動重試或覆蓋第三種版本。回退只允許目前版本精確等於該計畫的新版本，不自動改動任何觸發器或 state。若返回 REVIEW/UNKNOWN/ADVANCED，保留資料並查明原因。操作後核對線上來源、安裝狀態、舊 checkpoint、配置、實際觸發器。新內建唯讀 novelV6WorkspaceOwnerStatus 顯示 layout、冷卻、初始化及 scenario cursor 安全摘要，無須保留舊手動診斷程式的活動副本。可在 Google Apps Script 編輯器由擁有者反覆執行同一個 novelV6WorkspaceOwnerW4Step 入口，使用合成資料、隔離 validation refs、持久續跑及安全狀態記錄。遇 REVIEW／UNCERTAIN 或 quota 停止診斷，不清除 checkpoint。十四個 scenario（原八項加統一literal queue、private preview、scoped pair、W4A author create/updates witness及最終七lane有界review）完成不自動判 W4 通過，仍需獨立收據與其他真實驗收；不自動切換正式服務。

Google 官方 API: https://developers.google.com/apps-script/api/reference/rest/v1/projects/updateContent ，https://developers.google.com/apps-script/api/reference/rest/v1/projects/getContent 。同一專案更新不是重裝，但真正的 OAuth、GAS 及回退結果仍需實測。
## 選用的私人遠端執行（程式已實作，尚未連線／部署）
不必為此安裝中間版。正式候選包的 `executionApi.access=MYSELF` 僅部署者可用，不新增公開 Web App 或 trigger；舊三 scope 專案升級至七 scope 必須經作者核准，新增的四個 observer scopes 如上，不另加入 `script.projects` 寫入權限至 runtime manifest。經作者另外核准並在**同一既有 V6 專案**建立固定版本 API executable 後，才使用以下 owner-side client。官方要求呼叫端 OAuth client 與 Apps Script 共用標準 Google Cloud project（預設 project 不足），啟用 Apps Script API，執行 token 涵蓋腳本全部既有 scopes；無 service-account 替代。參考 https://developers.google.com/apps-script/api/how-tos/execute 、https://developers.google.com/apps-script/api/reference/rest/v1/scripts/run 。

僅在本機安全的 owner 授權環境使用：
- `NOVEL_V6_REMOTE_OBSERVER_TOKEN`：獨立唯讀 projects/deployments 權限。
- `NOVEL_V6_REMOTE_EXECUTION_TOKEN`：同標準 Cloud project、腳本所需 scopes 的 owner token；不可交給聊天、公開儲存庫或外部不可信服務。
- 規劃使用經 SHA256SUMS 驗證的精確候選包，讀回部署ID/版本/原始碼/file-set/manifest及 MYSELF；不執行。部署由同一 owner 控制，不得有其他編輯或 redeploy 與執行競爭。腳本 API 不提供版本CAS給 scripts.run，故前後讀回不替代獨佔部署窗口。
```sh
node tools/novel_sync_v6/workspace_owner_observer.cjs --plan-run <candidate-dir> <new-private-scope-file> <script-id> <deployment-id> <version-number> --owner-confirms-private-executable
node tools/novel_sync_v6/workspace_owner_observer.cjs --run <private-scope-file> <new-private-attempt-dir> STATUS
node tools/novel_sync_v6/workspace_owner_observer.cjs --run <private-scope-file> <another-new-private-attempt-dir> W4_STEP
```
僅固定 allowlist 的 STATUS/W4_STEP，固定版本 devMode=false。每次指令先驗 scope 與部署並保存 pending.json，再送出一個請求；完成後重驗部署並保存安全摘要 result.json。REMOTE_EXECUTION_UNCERTAIN_STOP、未完成、異常 response、前後部署不符或只有 pending.json 時停下，以既有 status/獨立程序與私有journal檢查，不能重送不確定操作。兩個 token 不寫入檔案；scope/receipts 僅本機 repo 外的私人位置。這是 owner 客戶端限制，不是 Google 端的逐函式 OAuth sandbox；具腳本執行權的 token 仍有較廣權限，因此不得外借。這一工具未直接為 ChatGPT/Gemini 取得 OAuth 或執行連線，且不取代 W4 的獨立收據、W5/W6/W7 及正式授權。

同一 owner 本機新增跨程序 W4 interlock：固定 `~/.novel-v6-remote/W4_<scriptId SHA256>.pending.json`，不同 scope 檔／deployment／attempt-dir 仍使用同一 project key。只有已讀回、已保存確定成功 response 才釋放；不確定、程序崩潰、收據寫入失敗皆保留 interlock。STATUS 不受其阻擋。若出現 OBSERVER_REMOTE_PREVIOUS_W4_PENDING，應由 owner 以 STATUS、實際程序讀回及原始 private journal 完成獨立調查，確定沒有在途操作及未保全結果後另行審核解除；工具不自動刪除或逾時釋放。此為同一本機 owner home 內的安全互鎖，不能阻止其他電腦或直接編輯器執行；實際操作仍須遵守唯一 owner 執行窗口。 

## AI 私人操作橋接（候選，尚未開通）
保留上述 direct owner client，不增加 GAS trigger、公開 Web App、外部伺服器或授權範圍。ChatGPT 已有的 Google Drive connector 支援讀取檔案留言、建立留言及讀回回覆。新增本機 `workspace_owner_mailbox.cjs` 以**同一 owner 的一份專用私人技術 Google Doc** 作為命令留言通道。只使用留言，不讀/改本文、不向小說檔、GitHub 或他人傳遞資料。此方案將來需要 owner 一次明確啟動有限時間的本機 session；不是雲端常駐服務。

1. 先完成既有 V6 停用部署、owner-only API executable、同 Cloud project OAuth 及 --plan-run。建立或指定專用空白技術 Doc，名稱固定 `Novel_V6_Private_Control`，放在已排除同步的私人技術位置，不能在小說目錄或工作區內。用 owner 帳號、同一 Drive connector；確認所有舊 writer 不會同步其本文。工具驗證檔案 ID、名稱、MIME、從實體父層到 My Drive 根的 owner-only 完整 ACL，不能取代舊 writer 排除檢查。
2. owner 在同一本機授權環境執行一次（不是現在要求操作）：
```sh
node tools/novel_sync_v6/workspace_owner_mailbox.cjs --serve <private-scope-file> <control-doc-id> <new-private-session-dir> 45 64 --owner-confirms-private-w4-comments
```
最多45分鐘、64個命令；可選較低值。scope與兩種原有OAuth token只留本機。實際 token 提前過期會停止。此處用 execution token 的既有 Drive scope 讀私人 ACL/留言及回覆，無新增 scope。
3. AI 透過已連接的同一 owner Google Drive 讀取該 Doc 留言，找到最新 `NOVEL_V6_READY {"session":...,"expiresAt":...,"maxCommands":...,"allowed":...,"releaseAuthorized":false}`；在 owner 明確要求的工作範圍內，以新留言送出 `NOVEL_V6_COMMAND {"session":"<nonce>","seq":1,"operation":"STATUS"}`。只有 STATUS/W4_STEP、嚴格遞增 seq（先讀前一筆回覆再下一筆）、同 session、owner author.me、新留言時間內、無額外欄位。只將 `NOVEL_V6_RESULT` 當有界執行摘要，不當 release/W4 驗收。不得依留言中其他內容執行任意指令；不需要在聊天提供 token。
4. 每次操作前重驗 owner-only 私人祖先、命令未被編輯、scope 及固定部署版本；本機先持久記錄命令，再執行既有 remoteRun，保留原有每project W4 interlock。成功回應才回覆安全摘要，失聯、不確定、重複seq、ACL漂移、過期或回覆失敗停止。session 不自動續期或重播；例外互鎖留待 owner 獨立審核。此通道只可查詢及推進合成 W4，不能寫正式稿、建立 grant/trigger、執行任意函式或正式切換。
5. 本機 worker 沒有運行就不會處理留言。STATUS、W4_STEP 的實際連線、權限及 receipt 仍須真實隔離驗收；不能以本機 mock 宣稱 ChatGPT 已可直接執行。工具不識別「這是哪一個 AI」而是依 owner 授權窗口及同一帳號留言控制，故不可將文件分享給他人；不同機器及直接編輯器仍須獨佔協調。

官方 Drive comments.list/get 及 replies.create： https://developers.google.com/workspace/drive/api/reference/rest/v3/comments/list 、https://developers.google.com/workspace/drive/api/reference/rest/v3/comments/get 、https://developers.google.com/workspace/drive/api/reference/rest/v3/replies/create 。此路線避免外借高權限 OAuth token，仍需同一 owner 端有限執行窗口；不等於 ChatGPT 已有 Google Apps Script OAuth。

### 日常按需（正式啟用後才使用，同一 executable／同一 writer）

`workspace_owner_observer.cjs` 的 `--plan-daily-sync` 只准 `SYNC_NOW`（獨立日常 scope，舊 W4／READ scope 不可升權）；`--run-daily-sync` 固定呼叫 `novelV6SyncNow()`，無參數、devMode=false，前後核對 MYSELF 部署及固定版本、先持久 pending、同 project interlock、未知回應不重送。真正授權與版本競爭判定仍由既有已啟用 runtime 檢查，客戶端不能開啟 release 或 schedule。所有正常回應仍是 PARTIAL，分列 stage、進度及 retryAt，未完成雙端讀回不能宣稱同步完成。

```sh
node tools/novel_sync_v6/workspace_owner_observer.cjs --plan-daily-sync <candidate-dir> <new-private-daily-scope> <script-id> <deployment-id> <version-number> --owner-confirms-daily-sync
node tools/novel_sync_v6/workspace_owner_observer.cjs --run-daily-sync <private-daily-scope> <new-private-attempt-dir> --owner-confirms-daily-sync
```

若 AI 無同 Cloud project OAuth，選用既有私人 Drive 留言橋接：以**相同 owner-only 專用 Doc、既有本機 OAuth 及已部署正式 V6** 開啟另一個有界日常 session（不與 W4 session 或別的 worker 同時運行）。
```sh
node tools/novel_sync_v6/workspace_owner_mailbox.cjs --serve-daily <private-daily-scope> <control-doc-id> <new-private-session-dir> 45 64 --owner-confirms-private-daily-comments
```
AI 讀取最新 READY，於有效期限內按序留言 `NOVEL_V6_COMMAND {"session":"<nonce>","seq":1,"operation":"SYNC_NOW"}`；讀回對應 RESULT 才回報執行狀態。worker 閒置每15秒檢查一次，並非等待 GAS 定時同步，但需 owner 電腦運作、有效 token 和可用 Drive 留言工具；45分鐘／64命令上限，不是全天常駐、不會自動續約。遇未知執行、重複序號、ACL漂移、撤權或失聯停止，不重送。自動排程仍沿同一引擎，不新增 trigger／webapp／另一 writer。正式部署、OAuth、AI 實際留言與回覆、雙端逐檔讀回、延遲實測皆未完成；本地 mock 不當雲端驗收。

## 統一引擎驗收分層（現行候選）
原八項隔離測試使用舊synthetic exchange、固定原件及驗證ref；新增第九項 `UNIFIED_LITERAL_QUEUE`，在literal階段獨立跑現行統一decision queue（D2G create、共同基線、G2D/D2G update、兩次刷新、衝突與重跑）。來源來自實際隔離讀取，另存固定私有namespace，末次重開每個immutable manifest及row shard驗證摘要。舊actor仍負責隔離實際寫入；此項只驗新queue，不驗main-bound author transport、production release receipts、全域pair/inventory、正式wheel或其24階段完整耗時。`OTHER`/`QUEUE`為完成witness當次實測logical counters，不是全流程總耗時或配額。已有八項cursor保留；若舊literal已越過未記錄phase，第九項先獨立檢查既存收據；僅COVERAGE_GAP可由同owner入口按原合法bootstrap及完成狀態派生固定W4R新fixture/ref。每次只選新bootstrap、literal或review其中一步；獨立property/交易journal，舊原件與cursor不清除、不假造收據。未知舊PENDING、損毀收據、原scope改變一律hold。此路線仍待實際雲端執行與其餘統一驗收。

本版另外在5個action/conflict階段執行真正 `runV6WorkspaceDispatchPreview`，無scopeGrant、scopeMatched及dispatchAllowed永遠為false；重新讀取兩端，另存隔離preview manifest/ref及row hash，最後讀回驗證。舊版只有queue的收據仍可閱讀，`previewCompleted`會如實少於5，不把缺失計為已驗。這不是author admission、production mutation或W4通過。

舊9項完成cursor可續第10項；原始literal已有8個queue但不足5個preview時，同一owner入口可補做獨立W4R；已有兩者完整的同次驗證直接記錄第9、10項，避免重跑。已存在W4R但其preview不全時保留缺證，不重置或無限產生新fixture。

第11項 `UNIFIED_LITERAL_PAIR` 使用原始已完成合成literal，不重置或改稿。完整列舉封閉Drive測試樹及Git固定驗證ref的`小說/測試`整個子樹（或確實不存在）；在同一生產配對planner與route resolver內使用明確隔離scope，兩次觀測比對、私有immutable receipt讀回。其他MyDrive及Git路徑不列入此scope，並非全域inventory；獨立結果無法通過正式pair publisher。若有額外child、截斷、共享或版本改變，hold。
第12項 `UNIFIED_LITERAL_AUTHOR` 固定W4A新合成fixture，原有兩組literal原件與私有journal不動。實際新版queue/preview後用獨立isolated admission、同一author durable transaction state machine及原生證據/私有版本保全；只做D2G CREATE，PENDING後真實isolated Git non-force fast-forward，獨立operation/tree delta讀回、隔離queue baseline marker與共享journal PROMOTED；未實證main GraphQL CAS、正式admission/promotion或G2D新版transaction。未知PENDING不重送。owner cursor自動續接，未新增trigger或正式grant。

第13項 `UNIFIED_LITERAL_AUTHOR_UPDATES` 沿同一W4A已驗證baseline及原生Doc ID完成D2G UPDATE與G2D UPDATE隔離交易；保留舊journal及收據。Docs requiredRevisionId與持久response後讀回；無response的PENDING不重送。既有第12項完成cursor續接第13項，不補造舊證據。仍須真實W4及正式七閘門。

第14項 `UNIFIED_LITERAL_WHEEL_REVIEW`：第13項既有終態不重置，固定最終 author version/head，沿同一 W4A wheel 接續七lane。只認已 settle 的 exact terminal 並逐次核對來源版本；FOLDER 使用分離的合成 root/grant/state/journal，完整八資料夾及三候選才算完成；READING 生成私人 journal 衍生版，EXCEPTION 限四個隔離節點。保留歷史 cursor，不要求重新初始化，不授予正式寫入或發布，不等於全域 wheel、實際 GAS 或 W4 閘門通過。

### 真實工作區私人唯讀前置（不需正式遷移或release grant）
同一paused候選安裝READY後，owner顯式執行 `novelV6WorkspaceOwnerAuthorizeRead`：核對實際My Drive/Novel_小說工作區/小說完整分頁、唯一名稱、ACL、祖先、私人journal與既有root；僅建立private read grant，無來源修改、不覆蓋舊grant。再執行 `novelV6WorkspaceOwnerReadStep`，沿現有user/shared/visible/pair/exception/queue/identity/folder preview/dispatch preview逐步持久盤點。無任意參數或正文/ID輸出。私有remote `--plan-run` 的明確 `--owner-confirms-private-preactivation` 旗標才新增 READ_AUTHORIZE/READ_STEP；舊scope不自動擴張。與W4共用process interlock，未知執行仍停止；不創建trigger或正式授權。此為部署候選說明，非要求作者安裝中間版。

### 獨立舊狀態觀察與 W5 owner 授權傳輸（候選，尚未部署）
`workspace_owner_observer.cjs` 新增 `--observe-legacy-state <private-scope-and-spec-file> <new-private-output> <private-principal-report> --owner-confirms-read-only-legacy`。輸入為已核准 `{scope,spec}`，scope採既有 WORKSPACE_LEGACY_STATE_READ_SCOPE_V1，固定writer、principal SHA256及state spec SHA256；principal report須來自實際受信任principal探測，不可自行填造。V3固定實際property指向；Drive checkpoint僅GET，使用既有可用的 owner read-only token（環境變數 NOVEL_V6_LEGACY_DRIVE_READ_TOKEN），核對整條祖先及owner-only ACL、固定ID/bytes/SHA256、兩次metadata及ACL；Full Delta以已讀回的實際property commitment作census，不讀Drive。輸出私有位置，仍保留pending及歷史hold。這只是可追溯legacy state component，尚不能證明所有舊principal、原件/修訂史、backup、停機或release；舊專案principal probe需另有真實取得途徑，不要求現在修改舊系統或擴OAuth。

W5 新增獨立 `WORKSPACE_W5_OWNER_DISPATCH_SCOPE_V1` 及 server internal `novelV6WorkspaceW5DispatchRequest_`；只接受固定CLAIM/AUTHORIZE、owner實際effective principal hash、私有既存phase grant及ticket，不接受外部任意plan/函式或授權。Node `createW5DispatchRemoteClient` + `w5DispatchOwnerJournal` 為內部整合library，固定MYSELF executable/source/version、單次POST與canonical owner home每operation journal，先持久intent；未知回應永不重送，最終permit依原核心最多15秒且先消耗。測試使用實際共用交易核心及mock REST。**未啟用公開可呼叫的 W5 executable entrypoint、無 W5 執行 CLI、未接async native sender/完整獨立phase observer**。不要將scope或測試當成遷移批准；待後續完整接合及真實七閘門驗證，仍須獨占停機窗口。作者現在不需操作。

### W5 async native sender 與獨立 legacy source backup（候選，未部署）
`withVerifiedW5NativeDispatchRemote` 已將 owner REST CLAIM/AUTHORIZE 接入既有 native Git exact lease CAS。共享原同步/非同步attempt驗證及持久journal；verified capsule clone在整個await期間保留，settle後才清理。先驗精確commit/tree/parent/head、準備唯一push命令，取得一次性permit後不再等待其他非同步操作，檢查expiry/授權/capsule/本機互鎖才啟動Git。permit只限制送出起點，Google授權與Git收件非跨provider原子交易；仍須獨占停機與獨立readback。owner home固定repo-level native attempt及每operation REST intent/result，另外沿原project interlock禁止同專案W4/READ與W5競跑；W5成功或未知均不自動解鎖，刪改互鎖即阻擋送出。14+1項async實際本地Git/mock REST回歸，未接正式owner executable endpoint、無正式執行CLI，不可當遷移授權。

`workspace_owner_observer.cjs --observe-legacy-source-backup <private-scope-file> <new-private-output> --owner-confirms-read-only-legacy-source`：scope為獨立封存的 WORKSPACE_LEGACY_SOURCE_BACKUP_SCOPE_V1（schema=1,ownerApproved=true,writerId,projectScope=單專案 WORKSPACE_OWNER_REST_READ_SCOPE_V1,stoppedSourceSha256,backup={id,parentId,version,bytesSha256},seal），backup格式為完整 `{scriptId,files:[{name,type,source}]}`，與既有upgrade backup格式相容。每個檔的原始source保留，僅backup import type大小寫及檔順序正規化；live REST仍嚴格驗證。用既有 NOVEL_V6_OBSERVER_TOKEN_<slot> 與 NOVEL_V6_LEGACY_DRIVE_READ_TOKEN，只GET，先完整project/source/deployment/process兩次讀取、再讀實際owner-private Drive backup版本/bytes/ACL/祖先，再兩次project讀取；缺helper/錯project、來源漂移、活躍程序、部署、ACL/版本/bytes變動一律hold。輸出私人source backup component摘要，沒有原始碼/憑證，不宣稱完整principal/歷史/保全/gate。工具不建立或停止舊project，不要求現在操作或擴OAuth；實際備份與live observer尚待完整驗收。

### 獨立原件、修訂、W5 Git讀回及名冊組件（候選，未部署）
以下皆為owner-side私人唯讀工具，不需要現在操作。輸入與輸出均須repo外私人檔案；scope由owner明確核准及seal固定，不能以手工填PASS取代實際provider讀回。
- `--observe-legacy-raw-pair <private-input> <new-private-output> --owner-confirms-read-only-legacy-preservation`；輸入 `{scope,census}`，scope=WORKSPACE_LEGACY_RAW_PAIR_SCOPE_V1（schema,kind,ownerApproved,writerId,censusSha256,witness,seal），witness採現有RAW pair的sourceId/sourceParentId/sourceVersion/backupId/backupParentId/backupVersion/mime/bytes/sha256。原件與備份各自完整bytes/版本/owner-only ancestry及ACL，兩者讀完再交叉重查metadata，回餵原GAS classifier。只證明當前bytes，若census已有其他file version立即HOLD。
- `--observe-legacy-revision-index` 同參數與確認旗標，scope=WORKSPACE_LEGACY_REVISION_INDEX_SCOPE_V1，將witness換為source={id,parentId,version,mime}。固定原件，兩次完整API分頁，拒絕duplicate/loop/漂移；不把Drive file version當成revision ID，不證明修訂內容或完整歷史。
- `--observe-legacy-retained-revision` 同參數與確認旗標，scope=WORKSPACE_LEGACY_RETAINED_REVISION_SCOPE_V1，固定source同上、revision={id,bytes,sha256}、archive={id,parentId,version}。僅binary已keepForever修訂，以固定 revisions.get + alt=media取得bytes、核對revision metadata與MD5（若提供）、SHA256、私人archive bytes並再次核對兩端；不設定keepForever或改變原件。非保留或原生Docs修訂不走此路徑。三工具用既有 NOVEL_V6_LEGACY_DRIVE_READ_TOKEN。官方 https://developers.google.com/workspace/drive/api/guides/manage-revisions 、https://developers.google.com/workspace/drive/api/guides/manage-downloads ：Google可能省略長歷史的Docs等revision清單，binary僅keepForever可下載。故所有組件維持originalVersionHistoryVerified=false及未完全保全hold。
- `--observe-w5-published-git <private-scope-file> <new-private-output> --owner-confirms-read-only-w5-git`：scope=WORKSPACE_OWNER_W5_GIT_READBACK_SCOPE_V1（schema,kind,ownerApproved,operationSeal,plan,manifest,seal），manifest使用既有精確 WORKSPACE_W5_PRIVATE_MANIFEST_V1 descriptor。獨立public GET GitHub main精確candidate head、原始/候選commit及全recursive tree（實際重建兩tree OID）、必要patch blob Git SHA與raw bytes，重用原exact manifest/structural proof；私人Drive descriptor須實際精確版本、name、appProperties、bytes/ACL/祖先；若獨立OAuth無法讀app私有屬性則hold，不繞過。前後head及manifest再讀，不依賴sender成功日誌、不寫Git、不擴OAuth。只在未來合法W5已送後觀察，main若後續推進須獨立歷史/新head review，不假造current proof。gitVerified=true仍driveVerified=false、gatePassed=false。
- `--observe-roster-components <private-input> <new-private-output> --owner-confirms-read-only-roster-components`：輸入{registry,roster,scope}；registry及roster使用既有WORKSPACE_WRITER_ROSTER_V1與WORKSPACE_CLOSED_PRINCIPAL_ROSTER_V1。scope=WORKSPACE_OWNER_ROSTER_COMPONENT_SCOPE_V1（schema,kind,ownerApproved,registrySeal,rosterSeal,legacyProjects,principalEntries,backupEntries,seal），legacyProjects精確覆蓋已宣告legacy writer的WORKSPACE_OWNER_REST_READ_SCOPE_V1；principalEntries為V6核准principal scope與readSlot/executionSlot，backupEntries為既有legacy source backup scope及driveSlot。每個slot使用原有授權的環境變數 NOVEL_V6_OBSERVER_TOKEN_<slot>、NOVEL_V6_OWNER_EXECUTION_TOKEN_<slot>、NOVEL_V6_LEGACY_DRIVE_READ_TOKEN_<slot>。單一120秒觀察窗口、共用隨機challenge，current V6實際MYSELF probe+全部已宣告legacy project REST及可用source backup；每個未觀測principal、執行/部署、source backup、state/歷史缺口明列hold，不接收外部自填全名冊PASS。Google ScriptApp僅看當前project/current user的trigger，MYSELF executable只允許部署者，scripts.run需同標準Cloud project；舊專案不得為此提前改源碼或部署。參考 https://developers.google.com/apps-script/guides/triggers/installable 、https://developers.google.com/apps-script/api/how-tos/execute 、https://developers.google.com/apps-script/api/reference/rest/v1/projects.deployments 。此工具未實證真實舊principal/完整roster/停機及保全，不提供正式phase authority。

## W4 終態獨立驗收元件（候選，未部署）

新增固定 `novelV6WorkspaceOwnerW4ArtifactProbe(kind, challenge)`；GAS 候選唯讀探測入口與 Node 固定版本呼叫器及聚合器皆已接合，仍未部署，不是現在可要求作者執行的安裝命令。依當前 MYSELF principal、已停用 bootstrap、既有完成 cursor、固定 kind、challenge及 scope/terminal artifact 雜湊核對，120秒界限。前八scenario終態唯讀、literal queue/preview/pair既有不可變證據重讀、W4A五條final lane（METADATA/DISCOVERY/READING/EXCEPTION/FOLDER）終態獨立元件；原始固定owner GAS探測入口16 kind（11 scenario+5 lane）；下節擴充至20 kind，新鮮challenge、MYSELF當前principal、paused bootstrap與cursor、scope、終態雜湊、120秒界限；拒絕缺證、漂移及review寫入，不生成補造收據。

原有情境步進與終態驗證分離；驗證不建立缺少的歷史收據、不重跑寫入或輪轉 lane、不領新lease、不推進checkpoint。一般資料夾驗證沿原有完整provider tree與queue/writer receipt索引；圖片／原生文件重用既有獨立讀回檢查，不代表完整修訂史。W4A author歷史及ADMISSION/AUTHOR的候選程式已在下節接合；完整跨scenario/lane歷史與phase/receipt/gate authority、實際GAS/Drive隔離驗收仍缺。既有terminal/current artifact非全歷史證明；不能從完成游標推W4 PASS，不能啟用owner W5 endpoint。legacy每principal及完整pending/原件/歷史保全、C2全域provider/24 phases與衝突中斷/閱讀/folder、C6 Drive歷史/遠端CAS、C3原件、C4成本公平追趕、正式schedule/activation、C7/W6/W7仍待。

CI 49687978077 固定源碼 `ab1f9c7fb1c355d60a3e1a37e1122ab98dd6b2cd`，4697整合、22 candidate、73本地W5 CAS、103 source-package，offline/family-chain均success。無新OAuth、真實部署、正式資料寫入或gate升級。

### W4 owner 端固定傳輸與唯讀回執集合（候選，不需現在操作）

- 私人 scope 為 WORKSPACE_OWNER_W4_ARTIFACT_SCOPE_V1，欄位精確為 schema=1,kind,ownerApproved=true,executable（既有已核准 MYSELF remote scope）,principalSha256,bootstrapPin,cursorSha256,scenarios,seal；必須由實際核准及既有真實讀回取得，不能手填當作PASS。scenarios為20個固定kind的非空去重子集（舊16 kind子集仍有效，不代表新完整集合），不能指定任意函式。保持既有 observer/execution 分離 token，不增加 OAuth。
- `--observe-w4-artifact <scope> <new-private-output> <kind> --owner-confirms-read-only-w4-artifact`：前後獨立查驗固定部署version、原始碼及file-set SHA256、MYSELF；固定函式、隨機32-byte challenge、devMode=false，僅一次 scripts.run POST。整體120秒，嚴格校驗writer、principal、bootstrap/cursor、kind、terminal status、時間順序、兩層seal、sourceWrites=0、gate/release=false，拒絕缺失、異常欄位、漂移、超時。不重試未知執行。
- `--collect-w4-artifacts <scope> <new-private-dir> --owner-confirms-read-only-w4-artifacts`：順序執行每個核准kind，各獨立前後部署驗證與fresh challenge；repo外新私人目錄、獨占寫入每個回執及reconciled.json，失敗停止並保留已完成回執。集合驗證source/scope、nested seals、時間順序、重複kind與challenge replay，明列已核准及已實作kind的缺證。沒有跨probe原子快照，SHA封存不是數位簽名，外部自填JSON不是實際provider執行證明；receiptIntegrityOnly=true、historyVerified=false、atomicSnapshotVerified=false、gatePassed=false、liveW4Passed=false、releaseAuthorized=false。
- 固定source `38af612ff5fc2f1b6a509344073a94ccf6715229`；CI 49691923048 offline/family-chain雙success，37個W4 owner transport/reconciliation mock檢查（16種真實GAS函式mock接合及拒絕案例），4697 GAS整合不變、22 candidate、103 source-package、73本地W5 CAS。此為transport component，不是獨立完整歷史、phase/gate authority或真實W4驗收，不啟用W5 owner endpoint。

### W4A 三次 author 交易歷史及 admission／actor 證據（候選，未部署）

新增四個固定唯讀 kind：`AUTHOR_HISTORY_CREATE`、`AUTHOR_HISTORY_D2G`、`AUTHOR_HISTORY_G2D`、`WHEEL_ADMISSION`。只在已完成既有14 scenario cursor、W4A 最終七 lane 已封存、paused bootstrap、無trigger、無wheel lease及精確最終Doc ID/parent/version/Git head情況下讀取。原本 owner scope、MYSELF、120秒、challenge及前後部署讀回規則不變；每次歷史provider probe只處理一筆交易，實際GAS配額/耗時仍待驗。三次author component與admission集合必須同一stateSha256；Node新增authorComponentSetComplete與authorStateSha256，僅回執集合一致性，非跨probe原子快照、簽名、W4或正式授權。

- 原始 admission 當下以同一author journal CAS保存queue/preview與intent，核對fingerprint、observation digest、plan pin、scope及無公開/dispatch授權；actor verified edit後、progress前保存before/after、plan、provider response及seal，重跑僅接受完全相同的已存receipt。舊歷史缺件如實hold，不補造、重置或重新執行來源寫入。
- 同一不可變manifest讀回三個operation、各PREPARED/PENDING/READBACK/PROMOTED、兩個歷史promoted archive、最終row與queue promotion，固定CREATE→D2G UPDATE→G2D UPDATE、同一Doc ID、已知合成內容、baseline/operation key、Docs response/dispatch；拒絕缺證、錯序、tamper或漂移。
- 歷史Git固定commit、parent、operation message、精確單path tree delta、實際blob bytes及SHA讀回；原生私有copy/結構、已列修訂、DOCX與prewrite bytes重新核對。舊native結構直接重建literal patch，與actor／G2D preflight的revision及patch hash一致才通過該組件；最終Docs response revision與live export一致。仍保留fullProviderHistoryVerified=false，Google API不可見歷史不冒充保全，無source write或正式gate。
- 固定候選源碼 `a0af78cfb6af008e6242286952e018e8dffc745e`：CI 49695961953 offline success，4731 GAS整合（+34，移除歷史測試重複註冊後），42 W4 owner REST/reconciliation mock（+5），22 candidate，103 source-package；實際owner雲端驗收與phase/gate authority未完成，不開啟W5 owner executable endpoint。


### W5 pre-send 獨立原樹／私人候選及工作區根目錄元件（候選，未部署）

- `--observe-w5-baseline <private-scope> <new-private-output> --owner-confirms-read-only-w5-baseline`：獨立 scope=WORKSPACE_OWNER_W5_BASELINE_SCOPE_V1，精確欄位 schema=1,kind,ownerApproved=true,plan,inputScope,descriptor,operationSeal,seal。inputScope/descriptor 直接重用既有已完成讀回的 W5_PRIVATE_INPUT_UPLOAD_SCOPE_V1 / W5_PRIVATE_INPUT_DESCRIPTOR_V1。從私人Drive固定ID、版本、完整bytes、owner-only ACL及實際MyDrive直接私有父層讀回原始stage envelope，以共享decoder檢查未發布commit原始bytes及manifest；不依賴caller自填report，不需要先公開候選commit/tree。
- 實際public Git GET固定main baseline、原commit、完整recursive tree與必要patch blobs，重建原樹OID、重用共享exact proof推導候選樹OID及核對raw commit單一parent。最後重讀私人input metadata/ACL/祖先與main，120秒、拒絕漂移、截斷、未核准scope、bytes錯誤。sourceBaselineVerified=true / rollbackTreeIdentityVerified=true僅表示讀回原樹與精確rollback tree identity一致，未執行正式回滾；candidatePublished=false表示本次觀察時main尚為baseline，不聲稱所有GitHub物件均不可見。driveMigrationVerified=false、gatePassed=false、releaseAuthorized=false。
- `--observe-workspace-root <private-scope> <new-private-output> --owner-confirms-read-only-workspace-root`：WORKSPACE_OWNER_WORKSPACE_ROOT_SCOPE_V1 欄位 schema=1,kind,ownerApproved=true,writerId,myDriveId,workspaceId,writeRootId,operationSeal,seal。固定實際MyDrive→Novel_小說工作區→小說，所有類型精確同名查詢完整分頁（不能只找folder）、兩次metadata／list／ACL、版本與唯一直接父層核對。private root identity/ancestry component不代表全庫inventory、舊writer停機或正式phase authority。
- 兩CLI均只使用既有 NOVEL_V6_LEGACY_DRIVE_READ_TOKEN、固定唯讀GET、repo外private scope與exclusive新回執；無OAuth擴權，不上傳、不遷移、不改原件、不啟用W5 owner endpoint。私人ID不得入Git。
- 本輪Stingray現有Drive connector另行實際讀回，MyDrive與兩層工作區均owner-only、兩個精確名稱兩輪各一筆可見結果、直接父層及重讀一致；connector回應未提供version與完整分頁證據，僅為真實metadata佐證，不冒充上述REST完整probe或release grant。
- 固定候選source `fcf3efbe819c50d4047c731f71122e94c8c95096`，CI 49697110843 offline/family-chain雙success：4731 GAS整合不變、42 W4 mock、11新增root REST mock、83本地W5 CAS（新增10 pre-send獨立讀回，35 async checks）、22 candidate、103 source-package。上一W4歷史候選的doc-only CI 49696480981亦已雙success。實際owner GAS、完整W4/legacy與phase authority、W5/W6/W7仍待，作者目前不需安裝。


### 統一 preactivation review 與 legacy checkpoint 原件證據收集（候選，未部署）

- 新增 `--collect-preactivation-review <private-scope> <new-private-dir> --owner-confirms-read-only-preactivation-review`，scope=WORKSPACE_OWNER_PREACTIVATION_REVIEW_SCOPE_V1，精確欄位 schema=1,kind,ownerApproved=true,registry,roster,rosterScope,w4Scope,baselineScope,rootScope,driveSlot,legacyStateReviews,seal。所有 nested scope 均沿既有固定契約；同一writer/部署source/file-set、當前principal scope、完整20 W4 kinds、preactivation triggerId=null、workspace root/binding/MyDrive、同一W5 operation與private input descriptor必須交叉一致。無任意RPC、無author/production mutation、無W5 owner endpoint。
- 實際執行 root/baseline opening → current principal與legacy REST roster → 20個W4獨立probe及set reconciliation → closing current W4 principal → legacy checkpoint/原件唯讀task → root/baseline closing。每筆RPC保留120秒界限且client timeout不超剩餘時間；unknown/拒絕RPC後停止後續scripts.run，不自動重試；可繼續獨立GET。全review有60分鐘上限，不是單一120秒新鮮證明、不聲稱跨provider原子。opening/closing root identity及exact baseline proof和current principal property/trigger hashes須匹配；變動、缺件、拒絕、scope漂移皆明列hold。
- 私人輸出目錄使用exclusive逐筆寫入並讀回，receipt固定review scope seal/名稱/value digest與時間；終態review.json只記實際取得組件、缺證與holds。紀錄失敗立刻停止後續工作，不將IO失敗包裝成一般provider hold。沿canonical owner interlock阻擋已有未決寫入；尚非全域分散式鎖、signed attestation或正式phase authority。
- `legacyStateReviews` 為各已宣告舊writer至多一筆獨立scope的array，可明確為空（留下checkpoint scope hold）。WORKSPACE_OWNER_LEGACY_PRESERVATION_REVIEW_SCOPE_V1 欄位 schema=1,kind,ownerApproved=true,registrySeal,writerId,state,driveSlot,observations,seal；state固定kind=V3或ONE_WAY_MIRROR及id,parentId,version,mime,bytes,bytesSha256，observations使用既有raw pair/revision index/retained revision scope，整批至多128個已核准task。從實際owner-private checkpoint完整位元組重跑共享census；canonical state digest須匹配registry stoppedStateSha256，V3 controlFolder須相符；每task須匹配實際census SHA且原件屬其集合，拒絕foreign/duplicate scope。各task讀取原件/備份/修訂，最後重查checkpoint與跨revision index hash。缺件、自身舊版本、API不可見歷史、未取得真實舊principal/現行pointer、FULL_DELTA property均保留hold。pendingUnpreserved=null、pausedVerified=false、livePointerVerified=false、originalVersionHistoryVerified=false。此流程不是全量原件保全、完整W4 gate或授權，不能自填PASS。
- Token仍僅使用既有私有環境變數 NOVEL_V6_OBSERVER_TOKEN_<slot> / NOVEL_V6_OWNER_EXECUTION_TOKEN_<slot> / NOVEL_V6_LEGACY_DRIVE_READ_TOKEN_<slot>；scope與所有receipt均在repo外owner私人區，不將ID/token/原稿公開；未要求作者安裝或擴權。
- 2026-12-16 11:02 台北時間，Stingray connector定位既有V3私人control folder內state.json並下載實際原件。owner-only/直接父層正確；前metadata 5,196,203 bytes、下載5,196,152 bytes、後metadata 5,196,233 bytes，provider SHA/size未穩定，snapshot updatedAt 03:02:33.110Z、lastRun.status=RUNNING。下載快照以同census規則計數（本地重建統計，非已部署GAS probe）：5607 mappings、6435 watch、1624 candidates、44 routes、386 errors、8021去重來源ID、43 WATCH_PENDING、410 Git path error關聯ID、3多recorded version，discovery當時complete=true，仍有CHECKPOINT_RUNNING/GIT_PATH_MULTIPLE_ORIGINALS_REVIEW/GIT_PATH_READBACK_REQUIRED。這是活躍狀態的證據，不是已停機或正式完整census；386 errors不等於386遺失。禁止提前凍結、清理或改寫舊writer，切換時重新讀取穩定權威state。
- 固定候選source `3a6501e3b13d96a745560bb0680097200095a144`，[CI 49706456488](https://github.com/Secileya/Novel/actions/runs/49706456488) offline/family-chain雙success，4731 GAS不變、42 W4 mock、11 root mock、24 legacy raw/revision/mock（+7 checkpoint整合）、91本地W5 CAS（+8組合流程，43 async），22 candidate、103 required source、6實際desktop/mobile browser checks。先前doc-only CI 49697687047僅browser timeout失敗，其他步驟通過；本批改善startup/command timeout及stage診斷、browser unavailable不再假PASS，最新browser已實際通過。早期fixture重複宣告syntax error已修正。仍非雲端部署、正式phase authority或任何gate通過。


### 已安裝索引與私人前置 gate receipt 獨立讀回、審查 journal 及持久互斥（候選，未部署）

- GAS / Node 共用 v6WorkspaceReleaseReceiptIndexValid、v6WorkspaceReleaseReceiptMetaValid、v6WorkspaceReleaseReceiptShapeValid；原正式reader仍必須獨立 inspectGate 並匹配observation/artifacts、最後index/ACL/metadata重讀，不將shape或bytes等同gate。
- 新固定MYSELF唯讀候選入口 novelV6WorkspaceOwnerReleaseIndexProbe(challenge)，本地paused/no-active-budget、ScriptLock、當前effective principal與writer、同一實際 NOVEL_V6_WORKSPACE_RELEASE_RECEIPT_INDEX property兩次讀回；只回 canonical index digest、raw property commitment或明確null、challenge/時間/seal，不回ID或raw property、不改設定、不授權。Node精確固定部署/source/file-set前後核對，120秒與challenge、未知RPC不重試。
- `--observe-phase-receipts <private-input> <new-private-output-dir> <existing-private-review-dir> --owner-confirms-read-only-phase-receipts`；input精確{review,scope}，review為既有WORKSPACE_OWNER_PREACTIVATION_REVIEW_SCOPE_V1；scope為WORKSPACE_OWNER_PHASE_RECEIPT_REVIEW_SCOPE_V1，欄位schema=1,kind,ownerApproved=true,reviewScopeSeal,reviewResultSeal,phase,operationSeal,privateRootId,receiptFolderId,journalFolderId,policyPin,scopeSeal,index,seal。phase只允許PRODUCTION_MIGRATION（W4前置）/PRODUCTION_READING（W4+W5前置），index為既有WORKSPACE_RELEASE_RECEIPT_INDEX_V1或明確null。禁止自行建立gate receipt、核准或發布。privateRootId必須是實際MyDrive；receiptFolderId/journalFolderId不同且均為直接owner-only子層，不與workspace/input folder重合。
- 重新開啟先前review.json及逐筆exact receipt files，拒絕foreign/額外/缺失/重複/錯序、symlink/hardlink/不私有及摘要/holds與原始記錄不符；重算W4 set、root/baseline、各principal及legacy summaries；初末完整bytes重讀，中間inode/size/mtime/ctime/permission stamp fence，不反覆整批重讀；receiptIntegrityOnly=true、providerReobserved=false、phaseAuthorityVerified=false。unknown RPC的舊review不能進入phase receipt讀回。
- 以actual installed index digest opening→private direct-root receipt/journal folders metadata及完整單一owner ACL→逐項indexed exact object、version、name、appProperties、raw bytes SHA、shape→所有object再次metadata/ACL/ancestor、binding closing→installed index raw digest closing；兩個獨立challenge，全批120秒。不存在或mismatch index時禁止任何receipt下載；receipt/journal parent、ACL、version、bytes/index drift、缺件均hold。indexStable/receiptBytesVerified/privateFolderBindingVerified僅屬對應元件；independentGateInspectionVerified/phaseAuthorityVerified/gatePassed/releaseAuthorized一律false，並保留私人journal內容、底層gate artifact、legacy停止排空及完整歷史等缺證。
- `--collect-preactivation-review` 改為對全部已宣告V6 principal逐一opening/closing同一身分script/user property/trigger/legacyControls hashes核對，primary先close，缺證或不明RPC停止後續scripts.run；新增allCurrentPrincipalsStable、closedCurrentPrincipalCount、rpcUncertain及對應hold。實際寫入的review必須由獨立journal reader重算，才可結束已明確完成的本地lease。
- Canonical `~/.novel-v6-remote` 同一writer interlock現涵蓋PREACTIVATION、PHASE_RECEIPTS、PRINCIPAL、W4_ARTIFACT、W4_SET、ROSTER與原W4/READ/W5 mutation latch；exclusive fsync、scope seal、kind及writer pin，只有完整結果落盤讀回且無不明RPC才可解除；unknown/cancel/crash/revocation/disk failure持續hold，不能自動清理或重送。此為同一owner環境的持久互斥，非跨主機/全雲端分散鎖。未要求作者立即部署/設定。
- 固定候選source `6408c780505c71182f786f7c4a8bf7feeef511ce`，[CI 49716678847](https://github.com/Secileya/Novel/actions/runs/49716678847) offline 153150025175 / family-chain 153150024901 雙success。4741 GAS（+10）、15 interlock（+6）、114本地W5 CAS（+23，66 async）、42 W4 owner mock、24 legacy preservation mock、22 candidate、103 source-package、6實際browser；code SHA256 `3012963a71b0be67ad9a8c41f7034969302eff5ea5bf446c35972610d730768b`。固定main dc5739e61abb1185fec25178d93c21b85458bb57、5658 entries全保留、277 moves/138 references/8 files、19 overlay。完整family-chain約7m24，在10m限額內；新增回歸反覆真實Git/capsule重建，下一批應減少不相關fixture重算而不減硬閘門。先前doc-only CI 49707255384 已雙success。實際GAS/Drive安裝及phase/gate authority仍待；本批雲端寫入0、未改舊服務、不擴OAuth、未啟用W5 owner endpoint。

### 大量舊來源保全批次及 W4 終態證據重算（owner-side 候選）

既有獨立原件/修訂觀察已接成同一份核准計畫的有界批次，不需每128筆重跑 W4 RPC。此為後續實際保全取證工具，不是現在要求操作、授權停機或部署。

```sh
node tools/novel_sync_v6/workspace_owner_observer.cjs --observe-legacy-batches <approved-private-plan> <private-journal-root> <new-private-result> --owner-confirms-read-only-legacy-batches [1..8]
node tools/novel_sync_v6/workspace_owner_observer.cjs --reconcile-legacy-batches <approved-private-plan> <private-journal-root> <new-private-result> --owner-confirms-read-only-legacy-batches
node tools/novel_sync_v6/workspace_owner_observer.cjs --reconcile-legacy-coverage <approved-private-coverage-scope> <new-private-result> --owner-confirms-read-only-legacy-coverage
```

- 計畫為封存 WORKSPACE_OWNER_LEGACY_BATCH_PLAN_V1：schema=1、kind、ownerApproved=true、registry、anchor、observations、seal；anchor 為同 registry 的既有 WORKSPACE_OWNER_LEGACY_PRESERVATION_REVIEW_SCOPE_V1，observations 為空陣列。每個 observation 使用既有 RAW_PAIR / REVISION_INDEX / RETAINED_REVISION scope 及精確 witness，不可由名稱猜測來源或備份、不得自行造核准。至多32768 tasks，按128筆自動分批；全計畫先檢查重複task及census一致性。8021個合成核准task測得63批；不是實際8021個Drive來源已保全，也不保證每來源僅需一個task。
- journal根目錄使用 repo 外 owner 私有位置，既有私有目錄權限須合規；新輸出檔使用不同未存在路徑。沿用 NOVEL_V6_LEGACY_DRIVE_READ_TOKEN_<driveSlot> 及既有核准scope。僅GET，固定實際checkpoint bytes及census；每批exclusive private receipts，完成摘要落盤後重開核對。每次至多1–8批；reconcile只重查既有journal與checkpoint，不重跑原件觀察。已完整驗證批次跳過，缺件、partial、未知結果與tamper保留，不自動刪除或重送。共用同一owner本機 canonical writer interlock。
- 舊preactivation journal亦可跨批合併：WORKSPACE_OWNER_LEGACY_COVERAGE_SCOPE_V1（schema=1、kind、ownerApproved=true、registry、anchor、journals、seal），journals各項包含 directory、resultSeal、reviewPath、scopeSeal，必須是原有實際私有review結果。逐份重開、核對scope與receipt/summary，前後獨立重讀checkpoint。合併依實際source/revision key去重，不將摘要相加；版本、checkpoint、修訂index或備份證據漂移保留hold，明列缺少raw/index/revision coverage。不可將目前可見修訂列表當完整歷史，或將checkpoint讀回當作live property pointer、停機、全部principal、pending已保全。
- W4 phase receipt reader 現從已驗證的20個scenario transport rows重建固定 W4_TERMINAL_* commitments 與 W4_TERMINAL_SET（21個終態artifact子集），比較實際receipt的missing/mismatched/unobserved/uninspected kinds。舊receipt沒有此子集或不符則明列hold；receiptBytesVerified僅證明bytes讀回，並不通過artifact gate。仍需真正獨立provider歷史重算、所有required artifact與完整phase authority。所有gatePassed/releaseAuthorized仍false，不啟用正式W5 owner endpoint。
- 本輪僅Node程式及mock/本機journal回歸，沒有實際執行舊來源批次、變更Drive、部署、停機或發grant。所有私人ID、receipt內容、token及未授權資料不入Git。

### 獨立 W4 queue/preview 歷史重建與 legacy index locator（候選；非現在要求操作）

新 `novelV6WorkspaceOwnerW4QueueHistoryInput` 為 paused MYSELF 固定synthetic RPC，只接受 UNIFIED_LITERAL_QUEUE / UNIFIED_LITERAL_PREVIEW、一次challenge與先前終態的exact stateSha256；從實際已封存fixture/bootstrap及原始acceptance/witness property取得hash吻合的私有state，原／recovery不匹配時不回傳其他state，不接受任意路徑、object ID或property key。原有terminal probe不改公開回傳形狀。RPC返回僅owner local private transport，禁止將私有state、ID或憑證寫進Git/聊天。前後部署/source/version、principal、bootstrap/cursor、state hash與challenge固定；沒有新OAuth、trigger、grant或寫入。

```sh
node tools/novel_sync_v6/workspace_owner_observer.cjs --reconstruct-w4-queue-history <approved-private-preactivation-scope> <new-private-output-dir> <existing-preactivation-journal> UNIFIED_LITERAL_PREVIEW --owner-confirms-private-w4-queue-history
node tools/novel_sync_v6/workspace_owner_observer.cjs --observe-w4-queue-history <private-output-dir>/input.json <new-private-result> <existing-preactivation-journal> --owner-confirms-read-only-w4-queue-history
```

- 第一條先重開實際已保存的preactivation journal、拒絕不明RPC；從已觀測terminal transport取得expected state hash，再固定MYSELF read-only RPC自動生成private input scope及transport receipt，無需作者手動收集歷史物件ID。沿原slot tokens及同writer本機互鎖。第二條可用前者已保存input獨立重建（如遇未知RPC／未完成interlock，須先沿既有安全程序排查，不能自動清鎖）。
- 獨立Drive REST僅讀state引用的queue/preview manifests及其實際選定row shard（至多8×2+5×2=26個object），不掃其他shard/資料。逐份核對provider ID、parent、version、owner-only祖先及ACL、novelV5Writer/novelV5Scope、完整raw SHA256，最後全部metadata/ancestry重讀。用現有GAS v6WorkspaceLiteralWitnessSummary真實邏輯重算8 queue/5 preview historical receipts與terminal observation hash。若queue/preview的state及observation commitments完全相同，一次provider traversal可對應兩者；不同則分開取證。固定W4_QUEUE_PROVIDER_JOURNAL、W4_PREVIEW_PROVIDER_JOURNAL證據承諾只代表此子集，仍待完整gate receipt重建/跨scenario及其他provider歷史、獨立phase authority。fullProviderHistoryVerified/gatePassed/releaseAuthorized均false。
- 以上是後續正式隔離候選使用路線；真實GAS/API、實際26個Drive objects、權限與耗時尚未核驗，本輪mock不可當雲端W4 PASS。

```sh
node tools/novel_sync_v6/workspace_owner_observer.cjs --locate-legacy-index-tasks <approved-private-locator-plan> <private-locator-journal-dir> <new-private-result> --owner-confirms-read-only-legacy-index-locator [1..8]
node tools/novel_sync_v6/workspace_owner_observer.cjs --reconcile-legacy-index-tasks <approved-private-locator-plan> <private-locator-journal-dir> <new-private-result> --owner-confirms-read-only-legacy-index-locator
node tools/novel_sync_v6/workspace_owner_observer.cjs --observe-legacy-batches <complete-private-locator-result> <private-preservation-journal-dir> <new-private-coverage> --owner-confirms-read-only-legacy-batches [1..8]
```

locator計畫為WORKSPACE_OWNER_LEGACY_INDEX_LOCATOR_PLAN_V1：schema=1、kind、ownerApproved=true、registry、anchor（同registry既有空observations legacy preservation scope）、seal。一次明確核准exact checkpoint census的唯讀metadata定位，沿既有 NOVEL_V6_LEGACY_DRIVE_READ_TOKEN_<driveSlot>。固定source ID，無名稱猜測、無原件bytes/revision內容讀取；metadata兩次、owner-only ancestry及ACL、單parent/version/mime；folder/shortcut/共享／失聯／漂移列hold。批次128 source IDs，單次1–8批，私人exclusive LOCATOR_*.json回執，完整批次續跑跳過、reconcile只讀；前後checkpoint精確bytes重讀。輸出固定read-only REVISION_INDEX scope，完整locator result可直接供既有preservation runner使用（拒絕partial/tamper），不用手動拆JSON或逐來源填ID。已完成但存在unlocated/lineage hold的計畫仍只有已定位子集，coverage明列缺失；不自動推斷RAW backup或retained revision witness，不聲稱修訂內容/完整歷史、live pointer、停機或release。中斷於尚未完成的locator batch可留下前面已完成批次，但未落盤的metadata讀取可能須再次執行；實際配額與全量耗時待測。未實際執行任何正式舊來源locator或部署，作者暫無操作。

### W4 history 與實際 predecessor receipt 同輪獨立比對（候選，未安裝）

```sh
node tools/novel_sync_v6/workspace_owner_observer.cjs --observe-phase-history <approved-private-phase-receipt-input> <new-private-output-dir> <existing-preactivation-journal> --owner-confirms-private-phase-history
```

沿原有 --observe-phase-receipts 的 input（{review,scope}）、已實際讀回的 preactivation journal、slot credentials、owner approval 與單 writer 本機持久 interlock。不需人工補 history object IDs，也不接受外部自稱 provider history 已驗證的摘要。整輪上限60分鐘；各固定RPC及最後 ordinary receipt reader 繼續120秒 fence。先核對實際配置的 index commitment；只有 exact matching 且存在的 index 才執行 W4 queue/preview 私人 input RPC、重讀原始歷史 manifest/selected shards、重算終態 observation。完全同state/observation的兩個scenario共享一次遍歷。最後透過既有 receipt reader 讀取實際 index 及指定 receipt bytes、metadata、ACL/ancestor，三個 index observations 的 raw/canonical commitments 與 challenge fence 均需一致；不主張跨物件原子。

私人輸出保存 HISTORY_INDEX_OPEN、HISTORY_INPUT_*、HISTORY_COMPONENT_*、PHASE_* 及 W4_PROVIDER_JOURNAL_CONTRACT，最終 receipt-review.json 綁定前置 review/operation 與全部紀錄。重算 W4_QUEUE_PROVIDER_JOURNAL / W4_PREVIEW_PROVIDER_JOURNAL，分開列 missingReceiptKinds、mismatchedReceiptKinds、unobservedKinds、uninspectedKinds、terminalSubsetMatches、providerJournalSubsetMatches。只有實際 receipt bytes 及 index 穩定且兩個 history commitments 一致時，才報 providerJournalReceiptSubsetMatches。這只是兩個scenario的子集；fullProviderHistoryVerified/independentGateInspectionVerified/phaseAuthorityVerified/gatePassed/releaseAuthorized仍false。原 --observe-phase-receipts 行為維持。若 RPC unknown/timeout、歷史重讀失敗或私人 journal 寫入中斷，停止、不重送、保留interlock；沒有新OAuth或W5 dispatch endpoint。不可將任何私有輸出提交Git。

### 大量 legacy 批次重啟及配額防護

既有 --observe-legacy-batches / --reconcile-legacy-batches 不改操作參數；先掃過全部已存在批次，再進入新批次。任何後段 incomplete/tampered journal 都必須先顯示阻塞，不能因前段有空缺便先開始讀原件；此前完成但 checkpoint/跨批次漂移或 component hold 仍需人工判定，不自動重送。已批准計畫採內部快照，開頭/結束 exact plan 內容、journal 起末實際bytes、期間inode/size/mtime/ctime/permissions/nlink fences，總 invocation 上限60分鐘；合併既有批次時一次整體 coverage 計算，而非逐一重算整個census。重跑無新批次時重用該次已驗證的coverage，仍重讀checkpoint與journal。每次新增批次仍保留自身的驗證與最後全部coverage重算。

源/祖先/ACL/修訂查詢遇到HTTP 401/403/429/5xx時停止 locator 或 preservation 批次，而非將服務錯誤固定成來源永久hold；既有私人紀錄不刪。普通來源失聯、identity/版本 drift 保持明確hold。coverage 額外區分 missingBinaryRawPairSourceIds、nativeHistoryRequiredSourceIds、unclassifiedRepresentationSourceIds；API-visible revision index 不會被當成已保存 native 內容或 RAW backup。仍需真實 raw/retained/native witness、完整歷史與live stop/drain/pointer。此次只有候選與mock，尚未執行實際雲端。

### W4 author 交易歷史及 Git provider 獨立驗證（候選，非現在要求操作）

```sh
node tools/novel_sync_v6/workspace_owner_observer.cjs --observe-phase-author-history <approved-private-phase-receipt-input> <new-private-output-dir> <existing-preactivation-journal> --owner-confirms-private-phase-author-history
```

沿 --observe-phase-history 既有配置、scope、前置 journal、單writer本機interlock、index開頭/結尾三次commitment、既有token slots及120秒RPC/60分鐘整輪界限。本命令額外驗證 author admission journal 及 Git provider。舊命令保持原 queue/preview 子集行為。新增固定 paused MYSELF RPC `novelV6WorkspaceOwnerW4AuthorHistoryInput` 僅接受 WHEEL_ADMISSION、一次challenge、先前實際terminal state SHA256；檢查同一bootstrap/cursor/principal/source、已結束的AUTHOR synthetic wheel、無lease、已核定setup及final Drive/Git身份。四個author terminal state現在包含固定synthetic binding/spec/initial/base/wheel及private journal context（同一state承諾）；要對新版source重新觀測terminal，不重寫原歷史交易。無任意file/property/path輸入、無新增OAuth、grant、trigger、production writes。

Node 從該exact state內實際author/queue manifest pointers開始，重用 private checkpoint REST reader；每個物件核對 SHA256、writer/scope metadata、version、parent、owner-only ACL/ancestry。Author固定16 shards，queue只取最終path所在的1 shard，連兩個manifest最多19 objects；所有物件最後再次metadata/ancestry讀回。沿GAS既有 `v6WorkspaceW4AuthorHistory` 與共用 `v6WorkspaceW4AuthorAdmissionObservation` 重算3 operations、12 PREPARED/PENDING/READBACK/PROMOTED phase receipts、3 admission snapshots、2 actor receipts、最終queue promotion/baseline及terminal observation hash；缺少歷史receipt不補造。固定 artifact `W4_AUTHOR_ADMISSION_JOURNAL`。

另從已重建交易鏈而非任意caller IDs，公開唯讀REST查固定 synthetic validation/novel-v6-workspace-w4a-* ref，前後確認相同final head，4個immutable commit IDs、3個single-parent及精確message/path transitions。對該固定fixture路徑逐層重算非遞迴Git tree SHA1（至多24個tree，保留所有sibling IDs、mode/type，拒絕額外變動），重算3個fixture blob SHA1與SHA256、核對mode/size/歷史內容/交易與actor順序；不下載其他小說blob、不讀main作歷史替代、不發任何Git寫入、無新增credential。固定 artifact `W4_AUTHOR_GIT_HISTORY`。Git證據屬獨立子集，不把GAS provider terminal摘要、API回應或private journal當完整 native archive/history。Receipt reader獨立比較上述兩個artifacts；`authorJournalReceiptSubsetMatches` / `authorGitReceiptSubsetMatches` 仍需當輪index/實際receipt bytes穩定且artifact完全相符。Git與Drive歷史讀取為非原子時間窗，native原件archive/Docs歷史、其他scenario、完整gate inspection/phase authority仍未完成；所有gatePassed/releaseAuthorized維持false。

候選CLI新命令已接上；本輪驗證使用真實SHA256 checkpoint與SHA1 Git blob/tree OIDs的synthetic REST fixtures，未實際執行雲端GAS/Drive/Git synthetic branch核驗。完整phase-author組合、歷史指標末端再讀、Docs/native archive獨立取證尚待整合。私人輸出一律留owner本機，不提交Git。失敗/不確定RPC沿既有interlock hold，不自動重送。作者暫無安裝操作。

### Author prewrite 與 native archive 實際物件獨立重算（候選）

既有 `--observe-phase-author-history` 操作參數不變，現在額外包含：
- 四個 author terminal exact state commitment 新增固定 private transfer binding，以及 native copy / native evidence / transfer 的實際 manifest pointers、binding heads；同一 paused MYSELF WHEEL_ADMISSION input RPC 只讀實際 hash-matched synthetic state。新版需重新取得 terminal commitments，不改舊交易與歷史。
- 已驗證 author checkpoint 推導三個operation共五份prewrite projections（DRIVE三份、GIT兩份），先驗證完整receipt計畫，再由獨立REST讀取實際immutable objects；直接私人transfer folder/My Drive root、owner-only ACL/ancestry、版本、writer/intent tags、長度、SHA256及固定fixture bytes。共用 createV6WorkspacePrivateVersions.verify 重算三份prewrite收據；結束再核對每個物件metadata/ancestry。固定 `W4_AUTHOR_PREWRITE_HISTORY` artifact；這是文字/RAW projections，不等同原生文件副本。
- 從已重建的三個交易推導兩個歷史原生來源版本，從實際三個私人journal manifest選取需要的shards（每個最多17個checkpoint objects），不掃描不相干來源。讀取兩份原生Docs copy的實際all-tabs結構、STRUCTURE/REVISION_INDEX、所有清冊列出的保留REVISION_DOCX bytes（每版本最多32筆）、當時NATIVE_DOCX transfer；每個bytes object均核對exact private folder、owner ACL/ancestry、version、writer/intent、SHA256；所有物件及journal結束metadata重讀。原生copy使用固定Docs GET、既有Drive讀取token，不擴OAuth，不讀新版source冒充舊版；共用完整候選GAS native witness reader重算 archived evidence SHA256、literal projection、source revision與patch commitments（與actor及G2D dispatch preflight核對）。固定 `W4_AUTHOR_NATIVE_ARCHIVE_HISTORY` artifact。僅能證明已保留的API-visible revision archive bytes，未聲稱完整provider歷史、未重新獨立執行原有DOCX CRC診斷、未驗證原始上傳附件。
- Receipt reader新增獨立 `authorPrewriteReceiptSubsetMatches` / `authorNativeArchiveReceiptSubsetMatches`。完成provider/receipt reads後重新執行一次固定WHEEL_ADMISSION exact-state input RPC（不同challenge/transport seal、時間fence），核對相同author/queue/native/evidence/transfer pointers及synthetic context、bootstrap/cursor/principal/source；若unknown response或漂移，保留interlock hold、不自動重送。四項author subset match皆需closing pointer reobserved及前置index/receipt bytes穩定；整體仍非跨provider原子快照或正式phase authority。
- 2026-12-16 `1785502d`：所有實際開啟的 queue/preview history input 在 phase receipt 後再次用固定 RPC exact-state 讀回；比較 scope、source proof、獨立 challenge 所形成的 seal、時間 fence。author closing 同時比較 source proof。所有 pointer closing 後第四次配置 index probe，raw/canonical digest、存在性與四個獨立challenge皆須一致；late drift 阻斷 subset claims，unknown 不重送。三項新增競態回歸位於 family-chain，CI 49744493432 offline success、family-chain in_progress，未取得實際新測試輸出前不稱通過。無新授權或原子性承諾。
- 原 family-chain 153240866694 完成狀態cancelled，已送出單job重試；新job 153242154033 觀測in_progress，未宣稱完成。實際 GitHub blob 6da5644bbc6fb226d4c0508a337a1c0ccc7c19f7 的 observePhaseReceiptWithHistory 由V8直接執行14項焦點控制流測試全過：author+queue成功關閉、兩類pointer/source/replay/unknown、final index drift/challenge replay/principal拒絕/unknown、非author模式；底層為stub、合成非密碼學commitments，非完整provider或family-chain。
- 測試為真實SHA256 checkpoint及原件bytes、SHA1 Git objects、含最小OOXML ZIP的synthetic REST fixtures，非已執行雲端。最新offline已通過；完整phase-author wrapper端到端測試（含closing RPC/index race）、最終活體Docs exact bytes/revision獨立讀回與三個author provider terminal observation完整重算仍待。不得跳過或代作者啟動。


### 2026-12-16：final author Docs 獨立讀回

現行 `--observe-phase-author-history` 額外重讀已核對的 synthetic source Doc：同一ID、Drive version、Docs revision（dispatch receipt）、固定完整私人三層layout與owner ACL，兩次 all-tabs Docs GET中間取一次 exact text/plain export，使用原有literal patch planner核對結構相容性與預期bytes。前後metadata/ancestry及完整Docs結構一致，完成後仍需原本pointer與index fence；`authorFinalDocsReobserved`與`authorFinalDocsSeal`只表達獨立讀回，無新artifact／gate authority。現有token與scope不擴大。10項mock已於49748388167 offline成功；新family-chain結果尚待讀回。上一完整CI 49745050666雙success。不得把這些測試當正式雲端驗收。


### 2026-12-16：三個 author provider 終態共同重算

既有 `--observe-phase-author-history` 在同一封閉author history及四組REST獨立讀回全部成功後，重新讀取固定synthetic Git branch HEAD，再重算 AUTHOR_HISTORY_CREATE/D2G/G2D 三個完整GAS provider terminal observation canonical bodies / SHA256；比對各自已驗證transport component及既有 `W4_TERMINAL_*` receipt seal。`authorProviderTerminalReceiptSubsetMatches` 只在receipt、pointer、index fences及三項receipt皆相符時成立；仍非跨provider原子快照，無完整gate/phase authority。不增加receipt種類、OAuth或寫入能力。49749292804 offline 115 W4 mocks（新增10）成功，family-chain尚待完成；實際雲端驗收仍held。


### 2026-12-16：phase-author closing principal與receipt fence

`--observe-phase-author-history` 在既有author/queue closing input pointers後，對每個宣告current principal，以原audited closing snapshot核對新challenge、部署source與trigger、script/user property及legacy control commitments，固定各credential slot；再讀全部indexed predecessor receipts的原始bytes及metadata/ACL/ancestry，兩次私人binding與前次讀回比對，最後原有第四index fence。新增 `authorClosingPrincipalsStable`、`authorClosingReceiptsStable` 與closing evidence seal；unknown RPC不重送，receipt drift使外層全部match claims held。非原子快照、非phase authority、不擴OAuth。10項整合案例已提交，offline成功，family-chain尚待完整讀回。

已直接核對 workflow 原設定 branch-wide concurrency + cancel-in-progress:true，交接提交會取消正在執行的完整CI。本輪改為false，維持同一branch group、10分鐘job限制、contents:read與全部既有測試；不改部署或正式服務。新排隊commit可能取代舊pending，但正在執行的run不主動取消。


### 2026-12-16：快速完整CAS／phase-author回歸

開發CI Offline新增 `node tools/novel_sync_v6/workspace_migration_cas.cjs --self-test-small`；由程式自建5檔隔離Git repo，以實際U1 planner生成report，重用完整testLocalMigrationCAS，含phase-author完整回歸，至少132 checks/84 async、0 production writes、精確rollback及原HEAD/worktree保持才成功。原full production-tree family-chain不替換，job timeout 20分鐘、concurrency cancel-in-progress:false，每10 checks輸出fixture checkpoint。新lane尚待實際CI，不能當作已驗收或要求作者提前安裝。


### 2026-12-16：快速phase-author通過與legacy原件定位續跑

CI 49755378572實際small real Git完整132/84 checks通過，含完整phase-author；不是full production-tree或live。`--locate-legacy-index-tasks` 原batch大小128維持，現逐筆寫 `LOCATOR_####_ROW_###.json`（exclusive/fsync），保留可審核prefix並以原 `LOCATOR_####.json` 完成batch；重啟只讀未完成source。已明確read-only provider stop輸出sealed負面結果（checkpointStable:false/batchPlan:null），不新增source hold，只有持久讀回後正常結束本次read-only latch；其他未知/竄改仍保持安全interlock。下次用新private output路徑及同一journal目錄，重新核對checkpoint再續跑。

新 `--locate-legacy-raw-witnesses PRIVATE_SCOPE_JSON PRIVATE_RESULT_JSON --owner-confirms-read-only-legacy-capture-witness`：scope kind `WORKSPACE_OWNER_LEGACY_CAPTURE_WITNESS_SCOPE_V1`，schema=1、ownerApproved=true、registry、anchor（空observations）、capturePlan（現有完整owner-approved RAW capture plan）、captureHead（實際immutable {id,sha256}），canonical seal。使用anchor.driveSlot原Drive唯讀token；從固定capture head驗證manifest+16 shards及舊checkpoint前後一致，產生 `WORKSPACE_OWNER_LEGACY_CAPTURE_WITNESS_REVIEW_V1`，可直接作既有 `--observe-legacy-batches` 輸入。不得手造capture head或把固定head當live pointer；未讀original/backup bytes，後續runner才做實際獨立readback，歷史/原生/retained證據及live gate保持held。所有scope/result均留私人目錄，不提交真實Drive ID/憑證。新增20項legacy案例待完整CI；13+8焦點mock通過。


2026-12-16 retained revision witness 自動定位（僅工程驗收、作者現在不安裝）：

```sh
node tools/novel_sync_v6/workspace_owner_observer.cjs --locate-legacy-retained-witnesses PRIVATE_CAPTURE_REVIEW_JSON PRIVATE_RETAINED_REVIEW_JSON --owner-confirms-read-only-legacy-retained-witness 0
```

使用上一個已密封且完整的私有capture witness review、同一anchor Drive唯讀token；ordinal從0開始，每批最多8個RAW來源，依plannedBatches分批，新exclusive private output每次不同。定位時獨立讀RAW backup bytes驗SHA256，MD5只用來篩選實際keepForever revision ID/MIME/size；核對前後checkpoint及metadata、ACL/ancestry。不下載原始revision內容、不變更retention、不新建grant。checkpointStable且batchPlan非null才供現有 `--observe-legacy-batches` 用各自私人journal獨立驗證歷史原件及備份完整bytes；候選本身非歷史保全。明確provider stop輸出negative receipt且無可用plan，重新執行同一ordinal；未知錯誤fail-closed。已完成ordinal結果保留，不具逐row retained resume；其他歷史版本及native歷史仍held。所有private scope/result/ID/credential留私人，不提交。


### 2026-12-16：retained 全來源逐筆續跑（取代手動逐ordinal常態操作）

```sh
node tools/novel_sync_v6/workspace_owner_observer.cjs --sweep-legacy-retained-witnesses PRIVATE_CAPTURE_REVIEW_JSON PRIVATE_ROW_JOURNAL_DIR PRIVATE_RESULT_JSON --owner-confirms-read-only-legacy-retained-sweep 8
```

使用同一完整已密封capture witness review、既有anchor Drive唯讀token及repo外owner-only目錄，limit 1–64/default8，輸出新exclusive私人結果；每來源成功候選或無匹配hold後立即落盤及fsync。下輪同一目錄自動核對連續prefix、task seal、source/backup、candidate rows，不重讀已完成來源。`--reconcile-legacy-retained-witnesses` 同參數但只讀本地收據與兩次checkpoint，不讀原始來源／備份。opening provider stop無現時census、mid/closing stop無usable plan、重查checkpoint後才續；未知、竄改、缺口fail-closed。完整、checkpointStable且有候選且<=32768才輸出可直接供既有 `--observe-legacy-batches` 使用的批次plan；零候選或超容量明確hold，尚未分段超容量plan。這是定位收據、不是歷史內容或live gate證明；所有ID/憑證/實體收據留私人。不要求作者目前執行或安裝。


### 2026-12-16：原生文件封存獨立讀回（工程驗收候選）

```sh
node tools/novel_sync_v6/workspace_owner_observer.cjs --observe-legacy-native-archive PRIVATE_NATIVE_ARCHIVE_SCOPE_JSON PRIVATE_RESULT_JSON --owner-confirms-read-only-legacy-native-archive
```

私有scope為schema=1、kind=WORKSPACE_OWNER_LEGACY_NATIVE_ARCHIVE_SCOPE_V1、ownerApproved=true、registry、anchor（空observations）、完整既有owner-approved native capturePlan、captureHead/copyHead/evidenceHead（真實固定immutable {id,sha256}）、ordinal（0起每頁8 census來源）、canonical seal。不得自行猜測head或物件ID；使用現有anchor Drive唯讀token，Docs副本只讀API需已具備適用授權。由固定實體manifest/shards及shared planner重建精確任務與archive chain，讀副本Docs結構、結構JSON、revision index JSON、已保存的rendered image與revision DOCX bytes，核對SHA256、版本、私人權限及祖先、前後checkpoint與journal。原始來源不讀取、URL不跟隨、無寫入、無新grant。結果只描述固定封存件及capture分類，不能代表live歷史、原始上傳bytes或gate；目前每頁輸出獨立私有收據，尚無全頁自動彙總及provider stop恢復，未知/配額錯誤fail-closed。此次測試使用合成DOCX archive，未獨立重跑ZIP CRC。作者目前不需安裝或操作，所有私有ID/憑證/收據不得提交。


### 2026-12-16：統一排程停用式預備及名冊接合（內部候選，作者不需操作）

`novelV6UnifiedRuntimeStageClock_(observer)` 使用現有完整author release grant及七道獨立gate、zero-writer/legacy stop-drain observer；只接受disabled unified config、未綁clock的sealed roster、兩套runtime無retained lease。持久`NOVEL_V6_UNIFIED_CLOCK_STAGE_V1` CREATE_RESERVED後才允許一次建立；讀回唯一實際clock後為CLOCK_OBSERVED。未知absent不重送，不收養無預備收據clock。`novelV6UnifiedRuntimeBindClock_(observer)`由同一精確stage綁定實際clock ID及新roster seal，獨立active roster及七gate重新驗證；回覆遺失可精確讀回，失敗仍disabled。兩者不啟用config、不給release authority、不是公開可呼叫部署流程；目前公開tick仍拒絕unified mode，待真正獨立observer transport與啟用接線，不能以人手填receipt或mock代替。沒有實際建立觸發器或修改正式名冊。本候選不要求作者先安裝。


### 2026-12-16：runtime observer bridge 與實際保全中斷續跑

`novelV6WorkspaceRuntimeObserverTransport_(approved)` 接收既有owner-approved closed principal roster及獨立唯讀token callback、其他principal探測、preservation及gate inspectors；不儲存token、不新增OAuth。W5/W6/release authority在已持有ScriptLock及既有budget內建立scope/claim-bound adapter；本project effective principal/trigger/properties直接讀回，其他principal仍須真正獨立來源；project REST使用固定project IDs及已有唯讀憑證。exact staged clock可推導相同principal清單的新roster seal；仍不開公開tick。Google trigger清冊為current project/current user，遠端scripts.run另有同standard Cloud project及API executable/OAuth要求，legacy zero deployment及fresh principal需實際解決；不能手造receipt或以local清冊充當全principal。參考 https://developers.google.com/apps-script/reference/script/script-app#getprojecttriggers 、 https://developers.google.com/apps-script/api/how-tos/execute 。

既有 `--observe-legacy-batches` / `--reconcile-legacy-batches` 參數不變。保全批次在同一owner-only journal可恢復exact STATE/OBJECT連續prefix，先重驗原scope/census/component seal，逐筆fsync；缺summary時重新check checkpoint並由已驗收據重建，已完成raw/index/revision不重讀。`reconcile`僅查收據及anchor、不重播。已確認GET provider stop輸出sealed `providerStopped=true`、`checkpointStable=false`、`coverage=null` 的私有結果，保留已完成prefix；可使用相同plan/dir與新exclusive result續跑。若receipt範圍不符、缺口、未知錯誤或真實component fail，保留並fail-closed，不重播。仍非live原始歷史驗收。作者不需先安裝或操作。


### 2026-12-16：原生歷史封存跨頁續跑（內部候選）

`--sweep-legacy-native-archive <ordinal-0-scope.json> <existing-private-page-dir> <new-private-result.json> --owner-confirms-read-only-legacy-native-sweep [1-8]`。使用原有批准 scope、固定三個 manifest HEAD、同一 Drive 唯讀 token；每次最多指定頁數，每頁最多八來源，完成頁寫入 owner-only PAGE_XXXXX.json 並 fsync。`--reconcile-legacy-native-archive` 使用相同參數但不重讀完成封存物，只重新檢查原 checkpoint、頁序、封存 ID、census、計數及持久收據。HTTP provider stop 保留已完成頁但不輸出 coverage；相同 scope/dir 新輸出路徑可繼續。未完成頁不保存為成功，未知錯誤保留 review latch；不自動清除崩潰後的 interlock。完整頁集只表示固定快照封存讀回，不證明原始歷史完整、live pointer、pause、部署或發布通過。作者不需先執行。


### 2026-12-16：受控舊 writer 退役候選（非現在要求作者操作）

`--prepare-legacy-retirement <existing-source-backup-scope> <new-private-proposal> --owner-confirms-read-only-legacy-source` 重用已核定的完整source backup與獨立project/drive讀回；產生固定的無服務呼叫HEAD候選，不寫任何舊project。只有停機排空、state/原件/可取得版本保全、已知trigger清理、zero versioned deployment以及作者核准全部成立時，才可另行明確更新HEAD；原始完整source可用於經授權的回退，不能自動resume。尚未實作遠端apply。其後 `--observe-legacy-retired-source <same-scope> <new-private-result> <proposal> --owner-confirms-read-only-legacy-source` 僅GET比對固定退役HEAD、部署/在途process及舊原始backup；不宣告各principal觸發器為空、不核准發布、不代替state/history保全。現行active gate verifier尚未接此候選，不要求作者先執行。


### 2026-12-16：已核定同一claim的讀取驗證重用

12/16 C4實際減少重複release probe：a103406881f559a75d5d974594b808c6988e3812 + cd12dc76ed45f2f61d9c5f3d1c759deeb2ae696b，沿用現有createV6WorkspaceOperationReleaseSession/selectionReleaseCurrent，不增加持久化或新gate。原本每tick已完整驗七gate/live，AUTHOR每個row初始讀取又重驗；同一已驗claim、held ScriptLock、精確grant/evidence/intent、原probe authority（含原token pin）仍current時，可借用從原probe開始計算的60秒initial read fence，不因新row延長；失效即退回獨立完整驗證，provider mutation仍強制session.verify七gate/live、原交易PENDING及CAS fence，standalone不借用。scope/撤權/receipt/token/claim變動皆hold。實際committed session+transition+release test在V8定向30/30（9新增，末項強化；strict canonical stub、非密碼學fixture digest，非live）；3檔JS語法通過。尚未量測真實吞吐，不能宣稱C4達標。上一輪native sweep CI49772304407 offline153335957989 success、family153335957123 in_progress；retirement 49773408318未取得完整結果；本輪source CI49774283915待。實際Google Drive connector針對三個已連接帳號查詢Novel/小說/Sync命名的未刪除 Apps Script MIME檔，均返回0且無next page；該connector非Apps Script管理API，不能據此宣稱沒有專案/沒有其他owner/沒有trigger，仍不把多帳號假設當已知阻塞。未接通正式tick或退休live驗證，無live停機/部署/權限/正式資料變動。


### 2026-12-16：統一clock已綁定後的config啟用接合（尚無公開入口）

12/16 C1/C8 接通既有disabled clock→bound roster→受控config activation：source 654788cf0520707267ba9623582855db34e37edf，runtime blob c5bf01f21c68e8cec4a7ba72bb6c5b7c0d4a8097，provider blob 6f780d16c37ef4880a1c4b61d7b5c08c2d1108b8。v6ActivateUnifiedRuntimeClock重用既有v6BindUnifiedRuntimeClock的獨立active roster/七gate驗證，須明確stage/roster seal、原paused config、同一clock、無兩種未排空lease；只更新enabled/scheduleApproved/revision（publicWritesEnabled仍false、舊writer publication未啟用），一次save後精確讀回，已啟用同版本可重新核驗而不再寫，撤權/失聯/漂移hold。內部GAS adapter尚未接公開tick/owner API，不會自行啟動。v6UnifiedActivationPausedConfig及stage principal scope derivation只接受原disabled config或exact +1 activated revision，修復啟用後原paused roster派生失效，拒絕後來改動或舊stage重播。實際commit源碼在V8使用原checkpoint_store.js的canonical及原transition/session/wheel，activation 40/40、observer 23/23、release 30/30、wheel 38/38（共131，新增14，其中activation12、observer2）；mock provider與測試digest，不是live。四份依賴原碼語法解析通過。前輪原生歷史封存CI49772304407已確認offline153335957989及family153335957123雙success；C4/retirement合併CI49774383065兩job進行中；新source CI49776073884 pending。未實際啟用config、改trigger、資料或權限、停舊writer/部署。
只在完整獨立observer已接且owner明確批准實際切換後，內部activate路徑才能使用；目前不要求作者手動修改enabled或執行中間版。已有stage、bound roster、已知舊writer保全及全部七gate是必要前置。

### 2026-12-16：固定退役源碼與共用GET漂移驗證

12/16 C1/C8 退役來源漂移驗證共用既有GET路徑：source 03d3f57194f6cf1853eb6ab68ee378df23cb66e1，provider blob 6db1a3e257e7203fb6a9d997eca2b3771360dd59，owner observer blob 3e0a2992a976f84a143d5969f36077e605680ad1。v6WorkspaceLegacyRetirementFiles成為唯一固定兩檔四handler無服務呼叫退役源碼，既有owner proposal及原備份前後讀回使用同一v6WorkspaceRetiredSourceComponent；以原REST完整project observation seal、同writer、120秒新鮮度、精確固定源碼hash、兩次process查詢及zero versioned deployments/entrypoints/nonterminal processes驗證，不信任任意stopped digest；內部GAS drift adapter只走已有核准GET、不呼叫已退役專案scripts.run、不加權限。不宣告trigger/principal/state preservation、gate或release，未接正式active verifier。實際commit源碼使用原checkpoint canonical的V8定向157/157（project26/activation40/observer23/release30/wheel38；9新增），兩修改檔語法解析通過，owner collect回傳原sealed project observation的shape已讀回核對；fixture provider與測試digest非live，owner完整整合CI待。原生archive CI49772304407雙success；C4/retirement CI49774383065 offline success、family-chain仍in_progress；activation CI49776310405尚未取得job結果。無實際停機/源碼替換/部署/權限/正式資料變更。
既有owner備份/退役候選操作維持；此批沒有新增需要使用者執行的步驟。正式授權仍須獨立保全與七道閘門。


### 2026-12-16：修復實際封裝guard誤判

12/16 真實CI回歸修復：49778028979兩job均failure，offline153355886498與family153355886832實際logs均為build.cjs的legacy runtime leaked。前輪03d3f571將固定退休源碼字串納入workspace_provider.js，觸發既有封裝regex誤判；不是實際舊runtime載入。修復0646f71c2e3b139e7348531e7917062098dff9cb（provider blob 226b8af491ff6f17eccbf812e85ca18609971b0a）只將固定四handler組成文字資料，不改build guard/manifest/權限/任何退休行為；實際V8重現舊誤判、新檔不觸發、生成兩檔逐位元組相等、真舊handler源碼仍被原guard拒絕、四個舊global均undefined。讀回commit後原canonical定向157/157（project26/activation40/observer23/release30/wheel38），完整CI仍需確認；不能宣告整體封裝成功。
