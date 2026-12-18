<p align="center">
  <img src="./assets/banner.png" alt="KuRuMi V3 InstaBot" width="100%">
</p>

# 🤖 InstagramBot - Realtime Work Chat Bot

<div align="center">

![Version](https://img.shields.io/github/package-json/v/EpicDanger198/KuRuMi-V3-InstaBot?style=for-the-badge&label=KuRuMi_V3&color=blue)
![Node.js](https://img.shields.io/badge/Node.js-18+-green?style=for-the-badge)
![License](https://img.shields.io/badge/License-ISC-yellow?style=for-the-badge)

**A powerful realtime Instagram Direct Message automation bot with command system, event handlers, and cookie-based authentication**

[![GitHub stars](https://img.shields.io/github/stars/EpicDanger198/KuRuMi-V3-InstaBot?style=social)](https://github.com/EpicDanger198/KuRuMi-V3-InstaBot)
[![GitHub forks](https://img.shields.io/github/forks/EpicDanger198/KuRuMi-V3-InstaBot?style=social)](https://github.com/EpicDanger198/KuRuMi-V3-InstaBot)
[![GitHub watchers](https://img.shields.io/github/watchers/EpicDanger198/KuRuMi-V3-InstaBot?style=social)](https://github.com/EpicDanger198/KuRuMi-V3-InstaBot)

[📥 Download](https://github.com/EpicDanger198/KuRuMi-V3-InstaBot/archive/refs/heads/main.zip) • [📖 Documentation](#) • [🐛 Report Bug](https://github.com/EpicDanger198/KuRuMi-V3-InstaBot/issues) • [💡 Request Feature](https://github.com/EpicDanger198/KuRuMi-V3-InstaBot/issues)

</div>

---

## 📸 Screenshots

<div align="center">

![Bot Interface](./utils/test.jpg)
![Bot Features](./utils/test2.jpg)

**Dashboard**

![Dashboard](./assets/dashboard.png)
![Dashboard login](./assets/login.png)

</div>

---

## ✨ Features

- 🔐 **Multiple Authentication Methods**
  - Cookie-based authentication (recommended)
  - Username/Password login
  - Session auto-save and restore

- 💬 **Realtime Message Handling**
  - Real-time message processing
  - Group and DM support
  - Attachment handling (images, videos, audio, reels, stories)
  - Message reply support

- ⚙️ **Command System**
  - Easy command creation
  - Command aliases
  - Cooldown system
  - Permission-based access control
  - Command categories

- 🎯 **Event System**
  - Welcome messages for new members
  - Leave messages
  - Custom event handlers
  - Anti-group chat features

- 🛡️ **Security Features**
  - Admin-only mode
  - Thread approval system
  - Bad word filtering
  - User permission management

- 📊 **Database Support**
  - JSON database (default)
  - MongoDB support (optional)
  - User and thread data management

---

## 🚀 Installation

### Quick Install

```bash
git clone https://github.com/EpicDanger198/KuRuMi-V3-InstaBot.git && cp -r KuRuMi-V3-InstaBot/. . && rm -rf KuRuMi-V3-InstaBot
```

### Manual Installation

1. **Clone the repository:**
```bash
git clone https://github.com/EpicDanger198/KuRuMi-V3-InstaBot.git
cd KuRuMi-V3-InstaBot
```

2. **Install dependencies:**
```bash
npm install
```

3. **Configure the bot:**
   - Copy `config.json` and edit it with your settings
   - See [Configuration](#-configuration) section for details

4. **Set up authentication:**
   - **Option 1 (Recommended):** Export cookies from your browser to `cookie.json`
   - **Option 2:** Add credentials to `config.json` or use environment variables

5. **Run the bot:**
```bash
npm start
```

`npm start` runs `index.js`, which launches `KuRuMi.js` and restarts it automatically when the bot exits with code `2`. You can also run `node KuRuMi.js` directly.

---

## ⚙️ Configuration

Edit `config.json` to customize your bot:

### Basic Configuration

```json
{
  "botName": "InstagramBot",
  "prefix": "-",
  "adminNames": ["Admin"],
  "adminUIDs": ["21841921822", "76537414627"],
  "dmWork": true,
  "adminOnly": false
}
```

### Authentication Options

#### Cookie Authentication (Recommended)

```json
{
  "cookieAuth": {
    "enabled": true,
    "cookiePath": "./cookie.json"
  }
}
```

**How to get cookies:**
1. Open Instagram in your browser
2. Open Developer Tools (F12)
3. Go to Application/Storage → Cookies → `https://www.instagram.com`
4. Export cookies as JSON format
5. Save to `cookie.json`

#### Credential Authentication

```json
{
  "credentials": {
    "email": "your_username",
    "password": "your_password"
  }
}
```

**Or use environment variables:**
```bash
export IG_EMAIL="your_username"
export IG_PASSWORD="your_password"
```

### Session Management

```json
{
  "session": {
    "autoSave": true,
    "sessionPath": "./session"
  }
}
```

### Database Configuration

#### JSON Database (Default)

```json
{
  "database": {
    "type": "json",
    "jsonPath": "./database/data"
  }
}
```

#### MongoDB (Optional)

```json
{
  "database": {
    "type": "mongodb",
    "mongoURL": "mongodb://localhost:27017/instagrambot"
  }
}
```

### Bot Options

```json
{
  "options": {
    "cmdSkip": [],
    "eventSkip": [],
    "autoReconnect": true,
    "reconnectDelay": 5000,
    "logLevel": "info"
  }
}
```

### Features Toggle

```json
{
  "features": {
    "welcomeMessage": true,
    "leaveMessage": true,
    "autoReact": false
  }
}
```

### Approval Mode

```json
{
  "approvalMode": true,
  "approvedThreads": [""]
}
```

When `approvalMode` is enabled, the bot only works in threads listed in `approvedThreads`.

---

## 📊 Dashboard

When the bot goes live, a web dashboard starts automatically (default: `http://localhost:3000`, next free port if busy). The login page and the sidebar show the bot logo (`dashboard/public/img/logo.jpg`) and the bot name (`botName` in `config.json`); your profile picture is `dashboard/public/img/owner.jpg`.

**What it shows (live, updates every second):**
- Bot name, `@username`, user ID, prefix, connection status, uptime
- Messages seen, commands run, failed commands, errors
- CPU (system + bot), RAM, heap, disk, event-loop lag, load average, host info
- Every command with category, role, cooldown, aliases and usage; loaded events
- Admin names and UIDs, settings (DM mode, approval mode, auto reconnect, ...)
- Live log stream with level filter, and the chats the bot knows about
- iOS-style glass UI with spring animations, a Dynamic Island status pill and a mobile tab bar

**Login:** there is no sign-up. Set your own username and password in `config.json`, then restart the bot:

```json
"dashboard": {
  "enabled": true,
  "host": "0.0.0.0",
  "port": 3000,
  "username": "nisan",
  "password": "change-this-password",
  "displayName": "NISAN EDITZ"
}
```

- Until you change `password`, the dashboard stays locked (the login page tells you why).
- Changing the username or password signs out every open session.
- Set `"host": "127.0.0.1"` to keep it local only. On hosting panels the `PORT` environment variable is used automatically.
- Set `"enabled": false` to turn it off.
- Replace the pictures by overwriting `dashboard/public/img/logo.jpg` and `owner.jpg`; the README banner is `assets/banner.png`.

---

## ☁️ Hosting (Railway, Replit, Render, VPS, Docker, panels)

The bot runs on any host with **Node.js 18+** (Node 20/22 recommended). Hosting servers have no keyboard, so the bot cannot ask you to type a login. Give it your Instagram cookies through an **environment variable** instead.

### 1. Get your cookies
1. Log in to Instagram in your browser (use a dedicated bot account).
2. Install the **Cookie-Editor** extension, open instagram.com, click **Export → JSON**.

### 2. Environment variables

| Variable | Value |
|---|---|
| `IG_COOKIES` | the whole exported JSON (a `sessionid=...; csrftoken=...` header string or base64 also works) |
| `DASHBOARD_PASSWORD` | your dashboard password (overrides `dashboard.password`) |
| `DASHBOARD_USERNAME` | optional, overrides `dashboard.username` |
| `PORT` | set by the host automatically |
| `BOT_NAME`, `PREFIX`, `ADMIN_UIDS` | optional overrides (`ADMIN_UIDS` = comma separated) |
| `DATA_DIR`, `SESSION_DIR` | optional, point these at a persistent volume |
| `MONGO_URL` | optional, switches the database to MongoDB (data survives redeploys) |

For a VPS or local run you can put the same values in a `.env` file (copy `.env.example`). Real environment variables always win over `.env`.

The cookies must include `sessionid`, `ds_user_id`, `csrftoken`, `mid` and `ig_did`. If they are missing the log says `Instagram login required but no valid cookies were found`; the dashboard stays online so the host does not crash-loop, but the bot is not running until you fix the variable and redeploy.

### 3. Pick your host

**Railway** – New Project → Deploy from GitHub repo → add the variables above → Settings → Networking → *Generate Domain*. `railway.json` is included (health check `/health`).

**Replit** – Import the repo → add the variables in *Secrets* → press **Run** (`.replit` is included). For 24/7 use Deployments (Reserved VM).

**Render** – New Web Service → Build `npm install`, Start `npm start` → add the variables (`render.yaml` is included).

**VPS / any Linux server**
```bash
git clone <your-repo> && cd KuRuMi-V3-InstaBot
npm install --omit=dev
cp .env.example .env && nano .env      # fill in IG_COOKIES + DASHBOARD_PASSWORD
npm install -g pm2
pm2 start ecosystem.config.js && pm2 save && pm2 startup
```

**Docker**
```bash
docker compose up -d --build           # uses docker-compose.yml, data kept in ./data
# or:  docker build -t kurumi . && docker run -d -p 3000:3000 --env-file .env kurumi
```

**Pterodactyl / game panels** – Node egg, startup file `index.js`, add the variables in the Startup tab.

### Not receiving messages? (bot says connected but never replies)
Run `npm run check` on your own PC and again on the host (Render console / SSH). It tests your cookies against Instagram and prints `RESULT: ...`.
- Works on your PC but not on the host → the host's datacenter IP is blocked by Instagram (very common on free Render/Replit). Use a VPS, home PC or another host.
- Fails everywhere → cookies expired or logged out. Export fresh cookies and do not log that account out afterwards.

### Notes
- Health check URL: `/health` (public, returns `{"ok":true,...}`).
- Hosts with an ephemeral disk lose the JSON database on redeploy. Use a volume (`DATA_DIR`) or `MONGO_URL`.
- Free instances go to sleep when nobody opens them. Ping your dashboard URL every few minutes (for example UptimeRobot) to keep the bot awake.

> ⚠️ **Never push `cookie.json` or `.env` to a public GitHub repo.** Anyone can use those cookies to take over the account. If you already did, log out of all sessions on Instagram (or change the password) to invalidate them, then use `IG_COOKIES` instead.

---

## 📝 Creating Commands

Commands are located in `scripts/cmds/` directory. Each command is a JavaScript file that exports a module with specific structure.

### Basic Command Structure

```javascript
module.exports = {
  config: {
    name: "commandname",
    aliases: ["alias1", "alias2"],
    version: "1.0",
    author: "Your Name",
    countDown: 5,        // Cooldown in seconds
    role: 0,            // 0 = everyone, 1+ = admin only
    shortDescription: "Short description",
    longDescription: "Long description",
    category: "general",
    guide: {
      en: "{pn} [args] - Command usage"
    }
  },

  onStart: async function ({ message, event, args, api, commandName, prefix }) {
    // Command logic here
    await message.reply("Hello! This is a command response.");
  }
};
```

### Command Parameters

The `onStart` function receives an object with:

- `message`: MessageAPI instance for sending replies
- `event`: Event object containing message data
- `args`: Array of command arguments
- `api`: Instagram API wrapper
- `commandName`: Name of the command
- `prefix`: Command prefix
- `usersData`: User database access
- `threadsData`: Thread database access

### Example: Simple Command

```javascript
// scripts/cmds/ping.js
module.exports = {
  config: {
    name: "ping",
    aliases: ["p", "latency"],
    version: "1.0",
    author: "NISAN EDITZ | InstagramBot",
    countDown: 3,
    role: 0,
    shortDescription: "Check bot latency",
    category: "system"
  },

  onStart: async function ({ message, event }) {
    const start = Date.now();
    await message.reply('Pinging...');
    const latency = Date.now() - start;
    await message.reply(`Pong! Latency: ${latency}ms`);
  }
};
```

### Advanced Command Features

#### Using onReply (Reply Handler)

```javascript
module.exports = {
  config: {
    name: "example",
    // ... other config
  },

  onStart: async function ({ message, event, args }) {
    await message.reply("Please reply to this message");
    
    // Register reply handler
    global.KuRuMiV3.onReply.set(event.messageID, {
      commandName: "example",
      author: event.senderID,
      threadID: event.threadID,
      timestamp: Date.now()
    });
  },

  onReply: async function ({ message, event, Reply, api }) {
    // Handle user's reply
    await message.reply(`You replied: ${event.body}`);
  }
};
```

#### Using onReaction (Reaction Handler)

```javascript
module.exports = {
  config: {
    name: "react",
    // ... other config
  },

  onStart: async function ({ message, event }) {
    const sent = await message.reply("React to this message!");
    
    // Register reaction handler
    global.KuRuMiV3.onReaction.set(sent.messageID, {
      commandName: "react",
      author: event.senderID
    });
  },

  onReaction: async function ({ message, event, Reaction, api }) {
    await message.reply(`You reacted with: ${event.reaction}`);
  }
};
```

#### Using onChat (Non-command Message Handler)

```javascript
module.exports = {
  config: {
    name: "autorespond",
    // ... other config
  },

  onChat: async function ({ message, event, api }) {
    // This runs for every message (not just commands)
    if (event.body.toLowerCase().includes("hello")) {
      await message.reply("Hi there!");
    }
  }
};
```

### Command Configuration Options

| Option | Type | Description | Default |
|--------|------|-------------|---------|
| `name` | string | Command name (required) | - |
| `aliases` | array | Alternative names for command | [] |
| `version` | string | Command version | "1.0" |
| `author` | string | Command author | "Unknown" |
| `countDown` | number | Cooldown in seconds | 0 |
| `role` | number | Permission level (0=all, 1+=admin) | 0 |
| `shortDescription` | string | Brief description | "" |
| `longDescription` | string | Detailed description | "" |
| `category` | string | Command category | "general" |
| `guide` | object | Usage guide | {} |

---

## 🎯 Creating Events

Events are located in `scripts/events/` directory. Events handle non-command interactions.

### Basic Event Structure

```javascript
module.exports = {
  config: {
    name: "eventname",
    version: "1.0",
    author: "Your Name",
    eventType: ["message_live", "action_log"],
    description: "Event description"
  },

  onEvent: async function ({ message, event, api }) {
    // Event logic here
  }
};
```

### Example: Welcome Event

```javascript
// scripts/events/welcome.js
module.exports = {
  config: {
    name: "welcome",
    version: "1.2",
    author: "NISAN EDITZ | InstagramBot",
    eventType: ["member_add", "participant_join", "action_log"],
    description: "Welcome new members to the thread"
  },

  onEvent: async function ({ message, event, api }) {
    const config = global.KuRuMiV3.config;
    
    if (!config.features?.welcomeMessage) {
      return;
    }

    const eventBody = event.body || event.text || '';
    const isAddEvent = event.type === 'member_add' || 
                       event.type === 'participant_join' ||
                       (event.type === 'action_log' && eventBody.includes(' added '));

    if (isAddEvent) {
      await message.reply("Welcome to the group! 🎉");
    }
  }
};
```

### Event Object Properties

The `event` object contains:

- `senderID`: User ID of message sender
- `threadID`: Thread/Group ID
- `messageID`: Message ID
- `body`: Message text
- `username`: Sender username
- `itemType`: Type of item (text, media, etc.)
- `timestamp`: Message timestamp
- `isGroup`: Boolean indicating if it's a group
- `mentions`: Array of mentioned users
- `attachments`: Array of attachments
- `messageReply`: Reply data if message is a reply
- `reaction`: Reaction data if applicable

---

## 📚 MessageAPI Methods

The `message` object provides various methods for interacting:

### Basic Methods

```javascript
// Send a text message
await message.reply("Hello!");

// Send a message (not a reply)
await message.send("Hello!");

// React to a message
await message.react("❤️");

// Unsend a message
await message.unsend(messageID);
```

### Advanced Methods

```javascript
// Get thread info
const threadInfo = await api.getThreadInfo(event.threadID);

// Get user info
const userInfo = await api.getUserInfo(event.senderID);

// Send text directly
await api.sendText(event.threadID, "Message text");
```

---

## 🔧 Available Commands

| Command | Description | Permission |
|---------|-------------|------------|
| `-help` | Show all commands | Everyone |
| `-ping` | Check bot latency | Everyone |
| `-cmd` | Manage commands | Admin |
| `-admin` | Admin utilities | Admin |
| `-user` | User information | Everyone |
| `-thread` | Thread information | Everyone |
| `-approval` | Manage thread approvals | Admin |
| `-rules` | Show group rules | Everyone |
| `-badword` | Bad word management | Admin |
| `-kick` | Kick user from group | Admin |
| `-unsend` | Unsend messages | Admin |

*Run `-help` in your bot to see all available commands.*

---

## 🛠️ Development

### Project Structure

```
KuRuMi-V3-InstaBot/
├── bot/
│   ├── handler/
│   │   └── handlerEvents.js    # Message and event handlers
│   ├── login/
│   │   └── login.js            # Authentication logic
│   └── loadData.js            # Command/Event loader
├── scripts/
│   ├── cmds/                  # Command files
│   └── events/                # Event files
├── utils/                     # Utility functions
├── func/                      # Helper functions
├── logger/                    # Logging system
├── database/                  # Database files
├── session/                   # Session files
├── config.json               # Configuration file
├── cookie.json               # Cookie file (export from your browser)
├── assets/                   # README banner, logo, screenshots
├── dashboard/                # Web dashboard (server, auth, metrics, public UI)
├── index.js                  # Launcher (auto-restart on exit code 2)
└── KuRuMi.js                 # Main bot file
```

### Adding New Commands

1. Create a new file in `scripts/cmds/` (e.g., `mycommand.js`)
2. Follow the command structure template
3. Restart the bot or use `-cmd load mycommand.js`

### Adding New Events

1. Create a new file in `scripts/events/` (e.g., `myevent.js`)
2. Follow the event structure template
3. Restart the bot or use `-cmd event load myevent.js`

### Debugging

Enable debug logging in `config.json`:

```json
{
  "options": {
    "logLevel": "debug"
  }
}
```

---

## 📖 Usage Examples

### Example 1: Simple Echo Command

```javascript
module.exports = {
  config: {
    name: "echo",
    aliases: ["say"],
    version: "1.0",
    author: "NISAN EDITZ",
    countDown: 2,
    role: 0,
    shortDescription: "Echo your message",
    category: "fun"
  },

  onStart: async function ({ message, event, args }) {
    if (!args.length) {
      return message.reply("Please provide a message to echo!");
    }
    
    const text = args.join(" ");
    await message.reply(text);
  }
};
```

### Example 2: User Info Command

```javascript
module.exports = {
  config: {
    name: "userinfo",
    aliases: ["ui", "whois"],
    version: "1.0",
    author: "NISAN EDITZ",
    countDown: 5,
    role: 0,
    shortDescription: "Get user information",
    category: "info"
  },

  onStart: async function ({ message, event, api }) {
    const targetID = event.messageReply?.senderID || event.senderID;
    
    try {
      const userInfo = await api.getUserInfo(targetID);
      const info = `👤 User Information\n` +
                  `Username: @${userInfo.username}\n` +
                  `Full Name: ${userInfo.full_name || 'N/A'}\n` +
                  `User ID: ${userInfo.pk}\n` +
                  `Followers: ${userInfo.follower_count || 'N/A'}\n` +
                  `Following: ${userInfo.following_count || 'N/A'}`;
      
      await message.reply(info);
    } catch (e) {
      await message.reply("Failed to get user information: " + e.message);
    }
  }
};
```

### Example 3: Custom Event Handler

```javascript
module.exports = {
  config: {
    name: "messageLogger",
    version: "1.0",
    author: "NISAN EDITZ",
    eventType: ["message_live"],
    description: "Log all messages"
  },

  onEvent: async function ({ message, event, api }) {
    // Only log group messages
    if (event.isGroup) {
      console.log(`[${event.threadID}] @${event.username}: ${event.body}`);
    }
  }
};
```

---

## 🔐 Security Best Practices

1. **Never commit sensitive data:**
   - Add `cookie.json`, `config.json` to `.gitignore`
   - Use environment variables for credentials

2. **Use cookie authentication:**
   - More secure than password login
   - Less likely to trigger Instagram security

3. **Enable approval mode:**
   - Only allow bot in specific threads
   - Prevents unauthorized access

4. **Set admin-only mode:**
   - Restrict commands to admins only
   - Use `adminOnly: true` in config

5. **Regular updates:**
   - Keep dependencies updated
   - Monitor for security patches

---

## 🐛 Troubleshooting

### Bot won't start

- Check Node.js version (requires 18+)
- Verify all dependencies are installed: `npm install`
- Check `config.json` syntax

### Authentication fails

- **Cookie auth:** Ensure `cookie.json` is valid and recent
- **Password auth:** Check credentials in config
- Try exporting fresh cookies from browser

### Commands not working

- Verify command file is in `scripts/cmds/`
- Check command has valid `config.name`
- Ensure prefix is correct (default: `-`)
- Check if command is in `cmdSkip` list

### Events not triggering

- Verify event file is in `scripts/events/`
- Check event has valid `config.name`
- Ensure feature is enabled in config
- Check if event is in `eventSkip` list

### Realtime connection issues

- Check internet connection
- Verify Instagram account is not restricted
- Try restarting the bot
- Check `autoReconnect` is enabled

---

## 📊 Statistics

- **Total Downloads:** [Auto-updated via GitHub API]
- **GitHub Stars:** [Auto-updated via GitHub API]
- **GitHub Forks:** [Auto-updated via GitHub API]
- **Total Visits:** [Auto-updated via GitHub API]

---

## 🤝 Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/AmazingFeature`)
3. Commit your changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to the branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

---

## 📄 License

This project is licensed under the ISC License.

---

## 👤 Author

**NISAN EDITZ**

- 📧 Email: [nisaneditz@gmail.com](mailto:nisaneditz@gmail.com)
- 📷 Instagram: [@mdnisanofficial](https://instagram.com/mdnisanofficial)
- 🐙 GitHub: [@N1SA9EDITZ](https://github.com/N1SA9EDITZ)

---

## 🙏 Acknowledgments

- Instagram Bot API community
- All contributors and testers
- Open source libraries used in this project

---

## ⚠️ Disclaimer

This bot is for educational purposes only. Use at your own risk. The authors are not responsible for any misuse or damage caused by this software. Please comply with Instagram's Terms of Service.

---

## 📞 Support

- 🐛 [Report Issues](https://github.com/EpicDanger198/KuRuMi-V3-InstaBot/issues)
- 💬 [Discussions](https://github.com/EpicDanger198/KuRuMi-V3-InstaBot/discussions)
- 📧 Email: nisaneditz@gmail.com

---

<div align="center">

**⭐ If you like this project, please give it a star! ⭐**

Made with ❤️ by NISAN EDITZ

[⬆ Back to Top](#-instagrambot---realtime-work-chat-bot)

</div>
