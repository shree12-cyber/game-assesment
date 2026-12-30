# Racing visual reference study

Reviewed 30 December 2026. Existing application remains Next.js / React Three
Fiber / Three.js / Rapier / Socket.IO. No engine or multiplayer migration.

## References actually inspected

VOLT 4WD was shallow-cloned outside the application into
`%TEMP%/ogp-references-20261230/volt-4wd`, at commit
`06ed00e5bfa8ead44decd6af30507049df9f03a1`. Sparse checkout contains source and
documentation; audio recordings and the playable distribution are excluded.
The review covered the requested routes, world, byways, shows, scene, GL,
cars, coachwork, race, controls, audio, and finish modules, plus LICENSE and
ASSETS.md. No reference project was executed with audio.

| Reference | Observed technique | Application here |
| --- | --- | --- |
| [VOLT routes](https://github.com/Xzhisan/volt-4wd/blob/trunk/src/routes.js) | Arc-length road frames carry tangent, banking, curvature and direction. Branches join along matching frames and measure their real travel distance. | Keep the existing authoritative spline runtime. Position signs, streetlights, supports and scene details from its samples. No independent decorative racing road or disconnected shortcut. |
| [VOLT world](https://github.com/Xzhisan/volt-4wd/blob/trunk/src/world.js) | Seeded scenery, full-corridor clearance, reusable district modules, static bounds and distance-dependent detail. | Deterministic modules, grounded placements, instancing and distance culling. Recompute instance bounds after matrix uploads. |
| [VOLT byways](https://github.com/Xzhisan/volt-4wd/blob/trunk/src/byways.js) / [shows](https://github.com/Xzhisan/volt-4wd/blob/trunk/src/shows.js) | Repeated roadside details use physical spacing; landmarks form coherent themed sequences. Shows have no collision authority. | Route-relative furniture and distinct urban/coastal/mountain dressing. Scenic animation stays separate from physics. |
| [VOLT cars](https://github.com/Xzhisan/volt-4wd/blob/trunk/src/cars.js) / [coachwork](https://github.com/Xzhisan/volt-4wd/blob/trunk/src/coachwork.js) | Lofted miniature bodies, lathed tyres, separate mechanical parts, generated livery atlases and reduced-detail models. | Retain the eight existing full-size GLBs: their silhouettes and factory surfaces fit this game's direction better than replacing them with miniature racers. Improve the illumination and preview, without repainting or deleting selections. |
| [VOLT renderer](https://github.com/Xzhisan/volt-4wd/blob/trunk/src/gl.js) / [scene](https://github.com/Xzhisan/volt-4wd/blob/trunk/src/scene.js) | Layered opaque/glass/glow passes, filtered glare, studio reflections, pooled wakes and smoke, and separate mobile detail budgets. | Use Three.js PBR, local environment reflections, soft shadows, bounded particles and quality presets. Do not transplant raw WebGL shader/renderer state into R3F. |
| [VOLT controls](https://github.com/Xzhisan/volt-4wd/blob/trunk/src/controls.js) / [race](https://github.com/Xzhisan/volt-4wd/blob/trunk/src/race.js) | A finger retains its original action; boost and drift feedback ease in and out. Fixed-step simulation and timing rewards are gameplay-specific. | Independent keyboard/finger ownership, reliable release/cancellation and smooth visual feedback. Preserve existing Rapier handling, boost rules, race timing and validation. |
| [VOLT audio](https://github.com/Xzhisan/volt-4wd/blob/trunk/src/audio.js) / [finish](https://github.com/Xzhisan/volt-4wd/blob/trunk/src/finish.js) | Vehicle state drives sound and results separate rank, lap data and replay presentation. | Keep existing vehicle-specific audio and actual finish data. No imported tunes, recordings, score bonuses or replay subsystem. |
| [Forza Horizon 1 ReImagined](https://github.com/FH1-ReImagined/ForzaHorizon1-ReImagined) | Public documentation describes native recompilation requiring the owner's game data, independent HUD/scene scaling, rendering options and measured hardware limitations. | Presentation and performance context only. No original game data, models, textures, binaries or GPL implementation code. |
| [TrackMania AI](https://github.com/AndrejGobeX/TrackMania_AI) | Public documentation describes speed, wall contact, directional wall distances, observation history and controlled inference timing. | A navigation-validation reference, not a replacement AI. Existing spline-based drivers already have direct authoritative route information. No GPL code or map extraction. |

## Safe starting point

The initial working tree was clean at `dfbc833`. The original production build
and 36 automated tests passed. The original tracked tree is saved in ignored
`.artifacts/visual-overhaul/before.zip`.

At the reference-study milestone, all visual/mobile work already in progress was
preserved in `pre-reference.patch` and `pre-reference-source.zip` in that same
directory. The latter includes new source files. The production build passed
again before reference-guided changes. Git metadata is read-only in this session,
so restoration uses archives rather than a new Git commit.

Keyboard: WASD/arrows, Space drift, Shift boost with throttle, R reset,
C camera, Escape pause. Touch retains hold controls; boost supplies throttle
through its own input source. Solo simulation remains local. Online retains
the existing room/ready/configuration/countdown/movement/results/reconnect flow.

## Boundaries

Road positions, road/shoulder/barrier/terrain collision triangles, spawn grids,
ordered checkpoints, AI rules, physics constants and Socket.IO protocol remain
authoritative and intact. Fifteen geometry comparisons against the original
source confirmed identical position and index buffers across all three tracks.

One directly related consistency bug was fixed: quality presets previously
changed the city's building placements and fixed collision bodies. The original
medium/default district (146 accepted buildings, nine rejected placements) is
now shared by every preset. A source-to-source comparison confirmed that default
layout is identical. Detail presets only change decoration visibility/density.
Vegetation keeps shared master anchors and samples the actual terrain triangles
between cross-section vertices, preventing roots from floating above the mesh.
Shortcuts are deferred: safe support would require shared checkpoint/progress and
server validation, not a visually connected mesh alone. Imported GLB maps remain
excluded from active racing. New scenery is decorative, deterministically placed
and clear of the drivable road. Reference-inspired additions are original code;
no GPL code, proprietary artwork or reference audio is bundled.
