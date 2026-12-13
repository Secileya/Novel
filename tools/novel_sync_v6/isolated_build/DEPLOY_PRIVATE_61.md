# Novel Sync V6 第61批｜核定原生閱讀及固定閱讀入口候選

固定源碼 b45efc6422466fea731577acfe2c11144f02b5e6；建置 13548db4aa5caa3937eec6505de118aa6224b2cd；合併 SHA256 e5adecc10242afcba75d582fa6c0d2e2a4581349d82e396f75a36903025ff85f；45模組，1857/1857 離線/mock。第60批已全45源碼重建；本批逐字核對4個變更模組及提交後三分檔，完整回歸重跑，manifest不變。V3正式，V6 PARTIAL，未部署，無新增費用。

安裝沿用 DEPLOY_PRIVATE_59.md 與 DEPLOY_PRIVATE_60.md 安全前置，最終只使用同一固定建置的 Code1/2/3.gs 及 manifest。作者無需部署中間版本。

## 本版候選接線

- ROUTE_NATIVE_READING 使用原NATIVE發現、活路由、私人來源及已驗證Docs結構/附件證據，獨立cursor輪轉。缺結構或權限則不生成成功收據；圖片未捕捉/未驗證會依既有renderer明示，非靜默刪除。版本變動及新增已核定來源自動進候選。閱讀版本不作反向同步來源。
- READING_ENTRY 使用封存route/jobs與當前清冊的合法claim，從既有RAW及原生結構閱讀日誌生成作品/世界線/版本層級索引，再以原owner-only Docs CAS固定閱讀入口更新。歷史版本保留，scope撤銷/異動不再新增其路由連結；舊私人歷史不刪除。已批准的獨立精確來源入口保留既有授權。
- 私人初始排程只有已建立reading/native/evidence bindings才納入這兩lane。保持既有容量預檢、provider預算、源與目標驗證。沒有公開寫入許可。

## 真實驗收前不能宣告完成

未執行GAS、Google Docs API真實CAS及瀏覽器渲染；完整原生附件、共享範圍、Git端公開閱讀、實際配額/吞吐、雙向切換與全庫差分仍需驗收。既有claim遇到同範圍未解析檔、衝突、清冊未新鮮或非空共享roster會保守停住，不降低閘門。現行固定入口對非冪等新Docs建立失聯仍保留待核，禁止盲重建；舊入口不擅自刪除。詳 acceptance_61_route_native_reading.json。
