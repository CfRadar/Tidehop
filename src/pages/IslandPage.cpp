#include "pages/IslandPage.hpp"

void renderIslandPage(np::RenderContext& np) {
    np << R"html(
    <script type="importmap">
    {
        "imports": {
            "three": "https://unpkg.com/three@0.170.0/build/three.module.js",
            "three/addons/": "https://unpkg.com/three@0.170.0/examples/jsm/"
        }
    }
    </script>
    <style>
        :root {
            --cozy-cream: #fff8ee;
            --cozy-card: rgba(255, 248, 238, 0.94);
            --cozy-ink: #2f241c;
            --cozy-muted: #6f5b4b;
            --cozy-pine: #3e6b48;
            --cozy-pine-hover: #32583b;
            --cozy-border: rgba(140, 90, 60, 0.22);
            --cozy-danger: #b9382c;
        }
        * { box-sizing: border-box; }
        html, body {
            margin: 0 !important;
            padding: 0 !important;
            width: 100%;
            height: 100%;
            overflow: hidden;
            font-family: 'Segoe UI', system-ui, -apple-system, sans-serif;
            color: var(--cozy-ink);
            background: linear-gradient(175deg, #fde2b8 0%, #f4b27a 42%, #76b8ad 78%, #2a9d8f 100%) !important;
        }
        #canvasMount {
            position: fixed;
            inset: 0;
            z-index: 1;
            touch-action: none;
            user-select: none;
            -webkit-user-select: none;
            -webkit-touch-callout: none;
        }
        .imagica-topbar {
            position: fixed;
            top: 14px;
            left: 16px;
            right: 16px;
            display: flex;
            justify-content: space-between;
            align-items: center;
            pointer-events: none;
            z-index: 30;
            gap: 10px;
            flex-wrap: wrap;
        }
        .topbar-group {
            display: flex;
            align-items: center;
            gap: 8px;
            pointer-events: auto;
        }
        .imagica-pill {
            display: inline-flex;
            align-items: center;
            gap: 8px;
            padding: 8px 14px;
            border-radius: 999px;
            background: rgba(255, 248, 238, 0.88);
            border: 1px solid var(--cozy-border);
            box-shadow: 0 6px 20px rgba(47, 36, 28, 0.14);
            font-size: 0.86rem;
            font-weight: 700;
            color: var(--cozy-ink);
            backdrop-filter: blur(8px);
        }
        .pill-btn {
            cursor: pointer;
            transition: transform 0.12s ease, background 0.15s ease;
        }
        .pill-btn:hover {
            background: #fff;
            transform: translateY(-1px);
        }
        .dot-live {
            width: 9px; height: 9px; border-radius: 50%;
            background: #2a9d8f;
            box-shadow: 0 0 0 3px rgba(42, 157, 143, 0.22);
        }
        .dot-local {
            width: 9px; height: 9px; border-radius: 50%;
            background: #e9a23b;
            box-shadow: 0 0 0 3px rgba(233, 162, 59, 0.25);
        }
        .imagica-shell {
            position: fixed;
            inset: 0;
            display: flex;
            align-items: center;
            justify-content: center;
            padding: 24px;
            z-index: 20;
        }
        .cozy-card {
            width: 100%;
            max-width: 430px;
            background: var(--cozy-card);
            border: 2px solid var(--cozy-border);
            border-radius: 24px;
            padding: 30px 28px;
            box-shadow: 0 22px 50px rgba(47, 36, 28, 0.22);
            backdrop-filter: blur(12px);
        }
        .cozy-brand { text-align: center; margin-bottom: 20px; }
        .cozy-brand h1 { margin: 0; font-size: 1.95rem; letter-spacing: -0.02em; }
        .cozy-brand p { margin: 6px 0 0; color: var(--cozy-muted); font-size: 0.94rem; }
        .cozy-tabs {
            display: grid; grid-template-columns: 1fr 1fr; gap: 8px;
            background: rgba(140, 90, 60, 0.1); padding: 5px; border-radius: 14px; margin-bottom: 18px;
        }
        .cozy-tab {
            border: none; background: transparent; padding: 10px 12px; border-radius: 10px;
            font-weight: 700; font-size: 0.92rem; color: var(--cozy-muted); cursor: pointer;
        }
        .cozy-tab.active {
            background: #fff; color: var(--cozy-ink); box-shadow: 0 2px 8px rgba(47, 36, 28, 0.1);
        }
        .cozy-field { margin-bottom: 14px; }
        .cozy-field label { display: block; font-size: 0.83rem; font-weight: 700; color: var(--cozy-muted); margin-bottom: 5px; }
        .cozy-field input {
            width: 100%; padding: 11px 14px; border-radius: 12px;
            border: 1.5px solid var(--cozy-border); background: #fff; color: var(--cozy-ink);
            font-size: 0.96rem; outline: none;
        }
        .cozy-field input:focus { border-color: var(--cozy-pine); }
        .cozy-btn {
            width: 100%; border: none; border-radius: 14px; padding: 13px 16px;
            font-size: 0.98rem; font-weight: 700; cursor: pointer;
            background: var(--cozy-pine); color: #fff8ee;
            box-shadow: 0 6px 16px rgba(62, 107, 72, 0.28);
        }
        .cozy-btn:hover { background: var(--cozy-pine-hover); }
        .cozy-btn:disabled { opacity: 0.65; cursor: not-allowed; }
        .cozy-error {
            display: none; margin-bottom: 14px; padding: 10px 12px; border-radius: 10px;
            background: rgba(185, 56, 44, 0.12); color: var(--cozy-danger);
            font-size: 0.88rem; font-weight: 600;
        }
        .cozy-error.show { display: block; }

        /* In-World HUD */
        #interactPrompt {
            position: fixed;
            bottom: 84px;
            left: 50%;
            transform: translateX(-50%);
            z-index: 25;
            padding: 10px 20px;
            border-radius: 999px;
            background: rgba(47, 36, 28, 0.86);
            color: #fff8ee;
            font-weight: 700;
            font-size: 0.95rem;
            box-shadow: 0 8px 24px rgba(0, 0, 0, 0.25);
            pointer-events: none;
            transition: opacity 0.15s ease;
        }
        #controlsBar {
            position: fixed;
            bottom: 16px;
            left: 50%;
            transform: translateX(-50%);
            z-index: 25;
            padding: 8px 16px;
            border-radius: 999px;
            background: rgba(255, 248, 238, 0.84);
            border: 1px solid var(--cozy-border);
            font-size: 0.8rem;
            font-weight: 600;
            color: var(--cozy-ink);
            backdrop-filter: blur(8px);
            pointer-events: none;
            white-space: nowrap;
        }
        #toastMsg {
            position: fixed;
            top: 68px;
            left: 50%;
            transform: translateX(-50%);
            z-index: 35;
            padding: 9px 18px;
            border-radius: 12px;
            background: rgba(62, 107, 72, 0.94);
            color: #fff8ee;
            font-weight: 700;
            font-size: 0.88rem;
            box-shadow: 0 8px 24px rgba(0,0,0,0.18);
            pointer-events: none;
        }
        #loadingOverlay {
            position: fixed;
            inset: 0;
            z-index: 28;
            display: flex;
            align-items: center;
            justify-content: center;
            background: rgba(253, 226, 184, 0.88);
            backdrop-filter: blur(6px);
            font-weight: 700;
            font-size: 1.1rem;
        }
        #wardrobeDrawer {
            position: fixed;
            top: 16px;
            right: 16px;
            bottom: 16px;
            width: 376px;
            max-width: calc(100vw - 32px);
            background: rgba(255, 248, 238, 0.96);
            border: 1px solid var(--cozy-border);
            border-radius: 22px;
            box-shadow: 0 22px 54px rgba(47, 36, 28, 0.26);
            backdrop-filter: blur(14px);
            z-index: 35;
            display: flex;
            flex-direction: column;
            overflow: hidden;
        }
        .wd-head {
            display: flex;
            align-items: center;
            justify-content: space-between;
            padding: 14px 16px 10px;
            border-bottom: 1px solid var(--cozy-border);
        }
        .wd-tabs {
            display: grid;
            grid-template-columns: repeat(5, 1fr);
            gap: 4px;
            padding: 8px 12px;
            border-bottom: 1px solid var(--cozy-border);
            background: rgba(140, 90, 60, 0.05);
        }
        .wd-tab {
            border: 1px solid transparent;
            background: transparent;
            color: var(--cozy-muted);
            padding: 6px 2px;
            border-radius: 9px;
            font-size: 0.72rem;
            font-weight: 700;
            cursor: pointer;
            text-align: center;
        }
        .wd-tab.active {
            background: var(--cozy-pine);
            color: #ffffff;
        }
        .wd-chip-theme {
            display: block;
            font-size: 0.62rem;
            opacity: 0.72;
            font-weight: 600;
            margin-top: 1px;
        }
        .wd-head h2 { margin: 0; font-size: 1.05rem; color: var(--cozy-ink); }
        .wd-close {
            border: none;
            background: rgba(140, 90, 60, 0.12);
            color: var(--cozy-ink);
            width: 30px; height: 30px;
            border-radius: 999px;
            font-weight: 700;
            cursor: pointer;
        }
        .wd-body {
            flex: 1;
            overflow-y: auto;
            padding: 12px 16px;
            display: flex;
            flex-direction: column;
            gap: 13px;
        }
        .wd-sec-label {
            font-size: 0.74rem;
            font-weight: 700;
            text-transform: uppercase;
            letter-spacing: 0.05em;
            color: var(--cozy-muted);
            margin-bottom: 6px;
        }
        .wd-swatches { display: flex; flex-wrap: wrap; gap: 7px; }
        .wd-swatch {
            width: 28px; height: 28px;
            border-radius: 999px;
            border: 2px solid rgba(47, 36, 28, 0.18);
            cursor: pointer;
            transition: transform 0.12s ease, box-shadow 0.12s ease;
        }
        .wd-swatch:hover { transform: scale(1.1); }
        .wd-swatch.active {
            border-color: var(--cozy-ink);
            box-shadow: 0 0 0 2px #fff8ee, 0 0 0 4px var(--cozy-pine);
        }
        .wd-chips { display: flex; flex-wrap: wrap; gap: 6px; }
        .wd-chip {
            border: 1px solid var(--cozy-border);
            background: #ffffff;
            color: var(--cozy-ink);
            padding: 6px 10px;
            border-radius: 10px;
            font-size: 0.78rem;
            font-weight: 600;
            cursor: pointer;
        }
        .wd-chip.active {
            background: var(--cozy-pine);
            color: #ffffff;
            border-color: var(--cozy-pine);
        }
        .wd-foot {
            display: flex;
            gap: 8px;
            padding: 12px 16px;
            border-top: 1px solid var(--cozy-border);
            background: rgba(255, 248, 238, 0.96);
        }
        .wd-btn-sec {
            flex: 0 0 auto;
            padding: 10px 12px;
            border-radius: 12px;
            border: 1px solid var(--cozy-border);
            background: #ffffff;
            color: var(--cozy-ink);
            font-weight: 700;
            font-size: 0.84rem;
            cursor: pointer;
        }
        .wd-btn-pri {
            flex: 1;
            padding: 10px 14px;
            border-radius: 12px;
            border: none;
            background: var(--cozy-pine);
            color: #ffffff;
            font-weight: 700;
            font-size: 0.88rem;
            cursor: pointer;
        }
        .wd-btn-pri:hover { background: var(--cozy-pine-hover); }
        /* Skin Color Wheel inside Wardrobe */
        .wd-wheel-wrap {
            display: flex;
            flex-direction: column;
            align-items: center;
            gap: 10px;
            padding: 8px 0 4px;
        }
        .wd-wheel-stage {
            position: relative;
            width: 210px;
            height: 210px;
            border-radius: 50%;
            box-shadow: 0 8px 24px rgba(47, 36, 28, 0.16), inset 0 0 0 2px rgba(255,255,255,0.7);
            cursor: crosshair;
            touch-action: none;
        }
        #skinWheelCanvas {
            width: 210px;
            height: 210px;
            border-radius: 50%;
            display: block;
        }
        #skinWheelDot {
            position: absolute;
            width: 18px;
            height: 18px;
            border-radius: 50%;
            border: 3px solid #ffffff;
            box-shadow: 0 2px 8px rgba(0,0,0,0.45);
            transform: translate(-50%, -50%);
            pointer-events: none;
            left: 50%;
            top: 50%;
        }
        .wd-val-row {
            width: 100%;
            display: flex;
            align-items: center;
            gap: 10px;
        }
        .wd-val-row input[type="range"] {
            flex: 1;
            accent-color: var(--cozy-pine);
            cursor: pointer;
        }
        .wd-color-preview {
            display: flex;
            align-items: center;
            gap: 8px;
            font-size: 0.8rem;
            font-weight: 700;
            color: var(--cozy-ink);
        }
        .wd-color-dot {
            width: 22px;
            height: 22px;
            border-radius: 50%;
            border: 2px solid rgba(47, 36, 28, 0.25);
        }
        /* Easy-Access Radial Facial Expression & Emote Wheels (Press G or B anywhere!) */
        #faceWheelOverlay, #emoteWheelOverlay {
            position: fixed;
            inset: 0;
            z-index: 40;
            display: flex;
            align-items: center;
            justify-content: center;
            background: rgba(25, 18, 14, 0.22);
            backdrop-filter: blur(2px);
        }
        /* Roblox-Style Press-Enter World Chat (minimal, auto-fades when idle) */
        #worldChatWrap {
            position: fixed;
            left: 16px;
            bottom: 18px;
            z-index: 31;
            width: min(310px, calc(100vw - 32px));
            display: flex;
            flex-direction: column;
            gap: 6px;
            pointer-events: none;
        }
        #worldChatFeed {
            display: flex;
            flex-direction: column;
            gap: 4px;
            transition: opacity 0.4s ease;
        }
        .wc-line {
            align-self: flex-start;
            max-width: 100%;
            padding: 5px 11px;
            border-radius: 13px;
            background: rgba(26, 20, 16, 0.66);
            color: #fffaf2;
            font-size: 0.78rem;
            font-weight: 600;
            backdrop-filter: blur(8px);
            word-break: break-word;
            box-shadow: 0 4px 12px rgba(0, 0, 0, 0.16);
        }
        .wc-line b { color: #ffd466; margin-right: 4px; }
        #worldChatForm {
            pointer-events: auto;
            display: flex;
            align-items: center;
            gap: 6px;
            padding: 5px 6px 5px 13px;
            border-radius: 999px;
            background: rgba(255, 252, 247, 0.96);
            border: 1.5px solid rgba(47, 36, 28, 0.22);
            box-shadow: 0 12px 30px rgba(24, 18, 14, 0.24);
            backdrop-filter: blur(14px);
        }
        #worldChatInput {
            flex: 1;
            min-width: 0;
            border: none;
            outline: none;
            background: transparent;
            font-size: 0.84rem;
            font-weight: 600;
            color: var(--cozy-ink);
        }
        .wc-send-btn {
            border: none;
            border-radius: 999px;
            padding: 6px 12px;
            background: #231e1a;
            color: #fffaf2;
            font-size: 0.74rem;
            font-weight: 700;
            cursor: pointer;
        }
        .wd-mythic-card {
            display: flex;
            flex-direction: column;
            align-items: center;
            padding: 10px 8px;
            border-radius: 14px;
            cursor: pointer;
            text-align: center;
            transition: transform 0.14s ease, box-shadow 0.14s ease;
        }
        .wd-mythic-card:hover { transform: translateY(-2px); }
        .wd-mythic-gold {
            background: linear-gradient(145deg, #fff6cf, #f7c948 65%, #e89b2d);
            border: 2px solid #d99b06;
            color: #2c1e06;
            box-shadow: 0 6px 18px rgba(234, 179, 8, 0.30);
        }
        .wd-mythic-void {
            background: linear-gradient(145deg, #2b1242, #180926 70%, #3b0764);
            border: 2px solid #9333ea;
            color: #f3e8ff;
            box-shadow: 0 6px 18px rgba(147, 51, 234, 0.34);
        }
        .wd-mythic-card.active {
            box-shadow: 0 0 0 3px #fff8ee, 0 0 0 5px var(--cozy-pine);
        }
        .fw-ring {
            position: relative;
            width: 320px;
            height: 320px;
            border-radius: 50%;
            background: radial-gradient(circle, rgba(255,248,238,0.18) 28%, rgba(255,248,238,0.88) 29%, rgba(255,248,238,0.92) 100%);
            border: 2px solid rgba(140, 90, 60, 0.26);
            box-shadow: 0 24px 64px rgba(32, 22, 16, 0.34);
            backdrop-filter: blur(12px);
        }
        .fw-center {
            position: absolute;
            left: 50%;
            top: 50%;
            transform: translate(-50%, -50%);
            width: 104px;
            height: 104px;
            border-radius: 50%;
            background: rgba(255, 248, 238, 0.96);
            border: 2px solid var(--cozy-border);
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            text-align: center;
            pointer-events: none;
            box-shadow: 0 6px 18px rgba(47, 36, 28, 0.14);
        }
        .fw-center-emoji { font-size: 1.7rem; line-height: 1.1; }
        .fw-center-label { font-size: 0.72rem; font-weight: 700; color: var(--cozy-ink); margin-top: 2px; }
        .fw-center-hint  { font-size: 0.62rem; color: var(--cozy-muted); margin-top: 2px; }
        .fw-slot {
            position: absolute;
            left: 50%;
            top: 50%;
            width: 72px;
            height: 72px;
            margin: -36px 0 0 -36px;
            border-radius: 50%;
            border: 2px solid rgba(140, 90, 60, 0.22);
            background: rgba(255, 255, 255, 0.94);
            color: var(--cozy-ink);
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            cursor: pointer;
            transition: transform 0.12s ease, background 0.12s ease, border-color 0.12s ease;
            box-shadow: 0 4px 12px rgba(47, 36, 28, 0.12);
        }
        .fw-slot:hover, .fw-slot.active {
            background: var(--cozy-pine);
            color: #ffffff;
            border-color: var(--cozy-pine);
            transform: var(--slot-pos) scale(1.13);
        }
        .fw-slot-emoji { font-size: 1.35rem; line-height: 1.1; }
        .fw-slot-name  { font-size: 0.62rem; font-weight: 700; margin-top: 2px; }
        #menuToggleBtn {
            position: fixed;
            top: 16px;
            right: 16px;
            width: 42px;
            height: 42px;
            border-radius: 50%;
            border: 1px solid var(--cozy-border);
            background: rgba(255, 248, 238, 0.86);
            color: var(--cozy-ink);
            font-size: 1.15rem;
            font-weight: 700;
            display: flex;
            align-items: center;
            justify-content: center;
            cursor: pointer;
            z-index: 32;
            backdrop-filter: blur(10px);
            box-shadow: 0 6px 20px rgba(47, 36, 28, 0.16);
            transition: transform 0.14s ease, background 0.14s ease;
        }
        #menuToggleBtn:hover {
            background: #ffffff;
            transform: scale(1.06);
        }
        #touchQuickToggleBtn, #fullscreenToggleBtn {
            position: fixed;
            top: 16px;
            width: 44px;
            height: 44px;
            border-radius: 50%;
            border: 1.5px solid rgba(232, 206, 152, 0.55);
            background: radial-gradient(circle at 30% 25%, #3a4359, #222838);
            color: #f3e6c8;
            font-size: 1.05rem;
            display: flex;
            align-items: center;
            justify-content: center;
            cursor: pointer;
            z-index: 34;
            padding: 0;
            backdrop-filter: blur(12px);
            box-shadow: 0 8px 24px rgba(10, 12, 22, 0.40), inset 0 1px 0 rgba(255, 245, 220, 0.20);
            transition: transform 0.14s ease, border-color 0.14s ease, box-shadow 0.14s ease, background 0.14s ease;
        }
        #touchQuickToggleBtn { right: 68px; }
        #fullscreenToggleBtn { right: 120px; }
        #touchQuickToggleBtn svg, #fullscreenToggleBtn svg {
            width: 19px; height: 19px; stroke: currentColor; fill: none;
            stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; display: block;
        }
        #touchQuickToggleBtn:hover, #fullscreenToggleBtn:hover {
            transform: scale(1.06);
            border-color: #f4dfab;
            box-shadow: 0 0 16px rgba(232, 206, 152, 0.36), 0 10px 24px rgba(10, 12, 22, 0.46);
        }
        #touchQuickToggleBtn.active, #fullscreenToggleBtn.active {
            background: linear-gradient(180deg, #e7cc8c, #caa65d);
            color: #1f1910;
            border-color: #f7e6bd;
        }
        #wdRotateHint {
            position: fixed;
            bottom: 22px;
            left: 25%;
            transform: translateX(-50%);
            z-index: 34;
            padding: 7px 15px;
            border-radius: 999px;
            background: rgba(24, 28, 40, 0.82);
            border: 1px solid rgba(232, 206, 152, 0.38);
            color: #f3e6c8;
            font-size: 0.76rem;
            font-weight: 700;
            letter-spacing: 0.02em;
            backdrop-filter: blur(10px);
            pointer-events: none;
            box-shadow: 0 8px 24px rgba(8, 10, 18, 0.36);
        }
        @keyframes menuPop {
            from { opacity: 0; transform: translateX(18px) scale(0.985); }
            to   { opacity: 1; transform: translateX(0) scale(1); }
        }
        /* --- GENSHIN IMPACT PAIMON-STYLE RIGHT MENU --- */
        #menuToggleBtn {
            position: fixed;
            top: 16px;
            right: 16px;
            width: 44px;
            height: 44px;
            border-radius: 50%;
            border: 1.5px solid rgba(232, 206, 152, 0.65);
            background: radial-gradient(circle at 30% 25%, #3a4359, #222838);
            color: #f3e6c8;
            font-size: 1.18rem;
            display: flex;
            align-items: center;
            justify-content: center;
            cursor: pointer;
            box-shadow: 0 8px 24px rgba(10, 12, 22, 0.42), inset 0 1px 0 rgba(255, 245, 220, 0.22);
            backdrop-filter: blur(12px);
            z-index: 34;
            transition: transform 0.14s ease, border-color 0.14s ease, box-shadow 0.14s ease;
        }
        #menuToggleBtn:hover {
            border-color: #f4dfab;
            box-shadow: 0 0 18px rgba(232, 206, 152, 0.40), 0 10px 26px rgba(10, 12, 22, 0.48);
            transform: scale(1.06);
        }
        #gameMenu {
            position: fixed;
            top: 68px;
            right: 16px;
            width: 332px;
            max-height: calc(100vh - 84px);
            overflow-y: auto;
            scrollbar-width: thin;
            scrollbar-color: rgba(232, 206, 152, 0.35) transparent;
            background: linear-gradient(175deg, rgba(35, 41, 56, 0.95) 0%, rgba(24, 28, 40, 0.97) 100%);
            border: 1.5px solid rgba(232, 206, 152, 0.40);
            border-radius: 18px;
            box-shadow: 0 28px 70px rgba(8, 10, 20, 0.62), inset 0 1px 0 rgba(255, 246, 224, 0.12), inset 0 0 0 1px rgba(232, 206, 152, 0.08);
            backdrop-filter: blur(22px);
            z-index: 33;
            padding: 14px;
            display: flex;
            flex-direction: column;
            gap: 11px;
            color: #ece4d2;
            animation: menuPop 0.18s cubic-bezier(0.2, 0.9, 0.3, 1);
        }
        .gm-profile {
            position: relative;
            display: flex;
            align-items: center;
            gap: 12px;
            padding: 12px 13px;
            border-radius: 13px;
            background: linear-gradient(135deg, rgba(212, 178, 114, 0.22) 0%, rgba(64, 86, 128, 0.32) 55%, rgba(28, 34, 48, 0.65) 100%);
            border: 1px solid rgba(232, 206, 152, 0.34);
            box-shadow: inset 0 1px 0 rgba(255, 248, 228, 0.16);
        }
        .gm-avatar-orb {
            width: 46px;
            height: 46px;
            border-radius: 50%;
            background: radial-gradient(circle at 30% 28%, #f8e3a8, #c5984b);
            color: #201a12;
            font-size: 1.18rem;
            font-weight: 900;
            display: flex;
            align-items: center;
            justify-content: center;
            border: 2px solid #f4dfab;
            box-shadow: 0 0 0 3px rgba(232, 206, 152, 0.18), 0 6px 16px rgba(0, 0, 0, 0.36);
            flex-shrink: 0;
        }
        .gm-prof-meta { flex: 1; min-width: 0; }
        .gm-name-row { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
        .gm-name { font-size: 1.00rem; font-weight: 800; color: #fbf4e4; letter-spacing: 0.01em; text-shadow: 0 1px 3px rgba(0,0,0,0.4); }
        .gm-sub  { font-size: 0.71rem; color: #b7c0d4; display: flex; align-items: center; gap: 6px; margin-top: 3px; font-weight: 600; }
        .gm-divider {
            display: flex;
            align-items: center;
            gap: 8px;
            color: rgba(232, 206, 152, 0.45);
            font-size: 0.58rem;
            letter-spacing: 0.14em;
            text-transform: uppercase;
            font-weight: 800;
            margin: -2px 2px;
        }
        .gm-divider::before, .gm-divider::after {
            content: '';
            flex: 1;
            height: 1px;
            background: linear-gradient(90deg, transparent, rgba(232, 206, 152, 0.32), transparent);
        }
        .gm-tiles {
            display: grid;
            grid-template-columns: repeat(4, 1fr);
            gap: 7px;
        }
        .gm-tile {
            position: relative;
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            gap: 5px;
            padding: 12px 4px 9px;
            border-radius: 12px;
            border: 1px solid rgba(232, 206, 152, 0.18);
            background: linear-gradient(180deg, rgba(255, 255, 255, 0.065), rgba(255, 255, 255, 0.025));
            color: #efe4cc;
            cursor: pointer;
            box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.06);
            transition: transform 0.13s ease, background 0.13s ease, border-color 0.13s ease, box-shadow 0.13s ease;
        }
        .gm-tile:hover {
            background: linear-gradient(180deg, rgba(232, 206, 152, 0.22), rgba(232, 206, 152, 0.09));
            border-color: rgba(244, 223, 171, 0.72);
            color: #fffaf0;
            transform: translateY(-2px);
            box-shadow: 0 6px 18px rgba(0, 0, 0, 0.32), 0 0 12px rgba(232, 206, 152, 0.22);
        }
        .gm-tile.active {
            background: linear-gradient(180deg, rgba(232, 206, 152, 0.26), rgba(212, 176, 106, 0.12));
            border-color: #e8ce98;
            color: #fff8e7;
        }
        .gm-tile-ico { display: flex; align-items: center; justify-content: center; width: 22px; height: 22px; color: #edd7a3; }
        .gm-tile-ico svg { width: 19px; height: 19px; stroke: currentColor; fill: none; stroke-width: 1.9; stroke-linecap: round; stroke-linejoin: round; }
        .gm-tile-lbl { font-size: 0.69rem; font-weight: 700; color: #e9e0cc; letter-spacing: 0.01em; }
        .gm-kbd {
            display: inline-block;
            padding: 1px 5px;
            border-radius: 4px;
            background: rgba(15, 18, 28, 0.55);
            border: 1px solid rgba(232, 206, 152, 0.24);
            font-size: 0.58rem;
            font-weight: 800;
            color: #d9c394;
            font-family: inherit;
        }
        .gm-tile .gm-kbd {
            position: absolute;
            top: 4px;
            right: 4px;
            padding: 0 4px;
            font-size: 0.54rem;
            line-height: 1.45;
            opacity: 0.82;
        }
        .gm-btn {
            width: 100%;
            text-align: left;
            padding: 8px 11px;
            border-radius: 10px;
            border: 1px solid rgba(232, 206, 152, 0.22);
            background: rgba(255, 255, 255, 0.055);
            color: #f3ead6;
            font-size: 0.77rem;
            font-weight: 700;
            cursor: pointer;
            display: flex;
            align-items: center;
            justify-content: space-between;
            transition: transform 0.1s ease, background 0.12s ease, border-color 0.12s ease;
        }
        .gm-btn:hover { background: rgba(232, 206, 152, 0.16); border-color: rgba(244, 223, 171, 0.65); transform: translateY(-1px); }
        .gm-btn-danger {
            justify-content: center;
            gap: 6px;
            color: #f5b3aa;
            background: rgba(196, 68, 56, 0.14);
            border-color: rgba(224, 102, 90, 0.34);
            padding: 8px 12px;
        }
        .gm-btn-danger:hover { background: rgba(196, 68, 56, 0.28); border-color: rgba(244, 134, 122, 0.72); color: #fff0ee; }
        .gm-admin-box {
            display: flex;
            flex-direction: column;
            gap: 6px;
            padding: 9px 10px;
            border-radius: 12px;
            background: linear-gradient(135deg, rgba(226, 184, 96, 0.14), rgba(164, 122, 48, 0.07));
            border: 1px solid rgba(238, 202, 124, 0.38);
        }
        .gm-sec-lbl {
            font-size: 0.63rem;
            font-weight: 800;
            text-transform: uppercase;
            letter-spacing: 0.10em;
            color: #ebd08c;
            padding: 0 2px;
        }
        .gm-audio-box {
            background: rgba(15, 19, 29, 0.48);
            border: 1px solid rgba(232, 206, 152, 0.20);
            border-radius: 12px;
            padding: 9px 11px;
            display: flex;
            flex-direction: column;
            gap: 7px;
        }
        .gm-audio-row {
            display: flex;
            align-items: center;
            gap: 8px;
            font-size: 0.72rem;
            font-weight: 700;
            color: #dfd6c3;
        }
        .gm-audio-row input[type="range"] {
            flex: 1;
            accent-color: #e4c57e;
            cursor: pointer;
            height: 4px;
        }
        .gm-audio-val {
            width: 30px;
            text-align: right;
            font-size: 0.66rem;
            color: #c6b89a;
            font-variant-numeric: tabular-nums;
        }
        .gm-mute-btn {
            border: 1px solid rgba(232, 206, 152, 0.36);
            background: rgba(232, 206, 152, 0.12);
            color: #f3e4bf;
            border-radius: 999px;
            padding: 2px 10px;
            font-size: 0.66rem;
            font-weight: 800;
            cursor: pointer;
            transition: background 0.12s ease, color 0.12s ease;
        }
        .gm-mute-btn:hover { background: rgba(232, 206, 152, 0.26); }
        .gm-mute-btn.muted { background: #e4c57e; color: #1f1b14; border-color: #f4dfab; }
        .gm-keys {
            display: grid;
            grid-template-columns: repeat(2, 1fr);
            gap: 5px 8px;
            font-size: 0.67rem;
            font-weight: 600;
            color: #a9b3c8;
            background: rgba(15, 19, 29, 0.42);
            border: 1px solid rgba(232, 206, 152, 0.12);
            padding: 8px 10px;
            border-radius: 11px;
        }
        .gm-key-item { display: flex; align-items: center; gap: 5px; }
        .gm-server-box {
            display: flex;
            flex-direction: column;
            gap: 8px;
            padding: 10px 11px;
            border-radius: 12px;
            background: rgba(15, 19, 29, 0.50);
            border: 1px solid rgba(232, 206, 152, 0.22);
        }
        .gm-srv-head {
            display: flex;
            align-items: center;
            justify-content: space-between;
            font-size: 0.80rem;
            font-weight: 800;
            color: #f4ecd9;
        }
        .gm-srv-pill {
            display: inline-flex;
            align-items: center;
            gap: 5px;
            padding: 2px 9px;
            border-radius: 999px;
            background: rgba(94, 212, 178, 0.14);
            border: 1px solid rgba(94, 212, 178, 0.36);
            color: #8cebd0;
            font-size: 0.69rem;
            font-weight: 800;
        }
        .gm-srv-code-row {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 6px;
            background: rgba(232, 206, 152, 0.10);
            border: 1px dashed rgba(232, 206, 152, 0.55);
            border-radius: 9px;
            padding: 6px 9px;
            font-size: 0.75rem;
            font-weight: 800;
            color: #f6e4b8;
            letter-spacing: 0.08em;
        }
        .gm-mini-btn {
            border: 1px solid rgba(244, 223, 171, 0.45);
            background: linear-gradient(180deg, #e7cc8c, #caa65d);
            color: #1f1910;
            padding: 6px 11px;
            border-radius: 9px;
            font-size: 0.72rem;
            font-weight: 800;
            cursor: pointer;
            transition: filter 0.12s ease, transform 0.1s ease;
        }
        .gm-mini-btn:hover { filter: brightness(1.08); transform: translateY(-1px); }
        .gm-code-form {
            display: flex;
            background: rgba(12, 15, 24, 0.68);
            border: 1px solid rgba(232, 206, 152, 0.22);
            border-radius: 10px;
            padding: 3px;
            gap: 4px;
        }
        .gm-code-input {
            flex: 1;
            min-width: 0;
            padding: 5px 8px;
            border: none;
            outline: none;
            background: transparent;
            font-size: 0.74rem;
            font-weight: 800;
            color: #f5ebd6;
            text-transform: uppercase;
            letter-spacing: 0.10em;
        }
        .gm-code-input::placeholder { color: rgba(190, 198, 216, 0.45); }
        .gm-role-badge {
            display: inline-flex;
            align-items: center;
            gap: 3px;
            padding: 2px 8px;
            border-radius: 999px;
            font-size: 0.63rem;
            font-weight: 800;
            background: rgba(114, 198, 165, 0.18);
            border: 1px solid rgba(114, 198, 165, 0.38);
            color: #9de8cc;
        }
        .gm-role-admin { background: rgba(240, 196, 94, 0.22); border-color: rgba(244, 212, 126, 0.55); color: #fbe097; }
        .gm-role-host  { background: rgba(116, 178, 232, 0.20); border-color: rgba(138, 196, 245, 0.45); color: #b6dcfc; }
        .wd-grid {
            display: grid;
            grid-template-columns: repeat(3, 1fr);
            gap: 8px;
        }
        .wd-card {
            display: flex;
            flex-direction: column;
            align-items: center;
            padding: 7px 5px 8px;
            border-radius: 14px;
            border: 2px solid rgba(140, 90, 60, 0.16);
            background: #ffffff;
            color: var(--cozy-ink);
            cursor: pointer;
            transition: transform 0.12s ease, border-color 0.12s ease, box-shadow 0.12s ease;
            text-align: center;
        }
        .wd-card:hover {
            transform: translateY(-2px);
            border-color: rgba(62, 107, 72, 0.48);
            box-shadow: 0 8px 18px rgba(47, 36, 28, 0.12);
        }
        .wd-card.active {
            border-color: var(--cozy-pine);
            background: rgba(62, 107, 72, 0.10);
            box-shadow: 0 0 0 2px rgba(62, 107, 72, 0.22);
        }
        .wd-card-img-wrap {
            width: 78px;
            height: 78px;
            border-radius: 11px;
            background: radial-gradient(circle, #fffdf8 20%, #f3e5cf 100%);
            display: flex;
            align-items: center;
            justify-content: center;
            overflow: hidden;
            margin-bottom: 5px;
        }
        .wd-card-img {
            width: 76px;
            height: 76px;
            object-fit: contain;
            pointer-events: none;
        }
        .wd-card-none { font-size: 1.7rem; opacity: 0.55; }
        .wd-card-name {
            font-size: 0.72rem;
            font-weight: 700;
            line-height: 1.15;
            color: var(--cozy-ink);
        }
        .wd-card-theme {
            font-size: 0.60rem;
            font-weight: 700;
            color: var(--cozy-muted);
            margin-top: 2px;
        }
        /* Mobile Touch Controls & Rearrangeable Layout Editor */
        #mobileHud {
            position: fixed;
            inset: 0;
            z-index: 26;
            pointer-events: none;
            user-select: none;
            -webkit-user-select: none;
            -webkit-touch-callout: none;
            touch-action: none;
        }
        #mobileHud.edit-mode {
            pointer-events: auto;
            background:
                linear-gradient(to right, rgba(255, 248, 238, 0.14) 1px, transparent 1px),
                linear-gradient(to bottom, rgba(255, 248, 238, 0.14) 1px, transparent 1px),
                rgba(20, 15, 11, 0.34);
            background-size: 44px 44px, 44px 44px, 100% 100%;
        }
        .mc-item {
            position: fixed;
            pointer-events: auto;
            touch-action: none;
            transform: translate(-50%, -50%) scale(var(--mc-scale, 1));
            opacity: var(--mc-opacity, 0.88);
            transition: box-shadow 0.14s ease, border-color 0.14s ease;
        }
        #mobileHud.edit-mode .mc-item {
            cursor: grab;
            outline: 2px dashed rgba(255, 248, 238, 0.82);
            outline-offset: 6px;
            border-radius: 50%;
            opacity: 1 !important;
        }
        #mobileHud.edit-mode .mc-item.selected {
            outline: 3px solid #ffd447;
            box-shadow: 0 0 0 8px rgba(255, 212, 71, 0.25);
        }
        #mobileHud.edit-mode .mc-item:active {
            cursor: grabbing;
        }
        .mc-joy-base {
            width: 126px;
            height: 126px;
            border-radius: 50%;
            background: radial-gradient(circle, rgba(255, 248, 238, 0.18) 0%, rgba(255, 248, 238, 0.30) 68%, rgba(47, 36, 28, 0.28) 100%);
            border: 2.5px solid rgba(255, 248, 238, 0.62);
            box-shadow: 0 10px 28px rgba(25, 18, 12, 0.28), inset 0 0 18px rgba(255, 248, 238, 0.18);
            backdrop-filter: blur(6px);
            display: flex;
            align-items: center;
            justify-content: center;
        }
        .mc-joy-ring {
            position: absolute;
            width: 96px;
            height: 96px;
            border-radius: 50%;
            border: 1.5px dashed rgba(255, 248, 238, 0.38);
            pointer-events: none;
        }
        .mc-joy-knob {
            width: 52px;
            height: 52px;
            border-radius: 50%;
            background: radial-gradient(circle at 35% 32%, #fffdf8 0%, #f5e2c6 62%, #d8b58a 100%);
            border: 2.5px solid rgba(62, 107, 72, 0.85);
            box-shadow: 0 6px 18px rgba(25, 18, 12, 0.38);
            pointer-events: none;
            transform: translate3d(0, 0, 0);
            transition: transform 0.06s ease-out;
        }
        .mc-joy-base.active .mc-joy-knob {
            transition: none;
            border-color: #ffd447;
            box-shadow: 0 6px 22px rgba(255, 212, 71, 0.45);
        }
        .mc-btn {
            border-radius: 50%;
            border: 2.5px solid rgba(255, 248, 238, 0.72);
            background: rgba(47, 36, 28, 0.52);
            color: #fff8ee;
            backdrop-filter: blur(8px);
            box-shadow: 0 8px 22px rgba(20, 14, 10, 0.32);
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            gap: 1px;
            cursor: pointer;
            font-family: inherit;
            padding: 0;
        }
        .mc-btn:active, .mc-btn.pressed {
            background: rgba(62, 107, 72, 0.88);
            border-color: #ffd447;
            transform: translate(-50%, -50%) scale(calc(var(--mc-scale, 1) * 0.93));
        }
        .mc-btn-lg { width: 72px; height: 72px; }
        .mc-btn-md { width: 62px; height: 62px; }
        .mc-btn-sm { width: 52px; height: 52px; }
        .mc-btn-ico { font-size: 1.28rem; line-height: 1; pointer-events: none; }
        .mc-btn-lbl { font-size: 0.58rem; font-weight: 800; letter-spacing: 0.04em; text-transform: uppercase; opacity: 0.92; pointer-events: none; }
        .mc-btn.glow {
            background: rgba(62, 107, 72, 0.90);
            border-color: #ffd447;
            box-shadow: 0 0 0 5px rgba(255, 212, 71, 0.28), 0 10px 24px rgba(20, 14, 10, 0.35);
        }
        #layoutEditorBar {
            position: fixed;
            top: 14px;
            left: 50%;
            transform: translateX(-50%);
            z-index: 45;
            display: flex;
            align-items: center;
            gap: 10px;
            flex-wrap: wrap;
            justify-content: center;
            max-width: calc(100vw - 24px);
            padding: 10px 14px;
            border-radius: 20px;
            background: rgba(255, 248, 238, 0.96);
            border: 1.5px solid var(--cozy-border);
            box-shadow: 0 16px 42px rgba(30, 20, 12, 0.32);
            backdrop-filter: blur(14px);
        }
        .le-tag {
            font-size: 0.76rem;
            font-weight: 800;
            color: var(--cozy-ink);
            padding: 4px 10px;
            border-radius: 999px;
            background: rgba(62, 107, 72, 0.14);
            white-space: nowrap;
        }
        .le-slider-grp {
            display: flex;
            align-items: center;
            gap: 6px;
            font-size: 0.72rem;
            font-weight: 700;
            color: var(--cozy-muted);
        }
        .le-slider-grp input[type="range"] {
            width: 82px;
            accent-color: var(--cozy-pine);
            cursor: pointer;
        }
        .le-actions {
            display: flex;
            gap: 6px;
        }
        .le-btn {
            border: none;
            border-radius: 10px;
            padding: 7px 11px;
            font-size: 0.74rem;
            font-weight: 800;
            cursor: pointer;
        }
        .le-btn-reset { background: rgba(140, 90, 60, 0.14); color: var(--cozy-ink); }
        .le-btn-done  { background: var(--cozy-pine); color: #ffffff; }
        .gm-mobile-row {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 6px;
        }
        .gm-mobile-btn {
            padding: 8px 9px;
            border-radius: 10px;
            border: 1px solid rgba(232, 206, 152, 0.20);
            background: rgba(255, 255, 255, 0.055);
            color: #ece4d2;
            font-size: 0.72rem;
            font-weight: 700;
            cursor: pointer;
            text-align: center;
            transition: background 0.12s ease, border-color 0.12s ease;
        }
        .gm-mobile-btn:hover { background: rgba(232, 206, 152, 0.16); border-color: rgba(244, 223, 171, 0.6); }
        .gm-mobile-btn.active {
            background: rgba(232, 206, 152, 0.22);
            border-color: #e8ce98;
            color: #fff6df;
        }
        /* --- RESPONSIVE PHONE (PORTRAIT & LANDSCAPE) + PC ERGONOMICS --- */
        @media (max-width: 860px), (max-height: 540px) {
            #menuToggleBtn, #touchQuickToggleBtn, #fullscreenToggleBtn {
                top: max(10px, env(safe-area-inset-top));
                width: 38px;
                height: 38px;
                font-size: 1.0rem;
            }
            #menuToggleBtn       { right: max(10px, env(safe-area-inset-right)); }
            #touchQuickToggleBtn { right: calc(max(10px, env(safe-area-inset-right)) + 44px); }
            #fullscreenToggleBtn { right: calc(max(10px, env(safe-area-inset-right)) + 88px); }
            #gameMenu {
                top: calc(max(10px, env(safe-area-inset-top)) + 44px);
                right: max(10px, env(safe-area-inset-right));
                width: min(304px, 78vw);
                max-height: calc(100dvh - 64px);
                padding: 11px;
                gap: 8px;
                border-radius: 15px;
            }
            .gm-profile { padding: 9px 10px; gap: 9px; }
            .gm-avatar-orb { width: 38px; height: 38px; font-size: 1rem; }
            .gm-tile { padding: 9px 3px 7px; gap: 3px; }
            .gm-tile-lbl { font-size: 0.64rem; }
            .gm-keys { display: none; }
            #faceWheelRing, #emoteWheelRing { transform: scale(0.76); }
            #interactPrompt { bottom: auto; top: 56px; font-size: 0.78rem; padding: 6px 12px; }
            #worldChatFeed { max-width: 58vw; bottom: 10px; left: 10px; font-size: 0.72rem; }
            #worldChatForm { width: min(260px, 68vw); bottom: 10px; left: 10px; }
            #skTopPill { top: 8px; padding: 5px 9px; gap: 8px; max-width: calc(100vw - 148px); }
            #skDrawOverlay { top: 54%; padding: 6px; border-radius: 14px; max-width: 92vw; max-height: 78dvh; }
            #skDrawCanvas { width: min(520px, 86vw); max-height: 48dvh; }
            #skGuessBox { width: min(230px, 46vw); bottom: 8px; right: 8px; }
            .sk-chat-feed { max-height: 78px; font-size: 0.70rem; }
            #tgBoardOverlay, #tgPicker { max-width: 88vw !important; max-height: 82dvh !important; overflow-y: auto; }
            #tgCardHand { max-width: 94vw !important; bottom: 8px !important; }
        }
        /* Landscape Phone Wardrobe: sleek right half drawer, character framed on left! */
        @media (max-height: 540px) and (min-width: 541px) {
            #wardrobeDrawer {
                top: 8px;
                right: 8px;
                bottom: 8px;
                width: min(46vw, 310px);
                border-radius: 16px;
            }
            .wd-head { padding: 10px 12px 6px; }
            .wd-tabs { padding: 4px 10px 8px; gap: 4px; }
            .wd-body { padding: 8px 10px; }
            .wd-foot { padding: 8px 10px; }
            #wdRotateHint { left: 26%; bottom: 12px; font-size: 0.68rem; padding: 5px 11px; }
        }
        /* Portrait Phone Wardrobe: sleek bottom 46% sheet, character clearly visible on top! */
        @media (max-width: 560px) and (orientation: portrait) {
            #wardrobeDrawer {
                top: auto;
                left: 0;
                right: 0;
                bottom: 0;
                width: 100%;
                max-width: 100%;
                height: 46dvh;
                border-radius: 20px 20px 0 0;
            }
            .wd-head { padding: 10px 14px 6px; }
            .wd-tabs { padding: 4px 12px 8px; }
            .wd-body { padding: 8px 12px; }
            .wd-foot { padding: 8px 12px calc(8px + env(safe-area-inset-bottom)); }
            #wdRotateHint { left: 50%; bottom: calc(46dvh + 10px); font-size: 0.70rem; padding: 5px 12px; }
        }
        .hidden { display: none !important; }
        /* Central Aim Dot Reticle (for 1st-Person & 3D Tabletop Aiming!) */
        #centerReticle {
            position: fixed;
            top: 50%;
            left: 50%;
            transform: translate(-50%, -50%);
            z-index: 29;
            pointer-events: none;
            display: flex;
            flex-direction: column;
            align-items: center;
            gap: 8px;
        }
        #reticleDot {
            width: 7px;
            height: 7px;
            border-radius: 50%;
            background: rgba(255, 250, 242, 0.94);
            box-shadow: 0 0 0 2px rgba(26, 18, 12, 0.58), 0 2px 6px rgba(0, 0, 0, 0.35);
            transition: transform 0.10s ease, background 0.10s ease, box-shadow 0.10s ease;
        }
        #centerReticle.locked #reticleDot {
            transform: scale(1.55);
            background: #4de08a;
            box-shadow: 0 0 0 2px rgba(26, 18, 12, 0.72), 0 0 12px rgba(77, 224, 138, 0.85);
        }
        #reticleHint {
            padding: 3px 10px;
            border-radius: 999px;
            background: rgba(26, 18, 12, 0.78);
            color: #fff8ee;
            font-size: 0.72rem;
            font-weight: 800;
            white-space: nowrap;
            box-shadow: 0 4px 12px rgba(0, 0, 0, 0.28);
        }
    </style>

    <div id="canvasMount"></div>

    <button type="button" id="fullscreenToggleBtn" class="hidden" title="Toggle Fullscreen">
        <svg viewBox="0 0 24 24"><polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/></svg>
    </button>
    <button type="button" id="touchQuickToggleBtn" class="hidden" title="Toggle Touch Controls">
        <svg viewBox="0 0 24 24"><rect x="5" y="2" width="14" height="20" rx="2"/><line x1="12" y1="18" x2="12.01" y2="18"/></svg>
    </button>
    <button type="button" id="menuToggleBtn" class="hidden" title="Menu (Esc)">&#9776;</button>
    <div id="wdRotateHint" class="hidden">&#8596; Drag to rotate &middot; Scroll to zoom</div>

    <aside id="gameMenu" class="hidden">
        <div class="gm-profile">
            <div class="gm-avatar-orb" id="avatarOrb">I</div>
            <div class="gm-prof-meta">
                <div class="gm-name-row">
                    <span class="gm-name" id="userBadge"></span>
                    <span class="gm-role-badge" id="roleBadge">Islander</span>
                </div>
                <div class="gm-sub">
                    <span class="dot-live" id="dbDot"></span>
                    <span id="dbLabel">Online &middot; Tidehop</span>
                </div>
            </div>
        </div>

        <div class="gm-divider">&#10022; Quick Menu &#10022;</div>

        <div class="gm-tiles">
            <button type="button" class="gm-tile" id="wardrobeBtn">
                <kbd class="gm-kbd">E</kbd>
                <span class="gm-tile-ico"><svg viewBox="0 0 24 24"><path d="M20.38 3.46L16 2a4 4 0 0 1-8 0L3.62 3.46a2 2 0 0 0-1.34 2.23l.58 3.47a1 1 0 0 0 .99.84H6v10c0 1.1.9 2 2 2h8a2 2 0 0 0 2-2V10h2.15a1 1 0 0 0 .99-.84l.58-3.47a2 2 0 0 0-1.34-2.23z"/></svg></span>
                <span class="gm-tile-lbl">Style</span>
            </button>
            <button type="button" class="gm-tile" id="faceWheelBtn">
                <kbd class="gm-kbd">G</kbd>
                <span class="gm-tile-ico"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><path d="M8 14s1.5 2 4 2 4-2 4-2"/><line x1="9" y1="9" x2="9.01" y2="9"/><line x1="15" y1="9" x2="15.01" y2="9"/></svg></span>
                <span class="gm-tile-lbl">Face</span>
            </button>
            <button type="button" class="gm-tile" id="emoteMenuBtn">
                <kbd class="gm-kbd">B</kbd>
                <span class="gm-tile-ico"><svg viewBox="0 0 24 24"><path d="M12 2l2.4 7.4H22l-6.2 4.5 2.4 7.4L12 16.8l-6.2 4.5 2.4-7.4L2 9.4h7.6z"/></svg></span>
                <span class="gm-tile-lbl">Emotes</span>
            </button>
            <button type="button" class="gm-tile" id="gamesOpenBtn">
                <kbd class="gm-kbd">UNO</kbd>
                <span class="gm-tile-ico"><svg viewBox="0 0 24 24"><rect x="2" y="6" width="20" height="12" rx="3"/><line x1="6" y1="12" x2="10" y2="12"/><line x1="8" y1="10" x2="8" y2="14"/><circle cx="15.5" cy="11" r="1"/><circle cx="18" cy="13" r="1"/></svg></span>
                <span class="gm-tile-lbl">Games</span>
            </button>
            <button type="button" class="gm-tile" id="chatMenuBtn">
                <kbd class="gm-kbd">&#8629;</kbd>
                <span class="gm-tile-ico"><svg viewBox="0 0 24 24"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg></span>
                <span class="gm-tile-lbl">Chat</span>
            </button>
            <button type="button" class="gm-tile" id="camToggleBtn">
                <kbd class="gm-kbd">V</kbd>
                <span class="gm-tile-ico"><svg viewBox="0 0 24 24"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg></span>
                <span class="gm-tile-lbl" id="camTileLbl">3rd</span>
            </button>
            <button type="button" class="gm-tile" id="mobileCtrlToggleBtn">
                <span class="gm-tile-ico"><svg viewBox="0 0 24 24"><rect x="5" y="2" width="14" height="20" rx="2"/><line x1="12" y1="18" x2="12.01" y2="18"/></svg></span>
                <span class="gm-tile-lbl">Touch</span>
            </button>
            <button type="button" class="gm-tile" id="editControlsBtn">
                <span class="gm-tile-ico"><svg viewBox="0 0 24 24"><line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/></svg></span>
                <span class="gm-tile-lbl">Layout</span>
            </button>
        </div>

        <div class="gm-server-box">
            <div class="gm-srv-head">
                <span id="srvName">Middle Island #1</span>
                <span class="gm-srv-pill"><span id="srvCount">1 / 20</span></span>
            </div>
            <div class="gm-srv-code-row hidden" id="srvCodeRow">
                <span>CODE: <span id="srvCodeVal">------</span></span>
                <button type="button" class="gm-mini-btn" id="copyCodeBtn">Copy</button>
            </div>
            <div style="display:flex;gap:6px;">
                <button type="button" class="gm-mini-btn" style="flex:1;" id="createPrivBtn">+ Private World</button>
                <button type="button" class="gm-mini-btn hidden" style="flex:1;background:rgba(255,255,255,0.12);color:#f3ead6;" id="joinPubBtn">Public World</button>
            </div>
            <div class="gm-code-form">
                <input type="text" maxlength="6" class="gm-code-input" id="joinCodeInput" placeholder="INVITE CODE" />
                <button type="button" class="gm-mini-btn" id="joinCodeBtn">Join</button>
            </div>
        </div>

        <div class="gm-admin-box hidden" id="adminToolsBox">
            <div class="gm-sec-lbl">&#10022; Admin Powers</div>
            <button type="button" class="gm-btn" id="timeToggleBtn"><span>Sky: Real-Time</span><kbd class="gm-kbd">T</kbd></button>
            <button type="button" class="gm-btn" id="flyToggleBtn"><span>Fly Mode: OFF</span><kbd class="gm-kbd">F</kbd></button>
        </div>

        <div class="gm-audio-box">
            <div style="display:flex;align-items:center;justify-content:space-between;">
                <span class="gm-sec-lbl">&#10022; Audio &amp; Music</span>
                <button type="button" id="audioMuteBtn" class="gm-mute-btn">Mute</button>
            </div>
            <label class="gm-audio-row">
                <span style="width:46px;">Master</span>
                <input type="range" id="volMasterSlider" min="0" max="100" value="78">
                <span id="volMasterVal" class="gm-audio-val">78%</span>
            </label>
            <label class="gm-audio-row">
                <span style="width:46px;">Music</span>
                <input type="range" id="volMusicSlider" min="0" max="100" value="55">
                <span id="volMusicVal" class="gm-audio-val">55%</span>
            </label>
            <label class="gm-audio-row">
                <span style="width:46px;">SFX</span>
                <input type="range" id="volSfxSlider" min="0" max="100" value="80">
                <span id="volSfxVal" class="gm-audio-val">80%</span>
            </label>
        </div>

        <div class="gm-keys">
            <div class="gm-key-item"><kbd class="gm-kbd">WASD</kbd> Move</div>
            <div class="gm-key-item"><kbd class="gm-kbd">Shift</kbd> Jog</div>
            <div class="gm-key-item"><kbd class="gm-kbd">Space</kbd> Jump</div>
            <div class="gm-key-item"><kbd class="gm-kbd">Alt</kbd> Lock Mouse</div>
        </div>

        <button type="button" class="gm-btn gm-btn-danger" id="logoutBtn">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>
            Sign Out
        </button>
    </aside>

    <main class="imagica-shell" id="authShell">
        <section class="cozy-card" id="authView">
            <div class="cozy-brand">
                <h1>Welcome to Tidehop</h1>
                <p>A cozy 3D island hub to hang out, customize, draw &amp; chill.</p>
            </div>

            <div class="cozy-tabs">
                <button type="button" class="cozy-tab active" id="tabLogin">Sign In</button>
                <button type="button" class="cozy-tab" id="tabRegister">Create Account</button>
            </div>

            <div class="cozy-error" id="authError"></div>

            <form id="authForm">
                <div class="cozy-field">
                    <label for="usernameInput">Username</label>
                    <input id="usernameInput" type="text" autocomplete="username" placeholder="e.g. cozy_scout" required />
                </div>
                <div class="cozy-field hidden" id="displayNameWrap">
                    <label for="displayNameInput">Display Name</label>
                    <input id="displayNameInput" type="text" placeholder="e.g. Sunny" />
                </div>
                <div class="cozy-field">
                    <label for="passwordInput">Password</label>
                    <input id="passwordInput" type="password" autocomplete="current-password" placeholder="At least 6 characters" required />
                </div>
                <button type="submit" class="cozy-btn" id="authSubmitBtn">Step Onto the Island</button>
            </form>
        </section>
    </main>

    <div id="loadingOverlay" class="hidden">Loading cozy 3D Middle Island...</div>
    <div id="centerReticle" class="hidden">
        <div id="reticleDot"></div>
        <div id="reticleHint" class="hidden"></div>
    </div>
    <div id="interactPrompt" class="hidden"></div>
    <div id="toastMsg" class="hidden"></div>

    <!-- Mobile Touch HUD (Rearrangeable Joystick & Controls) -->
    <div id="mobileHud" class="hidden">
        <div class="mc-item mc-joy-base" id="mc_joy" data-mc-id="joy" data-mc-label="Joystick">
            <div class="mc-joy-ring"></div>
            <div class="mc-joy-knob" id="mcJoyKnob"></div>
        </div>
        <button type="button" class="mc-item mc-btn mc-btn-lg" id="mc_jump" data-mc-id="jump" data-mc-label="Jump">
            <span class="mc-btn-ico">&#11014;&#65039;</span>
            <span class="mc-btn-lbl" id="mcJumpLbl">Jump</span>
        </button>
        <button type="button" class="mc-item mc-btn mc-btn-md" id="mc_interact" data-mc-id="interact" data-mc-label="Interact">
            <span class="mc-btn-ico">&#9995;</span>
            <span class="mc-btn-lbl">Use</span>
        </button>
        <button type="button" class="mc-item mc-btn mc-btn-sm" id="mc_face" data-mc-id="face" data-mc-label="Face">
            <span class="mc-btn-ico">&#128522;</span>
            <span class="mc-btn-lbl">Face</span>
        </button>
        <button type="button" class="mc-item mc-btn mc-btn-sm" id="mc_cam" data-mc-id="cam" data-mc-label="Camera">
            <span class="mc-btn-ico">&#128247;</span>
            <span class="mc-btn-lbl">Cam</span>
        </button>
        <button type="button" class="mc-item mc-btn mc-btn-md hidden" id="mc_flydown" data-mc-id="flydown" data-mc-label="Fly Down">
            <span class="mc-btn-ico">&#11015;&#65039;</span>
            <span class="mc-btn-lbl">Down</span>
        </button>
    </div>

    <!-- Floating Layout Editor Bar -->
    <div id="layoutEditorBar" class="hidden">
        <span class="le-tag" id="leSelectedTag">Drag any control</span>
        <label class="le-slider-grp">Size
            <input type="range" id="leSizeSlider" min="0.65" max="1.55" step="0.05" value="1" />
        </label>
        <label class="le-slider-grp">Opacity
            <input type="range" id="leOpacitySlider" min="0.35" max="1.0" step="0.05" value="0.88" />
        </label>
        <div class="le-actions">
            <button type="button" class="le-btn le-btn-reset" id="leResetBtn">Reset</button>
            <button type="button" class="le-btn le-btn-done" id="leDoneBtn">Save &amp; Done</button>
        </div>
    </div>
    <aside id="wardrobeDrawer" class="hidden">
        <div class="wd-head">
            <h2>&#128085; Islander Wardrobe</h2>
            <button type="button" class="wd-close" id="wdCloseBtn">&times;</button>
        </div>
        <div class="wd-tabs" id="wdTabs"></div>
        <div class="wd-body" id="wdBody"></div>
        <div class="wd-foot">
            <button type="button" class="wd-btn-sec" id="wdRandBtn">&#127922; Random</button>
            <button type="button" class="wd-btn-pri" id="wdSaveBtn">Save Look</button>
        </div>
    </aside>
    <div id="faceWheelOverlay" class="hidden">
        <div class="fw-ring" id="faceWheelRing">
            <div class="fw-center">
                <div class="fw-center-emoji" id="fwCenterEmoji">&#128524;</div>
                <div class="fw-center-label" id="fwCenterLabel">Expressions</div>
                <div class="fw-center-hint">Click or press G</div>
            </div>
        </div>
    </div>
    <div id="emoteWheelOverlay" class="hidden">
        <div class="fw-ring" id="emoteWheelRing">
            <div class="fw-center">
                <div class="fw-center-emoji" id="ewCenterEmoji">&#128075;</div>
                <div class="fw-center-label" id="ewCenterLabel">Emotes</div>
                <div class="fw-center-hint">Click or press B</div>
            </div>
        </div>
    </div>
    <div id="worldChatWrap" class="hidden">
        <div id="worldChatFeed"></div>
        <form id="worldChatForm" class="hidden">
            <input type="text" id="worldChatInput" maxlength="120" autocomplete="off" placeholder="Say something... (Enter to send)" />
            <button type="submit" class="wc-send-btn">Send</button>
        </form>
    </div>

    <script type="module">
        import { startIsland3D, AVATAR_CATALOG, FACE_EXPRESSIONS, EMOTE_CATALOG, ADMIN_MYTHIC_OUTFITS, ADMIN_MYTHIC_SETS, tidehopAudio } from '/game/island3d.js?v=26';
        import { createTableGamesController } from '/game/table_games.js?v=5';
        import { createSkribbleController } from '/game/skribble.js?v=6';

        // Ensure mobile viewport disables pinch-zooming the page itself
        (function ensureMobileViewport() {
            let vp = document.querySelector('meta[name="viewport"]');
            if (!vp) {
                vp = document.createElement('meta');
                vp.name = 'viewport';
                document.head.appendChild(vp);
            }
            vp.content = 'width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover';
        })();

        let mode = 'login';
        let gameInstance = null;
        let currentUser = null;
        let draftAvatar = null;
        let activeWdTab = 'skin';
        let toastTimer = null;

        const authShell = document.getElementById('authShell');
        const tabLogin = document.getElementById('tabLogin');
        const tabRegister = document.getElementById('tabRegister');
        const displayNameWrap = document.getElementById('displayNameWrap');
        const authSubmitBtn = document.getElementById('authSubmitBtn');
        const authError = document.getElementById('authError');
        const authForm = document.getElementById('authForm');
        const userBadge = document.getElementById('userBadge');
        const roleBadge = document.getElementById('roleBadge');
        const srvName = document.getElementById('srvName');
        const srvCount = document.getElementById('srvCount');
        const srvCodeRow = document.getElementById('srvCodeRow');
        const srvCodeVal = document.getElementById('srvCodeVal');
        const copyCodeBtn = document.getElementById('copyCodeBtn');
        const createPrivBtn = document.getElementById('createPrivBtn');
        const joinPubBtn = document.getElementById('joinPubBtn');
        const joinCodeInput = document.getElementById('joinCodeInput');
        const joinCodeBtn = document.getElementById('joinCodeBtn');
        const menuToggleBtn = document.getElementById('menuToggleBtn');
        const gameMenu = document.getElementById('gameMenu');
        const adminToolsBox = document.getElementById('adminToolsBox');
        const flyToggleBtn = document.getElementById('flyToggleBtn');
        const faceWheelBtn = document.getElementById('faceWheelBtn');
        const faceWheelOverlay = document.getElementById('faceWheelOverlay');
        const faceWheelRing = document.getElementById('faceWheelRing');
        const fwCenterEmoji = document.getElementById('fwCenterEmoji');
        const fwCenterLabel = document.getElementById('fwCenterLabel');
        const emoteMenuBtn = document.getElementById('emoteMenuBtn');
        const chatMenuBtn = document.getElementById('chatMenuBtn');
        const audioMuteBtn = document.getElementById('audioMuteBtn');
        const volMasterSlider = document.getElementById('volMasterSlider');
        const volMusicSlider  = document.getElementById('volMusicSlider');
        const volSfxSlider    = document.getElementById('volSfxSlider');
        const volMasterVal    = document.getElementById('volMasterVal');
        const volMusicVal     = document.getElementById('volMusicVal');
        const volSfxVal       = document.getElementById('volSfxVal');

        function syncAudioSliders() {
            const v = tidehopAudio.getVolumes();
            if (volMasterSlider) { volMasterSlider.value = Math.round(v.master * 100); volMasterVal.textContent = Math.round(v.master * 100) + '%'; }
            if (volMusicSlider)  { volMusicSlider.value  = Math.round(v.music * 100);  volMusicVal.textContent  = Math.round(v.music * 100) + '%'; }
            if (volSfxSlider)    { volSfxSlider.value    = Math.round(v.sfx * 100);    volSfxVal.textContent    = Math.round(v.sfx * 100) + '%'; }
            if (audioMuteBtn) {
                audioMuteBtn.textContent = v.muted ? 'Unmute' : 'Mute';
                audioMuteBtn.classList.toggle('muted', Boolean(v.muted));
            }
        }
        syncAudioSliders();
        tidehopAudio.onChange(syncAudioSliders);
        if (volMasterSlider) volMasterSlider.addEventListener('input', () => { tidehopAudio.ensureContext(); tidehopAudio.setVolumes({ master: Number(volMasterSlider.value) / 100, muted: false }); });
        if (volMusicSlider)  volMusicSlider.addEventListener('input', () => { tidehopAudio.ensureContext(); tidehopAudio.setVolumes({ music: Number(volMusicSlider.value) / 100, muted: false }); });
        if (volSfxSlider)    volSfxSlider.addEventListener('input', () => { tidehopAudio.ensureContext(); tidehopAudio.setVolumes({ sfx: Number(volSfxSlider.value) / 100, muted: false }); });
        if (audioMuteBtn)    audioMuteBtn.addEventListener('click', () => { tidehopAudio.toggleMute(); });
        const emoteWheelOverlay = document.getElementById('emoteWheelOverlay');
        const emoteWheelRing = document.getElementById('emoteWheelRing');
        const ewCenterEmoji = document.getElementById('ewCenterEmoji');
        const ewCenterLabel = document.getElementById('ewCenterLabel');
        const worldChatWrap = document.getElementById('worldChatWrap');
        const worldChatFeed = document.getElementById('worldChatFeed');
        const worldChatForm = document.getElementById('worldChatForm');
        const worldChatInput = document.getElementById('worldChatInput');
        const wardrobeBtn = document.getElementById('wardrobeBtn');
        const wardrobeDrawer = document.getElementById('wardrobeDrawer');
        const wdTabs = document.getElementById('wdTabs');
        const wdBody = document.getElementById('wdBody');
        const wdCloseBtn = document.getElementById('wdCloseBtn');
        const wdRandBtn = document.getElementById('wdRandBtn');
        const wdSaveBtn = document.getElementById('wdSaveBtn');
        const timeToggleBtn = document.getElementById('timeToggleBtn');
        const camToggleBtn = document.getElementById('camToggleBtn');
        const gamesOpenBtn = document.getElementById('gamesOpenBtn');
        const logoutBtn = document.getElementById('logoutBtn');
        const interactPrompt = document.getElementById('interactPrompt');
        const centerReticle = document.getElementById('centerReticle');
        const reticleHint = document.getElementById('reticleHint');
        const loadingOverlay = document.getElementById('loadingOverlay');
        let currentCamMode = 'third';
        let isSeatedAtTable = false;

        function syncReticleVisibility() {
            const show = Boolean(currentUser) && !mobileEditMode && (
                currentCamMode === 'first' || isSeatedAtTable || Boolean(document.pointerLockElement)
            );
            centerReticle.classList.toggle('hidden', !show);
        }
        document.addEventListener('pointerlockchange', syncReticleVisibility);
        const toastMsg = document.getElementById('toastMsg');

        const tableGames = createTableGamesController({
            showToast,
            onSync3D: (roomGames, activeGame) => {
                if (gameInstance && gameInstance.syncTableGames3D) {
                    gameInstance.syncTableGames3D(roomGames, activeGame);
                }
            },
            onCarromStrikerChange: (sx) => {
                if (gameInstance && gameInstance.setCarromStriker3D) {
                    gameInstance.setCarromStriker3D(sx);
                }
            },
            onCarromPowerChange: (pw) => {
                if (gameInstance && gameInstance.setCarromPower3D) {
                    gameInstance.setCarromPower3D(pw);
                }
            },
            onGameActive: () => {
                if (gameInstance && gameInstance.focusTableGameView) {
                    gameInstance.focusTableGameView();
                }
            }
        });
        const skribble = createSkribbleController({
            showToast,
            getCanvases: () => (gameInstance && gameInstance.getSkribbleCanvases ? gameInstance.getSkribbleCanvases() : null),
            onTempCrown: (active) => { if (gameInstance && gameInstance.setLocalCrown) gameInstance.setLocalCrown(active); }
        });

        gamesOpenBtn.addEventListener('click', () => {
            toggleGameMenu(false);
            tableGames.openPicker();
        });

        // --- Mobile Controls & Rearrangeable Layout Editor ---
        const MOBILE_LAYOUT_KEY = 'tidehop_mobile_layout_v1';
        const MOBILE_MODE_KEY   = 'tidehop_mobile_mode_v1'; // 'auto' | 'on' | 'off'
        const DEFAULT_MOBILE_LAYOUT = {
            opacity: 0.88,
            items: {
                joy:      { xPct: 14, yPct: 77, scale: 1.0 },
                jump:     { xPct: 87, yPct: 79, scale: 1.0 },
                interact: { xPct: 76, yPct: 68, scale: 1.0 },
                face:     { xPct: 89, yPct: 58, scale: 1.0 },
                cam:      { xPct: 78, yPct: 85, scale: 1.0 },
                flydown:  { xPct: 65, yPct: 79, scale: 1.0 }
            }
        };

        const mobileHud = document.getElementById('mobileHud');
        const mcJoy = document.getElementById('mc_joy');
        const mcJoyKnob = document.getElementById('mcJoyKnob');
        const mcJump = document.getElementById('mc_jump');
        const mcJumpLbl = document.getElementById('mcJumpLbl');
        const mcInteract = document.getElementById('mc_interact');
        const mcFace = document.getElementById('mc_face');
        const mcCam = document.getElementById('mc_cam');
        const mcFlyDown = document.getElementById('mc_flydown');
        const mobileCtrlToggleBtn = document.getElementById('mobileCtrlToggleBtn');
        const touchQuickToggleBtn = document.getElementById('touchQuickToggleBtn');
        const fullscreenToggleBtn = document.getElementById('fullscreenToggleBtn');
        const wdRotateHint = document.getElementById('wdRotateHint');
        const editControlsBtn = document.getElementById('editControlsBtn');
        const layoutEditorBar = document.getElementById('layoutEditorBar');
        const leSelectedTag = document.getElementById('leSelectedTag');
        const leSizeSlider = document.getElementById('leSizeSlider');
        const leOpacitySlider = document.getElementById('leOpacitySlider');
        const leResetBtn = document.getElementById('leResetBtn');
        const leDoneBtn = document.getElementById('leDoneBtn');

        let mobileCtrlMode = localStorage.getItem(MOBILE_MODE_KEY) || 'auto';
        let mobileEditMode = false;
        let selectedMcId = 'joy';
        let isFlyingNow = false;

        function cloneDefaultLayout() {
            return JSON.parse(JSON.stringify(DEFAULT_MOBILE_LAYOUT));
        }

        function loadMobileLayout() {
            try {
                const raw = localStorage.getItem(MOBILE_LAYOUT_KEY);
                if (!raw) return cloneDefaultLayout();
                const parsed = JSON.parse(raw);
                const merged = cloneDefaultLayout();
                if (typeof parsed.opacity === 'number') merged.opacity = Math.max(0.35, Math.min(1, parsed.opacity));
                if (parsed.items) {
                    for (const k of Object.keys(merged.items)) {
                        const it = parsed.items[k];
                        if (it && typeof it.xPct === 'number' && typeof it.yPct === 'number') {
                            merged.items[k] = {
                                xPct: Math.max(5, Math.min(95, it.xPct)),
                                yPct: Math.max(8, Math.min(94, it.yPct)),
                                scale: typeof it.scale === 'number' ? Math.max(0.65, Math.min(1.55, it.scale)) : 1.0
                            };
                        }
                    }
                }
                return merged;
            } catch (_) {
                return cloneDefaultLayout();
            }
        }

        let mobileLayout = loadMobileLayout();

        function saveMobileLayout() {
            try { localStorage.setItem(MOBILE_LAYOUT_KEY, JSON.stringify(mobileLayout)); } catch (_) {}
        }

        function isTouchDeviceDetected() {
            return (navigator.maxTouchPoints > 0) || ('ontouchstart' in window) || window.matchMedia('(pointer: coarse)').matches;
        }

        function shouldShowMobileHud() {
            if (!currentUser) return false;
            if (mobileEditMode) return true;
            if (mobileCtrlMode === 'on') return true;
            if (mobileCtrlMode === 'off') return false;
            return isTouchDeviceDetected();
        }

        function applyMobileLayout() {
            mobileHud.style.setProperty('--mc-opacity', String(mobileLayout.opacity));
            const nodes = mobileHud.querySelectorAll('.mc-item');
            nodes.forEach((el) => {
                const id = el.dataset.mcId;
                const cfg = mobileLayout.items[id];
                if (!cfg) return;
                el.style.left = cfg.xPct + '%';
                el.style.top  = cfg.yPct + '%';
                el.style.setProperty('--mc-scale', String(cfg.scale));
                el.classList.toggle('selected', mobileEditMode && id === selectedMcId);
            });
            const isAdminNow = Boolean(currentUser && (currentUser.role === 'admin' || (currentUser.username && ['radiance', 'inferno', 'nigga'].includes(currentUser.username.toLowerCase()))));
            const showFlyDown = isAdminNow && (isFlyingNow || mobileEditMode);
            mcFlyDown.classList.toggle('hidden', !showFlyDown);
            mcJumpLbl.textContent = isFlyingNow ? 'Up' : 'Jump';
            leOpacitySlider.value = String(mobileLayout.opacity);
            const selCfg = mobileLayout.items[selectedMcId];
            if (selCfg) leSizeSlider.value = String(selCfg.scale);
        }

        function syncMobileHudVisibility() {
            const vis = shouldShowMobileHud();
            mobileHud.classList.toggle('hidden', !vis);
            const inWardrobe = wardrobeDrawer && !wardrobeDrawer.classList.contains('hidden');
            const vis = shouldShowMobileHud() && !inWardrobe;
            mobileHud.classList.toggle('hidden', !vis);
            mobileHud.classList.toggle('edit-mode', mobileEditMode);
            layoutEditorBar.classList.toggle('hidden', !mobileEditMode);
            touchQuickToggleBtn.classList.toggle('hidden', !currentUser || mobileEditMode);
            if (fullscreenToggleBtn) fullscreenToggleBtn.classList.toggle('hidden', !currentUser || mobileEditMode);
            touchQuickToggleBtn.classList.toggle('active', vis);
            touchQuickToggleBtn.title = vis ? 'Touch Controls: ON (click to hide)' : 'Touch Controls: OFF (click to show)';
            const modeLabel = mobileCtrlMode === 'on' ? 'ON' : (mobileCtrlMode === 'off' ? 'OFF' : 'Auto');
            mobileCtrlToggleBtn.innerHTML = '&#128241; Touch: ' + modeLabel;
            mobileCtrlToggleBtn.classList.toggle('active', vis);
            if (vis) applyMobileLayout();
        }

        function selectMcItem(id) {
            selectedMcId = id;
            const el = mobileHud.querySelector(`.mc-item[data-mc-id="${id}"]`);
            leSelectedTag.textContent = el ? ('Editing: ' + el.dataset.mcLabel) : 'Drag any control';
            applyMobileLayout();
        }

        function enterLayoutEditMode() {
            if (!currentUser) return;
            toggleGameMenu(false);
            closeWardrobe(true);
            closeFaceWheel();
            if (mobileCtrlMode === 'off') {
                mobileCtrlMode = 'on';
                localStorage.setItem(MOBILE_MODE_KEY, 'on');
            }
            mobileEditMode = true;
            if (gameInstance) gameInstance.setVirtualInput({ x: 0, y: 0, jump: false, flyDown: false });
            selectMcItem('joy');
            syncMobileHudVisibility();
            showToast('Drag any button or joystick to rearrange!');
        }

        function exitLayoutEditMode() {
            mobileEditMode = false;
            saveMobileLayout();
            syncMobileHudVisibility();
            showToast('Control layout saved!');
        }

        mobileCtrlToggleBtn.addEventListener('click', () => {
            mobileCtrlMode = (mobileCtrlMode === 'auto') ? 'on' : (mobileCtrlMode === 'on' ? 'off' : 'auto');
            localStorage.setItem(MOBILE_MODE_KEY, mobileCtrlMode);
            syncMobileHudVisibility();
            showToast('Touch Controls: ' + mobileCtrlMode.toUpperCase());
        });
        touchQuickToggleBtn.addEventListener('click', () => {
            const currentlyOn = shouldShowMobileHud();
            mobileCtrlMode = currentlyOn ? 'off' : 'on';
            localStorage.setItem(MOBILE_MODE_KEY, mobileCtrlMode);
            syncMobileHudVisibility();
            showToast(currentlyOn ? 'Touch Controls: OFF' : 'Touch Controls: ON');
        });

        // Fullscreen Toggle Button (Top-right, right before Touch Controls — great for Phone & PC!)
        const FS_ICON_EXPAND = '<svg viewBox="0 0 24 24"><polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/></svg>';
        const FS_ICON_EXIT   = '<svg viewBox="0 0 24 24"><polyline points="4 14 10 14 10 20"/><polyline points="20 10 14 10 14 4"/><line x1="14" y1="10" x2="21" y2="3"/><line x1="3" y1="21" x2="10" y2="14"/></svg>';
        function syncFullscreenBtn() {
            if (!fullscreenToggleBtn) return;
            const isFs = Boolean(document.fullscreenElement || document.webkitFullscreenElement);
            fullscreenToggleBtn.classList.toggle('active', isFs);
            fullscreenToggleBtn.innerHTML = isFs ? FS_ICON_EXIT : FS_ICON_EXPAND;
            fullscreenToggleBtn.title = isFs ? 'Exit Fullscreen' : 'Enter Fullscreen';
        }
        document.addEventListener('fullscreenchange', syncFullscreenBtn);
        document.addEventListener('webkitfullscreenchange', syncFullscreenBtn);
        if (fullscreenToggleBtn) {
            fullscreenToggleBtn.addEventListener('click', async () => {
                const isFs = Boolean(document.fullscreenElement || document.webkitFullscreenElement);
                try {
                    if (isFs) {
                        if (document.exitFullscreen) await document.exitFullscreen();
                        else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
                    } else {
                        const el = document.documentElement;
                        if (el.requestFullscreen) await el.requestFullscreen({ navigationUI: 'hide' });
                        else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen();
                        else showToast('Fullscreen not supported here — use Add to Home Screen');
                    }
                } catch (_) {
                    showToast('Fullscreen not available in this browser');
                }
                syncFullscreenBtn();
            });
        }
        // Tap/click on 3D canvas outside the right menu closes it smoothly (PC & Phone QoL!)
        document.getElementById('canvasMount')?.addEventListener('pointerdown', () => {
            if (!gameMenu.classList.contains('hidden')) toggleGameMenu(false);
        });
        editControlsBtn.addEventListener('click', enterLayoutEditMode);
        leDoneBtn.addEventListener('click', exitLayoutEditMode);
        leResetBtn.addEventListener('click', () => {
            mobileLayout = cloneDefaultLayout();
            saveMobileLayout();
            applyMobileLayout();
            showToast('Reset controls to default layout');
        });
        leSizeSlider.addEventListener('input', () => {
            if (!mobileLayout.items[selectedMcId]) return;
            mobileLayout.items[selectedMcId].scale = parseFloat(leSizeSlider.value);
            applyMobileLayout();
        });
        leOpacitySlider.addEventListener('input', () => {
            mobileLayout.opacity = parseFloat(leOpacitySlider.value);
            applyMobileLayout();
        });

        // Drag-to-rearrange handler for ALL mobile controls when in Edit Mode
        let dragMcState = null;
        mobileHud.querySelectorAll('.mc-item').forEach((el) => {
            el.addEventListener('pointerdown', (e) => {
                if (!mobileEditMode) return;
                e.preventDefault();
                e.stopPropagation();
                const id = el.dataset.mcId;
                selectMcItem(id);
                el.setPointerCapture?.(e.pointerId);
                dragMcState = { id, pointerId: e.pointerId, el };
            });
            el.addEventListener('pointermove', (e) => {
                if (!mobileEditMode || !dragMcState || dragMcState.pointerId !== e.pointerId) return;
                e.preventDefault();
                const xPct = Math.max(5, Math.min(95, (e.clientX / window.innerWidth) * 100));
                const yPct = Math.max(10, Math.min(93, (e.clientY / window.innerHeight) * 100));
                mobileLayout.items[dragMcState.id].xPct = +xPct.toFixed(1);
                mobileLayout.items[dragMcState.id].yPct = +yPct.toFixed(1);
                applyMobileLayout();
            });
            const endDrag = (e) => {
                if (dragMcState && dragMcState.pointerId === e.pointerId) dragMcState = null;
            };
            el.addEventListener('pointerup', endDrag);
            el.addEventListener('pointercancel', endDrag);
        });

        // --- Live Virtual Analog Joystick (Multi-Touch Safe) ---
        let joyPointerId = null;
        let joyCenter = { x: 0, y: 0, maxR: 42 };

        function updateJoystickFromClient(cx, cy) {
            const dx = cx - joyCenter.x;
            const dy = cy - joyCenter.y;
            const dist = Math.hypot(dx, dy);
            const clamped = Math.min(joyCenter.maxR, dist);
            const ang = Math.atan2(dy, dx);
            const kx = Math.cos(ang) * clamped;
            const ky = Math.sin(ang) * clamped;
            const sc = mobileLayout.items.joy.scale || 1.0;
            mcJoyKnob.style.transform = `translate3d(${(kx / sc).toFixed(1)}px, ${(ky / sc).toFixed(1)}px, 0)`;
            if (gameInstance) {
                gameInstance.setVirtualInput({
                    x: kx / joyCenter.maxR,
                    y: ky / joyCenter.maxR
                });
            }
        }

        mcJoy.addEventListener('pointerdown', (e) => {
            if (mobileEditMode) return;
            e.preventDefault();
            e.stopPropagation();
            joyPointerId = e.pointerId;
            mcJoy.setPointerCapture?.(e.pointerId);
            mcJoy.classList.add('active');
            const rect = mcJoy.getBoundingClientRect();
            joyCenter = {
                x: rect.left + rect.width / 2,
                y: rect.top + rect.height / 2,
                maxR: rect.width * 0.36
            };
            updateJoystickFromClient(e.clientX, e.clientY);
        });
        mcJoy.addEventListener('pointermove', (e) => {
            if (mobileEditMode || joyPointerId !== e.pointerId) return;
            e.preventDefault();
            updateJoystickFromClient(e.clientX, e.clientY);
        });
        function releaseJoystick(e) {
            if (joyPointerId !== e.pointerId) return;
            joyPointerId = null;
            mcJoy.classList.remove('active');
            mcJoyKnob.style.transform = 'translate3d(0, 0, 0)';
            if (gameInstance) gameInstance.setVirtualInput({ x: 0, y: 0 });
        }
        mcJoy.addEventListener('pointerup', releaseJoystick);
        mcJoy.addEventListener('pointercancel', releaseJoystick);

        // --- Live Mobile Action Buttons ---
        function bindHoldButton(btn, onChange) {
            let activePid = null;
            btn.addEventListener('pointerdown', (e) => {
                if (mobileEditMode) return;
                e.preventDefault();
                e.stopPropagation();
                activePid = e.pointerId;
                btn.setPointerCapture?.(e.pointerId);
                btn.classList.add('pressed');
                onChange(true);
            });
            const endHold = (e) => {
                if (activePid !== e.pointerId) return;
                activePid = null;
                btn.classList.remove('pressed');
                onChange(false);
            };
            btn.addEventListener('pointerup', endHold);
            btn.addEventListener('pointercancel', endHold);
        }

        bindHoldButton(mcJump, (down) => {
            if (gameInstance) gameInstance.setVirtualInput({ jump: down });
        });
        bindHoldButton(mcFlyDown, (down) => {
            if (gameInstance) gameInstance.setVirtualInput({ flyDown: down });
        });

        mcInteract.addEventListener('pointerdown', (e) => {
            if (mobileEditMode) return;
            e.preventDefault();
            e.stopPropagation();
            if (gameInstance) gameInstance.triggerInteract();
        });
        mcFace.addEventListener('pointerdown', (e) => {
            if (mobileEditMode) return;
            e.preventDefault();
            e.stopPropagation();
            toggleFaceWheel();
        });
        mcCam.addEventListener('pointerdown', (e) => {
            if (mobileEditMode) return;
            e.preventDefault();
            e.stopPropagation();
            if (gameInstance) gameInstance.toggleCameraMode();
        });

        function toggleGameMenu(forceState) {
            const nextOpen = (typeof forceState === 'boolean') ? forceState : gameMenu.classList.contains('hidden');
            if (nextOpen) {
                if (document.pointerLockElement) document.exitPointerLock?.();
                gameMenu.classList.remove('hidden');
            } else {
                gameMenu.classList.add('hidden');
            }
        }
        menuToggleBtn.addEventListener('click', () => toggleGameMenu());

        // --- HSV <-> Hex Helpers for Interactive Skin Color Wheel ---
        function hsvToHex(h, s, v) {
            const c = v * s;
            const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
            const m = v - c;
            let r = 0, g = 0, b = 0;
            if (h < 60)       { r = c; g = x; b = 0; }
            else if (h < 120) { r = x; g = c; b = 0; }
            else if (h < 180) { r = 0; g = c; b = x; }
            else if (h < 240) { r = 0; g = x; b = c; }
            else if (h < 300) { r = x; g = 0; b = c; }
            else              { r = c; g = 0; b = x; }
            const toHex = (n) => Math.round((n + m) * 255).toString(16).padStart(2, '0');
            return '#' + toHex(r) + toHex(g) + toHex(b);
        }

        function hexToHsv(hex) {
            const clean = (hex || '#ffd447').replace('#', '');
            const r = parseInt(clean.slice(0, 2), 16) / 255;
            const g = parseInt(clean.slice(2, 4), 16) / 255;
            const b = parseInt(clean.slice(4, 6), 16) / 255;
            const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
            let h = 0;
            if (d !== 0) {
                if (max === r) h = 60 * (((g - b) / d) % 6);
                else if (max === g) h = 60 * (((b - r) / d) + 2);
                else h = 60 * (((r - g) / d) + 4);
            }
            if (h < 0) h += 360;
            const s = max === 0 ? 0 : d / max;
            return { h, s, v: max };
        }

        let wheelState = { h: 45, s: 0.72, v: 1.0 };

        function drawSkinWheel(canvas, brightness) {
            const ctx = canvas.getContext('2d');
            const w = canvas.width, h = canvas.height;
            const cx = w / 2, cy = h / 2, r = w / 2;
            const img = ctx.createImageData(w, h);
            const data = img.data;
            for (let y = 0; y < h; y++) {
                for (let x = 0; x < w; x++) {
                    const dx = x - cx, dy = y - cy;
                    const dist = Math.hypot(dx, dy);
                    const idx = (y * w + x) * 4;
                    if (dist <= r) {
                        let ang = Math.atan2(dy, dx) * (180 / Math.PI);
                        if (ang < 0) ang += 360;
                        const sat = Math.min(1, dist / r);
                        const hex = hsvToHex(ang, sat, brightness);
                        data[idx]     = parseInt(hex.slice(1, 3), 16);
                        data[idx + 1] = parseInt(hex.slice(3, 5), 16);
                        data[idx + 2] = parseInt(hex.slice(5, 7), 16);
                        data[idx + 3] = 255;
                    } else {
                        data[idx + 3] = 0;
                    }
                }
            }
            ctx.putImageData(img, 0, 0);
        }

        const WD_TABS = [
            { id: 'skin',   label: 'Skin' },
            { id: 'tops',   label: 'Tops' },
            { id: 'lowers', label: 'Lowers' },
            { id: 'shoes',  label: 'Shoes' },
            { id: 'hats',   label: 'Hats' }
        ];

        function addSwatchSection(title, key, items) {
            const sec = document.createElement('div');
            sec.innerHTML = `<div class="wd-sec-label">${title}</div>`;
            const row = document.createElement('div');
            row.className = 'wd-swatches';
            for (const item of items) {
                const btn = document.createElement('button');
                btn.type = 'button';
                const cur = (draftAvatar[key] || '').toLowerCase();
                btn.className = 'wd-swatch' + (cur === item.id.toLowerCase() ? ' active' : '');
                btn.style.background = item.id;
                btn.title = item.label;
                btn.addEventListener('click', () => {
                    draftAvatar[key] = item.id;
                    if (gameInstance) gameInstance.setAvatar(draftAvatar);
                    renderWardrobeUI();
                });
                row.appendChild(btn);
            }
            sec.appendChild(row);
            wdBody.appendChild(sec);
        }

        function addItemSection(title, key, items, imgPrefix) {
            const sec = document.createElement('div');
            sec.innerHTML = `<div class="wd-sec-label">${title}</div>`;
            const grid = document.createElement('div');
            grid.className = 'wd-grid';
            for (const item of items) {
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'wd-card' + ((draftAvatar[key] || 'none') === item.id ? ' active' : '');
                const imgHtml = (item.id === 'none')
                    ? '<div class="wd-card-img-wrap"><span class="wd-card-none">&#128683;</span></div>'
                    : `<div class="wd-card-img-wrap"><img class="wd-card-img" src="/wardrobe/${imgPrefix}_${item.id}.png" alt="${item.label}" loading="lazy"/></div>`;
                btn.innerHTML = `${imgHtml}<span class="wd-card-name">${item.label}</span>${item.theme ? `<span class="wd-card-theme">${item.theme}</span>` : ''}`;
                btn.addEventListener('click', () => {
                    draftAvatar[key] = item.id;
                    if (gameInstance) gameInstance.setAvatar(draftAvatar);
                    renderWardrobeUI();
                });
                grid.appendChild(btn);
            }
            sec.appendChild(grid);
            wdBody.appendChild(sec);
        }

        function renderWardrobeUI() {
            if (!draftAvatar) return;

            // Render Tabs
            wdTabs.innerHTML = '';
            for (const tb of WD_TABS) {
                const b = document.createElement('button');
                b.type = 'button';
                b.className = 'wd-tab' + (activeWdTab === tb.id ? ' active' : '');
                b.textContent = tb.label;
                b.addEventListener('click', () => {
                    activeWdTab = tb.id;
                    renderWardrobeUI();
                });
                wdTabs.appendChild(b);
            }

            wdBody.innerHTML = '';

            if (activeWdTab === 'skin') {
                wheelState = hexToHsv(draftAvatar.skinColor || '#ffd447');
                const wheelSec = document.createElement('div');
                wheelSec.innerHTML = '<div class="wd-sec-label">Pick Any Skin Color</div>';
                const wrap = document.createElement('div');
                wrap.className = 'wd-wheel-wrap';

                const stage = document.createElement('div');
                stage.className = 'wd-wheel-stage';
                const canvas = document.createElement('canvas');
                canvas.id = 'skinWheelCanvas';
                canvas.width = 210;
                canvas.height = 210;
                const dot = document.createElement('div');
                dot.id = 'skinWheelDot';
                stage.appendChild(canvas);
                stage.appendChild(dot);

                const valRow = document.createElement('div');
                valRow.className = 'wd-val-row';
                const valLbl = document.createElement('span');
                valLbl.style.cssText = 'font-size:0.75rem;font-weight:700;color:var(--cozy-muted);';
                valLbl.textContent = 'Brightness';
                const valSlider = document.createElement('input');
                valSlider.type = 'range';
                valSlider.min = '0.35';
                valSlider.max = '1.00';
                valSlider.step = '0.01';
                valSlider.value = String(Math.max(0.35, wheelState.v));
                valRow.appendChild(valLbl);
                valRow.appendChild(valSlider);

                const previewRow = document.createElement('div');
                previewRow.className = 'wd-color-preview';
                const previewDot = document.createElement('span');
                previewDot.className = 'wd-color-dot';
                const previewHex = document.createElement('span');
                previewRow.appendChild(previewDot);
                previewRow.appendChild(previewHex);

                function syncWheelVisuals() {
                    const hex = hsvToHex(wheelState.h, wheelState.s, wheelState.v);
                    draftAvatar.skinColor = hex;
                    const rad = (wheelState.h * Math.PI) / 180;
                    const dist = wheelState.s * 102;
                    dot.style.left = (105 + Math.cos(rad) * dist) + 'px';
                    dot.style.top  = (105 + Math.sin(rad) * dist) + 'px';
                    dot.style.background = hex;
                    previewDot.style.background = hex;
                    previewHex.textContent = hex.toUpperCase();
                    if (gameInstance) gameInstance.setAvatar(draftAvatar);
                }

                drawSkinWheel(canvas, wheelState.v);
                syncWheelVisuals();

                let draggingWheel = false;
                function pickAtClient(cx, cy) {
                    const rect = stage.getBoundingClientRect();
                    const dx = cx - (rect.left + rect.width / 2);
                    const dy = cy - (rect.top + rect.height / 2);
                    const maxR = rect.width / 2;
                    const dist = Math.min(maxR, Math.hypot(dx, dy));
                    let ang = Math.atan2(dy, dx) * (180 / Math.PI);
                    if (ang < 0) ang += 360;
                    wheelState.h = ang;
                    wheelState.s = dist / maxR;
                    syncWheelVisuals();
                }
                stage.addEventListener('pointerdown', (e) => {
                    draggingWheel = true;
                    stage.setPointerCapture?.(e.pointerId);
                    pickAtClient(e.clientX, e.clientY);
                });
                stage.addEventListener('pointermove', (e) => {
                    if (draggingWheel) pickAtClient(e.clientX, e.clientY);
                });
                stage.addEventListener('pointerup', () => { draggingWheel = false; });

                valSlider.addEventListener('input', () => {
                    wheelState.v = parseFloat(valSlider.value);
                    drawSkinWheel(canvas, wheelState.v);
                    syncWheelVisuals();
                });

                wrap.appendChild(stage);
                wrap.appendChild(valRow);
                wrap.appendChild(previewRow);
                wheelSec.appendChild(wrap);
                wdBody.appendChild(wheelSec);
                addSwatchSection('Quick Presets', 'skinColor', AVATAR_CATALOG.skinColors);
            }
            const isAdm = Boolean(currentUser && (currentUser.role === 'admin' || (currentUser.username && ['radiance', 'inferno', 'nigga'].includes(currentUser.username.toLowerCase()))));
            const addAdminMythicSection = (title, field, items, prefix) => {
                if (!isAdm || !items || !items.length) return;
                const mSec = document.createElement('div');
                mSec.innerHTML = `<div class="wd-sec-label">${title}</div>`;
                const mGrid = document.createElement('div');
                mGrid.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:4px;';
                for (const item of items) {
                    const btn = document.createElement('button');
                    btn.type = 'button';
                    const isGold = item.id.startsWith('seraphim_');
                    btn.className = 'wd-mythic-card ' + (isGold ? 'wd-mythic-gold' : 'wd-mythic-void') + (draftAvatar[field] === item.id ? ' active' : '');
                    const thumbUrl = '/wardrobe/' + prefix + '_' + item.id + '.png?v=1';
                    btn.innerHTML = `
                        <img src="${thumbUrl}" alt="${item.label}" style="width:74px;height:74px;object-fit:contain;filter:drop-shadow(0 3px 6px rgba(0,0,0,0.35));pointer-events:none;">
                        <span style="font-size:0.78rem;font-weight:900;margin-top:2px;">${item.label}</span>
                        <span style="font-size:0.62rem;opacity:0.85;margin-top:2px;line-height:1.2;">${item.desc}</span>
                    `;
                    btn.addEventListener('click', () => {
                        draftAvatar[field] = item.id;
                        if (gameInstance) gameInstance.setAvatar(draftAvatar);
                        renderWardrobeUI();
                    });
                    mGrid.appendChild(btn);
                }
                mSec.appendChild(mGrid);
                wdBody.appendChild(mSec);
            };
            if (activeWdTab === 'tops') {
                addAdminMythicSection('👑 Admin Exclusive · Mythic Wings', 'outfitType', ADMIN_MYTHIC_SETS.tops, 'top');
                addItemSection('Tops & Tunics', 'outfitType', AVATAR_CATALOG.outfitTypes, 'top');
                addSwatchSection('Top Color', 'outfitColor', AVATAR_CATALOG.outfitColors);
                addSwatchSection('Accent / Collar Color', 'accentColor', AVATAR_CATALOG.accentColors);
            } else if (activeWdTab === 'lowers') {
                addAdminMythicSection('👑 Admin Exclusive · Mythic Lowers', 'lowerType', ADMIN_MYTHIC_SETS.lowers, 'low');
                addItemSection('Lowers & Skirts', 'lowerType', AVATAR_CATALOG.lowerTypes, 'low');
                addSwatchSection('Lower Color', 'lowerColor', AVATAR_CATALOG.lowerColors);
            } else if (activeWdTab === 'shoes') {
                addAdminMythicSection('👑 Admin Exclusive · Mythic Footwear', 'shoeType', ADMIN_MYTHIC_SETS.shoes, 'shoe');
                addItemSection('Footwear & Boots', 'shoeType', AVATAR_CATALOG.shoeTypes, 'shoe');
                addSwatchSection('Shoe Color', 'shoeColor', AVATAR_CATALOG.shoeColors);
            } else if (activeWdTab === 'hats') {
                addAdminMythicSection('👑 Admin Exclusive · Mythic Headgear', 'hatType', ADMIN_MYTHIC_SETS.hats, 'hat');
                addItemSection('Hats & Headgear', 'hatType', AVATAR_CATALOG.hatTypes, 'hat');
                addSwatchSection('Hat / Trim Accent', 'accentColor', AVATAR_CATALOG.accentColors);
            }
        }

        // --- Quick-Access Radial Facial Expression Wheel (Press G anywhere!) ---
        function buildFaceWheel() {
            faceWheelRing.querySelectorAll('.fw-slot').forEach((n) => n.remove());
            const activeStyle = (currentUser && currentUser.avatar && currentUser.avatar.faceStyle) || 'happy';
            const radius = 114;
            FACE_EXPRESSIONS.forEach((expr, idx) => {
                const ang = (idx / FACE_EXPRESSIONS.length) * Math.PI * 2 - Math.PI / 2;
                const x = Math.round(Math.cos(ang) * radius);
                const y = Math.round(Math.sin(ang) * radius);
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'fw-slot' + (expr.id === activeStyle ? ' active' : '');
                btn.style.setProperty('--slot-pos', `translate(${x}px, ${y}px)`);
                btn.style.transform = `translate(${x}px, ${y}px)`;
                btn.innerHTML = `<span class="fw-slot-emoji">${expr.emoji}</span><span class="fw-slot-name">${expr.label}</span>`;
                btn.addEventListener('mouseenter', () => {
                    fwCenterEmoji.textContent = expr.emoji;
                    fwCenterLabel.textContent = expr.label;
                });
                btn.addEventListener('click', async () => {
                    closeFaceWheel();
                    if (!currentUser || !gameInstance) return;
                    currentUser.avatar.faceStyle = expr.id;
                    if (draftAvatar) draftAvatar.faceStyle = expr.id;
                    gameInstance.setAvatar(currentUser.avatar);
                    showToast('Expression: ' + expr.emoji + ' ' + expr.label);
                    try {
                        await fetch('/api/avatar', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify(currentUser.avatar)
                        });
                    } catch (_) {}
                });
                faceWheelRing.appendChild(btn);
            });
            const cur = FACE_EXPRESSIONS.find((e) => e.id === activeStyle) || FACE_EXPRESSIONS[0];
            fwCenterEmoji.textContent = cur.emoji;
            fwCenterLabel.textContent = cur.label;
        }

        function openFaceWheel() {
            if (!currentUser || !gameInstance) return;
            toggleGameMenu(false);
            if (document.pointerLockElement) document.exitPointerLock?.();
            buildFaceWheel();
            faceWheelOverlay.classList.remove('hidden');
        }

        function closeFaceWheel() {
            faceWheelOverlay.classList.add('hidden');
        }

        function toggleFaceWheel() {
            if (faceWheelOverlay.classList.contains('hidden')) openFaceWheel();
            else closeFaceWheel();
        }

        faceWheelBtn.addEventListener('click', toggleFaceWheel);
        faceWheelOverlay.addEventListener('click', (e) => {
            if (e.target === faceWheelOverlay) closeFaceWheel();
        });

        // --- Quick-Access Radial Emote Wheel (Press B anywhere!) ---
        function buildEmoteWheel() {
            emoteWheelRing.querySelectorAll('.fw-slot').forEach((n) => n.remove());
            const radius = 114;
            EMOTE_CATALOG.forEach((em, idx) => {
                const ang = (idx / EMOTE_CATALOG.length) * Math.PI * 2 - Math.PI / 2;
                const x = Math.round(Math.cos(ang) * radius);
                const y = Math.round(Math.sin(ang) * radius);
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'fw-slot';
                btn.style.setProperty('--slot-pos', `translate(${x}px, ${y}px)`);
                btn.style.transform = `translate(${x}px, ${y}px)`;
                btn.innerHTML = `<span class="fw-slot-emoji">${em.emoji}</span><span class="fw-slot-name">${em.label}</span>`;
                btn.addEventListener('mouseenter', () => {
                    ewCenterEmoji.textContent = em.emoji;
                    ewCenterLabel.textContent = em.label;
                });
                btn.addEventListener('click', () => {
                    closeEmoteWheel();
                    if (gameInstance && gameInstance.playEmote) gameInstance.playEmote(em.id);
                });
                emoteWheelRing.appendChild(btn);
            });
        }
        function openEmoteWheel() {
            if (!currentUser || !gameInstance) return;
            toggleGameMenu(false);
            closeFaceWheel();
            if (document.pointerLockElement) document.exitPointerLock?.();
            buildEmoteWheel();
            emoteWheelOverlay.classList.remove('hidden');
        }
        function closeEmoteWheel() { emoteWheelOverlay.classList.add('hidden'); }
        function toggleEmoteWheel() {
            if (emoteWheelOverlay.classList.contains('hidden')) openEmoteWheel();
            else closeEmoteWheel();
        }
        emoteMenuBtn.addEventListener('click', openEmoteWheel);
        emoteWheelOverlay.addEventListener('click', (e) => {
            if (e.target === emoteWheelOverlay) closeEmoteWheel();
        });

        // --- Roblox-Style Press-Enter World Chat ---
        let chatFadeTimer = null;
        function appendWorldChat(sender, text) {
            const div = document.createElement('div');
            div.className = 'wc-line';
            const b = document.createElement('b');
            b.textContent = sender + ':';
            div.appendChild(b);
            div.appendChild(document.createTextNode(' ' + text));
            worldChatFeed.appendChild(div);
            while (worldChatFeed.children.length > 5) worldChatFeed.removeChild(worldChatFeed.firstChild);
            worldChatFeed.style.opacity = '1';
            clearTimeout(chatFadeTimer);
            chatFadeTimer = setTimeout(() => {
                if (worldChatForm.classList.contains('hidden')) worldChatFeed.style.opacity = '0';
            }, 8000);
        }
        function openWorldChat() {
            if (!currentUser || !gameInstance) return;
            toggleGameMenu(false);
            if (document.pointerLockElement) document.exitPointerLock?.();
            worldChatForm.classList.remove('hidden');
            worldChatFeed.style.opacity = '1';
            clearTimeout(chatFadeTimer);
            setTimeout(() => worldChatInput.focus(), 10);
        }
        function closeWorldChat() {
            worldChatInput.blur();
            worldChatForm.classList.add('hidden');
            clearTimeout(chatFadeTimer);
            chatFadeTimer = setTimeout(() => { worldChatFeed.style.opacity = '0'; }, 6000);
        }
        chatMenuBtn.addEventListener('click', openWorldChat);
        worldChatForm.addEventListener('submit', (e) => {
            e.preventDefault();
            const txt = worldChatInput.value.trim();
            worldChatInput.value = '';
            closeWorldChat();
            if (txt && gameInstance && gameInstance.sendChat) gameInstance.sendChat(txt);
        });
        worldChatInput.addEventListener('keydown', (e) => {
            if (e.code === 'Escape') { e.preventDefault(); closeWorldChat(); }
        });

        function openWardrobe() {
            if (!currentUser || !gameInstance) return;
            toggleGameMenu(false);
            closeFaceWheel();
            if (document.pointerLockElement) document.exitPointerLock?.();
            draftAvatar = Object.assign({}, currentUser.avatar);
            renderWardrobeUI();
            wardrobeDrawer.classList.remove('hidden');
            if (wdRotateHint) wdRotateHint.classList.remove('hidden');
            syncMobileHudVisibility();
            gameInstance.focusAvatarPreview(true);
        }

        function closeWardrobe(revert = true) {
            if (wardrobeDrawer.classList.contains('hidden')) return;
            wardrobeDrawer.classList.add('hidden');
            if (wdRotateHint) wdRotateHint.classList.add('hidden');
            if (revert && currentUser && gameInstance) {
                gameInstance.setAvatar(currentUser.avatar);
            }
            if (gameInstance) gameInstance.focusAvatarPreview(false);
            syncMobileHudVisibility();
        }

        wardrobeBtn.addEventListener('click', () => {
            if (wardrobeDrawer.classList.contains('hidden')) openWardrobe();
            else closeWardrobe(true);
        });
        wdCloseBtn.addEventListener('click', () => closeWardrobe(true));
        wdRandBtn.addEventListener('click', () => {
            if (!draftAvatar) return;
            const pick = (arr) => arr[Math.floor(Math.random() * arr.length)].id;
            const pickNonEmpty = (arr) => {
                const list = arr.filter((x) => x.id !== 'none');
                return list[Math.floor(Math.random() * list.length)].id;
            };
            draftAvatar.skinColor   = hsvToHex(Math.random() * 360, 0.35 + Math.random() * 0.55, 0.78 + Math.random() * 0.22);
            draftAvatar.outfitType  = pickNonEmpty(AVATAR_CATALOG.outfitTypes);
            draftAvatar.outfitColor = pick(AVATAR_CATALOG.outfitColors);
            draftAvatar.accentColor = pick(AVATAR_CATALOG.accentColors);
            draftAvatar.lowerType   = pickNonEmpty(AVATAR_CATALOG.lowerTypes);
            draftAvatar.lowerColor  = pick(AVATAR_CATALOG.lowerColors);
            draftAvatar.shoeType    = pickNonEmpty(AVATAR_CATALOG.shoeTypes);
            draftAvatar.shoeColor   = pick(AVATAR_CATALOG.shoeColors);
            draftAvatar.hatType     = pickNonEmpty(AVATAR_CATALOG.hatTypes);
            if (gameInstance) gameInstance.setAvatar(draftAvatar);
            renderWardrobeUI();
        });
        wdSaveBtn.addEventListener('click', async () => {
            if (!draftAvatar) return;
            wdSaveBtn.disabled = true;
            wdSaveBtn.textContent = 'Saving...';
            try {
                const r = await fetch('/api/avatar', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(draftAvatar)
                });
                const data = await r.json();
                if (r.ok && data.ok && data.user) {
                    currentUser = data.user;
                    showToast('Saved your Islander wardrobe!');
                    closeWardrobe(false);
                } else {
                    showToast(data.error || 'Could not save wardrobe.');
                }
            } catch (_) {
                showToast('Network error saving wardrobe.');
            } finally {
                wdSaveBtn.disabled = false;
                wdSaveBtn.textContent = 'Save Look';
            }
        });
        window.addEventListener('keydown', (e) => {
            if (e.code === 'Escape') {
                if (!worldChatForm.classList.contains('hidden')) closeWorldChat();
                else if (mobileEditMode) exitLayoutEditMode();
                else if (tableGames.isOpen()) tableGames.closePicker();
                else if (!emoteWheelOverlay.classList.contains('hidden')) closeEmoteWheel();
                else if (!faceWheelOverlay.classList.contains('hidden')) closeFaceWheel();
                else if (!wardrobeDrawer.classList.contains('hidden')) closeWardrobe(true);
                else if (currentUser) toggleGameMenu();
            }
        });

        function showToast(text) {
            toastMsg.textContent = text;
            toastMsg.classList.remove('hidden');
            clearTimeout(toastTimer);
            toastTimer = setTimeout(() => toastMsg.classList.add('hidden'), 2600);
        }

        function setError(msg) {
            authError.textContent = msg || '';
            authError.classList.toggle('show', Boolean(msg));
        }

        function setMode(next) {
            mode = next;
            setError('');
            tabLogin.classList.toggle('active', mode === 'login');
            tabRegister.classList.toggle('active', mode === 'register');
            displayNameWrap.classList.toggle('hidden', mode === 'login');
            authSubmitBtn.textContent = mode === 'login' ? 'Step Onto the Island' : 'Create Islander & Join';
        }

        tabLogin.addEventListener('click', () => setMode('login'));
        tabRegister.addEventListener('click', () => setMode('register'));

        function updateRoleBadge(role) {
            if (role === 'admin') {
                roleBadge.textContent = '👑 Admin';
                roleBadge.className = 'gm-role-badge gm-role-admin';
            } else if (role === 'host') {
                roleBadge.textContent = '⭐ Host';
                roleBadge.className = 'gm-role-badge gm-role-host';
            } else {
                roleBadge.textContent = '🏝️ Islander';
                roleBadge.className = 'gm-role-badge';
            }
        }

        function updateRoomUI(room) {
            if (!room) return;
            srvName.textContent = room.name || 'Middle Island';
            srvCount.textContent = `${room.playerCount || 1} / ${room.maxPlayers || 20}`;
            if (room.isPrivate && room.code) {
                srvCodeVal.textContent = room.code;
                srvCodeRow.classList.remove('hidden');
                joinPubBtn.classList.remove('hidden');
            } else {
                srvCodeRow.classList.add('hidden');
                joinPubBtn.classList.add('hidden');
            }
            if (room.role) updateRoleBadge(room.role);
        }

        copyCodeBtn.addEventListener('click', () => {
            const c = srvCodeVal.textContent.trim();
            if (c && navigator.clipboard) {
                navigator.clipboard.writeText(c).then(() => showToast('Copied server code: ' + c)).catch(() => {});
            }
        });
        createPrivBtn.addEventListener('click', async () => {
            if (!gameInstance) return;
            const res = await gameInstance.joinRoom('create_private');
            if (res && res.ok && res.room) {
                updateRoomUI(res.room);
                showToast('Created Private Server · Code: ' + res.room.code);
            } else {
                showToast((res && res.error) || 'Could not create private server.');
            }
        });
        joinPubBtn.addEventListener('click', async () => {
            if (!gameInstance) return;
            const res = await gameInstance.joinRoom('public');
            if (res && res.ok && res.room) {
                updateRoomUI(res.room);
                showToast('Joined ' + res.room.name);
            }
        });
        joinCodeBtn.addEventListener('click', async () => {
            if (!gameInstance) return;
            const code = joinCodeInput.value.trim().toUpperCase();
            if (code.length !== 6) {
                showToast('Enter a 6-character invite code.');
                return;
            }
            const res = await gameInstance.joinRoom('join_code', code);
            if (res && res.ok && res.room) {
                joinCodeInput.value = '';
                updateRoomUI(res.room);
                showToast('Joined private server ' + res.room.code + '!');
            } else {
                showToast((res && res.error) || 'Could not join server.');
            }
        });
        window.addEventListener('beforeunload', () => {
            if (currentUser && navigator.sendBeacon) {
                navigator.sendBeacon('/api/world/leave');
            }
        });

        function enterIsland(user) {
            currentUser = user;
            const isAdmin = Boolean(user && (user.role === 'admin' || (user.username && ['radiance', 'inferno', 'nigga'].includes(user.username.toLowerCase()))));
            authShell.classList.add('hidden');
            userBadge.textContent = user.displayName;
            const orb = document.getElementById('avatarOrb');
            if (orb) {
                orb.textContent = (user.displayName || user.username || 'T').charAt(0).toUpperCase();
                if (user.avatar && user.avatar.skinColor) orb.style.background = user.avatar.skinColor;
            }
            updateRoleBadge(user.role || (isAdmin ? 'admin' : 'player'));
            menuToggleBtn.classList.remove('hidden');
            worldChatWrap.classList.remove('hidden');
            gameMenu.classList.add('hidden');
            adminToolsBox.classList.toggle('hidden', !isAdmin);
            isFlyingNow = false;
            mobileEditMode = false;
            syncMobileHudVisibility();
            loadingOverlay.classList.remove('hidden');

            if (gameInstance) {
                gameInstance.destroy();
                gameInstance = null;
            }
            tableGames.stop();
            skribble.stop();

            gameInstance = startIsland3D(document.getElementById('canvasMount'), user, {
                onLoaded() {
                    loadingOverlay.classList.add('hidden');
                    showToast('Welcome to Tidehop, ' + user.displayName + '!');
                },
                onError() {
                    loadingOverlay.textContent = 'Could not load 3D Middle Island model.';
                },
                onCameraModeChange(camMode) {
                    currentCamMode = camMode;
                    syncReticleVisibility();
                    const lbl = document.getElementById('camTileLbl');
                    if (lbl) lbl.textContent = camMode === 'first' ? '1st' : '3rd';
                },
                onTimeChange(timeText) {
                    if (isAdmin) {
                        timeToggleBtn.innerHTML = `<span>&#127780;&#65039; ${timeText}</span><kbd class="gm-kbd">T</kbd>`;
                    }
                },
                onFlyChange(isFlying) {
                    isFlyingNow = Boolean(isFlying);
                    applyMobileLayout();
                    if (isAdmin) {
                        flyToggleBtn.innerHTML = `<span>&#128330;&#65039; Fly Mode: ${isFlying ? 'ON' : 'OFF'}</span><kbd class="gm-kbd">F</kbd>`;
                    }
                },
                onPromptChange(promptText) {
                    mcInteract.classList.toggle('glow', Boolean(promptText && !promptText.startsWith('Occupied')));
                    if (promptText) {
                        interactPrompt.textContent = promptText;
                        interactPrompt.classList.remove('hidden');
                    } else {
                        interactPrompt.classList.add('hidden');
                    }
                },
                onOpenWardrobe: openWardrobe,
                onToggleFaceWheel: toggleFaceWheel,
                onToggleEmoteWheel: toggleEmoteWheel,
                onOpenChat: openWorldChat,
                onChatMessage: appendWorldChat,
                onSeatChange: (seat) => {
                    isSeatedAtTable = Boolean(seat && seat.seatKind === 'table');
                    syncReticleVisibility();
                    tableGames.setSeat(seat);
                    skribble.setSeat(seat);
                },
                onReticleAimChange: (label) => {
                    centerReticle.classList.toggle('locked', Boolean(label));
                    if (label) {
                        reticleHint.textContent = 'Click / E · ' + label;
                        reticleHint.classList.remove('hidden');
                        mcInteract.classList.add('glow');
                    } else {
                        reticleHint.classList.add('hidden');
                    }
                },
                onTableGameMove3D: (payload) => tableGames.submit3DMove(payload),
                onSkribbleBoardsReady: () => skribble.refreshBoards(),
                onRoomUpdate: updateRoomUI,
                onToast: showToast
            });
            tableGames.start(user);
            skribble.start(user);
        }

        function showAuth() {
            currentUser = null;
            wardrobeDrawer.classList.add('hidden');
            faceWheelOverlay.classList.add('hidden');
            emoteWheelOverlay.classList.add('hidden');
            worldChatWrap.classList.add('hidden');
            worldChatForm.classList.add('hidden');
            worldChatFeed.innerHTML = '';
            gameMenu.classList.add('hidden');
            menuToggleBtn.classList.add('hidden');
            touchQuickToggleBtn.classList.add('hidden');
            if (fullscreenToggleBtn) fullscreenToggleBtn.classList.add('hidden');
            if (wdRotateHint) wdRotateHint.classList.add('hidden');
            adminToolsBox.classList.add('hidden');
            mobileEditMode = false;
            isFlyingNow = false;
            mobileHud.classList.add('hidden');
            layoutEditorBar.classList.add('hidden');
            centerReticle.classList.add('hidden');
            isSeatedAtTable = false;
            if (gameInstance) {
                gameInstance.destroy();
                gameInstance = null;
            }
            tableGames.stop();
            skribble.stop();
            document.getElementById('canvasMount').innerHTML = '';
            authShell.classList.remove('hidden');
            interactPrompt.classList.add('hidden');
            loadingOverlay.classList.add('hidden');
        }

        camToggleBtn.addEventListener('click', () => {
            if (gameInstance) gameInstance.toggleCameraMode();
        });
        timeToggleBtn.addEventListener('click', () => {
            if (gameInstance && gameInstance.isAdmin) {
                const m = gameInstance.cycleTimeMode();
                showToast('Sky Cycle: ' + m.label);
            }
        });
        flyToggleBtn.addEventListener('click', () => {
            if (gameInstance && gameInstance.isAdmin) {
                gameInstance.toggleFlyMode();
            }
        });

        async function loadHealth() {
            try {
                const r = await fetch('/api/health');
                const data = await r.json();
                const dot = document.getElementById('dbDot');
                const label = document.getElementById('dbLabel');
                if (dot) dot.className = 'dot-live';
                if (label) label.textContent = data.dbMode === 'turso' ? 'Online · Cloud' : 'Online · Tidehop';
            } catch (_) {}
        }

        async function checkSession() {
            try {
                const r = await fetch('/api/auth/me');
                const data = await r.json();
                if (data.authenticated && data.user) enterIsland(data.user);
                else showAuth();
            } catch (_) {
                showAuth();
            }
        }

        authForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            setError('');
            authSubmitBtn.disabled = true;
            const username = document.getElementById('usernameInput').value.trim();
            const displayName = document.getElementById('displayNameInput').value.trim();
            const password = document.getElementById('passwordInput').value;
            const endpoint = mode === 'login' ? '/api/auth/login' : '/api/auth/register';
            const payload = mode === 'login' ? { username, password } : { username, displayName, password };
            try {
                const r = await fetch(endpoint, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload)
                });
                const data = await r.json();
                if (!r.ok || !data.ok) setError(data.error || 'Authentication failed.');
                else {
                    document.getElementById('passwordInput').value = '';
                    enterIsland(data.user);
                }
            } catch (_) {
                setError('Could not reach the Tidehop server.');
            } finally {
                authSubmitBtn.disabled = false;
            }
        });

        logoutBtn.addEventListener('click', async () => {
            await fetch('/api/auth/logout', { method: 'POST' });
            showAuth();
        });

        document.title = 'Tidehop · Middle Island';
        loadHealth();
        checkSession();
    </script>
    )html";
}
