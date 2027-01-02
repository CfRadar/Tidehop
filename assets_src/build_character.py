import bpy
import bmesh
import math
import os
from mathutils import Vector

# =============================================================================
# Tidehop — Seamless Unified Skinned PEAK-Style Base Character (Blender)
# Built as ONE continuous Subdivision-Surface smoothed mesh + Real Armature!
# ZERO seams at waist, elbows, knees, or ankles — bends like soft clay/vinyl!
#
# Reference proportions (matches PEAK scout silhouette, ~1.48m tall):
#   - Perfect smooth plump spherical head (r=0.33) sitting snugly on shoulders
#   - Smooth rounded pill torso tapering gently into hips
#   - Seamless T-pose arms with cute 4-fingered stubby hands
#   - Seamless legs curving smoothly into cute rounded feet
#   - Clean front-projected head UV for ultra-crisp flush PEAK face & blinking
# =============================================================================

for obj in list(bpy.data.objects):
    bpy.data.objects.remove(obj, do_unlink=True)
for m in list(bpy.data.meshes):
    bpy.data.meshes.remove(m, do_unlink=True)
for a in list(bpy.data.armatures):
    bpy.data.armatures.remove(a, do_unlink=True)
for mat in list(bpy.data.materials):
    bpy.data.materials.remove(mat, do_unlink=True)
for col in list(bpy.data.collections):
    bpy.data.collections.remove(col)

scene = bpy.context.scene
col_char = bpy.data.collections.new("Peak_Base_Rig")
scene.collection.children.link(col_char)

def hex_to_rgba(h, a=1.0):
    h = h.lstrip("#")
    r, g, b = int(h[0:2], 16)/255.0, int(h[2:4], 16)/255.0, int(h[4:6], 16)/255.0
    def lin(c): return ((c + 0.055)/1.055)**2.4 if c > 0.04045 else c/12.92
    return (lin(r), lin(g), lin(b), a)

def make_mat(name, hex_col, rough=0.58):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = hex_to_rgba(hex_col)
        bsdf.inputs["Roughness"].default_value = rough
    return mat

M_SKIN = make_mat("Mat_Char_Skin", "#ffd447", 0.56)  # Warm PEAK yellow-gold default (recolored in Three.js!)
M_FACE = make_mat("Mat_Char_Face", "#ffd447", 0.56)  # Head material with crisp flush face CanvasTexture in Three.js!

# =============================================================================
# 1. BUILD ONE CONTINUOUS SEAMLESS BODY MESH USING BLENDER SKIN + SUBSURF!
#    Using a clean topological box-model + Subdivision Surface (Level 2) gives
#    100% seamless organic transitions across Torso -> Arms -> Fingers and
#    Pelvis -> Legs -> Ankles -> Feet with ZERO hard seams!
# =============================================================================

# --- A. Seamless Torso + Arms + 4-Fingered Hands + Legs + Curved Feet (via Metaball-to-Mesh?
# Even cleaner & lighter for real-time WebGL: clean quad-grid Skin Modifier + Subsurf Level 2!) ---
# Let's build a clean, symmetrical, watertight quad mesh using Blender's Skin Modifier
# on a crisp stick skeleton, then apply Skin + Subsurf + Smooth!
# Skin Modifier guarantees:
#   - 100% single watertight quad manifold
#   - ZERO seams at shoulders, elbows, wrists, fingers, hips, knees, ankles, or feet!
#   - Clean quad loops around every joint for buttery-smooth Armature deformation!

bm_skel = bmesh.new()

def add_chain(pts_with_r, root_vert=None):
    prev = root_vert
    verts = []
    for (x, y, z, rx, ry) in pts_with_r:
        v = bm_skel.verts.new((x, y, z))
        verts.append((v, rx, ry))
        if prev is not None:
            bm_skel.edges.new((prev, v))
        prev = v
    return verts

# Core spine & pelvis (feet bottom will sit at Z = 0.00!)
v_pelvis = bm_skel.verts.new((0.0, 0.0, 0.48))
spine_pts = [
    (0.0, 0.0, 0.60, 0.235, 0.190),  # Waist / lower belly
    (0.0, 0.0, 0.74, 0.230, 0.185),  # Mid chest
    (0.0, 0.0, 0.85, 0.205, 0.168),  # Upper chest / shoulders
    (0.0, 0.0, 0.92, 0.125, 0.120),  # Snug neck base
]
spine_verts = [(v_pelvis, 0.228, 0.185)] + add_chain(spine_pts, v_pelvis)
v_chest = spine_verts[3][0]  # z = 0.85

# Seamless Shorter, Chubbier PEAK Arms + 4-Fingered Stubby Hands (hands sit at hip height!)
arm_verts = []
for side in (-1.0, 1.0):
    a_pts = [
        (side * 0.23, 0.0, 0.83, 0.092, 0.088),  # Shoulder
        (side * 0.34, 0.0, 0.83, 0.078, 0.076),  # Upper arm
        (side * 0.43, 0.0, 0.83, 0.070, 0.068),  # Elbow
        (side * 0.51, 0.0, 0.83, 0.062, 0.060),  # Wrist
        (side * 0.56, 0.0, 0.83, 0.064, 0.048),  # Palm
    ]
    av = add_chain(a_pts, v_chest)
    arm_verts.extend(av)
    v_palm = av[-1][0]
    # 4 cute stubby PEAK fingers (thumb forward-down + 3 little splayed fingers!)
    finger_specs = [
        (side * 0.60, -0.052, 0.812, 0.022, 0.022),  # Thumb (front)
        (side * 0.64, -0.022, 0.835, 0.021, 0.021),  # Index
        (side * 0.65,  0.006, 0.835, 0.021, 0.021),  # Middle
        (side * 0.63,  0.032, 0.828, 0.020, 0.020),  # Pinky
    ]
    for fx, fy, fz, frx, fry in finger_specs:
        vf = bm_skel.verts.new((fx, fy, fz))
        bm_skel.edges.new((v_palm, vf))
        arm_verts.append((vf, frx, fry))

# Seamless Chunky PEAK Legs -> Ankles -> Broad Cute Rounded Feet (matches reference!)
leg_verts = []
for side in (-1.0, 1.0):
    l_pts = [
        (side * 0.138,  0.000, 0.44, 0.105, 0.100),  # Hip
        (side * 0.142,  0.000, 0.31, 0.090, 0.088),  # Mid thigh
        (side * 0.145,  0.000, 0.20, 0.082, 0.080),  # Knee
        (side * 0.148,  0.000, 0.09, 0.080, 0.078),  # Ankle
        (side * 0.148, -0.055, 0.058, 0.084, 0.060), # Mid foot
        (side * 0.148, -0.130, 0.054, 0.082, 0.055), # Broad rounded toe tip
    ]
    lv = add_chain(l_pts, v_pelvis)
    leg_verts.extend(lv)

# Create Body mesh object & apply Skin + Subsurf Level 2!
body_mesh = bpy.data.meshes.new("Peak_Body_Mesh")
bm_skel.to_mesh(body_mesh)
bm_skel.free()

body_obj = bpy.data.objects.new("Peak_Body", body_mesh)
col_char.objects.link(body_obj)
body_obj.data.materials.append(M_SKIN)

skin_mod = body_obj.modifiers.new("Skin", 'SKIN')
skin_mod.use_smooth_shade = True
skin_mod.branch_smoothing = 0.75

# Set per-vertex skin radii cleanly
all_radii = {}
for v, rx, ry in (spine_verts + arm_verts + leg_verts):
    # Match by coordinate (bm_skel vertex order matches mesh.vertices)
    pass

# Set skin vertex radii by index (exact creation order!)
ordered_radii = [(rx, ry) for (_, rx, ry) in (spine_verts + arm_verts + leg_verts)]
for i, (rx, ry) in enumerate(ordered_radii):
    sv = body_obj.data.skin_vertices[0].data[i]
    sv.radius = (rx, ry)
    sv.use_root = (i == 0)

sub_mod = body_obj.modifiers.new("Subsurf", 'SUBSURF')
sub_mod.levels = 2
sub_mod.render_levels = 2

# Apply Skin + Subsurf cleanly to bake the silky-smooth quad manifold!
bpy.context.view_layer.objects.active = body_obj
body_obj.select_set(True)
bpy.ops.object.modifier_apply(modifier="Skin")
bpy.ops.object.modifier_apply(modifier="Subsurf")

# Gently flatten the very bottom of the feet so they stand flat at Z = 0.000!
min_z = min(v.co.z for v in body_obj.data.vertices)
for v in body_obj.data.vertices:
    v.co.z -= min_z
    if v.co.z < 0.012:
        v.co.z *= 0.25
for p in body_obj.data.polygons:
    p.use_smooth = True
body_obj.data.validate(verbose=False)

# --- B. Silky-Smooth Plump Spherical Head (Matches Reference Image!) ---
# High-res UV sphere with clean front-planar UV mapping for ultra-crisp flush PEAK face!
bm_head = bmesh.new()
bmesh.ops.create_uvsphere(bm_head, u_segments=36, v_segments=26, radius=0.335)
uv_layer = bm_head.loops.layers.uv.new("UVMap")

HEAD_CENTER_Z = 1.215
for v in bm_head.verts:
    v.co.x *= 1.03
    v.co.y *= 1.00
    v.co.z *= 0.98
    v.co.z += HEAD_CENTER_Z

# Project crisp front-facing UVs onto the head so (-Y face maps cleanly to UV [0..1, 0..1])!
# Back of head maps to solid corner pixel (0.02, 0.02) so face never duplicates on back!
for f in bm_head.faces:
    f_center_y = sum(v.co.y for v in f.verts) / len(f.verts)
    for loop in f.loops:
        co = loop.vert.co
        if f_center_y < -0.02:
            # Front hemisphere: map x in [-0.34, +0.34] -> u in [0, 1], z in [HEAD_CENTER_Z-0.33, +0.33] -> v in [0, 1]
            u = 0.5 + (co.x / 0.68)
            v_uv = 0.5 + ((co.z - HEAD_CENTER_Z) / 0.66)
            loop[uv_layer].uv = (max(0.01, min(0.99, u)), max(0.01, min(0.99, v_uv)))
        else:
            # Back hemisphere: sample clean solid skin color at corner (0.02, 0.02)
            loop[uv_layer].uv = (0.02, 0.02)

bmesh.ops.recalc_face_normals(bm_head, faces=bm_head.faces)
head_mesh = bpy.data.meshes.new("Peak_Head_Mesh")
bm_head.to_mesh(head_mesh)
bm_head.free()
for p in head_mesh.polygons:
    p.use_smooth = True

head_obj = bpy.data.objects.new("Peak_Head", head_mesh)
col_char.objects.link(head_obj)
head_obj.data.materials.append(M_FACE)

# =============================================================================
# 2. REAL BLENDER ARMATURE (Clean Hierarchical Skeleton for Silky Deformation!)
# =============================================================================
arm_data = bpy.data.armatures.new("Peak_Armature_Data")
arm_obj  = bpy.data.objects.new("Peak_Armature", arm_data)
col_char.objects.link(arm_obj)

bpy.context.view_layer.objects.active = arm_obj
bpy.ops.object.mode_set(mode='EDIT')

eb = arm_data.edit_bones
def add_bone(name, head, tail, parent=None, connected=False):
    b = eb.new(name)
    b.head = Vector(head)
    b.tail = Vector(tail)
    if parent:
        b.parent = parent
        b.use_connect = connected
    return b

b_hips  = add_bone("Hips",  (0, 0, 0.46), (0, 0, 0.60))
b_spine = add_bone("Spine", (0, 0, 0.60), (0, 0, 0.88), parent=b_hips, connected=True)
b_head  = add_bone("Head",  (0, 0, 0.88), (0, 0, 1.52), parent=b_spine, connected=True)

for side, sname in [(-1.0, "L"), (1.0, "R")]:
    b_ua = add_bone(f"UpperArm_{sname}", (side*0.21, 0, 0.83), (side*0.43, 0, 0.83), parent=b_spine, connected=False)
    b_fa = add_bone(f"ForeArm_{sname}",  (side*0.43, 0, 0.83), (side*0.64, 0, 0.83), parent=b_ua, connected=True)

    b_th = add_bone(f"Thigh_{sname}", (side*0.142, 0, 0.44), (side*0.145, 0, 0.20), parent=b_hips, connected=False)
    b_sh = add_bone(f"Shin_{sname}",  (side*0.145, 0, 0.20), (side*0.148, 0, 0.06), parent=b_th, connected=True)
    b_ft = add_bone(f"Foot_{sname}",  (side*0.148, 0, 0.06), (side*0.148, -0.15, 0.05), parent=b_sh, connected=True)

    # Wing bones for Admin Mythic outfits (deform disabled during body auto-weight, enabled after!)
    b_wg = add_bone(f"Wing_{sname}", (side*0.08, 0.16, 0.80), (side*0.65, 0.28, 0.90), parent=b_spine, connected=False)
    b_wg.use_deform = False

bpy.ops.object.mode_set(mode='OBJECT')

# =============================================================================
# 3. SMOOTH AUTOMATIC VERTEX WEIGHTS + HEAD BONE BINDING!
# =============================================================================
# Parent Body to Armature with Automatic Weights (Blender heat-diffusion skinning!)
bpy.ops.object.select_all(action='DESELECT')
body_obj.select_set(True)
arm_obj.select_set(True)
bpy.context.view_layer.objects.active = arm_obj
bpy.ops.object.parent_set(type='ARMATURE_AUTO')

# Re-enable deform on Wing_L / Wing_R now that Peak_Body is cleanly weighted!
for bname in ("Wing_L", "Wing_R"):
    if bname in arm_data.bones:
        arm_data.bones[bname].use_deform = True

# Parent Head to Armature with 100% weight on Head bone (so the sphere stays perfectly round!)
head_obj.parent = arm_obj
vg_head = head_obj.vertex_groups.new(name="Head")
vg_head.add(list(range(len(head_obj.data.vertices))), 1.0, 'REPLACE')
hm = head_obj.modifiers.new("Armature", 'ARMATURE')
hm.object = arm_obj

# =============================================================================
# 4. BUILD ALL 42 AUTO-SKINNED WARDROBE ITEMS (40 STANDARD + 2 ADMIN MYTHIC)
# =============================================================================
import sys
if r"D:\ALL_USER_DATA\Imagica\assets_src" not in sys.path:
    sys.path.insert(0, r"D:\ALL_USER_DATA\Imagica\assets_src")
import importlib, build_wardrobe, build_emotes
importlib.reload(build_wardrobe)
importlib.reload(build_emotes)
build_wardrobe.build_all_wardrobe(col_char, arm_obj, body_obj)

# =============================================================================
# 4B. AUTHOR ALL 8 EXPRESSIVE EMOTE ANIMATIONS ON PEAK_ARMATURE (NLA TRACKS!)
# =============================================================================
build_emotes.build_all_emotes(arm_obj)

# =============================================================================
# 5. SAVE .BLEND & EXPORT .GLB (WITH ALL 8 EMOTE ANIMATIONS!)
# =============================================================================
os.makedirs(r"D:\ALL_USER_DATA\Imagica\assets_src", exist_ok=True)
bpy.ops.wm.save_as_mainfile(filepath=r"D:\ALL_USER_DATA\Imagica\assets_src\islander_character.blend")

os.makedirs(r"D:\ALL_USER_DATA\Imagica\render\assets\models", exist_ok=True)
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(
    filepath=r"D:\ALL_USER_DATA\Imagica\render\assets\models\islander_character.glb",
    export_format='GLB',
    use_selection=True,
    export_apply=False,
    export_skins=True,
    export_animations=True,
    export_nla_strips=True,
    export_extras=False,
    export_yup=True,
)
print("EXPORTED SEAMLESS SKINNED PEAK BASE CHARACTER + 42 OUTFITS + 8 BLENDER EMOTES!")
