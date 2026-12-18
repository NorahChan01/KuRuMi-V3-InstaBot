// pm2 start ecosystem.config.js   (VPS)
module.exports = {
  apps: [
    {
      name: 'kurumi-bot',
      script: 'index.js',
      cwd: __dirname,
      autorestart: true,
      max_restarts: 20,
      restart_delay: 5000,
      env: { NODE_ENV: 'production' }
    }
  ]
};
