import path from "node:path";
import { existsSync } from "node:fs";
import type { NextConfig } from "next";

// Keys live in the repo-root .env.local (one file for agent/, payments/ and web/).
const rootEnv = path.join(import.meta.dirname, "..", ".env.local");
if (existsSync(rootEnv)) process.loadEnvFile(rootEnv);

const root = path.join(import.meta.dirname, "..");

const config: NextConfig = {
  // web/app/api imports agent/, payments/ and shared/ from the repo root.
  turbopack: { root },
  outputFileTracingRoot: root,
  experimental: { externalDir: true, agentUpgrade: false },
  // The repo already has its own AGENTS.md; do not generate one in web/.
  agentRules: false,
  typescript: { ignoreBuildErrors: false },
  // CREEM's success_url returns to /?audit_id=...&paid=1 (payments/handlers.ts). The tool now lives at /demo,
  // so that return, and old dossier links, go there with the same query.
  async redirects() {
    return [{ source: "/", has: [{ type: "query", key: "audit_id" }], destination: "/demo", permanent: false }];
  },
};

export default config;
