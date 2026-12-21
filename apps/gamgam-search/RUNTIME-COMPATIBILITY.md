# GAMGAM Search — D1/runtime compatibility evidence

## Purpose

This harness composes the three current Search migrations with the host-budget, durable-queue, worker, and telemetry adapters against Node.js 24's real SQLite engine. It catches SQL/schema drift and verifies the adapters together rather than only in isolated unit tests.

## What is verified

- Migrations 0001, 0002, and 0003 apply in order and can be reapplied safely.
- The crawler control row is created disabled by default.
- Queue enqueue, claim, lease expiry/reclaim, and stale lease-token rejection work with the current SQL.
- A paused worker leaves queued work untouched.
- A test-only operator state change enables one worker pass.
- The worker can run through the durable queue and persist completion telemetry.
- The host budget shares the same database and blocks a different operation until its interval expires.
- Telemetry health counters and persisted worker/job events agree with the resulting queue state.

## Run

From the repository root:

    node --test apps/gamgam-search/tests/d1-runtime-compatibility.test.js

The existing full suite remains:

    node --test apps/gamgam-search/tests/*.test.js

## Important compatibility boundary

This is a real SQLite integration test, not a Cloudflare D1 deployment test. The small adapter in the test implements only the D1-like `prepare`, `bind`, `first`, and `run` surface used by the current production adapters. It does not emulate Cloudflare's distributed transaction scheduling, edge consistency, limits, or production concurrency behavior. No D1 database is created or modified, and no Cloudflare credentials are used.

The test does not prove that the Node.js DNS-pinning transport can run inside Cloudflare Workers. That transport intentionally requires a Node.js HTTPS custom lookup and must not be replaced with an ordinary unpinned Worker fetch. A separate target-runtime decision and real D1 staging test are mandatory before deployment.

## Current release decision

**Status: local SQLite integration evidence added; production runtime compatibility remains unverified.**

Do not deploy a scheduled worker, apply migrations to a Cloudflare database, enable the crawler control row in a cloud environment, approve sources, or start live crawling based on this harness alone.
