// Environment support so the same code runs on Railway, Replit, Render, Docker, a VPS ...
//  - reads a local ".env" file (KEY=value per line) when one exists; real environment variables win
//  - lets environment variables override config.json (handy when the repo is public)
const fs = require('fs');
const path = require('path');

function loadDotEnv(file = path.join(process.cwd(), '.env')) {
  let text;
  try { text = fs.readFileSync(file, 'utf8'); } catch { return false; }

  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq < 1) continue;
    const key = line.slice(0, eq).replace(/^export\s+/, '').trim();
    let val = line.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1).replace(/\\n/g, '\n');
    }
    if (process.env[key] === undefined) process.env[key] = val;
  }
  return true;
}

const truthy = (v) => /^(1|true|yes|on)$/i.test(String(v).trim());

function applyEnvOverrides(config) {
  const e = process.env;
  config.dashboard = config.dashboard || {};
  config.database = config.database || {};
  config.session = config.session || {};

  if (e.BOT_NAME) config.botName = e.BOT_NAME;
  if (e.PREFIX) config.prefix = e.PREFIX;
  if (e.ADMIN_UIDS) config.adminUIDs = e.ADMIN_UIDS.split(',').map((s) => s.trim()).filter(Boolean);
  if (e.MONGO_URL) { config.database.type = 'mongodb'; config.database.mongoURL = e.MONGO_URL; }
  if (e.DATA_DIR) config.database.jsonPath = e.DATA_DIR;
  if (e.SESSION_DIR) config.session.sessionPath = e.SESSION_DIR;
  if (e.DASHBOARD_HOST) config.dashboard.host = e.DASHBOARD_HOST;
  if (e.DASHBOARD_ENABLED !== undefined && e.DASHBOARD_ENABLED !== '') config.dashboard.enabled = truthy(e.DASHBOARD_ENABLED);
  return config;
}

module.exports = { loadDotEnv, applyEnvOverrides };
