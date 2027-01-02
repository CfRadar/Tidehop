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

    # =========================================================================
    # E. 2 ADMIN-EXCLUSIVE MYTHIC OUTFITS (Opposite Light & Dark!)
    #    - CLOTH_TOP_seraphim_gold : Radiant Seraphim (Glowing Multicolor Gold
    #      Robe + Layered 3D Feathered Angelic Wings + Floating Celestial Halo)
    #    - CLOTH_TOP_abyssal_void  : Abyssal Wraith (Tattered High-Collar Dark
    #      Purple Shadow Mantle + Swept Jagged Shadow Wings w/ Amethyst Glow)
    # =========================================================================
    M_MYTH_GOLD      = make_mat("Mat_Mythic_Gold",     "#ffe066", 0.22, 0.68, emission=0.85)
    M_MYTH_PRISM     = make_mat("Mat_Mythic_Prism",    "#fff2fa", 0.18, 0.35, emission=1.15)
    M_MYTH_HALO      = make_mat("Mat_Mythic_Halo",     "#fff4a8", 0.14, 0.78, emission=1.95)
    M_MYTH_VOID      = make_mat("Mat_Mythic_Void",     "#1a0b2e", 0.38, 0.32, emission=0.22)
    M_MYTH_VOID_TRIM = make_mat("Mat_Mythic_VoidTrim", "#2e124d", 0.30, 0.58, emission=0.45)
    M_MYTH_VOID_GLOW = make_mat("Mat_Mythic_VoidGlow", "#a855f7", 0.20, 0.20, emission=1.75)

    def build_part_obj(part_name, bm, mats, bind_mode="BODY"):
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        mesh = bpy.data.meshes.new(part_name + "_Mesh")
        bm.to_mesh(mesh)
        bm.free()
        for p in mesh.polygons:
            p.use_smooth = True
        mesh.validate(verbose=False)
        obj = bpy.data.objects.new(part_name, mesh)
        col_char.objects.link(obj)
        for m in mats:
            obj.data.materials.append(m)
        if bind_mode == "BODY":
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
        else:
            vg = obj.vertex_groups.new(name=bind_mode)
            vg.add(list(range(len(obj.data.vertices))), 1.0, 'REPLACE')
        return obj

    def join_mythic_outfit(full_name, parts):
        bpy.ops.object.select_all(action='DESELECT')
        base = parts[0]
        for o in parts:
            o.select_set(True)
        bpy.context.view_layer.objects.active = base
        bpy.ops.object.join()
        base.name = full_name
        base.data.name = full_name + "_Mesh"
        base.parent = arm_obj
        am = base.modifiers.new("Armature", 'ARMATURE')
        am.object = arm_obj
        base.select_set(False)
        return base

    def add_sculpted_feather(bm, root_pt, tip_pt, width, thickness, bend_y, mat_idx=0, segs=6):
        """Sculpt a graceful curved 3D tapered feather blade from root_pt to tip_pt."""
        p0, p1 = Vector(root_pt), Vector(tip_pt)
        span = p1 - p0
        ln = span.length
        if ln < 1e-4:
            return
        d = span.normalized()
        back_n = Vector((0.0, 1.0, 0.0))
        side_v = d.cross(back_n)
        if side_v.length < 1e-4:
            side_v = Vector((1.0, 0.0, 0.0))
        else:
            side_v.normalize()
        thick_v = side_v.cross(d).normalized()

        rings = []
        for i in range(segs + 1):
            t = i / float(segs)
            # Graceful airfoil-like feather profile: narrow quill -> plump mid -> pointed tip
            w_prof = math.sin(math.pow(t, 0.72) * math.pi)
            w = max(0.005, width * (0.22 + 0.85 * w_prof)) if t < 0.99 else 0.004
            th = max(0.004, thickness * (1.0 - t * 0.78))
            arch = math.sin(t * math.pi) * bend_y
            c = p0.lerp(p1, t) + thick_v * arch
            # 4-point diamond cross-section (crisp sculpted feather ridge!)
            v_l = bm.verts.new(c - side_v * w)
            v_f = bm.verts.new(c - thick_v * th)
            v_r = bm.verts.new(c + side_v * w)
            v_b = bm.verts.new(c + thick_v * th)
            rings.append((v_l, v_f, v_r, v_b))

        for i in range(segs):
            a, b = rings[i], rings[i + 1]
            for k in range(4):
                nk = (k + 1) % 4
                f = bm.faces.new((a[k], a[nk], b[nk], b[k]))
                f.material_index = mat_idx
        f0 = bm.faces.new(list(reversed(rings[0]))); f0.material_index = mat_idx
        f1 = bm.faces.new(list(rings[-1])); f1.material_index = mat_idx

    # -------------------------------------------------------------------------
    # ADMIN MYTHIC #1: RADIANT SERAPHIM (CLOTH_TOP_seraphim_gold)
    # -------------------------------------------------------------------------
    ser_mats = [M_MYTH_GOLD, M_MYTH_PRISM, M_MYTH_HALO]

    # 1a. Celestial Draped Golden Robe + Winged Pauldrons + Chest Medallion
    bm_ser_body = bmesh.new()
    prof_ser = [
        (0.355, 0.32),  # Graceful flared hem (GPU cloth-sim!)
        (0.310, 0.44),
        (0.278, 0.56),
        (0.276, 0.72),
        (0.228, 0.90),
        (0.145, 0.94),
    ]
    add_lathe_bm(bm_ser_body, prof_ser, 24, mat_idx=0, scale=(1.02, 0.88, 1.0))
    # Flared angelic sleeves with glowing prism cuffs
    add_sleeves(bm_ser_body, 0.52, 0.118, 0.098, mat_idx=0, cuff_mat=1)
    # Royal golden collar & front prism stole
    add_torus_bm(bm_ser_body, 0.165, 0.032, 20, 8, (0, 0, 0.92), mat_idx=2)
    add_box_bm(bm_ser_body, (0.11, 0.045, 0.46), (0, -0.235, 0.62), (0.06, 0, 0), mat_idx=1, bevel=0.014)
    # Glowing radiant diamond medallion on chest
    add_sphere_bm(bm_ser_body, 0.055, 8, 6, (0, -0.265, 0.78), scale=(0.85, 0.45, 1.25), mat_idx=2)
    # Sculpted layered celestial shoulder pauldrons
    for s in (-1.0, 1.0):
        add_sphere_bm(bm_ser_body, 0.135, 14, 10, (s * 0.25, 0.0, 0.88), (0, s * -0.28, 0), scale=(1.15, 0.92, 0.65), mat_idx=2)
        add_sphere_bm(bm_ser_body, 0.105, 12, 8,  (s * 0.30, 0.0, 0.84), (0, s * -0.40, 0), scale=(1.10, 0.85, 0.52), mat_idx=1)
    # Glowing golden waist girdle belt
    add_torus_bm(bm_ser_body, 0.278, 0.028, 22, 8, (0, 0, 0.57), scale=(1.02, 0.88, 1.0), mat_idx=2)
    ser_body_obj = build_part_obj("TMP_ser_body", bm_ser_body, ser_mats, bind_mode="BODY")

    # 1b. Grand Sculpted 3-Tier Angelic Feathered Wings (Wing_L & Wing_R!)
    ser_wing_objs = []
    for side, bname in [(-1.0, "Wing_L"), (1.0, "Wing_R")]:
        bm_w = bmesh.new()
        # Arched golden wing-arm spine sweeping out & up from back
        p_sh = Vector((side * 0.08, 0.16, 0.80))
        p_kn = Vector((side * 0.44, 0.30, 1.16))  # High graceful wing arch!
        p_tp = Vector((side * 0.96, 0.44, 1.26))  # Outer sweeping wingtip!
        add_tube_bm(bm_w, p_sh, p_kn, 0.042, 0.036, 10, mat_idx=2, rings_n=4)
        add_tube_bm(bm_w, p_kn, p_tp, 0.036, 0.018, 10, mat_idx=2, rings_n=4)
        add_sphere_bm(bm_w, 0.048, 10, 8, p_kn, mat_idx=2)

        # Tier 1: 9 Long Primary Feathers fanning majestically outward & downward
        for i in range(9):
            u = i / 8.0
            root = p_sh.lerp(p_kn, u * 2.0) if u < 0.5 else p_kn.lerp(p_tp, (u - 0.5) * 2.0)
            # Outer feathers sweep widest & highest; inner feathers curve down gracefully
            f_len = 0.50 + 0.46 * math.sin(u * math.pi * 0.82 + 0.25)
            ang_z = -0.78 + u * 1.15   # down (-0.78 rad) to sweeping up (+0.37 rad)
            dx = side * math.cos(ang_z) * f_len
            dz = math.sin(ang_z) * f_len - (1.0 - u) * 0.12
            dy = 0.10 + u * 0.14
            tip = root + Vector((dx, dy, dz))
            add_sculpted_feather(bm_w, root, tip, width=0.072, thickness=0.018, bend_y=0.045, mat_idx=(i % 2))

        # Tier 2: 7 Lush Secondary Mid-Layer Feathers
        for i in range(7):
            u = (i + 0.35) / 7.0
            root = p_sh.lerp(p_kn, min(1.0, u * 1.7)) if u < 0.58 else p_kn.lerp(p_tp, (u - 0.58) / 0.42)
            root = root + Vector((0, -0.028, 0.015))
            f_len = 0.34 + 0.28 * math.sin(u * math.pi * 0.85 + 0.2)
            ang_z = -0.72 + u * 1.02
            tip = root + Vector((side * math.cos(ang_z) * f_len, 0.06 + u * 0.09, math.sin(ang_z) * f_len - 0.08))
            add_sculpted_feather(bm_w, root, tip, width=0.062, thickness=0.016, bend_y=0.032, mat_idx=((i + 1) % 2))

        # Tier 3: 5 Upper Covert Gold Feathers hugging the wing arch
        for i in range(5):
            u = (i + 0.4) / 5.5
            root = p_sh.lerp(p_kn, u) + Vector((0, -0.045, 0.025))
            tip = root + Vector((side * (0.20 + u * 0.14), 0.03, -0.10 + u * 0.16))
            add_sculpted_feather(bm_w, root, tip, width=0.052, thickness=0.014, bend_y=0.022, mat_idx=2)

        ser_wing_objs.append(build_part_obj(f"TMP_ser_{bname}", bm_w, ser_mats, bind_mode=bname))

    # 1c. Sculpted Floating Celestial Halo Ring (bound 100% to Head!)
    bm_halo = bmesh.new()
    HALO_Z = 1.66
    add_torus_bm(bm_halo, 0.255, 0.024, 28, 10, (0, 0.02, HALO_Z), (-0.10, 0, 0), mat_idx=2)
    add_torus_bm(bm_halo, 0.215, 0.010, 24, 8,  (0, 0.02, HALO_Z + 0.012), (-0.10, 0, 0), mat_idx=1)
    # 4 Radiant star-diamond accents around the halo!
    for k in range(4):
        ang = k * (math.pi * 0.5)
        hx = math.cos(ang) * 0.255
        hy = 0.02 + math.sin(ang) * 0.255
        add_sphere_bm(bm_halo, 0.034, 8, 6, (hx, hy, HALO_Z + 0.028), scale=(0.65, 0.65, 1.45), mat_idx=1)
    ser_halo_obj = build_part_obj("TMP_ser_halo", bm_halo, ser_mats, bind_mode="Head")

    join_mythic_outfit("CLOTH_TOP_seraphim_gold", [ser_body_obj, ser_wing_objs[0], ser_wing_objs[1], ser_halo_obj])

    # -------------------------------------------------------------------------
    # ADMIN MYTHIC #2: ABYSSAL WRAITH (CLOTH_TOP_abyssal_void)
    # -------------------------------------------------------------------------
    void_mats = [M_MYTH_VOID, M_MYTH_VOID_TRIM, M_MYTH_VOID_GLOW]

    # 2a. Tattered High-Collar Dark-Purple Shadow Mantle + Spiked Pauldrons + Glowing Rune
    bm_void_body = bmesh.new()
    prof_void = [
        (0.365, 0.30),  # Wide dramatic tattered cloak hem (GPU cloth-sim!)
        (0.315, 0.44),
        (0.280, 0.56),
        (0.278, 0.72),
        (0.232, 0.90),
        (0.150, 0.94),
    ]
    add_lathe_bm(bm_void_body, prof_void, 24, mat_idx=0, scale=(1.02, 0.88, 1.0))
    # Dark jagged sleeves with glowing violet wrist runes
    add_sleeves(bm_void_body, 0.52, 0.118, 0.095, mat_idx=0, cuff_mat=2)
    # Dramatic upturned arcane high collar framing the back of the neck/head!
    for i in range(7):
        ang = -0.35 + (i / 6.0) * (math.pi + 0.70)  # wraps around back (+Y)
        cx = math.cos(ang) * 0.21
        cy = math.sin(ang) * 0.20 + 0.03
        ch = 0.18 + 0.09 * math.sin((i / 6.0) * math.pi)
        add_box_bm(bm_void_body, (0.095, 0.028, ch), (cx, cy, 0.92 + ch * 0.42), (-0.28, 0, ang - math.pi * 0.5), mat_idx=1, bevel=0.008)
    # Jagged spiked obsidian shoulder pauldrons with glowing amethyst cores
    for s in (-1.0, 1.0):
        add_sphere_bm(bm_void_body, 0.135, 10, 8, (s * 0.26, 0.0, 0.88), (0, s * -0.25, 0), scale=(1.18, 0.90, 0.62), mat_idx=1)
        # Twin upward curved dark spikes on each shoulder!
        add_tube_bm(bm_void_body, (s * 0.26, 0.0, 0.90), (s * 0.39, 0.03, 1.09), 0.042, 0.008, 6, mat_idx=1, rings_n=3)
        add_tube_bm(bm_void_body, (s * 0.31, 0.02, 0.86), (s * 0.44, 0.05, 0.97), 0.030, 0.006, 6, mat_idx=2, rings_n=3)
    # Glowing amethyst void chest sigil & dark shadow waist sash
    add_torus_bm(bm_void_body, 0.282, 0.028, 20, 8, (0, 0, 0.57), scale=(1.02, 0.88, 1.0), mat_idx=1)
    add_sphere_bm(bm_void_body, 0.052, 6, 4, (0, -0.262, 0.77), scale=(0.75, 0.40, 1.35), mat_idx=2)
    # Tattered lower shadow strips hanging around the hem (kept snug near robe hem so lotus/sit never stretches!)
    for k in range(8):
        ang = k * (2.0 * math.pi / 8.0) + 0.2
        rx, ry = math.cos(ang) * 0.35, math.sin(ang) * 0.31
        add_tube_bm(bm_void_body, (rx, ry, 0.36), (rx * 1.05, ry * 1.05, 0.27 - (k % 2) * 0.025), 0.038, 0.008, 5, mat_idx=(2 if k % 3 == 0 else 0), rings_n=2)
    void_body_obj = build_part_obj("TMP_void_body", bm_void_body, void_mats, bind_mode="BODY")

    # 2b. Grand Sculpted Jagged Dark-Purple Shadow Wings (Wing_L & Wing_R!)
    void_wing_objs = []
    for side, bname in [(-1.0, "Wing_L"), (1.0, "Wing_R")]:
        bm_vw = bmesh.new()
        p_sh = Vector((side * 0.08, 0.16, 0.80))
        p_kn = Vector((side * 0.46, 0.28, 1.24))   # Dramatic sharp high apex!
        p_cl = Vector((side * 0.50, 0.20, 1.39))   # Curved obsidian wing-claw spike!
        p_tp = Vector((side * 1.08, 0.42, 1.32))   # Sweeping outer jagged tip!

        # Main dark-bone wing arms & apex claw
        add_tube_bm(bm_vw, p_sh, p_kn, 0.040, 0.032, 8, mat_idx=1, rings_n=4)
        add_tube_bm(bm_vw, p_kn, p_tp, 0.032, 0.012, 8, mat_idx=1, rings_n=4)
        add_tube_bm(bm_vw, p_kn, p_cl, 0.028, 0.006, 6, mat_idx=2, rings_n=3)

        # 4 Sweeping curved wing finger-ribs radiating from knuckle
        ribs = [
            (p_kn, p_tp),
            (p_kn, Vector((side * 0.96, 0.44, 0.94))),
            (p_kn, Vector((side * 0.74, 0.38, 0.62))),
            (p_kn, Vector((side * 0.44, 0.30, 0.44))),
            (p_sh, Vector((side * 0.18, 0.24, 0.42))),
        ]
        for r0, r1 in ribs[1:]:
            add_tube_bm(bm_vw, r0, r1, 0.022, 0.008, 6, mat_idx=1, rings_n=4)
            # Glowing amethyst needle tip at end of every wing rib!
            d_tip = (r1 - r0).normalized()
            add_tube_bm(bm_vw, r1, r1 + d_tip * 0.10, 0.010, 0.002, 5, mat_idx=2, rings_n=2)

        # Sculpted 3D webbed shadow membranes stretched between consecutive ribs!
        for ri in range(len(ribs) - 1):
            a0, a1 = ribs[ri]
            b0, b1 = ribs[ri + 1]
            # Build scalloped curved membrane with thickness (front & back faces)
            steps = 4
            front_v = []
            back_v = []
            thick = Vector((0.0, 0.014, 0.0))
            for s_i in range(steps + 1):
                t = s_i / float(steps)
                # Scalloped inward curve on outer edge between wingtips!
                p_a = a0.lerp(a1, t)
                p_b = b0.lerp(b1, t)
                mid = p_a.lerp(p_b, 0.5)
                if s_i == steps:
                    # Scallop inward toward wing knuckle for iconic bat/wraith silhouette!
                    mid = mid.lerp(p_kn, 0.24)
                elif s_i == steps - 1:
                    mid = mid.lerp(p_kn, 0.08)
                row_f = [bm_vw.verts.new(p_a - thick), bm_vw.verts.new(mid - thick * 1.15), bm_vw.verts.new(p_b - thick)]
                row_b = [bm_vw.verts.new(p_a + thick), bm_vw.verts.new(mid + thick * 1.15), bm_vw.verts.new(p_b + thick)]
                front_v.append(row_f)
                back_v.append(row_b)

            for s_i in range(steps):
                is_edge = (s_i == steps - 1)
                mat_f = 2 if is_edge else 0
                for j in range(2):
                    f1 = bm_vw.faces.new((front_v[s_i][j], front_v[s_i][j+1], front_v[s_i+1][j+1], front_v[s_i+1][j]))
                    f1.material_index = mat_f
                    f2 = bm_vw.faces.new((back_v[s_i][j+1], back_v[s_i][j], back_v[s_i+1][j], back_v[s_i+1][j+1]))
                    f2.material_index = mat_f
            # Close outer scalloped rim
            for j in range(2):
                fr = bm_vw.faces.new((front_v[-1][j], front_v[-1][j+1], back_v[-1][j+1], back_v[-1][j]))
                fr.material_index = 2

        void_wing_objs.append(build_part_obj(f"TMP_void_{bname}", bm_vw, void_mats, bind_mode=bname))

    join_mythic_outfit("CLOTH_TOP_abyssal_void", [void_body_obj, void_wing_objs[0], void_wing_objs[1]])

    # -------------------------------------------------------------------------
    # ADMIN MYTHIC LOWERS (2): Seraphim Legplates & Abyssal Shadow Tassets
    # -------------------------------------------------------------------------
    # 1. Radiant Seraphim Legplates (CLOTH_LOW_seraphim_greaves)
    bm = bmesh.new()
    # Ornate golden pelvis & celestial hip skirt-tassets
    add_lathe_bm(bm, [(0.258, 0.42), (0.270, 0.50), (0.262, 0.56)], 22, mat_idx=0, scale=(1.0, 0.86, 1.0))
    add_torus_bm(bm, 0.268, 0.028, 22, 8, (0, 0, 0.55), scale=(1.0, 0.86, 1.0), mat_idx=2)
    # Front prism waist tabard & glowing side hip plates
    add_box_bm(bm, (0.11, 0.036, 0.22), (0, -0.232, 0.43), (0.12, 0, 0), mat_idx=1, bevel=0.012)
    for s in (-1.0, 1.0):
        # Golden armored legs
        add_tube_bm(bm, (s*0.142, 0, 0.46), (s*0.148, 0, 0.10), 0.116, 0.096, 14, mat_idx=0, rings_n=6)
        # Sculpted glowing prism knee guard + mini wing-fins on knees!
        add_sphere_bm(bm, 0.068, 10, 8, (s*0.146, -0.075, 0.23), scale=(0.95, 0.60, 1.25), mat_idx=2)
        add_sculpted_feather(bm, (s*0.21, 0.0, 0.23), (s*0.33, 0.06, 0.30), 0.038, 0.012, 0.015, mat_idx=1, segs=4)
        # Flowing golden hip tasset plates
        add_box_bm(bm, (0.045, 0.17, 0.22), (s*0.255, 0.0, 0.44), (0, s*-0.22, 0), mat_idx=2, bevel=0.012)
    finish_item("LOW_seraphim_greaves", bm, ser_mats, cloth_sim=True)

    # 2. Abyssal Wraith Shadow Tassets (CLOTH_LOW_abyssal_greaves)
    bm = bmesh.new()
    add_lathe_bm(bm, [(0.262, 0.42), (0.272, 0.50), (0.264, 0.56)], 22, mat_idx=0, scale=(1.0, 0.86, 1.0))
    add_torus_bm(bm, 0.270, 0.028, 20, 8, (0, 0, 0.55), scale=(1.0, 0.86, 1.0), mat_idx=1)
    # Glowing amethyst belt buckle & tattered dark front drape
    add_sphere_bm(bm, 0.045, 6, 4, (0, -0.245, 0.54), scale=(0.85, 0.45, 1.25), mat_idx=2)
    add_box_bm(bm, (0.10, 0.032, 0.22), (0, -0.232, 0.42), (0.14, 0, 0), mat_idx=0, bevel=0.008)
    for s in (-1.0, 1.0):
        # Dark obsidian armored legs with glowing violet side-stripes
        add_tube_bm(bm, (s*0.142, 0, 0.46), (s*0.148, 0, 0.10), 0.118, 0.098, 14, mat_idx=0, rings_n=6)
        # Jagged obsidian knee spike with glowing amethyst tip
        add_tube_bm(bm, (s*0.146, -0.070, 0.23), (s*0.155, -0.165, 0.28), 0.040, 0.006, 6, mat_idx=2, rings_n=3)
        # Pointed obsidian side tasset plates
        add_box_bm(bm, (0.042, 0.18, 0.23), (s*0.260, 0.0, 0.44), (0, s*-0.24, 0), mat_idx=1, bevel=0.008)
        add_tube_bm(bm, (s*0.265, 0.0, 0.35), (s*0.310, 0.02, 0.26), 0.026, 0.005, 5, mat_idx=2, rings_n=2)
    finish_item("LOW_abyssal_greaves", bm, void_mats, cloth_sim=True)

    # -------------------------------------------------------------------------
    # ADMIN MYTHIC SHOES (2): Winged Seraphim Boots & Abyssal Wraith Boots
    # -------------------------------------------------------------------------
    # 1. Winged Seraphim Boots (SHOE_seraphim_boots)
    bm = bmesh.new()
    for s in (-1.0, 1.0):
        # Sleek golden armored boot + glowing prism sole + ankle collar
        add_sphere_bm(bm, 0.098, 14, 10, (s*0.148, -0.068, 0.062), scale=(1.04, 1.62, 0.68), mat_idx=0)
        add_tube_bm(bm, (s*0.148, 0.0, 0.06), (s*0.148, 0.0, 0.21), 0.098, 0.104, 14, mat_idx=0, rings_n=3)
        add_torus_bm(bm, 0.104, 0.020, 14, 6, (s*0.148, 0.0, 0.21), mat_idx=2)
        add_box_bm(bm, (0.185, 0.30, 0.024), (s*0.148, -0.068, 0.015), mat_idx=1, bevel=0.008)
        # Sculpted mini celestial wings on outer ankles!
        add_sculpted_feather(bm, (s*0.23, 0.02, 0.14), (s*0.36, 0.16, 0.24), 0.044, 0.012, 0.018, mat_idx=1, segs=4)
        add_sculpted_feather(bm, (s*0.23, 0.02, 0.11), (s*0.34, 0.15, 0.16), 0.038, 0.010, 0.014, mat_idx=2, segs=4)
    finish_item("SHOE_seraphim_boots", bm, ser_mats)

    # 2. Abyssal Wraith Boots (SHOE_abyssal_boots)
    bm = bmesh.new()
    for s in (-1.0, 1.0):
        # Dark obsidian armored boot + glowing amethyst sole & cuff
        add_sphere_bm(bm, 0.100, 14, 10, (s*0.148, -0.068, 0.062), scale=(1.06, 1.65, 0.70), mat_idx=0)
        add_tube_bm(bm, (s*0.148, 0.0, 0.06), (s*0.148, 0.0, 0.22), 0.100, 0.106, 14, mat_idx=1, rings_n=3)
        add_torus_bm(bm, 0.106, 0.022, 14, 6, (s*0.148, 0.0, 0.22), mat_idx=2)
        add_box_bm(bm, (0.190, 0.30, 0.024), (s*0.148, -0.068, 0.015), mat_idx=2, bevel=0.008)
        # Glowing violet toe-claw & swept obsidian ankle spikes!
        add_tube_bm(bm, (s*0.148, -0.195, 0.055), (s*0.148, -0.275, 0.095), 0.028, 0.005, 6, mat_idx=2, rings_n=2)
        add_tube_bm(bm, (s*0.23, 0.01, 0.15), (s*0.34, 0.13, 0.25), 0.026, 0.005, 6, mat_idx=1, rings_n=2)
        add_tube_bm(bm, (s*0.23, 0.02, 0.11), (s*0.32, 0.12, 0.16), 0.020, 0.004, 6, mat_idx=2, rings_n=2)
    finish_item("SHOE_abyssal_boots", bm, void_mats)

    # -------------------------------------------------------------------------
    # ADMIN MYTHIC HATS (2): Seraphim Sun Crown & Abyssal Wraith Horns
    # -------------------------------------------------------------------------
    # 1. Radiant Seraphim Sun Crown (HAT_seraphim_crown)
    bm = bmesh.new()
    # Sculpted celestial golden diadem band + sunburst rays + twin mini temple wings!
    add_torus_bm(bm, 0.305, 0.030, 26, 8, (0, 0.0, HZ - 0.02), (0.05, 0, 0), mat_idx=0)
    add_torus_bm(bm, 0.295, 0.014, 24, 6, (0, 0.0, HZ + 0.02), (0.05, 0, 0), mat_idx=2)
    # 7 Radiant sunburst spires curving upward (tallest at center front!)
    for i in range(7):
        u = (i - 3) / 3.0  # -1..+1 across front/sides
        ang = -math.pi * 0.5 + u * 1.35
        bx, by = math.cos(ang) * 0.305, math.sin(ang) * 0.305
        h = 0.28 - abs(u) * 0.11
        add_tube_bm(bm, (bx, by, HZ), (bx * 1.14, by * 1.14, HZ + h), 0.032, 0.005, 6, mat_idx=(2 if i % 2 == 0 else 1), rings_n=3)
    # Glowing prism diamond centerpiece at front brow
    add_sphere_bm(bm, 0.052, 8, 6, (0, -0.325, HZ + 0.06), scale=(0.75, 0.45, 1.35), mat_idx=1)
    # Twin sculpted mini glowing temple wings on left/right of head!
    for s in (-1.0, 1.0):
        add_sculpted_feather(bm, (s*0.32, -0.02, HZ + 0.00), (s*0.56, 0.16, HZ + 0.16), 0.050, 0.012, 0.020, mat_idx=1, segs=4)
        add_sculpted_feather(bm, (s*0.32,  0.00, HZ - 0.04), (s*0.52, 0.18, HZ + 0.04), 0.042, 0.010, 0.016, mat_idx=2, segs=4)
    finish_item("HAT_seraphim_crown", bm, ser_mats, bind_mode="HEAD")

    # 2. Abyssal Wraith Horns & Void Crown (HAT_abyssal_horns)
    bm = bmesh.new()
    # Jagged dark-obsidian circlet band
    add_torus_bm(bm, 0.312, 0.032, 22, 8, (0, 0.0, HZ - 0.03), (0.06, 0, 0), mat_idx=1)
    # Floating glowing amethyst crystal diamond above the forehead!
    add_sphere_bm(bm, 0.058, 6, 4, (0, -0.32, HZ + 0.14), scale=(0.72, 0.52, 1.55), mat_idx=2)
    # Dramatic curved sweeping dark-purple obsidian horns (multi-segment organic curve!)
    for s in (-1.0, 1.0):
        pts = [
            Vector((s*0.20, -0.18, HZ + 0.00)),
            Vector((s*0.34, -0.12, HZ + 0.12)),
            Vector((s*0.44, -0.02, HZ + 0.28)),
            Vector((s*0.42,  0.10, HZ + 0.44)),
            Vector((s*0.33,  0.18, HZ + 0.56)),
        ]
        rads = [0.072, 0.058, 0.042, 0.024, 0.006]
        for k in range(len(pts) - 1):
            add_tube_bm(bm, pts[k], pts[k+1], rads[k], rads[k+1], 10, mat_idx=(2 if k == len(pts) - 2 else 0), rings_n=3)
        # Glowing violet horn-rings around the base
        add_torus_bm(bm, 0.064, 0.014, 12, 6, pts[0].lerp(pts[1], 0.45), (0.35, s*0.65, 0), mat_idx=2)
        # Secondary smaller jagged crown spikes along sides
        add_tube_bm(bm, (s*0.29, 0.06, HZ - 0.01), (s*0.38, 0.14, HZ + 0.16), 0.032, 0.005, 6, mat_idx=1, rings_n=2)
    finish_item("HAT_abyssal_horns", bm, void_mats, bind_mode="HEAD")

    print("BUILT ALL 48 THEMED WARDROBE ITEMS (40 STANDARD + 8 ADMIN MYTHIC FULL SETS)!")
