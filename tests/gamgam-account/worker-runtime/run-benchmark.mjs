import { spawn } from "node:child_process";
import process from "node:process";

const host = "127.0.0.1";
const port = 8788;
const endpoint = `http://${host}:${port}/benchmark`;
const child = spawn("npx", [
  "--yes", "wrangler@4", "dev", "--local",
  "--ip", host, "--port", String(port),
  "--config", "tests/gamgam-account/worker-runtime/wrangler.toml"
], {
  detached: true,
  stdio: ["ignore", "pipe", "pipe"]
});

let logs = "";
let spawnError;
const appendLog = chunk => {
  logs = (logs + chunk.toString()).slice(-64_000);
};
child.stdout.on("data", appendLog);
child.stderr.on("data", appendLog);
child.on("error", error => { spawnError = error; });

// Keep the close listener installed from startup so cleanup cannot miss the event.
const closed = new Promise(resolve => {
  child.once("close", (code, signal) => resolve({ code, signal }));
});
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

function signalProcessTree(signal) {
  if (!child.pid) return;
  try {
    // detached:true gives Wrangler/npx a process group; terminate its workerd
    // descendants too, not only the npx parent process.
    process.kill(-child.pid, signal);
  } catch (error) {
    if (error.code !== "ESRCH") {
      try { child.kill(signal); } catch {}
    }
  }
}

let failure;
try {
  const deadline = Date.now() + 90_000;
  let response;

  while (Date.now() < deadline) {
    if (spawnError) throw spawnError;
    if (child.exitCode !== null || child.signalCode !== null) {
      const exit = await closed;
      throw new Error(`Wrangler exited before becoming ready (code=${exit.code}, signal=${exit.signal}).\\n${logs}`);
    }

    try {
      response = await fetch(endpoint, {
        method: "POST",
        signal: AbortSignal.timeout(30_000)
      });
      break;
    } catch (error) {
      if (error.name === "TimeoutError") throw error;
      await sleep(500);
    }
  }

  if (!response) {
    throw new Error(`Wrangler did not start within 90 seconds.\\n${logs}`);
  }

  const result = await response.json();
  if (!response.ok || result.status !== "ok" ||
      result.checks?.all_round_trips_valid !== true ||
      result.checks?.concurrent_hashes_distinct !== true) {
    throw new Error(`PBKDF2 Workers-runtime benchmark failed: ${JSON.stringify(result)}\\n${logs}`);
  }

  console.log("GAMGAM PBKDF2 local Workers-runtime benchmark");
  console.log(JSON.stringify(result, null, 2));
  console.log("NOTE: local workerd timing is diagnostic only; it is not a Cloudflare production CPU measurement.");
} catch (error) {
  failure = error;
} finally {
  signalProcessTree("SIGTERM");
  const exitedGracefully = await Promise.race([
    closed.then(() => true),
    sleep(5_000).then(() => false)
  ]);

  if (!exitedGracefully) {
    signalProcessTree("SIGKILL");
    await Promise.race([closed, sleep(2_000)]);
  }
}

if (failure) {
  throw new Error(`${failure.message}\\nWrangler/workerd process-tree cleanup was attempted.\\n${logs}`, { cause: failure });
}
