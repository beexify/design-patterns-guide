/**
 * Transactional Outbox & Inbox — End-to-End Fault-Injection Simulator
 * Pure Vanilla JS using window.KA (setupHiDPICanvas, getPalette, createPlaybackController).
 * Domain-agnostic naming only: Service A, DB A, Outbox Relay, Message Broker, Service B, DB B.
 */
(function (root) {
  'use strict';

  var KA = root.KA;
  if (!KA) return;

  var simCardEl = document.getElementById('oi-sim-card');
  var backdropEl = document.getElementById('oi-sim-backdrop');
  var canvas = document.getElementById('oi-stage-canvas');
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

  if (!canvas || !playbackHost) return;

  var stateEls = {
    cardEntity: document.getElementById('oi-card-entity'),
    pillEntity: document.getElementById('oi-pill-entity'),
    valEntityId: document.getElementById('oi-val-entity-id'),
    valEntityVer: document.getElementById('oi-val-entity-ver'),
    valEntityTx: document.getElementById('oi-val-entity-tx'),

    cardOutbox: document.getElementById('oi-card-outbox'),
    pillOutbox: document.getElementById('oi-pill-outbox'),
    valOutboxId: document.getElementById('oi-val-outbox-id'),
    valOutboxStatus: document.getElementById('oi-val-outbox-status'),
    valOutboxRelay: document.getElementById('oi-val-outbox-relay'),

    cardBroker: document.getElementById('oi-card-broker'),
    pillBroker: document.getElementById('oi-pill-broker'),
    valBrokerMsg: document.getElementById('oi-val-broker-msg'),
    valBrokerState: document.getElementById('oi-val-broker-state'),
    valBrokerAck: document.getElementById('oi-val-broker-ack'),

    cardInbox: document.getElementById('oi-card-inbox'),
    pillInbox: document.getElementById('oi-pill-inbox'),
    valInboxSeen: document.getElementById('oi-val-inbox-seen'),
    valConsumerVer: document.getElementById('oi-val-consumer-ver'),
    valApplyCount: document.getElementById('oi-val-apply-count')
  };

  function makeState(overrides) {
    var base = {
      entityCard: '',
      entityPill: 'IDLE',
      entityId: 'E-101',
      entityVer: 'v0',
      entityTx: 'IDLE',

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
      consumerVer: 'v0',
      applyCount: '0'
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
      title: '反例 01：直寫 DB A 後發 Broker（視窗中斷）',
      usesRelay: false,
      usesInbox: false,
      steps: [
        {
          title: '初始狀態（雙方資料庫尚未處理任何變更）',
          tag: 'STEP 0 初始基準',
          tagTone: '',
          narTone: '',
          desc: '系統處於初始基準：DB A 的 entity_state(E-101) 為 v0，Message Broker 為空，DB B 的 consumer_state 為 v0（apply_count = 0）。',
          impact: '本情境不使用 Outbox，將演示「先寫 DB A、再發布 Broker」的非原子視窗風險。',
          log: 'INIT: DB A = v0, Broker = EMPTY, DB B = v0, apply_count = 0 (Outbox DISABLED)',
          activeNodes: [],
          verdict: { tone: '', text: '初始狀態（準備演練）' },
          state: makeState({
            outboxRelay: 'DISABLED'
          })
        },
        {
          title: 'Service A 寫入 DB A',
          tag: 'TX A 執行中',
          tagTone: 'accent',
          narTone: '',
          desc: 'Service A 收到實體 E-101 的狀態推進請求（v0 → v1），開啟本地交易 TX A 更新 DB A 的 entity_state。',
          impact: '此時尚未接觸 Message Broker，一切變更僅存在於 DB A 的未提交交易中。',
          log: 'Service A 開啟本地交易，準備將 entity_state(E-101) 由 v0 更新為 v1',
          activeNodes: ['svcA', 'dbA'],
          txA: true,
          edge: { from: 'svcA', to: 'dbA', label: 'UPDATE v1', tone: 'accent' },
          packet: { from: 'svcA', to: 'dbA', label: 'v1', tone: 'accent' },
          verdict: { tone: '', text: '演練進行中' },
          state: makeState({
            entityCard: 'is-changed',
            entityPill: 'WRITING',
            entityVer: 'v0 → v1',
            entityTx: 'IN_PROGRESS',
            outboxRelay: 'DISABLED'
          })
        },
        {
          title: 'DB A 提交成功，進入非原子視窗',
          tag: '已提交 DB A',
          tagTone: 'ok',
          narTone: 'ok',
          desc: 'DB A 完成 COMMIT，entity_state 的 version 正式成為 v1。緊接著 Service A 準備呼叫外部 Message Broker 發布通知。',
          impact: '在 DB A COMMIT 與 Broker Publish 之間存在無法消除的非原子視窗。',
          log: 'DB A COMMIT 成功 (entity_state.version = v1)，正準備跨網路發布事件',
          activeNodes: ['svcA', 'dbA'],
          txA: false,
          edge: { from: 'dbA', to: 'svcA', label: 'COMMIT OK', tone: 'ok' },
          packet: { from: 'dbA', to: 'svcA', label: 'OK', tone: 'ok' },
          verdict: { tone: '', text: '演練進行中' },
          state: makeState({
            entityCard: 'is-ok',
            entityPill: 'COMMITTED',
            entityVer: 'v1',
            entityTx: 'COMMITTED',
            outboxRelay: 'DISABLED'
          })
        },
        {
          title: '非原子視窗發生中斷，發布失敗',
          tag: '⚡ 故障注入',
          tagTone: 'danger',
          narTone: 'danger',
          desc: '就在 DB A 已提交、Broker 尚未收到封包的視窗內，連線中斷或行程終止，publish() 呼叫未能抵達 Message Broker。',
          impact: '本地資料庫沒有任何待發事件紀錄（無 Outbox），重啟後系統根本不知道有 v1 變更尚未發布。',
          log: 'FAULT: Service A 於非原子視窗內中斷，msg-001 未送達 Message Broker',
          activeNodes: ['svcA', 'dbA'],
          faultNode: 'svcA',
          faultEdge: { from: 'svcA', to: 'broker', label: '⚡ 視窗中斷', tone: 'danger' },
          verdict: { tone: 'danger', text: '❌ 發布中斷：事件遺失' },
          state: makeState({
            entityCard: 'is-ok',
            entityPill: 'COMMITTED',
            entityVer: 'v1',
            entityTx: 'COMMITTED',
            outboxRelay: 'DISABLED',
            brokerCard: 'is-danger',
            brokerPill: 'MISSED'
          })
        },
        {
          title: '永久狀態分歧：事件遺失（Lost Event）',
          tag: '❌ 狀態分歧',
          tagTone: 'danger',
          narTone: 'danger',
          desc: 'DB A 永久停留在 v1，Message Broker 從未收過事件，因此 Service B 與 DB B 也永久停留在初始版本 v0。',
          impact: '發生靜默資料漂移（Silent Drift）：兩端沒有任何報錯重試機制可以自動修復這次遺漏。',
          log: 'FINAL: DB A = v1 vs DB B = v0（事件遺失，兩端不一致）',
          activeNodes: ['dbA', 'dbB'],
          faultNode: 'broker',
          verdict: { tone: 'danger', text: '❌ 狀態分歧：事件遺失' },
          state: makeState({
            entityCard: 'is-ok',
            entityPill: 'v1',
            entityVer: 'v1',
            entityTx: 'COMMITTED',
            outboxRelay: 'DISABLED',
            brokerCard: 'is-danger',
            brokerPill: 'LOST',
            brokerState: 'NEVER_RECEIVED',
            inboxCard: 'is-danger',
            inboxPill: 'STALE',
            consumerVer: 'v0 (舊)',
            applyCount: '0'
          })
        }
      ]
    },
    {
      id: 'direct-broker-first',
      title: '反例 02：先發 Broker 後寫 DB A（交易回滾）',
      usesRelay: false,
      usesInbox: false,
      steps: [
        {
          title: '初始狀態（雙方資料庫尚未處理任何變更）',
          tag: 'STEP 0 初始基準',
          tagTone: '',
          narTone: '',
          desc: '系統處於初始基準：DB A 的 entity_state(E-101) 為 v0，Message Broker 為空，DB B 的 consumer_state 為 v0（apply_count = 0）。',
          impact: '本情境將演示「先發布 Broker、再提交 DB A」為何會產生幽靈事件。',
          log: 'INIT: DB A = v0, Broker = EMPTY, DB B = v0, apply_count = 0 (Outbox DISABLED)',
          activeNodes: [],
          verdict: { tone: '', text: '初始狀態（準備演練）' },
          state: makeState({
            outboxRelay: 'DISABLED'
          })
        },
        {
          title: 'Service A 先向 Broker 發布事件',
          tag: '提前發布',
          tagTone: 'warn',
          narTone: 'warn',
          desc: '為避免事件遺失，Service A 改採先將 msg-001（宣告 E-101 推進至 v1）送入 Message Broker，再回頭提交 DB A。',
          impact: '訊息一旦進入 Broker 即具備對外可見性，即便之後 DB A 失敗也無法撤回。',
          log: 'Service A 先行向 Broker 發布 msg-001 (E-101 -> v1)',
          activeNodes: ['svcA', 'broker'],
          edge: { from: 'svcA', to: 'broker', label: 'Publish', tone: 'warn' },
          packet: { from: 'svcA', to: 'broker', label: 'msg-001', tone: 'warn' },
          verdict: { tone: '', text: '演練進行中' },
          state: makeState({
            outboxRelay: 'DISABLED',
            brokerCard: 'is-warn',
            brokerPill: 'ENQUEUED',
            brokerMsg: 'msg-001 (v1)',
            brokerState: 'IN_FLIGHT',
            brokerAck: 'PENDING'
          })
        },
        {
          title: 'DB A 寫入發生衝突而交易回滾',
          tag: '⚡ 交易回滾',
          tagTone: 'danger',
          narTone: 'danger',
          desc: 'Service A 嘗試於 DB A 提交 v1，卻因約束檢查失敗、鎖衝突或連線中斷觸發 ROLLBACK，entity_state 退回初始版本 v0。',
          impact: 'DB A 的變化已撤銷，但 Broker 內的 msg-001 卻成為失去事實根據的「幽靈事件」。',
          log: 'FAULT: DB A 交易 ROLLBACK，entity_state 保持 v0；Broker 仍保有 msg-001',
          activeNodes: ['svcA', 'dbA'],
          faultNode: 'dbA',
          faultEdge: { from: 'svcA', to: 'dbA', label: '⚡ ROLLBACK', tone: 'danger' },
          verdict: { tone: 'danger', text: '❌ 幽靈事件已產生' },
          state: makeState({
            entityCard: 'is-danger',
            entityPill: 'ROLLBACK',
            entityVer: 'v0',
            entityTx: 'ROLLED_BACK',
            outboxRelay: 'DISABLED',
            brokerCard: 'is-warn',
            brokerPill: 'ENQUEUED',
            brokerMsg: 'msg-001 (v1)',
            brokerState: 'IN_FLIGHT',
            brokerAck: 'PENDING'
          })
        },
        {
          title: 'Broker 將幽靈事件投遞給 Service B',
          tag: '投遞幽靈訊息',
          tagTone: 'warn',
          narTone: 'warn',
          desc: 'Message Broker 無法得知上游 DB A 已回滾，依標準投遞流程將 msg-001 派送給下游消費端 Service B。',
          impact: '只要跨系統缺乏單一原子真相來源，消費端就會接收到不存在的變更。',
          log: 'Broker 將幽靈事件 msg-001 投遞至 Service B',
          activeNodes: ['broker', 'svcB'],
          edge: { from: 'broker', to: 'svcB', label: 'Deliver', tone: 'warn' },
          packet: { from: 'broker', to: 'svcB', label: 'msg-001', tone: 'warn' },
          verdict: { tone: 'danger', text: '❌ 幽靈事件投遞中' },
          state: makeState({
            entityCard: 'is-danger',
            entityPill: 'ROLLBACK',
            entityVer: 'v0',
            entityTx: 'ROLLED_BACK',
            outboxRelay: 'DISABLED',
            brokerCard: 'is-warn',
            brokerPill: 'DELIVERING',
            brokerMsg: 'msg-001 (v1)',
            brokerState: 'DELIVERED',
            brokerAck: 'PENDING'
          })
        },
        {
          title: 'Service B 套用幽靈狀態至 DB B',
          tag: '錯誤套用',
          tagTone: 'danger',
          narTone: 'danger',
          desc: 'Service B 信任收到的合法訊息，將 DB B 的 consumer_state 由 v0 推進為 v1（apply_count = 1）。',
          impact: '下游已根據不存在的狀態完成寫入副作用。',
          log: 'Service B 將 DB B consumer_state 推進至 v1 (apply_count = 1)',
          activeNodes: ['svcB', 'dbB'],
          txB: true,
          edge: { from: 'svcB', to: 'dbB', label: 'SET v1', tone: 'danger' },
          packet: { from: 'svcB', to: 'dbB', label: 'v1', tone: 'danger' },
          verdict: { tone: 'danger', text: '❌ 下游已套用幽靈狀態' },
          state: makeState({
            entityCard: 'is-danger',
            entityPill: 'ROLLBACK',
            entityVer: 'v0',
            entityTx: 'ROLLED_BACK',
            outboxRelay: 'DISABLED',
            brokerCard: 'is-warn',
            brokerPill: 'UNACKED',
            brokerMsg: 'msg-001 (v1)',
            brokerState: 'UNACKED',
            brokerAck: 'WAITING',
            inboxCard: 'is-danger',
            inboxPill: 'PHANTOM',
            inboxSeen: 'N/A',
            consumerVer: 'v1 (幻覺)',
            applyCount: '1'
          })
        },
        {
          title: 'Service B 回傳 ACK 清空 Broker',
          tag: '確認幽靈訊息',
          tagTone: 'danger',
          narTone: 'danger',
          desc: 'Service B 向 Message Broker 回傳 ACK，正式結束這筆幽靈事件的投遞流程。',
          impact: 'Broker 佇列已清空，分歧已成既定事實。',
          log: 'Service B 向 Broker 回傳 ACK',
          activeNodes: ['svcB', 'broker'],
          edge: { from: 'svcB', to: 'broker', label: 'ACK', tone: 'danger' },
          packet: { from: 'svcB', to: 'broker', label: 'ACK', tone: 'danger' },
          verdict: { tone: 'danger', text: '❌ 狀態分歧：幽靈事件' },
          state: makeState({
            entityCard: 'is-danger',
            entityPill: 'ROLLBACK',
            entityVer: 'v0',
            entityTx: 'ROLLED_BACK',
            outboxRelay: 'DISABLED',
            brokerCard: 'is-ok',
            brokerPill: 'ACKED',
            brokerMsg: '—',
            brokerState: 'CLEARED',
            brokerAck: 'ACKED',
            inboxCard: 'is-danger',
            inboxPill: 'PHANTOM',
            inboxSeen: 'N/A',
            consumerVer: 'v1 (幻覺)',
            applyCount: '1'
          })
        },
        {
          title: '永久狀態分歧：幽靈事件（Phantom Event）',
          tag: '❌ 狀態分歧',
          tagTone: 'danger',
          narTone: 'danger',
          desc: '結果呈現荒謬對比：上游 DB A 的 entity_state 仍是 v0，下游 DB B 卻已將實體狀態推進成 v1。',
          impact: '無論先寫資料庫或先發訊息，在沒有統一本地提交點的結構下都必然存在雙寫破口。',
          log: 'FINAL: DB A = v0 vs DB B = v1（幽靈事件造成上下游矛盾）',
          activeNodes: ['dbA', 'dbB'],
          faultNode: 'dbB',
          verdict: { tone: 'danger', text: '❌ 狀態分歧：幽靈事件' },
          state: makeState({
            entityCard: 'is-danger',
            entityPill: 'v0',
            entityVer: 'v0',
            entityTx: 'ROLLED_BACK',
            outboxRelay: 'DISABLED',
            brokerCard: '',
            brokerPill: 'EMPTY',
            brokerMsg: '—',
            brokerState: 'IDLE',
            brokerAck: 'ACKED',
            inboxCard: 'is-danger',
            inboxPill: 'PHANTOM',
            inboxSeen: 'N/A',
            consumerVer: 'v1 (錯誤)',
            applyCount: '1'
          })
        }
      ]
    },
    {
      id: 'standard-outbox-inbox',
      title: '正確 03：Outbox + Inbox 標準端到端流程',
      usesRelay: true,
      usesInbox: true,
      steps: [
        {
          title: '初始狀態（雙方資料庫尚未同步任何新事件）',
          tag: 'STEP 0 初始基準',
          tagTone: '',
          narTone: '',
          desc: '系統處於初始基準：DB A 的 entity_state(E-101) 為 v0，outbox_messages 為空，Message Broker 無待處理訊息，DB B 的 consumer_state 為 v0（apply_count = 0）。',
          impact: '將演示 Outbox 與 Inbox 如何於生產端與消費端各自分解為本地 ACID 交易。',
          log: 'INIT: DB A = v0, outbox = 空, Broker = EMPTY, DB B = v0, apply_count = 0',
          activeNodes: [],
          verdict: { tone: '', text: '初始狀態（準備演練）' },
          state: makeState()
        },
        {
          title: 'TX A 原子寫入狀態表與 Outbox 表',
          tag: '本地 ACID',
          tagTone: 'accent',
          narTone: 'ok',
          desc: 'Service A 開啟 DB A 本地交易 TX A，在同一提交邊界內同時更新 entity_state(v1) 與插入 outbox_messages(msg-001, PENDING) 並 COMMIT。',
          impact: '完全消滅跨系統雙寫裂縫：狀態與待發事件同生共死，未提交前外部完全不可見。',
          log: 'TX A COMMIT: entity_state=v1 與 outbox_messages(msg-001, PENDING) 同步落盤',
          activeNodes: ['svcA', 'dbA'],
          txA: true,
          edge: { from: 'svcA', to: 'dbA', label: 'TX A: state+outbox', tone: 'accent' },
          packet: { from: 'svcA', to: 'dbA', label: 'TX A', tone: 'accent' },
          verdict: { tone: '', text: '演練進行中' },
          state: makeState({
            entityCard: 'is-ok',
            entityPill: 'COMMITTED',
            entityVer: 'v1',
            entityTx: 'COMMITTED',
            outboxCard: 'is-changed',
            outboxPill: 'PENDING',
            outboxId: 'msg-001',
            outboxStatus: 'PENDING',
            outboxRelay: 'READY'
          })
        },
        {
          title: 'Outbox Relay 讀取已提交事件',
          tag: '非同步擷取',
          tagTone: 'accent',
          narTone: '',
          desc: function (relayMode) {
            return relayMode === 'cdc'
              ? 'Outbox Relay 透過 CDC 監聽 DB A 的 WAL / Binlog 邏輯複製流，擷取剛提交的 outbox_messages(msg-001) 新增紀錄。'
              : 'Outbox Relay 執行 SELECT ... FOR UPDATE SKIP LOCKED 輪詢 DB A，安全領取已提交且處於 PENDING 狀態的 msg-001。';
          },
          impact: 'DB A 的讀取與寫入請求完全解耦，即使此刻 Relay 短暫停擺，待發事件依然安全保存在磁碟。',
          log: function (relayMode) {
            return relayMode === 'cdc'
              ? 'Relay [CDC] 自 WAL 串流擷取到已提交紀錄 msg-001'
              : 'Relay [Polling] 透過 SKIP LOCKED 領取待發紀錄 msg-001';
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
          packet: { from: 'dbA', to: 'relay', label: 'msg-001', tone: 'accent' },
          verdict: { tone: '', text: '演練進行中' },
          state: makeState({
            entityCard: 'is-ok',
            entityPill: 'v1',
            entityVer: 'v1',
            entityTx: 'COMMITTED',
            outboxCard: 'is-changed',
            outboxPill: 'READING',
            outboxId: 'msg-001',
            outboxStatus: 'PENDING',
            outboxRelay: 'FETCHED'
          })
        },
        {
          title: 'Relay 將 msg-001 投遞至 Message Broker',
          tag: '投遞至 Broker',
          tagTone: 'accent',
          narTone: '',
          desc: 'Outbox Relay 將 msg-001 發布至 Message Broker 並收到 Broker 落盤確認；此時 DB A 內的 outbox_messages 仍維持 PENDING，等待下一個步驟更新進度。',
          impact: '先確認 Broker 落盤再標記 DB A，保證生產端具備 At-Least-Once 不漏發語意。',
          log: 'Relay 已將 msg-001 發布至 Broker（outbox_messages 仍為 PENDING）',
          activeNodes: ['relay', 'broker'],
          edge: { from: 'relay', to: 'broker', label: 'Publish', tone: 'accent' },
          packet: { from: 'relay', to: 'broker', label: 'msg-001', tone: 'accent' },
          verdict: { tone: '', text: '演練進行中' },
          state: makeState({
            entityCard: 'is-ok',
            entityPill: 'v1',
            entityVer: 'v1',
            entityTx: 'COMMITTED',
            outboxCard: 'is-changed',
            outboxPill: 'PENDING',
            outboxId: 'msg-001',
            outboxStatus: 'PENDING',
            outboxRelay: 'PUBLISHING',
            brokerCard: 'is-changed',
            brokerPill: 'ENQUEUED',
            brokerMsg: 'msg-001 (v1)',
            brokerState: 'IN_FLIGHT',
            brokerAck: 'PENDING'
          })
        },
        {
          title: 'Relay 更新 DB A：outbox_messages → PUBLISHED',
          tag: '更新為 PUBLISHED',
          tagTone: 'ok',
          narTone: 'ok',
          desc: function (relayMode) {
            return relayMode === 'cdc'
              ? 'Outbox Relay 提交自身 CDC Offset 並同步將 DB A outbox_messages(msg-001) 的 status 更新為 PUBLISHED（代表已可靠投遞完成）。'
              : 'Outbox Relay 回頭執行短交易，將 DB A outbox_messages(msg-001) 的 status 由 PENDING 更新為 PUBLISHED。';
          },
          impact: '生產端狀態已正式結案，後續輪詢或重啟不會重複掃描該筆已完成紀錄。',
          log: 'Relay 更新 DB A outbox_messages(msg-001).status = PUBLISHED',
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
            entityPill: 'v1',
            entityVer: 'v1',
            entityTx: 'COMMITTED',
            outboxCard: 'is-ok',
            outboxPill: 'PUBLISHED',
            outboxId: 'msg-001',
            outboxStatus: 'PUBLISHED',
            outboxRelay: 'DONE',
            brokerCard: 'is-changed',
            brokerPill: 'ENQUEUED',
            brokerMsg: 'msg-001 (v1)',
            brokerState: 'IN_FLIGHT',
            brokerAck: 'PENDING'
          })
        },
        {
          title: 'Broker 將訊息派送給 Service B',
          tag: '等待消費確認',
          tagTone: 'accent',
          narTone: '',
          desc: 'Message Broker 將 msg-001 派送給消費端 Service B，但仍將其保留於未確認（Unacked）狀態，直到收到明確 ACK。',
          impact: '在 DB B 尚未安全提交之前絕不提前 ACK，防止消費端處理途中中斷造成漏處理。',
          log: 'Broker 將 msg-001 派送給 Service B（狀態為 Unacked）',
          activeNodes: ['broker', 'svcB'],
          edge: { from: 'broker', to: 'svcB', label: 'Deliver', tone: 'accent' },
          packet: { from: 'broker', to: 'svcB', label: 'msg-001', tone: 'accent' },
          verdict: { tone: '', text: '演練進行中' },
          state: makeState({
            entityCard: 'is-ok',
            entityPill: 'v1',
            entityVer: 'v1',
            entityTx: 'COMMITTED',
            outboxCard: 'is-ok',
            outboxPill: 'PUBLISHED',
            outboxId: 'msg-001',
            outboxStatus: 'PUBLISHED',
            outboxRelay: 'DONE',
            brokerCard: 'is-changed',
            brokerPill: 'IN_FLIGHT',
            brokerMsg: 'msg-001 (v1)',
            brokerState: 'UNACKED',
            brokerAck: 'WAITING'
          })
        },
        {
          title: 'TX B 原子搶佔 Inbox 唯一鍵並更新狀態',
          tag: 'Inbox 本地 ACID',
          tagTone: 'ok',
          narTone: 'ok',
          desc: 'Service B 開啟 DB B 本地交易 TX B：插入 inbox_messages(service-b.projector, msg-001) 成功（首次見到），隨即於同一交易內更新 consumer_state 至 v1（apply_count = 1）並 COMMIT。',
          impact: '「去重記錄」與「消費端狀態更新」共用同一 ACID 提交點，確保不可能只記了去重卻沒更新，或更新了卻沒記去重。',
          log: 'TX B COMMIT: inbox_messages 寫入 msg-001，consumer_state=v1 (apply_count=1)',
          activeNodes: ['svcB', 'dbB'],
          txB: true,
          edge: { from: 'svcB', to: 'dbB', label: 'TX B: inbox+state', tone: 'ok' },
          packet: { from: 'svcB', to: 'dbB', label: 'TX B', tone: 'ok' },
          verdict: { tone: '', text: '演練進行中' },
          state: makeState({
            entityCard: 'is-ok',
            entityPill: 'v1',
            entityVer: 'v1',
            entityTx: 'COMMITTED',
            outboxCard: 'is-ok',
            outboxPill: 'PUBLISHED',
            outboxId: 'msg-001',
            outboxStatus: 'PUBLISHED',
            outboxRelay: 'DONE',
            brokerCard: 'is-changed',
            brokerPill: 'UNACKED',
            brokerMsg: 'msg-001 (v1)',
            brokerState: 'UNACKED',
            brokerAck: 'WAITING',
            inboxCard: 'is-ok',
            inboxPill: 'COMMITTED',
            inboxSeen: 'YES (new)',
            consumerVer: 'v1',
            applyCount: '1'
          })
        },
        {
          title: '提交後回傳 ACK，達成 Effectively-Once',
          tag: '✅ 最終一致',
          tagTone: 'ok',
          narTone: 'ok',
          desc: '確認 TX B 落盤後，Service B 向 Message Broker 送出 ACK，Broker 將 msg-001 自佇列移除。',
          impact: '兩端資料庫皆為 v1 且副作用僅套用 1 次，系統達成最終一致。',
          log: 'FINAL: Service B 回傳 ACK；DB A = v1, outbox = PUBLISHED, DB B = v1, apply_count = 1',
          activeNodes: ['svcB', 'broker', 'dbA', 'dbB'],
          edge: { from: 'svcB', to: 'broker', label: 'ACK', tone: 'ok' },
          packet: { from: 'svcB', to: 'broker', label: 'ACK', tone: 'ok' },
          verdict: { tone: 'ok', text: '✅ 最終一致（apply_count = 1）' },
          state: makeState({
            entityCard: 'is-ok',
            entityPill: 'v1',
            entityVer: 'v1',
            entityTx: 'COMMITTED',
            outboxCard: 'is-ok',
            outboxPill: 'PUBLISHED',
            outboxId: 'msg-001',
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
            consumerVer: 'v1',
            applyCount: '1'
          })
        }
      ]
    },
    {
      id: 'fault-relay-before-mark',
      title: '故障注入 04：Relay 投遞後、標記進度前中斷',
      usesRelay: true,
      usesInbox: true,
      steps: [
        {
          title: '初始狀態（雙方資料庫尚未同步任何新事件）',
          tag: 'STEP 0 初始基準',
          tagTone: '',
          narTone: '',
          desc: '系統處於初始基準：DB A 的 entity_state(E-101) 為 v0，outbox_messages 為空，Message Broker 無待處理訊息，DB B 的 consumer_state 為 v0（apply_count = 0）。',
          impact: '將演練 Relay 發布後尚未更新 outbox_messages 進度即中斷時，重送封包如何被 Service B Inbox 攔截並直接 ACK。',
          log: 'INIT: DB A = v0, outbox = 空, Broker = EMPTY, DB B = v0, apply_count = 0',
          activeNodes: [],
          verdict: { tone: '', text: '初始狀態（準備演練）' },
          state: makeState()
        },
        {
          title: 'TX A 原子寫入 DB A 與 Outbox 表',
          tag: '本地 ACID',
          tagTone: 'accent',
          narTone: '',
          desc: 'Service A 在 TX A 內同步提交 entity_state(v1) 與 outbox_messages(msg-001, PENDING)。',
          impact: '事件已被安全持久化於 DB A。',
          log: 'TX A COMMIT: entity_state=v1, outbox_messages(msg-001, PENDING)',
          activeNodes: ['svcA', 'dbA'],
          txA: true,
          edge: { from: 'svcA', to: 'dbA', label: 'TX A Commit', tone: 'accent' },
          packet: { from: 'svcA', to: 'dbA', label: 'TX A', tone: 'accent' },
          verdict: { tone: '', text: '演練進行中' },
          state: makeState({
            entityCard: 'is-ok',
            entityPill: 'COMMITTED',
            entityVer: 'v1',
            entityTx: 'COMMITTED',
            outboxCard: 'is-changed',
            outboxPill: 'PENDING',
            outboxId: 'msg-001',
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
              ? 'Outbox Relay 透過 CDC 自 DB A WAL 讀取到已提交的 msg-001。'
              : 'Outbox Relay 輪詢領取 DB A 中 status = PENDING 的 msg-001。';
          },
          impact: '準備跨越邊界將事件發布至 Message Broker。',
          log: function (relayMode) {
            return relayMode === 'cdc'
              ? 'Relay [CDC] 擷取到 msg-001 (status = PENDING)'
              : 'Relay [Polling] 領取到 msg-001 (status = PENDING)';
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
          packet: { from: 'dbA', to: 'relay', label: 'msg-001', tone: 'accent' },
          verdict: { tone: '', text: '演練進行中' },
          state: makeState({
            entityCard: 'is-ok',
            entityPill: 'v1',
            entityVer: 'v1',
            entityTx: 'COMMITTED',
            outboxCard: 'is-changed',
            outboxPill: 'READING',
            outboxId: 'msg-001',
            outboxStatus: 'PENDING',
            outboxRelay: 'FETCHED'
          })
        },
        {
          title: 'Relay 首次投遞 msg-001 至 Broker',
          tag: '投遞封包 #1',
          tagTone: 'accent',
          narTone: '',
          desc: function (relayMode) {
            return relayMode === 'cdc'
              ? 'Outbox Relay 成功將 msg-001 (#1) 送進 Message Broker，正準備提交 CDC Offset 並標記 PUBLISHED。'
              : 'Outbox Relay 成功將 msg-001 (#1) 送進 Message Broker，正準備回頭更新 DB A 的 status = PUBLISHED。';
          },
          impact: 'msg-001 (#1) 已進入 Broker，但 outbox_messages 仍暫維持 PENDING。',
          log: 'Relay 已將 msg-001 (#1) 投遞至 Message Broker',
          activeNodes: ['relay', 'broker'],
          edge: { from: 'relay', to: 'broker', label: 'Publish #1', tone: 'accent' },
          packet: { from: 'relay', to: 'broker', label: 'msg-001 #1', tone: 'accent' },
          verdict: { tone: '', text: '演練進行中' },
          state: makeState({
            entityCard: 'is-ok',
            entityPill: 'v1',
            entityVer: 'v1',
            entityTx: 'COMMITTED',
            outboxCard: 'is-changed',
            outboxPill: 'PENDING',
            outboxId: 'msg-001',
            outboxStatus: 'PENDING',
            outboxRelay: 'PUBLISHING',
            brokerCard: 'is-changed',
            brokerPill: 'ENQUEUED',
            brokerMsg: 'msg-001 (#1)',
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
              ? '就在 Broker 收下封包後，Relay 在尚未提交 Offset 與標記 DB A PUBLISHED 前突然重啟中斷；下次啟動將從舊位移重讀。'
              : '就在 Broker 收下封包後，Relay 在尚未將 DB A outbox_messages 更新為 PUBLISHED 前突然中斷，紀錄仍停留在 PENDING。';
          },
          impact: 'Relay 與 Broker 之間也是跨系統邊界，此處中斷必將引發後續重送。',
          log: 'FAULT: Relay 於回寫 DB A 進度前中斷；outbox_messages 仍為 PENDING',
          activeNodes: ['relay', 'broker'],
          faultNode: 'relay',
          faultEdge: { from: 'relay', to: 'dbA', label: '⚡ 更新進度中斷', tone: 'warn' },
          verdict: { tone: 'warn', text: '⚡ Relay 重啟中（待重送）' },
          state: makeState({
            entityCard: 'is-ok',
            entityPill: 'v1',
            entityVer: 'v1',
            entityTx: 'COMMITTED',
            outboxCard: 'is-warn',
            outboxPill: 'STILL PENDING',
            outboxId: 'msg-001',
            outboxStatus: 'PENDING',
            outboxRelay: 'CRASHED',
            brokerCard: 'is-changed',
            brokerPill: 'ENQUEUED',
            brokerMsg: 'msg-001 (#1)',
            brokerState: 'IN_FLIGHT',
            brokerAck: 'PENDING'
          })
        },
        {
          title: '同時 Broker 將 msg-001 (#1) 派送給 Service B',
          tag: '首次派送',
          tagTone: 'accent',
          narTone: '',
          desc: '在此期間，Message Broker 正常將首次收到的 msg-001 (#1) 派送給 Service B。',
          impact: 'Service B 即將進行首次消費與去重寫入。',
          log: 'Broker 將 msg-001 (#1) 派送給 Service B',
          activeNodes: ['broker', 'svcB'],
          edge: { from: 'broker', to: 'svcB', label: 'Deliver #1', tone: 'accent' },
          packet: { from: 'broker', to: 'svcB', label: 'msg-001 #1', tone: 'accent' },
          verdict: { tone: 'warn', text: '⚡ 消費端收到 #1，Relay 重啟中' },
          state: makeState({
            entityCard: 'is-ok',
            entityPill: 'v1',
            entityVer: 'v1',
            entityTx: 'COMMITTED',
            outboxCard: 'is-warn',
            outboxPill: 'STILL PENDING',
            outboxId: 'msg-001',
            outboxStatus: 'PENDING',
            outboxRelay: 'RECOVERING',
            brokerCard: 'is-changed',
            brokerPill: 'UNACKED #1',
            brokerMsg: 'msg-001 (#1)',
            brokerState: 'UNACKED',
            brokerAck: 'WAITING'
          })
        },
        {
          title: 'Service B 首次提交 TX B（寫入 Inbox 與 State）',
          tag: '首次處理落盤',
          tagTone: 'ok',
          narTone: 'ok',
          desc: 'Service B 在 TX B 內原子寫入 inbox_messages(msg-001) 與 consumer_state(v1, apply_count = 1) 並完成 COMMIT。',
          impact: 'DB B 已經永久持有 v1 與 msg-001 的去重指紋。',
          log: 'TX B COMMIT: inbox_messages 記錄 msg-001, consumer_ver = v1, apply_count = 1',
          activeNodes: ['svcB', 'dbB'],
          txB: true,
          edge: { from: 'svcB', to: 'dbB', label: 'TX B: apply #1', tone: 'ok' },
          packet: { from: 'svcB', to: 'dbB', label: 'apply #1', tone: 'ok' },
          verdict: { tone: 'warn', text: '⚡ 消費端已完成 #1，待 Relay 恢復' },
          state: makeState({
            entityCard: 'is-ok',
            entityPill: 'v1',
            entityVer: 'v1',
            entityTx: 'COMMITTED',
            outboxCard: 'is-warn',
            outboxPill: 'STILL PENDING',
            outboxId: 'msg-001',
            outboxStatus: 'PENDING',
            outboxRelay: 'RECOVERING',
            brokerCard: 'is-changed',
            brokerPill: 'UNACKED #1',
            brokerMsg: 'msg-001 (#1)',
            brokerState: 'UNACKED',
            brokerAck: 'WAITING',
            inboxCard: 'is-ok',
            inboxPill: 'APPLIED',
            inboxSeen: 'YES (msg-001)',
            consumerVer: 'v1',
            applyCount: '1'
          })
        },
        {
          title: 'Service B 送出首次 ACK 清空 Broker',
          tag: '首次 ACK 完成',
          tagTone: 'ok',
          narTone: '',
          desc: 'Service B 對 Broker 送出 ACK (#1)，Broker 清除初次投遞的 msg-001；但 DB A 的 outbox_messages 依然是 PENDING。',
          impact: '一旦恢復後的 Relay 再次掃描 DB A，將會重新觸發第二次發送。',
          log: 'Service B 送出 ACK (#1)；Broker 清空佇列，但 outbox_messages 仍為 PENDING',
          activeNodes: ['svcB', 'broker'],
          edge: { from: 'svcB', to: 'broker', label: 'ACK #1', tone: 'ok' },
          packet: { from: 'svcB', to: 'broker', label: 'ACK #1', tone: 'ok' },
          verdict: { tone: 'warn', text: '⚡ #1 已 ACK，待 Relay 重送' },
          state: makeState({
            entityCard: 'is-ok',
            entityPill: 'v1',
            entityVer: 'v1',
            entityTx: 'COMMITTED',
            outboxCard: 'is-warn',
            outboxPill: 'STILL PENDING',
            outboxId: 'msg-001',
            outboxStatus: 'PENDING',
            outboxRelay: 'RECOVERING',
            brokerCard: 'is-ok',
            brokerPill: 'ACKED #1',
            brokerMsg: '—',
            brokerState: 'CLEARED',
            brokerAck: 'ACKED',
            inboxCard: 'is-ok',
            inboxPill: 'RECORDED',
            inboxSeen: 'YES (msg-001)',
            consumerVer: 'v1',
            applyCount: '1'
          })
        },
        {
          title: 'Relay 恢復重讀尚未標記的 PENDING 紀錄',
          tag: '恢復重讀',
          tagTone: 'warn',
          narTone: 'warn',
          desc: function (relayMode) {
            return relayMode === 'cdc'
              ? 'Outbox Relay 恢復後從未提交的舊 Offset 重放 WAL，再度擷取到 msg-001。'
              : 'Outbox Relay 恢復後輪詢 DB A，看見 msg-001 仍處於 PENDING，再度領取該筆紀錄。';
          },
          impact: 'At-Least-Once 重試機制啟動，準備重新投遞 msg-001。',
          log: function (relayMode) {
            return relayMode === 'cdc'
              ? 'Relay [CDC] 重放未提交 WAL，再度讀出 msg-001'
              : 'Relay [Polling] 重讀 PENDING 紀錄 msg-001';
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
          packet: { from: 'dbA', to: 'relay', label: 'msg-001', tone: 'warn' },
          verdict: { tone: 'warn', text: '⚡ Relay 重讀待重送事件' },
          state: makeState({
            entityCard: 'is-ok',
            entityPill: 'v1',
            entityVer: 'v1',
            entityTx: 'COMMITTED',
            outboxCard: 'is-warn',
            outboxPill: 'RE-READING',
            outboxId: 'msg-001',
            outboxStatus: 'PENDING',
            outboxRelay: 'RETRYING',
            brokerCard: '',
            brokerPill: 'EMPTY',
            brokerMsg: '—',
            brokerState: 'IDLE',
            brokerAck: 'ACKED',
            inboxCard: 'is-ok',
            inboxPill: 'RECORDED',
            inboxSeen: 'YES (msg-001)',
            consumerVer: 'v1',
            applyCount: '1'
          })
        },
        {
          title: 'Relay 重送同一筆 msg-001 (#2) 至 Broker',
          tag: 'At-Least-Once 重送',
          tagTone: 'warn',
          narTone: 'warn',
          desc: 'Relay 再次將相同的 msg-001 (#2) 發布到 Message Broker 並獲得接收確認，準備回寫 DB A 更新狀態。',
          impact: '重複封包已進入 Broker，Relay 接著必須完成先前中斷的進度標記。',
          log: 'Relay 重送 msg-001 (#2) 至 Message Broker',
          activeNodes: ['relay', 'broker'],
          edge: { from: 'relay', to: 'broker', label: 'Retry #2', tone: 'warn' },
          packet: { from: 'relay', to: 'broker', label: 'msg-001 #2', tone: 'warn' },
          verdict: { tone: 'warn', text: '⚡ 重複封包進入 Broker' },
          state: makeState({
            entityCard: 'is-ok',
            entityPill: 'v1',
            entityVer: 'v1',
            entityTx: 'COMMITTED',
            outboxCard: 'is-warn',
            outboxPill: 'PENDING',
            outboxId: 'msg-001',
            outboxStatus: 'PENDING',
            outboxRelay: 'PUBLISHING',
            brokerCard: 'is-warn',
            brokerPill: 'REDELIVERED',
            brokerMsg: 'msg-001 (#2)',
            brokerState: 'DUPLICATE_IN_QUEUE',
            brokerAck: 'PENDING',
            inboxCard: 'is-ok',
            inboxPill: 'RECORDED',
            inboxSeen: 'YES (msg-001)',
            consumerVer: 'v1',
            applyCount: '1'
          })
        },
        {
          title: 'Relay 更新 DB A：outbox_messages → PUBLISHED',
          tag: '更新為 PUBLISHED',
          tagTone: 'ok',
          narTone: 'ok',
          desc: function (relayMode) {
            return relayMode === 'cdc'
              ? '這次 Outbox Relay 順利提交 CDC Offset，並將 DB A outbox_messages.status 更新為 PUBLISHED。'
              : '這次 Outbox Relay 順利回寫 DB A，將 outbox_messages.status 由 PENDING 更新為 PUBLISHED。';
          },
          impact: '生產端終於完成標記，msg-001 不會再被後續輪詢撈出。',
          log: 'Relay 更新 DB A outbox_messages(msg-001).status = PUBLISHED',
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
            entityPill: 'v1',
            entityVer: 'v1',
            entityTx: 'COMMITTED',
            outboxCard: 'is-ok',
            outboxPill: 'PUBLISHED',
            outboxId: 'msg-001',
            outboxStatus: 'PUBLISHED',
            outboxRelay: 'DONE',
            brokerCard: 'is-warn',
            brokerPill: 'REDELIVERED',
            brokerMsg: 'msg-001 (#2)',
            brokerState: 'DUPLICATE_IN_QUEUE',
            brokerAck: 'PENDING',
            inboxCard: 'is-ok',
            inboxPill: 'RECORDED',
            inboxSeen: 'YES (msg-001)',
            consumerVer: 'v1',
            applyCount: '1'
          })
        },
        {
          title: 'Broker 將重複封包 msg-001 (#2) 送達 Service B',
          tag: '重複投遞',
          tagTone: 'warn',
          narTone: 'warn',
          desc: 'Message Broker 依職責將 msg-001 (#2) 送往 Service B，完全依賴消費端識別此為重複事件。',
          impact: '若沒有 Inbox 保護，此刻便會引發重複處理。',
          log: 'Broker 將重複封包 msg-001 (#2) 派送給 Service B',
          activeNodes: ['broker', 'svcB'],
          edge: { from: 'broker', to: 'svcB', label: 'Deliver #2', tone: 'warn' },
          packet: { from: 'broker', to: 'svcB', label: 'dup #2', tone: 'warn' },
          verdict: { tone: 'warn', text: '⚡ 重複封包抵達 Service B' },
          state: makeState({
            entityCard: 'is-ok',
            entityPill: 'v1',
            entityVer: 'v1',
            entityTx: 'COMMITTED',
            outboxCard: 'is-ok',
            outboxPill: 'PUBLISHED',
            outboxId: 'msg-001',
            outboxStatus: 'PUBLISHED',
            outboxRelay: 'DONE',
            brokerCard: 'is-warn',
            brokerPill: 'UNACKED #2',
            brokerMsg: 'msg-001 (#2)',
            brokerState: 'UNACKED',
            brokerAck: 'WAITING',
            inboxCard: 'is-ok',
            inboxPill: 'RECORDED',
            inboxSeen: 'YES (msg-001)',
            consumerVer: 'v1',
            applyCount: '1'
          })
        },
        {
          title: 'Service B 透過 Inbox 去重並略過狀態寫入',
          tag: '🛡️ Inbox 去重',
          tagTone: 'ok',
          narTone: 'ok',
          desc: 'Service B 開啟 TX B 執行 INSERT INTO inbox_messages ON CONFLICT DO NOTHING：命中唯一鍵衝突，代表 msg-001 已處理過！因此直接略過 consumer_state 更新（apply_count 維持 1），準備直接回傳 ACK。',
          impact: '已安全識別重複事件並略過業務副作用，只需直接回傳 ACK 結束這次重送。',
          log: 'Service B 命中 inbox_messages(msg-001) 去重攔截，略過狀態更新 (apply_count=1)，準備直接回 ACK',
          activeNodes: ['svcB', 'dbB'],
          txB: true,
          edge: { from: 'svcB', to: 'dbB', label: 'Inbox 去重：略過', tone: 'ok' },
          packet: { from: 'svcB', to: 'dbB', label: 'DEDUP', tone: 'ok' },
          verdict: { tone: 'ok', text: '🛡️ 已去重略過，準備直接 ACK' },
          state: makeState({
            entityCard: 'is-ok',
            entityPill: 'v1',
            entityVer: 'v1',
            entityTx: 'COMMITTED',
            outboxCard: 'is-ok',
            outboxPill: 'PUBLISHED',
            outboxId: 'msg-001',
            outboxStatus: 'PUBLISHED',
            outboxRelay: 'DONE',
            brokerCard: 'is-warn',
            brokerPill: 'UNACKED #2',
            brokerMsg: 'msg-001 (#2)',
            brokerState: 'UNACKED',
            brokerAck: 'WAITING',
            inboxCard: 'is-ok',
            inboxPill: 'DEDUP HIT',
            inboxSeen: 'YES (blocked #2)',
            consumerVer: 'v1',
            applyCount: '1'
          })
        },
        {
          title: '去重完成，Service B 直接回傳 ACK 清理佇列',
          tag: '✅ 去重直接 ACK',
          tagTone: 'ok',
          narTone: 'ok',
          desc: '因為已完成去重且略過處理，Service B 直接向 Message Broker 送出 ACK，讓 Broker 清除重複的 msg-001 (#2)。',
          impact: '驗證完成：即便生產端發生重啟重送，DB A = v1、outbox = PUBLISHED、DB B = v1 且 apply_count = 1。',
          log: 'FINAL: Service B 去重後直接回傳 ACK；DB A = v1, DB B = v1, apply_count = 1',
          activeNodes: ['svcB', 'broker', 'dbA', 'dbB'],
          edge: { from: 'svcB', to: 'broker', label: '去重直接 ACK', tone: 'ok' },
          packet: { from: 'svcB', to: 'broker', label: 'ACK', tone: 'ok' },
          verdict: { tone: 'ok', text: '✅ 去重直接 ACK・最終一致（apply_count = 1）' },
          state: makeState({
            entityCard: 'is-ok',
            entityPill: 'v1',
            entityVer: 'v1',
            entityTx: 'COMMITTED',
            outboxCard: 'is-ok',
            outboxPill: 'PUBLISHED',
            outboxId: 'msg-001',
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
            consumerVer: 'v1',
            applyCount: '1'
          })
        }
      ]
    },
    {
      id: 'fault-consumer-before-ack',
      title: '故障注入 05：Service B 提交後、ACK 前中斷',
      usesRelay: true,
      usesInbox: true,
      steps: [
        {
          title: '初始狀態（雙方資料庫尚未同步任何新事件）',
          tag: 'STEP 0 初始基準',
          tagTone: '',
          narTone: '',
          desc: '系統處於初始基準：DB A 的 entity_state(E-101) 為 v0，outbox_messages 為空，Message Broker 無待處理訊息，DB B 的 consumer_state 為 v0（apply_count = 0）。',
          impact: '將演練 Service B 提交本地交易後、送出 ACK 前中斷時，Inbox 如何攔截重送並直接 ACK。',
          log: 'INIT: DB A = v0, outbox = 空, Broker = EMPTY, DB B = v0, apply_count = 0',
          activeNodes: [],
          verdict: { tone: '', text: '初始狀態（準備演練）' },
          state: makeState()
        },
        {
          title: 'TX A 原子寫入 DB A 與 Outbox 表',
          tag: '本地 ACID',
          tagTone: 'accent',
          narTone: '',
          desc: 'Service A 於 TX A 同步提交 entity_state(v1) 與 outbox_messages(msg-001, PENDING)。',
          impact: '生產端狀態與待發紀錄安全一致。',
          log: 'TX A COMMIT: entity_state=v1, outbox_messages(msg-001, PENDING)',
          activeNodes: ['svcA', 'dbA'],
          txA: true,
          edge: { from: 'svcA', to: 'dbA', label: 'TX A Commit', tone: 'accent' },
          packet: { from: 'svcA', to: 'dbA', label: 'TX A', tone: 'accent' },
          verdict: { tone: '', text: '演練進行中' },
          state: makeState({
            entityCard: 'is-ok',
            entityPill: 'COMMITTED',
            entityVer: 'v1',
            entityTx: 'COMMITTED',
            outboxCard: 'is-changed',
            outboxPill: 'PENDING',
            outboxId: 'msg-001',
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
              ? 'Outbox Relay 透過 CDC 自 DB A WAL 讀取到 msg-001。'
              : 'Outbox Relay 輪詢領取 DB A 中 status = PENDING 的 msg-001。';
          },
          impact: '準備跨越邊界投遞至 Message Broker。',
          log: function (relayMode) {
            return relayMode === 'cdc'
              ? 'Relay [CDC] 擷取到 msg-001 (status = PENDING)'
              : 'Relay [Polling] 領取到 msg-001 (status = PENDING)';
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
          packet: { from: 'dbA', to: 'relay', label: 'msg-001', tone: 'accent' },
          verdict: { tone: '', text: '演練進行中' },
          state: makeState({
            entityCard: 'is-ok',
            entityPill: 'v1',
            entityVer: 'v1',
            entityTx: 'COMMITTED',
            outboxCard: 'is-changed',
            outboxPill: 'READING',
            outboxId: 'msg-001',
            outboxStatus: 'PENDING',
            outboxRelay: 'FETCHED'
          })
        },
        {
          title: 'Relay 將 msg-001 投遞至 Message Broker',
          tag: '投遞至 Broker',
          tagTone: 'accent',
          narTone: '',
          desc: 'Outbox Relay 將 msg-001 送進 Message Broker 並收到 Broker 落盤確認，準備回頭更新 DB A 的 outbox_messages。',
          impact: '此刻 msg-001 已存在於 Broker，outbox_messages 尚未標記完成。',
          log: 'Relay 已將 msg-001 投遞至 Broker（outbox_messages 仍待更新）',
          activeNodes: ['relay', 'broker'],
          edge: { from: 'relay', to: 'broker', label: 'Publish', tone: 'accent' },
          packet: { from: 'relay', to: 'broker', label: 'msg-001', tone: 'accent' },
          verdict: { tone: '', text: '演練進行中' },
          state: makeState({
            entityCard: 'is-ok',
            entityPill: 'v1',
            entityVer: 'v1',
            entityTx: 'COMMITTED',
            outboxCard: 'is-changed',
            outboxPill: 'PENDING',
            outboxId: 'msg-001',
            outboxStatus: 'PENDING',
            outboxRelay: 'PUBLISHING',
            brokerCard: 'is-changed',
            brokerPill: 'ENQUEUED',
            brokerMsg: 'msg-001 (v1)',
            brokerState: 'IN_FLIGHT',
            brokerAck: 'PENDING'
          })
        },
        {
          title: 'Relay 更新 DB A：outbox_messages → PUBLISHED',
          tag: '更新為 PUBLISHED',
          tagTone: 'ok',
          narTone: 'ok',
          desc: function (relayMode) {
            return relayMode === 'cdc'
              ? 'Outbox Relay 提交 CDC Offset 並同步將 DB A 的 outbox_messages.status 更新為 PUBLISHED。'
              : 'Outbox Relay 執行短交易將 DB A 的 outbox_messages.status 由 PENDING 更新為 PUBLISHED。';
          },
          impact: '生產端生命週期完成，後續不會再重複掃描此筆紀錄。',
          log: 'Relay 更新 DB A outbox_messages(msg-001).status = PUBLISHED',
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
            entityPill: 'v1',
            entityVer: 'v1',
            entityTx: 'COMMITTED',
            outboxCard: 'is-ok',
            outboxPill: 'PUBLISHED',
            outboxId: 'msg-001',
            outboxStatus: 'PUBLISHED',
            outboxRelay: 'DONE',
            brokerCard: 'is-changed',
            brokerPill: 'ENQUEUED',
            brokerMsg: 'msg-001 (v1)',
            brokerState: 'IN_FLIGHT',
            brokerAck: 'PENDING'
          })
        },
        {
          title: 'Broker 將 msg-001 派送給 Service B',
          tag: '待確認派送',
          tagTone: 'accent',
          narTone: '',
          desc: 'Broker 將 msg-001 派送給 Service B，等待消費端完成處理後回傳 ACK。',
          impact: 'Broker 仍保留訊息副本直到收到確認。',
          log: 'Broker 派送 msg-001 至 Service B',
          activeNodes: ['broker', 'svcB'],
          edge: { from: 'broker', to: 'svcB', label: 'Deliver', tone: 'accent' },
          packet: { from: 'broker', to: 'svcB', label: 'msg-001', tone: 'accent' },
          verdict: { tone: '', text: '演練進行中' },
          state: makeState({
            entityCard: 'is-ok',
            entityPill: 'v1',
            entityVer: 'v1',
            entityTx: 'COMMITTED',
            outboxCard: 'is-ok',
            outboxPill: 'PUBLISHED',
            outboxId: 'msg-001',
            outboxStatus: 'PUBLISHED',
            outboxRelay: 'DONE',
            brokerCard: 'is-changed',
            brokerPill: 'UNACKED',
            brokerMsg: 'msg-001 (v1)',
            brokerState: 'UNACKED',
            brokerAck: 'WAITING'
          })
        },
        {
          title: 'Service B 提交 TX B（寫入 Inbox 與 State）',
          tag: 'DB B 已提交',
          tagTone: 'ok',
          narTone: 'ok',
          desc: 'Service B 開啟 TX B：插入 inbox_messages(msg-001) 並更新 consumer_state(v1, apply_count = 1) 後成功 COMMIT。',
          impact: '變更與去重紀錄皆已永久落盤於 DB B，正準備執行最後一步 ACK。',
          log: 'TX B COMMIT 成功: inbox_messages 記錄 msg-001, consumer_ver = v1, apply_count = 1',
          activeNodes: ['svcB', 'dbB'],
          txB: true,
          edge: { from: 'svcB', to: 'dbB', label: 'TX B Commit', tone: 'ok' },
          packet: { from: 'svcB', to: 'dbB', label: 'TX B', tone: 'ok' },
          verdict: { tone: '', text: '演練進行中' },
          state: makeState({
            entityCard: 'is-ok',
            entityPill: 'v1',
            entityVer: 'v1',
            entityTx: 'COMMITTED',
            outboxCard: 'is-ok',
            outboxPill: 'PUBLISHED',
            outboxId: 'msg-001',
            outboxStatus: 'PUBLISHED',
            outboxRelay: 'DONE',
            brokerCard: 'is-changed',
            brokerPill: 'UNACKED',
            brokerMsg: 'msg-001 (v1)',
            brokerState: 'UNACKED',
            brokerAck: 'WAITING',
            inboxCard: 'is-ok',
            inboxPill: 'COMMITTED',
            inboxSeen: 'YES (new)',
            consumerVer: 'v1',
            applyCount: '1'
          })
        },
        {
          title: '故障注入：送出 ACK 前連線中斷',
          tag: '⚡ ACK 前中斷',
          tagTone: 'warn',
          narTone: 'warn',
          desc: '就在 DB B 已提交、Service B 正要送出 ACK 的瞬間，網路斷線或實例重啟，Broker 遲遲沒收到 ACK。',
          impact: '消費端自己的雙寫視窗發生故障，Broker 只能認定投遞可能失敗並準備重送。',
          log: 'FAULT: Service B 於回傳 ACK 前中斷，Broker 將在超時後重送 msg-001',
          activeNodes: ['svcB', 'dbB', 'broker'],
          faultNode: 'svcB',
          faultEdge: { from: 'svcB', to: 'broker', label: '⚡ ACK 前中斷', tone: 'warn' },
          verdict: { tone: 'warn', text: '⚡ 未收到 ACK，等待重送' },
          state: makeState({
            entityCard: 'is-ok',
            entityPill: 'v1',
            entityVer: 'v1',
            entityTx: 'COMMITTED',
            outboxCard: 'is-ok',
            outboxPill: 'PUBLISHED',
            outboxId: 'msg-001',
            outboxStatus: 'PUBLISHED',
            outboxRelay: 'DONE',
            brokerCard: 'is-warn',
            brokerPill: 'ACK TIMEOUT',
            brokerMsg: 'msg-001 (v1)',
            brokerState: 'REDELIVERY_QUEUED',
            brokerAck: 'LOST',
            inboxCard: 'is-ok',
            inboxPill: 'COMMITTED',
            inboxSeen: 'YES (msg-001)',
            consumerVer: 'v1',
            applyCount: '1'
          })
        },
        {
          title: 'Broker 超時重送 msg-001 (#2) 給 Service B',
          tag: '超時重送',
          tagTone: 'warn',
          narTone: 'warn',
          desc: 'Broker 超過 ACK 時限後，重新將 msg-001 (#2) 投遞給恢復後的 Service B。',
          impact: '重複訊息再次進入消費流程，即將觸發 DB B 的 Inbox 去重防護。',
          log: 'Broker 超時重送 msg-001 (#2) 至 Service B',
          activeNodes: ['broker', 'svcB'],
          edge: { from: 'broker', to: 'svcB', label: 'Retry #2', tone: 'warn' },
          packet: { from: 'broker', to: 'svcB', label: 'dup #2', tone: 'warn' },
          verdict: { tone: 'warn', text: '⚡ 重送封包抵達 Service B' },
          state: makeState({
            entityCard: 'is-ok',
            entityPill: 'v1',
            entityVer: 'v1',
            entityTx: 'COMMITTED',
            outboxCard: 'is-ok',
            outboxPill: 'PUBLISHED',
            outboxId: 'msg-001',
            outboxStatus: 'PUBLISHED',
            outboxRelay: 'DONE',
            brokerCard: 'is-warn',
            brokerPill: 'REDELIVERED',
            brokerMsg: 'msg-001 (#2)',
            brokerState: 'UNACKED',
            brokerAck: 'WAITING',
            inboxCard: 'is-ok',
            inboxPill: 'RECORDED',
            inboxSeen: 'YES (msg-001)',
            consumerVer: 'v1',
            applyCount: '1'
          })
        },
        {
          title: 'Service B 透過 Inbox 去重並略過狀態寫入',
          tag: '🛡️ Inbox 去重',
          tagTone: 'ok',
          narTone: 'ok',
          desc: 'Service B 開啟 TX B 嘗試寫入 inbox_messages(msg-001)，立即命中唯一鍵衝突！確認 msg-001 已於先前回合處理過，因此完全略過 consumer_state 更新（apply_count 維持 1），準備直接回傳 ACK。',
          impact: '已成功完成去重驗證，不需重做狀態變更即可直接通知 Broker 結束投遞。',
          log: 'Service B 命中 inbox_messages(msg-001) 去重攔截，略過狀態寫入 (apply_count=1)，準備直接回 ACK',
          activeNodes: ['svcB', 'dbB'],
          txB: true,
          edge: { from: 'svcB', to: 'dbB', label: 'Inbox 去重：略過', tone: 'ok' },
          packet: { from: 'svcB', to: 'dbB', label: 'DEDUP', tone: 'ok' },
          verdict: { tone: 'ok', text: '🛡️ 已去重略過，準備直接 ACK' },
          state: makeState({
            entityCard: 'is-ok',
            entityPill: 'v1',
            entityVer: 'v1',
            entityTx: 'COMMITTED',
            outboxCard: 'is-ok',
            outboxPill: 'PUBLISHED',
            outboxId: 'msg-001',
            outboxStatus: 'PUBLISHED',
            outboxRelay: 'DONE',
            brokerCard: 'is-warn',
            brokerPill: 'REDELIVERED',
            brokerMsg: 'msg-001 (#2)',
            brokerState: 'UNACKED',
            brokerAck: 'WAITING',
            inboxCard: 'is-ok',
            inboxPill: 'DEDUP HIT',
            inboxSeen: 'YES (blocked #2)',
            consumerVer: 'v1',
            applyCount: '1'
          })
        },
        {
          title: '去重完成，Service B 直接回傳 ACK 清理佇列',
          tag: '✅ 去重直接 ACK',
          tagTone: 'ok',
          narTone: 'ok',
          desc: '因為 Inbox 已確認是重複訊息並略過處理，Service B 直接向 Message Broker 回傳 ACK，正式將 msg-001 自佇列移除。',
          impact: '驗證完成：消費端雙寫破口已由 Inbox 完整修復，apply_count 嚴格等於 1，且不再重送。',
          log: 'FINAL: Service B 去重後直接回傳 ACK；DB A = v1, DB B = v1, apply_count = 1',
          activeNodes: ['svcB', 'broker', 'dbA', 'dbB'],
          edge: { from: 'svcB', to: 'broker', label: '去重直接 ACK', tone: 'ok' },
          packet: { from: 'svcB', to: 'broker', label: 'ACK', tone: 'ok' },
          verdict: { tone: 'ok', text: '✅ 去重直接 ACK・最終一致（apply_count = 1）' },
          state: makeState({
            entityCard: 'is-ok',
            entityPill: 'v1',
            entityVer: 'v1',
            entityTx: 'COMMITTED',
            outboxCard: 'is-ok',
            outboxPill: 'PUBLISHED',
            outboxId: 'msg-001',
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
            consumerVer: 'v1',
            applyCount: '1'
          })
        }
      ]
    },
    {
      id: 'outbox-without-inbox',
      title: '反例 06：僅有 Outbox、缺少 Inbox 去重',
      usesRelay: true,
      usesInbox: false,
      steps: [
        {
          title: '初始狀態（消費端未啟用 Inbox 去重）',
          tag: 'STEP 0 初始基準',
          tagTone: '',
          narTone: '',
          desc: '系統處於初始基準：DB A 與 DB B 皆為 v0（apply_count = 0），outbox_messages 為空；注意此情境刻意關閉 DB B 的 inbox_messages 去重防線。',
          impact: '將演示為何「只有 Outbox 不夠」，一旦重送仍會造成重複套用。',
          log: 'INIT: DB A = v0, outbox = 空, Broker = EMPTY, DB B = v0 (Inbox DISABLED), apply_count = 0',
          activeNodes: [],
          verdict: { tone: '', text: '初始狀態（準備演練）' },
          state: makeState({
            inboxSeen: 'DISABLED'
          })
        },
        {
          title: 'TX A 原子寫入 DB A 與 Outbox 表',
          tag: '本地 ACID',
          tagTone: 'accent',
          narTone: '',
          desc: 'Service A 正確套用了 Transactional Outbox，原子寫入 entity_state(v1) 與 outbox_messages(msg-001, PENDING)。',
          impact: '生產端不會遺失事件，但消費端 DB B 此情境未建立 inbox_messages 去重防線。',
          log: 'TX A COMMIT: entity_state=v1, outbox_messages(msg-001, PENDING)',
          activeNodes: ['svcA', 'dbA'],
          txA: true,
          edge: { from: 'svcA', to: 'dbA', label: 'TX A Commit', tone: 'accent' },
          packet: { from: 'svcA', to: 'dbA', label: 'TX A', tone: 'accent' },
          verdict: { tone: '', text: '演練進行中' },
          state: makeState({
            entityCard: 'is-ok',
            entityPill: 'COMMITTED',
            entityVer: 'v1',
            entityTx: 'COMMITTED',
            outboxCard: 'is-changed',
            outboxPill: 'PENDING',
            outboxId: 'msg-001',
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
              ? 'Outbox Relay 透過 CDC 自 DB A WAL 讀取到 msg-001。'
              : 'Outbox Relay 輪詢領取 DB A 中 status = PENDING 的 msg-001。';
          },
          impact: '準備發布至 Message Broker。',
          log: function (relayMode) {
            return relayMode === 'cdc'
              ? 'Relay [CDC] 擷取到 msg-001 (status = PENDING)'
              : 'Relay [Polling] 領取到 msg-001 (status = PENDING)';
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
          packet: { from: 'dbA', to: 'relay', label: 'msg-001', tone: 'accent' },
          verdict: { tone: '', text: '演練進行中' },
          state: makeState({
            entityCard: 'is-ok',
            entityPill: 'v1',
            entityVer: 'v1',
            entityTx: 'COMMITTED',
            outboxCard: 'is-changed',
            outboxPill: 'READING',
            outboxId: 'msg-001',
            outboxStatus: 'PENDING',
            outboxRelay: 'FETCHED',
            inboxSeen: 'DISABLED'
          })
        },
        {
          title: 'Relay 投遞 msg-001 至 Broker',
          tag: 'At-Least-Once',
          tagTone: 'accent',
          narTone: '',
          desc: 'Outbox Relay 將 msg-001 投遞至 Message Broker 並取得確認，準備更新 outbox_messages。',
          impact: '生產端保證至少送達一次，目前 outbox_messages 仍為 PENDING。',
          log: 'Relay 已投遞 msg-001 至 Broker（準備更新 outbox_messages）',
          activeNodes: ['relay', 'broker'],
          edge: { from: 'relay', to: 'broker', label: 'Publish', tone: 'accent' },
          packet: { from: 'relay', to: 'broker', label: 'msg-001', tone: 'accent' },
          verdict: { tone: '', text: '演練進行中' },
          state: makeState({
            entityCard: 'is-ok',
            entityPill: 'v1',
            entityVer: 'v1',
            entityTx: 'COMMITTED',
            outboxCard: 'is-changed',
            outboxPill: 'PENDING',
            outboxId: 'msg-001',
            outboxStatus: 'PENDING',
            outboxRelay: 'PUBLISHING',
            brokerCard: 'is-changed',
            brokerPill: 'ENQUEUED',
            brokerMsg: 'msg-001 (v1)',
            brokerState: 'IN_FLIGHT',
            brokerAck: 'PENDING',
            inboxSeen: 'DISABLED'
          })
        },
        {
          title: 'Relay 更新 DB A：outbox_messages → PUBLISHED',
          tag: '更新為 PUBLISHED',
          tagTone: 'ok',
          narTone: 'ok',
          desc: function (relayMode) {
            return relayMode === 'cdc'
              ? 'Outbox Relay 提交 CDC Offset 並同步將 DB A 的 outbox_messages.status 更新為 PUBLISHED。'
              : 'Outbox Relay 回寫 DB A，將 outbox_messages.status 由 PENDING 更新為 PUBLISHED。';
          },
          impact: '生產端已完成可靠發送與標記。',
          log: 'Relay 更新 DB A outbox_messages(msg-001).status = PUBLISHED',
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
            entityPill: 'v1',
            entityVer: 'v1',
            entityTx: 'COMMITTED',
            outboxCard: 'is-ok',
            outboxPill: 'PUBLISHED',
            outboxId: 'msg-001',
            outboxStatus: 'PUBLISHED',
            outboxRelay: 'DONE',
            brokerCard: 'is-changed',
            brokerPill: 'ENQUEUED',
            brokerMsg: 'msg-001 (v1)',
            brokerState: 'IN_FLIGHT',
            brokerAck: 'PENDING',
            inboxSeen: 'DISABLED'
          })
        },
        {
          title: 'Broker 派送 msg-001（無 Inbox 保護）',
          tag: '首次派送',
          tagTone: 'accent',
          narTone: '',
          desc: 'Message Broker 將 msg-001 送至未實作去重邏輯的 Service B。',
          impact: '一旦任何環節觸發重送，Service B 將無法分辨封包是否曾經處理過。',
          log: 'Broker 派送 msg-001 至無 Inbox 防線的 Service B',
          activeNodes: ['broker', 'svcB'],
          edge: { from: 'broker', to: 'svcB', label: 'Deliver', tone: 'accent' },
          packet: { from: 'broker', to: 'svcB', label: 'msg-001', tone: 'accent' },
          verdict: { tone: '', text: '演練進行中' },
          state: makeState({
            entityCard: 'is-ok',
            entityPill: 'v1',
            entityVer: 'v1',
            entityTx: 'COMMITTED',
            outboxCard: 'is-ok',
            outboxPill: 'PUBLISHED',
            outboxId: 'msg-001',
            outboxStatus: 'PUBLISHED',
            outboxRelay: 'DONE',
            brokerCard: 'is-changed',
            brokerPill: 'UNACKED',
            brokerMsg: 'msg-001 (v1)',
            brokerState: 'UNACKED',
            brokerAck: 'WAITING',
            inboxSeen: 'DISABLED'
          })
        },
        {
          title: 'Service B 首次更新 DB B 並 COMMIT',
          tag: '首次套用',
          tagTone: 'ok',
          narTone: '',
          desc: 'Service B 更新 consumer_state 至 v1（apply_count = 1）並提交 DB B，但沒有同步紀錄任何 message_id 去重指紋。',
          impact: '第一次結果看起來正確，然而風險尚未引爆。',
          log: 'DB B COMMIT: consumer_state=v1, apply_count = 1（無 inbox_messages 紀錄）',
          activeNodes: ['svcB', 'dbB'],
          txB: true,
          edge: { from: 'svcB', to: 'dbB', label: 'apply #1', tone: 'accent' },
          packet: { from: 'svcB', to: 'dbB', label: 'apply #1', tone: 'accent' },
          verdict: { tone: '', text: '演練進行中' },
          state: makeState({
            entityCard: 'is-ok',
            entityPill: 'v1',
            entityVer: 'v1',
            entityTx: 'COMMITTED',
            outboxCard: 'is-ok',
            outboxPill: 'PUBLISHED',
            outboxId: 'msg-001',
            outboxStatus: 'PUBLISHED',
            outboxRelay: 'DONE',
            brokerCard: 'is-changed',
            brokerPill: 'UNACKED',
            brokerMsg: 'msg-001 (v1)',
            brokerState: 'UNACKED',
            brokerAck: 'WAITING',
            inboxCard: 'is-warn',
            inboxPill: 'NO DEDUP',
            inboxSeen: 'DISABLED',
            consumerVer: 'v1',
            applyCount: '1'
          })
        },
        {
          title: '故障注入：ACK 送達前連線中斷',
          tag: '⚡ ACK 前中斷',
          tagTone: 'warn',
          narTone: 'warn',
          desc: 'Service B 在回傳 ACK 前連線中斷，Broker 收不到確認，決定重新投遞 msg-001。',
          impact: 'At-Least-Once 機制正按預期重試投遞，壓力即將考驗消費端。',
          log: 'FAULT: ACK 前連線中斷，Broker 排程重送 msg-001 (#2)',
          activeNodes: ['svcB', 'broker'],
          faultNode: 'svcB',
          faultEdge: { from: 'svcB', to: 'broker', label: '⚡ ACK 遺失', tone: 'warn' },
          verdict: { tone: 'warn', text: '⚡ Broker 準備重送' },
          state: makeState({
            entityCard: 'is-ok',
            entityPill: 'v1',
            entityVer: 'v1',
            entityTx: 'COMMITTED',
            outboxCard: 'is-ok',
            outboxPill: 'PUBLISHED',
            outboxId: 'msg-001',
            outboxStatus: 'PUBLISHED',
            outboxRelay: 'DONE',
            brokerCard: 'is-warn',
            brokerPill: 'REDELIVERING',
            brokerMsg: 'msg-001 (#2)',
            brokerState: 'REDELIVERY_QUEUED',
            brokerAck: 'LOST',
            inboxCard: 'is-warn',
            inboxPill: 'VULNERABLE',
            inboxSeen: 'DISABLED',
            consumerVer: 'v1',
            applyCount: '1'
          })
        },
        {
          title: 'Broker 重送 msg-001 (#2) 給無去重的 Service B',
          tag: '重送抵達',
          tagTone: 'warn',
          narTone: 'warn',
          desc: 'Broker 重新派送 msg-001 (#2) 至 Service B，由於缺乏 Inbox 紀錄，Service B 將其視為全新請求。',
          impact: '消費端即將重複套用同一個事件。',
          log: 'Broker 重送 msg-001 (#2) 至 Service B（無 Inbox 防線）',
          activeNodes: ['broker', 'svcB'],
          edge: { from: 'broker', to: 'svcB', label: 'Retry #2', tone: 'warn' },
          packet: { from: 'broker', to: 'svcB', label: 'dup #2', tone: 'warn' },
          verdict: { tone: 'warn', text: '⚡ 重送封包進入 Service B' },
          state: makeState({
            entityCard: 'is-ok',
            entityPill: 'v1',
            entityVer: 'v1',
            entityTx: 'COMMITTED',
            outboxCard: 'is-ok',
            outboxPill: 'PUBLISHED',
            outboxId: 'msg-001',
            outboxStatus: 'PUBLISHED',
            outboxRelay: 'DONE',
            brokerCard: 'is-warn',
            brokerPill: 'DELIVERED #2',
            brokerMsg: 'msg-001 (#2)',
            brokerState: 'UNACKED',
            brokerAck: 'WAITING',
            inboxCard: 'is-warn',
            inboxPill: 'NO DEDUP',
            inboxSeen: 'DISABLED',
            consumerVer: 'v1',
            applyCount: '1'
          })
        },
        {
          title: '缺少 Inbox 保護，重複套用狀態變更',
          tag: '❌ 重複套用',
          tagTone: 'danger',
          narTone: 'danger',
          desc: '因為沒有 inbox_messages 去重檢查，Service B 再次對 DB B 執行變更邏輯，導致 apply_count 累加為 2！',
          impact: '若消費端包含累加計算或觸發副作用，數據已被永久污染。',
          log: 'ERROR: 缺乏 Inbox 攔截，msg-001 (#2) 再次套用狀態變更 (apply_count = 2)',
          activeNodes: ['svcB', 'dbB'],
          faultNode: 'dbB',
          txB: true,
          edge: { from: 'svcB', to: 'dbB', label: 'RE-APPLY #2!', tone: 'danger' },
          packet: { from: 'svcB', to: 'dbB', label: 'DUP APPLY', tone: 'danger' },
          verdict: { tone: 'danger', text: '❌ 狀態異常：重複套用（apply_count = 2）' },
          state: makeState({
            entityCard: 'is-ok',
            entityPill: 'v1',
            entityVer: 'v1',
            entityTx: 'COMMITTED',
            outboxCard: 'is-ok',
            outboxPill: 'PUBLISHED',
            outboxId: 'msg-001',
            outboxStatus: 'PUBLISHED',
            outboxRelay: 'DONE',
            brokerCard: 'is-warn',
            brokerPill: 'DELIVERED #2',
            brokerMsg: 'msg-001 (#2)',
            brokerState: 'UNACKED',
            brokerAck: 'WAITING',
            inboxCard: 'is-danger',
            inboxPill: 'DUP APPLIED',
            inboxSeen: 'DISABLED',
            consumerVer: 'v1',
            applyCount: '2 (重複!)'
          })
        },
        {
          title: '回傳 ACK 後結論：只有 Outbox 不夠，必須與 Inbox 合圍',
          tag: '❌ 狀態異常',
          tagTone: 'danger',
          narTone: 'danger',
          desc: 'Service B 送出 ACK 清空 Broker，但 DB B 的 apply_count 已停留在 2。Outbox 只解決「不漏發」，「不重做」必須交給 Inbox 或自然冪等完成。',
          impact: '完整防線缺一不可：Outbox 負責生產端 At-Least-Once，Inbox 負責將其收斂為 Effectively-Once。',
          log: 'FINAL: Service B 送出 ACK，但 DB B apply_count = 2（重複副作用已發生）',
          activeNodes: ['svcB', 'broker', 'dbA', 'dbB'],
          faultNode: 'dbB',
          edge: { from: 'svcB', to: 'broker', label: 'ACK', tone: 'danger' },
          packet: { from: 'svcB', to: 'broker', label: 'ACK', tone: 'danger' },
          verdict: { tone: 'danger', text: '❌ 狀態異常：重複套用（apply_count = 2）' },
          state: makeState({
            entityCard: 'is-ok',
            entityPill: 'v1',
            entityVer: 'v1',
            entityTx: 'COMMITTED',
            outboxCard: 'is-ok',
            outboxPill: 'PUBLISHED',
            outboxId: 'msg-001',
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
            consumerVer: 'v1',
            applyCount: '2 (異常!)'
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
  var playback = null;

  var animRafId = null;
  var packetProgress = 1;
  var prefersReducedMotion =
    root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function resolveText(v) {
    return typeof v === 'function' ? v(relayMode) : v;
  }

  function applyCardState(cardEl, pillEl, statusCls, pillText) {
    if (!cardEl || !pillEl) return;
    cardEl.classList.remove('is-changed', 'is-ok', 'is-warn', 'is-danger');
    pillEl.classList.remove('is-changed', 'is-ok', 'is-warn', 'is-danger');
    if (statusCls) {
      cardEl.classList.add(statusCls);
      pillEl.classList.add(statusCls);
    }
    pillEl.textContent = pillText;
  }

  function applyValueTone(el, valText) {
    if (!el) return;
    el.classList.remove('is-danger', 'is-ok', 'is-warn');
    if (/2 \(|ROLLED_BACK|LOST|幻覺|錯誤|\(舊\)/.test(valText)) {
      el.classList.add('is-danger');
    } else if (/blocked|CONSISTENT|COMMITTED|PUBLISHED|ACKED|CLEARED/.test(valText)) {
      el.classList.add('is-ok');
    } else if (/PENDING|REDELIVER|IN_FLIGHT/.test(valText)) {
      el.classList.add('is-warn');
    }
  }

  function renderStateCards(scenario, step) {
    var st = step.state;
    applyCardState(stateEls.cardEntity, stateEls.pillEntity, st.entityCard, st.entityPill);
    stateEls.valEntityId.textContent = st.entityId;
    stateEls.valEntityVer.textContent = st.entityVer;
    stateEls.valEntityTx.textContent = st.entityTx;
    applyValueTone(stateEls.valEntityTx, st.entityTx);

    applyCardState(stateEls.cardOutbox, stateEls.pillOutbox, st.outboxCard, st.outboxPill);
    stateEls.valOutboxId.textContent = st.outboxId;
    stateEls.valOutboxStatus.textContent = st.outboxStatus;
    var relayDisplay = !scenario.usesRelay
      ? 'DISABLED'
      : relayMode === 'cdc'
      ? 'CDC (' + st.outboxRelay + ')'
      : 'POLL (' + st.outboxRelay + ')';
    stateEls.valOutboxRelay.textContent = relayDisplay;
    applyValueTone(stateEls.valOutboxStatus, st.outboxStatus);

    applyCardState(stateEls.cardBroker, stateEls.pillBroker, st.brokerCard, st.brokerPill);
    stateEls.valBrokerMsg.textContent = st.brokerMsg;
    stateEls.valBrokerState.textContent = st.brokerState;
    stateEls.valBrokerAck.textContent = st.brokerAck;
    applyValueTone(stateEls.valBrokerAck, st.brokerAck);

    applyCardState(stateEls.cardInbox, stateEls.pillInbox, st.inboxCard, st.inboxPill);
    stateEls.valInboxSeen.textContent = st.inboxSeen;
    stateEls.valConsumerVer.textContent = st.consumerVer;
    stateEls.valApplyCount.textContent = st.applyCount;
    applyValueTone(stateEls.valConsumerVer, st.consumerVer);
    applyValueTone(stateEls.valApplyCount, st.applyCount);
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
      drawCanvas();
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
     HiDPI Canvas Topology Renderer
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

  function computeLayout(width) {
    var isCompact = width < 660;
    if (!isCompact) {
      var logicalHeight = isExpanded ? 286 : 224;
      var padX = 24;
      var maxBoxW = isExpanded ? 142 : 128;
      var boxW = Math.min(maxBoxW, Math.max(106, (width - padX * 2 - 170) / 4));
      var boxH = isExpanded ? 52 : 44;
      var span = width - padX * 2 - boxW;
      var c0 = padX + boxW / 2;
      var c1 = c0 + span / 3;
      var c2 = c0 + (span * 2) / 3;
      var c3 = c0 + span;
      var yTop = isExpanded ? 82 : 64;
      var yBot = isExpanded ? 214 : 166;

      return {
        isCompact: false,
        width: width,
        logicalHeight: logicalHeight,
        boxW: boxW,
        boxH: boxH,
        nodes: {
          svcA: { x: c0, y: yTop, title: 'Service A', sub: 'Producer' },
          relay: { x: c1, y: yTop, title: 'Outbox Relay', sub: relayMode === 'cdc' ? 'CDC (WAL)' : 'Polling' },
          broker: { x: c2, y: yTop, title: 'Message Broker', sub: 'Queue / Topic' },
          svcB: { x: c3, y: yTop, title: 'Service B', sub: 'Consumer' },
          dbA: { x: c0, y: yBot, title: 'DB A', sub: 'state + outbox' },
          dbB: { x: c3, y: yBot, title: 'DB B', sub: 'inbox + state' }
        }
      };
    }

    var compHeight = 560;
    var cBoxW = Math.min(200, Math.max(140, width - 68));
    var cBoxH = 42;
    var cx = width / 2;

    return {
      isCompact: true,
      width: width,
      logicalHeight: compHeight,
      boxW: cBoxW,
      boxH: cBoxH,
      nodes: {
        svcA: { x: cx, y: 48, title: 'Service A', sub: 'Producer' },
        dbA: { x: cx, y: 136, title: 'DB A', sub: 'state + outbox' },
        relay: { x: cx, y: 234, title: 'Outbox Relay', sub: relayMode === 'cdc' ? 'CDC (WAL)' : 'Polling' },
        broker: { x: cx, y: 326, title: 'Message Broker', sub: 'Queue / Topic' },
        svcB: { x: cx, y: 424, title: 'Service B', sub: 'Consumer' },
        dbB: { x: cx, y: 512, title: 'DB B', sub: 'inbox + state' }
      }
    };
  }

  function getEdgeCurve(layout, fromKey, toKey) {
    var n = layout.nodes;
    var a = n[fromKey];
    var b = n[toKey];
    var hw = layout.boxW / 2;
    var hh = layout.boxH / 2;

    if (!layout.isCompact) {
      if (fromKey === 'svcA' && toKey === 'dbA') {
        return { p0: { x: a.x, y: a.y + hh }, cp: { x: a.x, y: (a.y + b.y) / 2 }, p1: { x: b.x, y: b.y - hh }, labelPos: { x: a.x, y: (a.y + b.y) / 2 } };
      }
      if (fromKey === 'dbA' && toKey === 'svcA') {
        return { p0: { x: a.x, y: a.y - hh }, cp: { x: a.x, y: (a.y + b.y) / 2 }, p1: { x: b.x, y: b.y + hh }, labelPos: { x: a.x, y: (a.y + b.y) / 2 } };
      }
      if (fromKey === 'svcB' && toKey === 'dbB') {
        return { p0: { x: a.x, y: a.y + hh }, cp: { x: a.x, y: (a.y + b.y) / 2 }, p1: { x: b.x, y: b.y - hh }, labelPos: { x: a.x, y: (a.y + b.y) / 2 } };
      }
      if (fromKey === 'dbA' && toKey === 'relay') {
        var p0 = { x: a.x + hw * 0.45, y: a.y - hh };
        var p1 = { x: b.x, y: b.y + hh };
        var cp = { x: (p0.x + p1.x) / 2 + 12, y: (p0.y + p1.y) / 2 + 10 };
        var mid = quadPoint(p0, cp, p1, 0.5);
        return { p0: p0, cp: cp, p1: p1, labelPos: { x: mid.x + 8, y: mid.y + 8 } };
      }
      if (fromKey === 'relay' && toKey === 'dbA') {
        var r0 = { x: a.x, y: a.y + hh };
        var r1 = { x: b.x + hw * 0.45, y: b.y - hh };
        var rcp = { x: (r0.x + r1.x) / 2 + 12, y: (r0.y + r1.y) / 2 + 10 };
        var rmid = quadPoint(r0, rcp, r1, 0.5);
        return { p0: r0, cp: rcp, p1: r1, labelPos: { x: rmid.x + 8, y: rmid.y + 8 } };
      }
      if (fromKey === 'svcA' && toKey === 'broker') {
        var s0 = { x: a.x, y: a.y - hh };
        var s1 = { x: b.x, y: b.y - hh };
        var cpY = Math.max(6, a.y - hh - (isExpanded ? 42 : 36));
        var scp = { x: (s0.x + s1.x) / 2, y: cpY };
        return { p0: s0, cp: scp, p1: s1, labelPos: { x: scp.x, y: isExpanded ? 24 : 15 } };
      }
      if (fromKey === 'svcB' && toKey === 'broker') {
        var k0 = { x: a.x - hw, y: a.y + hh * 0.36 };
        var k1 = { x: b.x + hw, y: b.y + hh * 0.36 };
        var midRowY = (n.svcA.y + n.dbA.y) / 2;
        var kcp = { x: (k0.x + k1.x) / 2, y: midRowY + 14 };
        return { p0: k0, cp: kcp, p1: k1, labelPos: { x: kcp.x, y: midRowY + 2 } };
      }
      var h0 = { x: a.x + hw, y: a.y };
      var h1 = { x: b.x - hw, y: b.y };
      return { p0: h0, cp: { x: (h0.x + h1.x) / 2, y: a.y }, p1: h1, labelPos: { x: (h0.x + h1.x) / 2, y: a.y - hh - 10 } };
    }

    // Compact Single-Column Vertical Mobile Routes
    var gutterX = Math.min(layout.width - 10, n.svcA.x + hw + 26);
    if (fromKey === 'svcA' && toKey === 'broker') {
      var mb0 = { x: a.x + hw, y: a.y };
      var mb1 = { x: b.x + hw, y: b.y };
      var mbcp = { x: gutterX, y: (mb0.y + mb1.y) / 2 };
      return { p0: mb0, cp: mbcp, p1: mb1, labelPos: { x: a.x + 22, y: (n.dbA.y + n.relay.y) / 2 } };
    }
    if (fromKey === 'svcB' && toKey === 'broker') {
      var mk0 = { x: a.x + hw, y: a.y };
      var mk1 = { x: b.x + hw, y: b.y };
      var mkcp = { x: gutterX, y: (mk0.y + mk1.y) / 2 };
      return { p0: mk0, cp: mkcp, p1: mk1, labelPos: { x: a.x + 26, y: (n.broker.y + n.svcB.y) / 2 } };
    }

    var isDown = b.y >= a.y;
    var v0 = { x: a.x, y: isDown ? a.y + hh : a.y - hh };
    var v1 = { x: b.x, y: isDown ? b.y - hh : b.y + hh };
    var vMid = { x: a.x, y: (v0.y + v1.y) / 2 };
    var labelY = v0.y + (v1.y - v0.y) * 0.36;
    return { p0: v0, cp: vMid, p1: v1, labelPos: { x: a.x, y: labelY } };
  }

  function drawCanvas() {
    var palette = KA.getPalette();
    var parentWidth = (canvas.parentElement && canvas.parentElement.clientWidth) || 680;
    var previewLayout = computeLayout(parentWidth);
    var setup = KA.setupHiDPICanvas(canvas, previewLayout.logicalHeight);
    if (!setup || !setup.ctx) return;

    var ctx = setup.ctx;
    var layout = computeLayout(setup.width);
    var scenario = SCENARIOS[currentScenarioIdx];
    var step = scenario.steps[currentStepIdx];

    ctx.clearRect(0, 0, setup.width, setup.height);

    // Subtle canvas background grid
    ctx.save();
    ctx.strokeStyle = palette.border;
    ctx.globalAlpha = 0.25;
    ctx.lineWidth = 1;
    for (var gx = 28; gx < setup.width; gx += 32) {
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, setup.height);
      ctx.stroke();
    }
    for (var gy = 28; gy < setup.height; gy += 32) {
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.lineTo(setup.width, gy);
      ctx.stroke();
    }
    ctx.restore();

    var n = layout.nodes;
    var hw = layout.boxW / 2;
    var hh = layout.boxH / 2;

    // Draw Local ACID Transaction Boundaries (TX A / TX B)
    function drawTxBoundary(nodeA, nodeB, label, active) {
      var pad = layout.isCompact ? 8 : isExpanded ? 11 : 9;
      var minX = Math.min(nodeA.x, nodeB.x) - hw - pad;
      var maxX = Math.max(nodeA.x, nodeB.x) + hw + pad;
      var minY = Math.min(nodeA.y, nodeB.y) - hh - pad;
      var maxY = Math.max(nodeA.y, nodeB.y) + hh + pad;

      ctx.save();
      ctx.setLineDash([5, 4]);
      drawRoundedRect(ctx, minX, minY, maxX - minX, maxY - minY, 12);
      if (active) {
        ctx.fillStyle = palette.accentSoft;
        ctx.fill();
        ctx.strokeStyle = palette.accent;
        ctx.lineWidth = 1.8;
      } else {
        ctx.strokeStyle = palette.borderStrong;
        ctx.globalAlpha = 0.5;
        ctx.lineWidth = 1.1;
      }
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.globalAlpha = active ? 1 : 0.72;
      ctx.font = '700 10.5px "JetBrains Mono", monospace';
      ctx.fillStyle = active ? palette.accent : palette.muted;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      var labelY = layout.isCompact && label.indexOf('TX A') === 0 ? minY - 10 : maxY + 11;
      ctx.fillText(label, (minX + maxX) / 2, labelY);
      ctx.restore();
    }

    drawTxBoundary(n.svcA, n.dbA, 'TX A · Local ACID', !!step.txA);
    drawTxBoundary(n.svcB, n.dbB, 'TX B · Local ACID', !!step.txB);

    // Draw Base Structural Connectors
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
      var curve = getEdgeCurve(layout, pair[0], pair[1]);
      ctx.save();
      ctx.strokeStyle = palette.borderStrong;
      ctx.lineWidth = 1.4;
      ctx.globalAlpha = 0.55;
      ctx.beginPath();
      ctx.moveTo(curve.p0.x, curve.p0.y);
      ctx.quadraticCurveTo(curve.cp.x, curve.cp.y, curve.p1.x, curve.p1.y);
      ctx.stroke();
      ctx.restore();
    });

    // Draw Active / Fault Edge + Single Unified Pill Label
    function drawHighlightedEdge(edgeSpec, isFault) {
      if (!edgeSpec) return;
      var curve = getEdgeCurve(layout, edgeSpec.from, edgeSpec.to);
      var col = toneColor(palette, edgeSpec.tone || (isFault ? 'danger' : 'accent'));
      ctx.save();
      ctx.strokeStyle = col;
      ctx.lineWidth = 2.6;
      if (isFault) {
        ctx.setLineDash([6, 4]);
      }
      ctx.beginPath();
      ctx.moveTo(curve.p0.x, curve.p0.y);
      ctx.quadraticCurveTo(curve.cp.x, curve.cp.y, curve.p1.x, curve.p1.y);
      ctx.stroke();
      ctx.setLineDash([]);
      var endAng = quadAngle(curve.p0, curve.cp, curve.p1, 0.98);
      drawArrowHead(ctx, curve.p1.x, curve.p1.y, endAng, col);
      ctx.restore();

      var labelStr = resolveText(edgeSpec.label);
      drawPillLabel(ctx, curve.labelPos.x, curve.labelPos.y, labelStr, col, palette.surface, col, setup.width);
    }

    drawHighlightedEdge(step.edge, false);
    drawHighlightedEdge(step.faultEdge, true);

    // Draw Nodes
    var nodeKeys = ['svcA', 'dbA', 'relay', 'broker', 'svcB', 'dbB'];
    nodeKeys.forEach(function (key) {
      var node = n[key];
      var x = node.x - hw;
      var y = node.y - hh;
      var isDisabled = key === 'relay' && !scenario.usesRelay;
      var isFault = step.faultNode === key;
      var isActive = Array.isArray(step.activeNodes) && step.activeNodes.indexOf(key) !== -1;

      var subText = node.sub;
      if (key === 'dbA') {
        subText = scenario.usesRelay ? 'state + outbox' : 'entity_state only';
      } else if (key === 'dbB') {
        subText = scenario.usesInbox ? 'inbox + state' : 'consumer_state only';
      } else if (key === 'relay' && !scenario.usesRelay) {
        subText = 'UNUSED';
      }

      ctx.save();
      if (isDisabled) {
        ctx.globalAlpha = 0.36;
      }

      drawRoundedRect(ctx, x, y, layout.boxW, layout.boxH, 10);
      if (isFault) {
        ctx.fillStyle = palette.dangerSoft;
        ctx.strokeStyle = palette.danger;
        ctx.lineWidth = 2.2;
      } else if (isActive) {
        ctx.fillStyle = palette.elevated;
        ctx.strokeStyle = palette.accent;
        ctx.lineWidth = 2.1;
      } else {
        ctx.fillStyle = palette.surface;
        ctx.strokeStyle = palette.borderStrong;
        ctx.lineWidth = 1.3;
      }
      ctx.fill();
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '700 12.5px "Plus Jakarta Sans", "Noto Sans TC", sans-serif';
      ctx.fillStyle = isFault ? palette.danger : palette.ink;
      ctx.fillText(node.title, node.x, node.y - 8);

      ctx.font = '500 10.5px "JetBrains Mono", monospace';
      ctx.fillStyle = isFault ? palette.danger : isActive ? palette.accent : palette.muted;
      ctx.fillText(subText, node.x, node.y + 9);
      ctx.restore();
    });

    // Draw Animated Glowing Packet Orb along active edge (no duplicate pill)
    if (step.packet) {
      var pCurve = getEdgeCurve(layout, step.packet.from, step.packet.to);
      var t = prefersReducedMotion ? 0.78 : packetProgress;
      var pos = quadPoint(pCurve.p0, pCurve.cp, pCurve.p1, t);
      var pCol = toneColor(palette, step.packet.tone || 'accent');
      var pHalo = toneSoft(palette, step.packet.tone || 'accent');

      ctx.save();
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, 12, 0, Math.PI * 2);
      ctx.fillStyle = pHalo;
      ctx.fill();

      ctx.beginPath();
      ctx.arc(pos.x, pos.y, 6, 0, Math.PI * 2);
      ctx.fillStyle = pCol;
      ctx.fill();
      ctx.lineWidth = 1.8;
      ctx.strokeStyle = palette.surface;
      ctx.stroke();
      ctx.restore();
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
      drawCanvas();
      return;
    }

    packetProgress = 0.14;
    var startTs = null;
    var duration = 520;

    function tick(ts) {
      if (!startTs) startTs = ts;
      var elapsed = ts - startTs;
      var raw = Math.min(1, elapsed / duration);
      var eased = 1 - Math.pow(1 - raw, 3);
      packetProgress = 0.14 + eased * 0.7;
      drawCanvas();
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
    renderStateCards(scenario, step);
    renderVerdict(step);
    renderNarrativeAndLog(scenario, currentStepIdx);

    if (triggerAnim) {
      startPacketAnimation();
    } else {
      drawCanvas();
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
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      if (playback) playback.prev();
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      if (playback) playback.next();
    } else if (e.key === ' ' && tag !== 'BUTTON' && tag !== 'A') {
      e.preventDefault();
      if (playback) playback.toggle();
    }
  });

  // Theme & Viewport Resize Listeners
  root.addEventListener('ka:themechange', function () {
    drawCanvas();
  });

  var resizeTimer = null;
  if ('ResizeObserver' in root && canvas.parentElement) {
    var ro = new ResizeObserver(function () {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(drawCanvas, 40);
    });
    ro.observe(canvas.parentElement);
  } else {
    root.addEventListener('resize', function () {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(drawCanvas, 60);
    });
  }

  // Initial render
  syncScenarioControls();
  syncInspectorView();
  playback.goTo(0, 'init');
})(window);

