// Tidehop 3D Tabletop Game Renderer & First-Person Raycast Interaction
// Spawns Blender-modeled 3D boards & live moving pieces directly on island tables
// Visible in 1st-person, 3rd-person, AND to spectators standing beside the table!

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// 52-cell Ludo outer track (row, col on 15x15 grid)
const LUDO_TRACK = [
    [6,1],[6,2],[6,3],[6,4],[6,5],
    [5,6],[4,6],[3,6],[2,6],[1,6],[0,6],[0,7],[0,8],
    [1,8],[2,8],[3,8],[4,8],[5,8],
    [6,9],[6,10],[6,11],[6,12],[6,13],[6,14],[7,14],[8,14],
    [8,13],[8,12],[8,11],[8,10],[8,9],
    [9,8],[10,8],[11,8],[12,8],[13,8],[14,8],[14,7],[14,6],
    [13,6],[12,6],[11,6],[10,6],[9,6],
    [8,5],[8,4],[8,3],[8,2],[8,1],[8,0],[7,0],[6,0]
];
const LUDO_HOME_PATHS = [
    [[7,1],[7,2],[7,3],[7,4],[7,5],[7,6]],
    [[1,7],[2,7],[3,7],[4,7],[5,7],[6,7]],
    [[7,13],[7,12],[7,11],[7,10],[7,9],[7,8]],
    [[13,7],[12,7],[11,7],[10,7],[9,7],[8,7]]
];
const LUDO_YARDS = [
    [[2,2],[2,3],[3,2],[3,3]],
    [[2,11],[2,12],[3,11],[3,12]],
    [[11,11],[11,12],[12,11],[12,12]],
    [[11,2],[11,3],[12,2],[12,3]]
];

function getTableIdFromSeat(seatId) {
    if (!seatId || typeof seatId !== 'string') return '';
    const clean = seatId.replace(/^SEAT_/, '');
    if (!clean.includes('table')) return '';
    return clean.replace(/_(s|seat|c|chair)?\d+$/i, '');
}

function makeCardTopTexture(gameType, color, value) {
    const c = document.createElement('canvas');
    c.width = 128; c.height = 192;
    const ctx = c.getContext('2d');
    const isUno = (gameType === 'uno');
    const bgMap = { R: '#d9483b', Y: '#e6a825', G: '#3a8c53', B: '#2f6fc4', W: '#261d17' };
    const suitMap = { S: ['♠', '#241e1a'], H: ['♥', '#c9382c'], D: ['♦', '#c9382c'], C: ['♣', '#241e1a'] };

    ctx.fillStyle = isUno ? (bgMap[color] || '#261d17') : '#fffdf8';
    ctx.fillRect(0, 0, 128, 192);
    ctx.strokeStyle = isUno ? '#ffffff' : '#c8b496';
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, 118, 182);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (isUno) {
        ctx.fillStyle = '#ffffff';
        ctx.font = '900 72px "Segoe UI", sans-serif';
        const lbl = value === 'S' ? '⊘' : (value === 'R' ? '⇄' : (value === 'W' ? '★' : (value || '?')));
        ctx.fillText(lbl, 64, 98);
    } else {
        const [sym, col] = suitMap[color] || ['♠', '#241e1a'];
        ctx.fillStyle = col;
        ctx.font = '900 58px "Segoe UI", sans-serif';
        ctx.fillText(value || 'A', 64, 72);
        ctx.font = '900 62px "Segoe UI", sans-serif';
        ctx.fillText(sym, 64, 134);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}

export function createTableGames3D(scene, camera, dom, { onMoveAction, onAimChange }) {
    const rootGroup = new THREE.Group();
    rootGroup.name = 'TableGames3D_Root';
    scene.add(rootGroup);

    const prefabs = {};       // prefabName -> Object3D
    let prefabsReady = false;

    // Physical table registry discovered from island seats & tabletop geometry
    const tableSeats = new Map();  // tableId -> [{ pos, rotY }]
    const tableAnchors = new Map(); // tableId -> { x, y, z, scale }
    let orderedTableIds = [];

    // Active rendered 3D boards on tables
    const activeBoards = new Map(); // gameId -> { group, tableId, gameType, hitboxes: [] }
    let lastRoomGames = [];
    let lastActiveGame = null;
    let chkSelected3D = -1;
    let carromStrikerX = 0.0;
    let carromPower = 0.72;
    let currentAimHit = null;
    let lastAimLabel = '';

    // Shared highlight materials & live 3D aim hover indicator
    const hitMat = new THREE.MeshBasicMaterial({ visible: false });
    const glowMat = new THREE.MeshBasicMaterial({ color: '#ffd447', transparent: true, opacity: 0.58, side: THREE.DoubleSide });
    const selMat  = new THREE.MeshBasicMaterial({ color: '#4de08a', transparent: true, opacity: 0.65, side: THREE.DoubleSide });

    const hoverRing = new THREE.Mesh(
        new THREE.RingGeometry(0.048, 0.072, 24),
        new THREE.MeshBasicMaterial({ color: '#4de08a', transparent: true, opacity: 0.88, side: THREE.DoubleSide, depthTest: false })
    );
    hoverRing.rotation.x = -Math.PI / 2;
    hoverRing.visible = false;
    hoverRing.renderOrder = 10;
    scene.add(hoverRing);

    const carromAimGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
    const carromAimLine = new THREE.Line(
        carromAimGeo,
        new THREE.LineBasicMaterial({ color: '#ffd447', transparent: true, opacity: 0.92, depthTest: false })
    );
    carromAimLine.visible = false;
    carromAimLine.renderOrder = 10;
    scene.add(carromAimLine);

    // Load Blender-exported 3D Table Games Prefabs GLB
    const loader = new GLTFLoader();
    loader.load('/models/table_games.glb?v=1', (gltf) => {
        gltf.scene.traverse((obj) => {
            if (obj.name && obj.name.startsWith('PREFAB_')) {
                prefabs[obj.name] = obj;
            }
        });
        prefabsReady = true;
        rebuildAll3DBoards();
    }, undefined, (err) => {
        console.warn('[Tidehop] Could not load table_games.glb:', err);
    });

    function registerSeat(seatId, seatPos, rotY) {
        const tid = getTableIdFromSeat(seatId);
        if (!tid) return;
        if (!tableSeats.has(tid)) tableSeats.set(tid, []);
        tableSeats.get(tid).push({ pos: seatPos.clone(), rotY });
    }

    function finalizeTables(islandRoot) {
        const rc = new THREE.Raycaster();
        const down = new THREE.Vector3(0, -1, 0);
        const meshes = [];
        if (islandRoot) {
            islandRoot.traverse((o) => {
                if (o.isMesh && o.visible && !(o.name || '').startsWith('COL_')) meshes.push(o);
            });
        }

        tableAnchors.clear();
        for (const [tid, list] of tableSeats.entries()) {
            let ax = 0, ay = 0, az = 0;
            for (const s of list) { ax += s.pos.x; ay += s.pos.y; az += s.pos.z; }
            ax /= list.length; ay /= list.length; az /= list.length;

            // Sample exact tabletop Y right at center (ax, az) so 3D boards sit 100% flush!
            let topY = ay + 0.36;
            if (meshes.length > 0) {
                rc.set(new THREE.Vector3(ax, ay + 2.2, az), down);
                const hits = rc.intersectObjects(meshes, false);
                if (hits.length > 0 && hits[0].point.y > ay - 0.1 && hits[0].point.y < ay + 1.2) {
                    topY = hits[0].point.y + 0.008;
                }
            }
            // Compute table orientation so upright boards (Connect 4!) & rows face straight toward Seat 0 & Seat 1!
            let boardYaw = 0;
            if (list.length > 0) {
                boardYaw = Math.atan2(list[0].pos.x - ax, list[0].pos.z - az);
            }
            const scale = tid.includes('6p') ? 1.45 : (tid.includes('4p') ? 1.28 : 1.18);
            tableAnchors.set(tid, { x: ax, y: topY, z: az, yaw: boardYaw, scale });
        }
        orderedTableIds = Array.from(tableAnchors.keys());
        rebuildAll3DBoards();
    }

    function getTableAnchorForGame(g) {
        if (g.tableId && tableAnchors.has(g.tableId)) return tableAnchors.get(g.tableId);
        // For "open" games started from menu, pick a clean Paradise Pavilion table so spectators can watch!
        if (orderedTableIds.length === 0) return null;
        if (g.gameType === 'uno' || g.gameType === 'cards' || g.gameType === 'mafia' || g.gameType === 'werewolf') {
            const big = orderedTableIds.find((id) => id.includes('6p')) || orderedTableIds[0];
            return tableAnchors.get(big);
        }
        const hash = Math.abs(parseInt((g.gameId || '1').replace(/\D/g, ''), 10) || 0);
        return tableAnchors.get(orderedTableIds[hash % orderedTableIds.length]);
    }

    function clonePrefab(name) {
        const p = prefabs[name];
        if (!p) return null;
        const c = p.clone(true);
        c.position.set(0, 0, 0);
        c.rotation.set(0, 0, 0);
        c.scale.set(1, 1, 1);
        return c;
    }

    function clearAllBoards() {
        for (const entry of activeBoards.values()) {
            rootGroup.remove(entry.group);
        }
        activeBoards.clear();
    }

    function getCheckersLegalTargets(board, myIdx, from, mustFrom) {
        const out = [];
        if (from < 0) return out;
        const pc = board[from], isKing = (pc === 2 || pc === 4);
        const r = Math.floor(from / 8), c = from % 8;
        for (const [dr, dc] of [[-1,-1],[-1,1],[1,-1],[1,1]]) {
            if (!isKing) { if (myIdx === 0 && dr > 0) continue; if (myIdx === 1 && dr < 0) continue; }
            const r1 = r + dr, c1 = c + dc;
            if (r1 >= 0 && r1 < 8 && c1 >= 0 && c1 < 8 && board[r1 * 8 + c1] === 0 && mustFrom < 0) out.push(r1 * 8 + c1);
            const r2 = r + 2 * dr, c2 = c + 2 * dc;
            if (r2 >= 0 && r2 < 8 && c2 >= 0 && c2 < 8 && board[r2 * 8 + c2] === 0) {
                const mid = board[r1 * 8 + c1];
                const opp = (myIdx === 0) ? (mid === 3 || mid === 4) : (mid === 1 || mid === 2);
                if (opp) out.push(r2 * 8 + c2);
            }
        }
        return out;
    }

    function buildSingle3DBoard(g) {
        const anchor = getTableAnchorForGame(g);
        if (!anchor) return;

        const grp = new THREE.Group();
        grp.position.set(anchor.x, anchor.y, anchor.z);
        grp.rotation.y = anchor.yaw || 0;
        grp.scale.setScalar(anchor.scale);
        const hitboxes = [];
        const st = g.state3d || {};
        const isMine = Boolean(lastActiveGame && lastActiveGame.gameId === g.gameId);
        const isMyTurn = isMine && lastActiveGame.status === 'playing' && lastActiveGame.turnIdx === lastActiveGame.myIdx;

        // 1. TIC-TAC-TOE
        if (g.gameType === 'ttt') {
            const b = clonePrefab('PREFAB_BOARD_ttt');
            if (b) grp.add(b);
            const arr = st.board || [];
            for (let i = 0; i < 9; i++) {
                const r = Math.floor(i / 3), c = i % 3;
                const lx = (c - 1) * 0.224;
                const lz = (r - 1) * 0.224;
                if (arr[i] === 1 || arr[i] === 2) {
                    const pc = clonePrefab(arr[i] === 1 ? 'PREFAB_PIECE_ttt_x' : 'PREFAB_PIECE_ttt_o');
                    if (pc) { pc.position.set(lx, 0.056, lz); grp.add(pc); }
                } else if (isMyTurn) {
                    const hb = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.05, 0.19), hitMat);
                    hb.position.set(lx, 0.07, lz);
                    hb.userData = { gameId: g.gameId, type: 'ttt', cell: i };
                    grp.add(hb);
                    hitboxes.push(hb);
                }
            }
        }
        // 2. CONNECT 4 (Upright 3D Rack!)
        else if (g.gameType === 'c4') {
            const b = clonePrefab('PREFAB_BOARD_c4');
            if (b) grp.add(b);
            const arr = st.board || [];
            for (let r = 0; r < 6; r++) {
                for (let c = 0; c < 7; c++) {
                    const v = arr[r * 7 + c];
                    if (v === 1 || v === 2) {
                        const pc = clonePrefab(v === 1 ? 'PREFAB_PIECE_c4_p1' : 'PREFAB_PIECE_c4_p2');
                        if (pc) {
                            const lx = -0.30 + c * 0.10;
                            const ly = 0.102 + (5 - r) * 0.095;
                            pc.position.set(lx, ly, 0);
                            grp.add(pc);
                        }
                    }
                }
            }
            if (isMyTurn) {
                for (let c = 0; c < 7; c++) {
                    const hb = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.62, 0.14), hitMat);
                    hb.position.set(-0.30 + c * 0.10, 0.34, 0);
                    hb.userData = { gameId: g.gameId, type: 'c4', col: c };
                    grp.add(hb);
                    hitboxes.push(hb);
                }
            }
        }
        // 3. CHECKERS
        else if (g.gameType === 'checkers') {
            const b = clonePrefab('PREFAB_BOARD_checkers');
            if (b) grp.add(b);
            const arr = st.board || [];
            const myIdx = isMine ? lastActiveGame.myIdx : -1;
            const mustFrom = isMine ? (lastActiveGame.mustFrom ?? -1) : -1;
            if (isMyTurn && mustFrom >= 0) chkSelected3D = mustFrom;
            const legal = isMyTurn ? new Set(getCheckersLegalTargets(arr, myIdx, chkSelected3D, mustFrom)) : new Set();

            const sq = 0.092;
            for (let i = 0; i < 64; i++) {
                const r = Math.floor(i / 8), c = i % 8;
                const lx = (c - 3.5) * sq;
                const lz = (r - 3.5) * sq;
                const v = arr[i];
                if (v >= 1 && v <= 4) {
                    const pc = clonePrefab('PREFAB_PIECE_chk_' + v);
                    if (pc) { pc.position.set(lx, 0.054, lz); grp.add(pc); }
                }
                const isMinePiece = isMyTurn && ((myIdx === 0) ? (v === 1 || v === 2) : (v === 3 || v === 4));
                if (isMyTurn && chkSelected3D === i) {
                    const ring = new THREE.Mesh(new THREE.RingGeometry(0.032, 0.046, 16), selMat);
                    ring.rotation.x = -Math.PI / 2; ring.position.set(lx, 0.058, lz); grp.add(ring);
                } else if (isMyTurn && legal.has(i)) {
                    const dot = new THREE.Mesh(new THREE.CircleGeometry(0.028, 14), selMat);
                    dot.rotation.x = -Math.PI / 2; dot.position.set(lx, 0.058, lz); grp.add(dot);
                } else if (isMinePiece && chkSelected3D < 0 && getCheckersLegalTargets(arr, myIdx, i, mustFrom).length > 0) {
                    // Subtle gold ring under every movable piece of yours so you instantly see which color is yours!
                    const ring = new THREE.Mesh(new THREE.RingGeometry(0.035, 0.045, 16), glowMat);
                    ring.rotation.x = -Math.PI / 2; ring.position.set(lx, 0.057, lz); grp.add(ring);
                }
                if (isMyTurn && ((r + c) % 2 === 1)) {
                    const hb = new THREE.Mesh(new THREE.BoxGeometry(sq * 1.04, 0.08, sq * 1.04), hitMat);
                    hb.position.set(lx, 0.075, lz);
                    hb.userData = { gameId: g.gameId, type: 'checkers', idx: i, val: v, myIdx, mustFrom };
                    grp.add(hb);
                    hitboxes.push(hb);
                }
            }
        }
        // 4. LUDO
        else if (g.gameType === 'ludo') {
            const b = clonePrefab('PREFAB_BOARD_ludo');
            if (b) grp.add(b);
            const die = clonePrefab('PREFAB_PROP_dice');
            if (die) { die.position.set(0, 0.068, 0); die.rotation.y = (st.dice || 1) * 0.9; grp.add(die); }

            const allTokens = st.tokens || [];
            const rolled = isMine && lastActiveGame.rolled;
            const dice = isMine ? (lastActiveGame.dice || 0) : 0;
            const myIdx = isMine ? lastActiveGame.myIdx : -1;

            allTokens.forEach((pToks, pIdx) => {
                pToks.forEach((prog, tIdx) => {
                    let rc = LUDO_YARDS[pIdx % 4][tIdx];
                    if (prog >= 0 && prog <= 50) rc = LUDO_TRACK[(pIdx * 13 + prog) % 52];
                    else if (prog >= 51 && prog <= 56) rc = LUDO_HOME_PATHS[pIdx % 4][Math.min(5, prog - 51)];
                    const lx = ((rc[1] - 7) / 15) * 0.78 + (tIdx % 2 === 0 ? -0.014 : 0.014);
                    const lz = ((rc[0] - 7) / 15) * 0.78 + (tIdx < 2 ? -0.014 : 0.014);
                    const pawn = clonePrefab('PREFAB_PIECE_ludo_' + (pIdx % 4));
                    if (pawn) { pawn.position.set(lx, 0.056, lz); grp.add(pawn); }

                    const canMove = isMyTurn && rolled && pIdx === myIdx
                        && ((prog === -1 && dice === 6) || (prog >= 0 && prog < 56 && prog + dice <= 56));
                    if (canMove) {
                        const ring = new THREE.Mesh(new THREE.RingGeometry(0.028, 0.046, 16), glowMat);
                        ring.rotation.x = -Math.PI / 2; ring.position.set(lx, 0.060, lz); grp.add(ring);
                        const hb = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.14, 12), hitMat);
                        hb.position.set(lx, 0.10, lz);
                        hb.userData = { gameId: g.gameId, type: 'ludo', tokenIdx: tIdx };
                        grp.add(hb);
                        hitboxes.push(hb);
                    }
                });
            });
        }
        // 5. CARROM
        else if (g.gameType === 'carrom') {
            const b = clonePrefab('PREFAB_BOARD_carrom');
            if (b) grp.add(b);
            const coins = st.coins || [];
            coins.forEach((c) => {
                if (c.p) return;
                const pc = clonePrefab('PREFAB_PIECE_car_' + (c.k || 0));
                if (pc) { pc.position.set(c.x * 0.42, 0.038, c.y * 0.42); grp.add(pc); }
            });
            if (isMyTurn) {
                const pIdx = lastActiveGame.myIdx;
                let sx = carromStrikerX, sy = 0.72;
                if (pIdx === 1) { sx = -carromStrikerX; sy = -0.72; }
                else if (pIdx === 2) { sx = -0.72; sy = carromStrikerX; }
                else if (pIdx === 3) { sx = 0.72; sy = -carromStrikerX; }
                const str = clonePrefab('PREFAB_PIECE_car_striker');
                if (str) { str.position.set(sx * 0.42, 0.040, sy * 0.42); grp.add(str); }
                // Click anywhere on 3D Carrom board to aim & shoot straight toward that spot!
                const hb = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.05, 0.84), hitMat);
                hb.position.set(0, 0.055, 0);
                hb.userData = { gameId: g.gameId, type: 'carrom', sx, sy };
                grp.add(hb);
                hitboxes.push(hb);
            }
        }
        // 6. UNO & CLASSIC CARDS
        else if (g.gameType === 'uno' || g.gameType === 'cards') {
            const b = clonePrefab('PREFAB_BOARD_cards');
            if (b) grp.add(b);
            // Live readable top discard card right on the 3D table for players & spectators!
            if (st.topV) {
                const tex = makeCardTopTexture(g.gameType, st.topC || st.activeColor, st.topV);
                const topMesh = new THREE.Mesh(
                    new THREE.BoxGeometry(0.11, 0.008, 0.16),
                    [
                        new THREE.MeshBasicMaterial({ color: '#ffffff' }),
                        new THREE.MeshBasicMaterial({ color: '#ffffff' }),
                        new THREE.MeshBasicMaterial({ map: tex }),
                        new THREE.MeshBasicMaterial({ color: '#ffffff' }),
                        new THREE.MeshBasicMaterial({ color: '#ffffff' }),
                        new THREE.MeshBasicMaterial({ color: '#ffffff' })
                    ]
                );
                topMesh.position.set(0.11, 0.028, 0);
                topMesh.rotation.y = 0.12;
                grp.add(topMesh);
            }
            // Fanned 3D card hands around table edge (matching each player's live card count!)
            const counts = st.counts || [];
            const nP = Math.max(1, counts.length);
            for (let pi = 0; pi < nP; pi++) {
                const ang = (pi / nP) * Math.PI * 2;
                const showN = Math.min(6, counts[pi] || 0);
                const hGrp = new THREE.Group();
                hGrp.position.set(Math.cos(ang) * 0.34, 0.05, Math.sin(ang) * 0.34);
                hGrp.rotation.y = -ang + Math.PI * 0.5;
                for (let ci = 0; ci < showN; ci++) {
                    const cName = g.gameType === 'uno' ? ['PREFAB_CARD_R','PREFAB_CARD_B','PREFAB_CARD_G','PREFAB_CARD_Y'][ci % 4] : 'PREFAB_CARD_C';
                    const cm = clonePrefab(cName);
                    if (cm) {
                        const fan = (ci - (showN - 1) * 0.5) * 0.16;
                        cm.scale.setScalar(0.75);
                        cm.position.set(Math.sin(fan) * 0.07, Math.cos(fan) * 0.02, 0);
                        cm.rotation.set(0.55, 0, -fan * 0.6);
                        hGrp.add(cm);
                    }
                }
                grp.add(hGrp);
            }
            // Click the 3D Draw Deck directly to draw a card!
            if (isMyTurn) {
                const hb = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.09, 0.17), hitMat);
                hb.position.set(-0.11, 0.05, 0);
                hb.userData = { gameId: g.gameId, type: 'draw' };
                grp.add(hb);
                hitboxes.push(hb);
            }
        }
        // 7. MAFIA & WEREWOLF
        else if (g.gameType === 'mafia' || g.gameType === 'werewolf') {
            const b = clonePrefab('PREFAB_BOARD_sd');
            if (b) grp.add(b);
            const aliveArr = st.alive || [];
            const nP = Math.max(4, aliveArr.length);
            for (let i = 0; i < nP; i++) {
                const ang = (i / nP) * Math.PI * 2;
                const alive = (i < aliveArr.length) ? aliveArr[i] : true;
                const scroll = clonePrefab(alive ? 'PREFAB_CARD_C' : 'PREFAB_CARD_W');
                if (scroll) {
                    scroll.position.set(Math.cos(ang) * 0.30, 0.026, Math.sin(ang) * 0.30);
                    scroll.rotation.y = -ang;
                    grp.add(scroll);
                }
            }
        }

        rootGroup.add(grp);
        activeBoards.set(g.gameId, { group: grp, tableId: g.tableId, gameType: g.gameType, hitboxes });
    }

    function rebuildAll3DBoards() {
        clearAllBoards();
        if (!prefabsReady) return;
        for (const g of lastRoomGames) {
            buildSingle3DBoard(g);
        }
    }

    function syncGames(roomGamesList, activeGameObj) {
        lastRoomGames = Array.isArray(roomGamesList) ? roomGamesList : [];
        lastActiveGame = activeGameObj || null;
        if (!lastActiveGame) chkSelected3D = -1;
        rebuildAll3DBoards();
    }

    function setCarromStrikerX(val) {
        carromStrikerX = Math.max(-0.60, Math.min(0.60, val));
        rebuildAll3DBoards();
    }

    function setCarromPower(val) {
        carromPower = Math.max(0.25, Math.min(1.0, val));
    }

    // --- Central Dot Aiming & Live 3D Hover Preview (1st-Person & Pointer-Lock Ready!) ---
    const clickRay = new THREE.Raycaster();
    const clickNdc = new THREE.Vector2();
    let downPt = null;
    const _aimWorldPos = new THREE.Vector3();
    const _strikerWorldPos = new THREE.Vector3();

    function describeHit(ud) {
        if (!ud) return '';
        if (ud.type === 'ttt') return 'Place Piece';
        if (ud.type === 'c4') return 'Drop Col ' + (ud.col + 1);
        if (ud.type === 'checkers') {
            const isMine = (ud.myIdx === 0) ? (ud.val === 1 || ud.val === 2) : (ud.val === 3 || ud.val === 4);
            if (isMine && ud.mustFrom < 0) return (chkSelected3D === ud.idx) ? 'Deselect Piece' : 'Select Piece';
            return chkSelected3D >= 0 ? 'Move Here' : '';
        }
        if (ud.type === 'ludo') return 'Move Token';
        if (ud.type === 'carrom') return 'Shoot Here';
        if (ud.type === 'draw') return 'Draw Card';
        return '';
    }

    function executeAimHit(hit) {
        if (!hit || !hit.object || !hit.object.userData) return false;
        const ud = hit.object.userData;
        const entry = activeBoards.get(ud.gameId);
        if (!entry) return false;

        if (ud.type === 'ttt') {
            onMoveAction({ gameId: ud.gameId, cell: ud.cell });
            return true;
        } else if (ud.type === 'c4') {
            onMoveAction({ gameId: ud.gameId, col: ud.col });
            return true;
        } else if (ud.type === 'checkers') {
            const isMinePiece = (ud.myIdx === 0) ? (ud.val === 1 || ud.val === 2) : (ud.val === 3 || ud.val === 4);
            if (isMinePiece && ud.mustFrom < 0) {
                chkSelected3D = (chkSelected3D === ud.idx) ? -1 : ud.idx;
                rebuildAll3DBoards();
                return true;
            } else if (chkSelected3D >= 0) {
                const from = chkSelected3D;
                chkSelected3D = -1;
                onMoveAction({ gameId: ud.gameId, from, to: ud.idx });
                return true;
            }
            return false;
        } else if (ud.type === 'ludo') {
            onMoveAction({ gameId: ud.gameId, action: 'move', tokenIdx: ud.tokenIdx });
            return true;
        } else if (ud.type === 'carrom') {
            const localPt = entry.group.worldToLocal(hit.point.clone());
            const tx = localPt.x / 0.42;
            const ty = localPt.z / 0.42;
            const rawDx = tx - ud.sx;
            const rawDy = ty - ud.sy;
            const len = Math.hypot(rawDx, rawDy);
            if (len > 0.06) {
                const spd = 0.75 + carromPower * 2.35; // Clean predictable power from slider!
                const vx = (rawDx / len) * spd;
                const vy = (rawDy / len) * spd;
                onMoveAction({ gameId: ud.gameId, action: 'strike', sx: +carromStrikerX.toFixed(3), vx: +vx.toFixed(3), vy: +vy.toFixed(3) });
                return true;
            }
            return false;
        } else if (ud.type === 'draw') {
            onMoveAction({ gameId: ud.gameId, action: 'draw' });
            return true;
        }
        return false;
    }

    function updateCenterAim(useCenterDot) {
        if (!useCenterDot || !lastActiveGame || lastActiveGame.status !== 'playing') {
            currentAimHit = null;
            hoverRing.visible = false;
            carromAimLine.visible = false;
            if (lastAimLabel !== '') {
                lastAimLabel = '';
                if (onAimChange) onAimChange('');
            }
            return;
        }
        const entry = activeBoards.get(lastActiveGame.gameId);
        if (!entry || entry.hitboxes.length === 0) {
            currentAimHit = null;
            hoverRing.visible = false;
            carromAimLine.visible = false;
            if (lastAimLabel !== '') {
                lastAimLabel = '';
                if (onAimChange) onAimChange('');
            }
            return;
        }

        clickNdc.set(0, 0);
        clickRay.setFromCamera(clickNdc, camera);
        const hits = clickRay.intersectObjects(entry.hitboxes, false);
        if (hits.length === 0) {
            currentAimHit = null;
            hoverRing.visible = false;
            carromAimLine.visible = false;
            if (lastAimLabel !== '') {
                lastAimLabel = '';
                if (onAimChange) onAimChange('');
            }
            return;
        }

        const hit = hits[0];
        const ud = hit.object.userData;
        const lbl = describeHit(ud);
        currentAimHit = lbl ? hit : null;

        if (lbl) {
            if (ud.type === 'carrom') {
                hoverRing.visible = true;
                hoverRing.rotation.set(-Math.PI / 2, 0, 0);
                hoverRing.position.copy(hit.point).add(new THREE.Vector3(0, 0.015, 0));
                hoverRing.scale.setScalar(0.65);

                _strikerWorldPos.set(ud.sx * 0.42, 0.055, ud.sy * 0.42);
                entry.group.localToWorld(_strikerWorldPos);
                const posAttr = carromAimGeo.attributes.position;
                posAttr.setXYZ(0, _strikerWorldPos.x, _strikerWorldPos.y, _strikerWorldPos.z);
                posAttr.setXYZ(1, hit.point.x, _strikerWorldPos.y, hit.point.z);
                posAttr.needsUpdate = true;
                carromAimLine.visible = true;
            } else {
                carromAimLine.visible = false;
                hit.object.getWorldPosition(_aimWorldPos);
                hoverRing.visible = true;
                if (ud.type === 'c4') {
                    hoverRing.rotation.set(0, entry.group.rotation.y, 0);
                    hoverRing.position.set(_aimWorldPos.x, _aimWorldPos.y + 0.42, _aimWorldPos.z);
                    hoverRing.scale.setScalar(0.85);
                } else {
                    hoverRing.rotation.set(-Math.PI / 2, 0, 0);
                    hoverRing.position.set(_aimWorldPos.x, _aimWorldPos.y + 0.01, _aimWorldPos.z);
                    hoverRing.scale.setScalar(ud.type === 'ttt' ? 1.35 : 0.9);
                }
            }
        } else {
            hoverRing.visible = false;
            carromAimLine.visible = false;
        }

        if (lbl !== lastAimLabel) {
            lastAimLabel = lbl;
            if (onAimChange) onAimChange(lbl);
        }
    }

    function triggerCenterAimAction() {
        if (!currentAimHit) return false;
        return executeAimHit(currentAimHit);
    }

    function onDomPointerDown(e) {
        if (e.button !== 0) return;
        downPt = { x: e.clientX, y: e.clientY, t: performance.now() };
    }

    function onDomPointerUp(e) {
        if (!downPt || !lastActiveGame || lastActiveGame.status !== 'playing') return;
        const moved = Math.hypot(e.clientX - downPt.x, e.clientY - downPt.y);
        const dtMs = performance.now() - downPt.t;
        downPt = null;
        if (moved > 8 || dtMs > 450) return; // Was a camera drag, not a board click!

        // If aiming with the central dot, trigger the aimed 3D target immediately!
        if (currentAimHit) {
            executeAimHit(currentAimHit);
            return;
        }

        const entry = activeBoards.get(lastActiveGame.gameId);
        if (!entry || entry.hitboxes.length === 0) return;

        const rect = dom.getBoundingClientRect();
        clickNdc.set(
            ((e.clientX - rect.left) / rect.width) * 2 - 1,
            -((e.clientY - rect.top) / rect.height) * 2 + 1
        );
        clickRay.setFromCamera(clickNdc, camera);
        const hits = clickRay.intersectObjects(entry.hitboxes, false);
        if (hits.length > 0) executeAimHit(hits[0]);
    }

    dom.addEventListener('pointerdown', onDomPointerDown);
    dom.addEventListener('pointerup', onDomPointerUp);

    return {
        registerSeat,
        finalizeTables,
        syncGames,
        setCarromStrikerX,
        setCarromPower,
        updateCenterAim,
        triggerCenterAimAction,
        destroy() {
            dom.removeEventListener('pointerdown', onDomPointerDown);
            dom.removeEventListener('pointerup', onDomPointerUp);
            clearAllBoards();
            scene.remove(hoverRing);
            scene.remove(carromAimLine);
            scene.remove(rootGroup);
        }
    };
}
