"use strict";
const net = require("node:net");

function ipv4ToInt(address) {
  const parts = address.split(".").map(Number);
  if (parts.length !== 4 || parts.some(n => !Number.isInteger(n) || n < 0 || n > 255)) return null;
  return (((parts[0] * 256 + parts[1]) * 256 + parts[2]) * 256 + parts[3]) >>> 0;
}
function inV4(address, base, prefix) {
  const ip = ipv4ToInt(address), network = ipv4ToInt(base);
  if (ip === null || network === null) return false;
  const mask = prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0;
  return (ip & mask) === (network & mask);
}
function isPublicIPv4(address) {
  if (net.isIP(address) !== 4) return false;
  const blocked = [
    ["0.0.0.0",8],["10.0.0.0",8],["100.64.0.0",10],["127.0.0.0",8],
    ["169.254.0.0",16],["172.16.0.0",12],["192.0.0.0",24],
    ["192.0.2.0",24],["192.88.99.0",24],["192.168.0.0",16],
    ["198.18.0.0",15],["198.51.100.0",24],["203.0.113.0",24],
    ["224.0.0.0",4],["240.0.0.0",4]
  ];
  return !blocked.some(([base,prefix]) => inV4(address,base,prefix));
}
function expandIPv6(address) {
  let value = address.toLowerCase().split("%")[0];
  if (value.includes(".")) return null;
  const halves = value.split("::");
  if (halves.length > 2) return null;
  const left = halves[0] ? halves[0].split(":") : [];
  const right = halves.length === 2 && halves[1] ? halves[1].split(":") : [];
  const missing = 8 - left.length - right.length;
  if ((halves.length === 1 && missing !== 0) || (halves.length === 2 && missing < 1)) return null;
  const groups = [...left, ...Array(missing).fill("0"), ...right];
  if (groups.length !== 8 || groups.some(x => !/^[0-9a-f]{1,4}$/.test(x))) return null;
  return groups.map(x => parseInt(x,16));
}
function isPublicIPv6(address) {
  if (net.isIP(address) !== 6) return false;
  const g = expandIPv6(address);
  if (!g) return false;
  // Conservative policy: only global-unicast 2000::/3, excluding known
  // special-purpose, transition, and documentation allocations.
  if ((g[0] & 0xe000) !== 0x2000) return false;
  if (g[0] === 0x2001 && (g[1] <= 0x01ff || g[1] === 0x0db8)) return false;
  if (g[0] === 0x2002 || (g[0] === 0x3fff && (g[1] & 0xfff0) === 0)) return false;
  return true;
}
function isPublicAddress(address) {
  const family = net.isIP(address);
  return family === 4 ? isPublicIPv4(address) : family === 6 ? isPublicIPv6(address) : false;
}
async function resolvePublicDestination(hostname, resolver) {
  const lookup = resolver || require("node:dns").promises.lookup;
  const answers = await lookup(hostname, { all: true, verbatim: true });
  if (!Array.isArray(answers) || answers.length === 0) throw new Error("dns-no-addresses");
  if (answers.some(answer => !answer || !isPublicAddress(answer.address))) throw new Error("dns-non-public-answer");
  const chosen = answers[0];
  return Object.freeze({ address: chosen.address, family: chosen.family });
}
module.exports = { isPublicIPv4, isPublicIPv6, isPublicAddress, resolvePublicDestination };
