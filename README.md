# Office Grand Prix

Office Grand Prix is a browser arcade racer in the existing Next.js App Router project. Three.js and React Three Fiber render the scene and factory-finish vehicle GLBs; Rapier runs fixed-step vehicle physics; Zustand owns local game state; and a dedicated Socket.IO Node.js service handles private rooms and server-validated race progress.

## Run locally

From the repository root, install root, frontend, and backend dependencies and start both processes:

```sh
npm install
npm run dev:all
```

Open `http://localhost:3000`. This launches the Next.js frontend on port 3000 and the Socket.IO backend on port 4001. The backend health check is `http://localhost:4001/health`. Solo racing still works with the backend stopped.

Separate development commands are available when needed:

```sh
npm run dev:frontend
npm run dev:backend
```

For production, build then run both services with `npm run build` and `npm run start:all`; `npm run start:frontend` and `npm run start:backend` can be used separately. The frontend-only and backend-only commands are also listed as root scripts.

### Test multiplayer on local Wi-Fi

1. Start `npm run dev:all` on the host computer.
2. Find the host computer's Wi-Fi IPv4 address with `ipconfig` on Windows (for example, `192.168.1.24`). Allow inbound TCP ports 3000 and 4001 through the host firewall on the private network.
3. Open `http://192.168.1.24:3000` on the host and on each phone, using the host's actual address in place of the example. Keep all devices on the same Wi-Fi.
4. One browser creates a room. Another browser joins using its six-character room code (or invite link). Select cars, mark both drivers ready, then have the host start the race.

In the browser, the default Socket.IO URL is derived from the page hostname and protocol with port 4001. This makes the same build work from localhost and another device on the LAN. For a custom endpoint, set `NEXT_PUBLIC_RACE_SERVER_URL` before starting/building the frontend; `VITE_RACE_SERVER_URL` is also accepted as a compatibility alias even though this existing frontend is Next.js, not Vite. Configure `CLIENT_ORIGIN` (comma-separated exact origins) for production deployments. Serve frontend and socket endpoint over HTTPS/WSS together in production; no public deployment is configured by this repository.

The multiplayer server owns rooms, host/ready state, shared track/lap settings, race countdown, car selection, nitro state, ordered checkpoint/lap progress, and finish classification. Browser Rapier physics remains client-side: the server validates input shape, movement rate, speed, bounds, route proximity, and checkpoint order, then relays validated poses. It is server-validated client-sampled movement rather than a full server-side Rapier simulation.

To run the real Socket.IO integration test (it opens independent client connections against an ephemeral backend):

```sh
npm run test:network
```

For a two-browser end-to-end check, start the frontend and backend, then run `npm run test:network:browser`. It uses Chrome from `C:/Program Files/Google/Chrome/Application/chrome.exe` by default; set `CHROME_PATH` if Chrome is installed elsewhere. Set `GAME_URL` if the frontend is not at `http://127.0.0.1:3000`.

## Tracks and cars

The built-in catalog contains exactly three procedural tracks: Horizon City, Coastal Escape, and Mountain Rush. The downloaded map GLBs remain on disk but are not loaded or offered in race selection. Each active track starts with one spline-based `TrackDefinition`; its sampled `TrackRuntime` supplies the visible road, Rapier road and boundary colliders, spawn grid, checkpoints, AI route, minimap, and race-server validation. Coastal Escape and Mountain Rush also build terrain strips and terrain colliders from their route samples. The server imports the same deterministic track definitions as the browser.

All eight downloaded cars are registered in `lib/content/carAssets.ts` and `lib/content/cars.ts`. Garage previews and race actors load the selected GLB, keep the model's source materials, and use an independent transform and physics body for each driver. Vehicle-specific performance settings control handling and server movement limits. Paint recoloring is not exposed.

## Controls

| Action | Keyboard | Touch |
| --- | --- | --- |
| Accelerate | W / Up | Accelerator |
| Brake, then reverse | S / Down | Brake |
| Steer | A / D or arrows | Left / right |
| Handbrake drift | Space | Drift |
| Nitro | Shift | Nitro |
| Reset | R | HUD reset |
| Camera distance | C | HUD camera |
| Pause | Escape | HUD pause |

Phone browsers work best in landscape. Low, Medium, and High graphics settings tune render resolution, shadows, and scenery density. Audio is created with one shared Web Audio context and separate music, engine, effects, and ambience buses. Each car has a distinct procedural engine sound-design profile (synthesized, not recorded); RPM follows speed and throttle, gear changes trigger transient sounds, and nitro, drift, collision, checkpoint, countdown, and finish feedback are gameplay driven. Audio unlocks after the first user interaction and suspends when the tab is hidden. Master, music, engine, effects, ambience, and mute settings persist locally. No licensed or recorded engine samples are bundled.

## Architecture

- `lib/content/tracks.ts`: the three spline definitions, deterministic samples, bank, start grid, gates, bounds, and runtime cache.
- `lib/content/geometry.ts`: road ribbons, barrier mesh, and scenic terrain generated from the runtime samples.
- `components/game/BuiltInTrack.tsx`: visible procedural road, Rapier colliders, curbs, lane markings, terrain, validated scenery instances, supports, and debug overlays.
- `lib/content/scenery.ts`: deterministic track-relative placement, terrain-contact sampling, road-clearance checks, and slope rejection shared by environment props.
- `lib/content/engineProfiles.ts`: one synthesized identity and RPM response profile for each of the eight vehicle entries.
- `lib/content/carAssets.ts`, `cars.ts`, and `components/game/CarModel.tsx`: vehicle asset registry, normalization, factory materials, and physical configurations.
- `lib/game/vehicle.ts` and `components/game/Vehicle.tsx`: handling, suspension, AI actor, physics-to-model sync, and chase camera.
- `lib/game/audio.ts` and `useEngineAudio.ts`: shared audio buses, original synthesized menu bed, vehicle-specific synthesized engine voices, sustained nitro/wind/tire noise, ambience, events, and volume levels.
- `lib/race/`: ordered checkpoint progression, AI steering and traffic planning, standings, and tournament advancement.
- `server/index.mjs` and `server/map-runtime.mjs`: isolated room state, movement bounds/rate checks, map-specific ordered progress, reconnects, and tournament heats.
- `components/Scene.tsx` and `components/game/GameUI.tsx`: 3D scene and DOM game UI kept separate.

## Validation

```sh
npm run typecheck --prefix game-assesment
npm run lint --prefix game-assesment
npm test
npm run build
```

Run `node game-assesment/scripts/primary-race-smoke.mjs` for browser menu-to-race, car selection, map loading, AI nametags, keyboard acceleration, Nitro, and browser-error checks. Pass `--map=horizon-city`, `--map=coastal-escape`, or `--map=mountain-rush`; add `--car=hyper` to verify another vehicle; add `--full-race` to enable driving assist and wait for results. Captures and JSON go to `.artifacts/`.

In development, open `/?trackDebug=1` to see road and barrier wireframes, the shared centerline and ordered gates, grid poses, vehicle collider, and contact indicators. Add `&environmentDebug=1` to show scenery ground contacts and prop bounds (green means accepted; red means rejected), while invalid placements also report a diagnostic in the development console. Automated tests cover vehicle/audio registries, deterministic terrain contact and road clearance along all three routes, route ordering, Rapier movement, AI race fields, tournaments, and Socket.IO room isolation/reconnect. A two-device real mobile network test and physical iOS/Android performance check still need target devices.
