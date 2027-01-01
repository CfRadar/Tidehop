# Blender → Three.js 3D Asset Pipeline (*PEAK*-Style Middle Island)

Since we have **Blender** connected via MCP, we will author real, stylized low-poly 3D assets in Blender and export them as lightweight **glTF 2.0 (`.glb`)** files for Three.js.

---

## 1. Visual & Performance Targets (*PEAK*-Inspired)

- **Look:** Chunky low-poly silhouettes, crisp flat/stylized shading, bold warm color palette (golden-hour greens, warm wood browns, terracotta roofs, soft cream stone, turquoise water).
- **Texturing Strategy:** Use **flat color materials / a single tiny color-palette atlas** (or vertex colors) instead of heavy 4K PBR textures. This nails the *PEAK* aesthetic AND keeps `.glb` downloads tiny!
- **Browser Performance Budget:**
  - **Middle Island Map (`middle_island.glb`):** ~15,000 – 35,000 triangles total, target file size **< 2 MB**.
  - **Each Avatar / Hat / Pet `.glb`:** ~500 – 2,000 triangles.
  - **Scale & Orientation:** `1 Blender unit = 1 meter`, character height ~`1.5m`, `+Y` forward in Three.js (Blender's glTF exporter auto-converts Z-up → Y-up).

---

## 2. Smart Blender Naming Conventions (Zero Hardcoded Coords!)

When we build `middle_island.glb` in Blender, we name interactive objects and Empties using a strict prefix so Three.js automatically wires up gameplay on load:

| Blender Object Name | Purpose in Three.js |
| :--- | :--- |
| `GROUND_walkable` | Walkable island terrain / plaza / boardwalks (raycasted for player ground height `y`). |
| `COL_*` | Simplified invisible collider meshes (cliff edges, tree trunks, table bounds, shack walls). Hidden on render. |
| `SPAWN_default` | Empty marking the player spawn position & facing direction. |
| `SEAT_<group>_<idx>` | Empty marking an `[E] Sit` seat (e.g., `SEAT_cafe1_01`, `SEAT_campfire_02`). Its position & rotation snap the seated player cleanly. |
| `BOARD_<id>` | Quad mesh for a 3D Drawing Board (e.g., `BOARD_plaza_01`). Three.js replaces its material with a live `THREE.CanvasTexture`. |
| `INTERACT_wardrobe` | Empty/mesh for the Wardrobe Mirror (`[E] Customize`). |
| `DOCK_<dir>_future` | Perimeter bridges/docks (`DOCK_north_future`, etc.) with *"Coming Soon"* signs — ready to become Side Island travel portals in Phase 2. |
| `PROP_lantern_*` | Lantern meshes where Three.js attaches warm point-light glows / firefly particles. |

---

## 3. Middle Island Blender Layout Plan (~60m × 60m)

1. **Terrain Base:** Layered, chunky cliff island rising gently from the ocean with a flat-ish central stone plaza, slightly raised cozy café terrace, a small pine grove, and sandy/wooden dock coves around the edges.
2. **Centerpiece — Campfire Circle:** Stone ring, crossed logs, warm glowing embers (animated particles added in Three.js), surrounded by 4–6 sitting logs (`SEAT_campfire_*`).
3. **Cozy Café / Picnic Terrace:** 4–5 chunky wooden tables with chairs/benches (`SEAT_table*_*`), wooden pergola with hanging string lights, cute low-poly mugs.
4. **3D Drawing Board Corner:** 2 large wooden bulletin/easel frames near the plaza with clean UV-mapped drawing planes (`BOARD_plaza_01`, `BOARD_plaza_02`).
5. **Wardrobe Nook:** Cute wooden gazebo/mirror stand (`INTERACT_wardrobe`) with cozy props (hat rack, crates, lantern).
6. **4 Perimeter Docks / Bridges:** Extending out over the water in N/E/S/W directions with wooden barricades & *"Coming Soon"* signs pointing toward future Side Islands.

---

## 4. Asset List for Phase 1

- `public/assets/models/middle_island.glb` — Complete Middle Island environment + named markers/colliders.
- `public/assets/models/avatar_base.glb` — Modular *PEAK*-style scout/bean character (separate head/body/limbs for smooth procedural walk, jump, sit, and emote animations).
- `public/assets/models/hats.glb` — Collection of modular hats (mushroom cap, beanie, scout hat, bucket hat, frog hood, flower crown) snapped to the avatar head socket.
- `public/assets/models/backpacks.glb` — Explorer pack, camp roll, tiny wings, guitar snapped to the back socket.
- `public/assets/models/pets.glb` — Low-poly cute pets (cat, dog, fox, duck, frog, slime) with simple bob/hop animation parts.

---

## 5. Blender Workflow Rules

- Keep source `.blend` files in `assets_src/` (outside `public/` so they aren't served to the browser).
- Export clean `.glb` files into `public/assets/models/` with **Apply Modifiers** enabled.
- Visually inspect every scene/asset in Blender (viewport render/screenshot) before exporting to verify lighting mood, silhouette readability, and scale.
