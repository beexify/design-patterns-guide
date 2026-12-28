# AGENTS.md — Design Patterns Atlas 開發規範

本 Repo 屬 **Knowledge Atlas（`framework/v1`）** 成員知識庫；全站共通規則（純靜態、統一外殼、Tier 1/2/3、嚴禁硬編碼色碼與 `validate.mjs`／`preview.mjs` 驗證）一律遵循總站 `beexify.github.io/AGENTS.md` 與 `knowledge-atlas-framework` Skill，動手前必先查閱總站 `beexify.github.io/DESIGN.md` 與 `beexify.github.io/framework/v1/COMPONENTS.md`。

## 本 Repo 專屬設定

- **主色與導覽**：`data-ka-accent="teal"`；首頁目錄與導覽／上下頁由 [`data/patterns.js`](./data/patterns.js) → [`site.config.js`](./site.config.js) 驅動。
- **Tier 3 舞台**：各設計模式專屬動畫舞台與沙盒樣式置於 `patterns/<slug>/styles.css` 與 `simulator.js`，採模式專屬前綴，不污染 `.ka-*`、不寫裸元素重設。

## 新增設計模式 SOP（3 步驟）

1. 於 `patterns/<new-slug>/index.html` 建立頁面（引入 `framework.css`、`../../data/patterns.js`、`../../site.config.js`、`registry.js`、`ka.js`；設定 `<html lang="zh-Hant" data-ka-accent="teal">` 與 `<body data-ka-base="../.." data-ka-page="<new-slug>">`）。
2. 於 [`data/patterns.js`](./data/patterns.js) 新增一筆模式設定物件；首頁目錄、導覽選單與上下頁即會自動同步。
3. 同步更新總站 `beexify.github.io/framework/v1/registry.js` 的 `topicCount` 與 `updatedAt`，並於 `beexify.github.io` 執行 `node scripts/validate.mjs` 確認全數 `PASS`。
