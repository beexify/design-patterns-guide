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
      '當容器化 API 隨時可能遭遇 SIGKILL、OOM 或網路閃斷時，如何利用單一資料庫的本地原子性，解決「寫入 DB 與發送 Message Queue」之間的雙寫難題，並在下游安全去重、做到業務層的「恰好一次」。',
    path: 'patterns/outbox-inbox/index.html',
    tags: [
      'Outbox',
      'Inbox',
      'Idempotency',
      'Atomicity',
      '.NET / EF Core',
      'Kubernetes',
      'Message Queue',
      'DLQ'
    ],
    highlights: [
      '6 種動態流程模擬：反例（漏發 / 幽靈事件）、完整正解、Relay / Consumer 當機重試、過期訊息盲區',
      '可以解決 vs. 不可以解決的問題完整盤點（含外部副作用、多 Pod 搶鎖與亂序問題）',
      '互動式 UUID × Timestamp 2×2 去重盲區沙盒與 4 種工程補救策略',
      '.NET EF Core 實作範例與主流套件選型（Wolverine、DotNetCore.CAP、MassTransit）'
    ],
    updatedAt: '2026-12-06'
  }
];
