# APEX Motorfest — asset and world replacement

This revision replaces rendering paths and menu layouts in the existing game.
It is a browser-scale visual rebuild, not a claim of Forza/AAA fidelity.

## Protection and source audit

The starting production build passed. Existing modified and untracked source was
preserved in `.artifacts/visual-replacement/before-source.zip` and `before.patch`;
the earlier full original snapshot remains `.artifacts/visual-overhaul/before.zip`.
Git metadata was not writable, so no branch, stash or commit was attempted.
Eleven protected route/collision/physics/network/race files were compared against
the pre-edit archive and are unchanged; see `protected-systems-comparison.json`.
No backend source, protocol, checkpoint, AI, tournament or nitro rule was edited
in this revision. Earlier authorized input and camera work remains present.

| Starting renderer path | Finding | Replacement |
| --- | --- | --- |
| `BuiltInTrack.CityEnvironment`, `towerGeometry` | Six merged box/cylinder towers, generated emissive window grid | `MetropolitanCity`: shaped stepped extrusions, facade ribs/floors, scanned architectural windows/doors/cornices, podiums and paved blocks |
| `Landmarks` | Untextured 2600 m ground plane | Scanned paving; the plane's support height is retained, with building plazas and avenue planting around it |
| `BuiltInTrack` road materials | Generated color and detail textures | Local photographic asphalt color/normal/roughness maps with metre-based UV repetition |
| `barrierGeometry` display | Infinitely thin flat strips | `RoadBarriers`: swept concrete Jersey and steel W-beam cross sections; original collision mesh retained |
| `EnvironmentInstances` | Cone pines and low-poly rocks | Instanced scanned fir and rock GLBs; denser terrain-aligned groves and rock cuts |
| `DistantLandscape` | Separate repetitive pointed peaks | Continuous ridgelines with connected, smooth-normal terrain meshes |
| `Showroom` | Floor, disc and light strips | Original structural pavilion, walls, beams, ceiling, facade windows, planting and display platform |
| GT original GLB | One combined, baked material; limited glass/body definition | Licensed concept presentation mesh with separate paint, glass, tyres, wheels, interior and lamps |
| Main menu / garage / pause | Landing-page headline/cards, cramped stats, generic dialog | Game navigation stack, labeled stat bars, actual car-image selector, side-aligned pause navigation and in-race settings |

The existing `cityLayout` anchors, building colliders, road positions, physical
terrain, lane boundaries, spawn grid, AI path, minimap route and all 40 gates
remain authoritative. New scenery is deterministic. Lower quality removes a
subset of shared planting anchors instead of moving the world.

## Materials, assets and resource budget

All new runtime assets are local files. Poly Haven architectural modules,
scanned rocks/trees, six surface sets, reflection HDRI and daylight sky are CC0.
Exact author/source/license records are in `public/assets/environment/SOURCES.json`.
The architecture kits are trimmed to the actual modules used; trees and rocks
are simplified, model textures are 512px WebP, and surface maps are 1K.
The scanned broadleaf canopy uses crossed clusters and a cutout photographic
leaf atlas to retain foliage density at a small triangle budget.

The GT presentation mesh is approximately 72k triangles / 3.6 MB. Its source
Carmine paint is retained. Excluded logo geometry and textures are removed;
source attribution is shipped beside the GLB. Glass uses alpha blending rather
than expensive screen-space transmission. The original GT file and all seven
other factory-colored cars remain. IDs, selection, physics and engine profiles
are unchanged. See the root `THIRD_PARTY_NOTICES.md` for full attribution.

Imported models use precise transformed vertex bounds. This fixes an observed
floating-car issue caused by conservative bounds around rotated wheel meshes.
An instanced palm-capacity mismatch discovered during screenshots was also fixed.

Shared GLTF/image caches, instancing, per-instance distance/frustum culling,
quality-dependent density, adaptive DPR and lower shadow budgets bound rendering
cost. Medium/low showroom contact shadows render once rather than every frame.
The camera angle and existing boost/drift behavior are preserved.

## Reference comparison

VOLT's route frames, coherent placement and reused scenery batches are compatible
with the existing Three.js/Rapier engine; its engine and physics were not copied.
Forza references informed composition, material hierarchy and restrained overlays.
GPL implementation code, proprietary assets and reference music were excluded.
The actual file-by-file study and reference commit are recorded in
`VISUAL_REFERENCE_STUDY.md`.

## Reproduction

Developer asset preparation, with network access for CC0 downloads:

1. `node scripts/fetch-environment-assets.mjs`
2. `node scripts/prepare-environment-assets.mjs`
3. `node scripts/prepare-city-tree.mjs`
4. `node scripts/prepare-concept-car.mjs` after obtaining the attributed source GLB
5. `npm run build`, then `npm start`
6. `node scripts/capture-visual-replacement.mjs`

The capture script creates actual screenshots and eight vehicle thumbnails. It
does not substitute mock images for game rendering. Screenshots and machine
reports are under `.artifacts/visual-replacement/`; they are intentionally ignored
by Git. Car thumbnails are bundled in `public/previews/cars/`.

## Validation and practical limits

The final verification record below distinguishes browser tests from physics
tests and emulated touch from physical phone tests. Earlier intermediate visual
runs that exposed the car-bounds, foliage-capacity and material issues are not
counted as final passes.

This is visibly different geometry and presentation, but it remains a procedural
browser racer. Existing fixed city footprints constrain composition, some broad
areas remain sparse, and seven legacy car GLBs retain their source mesh quality.
Fully authored AAA city districts, clean separate materials for all legacy cars,
and physical-device/GPU profiling would be needed for the requested upper-end
fidelity. No real phone or public HTTPS deployment is claimed. A desktop NVIDIA RTX 5070 Laptop GPU sample measured 162.3 FPS over 3 seconds at 844 ? 390, DPR 1; this is not a phone benchmark. SwiftShader software results are recorded separately.


### Verified stage baseline before the five-vehicle expansion

- TypeScript, ESLint (zero warnings) and production build passed.
- 45 automated tests passed, including all eight physics configurations on every track, six-car fields, ordered checkpoints and tournament heats.
- Final-build browser races completed Horizon City, Coastal Escape and Mountain Rush with real results and restart; hardware renderer recorded in each JSON report under `.artifacts/visual-replacement/full-races/`.
- Two independent browser clients passed Horizon City room/join/ready/countdown, remote cars, keyboard and touch nitro, movement and reconnect.
- All five required viewport layouts and eight car selections passed; touch boost, energy drain, cancellation, multi-touch, focus loss, pause, drift and in-race settings passed.
- Production served all 75 public files (19 GLBs), with matching bytes and successful WebSocket upgrade/reconnect.
- Main menu, garage, three tracks, mobile HUD and pause were captured and inspected. Comparison: `.artifacts/visual-replacement/review.html`.
- On the next user request, the complete working state was archived as `.artifacts/five-vehicle-upgrade/before-project.zip` before further asset work.
