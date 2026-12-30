# Final map polish ? 30 December 2026

Scope: map visuals and a 12% closer chase camera. Existing uncommitted work was preserved in ../../.artifacts/final-map-polish/before-project.zip before editing.

## Implemented

- Removed coplanar glass-core/masonry-podium surfaces. Tower cores now begin at the top of a grounded 12 m podium, preserving overall tower height and original fixed building colliders.
- Ground-floor door modules replace a window bay instead of covering another panel. Cladding has a controlled clearance; buried panels inside neighbouring fixed building masses are omitted.
- Floor bands follow each rounded building profile; facade ribs follow the same perimeter. Reduced excessive frame metallicity and tower reflections.
- Architectural glass uses opaque tinted surfaces rather than instance-sorted transparency. Fir twig foliage uses alpha-tested coverage instead of blended instances. Shared imported materials remain untouched; owned material clones are disposed.
- Instance buffers initialize immediately and no longer receive a zero count on each React update. Tower bodies use static instanced batches, retaining off-camera shadow casters.
- Following sunlight snaps to shadow texels to reduce moving shadow shimmer; daytime sunlight is slightly restrained.
- Finer asphalt UV repetition, reduced normal intensity and shine, scalable anisotropic filtering. Shoulder normals are restrained; highway supports use the existing photographic concrete maps.
- Terrain has broad deterministic world-space colour variation without changing any position or collision index. Ocean shading is dielectric with gentler crossed waves.
- Coastal and mountain backgrounds have richer vegetation/stone tones, finer ridge detail, altitude-driven summit highlights and explicit distance colour blending. Global fog was not increased to hide defects.
- Chase distance, height and look target offsets are scaled by .88 together, retaining the viewing angle, interpolation and speed/nitro behaviour.

## Verification actually performed

- Production build and TypeScript checks passed.
- All 45 existing automated tests passed, including all-car/all-map Rapier race completion, six-car fields, tournament advancement, terrain contact, road clearance and Socket.IO lifecycle checks.
- Edited rendering files pass ESLint. Full-project lint remains blocked by existing errors in frozen car-rendering/decoder-related code; those files were not changed in this pass.
- Production smoke passed: 98 local assets checked byte-for-byte, 34 models, two clients, WebSocket upgrade, room configuration, countdown and reconnection.
- Two independent Chrome clients raced Horizon City: host driving/nitro, guest touch driving/nitro, remote vehicles and reload reconnection passed.
- All three solo maps started and drove with five AI opponents. Captured 1920 ? 1080 desktop and 844 ? 390 mobile-emulated views before and after; no browser runtime errors or horizontal overflow in the map smoke.
- Camera framing was inspected in rendered desktop and landscape captures. Ground-contact and road/collision alignment are covered by existing geometry tests; no track, terrain-position, collider or placement definitions changed.

## Evidence and limits

Open ../../.artifacts/final-map-polish/comparison.html for paired screenshots. Browser measurements are in ../../.artifacts/final-map-polish/after/review-report.json. They are short desktop-GPU samples at a mobile-emulated viewport, not smartphone performance claims. No real mobile device was used.

This is a bounded polish pass, not an environment replacement or AAA-fidelity claim. The original fixed city layout contains 13 intersecting footprint pairs; their positions/colliders remain unchanged, while redundant interior cladding is suppressed. Captures cover race starts and short drives, not a manual inspection of every building from every angle or a full browser-driven lap on each map. Race-completion coverage comes from the automated Rapier suite. Existing broad roads and landscape topology remain intact.
