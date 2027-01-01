import bpy
import bmesh
import math
import os

# ============================================================================
# Export clean, origin-centered 3D Table Game Prefabs -> table_games.glb
# Each prefab is a single clean hierarchy centered at (0,0,0) with Z=0 at base!
# ============================================================================

def clear_scene():
    for obj in list(bpy.data.objects): bpy.data.objects.remove(obj, do_unlink=True)
    for mesh in list(bpy.data.meshes): bpy.data.meshes.remove(mesh, do_unlink=True)
    for mat in list(bpy.data.materials): bpy.data.materials.remove(mat, do_unlink=True)

def hex_rgba(h):
    h = h.lstrip('#')
    r, g, b = int(h[0:2], 16)/255.0, int(h[2:4], 16)/255.0, int(h[4:6], 16)/255.0
    lin = lambda c: c/12.92 if c <= 0.04045 else ((c+0.055)/1.055)**2.4
    return (lin(r), lin(g), lin(b), 1.0)

MATS = {}
def get_mat(name, hex_col, roughness=0.50, metallic=0.0, emission=None, em_str=0.0):
    if name in MATS: return MATS[name]
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = hex_rgba(hex_col)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if emission and "Emission Color" in bsdf.inputs:
        bsdf.inputs["Emission Color"].default_value = hex_rgba(emission)
        bsdf.inputs["Emission Strength"].default_value = em_str
    MATS[name] = mat
    return mat

def make_empty(name, parent=None, loc=(0,0,0)):
    e = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(e)
    e.location = loc
    if parent: e.parent = parent
    return e

def make_box(name, size, loc=(0,0,0), rot=(0,0,0), mat=None, bevel=0.0, parent=None):
    mesh = bpy.data.meshes.new(name + "_M")
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=size, verts=bm.verts)
    if bevel > 0:
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bevel, segments=2, affect='EDGES', clamp_overlap=True)
    bm.to_mesh(mesh); bm.free()
    obj.location = loc; obj.rotation_euler = rot
    if mat: obj.data.materials.append(mat)
    for p in obj.data.polygons: p.use_smooth = (bevel > 0)
    if parent: obj.parent = parent
    return obj

def make_cyl(name, r, h, segs=18, loc=(0,0,0), rot=(0,0,0), mat=None, bevel=0.0, parent=None):
    mesh = bpy.data.meshes.new(name + "_M")
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=segs, radius1=r, radius2=r, depth=h)
    if bevel > 0:
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bevel, segments=2, affect='EDGES', clamp_overlap=True)
    bm.to_mesh(mesh); bm.free()
    obj.location = loc; obj.rotation_euler = rot
    if mat: obj.data.materials.append(mat)
    for p in obj.data.polygons: p.use_smooth = True
    if parent: obj.parent = parent
    return obj

def make_torus(name, major_r, minor_r, maj_seg=22, min_seg=10, loc=(0,0,0), mat=None, parent=None):
    bpy.ops.mesh.primitive_torus_add(major_radius=major_r, minor_radius=minor_r,
                                     major_segments=maj_seg, minor_segments=min_seg, location=loc)
    obj = bpy.context.active_object
    obj.name = name
    if mat: obj.data.materials.append(mat)
    for p in obj.data.polygons: p.use_smooth = True
    if parent: obj.parent = parent
    return obj

def build_prefabs_and_export():
    clear_scene()

    m_walnut = get_mat("Mat_TG_Walnut",   "#5a3924", 0.56)
    m_maple  = get_mat("Mat_TG_Maple",    "#edd4a6", 0.44)
    m_cream  = get_mat("Mat_TG_Cream",    "#fff5e1", 0.48)
    m_coral  = get_mat("Mat_TG_Coral",    "#e05344", 0.36)
    m_gold   = get_mat("Mat_TG_Gold",     "#f4be3b", 0.32, 0.15)
    m_blue   = get_mat("Mat_TG_Blue",     "#3370c4", 0.38)
    m_cobalt = get_mat("Mat_TG_Cobalt",   "#26538f", 0.42)
    m_pine   = get_mat("Mat_TG_Pine",     "#3d8a55", 0.42)
    m_teal   = get_mat("Mat_TG_Teal",     "#2ea89c", 0.36)
    m_espr   = get_mat("Mat_TG_Espresso", "#261d17", 0.42)
    m_felt   = get_mat("Mat_TG_Felt",     "#2f6347", 0.84)
    m_pocket = get_mat("Mat_TG_Pocket",   "#18120e", 0.80)
    m_ruby   = get_mat("Mat_TG_Ruby",     "#d62b4b", 0.28)
    m_mgold  = get_mat("Mat_TG_MetalGold","#f2c249", 0.26, 0.65)
    m_amber  = get_mat("Mat_TG_Lantern",  "#ffe28a", 0.20, 0.0, "#ffba42", 3.0)
    m_moon   = get_mat("Mat_TG_Moon",     "#b8e8ff", 0.20, 0.0, "#6ecbff", 3.0)

    # --- 1. PREFAB_BOARD_ttt ---
    p = make_empty("PREFAB_BOARD_ttt")
    make_box("ttt_base",  (0.76, 0.76, 0.048), (0, 0, 0.024), mat=m_walnut, bevel=0.012, parent=p)
    make_box("ttt_inlay", (0.68, 0.68, 0.012), (0, 0, 0.048), mat=m_maple,  bevel=0.004, parent=p)
    for off in (-0.112, 0.112):
        make_box("ttt_bx", (0.66, 0.026, 0.024), (0, off, 0.056), mat=m_walnut, bevel=0.005, parent=p)
        make_box("ttt_by", (0.026, 0.66, 0.024), (off, 0, 0.056), mat=m_walnut, bevel=0.005, parent=p)

    # PREFAB_PIECE_ttt_x & PREFAB_PIECE_ttt_o
    px = make_empty("PREFAB_PIECE_ttt_x")
    make_box("tx_a", (0.145, 0.036, 0.034), (0,0,0.017), (0,0, math.pi*0.25), mat=m_coral, bevel=0.007, parent=px)
    make_box("tx_b", (0.145, 0.036, 0.034), (0,0,0.017), (0,0,-math.pi*0.25), mat=m_coral, bevel=0.007, parent=px)
    po = make_empty("PREFAB_PIECE_ttt_o")
    make_torus("to_ring", 0.062, 0.021, loc=(0,0,0.021), mat=m_teal, parent=po)

    # --- 2. PREFAB_BOARD_c4 ---
    p = make_empty("PREFAB_BOARD_c4")
    make_box("c4_fL",   (0.07, 0.30, 0.045), (-0.39, 0, 0.022), mat=m_walnut, bevel=0.01, parent=p)
    make_box("c4_fR",   (0.07, 0.30, 0.045), ( 0.39, 0, 0.022), mat=m_walnut, bevel=0.01, parent=p)
    make_box("c4_tray", (0.76, 0.14, 0.036), (0, 0, 0.020), mat=m_cobalt, bevel=0.008, parent=p)
    make_box("c4_pL",   (0.048, 0.068, 0.62), (-0.37, 0, 0.34), mat=m_cobalt, bevel=0.01, parent=p)
    make_box("c4_pR",   (0.048, 0.068, 0.62), ( 0.37, 0, 0.34), mat=m_cobalt, bevel=0.01, parent=p)
    make_box("c4_top",  (0.78,  0.070, 0.046), (0, 0, 0.64), mat=m_cobalt, bevel=0.01, parent=p)
    for col in range(8):
        make_box(f"c4_v{col}", (0.018, 0.062, 0.58), (-0.35 + col * 0.10, 0, 0.34), mat=m_blue, bevel=0.004, parent=p)
    for row in range(7):
        make_box(f"c4_h{row}", (0.72, 0.062, 0.018), (0, 0, 0.055 + row * 0.095), mat=m_blue, bevel=0.004, parent=p)

    # PREFAB_PIECE_c4_p1 & PREFAB_PIECE_c4_p2
    pc1 = make_empty("PREFAB_PIECE_c4_p1")
    make_cyl("c4d1", 0.039, 0.042, 18, rot=(math.pi*0.5, 0, 0), mat=m_coral, bevel=0.006, parent=pc1)
    pc2 = make_empty("PREFAB_PIECE_c4_p2")
    make_cyl("c4d2", 0.039, 0.042, 18, rot=(math.pi*0.5, 0, 0), mat=m_gold, bevel=0.006, parent=pc2)

    # --- 3. PREFAB_BOARD_checkers ---
    p = make_empty("PREFAB_BOARD_checkers")
    make_box("chk_frame", (0.86, 0.86, 0.046), (0, 0, 0.023), mat=m_walnut, bevel=0.014, parent=p)
    sq = 0.092
    for r in range(8):
        for c in range(8):
            is_dark = ((r + c) % 2 == 1)
            make_box(f"chk_s_{r}_{c}", (sq - 0.002, sq - 0.002, 0.012),
                     ((c - 3.5)*sq, (r - 3.5)*sq, 0.048), mat=(m_walnut if is_dark else m_cream), parent=p)

    for nm, mcol, king in [
        ("PREFAB_PIECE_chk_1", m_coral, False), ("PREFAB_PIECE_chk_2", m_coral, True),
        ("PREFAB_PIECE_chk_3", m_espr,  False), ("PREFAB_PIECE_chk_4", m_espr,  True)
    ]:
        pk = make_empty(nm)
        make_cyl(nm+"_b", 0.035, 0.020, 16, (0,0,0.010), mat=mcol, bevel=0.004, parent=pk)
        if king:
            make_cyl(nm+"_t", 0.033, 0.018, 16, (0,0,0.028), mat=mcol, bevel=0.004, parent=pk)
            make_torus(nm+"_c", 0.020, 0.006, loc=(0,0,0.040), mat=m_mgold, parent=pk)

    # --- 4. PREFAB_BOARD_ludo ---
    p = make_empty("PREFAB_BOARD_ludo")
    make_box("ludo_base", (0.88, 0.88, 0.044), (0,0,0.022), mat=m_walnut, bevel=0.012, parent=p)
    make_box("ludo_top",  (0.80, 0.80, 0.010), (0,0,0.046), mat=m_cream, parent=p)
    ycols = [m_coral, m_blue, m_pine, m_gold]
    ypos  = [(-0.24, -0.24), (-0.24, 0.24), (0.24, 0.24), (0.24, -0.24)]
    for i, (yx, yy) in enumerate(ypos):
        make_box(f"ludo_y{i}", (0.31, 0.31, 0.014), (yx, yy, 0.052), mat=ycols[i], bevel=0.004, parent=p)
        make_box(f"ludo_yi{i}", (0.21, 0.21, 0.016), (yx, yy, 0.054), mat=m_cream, bevel=0.003, parent=p)
    make_box("ludo_s0", (0.26, 0.055, 0.014), (-0.21, 0, 0.052), mat=m_coral, parent=p)
    make_box("ludo_s1", (0.055, 0.26, 0.014), (0,  0.21, 0.052), mat=m_blue,  parent=p)
    make_box("ludo_s2", (0.26, 0.055, 0.014), ( 0.21, 0, 0.052), mat=m_pine,  parent=p)
    make_box("ludo_s3", (0.055, 0.26, 0.014), (0, -0.21, 0.052), mat=m_gold,  parent=p)
    make_box("ludo_ctr",(0.14, 0.14, 0.022),  (0, 0, 0.058),     mat=m_mgold, bevel=0.006, parent=p)

    for i, mc in enumerate(ycols):
        pp = make_empty(f"PREFAB_PIECE_ludo_{i}")
        make_cyl(f"lp_b{i}", 0.022, 0.044, 14, (0,0,0.022), mat=mc, bevel=0.004, parent=pp)
        bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=8, radius=0.019, location=(0,0,0.052))
        sp = bpy.context.active_object; sp.name = f"lp_h{i}"; sp.data.materials.append(mc); sp.parent = pp
        for f in sp.data.polygons: f.use_smooth = True

    pd = make_empty("PREFAB_PROP_dice")
    make_box("dice_b", (0.072, 0.072, 0.072), (0,0,0.036), mat=m_cream, bevel=0.014, parent=pd)
    for px0, py0 in ((-0.016,-0.016),(0.016,0.016),(-0.016,0.016),(0.016,-0.016),(0,0)):
        make_cyl("dice_pt", 0.006, 0.004, 10, (px0, py0, 0.072), mat=m_espr, parent=pd)

    # --- 5. PREFAB_BOARD_carrom ---
    p = make_empty("PREFAB_BOARD_carrom")
    make_box("car_surf",  (0.86, 0.86, 0.036), (0, 0, 0.018), mat=m_maple, bevel=0.004, parent=p)
    make_box("car_railN", (0.98, 0.068, 0.058), (0,  0.456, 0.029), mat=m_walnut, bevel=0.012, parent=p)
    make_box("car_railS", (0.98, 0.068, 0.058), (0, -0.456, 0.029), mat=m_walnut, bevel=0.012, parent=p)
    make_box("car_railE", (0.068, 0.85, 0.058), ( 0.456, 0, 0.029), mat=m_walnut, bevel=0.012, parent=p)
    make_box("car_railW", (0.068, 0.85, 0.058), (-0.456, 0, 0.029), mat=m_walnut, bevel=0.012, parent=p)
    for kx in (-0.37, 0.37):
        for ky in (-0.37, 0.37):
            make_cyl("car_pk", 0.048, 0.008, 16, (kx, ky, 0.036), mat=m_pocket, parent=p)
    make_torus("car_ring", 0.132, 0.005, loc=(0, 0, 0.038), mat=m_ruby, parent=p)
    for bpos, bsize in [((0,-0.30,0.038),(0.50,0.010,0.003)),((0,0.30,0.038),(0.50,0.010,0.003)),
                        ((-0.30,0,0.038),(0.010,0.50,0.003)),((0.30,0,0.038),(0.010,0.50,0.003))]:
        make_box("car_ln", bsize, bpos, mat=m_walnut, parent=p)
    for bx, by in [(-0.25,-0.30),(0.25,-0.30),(-0.25,0.30),(0.25,0.30),(-0.30,-0.25),(-0.30,0.25),(0.30,-0.25),(0.30,0.25)]:
        make_cyl("car_dt", 0.014, 0.004, 10, (bx, by, 0.038), mat=m_ruby, parent=p)

    for nm, mc in [("PREFAB_PIECE_car_0", m_cream), ("PREFAB_PIECE_car_1", m_espr), ("PREFAB_PIECE_car_2", m_ruby)]:
        pk = make_empty(nm)
        make_cyl(nm+"_c", 0.025, 0.014, 16, (0,0,0.007), mat=mc, bevel=0.003, parent=pk)
    ps = make_empty("PREFAB_PIECE_car_striker")
    make_cyl("car_st_b", 0.036, 0.018, 18, (0,0,0.009), mat=m_gold, bevel=0.004, parent=ps)
    make_torus("car_st_r", 0.022, 0.004, loc=(0,0,0.019), mat=m_pine, parent=ps)

    # --- 6. PREFAB_BOARD_cards (UNO & Classic Cards Felt Mat + Deck) ---
    p = make_empty("PREFAB_BOARD_cards")
    make_cyl("cards_mat", 0.48, 0.016, 28, (0,0,0.008), mat=m_felt, bevel=0.004, parent=p)
    make_torus("cards_trim", 0.475, 0.012, maj_seg=28, loc=(0,0,0.014), mat=m_mgold, parent=p)
    for k in range(6):
        make_box(f"cards_dk{k}", (0.095, 0.140, 0.007), (-0.11, 0, 0.020 + k*0.008), (0,0,0.08+(k%2)*0.03), mat=m_espr, bevel=0.002, parent=p)
    make_box("cards_dk_top", (0.068, 0.102, 0.003), (-0.11, 0, 0.066), (0,0,0.28), mat=m_coral, parent=p)

    # Reusable colored card prefab for live discard pile & spectator player hands!
    for nm, mc in [("PREFAB_CARD_R", m_coral), ("PREFAB_CARD_Y", m_gold), ("PREFAB_CARD_G", m_pine),
                   ("PREFAB_CARD_B", m_blue),  ("PREFAB_CARD_W", m_espr), ("PREFAB_CARD_C", m_cream)]:
        pk = make_empty(nm)
        make_box(nm+"_m", (0.092, 0.136, 0.007), (0,0,0.0035), mat=mc, bevel=0.0015, parent=pk)

    # --- 7. PREFAB_BOARD_sd (Mafia & Werewolf Council Ring + Day Lantern + Moon Crystal) ---
    p = make_empty("PREFAB_BOARD_sd")
    make_cyl("sd_ring", 0.44, 0.022, 24, (0,0,0.011), mat=m_walnut, bevel=0.005, parent=p)
    make_cyl("sd_ped",  0.11, 0.055, 16, (0,0,0.048), mat=m_espr, bevel=0.006, parent=p)
    make_cyl("sd_glass",0.075, 0.165, 10,(0,0,0.155), mat=m_amber, parent=p)
    make_cyl("sd_cap",  0.115, 0.036, 10,(0,0,0.252), mat=m_espr, bevel=0.006, parent=p)
    make_torus("sd_hdl",0.042, 0.008, loc=(0,0,0.285), mat=m_mgold, parent=p)
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=0.052, location=(0.18, 0.12, 0.11))
    mc = bpy.context.active_object; mc.name = "sd_moon"; mc.scale = (0.85, 0.85, 1.45); mc.data.materials.append(m_moon); mc.parent = p

    out_path = "d:/ALL_USER_DATA/Imagica/render/assets/models/table_games.glb"
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=out_path,
        export_format='GLB',
        export_yup=True,
        export_materials='EXPORT',
        export_apply=False
    )
    print("EXPORTED_TABLE_GAMES_GLB:", os.path.getsize(out_path))

build_prefabs_and_export()
