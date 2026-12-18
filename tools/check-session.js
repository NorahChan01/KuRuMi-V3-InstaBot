// Run:  npm run check        (reads IG_COOKIES from the environment / .env, or cookie.json)
// Tells you whether Instagram accepts your cookies FROM THIS MACHINE.
// Run it on your own PC and on the host (Render, VPS...) and compare.
process.chdir(require('path').resolve(__dirname, '..'));
const { loadDotEnv } = require('../func/env.js');
loadDotEnv();
const axios = require('axios');
const { readCookies } = require('../bot/login/cookieSource.js');

const found = readCookies('./cookie.json');
if (!found || !found.cookies.length) {
  console.log('No cookies found. Set IG_COOKIES (env or .env) or fill cookie.json.');
  process.exit(1);
}
const jar = {};
for (const c of found.cookies) if (c && c.name) jar[c.name] = c.value;
const need = ['sessionid', 'ds_user_id', 'csrftoken'];
const missing = need.filter((k) => !jar[k]);
console.log(`Cookies from ${found.source}: ${Object.keys(jar).length} (${Object.keys(jar).join(', ')})`);
if (missing.length) console.log('MISSING:', missing.join(', '));

const cookie = Object.entries(jar).map(([k, v]) => `${k}=${v}`).join('; ');
const headers = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
  'Accept': '*/*',
  'X-IG-App-ID': '936619743392459',
  'X-ASBD-ID': '129477',
  'X-IG-WWW-Claim': '0',
  'X-Requested-With': 'XMLHttpRequest',
  'X-CSRFToken': jar.csrftoken || '',
  'Referer': 'https://www.instagram.com/',
  Cookie: cookie,
};

async function probe(label, url) {
  try {
    const r = await axios.get(url, { headers, timeout: 20000, validateStatus: () => true });
    const d = r.data && typeof r.data === 'object' ? r.data : {};
    const note = d.user?.username ? ` user=@${d.user.username}` : d.message ? ` message="${d.message}"` : d.seq_id ? ` seq_id=${d.seq_id}` : '';
    console.log(`${r.status >= 200 && r.status < 300 ? 'OK  ' : 'FAIL'} ${label}: HTTP ${r.status}${note}`);
    if (r.status >= 300) console.log('     body:', (typeof r.data === 'string' ? r.data : JSON.stringify(r.data)).slice(0, 300).replace(/\s+/g, ' '));
    return r.status;
  } catch (e) {
    console.log(`FAIL ${label}: ${e.code || e.message}`);
    return 0;
  }
}

async function libraryProbe() {
  console.log('\n--- Library probe (the exact path the bot uses) ---');
  try {
    const pkg = require('kurumi-insta-chat-api/package.json');
    const { IgApiClient } = require('kurumi-insta-chat-api/dist/index');
    const Req = require('kurumi-insta-chat-api/dist/core/request.js');
    console.log(`kurumi-insta-chat-api v${pkg.version} | syntheticAuthorization: ${typeof Req.prototype.syntheticAuthorization === 'function' ? 'YES' : 'NO (old library installed! run: npm install github:N1SA9EDITZ/kurumi-insta-chat-api)'}`);
    const { writeTempFile } = require('../bot/login/cookieSource.js');
    const { loadBrowserCookies, applyCookiesToClient } = require('../utils/cookieConverter.js');
    const ig = new IgApiClient();
    await applyCookiesToClient(ig, loadBrowserCookies(writeTempFile(found.cookies)));
    const auth = ig.request.syntheticAuthorization && ig.request.syntheticAuthorization();
    console.log('Authorization header built:', auth ? auth.slice(0, 30) + '...' : 'none');
    for (const [label, req] of [
      ['Mobile current_user', { method: 'GET', url: '/api/v1/accounts/current_user/', qs: { edit: true } }],
      ['Mobile inbox      ', { method: 'GET', url: '/api/v1/direct_v2/inbox/' }],
    ]) {
      try {
        const r = await ig.request.send(req);
        const b = r.body || {};
        console.log(`OK   ${label}: ${b.user?.username ? 'user=@' + b.user.username : 'seq_id=' + b.seq_id}`);
      } catch (e) {
        console.log(`FAIL ${label}: ${e.message}`);
        console.log('     response body:', JSON.stringify(e.response?.data ?? e.data ?? null).slice(0, 400));
      }
    }
  } catch (e) {
    console.log('Library probe crashed:', e.message);
  }
}

(async () => {
  console.log('\nTesting Instagram from this machine...\n');
  const me = await probe('Account (web)', 'https://www.instagram.com/api/v1/accounts/current_user/?edit=true');
  const inbox = await probe('Inbox   (web)', 'https://www.instagram.com/api/v1/direct_v2/inbox/?persistentBadging=true&folder=&limit=5&thread_message_limit=5');
  console.log('');
  if (me === 200 && inbox === 200) console.log('RESULT: cookies are valid here. The bot should receive messages from this machine.');
  else if (me === 200) console.log('RESULT: cookies are valid but the inbox is refused (account restricted/checkpoint?). Open Instagram in a browser and approve any prompt.');
  else if (me === 401 || me === 403 || me === 302) console.log('RESULT: Instagram rejects these cookies from this machine. Either they expired / were logged out, or this IP is blocked. If it works on your PC but not on the host, the host IP is blocked: use a VPS / home PC.');
  else console.log('RESULT: could not verify. Check the lines above.');
  await libraryProbe();
  console.log('\nSend the whole output above to your developer.');
})();
