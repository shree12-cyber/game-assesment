# APEX Motorfest

A browser racing game with eight GLB cars, three procedural circuits, Solo Race with AI opponents, and private multiplayer rooms for up to four colleagues. Play with keyboard or landscape touch controls.

The existing React frontend uses **Next.js 16**, rather than Vite. It has been preserved. Production runs the compiled frontend and the existing Socket.IO backend in **one Node.js process on one HTTP server**. Railway terminates HTTPS; the browser connects to `/socket.io/` on the website's own origin and upgrades to secure WebSocket automatically.

## Play

**Solo:** choose Solo Race, a car, and a track; configure the race and start. Drive through the ordered checkpoints and complete the required laps to see results. Driving Assist can follow the racing line. Restart from the results screen. Solo simulation does not depend on a multiplayer connection.

**Multiplayer:** open Race Online, enter a nickname and create a room. Share the six-character room code or invite link. Other players open the same website and join. The host chooses the track and lap count; everyone selects a car and marks ready. The host starts the synchronized countdown. Track changes clear ready status. A disconnected player can resume the same browser session within 20 seconds; restarting the server clears rooms.

## Controls

| Action | Keyboard | Touch |
| --- | --- | --- |
| Accelerate | W / Up | Accelerator |
| Brake / hold to reverse | S / Down | Brake |
| Steer | A / D or arrows | Left / right |
| Handbrake / drift | Space | Drift |
| Nitro | Shift with accelerator | Hold BOOST (includes accelerator) |
| Reset | R | HUD reset |
| Camera | C | HUD camera |
| Pause | Escape | HUD pause |

Tap or click to unlock audio. Use landscape on phones; lower graphics settings on slower devices.

## Local setup

Use **Node.js 24 LTS, version 24.12 or newer within 24.x**, and npm. The server runs shared TypeScript definitions through Node's native type stripping; no backend transpilation is required. `.nvmrc`, `engines`, and the Dockerfile specify Node 24.

From the repository root:

```sh
npm ci
npm run dev
```

The root install hook installs the locked frontend and backend dependencies. Development runs the frontend at `http://localhost:3000` and the backend at `http://localhost:4001`; `npm run dev:frontend` and `npm run dev:backend` are available separately. For LAN development, open ports 3000 and 4001 on the host's private firewall and use its actual Wi-Fi address.

Run the production configuration locally:

```sh
npm run build
npm start
```

Open `http://localhost:3000`; check `http://localhost:3000/health`. Production uses one port, defaults to 3000, binds to `0.0.0.0`, and uses Railway's `PORT` when supplied. In Windows PowerShell with npm script execution disabled, use `npm.cmd` in place of `npm`.

## Production deployment

See [DEPLOYMENT.md](DEPLOYMENT.md) for exact GitHub and Railway steps and the verification checklist. The root Dockerfile installs all locked dependencies, compiles the frontend, and runs the production entry point as an unprivileged user. It invokes Node directly so container SIGTERM reaches the shutdown handler; `npm start` runs the same entry point locally. Keep the Railway service root at `/` and run **one replica in one region**, with health check `/health` and a 120-second health timeout. Do not use a development server.

No application secrets are required. `PORT` is assigned by Railway. Leave `NEXT_PUBLIC_RACE_SERVER_URL` and the legacy `VITE_RACE_SERVER_URL` unset for same-origin production. `CLIENT_ORIGINS` optionally permits extra exact origins for intentionally separate deployments. Public frontend environment values are embedded at build time; never put secrets in them. The `.env.example` documents the options; environment files are not loaded automatically by the custom backend, so supply runtime values through the shell or Railway variables.

## Architecture and technologies

- `game-assesment/`: React 19 / Next.js frontend, built into `game-assesment/.next/`. Next's request handler serves pages, route refreshes, API routes, compiled scripts, and `public/` assets. This game keeps its screens in client state at `/`.
- `server/production.mjs`: production entry, frontend preparation, one listener, bounded SIGTERM/SIGINT shutdown. Next standalone output is intentionally not used with this custom server.
- `server/index.mjs`: Express 5, HTTP server, Socket.IO rooms, synchronized countdown, reconnect sessions, movement validation, checkpoints, laps and results. Health is handled before frontend routes. Origin checks support Railway's forwarded HTTPS protocol and apply to polling and WebSocket handshakes.
- `game-assesment/lib/content/tracks.ts`: shared deterministic definitions for Horizon City, Coastal Escape and Mountain Rush; road geometry, colliders, spawn points, checkpoints, minimap, AI route and backend validation share these definitions.
- Three.js, React Three Fiber, Drei and Rapier render and simulate the race. Zustand manages game state. Web Audio supplies the existing synthesized engines, effects, ambience and menu audio.
- `lib/race/`: AI, ordered race progress and tournaments. `lib/network/client.ts`: same-origin production Socket.IO client. `public/assets/cars/`: the eight unchanged vehicle models.

## Tests

```sh
npm test
npm run build
# In another terminal, after npm start:
npm run test:production
npm run test:solo:browser -- --full-race
npm run test:network:browser
```

`npm test` covers model validity, vehicle handling, AI race completion, all three circuits, tournaments, ordered checkpoints, multiplayer room isolation, finishing and reconnect, plus production proxy/origin handling. `test:production` checks the running production website, compiled JS/CSS, catalog, every public asset against its local bytes, polling-to-WebSocket upgrade, two players, shared track configuration, race start and reconnect.

Browser tests use installed desktop Chrome; set `CHROME_PATH` if it is not at the Windows default. Set `GAME_URL` to test a deployed URL. Solo browser tests drive the real game and can wait for a complete assisted race. Screenshots and reports are ignored in `.artifacts/`. Desktop mobile emulation does not establish compatibility or performance on real Android or iPhone hardware.

## Assets and licenses

All eight car GLBs and four environment/map GLBs remain bundled, byte-for-byte. Source materials/textures are embedded in the GLBs; procedural textures, track code, definitions, UI assets and the existing audio system are preserved. Imported environment GLBs remain available but are excluded from active procedural race selection by the existing game.

The repository does not include complete third-party model author/source/license records. The [club-circuit asset note](game-assesment/public/maps/club-circuit/README.md) records a listing described as CC0, but complete records for all bundled models are absent. Their redistribution license status is **unverified**; the owner should supply the original attribution and license records. No new license grant is assumed for the game or models. `server/package.json` declares ISC for that package. Dependency licenses remain those of their respective packages. No new music or audio has been generated for deployment.

## Known limitations

- Rooms and reconnect sessions live in memory. Deploys and restarts end them. Keep one instance; scaling requires shared room/session state, a Socket.IO adapter and appropriate routing for polling sessions.
- Movement is client-simulated with server validation, rather than server-side Rapier simulation.
- Four drivers per multiplayer room. Reconnect grace is 20 seconds; separate tabs use separate session storage.
- Physical Android Chrome, iPhone Safari, desktop Edge, real cross-network play and public HTTPS/WSS require verification after deployment. No public deployment is implied by a passing local build.
- The custom server has a ten-second shutdown deadline. Active races are not persisted across deployments.

Additional game implementation details are in [the frontend README](game-assesment/README.md).

## Visual and mobile update

The existing engine and multiplayer protocol are preserved. The three circuits
now include improved road materials, terrain detail and cliff faces, reusable
urban architecture, route-aligned signs and streetlights, foliage, atmospheric
landscapes, and original in-engine track-card photographs. The showroom keeps
all factory GLBs and adds a horizontal selector and responsive specifications.
The race HUD uses separate portrait and landscape layouts with safe-area spacing.
Touch boost holds its own throttle input and releases on cancellation, pause or
focus loss; keyboard Shift retains its existing throttle requirement.

Low/Medium/High presets control resolution, shadows, material detail, scenery
visibility and effect budgets. High adds restrained bright-source bloom and
FXAA. Resolution adapts to measured frame time. Presets share the original
default city collision layout and deterministic scenic anchors.

With the production server running, `npm run test:visual:browser` checks five
viewports, garage/lobby layout, eight car loads, presets, real boost energy drain,
multi-touch ownership, cancellation, focus loss, pause and drifting. It uses
desktop Chrome touch emulation; real Android/iPhone compatibility and GPU
performance still require physical-device testing.

See the [reference study](game-assesment/docs/VISUAL_REFERENCE_STUDY.md),
[verification report](game-assesment/docs/VISUAL_OVERHAUL_REPORT.md), and
[third-party notices](THIRD_PARTY_NOTICES.md). No reference music, GPL code or
proprietary Forza game assets are included.


## Visual asset replacement

The 3D city, local PBR surfaces, scanned scenery, GT concept presentation mesh, showroom, menu, garage and pause replacement are documented in [the visual replacement report](game-assesment/docs/VISUAL_REPLACEMENT_REPORT.md). New asset attribution is in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). Actual before/after captures and test reports are under `.artifacts/visual-replacement/`.
