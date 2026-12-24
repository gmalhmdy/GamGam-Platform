import { spawn } from "node:child_process";
import process from "node:process";

const host = "127.0.0.1";
const port = 8788;
const endpoint = `http://${host}:${port}/benchmark`;
const child = spawn("npx", [
  "--yes", "wrangler@4", "dev", "--local",
  "--ip", host, "--port", String(port),
  "--config", "tests/gamgam-account/worker-runtime/wrangler.toml"
], { stdio: ["ignore", "pipe", "pipe"] });

let logs = "";
child.stdout.on("data", chunk => { logs += chunk.toString(); });
child.stderr.on("data", chunk => { logs += chunk.toString(); });

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
let response;
try {
  const deadline = Date.now() + 90_000;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) throw new Error(`Wrangler exited early (${child.exitCode}).\n${logs}`);
    try {
      response = await fetch(endpoint, { method: "POST" });
      break;
    } catch {
      await sleep(500);
    }
  }
  if (!response) throw new Error(`Wrangler did not start within 90 seconds.\n${logs}`);
  const result = await response.json();
  if (!response.ok || result.status !== "ok" ||
      result.checks?.all_round_trips_valid !== true ||
      result.checks?.concurrent_hashes_distinct !== true) {
    throw new Error(`PBKDF2 Workers-runtime benchmark failed: ${JSON.stringify(result)}\n${logs}`);
  }
  console.log("GAMGAM PBKDF2 local Workers-runtime benchmark");
  console.log(JSON.stringify(result, null, 2));
  console.log("NOTE: local workerd timing is diagnostic only; it is not a Cloudflare production CPU measurement.");
} finally {
  child.kill("SIGTERM");
  await Promise.race([
    new Promise(resolve => child.once("exit", resolve)),
    sleep(5_000)
  ]);
  if (child.exitCode === null) child.kill("SIGKILL");
}
