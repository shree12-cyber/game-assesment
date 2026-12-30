# Office Grand Prix visual and mobile update

Verified 30 December 2026. Existing Three.js / React Three Fiber / Rapier game
and Socket.IO backend are retained. The production game is available locally at
`http://localhost:3000` while `npm start` is running.

## Reference review and protection

VOLT 4WD source was cloned into `%TEMP%/ogp-references-20261230/volt-4wd`, outside
the application, at `06ed00e5bfa8ead44decd6af30507049df9f03a1`. All 13 requested
modules were inspected, together with LICENSE and ASSETS.md. Two MIT visual
reference screenshots were inspected locally. Forza Horizon 1 ReImagined and
TrackMania AI were studied through public documentation. See
[the comparison](VISUAL_REFERENCE_STUDY.md) and
[third-party notices](../../THIRD_PARTY_NOTICES.md).

The original clean checkout at `dfbc833` is preserved in ignored
`.artifacts/visual-overhaul/before.zip`. Work in progress was additionally saved
before reference-guided changes in `pre-reference-source.zip` and
`pre-reference.patch`. No user work was reset or discarded.

## Implemented changes

- **World:** original asphalt normal/roughness detail, mipmapped filtering,
  terrain UVs, solid scenic cliff faces, more detailed distant ridges, layered
  pines and curved palm fronds, ground cover, urban trees, facade belts,
  entry canopies and rooftop equipment. Route-aligned streetlights, guardrail
  posts, original signs and branded start/finish boards dress all three tracks.
  The existing covered galleries gain arched concrete modules and shadows.
  Coastal water gains animated normals and a coherent sea level.
- **Placement and consistency:** decorative modules use the existing road
  samples and full-route clearance checks. Terrain contact interpolates the
  actual sampled mesh rather than an unsampled analytic curve. Terrain is
  excluded from the rendered paved corridor to prevent grass bleeding through
  asphalt; the physical terrain is unchanged. Presets retain shared vegetation
  anchors. The original default city layout is shared by all quality levels,
  correcting quality-dependent building collision bodies.
- **Rendering:** explicit sRGB output, ACES tone mapping, local outdoor/studio
  reflections, closer soft-shadow coverage, corrected instance bounds,
  distance-culling batches, adaptive pixel ratio, quality-dependent materials,
  foliage and effect budgets. High adds restrained bright-source bloom and FXAA;
  Low omits that pipeline and dynamic sun shadows. New resources are cached per
  scene and disposed on cleanup.
- **Vehicles and garage:** all eight GLBs, factory materials, colors and engine
  profiles remain. The showroom gains overhead lighting, a raised display
  surface, contact shadows after loading, improved portrait framing, an orbit
  preview, responsive specifications and a horizontal car carousel. Low uses
  a small static contact-shadow texture. No replacement cars or paint controls.
- **Race UI:** compact lower-right speed/gear/rev display and boost meter,
  lower-left minimap, upper race position, compact lap/time information,
  deliberate portrait and landscape layouts, safe-area spacing and 44px minimum
  race touch targets. Garage, lobby, pause/results styling and Office Grand Prix
  branding are coordinated. Track cards now use original renderer captures.
- **Input and feedback:** keys and fingers own separate input sources. Touch
  BOOST supplies its own throttle, so it activates the existing acceleration
  code by itself. Release, lost capture, cancellation, pause and blur clear it
  without releasing another held accelerator. Pausing clears the boost display
  even when solo physics is suspended. Existing boost flames/audio are retained;
  cyan edge airflow, reduced mobile streak counts and pooled tyre-slip smoke add
  feedback. The extra boost FOV kick is removed; the existing chase angle stays.

## Preservation evidence

Fifteen comparisons against the original source confirmed **identical position
and index buffers** for roads, shoulders, barriers and physical terrain across
all three tracks. The city comparison confirmed its original medium/default
layout is identical: 146 accepted buildings, nine rejected placements. New
decorations add no racing collision bodies.

The backend, protocol, network client, race/AI logic, vehicle physics, engine
audio and tournament implementation have no changes. All 33 original public
assets remain unchanged, including eight car and four inactive environment GLBs.
Three original JPEG track previews were added. Imported GLB maps remain inactive.

## Checks actually performed

| Check | Result |
| --- | --- |
| Initial and final production builds | Pass |
| TypeScript `tsc --noEmit` and ESLint | Pass |
| `npm test` | 43 passed, zero failed |
| Physics tests | All eight cars complete all three circuits; six-car fields and a qualifying-heats/championship sequence complete |
| Full browser solo races | Horizon City, Coastal Escape and Mountain Rush reach actual results and restart with five opponents |
| Two independent Chrome clients | City and Coast: room create/join, circuit configuration, ready/start, movement, remote cars, reconnect and boost pass |
| Multiplayer touch boost | Actual energy drains and the live vehicle accelerates; Coast guest reached 46 km/h with 92% energy in the recorded check |
| Responsive browser suite | 360×800, 390×844, 667×375, 844×390 and 1920×1080 pass HUD bounds/overlap, touch hit-target, garage carousel and lobby checks |
| Input lifecycle | Nitro-only acceleration, simultaneous steering/throttle/boost, release, touch cancellation, blur and pause pass |
| Asset/preset/render checks | Eight car GLBs fetched in the browser, Low/Medium/High switched, actual drifting exercised; final browser error list empty |
| Production smoke | 36 assets / 12 models, compiled chunks, health, polling→WebSocket upgrade, two-player room configuration/countdown and reconnect pass |

Full races were completed during staged verification. Final rendering cleanup
was followed by additional driving, responsive-input, preset and production
checks. Screenshots and machine reports are in `.artifacts/visual-overhaul/` and
`.artifacts/`; full-race results screenshots are retained for all three tracks.

The final 844×390 desktop Chrome **SwiftShader software-renderer** sample measured
5.4 FPS over 3.166 seconds at DPR 0.65 (548×253 drawing buffer). This measures that
test environment, not a hardware GPU or phone. Adaptive resolution reached its
configured floor. No fixed smartphone frame-rate claim is made.

## Remaining limits

No physical Android/iPhone, Safari, real notched display, public HTTPS/WSS,
cross-network race, or hardware-GPU benchmark was available. A complete browser
tournament was not run; tournament logic and real Rapier races are covered by
the automated suite. Audio contexts were running; human speaker audibility was
not assessed.

The original procedural road/terrain shape and existing GLB fidelity still set
the visual ceiling. This is a browser visual upgrade, not AAA photorealism.
No new shortcuts, perfect-nitro scoring, physics rewards, original Forza content,
GPL code or reference music were introduced. Those gameplay additions would
require separate shared-progress and server-validation work.
