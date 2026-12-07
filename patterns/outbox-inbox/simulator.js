/**
 * Interactive Simulator, 2x2 Blind-Spot Sandbox, Strategy Picker, and Code Tabs
 * for Transactional Outbox & Inbox Pattern.
 */
(function () {
  /* ========================================================================
     1. Simulator Data Model (6 Scenarios)
     ======================================================================== */
  var SCENARIOS = {
    'lost-message': {
      tone: 'danger',
      steps: [
        {
          title: '使用者按下結帳，前端送出固定 Idempotency-Key',
          consistency: '準備請求',
          consistencyTone: 'accent',
          desc: '前端在進入結帳頁時已先產生固定 UUID（key-9b1d），送出 POST /orders 建立訂單。此情境沒有採用 Outbox 模式。',
          impact: '👉 系統尚處於初始狀態，準備執行「先寫 DB、再打 Queue」的傳統雙寫流程。',
          activeNodes: ['client', 'producer'],
          bypassRelay: true,
          packet: { from: 'client', to: 'producer', label: 'POST key-9b1d', tone: 'normal' },
          activeLink: 'client-producer',
          state: {
            client: { status: 'SENDING', statusTone: 'active', uuid: 'key-9b1d', attempt: 'POST /orders (第 1 次送出)' },
            producer: { status: 'RUNNING', statusTone: 'active', tx: 'OPEN', txClass: 'is-open', orders: [{ text: '#1001 · 待提交', cls: 'is-pending' }], outbox: [] },
            relay: { status: 'UNUSED', statusTone: '', text: '未啟用 Outbox 模式' },
            queue: { status: 'EMPTY', statusTone: '', text: '(佇列為空)' },
            consumer: { status: 'LISTENING', statusTone: '', tx: 'IDLE', txClass: '', inbox: [], shipments: [], dlq: '0 筆' }
          }
        },
        {
          title: 'Producer DB 寫入訂單並 Commit 完成',
          consistency: 'DB 已落盤，Queue 尚未送出',
          consistencyTone: 'warn',
          desc: 'Orders 表已成功 Commit 訂單 #1001。接下來程式碼準備呼叫 RabbitMQ / Kafka 發布 OrderCreated 事件。',
          impact: '⚠️ 危險窗口打開：資料庫已經成功，但外部 Message Queue 還沒收到通知。',
          activeNodes: ['producer'],
          bypassRelay: true,
          packet: null,
          activeLink: null,
          state: {
            client: { status: 'WAITING', statusTone: 'active', uuid: 'key-9b1d', attempt: '等待 API 回應中...' },
            producer: { status: 'COMMITTED', statusTone: 'ok', tx: 'COMMITTED', txClass: 'is-committed', orders: [{ text: '#1001 · 已成立', cls: 'is-new' }], outbox: [] },
            relay: { status: 'UNUSED', statusTone: '', text: '未啟用 Outbox 模式' },
            queue: { status: 'EMPTY', statusTone: '', text: '(佇列為空)' },
            consumer: { status: 'LISTENING', statusTone: '', tx: 'IDLE', txClass: '', inbox: [], shipments: [], dlq: '0 筆' }
          }
        },
        {
          title: '💥 就在呼叫 Queue 前一毫秒，容器遭遇 SIGKILL / OOM！',
          consistency: '資料永久不一致（漏發訊息）',
          consistencyTone: 'danger',
          desc: 'K8s 縮容逾時或 OOMKilled 強制終止了 Producer 容器，記憶體中正準備送給 Queue 的事件瞬間蒸發，沒有任何紀錄留下。',
          impact: '❌ 災難結果：Orders 表有 #1001 訂單（甚至已扣款），但下游 Shipping 永遠不會收到通知，只能靠人工撈資料庫對帳補單！',
          activeNodes: ['producer'],
          crashedNode: 'producer',
          bypassRelay: true,
          packet: { from: 'producer', to: 'queue', label: '💥 傳輸中斷', tone: 'danger' },
          activeLink: 'producer-queue',
          linkTone: 'danger',
          state: {
            client: { status: '502 / RESET', statusTone: 'danger', uuid: 'key-9b1d', attempt: '連線中斷（未收到回應）' },
            producer: { status: 'SIGKILL 💥', statusTone: 'danger', tx: 'COMMITTED', txClass: 'is-committed', orders: [{ text: '#1001 · 孤兒訂單', cls: 'is-ghost' }], outbox: [] },
            relay: { status: 'UNUSED', statusTone: '', text: '無 Outbox 可供補送' },
            queue: { status: 'MISSED', statusTone: 'danger', text: '(事件永遠遺失)' },
            consumer: { status: 'IDLE', statusTone: '', tx: 'IDLE', txClass: '', inbox: [], shipments: [], dlq: '0 筆' }
          }
        }
      ]
    },

    'ghost-event': {
      tone: 'danger',
      steps: [
        {
          title: '換個順序：先把事件送進 Message Queue',
          consistency: 'Queue 已收到，DB 尚未 Commit',
          consistencyTone: 'warn',
          desc: '工程師想「那我先送 Queue、成功再 Commit DB 不就好了？」於是 Producer 在 DB Commit 前先往 Queue 送出了 OrderCreated(#1002)。',
          impact: '⚠️ Queue 一旦收下並送給下游就無法收回，即使 DB 還沒確認成功。',
          activeNodes: ['producer', 'queue'],
          bypassRelay: true,
          packet: { from: 'producer', to: 'queue', label: 'OrderCreated #1002', tone: 'warn' },
          activeLink: 'producer-queue',
          linkTone: 'warn',
          state: {
            client: { status: 'WAITING', statusTone: 'active', uuid: 'key-44c8', attempt: 'POST /orders 等待回應' },
            producer: { status: 'TX OPEN', statusTone: 'active', tx: 'OPEN', txClass: 'is-open', orders: [{ text: '#1002 · 尚未提交', cls: 'is-pending' }], outbox: [] },
            relay: { status: 'UNUSED', statusTone: '', text: '未啟用 Outbox 模式' },
            queue: { status: 'QUEUED', statusTone: 'warn', text: 'OrderCreated #1002' },
            consumer: { status: 'LISTENING', statusTone: '', tx: 'IDLE', txClass: '', inbox: [], shipments: [], dlq: '0 筆' }
          }
        },
        {
          title: '💥 Producer DB Commit 失敗或容器中途被 SIGKILL → DB Rollback！',
          consistency: '訂單不存在，但事件已飛出',
          consistencyTone: 'danger',
          desc: '資料庫發生 deadlock、唯一鍵衝突，或容器在 Commit 前斷線，導致 DB Transaction 自動 Rollback。Orders 表完全沒有 #1002。',
          impact: '⚠️ 資料庫乾乾淨淨沒有訂單，但 Queue 裡的幽靈事件已經出發了。',
          activeNodes: ['producer', 'queue'],
          crashedNode: 'producer',
          bypassRelay: true,
          packet: { from: 'queue', to: 'consumer', label: '👻 幽靈事件 #1002', tone: 'danger' },
          activeLink: 'queue-consumer',
          linkTone: 'danger',
          state: {
            client: { status: '500 ERROR', statusTone: 'danger', uuid: 'key-44c8', attempt: '下單失敗' },
            producer: { status: 'ROLLBACK 💥', statusTone: 'danger', tx: 'ROLLED BACK', txClass: 'is-rolled-back', orders: [], outbox: [] },
            relay: { status: 'UNUSED', statusTone: '', text: '未啟用 Outbox 模式' },
            queue: { status: 'DELIVERING', statusTone: 'danger', text: 'OrderCreated #1002' },
            consumer: { status: 'RECEIVING', statusTone: 'warn', tx: 'OPEN', txClass: 'is-open', inbox: [], shipments: [], dlq: '0 筆' }
          }
        },
        {
          title: '下游 Consumer 照常消費並建立了出貨單',
          consistency: '幽靈出貨！跨服務嚴重錯帳',
          consistencyTone: 'danger',
          desc: 'Shipping Service 收到 Queue 送來的事件，毫不知情上游已 Rollback，照樣幫一筆根本不存在的訂單 #1002 建了出貨單。',
          impact: '❌ 災難結果：這證明「先寫 DB」或「先送 Queue」都無法解決雙寫難題，必須靠 Outbox 把寫入與發送意圖綁在同一筆本地 TX！',
          activeNodes: ['consumer'],
          bypassRelay: true,
          packet: null,
          activeLink: null,
          state: {
            client: { status: 'FAILED', statusTone: 'danger', uuid: 'key-44c8', attempt: '使用者以為沒下單成功' },
            producer: { status: 'NO ORDER', statusTone: 'warn', tx: 'ROLLED BACK', txClass: 'is-rolled-back', orders: [], outbox: [] },
            relay: { status: 'UNUSED', statusTone: '', text: '未啟用 Outbox 模式' },
            queue: { status: 'ACKED', statusTone: '', text: '(已消費)' },
            consumer: { status: 'GHOST WRITE', statusTone: 'danger', tx: 'COMMITTED', txClass: 'is-committed', inbox: [], shipments: [{ text: '出貨單 · #1002 (幽靈)', cls: 'is-ghost' }], dlq: '0 筆' }
          }
        }
      ]
    },

    'happy-path': {
      tone: 'ok',
      steps: [
        {
          title: '前端產生並固定 Idempotency-Key，送出請求',
          consistency: '端到端追蹤起點',
          consistencyTone: 'accent',
          desc: '使用者進入結帳頁時，前端已生成固定 UUID（key-7e20）。即使稍後網路重試，都會持續使用同一個 Key。',
          impact: '👉 Producer API 收到請求，準備開啟單一資料庫 Transaction。',
          activeNodes: ['client', 'producer'],
          packet: { from: 'client', to: 'producer', label: 'POST key-7e20', tone: 'normal' },
          activeLink: 'client-producer',
          state: {
            client: { status: 'SENDING', statusTone: 'active', uuid: 'key-7e20', attempt: 'POST /orders (固定 UUID)' },
            producer: { status: 'RECEIVING', statusTone: 'active', tx: 'IDLE', txClass: '', orders: [], outbox: [] },
            relay: { status: 'POLLING', statusTone: '', text: '等待已提交事件' },
            queue: { status: 'EMPTY', statusTone: '', text: '(佇列為空)' },
            consumer: { status: 'LISTENING', statusTone: '', tx: 'IDLE', txClass: '', inbox: [], shipments: [], dlq: '0 筆' }
          }
        },
        {
          title: 'Producer 單一本地 TX：同時寫入 Orders 與 Outbox 表並 Commit',
          consistency: '本地原子性成立',
          consistencyTone: 'ok',
          desc: '在同一個 Transaction 內寫入訂單 #2001，並寫入 Outbox 紀錄（含固定事件 UUID: evt-a10f 與初次產生時間 Timestamp: T0）。兩者同時 Commit！',
          impact: '✅ 至此「訂單成立」與「待發事件」已具原子性，立刻安全回傳 201 Created 給前端，不需等待 Queue。',
          activeNodes: ['producer'],
          packet: { from: 'producer', to: 'client', label: '201 Created', tone: 'ok' },
          activeLink: 'client-producer',
          state: {
            client: { status: '201 OK', statusTone: 'ok', uuid: 'key-7e20', attempt: '建單成功 (#2001)' },
            producer: {
              status: 'COMMITTED',
              statusTone: 'ok',
              tx: 'COMMITTED',
              txClass: 'is-committed',
              orders: [{ text: '#2001 · 已成立', cls: 'is-new' }],
              outbox: [{ text: 'evt-a10f · Pending (T0)', cls: 'is-pending' }]
            },
            relay: { status: 'DETECTED', statusTone: 'active', text: '發現 1 筆 Pending' },
            queue: { status: 'EMPTY', statusTone: '', text: '(佇列為空)' },
            consumer: { status: 'LISTENING', statusTone: '', tx: 'IDLE', txClass: '', inbox: [], shipments: [], dlq: '0 筆' }
          }
        },
        {
          title: 'Outbox Relay 讀取並推入 Queue，隨後回寫 Outbox 為 Processed',
          consistency: 'At-Least-Once 投遞完成',
          consistencyTone: 'accent',
          desc: '背景 Relay 透過 SKIP LOCKED 領取 evt-a10f 並推入 Queue；收到 Broker 確認後，將 Outbox 該筆標記為 Processed，避免下一輪重複撈取。',
          impact: '👉 事件已經進入可靠的 Message Queue，等待下游 Consumer 消費。',
          activeNodes: ['relay', 'queue'],
          packet: { from: 'relay', to: 'queue', label: 'evt-a10f (T0)', tone: 'normal' },
          activeLink: 'relay-queue',
          state: {
            client: { status: 'DONE', statusTone: 'ok', uuid: 'key-7e20', attempt: '流程完成' },
            producer: {
              status: 'READY',
              statusTone: '',
              tx: 'COMMITTED',
              txClass: 'is-committed',
              orders: [{ text: '#2001 · 已成立', cls: '' }],
              outbox: [{ text: 'evt-a10f · Processed', cls: 'is-new' }]
            },
            relay: { status: 'PUBLISHED', statusTone: 'ok', text: '已發送並回寫 Processed' },
            queue: { status: 'QUEUED', statusTone: 'active', text: 'evt-a10f | T0 (1 小時內)' },
            consumer: { status: 'LISTENING', statusTone: '', tx: 'IDLE', txClass: '', inbox: [], shipments: [], dlq: '0 筆' }
          }
        },
        {
          title: 'Consumer 檢查 Timestamp 與 Inbox，單一 TX 寫入 Inbox + Shipments',
          consistency: '下游冪等寫入完成',
          consistencyTone: 'ok',
          desc: 'Consumer 確認事件時間在 7 天內，開啟本地 Transaction：插入 InboxMessages (evt-a10f, UNIQUE) 並建立出貨單 #2001，一起 Commit 後回傳 ACK。',
          impact: '✅ 端到端一致性達成：上游不漏發、不發假事件；下游恰好只建立一筆出貨單。',
          activeNodes: ['queue', 'consumer'],
          packet: { from: 'queue', to: 'consumer', label: 'Consume & ACK', tone: 'ok' },
          activeLink: 'queue-consumer',
          state: {
            client: { status: 'DONE', statusTone: 'ok', uuid: 'key-7e20', attempt: '流程完成' },
            producer: {
              status: 'READY',
              statusTone: '',
              tx: 'COMMITTED',
              txClass: 'is-committed',
              orders: [{ text: '#2001 · 已成立', cls: '' }],
              outbox: [{ text: 'evt-a10f · Processed', cls: '' }]
            },
            relay: { status: 'STANDBY', statusTone: '', text: '等待新事件' },
            queue: { status: 'ACKED', statusTone: 'ok', text: '(已確認移除)' },
            consumer: {
              status: 'COMMITTED',
              statusTone: 'ok',
              tx: 'COMMITTED',
              txClass: 'is-committed',
              inbox: [{ text: 'evt-a10f · Processed', cls: 'is-new' }],
              shipments: [{ text: '出貨單 · #2001', cls: 'is-new' }],
              dlq: '0 筆'
            }
          }
        }
      ]
    },

    'relay-crash': {
      tone: 'ok',
      steps: [
        {
          title: 'Relay 成功將 evt-b20c 送進 Queue，並已被 Consumer 處理完畢',
          consistency: '第一次送達已完成',
          consistencyTone: 'ok',
          desc: 'Relay 把 Outbox 中的 evt-b20c 推進 Queue，Consumer 也已經完成 Inbox 與出貨單的原子寫入。此時 Relay 正準備 UPDATE Outbox 為 Processed。',
          impact: '👉 下游已經安全處理完第一次訊息。',
          activeNodes: ['relay', 'consumer'],
          packet: { from: 'relay', to: 'queue', label: '第 1 次發送 evt-b20c', tone: 'normal' },
          activeLink: 'relay-queue',
          state: {
            client: { status: 'DONE', statusTone: 'ok', uuid: 'key-88a1', attempt: '已收到 201 Created' },
            producer: {
              status: 'READY',
              statusTone: '',
              tx: 'COMMITTED',
              txClass: 'is-committed',
              orders: [{ text: '#3001 · 已成立', cls: '' }],
              outbox: [{ text: 'evt-b20c · Pending (準備回寫)', cls: 'is-pending' }]
            },
            relay: { status: 'UPDATING...', statusTone: 'active', text: '準備標記 Outbox = Processed' },
            queue: { status: 'ACKED', statusTone: '', text: '(第 1 次已處理)' },
            consumer: {
              status: 'COMMITTED',
              statusTone: 'ok',
              tx: 'COMMITTED',
              txClass: 'is-committed',
              inbox: [{ text: 'evt-b20c · Processed', cls: 'is-new' }],
              shipments: [{ text: '出貨單 · #3001', cls: 'is-new' }],
              dlq: '0 筆'
            }
          }
        },
        {
          title: '💥 回寫 Outbox 前一毫秒，Relay 容器被 SIGKILL！重啟後重送同一個 UUID',
          consistency: 'At-Least-Once 觸發重複發送',
          consistencyTone: 'warn',
          desc: '因為 Outbox 表仍是 Pending，容器重啟後 Relay 又撈出同一筆 evt-b20c（帶著同一個 UUID 與原始 Timestamp）再次推入 Queue。',
          impact: '⚠️ 重複事件已經送到 Queue！但別慌，這正是 Inbox 模式要接住的標準情況。',
          activeNodes: ['relay', 'queue'],
          crashedNode: 'relay',
          packet: { from: 'relay', to: 'queue', label: '🔁 重送 evt-b20c', tone: 'warn' },
          activeLink: 'relay-queue',
          linkTone: 'warn',
          state: {
            client: { status: 'DONE', statusTone: 'ok', uuid: 'key-88a1', attempt: '已收到 201 Created' },
            producer: {
              status: 'READY',
              statusTone: '',
              tx: 'COMMITTED',
              txClass: 'is-committed',
              orders: [{ text: '#3001 · 已成立', cls: '' }],
              outbox: [{ text: 'evt-b20c · Pending (重試中)', cls: 'is-pending' }]
            },
            relay: { status: 'RESTARTED 💥', statusTone: 'warn', text: '重啟重送 evt-b20c' },
            queue: { status: 'DUPLICATE IN FLIGHT', statusTone: 'warn', text: 'evt-b20c (第 2 次)' },
            consumer: {
              status: 'RECEIVING',
              statusTone: 'active',
              tx: 'IDLE',
              txClass: '',
              inbox: [{ text: 'evt-b20c · 已存在', cls: '' }],
              shipments: [{ text: '出貨單 · #3001', cls: '' }],
              dlq: '0 筆'
            }
          }
        },
        {
          title: 'Consumer 查詢 Inbox 命中 evt-b20c → 直接略過業務邏輯並 ACK！',
          consistency: '冪等性成功攔截重複',
          consistencyTone: 'ok',
          desc: 'Consumer 在 InboxMessages 發現 evt-b20c 已存在（或觸發 UNIQUE 約束），跳過建立出貨單，立刻回傳 ACK 給 Queue；Relay 也順利回寫 Outbox 為 Processed。',
          impact: '✅ 結果完美：出貨單依然只有 1 張，沒有任何重複副作用。這說明「Outbox 負責不漏發 + Inbox 負責不重複做」的完美分工。',
          activeNodes: ['consumer', 'relay'],
          packet: { from: 'queue', to: 'consumer', label: '🛡️ Inbox 擋下重複', tone: 'ok' },
          activeLink: 'queue-consumer',
          state: {
            client: { status: 'DONE', statusTone: 'ok', uuid: 'key-88a1', attempt: '已收到 201 Created' },
            producer: {
              status: 'READY',
              statusTone: '',
              tx: 'COMMITTED',
              txClass: 'is-committed',
              orders: [{ text: '#3001 · 已成立', cls: '' }],
              outbox: [{ text: 'evt-b20c · Processed', cls: 'is-new' }]
            },
            relay: { status: 'RECOVERED', statusTone: 'ok', text: '已回寫 Processed' },
            queue: { status: 'ACKED', statusTone: 'ok', text: '(重複訊息已安全消掉)' },
            consumer: {
              status: 'DEDUPED',
              statusTone: 'ok',
              tx: 'SKIPPED (IDEMPOTENT)',
              txClass: 'is-committed',
              inbox: [{ text: 'evt-b20c · 命中去重 🛡️', cls: 'is-blocked' }],
              shipments: [{ text: '出貨單 · #3001 (維持 1 筆)', cls: 'is-new' }],
              dlq: '0 筆'
            }
          }
        }
      ]
    },

    'consumer-crash': {
      tone: 'ok',
      steps: [
        {
          title: 'Consumer 收到 evt-c31d，在單一 TX 內寫入 Inbox + Shipments 並 Commit',
          consistency: '業務與 Inbox 同時落盤',
          consistencyTone: 'ok',
          desc: 'Consumer 處理來自 Queue 的 evt-c31d，在同一筆本地 Transaction 裡同時寫入 InboxMessages 與出貨單 #4001 並成功 Commit。',
          impact: '👉 下一步只要回傳 ACK 給 Queue 就算大功告成，但意外就在這裡發生。',
          activeNodes: ['queue', 'consumer'],
          packet: { from: 'queue', to: 'consumer', label: 'evt-c31d', tone: 'normal' },
          activeLink: 'queue-consumer',
          state: {
            client: { status: 'DONE', statusTone: 'ok', uuid: 'key-55e9', attempt: '已建單 #4001' },
            producer: {
              status: 'READY',
              statusTone: '',
              tx: 'COMMITTED',
              txClass: 'is-committed',
              orders: [{ text: '#4001 · 已成立', cls: '' }],
              outbox: [{ text: 'evt-c31d · Processed', cls: '' }]
            },
            relay: { status: 'STANDBY', statusTone: '', text: '已完成轉發' },
            queue: { status: 'AWAITING ACK', statusTone: 'active', text: 'evt-c31d (等待 ACK)' },
            consumer: {
              status: 'COMMITTED',
              statusTone: 'ok',
              tx: 'COMMITTED',
              txClass: 'is-committed',
              inbox: [{ text: 'evt-c31d · Processed', cls: 'is-new' }],
              shipments: [{ text: '出貨單 · #4001', cls: 'is-new' }],
              dlq: '0 筆'
            }
          }
        },
        {
          title: '💥 回傳 ACK 前，Consumer 容器遭遇 SIGKILL！Queue 重新派送訊息',
          consistency: '未收到 ACK，Queue 重派',
          consistencyTone: 'warn',
          desc: 'Consumer 已經 Commit 但還沒送出 ACK 就死了。RabbitMQ / SQS 認定該筆沒處理完，立刻把 evt-c31d 重新派送給另一個健康的 Consumer Pod。',
          impact: '⚠️ 新 Pod 即將收到完全相同的 evt-c31d！',
          activeNodes: ['queue', 'consumer'],
          crashedNode: 'consumer',
          packet: { from: 'queue', to: 'consumer', label: '🔁 重派 evt-c31d', tone: 'warn' },
          activeLink: 'queue-consumer',
          linkTone: 'warn',
          state: {
            client: { status: 'DONE', statusTone: 'ok', uuid: 'key-55e9', attempt: '已建單 #4001' },
            producer: {
              status: 'READY',
              statusTone: '',
              tx: 'COMMITTED',
              txClass: 'is-committed',
              orders: [{ text: '#4001 · 已成立', cls: '' }],
              outbox: [{ text: 'evt-c31d · Processed', cls: '' }]
            },
            relay: { status: 'STANDBY', statusTone: '', text: '已完成轉發' },
            queue: { status: 'REDELIVERED', statusTone: 'warn', text: 'evt-c31d (Redelivered)' },
            consumer: {
              status: 'POD CRASH 💥',
              statusTone: 'danger',
              tx: 'IDLE',
              txClass: '',
              inbox: [{ text: 'evt-c31d · 已存在 DB', cls: '' }],
              shipments: [{ text: '出貨單 · #4001', cls: '' }],
              dlq: '0 筆'
            }
          }
        },
        {
          title: '新 Pod 寫入 Inbox 時撞上 UNIQUE 約束（或查詢命中）→ 安全略過並補送 ACK',
          consistency: '安全恢復，零重複出貨',
          consistencyTone: 'ok',
          desc: '因為上次是「Inbox 與出貨單在同一個 TX 一起 Commit」，所以資料庫裡確定已經有 evt-c31d。新 Pod 偵測到重複後 Rollback，補回傳 ACK 結束這回合。',
          impact: '✅ 就算 Consumer 剛好在 ACK 前被殺 10 次，出貨單依然嚴格保持 1 筆！',
          activeNodes: ['consumer', 'queue'],
          packet: { from: 'consumer', to: 'queue', label: 'ACK (Deduped)', tone: 'ok' },
          activeLink: 'queue-consumer',
          state: {
            client: { status: 'DONE', statusTone: 'ok', uuid: 'key-55e9', attempt: '已建單 #4001' },
            producer: {
              status: 'READY',
              statusTone: '',
              tx: 'COMMITTED',
              txClass: 'is-committed',
              orders: [{ text: '#4001 · 已成立', cls: '' }],
              outbox: [{ text: 'evt-c31d · Processed', cls: '' }]
            },
            relay: { status: 'STANDBY', statusTone: '', text: '已完成轉發' },
            queue: { status: 'ACKED', statusTone: 'ok', text: '(重派訊息已確認移除)' },
            consumer: {
              status: 'DEDUPED',
              statusTone: 'ok',
              tx: 'UNIQUE BLOCKED 🛡️',
              txClass: 'is-committed',
              inbox: [{ text: 'evt-c31d · 命中去重 🛡️', cls: 'is-blocked' }],
              shipments: [{ text: '出貨單 · #4001 (維持 1 筆)', cls: 'is-new' }],
              dlq: '0 筆'
            }
          }
        }
      ]
    },

    'expired-blindspot': {
      tone: 'warn',
      steps: [
        {
          title: '情境前提：Inbox 僅保留 7 天，8 天前的舊紀錄已被清理',
          consistency: '進入時間邊界場景',
          consistencyTone: 'warn',
          desc: '系統設定「Producer 最大重試 3 天、Consumer Inbox 保留 7 天」。今天系統第 8 天突然收到一筆 OccurredAtUtc = 8 天前 的事件 evt-old9（例如維運誤重放舊資料）。',
          impact: '⚠️ Consumer 查 Inbox 表時已經找不到 evt-old9——但它究竟是 8 天前處理過被清了，還是從沒處理過？',
          activeNodes: ['queue', 'consumer'],
          packet: { from: 'queue', to: 'consumer', label: '⚠️ evt-old9 (8天前)', tone: 'warn' },
          activeLink: 'queue-consumer',
          linkTone: 'warn',
          state: {
            client: { status: '8 DAYS AGO', statusTone: '', uuid: 'key-old9', attempt: '8 天前發起的請求' },
            producer: {
              status: 'READY',
              statusTone: '',
              tx: 'ARCHIVED',
              txClass: '',
              orders: [{ text: '#0502 · 8 天前訂單', cls: '' }],
              outbox: [{ text: '(8 天前舊紀錄已清)', cls: '' }]
            },
            relay: { status: 'STANDBY', statusTone: '', text: '正常運行中' },
            queue: { status: 'EXPIRED MSG', statusTone: 'warn', text: 'evt-old9 | 8 天前 (已超時)' },
            consumer: {
              status: 'CHECKING...',
              statusTone: 'warn',
              tx: 'IDLE',
              txClass: '',
              inbox: [{ text: '(7 天前以上紀錄已清除)', cls: '' }],
              shipments: [],
              dlq: '0 筆'
            }
          }
        },
        {
          title: 'Consumer 檢查 Timestamp 超過 7 天且 Inbox 查無 UUID → 無法判定！',
          consistency: '觸發去重盲區防線',
          consistencyTone: 'warn',
          desc: '由於 UUID 不在 Inbox 裡，且 Timestamp 已超過契約上限（> 7 天），系統絕不能盲目當成新訊息直接建單或扣款，否則極可能造成重複執行！',
          impact: '👉 必須立刻停止自動執行業務寫入，啟動「過期盲區保護」。',
          activeNodes: ['consumer'],
          packet: null,
          activeLink: null,
          state: {
            client: { status: '8 DAYS AGO', statusTone: '', uuid: 'key-old9', attempt: '8 天前發起的請求' },
            producer: {
              status: 'READY',
              statusTone: '',
              tx: 'ARCHIVED',
              txClass: '',
              orders: [{ text: '#0502 · 8 天前訂單', cls: '' }],
              outbox: []
            },
            relay: { status: 'STANDBY', statusTone: '', text: '正常運行中' },
            queue: { status: 'ROUTED TO DLQ', statusTone: 'warn', text: 'evt-old9 → DLQ' },
            consumer: {
              status: 'AMBIGUOUS',
              statusTone: 'warn',
              tx: 'BLOCKED (EXPIRED)',
              txClass: 'is-rolled-back',
              inbox: [{ text: 'evt-old9 · 查無紀錄 ❓', cls: 'is-blocked' }],
              shipments: [{ text: '(已安全攔截，未建立)', cls: '' }],
              dlq: '1 筆 ⚠️'
            }
          }
        },
        {
          title: '精準攔截進 DLQ 發告警（或改查永久業務表如 UNIQUE(OrderId)）',
          consistency: '保護資料不被盲區破壞',
          consistencyTone: 'ok',
          desc: '這筆無法自動判定的 0.01% 例外事件被安全隔離進 DLQ 並發出告警：若是一般通知可選直接丟棄；若是帳務/出貨則由工程師或永久業務表（UNIQUE(OrderId)）進一步確認。',
          impact: '✅ Inbox + Timestamp 不是要自動猜出答案，而是把「確定安全的 99.99%」自動放行、把「無法確認的 0.01%」安全攔下來！',
          activeNodes: ['consumer'],
          packet: null,
          activeLink: null,
          state: {
            client: { status: '8 DAYS AGO', statusTone: '', uuid: 'key-old9', attempt: '8 天前發起的請求' },
            producer: {
              status: 'READY',
              statusTone: '',
              tx: 'ARCHIVED',
              txClass: '',
              orders: [{ text: '#0502 · 8 天前訂單', cls: '' }],
              outbox: []
            },
            relay: { status: 'STANDBY', statusTone: '', text: '正常運行中' },
            queue: { status: 'ISOLATED', statusTone: 'ok', text: '(主佇列未阻塞)' },
            consumer: {
              status: 'DLQ + ALERT',
              statusTone: 'warn',
              tx: 'SAFEGUARDED',
              txClass: 'is-committed',
              inbox: [{ text: 'evt-old9 · 已拒絕自動執行', cls: 'is-blocked' }],
              shipments: [{ text: '(無重複寫入風險)', cls: '' }],
              dlq: '1 筆（已發告警）'
            }
          }
        }
      ]
    }
  };

  var currentScenarioKey = 'happy-path';
  var currentStepIdx = 0;
  var isPlaying = false;
  var speedMultiplier = 1;
  var playTimer = null;

  /* ========================================================================
     2. Simulator Rendering & SVG / Packet Motion Engine
     ======================================================================== */
  var LINKS_DEF = [
    { id: 'client-producer', from: 'node-client', to: 'node-producer' },
    { id: 'producer-relay', from: 'node-producer', to: 'node-relay' },
    { id: 'relay-queue', from: 'node-relay', to: 'node-queue' },
    { id: 'producer-queue', from: 'node-producer', to: 'node-queue', curved: true },
    { id: 'queue-consumer', from: 'node-queue', to: 'node-consumer' }
  ];

  function getStageCoords(el) {
    var stage = document.getElementById('sim-stage');
    var sRect = stage.getBoundingClientRect();
    var r = el.getBoundingClientRect();
    return {
      cx: r.left - sRect.left + r.width / 2,
      cy: r.top - sRect.top + r.height / 2,
      left: r.left - sRect.left,
      right: r.right - sRect.left,
      top: r.top - sRect.top,
      bottom: r.bottom - sRect.top,
      width: r.width,
      height: r.height
    };
  }

  function buildLinkPath(linkDef) {
    var fromEl = document.getElementById(linkDef.from);
    var toEl = document.getElementById(linkDef.to);
    if (!fromEl || !toEl) return '';

    var a = getStageCoords(fromEl);
    var b = getStageCoords(toEl);

    var isStacked = Math.abs(a.cx - b.cx) < 40;
    if (isStacked) {
      var x = a.cx;
      var y1 = a.bottom;
      var y2 = b.top;
      if (linkDef.curved) {
        return 'M ' + (x + 26) + ' ' + y1 + ' Q ' + (x + 70) + ' ' + ((y1 + y2) / 2) + ' ' + (x + 26) + ' ' + y2;
      }
      return 'M ' + x + ' ' + y1 + ' L ' + x + ' ' + y2;
    }

    var sx = a.right;
    var sy = a.cy;
    var ex = b.left;
    var ey = b.cy;

    if (linkDef.curved) {
      var midX = (sx + ex) / 2;
      var arcY = Math.min(a.top, b.top) - 18;
      return 'M ' + sx + ' ' + (a.top + 24) + ' Q ' + midX + ' ' + arcY + ' ' + ex + ' ' + (b.top + 24);
    }

    return 'M ' + sx + ' ' + sy + ' L ' + ex + ' ' + ey;
  }

  function drawSvgLinks(activeLinkId, linkTone, bypassRelay) {
    var svg = document.getElementById('sim-svg-layer');
    var stage = document.getElementById('sim-stage');
    if (!svg || !stage) return;

    var w = stage.clientWidth;
    var h = stage.clientHeight;
    svg.setAttribute('viewBox', '0 0 ' + w + ' ' + h);

    var html = '';
    LINKS_DEF.forEach(function (link) {
      if (link.id === 'producer-queue' && !bypassRelay) return;
      if ((link.id === 'producer-relay' || link.id === 'relay-queue') && bypassRelay) return;

      var d = buildLinkPath(link);
      var cls = 'sim-link';
      if (activeLinkId === link.id) {
        cls += linkTone === 'danger' ? ' is-danger' : (linkTone === 'warn' ? ' is-warn' : ' is-active');
      } else if (bypassRelay && (link.id === 'producer-relay' || link.id === 'relay-queue')) {
        cls += ' is-dimmed';
      }
      html += '<path class="' + cls + '" d="' + d + '" />';
    });
    svg.innerHTML = html;
  }

  var packetAnimId = null;

  function computePacketEndpoints(fromEl, toEl, pkt, stage) {
    var start = getStageCoords(fromEl);
    var end = getStageCoords(toEl);
    var isStacked = Math.abs(start.cx - end.cx) < 40;
    var stageW = stage ? stage.clientWidth : 900;
    var pw = pkt.offsetWidth || 100;
    var ph = pkt.offsetHeight || 24;

    if (!isStacked) {
      var laneY = Math.max(10, Math.min(start.top, end.top) - ph - 10);
      var sx = Math.max(8, Math.min(stageW - pw - 8, start.cx - pw / 2));
      var ex = Math.max(8, Math.min(stageW - pw - 8, end.cx - pw / 2));
      return { sx: sx, sy: laneY, ex: ex, ey: laneY };
    }

    var cx = Math.max(8, Math.min(stageW - pw - 8, start.cx - pw / 2));
    var sy = end.top > start.bottom ? start.bottom + 4 : start.top - ph - 4;
    var ey = end.top > start.bottom ? end.top - ph - 4 : end.bottom + 4;
    return { sx: cx, sy: sy, ex: cx, ey: ey };
  }

  function animatePacket(packetCfg, instant) {
    var pkt = document.getElementById('sim-packet');
    var pktLabel = document.getElementById('sim-packet-label');
    var stage = document.getElementById('sim-stage');
    if (!pkt || !pktLabel) return;

    if (packetAnimId) {
      cancelAnimationFrame(packetAnimId);
      packetAnimId = null;
    }

    pkt.className = 'sim-packet';
    if (!packetCfg) {
      pkt.style.transform = 'translate(-9999px, -9999px)';
      return;
    }

    var fromEl = document.getElementById('node-' + packetCfg.from);
    var toEl = document.getElementById('node-' + packetCfg.to);
    if (!fromEl || !toEl) return;

    pktLabel.textContent = packetCfg.label;
    if (packetCfg.tone === 'danger') pkt.classList.add('is-danger');
    else if (packetCfg.tone === 'warn') pkt.classList.add('is-warn');
    else if (packetCfg.tone === 'ok') pkt.classList.add('is-ok');

    pkt.classList.add('is-visible');

    var pts = computePacketEndpoints(fromEl, toEl, pkt, stage);
    if (instant) {
      pkt.style.transform = 'translate(' + Math.round(pts.ex) + 'px, ' + Math.round(pts.ey) + 'px)';
      return;
    }

    var duration = Math.round(780 / speedMultiplier);
    var startTime = performance.now();

    function frame(now) {
      var elapsed = now - startTime;
      var t = Math.min(1, elapsed / duration);
      var ease = 1 - Math.pow(1 - t, 3);
      var x = pts.sx + (pts.ex - pts.sx) * ease;
      var y = pts.sy + (pts.ey - pts.sy) * ease;
      pkt.style.transform = 'translate(' + Math.round(x) + 'px, ' + Math.round(y) + 'px)';
      if (t < 1) {
        packetAnimId = requestAnimationFrame(frame);
      } else {
        packetAnimId = null;
      }
    }

    packetAnimId = requestAnimationFrame(frame);
  }

  function renderRows(containerId, rows, emptyLabel) {
    var el = document.getElementById(containerId);
    if (!el) return;
    if (!rows || rows.length === 0) {
      el.innerHTML = '<div class="mini-empty">' + emptyLabel + '</div>';
      return;
    }
    el.innerHTML = rows.map(function (r) {
      return '<div class="mini-row ' + (r.cls || '') + '"><span>' + r.text + '</span></div>';
    }).join('');
  }

  function setStatusPill(id, text, tone) {
    var el = document.getElementById(id);
    if (!el) return;
    el.textContent = text;
    el.className = 'sim-node__status';
    if (tone) el.classList.add('is-' + tone);
  }

  function renderStep() {
    var scenario = SCENARIOS[currentScenarioKey];
    var steps = scenario.steps;
    if (currentStepIdx >= steps.length) currentStepIdx = 0;
    var step = steps[currentStepIdx];

    // Update active node highlights
    ['client', 'producer', 'relay', 'queue', 'consumer'].forEach(function (name) {
      var nodeEl = document.getElementById('node-' + name);
      if (!nodeEl) return;
      nodeEl.className = 'sim-node';
      if (step.activeNodes && step.activeNodes.indexOf(name) !== -1) {
        nodeEl.classList.add('is-active');
      }
      if (step.crashedNode === name) {
        nodeEl.classList.add('is-crashed');
      }
      if (step.bypassRelay && name === 'relay') {
        nodeEl.classList.add('is-bypassed');
      }
    });

    // Update Client
    var s = step.state;
    setStatusPill('status-client', s.client.status, s.client.statusTone);
    document.getElementById('client-uuid-val').textContent = s.client.uuid;
    document.getElementById('client-attempt-val').textContent = s.client.attempt;

    // Update Producer
    setStatusPill('status-producer', s.producer.status, s.producer.statusTone);
    var pTx = document.getElementById('producer-tx-bracket');
    pTx.className = 'tx-bracket ' + (s.producer.txClass || '');
    document.getElementById('producer-tx-state').textContent = s.producer.tx;
    renderRows('producer-orders-rows', s.producer.orders, '(尚無訂單)');
    renderRows('producer-outbox-rows', s.producer.outbox, '(尚無待發事件)');

    // Update Relay
    setStatusPill('status-relay', s.relay.status, s.relay.statusTone);
    document.getElementById('relay-state-box').textContent = s.relay.text;

    // Update Queue
    setStatusPill('status-queue', s.queue.status, s.queue.statusTone);
    document.getElementById('queue-slot-box').textContent = s.queue.text;

    // Update Consumer
    setStatusPill('status-consumer', s.consumer.status, s.consumer.statusTone);
    var cTx = document.getElementById('consumer-tx-bracket');
    cTx.className = 'tx-bracket ' + (s.consumer.txClass || '');
    document.getElementById('consumer-tx-state').textContent = s.consumer.tx;
    renderRows('consumer-inbox-rows', s.consumer.inbox, '(尚無紀錄)');
    renderRows('consumer-shipments-rows', s.consumer.shipments, '(尚無出貨單)');

    var dlqPill = document.getElementById('consumer-dlq-pill');
    var dlqVal = document.getElementById('consumer-dlq-val');
    dlqVal.textContent = s.consumer.dlq;
    dlqPill.className = 'dlq-pill' + (s.consumer.dlq && s.consumer.dlq.indexOf('0') !== 0 ? ' is-alert' : '');

    // Narrative card
    var narEl = document.getElementById('sim-narrative');
    narEl.className = 'sim-narrative';
    if (step.consistencyTone === 'danger') narEl.classList.add('is-danger');
    else if (step.consistencyTone === 'warn') narEl.classList.add('is-warn');
    else if (step.consistencyTone === 'ok') narEl.classList.add('is-ok');

    document.getElementById('narrative-step-badge').textContent = 'STEP ' + (currentStepIdx + 1) + ' / ' + steps.length;
    document.getElementById('narrative-title').textContent = step.title;

    var cBadge = document.getElementById('narrative-consistency-badge');
    cBadge.textContent = step.consistency;
    cBadge.className = 'tag' + (step.consistencyTone ? ' tag--' + step.consistencyTone : '');

    document.getElementById('narrative-desc').textContent = step.desc;
    document.getElementById('narrative-impact').textContent = step.impact;

    // Stepper dots
    var dotsEl = document.getElementById('step-dots-container');
    dotsEl.innerHTML = steps.map(function (_, idx) {
      var cls = 'step-dot';
      if (idx === currentStepIdx) cls += ' is-active';
      else if (idx < currentStepIdx) cls += ' is-done';
      return '<button type="button" class="' + cls + '" data-step-dot="' + idx + '" aria-label="跳至第 ' + (idx + 1) + ' 步"></button>';
    }).join('');

    dotsEl.querySelectorAll('.step-dot').forEach(function (dot) {
      dot.addEventListener('click', function () {
        stopPlayback();
        currentStepIdx = parseInt(dot.dataset.stepDot, 10);
        renderStep();
      });
    });

    // Buttons state
    document.getElementById('btn-prev').disabled = currentStepIdx === 0;
    document.getElementById('btn-next').disabled = currentStepIdx === steps.length - 1;

    // SVG Links & Packet
    drawSvgLinks(step.activeLink, step.linkTone, Boolean(step.bypassRelay));
    animatePacket(step.packet);
  }

  function stopPlayback() {
    isPlaying = false;
    if (playTimer) {
      clearTimeout(playTimer);
      playTimer = null;
    }
    var btn = document.getElementById('btn-play');
    if (btn) btn.textContent = '▶ 自動播放';
  }

  function scheduleNextTick() {
    if (!isPlaying) return;
    var delay = Math.round(2800 / speedMultiplier);
    playTimer = setTimeout(function () {
      var steps = SCENARIOS[currentScenarioKey].steps;
      if (currentStepIdx < steps.length - 1) {
        currentStepIdx += 1;
        renderStep();
        scheduleNextTick();
      } else {
        stopPlayback();
      }
    }, delay);
  }

  function togglePlayback() {
    if (isPlaying) {
      stopPlayback();
      return;
    }
    var steps = SCENARIOS[currentScenarioKey].steps;
    if (currentStepIdx >= steps.length - 1) {
      currentStepIdx = 0;
      renderStep();
    }
    isPlaying = true;
    document.getElementById('btn-play').textContent = '⏸ 暫停播放';
    scheduleNextTick();
  }

  function initSimulator() {
    // Scenario tabs
    document.querySelectorAll('.scenario-tab').forEach(function (tab) {
      tab.addEventListener('click', function () {
        stopPlayback();
        currentScenarioKey = tab.dataset.scenario;
        currentStepIdx = 0;
        document.querySelectorAll('.scenario-tab').forEach(function (t) {
          t.classList.toggle('is-active', t === tab);
        });
        renderStep();
      });
    });

    document.getElementById('btn-play').addEventListener('click', togglePlayback);
    document.getElementById('btn-prev').addEventListener('click', function () {
      stopPlayback();
      if (currentStepIdx > 0) {
        currentStepIdx -= 1;
        renderStep();
      }
    });
    document.getElementById('btn-next').addEventListener('click', function () {
      stopPlayback();
      var steps = SCENARIOS[currentScenarioKey].steps;
      if (currentStepIdx < steps.length - 1) {
        currentStepIdx += 1;
        renderStep();
      }
    });
    document.getElementById('btn-reset').addEventListener('click', function () {
      stopPlayback();
      currentStepIdx = 0;
      renderStep();
    });

    document.querySelectorAll('.speed-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        speedMultiplier = parseFloat(btn.dataset.speed);
        document.querySelectorAll('.speed-btn').forEach(function (b) {
          b.classList.toggle('is-active', b === btn);
        });
        if (isPlaying) {
          clearTimeout(playTimer);
          scheduleNextTick();
        }
      });
    });

    window.addEventListener('resize', function () {
      var step = SCENARIOS[currentScenarioKey].steps[currentStepIdx];
      drawSvgLinks(step.activeLink, step.linkTone, Boolean(step.bypassRelay));
      animatePacket(step.packet, true);
    });

    renderStep();
  }

  /* ========================================================================
     3. 2x2 Blind-Spot Sandbox & 4-Strategy Picker
     ======================================================================== */
  var sandboxState = {
    age: '1h',       // '1h' | '2d' | '5d' | '10d'
    found: false     // true | false
  };

  var STRATEGIES = {
    dlq: {
      badge: '高風險帳務 / 金流預設方案',
      badgeTone: 'warn',
      title: '1. 攔截送入 DLQ（死信佇列）＋ 發出告警交人工查證',
      desc: '正常系統不該在超過 7 天後才冒出事件。一旦落入「過期且查無 UUID」盲區，系統不應自作主張（既不能直接做怕重複扣款，也不能默默丟棄怕漏單），而是隔離進 DLQ 並發告警，由工程師核對原始訂單與帳本後決定補單或丟棄。'
    },
    business: {
      badge: '最推薦的永久兜底防線',
      badgeTone: 'ok',
      title: '2. 改查永久保存的「業務表」或「帳本表（Ledger）」',
      desc: 'Inbox 表會過期清理，但你的業務主表不會清！例如 Shipments 表設 UNIQUE(OrderId)，或 Ledger 帳本明細表永久保留 SourceEventId。就算 1 年後重放舊事件，資料庫的永久唯一約束與狀態機（如 Order.Status == Paid）依然 100% 擋得住。'
    },
    drop: {
      badge: '有時效性的通知專用',
      badgeTone: 'accent',
      title: '3. 直接丟棄（Drop）並回傳 ACK',
      desc: '適用於 OTP 簡訊、即時價格推播、限時搶購提醒等「過期就失去意義」的事件。就算 10 天前真的沒發過，現在補發反而造成使用者困惑，直接記錄 Warn Log 後丟棄並 ACK 最乾脆。'
    },
    overwrite: {
      badge: 'Read Model / 搜尋索引同步專用',
      badgeTone: 'accent',
      title: '4. 搭配版本號（Version / UpdatedAt）防倒退安全覆蓋',
      desc: '適用於將商品名稱或庫存同步到 Elasticsearch / Redis 快取等冪等更新場景。多執行一次無害，但必須比對資源的版本號或更新時間，確保不會拿 10 天前的舊資料把今天的新狀態覆蓋回去。'
    }
  };

  function updateSandbox() {
    var isExpired = sandboxState.age === '10d';
    var found = sandboxState.found;

    var allCells = ['quadrant-in-found', 'quadrant-in-missing', 'quadrant-out-found', 'quadrant-out-missing'];
    allCells.forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.classList.remove('is-selected');
    });

    var activeId = isExpired
      ? (found ? 'quadrant-out-found' : 'quadrant-out-missing')
      : (found ? 'quadrant-in-found' : 'quadrant-in-missing');

    var activeCell = document.getElementById(activeId);
    if (activeCell) activeCell.classList.add('is-selected');

    var diagBox = document.getElementById('sandbox-diagnosis');
    var diagTitle = document.getElementById('sandbox-diagnosis-title');
    var diagDesc = document.getElementById('sandbox-diagnosis-desc');

    diagBox.className = 'sandbox-diagnosis';

    if (!isExpired && !found) {
      diagBox.classList.add('is-ok');
      diagTitle.textContent = '判定結果：✅ 確定為全新合法事件，可安全執行';
      diagDesc.textContent = '目前事件產生時間（' + (sandboxState.age === '1h' ? '1 小時前' : sandboxState.age === '2d' ? '2 天前' : '5 天前（緩衝區內）') + '）在 7 天 Inbox 保留期內，如果以前處理過紀錄一定還在。查無 UUID 代表確實未處理過，放心地在單一 TX 內寫入 Inbox 與業務表。';
    } else if (!isExpired && found) {
      diagBox.classList.add('is-dup');
      diagTitle.textContent = '判定結果：✅ 確定重複，安全略過並 ACK';
      diagDesc.textContent = '在 7 天保留期內查到相同 UUID，代表前面某次已經 Commit 成功（可能是 Relay 回寫前或 Consumer ACK 前當機重送）。跳過業務邏輯並直接 ACK。';
    } else if (isExpired && found) {
      diagBox.classList.add('is-dup');
      diagTitle.textContent = '判定結果：✅ 確定重複（清理排程尚未刪除這筆紀錄）';
      diagDesc.textContent = '雖然已經超過 7 天契約，但運氣好 Inbox 還沒清掉這筆 UUID，因此依然能確定它已經執行過，直接略過並 ACK。';
    } else {
      diagBox.classList.add('is-blind');
      diagTitle.textContent = '判定結果：❓ 落入「無法確認是否重複」的盲區！';
      diagDesc.textContent = '訊息已產生 10 天（超過 7 天 Inbox 清理期），且 Inbox 裡找不到這個 UUID。只靠 Inbox 已經無法證明「從未做過」還是「10 天前做過但紀錄被清掉了」——必須依照下方 4 種業務策略做最後裁決，絕對不可盲目直接寫入！';
    }
  }

  function renderStrategy(key) {
    var item = STRATEGIES[key];
    var panel = document.getElementById('strategy-detail-panel');
    if (!item || !panel) return;

    panel.innerHTML =
      '<div class="strategy-detail__meta">' +
        '<span class="tag tag--' + item.badgeTone + '">' + item.badge + '</span>' +
      '</div>' +
      '<h4 style="margin-bottom: 0.35rem;">' + item.title + '</h4>' +
      '<p style="margin: 0; color: var(--ink-secondary); font-size: 0.92rem;">' + item.desc + '</p>';
  }

  function initSandbox() {
    ['ts-opt-1h', 'ts-opt-2d', 'ts-opt-5d', 'ts-opt-10d'].forEach(function (id) {
      var btn = document.getElementById(id);
      if (!btn) return;
      btn.addEventListener('click', function () {
        sandboxState.age = btn.dataset.age;
        ['ts-opt-1h', 'ts-opt-2d', 'ts-opt-5d', 'ts-opt-10d'].forEach(function (otherId) {
          document.getElementById(otherId).classList.toggle('is-active', otherId === id);
        });
        updateSandbox();
      });
    });

    ['uuid-opt-missing', 'uuid-opt-found'].forEach(function (id) {
      var btn = document.getElementById(id);
      if (!btn) return;
      btn.addEventListener('click', function () {
        sandboxState.found = btn.dataset.found === 'true';
        ['uuid-opt-missing', 'uuid-opt-found'].forEach(function (otherId) {
          document.getElementById(otherId).classList.toggle('is-active', otherId === id);
        });
        updateSandbox();
      });
    });

    document.querySelectorAll('.strategy-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        document.querySelectorAll('.strategy-btn').forEach(function (b) {
          b.classList.toggle('is-active', b === btn);
        });
        renderStrategy(btn.dataset.strategy);
      });
    });

    updateSandbox();
    renderStrategy('dlq');
  }

  /* ========================================================================
     4. Code Tabs, Copy Buttons & Sticky TOC Scrollspy
     ======================================================================== */
  function initCodeTabs() {
    var tabs = {
      producer: { btn: 'code-tab-producer', panel: 'code-panel-producer' },
      consumer: { btn: 'code-tab-consumer', panel: 'code-panel-consumer' },
      libraries: { btn: 'code-tab-libraries', panel: 'code-panel-libraries' }
    };

    Object.keys(tabs).forEach(function (key) {
      var btn = document.getElementById(tabs[key].btn);
      if (!btn) return;
      btn.addEventListener('click', function () {
        Object.keys(tabs).forEach(function (k) {
          var isMatch = k === key;
          document.getElementById(tabs[k].btn).classList.toggle('is-active', isMatch);
          document.getElementById(tabs[k].panel).hidden = !isMatch;
        });
      });
    });

    document.querySelectorAll('.code-copy-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var targetEl = document.getElementById(btn.dataset.copyTarget);
        if (!targetEl) return;
        var text = targetEl.textContent || '';
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(function () {
            var orig = btn.textContent;
            btn.textContent = '已複製 ✓';
            setTimeout(function () { btn.textContent = orig; }, 1600);
          });
        }
      });
    });
  }

  function initTocScrollSpy() {
    var tocLinks = Array.prototype.slice.call(document.querySelectorAll('.toc-link'));
    var sections = tocLinks.map(function (link) {
      var id = link.getAttribute('href').replace('#', '');
      return document.getElementById(id);
    });

    function onScroll() {
      var scrollPos = window.scrollY + 140;
      var activeIdx = 0;
      sections.forEach(function (sec, idx) {
        if (sec && sec.offsetTop <= scrollPos) {
          activeIdx = idx;
        }
      });
      tocLinks.forEach(function (link, idx) {
        link.classList.toggle('is-active', idx === activeIdx);
      });
    }

    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  document.addEventListener('DOMContentLoaded', function () {
    initSimulator();
    initSandbox();
    initCodeTabs();
    initTocScrollSpy();
  });
})();
