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
      status: '1. 同交易原子寫入：orders 更新與 outbox 事件在同一筆 Order TX 內寫入。',
      texts: {
        'oi-ob-tx-badge': 'ACTIVE TX',
        'oi-ob-orders-val': 'PAID*',
        'oi-ob-bind-txt': '同一交易 · 同成同退',
        'oi-ob-outbox-val': '+PENDING*',
        'oi-ob-relay-sub': '不可見未提交',
        'oi-ob-target-sub': '待機',
        'oi-ob-target-tag': '尚未呼叫'
      },
      nodes: { svc: ['accent', false], relay: ['', true], target: ['', true] },
      tx: ['accent', false],
      tables: { orders: ['accent', false], outbox: ['accent', false] },
      bind: 'accent',
      edges: { write: 'accent', read: '', call: '', res: '', mark: '' },
      retryNote: false,
      orbs: [{ pathId: 'oi-ob-p-write', tone: 'accent' }]
    },
    {
      step: 2,
      tone: 'ok',
      status: '2. 成敗完全綁定：共用同一個 DB 提交點（同成同退），訂單更新與待發通知完全一致。',
      texts: {
        'oi-ob-tx-badge': 'COMMIT ✓',
        'oi-ob-orders-val': 'PAID ✓',
        'oi-ob-bind-txt': '🔗 同提交 · 零裂縫',
        'oi-ob-outbox-val': 'PENDING ✓',
        'oi-ob-relay-sub': '可讀取已提交',
        'oi-ob-target-sub': '待機',
        'oi-ob-target-tag': '尚未呼叫'
      },
      nodes: { svc: ['ok', false], relay: ['', false], target: ['', true] },
      tx: ['ok', false],
      tables: { orders: ['ok', false], outbox: ['ok', false] },
      bind: 'ok',
      edges: { write: 'ok', read: '', call: '', res: '', mark: '' },
      retryNote: false,
      orbs: []
    },
    {
      step: 3,
      tone: 'accent',
      status: '3. 非同步呼叫 API：Relay 讀取已提交紀錄呼叫 POST /shipments，確認前 outbox 仍保留不漏發。',
      texts: {
        'oi-ob-tx-badge': 'COMMIT ✓',
        'oi-ob-orders-val': 'PAID ✓',
        'oi-ob-bind-txt': '🔗 同提交 · 零裂縫',
        'oi-ob-outbox-val': 'PENDING',
        'oi-ob-relay-sub': '只讀 Committed',
        'oi-ob-target-sub': 'POST /shipments',
        'oi-ob-target-tag': '處理中 · 不漏傳'
      },
      nodes: { svc: ['', true], relay: ['accent', false], target: ['accent', false] },
      tx: ['ok', false],
      tables: { orders: ['ok', true], outbox: ['accent', false] },
      bind: 'ok',
      edges: { write: '', read: 'accent', call: 'accent', res: '', mark: '' },
      retryNote: false,
      orbs: [
        { pathId: 'oi-ob-p-read', tone: 'accent' },
        { pathId: 'oi-ob-p-call', tone: 'accent' }
      ]
    },
    {
      step: 4,
      tone: 'warn',
      status: '4. 收到 200 OK 後更新進度（At-Least-Once）：收到 200 OK 後才標記 SENT（或推進 CDC Offset）；若更新進度前中斷，重啟會安全重試。',
      texts: {
        'oi-ob-tx-badge': 'COMMIT ✓',
        'oi-ob-orders-val': 'PAID ✓',
        'oi-ob-bind-txt': '🔗 同提交 · 零裂縫',
        'oi-ob-outbox-val': 'SENT ✓',
        'oi-ob-relay-sub': '更新進度',
        'oi-ob-target-sub': '回傳 200 OK ✓',
        'oi-ob-target-tag': '可能重試 → 至少一次'
      },
      nodes: { svc: ['', true], relay: ['ok', false], target: ['ok', false] },
      tx: ['ok', false],
      tables: { orders: ['ok', true], outbox: ['ok', false] },
      bind: 'ok',
      edges: { write: '', read: '', call: '', res: 'ok', mark: 'ok' },
      retryNote: true,
      orbs: [
        { pathId: 'oi-ob-p-res', tone: 'ok' },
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
      status: '1. 接收 HTTP 請求：出貨服務收到 Relay 呼叫 POST /shipments (evt-001)（可能是首次，也可能是逾時重試）。',
      texts: {
        'oi-ib-caller-sub': 'POST · evt-001',
        'oi-ib-caller-tag': '含可能重試',
        'oi-ib-svc-status': '收到 evt-001',
        'oi-ib-tx-badge': '待機',
        'oi-ib-inbox-val': '尚未檢查',
        'oi-ib-ship-val': '尚未開單',
        'oi-ib-ship-cnt': '×0',
        'oi-ib-skip-cnt': '待機'
      },
      nodes: { caller: ['accent', false], svc: ['accent', false] },
      tx: ['', true],
      tables: { inbox: ['', true], shipments: ['', true], skipbox: ['', true] },
      edges: { req: 'accent', res: '', enter: '', ship: '', skip: '', commit: '' },
      orbA: [{ pathId: 'oi-ib-p-req', tone: 'accent' }],
      orbB: []
    },
    {
      step: 2,
      tone: 'accent',
      status: '2. 原子寫入去重鍵（Deduplication Gate）：在 Shipping TX 內先寫入 inbox_messages 複合主鍵，辨識是否已處理過。',
      texts: {
        'oi-ib-caller-sub': '等待 200 OK',
        'oi-ib-caller-tag': '含可能重試',
        'oi-ib-svc-status': '開啟 Local TX',
        'oi-ib-tx-badge': 'ACTIVE TX',
        'oi-ib-inbox-val': 'INSERT 主鍵去重',
        'oi-ib-ship-val': '等待檢查結果',
        'oi-ib-ship-cnt': '×0',
        'oi-ib-skip-cnt': '待機'
      },
      nodes: { caller: ['', true], svc: ['accent', false] },
      tx: ['accent', false],
      tables: { inbox: ['accent', false], shipments: ['', true], skipbox: ['', true] },
      edges: { req: '', res: '', enter: 'accent', ship: '', skip: '', commit: '' },
      orbA: [{ pathId: 'oi-ib-p-enter', tone: 'accent' }],
      orbB: []
    },
    {
      step: 3,
      tone: 'ok',
      status: '3. 條件開單與去重：首次 INSERT OK 才開單（×1）；重試撞上 PK 衝突則直接略過開單（Bypass）。',
      texts: {
        'oi-ib-caller-sub': '等待 200 OK',
        'oi-ib-caller-tag': '等待提交確認',
        'oi-ib-svc-status': '條件寫入完成',
        'oi-ib-tx-badge': 'ACTIVE TX',
        'oi-ib-inbox-val': '首次 OK · 重試衝突',
        'oi-ib-ship-val': 'SHP-101 ✓',
        'oi-ib-ship-cnt': '出貨 ×1 ✓',
        'oi-ib-skip-cnt': '仍維持 ×1'
      },
      nodes: { caller: ['', true], svc: ['ok', false] },
      tx: ['ok', false],
      tables: { inbox: ['ok', false], shipments: ['ok', false], skipbox: ['warn', false] },
      edges: { req: '', res: '', enter: '', ship: 'ok', skip: 'warn', commit: '' },
      orbA: [{ pathId: 'oi-ib-p-ship', tone: 'ok' }],
      orbB: [{ pathId: 'oi-ib-p-skip', tone: 'warn' }]
    },
    {
      step: 4,
      tone: 'ok',
      status: '4. COMMIT 後回 200 OK（Effectively-Once）：就算回應遺失觸發重試，唯一鍵也會攔截，永遠精準出貨 ×1。',
      texts: {
        'oi-ib-caller-sub': '收到 200 OK ✓',
        'oi-ib-caller-tag': '更新投遞進度',
        'oi-ib-svc-status': '回傳 200 OK ✓',
        'oi-ib-tx-badge': 'COMMIT ✓',
        'oi-ib-inbox-val': '已寫入 ✓',
        'oi-ib-ship-val': 'SHP-101 ✓',
        'oi-ib-ship-cnt': '永遠 ×1 ✓',
        'oi-ib-skip-cnt': '仍維持 ×1'
      },
      nodes: { caller: ['ok', false], svc: ['ok', false] },
      tx: ['ok', false],
      tables: { inbox: ['ok', false], shipments: ['ok', false], skipbox: ['ok', false] },
      edges: { req: '', res: 'ok', enter: '', ship: '', skip: '', commit: 'ok' },
      orbA: [
        { pathId: 'oi-ib-p-commit', tone: 'ok' },
        { pathId: 'oi-ib-p-res', tone: 'ok' }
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
      target: document.getElementById('oi-ob-target'),
      pWrite: document.getElementById('oi-ob-p-write'),
      pRead: document.getElementById('oi-ob-p-read'),
      pCall: document.getElementById('oi-ob-p-call'),
      pRes: document.getElementById('oi-ob-p-res'),
      pMark: document.getElementById('oi-ob-p-mark'),
      lblWrite: document.getElementById('oi-ob-lbl-write'),
      lblRead: document.getElementById('oi-ob-lbl-read'),
      lblCall: document.getElementById('oi-ob-lbl-call'),
      lblRes: document.getElementById('oi-ob-lbl-res'),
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
      setClassState(els.target, spec.nodes.target[0], spec.nodes.target[1]);
      setClassState(els.tx, spec.tx[0], spec.tx[1]);
      setClassState(els.orders, spec.tables.orders[0], spec.tables.orders[1]);
      setClassState(els.outbox, spec.tables.outbox[0], spec.tables.outbox[1]);
      setClassState(els.bind, spec.bind, false);

      setEdgeState(els.pWrite, 'oi-ob-arr', spec.edges.write);
      setEdgeState(els.pRead, 'oi-ob-arr', spec.edges.read);
      setEdgeState(els.pCall, 'oi-ob-arr', spec.edges.call);
      setEdgeState(els.pRes, 'oi-ob-arr', spec.edges.res);
      setEdgeState(els.pMark, 'oi-ob-arr', spec.edges.mark);

      setPillState(els.lblWrite, spec.edges.write, !!spec.edges.write);
      setPillState(els.lblRead, spec.edges.read, !!spec.edges.read);
      setPillState(els.lblCall, spec.edges.call, !!spec.edges.call);
      setPillState(els.lblRes, spec.edges.res, !!spec.edges.res);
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
      caller: document.getElementById('oi-ib-caller'),
      svc: document.getElementById('oi-ib-svc'),
      tx: document.getElementById('oi-ib-tx'),
      inbox: document.getElementById('oi-ib-inbox'),
      shipments: document.getElementById('oi-ib-shipments'),
      skipbox: document.getElementById('oi-ib-skipbox'),
      pReq: document.getElementById('oi-ib-p-req'),
      pRes: document.getElementById('oi-ib-p-res'),
      pEnter: document.getElementById('oi-ib-p-enter'),
      pShip: document.getElementById('oi-ib-p-ship'),
      pSkip: document.getElementById('oi-ib-p-skip'),
      pCommit: document.getElementById('oi-ib-p-commit'),
      lblReq: document.getElementById('oi-ib-lbl-req'),
      lblRes: document.getElementById('oi-ib-lbl-res'),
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

      setClassState(els.caller, spec.nodes.caller[0], spec.nodes.caller[1]);
      setClassState(els.svc, spec.nodes.svc[0], spec.nodes.svc[1]);
      setClassState(els.tx, spec.tx[0], spec.tx[1]);
      setClassState(els.inbox, spec.tables.inbox[0], spec.tables.inbox[1]);
      setClassState(els.shipments, spec.tables.shipments[0], spec.tables.shipments[1]);
      setClassState(els.skipbox, spec.tables.skipbox[0], spec.tables.skipbox[1]);

      setEdgeState(els.pReq, 'oi-ib-arr', spec.edges.req);
      setEdgeState(els.pRes, 'oi-ib-arr', spec.edges.res);
      setEdgeState(els.pEnter, 'oi-ib-arr', spec.edges.enter);
      setEdgeState(els.pShip, 'oi-ib-arr', spec.edges.ship);
      setEdgeState(els.pSkip, 'oi-ib-arr', spec.edges.skip);
      setEdgeState(els.pCommit, 'oi-ib-arr', spec.edges.commit);

      setPillState(els.lblReq, spec.edges.req, !!spec.edges.req);
      setPillState(els.lblRes, spec.edges.res, !!spec.edges.res);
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
