// Tidehop Minimal Table Games UI (2P, 2-4P, 2-10P, 2-20P & 4-20P!)
// Games: Tic-Tac-Toe, Connect 4, Checkers, Ludo, Carrom, Cards (Crazy 8s), UNO, Mafia, Werewolf

const GAME_META = {
    ttt:      { name: 'Tic-Tac-Toe', ico: '❌', tag: '2P' },
    c4:       { name: 'Connect 4',   ico: '🔴', tag: '2P' },
    checkers: { name: 'Checkers',    ico: '♟️', tag: '2P' },
    ludo:     { name: 'Ludo',        ico: '🎲', tag: '2-4P' },
    carrom:   { name: 'Carrom',      ico: '🎯', tag: '2-4P' },
    cards:    { name: 'Cards',       ico: '♠️', tag: '2-10P' },
    uno:      { name: 'UNO',         ico: '🃏', tag: '2-20P' },
    mafia:    { name: 'Mafia',       ico: '🕵️', tag: '4-20P' },
    werewolf: { name: 'Werewolf',    ico: '🐺', tag: '4-20P' }
};

const UNO_COLORS = {
    R: { bg: '#d9483b', light: '#ff7b6e', name: 'Red' },
    Y: { bg: '#e6a825', light: '#ffd45e', name: 'Yellow' },
    G: { bg: '#3a8c53', light: '#67c282', name: 'Green' },
    B: { bg: '#2f6fc4', light: '#68a4f5', name: 'Blue' },
    W: { bg: '#2c2520', light: '#5a4e45', name: 'Wild' }
};

const SUIT_META = {
    S: { sym: '♠', col: '#241e1a', name: 'Spades' },
    H: { sym: '♥', col: '#c9382c', name: 'Hearts' },
    D: { sym: '♦', col: '#c9382c', name: 'Diamonds' },
    C: { sym: '♣', col: '#241e1a', name: 'Clubs' }
};

const LUDO_COLORS = ['#d9483b', '#2f6fc4', '#3a8c53', '#e6a825'];

// 52-cell Ludo outer track coordinates on a 15x15 grid (row, col)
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

function unoCardLabel(v) {
    if (v === 'S') return '⊘';
    if (v === 'R') return '⇄';
    if (v === 'W') return '★';
    return v;
}

function getTableIdFromSeat(seatId) {
    if (!seatId || typeof seatId !== 'string') return '';
    const clean = seatId.replace(/^SEAT_/, '');
    if (!clean.includes('table')) return '';
    return clean.replace(/_(s|seat|c|chair)?\d+$/i, '');
}

function roleBadgeText(role) {
    const map = {
        mafia: '🔫 Mafia', wolf: '🐺 Werewolf',
        doctor: '🩺 Doctor', guardian: '🛡️ Guardian',
        detective: '🔍 Detective', seer: '🔮 Seer',
        villager: '🏡 Villager'
    };
    return map[role] || role || 'Hidden';
}

function roleGuideText(role) {
    const map = {
        mafia: 'Night: Pick a target to eliminate. Day: Blend in & vote!',
        wolf: 'Night: Hunt a villager with your pack. Day: Hide your identity!',
        doctor: 'Night: Save 1 player from Mafia. Day: Vote out suspects!',
        guardian: 'Night: Protect 1 villager from wolves. Day: Vote out wolves!',
        detective: 'Night: Inspect 1 player to learn if they are Mafia.',
        seer: 'Night: Inspect 1 player to reveal if they are a Werewolf.',
        villager: 'Sleep at night. Day: Discuss & vote out the hidden threat!'
    };
    return map[role] || '';
}

export function createTableGamesController({ showToast, onSync3D, onCarromStrikerChange, onCarromPowerChange, onGameActive }) {
    let es = null;
    let roomGames = [];
    let activeGame = null;
    let currentSeat = null;
    let pickerOpen = false;
    let chkSelected = -1;
    let pendingWildIdx = -1;
    let activeUser = null;
    let carromSx = 0.0;
    let carromPower = 0.72;
    let hideSecretRole = false;
    let force2DBoard = false;
    let prevActiveGameId = '';

    // --- Minimal Scoped CSS ---
    if (!document.getElementById('tg-styles')) {
        const st = document.createElement('style');
        st.id = 'tg-styles';
        st.textContent = `
            #tgSeatPill {
                position: fixed; bottom: 24px; left: 50%; transform: translateX(-50%); z-index: 30;
                border: 1.5px solid rgba(140,90,60,0.28); background: rgba(255,248,238,0.94); color: #2f241c;
                padding: 9px 18px; border-radius: 999px; font-size: 0.86rem; font-weight: 800; cursor: pointer;
                box-shadow: 0 10px 28px rgba(34,24,16,0.24); backdrop-filter: blur(10px);
                transition: transform 0.12s ease, background 0.12s ease;
            }
            #tgSeatPill:hover { background: #fff; transform: translateX(-50%) translateY(-2px); }

            #tgPicker {
                position: fixed; top: 50%; left: 50%; transform: translate(-50%, -50%); z-index: 42;
                width: min(356px, calc(100vw - 20px)); max-height: calc(100vh - 40px); overflow-y: auto;
                background: rgba(255,250,242,0.96); border: 1px solid rgba(140,90,60,0.24);
                border-radius: 20px; padding: 14px; box-shadow: 0 22px 54px rgba(30,20,12,0.30);
                backdrop-filter: blur(14px); color: #2f241c;
            }
            .tg-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 8px; gap: 6px; }
            .tg-title { font-size: 0.90rem; font-weight: 800; display: flex; align-items: center; gap: 5px; }
            .tg-x {
                width: 26px; height: 26px; border-radius: 50%; border: none; flex-shrink: 0;
                background: rgba(140,90,60,0.12); color: #2f241c; font-weight: 800; cursor: pointer;
            }
            .tg-grid3 { display: grid; grid-template-columns: repeat(3, 1fr); gap: 7px; }
            .tg-pick-btn {
                display: flex; flex-direction: column; align-items: center; gap: 3px;
                padding: 10px 4px; border-radius: 13px; border: 1px solid rgba(140,90,60,0.18);
                background: #fff; color: #2f241c; cursor: pointer; transition: transform 0.12s ease, border-color 0.12s ease;
            }
            .tg-pick-btn:hover { transform: translateY(-2px); border-color: #3e6b48; }
            .tg-pick-ico { font-size: 1.32rem; line-height: 1; }
            .tg-pick-name { font-size: 0.72rem; font-weight: 800; }
            .tg-pick-tag {
                font-size: 0.58rem; font-weight: 800; padding: 1px 6px; border-radius: 999px;
                background: rgba(62,107,72,0.12); color: #3e6b48;
            }
            .tg-open-list { margin-top: 10px; padding-top: 9px; border-top: 1px solid rgba(140,90,60,0.14); display: flex; flex-direction: column; gap: 5px; }
            .tg-open-lbl { font-size: 0.64rem; font-weight: 800; text-transform: uppercase; letter-spacing: 0.06em; color: #6f5b4b; }
            .tg-open-row {
                display: flex; align-items: center; justify-content: space-between; gap: 6px;
                padding: 6px 9px; border-radius: 10px; background: rgba(62,107,72,0.08); font-size: 0.74rem; font-weight: 700;
            }
            .tg-mini {
                border: none; border-radius: 8px; padding: 5px 10px;
                background: #3e6b48; color: #fff; font-size: 0.72rem; font-weight: 800; cursor: pointer;
            }
            .tg-mini:hover { background: #32583b; }
            .tg-mini:disabled { opacity: 0.45; cursor: not-allowed; }
            .tg-mini-sec { background: rgba(140,90,60,0.15); color: #2f241c; }
            .tg-mini-sec:hover { background: rgba(140,90,60,0.24); }

            /* Compact Board Overlay (2D fallback & Mafia/Werewolf) */
            #tgBoardOverlay {
                position: fixed; bottom: 18px; left: 50%; transform: translateX(-50%); z-index: 38;
                width: min(344px, calc(100vw - 18px)); max-height: calc(100vh - 36px); overflow-y: auto;
                background: rgba(255,250,242,0.94); border: 1px solid rgba(140,90,60,0.24);
                border-radius: 20px; padding: 12px; box-shadow: 0 20px 50px rgba(26,18,12,0.32);
                backdrop-filter: blur(14px); color: #2f241c;
            }
            #tgBoardOverlay.tg-dock-left {
                left: 16px; transform: none; width: min(296px, calc(100vw - 32px));
            }
            /* Ultra-Minimal 3D Tabletop HUD Strip (keeps 1st-person 3D board 100% visible!) */
            #tg3dTopPill {
                position: fixed; top: 14px; left: 50%; transform: translateX(-50%); z-index: 38;
                display: flex; align-items: center; gap: 8px; flex-wrap: wrap; justify-content: center;
                max-width: calc(100vw - 130px); padding: 6px 12px; border-radius: 999px;
                background: rgba(255,250,242,0.92); border: 1px solid rgba(140,90,60,0.22);
                box-shadow: 0 8px 24px rgba(26,18,12,0.22); backdrop-filter: blur(10px);
                color: #2f241c; font-size: 0.78rem; font-weight: 800;
            }
            #tg3dBotBar {
                position: fixed; bottom: 18px; left: 50%; transform: translateX(-50%); z-index: 38;
                display: flex; align-items: center; gap: 10px; flex-wrap: wrap; justify-content: center;
                max-width: calc(100vw - 24px); padding: 8px 14px; border-radius: 999px;
                background: rgba(255,250,242,0.92); border: 1px solid rgba(140,90,60,0.22);
                box-shadow: 0 10px 28px rgba(26,18,12,0.24); backdrop-filter: blur(10px);
                color: #2f241c; font-size: 0.76rem; font-weight: 800;
            }
            .tg-turn-pill {
                font-size: 0.68rem; font-weight: 800; padding: 3px 8px; border-radius: 999px;
                background: rgba(140,90,60,0.12); color: #6f5b4b; white-space: nowrap;
            }
            .tg-turn-pill.mine { background: #3e6b48; color: #fff; }
            .tg-turn-pill.win  { background: #e9a23b; color: #2f241c; }
            .tg-note { font-size: 0.72rem; font-weight: 700; color: #6f5b4b; text-align: center; margin: 4px 0 6px; }
            .tg-foot { display: flex; gap: 6px; margin-top: 8px; justify-content: center; flex-wrap: wrap; }
            .tg-score-bar { display: flex; gap: 5px; flex-wrap: wrap; justify-content: center; margin-bottom: 6px; }
            .tg-score-chip {
                font-size: 0.68rem; font-weight: 800; padding: 2px 8px; border-radius: 999px;
                background: rgba(140,90,60,0.10); color: #2f241c; display: inline-flex; align-items: center; gap: 4px;
            }
            .tg-score-chip.turn { background: #3e6b48; color: #fff; }

            /* Tic-Tac-Toe */
            .tg-ttt { display: grid; grid-template-columns: repeat(3, 1fr); gap: 7px; max-width: 220px; margin: 4px auto; }
            .tg-ttt-cell {
                aspect-ratio: 1; border-radius: 13px; border: 1.5px solid rgba(140,90,60,0.20);
                background: #fff; font-size: 1.7rem; font-weight: 900; cursor: pointer;
                display: flex; align-items: center; justify-content: center;
            }
            .tg-ttt-cell.p1 { color: #d9483b; }
            .tg-ttt-cell.p2 { color: #2f6fc4; }
            .tg-ttt-cell.win { background: rgba(233,162,59,0.28); border-color: #e9a23b; }

            /* Connect 4 */
            .tg-c4 { display: grid; grid-template-columns: repeat(7, 1fr); gap: 4px; background: #2f5b84; padding: 7px; border-radius: 14px; }
            .tg-c4-cell { aspect-ratio: 1; border-radius: 50%; border: none; padding: 0; background: rgba(255,248,238,0.88); cursor: pointer; }
            .tg-c4-cell.p1 { background: radial-gradient(circle at 35% 32%, #ff7b6e, #d9483b); }
            .tg-c4-cell.p2 { background: radial-gradient(circle at 35% 32%, #ffe07d, #e6a825); }
            .tg-c4-cell.win { box-shadow: 0 0 0 2.5px #fff, 0 0 10px #ffd447; }

            /* Checkers */
            .tg-chk {
                display: grid; grid-template-columns: repeat(8, 1fr); border-radius: 10px; overflow: hidden;
                border: 2px solid #5c3d2e; aspect-ratio: 1; width: 100%; max-width: 272px; margin: 0 auto;
            }
            .tg-chk-sq { border: none; padding: 0; display: flex; align-items: center; justify-content: center; cursor: pointer; }
            .tg-chk-sq.light { background: #f3e1c3; }
            .tg-chk-sq.dark  { background: #7d5338; }
            .tg-chk-sq.sel   { box-shadow: inset 0 0 0 3px #ffd447; }
            .tg-chk-sq.hint::after { content: ''; width: 9px; height: 9px; border-radius: 50%; background: rgba(255,212,71,0.9); }
            .tg-chk-pc { width: 74%; height: 74%; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 0.65rem; }
            .tg-chk-pc.p1 { background: radial-gradient(circle at 35% 30%, #ff7b6e, #b9382c); border: 1.5px solid #ffd4c9; color: #fff; }
            .tg-chk-pc.p2 { background: radial-gradient(circle at 35% 30%, #524a44, #221d1a); border: 1.5px solid #b5a99f; color: #ffd447; }

            /* Ludo & Carrom Canvases */
            .tg-canvas-wrap { display: flex; flex-direction: column; align-items: center; gap: 6px; }
            .tg-canvas {
                width: 292px; height: 292px; border-radius: 14px; touch-action: none;
                box-shadow: 0 6px 18px rgba(34,24,16,0.22); cursor: pointer;
            }
            .tg-slider-row { width: 100%; display: flex; align-items: center; gap: 8px; font-size: 0.70rem; font-weight: 800; color: #6f5b4b; }
            .tg-slider-row input { flex: 1; accent-color: #3e6b48; }

            /* Mafia / Werewolf */
            .sd-role-card {
                display: flex; align-items: center; justify-content: space-between;
                padding: 8px 11px; border-radius: 12px; background: rgba(47,36,28,0.08);
                margin-bottom: 6px; font-size: 0.78rem; font-weight: 800;
            }
            .sd-clue {
                padding: 6px 10px; border-radius: 10px; background: rgba(47,111,196,0.14); color: #1d4e89;
                font-size: 0.74rem; font-weight: 800; text-align: center; margin-bottom: 6px;
            }
            .sd-list { display: flex; flex-direction: column; gap: 5px; max-height: 220px; overflow-y: auto; }
            .sd-row {
                display: flex; align-items: center; justify-content: space-between; gap: 6px;
                padding: 6px 10px; border-radius: 11px; background: #fff; border: 1px solid rgba(140,90,60,0.15);
                font-size: 0.76rem; font-weight: 700;
            }
            .sd-row.dead { opacity: 0.50; text-decoration: line-through; background: rgba(140,90,60,0.06); }

            /* Minimal Transparent Card Overlay (UNO & Classic Cards!) */
            #tgCardOverlay {
                position: fixed; inset: 0; z-index: 38; pointer-events: none;
                display: flex; flex-direction: column; justify-content: space-between; align-items: center;
                padding: 14px 12px 16px;
            }
            .uno-top-bar {
                pointer-events: auto; display: flex; align-items: center; gap: 6px; flex-wrap: wrap; justify-content: center;
                max-width: calc(100vw - 130px); padding: 6px 10px; border-radius: 999px;
                background: rgba(255,250,242,0.92); border: 1px solid rgba(140,90,60,0.22);
                box-shadow: 0 8px 24px rgba(26,18,12,0.22); backdrop-filter: blur(10px);
            }
            .uno-pl-chip {
                font-size: 0.72rem; font-weight: 800; padding: 3px 9px; border-radius: 999px;
                background: rgba(140,90,60,0.10); color: #2f241c; display: inline-flex; align-items: center; gap: 4px;
            }
            .uno-pl-chip.turn { background: #3e6b48; color: #fff; }
            .uno-pl-chip.uno-warn { outline: 2px solid #e9a23b; }
            .uno-center-tray {
                pointer-events: auto; display: flex; flex-direction: column; align-items: center; gap: 6px;
                padding: 10px 14px; border-radius: 20px; background: rgba(255,250,242,0.90);
                border: 1px solid rgba(140,90,60,0.22); box-shadow: 0 14px 36px rgba(26,18,12,0.26); backdrop-filter: blur(12px);
            }
            .uno-piles { display: flex; align-items: center; gap: 14px; }
            .uno-card {
                width: 54px; height: 78px; border-radius: 10px; border: 2.5px solid #fff;
                color: #fff; font-weight: 900; font-size: 1.2rem;
                display: flex; flex-direction: column; align-items: center; justify-content: center;
                box-shadow: 0 5px 14px rgba(20,14,10,0.26); cursor: pointer; flex-shrink: 0;
                transition: transform 0.12s ease, opacity 0.12s ease;
            }
            .uno-card-sm { width: 46px; height: 68px; font-size: 1.02rem; }
            .uno-card.classic { background: #fffdf9; border: 2px solid rgba(140,90,60,0.28); }
            .uno-card.deck { background: linear-gradient(135deg, #2f241c, #523d2e); font-size: 0.70rem; color: #fff; }
            .uno-card.playable:hover { transform: translateY(-10px) scale(1.06); }
            .uno-card.dim { opacity: 0.45; cursor: not-allowed; }
            .uno-col-dot { width: 14px; height: 14px; border-radius: 50%; border: 2px solid #fff; box-shadow: 0 1px 4px rgba(0,0,0,0.3); }
            .uno-hand-wrap { pointer-events: auto; max-width: min(680px, calc(100vw - 20px)); display: flex; flex-direction: column; align-items: center; gap: 6px; }
            .uno-wild-bar {
                display: flex; gap: 8px; padding: 6px 12px; border-radius: 999px;
                background: rgba(255,250,242,0.96); border: 1px solid rgba(140,90,60,0.24);
                box-shadow: 0 8px 22px rgba(20,14,10,0.26);
            }
            .uno-wild-dot {
                width: 28px; height: 28px; border-radius: 50%; border: 2.5px solid #fff; cursor: pointer;
                display: flex; align-items: center; justify-content: center; font-size: 0.95rem; font-weight: 900;
                box-shadow: 0 2px 6px rgba(0,0,0,0.24);
            }
            .uno-hand {
                display: flex; gap: 5px; overflow-x: auto; max-width: 100%;
                padding: 12px 10px 6px; border-radius: 18px;
                background: rgba(255,250,242,0.88); border: 1px solid rgba(140,90,60,0.22);
                box-shadow: 0 12px 32px rgba(20,14,10,0.25); backdrop-filter: blur(12px);
            }
            .tg-hidden { display: none !important; }
        `;
        document.head.appendChild(st);
    }

    const seatPill = document.createElement('button');
    seatPill.id = 'tgSeatPill'; seatPill.type = 'button'; seatPill.className = 'tg-hidden';
    document.body.appendChild(seatPill);

    const pickerEl = document.createElement('div');
    pickerEl.id = 'tgPicker'; pickerEl.className = 'tg-hidden';
    document.body.appendChild(pickerEl);

    const boardEl = document.createElement('div');
    boardEl.id = 'tgBoardOverlay'; boardEl.className = 'tg-hidden';
    document.body.appendChild(boardEl);

    const cardEl = document.createElement('div');
    cardEl.id = 'tgCardOverlay'; cardEl.className = 'tg-hidden';
    document.body.appendChild(cardEl);

    const top3dEl = document.createElement('div');
    top3dEl.id = 'tg3dTopPill'; top3dEl.className = 'tg-hidden';
    document.body.appendChild(top3dEl);

    const bot3dEl = document.createElement('div');
    bot3dEl.id = 'tg3dBotBar'; bot3dEl.className = 'tg-hidden';
    document.body.appendChild(bot3dEl);

    async function postGame(url, body) {
        try {
            const b = body || {};
            const r = await fetch(url, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(b)
            });
            const data = await r.json();
            if (!r.ok || !data.ok) {
                if (showToast && data && data.error) showToast(data.error);
            } else if (window.__tidehopAudio) {
                const au = window.__tidehopAudio;
                if (url.endsWith('/move')) {
                    if (b.action === 'roll') au.playGameSfx('dice');
                    else if (b.action === 'strike') au.playGameSfx('carrom');
                    else if (b.action === 'play' || b.action === 'draw' || b.action === 'uno') au.playGameSfx('card');
                    else if (typeof b.col === 'number') au.playGameSfx('drop');
                    else au.playGameSfx('piece');
                } else if (url.endsWith('/start') || url.endsWith('/join') || url.endsWith('/rematch')) {
                    au.playGameSfx('turn');
                }
            }
            return data;
        } catch (_) {
            if (showToast) showToast('Game connection error.');
            return { ok: false };
        }
    }

    function openPicker() {
        if (!activeUser) return;
        if (document.pointerLockElement) document.exitPointerLock?.();
        pickerOpen = true;
        renderAll();
    }

    function closePicker() { pickerOpen = false; renderAll(); }

    seatPill.addEventListener('click', () => {
        if (!currentSeat) return;
        const tGame = roomGames.find((g) => g.tableId === currentSeat.tableId && g.status === 'waiting' && g.playerCount < g.maxPlayers);
        if (tGame) postGame('/api/games/join', { gameId: tGame.gameId });
        else openPicker();
    });

    function getCheckersLegalTargets(g, from) {
        const targets = [];
        if (from < 0) return targets;
        const pIdx = g.myIdx, pc = g.board[from], isKing = (pc === 2 || pc === 4);
        const r = Math.floor(from / 8), c = from % 8;
        for (const [dr, dc] of [[-1,-1],[-1,1],[1,-1],[1,1]]) {
            if (!isKing) { if (pIdx === 0 && dr > 0) continue; if (pIdx === 1 && dr < 0) continue; }
            const r1 = r + dr, c1 = c + dc;
            if (r1 >= 0 && r1 < 8 && c1 >= 0 && c1 < 8 && g.board[r1 * 8 + c1] === 0 && g.mustFrom < 0) targets.push(r1 * 8 + c1);
            const r2 = r + 2 * dr, c2 = c + 2 * dc;
            if (r2 >= 0 && r2 < 8 && c2 >= 0 && c2 < 8 && g.board[r2 * 8 + c2] === 0) {
                const mid = g.board[r1 * 8 + c1];
                const isOpp = (pIdx === 0) ? (mid === 3 || mid === 4) : (mid === 1 || mid === 2);
                if (isOpp) targets.push(r2 * 8 + c2);
            }
        }
        return targets;
    }

    function renderPicker() {
        if (!pickerOpen || activeGame) { pickerEl.classList.add('tg-hidden'); return; }
        pickerEl.classList.remove('tg-hidden');
        const tableId = (currentSeat && currentSeat.tableId) ? currentSeat.tableId : 'open';
        const openWaiting = roomGames.filter((g) => g.status === 'waiting' && g.playerCount < g.maxPlayers);

        pickerEl.innerHTML = `
            <div class="tg-head">
                <div class="tg-title">&#127918; Pick a Game</div>
                <button type="button" class="tg-x" id="tgClosePicker">&times;</button>
            </div>
            <div class="tg-grid3">
                ${Object.entries(GAME_META).map(([k, m]) => `
                    <button type="button" class="tg-pick-btn" data-type="${k}">
                        <span class="tg-pick-ico">${m.ico}</span>
                        <span class="tg-pick-name">${m.name}</span>
                        <span class="tg-pick-tag">${m.tag}</span>
                    </button>
                `).join('')}
            </div>
            ${openWaiting.length ? `
                <div class="tg-open-list">
                    <div class="tg-open-lbl">Open Games in Server</div>
                    ${openWaiting.map((g) => {
                        const m = GAME_META[g.gameType] || { ico: '🎮', name: g.gameType };
                        return `
                            <div class="tg-open-row">
                                <span>${m.ico} ${m.name} · ${g.hostName} (${g.playerCount}/${g.maxPlayers})</span>
                                <button type="button" class="tg-mini" data-join="${g.gameId}">Join</button>
                            </div>
                        `;
                    }).join('')}
                </div>
            ` : ''}
        `;

        pickerEl.querySelector('#tgClosePicker')?.addEventListener('click', closePicker);
        pickerEl.querySelectorAll('[data-type]').forEach((btn) => {
            btn.addEventListener('click', async () => {
                const gt = btn.dataset.type;
                closePicker();
                await postGame('/api/games/create', { tableId, gameType: gt });
            });
        });
        pickerEl.querySelectorAll('[data-join]').forEach((btn) => {
            btn.addEventListener('click', async () => {
                const gid = btn.dataset.join;
                closePicker();
                await postGame('/api/games/join', { gameId: gid });
            });
        });
    }

    // --- Ludo Canvas Renderer & Token Click ---
    function mountLudoCanvas(canvas, g, isMyTurn) {
        const ctx = canvas.getContext('2d');
        const W = canvas.width, cell = W / 15;
        ctx.clearRect(0, 0, W, W);

        // Cream background
        ctx.fillStyle = '#fff9ee';
        ctx.fillRect(0, 0, W, W);

        // 4 colored yards
        const yardRects = [[0,0],[0,9],[9,9],[9,0]];
        yardRects.forEach(([r, c], i) => {
            ctx.fillStyle = LUDO_COLORS[i];
            ctx.fillRect(c * cell, r * cell, 6 * cell, 6 * cell);
            ctx.fillStyle = '#fff9ee';
            ctx.fillRect((c + 1) * cell, (r + 1) * cell, 4 * cell, 4 * cell);
        });

        // Home stretches
        LUDO_HOME_PATHS.forEach((path, i) => {
            ctx.fillStyle = LUDO_COLORS[i];
            path.forEach(([r, c]) => ctx.fillRect(c * cell, r * cell, cell, cell));
        });

        // Center triangle finish
        ctx.fillStyle = '#ffd447';
        ctx.fillRect(6 * cell, 6 * cell, 3 * cell, 3 * cell);

        // Grid lines for track
        ctx.strokeStyle = 'rgba(47,36,28,0.22)';
        ctx.lineWidth = 1;
        LUDO_TRACK.forEach(([r, c], idx) => {
            if ([0, 8, 13, 21, 26, 34, 39, 47].includes(idx)) {
                ctx.fillStyle = 'rgba(233,162,59,0.26)';
                ctx.fillRect(c * cell, r * cell, cell, cell);
            }
            ctx.strokeRect(c * cell, r * cell, cell, cell);
        });

        // Draw tokens & track hitboxes for clickable tokens
        const hitboxes = [];
        g.players.forEach((pl, pIdx) => {
            const col = LUDO_COLORS[pIdx % 4];
            (pl.tokens || []).forEach((prog, tIdx) => {
                let rc = LUDO_YARDS[pIdx % 4][tIdx];
                if (prog >= 0 && prog <= 50) rc = LUDO_TRACK[(pIdx * 13 + prog) % 52];
                else if (prog >= 51 && prog <= 56) rc = LUDO_HOME_PATHS[pIdx % 4][Math.min(5, prog - 51)];
                const cx = (rc[1] + 0.5) * cell + (tIdx % 2 === 0 ? -2 : 2);
                const cy = (rc[0] + 0.5) * cell + (tIdx < 2 ? -2 : 2);

                const canMove = isMyTurn && pIdx === g.myIdx && g.rolled
                    && ((prog === -1 && g.dice === 6) || (prog >= 0 && prog < 56 && prog + g.dice <= 56));

                if (canMove) {
                    ctx.beginPath();
                    ctx.arc(cx, cy, cell * 0.48, 0, Math.PI * 2);
                    ctx.fillStyle = 'rgba(255,212,71,0.55)';
                    ctx.fill();
                    hitboxes.push({ cx, cy, tIdx });
                }

                ctx.beginPath();
                ctx.arc(cx, cy, cell * 0.34, 0, Math.PI * 2);
                ctx.fillStyle = col;
                ctx.fill();
                ctx.lineWidth = canMove ? 2.5 : 1.5;
                ctx.strokeStyle = '#ffffff';
                ctx.stroke();
            });
        });

        canvas.onclick = (e) => {
            if (!isMyTurn || !g.rolled || hitboxes.length === 0) return;
            const rect = canvas.getBoundingClientRect();
            const x = ((e.clientX - rect.left) / rect.width) * W;
            const y = ((e.clientY - rect.top) / rect.height) * W;
            let best = null, bestD = 26;
            for (const hb of hitboxes) {
                const d = Math.hypot(x - hb.cx, y - hb.cy);
                if (d < bestD) { bestD = d; best = hb; }
            }
            if (best) postGame('/api/games/move', { gameId: g.gameId, action: 'move', tokenIdx: best.tIdx });
        };
    }

    // --- Carrom Interactive Canvas & Slingshot Aiming ---
    function mountCarromCanvas(canvas, g, isMyTurn) {
        const ctx = canvas.getContext('2d');
        const W = canvas.width;
        const toPx = (v) => (v * 0.5 + 0.5) * W;

        let aiming = false;
        let aimEnd = { x: 0, y: 0 };

        function getStrikerBoardPos() {
            const p = g.myIdx;
            if (p === 0) return { x: carromSx, y: 0.72 };
            if (p === 1) return { x: -carromSx, y: -0.72 };
            if (p === 2) return { x: -0.72, y: carromSx };
            return { x: 0.72, y: -carromSx };
        }

        function drawBoard() {
            ctx.clearRect(0, 0, W, W);
            // Wooden frame
            ctx.fillStyle = '#5c3a21';
            ctx.fillRect(0, 0, W, W);
            const pad = W * 0.04;
            ctx.fillStyle = '#f5dfb8';
            ctx.fillRect(pad, pad, W - pad * 2, W - pad * 2);

            // Center circle & baselines
            ctx.strokeStyle = 'rgba(140,70,40,0.45)';
            ctx.lineWidth = 1.5;
            ctx.beginPath(); ctx.arc(W / 2, W / 2, W * 0.14, 0, Math.PI * 2); ctx.stroke();
            ctx.beginPath(); ctx.arc(W / 2, W / 2, W * 0.04, 0, Math.PI * 2); ctx.stroke();
            ctx.strokeRect(W * 0.18, W * 0.13, W * 0.64, W * 0.04);
            ctx.strokeRect(W * 0.18, W * 0.83, W * 0.64, W * 0.04);
            ctx.strokeRect(W * 0.13, W * 0.18, W * 0.04, W * 0.64);
            ctx.strokeRect(W * 0.83, W * 0.18, W * 0.04, W * 0.64);

            // 4 corner pockets
            [[-0.89,-0.89],[0.89,-0.89],[-0.89,0.89],[0.89,0.89]].forEach(([px, py]) => {
                ctx.beginPath();
                ctx.arc(toPx(px), toPx(py), W * 0.052, 0, Math.PI * 2);
                ctx.fillStyle = '#241911';
                ctx.fill();
            });

            // Coins
            (g.coins || []).forEach((c) => {
                if (c.p) return;
                ctx.beginPath();
                ctx.arc(toPx(c.x), toPx(c.y), W * 0.028, 0, Math.PI * 2);
                ctx.fillStyle = c.k === 2 ? '#d93848' : (c.k === 0 ? '#fffdf8' : '#2a2420');
                ctx.fill();
                ctx.lineWidth = 1.5;
                ctx.strokeStyle = c.k === 0 ? '#b89b72' : '#f0e2cc';
                ctx.stroke();
            });

            // Striker when it's your turn
            if (isMyTurn && g.status === 'playing') {
                const sp = getStrikerBoardPos();
                const sxPx = toPx(sp.x), syPx = toPx(sp.y);
                if (aiming) {
                    const dx = sxPx - aimEnd.x, dy = syPx - aimEnd.y;
                    ctx.beginPath();
                    ctx.setLineDash([4, 4]);
                    ctx.moveTo(sxPx, syPx);
                    ctx.lineTo(sxPx + dx * 1.4, syPx + dy * 1.4);
                    ctx.strokeStyle = '#3e6b48';
                    ctx.lineWidth = 2.5;
                    ctx.stroke();
                    ctx.setLineDash([]);
                }
                ctx.beginPath();
                ctx.arc(sxPx, syPx, W * 0.036, 0, Math.PI * 2);
                ctx.fillStyle = '#ffd447';
                ctx.fill();
                ctx.lineWidth = 2;
                ctx.strokeStyle = '#3e6b48';
                ctx.stroke();
            }
        }

        drawBoard();
        canvas._redrawCarrom = drawBoard;

        canvas.onpointerdown = (e) => {
            if (!isMyTurn || g.status !== 'playing') return;
            e.preventDefault();
            canvas.setPointerCapture?.(e.pointerId);
            const rect = canvas.getBoundingClientRect();
            aiming = true;
            aimEnd = { x: ((e.clientX - rect.left) / rect.width) * W, y: ((e.clientY - rect.top) / rect.height) * W };
            drawBoard();
        };
        canvas.onpointermove = (e) => {
            if (!aiming) return;
            const rect = canvas.getBoundingClientRect();
            aimEnd = { x: ((e.clientX - rect.left) / rect.width) * W, y: ((e.clientY - rect.top) / rect.height) * W };
            drawBoard();
        };
        canvas.onpointerup = () => {
            if (!aiming) return;
            aiming = false;
            const sp = getStrikerBoardPos();
            const sxPx = toPx(sp.x), syPx = toPx(sp.y);
            const dx = (sxPx - aimEnd.x) / (W * 0.22);
            const dy = (syPx - aimEnd.y) / (W * 0.22);
            drawBoard();
            if (Math.hypot(dx, dy) > 0.12) {
                postGame('/api/games/move', { gameId: g.gameId, action: 'strike', sx: +carromSx.toFixed(3), vx: +dx.toFixed(3), vy: +dy.toFixed(3) });
            }
        };
    }

    // --- Board Overlay (2P, Ludo, Carrom, Mafia & Werewolf) ---
    function renderBoardOverlay(g) {
        cardEl.classList.add('tg-hidden');
        boardEl.classList.remove('tg-hidden');
        const m = GAME_META[g.gameType] || { ico: '🎮', name: g.gameType };
        const isHost = (g.myIdx === 0);
        const isMyTurn = (g.status === 'playing' && g.turnIdx === g.myIdx);
        const isSD = (g.gameType === 'mafia' || g.gameType === 'werewolf');
        const turnName = g.players[g.turnIdx] ? g.players[g.turnIdx].name : '...';

        let pillText = `Waiting (${g.players.length}/${g.maxPlayers})`;
        let pillCls = '';
        if (g.status === 'playing') {
            if (isSD) {
                pillText = (g.phase === 'night' ? '🌙 Night ' : '☀️ Day ') + (g.round || 1);
                pillCls = g.phase === 'day' ? 'mine' : '';
            } else {
                pillText = isMyTurn ? 'Your Turn' : (turnName + "'s Turn");
                pillCls = isMyTurn ? 'mine' : '';
            }
        } else if (g.status === 'finished') {
            pillText = g.isDraw ? 'Draw!' : (isSD ? (g.winnerTeam === 'town' ? 'Town Wins!' : 'Evil Wins!') : (g.winnerId === activeUser?.id ? 'You Win!' : 'Game Over'));
            pillCls = 'win';
        }

        let bodyHtml = '';
        if (g.status === 'waiting') {
            bodyHtml = `
                <div style="text-align:center;padding:12px 6px;font-size:0.80rem;color:#6f5b4b;font-weight:700;">
                    <div class="tg-score-bar">${g.players.map((p) => `<span class="tg-score-chip">${p.name}</span>`).join('')}</div>
                    Need ${g.minPlayers}–${g.maxPlayers} players to play ${m.name}.
                    <div class="tg-foot">
                        ${isHost && g.maxPlayers > 2 ? `<button type="button" class="tg-mini" id="tgStartMulti" ${g.players.length < g.minPlayers ? 'disabled' : ''}>Start ${m.name} (${g.players.length})</button>` : ''}
                    </div>
                </div>`;
        } else if (g.gameType === 'ttt') {
            const winSet = new Set(g.winCells || []);
            bodyHtml = `<div class="tg-ttt">${g.board.map((v, idx) => `
                <button type="button" class="tg-ttt-cell ${v === 1 ? 'p1' : (v === 2 ? 'p2' : '')} ${winSet.has(idx) ? 'win' : ''}"
                    data-ttt="${idx}" ${(!isMyTurn || v !== 0) ? 'disabled' : ''}>${v === 1 ? '✕' : (v === 2 ? '○' : '')}</button>
            `).join('')}</div>`;
        } else if (g.gameType === 'c4') {
            const winSet = new Set(g.winCells || []);
            bodyHtml = `<div class="tg-c4">${g.board.map((v, idx) => `
                <button type="button" class="tg-c4-cell ${v === 1 ? 'p1' : (v === 2 ? 'p2' : '')} ${winSet.has(idx) ? 'win' : ''}" data-c4col="${idx % 7}"></button>
            `).join('')}</div>`;
        } else if (g.gameType === 'checkers') {
            if (g.mustFrom >= 0 && isMyTurn) chkSelected = g.mustFrom;
            const legal = isMyTurn ? new Set(getCheckersLegalTargets(g, chkSelected)) : new Set();
            bodyHtml = `<div class="tg-chk">${g.board.map((v, idx) => {
                const dark = ((Math.floor(idx / 8) + (idx % 8)) % 2 === 1);
                let pcHtml = '';
                if (v === 1 || v === 2) pcHtml = `<span class="tg-chk-pc p1">${v === 2 ? '👑' : ''}</span>`;
                else if (v === 3 || v === 4) pcHtml = `<span class="tg-chk-pc p2">${v === 4 ? '👑' : ''}</span>`;
                return `<button type="button" class="tg-chk-sq ${dark ? 'dark' : 'light'} ${chkSelected === idx ? 'sel' : ''} ${legal.has(idx) ? 'hint' : ''}" data-chk="${idx}">${pcHtml}</button>`;
            }).join('')}</div>`;
        } else if (g.gameType === 'ludo') {
            bodyHtml = `
                <div class="tg-score-bar">${g.players.map((p, i) => `<span class="tg-score-chip ${i === g.turnIdx ? 'turn' : ''}"><span style="width:8px;height:8px;border-radius:50%;background:${LUDO_COLORS[i % 4]};"></span>${p.name}</span>`).join('')}</div>
                <div class="tg-canvas-wrap">
                    <canvas id="ludoCanvas" class="tg-canvas" width="300" height="300"></canvas>
                    <div style="display:flex;align-items:center;gap:10px;">
                        <button type="button" class="tg-mini" id="ludoRollBtn" ${(!isMyTurn || g.rolled || g.status !== 'playing') ? 'disabled' : ''}>🎲 Roll Dice</button>
                        ${g.dice ? `<span style="font-size:0.92rem;font-weight:900;">Rolled: ${g.dice}</span>` : ''}
                    </div>
                </div>`;
        } else if (g.gameType === 'carrom') {
            bodyHtml = `
                <div class="tg-score-bar">${g.players.map((p, i) => `<span class="tg-score-chip ${i === g.turnIdx ? 'turn' : ''}">${p.name}: ${p.score || 0}</span>`).join('')}</div>
                <div class="tg-canvas-wrap">
                    <canvas id="carromCanvas" class="tg-canvas" width="300" height="300"></canvas>
                    ${isMyTurn && g.status === 'playing' ? `
                        <div class="tg-slider-row">
                            <span>Striker</span>
                            <input type="range" id="carromSlide" min="-0.60" max="0.60" step="0.02" value="${carromSx}" />
                        </div>
                        <div style="font-size:0.68rem;color:#6f5b4b;font-weight:700;">Drag back on board &amp; release to shoot!</div>
                    ` : ''}
                </div>`;
        } else if (isSD) {
            const me = g.players[g.myIdx] || {};
            const canActNight = (g.phase === 'night' && me.alive && me.role && me.role !== 'villager' && !me.acted);
            const canVoteDay  = (g.phase === 'day' && me.alive && !me.voted);
            const actLabel = (me.role === 'doctor' || me.role === 'guardian') ? 'Save' : ((me.role === 'detective' || me.role === 'seer') ? 'Inspect' : 'Target');
            bodyHtml = `
                <div class="sd-role-card">
                    <span>Your Role: ${hideSecretRole ? '🙈 Hidden' : roleBadgeText(me.role)}</span>
                    <button type="button" class="tg-mini tg-mini-sec" id="sdToggleRole">${hideSecretRole ? 'Peek' : 'Hide'}</button>
                </div>
                ${!hideSecretRole && me.role ? `<div class="tg-note" style="margin:0 0 6px;font-size:0.68rem;">${roleGuideText(me.role)}</div>` : ''}
                ${g.myClue ? `<div class="sd-clue">🔮 ${g.myClue}</div>` : ''}
                <div class="sd-list">
                    ${g.players.map((pl) => `
                        <div class="sd-row ${pl.alive ? '' : 'dead'}">
                            <span>${pl.alive ? '🟢' : '💀'} ${pl.name} ${pl.role ? `<small style="opacity:0.7;">(${roleBadgeText(pl.role)})</small>` : ''}${g.phase === 'day' && pl.votes > 0 ? ` <b style="color:#d9483b;">(${pl.votes}v)</b>` : ''}</span>
                            ${pl.alive && canActNight ? `<button type="button" class="tg-mini" data-sdnight="${pl.id}">${actLabel}</button>` : ''}
                            ${pl.alive && canVoteDay  ? `<button type="button" class="tg-mini" data-sdvote="${pl.id}">Vote</button>` : ''}
                            ${pl.alive && g.phase === 'day' && pl.voted ? `<span style="font-size:0.66rem;color:#3e6b48;">✓ Voted</span>` : ''}
                        </div>
                    `).join('')}
                </div>
                ${isHost && g.status === 'playing' ? `<div class="tg-foot"><button type="button" class="tg-mini tg-mini-sec" id="sdAdvanceBtn">Host: Resolve ${g.phase === 'night' ? 'Night' : 'Vote'}</button></div>` : ''}
            `;
        }

        boardEl.innerHTML = `
            <div class="tg-head">
                <div class="tg-title">${m.ico} ${m.name}</div>
                <div style="display:flex;align-items:center;gap:6px;">
                    <span class="tg-turn-pill ${pillCls}">${pillText}</span>
                    <button type="button" class="tg-x" id="tgLeaveBoard" title="Leave">&times;</button>
                </div>
            </div>
            ${g.note ? `<div class="tg-note">${g.note}</div>` : ''}
            ${bodyHtml}
            ${g.status === 'finished' ? `
                <div class="tg-foot">
                    <button type="button" class="tg-mini" id="tgRematchBoard">Play Again</button>
                    <button type="button" class="tg-mini tg-mini-sec" id="tgExitBoard">Leave</button>
                </div>` : ''}
        `;

        boardEl.querySelector('#tgLeaveBoard')?.addEventListener('click', () => postGame('/api/games/leave', { gameId: g.gameId }));
        boardEl.querySelector('#tgExitBoard')?.addEventListener('click', () => postGame('/api/games/leave', { gameId: g.gameId }));
        boardEl.querySelector('#tgRematchBoard')?.addEventListener('click', () => postGame('/api/games/rematch', { gameId: g.gameId }));
        boardEl.querySelector('#tgStartMulti')?.addEventListener('click', () => postGame('/api/games/start', { gameId: g.gameId }));

        boardEl.querySelectorAll('[data-ttt]').forEach((b) => b.addEventListener('click', () => postGame('/api/games/move', { gameId: g.gameId, cell: Number(b.dataset.ttt) })));
        boardEl.querySelectorAll('[data-c4col]').forEach((b) => b.addEventListener('click', () => { if (isMyTurn) postGame('/api/games/move', { gameId: g.gameId, col: Number(b.dataset.c4col) }); }));
        boardEl.querySelectorAll('[data-chk]').forEach((b) => b.addEventListener('click', () => {
            if (!isMyTurn) return;
            const idx = Number(b.dataset.chk), v = g.board[idx];
            const isMine = (g.myIdx === 0) ? (v === 1 || v === 2) : (v === 3 || v === 4);
            if (isMine && g.mustFrom < 0) { chkSelected = (chkSelected === idx) ? -1 : idx; renderBoardOverlay(g); }
            else if (chkSelected >= 0) { const from = chkSelected; chkSelected = -1; postGame('/api/games/move', { gameId: g.gameId, from, to: idx }); }
        }));

        if (g.gameType === 'ludo' && g.status !== 'waiting') {
            const lc = boardEl.querySelector('#ludoCanvas');
            if (lc) mountLudoCanvas(lc, g, isMyTurn);
            boardEl.querySelector('#ludoRollBtn')?.addEventListener('click', () => postGame('/api/games/move', { gameId: g.gameId, action: 'roll' }));
        }
        if (g.gameType === 'carrom' && g.status !== 'waiting') {
            const cc = boardEl.querySelector('#carromCanvas');
            if (cc) mountCarromCanvas(cc, g, isMyTurn);
            const sl = boardEl.querySelector('#carromSlide');
            if (sl) sl.addEventListener('input', () => { carromSx = parseFloat(sl.value); if (cc && cc._redrawCarrom) cc._redrawCarrom(); });
        }
        if (isSD) {
            boardEl.querySelector('#sdToggleRole')?.addEventListener('click', () => { hideSecretRole = !hideSecretRole; renderBoardOverlay(g); });
            boardEl.querySelector('#sdAdvanceBtn')?.addEventListener('click', () => postGame('/api/games/move', { gameId: g.gameId, action: 'advance' }));
            boardEl.querySelectorAll('[data-sdnight]').forEach((b) => b.addEventListener('click', () => postGame('/api/games/move', { gameId: g.gameId, action: 'night', targetId: Number(b.dataset.sdnight) })));
            boardEl.querySelectorAll('[data-sdvote]').forEach((b) => b.addEventListener('click', () => postGame('/api/games/move', { gameId: g.gameId, action: 'vote', targetId: Number(b.dataset.sdvote) })));
        }
    }

    // --- Transparent Card Overlay (UNO 2-20P & Classic Cards / Crazy 8s 2-10P) ---
    function renderCardGame(g) {
        boardEl.classList.add('tg-hidden');
        cardEl.classList.remove('tg-hidden');
        const isUno = (g.gameType === 'uno');
        const m = GAME_META[g.gameType];
        const isHost = (g.myIdx === 0);
        const isMyTurn = (g.status === 'playing' && g.turnIdx === g.myIdx);
        const top = g.topCard;
        const myHand = g.myHand || [];
        const hasPlayable = isMyTurn && myHand.some((c) => c.ok);
        // Sort hand visually by Color/Suit while preserving exact server cardIdx!
        const sortedHand = myHand.map((card, origIdx) => ({ card, origIdx })).sort((a, b) => {
            if (a.card.c !== b.card.c) return a.card.c.localeCompare(b.card.c);
            return a.card.v.localeCompare(b.card.v);
        });

        const playersBar = `
            <div class="uno-top-bar">
                ${g.players.map((pl, i) => `
                    <span class="uno-pl-chip ${g.status === 'playing' && i === g.turnIdx ? 'turn' : ''} ${pl.cards === 1 ? 'uno-warn' : ''}">
                        ${pl.name}${g.status === 'playing' ? ` · ${pl.cards}🃏` : ''}${pl.uno ? ' 🔥' : ''}
                    </span>
                `).join('')}
                <button type="button" class="tg-x" id="tgLeaveCard" title="Leave">&times;</button>
            </div>`;

        const renderOneCard = (cObj, extraCls = '', attrs = '') => {
            if (isUno) {
                const cc = UNO_COLORS[cObj.c] || UNO_COLORS.W;
                return `<button type="button" class="uno-card ${extraCls}" style="background:linear-gradient(145deg,${cc.light},${cc.bg});" ${attrs}>${unoCardLabel(cObj.v)}</button>`;
            }
            const su = SUIT_META[cObj.c] || SUIT_META.S;
            return `<button type="button" class="uno-card classic ${extraCls}" style="color:${su.col};" ${attrs}><span>${cObj.v}</span><span style="font-size:0.95rem;line-height:1;">${su.sym}</span></button>`;
        };

        let centerHtml = '';
        if (g.status === 'waiting') {
            centerHtml = `
                <div class="uno-center-tray">
                    <div class="tg-title">${m.ico} ${m.name} Lobby (${g.players.length}/${g.maxPlayers})</div>
                    <div class="tg-note">Anyone in the server can join before starting!</div>
                    ${isHost ? `<button type="button" class="tg-mini" id="cardStartBtn" ${g.players.length < g.minPlayers ? 'disabled' : ''}>Start ${m.name} (${g.players.length})</button>` : '<span class="tg-turn-pill">Waiting for host...</span>'}
                </div>`;
        } else if (g.status === 'finished') {
            centerHtml = `
                <div class="uno-center-tray">
                    <div class="tg-title">&#127942; ${g.note || 'Game Over!'}</div>
                    <div style="display:flex;gap:8px;">
                        <button type="button" class="tg-mini" id="cardRematchBtn">Play Again</button>
                        <button type="button" class="tg-mini tg-mini-sec" id="cardExitBtn">Leave</button>
                    </div>
                </div>`;
        } else {
            const activeBadge = isUno
                ? `<span class="uno-col-dot" style="background:${(UNO_COLORS[g.activeColor] || UNO_COLORS.R).bg};"></span>`
                : `<span style="font-size:1rem;font-weight:900;color:${(SUIT_META[g.activeColor] || SUIT_META.S).col};">${(SUIT_META[g.activeColor] || SUIT_META.S).sym}</span>`;
            centerHtml = `
                <div class="uno-center-tray">
                    <div style="display:flex;align-items:center;gap:8px;">
                        ${activeBadge}
                        <span class="tg-turn-pill ${isMyTurn ? 'mine' : ''}">${isMyTurn ? 'Your Turn' : (g.players[g.turnIdx]?.name + "'s Turn")}</span>
                        <span style="font-size:0.86rem;font-weight:900;color:#6f5b4b;">${g.dir >= 0 ? '↻' : '↺'}</span>
                        ${isUno && myHand.length <= 2 ? `<button type="button" class="tg-mini" style="background:#d9483b;" id="unoShoutBtn">UNO!</button>` : ''}
                    </div>
                    <div class="uno-piles">
                        <button type="button" class="uno-card deck" id="cardDrawBtn" ${!isMyTurn ? 'disabled style="opacity:0.6;cursor:default;"' : (hasPlayable ? '' : 'style="outline:3px solid #ffd447;box-shadow:0 0 18px rgba(255,212,71,0.75);"')}>
                            <span>+ DRAW</span>
                            <span style="font-size:0.60rem;opacity:0.85;margin-top:2px;">${!hasPlayable && isMyTurn ? 'No match!' : (g.deckCount || 0)}</span>
                        </button>
                        ${top ? renderOneCard(top, '', 'disabled style="cursor:default;opacity:1;"') : ''}
                    </div>
                    <div class="tg-note" style="margin:0;font-size:0.66rem;">${g.note || (isUno ? 'Match color or symbol · ★ Wild · ⊘ Skip · ⇄ Reverse' : 'Match suit or rank · 8=Wild · 2=+2 · J=Skip · Q=Rev')}</div>
                </div>`;
        }

        let handHtml = '';
        if (g.status === 'playing') {
            const wildChoices = isUno
                ? ['R','Y','G','B'].map((c) => `<button type="button" class="uno-wild-dot" data-wcol="${c}" style="background:${UNO_COLORS[c].bg};"></button>`).join('')
                : ['S','H','D','C'].map((s) => `<button type="button" class="uno-wild-dot" data-wcol="${s}" style="background:#fff;color:${SUIT_META[s].col};">${SUIT_META[s].sym}</button>`).join('');

            handHtml = `
                <div class="uno-hand-wrap">
                    ${pendingWildIdx >= 0 ? `<div class="uno-wild-bar"><span style="font-size:0.72rem;font-weight:800;align-self:center;">Pick ${isUno ? 'Color' : 'Suit'}:</span>${wildChoices}</div>` : ''}
                    <div class="uno-hand">
                        ${sortedHand.map(({ card, origIdx }) => {
                            const can = isMyTurn && card.ok;
                            const isWild = isUno ? (card.c === 'W') : (card.v === '8');
                            return renderOneCard(card, `uno-card-sm ${can ? 'playable' : 'dim'}`, `data-ucard="${origIdx}" data-uwild="${isWild ? '1' : '0'}" ${!can ? 'disabled' : ''}`);
                        }).join('')}
                    </div>
                </div>`;
        }

        cardEl.innerHTML = playersBar + centerHtml + handHtml;

        cardEl.querySelector('#tgLeaveCard')?.addEventListener('click', () => { pendingWildIdx = -1; postGame('/api/games/leave', { gameId: g.gameId }); });
        cardEl.querySelector('#cardExitBtn')?.addEventListener('click', () => postGame('/api/games/leave', { gameId: g.gameId }));
        cardEl.querySelector('#cardStartBtn')?.addEventListener('click', () => postGame('/api/games/start', { gameId: g.gameId }));
        cardEl.querySelector('#cardRematchBtn')?.addEventListener('click', () => postGame('/api/games/rematch', { gameId: g.gameId }));
        cardEl.querySelector('#cardDrawBtn')?.addEventListener('click', () => { pendingWildIdx = -1; postGame('/api/games/move', { gameId: g.gameId, action: 'draw' }); });
        cardEl.querySelector('#unoShoutBtn')?.addEventListener('click', () => postGame('/api/games/move', { gameId: g.gameId, action: 'uno' }));
        cardEl.querySelectorAll('[data-ucard]').forEach((b) => {
            b.addEventListener('click', () => {
                const idx = Number(b.dataset.ucard);
                if (b.dataset.uwild === '1') { pendingWildIdx = idx; renderCardGame(g); }
                else { pendingWildIdx = -1; postGame('/api/games/move', { gameId: g.gameId, action: 'play', cardIdx: idx }); }
            });
        });
        cardEl.querySelectorAll('[data-wcol]').forEach((b) => {
            b.addEventListener('click', () => {
                const idx = pendingWildIdx; pendingWildIdx = -1;
                if (idx >= 0) postGame('/api/games/move', { gameId: g.gameId, action: 'play', cardIdx: idx, color: b.dataset.wcol });
            });
        });
    }

    // --- Ultra-Minimal 3D Tabletop HUD (play directly on the 3D Blender board in 1st or 3rd person!) ---
    function renderMinimal3DHud(g) {
        boardEl.classList.add('tg-hidden');
        cardEl.classList.add('tg-hidden');
        top3dEl.classList.remove('tg-hidden');

        const m = GAME_META[g.gameType] || { ico: '🎮', name: g.gameType };
        const isHost = (g.myIdx === 0);
        const isMyTurn = (g.status === 'playing' && g.turnIdx === g.myIdx);
        const turnName = g.players[g.turnIdx] ? g.players[g.turnIdx].name : '...';

        let statusText = `Waiting (${g.players.length}/${g.maxPlayers})`;
        let pillCls = '';
        if (g.status === 'playing') {
            statusText = isMyTurn ? 'Your Turn' : (turnName + "'s Turn");
            pillCls = isMyTurn ? 'mine' : '';
        } else if (g.status === 'finished') {
            statusText = g.isDraw ? 'Draw!' : (g.winnerId === activeUser?.id ? 'You Win!' : (g.note || 'Game Over'));
            pillCls = 'win';
        }

        const scoresHtml = (g.gameType === 'carrom')
            ? g.players.map((p) => `<span class="tg-score-chip">${p.name}: ${p.score || 0}</span>`).join('')
            : '';

        top3dEl.innerHTML = `
            <span>${m.ico} ${m.name}</span>
            <span class="tg-turn-pill ${pillCls}">${statusText}</span>
            ${scoresHtml}
            <button type="button" class="tg-mini tg-mini-sec" id="tgSwitch2D" title="Toggle 2D Fallback">2D</button>
            <button type="button" class="tg-x" id="tgLeave3D" title="Leave">&times;</button>
        `;
        top3dEl.querySelector('#tgLeave3D')?.addEventListener('click', () => postGame('/api/games/leave', { gameId: g.gameId }));
        top3dEl.querySelector('#tgSwitch2D')?.addEventListener('click', () => { force2DBoard = true; renderAll(); });

        // Bottom contextual micro-bar
        let botHtml = '';
        if (g.status === 'waiting') {
            botHtml = `<span>Players: ${g.players.map((p) => p.name).join(', ')}</span>`
                + (isHost && g.maxPlayers > 2 ? `<button type="button" class="tg-mini" id="tg3dStart" ${g.players.length < g.minPlayers ? 'disabled' : ''}>Start ${m.name}</button>` : '');
        } else if (g.status === 'finished') {
            botHtml = `<span>${g.note || 'Match finished!'}</span>
                <button type="button" class="tg-mini" id="tg3dRematch">Play Again</button>
                <button type="button" class="tg-mini tg-mini-sec" id="tg3dExit">Leave</button>`;
        } else if (g.gameType === 'c4') {
            botHtml = isMyTurn
                ? `<span style="font-size:0.70rem;color:#6f5b4b;">Drop:</span>`
                  + [0,1,2,3,4,5,6].map((c) => `<button type="button" class="tg-mini" data-c4drop="${c}">${c + 1}</button>`).join('')
                : `<span>Waiting for ${turnName}...</span>`;
        } else if (g.gameType === 'ludo') {
            const me = g.players[g.myIdx] || {};
            const movable = (isMyTurn && g.rolled)
                ? (me.tokens || []).map((p, i) => ({ p, i })).filter(({ p }) => (p === -1 && g.dice === 6) || (p >= 0 && p < 56 && p + g.dice <= 56))
                : [];
            botHtml = `
                <button type="button" class="tg-mini" id="tg3dRoll" ${(!isMyTurn || g.rolled) ? 'disabled' : ''}>🎲 Roll [R]</button>
                ${g.dice ? `<span>Rolled: ${g.dice}</span>` : ''}
                ${movable.map(({ i }) => `<button type="button" class="tg-mini" style="background:#e6a825;color:#2f241c;" data-ludomv="${i}">Token ${i + 1}</button>`).join('')}
                ${g.note ? `<span style="color:#6f5b4b;">${g.note}</span>` : ''}
            `;
        } else if (g.gameType === 'carrom') {
            botHtml = isMyTurn
                ? `<span>Pos</span><input type="range" id="tg3dCarSlide" min="-0.60" max="0.60" step="0.02" value="${carromSx}" style="width:86px;accent-color:#3e6b48;"/>
                   <span>Power</span><input type="range" id="tg3dCarPow" min="0.25" max="1.0" step="0.05" value="${carromPower}" style="width:74px;accent-color:#d9483b;"/>
                   <span style="color:#6f5b4b;">Aim dot &amp; Click/E</span>`
                : `<span>${g.note || (turnName + ' is aiming...')}</span>`;
        } else {
            botHtml = `<span>${isMyTurn ? 'Aim center dot & press Click or E!' : (g.note || ('Watching ' + turnName + '...'))}</span>`;
        }

        if (botHtml) {
            bot3dEl.innerHTML = botHtml;
            bot3dEl.classList.remove('tg-hidden');
            bot3dEl.querySelector('#tg3dStart')?.addEventListener('click', () => postGame('/api/games/start', { gameId: g.gameId }));
            bot3dEl.querySelector('#tg3dRematch')?.addEventListener('click', () => postGame('/api/games/rematch', { gameId: g.gameId }));
            bot3dEl.querySelector('#tg3dExit')?.addEventListener('click', () => postGame('/api/games/leave', { gameId: g.gameId }));
            bot3dEl.querySelector('#tg3dRoll')?.addEventListener('click', () => postGame('/api/games/move', { gameId: g.gameId, action: 'roll' }));
            bot3dEl.querySelectorAll('[data-c4drop]').forEach((b) => b.addEventListener('click', () => postGame('/api/games/move', { gameId: g.gameId, col: Number(b.dataset.c4drop) })));
            bot3dEl.querySelectorAll('[data-ludomv]').forEach((b) => b.addEventListener('click', () => postGame('/api/games/move', { gameId: g.gameId, action: 'move', tokenIdx: Number(b.dataset.ludomv) })));
            const sl = bot3dEl.querySelector('#tg3dCarSlide');
            if (sl) sl.addEventListener('input', () => {
                carromSx = parseFloat(sl.value);
                if (onCarromStrikerChange) onCarromStrikerChange(carromSx);
            });
            const pw = bot3dEl.querySelector('#tg3dCarPow');
            if (pw) pw.addEventListener('input', () => {
                carromPower = parseFloat(pw.value);
                if (onCarromPowerChange) onCarromPowerChange(carromPower);
            });
        } else {
            bot3dEl.classList.add('tg-hidden');
        }
    }

    function renderAll() {
        if (onSync3D) onSync3D(roomGames, activeGame);

        const curGid = activeGame ? activeGame.gameId : '';
        if (curGid && curGid !== prevActiveGameId) {
            force2DBoard = false;
            if (onGameActive) onGameActive(activeGame);
        }
        prevActiveGameId = curGid;

        if (activeUser && currentSeat && currentSeat.tableId && !activeGame && !pickerOpen) {
            const waitingHere = roomGames.find((g) => g.tableId === currentSeat.tableId && g.status === 'waiting' && g.playerCount < g.maxPlayers);
            if (waitingHere) {
                const m = GAME_META[waitingHere.gameType] || { ico: '🎮', name: waitingHere.gameType };
                seatPill.innerHTML = `${m.ico} Join ${m.name} (${waitingHere.playerCount}/${waitingHere.maxPlayers})`;
            } else {
                seatPill.innerHTML = '&#127918; Play Game';
            }
            seatPill.classList.remove('tg-hidden');
        } else {
            seatPill.classList.add('tg-hidden');
        }

        renderPicker();

        if (!activeGame) {
            boardEl.classList.add('tg-hidden');
            cardEl.classList.add('tg-hidden');
            top3dEl.classList.add('tg-hidden');
            bot3dEl.classList.add('tg-hidden');
            chkSelected = -1; pendingWildIdx = -1; force2DBoard = false;
        } else if (activeGame.gameType === 'uno' || activeGame.gameType === 'cards') {
            top3dEl.classList.add('tg-hidden');
            bot3dEl.classList.add('tg-hidden');
            renderCardGame(activeGame);
        } else if (activeGame.gameType === 'mafia' || activeGame.gameType === 'werewolf') {
            top3dEl.classList.add('tg-hidden');
            bot3dEl.classList.add('tg-hidden');
            boardEl.classList.add('tg-dock-left');
            renderBoardOverlay(activeGame);
        } else if (currentSeat && currentSeat.tableId && !force2DBoard) {
            // Seated at a 3D table -> play directly on the 3D Blender board in 1st or 3rd person!
            renderMinimal3DHud(activeGame);
        } else {
            top3dEl.classList.add('tg-hidden');
            bot3dEl.classList.add('tg-hidden');
            boardEl.classList.remove('tg-dock-left');
            renderBoardOverlay(activeGame);
        }
    }

    function start(user) {
        stop();
        activeUser = user;
        es = new EventSource('/api/games/stream');
        es.addEventListener('game', (ev) => {
            try {
                const data = JSON.parse(ev.data);
                if (data && data.ok) {
                    roomGames = Array.isArray(data.games) ? data.games : [];
                    activeGame = data.activeGame || null;
                    renderAll();
                }
            } catch (_) {}
        });
        renderAll();
    }

    function stop() {
        if (es) { es.close(); es = null; }
        activeUser = null; roomGames = []; activeGame = null; currentSeat = null; pickerOpen = false;
        renderAll();
    }

    function setSeat(seat) {
        if (seat && seat.seatKind === 'table') {
            currentSeat = { id: seat.id, seatKind: seat.seatKind, tableId: getTableIdFromSeat(seat.id) };
        } else {
            currentSeat = null;
        }
        renderAll();
    }

    function isOpen() { return pickerOpen || Boolean(activeGame); }

    // Quick keyboard shortcuts while playing (1-7 for Connect 4, R for Ludo Roll!)
    window.addEventListener('keydown', (e) => {
        if (!activeGame || activeGame.status !== 'playing' || activeGame.turnIdx !== activeGame.myIdx) return;
        if (document.activeElement && (document.activeElement.tagName === 'INPUT' || document.activeElement.tagName === 'TEXTAREA')) return;
        if (activeGame.gameType === 'c4' && e.key >= '1' && e.key <= '7') {
            postGame('/api/games/move', { gameId: activeGame.gameId, col: Number(e.key) - 1 });
        } else if (activeGame.gameType === 'ludo' && e.code === 'KeyR' && !activeGame.rolled) {
            postGame('/api/games/move', { gameId: activeGame.gameId, action: 'roll' });
        }
    });

    function submit3DMove(payload) {
        return postGame('/api/games/move', payload);
    }

    return { start, stop, setSeat, openPicker, closePicker, isOpen, submit3DMove };
}
