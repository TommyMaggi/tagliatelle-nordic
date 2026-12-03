// Only public web pages may be audited (issue #14). Keenable does the reading and has its own block; this is ours.
import { lookup } from "node:dns/promises";
import { BlockList, isIP } from "node:net";
import { AgentError } from "./errors.ts";

const blocked = new BlockList();
for (const [net, bits] of [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.168.0.0", 16],
  ["224.0.0.0", 3],
] as const) {
  blocked.addSubnet(net, bits, "ipv4");
}
for (const [net, bits] of [["::", 128], ["::1", 128], ["fc00::", 7], ["fe80::", 10], ["ff00::", 8]] as const) {
  blocked.addSubnet(net, bits, "ipv6");
}

// BlockList also checks IPv4-mapped IPv6 addresses (::ffff:10.0.0.1) against the IPv4 rules.
const isPrivate = (ip: string) => blocked.check(ip, isIP(ip) === 6 ? "ipv6" : "ipv4");

/** Returns the parsed URL, or throws 400 invalid_url / url_not_public. */
export async function assertPublicUrl(input: unknown): Promise<URL> {
  let url: URL;
  try {
    url = new URL(String(input));
  } catch {
    throw new AgentError(400, "invalid_url", "Send a full http(s) URL");
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new AgentError(400, "invalid_url", "Send a full http(s) URL");
  }
  const notPublic = new AgentError(400, "url_not_public", "Only public web pages can be audited");
  const host = url.hostname.replace(/^\[|\]$/g, "").replace(/\.$/, "").toLowerCase();
  if (url.username || url.password) throw notPublic;
  if (isIP(host)) {
    if (isPrivate(host)) throw notPublic;
    return url;
  }
  if (!host.includes(".") || /\.(localhost|local|internal)$/.test(host)) throw notPublic;
  // If DNS does not answer we go on: we never connect to the host ourselves.
  const ips = await lookup(host, { all: true }).catch(() => []);
  if (ips.some((i) => isPrivate(i.address))) throw notPublic;
  return url;
}
