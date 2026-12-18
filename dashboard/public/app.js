/* KuRuMi dashboard - single page app (no frameworks, CSP safe: no inline code) */
(function () {
  'use strict';

  /* ---------------------------------------------------------- helpers -- */
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  const icon = (name) => window.KIcons.svg(name);
  const ic = (name) => '<i class="i">' + icon(name) + '</i>';

  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, (c) => (
      { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
    ));
  }

  function store(key, val) {
    try {
      if (val === undefined) return localStorage.getItem(key);
      localStorage.setItem(key, val);
    } catch (e) { /* storage unavailable */ }
    return null;
  }

  function fmtBytes(n) {
    if (!isFinite(n) || n <= 0) return '0 B';
    const u = ['B', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.min(u.length - 1, Math.floor(Math.log(n) / Math.log(1024)));
    const v = n / Math.pow(1024, i);
    return (v >= 100 || i === 0 ? v.toFixed(0) : v.toFixed(1)) + ' ' + u[i];
  }

  function fmtDur(ms, short) {
    ms = Math.max(0, Math.floor(ms / 1000));
    const d = Math.floor(ms / 86400);
    const h = Math.floor((ms % 86400) / 3600);
    const m = Math.floor((ms % 3600) / 60);
    const s = ms % 60;
    const p = (n) => String(n).padStart(2, '0');
    if (short) return d ? d + 'd ' + h + 'h' : h ? h + 'h ' + m + 'm' : m + 'm ' + s + 's';
    return (d ? d + 'd ' : '') + p(h) + ':' + p(m) + ':' + p(s);
  }

  function fmtTime(t) {
    const d = new Date(t);
    const p = (n) => String(n).padStart(2, '0');
    return p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds());
  }

  function fmtDate(t) {
    if (!t) return 'Never';
    const d = new Date(t);
    return isNaN(d) ? 'Unknown' : d.toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
  }

  function ago(t) {
    const s = Math.max(0, Math.floor((Date.now() - t) / 1000));
    if (s < 5) return 'just now';
    if (s < 60) return s + 's ago';
    if (s < 3600) return Math.floor(s / 60) + 'm ago';
    if (s < 86400) return Math.floor(s / 3600) + 'h ago';
    return Math.floor(s / 86400) + 'd ago';
  }

  const initial = (s) => esc((String(s || '?').trim()[0] || '?').toUpperCase());
  const level = (pct) => (pct >= 85 ? 'hi' : pct >= 60 ? 'mid' : 'ok');
  const ROLE = { 0: 'Everyone', 1: 'Admin', 2: 'Owner' };
  const CAT_COLOR = ['#0a84ff', '#30d158', '#ff9f0a', '#bf5af2', '#ff6482', '#64d2ff', '#ffd60a', '#5e5ce6'];
  const CAT_ICON = { system: 'cpu', admin: 'shield', group: 'users', info: 'hash', utility: 'gear', general: 'sparkle', fun: 'zap' };
  const catColor = (name) => {
    let h = 0;
    for (const ch of String(name)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    return CAT_COLOR[h % CAT_COLOR.length];
  };

  async function api(path, opts) {
    const init = Object.assign({ credentials: 'same-origin', headers: {} }, opts || {});
    if (init.body && typeof init.body !== 'string') {
      init.body = JSON.stringify(init.body);
      init.headers['Content-Type'] = 'application/json';
    }
    if (init.method === 'POST' && !init.body) {
      init.body = '{}';
      init.headers['Content-Type'] = 'application/json';
    }
    const res = await fetch(path, init);
    if (res.status === 401) {
      window.location.href = '/login';
      throw new Error('Signed out');
    }
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Request failed (' + res.status + ')');
    return data;
  }

  /* ------------------------------------------------------------ state -- */
  const S = {
    me: null,
    ov: null,
    hist: { cpu: [], proc: [], mem: [] },
    latest: null,
    counters: { messages: 0, commands: 0, failed: 0, errors: 0 },
    realtime: 'connecting',
    activity: [],
    logs: [],
    cmdFilter: '',
    cmdCat: 'all',
    logLevel: 'all',
    botName: 'KuRuMi',
    logo: '/static/img/logo.jpg',
    route: '',
    timers: []
  };

  const view = $('#view');

  /* ----------------------------------------------------------- toasts -- */
  function toast(text, type) {
    const t = document.createElement('div');
    t.className = 'toast ' + (type || 'ok');
    const name = type === 'err' ? 'alert' : type === 'warn' ? 'alert' : 'check';
    t.innerHTML = ic(name) + '<span>' + esc(text) + '</span>';
    $('#toasts').appendChild(t);
    setTimeout(() => {
      t.classList.add('out');
      setTimeout(() => t.remove(), 360);
    }, 3600);
  }

  /* ------------------------------------------------------------ sheet -- */
  function sheet(opts) {
    return new Promise((resolve) => {
      const back = $('#sheetBackdrop');
      back.innerHTML = '<div class="sheet" role="dialog" aria-modal="true"><h4>' + esc(opts.title) + '</h4><p>' +
        esc(opts.text) + '</p><div class="actions"><button class="btn ' + (opts.danger ? 'danger' : 'primary') +
        ' press" data-a="ok">' + esc(opts.ok || 'Confirm') + '</button><button class="btn press" data-a="no">Cancel</button></div></div>';
      back.hidden = false;
      const close = (v) => {
        back.hidden = true;
        back.innerHTML = '';
        document.removeEventListener('keydown', onKey);
        resolve(v);
      };
      const onKey = (e) => { if (e.key === 'Escape') close(false); };
      document.addEventListener('keydown', onKey);
      back.onclick = (e) => {
        const a = e.target.closest('[data-a]');
        if (a) close(a.dataset.a === 'ok');
        else if (e.target === back) close(false);
      };
      const first = $('[data-a="ok"]', back);
      if (first) first.focus();
    });
  }

  /* ----------------------------------------------------------- island -- */
  const island = $('#island');
  const islandBox = $('#islContent');
  let islandTimer = null;
  let islandBusy = false;

  const RT = {
    connected: { dot: 'green', text: 'Live', chip: 'green', icon: 'wifi' },
    connecting: { dot: 'orange', text: 'Connecting', chip: 'orange', icon: 'wifi' },
    reconnecting: { dot: 'orange', text: 'Reconnecting', chip: 'orange', icon: 'refresh' },
    disconnected: { dot: 'red', text: 'Offline', chip: 'red', icon: 'wifioff' },
    unavailable: { dot: 'red', text: 'No realtime', chip: 'red', icon: 'wifioff' }
  };

  function setIsland(html, width) {
    islandBox.classList.remove('swap');
    void islandBox.offsetWidth;
    islandBox.innerHTML = html;
    islandBox.classList.add('swap');
    island.style.width = width + 'px';
    island.classList.remove('pulse');
    void island.offsetWidth;
    island.classList.add('pulse');
  }

  let lastIdle = '';

  function islandIdle() {
    if (islandBusy) return;
    const r = RT[S.realtime] || RT.connecting;
    let up = '';
    if (S.latest) {
      const mins = Math.floor(S.latest.uptime.bot / 60000);
      const d = Math.floor(mins / 1440);
      const h = Math.floor((mins % 1440) / 60);
      up = d ? d + 'd ' + h + 'h' : h ? h + 'h ' + (mins % 60) + 'm' : mins + 'm';
    }
    const html = '<span class="dot ' + r.dot + '"></span><span>' + esc(r.text) + '</span>' + (up ? '<em>' + esc(up) + '</em>' : '');
    if (html === lastIdle) return; // only animate when something actually changed
    lastIdle = html;
    setIsland(html, up ? 190 : 150);
  }

  function islandFlash(html, width) {
    islandBusy = true;
    setIsland(html, width || 260);
    clearTimeout(islandTimer);
    islandTimer = setTimeout(() => { islandBusy = false; lastIdle = ''; islandIdle(); }, 3200);
  }

  /* ----------------------------------------------------- live bindings -- */
  function setNum(el, n) {
    const to = Number(n) || 0;
    const from = Number(el.dataset.v || 0);
    if (from === to) { el.textContent = to.toLocaleString(); el.dataset.v = to; return; }
    el.dataset.v = to;
    const start = performance.now();
    const dur = 600;
    const tick = (now) => {
      const k = Math.min(1, (now - start) / dur);
      const e = 1 - Math.pow(1 - k, 3);
      el.textContent = Math.round(from + (to - from) * e).toLocaleString();
      if (k < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  function bindText(name, value) {
    $$('[data-bind="' + name + '"]').forEach((el) => { el.textContent = value; });
  }

  function bindNum(name, value) {
    $$('[data-num="' + name + '"]').forEach((el) => setNum(el, value));
  }

  const CIRC = 2 * Math.PI * 48;

  function ringHTML(key, label, sub) {
    return '<div class="ring ok" data-ring="' + key + '"><svg viewBox="0 0 120 120"><circle class="ring-bg" cx="60" cy="60" r="48"/>' +
      '<circle class="ring-fg" cx="60" cy="60" r="48" transform="rotate(-90 60 60)" stroke-dasharray="' + CIRC.toFixed(2) +
      '" stroke-dashoffset="' + CIRC.toFixed(2) + '"/></svg><div class="ring-txt"><b>0<small>%</small></b></div>' +
      '<span class="ring-label">' + esc(label) + '</span><span class="ring-sub" data-ringsub="' + key + '">' + esc(sub || '') + '</span></div>';
  }

  function setRing(key, pct, sub) {
    pct = Math.max(0, Math.min(100, Number(pct) || 0));
    $$('[data-ring="' + key + '"]').forEach((el) => {
      el.classList.remove('ok', 'mid', 'hi');
      el.classList.add(level(pct));
      $('.ring-fg', el).style.strokeDashoffset = (CIRC * (1 - pct / 100)).toFixed(2);
      $('.ring-txt b', el).innerHTML = Math.round(pct) + '<small>%</small>';
    });
    if (sub != null) $$('[data-ringsub="' + key + '"]').forEach((el) => { el.textContent = sub; });
  }

  function setBar(key, pct, text) {
    pct = Math.max(0, Math.min(100, Number(pct) || 0));
    $$('[data-bar="' + key + '"]').forEach((el) => {
      el.classList.remove('mid', 'hi');
      const l = level(pct);
      if (l !== 'ok' && key !== 'heap') el.classList.add(l); // V8 heap normally sits near 100% of what it reserved
      $('i', el).style.width = pct + '%';
    });
    if (text != null) bindText('bar-' + key, text);
  }

  function sparkHTML(key, color) {
    return '<div data-spark="' + key + '" style="--c:' + color + '"></div>';
  }

  function drawSpark(key, arr, color) {
    const W = 300;
    const H = 96;
    const host = $('[data-spark="' + key + '"]');
    if (!host) return;
    const data = arr.length > 1 ? arr : [0, 0];
    const max = Math.max(100, ...data);
    const step = W / (data.length - 1);
    const pts = data.map((v, i) => [i * step, H - 6 - (v / max) * (H - 14)]);
    let d = 'M' + pts[0][0].toFixed(1) + ' ' + pts[0][1].toFixed(1);
    for (let i = 1; i < pts.length; i++) {
      const [x0, y0] = pts[i - 1];
      const [x1, y1] = pts[i];
      const cx = ((x0 + x1) / 2).toFixed(1);
      d += ' C' + cx + ' ' + y0.toFixed(1) + ' ' + cx + ' ' + y1.toFixed(1) + ' ' + x1.toFixed(1) + ' ' + y1.toFixed(1);
    }
    const area = d + ' L' + W + ' ' + H + ' L0 ' + H + ' Z';
    const id = 'g-' + key;
    host.innerHTML = '<svg class="spark" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none">' +
      '<defs><linearGradient id="' + id + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + color + '" stop-opacity=".45"/>' +
      '<stop offset="1" stop-color="' + color + '" stop-opacity="0"/></linearGradient></defs>' +
      '<path class="area" d="' + area + '" fill="url(#' + id + ')"/><path class="line" d="' + d + '"/></svg>';
  }

  function applySample(s) {
    S.latest = s;
    S.counters = s.counters || S.counters;
    S.realtime = s.realtime || S.realtime;

    const push = (arr, v) => { arr.push(v); if (arr.length > 60) arr.shift(); };
    push(S.hist.cpu, s.cpu);
    push(S.hist.proc, s.procCpu);
    push(S.hist.mem, s.mem.systemUsedPct);

    bindText('uptime', fmtDur(s.uptime.bot));
    bindText('uptime-process', fmtDur(s.uptime.process));
    bindText('uptime-system', fmtDur(s.uptime.system, true));
    bindText('cpu', s.cpu.toFixed(1) + '%');
    bindText('proc', s.procCpu.toFixed(1) + '%');
    bindText('rss', fmtBytes(s.mem.rss));
    bindText('heap', fmtBytes(s.mem.heapUsed) + ' / ' + fmtBytes(s.mem.heapTotal));
    bindText('sysmem', fmtBytes(s.mem.systemTotal - s.mem.systemFree) + ' / ' + fmtBytes(s.mem.systemTotal));
    bindText('lag', s.lag + ' ms');
    bindText('load', s.load.map((n) => n.toFixed(2)).join('  '));
    bindText('cpu-now', s.cpu.toFixed(1) + '%');
    bindText('mem-now', s.mem.systemUsedPct.toFixed(1) + '%');
    bindText('proc-now', s.procCpu.toFixed(1) + '%');

    ['messages', 'commands', 'failed', 'errors'].forEach((k) => bindNum(k, S.counters[k]));

    setRing('cpu', s.cpu, '');
    setRing('proc', Math.min(100, s.procCpu), 'of one core');
    setRing('mem', s.mem.systemUsedPct, fmtBytes(s.mem.rss) + ' bot RSS');
    setBar('sys', s.mem.systemUsedPct, s.mem.systemUsedPct.toFixed(1) + '%');
    setBar('heap', s.mem.heapTotal ? (s.mem.heapUsed / s.mem.heapTotal) * 100 : 0, fmtBytes(s.mem.heapUsed) + ' / ' + fmtBytes(s.mem.heapTotal));
    setBar('lag', Math.min(100, s.lag / 2), s.lag + ' ms');

    drawSpark('cpu', S.hist.cpu, '#0a84ff');
    drawSpark('mem', S.hist.mem, '#bf5af2');
    drawSpark('proc', S.hist.proc, '#30d158');

    updateStatusChips();
    islandIdle();
  }

  function updateStatusChips() {
    const r = RT[S.realtime] || RT.connecting;
    $$('[data-bind-status]').forEach((el) => {
      el.className = 'chip ' + r.chip;
      el.innerHTML = '<span class="dot ' + r.dot + '"></span>' + esc(r.text);
    });
  }

  /* ------------------------------------------------------- live stream -- */
  let stream = null;

  function connectStream() {
    if (stream) stream.close();
    stream = new EventSource('/api/stream');
    stream.addEventListener('sample', (e) => applySample(JSON.parse(e.data)));
    stream.addEventListener('status', (e) => {
      const st = JSON.parse(e.data);
      S.realtime = st.realtime;
      updateStatusChips();
      const r = RT[S.realtime] || RT.connecting;
      islandFlash('<span class="dot ' + r.dot + '"></span><span>Instagram: ' + esc(r.text) + '</span>', 250);
      toast('Instagram connection: ' + r.text, S.realtime === 'connected' ? 'ok' : 'warn');
    });
    stream.addEventListener('activity', (e) => {
      const a = JSON.parse(e.data);
      S.activity.push(a);
      if (S.activity.length > 60) S.activity.shift();
      addActivityRow(a);
      islandFlash(ic(a.ok ? 'terminal' : 'alert') + '<span>' + esc(a.command) + '</span><em>' + esc(a.user || '') + '</em>', 260);
    });
    stream.addEventListener('log', (e) => {
      const l = JSON.parse(e.data);
      S.logs.push(l);
      if (S.logs.length > 300) S.logs.shift();
      addLogLine(l);
    });
    stream.onerror = () => {
      S.realtime = 'reconnecting';
      updateStatusChips();
    };
  }

  /* ------------------------------------------------------- list helpers -- */
  function activityRow(a, isNew) {
    return '<div class="row' + (isNew ? ' new' : '') + '"><span class="r-ico ' + (a.ok ? 'green' : 'red') + '">' + ic(a.ok ? 'terminal' : 'alert') +
      '</span><div class="r-main"><b>' + esc(a.command) + '</b><small>' + esc(a.user || 'unknown') + (a.error ? ' - ' + esc(a.error) : '') +
      '</small></div><span class="r-end">' + fmtTime(a.t) + '</span></div>';
  }

  function addActivityRow(a) {
    const box = $('[data-list="activity"]');
    if (!box) return;
    const empty = $('.empty', box);
    if (empty) empty.remove();
    box.insertAdjacentHTML('afterbegin', activityRow(a, true));
    while (box.children.length > 30) box.lastElementChild.remove();
  }

  function logLine(l) {
    return '<div class="logline" data-lv="' + esc(l.level) + '"><time>' + fmtTime(l.t) + '</time><span class="lv ' + esc(l.level) + '">' +
      esc(l.level) + '</span><span class="tx">' + esc(l.text) + '</span></div>';
  }

  function addLogLine(l) {
    const box = $('[data-logs]');
    if (!box) return;
    if (S.logLevel !== 'all' && l.level !== S.logLevel) return;
    const stick = box.scrollTop + box.clientHeight >= box.scrollHeight - 40;
    box.insertAdjacentHTML('beforeend', logLine(l));
    while (box.children.length > 300) box.firstElementChild.remove();
    if (stick) box.scrollTop = box.scrollHeight;
  }

  function seg(options, current, onChange) {
    const wrap = document.createElement('div');
    wrap.className = 'seg';
    wrap.innerHTML = '<span class="seg-thumb"></span>' + options.map((o) =>
      '<button type="button" data-v="' + esc(o.value) + '" class="' + (o.value === current ? 'on' : '') + '">' + esc(o.label) + '</button>').join('');
    const thumb = $('.seg-thumb', wrap);
    const place = () => {
      const on = $('button.on', wrap);
      if (!on) return;
      thumb.style.width = on.offsetWidth + 'px';
      thumb.style.transform = 'translateX(' + on.offsetLeft + 'px)';
    };
    wrap.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      $$('button', wrap).forEach((x) => x.classList.toggle('on', x === b));
      place();
      onChange(b.dataset.v);
    });
    requestAnimationFrame(() => requestAnimationFrame(place));
    return wrap;
  }

  function tile(color, iconName, num, label, extra) {
    return '<div class="card tile lift" style="--c:' + color + '"><div class="t-top"><span class="t-ico">' + ic(iconName) + '</span>' + (extra || '') +
      '</div><div class="t-val" data-num="' + num + '">0</div><div class="t-lab">' + esc(label) + '</div></div>';
  }

  function kv(rows) {
    return '<div class="kv">' + rows.map((r) => '<div class="kv-row"><span>' + esc(r[0]) + '</span><span' + (r[2] ? ' class="mono"' : '') +
      (r[3] ? ' data-bind="' + r[3] + '"' : '') + '>' + (r[4] ? r[1] : esc(r[1])) + '</span></div>').join('') + '</div>';
  }

  function sw(label, on) {
    return '<div class="kv-row"><span>' + esc(label) + '</span><label class="switch ro"><input type="checkbox" disabled' + (on ? ' checked' : '') +
      '><span class="track"></span><span class="knob"></span></label></div>';
  }

  function avatar(bot, cls) {
    const name = bot.name || bot.fullName || bot.username;
    return '<div class="avatar ' + (cls || '') + '">' + initial(name) + (bot.avatar ? '<img src="' + esc(bot.avatar) + '" alt="">' : '') + '</div>';
  }

  /* ------------------------------------------------------------ pages -- */
  const pages = {};

  pages.overview = {
    title: 'Dashboard',
    async render() {
      const ov = S.ov = await api('/api/overview');
      S.activity = ov.activity || [];
      S.logs = ov.logs || S.logs;
      const b = ov.bot;
      const h = ov.system.history;
      S.hist = { cpu: h.cpu.slice(), proc: h.proc.slice(), mem: h.mem.slice() };
      S.counters = ov.counters;
      S.realtime = b.realtime;
      const adminRows = (ov.admins.names.length ? ov.admins.names : []).map((n) =>
        '<div class="row"><span class="r-ico purple">' + ic('crown') + '</span><div class="r-main"><b>' + esc(n) + '</b><small>Admin</small></div></div>').join('') +
        ov.admins.uids.map((u) => '<div class="row"><span class="r-ico blue">' + ic('shield') + '</span><div class="r-main"><b>' + esc(u.name || u.username || 'UID ' + u.uid) +
          '</b><small class="mono">' + esc(u.uid) + '</small></div></div>').join('');
      return '<div class="page stagger">' +
        '<div class="card hero lift" style="--i:0">' + avatar(b) + '<div><h2>' + esc(b.name) + '</h2><div class="handle">' +
        (b.username ? '@' + esc(b.username) + (b.fullName ? ' - ' + esc(b.fullName) : '') : 'Instagram bot') + '</div><div class="chips"><span data-bind-status class="chip"></span>' +
        '<span class="chip blue">' + ic('terminal') + 'Prefix ' + esc(b.prefix) + '</span><span class="chip purple">' + ic('sparkle') + b.commands + ' commands</span>' +
        '<span class="chip gray">' + ic('zap') + b.events + ' events</span><span class="chip gray">Node ' + esc(b.node.replace(/^v/, '')) + '</span></div></div>' +
        '<div class="uptime-box"><small>Bot uptime</small><b data-bind="uptime">' + fmtDur(Date.now() - b.startTime) + '</b></div></div>' +
        '<div class="grid cols-4 section" style="--i:1">' +
        tile('#0a84ff', 'message', 'messages', 'Messages seen') + tile('#30d158', 'terminal', 'commands', 'Commands run') +
        tile('#ff9f0a', 'alert', 'failed', 'Failed commands') + tile('#ff453a', 'zap', 'errors', 'Errors logged') + '</div>' +
        '<div class="grid cols-3 section" style="--i:2"><div class="card lift"><h3>' + ic('cpu') + 'Resources</h3><div class="rings">' +
        ringHTML('cpu', 'System CPU', '') + ringHTML('proc', 'Bot CPU', 'of one core') + ringHTML('mem', 'Memory', '') + '</div></div>' +
        '<div class="card lift"><h3>' + ic('activity') + 'CPU<span class="right" data-bind="cpu-now"></span></h3>' + sparkHTML('cpu', '#0a84ff') +
        '<div class="spark-meta"><span>Last 60s</span><span>Bot <b data-bind="proc-now"></b></span></div></div>' +
        '<div class="card lift"><h3>' + ic('memory') + 'Memory<span class="right" data-bind="mem-now"></span></h3>' + sparkHTML('mem', '#bf5af2') +
        '<div class="spark-meta"><span>Last 60s</span><span>Bot RSS <b data-bind="rss"></b></span></div></div></div>' +
        '<div class="grid cols-2 section stack" style="--i:3"><div class="card"><h3>' + ic('clock') + 'Live activity<span class="right">' + ov.counts.users + ' users - ' + ov.counts.threads + ' chats</span></h3>' +
        '<div class="list scroll-y" data-list="activity">' + (S.activity.length ? S.activity.slice().reverse().map((a) => activityRow(a)).join('') :
          '<div class="empty">' + ic('terminal') + '<div>No commands yet. Send one to the bot.</div></div>') + '</div></div>' +
        '<div class="card"><h3>' + ic('crown') + 'Admins</h3><div class="list scroll-y">' + (adminRows || '<div class="empty">' + ic('users') + '<div>No admins configured.</div></div>') + '</div></div></div></div>';
    },
    mount() {
      if (S.latest) applySample(S.latest);
      else {
        setRing('cpu', 0);
        setRing('proc', 0);
        setRing('mem', 0);
        ['messages', 'commands', 'failed', 'errors'].forEach((k) => bindNum(k, S.counters[k]));
        ['cpu', 'mem', 'proc'].forEach((k) => drawSpark(k, S.hist[k], { cpu: '#0a84ff', mem: '#bf5af2', proc: '#30d158' }[k]));
      }
      updateStatusChips();
    }
  };

  pages.bot = {
    title: 'Bot Info',
    async render() {
      const d = await api('/api/bot');
      const b = d.bot;
      const c = d.config;
      const names = d.admins.names.map((n) => '<span class="chip purple">' + ic('crown') + esc(n) + '</span>').join('');
      const uids = d.admins.uids.map((u) => '<span class="chip blue">' + esc(u.name || u.username || u.uid) + ' <span class="mono">' + esc(u.uid) + '</span></span>').join('');
      return '<div class="page stagger"><div class="page-head"><div><h2>Bot Info</h2><p>Identity, configuration and admins</p></div></div>' +
        '<div class="card hero lift" style="--i:0">' + avatar(b) + '<div><h2>' + esc(b.name) + '</h2><div class="handle">' + (b.username ? '@' + esc(b.username) : '') +
        '</div><div class="chips"><span data-bind-status class="chip"></span><span class="chip gray">v' + esc(b.version) + '</span></div></div>' +
        '<div class="uptime-box"><small>Uptime</small><b data-bind="uptime">' + fmtDur(Date.now() - b.startTime) + '</b></div></div>' +
        '<div class="grid cols-2 section stack" style="--i:1"><div class="card"><h3>' + ic('bot') + 'Account</h3>' + kv([
          ['Bot name', b.name], ['Username', b.username ? '@' + b.username : 'Unknown'], ['User ID', b.userId || 'Unknown', true], ['Prefix', b.prefix, true],
          ['Started', fmtDate(b.startTime)], ['Database', c.database], ['Cookie login', c.cookieAuth ? 'On' : 'Off']
        ]) + '</div><div class="card"><h3>' + ic('server') + 'Totals</h3>' + kv([
          ['Commands loaded', b.commands], ['Events loaded', b.events], ['Known users', d.counts.users], ['Known chats', d.counts.threads],
          ['Approved threads', c.approvedThreads], ['Node', b.node, true], ['Realtime since', fmtDate(b.realtimeSince)]
        ]) + '</div></div>' +
        '<div class="grid cols-2 section stack" style="--i:2"><div class="card"><h3>' + ic('gear') + 'Settings</h3>' +
        sw('Works in DMs', c.dmWork) + sw('Admin only mode', c.adminOnly) + sw('Approval mode', c.approvalMode) + sw('Welcome message', c.features.welcomeMessage) +
        sw('Leave message', c.features.leaveMessage) + sw('Auto react', c.features.autoReact) + sw('Auto reconnect', c.options.autoReconnect) + sw('Session auto save', c.sessionAutoSave) +
        '</div><div class="card"><h3>' + ic('crown') + 'Admins</h3><div class="chips" style="margin-top:0">' + (names + uids || '<span class="chip gray">None configured</span>') + '</div>' +
        '<h3 style="margin-top:22px">' + ic('shield') + 'Skipped</h3>' + kv([
          ['Commands', c.options.cmdSkip.length ? c.options.cmdSkip.join(', ') : 'None'],
          ['Events', c.options.eventSkip.length ? c.options.eventSkip.join(', ') : 'None'],
          ['Log level', c.options.logLevel], ['Reconnect delay', c.options.reconnectDelay + ' ms']
        ]) + '</div></div></div>';
    },
    mount() { updateStatusChips(); if (S.latest) bindText('uptime', fmtDur(S.latest.uptime.bot)); }
  };

  pages.commands = {
    title: 'Commands',
    async render() {
      const d = await api('/api/commands');
      this.data = d;
      const cats = ['all'].concat(Array.from(new Set(d.commands.map((c) => c.category))));
      this.cats = cats;
      return '<div class="page"><div class="page-head"><div><h2>Commands</h2><p>' + d.commands.length + ' commands - ' + d.events.length + ' events - prefix <span class="mono">' + esc(d.prefix) + '</span></p></div></div>' +
        '<div class="toolbar"><label class="field">' + ic('search') + '<input id="cmdSearch" type="text" placeholder="Search commands" autocomplete="off" spellcheck="false" value="' + esc(S.cmdFilter) + '"></label><div id="catSeg"></div></div>' +
        '<div class="cmd-grid" id="cmdGrid"></div><div class="section" style="margin-top:26px" id="evBox"></div></div>';
    },
    mount() {
      const d = this.data;
      const catHost = $('#catSeg');
      catHost.appendChild(seg(this.cats.map((c) => ({ value: c, label: c === 'all' ? 'All' : c.charAt(0).toUpperCase() + c.slice(1) })), S.cmdCat, (v) => { S.cmdCat = v; draw(); }));
      const input = $('#cmdSearch');
      input.addEventListener('input', () => { S.cmdFilter = input.value; $('#searchInput').value = input.value; draw(); });

      const grid = $('#cmdGrid');
      const draw = () => {
        const q = S.cmdFilter.trim().toLowerCase();
        const list = d.commands.filter((c) => (S.cmdCat === 'all' || c.category === S.cmdCat) &&
          (!q || (c.name + ' ' + c.aliases.join(' ') + ' ' + c.description + ' ' + c.category).toLowerCase().includes(q)));
        if (!list.length) {
          grid.innerHTML = '<div class="empty" style="grid-column:1/-1">' + ic('search') + '<div>No commands match.</div></div>';
          return;
        }
        grid.innerHTML = list.map((c, i) => {
          const col = catColor(c.category);
          return '<div class="card cmd lift" style="--c:' + col + ';animation:rise .6s var(--spring-soft) both;animation-delay:' + Math.min(i, 12) * 40 + 'ms" tabindex="0" role="button" aria-expanded="false">' +
            '<div class="cmd-top"><span class="cmd-badge">' + ic(CAT_ICON[c.category] || 'terminal') + '</span><div><div class="cmd-name">' + esc(d.prefix + c.name) +
            ' <small>v' + esc(c.version) + '</small></div><div class="cmd-cat">' + esc(c.category) + '</div></div><span class="chev">' + ic('chevron') + '</span></div>' +
            '<div class="cmd-desc">' + esc(c.description || 'No description.') + '</div><div class="chips"><span class="chip ' + (c.role ? 'orange' : 'green') + '">' +
            esc(ROLE[c.role] || 'Role ' + c.role) + '</span>' + (c.cooldown ? '<span class="chip gray">' + ic('clock') + c.cooldown + 's</span>' : '') +
            c.aliases.slice(0, 3).map((a) => '<span class="chip gray">' + esc(a) + '</span>').join('') + '</div>' +
            '<div class="cmd-more"><div><pre>' + esc(c.guide) + '</pre><div class="meta-line">By ' + esc(c.author) + ' - ' + c.hooks.map(esc).join(', ') + '</div></div></div></div>';
        }).join('');
      };
      grid.addEventListener('click', (e) => {
        const card = e.target.closest('.cmd');
        if (!card) return;
        const open = card.classList.toggle('open');
        card.setAttribute('aria-expanded', open);
      });
      grid.addEventListener('keydown', (e) => {
        if ((e.key === 'Enter' || e.key === ' ') && e.target.classList.contains('cmd')) { e.preventDefault(); e.target.click(); }
      });
      draw();

      $('#evBox').innerHTML = '<div class="card"><h3>' + ic('zap') + 'Events<span class="right">' + d.events.length + '</span></h3><div class="list">' +
        (d.events.length ? d.events.map((e) => '<div class="row"><span class="r-ico purple">' + ic('sparkle') + '</span><div class="r-main"><b>' + esc(e.name) + '</b><small>' +
          esc(e.description || e.types.join(', ') || 'Event handler') + '</small></div><span class="r-end">v' + esc(e.version) + '</span></div>').join('') :
          '<div class="empty">' + ic('sparkle') + '<div>No events loaded.</div></div>') + '</div></div>';
    }
  };

  pages.system = {
    title: 'System',
    async render() {
      const d = await api('/api/system');
      this.d = d;
      const i = d.info;
      return '<div class="page stagger"><div class="page-head"><div><h2>System</h2><p>' + esc(i.hostname) + ' - ' + esc(i.platform) + ' - ' + esc(i.arch) + '</p></div></div>' +
        '<div class="grid cols-3 section" style="--i:0"><div class="card lift"><h3>' + ic('cpu') + 'Live load</h3><div class="rings">' + ringHTML('cpu', 'System CPU', '') + ringHTML('proc', 'Bot CPU', 'of one core') + ringHTML('mem', 'Memory', '') + '</div></div>' +
        '<div class="card lift"><h3>' + ic('activity') + 'CPU<span class="right" data-bind="cpu-now"></span></h3>' + sparkHTML('cpu', '#0a84ff') + '<div class="spark-meta"><span>System</span><span>Bot <b data-bind="proc-now"></b></span></div></div>' +
        '<div class="card lift"><h3>' + ic('memory') + 'Memory<span class="right" data-bind="mem-now"></span></h3>' + sparkHTML('mem', '#bf5af2') + '<div class="spark-meta"><span>System used</span><span>Bot <b data-bind="rss"></b></span></div></div></div>' +
        '<div class="grid cols-2 section stack" style="--i:1"><div class="card"><h3>' + ic('memory') + 'Usage</h3>' +
        '<div class="bar-row"><div class="bar-top"><span>System memory</span><b data-bind="bar-sys"></b></div><div class="bar" data-bar="sys"><i></i></div></div>' +
        '<div class="bar-row"><div class="bar-top"><span>Bot heap</span><b data-bind="bar-heap"></b></div><div class="bar" data-bar="heap"><i></i></div></div>' +
        '<div class="bar-row"><div class="bar-top"><span>Event loop lag</span><b data-bind="bar-lag"></b></div><div class="bar" data-bar="lag"><i></i></div></div>' +
        '<div class="bar-row" id="diskRow"></div></div>' +
        '<div class="card"><h3>' + ic('clock') + 'Uptime</h3>' + kv([['Bot', '', false, 'uptime'], ['Bot process', '', false, 'uptime-process'], ['Server', '', false, 'uptime-system']]) +
        '<h3 style="margin-top:20px">' + ic('server') + 'Host</h3>' + kv([
          ['CPU', i.cpuModel], ['Cores', i.cores], ['Total RAM', fmtBytes(i.totalMem)], ['Node', i.node, true], ['PID', i.pid, true],
          ['Load average', '', true, 'load'], ['Bot RSS', '', false, 'rss'], ['System RAM', '', false, 'sysmem']
        ]) + '</div></div></div>';
    },
    mount() {
      this.paintDisk(this.d.disk);
      if (S.latest) applySample(S.latest);
      if (this.d.latest && !S.latest) applySample(Object.assign({ counters: S.counters, realtime: S.realtime }, this.d.latest));
      S.timers.push(setInterval(async () => {
        try { this.paintDisk((await api('/api/system')).disk); } catch (e) { /* ignore */ }
      }, 15000));
    },
    paintDisk(disk) {
      const row = $('#diskRow');
      if (!row) return;
      if (!disk) { row.innerHTML = '<div class="bar-top"><span>Disk</span><b>Not available</b></div>'; return; }
      const pct = (disk.used / disk.total) * 100;
      row.innerHTML = '<div class="bar-top"><span>Disk</span><b>' + fmtBytes(disk.used) + ' / ' + fmtBytes(disk.total) + '</b></div><div class="bar ' + (level(pct) === 'ok' ? '' : level(pct)) + '"><i style="width:' + pct.toFixed(1) + '%"></i></div>';
    }
  };

  pages.logs = {
    title: 'Live Logs',
    async render() {
      const d = await api('/api/logs');
      S.logs = d.logs;
      return '<div class="page"><div class="page-head"><div><h2>Live Logs</h2><p>Everything the bot prints, streamed live</p></div></div><div class="toolbar"><div id="lvSeg"></div>' +
        '<button class="btn sm press" id="logBottom">' + ic('arrowleft') + 'Jump to latest</button></div><div class="logbox" data-logs></div></div>';
    },
    mount() {
      const box = $('[data-logs]');
      const draw = () => {
        const list = S.logs.filter((l) => S.logLevel === 'all' || l.level === S.logLevel);
        box.innerHTML = list.length ? list.map(logLine).join('') : '<div class="empty">' + ic('scroll') + '<div>No log lines yet.</div></div>';
        box.scrollTop = box.scrollHeight;
      };
      $('#lvSeg').appendChild(seg([{ value: 'all', label: 'All' }, { value: 'info', label: 'Info' }, { value: 'success', label: 'Success' },
        { value: 'warn', label: 'Warn' }, { value: 'error', label: 'Error' }], S.logLevel, (v) => { S.logLevel = v; draw(); }));
      $('#logBottom').addEventListener('click', () => { box.scrollTo({ top: box.scrollHeight, behavior: 'smooth' }); });
      draw();
    }
  };

  pages.chats = {
    title: 'Chats',
    async render() {
      const d = await api('/api/chats');
      this.chats = d.chats;
      return '<div class="page"><div class="page-head"><div><h2>Chats</h2><p>' + d.chats.length + ' chats the bot knows about</p></div></div>' +
        '<div class="toolbar"><label class="field">' + ic('search') + '<input id="chatSearch" type="text" placeholder="Search chats" autocomplete="off" spellcheck="false"></label></div>' +
        '<div class="card"><div class="list" id="chatList"></div></div></div>';
    },
    mount() {
      const list = $('#chatList');
      const draw = (q) => {
        q = (q || '').toLowerCase();
        const rows = this.chats.filter((c) => !q || ((c.name || '') + ' ' + c.id).toLowerCase().includes(q));
        list.innerHTML = rows.length ? rows.map((c) => '<div class="row"><span class="r-ico blue">' + ic(c.members > 2 ? 'users' : 'chat') + '</span><div class="r-main"><b>' +
          esc(c.name || 'Chat ' + c.id) + '</b><small class="mono">' + esc(c.id) + '</small></div><span class="r-end">' + c.members + ' members' +
          (c.approved === true ? ' - approved' : c.approved === false ? ' - pending' : '') + '</span></div>').join('') :
          '<div class="empty">' + ic('chat') + '<div>No chats found.</div></div>';
      };
      $('#chatSearch').addEventListener('input', (e) => draw(e.target.value));
      draw('');
    }
  };

  pages.profile = {
    title: 'My Profile',
    async render() {
      const u = S.me;
      return '<div class="page stagger"><div class="page-head"><div><h2>My Profile</h2><p>Dashboard owner</p></div></div>' +
        '<div class="card hero lift" style="--i:0">' + avatar({ name: u.name, avatar: u.avatar }) + '<div><h2>' + esc(u.name) + '</h2><div class="handle">@' + esc(u.username) +
        '</div><div class="chips"><span class="chip purple">' + ic('crown') + 'Owner</span><span class="chip blue">' + ic('bot') + esc(S.botName) + '</span></div></div><span></span></div>' +
        '<div class="card" style="--i:1">' + kv([['Name', u.name], ['Username', u.username], ['Role', 'Owner'], ['Bot', S.botName]]) +
        '<p style="margin-top:14px;color:var(--text-3);font-size:.8rem">The dashboard password lives in <span class="mono">config.json</span> (dashboard.password). Change it there and restart the bot.</p>' +
        '<div style="margin-top:18px"><button class="btn danger press" id="profLogout">' + ic('logout') + 'Log out</button></div></div></div>';
    },
    mount() { $('#profLogout').addEventListener('click', logout); }
  };

  /* ----------------------------------------------------------- router -- */
  let navToken = 0;

  async function go() {
    const name = (location.hash.replace(/^#\//, '') || 'overview').split('?')[0];
    const key = pages[name] ? name : 'overview';
    const token = ++navToken;

    S.timers.forEach(clearInterval);
    S.timers = [];

    $$('.menu-item[data-page]').forEach((a) => a.classList.toggle('active', a.dataset.page === key));
    document.title = pages[key].title + ' | ' + S.botName;

    const old = $('.page', view);
    if (old) {
      old.classList.add('leaving');
      await new Promise((r) => setTimeout(r, 170));
    }
    if (token !== navToken) return;

    try {
      const html = await pages[key].render();
      if (token !== navToken) return;
      S.route = key;
      view.innerHTML = html;
      window.KIcons.hydrate(view);
      pages[key].mount();
      $('#main').scrollTo({ top: 0 });
    } catch (err) {
      if (token !== navToken) return;
      view.innerHTML = '<div class="page"><div class="card empty">' + ic('alert') + '<div>' + esc(err.message) + '</div><div style="margin-top:14px"><button class="btn primary press" id="retry">Try again</button></div></div></div>';
      window.KIcons.hydrate(view);
      const r = $('#retry');
      if (r) r.addEventListener('click', go);
    }
  }

  async function logout(e) {
    if (e) e.preventDefault();
    const ok = await sheet({ title: 'Log out?', text: 'You will need to sign in again to open the dashboard.', ok: 'Log out', danger: true });
    if (!ok) return;
    try { await api('/api/auth/logout', { method: 'POST' }); } catch (err) { /* already signed out */ }
    window.location.href = '/login';
  }

  /* ------------------------------------------------------------- boot -- */
  async function boot() {
    const panel = $('#panel');
    const toggle = $('#toggleBtn');
    const setCollapsed = (on) => {
      panel.classList.toggle('collapsed', on);
      toggle.innerHTML = icon(on ? 'menu' : 'x');
      store('kurumi.collapsed', on ? '1' : '0');
    };
    toggle.addEventListener('click', () => setCollapsed(!panel.classList.contains('collapsed')));
    if (store('kurumi.collapsed') === '1') setCollapsed(true);

    $('#logoutBtn').addEventListener('click', logout);

    const search = $('#searchInput');
    search.addEventListener('input', () => {
      S.cmdFilter = search.value;
      if (S.route !== 'commands') location.hash = '#/commands';
      else { const f = $('#cmdSearch'); if (f) { f.value = search.value; f.dispatchEvent(new Event('input')); } }
    });

    window.KIcons.hydrate();
    islandIdle();

    try {
      const me = await api('/api/me');
      S.me = me.user;
      S.botName = me.botName || S.botName;
      S.logo = me.logo || S.logo;
      } catch (e) { return; }

    $('#brandName').textContent = S.botName;
    $('#brandLogo').src = S.logo;
    $('#panelFoot').innerHTML = '<div class="chip-user">' + avatar({ name: S.me.name, avatar: S.me.avatar }, 'sm') + '<div class="meta"><b>' + esc(S.me.name) + '</b><small>Owner</small></div></div>';

    window.addEventListener('hashchange', go);
    connectStream();
    go();
    setInterval(() => { if (S.latest && !islandBusy) islandIdle(); }, 30000);
  }

  boot();
})();
