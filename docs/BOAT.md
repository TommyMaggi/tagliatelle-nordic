# Running the demo on boat

The public demo URL is a boat sandbox:

- Sandbox: `bx_9mbchm83`
- URL: https://box-node-0adf20c0cfe4006a-3000.on.boat.dev (published with `host`, `public: true`; the URL survives stop and resume)
- CREEM webhook: `<URL>/api/webhooks/creem`
- Code: `/home/user/app` (a `git archive` of `main`), env file `/home/user/app/.env.local` (never committed, no boat key inside)

The app runs as a detached process, so it does **not** come back by itself after a sandbox stop/resume or reboot.

## Restart the app

Run this inside the sandbox (boat CLI: `boat exec bx_9mbchm83 -- bash -lc '<command>'`, or the terminal in the boat dashboard):

```bash
pkill -f '[n]ext-server'; cd /home/user/app/web && nohup npx next start -H 0.0.0.0 -p 3000 > /home/user/next.log 2>&1 &
```

Check it: `curl -s -o /dev/null -w '%{http_code}\n' http://localhost:3000/api/compliance/posture` should print `200`.

With the Node SDK (`@boatdev/sdk`, for machines where the boat CLI cannot run), the same command goes through
`api.command({ sandboxId: "bx_9mbchm83", commandRequest: { command: "cd /home/user/app/web && exec npx next start -H 0.0.0.0 -p 3000", detached: true } })`
after killing the old `next-server`.

## Redeploy a newer main

1. On your machine: `git archive --format=tar.gz origin/main > app.tar.gz` and upload it to `/home/user/app.tar.gz`
   (SDK: `createUploadUrl` + HTTP PUT; CLI: `boat cp`).
2. In the sandbox:

```bash
cd /home/user/app && tar xzf /home/user/app.tar.gz \
  && (cd agent && npm ci --no-audit --no-fund) \
  && (cd web && npm ci --no-audit --no-fund && npx next build)
```

3. Restart the app as above. `.env.local` stays in place because `git archive` does not contain it.

`APP_URL` in the sandbox `.env.local` is the public URL above, so CREEM's success URL points back to the deployed app.
