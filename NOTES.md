# rebuilt.frsim.com bot: findings, tools and plan

Written during an unattended overnight session (2026-11-25). Numbers marked "measured" were measured here; the rest is read from the game manual, the site's own public scripts, or stated by the user.

## The game as the bot meets it
- **Engine:** three.js (WebGL2) in a Next.js page; physics is Rapier (WebAssembly) at a **fixed timestep**, run locally in single player. Not Unity.
- **Match:** 166 s: Auto 20 s, 3 s gap, Transition 10 s, four 25 s Shifts, End game 30 s, 3 s settle (matches the manual). The alliance that scores more fuel in Auto gets its hub set **inactive first** (Shifts 1 and 3); fuel into an inactive hub scores 0, and fuel keeps counting for 3 s after a hub deactivates.
- **Scoring:** 1 point per fuel in an active hub; tower L1 15 (auto) / 10, L2 20, L3 30. 504 fuel on the field; 8 preloaded. Fuel scored comes back out of the hub into the neutral zone (recycling).
- **User-supplied rules of the sim:** fuel must be collected (Shift = intake) and **brought into your own zone before shooting**: shots from outside your zone are sent back and score nothing (the summary shows "Fed: N FUEL sent back from outside your zone"). **Space auto-aims with a delay**, so shooting means holding Space inside your zone and waiting.
- **The in-game human player adds points of its own**: an idle robot's alliance still scored 6 to 15. The post-match summary has a separate **"Your score"** panel (You / Auto / Teleop / Fed / Tower / Accuracy / Fouls), which is the correct reward for the bot. The summary also shows the leaderboard benchmark ("Best on this robot is +1302").
- **Record run (the user's replay, 2910 "CLHNB666", 1250):** all fuel, no tower; scored only while its hub was active, in bursts of 40-50 fuel (peaks of 33 fuel/s), about 5-6 s per cycle; it stocked fuel during the inactive shifts and dumped it when the hub turned active. The replay file (RBRP v2) is a JSON header (rules, 1,250 score events, hub timeline) plus about 9.5 MB of binary frames; it does **not** contain key presses. The site's viewer plays it (leaderboard -> WATCH), with 0.5x..8x speed and camera modes; its "Video" button starts a 1080p export (do not press it unattended).

## Speed (measured)
- Game time can run faster than real time by scaling `performance.now`, `Date.now`, `setTimeout` and `setInterval` **in both the page and the game's web worker** (`tools/clock-hook.js`; the worker is paused at start through DevTools auto-attach so the hook goes in before its first line). Hooking only the page does nothing.
- In a small window (480x320) game time tracks the factor: 2.00, 2.99, 3.99, 5.99 (k=2,3,4,6); 7.1, 10.0, 11.8, 16.1 (k=8,10,12,16). In a large window (900x700) it saturates near 1.9x: **rendering is the limit**, so keep the window small.
- Do not run Chrome headed without the anti-throttling flags: a locked or covered screen otherwise pauses rendering and the countdown never ends (`tools/rebuilt-session.js` sets them).

## Parallel instances (measured, k=8 unless noted)
| instances | per-instance speed | total game s per real s | full matches per hour |
|---|---|---|---|
| 1 | 7.3x | 7.3 | 158 |
| 6 | 6.8x | 40.6 | 881 |
| 8 | 6.5x | 52.2 | 1,132 |
| 12 | 6.1x | 73.9 | 1,602 |
| 6 at k=16 | 12.7x | 76.0 | 1,647 |

Real time is about 21 matches an hour for one instance, so the fleet is roughly 80 times faster than playing live.

## Controls (tested)
- Keys W A S D move, Shift intake, Space shoot; J / K / L turn (which turns which way is for the search to learn; the setup screen hint says "J or L"). Synthetic key events dispatched on the canvas are accepted. Menus take arrow keys + Enter (Down x4 + Enter from the top opens the Leaderboard; Down x5 would be Replays).
- A fake standard gamepad (`navigator.getGamepads` override) is accepted too: left stick drives, right stick turns. Analog steering is available if a closed-loop policy wants it.

## Tools (all in `tools/`)
- `rebuilt-session.js`: Chrome over DevTools (no packages); state-aware `toMatch()` that reaches a running match from any screen (menu / setup / match / results), verifies each step, falls back to a real mouse click, then a reload; `hud()`, `summary()`, key and menu helpers, screenshots.
- `clock-hook.js`, `agent-page.js`: the speed hook, and the in-page agent that holds keys on a schedule on the game's own clock (`arm()` takes the first "Auto" frame as game time zero).
- `fleet.js`: N parallel sessions, one program per episode, relaunch on crash, retry once; reward from the summary.
- `cem-search.js`: cross-entropy search over timed key programs shaped as shoot-preload then repeated (turn, drive + intake, turn, return to the zone, hold Space) cycles.
- Probes: `probe-speed.js`, `probe-parallel.js`, `idle-baseline.js`, `test-goto-match.js`, `test-determinism.js`, `keytest.js`, `test-pad.js`, `results-screen.js`, `watch-leaderboard.js`, `viewer-explore.js`.

## Plan
1. **v0 (built): open-loop program search.** Deterministic world + game-clock scheduler means a key program is repeatable. CEM on the fleet at k=4 (small render granularity, about 560 episodes an hour on 8 instances). Reward = "You".
2. **v1: closed loop from the canvas.** Frame read-back in the page (force `preserveDrawingBuffer`, draw to a small 2D canvas), colour segmentation of fuel (yellow), the hub, AprilTags for position; policy outputs analog stick values; the in-page agent acts every frame. The blind student is distilled from a privileged teacher (training-time hooks may read exact state; the deployed model sees pixels only). Decisions need about 8 Hz of game time, which is why training speed above k=8 needs a frame-synchronous policy.
3. **v2: the schedule.** Add hub-activity awareness (stock fuel in the inactive shifts, burst when active; end-game tower climb).

## Cautions
- Training results do not go to the leaderboard (the user is not submitting scores).
- The "Video" export button starts a long local render; the "Sign in" and "Shop" buttons are never used.

## Training-only state hook (found 2026-11-25)
The game worker (frs-phys, Rust WASM) posts every physics frame: `{meta, events, rp, buf}`. Hook `self.postMessage` in the worker (opts.hook, see tools/probe-state2.js).
- `meta.robots[0]`: pos [x,y,z] (field-centred metres, start (-3.83,0,-3.56)), quat, vel, state, gate{open,hood,flywheel,range,heading,speed,tag}, drumRpm, hopperFuel, hopperCapacity (47 for 2910 v2).
- `meta.hubs.{blue,red}`: active, light, laneCounts[4]; `meta.score`, `meta.phase`, `meta.clock`, `meta.drivers[0]{fuel,fed}`.
- `buf` (ArrayBuffer ~40.7 kB): starts with 504 fuel xyz float32 triples (field-centred); rest of the layout not decoded yet.
- Hub schedule (replay events): Auto on; Gap 20-23 both off; Transition 23-33 both on; blue (player, always Auto winner) off 33-58, on 58-83, off 83-108, on 108-163 (55 s). Hub 10 fuel/s sustained in the 1250 replay; 1250 pts from 504 fuel.
- Start map: x strip fixed ~3.4-3.6 m, y free, heading via J/L (setStartPose). Default marker heading = -90 in SVG angle.
- Demos (results/demos/demo1, keyboard; the 1250 replay input device unknown): J/L turn (K unused), Shift intake ~60% of match, Space bursts ~2-3 s, 21-29 bursts, pre-fire 2-3 s before a switch. `fed` is not a penalty (passing).

## Controls and teacher v0 (2026-11-25)
- Drive is FIELD-relative at ~5.1 m/s: W=+x (away from the blue wall), S=-x, D=+z, A=-z (A/D need room, the default start is 0.47 m from the z wall). Heading does not change the drive direction. J turns heading up, L down (~40-90 deg/s with ramp), K does nothing. Shift picks up fuel while driving (also sideways).
- Blue hub box ~ x -4.85..-3.65, z -0.6..0.6 (+robot size: treated as x -5.2..-3.3, z -1.2..1.2); zone boundary ~x -4.27 (default start x=-3.83 is outside).
- tools/teacher.js: state-driven controller (collect / return / shoot, hub-schedule aware, hub avoidance, stuck detection). First scores: 1 (stuck on hub), 28, 155 (accuracy 48%). Fuel inside the hopper shows up in the fuel array at the robot position: exclude fuel within 0.7 m of the robot.
- tools/tune-teacher.js: CEM over the teacher's 9 parameters on headless instances (results/t1). Human demos for comparison: 678-779 (results/demos/demo1, demo2 with state).
- Hook order matters: state hook must run before the agent script in the worker (agent throws there).

## Next steps (written while the user was away)
- t1 (default start, 30 gens) is tuning teacher params; then run `node tools/tune-teacher.js --tag t2 --randpose --init results/t1/best.json` (random start y + heading each episode; setStartPose works through a temporary 1100x760 viewport, tools/teacher.js pose option). Custom poses start inside the zone (x=-4.77), the default start (x=-3.83) is outside it.
- Student (canvas only): no torch/cv2 installed (numpy only, RTX 4060 present). Installing needs a download -> not done without the user's OK. Plan without it: classical perception (yellow fuel segmentation, AprilTag-based pose) feeding the same teacher controller, i.e. student = teacher controller + estimated state; distillation into a net later if torch is approved.
- Open: robot pose from AprilTags needs a tag decoder (no cv2); alternative is dead-reckoning from key inputs plus tag corrections.

## Custom robot mod (10989 NIX) in the real game (2026-11-26)
Everything runs only in browsers launched by this project's tools (the local file cache serves patched chunks); nothing is uploaded, the live site and other browsers are untouched.
- Model: `tools/robot-build.js` turns `mods/raw/assembly/Rebuild.glb` into `mods/preview/robot.{json,bin}` (groups: body, arm, hood, rollers, swerve{k}_steer/_wheel, hopper slide, bumper_fabric/_marks...). Preview page: `mods/preview/index.html` (`node tools/preview-server.js`).
- Game patch: `node tools/mod-build.js` reads the live chunks in `site-js-live/` (finds each chunk by an anchor text, so chunk renames do not matter), applies the patches and writes `mods/patched/`. Patches: roster entry for 10989 built from 2910's spec + `mods/robot-overrides.json`; spec panel shoot-on-move; renderer (`mods/nix-render.js`) that hides 2910's meshes and animates the CAD model from the game's joints; per-team shooting limit for 10989. `tools/asset-cache.js` serves `mods/patched/*` and `/__nix/robot.{json,bin}`.
- Port to a new game build: `node tools/fetch-live.js` (downloads the live chunks), set `cache/build.json` to the live `/version` value, `node -e "require('./tools/asset-cache').purgeMutable()"`, `node tools/mod-build.js`, then `node tools/test-custom.js`. The patcher fails loudly if an anchor text changed.
- Numbers come from BLAST's `viratScaffold` branch (`mods/phoenix-facts.md`, clone in `mods/phoenix-src/`): drive limits, shoot slowdown 0.3, arm/hood Motion Magic, roller speed.
- Tests: `test-custom.js` (picker, panel, speed), `test-shootlimit.js`, `test-swerve.js` (status readout `globalThis.__nixStatus`), `test-accel.js`. Visible window: `FRC_VISIBLE=1 node tools/frsim-preview.js`.
