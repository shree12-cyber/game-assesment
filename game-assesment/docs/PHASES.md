# APEX Motorfest implementation status

> December 29 update: the cinematic UI and prebuilt-map pipeline supersede the original menu described below. The first Innerscene GLB is still missing; the old road is explicitly retained as **Local Test Drive**. See [Prebuilt environment integration](PREBUILT_MAPS.md) for the current audit, exact download instructions, implemented infrastructure and blocked model-specific verification. There is no claim that a prebuilt map is installed.

## Phase 0 — Repository inspection (complete)

The existing application is in `game-assesment/`, using Next.js 16.5.3 App Router and React 19. It originally rendered an interactive cube. Fiber, Drei, Rapier, Zustand, Socket.IO client, Howler, Nano ID, and Lucide were already installed. The sibling `server/` has dependencies and a TypeScript configuration, but no server source. Existing package selections and Next configuration were preserved. No new dependency was installed.

## Phase 1 — Playable driving foundation (implemented)

- Original procedural sports car, with bevelled body panels, wheel arches, glass, lamps, spoiler, animated wheels, and six paints.
- Original Sunset Circuit: continuous asphalt ribbon, starting gantry, kerbs, static collision barriers, desert mountains, palms, festival paddock, and an optional infield jump ramp. Everything is generated locally; no third-party visual assets or recordings.
- Real Rapier four-wheel raycast vehicle controller, independent suspension, tire friction, all-wheel engine force, brakes, reverse, speed-dependent steering, CCD, and a recoverable vehicle reset. Physics runs at a fixed 60 Hz independently of rendering.
- Smoothed chase camera using the interpolated vehicle transform; two distances and speed-dependent field of view.
- Free-drive menu and HUD, speed, energy, local lap timer, ordered practice checkpoints, session best lap, map and position marker, pause/resume, restart, camera and reset controls.
- Defensive handling for blur, hidden tabs, stuck inputs, WebGL failure, storage denial, and out-of-bounds falls.
- Client-only lazy-loaded renderer, quality settings, capped pixel ratio, instanced road details, rocks and barriers. HUD updates are throttled independently of physics.

### Useful foundations brought forward

Handbrake rear grip reduction and nitro drain/recharge are functional Phase 2 foundations. Six-color paint selection, rotating single-car garage, saved nickname, and help/settings are early Phase 3 foundations. Multi-touch steering, accelerator, brake, drift, nitro, camera, and reset controls are early Phase 6 foundations. These do not mean those phases are complete.

## Pending work

| Phase | Remaining work |
| --- | --- |
| 2 | Drift/combo scoring, flips and barrel-roll tracking, landing validation, boost pads, effects and audio, handling tuning from extended playtests. |
| 3 | Drift King and Speed Demon with distinct balanced handling, room creation/join codes, real player list, ready state, host start. Current garage offers only Street Racer. |
| 4 | Dedicated Socket.IO server, room isolation, authoritative race lifecycle, validated/rate-limited movement, interpolation, nametags, disconnect and reconnect handling. |
| 5 | Competitive countdown/grid, server-validated laps and results, live race positions, victory/podium, rematch. |
| 6 | Physical Android/iOS device validation, adaptive graphics, further draw-call/geometry optimization, camera obstacle avoidance, advanced lighting/effects, final polish. |

The current game is explicitly **local free drive**. There are no simulated remote players, connection claims, competitive leaderboards, or invented race results. Practice laps are client-side feedback, not competition-grade validation.

## Architecture

- `app/`: Next route, metadata, global responsive styling.
- `components/Scene.tsx`: renderer, lighting, physics world, lazy-loaded by the route.
- `components/game/Vehicle.tsx`: physics integration, wheel animation, camera and practice progression.
- `components/game/CarModel.tsx`: reusable original car meshes and rotating preview.
- `components/game/Track.tsx`: track, colliders, scenery and instancing.
- `components/game/GameUI.tsx`: festival, garage, profile, settings, help, HUD and touch controls.
- `lib/game/vehicle.ts`: shared, headless-testable suspension/handling setup.
- `lib/game/track.ts`: shared circuit geometry, spawn, checkpoints and map projection.
- `lib/game/store.ts`, `useControls.ts`: typed state, telemetry and unified keyboard/touch input.
- `tests/vehicle.test.mjs`: actual Rapier simulations, using the physics version bundled with R3F.
- `scripts/browser-smoke.mjs`: Chrome DevTools test, with no added testing dependencies.

## Verification

Run `npm run typecheck`, `npm run lint`, `npm test`, and `npm run build` after each subsequent phase. Physics tests require Node 22.18+ (native TypeScript stripping); Node 24 LTS is recommended. On Windows PowerShell with script execution disabled, use `npm.cmd`.

For the browser smoke test, start the production server on port 3000 and run `npm run test:browser`. Set `CHROME_PATH` if Chrome is elsewhere, and `GAME_URL` if the server uses another origin. The script uses debugger port 9333, emulates desktop and touch landscape devices, tests real keyboard/touch acceleration, navigation, pause and paint persistence, and checks runtime errors and horizontal overflow. Screenshots are saved under the ignored `.artifacts/` directory. Emulation does not establish compatibility on physical iOS/Android devices.

All measurements are provisional: the car's S 720 class is a fictional design classification, not a derived performance rating. The HUD gear is a speed-based automatic gear indicator; this version has no mechanical gearbox simulation.
