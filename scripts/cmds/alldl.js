// Ported from the GoatBot "alldl" command (original by Dipto).
const { firstUrl, downloadAndSend, safeReact } = require('../../utils/downloader.js');

module.exports = {
  config: {
    name: "alldl",
    aliases: ["dl", "download"],
    version: "1.1",
    author: "NISAN EDITZ | InstagramBot",
    countDown: 5,
    role: 0,
    shortDescription: "Download video from a link",
    longDescription: "Download a video or photo from TikTok, Facebook, Instagram, YouTube, X/Twitter and more",
    category: "media",
    guide: {
      en: "{pn} [video_link] - or reply to a message that contains a link"
    }
  },

  NE: async function ({ message, args, event, prefix }) {
    const source = args[0] || event.messageReply?.body || '';
    const link = firstUrl(source);
    if (!link) {
      return message.reply(`Please give a link or reply to a message with a link.\nUsage: ${prefix}alldl [video_link]`);
    }

    await safeReact(message, '⏳', event.messageID);
    try {
      const { sent } = await downloadAndSend(message, link);
      await safeReact(message, sent ? '✅' : '❎', event.messageID);
    } catch (err) {
      await safeReact(message, '❎', event.messageID);
      return message.reply(`Error: ${err.message}`);
    }
  },

  onStart: async function (params) {
    return this.NE(params);
  }
};
