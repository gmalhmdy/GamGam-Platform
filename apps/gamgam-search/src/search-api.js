"use strict";

const { createSearchQueryService, SearchInputError } = require("./search-query");

const JSON_HEADERS = Object.freeze({
  "content-type": "application/json; charset=utf-8",
  "cache-control": "no-store",
  "x-content-type-options": "nosniff",
  "referrer-policy": "no-referrer"
});

function normalizeAllowedOrigins(value) {
  const entries = Array.isArray(value)
    ? value
    : String(value || "").split(",");
  return new Set(entries.map(item => String(item).trim()).filter(Boolean));
}

function jsonResponse(payload, status, origin) {
  const headers = new Headers(JSON_HEADERS);
  if (origin) {
    headers.set("access-control-allow-origin", origin);
    headers.set("vary", "Origin");
  }
  return new Response(JSON.stringify(payload), { status, headers });
}

function createSearchApi({ db, allowedOrigins = [] } = {}) {
  const origins = normalizeAllowedOrigins(allowedOrigins);
  const service = db ? createSearchQueryService(db) : null;

  return Object.freeze({
    async fetch(request) {
      const url = new URL(request.url);
      const origin = request.headers.get("origin");
      if (origin && !origins.has(origin)) {
        return jsonResponse({ error: "origin-not-allowed" }, 403);
      }

      if (request.method === "OPTIONS") {
        if (!origin) return jsonResponse({ error: "origin-required" }, 400);
        const response = new Response(null, { status: 204, headers: new Headers(JSON_HEADERS) });
        response.headers.set("access-control-allow-origin", origin);
        response.headers.set("vary", "Origin");
        response.headers.set("access-control-allow-methods", "POST, OPTIONS");
        response.headers.set("access-control-allow-headers", "Accept, Content-Type");
        response.headers.set("access-control-max-age", "600");
        return response;
      }

      if (url.pathname === "/health" && request.method === "GET") {
        if (!db) return jsonResponse({ status: "unavailable" }, 503, origin);
        try {
          await db.prepare("SELECT 1 AS ok").first();
          return jsonResponse({ status: "ready", service: "gamgam-search-query" }, 200, origin);
        } catch {
          return jsonResponse({ status: "unavailable" }, 503, origin);
        }
      }

      if (url.pathname !== "/v1/search") {
        return jsonResponse({ error: "not-found" }, 404, origin);
      }
      if (request.method !== "POST") {
        return jsonResponse({ error: "method-not-allowed" }, 405, origin);
      }
      if (!service) return jsonResponse({ error: "search-index-unavailable" }, 503, origin);
      if (!String(request.headers.get("content-type") || "").toLowerCase().includes("application/json")) {
        return jsonResponse({ error: "json-content-type-required" }, 415, origin);
      }

      try {
        const rawBody = await request.text();
        if (rawBody.length > 4096) {
          return jsonResponse({ error: "request-body-too-large" }, 413, origin);
        }
        const body = JSON.parse(rawBody);
        if (!body || typeof body !== "object" || Array.isArray(body)) {
          return jsonResponse({ error: "invalid-search-request" }, 400, origin);
        }
        const result = await service.search({
          query: body.query,
          language: body.language,
          page: body.page,
          limit: body.limit
        });
        return jsonResponse({ status: "ok", ...result }, 200, origin);
      } catch (error) {
        if (error instanceof SearchInputError || error instanceof SyntaxError) {
          return jsonResponse({ error: "invalid-search-request" }, 400, origin);
        }
        return jsonResponse({ error: "search-temporarily-unavailable" }, 503, origin);
      }
    }
  });
}

module.exports = { createSearchApi, normalizeAllowedOrigins };
