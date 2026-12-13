# V6 隔離建置候選｜未部署

## 第五十九批｜圖片及非文字精確核定入庫接線（現行隔離候選；未正式切換）

固定源碼 `ec7598296c14b1d27cdd64614cefd6d77a3fdd61`、建置 `c2382d8f3f57a3e9f8f4aab02b916dc764229de5`、45模組、1588550 UTF16 units、標準 Code.gs SHA256 `13422b102508e8a0331c30ae7725c2a83fbd09c1aa08e19a1d6886e685bae80a`。

| 分檔 | Git blob | UTF16 units |
|---|---|---:|
| Code1.gs | 13baabfffcf2ecc35d4b82eba8f6eebe0abf2020 | 456270 |
| Code2.gs | 8b4f68d6ef70d1570062bc09ac1a3c407923e1dc | 484862 |
| Code3.gs | 6d23386899ed83f26d15f93e52cd147b51ec2a59 | 647678 |

- 重用第58批獨立scope、原自動路由dispatcher、私人stage、claim、EXACT_REVIEW placement及CAS writer。在scope allow rule加入可選exactBinaryReviews清單，逐項精確鎖定source ID/version、目的path、representation、MIME、bytes、SHA256及四項內容/隱私/第三方權利/metadata已核定。支援既有路由/格式規則允許的RAW圖像、PDF、Office、ZIP與octet-stream，以及native DOCX companion；不拓寬路由原本允許的副檔名、ZIP opt-in或章節格式。已核定非文字工作由既有排程選取；實際stage bytes再次讀回與SHA256一致才給原有EXACT_REVIEW grant。不把圖片交給文字regex，也不把格式診斷視為內容、隱私、權利審查。
- 此次選擇非文字精確版本核定，而非整個資料夾內未來任意二進位內容自動公開。對話AI可依真實來源及作者授權維護同一私有scope檔新revision；新增或改版的非文字原件仍可按私人規則自動保全，公開入庫須先核定該版本/bytes。Google Docs原生匯出若重新匯出位元組改變，原核定即不適用；需核對實際stage，不猜測hash。明確deny、撤銷、來源改版、重複核定、錯路徑、不同bytes及原衝突安全規則均保留。未核定二進位不自行發grant；原文字政策不受影響。
- 原58批1809/1809重跑，新增14項包括合成PNG位元組與native DOCX測試資料經實際路由/dispatcher/live grant接線、原claim、撤銷、改版、錯hash、隱私及衝突批准；1823/1823。提交後三分檔讀回，兩修改模組逐字比對，SHA256及1823/1823重驗。兩個runtime模組及verifier變更，43個其他模組不變、45全保留、manifest相同、0模組刪除。V8直接執行verifier及離線依賴，未跑Node CLI或真實GAS。合成測試不是可渲染真實PNG/DOCX，未實際寫入GitHub小說資料或核定私人原件。
- 證據 acceptance_59_exact_binary_publication.json；指引 DEPLOY_PRIVATE_59.md。V3仍正式、V6 PARTIAL、未部署；無真實scope/trigger/Drive原件/Canon/OAuth變更，NT$0。剩餘：全核定範圍閱讀更新接線、實際資料及雲端端到端驗收、正式切換與回退；真實binary核定與輸出穩定性仍待驗。

## 第五十八批｜核定文字雙向寫入接線及獨立啟停（歷史隔離候選；未正式切換）

固定源碼 `d9894a58443b93dac7efdf0b52f1bfe810b9aea4`、建置 `aa2a87de73c392e8af6d0440b176bf9aa1fb20a9`、45模組、1578258 UTF16 units、標準 Code.gs SHA256 `7af31a42bb7effaad5ac761bb4ee2c83e4de4ac006de438e583f09ef629b4e7e`。

| 分檔 | Git blob | UTF16 units |
|---|---|---:|
| Code1.gs | bb87ac63f4c44c14e1afafc63636e0f361817050 | 446418 |
| Code2.gs | 7bedc4b9fb6727668675a7ba4717d65ab69b12a5 | 484422 |
| Code3.gs | 9bafc8790aea982ef88bf69ee1bab586da21b4ad | 647678 |

- 實查原private migration所有autoDrive規則固定publicPlacementRequested=false；既有Git CAS writer、scope/claim/stage/screening已存在，但核定公開scope與自動工作未接通。現重用原有獨立owner-only sealed `NOVEL_V6_PUBLIC_SCOPE.json`，只在隔離試運行經作者明確另行批准之後，依精確route、source ID/父層/名稱、範圍、目的地、MIME/representation、deny、權利與screening批准選出文字發布工作。這是排程意圖而非grant，寫入仍須既有最終live證據、原始位元組、衝突、expectedHeadOid與提交後讀回。scope revision/digest納入工作的fingerprint，撤銷/不匹配後退回私人保全；待寫工作在privateRead再查所選scope digest。圖片/二進位及NATIVE_DOCX companion仍私人保全，未假設文字regex可核定圖像權利。
- 修正根層直接文件在公開control/authority被誤拒的情況。獨立claim index已接受root child；現在只有明確file scope及經驗證root ID/直接父層才能通過，不偽造資料夾祖先。root物件本身、搬移或缺root證據拒絕。
- 新增作者明確執行的 `novelV6EnableScopedPublication58()`、`novelV6DisableScopedPublication58()`。啟用前要求原私人運行、單一自身trigger、無未處理lease、sealed scope頂層scopedRuntimeApproved=true、既有核定private autoDrive、不使用任意explicit public jobs、至少一個新鮮claim snapshot中合格文字工作及Git讀取成功。未檢驗token真正寫入權限，啟用函式不提交Git。啟用只切換該隔離V6的寫入配置，暫停與public mode不相容的私人REVERSE_MATCH診斷lane；停用恢復私人運行及該lane，保留原資料、trigger及V3。這不是正式切換或V3資料回退。58模式仍允許57私人新增route，控制本身不授予公開權限。
- 原57批1794/1794重跑；新增12項scope/工作/啟停整合、3項根層authority/live adapter測試；1809/1809全部通過。Git提交後三分檔重新讀回，四個變動runtime模組逐字對照，SHA256與1809/1809重驗。四個runtime模組及verifier變更，其他41個不變，45模組全保留，manifest相同，0模組刪除。V8直接執行verifier，未跑Node CLI或真實Apps Script。
- 證據 acceptance_58_scoped_publication.json；指引 DEPLOY_PRIVATE_58.md。未啟用任何真實scope、未設定token、未部署/執行GAS、未改正式V3/觸發器/Drive/Canon/OAuth/公開授權，額外NT$0。剩餘：核定圖片/二進位公開入庫、全核定範圍閱讀更新、實際雲端端到端驗收及正式切換/回退，現release gate仍不授權正式切換。

## 第五十七批｜新增核定作品的私人路由熱更新（歷史隔離候選；未正式切換）

固定源碼 `6439a04b9538278c3fe5c0becae607575e5b5e5a`、建置 `834dcbc4043746943f114eb7d1c7a22f8394bb7e`、45模組、1560125 UTF16 units、標準 Code.gs SHA256 `ad0035b68721212bb1b9bf8956cce997a3a69e9dba9f2ba8f3a2b307a4f560d1`。

| 分檔 | Git blob | UTF16 units |
|---|---|---:|
| Code1.gs | 88197821b95407aefc7f654254b064a5c304b060 | 444814 |
| Code2.gs | 1b6fe4206a5ccf61af9807d6cdafdf2a07a067a1 | 480099 |
| Code3.gs | 5877d0829a0398d8942c93e0ce7535180e7a4f91 | 635472 |

- 原57批施工前，active控制器只接受固定revision 2，原安装入口只接受空baseline、READY且無觸發器；因此既有私有路由無法按作者要求在後續新作品出現時持續擴充。現在重用現有INVENTORY lane、規則核心、自動Drive/native工作發現、原子active pointer和私人文件讀回。新增精確文件或資料夾路由採append-only，原路由/鏡像/其他政策保留，既有私人自動規則僅重新綁定路由revision。兩份新控制文件完整讀回才切換同一active pointer，原安裝receipt及舊版本保留。錯誤請求不清空舊路由或停止正常inventory。
- 對話AI經核定可在已安裝的owner-only active控制資料夾提供唯一 `NOVEL_V6_PRIVATE_ROUTE_UPDATE.json`；自動排程自行讀取、驗證、建立、續跑及套用。精確基準revision與兩digest、實際來源身分/父層/名稱/權限/祖先、目的路徑重疊及新舊來源祖先重疊均檢查。首次接受後固定同一carrier ID，後續改其內容；重複請求不建立副本，已承諾的新舊控制不刪除。每請求最多20條新增規則，64KiB carrier；若實際provider預算/祖先核驗不足，保留現行設定、正常清冊可繼續，不能視為新增成功。
- 僅供私人試運行及新作品歸屬準備；既有或新公開placement權限不由此授予，publicWritesEnabled=true不執行此更新。不提供撤銷/更名/搬移既有規則或公開範圍變更，尚需正式可維護授權接線。沒有真實GAS/Drive更新carrier執行，AI無法從connector直接讀Script Properties，套用狀態須於部署後透過health/實際新舊私有控制及同步成果核驗；不能僅憑兩份高revision文件存在判斷active已切換。
- 23項新增整合回歸包含真實既有dispatcher對新資料夾未來章節生成路徑、兩次連續更新、中斷恢復、舊設定保留、權限/祖先/碰撞/資料竄改及不授予公開。原56批1771/1771重跑；新1794/1794；提交後三分檔再次讀回、兩變動模組逐字比對、真SHA256和1794/1794重新通過。源碼只有install.gs、runtime.gs及verifier變動，43個其他runtime模組不變，0模組刪除、manifest相同。V8直接執行verifier，未跑Node CLI或真實GAS，重用原固定未變動生成模組。
- 證據 acceptance_57_private_route_refresh.json；私人隔離指引 DEPLOY_PRIVATE_57.md。V3仍正式、V6 PARTIAL、未部署；未修改Drive原件、正式trigger、小說Canon、OAuth或公開授權，額外NT$0。剩餘正式雙向授權/運行接線、全核定範圍閱讀更新、真實雲端驗收及切換。

## 第五十六批｜根目錄原生閱讀與現行私人控制防回流（歷史隔離候選；未正式切換）

固定源碼 `74329820b757990a24a8d24672fe5393629c97fd`、建置 `cb3c1e9aa3936be2e053c26827caa5fb6f37ac5f`、45模組、1536091 UTF16 units、標準 Code.gs SHA256 `fc242310e7fef1b8ff5a49e10b4cfa1817aba615e6a8ec20cdb58a403df2dae1`。

| 分檔 | Git blob | UTF16 units |
|---|---|---:|
| Code1.gs | 190252adc39d20bd5d9cf9f4d9dafbeadf93ae04 | 444814 |
| Code2.gs | 1055921a8d8c39b0859806f48b3f26c8a2e30d2c | 479536 |
| Code3.gs | a8f9c3c3bd8b05b852d5b25a8579c8ed06cecf76 | 612001 |

- 實際源碼確認原生閱讀的 continuing-owner adapter 把 My Drive 根 ID 同時用於來源物件及父目錄禁止清單，會拒絕即使已精確批准、位於根層的 Google Docs。修正分開來源及父層驗證，只允許已批准的根層文件；根本身、錯父、受管理資料夾及權限變更仍拒絕。未自動批准來源或啟用閱讀排程。
- 安裝完成後的有效 route/jobs 為新 ID，舊安裝 binding 保留。原共用排除函式只明列舊 binding 及 carrier；現追加經完整 active/pending receipt 驗證的新 route/jobs 與控制目錄 ID，避免控制物件被移動後進入同步清單；缺失或不一致收據 fail-closed。公開 placement adapter 重用相同排除函式，不變更公開授權。
- 修改3個既有 runtime 模組、42個不變、0模組刪除、manifest 完全一致。原固定55批1762/1762重新執行，新增9項針對缺陷的回歸，建置1771/1771；提交後三分檔讀回、變動模組與固定源碼逐字核對、SHA256及全部1771/1771再次通過。使用 V8 直接執行 verifier，未跑 Node CLI 或 GAS。證據 acceptance_56_root_reading_and_active_controls.json。
- 私人隔離部署指引 DEPLOY_PRIVATE_56.md。此版仍未部署、未啟用新閱讀/公開範圍或正式切換；未改 V3、正式 trigger、Drive、小說 Canon、OAuth，額外 NT$0。剩餘核心：正式雙向授權/控制更新、核定作品自動歸檔及閱讀啟用接線、實際雲端驗收與切換。不得把修正或測試數量當全庫完成。

## 第五十五批｜修復首次安裝阻塞、核心功能回歸（歷史隔離候選；未正式切換）

固定源碼 `8ea5e5959a85d153f5fd40869b09952bfcd8d3ce`，固定建置 `43f3a51a72bea6c0c358320e701607324832f369`；45模組、1532013 UTF16 units，標準 Code.gs SHA256 `803949b35d58277661f5e430f4e1a460f5094e3858ab60e5c0e653ab4e587448`。只修改 install.gs 首次安裝 property 白名單及8個測試，verify_isolated.cjs 納入既有核心寫入、衝突、公開範圍及管線測試。實際比對54→55源碼提交僅這兩檔變動，44其他 runtime 模組及manifest不變，0模組刪除。

| 分檔 | Git blob | UTF16 units |
|---|---|---:|
| Code1.gs | 1e7fc84e7765b3509f679d5b3850e42a941bdd01 | 444914 |
| Code2.gs | 7a83c5661275e0b6c08e29e9289a90bf700331d8 | 476800 |
| Code3.gs | e6f52ddc73cfdd47c5ec39be3f286a060382364f | 610559 |

實際確認第54批部署說明要求先設定 NOVEL_V6_GITHUB_TOKEN，首次安裝 fresh() 卻只允許 retry property，因而拒絕合法的新專案。修正僅允許 token 與 retry key；仍拒絕已有 runtime/config/journal 或未知 property 的專案，未移除任何既有狀態保護。擴充回歸舊候選1754/1754，修復後1762/1762，提交後三分檔重新讀回、真SHA256及完整擴充回歸1762/1762。新納入83項既有測試（Git writer 15、placement 5、衝突5、scope 27、publication 9、pipeline 22）；真正新增安裝測試8項。重用原固定建置未變動模組，精確替換已提交install源碼；V8執行同一 verifier及離線依賴，未執行Node CLI或真實GAS。未改正式V3、觸發器、Drive、Canon、OAuth、公開權限；無額外費用。私人隔離試運行請使用 DEPLOY_PRIVATE_55.md，現行仍PARTIAL，公開雙向及正式切換未完成。

## 第五十四批｜真實反向內容辨識接線（歷史隔離候選；未正式切換）

固定源碼 `bca7ec415ad8a4439f249353c687b6d1bdf9db30`；三分檔建置 `19a7663ecb9a4448e290729da262732860384c17`；45模組、1,531,105 UTF16 units；標準合併 Code.gs SHA256 `950d01b09d6415133b424928c03c46d8117cf5a7b1c6c184c4fd5bc091fd9f58`。1671/1671 離線／mock，含新增16項。42未變動模組 Git blob ID 核對、3變動模組逐字核對、提交後三分檔讀回與SHA256及完整回歸均通過。

| 分檔 | Git blob | UTF16 units |
|---|---|---:|
| Code1.gs | 66beec966639b116a2dbef39fead5d1d017daca1 | 444914 |
| Code2.gs | 0949cffa4a507ca4b8c62e4d8fcd9845d3b229e5 | 476800 |
| Code3.gs | cca93d6ceb1de670be2faff18edb301668a792c7 | 609651 |

第53批實際來源基線：main `3e527f0006d5cd2ac8a0fad18079d5320835d118`、一個重啟專案根目錄及正文子目錄，9份native Docs文字導出188289 bytes，9/9內容SHA1與固定Git tree相符，連接器前後metadata一致；未將這9份扣除157份舊反向待核。第54批新增 REVERSE_MATCH 自動排程lane，在現行私人啟動配置啟用：只掃已核驗專案的根層和01正文層native Docs；唯一owner-only目錄、實時版本與ACL核對、完整導出原文、Git blob與SHA256及逐byte比對；重名原件分開、跨專案／重複目標／新內容列review，來源或main變動重置證據，單件續跑，私人不可變checkpoint。由 `novelV6ReverseMatchStatus54()` 取得不含來源ID和原文的歷史進度。這是候選辨識，不是已安裝來源路由、自動Git回補或全部原生保全。

部署使用 DEPLOY_PRIVATE_54.md。舊52批文件與建置只作歷史回查。未實跑Apps Script、未改main、V3、正式觸發器、Canon、OAuth或公開權限。157舊反向來源台帳、22待映射實際目的地、全庫與瀏覽器驗收、正式雙向及切換仍未通過，總體 PARTIAL。第54批不假裝解除任何上述閘門。


## 第五十二批｜整合建置、實際文字樣本及隔離部署交付（歷史候選；正式切換未通過）

固定源碼 `ec457015699174a5d77d9d359d5e832d99373566`，建置 `67b5868393d052d840777023aff800c748dbcd5c`。45模組、1,515,620 UTF16 units；標準 Code.gs SHA256 `8850f70cd8b659998a1f917124ed4835d14ed8dbcf0b33616c9c98af471f5e5f`；1655/1655完整離線／mock（第49批1630+25）。全45模組Git blob差分、三個變動源碼逐字比對、三分檔生成及提交後實際讀回、雜湊和完整回歸均通過。未執行GAS或實際搬遷，未改main、V3、正式trigger、Canon、OAuth、公開權限；V6仍PARTIAL，NT$0。

| 分檔 | Git blob | UTF16 units（含標頭） |
|---|---|---:|
| Code1.gs | dc1f89b4605b6236737096caf1a6fdd870a00be1 | 444914 |
| Code2.gs | f1d9c8175c9fff20bee3a0eae33fe6d5e982bc91 | 461357 |
| Code3.gs | e529cdcd0a1c0adbaa9fd0238531e141161bf62a | 609609 |

- 第48批：固定歷史快照剩餘9份（145859 bytes）以私人raw區create-only獨立封存。固定Git path/blob/size、預留ID、碰撞拒絕、原始讀回、最終seal及版本核對；尚未實際建立任何副本。22待映射的新舊Git版本差分16不變／6更新／0移除，仍非Drive映射解決。
- 第49批：`novelV6StartPreparedPrivateMigration()` 串接私人安裝、固定歷史、原始封存、合成驗收重跑及私有排程；5分鐘、DRIVE/MIRROR各最多4件，保全安全餘量另加128MiB，實際quota未知。啟用不允許Git寫入，保留V3；中斷後可續跑，pause不會自動重新啟用。每次只處理有界階段，可能需多次執行owner入口。
- 第50批：精確原始UTF8→靜態閱讀投影→原文逐字回復；保留CR/LF、Unicode、標記文字，長篇依實體行分頁，超長單行／無效編碼／空白及控制字元明確待核。品質證據跟隨獨立byte audit與fresh index snapshot；非瀏覽器渲染、非持久閱讀版生成或全部非文字格式驗收。
- 第51批：`novelV6ReleaseCheckStep51()` 報告已授權範圍的mirror raw、route private stage及static text snapshot。GOAL/QUALITY release gates維持fail-closed。這是診斷入口，並未實作或授權正式V3→V6切換；`novelV6RuntimePause()` 僅停V6、保留資料及lease記錄。
- 實際Git文字樣本固定main `6350304975c047ce646db35215a3ec5d94eaf55d`，完整tree `a487be950f5635dcf672d5ab8df36efeeec54697`，TXT（2）、MD、JSON、CSV、TSV共6/6。每份重新計算Git blob SHA1、byte length、SHA256，再執行現行renderer與逐字驗證，最長254704 bytes、221988 units、2頁；合計387932 bytes。不輸出原文。見 acceptance_52_real_text_samples.json。真實Drive讀回、瀏覽器與全庫覆蓋未執行。
- 安裝及安全回退說明見 DEPLOY_PRIVATE_52.md。本版本定位為owner隔離試運行候選，而非正式替換V3的完成版。157歷史反向候選仍缺逐項來源（連線工具無正式state property）；22待映射未在真實Drive解決、完整native/共享保全及閱讀品質、真實雙向衝突、正式切換與回退驗收仍待完成。不能把1655項mock及6份Git樣本算作全庫成功。


## 第四十七批 B｜固定特殊格式、容量門檻接線及重新建置（歷史候選）

固定源碼 `c0c9805beb37b66c8a9fd3700637e6bf311cefa4`；生成建置 `d3b4bad9d0c805e364bf64620634f3c3fa18d2d2`。45模組、1474746 UTF16 units；標準Code.gs SHA256 `f4ac10949383be8cef065111de44caaa7fa2c7763d1eed1ccdc2ecfc9a66f909`；1600/1600完整離線／mock，另獨立V3差分16/16、容量診斷14/14（合計1630項執行成功，不與1600重複計）。本批三分檔提交後實際讀回、SHA256、三變動源碼逐字核對及全套回歸。42未變動模組前輪已按原固定source與本source之Git blob逐一相符驗證；以已驗證第46批建置重組，不重複拉取未變更原文。未改manifest、V3、正式trigger、Canon、OAuth、公開權限；V6仍PARTIAL/未部署/NT$0。

| 分檔 | Git blob | UTF16 units（含標頭） |
|---|---|---:|
| Code1.gs | b3f1b3db6ac9b460f30b5172e4f5af4d8e5283cd | 444914 |
| Code2.gs | 4f6ca5ebcac75488af76ddac2936ff4093062a77 | 454576 |
| Code3.gs | 30d97b45432fe29ccda1e40a44b939d81ee78b22 | 575516 |

- 81份V3已驗證held中，72份SVG／MJS／JS／PY／PS1／SHA256／JSONL／HTML採固定path+blob+size私有原始位元組規則，全部application/octet-stream，不執行／轉換，不向同副檔名或新版本自動擴大授權。仍遵守hidden、歷史、控制、排除等原護欄；1隱藏+4控制+3歷史+1根文件留待另行保全。固定tree候選5126、held222、489336991 bytes；0既有排除項獲授權；最新當輪main `8fa23578b769fc901e6d14a5647973c272b2dd42` 候選5131、held222、489571367 bytes。尚無實際V6副本。
- 容量預檢保留全庫25%/100MiB安全預留及held原始容量。僅當舊門檻CAPACITY_REVIEW時，讀取既有私有原始讀回journal、實際Drive完整分頁tagged檔案metadata；以相同version、SHA256、size、quotaBytesUsed、owner-only、父鏈及唯一物件計算已用容量抵扣；任何缺漏或過期不抵扣。取得最新quota並重核head及config。只計容量，不宣告路徑唯一性（tagged查詢可能看不到未標記的撞名檔）、全庫讀回或授權；實際quota及其他保全容量未知、未實跑GAS，仍須保留實際雲端驗收。新增24個容量證據測試、13個exact raw測試皆通過。
- 第47A的22待映射在固定20:20索引中逐路徑保留。本輪用實際Drive同名查詢22/22：15有同名、7沒有同名；已返回174筆同名結果，0個非native同名且大小等於固定Git blob的候選。僅為同名metadata檢查，非遞迴全文掃描、非缺件或刪除判定，索引及V3原件不變。157反向待核尚未取得逐項來源；依部署候選V3原碼實際定位既有delta/NOVEL_BIDIRECTIONAL_V1目錄（唯一、未共享），子項查詢只返回兩個資料夾，指定state.json及全Drive同名查詢均0結果；現有connector無法由Apps Script property讀取正式state ID。不可把舊部署候選原碼當成現行線上版本、亦不可推論state不存在或157已結案；discovery_complete=false。後續優先真實私人反向台帳、精確目的地、回補和保全，而非再新增無關功能。
- 下一施工：實際owner-only V6批次配置／啟動驗收入口、額外保全容量及9個特殊位置；22/157真實差分與驗收、全庫閱讀硬閘門、切換回退。不把離線測試算正式部署。作者最後部署，目前不需操作。


## 第四十七批 A｜全量差異分類及剩餘容量診斷（開發支線；第46批建置仍有效）

- 固定開發提交 `62213b2ab721d1fbf9a9611fa870905d677989a1`，新增 `predeploy_scope_capacity.cjs` 及 `isolated_build/acceptance_47_scope_capacity.json`。直接重新下載實際V3索引及私人第46批配置，使用第46批原解析器重算固定Git tree；不輸出私人來源ID、私人配置內容、反向候選路徑。固定 index 仍為2026-12-12 20:20:05.446台灣、885676cce2d880dbe4858975bedebf879fadcbf6、5381筆、5146 verified/22 pending/213 excluded。當輪實際main為26163c3d372bf4e836c93cab3dd10657686b0730，比固定index只有一筆Git blob變動，非全庫原件新鮮讀回。
- 逐路徑列出294份held（213既有排除、81 V3已驗證），合計11439673 bytes。81份中73份格式待核（38 mjs、17 svg、8 py、4 ps1、2 sha256、各1 js/jsonl/html/gitattributes），其餘4控制／衍生路徑、3歷史版本、1根文件。22份待映射逐條列出path/blob/bytes/是否在鏡像候選範圍；反向157仍未處理，索引計數3 active route、88 recovery evidence、66 unclassified；discovery_complete=false。分類是待核保全，尚未授權鏡像、改變排除或證明檔案遺失。
- 新剩餘容量診斷要求目前blob/bytes/位置/私人權限/原始讀回以及獨立fresh verifier，重複路徑或同一物件ID不可抵扣，保留25%或100MiB安全底線並單列額外保全預算。實際5054候選、488053731 bytes，V6 verified/copy仍為0，剩餘488053731 bytes、reserve122013433，額外保全與實際quota未知。僅診斷，不接入或降低正式runtime gate。
- 新14/14測試及既有獨立V3差分16/16通過（V8執行；新增程式從Git讀回再跑14/14相符，未實跑Node CLI）。完整候選建置及1563/1563離線測試仍沿用第46批，不混計。未改main、V3、正式trigger、Canon、OAuth或權限；V6仍PARTIAL、未部署、NT$0。
- 接續施工：安全納入已分類73份特殊格式及其歷史／控制保全策略，將真實新鮮鏡像證據接入剩餘容量門檻與額外保全預算，然後生成新建置、全回歸；處理22/157待核及兩硬閘門。作者最後部署，本階段不需操作。


## 第四十六批｜實際私人配置恢復、部署入口整合及容量門檻鏡像範圍（現行）

固定源碼 `607a5f187d817a31b8ae1ed99f1bd3087ca3af09`；生成及讀回回歸證據 `d23cee79752fd34c7198d0f7319d436f3ff2ee57`；45模組、1450642 UTF16 units；標準Code.gs SHA256 `c23d4d1986dfb88c865aed280af35a7bf6eaa28fa3f810946e493ff780c10a08`；1563/1563 offline/mock（1547+16），另獨立差分16/16本輪重新執行。提交三分檔實際讀回、變動源模組逐字對照及SHA256/全套回歸；manifest不變。V3正式、V6 PARTIAL、額外NT$0。

| 分檔 | Git blob | UTF16 units（含標頭） |
|---|---|---:|
| Code1.gs | 98b374753098e502abdc595dbf9aa30561f32ea2 | 444506 |
| Code2.gs | a0c24f8b9afe644ee071d4e57fd483ce912fbd72 | 453749 |
| Code3.gs | 5265fdee1ee67d9d0de0698690eada0d77ce937b | 552647 |

- 重新查核My Drive根的三份家庭非正史暫存原生Docs：精確名稱、單一父、owner-only、mtime與完整TXT匯出前後meta一致；重新匯出共72928 bytes，三Git blob SHA1實算與容器原始下載一致。固定main 885676cce2d880dbe4858975bedebf879fadcbf6 的完整tree內0個整blob吻合，其中1份有既存同名歷史版本但不同blob。重建第42批私人來源草案，採保留獨立原件版本，3 exact routes、3 autoDrive與3 autoNative；歸家庭總檔/03_互動文案/Drive來源保全_非正史，不覆寫現行設定。無實際native新保全/公開commit/正式合併。
- 實際建立維護區私人子目錄「V6_私人配置供應_專用區」並上傳純文字JSON carrier `NOVEL_V6_PRIVATE_REVIEW_46.txt`（5781 bytes，SHA256 fa9d861e5c252cb1461226ba8256f01230949642791937f1ae78268a994c6c5c）。owner-only、單一父、目錄singleton及實際raw讀回SHA核對；私有ID/來源名稱與內容不進repo。carrier內ownerApproved=false，非已安裝授權。
- 新 novelV6InstallPreparedPrivateMigration() 將既有初始化/固定歷史導入、novelV6LoadReviewedPrivateInput()自動精確定位及固定carrier讀取、原子雙控制安裝串接為同一可續跑owner入口。三層私有祖先+singleton、raw digest/bytes、版本/位置/權限二次核對，明確owner呼叫後才允許轉為ownerApproved=true私有property。安裝前重新驗carrier及實際Docs內容，含carrier的有效控制僅排除該專用子目錄，不排除整個維護區。未實際執行GAS；單值私有property上限8500 bytes，實際carrier5781 bytes。
- 固定完整Git tree 5348小說blobs，以23已存在頂層目錄的明確格式scope預覽，初步5121候選/227待核。與真實V3 index獨立交叉檢查發現67既有排除項竟符合原先scope resolver，新增精確排除及明確衍生模式；修正過寬目錄排除以保留5份原典TXT。最終5054候選、488053731 bytes（5034 V3 verified + 20 V3 pending）；294待核（213既有衍生/歷史排除 + 81既有verified特殊格式/歷史/工具/根README等）。0個既有排除項進入候選；未刪任何原件，不把81項算作缺件或自動永久排除。未知新專案/新格式仍待核。真實carrier與tree在最終候選執行mock三物件安裝，生成23個autoMirror scope、3 routes/3 autoDrive/3 autoNative，jobs JSON12532 bytes，僅私有授權，未實際搬遷。
- novelV6PreviewReviewedMirror()與fresh MIRROR runtime preflight：核固定review tree及初步統計、当前main完整tree、實際Drive.About storageQuota，僅CAPACITY_BASELINE_SUFFICIENT進入工作；鎖內核jobs digest/精確policy、禁止額外explicit MIRROR jobs、固定head在來源、grant及建資料夾時重核。既有1–4工作批次仍由已驗證工作索引/逐物件交易管理。固定全小說raw bytes499493404，reserve124873351，planned624366755，0超20MiB；connector尚無實際quota，CAPACITY_UNKNOWN、0實際V6 mirror copy。此門檻按完整原始容量反覆保守檢查，後續須加入已驗證剩餘bytes與額外保全容量，避免新庫接近完成時不必要停住；不因此取消安全限制。
- 最新真實V3索引 generated 2026-12-12 20:20:05.446台灣，source 885676cce2d880dbe4858975bedebf879fadcbf6，tree a2070feb3f866e46372335f3f1342cf8382a1c26；5381/5381路徑及SHA吻合，0缺/舊/額外；V3記載5146 verified、22 pending、213 excluded；小說5115/20/213；反向157待核、discovery_complete=false。不是原件逐件重驗；13 alias組仍在V3索引。本批重新跑獨立差分16/16，未執行全庫遞迴Drive掃描。
- 下一施工：補全81 held verified與22待映射/157反向待核的可追溯分類，擴充安全格式/歷史保全與容量剩餘核算；接上候選實際批次初始化及真實驗收/切換回退；全庫閱讀及兩硬閘門未完成。未改V3、正式trigger、Canon、OAuth、公開權限，作者最後部署，目前不需操作。


## 第四十五批｜私人精確來源控制安裝及雙控制原子切換（歷史）

固定源碼 `2d0d5487bcfecb2fb3b8ad4e8a8f68638177a166`；生成及讀回回歸證據 `8be6da52b0ac4e46e6202a1bbdfa5ab87d209973`；45模組、1427643 UTF16 units；標準Code.gs SHA256 `ad96c35a8e4f75adfc31685cfaa60314805c88d643839a8615ce8a9805bf4348`；1547/1547 offline/mock（1531+16）。三生成分檔逐字核對變動源模組、SHA256重驗與全回歸；manifest不變。V3正式、V6 PARTIAL、額外NT$0。

| 分檔 | Git blob | UTF16 units（含標頭） |
|---|---|---:|
| Code1.gs | 14d12dae6b848daf7e286395db964cee2df262fd | 444506 |
| Code2.gs | 6543147d037452002f096310cd7929c6c342455f | 452059 |
| Code3.gs | 321fc9e0895cebfba77677ecfec481c9b06ae371 | 531338 |

- 新 `novelV6InstallReviewedPrivateControls()`，僅允許READY封印、disabled無runtime health/trigger、固定歷史完整收據的全新候選，使用私有 `NOVEL_V6_PRIVATE_REVIEW_INPUT` JSON（第42批review input schema及ownerApproved=true；空初始routes/jobs；1–20份已審私人My Drive根Docs；仍受Script Properties單值容量限制）。不猜來源ID。重新核對單一父、owner-only、來源名稱、未修改mtime、provider metadata/version、重新匯出TXT原始bytes及Git blob SHA1。編譯與第42批草案同規則：精確file路由、unselected非正史保全、NATIVE_TEXT/NATIVE_DOCX與native evidence自動工作；無公開scope、無公開placement、無Canon升格。
- 分配新私有子目錄及兩份JSON的三個預留ID；持久pending pin/游標、create-only、實際位置/權限/標記/bytes讀回。中斷後重跑固定ID、不覆寫原初控制。兩個控制檔均驗證、來源再次核對後，以單一Script Property `NOVEL_V6_PRIVATE_CONTROL_ACTIVE` 同時提交route/jobs指標與route seal；原初始化properties、scope及bootstrap/native/reading pins保持原狀。runtime及route reader只在完整收據及雙指標相符時使用新控制；固定digest、父位置、讀回期間pointer不變。pending無active時阻擋路由、工作讀取、runtime tick與安裝schedule，不自動回退到空白配置。完成後仍disabled。
- 新16項offline/mock覆蓋單一指標提交、lost-response重跑、來源變更、輸入改pin、檔案變造、權限選擇、舊初始化不變、混合seal、父目錄與中斷fail-closed。第42批實際私人review input附件本輪在可用conversation/library檔案未找到，保留前批紀錄，不推測ID、不重建三份實際草案、不安裝任何實際控制。新增程式是未部署候選；未真實GAS執行、無V3/正式trigger/Canon/公開權限改變。
- 下一施工：恢復/重新查核第42批私人review input（或以原始證據安全重建），建立不需逐份手填的私人配置供應/部署整合；加入正式private mirror scope的已審範圍與全庫分批重建配置、容量門檻及驗收。第44批容量仍CAPACITY_UNKNOWN；21待映射、157反向待核為第43批固定值，未重新掃描。全庫及兩GOAL/QUALITY gates仍未完成；作者最終部署，目前不需操作。


## 第四十四批｜固定私人快照自動定位、可續跑安裝入口與容量預檢（歷史）

源碼 `a485023ad0f45aa6ced69c197150ead8362a51ad`；隔離分檔及讀回回歸證據 `80553bdfd62f467d7ac4be852c0b4091d82f5e4d`；45模組、1405998 UTF16 units；標準Code.gs SHA256 `b2e973451e1e438285e5190342056ac9829ada83c94c1027bf6a398cfbc29edc`。1531/1531 offline/mock（1515+16），實際Git生成檔讀回後重新執行完整回歸。前批獨立差分16及私人草案12未重跑。manifest不變。V3正式、V6 PARTIAL、額外NT$0。

| 分檔 | Git blob | UTF16 units（含標頭） |
|---|---|---:|
| Code1.gs | 5f6404e74e6d27372c43e9b91004b5d465d7e708 | 444265 |
| Code2.gs | 9736c83816f834a5421b093a86da28a3bd91cec8 | 451699 |
| Code3.gs | 50d1e9c344be4943ead924b388aa96ed63281239 | 510294 |

- `novelV6InstallFreshMigration()` 是可續跑owner入口，按持久狀態依序分派既有隔離初始化、固定快照定位、綁定、完整歷史導入；每次有限階段，未新增trigger或啟用runtime。快照由My Drive根開始逐層精確匹配已知三層目錄，最末目錄唯一檔案；拒絕重名、分頁不完整、共享/非owner、多父/錯父、錯checksum/bytes、版本變動及已存在不同input。私人ID僅寫私有Script Properties，不輸出。綁定鎖內再次實際定位且必須匹配既存input；歷史導入核對固定pin及已封印的安裝狀態。保留手動舊入口。owner尚未執行新GAS，沒有已安裝binding。
- 使用實際Drive connector逐層list+metadata重新確認三層私人目錄與JSON，四個位置名稱唯一、專用區僅一檔案、owner-only、checksum及容量一致；connector未提供GAS provider version，因此不能取代未來GAS二次版本檢查。快照仍為第43批固定b2d706e9d40eab6794f994cfedf9a0b4be7b7a85的歷史資料，未宣稱是現在main。
- 新 `novelV6FreshCapacityPreview()`：讀取GitHub main固定head及完整recursive tree、Drive About storageQuota，再重核head；缺quota、截斷、重複路徑及不合法數值保守處理。容量基線按所有小說/ blobs計算（包括待審/排除，並非授權範圍），另預留25%或至少100MiB，不含未來增長、其他原生保全或版本衍生。實際第43批固定tree：5348小說blobs、499483478 bytes（約476.34MiB）、最大12120030 bytes、0超20MiB，reserve124870870、planned624354348 bytes（約595.43MiB）。本次connector不能取得About storageQuota，實際freeBytes未知，CAPACITY_UNKNOWN；未因估算自動放行/購買空間。GAS容量預覽仍需適當GitHub讀取token，尚未雲端執行。
- 新入口不修改V3及既有正式資料，不安裝公開寫入、控制scope、來源路由、token、trigger或3份第42批私人草案。尚未完成批量鏡像重建、反向待核、全量差分、兩GOAL/QUALITY gates與正式切換。下一施工：設計與實作已封印READY後的create-only私人控制安裝及原子指標更新（不破壞初始化pin），再接入容量預檢與分批重建授權/執行，保留歷史版本與回退。實際配額未確認前不搬全庫。


## 第四十三批｜全新私人鏡像獨立重建、固定舊索引及一次原子導入（歷史）

固定源碼 `629df5d550b14421d4f34f3130f1856ad1a08929`；隔離生成及最終回歸證據 `ab62945df86249904a5ed62892900da7b8071a69`。45模組、1389528 UTF16 units；標準 Code.gs SHA256 `4655d7c143fdd0896e1cf5dc0bd65a7768ff7b741a858aa1b9606bca42e07b53`。1515/1515 offline/mock（新增5 placement journal、7 fresh binding、3 live guard），獨立固定差分16/16重新執行。三生成檔已逐檔讀回blob、長度、三變動源模組逐字核對；manifest不變。V3正式、V6 PARTIAL、額外NT$0。

| 分檔 | Git blob | UTF16 units（含標頭） |
|---|---|---:|
| Code1.gs | 2d2260d472f1eb5a32cf5a5b1b763cb04e45b018 | 444265 |
| Code2.gs | 21fee92b4c7f5f438e88058a5fc26eb05c22c3c8 | 451699 |
| Code3.gs | 407dfcc7208376f0266cde6d62f7b1fa7cf5f184 | 493824 |
| appsscript.json | f610f8cb83d35d0b07f314d02e3019483925532b | 不變 |

### 真實固定資料與可恢復來源

- 實際重新讀取V3當前索引，快照時間2026-12-12 18:00:07.509台灣，source_commit `b2d706e9d40eab6794f994cfedf9a0b4be7b7a85`、完整Git recursive tree `f08c66d2a604e4c24219e6d8313d362a6ae68b28`，5850含tree、5381 blobs，未截斷。實際5381/5381路徑及SHA完全吻合（0缺索引/過時SHA/額外）。V3記載5147 verified、21待映射、213排除；小說/5116/19/213；反向1492 records、157待核，discovery_complete=false，run CHECKPOINTED。這不是本批5147份原件逐件重驗。舊13組alias仍在索引，26路徑；第41批13份手動修復證據保留，本輪沒有重新下載那些原件。
- 固定舊索引1,903,132 bytes、SHA256 `42b59578db8b648dd06cb2e3db8e92f507f2961f58c909b23867e1c92ef0b5fa`。真實Drive create-only副本於同步維護區專用私人子目錄「V6_固定舊索引保全_專用私人區」；檔名 `NOVEL_V6_LEGACY_SNAPSHOT_b2d706e_42b59578db8b648d.json`。只移動本批新副本進專用子目錄，不動V3原索引；owner-only、單一父、SHA256/容量、原始下載逐byte及唯一子項均核對。專用區避免把整個維護資料夾當排除範圍。真實私人ID不進公開repo；部署配置可依專用資料夾唯一名稱及固定digest尋找，仍須重核，不用改寫活躍V3索引。
- 實際5381筆原始索引作fixture，最終候選引擎、真SHA256及mock journal/storage運行：5116歷史映射保全、265不建立活躍歷史指標（其完整原始資料仍在固定快照）、0舊ID活躍位置指標；最初prototype 43次128批，最終改為1次原子收據，重開journal驗證、舊模式回退拒絕、重跑0新增journal物件。非實際全庫雲端搬遷。完整證據 acceptance_43_fresh_migration.json。

### 跨根遷移候選

- 選擇保留V3原布局，V6新隔離鏡像以現行授權Git內容create-only重建；原生/歷史/Drive-only仍由各自保全流程處理。不同根的舊Drive ID僅作固定歷史來源證據，永不直接採納為新鏡像目的地。原同鏡像歷史模式及alias採納留存，絕不無條件忽略現役目標的缺失警告。
- 新 `novelV6BindFreshLegacySnapshot()`，私有script property `NOVEL_V6_FRESH_LEGACY_INPUT`（mode=FRESH_MIRROR_REBUILD、ownerApproved、fileId、folderId、digest、bytes、sourceCommit、total）。僅在全新installer READY、三階段pin、無trigger/health、owner-only標記祖先、空目標、空密封placement journal及精確固定原始快照下建立immutable target-bound authorization及讀回binding。sourceCommit、total及digest精確核對；異版、既有鏡像、跨root、已有其他journal資料、改綁及無批准均拒絕。尚未執行真實GAS或安裝此property。
- 既有LEGACY lane按模式導入；fresh模式保留全原始快照作detached history，只提交一個全量驗證原子receipt，不生成外部ID活躍位置指標；後續讀取receipt及provider metadata/sha256Checksum、owner-only、父位置、穩定version，免重下載完整JSON。實際鏡像grant每次仍重驗該快照及既有授權，快照缺失/異版/擴權/移位不放行；新鏡像一旦產生的觀察及意圖仍按原缺失/衝突保護。未降低G2D實際內容及目標位置讀回硬閘門。
- 仍需實作一次部署的私有配置安裝/持久授權整合、明確來源路由與鏡像範圍核定，確認新鏡像空間/配額並編排真實全量create-only重建與保全；不因snapshot或程式完成就宣布已遷移。需處理21待映射、157待核及未掃描來源，完成批量差分、閱讀品質、其餘真實隔離驗收與切換/回退。作者最後部署，現在不需操作。未修改V3程式/正式trigger/Canon/OAuth/公開權限。


## 第四十二批｜舊映射雙路徑安全採納、停用與私人控制草案（歷史）

固定源碼 d2c322622b70589c3426a45f1aeb64394e841303；隔離生成及回歸證據 6b80f7636cae9c56a01e90d61459739dc52a5674。45模組、1371987 UTF16 units，標準 Code.gs SHA256 e0a84ff509e301848eda2fa153bf2547cfd8cb1c03ad4e0b33634a2b46c41bd7。三生成檔含標頭 434262/451699/486286 units；manifest不變。1500/1500 offline/mock；其中新增完整 placement 74、placement journal 43（含新增alias相關9項，其餘原有但本次納入完整回歸），pause 9。另獨立私人配置草案12/12；第41批獨立差分16/16未重跑。V3正式、V6 PARTIAL、額外NT$0。

| 分檔 | Git blob |
|---|---|
| Code1.gs | 44cc4506000f8b79c14f5e0bc06a3830f88eefba |
| Code2.gs | 53cf9c4d7a64973b381856e52127c6cd794718df |
| Code3.gs | 3b127c0f17dcb809ab7e55822a3f7fe2067c71fe |
| appsscript.json | f610f8cb83d35d0b07f314d02e3019483925532b |

- 新 `legacyAdoptions` 私人jobs table精確grant（approved/path/blob/oldId/newId/oldObservedPath/oldGitPath）。已知歷史提示與目標實體ID不同時，只有同一已核定私人鏡像內的old/new路徑、兩端現行Git blob、實際raw bytes/SHA256/Git SHA1/容量、唯一父位置、owner-only及grant/歷史提示持續一致才採納；old仍存在，新ID不得重複或串接alias。留存獨立不可變收據及舊ID，與現行路徑映射原子同批讀回；不寫入、移動、刪除、覆寫原檔，不擴公開權限。不是跨任意根目錄ID採納。第41批已修復13份在V3舊布局；現行V6新隔離鏡像若不包含該祖先，仍需明確遷移/綁定，不能宣告已自動採納。現行舊ID映射未改。
- 新 `novelV6RuntimePause()`：單一script lock、驗證本script writer及isolated config，記私人config fingerprint與revision、先disabled/publicWritesEnabled=false/scheduleApproved=false再核驗；活躍lease保留且回PAUSED_DRAINING，重跑待正常結束才刪本project的novelV6RuntimeTick trigger；過期lease保留作中斷審查，不清journal/錯誤或其他handler，不改V3。runtime選擇lease時再次檢查當前cfg、排程安裝鎖內再核配置，避免舊cfg在pause後開新工作。這是停寫和退回仍運行的V3的準備，不是資料回滾；已開始外部I/O不能強行取消，必須等待/核對未完成收據，正式rollback還需部署前原始碼備份與實際操作核對。
- 新 `predeploy_controls.cjs`：讀取已核對私人原生Docs的exact source metadata、root/owner-only、來源匯出blob與明確非正史歸屬，生成穩定file routes、NATIVE_TEXT/NATIVE_DOCX私人transfer及native保存/圖片/可取得修訂版策略；拒共享、非root、歸屬未核、重複路徑與既有規則、舊grant未repin。僅PRIVATE_DRAFT_NOT_INSTALLED，publicPlacementRequested=false，不改scope或Canon。可用 `node tools/novel_sync_v6/predeploy_controls.cjs --self-test` 或傳入私人review input及新輸出檔；不得把含私人IDs的控制草案放GitHub。實際3份來源metadata與41批全文匯出時時間一致、單一My Drive root、owner-only，歷史/獨立非Canon，合計72928已匯出bytes；實際V8編譯3條route/3 native/3 transfer候選，12項離線測試。原生version須正式GAS重新讀，尚未安裝/寫入控制/複製原生文件。私人review input存本次對話附件，不寫公開repo。
- 真實核查：V3索引mtime仍2026-12-12 16:20:07.694台灣，無新索引；先前13份修復副本仍13/13非共享、完整直接清冊（本輪未重下載原文）。固定 main 0f68d3c35e2dc07a4f6292b63737b7047f373d77，比V3索引commit 3622d34c7c2401f19c95ac5de57e14eba4aaa729領先3 commits、5新增7修改，含並行小說工作與同步交接，前輪5375路徑不能冒稱此刻main全庫已同步。
- 源碼與生成檔逐字比對、前批hash固定比對、SHA256標準向量，完整回歸及分檔讀回已通過；沒有執行真實GAS、改V3、寫Canon、擴權、增加費用。證據 acceptance_42_alias_pause_controls.json。
- 下一批須解決**實際舊V3布局與V6隔離/正式鏡像切換及固定legacy索引綁定**，不能把同鏡像alias採納誤當跨根部署完成；集中完成可重現的私人配置安裝、批量差分/閱讀驗收、其餘真實雲端驗收編排及最終可一次部署包。不要再以小幅測試數量為完成尺度。

## 歷史第四十一批

## 第四十一批｜全庫固定索引核對、13份實際位置修復與部署驗收入口（歷史）

固定源碼 53419201c778c2d73d637f1d497f52483da080e1；隔離生成及完整回歸證據 e1efc69ad793af63c419c7adece8308b935c1073。45模組、1356473 UTF16 units；標準 Code.gs SHA256 646eddaa9cd169748872d3f595d931baf2cf71778206b02657218e69c99d9171。生成三檔（含標頭）424658/445789/486286 units；manifest不變。1374/1374相關offline/mock（1361+13 installAcceptance），另16/16獨立predeploy audit測試。V3正式、V6 PARTIAL、額外 NT$0。

| 分檔 | Git blob |
|---|---|
| Code1.gs | eadcdb99e9f797f42bb298d32a22c948a04839b6 |
| Code2.gs | a7d98bdb124dda4271982e67ee9e467cb768c6dd |
| Code3.gs | 0119615d70baa1e38b16435b1205bb4cffa2431c |
| appsscript.json | f610f8cb83d35d0b07f314d02e3019483925532b |

### 真實兩端核對及修復（非GAS）

- 直接由Stingray正式全庫根目錄列舉取得當前有效閱讀定位索引，原始JSON下載；固定 source_commit 3622d34c7c2401f19c95ac5de57e14eba4aaa729，2026-12-12 16:20:06.972 台灣。固定Git完整recursive tree 34b9c3c002447731b7399284a8aa15ef1a06d61d 未截斷，5844含tree項、5375 blobs。5375/5375路徑與blob SHA對應（0缺索引、0過時SHA、0額外）；V3索引聲明5153 VERIFIED_DRIVE、9 DRIVE_MAPPING_PENDING、213 EXCLUDED_DERIVED_OR_HISTORY；小說/為5121/8/213。5153中5125 raw hash readback、17 native text export、10 header embedded、1 native Office export。這是V3現有收據而非本輪5153份重新雜湊。
- reverse 1492記錄，157待核：3 activeRoute、88 recoveryEvidence、66 unclassified。discovery_complete=false，V3最近run CHECKPOINTED，不可說全庫完成。My Drive root直接119項含8資料夾、全庫根31項含18資料夾、維護區34項含3資料夾，均無剩餘頁；不是完整遞迴盤點。
- 實際13組重複Drive ID（26個Git路徑）均為都市正史章節與Discord恢復原文共用同一Drive檔。13份來源逐一下載計Git SHA1（標準abc向量驗證），13/13相符，179038 bytes。實際唯一共同父為作品下01_正史章節；不能同時計為恢復原文實體目的地。查同作品06_Discord原文恢復_20261126目錄缺少原文子目錄。依固定Git的原文路徑create-only新建原文子資料夾、13份獨立TXT副本。重新列舉及逐份下載：13/13獨立新ID、正確父位置、shared=false、Git blob SHA及容量完全相符，共179038 bytes。未搬移、覆寫或刪除來源正史章節，未寫V3索引或變更正式腳本。現行V3舊索引仍有13組alias，後續需自動採納新副本，不能將手動修復算自動驗收。公開證據 acceptance_41_live_index_and_repairs.json（只有既有Git路徑、SHA、統計，無新私人Drive ID）。
- My Drive root具體7份原生Docs全文text/plain實際匯出，4份與固定Git整個blob精確相等（方九莉雅1、十日終焉總帳3），3份家庭創作暫存沒有相同完整blob；其中1份已找到同名歷史版本但正文也不只空白/換行差異，必須保留另版，不覆寫或併入01、不擅自公開。另2份尚需確認實際內容歸屬、現行已存版本和公開範圍，私人原件仍存。此次未減去157個待核計數。
- 新 predeploy_audit.cjs：固定commit/tree/index pin、完整路徑/SHA/重複/狀態count驗證；區分byte-level收據、同ID多位置、不同hash的錯誤alias、實際新副本觀察；重複/錯版本/無位置證明/不私人觀察拒計。只輸出既有Git路徑與統計，無私人來源ID；不產生授權、不更新索引、不宣告自動同步完成。可用 Node 執行 `node tools/novel_sync_v6/predeploy_audit.cjs --self-test`，或提供本地固定commit.json/tree.json/index.json及選擇性的私有readback觀察JSON；本輪實際V8執行16項回歸並以真實兩端固定清冊執行，沒有宣稱Node CLI實跑。

### 最終部署後的安全驗收輔助（候選）

- 修復上一批自動安裝的READY狀態無法使用原有僅限base config的合成私人驗收入口：v6SyntheticSetupContext檢查安裝固定layout、原始base/native/reading各階段完整pin與READY實際配置；舊base手動驗收路徑仍保留。新novelV6PrepareInstallAcceptance()在完全停用、無trigger/health、既有五journal seal實核時才預留固定Drive ID及create-only合成TXT（固定38 bytes，與小說無關）；核對來源root、private control folder、owner-only、實際內容/版本/sha256與writer marker，回應遺失重用ID，已存在外來binding、刪除/修改/移動/共享拒絕。不臨時改配置、不開公共寫入、不讀實際小說。
- 新novelV6InstallAcceptance()自動準備合成fixture、調用實際V6 RAW transfer pipeline及獨立持久收據讀回，首次通過時自動再跑一次確認同object；若配額延後，重跑同一函式繼續。合成fixture binding也納入runtime排除ID。13項新增回歸涵蓋pin/未授權/foreign binding/回應遺失/拒重建/停用。成功僅代表隔離合成私人保存與重跑，仍缺真實Git→Drive、新入口發現、來源改版、新專案路由、附件、雙向衝突、閱讀更新和全庫驗收。尚未部署或在GAS實跑，作者現在不必操作。證據 acceptance_41_install_acceptance.json。
- 固定前批SHA256與abc標準向量核驗，精確替換runtime/install源模組，45模組回歸1374/1374，Git data原子commit、lease fast-forward、三生成blob/UTF16長度及兩變動源碼逐字讀回成功。無新收費，V3正式/正式trigger/小說Git Canon/OAuth/公開權限未變。
- 下一批集中：源路由與例外配置工具（含已發現根目錄原生三份版本差異及13組新副本採納）、持續增量與批量吞吐；完成其餘隔離雲端測試的owner-run編排、停用/回滾工具及最終可一次部署包。正式作者最終部署分工照AGENTS，不要求先安裝中間版。

## 歷史第四十批

## 第四十批｜作者最終部署輔助與39-E完整固定閱讀入口（歷史）

固定源碼 817bb9faea04505a53c9cc2adc9504ca429c0591；隔離生成及完整回歸證據 63f4510eb2d046f405fc723677ec7bccbdde6c66。45模組、1344254 UTF16 units；標準 Code.gs SHA256 a42e27e45c4e6f8e74ab4b32163e9613fa2155e7c9b6e0f41aa119ac56373609。生成三檔（含標頭）424658/445362/474494 units；manifest不變。1361/1361相關offline/mock（1321+23 reading entry+17 installer）。V3正式、V6 PARTIAL、額外 NT$0。

| 分檔 | Git blob |
|---|---|
| Code1.gs | ff83ea27f06458fac174b382796a5064375919ce |
| Code2.gs | 2efa7fcf240b60d78c761e0190e6dcafb1207773 |
| Code3.gs | 98fd3a3dc43c74b886c4bf98401c6fa99e78b06a |
| appsscript.json | f610f8cb83d35d0b07f314d02e3019483925532b |

- 39-E固定閱讀入口源碼4631a95da796431a6d1072882ad7b16facbfd63e，生成a9250f1a24fa970397d77a5ed7cbf28ebc88241b。新增READING_ENTRY lane（雙runtime/inventory明確nativeReadingEntryApproved及既有reading setup）、nativeReadingEntryScopes顯式作品/線/edition核准。先核對OWNER私人來源或SHARED精確版本與既有獨立保存授權，再依reading journal構建不可變私人HTML索引（此路徑上限10000項且仍受8MiB cap；舊單次index上限500不變）；不聲稱源文當前驗證或全庫完成。每個scope建立固定owner-only Google Docs入口，持久creation intent、tag/父位置/權限核驗、journal可恢復入口識別與內容版本/CAS intent。requiredRevisionId防止覆寫並發修改，已成功但回應遺失從精確內容/版本讀回復原，過時未執行intent只在舊內容版本重驗後退休。新舊索引均保留，不擴張公開權限；讀取原件與轉存入口權限分離。撤銷scope後不繼續更新私人舊入口，舊入口明示歷史非即時。owner follow新增衍生標記及排除父位置守門。23項測試，1344/1344。
- 真實合成Google Docs：在既有owner-only驗收資料夾另建非原稿測試文件，固定候選的真實結構解析、目標及batch生成器，實際Google Docs服務接受V1且文字、連結range逐字讀回一致；過時revision回400，內容及連結不變；同ID更新V2且文字/連結精確一致、revision改變。connector平面tab重建API形狀。實際fixture及revision ID不公開，合成索引ID不指向原稿；見 acceptance_39e_live_docs_cas.json。此為真實Docs API驗證，不是GAS雲端runner或完整私人入口管線驗收。
- 第40批新增install.gs：novelV6InstallPrivate()及Step。僅全新、無trigger、無runtime health與舊properties的project。預配16個固定Drive ID（13個私人資料夾、3份空JSON控制），先持久意圖再create-only、核對writer/root/父/權限/標記/控制bytes，回應遺失重用同ID，異版不覆寫。完整layout重驗後由同一helper生成並逐階段切換base/native/reading exact配置、調用既有8+4+3階段setup、核對pin及已完成狀態，最後READY_DISABLED。不讀小說正文、不開Git寫入、不啟用正式trigger、不啟用來源授權。主helper每次最多12步且90秒發起新步預算，不要求作者逐欄填ID；需要在最後部署時於全新project執行，若回傳進度可再執行同一函式。17項新增測試（完整layout、exact三階配置pin、權限/錯位/既有project/遺失回應/重跑/禁啟動）。
- 實際GitHub固定來源建置、前批完整SHA256及abc標準向量重核，45模組相關回歸1361/1361。Git data tree/commit間接接口回422，採隔離validation/v6-40-install-20261212分支從固定source以contents API逐檔更新，讀回三blob/長度與install.gs完整一致、差分只8個指定檔，lease fast-forward dev成功。驗收 evidence acceptance_40_install_private.json。非真實Node CLI或GAS測試。
- 作者2026-12-12明確修訂：最終部署及必要本人授權由作者操作，AI先完成剩餘工程、完整安裝候選、部署與驗收工具文件；不得把AI無GAS介面當成停滯或要求作者中途部署的理由。參見main AGENTS新節。正式V3及trigger、原稿、Canon、OAuth、公開權限、費用均未修改；唯一新增Drive寫入為私人合成驗收文件。仍需持續完成全庫實際盤點/例外規則、原生閱讀全範圍與批量吞吐、安裝後真實隔離驗收/切換回滾工具與最終發佈包。作者現在不用操作。

## 歷史第三十九批 E（OWNER版本follow）

## 第三十九批 E｜OWNER 持續閱讀授權（歷史）

固定源碼：07a766af228b66e0912c69c8b4032f99dd16dff9。固定隔離生成：7951033b70324daa75322d2fccb736c0ed3f6c37。44模組、1299689 UTF16 units、標準 Code.gs SHA256 2d17817ed050252dc8701fb290d0db378e81cf5e481aecc607875613a595dcc2。新增兩必要symbol；分檔含標頭 424658/443274/432017 units。

| 分檔 | Git blob |
|---|---|
| Code1.gs | bf387cc981d8dcae9b85f4a257e236ec85d851be |
| Code2.gs | 8d6f8d5c5810fb363b8aff84841ff2ba96bac294 |
| Code3.gs | c0f96c43da74c2e30e8235009f6a186ccc1737a9 |
| appsscript.json | f610f8cb83d35d0b07f314d02e3019483925532b |

- runtime jobs control可選 nativeReadingFollowOwners（每筆沿既有閱讀grant欄位，sourceKind=OWNER、sourceVersion=CURRENT），必須同時具現行明確 nativeSources privateApproved=true 原件授權。OWNER既有精確版本grant不得與同sourceId持續grant混用；SHARED只保留精確版本授權；不自動新增批准、不授予公開權限。新規則只有雙重明確排程批准後可執行，不開放直接單次API以CURRENT繞過。
- 實際候選排程選擇CURRENT，worker核對原件ID、名稱、唯一父資料夾、Google Docs MIME、版本、可下載、ownedByMe、非shared、非trashed、非shared drive、唯一owner權限與排除ID。只以核定來源當前實際版本形成精確grant；每次既有current/fresh守門重解此grant，來源版本、授權或位置改變停止；既有immutable evidence/readback及新版本不同edition規則不變。無自動來源寫入、原件移動或共享權限變更。排程僅依實際已解析版本與已驗收收據相符計成功，不洩漏原件識別碼。
- 39-D標準生成SHA256與abc標準向量重核成功，僅替換完全吻合的native_reading.gs生成片段；同步build.cjs、verify_isolated.cjs。完整回歸兩次皆1321/1321（1300+21 owner-follow）。原子source/build commit及dev ref lease更新；固定HEAD三生成檔全讀回，與新源碼逐字對應、三blob/長度/兩新symbol核對。證據：acceptance_39e_owner_follow.json。尚未驗證真實Google服務時間/配額、OWNER變動及閱讀入口雲端更新；未聲稱真實GAS執行或全庫完成。
- 未修改V3正式部署、Drive原稿、正式trigger、OAuth、正式權限或Canon；額外NT$0。Apps Script專用免費安裝/執行介面仍未發現；本輪沒有使用計費瀏覽器。下一步優先完成穩定閱讀入口隨合法版本更新、真實隔離Apps Script運行及差分驗收；不要把此子批視為完整39-E。

## 第三十九批 D（歷史建置）

固定源碼：7ecf4bc0a071f1c006292bcd6b427942d98db536。第三十九批 D：私人共享原生文件附件/修訂覆蓋持久聚合、長批次恢復、安全報表、排程接線與最大頁預算驗證。V3 正式、V6 PARTIAL、額外 NT$0。未部署或執行真實 Apps Script、未初始化雲端 V6 journal、未安裝 trigger。

| 分檔 | Git blob |
|---|---|
| Code1.gs | a19c4b59a52c8731e67baa349c56cf9fb3f25bfe |
| Code2.gs | ac1f3b13274e3a041ff948231b071310d558439f |
| Code3.gs | 26471559e7665f69ad96354a1b30aefb03852290 |
| appsscript.json | f610f8cb83d35d0b07f314d02e3019483925532b |

固定生成 5af9e41f51c98cc072e93996073561af3d77ce29。44 模組、1293317 UTF16 units、標準 Code.gs SHA256 0bd9ee731e258605a36749639618b202919d9442d395d78994d385d52a8f1426。分檔含標頭 424658 / 443274 / 425645 units，切點 native_evidence.gs、legacy_repair.gs，重新平衡三檔以降低單檔工具限制；合併標準正文逐字不變。重驗39-C SHA256及標準向量、完整tree比對只改runtime.gs/shared_evidence_coverage.gs，其餘42沿已核驗生成正文。依build transform精確替換，68必要symbol驗證，Git data原子commit及HEAD確認，固定commit三檔全讀回、兩個變動模組源碼逐字核對、重算SHA256並重跑verifyV6Generated，1300/1300相關offline/mock（1249＋45 sharedEvidenceCoverage＋6 runtime）。非實際Node CLI或GAS驗收。

## 第三十九批 D（歷史）

- f036dac3245586d6dc23e1dbb26ad52681fef224：持久化v6SharedCoverageStep，沿既有owner-only transfer journal folder、獨立v6_shared_coverage namespace及binding seal、16-shard immutable checkpoint；一筆active row對應已核准source/version/bundle，儲存approval digest/revision、不可變evidence pointer/revision、pin、頁次、明確分母、分類計數、時間窗、hash chain及phase。讀取真實收據位元組、目標owner-only、位置/版本/雜湊核對，不寫來源或原生evidence journal。無現存雙重密封evidence journal不啟動；runtime/inventory同時批准sharedCoverageInitializeApproved:true才可初次初始化，partial seal拒絕。輪轉cursor和頁結果同一checkpoint transaction，讀回核對。續頁固定歷史evidence pointer、當前授權及seal，避免不相關新增收據使長批次飢餓；每頁實際檢查目標物件，結果只是各頁觀測時間窗而非同時全庫新鮮證明。未核准來源不讀。
- 3f4cb76fdee0fa876f0f05238e534ef5abaedc35：新增SHARED_COVERAGE lane，既有runtime公平輪轉、75秒logical budget（180 fetch/300 drive/180 blob，非Google官方quota），不新增trigger。runtime/inventory均需sharedMetadataApproved、sharedVisibilityApproved、sharedPreservationApproved、sharedCoverageApproved:true，明確lane，原有enabled/isolated及setup守門。sharedCoveragePageSize預設2，範圍1..8；sharedCoverageRecheckHours預設24，範圍1..168。個別job review不餓死其他來源，provider cooldown仍lane級。health只保留bounded counters、snapshotAdvanced/historyOnly，currentSourceVerified/attachmentsVerified/revisionHistoryVerified固定false，不含ID、正文、路徑或收據。
- 91c28551b558d44898656d2371d95b90b45a28f7：逐頁補上圖片structureSha256/locator/signature、修訂revisionId/ZIP header/不完整歷史宣告的核對；byte-valid但血緣錯誤不計PRIVATE_BYTES_RECHECKED。中途清冊不可讀使分母未知，丟棄當前部分active row而非冒稱完成，歷史immutable checkpoint仍保留，下一輪重新確認。novelV6SharedCoverageReview({offset:0,limit:1..16})提供私有報表，續頁必須pin，固定control、aggregate pointer及live evidence pointer，明確未掃描/批准改變/部分pass/快照前進/重驗到期/manifest review/已記錄歷史pass；僅現行核准來源，無附件重新下載。不是公開報表或源文讀取授權。
- b7c1542b27c1dc322e28c1939125a04dc6912c52：同一頁內僅快取已驗證immutable manifest，頁間重新檢查，不快取shard bytes或object bytes。完成或manifest review且未變更的歷史結果按recheck時限快取，evidence pointer前進則最長一小時重新啟動間隔、明示advanced；partial長pass不因超過七天而歸零，授權變更仍重啟。選取shard清理不再核准active rows，舊immutable manifests/objects保留，不刪實體歷史。journal直接root子層及owner-only實際adapter守門。INIT/PAGE/COMMIT預算reserve分離；真正服務超限仍中斷且不推進page。大樣本137 revision IDs+1圖=138 children，18頁（8/頁），2份可核附件、136缺receipt、跨9天resume、2 manifests每頁讀回，共38次私有object read，完成快取額外0次。這是候選真引擎＋synthetic provider，不是真實Google歷史。
- 9b7a6795f72c8f6ca7f6f5dda38eea023565cf4f：novelV6SharedCoverageReview({offset:0,limit:1,summary:true})一次只讀checkpoint，聚合所有已核准bundles（control最大512），區分已知/未知分母、已處理/已驗證/缺receipt、完成歷史pass、advanced snapshots/重驗、未授權圖片/修訂、unresolved結構；未知分母時全scope historicalApprovedChildrenTotal:null，不把未知當0，summary不含sourceId。全撤銷空批准表也推進control high-water，阻舊revision回滾；歷史內容不刪。
- 7588e5efde93ac4c74ada2311517ef7e7571c291、7ecf4bc0a071f1c006292bcd6b427942d98db536：build新增4 symbols；最大8件已驗證子項的單頁使用createV6GasPrivateIO真工廠、NovelV5Budget真控制、真checkpoint engine、mock provider實測通過，邏輯budget未超限、0來源請求/0新內容寫入，診斷checkpoint寫入仍存在。測試含授權撤回、同revision異digest、失效seal、失去清冊、錯誤圖片/修訂血緣、quota中斷、長時間續頁、權限變化、重複/不合法計數、私有報表pin、全部撤銷及大規模聚合。首次runtime局部測試變數名稱衝突（尚未寫入），局部block修正後38項通過；最終61 coverage+38 runtime全部整合回歸，完整1300/1300。
- 本批實際GitHub dev源碼/生成/證據/main交接；無新增Drive讀寫、實際GAS、原稿/Canon、V3、正式trigger、OAuth、費用變動。未對真實共享文件保存全部附件或修訂，未實際產生雲端v6_shared_coverage journal，無全庫coverage結論。下一施工：39-E合法持續OWNER原生閱讀版本授權與穩定閱讀入口更新；優先突破實際隔離GAS執行、權限及排程驗收，繼續全庫差分，不要求作者安裝中間版本。此批不新增普遍授權、不修改現行閱讀grant表或shared preservation控制。

## 歷史第三十九批 C

固定源碼：8c6df60e033f0366550f72bc80c5be7fc65459c8。第三十九批 C：真實 Google Docs 複雜結構、原生清單／混合段落修正、匯出圖片及瀏覽器驗收。V3 正式、V6 PARTIAL、額外 NT$0。未部署、未執行 Apps Script 或安裝 trigger。

| 分檔 | Git blob |
|---|---|
| Code1.gs | d20a92225023d7659d0f3264218a9434fd8c0386 |
| Code2.gs | 4dcbe8e1a9239c90148771d46c6176b5fddfd7c4 |
| Code3.gs | 0bffc30d8b4caeb7665354990b0bdd9021b3cfa0 |
| appsscript.json | f610f8cb83d35d0b07f314d02e3019483925532b |

固定生成 fad4b76db2f6d2782ec714c8a6a31f4baf33ffe7。44 模組、1247878 UTF16 units、標準 Code.gs SHA256 81f4fe2566350f1f4e61729acde2433af59c749038883ba68d0a61c08c765da3。分檔含標頭 101210 / 202527 / 944401 units。重驗39-B完整SHA256及標準向量，完整tree比對僅native_reading.gs變動，其他43沿已核驗生成正文。依build transform精確替換，Git data原子commit、HEAD移動成功，固定commit三檔全讀回、源碼對照、重算SHA256、重跑verifyV6Generated，1249/1249相關offline/mock（1243＋6 nativeReadingRealShape）。非實際Node CLI或GAS驗收。

## 第三十九批 C（歷史）

- 先唯讀抽查4份既有Stingray Docs，皆單tab無表格/圖/註腳。於既有V5私人隔離測試區新建一份明示合成、非原稿的Google Docs fixture；父層及新文件owner-only/shared=false核對。實際Docs服務端寫入主頁、第二分頁、子分頁、2×2表格及四格文字、編號1/2、明確角色標籤、bold/italic、emoji、特殊HTML字符、1行內圖片（公開測試圖）、1註腳及註腳文字。首個含圖片batch因先前註腳令index偏移被400拒絕，重新讀回確認未部分寫入，修正index後成功；無其他原稿寫入。合成fixture留在私人驗收區，文件／父層／tab／revision／圖片能力URI等實際識別資訊不寫入公開repo。
- 39-B引擎處理真實connector讀回（flat tab按parent重建nested API形狀，移除connector重複層）發現paragraph.bullet與舊假設paragraphStyle.bullet不符，2個編號漏失；混合inline註腳也使角色樣式漏失。bd0a58e004661d8592cfd51fc728ec298da69f0a修正，native-reading-html-v4，優先paragraph.bullet、兼容舊style位置、衝突顯式待核；特殊元素前文字前綴含明確冒號才認角色，不跨元素拼接；paragraph element層建議插刪標記兼容。初次局部測試發現僅角色名也會被舊speaker helper判定，收窄混合前綴後37/37局部過，新增6項永久回歸，8c6df60e033f0366550f72bc80c5be7fc65459c8接入完整verify。
- 同一真實fixture以修正後引擎重驗及固定生成版再讀回：3 tabs（depth 0/0/1）、18 paragraphs、1 table/4 cells、2 headings、2 list items（1./2.）、2角色、1 footnote reference與文字、1圖片manifest/明確待核、20/20 text runs、121 UTF16 units、0 fallback；bold/italic及escaping、無暫時圖片URI洩漏。Drive revision工具實得2筆不同revision、previous可讀（text/plain 1 UTF16 unit，初始空白），不是完整歷史保證，connector未暴露next token，未取回原生修訂DOCX證據收據。
- 同一fixture經Drive native DOCX export取得12965 bytes實際檔案，本機ZIP CRC全過，OOXML含1表格/2編號/1註腳、word/footnotes.xml，1張word/media PNG 3831 bytes、184×60，Pillow verify成功。這只證明真實匯出包含可讀附件，不代表已透過原生contentUri擷取、比對原始圖片位元組或存入V6 evidence journal；不為匯出DOCX聲稱多tab完整。
- 固定生成引擎由實際fixture形狀生成HTML，僅將fixture識別碼改為合成標籤供本機檢查；直接傳入Chromium set_content（file://環境拒絕，改in-memory自有HTML）。1280 light、390 light、390 dark 3/3 DOM/渲染核對，20 runs/121 units、3 tabs、2 list labels、4 cells、2 roles、bold700/italic、0 horizontal overflow、0 broken fragment anchors、點子分頁及圖片核對連結成功且details自動展開、0 external requests。人工檢視三張全頁截圖，中文/emoji/表格/明暗色可讀；手機註腳引用可能折行、註腳段標題仍顯示技術ID，圖片仍為待核占位，下一步可改善註腳雙向連結及圖像呈現。這是實際合成fixture的衍生HTML視覺證據，不是全庫/雲端已保存HTML或GAS測試。
- V3正式、V6仍PARTIAL、額外NT$0。此批僅新合成Docs及其內容、唯讀樣本、匯出、本機渲染、GitHub dev源碼/建置及交接；未改小說原稿、既有正式trigger、OAuth、Canon、V3。Apps Script install/execute仍無可用已驗證介面；不要求中間安裝。下一施工：39-D持久化shared bundle覆蓋聚合及分頁恢復，並推進合法持續OWNER版本授權/閱讀入口更新、真實隔離執行與全庫差分。測試fixture明確排除為小說來源；部署前須在scope/managed artifact審查納入排除。

## 歷史第三十九批 B

固定源碼：c2c37632a0db33563e8553897881b2b436d9f4c1。第三十九批 B：原生閱讀獨立排程、確切版本授權、輪轉及不可覆寫版本保存。V3 正式、V6 PARTIAL、額外 NT$0。未實際部署、執行 Apps Script、初始化雲端 V6 journal 或安裝 trigger。

| 分檔 | Git blob |
|---|---|
| Code1.gs | 398417740a21ed858f9b92e88fd10facfc127e0b |
| Code2.gs | 8a5f97e406353c74d7a1c5e18ce91b89694f5188 |
| Code3.gs | ad1ae808bd8c0e3b5a7ac79af7c07f801758f0c4 |
| appsscript.json | f610f8cb83d35d0b07f314d02e3019483925532b |

固定生成 7e71a4f75e78bb45b305c6c2e42357ea32e35fcb。44 模組、1245186 UTF16 units、標準 Code.gs SHA256 9df9b483ab5b57b03a034c0c0a5b13fcf81b9cea2c9a46135f3d4ffd35e197af。分檔含標頭 101210 / 202527 / 941709 units。重驗39-A完整SHA256、兩個SHA標準向量；完整新舊tree比對僅runtime.gs、native_reading.gs改變，依build transform精確替換兩模組，其他42沿既有核驗生成正文。首次Git data建置commit 6efa26a9a6f4fec32706ba72eb101fb19be136b1 實際可讀但update_ref失敗兩次、HEAD未移動，改三次contents更新，Code3 9cecadf87550ee8b38b7dec9b0bb1f11aa328105、Code1 169834712f60b6b8f0fab67bc63cf4b413b304fb、Code2固定生成如上。Code1初次branch readback仍返回舊blob，固定commit及最終HEAD三檔再核皆正確，非force push。固定commit完整讀回、兩個修改模組源碼逐字核對及實際重算SHA256、重跑verifyV6Generated，1243/1243相關offline/mock（1212＋18 nativeReadingSchedule＋7 runtime＋6 nativeReadingPersistence）。非實際Node CLI或GAS執行。

## 第三十九批 B（歷史）

- 2da8ecf0b8e269082359681f5adfb1333278d798：新增v6NativeReadingSchedulePick/Step、novelV6NativeReadingLane_。既有固定私人runtime jobs表nativeReadingSources，全部驗證、最多10000確切sourceId/version/kind核准，拒絕重複、公開、路徑越權、無授權版本，不從舊版自動推導新授權。空核准表不執行。私有Script Properties NOVEL_V6_NATIVE_READING_CURSOR 只記schema/revision/digest/next/round/total，拒絕rollback、同revision變digest、異常cursor，合法新revision重開輪轉。選取時持script lock、寫回cursor、釋放後交給既有閱讀引擎鎖，沿用同一budget。每輪一份，失敗或中斷後其餘核准來源仍公平處理，舊來源於後續輪次重試；真正寫入以immutable receipt為準。重新核對選取table digest/revision、配置、inventory、setup、各控制binding及共享批准，沒有額外公開/原稿讀取授權。
- efcebe7d3cf3196973639b82a6021b7d8f34ed90：既有runtime tick輪轉新增NATIVE_READING。runtime及inventory均需nativeReadingApproved:true及nativeReadingScheduleApproved:true，已完成39-A reading setup，獨立批准lane，正常runtime仍需enabled/isolated/health等條件。schedule install檢查對應批准及已完成setup。每次75秒logical budget、260 fetch/190 drive/100 blob，非實際服務配額。私人結果只回status與attempted/bytesVerified/historyOnly/currentSourceVerified:false，成功需實際worker回傳VERIFIED DERIVED_ONLY native receipt且匹配精確來源及版次；不回私有ID、正文、路徑、收據。單job錯誤不餓死其他來源；provider cooldown仍lane級。沒有新trigger或實際啟用。
- 4a196a945e69da5cc3a871bf6250d0ca448c2f66：6項整合離線測試將schedule step接至實際閱讀store、mock provider和immutable journal，初始7版、重跑、附件補齊、未批准8版、核准8版、撤銷；只3份必要衍生檔，舊版不刪，未批准版本0寫入。原有16項nativeReadingPersistence保持、增至22。既有閱讀收據的最高版本仍非live source freshness，來源更新仍需明確新exact-version grant；未完成自動持續OWNER路由型閱讀政策或穩定閱讀索引自動更新。已驗收的是offline worker與schedule composition，不是GAS provider adapter端到端。
- 87da3cd8bf03dc011656dcb6460d341e9a6ae3c2、c2c37632a0db33563e8553897881b2b436d9f4c1：build symbol及verify加入nativeReadingSchedule。實際固定生成與讀回如上。
- 下一施工：39-C 真實多tab、表格、附件、修訂樣本與可驗證閱讀品質；優先實際隔離GAS/權限/reading binding初始化、真實排程、持續合法版本授權及閱讀索引自動接線；再處理bundle持久聚合、大清冊及全庫雙向差分。工具仍無可用Apps Script install/execute接口；本輪只有GitHub程式/建置/證據寫入，無新Drive讀寫、GAS執行、正式V3/trigger/OAuth/Canon或費用變更。不要求作者安裝中間版本。

## 歷史第三十九批 A

固定源碼：55942867f24a1bfcfe094dc06fbb88751d4f9c04。第三十九批 A：私人閱讀日誌安全註冊、啟用及排程守門。V3 正式、V6 PARTIAL、額外 NT$0。**尚未真實執行 Apps Script 或初始化雲端 V6 日誌。**

| 分檔 | Git blob |
|---|---|
| Code1.gs | 89eab9df6d283105da99640ec2d241adeee57844 |
| Code2.gs | 43c9674c1df611dfe2cfce46e606fdf3152d4be1 |
| Code3.gs | eb37182cab0aec36366738d7261b4bad5e509181 |
| appsscript.json | f610f8cb83d35d0b07f314d02e3019483925532b |

固定生成 d5bdb2ac785fc2ed3eb5a811d61e66ce4fa15997。44 模組、1229027 UTF16 units、標準 Code.gs SHA256 dde7bd5b7f6b36ce3ee193117b8c8b9bbd0a09801aa4190833084b6c38cf8eb3。三分檔含標頭長度 101210 / 202527 / 925550。先以真 SHA256 重驗 38-2 固定生成；比較新舊完整 Git tree，44 個模組中只變 runtime.gs、native_reading.gs，其餘42源碼 blob不變，保留前批已核驗的生成正文。兩個變動模組依 build transform 精確替換、固定源碼與生成讀回逐字核對。SHA256實作通過標準向量、前批完整hash；生成以 Git data API建成單一提交，確認分支HEAD，另呼叫完整讀回三檔及重算新hash並執行 verifyV6Generated。1212/1212相關離線測試（1191前批＋20 readingSetup＋1 runtime guard）。不是 Node CLI、全部歷史測試、GAS雲端或全庫驗收。

## 第三十九批 A（歷史）

- f1fe9dd3cb4a1c2e40aae9cac03d476a983897e6：novelV6ReadingSetupStep，先要求 base bootstrap 完成8階段及 native setup 完成4階段，使用兩者固定pin和原生binding；新增 readingSetupApproved:true、bindings.reading、inventory.v6ReadingBinding，兩份binding相同。沿用 v6NativeReadingBinding 的身份、scope、maxBytes、獨立folder及控制/原生碰撞檢查，暫時驗證旗標不保存；禁止設定真正nativeReadingApproved。初始化限定未啟用的隔離writer、無trigger及runtime health。
- 三階段 LAYOUT/JOURNAL/VERIFY，私人進度、同script lock、來源及控制pin反覆核對、owner-only且無shared drive、直接root子資料夾、空白目標與全新空日誌。實際head/seal均缺且日誌資料夾空才可初始化；缺一項、異常或已有內容停待核。只建立閱讀journal checkpoints及進度，不建資料夾、來源副本、觸發器或公開權限。VERIFY讀回空日誌和既有artifact bindings，成功不啟用來源讀取。重跑重新驗證，不重建。
- e4d2d2357e01297989aea01b015da7b332ff910c、c7059b9309eb12ad0e6a2894550cddaa6987f782：build symbol及verify suite加入reading setup。
- 9c68da1cdce62c765cc70f5dceb5339ca85a9f18、55942867f24a1bfcfe094dc06fbb88751d4f9c04：runtime tick、schedule install、explicit native reading edition要求已完成三階段setup且matching binding，readingSetupApproved仍true時禁止啟用。未配置reading且無progress的舊流程維持原狀。setup完成後仍須獨立核定source grant；不自動修改Script Properties配置、不啟用。
- 真實Stingray Drive connector唯讀：既有V5合成雙向驗收資料夾及其父層2/2為owner-only、shared=false、非shared drive，父子關係一致；直接子項14（6原生Docs、3 JSON、2 TXT、3 PNG），完整單頁無next token。僅既有V5隔離區實際權限及清冊觀察，不是V6新folder、實際GAS權限、reading setup或sealed journal讀回。可見名稱含Novel/小說的script MIME搜尋無結果，不能推論不存在專案；目前connector與plugin搜尋未找到可用Apps Script install/execute介面。未建立任何V6資料夾或修改現有Drive。
- 下一施工：優先真實隔離Apps Script安裝/執行與reading binding實際註冊驗收（完成版一次整合，不要求作者安裝中間版）；可獨立推進版本/排程接線、安全的exact-version授權及真實多tab/表格/附件/修訂樣本、bundle聚合和大清冊差分。仍需真實GAS、雙向隔離、版本防循環、全庫差分；V3、trigger、OAuth、原稿、Canon及費用未改。

## 歷史第三十八批第二階段 A–E

固定源碼：3e0dc9795364c6593ea140405601ee3235f7b94f。第三十八批第二階段 A–E：原生 Docs 來源結構閱讀、私人收據與版本綁定、原生清單及建議標記、真實來源讀回、合成瀏覽器三版面驗收。V3 正式，V6 PARTIAL，額外 NT$0。

| 分檔 | Git blob |
|---|---|
| Code1.gs | 24ca8fadd0aead83b0f780a054114fa0f1b9618e |
| Code2.gs | 320b41cea539a8708258dc73d8ef4752ef8d7062 |
| Code3.gs | f92f1548b5b24c07a9d72465dd3aa3d303cd4655 |
| appsscript.json | f610f8cb83d35d0b07f314d02e3019483925532b |

固定生成 e0101c4878cb179098c7866f50b4690b7a2dbae8；44模組、1215353 UTF16 units；標準 Code.gs SHA256 c242468ebabf6ba11f42a84320267675540517a7e73c0c6cc4693e6eb867c4e3。分檔（含標頭）101210 / 202527 / 911876 units。D版44/44逐字比對後，E版commit compare證明僅native_reading.gs源碼變動；其餘43生成模組逐字相同，E版重新依固定源碼生成及GitHub三檔實際讀回全SHA256與verifyV6Generated均相符。1191/1191相關offline/mock（1128既有＋63新增：24 nativeReading、16 nativeReadingEvidence、16 nativeReadingPersistence、7 nativeReadingList）。不是正式GAS執行。

## 第三十八批第二階段（歷史）

- A 1c724c99a43c4db8a16520b052042916c8cba884：新第44模組 native_reading.gs；原生all-tabs結構可見textRun逐字保留，子分頁、導航、標題、角色標籤、table/merge、註腳、分隔、特殊元素與未核影像提示；共有來源先經密封私人結構收據讀回。私人 novelV6SharedPreservationReview({nativeReadingPreview:true,sourceId,sourceVersion}) 僅核定bundle的候選預覽。
- B 3385bfb122dc1dd0ff73255cdb31eed0a8cdd62a：實際Google Docs tabId為t.0，舊共用原生檢查把tabId錯用Drive fileId規則而拒絕。修正v6NativeDocsTabId為獨立字元規則；未放寬Drive fileId。owner/shared皆使用獨立tab驗證，contentUri/contentUrl一致清除暫時URL；舊不一致hash仍須核對。實際結構/圖片收據mock測試拒絕不符version/hash/權限/位置及缺讀。
- C f27dd13f72bbc6b4f50f12adf47fc6e5479d589a：nativeEdition加入既有v6_reading密封私人journal。novelV6NativeReadingEdition({sourceId,sourceVersion,sourceKind:"OWNER"|"SHARED"}) 為顯式exact-version授權入口；runtime及inventory均需nativeReadingApproved:true、同一已註冊reading binding（allowInitialize:false）、runtime job table nativeReadingSources及owner exact nativeSources或shared exact bundle核定。使用既有writer lock，收據及讀後檢查、immutable版本與附件收據/profile/renderer/output hash；新圖或版本生成新衍生、保留舊件，失敗不冒稱成功。同來源版本多衍生明列，最高journal版本不是現行來源證明。無public權限，無自動排程。
- D c9bf85e55425695921d32abec7c8b9e1d9bcaccd：原生清單glyphFormat %0..%8、startNumber、DECIMAL/ZERO_DECIMAL/ALPHA/UPPER_ALPHA/ROMAN/UPPER_ROMAN/明示bullet；未知格式、缺父層不猜。可見建議插入/刪除標示、richLink/person標籤（不跟外連）、autoText待核。附件實讀限制8物件/4MiB，已驗證私人圖片連結而非inline實際圖片；超限/缺件/403/404/配額等分開，attachmentsVerified不冒真。
- E 3e0dc9795364c6593ea140405601ee3235f7b94f：native-reading-html-v3。合成瀏覽器視讀發現行內定位、雜湊佔據閱讀畫面以及缺圖未入總數；收進折疊技術區，短核對anchor可點開對應位置，缺圖計數修正，保留完整定位和原因。增加2回歸。

### 實測證據（不複製私人原文）

實際Stingray Drive唯讀 get_document：共用寫作總綱閱讀鏡像（修改2026-12-10T09:05:54.356Z，300段/300 textRuns/15776 UTF16，明示標題48），第37項研究文件（修改2026-11-25T02:18:55.889Z，32段/32 textRuns/2122 UTF16，標題7）；兩份t.0，revisionId可用，合計332段/17898 units/55標題，逐段原字串驗證全部true。兩者單tab、無圖表；從connector平坦tab資料依parentTabId重建結構，保留可得欄位，並非Google Docs API原始bytes。D版合成測試sourceVersion/私人objectId占位，不是正式來源version、收據、封存或最新版本核定。D版清除暫時URL後重建結構SHA256分別 ec102dcff5249d3a61e7e5a99f0482f9015da07216a3194d1e9094a01582567a、f8058c34380b322729ff84aee76e89491e80409b1f49b7164be77fc7aaaf36a2；renderer正文不存公開repo。E版保留同正文走訪/核驗，僅合成瀏覽器版面再測。

Chromium 144.0.7559.96/Playwright本地合成文件，2分頁（含子分頁）、18 textRuns/123 units、1表3cell（合併colSpan=2）、3清單序號1./2./2.1.、2標題、2角色標示、1註腳、1缺圖、建議插刪。D版實際HTML渲染後視讀，再依E版實際生成的CSS/header/image/footer替換合成頁對應區段；5665 UTF16 units，當次本地頁SHA256 0f28d1140d97909c36f80d5e4771fd7eec909160521ebe5585f021851b6c007f。1280×900桌面、390×844手機亮色/深色三版面全通過：DOM逐字18/18、導航點擊、缺圖核對anchor自動展開、表格合併、清單序號、CSS角色邊框/建議插刪、無全頁橫溢、無遠端請求、無page error；E版手機深色截圖實際視讀。頁面及截圖為本地合成測試，不含私人原文，不是Drive實際渲染/PDF/完整原生排版，未把截圖或測試腳本另行提交。三截圖SHA256：61df4b75326a15ed707341b7a0705cc4652859f62150068a412034d8818f3262、c76d79ae2c3e4a01747a61707ed178437367fe25da410452839baf9711b655be、921d41a62f979495303d993ef4a88acbf889e860d933709881ebe4ca3e0dc3ac。

仍待：正式隔離GAS/權限/reading binding初始化與真實寫入、排程、真實多tab表格附件/完整全庫覆蓋與原生視讀；全bundle持久聚合及大清冊仍待。V3正式程式/trigger/Drive原件/Canon/OAuth未改，不要求安裝中間版。

## 歷史第三十八批第一階段建置資訊

固定源碼：bf937e18926add532a91d01d0b640826feb6d6d3。第三十八批第一階段：私人 HTML 閱讀全文及結構驗證、GitHub TXT 衍生閱讀導航及同行發言標籤改善、共享 Docs bundle 子項實際私人讀回覆蓋頁、歷史來源樣本驗證。V3 正式、V6 PARTIAL、額外 NT$0；尚非真實雲端／瀏覽器渲染／全庫閱讀品質驗收。

| 分檔 | Git blob |
|---|---|
| Code1.gs | 75da8a766ae6e71230ee01f610e4676ff5618ae6 |
| Code2.gs | 36a2cfca046c44b2d43d9f338264d2f295548b17 |
| Code3.gs | 13b1b1fc636f90ca4b3de7486a4ee90743621020 |
| appsscript.json | f610f8cb83d35d0b07f314d02e3019483925532b |

固定生成 41add61f1ebd010f32e7d8133d61ccee706c5c5f；43模組、1154620 UTF16 units；標準 Code.gs SHA256 75478bfe7e703ab09b1cc4ae22b5be336ac9beef4d85b1705dc1937b83b2e2bf。分檔 UTF16 units（含標頭）101210 / 202527 / 851143。前批標準 hash 223fb8b336b4c7c0354a3a1cc086bf70432164d71fbabe1153d0bba4f59130b4 重算相符；manifest 與 build 一致。按 build transform 分組11+11+11+10逐字比對43/43固定源碼與生成（含末端換行）；生成寫入後實際讀回完整字串、重組 SHA256、再跑 verifyV6Generated，1128/1128相關offline/mock（1014前批全回歸＋30新：16 sharedEvidenceCoverage、14 readingStatic；重新納入84既有：10 reading、8 githubReading、7 githubReadingPublisher、14 readingPolicy、10 readingPaging、21 pagedPublisher、9 readingStore、5 readingIndex）。非全部歷史測試、Node CLI、GAS 真實執行或正式部署。

## 歷史第三十八批第一階段

- reading.js 私人HTML reader rev reading-html-v4、GitHub TXT reader github-reading-md-v2：共用可辨識的中文/阿拉伯章/節/卷/輪標號及顯式設定的說話者，同行「使用者：文字」「莉雅／回覆：文字」等冒號前綴、最長精確標籤優先，禁止猜測未核定角色；重複標號使用獨立anchor，保留對應目錄。私人HTML視覺調整章節/對話/設定研究的行間距、同行說話者邊框、空白行、分隔、標題；文字（含BOM、CRLF/CR/LF、縮排/末尾空白、emoji及原始HTML字面符號）以安全escaped span分開保存。v6ReadingExactHTML 解析受限source span語法、按序還原全部來源字串、核對行/EOL及anchor唯一性/目錄連結，失敗不生成；staticAudit隨新immutable private edition receipt保存。這是靜態結構驗證，未驗證瀏覽器實際畫面或所有CSS效果。GitHub Markdown仍為視覺白空調整衍生（不宣稱字元級還原），標籤/中文輪次/分卷、原件連結與導航改善；長同行退回literal文字防止分卷超限。原始TXT、Canon、既有public derivative權限、CAS/版本生成/不可覆蓋舊分卷、防反向同步守門保留；未改真實公開閱讀版。
- 新第43模組 shared_evidence_coverage.gs，既有私人 novelV6SharedPreservationReview({bundleCoverage:true,sourceId,sourceVersion,offset:0,limit:1..8})，必須 exact-version 已核定 DOCS_EVIDENCE_BUNDLE；同writer lock、私有固定控制與transfer binding，read-only sealed v6_shared_preservation journal、control digest/revision、ptr/absence與seal，固定pin後續帶pin+offset，任何變動重核。逐頁實際讀回兩份 manifest（完整可見結構JSON、可用revision index JSON），驗證object ID/位置/MIME/version/owner-only/tags、長度與SHA256及讀後metadata/permissions；從真實manifest bytes重新導出image locators、unresolved、structure hash/tabs、revision IDs，與sealed receipt summary逐項相符才建立核定子項分母。未核定圖片/修訂旗標不自動擴權，缺manifest不把未知子項算零。逐項同樣驗證私人子項位置及bytes，分開 MISSING_RECEIPT、WRITE_INTENT_ONLY、VERIFIED_OBJECT_MISSING、PRIVATE_LOCATION_OR_PERMISSION_REVIEW、PRIVATE_BYTES_OR_VERSION_REVIEW、PRIVATE_ACCESS_REVIEW、PRIVATE_BYTES_RECHECKED；限8子項/頁（另2 manifest），不新增收據、不重抓source或跟外部連結、不公開。仍是該次page讀回，不是完整全庫或同一時刻的全頁快照；wholeBundleVerified/currentSourceVerified/attachmentsVerified/revisionHistoryVerified/renderVerified一律false；provider完整歷史與原始上傳證據獨立。大manifest/實際服務預算不足仍可defer，尚無全bundle持久聚合或真實雲端驗收。
- 另加非GAS模組 verify_reading_samples.cjs（固定提交 9f40d9e6648d8240e87d4c816a37d55d7333c9dd，blob 40e7bba9d941baea90eebfa0fcb90c7045364632）。不複製來源原文；固定已在GitHub的三份真實來源blob、完整UTF8 SHA256、bytes、行數及手動明確設定樣本角色profile。實際以GitHub main來源讀回、重算SHA256/UTF8 bytes、在前後版renderer直接執行，最終讀回此verifier再執行3/3。CLI可用 `node tools/novel_sync_v6/verify_reading_samples.cjs <main-snapshot-root>`，需含相同blob的實際checkout，CLI本身未運行。資料：
  - 六輪方九與莉雅原始對話 blob 53d4bfef90fef75cb0a5e197e27fbd70b7244b81；21231 bytes、301行、6 anchors。舊私人renderer同一角色設定0條speaker；新12條（兩個同行標籤各6），逐字還原true，Git headings=6。
  - 三十六輪方九與莉雅原始對話 blob 0d1c5898a67075c4ffc8b2b42dcafb533dbd555b；168943 bytes、2655行、36 anchors，舊72 speaker、新72，逐字還原true，Git headings=36。
  - Backrooms Gemini封存第019章 blob 8455ce1bd0beee46365269f07818363b0ec78bd3；6164 bytes、66行、1 anchor，逐字還原true，Git heading=1。
  - 三份合計196338 bytes、3022行、43 anchors、84 speaker，這是獨立真實來源靜態驗收，不併入1128 mock數，也不宣稱已寫入Drive或Git閱讀版；完整SHA256與來源路徑見verifier。未用真實瀏覽器截圖/渲染。
- 本輪未改V3、Apps Script正式部署、Drive/原稿/Canon/trigger/OAuth/費用。真實共享附件/修訂讀回覆蓋仍0，真實閱讀衍生版生成及瀏覽器render驗收0；真實非空member drive仍缺樣本。下一步38-2：以實際原生結構證據接閱讀投影（多tabs、段落、標題、表格、清單、圖片/未支援元素的可追溯表示；不丟失原文），綁原件版本與收據；閱讀版實際渲染/樣式和防迴圈、bundle全範圍持久差分及大型清冊，依硬閘門接真實隔離雙向、正式部署及全庫實際差分。不要求作者安裝中間候選。

## 歷史第三十七批第二階段 C 固定建置

固定源碼：4c00c7fc6abdbe4f833b29518075414e37483e55。第三十七批第二階段 C：共享 Docs 可見全分頁結構、獨立附件/修訂證據及自動 bundle 工作列、owner-only 非 Docs 私人匯出/原生複本接入、可證明未送出之原生派送終止。V3 正式、V6 PARTIAL、額外 NT$0；尚非真實雲端全庫/閱讀品質/雙向驗收。

| 分檔 | Git blob |
|---|---|
| Code1.gs | a92bc9d0b2f79de54d60d051f92b3358a784fce1 |
| Code2.gs | b2692ddebe3b8d9909980c4ccbcb526c4359724f |
| Code3.gs | 0d96b242cf01f5e9f1805c756b3f3225a44d5e9b |
| appsscript.json | f610f8cb83d35d0b07f314d02e3019483925532b |

固定生成 8fe701bd6765916e1a3657d5e1575fa92ce9e8a4；42模組、1132409 UTF16 units；標準 Code.gs SHA256 223fb8b336b4c7c0354a3a1cc086bf70432164d71fbabe1153d0bba4f59130b4。分檔 UTF16 units（含標頭）101210 / 202527 / 828932。前批標準 hash 6e760d2160db696184eed79a3f61fb070893fe37f1c360b778838aa236011b3d 重新計算相符。實際按 build transform 分組10+11+10+11逐字核對42/42固定源碼與生成（含末端換行）；manifest 與 build 一致。生成寫入後實際讀回完整內容、重組 SHA256、再次執行 verifyV6Generated，1014/1014相關 offline/mock（942前批全回歸＋72新測試：43 sharedNativeEvidence、14 sharedEvidenceBundle、4 sharedPreservation、2 nativeCopyCandidate、7 nativeCandidateTransport、2 nativeCandidateArtifact）。非全部歷史測試、Node CLI、GAS 真實執行或正式部署。中間三個源碼提交分別跑988、1005、1014項，最終真 SHA256 與固定生成讀回已驗證。

## 歷史第三十七批第二階段 C

- 新第42模組 `shared_native_evidence.gs`，沿用既有三重 opt-in、固定私人工作表、同一 writer lock、完整 LIVE inclusive/member 清冊/會員世代、精確 source ID/version/name/MIME/parents/driveId、實際 canDownload:true、排除 managed/control 與 owner-only 目的地；與 native copy 的 canCopy 分開。四類獨立精確 job `DOCS_STRUCTURE`、`DOCS_IMAGE`（item 為實際 API 結構 canonical JSON locator）、`DOCS_REVISION_INDEX`、`DOCS_REVISION_DOCX`（item 為精確 revision ID）。拒絕非 Docs、任意 URL、額外 route、公共授權、同版本同子項跨 scope 重複。來源/授權讀前、讀後、寫前重驗；403/404待核，不推論刪除，quota deferred不吞。
- 實際 Docs all tabs API 結構 JSON 保留所有觀測欄位與文字/巢狀 tabs，去除暫時 contentUri/contentUrl 能力網址並在清單記錄定位及未解析項；沒有編輯權時 Docs revisionId 可以缺省，Drive精確版本仍必須成立。官方確認 SUGGESTIONS_INLINE 未獲觀看建議權限會403，新增只對非quota 403 回退 PREVIEW_WITHOUT_SUGGESTIONS；必須讀回 provider 回報該模式，copy readback 用同一來源 preview 模式；不將不可見建議/評論冒充已保存。結構摘要明列 docsViewMode、suggestionHistoryVerified:false。官方： https://developers.google.com/workspace/docs/api/reference/rest/v1/documents 及 https://developers.google.com/workspace/docs/api/reference/rest/v1/documents/get 。
- 圖片只允許 Docs API 中 inline/positioned imageProperties 的實際 contentUri，限定 googleusercontent.com HTTPS，無 OAuth、無 redirect、外連/原 sourceUri 不抓取；原始回應 bytes/MIME/圖片 signature 與 SHA256 讀回驗證，但它是 provider-rendered image，不承諾原始上傳檔/所有嵌入物。修訂 index 固定實際 Drive revisions.list（空非末頁繼續、重複 ID/游標循環拒絕、16頁/4096項有界）；完整 API 分頁存 JSON 及清單，不冒充完整編輯器歷史。個別修訂經 revisions.get 精確 source/revision 綁定 exportLinks DOCX，限已知 docs.google.com 精確 URL/query形狀，不跟 redirect；ZIP頭/Office diagnostic 分開，package review仍保留有效讀回的原始匯出 bytes。官方 https://developers.google.com/workspace/drive/api/guides/manage-revisions 、 https://developers.google.com/workspace/drive/api/reference/rest/v3/revisions/list 、 https://developers.google.com/workspace/drive/api/reference/rest/v3/revisions 、 https://developers.google.com/workspace/drive/api/guides/manage-downloads 。provider可能省略舊修訂、限制存取/回應/匯出連結；非預期URL、超限或不可取者待核。
- 證據用現有 sealed immutable `v6_shared_preservation` blob journal，獨立 key domain V6_SHARED_DOCS_EVIDENCE(sourceId,version,kind,item)、PRIVATE_SHARED/.../EVIDENCE 路徑、V6_SHARED_EVIDENCE_ 名稱，preallocated blob ID、WRITE_INTENT先寫讀回、PRIVATE_VERIFIED實際精確 location/version/owner-only/tags/MIME/bytes/SHA256；lost response同ID查回不重建，缺失已驗證物件不盲重造。共享 native copy仍不走 blob ID。既有私人 review page接受嚴格 evidence row與重算key，Office/圖片可重新私人 audit；所有 nativeOriginal/attachments/history/render/bundle complete維持 false。artifact view持久ID排除去標記/搬移件，跨lane sharedReceipts碰撞 fail closed，現有 shared seal/ptr/absence/catalog/delta pin自動隨證據日誌變化。
- 新 `DOCS_EVIDENCE_BUNDLE` 精確來源/版本，需 captureImages、captureRevisionExports 兩個獨立明確boolean。無須人工逐一登記已核定版本中的附件/修訂：先輪轉 STRUCTURE、REVISION_INDEX，再只依已 PRIVATE_VERIFIED 的同身分/scope manifest自動展開合法 locator/revision ID，一次一子項；兩個旗標可各自拒絕子項，不阻礙另一類。cursor新增有界 cycle、綁原控制digest/revision，沿用原公平工作列、無額外每檔Property；每4輪兩個manifest＋兩個子項公平輪轉。bundle與同版本明列證據job不能混用；控制變版重置，不能自動延伸批准至未核定的新Drive版本。manifest可讀的事實與實際完整子項保全分開；有界≤4096 each、≤131072 summary、≤8MiB payload，超限停待核。真實 journal mock自動產出四種證據共四份且重跑不複製。未提供全庫實際子項覆蓋/大修訂持久分頁復原。
- owner-only非Docs私人保全接入同 SHARED_PRESERVATION lane之獨立 `sourceScope:"OWNER_ONLY"`，必須 runtime與inventory額外 ownerNativePreservationApproved:true 及固定精確job；限定 Sheets/Slides/Drawings、單一觀察父層、無driveId、完整inclusive snapshot及實際 owner-only permissions。Sheets XLSX/PDF/native copy、Slides PPTX/PDF/native copy、Drawings PDF/SVG；不支援 Drawing 原生 copy、不取代既有 owner Docs/raw lane，不放寬普通公開 route/claims。歷史 receipt仍隔離且標scope，無公開。
- 原生 copy DISPATCHED持久後，若同一執行內確知 pre-call recheck失敗且尚未呼叫provider，寫入不可逆 NOT_SENT/PRE_CALL_RECHECK_FAILED，已知未送出不再觸發未知ID公開阻擋，且同版本不自動重派。既有/真正不確定的DISPATCHED不可用負搜尋假定未送出，仍封鎖公開直至實際ID核驗；無自動解除真正不確定派送。無刪除、手動假造ID或撤銷審核。
- 真實共享/owner-only內容讀取、附件/修訂/原生copy為0；未配置真實表、未上線GAS、未改OAuth/API授權/trigger/V3/Drive/原稿/Canon/費用。下一步38批：先對實質格式及閱讀層與bundle子項覆蓋做可檢驗的差分/核驗，補讀者能實際舒適閱讀的排版、原件/閱讀版分離、版本更新/防迴圈；按硬閘門進入真實隔離雙向、部署與全庫實際差分。仍需真實非空member drive、API權限/吞吐、實際附件/修訂/閱讀render等證據。不得要求作者安裝中間候選。

## 歷史第三十七批第二階段 A/B 固定建置

固定源碼：c3fd00a69db2a017eedb9d7d0618a529bd4437e2。第三十七批第二階段 A/B：共享原生 Docs / Sheets / Slides 複製、保守 API 結構核對、不可確定寫入復原、獨立私人收據及公開授權硬閘門；尚未完成共享附件 bytes、修訂內容或真實雲端驗收。

| 分檔 | Git blob |
|---|---|
| Code1.gs | eed4cca0c4ddb21082d2bed8833658457cb31656 |
| Code2.gs | eda794a581b0fbad911dbd1af26217812e49c9cf |
| Code3.gs | e1f705d95bc28009dd6bed4f6c3e47940d4b0ed2 |
| appsscript.json | f610f8cb83d35d0b07f314d02e3019483925532b |

固定生成 72827861cded0d3fa8d92796bfc684253021d9b2；41模組、1088784 UTF16 units；標準 Code.gs SHA256 6e760d2160db696184eed79a3f61fb070893fe37f1c360b778838aa236011b3d。完整分檔 UTF16 units（含標頭）101210 / 202063 / 785771。前批標準 hash 與中間候選 0bab1869901aefc589d8d5c64d1cfcb8e51adb64b8148d60888adb6e44e17ab6 均重新計算相符。實際按 build transform 10+11+10+10 逐字核對41/41固定源碼與生成（含末端換行）；manifest 與 build 一致。寫入後實際讀回完整生成、重組 SHA256 與執行 verifyV6Generated，942/942相關 offline/mock（792前批全回歸、50 nativeCopyCandidate、13 nativeCandidateTransport、12 nativeCandidateArtifact、2新增 shared blob/native隔離、重新納入73既有原生/格式測試）。77新增、865既有；非全部歷史測試、Node CLI、真實 GAS 或正式部署。

## 歷史第三十七批第二階段 A/B

- `shared_native_candidate.gs` 新增第41模組。既有 `SHARED_PRESERVATION` lane、三重 opt-in、私人固定控制及 exact-version job 授權不放寬；Docs/Sheets/Slides 額外接受明確 `representation:"NATIVE_COPY"`，無公開、Canon、路由權。由同一 writer lock 下的獨立 sealed `v6_shared_native_copy` journal 執行；沿用 transfer owner-only folder/journal folder，不另建立權限。Native copy 不走 blob 預留 ID、download/export 路徑、普通 transfer receipt 或普通共享 blob receipt。
- 真正可複製來源必須有完整 LIVE inclusive/member snapshot、現行會員世代、精確 ID/version/name/MIME/parents/driveId、實際 canCopy:true、共享或非所有者來源及控制未變；排除 managed/control。owner-only 亦有獨立精確權限候選核心與測試，但本輪未接入 owner-only 排程，不冒充已有非Docs private plan。
- 依官方 files.copy，原生 ID 由 provider 建立。持久 DISPATCHED 先寫讀回；回應中的實際 ID 立即 ID_OBSERVED 寫入，即使後續結構/權限/來源版次異常也保留血緣；COPY_READBACK 再固定副本版本、兩份 API 結構 SHA256、當時來源核驗狀態。相同 source ID/version 跨 corpus 不能第二次派送；不接受跨 scope 異身分重試。不確定複製回應只查全 user corpus exact app property，拒絕 incompleteSearch、next token、重複或缺失；已派送絕不盲重建。未知 ID 的 DISPATCHED 會暫停公開 claim freshness/index，直至 ID 復核；若實際未執行且無可驗證 ID，保留待核，尚無無風險自動解除或人工核定流程。已知 ID 即使改名/移動/移除標記仍排除新來源；位置/版本/owner-only/MIME/標記與結構重讀不合即待核。
- REST transport 固定 Docs documents.get includeTabsContent=true/SUGGESTIONS_INLINE、Sheets spreadsheets.get includeGridData=true、Slides presentations.get；檢查返回 ID、Docs 所有巢狀 tabs、Sheets 工作表與 grid data、Slides pageSize/pages；≤8MiB回應、500000節點/100深度、Docs32層限制，不追外部連結、不轉發 token、不跟隨 redirect。精確 API 結構比較僅排除頂層文件 ID、title、revision、URL及臨時內容 URI/URL；內部 ID、動態欄位可能使實際正確的 copy 進入保守差異待核。來源改版/撤權/副本改版時絕不宣稱當前版本一致。Docs viewer 無 revisionId 仍可核對已觀測結構，不意味完整歷史。
- 觀測附件/圖片/連結/嵌入物指標，未保存其原始 bytes；獨立有界 revision index helper 支援空非末頁、重複 ID、游標循環和頁數上限，provider 可能未提供完整歷史，helper 尚未接入私人證據工作列。nativeOriginalVerified、attachmentsVerified、revisionHistoryVerified、renderVerified、nativeBundleComplete 均不因結構相符變 true。原生副本存在/結構 SHA與原生格式完全保全不同。
- artifact view 加 sharedNative 獨立 seal/ptr/absence pin、ID receipts、未知 ID pending count，checkpoint narrow exclusion、已知跨lane ID collision；fresh exact/reuse及delta pin 都隨變化失效。共享 native job 無公開寫入，普通 owner-only public claim 仍原守門並在未知 ID 未核定時 fail closed。私人 `novelV6SharedPreservationReview({nativeCopy:true,bucket:0..15,limit:1..200,after:null})` 固定 pin 收據頁，續頁帶 pin；歷史不冒充當前，nativeCopy 不接受 blob auditKey。runtime health 僅有界 representation 與布林。
- 官方依據： https://developers.google.com/workspace/drive/api/reference/rest/v3/files/copy 、 https://developers.google.com/workspace/docs/api/reference/rest/v1/documents/get 、 https://developers.google.com/workspace/sheets/api/reference/rest/v4/spreadsheets/get 、 https://developers.google.com/workspace/slides/api/reference/rest/v1/presentations/get 、 https://developers.google.com/workspace/drive/api/reference/rest/v3/revisions/list 。API 啟用、授權、真實大型文檔/試算表、內部 ID 重映射、quota/吞吐仍需隔離實測。
- 真實共享/owner-only native來源讀取、copy、附件/修訂內容保全：0；未配置真實工作表或執行 GAS；V3、實際 Drive、原稿、Canon、trigger、OAuth、費用未變動。下一步 37-2C：共享 Docs 結構完整 JSON、可核准附件 bytes、revision index與可用修訂內容私人保全、原生不確定派送安全解除；owner-only 非Docs 私人匯出與原生 copy 正式接入，仍保留公開 gate。再完成閱讀品質與真實隔離雙向、部署及全庫差分。不要求作者安裝中間候選。

## 歷史第三十七批第一階段固定建置

固定源碼：cf6ac83494e31e72fec9b102f3c9b4192240b147。第三十七批第一階段新增共享來源確切版本私人保全、RAW/Workspace 匯出、獨立 immutable 日誌、私人收據頁、Office/圖片讀回核驗及公平 opt-in lane。40個允許模組；生成分檔不是另一份維護源碼。

| 分檔 | Git blob |
|---|---|
| Code1.gs | 134f1cbb2617d2ace10cb2335d4f9b3af911c4a4 |
| Code2.gs | 6c95004e0c74f25ab5997cad1573b9ca82a779dc |
| Code3.gs | 8799c23a3bc09554b6e32014708e389ac97f0a12 |
| appsscript.json | f610f8cb83d35d0b07f314d02e3019483925532b |

固定生成 cd248bdcdc86bff8746177d66b047c150f8f8c14；三分檔讀回按 build.cjs 標準標頭及模組雙換行接合，1041982 UTF16 units，標準 Code.gs SHA256 55454a6267e3baa7582c85678df19d22fb291312d3235fdbc363079b3e984336。生成分檔 UTF8 bytes 101354/200398/744540。第三十六批固定生成重構並重算舊 SHA256 ac6efc038c9fb75e35e4f7d343a1baf4b12111b30c2731c5f97977c0d035c691 相符；經 buildV6 更新，完成初版生成後發現 fresh_catalog allowlist 尚未涵蓋共享日誌，補正並重新建置。最終40/40固定源碼與生成按 build transform 逐字核對（9+9+11+11，含末端換行），固定生成讀回後重新驗 SHA256、執行792/792相關 offline/mock：699前批全部回歸、50 sharedPreservation、5 sharedPreservationRuntime、10 sharedReceiptReview、3新增catalog回歸、重新納入18既有Office package及7既有binary stage測試。共68新增、724既有；非全部歷史測試、真實 GAS 或部署驗收。

## 歷史第三十七批第一階段

- 既有 owner-only transfer/native/public claim 路徑不放寬。新增 `shared_preservation.gs`，只在 runtime config 及 inventory config 同時 sharedMetadataApproved:true、sharedVisibilityApproved:true、sharedPreservationApproved:true 且明確配置 `SHARED_PRESERVATION` lane 時使用。沿用既有 transfer private folder/journal folder、root、writer lock、owner-only 驗證及 request budget；不建立新共享權限、不移除原件、不寫 GitHub 原稿、不選 Canon。普通 transfer journal 不接受 shared receipt。
- 獨立私人固定控制 `NOVEL_V6_SHARED_PRESERVATION_CONTROL_BINDING` 使用既有 novelV6FixedControl_ 的 owner-approved fixed digest/private control folder/file 機制，table schema:1、ownerApproved:true、revision、authority:"SHARED_PRIVATE_PRESERVATION_ONLY"、jobs（最多512筆）。每個 job 精確欄位：sourceId、sourceVersion、sourceName、sourceMime、sourceParents（可為[]以處理父層不可見的直接共享）、sourceDriveId（null或實際drive ID）、sourceScope（v6_shared_visible 或與 drive ID 一致的 v6_shared_drive_<id>）、representation、privateApproved:true、publicPlacementRequested:false。禁止 route/額外欄位/重複ID+版本+representation/互相矛盾版本身分；digest由固定控制讀取器導出。每輪一個精確 job、公平持久游標，table revision/digest 變化重置；不依名稱或可見性自行批准，也不自動將舊版批准擴及新版本。尚未配置真實工作表。
- 執行時在相同 lock 下重驗控制、完整 LIVE inclusive/member snapshot（member 需當前 roster generation）、精確 source ID/version/name/MIME/parents/driveId、實際 canDownload:true、確實共享或非所有者來源、排除 managed receipts/tags及控制目錄；讀取前後及寫入前重新核驗，來源移動/改版/撤權/尺寸不符停於 review。403/404 為權限待核，quota deferred 原樣，不推論刪除。RAW byte cap 依既有 transfer binding、最大20 MiB；Workspace export 保守最大8 MiB（官方 files.export 限10MB）。RAW 保留 MIME/原始bytes/安全後綴，不轉換；native Docs TXT/DOCX/PDF、Sheets XLSX/PDF、Slides PPTX/PDF、Drawings PDF/SVG，無 CSV 首工作表冒充全工作簿；folder、shortcut、Apps Script 及其他未映射 native 類型留 review。官方：https://developers.google.com/workspace/drive/api/guides/manage-downloads 、https://developers.google.com/workspace/drive/api/guides/ref-export-formats 、https://developers.google.com/workspace/drive/api/reference/rest/v3/files/export 。
- v6_shared_preservation 以獨立 seal + immutable sharded journal、PRIVATE_SHARED/ private-only 路徑及 V6_SHARED_RAW_ 專屬名稱存放 source identity/representation/hash/bytes/預留objectId；在 create 前寫入且讀回 WRITE_INTENT，使用同一預留 blob ID，寫回應遺失可在後續輪次讀回同一物件，永不無故分配第二個ID。目標需 exact parent/name/MIME/version、own/private、intent/writer tags、owner-only permission、完整 bytes/SHA256；驗證後才記 PRIVATE_VERIFIED。移動、改版、缺失、內容損壞或權限變更均保留歷史並拒絕偽造新 verified copy。來源在寫後變更時僅 historical private proof，非目前來源 proof。預生成 ID 限 blob/create，不用於 Workspace 原生複本；官方：https://developers.google.com/workspace/drive/api/guides/manage-uploads 。
- readV6ArtifactBindings 增加 sharedReceipts 獨立 view（不合併普通 transfer receipts）、精確 seal/pointer/absence recheck、checkpoint narrow exclusion。即使副本移動/改名/標記消失，managedArtifact 以持久 ID 阻止成為新發布來源。共享日誌出現或 pointer 變化使 fresh_catalog exact/reuse pin 及既有 delta pin 失效，不可使用過期授權快取。runtime health 只回 representation 及布林 privateReadbackVerified/currentSourceVerified，nativeOriginalVerified:false；不含正文、ID、名稱或來源路徑。
- `novelV6SharedPreservationReview({bucket:0..15,limit:1..200,after:null})` 私人收據頁，續頁固定 pin，可跨桶固定相同 pin；顯示歷史 intent/receipt，不能冒充 currentSourceVerified 或 nativeOriginalVerified。可在同一固定頁指定 auditKey 重新讀回已驗證的私人 Office/圖片副本、核對 owner-only/location/version/hash/size，執行既有 ZIP/CRC/XML/internal/external relationship/media SHA 或 image signature 檢查；不讀共享原始來源、不執行巨集、不抓外部連結、不寫新診斷記錄，返回即時私人 diagnostic。Office 套件檢查非 native originals/修訂史/完整附件/渲染驗收。預留未完成 intent 不得觸發內容診斷。
- 本輪真實來源內容讀取/搬移/建立保全複本數：0；未配置共享保全私人工作表、未獲真實 GAS 執行或非空 member drive 驗收。開發僅 GitHub 程式/生成檔/交接，正式 V3、OAuth、實際 Drive、trigger、Canon、費用不變。使用既有 transfer 資料夾而非額外共用資料夾是本輪設計決策；普通原件/共享備份 receipt namespaces 嚴格分離。已有 Google Docs native copy/evidence 只屬既有 owner-only pipeline，不能誤算共享 native 完成。新 export 仍需 native original、附件/修訂、實際 Office 套件及閱讀層另驗。
- 下一步第三十七批第二階段：共享 Google Docs 原生 copy 與結構/附件/修訂證據（canCopy 及實際來源核定、非 blob 預留ID、不可確定 copy 結果只能復核不能盲重建），原生 Sheets/Slides 真正格式保存與可驗證限制、原件保全與實際閱讀格式的銜接；檢查現有 owner-only 非 Docs native 缺口並補可獨立驗收的格式保全。之後閱讀品質、真實隔離雙向、正式部署、全庫差分。不要求作者安裝中間候選。

## 歷史第三十六批第二階段固定建置

源碼 f346154951a982c240935a1c8c15c98194afe97d；生成 73c401bff47445c79d6f224f611cf9b4d1ac97c6；含說明 ebb9ff7b5d0dd1e3bf583d7ea3bba519cff8ca8a。39模組、989663 UTF16 units、SHA256 ac6efc038c9fb75e35e4f7d343a1baf4b12111b30c2731c5f97977c0d035c691、699/699相關 offline/mock。

## 第三十六批第二階段（歷史）

- 官方依據：https://developers.google.com/workspace/drive/api/guides/enable-shareddrives 、https://developers.google.com/workspace/drive/api/reference/rest/v3/files/list 、https://developers.google.com/workspace/drive/api/reference/rest/v3/changes/list 。新增 v6_shared_visible 獨立 ledger，corpora=user、includeItemsFromAllDrives:true、supportsAllDrives:true、不限制既知工作區或 sharedWithMe 旗標，完整非垃圾桶 metadata 清冊。Changes 使用 user start token、restrictToMyDrive:false、includeRemoved/includeCorpusRemovals；保留既有 inventory_user 與各 member drive scope，不混游標、不把跨清冊觀測推論成直接權限。LIST→REPLAY→LIVE，LIVE 非末頁 CHANGE_REPLAY；空非末頁、invalid/incompleteSearch、無法解析 change、失效/循環 token、控制變動都有 fail-closed 行為。drive membership event 使 visible corpus rescan，保留歷史。空末頁使用綁 immutable manifest 的 cursor sidecar，避免自生 checkpoint 迴圈。scope page token hash 上限2048，超限重新盤點/待核。
- CORPUS_REMOVAL_WITH_FILE_METADATA、CORPUS_REMOVAL_REASON_UNKNOWN、TRASHED_OBSERVED 分開保留；移出該 corpus 不推論全域刪除或目前絕對無權限，重新觀察以新 metadata 記錄，舊 manifest 保留。新 visibility checkpoint 只在既有精確私有 writer/scope/parent/name/MIME/owner-only 條件與 sharedMetadataApproved 成立時排除，foreign/shared/spoof 保留。未擴大 owner-only public claim grant，verifyV6ClaimFreshness 原 guard 不變。
- runtime 及 inventory config 同時 sharedMetadataApproved:true、sharedVisibilityApproved:true，runtime lanes 可加 SHARED_VISIBILITY。SHARED_INVENTORY 與 INVENTORY 原 lane 各自獨立公平排程，75秒/150 drive/80 blob 等原預算不增加，無新增 OAuth。health 只保留 revision/phase/snapshotObserved/freshWholeScope:false，非完整即時觀測，不含路徑、ID、正文。
- novelV6SharedVisibilityReview({bucket:0..15,after:null,limit:1..200}) 在既有 owner-only 私人 storage/lock、固定 config/roster/ledger heads/sidecar 下讀取每個選定 scope 一個已驗證 shard。以 exact file ID 合併，保留每 scope 的版本/name/mime/parent/driveId/shortcut/originMeta/epoch/可見性與移除證據；相同內容 metadata 可標 MULTI_CORPUS_SAME_METADATA，版本或其他 metadata 不同則 METADATA_CONFLICT_REVIEW，不等於 byte equality；歷史/撤權 scope 不作現行有效觀測，部分 snapshot 明標未完成。非會員名冊但 inclusive corpus 可見的 driveId 另標 VISIBLE_OUTSIDE_MEMBER_ROSTER；無完整 roster 則 VISIBLE_ROSTER_UNCONFIRMED。folder/shortcut/managed tag/共享或不確定來源全部留在私人分類，所有 row publicAuthorized:false/contentReadAuthorized:false，標記不等於有效 receipt。
- 回傳 bucket pin 和跨16桶 snapshotPin；續頁必須原 pin，換桶可固定 snapshotPin，任一 pointer/sidecar/config 當輪改變拒絕，16桶相同 snapshot 的 exact ID 不會重複計數。每份 join 最多16個 member scope 加 user/visible；超過回 scope limit review 並提供固定 rosterPin 續頁名單，可明確選 driveIds 子集；子集 unselectedMemberScopes 非零，不能將不同子集簡單相加冒充全域去重。無自動全庫跨群組累計，沒有真實配額量測。報告保留父ID與根位置提示；完整深層路徑仍沿既有清冊/後續 AI 讀取，非新自動路由。
- novelV6SharedVisibilityProbe({id,bucket,after,limit,pin,snapshotPin?,driveIds?}) 限該固定私人 review 頁實際出現的 ID，以 Files.get supportsAllDrives 真實 metadata，核對 ID/版本/位置等、capabilities canDownload/canCopy/canListChildren（未知保留null）；403/404 回 ITEM_ACCESS_UNVERIFIED / UNKNOWN，quota deferred 保留，非全域刪除證據。不抓內容、不讀完整 permission list、不新增授權、不自動公開/搬移。
- 真實只讀 connector：Stingray list_drives 再回0；sharedWithMe=true、trashed=false 的 metadata-only 類型查詢回 document 21、folder 3、image 0，三類各無下一頁。這是限定類型觀測，不能宣稱全共享清冊24項或 GAS 權限等價。沒有真實非空 member drive/共享來源寫入或完整雲端驗收。
- 新 verify_isolated.cjs 可用 `node tools/novel_sync_v6/verify_isolated.cjs [expected Code.gs SHA256]` 在完整 repo 核對本地 build、三分檔順序/固定 source header、SHA256、manifest 及本輪相關 suite。實際本輪在 connector JS V8 runner 使用同一個 verifyV6Generated 函式，非已執行 Node CLI。未安裝中間候選。
- 下一步第三十七批：收束全庫格式與保全缺口，先按 shared review/probe 及既有 route/claim/transfer authority 查清可獨立核定的共享來源私人保全（明確實際下載/複製權限、來源版本/位置與私有目標讀回；不能以 metadata 或僅共享可見性授權公開），同步盤點 native/Office 既有能力及缺項，優先實作實質格式保全/證據，不增加理論快取。之後閱讀品質、真實隔離雙向、正式部署與全庫差分。V3、實際 Drive、Canon、trigger、OAuth 及費用均未修改。

## 歷史第三十六批第一階段固定建置
源碼 1f7cac45c9432bf270f6272eaca1c865f6b4b97e；生成 51c84822123a47b9dac3373e7fb9cf3292b0948d；含說明 f1d86a2887bb2285e8094861c212531ab8a317d2。38模組，947900 UTF16 units / SHA256 71c16cd71b8faa09f5c5de3b1a27fab8cecacca8bc5f202538d4555998035666，645/645相關離線/mock。Code1 27dfe59739aed66d77d320ebe42058472f70202c、Code2 a5ed71f9241626c0016f43df6149cdf1bb91aa23、Code3 da4e2f65236df77fa78764fb488ecd1df7ae8905。

## 第三十六批第一階段（歷史）

- 依 Google Drive v3 Shared Drive 支援文件：https://developers.google.com/workspace/drive/api/guides/enable-shareddrives 與 https://developers.google.com/workspace/drive/api/reference/rest/v3/drives/list ，各名冊可見 Shared Drive 以獨立 corpora=drive、driveId、supportsAllDrives、includeItemsFromAllDrives 查詢 metadata，先取得各自 start token，完整 LIST 後 REPLAY 才進 LIVE。名冊每輪完整分頁（含空非末頁）、逐硬碟公平續跑，每個 lane invocation 一個名冊或 scope 步驟，無額外預算。不可把名冊會員可見範圍當成所有被單獨分享的檔案、網域可見資料或完整 Drive 權限證明。
- 明確雙重 opt-in：runtime config 及 rule inventory config 同時 sharedMetadataApproved:true，runtime lanes 增加 SHARED_INVENTORY；沿用既有 isolated writer、root、transfer/placement binding、owner-only 私人 inventory folder 和 writer lock；預設不啟用。不變更 OAuth、正式觸發器或 V3。既有 USER_CORPUS_ONLY claim guard 完全保留；名冊非空仍阻擋依賴零 shared roster 的 owner-only 公開授權，這是本階段保守待核而非完成全庫合併。
- v6_shared_roster / v6_shared_drive_<id> 持久 namespace；只排除本 writer 精確私有父層、scope tag、名稱、MIME、非共享 owner-only checkpoint，且 inventory opt-in 成立。Shared Drive 原稿、仿造 tag、共享或外部物件不因名稱或標記而被排除。名冊不完整、cursor cycle、scope 不一致、不完整搜尋不能冒充完成；離開名冊保留舊 ledger，重入以新 membership generation invalidate/rescan；403/404 顯式 access review，其他 scope 仍可輪轉；遇失效 cursor/變更事件重新盤點，保留歷史。控制變動拒絕推進 pointer。LIVE 但 nonterminal changes 明確標 CHANGE_REPLAY。
- novelV6SharedInventoryReview(driveId,{after:null,limit:1..200}) 為明確核定的私人 metadata 讀取入口；後續頁固定 rosterRevision/inventoryRevision。回報深層父層與未觀察祖先、folder、shortcut、MANAGED_TAG_REVIEW、SHARED_SOURCE_AI_REVIEW、不可用歷史；不將 tag 當有效 receipt，不推論路由、不讀正文、不自動搬移、不公開。snapshotObserved 僅既存觀測狀態，freshWholeScope 一律 false。健康資訊僅有 round/rosterComplete/observed/historical/live/review 數字及狀態，不含路徑、ID、正文。scope 盤點本身只使用既有私有 storage 寫入，沒有共享來源寫入。
- 真實只讀觀測：Stingray Google Drive connector 的 list_drives 本次回傳 drives:[]；僅該帳戶當時可見名冊，非 GAS 同授權/完整共享檔案證據。未獲真實非空 Shared Drive 測試樣本，未修改實際 Drive 資料、部署、授權、Canon、費用。
- 限制：名冊持久上限2000個歷史/現行項目、256個非末頁 token hash、scope 分頁512個 token hash（達限停/重掃，不默默截斷）；每輪仍有名冊與 ledger 私人 checkpoint 成本，真實 quota/時間未測。私人 metadata review 目前整份讀取固定分片後做 bounded report；非完整 shared content/representation/route/claim、單獨分享項、全庫差分或閱讀層驗收。下一階段應查 user corpus includeItemsFromAllDrives:true 的單獨共享項與名冊覆蓋的交集，保留獨立可見性/來源血緣、核對無權限項/已管理物件，禁止以合併清冊直接升格公開授權；其後 native/Office、閱讀品質與真實隔離雙向驗收。不要安裝中間候選。

## 歷史第三十五批固定建置資料
源碼 80c09335328a7dc4ee8971577c34a849ecea2ca4；生成 06caf5eea09f76c7a6f1c16e92edc5cfd150af6a；含說明 81bad79af60100f5e92fb772f9c5d5ff686d6783。三分檔 blobs 3d1c370104827b48fdbc5b479dba5529e30dca7a、c7302f644916657d328e4a56a98fda9c880f2fdf、7bb6973f4eb9df13dc732cd8f35e4c7a52870ed8；37 模組、920110 UTF16 units、SHA256 29d439ce26d3a93ee8fd436b920b3b27e1b512d8787754115304f91739b355c1。本輪另由固定生成重跑全部580項皆通過，4個變動模組比對去除 build 所移除 Node exports 且忽略末端空白後一致。

## 第三十五批第二階段（歷史）

- driveBatchSize、mirrorBatchSize 預設1；整數1..4，超過1須 workIndexEnabled:true。DRIVE 若 publicWritesEnabled:true 強制回單筆，不能以私有批次跨 Git 公開寫入。MIRROR 為私人鏡像。BYTE_AUDIT/FRESH_COVERAGE、其他 lane 不變；不增加既有時間及服務呼叫預算。
- v6RunWorkBatch 使用原單筆 novelV6RunLaneOnce_、實際 pipeline、journal 和工作索引。逐筆重新讀控制、候選及授權、實際來源/目標、收據與索引；每筆先保留原 reservation/ATTEMPT_PENDING，完成既有讀回及 queue.finish 才增加 settled。verified 指當輪原有 pipeline 私有保全/正確鏡像證據，不等於全庫、公開或原生格式驗收。已驗證的 stage 可獨立存在於尚未完成索引的工作，不能提前宣稱批次已結算。
- 批次固定 runtime/inventory/控制 binding properties 與 jobs digest；MIRROR 另固定整個 Git head，實際控制及提交索引前再驗。DRIVE 自動發現重新查完整現行清冊，未追上即停止；index refresh 獨立執行，下一輪才可派工。MIRROR 沿既有有期限的持久候選 cache，可在 head/policy 不變時重用發現結果。每筆不得盲用上一筆快照；設定、Git、權限、讀回、配額、碰撞或不確定寫入異常停止，保留已提交工作及未結算預留，後續按舊持久規則恢復。不在批次內重試不確定寫入。已嘗試 key 僅在同次 invocation 排除，完整候選清冊與分母不變。
- 既有 privateRead/mirror control 加 runtime config 現行核對，鏡像 source/folder 路徑重核仍保留。健康狀態 workBatch 僅 limit/attempted/settled/verified/lastStatus/stop，驗數值及狀態；一般 lane 輪轉、冷卻與預留不變。
- checkpoint_store.js 新增 withPinnedManifest：限同一 store instance、同一排他寫入鎖 callback，第一次完整摘要核驗後重用 manifest，前後確認 exact pointer；每次選定 shard 仍實際讀取、摘要核對及身份驗證；自身成功提交後只接受已讀回的新 manifest，跨鎖丟棄，不快取 shard bytes、不跨 invocation。transfer_journal、placement_journal、workIndex 已接入；舊 V5 預設行為未變。未阻止不受同一 writer lock 約束的外部修改，跨鎖重新驗證。
- 實際核心＋mock：四份私有保全及四份鏡像皆獨立結算；鏡像4筆只發現候選一次。失去第2筆 create response，保留已建立物件與持久 intent/預留，重開不再建立同一物件。版本變更、撤權、預算、清冊重整、未結算收據、重複派工、已完成 recheck 等23新測試；鎖內 manifest 10、runtime health 3 新測試。
- 暖啟動 checkpoint get 計數（未含其他 provider calls）：DRIVE 新49→34、既有32→25；MIRROR 新76→54、既有37→28。冷啟動含初始化分別65→50及89→67；持久物件寫入數不變。實際 Drive/Blob 配額、延遲、控制讀取、完整清冊/receipt 成本另計；既有80 blob限額下多筆新增仍可能只完成一筆，四筆為上限而非吞吐保證。沒有真實 GAS 驗收，不提高配額或額外費用。
- 下一批回到全庫缺口，優先查 shared Drive 實際範圍及 metadata/權限鏈路，再處理 native/Office、閱讀品質、真實隔離雙向驗收與正式部署門檻。勿無限增加 cache 取代真正驗收；不要求作者安裝中間候選。

## 第三十五批第一階段（歷史）

- byteAuditBatchSize 預設1，明確設定整數1..8 才允許多筆；未增加現有75秒合作式預算或服務呼叫限額。僅適用 BYTE_AUDIT，FRESH_COVERAGE 仍為獨立固定快照桶統計，DRIVE/MIRROR 實際寫入不套用此唯讀批次。
- v6PrepareByteAuditSelection 在一次 invocation 驗證、排序同一份現行候選目錄；沿既有公平游標派工，同批次排除已成功提交鍵，review pool 用完則選 all。單筆模式100次派工與舊選擇器逐項對照一致。無新的跨 invocation 快取授權或私有 scope。
- v6RunByteAuditBatch 每筆先讀回現有 journal head/前筆證據，預留服務呼叫與時間，再依既有 verifier 實際讀回當前來源/Git/stage/mirror；每筆仍具獨立 witness、固定控制、完整清冊 freshness、artifact seals、Git head、實測版本/位置/權限及 guard。原 record/indexRef/cursor 的原子 head 提交與讀回維持，提交成功才增加本輪計數及排除鍵。歷史測量可在後續公平輪轉重測；不保證跨 invocation 永遠不重複觀測，亦不承諾被中斷工作必為下一筆，但持久 cursor 不會因未提交工作而前進。
- 批次遇輸入變更、權限撤回、預算/配額不足或不確定提交立即停止，不重試不確定寫入；已確認提交前綴保留。首次工作就發生 deferral 仍沿用舊例外；部分已提交則回 BYTE_AUDIT_BATCH_DEFERRED 或 BYTE_AUDIT_BATCH_REVIEW_REQUIRED，保存已確認計數與適用 retryAt，後續由排程讀回持久 head。孤立未發布私人證據物件不具有效權威。
- runtime health 僅保留有界 limit/candidates/attempted/committed/measured/reviewed/firstSequence/lastSequence/stop；檢查連續序號、計數總和、允許停止原因；無路徑、ID、witness 或內容。正常公平 lane 讓位及 provider cooldown 保留。
- 合成四筆核驗：同一份準備目錄，4次 reserve、4次獨立提交、12次 record guard、四筆獨立索引及序列歷史 4→3→2→1；不是實際 GAS 耗時或保證8筆都能在預算完成。19個批次核心測試、3個 runtime 測試新增；含首筆/中途 defer、輸入變更、撤權、重開、審查結果、空候選、小候選池、重複鍵、隱私。未部署、未修改正式V3、原稿、Canon、實際Drive/trigger/授權或費用。
- 下一階段研究 DRIVE/MIRROR 持久 workIndex 有界批次，寫入會改變 receipt/清冊/Git，因此不可直接重用唯讀批次的舊快照；每筆重驗、保留 reservation、逐筆完成與不確定寫入停止，優先安全且可恢復的階段。仍需真實隔離雙向、格式、共享範圍及正式驗收。

## 第三十四批第二階段（歷史）

- checkpoint store 的 loadFromHeader 只接受同一 store instance 已驗證的 header token，內部固定不可變 manifest；前後核對 current pointer，完整16分片仍逐一讀取、驗身及核對 digest；read-only inventory adapter 禁止 transaction/transactionKeys/advanceEmpty。整次清冊載入從18物件讀取減至17（含1 manifest+16 shards）。不使用跨 invocation RAM/CacheService、不省略任何當輪分片權限或內容核驗。
- readV6ArtifactBindings 持有各 journal head/seal 的固定觀測值，claim freshness 前後重核，變動直接拒絕，不依靠舊 receipt 授權；仍完整讀取各 journal 收據與驗證當輪 private folder。
- freshCatalogEnabled:true 且 freshCatalogShardIdentityEnabled:true 時，額外 cache reuse pin 以全部16個清冊 shard SHA256、epoch、現行 artifact exact pins、policy、Git head 綁定。完整清冊和 provider freshness 已獨立核對，才允許 cache HIT；標頭/游標變動而 shard bytes 完全相同可重用候選，不會延長既有到期時間。任何分片、epoch、收據 pin、policy 或 Git 變動失效。原精確 manifest-based catalogPin 仍用於 coverage snapshot context，不能以 reuse pin 代替當輪核驗。20 個合成 header-only revisions：20 HIT、40 cache object reads、0 次額外候選/樹重建；不代表整輪零 provider calls。
- freshCandidateProjectionEnabled:true 時，BYTE_AUDIT/FRESH_COVERAGE 使用 candidatePlan：保留 DRIVE_REPRESENTATION、GIT_PATH 兩種派工需要的最少欄位，仍建立全局 claim、碰撞、未解決 route、完整狀態 counts/kinds 與 metadataRows；不保留或排序其他診斷列，不計算僅供完整報告顯示的已確認衝突版本及封存數、完整 alternate 路徑清單。完整 AUDIT 報告原樣保留，發布器明確拒絕 projection。候選 catalog 重驗分母、kind 與 status sums；任何少列/多列或不符分母拒絕。
- 同一 invocation 的 candidate planner 與候選生成器透過確切 plan/snapshot/tree/core/format/table 身分共用 folders/git/stages，無跨輪權限或索引重用；新 health 欄位 reportRows、metadataRows、reportMode 僅計數/狀態。
- 合成歷史偏多案例：1004→2 保留列，108821→1068 UTF16 chars；合成1000原稿、1000 stage、1000 mirror、1000歷史、1000 Git 路徑（5000完整報告列）：2000投影列，2384344→409709 UTF16 chars（減82.8%），完整分母仍5000。這是報告保留/序列化量，不是實際 GAS 速度、記憶體峰值或 Drive 計費。未變更 stage 原件、Canon、授權、正式 V3 或 trigger。
- 仍需完整讀當輪清冊、receipts、全局 claim/report 判定與候選枚舉；不宣稱端到端 O(changes)。不為理論局部化而額外複製大量收據、削弱當輪 storage identity 或全庫分母。下一階段轉向持久批量候選及有限時間續跑、shared/native/Office 缺口、真實隔離雙向實測。所有新快取/投影 flag 預設未啟用；不要求作者安裝中間候選。

## 現有入口

- novelV6RuntimeTick：單次一個公平輪轉lane，INVENTORY、LEGACY、DRIVE、MIRROR、GITHUB_READING、NATIVE（須另初始化及核定）、AUDIT（須獨立核定及初始化）、BYTE_AUDIT（須獨立核定及初始化）。
- novelV6RuntimeHealth：讀取小型健康紀錄及匹配trigger數，記錄未完成/失敗/冷卻/中斷；lastNonReview只是最近非待核狀態，不是全庫驗收。
- novelV6RuntimeInstallSchedule：只在獨立writer明確核定scheduleApproved、intervalMinutes為5、10、15或30及enabled時建立自己的trigger；不刪除或變更V3觸發器。

### 第二十九批舊映射採納與錯位修復候選（仍未部署）

- 第一階段的 novelV6LegacyReviewPreview(path) 保持單路徑唯讀；正確位置同 ID、同歷史 blob 且原始位元組重新核驗相符，既有 MIRROR 可採納私人收據而不重新傳輸。
- 第二階段新增 novelV6LegacyRepairCandidate(path)：須另核定 runtime config 的 legacyRepairApproved:true（亦需 auditApproved、byteAuditApproved、legacyReviewApproved），舊映射匯入完成、核定 MIRROR 工作、完整清冊及現行封印；只把精確錯位原始位元組證據寫入私人 placement journal，回傳 candidateKey，不建立鏡像副本。
- novelV6LegacyRepairStep(path,candidateKey) 須另在原有私人固定 jobs 控制 JSON 加入 legacyRepairs:[{path,candidateKey,createOnlyApproved:true}]，同一路徑不得重複；依原固定控制流程重新核定 digest。僅批准該精確候選；原件、目的位置、Git head/原始 blob、版本、權限或控制變動均停止。不能以一般 MIRROR 核准取代。
- 每路徑一個持久 intent、預留新 ID，先保存 dispatch 再 create-only；保留舊件，不移動、覆蓋、刪除或寫公開 Git。建立回應僅為 pending，刷新 INVENTORY 後重新執行精確 step，核驗新 ID、位置、標記、原始 bytes、原件仍在原位，原子記錄收據及新鏡像對應。若已派送但物件不存在，保留待核而不盲目重試。已完成收據歷史查詢不冒充當前 fresh proof。
- 預留修復 ID 即使失去標記仍由封印清冊識別為受管理物件；原生/包裝格式差異不自動修復。沒有自動排程修復、真實雲端搬移或全庫修復驗收。控制、預算及實際 Drive 競態仍須隔離測試；不要安裝本中間版本。

### 第三十批 V3 包裝及 native 文字表示核驗（診斷，不授權）

- representation_audit.gs 依固定 V5 mirror_raw_audit.cjs / mirror_readback_audit.cjs 的已知 V3 八行標頭，核對 repository、原路徑、blob、commit 宣稱、URL、authority、marker；原始 bytes 不去 BOM、不轉 CRLF、不去尾端換行。只對實測 Git blob 與 payload 逐 byte 相符給 WRAPPED_PAYLOAD_BYTES_EXACT，另存完整包裝、標頭與 payload 的 SHA256/長度、payload blob。標頭的 commit 仍只是宣稱，未獨立證明歷史 commit/path。
- BYTE_AUDIT 的 MIRROR 原始 bytes 差異可附 formatEvidence；native Google Docs 的私人鏡像 TXT 匯出另需 runtime nativeMirrorTextAuditApproved:true、核定 MIRROR 工作及既有 audit/byteAudit 授權、owner-only 與路徑/版本重驗。nativeMirror 與 raw mirror 欄位分立；native export 僅 BOM/CRLF 與空白行的文字診斷，保留各非空白行文字與順序，不證明原生內容、排版、圖片、附件、修訂完整。ROUTE 的 NATIVE_TEXT 亦可附表示證據。
- Legacy preview 可顯示同 ID 舊包裝/原生表示診斷；legacy 修復候選與既有修復執行器仍只接受原始 bytes 精確相同，沒有新增採納、轉換、修復或公開授權。BYTE_AUDIT 私人歷史記錄可保留新證據，health 僅回傳狀態與 export measured 旗標，無內容。無真實雲端重測；原有私人 V3 真實案例只作歷史參考。

### 第三十一批 最新證據索引與固定快照覆蓋統計（診斷，不授權）

- fresh_index.gs 以256個固定雜湊桶保存每個工作最後一次觀測指標及獨立歷史 record ref；更新僅讀寫相關桶與manifest，再由原 byte-audit head 一次發布新歷史紀錄、cursor及indexRef。原有無索引的歷史仍可讀，但不假造job witness、不自動回填為已核驗。孤立未發布物件不具有效索引權限。
- job witness 綁定來源ID/version/表示/path、Git head/blob、鏡像實際ID/version/父路徑、來源/保全/鏡像祖先metadata及現行policy pin（完整配置、核定jobs digest、路由seal、limit與excluded）。量測的鏡像/保全物件必須與當前清冊吻合；新版本、政策或位置變動視為STALE。最新指標可被後續REVIEW取代，舊一致證據留在歷史，不冒充現在仍一致。
- novelV6FreshEvidenceLatest(jobKey) 依 SHA256(JSON.stringify(["MIRROR",path])) 或 SHA256(JSON.stringify(["ROUTE",sourceId,representation])) 查最新歷史紀錄，不重新讀原件、不宣告當前一致。novelV6FreshCoverageLatest() 查已保存的覆蓋統計（currentCatalogRechecked:false），須另核定 freshCoverageApproved:true。
- novelV6FreshCoverageStep() 或 opt-in runtime lane FRESH_COVERAGE 需既有audit/byteAudit授權及 freshCoverageApproved:true，固定jobs/路由/當前清冊/主分支head/metadata snapshot。每次預設16個桶，可設 freshCoverageBucketsPerStep 為1至16。固定index generation跨輪累計；新index可繼續生成，不混算；完成後若index已更新，下一輪重新統計。若catalog snapshot改變則重開；當前核驗證據查不到、過期、差異、原生匯出一致、包裝payload一致、原始byte一致等分類分開，route的stage另計，未核准的route/git paths另計。
- coverage complete只表示固定snapshot的桶統計完成，indexAdvanced顯示是否已有更新；freshReadbackNow永遠false。分母為當前核定工作與library audit metadata rows，不是共享Drive或未知來源全庫證明；無新增寫原件、發布、修復或原生完整性權限。
- 此次仍每輪重讀完整清冊/plan，覆蓋統計需全metadata fingerprint；單項核驗僅生成當次job witness，覆蓋桶只對已索引工作生成witness，未做真實GAS quota/效能測試。每次索引更新新增immutable物件，長期儲存成長及容量上限待量測，不自動清除歷史。

### 第三十二批 固定快照候選目錄重用（opt-in，仍須完整權限重驗）

- fresh_catalog.gs 將核定ROUTE/MIRROR工作、鏡像報告必要ID/count及分母持久保存；只在完整已讀回的清冊manifest指標、各相關artifact manifest/seal、epoch、Git head及policy pin完全一致時重用，避免重取完整Git tree及重算library plan/自動工作候選。空cursor sidecar更新不改immutable manifest，允許重用。任何影響輸入的manifest變更保守重建，不自稱逐項增量。
- runtime config freshCatalogEnabled:true 才啟用，freshCatalogMaxAgeMs預設21600000（6小時），允許60000至86400000；到期即重建，時計倒退亦失效。immutable manifest及最多8頁、每頁768Ki UTF16 chars，獨立小head，存於已封印v6_byte_audit私有namespace；核定/快照變動、CAS失敗不發布；超出容量繼續原全量候選路徑（BYPASS_CAPACITY）；有效期內損壞的快取fail closed，不靜默視為成功。
- BYTE_AUDIT / FRESH_COVERAGE使用同一目錄，健康狀態記錄catalogStatus；coverage固定metadataSnapshotDigest改用經完整驗證的catalog pin，避免全清冊再序列化雜湊。所有實際逐檔核驗、固定控制檔讀取、完整claim ledger/receipts讀取、provider changes/roster guard、實際版本與bytes核對維持。沒有新增資料寫入/公開/修復授權。
- readV6ArtifactBindings(withReceipts) 從原先header+full重讀manifest改為一次完整讀取（mock一份journal 18→17 object reads），回傳精確catalogPins並核pointer未變動。20次相同合成快照測試中，候選目錄讀40物件、tree/plan重算0次（僅純核心mock，並非GAS配額實測）。
- 仍需每輪載入完整claim ledger和artifact資料並重驗，目錄未命中仍全量規則重算；cache pages會增加私人不可變checkpoint量，長期容量、cache hit實際比率和GAS效能未測。後續須做真正差量claim/工作目錄更新與低成本完整校驗，不能把本次視為完成全部效能優化。

### 第三十三批 差量路由與 Git 子樹讀取（opt-in，保留全局碰撞核對）

- freshDeltaCatalogEnabled:true 啟用於 BYTE_AUDIT/FRESH_COVERAGE 的候選目錄重建；若第三十二批整份候選目錄已命中則不必再進入差量路徑。freshDeltaCatalogMaxAgeMs 預設21600000（6小時），可設60000至86400000。freshDeltaGitMaxChangedTrees 預設24，可設1至64。
- delta_catalog.gs 僅重用純 route/format 結果，逐檔 fingerprint 包含完整來源metadata及完整可遍歷祖先鏈（含缺失祖先識別）；跨輪policy/epoch/artifact manifest變更全量失效，移動/改名/版本/權限變動重算相關來源，父層變更失效其相關子孫，循環或不可穩定解析的祖先直接使用原演算法。完整當前claim圖、路徑與章號碰撞、未解決route、權限/managed artifact判定、stage及baseline、候選與統計仍重新組合，從不重用舊claim授權。
- delta_git_tree.gs 每輪重新讀固定head commit，root SHA相同直接重用既有完整樹，否則沿變動目錄非遞迴讀取，僅在相同路徑及相同tree SHA時重用子樹；完整輸出仍驗父層與唯一path、type/mode/blob/size。變動目錄超過限制或深度過大回退完整recursive tree；truncated、錯SHA、結構不合法與損壞checkpoint拒絕。新增/移除不擅自判定為改名。
- 兩個快取各採16個固定雜湊桶、每桶最多768Ki UTF16 chars，immutable物件及獨立head，存既有封印v6_byte_audit私有範圍；只發布變動桶，無變動不新增物件，增量更新不延長完整重建期限；capacity bypass當輪使用已計算結果，權限/快照/CAS失效不發布。健康狀態僅計數與狀態碼（deltaMetrics），不含原始路徑或內容。
- 合成1,000來源修改1份，純路由及格式各重算1、重用999；完整library report及候選job與獨立全量演算法逐項一致。測試亦涵蓋新章節碰撞、原生伴隨、父層、權限、刪除/不可用、managed artifact、Git blob及子樹變更、完整回退與持久安全。首個測試fixture誤用chapter layout的descendants preserve（原規則僅plain允許），未通過，已依規格改用獨立plain rule再測通過。
- 限制：每輪仍讀完整現行清冊與憑證，差量判定採metadata fingerprint而非僅消費Drive change IDs；全局claim圖及報告仍重組，這是分階段差量化而非O(changes)端到端全量消除。差量快取分片的讀寫及指紋計算有成本；GAS quota、實際節省、長期儲存及隔離雲端尚未實測。未改正式V3、來源、Canon、Drive、trigger或實際授權。

## 安裝前必要條件（本輪不安裝）

1. 專屬隔離Apps Script專案、全新私有控制及儲存資料夾、核對root/writer/物件ID、Advanced Drive v3、必要API/OAuth；不得混用正式V3狀態。
2. 私有Script Properties與owner-only固定控制檔：NOVEL_V6_RUNTIME_CONFIG、NOVEL_RULE_INVENTORY_CONFIG、NOVEL_V6_RUNTIME_JOBS_BINDING、NOVEL_V6_LEGACY_INDEX_BINDING、NOVEL_V6_ROUTE_TABLE_BINDING、NOVEL_V6_SCOPE_POLICY_BINDING、NOVEL_V6_GITHUB_READING_BINDING。需逐項審核並建立對應封印；缺失時應停在待核。NOVEL_V6_GITHUB_TOKEN只在私人環境提供，不能放GitHub。公開寫入另外受publicWritesEnabled及各獨立授權控制，隔離首測應關閉。
3. Runtime config目前採schema欄位revision、writerId、isolated、enabled、initializeHealth、lanes、bindings.transfer/placement/git。jobs binding是固定SHA256及byte count的私人JSON，schema=1、ownerApproved=true、revision、jobs陣列。DRIVE jobs需精確sourceId/sourceParentId/sourceName/privateApproved/representation/privateOnly；MIRROR需path/mime/privateMirrorApproved；GITHUB_READING需sourcePath與獨立閱讀政策。實際來源版本由執行時讀取，不從job的舊版本盲信。
4. 先進行無公開寫入的有限測試，再檢查初始化順序、租約與配額、中斷恢復及真實舊索引採納。固定快照遷移閘門未完成前不可開啟鏡像寫入。

## 限制

75秒合作式預算，每次先預留120秒，正常結束依實際耗時加5秒且至少10秒結算，中斷保留原預留；每日3600秒為本程式保守額度，並非Google官方配額或硬中止保證。catchUpLegacy=true時未完成遷移有3個輪轉slot，預設批次128，普通64；可用明確核定5/10/15/30分鐘間隔。仍需真實配額與吞吐測試。

此候選仍需核對真實GAS配置、各模組初始化/共享鎖與provider交互、來源授權和所有managed artifacts、共享Drive範圍、自動job實際配置、已完成工作與優先級增量索引、真實雙向讀回與錯位修復、原生及附件保存、閱讀分卷及自動索引、實際trigger/配額、全庫差分。Native、metadata audit及獨立逐檔fresh byte audit已接入候選lane；private HTML、全庫fresh證據匯總及其他未完成範圍仍需整合或驗收。不可視為部署就緒的正式全庫同步器。

本機可從固定源碼提交用 Node.js 執行 `node tools/novel_sync_v6/build.cjs <新輸出目錄>` 生成單檔Code.gs、manifest、import JSON與SHA256證據；本輪因工具限制採三分檔組合實測，未在Node環境真正執行CLI。任何新的源碼修正均需重新建置，不直接修改生成檔。

## 第二十二批：核定範圍自動工作

固定私人 jobs JSON可額外包含 autoDrive 陣列：每條 {routeKey,routeRevision,privateApproved:true,publicPlacementRequested:boolean,representations:[RAW/NATIVE_TEXT/NATIVE_DOCX]}。僅從完整、現行user盤點及空shared roster核驗生成，路由revision改變須重新核定，重查實際source identity/version/ancestors及格式、來源授權、物件血緣；公開仍須獨立publication grant。autoMirror 陣列：每條 {prefix,privateMirrorApproved:true,versionArchiveApproved:boolean,extensions:[...] }，只選固定main完整非截斷Git tree普通blob及明確副檔名，排除衍生閱讀/歷史/敏感名稱，重查live blob及政策，缺資料夾進入現有受控建立流程，每次最多一個。現有精確jobs優先，重複鍵拒絕；游標按穩定鍵輪轉。auto policy本身不是全庫公開授權。自動發現尚無實際雲端驗收、完整初始化、持久增量已完成工作優先級或非遞迴Git tree截斷替代；不能直接宣告全庫完成。另需超長閱讀分卷與自動總目錄、native/audit lane。

## 第二十三批：持久版本工作索引（未部署）

新增 opt-in runtime config `workIndexEnabled:true`、`initializeWorkIndex:true`（初次建立後應關閉initialize）。僅DRIVE/MIRROR使用獨立封印的v6_work_index_drive、v6_work_index_mirror scopes，保存在既有核定owner-only placement journal folder；不得與V3/V5共用。舊配置不會隱式啟用。每個核定候選按identity及完整job/policy/runtime revision fingerprint保存，初始視為backlog，後來新增或改版優先，每四次派工保留一次給非新待辦。核驗證據只是歷史排程提示：對應精確版本的private stage、已要求公開的正確route或精確mirror receipt才標LAST_VERIFIED，24小時後重新成為可派工，不保證24小時內完成重驗；異版保存不冒充正確route。個別review延後5–60分鐘（首失敗10分鐘），不拖累其他正常job；provider冷卻仍整lane執行。無固定版本的explicit jobs不標完成，15分鐘後可重派。未授權範圍、政策修改、來源版本變化均重新計算。

Drive索引首次建立或候選變更先持久對帳並回傳WORK_INDEX_REFRESHED，不執行傳輸；清冊更新後，派工只用小型Script Properties reservation（10分鐘、token+fingerprint），不在傳輸前新增queue Drive checkpoint；結果核驗後才保存索引。此設計避免工作索引自己新增Drive change妨礙publication freshness gate，不放寬原有gate。Mirror在固定main HEAD、政策digest、runtime revision、maxBytes、publicWritesEnabled完全相同且6小時內，重用持久完整tree plan，仍重新驗證live blob/size及控制；HEAD變更/過期必須重新完整發現，不以舊plan替代失敗或截斷tree。新增queue scope標記列MANAGED_ARTIFACT_REVIEW，移動/改名且標記保留時不當原稿。

限制：Drive仍每次重建完整核定候選與重查freshness，兩方向索引仍需讀完整16 shards，初次/大量變更有真實配額及75秒budget風險；持續來源變動可延後Drive派工。現行freshness gate對其他新control checkpoint的接受能力仍需真實驗收/改進，禁止直接忽略未知change。尚未實際GAS安裝/執行、未驗證實際數千筆吞吐、未實跑Node CLI，無完整逐檔雲端稽核、原生附件/閱讀分卷/完整audit lane。256/256為固定三分檔組合離線/mock；34個新work index測試、2個runtime、1個route測試（共37新），5276候選為合成規模，非實際遷移。生成檔固定提交84738e2ac8ae0a615e755cb1c206836e73d45dd9讀回組合508209 UTF16 units，兩個修改模組與源碼逐字相符。未修改正式V3、原稿、Canon、Drive、觸發器或費用。


## 第二十四批：初始化與實際私人合成驗收入口（尚未安裝）

參見 [bootstrap_template.json](../bootstrap_template.json)。該檔只有虛構ID及固定無秘密的空政策/合成文字，不是可直接安裝的Script Properties匯入檔。後續應由owner在全新獨立GAS專案及owner-only資料夾配置真實ID，逐個property貼入內層JSON。控制檔為application/json原始blob，不能轉為Docs；固定字串不含BOM、不附加換行（合成TXT例外，有一個LF）。本機實算三個控制檔及38-byte合成TXT的SHA256與byte count，範本以原始字串提供。

- `novelV6BootstrapStep`：只在bootstrapApproved=true、isolated=true、enabled=false、publicWritesEnabled=false、scheduleApproved=false、Git writer disabled、唯一lane INVENTORY、無任何專案trigger、精確writer/root/配置/固定控制檔綁定下接受。一輪一phase：LAYOUT→TRANSFER→PLACEMENT→ROUTE→SCOPE→JOBS→INVENTORY_BINDING→VERIFY。LAYOUT核對全新空raw/兩journal/inventory/隔離mirror，控制folder及各鏡像anchor需owner-only且父子鏈正確；原始journal的allowInitialize=false，僅bootstrap在雙指標皆無且資料夾空時暫時允許初始化。部分指標遺失或資料夾非空即停待核，不盲目重建。先日誌後清冊，解決清冊要求已有seal的初始化順序。三個空控制檔須固定SHA256與bytes，route/scope先核空再seal；配置pin及進度保存在私有Script Properties，失敗不前移。完成後回BOOTSTRAP_PRIVATE_READY，仍未啟用runner、trigger、Git或遷移。尚未配置legacy/reading/native完整初始化，禁止將空鏡像直接當正式V3鏡像替換。
- `novelV6SyntheticPrivateAcceptance`：只接受完成上述8步且同一配置pin、仍disabled/無trigger的專案，精確指定控制folder內的NOVEL_V6_SYNTHETIC_PRIVATE_FIXTURE.txt，owner-only、父ID、text/plain、固定38 bytes及provider SHA256核對，下載後逐byte確認才允許寫private raw。復用實際private transfer adapter、pipeline及journal，不帶placementIO，獨立重讀receipt及實際blob與來源版本，私人證據相同時再跑回SYNTHETIC_PRIVATE_REPEAT_VERIFIED。不得以真實小說代替fixture；此入口不試驗公開寫入、反向鏡像、排程、native、全庫或正式V3。若配置/來源版本/權限/證據改變停待核。需要owner日後真實GAS執行才能得出實際結果，本輪僅離線測試guards與相關底層模組。
- 清冊只在確認placement journal及獨立work index head+seal+binding+dispatches後，將相應queue scope納入既有精確writer/name/parent/owner-only metadata checkpoint過濾；不以普通檔名或整個資料夾排除，未封印、移動/改名/共享、removed事件仍可見或停待核。此為metadata過濾，非所有歷史checkpoint逐byte稽核，也未證明實際provider changes feed不再自循環。保留先對帳、後派工設計，不放寬來源freshness gate。
- 本輪固定生成提交1180760b77b97fb86fcef0fadd396fd7032cdace，三分檔讀回組合537405 UTF16 units，3個修改模組與源碼逐字相符，320/320相關offline/mock及1項template驗證。較上輪新增38項（bootstrap21、synthetic guard10、runtime1、artifact3、inventory3），另加入26項既有inventory測試回歸（256+38+26=320）。無實際Apps Script執行、未安裝、未建立Drive資料夾、未寫真實原稿、未實跑Node CLI。

下一步：真正隔離GAS驗收仍是必要閘門；現有工具無原生Apps Script安裝/執行介面，目前不要求作者安裝此中間候選。Drive全量候選重建與16 shards、legacy固定snapshot採納、真實錯位修復、超長Markdown分卷與固定目錄、native/Office/附件、共享範圍、完整audit lane及全庫差分仍待完成。初始化本次只覆蓋空私有候選，並非正式V6部署完成。


## 第二十五批：GitHub 閱讀分卷與固定總目錄（候選，未部署）

- 原件維持不變；已批准的 TXT 在同層 `衍生閱讀/原檔.txt.md` 提供固定閱讀入口。渲染不超過400 KiB時維持單檔；超出則以實際UTF-8長度分卷，每卷不超過300 KiB，最多48卷，原始解碼後字串仍受2 Mi UTF-16 units上限。分卷路徑為 `原檔.txt.vol-<generation SHA256>-001.md` 等，generation綁定source blob、renderer版本及kind/roles；上下卷、固定入口、來源連結和章/輪錨點保留。極長單行按Unicode code point與HTML entity邊界拆分，超大總章目錄時保留分卷連結和卷內標題。此為閱讀排版衍生物，原稿原始bytes不改；頁面間可能斷在段落/行邊界，非每卷固定章數。
- 先逐次發布/讀回不可變分卷（每次至多一個實際Git commit），全部當前blob與日誌相符後，才CAS更新固定入口。來源改版建立新generation，舊卷不刪；長版變短仍使用同一入口。人工改動、未受管或有歷史的缺失路徑、撤權均停待核。已送出但回應遺失且目標完全相符時恢復；未送出僅在原expectedHead不變、精確前置狀態及授權再驗時重派；HEAD已前進且無相符證據停人工待核，不盲目rebase。未完成/孤立generation不刪除。工作日誌每卷與入口獨立；入口volumeRefs綁定所有卷的blob、SHA256及bytes。Git immutable commit/tree元資料限同次invocation快取128筆，live ref及截斷tree不快取。
- 固定目錄 `小說/<已核定資料夾>/衍生閱讀/00_閱讀目錄.md` 只列當前source blob、已核驗stable entry及其全部分卷與完整固定Git tree相符者；按阿拉伯/中文章號排序，同章異版標示，不選Canon。來源新版未完成時目錄暫不列該項，直接舊入口仍保留；不刪除舊卷。單目錄上限500來源，目錄本身400 KiB；截斷tree、超限、人工改動停待核。此不是跨專案全庫總目錄。Markdown原稿仍直接閱讀，本批自動總目錄以TXT衍生閱讀為主。
- 私人固定 `NOVEL_V6_GITHUB_READING_BINDING` 所指 `NOVEL_V6_GITHUB_READING.json` 新增可選 `indexes` 與 `chapterFolders`。既有schema=1, repository=Secileya/Novel, branch=main, ownerApproved=true, revision>=1, rules陣列維持；indexes元素 {folder,path:folder+"/衍生閱讀/00_閱讀目錄.md",publicDerivativeApproved:boolean,managedUpdateApproved:boolean}，必須獨立核定。chapterFolders元素 {folder,futureChapterApproved:true,publicDerivativeApproved:true,managedUpdateApproved:boolean} 只授權當前公開Git主分支完整tree內該直接資料夾、普通100644 blob、章節命名TXT；不含子資料夾、衍生/歷史/敏感名稱；逐檔rules優先，明確deny不得被folder覆蓋。現有規則可配置其他kind；不自動猜私人內容/範圍。需更新private binding的精確SHA256及bytes，無真實政策變更。
- 私人jobs control JSON可明確設定 `autoReading:true`，runtime GITHUB_READING lane才從已核定rules、chapterFolders和indexes自動建立工作；也可用精確job {lane:"GITHUB_READING",sourcePath:"小說/.../原檔.txt"} 或 {lane:"GITHUB_READING",indexFolder:"小說/..."}。重新核對runtime config、jobs digest及閱讀policy；仍需publicWritesEnabled與Git writer authority。輪轉仍按穩定key，不是持久閱讀增量索引。自動新章發現目前每次掃完整Git tree，尚未優化閱讀lane大庫吞吐；完整tree截斷無替代策略。
- 生成固定提交577bab7a6bfd9c55f1e01c7f2397b2233e74e5f9，三分檔讀回組合571658 UTF16 units，六修改模組逐字相符；381/381相關離線/mock測試（320上輪+49新增+12既有pinned Git回歸）。新增paging10、paged publisher21（真實候選日誌+mock Git）、policy10、placement journal4、auto1、immutable cache3。未實跑Node CLI、真實Git公開閱讀發布、GAS/全庫或GitHub網頁渲染驗收。未修改正式V3、原稿、Canon、實際Drive、授權、trigger或費用。生成檔中有Node測試fallback，GAS使用已組合的全域renderer。未做全部歷史測試回歸。
- 下一步：native/Office/附件保全與對應lane、實際隔離雲端驗收，並收斂Drive增量成本、legacy採納/錯位修復、共享範圍及全庫audit。閱讀方面仍有超出2 Mi UTF-16/48卷或單目錄500項、截斷tree、真實renderer顯示、預算/輪轉吞吐及跨資料夾閱讀總入口等限制。不可把offline mock當部署就緒。


## 第二十六批：原生 Docs、Office 與圖片的私人保全整合（未部署）

- 新增 `NATIVE` runtime lane，與公開授權及Git寫入分離。固定私人jobs JSON可加 `nativeSources`（精確sourceId、sourceName、sourceParentId、privateApproved:true、captureImages:boolean、captureRevisionExports:boolean；privateApproved:false明確排除）及 `autoNative`（routeKey、routeRevision、privateApproved:true、captureImages:boolean、captureRevisionExports:boolean）。後者只使用完整清冊、既有核定路由與唯一NATIVE_TEXT claim發現Google Docs來源；逐檔deny優先。每次重新核對固定jobs digest、runtime/inventory/storage、版本、owner-only原件、祖先及managed exclusions；無公開傳輸、無替換或刪除原件。COPY、STRUCTURE、REVISION_INDEX為基礎任務，已核驗結構／修訂索引才展開對應IMAGE及REVISION_DOCX項目，兩種擷取須個別批准。每次只執行一個任務，按來源持久游標/round及已觀察receipt輪轉，缺失項優先並保留重驗機會；最多1024任務/來源/版本。歷史收據只是排程提示，沒有宣告完整性或即時驗證。來源新版本另建證據。現有native copy的DISPATCHED不確定狀態不盲目再copy。
- `novelV6NativeSetupStep()` 是第24批已完成base bootstrap的可選延伸，先完成原本固定38-byte synthetic私人首跑/重跑驗收（若要做該驗收，應在延伸前做，因原配置pin將改變）。全新owner-only專案、無trigger/health、仍bootstrapApproved=true、enabled=false、publicWritesEnabled=false、scheduleApproved=false、原base配置pin及controls不得改。只額外增加runtime config的 `nativeSetupApproved:true` 與 `bindings.native`、`bindings.nativeEvidence`；兩者各含 writerId/rootId/獨立folderId/journalFolderId/scope:"PRIVATE_ISOLATED"/approved:true/maxBytes（1..8388608）/allowInitialize:false。inventory config增加完全相同 `v6NativeBinding`、`v6NativeEvidenceBinding`。四個新資料夾須位於My Drive root、owner-only、全空且與其他控制/儲存區不重疊。LAYOUT→NATIVE_JOURNAL→EVIDENCE_JOURNAL→VERIFY每次一步，私有狀態NOVEL_V6_NATIVE_SETUP_PROGRESS固定pin；兩日誌的head/seal缺一或非空停待核。完成仍停用，不建立資料夾、不自動啟用。日後另核定配置修訂及nativeSources/autoNative後才加入NATIVE lane；Docs API須於實際GAS環境驗證可用。尚未執行真實初始化。
- 新增 `office_audit.gs`：DOCX/XLSX/PPTX的保守OOXML診斷，ZIP raw<=8 MiB、總解壓<=16 MiB、<=2048 entries、XML part<=2 MiB。單disk，拒絕Zip64/加密/不安全或非ASCII member名稱、重複、overlap/gap、local/central/descriptor不符、無界inflate；自己實作bounded raw DEFLATE（stored/fixed/dynamic Huffman）及CRC32，核對所有成員byte數、CRC、XML、OPC content types、內部relationships、main part與其MIME；列出內嵌media/embeddings的SHA256與大小，外部連結只計數不下載。任何不支援/超限/結構異常明確留REVIEW；不執行巨集、不解壓到路徑、不改原件、不宣稱Office呈現完全相同。PNG/JPEG/GIF/WebP只核signature，非完整解碼或像素比較；其他格式保留原本RAW位元組核驗。native Google Sheets/Slides尚未支援。
- Runtime `binaryAuditEnabled:true` 為可選Drive後置診斷；已私人保存且當前源版本相符的Office/圖片stage，在transfer journal鎖下再核權限、原stage收據、object ID/version/location/bytes/SHA256，結果在已封印placement journal以獨立BINARY_PRIVATE_DIAGNOSTIC key保存，不覆蓋舊診斷、不提供普通placement proof、不把package檢查當完整保全。重跑重驗原stage再用舊診斷；異常/配額延後不取消已保存RAW。診斷可隨原有工作重驗，不是專屬持久audit queue。Native IMAGE及REVISION_DOCX證據也附精簡diagnostic；渲染圖片不等於原始上傳、修訂匯出不等於全歷史。全分頁原生copy結構若有provider ID差異，可能保守待核。未知連結/繪圖/修訂仍部分。v6_native_copy、v6_native_evidence、v6_reading的checkpoint僅在既有精確封印、writer、name、parent及private metadata條件下過濾；保存的文件/圖片證據不是可忽略的checkpoint，仍進清冊。
- 固定源碼4322ca1、生成提交cb7aae1390b6a57f2295e84bb53bfa24899e0026。三分檔組合632705 UTF16 units，5個變動模組（含新增office）逐字符合來源，28個模組順序符合build.cjs。521/521相關offline/mock＝上輪381+本批新61+既有相關79；Python zlib固定/動態/stored stream及zipfile nonseekable descriptor參考fixture通過；XML結構測試採mock parser，真實GAS XmlService及provider尚未跑。未實跑Node CLI、GAS、實際Drive/Docs或全庫驗收。未新增實際授權、費用或變更正式V3、Canon、原稿、Drive、trigger。
- 下一步：全庫audit lane、可核驗的逐版本/表示法/位置與未知差分報告，收斂Drive全量清冊與journal讀取成本、legacy採納/錯位修復及共享範圍，實際GAS隔離雙向驗收。原生文件與附件只完成上述候選整合，未證明全修訂歷史、原始上傳或所有原生Office內容完整性。native lane仍全量discovery/讀artifact journals、逐來源輪轉，真實預算及provider回應待驗；Office caps/strict OOXML/非ASCII part等格式仍需review。


## 第二十七批：全庫清冊差異稽核及私人分頁報告（未部署）

- 新增 `library_audit.gs` 及 `AUDIT` lane。沿用已封印的私人placement journal資料夾，需另經owner明確配置 `auditApproved:true`、加入AUDIT lane，首次初始化需 `auditInitialize:true`，`auditPageSize` 預設128、可1..256。此lane無原稿/Git/鏡像/Canon/授權變更，不需publicWritesEnabled，但必須可讀固定Git main tree、已封印路由及完整user清冊。既有共享drive roster非空或不完整、tree截斷、來源變更等不產生完整報告。只有報告自身的私人控制頁寫入。
- 使用同一鎖內已載入的placement rows（不另外全載一次），與現有transfer/native/evidence artifact view、清冊、路由及固定Git main tree交叉比對。分離來源表示法、私人stage各版本、原生證據、Git path、Drive鏡像及歷史/未分類/控制物件，使用既有claim index找路由及章節碰撞，區分預定位置不存在、相同歷史receipt blob位於其他路徑、版本差異、stage metadata變更、不足或未觀察證據、legacy hint、鏡像同名重複、閱讀receipt與分卷tree匹配等。Docs已路由來源分別列TXT/DOCX及native bundle gap，統計已記錄image/revision manifest項目及未相符數，provider未暴露的歷史仍未知。報告中不同kind分開計數，不可將所有rows當作檔案數或同等缺陷。無發佈/鏡像政策判定，不可把缺目的地當已批准工作同步失敗；publicationAuthority=NOT_ASSESSED。歷史receipt+metadata/tree相符不是fresh byte readback，overall=PARTIAL。
- 私人report scope `v6_library_audit` 先建立雙pointer/seal（空頭，無Drive page），後續每次至多一頁，256 rows及400000 UTF16 units上限，每snapshot最多200000 rows。報告generation以config revision、route seal、binding及確定性plan計算；空清冊replay revision不重啟，真正report內容或Git head變更另起世代。讀回頁digest、鎖內兩次freshness/route/config/head核對後才推進；失敗可留未連結的私人頁但不推進pointer，不刪歷史。保留最新完整歷史report ref及未完成世代；completed只指同一報告rows已分頁記錄，非live同步完成。報告仍需每頁重建完整plan，頻繁Git/Drive變更會延遲完成，未優化大庫成本。每次75s合作式上限，AUDIT獨立logical budget fetch20/drive240/blob160，不代表官方配額；真實吞吐待測。
- `novelV6LibraryAuditLatest()` explicit owner-only讀取最近完整歷史報告最後一頁；參數false取最新進度頁；`novelV6LibraryAuditPrevious(ref)` 逐頁沿previousPage讀取，核SHA256、generation、連續start/end、coverage/counts等，單次不遍歷整庫。不記錄完整內容於執行log或公開Git。私有Script Properties `NOVEL_V5_HEAD_v6_library_audit` 保存最新ref及lastComplete，可由owner查看對應私人Drive頁。過去頁在遍歷時核驗，最新完成指標不表示所有舊頁已再次重讀。runtime health只保存next/total/snapshotComplete/freshByteReadback:false，無原稿名稱/內容/ID。清冊只對已封印audit scope且精確writer/name/MIME/parent/private metadata過濾，異常移動/改名/共享/removed繼續待核。
- 固定source 7e00ae0d4ece3af7bed4783767da8acb2e97d2fa；固定生成 0ebd0d8231851a6d26e396650d778f298ef68fa1，三分檔讀回組合670310 UTF16 units，5變動模組（含新增audit）逐字相符，29模組順序符合build.cjs，561/561相關offline/mock（上輪521+本批新增40＝audit21+page14+artifact3+inventory1+runtime1）。未實跑Node CLI、GAS、實際全庫清冊/內容、完整歷史回歸。正式V3、原稿、Canon、Drive、實際授權、trigger與費用均未修改。
- 下一步：逐來源真正fresh byte readback與差異分類、低成本Drive增量及分片成本、legacy採納與安全錯位修復；此snapshot report不可作自動搬移、刪除、覆蓋或公開權限。共享範圍、完整native/附件/Office保全、跨資料夾閱讀總入口、真正隔離GAS雙向驗收及V3替換仍待完成。


## 第二十八批：逐檔fresh byte核驗與私人歷史證據（未部署）

- 新增 `byte_audit.gs` 及 `BYTE_AUDIT` lane。須 `auditApproved:true`、`byteAuditApproved:true`、加入lane，首次 `byteAuditInitialize:true`。沿用已封印placement journal owner-only資料夾，獨立scope `v6_byte_audit`，先初始化seal與空pointer、無Drive record。使用已核定的私人jobs JSON DRIVE/MIRROR精確工作及autoDrive/autoMirror範圍，逐檔deny優先，不使用metadata audit本身作讀取授權。ROUTE僅已核定唯一route/representation、來源name/parent/version/owner-only祖先與非managed source；privateOnly及未分類來源不納入。MIRROR僅已核定公開Git main普通blob與合法非敏感/非衍生歷史路徑。當前完整user清冊/空shared roster、封印路由、固定Git tree及第27批plan提供工作選擇與差異優先級；每4次保留1次全體公平輪轉，其餘優先清冊差異，兩個持久hash cursor。沒有宣告一次輪轉完成全庫、沒有持久每job latest map；目前每次重讀清冊/journals與重建plan，頻繁revision/政策變更可重啟選擇。
- ROUTE讀來源RAW或已映射Docs TXT/DOCX export，核讀取前後source ID/version/name/mime/parent、owner-only、byte size，實際讀取當前固定Git commit/path/blob並核Git SHA-1、計SHA-256/bytes及逐byte（signed/unsigned等價）比較。唯一當前私人stage receipt存在時，另核stage owner-only/storage/ID/version/name/mime/marker，重新讀bytes，分別與source及receipt SHA256/bytes比較；不建立新stage，不改baseline。Git缺失/unsupported/size等保留具體狀態，無虛構相等。MIRROR重新核唯一完整路徑、每層owner-only、當前mirror ID/version/MIME/位置與實際bytes，和Git blob獨立比較。原生export bytes不同僅標NATIVE_EXPORT_BYTES_DIFFER/NATIVE_STAGE_EXPORT_BYTES_DIFFER，不能據此認定原生Docs損壞；nativeBundleComplete始終false。非原稿、Canon、Git、Drive鏡像、傳輸日誌修改；唯一寫入是私人核驗record與cursor。撤權/版本/head/位置改變使當次結果不前進；預算defer不記假證據；其他可記錄的讀取異常留無bytes的REVIEW，仍須guard有效。
- `byteAuditMaxBytes` 預設min(4MiB,8MiB及transfer/placement/git配置上限)，可明確設1..min(8MiB及配置上限)；RAW/Git/mirror先查size，Docs export依provider限制後檢查，不宣稱可無界串流。每次75s合作式budget fetch220/drive300/blob180（logical requests、非Google官方配額）；大型深層目錄與全量journals可能超出時間，實際吞吐未驗。現行fresh audit不覆蓋unclassified/privateOnly來源、任意歷史stage、native structure/image/revision evidence及reading全部內容、shared drives、超限文件。snapshot audit與fresh evidence分開；不把歷史readback當目前內容。未做全庫fresh最新狀態合併報告。
- 私人record schema1綁binding/jobKey/policyPin、observedAt、單次序號、source ID/version/representation/path、Git commit/blob、實測SHA256/bytes及各獨立comparison。結果schema拒額外raw payload、不符job/commit、無實測值的相等宣稱；記錄後讀回SHA256、guard再驗config/固定jobs digest/route seal/snapshot freshness/head、前一pointer未變才提交cursor。孤立頁保留但不前進。保留歷史chain；`novelV6ByteAuditLatest()` 讀最新record，`novelV6ByteAuditPrevious(ref)` 驗digest/binding/sequence逐筆回看。record與health不自動輸出到公開Git；health僅sequence/kind/resultStatus/freshByteReadback/各comparison；不等於全庫驗收。私人未連結頁及歷史仍有長期儲存成本、無自動刪除。清冊只過濾已獨立封印scope、正確writer/名稱/MIME/parent/private metadata的checkpoint，改名/移動/共享繼續待核。
- 固定source 2cc8a05d8548532404b7aab07e30fc6e2e0d4b3c；固定生成 c6216ed98b256bb5381c2f39159e0ddfc9df416d。三分檔讀回組合715247 UTF16 units，5變動模組（含新增byte audit）逐字相符，30模組順序符合build.cjs。611/611相關offline/mock（上輪561+本批50＝fresh21+byteJournal13+candidate12+artifact2+inventory1+runtime1）。未實跑Node CLI、GAS/Drive/Git真實逐檔內容或完整歷史回歸；實際GAS adapter組合、Google provider回應、權限/時間/配額及大庫吞吐仍待隔離驗收。正式V3、原稿、Canon、實際Drive、授權、trigger與費用未修改。
- 下一步：legacy採納/錯位修復（先只讀新鮮證據、候選明確身份、不自動搬移或覆蓋）；收斂低成本Drive增量與journal查詢、逐job fresh最新證據及全庫匯總、原生附件與共享scope、真實隔離雙向驗收、閱讀跨資料夾入口。所有fresh/metadata診斷均不授予採納或修復權限。
