// KuRuMi dashboard web server (no extra dependencies, Node built-ins only).
const http = require('http');
const fs = require('fs');
const path = require('path');
const hub = require('./hub.js');
const metrics = require('./metrics.js');
const auth = require('./auth.js');
const pkg = require('../package.json');

const PUBLIC_DIR = path.join(__dirname, 'public');
const LOGO = '/static/img/logo.jpg';
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.avif': 'image/avif',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon'
};

const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com",
  "img-src 'self' data: https:",
  "connect-src 'self'",
  "frame-ancestors 'none'",
  "base-uri 'none'",
  "form-action 'self'"
].join('; ');

function baseHeaders(extra = {}) {
  return {
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'no-referrer',
    'Content-Security-Policy': CSP,
    ...extra
  };
}

function sendJSON(res, status, data, headers = {}) {
  const body = JSON.stringify(data);
  res.writeHead(status, baseHeaders({
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...headers
  }));
  res.end(body);
}

function redirect(res, location) {
  res.writeHead(302, baseHeaders({ Location: location, 'Cache-Control': 'no-store' }));
  res.end();
}

function readJSON(req, limit = 16 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > limit) {
        reject(new Error('Request too large'));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => {
      if (!chunks.length) return resolve({});
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        reject(new Error('Invalid JSON'));
      }
    });
    req.on('error', reject);
  });
}

function clientIp(req) {
  return req.socket.remoteAddress || 'unknown';
}

function sameOrigin(req) {
  const origin = req.headers.origin;
  if (!origin) return true;
  try {
    return new URL(origin).host === req.headers.host;
  } catch {
    return false;
  }
}

function isSecure(req) {
  return req.socket.encrypted || req.headers['x-forwarded-proto'] === 'https';
}

/* ---------------------------------------------------------------- data -- */

function bot() {
  return global.KuRuMiV3 || {};
}

function botInfo() {
  const b = bot();
  const info = b.botInfo || {};
  return {
    name: b.botName || 'InstagramBot',
    prefix: b.prefix || '-',
    username: info.username || null,
    userId: info.userId || b.client?.state?.cookieUserId || null,
    fullName: info.fullName || null,
    avatar: LOGO,
    realtime: hub.state.realtime,
    realtimeSince: hub.state.lastChange,
    startTime: b.startTime || Date.now(),
    version: pkg.version,
    node: process.version,
    commands: uniqueCommands().length,
    events: b.events ? b.events.size : 0
  };
}

function uniqueCommands() {
  const seen = new Set();
  const list = [];
  const map = bot().commands;
  if (!map) return list;
  for (const cmd of map.values()) {
    if (!cmd || seen.has(cmd)) continue;
    seen.add(cmd);
    list.push(cmd);
  }
  return list;
}

function commandsList() {
  const prefix = bot().prefix || '-';
  return uniqueCommands()
    .filter((c) => c.config && c.config.name)
    .map((c) => {
      const cfg = c.config;
      const guide = cfg.guide && (cfg.guide.en || Object.values(cfg.guide)[0]);
      return {
        name: cfg.name,
        aliases: Array.isArray(cfg.aliases) ? cfg.aliases : [],
        category: String(cfg.category || 'general').toLowerCase(),
        description: cfg.shortDescription || cfg.description || cfg.longDescription || '',
        longDescription: cfg.longDescription || '',
        role: cfg.role || 0,
        cooldown: cfg.countDown || 0,
        version: cfg.version || '1.0',
        author: cfg.author || 'Unknown',
        guide: guide ? String(guide).replace(/\{pn\}/g, prefix + cfg.name) : `${prefix}${cfg.name}`,
        hooks: ['onStart', 'onReply', 'onReaction', 'onChat'].filter((h) => typeof c[h] === 'function')
      };
    })
    .sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name));
}

function eventsList() {
  const map = bot().events;
  if (!map) return [];
  return [...map.values()]
    .filter((e) => e.config && e.config.name)
    .map((e) => ({
      name: e.config.name,
      version: e.config.version || '1.0',
      author: e.config.author || 'Unknown',
      description: e.config.description || '',
      types: Array.isArray(e.config.eventType) ? e.config.eventType : []
    }));
}

async function adminsList() {
  const cfg = bot().config || {};
  const names = Array.isArray(cfg.adminNames) ? cfg.adminNames : [];
  const uids = Array.isArray(cfg.adminUIDs) ? cfg.adminUIDs.map(String) : [];
  const users = [];
  for (const uid of uids) {
    let rec = null;
    try {
      rec = await bot().userData?.get?.(uid);
    } catch { /* optional */ }
    users.push({
      uid,
      name: rec?.name || rec?.username || null,
      username: rec?.username || null
    });
  }
  return { names, uids: users };
}

function configSummary() {
  const c = bot().config || {};
  return {
    prefix: c.prefix || '-',
    dmWork: c.dmWork !== false,
    adminOnly: !!c.adminOnly,
    approvalMode: !!c.approvalMode,
    approvedThreads: (c.approvedThreads || []).filter(Boolean).length,
    features: {
      welcomeMessage: !!c.features?.welcomeMessage,
      leaveMessage: !!c.features?.leaveMessage,
      autoReact: !!c.features?.autoReact
    },
    options: {
      autoReconnect: c.options?.autoReconnect !== false,
      reconnectDelay: c.options?.reconnectDelay || 5000,
      logLevel: c.options?.logLevel || 'info',
      cmdSkip: c.options?.cmdSkip || [],
      eventSkip: c.options?.eventSkip || []
    },
    database: c.database?.type || 'json',
    cookieAuth: !!c.cookieAuth?.enabled,
    sessionAutoSave: c.session?.autoSave !== false
  };
}

let countsCache = { at: 0, value: { users: 0, threads: 0 } };
async function counts() {
  if (Date.now() - countsCache.at < 10000) return countsCache.value;
  const value = { users: 0, threads: 0 };
  try {
    value.users = ((await bot().userData?.getAll?.()) || []).length;
  } catch { /* optional */ }
  try {
    const t = (await bot().threadData?.getAll?.()) || [];
    value.threads = Array.isArray(t) ? t.length : Object.keys(t).length;
  } catch { /* optional */ }
  countsCache = { at: Date.now(), value };
  return value;
}

async function chatsList() {
  let threads = [];
  try {
    const t = (await bot().threadData?.getAll?.()) || [];
    threads = Array.isArray(t) ? t : Object.values(t);
  } catch { /* optional */ }
  return threads.slice(0, 500).map((t) => ({
    id: String(t.threadID || t.id || ''),
    name: t.threadName || t.name || null,
    members: Array.isArray(t.members) ? t.members.length : 0,
    admins: Array.isArray(t.admins) ? t.admins.length : 0,
    approved: t.settings?.approved ?? t.approved ?? null,
    updatedAt: t.updatedAt || t.createdAt || null
  }));
}

function systemInfo() {
  return {
    info: metrics.staticInfo(),
    latest: metrics.latest(),
    disk: metrics.disk(),
    history: metrics.history
  };
}

async function overview() {
  return {
    bot: botInfo(),
    counters: hub.counters,
    counts: await counts(),
    system: systemInfo(),
    admins: await adminsList(),
    activity: hub.activity.slice(-30),
    logs: hub.logs.slice(-120),
    config: configSummary()
  };
}

/* ----------------------------------------------------------------- SSE -- */

function openStream(req, res) {
  res.writeHead(200, baseHeaders({
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-store, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no'
  }));
  res.write('retry: 3000\n\n');

  const send = (event, data) => {
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  };

  const onSample = (s) => send('sample', {
    ...s,
    counters: hub.counters,
    realtime: hub.state.realtime,
    botUptime: s.uptime.bot
  });
  const onLog = (l) => send('log', l);
  const onActivity = (a) => send('activity', a);
  const onStatus = (s) => send('status', s);

  hub.on('sample', onSample);
  hub.on('log', onLog);
  hub.on('activity', onActivity);
  hub.on('status', onStatus);

  const beat = setInterval(() => res.write(': ping\n\n'), 20000);

  req.on('close', () => {
    clearInterval(beat);
    hub.off('sample', onSample);
    hub.off('log', onLog);
    hub.off('activity', onActivity);
    hub.off('status', onStatus);
  });
}

/* -------------------------------------------------------------- static -- */

function serveFile(res, file, { noCache = true } = {}) {
  const full = path.normalize(path.join(PUBLIC_DIR, file));
  if (!full.startsWith(PUBLIC_DIR + path.sep)) {
    res.writeHead(403, baseHeaders());
    return res.end('Forbidden');
  }
  fs.readFile(full, (err, data) => {
    if (err) {
      res.writeHead(404, baseHeaders({ 'Content-Type': 'text/plain; charset=utf-8' }));
      return res.end('Not found');
    }
    const ext = path.extname(full).toLowerCase();
    res.writeHead(200, baseHeaders({
      'Content-Type': MIME[ext] || 'application/octet-stream',
      'Cache-Control': noCache ? 'no-cache' : 'public, max-age=86400'
    }));
    res.end(data);
  });
}

/* ----------------------------------------------------------------- API -- */

async function handleApi(req, res, url) {
  const route = url.pathname;
  const method = req.method;

  if (method === 'POST') {
    if (!sameOrigin(req)) return sendJSON(res, 403, { error: 'Bad origin.' });
    if (!String(req.headers['content-type'] || '').includes('application/json')) {
      return sendJSON(res, 415, { error: 'Content-Type must be application/json.' });
    }
  }

  // ---- public endpoints (the login page needs the bot name and logo)
  if (route === '/api/public' && method === 'GET') {
    return sendJSON(res, 200, { botName: bot().botName || 'InstagramBot', logo: LOGO, configured: auth.isConfigured() });
  }

  if (route === '/api/auth/login' && method === 'POST') {
    if (!auth.rateLimit('login:' + clientIp(req), 10)) {
      return sendJSON(res, 429, { error: 'Too many attempts. Try again in a few minutes.' });
    }
    const body = await readJSON(req);
    const result = auth.login(body);
    if (result.error) return sendJSON(res, result.notConfigured ? 503 : 401, { error: result.error });
    return sendJSON(res, 200, { ok: true, user: result.user }, {
      'Set-Cookie': auth.cookieFor(body.remember === true, isSecure(req))
    });
  }

  if (route === '/api/auth/logout' && method === 'POST') {
    return sendJSON(res, 200, { ok: true }, { 'Set-Cookie': auth.clearCookie() });
  }

  // ---- everything below needs a signed-in user
  const user = auth.userFromRequest(req);
  if (!user) return sendJSON(res, 401, { error: 'Not signed in.' });

  if (route === '/api/me' && method === 'GET') {
    return sendJSON(res, 200, { user, botName: bot().botName || 'InstagramBot', logo: LOGO });
  }
  if (route === '/api/overview' && method === 'GET') return sendJSON(res, 200, await overview());
  if (route === '/api/commands' && method === 'GET') {
    return sendJSON(res, 200, { prefix: bot().prefix || '-', commands: commandsList(), events: eventsList() });
  }
  if (route === '/api/bot' && method === 'GET') {
    return sendJSON(res, 200, { bot: botInfo(), config: configSummary(), admins: await adminsList(), counts: await counts() });
  }
  if (route === '/api/system' && method === 'GET') return sendJSON(res, 200, systemInfo());
  if (route === '/api/chats' && method === 'GET') return sendJSON(res, 200, { chats: await chatsList() });
  if (route === '/api/logs' && method === 'GET') return sendJSON(res, 200, { logs: hub.logs });
  if (route === '/api/stream' && method === 'GET') return openStream(req, res);

  return sendJSON(res, 404, { error: 'Not found.' });
}

/* -------------------------------------------------------------- server -- */

async function handler(req, res) {
  try {
    const url = new URL(req.url, 'http://localhost');

    // Health check for Railway / Render / Docker / uptime monitors (no login needed).
    if (url.pathname === '/health') {
      res.writeHead(200, baseHeaders({ 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }));
      return res.end(req.method === 'HEAD' ? undefined : JSON.stringify({ ok: true, uptime: Math.floor(process.uptime()), bot: hub.state.realtime }));
    }

    if (url.pathname.startsWith('/api/')) {
      return await handleApi(req, res, url);
    }

    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405, baseHeaders());
      return res.end();
    }

    if (url.pathname === '/' || url.pathname === '/index.html') {
      if (!auth.userFromRequest(req)) return redirect(res, '/login');
      return serveFile(res, 'app.html');
    }
    if (url.pathname === '/login') {
      if (auth.userFromRequest(req)) return redirect(res, '/');
      return serveFile(res, 'login.html');
    }
    if (url.pathname.startsWith('/static/')) {
      const rel = decodeURIComponent(url.pathname.slice('/static/'.length));
      const isImage = rel.startsWith('img/');
      return serveFile(res, rel, { noCache: !isImage });
    }
    if (url.pathname === '/favicon.ico') {
      res.writeHead(204, baseHeaders());
      return res.end();
    }

    res.writeHead(404, baseHeaders({ 'Content-Type': 'text/plain; charset=utf-8' }));
    res.end('Not found');
  } catch (err) {
    const status = /too large/i.test(err.message) ? 413 : /invalid json/i.test(err.message) ? 400 : 500;
    if (!res.headersSent) sendJSON(res, status, { error: status === 500 ? 'Server error.' : err.message });
    else res.end();
    if (status === 500) hub.pushLog(`[ERROR] DASHBOARD: ${err.message}`);
  }
}

function start() {
  const cfg = global.KuRuMiV3?.config?.dashboard || {};
  if (cfg.enabled === false) return Promise.resolve(null);

  metrics.start();

  const host = cfg.host || '0.0.0.0';
  const basePort = Number(process.env.PORT) || Number(cfg.port) || 3000;

  return new Promise((resolve) => {
    let port = basePort;
    const maxPort = basePort + 10;

    const tryListen = () => {
      const server = http.createServer(handler);
      server.keepAliveTimeout = 65000;
      server.once('error', (err) => {
        if (err.code === 'EADDRINUSE' && port < maxPort) {
          port++;
          return tryListen();
        }
        hub.pushLog(`[ERROR] DASHBOARD: could not start (${err.message})`);
        console.log(`Dashboard could not start: ${err.message}`);
        resolve(null);
      });
      server.listen(port, host, () => {
        const shownHost = host === '0.0.0.0' ? 'localhost' : host;
        const url = `http://${shownHost}:${port}`;
        hub.pushLog(`[SUCCESS] DASHBOARD: running at ${url}`);
        console.log(`Dashboard running at ${url}`);
        if (!auth.isConfigured()) {
          const warn = 'Dashboard login is locked: set "dashboard.password" in config.json, then restart the bot.';
          console.log(warn);
          hub.pushLog('[WARN] DASHBOARD: ' + warn);
        }
        resolve({ server, port, url });
      });
    };
    tryListen();
  });
}

module.exports = { start };
