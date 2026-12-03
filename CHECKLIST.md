# Checklist (lead owns this file)

Tick a box only after a real command proved it, and write the command or PR next to it.

- [x] **M0, live validation:** Keenable Time Machine `versions` 200 on the team org (Nicola, 11:13, 12/12 calls), Claude API from `agent/smoke.ts` (Nicola, 11:13), CREEM test checkout + seal + verify (`payments/smoke-creem.ts`, Giorgio, 11:16). Merged #7 -> #4 -> #10 -> #11 -> #12 -> #16 on `main`; UI calls the real routes and shows the live controls (checked in the browser).
- [x] **M1, first visible slice:** `npm run dev` in `web/` -> URL -> real timeline from `/api/versions` -> real clause diff preview from `/api/audit` with the Keenable cost. Checked in the browser by Nicola and Andrea with real keys (OpenAI terms, 12 snapshots, 7.0 s, Keenable $0.012, #19).
- [x] **M2, CREEM and certificate:** $29 checkout -> signed webhook -> seal (activation named after the SHA-256) -> public `/verify` green, red on a tampered bundle. Webhook registered on the boat URL.
  Checked 2026-12-03 10:14 UTC on the boat URL (Nicola): Notion pricing 2024-06-01 audit in the UI, $29 test checkout paid, CREEM returned to the boat page, signed webhook `POST /api/webhooks/creem` 200 for that audit, sealed; `/api/verify` valid with hash_match, a bundle with one edited clause returns tampered.
- [ ] **M3, agent and enterprise polish:** `buyer-agent/buy.ts` buys with a pack5 key and verifies, 402 when the pack is spent; hash-chained audit log + `/api/compliance/posture` + controls drawer in the UI; demo pages pre-tested (`docs/DEMO_SCRIPT.md`).
- [ ] **M4, optional gate at T+5h, only if M0-M3 are green:** 15 minutes on Verda Inference behind `LLM_PROVIDER=verda`; keep it only if quotes stay exact and latency is lower.

Rules: Claude is the primary LLM. No silent mocks in the demo. In the pitch we say "SOC 2 and ISO 27001-aligned controls", never "certified".
