# Running the demo on boat

The public demo URL is a boat sandbox:

- Sandbox: `bx_9mbchm83`
- URL: https://box-node-0adf20c0cfe4006a-3000.on.boat.dev (published with `host`, `public: true`; the URL survives stop and resume)
- CREEM webhook: `<URL>/api/webhooks/creem`
- Code: `/home/user/app` (a `git archive` of `main`), env file `/home/user/app/.env.local` (never committed, no boat key inside)

## Before going on stage

```bash
node buyer-agent/preflight.ts
```

About 3 seconds, no keys, no purchase, no Claude call (one Keenable `versions` call). It checks `/`, `/demo`, `/verify`,
the CREEM return redirect, Keenable versions, the sealed Notion dossier from the M2 run (`aud_e3fac2915bc54f0696a9`,
key masked), that its seal verifies and that an edited copy shows as tampered, and that all 5 security controls are
active with a valid audit-log chain. Exit code 0 only if everything passes. Another URL or dossier:
`node buyer-agent/preflight.ts <url> <audit_id>`.

## The app is a systemd service

`asitwas.service` (`/etc/systemd/system/asitwas.service`) runs `next start -H 0.0.0.0 -p 3000` in `/home/user/app/web`
as `user`, starts on boot and restarts 2 s after a crash. Tested on 2026-12-03: a killed `next-server` came back by
itself, and after `sudo systemctl reboot` the public `/demo` answered 200 again 21 s later, with all saved audits intact.

Inside the sandbox (boat CLI: `boat exec bx_9mbchm83 -- bash -lc '<command>'`, the terminal in the boat dashboard,
or `api.command(...)` with the Node SDK `@boatdev/sdk` where the CLI cannot run):

```bash
sudo systemctl restart asitwas      # restart
systemctl status asitwas            # state
journalctl -u asitwas -n 50         # logs
```

## Redeploy a newer main

1. On your machine: `git archive --format=tar.gz origin/main > app.tar.gz` and upload it to `/home/user/app.tar.gz`
   (SDK: `createUploadUrl` + HTTP PUT; CLI: `boat cp`).
2. In the sandbox:

```bash
cd /home/user/app && tar xzf /home/user/app.tar.gz \
  && (cd agent && npm ci --no-audit --no-fund) \
  && (cd web && npm ci --no-audit --no-fund && npx next build) \
  && sudo systemctl restart asitwas
```

3. Run the preflight. `.env.local` stays in place because `git archive` does not contain it. `next build` downloads
   the Inter font, so the sandbox needs internet during the build.

`APP_URL` in the sandbox `.env.local` is the public URL above, so CREEM's success URL points back to the deployed app.
