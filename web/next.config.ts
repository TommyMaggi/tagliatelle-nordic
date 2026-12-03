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
  experimental: { externalDir: true },
  typescript: { ignoreBuildErrors: false },
};

export default config;
