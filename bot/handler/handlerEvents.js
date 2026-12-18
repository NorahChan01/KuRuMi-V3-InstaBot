const { MessageAPI, formatTime } = require('../../utils.js');
const { colors } = require('../../func/colors.js');
const log = require('../../logger/log.js');
const hub = require('../../dashboard/hub.js');

const cooldowns = new Map();
const userCache = new Map();

if (!global.KuRuMiV3.attachmentCache) {
  global.KuRuMiV3.attachmentCache = new Map();
}

function cleanupOldAttachments() {
  const now = Date.now();
  const maxAge = 30 * 60 * 1000;

  for (const [key, data] of global.KuRuMiV3.attachmentCache.entries()) {
    if (data.timestamp && (now - data.timestamp) > maxAge) {
      global.KuRuMiV3.attachmentCache.delete(key);
    }
  }
}

setInterval(cleanupOldAttachments, 10 * 60 * 1000).unref();

function cleanupOldReplies() {
  const now = Date.now();
  const maxAge = 10 * 60 * 1000;

  for (const [msgId, data] of global.KuRuMiV3.onReply.entries()) {
    if (data.timestamp && (now - data.timestamp) > maxAge) {
      global.KuRuMiV3.onReply.delete(msgId);
    }
  }
}

setInterval(cleanupOldReplies, 5 * 60 * 1000).unref();

function extractAttachments(data) {
  const attachments = [];

  if (data.attachments && Array.isArray(data.attachments)) {
    for (const att of data.attachments) {
      attachments.push({ ...att });
    }
  }

  if (data.visual_media) {
    const media = data.visual_media.media || data.visual_media;
    if (media) {
      const imageVersions = media.image_versions2?.candidates || [];
      const videoVersions = media.video_versions || [];

      if (videoVersions.length > 0) {
        attachments.push({
          type: 'video',
          url: videoVersions[0].url,
          preview_url: imageVersions[0]?.url,
          width: videoVersions[0].width,
          height: videoVersions[0].height
        });
      } else if (imageVersions.length > 0) {
        attachments.push({
          type: 'image',
          url: imageVersions[0].url,
          width: imageVersions[0].width,
          height: imageVersions[0].height
        });
      }
    }
  }

  if (data.media) {
    const media = data.media;
    const imageVersions = media.image_versions2?.candidates || [];
    const videoVersions = media.video_versions || [];

    if (videoVersions.length > 0) {
      attachments.push({
        type: 'video',
        url: videoVersions[0].url,
        preview_url: imageVersions[0]?.url
      });
    } else if (imageVersions.length > 0) {
      attachments.push({
        type: 'image',
        url: imageVersions[0].url
      });
    }
  }

  if (data.audio) {
    attachments.push({
      type: 'audio',
      url: data.audio.audio_src || data.audio.url,
      duration: data.audio.duration
    });
  }

  if (data.voice_media) {
    const voice = data.voice_media.media || data.voice_media;
    attachments.push({
      type: 'audio',
      url: voice.audio?.audio_src || voice.url,
      duration: voice.audio?.duration
    });
  }

  if (data.reel_share) {
    const reel = data.reel_share.media || data.reel_share;
    const imageVersions = reel.image_versions2?.candidates || [];
    const videoVersions = reel.video_versions || [];

    if (videoVersions.length > 0) {
      attachments.push({
        type: 'reel',
        url: videoVersions[0].url,
        preview_url: imageVersions[0]?.url
      });
    }
  }

  if (data.story_share) {
    const story = data.story_share.media || data.story_share;
    const imageVersions = story.image_versions2?.candidates || [];
    const videoVersions = story.video_versions || [];

    if (videoVersions.length > 0) {
      attachments.push({
        type: 'story',
        url: videoVersions[0].url,
        preview_url: imageVersions[0]?.url
      });
    } else if (imageVersions.length > 0) {
      attachments.push({
        type: 'story',
        url: imageVersions[0].url
      });
    }
  }

  return attachments;
}

function normalizeMessageReply(data) {
  const replyData = data.replied_to_message || data.reply_to || data.messageReply;

  if (!replyData) return null;

  let messageID = replyData.item_id || replyData.id || replyData.message_id || replyData.messageID;

  if (!messageID && typeof replyData === 'object') {
    for (const key of Object.keys(replyData)) {
      if (key.toLowerCase().includes('id') && typeof replyData[key] === 'string') {
        const val = replyData[key];
        if (val && val.length > 10 && /^\d+$/.test(val)) {
          messageID = val;
          break;
        }
      }
    }
  }

  const senderID = replyData.user_id || replyData.userId || replyData.from_user_id || replyData.senderID || replyData.sender_id || replyData.user?.pk || replyData.user?.id;
  const body = replyData.text || replyData.body || '';
  const username = replyData.username || replyData.from_username || replyData.user?.username || '';

  const attachments = extractAttachments(replyData);

  return {
    messageID,
    senderID: senderID ? String(senderID) : null,
    body,
    username,
    attachments,
    timestamp: replyData.timestamp || Date.now(),
    rawData: replyData
  };
}

function findCommand(nameOrAlias) {
  const key = String(nameOrAlias || '').toLowerCase();
  if (global.KuRuMiV3.commands.has(key)) {
    return global.KuRuMiV3.commands.get(key);
  }
  for (const cmd of global.KuRuMiV3.commands.values()) {
    const aliases = cmd.config?.aliases;
    if (Array.isArray(aliases) && aliases.map(a => String(a).toLowerCase()).includes(key)) {
      return cmd;
    }
  }
  return null;
}

async function resolveUsername(api, senderID, rawUsername) {
  if (rawUsername && !String(rawUsername).startsWith('user_')) {
    return String(rawUsername);
  }
  const idStr = String(senderID);
  const cached = userCache.get(idStr);
  if (cached && Date.now() - cached.ts < 30 * 60 * 1000) {
    return cached.username;
  }
  if (api?.user?.info) {
    try {
      const info = await api.user.info(idStr);
      const fetched = info?.user?.username || info?.username;
      if (fetched) {
        userCache.set(idStr, { username: fetched, ts: Date.now() });
        return fetched;
      }
    } catch (_) {}
  }
  return rawUsername || `user_${idStr}`;
}

async function handleMessage(data) {
  if (!data || typeof data !== 'object') return;

  const config = global.KuRuMiV3.config || {};
  const prefix = config.prefix || '-';
  const api = global.KuRuMiV3.api;

  const rawSenderID =
    data.userId ||
    data.user_id ||
    data.from_user_id ||
    data.senderID ||
    data.sender_id ||
    data.user?.pk ||
    data.user?.id ||
    data.sender?.pk ||
    data.sender?.id;

  const rawThreadID =
    data.thread_id ||
    data.threadId ||
    data.thread?.thread_id ||
    data.thread?.id;

  const senderID = rawSenderID ? String(rawSenderID) : null;
  const threadID = rawThreadID ? String(rawThreadID) : null;

  if (!senderID || !threadID) return;

  const botUserId = global.KuRuMiV3.client?.state?.cookieUserId;
  if (botUserId && senderID === String(botUserId)) return;

  const messageID = data.id || data.item_id || data.message_id || null;
  const body = data.text || data.body || (data.message_data && data.message_data.body) || '';
  const rawUsername = data.username || data.from_username || data.user?.username || data.sender?.username || null;
  const username = await resolveUsername(api, senderID, rawUsername);
  const itemType = data.itemType || data.item_type || 'text';

  hub.countMessage();

  let isGroup =
    data.isGroup ||
    data.is_group ||
    data.group ||
    data.isGroupThread ||
    data.thread_type === 'group' ||
    (data.thread && (data.thread.is_group || data.thread.thread_type === 'group')) ||
    false;

  if (!isGroup && threadID.length >= 19) {
    isGroup = true;
  }

  if (!isGroup && Array.isArray(data.participants) && data.participants.length > 2) {
    isGroup = true;
  }

  if (config.approvalMode && isGroup) {
    const approved = Array.isArray(config.approvedThreads) ? config.approvedThreads.map(String) : [];
    if (!approved.includes(threadID)) {
      return;
    }
  }

  const messageReply = normalizeMessageReply(data);
  const attachments = extractAttachments(data);

  if (attachments.length > 0) {
    const payload = {
      attachments,
      messageID,
      senderID,
      threadID,
      timestamp: Date.now()
    };
    if (messageID) {
      global.KuRuMiV3.attachmentCache.set(messageID, payload);
    }
    global.KuRuMiV3.attachmentCache.set(`${threadID}_${senderID}_latest`, payload);
  }

  const event = {
    senderID,
    threadID,
    messageID,
    body,
    username,
    itemType,
    timestamp: data.timestamp || Date.now(),
    isGroup,
    mentions: data.mentions || [],
    attachments,
    messageReply,
    reaction: data.reaction || null
  };

  if (itemType === 'action_log') {
    event.type = 'action_log';
  }

  const message = new MessageAPI(threadID, global.KuRuMiV3.realtime, global.KuRuMiV3.client);

  for (const [name, eventHandler] of global.KuRuMiV3.events) {
    if (eventHandler.onEvent) {
      try {
        await eventHandler.onEvent({ message, event, api });
      } catch (e) {
        log.error('EVENT', `Error in ${name}: ${e.message}`);
      }
    }
  }

  let replyMessageID = event.messageReply?.messageID;
  let foundReply = null;

  if (replyMessageID && global.KuRuMiV3.onReply.has(replyMessageID)) {
    foundReply = global.KuRuMiV3.onReply.get(replyMessageID);
  }

  if (!foundReply && event.messageReply) {
    for (const [msgId, replyData] of global.KuRuMiV3.onReply.entries()) {
      if (String(replyData.author) === senderID && String(replyData.threadID) === threadID) {
        if (Date.now() - (replyData.timestamp || 0) < 120000) {
          foundReply = replyData;
          replyMessageID = msgId;
          break;
        }
      }
    }
  }

  const isCommand = body.startsWith(prefix);

  if (!foundReply && !isCommand) {
    let mostRecentReply = null;
    let mostRecentTime = 0;

    for (const [msgId, replyData] of global.KuRuMiV3.onReply.entries()) {
      if (String(replyData.author) === senderID && String(replyData.threadID) === threadID) {
        const ts = replyData.timestamp || 0;
        if (Date.now() - ts < 300000 && ts > mostRecentTime) {
          mostRecentReply = replyData;
          mostRecentTime = ts;
          replyMessageID = msgId;
        }
      }
    }

    if (mostRecentReply) {
      foundReply = mostRecentReply;
    }
  }

  if (foundReply) {
    const cmd = global.KuRuMiV3.commands.get(foundReply.commandName);
    if (cmd && cmd.onReply) {
      if (foundReply.author && String(foundReply.author) !== senderID) {
        return;
      }

      try {
        await cmd.onReply({ message, event, Reply: foundReply, api });
        logCommand(username, foundReply.commandName, 'reply', true);

        if (!foundReply.persistent && replyMessageID) {
          global.KuRuMiV3.onReply.delete(replyMessageID);
        }
      } catch (e) {
        log.error('REPLY', e.message);
        logCommand(username, foundReply.commandName, 'reply', false, e.message);
      }
    }
    return;
  }

  if (event.reaction && messageID && global.KuRuMiV3.onReaction.has(messageID)) {
    const Reaction = global.KuRuMiV3.onReaction.get(messageID);
    const cmd = global.KuRuMiV3.commands.get(Reaction.commandName);

    if (cmd && cmd.onReaction) {
      try {
        await cmd.onReaction({ message, event, Reaction, api });
        logCommand(username, Reaction.commandName, 'reaction', true);
      } catch (e) {
        log.error('REACTION', e.message);
        logCommand(username, Reaction.commandName, 'reaction', false, e.message);
      }
    }
    return;
  }

  for (const [name, cmd] of global.KuRuMiV3.commands) {
    if (cmd.onChat) {
      try {
        await cmd.onChat({ message, event, api });
      } catch (e) {
        log.error('ONCHAT', `Error in ${name}: ${e.message}`);
      }
    }
  }

  if (!isCommand) return;

  const args = body.slice(prefix.length).trim().split(/\s+/);
  const commandName = (args.shift() || '').toLowerCase();
  if (!commandName) return;

  const cmd = findCommand(commandName);
  if (!cmd) return;

  const resolvedName = cmd.config?.name || commandName;
  const role = cmd.config?.role || 0;

  if (config.adminOnly && !isAdmin(senderID)) {
    await message.reply('This bot is in admin-only mode.');
    return;
  }

  if (role > 0 && !isAdmin(senderID)) {
    await message.reply('You do not have permission to use this command.');
    logCommand(username, resolvedName, 'cmd', false, 'Permission denied');
    return;
  }

  const cooldownKey = `${senderID}_${resolvedName}`;
  const cooldownTime = (cmd.config?.countDown || 0) * 1000;

  if (cooldowns.has(cooldownKey)) {
    const expirationTime = cooldowns.get(cooldownKey);
    if (Date.now() < expirationTime) {
      const remaining = ((expirationTime - Date.now()) / 1000).toFixed(1);
      await message.reply(`Please wait ${remaining}s before using this command again.`);
      return;
    }
  }

  if (cooldownTime > 0) {
    cooldowns.set(cooldownKey, Date.now() + cooldownTime);
    setTimeout(() => cooldowns.delete(cooldownKey), cooldownTime).unref();
  }

  try {
    const cmdParams = {
      message,
      event,
      args,
      api,
      commandName: resolvedName,
      prefix,
      usersData: global.KuRuMiV3.userData,
      threadsData: global.KuRuMiV3.threadData
    };

    if (cmd.onStart) {
      await cmd.onStart(cmdParams);
      logCommand(username, resolvedName, 'cmd', true);
    }
  } catch (e) {
    log.error('CMD', `Error in ${resolvedName}: ${e.message}`);
    logCommand(username, resolvedName, 'cmd', false, e.message);
    await message.reply(`Error: ${e.message}`);
  }
}

function isAdmin(userId) {
  const adminUIDs = (global.KuRuMiV3.config?.adminUIDs || []).map(String);
  return adminUIDs.includes(String(userId));
}

function logCommand(username, cmdName, type, success, error = null) {
  if (type === 'cmd') hub.countCommand(username, cmdName, success, error);
  const timestamp = new Date().toLocaleTimeString();
  const statusIcon = success ? colors.green('✓') : colors.red('✗');
  const typeColor = type === 'cmd' ? colors.cyan : type === 'reply' ? colors.magenta : colors.yellow;

  let logMsg = `${colors.gray(timestamp)} ${statusIcon} ${colors.white('@' + username)} ` +
               `${typeColor(`[${type.toUpperCase()}]`)} ${colors.cyanBright(cmdName)}`;

  if (error) {
    logMsg += ` ${colors.red('→')} ${colors.redBright(error)}`;
  }

  console.log(logMsg);
}

async function handleThreadEvent(data) {
  const eventType = data.type || data.event;
  const eventBody = data.text || data.body || '';
  const threadID = data.thread_id || data.threadId;

  const isAddEvent = eventType === 'member_add' ||
                     eventType === 'participant_join' ||
                     (eventType === 'action_log' && eventBody.includes(' added '));

  const isRemoveEvent = eventType === 'member_remove' ||
                        eventType === 'participant_left' ||
                        (eventType === 'action_log' && eventBody.includes(' removed '));

  if (isAddEvent) {
    const welcomeEvent = global.KuRuMiV3.events.get('welcome');
    if (welcomeEvent && welcomeEvent.onEvent) {
      try {
        const message = new MessageAPI(threadID, global.KuRuMiV3.api, global.KuRuMiV3.client);
        data.type = data.type || 'action_log';
        await welcomeEvent.onEvent({ message, event: data, api: global.KuRuMiV3.api });
      } catch (e) {
        log.error('EVENT', `Welcome error: ${e.message}`);
      }
    }
  }

  if (isRemoveEvent) {
    const leaveEvent = global.KuRuMiV3.events.get('leave');
    if (leaveEvent && leaveEvent.onEvent) {
      try {
        const message = new MessageAPI(threadID, global.KuRuMiV3.api, global.KuRuMiV3.client);
        data.type = data.type || 'action_log';
        await leaveEvent.onEvent({ message, event: data, api: global.KuRuMiV3.api });
      } catch (e) {
        log.error('EVENT', `Leave error: ${e.message}`);
      }
    }
  }
}

module.exports = {
  handleMessage,
  handleThreadEvent,
  isAdmin,
  logCommand
};