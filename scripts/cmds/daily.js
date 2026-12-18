// Ported from the GoatBot "daily" command.
const moment = require("moment-timezone");

const TIMEZONE = "Asia/Dhaka";
const REWARD_FIRST_DAY = { coin: 10000, exp: 10 };

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

function rewardFor(day) {
  // day: 0 = Sunday ... 6 = Saturday. Sunday counts as the 7th day.
  const n = (day === 0 ? 7 : day) - 1;
  const factor = (1 + 20 / 10000) ** n;
  return {
    coin: Math.floor(REWARD_FIRST_DAY.coin * factor),
    exp: Math.floor(REWARD_FIRST_DAY.exp * factor)
  };
}

module.exports = {
  config: {
    name: "daily",
    version: "1.3",
    author: "NISAN EDITZ | InstagramBot",
    countDown: 5,
    role: 0,
    shortDescription: "Receive daily gift",
    longDescription: "Receive your daily coin and exp gift. Bigger rewards later in the week.",
    category: "game",
    guide: {
      en: "{pn} - receive the daily gift\n{pn} info - view the daily gift for each day"
    }
  },

  NE: async function ({ args, message, event, usersData }) {
    if ((args[0] || '').toLowerCase() === "info") {
      let msg = "Daily gifts:\n";
      for (let i = 1; i <= 7; i++) {
        const { coin, exp } = rewardFor(i % 7);
        msg += `${DAYS[i % 7]}: ${coin} coin, ${exp} exp\n`;
      }
      return message.reply(msg.trim());
    }

    const now = moment.tz(TIMEZONE);
    const today = now.format("DD/MM/YYYY");
    const userID = String(event.senderID);

    let user = await usersData.get(userID);
    if (!user) {
      user = { userID, username: event.username || '', exp: 0, money: 0, data: {} };
      await usersData.create(userID, user);
    }
    const data = user.data && typeof user.data === 'object' ? { ...user.data } : {};

    if (data.lastTimeGetReward === today) {
      return message.reply("You have already received today's gift. Come back tomorrow!");
    }

    const { coin, exp } = rewardFor(now.day());
    data.lastTimeGetReward = today;

    await usersData.set(userID, 'money', (Number(user.money) || 0) + coin);
    await usersData.set(userID, 'exp', (Number(user.exp) || 0) + exp);
    await usersData.set(userID, 'data', data);

    return message.reply(`You have received ${coin} coin and ${exp} exp`);
  },

  onStart: async function (params) {
    return this.NE(params);
  }
};
