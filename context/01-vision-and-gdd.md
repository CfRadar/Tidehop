# Cozy Island Hub — Game Design Document (Phase 1: Middle Island)

> **Working Title:** Imagica (TBD)  
> **Genre:** Cozy 3D Social Multiplayer Browser Game  
> **Visual Reference:** *PEAK* (Landfall / Aggro Crab) — chunky, stylized low-poly 3D, expressive rounded scout/bean characters, warm lighting, crisp silhouettes, smooth 60+ FPS performance in the browser.

---

## 1. World Structure & Expansion Plan

The world is an archipelago of floating/ocean islands connected by wooden bridges and docks:
- **Middle Island (Phase 1 — Current Focus):** The central social hub for hanging out, chatting, customizing your character, spending time with pets, sitting at tables, and drawing on shared 3D boards.
- **Side Islands (Phase 2+ — Future):** Connected via 3–4 bridges/docks around the Middle Island perimeter (marked with cute *"Under Construction / Coming Soon"* wooden signs in Phase 1). Each side island will host dedicated mini-games, lobbies, and scheduled community events.

---

## 2. Art Style & Cozy Atmosphere (*PEAK*-Inspired 3D)

- **Geometry:** Chunky, slightly imperfect low-poly 3D forms (rounded cliffs, terraced grass, stylized pine/oak trees, wooden boardwalks, lanterns, rocks, flowers).
- **Shading & Lighting:**
  - Soft matte / stylized toon shading (`MeshToonMaterial` or flat-shaded `MeshStandardMaterial` with low roughness/metalness).
  - Warm golden-hour directional sunlight with soft shadows + sky/ground hemisphere light.
  - Gentle distance fog matching the warm horizon sky dome.
  - Stylized turquoise ocean with animated wave shimmer and white foam rings hugging the island shoreline.
- **Ambient Life:** Gently swaying trees, warm glowing string lights / lanterns, floating fireflies or sunlit dust motes, cozy campfire crackle particles.

---

## 3. Camera & Movement Controls

- **Dual Camera Toggle (`V` key or HUD button):**
  - **3rd-Person Orbit (Default):** Smooth spring-arm camera behind the character; drag mouse (or pointer-lock toggle) to orbit, scroll wheel to zoom in/out. Great for seeing your character, outfit, pet, and surrounding players.
  - **1st-Person View (*PEAK*-style):** Camera smoothly transitions to eye level (hiding own head mesh so it doesn't clip); mouse look via pointer lock. Great for immersive hanging out, looking closely at the 3D drawing board, and chatting face-to-face.
- **Movement:**
  - `W A S D` / Arrow Keys to move relative to camera facing direction.
  - `Shift` to jog/sprint (bouncy run cycle).
  - `Space` to jump (with coyote time & soft squash-and-stretch landing).
  - `E` to interact with the nearest highlighted object (table seat, 3D drawing board, wardrobe mirror, pet, etc.), shown via a clean floating `[E] Sit` / `[E] Draw` prompt.
  - `Enter` or `/` to focus chat; `Esc` to close modals or release pointer lock.

---

## 4. Middle Island Zones & Landmarks

1. **Central Plaza & Campfire Circle:**
   - Spawn point with warm stone tiles, a crackling campfire, and wooden log benches (`E` to sit).
2. **Cozy Café / Picnic Terrace:**
   - 4–6 wooden tables with 2–4 seats each (`E` to sit), string lights overhead, optional cozy props (warm mugs/lanterns on tables).
   - Sitting at a table unlocks **Table Chat** (highlighted local chat with people at the same table) and cozy seated emotes (sip mug, wave, laugh).
3. **3D Drawing Board Corner:**
   - Large wooden easel/billboard frames standing in the plaza.
   - Displays a **live 3D Canvas Texture** directly in the 3D world so anyone walking by sees strokes appear in real time.
   - Pressing `E` near a board opens a clean drawing overlay (brush size, cozy color palette, eraser, undo/clear vote) that syncs strokes live to all players and updates the 3D board surface.
4. **Wardrobe Shack / Mirror:**
   - A cozy wooden changing nook with a standing mirror (`E` to open Character Customizer, also accessible from a HUD button anytime).
5. **Perimeter Bridges / Docks (3–4):**
   - North, East, West, South docks/bridges leading toward distant misty silhouettes of future Side Islands (Games Island, Event Stage Island, Arcade/Lobby Island).

---

## 5. Character Customization (*PEAK*-Style Avatars)

Modular, lightweight 3D "bean/scout" characters with expressive faces and bouncy procedural animations:
- **Body & Skin:** Palette of warm/stylized skin & body tones.
- **Face:** Expressive eyes (round, sleepy, happy, wide, glasses) + animated mouth that bobs/opens briefly when sending a chat message.
- **Hats & Headwear:** Mushroom cap, beanie, scout hat, bucket hat, frog hood, flower crown, headphones, none.
- **Outfits & Colors:** Cozy hoodie, scout vest, overalls, sweater, scarf — with primary & secondary color pickers.
- **Backpacks / Back Props:** Explorer backpack, tiny wings, guitar, camp roll, none.
- **Saved to Account:** All customization choices persist in the database and sync immediately to all connected players on save.

---

## 6. Pets System

- Every player can choose and name a cozy low-poly 3D companion pet from the customization menu (saved to their account):
  - Starter roster: **Cat, Shiba/Dog, Fox, Duck, Frog, Little Slime**.
  - Color variant picker per pet.
- **Behavior:**
  - Follows the owner smoothly with a slight trailing offset and cute hopping/trotting animation.
  - Sits/curls up next to the player when the player is idle or seated at a table.
  - Players can press `E` near a pet to pet it (triggers a little floating heart particle and happy hop).

---

## 7. Chat & Social Features

- **Floating 3D Speech Bubbles:** Appear cleanly above a character's head for ~5–6 seconds when they send a message (readable in both 1st and 3rd person).
- **Chat Drawer (HUD):** Collapsible warm-styled chat panel with tabs/channels:
  - **Island (Global):** Everyone on the Middle Island.
  - **Table (Local):** Active when seated at a table, visually tinted for cozy group chats.
  - **System:** Join/leave notices, announcements.
- **Quick Emotes (`1`–`5` or Emote Wheel):** Wave, Heart, Laugh, Sleepy, Confetti/Sparkle — triggers both a character animation and a small 3D particle/icon above the head.

---

## 8. Accounts & Persistence (Phase 1)

- **Full Login & Registration:**
  - Username (unique), password (securely hashed), optional display name.
  - Persistent session via HTTP-only secure cookie / token.
- **Persisted Data:**
  - Account credentials & profile metadata.
  - Character customization JSON (body, face, hat, outfit, colors, backpack).
  - Selected pet (type, color, pet name).
  - 3D Drawing Board state (persisted strokes/canvas snapshot so artwork survives server restarts).
