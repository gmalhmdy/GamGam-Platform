"use strict";
const ARABIC_DIACRITICS = /[\u064B-\u065F\u0670\u06D6-\u06ED]/gu;
const ARABIC_NORMALIZATION = /[أإآٱى]/gu;
function normalizeSearchText(value) {
  return String(value ?? "").normalize("NFKC").replace(/\u0640/gu,"").replace(ARABIC_DIACRITICS,"")
    .replace(ARABIC_NORMALIZATION,letter => ({ "أ":"ا","إ":"ا","آ":"ا","ٱ":"ا","ى":"ي" })[letter])
    .toLocaleLowerCase("und").replace(/[\s\u200e\u200f]+/gu," ").trim();
}
function tokenizeSearchText(value) {
  return normalizeSearchText(value).match(/[\p{L}\p{N}]+/gu) || [];
}
module.exports = { normalizeSearchText, tokenizeSearchText };
