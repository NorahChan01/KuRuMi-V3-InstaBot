const axios = require('axios');
const { searchUser } = require('../../utils.js');

module.exports = {
  config: {
    name: "pfp",
    aliases: ["avatar", "dp"],
    version: "1.5",
    author: "NISAN EDITZ | InstagramBot",
    countDown: 5,
    role: 0,
    shortDescription: "Get profile picture",
    longDescription: "Get a user's profile picture. Reply to a message, mention a user, or provide a username.",
    category: "info",
    guide: {
      en: "{pn} - Get your own profile picture\n{pn} [username] - Get profile picture by username\nReply to a message to get that user's profile picture"
    }
  },

  NE: async function ({ message, args, event, api }) {
    try {
      let targetUsername = null;
      let targetUserID = null;

      // 1. Reply check
      if (event?.messageReply?.senderID) {
        targetUserID = event.messageReply.senderID;
        targetUsername = event.messageReply.username || null;
      }

      // 2. Mention check
      if (!targetUserID && Array.isArray(event?.mentions) && event.mentions.length > 0) {
        const mention = event.mentions[0];
        targetUserID = mention.user_id || mention.pk || mention.id || null;
        targetUsername = mention.username || null;
      }

      // 3. Args username check
      if (!targetUsername && args?.[0]) {
        targetUsername = String(args[0]).trim().replace(/^@/, '');
      }

      // 4. Self fallback
      if (!targetUsername && !targetUserID) {
        targetUsername = event?.username || null;
        targetUserID = event?.senderID || null;
      }

      let userInfo = null;

      if (targetUserID) {
        try {
          userInfo = await api.user.info(targetUserID);
        } catch (e) {
          console.error('api.user.info failed:', e?.message || e);
        }
      }

      const cleanUsername = (targetUsername || userInfo?.username || '').replace(/^@/, '');

      if (!userInfo && cleanUsername) {
        try {
          userInfo = await searchUser(api, cleanUsername);
        } catch (e) {
          console.error('searchUser failed:', e?.message || e);
        }
      }

      const rawUser = userInfo?.user || userInfo?.data?.user || userInfo;

      const candidateUrls = [
        rawUser?.hd_profile_pic_url_info?.url,
        rawUser?.hd_profile_pic_versions?.[0]?.url,
        rawUser?.profile_pic_url_hd,
        rawUser?.profile_pic_url
      ].filter(Boolean);

      if (!rawUser || candidateUrls.length === 0) {
        return message.reply(`Could not find profile picture for @${cleanUsername || 'user'}.`);
      }

      const displayUsername = rawUser.username || cleanUsername || 'user';
      const hdUrl = candidateUrls[0];
      const caption = `Profile picture of @${displayUsername}`;

      // Download image with fallback URLs & headers
      let photoBuffer = null;
      let lastDownloadError = null;

      for (const url of candidateUrls) {
        try {
          const res = await axios.get(url, {
            responseType: 'arraybuffer',
            timeout: 25000,
            maxRedirects: 5,
            headers: {
              'User-Agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 310.0.0.0.0',
              'Accept': 'image/avif,image/webp,image/apng,image/*,*/*;q=0.8',
              'Accept-Language': 'en-US,en;q=0.9',
              'Sec-Fetch-Dest': 'image',
              'Sec-Fetch-Mode': 'no-cors',
              'Sec-Fetch-Site': 'cross-site'
            }
          });

          const buf = Buffer.from(res.data || []);
          const contentType = String(res.headers?.['content-type'] || '');

          if (buf.length > 500 && !contentType.includes('text/html')) {
            photoBuffer = buf;
            break;
          }
          lastDownloadError = new Error(`Invalid image response (${contentType}, ${buf.length} bytes)`);
        } catch (dlErr) {
          lastDownloadError = dlErr;
        }
      }

      if (!photoBuffer) {
        console.error('PFP download failed:', lastDownloadError?.response?.status || lastDownloadError?.message);
        return message.reply(`${caption}:\n${hdUrl}`);
      }

      try {
        await message.sendPhoto(photoBuffer, {
          caption,
          fallbackUrl: hdUrl
        });
        return;
      } catch (sendErr) {
        console.error('PFP sendPhoto failed:', sendErr?.message || sendErr);
        return message.reply(`${caption}:\n${hdUrl}`);
      }
    } catch (e) {
      console.error('PFP error:', e?.message || e);
      return message.reply(`Could not fetch profile picture: ${e?.message || 'Unknown error'}`);
    }
  },

  onStart: async function (params) {
    return this.NE(params);
  }
};