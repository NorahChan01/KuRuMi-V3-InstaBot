// Ported from the GoatBot "uptime" command. Sends a dashboard picture when "jimp" is installed
// (and Instagram accepts the upload), otherwise the same information as text.
const os = require("os");
const { execSync } = require("child_process");

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes.toFixed(1)} B`;
  if (bytes < 1024 ** 2) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 ** 3) return `${(bytes / 1024 ** 2).toFixed(1)} MB`;
  if (bytes < 1024 ** 4) return `${(bytes / 1024 ** 3).toFixed(1)} GB`;
  return `${(bytes / 1024 ** 4).toFixed(2)} TB`;
}

function formatDiskGB(gb) {
  if (gb < 0.001) return `${(gb * 1024 * 1024).toFixed(1)} KB`;
  if (gb < 1) return `${(gb * 1024).toFixed(1)} MB`;
  if (gb < 1024) return `${gb.toFixed(1)} GB`;
  return `${(gb / 1024).toFixed(2)} TB`;
}

function duration(seconds) {
  const s = Math.floor(seconds);
  return `${Math.floor(s / 86400)}d ${Math.floor((s % 86400) / 3600)}h ${Math.floor((s % 3600) / 60)}m ${s % 60}s`;
}

function readDisk() {
  try {
    const out = execSync("df -BGB / --output=used,size 2>/dev/null | tail -1", { timeout: 3000 }).toString().trim();
    const [used, size] = out.split(/\s+/).map((v) => parseFloat(v));
    if (used >= 0 && size > 0) return { used, size };
  } catch { /* df is not available (Windows) */ }
  return null;
}

async function buildImage(rows, ramPercent, diskPercent) {
  let jimpLib;
  try { jimpLib = require("jimp"); } catch { return null; }
  const { Jimp, loadFont } = jimpLib;
  const { SANS_16_WHITE } = require("jimp/fonts");

  const W = 900, H = 460;
  const image = new Jimp({ width: W, height: H, color: 0x0d1117ff });
  const paint = (x, y, w, h, r, g, b) => image.scan(x, y, w, h, function (px, py, idx) {
    this.bitmap.data[idx] = r;
    this.bitmap.data[idx + 1] = g;
    this.bitmap.data[idx + 2] = b;
    this.bitmap.data[idx + 3] = 0xff;
  });

  paint(0, 0, W, 4, 0x00, 0xe5, 0xff);
  const font = await loadFont(SANS_16_WHITE);
  image.print({ font, x: 30, y: 20, text: "UPTIME DASHBOARD" });

  const startY = 70, rowH = 34;
  rows.forEach(([label, value], i) => {
    const y = startY + i * rowH;
    if (i % 2 === 0) paint(30, y - 4, W - 340, 28, 0x18, 0x1c, 0x22);
    image.print({ font, x: 42, y, text: label });
    image.print({ font, x: 300, y, text: value.length > 27 ? value.slice(0, 26) + "..." : value });
  });

  const bar = (x, y, w, h, percent, label) => {
    paint(x, y, w, h, 0x30, 0x30, 0x35);
    const fill = Math.round((Math.min(percent, 100) / 100) * w);
    if (fill > 0) paint(x, y, fill, h, 0x00, 0xe5, 0xff);
    image.print({ font, x, y: y - 20, text: `${label}: ${percent}%` });
  };
  bar(600, 90, 260, 24, ramPercent, "RAM");
  bar(600, 160, 260, 24, diskPercent, "DISK");

  image.print({ font, x: 42, y: H - 40, text: "Developer: NISAN EDITZ" });
  return image.getBuffer("image/jpeg");
}

module.exports = {
  config: {
    name: "uptime",
    aliases: ["upt", "up"],
    version: "2.3",
    author: "NISAN EDITZ | InstagramBot",
    countDown: 5,
    role: 0,
    shortDescription: "View bot uptime and system stats",
    longDescription: "Bot uptime, RAM, disk, CPU, users and threads (with a dashboard picture when possible)",
    category: "system",
    guide: {
      en: "{pn}"
    }
  },

  NE: async function ({ message, usersData, threadsData }) {
    const [allUsers, allThreads] = await Promise.all([
      usersData.getAll().catch(() => []),
      threadsData.getAll().catch(() => [])
    ]);

    const botUptime = duration((Date.now() - global.KuRuMiV3.startTime) / 1000);
    const serverUptime = duration(os.uptime());

    const totalMem = os.totalmem();
    const usedMem = totalMem - os.freemem();
    const ramPercent = Math.round((usedMem / totalMem) * 100);
    const ramStr = `${formatBytes(usedMem)} / ${formatBytes(totalMem)} (${ramPercent}%)`;

    const cpus = os.cpus();
    const cpuModel = cpus.length ? `${cpus[0].model} (${cpus.length} cores)` : "Unknown";
    const load = os.loadavg()[0];
    const loadPercent = cpus.length ? Math.min((load / cpus.length) * 100, 100).toFixed(1) : "0.0";
    const loadStr = `${load.toFixed(2)} (${loadPercent}%)`;

    const disk = readDisk();
    const diskPercent = disk ? Math.round((disk.used / disk.size) * 100) : 0;
    const diskStr = disk ? `${formatDiskGB(disk.used)} / ${formatDiskGB(disk.size)} (${diskPercent}%)` : "N/A";

    const platform = `${os.platform()} (${os.arch()})`;
    const rows = [
      ["Bot Uptime:", botUptime],
      ["Server Uptime:", serverUptime],
      ["CPU:", cpuModel],
      ["Load:", loadStr],
      ["RAM:", ramStr],
      ["Disk:", diskStr],
      ["Users:", String(allUsers.length)],
      ["Threads:", String(allThreads.length)],
      ["System:", platform],
      ["Node.js:", process.version]
    ];

    const text = [
      "UPTIME DASHBOARD",
      "",
      `Bot Uptime: ${botUptime}`,
      `Server Uptime: ${serverUptime}`,
      `CPU: ${cpuModel}`,
      `Load: ${loadStr}`,
      `RAM: ${ramStr}`,
      `Disk: ${diskStr}`,
      `Users: ${allUsers.length}`,
      `Threads: ${allThreads.length}`,
      `System: ${platform}`,
      `Node.js: ${process.version}`,
      "",
      "Developer: NISAN EDITZ"
    ].join("\n");

    try {
      const picture = await buildImage(rows, ramPercent, diskPercent);
      if (picture) {
        await message.sendPhoto(picture, {});
      }
    } catch (e) {
      console.error("Uptime picture skipped:", e.message);
    }
    return message.reply(text);
  },

  onStart: async function (params) {
    return this.NE(params);
  }
};
