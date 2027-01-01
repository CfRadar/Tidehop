# Phase 1 Roadmap — Middle Island Milestones

> Goal: Deliver a **rock-solid, silky-smooth, cozy 3D Middle Island** with full login/DB, multiplayer movement, 1st/3rd person camera, customization, pets, tables, chat, and 3D drawing boards — cleanly architected so Phase 2 Side Islands plug right in.

---

## Milestone 1: Project Skeleton & Auth + Turso Database
- [x] Initialize NovaCPP C++17 project & verify local build/dev hot-reload.
- [x] Configure `.env` (`TURSO_DATABASE_URL` + `TURSO_AUTH_TOKEN`, added to `.gitignore`) and build a lightweight C++17 Turso Hrana HTTP client (`POST /v2/pipeline` with parameterized queries).
- [x] Auto-run initial schema migrations on Turso (`users`, `sessions`, `avatars`, `pets`, `boards`).
- [x] Build Register / Login / Logout endpoints with salted password hashing and `HttpOnly` session tokens.
- [x] Build cozy Login/Register overlay UI in NovaCPP.
- **Done when:** A user can register, log out, log back in, and refresh the page while staying authenticated against Turso.

## Milestone 2: Cozy 3D Middle Island (Blender → `.glb`) & Dual Camera
- [x] Model the *PEAK*-style low-poly Middle Island in **Blender** (terrain, central plaza, campfire circle, picnic terrace, 3D drawing board frames, wardrobe nook, trees, lanterns, 4 perimeter docks/bridges, plus `GROUND_*`, `COL_*`, `SEAT_*`, `BOARD_*`, `SPAWN_*` markers) and export `middle_island.glb`.
- [x] Set up Three.js scene inside the NovaCPP app with warm golden-hour lighting, sky dome, soft shadows, fog, animated stylized ocean, and `GLTFLoader` loading `middle_island.glb`.
- [x] Build the local *PEAK*-style 3D character controller (WASD, Shift jog, Space jump, gentle squash-and-stretch, raycast ground height + `COL_*` collision).
- [x] Implement smooth **3rd-Person Orbit ↔ 1st-Person (`V` key)** camera toggle.
- **Done when:** You can walk, jump, and explore the Blender-authored cozy Middle Island smoothly at 60+ FPS in both 1st and 3rd person.

## Milestone 3: Real-Time Multiplayer Presence
- [ ] Implement `IslandRoom` in C++17 (`middle_island`) with thread-safe player registry & 20 Hz SSE state broadcast.
- [ ] Add `POST /api/move` (throttled) and join/leave lifecycle + heartbeat timeout cleanup.
- [ ] Implement remote player spawning, smooth 100ms interpolation (`lerp`/`slerp`), nametags, and walk/jump animation sync.
- **Done when:** Opening 2–3 browser tabs shows multiple players running, jumping, and interacting smoothly with zero stutter.

## Milestone 4: Character Customization & Pets (Blender Assets)
- [ ] Model modular *PEAK*-style avatar base, hats (mushroom cap, beanie, scout hat, frog hood, etc.), backpacks, and low-poly pets (cat, dog, fox, duck, frog, slime) in **Blender** and export as `.glb`.
- [ ] Wire live color/material swapping and socket attachment (hats/backpacks) in Three.js.
- [ ] Build cozy Wardrobe UI panel (accessible via HUD button or pressing `E` at `INTERACT_wardrobe`) with live 3D preview and database save.
- [ ] Implement smooth local pet follow physics, idle sit, and `[E]` pet interaction + heart particles.
- [ ] Broadcast outfit & pet changes live to all players on the island.
- **Done when:** Customizing your avatar or pet updates live for everyone and persists across logins.

## Milestone 5: `[E]` Interactions — Tables, Chat & Emotes
- [ ] Build proximity `[E]` interaction detector & floating world-space prompt (`[E] Sit`, `[E] Draw`, `[E] Pet`, `[E] Wardrobe`).
- [ ] Implement **Tables & Campfire Seating:** server-tracked seat occupancy, smooth snap-to-seat pose, warm mug prop, stand up via `E` or `Space`.
- [ ] Implement **Chat System:** Island (Global) + Table (Local) channels, floating 3D speech bubbles above characters, expressive mouth animation on talk.
- [ ] Add quick Emotes (`1`–`5`) with animations & particles.
- **Done when:** Players can sit together at tables, use table or island chat with floating speech bubbles, and trigger emotes.

## Milestone 6: Live 3D Drawing Boards
- [ ] Place 1–2 wooden 3D bulletin/drawing boards on the island backed by `THREE.CanvasTexture`.
- [ ] Build the `[E]` Drawing Overlay (cozy color swatches, brush size, eraser, clear/undo).
- [ ] Sync strokes live via NovaCPP server and persist stroke history in Turso (`boards` table).
- **Done when:** Multiple players can draw together on a board, passersby see the strokes update live in 3D, and drawings survive a server restart.

## Milestone 7: Cozy Polish & Performance Pass
- [ ] Add cozy ambient soundscape toggle (gentle ocean waves, campfire crackle, soft footsteps, UI chimes).
- [ ] Add day/golden-hour/sunset lighting toggle or gentle slow sky cycle.
- [ ] Stress-test with 15–20 simulated clients to verify smooth frame pacing and low server CPU/memory.

---

## Phase 2 Preview: Side Islands (Future)
Once Phase 1 is complete, expanding to Side Islands is clean because `IslandRoom` is already modular:
- Walk across a bridge/dock → press `E` at the boat/signpost → transfer to a Side Island room (e.g., **Mini-Game Island**, **Event Stage Island**, **Lobby Island**).
- Add WebSocket transport if any Side Island mini-game needs twitch/high-frequency physics sync.
