import { hashPassword, verifyPassword, PASSWORD_HASH_ITERATIONS } from "../../../apps/gamgam-account/server/password-hasher.mjs";

const SAMPLE_COUNT = 5;
const BENCHMARK_PASSWORD = "GAMGAM-local-workers-runtime-benchmark-only";

function percentile(values, fraction) {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.ceil(sorted.length * fraction) - 1)];
}

function summarize(values) {
  return {
    samples: values.length,
    min_ms: Number(Math.min(...values).toFixed(2)),
    median_ms: Number(percentile(values, 0.5).toFixed(2)),
    p95_ms: Number(percentile(values, 0.95).toFixed(2)),
    max_ms: Number(Math.max(...values).toFixed(2))
  };
}

async function measure(operation) {
  const start = performance.now();
  await operation();
  return performance.now() - start;
}

export default {
  async fetch(request, env) {
    if (env.BENCHMARK_MODE !== "true") {
      return Response.json({ error: "BENCHMARK_MODE_REQUIRED" }, { status: 404 });
    }
    if (request.method !== "POST" || new URL(request.url).pathname !== "/benchmark") {
      return Response.json({ error: "NOT_FOUND" }, { status: 404 });
    }

    // One warm-up pass is excluded from the reported measurements.
    const warmupHash = await hashPassword(BENCHMARK_PASSWORD);
    await verifyPassword(BENCHMARK_PASSWORD, warmupHash);

    const hashTimes = [];
    const verifyTimes = [];
    const roundTripTimes = [];
    for (let index = 0; index < SAMPLE_COUNT; index += 1) {
      hashTimes.push(await measure(() => hashPassword(BENCHMARK_PASSWORD)));
      const encoded = await hashPassword(BENCHMARK_PASSWORD);
      verifyTimes.push(await measure(() => verifyPassword(BENCHMARK_PASSWORD, encoded)));
      roundTripTimes.push(await measure(async () => {
        const value = await hashPassword(BENCHMARK_PASSWORD);
        const valid = await verifyPassword(BENCHMARK_PASSWORD, value);
        if (!valid) throw new Error("PBKDF2 round-trip verification failed.");
      }));
    }

    const concurrentStart = performance.now();
    const concurrent = await Promise.all([
      hashPassword(BENCHMARK_PASSWORD),
      hashPassword(BENCHMARK_PASSWORD)
    ]);
    const concurrentHashMs = performance.now() - concurrentStart;
    const concurrentVerification = await Promise.all(concurrent.map(value =>
      verifyPassword(BENCHMARK_PASSWORD, value)
    ));
    if (!concurrentVerification.every(Boolean)) {
      return Response.json({ error: "CONCURRENT_VERIFY_FAILED" }, { status: 500 });
    }

    return Response.json({
      status: "ok",
      runtime: "Cloudflare Workers-compatible workerd local runtime via Wrangler",
      production_cloud_measurement: false,
      iterations: PASSWORD_HASH_ITERATIONS,
      warmup_excluded: true,
      sample_count: SAMPLE_COUNT,
      wall_clock_ms: {
        hash: summarize(hashTimes),
        verify: summarize(verifyTimes),
        hash_and_verify: summarize(roundTripTimes),
        two_concurrent_hashes: Number(concurrentHashMs.toFixed(2))
      },
      checks: {
        all_round_trips_valid: true,
        concurrent_hashes_distinct: concurrent[0] !== concurrent[1]
      }
    }, {
      headers: {
        "content-type": "application/json; charset=utf-8",
        "cache-control": "no-store",
        "x-content-type-options": "nosniff"
      }
    });
  }
};
