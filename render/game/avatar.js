import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

// =============================================================================
// Tidehop — Seamless SkinnedMesh PEAK Base Character & Bone Animation Engine
// - Uses real Blender Armature (SkinnedMesh) for ZERO-seam rubber/clay bending!
// - Ultra-crisp flush 512x512 PEAK face CanvasTexture with smooth blinking!
// - Full biomechanical states: Idle, Walk, Jog, Jump/Fall/Land, Sit, Swim, Fly
// =============================================================================

export const FACE_EXPRESSIONS = [
    { id: 'happy',  label: 'Cozy :3',    emoji: '😌' },
    { id: 'joy',    label: 'Happy :D',   emoji: '😄' },
    { id: 'cheeky', label: 'Derp :P',    emoji: '😜' },
    { id: 'cozy',   label: 'Sweet ^ ^',  emoji: '🥰' },
    { id: 'sleepy', label: 'Tired',      emoji: '😪' },
    { id: 'starry', label: 'Starry',     emoji: '🤩' },
    { id: 'angry',  label: 'Grumpy',     emoji: '😠' },
    { id: 'shock',  label: 'Shocked',    emoji: '😲' }
];

export const EMOTE_CATALOG = [
    { id: 'wave',  label: 'Wave',     emoji: '👋' },
    { id: 'dance', label: 'Dance',    emoji: '🕺' },
    { id: 'cheer', label: 'Cheer',    emoji: '🙌' },
    { id: 'clap',  label: 'Clap',     emoji: '👏' },
    { id: 'spin',  label: 'Twirl',    emoji: '🌀' },
    { id: 'shrug', label: 'Shrug',    emoji: '🤷' },
    { id: 'bow',   label: 'Bow',      emoji: '🙇' },
    { id: 'float', label: 'Meditate', emoji: '🧘' }
];

export const ADMIN_MYTHIC_SETS = {
    tops: [
        { id: 'seraphim_gold', label: 'Radiant Seraphim', theme: 'Admin · Light', desc: 'Multicolor glowing gold, large angelic wings & floating halo' },
        { id: 'abyssal_void',  label: 'Abyssal Wraith',   theme: 'Admin · Dark',  desc: 'Dark violet shadow wings & withering body aura' }
    ],
    lowers: [
        { id: 'seraphim_greaves', label: 'Seraphim Legplates', theme: 'Admin · Light', desc: 'Golden celestial greaves with winged knee guards' },
        { id: 'abyssal_greaves',  label: 'Abyssal Tassets',    theme: 'Admin · Dark',  desc: 'Dark obsidian legplates with glowing amethyst spikes' }
    ],
    shoes: [
        { id: 'seraphim_boots', label: 'Seraphim Boots', theme: 'Admin · Light', desc: 'Winged golden sabatons with prism soles' },
        { id: 'abyssal_boots',  label: 'Abyssal Boots',  theme: 'Admin · Dark',  desc: 'Obsidian wraith boots with amethyst claws' }
    ],
    hats: [
        { id: 'seraphim_crown', label: 'Seraphim Sun Crown', theme: 'Admin · Light', desc: 'Radiant sunburst diadem with temple wings' },
        { id: 'abyssal_horns',  label: 'Abyssal Horns',      theme: 'Admin · Dark',  desc: 'Curved obsidian horns & floating void crystal' }
    ]
};
export const ADMIN_MYTHIC_OUTFITS = ADMIN_MYTHIC_SETS.tops;

export const AVATAR_CATALOG = {
    skinColors: [
        { id: '#ffd447', label: 'Peak Gold' },
        { id: '#f8c8a0', label: 'Peach' },
        { id: '#86e3b3', label: 'Mint' },
        { id: '#7dd3fc', label: 'Sky' },
        { id: '#f9a8d4', label: 'Bubblegum' },
        { id: '#c4b5fd', label: 'Lilac' },
        { id: '#fb923c', label: 'Tangerine' },
        { id: '#c68655', label: 'Honey' },
        { id: '#7c4d32', label: 'Cocoa' }
    ],
    outfitColors: [
        { id: '#f5f7f2', label: 'Ivory' },
        { id: '#4f8a5b', label: 'Forest' },
        { id: '#d9534f', label: 'Crimson' },
        { id: '#3b82b6', label: 'Ocean' },
        { id: '#6c5ce7', label: 'Mystic' },
        { id: '#e8a838', label: 'Amber' },
        { id: '#e07a9c', label: 'Sakura' },
        { id: '#2d3436', label: 'Obsidian' }
    ],
    accentColors: [
        { id: '#2e7d32', label: 'Scout Green' },
        { id: '#e25d4c', label: 'Coral' },
        { id: '#f5c85b', label: 'Gold' },
        { id: '#4ecdc4', label: 'Teal' },
        { id: '#5c8df6', label: 'Cobalt' },
        { id: '#c084fc', label: 'Violet' },
        { id: '#fff4e0', label: 'Cream' },
        { id: '#6b4226', label: 'Leather' }
    ],
    lowerColors: [
        { id: '#2e6b34', label: 'Scout Green' },
        { id: '#3b5998', label: 'Denim' },
        { id: '#4a3f37', label: 'Bark' },
        { id: '#2d3436', label: 'Charcoal' },
        { id: '#8c4a5e', label: 'Burgundy' },
        { id: '#5b4b8a', label: 'Wizard Plum' },
        { id: '#c7a97b', label: 'Khaki' },
        { id: '#f0e6d2', label: 'Linen' }
    ],
    shoeColors: [
        { id: '#5c3d2e', label: 'Chestnut' },
        { id: '#d9534f', label: 'Red' },
        { id: '#2d3436', label: 'Black' },
        { id: '#3b82b6', label: 'Blue' },
        { id: '#4f8a5b', label: 'Pine' },
        { id: '#e8b354', label: 'Mustard' },
        { id: '#f4f1ea', label: 'White' },
        { id: '#8c6bb1', label: 'Plum' }
    ],
    faceStyles: FACE_EXPRESSIONS,
    outfitTypes: [
        { id: 'none',         label: 'None',            theme: 'Base' },
        { id: 'scout_shirt',  label: 'Scout Uniform',   theme: 'PEAK' },
        { id: 'hoodie',       label: 'Cozy Hoodie',     theme: 'Modern' },
        { id: 'tshirt',       label: 'Graphic Tee',     theme: 'Modern' },
        { id: 'varsity',      label: 'Varsity Jacket',  theme: 'Modern' },
        { id: 'knight_tunic', label: 'Knight Tunic',    theme: 'Medieval' },
        { id: 'wizard_robe',  label: 'Wizard Robe',     theme: 'Fantasy' },
        { id: 'pirate_coat',  label: 'Pirate Coat',     theme: 'Pirate' },
        { id: 'kimono',       label: 'Cozy Kimono',     theme: 'Traditional' },
        { id: 'overalls_top', label: 'Farmer Overalls', theme: 'Cozy' },
        { id: 'cyber_jacket', label: 'Cyber Jacket',    theme: 'Sci-Fi' }
    ],
    lowerTypes: [
        { id: 'none',            label: 'None',            theme: 'Base' },
        { id: 'scout_shorts',    label: 'Scout Shorts',    theme: 'PEAK' },
        { id: 'jeans',           label: 'Cuffed Jeans',    theme: 'Modern' },
        { id: 'joggers',         label: 'Cozy Joggers',    theme: 'Modern' },
        { id: 'pleated_skirt',   label: 'Pleated Skirt',   theme: 'Modern' },
        { id: 'cargo_shorts',    label: 'Cargo Shorts',    theme: 'Explorer' },
        { id: 'knight_greaves',  label: 'Knight Greaves',  theme: 'Medieval' },
        { id: 'mage_skirt',      label: 'Wizard Skirt',    theme: 'Fantasy' },
        { id: 'pirate_breeches', label: 'Pirate Breeches', theme: 'Pirate' },
        { id: 'hakama',          label: 'Wide Hakama',     theme: 'Traditional' },
        { id: 'cyber_pants',     label: 'Cyber Pants',     theme: 'Sci-Fi' }
    ],
    shoeTypes: [
        { id: 'none',            label: 'Barefoot',        theme: 'Base' },
        { id: 'sneakers',        label: 'Sneakers',        theme: 'Modern' },
        { id: 'hiking_boots',    label: 'Trail Boots',     theme: 'PEAK' },
        { id: 'flip_flops',      label: 'Beach Sandals',   theme: 'Summer' },
        { id: 'rain_boots',      label: 'Rain Wellies',    theme: 'Cozy' },
        { id: 'knight_sabatons', label: 'Knight Sabatons', theme: 'Medieval' },
        { id: 'wizard_slippers', label: 'Wizard Slippers', theme: 'Fantasy' },
        { id: 'pirate_boots',    label: 'Pirate Boots',    theme: 'Pirate' },
        { id: 'geta_sandals',    label: 'Wooden Geta',     theme: 'Traditional' },
        { id: 'bunny_slippers',  label: 'Bunny Slippers',  theme: 'Cozy' },
        { id: 'cyber_boots',     label: 'Cyber Boots',     theme: 'Sci-Fi' }
    ],
    hatTypes: [
        { id: 'none',         label: 'None',          theme: 'Base' },
        { id: 'chef_hat',     label: 'Chef Toque',    theme: 'PEAK' },
        { id: 'scout_hat',    label: 'Ranger Hat',    theme: 'PEAK' },
        { id: 'beanie',       label: 'Knit Beanie',   theme: 'Modern' },
        { id: 'baseball_cap', label: 'Baseball Cap',  theme: 'Modern' },
        { id: 'knight_helm',  label: 'Knight Helm',   theme: 'Medieval' },
        { id: 'wizard_hat',   label: 'Wizard Hat',    theme: 'Fantasy' },
        { id: 'pirate_hat',   label: 'Pirate Hat',    theme: 'Pirate' },
        { id: 'straw_kasa',   label: 'Bamboo Kasa',   theme: 'Traditional' },
        { id: 'mushroom_cap', label: 'Mushroom Cap',  theme: 'PEAK' },
        { id: 'crown',        label: 'Royal Crown',   theme: 'Medieval' }
    ],
    backpackTypes: []
};

let cachedGltf = null;
let loadPromise = null;

function ensureTemplateLoaded() {
    if (cachedGltf) return Promise.resolve(cachedGltf);
    if (!loadPromise) {
        const loader = new GLTFLoader();
        loadPromise = new Promise((resolve, reject) => {
            loader.load(
                '/models/islander_character.glb?v=' + Date.now(),
                (gltf) => {
                    cachedGltf = gltf;
                    resolve(gltf);
                },
                undefined,
                (err) => {
                    console.error('[Tidehop] Failed to load islander_character.glb:', err);
                    reject(err);
                }
            );
        });
    }
    return loadPromise;
}

ensureTemplateLoaded().catch(() => {});

// =============================================================================
// Ultra-Crisp Flush PEAK Face Canvas Painter (512x512, 8 Expressions + Blink!)
// =============================================================================
function drawStar(ctx, cx, cy, spikes, outerR, innerR) {
    let rot = (Math.PI / 2) * 3;
    const step = Math.PI / spikes;
    ctx.beginPath();
    ctx.moveTo(cx, cy - outerR);
    for (let i = 0; i < spikes; i++) {
        ctx.lineTo(cx + Math.cos(rot) * outerR, cy + Math.sin(rot) * outerR);
        rot += step;
        ctx.lineTo(cx + Math.cos(rot) * innerR, cy + Math.sin(rot) * innerR);
        rot += step;
    }
    ctx.closePath();
    ctx.fill();
}

function createFacePainter(skinHex, initialStyle = 'happy') {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');
    const tex = new THREE.CanvasTexture(canvas);
    tex.flipY = false; // glTF UV convention!
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;

    let currentSkin = skinHex || '#ffd447';
    let currentStyle = initialStyle || 'happy';
    let lastKey = '';

    function draw(blinkAmt = 0) {
        const b = Math.round(blinkAmt * 20) / 20;
        const key = currentSkin + '|' + currentStyle + '|' + b;
        if (key === lastKey) return;
        lastKey = key;

        // Fill base skin color (corner pixel (0.02, 0.02) colors the whole back of head!)
        ctx.fillStyle = currentSkin;
        ctx.fillRect(0, 0, 512, 512);

        // Soft rosy cheek blush ovals (stronger on cozy/joy, hidden on shock)
        if (currentStyle !== 'shock') {
            ctx.fillStyle = currentStyle === 'cozy' ? 'rgba(255, 118, 138, 0.42)' : 'rgba(255, 128, 138, 0.28)';
            ctx.beginPath(); ctx.ellipse(126, 304, 34, 18, 0.12, 0, Math.PI * 2); ctx.fill();
            ctx.beginPath(); ctx.ellipse(386, 304, 34, 18, -0.12, 0, Math.PI * 2); ctx.fill();
        }

        // --- EYEBROWS ---
        ctx.fillStyle = '#1e1916';
        for (const side of [-1, 1]) {
            const bx = 256 + side * 62;
            let by = 178;
            let rot = side * -0.18;
            if (currentStyle === 'angry')       { by = 194; rot = side * -0.38; }
            else if (currentStyle === 'shock')  { by = 156; rot = side *  0.22; }
            else if (currentStyle === 'sleepy') { by = 186; rot = side *  0.16; }
            else if (currentStyle === 'joy' || currentStyle === 'starry') { by = 166; rot = side * 0.12; }
            else if (currentStyle === 'cheeky') { by = (side === 1 ? 168 : 186); rot = (side === 1 ? 0.22 : -0.16); }

            ctx.save();
            ctx.translate(bx, by);
            ctx.rotate(rot);
            ctx.beginPath();
            ctx.roundRect(-34, -13, 68, 26, 13);
            ctx.fill();
            ctx.restore();
        }

        // --- EYES ---
        const eyeY = 248;
        const openH = Math.max(0.08, 1.0 - b);
        for (const side of [-1, 1]) {
            const ex = 256 + side * 78;
            ctx.save();
            ctx.translate(ex, eyeY);

            if (currentStyle === 'cozy') {
                // Happy ^ ^ curved closed eyes
                ctx.strokeStyle = '#1b1715';
                ctx.lineWidth = 13;
                ctx.lineCap = 'round';
                ctx.beginPath();
                ctx.moveTo(-36, 12);
                ctx.quadraticCurveTo(0, -28, 36, 12);
                ctx.stroke();
            } else if (currentStyle === 'shock') {
                ctx.scale(1.0, openH);
                ctx.fillStyle = '#ffffff';
                ctx.beginPath(); ctx.ellipse(0, 0, 44, 46, 0, 0, Math.PI * 2); ctx.fill();
                ctx.strokeStyle = '#1b1715'; ctx.lineWidth = 6; ctx.stroke();
                // Tiny pinpoint pupil!
                ctx.fillStyle = '#1b1715';
                ctx.beginPath(); ctx.arc(0, 0, 12, 0, Math.PI * 2); ctx.fill();
            } else if (currentStyle === 'cheeky') {
                // Classic PEAK uneven googly eyes!
                const sc = side === 1 ? 1.12 : 0.90;
                ctx.scale(sc, sc * openH);
                ctx.fillStyle = '#ffffff';
                ctx.beginPath(); ctx.ellipse(0, 0, 42, 42, 0, 0, Math.PI * 2); ctx.fill();
                ctx.strokeStyle = '#1b1715'; ctx.lineWidth = 5; ctx.stroke();
                ctx.fillStyle = '#1b1715';
                ctx.beginPath(); ctx.arc(side * 10, side * -8, 22, 0, Math.PI * 2); ctx.fill();
                if (openH > 0.35) {
                    ctx.fillStyle = '#ffffff';
                    ctx.beginPath(); ctx.arc(side * 10 - 7, side * -8 - 7, 7, 0, Math.PI * 2); ctx.fill();
                }
            } else if (currentStyle === 'starry') {
                ctx.scale(1.0, openH);
                ctx.fillStyle = '#1b1715';
                ctx.beginPath(); ctx.ellipse(0, 0, 42, 44, 0, 0, Math.PI * 2); ctx.fill();
                if (openH > 0.35) {
                    ctx.fillStyle = '#ffe566';
                    drawStar(ctx, 0, -2, 5, 28, 12);
                    ctx.fillStyle = '#ffffff';
                    ctx.beginPath(); ctx.arc(-14, -14, 7, 0, Math.PI * 2); ctx.fill();
                }
            } else if (currentStyle === 'joy') {
                ctx.scale(1.0, openH);
                ctx.fillStyle = '#1b1715';
                ctx.beginPath(); ctx.ellipse(0, 0, 38, 42, 0, 0, Math.PI * 2); ctx.fill();
                if (openH > 0.35) {
                    ctx.fillStyle = '#ffffff';
                    ctx.beginPath(); ctx.arc(-12, -13, 12, 0, Math.PI * 2); ctx.fill();
                    ctx.beginPath(); ctx.arc(12, 11, 6, 0, Math.PI * 2); ctx.fill();
                }
            } else {
                // 'happy' (default PEAK cozy :3), 'sleepy', 'angry'
                ctx.scale(1.0, openH);
                ctx.fillStyle = '#ffffff';
                ctx.beginPath(); ctx.ellipse(0, 0, 44, 38, side * -0.06, 0, Math.PI * 2); ctx.fill();
                ctx.fillStyle = '#1b1715';
                const py = currentStyle === 'sleepy' ? 4 : -3;
                ctx.beginPath(); ctx.ellipse(side * -4, py, 34, 30, 0, 0, Math.PI * 2); ctx.fill();
                if (openH > 0.35) {
                    ctx.fillStyle = '#ffffff';
                    ctx.beginPath(); ctx.arc(side * -14, py - 8, 8.5, 0, Math.PI * 2); ctx.fill();
                }
                // Upper eyelid mask (heavier on sleepy, angled on angry)
                ctx.fillStyle = currentSkin;
                ctx.save();
                if (currentStyle === 'angry') ctx.rotate(side * -0.26);
                const lidH = currentStyle === 'sleepy' ? 42 : 30;
                ctx.fillRect(-56, -54, 112, lidH);
                ctx.strokeStyle = '#1b1715';
                ctx.lineWidth = 7;
                ctx.lineCap = 'round';
                ctx.beginPath();
                const ly = -54 + lidH;
                ctx.moveTo(-46, ly + 2);
                ctx.quadraticCurveTo(0, ly + 8, 46, ly - 2);
                ctx.stroke();
                ctx.restore();
            }
            ctx.restore();
        }

        // --- MOUTH ---
        ctx.strokeStyle = '#1e1916';
        ctx.fillStyle = '#1e1916';
        ctx.lineWidth = 10;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        if (currentStyle === 'joy' || currentStyle === 'starry') {
            // Big happy open :D mouth with cute pink tongue
            ctx.beginPath();
            ctx.moveTo(206, 306);
            ctx.quadraticCurveTo(256, 314, 306, 306);
            ctx.quadraticCurveTo(298, 362, 256, 362);
            ctx.quadraticCurveTo(214, 362, 206, 306);
            ctx.fill();
            ctx.fillStyle = '#ff7b8f';
            ctx.beginPath();
            ctx.ellipse(256, 348, 26, 12, 0, 0, Math.PI * 2);
            ctx.fill();
        } else if (currentStyle === 'cheeky') {
            // Straight smile + goofy pink tongue sticking out :P
            ctx.beginPath(); ctx.moveTo(210, 314); ctx.lineTo(302, 314); ctx.stroke();
            ctx.fillStyle = '#ff758f';
            ctx.beginPath();
            ctx.moveTo(258, 316);
            ctx.quadraticCurveTo(292, 316, 290, 346);
            ctx.quadraticCurveTo(274, 368, 256, 348);
            ctx.closePath();
            ctx.fill();
            ctx.lineWidth = 6;
            ctx.stroke();
        } else if (currentStyle === 'sleepy') {
            // Flat slightly wavy tired mouth
            ctx.beginPath();
            ctx.moveTo(222, 324);
            ctx.quadraticCurveTo(240, 316, 256, 324);
            ctx.quadraticCurveTo(272, 332, 290, 324);
            ctx.stroke();
        } else if (currentStyle === 'angry') {
            // Pouty grumpy frown
            ctx.beginPath();
            ctx.moveTo(218, 336);
            ctx.quadraticCurveTo(256, 306, 294, 336);
            ctx.stroke();
        } else if (currentStyle === 'shock') {
            // Little open O mouth
            ctx.fillStyle = '#1e1916';
            ctx.beginPath();
            ctx.ellipse(256, 332, 22, 28, 0, 0, Math.PI * 2);
            ctx.fill();
        } else {
            // Iconic `:3` PEAK cat-smile ('happy' & 'cozy')
            ctx.beginPath();
            ctx.moveTo(212, 314);
            ctx.quadraticCurveTo(234, 342, 256, 316);
            ctx.quadraticCurveTo(278, 342, 300, 314);
            ctx.stroke();
        }

        tex.needsUpdate = true;
    }

    draw(0);

    return {
        texture: tex,
        setSkin(hex) {
            currentSkin = hex || '#ffd447';
            draw(0);
        },
        setStyle(style) {
            currentStyle = style || 'happy';
            draw(0);
        },
        setBlink(blinkAmt) {
            draw(blinkAmt);
        }
    };
}

// Reusable scratch objects (zero GC per frame!)
const _qDelta = new THREE.Quaternion();
const _euler  = new THREE.Euler(0, 0, 0, 'XYZ');

function setBoneOffset(bone, rx, ry, rz) {
    if (!bone || !bone.userData.restQuat) return;
    _euler.set(rx, ry, rz, 'XYZ');
    _qDelta.setFromEuler(_euler);
    bone.quaternion.copy(bone.userData.restQuat).multiply(_qDelta);
}

// Real-Time GPU Cloth Simulation (Zero per-emote work: automatically responds to
// movement speed, jump/fall velY billow, turn sway, and island breeze!)
function attachClothSimShader(mat, clothUniforms) {
    mat.onBeforeCompile = (shader) => {
        shader.uniforms.uClothTime  = clothUniforms.uTime;
        shader.uniforms.uClothMove  = clothUniforms.uMove;
        shader.uniforms.uClothVelY  = clothUniforms.uVelY;
        shader.uniforms.uClothTurn  = clothUniforms.uTurn;
        shader.vertexShader = `
            uniform float uClothTime;
            uniform float uClothMove;
            uniform float uClothVelY;
            uniform float uClothTurn;
        ` + shader.vertexShader;
        shader.vertexShader = shader.vertexShader.replace(
            '#include <begin_vertex>',
            `#include <begin_vertex>
            // Lower hem vertices around the torso/skirt (y < 0.64 and radial < 0.42) billow & flutter;
            // wide Blender wings (|xz| >= 0.42) stay driven purely by Wing_L / Wing_R bones!
            float radial = max(0.001, length(position.xz));
            float wingMask = 1.0 - smoothstep(0.38, 0.46, radial);
            float hemW = clamp((0.64 - position.y) / 0.42, 0.0, 1.0) * wingMask;
            hemW = hemW * hemW;
            float wave = sin(uClothTime * (3.2 + uClothMove * 4.5) + position.x * 7.5 + position.z * 6.0);
            float breeze = (0.012 + uClothMove * 0.028) * wave;
            float trailZ = -uClothMove * 0.055 * hemW;
            float jumpFlare = clamp(-uClothVelY * 0.018, -0.02, 0.08) * hemW;
            transformed.x += (breeze + uClothTurn * 0.045) * hemW + (position.x / radial) * jumpFlare;
            transformed.z += (trailZ + breeze * 0.65) * hemW + (position.z / radial) * jumpFlare;
            transformed.y += abs(jumpFlare) * 0.35 * hemW;
            `
        );
    };
    mat.customProgramCacheKey = () => 'tidehop_cloth_sim_v2';
    mat.needsUpdate = true;
}

function applyConfigToInstance(rig, rawCfg = {}) {
    rig.cfg = Object.assign({}, rig.cfg, rawCfg || {});
    if (!rig.ready) return;

    const col        = rig.cfg.skinColor   || '#ffd447';
    const face       = rig.cfg.faceStyle   || 'happy';
    const topType    = rig.cfg.outfitType  || 'none';
    const topCol     = rig.cfg.outfitColor || '#f5f7f2';
    const accCol     = rig.cfg.accentColor || '#2e7d32';
    const lowerType  = rig.cfg.lowerType   || 'none';
    const lowerCol   = rig.cfg.lowerColor  || '#2e6b34';
    const shoeType   = rig.cfg.shoeType    || 'none';
    const shoeCol    = rig.cfg.shoeColor   || '#5c3d2e';
    const hatType    = rig.cfg.hatType     || 'none';

    const m = rig.materials;
    if (m.Mat_Char_Skin)        m.Mat_Char_Skin.color.set(col);
    if (m.Mat_Cloth_Top)        m.Mat_Cloth_Top.color.set(topCol);
    if (m.Mat_Cloth_TopDark)    m.Mat_Cloth_TopDark.color.set(topCol).multiplyScalar(0.72);
    if (m.Mat_Cloth_Accent)     m.Mat_Cloth_Accent.color.set(accCol);
    if (m.Mat_Cloth_Lower)      m.Mat_Cloth_Lower.color.set(lowerCol);
    if (m.Mat_Cloth_LowerDark)  m.Mat_Cloth_LowerDark.color.set(lowerCol).multiplyScalar(0.70);
    if (m.Mat_Cloth_Shoe)       m.Mat_Cloth_Shoe.color.set(shoeCol);

    if (rig.facePainter) {
        rig.facePainter.setSkin(col);
        rig.facePainter.setStyle(face);
    }

    const isSeraphimTop = (topType === 'seraphim_gold');
    const isAbyssalTop  = (topType === 'abyssal_void');
    rig.hasAnySeraphim = isSeraphimTop || lowerType === 'seraphim_greaves' || shoeType === 'seraphim_boots' || hatType === 'seraphim_crown';
    rig.hasAnyAbyssal  = isAbyssalTop  || lowerType === 'abyssal_greaves'  || shoeType === 'abyssal_boots'  || hatType === 'abyssal_horns';

    // Toggle all 48 Blender-modeled wardrobe meshes (40 standard + 8 Admin Mythic sculpted items!)
    for (const entry of rig.wardrobeMeshes) {
        if (entry.slot === 'top')        entry.obj.visible = (entry.id === topType);
        else if (entry.slot === 'lower') entry.obj.visible = (entry.id === lowerType);
        else if (entry.slot === 'shoe')  entry.obj.visible = (entry.id === shoeType);
        else if (entry.slot === 'hat')   entry.obj.visible = (entry.id === hatType);
    }

    // Toggle ambient particle auras for the 2 Blender-sculpted Admin Mythic sets!
    if (rig.mythicSeraphim) rig.mythicSeraphim.root.visible = rig.hasAnySeraphim;
    if (rig.mythicAbyssal)  rig.mythicAbyssal.root.visible  = rig.hasAnyAbyssal;
}

function attachTemplate(rig, gltf) {
    const clone = SkeletonUtils.clone(gltf.scene);
    // Blender -Y front -> glTF +Z -> rotate PI so character faces -Z (Three.js forward!)
    clone.rotation.y = Math.PI;

    const matMap = {};
    const clothMatMap = {};
    const bones = {};
    const wardrobeMeshes = [];
    const skinCol = rig.cfg.skinColor || '#ffd447';
    rig.facePainter = createFacePainter(skinCol, rig.cfg.faceStyle || 'happy');

    clone.traverse((obj) => {
        if (obj.isBone) {
            bones[obj.name] = obj;
            obj.userData.restQuat = obj.quaternion.clone();
            obj.userData.restPos  = obj.position.clone();
        }
        if (obj.isMesh) {
            obj.receiveShadow = true;
            obj.frustumCulled = false; // SkinnedMesh bounding box safety

            // Detect wardrobe slot & cloth-sim flag from Blender object OR parent group name!
            // (glTF splits multi-material meshes into child primitives like TOP_scout_shirt_1 under TOP_scout_shirt)
            const rawNm = (obj.parent && /^(CLOTH_)?(TOP|LOW|SHOE|HAT)_/.test(obj.parent.name || ''))
                ? obj.parent.name
                : (obj.name || '');
            const isCloth = rawNm.startsWith('CLOTH_');
            let cleanNm = isCloth ? rawNm.slice(6) : rawNm;
            // Strip glTF primitive suffix (_1, _2, _3) if present on mesh name itself
            cleanNm = cleanNm.replace(/_\d+$/, '');
            let slot = null, id = null;
            if (cleanNm.startsWith('TOP_'))       { slot = 'top';   id = cleanNm.slice(4); }
            else if (cleanNm.startsWith('LOW_'))  { slot = 'lower'; id = cleanNm.slice(4); }
            else if (cleanNm.startsWith('SHOE_')) { slot = 'shoe';  id = cleanNm.slice(5); }
            else if (cleanNm.startsWith('HAT_'))  { slot = 'hat';   id = cleanNm.slice(4); }
            // Only base body & head cast shadows (saves 90% SkinnedMesh shadow-pass GPU time for 200+ FPS!)
            obj.castShadow = !slot;
            if (slot) {
                wardrobeMeshes.push({ slot, id, obj, isCloth });
            }

            // Clone materials per rig (and clone with GPU cloth-sim shader for CLOTH_* meshes!)
            const processMat = (orig) => {
                if (!orig) return orig;
                const key = orig.name || orig.uuid;
                if (isCloth) {
                    if (!clothMatMap[key]) {
                        const cm = orig.clone();
                        attachClothSimShader(cm, rig.clothUniforms);
                        clothMatMap[key] = cm;
                    }
                    return clothMatMap[key];
                }
                if (!matMap[key]) {
                    const clonedMat = orig.clone();
                    if (key === 'Mat_Char_Face') {
                        clonedMat.color.set('#ffffff');
                        clonedMat.map = rig.facePainter.texture;
                        clonedMat.needsUpdate = true;
                    }
                    matMap[key] = clonedMat;
                }
                return matMap[key];
            };

            if (Array.isArray(obj.material)) {
                obj.material = obj.material.map(processMat);
            } else if (obj.material) {
                obj.material = processMat(obj.material);
            }
        }
    });

    // Link cloth-sim materials to receive the same live recoloring as base wardrobe materials!
    const origApply = rig.applyConfig;
    rig.clothMaterials = clothMatMap;
    rig.wardrobeMeshes = wardrobeMeshes;
    rig.bodyVis.add(clone);
    rig.modelRoot = clone;
    rig.materials = matMap;
    rig.bones = bones;

    // Attach a gleaming 3D Temporary Champion Crown on the Head bone (shown for Skribble winners!)
    if (bones.Head) {
        const crownGrp = new THREE.Group();
        crownGrp.name = 'TempChampionCrown';
        const goldMat = new THREE.MeshStandardMaterial({
            color: '#ffd447', roughness: 0.24, metalness: 0.72,
            emissive: '#ffaa11', emissiveIntensity: 0.28
        });
        const gemMat = new THREE.MeshStandardMaterial({ color: '#e63946', roughness: 0.2, metalness: 0.1, emissive: '#ff4d6d', emissiveIntensity: 0.35 });
        const band = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.132, 0.068, 16), goldMat);
        crownGrp.add(band);
        for (let k = 0; k < 5; k++) {
            const ang = (k / 5) * Math.PI * 2;
            const tip = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.085, 4), goldMat);
            tip.position.set(Math.cos(ang) * 0.132, 0.068, Math.sin(ang) * 0.132);
            crownGrp.add(tip);
            const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.018, 0), gemMat);
            gem.position.set(Math.cos(ang) * 0.146, 0.0, Math.sin(ang) * 0.146);
            crownGrp.add(gem);
        }
        crownGrp.position.set(0, 0.44, 0);
        crownGrp.visible = Boolean(rig.hasTempCrown);
        bones.Head.add(crownGrp);
        rig.crownMesh = crownGrp;
    }

    // --- BLENDER GLTF EMOTE ANIMATION MIXER (All 8 NLA AnimationClips!) ---
    rig.mixer = new THREE.AnimationMixer(clone);
    rig.emoteActions = {};
    rig.activeEmote = '';
    for (const clip of (gltf.animations || [])) {
        if (clip && clip.name && clip.name.startsWith('Emote_')) {
            const emId = clip.name.slice(6);
            const act = rig.mixer.clipAction(clip);
            act.setLoop(THREE.LoopRepeat, Infinity);
            rig.emoteActions[emId] = act;
        }
    }

    // --- AMBIENT PARTICLE AURAS FOR BLENDER-SCULPTED ADMIN MYTHIC OUTFITS ---
    // (Wings, halo, robes, collars & spikes are real sculpted Blender meshes inside islander_character.glb!)
    if (bones.Spine) {
        // 1) Radiant Seraphim: Rising Golden Celestial Light Motes
        const serRoot = new THREE.Group();
        serRoot.visible = false;
        const serCount = 22;
        const serPos = new Float32Array(serCount * 3);
        const serSeeds = [];
        for (let i = 0; i < serCount; i++) {
            const ang = Math.random() * Math.PI * 2;
            const rad = 0.30 + Math.random() * 0.55;
            serSeeds.push({ ang, rad, y: Math.random() * 1.25, sp: 0.45 + Math.random() * 0.48 });
        }
        const serGeo = new THREE.BufferGeometry();
        serGeo.setAttribute('position', new THREE.BufferAttribute(serPos, 3));
        const serPtsMat = new THREE.PointsMaterial({ color: '#ffe580', size: 0.085, transparent: true, opacity: 0.92, depthWrite: false });
        const serPts = new THREE.Points(serGeo, serPtsMat);
        serRoot.add(serPts);
        bones.Spine.add(serRoot);
        rig.mythicSeraphim = { root: serRoot, geo: serGeo, mat: serPtsMat, seeds: serSeeds };

        // 2) Abyssal Wraith: Dark-Purple & Obsidian-Ash Withering Body Dissolve Effect!
        const abRoot = new THREE.Group();
        abRoot.visible = false;
        const abCount = 32;
        const abPos = new Float32Array(abCount * 3);
        const abSeeds = [];
        for (let i = 0; i < abCount; i++) {
            const ang = Math.random() * Math.PI * 2;
            const rad = 0.14 + Math.random() * 0.38;
            abSeeds.push({ ang, rad, life: Math.random(), sp: 0.52 + Math.random() * 0.68, dir: (i % 2 === 0 ? 1 : -1) });
        }
        const abGeo = new THREE.BufferGeometry();
        abGeo.setAttribute('position', new THREE.BufferAttribute(abPos, 3));
        const abPts = new THREE.Points(abGeo, new THREE.PointsMaterial({ color: '#a855f7', size: 0.095, transparent: true, opacity: 0.88, depthWrite: false }));
        const abAshGeo = new THREE.BufferGeometry();
        abAshGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(abCount * 3), 3));
        const abAshPts = new THREE.Points(abAshGeo, new THREE.PointsMaterial({ color: '#12081a', size: 0.125, transparent: true, opacity: 0.82, depthWrite: false }));
        abRoot.add(abPts, abAshPts);
        bones.Spine.add(abRoot);
        rig.mythicAbyssal = { root: abRoot, geo: abGeo, ashGeo: abAshGeo, seeds: abSeeds };
    }

    rig.ready = true;
    applyConfigToInstance(rig, rig.cfg);
    // Sync initial cloth-sim material colors too
    for (const k of Object.keys(clothMatMap)) {
        if (matMap[k]) clothMatMap[k].color.copy(matMap[k].color);
    }
}

export function createCharacterRig(rawCfg = {}) {
    const group = new THREE.Group();
    const bodyVis = new THREE.Group();
    group.add(bodyVis);

    const rig = {
        group,
        bodyVis,
        modelRoot: null,
        facePainter: null,
        materials: {},
        clothMaterials: {},
        wardrobeMeshes: [],
        clothUniforms: {
            uTime: { value: 0 },
            uMove: { value: 0 },
            uVelY: { value: 0 },
            uTurn: { value: 0 }
        },
        bones: {},
        cfg: Object.assign({
            skinColor: '#ffd447',
            outfitType: 'scout_shirt',
            outfitColor: '#f5f7f2',
            accentColor: '#2e7d32',
            lowerType: 'scout_shorts',
            lowerColor: '#2e6b34',
            shoeType: 'sneakers',
            shoeColor: '#5c3d2e',
            hatType: 'chef_hat',
            faceStyle: 'happy'
        }, rawCfg || {}),
        ready: false,
        hasTempCrown: false,
        crownMesh: null,
        setTempCrown(active) {
            this.hasTempCrown = Boolean(active);
            if (this.crownMesh) this.crownMesh.visible = this.hasTempCrown;
        },
        // Smooth animation state & spring channels
        blinkTimer: 1.6 + Math.random() * 2.8,
        blinkPhase: 0,
        moveBlend: 0,
        jogBlend: 0,
        prevYaw: null,
        turnLean: 0,
        wasOnGround: true,
        landImpact: 0,
        jumpLead: 1, // +1 = Left leg leads jump, -1 = Right leg leads jump (natural asymmetry!)
        // Smoothed pose state (prevents any jerky transitions between Idle/Walk/Jump/Sit/Swim!)
        p: {
            hipX: 0, hipY: 0, hipRx: 0, hipRy: 0, hipRz: 0,
            spRx: 0, spRy: 0, spRz: 0,
            hdRx: 0, hdRy: 0, hdRz: 0,
            uaLDown: -1.16, uaLSwing: 0, faLBend: 0.22,
            uaRDown: -1.16, uaRSwing: 0, faRBend: -0.22,
            thL: 0, thR: 0, thLSplay: 0, thRSplay: 0,
            shL: 0, shR: 0,
            ftL: 0, ftR: 0
        },
        applyConfig(nextCfg) {
            applyConfigToInstance(rig, nextCfg);
            if (rig.clothMaterials && rig.materials) {
                for (const k of Object.keys(rig.clothMaterials)) {
                    if (rig.materials[k]) rig.clothMaterials[k].color.copy(rig.materials[k].color);
                }
            }
        }
    };

    if (cachedGltf) {
        attachTemplate(rig, cachedGltf);
    } else {
        ensureTemplateLoaded().then((g) => attachTemplate(rig, g)).catch(() => {});
    }

    return rig;
}

export function updateCharacterRig(rig, state, dt, t) {
    if (!rig || !rig.ready) return;

    // 1. Silky smooth eye blinking on the flush PEAK face texture!
    rig.blinkTimer -= dt;
    if (rig.blinkTimer <= 0 && rig.blinkPhase <= 0) {
        rig.blinkPhase = 0.16;
        rig.blinkTimer = 2.4 + Math.random() * 3.2;
    }
    if (rig.facePainter) {
        if (rig.blinkPhase > 0) {
            rig.blinkPhase = Math.max(0, rig.blinkPhase - dt);
            const blinkAmt = Math.sin((rig.blinkPhase / 0.16) * Math.PI);
            rig.facePainter.setBlink(blinkAmt);
        } else {
            rig.facePainter.setBlink(0);
        }
    }

    const b = rig.bones;
    if (!b.Hips || !b.Spine || !b.Head) return;

    const {
        isMoving, isJogging, onGround, inWater, seated, seatKind, flying,
        walkPhase, velY = 0, lookYaw = 0, lookPitch = 0, emote = ''
    } = state;
    const damp = (cur, tgt, spd) => cur + (tgt - cur) * Math.min(1, dt * spd);
    const p = rig.p;

    // Natural Procedural Head & Upper-Spine Look-At (Tracks camera sideways/up-down without rotating body!)
    // If the camera orbits behind the player (>125 deg) to look at their face, softly relax back to center
    // instead of twisting the neck unnaturally like an owl!
    const absLook = Math.abs(lookYaw);
    let effLookYaw = 0;
    if (absLook < 2.2) {
        const backFade = absLook > 1.55 ? Math.max(0, 1.0 - (absLook - 1.55) / 0.65) : 1.0;
        effLookYaw = Math.max(-1.10, Math.min(1.10, lookYaw)) * backFade;
    }
    const effLookPitch = Math.max(-0.42, Math.min(0.42, lookPitch * 0.72));
    // Natural spine participation: torso gently turns ~28% with big sideways glances!
    const spineLookYaw = effLookYaw * 0.28;
    const headLookYaw  = effLookYaw * 0.72;
    const headLookRoll = -effLookYaw * 0.08; // subtle cute head tilt when glancing sideways!

    // Detect takeoff (pick natural lead leg from walk stride or alternate!) & landing impact!
    if (!onGround && rig.wasOnGround && !seated && !flying) {
        if (isMoving) {
            rig.jumpLead = (Math.cos(walkPhase) >= 0) ? 1 : -1;
        } else {
            rig.jumpLead = -rig.jumpLead;
        }
    }
    if (onGround && !rig.wasOnGround && !seated && !flying) {
        rig.landImpact = 1.0;
    }
    rig.wasOnGround = onGround;
    rig.landImpact = Math.max(0, rig.landImpact - dt * 5.2);

    // Smooth locomotion & turn-banking blends
    const targetMove = (isMoving && onGround && !seated && !flying && !inWater) ? 1.0 : 0.0;
    const targetJog  = (targetMove > 0.5 && isJogging) ? 1.0 : 0.0;
    rig.moveBlend = damp(rig.moveBlend, targetMove, 11);
    rig.jogBlend  = damp(rig.jogBlend,  targetJog,  9);

    const curYaw = rig.group.rotation.y;
    if (rig.prevYaw === null) rig.prevYaw = curYaw;
    let dYaw = curYaw - rig.prevYaw;
    while (dYaw > Math.PI) dYaw -= Math.PI * 2;
    while (dYaw < -Math.PI) dYaw += Math.PI * 2;
    rig.prevYaw = curYaw;
    const yawRate = Math.max(-1.0, Math.min(1.0, (dYaw / Math.max(dt, 0.008)) * 0.12));
    rig.turnLean = damp(rig.turnLean, yawRate, 8);

    // Compute target pose angles for current state
    let tHipX = 0, tHipY = 0, tHipRx = 0, tHipRy = 0, tHipRz = 0;
    let tSpRx = 0, tSpRy = 0, tSpRz = 0;
    let tHdRx = 0, tHdRy = 0, tHdRz = 0;
    let tUaLDown = -1.16, tUaLSwing = 0, tFaLBend = 0.22;
    let tUaRDown = -1.16, tUaRSwing = 0, tFaRBend = -0.22;
    let tThL = 0, tThR = 0, tThLSplay = 0, tThRSplay = 0;
    let tShL = 0, tShR = 0, tFtL = 0, tFtR = 0;

    if (seated) {
        // --- CONTEXT-AWARE NATURAL SITTING POSES (Table / Lounge / Ground / Bench!) ---
        const br = Math.sin(t * 2.0);
        const fSw = Math.sin(t * 1.55) * 0.08;

        if (seatKind === 'table') {
            // TABLE SIT: Leans comfortably forward over the table with arms resting on tabletop!
            tHipY = -0.34;
            tHipRx = 0.08;
            tSpRx = 0.24 + br * 0.022;
            tSpRy = spineLookYaw;
            tSpRz = Math.sin(t * 0.9) * 0.02;

            tThL = -1.46; tThR = -1.46;
            tThLSplay = -0.10; tThRSplay = 0.10;
            tShL = 1.44 + fSw * 0.5; tShR = 1.44 - fSw * 0.5;
            tFtL = 0.14; tFtR = 0.14;

            // Elbows & forearms naturally resting forward on the game table!
            tUaLDown = -0.82; tUaLSwing =  0.46; tFaLBend =  0.86;
            tUaRDown = -0.82; tUaRSwing = -0.46; tFaRBend = -0.86;

            tHdRx = -0.06 + effLookPitch * 0.8 + br * 0.02;
            tHdRy = headLookYaw;
            tHdRz = headLookRoll;
        } else if (seatKind === 'lounge') {
            // BEACH LOUNGE CHAIR: Relaxed recline, legs stretched out along cushion!
            tHipY = -0.34;
            tHipRx = -0.22;
            tSpRx = -0.28 + br * 0.02;
            tSpRy = spineLookYaw * 0.7;
            tSpRz = 0;

            tThL = -1.14; tThR = -1.18;
            tThLSplay = -0.12; tThRSplay = 0.12;
            tShL = 0.34 + fSw * 0.4; tShR = 0.42 - fSw * 0.4;
            tFtL = 0.28; tFtR = 0.24;

            tUaLDown = -1.12; tUaLSwing = -0.08; tFaLBend =  0.24;
            tUaRDown = -1.12; tUaRSwing =  0.08; tFaRBend = -0.24;

            tHdRx = 0.24 + effLookPitch * 0.7 + br * 0.02;
            tHdRy = headLookYaw;
            tHdRz = headLookRoll;
        } else if (seatKind === 'ground') {
            // PICNIC BLANKET: Cozy relaxed ground / cross-legged sit!
            tHipY = -0.38;
            tHipRx = -0.05;
            tSpRx = 0.10 + br * 0.025;
            tSpRy = spineLookYaw;
            tSpRz = Math.sin(t * 0.95) * 0.025;

            tThL = -1.36; tThR = -1.36;
            tThLSplay = -0.44; tThRSplay = 0.44;
            tShL = 1.65; tShR = 1.65;
            tFtL = 0.25; tFtR = 0.25;

            tUaLDown = -1.16; tUaLSwing =  0.22; tFaLBend =  0.48;
            tUaRDown = -1.16; tUaRSwing = -0.22; tFaRBend = -0.48;

            tHdRx = effLookPitch * 0.8 + br * 0.02;
            tHdRy = headLookYaw;
            tHdRz = headLookRoll;
        } else {
            // BENCH / CAMPFIRE LOG / OVERLOOK: Cozy sit with legs dangling & swinging off front edge!
            tHipY = -0.34;
            tHipRx = -0.06;
            tSpRx = 0.07 + br * 0.022;
            tSpRy = spineLookYaw;
            tSpRz = Math.sin(t * 0.95) * 0.025;

            tThL = -1.46; tThR = -1.46;
            tThLSplay = -0.10; tThRSplay = 0.10;
            tShL = 1.48 + fSw; tShR = 1.48 - fSw;
            tFtL = 0.18; tFtR = 0.18;

            tUaLDown = -1.26; tUaLSwing =  0.12; tFaLBend =  0.42;
            tUaRDown = -1.26; tUaRSwing = -0.12; tFaRBend = -0.42;

            tHdRx = -0.02 + effLookPitch * 0.85 + br * 0.02;
            tHdRy = headLookYaw;
            tHdRz = headLookRoll + Math.sin(t * 1.05) * 0.03;
        }
    } else if (emote && !isMoving && !flying && onGround) {
        // --- 8 EXPRESSIVE SKELETAL EMOTES (Auto-compatible with all 40 clothes + GPU cloth sim!) ---
        if (emote === 'wave') {
            const wv = Math.sin(t * 11.0);
            tSpRz = -0.10;
            tHdRz = 0.14 + wv * 0.05;
            tHdRy = headLookYaw * 0.6;
            tUaRDown = 1.15; tUaRSwing = 0.35 + wv * 0.32; tFaRBend = -0.55 - wv * 0.42;
            tUaLDown = -1.16; tUaLSwing = 0.08; tFaLBend = 0.25;
        } else if (emote === 'dance') {
            const beat = t * 8.2;
            const s1 = Math.sin(beat), c1 = Math.cos(beat), s2 = Math.sin(beat * 2.0);
            tHipX = s1 * 0.09;
            tHipY = -Math.abs(s1) * 0.11;
            tHipRy = s1 * 0.26;
            tSpRz = -s1 * 0.16;
            tSpRy = -s1 * 0.22;
            tHdRz = s1 * 0.14;
            tHdRx = s2 * 0.08;
            tThL = -0.25 - Math.max(0, s1) * 0.45; tShL = 0.35 + Math.max(0, s1) * 0.65;
            tThR = -0.25 - Math.max(0, -s1) * 0.45; tShR = 0.35 + Math.max(0, -s1) * 0.65;
            tUaLDown = -0.2 + c1 * 0.55; tUaLSwing = 0.45; tFaLBend = 0.95 + s1 * 0.35;
            tUaRDown = -0.2 - c1 * 0.55; tUaRSwing = -0.45; tFaRBend = -0.95 + s1 * 0.35;
        } else if (emote === 'cheer') {
            const hop = Math.abs(Math.sin(t * 7.5));
            tHipY = hop * 0.16;
            tSpRx = -0.14;
            tHdRx = -0.22;
            tUaLDown = 1.25 + Math.sin(t * 15) * 0.14; tUaLSwing = 0.18; tFaLBend = 0.30;
            tUaRDown = 1.25 - Math.sin(t * 15) * 0.14; tUaRSwing = -0.18; tFaRBend = -0.30;
            tThL = -hop * 0.28; tShL = hop * 0.52;
            tThR = -hop * 0.28; tShR = hop * 0.52;
        } else if (emote === 'clap') {
            const cl = Math.abs(Math.sin(t * 11.5));
            tHipY = -cl * 0.03;
            tHdRx = cl * 0.09;
            tUaLDown = -0.58; tUaLSwing = 0.72 - cl * 0.26; tFaLBend = 1.15 - cl * 0.28;
            tUaRDown = -0.58; tUaRSwing = -0.72 + cl * 0.26; tFaRBend = -1.15 + cl * 0.28;
        } else if (emote === 'spin') {
            tHipRy = (t * 5.2) % (Math.PI * 2);
            tHipY = Math.sin(t * 5.2) * 0.05;
            tUaLDown = -0.12; tUaLSwing = -0.15; tFaLBend = 0.28;
            tUaRDown = -0.12; tUaRSwing =  0.15; tFaRBend = -0.28;
            tHdRz = 0.12;
        } else if (emote === 'shrug') {
            const sh = 0.5 + 0.5 * Math.sin(t * 3.5);
            tSpRx = -0.05;
            tHdRz = 0.22;
            tUaLDown = -0.52 + sh * 0.24; tUaLSwing = -0.18; tFaLBend = 1.28;
            tUaRDown = -0.52 + sh * 0.24; tUaRSwing =  0.18; tFaRBend = -1.28;
        } else if (emote === 'bow') {
            tHipRx = 0.22;
            tSpRx = 0.72;
            tHdRx = 0.25;
            tUaLDown = -0.95; tUaLSwing = 0.65; tFaLBend = 1.10;
            tUaRDown = -1.12; tUaRSwing = -0.35; tFaRBend = -0.25;
        } else if (emote === 'float') {
            tHipY = 0.34 + Math.sin(t * 2.4) * 0.08;
            tSpRx = 0.04;
            tThL = -1.28; tThR = -1.28;
            tThLSplay = -0.52; tThRSplay = 0.52;
            tShL = 1.65; tShR = 1.65;
            tUaLDown = -0.95; tUaLSwing = 0.28; tFaLBend = 0.92;
            tUaRDown = -0.95; tUaRSwing = -0.28; tFaRBend = -0.92;
            tHdRx = 0.08 + Math.sin(t * 1.4) * 0.04;
        }
    } else if (flying) {
        // --- JOYFUL GLIDE / FLY POSE ---
        tHipY = Math.sin(t * 3.4) * 0.07;
        tHipRx = isMoving ? 0.38 : 0.10;
        tHipRz = -rig.turnLean * 0.30;
        tSpRx = isMoving ? 0.16 : 0.04;

        tUaLDown = -0.15 + Math.sin(t * 4.8) * 0.12; tUaLSwing = 0.10; tFaLBend = 0.25;
        tUaRDown = -0.15 + Math.sin(t * 4.8) * 0.12; tUaRSwing = -0.10; tFaRBend = -0.25;

        tThL = 0.22 + Math.sin(t * 3.8) * 0.10;
        tThR = 0.40 - Math.sin(t * 3.8) * 0.10;
        tShL = 0.55; tShR = 0.72;
        tFtL = 0.35; tFtR = 0.35;

        tHdRx = -0.26;
        tHdRy = -rig.turnLean * 0.28;
    } else if (!onGround) {
        // --- NATURAL ASYMMETRIC JUMP ARC (Takeoff Push-off -> Apex Tuck -> Staggered Landing Reach!) ---
        // Based on Animation Mentor / Animator's Survival Kit jump mechanics:
        //   - Continuous blend on velY (zero abrupt snap!)
        //   - Diagonal opposition (Lead leg + Opposite arm drive upward!)
        //   - Staggered leg break-off & staggered landing reach
        const L = rig.jumpLead; // +1 = Left leg leads, -1 = Right leg leads
        const airU = Math.max(-1.0, Math.min(1.0, velY / 6.8));
        const rise = Math.max(0.0, airU);          // 1 at launch -> 0 at apex
        const fall = Math.max(0.0, -airU);         // 0 at apex -> 1 falling fast
        const apex = 1.0 - Math.abs(airU);         // 1 right at peak hang-time

        // Dynamic line of action: slight arch on takeoff, subtle forward lean as landing approaches
        tHipRx = -0.07 * rise + 0.08 * fall;
        tHipRy =  L * (0.14 * rise + 0.08 * apex + 0.06 * fall);
        tHipRz = -rig.turnLean * 0.18 + L * 0.04 * apex;
        tSpRx  = -0.05 * rise + 0.04 * apex + 0.10 * fall;
        tSpRy  = -L * (0.16 * rise + 0.10 * apex + 0.06 * fall); // counter-twist against hips!

        // Asymmetric Legs:
        //   Lead leg: drives forward/up on takeoff -> tucks nicely at apex -> reaches forward/down to land first!
        //   Trail leg: extends behind on push-off -> trails lower at apex -> lags slightly behind for staggered landing!
        const leadThigh  = -0.58 * rise - 0.50 * apex - 0.34 * fall;
        const leadShin   =  0.66 * rise + 0.88 * apex + 0.22 * fall;
        const leadFoot   =  0.22 * rise + 0.14 * apex - 0.12 * fall; // heel prepares to catch landing!

        const trailThigh =  0.28 * rise + 0.08 * apex + 0.08 * fall;
        const trailShin  =  0.20 * rise + 0.62 * apex + 0.52 * fall;
        const trailFoot  =  0.42 * rise + 0.28 * apex + 0.24 * fall; // toe pushes off cleanly!

        if (L > 0) {
            tThL = leadThigh;  tShL = leadShin;  tFtL = leadFoot;
            tThR = trailThigh; tShR = trailShin; tFtR = trailFoot;
        } else {
            tThR = leadThigh;  tShR = leadShin;  tFtR = leadFoot;
            tThL = trailThigh; tShL = trailShin; tFtL = trailFoot;
        }
        tThLSplay = -0.05; tThRSplay = 0.05;

        // Diagonal Opposition Arms:
        //   Opposite arm to lead leg drives UP & FORWARD on takeoff, floats higher at apex;
        //   Same-side arm trails back slightly on takeoff, opens out for balance while falling!
        const oppDown   = -0.66 * rise - 0.54 * apex - 0.42 * fall;
        const oppSwing  =  0.46 * rise + 0.22 * apex + 0.08 * fall;
        const oppElbow  =  0.62 * rise + 0.48 * apex + 0.32 * fall;

        const sameDown  = -0.90 * rise - 0.68 * apex - 0.48 * fall;
        const sameSwing = -0.24 * rise - 0.08 * apex - 0.10 * fall;
        const sameElbow =  0.38 * rise + 0.34 * apex + 0.28 * fall;

        if (L > 0) {
            // Left leg leads -> Right arm is diagonal opposite!
            tUaRDown = oppDown;  tUaRSwing = -oppSwing;  tFaRBend = -oppElbow;
            tUaLDown = sameDown; tUaLSwing =  sameSwing; tFaLBend =  sameElbow;
        } else {
            // Right leg leads -> Left arm is diagonal opposite!
            tUaLDown = oppDown;  tUaLSwing =  oppSwing;  tFaLBend =  oppElbow;
            tUaRDown = sameDown; tUaRSwing = -sameSwing; tFaRBend = -sameElbow;
        }

        // Head looks slightly up on takeoff, anticipates ground on fall
        tHdRx = -0.10 * rise + 0.02 * apex + 0.10 * fall;
        tHdRy = -rig.turnLean * 0.24;
        tHdRz =  L * 0.04 * apex;
    } else if (inWater) {
        // --- COZY SWIM / WADE PADDLE ---
        const sw = Math.sin(t * (isMoving ? 6.8 : 2.5));
        tHipY = Math.sin(t * 3.0) * 0.04;
        tHipRx = isMoving ? 0.26 : 0.05;
        tHipRz = sw * (isMoving ? 0.09 : 0.03);
        tSpRx  = isMoving ? 0.16 : 0.04;
        tSpRy  = sw * (isMoving ? 0.18 : 0.04);

        tUaLDown = -0.65; tUaLSwing = 0.75 + sw * (isMoving ? 0.60 : 0.14); tFaLBend = 0.60;
        tUaRDown = -0.65; tUaRSwing = -0.75 + sw * (isMoving ? 0.60 : 0.14); tFaRBend = -0.60;

        tThL =  sw * (isMoving ? 0.52 : 0.12);
        tThR = -sw * (isMoving ? 0.52 : 0.12);
        tShL = 0.45 + Math.max(0, sw) * 0.42;
        tShR = 0.45 + Math.max(0, -sw) * 0.42;
        tFtL = 0.30; tFtR = 0.30;

        tHdRx = -0.16;
        tHdRy = -rig.turnLean * 0.25;
    } else {
        // --- TRUE 4-KEY-POSE WALK & RUN CYCLE (Contact -> Down -> Passing -> Up!) ---
        // Phase: 0 = L Contact, PI/4 = L Down, PI/2 = L Passing, 3PI/4 = L Up, PI = R Contact
        const mb = rig.moveBlend;
        const jb = rig.jogBlend;
        const idleAmt = 1.0 - mb;

        const ph = walkPhase;
        const c  = Math.cos(ph);          // +1 at L Contact, -1 at R Contact
        const s  = Math.sin(ph);          // +1 at L Passing, -1 at R Passing
        const s2 = Math.sin(ph * 2.0);    // +1 at Down (lowest), -1 at Up (highest)!
        const br = Math.sin(t * 2.1);

        // Staggered asymmetric landing cushion (lead leg absorbs slightly more impact!)
        const landDip = rig.landImpact * 0.11;
        const L = rig.jumpLead;

        // 1. Pelvis: LOWEST at Down pose (-s2), HIGHEST at Up pose, lateral weight shift over supporting foot!
        const bobAmp = 0.032 + jb * 0.042;
        tHipX  = -s * (0.024 + jb * 0.012) * mb; // subtle lateral shift over stance leg!
        tHipY  = (-s2 * bobAmp + jb * 0.022) * mb + br * 0.012 * idleAmt - landDip;
        tHipRx = (0.04 + jb * 0.10) * mb + landDip * 0.45;
        tHipRy =  c * (0.14 + jb * 0.08) * mb;   // hips face slightly toward forward contact leg!
        tHipRz =  s * (0.055 + jb * 0.03) * mb - rig.turnLean * 0.18 * mb + Math.sin(t * 1.1) * 0.015 * idleAmt;

        // 2. Spine: Overlapping action (lags hips by -0.25 rad) + counter-twist + subtle look-at twist + forward run lean!
        const cSp = Math.cos(ph - 0.25);
        tSpRx  = (0.06 + jb * 0.16) * mb + br * 0.020 * idleAmt + landDip * 0.65;
        tSpRy  = -cSp * (0.18 + jb * 0.11) * mb + spineLookYaw * (0.55 + 0.45 * idleAmt);
        tSpRz  = -s * (0.04 + jb * 0.02) * mb;

        // 3. Articulated Legs (Micro-bent stance knee, deep Passing-pose knee tuck, heel-strike -> toe-off!)
        const strideAmp = 0.52 + jb * 0.36;
        // Left leg phase = ph; Right leg phase = ph + PI
        const thLBase = -c * strideAmp * mb;
        const thRBase =  c * strideAmp * mb;

        // Knee bend:
        //   - Micro-bend (0.08) at Contact (never hyper-extended!)
        //   - Weight absorption bend (+0.26) at Down (c > 0 && s > 0)
        //   - Deep tucked fold (+0.95 walk / +1.40 run) at Passing (swing-through: s < 0 for L, s > 0 for R!)
        const kLPass = Math.max(0, -s) * (0.95 + jb * 0.48);
        const kRPass = Math.max(0,  s) * (0.95 + jb * 0.48);
        const kLDown = Math.max(0,  s2) * Math.max(0,  c) * (0.24 + jb * 0.22);
        const kRDown = Math.max(0,  s2) * Math.max(0, -c) * (0.24 + jb * 0.22);

        // Staggered landing knee absorption (lead leg bends slightly more on touchdown)
        const landL = landDip * (L > 0 ? 3.2 : 2.2);
        const landR = landDip * (L < 0 ? 3.2 : 2.2);

        tThL = thLBase - landDip * (L > 0 ? 1.7 : 1.1);
        tThR = thRBase - landDip * (L < 0 ? 1.7 : 1.1);
        tShL = (0.08 + kLPass + kLDown) * mb + landL;
        tShR = (0.08 + kRPass + kRDown) * mb + landR;

        // Foot pitch: Heel-strike (toe up -0.20) at Contact -> flat at Down -> Toe push-off (+0.38) at Up!
        tFtL = (-Math.max(0,  c) * 0.20 + Math.max(0, -c) * (0.34 + jb * 0.16) - kLPass * 0.18) * mb;
        tFtR = (-Math.max(0, -c) * 0.20 + Math.max(0,  c) * (0.34 + jb * 0.16) - kRPass * 0.18) * mb;

        // 4. Articulated Arms: Opposite to legs + overlapping forearm/elbow drag (-0.35 rad lag!)
        const armAmp = 0.48 + jb * 0.40;
        const cArm = Math.cos(ph - 0.15);
        const cElb = Math.cos(ph - 0.45);
        tUaLDown  = -1.16 + mb * 0.10 + jb * 0.14 + landDip * 1.4;
        tUaRDown  = -1.16 + mb * 0.10 + jb * 0.14 + landDip * 1.4;
        // Left leg forward (c > 0) -> Left arm BACK (tUaLSwing < 0) & Right arm FORWARD (tUaRSwing < 0)!
        tUaLSwing = -cArm * armAmp * mb + br * 0.025 * idleAmt;
        tUaRSwing = -cArm * armAmp * mb - br * 0.025 * idleAmt;

        // Relaxed bend at idle (0.18), dynamic pumping elbow bend during walk (0.45) & run (1.15)!
        const elBase = 0.18 * idleAmt + (0.38 + jb * 0.62) * mb;
        tFaLBend =  (elBase + Math.max(0, -cElb) * (0.36 + jb * 0.34) * mb);
        tFaRBend = -(elBase + Math.max(0,  cElb) * (0.36 + jb * 0.34) * mb);

        // 5. Head overlapping follow-through + real-time sideways/up-down look tracking!
        const s2Head = Math.sin((ph - 0.45) * 2.0);
        tHdRx =  s2Head * (0.032 + jb * 0.02) * mb - br * 0.022 * idleAmt + effLookPitch * (0.65 + 0.35 * idleAmt);
        tHdRy =  headLookYaw * (0.65 + 0.35 * idleAmt) - rig.turnLean * 0.22 * mb;
        tHdRz = -s * 0.045 * mb + headLookRoll * (0.65 + 0.35 * idleAmt) + Math.sin(t * 1.1) * 0.025 * idleAmt;
    }

    // Smoothly interpolate all pose channels (eliminates ANY frame snap!)
    p.hipX     = damp(p.hipX,     tHipX,     16);
    p.hipY     = damp(p.hipY,     tHipY,     20);
    p.hipRx    = damp(p.hipRx,    tHipRx,    14);
    p.hipRy    = damp(p.hipRy,    tHipRy,    16);
    p.hipRz    = damp(p.hipRz,    tHipRz,    14);
    p.spRx     = damp(p.spRx,     tSpRx,     20);
    p.spRy     = damp(p.spRy,     tSpRy,     20);
    p.spRz     = damp(p.spRz,     tSpRz,     18);
    p.hdRx     = damp(p.hdRx,     tHdRx,     28);
    p.hdRy     = damp(p.hdRy,     tHdRy,     24);
    p.hdRz     = damp(p.hdRz,     tHdRz,     22);
    p.uaLDown  = damp(p.uaLDown,  tUaLDown,  14);
    p.uaLSwing = damp(p.uaLSwing, tUaLSwing, 18);
    p.faLBend  = damp(p.faLBend,  tFaLBend,  18);
    p.uaRDown  = damp(p.uaRDown,  tUaRDown,  14);
    p.uaRSwing = damp(p.uaRSwing, tUaRSwing, 18);
    p.faRBend  = damp(p.faRBend,  tFaRBend,  18);
    p.thL      = damp(p.thL,      tThL,      20);
    p.thR      = damp(p.thR,      tThR,      20);
    p.thLSplay = damp(p.thLSplay, tThLSplay, 14);
    p.thRSplay = damp(p.thRSplay, tThRSplay, 14);
    p.shL      = damp(p.shL,      tShL,      20);
    p.shR      = damp(p.shR,      tShR,      20);
    p.ftL      = damp(p.ftL,      tFtL,      18);
    p.ftR      = damp(p.ftR,      tFtR,      18);

    // Update real-time GPU cloth simulation uniforms!
    if (rig.clothUniforms) {
        rig.clothUniforms.uTime.value = t;
        rig.clothUniforms.uMove.value = rig.moveBlend + rig.jogBlend * 0.65;
        rig.clothUniforms.uVelY.value = onGround ? 0 : velY;
        rig.clothUniforms.uTurn.value = rig.turnLean;
    }

    // Gentle royal bob & slow spin on the 3D Temporary Champion Crown when worn!
    if (rig.crownMesh && rig.crownMesh.visible) {
        const hasHat = rig.cfg && rig.cfg.hatType && rig.cfg.hatType !== 'none';
        rig.crownMesh.position.y = (hasHat ? 0.56 : 0.42) + Math.sin(t * 3.0) * 0.016;
        rig.crownMesh.rotation.y = t * 0.9;
    }

    // --- Animate Blender-Sculpted Admin Mythic #1: Radiant Seraphim (All 4 Slots + Motes!) ---
    if (rig.mythicSeraphim && rig.mythicSeraphim.root.visible) {
        const ms = rig.mythicSeraphim;
        const goldHue  = (0.115 + Math.sin(t * 1.1) * 0.045 + 1.0) % 1.0;
        const prismHue = (t * 0.22) % 1.0;
        for (const dict of [rig.clothMaterials, rig.materials]) {
            if (!dict) continue;
            if (dict.Mat_Mythic_Gold) {
                dict.Mat_Mythic_Gold.color.setHSL(goldHue, 0.90, 0.66);
                dict.Mat_Mythic_Gold.emissive?.setHSL(goldHue, 0.95, 0.50);
                dict.Mat_Mythic_Gold.emissiveIntensity = 0.85 + Math.sin(t * 3.0) * 0.22;
            }
            if (dict.Mat_Mythic_Prism) {
                dict.Mat_Mythic_Prism.color.setHSL(prismHue, 0.65, 0.86);
                dict.Mat_Mythic_Prism.emissive?.setHSL(prismHue, 0.92, 0.60);
                dict.Mat_Mythic_Prism.emissiveIntensity = 1.05 + Math.sin(t * 3.6 + 1.0) * 0.25;
            }
            if (dict.Mat_Mythic_Halo) {
                dict.Mat_Mythic_Halo.emissive?.setHSL((goldHue + 0.02) % 1.0, 0.96, 0.58);
                dict.Mat_Mythic_Halo.emissiveIntensity = 1.75 + Math.sin(t * 4.2) * 0.35;
            }
        }
        ms.mat.color.setHSL(prismHue, 0.85, 0.78);
        const pos = ms.geo.attributes.position;
        for (let i = 0; i < ms.seeds.length; i++) {
            const sd = ms.seeds[i];
            const py = ((sd.y + t * sd.sp) % 1.35) - 0.35;
            const ang = sd.ang + t * 0.55;
            pos.setXYZ(i, Math.cos(ang) * sd.rad, py, Math.sin(ang) * sd.rad);
        }
        pos.needsUpdate = true;
    }

    // --- Animate Blender-Sculpted Admin Mythic #2: Abyssal Wraith (All 4 Slots + Withering Body Aura!) ---
    if (rig.mythicAbyssal && rig.mythicAbyssal.root.visible) {
        const ma = rig.mythicAbyssal;
        const pulse = 0.75 + Math.sin(t * 3.6) * 0.35;
        for (const dict of [rig.clothMaterials, rig.materials]) {
            if (!dict) continue;
            if (dict.Mat_Mythic_VoidGlow) {
                dict.Mat_Mythic_VoidGlow.emissive?.set('#9333ea');
                dict.Mat_Mythic_VoidGlow.emissiveIntensity = 1.25 + pulse * 0.65;
            }
            if (dict.Mat_Mythic_Void) {
                dict.Mat_Mythic_Void.emissive?.set('#3b0764');
                dict.Mat_Mythic_Void.emissiveIntensity = 0.25 + pulse * 0.16;
            }
        }
        const p1 = ma.geo.attributes.position;
        const p2 = ma.ashGeo.attributes.position;
        for (let i = 0; i < ma.seeds.length; i++) {
            const sd = ma.seeds[i];
            const prog = (sd.life + t * sd.sp) % 1.0;
            const r = sd.rad + prog * 0.38;
            const a = sd.ang + prog * 1.45 * sd.dir;
            const y = -0.45 + prog * 1.22;
            p1.setXYZ(i, Math.cos(a) * r, y, Math.sin(a) * r);
            p2.setXYZ(i, Math.cos(a + 1.8) * (r * 0.90), y - 0.12, Math.sin(a + 1.8) * (r * 0.90));
        }
        p1.needsUpdate = true;
        p2.needsUpdate = true;
    }

    // --- PLAY REAL BLENDER GLTF EMOTE ANIMATIONS VIA THREE.AnimationMixer! ---
    const wantEmote = (emote && !isMoving && !seated && !flying && onGround && rig.emoteActions && rig.emoteActions[emote])
        ? emote
        : '';
    if (wantEmote !== rig.activeEmote) {
        if (rig.activeEmote && rig.emoteActions && rig.emoteActions[rig.activeEmote]) {
            rig.emoteActions[rig.activeEmote].stop();
        }
        if (wantEmote && rig.emoteActions && rig.emoteActions[wantEmote]) {
            rig.emoteActions[wantEmote].reset().play();
        }
        rig.activeEmote = wantEmote;
    }

    if (rig.activeEmote && rig.mixer) {
        // Real Blender keyframe animation drives all Peak_Armature bones (including Wing_L / Wing_R)!
        rig.mixer.update(dt);
        return;
    }

    // Apply procedural locomotion/sit/jump/fly offsets to real Blender Armature bones!
    b.Hips.position.x = b.Hips.userData.restPos.x + p.hipX;
    b.Hips.position.y = b.Hips.userData.restPos.y + p.hipY;
    setBoneOffset(b.Hips,  p.hipRx, p.hipRy, p.hipRz);
    setBoneOffset(b.Spine, p.spRx,  p.spRy,  p.spRz);
    setBoneOffset(b.Head,  p.hdRx,  p.hdRy,  p.hdRz);

    setBoneOffset(b.UpperArm_L, p.uaLDown, 0, p.uaLSwing);
    setBoneOffset(b.ForeArm_L,  0,         0, p.faLBend);
    setBoneOffset(b.UpperArm_R, p.uaRDown, 0, p.uaRSwing);
    setBoneOffset(b.ForeArm_R,  0,         0, p.faRBend);

    setBoneOffset(b.Thigh_L, p.thL, 0, p.thLSplay);
    setBoneOffset(b.Shin_L,  p.shL, 0, 0);
    setBoneOffset(b.Foot_L,  p.ftL, 0, 0);

    setBoneOffset(b.Thigh_R, p.thR, 0, p.thRSplay);
    setBoneOffset(b.Shin_R,  p.shR, 0, 0);
    setBoneOffset(b.Foot_R,  p.ftR, 0, 0);

    // Graceful real-time wing flapping on Blender Wing_L / Wing_R bones!
    if (b.Wing_L && b.Wing_R) {
        const wSpd = flying ? 7.2 : (isMoving ? 4.8 : 2.1);
        const wAmp = flying ? 0.36 : (isMoving ? 0.20 : 0.11);
        const wFlap = Math.sin(t * wSpd) * wAmp;
        setBoneOffset(b.Wing_L, 0, 0,  wFlap);
        setBoneOffset(b.Wing_R, 0, 0, -wFlap);
    }
}
