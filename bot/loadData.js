const fs = require('fs');
const path = require('path');
const { colors } = require('../func/colors.js');
const log = require('../logger/log.js');

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function loadingItem(type, name, index, total) {
  const progress = Math.round((index / total) * 100);
  const bar = '█'.repeat(Math.floor(progress / 5)) + '░'.repeat(20 - Math.floor(progress / 5));
  process.stdout.write(`\r  ${colors.cyan(type)} [${colors.green(bar)}] ${colors.yellow(progress + '%')} ${colors.gray(name)}`);
  await sleep(50);
}

function createFallbackStore(type = 'thread') {
  const store = new Map();
  return {
    get: async (id) => store.get(String(id)) || {},
    set: async (id, data = {}) => {
      store.set(String(id), { ...(store.get(String(id)) || {}), ...data });
      return true;
    },
    getAll: async () => Object.fromEntries(store.entries()),
    ...(type === 'thread'
      ? {
          setThreadInfo: async (threadID, info = {}) => {
            store.set(String(threadID), { ...(store.get(String(threadID)) || {}), ...info });
            return true;
          },
          getThreadInfo: async (threadID) => store.get(String(threadID)) || {}
        }
      : {})
  };
}

function ensureStoreMethods(store, type = 'thread') {
  const fallback = createFallbackStore(type);
  const target = store && typeof store === 'object' ? store : fallback;

  if (typeof target.get !== 'function') target.get = fallback.get;
  if (typeof target.set !== 'function') target.set = fallback.set;
  if (typeof target.getAll !== 'function') target.getAll = fallback.getAll;

  if (type === 'thread') {
    if (typeof target.setThreadInfo !== 'function') {
      target.setThreadInfo = async (threadID, info = {}) => {
        if (typeof target.set === 'function') return target.set(threadID, info);
        return fallback.setThreadInfo(threadID, info);
      };
    }
    if (typeof target.getThreadInfo !== 'function') {
      target.getThreadInfo = async (threadID) => {
        if (typeof target.get === 'function') return target.get(threadID);
        return fallback.getThreadInfo(threadID);
      };
    }
  }

  return target;
}

function safeRequireDatabaseModule(candidates) {
  for (const relPath of candidates) {
    try {
      const resolved = require.resolve(relPath, { paths: [__dirname] });
      delete require.cache[resolved];
      return require(resolved);
    } catch (_) {}
  }
  return null;
}

function normalizeMongoUri(raw) {
  const cleaned = String(raw || '').trim().replace(/^["']+|["']+$/g, '');
  if (!/^mongodb(\+srv)?:\/\//i.test(cleaned)) return null;
  return cleaned;
}

async function loadCommands() {
  const cmdsPath = path.join(process.cwd(), 'scripts', 'cmds');
  const config = global.KuRuMiV3.config;
  const skipList = config.options?.cmdSkip || [];

  if (!fs.existsSync(cmdsPath)) {
    fs.mkdirSync(cmdsPath, { recursive: true });
    return { loaded: 0, failed: 0 };
  }

  const cmdFiles = fs.readdirSync(cmdsPath).filter(f => f.endsWith('.js'));
  let loaded = 0;
  let failed = 0;

  console.log();
  console.log(colors.cyan('━'.repeat(60)));
  console.log(colors.cyanBright.bold('  Loading Commands'));
  console.log(colors.cyan('━'.repeat(60)));

  for (let i = 0; i < cmdFiles.length; i++) {
    const file = cmdFiles[i];
    const cmdName = file.replace('.js', '');

    if (skipList.includes(cmdName)) {
      await loadingItem('CMD', `${cmdName} (skipped)`, i + 1, cmdFiles.length);
      continue;
    }

    try {
      const cmdPath = path.join(cmdsPath, file);
      delete require.cache[require.resolve(cmdPath)];
      const cmd = require(cmdPath);

      if (cmd.config && cmd.config.name) {
        global.KuRuMiV3.commands.set(cmd.config.name, cmd);

        if (cmd.config.aliases && Array.isArray(cmd.config.aliases)) {
          for (const alias of cmd.config.aliases) {
            global.KuRuMiV3.commands.set(alias, cmd);
          }
        }

        loaded++;
        await loadingItem('CMD', cmdName, i + 1, cmdFiles.length);
      } else {
        failed++;
        await loadingItem('CMD', `${cmdName} (invalid config)`, i + 1, cmdFiles.length);
      }
    } catch (e) {
      failed++;
      await loadingItem('CMD', `${cmdName} (error)`, i + 1, cmdFiles.length);
      log.error('CMD', `Failed to load ${cmdName}: ${e.message}`);
    }
  }

  console.log();
  console.log(`  ${colors.green('✓')} Commands loaded: ${colors.greenBright(loaded)} | Failed: ${colors.redBright(failed)}`);

  return { loaded, failed };
}

async function loadEvents() {
  const eventsPath = path.join(process.cwd(), 'scripts', 'events');
  const config = global.KuRuMiV3.config;
  const skipList = config.options?.eventSkip || [];

  if (!fs.existsSync(eventsPath)) {
    fs.mkdirSync(eventsPath, { recursive: true });
    return { loaded: 0, failed: 0 };
  }

  const eventFiles = fs.readdirSync(eventsPath).filter(f => f.endsWith('.js'));
  let loaded = 0;
  let failed = 0;

  console.log();
  console.log(colors.cyan('━'.repeat(60)));
  console.log(colors.cyanBright.bold('  Loading Events'));
  console.log(colors.cyan('━'.repeat(60)));

  for (let i = 0; i < eventFiles.length; i++) {
    const file = eventFiles[i];
    const eventName = file.replace('.js', '');

    if (skipList.includes(eventName)) {
      await loadingItem('EVT', `${eventName} (skipped)`, i + 1, eventFiles.length);
      continue;
    }

    try {
      const eventPath = path.join(eventsPath, file);
      delete require.cache[require.resolve(eventPath)];
      const event = require(eventPath);

      if (event.config && event.config.name) {
        global.KuRuMiV3.events.set(event.config.name, event);
        loaded++;
        await loadingItem('EVT', eventName, i + 1, eventFiles.length);
      } else {
        failed++;
        await loadingItem('EVT', `${eventName} (invalid config)`, i + 1, eventFiles.length);
      }
    } catch (e) {
      failed++;
      await loadingItem('EVT', `${eventName} (error)`, i + 1, eventFiles.length);
      log.error('EVT', `Failed to load ${eventName}: ${e.message}`);
    }
  }

  console.log();
  console.log(`  ${colors.green('✓')} Events loaded: ${colors.greenBright(loaded)} | Failed: ${colors.redBright(failed)}`);

  return { loaded, failed };
}

async function loadDatabase() {
  const config = global.KuRuMiV3.config;
  const dbConfig = config.database || {};

  console.log();
  console.log(colors.cyan('━'.repeat(60)));
  console.log(colors.cyanBright.bold('  Loading Database'));
  console.log(colors.cyan('━'.repeat(60)));

  try {
    const mongoUri = normalizeMongoUri(dbConfig.mongoURL);

    if (dbConfig.type === 'mongodb' && mongoUri) {
      const mongoose = require('mongoose');
      await mongoose.connect(mongoUri);
      console.log(`  ${colors.green('✓')} MongoDB connected`);
    } else {
      if (dbConfig.type === 'mongodb' && dbConfig.mongoURL) {
        console.log(`  ${colors.yellow('!')} Invalid MONGO_URL format; falling back to JSON database`);
      }
      const jsonPath = dbConfig.jsonPath || './database/data';
      if (!fs.existsSync(jsonPath)) {
        fs.mkdirSync(jsonPath, { recursive: true });
      }
      console.log(`  ${colors.green('✓')} JSON database initialized`);
    }

    const rawUserData = safeRequireDatabaseModule(['../database/userdata.js', '../database/userData.js']);
    const rawThreadData = safeRequireDatabaseModule(['../database/threaddata.js', '../database/threadData.js']);

    const userStore = ensureStoreMethods(rawUserData, 'user');
    const threadStore = ensureStoreMethods(rawThreadData, 'thread');

    global.KuRuMiV3.userData = userStore;
    global.KuRuMiV3.usersData = userStore;
    global.KuRuMiV3.threadData = threadStore;
    global.KuRuMiV3.threadsData = threadStore;
  } catch (e) {
    console.log(`  ${colors.red('✗')} Database error: ${e.message}`);

    const userStore = createFallbackStore('user');
    const threadStore = createFallbackStore('thread');

    global.KuRuMiV3.userData = userStore;
    global.KuRuMiV3.usersData = userStore;
    global.KuRuMiV3.threadData = threadStore;
    global.KuRuMiV3.threadsData = threadStore;
  }
}

async function loadData() {
  const cmdResult = await loadCommands();
  const eventResult = await loadEvents();
  await loadDatabase();

  console.log();
  console.log(colors.cyan('━'.repeat(60)));
  console.log(colors.greenBright.bold('  All modules loaded successfully!'));
  console.log(colors.cyan('━'.repeat(60)));
  console.log();

  return {
    commands: cmdResult,
    events: eventResult
  };
}

module.exports = loadData;