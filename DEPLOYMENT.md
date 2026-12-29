# GitHub and Railway deployment

## Publish the existing repository

The configured remote is `https://github.com/shree12-cyber/office-grand-prix.git`. This URL was already configured; it has not been verified as an accessible published repository. The connected GitHub account returned 404 for it, and Git also reported repository not found. Sign in to GitHub as an account that owns or can write to that repository. If it does not exist, create `office-grand-prix` under the intended owner without initializing a README, license or gitignore. If the owner differs, update the existing remote to the actual repository URL.

The frontend is now ordinary files in the root repository, not a gitlink requiring an unconfigured nested checkout. Its previous local Git metadata is backed up at `.artifacts/frontend-repository.git` and is excluded from publishing. Previously tracked browser profiles and generated builds are removed from the current index and preserved locally. Old commits still contain those artifacts; no history rewrite or force push has been performed.

Review historical browser profiles and archives for private data before publishing the existing history; the credential-pattern scan does not inspect binary databases. No history cleanup has been performed. After inspecting the changes and the secret-scan report:

```sh
git status --short
git add .
git commit -m "Prepare single-origin production deployment"
git push -u origin HEAD
```

If Git rejects a non-fast-forward update, fetch and review the remote changes before merging. Do not force push. No repository has been created or pushed by this deployment preparation unless the verification report explicitly records it.

## Create one Railway service

1. Sign in to Railway and choose **New Project → Deploy from GitHub repo**. Authorize the GitHub repository and select its deployed branch.
2. Keep the service **Root Directory `/`**. The Dockerfile needs root, frontend and backend files together.
3. Use the root **Dockerfile** builder. It runs `npm ci --include=dev` (including the nested lockfiles), then `npm run build`. Do not set a second build command or use Next standalone output.
4. Leave **Start Command** empty to use the Docker image's `node server/production.mjs` command, or set that exact command explicitly. It is the entry point used by `npm start`; direct invocation delivers container shutdown signals to Node. Set **Healthcheck Path `/health`**, timeout **120 seconds**, and restart policy **On Failure**, maximum **3 retries**.
5. Set **one replica in one region**. Keep service sleeping/serverless disabled so an active in-memory room is not intentionally suspended. Do not add replicas, additional regions, a database or a second frontend service.
6. No game secrets are required. The image sets `NODE_ENV=production`. Let Railway assign `PORT`. Remove any `NEXT_PUBLIC_RACE_SERVER_URL` or `VITE_RACE_SERVER_URL` override so the frontend uses the current website origin. `CLIENT_ORIGINS` is unnecessary for this single-origin deployment.
7. Deploy and check logs for `Office Grand Prix listening on 0.0.0.0:<assigned port>` and a passing health check.
8. Open **Settings → Networking → Public Networking → Generate Domain**. Route it to the application's assigned port. Open the actual generated HTTPS URL; do not guess the domain. A custom domain can be added later using the DNS records Railway provides.

The Dockerfile supplies reproducible build/start behavior. Configure health checks and replica settings in Railway's dashboard: Railway's current documentation deprecates the legacy `railway.json`/`railway.toml` config-as-code mechanism for new deployment work. No legacy configuration file is required here. See [Railway configuration documentation](https://docs.railway.com/config-as-code/reference) and [public networking instructions](https://docs.railway.com/networking/public-networking).

## Verify the actual URL

With the public service running, substitute its real domain:

```powershell
$env:GAME_URL = 'https://ACTUAL-DOMAIN-FROM-RAILWAY'
npm.cmd run test:production
npm.cmd run test:solo:browser -- --full-race
npm.cmd run test:network:browser
```

On macOS/Linux, export `GAME_URL` and set `CHROME_PATH` to the installed Chrome executable. The automated HTTP/socket checks use Node and do not need Chrome. Browser tests are desktop Chrome and do not replace the checks below. Network test clients and room codes created by these checks are temporary.

In browser developer tools, verify that requests for `.glb`, scripts and styles return 200; no mixed content or asset errors occur; polling requests use `https://<actual-domain>/socket.io/`; and the upgraded connection is `wss://<actual-domain>/socket.io/`.

## Release checklist

Record actual devices, browsers, networks, date, URL and outcomes. Mark unperformed items as pending.

| Scenario | Required checks |
| --- | --- |
| Solo on public HTTPS | Menu, all eight models/materials, each track, AI cars, steering/braking, nitro visuals and audible audio after interaction, ordered checkpoints/laps, results, restart |
| Two independent public clients | Create/join by code, both lobby entries, host changes track and both see it, both ready, synchronized countdown, both cars, synchronized movement and nitro, checkpoint/lap progress, consistent finish results |
| Reconnect | Temporarily disconnect one client and restore within 20 seconds; confirm same driver/room/pose and resumed race. Check expiry beyond the grace period separately. |
| Cross-network | Use colleagues on genuinely different networks; record this separately from two local Chrome profiles. |
| Android Chrome | Open HTTPS URL, landscape layout, no horizontal overflow, models/materials, multi-touch steering/throttle/nitro, audio unlock, online connect, usable frame rate |
| iPhone Safari | Same checks, including first-tap audio unlock, background/foreground recovery, touch safe areas, reconnect and performance |
| Desktop Chrome and Edge | Asset loading, keyboard controls, audio, race completion, restart, multiplayer, reload/invite URL |

If sockets connect locally but fail online, check that both frontend and socket requests target the same HTTPS domain, remove stale public server URL overrides and rebuild, check Railway logs and one-replica settings. The server accepts same-origin HTTPS through `X-Forwarded-Proto`; it does not require permissive wildcard CORS. Never change the production socket URL to localhost or a private network address.

## Verification record

See [VERIFICATION.md](VERIFICATION.md) for the actual checks performed during preparation and remaining access/device limitations.
