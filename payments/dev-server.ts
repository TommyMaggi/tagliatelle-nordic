// Standalone server for the payments routes, until the app skeleton lands.
// Run from the repo root (Node 22.6+ strips the TypeScript types):
//   node --env-file-if-exists=.env.local payments/dev-server.ts
// Webhooks without a deploy:  creem listen --forward-to http://localhost:4242/api/webhooks/creem
import { createServer } from "node:http";
import { paymentsFromEnv } from "./index.ts";

const port = Number(process.env.PAYMENTS_PORT || 4242);
const { handlers, productIds } = await paymentsFromEnv();

const routes: Record<string, (r: Request) => Promise<Response>> = {
  "POST /api/checkout": handlers.checkout,
  "POST /api/webhooks/creem": handlers.webhook,
  "GET /api/payments/status": handlers.status,
  "POST /api/seal": handlers.seal,
  "POST /api/verify": handlers.verify,
};

createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", `http://localhost:${port}`);
  const handler = routes[`${req.method} ${url.pathname}`];
  if (!handler) {
    res.writeHead(404).end();
    return;
  }
  const chunks: Buffer[] = [];
  for await (const c of req) chunks.push(c as Buffer);
  const body = chunks.length ? Buffer.concat(chunks) : undefined;
  const headers = new Headers();
  for (const [k, v] of Object.entries(req.headers)) if (typeof v === "string") headers.set(k, v);
  try {
    const out = await handler(new Request(url, { method: req.method, headers, body: req.method === "GET" ? undefined : body }));
    res.writeHead(out.status, Object.fromEntries(out.headers));
    res.end(Buffer.from(await out.arrayBuffer()));
  } catch (e) {
    console.error("[payments] handler crashed", e instanceof Error ? e.message : e);
    res.writeHead(500, { "content-type": "application/json" }).end('{"error":"internal"}');
  }
}).listen(port, () => {
  console.log(`[payments] listening on http://localhost:${port} (Test Mode). Products:`, productIds);
});
