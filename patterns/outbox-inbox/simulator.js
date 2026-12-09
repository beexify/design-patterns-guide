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
    broker: document.getElementById('oi-node-broker'),
    svcB: document.getElementById('oi-node-svcB'),
    dbB: document.getElementById('oi-node-dbB')
  };

  var txOrderEl = document.getElementById('oi-tx-order');
  var txShippingEl = document.getElementById('oi-tx-shipping');
  var brokerTrayEl = document.getElementById('oi-broker-tray');

  var persistEls = {
    subDbA: document.getElementById('oi-sub-dbA'),
    subRelay: document.getElementById('oi-sub-relay'),
    subDbB: document.getElementById('oi-sub-dbB'),
    compactDbA: document.getElementById('oi-compact-dbA'),
    compactBroker: document.getElementById('oi-compact-broker'),
    compactDbB: document.getElementById('oi-compact-dbB'),
    rowOrders: document.getElementById('oi-row-orders'),
    valOrders: document.getElementById('oi-val-orders'),
    rowOutbox: document.getElementById('oi-row-outbox'),
    valOutbox: document.getElementById('oi-val-outbox'),
    valBrokerPill: document.getElementById('oi-val-broker-pill'),
    valBrokerMsg: document.getElementById('oi-val-broker-msg'),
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

      brokerCard: '',
      brokerPill: 'EMPTY',
      brokerMsg: '—',
      brokerState: 'IDLE',
      brokerAck: '—',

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
      title: '反例 01：先寫 Order DB 後發 Broker（視窗中斷 → 付錢沒出貨）',
      usesRelay: false,
      usesInbox: false,
      steps: [
        {
          title: '初始狀態（顧客下單 ORD-101，尚未完成付款）',
          tag: 'STEP 0 初始基準',
          tagTone: '',
          narTone: '',
          desc: '系統處於初始基準：Order DB 的訂單 ORD-101 為 PENDING（待付款），Message Broker 為空，Shipping DB 尚未開立任何出貨單（ship_count = 0）。',
          impact: '本情境不使用 Outbox，將演示「先寫 Order DB、再發布 Broker」為何會導致顧客付了錢卻沒出貨。',
          log: 'INIT: Order DB (ORD-101) = PENDING, Broker = EMPTY, 出貨單 = NONE, ship_count = 0 (Outbox DISABLED)',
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
          desc: '顧客完成信用卡扣款後，訂單服務開啟本地交易，準備將 Order DB 中 ORD-101 的狀態由 PENDING 更新為 PAID。',
          impact: '此時尚未通知 Message Broker，付款狀態僅存在於 Order DB 的未提交交易中。',
          log: '訂單服務開啟本地交易，準備將 ORD-101 更新為 PAID',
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
          title: 'Order DB 提交成功，進入非原子視窗',
          tag: '已提交 PAID',
          tagTone: 'ok',
          narTone: 'ok',
          desc: 'Order DB 完成 COMMIT，ORD-101 正式成為 PAID（已收款）。緊接著訂單服務準備呼叫外部 Message Broker 發布 OrderPaid 事件。',
          impact: '在 Order DB COMMIT 與 Broker Publish 之間存在無法消除的非原子視窗。',
          log: 'Order DB COMMIT 成功 (ORD-101 = PAID)，正準備跨網路發布 OrderPaid',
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
          title: '非原子視窗發生中斷，出貨通知遺失',
          tag: '⚡ 故障注入',
          tagTone: 'danger',
          narTone: 'danger',
          desc: '就在 Order DB 已提交付款、Broker 尚未收到封包的瞬間，容器當機或網路中斷，OrderPaid 通知未能抵達 Message Broker。',
          impact: 'Order DB 沒有任何待發出貨事件紀錄（無 Outbox），訂單服務重啟後根本不知道 ORD-101 還沒通知倉庫出貨。',
          log: 'FAULT: 訂單服務於非原子視窗內中斷，evt-001 (OrderPaid) 未送達 Broker',
          activeNodes: ['svcA', 'dbA'],
          faultNode: 'svcA',
          faultEdge: { from: 'svcA', to: 'broker', label: '⚡ 視窗中斷', tone: 'danger' },
          verdict: { tone: 'danger', text: '❌ 發布中斷：出貨通知遺失' },
          state: makeState({
            entityCard: 'is-ok',
            entityPill: 'COMMITTED',
            orderStatus: 'PAID',
            orderTx: 'COMMITTED',
            outboxRelay: 'DISABLED',
            brokerCard: 'is-danger',
            brokerPill: 'MISSED'
          })
        },
        {
          title: '永久狀態分歧：付錢沒出貨（Lost Event）',
          tag: '❌ 狀態分歧',
          tagTone: 'danger',
          narTone: 'danger',
          desc: 'Order DB 永久顯示 ORD-101 已付款（PAID），但 Message Broker 從未收過事件，Shipping DB 永遠沒有為這筆訂單開立出貨單（ship_count = 0）。',
          impact: '顧客付了錢卻永遠收不到商品，且系統沒有任何自動補救機制能發現這筆漏發。',
          log: 'FINAL: Order = PAID vs 出貨單 = NONE（付錢沒出貨，兩端永久不一致）',
          activeNodes: ['dbA', 'dbB'],
          faultNode: 'broker',
          verdict: { tone: 'danger', text: '❌ 狀態分歧：付錢沒出貨' },
          state: makeState({
            entityCard: 'is-ok',
            entityPill: 'PAID',
            orderStatus: 'PAID',
            orderTx: 'COMMITTED',
            outboxRelay: 'DISABLED',
            brokerCard: 'is-danger',
            brokerPill: 'LOST',
            brokerState: 'NEVER_RECEIVED',
            inboxCard: 'is-danger',
            inboxPill: 'MISSING',
            shipment: 'NONE (漏出貨)',
            shipCount: '0'
          })
        }
      ]
    },
    {
      id: 'direct-broker-first',
      title: '反例 02：先發 Broker 後寫 Order DB（交易回滾 → 沒成交卻出貨）',
      usesRelay: false,
      usesInbox: false,
      steps: [
        {
          title: '初始狀態（顧客下單 ORD-101，尚未完成付款）',
          tag: 'STEP 0 初始基準',
          tagTone: '',
          narTone: '',
          desc: '系統處於初始基準：Order DB 的訂單 ORD-101 為 PENDING，Message Broker 為空，Shipping DB 尚未開立出貨單（ship_count = 0）。',
          impact: '本情境將演示「先發布 OrderPaid 到 Broker、再寫 Order DB」為何會導致沒成交卻白白出貨。',
          log: 'INIT: Order DB (ORD-101) = PENDING, Broker = EMPTY, 出貨單 = NONE, ship_count = 0 (Outbox DISABLED)',
          activeNodes: [],
          verdict: { tone: '', text: '初始狀態（準備演練）' },
          state: makeState({
            outboxRelay: 'DISABLED'
          })
        },
        {
          title: '訂單服務先向 Broker 發布 OrderPaid 事件',
          tag: '提前發布',
          tagTone: 'warn',
          narTone: 'warn',
          desc: '為了避免漏發通知，訂單服務改採先將 evt-001（宣告 ORD-101 已付款）送入 Message Broker，再回頭提交 Order DB。',
          impact: '出貨通知一旦進入 Broker 就對下游可見，即便稍後 Order DB 交易失敗也無法撤回。',
          log: '訂單服務先行向 Broker 發布 evt-001 (OrderPaid for ORD-101)',
          activeNodes: ['svcA', 'broker'],
          edge: { from: 'svcA', to: 'broker', label: 'Publish', tone: 'warn' },
          packet: { from: 'svcA', to: 'broker', label: 'evt-001', tone: 'warn' },
          verdict: { tone: '', text: '演練進行中' },
          state: makeState({
            outboxRelay: 'DISABLED',
            brokerCard: 'is-warn',
            brokerPill: 'ENQUEUED',
            brokerMsg: 'evt-001 (Paid)',
            brokerState: 'IN_FLIGHT',
            brokerAck: 'PENDING'
          })
        },
        {
          title: 'Order DB 寫入發生異常而交易回滾',
          tag: '⚡ 交易回滾',
          tagTone: 'danger',
          narTone: 'danger',
          desc: '訂單服務嘗試在 Order DB 提交 ORD-101 = PAID，卻因餘額不足檢查、鎖衝突或連線中斷觸發 ROLLBACK，訂單退回未成立（PENDING）。',
          impact: 'Order DB 已撤銷這筆付款，但 Broker 裡的 evt-001 卻成了失去事實根據的「幽靈通知」。',
          log: 'FAULT: Order DB 交易 ROLLBACK，ORD-101 保持 PENDING；Broker 仍保有 evt-001',
          activeNodes: ['svcA', 'dbA'],
          faultNode: 'dbA',
          faultEdge: { from: 'svcA', to: 'dbA', label: '⚡ ROLLBACK', tone: 'danger' },
          verdict: { tone: 'danger', text: '❌ 幽靈事件已產生' },
          state: makeState({
            entityCard: 'is-danger',
            entityPill: 'ROLLBACK',
            orderStatus: 'PENDING',
            orderTx: 'ROLLED_BACK',
            outboxRelay: 'DISABLED',
            brokerCard: 'is-warn',
            brokerPill: 'ENQUEUED',
            brokerMsg: 'evt-001 (Paid)',
            brokerState: 'IN_FLIGHT',
            brokerAck: 'PENDING'
          })
        },
        {
          title: 'Broker 將幽靈事件投遞給出貨服務',
          tag: '投遞幽靈訊息',
          tagTone: 'warn',
          narTone: 'warn',
          desc: 'Message Broker 無法得知 Order DB 已經回滾，依標準投遞流程將 OrderPaid (evt-001) 派送給下游的出貨服務。',
          impact: '只要跨系統缺乏單一原子真相來源，倉庫就會收到根本沒有收款的訂單通知。',
          log: 'Broker 將幽靈事件 evt-001 (OrderPaid) 投遞至出貨服務',
          activeNodes: ['broker', 'svcB'],
          edge: { from: 'broker', to: 'svcB', label: 'Deliver', tone: 'warn' },
          packet: { from: 'broker', to: 'svcB', label: 'evt-001', tone: 'warn' },
          verdict: { tone: 'danger', text: '❌ 幽靈出貨通知投遞中' },
          state: makeState({
            entityCard: 'is-danger',
            entityPill: 'ROLLBACK',
            orderStatus: 'PENDING',
            orderTx: 'ROLLED_BACK',
            outboxRelay: 'DISABLED',
            brokerCard: 'is-warn',
            brokerPill: 'DELIVERING',
            brokerMsg: 'evt-001 (Paid)',
            brokerState: 'DELIVERED',
            brokerAck: 'PENDING'
          })
        },
        {
          title: '出貨服務誤信通知並開立出貨單 SHP-101',
          tag: '錯誤出貨',
          tagTone: 'danger',
          narTone: 'danger',
          desc: '出貨服務信任收到的合法事件，在 Shipping DB 新增出貨單 SHP-101（ship_count = 1），安排倉儲打包寄貨。',
          impact: '倉庫已經把貨寄出去了，但訂單實際上並沒有付款成功。',
          log: '出貨服務將 Shipping DB 出貨單 SHP-101 寫入落盤 (ship_count = 1)',
          activeNodes: ['svcB', 'dbB'],
          txB: true,
          edge: { from: 'svcB', to: 'dbB', label: 'INSERT SHP-101', tone: 'danger' },
          packet: { from: 'svcB', to: 'dbB', label: 'SHP-101', tone: 'danger' },
          verdict: { tone: 'danger', text: '❌ 倉庫已開立幽靈出貨單' },
          state: makeState({
            entityCard: 'is-danger',
            entityPill: 'ROLLBACK',
            orderStatus: 'PENDING',
            orderTx: 'ROLLED_BACK',
            outboxRelay: 'DISABLED',
            brokerCard: 'is-warn',
            brokerPill: 'UNACKED',
            brokerMsg: 'evt-001 (Paid)',
            brokerState: 'UNACKED',
            brokerAck: 'WAITING',
            inboxCard: 'is-danger',
            inboxPill: 'PHANTOM',
            inboxSeen: 'N/A',
            shipment: 'SHP-101 (幽靈)',
            shipCount: '1'
          })
        },
        {
          title: '出貨服務回傳 ACK 清空 Broker',
          tag: '確認幽靈訊息',
          tagTone: 'danger',
          narTone: 'danger',
          desc: '出貨服務向 Message Broker 回傳 ACK，正式結束這筆幽靈事件的投遞流程。',
          impact: 'Broker 佇列已清空，錯誤出貨已成既定事實。',
          log: '出貨服務向 Broker 回傳 ACK',
          activeNodes: ['svcB', 'broker'],
          edge: { from: 'svcB', to: 'broker', label: 'ACK', tone: 'danger' },
          packet: { from: 'svcB', to: 'broker', label: 'ACK', tone: 'danger' },
          verdict: { tone: 'danger', text: '❌ 狀態分歧：沒成交卻出貨' },
          state: makeState({
            entityCard: 'is-danger',
            entityPill: 'ROLLBACK',
            orderStatus: 'PENDING',
            orderTx: 'ROLLED_BACK',
            outboxRelay: 'DISABLED',
            brokerCard: 'is-ok',
            brokerPill: 'ACKED',
            brokerMsg: '—',
            brokerState: 'CLEARED',
            brokerAck: 'ACKED',
            inboxCard: 'is-danger',
            inboxPill: 'PHANTOM',
            inboxSeen: 'N/A',
            shipment: 'SHP-101 (幽靈)',
            shipCount: '1'
          })
        },
        {
          title: '永久狀態分歧：沒成交卻出貨（Phantom Event）',
          tag: '❌ 狀態分歧',
          tagTone: 'danger',
          narTone: 'danger',
          desc: '結果呈現嚴重帳實不符：Order DB 的 ORD-101 根本沒成交（PENDING），Shipping DB 卻已開立 SHP-101 把貨寄給顧客。',
          impact: '無論先寫資料庫或先發訊息，沒有本地 Outbox 提交點就一定存在雙寫破口。',
          log: 'FINAL: Order = PENDING vs 出貨單 = SHP-101 (幽靈)（沒成交卻出貨）',
          activeNodes: ['dbA', 'dbB'],
          faultNode: 'dbB',
          verdict: { tone: 'danger', text: '❌ 狀態分歧：沒成交卻出貨' },
          state: makeState({
            entityCard: 'is-danger',
            entityPill: 'PENDING',
            orderStatus: 'PENDING',
            orderTx: 'ROLLED_BACK',
            outboxRelay: 'DISABLED',
            brokerCard: '',
            brokerPill: 'EMPTY',
            brokerMsg: '—',
            brokerState: 'IDLE',
            brokerAck: 'ACKED',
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
          desc: '系統處於初始基準：Order DB 的 ORD-101 為 PENDING，outbox_messages 為空，Message Broker 無待處理事件，Shipping DB 尚未出貨（ship_count = 0）。',
          impact: '將演示 Outbox 與 Inbox 如何於訂單服務與出貨服務各自分解為本地 ACID 交易。',
          log: 'INIT: Order = PENDING, outbox = 空, Broker = EMPTY, 出貨單 = NONE, ship_count = 0',
          activeNodes: [],
          verdict: { tone: '', text: '初始狀態（準備演練）' },
          state: makeState()
        },
        {
          title: 'Order TX 原子寫入訂單表與 Outbox 表',
          tag: '本地 ACID',
          tagTone: 'accent',
          narTone: 'ok',
          desc: '訂單服務開啟 Order DB 本地交易 Order TX，在同一提交邊界內同時把 ORD-101 更新為 PAID，並插入 outbox_messages(evt-001, OrderPaid, PENDING) 並 COMMIT。',
          impact: '徹底消滅跨系統雙寫裂縫：付款狀態與待發出貨事件同生共死，未提交前外部完全不可見。',
          log: 'Order TX COMMIT: ORD-101=PAID 與 outbox_messages(evt-001, PENDING) 同步落盤',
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
            outboxPill: 'PENDING',
            outboxId: 'evt-001',
            outboxStatus: 'PENDING',
            outboxRelay: 'READY'
          })
        },
        {
          title: 'Outbox Relay 讀取已提交的 OrderPaid 事件',
          tag: '非同步擷取',
          tagTone: 'accent',
          narTone: '',
          desc: function (relayMode) {
            return relayMode === 'cdc'
              ? 'Outbox Relay 透過 CDC 監聽 Order DB 的 WAL / Binlog 邏輯複製流，擷取剛提交的 outbox_messages(evt-001) 新增紀錄。'
              : 'Outbox Relay 執行 SELECT ... FOR UPDATE SKIP LOCKED 輪詢 Order DB，安全領取已提交且處於 PENDING 狀態的 evt-001。';
          },
          impact: '結帳交易與外部發送完全解耦，即使此刻 Relay 短暫停擺，待發出貨事件依然安全留在磁碟。',
          log: function (relayMode) {
            return relayMode === 'cdc'
              ? 'Relay [CDC] 自 WAL 串流擷取到已提交事件 evt-001'
              : 'Relay [Polling] 透過 SKIP LOCKED 領取待發事件 evt-001';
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
            outboxPill: 'READING',
            outboxId: 'evt-001',
            outboxStatus: 'PENDING',
            outboxRelay: 'FETCHED'
          })
        },
        {
          title: 'Relay 將 OrderPaid (evt-001) 投遞至 Broker',
          tag: '投遞至 Broker',
          tagTone: 'accent',
          narTone: '',
          desc: 'Outbox Relay 將 evt-001 發布至 Message Broker 並收到落盤確認；此時 Order DB 的 outbox_messages 仍維持 PENDING，等待下一步標記進度。',
          impact: '先確認 Broker 落盤再標記 Order DB，保證生產端具備 At-Least-Once 不漏發保證。',
          log: 'Relay 已將 evt-001 (OrderPaid) 發布至 Broker（outbox_messages 仍為 PENDING）',
          activeNodes: ['relay', 'broker'],
          edge: { from: 'relay', to: 'broker', label: 'Publish', tone: 'accent' },
          packet: { from: 'relay', to: 'broker', label: 'evt-001', tone: 'accent' },
          verdict: { tone: '', text: '演練進行中' },
          state: makeState({
            entityCard: 'is-ok',
            entityPill: 'PAID',
            orderStatus: 'PAID',
            orderTx: 'COMMITTED',
            outboxCard: 'is-changed',
            outboxPill: 'PENDING',
            outboxId: 'evt-001',
            outboxStatus: 'PENDING',
            outboxRelay: 'PUBLISHING',
            brokerCard: 'is-changed',
            brokerPill: 'ENQUEUED',
            brokerMsg: 'evt-001 (Paid)',
            brokerState: 'IN_FLIGHT',
            brokerAck: 'PENDING'
          })
        },
        {
          title: 'Relay 更新 Order DB：outbox_messages → PUBLISHED',
          tag: '更新為 PUBLISHED',
          tagTone: 'ok',
          narTone: 'ok',
          desc: function (relayMode) {
            return relayMode === 'cdc'
              ? 'Outbox Relay 提交自身 CDC Offset 並同步將 Order DB outbox_messages(evt-001) 的 status 更新為 PUBLISHED（代表已可靠投遞完成）。'
              : 'Outbox Relay 回頭執行短交易，將 Order DB outbox_messages(evt-001) 的 status 由 PENDING 更新為 PUBLISHED。';
          },
          impact: '訂單服務端狀態已正式結案，後續輪詢或重啟不會再重複掃描該筆已完成紀錄。',
          log: 'Relay 更新 Order DB outbox_messages(evt-001).status = PUBLISHED',
          activeNodes: ['relay', 'dbA'],
          edge: {
            from: 'relay',
            to: 'dbA',
            label: function (relayMode) {
              return relayMode === 'cdc' ? 'Offset+PUBLISHED' : 'UPDATE PUBLISHED';
            },
            tone: 'ok'
          },
          packet: { from: 'relay', to: 'dbA', label: 'PUBLISHED', tone: 'ok' },
          verdict: { tone: '', text: '演練進行中' },
          state: makeState({
            entityCard: 'is-ok',
            entityPill: 'PAID',
            orderStatus: 'PAID',
            orderTx: 'COMMITTED',
            outboxCard: 'is-ok',
            outboxPill: 'PUBLISHED',
            outboxId: 'evt-001',
            outboxStatus: 'PUBLISHED',
            outboxRelay: 'DONE',
            brokerCard: 'is-changed',
            brokerPill: 'ENQUEUED',
            brokerMsg: 'evt-001 (Paid)',
            brokerState: 'IN_FLIGHT',
            brokerAck: 'PENDING'
          })
        },
        {
          title: 'Broker 將 OrderPaid 派送給出貨服務',
          tag: '等待出貨確認',
          tagTone: 'accent',
          narTone: '',
          desc: 'Message Broker 將 evt-001 派送給消費端出貨服務，但仍保留於未確認（Unacked）狀態，直到 Shipping DB 安全提交並回傳 ACK。',
          impact: '在出貨單尚未安全提交之前絕不提前 ACK，防止處理途中當機造成漏出貨。',
          log: 'Broker 將 evt-001 派送給出貨服務（狀態為 Unacked）',
          activeNodes: ['broker', 'svcB'],
          edge: { from: 'broker', to: 'svcB', label: 'Deliver', tone: 'accent' },
          packet: { from: 'broker', to: 'svcB', label: 'evt-001', tone: 'accent' },
          verdict: { tone: '', text: '演練進行中' },
          state: makeState({
            entityCard: 'is-ok',
            entityPill: 'PAID',
            orderStatus: 'PAID',
            orderTx: 'COMMITTED',
            outboxCard: 'is-ok',
            outboxPill: 'PUBLISHED',
            outboxId: 'evt-001',
            outboxStatus: 'PUBLISHED',
            outboxRelay: 'DONE',
            brokerCard: 'is-changed',
            brokerPill: 'IN_FLIGHT',
            brokerMsg: 'evt-001 (Paid)',
            brokerState: 'UNACKED',
            brokerAck: 'WAITING'
          })
        },
        {
          title: 'Shipping TX 原子寫入 Inbox 去重鍵與出貨單',
          tag: 'Inbox 本地 ACID',
          tagTone: 'ok',
          narTone: 'ok',
          desc: "出貨服務開啟 Shipping DB 本地交易 Shipping TX：插入 inbox_messages('shipping.dispatcher', evt-001) 成功（首次見到），隨即於同一交易內開立出貨單 SHP-101（ship_count = 1）並 COMMIT。",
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
            outboxCard: 'is-ok',
            outboxPill: 'PUBLISHED',
            outboxId: 'evt-001',
            outboxStatus: 'PUBLISHED',
            outboxRelay: 'DONE',
            brokerCard: 'is-changed',
            brokerPill: 'UNACKED',
            brokerMsg: 'evt-001 (Paid)',
            brokerState: 'UNACKED',
            brokerAck: 'WAITING',
            inboxCard: 'is-ok',
            inboxPill: 'COMMITTED',
            inboxSeen: 'YES (new)',
            shipment: 'SHP-101',
            shipCount: '1'
          })
        },
        {
          title: '提交後回傳 ACK，下單到出貨達成一致',
          tag: '✅ 最終一致',
          tagTone: 'ok',
          narTone: 'ok',
          desc: '確認 Shipping TX 落盤後，出貨服務向 Message Broker 送出 ACK，Broker 將 evt-001 自佇列移除。',
          impact: 'ORD-101 已付款，倉庫精準開立 1 張出貨單 SHP-101，系統達成最終一致。',
          log: 'FINAL: 出貨服務回傳 ACK；Order = PAID, outbox = PUBLISHED, 出貨單 = SHP-101, ship_count = 1',
          activeNodes: ['svcB', 'broker', 'dbA', 'dbB'],
          edge: { from: 'svcB', to: 'broker', label: 'ACK', tone: 'ok' },
          packet: { from: 'svcB', to: 'broker', label: 'ACK', tone: 'ok' },
          verdict: { tone: 'ok', text: '✅ 最終一致（ship_count = 1）' },
          state: makeState({
            entityCard: 'is-ok',
            entityPill: 'PAID',
            orderStatus: 'PAID',
            orderTx: 'COMMITTED',
            outboxCard: 'is-ok',
            outboxPill: 'PUBLISHED',
            outboxId: 'evt-001',
            outboxStatus: 'PUBLISHED',
            outboxRelay: 'DONE',
            brokerCard: 'is-ok',
            brokerPill: 'ACKED',
            brokerMsg: '—',
            brokerState: 'CLEARED',
            brokerAck: 'ACKED',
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
      title: '故障注入 04：Relay 投遞後、標記進度前中斷（Inbox 擋下重送）',
      usesRelay: true,
      usesInbox: true,
      steps: [
        {
          title: '初始狀態（顧客下單 ORD-101，尚未完成付款）',
          tag: 'STEP 0 初始基準',
          tagTone: '',
          narTone: '',
          desc: '系統處於初始基準：Order DB 的 ORD-101 為 PENDING，outbox_messages 為空，Message Broker 無待處理事件，Shipping DB 尚未出貨（ship_count = 0）。',
          impact: '將演練 Relay 發布 OrderPaid 後尚未更新 outbox_messages 進度即中斷時，重送封包如何被出貨服務 Inbox 攔截並直接 ACK。',
          log: 'INIT: Order = PENDING, outbox = 空, Broker = EMPTY, 出貨單 = NONE, ship_count = 0',
          activeNodes: [],
          verdict: { tone: '', text: '初始狀態（準備演練）' },
          state: makeState()
        },
        {
          title: 'Order TX 原子寫入訂單表與 Outbox 表',
          tag: '本地 ACID',
          tagTone: 'accent',
          narTone: '',
          desc: '訂單服務在 Order TX 內同步提交 ORD-101 = PAID 與 outbox_messages(evt-001, PENDING)。',
          impact: '付款狀態與待發出貨事件已安全持久化於 Order DB。',
          log: 'Order TX COMMIT: ORD-101=PAID, outbox_messages(evt-001, PENDING)',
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
            outboxPill: 'PENDING',
            outboxId: 'evt-001',
            outboxStatus: 'PENDING',
            outboxRelay: 'READY'
          })
        },
        {
          title: 'Outbox Relay 讀取已提交的 PENDING 事件',
          tag: '非同步擷取',
          tagTone: 'accent',
          narTone: '',
          desc: function (relayMode) {
            return relayMode === 'cdc'
              ? 'Outbox Relay 透過 CDC 自 Order DB WAL 讀取到已提交的 evt-001。'
              : 'Outbox Relay 輪詢領取 Order DB 中 status = PENDING 的 evt-001。';
          },
          impact: '準備跨越邊界將 OrderPaid 發布至 Message Broker。',
          log: function (relayMode) {
            return relayMode === 'cdc'
              ? 'Relay [CDC] 擷取到 evt-001 (status = PENDING)'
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
            outboxPill: 'READING',
            outboxId: 'evt-001',
            outboxStatus: 'PENDING',
            outboxRelay: 'FETCHED'
          })
        },
        {
          title: 'Relay 首次投遞 evt-001 (#1) 至 Broker',
          tag: '投遞封包 #1',
          tagTone: 'accent',
          narTone: '',
          desc: function (relayMode) {
            return relayMode === 'cdc'
              ? 'Outbox Relay 成功將 evt-001 (#1) 送進 Message Broker，正準備提交 CDC Offset 並標記 PUBLISHED。'
              : 'Outbox Relay 成功將 evt-001 (#1) 送進 Message Broker，正準備回頭更新 Order DB 的 status = PUBLISHED。';
          },
          impact: 'evt-001 (#1) 已進入 Broker，但 outbox_messages 仍暫維持 PENDING。',
          log: 'Relay 已將 evt-001 (#1) 投遞至 Message Broker',
          activeNodes: ['relay', 'broker'],
          edge: { from: 'relay', to: 'broker', label: 'Publish #1', tone: 'accent' },
          packet: { from: 'relay', to: 'broker', label: 'evt-001 #1', tone: 'accent' },
          verdict: { tone: '', text: '演練進行中' },
          state: makeState({
            entityCard: 'is-ok',
            entityPill: 'PAID',
            orderStatus: 'PAID',
            orderTx: 'COMMITTED',
            outboxCard: 'is-changed',
            outboxPill: 'PENDING',
            outboxId: 'evt-001',
            outboxStatus: 'PENDING',
            outboxRelay: 'PUBLISHING',
            brokerCard: 'is-changed',
            brokerPill: 'ENQUEUED',
            brokerMsg: 'evt-001 (#1)',
            brokerState: 'IN_FLIGHT',
            brokerAck: 'PENDING'
          })
        },
        {
          title: '故障注入：Relay 回寫進度前中斷',
          tag: '⚡ 故障注入',
          tagTone: 'warn',
          narTone: 'warn',
          desc: function (relayMode) {
            return relayMode === 'cdc'
              ? '就在 Broker 收下封包後，Relay 在尚未提交 Offset 與標記 Order DB PUBLISHED 前突然重啟中斷；下次啟動將從舊位移重讀。'
              : '就在 Broker 收下封包後，Relay 在尚未將 Order DB outbox_messages 更新為 PUBLISHED 前突然中斷，紀錄仍停留在 PENDING。';
          },
          impact: 'Relay 與 Broker 之間也是跨系統邊界，此處中斷必將引發後續重送。',
          log: 'FAULT: Relay 於回寫 Order DB 進度前中斷；outbox_messages 仍為 PENDING',
          activeNodes: ['relay', 'broker'],
          faultNode: 'relay',
          faultEdge: { from: 'relay', to: 'dbA', label: '⚡ 更新進度中斷', tone: 'warn' },
          verdict: { tone: 'warn', text: '⚡ Relay 重啟中（待重送）' },
          state: makeState({
            entityCard: 'is-ok',
            entityPill: 'PAID',
            orderStatus: 'PAID',
            orderTx: 'COMMITTED',
            outboxCard: 'is-warn',
            outboxPill: 'STILL PENDING',
            outboxId: 'evt-001',
            outboxStatus: 'PENDING',
            outboxRelay: 'CRASHED',
            brokerCard: 'is-changed',
            brokerPill: 'ENQUEUED',
            brokerMsg: 'evt-001 (#1)',
            brokerState: 'IN_FLIGHT',
            brokerAck: 'PENDING'
          })
        },
        {
          title: '同時 Broker 將 evt-001 (#1) 派送給出貨服務',
          tag: '首次派送',
          tagTone: 'accent',
          narTone: '',
          desc: '在此期間，Message Broker 正常將首次收到的 evt-001 (#1) 派送給出貨服務。',
          impact: '出貨服務即將進行首次開單與 Inbox 去重寫入。',
          log: 'Broker 將 evt-001 (#1) 派送給出貨服務',
          activeNodes: ['broker', 'svcB'],
          edge: { from: 'broker', to: 'svcB', label: 'Deliver #1', tone: 'accent' },
          packet: { from: 'broker', to: 'svcB', label: 'evt-001 #1', tone: 'accent' },
          verdict: { tone: 'warn', text: '⚡ 出貨端收到 #1，Relay 重啟中' },
          state: makeState({
            entityCard: 'is-ok',
            entityPill: 'PAID',
            orderStatus: 'PAID',
            orderTx: 'COMMITTED',
            outboxCard: 'is-warn',
            outboxPill: 'STILL PENDING',
            outboxId: 'evt-001',
            outboxStatus: 'PENDING',
            outboxRelay: 'RECOVERING',
            brokerCard: 'is-changed',
            brokerPill: 'UNACKED #1',
            brokerMsg: 'evt-001 (#1)',
            brokerState: 'UNACKED',
            brokerAck: 'WAITING'
          })
        },
        {
          title: '出貨服務首次提交 Shipping TX（寫入 Inbox 與出貨單）',
          tag: '首次開單落盤',
          tagTone: 'ok',
          narTone: 'ok',
          desc: '出貨服務在 Shipping TX 內原子寫入 inbox_messages(evt-001) 與出貨單 SHP-101（ship_count = 1）並完成 COMMIT。',
          impact: 'Shipping DB 已經永久持有 SHP-101 與 evt-001 的去重指紋。',
          log: 'Shipping TX COMMIT: inbox_messages 記錄 evt-001, 開立 SHP-101, ship_count = 1',
          activeNodes: ['svcB', 'dbB'],
          txB: true,
          edge: { from: 'svcB', to: 'dbB', label: 'Shipping TX: ship #1', tone: 'ok' },
          packet: { from: 'svcB', to: 'dbB', label: 'SHP-101', tone: 'ok' },
          verdict: { tone: 'warn', text: '⚡ 出貨端已完成 #1，待 Relay 恢復' },
          state: makeState({
            entityCard: 'is-ok',
            entityPill: 'PAID',
            orderStatus: 'PAID',
            orderTx: 'COMMITTED',
            outboxCard: 'is-warn',
            outboxPill: 'STILL PENDING',
            outboxId: 'evt-001',
            outboxStatus: 'PENDING',
            outboxRelay: 'RECOVERING',
            brokerCard: 'is-changed',
            brokerPill: 'UNACKED #1',
            brokerMsg: 'evt-001 (#1)',
            brokerState: 'UNACKED',
            brokerAck: 'WAITING',
            inboxCard: 'is-ok',
            inboxPill: 'APPLIED',
            inboxSeen: 'YES (evt-001)',
            shipment: 'SHP-101',
            shipCount: '1'
          })
        },
        {
          title: '出貨服務送出首次 ACK 清空 Broker',
          tag: '首次 ACK 完成',
          tagTone: 'ok',
          narTone: '',
          desc: '出貨服務對 Broker 送出 ACK (#1)，Broker 清除初次投遞的 evt-001；但 Order DB 的 outbox_messages 依然是 PENDING。',
          impact: '一旦恢復後的 Relay 再次掃描 Order DB，將會觸發第二次發送。',
          log: '出貨服務送出 ACK (#1)；Broker 清空佇列，但 outbox_messages 仍為 PENDING',
          activeNodes: ['svcB', 'broker'],
          edge: { from: 'svcB', to: 'broker', label: 'ACK #1', tone: 'ok' },
          packet: { from: 'svcB', to: 'broker', label: 'ACK #1', tone: 'ok' },
          verdict: { tone: 'warn', text: '⚡ #1 已 ACK，待 Relay 重送' },
          state: makeState({
            entityCard: 'is-ok',
            entityPill: 'PAID',
            orderStatus: 'PAID',
            orderTx: 'COMMITTED',
            outboxCard: 'is-warn',
            outboxPill: 'STILL PENDING',
            outboxId: 'evt-001',
            outboxStatus: 'PENDING',
            outboxRelay: 'RECOVERING',
            brokerCard: 'is-ok',
            brokerPill: 'ACKED #1',
            brokerMsg: '—',
            brokerState: 'CLEARED',
            brokerAck: 'ACKED',
            inboxCard: 'is-ok',
            inboxPill: 'RECORDED',
            inboxSeen: 'YES (evt-001)',
            shipment: 'SHP-101',
            shipCount: '1'
          })
        },
        {
          title: 'Relay 恢復重讀尚未標記的 PENDING 紀錄',
          tag: '恢復重讀',
          tagTone: 'warn',
          narTone: 'warn',
          desc: function (relayMode) {
            return relayMode === 'cdc'
              ? 'Outbox Relay 恢復後從未提交的舊 Offset 重放 WAL，再度擷取到 evt-001。'
              : 'Outbox Relay 恢復後輪詢 Order DB，看見 evt-001 仍處於 PENDING，再度領取該筆紀錄。';
          },
          impact: 'At-Least-Once 重試機制啟動，準備重新投遞 OrderPaid。',
          log: function (relayMode) {
            return relayMode === 'cdc'
              ? 'Relay [CDC] 重放未提交 WAL，再度讀出 evt-001'
              : 'Relay [Polling] 重讀 PENDING 紀錄 evt-001';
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
          verdict: { tone: 'warn', text: '⚡ Relay 重讀待重送事件' },
          state: makeState({
            entityCard: 'is-ok',
            entityPill: 'PAID',
            orderStatus: 'PAID',
            orderTx: 'COMMITTED',
            outboxCard: 'is-warn',
            outboxPill: 'RE-READING',
            outboxId: 'evt-001',
            outboxStatus: 'PENDING',
            outboxRelay: 'RETRYING',
            brokerCard: '',
            brokerPill: 'EMPTY',
            brokerMsg: '—',
            brokerState: 'IDLE',
            brokerAck: 'ACKED',
            inboxCard: 'is-ok',
            inboxPill: 'RECORDED',
            inboxSeen: 'YES (evt-001)',
            shipment: 'SHP-101',
            shipCount: '1'
          })
        },
        {
          title: 'Relay 重送同一筆 evt-001 (#2) 至 Broker',
          tag: 'At-Least-Once 重送',
          tagTone: 'warn',
          narTone: 'warn',
          desc: 'Relay 再次將相同的 evt-001 (#2) 發布到 Message Broker 並獲得接收確認，準備回寫 Order DB 更新狀態。',
          impact: '重複封包已進入 Broker，Relay 接著完成先前中斷的進度標記。',
          log: 'Relay 重送 evt-001 (#2) 至 Message Broker',
          activeNodes: ['relay', 'broker'],
          edge: { from: 'relay', to: 'broker', label: 'Retry #2', tone: 'warn' },
          packet: { from: 'relay', to: 'broker', label: 'evt-001 #2', tone: 'warn' },
          verdict: { tone: 'warn', text: '⚡ 重複出貨通知進入 Broker' },
          state: makeState({
            entityCard: 'is-ok',
            entityPill: 'PAID',
            orderStatus: 'PAID',
            orderTx: 'COMMITTED',
            outboxCard: 'is-warn',
            outboxPill: 'PENDING',
            outboxId: 'evt-001',
            outboxStatus: 'PENDING',
            outboxRelay: 'PUBLISHING',
            brokerCard: 'is-warn',
            brokerPill: 'REDELIVERED',
            brokerMsg: 'evt-001 (#2)',
            brokerState: 'DUPLICATE_IN_QUEUE',
            brokerAck: 'PENDING',
            inboxCard: 'is-ok',
            inboxPill: 'RECORDED',
            inboxSeen: 'YES (evt-001)',
            shipment: 'SHP-101',
            shipCount: '1'
          })
        },
        {
          title: 'Relay 更新 Order DB：outbox_messages → PUBLISHED',
          tag: '更新為 PUBLISHED',
          tagTone: 'ok',
          narTone: 'ok',
          desc: function (relayMode) {
            return relayMode === 'cdc'
              ? '這次 Outbox Relay 順利提交 CDC Offset，並將 Order DB outbox_messages.status 更新為 PUBLISHED。'
              : '這次 Outbox Relay 順利回寫 Order DB，將 outbox_messages.status 由 PENDING 更新為 PUBLISHED。';
          },
          impact: '訂單服務端終於完成標記，evt-001 不會再被後續輪詢撈出。',
          log: 'Relay 更新 Order DB outbox_messages(evt-001).status = PUBLISHED',
          activeNodes: ['relay', 'dbA'],
          edge: {
            from: 'relay',
            to: 'dbA',
            label: function (relayMode) {
              return relayMode === 'cdc' ? 'Offset+PUBLISHED' : 'UPDATE PUBLISHED';
            },
            tone: 'ok'
          },
          packet: { from: 'relay', to: 'dbA', label: 'PUBLISHED', tone: 'ok' },
          verdict: { tone: 'warn', text: '⚡ Outbox 已標記，Broker 派送 #2' },
          state: makeState({
            entityCard: 'is-ok',
            entityPill: 'PAID',
            orderStatus: 'PAID',
            orderTx: 'COMMITTED',
            outboxCard: 'is-ok',
            outboxPill: 'PUBLISHED',
            outboxId: 'evt-001',
            outboxStatus: 'PUBLISHED',
            outboxRelay: 'DONE',
            brokerCard: 'is-warn',
            brokerPill: 'REDELIVERED',
            brokerMsg: 'evt-001 (#2)',
            brokerState: 'DUPLICATE_IN_QUEUE',
            brokerAck: 'PENDING',
            inboxCard: 'is-ok',
            inboxPill: 'RECORDED',
            inboxSeen: 'YES (evt-001)',
            shipment: 'SHP-101',
            shipCount: '1'
          })
        },
        {
          title: 'Broker 將重複封包 evt-001 (#2) 送達出貨服務',
          tag: '重複投遞',
          tagTone: 'warn',
          narTone: 'warn',
          desc: 'Message Broker 依職責將 evt-001 (#2) 送往出貨服務，靠消費端識別此為重複的 OrderPaid 事件。',
          impact: '若沒有 Inbox 保護，此刻倉庫便會為同一張訂單再開第二張出貨單。',
          log: 'Broker 將重複封包 evt-001 (#2) 派送給出貨服務',
          activeNodes: ['broker', 'svcB'],
          edge: { from: 'broker', to: 'svcB', label: 'Deliver #2', tone: 'warn' },
          packet: { from: 'broker', to: 'svcB', label: 'dup #2', tone: 'warn' },
          verdict: { tone: 'warn', text: '⚡ 重複封包抵達出貨服務' },
          state: makeState({
            entityCard: 'is-ok',
            entityPill: 'PAID',
            orderStatus: 'PAID',
            orderTx: 'COMMITTED',
            outboxCard: 'is-ok',
            outboxPill: 'PUBLISHED',
            outboxId: 'evt-001',
            outboxStatus: 'PUBLISHED',
            outboxRelay: 'DONE',
            brokerCard: 'is-warn',
            brokerPill: 'UNACKED #2',
            brokerMsg: 'evt-001 (#2)',
            brokerState: 'UNACKED',
            brokerAck: 'WAITING',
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
          desc: '出貨服務開啟 Shipping TX 執行 INSERT INTO inbox_messages ON CONFLICT DO NOTHING：命中唯一鍵衝突，代表 ORD-101 已出貨過！因此直接略過新增出貨單（ship_count 維持 1），準備直接回傳 ACK。',
          impact: '已安全攔截重複出貨請求，只需直接回傳 ACK 結束這次重送。',
          log: '出貨服務命中 inbox_messages(evt-001) 去重攔截，略過重複開單 (ship_count=1)，準備直接回 ACK',
          activeNodes: ['svcB', 'dbB'],
          txB: true,
          edge: { from: 'svcB', to: 'dbB', label: 'Inbox 去重：略過', tone: 'ok' },
          packet: { from: 'svcB', to: 'dbB', label: 'DEDUP', tone: 'ok' },
          verdict: { tone: 'ok', text: '🛡️ 已去重略過，準備直接 ACK' },
          state: makeState({
            entityCard: 'is-ok',
            entityPill: 'PAID',
            orderStatus: 'PAID',
            orderTx: 'COMMITTED',
            outboxCard: 'is-ok',
            outboxPill: 'PUBLISHED',
            outboxId: 'evt-001',
            outboxStatus: 'PUBLISHED',
            outboxRelay: 'DONE',
            brokerCard: 'is-warn',
            brokerPill: 'UNACKED #2',
            brokerMsg: 'evt-001 (#2)',
            brokerState: 'UNACKED',
            brokerAck: 'WAITING',
            inboxCard: 'is-ok',
            inboxPill: 'DEDUP HIT',
            inboxSeen: 'YES (blocked #2)',
            shipment: 'SHP-101',
            shipCount: '1'
          })
        },
        {
          title: '去重完成，出貨服務直接回傳 ACK 清理佇列',
          tag: '✅ 去重直接 ACK',
          tagTone: 'ok',
          narTone: 'ok',
          desc: '因為已完成去重且略過重複開單，出貨服務直接向 Message Broker 送出 ACK，讓 Broker 清除重複的 evt-001 (#2)。',
          impact: '驗證完成：即便 Relay 重啟重送，Order = PAID、outbox = PUBLISHED、出貨單僅有 SHP-101（ship_count = 1）。',
          log: 'FINAL: 出貨服務去重後直接回傳 ACK；Order = PAID, 出貨單 = SHP-101, ship_count = 1',
          activeNodes: ['svcB', 'broker', 'dbA', 'dbB'],
          edge: { from: 'svcB', to: 'broker', label: '去重直接 ACK', tone: 'ok' },
          packet: { from: 'svcB', to: 'broker', label: 'ACK', tone: 'ok' },
          verdict: { tone: 'ok', text: '✅ 去重直接 ACK・最終一致（ship_count = 1）' },
          state: makeState({
            entityCard: 'is-ok',
            entityPill: 'PAID',
            orderStatus: 'PAID',
            orderTx: 'COMMITTED',
            outboxCard: 'is-ok',
            outboxPill: 'PUBLISHED',
            outboxId: 'evt-001',
            outboxStatus: 'PUBLISHED',
            outboxRelay: 'DONE',
            brokerCard: 'is-ok',
            brokerPill: 'ACKED',
            brokerMsg: '—',
            brokerState: 'CLEARED',
            brokerAck: 'ACKED',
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
      id: 'fault-consumer-before-ack',
      title: '故障注入 05：出貨服務提交後、ACK 前中斷（Inbox 擋下重送）',
      usesRelay: true,
      usesInbox: true,
      steps: [
        {
          title: '初始狀態（顧客下單 ORD-101，尚未完成付款）',
          tag: 'STEP 0 初始基準',
          tagTone: '',
          narTone: '',
          desc: '系統處於初始基準：Order DB 的 ORD-101 為 PENDING，outbox_messages 為空，Message Broker 無待處理事件，Shipping DB 尚未出貨（ship_count = 0）。',
          impact: '將演練出貨服務開單提交 Shipping TX 後、送出 ACK 前中斷時，Inbox 如何攔截 Broker 超時重送並直接 ACK。',
          log: 'INIT: Order = PENDING, outbox = 空, Broker = EMPTY, 出貨單 = NONE, ship_count = 0',
          activeNodes: [],
          verdict: { tone: '', text: '初始狀態（準備演練）' },
          state: makeState()
        },
        {
          title: 'Order TX 原子寫入訂單表與 Outbox 表',
          tag: '本地 ACID',
          tagTone: 'accent',
          narTone: '',
          desc: '訂單服務於 Order TX 同步提交 ORD-101 = PAID 與 outbox_messages(evt-001, PENDING)。',
          impact: '訂單付款狀態與待發事件安全一致。',
          log: 'Order TX COMMIT: ORD-101=PAID, outbox_messages(evt-001, PENDING)',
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
            outboxPill: 'PENDING',
            outboxId: 'evt-001',
            outboxStatus: 'PENDING',
            outboxRelay: 'READY'
          })
        },
        {
          title: 'Outbox Relay 讀取已提交的 PENDING 事件',
          tag: '非同步擷取',
          tagTone: 'accent',
          narTone: '',
          desc: function (relayMode) {
            return relayMode === 'cdc'
              ? 'Outbox Relay 透過 CDC 自 Order DB WAL 讀取到 evt-001。'
              : 'Outbox Relay 輪詢領取 Order DB 中 status = PENDING 的 evt-001。';
          },
          impact: '準備跨越邊界投遞至 Message Broker。',
          log: function (relayMode) {
            return relayMode === 'cdc'
              ? 'Relay [CDC] 擷取到 evt-001 (status = PENDING)'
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
            outboxPill: 'READING',
            outboxId: 'evt-001',
            outboxStatus: 'PENDING',
            outboxRelay: 'FETCHED'
          })
        },
        {
          title: 'Relay 將 evt-001 投遞至 Message Broker',
          tag: '投遞至 Broker',
          tagTone: 'accent',
          narTone: '',
          desc: 'Outbox Relay 將 evt-001 送進 Message Broker 並收到落盤確認，準備回頭更新 Order DB 的 outbox_messages。',
          impact: '此刻 evt-001 已存在於 Broker，outbox_messages 尚未標記完成。',
          log: 'Relay 已將 evt-001 投遞至 Broker（outbox_messages 仍待更新）',
          activeNodes: ['relay', 'broker'],
          edge: { from: 'relay', to: 'broker', label: 'Publish', tone: 'accent' },
          packet: { from: 'relay', to: 'broker', label: 'evt-001', tone: 'accent' },
          verdict: { tone: '', text: '演練進行中' },
          state: makeState({
            entityCard: 'is-ok',
            entityPill: 'PAID',
            orderStatus: 'PAID',
            orderTx: 'COMMITTED',
            outboxCard: 'is-changed',
            outboxPill: 'PENDING',
            outboxId: 'evt-001',
            outboxStatus: 'PENDING',
            outboxRelay: 'PUBLISHING',
            brokerCard: 'is-changed',
            brokerPill: 'ENQUEUED',
            brokerMsg: 'evt-001 (Paid)',
            brokerState: 'IN_FLIGHT',
            brokerAck: 'PENDING'
          })
        },
        {
          title: 'Relay 更新 Order DB：outbox_messages → PUBLISHED',
          tag: '更新為 PUBLISHED',
          tagTone: 'ok',
          narTone: 'ok',
          desc: function (relayMode) {
            return relayMode === 'cdc'
              ? 'Outbox Relay 提交 CDC Offset 並同步將 Order DB 的 outbox_messages.status 更新為 PUBLISHED。'
              : 'Outbox Relay 執行短交易將 Order DB 的 outbox_messages.status 由 PENDING 更新為 PUBLISHED。';
          },
          impact: '訂單服務端生命週期完成，後續不會再重複掃描此筆紀錄。',
          log: 'Relay 更新 Order DB outbox_messages(evt-001).status = PUBLISHED',
          activeNodes: ['relay', 'dbA'],
          edge: {
            from: 'relay',
            to: 'dbA',
            label: function (relayMode) {
              return relayMode === 'cdc' ? 'Offset+PUBLISHED' : 'UPDATE PUBLISHED';
            },
            tone: 'ok'
          },
          packet: { from: 'relay', to: 'dbA', label: 'PUBLISHED', tone: 'ok' },
          verdict: { tone: '', text: '演練進行中' },
          state: makeState({
            entityCard: 'is-ok',
            entityPill: 'PAID',
            orderStatus: 'PAID',
            orderTx: 'COMMITTED',
            outboxCard: 'is-ok',
            outboxPill: 'PUBLISHED',
            outboxId: 'evt-001',
            outboxStatus: 'PUBLISHED',
            outboxRelay: 'DONE',
            brokerCard: 'is-changed',
            brokerPill: 'ENQUEUED',
            brokerMsg: 'evt-001 (Paid)',
            brokerState: 'IN_FLIGHT',
            brokerAck: 'PENDING'
          })
        },
        {
          title: 'Broker 將 evt-001 派送給出貨服務',
          tag: '待確認派送',
          tagTone: 'accent',
          narTone: '',
          desc: 'Broker 將 evt-001 派送給出貨服務，等待消費端開立出貨單並回傳 ACK。',
          impact: 'Broker 仍保留訊息副本直到收到確認。',
          log: 'Broker 派送 evt-001 至出貨服務',
          activeNodes: ['broker', 'svcB'],
          edge: { from: 'broker', to: 'svcB', label: 'Deliver', tone: 'accent' },
          packet: { from: 'broker', to: 'svcB', label: 'evt-001', tone: 'accent' },
          verdict: { tone: '', text: '演練進行中' },
          state: makeState({
            entityCard: 'is-ok',
            entityPill: 'PAID',
            orderStatus: 'PAID',
            orderTx: 'COMMITTED',
            outboxCard: 'is-ok',
            outboxPill: 'PUBLISHED',
            outboxId: 'evt-001',
            outboxStatus: 'PUBLISHED',
            outboxRelay: 'DONE',
            brokerCard: 'is-changed',
            brokerPill: 'UNACKED',
            brokerMsg: 'evt-001 (Paid)',
            brokerState: 'UNACKED',
            brokerAck: 'WAITING'
          })
        },
        {
          title: '出貨服務提交 Shipping TX（寫入 Inbox 與出貨單）',
          tag: 'Shipping DB 已提交',
          tagTone: 'ok',
          narTone: 'ok',
          desc: '出貨服務開啟 Shipping TX：插入 inbox_messages(evt-001) 並開立出貨單 SHP-101（ship_count = 1）後成功 COMMIT。',
          impact: '出貨單與去重紀錄皆已永久落盤於 Shipping DB，正準備執行最後一步 ACK。',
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
            outboxCard: 'is-ok',
            outboxPill: 'PUBLISHED',
            outboxId: 'evt-001',
            outboxStatus: 'PUBLISHED',
            outboxRelay: 'DONE',
            brokerCard: 'is-changed',
            brokerPill: 'UNACKED',
            brokerMsg: 'evt-001 (Paid)',
            brokerState: 'UNACKED',
            brokerAck: 'WAITING',
            inboxCard: 'is-ok',
            inboxPill: 'COMMITTED',
            inboxSeen: 'YES (new)',
            shipment: 'SHP-101',
            shipCount: '1'
          })
        },
        {
          title: '故障注入：送出 ACK 前連線中斷',
          tag: '⚡ ACK 前中斷',
          tagTone: 'warn',
          narTone: 'warn',
          desc: '就在 Shipping DB 已開出出貨單、出貨服務正要送出 ACK 的瞬間，網路斷線或實例重啟，Broker 遲遲沒收到 ACK。',
          impact: '出貨服務自己的雙寫視窗發生故障，Broker 只能認定投遞可能失敗並準備重送。',
          log: 'FAULT: 出貨服務於回傳 ACK 前中斷，Broker 將在超時後重送 evt-001',
          activeNodes: ['svcB', 'dbB', 'broker'],
          faultNode: 'svcB',
          faultEdge: { from: 'svcB', to: 'broker', label: '⚡ ACK 前中斷', tone: 'warn' },
          verdict: { tone: 'warn', text: '⚡ 未收到 ACK，等待重送' },
          state: makeState({
            entityCard: 'is-ok',
            entityPill: 'PAID',
            orderStatus: 'PAID',
            orderTx: 'COMMITTED',
            outboxCard: 'is-ok',
            outboxPill: 'PUBLISHED',
            outboxId: 'evt-001',
            outboxStatus: 'PUBLISHED',
            outboxRelay: 'DONE',
            brokerCard: 'is-warn',
            brokerPill: 'ACK TIMEOUT',
            brokerMsg: 'evt-001 (Paid)',
            brokerState: 'REDELIVERY_QUEUED',
            brokerAck: 'LOST',
            inboxCard: 'is-ok',
            inboxPill: 'COMMITTED',
            inboxSeen: 'YES (evt-001)',
            shipment: 'SHP-101',
            shipCount: '1'
          })
        },
        {
          title: 'Broker 超時重送 evt-001 (#2) 給出貨服務',
          tag: '超時重送',
          tagTone: 'warn',
          narTone: 'warn',
          desc: 'Broker 超過 ACK 時限後，重新將 evt-001 (#2) 投遞給恢復後的出貨服務。',
          impact: '重複的 OrderPaid 再次進入消費流程，即將觸發 Shipping DB 的 Inbox 去重防護。',
          log: 'Broker 超時重送 evt-001 (#2) 至出貨服務',
          activeNodes: ['broker', 'svcB'],
          edge: { from: 'broker', to: 'svcB', label: 'Retry #2', tone: 'warn' },
          packet: { from: 'broker', to: 'svcB', label: 'dup #2', tone: 'warn' },
          verdict: { tone: 'warn', text: '⚡ 重送封包抵達出貨服務' },
          state: makeState({
            entityCard: 'is-ok',
            entityPill: 'PAID',
            orderStatus: 'PAID',
            orderTx: 'COMMITTED',
            outboxCard: 'is-ok',
            outboxPill: 'PUBLISHED',
            outboxId: 'evt-001',
            outboxStatus: 'PUBLISHED',
            outboxRelay: 'DONE',
            brokerCard: 'is-warn',
            brokerPill: 'REDELIVERED',
            brokerMsg: 'evt-001 (#2)',
            brokerState: 'UNACKED',
            brokerAck: 'WAITING',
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
          desc: '出貨服務開啟 Shipping TX 嘗試寫入 inbox_messages(evt-001)，立即命中唯一鍵衝突！確認 ORD-101 已於先前回合開立出貨單，因此完全略過寫入 shipments（ship_count 維持 1），準備直接回傳 ACK。',
          impact: '已成功完成去重驗證，不需重複出貨即可直接通知 Broker 結束投遞。',
          log: '出貨服務命中 inbox_messages(evt-001) 去重攔截，略過重複開單 (ship_count=1)，準備直接回 ACK',
          activeNodes: ['svcB', 'dbB'],
          txB: true,
          edge: { from: 'svcB', to: 'dbB', label: 'Inbox 去重：略過', tone: 'ok' },
          packet: { from: 'svcB', to: 'dbB', label: 'DEDUP', tone: 'ok' },
          verdict: { tone: 'ok', text: '🛡️ 已去重略過，準備直接 ACK' },
          state: makeState({
            entityCard: 'is-ok',
            entityPill: 'PAID',
            orderStatus: 'PAID',
            orderTx: 'COMMITTED',
            outboxCard: 'is-ok',
            outboxPill: 'PUBLISHED',
            outboxId: 'evt-001',
            outboxStatus: 'PUBLISHED',
            outboxRelay: 'DONE',
            brokerCard: 'is-warn',
            brokerPill: 'REDELIVERED',
            brokerMsg: 'evt-001 (#2)',
            brokerState: 'UNACKED',
            brokerAck: 'WAITING',
            inboxCard: 'is-ok',
            inboxPill: 'DEDUP HIT',
            inboxSeen: 'YES (blocked #2)',
            shipment: 'SHP-101',
            shipCount: '1'
          })
        },
        {
          title: '去重完成，出貨服務直接回傳 ACK 清理佇列',
          tag: '✅ 去重直接 ACK',
          tagTone: 'ok',
          narTone: 'ok',
          desc: '因為 Inbox 已確認是重複通知並略過開單，出貨服務直接向 Message Broker 回傳 ACK，正式將 evt-001 自佇列移除。',
          impact: '驗證完成：出貨端雙寫破口已由 Inbox 完整修復，ship_count 嚴格等於 1（只寄出 1 箱貨）。',
          log: 'FINAL: 出貨服務去重後直接回傳 ACK；Order = PAID, 出貨單 = SHP-101, ship_count = 1',
          activeNodes: ['svcB', 'broker', 'dbA', 'dbB'],
          edge: { from: 'svcB', to: 'broker', label: '去重直接 ACK', tone: 'ok' },
          packet: { from: 'svcB', to: 'broker', label: 'ACK', tone: 'ok' },
          verdict: { tone: 'ok', text: '✅ 去重直接 ACK・最終一致（ship_count = 1）' },
          state: makeState({
            entityCard: 'is-ok',
            entityPill: 'PAID',
            orderStatus: 'PAID',
            orderTx: 'COMMITTED',
            outboxCard: 'is-ok',
            outboxPill: 'PUBLISHED',
            outboxId: 'evt-001',
            outboxStatus: 'PUBLISHED',
            outboxRelay: 'DONE',
            brokerCard: 'is-ok',
            brokerPill: 'ACKED',
            brokerMsg: '—',
            brokerState: 'CLEARED',
            brokerAck: 'ACKED',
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
          impact: '將演示為何「只有 Outbox 不夠」，一旦重送就會導致倉庫重複寄出 2 箱貨。',
          log: 'INIT: Order = PENDING, outbox = 空, Broker = EMPTY, 出貨單 = NONE (Inbox DISABLED), ship_count = 0',
          activeNodes: [],
          verdict: { tone: '', text: '初始狀態（準備演練）' },
          state: makeState({
            inboxSeen: 'DISABLED'
          })
        },
        {
          title: 'Order TX 原子寫入訂單表與 Outbox 表',
          tag: '本地 ACID',
          tagTone: 'accent',
          narTone: '',
          desc: '訂單服務正確套用了 Transactional Outbox，原子寫入 ORD-101 = PAID 與 outbox_messages(evt-001, PENDING)。',
          impact: '訂單服務保證不漏發事件，但下游出貨服務此情境沒有建立 inbox_messages 去重防線。',
          log: 'Order TX COMMIT: ORD-101=PAID, outbox_messages(evt-001, PENDING)',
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
            outboxPill: 'PENDING',
            outboxId: 'evt-001',
            outboxStatus: 'PENDING',
            outboxRelay: 'READY',
            inboxSeen: 'DISABLED'
          })
        },
        {
          title: 'Outbox Relay 讀取已提交的 PENDING 事件',
          tag: '非同步擷取',
          tagTone: 'accent',
          narTone: '',
          desc: function (relayMode) {
            return relayMode === 'cdc'
              ? 'Outbox Relay 透過 CDC 自 Order DB WAL 讀取到 evt-001。'
              : 'Outbox Relay 輪詢領取 Order DB 中 status = PENDING 的 evt-001。';
          },
          impact: '準備發布至 Message Broker。',
          log: function (relayMode) {
            return relayMode === 'cdc'
              ? 'Relay [CDC] 擷取到 evt-001 (status = PENDING)'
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
            outboxPill: 'READING',
            outboxId: 'evt-001',
            outboxStatus: 'PENDING',
            outboxRelay: 'FETCHED',
            inboxSeen: 'DISABLED'
          })
        },
        {
          title: 'Relay 投遞 evt-001 至 Broker',
          tag: 'At-Least-Once',
          tagTone: 'accent',
          narTone: '',
          desc: 'Outbox Relay 將 evt-001 投遞至 Message Broker 並取得確認，準備更新 outbox_messages。',
          impact: '生產端保證至少送達一次，目前 outbox_messages 仍為 PENDING。',
          log: 'Relay 已投遞 evt-001 至 Broker（準備更新 outbox_messages）',
          activeNodes: ['relay', 'broker'],
          edge: { from: 'relay', to: 'broker', label: 'Publish', tone: 'accent' },
          packet: { from: 'relay', to: 'broker', label: 'evt-001', tone: 'accent' },
          verdict: { tone: '', text: '演練進行中' },
          state: makeState({
            entityCard: 'is-ok',
            entityPill: 'PAID',
            orderStatus: 'PAID',
            orderTx: 'COMMITTED',
            outboxCard: 'is-changed',
            outboxPill: 'PENDING',
            outboxId: 'evt-001',
            outboxStatus: 'PENDING',
            outboxRelay: 'PUBLISHING',
            brokerCard: 'is-changed',
            brokerPill: 'ENQUEUED',
            brokerMsg: 'evt-001 (Paid)',
            brokerState: 'IN_FLIGHT',
            brokerAck: 'PENDING',
            inboxSeen: 'DISABLED'
          })
        },
        {
          title: 'Relay 更新 Order DB：outbox_messages → PUBLISHED',
          tag: '更新為 PUBLISHED',
          tagTone: 'ok',
          narTone: 'ok',
          desc: function (relayMode) {
            return relayMode === 'cdc'
              ? 'Outbox Relay 提交 CDC Offset 並同步將 Order DB 的 outbox_messages.status 更新為 PUBLISHED。'
              : 'Outbox Relay 回寫 Order DB，將 outbox_messages.status 由 PENDING 更新為 PUBLISHED。';
          },
          impact: '訂單服務端已完成可靠發送與標記。',
          log: 'Relay 更新 Order DB outbox_messages(evt-001).status = PUBLISHED',
          activeNodes: ['relay', 'dbA'],
          edge: {
            from: 'relay',
            to: 'dbA',
            label: function (relayMode) {
              return relayMode === 'cdc' ? 'Offset+PUBLISHED' : 'UPDATE PUBLISHED';
            },
            tone: 'ok'
          },
          packet: { from: 'relay', to: 'dbA', label: 'PUBLISHED', tone: 'ok' },
          verdict: { tone: '', text: '演練進行中' },
          state: makeState({
            entityCard: 'is-ok',
            entityPill: 'PAID',
            orderStatus: 'PAID',
            orderTx: 'COMMITTED',
            outboxCard: 'is-ok',
            outboxPill: 'PUBLISHED',
            outboxId: 'evt-001',
            outboxStatus: 'PUBLISHED',
            outboxRelay: 'DONE',
            brokerCard: 'is-changed',
            brokerPill: 'ENQUEUED',
            brokerMsg: 'evt-001 (Paid)',
            brokerState: 'IN_FLIGHT',
            brokerAck: 'PENDING',
            inboxSeen: 'DISABLED'
          })
        },
        {
          title: 'Broker 派送 evt-001（出貨服務無 Inbox 保護）',
          tag: '首次派送',
          tagTone: 'accent',
          narTone: '',
          desc: 'Message Broker 將 evt-001 送至未實作去重邏輯的出貨服務。',
          impact: '一旦任何環節觸發重送，出貨服務將無法分辨這筆訂單是不是已經發過貨。',
          log: 'Broker 派送 evt-001 至無 Inbox 防線的出貨服務',
          activeNodes: ['broker', 'svcB'],
          edge: { from: 'broker', to: 'svcB', label: 'Deliver', tone: 'accent' },
          packet: { from: 'broker', to: 'svcB', label: 'evt-001', tone: 'accent' },
          verdict: { tone: '', text: '演練進行中' },
          state: makeState({
            entityCard: 'is-ok',
            entityPill: 'PAID',
            orderStatus: 'PAID',
            orderTx: 'COMMITTED',
            outboxCard: 'is-ok',
            outboxPill: 'PUBLISHED',
            outboxId: 'evt-001',
            outboxStatus: 'PUBLISHED',
            outboxRelay: 'DONE',
            brokerCard: 'is-changed',
            brokerPill: 'UNACKED',
            brokerMsg: 'evt-001 (Paid)',
            brokerState: 'UNACKED',
            brokerAck: 'WAITING',
            inboxSeen: 'DISABLED'
          })
        },
        {
          title: '出貨服務首次開立出貨單並 COMMIT',
          tag: '首次開單',
          tagTone: 'ok',
          narTone: '',
          desc: '出貨服務新增出貨單 SHP-101（ship_count = 1）並提交 Shipping DB，但沒有同步紀錄任何 evt-001 去重指紋。',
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
            outboxCard: 'is-ok',
            outboxPill: 'PUBLISHED',
            outboxId: 'evt-001',
            outboxStatus: 'PUBLISHED',
            outboxRelay: 'DONE',
            brokerCard: 'is-changed',
            brokerPill: 'UNACKED',
            brokerMsg: 'evt-001 (Paid)',
            brokerState: 'UNACKED',
            brokerAck: 'WAITING',
            inboxCard: 'is-warn',
            inboxPill: 'NO DEDUP',
            inboxSeen: 'DISABLED',
            shipment: 'SHP-101',
            shipCount: '1'
          })
        },
        {
          title: '故障注入：ACK 送達前連線中斷',
          tag: '⚡ ACK 前中斷',
          tagTone: 'warn',
          narTone: 'warn',
          desc: '出貨服務在回傳 ACK 前連線中斷，Broker 收不到確認，決定重新投遞 evt-001。',
          impact: 'At-Least-Once 機制正按預期重試投遞，壓力即將考驗沒有 Inbox 的出貨服務。',
          log: 'FAULT: ACK 前連線中斷，Broker 排程重送 evt-001 (#2)',
          activeNodes: ['svcB', 'broker'],
          faultNode: 'svcB',
          faultEdge: { from: 'svcB', to: 'broker', label: '⚡ ACK 遺失', tone: 'warn' },
          verdict: { tone: 'warn', text: '⚡ Broker 準備重送' },
          state: makeState({
            entityCard: 'is-ok',
            entityPill: 'PAID',
            orderStatus: 'PAID',
            orderTx: 'COMMITTED',
            outboxCard: 'is-ok',
            outboxPill: 'PUBLISHED',
            outboxId: 'evt-001',
            outboxStatus: 'PUBLISHED',
            outboxRelay: 'DONE',
            brokerCard: 'is-warn',
            brokerPill: 'REDELIVERING',
            brokerMsg: 'evt-001 (#2)',
            brokerState: 'REDELIVERY_QUEUED',
            brokerAck: 'LOST',
            inboxCard: 'is-warn',
            inboxPill: 'VULNERABLE',
            inboxSeen: 'DISABLED',
            shipment: 'SHP-101',
            shipCount: '1'
          })
        },
        {
          title: 'Broker 重送 evt-001 (#2) 給無去重的出貨服務',
          tag: '重送抵達',
          tagTone: 'warn',
          narTone: 'warn',
          desc: 'Broker 重新派送 evt-001 (#2) 至出貨服務，由於缺乏 Inbox 紀錄，出貨服務將它視為全新付款通知。',
          impact: '倉庫即將為同一張 ORD-101 訂單再開立一張新出貨單。',
          log: 'Broker 重送 evt-001 (#2) 至出貨服務（無 Inbox 防線）',
          activeNodes: ['broker', 'svcB'],
          edge: { from: 'broker', to: 'svcB', label: 'Retry #2', tone: 'warn' },
          packet: { from: 'broker', to: 'svcB', label: 'dup #2', tone: 'warn' },
          verdict: { tone: 'warn', text: '⚡ 重送封包進入出貨服務' },
          state: makeState({
            entityCard: 'is-ok',
            entityPill: 'PAID',
            orderStatus: 'PAID',
            orderTx: 'COMMITTED',
            outboxCard: 'is-ok',
            outboxPill: 'PUBLISHED',
            outboxId: 'evt-001',
            outboxStatus: 'PUBLISHED',
            outboxRelay: 'DONE',
            brokerCard: 'is-warn',
            brokerPill: 'DELIVERED #2',
            brokerMsg: 'evt-001 (#2)',
            brokerState: 'UNACKED',
            brokerAck: 'WAITING',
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
            outboxCard: 'is-ok',
            outboxPill: 'PUBLISHED',
            outboxId: 'evt-001',
            outboxStatus: 'PUBLISHED',
            outboxRelay: 'DONE',
            brokerCard: 'is-warn',
            brokerPill: 'DELIVERED #2',
            brokerMsg: 'evt-001 (#2)',
            brokerState: 'UNACKED',
            brokerAck: 'WAITING',
            inboxCard: 'is-danger',
            inboxPill: 'DUP SHIPPED',
            inboxSeen: 'DISABLED',
            shipment: '2 張出貨單!',
            shipCount: '2 (重複!)'
          })
        },
        {
          title: '回傳 ACK 後結論：只有 Outbox 不夠，必須與 Inbox 合圍',
          tag: '❌ 重複出貨',
          tagTone: 'danger',
          narTone: 'danger',
          desc: '出貨服務送出 ACK 清空 Broker，但 Shipping DB 的 ship_count 已停留在 2。Outbox 只保證「不會漏出貨」，「不會重複出貨」必須交給 Inbox 去重完成。',
          impact: '完整防線缺一不可：Outbox 負責生產端 At-Least-Once，Inbox 負責將其收斂為 Effectively-Once。',
          log: 'FINAL: 出貨服務送出 ACK，但 Shipping DB ship_count = 2（已重複寄出 2 箱貨）',
          activeNodes: ['svcB', 'broker', 'dbA', 'dbB'],
          faultNode: 'dbB',
          edge: { from: 'svcB', to: 'broker', label: 'ACK', tone: 'danger' },
          packet: { from: 'svcB', to: 'broker', label: 'ACK', tone: 'danger' },
          verdict: { tone: 'danger', text: '❌ 狀態異常：重複出貨（ship_count = 2）' },
          state: makeState({
            entityCard: 'is-ok',
            entityPill: 'PAID',
            orderStatus: 'PAID',
            orderTx: 'COMMITTED',
            outboxCard: 'is-ok',
            outboxPill: 'PUBLISHED',
            outboxId: 'evt-001',
            outboxStatus: 'PUBLISHED',
            outboxRelay: 'DONE',
            brokerCard: 'is-ok',
            brokerPill: 'ACKED',
            brokerMsg: '—',
            brokerState: 'CLEARED',
            brokerAck: 'ACKED',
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

    // 1. Order DB -> orders
    var ordersText = st.orderTx === 'ROLLED_BACK' ? 'ROLLBACK' : st.orderStatus;
    var ordersTone = cardToneToKey(st.entityCard);

    // 2. Order DB -> outbox
    var outboxText = '—';
    var outboxTone = cardToneToKey(st.outboxCard);
    if (!scenario.usesRelay) {
      outboxText = '未使用';
      outboxTone = 'muted';
    } else if (st.outboxId !== '—') {
      if (st.outboxPill === 'STILL PENDING') {
        outboxText = 'evt-001 · STILL PENDING';
      } else if (st.outboxPill === 'READING' || st.outboxPill === 'RE-READING') {
        outboxText = 'evt-001 · ' + st.outboxPill;
      } else {
        outboxText = 'evt-001 · ' + st.outboxStatus;
      }
    }

    // 2a compact pill for Order DB
    var dbACompact;
    if (st.orderTx === 'ROLLED_BACK') {
      dbACompact = { text: 'ROLLBACK', tone: 'danger' };
    } else if (st.outboxCard === 'is-warn') {
      dbACompact = { text: 'PAID · 待補發', tone: 'warn' };
    } else if (st.outboxStatus === 'PUBLISHED') {
      dbACompact = { text: 'PAID · 已發', tone: 'ok' };
    } else if (st.outboxStatus === 'PENDING') {
      dbACompact = { text: 'PAID · 待發', tone: 'accent' };
    } else if (st.orderStatus === 'PAID') {
      dbACompact = { text: 'PAID', tone: 'ok' };
    } else if (st.orderTx === 'IN_PROGRESS') {
      dbACompact = { text: 'WRITING', tone: 'accent' };
    } else {
      dbACompact = { text: 'PENDING', tone: '' };
    }

    // 3. Message Broker -> queue snapshot
    var brokerTone = cardToneToKey(st.brokerCard);
    var brokerMsgText = st.brokerMsg;
    if (st.brokerPill === 'LOST' || st.brokerPill === 'MISSED') {
      brokerMsgText = '未送達（遺失）';
    } else if (st.brokerMsg === '—' && st.brokerAck === 'ACKED') {
      brokerMsgText = '已清空（ACK）';
    } else if (st.brokerMsg === '—') {
      brokerMsgText = '佇列空';
    } else if (st.brokerState === 'REDELIVERY_QUEUED') {
      brokerMsgText = st.brokerMsg + ' · 待重送';
    } else if (st.brokerState === 'DUPLICATE_IN_QUEUE') {
      brokerMsgText = st.brokerMsg + ' · 重複進隊';
    } else if (st.brokerState === 'UNACKED') {
      brokerMsgText = st.brokerMsg + ' · 待 ACK';
    }

    // 4. Shipping DB -> inbox
    var inboxText = '—';
    var inboxTone = '';
    if (!scenario.usesRelay && !scenario.usesInbox) {
      inboxText = '未使用';
      inboxTone = 'muted';
    } else if (st.inboxSeen === 'DISABLED') {
      inboxText = 'DISABLED';
      inboxTone = st.inboxCard === 'is-danger' ? 'danger' : 'warn';
    } else if (/blocked/.test(st.inboxSeen)) {
      inboxText = '🛡️ 攔截 #2';
      inboxTone = 'ok';
    } else if (/^YES/.test(st.inboxSeen)) {
      inboxText = '已記 evt-001';
      inboxTone = 'ok';
    }

    // 5. Shipping DB -> shipments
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
      broker: {
        pill: st.brokerPill,
        msg: brokerMsgText,
        tone: brokerTone,
        compact: { text: st.brokerPill, tone: brokerTone }
      },
      inbox: { text: inboxText, tone: inboxTone },
      shipments: { text: shipmentsText, tone: shipmentsTone },
      dbBCompact: dbBCompact
    };
  }

  function renderTopologyNodes(scenario, step) {
    var keys = ['svcA', 'dbA', 'relay', 'broker', 'svcB', 'dbB'];
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i];
      var el = nodeEls[k];
      if (!el) continue;
      var isDisabled = k === 'relay' && !scenario.usesRelay;
      var isFault = step.faultNode === k;
      var isActive = Array.isArray(step.activeNodes) && step.activeNodes.indexOf(k) !== -1;
      el.classList.toggle('is-disabled', isDisabled);
      el.classList.toggle('is-fault', isFault);
      el.classList.toggle('is-active', !isFault && isActive);
    }

    if (txOrderEl) {
      txOrderEl.classList.toggle('is-tx-active', !!step.txA);
    }
    if (txShippingEl) {
      txShippingEl.classList.toggle('is-tx-active', !!step.txB);
    }

    if (persistEls.subDbA) {
      persistEls.subDbA.textContent = scenario.usesRelay ? 'orders + outbox' : 'orders only';
    }
    if (persistEls.subRelay) {
      persistEls.subRelay.textContent = !scenario.usesRelay
        ? 'UNUSED'
        : relayMode === 'cdc'
        ? 'CDC (WAL)'
        : 'Polling';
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

    if (brokerTrayEl) {
      applyToneClass(brokerTrayEl, derived.broker.tone);
    }
    if (persistEls.valBrokerPill) {
      persistEls.valBrokerPill.textContent = derived.broker.pill;
      applyToneClass(persistEls.valBrokerPill, derived.broker.tone);
    }
    if (persistEls.valBrokerMsg) {
      persistEls.valBrokerMsg.textContent = derived.broker.msg;
    }
    if (persistEls.compactBroker) {
      persistEls.compactBroker.textContent = derived.broker.compact.text;
      applyToneClass(persistEls.compactBroker, derived.broker.compact.tone);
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
    ['dbA', 'broker', 'dbB'].forEach(function (k) {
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
    verdictBadgeEl.className = 'ka-tag oi-verdict-badge';
    if (step.verdict && step.verdict.tone) {
      verdictBadgeEl.classList.add('ka-tag--' + step.verdict.tone);
    }
    verdictBadgeEl.textContent = (step.verdict && step.verdict.text) || '演練進行中';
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
    narEl.className = 'ka-narrative oi-narrative';
    if (step.narTone) {
      narEl.classList.add('ka-narrative--' + step.narTone);
    }

    narStepEl.textContent = stepIdx + '/' + lastStep;
    if (narStepFocusEl) {
      narStepFocusEl.textContent = 'STEP ' + stepIdx + ' / ' + lastStep;
    }
    narTitleEl.textContent = step.title;
    narTagEl.className = 'ka-tag';
    if (step.tagTone) {
      narTagEl.classList.add('ka-tag--' + step.tagTone);
    }
    narTagEl.textContent = step.tag;
    narDescEl.textContent = resolveText(step.desc);
    narImpactEl.textContent = '架構影響：' + step.impact;

    if (logCountEl) {
      logCountEl.textContent = String(stepIdx + 1);
    }

    if (logEl) {
      logEl.textContent = '';
      var frag = document.createDocumentFragment();
      for (var i = 0; i <= stepIdx; i++) {
        var s = scenario.steps[i];
        var row = document.createElement('button');
        row.type = 'button';
        row.className = 'oi-log-row';
        if (s.tagTone === 'ok' || s.tagTone === 'warn' || s.tagTone === 'danger') {
          row.classList.add('is-' + s.tagTone);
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
        ? '目前：CDC 串流讀取 WAL / Binlog'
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
          caption: '待機：顧客對訂單 ORD-101 發起付款，訂單服務準備寫入兩邊系統。',
          captionTone: '',
          svc: { sub: 'Order Service', state: 'idle' },
          db: { sub: 'PENDING', state: 'idle' },
          broker: { sub: '待機', state: 'idle' },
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
          broker: { sub: '待機', state: 'idle' },
          leftEdge: { tone: 'ok', label: '1. COMMIT PAID', dashed: false },
          rightEdge: null,
          packet: { edge: 'left', tone: 'ok', animate: true },
          mismatchPill: null
        },
        {
          caption: '2. ⚡ 非原子視窗中斷：正要發 OrderPaid 前服務當機，Broker 沒收到！',
          captionTone: 'danger',
          svc: { sub: '⚡ 服務當機', state: 'danger' },
          db: { sub: 'PAID ✓', state: 'ok' },
          broker: { sub: '未收到 · 0 出貨', state: 'danger' },
          leftEdge: { tone: 'ok', label: '', dashed: false },
          rightEdge: { tone: 'danger', label: '⚡ 非原子視窗中斷', dashed: true },
          packet: { edge: 'right', tone: 'danger', haltAt: 0.74 },
          mismatchPill: null
        },
        {
          caption: '結果（漏出貨）：顧客已付款 PAID，倉庫卻永遠收不到出貨通知。',
          captionTone: 'danger',
          svc: { sub: '重啟後已遺忘', state: 'idle' },
          db: { sub: 'PAID ✓', state: 'ok' },
          broker: { sub: '未收到 · 0 出貨', state: 'danger' },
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
          caption: '待機：顧客對訂單 ORD-101 發起付款，這次改為先發 Broker 再寫 DB。',
          captionTone: '',
          svc: { sub: 'Order Service', state: 'idle' },
          db: { sub: 'PENDING', state: 'idle' },
          broker: { sub: '待機', state: 'idle' },
          leftEdge: null,
          rightEdge: null,
          packet: null,
          mismatchPill: null
        },
        {
          caption: '1. 先發事件：OrderPaid 已送進 Broker ✓，訊息送出後再也無法撤回。',
          captionTone: 'warn',
          svc: { sub: 'Order Service', state: 'warn' },
          db: { sub: 'PENDING', state: 'idle' },
          broker: { sub: 'OrderPaid ✓', state: 'warn' },
          leftEdge: null,
          rightEdge: { tone: 'warn', label: '1. Publish OrderPaid', dashed: false },
          packet: { edge: 'right', tone: 'warn', animate: true },
          mismatchPill: null
        },
        {
          caption: '2. ⚡ Order DB 回滾：鎖衝突或驗證失敗觸發 ROLLBACK，訂單根本沒成立！',
          captionTone: 'danger',
          svc: { sub: '寫入失敗', state: 'danger' },
          db: { sub: 'ROLLBACK ✗', state: 'danger' },
          broker: { sub: 'OrderPaid ✓', state: 'warn' },
          leftEdge: { tone: 'danger', label: '⚡ ROLLBACK', dashed: true },
          rightEdge: { tone: 'warn', label: '', dashed: false },
          packet: { edge: 'left', tone: 'danger', haltAt: 0.74 },
          mismatchPill: null
        },
        {
          caption: '結果（沒成交卻出貨）：Order DB 仍是 PENDING，倉庫卻已寄出 SHP-101。',
          captionTone: 'danger',
          svc: { sub: 'Order Service', state: 'idle' },
          db: { sub: 'ROLLBACK ✗', state: 'danger' },
          broker: { sub: '誤出貨 SHP-101!', state: 'danger' },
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
        var broker = {
          x: Math.min(width - boxW / 2 - 8, width * 0.75),
          y: 148,
          title: 'Broker → 出貨'
        };
        var hh = boxH / 2;
        var leftP0 = { x: svc.x - boxW * 0.22, y: svc.y + hh };
        var leftP1 = { x: db.x + boxW * 0.12, y: db.y - hh };
        var leftCp = { x: (leftP0.x + leftP1.x) / 2 - 14, y: (leftP0.y + leftP1.y) / 2 };

        var rightP0 = { x: svc.x + boxW * 0.22, y: svc.y + hh };
        var rightP1 = { x: broker.x - boxW * 0.12, y: broker.y - hh };
        var rightCp = { x: (rightP0.x + rightP1.x) / 2 + 14, y: (rightP0.y + rightP1.y) / 2 };

        return {
          width: width,
          boxW: boxW,
          boxH: boxH,
          svc: svc,
          db: db,
          broker: broker,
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
          ctx.moveTo(g.broker.x - g.boxW * 0.28, g.broker.y - g.boxH / 2);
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
        drawMiniNode(g.broker, st.broker);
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

    var hasBrokerTray = showStateDetails && rects.brokerTray && rects.brokerTray.h > 0;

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
      if (fromKey === 'svcA' && toKey === 'broker') {
        var s0 = { x: a.cx, y: a.top };
        var s1 = { x: b.cx, y: b.top };
        var scpY = Math.max(4, a.top - (isExpanded ? 52 : 46));
        var scp = { x: (s0.x + s1.x) / 2, y: scpY };
        return {
          p0: s0,
          cp: scp,
          p1: s1,
          labelPos: { x: scp.x, y: Math.max(14, a.top - (isExpanded ? 34 : 30)) }
        };
      }
      if (fromKey === 'svcB' && toKey === 'broker') {
        var k0 = { x: a.left, y: a.bottom - 10 };
        var k1 = { x: b.right, y: b.bottom - 10 };
        var baseBottom = Math.max(a.bottom, b.bottom);
        var kcp = { x: (k0.x + k1.x) / 2, y: baseBottom + (isExpanded ? 42 : 34) };
        return {
          p0: k0,
          cp: kcp,
          p1: k1,
          labelPos: { x: kcp.x, y: baseBottom + (isExpanded ? 20 : 16) }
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
    if (fromKey === 'svcA' && toKey === 'broker') {
      var mb0 = { x: a.right, y: a.cy };
      var mb1 = { x: b.right, y: b.cy };
      var mbcp = { x: gutterX, y: (mb0.y + mb1.y) / 2 };
      return {
        p0: mb0,
        cp: mbcp,
        p1: mb1,
        labelPos: { x: b.cx + 28, y: (rects.relay.bottom + b.top) / 2 }
      };
    }
    if (fromKey === 'svcB' && toKey === 'broker') {
      var mk0 = { x: a.right, y: a.cy };
      var mk1 = { x: b.right, y: b.cy };
      var mkcp = { x: gutterX, y: (mk0.y + mk1.y) / 2 };
      var brokerBot = hasBrokerTray ? rects.brokerTray.bottom : b.bottom;
      return {
        p0: mk0,
        cp: mkcp,
        p1: mk1,
        labelPos: { x: b.cx + 32, y: (brokerBot + a.top) / 2 }
      };
    }

    var isDown = b.cy >= a.cy;
    var v0Y = fromKey === 'broker' && isDown && hasBrokerTray
      ? rects.brokerTray.bottom
      : isDown
      ? a.bottom
      : a.top;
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
      broker: relRect(nodeEls.broker),
      svcB: relRect(nodeEls.svcB),
      dbB: relRect(nodeEls.dbB),
      brokerTray: showStateDetails ? relRect(brokerTrayEl) : null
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

    // 1. Desktop Tether connecting Message Broker to its Queue Tray below the ACK corridor
    if (showStateDetails && !isMobile && rects.broker && rects.brokerTray && rects.brokerTray.h > 0) {
      var bTone = cardToneToKey(step.state.brokerCard);
      var tetherColor = bTone ? toneColor(palette, bTone) : palette.borderStrong;
      var tetherOpacity = bTone ? '0.72' : '0.6';
      topoSvgEl.appendChild(
        createSvgEl('line', {
          x1: rects.broker.cx.toFixed(1),
          y1: rects.broker.bottom.toFixed(1),
          x2: rects.brokerTray.cx.toFixed(1),
          y2: rects.brokerTray.top.toFixed(1),
          stroke: tetherColor,
          'stroke-width': '1.6',
          'stroke-dasharray': '4 3',
          'stroke-opacity': tetherOpacity
        })
      );
    }

    // 2. Base Structural Connectors
    var baseConnections = scenario.usesRelay
      ? [
          ['svcA', 'dbA'],
          ['dbA', 'relay'],
          ['relay', 'broker'],
          ['broker', 'svcB'],
          ['svcB', 'dbB']
        ]
      : [
          ['svcA', 'dbA'],
          ['svcA', 'broker'],
          ['broker', 'svcB'],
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

    drawSvgEdge(step.edge, false);
    drawSvgEdge(step.faultEdge, true);

    // 4. Animated Glowing Packet Orb along active edge
    if (step.packet) {
      var pCurve = getDomEdgeCurve(rects, isMobile, stageW, step.packet.from, step.packet.to);
      if (pCurve) {
        currentPacketCurve = pCurve;
        var pCol = toneColor(palette, step.packet.tone || 'accent');
        var pHalo = toneSoft(palette, step.packet.tone || 'accent');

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
    if (!step.packet || prefersReducedMotion) {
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
