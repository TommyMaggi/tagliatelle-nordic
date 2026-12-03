# Demo script (1:30 live pitch + 2:00 video)

1. Hook (10 s): "Can you prove what your supplier's terms said the day you signed?"
2. Live path (60 s): a judge names a domain and a date in 2024-2025 -> timeline of real snapshots -> pick one -> clause diff with quotes and the cost ticker -> CREEM test checkout -> license key -> `/verify` shows the green badge and the hash.
3. Agent moment (15 s): `buyer-agent` buys a dossier with a pack key and validates it, no human.
4. Numbers (10 s): Keenable cost of this audit (from `usage.total.amount_decimal`), price $29, CREEM fee 3.9% + $0.40, margin.

Pre-tested pages (Keenable Time Machine, versions from 2024-01, collapse month, checked 11:13):
- Main: `https://stripe.com/pricing` (21 monthly snapshots), date 2024-06-01 -> snapshot 2024-05-23, 11 clauses, Keenable $0.012, about 18 s.
- Second: `https://vercel.com/pricing` (22).
- Terms page: `https://stripe.com/legal/ssa` (17).
- If a judge names another page: it works if `/versions` returns snapshots; avoid zoom.us and slack.com (4-5 snapshots).
- The UI shows the bundle's `acquired_at` (the snapshot actually used), which can differ from the date picked. Backup: recorded video at <link>.
