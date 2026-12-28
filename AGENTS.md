# AGENTS.md — Design Patterns Atlas 開發規範

本 Repo 已接入 **Knowledge Atlas 統一靜態知識頁框架（`framework/v1`）**（`https://beexify.github.io/framework/v1/`）。

## AI 開發與擴充強制規則

1. **三層元件決策順序**：
   - **Tier 1（優先）**：頁面外殼、Hero、Sticky TOC、卡片、公式橫幅、Callout、標籤、比較表、按鈕、分段切換、分頁、播放控制列（`KA.createPlaybackController`）與程式碼複製面板（`.ka-code[data-ka-copy]`）一律直接使用 `https://beexify.github.io/framework/v1/` 提供的 `.ka-*` 共通元件。
   - **Tier 2（跨領域通用新元件）**：若環境有掛載 `beexify/beexify.github.io`，先收編進 `framework/v1/` 與 `/showcase/`；若未掛載，先以本 Repo 專屬前綴實作並標註 `/* TODO(ka-tier2): 待收編至 framework/v1/ */`，交付時附上待收編補丁清單。
   - **Tier 3（局部領域模擬器）**：各設計模式專屬動畫舞台與沙盒樣式置於 `patterns/<slug>/styles.css` 與 `simulator.js`，不得污染 `.ka-*` 命名空間，所有顏色必讀 `--ka-*` Token 與 `KA.getPalette()`（同時支援淺色與深色模式）。
2. **嚴禁硬編碼色碼與色票規範**：
   - 異動樣式或新增視覺元素前，先查閱總站 [`DESIGN.md`](https://github.com/beexify/beexify.github.io/blob/main/DESIGN.md)（本機已掛載總站時直接讀取 `beexify.github.io/DESIGN.md`）。
   - 禁止於 CSS、HTML 行內樣式、SVG 或 JS（Canvas／圖表）中硬編碼 hex（`#...`）、`rgb()`/`rgba()`、`hsl()` 或具名色碼；所有色彩必讀 `--ka-*` Token 與 `KA.getPalette()`（同時支援淺色與深色模式）。若現有 Token 不敷使用，依 Tier 2 流程回填總站 `framework/v1/`，切勿直接寫死色碼。
   - 於總站執行 `node scripts/validate.mjs` 會自動掃描全部已掛載 Repo 的硬編碼色碼，提交前須全數 `PASS`。
3. **嚴格全站統一外殼**：不自訂 Header 客製按鈕或插槽。
4. **新增設計模式 SOP**：
   - 於 `patterns/<new-slug>/` 建立 `index.html`（引入 `framework.css`、`../../data/patterns.js`、`../../site.config.js`、`registry.js`、`ka.js`；設定 `<html lang="zh-Hant" data-ka-accent="teal">` 與 `<body data-ka-base="../.." data-ka-page="<new-slug>">`）。
   - 於 [`data/patterns.js`](./data/patterns.js) 新增一筆模式設定物件；`index.html` 目錄與 `site.config.js` 導覽選單／上下頁即會自動同步。
   - 同步確認總站 [`beexify/beexify.github.io`](https://github.com/beexify/beexify.github.io) 的 `framework/v1/registry.js` 中 `topicCount` 與 `updatedAt`。
