// Dashboard login: one account, defined in config.json ("dashboard.username" and
// "dashboard.password"). Sessions are signed, stateless cookies. Changing the
// password in config.json signs every existing session out.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const COOKIE = 'kdash';
const DAY = 24 * 60 * 60 * 1000;
const PLACEHOLDER = 'change-this-password';

function cfg() {
  return global.KuRuMiV3?.config?.dashboard || {};
}

function dataDir() {
  const db = global.KuRuMiV3?.config?.database || {};
  return path.resolve(process.cwd(), db.jsonPath || './database/data');
}

const secretFile = () => path.join(dataDir(), 'dashboard_secret.key');

let secretCache = null;
function secret() {
  if (secretCache) return secretCache;
  try {
    secretCache = fs.readFileSync(secretFile(), 'utf8').trim();
    if (secretCache.length >= 32) return secretCache;
  } catch { /* create below */ }
  secretCache = crypto.randomBytes(48).toString('hex');
  try {
    fs.mkdirSync(dataDir(), { recursive: true });
    fs.writeFileSync(secretFile(), secretCache, { mode: 0o600 });
  } catch { /* keep it in memory only: sessions then end on restart */ }
  return secretCache;
}

// DASHBOARD_USERNAME / DASHBOARD_PASSWORD (environment) win over config.json,
// so on a public repo you can keep the real password out of GitHub.
function username() {
  return String(process.env.DASHBOARD_USERNAME || cfg().username || 'admin').trim();
}

function password() {
  return process.env.DASHBOARD_PASSWORD || cfg().password;
}

function displayName() {
  const c = global.KuRuMiV3?.config || {};
  return String(cfg().displayName || (Array.isArray(c.adminNames) && c.adminNames[0]) || username());
}

function isConfigured() {
  const pw = password();
  return typeof pw === 'string' && pw.length > 0 && pw !== PLACEHOLDER;
}

const digest = (s) => crypto.createHash('sha256').update(String(s)).digest();

function safeEqual(a, b) {
  return crypto.timingSafeEqual(digest(a), digest(b));
}

// Changes whenever the username or password in config.json changes.
function fingerprint() {
  return crypto.createHmac('sha256', secret())
    .update('pw:' + username() + ':' + String(password() || ''))
    .digest('base64url')
    .slice(0, 16);
}

const b64 = (buf) => Buffer.from(buf).toString('base64url');

function sign(payload) {
  const body = b64(JSON.stringify(payload));
  const mac = crypto.createHmac('sha256', secret()).update(body).digest('base64url');
  return `${body}.${mac}`;
}

function verifyToken(token) {
  if (!token || typeof token !== 'string') return null;
  const [body, mac] = token.split('.');
  if (!body || !mac) return null;
  const expected = crypto.createHmac('sha256', secret()).update(body).digest('base64url');
  const a = Buffer.from(mac);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    if (!payload.e || payload.e < Date.now()) return null;
    return payload;
  } catch {
    return null;
  }
}

function parseCookies(header) {
  const out = {};
  String(header || '').split(';').forEach((part) => {
    const i = part.indexOf('=');
    if (i > 0) {
      try {
        out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
      } catch { /* ignore malformed cookie */ }
    }
  });
  return out;
}

function publicUser() {
  return {
    id: 'owner',
    name: displayName(),
    username: username(),
    role: 'owner',
    avatar: '/static/img/owner.jpg'
  };
}

function userFromRequest(req) {
  if (!isConfigured()) return null;
  const payload = verifyToken(parseCookies(req.headers.cookie)[COOKIE]);
  if (!payload || payload.u !== 'owner' || payload.pv !== fingerprint()) return null;
  return publicUser();
}

function cookieFor(remember, secure) {
  const ttl = remember ? 30 * DAY : DAY;
  const token = sign({ u: 'owner', pv: fingerprint(), e: Date.now() + ttl });
  const parts = [
    `${COOKIE}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax'
  ];
  if (remember) parts.push(`Max-Age=${Math.floor(ttl / 1000)}`);
  if (secure) parts.push('Secure');
  return parts.join('; ');
}

function clearCookie() {
  return `${COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;
}

function login({ username: u, password: pw }) {
  if (!isConfigured()) {
    return { notConfigured: true, error: 'The dashboard password is not set yet. Set "dashboard.password" in config.json (or the DASHBOARD_PASSWORD environment variable).' };
  }
  // Compare both fields every time so the response time does not reveal which one was wrong.
  const userOk = safeEqual(String(u || '').trim().toLowerCase(), username().toLowerCase());
  const passOk = safeEqual(String(pw || ''), password());
  if (!userOk || !passOk) return { error: 'Incorrect username or password.' };
  return { user: publicUser() };
}

// Simple in-memory limiter for login attempts per IP.
const hits = new Map();
function rateLimit(key, max = 8, windowMs = 5 * 60 * 1000) {
  const now = Date.now();
  const rec = hits.get(key);
  if (!rec || rec.reset < now) {
    hits.set(key, { count: 1, reset: now + windowMs });
    return true;
  }
  rec.count++;
  return rec.count <= max;
}
setInterval(() => {
  const now = Date.now();
  for (const [k, v] of hits) if (v.reset < now) hits.delete(k);
}, 60 * 1000).unref();

module.exports = {
  login,
  userFromRequest,
  cookieFor,
  clearCookie,
  publicUser,
  rateLimit,
  isConfigured
};
