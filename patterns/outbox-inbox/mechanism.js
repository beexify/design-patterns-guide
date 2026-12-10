/**
 * Transactional Outbox & Inbox — Section 02 Symmetrical Micro-Anatomy Controllers
 * Pure Vanilla JS IIFE using inline SVG path animation (`getPointAtLength`) and `--ka-*` CSS tokens.
 * Interaction-triggered only (no auto-play loop); synced 1-to-1 with prose steps 1..4.
 */
(function (root) {
  'use strict';

  var prefersReducedMotion = !!(
    root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches
  );

  function setClassState(el, tone, isDim) {
    if (!el) return;
    el.classList.remove('is-active', 'is-ok', 'is-warn', 'is-dim');
    if (tone === 'accent') el.classList.add('is-active');
    else if (tone === 'ok') el.classList.add('is-ok');
    else if (tone === 'warn') el.classList.add('is-warn');
    if (isDim) el.classList.add('is-dim');
  }

  function setEdgeState(pathEl, markerPrefix, tone) {
    if (!pathEl) return;
    pathEl.classList.remove('is-active', 'is-ok', 'is-warn');
    if (tone === 'accent') {
      pathEl.classList.add('is-active');
      pathEl.setAttribute('marker-end', 'url(#' + markerPrefix + '-accent)');
    } else if (tone === 'ok') {
      pathEl.classList.add('is-ok');
      pathEl.setAttribute('marker-end', 'url(#' + markerPrefix + '-ok)');
    } else if (tone === 'warn') {
      pathEl.classList.add('is-warn');
      pathEl.setAttribute('marker-end', 'url(#' + markerPrefix + '-warn)');
    } else {
      pathEl.setAttribute('marker-end', 'url(#' + markerPrefix + '-muted)');
    }
  }

  function setPillState(pillEl, tone, visible) {
    if (!pillEl) return;
    pillEl.classList.remove('is-visible', 'is-ok', 'is-warn');
    if (visible) {
      pillEl.classList.add('is-visible');
      if (tone === 'ok') pillEl.classList.add('is-ok');
      else if (tone === 'warn') pillEl.classList.add('is-warn');
    }
  }

  function setText(id, val) {
    var el = document.getElementById(id);
    if (el && typeof val === 'string') {
      el.textContent = val;
    }
  }

  function placeOrbOnPath(orbGroup, pathEl, t, tone) {
    if (!orbGroup || !pathEl || typeof pathEl.getTotalLength !== 'function') return;
    var len = pathEl.getTotalLength();
    if (!len) return;
    var pt = pathEl.getPointAtLength(len * Math.max(0, Math.min(1, t)));
    orbGroup.setAttribute('transform', 'translate(' + pt.x.toFixed(1) + ',' + pt.y.toFixed(1) + ')');
    orbGroup.classList.remove('is-accent', 'is-ok', 'is-warn');
    orbGroup.classList.add('is-' + (tone || 'accent'));
    orbGroup.setAttribute('opacity', '1');
  }

  function hideOrb(orbGroup) {
    if (orbGroup) {
      orbGroup.setAttribute('opacity', '0');
    }
  }

  function createOrbAnimator() {
    var rafId = null;

    function stop() {
      if (rafId) {
        root.cancelAnimationFrame(rafId);
        rafId = null;
      }
    }

    function play(orbGroup, legs, triggerAnim) {
      stop();
      if (!orbGroup || !legs || !legs.length) {
        hideOrb(orbGroup);
        return;
      }

      if (!triggerAnim || prefersReducedMotion) {
        var lastLeg = legs[legs.length - 1];
        var lastPath = document.getElementById(lastLeg.pathId);
        placeOrbOnPath(orbGroup, lastPath, 0.84, lastLeg.tone);
        return;
      }

      var legCount = legs.length;
      var totalDuration = legCount > 1 ? 840 : 520;
      var startTs = null;

      function tick(ts) {
        if (!startTs) startTs = ts;
        var raw = Math.min(1, (ts - startTs) / totalDuration);
        var segFloat = raw * legCount;
        var segIdx = Math.min(legCount - 1, Math.floor(segFloat));
        var segRaw = raw >= 1 ? 1 : segFloat - segIdx;
        var eased = 1 - Math.pow(1 - segRaw, 3);
        var t = 0.08 + eased * 0.78;
        var leg = legs[segIdx];
        var pathEl = document.getElementById(leg.pathId);
        placeOrbOnPath(orbGroup, pathEl, t, leg.tone);

        if (raw < 1) {
          rafId = root.requestAnimationFrame(tick);
        } else {
          rafId = null;
        }
      }

      rafId = root.requestAnimationFrame(tick);
    }

    return { stop: stop, play: play };
  }

  /* ========================================================================
     Left Card: Transactional Outbox (Consistency + No Loss + At-Least-Once)
     ======================================================================== */
  var OUTBOX_STEPS = [
    {
      step: 1,
      tone: 'accent',
      status: '1. 同交易落盤：orders 更新與 outbox 事件在同一筆 Order TX 內寫入。',
      texts: {
        'oi-ob-tx-badge': 'ACTIVE TX',
        'oi-ob-orders-val': 'PAID*',
        'oi-ob-bind-txt': '同一交易 · 同成同退',
        'oi-ob-outbox-val': '+PENDING*',
        'oi-ob-relay-sub': '不可見未提交',
        'oi-ob-broker-sub': '待機',
        'oi-ob-broker-tag': '尚未通知'
      },
      nodes: { svc: ['accent', false], relay: ['', true], broker: ['', true] },
      tx: ['accent', false],
      tables: { orders: ['accent', false], outbox: ['accent', false] },
      bind: 'accent',
      edges: { write: 'accent', read: '', pub: '', ack: '', mark: '' },
      retryNote: false,
      orbs: [{ pathId: 'oi-ob-p-write', tone: 'accent' }]
    },
    {
      step: 2,
      tone: 'ok',
      status: '2. 生殺完全綁定：同一個 DB 提交點（同成同退），資料處理與訊息完全一致。',
      texts: {
        'oi-ob-tx-badge': 'COMMIT ✓',
        'oi-ob-orders-val': 'PAID ✓',
        'oi-ob-bind-txt': '🔗 同提交 · 零裂縫',
        'oi-ob-outbox-val': 'PENDING ✓',
        'oi-ob-relay-sub': '可讀取已提交',
        'oi-ob-broker-sub': '準備接收',
        'oi-ob-broker-tag': '已可讀取'
      },
      nodes: { svc: ['ok', false], relay: ['', false], broker: ['', true] },
      tx: ['ok', false],
      tables: { orders: ['ok', false], outbox: ['ok', false] },
      bind: 'ok',
      edges: { write: 'ok', read: '', pub: '', ack: '', mark: '' },
      retryNote: false,
      orbs: []
    },
    {
      step: 3,
      tone: 'accent',
      status: '3. 非同步投遞：Relay 讀取已提交事件送入 Broker，確認前 outbox 仍保留不漏傳。',
      texts: {
        'oi-ob-tx-badge': 'COMMIT ✓',
        'oi-ob-orders-val': 'PAID ✓',
        'oi-ob-bind-txt': '🔗 同提交 · 零裂縫',
        'oi-ob-outbox-val': 'PENDING',
        'oi-ob-relay-sub': '只讀 Committed',
        'oi-ob-broker-sub': 'OrderPaid ✓',
        'oi-ob-broker-tag': '不漏傳'
      },
      nodes: { svc: ['', true], relay: ['accent', false], broker: ['accent', false] },
      tx: ['ok', false],
      tables: { orders: ['ok', true], outbox: ['accent', false] },
      bind: 'ok',
      edges: { write: '', read: 'accent', pub: 'accent', ack: '', mark: '' },
      retryNote: false,
      orbs: [
        { pathId: 'oi-ob-p-read', tone: 'accent' },
        { pathId: 'oi-ob-p-pub', tone: 'accent' }
      ]
    },
    {
      step: 4,
      tone: 'warn',
      status: '4. 確認後標記（至少一次）：先發 Broker 再標 PUBLISHED；若回寫前中斷，重啟會安全重送。',
      texts: {
        'oi-ob-tx-badge': 'COMMIT ✓',
        'oi-ob-orders-val': 'PAID ✓',
        'oi-ob-bind-txt': '🔗 同提交 · 零裂縫',
        'oi-ob-outbox-val': 'PUBLISHED ✓',
        'oi-ob-relay-sub': '更新進度',
        'oi-ob-broker-sub': '已確認收訖 ✓',
        'oi-ob-broker-tag': '可能重送 → 至少一次'
      },
      nodes: { svc: ['', true], relay: ['ok', false], broker: ['ok', false] },
      tx: ['ok', false],
      tables: { orders: ['ok', true], outbox: ['ok', false] },
      bind: 'ok',
      edges: { write: '', read: '', pub: '', ack: 'ok', mark: 'ok' },
      retryNote: true,
      orbs: [
        { pathId: 'oi-ob-p-ack', tone: 'ok' },
        { pathId: 'oi-ob-p-mark', tone: 'ok' }
      ]
    }
  ];

  /* ========================================================================
     Right Card: Transactional Inbox (Dedup + Idempotent = Effectively-Once)
     ======================================================================== */
  var INBOX_STEPS = [
    {
      step: 1,
      tone: 'accent',
      status: '1. 接收未確認事件：出貨服務從 Broker 收到 evt-001（可能是首次，也可能是重送）。',
      texts: {
        'oi-ib-broker-sub': 'UNACKED · evt-001',
        'oi-ib-broker-tag': '含可能重送',
        'oi-ib-svc-status': '收到 evt-001',
        'oi-ib-tx-badge': '待機',
        'oi-ib-inbox-val': '尚未檢查',
        'oi-ib-ship-val': '尚未開單',
        'oi-ib-ship-cnt': '×0',
        'oi-ib-skip-cnt': '仍維持 ×1'
      },
      nodes: { broker: ['accent', false], svc: ['accent', false] },
      tx: ['', true],
      tables: { inbox: ['', true], shipments: ['', true], skipbox: ['', true] },
      edges: { deliver: 'accent', ack: '', enter: '', ship: '', skip: '', commit: '' },
      orbA: [{ pathId: 'oi-ib-p-deliver', tone: 'accent' }],
      orbB: []
    },
    {
      step: 2,
      tone: 'accent',
      status: '2. 唯一鍵搶佔：在 Shipping TX 內先寫入 inbox_messages 主鍵，辨識是否已處理過。',
      texts: {
        'oi-ib-broker-sub': 'UNACKED · 等待處理',
        'oi-ib-broker-tag': '含可能重送',
        'oi-ib-svc-status': '開啟本地 TX',
        'oi-ib-tx-badge': 'ACTIVE TX',
        'oi-ib-inbox-val': 'INSERT 搶佔唯一鍵',
        'oi-ib-ship-val': '等待檢查結果',
        'oi-ib-ship-cnt': '×0',
        'oi-ib-skip-cnt': '仍維持 ×1'
      },
      nodes: { broker: ['', true], svc: ['accent', false] },
      tx: ['accent', false],
      tables: { inbox: ['accent', false], shipments: ['', true], skipbox: ['', true] },
      edges: { deliver: '', ack: '', enter: 'accent', ship: '', skip: '', commit: '' },
      orbA: [{ pathId: 'oi-ib-p-enter', tone: 'accent' }],
      orbB: []
    },
    {
      step: 3,
      tone: 'ok',
      status: '3. 條件開單與去重：首次 INSERT OK 才開單（×1）；重送撞上 PK 衝突則走旁路跳過。',
      texts: {
        'oi-ib-broker-sub': 'UNACKED · 等 ACK',
        'oi-ib-broker-tag': '等待提交確認',
        'oi-ib-svc-status': '條件寫入完成',
        'oi-ib-tx-badge': 'COMMIT ✓',
        'oi-ib-inbox-val': '首次 OK · 重送衝突',
        'oi-ib-ship-val': 'SHP-101 ✓',
        'oi-ib-ship-cnt': '出貨 ×1 ✓',
        'oi-ib-skip-cnt': '仍維持 ×1'
      },
      nodes: { broker: ['', true], svc: ['ok', false] },
      tx: ['ok', false],
      tables: { inbox: ['ok', false], shipments: ['ok', false], skipbox: ['warn', false] },
      edges: { deliver: '', ack: '', enter: '', ship: 'ok', skip: 'warn', commit: '' },
      orbA: [{ pathId: 'oi-ib-p-ship', tone: 'ok' }],
      orbB: [{ pathId: 'oi-ib-p-skip', tone: 'warn' }]
    },
    {
      step: 4,
      tone: 'ok',
      status: '4. 提交後再 ACK（Effectively-Once）：重送會被唯一鍵攔截，永遠精準出貨 ×1。',
      texts: {
        'oi-ib-broker-sub': 'ACKED · 佇列空',
        'oi-ib-broker-tag': '已安全清除 ✓',
        'oi-ib-svc-status': '送出 ACK ✓',
        'oi-ib-tx-badge': 'COMMIT ✓',
        'oi-ib-inbox-val': '已落盤 ✓',
        'oi-ib-ship-val': 'SHP-101 ✓',
        'oi-ib-ship-cnt': '永遠 ×1 ✓',
        'oi-ib-skip-cnt': '仍維持 ×1'
      },
      nodes: { broker: ['ok', false], svc: ['ok', false] },
      tx: ['ok', false],
      tables: { inbox: ['ok', false], shipments: ['ok', false], skipbox: ['ok', false] },
      edges: { deliver: '', ack: 'ok', enter: '', ship: '', skip: '', commit: 'ok' },
      orbA: [
        { pathId: 'oi-ib-p-commit', tone: 'ok' },
        { pathId: 'oi-ib-p-ack', tone: 'ok' }
      ],
      orbB: []
    }
  ];

  function bindStepControls(stageEl, listEl, onSelect) {
    var stepBtns = stageEl ? stageEl.querySelectorAll('.oi-mech-step-btn[data-mech-step]') : [];
    var proseItems = listEl ? listEl.querySelectorAll('.oi-flow-step[data-mech-step]') : [];

    function syncControls(stepNum, tone) {
      var i;
      for (i = 0; i < stepBtns.length; i++) {
        var btn = stepBtns[i];
        var isBtnActive = Number(btn.dataset.mechStep) === stepNum;
        btn.classList.remove('is-active', 'is-ok', 'is-warn');
        if (isBtnActive) {
          btn.classList.add('is-active');
          if (tone === 'ok' || tone === 'warn') btn.classList.add('is-' + tone);
        }
        btn.setAttribute('aria-selected', isBtnActive ? 'true' : 'false');
      }

      for (i = 0; i < proseItems.length; i++) {
        var li = proseItems[i];
        var isLiActive = Number(li.dataset.mechStep) === stepNum;
        li.classList.remove('is-active', 'is-ok', 'is-warn');
        if (isLiActive) {
          li.classList.add('is-active');
          if (tone === 'ok' || tone === 'warn') li.classList.add('is-' + tone);
          li.setAttribute('aria-current', 'step');
        } else {
          li.removeAttribute('aria-current');
        }
        li.setAttribute('aria-pressed', isLiActive ? 'true' : 'false');
      }
    }

    for (var i = 0; i < stepBtns.length; i++) {
      (function (btn) {
        btn.addEventListener('click', function () {
          onSelect(Number(btn.dataset.mechStep) || 1, true);
        });
      })(stepBtns[i]);
    }

    for (var j = 0; j < proseItems.length; j++) {
      (function (li) {
        li.addEventListener('click', function () {
          onSelect(Number(li.dataset.mechStep) || 1, true);
        });
        li.addEventListener('keydown', function (e) {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onSelect(Number(li.dataset.mechStep) || 1, true);
          }
        });
      })(proseItems[j]);
    }

    return syncControls;
  }

  function initOutboxMechanism() {
    var stageEl = document.getElementById('oi-mech-stage-outbox');
    var listEl = document.querySelector('[data-oi-mech-list="outbox"]');
    var statusEl = document.getElementById('oi-ob-status');
    var orbEl = document.getElementById('oi-ob-orb');
    var retryNoteEl = document.getElementById('oi-ob-retry-note');
    if (!stageEl || !listEl) return;

    var anim = createOrbAnimator();
    var els = {
      svc: document.getElementById('oi-ob-svc'),
      tx: document.getElementById('oi-ob-tx'),
      orders: document.getElementById('oi-ob-orders'),
      outbox: document.getElementById('oi-ob-outbox'),
      bind: document.getElementById('oi-ob-bind'),
      relay: document.getElementById('oi-ob-relay'),
      broker: document.getElementById('oi-ob-broker'),
      pWrite: document.getElementById('oi-ob-p-write'),
      pRead: document.getElementById('oi-ob-p-read'),
      pPub: document.getElementById('oi-ob-p-pub'),
      pAck: document.getElementById('oi-ob-p-ack'),
      pMark: document.getElementById('oi-ob-p-mark'),
      lblWrite: document.getElementById('oi-ob-lbl-write'),
      lblRead: document.getElementById('oi-ob-lbl-read'),
      lblPub: document.getElementById('oi-ob-lbl-pub'),
      lblAck: document.getElementById('oi-ob-lbl-ack'),
      lblMark: document.getElementById('oi-ob-lbl-mark')
    };

    var syncControls = null;

    function applyStep(stepNum, triggerAnim) {
      var spec = OUTBOX_STEPS[Math.max(0, Math.min(OUTBOX_STEPS.length - 1, stepNum - 1))];
      Object.keys(spec.texts).forEach(function (id) {
        setText(id, spec.texts[id]);
      });

      setClassState(els.svc, spec.nodes.svc[0], spec.nodes.svc[1]);
      setClassState(els.relay, spec.nodes.relay[0], spec.nodes.relay[1]);
      setClassState(els.broker, spec.nodes.broker[0], spec.nodes.broker[1]);
      setClassState(els.tx, spec.tx[0], spec.tx[1]);
      setClassState(els.orders, spec.tables.orders[0], spec.tables.orders[1]);
      setClassState(els.outbox, spec.tables.outbox[0], spec.tables.outbox[1]);
      setClassState(els.bind, spec.bind, false);

      setEdgeState(els.pWrite, 'oi-ob-arr', spec.edges.write);
      setEdgeState(els.pRead, 'oi-ob-arr', spec.edges.read);
      setEdgeState(els.pPub, 'oi-ob-arr', spec.edges.pub);
      setEdgeState(els.pAck, 'oi-ob-arr', spec.edges.ack);
      setEdgeState(els.pMark, 'oi-ob-arr', spec.edges.mark);

      setPillState(els.lblWrite, spec.edges.write, !!spec.edges.write);
      setPillState(els.lblRead, spec.edges.read, !!spec.edges.read);
      setPillState(els.lblPub, spec.edges.pub, !!spec.edges.pub);
      setPillState(els.lblAck, spec.edges.ack, !!spec.edges.ack);
      setPillState(els.lblMark, spec.edges.mark, !!spec.edges.mark);

      if (retryNoteEl) {
        retryNoteEl.classList.toggle('is-visible', !!spec.retryNote);
      }

      if (statusEl) {
        statusEl.className = 'oi-mech-status';
        if (spec.tone === 'ok' || spec.tone === 'warn') {
          statusEl.classList.add('is-' + spec.tone);
        }
        statusEl.textContent = spec.status;
      }

      if (syncControls) {
        syncControls(spec.step, spec.tone);
      }

      anim.play(orbEl, spec.orbs, triggerAnim);
    }

    syncControls = bindStepControls(stageEl, listEl, applyStep);
    applyStep(1, false);
  }

  function initInboxMechanism() {
    var stageEl = document.getElementById('oi-mech-stage-inbox');
    var listEl = document.querySelector('[data-oi-mech-list="inbox"]');
    var statusEl = document.getElementById('oi-ib-status');
    var orbAEl = document.getElementById('oi-ib-orb-a');
    var orbBEl = document.getElementById('oi-ib-orb-b');
    if (!stageEl || !listEl) return;

    var animA = createOrbAnimator();
    var animB = createOrbAnimator();
    var els = {
      broker: document.getElementById('oi-ib-broker'),
      svc: document.getElementById('oi-ib-svc'),
      tx: document.getElementById('oi-ib-tx'),
      inbox: document.getElementById('oi-ib-inbox'),
      shipments: document.getElementById('oi-ib-shipments'),
      skipbox: document.getElementById('oi-ib-skipbox'),
      pDeliver: document.getElementById('oi-ib-p-deliver'),
      pAck: document.getElementById('oi-ib-p-ack'),
      pEnter: document.getElementById('oi-ib-p-enter'),
      pShip: document.getElementById('oi-ib-p-ship'),
      pSkip: document.getElementById('oi-ib-p-skip'),
      pCommit: document.getElementById('oi-ib-p-commit'),
      lblDeliver: document.getElementById('oi-ib-lbl-deliver'),
      lblAck: document.getElementById('oi-ib-lbl-ack'),
      lblEnter: document.getElementById('oi-ib-lbl-enter'),
      lblShip: document.getElementById('oi-ib-lbl-ship'),
      lblSkip: document.getElementById('oi-ib-lbl-skip'),
      lblCommit: document.getElementById('oi-ib-lbl-commit')
    };

    var syncControls = null;

    function applyStep(stepNum, triggerAnim) {
      var spec = INBOX_STEPS[Math.max(0, Math.min(INBOX_STEPS.length - 1, stepNum - 1))];
      Object.keys(spec.texts).forEach(function (id) {
        setText(id, spec.texts[id]);
      });

      setClassState(els.broker, spec.nodes.broker[0], spec.nodes.broker[1]);
      setClassState(els.svc, spec.nodes.svc[0], spec.nodes.svc[1]);
      setClassState(els.tx, spec.tx[0], spec.tx[1]);
      setClassState(els.inbox, spec.tables.inbox[0], spec.tables.inbox[1]);
      setClassState(els.shipments, spec.tables.shipments[0], spec.tables.shipments[1]);
      setClassState(els.skipbox, spec.tables.skipbox[0], spec.tables.skipbox[1]);

      setEdgeState(els.pDeliver, 'oi-ib-arr', spec.edges.deliver);
      setEdgeState(els.pAck, 'oi-ib-arr', spec.edges.ack);
      setEdgeState(els.pEnter, 'oi-ib-arr', spec.edges.enter);
      setEdgeState(els.pShip, 'oi-ib-arr', spec.edges.ship);
      setEdgeState(els.pSkip, 'oi-ib-arr', spec.edges.skip);
      setEdgeState(els.pCommit, 'oi-ib-arr', spec.edges.commit);

      setPillState(els.lblDeliver, spec.edges.deliver, !!spec.edges.deliver);
      setPillState(els.lblAck, spec.edges.ack, !!spec.edges.ack);
      setPillState(els.lblEnter, spec.edges.enter, !!spec.edges.enter);
      setPillState(els.lblShip, spec.edges.ship, !!spec.edges.ship);
      setPillState(els.lblSkip, spec.edges.skip, !!spec.edges.skip);
      setPillState(els.lblCommit, spec.edges.commit, !!spec.edges.commit);

      if (statusEl) {
        statusEl.className = 'oi-mech-status';
        if (spec.tone === 'ok' || spec.tone === 'warn') {
          statusEl.classList.add('is-' + spec.tone);
        }
        statusEl.textContent = spec.status;
      }

      if (syncControls) {
        syncControls(spec.step, spec.tone);
      }

      animA.play(orbAEl, spec.orbA, triggerAnim);
      animB.play(orbBEl, spec.orbB, triggerAnim);
    }

    syncControls = bindStepControls(stageEl, listEl, applyStep);
    applyStep(1, false);
  }

  initOutboxMechanism();
  initInboxMechanism();
})(window);
