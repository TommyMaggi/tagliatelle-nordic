// Minimal CREEM REST client (no SDK). Test Mode by default.
// Docs: https://docs.creem.io (products, checkouts, licenses). Server-side only: the API key never reaches a browser.

export const CREEM_TEST_BASE = "https://test-api.creem.io";

export interface CreemConfig {
  apiKey: string;
  baseUrl?: string; // default: test API
  fetchImpl?: typeof fetch;
}

export class CreemError extends Error {
  status: number;
  body: unknown;
  path: string;
  constructor(status: number, body: unknown, path: string) {
    super(`CREEM ${path} failed with ${status}`);
    this.status = status;
    this.path = path;
    this.body = body;
  }
}

export interface LicenseInstance {
  id: string;
  name: string;
  status: string; // active | deactivated
  created_at?: string;
}

export interface LicenseEntity {
  id: string;
  key: string;
  status: string; // inactive | active | expired | disabled
  activation: number;
  activation_limit: number | null;
  expires_at: string | null;
  instance: LicenseInstance | LicenseInstance[] | null;
  [extra: string]: unknown;
}

export interface CheckoutRequest {
  product_id: string;
  request_id?: string;
  success_url?: string;
  metadata?: Record<string, string | number>;
  units?: number;
  customer?: { email?: string; id?: string; name?: string };
}

export interface CheckoutEntity {
  id: string;
  checkout_url: string;
  status: string;
  request_id?: string;
  [extra: string]: unknown;
}

export interface ProductInput {
  external_id: string;
  name: string;
  description: string;
  price: number; // cents, 0 or >= 100
  currency: "EUR" | "USD";
  billing_type: "onetime" | "recurring";
  tax_category?: "saas" | "digital-goods-service" | "ebooks";
  default_success_url?: string;
  features?: Array<Record<string, unknown>>;
  metadata?: Record<string, string | number>;
}

export interface ProductEntity {
  id: string;
  external_id?: string;
  name: string;
  price: number;
  write_result?: { result: string };
  [extra: string]: unknown;
}

/** Seen on CREEM Test Mode: /v1/checkouts accepts http://localhost but refuses 127.0.0.1, while /v1/products refuses
 *  any local default_success_url. So a local URL is only ever sent as a checkout's success_url. */
export function isLocalUrl(u: string): boolean {
  try {
    return /^(localhost|127\.\d+\.\d+\.\d+|\[::1\]|0\.0\.0\.0)$/.test(new URL(u).hostname);
  } catch {
    return true;
  }
}

/** License keys of a completed checkout (GET /v1/checkouts). The shape varies, so look in every known place. */
export function licenseKeysOfCheckout(co: CheckoutEntity): string[] {
  const c = co as any;
  const lists = [c.license_keys, c.order?.license_keys, c.feature?.license_keys, c.license_key ? [c.license_key] : undefined];
  for (const l of lists) {
    if (!Array.isArray(l)) continue;
    const keys = l.map((k: any) => (typeof k === "string" ? k : k?.key)).filter((k: unknown): k is string => typeof k === "string" && !!k);
    if (keys.length) return keys;
  }
  return [];
}

/** The docs disagree on whether `instance` is an object or an array: always work with a list. */
export function instancesOf(license: Pick<LicenseEntity, "instance">): LicenseInstance[] {
  if (!license || typeof license !== "object") return [];
  const inst = license.instance;
  if (!inst) return [];
  return Array.isArray(inst) ? inst : [inst];
}

export function createCreemClient(config: CreemConfig) {
  if (!config.apiKey) throw new Error("CREEM_API_KEY is missing");
  const base = (config.baseUrl || CREEM_TEST_BASE).replace(/\/+$/, "");
  const doFetch = config.fetchImpl ?? fetch;

  async function call<T>(method: "GET" | "POST", path: string, body?: unknown): Promise<T> {
    const res = await doFetch(base + path, {
      method,
      headers: {
        "x-api-key": config.apiKey,
        "content-type": "application/json",
        accept: "application/json",
        "user-agent": "tagliatelle-asofaudit/0.1",
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await res.text();
    let parsed: unknown = text;
    try {
      parsed = text ? JSON.parse(text) : null;
    } catch {
      /* keep raw text */
    }
    if (!res.ok) throw new CreemError(res.status, parsed, path);
    return parsed as T;
  }

  return {
    baseUrl: base,
    /** Upsert by external_id: safe to run twice. */
    upsertProduct: (p: ProductInput) => call<ProductEntity>("POST", "/v1/products", p),
    createCheckout: (c: CheckoutRequest) => call<CheckoutEntity>("POST", "/v1/checkouts", c),
    getCheckout: (id: string) => call<CheckoutEntity>("GET", `/v1/checkouts?checkout_id=${encodeURIComponent(id)}`),
    activateLicense: (key: string, instanceName: string) =>
      call<LicenseEntity>("POST", "/v1/licenses/activate", { key, instance_name: instanceName }),
    validateLicense: (key: string, instanceId: string) =>
      call<LicenseEntity>("POST", "/v1/licenses/validate", { key, instance_id: instanceId }),
    deactivateLicense: (key: string, instanceId: string) =>
      call<LicenseEntity>("POST", "/v1/licenses/deactivate", { key, instance_id: instanceId }),
  };
}

export type CreemClient = ReturnType<typeof createCreemClient>;
