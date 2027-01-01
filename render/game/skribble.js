// Tidehop Skribble — Tactile, Calming, Celebratory 3D Amphitheater Drawing Game (Up to 10 Players!)
// Features: Web Audio cozy SFX, confetti & score pop effects, animated timer bar, and 3-min 3D Winner Crown!

const SK_COLORS = [
    '#241d17', '#ffffff', '#8c8075', '#d9483b', '#f28c38', '#f4c542',
    '#49a05c', '#2ea89c', '#3370c4', '#7a52c7', '#e377a6', '#8d5524',
    '#a6e3e9', '#ffd6a5'
];

// --- Cozy Zero-Dependency Web Audio Synthesizer ---
let audioCtx = null;
let sfxMuted = false;

function getAudio() {
    if (sfxMuted) return null;
    if (!audioCtx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) audioCtx = new AC();
    }
    if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
    return audioCtx;
}

function playTone(freq, startOff, dur, type = 'sine', vol = 0.12) {
    const ctx = getAudio();
    if (!ctx) return;
    const t0 = ctx.currentTime + startOff;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
}

function playSfx(kind) {
    if (sfxMuted) return;
    if (kind === 'correct') {
        // Joyful sparkling bell arpeggio (C5 -> E5 -> G5 -> C6)
        playTone(523.25, 0.00, 0.24, 'triangle', 0.15);
        playTone(659.25, 0.07, 0.26, 'triangle', 0.15);
        playTone(783.99, 0.14, 0.28, 'triangle', 0.16);
        playTone(1046.5, 0.22, 0.42, 'sine',     0.18);
    } else if (kind === 'otherCorrect') {
        // Gentle cozy two-note chime when another player guesses right
        playTone(659.25, 0.00, 0.18, 'sine', 0.09);
        playTone(880.00, 0.08, 0.24, 'sine', 0.09);
    } else if (kind === 'close') {
        // Warm wooden double-nudge
        playTone(440.0, 0.00, 0.10, 'triangle', 0.10);
        playTone(493.9, 0.10, 0.14, 'triangle', 0.10);
    } else if (kind === 'tick') {
        // Soft calming wooden clock tick
        playTone(880.0, 0.00, 0.045, 'sine', 0.055);
    } else if (kind === 'wordPick') {
        playTone(440.0, 0.00, 0.18, 'sine', 0.09);
        playTone(554.4, 0.06, 0.22, 'sine', 0.10);
        playTone(659.3, 0.12, 0.28, 'sine', 0.11);
    } else if (kind === 'reveal') {
        playTone(392.0, 0.00, 0.22, 'triangle', 0.09);
        playTone(493.9, 0.08, 0.26, 'triangle', 0.09);
        playTone(587.3, 0.16, 0.36, 'sine',     0.10);
    } else if (kind === 'win') {
        // Triumphant warm champion fanfare!
        playTone(523.25, 0.00, 0.22, 'triangle', 0.15);
        playTone(659.25, 0.10, 0.22, 'triangle', 0.15);
        playTone(783.99, 0.20, 0.24, 'triangle', 0.16);
        playTone(1046.5, 0.32, 0.30, 'triangle', 0.18);
        playTone(783.99, 0.46, 0.18, 'sine',     0.14);
        playTone(1046.5, 0.56, 0.55, 'sine',     0.20);
    } else if (kind === 'pop') {
        playTone(620.0, 0.00, 0.05, 'sine', 0.06);
    }
}

export function createSkribbleController({ showToast, getCanvases, onTempCrown }) {
    let es = null;
    let state = null;
    let activeUser = null;
    let seatedAtSkribble = false;
    let renderedStrokeCount = -1;
    let lastPhase = '';
    let lastGuessedCount = 0;
    let lastTickSec = -1;
    let podiumDismissed = false;
    let crownTimer = null;

    // Local drawing tool state
    let tool = 'pen';
    let brushColor = '#241d17';
    let brushSize = 6;
    let isDrawing = false;
    let currentPts = [];
    let lastChunkSentMs = 0;

    // --- Inject Polished, Calming CSS & Celebration Keyframes ---
    if (!document.getElementById('sk-styles')) {
        const st = document.createElement('style');
        st.id = 'sk-styles';
        st.textContent = `
            @keyframes skFloatUp {
                0%   { opacity: 0; transform: translate(-50%, 14px) scale(0.85); }
                20%  { opacity: 1; transform: translate(-50%, -6px) scale(1.06); }
                80%  { opacity: 1; transform: translate(-50%, -26px) scale(1.0); }
                100% { opacity: 0; transform: translate(-50%, -44px) scale(0.95); }
            }
            @keyframes skConfettiFall {
                0%   { opacity: 1; transform: translate3d(0, 0, 0) rotate(0deg); }
                100% { opacity: 0; transform: translate3d(var(--dx), var(--dy), 0) rotate(var(--rot)); }
            }
            @keyframes skCorrectPulse {
                0%   { box-shadow: 0 0 0 0 rgba(73, 160, 92, 0.65); }
                70%  { box-shadow: 0 0 0 14px rgba(73, 160, 92, 0); }
                100% { box-shadow: 0 0 0 0 rgba(73, 160, 92, 0); }
            }
            .sk-confetti {
                position: fixed; z-index: 60; pointer-events: none;
                width: 9px; height: 9px; border-radius: 3px;
                animation: skConfettiFall 1.15s cubic-bezier(0.16, 0.84, 0.36, 1) forwards;
            }
            .sk-score-pop {
                position: fixed; top: 44%; left: 50%; z-index: 62; pointer-events: none;
                padding: 10px 22px; border-radius: 999px;
                background: linear-gradient(135deg, #3e6b48, #4ea865); color: #fffdf8;
                font-size: 1.08rem; font-weight: 900; letter-spacing: 0.02em;
                box-shadow: 0 14px 36px rgba(34, 86, 48, 0.38);
                animation: skFloatUp 1.55s ease-out forwards;
            }

            #skJoinPill {
                position: fixed; bottom: 24px; left: 50%; transform: translateX(-50%); z-index: 30;
                border: 1.5px solid rgba(140,90,60,0.28); background: rgba(255,250,242,0.95); color: #2f241c;
                padding: 10px 22px; border-radius: 999px; font-size: 0.90rem; font-weight: 800; cursor: pointer;
                box-shadow: 0 12px 30px rgba(34,24,16,0.24); backdrop-filter: blur(12px);
                transition: transform 0.14s ease, background 0.14s ease;
            }
            #skJoinPill:hover { background: #fff; transform: translateX(-50%) translateY(-2px); }

            #skTopPill {
                position: fixed; top: 14px; left: 50%; transform: translateX(-50%); z-index: 38;
                display: flex; flex-direction: column; align-items: center; gap: 4px;
                max-width: calc(100vw - 140px); padding: 8px 16px 6px; border-radius: 22px;
                background: rgba(255,250,242,0.93); border: 1px solid rgba(140,90,60,0.22);
                box-shadow: 0 10px 28px rgba(26,18,12,0.20); backdrop-filter: blur(14px);
                color: #2f241c; font-size: 0.80rem; font-weight: 800;
            }
            #skTopPill.pulse-ok { animation: skCorrectPulse 0.85s ease-out; }
            .sk-top-row { display: flex; align-items: center; gap: 9px; flex-wrap: wrap; justify-content: center; }
            .sk-prog-track {
                width: 100%; min-width: 180px; height: 4px; border-radius: 999px;
                background: rgba(140,90,60,0.14); overflow: hidden;
            }
            .sk-prog-fill {
                height: 100%; border-radius: 999px;
                background: #3e6b48; transition: width 0.6s linear, background 0.3s ease;
            }
            .sk-word-mask {
                letter-spacing: 0.16em; font-size: 0.94rem; font-weight: 900;
                padding: 3px 12px; border-radius: 999px; background: rgba(62,107,72,0.12); color: #264f30;
            }
            .sk-timer {
                padding: 2px 9px; border-radius: 999px; background: rgba(233,162,59,0.22); color: #8c5300;
                font-variant-numeric: tabular-nums;
            }
            .sk-timer.urgent { background: rgba(217,72,59,0.20); color: #b9382c; }
            .sk-btn {
                border: none; border-radius: 999px; padding: 5px 12px;
                background: #3e6b48; color: #fff; font-size: 0.74rem; font-weight: 800; cursor: pointer;
                transition: transform 0.1s ease, background 0.12s ease;
            }
            .sk-btn:hover { background: #32583b; transform: translateY(-1px); }
            .sk-btn-sec { background: rgba(140,90,60,0.13); color: #2f241c; }
            .sk-btn-sec:hover { background: rgba(140,90,60,0.22); }
            .sk-icon-btn {
                border: none; background: rgba(140,90,60,0.11); color: #2f241c;
                width: 26px; height: 26px; border-radius: 50%; cursor: pointer; font-size: 0.80rem;
                display: inline-flex; align-items: center; justify-content: center;
            }

            #skWordPicker, #skPodium {
                position: fixed; top: 50%; left: 50%; transform: translate(-50%, -50%); z-index: 42;
                display: flex; flex-direction: column; align-items: center; gap: 11px;
                min-width: min(320px, calc(100vw - 32px)); padding: 20px 24px; border-radius: 24px;
                background: linear-gradient(165deg, rgba(255,251,244,0.97), rgba(248,238,224,0.95));
                border: 1.5px solid rgba(140,90,60,0.24); box-shadow: 0 24px 60px rgba(26,18,12,0.32);
                backdrop-filter: blur(16px); color: #2f241c; text-align: center;
            }
            .sk-choices { display: flex; gap: 10px; flex-wrap: wrap; justify-content: center; }
            .sk-choice-btn {
                border: 1.5px solid rgba(62,107,72,0.30); background: #fff; color: #2f241c;
                padding: 11px 18px; border-radius: 14px; font-size: 0.94rem; font-weight: 800;
                cursor: pointer; text-transform: capitalize; transition: transform 0.12s ease, background 0.12s ease;
            }
            .sk-choice-btn:hover { background: #3e6b48; color: #fff; transform: translateY(-2px); }
            .sk-podium-list { width: 100%; display: flex; flex-direction: column; gap: 6px; }
            .sk-podium-row {
                display: flex; align-items: center; justify-content: space-between;
                padding: 8px 12px; border-radius: 12px; background: rgba(140,90,60,0.08);
                font-size: 0.84rem; font-weight: 800;
            }
            .sk-podium-row.first { background: rgba(244,197,66,0.26); border: 1.5px solid rgba(233,162,59,0.55); }

            /* Slim, Calm Guesser Chat/Guess Box (bottom-right) */
            #skGuessBox {
                position: fixed; bottom: 18px; right: 18px; z-index: 36;
                width: min(296px, calc(100vw - 36px));
                display: flex; flex-direction: column; gap: 6px; pointer-events: auto;
            }
            .sk-chat-feed {
                display: flex; flex-direction: column; gap: 4px; max-height: 142px; overflow-y: auto;
                padding: 7px 9px; border-radius: 16px;
                background: rgba(255,250,242,0.84); border: 1px solid rgba(140,90,60,0.16);
                backdrop-filter: blur(12px); font-size: 0.75rem; font-weight: 700; color: #2f241c;
            }
            .sk-msg-correct { color: #24783e; background: rgba(73,160,92,0.12); padding: 2px 7px; border-radius: 8px; }
            .sk-msg-sys     { color: #7a624f; font-style: italic; }
            .sk-guess-form {
                display: flex; gap: 6px; padding: 4px; border-radius: 999px;
                background: rgba(255,250,242,0.95); border: 1.5px solid rgba(140,90,60,0.24);
                box-shadow: 0 8px 22px rgba(26,18,12,0.20); backdrop-filter: blur(12px);
            }
            .sk-guess-form.guessed { border-color: #3e6b48; background: rgba(236, 250, 240, 0.95); }
            .sk-guess-input {
                flex: 1; min-width: 0; border: none; outline: none; background: transparent;
                padding: 6px 11px; font-size: 0.82rem; font-weight: 700; color: #2f241c;
            }

            /* Polished Calming Drawer Pad (ONLY for the active drawer!) */
            #skDrawOverlay {
                position: fixed; top: 53%; left: 50%; transform: translate(-50%, -50%); z-index: 40;
                display: flex; flex-direction: column; align-items: center; gap: 8px;
                padding: 11px 12px 10px; border-radius: 22px;
                background: linear-gradient(165deg, rgba(255,251,244,0.95), rgba(246,236,220,0.93));
                border: 2px solid rgba(140,90,60,0.28);
                box-shadow: 0 26px 64px rgba(26,18,12,0.34); backdrop-filter: blur(14px);
            }
            #skDrawCanvas {
                width: min(650px, calc(100vw - 44px)); aspect-ratio: 16 / 9;
                background: #fffcf5; border-radius: 14px;
                border: 1.5px solid rgba(140,90,60,0.22);
                cursor: crosshair; touch-action: none; display: block;
            }
            .sk-toolbar {
                display: flex; align-items: center; gap: 7px; flex-wrap: wrap; justify-content: center;
                max-width: min(650px, calc(100vw - 44px));
            }
            .sk-swatches { display: flex; gap: 5px; flex-wrap: wrap; justify-content: center; }
            .sk-sw {
                width: 22px; height: 22px; border-radius: 50%; border: 2px solid rgba(47,36,28,0.22);
                cursor: pointer; transition: transform 0.1s ease;
            }
            .sk-sw.active { transform: scale(1.24); border-color: #2f241c; box-shadow: 0 0 0 2px #fff, 0 0 0 3.5px #3e6b48; }
            .sk-tool-btn {
                border: 1px solid rgba(140,90,60,0.22); background: #fff; color: #2f241c;
                padding: 4px 9px; border-radius: 10px; font-size: 0.72rem; font-weight: 800; cursor: pointer;
                display: inline-flex; align-items: center; gap: 4px;
            }
            .sk-tool-btn.active { background: #3e6b48; color: #fff; border-color: #3e6b48; }
            .sk-hidden { display: none !important; }
        `;
        document.head.appendChild(st);
    }

    // --- Celebratory Confetti & Score Pop Helpers ---
    function spawnConfetti(count = 26) {
        const cols = ['#e05344', '#f4c542', '#49a05c', '#2ea89c', '#3370c4', '#e377a6'];
        const cx = window.innerWidth * 0.5;
        const cy = window.innerHeight * 0.45;
        for (let i = 0; i < count; i++) {
            const el = document.createElement('div');
            el.className = 'sk-confetti';
            const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
            const spd = 85 + Math.random() * 190;
            el.style.left = cx + 'px';
            el.style.top  = cy + 'px';
            el.style.background = cols[i % cols.length];
            el.style.setProperty('--dx', Math.round(Math.cos(ang) * spd) + 'px');
            el.style.setProperty('--dy', Math.round(Math.sin(ang) * spd - 40) + 'px');
            el.style.setProperty('--rot', Math.round((Math.random() - 0.5) * 540) + 'deg');
            document.body.appendChild(el);
            setTimeout(() => el.remove(), 1200);
        }
    }

    function showScorePop(text) {
        const el = document.createElement('div');
        el.className = 'sk-score-pop';
        el.textContent = text;
        document.body.appendChild(el);
        setTimeout(() => el.remove(), 1600);
    }

    const joinPill = document.createElement('button');
    joinPill.id = 'skJoinPill'; joinPill.type = 'button'; joinPill.className = 'sk-hidden';
    document.body.appendChild(joinPill);

    const topPill = document.createElement('div');
    topPill.id = 'skTopPill'; topPill.className = 'sk-hidden';
    document.body.appendChild(topPill);

    const wordPicker = document.createElement('div');
    wordPicker.id = 'skWordPicker'; wordPicker.className = 'sk-hidden';
    document.body.appendChild(wordPicker);

    const podiumEl = document.createElement('div');
    podiumEl.id = 'skPodium'; podiumEl.className = 'sk-hidden';
    document.body.appendChild(podiumEl);

    const guessBox = document.createElement('div');
    guessBox.id = 'skGuessBox'; guessBox.className = 'sk-hidden';
    guessBox.innerHTML = `
        <div class="sk-chat-feed" id="skChatFeed"></div>
        <form class="sk-guess-form" id="skGuessForm">
            <input type="text" class="sk-guess-input" id="skGuessInput" placeholder="Type your guess..." maxlength="64" autocomplete="off" />
            <button type="submit" class="sk-btn">Send</button>
        </form>
    `;
    document.body.appendChild(guessBox);

    const drawOverlay = document.createElement('div');
    drawOverlay.id = 'skDrawOverlay'; drawOverlay.className = 'sk-hidden';
    drawOverlay.innerHTML = `
        <canvas id="skDrawCanvas" width="960" height="540"></canvas>
        <div class="sk-toolbar">
            <div class="sk-swatches" id="skSwatches"></div>
            <button type="button" class="sk-tool-btn active" data-sksz="5"><span style="width:5px;height:5px;border-radius:50%;background:currentColor;"></span></button>
            <button type="button" class="sk-tool-btn" data-sksz="11"><span style="width:9px;height:9px;border-radius:50%;background:currentColor;"></span></button>
            <button type="button" class="sk-tool-btn" data-sksz="20"><span style="width:13px;height:13px;border-radius:50%;background:currentColor;"></span></button>
            <button type="button" class="sk-tool-btn" id="skFillBtn">🪣 Fill</button>
            <button type="button" class="sk-tool-btn" id="skEraserBtn">🧽 Erase</button>
            <button type="button" class="sk-tool-btn" id="skUndoBtn">↩ Undo</button>
            <button type="button" class="sk-tool-btn" id="skClearBtn">🗑 Clear</button>
        </div>
    `;
    document.body.appendChild(drawOverlay);

    const drawCanvas = drawOverlay.querySelector('#skDrawCanvas');
    const drawCtx = drawCanvas.getContext('2d');
    const swWrap = drawOverlay.querySelector('#skSwatches');
    const chatFeed = guessBox.querySelector('#skChatFeed');
    const guessForm = guessBox.querySelector('#skGuessForm');
    const guessInput = guessBox.querySelector('#skGuessInput');

    async function postSk(url, body) {
        try {
            const r = await fetch(url, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: body ? JSON.stringify(body) : '{}'
            });
            const d = await r.json();
            if (!r.ok || !d.ok) {
                if (showToast && d && d.error) showToast(d.error);
            }
            return d;
        } catch (_) {
            return { ok: false };
        }
    }

    function floodFillCtx(ctx, nx, ny, hexColor) {
        const w = ctx.canvas.width, h = ctx.canvas.height;
        const sx = Math.max(0, Math.min(w - 1, Math.round(nx * w)));
        const sy = Math.max(0, Math.min(h - 1, Math.round(ny * h)));
        const img = ctx.getImageData(0, 0, w, h);
        const data = img.data;
        const startIdx = (sy * w + sx) * 4;
        const sr = data[startIdx], sg = data[startIdx + 1], sb = data[startIdx + 2];
        const clean = hexColor.replace('#', '');
        const fr = parseInt(clean.slice(0, 2), 16);
        const fg = parseInt(clean.slice(2, 4), 16);
        const fb = parseInt(clean.slice(4, 6), 16);
        if (Math.abs(sr - fr) < 12 && Math.abs(sg - fg) < 12 && Math.abs(sb - fb) < 12) return;

        const visited = new Uint8Array(w * h);
        const stack = [sx, sy];
        const tol = 36;
        while (stack.length > 0) {
            const y = stack.pop(), x = stack.pop();
            if (x < 0 || x >= w || y < 0 || y >= h) continue;
            const p = y * w + x;
            if (visited[p]) continue;
            const idx = p * 4;
            if (Math.abs(data[idx] - sr) > tol || Math.abs(data[idx + 1] - sg) > tol || Math.abs(data[idx + 2] - sb) > tol) continue;
            visited[p] = 1;
            data[idx] = fr; data[idx + 1] = fg; data[idx + 2] = fb; data[idx + 3] = 255;
            stack.push(x + 1, y, x - 1, y, x, y + 1, x, y - 1);
        }
        ctx.putImageData(img, 0, 0);
    }

    function replayStrokesOnto(ctx, strokes, st) {
        const w = ctx.canvas.width, h = ctx.canvas.height;
        ctx.fillStyle = '#fffcf5';
        ctx.fillRect(0, 0, w, h);

        if (st && (st.phase === 'waiting' || st.phase === 'choosing' || st.phase === 'finished') && (!strokes || strokes.length === 0)) {
            ctx.fillStyle = '#3e6b48';
            ctx.font = '800 54px "Segoe UI", system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            const title = st.phase === 'choosing'
                ? ((st.players[st.drawerIdx]?.name || 'Artist') + ' is picking a word...')
                : (st.phase === 'finished' ? '👑 Champion Crowned!' : 'Tidehop Skribble');
            ctx.fillText(title, w * 0.5, h * 0.42);
            ctx.fillStyle = '#7a624f';
            ctx.font = '700 28px "Segoe UI", system-ui, sans-serif';
            const sub = st.phase === 'waiting'
                ? (`Sit on any bench & Join (${(st.players || []).length}/10 players)`)
                : (st.phase === 'finished' ? 'Check the Leaderboard on the right!' : 'Get ready to guess!');
            ctx.fillText(sub, w * 0.5, h * 0.56);
            return;
        }

        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        for (let i = 0; i < strokes.length; i++) {
            const s = strokes[i];
            if (!s) continue;
            if (s.t === 'f') {
                floodFillCtx(ctx, s.x, s.y, s.c || '#fffcf5');
            } else if (Array.isArray(s.p) && s.p.length >= 2) {
                ctx.strokeStyle = s.c || '#241d17';
                ctx.lineWidth = Math.max(2, (s.w || 6) * (w / 960));
                ctx.beginPath();
                ctx.moveTo(s.p[0] * w, s.p[1] * h);
                if (s.p.length === 2) ctx.lineTo(s.p[0] * w + 0.5, s.p[1] * h + 0.5);
                else for (let k = 2; k < s.p.length; k += 2) ctx.lineTo(s.p[k] * w, s.p[k + 1] * h);
                ctx.stroke();
            }
        }

        if (st && st.phase === 'reveal' && st.wordHint) {
            ctx.fillStyle = 'rgba(47, 36, 28, 0.88)';
            ctx.fillRect(0, h - 82, w, 82);
            ctx.fillStyle = '#ffd447';
            ctx.font = '800 38px "Segoe UI", system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('Word: ' + st.wordHint.toUpperCase(), w * 0.5, h - 41);
        }
    }

    function paintLeaderboard3D(st) {
        const canvases = getCanvases ? getCanvases() : null;
        if (!canvases || !canvases.leaderCanvas) return;
        const ctx = canvases.leaderCanvas.getContext('2d');
        const w = canvases.leaderCanvas.width, h = canvases.leaderCanvas.height;

        ctx.fillStyle = '#fff9ee';
        ctx.fillRect(0, 0, w, h);

        ctx.fillStyle = '#3e6b48';
        ctx.fillRect(0, 0, w, 74);
        ctx.fillStyle = '#fff8ee';
        ctx.font = '800 30px "Segoe UI", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('LEADERBOARD', w * 0.5, 38);

        const pls = [...(st?.players || [])].sort((a, b) => b.score - a.score);
        if (pls.length === 0) {
            ctx.fillStyle = '#7a624f';
            ctx.font = '700 22px "Segoe UI", system-ui, sans-serif';
            ctx.fillText('Waiting for artists...', w * 0.5, h * 0.5);
        } else {
            const rowH = Math.min(42, Math.floor((h - 96) / Math.max(6, pls.length)));
            pls.slice(0, 10).forEach((pl, idx) => {
                const y = 88 + idx * rowH;
                ctx.fillStyle = pl.guessed ? 'rgba(62, 160, 92, 0.18)' : (idx === 0 && pl.score > 0 ? 'rgba(244, 197, 66, 0.22)' : (idx % 2 === 0 ? 'rgba(140, 90, 60, 0.06)' : 'transparent'));
                ctx.fillRect(16, y, w - 32, rowH - 4);

                const medal = idx === 0 ? '👑' : (idx === 1 ? '🥈' : (idx === 2 ? '🥉' : `#${idx + 1}`));
                ctx.textAlign = 'left';
                ctx.textBaseline = 'middle';
                ctx.fillStyle = '#2f241c';
                ctx.font = '800 20px "Segoe UI", system-ui, sans-serif';
                const tag = pl.drawing ? ' ✏️' : (pl.guessed ? ' ✓' : '');
                ctx.fillText(`${medal}  ${pl.name}${tag}`, 28, y + (rowH - 4) * 0.5);

                ctx.textAlign = 'right';
                ctx.fillStyle = '#3e6b48';
                ctx.fillText(String(pl.score), w - 28, y + (rowH - 4) * 0.5);
            });
        }
        canvases.leaderTex.needsUpdate = true;
    }

    function paintMainBoard3D(st) {
        const canvases = getCanvases ? getCanvases() : null;
        if (!canvases || !canvases.mainCanvas) return;
        const ctx = canvases.mainCanvas.getContext('2d');
        replayStrokesOnto(ctx, st ? st.strokes : [], st);
        canvases.mainTex.needsUpdate = true;
    }

    function syncToolbarUI() {
        swWrap.innerHTML = SK_COLORS.map((c) => `
            <button type="button" class="sk-sw ${(tool !== 'eraser' && brushColor === c) ? 'active' : ''}" data-skc="${c}" style="background:${c};"></button>
        `).join('');
        swWrap.querySelectorAll('[data-skc]').forEach((b) => {
            b.addEventListener('click', () => {
                brushColor = b.dataset.skc;
                if (tool === 'eraser') tool = 'pen';
                playSfx('pop');
                syncToolbarUI();
            });
        });
        drawOverlay.querySelector('#skFillBtn').classList.toggle('active', tool === 'fill');
        drawOverlay.querySelector('#skEraserBtn').classList.toggle('active', tool === 'eraser');
        drawOverlay.querySelectorAll('[data-sksz]').forEach((b) => {
            b.classList.toggle('active', Number(b.dataset.sksz) === brushSize);
        });
    }
    syncToolbarUI();

    drawOverlay.querySelectorAll('[data-sksz]').forEach((b) => {
        b.addEventListener('click', () => { brushSize = Number(b.dataset.sksz); playSfx('pop'); syncToolbarUI(); });
    });
    drawOverlay.querySelector('#skFillBtn').addEventListener('click', () => { tool = (tool === 'fill' ? 'pen' : 'fill'); playSfx('pop'); syncToolbarUI(); });
    drawOverlay.querySelector('#skEraserBtn').addEventListener('click', () => { tool = (tool === 'eraser' ? 'pen' : 'eraser'); playSfx('pop'); syncToolbarUI(); });
    drawOverlay.querySelector('#skUndoBtn').addEventListener('click', () => { playSfx('pop'); postSk('/api/skribble/undo'); });
    drawOverlay.querySelector('#skClearBtn').addEventListener('click', () => { playSfx('pop'); postSk('/api/skribble/clear'); });

    function canvasNormPt(e) {
        const rect = drawCanvas.getBoundingClientRect();
        return [
            +Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)).toFixed(4),
            +Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height)).toFixed(4)
        ];
    }

    drawCanvas.addEventListener('pointerdown', (e) => {
        if (!state || !state.isDrawer || state.phase !== 'drawing') return;
        e.preventDefault();
        drawCanvas.setPointerCapture?.(e.pointerId);
        const [nx, ny] = canvasNormPt(e);
        if (tool === 'fill') {
            floodFillCtx(drawCtx, nx, ny, brushColor);
            playSfx('pop');
            postSk('/api/skribble/stroke', { t: 'f', x: nx, y: ny, c: brushColor });
            return;
        }
        isDrawing = true;
        currentPts = [nx, ny];
        drawCtx.strokeStyle = (tool === 'eraser') ? '#fffcf5' : brushColor;
        drawCtx.lineWidth = (tool === 'eraser') ? brushSize * 2.2 : brushSize;
        drawCtx.lineCap = 'round';
        drawCtx.lineJoin = 'round';
        drawCtx.beginPath();
        drawCtx.moveTo(nx * drawCanvas.width, ny * drawCanvas.height);
        drawCtx.lineTo(nx * drawCanvas.width + 0.5, ny * drawCanvas.height + 0.5);
        drawCtx.stroke();
    });

    drawCanvas.addEventListener('pointermove', (e) => {
        if (!isDrawing) return;
        e.preventDefault();
        const [nx, ny] = canvasNormPt(e);
        const lx = currentPts[currentPts.length - 2], ly = currentPts[currentPts.length - 1];
        if (Math.hypot(nx - lx, ny - ly) < 0.004) return;
        currentPts.push(nx, ny);
        drawCtx.lineTo(nx * drawCanvas.width, ny * drawCanvas.height);
        drawCtx.stroke();

        const now = performance.now();
        if (currentPts.length >= 6 && (now - lastChunkSentMs) >= 90) {
            lastChunkSentMs = now;
            const col = (tool === 'eraser') ? '#fffcf5' : brushColor;
            const w = (tool === 'eraser') ? Math.round(brushSize * 2.2) : brushSize;
            const chunk = currentPts.slice();
            currentPts = [nx, ny];
            postSk('/api/skribble/stroke', { t: 's', c: col, w, p: chunk });
        }
    });

    function finishStroke() {
        if (!isDrawing) return;
        isDrawing = false;
        if (currentPts.length >= 2) {
            const col = (tool === 'eraser') ? '#fffcf5' : brushColor;
            const w = (tool === 'eraser') ? Math.round(brushSize * 2.2) : brushSize;
            postSk('/api/skribble/stroke', { t: 's', c: col, w, p: currentPts });
        }
        currentPts = [];
    }
    drawCanvas.addEventListener('pointerup', finishStroke);
    drawCanvas.addEventListener('pointercancel', finishStroke);

    joinPill.addEventListener('click', () => { playSfx('pop'); postSk('/api/skribble/join'); });

    guessForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const text = guessInput.value.trim();
        if (!text) return;
        guessInput.value = '';
        const res = await postSk('/api/skribble/guess', { text });
        if (res && res.correct) {
            playSfx('correct');
            spawnConfetti(32);
            showScorePop('✨ Correct! Nice Guess!');
            topPill.classList.remove('pulse-ok');
            void topPill.offsetWidth;
            topPill.classList.add('pulse-ok');
        } else if (res && res.close) {
            playSfx('close');
            if (showToast) showToast('🔥 Almost! Your guess is very close!');
        }
    });

    function triggerTempCrownForLocal(isWinner) {
        if (!onTempCrown) return;
        if (isWinner) {
            onTempCrown(true);
            clearTimeout(crownTimer);
            crownTimer = setTimeout(() => onTempCrown(false), 180000);
        }
    }

    function renderUI() {
        if (!activeUser || !state) {
            joinPill.classList.add('sk-hidden');
            topPill.classList.add('sk-hidden');
            wordPicker.classList.add('sk-hidden');
            podiumEl.classList.add('sk-hidden');
            guessBox.classList.add('sk-hidden');
            drawOverlay.classList.add('sk-hidden');
            return;
        }

        // Phase-transition sound effects & celebrations!
        if (state.phase !== lastPhase) {
            if (state.joined) {
                if (state.phase === 'drawing') playSfx('wordPick');
                else if (state.phase === 'reveal') playSfx('reveal');
                else if (state.phase === 'finished') {
                    podiumDismissed = false;
                    playSfx('win');
                    spawnConfetti(48);
                    if (state.winnerId && state.winnerId === activeUser.id) {
                        triggerTempCrownForLocal(true);
                        showScorePop('👑 You Won the Champion Crown!');
                    }
                }
            }
            if (state.phase !== 'finished') podiumDismissed = false;
            lastTickSec = -1;
            lastGuessedCount = 0;
        }

        // Sound when another player guesses right & soft clock tick in final 10s!
        const guessedCount = (state.players || []).filter((p) => p.guessed).length;
        if (state.joined && state.phase === 'drawing') {
            if (guessedCount > lastGuessedCount && lastGuessedCount >= 0) {
                const me = state.players[state.myIdx];
                if (!me || !me.guessed || state.isDrawer) playSfx('otherCorrect');
            }
            if (state.timeLeft > 0 && state.timeLeft <= 10 && state.timeLeft !== lastTickSec) {
                lastTickSec = state.timeLeft;
                playSfx('tick');
            }
        }
        lastGuessedCount = guessedCount;

        // Always keep BOTH 3D boards painted live for players & spectators!
        const sCount = (state.strokes || []).length;
        if (sCount !== renderedStrokeCount || state.phase !== lastPhase) {
            renderedStrokeCount = sCount;
            lastPhase = state.phase;
            paintMainBoard3D(state);
            if (state.isDrawer && state.phase === 'drawing' && !isDrawing) {
                replayStrokesOnto(drawCtx, state.strokes || [], state);
            }
        }
        paintLeaderboard3D(state);

        // 1. Join Pill when seated on any of the 10 Skribble benches
        if (seatedAtSkribble && !state.joined) {
            joinPill.textContent = `🎨 Join Skribble (${(state.players || []).length}/10)`;
            joinPill.classList.remove('sk-hidden');
        } else {
            joinPill.classList.add('sk-hidden');
        }

        if (!state.joined) {
            topPill.classList.add('sk-hidden');
            wordPicker.classList.add('sk-hidden');
            podiumEl.classList.add('sk-hidden');
            guessBox.classList.add('sk-hidden');
            drawOverlay.classList.add('sk-hidden');
            return;
        }

        // 2. Sleek Top Pill with Animated Countdown Progress Bar & Sound Toggle
        topPill.classList.remove('sk-hidden');
        const muteBtnHtml = `<button type="button" class="sk-icon-btn" id="skMuteBtn" title="Toggle Sound">${sfxMuted ? '🔇' : '🔊'}</button>`;
        if (state.phase === 'waiting') {
            topPill.innerHTML = `<div class="sk-top-row">
                <span>🎨 Skribble (${state.players.length}/10)</span>
                ${state.players.length >= 2 ? `<button type="button" class="sk-btn" id="skStartBtn">Start</button>` : `<span style="color:#7a624f;">Need 2+ players</span>`}
                ${muteBtnHtml}
                <button type="button" class="sk-btn sk-btn-sec" id="skLeaveBtn">Leave</button>
            </div>`;
        } else if (state.phase === 'finished') {
            topPill.innerHTML = `<div class="sk-top-row">
                <span>👑 Skribble Complete!</span>
                <button type="button" class="sk-btn" id="skStartBtn">Play Again</button>
                ${muteBtnHtml}
                <button type="button" class="sk-btn sk-btn-sec" id="skLeaveBtn">Leave</button>
            </div>`;
        } else {
            const label = state.phase === 'choosing'
                ? `${state.players[state.drawerIdx]?.name || 'Artist'} is picking...`
                : (state.isDrawer ? `Draw: ${state.wordHint}` : state.wordHint);
            const maxT = state.phase === 'choosing' ? 12 : (state.phase === 'reveal' ? 4 : 75);
            const pct = Math.max(0, Math.min(100, (state.timeLeft / maxT) * 100));
            const barCol = pct < 18 ? '#d9483b' : (pct < 40 ? '#e6a825' : '#3e6b48');
            topPill.innerHTML = `
                <div class="sk-top-row">
                    <span>Rd ${state.round}/${state.maxRounds}</span>
                    <span class="sk-word-mask">${label || '...'}</span>
                    <span class="sk-timer ${state.timeLeft <= 10 && state.phase === 'drawing' ? 'urgent' : ''}">${state.timeLeft}s</span>
                    ${muteBtnHtml}
                    <button type="button" class="sk-btn sk-btn-sec" id="skLeaveBtn">Leave</button>
                </div>
                <div class="sk-prog-track"><div class="sk-prog-fill" style="width:${pct.toFixed(1)}%;background:${barCol};"></div></div>
            `;
        }
        topPill.querySelector('#skStartBtn')?.addEventListener('click', () => { playSfx('pop'); postSk('/api/skribble/start'); });
        topPill.querySelector('#skLeaveBtn')?.addEventListener('click', () => postSk('/api/skribble/leave'));
        topPill.querySelector('#skMuteBtn')?.addEventListener('click', () => { sfxMuted = !sfxMuted; renderUI(); });

        // 3. Word Picker (Drawer during choosing)
        if (state.phase === 'choosing' && state.isDrawer && (state.choices || []).length > 0) {
            if (document.pointerLockElement) document.exitPointerLock?.();
            wordPicker.classList.remove('sk-hidden');
            wordPicker.innerHTML = `
                <div style="font-size:0.94rem;font-weight:800;">🎨 Pick a word to draw (${state.timeLeft}s)</div>
                <div class="sk-choices">
                    ${state.choices.map((w, i) => `<button type="button" class="sk-choice-btn" data-skpick="${i}">${w}</button>`).join('')}
                </div>
            `;
            wordPicker.querySelectorAll('[data-skpick]').forEach((b) => {
                b.addEventListener('click', () => postSk('/api/skribble/pick', { idx: Number(b.dataset.skpick) }));
            });
        } else {
            wordPicker.classList.add('sk-hidden');
        }

        // 4. Victory Podium Card with Temp Champion Crown Notice!
        if (state.phase === 'finished' && !podiumDismissed) {
            const ranked = [...(state.players || [])].sort((a, b) => b.score - a.score);
            const champ = ranked[0];
            podiumEl.classList.remove('sk-hidden');
            podiumEl.innerHTML = `
                <div style="font-size:1.15rem;font-weight:900;">👑 ${champ ? champ.name : 'Champion'} Wins!</div>
                <div style="font-size:0.78rem;color:#7a624f;font-weight:700;">Awarded the 3D Golden Champion Crown for 3 minutes!</div>
                <div class="sk-podium-list">
                    ${ranked.slice(0, 5).map((p, i) => `
                        <div class="sk-podium-row ${i === 0 ? 'first' : ''}">
                            <span>${i === 0 ? '🥇' : (i === 1 ? '🥈' : (i === 2 ? '🥉' : `#${i + 1}`))} ${p.name}</span>
                            <span style="color:#3e6b48;">${p.score} pts</span>
                        </div>
                    `).join('')}
                </div>
                <div style="display:flex;gap:8px;margin-top:4px;">
                    <button type="button" class="sk-btn" id="skPodAgain">Play Again</button>
                    <button type="button" class="sk-btn sk-btn-sec" id="skPodClose">Admire Crown</button>
                </div>
            `;
            podiumEl.querySelector('#skPodAgain')?.addEventListener('click', () => postSk('/api/skribble/start'));
            podiumEl.querySelector('#skPodClose')?.addEventListener('click', () => { podiumDismissed = true; podiumEl.classList.add('sk-hidden'); });
        } else {
            podiumEl.classList.add('sk-hidden');
        }

        // 5. Smooth Drawing Pad (ONLY for active drawer)
        if (state.phase === 'drawing' && state.isDrawer) {
            if (document.pointerLockElement) document.exitPointerLock?.();
            if (drawOverlay.classList.contains('sk-hidden')) {
                drawOverlay.classList.remove('sk-hidden');
                replayStrokesOnto(drawCtx, state.strokes || [], state);
            }
        } else {
            drawOverlay.classList.add('sk-hidden');
        }

        // 6. Calm Bottom-Right Guess Box
        guessBox.classList.remove('sk-hidden');
        const me = state.players[state.myIdx];
        guessForm.classList.toggle('guessed', Boolean(me && me.guessed));
        const msgs = (state.chat || []).slice(-6);
        chatFeed.innerHTML = msgs.map((m) => {
            if (m.k === 'correct') return `<div class="sk-msg-correct">✨ ${m.t}</div>`;
            if (m.k === 'sys')     return `<div class="sk-msg-sys">${m.t}</div>`;
            return `<div><b>${m.s}:</b> ${m.t}</div>`;
        }).join('');
        chatFeed.scrollTop = chatFeed.scrollHeight;
        guessInput.placeholder = state.isDrawer ? 'You are drawing...' : (me && me.guessed ? '✓ You guessed it! Chat...' : 'Type your guess...');
        guessInput.disabled = Boolean(state.isDrawer && state.phase === 'drawing');
    }

    function start(user) {
        stop();
        activeUser = user;
        es = new EventSource('/api/skribble/stream');
        es.addEventListener('skribble', (ev) => {
            try {
                const d = JSON.parse(ev.data);
                if (d && d.ok) { state = d; renderUI(); }
            } catch (_) {}
        });
    }

    function stop() {
        if (es) { es.close(); es = null; }
        activeUser = null; state = null; seatedAtSkribble = false; renderedStrokeCount = -1;
        renderUI();
    }

    function setSeat(seat) {
        seatedAtSkribble = Boolean(seat && seat.seatKind === 'skribble');
        renderUI();
    }

    function refreshBoards() {
        renderedStrokeCount = -1;
        paintMainBoard3D(state || { phase: 'waiting', players: [], strokes: [] });
        paintLeaderboard3D(state || { phase: 'waiting', players: [] });
    }

    return { start, stop, setSeat, refreshBoards };
}
