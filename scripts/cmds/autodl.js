// Ported from the GoatBot "autodl" command (original by Dipto).
const { isSupportedLink, firstUrl, downloadAndSend, safeReact } = require('../../utils/downloader.js');

const handled = new Set();

module.exports = {
  config: {
    name: "autodl",
    version: "2.0",
    author: "NISAN EDITZ | InstagramBot",
    countDown: 3,
    role: 0,
    shortDescription: "Auto download media links",
    longDescription: "Send a TikTok, Facebook, Instagram, YouTube, X/Twitter or Pinterest link and the bot downloads it automatically",
    category: "media",
    guide: {
      en: "Just send a supported link (no prefix needed)"
    }
  },

  NE: async function () {},

  onStart: async function (params) {
    return this.NE(params);
  },

  onChat: async function ({ message, event }) {
    const features = global.KuRuMiV3?.config?.features || {};
    if (features.autoDownload === false || features.autodl === false) return;

    const body = String(event?.body || '').trim();
    if (!body || !isSupportedLink(body)) return;

    const key = event.messageID || `${event.threadID}_${body}`;
    if (handled.has(key)) return;
    handled.add(key);
    if (handled.size > 300) handled.delete(handled.values().next().value);

    const link = firstUrl(body);
    if (!link) return;

    await safeReact(message, '⌛', event.messageID);
    try {
      const { sent } = await downloadAndSend(message, link);
      await safeReact(message, sent ? '✅' : '❌', event.messageID);
    } catch (err) {
      console.error('[autodl]', err.message);
      await safeReact(message, '❌', event.messageID);
      try {
        await message.reply(`Error: ${err.message}`);
      } catch {
        /* ignore */
      }
    }
  }
};