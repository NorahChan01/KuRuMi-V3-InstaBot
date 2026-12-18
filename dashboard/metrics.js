// System + process metrics sampler (CPU, memory, disk, event-loop lag, ...).
// Uses only Node built-ins. A single 1s timer feeds every connected browser.
const os = require('os');
const fs = require('fs');
const hub = require('./hub.js');

const HISTORY = 60;
const cores = os.cpus().length || 1;

const history = { cpu: [], proc: [], mem: [], t: [] };
let latest = null;

let prevCpu = readCpuTimes();
let prevProc = process.cpuUsage();
let prevTick = process.hrtime.bigint();
let lagMs = 0;
let expected = Date.now() + 1000;

function readCpuTimes() {
  let idle = 0;
  let total = 0;
  for (const c of os.cpus()) {
    for (const k of Object.keys(c.times)) total += c.times[k];
    idle += c.times.idle;
  }
  return { idle, total };
}

function diskUsage() {
  try {
    if (typeof fs.statfsSync !== 'function') return null;
    const s = fs.statfsSync(process.cwd());
    const total = s.blocks * s.bsize;
    const free = s.bavail * s.bsize;
    if (!total) return null;
    return { total, free, used: total - free };
  } catch {
    return null;
  }
}

function clamp(n, lo, hi) {
  return Math.max(lo, Math.min(hi, n));
}

function sample() {
  const now = Date.now();
  lagMs = Math.max(0, now - expected);
  expected = now + 1000;

  // System-wide CPU %
  const cur = readCpuTimes();
  const dTotal = cur.total - prevCpu.total;
  const dIdle = cur.idle - prevCpu.idle;
  const sysCpu = dTotal > 0 ? clamp((1 - dIdle / dTotal) * 100, 0, 100) : 0;
  prevCpu = cur;

  // Bot process CPU % (share of one core)
  const hr = process.hrtime.bigint();
  const elapsedUs = Number(hr - prevTick) / 1000;
  const usage = process.cpuUsage();
  const usedUs = usage.user - prevProc.user + (usage.system - prevProc.system);
  const procCpu = elapsedUs > 0 ? clamp((usedUs / elapsedUs) * 100, 0, 100) : 0;
  prevProc = usage;
  prevTick = hr;

  const mem = process.memoryUsage();
  const totalMem = os.totalmem();
  const freeMem = os.freemem();

  latest = {
    t: now,
    cpu: round(sysCpu),
    procCpu: round(procCpu),
    mem: {
      rss: mem.rss,
      heapUsed: mem.heapUsed,
      heapTotal: mem.heapTotal,
      external: mem.external,
      systemTotal: totalMem,
      systemFree: freeMem,
      systemUsedPct: round(((totalMem - freeMem) / totalMem) * 100),
      procPct: round((mem.rss / totalMem) * 100)
    },
    lag: lagMs,
    load: os.loadavg().map(round),
    uptime: {
      bot: Math.max(0, now - (global.KuRuMiV3?.startTime || now)),
      process: Math.round(process.uptime() * 1000),
      system: Math.round(os.uptime() * 1000)
    }
  };

  history.t.push(now);
  history.cpu.push(latest.cpu);
  history.proc.push(latest.procCpu);
  history.mem.push(latest.mem.systemUsedPct);
  for (const key of Object.keys(history)) {
    if (history[key].length > HISTORY) history[key].shift();
  }

  hub.emit('sample', latest);
}

function round(n) {
  return Math.round(n * 10) / 10;
}

function staticInfo() {
  const cpus = os.cpus();
  return {
    hostname: os.hostname(),
    platform: `${os.type()} ${os.release()}`,
    arch: os.arch(),
    node: process.version,
    pid: process.pid,
    cpuModel: (cpus[0] && cpus[0].model ? cpus[0].model : 'Unknown').replace(/\s+/g, ' ').trim(),
    cores,
    totalMem: os.totalmem()
  };
}

let timer = null;
function start() {
  if (timer) return;
  sample();
  timer = setInterval(sample, 1000);
  timer.unref();
}

module.exports = {
  start,
  history,
  staticInfo,
  disk: diskUsage,
  latest: () => latest
};
