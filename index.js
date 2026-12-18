const { spawn } = require("child_process");
const log = require("./logger/log.js");

let child = null;
let stopping = false;

function startProject() {
  child = spawn(process.execPath, ["KuRuMi.js"], {
    cwd: __dirname,
    stdio: "inherit"
  });

  child.on("close", (code) => {
    if (code == 2 && !stopping) {
      log.info("Restarting Project...");
      startProject();
    } else if (stopping || code !== 0) {
      process.exit(code || 0);
    }
  });
}

// Docker / pm2 / systemd send SIGTERM: pass it on so the bot shuts down cleanly.
for (const sig of ["SIGINT", "SIGTERM"]) {
  process.on(sig, () => {
    stopping = true;
    if (child) child.kill(sig);
    else process.exit(0);
    setTimeout(() => process.exit(0), 4000).unref();
  });
}

startProject();
