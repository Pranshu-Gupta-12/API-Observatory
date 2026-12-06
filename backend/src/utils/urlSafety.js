const dns = require('dns').promises;
const ipaddr = require('ipaddr.js');

// How the error message describes each blocked ipaddr.js range.
const BLOCKED_RANGES = {
  loopback: { what: 'this machine', label: 'loopback address ' },
  private: { what: 'a private network', label: 'private address ' },
  uniqueLocal: { what: 'a private network', label: 'unique-local address ' },
  linkLocal: { what: 'a link-local address', label: '' },
  multicast: { what: 'a multicast address', label: '' },
  unspecified: { what: 'an unspecified address', label: '' }
};
const RESERVED = { what: 'a reserved address', label: '' };

// DNS errors that mean "no such host" (EAI_AGAIN: the lookup could not get an answer).
const HOST_NOT_FOUND_CODES = ['ENOTFOUND', 'ENODATA', 'EAI_AGAIN'];

// `via` explains how a host name led to the address, e.g. "localhost resolves to ".
function findUnsafeAddressReason(address, via = '') {
  let ip = ipaddr.parse(address);
  // "::ffff:127.0.0.1" reaches 127.0.0.1, so judge the IPv4 address inside it.
  if (ip.kind() === 'ipv6' && ip.isIPv4MappedAddress()) {
    ip = ip.toIPv4Address();
  }
  const range = ip.range();
  // Only ordinary public addresses are "unicast"; every other range is blocked.
  if (range === 'unicast') return null;
  const { what, label } = BLOCKED_RANGES[range] || RESERVED;
  return `URL must not point to ${what} (${via}${label}${ip.toString()})`;
}

// Decides whether a URL is safe for the monitor to call. Returns a readable
// reason when it is not, or null when it is.
async function findUnsafeUrlReason(url) {
  const parsed = new URL(url);
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return 'URL must start with http:// or https://';
  }
  // URL keeps the brackets around an IPv6 host, e.g. "[::1]".
  const host = parsed.hostname.replace(/^\[(.*)\]$/, '$1');
  if (ipaddr.isValid(host)) {
    return findUnsafeAddressReason(host);
  }
  let resolved;
  try {
    resolved = await dns.lookup(host, { all: true, verbatim: true });
  } catch (err) {
    if (HOST_NOT_FOUND_CODES.includes(err.code)) {
      return `URL host ${host} could not be found`;
    }
    throw err;
  }
  for (const { address } of resolved) {
    const reason = findUnsafeAddressReason(address, `${host} resolves to `);
    if (reason) return reason;
  }
  return null;
}

// A DNS lookup for outgoing requests (axios `lookup` option). It resolves the host
// again at connection time and refuses to connect if any answer is unsafe, so a DNS
// answer that changed since the URL was validated cannot reach an internal address.
async function lookupSafeAddresses(host) {
  const resolved = await dns.lookup(host, { all: true, verbatim: true });
  for (const { address } of resolved) {
    const reason = findUnsafeAddressReason(address, `${host} resolves to `);
    if (reason) throw new Error(reason);
  }
  return resolved;
}

module.exports = { findUnsafeUrlReason, lookupSafeAddresses };
