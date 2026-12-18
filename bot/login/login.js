const fs = require('fs');
const path = require('path');
const readline = require('readline-sync');
const { IgApiClient, RealtimeClient } = require('kurumi-ica/dist/index');
const { colors } = require('../../func/colors.js');
const { readCookies, writeTempFile, hasEnvCookies } = require('./cookieSource.js');
const { loadBrowserCookies, validateCookies, applyCookiesToClient, validateCookieSession } = require('../../utils/cookieConverter.js');

function getBotVersion() {
  let dir = __dirname;
  for (let i = 0; i < 8; i++) {
    const pkgPath = path.join(dir, 'package.json');
    if (fs.existsSync(pkgPath)) {
      try {
        return JSON.parse(fs.readFileSync(pkgPath, 'utf8')).version || 'unknown';
      } catch (_) {
        return 'unknown';
      }
    }
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  return 'unknown';
}

const BOT_VERSION = getBotVersion();

function getLogo() {
  const boxWidth = 62;
  const versionText = `v${BOT_VERSION} | NISAN EDITZ`;
  const pad = Math.max(0, boxWidth - versionText.length);
  const left = Math.floor(pad / 2);
  const right = pad - left;

  return `
${colors.cyan('╔══════════════════════════════════════════════════════════════╗')}
${colors.cyan('║')}     ${colors.cyanBright.bold('KuRuMi Instagram Automation Bot')}                    ${colors.cyan('║')}
${colors.cyan('║')}${' '.repeat(left)}${colors.gray(versionText)}${' '.repeat(right)}${colors.cyan('║')}
${colors.cyan('╚══════════════════════════════════════════════════════════════╝')}
`;
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function loadingAnimation(text, duration = 1200) {
  const frames = ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏'];
  const endTime = Date.now() + duration;
  let i = 0;

  while (Date.now() < endTime) {
    process.stdout.write(`\r${colors.cyan(frames[i % frames.length])} ${text}`);
    await sleep(80);
    i++;
  }
  process.stdout.write(`\r${colors.green('✓')} ${text}\n`);
}

async function progressBar(text, steps = 10, duration = 1200) {
  const filled = '█';
  const empty = '░';

  for (let i = 0; i <= steps; i++) {
    const bar = filled.repeat(i) + empty.repeat(steps - i);
    const percent = Math.round((i / steps) * 100);
    process.stdout.write(`\r${colors.cyan(text)} [${colors.green(bar)}] ${colors.yellow(percent + '%')}`);
    await sleep(duration / steps);
  }
  console.log();
}

function syncCookieUserId(ig, userId) {
  if (!userId) return;
  const idStr = String(userId);
  if (!ig.state) ig.state = {};
  if (!ig.state.cookieUserId) {
    ig.state.cookieUserId = idStr;
  }
}

async function loginWithCookies(ig, cookiePath, sessionPath) {
  console.log(`${colors.cyan('●')} ${colors.cyanBright('Cookie-based authentication enabled')}`);
  await loadingAnimation('Loading browser cookies...', 800);

  let tmpFile = null;
  try {
    const found = readCookies(cookiePath);
    if (!found || !found.cookies.length) {
      throw new Error('No cookies found. Set IG_COOKIES env or fill cookie.json');
    }

    tmpFile = writeTempFile(found.cookies);
    const browserCookies = loadBrowserCookies(tmpFile);
    validateCookies(browserCookies);

    await loadingAnimation('Applying cookies to session...', 1000);
    const { dsUserId } = await applyCookiesToClient(ig, browserCookies);
    syncCookieUserId(ig, dsUserId);

    await loadingAnimation('Validating session with Instagram...', 1200);
    const validation = await validateCookieSession(ig);

    if (!validation.valid) {
      console.log(`${colors.red('✗')} ${colors.redBright('Session validation failed: ' + validation.error)}`);
      return false;
    }

    syncCookieUserId(ig, validation.userId || dsUserId);

    const sessionDir = path.dirname(sessionPath);
    if (!fs.existsSync(sessionDir)) {
      fs.mkdirSync(sessionDir, { recursive: true });
    }

    try {
      const session = await ig.saveSession();
      fs.writeFileSync(sessionPath, JSON.stringify(session, null, 2));
    } catch (_) {}

    return true;
  } catch (e) {
    console.log(`${colors.red('✗')} ${colors.redBright('Cookie authentication failed: ' + e.message)}`);
    return false;
  } finally {
    if (tmpFile) {
      try { fs.unlinkSync(tmpFile); } catch (_) {}
    }
  }
}

async function login() {
  if (process.stdout.isTTY) console.clear();
  console.log(getLogo());

  const config = global.KuRuMiV3.config;
  const sessionPath = path.resolve(process.cwd(), config.session?.sessionPath || './session', 'session.json');
  const cookiePath = path.resolve(process.cwd(), config.cookieAuth?.cookiePath || './cookie.json');
  const useCookieAuth = config.cookieAuth?.enabled === true;

  const ig = new IgApiClient();
  let email = process.env.IG_EMAIL || config.credentials?.email || '';
  let password = process.env.IG_PASSWORD || config.credentials?.password || '';

  let sessionLoaded = false;

  if (useCookieAuth && (hasEnvCookies() || fs.existsSync(cookiePath))) {
    sessionLoaded = await loginWithCookies(ig, cookiePath, sessionPath);
  }

  if (!sessionLoaded && fs.existsSync(sessionPath)) {
    try {
      const session = JSON.parse(fs.readFileSync(sessionPath, 'utf8'));
      await ig.loadSession(session);
      const isValid = await ig.isSessionValid();
      if (isValid) {
        sessionLoaded = true;
      }
    } catch (e) {
      console.log(`${colors.red('✗')} ${colors.redBright('Failed to load session: ' + e.message)}`);
    }
  }

  const interactive = Boolean(process.stdin.isTTY);
  if (!sessionLoaded && !interactive && !(email && password)) {
    throw new Error('Instagram login required but no valid cookies were found.');
  }

  if (!sessionLoaded) {
    if (!email) email = readline.question(colors.yellow('  Enter Email/Username: '));
    if (!password) password = readline.question(colors.yellow('  Enter Password: '), { hideEchoBack: true });

    let loginSuccess = false;
    let attempts = 0;
    const maxAttempts = 3;

    while (!loginSuccess && attempts < maxAttempts) {
      attempts++;
      try {
        await progressBar('Connecting to Instagram', 15, 2000);
        await ig.login({
          username: email.includes('@') ? email.split('@')[0] : email,
          password,
          email
        });
        loginSuccess = true;

        if (config.session?.autoSave !== false) {
          const sessionDir = path.dirname(sessionPath);
          if (!fs.existsSync(sessionDir)) fs.mkdirSync(sessionDir, { recursive: true });
          const session = await ig.saveSession();
          fs.writeFileSync(sessionPath, JSON.stringify(session, null, 2));
        }
      } catch (e) {
        if (attempts < maxAttempts && interactive) {
          email = readline.question(colors.yellow('  Enter Email/Username: '));
          password = readline.question(colors.yellow('  Enter Password: '), { hideEchoBack: true });
        } else {
          throw new Error(interactive ? 'Max login attempts reached' : 'Instagram rejected login: ' + e.message);
        }
      }
    }
  }

  let userInfo = {};
  try {
    userInfo = await ig.account.currentUser();
    const pk = String(userInfo.pk || userInfo.pk_id || '');
    syncCookieUserId(ig, pk);
    global.KuRuMiV3.botInfo = {
      username: userInfo.username || null,
      userId: pk || null,
      fullName: userInfo.full_name || null,
      avatar: userInfo.profile_pic_url || null
    };
  } catch (_) {
    console.log(`  ${colors.yellow('Could not fetch user info')}`);
  }

  let realtime = null;
  try {
    realtime = new RealtimeClient(ig);
    await realtime.connect();
    console.log(`${colors.green('✓')} ${colors.greenBright('Realtime connected!')}`);
  } catch (e) {
    console.log(`${colors.yellow('!')} ${colors.yellowBright('Realtime connection warning: ' + e.message)}`);
  }

  const api = {
    direct: ig.direct,
    user: ig.user,
    account: ig.account,
    media: ig.media,
    dm: ig.dm,
    sendText: async (threadId, text) => ig.direct.sendText(threadId, text),
    getUserInfo: async (userId) => ig.user.info(userId),
    getThreadInfo: async (threadId) => ig.directThread.getThread(threadId)
  };

  return { client: ig, realtime, api };
}

module.exports = login;
