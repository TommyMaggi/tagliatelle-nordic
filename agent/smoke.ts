// End to end against the real APIs:
//   node --env-file=.env.local agent/smoke.ts https://stripe.com/pricing 2024-06-01
import { createAudit, getVersions } from "./index.ts";
import { loadAudit } from "./store.ts";

const [url = "https://stripe.com/pricing", day = "2024-06-01"] = process.argv.slice(2);
const as_of = `${day}T00:00:00Z`;

const { versions } = await getVersions({ url });
console.log(`${versions.length} snapshots, ${versions.at(-1)?.acquired_at} to ${versions[0]?.acquired_at}`);
// Newest snapshot at or before the date, as Time Machine does; otherwise the oldest one.
const pick = versions.find((v) => v.acquired_at <= as_of) ?? versions.at(-1);
if (!pick) throw new Error("Keenable has no snapshot of this page");

const start = Date.now();
const { audit_id, preview } = await createAudit({ url, as_of, acquired_at: pick.acquired_at });
const bundle = loadAudit(audit_id)!.bundle!;
console.log(`${audit_id}: snapshot ${bundle.acquired_at} from ${bundle.past_source}, ${((Date.now() - start) / 1000).toFixed(1)} s`);
console.log(`${bundle.clauses.length} clauses, ${bundle.context.length} context pages, Keenable $${bundle.keenable_cost_usd}`);
console.log(JSON.stringify({ llm: bundle.llm, preview }, null, 2));
