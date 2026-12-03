// CREEM webhook verification: header `creem-signature` = hex HMAC-SHA256 of the raw body, keyed with the webhook secret.
import { licenseKeysOfCheckout } from "./creem.ts";
// Verify on the raw body BEFORE parsing. CREEM retries up to 5 times, so callers must dedupe on the event id.
import { createHmac, timingSafeEqual } from "node:crypto";

export function signBody(rawBody: string, secret: string): string {
  return createHmac("sha256", secret).update(rawBody, "utf8").digest("hex");
}

export function verifySignature(rawBody: string, signature: string | null | undefined, secret: string): boolean {
  if (!secret) throw new Error("CREEM_WEBHOOK_SECRET is missing");
  if (!signature || !/^[0-9a-fA-F]{64}$/.test(signature.trim())) return false;
  const expected = Buffer.from(signBody(rawBody, secret), "hex");
  const given = Buffer.from(signature.trim().toLowerCase(), "hex");
  return expected.length === given.length && timingSafeEqual(expected, given);
}

export interface LicenseKeyRef {
  id: string;
  key: string;
  activation_limit: number | null;
}

export interface CheckoutCompleted {
  eventId: string;
  checkoutId: string;
  requestId?: string;
  metadata: Record<string, unknown>;
  orderId?: string;
  productId?: string;
  customerEmail?: string;
  licenseKeys: LicenseKeyRef[];
}

export interface CreemEvent {
  id: string;
  eventType: string;
  created_at?: number;
  object: Record<string, any>;
}

export function parseEvent(rawBody: string): CreemEvent {
  const ev = JSON.parse(rawBody);
  if (!ev || typeof ev.id !== "string" || typeof ev.eventType !== "string" || typeof ev.object !== "object") {
    throw new Error("not a CREEM event");
  }
  return ev as CreemEvent;
}

/** Pulls what we need out of a checkout.completed event. License keys live at object.license_keys[]. */
export function readCheckoutCompleted(ev: CreemEvent): CheckoutCompleted {
  const o = ev.object ?? {};
  const keys: any[] = Array.isArray(o.license_keys)
    ? o.license_keys
    : o.feature?.key
      ? [o.feature]
      : licenseKeysOfCheckout(o as any).map((key) => ({ key })); // same places GET /v1/checkouts may use
  return {
    eventId: ev.id,
    checkoutId: String(o.id ?? ""),
    requestId: o.request_id ?? undefined,
    metadata: (o.metadata && typeof o.metadata === "object" ? o.metadata : {}) as Record<string, unknown>,
    orderId: o.order?.id,
    productId: typeof o.product === "string" ? o.product : o.product?.id,
    customerEmail: o.customer?.email,
    licenseKeys: keys
      .filter((k) => k && typeof k.key === "string")
      .map((k) => ({ id: String(k.id ?? ""), key: k.key, activation_limit: k.activation_limit ?? null })),
  };
}
