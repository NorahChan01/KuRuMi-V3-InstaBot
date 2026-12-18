// Finds the Instagram cookies and turns them into the array format the login code needs.
//
// Where cookies come from (first one found wins):
//   1. environment variable  IG_COOKIES  (also COOKIE_JSON / IG_COOKIE)   <- use this on Render/hosting
//   2. the cookie.json file
//
// Accepted formats: a Cookie-Editor / browser JSON export (array), {"cookies": [...]},
// a {"sessionid": "...", ...} map, a raw "sessionid=...; csrftoken=..." header string,
// or any of those encoded as base64.
const fs = require('fs');
const os = require('os');
const path = require('path');

const ENV_NAMES = ['IG_COOKIES', 'COOKIE_JSON', 'IG_COOKIE'];

function fromEnv() {
  for (const name of ENV_NAMES) {
    const v = process.env[name];
    if (v && v.trim()) return { text: v.trim(), source: `environment variable ${name}` };
  }
  return null;
}

function fromFile(cookiePath) {
  try {
    if (!fs.existsSync(cookiePath)) return null;
    const text = fs.readFileSync(cookiePath, 'utf8').trim();
    return text ? { text, source: path.basename(cookiePath) } : null;
  } catch {
    return null;
  }
}

function tryJSON(text) {
  try { return JSON.parse(text); } catch { return undefined; }
}

function tryBase64(text) {
  if (!/^[A-Za-z0-9+/=\s]+$/.test(text) || text.length < 40) return null;
  try {
    const decoded = Buffer.from(text, 'base64').toString('utf8').trim();
    return /^[[{]/.test(decoded) || /sessionid=/.test(decoded) ? decoded : null;
  } catch {
    return null;
  }
}

function toCookie(name, value) {
  return { domain: '.instagram.com', path: '/', name: String(name).trim(), value: String(value).trim(), secure: true, httpOnly: false };
}

function normalize(text, depth = 0) {
  if (depth === 0) {
    const decoded = tryBase64(text); // base64 first: its "=" padding looks like a header string
    if (decoded) return normalize(decoded, 1);
  }

  let data = tryJSON(text);

  if (data === undefined) {
    // "a=b; c=d" header string
    if (/^[^=;\s]+=.*/.test(text) && !text.startsWith('{') && !text.startsWith('[')) {
      const list = text.split(';').map((p) => p.trim()).filter(Boolean).map((p) => {
        const i = p.indexOf('=');
        return i > 0 ? toCookie(p.slice(0, i), p.slice(i + 1)) : null;
      }).filter(Boolean);
      if (list.length) return list;
    }
    return [];
  }

  if (typeof data === 'string') return depth < 2 ? normalize(data, depth + 1) : [];
  if (Array.isArray(data)) {
    return data.filter((c) => c && c.name && c.value !== undefined)
      .map((c) => Object.assign({ domain: '.instagram.com', path: '/' }, c, { name: String(c.name), value: String(c.value) }));
  }
  if (data && Array.isArray(data.cookies)) return normalize(JSON.stringify(data.cookies), depth + 1);
  if (data && typeof data === 'object') {
    return Object.entries(data).filter(([, v]) => typeof v === 'string' || typeof v === 'number').map(([k, v]) => toCookie(k, v));
  }
  return [];
}

// Returns { cookies, source } or null when there is nothing at all.
function readCookies(cookiePath) {
  const found = fromEnv() || fromFile(cookiePath);
  if (!found) return null;
  return { cookies: normalize(found.text), source: found.source };
}

// loadBrowserCookies() wants a file path, so write the cleaned list to a private temp file.
function writeTempFile(cookies) {
  const file = path.join(os.tmpdir(), `ig-cookies-${process.pid}-${Date.now()}.json`);
  fs.writeFileSync(file, JSON.stringify(cookies), { mode: 0o600 });
  return file;
}

const hasEnvCookies = () => Boolean(fromEnv());

module.exports = { readCookies, writeTempFile, hasEnvCookies };
