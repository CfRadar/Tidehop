import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { createCharacterRig, updateCharacterRig, AVATAR_CATALOG, FACE_EXPRESSIONS, EMOTE_CATALOG, ADMIN_MYTHIC_OUTFITS, ADMIN_MYTHIC_SETS } from '/game/avatar.js?v=20';
import { createTableGames3D } from '/game/table_games_3d.js?v=4';
import { tidehopAudio } from '/game/audio.js?v=1';

export { AVATAR_CATALOG, FACE_EXPRESSIONS, EMOTE_CATALOG, ADMIN_MYTHIC_OUTFITS, ADMIN_MYTHIC_SETS, tidehopAudio };

// Smooth 24-hour keyframe table for real-time cozy day/night cycle
const DAY_KEYFRAMES = [
    { h:  0.0, name: 'Starry Night',  skyTop: '#0b132b', skyMid: '#1c2541', skyBot: '#29375a', fog: '#1b243f', sunCol: '#9db8ff', sunInt: 0.45, hemiSky: '#3b4e7a', hemiGnd: '#1b2430', hemiInt: 0.58, ocean: '#134e5e', pond: '#1c7c85', cloud: '#49587a', stars: 1.0,  nightFactor: 1.0 },
    { h:  5.0, name: 'Pre-Dawn',      skyTop: '#162244', skyMid: '#3d3f6b', skyBot: '#8b5e73', fog: '#484266', sunCol: '#ffb38a', sunInt: 0.60, hemiSky: '#6b5e85', hemiGnd: '#2b333a', hemiInt: 0.65, ocean: '#1c5d6b', pond: '#288d94', cloud: '#a37b8c', stars: 0.75, nightFactor: 0.85 },
    { h:  6.5, name: 'Cozy Dawn',     skyTop: '#5b9ec4', skyMid: '#f7b98b', skyBot: '#fce0b6', fog: '#f5c79e', sunCol: '#ffc98c', sunInt: 2.10, hemiSky: '#ffe8cc', hemiGnd: '#4f7054', hemiInt: 0.72, ocean: '#229696', oceanDeep: '#186778', pond: '#42c4bd', cloud: '#ffe8d1', stars: 0.10, nightFactor: 0.25 },
    { h:  9.5, name: 'Sunny Morning', skyTop: '#3c9ed9', skyMid: '#9ce0f7', skyBot: '#fff3d6', fog: '#caeef5', sunCol: '#ffebc0', sunInt: 3.00, hemiSky: '#a8dfff', hemiGnd: '#3c6b50', hemiInt: 0.64, ocean: '#22c2b4', oceanDeep: '#187da1', pond: '#4de0d2', cloud: '#fffdf8', stars: 0.0,  nightFactor: 0.0 },
    { h: 13.5, name: 'Bright Midday', skyTop: '#2e93d4', skyMid: '#8fd9f7', skyBot: '#f7f6de', fog: '#c4ecf5', sunCol: '#fff2cc', sunInt: 3.10, hemiSky: '#a3dbff', hemiGnd: '#3d6e52', hemiInt: 0.62, ocean: '#24cbbd', oceanDeep: '#1678a1', pond: '#54e6d8', cloud: '#ffffff', stars: 0.0,  nightFactor: 0.0 },
    { h: 17.5, name: 'Golden Hour',   skyTop: '#4f90ad', skyMid: '#f7be83', skyBot: '#f59b5b', fog: '#f5ba82', sunCol: '#ffcb85', sunInt: 2.55, hemiSky: '#ffebd1', hemiGnd: '#4d704a', hemiInt: 0.74, ocean: '#24948c', oceanDeep: '#1d5d73', pond: '#43c4ba', cloud: '#ffdcb3', stars: 0.05, nightFactor: 0.20 },
    { h: 19.3, name: 'Warm Dusk',     skyTop: '#24325c', skyMid: '#8c4f6b', skyBot: '#db7c5e', fog: '#784c63', sunCol: '#ff905c', sunInt: 0.95, hemiSky: '#a86c7d', hemiGnd: '#363b42', hemiInt: 0.70, ocean: '#1b636b', pond: '#2d8f94', cloud: '#c77c7e', stars: 0.55, nightFactor: 0.72 },
    { h: 21.0, name: 'Starry Night',  skyTop: '#0b132b', skyMid: '#1c2541', skyBot: '#29375a', fog: '#1b243f', sunCol: '#9db8ff', sunInt: 0.45, hemiSky: '#3b4e7a', hemiGnd: '#1b2430', hemiInt: 0.58, ocean: '#134e5e', pond: '#1c7c85', cloud: '#49587a', stars: 1.0,  nightFactor: 1.0 },
    { h: 24.0, name: 'Starry Night',  skyTop: '#0b132b', skyMid: '#1c2541', skyBot: '#29375a', fog: '#1b243f', sunCol: '#9db8ff', sunInt: 0.45, hemiSky: '#3b4e7a', hemiGnd: '#1b2430', hemiInt: 0.58, ocean: '#134e5e', pond: '#1c7c85', cloud: '#49587a', stars: 1.0,  nightFactor: 1.0 }
];

function lerpNum(a, b, t) { return a + (b - a) * t; }

const _cA = new THREE.Color();
const _cB = new THREE.Color();
const _dayOut = {
    label: '',
    skyTop: new THREE.Color(), skyMid: new THREE.Color(), skyBot: new THREE.Color(),
    fog: new THREE.Color(), sunCol: new THREE.Color(),
    hemiSky: new THREE.Color(), hemiGnd: new THREE.Color(),
    ocean: new THREE.Color(), oceanDeep: new THREE.Color(), pond: new THREE.Color(), cloud: new THREE.Color(),
    sunInt: 2, hemiInt: 1, stars: 0, nightFactor: 0
};

function sampleDayState(hour24) {
    const h = ((hour24 % 24) + 24) % 24;
    let k0 = DAY_KEYFRAMES[0];
    let k1 = DAY_KEYFRAMES[DAY_KEYFRAMES.length - 1];
    for (let i = 0; i < DAY_KEYFRAMES.length - 1; i++) {
        if (h >= DAY_KEYFRAMES[i].h && h <= DAY_KEYFRAMES[i + 1].h) {
            k0 = DAY_KEYFRAMES[i]; k1 = DAY_KEYFRAMES[i + 1]; break;
        }
    }
    const t = (h - k0.h) / Math.max(0.0001, k1.h - k0.h);
    const s = t * t * (3 - 2 * t);
    const mix = (dst, a, b) => dst.copy(_cA.set(a)).lerp(_cB.set(b), s);
    _dayOut.label = s < 0.5 ? k0.name : k1.name;
    mix(_dayOut.skyTop, k0.skyTop, k1.skyTop);
    mix(_dayOut.skyMid, k0.skyMid, k1.skyMid);
    mix(_dayOut.skyBot, k0.skyBot, k1.skyBot);
    mix(_dayOut.fog,    k0.fog,    k1.fog);
    mix(_dayOut.sunCol, k0.sunCol, k1.sunCol);
    mix(_dayOut.hemiSky,k0.hemiSky,k1.hemiSky);
    mix(_dayOut.hemiGnd,k0.hemiGnd,k1.hemiGnd);
    mix(_dayOut.ocean,     k0.ocean,     k1.ocean);
    mix(_dayOut.oceanDeep, k0.oceanDeep || k0.ocean, k1.oceanDeep || k1.ocean);
    mix(_dayOut.pond,      k0.pond,      k1.pond);
    mix(_dayOut.cloud,  k0.cloud,  k1.cloud);
    _dayOut.sunInt      = lerpNum(k0.sunInt, k1.sunInt, s);
    _dayOut.hemiInt     = lerpNum(k0.hemiInt, k1.hemiInt, s);
    _dayOut.stars       = lerpNum(k0.stars, k1.stars, s);
    _dayOut.nightFactor = lerpNum(k0.nightFactor, k1.nightFactor, s);
    return _dayOut;
}

function formatClock(hour24) {
    const totalMin = Math.floor((((hour24 % 24) + 24) % 24) * 60);
    const hh24 = Math.floor(totalMin / 60);
    const mm = totalMin % 60;
    return `${hh24 % 12 || 12}:${String(mm).padStart(2, '0')} ${hh24 >= 12 ? 'PM' : 'AM'}`;
}

function createGlowTexture(innerHex, outerHex) {
    const c = document.createElement('canvas');
    c.width = 64; c.height = 64;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 32);
    g.addColorStop(0.0, innerHex);
    g.addColorStop(0.4, outerHex);
    g.addColorStop(1.0, 'rgba(255,200,100,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
}

// GPU Wind-Sway Patch for Foliage Materials (0.00 ms CPU!)
const windUniform = { value: 0.0 };
function applyWindSway(material) {
    if (!material || material.userData._windPatched) return;
    material.userData._windPatched = true;
    material.onBeforeCompile = (shader) => {
        shader.uniforms.uWindTime = windUniform;
        shader.vertexShader = 'uniform float uWindTime;\n' + shader.vertexShader;
        shader.vertexShader = shader.vertexShader.replace(
            '#include <begin_vertex>',
            `#include <begin_vertex>
            vec4 wpWind = modelMatrix * vec4(transformed, 1.0);
            float swayWeight = clamp(wpWind.y * 0.16, 0.0, 1.0);
            float sway = sin(uWindTime * 1.65 + wpWind.x * 0.22 + wpWind.z * 0.19) * 0.14 * swayWeight;
            float sway2 = cos(uWindTime * 1.20 + wpWind.z * 0.28) * 0.09 * swayWeight;
            transformed.x += sway;
            transformed.z += sway2;`
        );
    };
    material.needsUpdate = true;
}

// GPU Painterly Meadow Variation for Grass (breaks up flat green with warm sunlit patches at 0 ms CPU!)
function applyPainterlyGrass(material) {
    if (!material || material.userData._grassPatched) return;
    material.userData._grassPatched = true;
    material.onBeforeCompile = (shader) => {
        shader.vertexShader = 'varying vec3 vGrassWorldPos;\n' + shader.vertexShader;
        shader.vertexShader = shader.vertexShader.replace(
            '#include <begin_vertex>',
            `#include <begin_vertex>
            vGrassWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`
        );
        shader.fragmentShader = 'varying vec3 vGrassWorldPos;\n' + shader.fragmentShader;
        shader.fragmentShader = shader.fragmentShader.replace(
            '#include <color_fragment>',
            `#include <color_fragment>
            float p1 = sin(vGrassWorldPos.x * 0.14) * cos(vGrassWorldPos.z * 0.14);
            float p2 = sin(vGrassWorldPos.x * 0.37 + vGrassWorldPos.z * 0.29) * 0.5;
            float patchMix = clamp((p1 + p2) * 0.35 + 0.5, 0.0, 1.0);
            vec3 warmMeadow = vec3(0.54, 0.78, 0.32);
            vec3 lushMeadow = vec3(0.28, 0.58, 0.26);
            diffuseColor.rgb = mix(diffuseColor.rgb, mix(lushMeadow, warmMeadow, patchMix), 0.38);`
        );
    };
    material.needsUpdate = true;
}

export function startIsland3D(mountEl, user, callbacks = {}) {
    // 1. 200+ FPS High-Performance WebGL Renderer
    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(1); // Native 1x + MSAA = huge +80-125% FPS boost on high-DPI displays!
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.BasicShadowMap; // Ultra-fast shadow pass for 200+ FPS!
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    mountEl.innerHTML = '';
    mountEl.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#f4c79c');
    scene.fog = new THREE.FogExp2('#f4c79c', 0.0052);

    const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.1, 380);

    // 2. Lush Dreamy Sky Dome (Smooth Horizon Glow + Real-Time Sun Atmospheric Halo!)
    const skyMat = new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: {
            topColor:    { value: new THREE.Color('#4aa8de') },
            midColor:    { value: new THREE.Color('#a8e3f5') },
            bottomColor: { value: new THREE.Color('#fff0cf') },
            uSunDir:     { value: new THREE.Vector3(0.5, 0.5, 0.3).normalize() },
            uSunGlow:    { value: new THREE.Color('#fff2c2') },
            uDayFactor:  { value: 1.0 }
        },
        vertexShader: `
            varying vec3 vWorldPos;
            void main() {
                vec4 wp = modelMatrix * vec4(position, 1.0);
                vWorldPos = wp.xyz;
                gl_Position = projectionMatrix * viewMatrix * wp;
            }
        `,
        fragmentShader: `
            uniform vec3 topColor; uniform vec3 midColor; uniform vec3 bottomColor;
            uniform vec3 uSunDir; uniform vec3 uSunGlow; uniform float uDayFactor;
            varying vec3 vWorldPos;
            void main() {
                vec3 dir = normalize(vWorldPos);
                float h = dir.y;
                vec3 col = h > 0.0
                    ? mix(mix(bottomColor, midColor, smoothstep(0.0, 0.22, h)), topColor, smoothstep(0.18, 0.85, h))
                    : mix(bottomColor, midColor, clamp(-h * 2.0, 0.0, 1.0));
                float sunAmt = max(dot(dir, normalize(uSunDir)), 0.0);
                col += uSunGlow * (pow(sunAmt, 10.0) * 0.38 + pow(sunAmt, 64.0) * 0.45) * uDayFactor;
                gl_FragColor = vec4(col, 1.0);
            }
        `
    });
    scene.add(new THREE.Mesh(new THREE.SphereGeometry(260, 18, 12), skyMat));

    const starCount = 340;
    const starGeo = new THREE.BufferGeometry();
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(0.08 + Math.random() * 0.92);
        starPos[i * 3]     = 230 * Math.sin(phi) * Math.cos(theta);
        starPos[i * 3 + 1] = 230 * Math.cos(phi);
        starPos[i * 3 + 2] = 230 * Math.sin(phi) * Math.sin(theta);
    }
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    const starMat = new THREE.PointsMaterial({ color: '#fff6d6', size: 1.5, transparent: true, opacity: 0.0, depthWrite: false });
    const starField = new THREE.Points(starGeo, starMat);
    scene.add(starField);

    const sunDisc = new THREE.Mesh(new THREE.IcosahedronGeometry(8.5, 2), new THREE.MeshBasicMaterial({ color: '#ffe599', fog: false }));
    const moonDisc = new THREE.Mesh(new THREE.IcosahedronGeometry(12.5, 2), new THREE.MeshBasicMaterial({ color: '#eef5ff', fog: false }));
    const moonGlowTex = createGlowTexture('rgba(235,245,255,0.85)', 'rgba(155,190,255,0.28)');
    const moonHalo = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: moonGlowTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, opacity: 0.75 })
    );
    moonHalo.scale.set(44, 44, 1);
    moonDisc.add(moonHalo);
    scene.add(sunDisc, moonDisc);

    // Shaded Fluffy Low-Poly Cumulus Clouds (warm sunlit tops + soft shaded undersides!)
    const cloudMat = new THREE.MeshLambertMaterial({ color: '#fffdf7', transparent: true, opacity: 0.92, flatShading: true });
    const cloudPuffGeo = new THREE.IcosahedronGeometry(1.0, 1);
    const clouds = [];
    for (let i = 0; i < 12; i++) {
        const cg = new THREE.Group();
        const isBig = (i % 3 === 0);
        const sc = isBig ? 1.45 : 1.0;
        const puffs = [[0,0,0,4.8*sc,2.4*sc,3.4*sc], [3.8*sc,-0.4*sc,0.8*sc,3.4*sc,1.9*sc,2.8*sc], [-3.6*sc,-0.3*sc,-0.5*sc,3.6*sc,2.0*sc,3.0*sc], [1.2*sc,1.1*sc,-0.4*sc,2.8*sc,1.7*sc,2.4*sc]];
        for (const [px,py,pz,sx,sy,sz] of puffs) {
            const m = new THREE.Mesh(cloudPuffGeo, cloudMat);
            m.position.set(px, py, pz); m.scale.set(sx, sy, sz);
            cg.add(m);
        }
        const ang = (i / 12) * Math.PI * 2;
        const rad = isBig ? (115 + (i % 2) * 35) : (58 + (i % 3) * 28);
        const cy = isBig ? (24 + (i % 2) * 8) : (36 + (i % 3) * 8);
        cg.position.set(Math.cos(ang) * rad, cy, Math.sin(ang) * rad);
        scene.add(cg);
        clouds.push({ g: cg, ang, rad, speed: 0.006 + (i % 3) * 0.0035, y: cy });
    }

    // 4 Distant Misty Horizon Silhouette Islands (teasing Phase 2 Side Islands in N/E/S/W!)
    const distMatRock  = new THREE.MeshLambertMaterial({ color: '#6b857e', flatShading: true });
    const distMatGrass = new THREE.MeshLambertMaterial({ color: '#5c946b', flatShading: true });
    const distMatSnow  = new THREE.MeshLambertMaterial({ color: '#e6f0f2', flatShading: true });
    const distMatFun   = new THREE.MeshLambertMaterial({ color: '#d47961', flatShading: true });

    // West: Dramatic Chained-Together Mountain Peak silhouette
    const westIsl = new THREE.Group();
    westIsl.position.set(-165, -2, 0);
    const wPeak = new THREE.Mesh(new THREE.ConeGeometry(28, 44, 7), distMatRock); wPeak.position.y = 20;
    const wCap  = new THREE.Mesh(new THREE.ConeGeometry(10.5, 16, 7), distMatSnow); wCap.position.y = 35;
    const wSide = new THREE.Mesh(new THREE.ConeGeometry(18, 24, 6), distMatGrass); wSide.position.set(8, 10, 18);
    westIsl.add(wPeak, wCap, wSide);
    scene.add(westIsl);

    // North: Smash Karts Mesa Arena silhouette
    const northIsl = new THREE.Group();
    northIsl.position.set(0, -2, -168);
    const nBase = new THREE.Mesh(new THREE.CylinderGeometry(20, 28, 14, 8), distMatRock); nBase.position.y = 6;
    const nTop  = new THREE.Mesh(new THREE.CylinderGeometry(19, 20, 2.5, 8), distMatGrass); nTop.position.y = 13.5;
    const nArch = new THREE.Mesh(new THREE.TorusGeometry(8, 1.4, 5, 10, Math.PI), distMatFun); nArch.position.set(0, 14.5, 0);
    northIsl.add(nBase, nTop, nArch);
    scene.add(northIsl);

    // East: Trampoline, Skate & Carnival Island silhouette (with distant Ferris Wheel!)
    const eastIsl = new THREE.Group();
    eastIsl.position.set(170, -2, 4);
    const eBase = new THREE.Mesh(new THREE.CylinderGeometry(24, 30, 10, 9), distMatGrass); eBase.position.y = 4;
    const eWheel = new THREE.Mesh(new THREE.TorusGeometry(11, 0.9, 5, 14), distMatFun); eWheel.position.set(0, 20, 0); eWheel.rotation.y = Math.PI * 0.5;
    const eTent = new THREE.Mesh(new THREE.ConeGeometry(8, 10, 7), distMatFun); eTent.position.set(4, 13, -12);
    eastIsl.add(eBase, eWheel, eTent);
    scene.add(eastIsl);

    // South: Ocean Surfing & Boating Sea Stacks silhouette
    const southIsl = new THREE.Group();
    southIsl.position.set(-10, -2, 165);
    const sStack1 = new THREE.Mesh(new THREE.ConeGeometry(12, 22, 6), distMatRock); sStack1.position.set(-12, 9, 0);
    const sStack2 = new THREE.Mesh(new THREE.ConeGeometry(9, 15, 6), distMatRock);  sStack2.position.set(14, 6, -6);
    const sIsl    = new THREE.Mesh(new THREE.CylinderGeometry(15, 20, 6, 7), distMatGrass); sIsl.position.set(2, 2, 4);
    southIsl.add(sStack1, sStack2, sIsl);
    scene.add(southIsl);

    // 3. Optimized Lighting Budget (1 Hemi + 1 Sun/Moon + 2 PointLights)
    const hemiLight = new THREE.HemisphereLight('#fff4de', '#5f8769', 0.95);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight('#ffe4b8', 2.2);
    sunLight.position.set(45, 58, 35);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(1024, 1024);
    sunLight.shadow.camera.near = 5;
    sunLight.shadow.camera.far = 175;
    const sd = 54;
    sunLight.shadow.camera.left = -sd; sunLight.shadow.camera.right = sd;
    sunLight.shadow.camera.top  =  sd; sunLight.shadow.camera.bottom = -sd;
    sunLight.shadow.bias = -0.0008;
    scene.add(sunLight);

    // ONLY 2 PointLights in the ENTIRE scene (keeps NUM_POINT_LIGHTS=2 for locked 144 FPS!)
    // Light 1: Campfire / Statue ambient glow
    const campFireLight = new THREE.PointLight('#ff8c3a', 4.0, 22, 1.4);
    campFireLight.position.set(-11.5, 1.3, 18.5);
    scene.add(campFireLight);

    // Light 2: Smart Local Hangout Light — smoothly glides to whichever main area you're in!
    const localAreaLight = new THREE.PointLight('#ffe2a8', 0.0, 26, 1.3);
    localAreaLight.position.set(1.2, 6.8, 0.35);
    scene.add(localAreaLight);

    const AREA_LIGHT_ZONES = [
        { pos: new THREE.Vector3(-19.4, 2.7,   6.5), color: new THREE.Color('#ffe7bf'), dayInt: 2.8, nightInt: 5.8, dist: 16 }, // Wardrobe Boutique
        { pos: new THREE.Vector3( 24.5, 3.8,  -2.0), color: new THREE.Color('#ffd28a'), dayInt: 0.0, nightInt: 6.0, dist: 26 }, // Paradise Pavilion
        { pos: new THREE.Vector3(-14.5, 3.8, -19.0), color: new THREE.Color('#ffdaa0'), dayInt: 0.0, nightInt: 5.2, dist: 22 }, // Art & 3D Figure Studio
        { pos: new THREE.Vector3( 18.0, 2.5,  22.0), color: new THREE.Color('#ffa35c'), dayInt: 0.0, nightInt: 4.8, dist: 22 }, // Beach Bonfire Cove
        { pos: new THREE.Vector3( 13.0, 3.5, -22.0), color: new THREE.Color('#ffe0a3'), dayInt: 0.0, nightInt: 4.6, dist: 22 }, // Pond Bridge & Well
        { pos: new THREE.Vector3(-27.5, 5.2,  -7.0), color: new THREE.Color('#ffe29e'), dayInt: 0.0, nightInt: 4.4, dist: 18 }, // Stargazing Lookout
        { pos: new THREE.Vector3(  1.2, 6.8,   0.35),color: new THREE.Color('#8ef5e4'), dayInt: 0.3, nightInt: 4.6, dist: 22 }  // Center Statue
    ];

    // 4. Clean GPU-Shader Tropical Ocean (Shallow Turquoise -> Deep Cobalt + Sunlit Sparkles!)
    const OCEAN_Y = -0.82;
    const oceanMat = new THREE.ShaderMaterial({
        transparent: true,
        uniforms: {
            uTime:      { value: 0 },
            uColor:     { value: new THREE.Color('#22c2b4') },
            uDeepColor: { value: new THREE.Color('#187da1') },
            uFoamColor: { value: new THREE.Color('#f0fffc') },
            uFogColor:  { value: new THREE.Color('#caeef5') },
            uFogDensity:{ value: 0.0046 }
        },
        vertexShader: `
            uniform float uTime;
            varying vec3 vWorldPos;
            varying float vWave;
            void main() {
                vec4 wp = modelMatrix * vec4(position, 1.0);
                float w = sin(wp.x * 0.14 + uTime * 1.45) * 0.09 + cos(wp.z * 0.14 + uTime * 1.15) * 0.08;
                wp.y += w;
                vWave = w;
                vWorldPos = wp.xyz;
                gl_Position = projectionMatrix * viewMatrix * wp;
            }
        `,
        fragmentShader: `
            uniform vec3 uColor;
            uniform vec3 uDeepColor;
            uniform vec3 uFoamColor;
            uniform vec3 uFogColor;
            uniform float uFogDensity;
            varying vec3 vWorldPos;
            varying float vWave;
            void main() {
                float dist = length(vWorldPos.xz);
                vec3 baseWater = mix(uColor, uDeepColor, smoothstep(42.0, 125.0, dist));
                float shimmer = smoothstep(0.08, 0.16, vWave) * 0.36;
                vec3 col = mix(baseWater, uFoamColor, clamp(shimmer, 0.0, 0.55));
                float alpha = mix(0.74, 0.96, smoothstep(38.0, 62.0, dist));
                float camDist = length(cameraPosition - vWorldPos);
                float fogFactor = 1.0 - exp(-pow(camDist * uFogDensity, 2.0));
                col = mix(col, uFogColor, clamp(fogFactor, 0.0, 1.0));
                gl_FragColor = vec4(col, alpha);
            }
        `
    });
    const oceanGeo = new THREE.PlaneGeometry(460, 460, 44, 44);
    oceanGeo.rotateX(-Math.PI / 2);
    const oceanMesh = new THREE.Mesh(oceanGeo, oceanMat);
    oceanMesh.position.y = OCEAN_Y;
    scene.add(oceanMesh);

    // 5. Real Sunken Crystal Pond Water + Swimming Koi Fish!
    const POND_Y = -0.22;
    let pondCenter = new THREE.Vector3(10.5, POND_Y, -22.0);
    const POND_RADIUS = 10.6;
    const pondMat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: {
            uTime:  { value: 0 },
            uColor: { value: new THREE.Color('#4ed1c5') }
        },
        vertexShader: `
            uniform float uTime;
            varying vec2 vUv;
            varying float vRipple;
            void main() {
                vUv = uv;
                vec3 p = position;
                float d = length(p.xz);
                float r = sin(d * 1.4 - uTime * 2.1) * 0.03 + cos(p.x * 0.6 + uTime * 1.3) * 0.025;
                p.y += r;
                vRipple = r;
                gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
            }
        `,
        fragmentShader: `
            uniform vec3 uColor;
            varying vec2 vUv;
            varying float vRipple;
            void main() {
                float d = length(vUv - 0.5) * 2.0;
                float edgeFoam = smoothstep(0.84, 0.98, d) * 0.42;
                float sparkle = smoothstep(0.025, 0.052, vRipple) * 0.35;
                vec3 col = mix(uColor, vec3(0.92, 1.0, 0.99), clamp(edgeFoam + sparkle, 0.0, 0.75));
                float alpha = mix(0.60, 0.78, d) * (1.0 - smoothstep(0.95, 1.0, d));
                gl_FragColor = vec4(col, alpha);
            }
        `
    });
    const pondGeo = new THREE.CircleGeometry(POND_RADIUS, 32);
    pondGeo.rotateX(-Math.PI / 2);
    const pondWaterMesh = new THREE.Mesh(pondGeo, pondMat);
    pondWaterMesh.position.copy(pondCenter);
    scene.add(pondWaterMesh);

    // 5 Cute Swimming Koi Fish gliding under the Crystal Pond water!
    const koiFish = [];
    const koiBodyGeo = new THREE.ConeGeometry(0.14, 0.48, 5);
    koiBodyGeo.rotateX(Math.PI / 2);
    const koiTailGeo = new THREE.ConeGeometry(0.12, 0.24, 4);
    koiTailGeo.rotateX(-Math.PI / 2);
    const koiColors = ['#ff7a45', '#ffd166', '#ff595e', '#fff4e6', '#ff9f1c'];
    for (let i = 0; i < 5; i++) {
        const g = new THREE.Group();
        const m = new THREE.MeshBasicMaterial({ color: koiColors[i] });
        const body = new THREE.Mesh(koiBodyGeo, m);
        const tail = new THREE.Mesh(koiTailGeo, m);
        tail.position.z = -0.28;
        g.add(body, tail);
        scene.add(g);
        koiFish.push({ g, tail, ang: i * 1.25, rx: 3.0 + (i % 3) * 1.8, rz: 2.8 + ((i + 1) % 3) * 1.7, speed: 0.35 + i * 0.07, depth: -0.68 - (i % 2) * 0.2 });
    }

    // 6. Animated 3D Dancing Campfire & Beach Bonfire Flames + Rising Cozy Smoke Puffs!
    const flames = [];
    function createFlameCluster(origin, scale = 1.0) {
        const g = new THREE.Group();
        g.position.copy(origin);
        const outerMat = new THREE.MeshBasicMaterial({ color: '#ff6b1a', transparent: true, opacity: 0.92 });
        const innerMat = new THREE.MeshBasicMaterial({ color: '#ffd94a', transparent: true, opacity: 0.95 });
        const tongues = [];
        for (let i = 0; i < 5; i++) {
            const isInner = i >= 3;
            const cone = new THREE.Mesh(
                new THREE.ConeGeometry((isInner ? 0.22 : 0.34) * scale, (isInner ? 0.85 : 1.25) * scale, 5),
                isInner ? innerMat : outerMat
            );
            const a = (i / 3) * Math.PI * 2;
            const rad = isInner ? 0.08 * scale : 0.22 * scale;
            cone.position.set(Math.cos(a) * rad, (isInner ? 0.42 : 0.55) * scale, Math.sin(a) * rad);
            g.add(cone);
            tongues.push({ mesh: cone, phase: i * 1.7, baseY: cone.position.y, scale });
        }
        scene.add(g);
        flames.push({ g, tongues });
        return g;
    }

    let campFireOrigin  = new THREE.Vector3(-11.5, 0.35, 18.5);
    let beachFireOrigin = new THREE.Vector3( 15.0, 0.15, 24.5);
    let chimneyOrigin   = new THREE.Vector3(-21.2, 6.20,  5.0);
    const campFlameGroup  = createFlameCluster(campFireOrigin, 1.35);
    const beachFlameGroup = createFlameCluster(beachFireOrigin, 0.72);

    // Rising Low-Poly Cozy Smoke Puffs (from Campfire, Beach Bonfire & Wardrobe Chimney!)
    const smokeGeo = new THREE.IcosahedronGeometry(0.28, 0);
    const smokePuffs = [];
    for (let i = 0; i < 15; i++) {
        const mat = new THREE.MeshBasicMaterial({ color: '#ece6df', transparent: true, opacity: 0.45, depthWrite: false });
        const mesh = new THREE.Mesh(smokeGeo, mat);
        scene.add(mesh);
        const src = i < 6 ? 'camp' : (i < 10 ? 'beach' : 'chimney');
        smokePuffs.push({ mesh, mat, src, life: Math.random(), speed: 0.22 + Math.random() * 0.14, driftX: (Math.random() - 0.5) * 0.6, driftZ: (Math.random() - 0.5) * 0.6 });
    }

    // 7. Living Wildlife: Soaring Coastal Seagulls & Daytime Butterflies!
    const seagulls = [];
    const gullWingGeo = new THREE.BoxGeometry(0.65, 0.04, 0.22);
    const gullBodyGeo = new THREE.BoxGeometry(0.22, 0.14, 0.58);
    const gullMat = new THREE.MeshBasicMaterial({ color: '#fffdf8' });
    for (let i = 0; i < 5; i++) {
        const g = new THREE.Group();
        const body = new THREE.Mesh(gullBodyGeo, gullMat);
        const wL = new THREE.Mesh(gullWingGeo, gullMat); wL.position.x = -0.35;
        const wR = new THREE.Mesh(gullWingGeo, gullMat); wR.position.x =  0.35;
        g.add(body, wL, wR);
        scene.add(g);
        seagulls.push({ g, wL, wR, ang: i * 1.3, rad: 22 + i * 7, y: 15 + (i % 3) * 4.5, speed: 0.26 + (i % 2) * 0.08, flapPhase: i * 1.9 });
    }

    const butterflies = [];
    const bfWingGeo = new THREE.BoxGeometry(0.14, 0.02, 0.12);
    const bfColors = ['#ff8fa3', '#ffd166', '#9bf6ff', '#caffbf', '#bdb2ff'];
    const bfHomes = [[10, -22], [18, -3], [-14, -14], [0, -6], [-18, 6], [6, -15], [22, 16], [-10, 14]];
    for (let i = 0; i < bfHomes.length; i++) {
        const g = new THREE.Group();
        const m = new THREE.MeshBasicMaterial({ color: bfColors[i % bfColors.length] });
        const wL = new THREE.Mesh(bfWingGeo, m); wL.position.x = -0.07;
        const wR = new THREE.Mesh(bfWingGeo, m); wR.position.x =  0.07;
        g.add(wL, wR);
        scene.add(g);
        butterflies.push({ g, wL, wR, hx: bfHomes[i][0], hz: bfHomes[i][1], phase: i * 1.4, sp: 0.9 + (i % 3) * 0.3 });
    }

    // Water Wading Ripple Ring
    const wadeRipple = new THREE.Mesh(
        new THREE.RingGeometry(0.45, 0.72, 20),
        new THREE.MeshBasicMaterial({ color: '#e8fffb', transparent: true, opacity: 0.65, side: THREE.DoubleSide, depthWrite: false })
    );
    wadeRipple.rotation.x = -Math.PI / 2;
    wadeRipple.visible = false;
    scene.add(wadeRipple);

    // Cheap Additive Lantern Glow Sprites + Embers + Area-Wise Fireflies
    const glowTex = createGlowTexture('rgba(255,244,195,0.95)', 'rgba(255,195,95,0.35)');
    const cyanGlowTex = createGlowTexture('rgba(190,255,248,0.95)', 'rgba(90,230,215,0.35)');
    const lanternSprites = [];
    function addLanternGlow(pos) {
        const mat = new THREE.SpriteMaterial({ map: glowTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.55 });
        const sp = new THREE.Sprite(mat);
        sp.position.copy(pos); sp.scale.set(2.1, 2.1, 1);
        scene.add(sp);
        lanternSprites.push(sp);
    }

    // Soft magical cyan halo around the Center Statue's staff crystal at dusk & night!
    const statueCrystalHalo = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: cyanGlowTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.25 })
    );
    statueCrystalHalo.position.set(1.28, 6.95, 0.35);
    statueCrystalHalo.scale.set(3.2, 3.2, 1);
    scene.add(statueCrystalHalo);

    const emberCount = 26;
    const emberGeo = new THREE.BufferGeometry();
    const emberPos = new Float32Array(emberCount * 3);
    const emberVel = [];
    for (let i = 0; i < emberCount; i++) {
        emberVel.push(0.5 + Math.random() * 0.65);
        emberPos[i * 3 + 1] = 0.4 + Math.random() * 2.4;
    }
    emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPos, 3));
    const emberPoints = new THREE.Points(emberGeo, new THREE.PointsMaterial({ color: '#ff9d3b', size: 0.16, transparent: true, opacity: 0.9 }));
    scene.add(emberPoints);

    const fireflyZones = [
        { cx: -11, cz:  18, r: 10, count: 18 },
        { cx:  10, cz: -22, r: 12, count: 28 },
        { cx:  24, cz:  -2, r: 11, count: 16 },
        { cx:  21, cz:  20, r: 11, count: 14 },
        { cx: -19, cz:   6, r:  8, count: 14 },
        { cx: -14, cz: -14, r:  8, count: 12 },
        { cx: -27, cz:  -7, r:  7, count: 12 }
    ];
    const flySeeds = [];
    for (const z of fireflyZones) {
        for (let i = 0; i < z.count; i++) {
            const ang = Math.random() * Math.PI * 2;
            const rad = Math.random() * z.r;
            flySeeds.push({
                bx: z.cx + Math.cos(ang) * rad, by: 0.9 + Math.random() * 3.4, bz: z.cz + Math.sin(ang) * rad,
                p1: Math.random() * 6.28, p2: Math.random() * 6.28, sp: 0.65 + Math.random() * 0.85
            });
        }
    }
    const flyGeo = new THREE.BufferGeometry();
    const flyPos = new Float32Array(flySeeds.length * 3);
    flyGeo.setAttribute('position', new THREE.BufferAttribute(flyPos, 3));
    const flyMat = new THREE.PointsMaterial({ color: '#e8ff9c', size: 0.24, transparent: true, opacity: 0.85, depthWrite: false });
    const flyPoints = new THREE.Points(flyGeo, flyMat);
    scene.add(flyPoints);

    // Daytime Floating Sunlit Petals / Breeze Pollen (gives Morning & Day its own cozy magic!)
    const petalCount = 70;
    const petalGeo = new THREE.BufferGeometry();
    const petalPos = new Float32Array(petalCount * 3);
    const petalSeeds = [];
    for (let i = 0; i < petalCount; i++) {
        const ang = Math.random() * Math.PI * 2;
        const rad = 4 + Math.random() * 34;
        const px = Math.cos(ang) * rad, py = 0.8 + Math.random() * 7.5, pz = Math.sin(ang) * rad;
        petalPos[i * 3] = px; petalPos[i * 3 + 1] = py; petalPos[i * 3 + 2] = pz;
        petalSeeds.push({ x: px, y: py, z: pz, sp: 0.4 + Math.random() * 0.5, ph: Math.random() * 6.28 });
    }
    petalGeo.setAttribute('position', new THREE.BufferAttribute(petalPos, 3));
    const petalMat = new THREE.PointsMaterial({ color: '#fff4d6', size: 0.17, transparent: true, opacity: 0.72, depthWrite: false });
    const petalPoints = new THREE.Points(petalGeo, petalMat);
    scene.add(petalPoints);

    // 420 Instanced Swaying 3D Grass Tufts (1 single draw call -> zero FPS drop, lush meadow!)
    const tuftGeo = new THREE.ConeGeometry(0.11, 0.42, 4);
    tuftGeo.translate(0, 0.21, 0);
    const tuftMat = new THREE.MeshStandardMaterial({ color: '#78bd53', roughness: 0.92, flatShading: true });
    applyWindSway(tuftMat);
    const tuftMesh = new THREE.InstancedMesh(tuftGeo, tuftMat, 420);
    tuftMesh.receiveShadow = false;
    tuftMesh.visible = false; // populated once walkable ground loads!
    scene.add(tuftMesh);

    // 180 Colorful Instanced Wildflower Blooms (1 single draw call, vibrant daytime meadow pops!)
    const bloomGeo = new THREE.IcosahedronGeometry(0.14, 0);
    bloomGeo.scale(1.2, 0.55, 1.2);
    const bloomMat = new THREE.MeshLambertMaterial({ color: '#ffffff', flatShading: true });
    applyWindSway(bloomMat);
    const bloomMesh = new THREE.InstancedMesh(bloomGeo, bloomMat, 180);
    bloomMesh.visible = false;
    scene.add(bloomMesh);

    // 8. PEAK-Inspired Cozy Explorer Character Rig (reusable & live-customizable!)
    let avatar = createCharacterRig((user && user.avatar) || {});
    scene.add(avatar.group);

    function setAvatar(nextCfg) {
        avatar.applyConfig(nextCfg || {});
    }

    // 8b. Remote Multiplayer Players (20-Player Room Sync + Role Nametag Badges!)
    const remotePlayers = new Map(); // userId -> { rig, tag, targetPos, targetYaw, state, walkPhase, avatarKey }

    function createNametagSprite(displayName, role) {
        const c = document.createElement('canvas');
        c.width = 256; c.height = 64;
        const ctx = c.getContext('2d');
        const prefix = role === 'admin' ? '👑 ' : (role === 'host' ? '⭐ ' : '');
        const label = prefix + (displayName || 'Islander');
        ctx.font = 'bold 26px "Segoe UI", system-ui, sans-serif';
        const tw = Math.min(236, ctx.measureText(label).width + 26);
        const bx = (256 - tw) * 0.5;
        ctx.fillStyle = role === 'admin' ? 'rgba(62, 42, 18, 0.84)' : 'rgba(34, 26, 20, 0.76)';
        ctx.beginPath();
        ctx.roundRect(bx, 12, tw, 40, 20);
        ctx.fill();
        ctx.strokeStyle = role === 'admin' ? '#ffd166' : (role === 'host' ? '#7dd3fc' : 'rgba(255,248,238,0.45)');
        ctx.lineWidth = 2.5;
        ctx.stroke();
        ctx.fillStyle = '#fff8ee';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, 128, 33, 224);

        const tex = new THREE.CanvasTexture(c);
        tex.colorSpace = THREE.SRGBColorSpace;
        const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
        const sp = new THREE.Sprite(mat);
        sp.scale.set(1.55, 0.39, 1);
        sp.position.set(0, 1.88, 0);
        return sp;
    }

    // Roblox-style crisp rounded 3D speech bubble floating cleanly above a player's head!
    function createChatBubbleSprite(text) {
        const c = document.createElement('canvas');
        c.width = 512; c.height = 160;
        const ctx = c.getContext('2d');
        ctx.font = '700 28px "Segoe UI", system-ui, sans-serif';

        // Word wrap into at most 2 crisp lines
        const words = (text || '').trim().split(/\s+/);
        const lines = [];
        let cur = '';
        for (const w of words) {
            const test = cur ? (cur + ' ' + w) : w;
            if (ctx.measureText(test).width > 430 && cur) {
                lines.push(cur);
                cur = w;
                if (lines.length >= 2) break;
            } else {
                cur = test;
            }
        }
        if (cur && lines.length < 2) lines.push(cur);
        if (lines.length === 0) lines.push('...');

        const maxW = Math.min(464, Math.max(120, Math.max(...lines.map((l) => ctx.measureText(l).width)) + 48));
        const boxH = lines.length === 1 ? 66 : 102;
        const bx = (512 - maxW) * 0.5;
        const by = 132 - boxH;

        ctx.fillStyle = 'rgba(255, 252, 247, 0.96)';
        ctx.beginPath();
        ctx.roundRect(bx, by, maxW, boxH, 24);
        ctx.fill();
        ctx.strokeStyle = 'rgba(47, 36, 28, 0.24)';
        ctx.lineWidth = 4;
        ctx.stroke();

        // Cute speech-bubble pointer tail
        ctx.beginPath();
        ctx.moveTo(242, by + boxH - 2);
        ctx.lineTo(256, by + boxH + 18);
        ctx.lineTo(270, by + boxH - 2);
        ctx.closePath();
        ctx.fillStyle = 'rgba(255, 252, 247, 0.96)';
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#231e1a';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        if (lines.length === 1) {
            ctx.fillText(lines[0], 256, by + boxH * 0.5 + 1, maxW - 32);
        } else {
            ctx.fillText(lines[0], 256, by + 34, maxW - 32);
            ctx.fillText(lines[1], 256, by + 70, maxW - 32);
        }

        const tex = new THREE.CanvasTexture(c);
        tex.colorSpace = THREE.SRGBColorSpace;
        const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
        const sp = new THREE.Sprite(mat);
        sp.scale.set(2.45, 0.77, 1);
        sp.position.set(0, 2.38, 0);
        return sp;
    }

    let localChatSprite = null;
    let localChatTimer = null;
    function showLocalChatBubble(text) {
        if (localChatSprite) {
            avatar.group.remove(localChatSprite);
            localChatSprite.material.map?.dispose();
            localChatSprite.material.dispose();
            localChatSprite = null;
        }
        clearTimeout(localChatTimer);
        if (!text) return;
        localChatSprite = createChatBubbleSprite(text);
        avatar.group.add(localChatSprite);
        localChatTimer = setTimeout(() => showLocalChatBubble(''), 7000);
    }

    const _interpPos = new THREE.Vector3();
    let serverClockOffset = null;   // estimated (serverMs - performance.now())
    let adaptiveInterpDelay = 62;   // ms: auto-tunes 52..95ms based on real jitter!
    let lastSnapArrivalMs = 0;
    let avgJitterMs = 4;

    function syncServerClock(serverTimeMs) {
        if (typeof serverTimeMs !== 'number' || !isFinite(serverTimeMs)) return;
        const now = performance.now();
        const sampleOffset = serverTimeMs - now;
        if (serverClockOffset === null) {
            serverClockOffset = sampleOffset;
        } else {
            const diff = sampleOffset - serverClockOffset;
            // Snap if clock jumped > 350ms (tab sleep), else gentle EMA so jitter never warps timeline
            if (Math.abs(diff) > 350) serverClockOffset = sampleOffset;
            else serverClockOffset += diff * 0.08;
        }
        if (lastSnapArrivalMs > 0) {
            const gap = now - lastSnapArrivalMs;
            if (gap > 10 && gap < 250) {
                const deviation = Math.abs(gap - 32);
                avgJitterMs += (deviation - avgJitterMs) * 0.12;
                const targetDelay = Math.max(52, Math.min(95, 44 + avgJitterMs * 1.4));
                adaptiveInterpDelay += (targetDelay - adaptiveInterpDelay) * 0.08;
            }
        }
        lastSnapArrivalMs = now;
    }

    function applyRemoteSnapshot(playersList, serverTimeMs) {
        const nowMs = performance.now();
        if (typeof serverTimeMs === 'number') syncServerClock(serverTimeMs);
        const fallbackT = (serverClockOffset !== null) ? (nowMs + serverClockOffset) : nowMs;
        const seen = new Set();
        for (let i = 0; i < playersList.length; i++) {
            const p = playersList[i];
            seen.add(p.id);
            const avKey = JSON.stringify(p.avatar || {}) + '|' + (p.role || 'player');
            const sampleT = (typeof p.ts === 'number' && p.ts > 0) ? p.ts : fallbackT;
            const snapEntry = {
                t: sampleT,
                x: p.x || 0,
                y: p.y || 0.2,
                z: p.z || 8.5,
                vx: p.vx || 0,
                vz: p.vz || 0,
                velY: p.velY || 0,
                yaw: p.yaw || 0,
                lookYaw: p.lookYaw || 0,
                lookPitch: p.lookPitch || 0,
                state: p
            };
            let rp = remotePlayers.get(p.id);
            if (!rp) {
                const rig = createCharacterRig(p.avatar || {});
                rig.group.position.set(snapEntry.x, snapEntry.y, snapEntry.z);
                rig.group.rotation.y = snapEntry.yaw;
                const tag = createNametagSprite(p.displayName || p.username, p.role || 'player');
                rig.group.add(tag);
                scene.add(rig.group);
                rp = {
                    rig,
                    tag,
                    role: p.role || 'player',
                    displayName: p.displayName || p.username,
                    avatarKey: avKey,
                    snapshots: [snapEntry],
                    avgGapMs: 36,
                    walkPhase: 0,
                    chatSprite: null,
                    lastChatText: '',
                    lastChatSeq: 0,
                    state: p
                };
                remotePlayers.set(p.id, rp);
            } else {
                const buf = rp.snapshots;
                const last = buf[buf.length - 1];
                // Deduplicate identical server timestamps & measure per-player packet cadence
                if (!last || sampleT > last.t + 4) {
                    if (last) {
                        const gap = sampleT - last.t;
                        if (gap > 12 && gap < 260) {
                            rp.avgGapMs = (rp.avgGapMs || 36) * 0.82 + gap * 0.18;
                        }
                    }
                    buf.push(snapEntry);
                    if (buf.length > 18) buf.shift();
                } else if (sampleT === last.t) {
                    buf[buf.length - 1] = snapEntry;
                }
                rp.state = p;
                if (rp.avatarKey !== avKey) {
                    rp.avatarKey = avKey;
                    rp.rig.applyConfig(p.avatar || {});
                    if (rp.role !== (p.role || 'player')) {
                        rp.role = p.role || 'player';
                        rp.rig.group.remove(rp.tag);
                        rp.tag.material.map.dispose();
                        rp.tag.material.dispose();
                        rp.tag = createNametagSprite(rp.displayName, rp.role);
                        rp.rig.group.add(rp.tag);
                    }
                }
                // Roblox-style 3D head speech bubble sync for remote players!
                const chatTxt = p.ch || '';
                const chatSeq = p.chs || 0;
                if (chatTxt !== rp.lastChatText || chatSeq !== rp.lastChatSeq) {
                    const isNewMsg = Boolean(chatTxt) && (chatSeq !== rp.lastChatSeq);
                    rp.lastChatText = chatTxt;
                    rp.lastChatSeq = chatSeq;
                    if (rp.chatSprite) {
                        rp.rig.group.remove(rp.chatSprite);
                        rp.chatSprite.material.map?.dispose();
                        rp.chatSprite.material.dispose();
                        rp.chatSprite = null;
                    }
                    if (chatTxt) {
                        rp.chatSprite = createChatBubbleSprite(chatTxt);
                        rp.rig.group.add(rp.chatSprite);
                        if (isNewMsg && callbacks.onChatMessage) {
                            callbacks.onChatMessage(rp.displayName, chatTxt);
                        }
                    }
                }
            }
        }
        for (const [uid, rp] of remotePlayers.entries()) {
            if (!seen.has(uid)) {
                scene.remove(rp.rig.group);
                if (rp.tag && rp.tag.material) {
                    rp.tag.material.map?.dispose();
                    rp.tag.material.dispose();
                }
                if (rp.chatSprite && rp.chatSprite.material) {
                    rp.chatSprite.material.map?.dispose();
                    rp.chatSprite.material.dispose();
                }
                remotePlayers.delete(uid);
            }
        }
    }

    function clearRemotePlayers() {
        applyRemoteSnapshot([]);
    }

    let mpEventSource = null;
    let mpSyncTimer = 0;
    let mpInFlightCount = 0;
    let mpSeq = 0;
    let smoothVx = 0, smoothVz = 0;
    let lastSentVx = 0, lastSentVz = 0, lastSentMv = false, lastSentGd = true, lastSentSt = false;
    let lastSentYaw = 0, lastSentLookYaw = 0, lastSentLookPitch = 0;

    function startMultiplayerStream() {
        if (mpEventSource) { mpEventSource.close(); mpEventSource = null; }
        mpEventSource = new EventSource('/api/world/stream');
        mpEventSource.addEventListener('snapshot', (ev) => {
            try {
                const snap = JSON.parse(ev.data);
                if (snap && snap.ok) {
                    if (Array.isArray(snap.players)) applyRemoteSnapshot(snap.players, snap.t);
                    if (snap.room) {
                        if (snap.room.timeMode) applyServerTimeMode(snap.room.timeMode);
                        if (callbacks.onRoomUpdate) callbacks.onRoomUpdate(snap.room);
                    }
                }
            } catch (_) {}
        });
    }

    async function joinRoom(mode = 'public', code = '') {
        try {
            const r = await fetch('/api/world/join', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ mode, code })
            });
            const data = await r.json();
            if (r.ok && data.ok && data.room) {
                clearRemotePlayers();
                if (data.room.timeMode) applyServerTimeMode(data.room.timeMode);
                startMultiplayerStream();
                if (callbacks.onRoomUpdate) callbacks.onRoomUpdate(data.room);
                return data;
            }
            return data;
        } catch (_) {
            return { ok: false, error: 'Network error joining server.' };
        }
    }

    // Automatically join the normal 20-player public server on launch!
    joinRoom('public');

    // 8c. 3D Tabletop Games Renderer (Blender GLB boards live on tables for players & spectators!)
    const tableGames3D = createTableGames3D(scene, camera, renderer.domElement, {
        onMoveAction(payload) {
            if (callbacks.onTableGameMove3D) callbacks.onTableGameMove3D(payload);
        },
        onAimChange(label) {
            if (callbacks.onReticleAimChange) callbacks.onReticleAimChange(label);
        }
    });

    // 9. Load Batched Blender GLB + Live Wardrobe Reflector Mirror + OBB Colliders!
    const walkableMeshes = [];
    const colliders = [];
    const interactables = [];
    let wardrobeMirror = null;
    const wardrobeMirrorPos = new THREE.Vector3(-21.18, 1.48, 6.5);
    let statueMarbleMat = null;
    let statueCrystalMat = null;
    let skribbleMainPos = null;
    let skribbleCanvases = null;
    const skribbleSeatItems = [];
    let spawnPos = new THREE.Vector3(0, 0.2, 8.5);
    let spawnYaw = 0;

    const FOLIAGE_MATS = new Set(['Mat_Pine_Leaf', 'Mat_Oak_Leaf', 'Mat_Autumn_Leaf', 'Mat_Bush_Deep', 'Mat_Bush_Bright']);

    const loader = new GLTFLoader();
    loader.load(
        '/models/middle_island.glb?v=' + Date.now(),
        (gltf) => {
            const root = gltf.scene;
            root.updateMatrixWorld(true);

            root.traverse((obj) => {
                const name = obj.name || '';
                if (obj.isMesh) {
                    if (name.startsWith('COL_')) {
                        obj.visible = false;
                        // Compute TRUE Oriented Bounding Box (OBB) so angled fences/railings/tents block solidly!
                        obj.geometry.computeBoundingBox();
                        const lb = obj.geometry.boundingBox;
                        const localSize = new THREE.Vector3();
                        const localCenter = new THREE.Vector3();
                        lb.getSize(localSize);
                        lb.getCenter(localCenter);
                        const worldScale = new THREE.Vector3();
                        const worldQuat = new THREE.Quaternion();
                        const worldPos = new THREE.Vector3();
                        obj.matrixWorld.decompose(worldPos, worldQuat, worldScale);
                        localCenter.applyMatrix4(obj.matrixWorld);
                        const euler = new THREE.Euler().setFromQuaternion(worldQuat, 'YXZ');
                        colliders.push({
                            x: localCenter.x,
                            z: localCenter.z,
                            hx: Math.abs(localSize.x * worldScale.x) * 0.5,
                            hz: Math.abs(localSize.z * worldScale.z) * 0.5,
                            cosY: Math.cos(euler.y),
                            sinY: Math.sin(euler.y)
                        });
                        return;
                    }

                    const isGround = name.startsWith('GROUND_');
                    obj.receiveShadow = true;
                    obj.castShadow = !isGround;

                    // Attach zero-CPU GPU wind sway to trees, palm fronds, reeds & bushes!
                    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
                    for (const m of mats) {
                        if (!m) continue;
                        if (FOLIAGE_MATS.has(m.name)) {
                            applyWindSway(m);
                        } else if (m.name === 'Mat_Grass_Main') {
                            applyPainterlyGrass(m);
                        } else if (m.name === 'Mat_Statue_Marble') {
                            m.emissive = new THREE.Color('#7be8dc');
                            m.emissiveIntensity = 0.0;
                            statueMarbleMat = m;
                        } else if (m.name === 'Mat_Crystal_Glow') {
                            m.emissive = new THREE.Color('#8ef5e4');
                            m.emissiveIntensity = 1.0;
                            statueCrystalMat = m;
                        }
                    }

                    if (isGround) walkableMeshes.push(obj);

                    if (name === 'BOARD_skribble_main' || name === 'BOARD_skribble_leader') {
                        const isMain = (name === 'BOARD_skribble_main');
                        const c = document.createElement('canvas');
                        c.width = 1024;
                        c.height = isMain ? 576 : 1024;
                        const ctx = c.getContext('2d');
                        ctx.fillStyle = '#fffdf9';
                        ctx.fillRect(0, 0, c.width, c.height);
                        const tex = new THREE.CanvasTexture(c);
                        tex.flipY = false;
                        tex.colorSpace = THREE.SRGBColorSpace;
                        tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
                        tex.minFilter = THREE.LinearMipmapLinearFilter;
                        obj.material = new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide });
                        obj.castShadow = false;
                        obj.receiveShadow = false;
                        if (!skribbleCanvases) skribbleCanvases = {};
                        if (isMain) {
                            skribbleCanvases.mainCanvas = c;
                            skribbleCanvases.mainTex = tex;
                            skribbleMainPos = new THREE.Vector3();
                            obj.getWorldPosition(skribbleMainPos);
                        } else {
                            skribbleCanvases.leaderCanvas = c;
                            skribbleCanvases.leaderTex = tex;
                        }
                    }
                } else {
                    const wp = new THREE.Vector3();
                    const wq = new THREE.Quaternion();
                    obj.getWorldPosition(wp);
                    obj.getWorldQuaternion(wq);
                    const euler = new THREE.Euler().setFromQuaternion(wq, 'YXZ');

                    if (name === 'SPAWN_default') {
                        spawnPos.copy(wp); spawnYaw = euler.y;
                    } else if (name === 'POND_water_center') {
                        pondCenter.copy(wp);
                        pondWaterMesh.position.copy(pondCenter);
                    } else if (name === 'FIRE_camp') {
                        campFireLight.position.copy(wp);
                        campFireOrigin.set(wp.x, wp.y - 0.80, wp.z);
                        campFlameGroup.position.copy(campFireOrigin);
                    } else if (name === 'FIRE_beach') {
                        beachFireOrigin.set(wp.x, wp.y - 0.68, wp.z);
                        beachFlameGroup.position.copy(beachFireOrigin);
                        addLanternGlow(wp);
                    } else if (name === 'CHIMNEY_wardrobe') {
                        chimneyOrigin.copy(wp);
                    } else if (name.startsWith('LANTERN_')) {
                        addLanternGlow(wp);
                    } else if (name.startsWith('SEAT_')) {
                        let pretty = 'Sit & Relax';
                        let seatYaw = euler.y;
                        let forwardEdge = 0.14;
                        let seatYOff = -0.04;
                        let seatKind = 'bench';
                        if (name.includes('campfire')) { pretty = 'Sit by Grand Campfire'; seatYaw = euler.y - Math.PI * 0.5; forwardEdge = 0.12; seatYOff = -0.10; seatKind = 'bench'; }
                        else if (name.includes('plaza')) { pretty = 'Sit by Island Statue'; seatYaw = euler.y - Math.PI * 0.5; forwardEdge = 0.15; seatYOff = -0.05; seatKind = 'bench'; }
                        else if (name.includes('overlook')) { pretty = 'Sit at Ocean Overlook'; seatYaw = euler.y - Math.PI * 0.5; forwardEdge = 0.15; seatYOff = -0.05; seatKind = 'bench'; }
                        else if (name.includes('table2p')) { pretty = 'Sit at 2-Player Table (Pick a Game)'; forwardEdge = 0.08; seatYOff = -0.05; seatKind = 'table'; }
                        else if (name.includes('table4p')) { pretty = 'Sit at 4-Player Table (Pick a Game)'; forwardEdge = 0.08; seatYOff = -0.05; seatKind = 'table'; }
                        else if (name.includes('table6p')) { pretty = 'Sit at Round 6-Player Table (Pick a Game)'; seatYaw = euler.y - Math.PI * 0.5; forwardEdge = 0.08; seatYOff = -0.05; seatKind = 'table'; }
                        else if (name.includes('beachfire')) { pretty = 'Sit by Beach Bonfire'; seatYaw = euler.y - Math.PI * 0.5; forwardEdge = 0.12; seatYOff = -0.09; seatKind = 'bench'; }
                        else if (name.includes('beach')) { pretty = 'Lounge on Beach Chair'; forwardEdge = 0.0; seatYOff = -0.04; seatKind = 'lounge'; }
                        else if (name.includes('picnic')) { pretty = 'Sit on Picnic Blanket'; forwardEdge = 0.0; seatYOff = -0.02; seatKind = 'ground'; }
                        else if (name.includes('lookout')) { pretty = 'Sit at Stargazing Lookout'; seatYaw = euler.y + Math.PI * 0.5; forwardEdge = 0.15; seatYOff = -0.05; seatKind = 'bench'; }
                        else if (name.includes('skribble')) { pretty = 'Sit at Skribble Amphitheater'; seatYaw = euler.y + Math.PI * 0.5; forwardEdge = 0.14; seatYOff = -0.05; seatKind = 'skribble'; }
                        else if (name.includes('art')) { pretty = 'Sit at Art Courtyard'; seatYaw = euler.y + Math.PI * 0.5; forwardEdge = 0.15; seatYOff = -0.05; seatKind = 'bench'; }
                        // Shift seat anchor slightly forward & down so hips sit solidly flush while knees clear the front edge!
                        const seatPos = wp.clone();
                        seatPos.x += -Math.sin(seatYaw) * forwardEdge;
                        seatPos.y += seatYOff;
                        seatPos.z += -Math.cos(seatYaw) * forwardEdge;
                        const seatObj = { id: name, type: 'seat', seatKind, label: pretty, pos: seatPos, rotY: seatYaw };
                        interactables.push(seatObj);
                        if (seatKind === 'table') tableGames3D.registerSeat(name, seatPos, seatYaw);
                        if (seatKind === 'skribble') skribbleSeatItems.push(seatObj);
                    } else if (name === 'MIRROR_wardrobe') {
                        wardrobeMirrorPos.copy(wp);
                        const mirrorGeo = new THREE.PlaneGeometry(1.52, 2.22);
                        wardrobeMirror = new Reflector(mirrorGeo, {
                            clipBias: 0.003,
                            textureWidth: 192,
                            textureHeight: 192,
                            color: 0xf4fbff
                        });
                        // Sit cleanly in front of the glass backing & face +X (East into Wardrobe Cottage)
                        wardrobeMirror.position.set(wp.x + 0.06, wp.y, wp.z);
                        wardrobeMirror.rotation.y = Math.PI * 0.5;
                        // Force local avatar visible during mirror reflection pass so you see yourself in BOTH 1st & 3rd person!
                        const baseMirrorRender = wardrobeMirror.onBeforeRender;
                        wardrobeMirror.onBeforeRender = function(r, s, c, g, m, grp) {
                            const prevVis = avatar.bodyVis.visible;
                            avatar.bodyVis.visible = true;
                            // Hide screen-space Point particles during low-res mirror pass (prevents giant square blocks!)
                            flyPoints.visible = false;
                            petalPoints.visible = false;
                            emberPoints.visible = false;
                            baseMirrorRender.call(this, r, s, c, g, m, grp);
                            flyPoints.visible = true;
                            petalPoints.visible = true;
                            emberPoints.visible = true;
                            avatar.bodyVis.visible = prevVis;
                        };
                        scene.add(wardrobeMirror);
                    } else if (name === 'INTERACT_wardrobe') {
                        interactables.push({ id: name, type: 'wardrobe', label: 'Open Customization Wardrobe', pos: wp, rotY: euler.y });
                    } else if (name === 'INTERACT_sculpture') {
                        interactables.push({ id: name, type: 'sculpture', label: 'Color 3D Figure (Coming Soon)', pos: wp, rotY: euler.y });
                    } else if (name.startsWith('DOCK_') && name.endsWith('_future')) {
                        interactables.push({ id: name, type: 'dock', label: 'Side Island Dock (Phase 2)', pos: wp, rotY: euler.y });
                    }
                }
            });

            scene.add(root);
            // Scatter 420 lush swaying 3D grass tufts on open grassy meadow areas (1 draw call!)
            const dummy = new THREE.Object3D();
            let placed = 0;
            for (let tries = 0; tries < 2400 && placed < 420; tries++) {
                const ang = Math.random() * Math.PI * 2;
                const rad = 10.2 + Math.random() * 27.5;
                const gx = Math.cos(ang) * rad;
                const gz = Math.sin(ang) * rad;
                // Skip stone paths, Paradise Deck, Beach Cove, Pond, Camp clearing & Wardrobe
                if (Math.abs(gx) < 2.8 || Math.abs(gz) < 2.8) continue;
                if (gx > 12.5 && gz > -13.0 && gz < 9.5) continue; // Paradise Deck
                if (gx > 9.0 && gz > 9.0) continue; // Beach Cove
                if (Math.hypot(gx - pondCenter.x, gz - pondCenter.z) < POND_RADIUS + 1.8) continue;
                if (Math.hypot(gx + 11.5, gz - 18.5) < 7.2) continue; // Camp clearing
                if (Math.hypot(gx + 14.5, gz + 14.5) < 7.8) continue; // Art pad
                if (Math.hypot(gx + 14.5, gz + 25.5) < 5.8) continue; // Sculpture stage
                const gy = sampleGroundY(gx, gz);
                if (gy === null || gy < -0.1) continue;
                dummy.position.set(gx, gy - 0.02, gz);
                dummy.rotation.set((Math.random() - 0.5) * 0.2, Math.random() * 6.28, (Math.random() - 0.5) * 0.2);
                const sc = 0.75 + Math.random() * 0.85;
                dummy.scale.set(sc, sc * (0.85 + Math.random() * 0.5), sc);
                dummy.updateMatrix();
                tuftMesh.setMatrixAt(placed++, dummy.matrix);
            }
            tuftMesh.count = placed;
            tuftMesh.instanceMatrix.needsUpdate = true;
            tuftMesh.visible = true;

            // Scatter 180 colorful wildflowers (coral, buttercup yellow, lavender, daisy white) in 1 draw call!
            const flowerPalette = [new THREE.Color('#ff7b7b'), new THREE.Color('#ffd95c'), new THREE.Color('#c79eff'), new THREE.Color('#fff9eb')];
            let fPlaced = 0;
            for (let tries = 0; tries < 1400 && fPlaced < 180; tries++) {
                const ang = Math.random() * Math.PI * 2;
                const rad = 10.4 + Math.random() * 26.5;
                const gx = Math.cos(ang) * rad;
                const gz = Math.sin(ang) * rad;
                if (Math.abs(gx) < 2.8 || Math.abs(gz) < 2.8) continue;
                if (gx > 12.5 && gz > -13.0 && gz < 9.5) continue;
                if (gx > 9.0 && gz > 9.0) continue;
                if (Math.hypot(gx - pondCenter.x, gz - pondCenter.z) < POND_RADIUS + 1.8) continue;
                if (Math.hypot(gx + 11.5, gz - 18.5) < 7.2) continue;
                if (Math.hypot(gx + 14.5, gz + 14.5) < 7.8) continue;
                if (Math.hypot(gx + 14.5, gz + 25.5) < 5.8) continue;
                const gy = sampleGroundY(gx, gz);
                if (gy === null || gy < -0.1) continue;
                dummy.position.set(gx, gy + 0.14, gz);
                dummy.rotation.set(0, Math.random() * 6.28, 0);
                const sc = 0.8 + Math.random() * 0.7;
                dummy.scale.set(sc, sc, sc);
                dummy.updateMatrix();
                bloomMesh.setMatrixAt(fPlaced, dummy.matrix);
                bloomMesh.setColorAt(fPlaced, flowerPalette[fPlaced % flowerPalette.length]);
                fPlaced++;
            }
            bloomMesh.count = fPlaced;
            bloomMesh.instanceMatrix.needsUpdate = true;
            if (bloomMesh.instanceColor) bloomMesh.instanceColor.needsUpdate = true;
            bloomMesh.visible = true;

            // Aim every Skribble amphitheater seat straight toward the BIG Middle Drawing Board!
            if (skribbleMainPos) {
                for (const s of skribbleSeatItems) {
                    s.rotY = Math.atan2(s.pos.x - skribbleMainPos.x, s.pos.z - skribbleMainPos.z);
                }
            }
            player.pos.copy(spawnPos);
            player.yaw = spawnYaw;
            camState.yaw = spawnYaw;
            tableGames3D.finalizeTables(root);
            if (callbacks.onSkribbleBoardsReady) callbacks.onSkribbleBoardsReady();
            if (callbacks.onLoaded) callbacks.onLoaded();
        },
        undefined,
        (err) => {
            console.error('[Tidehop] Failed to load middle_island.glb:', err);
            if (callbacks.onError) callbacks.onError(err);
        }
    );

    // 10. Real-Time Day/Night Toggle & FPS Counter
    const TIME_MODES = [
        { key: 'realtime', label: 'Real-Time', fixedHour: null },
        { key: 'morning',  label: 'Morning',   fixedHour: 10.0 },
        { key: 'golden',   label: 'Golden Hr', fixedHour: 17.6 },
        { key: 'night',    label: 'Night',     fixedHour: 22.5 }
    ];
    let timeModeIdx = 0;
    let lastTimeUiUpdate = -1;
    let fpsFrames = 0;
    let fpsLastMs = performance.now();
    let currentFps = 60;

    function getActiveHour() {
        const m = TIME_MODES[timeModeIdx];
        if (m.fixedHour !== null) return m.fixedHour;
        const now = new Date();
        return now.getHours() + now.getMinutes() / 60 + now.getSeconds() / 3600;
    }

    const isAdmin = Boolean(user && (user.role === 'admin' || (user.username && ['radiance', 'inferno', 'nigga'].includes(user.username.toLowerCase()))));

    function applyServerTimeMode(modeKey) {
        if (!modeKey) return;
        const idx = TIME_MODES.findIndex((m) => m.key === modeKey);
        if (idx >= 0 && idx !== timeModeIdx) {
            timeModeIdx = idx;
            lastTimeUiUpdate = -1;
            if (callbacks.onToast) {
                callbacks.onToast('Server Sky Time: ' + TIME_MODES[idx].label);
            }
        }
    }

    function cycleTimeMode() {
        if (!isAdmin) return TIME_MODES[timeModeIdx];
        timeModeIdx = (timeModeIdx + 1) % TIME_MODES.length;
        lastTimeUiUpdate = -1;
        const nextMode = TIME_MODES[timeModeIdx];
        fetch('/api/world/time', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ mode: nextMode.key })
        }).catch(() => {});
        return nextMode;
    }

    function toggleFlyMode() {
        if (!isAdmin) return false;
        player.flying = !player.flying;
        player.seatedAt = null;
        player.velY = 0;
        if (callbacks.onFlyChange) callbacks.onFlyChange(player.flying);
        if (callbacks.onToast) {
            callbacks.onToast(player.flying ? 'Fly Mode: ON (Space Up · Q/C Down · Shift Fast)' : 'Fly Mode: OFF');
        }
        return player.flying;
    }

    // 11. Player Physics, Smooth Step Raycast, Water Wading & Dual Camera
    const player = {
        pos: new THREE.Vector3(0, 0.2, 8.5),
        velY: 0,
        yaw: 0,
        onGround: true,
        inWater: false,
        flying: false,
        coyoteTimer: 0,
        walkPhase: 0,
        squash: 1.0,
        seatedAt: null,
        emote: ''
    };

    function playEmote(emoteId) {
        if (player.seatedAt) {
            player.seatedAt = null;
            notifySeatChange();
        }
        player.emote = (player.emote === emoteId) ? '' : (emoteId || '');
        if (player.emote) tidehopAudio.playEmote(player.emote);
        if (callbacks.onToast && player.emote) {
            const found = EMOTE_CATALOG.find((e) => e.id === player.emote);
            if (found) callbacks.onToast(found.emoji + ' ' + found.label);
        }
    }

    async function sendChat(text) {
        const clean = (text || '').trim().slice(0, 120);
        if (!clean) return;
        showLocalChatBubble(clean);
        if (callbacks.onChatMessage) callbacks.onChatMessage((user && user.displayName) || 'You', clean);
        try {
            await fetch('/api/world/chat', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ text: clean })
            });
        } catch (_) {}
    }

    const camState = {
        mode: 'third',
        yaw: 0,
        pitch: 0.28,
        distance: 7.5,
        dragging: false,
        lastX: 0,
        lastY: 0,
        wardrobePreview: false,
        prevModeBeforeWardrobe: 'third',
        currentPos: new THREE.Vector3(0, 4, 16),
        currentLook: new THREE.Vector3(0, 1.2, 8.5)
    };

    function setCameraMode(nextMode) {
        camState.mode = nextMode;
        avatar.bodyVis.visible = (camState.mode === 'third');
        if (camState.mode === 'first') camState.pitch = Math.max(-0.9, Math.min(0.9, camState.pitch));
        if (callbacks.onCameraModeChange) callbacks.onCameraModeChange(camState.mode);
    }

    function toggleCameraMode() { setCameraMode(camState.mode === 'third' ? 'first' : 'third'); }

    const keys = {};
    const virtualInput = { x: 0, y: 0, jump: false, flyDown: false };
    let nearestInteractable = null;

    function setVirtualInput(partial) {
        if (!partial) return;
        if (typeof partial.x === 'number') virtualInput.x = Math.max(-1, Math.min(1, partial.x));
        if (typeof partial.y === 'number') virtualInput.y = Math.max(-1, Math.min(1, partial.y));
        if (typeof partial.jump === 'boolean') {
            if (partial.jump && !virtualInput.jump && player.seatedAt) {
                player.seatedAt = null;
                player.velY = 5.5;
                notifySeatChange();
            }
            virtualInput.jump = partial.jump;
        }
        if (typeof partial.flyDown === 'boolean') virtualInput.flyDown = partial.flyDown;
    }

    function getSeatOccupant(seatItem) {
        if (!seatItem) return null;
        for (const [uid, rp] of remotePlayers.entries()) {
            const st = rp.state;
            if (!st || !st.st) continue;
            if (st.sid && st.sid === seatItem.id) return { id: uid, name: rp.displayName };
            const dist = Math.hypot((st.x || 0) - seatItem.pos.x, (st.z || 0) - seatItem.pos.z);
            if (dist < 0.55) return { id: uid, name: rp.displayName };
        }
        return null;
    }

    let lastNotifiedSeatId = '';
    function notifySeatChange() {
        const sid = player.seatedAt ? player.seatedAt.id : '';
        if (sid !== lastNotifiedSeatId) {
            lastNotifiedSeatId = sid;
            if (callbacks.onSeatChange) callbacks.onSeatChange(player.seatedAt || null);
        }
    }

    function handleInteract() {
        // If aiming at a 3D tabletop game piece/cell with the central dot, E performs that game action!
        if (tableGames3D.triggerCenterAimAction()) return;

        if (player.seatedAt) {
            const prevKind = player.seatedAt.seatKind || 'bench';
            player.seatedAt = null;
            player.pos.y += 0.2;
            tidehopAudio.playSit(prevKind, true);
            notifySeatChange();
            if (callbacks.onToast) callbacks.onToast('Stood up');
            return;
        }
        if (!nearestInteractable) return;
        if (nearestInteractable.type === 'seat') {
            const occ = getSeatOccupant(nearestInteractable);
            if (occ) {
                if (callbacks.onToast) callbacks.onToast('Seat is occupied by ' + occ.name);
                return;
            }
            player.seatedAt = nearestInteractable;
            player.velY = 0;
            tidehopAudio.playSit(nearestInteractable.seatKind || 'bench', false);
            if (nearestInteractable.seatKind === 'skribble') {
                camState.yaw = nearestInteractable.rotY;
                camState.pitch = -0.06;
            }
            notifySeatChange();
            if (callbacks.onToast) callbacks.onToast('Relaxing — press WASD, E, or Space to stand up');
        } else if (nearestInteractable.type === 'wardrobe') {
            if (callbacks.onOpenWardrobe) callbacks.onOpenWardrobe();
        } else if (callbacks.onToast) {
            callbacks.onToast(nearestInteractable.label);
        }
    }

    function togglePointerLock() {
        if (document.pointerLockElement === dom) {
            document.exitPointerLock?.();
            if (callbacks.onToast) callbacks.onToast('Mouse Unlocked');
        } else {
            const req = dom.requestPointerLock?.();
            if (req && typeof req.catch === 'function') req.catch(() => {});
            if (callbacks.onToast) callbacks.onToast('Mouse Locked (Left Alt to unlock)');
        }
    }

    function onKeyDown(e) {
        if (document.activeElement && (document.activeElement.tagName === 'INPUT' || document.activeElement.tagName === 'TEXTAREA')) return;
        if (e.code === 'AltLeft') {
            e.preventDefault();
            if (!e.repeat) togglePointerLock();
            return;
        }
        keys[e.code] = true;
        if (e.code === 'KeyV') toggleCameraMode();
        else if (e.code === 'KeyE') handleInteract();
        else if (e.code === 'KeyG') {
            if (!e.repeat && callbacks.onToggleFaceWheel) callbacks.onToggleFaceWheel();
        } else if (e.code === 'KeyB') {
            if (!e.repeat && callbacks.onToggleEmoteWheel) callbacks.onToggleEmoteWheel();
        } else if (e.code === 'Enter') {
            e.preventDefault();
            if (!e.repeat && callbacks.onOpenChat) callbacks.onOpenChat();
        } else if (e.code === 'KeyF' && isAdmin) {
            toggleFlyMode();
        } else if (e.code === 'KeyT' && isAdmin) {
            const m = cycleTimeMode();
            if (callbacks.onToast) callbacks.onToast('Sky Cycle: ' + m.label);
        } else if (e.code === 'Space' && player.seatedAt) {
            player.seatedAt = null;
            player.velY = 5.5;
            notifySeatChange();
        }
    }
    function onKeyUp(e) { keys[e.code] = false; }

    const dom = renderer.domElement;
    function onMouseDown(e) {
        if (e.button === 0 || e.button === 2) {
            camState.dragging = true; camState.lastX = e.clientX; camState.lastY = e.clientY;
            if (!camState.wardrobePreview && camState.mode === 'first' && document.pointerLockElement !== dom) dom.requestPointerLock?.();
        }
    }
    function onMouseUp() { camState.dragging = false; }
    function onMouseMove(e) {
        const locked = (document.pointerLockElement === dom);
        if (!camState.dragging && !locked) return;
        const dx = locked ? e.movementX : (e.clientX - camState.lastX);
        const dy = locked ? e.movementY : (e.clientY - camState.lastY);
        camState.lastX = e.clientX; camState.lastY = e.clientY;
        if (camState.wardrobePreview) {
            // Drag left/right spins the character 360° smoothly right in front of the camera!
            player.yaw += dx * 0.0085;
            camState.pitch = Math.max(-0.18, Math.min(0.65, camState.pitch + dy * 0.004));
            return;
        }
        camState.yaw -= dx * 0.0052;
        camState.pitch += dy * 0.0045;
        camState.pitch = Math.max(camState.mode === 'first' ? -1.15 : -0.18, Math.min(1.18, camState.pitch));
    }
    function onWheel(e) {
        if (camState.mode !== 'third') return;
        const minD = camState.wardrobePreview ? 2.2 : 3.8;
        const maxD = camState.wardrobePreview ? 6.0 : 18.0;
        camState.distance = Math.max(minD, Math.min(maxD, camState.distance + e.deltaY * 0.005));
    }
    function onContextMenu(e) { e.preventDefault(); }
    function onResize() {
        camera.aspect = window.innerWidth / window.innerHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(window.innerWidth, window.innerHeight);
    }

    // Multi-touch camera look (1 finger on canvas) + pinch-to-zoom (2 fingers on canvas)
    const canvasTouches = new Map();
    let pinchLastDist = 0;

    function onTouchStart(e) {
        if (e.target !== dom) return;
        e.preventDefault();
        for (let i = 0; i < e.changedTouches.length; i++) {
            const tc = e.changedTouches[i];
            canvasTouches.set(tc.identifier, { x: tc.clientX, y: tc.clientY });
        }
        if (canvasTouches.size === 2) {
            const pts = Array.from(canvasTouches.values());
            pinchLastDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        }
    }

    function onTouchMove(e) {
        let relevant = false;
        for (let i = 0; i < e.changedTouches.length; i++) {
            if (canvasTouches.has(e.changedTouches[i].identifier)) { relevant = true; break; }
        }
        if (!relevant) return;
        e.preventDefault();

        if (canvasTouches.size === 1) {
            const tc = e.changedTouches[0];
            const prev = canvasTouches.get(tc.identifier);
            if (prev) {
                const dx = tc.clientX - prev.x;
                const dy = tc.clientY - prev.y;
                prev.x = tc.clientX;
                prev.y = tc.clientY;
                if (camState.wardrobePreview) {
                    player.yaw += dx * 0.010;
                    camState.pitch = Math.max(-0.18, Math.min(0.65, camState.pitch + dy * 0.0045));
                } else {
                    camState.yaw -= dx * 0.0065;
                    camState.pitch += dy * 0.0052;
                    camState.pitch = Math.max(camState.mode === 'first' ? -1.15 : -0.18, Math.min(1.18, camState.pitch));
                }
            }
        } else if (canvasTouches.size >= 2) {
            for (let i = 0; i < e.changedTouches.length; i++) {
                const tc = e.changedTouches[i];
                const prev = canvasTouches.get(tc.identifier);
                if (prev) { prev.x = tc.clientX; prev.y = tc.clientY; }
            }
            const pts = Array.from(canvasTouches.values());
            const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
            if (pinchLastDist > 0 && camState.mode === 'third') {
                const delta = pinchLastDist - dist;
                const minD = camState.wardrobePreview ? 2.2 : 3.8;
                const maxD = camState.wardrobePreview ? 6.0 : 18.0;
                camState.distance = Math.max(minD, Math.min(maxD, camState.distance + delta * 0.020));
            }
            pinchLastDist = dist;
        }
    }

    function onTouchEnd(e) {
        for (let i = 0; i < e.changedTouches.length; i++) {
            canvasTouches.delete(e.changedTouches[i].identifier);
        }
        if (canvasTouches.size < 2) pinchLastDist = 0;
    }

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    dom.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mouseup', onMouseUp);
    window.addEventListener('mousemove', onMouseMove);
    dom.addEventListener('wheel', onWheel, { passive: true });
    dom.addEventListener('contextmenu', onContextMenu);
    dom.addEventListener('touchstart', onTouchStart, { passive: false });
    window.addEventListener('touchmove', onTouchMove, { passive: false });
    window.addEventListener('touchend', onTouchEnd);
    window.addEventListener('touchcancel', onTouchEnd);
    window.addEventListener('resize', onResize);

    const raycaster = new THREE.Raycaster();
    const downDir = new THREE.Vector3(0, -1, 0);
    const rayOrigin = new THREE.Vector3();
    const _targetLook = new THREE.Vector3();
    const _desiredPos = new THREE.Vector3();
    const _lookDir = new THREE.Vector3();

    // Cached ground raycast + terrain surface detection (0 ms extra CPU!)
    let cachedGroundY = 0.0;
    let cachedSurface = 'grass';
    let lastGroundX = 9999;
    let lastGroundZ = 9999;
    function classifySurface(hit) {
        if (!hit || !hit.object) return 'grass';
        const mats = hit.object.material;
        const m = Array.isArray(mats)
            ? (hit.face ? mats[hit.face.materialIndex] : mats[0])
            : mats;
        const nm = (m && m.name ? m.name : '').toLowerCase();
        if (nm.includes('sand')) return 'sand';
        if (nm.includes('wood')) return 'wood';
        if (nm.includes('stone') || nm.includes('cliff') || nm.includes('statue')) return 'stone';
        return 'grass';
    }
    function sampleGroundY(x, z, refY, force = false) {
        if (walkableMeshes.length === 0) return 0.0;
        if (!force && Math.abs(x - lastGroundX) < 0.015 && Math.abs(z - lastGroundZ) < 0.015) {
            return cachedGroundY;
        }
        const startY = (refY !== undefined) ? (refY + 1.25) : 12.0;
        rayOrigin.set(x, startY, z);
        raycaster.set(rayOrigin, downDir);
        const hits = raycaster.intersectObjects(walkableMeshes, false);
        if (hits.length > 0) {
            cachedGroundY = hits[0].point.y;
            cachedSurface = classifySurface(hits[0]);
            lastGroundX = x;
            lastGroundZ = z;
            return cachedGroundY;
        }
        return null;
    }

    function resolveCollisions(nx, nz) {
        const pr = 0.44;
        let x = nx, z = nz;
        // 2 passes prevent slipping through tight angled fence corners
        for (let pass = 0; pass < 2; pass++) {
            for (let i = 0; i < colliders.length; i++) {
                const c = colliders[i];
                // World -> Local OBB space (rotate by -euler.y around Y)
                const dx = x - c.x;
                const dz = z - c.z;
                const lx = dx * c.cosY - dz * c.sinY;
                const lz = dx * c.sinY + dz * c.cosY;
                const ox = (c.hx + pr) - Math.abs(lx);
                const oz = (c.hz + pr) - Math.abs(lz);
                if (ox > 0 && oz > 0) {
                    let pushLx = 0, pushLz = 0;
                    if (ox < oz) pushLx = (lx >= 0 ? ox : -ox);
                    else pushLz = (lz >= 0 ? oz : -oz);
                    // Local -> World space (rotate by +euler.y around Y)
                    x += pushLx * c.cosY + pushLz * c.sinY;
                    z += -pushLx * c.sinY + pushLz * c.cosY;
                }
            }
        }
        return [x, z];
    }

    // 12. Main 60 FPS Loop
    const clock = new THREE.Clock();
    let rafId = 0;

    function animate() {
        rafId = requestAnimationFrame(animate);
        const dt = Math.min(clock.getDelta(), 0.05);
        const t = clock.elapsedTime;
        windUniform.value = t;

        fpsFrames++;
        const nowMs = performance.now();
        if (nowMs - fpsLastMs >= 600) {
            currentFps = Math.round((fpsFrames * 1000) / (nowMs - fpsLastMs));
            fpsFrames = 0; fpsLastMs = nowMs;
        }

        // --- Real-Time Day/Night Cycle ---
        const hour = getActiveHour();
        const ds = sampleDayState(hour);

        skyMat.uniforms.topColor.value.copy(ds.skyTop);
        skyMat.uniforms.midColor.value.copy(ds.skyMid);
        skyMat.uniforms.bottomColor.value.copy(ds.skyBot);
        skyMat.uniforms.uDayFactor.value = 1.0 - ds.nightFactor;
        scene.fog.color.copy(ds.fog);
        cloudMat.color.copy(ds.cloud);

        oceanMat.uniforms.uTime.value = t;
        oceanMat.uniforms.uColor.value.copy(ds.ocean);
        oceanMat.uniforms.uDeepColor.value.copy(ds.oceanDeep);
        oceanMat.uniforms.uFogColor.value.copy(ds.fog);
        pondMat.uniforms.uTime.value = t;
        pondMat.uniforms.uColor.value.copy(ds.pond);

        hemiLight.color.copy(ds.hemiSky);
        hemiLight.groundColor.copy(ds.hemiGnd);
        hemiLight.intensity = ds.hemiInt;

        const sunAngle = ((hour - 6.0) / 24.0) * Math.PI * 2.0;
        const sx = Math.cos(sunAngle) * 165;
        const sy = Math.sin(sunAngle) * 165;
        sunDisc.position.set(sx, sy, 45); sunDisc.visible = sy > -15;
        skyMat.uniforms.uSunDir.value.set(sx, sy, 45).normalize();
        moonDisc.position.set(-sx, -sy, -45); moonDisc.visible = -sy > -15;
        moonHalo.material.opacity = 0.25 + ds.nightFactor * 0.60;

        if (sy >= 0) sunLight.position.set(sx * 0.45, Math.max(12, sy * 0.45), 20);
        else sunLight.position.set(-sx * 0.45, Math.max(16, -sy * 0.45), -20);
        sunLight.color.copy(ds.sunCol);
        sunLight.intensity = ds.sunInt;

        starMat.opacity = ds.stars * (0.85 + Math.sin(t * 1.3) * 0.12);
        starField.rotation.y = t * 0.003;

        const nightBoost = 0.45 + ds.nightFactor * 2.2;
        campFireLight.intensity = (3.0 + Math.sin(t * 10.5) * 0.45) * nightBoost;
        const statuePulse = Math.sin(t * 2.2) * 0.5 + 0.5;
        if (statueMarbleMat) {
            statueMarbleMat.emissiveIntensity = ds.nightFactor * (0.28 + statuePulse * 0.14);
        }
        if (statueCrystalMat) {
            statueCrystalMat.emissiveIntensity = 0.6 + ds.nightFactor * (2.4 + statuePulse * 0.8);
        }
        statueCrystalHalo.material.opacity = ds.nightFactor * (0.76 + statuePulse * 0.16);
        const haloSc = 2.2 + ds.nightFactor * (2.4 + statuePulse * 0.45);
        statueCrystalHalo.scale.set(haloSc, haloSc, 1);

        // Glide our single smart localAreaLight smoothly to the nearest hangout hub (keeps ONLY 2 PointLights!)
        let nearestZone = AREA_LIGHT_ZONES[AREA_LIGHT_ZONES.length - 1];
        let nearestZoneDist = 9999;
        for (let i = 0; i < AREA_LIGHT_ZONES.length; i++) {
            const z = AREA_LIGHT_ZONES[i];
            const zd = Math.hypot(player.pos.x - z.pos.x, player.pos.z - z.pos.z);
            if (zd < nearestZoneDist) { nearestZoneDist = zd; nearestZone = z; }
        }
        localAreaLight.position.lerp(nearestZone.pos, Math.min(1, dt * 4.5));
        localAreaLight.color.lerp(nearestZone.color, Math.min(1, dt * 4.5));
        localAreaLight.distance = nearestZone.dist;
        const targetAreaInt = lerpNum(nearestZone.dayInt, nearestZone.nightInt, ds.nightFactor);
        localAreaLight.intensity += (targetAreaInt - localAreaLight.intensity) * Math.min(1, dt * 5.0);

        // Lantern halos fade out cleanly during bright daytime and bloom warmly at golden hour & night!
        const spriteOpacity = ds.nightFactor * 0.85;
        const spriteScale = 1.6 + ds.nightFactor * 1.5;
        for (let i = 0; i < lanternSprites.length; i++) {
            lanternSprites[i].visible = spriteOpacity > 0.04;
            lanternSprites[i].material.opacity = spriteOpacity;
            lanternSprites[i].scale.set(spriteScale, spriteScale, 1);
        }

        if (callbacks.onTimeChange && Math.floor(t * 2) !== lastTimeUiUpdate) {
            lastTimeUiUpdate = Math.floor(t * 2);
            const m = TIME_MODES[timeModeIdx];
            callbacks.onTimeChange(`${m.key === 'realtime' ? formatClock(hour) : m.label} · ${ds.label} · ${currentFps} FPS`);
        }

        // --- Animate Clouds, Dancing Flames, Smoke Puffs, Seagulls, Butterflies & Koi Fish! ---
        for (let i = 0; i < clouds.length; i++) {
            const c = clouds[i];
            c.ang += c.speed * dt;
            c.g.position.set(Math.cos(c.ang) * c.rad, c.y + Math.sin(t * 0.4 + i) * 0.6, Math.sin(c.ang) * c.rad);
            c.g.rotation.y = -c.ang;
        }

        for (let f = 0; f < flames.length; f++) {
            const fl = flames[f];
            for (let j = 0; j < fl.tongues.length; j++) {
                const tn = fl.tongues[j];
                const flick = 0.80 + Math.sin(t * 13.0 + tn.phase) * 0.24 + Math.cos(t * 19.0 + tn.phase) * 0.10;
                tn.mesh.scale.set(0.9 + Math.cos(t * 11 + tn.phase) * 0.14, flick, 0.9 + Math.sin(t * 9 + tn.phase) * 0.14);
                tn.mesh.rotation.y = t * 1.8 + tn.phase;
            }
        }

        for (let i = 0; i < smokePuffs.length; i++) {
            const sp = smokePuffs[i];
            sp.life += sp.speed * dt;
            if (sp.life > 1.0) sp.life -= 1.0;
            const orig = sp.src === 'camp' ? campFireOrigin : (sp.src === 'beach' ? beachFireOrigin : chimneyOrigin);
            const rise = sp.src === 'chimney' ? 4.5 : 5.2;
            sp.mesh.position.set(
                orig.x + sp.driftX * sp.life * 2.2 + Math.sin(t + i) * 0.25,
                orig.y + 0.9 + sp.life * rise,
                orig.z + sp.driftZ * sp.life * 2.2
            );
            const sc = 0.55 + sp.life * 1.85;
            sp.mesh.scale.setScalar(sc);
            sp.mat.opacity = Math.sin(sp.life * Math.PI) * 0.36;
        }

        for (let i = 0; i < seagulls.length; i++) {
            const s = seagulls[i];
            s.ang += s.speed * dt;
            const gx = Math.cos(s.ang) * s.rad;
            const gz = Math.sin(s.ang) * s.rad;
            s.g.position.set(gx, s.y + Math.sin(t * 1.1 + i) * 0.8, gz);
            s.g.rotation.y = -s.ang;
            const flap = Math.sin(t * 7.5 + s.flapPhase) * 0.45;
            s.wL.rotation.z = flap;
            s.wR.rotation.z = -flap;
        }

        const dayVis = 1.0 - ds.nightFactor;
        for (let i = 0; i < butterflies.length; i++) {
            const b = butterflies[i];
            b.g.visible = dayVis > 0.15;
            if (!b.g.visible) continue;
            const bx = b.hx + Math.sin(t * b.sp + b.phase) * 3.2;
            const bz = b.hz + Math.cos(t * (b.sp * 0.8) + b.phase) * 2.8;
            const by = 1.35 + Math.sin(t * 2.8 + b.phase) * 0.45;
            b.g.position.set(bx, by, bz);
            b.g.rotation.y = Math.atan2(Math.cos(t * b.sp + b.phase), -Math.sin(t * (b.sp * 0.8) + b.phase));
            const wf = Math.sin(t * 18.0 + b.phase) * 0.75;
            b.wL.rotation.z = wf; b.wR.rotation.z = -wf;
        }

        for (let i = 0; i < koiFish.length; i++) {
            const k = koiFish[i];
            k.ang += k.speed * dt;
            const fx = pondCenter.x + Math.cos(k.ang) * k.rx;
            const fz = pondCenter.z + Math.sin(k.ang) * k.rz;
            k.g.position.set(fx, k.depth, fz);
            k.g.rotation.y = -k.ang;
            k.tail.rotation.y = Math.sin(t * 9.0 + i * 2.0) * 0.38;
        }

        // Embers & Fireflies
        const eAttr = emberGeo.attributes.position;
        for (let i = 0; i < emberCount; i++) {
            let ey = eAttr.getY(i) + emberVel[i] * dt;
            if (ey > 2.8) {
                const orig = i >= 18 ? beachFireOrigin : campFireOrigin;
                ey = orig.y + 0.2;
                eAttr.setX(i, orig.x + (Math.random() - 0.5) * 0.9);
                eAttr.setZ(i, orig.z + (Math.random() - 0.5) * 0.9);
            }
            eAttr.setY(i, ey);
        }
        eAttr.needsUpdate = true;

        flyMat.opacity = ds.nightFactor * (0.82 + Math.sin(t * 2.3) * 0.16);
        flyMat.size = 0.18 + ds.nightFactor * 0.14;
        const fAttr = flyGeo.attributes.position;
        for (let i = 0; i < flySeeds.length; i++) {
            const s = flySeeds[i];
            fAttr.setXYZ(i,
                s.bx + Math.sin(t * s.sp + s.p1) * 0.85,
                s.by + Math.sin(t * (s.sp * 1.2) + s.p2) * 0.45,
                s.bz + Math.cos(t * (s.sp * 0.85) + s.p1) * 0.85
            );
        }
        fAttr.needsUpdate = true;

        // Daytime drifting sunlit breeze petals/pollen!
        petalMat.opacity = (1.0 - ds.nightFactor) * 0.68;
        if (petalMat.opacity > 0.04) {
            const pAttr = petalGeo.attributes.position;
            for (let i = 0; i < petalCount; i++) {
                const ps = petalSeeds[i];
                let py = ps.y - dt * ps.sp * 0.45;
                if (py < 0.3) py = 7.8;
                ps.y = py;
                pAttr.setXYZ(i, ps.x + Math.sin(t * ps.sp + ps.ph) * 1.8, py, ps.z + Math.cos(t * ps.sp * 0.7 + ps.ph) * 1.5);
            }
            pAttr.needsUpdate = true;
        }

        // --- Player Movement, Smooth Sitting & Water Wading ---
        let moveX = 0, moveZ = 0;
        if (keys['KeyW'] || keys['ArrowUp'])    moveZ -= 1;
        if (keys['KeyS'] || keys['ArrowDown'])  moveZ += 1;
        if (keys['KeyA'] || keys['ArrowLeft'])  moveX -= 1;
        if (keys['KeyD'] || keys['ArrowRight']) moveX += 1;

        const joyMag = Math.hypot(virtualInput.x, virtualInput.y);
        let analogThrottle = 1.0;
        if (moveX === 0 && moveZ === 0 && joyMag > 0.12) {
            moveX = virtualInput.x;
            moveZ = virtualInput.y;
            analogThrottle = Math.min(1.0, (joyMag - 0.10) / 0.90);
        }

        const jumpHeld = Boolean(keys['Space'] || virtualInput.jump);
        const flyDownHeld = Boolean(keys['KeyQ'] || keys['KeyC'] || virtualInput.flyDown);
        const isJogging = Boolean(keys['ShiftLeft'] || keys['ShiftRight'] || joyMag > 0.80);

        // Moving or jumping smoothly cancels any active emote!
        if (player.emote && (Math.hypot(moveX, moveZ) > 0.15 || jumpHeld || player.flying || player.seatedAt)) {
            player.emote = '';
        }

        // Pressing WASD or pushing joystick while seated smoothly stands you up!
        if (player.seatedAt && (Math.hypot(moveX, moveZ) > 0.25)) {
            tidehopAudio.playSit(player.seatedAt.seatKind || 'bench', true);
            player.seatedAt = null;
            notifySeatChange();
        }

        let isMoving = false;
        if (player.flying) {
            const flySpeed = isJogging ? 22.0 : 12.0;
            if (moveX !== 0 || moveZ !== 0) {
                isMoving = true;
                const len = Math.hypot(moveX, moveZ);
                moveX /= len; moveZ /= len;
                const sinY = Math.sin(camState.yaw);
                const cosY = Math.cos(camState.yaw);
                const wx = moveX * cosY + moveZ * sinY;
                const wz = -moveX * sinY + moveZ * cosY;
                player.pos.x += wx * flySpeed * analogThrottle * dt;
                player.pos.z += wz * flySpeed * analogThrottle * dt;
                const targetYaw = Math.atan2(-wx, -wz);
                let diff = targetYaw - player.yaw;
                while (diff > Math.PI) diff -= Math.PI * 2;
                while (diff < -Math.PI) diff += Math.PI * 2;
                player.yaw += diff * Math.min(1, dt * 12);
            }
            if (jumpHeld) player.pos.y += flySpeed * 0.75 * dt;
            if (flyDownHeld) {
                player.pos.y = Math.max(-1.0, player.pos.y - flySpeed * 0.75 * dt);
            }
            if (camState.mode === 'first') player.yaw = camState.yaw;
            player.inWater = false;
            wadeRipple.visible = false;
        } else if (!player.seatedAt) {
            const baseSpeed = isJogging ? 8.6 : 5.4;
            const speed = (player.inWater ? baseSpeed * 0.72 : baseSpeed) * analogThrottle;
            if (moveX !== 0 || moveZ !== 0) {
                isMoving = true;
                const len = Math.hypot(moveX, moveZ);
                moveX /= len; moveZ /= len;

                const sinY = Math.sin(camState.yaw);
                const cosY = Math.cos(camState.yaw);
                const wx = moveX * cosY + moveZ * sinY;
                const wz = -moveX * sinY + moveZ * cosY;

                let nx = player.pos.x + wx * speed * dt;
                let nz = player.pos.z + wz * speed * dt;
                [nx, nz] = resolveCollisions(nx, nz);

                const nextGround = sampleGroundY(nx, nz, player.pos.y);
                if (nextGround !== null && nextGround > -1.65 && (nextGround - player.pos.y) < 0.75) {
                    player.pos.x = nx;
                    player.pos.z = nz;
                }

                const targetYaw = Math.atan2(-wx, -wz);
                let diff = targetYaw - player.yaw;
                while (diff > Math.PI) diff -= Math.PI * 2;
                while (diff < -Math.PI) diff += Math.PI * 2;
                player.yaw += diff * Math.min(1, dt * 12);
            }

            if (camState.mode === 'first') player.yaw = camState.yaw;

            if (player.onGround) player.coyoteTimer = 0.12;
            else player.coyoteTimer = Math.max(0, player.coyoteTimer - dt);

            if (jumpHeld && player.coyoteTimer > 0) {
                player.velY = player.inWater ? 5.6 : 7.0;
                player.onGround = false;
                player.coyoteTimer = 0;
                player.squash = 1.18;
                if (player.inWater) tidehopAudio.playWaterSplash(false);
                else tidehopAudio.playJump();
            }

            player.velY -= 18.5 * dt;
            player.pos.y += player.velY * dt;

            const groundY = sampleGroundY(player.pos.x, player.pos.z, player.pos.y);
            const floorY = (groundY !== null) ? groundY : 0.0;

            const distPond = Math.hypot(player.pos.x - pondCenter.x, player.pos.z - pondCenter.z);
            const prevInWater = player.inWater;
            const inPondWater = (distPond < POND_RADIUS - 0.3 && floorY < POND_Y - 0.12);
            const inOceanWater = (floorY < OCEAN_Y + 0.02);
            player.inWater = inPondWater || inOceanWater;
            if (player.inWater && !prevInWater) {
                tidehopAudio.playWaterSplash(true);
            }
            const waterSurfaceY = inPondWater ? POND_Y : OCEAN_Y;

            const effectiveFloor = player.inWater ? Math.max(floorY, waterSurfaceY - 0.62) : floorY;
            if (player.pos.y <= effectiveFloor + 0.06 && player.velY <= 0) {
                if (!player.onGround && player.velY < -3.0) {
                    player.squash = 0.84;
                    tidehopAudio.playFootstep(player.inWater ? 'water' : cachedSurface, false, true);
                }
                // Smoothly climb stairs/steps with zero jarring pop!
                player.pos.y += (effectiveFloor - player.pos.y) * Math.min(1, dt * 22);
                player.velY = 0;
                player.onGround = true;
            } else {
                player.onGround = false;
            }

            if (player.inWater && player.pos.y < waterSurfaceY + 0.1) {
                wadeRipple.visible = true;
                wadeRipple.position.set(player.pos.x, waterSurfaceY + 0.04, player.pos.z);
                const pulse = 1.0 + Math.sin(t * (isMoving ? 6.5 : 2.5)) * 0.18;
                wadeRipple.scale.set(pulse, pulse, 1);
            } else {
                wadeRipple.visible = false;
            }
        } else {
            // Smooth glide into seat
            player.pos.lerp(player.seatedAt.pos, Math.min(1, dt * 14));
            player.yaw = player.seatedAt.rotY;
            wadeRipple.visible = false;
        }

        player.squash += (1.0 - player.squash) * Math.min(1, dt * 10);

        avatar.group.position.copy(player.pos);
        if (player.inWater && player.onGround) avatar.group.position.y += Math.sin(t * 3.2) * 0.05;
        avatar.group.rotation.y = player.yaw;
        avatar.bodyVis.scale.set(1.0 / Math.sqrt(player.squash), player.squash, 1.0 / Math.sqrt(player.squash));

        if (!player.seatedAt && isMoving && player.onGround) {
            const prevStep = Math.floor(player.walkPhase / Math.PI);
            player.walkPhase += dt * (isJogging ? 13.5 : 9.2);
            const nextStep = Math.floor(player.walkPhase / Math.PI);
            if (player.inWater) {
                tidehopAudio.playSwimStroke();
            } else if (nextStep !== prevStep) {
                tidehopAudio.playFootstep(cachedSurface, isJogging, false);
            }
        }
        // Update dynamic island breeze & ocean surf ambience smoothly
        tidehopAudio.updateAmbience({
            height: player.pos.y,
            nearWater: player.inWater || player.pos.y < 1.3,
            nightFactor: (typeof nightFactor === 'number') ? nightFactor : 0
        });
        // Compute relative camera look direction so head & upper spine naturally track where you look!
        let lookRelYaw = camState.yaw - player.yaw;
        while (lookRelYaw > Math.PI) lookRelYaw -= Math.PI * 2;
        while (lookRelYaw < -Math.PI) lookRelYaw += Math.PI * 2;
        const lookRelPitch = (camState.mode === 'third') ? (camState.pitch - 0.24) : camState.pitch;

        updateCharacterRig(avatar, {
            isMoving,
            isJogging,
            onGround: player.onGround,
            inWater: player.inWater,
            seated: Boolean(player.seatedAt),
            seatKind: player.seatedAt ? (player.seatedAt.seatKind || 'bench') : null,
            flying: player.flying,
            emote: player.emote,
            walkPhase: player.walkPhase,
            velY: player.velY,
            lookYaw: lookRelYaw,
            lookPitch: lookRelPitch
        }, dt, t);

        // --- Smooth, Razor-Responsive Dual Camera (with Wardrobe Left-Framing!) ---
        if (camState.mode === 'third') {
            _targetLook.set(player.pos.x, player.pos.y + (camState.wardrobePreview ? 1.02 : 1.25), player.pos.z);
            const horizDist = Math.cos(camState.pitch) * camState.distance;
            const vertDist  = Math.sin(camState.pitch) * camState.distance;
            let sideShift = 0.0;
            if (camState.wardrobePreview) {
                const isPortraitPhone = (window.innerWidth <= 560 && window.innerHeight > window.innerWidth);
                if (isPortraitPhone) {
                    // Portrait phone: bottom sheet covers bottom 46%, shift look down so character sits in top half!
                    _targetLook.y -= 0.48;
                } else {
                    // PC & landscape phone: Wardrobe drawer is on RIGHT, shift look right so character stands clearly on LEFT!
                    sideShift = camState.distance * 0.25;
                }
            }
            const rightX = Math.cos(camState.yaw);
            const rightZ = -Math.sin(camState.yaw);
            _targetLook.x += rightX * sideShift;
            _targetLook.z += rightZ * sideShift;
            _desiredPos.set(
                _targetLook.x + Math.sin(camState.yaw) * horizDist,
                Math.max(_targetLook.y + vertDist, player.pos.y + 0.55),
                _targetLook.z + Math.cos(camState.yaw) * horizDist
            );
            camState.currentPos.lerp(_desiredPos, 1.0 - Math.exp(-20.0 * dt));
            camState.currentLook.lerp(_targetLook, 1.0 - Math.exp(-24.0 * dt));
            camera.position.copy(camState.currentPos);
            camera.lookAt(camState.currentLook);
        } else {
            const isAtTable = Boolean(player.seatedAt && player.seatedAt.seatKind === 'table');
            const eyeY = player.pos.y + (player.seatedAt ? (isAtTable ? 1.34 : 1.18) : 1.42);
            camera.position.set(player.pos.x, eyeY, player.pos.z);
            _lookDir.set(
                -Math.sin(camState.yaw) * Math.cos(camState.pitch),
                -Math.sin(camState.pitch),
                -Math.cos(camState.yaw) * Math.cos(camState.pitch)
            );
            camera.lookAt(camera.position.x + _lookDir.x, camera.position.y + _lookDir.y, camera.position.z + _lookDir.z);
        }

        // Tie-breaker: if two players sat on the exact same millisecond, higher userId yields cleanly!
        if (player.seatedAt) {
            const occ = getSeatOccupant(player.seatedAt);
            if (occ && user && user.id > occ.id) {
                player.seatedAt = null;
                player.pos.y += 0.2;
                notifySeatChange();
                if (callbacks.onToast) callbacks.onToast(occ.name + ' grabbed that seat first!');
            }
        }

        // --- Nearest [E] Interactable ---
        let best = null;
        let bestDist = 3.3;
        if (!player.seatedAt) {
            for (let i = 0; i < interactables.length; i++) {
                const item = interactables[i];
                const dist = Math.hypot(item.pos.x - player.pos.x, item.pos.z - player.pos.z);
                if (dist < bestDist) { bestDist = dist; best = item; }
            }
        }
        nearestInteractable = best;
        if (callbacks.onPromptChange) {
            if (player.seatedAt) callbacks.onPromptChange('[WASD / E / Space] Stand Up');
            else if (best) {
                const occ = best.type === 'seat' ? getSeatOccupant(best) : null;
                callbacks.onPromptChange(occ ? ('Occupied by ' + occ.name) : ('[E] ' + best.label));
            } else callbacks.onPromptChange('');
        }

        // --- Sync Local Motion (Pipelined 33Hz + immediate-send on sprint, jump, strafe & head nod!) ---
        const rawVx = (player.pos.x - (player._prevX ?? player.pos.x)) / Math.max(dt, 0.004);
        const rawVz = (player.pos.z - (player._prevZ ?? player.pos.z)) / Math.max(dt, 0.004);
        smoothVx = smoothVx * 0.4 + rawVx * 0.6;
        smoothVz = smoothVz * 0.4 + rawVz * 0.6;
        player._prevX = player.pos.x;
        player._prevZ = player.pos.z;

        const seatedNow = Boolean(player.seatedAt);
        const lookChanged = Math.abs(lookRelYaw - lastSentLookYaw) > 0.045
            || Math.abs(lookRelPitch - lastSentLookPitch) > 0.045
            || Math.abs(player.yaw - lastSentYaw) > 0.055;
        const motionChanged = (isMoving !== lastSentMv) || (player.onGround !== lastSentGd) || (seatedNow !== lastSentSt)
            || Math.abs(smoothVx - lastSentVx) > 1.2 || Math.abs(smoothVz - lastSentVz) > 1.2;
        const isActiveNow = isMoving || !player.onGround || player.flying || lookChanged;
        const sendInterval = isActiveNow ? 0.028 : 0.085;

        // Allow up to 3 pipelined in-flight requests so even 150ms cloud ping maintains a true 33Hz stream!
        mpSyncTimer += dt;
        if ((mpSyncTimer >= sendInterval || (motionChanged && mpSyncTimer >= 0.016)) && mpInFlightCount < 3) {
            mpSyncTimer = 0;
            mpInFlightCount++;
            mpSeq++;
            lastSentVx = smoothVx;
            lastSentVz = smoothVz;
            lastSentMv = isMoving;
            lastSentGd = player.onGround;
            lastSentSt = seatedNow;
            lastSentYaw = player.yaw;
            lastSentLookYaw = lookRelYaw;
            lastSentLookPitch = lookRelPitch;
            fetch('/api/world/state', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    seq: mpSeq,
                    x: +player.pos.x.toFixed(3),
                    y: +player.pos.y.toFixed(3),
                    z: +player.pos.z.toFixed(3),
                    vx: +smoothVx.toFixed(2),
                    vz: +smoothVz.toFixed(2),
                    yaw: +player.yaw.toFixed(3),
                    velY: +player.velY.toFixed(2),
                    lookYaw: +lookRelYaw.toFixed(3),
                    lookPitch: +lookRelPitch.toFixed(3),
                    mv: isMoving,
                    jg: isJogging,
                    gd: player.onGround,
                    wt: player.inWater,
                    st: seatedNow,
                    sk: player.seatedAt ? (player.seatedAt.seatKind || 'bench') : '',
                    sid: player.seatedAt ? (player.seatedAt.id || '') : '',
                    fl: player.flying,
                    em: player.emote || ''
                })
            }).catch(() => {}).finally(() => { mpInFlightCount = Math.max(0, mpInFlightCount - 1); });
        }

        // Valorant-Grade Per-Player Adaptive Monotone Hermite Spline Interpolation!
        const srvNowEst = (serverClockOffset !== null) ? (performance.now() + serverClockOffset) : performance.now();
        const microSmooth = 1.0 - Math.exp(-36.0 * dt);

        // Helper: clamp Hermite tangent so jumps & sudden stops never overshoot or bounce!
        const clampTan = (v, chord) => {
            const maxT = Math.abs(chord) * 1.25 + 0.08;
            return Math.max(-maxT, Math.min(maxT, v));
        };

        for (const rp of remotePlayers.values()) {
            const buf = rp.snapshots;
            if (!buf || buf.length === 0) continue;

            // Per-player adaptive buffer keeps high-speed sprints & jumps 100% inside [a, b] with zero rubber-banding!
            const playerDelay = Math.max(adaptiveInterpDelay, Math.min(180, (rp.avgGapMs || 36) * 1.45 + 22));
            const srvRenderT = srvNowEst - playerDelay;

            // Prune old snapshots while keeping the bracketing pair around srvRenderT
            while (buf.length > 2 && buf[1].t <= srvRenderT) {
                buf.shift();
            }

            let targetYaw = buf[buf.length - 1].yaw;
            let interpLookYaw = buf[buf.length - 1].lookYaw || 0;
            let interpLookPitch = buf[buf.length - 1].lookPitch || 0;
            let interpVelY = buf[buf.length - 1].velY || 0;
            let isBracketing = false;

            if (buf.length >= 2 && srvRenderT >= buf[0].t && srvRenderT <= buf[buf.length - 1].t) {
                isBracketing = true;
                let a = buf[0], b = buf[1];
                for (let k = 0; k < buf.length - 1; k++) {
                    if (buf[k].t <= srvRenderT && buf[k + 1].t >= srvRenderT) {
                        a = buf[k]; b = buf[k + 1];
                        break;
                    }
                }
                const spanMs = Math.max(1, b.t - a.t);
                const u = Math.max(0, Math.min(1, (srvRenderT - a.t) / spanMs));
                const spanSec = Math.min(0.25, spanMs * 0.001);

                const u2 = u * u, u3 = u2 * u;
                const h00 = 2 * u3 - 3 * u2 + 1;
                const h10 = u3 - 2 * u2 + u;
                const h01 = -2 * u3 + 3 * u2;
                const h11 = u3 - u2;

                const dxC = b.x - a.x, dyC = b.y - a.y, dzC = b.z - a.z;
                const hx = h00 * a.x + h10 * clampTan(a.vx * spanSec, dxC) + h01 * b.x + h11 * clampTan(b.vx * spanSec, dxC);
                const hy = h00 * a.y + h10 * clampTan(a.velY * spanSec, dyC) + h01 * b.y + h11 * clampTan(b.velY * spanSec, dyC);
                const hz = h00 * a.z + h10 * clampTan(a.vz * spanSec, dzC) + h01 * b.z + h11 * clampTan(b.vz * spanSec, dzC);
                _interpPos.set(hx, hy, hz);

                let dyaw = b.yaw - a.yaw;
                while (dyaw > Math.PI) dyaw -= Math.PI * 2;
                while (dyaw < -Math.PI) dyaw += Math.PI * 2;
                targetYaw = a.yaw + dyaw * u;
                interpLookYaw = a.lookYaw + (b.lookYaw - a.lookYaw) * u;
                interpLookPitch = a.lookPitch + (b.lookPitch - a.lookPitch) * u;
                interpVelY = a.velY + (b.velY - a.velY) * u;
            } else {
                // Short damped velocity dead-reckoning if a packet is momentarily delayed (max 120ms)
                const last = buf[buf.length - 1];
                const extrapSec = Math.max(0, Math.min(0.12, (srvRenderT - last.t) * 0.001));
                const damp = extrapSec * (1.0 - extrapSec * 3.5);
                const isSeated = Boolean(last.state && last.state.st);
                _interpPos.set(
                    last.x + (isSeated ? 0 : last.vx * damp),
                    last.y + (isSeated ? 0 : last.velY * damp * 0.4),
                    last.z + (isSeated ? 0 : last.vz * damp)
                );
                targetYaw = last.yaw;
                interpLookYaw = last.lookYaw || 0;
                interpLookPitch = last.lookPitch || 0;
                interpVelY = last.velY || 0;
            }

            // Direct 1:1 tracking inside Hermite bracket (zero double-lerp mush!), snap on >6m teleport
            const distSq = rp.rig.group.position.distanceToSquared(_interpPos);
            if (distSq > 36.0 || (isBracketing && distSq < 0.06)) {
                rp.rig.group.position.copy(_interpPos);
            } else {
                rp.rig.group.position.lerp(_interpPos, microSmooth);
            }

            let dy = targetYaw - rp.rig.group.rotation.y;
            while (dy > Math.PI) dy -= Math.PI * 2;
            while (dy < -Math.PI) dy += Math.PI * 2;
            rp.rig.group.rotation.y += dy * (isBracketing ? Math.min(1, dt * 36) : microSmooth);

            const st = rp.state || {};
            if (rp.rig.setTempCrown) rp.rig.setTempCrown(Boolean(st.cr));
            if (!st.st && st.mv && st.gd) {
                rp.walkPhase += dt * (st.jg ? 13.5 : 9.2);
            }
            updateCharacterRig(rp.rig, {
                isMoving: Boolean(st.mv),
                isJogging: Boolean(st.jg),
                onGround: st.gd !== false,
                inWater: Boolean(st.wt),
                seated: Boolean(st.st),
                seatKind: st.sk || 'bench',
                flying: Boolean(st.fl),
                emote: st.em || '',
                walkPhase: rp.walkPhase,
                velY: interpVelY,
                lookYaw: interpLookYaw,
                lookPitch: interpLookPitch
            }, dt, t);
        }

        // Only render live Wardrobe Mirror when player is right inside the Boutique (0 ms GPU cost elsewhere!)
        if (wardrobeMirror) {
            const md = Math.hypot(player.pos.x - wardrobeMirrorPos.x, player.pos.z - wardrobeMirrorPos.z);
            wardrobeMirror.visible = (md < 8.5);
        }

        // Update central-dot 3D board aiming & hover preview (active in 1st person or when pointer locked!)
        const useCenterDot = (camState.mode === 'first') || (document.pointerLockElement === dom) || Boolean(player.seatedAt && player.seatedAt.seatKind === 'table');
        tableGames3D.updateCenterAim(useCenterDot);

        renderer.render(scene, camera);
    }

    animate();

    function focusAvatarPreview(active) {
        if (active) {
            camState.prevModeBeforeWardrobe = camState.mode;
            if (camState.mode === 'first') setCameraMode('third');
            camState.wardrobePreview = true;
            camState.distance = 3.35;
            camState.pitch = 0.12;
            camState.yaw = player.yaw + Math.PI;
        } else {
            camState.wardrobePreview = false;
            camState.distance = 7.5;
            camState.pitch = 0.28;
            if (camState.prevModeBeforeWardrobe === 'first') setCameraMode('first');
        }
    }

    function focusTableGameView() {
        if (player.seatedAt && player.seatedAt.seatKind === 'table') {
            camState.yaw = player.seatedAt.rotY;
            camState.pitch = Math.max(camState.pitch, 0.44);
        }
    }

    return {
        isAdmin,
        toggleCameraMode,
        cycleTimeMode,
        toggleFlyMode,
        setAvatar,
        playEmote,
        sendChat,
        setLocalCrown: (active) => { if (avatar && avatar.setTempCrown) avatar.setTempCrown(Boolean(active)); },
        focusAvatarPreview,
        joinRoom,
        setVirtualInput,
        triggerInteract: handleInteract,
        syncTableGames3D: (roomGames, activeGame) => tableGames3D.syncGames(roomGames, activeGame),
        setCarromStriker3D: (x) => tableGames3D.setCarromStrikerX(x),
        setCarromPower3D: (p) => tableGames3D.setCarromPower(p),
        getSkribbleCanvases: () => skribbleCanvases,
        focusTableGameView,
        destroy() {
            cancelAnimationFrame(rafId);
            tableGames3D.destroy();
            if (mpEventSource) { mpEventSource.close(); mpEventSource = null; }
            fetch('/api/world/leave', { method: 'POST', keepalive: true }).catch(() => {});
            clearRemotePlayers();
            window.removeEventListener('keydown', onKeyDown);
            window.removeEventListener('keyup', onKeyUp);
            dom.removeEventListener('mousedown', onMouseDown);
            window.removeEventListener('mouseup', onMouseUp);
            window.removeEventListener('mousemove', onMouseMove);
            dom.removeEventListener('wheel', onWheel);
            dom.removeEventListener('contextmenu', onContextMenu);
            dom.removeEventListener('touchstart', onTouchStart);
            window.removeEventListener('touchmove', onTouchMove);
            window.removeEventListener('touchend', onTouchEnd);
            window.removeEventListener('touchcancel', onTouchEnd);
            window.removeEventListener('resize', onResize);
            renderer.dispose();
        }
    };
}
