// Ported from the GoatBot "shell" command (original by Dipto). Admin only.
const { exec } = require('child_process');

const CHUNK = 900;

function chunks(text) {
  const out = [];
  for (let i = 0; i < text.length && out.length < 5; i += CHUNK) out.push(text.slice(i, i + CHUNK));
  if (text.length > CHUNK * 5) out[out.length - 1] += '\n... (output truncated)';
  return out;
}

module.exports = {
  config: {
    name: "shell",
    aliases: ["sh"],
    version: "1.1",
    author: "NISAN EDITZ | InstagramBot",
    countDown: 5,
    role: 2,
    shortDescription: "Execute shell commands",
    longDescription: "Run a shell command on the bot's server (admin only)",
    category: "system",
    guide: {
      en: "{pn} <command>"
    }
  },

  NE: async function ({ message, args, event }) {
    const admins = (global.KuRuMiV3.config.adminUIDs || []).map(String);
    if (!admins.includes(String(event.senderID))) {
      return message.reply('You do not have permission to execute shell commands.');
    }
    if (!args.length) {
      return message.reply('Please provide a command to execute.');
    }

    const command = args.join(' ');
    const result = await new Promise((resolve) => {
      exec(command, { timeout: 30000, maxBuffer: 1024 * 1024, cwd: process.cwd() }, (error, stdout, stderr) => {
        resolve({ error, stdout: String(stdout || ''), stderr: String(stderr || '') });
      });
    });

    let output = [result.stdout.trim(), result.stderr.trim()].filter(Boolean).join('\n');
    if (result.error && !output) output = `Error executing command: ${result.error.message}`;
    else if (result.error && result.error.killed) output += '\n(command timed out after 30s)';
    if (!output) output = 'Command executed successfully with no output.';

    for (const part of chunks(output)) {
      await message.reply(part);
    }
  },

  onStart: async function (params) {
    return this.NE(params);
  }
};
