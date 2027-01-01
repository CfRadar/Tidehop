// Tidehop Skribble — Smooth, Calming, Zero-Clutter 3D Amphitheater Drawing Game (Up to 10 Players!)
// Live strokes render on the BIG 3D Middle Board; live ranks render on the Right 3D Leaderboard Board!

const SK_COLORS = [
    '#241d17', '#ffffff', '#8c8075', '#d9483b', '#f28c38', '#f4c542',
    '#49a05c', '#2ea89c', '#3370c4', '#7a52c7', '#e377a6', '#8d5524',
    '#a6e3e9', '#ffd6a5'
];

export function createSkribbleController({ showToast, getCanvases }) {
    let es = null;
    let state = null;
    let activeUser = null;
    let seatedAtSkribble = false;
    let renderedStrokeCount = -1;
    let lastPhase = '';

    // Local drawing tool state (only used when it's your turn to draw!)
    let tool = 'pen'; // 'pen' | 'eraser' | 'fill'
    let brushColor = '#241d17';
    let brushSize = 6;
    let isDrawing = false;
    let currentPts = [];
    let lastChunkSentMs = 0;

    // --- Inject Calm, Minimal CSS ---
    if (!document.getElementById('sk-styles')) {
        const st = document.createElement('style');
        st.id = 'sk-styles';
        st.textContent = `
            #skJoinPill {
                position: fixed; bottom: 24px; left: 50%; transform: translateX(-50%); z-index: 30;
                border: 1.5px solid rgba(140,90,60,0.28); background: rgba(255,250,242,0.94); color: #2f241c;
                padding: 10px 20px; border-radius: 999px; font-size: 0.88rem; font-weight: 800; cursor: pointer;
                box-shadow: 0 10px 28px rgba(34,24,16,0.22); backdrop-filter: blur(10px);
            }
            #skJoinPill:hover { background: #fff; transform: translateX(-50%) translateY(-2px); }

            #skTopPill {
                position: fixed; top: 14px; left: 50%; transform: translateX(-50%); z-index: 38;
                display: flex; align-items: center; gap: 10px; flex-wrap: wrap; justify-content: center;
                max-width: calc(100vw - 140px); padding: 7px 14px; border-radius: 999px;
                background: rgba(255,250,242,0.92); border: 1px solid rgba(140,90,60,0.22);
                box-shadow: 0 8px 24px rgba(26,18,12,0.20); backdrop-filter: blur(12px);
                color: #2f241c; font-size: 0.80rem; font-weight: 800;
            }
            .sk-word-mask {
                letter-spacing: 0.14em; font-size: 0.92rem; font-weight: 900;
                padding: 2px 10px; border-radius: 999px; background: rgba(62,107,72,0.12); color: #2f5738;
            }
            .sk-timer {
                padding: 2px 8px; border-radius: 999px; background: rgba(233,162,59,0.20); color: #8c5300;
                font-variant-numeric: tabular-nums;
            }
            .sk-btn {
                border: none; border-radius: 999px; padding: 5px 12px;
                background: #3e6b48; color: #fff; font-size: 0.74rem; font-weight: 800; cursor: pointer;
            }
            .sk-btn:hover { background: #32583b; }
            .sk-btn-sec { background: rgba(140,90,60,0.14); color: #2f241c; }

            #skWordPicker {
                position: fixed; top: 50%; left: 50%; transform: translate(-50%, -50%); z-index: 42;
                display: flex; flex-direction: column; align-items: center; gap: 10px;
                padding: 18px 22px; border-radius: 22px; background: rgba(255,250,242,0.96);
                border: 1.5px solid rgba(140,90,60,0.24); box-shadow: 0 22px 54px rgba(26,18,12,0.30);
                backdrop-filter: blur(14px); color: #2f241c;
            }
            .sk-choices { display: flex; gap: 10px; flex-wrap: wrap; justify-content: center; }
            .sk-choice-btn {
                border: 1.5px solid rgba(62,107,72,0.30); background: #fff; color: #2f241c;
                padding: 10px 18px; border-radius: 14px; font-size: 0.92rem; font-weight: 800;
                cursor: pointer; text-transform: capitalize; transition: transform 0.12s ease, background 0.12s ease;
            }
            .sk-choice-btn:hover { background: #3e6b48; color: #fff; transform: translateY(-2px); }

            /* Slim, Calm Guesser Chat/Guess Box (bottom-right, zero screen clutter!) */
            #skGuessBox {
                position: fixed; bottom: 18px; right: 18px; z-index: 36;
                width: min(290px, calc(100vw - 36px));
                display: flex; flex-direction: column; gap: 6px;
                pointer-events: auto;
            }
            .sk-chat-feed {
                display: flex; flex-direction: column; gap: 4px; max-height: 132px; overflow-y: auto;
                padding: 6px 8px; border-radius: 14px;
                background: rgba(255,250,242,0.82); border: 1px solid rgba(140,90,60,0.16);
                backdrop-filter: blur(10px); font-size: 0.75rem; font-weight: 700; color: #2f241c;
            }
            .sk-msg-correct { color: #2a7a42; }
            .sk-msg-sys     { color: #7a624f; font-style: italic; }
            .sk-guess-form {
                display: flex; gap: 6px; padding: 4px; border-radius: 999px;
                background: rgba(255,250,242,0.94); border: 1.5px solid rgba(140,90,60,0.24);
                box-shadow: 0 8px 22px rgba(26,18,12,0.20); backdrop-filter: blur(10px);
            }
            .sk-guess-input {
                flex: 1; min-width: 0; border: none; outline: none; background: transparent;
                padding: 6px 10px; font-size: 0.82rem; font-weight: 700; color: #2f241c;
            }

            /* Smooth Calming Drawing Pad (ONLY shown to the active drawer!) */
            #skDrawOverlay {
                position: fixed; top: 52%; left: 50%; transform: translate(-50%, -50%); z-index: 40;
                display: flex; flex-direction: column; align-items: center; gap: 8px;
                padding: 10px; border-radius: 22px;
                background: rgba(255,250,242,0.94); border: 2px solid rgba(140,90,60,0.28);
                box-shadow: 0 24px 60px rgba(26,18,12,0.34); backdrop-filter: blur(14px);
            }
            #skDrawCanvas {
                width: min(640px, calc(100vw - 44px));
                aspect-ratio: 16 / 9;
                background: #fffcf5; border-radius: 14px;
                border: 1.5px solid rgba(140,90,60,0.22);
                cursor: crosshair; touch-action: none; display: block;
            }
            .sk-toolbar {
                display: flex; align-items: center; gap: 8px; flex-wrap: wrap; justify-content: center;
                max-width: min(640px, calc(100vw - 44px));
            }
            .sk-swatches { display: flex; gap: 5px; flex-wrap: wrap; justify-content: center; }
            .sk-sw {
                width: 22px; height: 22px; border-radius: 50%; border: 2px solid rgba(47,36,28,0.22);
                cursor: pointer; transition: transform 0.1s ease;
            }
            .sk-sw.active { transform: scale(1.22); border-color: #2f241c; box-shadow: 0 0 0 2px #fff, 0 0 0 3.5px #3e6b48; }
            .sk-tool-btn {
                border: 1px solid rgba(140,90,60,0.22); background: #fff; color: #2f241c;
                padding: 4px 9px; border-radius: 9px; font-size: 0.72rem; font-weight: 800; cursor: pointer;
            }
            .sk-tool-btn.active { background: #3e6b48; color: #fff; border-color: #3e6b48; }
            .sk-hidden { display: none !important; }
        `;
        document.head.appendChild(st);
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
            <button type="button" class="sk-tool-btn active" data-sksz="5">S</button>
            <button type="button" class="sk-tool-btn" data-sksz="11">M</button>
            <button type="button" class="sk-tool-btn" data-sksz="20">L</button>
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

    // --- Flood Fill Helper (fast pixel fill on normalized coordinates!) ---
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
            const y = stack.pop();
            const x = stack.pop();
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
            // Calm inviting welcome header on the BIG 3D Middle Board!
            ctx.fillStyle = '#3e6b48';
            ctx.font = '800 54px "Segoe UI", system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            const title = st.phase === 'choosing'
                ? ((st.players[st.drawerIdx]?.name || 'Artist') + ' is picking a word...')
                : (st.phase === 'finished' ? 'Skribble Match Complete!' : 'Tidehop Skribble');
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
                if (s.p.length === 2) {
                    ctx.lineTo(s.p[0] * w + 0.5, s.p[1] * h + 0.5);
                } else {
                    for (let k = 2; k < s.p.length; k += 2) {
                        ctx.lineTo(s.p[k] * w, s.p[k + 1] * h);
                    }
                }
                ctx.stroke();
            }
        }

        // Subtle calm reveal banner at bottom of 3D board during reveal phase
        if (st && st.phase === 'reveal' && st.wordHint) {
            ctx.fillStyle = 'rgba(47, 36, 28, 0.86)';
            ctx.fillRect(0, h - 78, w, 78);
            ctx.fillStyle = '#ffd447';
            ctx.font = '800 36px "Segoe UI", system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('Word: ' + st.wordHint.toUpperCase(), w * 0.5, h - 39);
        }
    }

    // --- Paint Live 3D Right Leaderboard Board! ---
    function paintLeaderboard3D(st) {
        const canvases = getCanvases ? getCanvases() : null;
        if (!canvases || !canvases.leaderCanvas) return;
        const ctx = canvases.leaderCanvas.getContext('2d');
        const w = canvases.leaderCanvas.width, h = canvases.leaderCanvas.height;

        ctx.fillStyle = '#fff9ee';
        ctx.fillRect(0, 0, w, h);

        // Header strip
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
                ctx.fillStyle = pl.guessed ? 'rgba(62, 160, 92, 0.16)' : (idx % 2 === 0 ? 'rgba(140, 90, 60, 0.06)' : 'transparent');
                ctx.fillRect(16, y, w - 32, rowH - 4);

                const medal = idx === 0 ? '🥇' : (idx === 1 ? '🥈' : (idx === 2 ? '🥉' : `#${idx + 1}`));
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

    // --- Build Swatches & Drawing Toolbar ---
    function syncToolbarUI() {
        swWrap.innerHTML = SK_COLORS.map((c) => `
            <button type="button" class="sk-sw ${(tool !== 'eraser' && brushColor === c) ? 'active' : ''}" data-skc="${c}" style="background:${c};"></button>
        `).join('');
        swWrap.querySelectorAll('[data-skc]').forEach((b) => {
            b.addEventListener('click', () => {
                brushColor = b.dataset.skc;
                if (tool === 'eraser') tool = 'pen';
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
        b.addEventListener('click', () => { brushSize = Number(b.dataset.sksz); syncToolbarUI(); });
    });
    drawOverlay.querySelector('#skFillBtn').addEventListener('click', () => { tool = (tool === 'fill' ? 'pen' : 'fill'); syncToolbarUI(); });
    drawOverlay.querySelector('#skEraserBtn').addEventListener('click', () => { tool = (tool === 'eraser' ? 'pen' : 'eraser'); syncToolbarUI(); });
    drawOverlay.querySelector('#skUndoBtn').addEventListener('click', () => postSk('/api/skribble/undo'));
    drawOverlay.querySelector('#skClearBtn').addEventListener('click', () => postSk('/api/skribble/clear'));

    // --- Smooth Pointer Drawing on Drawer Canvas (streams straight to 3D Middle Board!) ---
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

        // Stream live stroke chunks every 90ms so everyone watching the BIG 3D Middle Board sees real-time drawing!
        const now = performance.now();
        if (currentPts.length >= 6 && (now - lastChunkSentMs) >= 90) {
            lastChunkSentMs = now;
            const col = (tool === 'eraser') ? '#fffcf5' : brushColor;
            const w = (tool === 'eraser') ? Math.round(brushSize * 2.2) : brushSize;
            const chunk = currentPts.slice();
            currentPts = [nx, ny]; // Overlap last point for seamless continuity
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

    joinPill.addEventListener('click', () => postSk('/api/skribble/join'));

    guessForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const text = guessInput.value.trim();
        if (!text) return;
        guessInput.value = '';
        const res = await postSk('/api/skribble/guess', { text });
        if (res && res.close && showToast) showToast('Almost! Your guess is very close!');
        if (res && res.correct && showToast) showToast('You guessed the word!');
    });

    function renderUI() {
        if (!activeUser || !state) {
            joinPill.classList.add('sk-hidden');
            topPill.classList.add('sk-hidden');
            wordPicker.classList.add('sk-hidden');
            guessBox.classList.add('sk-hidden');
            drawOverlay.classList.add('sk-hidden');
            return;
        }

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

        // 1. Join Pill when seated on any of the 10 Skribble benches (and not joined yet)
        if (seatedAtSkribble && !state.joined) {
            joinPill.textContent = `🎨 Join Skribble (${(state.players || []).length}/10)`;
            joinPill.classList.remove('sk-hidden');
        } else {
            joinPill.classList.add('sk-hidden');
        }

        if (!state.joined) {
            topPill.classList.add('sk-hidden');
            wordPicker.classList.add('sk-hidden');
            guessBox.classList.add('sk-hidden');
            drawOverlay.classList.add('sk-hidden');
            return;
        }

        // 2. Calm Top Status Pill
        topPill.classList.remove('sk-hidden');
        if (state.phase === 'waiting') {
            topPill.innerHTML = `
                <span>🎨 Skribble (${state.players.length}/10)</span>
                ${state.players.length >= 2 ? `<button type="button" class="sk-btn" id="skStartBtn">Start</button>` : `<span style="color:#7a624f;">Need 2+ players</span>`}
                <button type="button" class="sk-btn sk-btn-sec" id="skLeaveBtn">Leave</button>
            `;
        } else if (state.phase === 'finished') {
            topPill.innerHTML = `
                <span>🏆 Skribble Complete!</span>
                <button type="button" class="sk-btn" id="skStartBtn">Play Again</button>
                <button type="button" class="sk-btn sk-btn-sec" id="skLeaveBtn">Leave</button>
            `;
        } else {
            const label = state.phase === 'choosing'
                ? `${state.players[state.drawerIdx]?.name || 'Artist'} is picking...`
                : (state.isDrawer ? `Draw: ${state.wordHint}` : state.wordHint);
            topPill.innerHTML = `
                <span>Rd ${state.round}/${state.maxRounds}</span>
                <span class="sk-word-mask">${label || '...'}</span>
                <span class="sk-timer">${state.timeLeft}s</span>
                <button type="button" class="sk-btn sk-btn-sec" id="skLeaveBtn">Leave</button>
            `;
        }
        topPill.querySelector('#skStartBtn')?.addEventListener('click', () => postSk('/api/skribble/start'));
        topPill.querySelector('#skLeaveBtn')?.addEventListener('click', () => postSk('/api/skribble/leave'));

        // 3. Word Picker (only for drawer during 'choosing')
        if (state.phase === 'choosing' && state.isDrawer && (state.choices || []).length > 0) {
            if (document.pointerLockElement) document.exitPointerLock?.();
            wordPicker.classList.remove('sk-hidden');
            wordPicker.innerHTML = `
                <div style="font-size:0.90rem;font-weight:800;">🎨 Pick a word to draw (${state.timeLeft}s)</div>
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

        // 4. Smooth Drawing Canvas (ONLY for the active drawer!)
        if (state.phase === 'drawing' && state.isDrawer) {
            if (document.pointerLockElement) document.exitPointerLock?.();
            if (drawOverlay.classList.contains('sk-hidden')) {
                drawOverlay.classList.remove('sk-hidden');
                replayStrokesOnto(drawCtx, state.strokes || [], state);
            }
        } else {
            drawOverlay.classList.add('sk-hidden');
        }

        // 5. Calm Bottom-Right Guess Box (for guessers & chat)
        guessBox.classList.remove('sk-hidden');
        const msgs = (state.chat || []).slice(-6);
        chatFeed.innerHTML = msgs.map((m) => {
            if (m.k === 'correct') return `<div class="sk-msg-correct">✓ ${m.t}</div>`;
            if (m.k === 'sys')     return `<div class="sk-msg-sys">${m.t}</div>`;
            return `<div><b>${m.s}:</b> ${m.t}</div>`;
        }).join('');
        chatFeed.scrollTop = chatFeed.scrollHeight;
        guessInput.placeholder = state.isDrawer ? 'You are drawing...' : 'Type your guess...';
        guessInput.disabled = Boolean(state.isDrawer && state.phase === 'drawing');
    }

    function start(user) {
        stop();
        activeUser = user;
        es = new EventSource('/api/skribble/stream');
        es.addEventListener('skribble', (ev) => {
            try {
                const d = JSON.parse(ev.data);
                if (d && d.ok) {
                    state = d;
                    renderUI();
                }
            } catch (_) {}
        });
    }

    function stop() {
        if (es) { es.close(); es = null; }
        activeUser = null;
        state = null;
        seatedAtSkribble = false;
        renderedStrokeCount = -1;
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
