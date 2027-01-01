# Technical Architecture — NovaCPP (C++17) + Three.js (3D)

## 1. High-Level System Overview

```
┌─────────────────────────────────────────────────────────────────────┐
│                        BROWSER CLIENT                               │
│  ┌──────────────────────────────┐  ┌─────────────────────────────┐  │
│  │  NovaCPP Reactive UI / HUD   │  │  Three.js 3D WebGL Engine   │  │
│  │  - Login / Register Screen   │  │  - PEAK-style Low-Poly World│  │
│  │  - Character & Pet Wardrobe  │  │  - 1st / 3rd Person Camera  │  │
│  │  - Chat Panel (Island/Table) │  │  - Avatars, Pets, Anim Loop │  │
│  │  - 3D Board Drawing Overlay  │  │  - 3D CanvasTexture Boards  │  │
│  │  - [E] Interact Prompts      │  │  - Remote Interpolation     │  │
│  └──────────────┬───────────────┘  └──────────────┬──────────────┘  │
└─────────────────┼─────────────────────────────────┼─────────────────┘
                  │ HTTP + Real-Time Sync Stream    │
┌─────────────────▼─────────────────────────────────▼─────────────────┐
│                NOVACPP C++17 MONOLITH SERVER                        │
│  ┌─────────────────┐  ┌───────────────────┐  ┌───────────────────┐  │
│  │ Auth & Session  │  │ Authoritative     │  │ World Persistence │  │
│  │ Manager         │  │ Island State      │  │ Layer (Turso DB)  │  │
│  │ - Register/Login│  │ - Player Registry │  │ - libSQL / SQLite │  │
│  │ - Password Hash │  │ - 20Hz Tick Sync  │  │ - users, sessions │  │
│  │ - Session Token │  │ - Tables & Seats  │  │ - avatars & pets  │  │
│  └─────────────────┘  │ - Chat Router     │  │ - boards          │  │
│                       │ - Board Strokes   │  └───────────────────┘  │
│                       └───────────────────┘                         │
└─────────────────────────────────────────────────────────────────────┘
```

---

## 2. Role of NovaCPP vs. Three.js

### NovaCPP (C++17 Backend + UI Shell)
- Compiles into a single fast native executable.
- Serves the initial HTML shell, static JS/CSS/Three.js modules, and reactive UI components.
- Hosts all REST endpoints (`/api/auth/*`, `/api/avatar`, `/api/board/*`, `/api/chat`, `/api/input`) and real-time event streaming.
- Maintains **thread-safe in-memory world state** (`std::mutex` / `std::shared_mutex`) for the Middle Island so player positions, seats, chat, and board strokes are broadcast with sub-millisecond server overhead.
- **Future Multi-Island Ready:** World state is partitioned by `island_id` (e.g., `"middle_island"` in Phase 1). Adding Side Islands in Phase 2 is simply instantiating new `IslandRoom` instances and handling a `/api/travel` transfer!

### Three.js (Client 3D Renderer)
- Loaded cleanly in the browser (bundled or ES module served statically by NovaCPP).
- Renders the full-viewport `<canvas>` at native monitor refresh rate (60–144 FPS) while the NovaCPP HTML/CSS UI floats cleanly on top (`pointer-events: none` on container, `auto` on active panels).
- **Blender → `.glb` Asset Pipeline:** The Middle Island map, modular *PEAK*-style avatars/hats/backpacks, and pets are modeled in **Blender** (via MCP) and exported as lightweight `.glb` files (`GLTFLoader`), using named Blender markers (`GROUND_*`, `COL_*`, `SEAT_*`, `BOARD_*`, `SPAWN_*`) to auto-wire gameplay without hardcoded coordinates. See [04-blender-asset-pipeline.md](04-blender-asset-pipeline.md).

---

## 3. Real-Time Multiplayer Networking & Smoothness

To achieve a **very smooth** multiplayer experience:

### Transport Strategy
- **Option A (Native NovaCPP First — Zero Extra Deps):**
  - **Server → Client:** Persistent **SSE (`/api/stream`)** pushing compact JSON/delta world snapshots at **15–20 Hz**, plus instant events for chat, board strokes, seat changes, and customization updates.
  - **Client → Server:** Throttled lightweight `POST /api/move` (15–20 Hz only while moving/rotating, ~60 bytes) + event POSTs for chat, sit/stand, emotes, and draw strokes.
- **Option B (Upgrade Path — WebSockets):**
  - If we want >20 Hz updates or fast-paced action mini-games on Side Islands later, we can swap the transport adapter to a C++ WebSocket server (e.g., `uWebSockets` or `IXWebSocket`) while keeping the exact same message protocol.
- *Recommendation for Phase 1:* Start with a clean `NetClient` / `NetServer` abstraction using NovaCPP's native SSE + POST so we get up and running cleanly with zero dependency headaches, and keep the packet format WebSocket-ready for Phase 2!

### Client-Side Smoothness Techniques
1. **Local Prediction:** Your own character moves at full 60+ FPS immediately on keypress — never waiting for server round-trip.
2. **Entity Interpolation (100ms buffer):** Remote players smoothly interpolate (`lerp` position + `slerp` rotation) between received snapshots so they glide instead of teleporting.
3. **Client-Side Pet Following:** Pets follow their owner's interpolated position locally using a spring/follow algorithm (zero extra bandwidth needed for pet coordinates!).
4. **Collision & Grounding:** Simple lightweight heightmap / bounding-cylinder collision on the client (validated by island bounds on the server) keeps movement snappy and prevents falling off cliffs accidentally.

---

## 4. 3D Shared Drawing Board Architecture

- Each wooden board in the 3D scene has a plane mesh mapped to a `THREE.CanvasTexture` backed by an offscreen HTML5 `<canvas>` (e.g., `1024 x 512`).
- **Live Sync Flow:**
  1. Player walks up to a board and presses `E` → opens the drawing overlay (showing the exact same live canvas).
  2. As the player drags the brush, strokes are batched (every ~50ms or per stroke segment: `{ boardId, color, size, points: [[x,y], ...] }`) and sent to the server.
  3. Server appends the stroke to the board's in-memory stroke log (capped/compacted periodically to Turso) and broadcasts it to all players on the island.
  4. Every client draws the stroke onto that board's offscreen `<canvas>` and sets `texture.needsUpdate = true` — so players walking past in 3D see the artwork appear live!

---

## 5. Authentication & Database Design (Turso / libSQL)

Using **Turso (libSQL)** — cloud-hosted SQLite over HTTPS (`https://<host>/v2/pipeline` Hrana HTTP API):
- **Endpoint:** Configured via `.env` (`TURSO_DATABASE_URL=libsql://linkedin-cfradar.aws-ap-south-1.turso.io`, converted to `https://...` for the HTTP pipeline API) + `TURSO_AUTH_TOKEN` (never committed to git).
- **Why it fits NovaCPP C++17 cleanly:** Uses standard SQLite SQL syntax, requires no heavy native DB driver build on Windows, supports parameterized queries over HTTPS (`Authorization: Bearer <token>`), and persists across deployments/restarts in `ap-south-1`.

### Core Schema (SQLite / libSQL)

```sql
CREATE TABLE users (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    username      TEXT NOT NULL UNIQUE COLLATE NOCASE,
    display_name  TEXT NOT NULL,
    password_hash TEXT NOT NULL,   -- PBKDF2-HMAC-SHA256 / Argon2 with per-user random salt
    password_salt TEXT NOT NULL,
    created_at    INTEGER NOT NULL,
    last_login_at INTEGER NOT NULL
);

CREATE TABLE sessions (
    token         TEXT PRIMARY KEY, -- 256-bit cryptographically random hex token
    user_id       INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at    INTEGER NOT NULL
);

CREATE TABLE avatars (
    user_id       INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    skin_color    TEXT NOT NULL DEFAULT '#f2c29b',
    outfit_type   TEXT NOT NULL DEFAULT 'hoodie',
    outfit_color  TEXT NOT NULL DEFAULT '#5b8c5a',
    accent_color  TEXT NOT NULL DEFAULT '#e6a15c',
    face_style    TEXT NOT NULL DEFAULT 'happy',
    hat_type      TEXT NOT NULL DEFAULT 'none',
    backpack_type TEXT NOT NULL DEFAULT 'scout_pack',
    updated_at    INTEGER NOT NULL
);

CREATE TABLE pets (
    user_id       INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    pet_type      TEXT NOT NULL DEFAULT 'cat',   -- cat, dog, fox, duck, frog, slime, none
    pet_color     TEXT NOT NULL DEFAULT '#e89b5a',
    pet_name      TEXT NOT NULL DEFAULT 'Mochi',
    updated_at    INTEGER NOT NULL
);

CREATE TABLE boards (
    board_id      TEXT PRIMARY KEY,              -- e.g. 'plaza_board_1'
    island_id     TEXT NOT NULL DEFAULT 'middle_island',
    strokes_json  TEXT NOT NULL DEFAULT '[]',    -- persisted vector strokes
    updated_at    INTEGER NOT NULL
);
```

### Security Basics
- Per-user random salt + strong password KDF (PBKDF2-HMAC-SHA256 with high iterations or Argon2id).
- `HttpOnly`, `SameSite=Lax` session cookies (plus `Secure` in HTTPS production).
- Server-side input validation & rate limiting on chat messages, board strokes, and movement packets.
- Strict username sanitization & basic HTML escaping on all chat/name rendering.

---

## 6. Proposed Project Structure (For When We Build)

```text
Imagica/
├── context/                 # Rough work, GDD, architecture, milestones
├── server/                  # NovaCPP C++17 source
│   ├── main.cpp             # App entry, routes, SSE stream
│   ├── auth/                # Password hashing, sessions, login/register
│   ├── db/                  # Turso (libSQL) HTTP client + migrations + repositories
│   ├── world/               # IslandRoom, PlayerState, Tables, Boards, Chat
│   └── ui/                  # NovaCPP components (Auth, HUD, Wardrobe, Chat, Board)
└── public/                  # Static 3D client assets served by NovaCPP
    ├── js/
    │   ├── main.js          # Three.js bootstrap & 60fps loop
    │   ├── net.js           # SSE listener + throttled input sender
    │   ├── camera.js        # 1st/3rd person smooth toggle controller
    │   ├── world/           # Middle Island terrain, ocean, trees, tables, bridges
    │   ├── entities/        # PEAK-style avatars, animations, pets, speech bubbles
    │   └── interact/        # [E] raycast/proximity system & 3D Drawing Board
    └── css/                 # Cozy warm HUD styling
```
