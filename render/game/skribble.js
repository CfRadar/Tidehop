// Tidehop Skribble — Clean, Sleek, Studio-Grade 3D Amphitheater Drawing Experience (2-10 Players)
// Zero emoji clutter: crisp SVG icons, animated SVG countdown ring, Procreate-style studio dock, Web Audio SFX & 3D Crown

const SK_COLORS = [
    '#1f1b18', '#5c534c', '#a3988e', '#ffffff',
    '#d9483b', '#ee7c35', '#f2bd38', '#4c9c5e',
    '#2c9c92', '#326ec2', '#744ec2', '#d96b9b',
    '#875229', '#d6a574', '#8fd6e1', '#f7c59f'
];

// Crisp Minimal SVG Icons
const ICO = {
    pen:     '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19l7-7 3 3-7 7-3-3z"/><path d="M18 13l-1.5-7.5L2 2l3.5 14.5L13 18l5-5z"/></svg>',
    fill:    '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M19 11l-8-8-8.6 8.6a2 2 0 0 0 0 2.8l5.2 5.2c.8.8 2 .8 2.8 0L19 11z"/><path d="M5 2l5 5"/><path d="M20 14c0 2.5 2 3.5 2 5a2 2 0 1 1-4 0c0-1.5 2-2.5 2-5z"/></svg>',
    eraser:  '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M20 20H7L3 16a2 2 0 0 1 0-2.8l9.9-9.9a2 2 0 0 1 2.8 0l5.6 5.6a2 2 0 0 1 0 2.8L13 20"/></svg>',
    undo:    '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7v6h6"/><path d="M21 17a9 9 0 0 0-9-9 9 9 0 0 0-6 2.3L3 13"/></svg>',
    trash:   '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/></svg>',
    volOn:   '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>',
    volOff:  '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>',
    send:    '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>',
    leave:   '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>',
    crown:   '<svg width="18" height="18" viewBox="0 0 24 24" fill="#eab308" stroke="#854d0e" stroke-width="1.6" stroke-linejoin="round"><path d="M2 18h20l-2-11-5 4-3-6-3 6-5-4-2 11z"/></svg>',
    check:   '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>'
};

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
        playTone(523.25, 0.00, 0.24, 'triangle', 0.14);
        playTone(659.25, 0.07, 0.26, 'triangle', 0.14);
        playTone(783.99, 0.14, 0.28, 'triangle', 0.15);
        playTone(1046.5, 0.22, 0.42, 'sine',     0.17);
    } else if (kind === 'otherCorrect') {
        playTone(659.25, 0.00, 0.18, 'sine', 0.08);
        playTone(880.00, 0.08, 0.24, 'sine', 0.08);
    } else if (kind === 'close') {
        playTone(440.0, 0.00, 0.10, 'triangle', 0.09);
        playTone(493.9, 0.10, 0.14, 'triangle', 0.09);
    } else if (kind === 'tick') {
        playTone(880.0, 0.00, 0.04, 'sine', 0.05);
    } else if (kind === 'wordPick') {
        playTone(440.0, 0.00, 0.18, 'sine', 0.08);
        playTone(554.4, 0.06, 0.22, 'sine', 0.09);
        playTone(659.3, 0.12, 0.28, 'sine', 0.10);
    } else if (kind === 'reveal') {
        playTone(392.0, 0.00, 0.22, 'triangle', 0.08);
        playTone(493.9, 0.08, 0.26, 'triangle', 0.08);
        playTone(587.3, 0.16, 0.36, 'sine',     0.09);
    } else if (kind === 'win') {
        playTone(523.25, 0.00, 0.22, 'triangle', 0.14);
        playTone(659.25, 0.10, 0.22, 'triangle', 0.14);
        playTone(783.99, 0.20, 0.24, 'triangle', 0.15);
        playTone(1046.5, 0.32, 0.30, 'triangle', 0.17);
        playTone(783.99, 0.46, 0.18, 'sine',     0.13);
        playTone(1046.5, 0.56, 0.55, 'sine',     0.18);
    } else if (kind === 'pop') {
        playTone(640.0, 0.00, 0.04, 'sine', 0.05);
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

    let tool = 'pen'; // 'pen' | 'fill' | 'eraser'
    let brushColor = '#1f1b18';
    let brushSize = 7;
    let isDrawing = false;
    let currentPts = [];
    let lastChunkSentMs = 0;

    // --- Sleek Minimalist Architectural CSS ---
    if (!document.getElementById('sk-styles')) {
        const st = document.createElement('style');
        st.id = 'sk-styles';
        st.textContent = `
            @keyframes skFloatUp {
                0%   { opacity: 0; transform: translate(-50%, 12px) scale(0.9); }
                18%  { opacity: 1; transform: translate(-50%, -4px) scale(1.02); }
                82%  { opacity: 1; transform: translate(-50%, -20px) scale(1); }
                100% { opacity: 0; transform: translate(-50%, -36px) scale(0.96); }
            }
            @keyframes skConfettiFall {
                0%   { opacity: 1; transform: translate3d(0, 0, 0) rotate(0deg); }
                100% { opacity: 0; transform: translate3d(var(--dx), var(--dy), 0) rotate(var(--rot)); }
            }
            @keyframes skPulseDot {
                0%, 100% { opacity: 0.35; transform: scale(0.85); }
                50%      { opacity: 1; transform: scale(1.15); }
            }
            @keyframes skHudPulse {
                0%   { box-shadow: 0 12px 32px rgba(24,18,14,0.16), 0 0 0 0 rgba(62,107,72,0.55); }
                70%  { box-shadow: 0 12px 32px rgba(24,18,14,0.16), 0 0 0 14px rgba(62,107,72,0); }
                100% { box-shadow: 0 12px 32px rgba(24,18,14,0.16), 0 0 0 0 rgba(62,107,72,0); }
            }
            .sk-confetti {
                position: fixed; z-index: 60; pointer-events: none;
                width: 8px; height: 8px; border-radius: 2px;
                animation: skConfettiFall 1.15s cubic-bezier(0.16, 0.84, 0.36, 1) forwards;
            }
            .sk-score-pop {
                position: fixed; top: 42%; left: 50%; z-index: 62; pointer-events: none;
                padding: 10px 22px; border-radius: 999px;
                background: #231e1a; color: #fffaf2; border: 1px solid rgba(255,255,255,0.14);
                font-size: 0.94rem; font-weight: 700; letter-spacing: 0.02em;
                box-shadow: 0 16px 38px rgba(20, 15, 11, 0.32);
                animation: skFloatUp 1.5s ease-out forwards;
            }

            /* Minimal Seat Action Pill */
            #skJoinPill {
                position: fixed; bottom: 26px; left: 50%; transform: translateX(-50%); z-index: 30;
                border: 1px solid rgba(35,30,26,0.14); background: rgba(255,252,247,0.94); color: #231e1a;
                padding: 10px 22px; border-radius: 999px; font-size: 0.86rem; font-weight: 700;
                letter-spacing: 0.01em; cursor: pointer;
                box-shadow: 0 12px 32px rgba(24,18,14,0.18); backdrop-filter: blur(16px);
                transition: transform 0.14s ease, background 0.14s ease;
            }
            #skJoinPill:hover { background: #ffffff; transform: translateX(-50%) translateY(-2px); }

            /* Sleek Architectural Top HUD Bar */
            #skTopPill {
                position: fixed; top: 16px; left: 50%; transform: translateX(-50%); z-index: 38;
                display: flex; align-items: center; gap: 14px;
                max-width: calc(100vw - 140px); padding: 7px 12px 7px 10px; border-radius: 999px;
                background: rgba(255,252,247,0.90); border: 1px solid rgba(35,30,26,0.10);
                box-shadow: 0 12px 32px rgba(24,18,14,0.16), inset 0 1px 0 rgba(255,255,255,0.8);
                backdrop-filter: blur(18px); color: #231e1a;
            }
            #skTopPill.pulse-ok { animation: skHudPulse 0.85s ease-out; }
            .sk-ring-wrap {
                position: relative; width: 34px; height: 34px; flex-shrink: 0;
                display: flex; align-items: center; justify-content: center;
            }
            .sk-ring-wrap svg { transform: rotate(-90deg); }
            .sk-ring-num {
                position: absolute; font-size: 0.72rem; font-weight: 800;
                font-variant-numeric: tabular-nums; color: #231e1a;
            }
            .sk-hud-mid {
                display: flex; flex-direction: column; align-items: center; gap: 1px; min-width: 120px;
            }
            .sk-eyebrow {
                font-size: 0.60rem; font-weight: 800; text-transform: uppercase;
                letter-spacing: 0.12em; color: #877b70;
            }
            .sk-word-tiles {
                display: flex; align-items: center; gap: 4px; padding: 1px 2px;
            }
            .sk-letter {
                min-width: 13px; text-align: center; font-size: 0.92rem; font-weight: 800;
                color: #231e1a; border-bottom: 2px solid rgba(35,30,26,0.28); line-height: 1.25;
            }
            .sk-letter.space { border-bottom: none; min-width: 8px; }
            .sk-letter.filled { border-bottom-color: #3e6b48; color: #2b5434; }
            .sk-status-line {
                display: inline-flex; align-items: center; gap: 7px;
                font-size: 0.82rem; font-weight: 700; color: #231e1a;
            }
            .sk-live-dot {
                width: 7px; height: 7px; border-radius: 50%; background: #3e6b48;
                animation: skPulseDot 1.3s ease-in-out infinite;
            }
            .sk-hud-actions { display: flex; align-items: center; gap: 5px; }
            .sk-btn {
                border: none; border-radius: 999px; padding: 6px 14px;
                background: #231e1a; color: #fffaf2; font-size: 0.74rem; font-weight: 700;
                letter-spacing: 0.01em; cursor: pointer; transition: opacity 0.12s ease, transform 0.1s ease;
            }
            .sk-btn:hover { opacity: 0.88; transform: translateY(-1px); }
            .sk-btn-sage { background: #3e6b48; color: #fff; }
            .sk-btn-ghost {
                background: rgba(35,30,26,0.06); color: #231e1a;
            }
            .sk-btn-ghost:hover { background: rgba(35,30,26,0.12); opacity: 1; }
            .sk-icon-btn {
                border: none; background: rgba(35,30,26,0.06); color: #4a4038;
                width: 30px; height: 30px; border-radius: 50%; cursor: pointer;
                display: inline-flex; align-items: center; justify-content: center;
                transition: background 0.12s ease, color 0.12s ease;
            }
            .sk-icon-btn:hover { background: rgba(35,30,26,0.13); color: #1f1b18; }

            /* Refined Word Picker & Podium Modal */
            #skWordPicker, #skPodium {
                position: fixed; top: 50%; left: 50%; transform: translate(-50%, -50%); z-index: 42;
                width: min(400px, calc(100vw - 28px)); padding: 22px 24px 20px; border-radius: 22px;
                background: rgba(255,252,247,0.96); border: 1px solid rgba(35,30,26,0.10);
                box-shadow: 0 28px 68px rgba(20,15,11,0.28); backdrop-filter: blur(20px);
                color: #231e1a; display: flex; flex-direction: column; align-items: center; gap: 14px;
            }
            .sk-pick-head { display: flex; flex-direction: column; align-items: center; gap: 3px; }
            .sk-pick-title { font-size: 1.05rem; font-weight: 800; letter-spacing: -0.01em; }
            .sk-choices { width: 100%; display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
            .sk-choice-btn {
                display: flex; flex-direction: column; align-items: center; gap: 3px;
                border: 1px solid rgba(35,30,26,0.12); background: #ffffff; color: #231e1a;
                padding: 14px 8px; border-radius: 14px; cursor: pointer;
                transition: transform 0.13s ease, background 0.13s ease, color 0.13s ease, border-color 0.13s ease;
            }
            .sk-choice-btn:hover { background: #231e1a; color: #fffaf2; border-color: #231e1a; transform: translateY(-2px); }
            .sk-choice-word { font-size: 0.90rem; font-weight: 800; text-transform: capitalize; }
            .sk-choice-len  { font-size: 0.64rem; font-weight: 600; opacity: 0.58; }

            .sk-podium-list { width: 100%; display: flex; flex-direction: column; gap: 6px; }
            .sk-podium-row {
                display: flex; align-items: center; justify-content: space-between;
                padding: 9px 12px; border-radius: 12px; background: rgba(35,30,26,0.045);
                font-size: 0.84rem; font-weight: 700;
            }
            .sk-podium-row.first { background: rgba(234,179,8,0.16); border: 1px solid rgba(202,138,4,0.32); }
            .sk-rank-num {
                width: 22px; height: 22px; border-radius: 50%; background: rgba(35,30,26,0.10);
                display: inline-flex; align-items: center; justify-content: center;
                font-size: 0.70rem; font-weight: 800; margin-right: 8px;
            }
            .sk-podium-row.first .sk-rank-num { background: #eab308; color: #231e1a; }

            /* Slim Guesser Feed & Input */
            #skGuessBox {
                position: fixed; bottom: 18px; right: 18px; z-index: 36;
                width: min(296px, calc(100vw - 36px));
                display: flex; flex-direction: column; gap: 6px; pointer-events: auto;
            }
            .sk-chat-feed {
                display: flex; flex-direction: column; gap: 4px; max-height: 140px; overflow-y: auto;
                padding: 8px 10px; border-radius: 16px;
                background: rgba(255,252,247,0.82); border: 1px solid rgba(35,30,26,0.09);
                backdrop-filter: blur(14px); font-size: 0.76rem; font-weight: 600; color: #2c251f;
            }
            .sk-msg-correct {
                display: flex; align-items: center; gap: 5px;
                color: #24683a; background: rgba(62,107,72,0.11); padding: 3px 8px; border-radius: 8px; font-weight: 700;
            }
            .sk-msg-sys { color: #877b70; font-size: 0.72rem; }
            .sk-guess-form {
                display: flex; align-items: center; gap: 5px; padding: 4px 5px 4px 12px; border-radius: 999px;
                background: rgba(255,252,247,0.95); border: 1px solid rgba(35,30,26,0.14);
                box-shadow: 0 10px 26px rgba(24,18,14,0.15); backdrop-filter: blur(14px);
            }
            .sk-guess-form.guessed { border-color: #3e6b48; background: rgba(242,251,245,0.96); }
            .sk-guess-input {
                flex: 1; min-width: 0; border: none; outline: none; background: transparent;
                font-size: 0.82rem; font-weight: 600; color: #231e1a; padding: 5px 0;
            }
            .sk-send-btn {
                width: 30px; height: 30px; border-radius: 50%; border: none;
                background: #231e1a; color: #fffaf2; cursor: pointer;
                display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0;
            }
            .sk-send-btn:hover { background: #3e6b48; }

            /* Studio-Grade Procreate-Style Drawing Pad */
            #skDrawOverlay {
                position: fixed; top: 54%; left: 50%; transform: translate(-50%, -50%); z-index: 40;
                display: flex; flex-direction: column; align-items: center; gap: 10px;
                padding: 10px; border-radius: 22px;
                background: rgba(255,252,247,0.94); border: 1px solid rgba(35,30,26,0.12);
                box-shadow: 0 28px 72px rgba(20,15,11,0.30); backdrop-filter: blur(18px);
            }
            #skDrawCanvas {
                width: min(680px, calc(100vw - 40px)); aspect-ratio: 16 / 9;
                background: #fffdf9; border-radius: 14px;
                border: 1px solid rgba(35,30,26,0.10);
                box-shadow: inset 0 1px 4px rgba(0,0,0,0.04);
                cursor: crosshair; touch-action: none; display: block;
            }
            .sk-dock {
                width: 100%; display: flex; align-items: center; justify-content: space-between;
                gap: 10px; flex-wrap: wrap; padding: 4px 6px 2px;
            }
            .sk-swatches {
                display: grid; grid-template-columns: repeat(8, 1fr); gap: 5px;
            }
            .sk-sw {
                width: 22px; height: 22px; border-radius: 7px; border: 1.5px solid rgba(35,30,26,0.16);
                cursor: pointer; transition: transform 0.1s ease, box-shadow 0.1s ease;
            }
            .sk-sw:hover { transform: scale(1.12); }
            .sk-sw.active {
                transform: scale(1.16); border-color: #231e1a;
                box-shadow: 0 0 0 2px #fffdf9, 0 0 0 3.5px #231e1a;
            }
            .sk-custom-col {
                width: 22px; height: 22px; border-radius: 7px; border: 1.5px dashed rgba(35,30,26,0.35);
                padding: 0; cursor: pointer; background: conic-gradient(red, yellow, lime, aqua, blue, magenta, red);
                overflow: hidden;
            }
            .sk-custom-col input { opacity: 0; width: 100%; height: 100%; cursor: pointer; }
            .sk-divider { width: 1px; height: 28px; background: rgba(35,30,26,0.12); }
            .sk-sizes { display: flex; align-items: center; gap: 4px; background: rgba(35,30,26,0.05); padding: 3px; border-radius: 999px; }
            .sk-sz-btn {
                width: 28px; height: 28px; border-radius: 50%; border: none; background: transparent;
                color: #4a4038; cursor: pointer; display: inline-flex; align-items: center; justify-content: center;
                transition: background 0.12s ease, color 0.12s ease;
            }
            .sk-sz-btn.active { background: #231e1a; color: #fffaf2; }
            .sk-tools { display: flex; align-items: center; gap: 4px; background: rgba(35,30,26,0.05); padding: 3px; border-radius: 999px; }
            .sk-tool-btn {
                width: 30px; height: 30px; border-radius: 50%; border: none; background: transparent;
                color: #4a4038; cursor: pointer; display: inline-flex; align-items: center; justify-content: center;
                transition: background 0.12s ease, color 0.12s ease;
            }
            .sk-tool-btn:hover { background: rgba(35,30,26,0.09); color: #1f1b18; }
            .sk-tool-btn.active { background: #231e1a; color: #fffaf2; }
            .sk-hidden { display: none !important; }
        `;
        document.head.appendChild(st);
    }

    function spawnConfetti(count = 28) {
        const cols = ['#d9483b', '#f2bd38', '#4c9c5e', '#2c9c92', '#326ec2', '#d96b9b'];
        const cx = window.innerWidth * 0.5, cy = window.innerHeight * 0.44;
        for (let i = 0; i < count; i++) {
            const el = document.createElement('div');
            el.className = 'sk-confetti';
            const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
            const spd = 85 + Math.random() * 190;
            el.style.left = cx + 'px'; el.style.top = cy + 'px';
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
        setTimeout(() => el.remove(), 1550);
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
            <button type="submit" class="sk-send-btn" title="Send">${ICO.send}</button>
        </form>
    `;
    document.body.appendChild(guessBox);

    const drawOverlay = document.createElement('div');
    drawOverlay.id = 'skDrawOverlay'; drawOverlay.className = 'sk-hidden';
    drawOverlay.innerHTML = `
        <canvas id="skDrawCanvas" width="960" height="540"></canvas>
        <div class="sk-dock">
            <div style="display:flex;align-items:center;gap:6px;">
                <div class="sk-swatches" id="skSwatches"></div>
                <label class="sk-custom-col" title="Custom Color"><input type="color" id="skCustomCol" value="#1f1b18" /></label>
            </div>
            <div class="sk-divider"></div>
            <div class="sk-sizes">
                <button type="button" class="sk-sz-btn" data-sksz="3" title="Fine"><span style="width:4px;height:4px;border-radius:50%;background:currentColor;"></span></button>
                <button type="button" class="sk-sz-btn active" data-sksz="7" title="Medium"><span style="width:8px;height:8px;border-radius:50%;background:currentColor;"></span></button>
                <button type="button" class="sk-sz-btn" data-sksz="14" title="Bold"><span style="width:12px;height:12px;border-radius:50%;background:currentColor;"></span></button>
                <button type="button" class="sk-sz-btn" data-sksz="24" title="Wide"><span style="width:16px;height:16px;border-radius:50%;background:currentColor;"></span></button>
            </div>
            <div class="sk-divider"></div>
            <div class="sk-tools">
                <button type="button" class="sk-tool-btn active" id="skPenBtn" title="Pen">${ICO.pen}</button>
                <button type="button" class="sk-tool-btn" id="skFillBtn" title="Fill Bucket">${ICO.fill}</button>
                <button type="button" class="sk-tool-btn" id="skEraserBtn" title="Eraser">${ICO.eraser}</button>
                <button type="button" class="sk-tool-btn" id="skUndoBtn" title="Undo">${ICO.undo}</button>
                <button type="button" class="sk-tool-btn" id="skClearBtn" title="Clear Canvas">${ICO.trash}</button>
            </div>
        </div>
    `;
    document.body.appendChild(drawOverlay);

    const drawCanvas = drawOverlay.querySelector('#skDrawCanvas');
    const drawCtx = drawCanvas.getContext('2d');
    const swWrap = drawOverlay.querySelector('#skSwatches');
    const customColInput = drawOverlay.querySelector('#skCustomCol');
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
            if (!r.ok || !d.ok) { if (showToast && d && d.error) showToast(d.error); }
            return d;
        } catch (_) { return { ok: false }; }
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
        ctx.fillStyle = '#fffdf9';
        ctx.fillRect(0, 0, w, h);

        if (st && (st.phase === 'waiting' || st.phase === 'choosing' || st.phase === 'finished') && (!strokes || strokes.length === 0)) {
            ctx.fillStyle = '#231e1a';
            ctx.font = '700 48px "Segoe UI", system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            const title = st.phase === 'choosing'
                ? ((st.players[st.drawerIdx]?.name || 'Artist') + ' is choosing a word')
                : (st.phase === 'finished' ? 'Match Complete' : 'Tidehop Skribble');
            ctx.fillText(title, w * 0.5, h * 0.43);
            ctx.fillStyle = '#877b70';
            ctx.font = '600 24px "Segoe UI", system-ui, sans-serif';
            const sub = st.phase === 'waiting'
                ? (`Take a seat to join  ·  ${(st.players || []).length} / 10 players`)
                : (st.phase === 'finished' ? 'Champion Crown awarded for 3 minutes' : 'Get ready to guess');
            ctx.fillText(sub, w * 0.5, h * 0.56);
            return;
        }

        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        for (let i = 0; i < strokes.length; i++) {
            const s = strokes[i];
            if (!s) continue;
            if (s.t === 'f') {
                floodFillCtx(ctx, s.x, s.y, s.c || '#fffdf9');
            } else if (Array.isArray(s.p) && s.p.length >= 2) {
                ctx.strokeStyle = s.c || '#1f1b18';
                ctx.lineWidth = Math.max(2, (s.w || 7) * (w / 960));
                ctx.beginPath();
                ctx.moveTo(s.p[0] * w, s.p[1] * h);
                if (s.p.length === 2) ctx.lineTo(s.p[0] * w + 0.5, s.p[1] * h + 0.5);
                else for (let k = 2; k < s.p.length; k += 2) ctx.lineTo(s.p[k] * w, s.p[k + 1] * h);
                ctx.stroke();
            }
        }

        if (st && st.phase === 'reveal' && st.wordHint) {
            ctx.fillStyle = 'rgba(35, 30, 26, 0.90)';
            ctx.fillRect(0, h - 78, w, 78);
            ctx.fillStyle = '#fffaf2';
            ctx.font = '700 32px "Segoe UI", system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('WORD  ·  ' + st.wordHint.toUpperCase(), w * 0.5, h - 39);
        }
    }

    function paintLeaderboard3D(st) {
        const canvases = getCanvases ? getCanvases() : null;
        if (!canvases || !canvases.leaderCanvas) return;
        const ctx = canvases.leaderCanvas.getContext('2d');
        const w = canvases.leaderCanvas.width, h = canvases.leaderCanvas.height;

        // Crisp high-contrast warm alabaster background
        ctx.fillStyle = '#f8f4ec';
        ctx.fillRect(0, 0, w, h);

        // Bold charcoal header + gold accent line
        ctx.fillStyle = '#1c1815';
        ctx.fillRect(0, 0, w, 138);
        ctx.fillStyle = '#eab308';
        ctx.fillRect(0, 138, w, 8);

        ctx.fillStyle = '#fffdf9';
        ctx.font = '800 50px "Segoe UI", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('LEADERBOARD', w * 0.5, 72);

        const pls = [...(st?.players || [])].sort((a, b) => b.score - a.score);
        if (pls.length === 0) {
            ctx.fillStyle = '#4a4038';
            ctx.font = '700 40px "Segoe UI", system-ui, sans-serif';
            ctx.fillText('Waiting for players...', w * 0.5, h * 0.50);
            ctx.fillStyle = '#7a6f66';
            ctx.font = '600 28px "Segoe UI", system-ui, sans-serif';
            ctx.fillText('Sit on any bench & press Join', w * 0.5, h * 0.57);
        } else {
            const topY = 172;
            const availH = h - topY - 26;
            const slots = Math.max(6, Math.min(10, pls.length));
            const rowH = Math.min(118, Math.floor(availH / slots));
            const cardH = rowH - 14;
            const fontSz = rowH >= 100 ? 40 : (rowH >= 84 ? 34 : 28);

            pls.slice(0, 10).forEach((pl, idx) => {
                const y = topY + idx * rowH;
                // High-contrast card surface
                ctx.fillStyle = pl.guessed ? '#e3f7ea' : (idx === 0 && pl.score > 0 ? '#fef6d8' : '#ffffff');
                ctx.beginPath();
                ctx.roundRect(28, y, w - 56, cardH, 18);
                ctx.fill();
                ctx.lineWidth = pl.guessed ? 4 : (idx === 0 && pl.score > 0 ? 4 : 2.5);
                ctx.strokeStyle = pl.guessed ? '#2f8548' : (idx === 0 && pl.score > 0 ? '#d99b06' : 'rgba(28,24,21,0.16)');
                ctx.stroke();

                const midY = y + cardH * 0.5;
                // Crisp circular rank badge
                const badgeR = Math.min(28, cardH * 0.32);
                const badgeX = 68;
                ctx.beginPath();
                ctx.arc(badgeX, midY, badgeR, 0, Math.PI * 2);
                ctx.fillStyle = idx === 0 ? '#eab308' : (idx === 1 ? '#94a3b8' : (idx === 2 ? '#d97706' : '#2c251f'));
                ctx.fill();
                ctx.fillStyle = idx === 0 ? '#1c1815' : '#ffffff';
                ctx.font = `800 ${Math.round(fontSz * 0.72)}px "Segoe UI", system-ui, sans-serif`;
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText(String(idx + 1), badgeX, midY + 1);

                // Player name (big, dark, ultra-legible!)
                ctx.textAlign = 'left';
                ctx.fillStyle = '#181411';
                ctx.font = `800 ${fontSz}px "Segoe UI", system-ui, sans-serif`;
                const nameText = pl.name.length > 13 ? (pl.name.slice(0, 12) + '…') : pl.name;
                ctx.fillText(nameText, 114, midY + 1);

                // Status tag pill (DRAWING / GUESSED)
                if (pl.drawing || pl.guessed) {
                    const tagTxt = pl.drawing ? 'DRAWING' : 'GUESSED';
                    ctx.font = '800 22px "Segoe UI", system-ui, sans-serif';
                    const tw = ctx.measureText(tagTxt).width + 24;
                    const tx = w - 210 - tw;
                    ctx.fillStyle = pl.drawing ? '#231e1a' : '#2a7a42';
                    ctx.beginPath();
                    ctx.roundRect(tx, midY - 19, tw, 38, 19);
                    ctx.fill();
                    ctx.fillStyle = '#ffffff';
                    ctx.textAlign = 'center';
                    ctx.fillText(tagTxt, tx + tw * 0.5, midY + 1);
                }

                // Bold right-aligned score
                ctx.textAlign = 'right';
                ctx.fillStyle = '#1f5e32';
                ctx.font = `900 ${fontSz + 2}px "Segoe UI", system-ui, sans-serif`;
                ctx.fillText(String(pl.score), w - 52, midY + 1);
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
            <button type="button" class="sk-sw ${(tool !== 'eraser' && brushColor.toLowerCase() === c.toLowerCase()) ? 'active' : ''}" data-skc="${c}" style="background:${c};"></button>
        `).join('');
        swWrap.querySelectorAll('[data-skc]').forEach((b) => {
            b.addEventListener('click', () => {
                brushColor = b.dataset.skc;
                customColInput.value = brushColor;
                if (tool === 'eraser') tool = 'pen';
                playSfx('pop');
                syncToolbarUI();
            });
        });
        drawOverlay.querySelector('#skPenBtn').classList.toggle('active', tool === 'pen');
        drawOverlay.querySelector('#skFillBtn').classList.toggle('active', tool === 'fill');
        drawOverlay.querySelector('#skEraserBtn').classList.toggle('active', tool === 'eraser');
        drawOverlay.querySelectorAll('[data-sksz]').forEach((b) => {
            b.classList.toggle('active', Number(b.dataset.sksz) === brushSize);
        });
    }
    syncToolbarUI();

    customColInput.addEventListener('input', () => {
        brushColor = customColInput.value;
        if (tool === 'eraser') tool = 'pen';
        syncToolbarUI();
    });
    drawOverlay.querySelectorAll('[data-sksz]').forEach((b) => {
        b.addEventListener('click', () => { brushSize = Number(b.dataset.sksz); playSfx('pop'); syncToolbarUI(); });
    });
    drawOverlay.querySelector('#skPenBtn').addEventListener('click', () => { tool = 'pen'; playSfx('pop'); syncToolbarUI(); });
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
        drawCtx.strokeStyle = (tool === 'eraser') ? '#fffdf9' : brushColor;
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
            const col = (tool === 'eraser') ? '#fffdf9' : brushColor;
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
            const col = (tool === 'eraser') ? '#fffdf9' : brushColor;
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
            showScorePop('Correct Guess!');
            topPill.classList.remove('pulse-ok');
            void topPill.offsetWidth;
            topPill.classList.add('pulse-ok');
        } else if (res && res.close) {
            playSfx('close');
            if (showToast) showToast('Almost — your guess is very close!');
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

    function buildWordTilesHtml(wordHint, isFullWord) {
        if (!wordHint) return '';
        const chars = isFullWord ? wordHint.toUpperCase().split('') : wordHint.split(' ');
        return `<div class="sk-word-tiles">${chars.map((ch) => {
            if (ch === '' || ch === ' ') return '<span class="sk-letter space"></span>';
            if (ch === '_') return '<span class="sk-letter">&nbsp;</span>';
            return `<span class="sk-letter filled">${ch}</span>`;
        }).join('')}</div>`;
    }

    function renderCountdownRing(sec, maxSec) {
        const r = 14, circ = 2 * Math.PI * r;
        const frac = Math.max(0, Math.min(1, sec / Math.max(1, maxSec)));
        const offset = circ * (1 - frac);
        const stroke = frac < 0.18 ? '#d9483b' : (frac < 0.40 ? '#e6a825' : '#3e6b48');
        return `
            <div class="sk-ring-wrap">
                <svg width="34" height="34" viewBox="0 0 34 34">
                    <circle cx="17" cy="17" r="${r}" fill="none" stroke="rgba(35,30,26,0.10)" stroke-width="3"/>
                    <circle cx="17" cy="17" r="${r}" fill="none" stroke="${stroke}" stroke-width="3"
                        stroke-linecap="round" stroke-dasharray="${circ.toFixed(1)}" stroke-dashoffset="${offset.toFixed(1)}"
                        style="transition:stroke-dashoffset 0.6s linear, stroke 0.3s ease;"/>
                </svg>
                <span class="sk-ring-num">${sec}</span>
            </div>
        `;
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
                        showScorePop('Champion Crown Awarded!');
                    }
                }
            }
            if (state.phase !== 'finished') podiumDismissed = false;
            lastTickSec = -1;
            lastGuessedCount = 0;
        }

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

        if (seatedAtSkribble && !state.joined) {
            joinPill.textContent = `Join Skribble  ·  ${(state.players || []).length} / 10`;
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

        // --- Sleek Architectural Top HUD Bar ---
        topPill.classList.remove('sk-hidden');
        const muteBtn = `<button type="button" class="sk-icon-btn" id="skMuteBtn" title="Toggle Audio">${sfxMuted ? ICO.volOff : ICO.volOn}</button>`;
        const leaveBtn = `<button type="button" class="sk-icon-btn" id="skLeaveBtn" title="Leave Skribble">${ICO.leave}</button>`;

        if (state.phase === 'waiting') {
            topPill.innerHTML = `
                <div class="sk-hud-mid" style="align-items:flex-start;padding-left:6px;">
                    <span class="sk-eyebrow">Skribble Lobby</span>
                    <span class="sk-status-line"><span class="sk-live-dot"></span>${state.players.length} / 10 seated</span>
                </div>
                <div class="sk-hud-actions">
                    ${state.players.length >= 2 ? `<button type="button" class="sk-btn sk-btn-sage" id="skStartBtn">Start Match</button>` : `<span style="font-size:0.72rem;color:#877b70;font-weight:600;padding:0 6px;">Need 2+ players</span>`}
                    ${muteBtn}${leaveBtn}
                </div>`;
        } else if (state.phase === 'finished') {
            topPill.innerHTML = `
                <div class="sk-hud-mid" style="align-items:flex-start;padding-left:6px;">
                    <span class="sk-eyebrow">Match Complete</span>
                    <span class="sk-status-line">${ICO.crown} Champion Crowned</span>
                </div>
                <div class="sk-hud-actions">
                    <button type="button" class="sk-btn sk-btn-sage" id="skStartBtn">Play Again</button>
                    ${muteBtn}${leaveBtn}
                </div>`;
        } else {
            const maxT = state.phase === 'choosing' ? 12 : (state.phase === 'reveal' ? 4 : 75);
            const drawerName = state.players[state.drawerIdx]?.name || 'Artist';
            let midBody = '';
            if (state.phase === 'choosing') {
                midBody = `<span class="sk-status-line"><span class="sk-live-dot"></span>${state.isDrawer ? 'Choose a word' : (drawerName + ' is choosing')}</span>`;
            } else if (state.phase === 'reveal') {
                midBody = buildWordTilesHtml(state.wordHint, true);
            } else {
                midBody = buildWordTilesHtml(state.wordHint, state.isDrawer);
            }
            topPill.innerHTML = `
                ${renderCountdownRing(state.timeLeft, maxT)}
                <div class="sk-hud-mid">
                    <span class="sk-eyebrow">Round ${state.round} of ${state.maxRounds}${state.phase === 'drawing' ? (state.isDrawer ? ' · Your Turn' : ' · ' + drawerName) : ''}</span>
                    ${midBody}
                </div>
                <div class="sk-hud-actions">${muteBtn}${leaveBtn}</div>`;
        }
        topPill.querySelector('#skStartBtn')?.addEventListener('click', () => { playSfx('pop'); postSk('/api/skribble/start'); });
        topPill.querySelector('#skLeaveBtn')?.addEventListener('click', () => postSk('/api/skribble/leave'));
        topPill.querySelector('#skMuteBtn')?.addEventListener('click', () => { sfxMuted = !sfxMuted; renderUI(); });

        // --- Sleek Word Picker Card ---
        if (state.phase === 'choosing' && state.isDrawer && (state.choices || []).length > 0) {
            if (document.pointerLockElement) document.exitPointerLock?.();
            wordPicker.classList.remove('sk-hidden');
            wordPicker.innerHTML = `
                <div class="sk-pick-head">
                    <span class="sk-eyebrow">Your Turn to Draw · ${state.timeLeft}s</span>
                    <span class="sk-pick-title">Choose a Word</span>
                </div>
                <div class="sk-choices">
                    ${state.choices.map((w, i) => `
                        <button type="button" class="sk-choice-btn" data-skpick="${i}">
                            <span class="sk-choice-word">${w}</span>
                            <span class="sk-choice-len">${w.length} letters</span>
                        </button>
                    `).join('')}
                </div>`;
            wordPicker.querySelectorAll('[data-skpick]').forEach((b) => {
                b.addEventListener('click', () => postSk('/api/skribble/pick', { idx: Number(b.dataset.skpick) }));
            });
        } else {
            wordPicker.classList.add('sk-hidden');
        }

        // --- Sleek Victory Podium ---
        if (state.phase === 'finished' && !podiumDismissed) {
            const ranked = [...(state.players || [])].sort((a, b) => b.score - a.score);
            const champ = ranked[0];
            podiumEl.classList.remove('sk-hidden');
            podiumEl.innerHTML = `
                <div class="sk-pick-head">
                    <span class="sk-eyebrow">Champion Crown · 3 Minutes</span>
                    <span class="sk-pick-title" style="display:inline-flex;align-items:center;gap:6px;">${ICO.crown} ${champ ? champ.name : 'Champion'} Wins</span>
                </div>
                <div class="sk-podium-list">
                    ${ranked.slice(0, 5).map((p, i) => `
                        <div class="sk-podium-row ${i === 0 ? 'first' : ''}">
                            <span><span class="sk-rank-num">${i + 1}</span>${p.name}</span>
                            <span style="color:#3e6b48;">${p.score} pts</span>
                        </div>
                    `).join('')}
                </div>
                <div style="display:flex;gap:8px;margin-top:2px;">
                    <button type="button" class="sk-btn sk-btn-sage" id="skPodAgain">Play Again</button>
                    <button type="button" class="sk-btn sk-btn-ghost" id="skPodClose">Close</button>
                </div>`;
            podiumEl.querySelector('#skPodAgain')?.addEventListener('click', () => postSk('/api/skribble/start'));
            podiumEl.querySelector('#skPodClose')?.addEventListener('click', () => { podiumDismissed = true; podiumEl.classList.add('sk-hidden'); });
        } else {
            podiumEl.classList.add('sk-hidden');
        }

        // --- Studio Drawing Pad ---
        if (state.phase === 'drawing' && state.isDrawer) {
            if (document.pointerLockElement) document.exitPointerLock?.();
            if (drawOverlay.classList.contains('sk-hidden')) {
                drawOverlay.classList.remove('sk-hidden');
                replayStrokesOnto(drawCtx, state.strokes || [], state);
            }
        } else {
            drawOverlay.classList.add('sk-hidden');
        }

        // --- Slim Guesser Box ---
        guessBox.classList.remove('sk-hidden');
        const me = state.players[state.myIdx];
        guessForm.classList.toggle('guessed', Boolean(me && me.guessed));
        const msgs = (state.chat || []).slice(-6);
        chatFeed.innerHTML = msgs.map((m) => {
            if (m.k === 'correct') return `<div class="sk-msg-correct">${ICO.check} <span>${m.t}</span></div>`;
            if (m.k === 'sys')     return `<div class="sk-msg-sys">${m.t}</div>`;
            return `<div><b>${m.s}</b> ${m.t}</div>`;
        }).join('');
        chatFeed.scrollTop = chatFeed.scrollHeight;
        guessInput.placeholder = state.isDrawer ? 'You are drawing...' : (me && me.guessed ? 'Word guessed — chat...' : 'Type your guess...');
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
