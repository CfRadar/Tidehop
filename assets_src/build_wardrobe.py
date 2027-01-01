import bpy
import bmesh
import math
from mathutils import Vector

# =============================================================================
# Tidehop — 40 Blender-Modeled Themed Clothes & Hats (Auto-Skinned to Peak_Armature!)
#   - 10 Tops     (TOP_*)  -> Weight-transferred from Peak_Body (zero per-emote work!)
#   - 10 Lowers   (LOW_*)  -> Weight-transferred from Peak_Body
#   - 10 Footwear (SHOE_*) -> Weight-transferred from Peak_Body
#   - 10 Hats     (HAT_*)  -> Bound 100% to Head bone
#   - Loose hems/skirts/robes/capes tagged with "CLOTH_" prefix so Three.js applies
#     real-time GPU cloth simulation (wind + velocity lag + jump/emote billow!)
# =============================================================================

def hex_to_rgba(h, a=1.0):
    h = h.lstrip("#")
    r, g, b = int(h[0:2], 16)/255.0, int(h[2:4], 16)/255.0, int(h[4:6], 16)/255.0
    def lin(c): return ((c + 0.055)/1.055)**2.4 if c > 0.04045 else c/12.92
    return (lin(r), lin(g), lin(b), a)

def make_mat(name, hex_col, rough=0.74, metallic=0.0, emission=0.0):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = hex_to_rgba(hex_col)
        bsdf.inputs["Roughness"].default_value = rough
        bsdf.inputs["Metallic"].default_value = metallic
        if emission > 0.0:
            if "Emission Color" in bsdf.inputs:
                bsdf.inputs["Emission Color"].default_value = hex_to_rgba(hex_col)
            if "Emission Strength" in bsdf.inputs:
                bsdf.inputs["Emission Strength"].default_value = emission
    return mat

def build_all_wardrobe(col_char, arm_obj, body_obj):
    # Semantic materials (dynamically recolored per player in Three.js!)
    M_TOP        = make_mat("Mat_Cloth_Top",       "#f5f7f2", 0.78)
    M_TOP_DARK   = make_mat("Mat_Cloth_TopDark",   "#cbd4c8", 0.80)
    M_ACCENT     = make_mat("Mat_Cloth_Accent",    "#2e7d32", 0.74)
    M_LOWER      = make_mat("Mat_Cloth_Lower",     "#2e6b34", 0.80)
    M_LOWER_DARK = make_mat("Mat_Cloth_LowerDark", "#1f4d24", 0.82)
    M_SHOE       = make_mat("Mat_Cloth_Shoe",      "#5c3d2e", 0.72)
    M_SHOE_SOLE  = make_mat("Mat_Cloth_Sole",      "#f4f1ea", 0.80)
    M_LEATHER    = make_mat("Mat_Cloth_Leather",   "#6b4226", 0.74)
    M_STEEL      = make_mat("Mat_Cloth_Steel",     "#b8c2cc", 0.34, 0.75)
    M_GOLD       = make_mat("Mat_Cloth_Gold",      "#ffd15c", 0.28, 0.70)
    M_CHEF       = make_mat("Mat_Cloth_Chef",      "#f0ebd2", 0.82)
    M_STRAW      = make_mat("Mat_Cloth_Straw",     "#e8c97e", 0.84)
    M_MUSH       = make_mat("Mat_Cloth_MushRed",   "#e04b43", 0.70)
    M_WOOD       = make_mat("Mat_Cloth_Wood",      "#9c683d", 0.82)
    M_GLOW       = make_mat("Mat_Cloth_Glow",      "#38f2ff", 0.25, 0.1, emission=2.4)
    M_CREAM      = make_mat("Mat_Cloth_Cream",     "#fffaf0", 0.78)
    M_PLUSH      = make_mat("Mat_Cloth_Plush",     "#ffb3c6", 0.84)

    # Helpers for building clean multi-material meshes in a single object per wardrobe item!
    def finish_item(name, bm, mats, bind_mode="BODY", cloth_sim=False):
        """
        Finalize a bmesh into a single Blender object, auto-skin to Peak_Armature:
          bind_mode="BODY": transfers smooth vertex weights from Peak_Body via DATA_TRANSFER!
          bind_mode="HEAD": binds 100% to Head bone!
        """
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        full_name = ("CLOTH_" + name) if cloth_sim else name
        mesh = bpy.data.meshes.new(full_name + "_Mesh")
        bm.to_mesh(mesh)
        bm.free()
        for p in mesh.polygons:
            p.use_smooth = True
        mesh.validate(verbose=False)

        obj = bpy.data.objects.new(full_name, mesh)
        col_char.objects.link(obj)
        for m in mats:
            obj.data.materials.append(m)

        obj.parent = arm_obj
        if bind_mode == "HEAD":
            vg = obj.vertex_groups.new(name="Head")
            vg.add(list(range(len(obj.data.vertices))), 1.0, 'REPLACE')
        else:
            # Copy all bone vertex groups from Peak_Body using Nearest-Face-Interpolated Data Transfer!
            for g in body_obj.vertex_groups:
                obj.vertex_groups.new(name=g.name)
            dt = obj.modifiers.new("WeightTransfer", 'DATA_TRANSFER')
            dt.object = body_obj
            dt.use_vert_data = True
            dt.data_types_verts = {'VGROUP_WEIGHTS'}
            dt.vert_mapping = 'POLYINTERP_NEAREST'
            bpy.context.view_layer.objects.active = obj
            obj.select_set(True)
            bpy.ops.object.modifier_apply(modifier="WeightTransfer")
            obj.select_set(False)

        am = obj.modifiers.new("Armature", 'ARMATURE')
        am.object = arm_obj
        return obj

    def add_lathe_bm(bm, prof_rz, segs, mat_idx=0, loc=(0,0,0), rot=(0,0,0), scale=(1,1,1), open_ends=False):
        from mathutils import Euler, Matrix
        mat_xform = Matrix.Translation(loc) @ Euler(rot, 'XYZ').to_matrix().to_4x4() @ Matrix.Diagonal((scale[0], scale[1], scale[2], 1.0))
        rings = []
        for r, z in prof_rz:
            rr = max(0.001, r)
            ring = []
            for i in range(segs):
                a = 2.0 * math.pi * i / segs
                p = mat_xform @ Vector((math.cos(a)*rr, math.sin(a)*rr, z))
                ring.append(bm.verts.new(p))
            rings.append(ring)
        for ri in range(len(rings) - 1):
            r0, r1 = rings[ri], rings[ri + 1]
            for i in range(segs):
                ni = (i + 1) % segs
                f = bm.faces.new((r0[i], r0[ni], r1[ni], r1[i]))
                f.material_index = mat_idx
        if not open_ends:
            f1 = bm.faces.new(rings[-1]); f1.material_index = mat_idx
            f2 = bm.faces.new(list(reversed(rings[0]))); f2.material_index = mat_idx

    def add_tube_bm(bm, p0, p1, r0, r1, segs, mat_idx=0, rings_n=4):
        v0, v1 = Vector(p0), Vector(p1)
        axis = (v1 - v0)
        ln = axis.length
        if ln < 1e-4: return
        d = axis.normalized()
        up = Vector((0, 0, 1)) if abs(d.z) < 0.92 else Vector((1, 0, 0))
        u = d.cross(up).normalized()
        v = d.cross(u).normalized()
        rings = []
        for ri in range(rings_n + 1):
            t = ri / float(rings_n)
            c = v0.lerp(v1, t)
            rr = r0 * (1.0 - t) + r1 * t
            ring = [bm.verts.new(c + (u*math.cos(2*math.pi*i/segs) + v*math.sin(2*math.pi*i/segs))*rr) for i in range(segs)]
            rings.append(ring)
        for ri in range(rings_n):
            ra, rb = rings[ri], rings[ri+1]
            for i in range(segs):
                ni = (i + 1) % segs
                f = bm.faces.new((ra[i], ra[ni], rb[ni], rb[i]))
                f.material_index = mat_idx
        f_end1 = bm.faces.new(rings[-1]); f_end1.material_index = mat_idx
        f_end0 = bm.faces.new(list(reversed(rings[0]))); f_end0.material_index = mat_idx

    def add_box_bm(bm, size, loc=(0,0,0), rot=(0,0,0), mat_idx=0, bevel=0.015):
        from mathutils import Euler, Matrix
        tmp = bmesh.new()
        bmesh.ops.create_cube(tmp, size=1.0)
        bmesh.ops.scale(tmp, vec=size, verts=tmp.verts)
        if bevel > 0:
            bmesh.ops.bevel(tmp, geom=list(tmp.edges), offset=bevel, segments=2, affect='EDGES', clamp_overlap=True)
        m = Matrix.Translation(loc) @ Euler(rot, 'XYZ').to_matrix().to_4x4()
        bmesh.ops.transform(tmp, matrix=m, verts=tmp.verts)
        vmap = {v: bm.verts.new(v.co) for v in tmp.verts}
        for f in tmp.faces:
            nf = bm.faces.new([vmap[v] for v in f.verts])
            nf.material_index = mat_idx
        tmp.free()

    def add_sphere_bm(bm, r, segs, rings, loc=(0,0,0), rot=(0,0,0), scale=(1,1,1), mat_idx=0):
        from mathutils import Euler, Matrix
        tmp = bmesh.new()
        bmesh.ops.create_uvsphere(tmp, u_segments=segs, v_segments=rings, radius=r)
        m = Matrix.Translation(loc) @ Euler(rot, 'XYZ').to_matrix().to_4x4() @ Matrix.Diagonal((scale[0], scale[1], scale[2], 1.0))
        bmesh.ops.transform(tmp, matrix=m, verts=tmp.verts)
        vmap = {v: bm.verts.new(v.co) for v in tmp.verts}
        for f in tmp.faces:
            nf = bm.faces.new([vmap[v] for v in f.verts])
            nf.material_index = mat_idx
        tmp.free()

    def add_torus_bm(bm, maj_r, min_r, maj_s, min_s, loc=(0,0,0), rot=(0,0,0), scale=(1,1,1), mat_idx=0):
        from mathutils import Euler, Matrix
        m = Matrix.Translation(loc) @ Euler(rot, 'XYZ').to_matrix().to_4x4() @ Matrix.Diagonal((scale[0], scale[1], scale[2], 1.0))
        rings = []
        for i in range(maj_s):
            a = 2*math.pi*i/maj_s
            ca, sa = math.cos(a), math.sin(a)
            ring = []
            for j in range(min_s):
                b = 2*math.pi*j/min_s
                rr = maj_r + min_r*math.cos(b)
                ring.append(bm.verts.new(m @ Vector((rr*ca, rr*sa, min_r*math.sin(b)))))
            rings.append(ring)
        for i in range(maj_s):
            ni = (i+1)%maj_s
            for j in range(min_s):
                nj = (j+1)%min_s
                f = bm.faces.new((rings[i][j], rings[ni][j], rings[ni][nj], rings[i][nj]))
                f.material_index = mat_idx

    # Helper torso shell (cleanly clears Peak_Body & all Lower waistbands with ZERO z-fighting!)
    def add_torso_shell(bm, z_bot=0.52, z_top=0.90, r_bot=0.274, r_mid=0.274, r_top=0.218, sy=0.86, mat_idx=0, segs=22):
        prof = [
            (r_bot, z_bot),
            (r_bot*1.02, z_bot + (z_top-z_bot)*0.22),
            (r_mid, z_bot + (z_top-z_bot)*0.52),
            (r_mid*0.95, z_bot + (z_top-z_bot)*0.78),
            (r_top, z_top),
            (0.135, z_top + 0.03),
        ]
        add_lathe_bm(bm, prof, segs, mat_idx=mat_idx, scale=(1.0, sy, 1.0))

    def add_sleeves(bm, x_end=0.39, r0=0.114, r1=0.098, mat_idx=0, cuff_mat=None):
        for s in (-1.0, 1.0):
            add_tube_bm(bm, (s*0.20, 0, 0.83), (s*x_end, 0, 0.83), r0, r1, 14, mat_idx=mat_idx, rings_n=4)
            if cuff_mat is not None:
                add_torus_bm(bm, r1*0.98, 0.016, 14, 6, (s*x_end, 0, 0.83), (0, math.pi*0.5, 0), mat_idx=cuff_mat)

    # =========================================================================
    # A. 10 THEMED TOPS (TOP_*) — Auto-Skinned to Peak_Armature!
    # =========================================================================

    # 1. PEAK Scout Uniform (Matches user reference image: white/tinted shirt, green collar, brown sash!)
    bm = bmesh.new()
    add_torso_shell(bm, 0.52, 0.90, 0.274, 0.274, 0.218, 0.86, mat_idx=0)
    add_sleeves(bm, 0.39, 0.112, 0.098, mat_idx=0, cuff_mat=1)
    # Green V-collar flaps
    for s in (-1.0, 1.0):
        add_box_bm(bm, (0.10, 0.035, 0.09), (s*0.068, -0.205, 0.875), (0.25, s*0.32, s*-0.20), mat_idx=1, bevel=0.01)
    # Diagonal brown scout sash!
    add_torus_bm(bm, 0.290, 0.036, 20, 6, (0, 0, 0.72), (0.52, math.pi*0.5, 0.12), (1.06, 0.84, 1.0), mat_idx=2)
    finish_item("TOP_scout_shirt", bm, [M_TOP, M_ACCENT, M_LEATHER])

    # 2. Modern Cozy Hoodie (Hoodie torso + long sleeves + front pocket + back hood + strings!)
    bm = bmesh.new()
    add_torso_shell(bm, 0.50, 0.91, 0.275, 0.278, 0.225, 0.86, mat_idx=0)
    add_sleeves(bm, 0.51, 0.114, 0.082, mat_idx=0, cuff_mat=1)
    add_torus_bm(bm, 0.268, 0.028, 20, 6, (0, 0, 0.51), scale=(1.0, 0.86, 1.0), mat_idx=1)
    add_box_bm(bm, (0.24, 0.07, 0.12), (0, -0.215, 0.60), bevel=0.02, mat_idx=1)
    add_sphere_bm(bm, 0.16, 12, 8, (0, 0.18, 0.91), scale=(1.25, 0.80, 0.65), mat_idx=1)
    for s in (-1.0, 1.0):
        add_tube_bm(bm, (s*0.05, -0.21, 0.88), (s*0.055, -0.23, 0.73), 0.011, 0.011, 6, mat_idx=2, rings_n=2)
    finish_item("TOP_hoodie", bm, [M_TOP, M_TOP_DARK, M_CREAM])

    # 3. Modern Classic Graphic Tee (Clean crewneck tee + horizontal accent chest stripe)
    bm = bmesh.new()
    add_torso_shell(bm, 0.52, 0.90, 0.258, 0.260, 0.210, 0.84, mat_idx=0)
    add_sleeves(bm, 0.37, 0.108, 0.092, mat_idx=0)
    add_torus_bm(bm, 0.145, 0.022, 16, 6, (0, 0, 0.91), mat_idx=1)
    add_lathe_bm(bm, [(0.267, 0.69), (0.268, 0.77)], 22, mat_idx=1, scale=(1.0, 0.84, 1.0), open_ends=True)
    finish_item("TOP_tshirt", bm, [M_TOP, M_ACCENT])

    # 4. Modern Varsity Letterman Jacket (Two-tone torso + contrasting sleeves + striped collar/hem!)
    bm = bmesh.new()
    add_torso_shell(bm, 0.51, 0.91, 0.274, 0.278, 0.224, 0.86, mat_idx=0)
    add_sleeves(bm, 0.51, 0.115, 0.084, mat_idx=2, cuff_mat=1)
    add_torus_bm(bm, 0.268, 0.026, 20, 6, (0, 0, 0.52), scale=(1.0, 0.86, 1.0), mat_idx=1)
    add_torus_bm(bm, 0.155, 0.026, 16, 6, (0, 0, 0.91), mat_idx=1)
    for bz in (0.58, 0.67, 0.76, 0.84):
        add_sphere_bm(bm, 0.018, 8, 6, (0, -0.238, bz), mat_idx=2)
    finish_item("TOP_varsity", bm, [M_TOP, M_ACCENT, M_CREAM])

    # 5. Medieval Knight Tunic & Armor (Steel breastplate + shoulder pauldrons + cloth tabard!)
    bm = bmesh.new()
    add_torso_shell(bm, 0.42, 0.91, 0.280, 0.272, 0.220, 0.86, mat_idx=0) # Flowing cloth tabard hem!
    add_torso_shell(bm, 0.58, 0.90, 0.278, 0.284, 0.230, 0.88, mat_idx=1) # Steel breastplate
    add_sleeves(bm, 0.45, 0.112, 0.088, mat_idx=1)
    for s in (-1.0, 1.0):
        add_sphere_bm(bm, 0.135, 12, 8, (s*0.25, 0, 0.86), scale=(1.1, 0.95, 0.82), mat_idx=1) # Pauldrons!
    add_torus_bm(bm, 0.268, 0.026, 18, 6, (0, 0, 0.58), scale=(1.0, 0.88, 1.0), mat_idx=2) # Leather belt
    add_box_bm(bm, (0.075, 0.04, 0.065), (0, -0.248, 0.58), mat_idx=3, bevel=0.008)       # Gold buckle
    finish_item("TOP_knight_tunic", bm, [M_ACCENT, M_STEEL, M_LEATHER, M_GOLD], cloth_sim=True)

    # 6. Fantasy Wizard Robe Top (Flowing wide-sleeve mage robe + mystic collar + gold sash!)
    bm = bmesh.new()
    add_torso_shell(bm, 0.40, 0.91, 0.305, 0.275, 0.222, 0.86, mat_idx=0)
    add_sleeves(bm, 0.49, 0.115, 0.128, mat_idx=0, cuff_mat=2) # Wide wizard bell sleeves!
    add_torus_bm(bm, 0.175, 0.045, 18, 8, (0, 0, 0.90), mat_idx=1)
    add_torus_bm(bm, 0.278, 0.030, 18, 6, (0, 0, 0.56), scale=(1.0, 0.86, 1.0), mat_idx=2)
    finish_item("TOP_wizard_robe", bm, [M_TOP, M_ACCENT, M_GOLD], cloth_sim=True)

    # 7. Pirate Captain Coat (Flared open sea-captain coat + cream shirt + gold buttons + lapels!)
    bm = bmesh.new()
    add_torso_shell(bm, 0.52, 0.90, 0.254, 0.258, 0.210, 0.83, mat_idx=2) # Inner cream shirt
    add_torso_shell(bm, 0.40, 0.91, 0.310, 0.282, 0.226, 0.87, mat_idx=0) # Flared captain coat
    add_sleeves(bm, 0.50, 0.116, 0.102, mat_idx=0, cuff_mat=1)
    for s in (-1.0, 1.0):
        add_box_bm(bm, (0.09, 0.05, 0.22), (s*0.11, -0.225, 0.78), (0.08, s*-0.22, 0), mat_idx=1, bevel=0.012)
        for bz in (0.62, 0.72):
            add_sphere_bm(bm, 0.020, 8, 6, (s*0.10, -0.245, bz), mat_idx=1)
    finish_item("TOP_pirate_coat", bm, [M_TOP, M_GOLD, M_CREAM], cloth_sim=True)

    # 8. Traditional Cozy Kimono Top (Wrapped robe + wide draping sleeves + obi waist sash!)
    bm = bmesh.new()
    add_torso_shell(bm, 0.44, 0.90, 0.285, 0.272, 0.218, 0.85, mat_idx=0)
    add_sleeves(bm, 0.46, 0.125, 0.135, mat_idx=0, cuff_mat=1)
    # Wide Obi waist wrap
    add_lathe_bm(bm, [(0.282, 0.52), (0.285, 0.63)], 20, mat_idx=1, scale=(1.0, 0.86, 1.0))
    add_box_bm(bm, (0.18, 0.08, 0.12), (0, 0.24, 0.58), mat_idx=1, bevel=0.02) # Back obi bow!
    finish_item("TOP_kimono", bm, [M_TOP, M_ACCENT], cloth_sim=True)

    # 9. Cozy Farmer Overalls Top (Warm shirt + denim bib + straps + brass buttons!)
    bm = bmesh.new()
    add_torso_shell(bm, 0.52, 0.90, 0.258, 0.262, 0.212, 0.84, mat_idx=1) # Inner shirt
    add_sleeves(bm, 0.42, 0.110, 0.092, mat_idx=1)
    add_torso_shell(bm, 0.50, 0.78, 0.274, 0.278, 0.262, 0.87, mat_idx=0) # Overalls bib
    for s in (-1.0, 1.0):
        add_box_bm(bm, (0.068, 0.36, 0.16), (s*0.105, 0, 0.82), mat_idx=0, bevel=0.015)
        add_sphere_bm(bm, 0.024, 8, 6, (s*0.105, -0.238, 0.76), mat_idx=2)
    finish_item("TOP_overalls_top", bm, [M_TOP, M_ACCENT, M_GOLD])

    # 10. Futuristic Cyber Tech Jacket (High standing collar + sleek armor ribs + neon cyan trim!)
    bm = bmesh.new()
    add_torso_shell(bm, 0.51, 0.92, 0.272, 0.276, 0.226, 0.86, mat_idx=0)
    add_sleeves(bm, 0.51, 0.114, 0.084, mat_idx=0, cuff_mat=1)
    add_lathe_bm(bm, [(0.175, 0.90), (0.195, 0.98)], 18, mat_idx=0, open_ends=True) # High cyber collar
    add_torus_bm(bm, 0.195, 0.015, 18, 6, (0, 0, 0.97), mat_idx=1)                  # Glowing collar rim!
    for s in (-1.0, 1.0):
        add_tube_bm(bm, (s*0.12, -0.22, 0.88), (s*0.12, -0.235, 0.54), 0.014, 0.014, 6, mat_idx=1, rings_n=3)
    finish_item("TOP_cyber_jacket", bm, [M_TOP_DARK, M_GLOW])

    # =========================================================================
    # B. 10 THEMED LOWERS (LOW_*) — Auto-Skinned to Peak_Armature!
    # =========================================================================
    def add_pelvis_wrap(bm, z_bot=0.38, z_top=0.55, r_bot=0.252, r_top=0.256, mat_idx=0):
        add_lathe_bm(bm, [(r_bot, z_bot), (r_top, (z_bot+z_top)*0.5), (r_top*0.98, z_top)], 20, mat_idx=mat_idx, scale=(1.0, 0.84, 1.0))

    def add_pant_legs(bm, z_bot=0.14, r_top=0.118, r_bot=0.096, mat_idx=0, cuff_mat=None):
        for s in (-1.0, 1.0):
            add_tube_bm(bm, (s*0.142, 0, 0.46), (s*0.146, 0, z_bot), r_top, r_bot, 14, mat_idx=mat_idx, rings_n=5)
            if cuff_mat is not None:
                add_torus_bm(bm, r_bot*0.98, 0.018, 14, 6, (s*0.146, 0, z_bot), mat_idx=cuff_mat)

    # 1. PEAK Scout Shorts (Matches user reference image!)
    bm = bmesh.new()
    add_pelvis_wrap(bm, 0.37, 0.55, 0.258, 0.262, mat_idx=0)
    add_pant_legs(bm, 0.30, 0.128, 0.122, mat_idx=0)
    finish_item("LOW_scout_shorts", bm, [M_LOWER])

    # 2. Modern Cuffed Jeans
    bm = bmesh.new()
    add_pelvis_wrap(bm, 0.38, 0.56, 0.260, 0.264, mat_idx=0)
    add_pant_legs(bm, 0.11, 0.122, 0.105, mat_idx=0, cuff_mat=1)
    finish_item("LOW_jeans", bm, [M_LOWER, M_LOWER_DARK])

    # 3. Cozy Modern Joggers
    bm = bmesh.new()
    add_pelvis_wrap(bm, 0.38, 0.56, 0.268, 0.266, mat_idx=0)
    add_pant_legs(bm, 0.11, 0.130, 0.095, mat_idx=0, cuff_mat=1)
    finish_item("LOW_joggers", bm, [M_LOWER, M_CREAM])

    # 4. Cute Flared Pleated Skirt (Cloth-Simulated!)
    bm = bmesh.new()
    add_lathe_bm(bm, [(0.34, 0.27), (0.30, 0.38), (0.266, 0.55)], 24, mat_idx=0, scale=(1.0, 0.90, 1.0))
    add_torus_bm(bm, 0.335, 0.018, 24, 6, (0, 0, 0.28), scale=(1.0, 0.90, 1.0), mat_idx=1)
    finish_item("LOW_pleated_skirt", bm, [M_LOWER, M_ACCENT], cloth_sim=True)

    # 5. Explorer Cargo Shorts (with chunky side pockets!)
    bm = bmesh.new()
    add_pelvis_wrap(bm, 0.37, 0.56, 0.262, 0.264, mat_idx=0)
    add_pant_legs(bm, 0.26, 0.130, 0.124, mat_idx=0)
    for s in (-1.0, 1.0):
        add_box_bm(bm, (0.055, 0.11, 0.10), (s*0.265, 0, 0.35), mat_idx=1, bevel=0.012)
    finish_item("LOW_cargo_shorts", bm, [M_LOWER, M_LOWER_DARK])

    # 6. Medieval Knight Greaves & Armored Skirt
    bm = bmesh.new()
    add_pelvis_wrap(bm, 0.36, 0.56, 0.272, 0.270, mat_idx=1)
    add_pant_legs(bm, 0.14, 0.126, 0.112, mat_idx=0)
    for s in (-1.0, 1.0):
        add_sphere_bm(bm, 0.092, 10, 8, (s*0.146, -0.05, 0.23), scale=(1.0, 0.72, 1.0), mat_idx=1) # Knee cops!
    finish_item("LOW_knight_greaves", bm, [M_LOWER_DARK, M_STEEL])

    # 7. Fantasy Wizard Robe Skirt (Flowing full-length cloth skirt!)
    bm = bmesh.new()
    add_lathe_bm(bm, [(0.36, 0.10), (0.31, 0.26), (0.28, 0.42), (0.268, 0.56)], 24, mat_idx=0, scale=(1.0, 0.90, 1.0))
    add_torus_bm(bm, 0.355, 0.020, 24, 6, (0, 0, 0.11), scale=(1.0, 0.90, 1.0), mat_idx=1)
    finish_item("LOW_mage_skirt", bm, [M_LOWER, M_GOLD], cloth_sim=True)

    # 8. Pirate Buccaneer Breeches (Puffy mid-calf pants + red waist sash!)
    bm = bmesh.new()
    add_pelvis_wrap(bm, 0.37, 0.56, 0.274, 0.268, mat_idx=0)
    add_pant_legs(bm, 0.18, 0.142, 0.110, mat_idx=0, cuff_mat=1)
    add_torus_bm(bm, 0.268, 0.036, 20, 6, (0, 0, 0.54), scale=(1.0, 0.88, 1.0), mat_idx=1)
    finish_item("LOW_pirate_breeches", bm, [M_LOWER, M_ACCENT])

    # 9. Traditional Wide Hakama Trousers (Flowing wide legs with cloth sway!)
    bm = bmesh.new()
    add_pelvis_wrap(bm, 0.36, 0.56, 0.276, 0.270, mat_idx=0)
    add_pant_legs(bm, 0.11, 0.150, 0.155, mat_idx=0)
    finish_item("LOW_hakama", bm, [M_LOWER], cloth_sim=True)

    # 10. Futuristic Cyber Cargo Pants (Dark paneled pants + glowing neon side stripes!)
    bm = bmesh.new()
    add_pelvis_wrap(bm, 0.38, 0.56, 0.264, 0.266, mat_idx=0)
    add_pant_legs(bm, 0.11, 0.126, 0.108, mat_idx=0)
    for s in (-1.0, 1.0):
        add_tube_bm(bm, (s*0.255, 0, 0.44), (s*0.255, 0, 0.13), 0.014, 0.014, 6, mat_idx=1, rings_n=3)
    finish_item("LOW_cyber_pants", bm, [M_LOWER_DARK, M_GLOW])

    # =========================================================================
    # C. 10 THEMED FOOTWEAR (SHOE_*) — Auto-Skinned to Shin/Foot Bones!
    # =========================================================================
    def add_shoe_base(bm, r_foot=0.095, h_boot=0.0, mat_body=0, mat_sole=1, mat_cuff=None):
        for s in (-1.0, 1.0):
            fx = s * 0.148
            add_sphere_bm(bm, r_foot, 14, 10, (fx, -0.055, 0.058), scale=(0.94, 1.48, 0.72), mat_idx=mat_body)
            add_sphere_bm(bm, r_foot*1.03, 14, 6, (fx, -0.055, 0.018), scale=(0.96, 1.50, 0.26), mat_idx=mat_sole)
            if h_boot > 0.01:
                add_tube_bm(bm, (fx, 0, 0.06), (fx, 0, 0.06 + h_boot), r_foot*1.04, r_foot*1.12, 12, mat_idx=mat_body, rings_n=3)
                if mat_cuff is not None:
                    add_torus_bm(bm, r_foot*1.12, 0.022, 12, 6, (fx, 0, 0.06 + h_boot), mat_idx=mat_cuff)

    # 1. Modern Sneakers
    bm = bmesh.new()
    add_shoe_base(bm, 0.094, 0.03, mat_body=0, mat_sole=1, mat_cuff=1)
    finish_item("SHOE_sneakers", bm, [M_SHOE, M_SHOE_SOLE])

    # 2. Scout Trail Hiking Boots
    bm = bmesh.new()
    add_shoe_base(bm, 0.100, 0.09, mat_body=0, mat_sole=1, mat_cuff=2)
    finish_item("SHOE_hiking_boots", bm, [M_SHOE, M_LEATHER, M_CREAM])

    # 3. Summer Beach Flip-Flops
    bm = bmesh.new()
    for s in (-1.0, 1.0):
        fx = s * 0.148
        add_sphere_bm(bm, 0.096, 14, 6, (fx, -0.055, 0.016), scale=(0.95, 1.48, 0.24), mat_idx=0)
        add_torus_bm(bm, 0.088, 0.016, 12, 6, (fx, -0.06, 0.052), (0.35, 0, 0), mat_idx=1)
    finish_item("SHOE_flip_flops", bm, [M_SHOE, M_ACCENT])

    # 4. Cozy Tall Rain Wellies
    bm = bmesh.new()
    add_shoe_base(bm, 0.098, 0.15, mat_body=0, mat_sole=1, mat_cuff=1)
    finish_item("SHOE_rain_boots", bm, [M_SHOE, M_SHOE_SOLE])

    # 5. Medieval Knight Iron Sabatons
    bm = bmesh.new()
    add_shoe_base(bm, 0.102, 0.14, mat_body=0, mat_sole=1, mat_cuff=2)
    finish_item("SHOE_knight_sabatons", bm, [M_STEEL, M_LEATHER, M_GOLD])

    # 6. Fantasy Curled-Toe Wizard Slippers
    bm = bmesh.new()
    add_shoe_base(bm, 0.092, 0.04, mat_body=0, mat_sole=1)
    for s in (-1.0, 1.0):
        fx = s * 0.148
        add_tube_bm(bm, (fx, -0.15, 0.055), (fx, -0.22, 0.125), 0.045, 0.014, 8, mat_idx=0, rings_n=3)
        add_sphere_bm(bm, 0.022, 8, 6, (fx, -0.22, 0.13), mat_idx=2)
    finish_item("SHOE_wizard_slippers", bm, [M_SHOE, M_LEATHER, M_GOLD])

    # 7. Tall Cuffed Pirate Boots
    bm = bmesh.new()
    add_shoe_base(bm, 0.100, 0.16, mat_body=0, mat_sole=1, mat_cuff=2)
    finish_item("SHOE_pirate_boots", bm, [M_LEATHER, M_SHOE, M_GOLD])

    # 8. Traditional Wooden Geta Sandals
    bm = bmesh.new()
    for s in (-1.0, 1.0):
        fx = s * 0.148
        add_box_bm(bm, (0.16, 0.26, 0.030), (fx, -0.055, 0.045), mat_idx=0, bevel=0.008)
        add_box_bm(bm, (0.15, 0.035, 0.038), (fx, -0.11, 0.018), mat_idx=0, bevel=0.005)
        add_box_bm(bm, (0.15, 0.035, 0.038), (fx,  0.01, 0.018), mat_idx=0, bevel=0.005)
        add_torus_bm(bm, 0.085, 0.016, 12, 6, (fx, -0.06, 0.075), (0.35, 0, 0), mat_idx=1)
    finish_item("SHOE_geta_sandals", bm, [M_WOOD, M_ACCENT])

    # 9. Plush Cozy Bunny Slippers!
    bm = bmesh.new()
    add_shoe_base(bm, 0.104, 0.02, mat_body=0, mat_sole=1)
    for s in (-1.0, 1.0):
        fx = s * 0.148
        for es in (-1.0, 1.0):
            add_sphere_bm(bm, 0.035, 8, 6, (fx + es*0.04, -0.13, 0.12), (0.35, es*0.25, 0), scale=(0.65, 0.55, 1.85), mat_idx=0)
    finish_item("SHOE_bunny_slippers", bm, [M_PLUSH, M_CREAM])

    # 10. Futuristic Neon Hover Boots
    bm = bmesh.new()
    add_shoe_base(bm, 0.102, 0.11, mat_body=0, mat_sole=1, mat_cuff=1)
    finish_item("SHOE_cyber_boots", bm, [M_SHOE, M_GLOW])

    # =========================================================================
    # D. 10 THEMED HATS (HAT_*) — Bound 100% to Head Bone! (Head center Z = 1.215, r = 0.335)
    # =========================================================================
    HZ = 1.485 # Clean crown sit height on spherical head!

    # 1. Cozy Chef Toque (Exact puffy chef hat from user's reference image!)
    bm = bmesh.new()
    chef_prof = [
        (0.245, 0.00), (0.255, 0.05), (0.248, 0.12), (0.258, 0.18),
        (0.325, 0.25), (0.345, 0.33), (0.310, 0.39), (0.180, 0.42), (0.02, 0.425)
    ]
    add_lathe_bm(bm, chef_prof, 24, mat_idx=0, loc=(0, 0.01, HZ - 0.02), rot=(0.06, 0, 0))
    add_torus_bm(bm, 0.248, 0.022, 22, 8, (0, 0.01, HZ + 0.01), (0.06, 0, 0), mat_idx=0)
    finish_item("HAT_chef_hat", bm, [M_CHEF], bind_mode="HEAD")

    # 2. PEAK Scout Ranger Hat
    bm = bmesh.new()
    add_torus_bm(bm, 0.34, 0.11, 24, 10, (0, 0.01, HZ), (0.06, 0, 0), (1.14, 1.10, 0.22), mat_idx=0)
    add_lathe_bm(bm, [(0.29, 0.0), (0.27, 0.09), (0.23, 0.20), (0.16, 0.25), (0.03, 0.26)], 20, mat_idx=0, loc=(0, 0.01, HZ), rot=(0.06, 0, 0))
    add_torus_bm(bm, 0.285, 0.032, 20, 8, (0, 0.01, HZ + 0.04), (0.06, 0, 0), mat_idx=1)
    finish_item("HAT_scout_hat", bm, [M_LEATHER, M_ACCENT], bind_mode="HEAD")

    # 3. Cozy Knit Beanie with Pom-Pom
    bm = bmesh.new()
    add_lathe_bm(bm, [(0.348, 0.0), (0.345, 0.08), (0.30, 0.19), (0.21, 0.28), (0.08, 0.33), (0.02, 0.34)], 22, mat_idx=0, loc=(0, 0.02, HZ - 0.16), rot=(-0.16, 0, 0))
    add_torus_bm(bm, 0.338, 0.056, 22, 8, (0, 0.02, HZ - 0.14), (-0.16, 0, 0), mat_idx=1)
    add_sphere_bm(bm, 0.095, 12, 8, (0, 0.10, HZ + 0.21), mat_idx=1)
    finish_item("HAT_beanie", bm, [M_ACCENT, M_CREAM], bind_mode="HEAD")

    # 4. Modern Streetwear Baseball Cap
    bm = bmesh.new()
    add_lathe_bm(bm, [(0.345, 0.0), (0.33, 0.09), (0.26, 0.18), (0.14, 0.23), (0.02, 0.24)], 22, mat_idx=0, loc=(0, 0.01, HZ - 0.14), rot=(-0.05, 0, 0))
    add_sphere_bm(bm, 0.22, 16, 8, (0, -0.26, HZ - 0.11), (0.12, 0, 0), scale=(1.15, 1.05, 0.16), mat_idx=1)
    add_sphere_bm(bm, 0.030, 8, 6, (0, 0.01, HZ + 0.11), mat_idx=1)
    finish_item("HAT_baseball_cap", bm, [M_ACCENT, M_CREAM], bind_mode="HEAD")

    # 5. Medieval Knight Helm with Plume!
    bm = bmesh.new()
    add_lathe_bm(bm, [(0.358, 0.0), (0.355, 0.12), (0.31, 0.24), (0.20, 0.32), (0.04, 0.35)], 22, mat_idx=0, loc=(0, 0.0, HZ - 0.18))
    add_torus_bm(bm, 0.355, 0.028, 22, 8, (0, 0.0, HZ - 0.16), mat_idx=1) # Gold visor trim
    # Dramatic red/accent knight crest plume!
    add_sphere_bm(bm, 0.14, 12, 8, (0, 0.04, HZ + 0.24), (-0.15, 0, 0), scale=(0.35, 1.85, 0.85), mat_idx=2)
    finish_item("HAT_knight_helm", bm, [M_STEEL, M_GOLD, M_ACCENT], bind_mode="HEAD")

    # 6. Fantasy Pointed Wizard Hat!
    bm = bmesh.new()
    add_torus_bm(bm, 0.38, 0.13, 24, 10, (0, 0.0, HZ - 0.02), (0.08, 0, 0), (1.16, 1.16, 0.18), mat_idx=0)
    add_lathe_bm(bm, [(0.27, 0.0), (0.21, 0.16), (0.14, 0.34), (0.07, 0.50), (0.015, 0.62)], 20, mat_idx=0, loc=(0, 0.03, HZ - 0.01), rot=(-0.18, 0, 0))
    add_torus_bm(bm, 0.268, 0.032, 20, 8, (0, 0.01, HZ + 0.03), (0.08, 0, 0), mat_idx=1)
    finish_item("HAT_wizard_hat", bm, [M_ACCENT, M_GOLD], bind_mode="HEAD")

    # 7. Pirate Captain Tricorne Hat!
    bm = bmesh.new()
    add_lathe_bm(bm, [(0.27, 0.0), (0.25, 0.14), (0.18, 0.22), (0.03, 0.24)], 18, mat_idx=0, loc=(0, 0, HZ - 0.03))
    for i in range(3):
        ang = i * (2.0 * math.pi / 3.0) + math.pi * 0.5
        bx, by = math.cos(ang) * 0.24, math.sin(ang) * 0.24
        add_box_bm(bm, (0.44, 0.055, 0.18), (bx, by, HZ + 0.05), (0.24, 0, ang + math.pi*0.5), mat_idx=0, bevel=0.018)
        add_box_bm(bm, (0.45, 0.062, 0.035), (bx, by, HZ + 0.13), (0.24, 0, ang + math.pi*0.5), mat_idx=1, bevel=0.008)
    finish_item("HAT_pirate_hat", bm, [M_LEATHER, M_GOLD], bind_mode="HEAD")

    # 8. Traditional Conical Bamboo Kasa Hat!
    bm = bmesh.new()
    add_lathe_bm(bm, [(0.56, 0.00), (0.42, 0.09), (0.26, 0.18), (0.10, 0.25), (0.02, 0.27)], 24, mat_idx=0, loc=(0, 0, HZ - 0.02), rot=(0.05, 0, 0))
    add_torus_bm(bm, 0.555, 0.016, 24, 6, (0, 0, HZ - 0.02), (0.05, 0, 0), mat_idx=1)
    finish_item("HAT_straw_kasa", bm, [M_STRAW, M_ACCENT], bind_mode="HEAD")

    # 9. Iconic PEAK Red Spotted Mushroom Cap!
    bm = bmesh.new()
    add_lathe_bm(bm, [(0.45, 0.0), (0.49, 0.05), (0.47, 0.13), (0.39, 0.23), (0.26, 0.30), (0.11, 0.34), (0.02, 0.35)], 24, mat_idx=0, loc=(0, 0, HZ - 0.04), rot=(0.05, 0, 0))
    add_torus_bm(bm, 0.35, 0.075, 22, 8, (0, 0, HZ - 0.04), (0.05, 0, 0), (1.10, 1.10, 0.34), mat_idx=1)
    for sx, sy, sz in [(0, -0.39, 0.13), (0.34, -0.16, 0.12), (-0.34, -0.16, 0.12), (0.26, 0.26, 0.14), (-0.26, 0.26, 0.14), (0, 0.02, 0.30)]:
        add_sphere_bm(bm, 0.076, 10, 6, (sx, sy, HZ - 0.04 + sz), scale=(1.0, 1.0, 0.55), mat_idx=1)
    finish_item("HAT_mushroom_cap", bm, [M_MUSH, M_CREAM], bind_mode="HEAD")

    # 10. Royal Golden Medieval Crown!
    bm = bmesh.new()
    add_torus_bm(bm, 0.24, 0.042, 20, 8, (0, 0, HZ + 0.02), (0.06, 0, 0), mat_idx=0)
    for i in range(6):
        ang = i * (2.0 * math.pi / 6.0)
        cx, cy = math.cos(ang) * 0.24, math.sin(ang) * 0.24
        add_tube_bm(bm, (cx, cy, HZ + 0.04), (cx*1.08, cy*1.08, HZ + 0.19), 0.055, 0.015, 6, mat_idx=0, rings_n=2)
        add_sphere_bm(bm, 0.032, 8, 6, (cx*1.08, cy*1.08, HZ + 0.20), mat_idx=1 if i % 2 == 0 else 0)
    finish_item("HAT_crown", bm, [M_GOLD, M_ACCENT], bind_mode="HEAD")

    print("BUILT ALL 40 THEMED WARDROBE ITEMS (10 TOPS, 10 LOWERS, 10 FOOTWEAR, 10 HATS)!")
