# Design Patterns Atlas · 設計模式互動圖解

以互動動畫、故障模擬與適用邊界分析為核心的軟體設計模式圖解手冊，透過 GitHub Pages 直接提供瀏覽體驗。

本專案已接入 **[Knowledge Atlas 統一靜態知識頁框架（`framework/v1`）](https://beexify.github.io/)**，與個人知識圖譜中央首頁及其他知識庫同源連動，共享深／淺色主題同步與最近學習紀錄。

- 🔗 **線上互動網站（GitHub Pages）**：[https://beexify.github.io/design-patterns-guide/](https://beexify.github.io/design-patterns-guide/)
- 🏠 **Knowledge Atlas 知識首頁**：[https://beexify.github.io/](https://beexify.github.io/)

---

## 目前收錄模式

| 章節 | 模式 | 中文名稱 | 分類 | 核心互動內容 | 連結 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 第 1 章 | **Transactional Outbox & Inbox** | 跨服務可靠交接：Outbox & Inbox 模式 | 分散式交易與一致性 | 以「電商下單 → 直接呼叫出貨服務 API」無 Queue 主線貫穿全頁（文末延伸何時導入 Message Broker）：寫入順序 A/B 動畫對照、6 情境 End-to-End 互動模擬器（支援 Polling / CDC 切換與專注全寬）、PostgreSQL Schema 與 6 大工程陷阱防禦 | [進入圖解](https://beexify.github.io/design-patterns-guide/patterns/outbox-inbox/index.html) |

---

## 專案架構（為擴充而設計）

```text
design-patterns-guide/
├── .nojekyll                   # 停用 Jekyll，直接提供靜態資源
├── AGENTS.md                   # Knowledge Atlas 框架與三層元件規範
├── site.config.js              # 橋接 data/patterns.js 產出 window.KA_SITE
├── index.html                  # 模式目錄總覽頁（自動讀取 data/patterns.js）
├── data/
│   └── patterns.js             # 中央模式註冊表（PATTERN_CATEGORIES, DESIGN_PATTERNS）
└── patterns/
    └── outbox-inbox/           # 單一設計模式的獨立資料夾
        ├── index.html          # 接入 framework/v1 的模式說明頁
        ├── styles.css          # Tier 3 模擬器畫布與沙盒專用樣式（讀取 --ka-* Token）
        ├── mechanism.js        # 1.2 節 Outbox / Inbox 微觀機制互動控制器
        └── simulator.js        # 1.1 / 1.3 節動畫引擎與互動邏輯（接入 KA.createPlaybackController）
```

---

## 如何新增下一個 Design Pattern

本專案採用純靜態資料驅動設計，新增模式不需要改動首頁或全站導覽列：

1. 在 `patterns/<new-slug>/` 建立新資料夾與 `index.html`（於 `<html lang="zh-Hant" data-ka-accent="teal">` 的 `<head>` 放入防閃爍 `localStorage('ka-theme')` inline `<script>`，並於 `<body data-ka-base="../.." data-ka-page="<new-slug>">` 引入 `https://beexify.github.io/framework/v1/framework.css`、`../../data/patterns.js`、`../../site.config.js`、`registry.js` 與 `ka.js`）。
2. 在 [`data/patterns.js`](./data/patterns.js) 的 `window.DESIGN_PATTERNS` 陣列新增一筆模式設定物件。
3. 同步更新總站 `beexify/beexify.github.io` 的 `framework/v1/registry.js`（`topicCount` 與 `updatedAt`），並於 `beexify/beexify.github.io` 目錄執行 `node scripts/validate.mjs` 確認全數 `PASS`。
4. 推送到 `main` 分支後，首頁目錄、分類篩選、搜尋與頂部頁首切換選單／上下頁都會自動更新，並由 GitHub Pages 自動部署。

---

## 本機預覽

純靜態網站，可用任何 HTTP 伺服器啟動預覽：

```bash
python3 -m http.server 8765
```

接著開啟瀏覽器造訪 `http://localhost:8765/`。

若要連同中央總站與尚未發布的 `framework/v1` 進行同源整合預覽，請於 `beexify/beexify.github.io` 目錄執行：

```bash
node scripts/preview.mjs
```

並開啟瀏覽器造訪 `http://localhost:8780/design-patterns-guide/`。
