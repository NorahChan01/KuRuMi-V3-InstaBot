// Shared helpers for the autodl / alldl commands.
const axios = require('axios');

const BASE_URL_JSON = 'https://noobs-api-team-url.vercel.app/N1SA9/baseApiUrl.json';
const LINK_RE = /^https?:\/\/(?:www\.|m\.|vt\.|vm\.)?(?:tiktok\.com|facebook\.com|fb\.watch|instagram\.com|youtu\.be|youtube\.com|x\.com|twitter\.com|pin\.it|pinterest\.com)(?:[\/?#]|$)/i;

let cachedBase = { url: null, at: 0 };

async function baseApiUrl() {
  if (cachedBase.url && Date.now() - cachedBase.at < 10 * 60 * 1000) return cachedBase.url;
  const res = await axios.get(BASE_URL_JSON, { timeout: 15000 });
  if (!res.data || !res.data.api) throw new Error('Download API address is not available right now');
  cachedBase = { url: res.data.api, at: Date.now() };
  return cachedBase.url;
}

function isSupportedLink(text) {
  return LINK_RE.test(String(text || '').trim());
}

function firstUrl(text) {
  const m = String(text || '').match(/https?:\/\/\S+/);
  return m ? m[0] : null;
}

async function resolveMedia(url) {
  const base = await baseApiUrl();
  const res = await axios.get(`${base}/alldl`, { params: { url }, timeout: 60000 });
  const d = res.data || {};
  if (!d.result || typeof d.result !== 'string') {
    throw new Error(d.error || d.message || 'The download API found no media for this link');
  }
  return { result: d.result, caption: d.cp || '' };
}

async function shorten(url) {
  try {
    const res = await axios.get('https://tinyurl.com/api-create.php', { params: { url }, timeout: 10000 });
    return typeof res.data === 'string' && res.data.startsWith('http') ? res.data : url;
  } catch {
    return url;
  }
}

async function downloadBuffer(url) {
  const res = await axios.get(url, {
    responseType: 'arraybuffer',
    timeout: 120000,
    maxContentLength: 90 * 1024 * 1024,
    headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' }
  });
  const buffer = Buffer.from(res.data);
  if (!buffer.length) throw new Error('Downloaded file is empty');
  const contentType = String(res.headers['content-type'] || '').split(';')[0].trim().toLowerCase();
  const clean = url.split('?')[0].toLowerCase();
  const isImage = contentType.startsWith('image/') || /\.(jpe?g|png|webp)$/.test(clean);
  return { buffer, isImage };
}

// Download the media behind a social link and send it into the chat.
// Falls back to a text message with the direct link when Instagram refuses the upload.
async function downloadAndSend(message, link) {
  const info = await resolveMedia(link);
  const short = await shorten(info.result);
  const text = `${info.caption ? info.caption + '\n' : ''}Link: ${short}`;

  let media;
  try {
    media = await downloadBuffer(info.result);
  } catch (e) {
    await message.reply(`${text}\n(could not download the file here: ${e.message})`);
    return { sent: false };
  }

  try {
    if (media.isImage) await message.sendPhoto(media.buffer, {});
    else await message.sendVideo(media.buffer, {});
  } catch (e) {
    console.error('[downloader] media upload failed:', e.message);
    await message.reply(`${text}\n(Instagram did not accept the upload, use the link above)`);
    return { sent: false };
  }

  await message.reply(text);
  return { sent: true };
}

async function safeReact(message, emoji, messageID) {
  try { await message.react(emoji, messageID); } catch { /* reactions are optional */ }
}

module.exports = { isSupportedLink, firstUrl, resolveMedia, shorten, downloadBuffer, downloadAndSend, safeReact };
