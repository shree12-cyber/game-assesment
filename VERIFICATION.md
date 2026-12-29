# Production preparation verification

Verified locally on 2026-12-29 using Windows, Node.js v24.18.0 and installed desktop Chrome. These results describe local production builds, not a deployed public website.

| Check | Actual result |
| --- | --- |
| Existing framework | React / Next.js 16.5.3, not Vite. Preserved the existing game. |
| Production build | `npm run build` passed, including frontend TypeScript checking. Output is `game-assesment/.next/`. |
| Clean dependency install | Passed `npm ci` in an isolated `.artifacts/clean-install` copy of publishable source. Existing ESLint peer/deprecation warnings were emitted. |
| Clean build and startup | Isolated copy built successfully and started on `PORT=3108`; production HTTP, assets and sockets passed checks against that service. |
| Start command | `npm start` → `node server/production.mjs`. Docker invokes Node directly for SIGTERM delivery. |
| Bind/port | One HTTP listener bound to `0.0.0.0`; default 3000 and custom assigned port 3108 both exercised. |
| Health | `GET /health` returned HTTP 200 and `ok: true` on local production services. |
| Frontend and refresh | `/` and `/?room=ABC123` returned HTML; compiled JS/CSS loaded. Screens are client state at `/`, not separate route paths. |
| Assets | All 33 public files served successfully and matched their local SHA-256 digests, including all 12 GLBs: eight cars and four map/environment models. |
| Production Socket.IO | Same-origin polling upgraded to WebSocket; two clients created/joined a room, configured a track, became ready, started countdown and reconnected successfully. |
| HTTPS proxy handling | Automated test simulated forwarded HTTPS and verified same-origin acceptance, unrelated-origin rejection and CORS headers. This is not a real public TLS/WSS test. |
| Test suite | `npm test`: 36 passed, 0 failed. Includes all cars completing all three tracks in Rapier simulations, six-car fields, tournaments, ordered checkpoints, actual Socket.IO room isolation/reconnect and validated finishes. |
| Solo browser race | Real desktop Chrome against the production server: Horizon City / GT Race Car, five AI cars, keyboard acceleration, nitro activation, complete assisted lap, results and Race Again restart passed. No captured runtime/WebGL errors. |
| Audio | Chrome reported a running Web Audio context after user input. Audible output and physical device audio were not verified. |
| Landscape touch emulation | Chrome viewport 844×390: accelerator on screen, no horizontal overflow, touch acceleration reached 43 km/h in solo and 41 km/h for the multiplayer guest. This is desktop emulation. |
| Two independent browsers | Two separate Chrome processes/profiles created/joined a room, saw the host's Coastal Escape selection, readied and started, rendered a remote car each, drove with keyboard/touch, exercised host nitro, and resumed the guest race after reloading its invite URL with the same session. |
| Multiplayer finish coverage | Local Socket.IO integration tests drove valid sampled route poses through checkpoints/lap completion and server finishing; the two-browser smoke stops after driving/reconnect. A full two-browser race to matching final classifications remains pending. |
| Shutdown | A local invocation emitted SIGTERM to the registered handler after startup and exited with status 0. Actual Railway container termination has not been exercised. |
| Docker | Dockerfile prepared; local Docker daemon was unavailable, so no container image build/run was performed. |
| Git packaging | Replaced the frontend gitlink with actual tracked source/assets. Preserved its old local Git metadata in ignored `.artifacts/frontend-repository.git`. Removed generated builds/browser profiles from the index, preserving local files. |
| Credential scan | Pattern scan of current tracked text and all three reachable root-repository commits found no matches. No tracked environment/key files appeared in the filename check. This does not audit binary browser databases or detect every possible secret. |
| Git whitespace | `git diff --cached --check` passed. |
| GitHub | Existing configured remote: `https://github.com/shree12-cyber/office-grand-prix.git`. Connected account `shubhdoze` could not access it (API 404); Git also reported repository not found. No repository created, commit pushed or remote replaced. |
| Railway | Connection not available during preparation. No project/service created and no deployment performed. |
| Public URL | None created or verified. |

## Remaining verification

- Connect Railway and provide working access to the intended GitHub repository, or follow [DEPLOYMENT.md](DEPLOYMENT.md). Deployment changes are staged for review; no local deployment commit has been created.
- Run the provided HTTP/socket and browser commands against the actual generated HTTPS URL. Confirm real HTTPS/WSS, no mixed content and no asset errors.
- Complete a full two-browser public multiplayer race and compare final classifications; test reconnect on the public service and on genuinely separate networks.
- Test physical Android Chrome, physical iPhone Safari and desktop Edge. Check touch steering/throttle/nitro together, landscape/safe areas, audio audibility and background recovery, reconnect and hardware performance.
- Supply missing asset attribution/license records. Existing model license status has not been independently verified.
- Historical commits still contain generated builds and local browser profiles. Their binary data has not been fully audited; removing them from the current index does not erase history. No history rewrite or force push was performed.

Local browser reports and screenshots are in ignored `.artifacts/`, including `race-smoke-horizon-city-street.json`, `horizon-city-results.png`, `horizon-city-mobile.png`, and `multiplayer-browser-smoke.json`. CI configuration is prepared but has not run on GitHub.
