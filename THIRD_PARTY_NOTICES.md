# Third-party material and engineering references

## Existing game assets

The eight car GLBs and four inactive environment/map GLBs were present before
this work. Their source files are preserved; runtime material response is adjusted.
Seven retain their original appearance and the GT uses the licensed presentation mesh below. Original author,
source and redistribution-license records are incomplete; see README.md and
`game-assesment/public/maps/club-circuit/README.md`. This visual update does not
grant new rights to those pre-existing files.

## VOLT 4WD

Engineering reference: https://github.com/Xzhisan/volt-4wd

Reviewed commit: `06ed00e5bfa8ead44decd6af30507049df9f03a1`.
The route framing, deterministic clearance, scenery reuse, detail budgeting and
bounded-effect concepts informed original Three.js implementations here. No
VOLT models, texture atlases, recordings, music compositions or engine files are
copied into this application. Its separately licensed recorded music is excluded.
Source was inspected in a temporary checkout outside the application.

For attribution and any applicable conceptual adaptations, the reference license
notice is retained below:

MIT License

Copyright (c) 2026 王 Sir · Sean

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

## Forza and TrackMania references

Forza Horizon 5 official screenshots and public Forza Horizon 1 ReImagined
documentation are visual/design references only. No proprietary game assets,
logos, exact interface artwork, game data or GPL implementation code are bundled.

TrackMania AI's public documentation was consulted for navigation-observation
concepts. No implementation code, trained models or extracted maps are bundled.

Original generated road detail textures, foliage geometry, scenery modules,
landscape meshes and interface changes in this update are created for this game.
The `public/previews/*-race.jpg` images are captures from this game's own renderer,
generated with `test:solo:browser -- --map=<track-id> --capture-preview`; they are
not screenshots taken from any reference game.
No new music has been generated or imported.

## Poly Haven environment assets (visual replacement)

The local files in `game-assesment/public/assets/environment/` are adapted from
Poly Haven assets released under **CC0 1.0 Universal**:
https://polyhaven.com/license and https://creativecommons.org/publicdomain/zero/1.0/.
They may be redistributed and modified. They are served locally, with no runtime CDN dependency.

| Asset | Creator(s) | Source |
| --- | --- | --- |
| Modular urban apartments facade | James Ray Cock | https://polyhaven.com/a/modular_urban_apartments_facade |
| Modular factory facade | James Ray Cock | https://polyhaven.com/a/modular_factory_facade |
| Island tree 01 | Rob Tuytel, Rico Cilliers | https://polyhaven.com/a/island_tree_01 |
| Fir sapling medium | Rob Tuytel, Rico Cilliers | https://polyhaven.com/a/fir_sapling_medium |
| Moss rock set 01 | Kless Gyzen | https://polyhaven.com/a/rock_moss_set_01 |
| Street lamp 01 | Josh Dean | https://polyhaven.com/a/street_lamp_01 |
| Asphalt 02, concrete floor 02, brick wall 001 | See author metadata in SOURCES.json | https://polyhaven.com |
| Modern buildings HDRI | Greg Zaal | https://polyhaven.com/a/modern_buildings |
| Kloppenheim 06 pure sky | Greg Zaal, Jarod Guest | https://polyhaven.com/a/kloppenheim_06_puresky |
| Rocky terrain 02, forest ground 04, coast sand 01 | See SOURCES.json | https://polyhaven.com |

Exact source files and author metadata are retained in `SOURCES.json` alongside
the assets. Models are selected, simplified, texture-resized and converted to
GLB by `scripts/prepare-environment-assets.mjs`; the island tree's mobile canopy
uses original crossed clusters with a cutout version of its CC0 photographic
leaf atlas (`scripts/prepare-city-tree.mjs`). Photographic surface maps are
1K and model textures are 512px WebP. Architecture, placements and interface
layouts written for this project are original. These assets contain no Forza
content or reference-project music.

## GT concept presentation mesh

The street/GT vehicle now renders an optimized version of **Car Concept** by
Eric Chadwick / Darmstadt Graphics Group GmbH (2024), derived from Unity Fan's
CC0 concept car. It is licensed **CC-BY-4.0**:
https://creativecommons.org/licenses/by/4.0/.
Source: https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/CarConcept.

The source's excluded Khronos/3D Commerce logos are removed: license-plate and
steering-emblem geometry, logo texture references, and branded tyre texture.
Geometry is joined and simplified, textures are resized, material variants are
removed, and glass uses alpha blending for browser performance. The source's
Carmine paint is retained; there is no paint selector. Required source metadata,
license links and attribution are bundled in `public/assets/cars/concept/`.
The original GT GLB and all seven other original vehicle files remain intact.
Vehicle IDs, driving configurations, selection and engine profiles are unchanged.
