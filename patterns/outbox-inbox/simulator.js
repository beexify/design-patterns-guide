/**
 * Transactional Outbox & Inbox — Interactive Dual-Write & Fault-Injection Simulator
 * Pure Vanilla JS using window.KA (setupHiDPICanvas, getPalette, createPlaybackController).
 * Unified Scenario: E-Commerce Checkout -> Warehouse Fulfillment (Order Service -> Shipping Service).
 */
(function (root) {
  'use strict';

  var KA = root.KA;
  if (!KA) return;

  var simCardEl = document.getElementById('oi-sim-card');
  var backdropEl = document.getElementById('oi-sim-backdrop');
  var topoStageEl = document.getElementById('oi-topo-stage');
  var topoSvgEl = document.getElementById('oi-topo-svg');
  var topoLabelsEl = document.getElementById('oi-topo-edge-labels');
  var topoGridEl = document.getElementById('oi-topo-grid');
  var stateToggleBtnEl = document.getElementById('oi-state-toggle');
  var playbackHost = document.getElementById('oi-playback');
  var scenarioSelectEl = document.getElementById('oi-scenario-select');
  var scenarioPrevEl = document.getElementById('oi-scenario-prev');
  var scenarioNextEl = document.getElementById('oi-scenario-next');
  var relayGroupEl = document.getElementById('oi-relay-group');
  var relayModeEl = document.getElementById('oi-relay-mode');
  var relayHintEl = document.getElementById('oi-relay-hint');
  var expandBtnEl = document.getElementById('oi-expand-btn');
  var expandIconEl = document.getElementById('oi-expand-icon');
  var expandLabelEl = document.getElementById('oi-expand-label');
  var verdictBadgeEl = document.getElementById('oi-verdict-badge');

  var inspectorTabsEl = document.getElementById('oi-inspector-tabs');
  var panelNarrativeEl = document.getElementById('oi-panel-narrative');
  var panelLogEl = document.getElementById('oi-panel-log');
  var narEl = document.getElementById('oi-narrative');
  var narStepEl = document.getElementById('oi-nar-step');
  var narStepFocusEl = document.getElementById('oi-nar-step-focus');
  var narTitleEl = document.getElementById('oi-nar-title');
  var narTagEl = document.getElementById('oi-nar-tag');
  var narDescEl = document.getElementById('oi-nar-desc');
  var narImpactEl = document.getElementById('oi-nar-impact');
  var logCountEl = document.getElementById('oi-log-count');
  var logEl = document.getElementById('oi-log');

  if (!topoStageEl || !topoSvgEl || !playbackHost) return;

  var nodeEls = {
    svcA: document.getElementById('oi-node-svcA'),
    dbA: document.getElementById('oi-node-dbA'),
    relay: document.getElementById('oi-node-relay'),
    svcB: document.getElementById('oi-node-svcB'),
    dbB: document.getElementById('oi-node-dbB')
  };

  var txOrderEl = document.getElementById('oi-tx-order');
  var txShippingEl = document.getElementById('oi-tx-shipping');

  var persistEls = {
    subDbA: document.getElementById('oi-sub-dbA'),
    subRelay: document.getElementById('oi-sub-relay'),
    subDbB: document.getElementById('oi-sub-dbB'),
    compactDbA: document.getElementById('oi-compact-dbA'),
    compactDbB: document.getElementById('oi-compact-dbB'),
    rowOrders: document.getElementById('oi-row-orders'),
    valOrders: document.getElementById('oi-val-orders'),
    rowOutbox: document.getElementById('oi-row-outbox'),
    valOutbox: document.getElementById('oi-val-outbox'),
    rowInbox: document.getElementById('oi-row-inbox'),
    valInbox: document.getElementById('oi-val-inbox'),
    rowShipments: document.getElementById('oi-row-shipments'),
    valShipments: document.getElementById('oi-val-shipments')
  };

  function makeState(overrides) {
    var base = {
      entityCard: '',
      entityPill: 'IDLE',
      orderId: 'ORD-101',
      orderStatus: 'PENDING',
      orderTx: 'IDLE',

      outboxCard: '',
      outboxPill: '—',
      outboxId: '—',
      outboxStatus: '—',
      outboxRelay: 'NONE',

      inboxCard: '',
      inboxPill: 'IDLE',
      inboxSeen: 'NO',
      shipment: 'NONE',
      shipCount: '0'
    };
    if (overrides) {
      Object.keys(overrides).forEach(function (k) {
        base[k] = overrides[k];
      });
    }
    return base;
  }

  var SCENARIOS = [
    {
      id: 'direct-db-first',
      title: '反例 01：先寫 Order DB 後呼叫 Shipping API（空窗期中斷 → 付錢沒出貨）',
      usesRelay: false,
      usesInbox: false,
      steps: [
        {
          title: '初始狀態（顧客下單 ORD-101，尚未完成付款）',
          tag: 'STEP 0 初始基準',
          tagTone: '',
          narTone: '',
          desc: '系統處於初始基準：Order DB 的訂單 ORD-101 為 PENDING（待付款），Shipping DB 尚未開立任何出貨單（ship_count = 0）。',
          impact: '本情境不使用 Outbox，將演示「先寫 Order DB、再呼叫出貨服務 API」為何會導致顧客付了錢卻沒出貨。',
          log: 'INIT: Order DB (ORD-101) = PENDING, 出貨單 = NONE, ship_count = 0 (Outbox DISABLED)',
          activeNodes: [],
          verdict: { tone: '', text: '初始狀態（準備演練）' },
          state: makeState({
            outboxRelay: 'DISABLED'
          })
        },
        {
          title: '訂單服務更新 Order DB 為已付款',
          tag: 'Order TX 執行中',
          tagTone: 'accent',
          narTone: '',
          desc: '顧客完成信用卡扣款後，訂單服務開啟 Local Transaction，準備將 Order DB 中 ORD-101 的狀態由 PENDING 更新為 PAID。',
          impact: '此時尚未呼叫出貨服務 API，付款狀態僅存在於 Order DB 的未提交交易中。',
          log: '訂單服務開啟 Local Transaction，準備將 ORD-101 更新為 PAID',
          activeNodes: ['svcA', 'dbA'],
          txA: true,
          edge: { from: 'svcA', to: 'dbA', label: 'UPDATE PAID', tone: 'accent' },
          packet: { from: 'svcA', to: 'dbA', label: 'PAID', tone: 'accent' },
          verdict: { tone: '', text: '演練進行中' },
          state: makeState({
            entityCard: 'is-changed',
            entityPill: 'WRITING',
            orderStatus: 'PENDING → PAID',
            orderTx: 'IN_PROGRESS',
            outboxRelay: 'DISABLED'
          })
        },
        {
          title: 'Order DB 提交成功，進入非原子空窗期',
          tag: '已提交 PAID',
          tagTone: 'ok',
          narTone: 'ok',
          desc: 'Order DB 完成 COMMIT，ORD-101 正式成為 PAID（已收款）。緊接著訂單服務準備跨網路呼叫出貨服務的 POST /shipments API。',
          impact: '在 Order DB COMMIT 與跨服務 HTTP 呼叫之間存在無法消除的非原子空窗期（Non-Atomic Window）。',
          log: 'Order DB COMMIT 成功 (ORD-101 = PAID)，正準備呼叫 POST /shipments',
          activeNodes: ['svcA', 'dbA'],
          txA: false,
          edge: { from: 'dbA', to: 'svcA', label: 'COMMIT OK', tone: 'ok' },
          packet: { from: 'dbA', to: 'svcA', label: 'OK', tone: 'ok' },
          verdict: { tone: '', text: '演練進行中' },
          state: makeState({
            entityCard: 'is-ok',
            entityPill: 'COMMITTED',
            orderStatus: 'PAID',
            orderTx: 'COMMITTED',
            outboxRelay: 'DISABLED'
          })
        },
        {
          title: '非原子空窗期發生中斷，出貨 API 呼叫遺失',
          tag: '⚡ 故障注入',
          tagTone: 'danger',
          narTone: 'danger',
          desc: '就在 Order DB 已提交付款、POST /shipments 尚未發出或抵達的瞬間，容器被終止、程式崩潰或網路中斷，出貨服務從未收到請求。',
          impact: 'Order DB 沒有任何待發出貨通知紀錄（無 Outbox），訂單服務重啟後根本不知道 ORD-101 還沒通知倉庫出貨。',
          log: 'FAULT: 訂單服務於非原子空窗期內中斷，POST /shipments (evt-001) 未送達出貨服務',
          activeNodes: ['svcA', 'dbA'],
          faultNode: 'svcA',
          faultEdge: { from: 'svcA', to: 'svcB', label: '⚡ 呼叫前中斷', tone: 'danger' },
          verdict: { tone: 'danger', text: '❌ 呼叫中斷：出貨通知遺失' },
          state: makeState({
            entityCard: 'is-ok',
            entityPill: 'COMMITTED',
            orderStatus: 'PAID',
            orderTx: 'COMMITTED',
            outboxRelay: 'DISABLED'
          })
        },
        {
          title: '永久狀態分歧：付錢沒出貨（Lost Request）',
          tag: '❌ 狀態分歧',
          tagTone: 'danger',
          narTone: 'danger',
          desc: 'Order DB 永久顯示 ORD-101 已付款（PAID），但出貨服務從未收過請求，Shipping DB 永遠沒有為這筆訂單開立出貨單（ship_count = 0）。',
          impact: '顧客付了錢卻永遠收不到商品，且系統沒有任何自動補救機制能發現這筆漏發。',
          log: 'FINAL: Order = PAID vs 出貨單 = NONE（付錢沒出貨，兩端永久不一致）',
          activeNodes: ['dbA', 'dbB'],
          faultNode: 'dbB',
          verdict: { tone: 'danger', text: '❌ 狀態分歧：付錢沒出貨' },
          state: makeState({
            entityCard: 'is-ok',
            entityPill: 'PAID',
            orderStatus: 'PAID',
            orderTx: 'COMMITTED',
            outboxRelay: 'DISABLED',
            inboxCard: 'is-danger',
            inboxPill: 'MISSING',
            shipment: 'NONE (漏出貨)',
            shipCount: '0'
          })
        }
      ]
    },
    {
      id: 'direct-api-first',
      title: '反例 02：先呼叫 Shipping API 後寫 Order DB（寫入失敗 → 沒成交卻出貨）',
      usesRelay: false,
      usesInbox: false,
      steps: [
        {
          title: '初始狀態（顧客下單 ORD-101，尚未完成付款）',
          tag: 'STEP 0 初始基準',
          tagTone: '',
          narTone: '',
          desc: '系統處於初始基準：Order DB 的訂單 ORD-101 為 PENDING，Shipping DB 尚未開立出貨單（ship_count = 0）。',
          impact: '本情境將演示「先呼叫出貨服務 API、再寫 Order DB」為何會導致沒成交卻白白出貨。',
          log: 'INIT: Order DB (ORD-101) = PENDING, 出貨單 = NONE, ship_count = 0 (Outbox DISABLED)',
          activeNodes: [],
          verdict: { tone: '', text: '初始狀態（準備演練）' },
          state: makeState({
            outboxRelay: 'DISABLED'
          })
        },
        {
          title: '訂單服務先呼叫出貨服務 POST /shipments',
          tag: '提前呼叫 API',
          tagTone: 'warn',
          narTone: 'warn',
          desc: '為了避免漏發通知，訂單服務改採先呼叫出貨服務的 POST /shipments (evt-001)，準備收到成功回應後再回頭寫入 Order DB。',
          impact: '跨服務請求一旦發出並寫入下游，即便稍後寫入 Order DB 失敗也無法自動撤回。',
          log: '訂單服務先行呼叫 POST /shipments (evt-001 for ORD-101)',
          activeNodes: ['svcA', 'svcB'],
          edge: { from: 'svcA', to: 'svcB', label: 'POST /shipments', tone: 'warn' },
          packet: { from: 'svcA', to: 'svcB', label: 'evt-001', tone: 'warn' },
          verdict: { tone: '', text: '演練進行中' },
          state: makeState({
            outboxRelay: 'DISABLED'
          })
        },
        {
          title: '出貨服務收到請求，開立出貨單 SHP-101 寫入 DB',
          tag: '出貨端已提交',
          tagTone: 'danger',
          narTone: 'danger',
          desc: '出貨服務驗證請求格式正確，在 Shipping DB 新增出貨單 SHP-101（ship_count = 1）並 COMMIT，倉庫系統開始準備揀貨包裝。',
          impact: '倉庫已經寫入出貨單，此時 Order DB 卻還沒完成付款寫入。',
          log: 'Shipping DB COMMIT: 出貨單 SHP-101 寫入 DB (ship_count = 1)',
          activeNodes: ['svcB', 'dbB'],
          txB: true,
          edge: { from: 'svcB', to: 'dbB', label: 'INSERT SHP-101', tone: 'danger' },
          packet: { from: 'svcB', to: 'dbB', label: 'SHP-101', tone: 'danger' },
          verdict: { tone: 'danger', text: '❌ 倉庫已開立幽靈出貨單' },
          state: makeState({
            outboxRelay: 'DISABLED',
            inboxCard: 'is-danger',
            inboxPill: 'PHANTOM',
            inboxSeen: 'N/A',
            shipment: 'SHP-101 (幽靈)',
            shipCount: '1'
          })
        },
        {
          title: '出貨服務回傳 HTTP 200 OK 給訂單服務',
          tag: 'API 回傳 200 OK',
          tagTone: 'warn',
          narTone: 'warn',
          desc: '出貨服務向訂單服務回傳 HTTP 200 OK，宣告 SHP-101 已建立並排入出貨作業。',
          impact: '外部副作用已成既定事實，接下來訂單服務嘗試將 ORD-101 寫入 Order DB。',
          log: '出貨服務回傳 HTTP 200 OK (SHP-101 已排入出貨)',
          activeNodes: ['svcB', 'svcA'],
          edge: { from: 'svcB', to: 'svcA', label: '200 OK', tone: 'warn' },
          packet: { from: 'svcB', to: 'svcA', label: '200 OK', tone: 'warn' },
          verdict: { tone: 'danger', text: '❌ 倉庫已受理出貨，待寫入 Order DB' },
          state: makeState({
            outboxRelay: 'DISABLED',
            inboxCard: 'is-danger',
            inboxPill: 'PHANTOM',
            inboxSeen: 'N/A',
            shipment: 'SHP-101 (幽靈)',
            shipCount: '1'
          })
        },
        {
          title: 'Order DB 寫入發生異常而失敗',
          tag: '⚡ 寫入失敗',
          tagTone: 'danger',
          narTone: 'danger',
          desc: '訂單服務接著發起一筆 Order DB 寫入，嘗試將 ORD-101 更新為 PAID，卻因服務中斷、網路斷線、鎖定逾時（Lock Timeout）、約束檢查失敗或樂觀鎖版本衝突而寫入失敗，訂單仍維持未成交（PENDING）。',
          impact: 'Order DB 根本沒有成功更新為 PAID，但出貨服務那邊的 SHP-101 早已持久化生效。',
          log: 'FAULT: Order DB 寫入失敗，ORD-101 維持 PENDING；Shipping DB 仍保有 SHP-101',
          activeNodes: ['svcA', 'dbA'],
          faultNode: 'dbA',
          faultEdge: { from: 'svcA', to: 'dbA', label: '⚡ 寫入失敗', tone: 'danger' },
          verdict: { tone: 'danger', text: '❌ 狀態分歧：沒成交卻出貨' },
          state: makeState({
            entityCard: 'is-danger',
            entityPill: 'WRITE FAILED',
            orderStatus: 'PENDING',
            orderTx: 'FAILED',
            outboxRelay: 'DISABLED',
            inboxCard: 'is-danger',
            inboxPill: 'PHANTOM',
            inboxSeen: 'N/A',
            shipment: 'SHP-101 (幽靈)',
            shipCount: '1'
          })
        },
        {
          title: '永久狀態分歧：沒成交卻出貨（Phantom Request）',
          tag: '❌ 狀態分歧',
          tagTone: 'danger',
          narTone: 'danger',
          desc: '結果呈現嚴重帳務與出貨狀態不一致：Order DB 的 ORD-101 根本沒成交（PENDING），Shipping DB 卻已開立 SHP-101 把貨寄給顧客。',
          impact: '無論先寫資料庫或先呼叫外部 API，沒有單一資料庫 Outbox 提交點就一定存在雙寫破口。',
          log: 'FINAL: Order = PENDING vs 出貨單 = SHP-101 (幽靈)（沒成交卻出貨）',
          activeNodes: ['dbA', 'dbB'],
          faultNode: 'dbB',
          verdict: { tone: 'danger', text: '❌ 狀態分歧：沒成交卻出貨' },
          state: makeState({
            entityCard: 'is-danger',
            entityPill: 'PENDING',
            orderStatus: 'PENDING',
            orderTx: 'FAILED',
            outboxRelay: 'DISABLED',
            inboxCard: 'is-danger',
            inboxPill: 'PHANTOM',
            inboxSeen: 'N/A',
            shipment: 'SHP-101 (幽靈)',
            shipCount: '1'
          })
        }
      ]
    },
    {
      id: 'standard-outbox-inbox',
      title: '正確 03：Outbox + Inbox 標準流程（下單到出貨一致）',
      usesRelay: true,
      usesInbox: true,
      steps: [
        {
          title: '初始狀態（顧客下單 ORD-101，尚未完成付款）',
          tag: 'STEP 0 初始基準',
          tagTone: '',
          narTone: '',
          desc: '系統處於初始基準：Order DB 的 ORD-101 為 PENDING，outbox_messages 為空，Shipping DB 尚未出貨（ship_count = 0）。',
          impact: '將演示 Outbox 與 Inbox 如何於訂單服務與出貨服務各自分解為單一資料庫 ACID 交易（Local Transaction）。',
          log: 'INIT: Order = PENDING, outbox = 空, 出貨單 = NONE, ship_count = 0',
          activeNodes: [],
          verdict: { tone: '', text: '初始狀態（準備演練）' },
          state: makeState()
        },
        {
          title: 'Order TX 原子寫入訂單表與 Outbox 表',
          tag: 'Local ACID',
          tagTone: 'accent',
          narTone: 'ok',
          desc: function (relayMode) {
            return relayMode === 'cdc'
              ? '訂單服務開啟 Order DB 的 Local Transaction（Order TX），在同一提交邊界內同時把 ORD-101 更新為 PAID，並插入 outbox_messages(evt-001, OrderPaid) 後隨交易寫入 WAL 並 COMMIT。'
              : '訂單服務開啟 Order DB 的 Local Transaction（Order TX），在同一提交邊界內同時把 ORD-101 更新為 PAID，並插入 outbox_messages(evt-001, OrderPaid, PENDING) 並 COMMIT。';
          },
          impact: '徹底消滅跨系統雙寫裂縫：付款狀態與待發出貨通知同生共死，未提交前外部完全不可見。',
          log: function (relayMode) {
            return relayMode === 'cdc'
              ? 'Order TX COMMIT: ORD-101=PAID 與 outbox_messages(evt-001) 同步寫入 DB 與 WAL'
              : 'Order TX COMMIT: ORD-101=PAID 與 outbox_messages(evt-001, PENDING) 同步寫入 DB';
          },
          activeNodes: ['svcA', 'dbA'],
          txA: true,
          edge: { from: 'svcA', to: 'dbA', label: 'Order TX: orders+outbox', tone: 'accent' },
          packet: { from: 'svcA', to: 'dbA', label: 'Order TX', tone: 'accent' },
          verdict: { tone: '', text: '演練進行中' },
          state: makeState({
            entityCard: 'is-ok',
            entityPill: 'COMMITTED',
            orderStatus: 'PAID',
            orderTx: 'COMMITTED',
            outboxCard: 'is-changed',
            outboxPill: function (m) { return m === 'cdc' ? 'INSERTED (WAL)' : 'PENDING'; },
            outboxId: 'evt-001',
            outboxStatus: function (m) { return m === 'cdc' ? 'INSERTED (WAL)' : 'PENDING'; },
            outboxRelay: 'READY'
          })
        },
        {
          title: 'Outbox Relay 讀取已提交的 OrderPaid 紀錄',
          tag: '非同步擷取',
          tagTone: 'accent',
          narTone: '',
          desc: function (relayMode) {
            return relayMode === 'cdc'
              ? 'Outbox Relay 透過 CDC 訂閱 Order DB 的 PostgreSQL WAL 邏輯複製（或 MySQL Binlog），擷取剛提交的 outbox_messages(evt-001) 新增紀錄。'
              : 'Outbox Relay 執行 SELECT ... FOR UPDATE SKIP LOCKED 輪詢 Order DB，安全領取已提交且處於 PENDING 狀態的 evt-001。';
          },
          impact: '結帳交易與外部 API 呼叫完全解耦，即使此刻 Relay 短暫停擺，待發紀錄依然安全留在磁碟。',
          log: function (relayMode) {
            return relayMode === 'cdc'
              ? 'Relay [CDC] 自 WAL 串流擷取到已提交紀錄 evt-001'
              : 'Relay [Polling] 透過 SKIP LOCKED 領取待發紀錄 evt-001';
          },
          activeNodes: ['dbA', 'relay'],
          edge: {
            from: 'dbA',
            to: 'relay',
            label: function (relayMode) {
              return relayMode === 'cdc' ? 'Tail WAL' : 'SKIP LOCKED';
            },
            tone: 'accent'
          },
          packet: { from: 'dbA', to: 'relay', label: 'evt-001', tone: 'accent' },
          verdict: { tone: '', text: '演練進行中' },
          state: makeState({
            entityCard: 'is-ok',
            entityPill: 'PAID',
            orderStatus: 'PAID',
            orderTx: 'COMMITTED',
            outboxCard: 'is-changed',
            outboxPill: function (m) { return m === 'cdc' ? '已寫入 WAL' : 'READING'; },
            outboxId: 'evt-001',
            outboxStatus: function (m) { return m === 'cdc' ? '已寫入 WAL' : 'PENDING'; },
            outboxRelay: 'FETCHED'
          })
        },
        {
          title: 'Relay 直接呼叫出貨服務 POST /shipments (evt-001)',
          tag: '跨服務呼叫',
          tagTone: 'accent',
          narTone: '',
          desc: function (relayMode) {
            return relayMode === 'cdc'
              ? 'Outbox Relay 帶著唯一識別鍵 evt-001 直接呼叫出貨服務的 POST /shipments；此時 Relay 尚未提交自身 CDC Offset，等待對方確認處理完成。'
              : 'Outbox Relay 帶著唯一識別鍵 evt-001 直接呼叫出貨服務的 POST /shipments；此時 outbox_messages 仍維持 PENDING，等待對方確認處理完成。';
          },
          impact: function (relayMode) {
            return relayMode === 'cdc'
              ? '必須等出貨服務提交並回傳 200 OK 後才提交 CDC Offset，保證發送端具備 At-Least-Once 不漏發能力。'
              : '必須等出貨服務提交並回傳 200 OK 後才標記 SENT，保證發送端具備 At-Least-Once 不漏發能力。';
          },
          log: function (relayMode) {
            return relayMode === 'cdc'
              ? 'Relay 呼叫 POST /shipments (evt-001)，尚未提交 CDC Offset'
              : 'Relay 呼叫 POST /shipments (evt-001)，outbox_messages 仍維持 PENDING';
          },
          activeNodes: ['relay', 'svcB'],
          edge: { from: 'relay', to: 'svcB', label: 'POST /shipments', tone: 'accent' },
          packet: { from: 'relay', to: 'svcB', label: 'evt-001', tone: 'accent' },
          verdict: { tone: '', text: '演練進行中' },
          state: makeState({
            entityCard: 'is-ok',
            entityPill: 'PAID',
            orderStatus: 'PAID',
            orderTx: 'COMMITTED',
            outboxCard: 'is-changed',
            outboxPill: function (m) { return m === 'cdc' ? '已寫入 WAL' : 'PENDING'; },
            outboxId: 'evt-001',
            outboxStatus: function (m) { return m === 'cdc' ? '已寫入 WAL' : 'PENDING'; },
            outboxRelay: 'CALLING'
          })
        },
        {
          title: 'Shipping TX 原子寫入 Inbox 去重鍵與出貨單',
          tag: 'Inbox Local ACID',
          tagTone: 'ok',
          narTone: 'ok',
          desc: "出貨服務開啟 Shipping DB 的 Local Transaction（Shipping TX）：插入 inbox_messages('shipping.dispatcher', evt-001) 成功（首次見到），隨即於同一交易內開立出貨單 SHP-101（ship_count = 1）並 COMMIT。",
          impact: '「去重紀錄」與「新增出貨單」共用同一個 ACID 提交點，不可能只記了去重卻沒開單，或開了單卻沒記去重。',
          log: 'Shipping TX COMMIT: inbox_messages 寫入 evt-001，開立出貨單 SHP-101 (ship_count=1)',
          activeNodes: ['svcB', 'dbB'],
          txB: true,
          edge: { from: 'svcB', to: 'dbB', label: 'Shipping TX: inbox+ship', tone: 'ok' },
          packet: { from: 'svcB', to: 'dbB', label: 'Shipping TX', tone: 'ok' },
          verdict: { tone: '', text: '演練進行中' },
          state: makeState({
            entityCard: 'is-ok',
            entityPill: 'PAID',
            orderStatus: 'PAID',
            orderTx: 'COMMITTED',
            outboxCard: 'is-changed',
            outboxPill: function (m) { return m === 'cdc' ? '已寫入 WAL' : 'PENDING'; },
            outboxId: 'evt-001',
            outboxStatus: function (m) { return m === 'cdc' ? '已寫入 WAL' : 'PENDING'; },
            outboxRelay: 'WAITING_200',
            inboxCard: 'is-ok',
            inboxPill: 'COMMITTED',
            inboxSeen: 'YES (new)',
            shipment: 'SHP-101',
            shipCount: '1'
          })
        },
        {
          title: 'Shipping TX 提交成功，回傳 HTTP 200 OK',
          tag: '確認 200 OK',
          tagTone: 'ok',
          narTone: 'ok',
          desc: '唯有確定 Shipping DB 已經 COMMIT 成功後，出貨服務才向 Outbox Relay 回傳 HTTP 200 OK。',
          impact: '即使回傳途中斷線讓 Relay 重試，Shipping DB 裡的 inbox_messages 唯一鍵也會攔截重複開單。',
          log: '出貨服務確認 Shipping TX 寫入提交後，回傳 HTTP 200 OK 給 Relay',
          activeNodes: ['svcB', 'relay'],
          edge: { from: 'svcB', to: 'relay', label: '200 OK', tone: 'ok' },
          packet: { from: 'svcB', to: 'relay', label: '200 OK', tone: 'ok' },
          verdict: { tone: '', text: '演練進行中' },
          state: makeState({
            entityCard: 'is-ok',
            entityPill: 'PAID',
            orderStatus: 'PAID',
            orderTx: 'COMMITTED',
            outboxCard: 'is-changed',
            outboxPill: function (m) { return m === 'cdc' ? '已寫入 WAL' : 'PENDING'; },
            outboxId: 'evt-001',
            outboxStatus: function (m) { return m === 'cdc' ? '已寫入 WAL' : 'PENDING'; },
            outboxRelay: 'GOT_200',
            inboxCard: 'is-ok',
            inboxPill: 'COMMITTED',
            inboxSeen: 'YES (new)',
            shipment: 'SHP-101',
            shipCount: '1'
          })
        },
        {
          title: function (relayMode) {
            return relayMode === 'cdc'
              ? 'Relay 提交 CDC Offset，兩端一致'
              : 'Relay 更新 Order DB：outbox_messages → SENT，兩端一致';
          },
          tag: '✅ 最終一致',
          tagTone: 'ok',
          narTone: 'ok',
          desc: function (relayMode) {
            return relayMode === 'cdc'
              ? '收到 200 OK 後，Outbox Relay 推進並提交自身的 CDC Offset（LSN 進度），無須回寫更新 Order DB，流程圓滿完成。'
              : '收到 200 OK 後，Outbox Relay 執行短交易，將 Order DB outbox_messages(evt-001).status 由 PENDING 更新為 SENT。';
          },
          impact: function (relayMode) {
            return relayMode === 'cdc'
              ? 'ORD-101 已付款，倉庫精準開立 1 張出貨單 SHP-101，且 CDC 不對 Order DB 產生額外回寫負擔，無須 Queue 亦達成最終一致。'
              : 'ORD-101 已付款，倉庫精準開立 1 張出貨單 SHP-101，無須 Queue 亦達成最終一致。';
          },
          log: function (relayMode) {
            return relayMode === 'cdc'
              ? 'FINAL: Relay [CDC] 提交自身 CDC Offset (LSN)（免回寫 Order DB）；Order = PAID, 出貨單 = SHP-101, ship_count = 1'
              : 'FINAL: Relay [Polling] 更新 outbox_messages(evt-001) = SENT；Order = PAID, 出貨單 = SHP-101, ship_count = 1';
          },
          activeNodes: function (relayMode) {
            return relayMode === 'cdc' ? ['relay', 'dbB'] : ['relay', 'dbA', 'dbB'];
          },
          edge: function (relayMode) {
            return relayMode === 'cdc'
              ? null
              : { from: 'relay', to: 'dbA', label: 'UPDATE SENT', tone: 'ok' };
          },
          packet: function (relayMode) {
            return relayMode === 'cdc'
              ? null
              : { from: 'relay', to: 'dbA', label: 'SENT', tone: 'ok' };
          },
          verdict: function (relayMode) {
            return relayMode === 'cdc'
              ? { tone: 'ok', text: '✅ Offset 已提交・最終一致（ship_count = 1）' }
              : { tone: 'ok', text: '✅ 最終一致（ship_count = 1）' };
          },
          state: makeState({
            entityCard: 'is-ok',
            entityPill: 'PAID',
            orderStatus: 'PAID',
            orderTx: 'COMMITTED',
            outboxCard: 'is-ok',
            outboxPill: function (m) { return m === 'cdc' ? 'WAL 已寫入 (免回寫)' : 'SENT'; },
            outboxId: 'evt-001',
            outboxStatus: function (m) { return m === 'cdc' ? 'WAL 已寫入 (免回寫)' : 'SENT'; },
            outboxRelay: 'DONE',
            inboxCard: 'is-ok',
            inboxPill: 'CONSISTENT',
            inboxSeen: 'YES (new)',
            shipment: 'SHP-101',
            shipCount: '1'
          })
        }
      ]
    },
    {
      id: 'fault-relay-before-mark',
      title: '故障注入 04：收到 200 OK 後、Relay 更新進度前中斷（Inbox 擋下重試）',
      usesRelay: true,
      usesInbox: true,
      steps: [
        {
          title: '初始狀態（顧客下單 ORD-101，尚未完成付款）',
          tag: 'STEP 0 初始基準',
          tagTone: '',
          narTone: '',
          desc: '系統處於初始基準：Order DB 的 ORD-101 為 PENDING，outbox_messages 為空，Shipping DB 尚未出貨（ship_count = 0）。',
          impact: '將演練 Relay 收到 200 OK 後、尚未更新投遞進度（標記 SENT 或提交 CDC Offset）即當機時，重試請求如何被出貨服務 Inbox 攔截。',
          log: 'INIT: Order = PENDING, outbox = 空, 出貨單 = NONE, ship_count = 0',
          activeNodes: [],
          verdict: { tone: '', text: '初始狀態（準備演練）' },
          state: makeState()
        },
        {
          title: 'Order TX 原子寫入訂單表與 Outbox 表',
          tag: 'Local ACID',
          tagTone: 'accent',
          narTone: '',
          desc: function (relayMode) {
            return relayMode === 'cdc'
              ? '訂單服務在 Order TX 內同步提交 ORD-101 = PAID 與 outbox_messages(evt-001) 並寫入 WAL。'
              : '訂單服務在 Order TX 內同步提交 ORD-101 = PAID 與 outbox_messages(evt-001, PENDING)。';
          },
          impact: '付款狀態與待發出貨通知已安全持久化於 Order DB。',
          log: function (relayMode) {
            return relayMode === 'cdc'
              ? 'Order TX COMMIT: ORD-101=PAID, outbox_messages(evt-001) 已寫入 WAL'
              : 'Order TX COMMIT: ORD-101=PAID, outbox_messages(evt-001, PENDING)';
          },
          activeNodes: ['svcA', 'dbA'],
          txA: true,
          edge: { from: 'svcA', to: 'dbA', label: 'Order TX Commit', tone: 'accent' },
          packet: { from: 'svcA', to: 'dbA', label: 'Order TX', tone: 'accent' },
          verdict: { tone: '', text: '演練進行中' },
          state: makeState({
            entityCard: 'is-ok',
            entityPill: 'COMMITTED',
            orderStatus: 'PAID',
            orderTx: 'COMMITTED',
            outboxCard: 'is-changed',
            outboxPill: function (m) { return m === 'cdc' ? 'INSERTED (WAL)' : 'PENDING'; },
            outboxId: 'evt-001',
            outboxStatus: function (m) { return m === 'cdc' ? 'INSERTED (WAL)' : 'PENDING'; },
            outboxRelay: 'READY'
          })
        },
        {
          title: function (relayMode) {
            return relayMode === 'cdc'
              ? 'Outbox Relay 自 WAL 擷取已提交的 evt-001'
              : 'Outbox Relay 讀取已提交的 PENDING 紀錄';
          },
          tag: '非同步擷取',
          tagTone: 'accent',
          narTone: '',
          desc: function (relayMode) {
            return relayMode === 'cdc'
              ? 'Outbox Relay 透過 CDC 自 Order DB WAL 邏輯複製（或 Binlog）讀取到已提交的 evt-001。'
              : 'Outbox Relay 輪詢領取 Order DB 中 status = PENDING 的 evt-001。';
          },
          impact: '準備跨越邊界呼叫出貨服務 API。',
          log: function (relayMode) {
            return relayMode === 'cdc'
              ? 'Relay [CDC] 擷取到 evt-001 (WAL 已提交)'
              : 'Relay [Polling] 領取到 evt-001 (status = PENDING)';
          },
          activeNodes: ['dbA', 'relay'],
          edge: {
            from: 'dbA',
            to: 'relay',
            label: function (relayMode) {
              return relayMode === 'cdc' ? 'Tail WAL' : 'SKIP LOCKED';
            },
            tone: 'accent'
          },
          packet: { from: 'dbA', to: 'relay', label: 'evt-001', tone: 'accent' },
          verdict: { tone: '', text: '演練進行中' },
          state: makeState({
            entityCard: 'is-ok',
            entityPill: 'PAID',
            orderStatus: 'PAID',
            orderTx: 'COMMITTED',
            outboxCard: 'is-changed',
            outboxPill: function (m) { return m === 'cdc' ? '已寫入 WAL' : 'READING'; },
            outboxId: 'evt-001',
            outboxStatus: function (m) { return m === 'cdc' ? '已寫入 WAL' : 'PENDING'; },
            outboxRelay: 'FETCHED'
          })
        },
        {
          title: 'Relay 首次呼叫 POST /shipments (evt-001 #1)',
          tag: '呼叫請求 #1',
          tagTone: 'accent',
          narTone: '',
          desc: 'Outbox Relay 帶著 evt-001 首次呼叫出貨服務的 POST /shipments。',
          impact: function (relayMode) {
            return relayMode === 'cdc'
              ? '在確定提交自身 CDC Offset 之前，Relay 尚未推進讀取進度。'
              : 'Order DB 中的 outbox_messages 仍維持 PENDING，直到確定標記完成。';
          },
          log: 'Relay 首次呼叫 POST /shipments (evt-001 #1)',
          activeNodes: ['relay', 'svcB'],
          edge: { from: 'relay', to: 'svcB', label: 'POST #1', tone: 'accent' },
          packet: { from: 'relay', to: 'svcB', label: 'evt-001 #1', tone: 'accent' },
          verdict: { tone: '', text: '演練進行中' },
          state: makeState({
            entityCard: 'is-ok',
            entityPill: 'PAID',
            orderStatus: 'PAID',
            orderTx: 'COMMITTED',
            outboxCard: 'is-changed',
            outboxPill: function (m) { return m === 'cdc' ? '已寫入 WAL' : 'PENDING'; },
            outboxId: 'evt-001',
            outboxStatus: function (m) { return m === 'cdc' ? '已寫入 WAL' : 'PENDING'; },
            outboxRelay: 'CALLING'
          })
        },
        {
          title: '出貨服務首次提交 Shipping TX（寫入 Inbox 與出貨單）',
          tag: '首次開單提交',
          tagTone: 'ok',
          narTone: 'ok',
          desc: '出貨服務在 Shipping TX 內原子寫入 inbox_messages(evt-001) 與出貨單 SHP-101（ship_count = 1）並完成 COMMIT。',
          impact: 'Shipping DB 已經永久持有 SHP-101 與 evt-001 的去重鍵（Deduplication Key）。',
          log: 'Shipping TX COMMIT: inbox_messages 記錄 evt-001, 開立 SHP-101, ship_count = 1',
          activeNodes: ['svcB', 'dbB'],
          txB: true,
          edge: { from: 'svcB', to: 'dbB', label: 'Shipping TX: ship #1', tone: 'ok' },
          packet: { from: 'svcB', to: 'dbB', label: 'SHP-101', tone: 'ok' },
          verdict: { tone: '', text: '演練進行中' },
          state: makeState({
            entityCard: 'is-ok',
            entityPill: 'PAID',
            orderStatus: 'PAID',
            orderTx: 'COMMITTED',
            outboxCard: 'is-changed',
            outboxPill: function (m) { return m === 'cdc' ? '已寫入 WAL' : 'PENDING'; },
            outboxId: 'evt-001',
            outboxStatus: function (m) { return m === 'cdc' ? '已寫入 WAL' : 'PENDING'; },
            outboxRelay: 'WAITING_200',
            inboxCard: 'is-ok',
            inboxPill: 'APPLIED',
            inboxSeen: 'YES (evt-001)',
            shipment: 'SHP-101',
            shipCount: '1'
          })
        },
        {
          title: '出貨服務回傳 HTTP 200 OK (#1) 給 Relay',
          tag: '收到 200 OK #1',
          tagTone: 'ok',
          narTone: '',
          desc: function (relayMode) {
            return relayMode === 'cdc'
              ? '出貨服務回傳 HTTP 200 OK (#1)，Relay 準備推進並提交自身的 CDC Offset。'
              : '出貨服務回傳 HTTP 200 OK (#1)，Relay 準備回頭更新 Order DB 的 outbox_messages 為 SENT。';
          },
          impact: function (relayMode) {
            return relayMode === 'cdc'
              ? '只要 CDC Offset 尚未提交，Relay 重啟後就會從舊進度重新讀取此事件。'
              : '只要這一步回寫還沒提交，Order DB 就會以為這個請求還沒完成。';
          },
          log: '出貨服務回傳 HTTP 200 OK (#1) 至 Outbox Relay',
          activeNodes: ['svcB', 'relay'],
          edge: { from: 'svcB', to: 'relay', label: '200 OK #1', tone: 'ok' },
          packet: { from: 'svcB', to: 'relay', label: '200 OK', tone: 'ok' },
          verdict: { tone: '', text: '演練進行中' },
          state: makeState({
            entityCard: 'is-ok',
            entityPill: 'PAID',
            orderStatus: 'PAID',
            orderTx: 'COMMITTED',
            outboxCard: 'is-changed',
            outboxPill: function (m) { return m === 'cdc' ? '已寫入 WAL' : 'PENDING'; },
            outboxId: 'evt-001',
            outboxStatus: function (m) { return m === 'cdc' ? '已寫入 WAL' : 'PENDING'; },
            outboxRelay: 'GOT_200',
            inboxCard: 'is-ok',
            inboxPill: 'RECORDED',
            inboxSeen: 'YES (evt-001)',
            shipment: 'SHP-101',
            shipCount: '1'
          })
        },
        {
          title: function (relayMode) {
            return relayMode === 'cdc'
              ? '故障注入：Relay 收到 200 OK 後、提交 CDC Offset 前中斷'
              : '故障注入：Relay 收到 200 OK 後、標記 SENT 前中斷';
          },
          tag: '⚡ 故障注入',
          tagTone: 'warn',
          narTone: 'warn',
          desc: function (relayMode) {
            return relayMode === 'cdc'
              ? '就在 Relay 收到 200 OK 後、尚未提交自身 CDC Offset 前突然當機；下次重啟將從舊 Offset 重新讀取該段 WAL。'
              : '就在 Relay 收到 200 OK 後、尚未將 Order DB outbox_messages 更新為 SENT 前突然當機，紀錄仍停留在 PENDING。';
          },
          impact: function (relayMode) {
            return relayMode === 'cdc'
              ? 'Relay 提交自身 Offset 前發生中斷，重啟後必定會從舊 Offset 重讀並重試呼叫。'
              : 'Relay 與 Order DB 進度寫回之間發生中斷，重啟後必定會觸發重試呼叫。';
          },
          log: function (relayMode) {
            return relayMode === 'cdc'
              ? 'FAULT: Relay [CDC] 於提交 CDC Offset 前中斷；舊 Offset 尚未推進'
              : 'FAULT: Relay [Polling] 於標記 Order DB SENT 前中斷；outbox_messages 仍為 PENDING';
          },
          activeNodes: function (relayMode) {
            return relayMode === 'cdc' ? ['relay'] : ['relay', 'dbA'];
          },
          faultNode: 'relay',
          faultEdge: function (relayMode) {
            return relayMode === 'cdc'
              ? null
              : { from: 'relay', to: 'dbA', label: '⚡ 標記前中斷', tone: 'warn' };
          },
          verdict: { tone: 'warn', text: '⚡ Relay 重啟中（待重試）' },
          state: makeState({
            entityCard: 'is-ok',
            entityPill: 'PAID',
            orderStatus: 'PAID',
            orderTx: 'COMMITTED',
            outboxCard: function (m) { return m === 'cdc' ? 'is-ok' : 'is-warn'; },
            outboxPill: function (m) { return m === 'cdc' ? '已寫入 WAL' : 'STILL PENDING'; },
            outboxId: 'evt-001',
            outboxStatus: function (m) { return m === 'cdc' ? '已寫入 WAL' : 'PENDING'; },
            outboxRelay: 'CRASHED',
            inboxCard: 'is-ok',
            inboxPill: 'RECORDED',
            inboxSeen: 'YES (evt-001)',
            shipment: 'SHP-101',
            shipCount: '1'
          })
        },
        {
          title: function (relayMode) {
            return relayMode === 'cdc'
              ? 'Relay 恢復並從舊 Offset 重新讀取 WAL'
              : 'Relay 恢復重讀尚未標記的 PENDING 紀錄';
          },
          tag: '恢復重讀',
          tagTone: 'warn',
          narTone: 'warn',
          desc: function (relayMode) {
            return relayMode === 'cdc'
              ? 'Outbox Relay 恢復後從未提交的舊 Offset 重新讀取 WAL（Replay），再度擷取到 evt-001。'
              : 'Outbox Relay 恢復後輪詢 Order DB（待 locked_until Lease（租約）到期），看見 evt-001 仍處於 PENDING，再度領取該筆紀錄。';
          },
          impact: 'At-Least-Once 重試機制啟動，準備重新呼叫出貨服務 API。',
          log: function (relayMode) {
            return relayMode === 'cdc'
              ? 'Relay [CDC] 從未提交 Offset 重讀 WAL（Replay），再度讀出 evt-001'
              : 'Relay [Polling] Lease 到期後重讀 PENDING 紀錄 evt-001';
          },
          activeNodes: ['dbA', 'relay'],
          edge: {
            from: 'dbA',
            to: 'relay',
            label: function (relayMode) {
              return relayMode === 'cdc' ? 'Replay WAL' : 'Re-read PENDING';
            },
            tone: 'warn'
          },
          packet: { from: 'dbA', to: 'relay', label: 'evt-001', tone: 'warn' },
          verdict: { tone: 'warn', text: '⚡ Relay 重讀待重試紀錄' },
          state: makeState({
            entityCard: 'is-ok',
            entityPill: 'PAID',
            orderStatus: 'PAID',
            orderTx: 'COMMITTED',
            outboxCard: function (m) { return m === 'cdc' ? 'is-ok' : 'is-warn'; },
            outboxPill: function (m) { return m === 'cdc' ? '已寫入 WAL' : 'RE-READING'; },
            outboxId: 'evt-001',
            outboxStatus: function (m) { return m === 'cdc' ? '已寫入 WAL' : 'PENDING'; },
            outboxRelay: 'RETRYING',
            inboxCard: 'is-ok',
            inboxPill: 'RECORDED',
            inboxSeen: 'YES (evt-001)',
            shipment: 'SHP-101',
            shipCount: '1'
          })
        },
        {
          title: 'Relay 重試呼叫 POST /shipments (evt-001 #2)',
          tag: 'At-Least-Once 重試',
          tagTone: 'warn',
          narTone: 'warn',
          desc: 'Relay 再次帶著相同的 evt-001 呼叫出貨服務 POST /shipments (#2)。',
          impact: '若出貨服務沒有 Inbox 防線，此刻倉庫便會為同一筆訂單再開第二張出貨單。',
          log: 'Relay 重試呼叫 POST /shipments (evt-001 #2)',
          activeNodes: ['relay', 'svcB'],
          edge: { from: 'relay', to: 'svcB', label: 'Retry POST #2', tone: 'warn' },
          packet: { from: 'relay', to: 'svcB', label: 'dup #2', tone: 'warn' },
          verdict: { tone: 'warn', text: '⚡ 重試請求抵達出貨服務' },
          state: makeState({
            entityCard: 'is-ok',
            entityPill: 'PAID',
            orderStatus: 'PAID',
            orderTx: 'COMMITTED',
            outboxCard: function (m) { return m === 'cdc' ? 'is-ok' : 'is-warn'; },
            outboxPill: function (m) { return m === 'cdc' ? '已寫入 WAL' : 'PENDING'; },
            outboxId: 'evt-001',
            outboxStatus: function (m) { return m === 'cdc' ? '已寫入 WAL' : 'PENDING'; },
            outboxRelay: 'RETRYING',
            inboxCard: 'is-ok',
            inboxPill: 'RECORDED',
            inboxSeen: 'YES (evt-001)',
            shipment: 'SHP-101',
            shipCount: '1'
          })
        },
        {
          title: '出貨服務透過 Inbox 去重並略過重複開單',
          tag: '🛡️ Inbox 去重',
          tagTone: 'ok',
          narTone: 'ok',
          desc: '出貨服務開啟 Shipping TX 執行 INSERT INTO inbox_messages ON CONFLICT DO NOTHING：命中唯一鍵衝突，代表 ORD-101 已出貨過！因此直接略過新增出貨單（ship_count 維持 1）。',
          impact: '已安全攔截重複出貨請求，只需直接回傳冪等 200 OK 讓上游結案。',
          log: '出貨服務命中 inbox_messages(evt-001) 去重攔截，略過重複開單 (ship_count=1)',
          activeNodes: ['svcB', 'dbB'],
          txB: true,
          edge: { from: 'svcB', to: 'dbB', label: 'Inbox 去重：略過', tone: 'ok' },
          packet: { from: 'svcB', to: 'dbB', label: 'DEDUP', tone: 'ok' },
          verdict: { tone: 'ok', text: '🛡️ 已去重略過，準備回傳 200 OK' },
          state: makeState({
            entityCard: 'is-ok',
            entityPill: 'PAID',
            orderStatus: 'PAID',
            orderTx: 'COMMITTED',
            outboxCard: function (m) { return m === 'cdc' ? 'is-ok' : 'is-warn'; },
            outboxPill: function (m) { return m === 'cdc' ? '已寫入 WAL' : 'PENDING'; },
            outboxId: 'evt-001',
            outboxStatus: function (m) { return m === 'cdc' ? '已寫入 WAL' : 'PENDING'; },
            outboxRelay: 'WAITING_200',
            inboxCard: 'is-ok',
            inboxPill: 'DEDUP HIT',
            inboxSeen: 'YES (blocked #2)',
            shipment: 'SHP-101',
            shipCount: '1'
          })
        },
        {
          title: '去重完成，出貨服務回傳冪等 200 OK',
          tag: '去重回 200 OK',
          tagTone: 'ok',
          narTone: 'ok',
          desc: '因為已完成去重且略過重複開單，出貨服務向 Relay 回傳冪等的 HTTP 200 OK，通知上游「這筆請求早已處理完成」。',
          impact: function (relayMode) {
            return relayMode === 'cdc'
              ? 'Relay 收到 200 OK 後即可安全推進並提交自身的 CDC Offset。'
              : 'Relay 收到 200 OK 後即可安全回寫 Order DB。';
          },
          log: '出貨服務去重後回傳冪等 HTTP 200 OK 給 Relay',
          activeNodes: ['svcB', 'relay'],
          edge: { from: 'svcB', to: 'relay', label: '去重回 200 OK', tone: 'ok' },
          packet: { from: 'svcB', to: 'relay', label: '200 OK', tone: 'ok' },
          verdict: { tone: 'ok', text: '🛡️ Relay 收到冪等 200 OK' },
          state: makeState({
            entityCard: 'is-ok',
            entityPill: 'PAID',
            orderStatus: 'PAID',
            orderTx: 'COMMITTED',
            outboxCard: function (m) { return m === 'cdc' ? 'is-ok' : 'is-warn'; },
            outboxPill: function (m) { return m === 'cdc' ? '已寫入 WAL' : 'PENDING'; },
            outboxId: 'evt-001',
            outboxStatus: function (m) { return m === 'cdc' ? '已寫入 WAL' : 'PENDING'; },
            outboxRelay: 'GOT_200',
            inboxCard: 'is-ok',
            inboxPill: 'CONSISTENT',
            inboxSeen: 'YES (blocked #2)',
            shipment: 'SHP-101',
            shipCount: '1'
          })
        },
        {
          title: function (relayMode) {
            return relayMode === 'cdc'
              ? 'Relay 提交 CDC Offset，驗證結束'
              : 'Relay 更新 Order DB：outbox_messages → SENT';
          },
          tag: '✅ 最終一致',
          tagTone: 'ok',
          narTone: 'ok',
          desc: function (relayMode) {
            return relayMode === 'cdc'
              ? '這次 Outbox Relay 順利提交自身 CDC Offset（無須回寫 Order DB），驗證結束。'
              : '這次 Outbox Relay 順利回寫 Order DB，將 outbox_messages.status 由 PENDING 更新為 SENT，驗證結束。';
          },
          impact: function (relayMode) {
            return relayMode === 'cdc'
              ? '驗證完成：即便 Relay 重啟重試，Order = PAID、CDC Offset 已提交、出貨單僅有 SHP-101（ship_count = 1）。'
              : '驗證完成：即便 Relay 重啟重試，Order = PAID、outbox = SENT、出貨單僅有 SHP-101（ship_count = 1）。';
          },
          log: function (relayMode) {
            return relayMode === 'cdc'
              ? 'FINAL: Relay [CDC] 提交 CDC Offset（免回寫 Order DB）；Order = PAID, 出貨單 = SHP-101, ship_count = 1'
              : 'FINAL: Relay [Polling] 更新 outbox_messages = SENT；Order = PAID, 出貨單 = SHP-101, ship_count = 1';
          },
          activeNodes: function (relayMode) {
            return relayMode === 'cdc' ? ['relay', 'dbB'] : ['relay', 'dbA', 'dbB'];
          },
          edge: function (relayMode) {
            return relayMode === 'cdc'
              ? null
              : { from: 'relay', to: 'dbA', label: 'UPDATE SENT', tone: 'ok' };
          },
          packet: function (relayMode) {
            return relayMode === 'cdc'
              ? null
              : { from: 'relay', to: 'dbA', label: 'SENT', tone: 'ok' };
          },
          verdict: function (relayMode) {
            return relayMode === 'cdc'
              ? { tone: 'ok', text: '✅ 去重後提交 Offset・最終一致（ship_count = 1）' }
              : { tone: 'ok', text: '✅ 去重後標記 SENT・最終一致（ship_count = 1）' };
          },
          state: makeState({
            entityCard: 'is-ok',
            entityPill: 'PAID',
            orderStatus: 'PAID',
            orderTx: 'COMMITTED',
            outboxCard: 'is-ok',
            outboxPill: function (m) { return m === 'cdc' ? 'WAL 已寫入 (免回寫)' : 'SENT'; },
            outboxId: 'evt-001',
            outboxStatus: function (m) { return m === 'cdc' ? 'WAL 已寫入 (免回寫)' : 'SENT'; },
            outboxRelay: 'DONE',
            inboxCard: 'is-ok',
            inboxPill: 'CONSISTENT',
            inboxSeen: 'YES (blocked #2)',
            shipment: 'SHP-101',
            shipCount: '1'
          })
        }
      ]
    },
    {
      id: 'fault-response-lost',
      title: '故障注入 05：出貨服務提交後、回傳 200 OK 途中斷線（Inbox 擋下重試）',
      usesRelay: true,
      usesInbox: true,
      steps: [
        {
          title: '初始狀態（顧客下單 ORD-101，尚未完成付款）',
          tag: 'STEP 0 初始基準',
          tagTone: '',
          narTone: '',
          desc: '系統處於初始基準：Order DB 的 ORD-101 為 PENDING，outbox_messages 為空，Shipping DB 尚未出貨（ship_count = 0）。',
          impact: '將演練出貨服務開單提交 Shipping TX 後、回傳 HTTP 200 OK 途中斷線時，Inbox 如何攔截上游逾時重試。',
          log: 'INIT: Order = PENDING, outbox = 空, 出貨單 = NONE, ship_count = 0',
          activeNodes: [],
          verdict: { tone: '', text: '初始狀態（準備演練）' },
          state: makeState()
        },
        {
          title: 'Order TX 原子寫入訂單表與 Outbox 表',
          tag: 'Local ACID',
          tagTone: 'accent',
          narTone: '',
          desc: function (relayMode) {
            return relayMode === 'cdc'
              ? '訂單服務於 Order TX 同步提交 ORD-101 = PAID 與 outbox_messages(evt-001) 並寫入 WAL。'
              : '訂單服務於 Order TX 同步提交 ORD-101 = PAID 與 outbox_messages(evt-001, PENDING)。';
          },
          impact: '訂單付款狀態與待發通知安全一致。',
          log: function (relayMode) {
            return relayMode === 'cdc'
              ? 'Order TX COMMIT: ORD-101=PAID, outbox_messages(evt-001) 已寫入 WAL'
              : 'Order TX COMMIT: ORD-101=PAID, outbox_messages(evt-001, PENDING)';
          },
          activeNodes: ['svcA', 'dbA'],
          txA: true,
          edge: { from: 'svcA', to: 'dbA', label: 'Order TX Commit', tone: 'accent' },
          packet: { from: 'svcA', to: 'dbA', label: 'Order TX', tone: 'accent' },
          verdict: { tone: '', text: '演練進行中' },
          state: makeState({
            entityCard: 'is-ok',
            entityPill: 'COMMITTED',
            orderStatus: 'PAID',
            orderTx: 'COMMITTED',
            outboxCard: 'is-changed',
            outboxPill: function (m) { return m === 'cdc' ? 'INSERTED (WAL)' : 'PENDING'; },
            outboxId: 'evt-001',
            outboxStatus: function (m) { return m === 'cdc' ? 'INSERTED (WAL)' : 'PENDING'; },
            outboxRelay: 'READY'
          })
        },
        {
          title: function (relayMode) {
            return relayMode === 'cdc'
              ? 'Outbox Relay 自 WAL 擷取已提交的 evt-001'
              : 'Outbox Relay 讀取已提交的 PENDING 紀錄';
          },
          tag: '非同步擷取',
          tagTone: 'accent',
          narTone: '',
          desc: function (relayMode) {
            return relayMode === 'cdc'
              ? 'Outbox Relay 透過 CDC 自 Order DB WAL 邏輯複製（或 Binlog）讀取到 evt-001。'
              : 'Outbox Relay 輪詢領取 Order DB 中 status = PENDING 的 evt-001。';
          },
          impact: '準備跨越邊界呼叫出貨服務 API。',
          log: function (relayMode) {
            return relayMode === 'cdc'
              ? 'Relay [CDC] 擷取到 evt-001 (WAL 已提交)'
              : 'Relay [Polling] 領取到 evt-001 (status = PENDING)';
          },
          activeNodes: ['dbA', 'relay'],
          edge: {
            from: 'dbA',
            to: 'relay',
            label: function (relayMode) {
              return relayMode === 'cdc' ? 'Tail WAL' : 'SKIP LOCKED';
            },
            tone: 'accent'
          },
          packet: { from: 'dbA', to: 'relay', label: 'evt-001', tone: 'accent' },
          verdict: { tone: '', text: '演練進行中' },
          state: makeState({
            entityCard: 'is-ok',
            entityPill: 'PAID',
            orderStatus: 'PAID',
            orderTx: 'COMMITTED',
            outboxCard: 'is-changed',
            outboxPill: function (m) { return m === 'cdc' ? '已寫入 WAL' : 'READING'; },
            outboxId: 'evt-001',
            outboxStatus: function (m) { return m === 'cdc' ? '已寫入 WAL' : 'PENDING'; },
            outboxRelay: 'FETCHED'
          })
        },
        {
          title: 'Relay 呼叫出貨服務 POST /shipments (#1)',
          tag: '呼叫請求 #1',
          tagTone: 'accent',
          narTone: '',
          desc: 'Outbox Relay 將 evt-001 (#1) 送往出貨服務 POST /shipments，等待對方寫入 DB 並回傳 200 OK。',
          impact: function (relayMode) {
            return relayMode === 'cdc'
              ? '在確定收到 200 OK 之前，Relay 尚未推進 CDC Offset。'
              : '在確定收到 200 OK 之前，outbox_messages 保持 PENDING。';
          },
          log: 'Relay 呼叫 POST /shipments (evt-001 #1)',
          activeNodes: ['relay', 'svcB'],
          edge: { from: 'relay', to: 'svcB', label: 'POST #1', tone: 'accent' },
          packet: { from: 'relay', to: 'svcB', label: 'evt-001 #1', tone: 'accent' },
          verdict: { tone: '', text: '演練進行中' },
          state: makeState({
            entityCard: 'is-ok',
            entityPill: 'PAID',
            orderStatus: 'PAID',
            orderTx: 'COMMITTED',
            outboxCard: 'is-changed',
            outboxPill: function (m) { return m === 'cdc' ? '已寫入 WAL' : 'PENDING'; },
            outboxId: 'evt-001',
            outboxStatus: function (m) { return m === 'cdc' ? '已寫入 WAL' : 'PENDING'; },
            outboxRelay: 'CALLING'
          })
        },
        {
          title: '出貨服務提交 Shipping TX（寫入 Inbox 與出貨單）',
          tag: 'Shipping DB 已提交',
          tagTone: 'ok',
          narTone: 'ok',
          desc: '出貨服務開啟 Shipping TX：插入 inbox_messages(evt-001) 並開立出貨單 SHP-101（ship_count = 1）後成功 COMMIT。',
          impact: '出貨單與去重紀錄皆已持久化寫入 Shipping DB，正準備回傳 HTTP 200 OK。',
          log: 'Shipping TX COMMIT 成功: inbox_messages 記錄 evt-001, 出貨單 = SHP-101, ship_count = 1',
          activeNodes: ['svcB', 'dbB'],
          txB: true,
          edge: { from: 'svcB', to: 'dbB', label: 'Shipping TX Commit', tone: 'ok' },
          packet: { from: 'svcB', to: 'dbB', label: 'SHP-101', tone: 'ok' },
          verdict: { tone: '', text: '演練進行中' },
          state: makeState({
            entityCard: 'is-ok',
            entityPill: 'PAID',
            orderStatus: 'PAID',
            orderTx: 'COMMITTED',
            outboxCard: 'is-changed',
            outboxPill: function (m) { return m === 'cdc' ? '已寫入 WAL' : 'PENDING'; },
            outboxId: 'evt-001',
            outboxStatus: function (m) { return m === 'cdc' ? '已寫入 WAL' : 'PENDING'; },
            outboxRelay: 'WAITING_200',
            inboxCard: 'is-ok',
            inboxPill: 'COMMITTED',
            inboxSeen: 'YES (new)',
            shipment: 'SHP-101',
            shipCount: '1'
          })
        },
        {
          title: '故障注入：回傳 HTTP 200 OK 途中連線中斷',
          tag: '⚡ 200 OK 遺失',
          tagTone: 'warn',
          narTone: 'warn',
          desc: '就在 Shipping DB 已開出出貨單、出貨服務正要送出 HTTP 200 OK 的瞬間，網路斷線或 Instance 重啟，Relay 遭遇 Read Timeout 或連線中斷。',
          impact: function (relayMode) {
            return relayMode === 'cdc'
              ? '出貨服務自己的對稱雙寫空窗期發生故障，Relay 遭遇逾時或斷線後不推進自身 CDC Offset，並排程 Exponential Backoff 重試（註：僅 Relay 當機才需從舊 Offset 重讀）。'
              : '出貨服務自己的對稱雙寫空窗期發生故障，Relay 遭遇逾時或斷線後仍存活，會將 outbox 維持 PENDING、釋放 locked_until 並排程 Exponential Backoff 重試（註：僅 Relay 當機才需等 Lease 到期）。';
          },
          log: function (relayMode) {
            return relayMode === 'cdc'
              ? 'FAULT: 回傳 200 OK 途中斷線，Relay 逾時／斷線未收到回應（不推進 CDC Offset，排程 Backoff 重試）'
              : 'FAULT: 回傳 200 OK 途中斷線，Relay 逾時／斷線未收到回應（outbox 維持 PENDING，釋放 Lease 並排程 Backoff 重試）';
          },
          activeNodes: ['svcB', 'dbB', 'relay'],
          faultNode: 'svcB',
          faultEdge: { from: 'svcB', to: 'relay', label: '⚡ 200 OK 遺失', tone: 'warn' },
          verdict: { tone: 'warn', text: '⚡ 未收到 200 OK，等待重試' },
          state: makeState({
            entityCard: 'is-ok',
            entityPill: 'PAID',
            orderStatus: 'PAID',
            orderTx: 'COMMITTED',
            outboxCard: function (m) { return m === 'cdc' ? 'is-ok' : 'is-warn'; },
            outboxPill: function (m) { return m === 'cdc' ? '已寫入 WAL' : 'STILL PENDING'; },
            outboxId: 'evt-001',
            outboxStatus: function (m) { return m === 'cdc' ? '已寫入 WAL' : 'PENDING'; },
            outboxRelay: 'TIMEOUT_RETRY',
            inboxCard: 'is-ok',
            inboxPill: 'COMMITTED',
            inboxSeen: 'YES (evt-001)',
            shipment: 'SHP-101',
            shipCount: '1'
          })
        },
        {
          title: 'Relay 逾時重試 POST /shipments (evt-001 #2)',
          tag: '逾時重試',
          tagTone: 'warn',
          narTone: 'warn',
          desc: function (relayMode) {
            return relayMode === 'cdc'
              ? 'Outbox Relay 依 Exponential Backoff 排程重新送出完全相同的 POST /shipments (evt-001 #2) 給出貨服務。'
              : '待 next_attempt_at 到期後，Outbox Relay 重新領取 evt-001 並送出完全相同的 POST /shipments (evt-001 #2) 給出貨服務。';
          },
          impact: '重複請求再次進入出貨服務，即將觸發 Shipping DB 的 Inbox 去重防護。',
          log: 'Relay 逾時重試 POST /shipments (evt-001 #2)',
          activeNodes: ['relay', 'svcB'],
          edge: { from: 'relay', to: 'svcB', label: '逾時重試 POST #2', tone: 'warn' },
          packet: { from: 'relay', to: 'svcB', label: 'dup #2', tone: 'warn' },
          verdict: { tone: 'warn', text: '⚡ 重試請求抵達出貨服務' },
          state: makeState({
            entityCard: 'is-ok',
            entityPill: 'PAID',
            orderStatus: 'PAID',
            orderTx: 'COMMITTED',
            outboxCard: function (m) { return m === 'cdc' ? 'is-ok' : 'is-warn'; },
            outboxPill: function (m) { return m === 'cdc' ? '已寫入 WAL' : 'PENDING'; },
            outboxId: 'evt-001',
            outboxStatus: function (m) { return m === 'cdc' ? '已寫入 WAL' : 'PENDING'; },
            outboxRelay: 'RETRYING',
            inboxCard: 'is-ok',
            inboxPill: 'RECORDED',
            inboxSeen: 'YES (evt-001)',
            shipment: 'SHP-101',
            shipCount: '1'
          })
        },
        {
          title: '出貨服務透過 Inbox 去重並略過重複開單',
          tag: '🛡️ Inbox 去重',
          tagTone: 'ok',
          narTone: 'ok',
          desc: '出貨服務開啟 Shipping TX 嘗試寫入 inbox_messages(evt-001)，立即命中唯一鍵衝突！確認 ORD-101 已於先前回合開立出貨單，因此完全略過寫入 shipments（ship_count 維持 1）。',
          impact: '已成功完成去重驗證，不需重複出貨即可直接回傳冪等 200 OK。',
          log: '出貨服務命中 inbox_messages(evt-001) 去重攔截，略過重複開單 (ship_count=1)',
          activeNodes: ['svcB', 'dbB'],
          txB: true,
          edge: { from: 'svcB', to: 'dbB', label: 'Inbox 去重：略過', tone: 'ok' },
          packet: { from: 'svcB', to: 'dbB', label: 'DEDUP', tone: 'ok' },
          verdict: { tone: 'ok', text: '🛡️ 已去重略過，準備回傳 200 OK' },
          state: makeState({
            entityCard: 'is-ok',
            entityPill: 'PAID',
            orderStatus: 'PAID',
            orderTx: 'COMMITTED',
            outboxCard: function (m) { return m === 'cdc' ? 'is-ok' : 'is-warn'; },
            outboxPill: function (m) { return m === 'cdc' ? '已寫入 WAL' : 'PENDING'; },
            outboxId: 'evt-001',
            outboxStatus: function (m) { return m === 'cdc' ? '已寫入 WAL' : 'PENDING'; },
            outboxRelay: 'WAITING_200',
            inboxCard: 'is-ok',
            inboxPill: 'DEDUP HIT',
            inboxSeen: 'YES (blocked #2)',
            shipment: 'SHP-101',
            shipCount: '1'
          })
        },
        {
          title: '去重完成，出貨服務回傳冪等 200 OK',
          tag: '去重回 200 OK',
          tagTone: 'ok',
          narTone: 'ok',
          desc: '因為 Inbox 已確認是重複請求並略過開單，出貨服務直接回傳 HTTP 200 OK 讓 Relay 放心結案。',
          impact: '出貨端對稱雙寫破口已被 Inbox 完整覆蓋。',
          log: '出貨服務去重後回傳 HTTP 200 OK 給 Relay',
          activeNodes: ['svcB', 'relay'],
          edge: { from: 'svcB', to: 'relay', label: '去重回 200 OK', tone: 'ok' },
          packet: { from: 'svcB', to: 'relay', label: '200 OK', tone: 'ok' },
          verdict: { tone: 'ok', text: '🛡️ Relay 收到冪等 200 OK' },
          state: makeState({
            entityCard: 'is-ok',
            entityPill: 'PAID',
            orderStatus: 'PAID',
            orderTx: 'COMMITTED',
            outboxCard: function (m) { return m === 'cdc' ? 'is-ok' : 'is-warn'; },
            outboxPill: function (m) { return m === 'cdc' ? '已寫入 WAL' : 'PENDING'; },
            outboxId: 'evt-001',
            outboxStatus: function (m) { return m === 'cdc' ? '已寫入 WAL' : 'PENDING'; },
            outboxRelay: 'GOT_200',
            inboxCard: 'is-ok',
            inboxPill: 'CONSISTENT',
            inboxSeen: 'YES (blocked #2)',
            shipment: 'SHP-101',
            shipCount: '1'
          })
        },
        {
          title: function (relayMode) {
            return relayMode === 'cdc'
              ? 'Relay 提交 CDC Offset，最終一致'
              : 'Relay 更新 Order DB：outbox_messages → SENT';
          },
          tag: '✅ 最終一致',
          tagTone: 'ok',
          narTone: 'ok',
          desc: function (relayMode) {
            return relayMode === 'cdc'
              ? 'Outbox Relay 順利提交自身 CDC Offset（無須回寫 Order DB），流程一致完成。'
              : 'Outbox Relay 順利回寫 Order DB，將 outbox_messages.status 由 PENDING 更新為 SENT，流程一致完成。';
          },
          impact: '驗證完成：回傳 200 OK 途中斷線也能靠 Inbox 安全收斂，ship_count 嚴格等於 1（只寄出 1 箱貨）。',
          log: function (relayMode) {
            return relayMode === 'cdc'
              ? 'FINAL: Relay [CDC] 提交 CDC Offset（免回寫 Order DB）；Order = PAID, 出貨單 = SHP-101, ship_count = 1'
              : 'FINAL: Relay [Polling] 更新 outbox_messages = SENT；Order = PAID, 出貨單 = SHP-101, ship_count = 1';
          },
          activeNodes: function (relayMode) {
            return relayMode === 'cdc' ? ['relay', 'dbB'] : ['relay', 'dbA', 'dbB'];
          },
          edge: function (relayMode) {
            return relayMode === 'cdc'
              ? null
              : { from: 'relay', to: 'dbA', label: 'UPDATE SENT', tone: 'ok' };
          },
          packet: function (relayMode) {
            return relayMode === 'cdc'
              ? null
              : { from: 'relay', to: 'dbA', label: 'SENT', tone: 'ok' };
          },
          verdict: function (relayMode) {
            return relayMode === 'cdc'
              ? { tone: 'ok', text: '✅ 去重後提交 Offset・最終一致（ship_count = 1）' }
              : { tone: 'ok', text: '✅ 去重後最終一致（ship_count = 1）' };
          },
          state: makeState({
            entityCard: 'is-ok',
            entityPill: 'PAID',
            orderStatus: 'PAID',
            orderTx: 'COMMITTED',
            outboxCard: 'is-ok',
            outboxPill: function (m) { return m === 'cdc' ? 'WAL 已寫入 (免回寫)' : 'SENT'; },
            outboxId: 'evt-001',
            outboxStatus: function (m) { return m === 'cdc' ? 'WAL 已寫入 (免回寫)' : 'SENT'; },
            outboxRelay: 'DONE',
            inboxCard: 'is-ok',
            inboxPill: 'CONSISTENT',
            inboxSeen: 'YES (blocked #2)',
            shipment: 'SHP-101',
            shipCount: '1'
          })
        }
      ]
    },
    {
      id: 'outbox-without-inbox',
      title: '反例 06：僅有 Outbox、缺少 Inbox 去重（重複寄出 2 箱貨）',
      usesRelay: true,
      usesInbox: false,
      steps: [
        {
          title: '初始狀態（出貨服務未啟用 Inbox 去重）',
          tag: 'STEP 0 初始基準',
          tagTone: '',
          narTone: '',
          desc: '系統處於初始基準：ORD-101 為 PENDING，outbox_messages 為空，Shipping DB 尚未開單（ship_count = 0）；注意此情境刻意關閉 Shipping DB 的 inbox_messages 去重防線。',
          impact: '將演示為何「只有 Outbox 不夠」，一旦發生逾時重試就會導致倉庫重複寄出 2 箱貨。',
          log: 'INIT: Order = PENDING, outbox = 空, 出貨單 = NONE (Inbox DISABLED), ship_count = 0',
          activeNodes: [],
          verdict: { tone: '', text: '初始狀態（準備演練）' },
          state: makeState({
            inboxSeen: 'DISABLED'
          })
        },
        {
          title: 'Order TX 原子寫入訂單表與 Outbox 表',
          tag: 'Local ACID',
          tagTone: 'accent',
          narTone: '',
          desc: function (relayMode) {
            return relayMode === 'cdc'
              ? '訂單服務正確套用了 Transactional Outbox，原子寫入 ORD-101 = PAID 與 outbox_messages(evt-001) 並寫入 WAL。'
              : '訂單服務正確套用了 Transactional Outbox，原子寫入 ORD-101 = PAID 與 outbox_messages(evt-001, PENDING)。';
          },
          impact: '訂單服務保證不漏發通知，但下游出貨服務此情境沒有建立 inbox_messages 去重防線。',
          log: function (relayMode) {
            return relayMode === 'cdc'
              ? 'Order TX COMMIT: ORD-101=PAID, outbox_messages(evt-001) 已寫入 WAL'
              : 'Order TX COMMIT: ORD-101=PAID, outbox_messages(evt-001, PENDING)';
          },
          activeNodes: ['svcA', 'dbA'],
          txA: true,
          edge: { from: 'svcA', to: 'dbA', label: 'Order TX Commit', tone: 'accent' },
          packet: { from: 'svcA', to: 'dbA', label: 'Order TX', tone: 'accent' },
          verdict: { tone: '', text: '演練進行中' },
          state: makeState({
            entityCard: 'is-ok',
            entityPill: 'COMMITTED',
            orderStatus: 'PAID',
            orderTx: 'COMMITTED',
            outboxCard: 'is-changed',
            outboxPill: function (m) { return m === 'cdc' ? 'INSERTED (WAL)' : 'PENDING'; },
            outboxId: 'evt-001',
            outboxStatus: function (m) { return m === 'cdc' ? 'INSERTED (WAL)' : 'PENDING'; },
            outboxRelay: 'READY',
            inboxSeen: 'DISABLED'
          })
        },
        {
          title: function (relayMode) {
            return relayMode === 'cdc'
              ? 'Outbox Relay 自 WAL 擷取已提交的 evt-001'
              : 'Outbox Relay 讀取已提交的 PENDING 紀錄';
          },
          tag: '非同步擷取',
          tagTone: 'accent',
          narTone: '',
          desc: function (relayMode) {
            return relayMode === 'cdc'
              ? 'Outbox Relay 透過 CDC 自 Order DB WAL 邏輯複製（或 Binlog）讀取到 evt-001。'
              : 'Outbox Relay 輪詢領取 Order DB 中 status = PENDING 的 evt-001。';
          },
          impact: '準備呼叫出貨服務 API。',
          log: function (relayMode) {
            return relayMode === 'cdc'
              ? 'Relay [CDC] 擷取到 evt-001 (WAL 已提交)'
              : 'Relay [Polling] 領取到 evt-001 (status = PENDING)';
          },
          activeNodes: ['dbA', 'relay'],
          edge: {
            from: 'dbA',
            to: 'relay',
            label: function (relayMode) {
              return relayMode === 'cdc' ? 'Tail WAL' : 'SKIP LOCKED';
            },
            tone: 'accent'
          },
          packet: { from: 'dbA', to: 'relay', label: 'evt-001', tone: 'accent' },
          verdict: { tone: '', text: '演練進行中' },
          state: makeState({
            entityCard: 'is-ok',
            entityPill: 'PAID',
            orderStatus: 'PAID',
            orderTx: 'COMMITTED',
            outboxCard: 'is-changed',
            outboxPill: function (m) { return m === 'cdc' ? '已寫入 WAL' : 'READING'; },
            outboxId: 'evt-001',
            outboxStatus: function (m) { return m === 'cdc' ? '已寫入 WAL' : 'PENDING'; },
            outboxRelay: 'FETCHED',
            inboxSeen: 'DISABLED'
          })
        },
        {
          title: 'Relay 首次呼叫 POST /shipments (evt-001 #1)',
          tag: 'At-Least-Once',
          tagTone: 'accent',
          narTone: '',
          desc: 'Outbox Relay 將 evt-001 (#1) 送往未實作去重防線的出貨服務。',
          impact: '一旦任何環節觸發重試，出貨服務將無法分辨這筆訂單是不是已經發過貨。',
          log: 'Relay 呼叫 POST /shipments (evt-001 #1) 至無 Inbox 防線的出貨服務',
          activeNodes: ['relay', 'svcB'],
          edge: { from: 'relay', to: 'svcB', label: 'POST #1', tone: 'accent' },
          packet: { from: 'relay', to: 'svcB', label: 'evt-001 #1', tone: 'accent' },
          verdict: { tone: '', text: '演練進行中' },
          state: makeState({
            entityCard: 'is-ok',
            entityPill: 'PAID',
            orderStatus: 'PAID',
            orderTx: 'COMMITTED',
            outboxCard: 'is-changed',
            outboxPill: function (m) { return m === 'cdc' ? '已寫入 WAL' : 'PENDING'; },
            outboxId: 'evt-001',
            outboxStatus: function (m) { return m === 'cdc' ? '已寫入 WAL' : 'PENDING'; },
            outboxRelay: 'CALLING',
            inboxSeen: 'DISABLED'
          })
        },
        {
          title: '出貨服務首次開立出貨單並 COMMIT',
          tag: '首次開單',
          tagTone: 'ok',
          narTone: '',
          desc: '出貨服務新增出貨單 SHP-101（ship_count = 1）並提交 Shipping DB，但沒有同步記錄任何 evt-001 去重鍵。',
          impact: '第一次結果看起來完全正常，然而風險尚未引爆。',
          log: 'Shipping DB COMMIT: 新增 SHP-101, ship_count = 1（無 inbox_messages 紀錄）',
          activeNodes: ['svcB', 'dbB'],
          txB: true,
          edge: { from: 'svcB', to: 'dbB', label: 'ship #1', tone: 'accent' },
          packet: { from: 'svcB', to: 'dbB', label: 'SHP-101', tone: 'accent' },
          verdict: { tone: '', text: '演練進行中' },
          state: makeState({
            entityCard: 'is-ok',
            entityPill: 'PAID',
            orderStatus: 'PAID',
            orderTx: 'COMMITTED',
            outboxCard: 'is-changed',
            outboxPill: function (m) { return m === 'cdc' ? '已寫入 WAL' : 'PENDING'; },
            outboxId: 'evt-001',
            outboxStatus: function (m) { return m === 'cdc' ? '已寫入 WAL' : 'PENDING'; },
            outboxRelay: 'WAITING_200',
            inboxCard: 'is-warn',
            inboxPill: 'NO DEDUP',
            inboxSeen: 'DISABLED',
            shipment: 'SHP-101',
            shipCount: '1'
          })
        },
        {
          title: '故障注入：回傳 200 OK 途中連線中斷',
          tag: '⚡ 200 OK 遺失',
          tagTone: 'warn',
          narTone: 'warn',
          desc: function (relayMode) {
            return relayMode === 'cdc'
              ? '出貨服務在回傳 200 OK 途中連線中斷，Relay 逾時／斷線未收到確認，決定不推進 CDC Offset 並排程重新呼叫。'
              : '出貨服務在回傳 200 OK 途中連線中斷，Relay 逾時／斷線未收到確認，決定將 outbox 保留 PENDING 並排程重新呼叫。';
          },
          impact: 'At-Least-Once 機制正按預期重試呼叫，壓力即將考驗沒有 Inbox 的出貨服務。',
          log: 'FAULT: 200 OK 送達前連線中斷，Relay 排程重試 POST /shipments (#2)',
          activeNodes: ['svcB', 'relay'],
          faultNode: 'svcB',
          faultEdge: { from: 'svcB', to: 'relay', label: '⚡ 200 OK 遺失', tone: 'warn' },
          verdict: { tone: 'warn', text: '⚡ Relay 準備逾時重試' },
          state: makeState({
            entityCard: 'is-ok',
            entityPill: 'PAID',
            orderStatus: 'PAID',
            orderTx: 'COMMITTED',
            outboxCard: function (m) { return m === 'cdc' ? 'is-ok' : 'is-warn'; },
            outboxPill: function (m) { return m === 'cdc' ? '已寫入 WAL' : 'STILL PENDING'; },
            outboxId: 'evt-001',
            outboxStatus: function (m) { return m === 'cdc' ? '已寫入 WAL' : 'PENDING'; },
            outboxRelay: 'TIMEOUT_RETRY',
            inboxCard: 'is-warn',
            inboxPill: 'VULNERABLE',
            inboxSeen: 'DISABLED',
            shipment: 'SHP-101',
            shipCount: '1'
          })
        },
        {
          title: 'Relay 逾時重試 POST /shipments (#2) 抵達無去重的出貨服務',
          tag: '重試抵達',
          tagTone: 'warn',
          narTone: 'warn',
          desc: 'Relay 重新發出 POST /shipments (evt-001 #2) 至出貨服務，由於缺乏 Inbox 紀錄，出貨服務將它視為全新付款請求。',
          impact: '倉庫即將為同一張 ORD-101 訂單再開立一張新出貨單。',
          log: 'Relay 重試 POST /shipments (evt-001 #2) 至出貨服務（無 Inbox 防線）',
          activeNodes: ['relay', 'svcB'],
          edge: { from: 'relay', to: 'svcB', label: '逾時重試 POST #2', tone: 'warn' },
          packet: { from: 'relay', to: 'svcB', label: 'dup #2', tone: 'warn' },
          verdict: { tone: 'warn', text: '⚡ 重試請求進入出貨服務' },
          state: makeState({
            entityCard: 'is-ok',
            entityPill: 'PAID',
            orderStatus: 'PAID',
            orderTx: 'COMMITTED',
            outboxCard: function (m) { return m === 'cdc' ? 'is-ok' : 'is-warn'; },
            outboxPill: function (m) { return m === 'cdc' ? '已寫入 WAL' : 'PENDING'; },
            outboxId: 'evt-001',
            outboxStatus: function (m) { return m === 'cdc' ? '已寫入 WAL' : 'PENDING'; },
            outboxRelay: 'RETRYING',
            inboxCard: 'is-warn',
            inboxPill: 'NO DEDUP',
            inboxSeen: 'DISABLED',
            shipment: 'SHP-101',
            shipCount: '1'
          })
        },
        {
          title: '缺少 Inbox 保護，重複開立第二張出貨單！',
          tag: '❌ 重複出貨',
          tagTone: 'danger',
          narTone: 'danger',
          desc: '因為沒有 inbox_messages 去重檢查，出貨服務再次對 Shipping DB 執行開單，導致同一筆 ORD-101 寄出 2 箱貨（ship_count = 2）！',
          impact: '顧客只買 1 件卻收到 2 箱商品，庫存與物流成本已蒙受實質損失。',
          log: 'ERROR: 缺乏 Inbox 攔截，evt-001 (#2) 再次開立 SHP-102 (ship_count = 2)',
          activeNodes: ['svcB', 'dbB'],
          faultNode: 'dbB',
          txB: true,
          edge: { from: 'svcB', to: 'dbB', label: 'DUP SHP-102!', tone: 'danger' },
          packet: { from: 'svcB', to: 'dbB', label: 'DUP SHIP', tone: 'danger' },
          verdict: { tone: 'danger', text: '❌ 狀態異常：重複出貨（ship_count = 2）' },
          state: makeState({
            entityCard: 'is-ok',
            entityPill: 'PAID',
            orderStatus: 'PAID',
            orderTx: 'COMMITTED',
            outboxCard: function (m) { return m === 'cdc' ? 'is-ok' : 'is-warn'; },
            outboxPill: function (m) { return m === 'cdc' ? '已寫入 WAL' : 'PENDING'; },
            outboxId: 'evt-001',
            outboxStatus: function (m) { return m === 'cdc' ? '已寫入 WAL' : 'PENDING'; },
            outboxRelay: 'WAITING_200',
            inboxCard: 'is-danger',
            inboxPill: 'DUP SHIPPED',
            inboxSeen: 'DISABLED',
            shipment: '2 張出貨單!',
            shipCount: '2 (重複!)'
          })
        },
        {
          title: '出貨服務回傳 HTTP 200 OK（但已重複出貨）',
          tag: '❌ 已重複出貨',
          tagTone: 'danger',
          narTone: 'danger',
          desc: '出貨服務完成第二次開單後向 Relay 回傳 HTTP 200 OK，上游即將結案，但 Shipping DB 的出貨單數量已變成 2。',
          impact: '缺乏 Inbox 去重防線時，At-Least-Once 的正常重試直接演變成實體重複出貨。',
          log: '出貨服務回傳 HTTP 200 OK 給 Relay，此時 Shipping DB ship_count = 2',
          activeNodes: ['svcB', 'relay'],
          faultNode: 'dbB',
          edge: { from: 'svcB', to: 'relay', label: '200 OK', tone: 'danger' },
          packet: { from: 'svcB', to: 'relay', label: '200 OK', tone: 'danger' },
          verdict: { tone: 'danger', text: '❌ 狀態異常：重複出貨（ship_count = 2）' },
          state: makeState({
            entityCard: 'is-ok',
            entityPill: 'PAID',
            orderStatus: 'PAID',
            orderTx: 'COMMITTED',
            outboxCard: function (m) { return m === 'cdc' ? 'is-ok' : 'is-warn'; },
            outboxPill: function (m) { return m === 'cdc' ? '已寫入 WAL' : 'PENDING'; },
            outboxId: 'evt-001',
            outboxStatus: function (m) { return m === 'cdc' ? '已寫入 WAL' : 'PENDING'; },
            outboxRelay: 'GOT_200',
            inboxCard: 'is-danger',
            inboxPill: 'DUP SHIPPED',
            inboxSeen: 'DISABLED',
            shipment: '2 張出貨單!',
            shipCount: '2 (重複!)'
          })
        },
        {
          title: function (relayMode) {
            return relayMode === 'cdc'
              ? 'Relay 提交 CDC Offset，結論：只有 Outbox 不夠'
              : 'Relay 更新 Order DB → SENT，結論：只有 Outbox 不夠';
          },
          tag: '❌ 重複出貨',
          tagTone: 'danger',
          narTone: 'danger',
          desc: function (relayMode) {
            return relayMode === 'cdc'
              ? 'Outbox Relay 收到 200 OK 後推進並提交自身 CDC Offset（免回寫 Order DB），但 Shipping DB 的 ship_count 已停留在 2。Outbox 只保證「不會漏出貨」，「不會重複出貨」必須交給 Inbox 去重完成。'
              : 'Outbox Relay 收到 200 OK 後將 Order DB outbox_messages 更新為 SENT，但 Shipping DB 的 ship_count 已停留在 2。Outbox 只保證「不會漏出貨」，「不會重複出貨」必須交給 Inbox 去重完成。';
          },
          impact: '完整防線缺一不可：Outbox 負責發送端 At-Least-Once，Inbox 負責將其收斂為 Effectively-Once。',
          log: function (relayMode) {
            return relayMode === 'cdc'
              ? 'FINAL: Relay [CDC] 提交自身 CDC Offset（免回寫 Order DB）；Shipping DB ship_count = 2（已重複寄出 2 箱貨）'
              : 'FINAL: Relay [Polling] 更新 outbox_messages = SENT；Shipping DB ship_count = 2（已重複寄出 2 箱貨）';
          },
          activeNodes: function (relayMode) {
            return relayMode === 'cdc' ? ['relay', 'dbB'] : ['relay', 'dbA', 'dbB'];
          },
          faultNode: 'dbB',
          edge: function (relayMode) {
            return relayMode === 'cdc'
              ? null
              : { from: 'relay', to: 'dbA', label: 'UPDATE SENT', tone: 'ok' };
          },
          packet: function (relayMode) {
            return relayMode === 'cdc'
              ? null
              : { from: 'relay', to: 'dbA', label: 'SENT', tone: 'ok' };
          },
          verdict: { tone: 'danger', text: '❌ 狀態異常：重複出貨（ship_count = 2）' },
          state: makeState({
            entityCard: 'is-ok',
            entityPill: 'PAID',
            orderStatus: 'PAID',
            orderTx: 'COMMITTED',
            outboxCard: 'is-ok',
            outboxPill: function (m) { return m === 'cdc' ? 'WAL 已寫入 (免回寫)' : 'SENT'; },
            outboxId: 'evt-001',
            outboxStatus: function (m) { return m === 'cdc' ? 'WAL 已寫入 (免回寫)' : 'SENT'; },
            outboxRelay: 'DONE',
            inboxCard: 'is-danger',
            inboxPill: 'CORRUPTED',
            inboxSeen: 'DISABLED',
            shipment: '2 張出貨單!',
            shipCount: '2 (重複!)'
          })
        }
      ]
    }
  ];

  var currentScenarioIdx = 0;
  var currentStepIdx = 0;
  var relayMode = 'polling';
  var activeInspectorTab = 'narrative';
  var isExpanded = false;
  var showStateDetails = true;
  var playback = null;

  var animRafId = null;
  var packetProgress = 1;
  var currentPacketCurve = null;
  var packetHaloEl = null;
  var packetCoreEl = null;
  var prefersReducedMotion =
    root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function resolveText(v) {
    return typeof v === 'function' ? v(relayMode) : v;
  }

  function cardToneToKey(cls) {
    if (cls === 'is-danger') return 'danger';
    if (cls === 'is-warn') return 'warn';
    if (cls === 'is-ok') return 'ok';
    if (cls === 'is-changed') return 'accent';
    return '';
  }

  function applyToneClass(el, tone) {
    if (!el) return;
    el.classList.remove('is-accent', 'is-ok', 'is-warn', 'is-danger', 'is-muted');
    if (tone) {
      el.classList.add('is-' + tone);
    }
  }

  function deriveCompactStageState(scenario, step) {
    var st = step.state;
    var outboxCard = resolveText(st.outboxCard);
    var outboxPill = resolveText(st.outboxPill);
    var outboxStatus = resolveText(st.outboxStatus);

    // 1. Order DB -> orders
    var ordersText = st.orderTx === 'FAILED' ? 'PENDING (失敗)' : st.orderStatus;
    var ordersTone = cardToneToKey(st.entityCard);

    // 2. Order DB -> outbox
    var outboxText = '—';
    var outboxTone = cardToneToKey(outboxCard);
    if (!scenario.usesRelay) {
      outboxText = '未使用';
      outboxTone = 'muted';
    } else if (st.outboxId !== '—') {
      if (outboxPill === 'STILL PENDING') {
        outboxText = 'evt-001 · STILL PENDING';
      } else if (outboxPill === 'READING' || outboxPill === 'RE-READING') {
        outboxText = 'evt-001 · ' + outboxPill;
      } else {
        outboxText = 'evt-001 · ' + outboxStatus;
      }
    }

    // 2a compact pill for Order DB
    var dbACompact;
    if (st.orderTx === 'FAILED') {
      dbACompact = { text: '寫入失敗', tone: 'danger' };
    } else if (outboxCard === 'is-warn') {
      dbACompact = { text: 'PAID · 待重試', tone: 'warn' };
    } else if (outboxStatus === 'SENT') {
      dbACompact = { text: 'PAID · 已送達', tone: 'ok' };
    } else if (outboxStatus === 'WAL 已寫入 (免回寫)') {
      dbACompact = { text: 'PAID · WAL (免回寫)', tone: 'ok' };
    } else if (outboxStatus === 'INSERTED (WAL)' || outboxStatus === '已寫入 WAL') {
      dbACompact = { text: 'PAID · 已寫入 WAL', tone: 'accent' };
    } else if (outboxStatus === 'PENDING') {
      dbACompact = { text: 'PAID · 待發', tone: 'accent' };
    } else if (st.orderStatus === 'PAID') {
      dbACompact = { text: 'PAID', tone: 'ok' };
    } else if (st.orderTx === 'IN_PROGRESS') {
      dbACompact = { text: 'WRITING', tone: 'accent' };
    } else {
      dbACompact = { text: 'PENDING', tone: '' };
    }

    // 3. Shipping DB -> inbox
    var inboxText = '—';
    var inboxTone = '';
    if (!scenario.usesRelay && !scenario.usesInbox) {
      inboxText = '未使用';
      inboxTone = 'muted';
    } else if (st.inboxSeen === 'DISABLED') {
      inboxText = '未啟用';
      inboxTone = st.inboxCard === 'is-danger' ? 'danger' : 'warn';
    } else if (/blocked/.test(st.inboxSeen)) {
      inboxText = '🛡️ 攔截 #2';
      inboxTone = 'ok';
    } else if (/^YES/.test(st.inboxSeen)) {
      inboxText = '已記 evt-001';
      inboxTone = 'ok';
    }

    // 4. Shipping DB -> shipments
    var shipmentsText = '— (×0)';
    var shipmentsTone = '';
    if (/漏出貨/.test(st.shipment)) {
      shipmentsText = '漏出貨 (×0)';
      shipmentsTone = 'danger';
    } else if (/幽靈/.test(st.shipment)) {
      shipmentsText = 'SHP-101 幽靈 (×1)';
      shipmentsTone = 'danger';
    } else if (/2 張/.test(st.shipment) || /2 \(/.test(st.shipCount)) {
      shipmentsText = '2 張出貨單! (×2)';
      shipmentsTone = 'danger';
    } else if (st.shipment === 'SHP-101') {
      shipmentsText = 'SHP-101 (×1)';
      shipmentsTone = 'ok';
    }

    // 2a compact pill for Shipping DB
    var dbBCompact;
    if (/漏出貨/.test(st.shipment)) {
      dbBCompact = { text: '漏出貨 · ×0', tone: 'danger' };
    } else if (/幽靈/.test(st.shipment)) {
      dbBCompact = { text: '幽靈 · ×1', tone: 'danger' };
    } else if (/2 張/.test(st.shipment) || /2 \(/.test(st.shipCount)) {
      dbBCompact = { text: '重複 · ×2!', tone: 'danger' };
    } else if (/blocked/.test(st.inboxSeen)) {
      dbBCompact = { text: '🛡️ 去重 · ×1', tone: 'ok' };
    } else if (st.shipment === 'SHP-101') {
      dbBCompact = { text: 'SHP-101 · ×1', tone: 'ok' };
    } else if (st.inboxSeen === 'DISABLED') {
      dbBCompact = { text: '無 Inbox · ×0', tone: 'warn' };
    } else {
      dbBCompact = { text: '×0', tone: '' };
    }

    return {
      orders: { text: ordersText, tone: ordersTone },
      outbox: { text: outboxText, tone: outboxTone },
      dbACompact: dbACompact,
      inbox: { text: inboxText, tone: inboxTone },
      shipments: { text: shipmentsText, tone: shipmentsTone },
      dbBCompact: dbBCompact
    };
  }

  function renderTopologyNodes(scenario, step) {
    var activeNodes = resolveText(step.activeNodes);
    var faultNode = resolveText(step.faultNode);
    var keys = ['svcA', 'dbA', 'relay', 'svcB', 'dbB'];
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i];
      var el = nodeEls[k];
      if (!el) continue;
      var isDisabled = k === 'relay' && !scenario.usesRelay;
      var isFault = faultNode === k;
      var isActive = Array.isArray(activeNodes) && activeNodes.indexOf(k) !== -1;
      el.classList.toggle('is-disabled', isDisabled);
      el.classList.toggle('is-fault', isFault);
      el.classList.toggle('is-active', !isFault && isActive);
    }

    if (txOrderEl) {
      txOrderEl.classList.toggle('is-tx-active', !!resolveText(step.txA));
    }
    if (txShippingEl) {
      txShippingEl.classList.toggle('is-tx-active', !!resolveText(step.txB));
    }

    if (persistEls.subDbA) {
      persistEls.subDbA.textContent = scenario.usesRelay ? 'orders + outbox' : 'orders only';
    }
    if (persistEls.subRelay) {
      var relayState = resolveText(step.state.outboxRelay);
      if (!scenario.usesRelay) {
        persistEls.subRelay.textContent = '未使用';
      } else if (relayMode === 'cdc') {
        if (relayState === 'DONE') {
          persistEls.subRelay.textContent = 'CDC · Offset ✓';
        } else if (relayState === 'CRASHED') {
          persistEls.subRelay.textContent = 'CDC · Offset 未提交 ⚡';
        } else if (
          relayState === 'FETCHED' ||
          relayState === 'CALLING' ||
          relayState === 'WAITING_200' ||
          relayState === 'GOT_200' ||
          relayState === 'TIMEOUT_RETRY' ||
          relayState === 'RETRYING'
        ) {
          persistEls.subRelay.textContent = 'CDC · Offset 未提交';
        } else {
          persistEls.subRelay.textContent = 'CDC (WAL)';
        }
      } else {
        persistEls.subRelay.textContent = 'Polling';
      }
    }
    if (persistEls.subDbB) {
      persistEls.subDbB.textContent = scenario.usesInbox ? 'inbox + shipments' : 'shipments only';
    }

    var derived = deriveCompactStageState(scenario, step);

    if (persistEls.valOrders) {
      persistEls.valOrders.textContent = derived.orders.text;
      applyToneClass(persistEls.rowOrders, derived.orders.tone);
    }
    if (persistEls.valOutbox) {
      persistEls.valOutbox.textContent = derived.outbox.text;
      applyToneClass(persistEls.rowOutbox, derived.outbox.tone);
    }
    if (persistEls.compactDbA) {
      persistEls.compactDbA.textContent = derived.dbACompact.text;
      applyToneClass(persistEls.compactDbA, derived.dbACompact.tone);
    }

    if (persistEls.valInbox) {
      persistEls.valInbox.textContent = derived.inbox.text;
      applyToneClass(persistEls.rowInbox, derived.inbox.tone);
    }
    if (persistEls.valShipments) {
      persistEls.valShipments.textContent = derived.shipments.text;
      applyToneClass(persistEls.rowShipments, derived.shipments.tone);
    }
    if (persistEls.compactDbB) {
      persistEls.compactDbB.textContent = derived.dbBCompact.text;
      applyToneClass(persistEls.compactDbB, derived.dbBCompact.tone);
    }

    return derived;
  }

  function setShowStateDetails(nextState) {
    showStateDetails = !!nextState;
    if (topoStageEl) {
      topoStageEl.classList.toggle('is-state-compact', !showStateDetails);
    }
    if (stateToggleBtnEl) {
      stateToggleBtnEl.setAttribute('aria-pressed', showStateDetails ? 'true' : 'false');
      stateToggleBtnEl.textContent = showStateDetails ? '隱藏表狀態' : '顯示表狀態';
    }
    ['dbA', 'dbB'].forEach(function (k) {
      if (nodeEls[k]) {
        nodeEls[k].setAttribute('aria-expanded', showStateDetails ? 'true' : 'false');
      }
    });
    root.requestAnimationFrame(function () {
      renderTopologyEdges();
    });
  }

  function renderVerdict(step) {
    if (!verdictBadgeEl) return;
    var verdict = resolveText(step.verdict);
    var tone = verdict && verdict.tone;
    var text = verdict && resolveText(verdict.text);
    verdictBadgeEl.className = 'ka-tag oi-verdict-badge';
    if (tone) {
      verdictBadgeEl.classList.add('ka-tag--' + tone);
    }
    verdictBadgeEl.textContent = text || '演練進行中';
  }

  function syncInspectorView() {
    if (panelNarrativeEl && panelLogEl) {
      if (isExpanded) {
        panelNarrativeEl.hidden = false;
        panelLogEl.hidden = false;
      } else {
        panelNarrativeEl.hidden = activeInspectorTab !== 'narrative';
        panelLogEl.hidden = activeInspectorTab !== 'log';
      }
    }

    if (inspectorTabsEl) {
      var tabs = inspectorTabsEl.querySelectorAll('[data-oi-inspector-tab]');
      for (var i = 0; i < tabs.length; i++) {
        var btn = tabs[i];
        var isMatch = btn.dataset.oiInspectorTab === activeInspectorTab;
        btn.classList.toggle('is-active', isMatch);
        btn.setAttribute('aria-selected', isMatch ? 'true' : 'false');
      }
    }
  }

  function setExpanded(nextState, restoreFocus) {
    isExpanded = !!nextState;
    if (simCardEl) {
      simCardEl.classList.toggle('is-expanded', isExpanded);
    }
    if (backdropEl) {
      backdropEl.hidden = !isExpanded;
    }
    document.body.classList.toggle('oi-sim-focus-open', isExpanded);

    if (expandBtnEl) {
      expandBtnEl.setAttribute('aria-expanded', isExpanded ? 'true' : 'false');
    }
    if (expandIconEl) {
      expandIconEl.textContent = isExpanded ? '✕' : '⤢';
    }
    if (expandLabelEl) {
      expandLabelEl.textContent = isExpanded ? '收合全寬' : '專注全寬';
    }

    syncInspectorView();
    root.requestAnimationFrame(function () {
      renderTopologyEdges();
      if (isExpanded && logEl) {
        logEl.scrollTop = logEl.scrollHeight;
      }
    });

    if (!isExpanded && restoreFocus && expandBtnEl) {
      expandBtnEl.focus();
    }
  }

  function renderNarrativeAndLog(scenario, stepIdx) {
    var step = scenario.steps[stepIdx];
    var lastStep = Math.max(0, scenario.steps.length - 1);
    var narTone = resolveText(step.narTone);
    var tagTone = resolveText(step.tagTone);
    narEl.className = 'ka-narrative oi-narrative';
    if (narTone) {
      narEl.classList.add('ka-narrative--' + narTone);
    }

    narStepEl.textContent = stepIdx + '/' + lastStep;
    if (narStepFocusEl) {
      narStepFocusEl.textContent = 'STEP ' + stepIdx + ' / ' + lastStep;
    }
    narTitleEl.textContent = resolveText(step.title);
    narTagEl.className = 'ka-tag';
    if (tagTone) {
      narTagEl.classList.add('ka-tag--' + tagTone);
    }
    narTagEl.textContent = resolveText(step.tag);
    narDescEl.textContent = resolveText(step.desc);
    narImpactEl.textContent = '架構影響：' + resolveText(step.impact);

    if (logCountEl) {
      logCountEl.textContent = String(stepIdx + 1);
    }

    if (logEl) {
      logEl.textContent = '';
      var frag = document.createDocumentFragment();
      for (var i = 0; i <= stepIdx; i++) {
        var s = scenario.steps[i];
        var sTone = resolveText(s.tagTone);
        var row = document.createElement('button');
        row.type = 'button';
        row.className = 'oi-log-row';
        if (sTone === 'ok' || sTone === 'warn' || sTone === 'danger') {
          row.classList.add('is-' + sTone);
        }
        if (i === stepIdx) {
          row.classList.add('is-current');
          row.setAttribute('aria-current', 'step');
        }
        row.dataset.stepIdx = String(i);

        var stepSpan = document.createElement('span');
        stepSpan.className = 'oi-log-row__step';
        stepSpan.textContent = '[' + i + '/' + lastStep + ']';

        var textSpan = document.createElement('span');
        textSpan.className = 'oi-log-row__text';
        textSpan.textContent = resolveText(s.log);

        row.appendChild(stepSpan);
        row.appendChild(textSpan);
        frag.appendChild(row);
      }
      logEl.appendChild(frag);
      logEl.scrollTop = logEl.scrollHeight;
    }
  }

  function updateRelayHint(scenario) {
    if (relayGroupEl) {
      relayGroupEl.classList.toggle('is-inactive', !scenario.usesRelay);
    }
    var hintText = scenario.usesRelay
      ? relayMode === 'cdc'
        ? '目前：CDC 訂閱 WAL 邏輯複製 / Binlog'
        : '目前：Polling 定期查詢 SKIP LOCKED'
      : '此反例未使用 Outbox Relay（切換偏好仍會保留）';
    if (relayHintEl) {
      relayHintEl.textContent = hintText;
    }
    if (relayGroupEl) {
      relayGroupEl.title = hintText;
    }
  }

  /* ========================================================================
     Shared HiDPI Canvas Drawing Primitives (Used by Sec 01 & Sec 03)
     ======================================================================== */
  function toneColor(palette, tone) {
    if (tone === 'ok') return palette.ok;
    if (tone === 'warn') return palette.warn;
    if (tone === 'danger') return palette.danger;
    return palette.accent;
  }

  function toneSoft(palette, tone) {
    if (tone === 'ok') return palette.okSoft;
    if (tone === 'warn') return palette.warnSoft;
    if (tone === 'danger') return palette.dangerSoft;
    return palette.accentSoft;
  }

  function drawRoundedRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  function quadPoint(p0, cp, p1, t) {
    var inv = 1 - t;
    return {
      x: inv * inv * p0.x + 2 * inv * t * cp.x + t * t * p1.x,
      y: inv * inv * p0.y + 2 * inv * t * cp.y + t * t * p1.y
    };
  }

  function quadAngle(p0, cp, p1, t) {
    var dx = 2 * (1 - t) * (cp.x - p0.x) + 2 * t * (p1.x - cp.x);
    var dy = 2 * (1 - t) * (cp.y - p0.y) + 2 * t * (p1.y - cp.y);
    return Math.atan2(dy, dx);
  }

  function drawArrowHead(ctx, tipX, tipY, angle, color) {
    var len = 8;
    ctx.save();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(tipX, tipY);
    ctx.lineTo(tipX - len * Math.cos(angle - Math.PI / 6), tipY - len * Math.sin(angle - Math.PI / 6));
    ctx.lineTo(tipX - len * Math.cos(angle + Math.PI / 6), tipY - len * Math.sin(angle + Math.PI / 6));
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawPillLabel(ctx, x, y, text, color, fill, border, canvasWidth) {
    if (!text) return;
    ctx.save();
    ctx.font = '600 11px "JetBrains Mono", "Noto Sans TC", sans-serif';
    var metrics = ctx.measureText(text);
    var padX = 8;
    var w = metrics.width + padX * 2;
    var h = 20;
    var drawX = x;
    if (typeof canvasWidth === 'number' && canvasWidth > w + 16) {
      drawX = Math.max(w / 2 + 8, Math.min(canvasWidth - w / 2 - 8, x));
    }
    drawRoundedRect(ctx, drawX - w / 2, y - h / 2, w, h, 5);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = border;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, drawX, y + 0.5);
    ctx.restore();
  }

  /* ========================================================================
     Section 01: Side-by-Side Dual-Write Micro-Animation Engine
     ======================================================================== */
  var DUAL_WRITE_CONFIGS = {
    orderA: {
      canvasId: 'oi-dw-canvas-a',
      playBtnId: 'oi-dw-play-a',
      captionId: 'oi-dw-caption-a',
      stepsSelector: '[data-oi-dw-steps="orderA"] [data-step]',
      steps: [
        {
          caption: '待機：顧客對訂單 ORD-101 發起付款，訂單服務準備寫入 DB 並呼叫出貨服務 API。',
          captionTone: '',
          svc: { sub: 'Order Service', state: 'idle' },
          db: { sub: 'PENDING', state: 'idle' },
          target: { sub: '待機', state: 'idle' },
          leftEdge: null,
          rightEdge: null,
          packet: null,
          mismatchPill: null
        },
        {
          caption: '1. 先寫 Order DB：ORD-101 提交成為 PAID ✓（顧客已扣款）。',
          captionTone: 'ok',
          svc: { sub: 'Order Service', state: 'active' },
          db: { sub: 'PAID ✓', state: 'ok' },
          target: { sub: '待機', state: 'idle' },
          leftEdge: { tone: 'ok', label: '1. COMMIT PAID', dashed: false },
          rightEdge: null,
          packet: { edge: 'left', tone: 'ok', animate: true },
          mismatchPill: null
        },
        {
          caption: '2. ⚡ 非原子空窗期中斷：正要呼叫 API 前服務當機，出貨服務沒收到！',
          captionTone: 'danger',
          svc: { sub: '⚡ 服務當機', state: 'danger' },
          db: { sub: 'PAID ✓', state: 'ok' },
          target: { sub: '未收到 · 0 出貨', state: 'danger' },
          leftEdge: { tone: 'ok', label: '', dashed: false },
          rightEdge: { tone: 'danger', label: '⚡ 呼叫前中斷', dashed: true },
          packet: { edge: 'right', tone: 'danger', haltAt: 0.74 },
          mismatchPill: null
        },
        {
          caption: '結果（漏出貨）：顧客已付款 PAID，出貨服務卻從未收到通知。',
          captionTone: 'danger',
          svc: { sub: '重啟後已遺忘', state: 'idle' },
          db: { sub: 'PAID ✓', state: 'ok' },
          target: { sub: '未收到 · 0 出貨', state: 'danger' },
          leftEdge: { tone: 'ok', label: '', dashed: false },
          rightEdge: { tone: 'danger', label: '', dashed: true },
          packet: null,
          mismatchPill: 'PAID ✓ ≠ 0 出貨 ✗'
        }
      ]
    },
    orderB: {
      canvasId: 'oi-dw-canvas-b',
      playBtnId: 'oi-dw-play-b',
      captionId: 'oi-dw-caption-b',
      stepsSelector: '[data-oi-dw-steps="orderB"] [data-step]',
      steps: [
        {
          caption: '待機：顧客對訂單 ORD-101 發起付款，這次改為先呼叫出貨服務 API 再寫 DB。',
          captionTone: '',
          svc: { sub: 'Order Service', state: 'idle' },
          db: { sub: 'PENDING', state: 'idle' },
          target: { sub: '待機', state: 'idle' },
          leftEdge: null,
          rightEdge: null,
          packet: null,
          mismatchPill: null
        },
        {
          caption: '1. 先呼叫 API：POST /shipments 回傳 200 OK ✓，倉庫已開單且無法撤回。',
          captionTone: 'warn',
          svc: { sub: 'Order Service', state: 'warn' },
          db: { sub: 'PENDING', state: 'idle' },
          target: { sub: '已受理 SHP-101 ✓', state: 'warn' },
          leftEdge: null,
          rightEdge: { tone: 'warn', label: '1. POST /shipments', dashed: false },
          packet: { edge: 'right', tone: 'warn', animate: true },
          mismatchPill: null
        },
        {
          caption: '2. ⚡ Order DB 寫入失敗：服務中斷、斷線或約束／版本衝突，無法更新為 PAID，訂單仍是 PENDING！',
          captionTone: 'danger',
          svc: { sub: '⚡ 寫入失敗', state: 'danger' },
          db: { sub: '寫入失敗 ✗', state: 'danger' },
          target: { sub: '已受理 SHP-101 ✓', state: 'warn' },
          leftEdge: { tone: 'danger', label: '⚡ 寫入失敗', dashed: true },
          rightEdge: { tone: 'warn', label: '', dashed: false },
          packet: { edge: 'left', tone: 'danger', haltAt: 0.74 },
          mismatchPill: null
        },
        {
          caption: '結果（沒成交卻出貨）：Order DB 仍是 PENDING，倉庫卻已寄出 SHP-101。',
          captionTone: 'danger',
          svc: { sub: 'Order Service', state: 'idle' },
          db: { sub: 'PENDING ✗', state: 'danger' },
          target: { sub: '誤出貨 SHP-101!', state: 'danger' },
          leftEdge: { tone: 'danger', label: '', dashed: true },
          rightEdge: { tone: 'warn', label: '', dashed: false },
          packet: null,
          mismatchPill: '未成交 ✗ ≠ 已出貨 !'
        }
      ]
    }
  };

  var dualWriteControllers = [];

  function initDualWriteMiniStages() {
    var dualSectionEl = document.getElementById('sec-dual-write');
    var keys = ['orderA', 'orderB'];

    keys.forEach(function (key) {
      var cfg = DUAL_WRITE_CONFIGS[key];
      var dwCanvas = document.getElementById(cfg.canvasId);
      var dwPlayBtn = document.getElementById(cfg.playBtnId);
      var dwCaption = document.getElementById(cfg.captionId);
      var stepBtns = document.querySelectorAll(cfg.stepsSelector);

      if (!dwCanvas) return;

      var ctrl = {
        key: key,
        stepIdx: prefersReducedMotion ? cfg.steps.length - 1 : 0,
        isPlaying: false,
        userPaused: false,
        inView: false,
        packetT: 1,
        rafId: null,
        timerId: null
      };

      function getTriGeometry(width) {
        var boxW = Math.min(138, Math.max(114, Math.floor(width * 0.40)));
        var boxH = 44;
        var svc = { x: width / 2, y: 36, title: '訂單服務' };
        var db = {
          x: Math.max(boxW / 2 + 8, width * 0.25),
          y: 148,
          title: 'Order DB'
        };
        var target = {
          x: Math.min(width - boxW / 2 - 8, width * 0.75),
          y: 148,
          title: '出貨服務 API'
        };
        var hh = boxH / 2;
        var leftP0 = { x: svc.x - boxW * 0.22, y: svc.y + hh };
        var leftP1 = { x: db.x + boxW * 0.12, y: db.y - hh };
        var leftCp = { x: (leftP0.x + leftP1.x) / 2 - 14, y: (leftP0.y + leftP1.y) / 2 };

        var rightP0 = { x: svc.x + boxW * 0.22, y: svc.y + hh };
        var rightP1 = { x: target.x - boxW * 0.12, y: target.y - hh };
        var rightCp = { x: (rightP0.x + rightP1.x) / 2 + 14, y: (rightP0.y + rightP1.y) / 2 };

        return {
          width: width,
          boxW: boxW,
          boxH: boxH,
          svc: svc,
          db: db,
          target: target,
          left: {
            p0: leftP0,
            cp: leftCp,
            p1: leftP1,
            labelPos: { x: quadPoint(leftP0, leftCp, leftP1, 0.28).x - 8, y: 77 }
          },
          right: {
            p0: rightP0,
            cp: rightCp,
            p1: rightP1,
            labelPos: { x: quadPoint(rightP0, rightCp, rightP1, 0.28).x + 8, y: 77 }
          }
        };
      }

      function drawMini() {
        var palette = KA.getPalette();
        var setup = KA.setupHiDPICanvas(dwCanvas, 196);
        if (!setup || !setup.ctx) return;
        var ctx = setup.ctx;
        var g = getTriGeometry(setup.width);
        var st = cfg.steps[ctrl.stepIdx];

        ctx.clearRect(0, 0, setup.width, setup.height);

        // Subtle grid
        ctx.save();
        ctx.strokeStyle = palette.border;
        ctx.globalAlpha = 0.22;
        ctx.lineWidth = 1;
        for (var gx = 24; gx < setup.width; gx += 28) {
          ctx.beginPath();
          ctx.moveTo(gx, 0);
          ctx.lineTo(gx, setup.height);
          ctx.stroke();
        }
        for (var gy = 24; gy < setup.height; gy += 28) {
          ctx.beginPath();
          ctx.moveTo(0, gy);
          ctx.lineTo(setup.width, gy);
          ctx.stroke();
        }
        ctx.restore();

        // Base inactive connectors
        [g.left, g.right].forEach(function (curve) {
          ctx.save();
          ctx.strokeStyle = palette.borderStrong;
          ctx.globalAlpha = 0.45;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(curve.p0.x, curve.p0.y);
          ctx.quadraticCurveTo(curve.cp.x, curve.cp.y, curve.p1.x, curve.p1.y);
          ctx.stroke();
          ctx.restore();
        });

        function drawMiniEdge(curve, edgeSpec) {
          if (!edgeSpec) return;
          var col = toneColor(palette, edgeSpec.tone);
          ctx.save();
          ctx.strokeStyle = col;
          ctx.lineWidth = 2.4;
          if (edgeSpec.dashed) {
            ctx.setLineDash([5, 4]);
          }
          ctx.beginPath();
          ctx.moveTo(curve.p0.x, curve.p0.y);
          ctx.quadraticCurveTo(curve.cp.x, curve.cp.y, curve.p1.x, curve.p1.y);
          ctx.stroke();
          ctx.setLineDash([]);
          var ang = quadAngle(curve.p0, curve.cp, curve.p1, 0.98);
          drawArrowHead(ctx, curve.p1.x, curve.p1.y, ang, col);
          ctx.restore();

          if (edgeSpec.label) {
            drawPillLabel(
              ctx,
              curve.labelPos.x,
              curve.labelPos.y,
              edgeSpec.label,
              col,
              palette.surface,
              col,
              setup.width
            );
          }
        }

        drawMiniEdge(g.left, st.leftEdge);
        drawMiniEdge(g.right, st.rightEdge);

        // Draw packet orb or halted burst
        if (st.packet) {
          var pCurve = st.packet.edge === 'left' ? g.left : g.right;
          var t = st.packet.haltAt
            ? st.packet.haltAt
            : prefersReducedMotion
            ? 0.78
            : ctrl.packetT;
          var pos = quadPoint(pCurve.p0, pCurve.cp, pCurve.p1, t);
          var pCol = toneColor(palette, st.packet.tone);
          var pHalo = toneSoft(palette, st.packet.tone);

          ctx.save();
          ctx.beginPath();
          ctx.arc(pos.x, pos.y, 11, 0, Math.PI * 2);
          ctx.fillStyle = pHalo;
          ctx.fill();

          ctx.beginPath();
          ctx.arc(pos.x, pos.y, 5.5, 0, Math.PI * 2);
          ctx.fillStyle = pCol;
          ctx.fill();
          ctx.lineWidth = 1.6;
          ctx.strokeStyle = palette.surface;
          ctx.stroke();

          if (st.packet.haltAt) {
            ctx.strokeStyle = palette.surface;
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.moveTo(pos.x - 2.6, pos.y - 2.6);
            ctx.lineTo(pos.x + 2.6, pos.y + 2.6);
            ctx.moveTo(pos.x + 2.6, pos.y - 2.6);
            ctx.lineTo(pos.x - 2.6, pos.y + 2.6);
            ctx.stroke();
          }
          ctx.restore();
        }

        // Draw Step 3 asymmetry comparison pill centered cleanly in corridor
        if (st.mismatchPill) {
          var midY = 94;
          ctx.save();
          ctx.strokeStyle = palette.danger;
          ctx.globalAlpha = 0.55;
          ctx.lineWidth = 1.3;
          ctx.setLineDash([4, 3]);
          ctx.beginPath();
          ctx.moveTo(g.db.x + g.boxW * 0.28, g.db.y - g.boxH / 2);
          ctx.lineTo(setup.width / 2 - 22, midY + 10);
          ctx.moveTo(g.target.x - g.boxW * 0.28, g.target.y - g.boxH / 2);
          ctx.lineTo(setup.width / 2 + 22, midY + 10);
          ctx.stroke();
          ctx.restore();

          drawPillLabel(
            ctx,
            setup.width / 2,
            midY,
            st.mismatchPill,
            palette.danger,
            palette.dangerSoft,
            palette.danger,
            setup.width
          );
        }

        // Draw 3 Nodes
        function drawMiniNode(node, spec) {
          var x = node.x - g.boxW / 2;
          var y = node.y - g.boxH / 2;
          var fill = palette.surface;
          var stroke = palette.borderStrong;
          var lw = 1.3;
          var titleCol = palette.ink;
          var subCol = palette.muted;

          if (spec.state === 'ok') {
            fill = palette.okSoft;
            stroke = palette.ok;
            lw = 2;
            subCol = palette.ok;
          } else if (spec.state === 'warn') {
            fill = palette.warnSoft;
            stroke = palette.warn;
            lw = 2;
            subCol = palette.warn;
          } else if (spec.state === 'danger') {
            fill = palette.dangerSoft;
            stroke = palette.danger;
            lw = 2.1;
            titleCol = palette.danger;
            subCol = palette.danger;
          } else if (spec.state === 'active') {
            fill = palette.elevated;
            stroke = palette.accent;
            lw = 2;
            subCol = palette.accent;
          }

          ctx.save();
          drawRoundedRect(ctx, x, y, g.boxW, g.boxH, 9);
          ctx.fillStyle = fill;
          ctx.fill();
          ctx.strokeStyle = stroke;
          ctx.lineWidth = lw;
          ctx.stroke();

          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.font = '700 12px "Plus Jakarta Sans", "Noto Sans TC", sans-serif';
          ctx.fillStyle = titleCol;
          ctx.fillText(node.title, node.x, node.y - 8);

          ctx.font = '600 10px "JetBrains Mono", "Noto Sans TC", sans-serif';
          ctx.fillStyle = subCol;
          ctx.fillText(spec.sub, node.x, node.y + 9);
          ctx.restore();
        }

        drawMiniNode(g.svc, st.svc);
        drawMiniNode(g.db, st.db);
        drawMiniNode(g.target, st.target);
      }

      function syncUI() {
        var st = cfg.steps[ctrl.stepIdx];
        if (dwCaption) {
          dwCaption.className = 'oi-dw-caption';
          if (st.captionTone) {
            dwCaption.classList.add('is-' + st.captionTone);
          }
          dwCaption.textContent = st.caption;
        }
        if (dwPlayBtn) {
          dwPlayBtn.textContent = ctrl.isPlaying ? '⏸ 暫停' : '▶ 播放';
          dwPlayBtn.setAttribute('aria-pressed', ctrl.isPlaying ? 'true' : 'false');
        }
        for (var i = 0; i < stepBtns.length; i++) {
          var b = stepBtns[i];
          var bIdx = Number(b.dataset.step);
          var isAct = bIdx === ctrl.stepIdx;
          b.classList.remove('is-active', 'is-warn', 'is-danger');
          if (isAct) {
            b.classList.add('is-active');
            if (st.captionTone === 'warn') b.classList.add('is-warn');
            if (st.captionTone === 'danger') b.classList.add('is-danger');
          }
          b.setAttribute('aria-selected', isAct ? 'true' : 'false');
        }
      }

      function stopAnim() {
        if (ctrl.rafId) {
          root.cancelAnimationFrame(ctrl.rafId);
          ctrl.rafId = null;
        }
      }

      function clearStepTimer() {
        if (ctrl.timerId) {
          clearTimeout(ctrl.timerId);
          ctrl.timerId = null;
        }
      }

      function setStep(idx, triggerAnim) {
        ctrl.stepIdx = Math.max(0, Math.min(cfg.steps.length - 1, idx));
        syncUI();
        stopAnim();

        var st = cfg.steps[ctrl.stepIdx];
        if (triggerAnim && st.packet && st.packet.animate && !prefersReducedMotion) {
          ctrl.packetT = 0.12;
          var startTs = null;
          var duration = 560;
          function tick(ts) {
            if (!startTs) startTs = ts;
            var raw = Math.min(1, (ts - startTs) / duration);
            var eased = 1 - Math.pow(1 - raw, 3);
            ctrl.packetT = 0.12 + eased * 0.66;
            drawMini();
            if (raw < 1) {
              ctrl.rafId = root.requestAnimationFrame(tick);
            } else {
              ctrl.rafId = null;
            }
          }
          ctrl.rafId = root.requestAnimationFrame(tick);
        } else {
          ctrl.packetT = 0.78;
          drawMini();
        }
      }

      function scheduleNext() {
        clearStepTimer();
        if (!ctrl.isPlaying) return;
        var delay = ctrl.stepIdx === cfg.steps.length - 1 ? 3200 : 2200;
        ctrl.timerId = setTimeout(function () {
          if (!ctrl.isPlaying) return;
          var nextIdx = (ctrl.stepIdx + 1) % cfg.steps.length;
          setStep(nextIdx, true);
          scheduleNext();
        }, delay);
      }

      function startPlay() {
        if (ctrl.isPlaying) return;
        ctrl.isPlaying = true;
        syncUI();
        scheduleNext();
      }

      function pausePlay(byUser) {
        if (byUser) ctrl.userPaused = true;
        ctrl.isPlaying = false;
        clearStepTimer();
        syncUI();
      }

      if (dwPlayBtn) {
        dwPlayBtn.addEventListener('click', function () {
          if (ctrl.isPlaying) {
            pausePlay(true);
          } else {
            ctrl.userPaused = false;
            if (ctrl.stepIdx === cfg.steps.length - 1) {
              setStep(0, true);
            }
            startPlay();
          }
        });
      }

      for (var i = 0; i < stepBtns.length; i++) {
        (function (btn) {
          btn.addEventListener('click', function () {
            pausePlay(true);
            setStep(Number(btn.dataset.step) || 0, true);
          });
        })(stepBtns[i]);
      }

      ctrl.redraw = drawMini;
      ctrl.onVisibility = function (visible) {
        ctrl.inView = visible;
        if (visible) {
          drawMini();
          if (!prefersReducedMotion && !ctrl.userPaused) {
            startPlay();
          }
        } else {
          pausePlay(false);
        }
      };

      setStep(ctrl.stepIdx, false);
      dualWriteControllers.push(ctrl);
    });

    // Bind Jump-to-Simulator links in Section 01
    var jumpLinks = document.querySelectorAll('[data-oi-jump-scenario]');
    for (var j = 0; j < jumpLinks.length; j++) {
      (function (link) {
        link.addEventListener('click', function (e) {
          e.preventDefault();
          var targetIdx = Number(link.dataset.oiJumpScenario) || 0;
          if (playback) playback.pause();
          selectScenario(targetIdx);
          var simSec = document.getElementById('sec-simulator');
          if (simSec && simSec.scrollIntoView) {
            simSec.scrollIntoView({ behavior: prefersReducedMotion ? 'auto' : 'smooth', block: 'start' });
          }
        });
      })(jumpLinks[j]);
    }

    // Observe Section 01 visibility for calm auto-play
    if (dualSectionEl && 'IntersectionObserver' in root) {
      var io = new IntersectionObserver(
        function (entries) {
          entries.forEach(function (entry) {
            dualWriteControllers.forEach(function (c) {
              c.onVisibility(entry.isIntersecting);
            });
          });
        },
        { threshold: 0.18 }
      );
      io.observe(dualSectionEl);
    } else if (!prefersReducedMotion) {
      dualWriteControllers.forEach(function (c) {
        c.onVisibility(true);
      });
    }
  }

  /* ========================================================================
     Section 03: SVG Topology Edge & Packet Renderer (Anchored to Live DOM Nodes)
     ======================================================================== */
  var SVG_NS = 'http://www.w3.org/2000/svg';

  function createSvgEl(tag, attrs) {
    var el = document.createElementNS(SVG_NS, tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        el.setAttribute(k, String(attrs[k]));
      });
    }
    return el;
  }

  function getDomEdgeCurve(rects, isMobile, stageW, fromKey, toKey) {
    var a = rects[fromKey];
    var b = rects[toKey];
    if (!a || !b) return null;

    if (!isMobile) {
      if (fromKey === 'svcA' && toKey === 'dbA') {
        return {
          p0: { x: a.cx, y: a.bottom },
          cp: { x: a.cx, y: (a.bottom + b.top) / 2 },
          p1: { x: b.cx, y: b.top },
          labelPos: { x: a.cx, y: (a.bottom + b.top) / 2 }
        };
      }
      if (fromKey === 'dbA' && toKey === 'svcA') {
        return {
          p0: { x: a.cx, y: a.top },
          cp: { x: a.cx, y: (a.top + b.bottom) / 2 },
          p1: { x: b.cx, y: b.bottom },
          labelPos: { x: a.cx, y: (a.top + b.bottom) / 2 }
        };
      }
      if (fromKey === 'svcB' && toKey === 'dbB') {
        return {
          p0: { x: a.cx, y: a.bottom },
          cp: { x: a.cx, y: (a.bottom + b.top) / 2 },
          p1: { x: b.cx, y: b.top },
          labelPos: { x: a.cx, y: (a.bottom + b.top) / 2 }
        };
      }
      if (fromKey === 'dbA' && toKey === 'relay') {
        var startY = a.top + Math.min(24, a.h * 0.44);
        var d0 = { x: a.right, y: startY };
        var d1 = { x: b.cx, y: b.bottom };
        var dcp = { x: b.cx, y: startY };
        var dmid = quadPoint(d0, dcp, d1, 0.52);
        return {
          p0: d0,
          cp: dcp,
          p1: d1,
          labelPos: { x: dmid.x, y: dmid.y + 2 }
        };
      }
      if (fromKey === 'relay' && toKey === 'dbA') {
        var rStartY = b.top + Math.min(24, b.h * 0.44);
        var r0 = { x: a.cx, y: a.bottom };
        var r1 = { x: b.right, y: rStartY };
        var rcp = { x: a.cx, y: rStartY };
        var rmid = quadPoint(r0, rcp, r1, 0.48);
        return {
          p0: r0,
          cp: rcp,
          p1: r1,
          labelPos: { x: rmid.x, y: rmid.y + 2 }
        };
      }
      if ((fromKey === 'svcA' && toKey === 'svcB') || (fromKey === 'svcB' && toKey === 'svcA')) {
        var s0 = { x: a.cx, y: a.top };
        var s1 = { x: b.cx, y: b.top };
        var topY = Math.min(a.top, b.top);
        var scpY = Math.max(4, topY - (isExpanded ? 54 : 46));
        var scp = { x: (s0.x + s1.x) / 2, y: scpY };
        return {
          p0: s0,
          cp: scp,
          p1: s1,
          labelPos: { x: scp.x, y: Math.max(14, topY - (isExpanded ? 34 : 28)) }
        };
      }
      if (fromKey === 'svcB' && toKey === 'relay') {
        var k0 = { x: a.left, y: a.bottom - 10 };
        var k1 = { x: b.right, y: b.bottom - 10 };
        var baseBottom = Math.max(a.bottom, b.bottom);
        var kcp = { x: (k0.x + k1.x) / 2, y: baseBottom + (isExpanded ? 44 : 36) };
        return {
          p0: k0,
          cp: kcp,
          p1: k1,
          labelPos: { x: kcp.x, y: baseBottom + (isExpanded ? 24 : 20) }
        };
      }

      var h0 = { x: a.right, y: a.cy };
      var h1 = { x: b.left, y: b.cy };
      return {
        p0: h0,
        cp: { x: (h0.x + h1.x) / 2, y: a.cy },
        p1: h1,
        labelPos: { x: (h0.x + h1.x) / 2, y: Math.min(a.top, b.top) - 14 }
      };
    }

    // Mobile Single-Column Vertical Routes
    var gutterX = Math.max(rects.svcA.right + 18, stageW - 10);
    if ((fromKey === 'svcA' && toKey === 'svcB') || (fromKey === 'svcB' && toKey === 'svcA') || (fromKey === 'svcB' && toKey === 'relay')) {
      var mb0 = { x: a.right, y: a.cy };
      var mb1 = { x: b.right, y: b.cy };
      var mbcp = { x: gutterX, y: (mb0.y + mb1.y) / 2 };
      return {
        p0: mb0,
        cp: mbcp,
        p1: mb1,
        labelPos: { x: rects.relay.cx + 34, y: (rects.relay.bottom + rects.svcB.top) / 2 }
      };
    }

    var isDown = b.cy >= a.cy;
    var v0Y = isDown ? a.bottom : a.top;
    var v1Y = isDown ? b.top : b.bottom;
    var v0 = { x: a.cx, y: v0Y };
    var v1 = { x: b.cx, y: v1Y };
    var vMid = { x: (v0.x + v1.x) / 2, y: (v0.y + v1.y) / 2 };
    var vLabelY =
      fromKey === 'dbA' && toKey === 'relay'
        ? v1.y - 16
        : fromKey === 'relay' && toKey === 'dbA'
        ? v0.y - 16
        : vMid.y;
    return {
      p0: v0,
      cp: vMid,
      p1: v1,
      labelPos: { x: vMid.x, y: vLabelY }
    };
  }

  function updatePacketOrbPosition() {
    if (!currentPacketCurve || !packetHaloEl || !packetCoreEl) return;
    var t = prefersReducedMotion ? 0.78 : packetProgress;
    var pos = quadPoint(currentPacketCurve.p0, currentPacketCurve.cp, currentPacketCurve.p1, t);
    packetHaloEl.setAttribute('cx', pos.x.toFixed(1));
    packetHaloEl.setAttribute('cy', pos.y.toFixed(1));
    packetCoreEl.setAttribute('cx', pos.x.toFixed(1));
    packetCoreEl.setAttribute('cy', pos.y.toFixed(1));
  }

  function renderTopologyEdges() {
    if (!topoStageEl || !topoSvgEl) return;
    var stageW = topoStageEl.clientWidth;
    if (!stageW) return;

    var isMobile = stageW < 660;
    topoStageEl.classList.toggle('is-mobile-layout', isMobile);

    var stageRect = topoStageEl.getBoundingClientRect();
    var stageH = topoStageEl.clientHeight || stageRect.height;
    if (!stageRect.width || !stageH) return;

    function relRect(el) {
      if (!el) return null;
      var r = el.getBoundingClientRect();
      return {
        left: r.left - stageRect.left,
        right: r.right - stageRect.left,
        top: r.top - stageRect.top,
        bottom: r.bottom - stageRect.top,
        w: r.width,
        h: r.height,
        cx: r.left - stageRect.left + r.width / 2,
        cy: r.top - stageRect.top + r.height / 2
      };
    }

    var rects = {
      svcA: relRect(nodeEls.svcA),
      dbA: relRect(nodeEls.dbA),
      relay: relRect(nodeEls.relay),
      svcB: relRect(nodeEls.svcB),
      dbB: relRect(nodeEls.dbB)
    };

    topoSvgEl.setAttribute('viewBox', '0 0 ' + stageW + ' ' + stageH);
    topoSvgEl.setAttribute('width', String(stageW));
    topoSvgEl.setAttribute('height', String(stageH));
    topoSvgEl.textContent = '';

    if (topoLabelsEl) {
      topoLabelsEl.textContent = '';
    }

    currentPacketCurve = null;
    packetHaloEl = null;
    packetCoreEl = null;

    var palette = KA.getPalette();
    var scenario = SCENARIOS[currentScenarioIdx];
    var step = scenario.steps[currentStepIdx];

    // Base Structural Connectors
    var baseConnections = scenario.usesRelay
      ? [
          ['svcA', 'dbA'],
          ['dbA', 'relay'],
          ['relay', 'svcB'],
          ['svcB', 'dbB']
        ]
      : [
          ['svcA', 'dbA'],
          ['svcA', 'svcB'],
          ['svcB', 'dbB']
        ];

    baseConnections.forEach(function (pair) {
      var curve = getDomEdgeCurve(rects, isMobile, stageW, pair[0], pair[1]);
      if (!curve) return;
      var d =
        'M ' +
        curve.p0.x.toFixed(1) +
        ' ' +
        curve.p0.y.toFixed(1) +
        ' Q ' +
        curve.cp.x.toFixed(1) +
        ' ' +
        curve.cp.y.toFixed(1) +
        ' ' +
        curve.p1.x.toFixed(1) +
        ' ' +
        curve.p1.y.toFixed(1);
      topoSvgEl.appendChild(
        createSvgEl('path', {
          d: d,
          fill: 'none',
          stroke: palette.borderStrong,
          'stroke-width': '1.5',
          'stroke-opacity': '0.55'
        })
      );
    });

    // 3. Highlighted Active / Fault Edge + Arrowhead + Clamped HTML Pill Label
    function drawSvgEdge(edgeSpec, isFault) {
      if (!edgeSpec) return;
      var curve = getDomEdgeCurve(rects, isMobile, stageW, edgeSpec.from, edgeSpec.to);
      if (!curve) return;

      var tone = edgeSpec.tone || (isFault ? 'danger' : 'accent');
      var col = toneColor(palette, tone);
      var endAng = quadAngle(curve.p0, curve.cp, curve.p1, 0.98);
      var lineEndX = curve.p1.x - 3 * Math.cos(endAng);
      var lineEndY = curve.p1.y - 3 * Math.sin(endAng);

      var d =
        'M ' +
        curve.p0.x.toFixed(1) +
        ' ' +
        curve.p0.y.toFixed(1) +
        ' Q ' +
        curve.cp.x.toFixed(1) +
        ' ' +
        curve.cp.y.toFixed(1) +
        ' ' +
        lineEndX.toFixed(1) +
        ' ' +
        lineEndY.toFixed(1);

      var pathAttrs = {
        d: d,
        fill: 'none',
        stroke: col,
        'stroke-width': '2.6',
        'stroke-linecap': 'round'
      };
      if (isFault) {
        pathAttrs['stroke-dasharray'] = '6 4';
      }
      topoSvgEl.appendChild(createSvgEl('path', pathAttrs));

      var len = 8.5;
      var ax1 = curve.p1.x - len * Math.cos(endAng - Math.PI / 6);
      var ay1 = curve.p1.y - len * Math.sin(endAng - Math.PI / 6);
      var ax2 = curve.p1.x - len * Math.cos(endAng + Math.PI / 6);
      var ay2 = curve.p1.y - len * Math.sin(endAng + Math.PI / 6);

      topoSvgEl.appendChild(
        createSvgEl('polygon', {
          points:
            curve.p1.x.toFixed(1) +
            ',' +
            curve.p1.y.toFixed(1) +
            ' ' +
            ax1.toFixed(1) +
            ',' +
            ay1.toFixed(1) +
            ' ' +
            ax2.toFixed(1) +
            ',' +
            ay2.toFixed(1),
          fill: col
        })
      );

      var labelStr = resolveText(edgeSpec.label);
      if (labelStr && topoLabelsEl) {
        var pill = document.createElement('span');
        pill.className = 'oi-edge-pill';
        if (tone === 'ok' || tone === 'warn' || tone === 'danger') {
          pill.classList.add('is-' + tone);
        }
        pill.textContent = labelStr;
        pill.style.left = curve.labelPos.x.toFixed(1) + 'px';
        pill.style.top = curve.labelPos.y.toFixed(1) + 'px';
        topoLabelsEl.appendChild(pill);

        var pw = pill.offsetWidth || 72;
        var ph = pill.offsetHeight || 20;
        var clampedX = Math.max(pw / 2 + 6, Math.min(stageW - pw / 2 - 6, curve.labelPos.x));
        var clampedY = Math.max(ph / 2 + 4, Math.min(stageH - ph / 2 - 4, curve.labelPos.y));
        pill.style.left = clampedX.toFixed(1) + 'px';
        pill.style.top = clampedY.toFixed(1) + 'px';
      }
    }

    drawSvgEdge(resolveText(step.edge), false);
    drawSvgEdge(resolveText(step.faultEdge), true);

    // 4. Animated Glowing Packet Orb along active edge
    var packetSpec = resolveText(step.packet);
    if (packetSpec) {
      var pCurve = getDomEdgeCurve(rects, isMobile, stageW, packetSpec.from, packetSpec.to);
      if (pCurve) {
        currentPacketCurve = pCurve;
        var pCol = toneColor(palette, packetSpec.tone || 'accent');
        var pHalo = toneSoft(palette, packetSpec.tone || 'accent');

        packetHaloEl = createSvgEl('circle', {
          r: '12',
          fill: pHalo
        });
        packetCoreEl = createSvgEl('circle', {
          r: '6',
          fill: pCol,
          stroke: palette.surface,
          'stroke-width': '1.8'
        });

        topoSvgEl.appendChild(packetHaloEl);
        topoSvgEl.appendChild(packetCoreEl);
        updatePacketOrbPosition();
      }
    }
  }

  function startPacketAnimation() {
    if (animRafId) {
      root.cancelAnimationFrame(animRafId);
      animRafId = null;
    }
    var scenario = SCENARIOS[currentScenarioIdx];
    var step = scenario.steps[currentStepIdx];
    var packetSpec = resolveText(step.packet);
    if (!packetSpec || prefersReducedMotion) {
      packetProgress = 0.78;
      renderTopologyEdges();
      return;
    }

    packetProgress = 0.14;
    renderTopologyEdges();

    var startTs = null;
    var duration = 520;

    function tick(ts) {
      if (!startTs) startTs = ts;
      var elapsed = ts - startTs;
      var raw = Math.min(1, elapsed / duration);
      var eased = 1 - Math.pow(1 - raw, 3);
      packetProgress = 0.14 + eased * 0.7;
      if (currentPacketCurve && packetHaloEl && packetCoreEl) {
        updatePacketOrbPosition();
      } else {
        renderTopologyEdges();
      }
      if (raw < 1) {
        animRafId = root.requestAnimationFrame(tick);
      } else {
        animRafId = null;
      }
    }

    animRafId = root.requestAnimationFrame(tick);
  }

  function renderAll(triggerAnim) {
    var scenario = SCENARIOS[currentScenarioIdx];
    var step = scenario.steps[currentStepIdx];

    updateRelayHint(scenario);
    renderTopologyNodes(scenario, step);
    renderVerdict(step);
    renderNarrativeAndLog(scenario, currentStepIdx);

    if (triggerAnim) {
      startPacketAnimation();
    } else {
      renderTopologyEdges();
    }
  }

  function syncScenarioControls() {
    if (scenarioSelectEl) {
      scenarioSelectEl.value = String(currentScenarioIdx);
    }
    if (scenarioPrevEl) {
      scenarioPrevEl.disabled = currentScenarioIdx <= 0;
    }
    if (scenarioNextEl) {
      scenarioNextEl.disabled = currentScenarioIdx >= SCENARIOS.length - 1;
    }
  }

  function selectScenario(idx) {
    var parsed = Math.max(0, Math.min(SCENARIOS.length - 1, Number(idx) || 0));
    currentScenarioIdx = parsed;
    currentStepIdx = 0;
    syncScenarioControls();

    if (playback) {
      playback.setStepCount(SCENARIOS[currentScenarioIdx].steps.length, true);
    } else {
      renderAll(true);
    }
  }

  // Bind Playback Controller
  playback = KA.createPlaybackController({
    container: playbackHost,
    stepCount: SCENARIOS[currentScenarioIdx].steps.length,
    intervalMs: 2600,
    speeds: [0.75, 1, 1.5],
    autoInit: false,
    onStep: function (idx) {
      currentStepIdx = idx;
      renderAll(true);
    }
  });

  // Bind State Detail Visibility Toggle (Button + Clickable Persistence Nodes)
  if (stateToggleBtnEl) {
    stateToggleBtnEl.addEventListener('click', function () {
      setShowStateDetails(!showStateDetails);
    });
  }

  if (topoStageEl) {
    topoStageEl.addEventListener('click', function (e) {
      var target = e.target && e.target.closest('[data-persist-toggle]');
      if (!target) return;
      setShowStateDetails(!showStateDetails);
    });

    topoStageEl.addEventListener('keydown', function (e) {
      var target = e.target && e.target.closest('[data-persist-toggle]');
      if (!target) return;
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        setShowStateDetails(!showStateDetails);
      }
    });
  }

  // Bind Scenario Picker (Dropdown + Prev/Next)
  if (scenarioSelectEl) {
    scenarioSelectEl.addEventListener('change', function () {
      selectScenario(scenarioSelectEl.value);
    });
  }
  if (scenarioPrevEl) {
    scenarioPrevEl.addEventListener('click', function () {
      if (currentScenarioIdx > 0) {
        selectScenario(currentScenarioIdx - 1);
      }
    });
  }
  if (scenarioNextEl) {
    scenarioNextEl.addEventListener('click', function () {
      if (currentScenarioIdx < SCENARIOS.length - 1) {
        selectScenario(currentScenarioIdx + 1);
      }
    });
  }

  // Bind Relay Mode Segmented Control
  if (relayModeEl) {
    relayModeEl.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-relay]');
      if (!btn) return;
      var nextMode = btn.dataset.relay === 'cdc' ? 'cdc' : 'polling';
      if (nextMode === relayMode) return;
      relayMode = nextMode;
      var btns = relayModeEl.querySelectorAll('[data-relay]');
      for (var i = 0; i < btns.length; i++) {
        btns[i].classList.toggle('is-active', btns[i].dataset.relay === relayMode);
      }
      renderAll(false);
    });
  }

  // Bind Inspector Tabs & Clickable Trace Log
  if (inspectorTabsEl) {
    inspectorTabsEl.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-oi-inspector-tab]');
      if (!btn) return;
      activeInspectorTab = btn.dataset.oiInspectorTab === 'log' ? 'log' : 'narrative';
      syncInspectorView();
    });
  }

  if (logEl) {
    logEl.addEventListener('click', function (e) {
      var row = e.target.closest('[data-step-idx]');
      if (!row || !playback) return;
      var targetStep = Number(row.dataset.stepIdx);
      if (isNaN(targetStep)) return;
      playback.pause();
      playback.goTo(targetStep, 'log');
    });
  }

  // Bind Focus Full-Width Mode & Keyboard Shortcuts
  if (expandBtnEl) {
    expandBtnEl.addEventListener('click', function () {
      setExpanded(!isExpanded, false);
    });
  }

  if (backdropEl) {
    backdropEl.addEventListener('click', function () {
      setExpanded(false, true);
    });
  }

  document.addEventListener('keydown', function (e) {
    if (!isExpanded) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      setExpanded(false, true);
      return;
    }
    var tag = e.target && e.target.tagName;
    if (tag === 'SELECT' || tag === 'INPUT' || tag === 'TEXTAREA') return;
    var isBtnRole = e.target && e.target.getAttribute && e.target.getAttribute('role') === 'button';
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      if (playback) playback.prev();
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      if (playback) playback.next();
    } else if ((e.key === 's' || e.key === 'S') && !e.metaKey && !e.ctrlKey && !e.altKey) {
      e.preventDefault();
      setShowStateDetails(!showStateDetails);
    } else if (e.key === ' ' && tag !== 'BUTTON' && tag !== 'A' && !isBtnRole) {
      e.preventDefault();
      if (playback) playback.toggle();
    }
  });

  function redrawAllStages() {
    renderTopologyEdges();
    dualWriteControllers.forEach(function (c) {
      if (c.redraw) c.redraw();
    });
  }

  // Theme, Webfont & Viewport Resize Listeners
  root.addEventListener('ka:themechange', function () {
    redrawAllStages();
  });

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(function () {
      redrawAllStages();
    });
  }

  var resizeTimer = null;
  if ('ResizeObserver' in root) {
    var ro = new ResizeObserver(function () {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(redrawAllStages, 40);
    });
    ro.observe(topoStageEl);
    if (topoGridEl) {
      ro.observe(topoGridEl);
    }
    var dwWrapA = document.getElementById('oi-dw-canvas-a');
    if (dwWrapA && dwWrapA.parentElement) {
      ro.observe(dwWrapA.parentElement);
    }
  } else {
    root.addEventListener('resize', function () {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(redrawAllStages, 60);
    });
  }

  // Initial render
  initDualWriteMiniStages();
  syncScenarioControls();
  syncInspectorView();
  playback.goTo(0, 'init');
})(window);
