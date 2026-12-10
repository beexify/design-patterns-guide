/**
 * Central Registry for Design Patterns Atlas.
 *
 * HOW TO ADD A NEW DESIGN PATTERN:
 * 1. Create a folder under `patterns/<slug>/` with an `index.html` (plus any custom CSS/JS).
 * 2. Append one entry object to `window.DESIGN_PATTERNS` below.
 * 3. `index.html` and the global header switcher (via `site.config.js` and `framework/v1/ka.js`)
 *    will automatically discover, list, filter, and link to your new pattern with zero extra configuration.
 *
 * @typedef {Object} DesignPatternEntry
 * @property {string} slug - Unique URL-friendly identifier (matches folder name under `patterns/`).
 * @property {string} title - English pattern name.
 * @property {string} zhTitle - Traditional Chinese title.
 * @property {string} category - Must match one of `window.PATTERN_CATEGORIES[].id` (except 'all').
 * @property {string} categoryLabel - Human-readable category label shown on cards.
 * @property {string} difficulty - e.g. '進階架構' | '基礎必備' | '實務核心'.
 * @property {string} readTime - Estimated interactive walkthrough duration.
 * @property {string} summary - Concise explanation of what the pattern addresses.
 * @property {string} path - Relative path from repository root to the pattern entry HTML.
 * @property {string[]} tags - Searchable technical tags.
 * @property {string[]} highlights - Key interactive sections inside the pattern module.
 * @property {string} [previewCaption] - Optional preview footer caption shown on the catalog card.
 * @property {string} updatedAt - ISO date string (YYYY-MM-DD).
 */

window.PATTERN_CATEGORIES = [
  { id: 'all', label: '全部模式' },
  { id: 'distributed', label: '分散式交易與一致性' },
  { id: 'messaging', label: '非同步訊息與事件驅動' },
  { id: 'resilience', label: '系統韌性與容錯' },
  { id: 'architecture', label: '服務架構邊界' }
];

/** @type {DesignPatternEntry[]} */
window.DESIGN_PATTERNS = [
  {
    slug: 'outbox-inbox',
    title: 'Transactional Outbox & Inbox',
    zhTitle: '跨服務可靠交接：Outbox & Inbox 模式',
    category: 'distributed',
    categoryLabel: '分散式交易與一致性',
    difficulty: '分散式實務核心',
    readTime: '約 10 分鐘互動圖解',
    summary:
      '以「電商下單 → 直接呼叫出貨服務 API」無 Queue 主線圖解跨系統邊界的雙寫難題，透過寫入順序 A/B 動畫演示為何會漏出貨或幽靈出貨，並演練 Outbox 與 Inbox 如何以單一資料庫 ACID 達成 Effectively-Once（等效只執行一次）（文末再延伸介紹何時加入 Message Broker）。',
    path: 'patterns/outbox-inbox/index.html',
    tags: [
      'Outbox',
      'Inbox',
      'Cross-Boundary',
      'Idempotency',
      'Atomicity',
      'Polling vs CDC',
      'PostgreSQL',
      'Message Broker'
    ],
    highlights: [
      '寫入順序 A/B 雙動畫對照：無須先懂 Queue，直覺看懂「付錢沒出貨」與「沒成交卻出貨」的非原子空窗期裂縫',
      '6 情境 End-to-End 互動模擬器（涵蓋反例／標準／故障注入，支援 Polling / CDC 切換、專注全寬與即時資料表狀態）',
      'Polling Publisher vs Transaction Log Tailing (CDC) 七維度比較，以及何時導入 Message Broker 延伸決策',
      'PostgreSQL Schema、SKIP LOCKED 短交易 Lease（鎖定租約）、複合主鍵 Inbox 與 6 大工程陷阱防禦'
    ],
    previewCaption: '包含 6 組架構與故障注入情境 ＋ Polling / CDC 切換',
    updatedAt: '2026-12-09'
  }
];
