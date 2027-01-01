# Future Implementations & Feature Backlog (Imagica)

> Living checklist of planned features, mini-games, and expansions so nothing gets forgotten as we build Imagica step by step.

---

## 1. Dynamic Tabletop Mini-Games (Grand Paradise Pavilion)

All tables in the East Paradise Pavilion are intentionally **empty** and tagged with clean Blender anchor markers (`TABLE_2p_*`, `TABLE_4p_*`, `TABLE_6p_*` + matching `SEAT_table*` markers). When players sit at a table, they can open a **Game Picker** to dynamically spawn and play a game right on that tabletop!

### 2-Player Tables (`TABLE_2p_1..3`, `SEAT_table2p_*`)
- [ ] **Chess** (3D board + animated piece moves, optional timer, spectator view)
- [ ] **Connect 4** (3D upright rack with dropping discs)
- [ ] **Checkers / Draughts**
- [ ] **Tic-Tac-Toe / Battleship** (quick casual timepass)

### 4-Player Square Tables (`TABLE_4p_1..3`, `SEAT_table4p_*`)
- [ ] **Ludo** (4-color board, 3D rolling dice, hopping tokens)
- [ ] **Carrom** (3D wooden board, striker aim & flick physics, coins & red queen)
- [ ] **4-Player Card Games** (UNO-style, Spades, Hearts, Bluff)
- [ ] **Dominoes**

### 6-Player Circular Tables (`TABLE_6p_1..2`, `SEAT_table6p_*`)
- [ ] **Party Card Games** (UNO / Poker / Teen Patti / Crazy Eights / Exploding-style)
- [ ] **Social Deduction** (Mafia / Werewolf / Spyfall around the round table)
- [ ] **Skribble (Draw & Guess Party Game):** Players take turns drawing a secret word on the shared board/table while everyone else guesses in chat for points, with round timers, word choices, and a scoreboard!
- [ ] **Word / Party Games** (Codenames-style, Trivia)

### Tabletop UX & Architecture Notes
- Server-authoritative game state per `table_id` inside NovaCPP C++17 (so disconnects/rejoins and spectators stay synced).
- Table-only chat automatically activates when seated at any table.
- Optional **Spectator Mode**: players standing near an active table can press `[E] Watch Game` to view the board up close without taking a seat.
- When all players leave a table, the tabletop clears back to empty automatically.

---

## 2. Middle Island Core Systems (Upcoming Phase 1 Milestones)

- [ ] **Multiplayer Presence (Milestone 3):** Live SSE/WebSocket sync of player positions, sitting state, water wading, and smooth remote interpolation.
- [ ] **Full Character & Pet Builder (Build at the End — Milestone 4):**
  - Custom *PEAK*-style 3D modular avatars (skin tones, expressive eyes & talking mouths, hoodies/vests/sweaters, hats like mushroom cap / beanie / frog hood / scout hat, backpacks).
  - Live Wardrobe Boutique mirror (`INTERACT_wardrobe`) with 3D preview & Turso DB persistence.
  - Companion 3D Pets (cat, dog, fox, duck, frog, slime) with smooth follow physics, idle sit, and `[E]` petting with heart particles.
- [ ] **Chat & Emotes (Milestone 5):** Floating 3D speech bubbles, Island Global Chat + Table Local Chat, quick emotes (`1`–`5`).
- [ ] **Live 3D Drawing Boards (Milestone 6):** Real-time collaborative `THREE.CanvasTexture` drawing on `BOARD_plaza_01..03`, synced across players and persisted in Turso DB.
- [ ] **Collaborative 3D Figure Coloring Studio (`SCULPTURE_colorable_01`, `INTERACT_sculpture`):**
  - Walk up to the blank white 3D Island Mascot sculpture in the North-West Artist's District and press `[E]` to open the **3D Coloring Mode**.
  - Players can click/paint individual parts (or spray-paint UV texture) on the giant 3D figure using a cozy color palette, synced live to everyone on the island and persisted in Turso DB!
  - Optional weekly/daily blank sculpture rotation (Mascot Scout, Giant Cat, Cozy Dragon, Mushroom Spirit).
- [ ] **Photo Booth (Cozy Island Snapshots):**
  - A charming wooden/curtained **Photo Booth** prop on the Middle Island (or dedicated photo spot with scenic island backdrops).
  - Players (solo or with friends + pets!) step in, pick poses/emotes/frames/filters, trigger a 3-2-1 countdown flash, and save/download a crisp screenshot strip (or pin favorite group photos onto a community photo wall!).
- [ ] **Cozy Audio & Polish (Milestone 7):** Gentle ocean waves, campfire crackle, water wading splashes, soft footsteps, optional chill lo-fi music toggle.

---

## 2.5 Cozy Economy — Coins / Points & Cosmetic Shop

- [ ] **Earn Island Coins / Points:**
  - Playing & winning tabletop games (Chess, Connect 4, Ludo, Carrom, Card Games, Skribble) — with small participation rewards too so hanging out always feels rewarding.
  - Participating in Side Island mini-games, community events, and daily island check-ins.
- [ ] **Wardrobe & Pet Shop (Spend Coins):**
  - Unlockable **outfits** (cozy sweaters, explorer coats, beachwear, festival kimonos, hoodies).
  - Unlockable **hats & accessories** (mushroom cap, frog hood, flower crown, sunglasses, sailor hat, halo).
  - Unlockable **backpacks & props** (acoustic guitar, tiny wings, camp roll, lantern staff).
  - Unlockable **rare pet variants & special emotes**.
- [ ] **Turso DB Persistence:** Add `coins` column to `users` and an `inventory` / `unlocks` table (`user_id`, `item_id`, `unlocked_at`) with server-validated purchases.

---

## 3. Side Islands & Events (Phase 2+ via the 4 Harbor Docks)

Connected from the 4 perimeter Harbor Docks (`DOCK_north_future`, `DOCK_east_future`, `DOCK_south_future`, `DOCK_west_future`):
- [ ] **North Island — Smash Karts Arena:** Chaotic multiplayer kart racing & battle arena with power-ups, boost pads, drift physics, and match lobbies (earn Island Coins!).
- [ ] **West Island — Chained Together Mountain Climb:** Co-op *PEAK* × *Chained Together* mountain climbing island where players link together with physics chains to climb cliffs, cross gaps, and reach the summit together!
- [ ] **East Island — Trampoline Park, Skate Park & Carnival:** High-energy playground island featuring bouncy trampoline zones, skate ramps/rails, carnival mini-games/booths, Ferris wheel, and a live community Event Stage (festivals, concerts, fireworks).
- [ ] **South Island — Ocean Adventure Area (Surfing & Boating):** Open-water coastal playground with rideable boats, wave surfing, island-hopping sails, and cozy dock fishing.
