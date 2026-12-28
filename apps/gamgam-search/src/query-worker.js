"use strict";

// Query-only Worker entry point. The crawler transport is intentionally not
// imported here: safe-fetch requires Node.js HTTPS custom DNS lookup pinning,
// which Cloudflare Workers does not currently provide.
const { createSearchApi } = require("./search-api");

async function fetchSearchRequest(request, env = {}) {
  const db = env.GAMGAM_SEARCH_DB;
  if (!db) {
    return new Response(JSON.stringify({ error: "search-index-unavailable" }), {
      status: 503,
      headers: {
        "content-type": "application/json; charset=utf-8",
        "cache-control": "no-store",
        "x-content-type-options": "nosniff",
        "referrer-policy": "no-referrer"
      }
    });
  }

  const api = createSearchApi({
    db,
    allowedOrigins: env.ALLOWED_ORIGINS || []
  });
  return api.fetch(request);
}

module.exports = { fetch: fetchSearchRequest };
