# AGENTS.md — Design Patterns Atlas 局部設定

- **主色與導覽**：`data-ka-accent="teal"`；首頁目錄、導覽選單與上下頁由 [`data/patterns.js`](./data/patterns.js) → [`site.config.js`](./site.config.js) 驅動。
- **頁面與註冊**：於 `patterns/<slug>/index.html` 建立頁面（必載 `../../data/patterns.js`、`../../site.config.js`，設 `data-ka-base="../.."` 與 `data-ka-page="<slug>"`），並於 [`data/patterns.js`](./data/patterns.js) 新增對應設定物件。
- **Tier 3 樣式與前綴**：各設計模式專屬舞台與沙盒樣式置於 `patterns/<slug>/styles.css` 與 `simulator.js`，採模式專屬前綴。
