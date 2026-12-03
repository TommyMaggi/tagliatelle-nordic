# Payments in the pitch: lines and answers (Giorgio)

Short sentences, easy to say out loud. Times refer to `docs/DEMO_SCRIPT.md`.

## 0:55–1:10 Pay and seal

> "Now I unlock the full dossier for twenty-nine dollars. CREEM takes the payment, in test mode here, and issues a
> license key. We activate that key with the SHA-256 fingerprint of this exact dossier. The fingerprint now lives on
> CREEM's servers, not ours. The license key is the seal."

If the payment is slow, while it loads:

> "We don't even depend on the webhook: if it is late, our server asks CREEM directly whether the checkout is paid."

## 1:10–1:20 Verify

> "Anyone can check it, without an account. Green: the dossier matches the fingerprint CREEM holds. I change one
> word… red. Nobody can edit a sealed dossier, not even us."

## 1:20–1:30 Numbers

> "One dossier costs us about twenty cents: one cent of Keenable, the rest is the AI. CREEM takes 3.9% plus 40
> cents and handles VAT as merchant of record. That leaves about 92 to 95% gross margin. Single dossier twenty-nine
> dollars, pack of five ninety-nine: the pack is one license key with five activations, so CREEM itself counts the
> seals left."

## Likely questions

**"Why not just store the hash in your own database?"**
"Then we could change the dossier and the hash together. The fingerprint is stored by a third party, CREEM, on a
key someone paid for, with the activation time. A rewrite would show up as a new activation with a later date."

**"A license key is for software. Isn't this a hack?"**
"It is what a license key is: a paid credential with a limited number of activations. Each activation has a name
we choose, and CREEM stores it. We name it with the fingerprint. The activation limit is the number of seals you bought."

**"What if CREEM disappears?"**
"The dossier carries its own fingerprint, and the hashing is open: anyone can recompute the SHA-256 of the
canonical JSON. CREEM adds the independent, dated record of when it was sealed and that it was paid for."

**"What happens on a refund?"**
"A revoked key shows as revoked on the verify page, so a refunded dossier stops being a valid seal."

**"Can an AI agent buy this?"**
"Yes. Our buyer agent uses a pack-of-five key: it creates the audit, seals it, verifies it, and gets HTTP 402
with a checkout link when the pack runs out."

**"Why twenty-nine dollars?"**
"It is cheaper than ten minutes of a lawyer's time, and the alternative is screenshots nobody can prove.
Procurement and legal teams buy packs; one disputed contract pays for years of dossiers."

**"Is the payment real?"**
"Test mode for the hackathon, same API as live. Switching is one key and a base URL; our code refuses live mode
unless it is explicitly enabled."
