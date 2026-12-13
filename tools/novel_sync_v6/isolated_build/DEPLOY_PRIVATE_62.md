# Novel Sync V6 第62批｜GitHub已公開文字閱讀及固定入口中斷隔離候選

固定源碼 4d4f81129079c8bbcecfa6473b3df430975c4358；建置 21f948d9121f46c2c14447522ccf70c7e0955b01；合併 SHA256 ffd533ab72898d31afb5c32d892c74ac08ecdbd2731b9b1fb3e563bab64fdfd5；45 模組，1878/1878 離線/mock。四個修改模組提交後逐字讀回，其他41模組沿61批，manifest不變。V3正式，V6 PARTIAL，未部署，NT$0新增費用。

## 獨立閱讀pilot（最終部署階段才適用，預設關閉）

沿 DEPLOY_PRIVATE_59/60/61.md 的私人部署前置。作者明示核定的公開閱讀政策置入已安裝owner-only CONTROL資料夾，檔名 NOVEL_V6_GITHUB_READING.json。既有 schema:1、repository:"Secileya/Novel"、branch:"main"、ownerApproved:true、revision 整數、rules陣列；各rule須有sourcePath、由既有targetPath推得path、kind、roles、publicDerivativeApproved、managedUpdateApproved。選用chapterFolders（folder、futureChapterApproved:true、publicDerivativeApproved:true、managedUpdateApproved）及indexes（folder、reserved path、publicDerivativeApproved、managedUpdateApproved）。無需填檔案ID；禁止寬泛未審核規則。政策變動需提高revision並重新明示核定；高水位阻止回退或同revision更改。

最終安裝及私人啟動成功後，明示執行 novelV6EnableGithubReading62() 才允許此pilot；需write-capable token，先唯讀檢查repo public、main固定樹、policy及至少一合法來源，不做寫入探針。novelV6DisableGithubReading62() 只移除該閱讀lane，保留私人同步與反向診斷。原Git source writer和publicWritesEnabled保持false。不得混用第58批公開原稿pilot，目前兩者互斥，正式共同運行/切換仍待完成。任何已公開內容再排版只寫保留衍生位置，既有CAS及日誌持續控制。新章在核定直接資料夾自動發現；原件、未授權、敏感路徑、symlink、截斷樹不寫。此批未建立真實授權檔、未啟用任何pilot。

## 固定閱讀入口恢復

將非冪等Docs create待核標記按anchor key獨立儲存（最多128個未解決marker），舊全域marker仍只屬原anchor。找到唯一已有對象且元資料/空文件讀回符合才恢復；未知是否建立、查無、複數、孤兒、人工改動維持待核，禁止盲重建。單作品中斷不再常態阻塞其他作品。

## 驗收限制

未實際執行Apps Script、GitHub發佈、Google Docs create/CAS、實際渲染、配額或全庫差分。22/157仍待核，兩release硬閘門不變。後續集中共享範圍、正式切換/回退與全庫驗收；不要求作者部署中間版。詳 acceptance_62_public_reading_pilot.json。
