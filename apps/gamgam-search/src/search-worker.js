"use strict";

const { safeCode } = require("./d1-search-telemetry");

async function runSearchWorkerOnce({ queue, telemetry, processJob }) {
  if (!queue || typeof queue.readControl !== "function" ||
      typeof queue.claim !== "function" || typeof queue.release !== "function" ||
      typeof queue.complete !== "function" || typeof queue.retry !== "function") {
    throw new TypeError("durable-crawler-queue-contract-required");
  }
  if (!telemetry || typeof telemetry.record !== "function") {
    throw new TypeError("durable-search-telemetry-required");
  }
  if (typeof processJob !== "function") throw new TypeError("crawl-job-processor-required");

  const control = await queue.readControl();
  if (!control || control.enabled !== true) {
    await telemetry.record({ type: "worker.paused", severity: "warning", code: safeCode(control && control.reason, "control-missing-or-invalid") });
    return Object.freeze({ status: "paused" });
  }

  await telemetry.record({ type: "worker.started" });
  const job = await queue.claim();
  if (!job) {
    await telemetry.record({ type: "worker.idle" });
    return Object.freeze({ status: "idle" });
  }

  const jobId = job.jobId || job.job_id;
  const leaseToken = job.leaseToken || job.lease_token;
  const rechecked = await queue.readControl();
  if (!rechecked || rechecked.enabled !== true) {
    const released = await queue.release(job, safeCode(rechecked && rechecked.reason, "crawler-paused"));
    if (!released) throw new Error("crawl-job-release-failed");
    await telemetry.record({ type: "job.released", severity: "warning", jobId, code: "crawler-paused-before-processing" });
    return Object.freeze({ status: "paused", jobId });
  }

  await telemetry.record({ type: "job.claimed", jobId });
  try {
    await processJob(job);
    const completed = await queue.complete(jobId, leaseToken);
    if (!completed) throw new Error("crawl-job-lease-lost");
    await telemetry.record({ type: "job.completed", jobId });
    return Object.freeze({ status: "completed", jobId });
  } catch (error) {
    const code = safeCode(error && error.code, "job-processing-failed");
    const outcome = await queue.retry(job, code);
    if (!outcome) throw new Error("crawl-job-retry-lease-lost");
    await telemetry.record({
      type: outcome.status === "dead" ? "job.dead_lettered" : "job.retry_scheduled",
      severity: outcome.status === "dead" ? "error" : "warning",
      jobId,
      code
    });
    return Object.freeze({ status: outcome.status === "dead" ? "dead" : "retry", jobId, code });
  }
}

module.exports = { runSearchWorkerOnce };
