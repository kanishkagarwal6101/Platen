const RESERVED_DOMAINS = ["example.com", "example.net", "example.org"];
const RESERVED_TLDS = ["test", "example", "invalid", "localhost"];

/**
 * True for domains reserved for documentation and testing (RFC 2606). Mail to
 * them always bounces, which lands in the shop's inbox and hurts the sender's
 * reputation.
 */
export function isReservedAddress(email: string): boolean {
  const domain = email.trim().toLowerCase().split("@").pop() ?? "";
  if (RESERVED_DOMAINS.some((name) => domain === name || domain.endsWith(`.${name}`))) {
    return true;
  }
  return RESERVED_TLDS.includes(domain.split(".").pop() ?? "");
}
