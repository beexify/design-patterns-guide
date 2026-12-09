/**
 * Central Registry for Design Patterns Atlas.
 *
 * HOW TO ADD A NEW DESIGN PATTERN:
 * 1. Create a folder under `patterns/<slug>/` with an `index.html` (plus any custom CSS/JS).
 * 2. Append one entry object to `window.DESIGN_PATTERNS` below.
 * 3. `index.html` and the global header switcher in `shared/layout.js` will automatically
 *    discover, list, filter, and link to your new pattern with zero extra configuration.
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
    zhTitle: '發件箱與收件箱模式',
    category: 'distributed',
    categoryLabel: '分散式交易與一致性',
    difficulty: '分散式實務核心',
    readTime: '約 10 分鐘互動圖解',
    summary:
      '以「電商下單 → 倉儲出貨」為主線圖解雙寫難題，透過寫入順序 A/B 動畫演示為何會發生漏出貨或幽靈出貨，並演練 Outbox 與 Inbox 如何以本地 ACID 交易達成不漏發、不重複出貨的最終一致性。',
    path: 'patterns/outbox-inbox/index.html',
    tags: [
      'Outbox',
      'Inbox',
      'Idempotency',
      'Atomicity',
      'Polling vs CDC',
      'PostgreSQL',
      'Message Broker',
      'DLQ'
    ],
    highlights: [
      '寫入順序 A/B 雙動畫對照：直覺看懂「付錢沒出貨」與「沒成交卻出貨」的非原子視窗裂縫',
      '6 情境端到端故障注入模擬器（支援 Polling / CDC 切換、專注全寬模式與 4 區 DB／Broker 即時快照）',
      'Polling Publisher vs Transaction Log Tailing (CDC) 七維度架構比較表',
      'PostgreSQL Schema、SKIP LOCKED 短交易租約、複合主鍵 Inbox 與 6 大工程陷阱防護'
    ],
    updatedAt: '2026-12-08'
  }
];
