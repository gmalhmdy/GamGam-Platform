"use strict";

const { canonicalizeUrl } = require("./url-policy");

const MAX_HTML_INPUT_BYTES = 2 * 1024 * 1024;

function decodeEntities(value) {
  return String(value || "")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&#(\d+);/g, (_, number) => {
      const code = Number(number);
      return Number.isInteger(code) && code > 0 && code <= 0x10ffff
        ? String.fromCodePoint(code)
        : " ";
    })
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => {
      const code = Number.parseInt(hex, 16);
      return Number.isInteger(code) && code > 0 && code <= 0x10ffff
        ? String.fromCodePoint(code)
        : " ";
    });
}

function plainText(value, maxLength) {
  return decodeEntities(String(value || "")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi, " ")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style\s*>/gi, " ")
    .replace(/<noscript\b[^>]*>[\s\S]*?<\/noscript\s*>/gi, " ")
    .replace(/<[^>]*>/g, " "))
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLength);
}

function attributes(tag) {
  const result = Object.create(null);
  const source = String(tag).replace(/^<\/?[a-z0-9:-]+/i, "").replace(/>\s*$/, "");
  const pattern = /([a-z_:][a-z0-9:._-]*)\s*(?:=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>\x60]+)))?/gi;
  let match;
  while ((match = pattern.exec(source))) {
    result[match[1].toLowerCase()] = decodeEntities(match[2] ?? match[3] ?? match[4] ?? "");
  }
  return result;
}

function firstMeta(html, predicate) {
  const tags = html.match(/<meta\b[^>]*>/gi) || [];
  for (const tag of tags) {
    const attrs = attributes(tag);
    if (predicate(attrs)) return attrs.content || "";
  }
  return "";
}

function extractHtmlMetadata(html, pageUrl, fallbackLanguage = "en") {
  if (typeof html !== "string" || Buffer.byteLength(html, "utf8") > MAX_HTML_INPUT_BYTES) {
    throw new TypeError("html-input-invalid-or-too-large");
  }
  const sourceUrl = new URL(pageUrl);
  if (sourceUrl.protocol !== "https:") throw new TypeError("https-page-url-required");

  const titleMatch = html.match(/<title\b[^>]*>([\s\S]*?)<\/title\s*>/i);
  const title = plainText(titleMatch ? titleMatch[1] : firstMeta(html, attrs =>
    String(attrs.property || "").toLowerCase() === "og:title"
  ), 300);

  const description = firstMeta(html, attrs =>
    String(attrs.name || "").toLowerCase() === "description"
  ) || firstMeta(html, attrs =>
    String(attrs.property || "").toLowerCase() === "og:description"
  );
  const bodyWithoutExecutableContent = html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi, " ")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style\s*>/gi, " ")
    .replace(/<noscript\b[^>]*>[\s\S]*?<\/noscript\s*>/gi, " ");
  const excerpt = plainText(description || bodyWithoutExecutableContent, 280);

  const htmlTag = (html.match(/<html\b[^>]*>/i) || [""])[0];
  const declaredLanguage = attributes(htmlTag).lang || fallbackLanguage;
  const language = /^[a-z]{2,3}(?:-[A-Z]{2})?$/.test(declaredLanguage)
    ? declaredLanguage
    : fallbackLanguage;

  let canonicalUrl = sourceUrl.toString();
  const linkTags = html.match(/<link\b[^>]*>/gi) || [];
  for (const tag of linkTags) {
    const attrs = attributes(tag);
    const rel = String(attrs.rel || "").toLowerCase().split(/\s+/);
    if (!rel.includes("canonical") || !attrs.href) continue;
    try {
      const candidate = new URL(attrs.href, sourceUrl);
      if (candidate.protocol === "https:" && candidate.hostname === sourceUrl.hostname &&
          !candidate.username && !candidate.password && (!candidate.port || candidate.port === "443")) {
        canonicalUrl = candidate.toString();
      }
    } catch {
      // Invalid publisher canonical hints are ignored; retain the fetched URL.
    }
    break;
  }

  return Object.freeze({
    title,
    excerpt: excerpt || null,
    language,
    canonicalUrl: canonicalizeUrl(canonicalUrl)
  });
}

module.exports = { extractHtmlMetadata, plainText, attributes, MAX_HTML_INPUT_BYTES };
