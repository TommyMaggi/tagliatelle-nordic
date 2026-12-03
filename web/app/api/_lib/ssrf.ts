// SSRF guard (issue #14, SOC 2 CC6.6): only public http(s) pages reach Keenable.
// Rejects localhost, hosts without a dot, and private, loopback, link-local or reserved IPs, both as literals
// and after DNS resolution of the hostname.
import { lookup } from "node:dns/promises";
import { BlockList, isIP } from "node:net";

const blocked = new BlockList();
for (const [net, bits] of [
  ["0.0.0.0", 8], // "this" network
  ["10.0.0.0", 8],
  ["100.64.0.0", 10], // carrier-grade NAT
  ["127.0.0.0", 8],
  ["169.254.0.0", 16], // link-local, cloud metadata (169.254.169.254)
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15], // benchmarking
  ["224.0.0.0", 4], // multicast
  ["240.0.0.0", 4], // reserved, broadcast
] as const) blocked.addSubnet(net, bits, "ipv4");
for (const [net, bits] of [
  ["::", 128], // unspecified
  ["::1", 128], // loopback
  ["fc00::", 7], // unique local
  ["fe80::", 10], // link-local
  ["ff00::", 8], // multicast
] as const) blocked.addSubnet(net, bits, "ipv6");

/** True if the IP literal is private, loopback, link-local or reserved. IPv4-mapped IPv6 is checked as IPv4. */
export function isBlockedIp(ip: string): boolean {
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(ip);
  if (mapped) return isBlockedIp(mapped[1]);
  const v = isIP(ip);
  if (v === 4) return blocked.check(ip, "ipv4");
  if (v === 6) return blocked.check(ip, "ipv6");
  return true; // not an IP at all: refuse
}

export type UrlCheck = { ok: true; url: string } | { ok: false; error: "url_invalid" | "url_not_public" };

type Resolver = (host: string) => Promise<string[]>;
const dnsResolve: Resolver = async (host) => (await lookup(host, { all: true, verbatim: true })).map((a) => a.address);

/** Checks a user-supplied URL before any server-side call that would read it. */
export async function checkPublicUrl(raw: unknown, resolve: Resolver = dnsResolve): Promise<UrlCheck> {
  if (typeof raw !== "string" || raw.length > 2000) return { ok: false, error: "url_invalid" };
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    return { ok: false, error: "url_invalid" };
  }
  if (u.protocol !== "https:" && u.protocol !== "http:") return { ok: false, error: "url_invalid" };
  if (u.username || u.password) return { ok: false, error: "url_invalid" };

  const host = u.hostname.replace(/^\[|\]$/g, "").replace(/\.$/, "").toLowerCase();
  if (isIP(host)) return isBlockedIp(host) ? { ok: false, error: "url_not_public" } : { ok: true, url: u.href };
  if (host === "localhost" || host.endsWith(".localhost") || !host.includes(".")) {
    return { ok: false, error: "url_not_public" };
  }
  if (/\.(local|internal|lan|home|corp|intranet)$/.test(host)) return { ok: false, error: "url_not_public" };

  let ips: string[];
  try {
    ips = await resolve(host);
  } catch {
    return { ok: false, error: "url_not_public" }; // unresolvable: nothing public to read
  }
  if (!ips.length || ips.some(isBlockedIp)) return { ok: false, error: "url_not_public" };
  return { ok: true, url: u.href };
}
