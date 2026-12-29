# Built-in procedural tracks

The active race catalog has three maps:

| Track | ID | Environment | Race distance |
| --- | --- | --- | ---: |
| Horizon City | `horizon-city` | Evening metropolitan expressway | 4.20 km |
| Coastal Escape | `coastal-escape` | Sunset cliffside highway | 5.20 km |
| Mountain Rush | `mountain-rush` | Forest valley and summit hairpins | 5.60 km |

Previously downloaded map GLBs and sidecars are intentionally left untouched on disk and excluded from the active map registry. The map API returns only these three procedural definitions. Imported environments cannot silently replace a generated track.

## One track definition

`lib/content/tracks.ts` is the source of the `TrackRuntime` used by both client and server. Each closed Catmull–Rom spline is sampled at a fixed count and produces the centerline, tangent, curvature-derived banking, road length, six safe grid positions, and 40 sequential gates. `lib/content/geometry.ts` turns those samples into the visible road ribbon, edge shoulders, barriers, and (for the coastal and mountain environments) a continuous terrain strip. React Three Fiber and Rapier use these same generated meshes for rendering and colliders. AI waypoint steering, recovery, checkpoint/lap progression, minimap bounds, and Socket.IO server movement validation use the sampled runtime rather than a separately drawn route.

Generated map previews are written to `public/previews/{track-id}.svg` by:

```sh
npm run assets:previews --prefix game-assesment
```

## Debugging

In development, open `/?trackDebug=1`. The overlay shows the road and barrier wireframes, centerline, checkpoint planes, start-grid poses, and vehicle collider/contact marks. Add `&environmentDebug=1` to display scenery contacts and bounding boxes and to log rejected placements. `lib/content/scenery.ts` calculates placements from the same sampled terrain equation as the terrain mesh; it rejects steep-slope and road-clearance violations and uses deterministic indices. `tests/office-track.test.mjs` validates route continuity, road ribbon alignment, grid bounds, ordered checkpoints, reproducible scenery positions, ground contact, and the road-clearance corridor. `tests/physics-races.test.mjs` exercises every available car across every active track, full checkpoint progression, six-car fields, and tournament rounds.

No manually uploaded map or calibration file is required to race the built-in circuits. Custom imported maps remain outside this three-track gameplay flow.
