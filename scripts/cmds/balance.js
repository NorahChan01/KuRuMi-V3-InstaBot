// Ported from the GoatBot "balance" command.
const BOLD = {
  a: "𝐚", b: "𝐛", c: "𝐜", d: "𝐝", e: "𝐞", f: "𝐟", g: "𝐠", h: "𝐡", i: "𝐢", j: "𝐣",
  k: "𝐤", l: "𝐥", m: "𝐦", n: "𝐧", o: "𝐨", p: "𝐩", q: "𝐪", r: "𝐫", s: "𝐬", t: "𝐭",
  u: "𝐮", v: "𝐯", w: "𝐰", x: "𝐱", y: "𝐲", z: "𝐳",
  A: "𝐀", B: "𝐁", C: "𝐂", D: "𝐃", E: "𝐄", F: "𝐅", G: "𝐆", H: "𝐇", I: "𝐈", J: "𝐉",
  K: "𝐊", L: "𝐋", M: "𝐌", N: "𝐍", O: "𝐎", P: "𝐏", Q: "𝐐", R: "𝐑", S: "𝐒", T: "𝐓",
  U: "𝐔", V: "𝐕", W: "𝐖", X: "𝐗", Y: "𝐘", Z: "𝐙",
  "0": "𝟎", "1": "𝟏", "2": "𝟐", "3": "𝟑", "4": "𝟒", "5": "𝟓", "6": "𝟔", "7": "𝟕", "8": "𝟖", "9": "𝟗"
};

const bold = (text) => Array.from(String(text)).map((c) => BOLD[c] || c).join('');

async function moneyOf(usersData, userID) {
  const user = await usersData.get(String(userID));
  return Number(user?.money) || 0;
}

module.exports = {
  config: {
    name: "balance",
    aliases: ["bal"],
    version: "1.3",
    author: "NISAN EDITZ | InstagramBot",
    countDown: 5,
    role: 0,
    shortDescription: "View your money",
    longDescription: "View your money, or the money of a mentioned / replied user",
    category: "economy",
    guide: {
      en: "{pn} - view your money\n{pn} @username - view the money of that user\nReply to a message with {pn} to see that user's money"
    }
  },

  NE: async function ({ message, event, args, api, usersData }) {
    const targets = [];

    if (event.messageReply?.senderID) {
      targets.push({
        id: String(event.messageReply.senderID),
        name: event.messageReply.username || ''
      });
    }

    if (Array.isArray(event.mentions)) {
      for (const m of event.mentions) {
        const id = m.user_id || m.pk || m.id;
        if (id) targets.push({ id: String(id), name: m.username || '' });
      }
    } else if (event.mentions && typeof event.mentions === 'object') {
      for (const id of Object.keys(event.mentions)) {
        targets.push({ id: String(id), name: String(event.mentions[id] || '').replace('@', '') });
      }
    }

    if (!targets.length && args[0]) {
      const username = args[0].replace('@', '');
      try {
        const info = await api.user.infoByUsername(username);
        if (info) targets.push({ id: String(info.pk || info.id), name: info.username || username });
      } catch {
        return message.reply(`User @${username} not found.`);
      }
    }

    if (!targets.length) {
      const money = await moneyOf(usersData, event.senderID);
      return message.reply(bold(`You have ${money}$`));
    }

    const lines = [];
    for (const t of targets) {
      let name = t.name;
      if (!name) {
        try { name = (await api.user.info(t.id))?.username || t.id; } catch { name = t.id; }
      }
      lines.push(bold(`${name} has ${await moneyOf(usersData, t.id)}$`));
    }
    return message.reply(lines.join('\n'));
  },

  onStart: async function (params) {
    return this.NE(params);
  }
};
