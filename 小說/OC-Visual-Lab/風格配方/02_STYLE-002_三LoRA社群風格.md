# STYLE-002｜whiteb 三 LoRA 社群風格

狀態：已找到使用者確認的原始社群作品；有實際生成樣本，未完成固定參數復現。非 STYLE-001。

- 原始作品：<https://pixai.art/artwork/2079430472801150326>（使用者確認為第四張候選）；先前搜尋顯示作者 whiteb、Tsubaki.3 Flash，仍須以作品及實際重用參數核對。
- LoRA 1：花形符號名稱（先前搜尋對應 ꕤ；以 ID 辨識）<https://pixai.art/model/2075219843115499976>。截圖基礎模型 Tsubaki.3；觸發詞：`best quality, masterpiece, (clean lineart:1.8), muted colors, (flat color:1.2), (detailed eyes:1.8)`。
- LoRA 2：Arxma 2（Arxma）<https://pixai.art/model/2075055804540520364>。截圖基礎模型 Tsubaki.3；觸發詞：`nai style, nai v5 style, arxma nai style, aegyo sal, cute, long eyelashes, cinematic mood, beautiful face`。
- LoRA 3：style（Rêve）<https://pixai.art/model/2010002679881916630>。截圖基礎模型 Tsubaki.3，DiT.3、DiT.2 標示；觸發詞：`1boy, depth of field, blurry background, (hysteric_style:0.5),`；描述中的建議權重 0.5–0.7，**不是**本次實際權重。
- 上述為 LoRA 頁面所列觸發詞，不代表本次生成有完整載入，也不應將詞中的數值當作 LoRA 權重。
- 未知：實際生成模型／模式、三 LoRA 個別權重、Style 欄位及畫師串、原作者完整提示詞、Seed、提示詞助手、參考圖、其他參數。

## 實驗觀察
- 使用者明確表示該社群風格用於莉雅、Versiliya，並有一張 Stiliya。各圖詳細生成資訊仍待比對。莉雅 V0.4 與 Versiliya V0.1 具有較高研究價值；具體圖像清冊在 `../生成樣圖/2026-12-14/00_圖像清冊.md`。
- Arxma 2 觸發詞 `long eyelashes`、`aegyo sal` 可作下睫毛與下眼周畫法研究的候選因子；不能據此確定因果。後續固定 Seed 並逐一測試權重及觸發詞。
- 保留原圖來源、使用者肯定與缺項，不將 16 張樣圖一律標成同一風格。
