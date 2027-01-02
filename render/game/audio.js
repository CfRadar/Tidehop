// =============================================================================
// Tidehop — Cozy Island Audio Engine (Soothing Music, Breeze, Terrain Foley,
// Sit, Emotes, Swim, & Tabletop/Skribble Game SFX)
// - Stereo convolution reverb + warm felt-piano/kalimba generative island music
// - Continuous breathing island breeze & distant ocean waves
// - Terrain-aware footsteps: grass, sand, stone, wood, water
// - Persisted Master / Music / SFX volume controls (wired to right 3-line menu)
// =============================================================================

const STORAGE_KEY = 'tidehop_audio_v1';

function loadSavedVols() {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
            const p = JSON.parse(raw);
            return {
                master: typeof p.master === 'number' ? Math.max(0, Math.min(1, p.master)) : 0.78,
                music:  typeof p.music  === 'number' ? Math.max(0, Math.min(1, p.music))  : 0.55,
                sfx:    typeof p.sfx    === 'number' ? Math.max(0, Math.min(1, p.sfx))    : 0.80,
                muted:  Boolean(p.muted)
            };
        }
    } catch (_) {}
    return { master: 0.78, music: 0.55, sfx: 0.80, muted: false };
}

class TidehopAudioEngine {
    constructor() {
        this.vols = loadSavedVols();
        this.ctx = null;
        this.masterGain = null;
        this.musicGain = null;
        this.sfxGain = null;
        this.ambienceGain = null;
        this.reverbNode = null;
        this.noiseBuf = null;
        this.pinkBuf = null;
        this.started = false;
        this.breezeNodes = null;
        this.musicTimer = null;
        this.chordIdx = 0;
        this.isNight = false;
        this.lastDrawSfxMs = 0;
        this.lastSwimSfxMs = 0;
        this.onChangeListeners = [];

        // Unlock cleanly on very first user gesture anywhere on page
        const unlock = () => {
            this.ensureContext();
            if (this.ctx && this.ctx.state === 'running') {
                window.removeEventListener('pointerdown', unlock);
                window.removeEventListener('keydown', unlock);
                window.removeEventListener('touchstart', unlock);
            }
        };
        window.addEventListener('pointerdown', unlock, { passive: true });
        window.addEventListener('keydown', unlock, { passive: true });
        window.addEventListener('touchstart', unlock, { passive: true });
    }

    ensureContext() {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        if (!this.ctx) {
            this.ctx = new AC();
            this._buildGraph();
        }
        if (this.ctx.state === 'suspended') {
            this.ctx.resume().catch(() => {});
        }
        if (!this.started && this.ctx) {
            this.started = true;
            this._startBreeze();
            this._startMusicLoop();
        }
        return this.ctx;
    }

    _buildGraph() {
        const ctx = this.ctx;
        this.masterGain = ctx.createGain();
        this.musicGain = ctx.createGain();
        this.sfxGain = ctx.createGain();
        this.ambienceGain = ctx.createGain();

        // Warm stereo impulse-response reverb for dreamy soothing music & chimes
        const irLen = Math.floor(ctx.sampleRate * 2.4);
        const irBuf = ctx.createBuffer(2, irLen, ctx.sampleRate);
        for (let ch = 0; ch < 2; ch++) {
            const d = irBuf.getChannelData(ch);
            for (let i = 0; i < irLen; i++) {
                const env = Math.pow(1 - i / irLen, 2.7);
                d[i] = (Math.random() * 2 - 1) * env * 0.45;
            }
        }
        this.reverbNode = ctx.createConvolver();
        this.reverbNode.buffer = irBuf;
        const revGain = ctx.createGain();
        revGain.gain.value = 0.42;

        // Reusable white & pink noise buffers (zero GC!)
        const nLen = ctx.sampleRate * 3;
        this.noiseBuf = ctx.createBuffer(1, nLen, ctx.sampleRate);
        const nd = this.noiseBuf.getChannelData(0);
        for (let i = 0; i < nLen; i++) nd[i] = Math.random() * 2 - 1;

        this.pinkBuf = ctx.createBuffer(2, nLen, ctx.sampleRate);
        for (let ch = 0; ch < 2; ch++) {
            const pd = this.pinkBuf.getChannelData(ch);
            let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
            for (let i = 0; i < nLen; i++) {
                const w = Math.random() * 2 - 1;
                b0 = 0.99886 * b0 + w * 0.0555179;
                b1 = 0.99332 * b1 + w * 0.0750759;
                b2 = 0.96900 * b2 + w * 0.1538520;
                b3 = 0.86650 * b3 + w * 0.3104856;
                b4 = 0.55000 * b4 + w * 0.5329522;
                b5 = -0.7616 * b5 - w * 0.0168980;
                pd[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.055;
                b6 = w * 0.115926;
            }
        }

        // Music routes both dry + through lush warm reverb
        this.musicGain.connect(this.masterGain);
        this.musicGain.connect(this.reverbNode);
        this.reverbNode.connect(revGain);
        revGain.connect(this.masterGain);

        this.sfxGain.connect(this.masterGain);
        this.ambienceGain.connect(this.sfxGain);
        this.masterGain.connect(ctx.destination);

        this._applyGains();
    }

    _applyGains() {
        if (!this.ctx || !this.masterGain) return;
        const now = this.ctx.currentTime;
        const m = this.vols.muted ? 0.0001 : Math.max(0.0001, this.vols.master);
        this.masterGain.gain.setTargetAtTime(m, now, 0.04);
        this.musicGain.gain.setTargetAtTime(Math.max(0.0001, this.vols.music * 0.55), now, 0.05);
        this.sfxGain.gain.setTargetAtTime(Math.max(0.0001, this.vols.sfx), now, 0.04);
    }

    getVolumes() {
        return Object.assign({}, this.vols);
    }

    setVolumes(next) {
        if (typeof next.master === 'number') this.vols.master = Math.max(0, Math.min(1, next.master));
        if (typeof next.music  === 'number') this.vols.music  = Math.max(0, Math.min(1, next.music));
        if (typeof next.sfx    === 'number') this.vols.sfx    = Math.max(0, Math.min(1, next.sfx));
        if (typeof next.muted  === 'boolean') this.vols.muted = next.muted;
        try { localStorage.setItem(STORAGE_KEY, JSON.stringify(this.vols)); } catch (_) {}
        this._applyGains();
        for (const fn of this.onChangeListeners) {
            try { fn(this.getVolumes()); } catch (_) {}
        }
    }

    toggleMute() {
        this.ensureContext();
        this.setVolumes({ muted: !this.vols.muted });
        return this.vols.muted;
    }

    onChange(fn) {
        if (typeof fn === 'function') this.onChangeListeners.push(fn);
    }

    // -------------------------------------------------------------------------
    // 1. AMBIENT ISLAND BREEZE & GENTLE OCEAN WAVES (Continuous, breathing!)
    // -------------------------------------------------------------------------
    _startBreeze() {
        const ctx = this.ctx;
        if (!ctx || this.breezeNodes) return;

        // Layer A: Soft warm island breeze (pink noise -> slowly sweeping bandpass)
        const windSrc = ctx.createBufferSource();
        windSrc.buffer = this.pinkBuf;
        windSrc.loop = true;

        const windFilter = ctx.createBiquadFilter();
        windFilter.type = 'bandpass';
        windFilter.frequency.value = 340;
        windFilter.Q.value = 1.1;

        const windLfo = ctx.createOscillator();
        windLfo.frequency.value = 0.09; // ~11s gentle breeze gust cycle
        const windLfoGain = ctx.createGain();
        windLfoGain.gain.value = 140;
        windLfo.connect(windLfoGain);
        windLfoGain.connect(windFilter.frequency);

        const windGain = ctx.createGain();
        windGain.gain.value = 0.16;

        windSrc.connect(windFilter);
        windFilter.connect(windGain);
        windGain.connect(this.ambienceGain);

        // Layer B: Soft distant rolling ocean surf (low-passed pink noise + 8s wave swell)
        const seaSrc = ctx.createBufferSource();
        seaSrc.buffer = this.pinkBuf;
        seaSrc.loop = true;

        const seaFilter = ctx.createBiquadFilter();
        seaFilter.type = 'lowpass';
        seaFilter.frequency.value = 260;

        const seaGain = ctx.createGain();
        seaGain.gain.value = 0.12;

        const seaLfo = ctx.createOscillator();
        seaLfo.frequency.value = 0.13; // ~7.7s soothing wave swell
        const seaLfoGain = ctx.createGain();
        seaLfoGain.gain.value = 0.065;
        seaLfo.connect(seaLfoGain);
        seaLfoGain.connect(seaGain.gain);

        seaSrc.connect(seaFilter);
        seaFilter.connect(seaGain);
        seaGain.connect(this.ambienceGain);

        windSrc.start();
        windLfo.start();
        seaSrc.start();
        seaLfo.start();

        this.breezeNodes = { windGain, seaGain, windFilter };
    }

    updateAmbience({ height = 0, nearWater = false, nightFactor = 0 }) {
        this.isNight = nightFactor > 0.55;
        if (!this.ctx || !this.breezeNodes) return;
        const now = this.ctx.currentTime;
        // Slightly airier breeze high up on the Lookout Deck, warmer surf near beach/pond
        const hBoost = Math.max(0, Math.min(1, (height - 1.5) / 6.0));
        const targetWind = 0.14 + hBoost * 0.12;
        const targetSea  = nearWater ? 0.20 : 0.11;
        this.breezeNodes.windGain.gain.setTargetAtTime(targetWind, now, 0.35);
        this.breezeNodes.seaGain.gain.setTargetAtTime(targetSea, now, 0.35);
    }

    // -------------------------------------------------------------------------
    // 2. SOOTHING COZY ISLAND BACKGROUND MUSIC (Warm Felt Piano + Kalimba + Pad)
    // -------------------------------------------------------------------------
    _playFeltNote(freq, startOff, dur, vol = 0.10, pan = 0) {
        const ctx = this.ctx;
        if (!ctx || !this.musicGain) return;
        const t0 = ctx.currentTime + startOff;

        const osc1 = ctx.createOscillator();
        const osc2 = ctx.createOscillator();
        osc1.type = 'sine';
        osc2.type = 'triangle';
        osc1.frequency.setValueAtTime(freq, t0);
        osc2.frequency.setValueAtTime(freq * 1.0018, t0); // subtle warm chorus detune

        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(Math.min(1400, freq * 3.2), t0);
        lp.frequency.exponentialRampToValueAtTime(Math.max(320, freq * 1.4), t0 + dur);

        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.linearRampToValueAtTime(vol, t0 + 0.028);
        g.gain.exponentialRampToValueAtTime(vol * 0.35, t0 + dur * 0.45);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

        osc1.connect(lp);
        osc2.connect(lp);
        lp.connect(g);

        if (ctx.createStereoPanner) {
            const p = ctx.createStereoPanner();
            p.pan.value = pan;
            g.connect(p);
            p.connect(this.musicGain);
        } else {
            g.connect(this.musicGain);
        }

        osc1.start(t0); osc2.start(t0);
        osc1.stop(t0 + dur + 0.05); osc2.stop(t0 + dur + 0.05);
    }

    _playWarmPad(freqs, dur, vol = 0.032) {
        const ctx = this.ctx;
        if (!ctx || !this.musicGain) return;
        const t0 = ctx.currentTime;
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 520;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.linearRampToValueAtTime(vol, t0 + 1.4);
        g.gain.linearRampToValueAtTime(vol * 0.85, t0 + dur - 1.5);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        lp.connect(g);
        g.connect(this.musicGain);

        for (const f of freqs) {
            const o = ctx.createOscillator();
            o.type = 'sine';
            o.frequency.setValueAtTime(f, t0);
            o.connect(lp);
            o.start(t0);
            o.stop(t0 + dur + 0.1);
        }
    }

    _startMusicLoop() {
        // Peaceful island chord progressions (Day: warm sunny Fmaj7 -> Cmaj7 -> Am9 -> G6;
        // Night: dreamy lullaby Dm9 -> Bbmaj7 -> Fmaj7 -> C6)
        const dayProg = [
            { pad: [174.61, 220.00, 261.63, 329.63], arp: [349.23, 440.00, 523.25, 659.25, 587.33] }, // Fmaj7
            { pad: [130.81, 196.00, 246.94, 329.63], arp: [392.00, 493.88, 523.25, 659.25, 783.99] }, // Cmaj7
            { pad: [110.00, 164.81, 220.00, 246.94], arp: [329.63, 392.00, 493.88, 523.25, 659.25] }, // Am9
            { pad: [196.00, 246.94, 293.66, 329.63], arp: [392.00, 440.00, 493.88, 587.33, 659.25] }  // G6
        ];
        const nightProg = [
            { pad: [146.83, 220.00, 261.63, 329.63], arp: [293.66, 349.23, 440.00, 523.25, 659.25] }, // Dm9
            { pad: [116.54, 174.61, 220.00, 293.66], arp: [349.23, 440.00, 523.25, 587.33] },         // Bbmaj7
            { pad: [174.61, 220.00, 261.63, 329.63], arp: [329.63, 392.00, 440.00, 523.25] },         // Fmaj7
            { pad: [130.81, 164.81, 196.00, 220.00], arp: [261.63, 329.63, 392.00, 440.00, 523.25] }  // C6
        ];

        const playBar = () => {
            if (!this.ctx || this.ctx.state !== 'running') return;
            const prog = this.isNight ? nightProg : dayProg;
            const ch = prog[this.chordIdx % prog.length];
            this.chordIdx++;

            // Lush warm pad underneath
            this._playWarmPad(ch.pad, 5.4, 0.036);

            // Soft felt-piano bass root
            this._playFeltNote(ch.pad[0], 0.02, 3.8, 0.095, -0.18);
            this._playFeltNote(ch.pad[1], 0.35, 3.2, 0.065, 0.14);

            // Sparse, cozy kalimba/felt-piano melody notes (organic human timing!)
            const notes = ch.arp;
            const nCount = 2 + Math.floor(Math.random() * 3);
            let tCur = 0.85 + Math.random() * 0.45;
            for (let i = 0; i < nCount; i++) {
                const f = notes[Math.floor(Math.random() * notes.length)];
                const pan = (Math.random() - 0.5) * 0.65;
                this._playFeltNote(f, tCur, 2.5 + Math.random() * 0.9, 0.068 + Math.random() * 0.025, pan);
                tCur += 0.95 + Math.random() * 0.85;
                if (tCur > 4.4) break;
            }
        };

        // Start gently 1.2s after unlock, then every 5.2 seconds
        setTimeout(() => {
            playBar();
            this.musicTimer = setInterval(playBar, 5200);
        }, 900);
    }

    // -------------------------------------------------------------------------
    // Helper: Filtered Noise Burst & Tone for Foley / SFX
    // -------------------------------------------------------------------------
    _noiseBurst({ startOff = 0, dur = 0.09, filterType = 'bandpass', freq = 1000, freqEnd = null, q = 1.2, vol = 0.15, attack = 0.006 }) {
        const ctx = this.ctx;
        if (!ctx || !this.sfxGain || !this.noiseBuf) return;
        const t0 = ctx.currentTime + startOff;
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuf;
        // Random offset into 3s noise buffer so no two footsteps ever sound identical!
        const offset = Math.random() * 2.2;

        const flt = ctx.createBiquadFilter();
        flt.type = filterType;
        flt.frequency.setValueAtTime(freq, t0);
        if (freqEnd !== null) flt.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), t0 + dur);
        flt.Q.value = q;

        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.linearRampToValueAtTime(vol, t0 + attack);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

        src.connect(flt);
        flt.connect(g);
        g.connect(this.sfxGain);
        src.start(t0, offset, dur + 0.04);
    }

    _sfxTone(freq, startOff, dur, type = 'sine', vol = 0.12, freqEnd = null) {
        const ctx = this.ctx;
        if (!ctx || !this.sfxGain) return;
        const t0 = ctx.currentTime + startOff;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, t0);
        if (freqEnd !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), t0 + dur);
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.linearRampToValueAtTime(vol, t0 + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        osc.connect(g);
        g.connect(this.sfxGain);
        osc.start(t0);
        osc.stop(t0 + dur + 0.03);
    }

    // -------------------------------------------------------------------------
    // 3. TERRAIN-AWARE FOOTSTEPS & LANDING (grass | sand | stone | wood | water)
    // -------------------------------------------------------------------------
    playFootstep(surface = 'grass', isJogging = false, isLanding = false) {
        if (!this.ensureContext()) return;
        const jitter = 0.88 + Math.random() * 0.24;
        const vScale = (isLanding ? 1.55 : (isJogging ? 1.18 : 0.88));

        if (surface === 'water') {
            this._noiseBurst({ dur: 0.16, filterType: 'bandpass', freq: 520 * jitter, freqEnd: 1750, q: 1.4, vol: 0.18 * vScale });
            this._sfxTone(280 * jitter, 0.02, 0.09, 'sine', 0.07 * vScale, 620 * jitter);
        } else if (surface === 'sand') {
            // Soft granular beach crunch
            this._noiseBurst({ dur: 0.13, filterType: 'bandpass', freq: 1350 * jitter, freqEnd: 820, q: 0.9, vol: 0.15 * vScale, attack: 0.012 });
            this._sfxTone(105 * jitter, 0, 0.06, 'sine', 0.06 * vScale, 55);
        } else if (surface === 'stone') {
            // Crisp plaza/path shoe tap
            this._noiseBurst({ dur: 0.045, filterType: 'bandpass', freq: 2100 * jitter, q: 2.2, vol: 0.16 * vScale, attack: 0.003 });
            this._sfxTone(220 * jitter, 0, 0.045, 'triangle', 0.09 * vScale, 95);
        } else if (surface === 'wood') {
            // Warm hollow dock/bridge plank knock
            this._sfxTone(195 * jitter, 0, 0.075, 'triangle', 0.13 * vScale, 110);
            this._sfxTone(360 * jitter, 0, 0.055, 'sine', 0.07 * vScale, 210);
            this._noiseBurst({ dur: 0.045, filterType: 'bandpass', freq: 950 * jitter, q: 2.0, vol: 0.08 * vScale, attack: 0.003 });
        } else {
            // Grass: cozy soft rustle + muted earth pad
            this._noiseBurst({ dur: 0.095, filterType: 'highpass', freq: 1600 * jitter, q: 0.8, vol: 0.085 * vScale, attack: 0.010 });
            this._sfxTone(115 * jitter, 0, 0.055, 'sine', 0.075 * vScale, 62);
        }
    }

    playJump() {
        if (!this.ensureContext()) return;
        this._sfxTone(220, 0, 0.11, 'sine', 0.07, 420);
        this._noiseBurst({ dur: 0.07, filterType: 'bandpass', freq: 700, freqEnd: 1400, vol: 0.05 });
    }

    // -------------------------------------------------------------------------
    // 4. SITTING & STANDING FOLEY
    // -------------------------------------------------------------------------
    playSit(seatKind = 'bench', standingUp = false) {
        if (!this.ensureContext()) return;
        if (standingUp) {
            this._noiseBurst({ dur: 0.08, filterType: 'bandpass', freq: 900, freqEnd: 1500, vol: 0.07 });
            this._sfxTone(290, 0, 0.09, 'sine', 0.055, 390);
            return;
        }
        if (seatKind === 'lounge' || seatKind === 'ground') {
            // Cozy cushion/blanket soft puff
            this._noiseBurst({ dur: 0.14, filterType: 'lowpass', freq: 650, freqEnd: 280, vol: 0.13, attack: 0.015 });
            this._sfxTone(145, 0.01, 0.10, 'sine', 0.07, 92);
        } else {
            // Warm wooden bench/chair creak + settle
            this._sfxTone(175, 0.00, 0.11, 'triangle', 0.09, 128);
            this._sfxTone(310, 0.03, 0.09, 'sine', 0.045, 250);
            this._noiseBurst({ dur: 0.09, filterType: 'bandpass', freq: 620, vol: 0.07 });
        }
    }

    // -------------------------------------------------------------------------
    // 5. SWIMMING & WATER ENTRY SPLASH
    // -------------------------------------------------------------------------
    playWaterSplash(big = true) {
        if (!this.ensureContext()) return;
        const sc = big ? 1.0 : 0.65;
        this._noiseBurst({ dur: 0.34 * sc, filterType: 'bandpass', freq: 420, freqEnd: 1900, q: 0.9, vol: 0.24 * sc, attack: 0.010 });
        this._sfxTone(185, 0, 0.16, 'sine', 0.11 * sc, 72);
        this._sfxTone(520, 0.06, 0.10, 'sine', 0.065 * sc, 880);
        if (big) this._sfxTone(680, 0.14, 0.09, 'sine', 0.05, 1120);
    }

    playSwimStroke() {
        const now = performance.now();
        if (now - this.lastSwimSfxMs < 460) return;
        this.lastSwimSfxMs = now;
        if (!this.ensureContext()) return;
        const j = 0.9 + Math.random() * 0.2;
        this._noiseBurst({ dur: 0.24, filterType: 'bandpass', freq: 380 * j, freqEnd: 1180 * j, q: 1.2, vol: 0.14, attack: 0.035 });
        this._sfxTone(340 * j, 0.08, 0.08, 'sine', 0.045, 580 * j);
    }

    // -------------------------------------------------------------------------
    // 6. EMOTE SOUND EFFECTS (All 8 Emotes!)
    // -------------------------------------------------------------------------
    playEmote(emoteId) {
        if (!this.ensureContext() || !emoteId) return;
        if (emoteId === 'wave') {
            this._sfxTone(523.25, 0.00, 0.14, 'sine', 0.095);
            this._sfxTone(659.25, 0.09, 0.18, 'sine', 0.105);
            this._sfxTone(783.99, 0.18, 0.24, 'triangle', 0.09);
        } else if (emoteId === 'dance') {
            this._sfxTone(220.0, 0.00, 0.12, 'triangle', 0.11, 261.6);
            this._noiseBurst({ startOff: 0.14, dur: 0.055, filterType: 'bandpass', freq: 1450, q: 1.5, vol: 0.13 });
            this._sfxTone(329.6, 0.24, 0.14, 'triangle', 0.10);
            this._sfxTone(440.0, 0.36, 0.18, 'sine', 0.10);
        } else if (emoteId === 'cheer') {
            this._sfxTone(523.25, 0.00, 0.16, 'triangle', 0.11);
            this._sfxTone(659.25, 0.07, 0.18, 'triangle', 0.12);
            this._sfxTone(783.99, 0.14, 0.22, 'triangle', 0.12);
            this._sfxTone(1046.5, 0.22, 0.34, 'sine', 0.13);
        } else if (emoteId === 'clap') {
            for (const off of [0.0, 0.16, 0.32]) {
                this._noiseBurst({ startOff: off, dur: 0.055, filterType: 'bandpass', freq: 1350, q: 1.6, vol: 0.16, attack: 0.002 });
                this._sfxTone(340, off, 0.03, 'triangle', 0.05, 190);
            }
        } else if (emoteId === 'spin') {
            this._noiseBurst({ dur: 0.38, filterType: 'bandpass', freq: 420, freqEnd: 1650, q: 2.0, vol: 0.11, attack: 0.06 });
            this._sfxTone(659.25, 0.10, 0.22, 'sine', 0.075, 987.77);
        } else if (emoteId === 'shrug') {
            this._sfxTone(392.0, 0.00, 0.12, 'triangle', 0.09, 466.16);
            this._sfxTone(440.0, 0.12, 0.16, 'triangle', 0.085, 349.23);
        } else if (emoteId === 'bow') {
            this._sfxTone(659.25, 0.00, 0.22, 'sine', 0.085);
            this._sfxTone(523.25, 0.10, 0.24, 'sine', 0.085);
            this._sfxTone(392.00, 0.20, 0.34, 'triangle', 0.09);
        } else if (emoteId === 'float') {
            // Ethereal singing-bowl meditate chord!
            this._sfxTone(293.66, 0.00, 0.85, 'sine', 0.085);
            this._sfxTone(440.00, 0.06, 0.90, 'sine', 0.075);
            this._sfxTone(659.25, 0.14, 0.95, 'sine', 0.065);
        }
    }

    // -------------------------------------------------------------------------
    // 7. GAMEPLAY SFX (Skribble + All 9 Tabletop Games + UI Pop!)
    // -------------------------------------------------------------------------
    playGameSfx(kind) {
        if (!this.ensureContext()) return;
        if (kind === 'piece') {
            this._sfxTone(320, 0, 0.055, 'triangle', 0.12, 165);
            this._noiseBurst({ dur: 0.03, filterType: 'bandpass', freq: 1800, q: 2.0, vol: 0.09, attack: 0.002 });
        } else if (kind === 'drop') {
            this._sfxTone(520, 0.00, 0.06, 'triangle', 0.09, 280);
            this._sfxTone(260, 0.07, 0.07, 'triangle', 0.12, 180);
        } else if (kind === 'card') {
            this._noiseBurst({ dur: 0.075, filterType: 'bandpass', freq: 1650, freqEnd: 2600, q: 1.4, vol: 0.13, attack: 0.004 });
            this._sfxTone(480, 0, 0.04, 'sine', 0.04, 640);
        } else if (kind === 'dice') {
            for (let i = 0; i < 4; i++) {
                this._sfxTone(260 + i * 55, i * 0.055, 0.04, 'triangle', 0.09, 170);
                this._noiseBurst({ startOff: i * 0.055, dur: 0.025, filterType: 'bandpass', freq: 1900, vol: 0.07 });
            }
        } else if (kind === 'carrom') {
            this._sfxTone(680, 0, 0.05, 'triangle', 0.14, 310);
            this._noiseBurst({ dur: 0.035, filterType: 'highpass', freq: 2200, vol: 0.12, attack: 0.001 });
        } else if (kind === 'draw') {
            const now = performance.now();
            if (now - this.lastDrawSfxMs < 95) return;
            this.lastDrawSfxMs = now;
            this._noiseBurst({ dur: 0.045, filterType: 'bandpass', freq: 2200 + Math.random() * 500, q: 2.2, vol: 0.035, attack: 0.006 });
        } else if (kind === 'fill') {
            this._sfxTone(320, 0, 0.09, 'sine', 0.09, 640);
            this._noiseBurst({ dur: 0.09, filterType: 'bandpass', freq: 720, freqEnd: 1400, vol: 0.08 });
        } else if (kind === 'correct') {
            this._sfxTone(523.25, 0.00, 0.24, 'triangle', 0.13);
            this._sfxTone(659.25, 0.07, 0.26, 'triangle', 0.13);
            this._sfxTone(783.99, 0.14, 0.28, 'triangle', 0.14);
            this._sfxTone(1046.5, 0.22, 0.42, 'sine',     0.15);
        } else if (kind === 'otherCorrect') {
            this._sfxTone(659.25, 0.00, 0.18, 'sine', 0.08);
            this._sfxTone(880.00, 0.08, 0.24, 'sine', 0.08);
        } else if (kind === 'close') {
            this._sfxTone(440.0, 0.00, 0.10, 'triangle', 0.09);
            this._sfxTone(493.9, 0.10, 0.14, 'triangle', 0.09);
        } else if (kind === 'tick') {
            this._sfxTone(880.0, 0.00, 0.04, 'sine', 0.05);
        } else if (kind === 'wordPick' || kind === 'turn') {
            this._sfxTone(440.0, 0.00, 0.16, 'sine', 0.08);
            this._sfxTone(554.4, 0.06, 0.20, 'sine', 0.09);
            this._sfxTone(659.3, 0.12, 0.24, 'sine', 0.09);
        } else if (kind === 'reveal') {
            this._sfxTone(392.0, 0.00, 0.22, 'triangle', 0.08);
            this._sfxTone(493.9, 0.08, 0.26, 'triangle', 0.08);
            this._sfxTone(587.3, 0.16, 0.36, 'sine',     0.09);
        } else if (kind === 'win') {
            this._sfxTone(523.25, 0.00, 0.22, 'triangle', 0.14);
            this._sfxTone(659.25, 0.10, 0.22, 'triangle', 0.14);
            this._sfxTone(783.99, 0.20, 0.24, 'triangle', 0.15);
            this._sfxTone(1046.5, 0.32, 0.30, 'triangle', 0.16);
            this._sfxTone(783.99, 0.46, 0.18, 'sine',     0.12);
            this._sfxTone(1046.5, 0.56, 0.55, 'sine',     0.17);
        } else if (kind === 'pop' || kind === 'chat') {
            this._sfxTone(kind === 'chat' ? 740 : 620, 0.00, 0.045, 'sine', 0.055);
        }
    }
}

export const tidehopAudio = new TidehopAudioEngine();
window.__tidehopAudio = tidehopAudio;
