// Shared live-data hub: counters, log + activity ring buffers and bot status.
// Everything the dashboard shows in "real time" flows through here, so the
// bot code only needs to call a few tiny helpers.
const EventEmitter = require('events');

const MAX_LOGS = 300;
const MAX_ACTIVITY = 60;

const hub = new EventEmitter();
hub.setMaxListeners(0);

hub.counters = { messages: 0, commands: 0, failed: 0, errors: 0 };
hub.logs = [];
hub.activity = [];
hub.state = { realtime: 'connecting', lastChange: Date.now() };

function stripAnsi(text) {
  return String(text).replace(/\x1b\[[0-9;]*m/g, '');
}

hub.pushLog = function pushLog(line) {
  const clean = stripAnsi(line);
  const match = clean.match(/^\[(ERROR|WARN|INFO|SUCCESS|SUCCES)\]\s*/i);
  let level = match ? match[1].toLowerCase() : 'info';
  if (level === 'succes') level = 'success';
  const entry = {
    t: Date.now(),
    level,
    text: match ? clean.slice(match[0].length) : clean
  };
  if (level === 'error') hub.counters.errors++;
  hub.logs.push(entry);
  if (hub.logs.length > MAX_LOGS) hub.logs.shift();
  hub.emit('log', entry);
  return entry;
};

hub.pushActivity = function pushActivity(entry) {
  const item = { t: Date.now(), ...entry };
  hub.activity.push(item);
  if (hub.activity.length > MAX_ACTIVITY) hub.activity.shift();
  hub.emit('activity', item);
  return item;
};

hub.countMessage = function countMessage() {
  hub.counters.messages++;
};

hub.countCommand = function countCommand(user, command, ok, error) {
  hub.counters.commands++;
  if (!ok) hub.counters.failed++;
  hub.pushActivity({ user, command, ok: !!ok, error: error || null });
};

hub.setRealtime = function setRealtime(status) {
  if (hub.state.realtime === status) return;
  hub.state = { realtime: status, lastChange: Date.now() };
  hub.emit('status', hub.state);
};

module.exports = hub;
