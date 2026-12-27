/* =========================================================
   面试卡片 · 应用逻辑
   目标：点击抽卡 → 翻面 → 评级 → 经验/连击/打 Boss
   ========================================================= */
(function () {
  'use strict';

  /* ---------- 数据 ---------- */
  var DECK = window.DECK || { modules: [], cards: [] };
  var MODS = DECK.modules || [];
  var CARDS = (DECK.cards || []).slice();
  var BY_ID = {};
  var MOD_OF = {};
  CARDS.forEach(function (c) { BY_ID[c.id] = c; });
  MODS.forEach(function (m) { MOD_OF[m.id] = m; });

  var KEY = 'mjk.cards.v1';
  var DAY = 86400000;
  var GOAL = 3;
  var GAIN = { 0: 10, 1: 18, 2: 30 };
  var GNAME = { 0: '不会', 1: '模糊', 2: '会了' };
  var BOX_DAYS = [0, 1, 3, 7, 21, 60];
  var LEVELS = [
    { exp: 0, title: '炼气' }, { exp: 120, title: '筑基' }, { exp: 320, title: '金丹' },
    { exp: 640, title: '元婴' }, { exp: 1100, title: '化神' }, { exp: 1700, title: '炼虚' },
    { exp: 2500, title: '合体' }, { exp: 3500, title: '大乘' }, { exp: 4800, title: '渡劫' },
    { exp: 6500, title: '飞升' }
  ];
  var BOSSES = [
    { name: '幻觉怪', avatar: '👹' }, { name: '循环鬼', avatar: '🌀' },
    { name: '上下文妖', avatar: '🫧' }, { name: '成本兽', avatar: '💸' },
    { name: '注入狐', avatar: '🦊' }, { name: '遗忘灵', avatar: '👻' },
    { name: '漂移魔', avatar: '🌫️' }
  ];
  var LOOT = [
    '斩获「一页上下文」×1', '拾得「温度调节符」×1', '获得「工具调用令」×1',
    '掉落「检索之眼」×1', '获得「护栏碎片」×1', '拾得「Token 碎银」×1'
  ];

  /* ---------- 工具 ---------- */
  function $(id) { return document.getElementById(id); }
  function pad(n) { return n < 10 ? '0' + n : '' + n; }
  function dkey(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function todayKey() { return dkey(new Date()); }
  function keyToDate(k) { var p = k.split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function shiftKey(k, n) { var d = keyToDate(k); d.setDate(d.getDate() + n); return dkey(d); }
  function dueStamp(k) { return keyToDate(k).getTime() + 20 * 3600 * 1000; }
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }
  function fmt(md) {
    return String(md).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/`([^`]+)`/g, '<code>$1</code>');
  }
  function clamp(n, a, b) { return Math.max(a, Math.min(b, n)); }

  /* 与 style.css 手机布局的媒体查询保持一致 */
  var MOBILE_Q = '(max-width: 640px), (max-height: 560px)';
  function isMobileLayout() {
    return !!(window.matchMedia && window.matchMedia(MOBILE_Q).matches);
  }
  function reducedMotion() {
    return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }
  function scrollToCardTop() {
    if (!isMobileLayout()) return;
    var top = el.cardWrap.getBoundingClientRect().top + (window.pageYOffset || window.scrollY || 0);
    var pad = parseFloat(getComputedStyle(document.body).paddingTop) || 0;
    window.scrollTo({ top: Math.max(0, top - pad - 8), behavior: reducedMotion() ? 'auto' : 'smooth' });
  }

  /* ---------- 状态 ---------- */
  function fresh() {
    return { v: 1, exp: 0, streak: 0, souls: 0, days: {}, cards: {}, lastCheck: null };
  }
  var S = load();

  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (!raw) return fresh();
      var o = JSON.parse(raw);
      var base = fresh();
      for (var k in base) if (!(k in o)) o[k] = base[k];
      return o;
    } catch (e) { return fresh(); }
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* 隐私模式忽略 */ }
  }

  function dayOf(k) {
    if (!S.days[k]) S.days[k] = { count: 0, won: false, exp: 0 };
    return S.days[k];
  }
  function cardState(id) {
    if (!S.cards[id]) S.cards[id] = { seen: 0, box: 0, due: 0, last: 0, right: 0, wrong: 0, lastGrade: null };
    return S.cards[id];
  }
  function levelOf(exp) {
    var idx = 0;
    for (var i = 0; i < LEVELS.length; i++) if (exp >= LEVELS[i].exp) idx = i;
    var cur = LEVELS[idx].exp;
    var next = idx + 1 < LEVELS.length ? LEVELS[idx + 1].exp : cur + 3000;
    return { idx: idx, title: LEVELS[idx].title, cur: cur, next: next, pct: clamp((exp - cur) / (next - cur), 0, 1) };
  }

  /* ---------- DOM ---------- */
  var el = {
    lvBadge: $('lvBadge'), lvTitle: $('lvTitle'), expText: $('expText'), expFill: $('expFill'),
    streak: $('streak'), todayCount: $('todayCount'), souls: $('souls'),
    bossBar: $('bossBar'), bossName: $('bossName'), bossAvatar: $('bossAvatar'),
    bossHp: $('bossHp'), bossState: $('bossState'), bossTip: $('bossTip'),
    chips: $('chips'), reviewCount: $('reviewCount'),
    card: $('card'), cardWrap: $('cardWrap'),
    fMod: $('fMod'), fId: $('fId'), fQ: $('fQ'), fLead: $('fLead'), fHint: $('fHint'), fMark: $('fMark'),
    hintBtn: $('hintBtn'), backInner: $('backInner'), scrollFade: $('scrollFade'),
    controls: $('controls'), drawBtn: $('drawBtn'),
    drawer: $('drawer'), drawerMask: $('drawerMask'), drawerList: $('drawerList'),
    drawerSub: $('drawerSub'), searchInput: $('searchInput'), drawerTabs: $('drawerTabs'),
    weekStrip: $('weekStrip'),
    modalMask: $('modalMask'), mIcon: $('mIcon'), mTitle: $('mTitle'), mBody: $('mBody'), mActions: $('mActions'),
    toastStack: $('toastStack'), fx: $('fx')
  };

  var activeMod = 'all';
  var current = null;
  var flipped = false;
  var drawerFilter = 'all';
  var navStack = [], navIdx = -1;
  var autoTimer = null;
  var modalOpen = false;
  var modalAdvance = false;

  /* ---------- 初始化 ---------- */
  function init() {
    if (!CARDS.length) {
      el.fQ.textContent = '题库还没有生成';
      el.fLead.textContent = '请先在项目根目录运行：node build.mjs';
      return;
    }
    settleMissed();
    renderChips();
    renderHud();
    renderBoss();
    el.reviewCount.textContent = CARDS.length;
    bind();
    showCard(pickCard());
  }

  /* ---------- 结算：昨天有没有偷懒 ---------- */
  function settleMissed() {
    var t = todayKey();
    if (!S.lastCheck) { S.lastCheck = t; save(); return; }
    if (S.lastCheck === t) return;

    var missed = [];
    var cur = S.lastCheck;
    var guard = 0;
    while (guard++ < 400) {
      cur = shiftKey(cur, 1);
      if (cur >= t) break;
      var d = S.days[cur];
      if (!d || d.count < GOAL) missed.push(cur);
    }
    S.lastCheck = t;

    if (missed.length) {
      S.streak = 0;
      S.souls = (S.souls || 0) + missed.length;
      S.exp = Math.max(0, (S.exp || 0) - 15 * missed.length);
      save();
      var list = missed.slice(-5).map(function (k) {
        return '<p>· ' + k.slice(5) + ' 只背了 ' + ((S.days[k] && S.days[k].count) || 0) + ' 张</p>';
      }).join('');
      setTimeout(function () {
        openModal({
          icon: '🌑', title: '心魔入体',
          body: '<p>你断更了 <b>' + missed.length + '</b> 天，连击清零，经验 −' + (15 * missed.length) + '。</p>' +
            '<p style="color:#948875;font-size:12px">最近几天：</p>' + list +
            '<p style="margin-top:10px">从今天开始补回来：连击 7 天，心魔尽散。</p>',
          actions: [{ label: '今日补上', primary: true, onClick: closeModal }]
        });
      }, 400);
    } else {
      save();
    }
  }

  /* ---------- HUD ---------- */
  function renderHud() {
    var lv = levelOf(S.exp);
    el.lvBadge.textContent = 'Lv.' + (lv.idx + 1);
    el.lvTitle.textContent = lv.title;
    el.expText.textContent = S.exp + ' / ' + lv.next;
    el.expFill.style.width = (lv.pct * 100).toFixed(1) + '%';
    el.streak.textContent = S.streak || 0;
    el.todayCount.textContent = dayOf(todayKey()).count;
    el.souls.textContent = S.souls || 0;
    document.documentElement.style.setProperty('--accent', current && MOD_OF[current.mod] ? MOD_OF[current.mod].color : '#a5382a');
  }

  function renderChips() {
    var html = '<button class="chip on" data-mod="all">全部<span class="cnt"> · ' + CARDS.length + '</span></button>';
    MODS.forEach(function (m) {
      var n = CARDS.filter(function (c) { return c.mod === m.id; }).length;
      if (!n) return;
      html += '<button class="chip" data-mod="' + m.id + '">' +
        '<span class="dot" style="background:' + m.color + '"></span>' + esc(m.name) + '<span class="cnt"> · ' + n + '</span></button>';
    });
    el.chips.innerHTML = html;
    el.chips.querySelectorAll('.chip').forEach(function (b) {
      b.addEventListener('click', function () {
        el.chips.querySelectorAll('.chip').forEach(function (x) { x.classList.remove('on'); });
        b.classList.add('on');
        activeMod = b.getAttribute('data-mod');
        showCard(pickCard());
      });
    });
  }

  function bossOfDay() {
    var k = todayKey(), h = 0;
    for (var i = 0; i < k.length; i++) h = (h * 31 + k.charCodeAt(i)) % 9973;
    return BOSSES[h % BOSSES.length];
  }

  function renderBoss() {
    var b = bossOfDay();
    var d = dayOf(todayKey());
    var hits = Math.min(d.count, GOAL);
    el.bossName.textContent = b.name;
    el.bossAvatar.textContent = b.avatar;
    el.bossHp.querySelectorAll('i').forEach(function (i, idx) {
      i.classList.toggle('hit', idx < hits);
    });
    if (d.won) {
      el.bossBar.classList.add('defeated');
      el.bossState.textContent = '已通关';
      el.bossTip.textContent = '今日已通关 · 继续背可加练 +5/张';
    } else {
      el.bossBar.classList.remove('defeated');
      el.bossState.textContent = '未通关';
      el.bossTip.textContent = '再背 ' + (GOAL - hits) + ' 张，今日通关';
    }
  }

  /* ---------- 抽卡 ---------- */
  function pool() {
    return CARDS.filter(function (c) { return activeMod === 'all' || c.mod === activeMod; });
  }

  function pickCard() {
    var p = pool();
    if (!p.length) return CARDS[0];
    var now = Date.now();
    var due = p.filter(function (c) { var s = S.cards[c.id]; return s && s.seen && s.due && s.due <= now; });
    var fresh = p.filter(function (c) { return !S.cards[c.id] || !S.cards[c.id].seen; });
    var pick = null, r = Math.random();
    if (due.length && (r < 0.62 || !fresh.length)) pick = due[Math.floor(Math.random() * due.length)];
    else if (fresh.length) pick = fresh[Math.floor(Math.random() * fresh.length)];
    else {
      var sorted = p.slice().sort(function (a, b) {
        var sa = S.cards[a.id] || {}, sb = S.cards[b.id] || {};
        return (sa.last || 0) - (sb.last || 0);
      });
      pick = sorted[0];
    }
    if (current && pick.id === current.id && p.length > 1) {
      var alt = p.filter(function (c) { return c.id !== current.id; });
      pick = alt[Math.floor(Math.random() * alt.length)];
    }
    return pick;
  }

  function showCard(card, opts) {
    if (!card) return;
    opts = opts || {};
    clearTimeout(autoTimer);

    el.cardWrap.classList.add('swap');
    setTimeout(function () {
      current = card;
      flipped = false;
      el.card.classList.remove('is-flipped');
      el.cardWrap.classList.remove('swap');
      paint(card);
      setGradeEnabled(false);
      renderHud();

      if (opts.record !== false) {
        navStack = navStack.slice(0, navIdx + 1);
        navStack.push(card.id);
        navIdx = navStack.length - 1;
      }
      if (isMobileLayout()) window.scrollTo(0, 0);
    }, opts.instant ? 0 : 180);
  }

  function paint(card) {
    var m = MOD_OF[card.mod] || { name: card.mod, color: '#a5382a' };
    document.documentElement.style.setProperty('--accent', m.color);

    el.fMod.textContent = card.mod + ' · ' + m.name;
    el.fMod.style.color = m.color;
    el.fMod.style.borderColor = m.color;
    el.fId.textContent = card.id;
    el.fMark.textContent = card.id.replace(/^[A-Z]/, '');
    el.fQ.textContent = card.t;
    el.fLead.textContent = card.lead || '';
    el.fHint.hidden = true;
    el.fHint.innerHTML = '';
    el.hintBtn.hidden = !(card.mnemonic && card.mnemonic.line);

    /* 背面 */
    var h = '';
    h += '<div class="bk-top">' +
      '<span class="modtag" style="color:' + m.color + ';border-color:' + m.color + '">' + card.mod + ' · ' + esc(m.name) + '</span>' +
      '<span style="font-family:var(--mono)">' + card.id + '</span>' +
      '<span style="margin-left:auto">' + esc(card.src || '') + '</span></div>';

    if (card.fable && card.fable.text) {
      h += '<div class="fable"><h3>' + esc(card.fable.title || '寓言') + '</h3>' +
        '<p>' + esc(card.fable.text) + '</p>' +
        (card.fable.moral ? '<div class="moral">' + esc(card.fable.moral) + '</div>' : '') + '</div>';
    }

    if (card.mnemonic) {
      var mn = card.mnemonic;
      h += '<div class="mn"><div class="mn-line">' + esc(mn.line) + '</div>';
      if (mn.sub) h += '<div class="mn-sub">' + esc(mn.sub) + '</div>';
      h += '<ul class="mn-points">';
      (mn.points || []).forEach(function (p) {
        h += '<li><b>' + esc(p.k) + '</b><span>' + fmt(p.v) + '</span></li>';
      });
      h += '</ul></div>';
    }

    if (card.body && card.body.length) {
      h += '<div class="detail">';
      card.body.forEach(function (p) { h += '<p>' + fmt(p) + '</p>'; });
      h += '</div>';
    }

    if (card.qa && card.qa.length) {
      h += '<div class="qa"><h4 class="sec-title">面试追问</h4>';
      card.qa.forEach(function (q, i) {
        h += '<details' + (i === 0 ? ' open' : '') + '><summary>' + esc(q.q) + '</summary><p>' + fmt(q.a) + '</p></details>';
      });
      h += '</div>';
    }

    if (card.trap) {
      h += '<div class="trap"><b>坑</b>' + fmt(card.trap) + '</div>';
    }

    if (card.gold) {
      h += '<div class="gold"><b>面试金句</b>' + fmt(card.gold) + '</div>';
    }

    h += '<div class="flip-tip back-tip">轻点卡片 · 翻回题面</div>';

    el.backInner.innerHTML = h;
    el.backInner.scrollTop = 0;
    requestAnimationFrame(updateFade);
  }

  function updateFade() {
    var box = el.backInner;
    if (!box || !el.scrollFade) return;
    var atBottom = box.scrollTop + box.clientHeight >= box.scrollHeight - 10;
    var noScroll = box.scrollHeight <= box.clientHeight + 4;
    var showFade = flipped && !atBottom && !noScroll;
    el.scrollFade.classList.toggle('off', !showFade);
  }

  /* ---------- 翻面 ---------- */
  function flip() {
    if (!current) return;
    flipped = !flipped;
    el.card.classList.toggle('is-flipped', flipped);
    if (flipped) {
      setGradeEnabled(true);
      setTimeout(updateFade, 320);
      el.controls.classList.add('armed');
      setTimeout(function () { el.controls.classList.remove('armed'); }, 1200);
    } else {
      setGradeEnabled(false);
    }
    if (isMobileLayout()) setTimeout(scrollToCardTop, 30);
  }

  function setGradeEnabled(on) {
    el.controls.querySelectorAll('.grade').forEach(function (b) { b.disabled = !on; });
  }

  /* ---------- 评级 ---------- */
  function grade(g) {
    if (!current || !flipped) { toast('先翻面再评级'); return; }
    clearTimeout(autoTimer);

    var id = current.id;
    var st = cardState(id);
    var today = todayKey();
    var day = dayOf(today);
    var isNew = !st.seen;

    st.seen += 1;
    st.last = Date.now();
    st.lastGrade = g;
    if (g === 0) { st.wrong += 1; st.box = 1; }
    else if (g === 1) { st.box = Math.max(2, st.box || 0); }
    else { st.box = Math.min(5, (st.box || 0) + 1); st.right += 1; }
    var wait = g === 0 ? 1 : BOX_DAYS[st.box] || 1;
    st.due = dueStamp(shiftKey(today, wait));

    var gain = GAIN[g];
    var extra = 0;
    if (day.won) extra = 5;

    S.exp += gain + extra;
    day.count += 1;
    day.exp += gain + extra;
    S.lastCheck = today;

    var lvBefore = levelOf(S.exp - gain - extra).idx;

    /* 通关判定 */
    var justWon = false;
    if (!day.won && day.count >= GOAL) {
      day.won = true;
      justWon = true;
      S.streak = (S.streak || 0) + 1;
      var bonus = 30 + 10 * Math.min(S.streak, 5);
      S.exp += bonus;
      day.exp += bonus;
      day.bonus = bonus;
    }

    save();
    renderHud();
    renderBoss();
    damage(gain);

    var lvAfter = levelOf(S.exp).idx;

    if (justWon) {
      setTimeout(function () { victory(); }, 420);
    } else if (lvAfter > lvBefore) {
      setTimeout(function () { levelUp(lvAfter); }, 380);
    } else {
      toast((g === 2 ? '会了 +' : g === 1 ? '模糊 +' : '不会 +') + gain + (extra ? '（加练 +' + extra + '）' : ''), g === 2 ? 'gold' : '');
      autoTimer = setTimeout(function () { showCard(pickCard()); }, 1000);
    }
  }

  function damage(n) {
    el.bossBar.classList.remove('hit');
    void el.bossBar.offsetWidth;
    el.bossBar.classList.add('hit');
    var d = document.createElement('div');
    d.className = 'dmg';
    d.textContent = '-' + n;
    var r = el.bossBar.getBoundingClientRect();
    d.style.left = (r.left + r.width * (0.35 + Math.random() * 0.3)) + 'px';
    d.style.top = (r.top + 6) + 'px';
    d.style.position = 'fixed';
    el.fx.appendChild(d);
    setTimeout(function () { d.remove(); }, 1000);
  }

  function confetti() {
    var colors = ['#a5382a', '#a97b21', '#3f6b52', '#2f4f6f', '#5b4470', '#c0624f'];
    for (var i = 0; i < 36; i++) {
      var s = document.createElement('span');
      s.className = 'confetti';
      s.style.left = Math.random() * 100 + 'vw';
      s.style.top = '-20px';
      s.style.background = colors[i % colors.length];
      s.style.setProperty('--dx', (Math.random() * 240 - 120) + 'px');
      s.style.setProperty('--rot', (Math.random() * 900 - 450) + 'deg');
      s.style.animationDelay = (Math.random() * 0.35) + 's';
      s.style.animationDuration = (1.2 + Math.random() * 0.9) + 's';
      el.fx.appendChild(s);
      (function (node) { setTimeout(function () { node.remove(); }, 2600); })(s);
    }
  }

  /* ---------- 通关 / 升级 ---------- */
  function victory() {
    confetti();
    var day = dayOf(todayKey());
    var lv = levelOf(S.exp);
    openModal({
      icon: '⚔️',
      title: '今日通关 · ' + bossOfDay().name + ' 已伏诛',
      body: '<p>今日背了 <b>' + day.count + '</b> 张卡，连击 <b>' + S.streak + '</b> 天。</p>' +
        '<div class="reward">' +
        '<div><b>+' + (day.bonus || 40) + '</b><span>通关奖励</span></div>' +
        '<div><b>' + S.exp + '</b><span>总经验</span></div>' +
        '<div><b>' + lv.title + '</b><span>当前境界</span></div>' +
        '</div>' +
        '<p style="text-align:center;color:#a97b21;font-size:12px">' + LOOT[Math.floor(Math.random() * LOOT.length)] + '</p>' +
        (S.souls > 0 ? '<p style="font-size:12px;color:#948875;text-align:center;margin-top:6px">连击 7 天可净化全部心魔</p>' : ''),
      advance: true,
      actions: [{ label: '继续加练', primary: true, onClick: closeModal }]
    });
  }

  function levelUp(idx) {
    confetti();
    openModal({
      icon: '✨',
      title: '境界突破 · ' + LEVELS[idx].title,
      body: '<p>经验达到 <b>' + S.exp + '</b>，你已踏入「' + LEVELS[idx].title + '」。</p>' +
        '<p style="font-size:12px;color:#948875">境界只是记录，真正涨的是你能在面试里讲出来的东西。</p>',
      advance: true,
      actions: [{ label: '继续背', primary: true, onClick: closeModal }]
    });
  }

  /* ---------- 卡库 ---------- */
  function statusOf(c) {
    var s = S.cards[c.id];
    if (!s || !s.seen) return 'new';
    if (s.due && s.due <= Date.now()) return 'due';
    if (s.lastGrade === 0) return 'wrong';
    return 'seen';
  }

  function openDrawer() {
    el.drawer.hidden = false;
    el.drawerMask.hidden = false;
    renderWeek();
    renderDrawer();
    if (!isMobileLayout()) setTimeout(function () { el.searchInput.focus(); }, 100);
  }
  function closeDrawer() {
    el.drawer.hidden = true;
    el.drawerMask.hidden = true;
    el.searchInput.value = '';
    drawerFilter = 'all';
    el.drawerTabs.querySelectorAll('button').forEach(function (b) {
      b.classList.toggle('on', b.getAttribute('data-filter') === 'all');
    });
  }

  function renderWeek() {
    var labels = ['日', '一', '二', '三', '四', '五', '六'];
    var keys = [];
    for (var i = 6; i >= 0; i--) keys.push(shiftKey(todayKey(), -i));
    var counts = keys.map(function (k) { return (S.days[k] && S.days[k].count) || 0; });
    var max = Math.max(GOAL, Math.max.apply(null, counts));
    var h = '';
    keys.forEach(function (k, idx) {
      var c = counts[idx];
      var d = keyToDate(k);
      var pct = c ? Math.max(10, Math.round(c / max * 100)) : 4;
      h += '<div class="d' + (c >= GOAL ? ' hit' : '') + '">' +
        '<div class="bar"><i style="height:' + pct + '%"></i></div>' +
        '<span>' + labels[d.getDay()] + '</span><b>' + c + '</b></div>';
    });
    el.weekStrip.innerHTML = h;

  }

  function renderDrawer() {
    var q = (el.searchInput.value || '').trim().toLowerCase();
    var list = CARDS.filter(function (c) {
      var st = statusOf(c);
      if (drawerFilter === 'due' && st !== 'due') return false;
      if (drawerFilter === 'seen' && st === 'new') return false;
      if (drawerFilter === 'wrong' && st !== 'wrong') return false;
      if (drawerFilter === 'new' && st !== 'new') return false;
      if (!q) return true;
      var hay = (c.id + ' ' + c.t + ' ' + (c.lead || '') + ' ' + ((c.mnemonic && c.mnemonic.line) || '') + ' ' +
        (c.body || []).join(' ')).toLowerCase();
      return hay.indexOf(q) >= 0;
    });

    var learned = CARDS.filter(function (x) { return S.cards[x.id] && S.cards[x.id].seen; }).length;
    var total = 0;
    for (var kk in S.days) total += S.days[kk].count || 0;
    el.drawerSub.textContent = list.length + ' / ' + CARDS.length + ' 张 · 已学 ' + learned + ' · 累计 ' + total + ' 次';
    var h = '';
    list.forEach(function (c) {
      var st = statusOf(c), s = S.cards[c.id];
      var label = st === 'new' ? '未学' : st === 'due' ? '待复习' : st === 'wrong' ? '错题' : '已学';
      var sub = st === 'new' ? (MOD_OF[c.mod] ? MOD_OF[c.mod].name : '') :
        (MOD_OF[c.mod] ? MOD_OF[c.mod].name : '') + ' · 第 ' + ((s && s.box) || 0) + ' 盒';
      h += '<div class="li" data-id="' + c.id + '">' +
        '<span class="li-id">' + c.id + '</span>' +
        '<div class="li-main"><span class="li-t">' + esc(c.t) + '</span><div class="li-m">' + esc(sub) + '</div></div>' +
        '<span class="pill ' + st + '">' + label + '</span></div>';
    });
    if (!list.length) h = '<p style="text-align:center;color:#948875;font-size:12px;padding:40px 0">没有匹配的卡片</p>';
    el.drawerList.innerHTML = h;
    el.drawerList.querySelectorAll('.li').forEach(function (row) {
      row.addEventListener('click', function () {
        var c = BY_ID[row.getAttribute('data-id')];
        closeDrawer();
        if (c) showCard(c);
      });
    });
  }

  /* ---------- 弹窗 / Toast ---------- */
  function openModal(opt) {
    modalOpen = true;
    modalAdvance = !!opt.advance;
    el.mIcon.textContent = opt.icon || '✨';
    el.mTitle.textContent = opt.title || '';
    el.mBody.innerHTML = opt.body || '';
    el.mActions.innerHTML = '';
    (opt.actions || [{ label: '知道了', primary: true, onClick: closeModal }]).forEach(function (a) {
      var b = document.createElement('button');
      b.textContent = a.label;
      if (a.primary) b.className = 'primary';
      b.addEventListener('click', a.onClick || closeModal);
      el.mActions.appendChild(b);
    });
    el.modalMask.hidden = false;
  }
  function closeModal() {
    el.modalMask.hidden = true;
    modalOpen = false;
    renderHud();
    renderChips();
    if (modalAdvance) {
      modalAdvance = false;
      if (current) showCard(pickCard());
    }
  }

  function toast(msg, kind) {
    var t = document.createElement('div');
    t.className = 'toast' + (kind ? ' ' + kind : '');
    t.textContent = msg;
    el.toastStack.appendChild(t);
    setTimeout(function () { t.classList.add('out'); }, 1400);
    setTimeout(function () { t.remove(); }, 1750);
  }

  /* ---------- 帮助 ---------- */
  function help() {
    openModal({
      icon: '🎴',
      title: '怎么玩',
      body: '<p><b>每日目标：3 张。</b>每翻面并评级一张，算 1 张，同时打掉 Boss 一点血。</p>' +
        '<p><b>评级决定复习时间：</b>不会 → 明天再来；模糊 → 3 天后；会了 → 按 1/3/7/21/60 天逐步拉长。</p>' +
        '<p><b>奖励：</b>每张 +10 / +18 / +30 经验，通关 +30 起，连击越高加成越多。</p>' +
        '<p><b>惩罚：</b>一天没背满 3 张，连击清零、心魔 +1、经验 −15。连击 7 天可净化全部心魔。</p>' +
        '<p class="kbd-tip" style="font-size:12px;color:#948875">空格翻面 · 1 不会 / 2 模糊 / 3 会了 · R 抽卡 · ← 上一张。</p>' +
        '<p style="font-size:12px;color:#948875">进度只存在当前设备的浏览器里：手机和电脑各算各的，不会自动同步。想迁移进度，点「卡库」底部的导出 / 导入。</p>',
      actions: [{ label: '开始', primary: true, onClick: closeModal }]
    });
  }

  /* ---------- 导出 / 导入 ---------- */
  function exportData() {
    var blob = new Blob([JSON.stringify(S, null, 2)], { type: 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = '面试卡片-进度-' + todayKey() + '.json';
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 3000);
    toast('进度已导出');
  }
  function importData() {
    var input = document.createElement('input');
    input.type = 'file';
    input.accept = 'application/json,.json';
    input.onchange = function () {
      var f = input.files[0];
      if (!f) return;
      var r = new FileReader();
      r.onload = function () {
        try {
          var o = JSON.parse(r.result);
          if (!o || typeof o !== 'object' || !o.cards) throw new Error('bad');
          S = o;
          var base = fresh();
          for (var k in base) if (!(k in S)) S[k] = base[k];
          save(); renderHud(); renderBoss(); renderChips();
          toast('进度已导入', 'gold');
        } catch (e) { toast('文件格式不对', 'red'); }
      };
      r.readAsText(f);
    };
    input.click();
  }

  /* ---------- 事件 ---------- */
  function bind() {
    el.backInner.addEventListener('scroll', updateFade, { passive: true });
    el.card.addEventListener('click', function (e) {
      if (e.target.closest('summary') || e.target.closest('button')) return;
      flip();
    });
    el.hintBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      if (!current || !current.mnemonic) return;
      el.fHint.hidden = false;
      el.fHint.innerHTML = esc(current.mnemonic.line) + '<small>只是提示，试试先自己说完</small>';
    });
    el.controls.querySelectorAll('.grade').forEach(function (b) {
      b.addEventListener('click', function () { grade(+b.getAttribute('data-grade')); });
    });
    el.drawBtn.addEventListener('click', function () { showCard(pickCard()); });
    $('reviewBtn').addEventListener('click', openDrawer);
    $('drawerClose').addEventListener('click', closeDrawer);
    el.drawerMask.addEventListener('click', closeDrawer);
    el.searchInput.addEventListener('input', renderDrawer);
    el.drawerTabs.addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b) return;
      drawerFilter = b.getAttribute('data-filter');
      el.drawerTabs.querySelectorAll('button').forEach(function (x) { x.classList.toggle('on', x === b); });
      renderDrawer();
    });
    $('helpBtn').addEventListener('click', help);
    $('exportBtn').addEventListener('click', exportData);
    $('importBtn').addEventListener('click', importData);
    $('resetBtn').addEventListener('click', function () {
      openModal({
        icon: '⚠️', title: '重置全部进度？',
        body: '<p>经验、连击、心魔、复习记录都会清空，卡片内容不受影响。</p>',
        actions: [
          { label: '取消', onClick: closeModal },
          { label: '确认重置', primary: true, onClick: function () { S = fresh(); save(); closeModal(); renderHud(); renderBoss(); renderChips(); toast('已重置'); } }
        ]
      });
    });
    el.modalMask.addEventListener('click', function (e) {
      if (e.target === el.modalMask) closeModal();
    });
    document.addEventListener('keydown', function (e) {
      if (/^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return;
      if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (!el.modalMask.hidden) return; flip(); }
      else if (e.key === '1' || e.key === '2' || e.key === '3') { if (!el.modalMask.hidden) return; grade(+e.key - 1); }
      else if (e.key === 'r' || e.key === 'R') { if (!el.modalMask.hidden) return; showCard(pickCard()); }
      else if (e.key === 'ArrowLeft') {
        if (!el.modalMask.hidden) return;
        if (navIdx > 0) { navIdx--; showCard(BY_ID[navStack[navIdx]], { record: false }); }
      }
      else if (e.key === 'Escape') { if (!el.drawer.hidden) closeDrawer(); else if (!el.modalMask.hidden) closeModal(); }
    });
  }

  init();
})();
